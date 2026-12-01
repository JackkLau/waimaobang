package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"time"
)

func registerLibrary(mux *http.ServeMux, a *app) {
	mux.HandleFunc("GET /api/library", a.workspaceAuth(a.library))
	mux.HandleFunc("PUT /api/library/favorites/{id}", a.workspaceAuth(a.mutation(a.setArticleFavorite)))
	for path, op := range map[string]operation{"article": a.article, "publish": a.publish, "checklist": a.checklist, "task": a.task, "source": a.source} {
		mux.HandleFunc("POST /api/library/"+path, a.workspaceAuth(a.mutation(op)))
	}
}
func (a *app) library(w http.ResponseWriter, r *http.Request) {
	p := principalFor(r.Context())
	var result json.RawMessage
	err := a.db.QueryRowContext(r.Context(), `SELECT json_build_object(
 'articles',(SELECT COALESCE(json_agg(v),'[]') FROM (SELECT id,revision,title,stage,role_name AS role,market,sku,source_url AS "sourceUrl",source_checked_on AS "sourceCheckedOn",valid_until AS "validUntil",body,template,checklist,status,editor,reviewer FROM team_articles WHERE status='published' OR $1 IN ('admin','sales_lead') ORDER BY stage,title,revision DESC) v),
 'favorites',(SELECT COALESCE(json_agg(f.article_id ORDER BY f.article_id),'[]') FROM team_article_favorites f WHERE f.actor_id=$2 AND EXISTS (SELECT FROM team_articles a WHERE a.id=f.article_id AND (a.status='published' OR $1 IN ('admin','sales_lead')))),
 'suppliers',(SELECT COALESCE(json_agg(v),'[]') FROM (SELECT id,region,locality,kind,name,primary_category AS "primaryCategory",products,contact_method AS "contactMethod",contact_url AS "contactUrl",source_url AS "sourceUrl",checked_on AS "checkedOn",inquiry_note AS "inquiryNote" FROM domestic_suppliers ORDER BY region,primary_category,kind,name) v),
 'tasks',(SELECT COALESCE(json_agg(v),'[]') FROM (SELECT t.id,t.order_id AS "orderId",o.code,t.title,t.owner_name AS owner,t.due_date AS due,t.done FROM team_tasks t JOIN orders o ON o.id=t.order_id WHERE $1<>'sales' OR EXISTS(SELECT FROM customer_owners ow WHERE ow.customer_id=o.customer_id AND ow.member_id=$2) ORDER BY t.done,t.due_date,t.title) v),
 'sources',(SELECT COALESCE(json_agg(v),'[]') FROM (SELECT code,name,category,description,access_method AS method,guidance,url,audience,owner_name AS owner,retain_days AS "retainDays",review_on AS "reviewOn",last_note AS note FROM team_sources WHERE audience='team' OR audience=$1 OR $1='admin' ORDER BY code) v)
 )`, p.Role, p.ID).Scan(&result)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, result)
}
func (a *app) setArticleFavorite(ctx context.Context, tx *sql.Tx, id string, body json.RawMessage) (string, error) {
	var v struct{ Favorite *bool }
	if err := unpack(body, &v); err != nil {
		return "", err
	}
	if v.Favorite == nil {
		return "", invalid("请指定收藏状态")
	}
	p := principalFor(ctx)
	var visible bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS (SELECT FROM team_articles WHERE id=$1 AND (status='published' OR $2 IN ('admin','sales_lead')))`, id, p.Role).Scan(&visible); err != nil {
		return "", err
	}
	if !visible {
		return "", sql.ErrNoRows
	}
	if *v.Favorite {
		_, err := tx.ExecContext(ctx, `INSERT INTO team_article_favorites(actor_id,article_id) VALUES($1,$2) ON CONFLICT DO NOTHING`, p.ID, id)
		return id, err
	}
	_, err := tx.ExecContext(ctx, `DELETE FROM team_article_favorites WHERE actor_id=$1 AND article_id=$2`, p.ID, id)
	return id, err
}

func optionalISODate(s string) bool {
	if s == "" {
		return true
	}
	_, err := time.Parse("2006-01-02", s)
	return err == nil
}
func validWebSource(s string) bool {
	if s == "" {
		return true
	}
	u, err := url.Parse(s)
	return err == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Host != "" && u.User == nil
}

type articleValues struct {
	ID                                                                                                 string
	Revision                                                                                           int
	Title, Stage, Role, Market, Sku, SourceUrl, SourceCheckedOn, ValidUntil, Body, Template, Checklist string
}

func (a *app) article(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v articleValues
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !clean(&v.Title, 180, true) || !clean(&v.Stage, 80, true) || !clean(&v.Role, 120, true) || !clean(&v.Market, 120, true) || !clean(&v.Sku, 120, true) || !clean(&v.Body, 9000, true) || !clean(&v.Template, 9000, true) || !clean(&v.Checklist, 3000, true) || len(strings.Split(v.Checklist, "\n")) > 60 || !validWebSource(v.SourceUrl) || !optionalISODate(v.ValidUntil) || !optionalISODate(v.SourceCheckedOn) {
		return "", invalid("请检查文章内容、原始链接、日期和清单（最多 60 行）")
	}
	if v.ID == "" {
		if v.Revision != 0 {
			return "", invalid("新文章版本无效")
		}
		v.ID = newID()
	} else {
		var latest int
		if _, err := tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(hashtext($1))", v.ID); err != nil {
			return "", err
		}
		if err := tx.QueryRowContext(ctx, "SELECT revision FROM team_articles WHERE id=$1 ORDER BY revision DESC LIMIT 1 FOR UPDATE", v.ID).Scan(&latest); err != nil {
			return "", err
		}
		if latest != v.Revision {
			return "", conflict("文章已有新版本，请刷新后再编辑")
		}
	}
	_, err := tx.ExecContext(ctx, `INSERT INTO team_articles(id,revision,title,stage,role_name,market,sku,source_url,valid_until,body,template,checklist,status,editor,source_checked_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8,NULLIF($9,'')::date,$10,$11,$12,'draft',$13,NULLIF($14,'')::date)`, v.ID, v.Revision+1, v.Title, v.Stage, v.Role, v.Market, v.Sku, v.SourceUrl, v.ValidUntil, v.Body, v.Template, v.Checklist, principalFor(ctx).Name, v.SourceCheckedOn)
	return v.ID, err
}
func (a *app) publish(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		ID       string
		Revision int
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if _, err := tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(hashtext($1))", v.ID); err != nil {
		return "", err
	}
	var id string
	err := tx.QueryRowContext(ctx, `UPDATE team_articles SET status='published',reviewer=$3 WHERE id=$1 AND revision=$2 AND status='draft' AND revision=(SELECT max(revision) FROM team_articles WHERE id=$1) AND (valid_until IS NULL OR valid_until>=CURRENT_DATE) RETURNING id`, v.ID, v.Revision, principalFor(ctx).Name).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		return "", conflict("请审核最新且在有效期内的草稿")
	}
	return id, err
}
func (a *app) checklist(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		ID, OrderID, Owner, Due string
		Revision                int
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !clean(&v.Owner, 120, true) || v.Due == "" || !optionalISODate(v.Due) {
		return "", invalid("请选择负责人和截止日")
	}
	var customer, lines string
	if err := tx.QueryRowContext(ctx, "SELECT customer_id FROM orders WHERE id=$1", v.OrderID).Scan(&customer); err != nil {
		return "", err
	}
	if err := requireCustomer(ctx, tx, customer); err != nil {
		return "", err
	}
	if err := tx.QueryRowContext(ctx, `SELECT checklist FROM team_articles WHERE id=$1 AND revision=$2 AND status='published' AND (valid_until IS NULL OR valid_until>=CURRENT_DATE) AND revision=(SELECT max(revision) FROM team_articles WHERE id=$1 AND status='published')`, v.ID, v.Revision).Scan(&lines); err != nil {
		return "", err
	}
	for i, line := range strings.Split(lines, "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		if _, err := tx.ExecContext(ctx, "INSERT INTO team_tasks(id,order_id,article_id,revision,position,title,owner_name,due_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(order_id,article_id,revision,position) DO NOTHING", newID(), v.OrderID, v.ID, v.Revision, i, line, v.Owner, v.Due); err != nil {
			return "", err
		}
	}
	return v.OrderID, nil
}
func (a *app) task(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		ID         string
		Done       bool
		Owner, Due string
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	var customer string
	if err := tx.QueryRowContext(ctx, "SELECT o.customer_id FROM team_tasks t JOIN orders o ON t.order_id=o.id WHERE t.id=$1 FOR UPDATE OF t", v.ID).Scan(&customer); err != nil {
		return "", err
	}
	if err := requireCustomer(ctx, tx, customer); err != nil {
		return "", err
	}
	if !clean(&v.Owner, 120, false) || !optionalISODate(v.Due) {
		return "", invalid("负责人或截止日无效")
	}
	_, err := tx.ExecContext(ctx, `UPDATE team_tasks SET done=$2,owner_name=COALESCE(NULLIF($3,''),owner_name),due_date=COALESCE(NULLIF($4,'')::date,due_date) WHERE id=$1`, v.ID, v.Done, v.Owner, v.Due)
	return v.ID, err
}
func (a *app) source(ctx context.Context, tx *sql.Tx, _ string, b json.RawMessage) (string, error) {
	var v struct {
		Code, Name, Category, Description, Method, Guidance, URL, Audience, Owner, ReviewOn, Note string
		RetainDays                                                                                *int
	}
	if err := unpack(b, &v); err != nil {
		return "", err
	}
	if !clean(&v.Code, 40, true) || !clean(&v.Name, 220, true) || !clean(&v.Owner, 120, true) || !clean(&v.Note, 1800, true) || !clean(&v.Category, 120, true) || !clean(&v.Method, 1800, true) || !clean(&v.Guidance, 1800, false) || !clean(&v.Description, 1800, true) || !validWebSource(v.URL) || !optionalISODate(v.ReviewOn) || v.RetainDays == nil || *v.RetainDays < 0 || *v.RetainDays > 36500 || v.Audience != "team" && !roleSet[v.Audience] {
		return "", invalid("请核对来源、授权范围、保存天数和复核意见")
	}
	if p := principalFor(ctx); p.Role != "admin" {
		var visible bool
		if err := tx.QueryRowContext(ctx, "SELECT NOT EXISTS (SELECT 1 FROM team_sources WHERE code=$1 AND audience NOT IN ('team',$2))", v.Code, p.Role).Scan(&visible); err != nil {
			return "", err
		}
		if !visible || v.Audience != "team" && v.Audience != p.Role {
			return "", problem{403, "当前岗位无法维护该范围的数据源"}
		}
	}
	_, err := tx.ExecContext(ctx, `INSERT INTO team_sources(code,name,category,description,access_method,guidance,url,audience,owner_name,retain_days,review_on,last_note) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NULLIF($11,'')::date,$12) ON CONFLICT(code) DO UPDATE SET name=excluded.name,category=excluded.category,description=excluded.description,access_method=excluded.access_method,guidance=excluded.guidance,url=excluded.url,audience=excluded.audience,owner_name=excluded.owner_name,retain_days=excluded.retain_days,review_on=excluded.review_on,last_note=excluded.last_note,updated_at=now()`, v.Code, v.Name, v.Category, v.Description, v.Method, v.Guidance, v.URL, v.Audience, v.Owner, *v.RetainDays, v.ReviewOn, v.Note)
	return v.Code, err
}
