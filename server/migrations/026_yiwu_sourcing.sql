INSERT INTO domestic_suppliers
    (id, region, locality, kind, name, products, contact_url, source_url, checked_on, inquiry_note)
VALUES
    ('yiwu-yunan', '义乌', '义乌国际商贸城四区81门2楼6街35276商位', '企业',
     '义乌市雨楠日用品有限公司', '空调罩、冰箱罩、浴室用品及清洁布',
     'https://www.yiwugo.com/hu/0434895.html', 'https://www.yiwugo.com/hu/0434895.html', DATE '2026-11-28',
     '请按附件中的冰箱长、宽、高，建议罩子的成品尺寸和允许偏差。两个尺寸各需[数量]件，同一花色能否合计起订？请分列样品费、单件包装尺寸和送到[仓库]的日期。'),
    ('yiwu-zhuochen', '义乌', '义乌国际商贸城六区130门3楼4街73328、73329商位', '企业',
     '浙江卓晨家居用品有限公司', '布艺收纳箱、收纳袋、旅行收纳用品',
     'https://www.yiwugo.com/hu/0673328.html', 'https://www.yiwugo.com/hu/0673328.html', DATE '2026-11-28',
     '请为[款号]折叠收纳箱列出面料、支撑件材质、展开及折平尺寸。按[数量]个、[颜色配比]发货时，每箱各色装几件，外箱多大，含内袋和送仓运费的金额是多少？'),
    ('yiwu-hewei', '义乌', '义乌市福田街道中福广场3号楼3403-6室（联系地址）', '企业',
     '义乌市荷围厨房用品有限公司', '锅具、厨房用具及厨房收纳用品',
     'https://heweikitchen.com/', 'https://heweikitchen.com/', DATE '2026-11-28',
     '请按[目标市场]和[预算]推荐两款锅具，逐款列锅体和手柄材质、锅径、锅盖是否随附、单套净重。能否提供对应型号的材质资料、样品报价和整箱装载数量？'),
    ('yiwu-weibo', '义乌', '义乌国际商贸城三区60门2楼13街（商铺页标示）', '企业',
     '义乌市炜搏文具有限公司', '学生与办公文具，包括修正带、铅笔、订书机',
     'https://www.weibo-group.com/index.php?route=information/contact',
     'https://www.chinagoods.com/store/goodsdetail/1706513331594813441', DATE '2026-11-28',
     '请就[款号]修正带确认带芯宽度和长度、能否更换带芯、内盒装数，区分通用包装和买方自有图案包装的打样费、各色起订量及交期。能否寄同一规格的实物样？'),
    ('yiwu-huaben', '义乌', '义乌国际商贸城四区北3号门1楼13街30558商位', '企业',
     '义乌市华奔袜业有限公司', '成人及儿童袜，包括棉袜、羊毛袜及毛圈袜',
     'https://www.yiwugo.com/hu/0430985.html', 'https://www.yiwugo.com/hu/0430985.html', DATE '2026-11-28',
     '请为[款号]中筒袜按袜身和其他部位说明实际纤维成分、对应鞋码和测量方法。三个颜色各[双数]双能否混批？请附每色每码的可供数量、成双包装方式和补货日期。'),
    ('yiwu-yiwugo', '义乌', '义乌国际商贸城各区（按行业和商位定位）', '市场平台',
     '浙江义乌购电子商务有限公司（义乌购）', '义乌小商品市场采购平台，可按产品、商铺及市场分区寻找经营户',
     'https://www.yiwugo.com/', 'https://h.yiwugo.com/doc/about_yiwugo.html', DATE '2026-11-28',
     '我在找[品类、材质、规格]，希望在[日期]前到义乌看样。请问该到哪个市场、楼层或行业专区找商户，怎样查看公开商位资料并逐店发询盘？');

INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-28',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-sourcing-yw-mixed-rfq', '义乌混批询价：按款、色、码算出买家实际要订多少', '询盘与跟进', '采购、业务员', '义乌采购', '多颜色、多尺码的小商品',
 'https://www.yiwugo.com/hu/0430985.html',
 $body$义乌商户有时在店铺公告中写“支持混批”。买家如果要按颜色补货，先拿到买家的款号、颜色与尺码数量表、允许替代的范围和最迟到仓日。把公告链接记作询价线索，每一笔的组合方式仍要向店家确认。

一行写一个款色码，并在表头注明计量单位。请商户分别回答每色、每款和整单最低数量，能否跨色或跨款累加，价格阶梯按哪一级计算。请同时标出整包倍数、实际可供量及锁货期限。店家只回一个数字时，带着买家原配比再问一遍“照这张表能交多少，每一行多少钱”。

虚构算例：买家要同尺码三色袜，共120双，黑30、灰50、蓝40。甲商户确认三色合计满120双且可逐双配货，原配比可下单。乙商户要求每色至少60双，按三色最低数就要180双，比需求多60双。先把乙方案多出的黑30、灰10、蓝20双及相应货值列给买家；如买家拒绝增加数量，就保留甲方案继续确认交期。

把实际可供数量逐行填回买家询价单。备选色、改数量或分批补货须有买家书面选择。最终保存带日期的商户回价、价格有效期和买家接受的配比，转交报价同事。$body$,
 $tpl$询价号、款号和计量单位 / RFQ, style and unit [ ]
请逐行确认颜色、尺码、需求量及可供数 / Please confirm colour, size, requested and available quantity per line [ ]
每色、每款、整单最低数及整包倍数 / Minimum per colour, per style and per order, plus pack multiples [ ]
允许混批的范围及阶梯计价口径 / Permitted mix and basis for quantity breaks [ ]
实际数量、单价、币种、送仓费及可到仓日期 / Confirmed quantity, unit price, currency, delivery fee and arrival date [ ]
回价有效期、替代方案和买家选择 / Quote validity, alternatives and buyer decision [ ]$tpl$,
 $list$采购：为每个款色码登记需求量、单位和商户回价日期
