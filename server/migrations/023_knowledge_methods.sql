-- Market research, sales analysis and quality records for the existing article reader.
INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-27',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-method-mirror-trade', '同一批贸易为何出现两个数：核对 UN Comtrade 镜像数据', '市场与选品', '市场、商品', '通用', '货物贸易',
 'https://comtrade.un.org/en/bilateral-comparison',
 $body$选品会上，业务员找到 A 国对 B 国的出口额，买手找到 B 国自 A 国的进口额。先把这两条记录并排写下，再决定用哪一个回答买手的问题。

进入 UN Comtrade 的 Bilateral data comparison，选货物、统计期和同一版本的商品分类。左列设 A 为报告方、B 为伙伴方、流向为出口，右列看 B 报告的反向流量。保存商品编码、币种、下载日及数据状态。核对伙伴归属口径、进口与出口的计价基础，并查看有无跨期到港或转口的可能。

假设两侧分别为 80 万和 92 万美元，观察差额为 12 万。想研究 B 的进口需求，可先用 B 报告的序列，给另一列加上“镜像对照”。缺报年份记为缺报。若想解释这 12 万，须再找两方元数据支持，请勿直接把差额列作运费、漏报额或新增商机。$body$,
 $tpl$报告方及流向 / Reporter and flow [ ]
伙伴及反向流向 / Partner and mirror flow [ ]
统计期间与分类版本 / Period and classification [ ]
商品编码、币种 / Commodity code and currency [ ]
两侧金额及差额 / Reported value, mirror value and gap [ ]
元数据、选用序列与理由 / Notes, selected series and reason [ ]$tpl$,
 $list$导出同一期间和商品分类下的双边对照值
