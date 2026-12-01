package main

import (
	"crypto/sha256"

	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/lib/pq"
)

type problem struct {
	code    int
	message string
}

func (p problem) Error() string { return p.message }
func invalid(s string) error    { return problem{400, s} }
func conflict(s string) error   { return problem{409, s} }

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func respondError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func fail(w http.ResponseWriter, err error) {
	var p problem
	var pg *pq.Error
	switch {
	case errors.As(err, &p):
		respondError(w, p.code, p.message)
	case errors.Is(err, sql.ErrNoRows):
		respondError(w, 404, "关联记录不存在")
	case errors.As(err, &pg) && pg.Code == "P4423":
		respondError(w, 409, "合规复核暂缓，请处理复核记录后重试")
	case errors.As(err, &pg) && pg.Code == "23514":
		respondError(w, 409, "当前单据未满足业务约束，请核对数量、状态及客户确认")
	case errors.As(err, &pg) && pg.Code == "23503":
		respondError(w, 400, "关联记录不存在")
	case errors.As(err, &pg) && pg.Code == "23505":
		respondError(w, 409, "记录已存在，请检查后重试")
	default:
		log.Printf("API error: %v", err)
		respondError(w, 500, "服务暂时不可用，请稍后重试")
	}
}

func readJSON(w http.ResponseWriter, r *http.Request, out any) error {
	content, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if content != "application/json" {
		return problem{415, "请使用 JSON 格式提交数据"}
	}
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if err := d.Decode(out); err != nil {
		var large *http.MaxBytesError
		if errors.As(err, &large) {
			return problem{413, "请求内容过大"}
		}
		return invalid("请求字段或数据格式无效")
	}
	if err := d.Decode(new(any)); err != io.EOF {
		return invalid("请求只能包含一条 JSON 记录")
	}
	return nil
}

func validOrigin(r *http.Request) bool {
	if r.Method == http.MethodGet || r.Method == http.MethodHead {
		return true
	}
	if r.Header.Get("Sec-Fetch-Site") == "cross-site" {
		return false
	}
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	u, err := url.Parse(origin)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") {
		return false
	}
	if strings.EqualFold(u.Host, r.Host) {
		return true
	}
	dest := (&url.URL{Host: r.Host}).Hostname()
	return loopbackHost(u.Hostname()) && loopbackHost(dest)
}

func loopbackHost(host string) bool {
	return strings.EqualFold(host, "localhost") || net.ParseIP(host).IsLoopback()
}

type attempt struct {
	count int
	since time.Time
}
type attemptLimiter struct {
	sync.Mutex
	clients   map[string]attempt
	nextSweep time.Time
}

func (l *attemptLimiter) allow(ip string) bool {
	l.Lock()
	defer l.Unlock()
	now := time.Now()
	if l.clients == nil {
		l.clients = make(map[string]attempt)
	}
	if now.After(l.nextSweep) {
		for k, v := range l.clients {
			if now.Sub(v.since) >= time.Minute {
				delete(l.clients, k)
			}
		}
		l.nextSweep = now.Add(time.Minute)
	}
	v := l.clients[ip]
	if now.Sub(v.since) >= time.Minute {
		v = attempt{since: now}
	}
	v.count++
	l.clients[ip] = v
	return v.count <= 10
}

const cookieName = "wmb_session"

func (a *app) login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Password string `json:"password"`
		Login    string `json:"login"`
	}
	if err := readJSON(w, r, &body); err != nil {
		fail(w, err)
		return
	}
	if a.demo && body.Login == "" {
		writeJSON(w, 200, map[string]bool{"authenticated": true})
		return
	}
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	if !a.limiter.allow(ip) {
		respondError(w, 429, "尝试次数过多，请稍后再试")
		return
	}
	member, ok, err := a.memberLogin(r.Context(), body.Login, body.Password)
	if err != nil {
		fail(w, err)
		return
	}
	if !ok {
		respondError(w, 401, "密码错误")
		return
	}
	token := newID() + newID()
	sum := sha256.Sum256([]byte(token))
	_, err = a.db.ExecContext(r.Context(), "WITH expired AS (DELETE FROM sessions WHERE expires_at<=now()) INSERT INTO sessions(token_hash,expires_at,member_id) VALUES($1, now()+interval '12 hours',NULLIF($2,''))", sum[:], member)
	if err != nil {
		fail(w, err)
		return
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: token, Path: "/api", HttpOnly: true, Secure: a.secure, SameSite: http.SameSiteStrictMode, MaxAge: 12 * 3600})
	writeJSON(w, 200, map[string]bool{"authenticated": true})
}
func (a *app) logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(cookieName); err == nil {
		sum := sha256.Sum256([]byte(c.Value))
		if _, err = a.db.ExecContext(r.Context(), "DELETE FROM sessions WHERE token_hash=$1", sum[:]); err != nil {
			fail(w, err)
			return
		}
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Path: "/api", HttpOnly: true, Secure: a.secure, SameSite: http.SameSiteStrictMode, MaxAge: -1})
	writeJSON(w, 200, map[string]bool{"authenticated": false})
}

func (a *app) health(w http.ResponseWriter, r *http.Request) {
	if err := a.db.PingContext(r.Context()); err != nil {
		respondError(w, 503, "数据库连接暂不可用")
		return
	}
	writeJSON(w, 200, map[string]string{"status": "ok"})
}
func (a *app) catalog(w http.ResponseWriter, r *http.Request) {
	var result json.RawMessage
	if err := a.db.QueryRowContext(r.Context(), `SELECT json_build_object('products',COALESCE(json_agg(row_to_json(v) ORDER BY p.display_order),'[]')) FROM catalog_products v JOIN products p ON v.id=p.id`).Scan(&result); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, result)
}
func (a *app) workspace(w http.ResponseWriter, r *http.Request) {
	p := principalFor(r.Context())
	parts := make([]string, 0, 7)
	var args []any
	if p.Role == "sales" {
		args = append(args, p.ID)
	}
	for _, name := range []string{"customers", "inquiries", "quotes", "orders", "shipments", "payments", "activities"} {
		where := ""
		row := "row_to_json(v)"
		if p.Role == "sales" {
			switch name {
			case "customers":
				where = " WHERE v.id IN (SELECT customer_id FROM customer_owners WHERE member_id=$1)"
			case "inquiries", "quotes", "orders":
				where = ` WHERE v."customerId" IN (SELECT customer_id FROM customer_owners WHERE member_id=$1)`
			case "shipments":
				where = ` WHERE v."orderId" IN (SELECT o.id FROM orders o JOIN customer_owners ow ON o.customer_id=ow.customer_id WHERE ow.member_id=$1)`
			default:
				where = " WHERE false"
			}
		}
		if name == "activities" && p.Role != "admin" {
			where = " WHERE false"
		}
		if name == "payments" && p.Role != "admin" && p.Role != "finance" {
			where = " WHERE false"
		}
		if (p.Role == "finance" || p.Role == "operations") && name == "customers" {
			row = `to_jsonb(v)||jsonb_build_object('email','','contact','','notes','[]'::jsonb)`
		}
		parts = append(parts, "'"+name+"',(SELECT COALESCE(json_agg("+row+" ORDER BY v.\"createdAt\" DESC,v.id),'[]') FROM workspace_"+name+" v"+where+")")
	}
	var result json.RawMessage
	if err := a.db.QueryRowContext(r.Context(), "SELECT json_build_object("+strings.Join(parts, ",")+")", args...).Scan(&result); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, result)
}
