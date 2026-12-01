package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"embed"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"sort"
	"syscall"
	"time"

	_ "github.com/lib/pq"
)

//go:embed migrations/*.sql seed.sql
var migrations embed.FS

type app struct {
	db           *sql.DB
	password     string
	demo, secure bool
	limiter      attemptLimiter
}

func newID() string {
	var buf [16]byte
	if _, err := rand.Read(buf[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(buf[:])
}

func migrate(ctx context.Context, db *sql.DB, demo bool) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(784306145)"); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"); err != nil {
		return err
	}
	files, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		return err
	}
	sort.Strings(files)
	if demo {
		files = append(files, "seed.sql")
	}
	for _, file := range files {
		var exists bool
		if err = tx.QueryRowContext(ctx, "SELECT EXISTS (SELECT 1 FROM schema_migrations WHERE name=$1)", file).Scan(&exists); err != nil {
			return err
		}
		if exists {
			continue
		}
		if file == "seed.sql" {
			// Enabling demo mode on a workspace with real customers must preserve that workspace.
			if _, err = tx.ExecContext(ctx, "LOCK TABLE customers IN SHARE ROW EXCLUSIVE MODE"); err != nil {
				return err
			}
			var hasCustomers bool
			if err = tx.QueryRowContext(ctx, "SELECT EXISTS (SELECT 1 FROM customers)").Scan(&hasCustomers); err != nil {
				return err
			}
			if hasCustomers {
				log.Print("Demo seed skipped because the workspace already contains customer records")
				continue
			}
		}
		body, err := migrations.ReadFile(file)
		if err != nil {
			return err
		}
		if _, err = tx.ExecContext(ctx, string(body)); err != nil {
			return fmt.Errorf("%s: %w", file, err)
		}
		if _, err = tx.ExecContext(ctx, "INSERT INTO schema_migrations(name) VALUES($1)", file); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (a *app) routes() http.Handler {
	mux := http.NewServeMux()
	registerTeam(mux, a)
	registerContracts(mux, a)
	mux.HandleFunc("GET /api/search", a.workspaceAuth(a.searchLinked))
	registerLibrary(mux, a)
	registerSales(mux, a)
	registerAcquisition(mux, a)
	registerFulfillment(mux, a)
	registerTransport(mux, a)
	mux.HandleFunc("GET /api/attention", a.workspaceAuth(a.attention))
	mux.HandleFunc("GET /api/health", a.health)
	mux.HandleFunc("GET /api/catalog", a.catalog)
	mux.HandleFunc("POST /api/inquiries", a.mutation(a.inquiry))
	mux.HandleFunc("POST /api/session", a.login)
	mux.HandleFunc("DELETE /api/session", a.logout)
	mux.HandleFunc("GET /api/workspace", a.workspaceAuth(a.workspace))
	for path, action := range map[string]operation{
		"POST /api/products": a.product, "PUT /api/products/{id}": a.product,
		"POST /api/customers": a.customer, "POST /api/customers/{id}/notes": a.note,
		"POST /api/quotes": a.quote, "POST /api/quotes/{id}/order": a.order,
		"POST /api/shipments": a.shipment, "POST /api/shipments/{id}/events": a.event,
		"POST /api/payments": a.payment,
	} {
		mux.HandleFunc(path, a.workspaceAuth(a.mutation(action)))
	}
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) { respondError(w, http.StatusNotFound, "接口不存在") })
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		if !validOrigin(r) {
			respondError(w, http.StatusForbidden, "请求来源无效")
			return
		}
		mux.ServeHTTP(w, r)
	})
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		return errors.New("DATABASE_URL is required")
	}
	demo := os.Getenv("DEMO_MODE") == "true"
	password := os.Getenv("WORKSPACE_PASSWORD")
	if !demo && password == "" {
		return errors.New("WORKSPACE_PASSWORD is required unless DEMO_MODE=true")
	}
	addr := os.Getenv("ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return fmt.Errorf("invalid ADDR: %w", err)
	}
	if demo && !loopbackHost(host) {
		return errors.New("DEMO_MODE requires loopback ADDR")
	}
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		return err
	}
	defer db.Close()
	db.SetMaxOpenConns(16)
	db.SetMaxIdleConns(4)
	db.SetConnMaxLifetime(30 * time.Minute)
	initCtx, cancel := context.WithTimeout(ctx, 60*time.Second)
	defer cancel()
	if err = migrate(initCtx, db, demo || os.Getenv("SEED_DEMO") == "true"); err != nil {
		return err
	}
	a := &app{db: db, password: password, demo: demo, secure: !demo && os.Getenv("SESSION_COOKIE_SECURE") != "false"}
	srv := http.Server{Addr: addr, Handler: a.routes(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdown)
	}()
	log.Printf("Waimaobang API listening on %s (local demo: %t)", addr, demo)
	err = srv.ListenAndServe()
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
