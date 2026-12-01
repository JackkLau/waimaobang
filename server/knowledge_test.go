package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"io/fs"
	"net/url"
	"strings"
	"testing"
	"unicode"
)

func TestKnowledgeResourcesAvailableWithoutDemo(t *testing.T) {
	db := emptyTestDB(t)
	ctx := context.Background()
	if err := migrate(ctx, db, false); err != nil {
		t.Fatal(err)
	}
	// An upgrade and a second startup must keep existing revisions and order-checklist links stable.
	if _, err := db.Exec(`UPDATE team_articles SET template='team specific template' WHERE id='guide-1' AND revision=1`); err != nil {
		t.Fatal(err)
	}
	if err := migrate(ctx, db, false); err != nil {
		t.Fatal(err)
	}
	var original string
	if err := db.QueryRow(`SELECT template FROM team_articles WHERE id='guide-1' AND revision=1`).Scan(&original); err != nil || original != "team specific template" {
		t.Fatalf("lost article data: %q %v", original, err)
	}
	rows, err := db.Query(`SELECT id, stage, body, template, checklist, source_url, source_checked_on::text FROM team_articles WHERE id LIKE 'kb-%' AND status='published' AND revision=1`)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	stages := map[string]bool{}
	count := 0
	for rows.Next() {
		var id, stage, body, template, checklist, source string
		var checked sql.NullString
		if err := rows.Scan(&id, &stage, &body, &template, &checklist, &source, &checked); err != nil {
			t.Fatal(err)
		}
		u, err := url.Parse(source)
		if err != nil || u.Scheme != "https" || u.Host == "" || !checked.Valid {
			t.Fatalf("%s lacks a checked reference: %s", id, source)
		}
		if !strings.Contains(body, "\n\n") || strings.Count(strings.TrimSpace(checklist), "\n") < 2 || len([]rune(template)) < 25 {
			t.Fatalf("%s lacks usable reading material, template or checklist", id)
		}
		stages[stage] = true
		count++
	}
	if err := rows.Err(); err != nil {
		t.Fatal(err)
	}
	if len(stages) != 11 || count < 35 {
		t.Fatalf("%d new entries in %d stages", count, len(stages))
	}
}

func TestDomesticSupplierDirectory(t *testing.T) {
	db := emptyTestDB(t)
	if err := migrate(context.Background(), db, false); err != nil {
		t.Fatal(err)
	}
	private := (&app{db: db, password: "directory-test"}).routes()
	if response := request(private, "GET", "/api/library", nil, nil); response.Code != 401 {
		t.Fatalf("library access without a session: %d", response.Code)
	}
	session := request(private, "POST", "/api/session", map[string]string{"login": "admin", "password": "directory-test"}, nil)
	if session.Code != 200 || len(session.Result().Cookies()) == 0 {
		t.Fatalf("could not start test session: %d", session.Code)
	}
	response := request(private, "GET", "/api/library", nil, session.Result().Cookies()[0])
	var library struct {
		Suppliers []struct {
			ID, Name, Region, Locality, Kind, Products, ContactURL, SourceURL, CheckedOn, InquiryNote string
			PrimaryCategory, ContactMethod                                                            string
		}
	}
	if response.Code != 200 || json.Unmarshal(response.Body.Bytes(), &library) != nil {
		t.Fatalf("could not read supplier directory: %d", response.Code)
	}
	businesses := map[string]int{}
	categories := map[string]map[string]bool{}
	markets := map[string]int{}
	seen := map[string]bool{}
	for _, s := range library.Suppliers {
		if seen[s.ID] || s.ID == "" || s.Name == "" || s.Locality == "" || s.Products == "" || s.InquiryNote == "" || !optionalISODate(s.CheckedOn) || s.CheckedOn == "" {
			t.Fatalf("incomplete or duplicate supplier %q", s.ID)
		}
		if strings.TrimSpace(s.PrimaryCategory) == "" || s.PrimaryCategory == "其他" || strings.TrimSpace(s.ContactMethod) == "" || s.ContactMethod == "公开联系页面" {
			t.Errorf("%s lacks a curated primary category or public contact instructions", s.ID)
		}
		for _, raw := range []string{s.ContactURL, s.SourceURL} {
			u, err := url.Parse(raw)
			if err != nil || u.Hostname() == "" || u.Scheme != "https" || u.User != nil {
				t.Fatalf("invalid public link %q for %s", raw, s.ID)
			}
		}
		seen[s.ID] = true
		switch s.Kind {
		case "企业":
			businesses[s.Region]++
			if categories[s.Region] == nil {
				categories[s.Region] = map[string]bool{}
			}
			categories[s.Region][s.PrimaryCategory] = true
		case "市场平台":
			markets[s.Region]++
		default:
			t.Fatalf("unrecognised supplier category %q", s.Kind)
		}
	}
	for _, region := range []string{"义乌", "河北", "深圳"} {
		if businesses[region] < 2 || markets[region] == 0 {
			t.Errorf("%s lacks both business and market leads", region)
		}
	}
	for _, region := range []string{"广州", "佛山", "东莞", "宁波", "中山", "汕头", "泉州", "永康"} {
		if businesses[region] < 5 || len(categories[region]) < 2 {
			t.Errorf("%s has %d businesses in %d product categories", region, businesses[region], len(categories[region]))
		}
	}
	if businesses["德化"] < 1 {
		t.Error("missing ceramic sourcing leads for 德化")
	}
}

