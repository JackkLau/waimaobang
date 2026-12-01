INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-27',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-freight-air-chargeable', '空运询价前怎样核算计费重量', '报价与谈判', '物流、销售、仓库', '通用', '空运普货',
 'https://www.dhl.com/de-en/home/global-forwarding/freight-forwarding-education-center/calculating-chargeable-weights.html',
 $body$轻而占空间的货，实际过磅重量和运价表所用的计费重量可能相差很大。向客户报到门价之前，先取得包装完成后的外尺寸、毛重和所选服务的计费规则。

按箱型列明件数、最长宽高、尺寸单位和包装毛重。带托出运时用打托后的数据，避免把纸箱和同一托盘重复计量。请货代确认体积折算系数、按整票还是逐件比较、进位规则及最低收费。把计费重量乘以适用档位的单价，再另列已确认的提派等费用。

例如，4 箱相同杯套，每箱外尺寸 60 × 50 × 40 厘米，毛重 12 千克。假设本票约定按 6,000 立方厘米折合 1 千克，则体积重共 80 千克，实重共 48 千克。按两者取大并忽略其他最低收费及进位时，该票以 80 千克试算。

给客户的报价应能追溯到箱规、运价有效期和最终复尺条件。工厂换箱后更新测量数据，再确认差额由谁承担。$body$,
 $tpl$空运询价 / Air freight rate request
件数、单件外尺寸及单位 / Pieces, packed dimensions per piece and unit [ ]
单件及总毛重 / Gross weight per piece and total [ ]  起讫地 / Route [ ]
请确认折算系数、进位、最低收费及有效期。Please confirm the divisor, rounding, minimum charge and rate validity.$tpl$,
 $list$测量包装完成后的外尺寸与毛重并注明单位
取得本票折算系数、比较口径、进位和最低收费依据
保存原始报价与试算，订舱前复核最终箱规$list$),

('kb-freight-air-loadability', '超长展示架订空运前如何核实装机可行性', '报价与谈判', '物流、产品、跟单', '按航线和机型', '超长或不可倾倒的普通货物',
 'https://www.cathaycargo.com/en-us/flight-loadability.html',
 $body$客户活动日期已经确定时，最容易忽略的是包装后的最长一件能否装入各段航班。整票总重量和舱位报价都无法单独回答这个问题。

以最终外包装为单位，量取最大长宽高及突出部，附单件重量和照片，注明是否可倾侧、拆件或叠放。使用航空公司的装载可行性工具初筛，再把结果和操作限制交订舱方逐段确认机型、转机点和可用航班。工具按输入尺寸给出的初筛结果仍需承运人落实。

例如，一套展示架其余 11 箱都很小，只有 1 箱长 225 厘米且须直立。即使首段有适合的机型，也需另查转运段。若要求缩短包装，让工厂提供可拆分方案、重新测量并判断是否影响客户安装。

形成书面订舱答复，列出确认的航段、可装尺寸、操作限制和备选日期。更换机型、改航线或改包装时重新核实。$body$,
 $tpl$装机可行性询问 / Aircraft loadability request
最长件编号 / Longest piece ID [ ]  毛重、长宽高 / Gross weight and packed L × W × H [ ]
必须保持的方向 / Required orientation [ ]  可否拆分 / Can be split [ ]
请核实每个航段及中转点。Please confirm acceptance on each flight leg and at transfer points.$tpl$,
 $list$记录最长件实际尺寸、重量、照片及方向限制
取得直达或转运各航段的装载可行性书面反馈
保存备选方案并在机型或包装变化时复核$list$),

('kb-freight-eawb-handoff', '电子空运单交接时核对承运站点与数据回执', '单证与报关', '单证、空运操作', '按承运人与站点', '采用电子空运单的普货',
 'https://www.iata.org/en/programs/cargo/e/efreight/',
 $body$航空货运单是航空运输合同的重要凭据。采用电子空运单时，操作重点是承运人与货代之间的电子数据及适用站点。随货商业资料是否仍须提交，要另查相关安排。

请货代确认本票承运航空公司、办理地点、约定启用日期及接收渠道。在交运前核对托运人、收货人、始发和到达机场、件数、毛重以及货物说明。保存发送版本和承运渠道的处理反馈，遇资料不一致时请操作方确认怎样更正，并留存后续接收结果。

例如，仓库由 8 箱改为 9 箱，货代已经送出原数据。先发带版本号的更正资料，确认电子运单和站点交货记录均更新。看到邮件“已发送”时还需核查处理反馈。实际收货、起飞另凭相应节点认定。

交付档案应包括本票的空运单号、最终接受的数据版本、反馈时间及另外交付的文件清单。$body$,
 $tpl$电子运单交接 / Electronic air waybill handover
空运单号及办理站点 / AWB and handling station [ ]  承运人 / Airline [ ]
最终件重与版本 / Final pieces, gross weight and revision [ ]
请确认数据接收结果及另需文件。Please confirm the data acceptance status and any additional documents required.$tpl$,
 $list$核实承运人与货代在本办理站点的电子交运安排
复核最终件数、重量、收发货人及所需随货资料
归档电子数据反馈并关闭更正前后版本的差异$list$),

