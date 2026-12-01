-- Bilingual desk references retain the same revision and order-checklist workflow as team articles.
INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-27',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-ref-catalog-ids', '商品与物流标识速查：SKU、GTIN、GLN、SSCC', '市场与选品', '商品、跟单', '通用', '零售包装商品',
 'https://www.gs1.org/docs/architecture/GS1_System_Architecture.pdf',
 $body$买方要求上传商品资料时，先向对方索取字段表、包装层级和一个已通过的样例。一个商品、一家收货仓和一个实际出运的托盘，是三类不同对象。

SKU 是企业管理库存时使用的内部编号。使用 GS1 体系的客户可用 GTIN 识别贸易项目，用 GLN 识别地点或参与方，用 SSCC 标识具体的物流单元。发货表要保留买方货号与内部 SKU 的对应关系。涉及箱装和单件时，向品牌方核对每个贸易项目及包装层级对应的 GTIN。

举例：某款马克杯一箱 12 个。先确认客户下单按杯还是按箱，再核验相应包装的条码。两个装有相同箱规的独立托盘分别记录自己的 SSCC。若客户没有要求 GS1 标识，把字段标记为待确认，避免自行编造编号。

完成后，把客户书面确认的对应表及标签样稿交给仓库。抽取一行订单，沿 SKU、买方货号、包装层级直到发货标签逐项回查。$body$,
 $tpl$客户货号 / Buyer item [ ]
内部货号 / SKU [ ]
包装层级与数量 / Packaging level and quantity [ ]
商品标识 / GTIN [ ]　收货地点 / Ship-to GLN [ ]
托盘或物流单元 / SSCC [ ]
Please confirm the identifiers for the order unit and the shipping unit.$tpl$,
 $list$索取客户商品字段表并核对订货单位
