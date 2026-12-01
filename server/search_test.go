package main

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestTransportIdentifiersInGlobalSearch(t *testing.T) {
	db := testDB(t)
	if _, err := db.Exec(`INSERT INTO td_batches(id,reference,carrier,origin,destination,expected) VALUES('test-search','BATCH-77','Test','Shanghai','Hamburg',CURRENT_DATE);
 INSERT INTO td_logs(id,batch_id,kind,title,event_at,detail) VALUES('test-pack','test-search','packing','Packing 77',now(),'{"box":"QBOX-123","master":"QMASTER-456","house":"QHOUSE-789"}')`); err != nil {
		t.Fatal(err)
	}
	h := (&app{db: db, demo: true}).routes()
	for _, q := range []string{"QBOX-123", "qmaster-456", "789"} {
		w := request(h, "GET", "/api/search?q="+q, nil, nil)
		if w.Code != 200 || !bytes.Contains(w.Body.Bytes(), []byte("test-pack")) {
			t.Fatalf("search %s: %d %s", q, w.Code, w.Body.String())
		}
	}
	if _, e := db.Exec(`INSERT INTO td_containers(id,batch_id,container_no,leg) VALUES('find-box','test-search','ZXCU6543210','目的港');
 INSERT INTO td_free_times(id,container_id,category,provider,owner,zone,anchor,free_days,start_included,end_included,free_calendar,charge_calendar,currency,basis,terms_evidence) VALUES('find-rule','find-box','场外用箱','Example Line','李梅','Asia/Shanghai','提箱',5,true,true,'自然日','自然日','USD','按日','合约')`); e != nil {
		t.Fatal(e)
	}
	for _, tc := range []struct{ role, page string }{{"admin", "transport"}, {"operations", "transport"}, {"finance", "finance"}, {"sales", ""}, {"sales_lead", ""}} {
		req := httptest.NewRequest("GET", "/api/search?q=zxcu6543210", nil)
		req = req.WithContext(context.WithValue(req.Context(), actorKey{}, actor{Role: tc.role}))
		w := httptest.NewRecorder()
		(&app{db: db}).searchLinked(w, req)
		var hits []struct{ Page, ID string }
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &hits) != nil {
			t.Fatalf("search as %s: %d %s", tc.role, w.Code, w.Body.String())
		}
		if tc.page == "" {
			if len(hits) != 0 {
				t.Fatalf("container leaked to %s", tc.role)
			}
			continue
		}
		if len(hits) != 1 || hits[0].Page != tc.page || hits[0].ID != "find-rule" {
			t.Fatalf("wrong result for %s: %+v", tc.role, hits)
		}
	}
	if w := request(h, "GET", "/api/search?q=unrelated", nil, nil); w.Code != 200 || !bytes.Equal(bytes.TrimSpace(w.Body.Bytes()), []byte("[]")) {
		t.Fatal("unrelated search did not return an empty set")
	}
}

func TestDomesticSupplierSearchScopes(t *testing.T) {
	db := testDB(t)
	const id = "shenzhen-rapoo"
	var name string
	if err := db.QueryRow("SELECT name FROM domestic_suppliers WHERE id=$1", id).Scan(&name); err != nil {
		t.Fatal(err)
	}
	// Article and directory entries have independent primary key spaces.
	if _, err := db.Exec(`INSERT INTO team_articles
	    (id, revision, title, stage, role_name, market, sku, source_url, body, template, checklist, status, editor)
	    VALUES ($1,1,$2,'询盘与跟进','采购','深圳','键盘','','','','','published','测试')`, id, name+"采购核对"); err != nil {
		t.Fatal(err)
	}
	h := (&app{db: db, demo: true}).routes()
	type hit struct{ Page, ID, Title, Detail, SupplierID string }
	for _, tc := range []struct {
		term, scope       string
		supplier, article bool
	}{
		{name, "", true, true},
		{name, "records", true, false},
		{name, "articles", false, true},
		{"南山区 键盘", "records", true, false},
		{"深圳 消费电子 品牌官网联系页 雷柏", "records", true, false},
		{"深圳 消费电子 品牌官网联系页 雷柏", "articles", false, false},
		{"深圳 键盘 雷柏", "", true, true},
		{"南山区 不存在的型号XYZ", "records", false, false},
	} {
		params := url.Values{"q": {tc.term}, "scope": {tc.scope}}
		w := request(h, "GET", "/api/search?"+params.Encode(), nil, nil)
		var result []hit
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &result) != nil {
			t.Fatalf("query %v: %d %s", params, w.Code, w.Body.String())
		}
		var supplier, article bool
		for _, v := range result {
			if tc.scope == "articles" && v.SupplierID != "" {
				t.Fatalf("supplier in articles scope: %+v", v)
			}
			if v.Page != "library" || v.ID != id {
				continue
			}
			if v.SupplierID == id {
				supplier = true
				if v.Title != name || !strings.Contains(v.Detail, "南山区") || !strings.Contains(v.Detail, "键盘") || !strings.Contains(v.Detail, "消费电子") {
					t.Fatalf("incomplete supplier result: %+v", v)
				}
			} else if v.SupplierID == "" {
				article = true
			}
		}
		if tc.supplier != supplier || tc.article != article {
			t.Fatalf("query %v got supplier=%v, article=%v: %+v", params, supplier, article, result)
		}
	}
	locked := (&app{db: db}).routes()
	w := request(locked, "GET", "/api/search?q="+url.QueryEscape(name), nil, nil)
	if w.Code != 401 {
		t.Fatalf("anonymous search: %d", w.Code)
	}
}

func TestRegionalSupplierCategoryAndContactSearch(t *testing.T) {
	h := (&app{db: testDB(t), demo: true}).routes()
	for _, tc := range []struct{ region, category, contact, id string }{
		{"广州", "箱包皮具", "SALES@KINGSONS.COM", "guangzhou-kingsons"},
		{"佛山", "家具五金", "dtc@dtcdtc.com", "foshan-dtc"},
		{"东莞", "包装印刷", "info@mingfengdg.com", "dongguan-mingfeng"},
		{"宁波", "家居清洁", "0574-88270019", "ningbo-freudenberg"},
		{"中山", "商业照明", "0760-22349872", "zhongshan-huayi"},
		{"汕头", "车模玩具", "toysinfo@rastar.com", "shantou-rastar"},
		{"泉州", "纺织面料", "0595-82050055", "quanzhou-fynex"},
		{"永康", "餐厨用品", "0579-87514678", "yongkang-shengtian"},
	} {
		t.Run(tc.region, func(t *testing.T) {
			params := url.Values{"q": {tc.region + " " + tc.category + " " + tc.contact}, "scope": {"records"}}
			w := request(h, "GET", "/api/search?"+params.Encode(), nil, nil)
			var hits []struct{ Page, ID, SupplierID, Detail string }
			if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &hits) != nil {
				t.Fatalf("search %s: %d %s", tc.region, w.Code, w.Body)
			}
			if len(hits) != 1 || hits[0].Page != "library" || hits[0].ID != tc.id || hits[0].SupplierID != tc.id || !strings.Contains(hits[0].Detail, tc.category) {
				t.Fatalf("expected supplier link and primary category for %s: %+v", tc.id, hits)
			}
		})
	}
}
