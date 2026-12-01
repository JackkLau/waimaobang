INSERT INTO domestic_suppliers
    (id, region, locality, kind, name, products, contact_url, source_url, checked_on, inquiry_note)
VALUES
    ('dongguan-crafit', '东莞', '厚街镇双岗村（企业联系地址）', '企业', '广东华师傅家居有限公司',
     '实木家具、餐桌、餐椅及餐边柜',
     'https://www.crafit.com.cn/contact.html', 'https://www.crafit.com.cn/products_list/4.html', DATE '2026-11-28',
     '询问餐桌型号 [ ]、成品长宽高 [ ] 和订量 [ ]。请逐处注明面板、边框及桌腿的材种和结构，分别报整装与拆装可选方案、每箱尺寸毛重、五金备件及交仓地，并注明签约和实际生产主体。'),
    ('dongguan-tuosheng', '东莞', '大朗镇（企业联系地址）', '企业', '东莞托晟服饰有限公司',
     '针织开衫、套头毛衣及针织 Polo 衫 OEM/ODM',
     'https://www.linknit.com/contact.html', 'https://www.linknit.com/faq.html', DATE '2026-11-28',
     '附款号/技术包版本 [ ]、纱线成分及颜色 [ ]、针型 [ ]、洗后尺寸表 [ ] 和各色各码数量 [ ]。请分列现成纱色与定染的起订条件、样衣费和批量单价，书面说明样期和批量交期分别从哪次确认起算。'),
    ('dongguan-huasheng', '东莞', '茶山镇（企业联系地址）', '企业', '东莞市华圣玩具有限公司',
     '毛绒吉祥物、公仔挂件、布艺抱枕及颈枕定制',
     'https://www.toyhs.com/contact/', 'https://www.toyhs.com/', DATE '2026-11-28',
     '拟订成人家居抱枕 [数量] 件，附授权图稿版本 [ ]、尺寸和允许偏差 [ ]、面布与填充重量 [ ]。请说明可以提供的色卡、刺绣样、填充称重记录、独立包装方案，并列打样修改次数和量产起算节点。'),
    ('dongguan-ailaiwu', '东莞', '寮步镇凫山（公司联系地址）', '企业', '东莞艾来屋家居用品有限公司',
     'EVA、TPU 等材质的化妆袋、拉链袋和收纳袋',
     'https://bagofchina.com/Contact/', 'https://bagofchina.com/', DATE '2026-11-28',
     '给出化妆袋可用内尺寸 [ ]、薄膜材料/厚度 [ ]、拉链长度 [ ]、印色数 [ ] 和数量 [ ]，请列制版费、样袋、交仓价与交期。官网分别列公司与工厂，请确认本单签约、开票及生产主体和实际验货地址。'),
    ('dongguan-mingfeng', '东莞', '万江街道（总部办公地）', '企业', '东莞铭丰包装股份有限公司',
     '珠宝、消费电子等商品的展示包装，纸质及木质包装盒',
     'https://www.mingfengdg.com/h-col-112.html', 'https://www.mingfengdg.com/', DATE '2026-11-28',
     '在合作咨询表填写内装商品尺寸重量 [ ]、盒型与结构图版号 [ ]、面纸/内托 [ ]、表面效果 [ ] 及订量 [ ]。请分别列结构白样、颜色签样、模具、量产和送到 [仓址] 的费用，并确认打样厂和量产厂址。');

INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-28',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-sourcing-dg-knit-rfq', '向东莞大朗毛织厂询价时，如何把总件数拆成色码单', '询盘与跟进',
 '服装采购、跟单、版师', '东莞大朗采购', '多色多码成人针织开衫',
 'https://www.linknit.com/faq.html',
 $body$买家说“两色共 480 件”时，工厂仍需要知道每色能否满足纱线起订量，每个尺码要做多少。大朗毛织企业的公开问答列出了纱线、针型、尺寸表和打样对报价的影响，可据此补齐第一轮询价。

虚构案例：藏青 288 件、米白 192 件，两色各按 S/M/L 为 1∶2∶1 配码。藏青分别是 72、144、72 件，米白是 48、96、48 件。工厂若提示米白定染纱最低量较高，请其分别报价库存近色和原色定染，说明色卡编号、附加费及剩纱归属，交买家选定。不要自行改变订量或色号。

同一封询价附纱线成分及纱支、预期针型、色样、技术包版本和尺寸测量点。以胸宽为例，写明平铺测量位置、洗前或按约定方法洗后的测量状态和公差，要求工厂在样衣报告填实测值。分别列样费、样期、各色起订条件、批量单价和交货地点。

交付物是一张行列加总均为 480 件的色码单、一份带版本的尺寸表和买家选色记录。工厂逐项回签或列出偏差后，跟单再登记打样日期与大货报价有效期。$body$,
 $tpl$款号、技术包和尺码表版本 / Style, tech pack and size chart revisions [ ]
纱线成分/纱支、针型、批准色样 / Yarn blend and count, gauge and approved shade [ ]
各色 S/M/L 件数与合计 / S/M/L pieces and total by colour [ ]
测量位置、洗涤状态及公差 / Measurement point, wash condition and tolerance [ ]
请分别报各色起订量、现纱/定染方案、样费、单价和交期 / Please quote the MOQ per colour, stock/custom yarn options, sample charge, unit price and lead time [ ].$tpl$,
 $list$采购核算每色每码件数，将总数与买家需求核对
