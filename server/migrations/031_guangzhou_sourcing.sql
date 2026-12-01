INSERT INTO domestic_suppliers
    (id, region, locality, kind, name, products, contact_url, source_url, checked_on, inquiry_note)
VALUES
    ('guangzhou-veryio', '广州', '花都区狮岭镇联合村均二新区二街3号（公司联系地址）', '企业',
     '广州市唯耀皮具有限公司', '手提包、双肩包、钱包及收纳包，可询纸格开发和实物打样',
     'https://veryio.com/about/98-cn.html', 'https://veryio.com/', DATE '2026-11-28',
     '请按附件[图号]分别报价纸格、首样和追加色样。希望试用[面料、里料及五金]，请说明纸格交付格式、改版次数、是否退回客供料，以及本单打样与量产各在什么地址完成。'),
    ('guangzhou-kingsons', '广州', '花都区狮岭镇阳光路6号（官网联系地址）', '企业',
     '广州市金圣斯箱包科技有限公司', '通勤与商务旅行箱包、笔记本电脑双肩包',
     'https://www.kingsons.com/zh/policies/contact-information', 'https://www.kingsons.com/collections/laptop-backpack', DATE '2026-11-28',
     '我们拟采购[数量]只通勤背包，设备含保护套尺寸为[长宽厚]。请推荐现有型号并列出电脑隔层内净尺寸、开合方向和整包净重。按[颜色、数量]另列标识样及普通样费用、可以交付的日期和实际出货点。'),
    ('guangzhou-tangpro', '广州', '白云区云城南二路185号（营销中心、样板制作室）', '企业',
     '广州唐普服装有限公司', '夹克工作服、衬衫、T恤、工作帽及围裙',
     'https://www.tangpro.com/contact-us/', 'https://www.tangpro.com/contact-us/', DATE '2026-11-28',
     '请按附件尺码表为[使用场景]工作衫报价，说明成衣胸围和衣长的量法、面料成分及克重。分别核算不同尺码配比、胸标刺绣和绣样费用，列出拟承接裁剪、车缝和刺绣的具体场地及可供看样时间。'),
    ('guangzhou-garbo', '广州', '番禺区大石街迎宾路282号佰诚商厦7至8楼（贸易联络地址）', '企业',
     '广州嘉宝国际贸易有限公司', '玻璃水杯及其他日用玻璃器皿，提供玻璃器皿外贸业务联系',
     'https://www.garboglass.com/zh-CN/contact-us/', 'https://www.garboglass.com/about-us/', DATE '2026-11-28',
     '请按[使用容量及杯口直径]推荐水杯，说明使用容量的测法，另列满口容量、单杯净重和杯口加工方式。对[数量]只分别报单杯盒与隔板箱供货价、外箱规格、到指定集货仓运费及本批生产和包装地点。'),
    ('guangzhou-tigerhead', '广州', '海珠区工业大道北132号（公司及外贸联系地址）', '企业',
     '广州市虎头电池集团股份有限公司', '家用一次电池，包括LR6（五号）、LR03（七号）碱性电池',
     'https://www.555bf.com.cn/contact/list.php?catid=8', 'https://www.555bf.com.cn/product/', DATE '2026-11-28',
     '请向国外贸易部询[市场]用LR6和LR03一次碱性电池。按[数量]分别列明零售装每卡粒数、每箱卡数、生产批号及日期标注方法、交货时承诺的剩余保质期，并提供相应型号的产品规格书与出货地点。');

INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-28',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-sourcing-gz-pattern-rfq', '花都手袋询价：一个纸格、两个色样，该让版房交什么', '询盘与跟进', '采购、商品开发、业务员', '广州采购', '手提包、斜挎包',
 'https://veryio.com/product/13.html',
 $body$广州花都狮岭的箱包企业公开列有出纸格和制作样版包服务。买家寄来一张设计图时，先核对图纸使用授权，拿到正、侧、背面视图、成品尺寸、指定面辅料及配件颜色。将同一包型的结构改动与仅换色的地方标出来，版房才能判断需要几套纸格和几件样品。

