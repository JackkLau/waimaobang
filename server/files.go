package main

import (
	"context"
	"database/sql"
	"io"
	"mime"
	"net/http"
	"net/url"
	"path/filepath"
	"strings"
	"unicode"
)

const maxAttachment = 5 << 20

func saveAttachment(ctx context.Context, tx *sql.Tx, name string, content []byte) (string, error) {
	p := principalFor(ctx)
	scope := p.Role
	if scope == "public" {
		scope = "sales_lead"
	}
	return storeTeamFile(ctx, tx, name, content, p.ID, scope)
}
func storeTeamFile(ctx context.Context, tx *sql.Tx, name string, content []byte, owner, scope string) (string, error) {
	name = filepath.Base(strings.ReplaceAll(name, "\\", "/"))
	if !clean(&name, 220, true) || name == "." || strings.IndexFunc(name, unicode.IsControl) >= 0 || len(content) < 1 || len(content) > maxAttachment {
		return "", invalid("附件须为 1 字节至 5 MiB 的文件")
	}
	kind := http.DetectContentType(content)
	base, _, _ := mime.ParseMediaType(kind)
	switch base {
	case "text/plain", "text/csv", "application/pdf", "image/png", "image/jpeg":
	default:
		return "", invalid("支持 PDF、PNG、JPEG、CSV 或纯文本附件")
	}
	id := newID()
	_, err := tx.ExecContext(ctx, "INSERT INTO team_files(id,filename,mime,content,owner_id,audience) VALUES($1,$2,$3,$4,$5,$6)", id, name, kind, content, owner, scope)
	return id, err
}
func (a *app) uploadFile(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxAttachment+(128<<10))
	if err := r.ParseMultipartForm(maxAttachment); err != nil {
		fail(w, invalid("请上传不超过 5 MiB 的附件"))
		return
	}
	defer r.MultipartForm.RemoveAll()
	f, h, err := r.FormFile("file")
	if err != nil {
		fail(w, invalid("请选择文件"))
		return
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, maxAttachment+1))
	if err != nil {
		fail(w, err)
		return
	}
	p := principalFor(r.Context())
	scope := p.Role
	if p.Role == "admin" {
		if u, err := url.Parse(r.Referer()); err == nil {
			switch u.Path {
			case "/sales":
				scope = "sales_lead"
			case "/fulfillment", "/transport":
				scope = "operations"
			case "/finance":
				scope = "finance"
			}
		}
	}
	tx, err := a.db.BeginTx(r.Context(), nil)
	if err != nil {
		fail(w, err)
		return
	}
	defer tx.Rollback()
	id, err := storeTeamFile(r.Context(), tx, h.Filename, data, p.ID, scope)
	if err == nil {
		err = tx.Commit()
	}
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 201, map[string]string{"id": id, "name": h.Filename, "url": "/api/files/" + id})
}
func (a *app) downloadFile(w http.ResponseWriter, r *http.Request) {
	p := principalFor(r.Context())
	var content []byte
	var name, kind string
	err := a.db.QueryRowContext(r.Context(), `SELECT filename,mime,content FROM team_files WHERE id=$1 AND ($2='admin' OR owner_id=$3 AND owner_id<>'' OR audience=$2 AND $2<>'sales')`, r.PathValue("id"), p.Role, p.ID).Scan(&name, &kind, &content)
	if err != nil {
		fail(w, err)
		return
	}
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": name}))
	w.Header().Set("Content-Type", kind)
	w.Write(content)
}
