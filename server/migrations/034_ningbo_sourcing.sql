INSERT INTO domestic_suppliers
    (id,region,locality,kind,name,products,contact_url,source_url,checked_on,inquiry_note)
VALUES
    ('ningbo-beifa','宁波','北仑区小港（集团联系地址）','企业','贝发集团股份有限公司',
     '书写笔、学生及办公文具、文创礼品',
     'https://www.beifa.com/website/cooperationContact','https://www.beifa.com/website/manufacturingCenter',DATE '2026-11-28',
     '提供笔尖粗细、墨色、笔杆图样和每盒支数，分别询问现有款印标与定制笔杆的样费、适配笔芯和色样签认方式。请注明本批承制公司和工厂地址。'),
    ('ningbo-guangbo','宁波','海曙区石碶街道（广博工业园联系地址）','企业','广博集团股份有限公司',
     '纸品本册、办公文具、文创用品',
     'https://www.guangbo.net/service.html','https://guangbo.net/about.html',DATE '2026-11-28',
     '笔记本注明成品尺寸、内芯张数与页数、纸张克重、内页印色和装订方式，封面及插页另列。请分别报白样、印样、量产和逐册包装费用。通过集团总机确认本单业务团队。'),
    ('ningbo-freudenberg','宁波','鄞州投资创业中心启明路（官网联系地址）','企业','科德宝家居用品（宁波）有限公司',
     '拖把、水桶、扫帚、清洁刷及配套清洁用品',
     'https://www.fhcs-ningbo.cn/cn/','https://www.fhcs-ningbo.cn/cn/',DATE '2026-11-28',
     '写明一套包含几根杆、几个拖头、几个桶，列出拖头接口和单卖替换件要求。询问整套装箱、备件独立包装、到指定仓点的运费和卸货范围。'),
    ('ningbo-ledu','宁波','宁海县大佳何镇（官网联系地址）','企业','宁波乐度户外用品有限公司',
     '露营折叠椅、摇椅、折叠桌和露营床',
     'https://www.leduoutdoor.com/index.php/CIndex/contact','https://apr.rxhuabo.com.cn/list.html?page=64',DATE '2026-11-28',
     '发送折叠椅展开及收拢尺寸、布料和骨架要求、配袋方式。请注明报价对应样品版本、关键零件批次追溯办法及拟承制地点，承重声明另请提供对应型号的依据。'),
    ('ningbo-soloup','宁波','余姚市三七市镇（公司公开地址）','企业','宁波昇泰庭园家具用品有限公司',
     '户外折叠帐篷、折叠野营椅和凉亭',
     'https://www.solo-up.com/','https://www.solo-up.com/',DATE '2026-11-28',
     '注明遮棚的展开尺寸、收纳长度、面料、配件包清单和使用场景，要求按架体、棚布及配件组合回复。询问说明书版本、包装跌落后检查项目及备件供货条件。');

INSERT INTO team_articles
    (id,revision,title,stage,role_name,market,sku,source_url,source_checked_on,body,template,checklist,status,editor,reviewer)