func TestRegionalSourcingCasesBecomeOrderTasks(t *testing.T) {
	db := testDB(t)
	h := (&app{db: db, demo: true}).routes()
	res := request(h, "GET", "/api/library", nil, nil)
	var library struct {
		Articles []struct {
			ID, Market, Status, Body, Template, Checklist string
			Revision                                      int
		}
	}
	if res.Code != 200 || json.Unmarshal(res.Body.Bytes(), &library) != nil {
		t.Fatalf("could not load sourcing articles: %d", res.Code)
	}
	var orderID string
	if err := db.QueryRow("SELECT id FROM orders ORDER BY id LIMIT 1").Scan(&orderID); err != nil {
		t.Fatal(err)
	}
	caseIDs := map[string][]string{
		"广州": {"gz-pattern-rfq", "gz-glass-quote", "gz-workwear-site"},
		"佛山": {"fs-hinge-set", "fs-tile-carton", "fs-kettle-audit"},
		"东莞": {"dg-knit-rfq", "dg-box-cost", "dg-plush-site-audit"},
		"宁波": {"nb-notebook-rfq", "nb-mop-compare", "nb-folding-chair-audit"},
		"中山": {"zs-downlight-rfq", "zs-lightstrip-cost", "zs-driver-audit"},
		"汕头": {"st-puzzle-rfq", "st-toyset-cost", "st-wheel-audit"},
		"泉州": {"qz-size-rfq", "qz-fabric-cost", "qz-shoe-bond-audit"},
		"永康": {"yk-socket-rfq", "yk-bottle-cost", "yk-ladder-audit"},
	}
	expected := map[string]string{}
	for region, suffixes := range caseIDs {
		for _, suffix := range suffixes {
			expected["kb-sourcing-"+suffix] = region
		}
	}
	var taskTotal int
	for _, a := range library.Articles {
		region, wanted := expected[a.ID]
		if !wanted || a.Revision != 1 {
			continue
		}
		delete(expected, a.ID)
		t.Run(a.ID, func(t *testing.T) {
			if a.Status != "published" || !strings.Contains(a.Market+" "+a.Body, region) || !strings.Contains(a.Body, "虚构") {
				t.Fatal("missing published, region-specific case with a labelled example")
			}
			if strings.IndexFunc(a.Template, func(r rune) bool { return unicode.Is(unicode.Han, r) }) < 0 ||
				strings.IndexFunc(a.Template, func(r rune) bool { return r >= 'A' && r <= 'Z' || r >= 'a' && r <= 'z' }) < 0 ||
				strings.Count(a.Template, "[") < 2 || strings.Count(a.Template, "]") < 2 {
				t.Fatal("template lacks bilingual, fillable fields")
			}
			lines := strings.Split(strings.TrimSpace(a.Checklist), "\n")
			if len(lines) < 3 {
				t.Fatal("fewer than three actionable items")
			}
			for _, line := range lines {
				if strings.TrimSpace(line) == "" {
					t.Fatal("empty checklist item")
				}
			}
			body := map[string]any{"id": a.ID, "orderId": orderID, "revision": a.Revision, "owner": "采购复核", "due": "2028-01-31"}
			for attempt := 0; attempt < 2; attempt++ {
				added := request(h, "POST", "/api/library/checklist", body, nil)
				if added.Code != 201 {
					t.Fatalf("applying checklist: %d %s", added.Code, added.Body)
				}
			}
			var titles string
			var count int
			var assigned bool
			err := db.QueryRow(`SELECT count(*), COALESCE(string_agg(title, E'\n' ORDER BY position), ''),
                       COALESCE(bool_and(owner_name=$4 AND due_date=$5::date), false)
                       FROM team_tasks WHERE article_id=$1 AND order_id=$2 AND revision=$3`,
				a.ID, orderID, a.Revision, body["owner"], body["due"]).Scan(&count, &titles, &assigned)
			if err != nil || count != len(lines) || titles != strings.TrimSpace(a.Checklist) || !assigned {
				t.Fatalf("incorrect order tasks after retry: %d items, matched assignment %t, %v", count, assigned, err)
			}
			taskTotal += count
		})
	}
	if len(expected) != 0 {
		t.Fatalf("missing sourcing cases: %v", expected)
	}
	t.Logf("Verified %d assigned order tasks after applying every regional checklist twice", taskTotal)
}