('kb-freight-express-multipiece', '一票多件快递怎样把样品编号对应到每只包裹', '寄样与确认', '业务员、仓库、客服', '按快递服务覆盖', '分箱寄送的样品或配件',
 'https://developer.fedex.com/api/en-us/catalog/ship/docs.html',
 $body$一个客户同时订几款样品，仓库可能拆成多个包裹寄给同一收件地址。使用支持一票多件的服务时，整票主追踪号用于关联包裹，每件的标签和追踪资料用于单独核查。

先按收件人、实际地址和服务核对能否合并成一票。制作箱号、样品版本、件数和重量的对应表。用承运系统为各件生成对应标签，并在封箱时扫描核对。给客户发送主追踪号及分件清单，提醒可能分开送达。

例如，第一箱装颜色样，第二箱装安装配件。只看到第一件签收时，仍应查第二件的追踪记录。若第二件没交给快递，及时核实先前标签和取件清单，避免把同一标签复印到补寄包裹上。

完成标准是仓库可逐件证明交寄，买家可逐件核对收到的样品版本，剩余包裹各有负责人跟进。$body$,
 $tpl$样品分件清单 / Sample parcel manifest
主追踪号 / Master tracking number [ ]  收件地址 / Delivery address [ ]
箱号与分件追踪号 / Parcel ID and tracking number [ ]  样品版本、数量 / Sample revision and units [ ]
请逐箱确认收到的内容。Please confirm the contents received in each parcel.$tpl$,
 $list$按件建立样品编号、包装重量和追踪号清单
逐箱扫描独立标签并核实实际交寄件数
分别核实各包裹的签收和买家内容确认$list$),

('kb-freight-international-address', '国际寄件前复核地址结构和收货入口', '寄样与确认', '业务员、快递操作', '按目的国家或地区', '国际邮寄及快递样品',
 'https://www.upu.int/en/Postal-Solutions/Programmes-Services/Addressing-Solutions',
 $body$客户邮件签名里的注册地址可能是总部，实际接样地点却是实验室或第三方仓。制作面单之前，先让买家确认可投递地址及本次收件人的位置。

把收件单位、部门或个人、建筑及房间、街道、当地行政区、目的地使用的邮编和国家分字段登记。参考万国邮联提供的各国地址格式，再按承运服务要求处理当地文字、译写和联系人字段。把拟打印的完整面单发给实际收件人核对，尤其检查截断、楼号和所在园区。

例如，采购邮箱只给出某产业园的街道地址，样品应交 B 楼三层实验室。让客户补全楼栋、楼层、收件部门与接待时间，分别保存法定开票地址和此次投递地址。若目的地并无相应邮编，不要自行补一组数字。

交寄前应有客户确认的成品地址、核对日期和可联系的收件人。地址更改须同步到本票面单和取件记录。$body$,
 $tpl$收件地址确认 / Delivery address confirmation
公司、部门与联系人 / Company, department and contact [ ]
门牌、楼栋、楼层 / Street number, building and floor [ ]  城市及适用邮编 / Locality and postcode if used [ ]
国家、接待时间 / Country and receiving hours [ ]  请核对上述面单地址。Please verify the delivery label above.$tpl$,
 $list$区分本次投递地址与买方开票或注册地址
对照目的地地址格式检查字段顺序、拼写及打印截断
请实际收件人确认面单并将最终版本交仓库$list$),