向版房索取三项单独回价：制版与首件费用、同版追加样费用、通过后按数量生产的价格。问清纸格是纸质还是电子文件、是否有缝份和裁片编号，交付后采购方能否把它提供给指定生产方。另记实样的里布、肩带、扣具、包装、寄费，以及修改一次的费用和交付日。先取得对交付物和使用范围的书面回复。

虚构案例：一款斜挎包要黑、酒红各一只，尺寸和裁片相同，但黑色配银扣、酒红配金扣。采购单列1套纸格、2只实物色样、2组扣具色板。版房如仅报“每款含一个样”，请其单列第二只样、不同电镀颜色配件和运费。若买家把酒红款的翻盖改短，再请版房确认受影响的裁片及是否另行制版。

商品开发给纸格、色板和样包同一版本号，记录每项由谁保管、寄到何处。两只色样达到买家确认的颜色、尺寸和装配要求后，才按获确认的纸格向拟承接量产的场地询大货。$body$,
 $tpl$主题 / Subject: Pattern and two colour samples for bag [design / revision]
设计图、尺寸、面辅料 / Drawings, dimensions, shell and lining [ ]
各色样数量与五金 / Sample quantity and hardware finish by colour [ ]
请分别报纸格与首样、追加样、寄送和量产 / Please quote the pattern and first sample, extra samples, shipping and bulk production separately [quantity / destination].
请确认纸格格式、裁片标记、使用权限、改版费用和日期 / Please confirm the pattern format, piece labels, permitted use, revision fee and ready date [ ].
样品及批量生产场地、买方确认版本 / Sample and bulk production sites, buyer-approved revision [ ]$tpl$,
 $list$业务员：取得图纸使用授权、款号、尺寸及两种颜色的配件要求