SELECT id,1,title,stage,role_name,market,sku,source_url,DATE '2026-11-28',body,template,checklist,'published','系统内置',''
FROM (VALUES
('kb-sourcing-nb-notebook-rfq','宁波本册询价：把内芯张数、印面和封面拆开写','询盘与跟进','采购、业务员、跟单','中国采购 · 宁波','纸品本册',
 'https://www.formaxprinting.com/blog/book-printing-lingo-understanding-the-page-count-of-a-book',
 $body$向宁波纸品供应商询价时，买手口中的“80 页”可能是 80 个页面，也可能是 80 张纸。先取一册实样或内芯分页图，约定一张成品内芯纸的正反两面共计两页，空白面也占页数。封面、扉页和插袋逐项写明是否另计。

虚构案例：买方要 2,000 册线圈本，每册 80 张双面印线内芯纸，另配一套前后封面。询价单写每册 160 页内芯，封面另计。整单理论净用量为 160,000 张成品内芯纸，不能把它直接当作采购大纸数量。若供应商回报“80 pages”，先取回分页表核对，再安排打样。

附上裁切后尺寸、内芯克重、横线颜色、封面文件版本、线圈和独立包装要求，请对方将白样、打样和量产列开。收到回复后逐行记录偏差，买方在注明页数的样本上签认，定稿询价单引用同一版本。$body$,
 $tpl$本册询价 / Notebook RFQ　采购方及回价日 / Buyer and reply date [ ]
数量及成品尺寸 / Quantity and trimmed size [ ] books, [ ] mm
每册内芯 / Text block per book [ ] leaves = [ ] pages, including [ ] blank pages
另计部件 / Separately counted parts: cover [ ], inserts [ ], pocket [ ]
纸张、印色、装订 / Paper weight, print colours and binding [ ]
样品、量产、包装及有效期 / Sample cost, unit price, packaging and validity [ ]
Please confirm the text-block page count and list any deviations against artwork revision [ ].$tpl$,
 $list$取得分页图并由买方确认每册张数、页数和封面范围
按同一成品规格索取分项报价并标注偏差
核验样本页数与签样版本后归档回价$list$),
('kb-sourcing-nb-mop-compare','宁波清洁套装比价：把替换头和送仓费算进每套成本','报价与谈判','采购、财务、跟单','中国采购 · 宁波','拖把桶及清洁套装',
 'https://thedocs.worldbank.org/en/doc/363131585576244163-0290022020/render/COVIDRequestForQuotationGOODS.pdf',
 $body$两家工厂都报“一套”，先核实包装内的物料、替换头接口、品质版本和合格交付数量。可以借鉴货物询价文件将货价与送至最终交货点的费用分开列示的做法。采购表由团队约定统一币种、税费口径、交货点及卸货责任。

虚构案例：宁波集货仓需要 600 套，每套一杆、一桶、两个同型号拖头，统一以人民币含税、送达同一仓且均不含卸货比较。甲报每套 36 元，仅含一个头，第二个头每个 3 元，整单送仓 600 元；甲合计 (36 + 3) × 600 + 600 = 24,000 元，每套 40 元。乙报每套 39.50 元，已含两个头和送仓，合计 23,700 元，每套便宜 0.50 元。两家在本例均无其他费用。

取得备件接口、包装和到仓时段确认后，才登记这 300 元的整单差额。装不上的替换头应先作为规格偏差处理。若第三家送仓费用未报，金额填“待回价”，不要以零参与排名。最后记录样品适配、报价期限及选择理由。$body$,
 $tpl$比价项目 / Quote comparison [ ]　数量、币种、税费、同一交货点 / Qty, currency, tax basis, delivery point [ ]
基准套装及合格条件 / Required kit and acceptance criteria [ ]
供应商 A / Seller A: 单价 [ ] + 补配件每套 [ ]；整单运费 [ ]；其他费用 [ ]
供应商 B / Seller B: 单价 [ ] + 补配件每套 [ ]；整单运费 [ ]；其他费用 [ ]
交付总价 / Delivered total = (unit price + missing components per kit) × quantity + freight + other charges
每套成本、差额和未确认项 / Per-kit cost, difference and open items [ ]
有效期、批准人及理由 / Valid until, approver and decision [ ]$tpl$,
 $list$统一每套物料、税费和送仓边界并确认配件接口
分家计算交付总价及每套成本，单列未回价项目
复核报价有效期并归档样品结论和采购决定$list$),
('kb-sourcing-nb-folding-chair-audit','宁波折叠椅验厂：从一箱成品倒查铰接件和返工记录','备货与验货','质检、采购、跟单','中国采购 · 宁波','折叠椅和户外家具',
 'https://asq.org/quality-resources/auditing',
 $body$首次采购折叠椅时，和拟承制地点约定这次现场审核的型号、工序、准入依据及可查看的记录。按 ASQ 对过程审核的说明，将实际作业、记录和约定要求相互核对。审核结果写明现场覆盖的范围，承重及使用安全声明另凭相应技术评估与测试证据审核。

虚构案例：买手到宁海一家候选工厂验厂。经同意，从两批成品各抽一箱，挑一张椅子，以外箱批号倒查组装工单、铰接件来料批号、放行人及返工记录。抽查数量仅作本次过程核验。第二箱的记录只有成品日期，找不到对应来料批次。拍下允许记录的工单编号，写明缺口、可能涉及的库存及负责人，要求工厂隔离待查范围。

整改后，采购方核对受影响库存的处置及补登依据，再另抽新批次从箱号追到来料收货单。只有真实记录前后能对应、整改措施在新批次有效，才由复核人关闭该项。保留未覆盖的外协工序、补充验证安排和放行决定。$body$,
 $tpl$现场过程审核 / On-site process audit　实际地址、主体、型号 / Site, entity and model [ ]
审核要求、工序和抽样范围 / Criteria, process and sample scope [ ]
样箱编号 → 组装工单 → 铰接件批号 / Carton → work order → hinge lot [ ]
观察、记录编号与差异 / Observation, record reference and gap [ ]
受影响范围、隔离、整改责任与到期日 / Affected stock, containment, owner and due date [ ]
新批次复查证据、关闭人及日期 / New-lot evidence, closure reviewer and date [ ]
请列出外协或尚未核实的工序 / Please identify outsourced or unverified processes [ ].$tpl$,
 $list$确认实际承制地点、允许取证范围及验厂依据
抽取成品箱并追溯工单、零件来料及返工凭据
核对受影响库存处置，以新批次复验记录决定是否关闭问题$list$)
) AS articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