将内部 SKU、买方货号与相应包装 GTIN 建立映射
复核本次物流单元标识并归档标签样稿$list$),
('kb-ref-trade-docs', '单证缩写速查：PI、CI、PL、B/L、AWB', '单证与报关', '销售、单证', '通用', '通用',
 'https://www.trade.gov/common-export-documents',
 $body$收到买方邮件“Please send PI and PL”时，先问资料用于下单、审核装运草稿还是目的港清关。阶段不同，同一张表上的数量也可能有不同依据。

PI（Pro Forma Invoice，形式发票）记录拟议交易条件。CI（Commercial Invoice，商业发票）列明销售商品与应付金额。PL（Packing List，装箱单）记录实装包装、件数、尺寸和重量。B/L（Bill of Lading，提单）及 AWB（Air Waybill，航空货运单）用于运输环节。单据类型、收货人栏及放货条件要以签发文件和承运人确认为准。

举例：买方订了 240 件，两批各发 120 件。PI 可以反映整笔订货，第一批装箱单填写该批实装的 120 件，开票数量需核对本批结算约定。把买方 PO、各批次和相应文件号相互关联，使单证员能解释每一处数量差异。

交付草稿时注明版本和待确认栏；正式文件与承运人签发件分别归档。目标市场的文件要求按该票货物向进口方或报关服务方确认。$body$,
 $tpl$订单 / PO [ ]　运输批次 / Shipment [ ]
所需文件 / Documents requested [PI / CI / PL / B/L / AWB]
用途 / Purpose [ ]　状态 / Draft or final [ ]
数量及单位 / Quantity and unit [ ]
Please confirm the document type, shipment reference and consignee details.$tpl$,
 $list$向买方确认文件用途、批次及接收方
按订单及本批实装明细复核数量和金额
将确认版本和签发文件关联至该票货物$list$),
('kb-ref-payment', '付款条件速查：L/C、D/P、D/A、O/A', '收付与退税', '销售、财务', '通用', '通用',
 'https://www.trade.gov/methods-payment',
 $body$把付款缩写翻成四个可执行字段：付款义务人、收款条件、交单指示、到期日依据。确认订单前由财务复核，并把双方最终接受的文本随报价归档。

L/C（Letter of Credit，信用证）涉及银行在满足信用证条件时承担的付款承诺。按实际信用证列出交单地点、期限和所需单据。D/P（Documents against Payment，付款交单）按托收指示付款取单；D/A（Documents against Acceptance，承兑交单）允许买方承兑远期汇票后取单。承兑后仍须跟踪到期付款。O/A（Open Account，赊账）下货物先交付，款项按约定账期支付。

练习：买方写“D/A 60 days”时，先确认期限从哪一天开始、由哪个原始文件证明，交由往来银行核对指示。把承兑日、到期日、到账日分成三栏；只有收到银行入账记录后才核销应收。$body$,
 $tpl$结算方式 / Payment method [ ]
付款义务人 / Paying party [ ]
交单条件 / Document release condition [ ]
账期起算事件 / Tenor starts from [ ]　依据文件 / Supporting document [ ]
预计到期 / Due date [ ]　实际入账 / Credit date [ ]$tpl$,
 $list$确认付款方式、义务人与账期起点
核对银行指示或合同中所列文件
登记到期跟进日期并凭真实入账核销$list$),
('kb-ref-ocean-events', '海运节点速查：ETD、ETA、装船、卸船与提箱', '物流与交付', '物流、跟单', '通用', '海运集装箱',
 'https://dcsa.org/standards/track-and-trace',
 $body$处理“货到了吗”之前，先定位航段、船名航次和箱号。业务员需要能回答货物到哪里了、数据依据是什么、下一步由谁确认。

ETD 为预计离港时间，ETA 为预计到港时间。到港是运输工具的事件，卸船和提箱是箱子的事件。记录每个事件的地点、当地时间与时区，再标记是预计、计划还是实际发生。保留前一次预计值，便于解释延误。

举例：船司更新 ETA 至 9 月 8 日，码头尚未给出卸箱或可提货回执。给客户的更新写“预计 9 月 8 日到港，提箱安排待码头确认”，跟进人另记下次查询时间。拿到码头提箱凭证后，再补录实际提箱和相应箱号。$body$,
 $tpl$批次及箱号 / Shipment and container [ ]
航段 / Origin–destination [ ]　航次 / Voyage [ ]
节点 / Event [ ]　预计或实际 / Estimated or actual [ ]
当地日期、时间和时区 / Local time with zone [ ]
来源及下次更新 / Source and next update [ ]$tpl$,
 $list$核对航段、箱号与当前事件地点
将预计时间和实际凭证分别记录
向客户更新节点并指定下次跟进人$list$),
('kb-ref-brand-approval', '买方来标生产：核对商标、授权地域和印刷版本', '寄样与确认', '业务员、商品', '按销售目的地', '定制及贴牌商品',
 'https://www.wipo.int/en/web/global-brand-database',
 $body$买方发来标识文件并要求印在样品或包装上时，先取得拟用图稿、销售市场、商品清单、买方主体及其使用依据。将核验结果随样品版本交给打样人员。

在 WIPO 全球品牌数据库中，用品牌文字、权利人、商品或图形线索查找登记记录，再到相关国家或地区的商标机关复核覆盖与状态。记录检索词和日期。若买方主体与记录的权利人不同，向其索取贯通双方的授权材料，核对商品范围、地域、加工主体及期限。有疑问的项目交由专业人士判断。

举例：授权文件仅列某一市场和旧版图形，订单却要求出口到另一市场并更改图案。把新增市场和新版图稿列为待确认项；得到书面答复后，将准确的图稿版本交给工厂。检索无匹配结果时仍要核实客户提供的权利依据。$body$,
 $tpl$品牌与权利人 / Brand and rights holder [ ]
被授权方及工厂 / Licensee and manufacturer [ ]
产品及地域 / Products and territories [ ]
图稿版本 / Artwork revision [ ]　有效期 / Validity [ ]
Please confirm the permitted use for the attached artwork, products and destination.$tpl$,
 $list$收集本单图稿、市场和授权材料
核对权利人、授权链与实际印刷版本
将待确认项和最终批准材料附于打样单$list$),
('kb-ref-catalog-photos', '商品照片与图稿：上线前建立素材授权记录', '获客与触达', '商品、市场', '按投放市场', '宣传图片与图稿',
 'https://www.wipo.int/en/web/copyright/faq-copyright',
 $body$把每张准备上线的图片对应到具体文件、供稿人和上线渠道。照片、插画和设计图可能涉及著作权；网站能下载、图片无水印或供货商转发，均不足以说明企业已取得所需的使用权。

先确认谁创作、谁有权授权，再核对约定允许的渠道、地域、期限、署名与编辑方式。自制素材保留原图及创作或委托记录；授权素材保存许可原文与文件版本。若存在不明确的使用范围，向授权方索取书面确认。

举例：工厂允许把产品图发给一个买家核样，团队还想用于公开目录及展会海报。分别列出三种用途，取得覆盖公开发布和印刷的许可，或改用有相应授权的素材。将复核人和到期提醒写入素材台账。$body$,
 $tpl$文件标识 / Asset ID [ ]　创作者或提供方 / Creator or supplier [ ]
授权依据 / License reference [ ]
使用渠道与市场 / Channels and territories [ ]
可否修改及署名 / Edits and credit [ ]　到期日 / Expiry [ ]
Please confirm the usage rights for the channels listed above.$tpl$,
 $list$列出本次图片文件及计划投放渠道
核对授权来源、许可范围和到期时间
归档上线版本并登记撤换或续期责任人$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