采购：逐项核对制版、追加样、修改及寄费，记录交付日和纸格使用范围
商品开发：将两只色样、色板和纸格绑定同一版本，核对差异
跟单：收齐买家签认后将获准版本和数量交给拟承接的大货场地$list$),
('kb-sourcing-gz-glass-quote', '番禺玻璃杯比价：把隔板、零售盒和送仓费换成每只到仓价', '报价与谈判', '采购、财务、业务员', '广州采购', '玻璃水杯、礼盒装玻璃器皿',
 'https://thedocs.worldbank.org/en/doc/354421600110939993-0290022020/render/SPDRequestforBidsGOODS1EnvelopeAugust2020.pdf',
 $body$广州番禺的玻璃器皿展厅可以展示多款杯子，采购拿到两份回价后，先锁定同一杯型和包装。确认容量量法、杯重及允许偏差，再明确每只零售盒、外箱隔板和同一交货地址。可借用世界银行货物采购文件中拆列货价、内陆运输及相关费用的做法，为本次商业询价制表。报价币种、含税及发票条件、数量和送仓窗口写在表头。

虚构算例：两家都供1,000只杯，均已确认相同杯型、零售盒和隔板，人民币含税，送同一广州集货仓。甲每只6.80元含隔板，零售盒另收每只0.30元，整票运费400元，合计7,500元，每只7.50元。乙每只7.10元含盒及隔板，整票运费250元，合计7,350元，每只7.35元。其他条件相同时，乙本单低150元。两份单价逐项加总后再除以1,000，整票运费只计一次。

如果甲的“含包装”仅指隔板，或者乙的送仓费当天不能确认，就让供应商回填费用和适用条件，未报价项标“待回”，暂留小计。破损补件是否免费、由谁付第二次运费、需提供什么收货证据，分别写在售后条款；未经约定的补件或赔付金额不纳入已知成本。

采购保存原始回价和换算表，请仓库复核包装尺寸、财务复核费用及税费口径。由业务员带着总价、每只到仓价、有效期和未决条件向买家确认选项。$body$,
 $tpl$采购型号、数量、币种、税费和送仓地址 / Model, quantity, currency, tax basis and delivery address [ ]
请列每只杯、零售盒、隔板箱各自的价格或包含项 / Please itemise the glass, retail box and dividers, indicating what is included [ ].
整票运费及其他确认费用 / Freight for the entire order and other confirmed charges [ ]
到仓总额、每只到仓价、有效期 / Delivered total, cost per glass and validity [ ]
请确认破损举证、补货时限与补发运费 / Please confirm the damage evidence required, replacement lead time and who pays replacement freight [ ].$tpl$,
 $list$采购：确认两份报价的杯型、盒材、隔板和到仓地址完全对应
财务：核对币种、税费条件和数量，将整票运费计入一次并复算总额
仓库：核对外箱与内包装是否符合收货要求，记录破损举证约定
业务员：将每只到仓价、报价有效期及待确认费用交给买家选择$list$),
('kb-sourcing-gz-workwear-site', '广州工作服验厂：从白云样板室追到本单车缝和刺绣现场', '签约与接单', '采购、质量负责人、订单跟单', '广州采购', '团体工作服、刺绣衬衫',
 'https://www.qima.com/consumer-products/manufacturing-audit',
 $body$准备定制工作服时，广州白云的营销中心或样板室可以看版，批量裁剪、车缝和刺绣可能落在别处。接单前向供应商取得拟生产主体、各工序实际地址、是否外协、可核查的生产档期及现场许可。QIMA 的制造审核方法包括现场查看设施、设备、产能和工作流程，再对发现的问题跟进整改。将本次走访范围和买家的外协审批要求提前发给对方。

现场由质量员自己从当日工单和正在生产的批次中选样。沿面料卷的色批号，追到裁床记录、裁片袋号、缝制线和绣花交接单；请线长出示领料、退料、返工及成衣检验记录，观察实物和台账能否对上。以经许可的脱敏工单号、设备编号、现场时间和复核人留证。没有在该处执行的工序，单独登记实际承接单位和待验证事项。

虚构案例：买家计划订600件带胸标的工作衫。质量员抽查另一个已获准查看的相似订单，从两天的工单各取1批并各抽3件追踪。六件均可追到面料色批，但其中一批的绣花交接单只有件数，查不到接收单位。记录受影响的批次及证据编号，暂缓放行本单刺绣。这个抽查数量只用于演示追溯方法。

由供应商限期补交外协单位和本批往返交接记录，取得买家要求的书面外协批准；质量员在新产生的一批记录中独立抽一件，确认能从成衣追回外协批次，再签署关闭。若交接仍断链，保持问题开放并评估更换工序承接方。接单审批写明核实过的地点、获准工序和仍待解决的事项。$body$,
 $tpl$订单、款号、走访日期、授权人 / Order, style, visit date and authorising contact [ ]
请列裁剪、车缝、刺绣地址及外协方 / Please state the cutting, sewing and embroidery sites and any subcontractors [ ].
现场所抽工单、批次、件数、证据编号 / Work orders sampled, lots, pieces and evidence references [ ]
发现的断点、受影响工序、临时控制 / Traceability gap, affected process and interim containment [ ]
请确认整改负责人、期限与复核方式 / Please confirm the corrective action owner, deadline and verification method [ ].
复核抽样结果、买家授权、关闭或保持开放 / Follow-up sample result, buyer approval and closure decision [ ]$tpl$,
 $list$采购：取得各工序真实场地、走访许可和买方对外协的要求
质量员：选取当日工单和实物，把面料批次、工序交接与检验记录串联
供应商负责人：写明缺失证据、影响批次、补救措施及完成期限
质量负责人：从新记录重新抽查，确认买方授权与整改结果后决定是否关闭$list$)
) AS content(id, title, stage, role_name, market, sku, source_url, body, template, checklist);
