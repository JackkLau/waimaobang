-- Public business contact routes and source pages for Hebei sourcing leads.
INSERT INTO domestic_suppliers
    (id, region, locality, kind, name, products, contact_url, source_url, checked_on, inquiry_note)
VALUES
    ('hebei-tianshangxing', '河北', '保定市白沟新城白沟镇', '企业', '保定白沟天尚行箱包皮具有限公司',
     '商务双肩包、旅行包、硬壳及布面拉杆箱',
     'https://www.omaska.com/contact/', 'https://www.omaska.com/about-us/', DATE '2026-11-28',
     '背包订单附随身设备尺寸、袋口净宽、肩带结构和标识位置图。拉杆箱另列箱壳材质、含轮外尺寸和轮组要求，请按颜色与数量分列样品费、起订条件及交期。'),
    ('hebei-shangpin', '河北', '保定市高阳县', '企业', '高阳县尚品家纺制造有限公司',
     '毛巾、浴巾、方巾、提花套巾、毛巾被',
     'https://www.shangpinjiafang.com/contact_us.html', 'https://www.shangpinjiafang.com/products_list.html', DATE '2026-11-28',
     '可用目录中的 1255 纯棉素色套巾或 1252 提花套巾作对照。列明每套件数、各件成品尺寸、克重及其单位，询问色样、洗后尺寸、织标位置、按色起订条件与补单交期。'),
    ('hebei-juji', '河北', '沧州市河间市', '企业', '河间市聚基玻璃制品有限公司',
     '耐热玻璃茶壶、茶杯、双层杯、玻璃储物罐',
     'https://www.xn--3js925g.xn--fiqs8s/', 'https://www.xn--3js925g.xn--fiqs8s/index.php/index/lists?catname=about', DATE '2026-11-28',
     '官网首页提供业务邮箱和服务热线。茶杯注明使用容量与满杯容量、杯口内径和杯盖配合，询问可打样的标识工艺。请按实际使用场景回复适用温差、试验依据和单只防碎包装。'),
    ('hebei-sanxia', '河北', '邢台市隆尧县山口镇', '企业', '河北三厦科技股份有限公司',
     '铸铁锅、珐琅铸铁炊具、铸铁煎锅及烤盘',
     'https://www.cncookware.com/contact-us', 'https://www.cncookware.com/about', DATE '2026-11-28',
     '指定锅口直径、容量、带盖重量范围和适用炉具，分开询问珐琅与其他表面处理。要求按拟购型号确认颜色打样、锅盖匹配、内外包装、整箱重量及目标市场可提供的检测资料。'),
    ('hebei-boyu', '河北', '唐山市路北区', '企业', '唐山博玉骨质瓷有限公司',
     '骨质瓷餐具、茶具、咖啡具及酒店用瓷',
     'https://www.bygzc.com/Contact.html', 'https://www.bygzc.com/About/1.html', DATE '2026-11-28',
     '提供餐盘直径、套装各器型与件数、花面位置和堆叠高度。按白瓷样与装饰样分别询问费用、样期、内托和破损补件安排，要求说明目标市场资料覆盖的具体花色与器型。'),
    ('hebei-tangshan-ceramics-directory', '河北', '唐山市路北区', '市场平台', '唐山市陶瓷协会企业会员名录',
     '日用陶瓷、骨质瓷等陶瓷企业的会员网站与企业资料',
     'https://www.tstcxh.com/Home/RecMember', 'https://www.tstcxh.com/Home/MasterUrlList', DATE '2026-11-28',
     '按骨质瓷餐具、酒店杯碟等用途查会员，再通过具体企业询问器型、图案和试样。可用协会官网的公共联络方式核实会员入口，报价与生产地点由实际接单企业确认。');

INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-28',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-sourcing-he-gift-set', '一份礼盒询盘，怎样向白沟、高阳和河间分开询价', '询盘与跟进', '业务员、采购、跟单', '河北采购', '箱包、毛巾、玻璃器皿',
 'https://gxt.hebei.gov.cn/hbgyhxxht/attachDir/2025/04/2025042216232170076.pdf',
 $body$买家询一套旅行礼品，内含布包、毛巾和玻璃杯。河北省工信厅公布的首批消费名品拟入选名单列有白沟箱包、高阳毛巾和河间工艺玻璃，可据此决定先向哪一地询价。随后逐家核对工商全称、产品页、接单主体及实际生产地点，区域名录只提供寻源方向。

虚构订单共 300 套，每套 1 个包、2 条毛巾、1 个杯。给白沟企业的询价量是 300 个包，附杯子直径和装入后的袋内净尺寸。给高阳企业询 600 条，注明是两种颜色各 300 条还是同色 600 条。给河间企业询 300 个杯，同时索取含内盒的外尺寸和重量。

给三家同一个礼盒编号，各建一行货号，约定同一集货地址及最晚到仓日。分列样品费、按色起订量、单件价、内包装和送仓费用。若玻璃杯的单件包装加厚，由组套方拿三件实样试装，再回填袋口尺寸、装配费用和最晚到仓的那一项。

给买方回复前标明哪些数据有书面报价，哪些仍待样品确认。由一家组套时，把收货点数、杯子破损替换及剩余散件归属写入委托单，避免三家都以为由对方负责。$body$,
 $tpl$礼盒编号及套数 / Gift set reference and number of sets [ ]