查明双方计价和伙伴归属口径并标注缺报项
保存采用的序列、另一侧数值和差额解释依据$list$),
('kb-method-export-potential', '用 ITC 出口潜力图选出值得访谈的市场', '市场与选品', '市场、业务员', '通用', '已有出口记录的商品',
 'https://umbraco.exportpotential.intracen.org/media/cklh2pi5/epa-methodology_230627.pdf',
 $body$团队能用同一套设备生产多款家居品，预算只够先开发两个市场。打开 ITC 的 Export Potential Map，以出口经济体、已有产品和目标市场为单位，记录页面显示的预测期、潜在出口额、实际出口额和未实现潜力。

ITC 的出口潜力指标综合出口方供给、目的市场需求和双方贸易便利程度。比较两个市场时，要固定出口国、产品层级、币种与数据版本。准备开发全新品类时，还可单独查看产品多样化指标，并在表上标明换了指标。

假设同一产品在甲市场潜在额 500 万、实际额 300 万美元，两者相差 200 万。这个数描述该出口经济体和该目的市场之间的模型差距。落实到自己的工厂，先向目标买家核实规格、到岸成本和上架门槛，把能够验证的假设列成访谈提纲，然后再定样品预算。$body$,
 $tpl$出口经济体、目标市场 / Exporter and target market [ ]
产品层级与指标 / Product level and indicator [ ]
预测期、币种与取数日 / Horizon, currency and retrieval date [ ]
潜在额、实际额、差额 / Potential, actual and gap [ ]
拟访谈买家及待验证问题 / Buyer segment and interview questions [ ]
样品预算决定及理由 / Sampling decision and rationale [ ]$tpl$,
 $list$记录同一出口国和商品在候选市场的指标及版本
列出各市场买家规格、成本和渠道的待验证问题
依据实际访谈及工厂能力决定样品预算$list$),
('kb-method-campaign-tags', '展会二维码与跟进邮件如何区分询盘来源', '获客与触达', '市场、业务员', '通用', '线上商品目录',
 'https://support.google.com/analytics/answer/10917952?hl=en',
 $body$同一份产品目录既印在展台卡片上，也会随会后邮件发给买家。团队如已启用支持 UTM 的访问分析，可为两个入口分别生成链接，记录访问从哪一处进入。没有接入访问分析时，仍可在询盘登记表记录买家自述来源。

以秋季展为例，两条链接共用 utm_campaign=autumn_fair。卡片使用 utm_source=booth_card 和 utm_medium=qr，邮件使用 utm_source=followup_mail 和 utm_medium=email。统一使用小写，保持每个活动名称拼写一致，字段中只放渠道信息。印刷前用手机实际扫码，并测试经过短链或重定向后参数是否保留。

线上访问次数与有效询盘数分别记录。比如一家公司扫码三次后发一封邮件，核实后把这封邮件关联到一个询盘编号；买家转发链接后收到的询盘保留可见入口，自述来源另列。复盘时写明采用的是哪一种口径。$body$,
 $tpl$活动名称 / Campaign [ ]
落地页 / Landing page [ ]
入口与参数 / Placement, utm_source, utm_medium, utm_campaign [ ]
扫码后最终地址 / Final URL after scanning [ ]
询盘编号与自述来源 / Inquiry reference and self-reported source [ ]
访问数、有效询盘数、期间 / Visits, qualified inquiries and period [ ]$tpl$,
 $list$为展台卡片和会后邮件生成各自的活动链接
实测扫码和邮件跳转并复核参数拼写
将可核实的询盘与入口对应并注明统计口径$list$),
('kb-method-lead-dedup', '展会名片导入前如何识别重复客户', '询盘与跟进', '销售主管、业务员', '通用', '通用',
 'https://www.gov.uk/government/publications/the-government-data-quality-framework/the-government-data-quality-framework-guidance',
 $body$导入展会名单前先定义统计单位。一个采购集团可以有多个独立下单的法人，一个法人也可能有多名联系人。分别建立公司候选和联系人候选，保留原始行号、收集渠道和业务负责人。

借用数据质量框架中的唯一性、完整性和一致性检查，先规范公司名空格、网址域名和国家字段，再对疑似同一法人的记录查登记名称、注册地址或已确认的买家编号。不同国家共用集团域名、同姓名或共用采购邮箱，只作为人工核对线索。未确认的对照行保留待核状态。

例如，两张名片共用集团网站，一张来自德国子公司、另一张来自英国子公司。查明采购合同主体各自独立后，两家客户分别维护，在关系说明中记下共同母公司。确认为同一客户时，在主记录保留两个来源、原跟进人和历史询盘，以便业务员复查。$body$,
 $tpl$原始行、来源 / Source rows and channels [ ]
公司或联系人 / Entity level [ ]
候选公司、国家、登记名称 / Candidate entities, countries and legal names [ ]
核验依据 / Matching evidence [ ]
处理决定与主记录编号 / Resolution and surviving record [ ]
保留的联系人、跟进与复核人 / Contacts, activity and reviewer [ ]$tpl$,
 $list$分开整理公司和联系人候选重复项
核对疑似主体的登记名称、所在地或买家编号
保存原始来源和跟进历史并登记复核结论$list$),
('kb-method-quote-cohort', '一份报价改了三次，报价转单率怎样计算', '报价与谈判', '销售主管、业务员', '通用', '通用',
 'https://support.google.com/analytics/answer/9670133?hl=en',
 $body$月末按“本月订单数除以本月报价单数”复盘，会把上月谈妥的交易与本月刚发出的报价放在一起。同批次分析先规定入组事件和结果事件。团队可把这个方法用于 CRM 导出表，按首次有效报价月份分组。

一个可复核的内部口径是：同一商机第一次发出有效报价时入组，之后的修订沿用该商机编号；首次报价后 30 天内有被接受的订单就记为转单。先给每个商机完整的 30 天观察时间，再按同批的转单商机数除以入组商机数。记录取消、测试单、重复商机的处理规则。

例如 4 月有 20 个真实商机首次报价，共发 26 份版本。待每个商机都观察满 30 天，其中 5 个接单，转单率为 5 ÷ 20，即 25%。某商机同批收到两张订单仍只计一个成功商机。报告日尚未观察满的批次标“观察中”，待窗口结束再作比较。$body$,
 $tpl$入组定义、月份 / Cohort entry and month [ ]
商机编号及首次报价日 / Opportunity ID and first quote date [ ]
观察窗口与截至日 / Window and cutoff [ ]
首张已接受订单及日期 / First accepted order and date [ ]
已完整观察商机、成功商机、比率 / Mature opportunities, wins and rate [ ]
排除规则及修订版本 / Exclusions and revisions [ ]$tpl$,
 $list$按商机编号合并报价修订并确定首次报价日
核对每个商机的观察窗口和首张已接受订单
汇总完整批次并单列仍在观察的批次$list$),
('kb-method-sample-measurement', '买家和工厂测得不同尺寸：复测样品与量具', '寄样与确认', '跟单、质检', '通用', '有尺寸验收要求的样品',
 'https://asq.org/quality-resources/gage-repeatability',
 $body$同一只杯盖，工厂测得直径 79.9 毫米，买家测得 80.3 毫米。先找回双方实际测量的样品、图纸版本和原始读数，请双方在照片上圈出测点，写明内径或外径、工具、单位及测量状态。

约定同一件样品的同一特征，由同一人用同一量具重复测量，再让另一位操作员按相同方法独立测量。保留每一个原始读数、量具编号和校准状态。前后读数的散布提示重复性问题，操作员间稳定的差异值得检查测点、夹持和读数方法。这是定位分歧的初查，正式量具研究需按质量计划设计样本与重复次数。

若发现一方量了靠外沿处、另一方量了密封槽，就在图纸上标明验收截面并请买家确认。边界样品分别记录双方结果，由质量负责人依据约定公差作结论，签样单附测点照片与方法版本。$body$,
 $tpl$样品号、图纸版本 / Sample ID and drawing revision [ ]
特征、测点及公差 / Feature, measurement point and tolerance [ ]
量具编号及状态 / Instrument ID and status [ ]
操作员、轮次、读数、单位 / Operator, trial, reading and unit [ ]
差异复核与买家确认 / Review and buyer confirmation [ ]$tpl$,
 $list$让双方标出同一实物样品的测点和工具
收集重复测量及另一位操作员的独立读数
确认测量方法并将原始记录附入签样单$list$),
('kb-method-defect-checksheet', '验货时怎样区分不良件数和缺陷次数', '备货与验货', '质检、跟单', '通用', '按件检验的成品',
 'https://asq.org/quality-resources/check-sheet',
 $body$一只杯子同时有色点和划痕，应怎样记在检验表？先给每种可观察的缺陷起名，并决定计的是缺陷发生次数、出现该缺陷的件数，还是任一项目不合格的件数。开检前让两位检验员用同一件样品试填，消除统计口径分歧。

按订单、批次、箱号、单件编号逐件登记。颜色等主观判定附签样或缺陷照片编号，另留位置写未分类现象。例：检查 20 件，一件有两种缺陷，另外两件各有一种，合计 4 次缺陷、3 件不良；在这 20 件样品内，不良件占 15%。同类缺陷是否按出现位置重复计数，应事先约定。

将原始逐件表交给质检负责人，用它汇总缺陷分布。整批接收或拒收另依订单采用的抽样方案和判定条件，复检时新建批次记录并关联初检表。$body$,
 $tpl$批次、箱号与样品序号 / Lot, carton and unit ID [ ]
缺陷名称、计数单位与判定样 / Defect, count unit and reference sample [ ]
本件观察及照片 / Observations and photo reference [ ]
受检件、不良件、缺陷次数 / Units inspected, defective units and occurrences [ ]
检验员及处置依据 / Inspector and disposition basis [ ]$tpl$,
 $list$用实物试填并确认同件多缺陷的计数方式
记录每件样品的结果和可追溯的证据
分别汇总不良件与缺陷数并复核批次处置依据$list$),
('kb-method-complaint-pareto', '客诉复盘：用帕累托图排定改善顺序', '售后与复购', '售后、质检', '通用', '通用',
 'https://asq.org/quality-resources/pareto',
 $body$月末有几十封售后邮件，先按客诉编号归并往来，再约定比较期间、产品范围和每宗的主诉类别。业务员统一使用诸如“到货破损”“附件漏装”“标签错误”的可观察现象，待调查的原因另设一栏。

例如 20 宗已分类客诉中，破损 9 宗、漏装 6 宗、标签错误 3 宗、其他 2 宗。按件数降序排列，前两类累计占 15 ÷ 20，即 75%。再用相同期间、同一币种按已确认损失金额排一次；若一宗错标需要整批换标，它在金额排序里可能居首。

每次选定一个问题，指派负责人复查批次、照片与包装或作业记录。改善前后比较时补上同期发货量和样本范围；涉及安全的报告直接走相应处理程序。附上每个类别对应的原始客诉编号，使团队能从图表回到具体订单。$body$,
 $tpl$期间、SKU 与统计单位 / Period, SKU and counting unit [ ]
客诉编号与主诉 / Case ID and primary complaint [ ]
分类件数及累计占比 / Count and cumulative share [ ]
确认损失、币种与同期发货量 / Verified cost, currency and units shipped [ ]
优先事项、负责人、复查日 / Priority, owner and review date [ ]$tpl$,
 $list$将同一客诉邮件合并并核对分类总数
分别按客诉宗数和已确认损失排序
为优先类别分派调查并登记复查日与发货量$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
