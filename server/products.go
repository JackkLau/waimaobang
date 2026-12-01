package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"net"
	"net/url"
	"regexp"
	"strings"
)

var localProductImage = regexp.MustCompile(`^/products/[A-Za-z0-9][A-Za-z0-9_.-]*\.(jpg|jpeg|png|gif|webp|avif|svg)$`)
var publicImageHost = regexp.MustCompile(`^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$`)

func productImage(value string) (string, bool) {
	if value == "" {
		return "/products/placeholder.svg", true
	}
	if localProductImage.MatchString(value) {
		return value, true
	}
	u, err := url.Parse(value)
	if err != nil || u.Scheme != "https" || u.User != nil || (u.Port() != "" && u.Port() != "443") || u.Fragment != "" {
		return "", false
	}
	host := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	if ip := net.ParseIP(host); ip != nil {
		return value, ip.IsGlobalUnicast() && !ip.IsPrivate() && !ip.IsLoopback() && !ip.IsLinkLocalUnicast()
	}
	if !publicImageHost.MatchString(host) || !strings.Contains(host, ".") || strings.Contains(host, "..") {
		return "", false
	}
	for _, suffix := range []string{".localhost", ".local", ".internal", ".localdomain", ".home.arpa"} {
		if strings.HasSuffix(host, suffix) {
			return "", false
		}
	}
	// A public DNS hostname ends in a letter-bearing label. Reject alternate numeric IPv4 forms.
	parts := strings.Split(host, ".")
	tld := parts[len(parts)-1]
	return value, strings.ContainsAny(tld, "abcdefghijklmnopqrstuvwxyz") && !strings.HasPrefix(tld, "0x")
}

type productFields struct {
	SKU, Name, NameZh, Category, Description, Image, Unit, Currency string
	MOQ                                                             int
	Price                                                           json.Number
}

func (p *productFields) validate() error {
	p.SKU = strings.ToUpper(strings.TrimSpace(p.SKU))
	p.Currency = strings.ToUpper(strings.TrimSpace(p.Currency))
	if !clean(&p.SKU, 80, true) || !clean(&p.Name, 180, true) || !clean(&p.NameZh, 180, true) || !clean(&p.Category, 90, true) || !clean(&p.Description, 4000, false) || !clean(&p.Unit, 60, true) || !clean(&p.Image, 2000, false) || p.MOQ < 1 || p.MOQ > 100000000 || !moneyPattern.MatchString(p.Price.String()) || !currencyPattern.MatchString(p.Currency) {
		return invalid("请核对 SKU、中英文名称、品类、单位、最小起订量、价格和币种")
	}
	image, ok := productImage(p.Image)
	if !ok {
		return invalid("请使用站内商品图片路径或公开的 HTTPS 图片地址")
	}
	p.Image = image
	return nil
}

func (a *app) product(ctx context.Context, tx *sql.Tx, id string, b json.RawMessage) (string, error) {
	var p productFields
	if err := unpack(b, &p); err != nil {
		return "", err
	}
	if err := p.validate(); err != nil {
		return "", err
	}
	title := "已更新商品"
	query := `UPDATE products SET sku=$2,name=$3,name_zh=$4,category=$5,description=$6,image=$7,moq=$8,unit=$9,price=$10,currency=$11 WHERE id=$1 RETURNING id`
	if id == "" {
		title = "已添加商品"
		id = newID()
		query = `INSERT INTO products(id,sku,name,name_zh,category,description,image,moq,unit,price,currency)
		VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`
	}
	err := tx.QueryRowContext(ctx, query, id, p.SKU, p.Name, p.NameZh, p.Category, p.Description, p.Image, p.MOQ, p.Unit, p.Price.String(), p.Currency).Scan(&id)
	if err != nil {
		return "", err
	}
	return id, logActivity(ctx, tx, "product", title, p.SKU+" · "+p.NameZh)
}
