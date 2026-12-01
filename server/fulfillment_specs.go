package main

type fulfillmentField struct {
	Key      string `json:"key"`
	Label    string `json:"label"`
	Type     string `json:"type"`
	Required bool   `json:"required"`
}
type fulfillmentSpec struct {
	Key       string             `json:"key"`
	Label     string             `json:"label"`
	Group     string             `json:"group"`
	Role      string             `json:"role"`
	Scope     string             `json:"scope"`
	Due       bool               `json:"due"`
	Related   string             `json:"related"`
	Statuses  []string           `json:"statuses"`
	Fields    []fulfillmentField `json:"fields"`
	Guide     string             `json:"guide"`
	Source    string             `json:"source"`
	SourceURL string             `json:"sourceUrl"`
}

var fulfillmentSpecs = []fulfillmentSpec{
	{"classification", "税号归类", "商品准入", "商品、单证", "product", false, "", []string{"待复核", "已复核", "已失效"}, []fulfillmentField{
		{"market", "申报国家或地区", "text", true}, {"code", "申报税号", "text", true}, {"tariff", "税则版本", "text", true}, {"effective", "生效日期", "date", true}, {"spec", "材质、功能与用途", "area", true}, {"basis", "品目注释或裁定依据", "area", true}, {"source", "依据链接", "url", false}, {"reviewer", "复核人", "text", true},
	}, "分别为中国出口和目的国进口建立记录。核对规格、品目注释和适用版本，保存归类依据与复核人；变更后更新版本或标记失效。", "海关总署税则查询", "https://online.customs.gov.cn/ocportal/mySearch/"},
	{"certificate", "市场准入与证书", "商品准入", "合规、商品", "product", true, "", []string{"待收件", "已核验", "已失效"}, []fulfillmentField{
		{"market", "目的地市场", "text", true}, {"model", "对应型号", "text", true}, {"requirement", "认证、检测或标签要求", "area", true}, {"source", "要求来源链接", "url", true}, {"certificate", "证书或报告号", "text", false}, {"issuer", "签发机构", "text", false}, {"issued", "签发日", "date", false},
	}, "按目的地、品类和具体型号核对要求。上传证书及测试报告，核对签发机构与型号；截止日填写有效期最后一天，提前 30 天进入提醒。", "欧盟 Access2Markets", "https://trade.ec.europa.eu/access-to-markets/en/my-trade-assistant"},
	{"compliance", "交易及最终用途复核", "商品准入", "合规、业务", "customer", false, "", []string{"待审", "暂缓", "可继续"}, []fulfillmentField{
		{"market", "目的地", "text", true}, {"item", "物项和技术参数", "area", true}, {"endUser", "最终用户", "text", true}, {"endUse", "最终用途", "area", true}, {"basis", "适用公告及核对过程", "area", true}, {"permit", "许可证号或许可情况", "text", false}, {"reason", "决定理由", "area", true}, {"reviewer", "复核人", "text", true},
	}, "报价或出运前核对交易主体、最终用户、用途与许可条件。暂缓时注明具体原因；取得补充材料后重新复核，保存复核时间和决定。", "商务部中国出口管制信息网", "https://exportcontrol.mofcom.gov.cn/index.shtml"},
	{"schedule", "分批交付计划", "订单履约", "跟单、销售主管", "order", true, "", []string{"已计划", "客户确认", "已完成", "已取消"}, []fulfillmentField{
		{"batch", "交付批号", "text", true}, {"quantity", "本批约定数量", "integer", true}, {"reason", "变更或取消原因", "area", false}, {"confirmation", "客户确认方式及凭证号", "text", false},
	}, "按订单行拆分交付数量并填写该批交期。改期、减量或取消时登记原因和客户确认，历史版本保留原承诺。", "销售合同、客户邮件及订单台账", ""},
	{"production", "采购与生产任务", "订单履约", "采购、跟单", "order", true, "schedule", []string{"待备货", "进行中", "已完成", "已取消"}, []fulfillmentField{
		{"factory", "供应商或工厂", "text", true}, {"batch", "任务批号", "text", true}, {"quantity", "任务数量", "integer", true}, {"completed", "实际完成数量", "nonnegative", true}, {"instructions", "工艺、采购或交付要求", "area", false},
	}, "从订单分派到工厂与责任人，截止日填写工厂承诺日。更新实际完成数；达到任务数量后结案，逾期任务显示在提醒中。", "工厂回执、采购任务和订单台账", ""},
	{"inspection", "验货与返工", "订单履约", "质检、跟单", "order", false, "production", []string{"待验", "不合格待返工", "待复验", "已放行"}, []fulfillmentField{
		{"batch", "检验批号", "text", true}, {"sample", "确认样号与检验要求", "area", true}, {"result", "检验结果及缺陷", "area", true}, {"rework", "返工责任人及措施", "text", false}, {"recheck", "复验日期", "date", false}, {"releasedBy", "放行人", "text", false},
	}, "关联生产任务，按确认样和检验要求登记缺陷并上传报告。不合格时分派返工与复验日期，复核结果合格后登记放行人。", "确认样、验货报告与工厂复验记录", ""},
	{"packing", "实装与唛头核对", "交付与单证", "仓库、单证", "order", false, "inspection", []string{"草稿", "已核实"}, []fulfillmentField{
		{"batch", "装箱批号", "text", true}, {"cartons", "实装箱数", "integer", true}, {"perCarton", "每箱实装件数", "integer", true}, {"cartonNos", "箱号或箱号范围", "text", true}, {"netKg", "整批净重（kg）", "decimal", true}, {"grossKg", "整批毛重（kg）", "decimal", true}, {"dimensions", "每箱长×宽×高（含单位）", "text", true}, {"marks", "外箱唛头", "text", true}, {"volume", "整批体积（m³）", "decimal", false}, {"packingVersion", "包装参数版本", "text", false}, {"consignee", "实际收货主体（拼运时使用）", "text", false},
	}, "按相同包装规格分别登记箱号、箱数、每箱件数及整批重量，对比订单和货件可装数量；核实后交给单证员制单。", "仓库装箱记录、唛头与运输委托", ""},
	{"documents", "出运单证制作", "交付与单证", "单证、跟单", "order", false, "packing", []string{"草稿", "已复核"}, []fulfillmentField{
		{"invoice", "商业发票号", "text", true}, {"seller", "卖方完整抬头及地址", "area", true}, {"buyer", "买方完整抬头及地址", "area", true}, {"invoiceDate", "发票日期", "date", true}, {"currency", "单证币种", "text", true}, {"elements", "申报要素、原产地及规格", "area", true}, {"code", "本次申报税号", "text", true}, {"reviewer", "单证复核人", "text", false},
	}, "选取已核实的实际装箱记录，同一批出运可合并不同箱规。系统按成交单价和实装数量核算金额、校验币种及毛净重，并生成可打印的商业发票、装箱单和申报资料草稿。", "订单、装箱记录及海关税则", "https://online.customs.gov.cn/ocportal/mySearch/"},
	{"customs", "报关委托与通关回执", "交付与单证", "单证、报关行", "shipment", false, "documents", []string{"待委托", "已申报", "补正", "查验", "已放行"}, []fulfillmentField{
		{"broker", "报关行及联系人", "text", true}, {"mandate", "报关委托号", "text", true}, {"declaration", "海关申报编号", "text", false}, {"eventDate", "回执或委托日期", "date", true}, {"details", "处理说明、补正或查验要求", "area", false},
	}, "按出运批次向报关行交付资料。收到申报、补正、查验、放行回执时逐次更新，上传对应回件，各次事件及附件保留在历史版本中。", "中国国际贸易单一窗口及报关行回执", "https://www.singlewindow.cn/"},
	{"bill", "提单与放单", "交付与单证", "单证、物流、财务", "shipment", false, "documents", []string{"核对草稿", "待修改", "已签发", "已放单"}, []fulfillmentField{
		{"number", "提单号", "text", true}, {"type", "提单类型", "text", true}, {"shipper", "托运人", "text", true}, {"consignee", "收货人", "text", true}, {"notify", "通知方", "text", true}, {"origin", "装货港", "text", true}, {"destination", "卸货港", "text", true}, {"seal", "集装箱号及封号", "text", true}, {"variance", "与托书或运单差异及处置", "area", false}, {"release", "放单指示及审批人", "text", false},
	}, "用托书、订单和运单核对提单草稿，记录修改。正式签发和放单时上传回件，填写放单指示与审批人。", "托书、订单及承运人正式回件", ""},
	{"tax", "退税资料核对", "售后与财税", "财务、单证", "order", false, "customs", []string{"待归集", "待补件", "已复核"}, []fulfillmentField{
		{"business", "企业及出口业务类型", "text", true}, {"code", "出口商品代码", "text", true}, {"rate", "适用退税率（%）", "percent", true}, {"effective", "税率适用日期", "date", true}, {"declaration", "报关单号与项号", "text", false}, {"purchase", "采购发票明细", "area", false}, {"sale", "出口发票明细", "area", false}, {"transport", "运输或归档凭证号", "text", false}, {"missing", "待补资料", "area", false}, {"review", "财务复核意见", "area", false},
	}, "按商品代码和适用日期向税务机关查询退税率。对照报关项号、购销发票和运输凭证列出缺件，逐项补齐后由财务复核。", "国家税务总局退税率查询说明", "https://www.chinatax.gov.cn/chinatax/c102449/c5244920/content.html"},
	{"claim", "售后与客诉工单", "售后与财税", "客服、质检", "order", true, "", []string{"待处理", "调查中", "已处理"}, []fulfillmentField{
		{"batch", "问题批次或货件号", "text", true}, {"issue", "短装、货损或质量问题", "area", true}, {"quantity", "涉及数量", "integer", true}, {"responsibility", "初步责任及依据", "area", true}, {"resolution", "处理办法及客户反馈", "area", false},
	}, "将问题定位到客户、订单行和具体批次。附上到货照片或签收凭证，分配负责人和处理期限，办结时登记解决方案与客户反馈。", "买方反馈、签收记录、质检与保险资料", ""},
}

func fulfillmentSpecFor(key string) (fulfillmentSpec, bool) {
	for _, s := range fulfillmentSpecs {
		if s.Key == key {
			return s, true
		}
	}
	return fulfillmentSpec{}, false
}
