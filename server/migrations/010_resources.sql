INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I01','企业 ERP、CRM、历史订单与合同','企业自有','客户编号、成交价格、订单行、交期、变更、审批与责任人','首版用模板导入或人工建档，二期由企业授权 API','以企业记录为准。首次导入去重，成交时保留条款快照。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I02','买家提交、自有渠道与往来文件','客户提供','名片、询盘、确认邮件、采购单、签样和索赔材料','自建表单、附件、展会录入、授权渠道导出','记录采集渠道、用途和时间。分开记录客户主体与联系人。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I03','供应商、工厂、仓库及验货方','合作方授权','供应价、规格、物料、可用库存、生产节点、质检与出库实数','供应商报价单、仓库台账和验货报告，后续接供应商或仓储系统','每次报价、承诺交期和实际出运前核对版本、币种、单位与数量。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I04','签约货代、承运人、码头及配送方','合作方授权','运价有效期、订舱确认、提运单、运输节点、签收与转运凭证','货代报价、订舱单、账单、邮件或授权接口','按每票运输更新。不同运输段的事件和证明分别保存。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I05','开户银行、收款机构与企业财务','企业授权','应收应付、入账流水、实际结汇、手续费、发票与税款到账','网银或财务系统导出、财务录入、授权对账接口','按账户与币种匹配。每日或账期结束对账，实际入账以账单为准。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I06','企业操作手册、模板与历史案例','企业自有','操作步骤、分工、审批规则、双语模板、过往异常及处理办法','人工编审及文档导入，按岗位授权','标记适用业务类型、负责人、版本与复核日，案例脱敏后再复用。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I07','站内操作与集成日志','平台生成','访问与询盘来源、分配、状态变更、审批、同步结果及时间','在业务动作发生时记录，导入数据保留外部编号','企业间隔离，按权限查看。对失败同步提供重试和缺口提示。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('I08','保险公司、货损查勘与售后记录','合作方及企业','保单、保险金额、理赔期限、现场照片、责任和赔付回单','保险单、查勘报告、客户工单及理赔回执上传','按保单和事故更新，同一订单可能有多项索赔。','');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A01','联合国 UN Comtrade','官方统计','按报告方、贸易伙伴、商品和期间统计的贸易金额、数量等','网页查询或官方API。商用再分发按产品用途和规模核对许可','各报告方公布时间与修订不同。保留HS版本、数据期和拉取时间，汇总值无法识别具体买家。','https://uncomtrade.org/docs/does-un-comtrade-provide-buyer-supplier-level-data/');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A02','中国海关统计服务','官方统计','中国进出口货物贸易公开统计和可申请的统计服务','海关政务服务平台查询或按办事指南申请统计服务','按平台提供的商品、伙伴国、时期与单位查询，随发布批次更新。','https://online.customs.gov.cn/static/pages/guides/002029004002/002029004002.html');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A03','S&P Global PIERS 商业提单','商业授权','部分市场的收发货主体、货物描述、运输日期、港口等','订阅或洽谈企业数据交付及展示权。先用目标市场样本核验','国别、运输方式、进出口方向和保密申请影响字段。收货人身份需复核。','https://www.spglobal.com/market-intelligence/en/solutions/products/piers');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A04','欧盟 TED 公共采购公告','官方开放接口','已发布的采购、授标及相关公告，含采购主体和项目资料','官方 Search API，保存公告编号及原文链接','覆盖在TED发布的公共采购。建议每日检查新增、更正和撤销公告。','https://docs.ted.europa.eu/api/latest/search.html');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A05','Microsoft Graph Outlook 邮件接口','企业账户授权','获准业务邮箱的消息、会话、往来时间和附件','应用注册、OAuth及所需邮件权限，按企业指定邮箱授权','适用支持的Microsoft邮箱。按接入范围增量同步、去重及处理撤权。','https://learn.microsoft.com/en-us/graph/outlook-mail-concept-overview');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A06','英国 ICO 企业间直接营销指南','监管规则','英国B2B营销对个人资料、触达渠道、收件人类型与拒联的指引','法规维护人员核对官方指引，转换成适用市场的触达规则','适用于英国示例，其他市场单独配置。随主管机关发布内容复核。','https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A07','英国 Companies House','官方登记与 API','英国登记企业的法定名称、注册号、注册状态等公开记录','网页核验或注册应用后按 API 条件读取','适用于其登记范围。其他国家选当地登记机关。保存查询日期和匹配实体。','https://developer.company-information.service.gov.uk/');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('A08','中国出口信用保险公司资信服务','商业授权报告','授权报告中的企业身份、经营、财务或信用情况，字段取决于报告类型','按企业服务合同申请资信报告，登记报告日及授权可见范围','按市场、企业和报告日期评估覆盖。与本企业应收、逾期和授信审批结合。','https://nc.sinosure.com.cn/ywjs/gdyw/zxfw/index.shtml');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T01','海关总署政务服务平台','官方公开查询','中国进出口税则、税率、品目注释及归类决定','公开查询与原文链接，复核后登记适用版本','适用中国海关归类。跟踪税则调整与公告，按实际申报日核对。','https://online.customs.gov.cn/ocportal/mySearch/');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T02','商务部中国自由贸易区服务网','官方公开查询','相关自贸协定税率、降税安排、原产地判定规则','按原产地、目的地及商品编码查询，关联协定原文','限适用协定。留存查询日期及年度税率，协定或产品规则调整时复核。','https://ftatax.mofcom.gov.cn/wmsw/tariffSearch');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T03','欧盟委员会 Access2Markets','官方公开查询','欧盟相关贸易路线的关税、税费、进口手续和产品要求','按原产国、目的国及商品查询，记录适用条件并链接法规','优先用于中国出口至欧盟。按品类及适用日期复核贸易救济措施、证照要求。','https://trade.ec.europa.eu/access-to-markets/en/my-trade-assistant');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T04','美国国际贸易委员会 HTS','官方公开下载','美国进口税则、税目与税率、修订版及历史版本','按官方 CSV、Excel 或 JSON 文件及版本号导入','适用进口美国的商品。按修订版更新，对附加措施查阅相应条文和公告。','https://hts.usitc.gov/');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T05','商务部中国出口管制信息网','官方公开查询','中国出口管制公告、两用物项清单、管控名单与政策解读','官方检索、公告跟踪、链接及人工复核','同时考虑产品参数、最终用户、最终用途及最新临时措施，按公告生效日更新。','https://exportcontrol.mofcom.gov.cn/index.shtml');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T06','美国商务部 Consolidated Screening List','官方 API 与下载','美国相关限制方名称、别名、地址、来源名单和来源链接','官方 API 或 CSV、JSON 定期导入','用于受相应美国规则约束的交易。官方每日更新。疑似匹配由人员核对原始名单。','https://www.trade.gov/consolidated-screening-list');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T07','中国国际贸易单一窗口及受托报关行回执','企业授权业务记录','本企业申报与通关反馈、原产地证申请结果及相关单证','首版由企业或报关行上传凭证。获得业务授权并确认接口条件后再直连','限获授权的企业和申报业务。按回执更新，更正时保留版本。','https://www.singlewindow.cn/');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T08','国家外汇管理局人民币汇率中间价','官方公开参考数据','以中国外汇交易中心为数据源的人民币汇率中间价','查询指定日期和币种，记录报价所用数值、单位及日期','按交易日更新，注意币种计价方向与单位。实际结汇取银行或收款商账单。','https://www.safe.gov.cn/safe/rmbhlzjj/index.html');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T09','国家税务总局出口退税率查询','官方公开查询','按商品代码或名称查询的出口商品退税率','从税务总局官网纳税服务查询，或由企业登录电子税务局查询','按具体商品和政策适用时间核实。订单预计退税金额另按业务类型与单据测算。','https://www.chinatax.gov.cn/chinatax/c102449/c5244920/content.html');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T10','国际商会 ICC 贸易术语','机构出版及授权资料','Incoterms® 规则版本、合同引用方式与内容使用政策','链接官方说明、自编实务指引。收录或传播受保护的内容前核实许可','按合同约定记录术语、指定地点和版本，复核责任及费用边界。','https://iccwbo.org/business-solutions/incoterms-rules/incoterms-rules-trademark-and-copyright-policy/');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('T11','企业电子税务局及退税凭证','企业授权业务记录','本企业出口退税申报记录、审核进度和相关文书','企业财务登录电子税务局查询，并将回执或文书导入','限本企业获授权的税务数据。按申报批次更新，实际到账与银行流水核对。','https://tianjin.chinatax.gov.cn/nsrxt/11200000000/0500/050005/20241028095509819.shtml');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L01','Maersk Spot 订舱与单票报价','承运人账户','按货类、箱型、装卸地点和日期查询的运价、航期、费用明细及可选免费期。','用企业账号查询或取得货代正式报价。自动查价及订舱另核合同和接口权限。','限所选承运人和具体条件。每次报价保存日期、币种、有效期与费用范围，订舱按回执更新。','https://www.maersk.com/support/faqs/book-maersk-spot');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L02','美国商务部常见出口单证说明','官方公开参考','形式发票、商业发票、装箱单及运输单据的用途和常见内容。','公开网页参考。业务单据使用企业数据和本次交易约定。','美国出口指南可用作基础单证教学，具体材料按出口地、目的国和交易条件核对。','https://www.trade.gov/common-export-documents');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L03','DCSA 集装箱跟踪标准','行业公开标准','海运跟踪事件与接口标准，用于规范不同承运商的数据字段和事件含义。','读取公布的标准，并按实际接入的承运商版本映射。','面向集装箱航运。货物实际状态由承运商或货代提供，保留采用的标准版本。','https://dcsa.org/standards/track-and-trace');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L04','马士基开发者平台与权限说明','承运人授权接口','授权范围内的业务数据，含海运跟踪。个别接口为付费服务。','注册企业应用、按具体产品开通并关联客户代码。未覆盖的货物走货代回报。','按订阅和授权客户代码验证可见货物，保留事件发生时间与最后同步时间。','https://developer.maersk.com/support/faqs');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L05','汉莎货运 Shipment Tracking','承运人接口','航司前缀及航空运单号对应的航段、收货、离抵站、提货、件数和异常状态。','按开发者平台接入服务查询航空运单，也可参考货运门户的跟踪信息。','覆盖航司可见运段。保留分批和航段事件，区分交给代理与送达收货地址。','https://developer.lufthansa-cargo.com/shipment-tracking');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L06','DHL 统一物流跟踪接口与配额','承运人接口','按适用业务单元和接口获取运单节点。拉取和推送能力依所选产品而异。','注册开发者应用并取得接口密钥。更高配额可能需客户号、注册地等资料。','依承运商服务范围、产品权限与限额设置更新策略，保留货代补录渠道。','https://developer.dhl.com/getting-started/get-a-higher-rate-limit');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L07','上海出口集装箱运价指数（SCFI）','航运指数','上海出口若干航线的即期海运费及相关海运附加费趋势。','按发布页查阅。历史批量接入、存储或对外展示应核实授权。','通常每周发布，节假日调整。单票报价另向承运商或货代确认。','https://en.sse.net.cn/indices/intro_scfitt.htm');
INSERT INTO team_sources(code,name,category,description,access_method,guidance,url) VALUES('L08','Airwallex 入账记录','企业授权账户接口','企业 Global Accounts 的银行转账入账详情、状态变化，部分付款人信息依银行和支付方式提供。','取得企业账号授权后分期拉取流水或订阅入账事件。','限企业授权账户和已开通产品。按交易编号去重，按最终入账状态及流水核销。','https://www.airwallex.com/docs/accounts/receive-funds/receive-bank-transfers-to-global-accounts/retrieve-your-deposits');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-1','市场、商品、竞争来源与准入门槛','市场与选品','市场负责人','全部','全部','https://uncomtrade.org/docs/does-un-comtrade-provide-buyer-supplier-level-data/','前置资料：贸易统计、目的国主管机构、内部调研。
操作：如何选择报告国、品类编码与完整统计期，判断数据能否比较。
统一商品编码和统计期
保存比较口径及选定市场的依据
完成标准：目标市场比较表已核实并关联业务记录。
编写依据：A01 A02 T01 T03 T04','商品 / Product: [SKU]；市场 / Market: [country]；统计期间 / Reporting period: [period]；比较依据 / Basis: [source]','统一商品编码和统计期
保存比较口径及选定市场的依据',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-2','寻找买家、辨认身份与首次沟通','获客与触达','销售主管','全部','全部','https://docs.ted.europa.eu/api/latest/search.html','前置资料：企业自有获客记录、客户提交、当地监管机关。
操作：如何识别有采购意向的岗位，怎样记录来源、触达依据及退订。
核实企业及采购岗位
检查渠道许可及拒联状态
登记回复和下次跟进
完成标准：目标企业卡、首封开发信、线索核验表已核实并关联业务记录。
编写依据：I02 A04 A06','您好 [姓名]，我们供应 [产品]。若与您的采购需求相关，可否告知规格和数量？如不希望收到后续消息，请告知。
Hello [Name], we supply [product]. If relevant, could you share the specification and quantity you need? Let me know if you prefer no further contact.','核实企业及采购岗位
检查渠道许可及拒联状态
登记回复和下次跟进',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-3','询盘澄清、客户背景与商机判断','询盘与跟进','销售主管','全部','全部','https://developer.company-information.service.gov.uk/','前置资料：买家 RFQ、历史订单、企业登记及授权资信报告。
操作：明确规格、用途、数量、目的地、期望到货日及决策联系人。
核实买方主体
确认规格、数量和目的地
安排首次答复
完成标准：双语需求确认表、询盘答复范本已核实并关联业务记录。
编写依据：I02 A07 A08','请确认 [规格]、[数量]、[目的地] 和期望到货日。
Please confirm the specification, quantity, destination and requested delivery date.','核实买方主体
确认规格、数量和目的地
安排首次答复',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-4','样品版本、样品运费与认可标准','寄样与确认','业务员、质检','全部','全部','','前置资料：工厂样品卡、快递运单、买家书面确认。
操作：确认样品费归属和签样方式，保留认可版本供工厂验货。
确认样品版本和承担方
寄出并记录运单
归档签样或修改意见
完成标准：寄样单、确认样记录已核实并关联业务记录。
编写依据：I02 I03 I04','样品版本 / Sample revision: [rev]
运单 / Tracking: [number]
买家确认 / Buyer approval: [date, name, comments]','确认样品版本和承担方
寄出并记录运单
归档签样或修改意见',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-5','成本、运费、汇率、贸易术语和付款','报价与谈判','销售主管、财务','全部','全部','https://www.safe.gov.cn/safe/rmbhlzjj/index.html','前置资料：企业成本表、货代报价、ICC 规则与授权资料。
操作：填写术语版本与指定港口或地点，列明报价有效期、运费责任和账期。
核算成本及费用
复核报价有效期和账期
归档客户接受的版本
完成标准：双语报价单、形式发票、报价审核清单已核实并关联业务记录。
编写依据：I03 I04 T08 T10','商品 / SKU: [sku]
数量 / Quantity: [qty]
单价 / Unit price: [currency, amount]
交货条件 / Delivery terms: [term, place]
有效期 / Valid until: [date]','核算成本及费用
复核报价有效期和账期
归档客户接受的版本',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-6','合同条款、信用风险与订单交接','签约与接单','跟单主管','全部','全部','','前置资料：合同样本、买家采购单、授信审批与签约记录。
操作：核对采购单与确认报价，明确分批发运、验收、付款节点和变更流程。
核对合同和采购单
确认订单交期与账期
分派交接事项
完成标准：合同核对清单、订单交接单已核实并关联业务记录。
编写依据：I01 I02 I05','采购单 / Purchase order: [PO]
确认报价 / Accepted quotation: [quote]
约定交期 / Agreed delivery: [date]
付款安排 / Payment schedule: [terms]','核对合同和采购单
确认订单交期与账期
分派交接事项',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-7','采购交期、生产节点、质量与包装','备货与验货','采购、质检','全部','全部','','前置资料：供应商承诺、检验规范、实测及仓库台账。
操作：依据确认样和订单公差验货，区分已完工、验货合格、可出库。
核对工厂承诺交期
按确认样执行验货
记录实装数与差异
完成标准：采购跟进表、验货报告、装箱记录已核实并关联业务记录。
编写依据：I01 I02 I03','订单 / Order: [order]
确认样 / Approved sample: [revision]
实测结果 / Inspection findings: [result]
复验 / Reinspection: [date]','核对工厂承诺交期
按确认样执行验货
记录实装数与差异',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-8','发票、装箱单、原产地及申报','单证与报关','单证员','全部','全部','https://online.customs.gov.cn/ocportal/mySearch/','前置资料：海关、商务部、目的国主管机构、企业回执。
操作：按实际装运核对单证一致性，按货物和目的地检查证明文件，留存申报回执。
依实装数量核对装箱单
核对发票币种与金额
归档委托和放行回执
完成标准：商业发票、装箱单、申报资料清单已核实并关联业务记录。
编写依据：T01 T02 T03 T07 L02','箱号 / Carton: [number]
商品 / SKU: [sku]
箱数 / Cartons: [qty]
净重 / Net kg: [kg]
毛重 / Gross kg: [kg]','依实装数量核对装箱单
核对发票币种与金额
归档委托和放行回执',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-9','订舱、截单、运输节点与货损','物流与交付','物流负责人','全部','全部','https://dcsa.org/standards/track-and-trace','前置资料：货代与承运人、提运单、交付及保险凭证。
操作：识别计划和实际时间。延误先关联受影响批次，再确认新交期并通知客户。
复核订舱及截单时间
记录运输节点及异常
确认最终签收凭证
完成标准：订舱委托、异常通知、交付检查表已核实并关联业务记录。
编写依据：I04 I08 L03 L05 L06','货件 / Shipment: [tracking]
计划 / Planned: [date]
实际 / Actual: [date]
异常 / Exception: [details]
签收凭证 / Proof of delivery: [file]','复核订舱及截单时间
记录运输节点及异常
确认最终签收凭证',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-10','定金、尾款、交单、对账与退税','收付与退税','财务','全部','全部','https://www.chinatax.gov.cn/chinatax/c102449/c5244920/content.html','前置资料：银行和收款机构、税务总局、企业财务和税务回执。
操作：把到账款分配给对应发票，查明手续费与差额，按企业适用业务准备退税资料。
核对付款节点和到期日
匹配发票与实收金额
登记差额并检查退税资料
完成标准：应收账龄表、收款核对表、退税资料清单已核实并关联业务记录。
编写依据：I05 T09 T11','请核对发票 [编号]，应收 [币种及金额]，约定到期日 [日期]。如已汇款，请提供参考号。
Please confirm payment for invoice [number] of [amount and currency], due on [date]. If paid, please share the transfer reference.','核对付款节点和到期日
匹配发票与实收金额
登记差额并检查退税资料',1,'published','外贸帮','内置流程');
INSERT INTO team_articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist,revision,status,editor,reviewer) VALUES('guide-11','索赔条件、补发、退款和复购时机','售后与复购','客服、业务员','全部','全部','','前置资料：客户反馈、质检报告、保险条款与赔付回执。
操作：按批次收集证据，记录补偿措施、客户确认及复购前要改进的规格。
定位订单及批次
确认责任人和处理期限
归档证据及客户答复
完成标准：售后处理单、理赔材料清单、复购回访提纲已核实并关联业务记录。
编写依据：I02 I03 I08','订单及批次 / Order and batch: [IDs]
问题 / Issue: [details]
证据 / Evidence: [file]
处理期限 / Response due: [date]
买家确认 / Buyer confirmation: [reply]','定位订单及批次
确认责任人和处理期限
归档证据及客户答复',1,'published','外贸帮','内置流程');
