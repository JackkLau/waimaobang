-- Public contact routes for named Foshan businesses. Locality identifies the office or business contact point.
INSERT INTO domestic_suppliers
    (id, region, locality, kind, name, products, contact_url, source_url, checked_on, inquiry_note)
VALUES
    ('foshan-landbond', '佛山', '南海区狮山镇（总部、南方园区）', '企业', '广东联邦家私集团有限公司',
     '木家具、沙发、床垫、定制壁柜',
     'https://www.landbond.com/', 'https://www.cnfa.com.cn/memberdetails20.html', DATE '2026-11-28',
     '联系佛山总部转项目业务，附房间平面图、件数、外形尺寸及材质要求。柜类注明板芯、饰面、五金和是否拆装交付。沙发另列面料及可拆洗部位。请分别报样品、包装、送仓和安装费用，确认实际生产地点。'),
    ('foshan-dtc', '佛山', '顺德区勒流街道（总公司）', '企业', '广东东泰五金精密制造有限公司',
     '家具铰链、抽屉滑轨、上翻支撑及连接件',
     'https://www.dtcdtc.cn/contact.html', 'https://www.dtcdtc.cn/cn/Company.html', DATE '2026-11-28',
     '门铰询价时附门板厚度、尺寸重量、盖位、既有孔图和开门角度。请给出铰链、底座、紧固件的配套料号与套价，区分整套或本体报价，并书面确认适配图、样品和备件。'),
    ('foshan-donlim', '佛山', '顺德区勒流街道（总部）', '企业', '广东新宝电器股份有限公司',
     '电水壶、咖啡机、多士炉及手持搅拌机等厨房小家电',
     'https://www.donlim.com/lxwm.jhtml', 'https://www.donlim.com/cfdq.jhtml', DATE '2026-11-28',
     '通过总机向厨房小家电项目团队询价，注明目标国家、电压频率、插头、容量和采购数量。请按具体型号回复可提供的资料、样品版本、品牌包装、量产工厂与交期，并分列现有机型及定制改动的费用。'),
    ('foshan-newpearl', '佛山', '禅城区南庄镇（集团总部）', '企业', '新明珠集团股份有限公司',
     '家装墙地砖、仿古砖、瓷片及陶瓷岩板',
     'https://www.newpearl.com/', 'https://www.newpearl.com/CompanyProfile/index.aspx', DATE '2026-11-28',
     '提供铺贴部位、面积、砖面效果和到仓地址。请核对花色型号、色号与尺码批次、每箱片数及标示面积，并列示同批可供箱数、每托重量和运费。询问补货能否保留同一色号、具体货从哪个基地发出。'),
    ('foshan-monalisa', '佛山', '顺德区乐从镇（品牌联系地址）', '企业', '蒙娜丽莎集团股份有限公司',
     '家装陶瓷砖、陶瓷薄板、大板及岩板',
     'https://www.monalisa.com.cn/', 'https://www.monalisagroup.com.cn/default.php?a=list&channel_id=8875&mod=channel&temp=channel_zjmnls', DATE '2026-11-28',
     '岩板按使用部位给出成品长宽厚、边型、开孔或对纹图。请区分整板供货与切割加工，分别说明成材数量、余料归属、样板、装架和送仓条件。从品牌服务热线询问实际接单、加工和发货主体。');

INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-28',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-sourcing-fs-hinge-set', '向佛山询柜门铰链，怎样说清盖位、孔图和配套底座', '询盘与跟进', '采购、商品、业务员', '佛山采购', '柜门铰链、柜体五金',
 'https://www.dtcdtc.cn/product/1-cn.html',
 $body$买家发来一张柜门铰链照片，要找可替换的阻尼铰链。先请对方拍下柜门打开后的五金、柜门背面和柜侧底座，在带尺寸的草图上标出门板厚度、底座孔距、铰杯孔径和孔位基准。全盖指门扇盖住侧板的前沿，半盖常见于两门共用中隔板，内嵌指关门后门板位于柜体开口内。让买家圈出实际结构。

佛山东泰公开产品目录中，同一系列就列有不同开启角度、两孔与四孔底座、卡式与连体等选项。请工厂按买方图号列出本体和底座的配套料号，注明是否含紧固件、是否需要重新开孔。门的宽高、重量、基材和挡墙位置也影响选型，请供应商确认安装图、每扇用量及最小开启空间。

虚构项目为 24 个双门柜，共 48 扇。买方和供应商对本项目确认每扇 3 套，另备整套 6 套，故询价量为 24 × 2 × 3 + 6 = 150 套。若回价只写“150 个铰链”，须请对方确认是否还要另买 150 个底座及相应螺钉包，再向买方报齐套价。

挑一块与量产厚度一致的门板试装，以买方确认的图号检查能否复用旧孔、开门是否碰相邻柜、闭合后门缝是否符合约定。现场照片和书面结论附在报价版本后。凡需改孔或换底座，先请买方认可再放行。$body$,
 $tpl$柜体及门板图号、版本 / Cabinet and door drawing reference and revision [ ]
门厚、尺寸、重量与盖位 / Door thickness, dimensions, weight and overlay or inset [ ]
铰杯孔、底座孔及开启角度 / Cup bore, plate hole pattern and opening angle [ ]
铰链、底座、紧固件料号 / Hinge, mounting plate and fastener references [ ]
柜数 × 每柜门数 × 每门套数 + 备件 / Cabinets × doors per cabinet × sets per door + spares [ ]
Please quote [quantity] complete sets for drawing [revision]. Identify any new holes required and attach the matching installation drawing.$tpl$,
 $list$向买方索取门体截面、盖位及带尺寸的原孔图