('kb-freight-lcl-cfs', '拼箱询价先确定两端集拼仓和提派范围', '报价与谈判', '物流、销售、货代对接', '按拼箱航线', '普通海运拼箱',
 'https://www.maersk.com/logistics-explained/transportation-and-freight/2024/07/02/cfs-cy-logistics',
 $body$同一航线的两份拼箱报价可能各自从不同仓库开始、在不同环节结束。集装箱货运站（CFS）负责拼装或拆分货物，集装箱堆场（CY）主要处理整箱，两者不能用一个港口名称代替。

请货代写明实际收货 CFS、收货编号、最晚入仓时间、目的地拆箱仓及提货条件。将工厂提货、起运仓处理、干线、目的仓处理与派送列成费用表，分别标注包含、另计或待确认。核对每项费用计价单位、最低收费、币种与付款方。

例如，卖家拿到的报价止于目的地 CFS，买家要求送到距该仓 80 公里的门店。需补询提货安排和末段费用，取得门店地址及卸货条件后再确认总价。船到港到仓库允许提货之间还可能有拆箱和放货环节。

成交前交给买家的应是起止地点明确的报价和责任表。订舱后把同一仓址、编号及截点交给司机和收货方。$body$,
 $tpl$拼箱服务界面 / LCL service scope
起运 CFS 与收货编号 / Origin CFS and receiving reference [ ]
目的 CFS 与提货条件 / Destination CFS and collection conditions [ ]
提送货、仓库及干线费用 / Pickup, delivery, handling and ocean charges [ ]
请列明未包含项目。Please state all exclusions and the charging unit for each item.$tpl$,
 $list$书面确认两端 CFS 地址、收货编号和入仓截点
逐项核对起运、干线、目的仓及末端费用范围
交付包含两端交货责任和待确认费用的报价及交接单$list$),

('kb-freight-lcl-pallet', '拼箱入仓前检查托盘外廓、堆码和叉车搬运条件', '备货与验货', '仓库、包装、物流', '按拼箱承运要求', '托盘拼箱普货',
 'https://www.dhl.com/content/dam/dhl/global/dhl-global-forwarding/documents/pdf/dhl-dgf-ofr-lcl-packaging-guidelines.pdf',
 $body$拼箱货到仓后会与其他货物一起搬运、拼装及拆箱。车间里放得稳的纸箱，打托后还要经受转运与堆码。实际入仓外廓和可搬运条件会影响收运安排。

从托盘侧面检查箱体有无悬边、层间空隙和倾斜，确认下层包装的承重及顶部形态。按货物特性固定货件、保护边角，并预留叉车可操作的托盘入口。测量固定后的最大长宽高和毛重。不能上压或不能侧放时，先向货代确认接受方式和费用，并在交仓资料中注明。

例如，为多放一箱而让外层纸箱伸出托盘，容易使边角在进叉或并排搬移时受挤。应调整箱型、层数或拆成两托，再拍照复尺。非堆叠标签仍需配合可承运的包装和书面约定。

交付仓库的资料包括每托编号、外廓重量、实物照片、已确认的操作限制和实际仓收回执。$body$,
 $tpl$托盘交仓 / Pallet handover
托号、箱数及毛重 / Pallet ID, carton count and gross weight [ ]
固定后外尺寸 / Final packed dimensions [ ]  堆叠和方向限制 / Stacking and orientation limits [ ]
入仓照片和仓收编号 / Photos and warehouse receipt [ ]$tpl$,
 $list$检查悬边、堆码承重、固定方式及叉车入口
打托后逐托复尺称重并保存各侧照片
向拼箱仓确认特殊操作并核对仓单件数及尺寸$list$),

('kb-freight-receiving-advice', '用收货回告对清预报数量、实收与待判库存', '物流与交付', '仓库、跟单、客户运营', '通用', '交付客户仓或第三方仓的批量商品',
 'https://ref.gs1.org/standards/logistics-interoperability/',
 $body$发货预报说明预计送什么，仓库收货回告说明实际收到了什么。客户仓在门卫签下一车货以后，仍需清点到 SKU 和包装层级，才能核实订单是否交齐。

在送货前发出订单行、送货批次、托号、箱号及预报数量。与仓库约定“箱”“套”“件”的换算和异常回报方式。收货后逐行记录预报数、实点数、拒收或隔离数及原因。使用 GS1 电子报文的伙伴可对照收货回告。使用表格也应保留相同的业务关联。

例如，预报 10 箱，每箱 24 件，仓库收到 9 箱，其中 1 箱标签待核且整箱隔离。本次实到 216 件、可用 192 件、待判 24 件，另有 24 件未到。先分别建项追查。后到的第 10 箱应关联原差异编号，以免第二次入账时重复增加已收数量。

完成标准是客户仓和跟单人员能对同一送货批次说明已收、可用、隔离和未到数量，并能找到最终差异处理回告。$body$,
 $tpl$收货回告 / Receiving advice
订单行、送货批次与箱号 / PO line, dispatch reference and cartons [ ]
预报 / Expected [ ]  实到 / Physically received [ ]  可用 / Available [ ]  隔离 / On hold [ ]
差异编号及后续回告 / Discrepancy reference and follow-up [ ]$tpl$,
 $list$与收货仓确认包装单位、数量换算及预报编号
分别记录实点、可用、待判与短少数量并绑定订单行
将补到或拒收处置关联原差异，取得仓库最终回告$list$),

