package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"time"
)

var acquisitionSources = map[string]string{
	"buyer-site": "企业官网采购入口", "rfq": "平台采购需求", "tender": "公共采购公告",
	"fair": "展会洽谈", "inbound": "官网与邮箱询盘", "referral": "老客户转介绍",
	"partner": "渠道伙伴引荐", "content": "内容与活动留资",
}

func registerAcquisition(mux *http.ServeMux, a *app) {
	mux.HandleFunc("POST /api/sales/acquisition", a.workspaceAuth(a.mutation(a.registerLead)))
}

type acquisitionLead struct {
	customerFields
	ExistingCustomerID                              string `json:"existingCustomerId"`
	Channel, Evidence, Basis, CollectedAt, NextStep string
}

func (a *app) registerLead(ctx context.Context, tx *sql.Tx, _ string, body json.RawMessage) (string, error) {
	var v acquisitionLead
	if err := unpack(body, &v); err != nil {
		return "", err
	}
	label, ok := acquisitionSources[v.Channel]
	_, dateErr := time.Parse("2006-01-02", v.CollectedAt)
	if !ok || dateErr != nil || !clean(&v.Evidence, 360, true) || strings.ContainsAny(v.Evidence, "\r\n") ||
		!clean(&v.Basis, 280, true) || strings.ContainsAny(v.Basis, "\r\n") || !clean(&v.NextStep, 500, true) {
		return "", invalid("请选择获客渠道，填写采集日期、来源凭据、联系依据和下一步")
	}

	if err := lockContactDirectory(ctx, tx); err != nil {
		return "", err
	}
	id := v.ExistingCustomerID
	if id != "" {
		if err := requireCustomer(ctx, tx, id); err != nil {
			return "", err
		}
		// Register an additional source against the existing customer without changing their profile.
		err := tx.QueryRowContext(ctx, `SELECT c.company,c.contact,c.email,c.country FROM customers c
			WHERE c.id=$1 AND NOT EXISTS (SELECT 1 FROM sales_customer_alias WHERE alias_id=c.id) FOR UPDATE`, id).
			Scan(&v.Company, &v.Contact, &v.Email, &v.Country)
		if err != nil {
			return "", err
		}
	} else if !v.customerFields.valid() {
		return "", invalid("请填写公司、联系人、有效邮箱和国家或地区")
	}
	blocked, err := salesSuppressed(ctx, tx, v.Email)
	if err != nil {
		return "", err
	}
	if blocked {
		return "", conflict("此邮箱已在拒联名单，不能登记为获客线索")
	}

	note := "获客渠道：" + label + "\n来源凭据：" + v.Evidence + "\n采集日期：" + v.CollectedAt +
		"\n联系依据：" + v.Basis + "\n下一步：" + v.NextStep
	if id == "" {
		// A secondary contact may already belong to a customer with a different primary address.
		duplicate, err := salesLeadEmailExists(ctx, tx, v.Email)
		if err != nil {
			return "", err
		}
		if duplicate {
			// An exact retry of a committed request is safe only within the caller's customer scope.
			p := principalFor(ctx)
			err = tx.QueryRowContext(ctx, `SELECT c.id FROM customers c WHERE lower(c.email)=$1
				AND NOT EXISTS(SELECT 1 FROM sales_customer_alias WHERE alias_id=c.id)
				AND ($2<>'sales' OR EXISTS(SELECT 1 FROM customer_owners WHERE customer_id=c.id AND member_id=$3))
				AND c.company=$5 AND c.contact=$6 AND c.country=$7
				AND EXISTS(SELECT 1 FROM customer_notes WHERE customer_id=c.id AND text=$4 AND acquisition_channel=$8)`,
				v.Email, p.Role, p.ID, note, v.Company, v.Contact, v.Country, v.Channel).Scan(&id)
			if err == sql.ErrNoRows {
				return "", conflict("此邮箱已在客户或联系人中。请从有权查看的客户档案接续，或请主管协调。")
			}
			return id, err
		}
		customer, _ := json.Marshal(v.customerFields)
		id, err = a.customer(ctx, tx, "", customer)
		if err != nil {
			return "", err
		}
		contact, _ := json.Marshal(salesRecord{Kind: "contact", CustomerID: id, Attrs: map[string]string{
			"name": v.Contact, "email": v.Email, "country": v.Country, "source": label + " · " + v.Evidence, "basis": v.Basis,
		}})
		if _, err = a.salesSave(ctx, tx, "", contact); err != nil {
			return "", err
		}
	} else {
		var recorded bool
		if err = tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM customer_notes WHERE customer_id=$1 AND text=$2 AND acquisition_channel=$3)", id, note, v.Channel).Scan(&recorded); err != nil || recorded {
			return id, err
		}
	}
	record, _ := json.Marshal(map[string]string{"text": note})
	noteID, err := a.note(ctx, tx, id, record)
	if err != nil {
		return "", err
	}
	_, err = tx.ExecContext(ctx, "UPDATE customer_notes SET acquisition_channel=$2 WHERE id=$1", noteID, v.Channel)
	return id, err
}
