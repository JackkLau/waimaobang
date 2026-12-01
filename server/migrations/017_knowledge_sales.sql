INSERT INTO team_articles (
  id, title, stage, role_name, market, sku, source_url, body, template, checklist,
  revision, status, editor, reviewer, source_checked_on
)
SELECT id, title, stage, role_name, market, sku, source_url, body, template, checklist,
       1, 'published', '系统内置', '', DATE '2026-11-27'
FROM (VALUES
  (
    'kb-sales-market-series', '用同一统计口径筛出首批目标市场', '市场与选品', '市场研究员、销售主管', '全球', '全部',
    'https://comtrade.un.org/en/reference-tables',
    $body$把同一款商品在候选市场的进口变化做成可复查的底表，供团队决定下次访谈哪一类买家。

先取工厂的材质、用途和构造说明，请报关同事确认用于研究的 HS 版本及候选编码。到 UN Comtrade 选各目的地为报告方、进口为流向、世界为伙伴。用相同版本、币种和完整年度下载数据，保存查询条件及下载日期。

并排看最近几个完整年度的进口额、数量和主要供应来源。缺报的月份保留为空。例如某市场今年只有前三季度数据，先与去年同期比较，再单列全年数据。遇到换版拆分编码，先核查对应关系，再决定能否合并。

把候选市场分别交给一名销售核对当地渠道、目标价和起订量。交付物是一张可以重复查询的市场表，每个入选市场都有一条待买家访谈验证的假设。$body$,
    $template$请就 [SKU] 在 [市场] 核实 [渠道/目标价假设]，并于 [日期] 回传一条买家反馈。
Please validate [channel or price assumption] for [SKU] in [market] and return one buyer observation by [date].$template$,
    $checklist$归档商品说明和候选 HS 版本
保存报告方、流向、期间和数量单位
标出缺报月份或编码变化
分派目标市场访谈并登记反馈$checklist$
  ),
  (
    'kb-sales-market-eu-entry', '在接欧盟询价前查清产品准入资料', '市场与选品', '产品经理、合规负责人', '欧盟', '全部',
    'https://trade.ec.europa.eu/access-to-markets/en/content/help-my-trade-assistant-0',
    $body$同一商品从不同原产地发往不同目的国，报价前要复核的税费、手续和产品要求可能不同。

收齐产品用途、材料清单、制造地点、出货地、目的国和买方拟用的商品编号。打开欧委会 Access2Markets 的 My Trade Assistant，按对应路线检索商品，分别保存税费、手续及产品要求页面。把原产地判断依据与实际起运地分开记录。

例如客户要求一款玻璃罐用于食品储存，应将罐身、盖子和密封件的接触用途交给合规负责人逐项核对。把已有检测资料与买方要求的型号、用途和市场对应起来，遇到缺项就给出补证责任人及预计日期。

由负责人员给出可以报价、附条件报价或暂停的结论。报价底稿应能追溯到路线、查询日期、已备资料和未决条件。$body$,
    $template$[SKU] 拟从 [原产地] 进入 [目的国] 用于 [用途]。请确认贵方要求的资料及提交日期 [日期]。
[SKU] is intended for [use] in [destination], with origin [origin]. Please confirm the documents required on your side and the submission date [date].$template$,
    $checklist$确认用途、原产地与目的国
保存查询条件及结果页
核对现有资料的型号和用途
记录补证期限与报价放行结论$checklist$
  ),
  (
    'kb-sales-market-validation', '把进口增长信号变成可验证的买家假设', '市场与选品', '市场研究员、业务员', '全球', '全部',
    'https://uncomtrade.org/docs/does-un-comtrade-provide-buyer-supplier-level-data/',
    $body$行业进口额上涨后，先寻找订单机会可能出现在哪种渠道，再安排开发投入。

准备进口统计的商品范围、客户历史询盘、已授权使用的展会反馈及现有 SKU 的起订量。UN Comtrade 公开数据汇总到国家和商品层面。要验证具体买家，应再从企业公开采购需求、自有 CRM 或买家主动回应中获取证据。

例如同一类饮具进口额增长，可能来自酒店补货，也可能来自零售商换季。给两条假设分别记下能区分它们的观察项，如询盘是否要求单件零售包装、是否固定频率补货，然后访谈相应渠道。标明每条观察来自何人、哪一日期及哪个市场。

完成时列明支持某条假设的证据、反例和下一次取证动作。证据仍少的市场保留为待验证，避免直接把行业增长折算为公司订单。$body$,
    $template$关于 [品类]，我们想了解贵司 [渠道] 在 [期间] 更看重 [包装/补货频率] 的哪一项？
For [category], which matters more to your [channel] in [period], [packaging option] or [replenishment frequency]?$template$,
    $checklist$标明统计商品范围和时间窗
为两类潜在渠道分别写下可验证问题
关联经授权使用的询盘或访谈记录
记录反例并决定下一轮验证动作$checklist$
  ),
  (
    'kb-sales-lead-ted', '从 TED 公告筛选仍可参与的采购项目', '获客与触达', '渠道开发、投标负责人', '欧盟公共采购', '全部',
    'https://ted.europa.eu/en/help/search-browse',
    $body$用采购公告中的标段、截止时间和指定渠道判断是否投入投标准备。

备好产品关键词、可供地区、交付周期和候选 CPV 分类。先在 TED 组合关键词与 CPV，再限制履约地点和公告类型。打开最新版公告及其更正，分别记录招标机构、标段、资格文件、提问平台和提交时区。

例如同一次检索同时返回采购邀请和授标结果。将授标结果用于了解往届采购内容；需要投标的机会则进入采购邀请的原始文件，核对该标段是否仍开放、是否允许本企业参与。遇到资格不明，通过公告指定渠道提问，并记录答复期限。

交接时给出投标或放弃的理由、负责人、下一截止点及公告版本。只把有具体动作和可行交期的项目排入本周计划。$body$,
    $template$关于公告 [编号]、标段 [标段]，请确认 [资格或技术问题]。我们将通过 [指定平台] 在 [期限] 前提交。
For notice [number], lot [lot], please clarify [eligibility or technical question]. We plan to submit via [named portal] by [deadline].$template$,
    $checklist$保存最新版公告编号及标段
核实资格、截止时区和合适的递交通道
记录更正公告及待澄清事项
登记投标决定与负责人$checklist$
  ),
  (
    'kb-sales-lead-uk-identity', '把英国买家的商号对应到实际签约主体', '获客与触达', '业务员、客户档案管理员', '英国', '全部',
    'https://www.gov.uk/get-information-about-a-company',
    $body$先确认哪家注册公司对订单负责，再建立或合并客户档案。网站上的品牌和邮箱签名常常只显示商号。

向买方索取法定名称、公司编号、注册地址和采购联系人的职务。用公司编号在 Companies House 查询名称、注册状态和地址，将核验日期及登记页存入 CRM。核对买方的采购文件，向其确认品牌与合同主体的关系。

例如两家名称相近的公司共用同一品牌，收货地址又是第三方仓库。分别记录签约方、收货方和账单联系人；找不到编号对应关系时，保留线索单独复核。涉及付款或授权的异常，另取可信渠道核对。

当公司编号、采购文件抬头和买方书面说明可以互相对照时，写明匹配结论；任何尚未解释的差异须有指定复核人。$body$,
    $template$为核对订单 [编号] 的买方抬头，请确认法定名称 [名称]、注册编号 [编号]，以及 [品牌] 与签约公司的关系。
For order [reference], please confirm the legal name [name], company number [number], and how [brand] relates to the contracting company.$template$,
    $checklist$索取买方名称和公司编号
保存登记页与查询日期
核对订单抬头、签约方和收货方
记录差异、确认人及核验结论$checklist$
  ),
  (
    'kb-sales-lead-uk-contact', '展会线索入库后的英国电子营销许可与拒联', '获客与触达', '业务员、销售主管', '英国', '全部',
    'https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/',
    $body$展后先区分买家要求的资料和后续营销，再决定由谁、通过哪个地址联系。

导入名片前记录采集地点、当时的要求、联系地址来源及允许的用途。核对订户类型和适用规则。英国 ICO 对公司订户与个体经营者等的电子营销有不同说明；信息不足时交负责人确认。联络前与团队拒联名单比对。

例如个体店主仅要求收到现场谈过的帆布袋规格，可以据其请求回复这项资料，随后将营销资格保持待核实。买家拒绝营销时，记录对象、渠道和时间，并同步到后续导入批次的筛查流程。

完成时每条线索都有来源、用途、处理依据和负责人。正式营销邮件使用清楚的发件人身份和便于拒收的回复方式。$body$,
    $template$依您在 [展会] 的要求，附上 [SKU] 的 [资料]。如您此前订阅了产品信息，可回复 [拒收方式] 停止接收。
As requested at [event], attached is [document] for [SKU]. If you previously subscribed to product updates, you can opt out via [method].$template$,
    $checklist$登记采集场景与买家请求范围
核对订户类型及营销联系依据
检查拒联记录并登记复核人
同步新拒联请求至后续导入筛查$checklist$
  ),
  (
    'kb-sales-rfq-clarify', '把一句询价拆成能核价的一份 RFQ', '询盘与跟进', '业务员、采购跟单', '全球', 'DW-001',
    'https://www.trade.gov/pro-forma-invoice',
    $body$买家说“请报 1,000 个杯子的最好价格”时，先把影响价格和交期的缺项一次问清。

保留询盘原文、商品链接和附件。已知项目直接带入回复，如 SKU、容量和数量，待确认项集中为规格版本、定制方式、包装、交货地点和时间。区分目标到仓日、预计发货日及买方内部决策日。

例如买家需要在 9 月 10 日到仓，并要求两种印刷图案。分别确认两款数量和图稿到齐时间，并请工厂按每款开机核价。买方尚无最终图时，可以用明确写出的印刷假设提供预算价，记录重新核价的触发条件。

收到澄清后，将可直接报价的项目转给核价人，将其余缺项按责任人与回复日挂在原询盘下。$body$,
    $template$关于 [RFQ]，我们记录的是 [SKU/规格]、[数量/单位]。请确认各图案数量、包装及 [地点] 的目标到仓日期，便于出具 [报价版本]。
For [RFQ], we have [SKU/specification] and [quantity/unit]. Please confirm the quantity per artwork, packaging and required arrival date at [place] so we can issue [quote version].$template$,
    $checklist$保存原询盘、链接和附件版本
逐项标注数量、规格及定制待定项
区分发货日与目标到仓日
收到买家回复后指定核价人$checklist$
  ),
  (
    'kb-sales-rfq-pack-units', '厘清买家所说的一件、一套和一箱', '询盘与跟进', '业务员、商品管理员', '全球', 'TX-005',
    'https://ref.gs1.org/standards/ppm/',
    $body$报价前把销售单位、内包装和运输箱换算成同一张表，避免数量正确、实际供货量却差一倍。

向工厂索取当前包装版本、装箱明细和实测包装尺寸。按每套件数、每内盒套数、每外箱内盒数逐层登记。尺寸和重量必须对应具体层级并注明单位；GS1 的商品与包装测量标准可供双方统一测量口径。

例如一套含两条厨房巾，单箱装 20 套。买家写“1,200 towels”时，请其确认要 1,200 条还是 1,200 套。若确认按条采购，则为 600 套、30 箱；若允许散箱，另行注明尾箱规则与计价单位。

把书面确认的数量、单位、每箱装量及套价关联询盘，确保报价、采购单和装箱表使用同一换算关系。$body$,
    $template$[SKU] 每套含 [件数] 件，每箱装 [套数] 套。请确认 [订购数] 指 [件/套]，对应 [总套数] 套、[箱数] 箱。
Each [SKU] set contains [pieces] pieces, with [sets] sets per carton. Please confirm whether [order quantity] means [pieces/sets], equivalent to [total sets] sets in [cartons] cartons.$template$,
    $checklist$取得工厂当前装箱版本
记录各包装层级和实测单位
复算订货量、整箱数及尾箱
让买家确认销售单位后关联询盘$checklist$
  ),
  (
    'kb-sales-rfq-credit-review', '新买家提出赊销时准备授信评审材料', '询盘与跟进', '业务员、信用经理', '全球', '全部',
    'https://www.trade.gov/company-and-partner-risk',
    $body$询盘阶段出现首单账期要求时，将客户身份、付款意愿和本单风险敞口分别提交给信用负责人。

收齐签约主体、买方要求的账期起点、拟出货日期、预计金额、预付款及历史收付记录。征得相应授权后，可补充商业资信报告和交易参考人；记录报告覆盖主体与日期，把买方自述与独立核实的资料分别注明。

例如买方要求两批各 2 万美元、提单日后 60 天付款。若第二批出货早于第一批到期且没有预收，峰值应收可能达到 4 万美元；还需加上该主体其他未结款项。财务据公司政策决定额度、期限、担保或替代付款安排。

业务员归档审批人、可占用额度、失效日期及逾期后的暂停条件，再把获批方案写进报价。$body$,
    $template$针对 [买方] 的 [账期] 请求，预计峰值敞口为 [金额/币种]。请按 [依据] 核定额度、到期日和放行条件。
For [buyer] requesting [credit terms], peak exposure is estimated at [amount/currency]. Please assess the limit, expiry and release conditions using [supporting evidence].$template$,
    $checklist$核对法定主体与账期起算事件
登记历史回款和资料核验日期
按各批次计算最高未收金额
归档授信决定与到期复核日$checklist$
  ),
  (
    'kb-sales-sample-signoff', '区分外观样与可投产的确认样', '寄样与确认', '样品跟单、质量负责人', '全球', 'DW-001',
    'https://treaties.un.org/doc/Publication/UNTS/Volume%201489/volume-1489-I-25567-English.pdf',
    $body$收到“样品不错”的回复后，先确认买家认可的属性，再决定哪些工序可以放行。

备齐图稿、材料表、样品编号及量产规格。让工厂和买家各留可追溯样或一致的记录。逐项标出样品能代表的颜色、结构、表面处理和包装；对仅作展示的属性写清差异。联合国《国际货物销售合同公约》第 35 条涉及样品或模型与货物相符的问题，具体订单还要核对合同约定及适用法律。

例如 DW-001 样品使用旧版杯盖，买家只确认杯身喷涂颜色。请其明确回复“杯身颜色通过，杯盖待复样”，把杯盖结构验证列为独立放行条件。

确认记录应包含样品号、规格版本、买方确认人、日期和每项结论，能够逐项传给采购及质检。$body$,
    $template$请就样品 [编号/版本] 分别确认 [属性 A] 和 [属性 B]。已通过项目为 [项目]，待复样项目为 [项目]，计划日期为 [日期]。
For sample [ID/version], please confirm [attribute A] and [attribute B] separately. Approved items are [items]. Items requiring resampling are [items], targeted for [date].$template$,
    $checklist$标明确认样编号及量产规格版本
区分外观展示项与可验收属性
取得逐项确认、确认人和日期
把待复样项交接给采购与质检$checklist$
  ),
  (
    'kb-sales-sample-customs', '寄送免费样品时准备清关与费用资料', '寄样与确认', '样品跟单、物流专员', '全球', '全部',
    'https://www.dhl.com/discover/en-us/global-logistics-advice/essential-guides/how-to-prepare-a-commercial-invoice',
    $body$样品免费提供给买家，跨境寄送仍要按路线及承运人的要求说明样品用途、货物信息和申报价值。

先确认收件公司、可联系的收件人、完整邮编、清关联络人及运费承担方。请报关或物流人员核定物品描述、原产地、数量、价值依据和所需单据，并让买方确认可能产生的进口费用如何处理。

例如寄两只免费杯样，品名写明不锈钢随行杯、容量和评估用途，保存工厂成本或同类销售资料作为核值依据。申报数值按适用规定核定，不能因客户未付样费便自行填零。把样品费账目与快递费报价另行保存。

寄出后将运单、单据版本及样品编号关联起来，跟进签收和评价。承运人要求补料时能迅速定位原申报人和支持文件。$body$,
    $template$样品 [编号] 将用于 [评估用途]，由 [方] 承担运费，进口费用安排为 [安排]。请确认收件及清关联系人 [姓名/方式]。
Sample [ID] is for [evaluation purpose]. Freight is payable by [party], and import charges are arranged as [arrangement]. Please confirm the delivery and customs contact [name/details].$template$,
    $checklist$确认收件、清关与费用分工
核对品名、数量、原产地及价值依据
关联样品号、单据和快递运单
登记签收及买方评价期限$checklist$
  ),
  (
    'kb-sales-sample-colour', '在买方门店光源下复核染色样', '寄样与确认', '纺织跟单、质检员', '全球', 'TX-005',
    'https://www.datacolor.com/business-solutions/blog/what-is-metamerism/',
    $body$当两块织物在办公室看似相同、进入门店却出现明显色差时，应按双方约定的光源、材质和实物标样重新比对。

取得买方认可的实体色样或确认样、面料成分及染色批号。要求买方说明销售现场常用光源，质检按约定条件将实物标样与本次色样并排评估。记录光源、观察条件、方向和样品版本；如双方约定仪器指标，再记录设备条件和结论。

例如再生纤维和原纤维混纺的厨房巾在日光下接近，在指定门店灯光下偏色。将两种光源下的观察分别填写，发出复样请求，并保留旧样供比对。屏幕照片可用于定位差异，实际放行依据按买方约定留存。

由买方确认可接受光源范围与允许的差异，工厂将最终确认样编号写入投产通知。$body$,
    $template$色样 [编号] 对照 [标样]，在 [光源 A] 下观察为 [结果]，在 [光源 B] 下为 [结果]。请确认 [接收/复样] 及适用范围。
Compared with [standard], sample [ID] shows [finding] under [light A] and [finding] under [light B]. Please confirm [accept/resample] and the scope of approval.$template$,
    $checklist$登记实物标样与染色批号
约定评估光源和观察方法
记录各光源下的结果与差异
取得书面决定并交接最终样号$checklist$
  ),
  (
    'kb-sales-quote-fx-margin', '把外币报价换算成可复核的毛利率', '报价与谈判', '报价员、财务', '全球', '全部',
    'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
    $body$让销售和财务使用同一成本边界、汇率方向和回款币种，避免把加价率填成毛利率。

收集供应商有效报价、包装费、按该贸易术语由卖方承担的物流费用，以及财务认可的询价汇率和时间。确认汇率是每单位外币折算多少本币。欧洲央行公布外汇参考汇率并说明其参考性质；实际核价应保存企业可以采用的银行报价、费用或保值安排。

举例说明算法。假设单件成本合计人民币 42 元，内部情景汇率为每美元 7 元，则成本为 6 美元。目标毛利率 20% 时，报价为 6 ÷（1 − 20%）＝7.50 美元。若按 6 × 1.20 报 7.20 美元，毛利率约为 16.7%。这些数值仅用于演算。

在报价底稿上更换一个不利汇率重算，并记录需要重新审批的触发条件。审批人能从原始费用和汇率还原每一档单价，方可发给客户。$body$,
    $template$[报价号] 使用 [日期] 的 [本币/外币方向与汇率]，单位成本 [金额]，目标毛利率 [比例]。若 [条件] 变化，请先复核。
Quote [reference] uses [rate and currency direction] dated [date], unit cost [amount] and target gross margin [rate]. Recheck before release if [condition] changes.$template$,
    $checklist$留存供应商报价、卖方费用及有效期
注明汇率方向、来源和采集时间
按销售收入作为分母复算毛利率
测试不利汇率并保存审批决定$checklist$
  ),
  (
    'kb-sales-quote-delivery-point', '用实际交货地点讨论 FCA 与 FOB', '报价与谈判', '业务员、物流负责人', '全球', '全部',
    'https://academy.iccwbo.org/incoterms/article/incoterms-2020-fca-or-fob/',
    $body$报价单只写港口城市，容易让工厂、货代和买方对交货地点产生不同理解。先画出货物流向，再定贸易术语。

向工厂和买方指定货代核对提货地址、接货人、运输方式、进场地点及交接凭据。ICC Academy 对 FCA 与 FOB 的说明可用于讨论交给承运人和装上指定船舶的区别。把实际交货点、运输方式与双方能控制的环节对照，再列本地费用和装运所需凭据。

例如整箱货先交买方指定内陆场站，买方来函只写“FOB 上海”。向买方提出以 FCA 加场站全址的备选方案，同时列出费用差异，请其书面选择。若采用 FOB，则写清指定装运港，并与货代核实船上交货安排。

报价写明规则、具体地点及 Incoterms® 2020 版本，另列付款和交期。买卖双方及操作货代应能按同一地点安排交接。$body$,
    $template$[SKU] 计划在 [具体地点] 交予 [承运人/指定方]。建议报价采用 [规则及地点] Incoterms® 2020，请确认交接凭据与 [费用项目] 的承担方。
[SKU] is planned for handover to [carrier/party] at [exact place]. We propose [rule and named place] Incoterms® 2020. Please confirm the handover evidence and who bears [charge].$template$,
    $checklist$核对接货人、运输方式与交接地点
列明各方控制的路段和当地费用
统一术语、指定地点及规则版本
取得买方对交接方案的书面确认$checklist$
  ),
  (
    'kb-sales-quote-volume-tiers', '在阶梯报价里写清每款数量与一次性费用', '报价与谈判', '业务员、成本会计', '全球', 'BG-002',
    'https://www.trade.gov/pro-forma-invoice',
    $body$当客户询问“买得多能便宜多少”，将每一档价格绑定到能实际生产和交付的数量组合。

备好供应商的分档成本、印版费、每色开机量、包装版本、交期与价格有效期。判断阶梯按单款、同色还是整单累计计算，列出每档起止数量、计量单位和适用的交付条件。一次性费用单列，注明是否已摊入单价。

例如 1,000 只帆布袋分四种图案，每款 250 只。若工厂按图案计算开机量，不能直接套用单款 1,000 只的优惠。给买方提供“合并为两款”和“保留四款”的总价对照，并把印版费、单价和总额逐项复算。

发送带编号、版本和有效截止时间的报价或形式发票。更改颜色组合或数量后另出版本，保留客户据以接受的原文。$body$,
    $template$针对 [SKU]，[每款数量范围] 的单价为 [币种/单价]，[一次性费用] 另计。此档按 [每色/单款/整单] 计算，有效至 [日期/时区]。
For [SKU], the unit price is [currency/price] for [quantity range], plus [one-time charge]. This tier applies per [colour/style/order] and is valid until [date/time zone].$template$,
    $checklist$核对每款、每色开机量与实际组合
列出各档边界、单位和一次性费用
复算样例订单的单价与总额
保存发出版本、有效期与客户回复$checklist$
  ),
  (
    'kb-sales-contract-po-variance', '逐行核对采购单与买方接受的报价', '签约与接单', '销售主管、订单跟单', '全球', '全部',
    'https://treaties.un.org/doc/Publication/UNTS/Volume%201489/volume-1489-I-25567-English.pdf',
    $body$收到采购单后先找出双方承诺之间的差异，再释放生产计划。采购系统的默认条款也可能改变成交条件。

把买方最后确认的报价、样品审批、采购单正文和附件并排。按采购单行号核对 SKU、规格版本、数量、币种单价、总价、交货点、交期与付款起算日，另查页尾或链接引用的采购条件。将差异、影响及负责人写入差异表。

例如报价按装运后 30 天付款，采购单却填到仓后 60 天。先请财务核算新增敞口，并让买方选择修改采购单或确认双方接受的新条款。涉及合同成立或回复效力时请法务核对适用法律；若适用《国际货物销售合同公约》，第 19 条涉及对要约附加或更改条件的回复。

每条差异均取得有效处理依据后，保存最终文件版本和确认人，再创建订单。相关人员能由订单号查回接受凭据。$body$,
    $template$采购单 [PO/行号] 的 [字段] 为 [买方值]，报价 [版本] 约定 [报价值]。请确认采用 [选项]，并回传更新文件或双方认可的确认。
PO [number/line] states [buyer value] for [field], while quote [version] states [quoted value]. Please confirm [option] and return the revised document or agreed confirmation.$template$,
    $checklist$逐行对照采购单、附件和报价版本
列出金额、日期及责任变化
向财务或法务取得必要复核
归档买方确认并交接最终订单$checklist$
  ),
  (
    'kb-sales-contract-change', '排产后变更规格或交期时保留变更链', '签约与接单', '订单跟单、合同负责人', '全球', '全部',
    'https://treaties.un.org/doc/Publication/UNTS/Volume%201489/volume-1489-I-25567-English.pdf',
    $body$订单投产后，先厘清变更涉及的数量、成本和交期，再决定新的执行版本。

取原合同、变更条款、最后一次确认及当前生产进度。按订单行区分尚未采购、已备料、已完工和已出货数量。向工厂取得返工、报废或延期的书面估算，给买方列出可实行的方案，并说明旧方案仍适用的范围。

例如 2,000 个商品中 800 个已经印上旧图案。方案可以为余下 1,200 个改用新图，或返工已印批次并调整价格和交期。按合同约定核对变更形式及签署权限；涉及《国际货物销售合同公约》的订单，可结合第 29 条请法务复核。

将双方认可的版本号、适用品号批次、价差、生效日期和批准凭据发给跟单、工厂与财务。要求各执行方回执并保留旧版，确保月底对账能还原变更原因。$body$,
    $template$变更 [编号] 适用于订单 [订单/行号] 的 [数量/批次]。调整为 [新规格/交期]，价差 [金额]，生效条件 [条件]。请由 [授权方] 确认。
Change [reference] applies to [quantity/batch] on order [order/line]. Revised [specification/date], price adjustment [amount], effective upon [condition]. Please obtain confirmation from [authorised party].$template$,
    $checklist$核对原合同和最后获批版本
按生产进度拆分受影响数量
取得工厂估算与双方授权确认
向采购、车间和财务下发新版本并收回执$checklist$
  ),
  (
    'kb-sales-contract-lc-draft', '接信用证订单前先试排一遍交单日程', '签约与接单', '业务员、单证员、财务', '全球', '全部',
    'https://www.trade.gov/letter-credit',
    $body$买方拟用信用证付款时，应在接单前检查工厂、承运人及第三方能否支持信用证要求的单据和时间。

备好合同草案、信用证申请草案、生产与订舱排期，并由往来银行核对信用证文本。逐项记录币种、金额、最迟装运日、有效期和地点、交单要求及出具单据的机构。给每份单据指定获得时间和负责人，再从交单截止点倒排。

例如草案要求检验证书由指定机构签发，而该机构的预约已晚于计划装运日。先提出调整检验安排、装运日或单据要求，请买方通过开证渠道处理。正式证文及有效修改须通过银行核验，再据此安排履约。

完成时单证员能列出每份文件的取得路径和最迟处理时间，无法满足的条件已落实修改或由有权人员决定暂停接单。$body$,
    $template$关于 [信用证/合同号]，要求的 [单据] 由 [机构] 最早于 [日期] 出具。请协调将 [条款] 改为 [建议内容] 并由银行确认生效。
For [credit/contract reference], [issuer] can provide [document] no earlier than [date]. Please arrange amendment of [clause] to [proposed wording] and have the bank confirm effectiveness.$template$,
    $checklist$核对合同草案和信用证条款
倒排装运、取证和交单日期
记录各文件出具方与办理责任人
归档银行核验的正式证文和有效修改$checklist$
  )
) AS articles(id, title, stage, role_name, market, sku, source_url, body, template, checklist);