func TestDomesticSupplierUpgradeFrom030(t *testing.T) {
	ctx := context.Background()
	db := emptyTestDB(t)
	if _, err := db.Exec("CREATE TABLE schema_migrations(name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"); err != nil {
		t.Fatal(err)
	}
	files, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		t.Fatal(err)
	}
	for _, file := range files {
		if file > "migrations/030_dehua_sourcing.sql" {
			break
		}
		stmt, err := migrations.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = db.Exec(string(stmt)); err != nil {
			t.Fatalf("building 030 baseline, %s: %v", file, err)
		}
		if _, err = db.Exec("INSERT INTO schema_migrations(name) VALUES($1)", file); err != nil {
			t.Fatal(err)
		}
	}
	// Snapshot every existing column, including a procurement note recorded by the team.
	if _, err = db.Exec(`UPDATE domestic_suppliers SET inquiry_note='已向原始供方核对交期' WHERE id='dehua-luzerne';
        CREATE TABLE supplier_030_snapshot AS SELECT s.id, to_jsonb(s) AS original FROM domestic_suppliers s`); err != nil {
		t.Fatal(err)
	}
	var baseline int
	if err = db.QueryRow("SELECT count(*) FROM supplier_030_snapshot").Scan(&baseline); err != nil || baseline != 21 {
		t.Fatalf("unexpected size of 030 directory: %d, %v", baseline, err)
	}
	var firstTotal int
	for attempt := 0; attempt < 2; attempt++ {
		if err = migrate(ctx, db, false); err != nil {
			t.Fatal(err)
		}
		var lost, total, distinctNames int
		err = db.QueryRow(`SELECT (SELECT count(*) FROM supplier_030_snapshot b
                                LEFT JOIN domestic_suppliers s ON s.id=b.id
                                WHERE s.id IS NULL OR NOT (to_jsonb(s) @> b.original)),
                           count(*), count(DISTINCT (region,name)) FROM domestic_suppliers`).Scan(&lost, &total, &distinctNames)
		if err != nil || lost != 0 || total < baseline+20 || total != distinctNames {
			t.Fatalf("startup %d: changed or missing %d of %d old records, %d rows / %d business names, %v", attempt+1, lost, baseline, total, distinctNames, err)
		}
		if attempt == 0 {
			firstTotal = total
		} else if total != firstTotal {
			t.Fatalf("duplicate entries on restart: %d -> %d", firstTotal, total)
		}
	}
	t.Logf("Upgraded %d original suppliers to %d distinct records across two start-ups", baseline, firstTotal)
}
