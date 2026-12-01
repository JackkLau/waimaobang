package main

import (
	"context"
	"database/sql"
	"errors"
	"net/url"
	"regexp"
	"strings"
	"unicode"
)

var linkedInHost = regexp.MustCompile(`^(?:www\.|[a-z]{2}\.)?linkedin\.com$`)
var linkedInProfile = regexp.MustCompile(`^/(?:in|company|school|showcase)/[\p{L}\p{N}_-]+/?$`)

func validLinkedInProfile(raw string) bool {
	link, err := url.ParseRequestURI(raw)
	return err == nil && link.Scheme == "https" && link.User == nil &&
		linkedInHost.MatchString(strings.ToLower(link.Host)) && linkedInProfile.MatchString(link.Path)
}

// Ordinary address-book transactions may run together. Customer merges move rows and
// archive duplicates, so they take the conflicting SHARE ROW EXCLUSIVE lock first.
func lockContactDirectory(ctx context.Context, tx *sql.Tx) error {
	_, err := tx.ExecContext(ctx, "LOCK TABLE sales_customer_alias IN ROW EXCLUSIVE MODE")
	return err
}

func lockContactCustomer(ctx context.Context, tx *sql.Tx, id string) (string, error) {
	if err := lockContactDirectory(ctx, tx); err != nil {
		return "", err
	}
	if err := requireCustomer(ctx, tx, id); err != nil {
		return "", err
	}
	var primary string
	err := tx.QueryRowContext(ctx, `SELECT email FROM customers WHERE id=$1 AND NOT EXISTS
		(SELECT 1 FROM sales_customer_alias WHERE alias_id=$1) FOR NO KEY UPDATE`, id).Scan(&primary)
	if errors.Is(err, sql.ErrNoRows) {
		return "", invalid("请选择有效且未合并的客户")
	}
	return primary, err
}

func updateContactProfile(ctx context.Context, tx *sql.Tx, v salesRecord, old map[string]string, primary string) error {
	email := v.Attrs["email"]
	if err := lockSalesEmails(ctx, tx, email, old["email"], v.Attrs["primaryEmail"]); err != nil {
		return err
	}
	fromProfile := v.Attrs["primaryEmail"]
	delete(v.Attrs, "primaryEmail")
	if fromProfile != "" {
		if old != nil || !strings.EqualFold(fromProfile, primary) {
			return conflict("主联系人资料已变更，请刷新后重试")
		}
		var exists bool
		if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM sales_records WHERE kind='contact'
			AND customer_id=$1 AND lower(attrs->>'email')=lower($2))`, v.CustomerID, primary).Scan(&exists); err != nil {
			return err
		}
		if exists {
			return conflict("主联系人已有联系方式记录，请刷新后编辑")
		}
	}
	isPrimary := fromProfile != "" || strings.EqualFold(old["email"], primary) || old == nil && strings.EqualFold(email, primary)
	if !isPrimary {
		if strings.EqualFold(email, primary) {
			return conflict("此邮箱属于客户主联系人，请从主联系人档案编辑")
		}
		return nil
	}
	name := v.Attrs["name"]
	if email == "" || !clean(&name, 120, true) || len(email) > 254 {
		return invalid("客户主联系人须保留有效邮箱，姓名最多 120 个字符")
	}
	_, err := tx.ExecContext(ctx, "UPDATE customers SET contact=$2,email=$3 WHERE id=$1", v.CustomerID, name, email)
	return err
}

func sameOutreachFacts(old, next map[string]string) bool {
	// An absent optional field and its empty form value describe the same fact.
	matches := func(a, b map[string]string) bool {
		for k, value := range a {
			switch k {
			case "reply", "nextDate", "owner":
				continue
			}
			if value != b[k] {
				return false
			}
		}
		return true
	}
	return matches(old, next) && matches(next, old)
}

func validateOutreachChange(ctx context.Context, tx *sql.Tx, customerID string, old, next map[string]string) error {
	if old != nil && sameOutreachFacts(old, next) {
		// Recording an incoming reply or rescheduling follow-up does not contact the buyer.
		return nil
	}
	if err := lockSalesEmails(ctx, tx, old["email"], next["email"]); err != nil {
		return err
	}
	if old != nil && (old["email"] != next["email"] || old["contactId"] != next["contactId"]) {
		// Changing the destination must not sidestep an objection at the original address.
		if err := checkOutreachRecipient(ctx, tx, customerID, old); err != nil {
			return err
		}
	}
	return checkOutreachRecipient(ctx, tx, customerID, next)
}

func checkOutreachRecipient(ctx context.Context, tx *sql.Tx, customerID string, attrs map[string]string) error {
	email := attrs["email"]
	if contactID := attrs["contactId"]; contactID != "" {
		var contactEmail, refused string
		err := tx.QueryRowContext(ctx, `SELECT COALESCE(attrs->>'email',''),COALESCE(attrs->>'refusedAt','')
			FROM sales_record_list WHERE kind='contact' AND id=$1 AND "customerId"=$2`, contactID, customerID).Scan(&contactEmail, &refused)
		if errors.Is(err, sql.ErrNoRows) {
			return invalid("请选择当前客户的有效联系人")
		}
		if err != nil {
			return err
		}
		if refused != "" {
			return conflict("该联系人已拒联，不能登记营销触达")
		}
		if !strings.EqualFold(email, contactEmail) {
			return invalid("目标邮箱须与所选联系人的商务邮箱一致")
		}
	}
	denied, err := salesSuppressed(ctx, tx, email)
	if denied {
		return conflict("该联系人已拒联，不能登记营销触达")
	}
	return err
}

func validateContactChannels(attrs map[string]string) error {
	if attrs["linkedin"] != "" && !validLinkedInProfile(attrs["linkedin"]) {
		return invalid("请填写 HTTPS 的 LinkedIn 个人或机构公开主页")
	}
	hasChannel := false
	for _, k := range []string{"email", "phone", "whatsapp", "wechat", "linkedin"} {
		if attrs[k] == "" {
			continue
		}
		if strings.IndexFunc(attrs[k], unicode.IsControl) != -1 {
			return invalid("联系方式须填写在同一行")
		}
		hasChannel = true
	}
	if !hasChannel {
		return invalid("请至少填写一项联系方式")
	}
	return nil
}