部件、每套用量、总询价量 / Component, units per set and total units requested [ ]
规格、颜色拆分及内包装外尺寸 / Specification, quantity by colour and packed dimensions [ ]
样品费、单价、起订条件与交仓运费 / Sample charge, unit price, minimums and freight to consolidation [ ]
集货地址、到仓日期及组套责任方 / Consolidation address, arrival date and packing party [ ]
Please quote [quantity] units of [component] for set [reference], delivered to [address] by [date].$tpl$,
 $list$拆出每套用量，向三个品类逐项发送对应数量和规格
核对各报价主体、按色起订条件及送到同一仓库的费用
用含内包装的实样试装并登记不匹配的尺寸
向买方确认组套责任方、到仓日期与待确认费用$list$),
('kb-sourcing-he-opening-change', '工厂指出袋口尺寸冲突，怎样向买方确认替代方案', '询盘与跟进', '业务员、商品、采购', '河北采购', '背包、电脑包',
 'https://ipc.court.gov.cn/zh-cn/news/view-371.html',
 $body$白沟箱包工厂收到图纸后，发现指定设备可能放不进包。先把问题定位到款号、图号、版本和测量方法，请工厂画出有效开口，注明量到拉链止口还是外侧缝线。对适用中国大陆法律的承揽，《民法典》第七百七十六条要求承揽人及时提示定作人所给图纸或技术要求中的不合理之处。

虚构算例中，设备最宽 228 毫米，原图上的袋口净宽只有 224 毫米，相差 4 毫米。买方另要求至少 3 毫米总余量，故目标净开口至少 231 毫米。工厂建议保留外形、调整拉链止口，将净开口改为 233 ± 1 毫米，按下限仍有 4 毫米余量。这些尺寸仅用于演算，厚度、转角和衬垫也会影响设备能否取放。

发给买方原图和替代图，分别标出外观变化、材料、样期与费用影响，约定用带保护套的实物或买方确认的模型测试。如几何上可行但试装时拉链刮碰设备，记录接触位置，返给工厂重做样品。

让买方对指定图号和样品作明确选择，再将采购订单、生产图和验收卡更新到同一版本。客户仍在评估时，报价写明其对应的方案及有效条件，量产放行人保留待确认标记。$body$,
 $tpl$款号、原图及修订号 / Item, original drawing and revision [ ]
设备最大宽度与总余量 / Maximum device width and total clearance [ ]
原袋口与替代净开口（含公差）/ Original and proposed clear opening with tolerance [ ]
厚度、保护套及试装方法 / Thickness, sleeve and fit-test method [ ]
外观、成本和样期变化 / Appearance, cost and sample timing changes [ ]
Please select [drawing/revision] for sampling and confirm the fit test with [device or mock-up].$tpl$,
 $list$将设备尺寸、公差和袋口测量基准转给工厂核对
按公差下限计算余量并标注替代图的差异
用约定的设备或模型试装并留存测试结果
取得买方书面选择后同步更新采购和检验版本$list$),
('kb-sourcing-he-free-issue', '客户提供定制织标，签约时怎样约定短收、损耗与余料', '签约与接单', '采购、跟单、仓库', '中国境内采购', '毛巾及带织标纺织品',
 'https://fjca.miit.gov.cn/zwgk/zcwj/wjfb/art/2020/art_9f0ef44677164c5eb3a5585bf82a07cb.html',
 $body$境内外贸公司委托高阳工厂加工毛巾，并自行提供印有买方品牌的织标。这里讨论境内承揽合同的材料交接。依据《民法典》第七百七十五条及第七百八十四条，定作人按约供料，承揽人应及时检验、通知异常并妥善保管。需要更换客供材料时，应取得定作人授权。

虚构采购单需要 4,800 条合格毛巾，每条用 1 枚织标。随货单写 5,000 枚，仓库实点 4,956 枚，短收 44 枚。若双方另约预留 96 枚供打样与工艺耗用，按实收数测算，扣除成品和预留后还剩 60 枚。这只是排产预测，结算时应按实际消耗回算。

把来料批号、箱封状况、两人点数、实际可用量和缺口写入交接单，请交付方确认。工厂提议换用手头相似织标时，先冻结替代批次，请定作人核对图案授权和买方要求并书面决定。提前约定补料时间、停工等待的处理和谁批准返工。

交付后逐项平账。若交付合格品用 4,800 枚、批准样品用 35 枚、有凭证的报废用 50 枚，则应有 71 枚余料，与仓库盘点核对。将余料退回或按书面授权处置，保留收据及废料记录，避免带标物料流向其他订单。$body$,
 $tpl$客户供料及批号 / Customer-supplied material and lot [ ]
随货单数量、实收数与短收数 / Advised quantity, quantity received and shortage [ ]
合格品用量、样品与报废 / Units used for accepted goods, samples and scrap [ ]
可用结余、保管人及退料日期 / Usable balance, custodian and return date [ ]
替代、补送或报废的授权 / Authority for substitution, replenishment or disposal [ ]
We counted [actual] labels against [advised] on delivery [reference]. Please confirm the discrepancy and next action.$tpl$,
 $list$在承揽合同中约定供料、检验时点、损耗凭证和余料处置人
实点来料并让交接双方确认短收或质量差异
隔离拟替换材料并向定作人取得处置决定
用成品、打样、报废和实存数量平账并交回余料$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