请供应商列明本体、底座、紧固件料号与整套价格
复核每扇用量和备件后在同厚度门板试装
保存开合与门缝检查记录并确认最终图号$list$),
('kb-sourcing-fs-tile-carton', '佛山家装瓷砖比价，把整箱取整、托盘与运费算到同一仓库', '报价与谈判', '采购、跟单、财务', '佛山采购', '家装墙地砖',
 'https://digitalassets.daltile.com/content/dam/Daltile/website/resources/products/sales-sheets/indoterra/DAL_Indoterra_SS.pdf',
 $body$买家已经确认两款样砖可用于同一片室内地面。向佛山供应商索取具体花色的箱标、色号、尺码批次和装托表。Daltile 的产品资料按规格分别列出每箱片数和覆盖面积。照这个方法向各供方取自己的包装数据，核对平方米或平方英尺，再统一成含税、含卸货、到同一仓库的人民币报价。

虚构项目净铺贴 96 平方米，买方同意预留 5%，采购目标为 96 × 1.05 = 100.80 平方米。甲每箱 4 片、标示 1.44 平方米，含税每箱 52 元，需向上取整 100.80 ÷ 1.44 = 70 箱。每托最多 40 箱，共 2 托。乙每箱 3 片、标示 1.08 平方米，含税每箱 39 元，100.80 ÷ 1.08 约为 93.33，须订 94 箱。每托最多 48 箱，也是 2 托。

甲的不可退托盘费每托 35 元，送仓含卸车 480 元，总额为 70 × 52 + 2 × 35 + 480 = 4,190 元。乙每托 25 元，送仓含卸车 420 元，总额为 94 × 39 + 2 × 25 + 420 = 4,136 元。按相同的净铺贴面积摊算，甲为 4,190 ÷ 96 ≈ 43.65 元／平方米，乙为 4,136 ÷ 96 ≈ 43.08 元／平方米，两单总额相差 54 元。

甲实际供货 100.80 平方米，乙为 101.52 平方米。报价表保留净用量、订购箱数和实际供货面积三栏。只有在两家对色批、交仓日、余箱归属和破损补件条件均作出可接受的书面确认后，再据此选供方。$body$,
 $tpl$项目、净铺贴面积、预留比例 / Project, net installed area and allowance [ ]
型号、色号和尺码批次 / SKU, shade and calibre batch [ ]
每箱片数与覆盖面积 / Pieces and coverage per carton [ ]
整箱数、实际面积及托数 / Whole cartons, supplied area and pallet count [ ]
含税箱价、托盘及到仓卸货费 / Tax-inclusive carton price, pallets and delivered unloading cost [ ]
Please confirm [cartons] whole cartons from the agreed batch and the total delivered to [warehouse], including pallets and unloading.$tpl$,
 $list$核对两款样砖、包装面积单位和同批可供箱数
按预留比例算目标面积，取整至整箱后算所需托数
合计含税箱价、托盘和含卸货运费并按相同净面积复算
书面确认色批、破损补件及剩余整箱处理后交付比价表$list$),
('kb-sourcing-fs-kettle-audit', '电水壶验厂怎样追查手柄批次并验证整改', '备货与验货', '采购、质检、跟单', '佛山采购', '电水壶、带手柄厨房小家电',
 'https://www.cpsc.gov/Recalls/2018/Whirlpool-Recalls-KitchenAid-Electric-Kettles-Due-to-Burn-Hazard',
 $body$去佛山小家电企业验厂，提前确认本单的实际装配厂和手柄部件供应点。在装配线与成品区任选一箱，记录壶底型号、序列号或批次标识，再请厂方沿成品台账回查工单、手柄领料批号、装配记录与检验放行人。美国 CPSC 公布的一个电壶召回案例涉及手柄松脱，可用壶底型号和序列号判断影响范围。以下为独立虚构的现场演练。

假设库存 600 台可对应工单 A 的 240 台和工单 B 的 360 台。A 工单的手柄来料标签与领料单批号不一致。先记录箱号、工位、实物标签与双方看到的原始单据，将 A 的 240 台标记为待判，暂停发货。B 的 360 台须以独立的领料、装配和出库链条证明确实未混入。若两批共用过未标识料框，暂缓范围扩大到无法区分的库存。

要求工厂查清是记录抄错、料框混批还是实际零件变更，为具体原因指定责任人、期限和措施。合规的处置可以是核对原始批证并纠正记录，也可能需要隔离、换料、返工与复验。涉及连接强度时，由有能力的人员按适用于本型号的批准方案验证，留存检验条件和结果。

下次复核时，从成品反查到来料，再从问题来料正查到全部受影响的箱号。在同一盘点时点把已验证放行、仍隔离和已报废的数量相加，与受影响总数核对，再见证下一工单如何防止同样的错配。未能说明去向的数量继续待判。收齐风险处置、复验和防再发的证据后，由获授权人员决定放行并签署整改关闭。$body$,
 $tpl$场地、型号和抽查箱号 / Site, model and sampled carton [ ]
壶底标识、工单及手柄批号 / Appliance identifier, work order and handle lot [ ]
观察到的差异与证据位置 / Observed discrepancy and evidence references [ ]
隔离数量、涉及箱号及责任人 / Quantity on hold, affected cartons and owner [ ]
根因、措施、期限、复验及关闭签字 / Cause, action, due date, verification and closure approval [ ]
Please trace unit [ID] to its handle lot and account for every affected carton before requesting release.$tpl$,
 $list$从现场实物追查壶底标识、工单和领料凭证
记录不一致并标识所有受影响或目前无法划分的库存
核实根因、整改责任人、处置结果和型号对应的复验记录
双向复查追溯链并确认新工单防错有效后签署关闭$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