采购：按商户回复验证每行起订、整包倍数及整单金额
业务员：取得买家对增订、替色或分批补货的书面选择
报价员：将获选配比和有效期录入本次报价$list$),
('kb-sourcing-yw-stall-parties', '义乌商位签约：核对销售方、收款方和实际交货方', '签约与接单', '采购、财务、合同负责人', '义乌采购', '通过市场商位采购的商品',
 'https://banshi.beijing.gov.cn/pubtask/bhyjs/lxfw/%E4%BC%81%E4%B8%9A%E8%90%A5%E4%B8%9A%E6%89%A7%E7%85%A7%E4%BF%A1%E6%81%AF%E6%A0%B8%E9%AA%8C%EF%BC%88%E6%93%8D%E4%BD%9C%E6%8C%87%E5%8D%97%EF%BC%89.pdf',
 $body$看样时记下商位号、报价单编号和商户使用的店名。准备付定金时，向对方取得拟签约主体的登记全称、统一社会信用代码、合同样稿、收款户名，以及实际交货方和可能的开票方。把商位对应哪个主体、每个主体负责哪项交付写在一张表上。

采购按政务服务指南在国家企业信用信息公示系统查询拟签约企业，优先用统一社会信用代码排除重名，留存核验日期与结果。再核对合同抬头、签署人授权和收款户名。若第三方交货或代收，通过已确认的商户或公司渠道交叉核实关系和授权范围，请财务审核金额、币种、订单号及收款安排，质检和售后责任也要在合同中找到对应方。

虚构算例：看样在甲商位，合同写乙公司，60,000元货款的30%定金却被要求付给丙公司。将18,000元标记为“待核实”。采购向乙公司取得与订单匹配的安排说明，由财务通过独立核实的联络渠道复核。若对方改为乙公司收款，取得更正后的付款文件再审；若仍由丙收款，按本企业授权流程审查凭据和风险。任一路径未获认可，保持定金待付。

经办人将已核实的主体清单、合同版本、收款复核记录和交货联系人交给跟单。只有付款条件、收款对象和承担责任的主体都有书面依据，才把这笔定金列入待执行付款。$body$,
 $tpl$买方订单号、商位号、报价单号 / Buyer PO, stall and quotation references [ ]
合同卖方全称和统一社会信用代码 / Contracting seller and Unified Social Credit Code [ ]
收款户名、与卖方关系、授权依据 / Beneficiary name, relationship to seller and authority [ ]
发货方、开票方和售后责任方 / Dispatching party, invoicing party and party handling claims [ ]
复核渠道、日期、经办人和付款决定 / Verification channel, date, reviewer and payment decision [ ]$tpl$,
 $list$采购：核对企业登记记录、商位与报价单，记下取证日期
合同负责人：对照合同、收款通知及第三方授权，明确交货和售后责任
财务：独立复核收款安排和定金金额，标记批准或待补材料
跟单：把已批主体及对应联络渠道交接给收货和对账人员$list$),
('kb-sourcing-yw-consolidation-cutoff', '义乌多商户拼单：在接单前倒推出每家到仓时间', '签约与接单', '订单跟单、集货仓、业务员', '义乌集货', '多商户拼箱货物',
 'https://ref.gs1.org/guidelines/logistic-label/',
 $body$买家的一张订单同时向几家义乌商户采购时，先从指定集货仓取得收货窗口、预约方式、验收及重新装箱所需时间，再向货代确认交仓截止时点和时区。逐家确认备妥日、提货安排、预计到仓日和箱数。只有写明到哪个地点和由谁接收，才能判断几个日期是否可以放在一起比较。

每家使用独立的采购子单号，外箱编号加上商户标识，明细表记录箱号、所装款色、件数和买家订单行。请仓库按箱登记实收、破损和差额。买家如要求 GS1 物流标签，按其收货规范及 GS1 指南识别物流单元、核对 SSCC；内部箱号用于本单对照，另设字段保存客户要求的标准编码。

虚构算例：甲4箱、乙3箱、丙2箱，共9箱。货代要求7月12日16:00前交齐，仓库预留4小时验收交接，三家最迟应于当天12:00到仓，以上均为北京时间。丙回复13:00才能到，整票晚于仓内截止1小时。跟单就7箱先走、2箱补发向货代核价并请买家确认是否允许分运，同时取得9箱一起改期的下一窗口和费用。买家选择整票延后，就同步更新三张子单和对外承诺。

接单版本要列明适用的交仓窗口、剩余风险及允许分运的条件。实货到仓后，拿仓库回单逐箱勾对；若商户只提供发货通知，继续追踪实际签收入库。按买家选定方案更新预计发运时间，再向货代交接已验收箱单。$body$,
 $tpl$买家订单、集货仓、时区 / Buyer PO, consolidation warehouse and time zone [ ]
商户、子单、箱号范围和件数 / Supplier, sub-order, carton IDs and piece count [ ]
预约到仓、仓内处理用时、交仓截止 / Booked arrival, handling allowance and handover cut-off [ ]
实收箱数、缺件及对应订单行 / Cartons received, shortages and affected PO lines [ ]
分运或改期的费用、买家确认和新时间 / Split or rollover cost, buyer approval and revised timing [ ]$tpl$,
 $list$跟单：逐家收取备妥、提货、到仓时间和可辨识的箱单
集货仓：确认预约窗口和处理用时，逐箱登记实收与差异
业务员：取得分运或改期费用，并保存买家对方案的选择
跟单：更新主单和子单交期，将已验收的实际箱数交给货代$list$)
) AS content(id, title, stage, role_name, market, sku, source_url, body, template, checklist);