('kb-freight-truck-appointment', '给卡车预约写清备货窗口、月台和尾板需求', '物流与交付', '物流、发运仓、收货仓', '美国境内卡车提货示例', '需托盘提派的普通货物',
 'https://www.fedex.com/en-us/shipping/freight/resources/pickup.html',
 $body$卡车取货确认号能证明预约已提交，司机能否把托盘接走还取决于货已备齐、装卸口能使用以及车辆设备合适。美国境内货运预约可用来核对这些操作细节，其他地区应向实际承运人确认。

分别询问发货与收货场所的工作时间、最早货齐时间、最晚进场时间、月台高度和叉车条件。没有对接月台或适用装卸设备时，向承运人说明是否需要带升降尾板的车辆。另列是否需进楼、预约门禁或限长车辆，并取得特殊服务的书面报价。

例如，工厂 16 时前可提货，但园区 15 时 30 分停止放车入内，应把后者告知承运人。若原车取消，关联旧预约、取得新确认号并向仓库更新，避免重复派车。

交付给司机和仓管的提货单应包含有效预约号、现场联系人、车辆要求、备货窗口与实际交接件数，未成功提货另记原因。$body$,
 $tpl$卡车预约 / Freight pickup appointment
提货地及入场口 / Pickup location and gate [ ]  可提及最晚入场时间 / Ready time and latest gate-in [ ]
托数、重量及设备 / Pallets, weight and equipment [ ]  月台或尾板 / Dock or liftgate [ ]
现场联系人与有效预约号 / Site contact and active confirmation number [ ]$tpl$,
 $list$向两端现场确认时段、门禁及装卸设备
核对货物已备齐并向承运人确认车型和特殊服务
登记有效预约号、实际交接数量及未提货原因$list$),

('kb-freight-parcel-not-found', '快递显示已投递而买家找不到包裹时如何查件', '售后与复购', '客服、物流、客户经理', '按快递服务及当地规则', '有投递扫描记录的普通包裹',
 'https://www.fedex.com/en-us/customer-support/faqs/receiving/tracking-questions/fedex-says-delivered-but-no-package.html',
 $body$收到“显示已送达，现场没找到”的反馈，先把状态记为投递争议，再安排承运人和买家各自查找。要查的是具体包裹及投递地点，而非整张订单的状态。

核对本件追踪号、面单地址和当地投递时间。查看该服务实际提供的投递图片、签名或投递备注，向买家确认前台、收货仓、物业和约定代收点。只向必要人员传递相应凭据。若仍无法找到，按当地承运渠道提出查件并取得受理号和更新日期。

例如，同一天两箱寄到同一园区，前台只登记了一箱。分别比对两个追踪号和各自的交付证据，记录已查找的地点。若客户急需补寄，应由有权限的人决定，并把新运单关联原争议，后续原件找到时一并处理。

结案时保存找到货物的交接记录、承运人的调查结论，或双方确认的补发和费用处置。$body$,
 $tpl$投递核查 / Delivery investigation
争议包裹号 / Tracking number [ ]  扫描日期及当地时间 / Delivery scan and local time [ ]
已核查位置及投递凭据 / Locations checked and delivery evidence [ ]
承运人案件号及下次更新 / Carrier case and next update [ ]
请确认哪一件仍未找到。Please identify the parcel that remains missing.$tpl$,
 $list$核实争议包裹追踪号、面单地址及实际投递证据
向收件方核查现场位置并向承运人取得查件受理号
记录查件结论或经批准的补寄及原件找回安排$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