版师标出洗后测量位置、公差和技术包版本
向工厂索取库存色与定染的费用和样期，由买家书面选定
跟单把回签色码单、色样编号和费用偏差关联到询盘$list$),

('kb-sourcing-dg-box-cost', '比较东莞礼盒厂报价时，怎样算出首单与补单的到仓单价', '报价与谈判',
 '包装采购、成本核算、跟单', '东莞万江及周边采购', '纸板礼盒及纸内托',
 'https://www.mingfengdg.com/',
 $body$包装厂通常要先确认盒型、纸材、内托和样品。万江包装企业的公开定制流程也分别列出材料工艺、样品开发和交付。先让两家供应商按同一图样回答，再比较货物、打样刀模与送仓的合计金额。

把成品内尺寸、板厚、面纸、印色、表面效果、内托及外箱规格写入同一版询价表。约定人民币含税、同一东莞仓地址和收货条件、足量交付 1,200 个合格盒，问清各报价项是否已包含。缺成本项时请供应商写明“已含”“免费”或另行补报。

虚构案例：甲每盒 8.30 元，首单打样及刀模费共 520 元，配送 260 元，合计 1,200 × 8.30 + 520 + 260 = 10,740 元，到仓每盒 8.95 元。乙每盒 8.75 元，书面确认已含打样及刀模，配送 180 元，合计 10,680 元，到仓每盒 8.90 元；首单乙少 60 元。

若下次图样、数量、税费和配送条件相同，且甲书面确认沿用原模、免收 520 元，甲补单合计 10,220 元，乙仍报 10,680 元。把补单成立的条件写入报价附件，留存模具归属、保管期、改版重开费和两家报价有效期。$body$,
 $tpl$项目及结构图版本 / Project and drawing revision [ ]
同版规格、合格交付量、收货仓 / Common specifications, accepted quantity and receiving warehouse [ ]
含税币种及货物单价 / Currency and tax-inclusive unit price [ ]  打样与刀模 / Samples and tooling [ ]
内托、外箱、送仓及卸货 / Insert, shipping carton, delivery and unloading charges [ ]
首单合计、到仓单价及补单条件 / First-order total, delivered unit cost and repeat-order conditions [ ]$tpl$,
 $list$包装采购发出同版图纸并确认内托、外箱及验收数量
向两厂核实含税口径、一次性费用、收货地点与交付费用
成本核算分别复算首单、相同条件补单的含税到仓合计
跟单归档报价有效期和工厂书面确认的复用模具条件$list$),

('kb-sourcing-dg-plush-site-audit', '在东莞茶山验毛绒工厂，怎样从成品箱追到返修复检记录', '备货与验货',
 '采购、质量审核员、跟单', '东莞茶山采购', '成人家居毛绒靠垫',
 'https://asq.org/quality-resources/auditing',
 $body$茶山有毛绒制品生产集群。预审一家拟承接成人靠垫的工厂时，可先验证其能否从箱号查到面料批次、车缝工单、返修与放行记录。美国质量学会 ASQ 的审核指南可作为收集客观证据、跟踪整改的参考。

访厂前约定拟下单型号、实地生产地址、可查看或去标识化的资料及拍照授权。到场由审核员在在制清单和成品库中从两个实际批次各选一箱，记录箱号、挑选位置、工单和时间。沿表单核对裁片领料、车缝、检验及包装交接，拿实物标签与单据相互印证。若工序委外，列出受托场地、来回交接批次与待核证据。

虚构案例：抽中 B06 箱后，车缝交检单记 100 件，一检合格 96 件、转返修 4 件。包装账却记入 100 件，现场只找到其中 2 件的返修复检放行单。将 96 + 2 = 98 件可追到放行证据、另 2 件状态待查写入发现单，附去标识的记录号和授权照片编号。请工厂标记暂缓发运的关联箱号，追查混入原因及受影响范围，避免用这次抽查推算全厂不良率。

审核员与工厂确认责任人、完成日和复验办法。本批补齐两件的实际去向，由有权人员判定并记录处置。在后续另一批有返修的工单上，重新核对返修数、复验放行数及装箱数，保存记录号、日期与双方复核结果。仍有差额则保留未关闭事项，采购按结论确定试单条件。$body$,
 $tpl$审核地址、日期、产品和审核人 / Site, date, product and auditor [ ]
抽样依据、批次、箱号及样本位置 / Selection basis, lots, carton IDs and sample locations [ ]
工单、返修单、放行单及授权证据编号 / Work orders, rework, release and authorised evidence references [ ]
要求、实际差额、受影响范围与临时处置 / Requirement, observed gap, affected scope and containment [ ]
原因、措施、负责人和限期 / Cause, corrective action, owner and due date [ ]
复验批次、证据、签核和结案日期 / Follow-up lot, evidence, sign-off and closure date [ ]$tpl$,
 $list$审核员从现场两批选箱并记录样本来源与查阅授权
质量员核对工单、实物及返修放行单，列出数量差额和证据编号
工厂负责人登记影响范围、临时处置和整改完成时间
采购与审核员用后续批次复核执行情况并签认结论$list$)
) AS articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
