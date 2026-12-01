package main

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
)

type actor struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Role string `json:"role"`
}
type actorKey struct{}

func principalFor(ctx context.Context) actor {
	if p, ok := ctx.Value(actorKey{}).(actor); ok {
		return p
	}
	return actor{Role: "public"}
}

var manager = actor{"workspace-admin", "工作区管理员", "admin"}
var roleSet = map[string]bool{"admin": true, "sales_lead": true, "sales": true, "operations": true, "finance": true}

func permits(role, method, path string) bool {
	if role == "admin" {
		return true
	}
	switch {
	case path == "/api/exports/contacts", path == "/api/exports/costs":
		return role == "sales_lead"
	case path == "/api/exports/payments":
		return role == "finance"
	case strings.HasPrefix(path, "/api/contracts"):
		return true // handlers restrict each operation and customer scope
	case path == "/api/search", path == "/api/attention", path == "/api/workspace", path == "/api/me", path == "/api/library", path == "/api/files", strings.HasPrefix(path, "/api/files/"):
		return true
	case strings.HasPrefix(path, "/api/team/"), path == "/api/team":
		return false
	case path == "/api/library/article", path == "/api/library/publish", path == "/api/library/source":
		return role == "sales_lead"
	case strings.HasPrefix(path, "/api/library/"):
		return true
	case strings.HasPrefix(path, "/api/sales/"):
		if role == "sales_lead" {
			return true
		}
		return role == "sales" && (method == "GET" && (path == "/api/sales/state" || strings.HasPrefix(path, "/api/sales/history/")) || method == "POST" && (path == "/api/sales/records" || path == "/api/sales/acquisition") || method == "PUT" && strings.HasPrefix(path, "/api/sales/records/") || method == "POST" && strings.HasPrefix(path, "/api/sales/outreach/") && strings.HasSuffix(path, "/inquiry"))
	case strings.HasPrefix(path, "/api/fulfillment"):
		return role == "operations" || role == "finance"
	case strings.HasPrefix(path, "/api/transport/finance"):
		return role == "finance"
	case strings.HasPrefix(path, "/api/transport/logistics"):
		return role == "operations"
	case strings.HasPrefix(path, "/api/customers"), strings.HasPrefix(path, "/api/quotes"):
		return role == "sales" || role == "sales_lead"
	case strings.HasPrefix(path, "/api/products"):
		return role == "sales_lead" || role == "operations"
	case strings.HasPrefix(path, "/api/shipments"):
		return role == "operations"
	case path == "/api/payments":
		return role == "finance"
	}
	return false
}

type auditResponse struct {
	http.ResponseWriter
	code   int
	target string
}

func (w *auditResponse) Write(body []byte) (int, error) {
	if w.target == "" && len(body) <= 2048 && strings.HasPrefix(w.Header().Get("Content-Type"), "application/json") {
		var record struct{ ID string }
		if json.Unmarshal(body, &record) == nil {
			w.target = record.ID
		}
	}
	return w.ResponseWriter.Write(body)
}
func (w *auditResponse) WriteHeader(status int) {
	w.code = status
	w.ResponseWriter.WriteHeader(status)
}
func (a *app) withActor(p actor, next http.HandlerFunc, w http.ResponseWriter, r *http.Request) {
	ctx := context.WithValue(r.Context(), actorKey{}, p)
	allowed := permits(p.Role, r.Method, r.URL.Path)
	if allowed && (r.Method == http.MethodGet && !strings.HasPrefix(r.URL.Path, "/api/files/") && !strings.HasPrefix(r.URL.Path, "/api/exports/")) || a.db == nil {
		if !allowed {
			respondError(w, 403, "当前岗位没有此项权限")
			return
		}
		next(w, r.WithContext(ctx))
		return
	}
	var auditID int64
	if err := a.db.QueryRowContext(ctx, "INSERT INTO team_audit(actor,method,path) VALUES($1,$2,$3) RETURNING id", p.Name+" ("+p.ID+")", r.Method, r.URL.Path).Scan(&auditID); err != nil {
		fail(w, err)
		return
	}
	rec := &auditResponse{ResponseWriter: w, code: 200, target: r.PathValue("id")}
	if allowed {
		next(rec, r.WithContext(ctx))
	} else {
		respondError(rec, 403, "当前岗位没有此项权限")
	}
	_, _ = a.db.Exec("UPDATE team_audit SET status=$2,target=$3 WHERE id=$1", auditID, rec.code, rec.target)
}
func (a *app) workspaceAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var p actor
		c, err := r.Cookie(cookieName)
		if (err != nil || len(c.Value) != 64) && a.demo {
			if !loopbackHost((&url.URL{Host: r.Host}).Hostname()) {
				respondError(w, 403, "演示工作区仅限本机访问")
				return
			}
			a.withActor(manager, next, w, r)
			return
		}
		if err != nil || len(c.Value) != 64 {
			respondError(w, 401, "请登录后访问工作台")
			return
		}
		sum := sha256.Sum256([]byte(c.Value))
		err = a.db.QueryRowContext(r.Context(), `SELECT COALESCE(m.id,$2),COALESCE(m.display_name,$3),COALESCE(m.role,'admin') FROM sessions s LEFT JOIN team_members m ON s.member_id=m.id WHERE s.token_hash=$1 AND s.expires_at>now() AND (s.member_id IS NULL OR m.active)`, sum[:], manager.ID, manager.Name).Scan(&p.ID, &p.Name, &p.Role)
		if errors.Is(err, sql.ErrNoRows) {
			respondError(w, 401, "会话已过期，请重新登录")
			return
		}
		if err != nil {
			fail(w, err)
			return
		}
		a.withActor(p, next, w, r)
	}
}
func (a *app) memberLogin(ctx context.Context, login, password string) (string, bool, error) {
	if login == "" || login == "admin" {
		want, got := sha256.Sum256([]byte(a.password)), sha256.Sum256([]byte(password))
		return "", a.password != "" && subtle.ConstantTimeCompare(want[:], got[:]) == 1, nil
	}
	var id string
	var want []byte
	err := a.db.QueryRowContext(ctx, "SELECT id,secret_hash FROM team_members WHERE login=$1 AND active", strings.ToLower(strings.TrimSpace(login))).Scan(&id, &want)
	if errors.Is(err, sql.ErrNoRows) {
		return "", false, nil
	}
	if err != nil {
		return "", false, err
	}
	got := sha256.Sum256([]byte(password))
	return id, subtle.ConstantTimeCompare(want, got[:]) == 1, nil
}
func registerTeam(mux *http.ServeMux, a *app) {
	mux.HandleFunc("GET /api/me", a.workspaceAuth(func(w http.ResponseWriter, r *http.Request) {
		org := os.Getenv("WORKSPACE_NAME")
		if org == "" {
			org = "外贸业务团队"
		}
		writeJSON(w, 200, map[string]any{"actor": principalFor(r.Context()), "organization": org})
	}))
	mux.HandleFunc("GET /api/exports/{kind}", a.workspaceAuth(a.exportCSV))
	mux.HandleFunc("GET /api/team", a.workspaceAuth(a.team))
	mux.HandleFunc("POST /api/team/member", a.workspaceAuth(a.member))
	mux.HandleFunc("POST /api/team/assign", a.workspaceAuth(a.mutation(a.assign)))
	mux.HandleFunc("POST /api/files", a.workspaceAuth(a.uploadFile))
	mux.HandleFunc("GET /api/files/{id}", a.workspaceAuth(a.downloadFile))
}
func (a *app) team(w http.ResponseWriter, r *http.Request) {
	var raw json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `SELECT json_build_object(
 'members',(SELECT COALESCE(json_agg(v),'[]') FROM (SELECT id,login,display_name AS name,role,active FROM team_members ORDER BY display_name) v),
 'owners',(SELECT COALESCE(json_agg(v),'[]') FROM (SELECT customer_id AS "customerId",member_id AS "memberId" FROM customer_owners) v),
 'audits',(SELECT COALESCE(json_agg(v),'[]') FROM (SELECT actor,method,path,status,target,happened_at AS "at" FROM team_audit ORDER BY id DESC LIMIT 200) v))`).Scan(&raw)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, raw)
}

var loginPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]{1,59}$`)

func (a *app) member(w http.ResponseWriter, r *http.Request) {
	var v struct{ ID, Action, Login, Name, Role string }
	if err := readJSON(w, r, &v); err != nil {
		fail(w, err)
		return
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		fail(w, err)
		return
	}
	defer tx.Rollback()
	credential := ""
	id := v.ID
	switch v.Action {
	case "create":
		v.Login = strings.ToLower(strings.TrimSpace(v.Login))
		if !loginPattern.MatchString(v.Login) || v.Login == "admin" || !clean(&v.Name, 90, true) || !roleSet[v.Role] {
			fail(w, invalid("请检查登录名、姓名及岗位"))
			return
		}
		id = newID()
		credential = newID()
		sum := sha256.Sum256([]byte(credential))
		_, err = tx.Exec("INSERT INTO team_members(id,login,display_name,role,secret_hash) VALUES($1,$2,$3,$4,$5)", id, v.Login, v.Name, v.Role, sum[:])
	case "rotate", "disable", "enable":
		var found string
		if err = tx.QueryRow("SELECT id FROM team_members WHERE id=$1 FOR UPDATE", id).Scan(&found); err == nil {
			if v.Action == "rotate" {
				credential = newID()
				sum := sha256.Sum256([]byte(credential))
				_, err = tx.Exec("UPDATE team_members SET secret_hash=$2 WHERE id=$1", id, sum[:])
			} else {
				_, err = tx.Exec("UPDATE team_members SET active=$2 WHERE id=$1", id, v.Action == "enable")
			}
			if err == nil {
				_, err = tx.Exec("DELETE FROM sessions WHERE member_id=$1", id)
			}
		}
	default:
		fail(w, invalid("未知账户操作"))
		return
	}
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, map[string]string{"id": id, "credential": credential})
}
func (a *app) assign(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct{ CustomerID, MemberID string }
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	var merged bool
	if err := tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM sales_customer_alias WHERE alias_id=$1)", v.CustomerID).Scan(&merged); err != nil {
		return "", err
	}
	if merged {
		return "", conflict("该客户已合并，请分配主档")
	}
	var active bool
	if err := tx.QueryRowContext(ctx, "SELECT active AND role='sales' FROM team_members WHERE id=$1", v.MemberID).Scan(&active); err != nil {
		return "", err
	}
	if !active {
		return "", invalid("请选择启用中的业务员")
	}
	_, err := tx.ExecContext(ctx, "INSERT INTO customer_owners VALUES($1,$2) ON CONFLICT(customer_id) DO UPDATE SET member_id=excluded.member_id", v.CustomerID, v.MemberID)
	return v.CustomerID, err
}
func requireCustomer(ctx context.Context, tx *sql.Tx, customer string) error {
	p := principalFor(ctx)
	if p.Role != "sales" {
		return nil
	}
	var id string
	err := tx.QueryRowContext(ctx, "SELECT member_id FROM customer_owners WHERE customer_id=$1 AND NOT EXISTS(SELECT 1 FROM sales_customer_alias WHERE alias_id=$1) FOR SHARE", customer).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) || err == nil && id != p.ID {
		return problem{403, "该客户由其他业务员跟进"}
	}
	return err
}
