INSERT INTO team_articles (
  id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
  body, template, checklist, status, editor, reviewer
)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-27',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
  (
    'kb-market-us-household-textile', '美国零售厨房巾的纤维成分与责任主体怎么写', '备货与验货', '商品合规、纺织跟单', '美国', '零售厨房巾、毛巾',
    'https://www.ftc.gov/business-guidance/resources/threading-your-way-through-labeling-requirements-under-textile-wool-acts',
    $body$美国 FTC 将消费者使用的毛巾、洗巾和洗碗布列入纺织品标签指南。工业用清洁巾另有范围说明。先让买方确认用途、零售包装和销售对象，再给工厂发标签稿。

向面料厂索取本款纤维组成和重量比例，按适用的通用纤维名称、重量占比及顺序审核标签，并核对各道生产工序涉及的国家。核实准备印上的公司全称或 FTC 登记识别号（RN）属于有资格使用的主体。境外工厂可按规则提供其公司名称。客户内部供应商编号不能填入 RN 栏。

例如采购单写“棉麻厨房巾”，面料记录显示 65% 棉、35% 亚麻。向买方提交基于记录的成分译稿，对“纯麻”营销字样另作纠正。跨国织造、裁剪的平幅制品，应让进口方结合海关规则复核原产地写法。

把通过审核的实物标签和网上销售页面放在一起检查，确认网上原产地说明与实物及生产记录一致，再保存 SKU、稿号和买方确认日期。$body$,
    $tpl$请核对 [SKU/版本] 的纤维通用名及重量比例 [成分]、原产地 [国家/工序]、责任主体全称或 RN [主体]，并确认实物及网页用稿。
Please approve the fibre names and percentages [composition], origin [country/process], and company name or RN [identity] for [SKU/revision], including the label and online copy.$tpl$,
    $list$确认零售用途及产品适用范围
收集成分、工序与责任主体依据
复核成分顺序及原产地说明
归档实物标签和商品页定稿$list$
  ),
  (
    'kb-market-us-child-tracking', '美国儿童用品如何凭实物标记追回生产批次', '备货与验货', '质量负责人、包装工程师', '美国', '已判定为儿童产品的消费品',
    'https://www.cpsc.gov/Business--Manufacturing/Business-Education/tracking-label',
    $body$先就产品的设计、预期使用者和营销方式确认是否属于美国儿童产品，再把追踪标记纳入验货计划。该项追踪要求适用于儿童产品，具体产品另有测试、证书或警示要求时还须分别处理。

准备制造商、进口商或自有品牌方的名称，生产地点、生产日期、批次或生产运行编号，以及能定位来源的其他信息。按 CPSC 指引，在切实可行的范围内将清晰可读的永久性标记同时置于产品及包装。若使用代码，消费者应知道联系谁解释该代码。工厂内部另存解码表和对应批次。

例如同款儿童午餐袋由两座工厂在同月生产。若两厂都只印 SKU，客服收到照片后无法锁定批次。要求打样人员提供本体和零售包装照片，质量人员随机选一件，让客服按消费者提供的信息追溯到工厂和生产记录。

双端标记的位置、耐久方式及实测追溯结果均需归档。确有实施困难的部位由产品负责人单项评估、记录原因，再决定标记方案。$body$,
    $tpl$追踪标记 [代码] 对应 [工厂/地点]、[生产日期] 与 [批次]。请确认本体位置 [位置]、包装位置 [位置] 和消费者查询联系人 [方式]。
Tracking code [code] resolves to [factory/location], [production date] and [batch]. Please confirm the product mark [position], packaging mark [position] and consumer contact [channel].$tpl$,
    $list$确认儿童产品判定和适用规则
核对两处标记样稿及解码联系人
抽样从实物码回查生产地与批次
归档实测照片、判定和整改结果$list$
  ),
  (
    'kb-market-ca-nonfood-pack', '加拿大非食品零售盒的英法双语主展示面', '寄样与确认', '包装设计、加拿大进口跟单', '加拿大', '预包装非食品零售商品',
    'https://competition-bureau.canada.ca/en/guide-consumer-packaging-and-labelling-act-and-regulations',
    $body$先辨明发货外箱和消费者拿到的零售包装。加拿大竞争局的这项指南面向适用的预包装非食品。食品、适用专门法规的产品及打算援引的豁免应另按分类核对。

向买方索取销售省份、销售单位、经销主体及营业地址。从刀模图标出正常陈列的主展示面，核对常用或通用商品名称、净含量或个数，以及经营者名称与地址。联邦指南一般要求强制信息使用英语和法语，经营者名称、地址可使用其中一种语言。仅用数字与公制符号表达的净量可以同时满足两种语言。省级要求需由当地负责人另核。

例如一个不透明零售礼盒内有四个陶瓷杯垫。请进口方确认英法品名和按个数申报的净量，把两项放在显眼、易读的主展示面，并按实际主展示面尺寸复核字高。外箱印有装箱数，仍须检查消费者零售盒的展示稿。

由买方确认经销主体及适用进口写法，归档主展示面尺寸、双语定稿、正背面打样照片和复核人，再放行大货印刷。$body$,
    $tpl$请审核 [SKU] 的主展示面。英文品名 [名称]、法文品名 [名称]、净数量 [数量/单位]，经营者及地址 [信息]，计划销售省份 [地区]。
Please approve the principal display panel for [SKU]: English and French identities [EN/FR], net quantity [quantity/unit], dealer and address [details], and intended provinces [provinces].$tpl$,
    $list$确认零售包装、销售省份及适用范围
核准英法品名和净量计量方式
按刀模尺寸复核位置、对比度和字高
保存零售盒样照及进口方核准稿$list$
  ),
  (
    'kb-market-eu-gpsr-offer', '面向欧盟消费者的商品详情页应展示哪些安全资料', '获客与触达', '电商运营、产品合规', '欧盟', '适用 GPSR 的远程销售消费品',
    'https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=CELEX%3A02023R0988-20260529',
    $body$给买方交付电商上架资料时，先确认其页面是否面向欧盟消费者销售，以及产品适用的欧盟专门法规和通用产品安全规则。本文用于《通用产品安全条例》（GPSR）第 19 条所列的远程销售要约。

为每一款型号整理制造商名称、注册商号或注册商标以及邮政地址和电子联系地址。制造商设在欧盟以外时，另核对适格欧盟责任人的名称、邮政地址和电子地址。提供可识别该型号的商品图片、产品类型及其他识别信息，并按销售成员国要求提供消费者容易理解的警告或安全信息。

例如同一商品页合并两款外形相同、使用警告不同的型号。分别选择每个变体，确认图片、编号和适用警告随型号切换，页面上可以清楚看到这些资料。只有企业宣传页链接或平台店铺通用邮箱时，请负责人补齐相应主体与具体信息。

将各语言、各型号的预览截图交给进口方或责任人复核，并记录获批页面版本。制造商、型号或警示文字发生变化后，安排重新审核。$body$,
    $tpl$请核对 [成员国/型号] 商品页的制造商 [名称及两类地址]、适用的欧盟责任人 [信息]、识别图片与型号 [版本] 及 [语言] 安全警告 [稿号]。
Please verify the offer for [country/model]: manufacturer [name, postal and electronic address], EU responsible person where applicable [details], identification [image/type/version], and warnings [language/revision].$tpl$,
    $list$判定销售对象及产品适用规则
核验制造商和适用责任人的两类地址
逐型号复核图片、识别字段及当地语言警告
归档移动端和桌面端可见的获批页面$list$
  ),
  (
    'kb-market-au-origin-claims', '澳大利亚非食品商品页的产地声称怎样举证', '获客与触达', '品牌运营、商品合规', '澳大利亚', '非食品消费品',
    'https://www.accc.gov.au/business/advertising-and-promotions/country-of-origin-claims',
    $body$出口给澳大利亚品牌时，商品页的旗帜、产地标题和包装上的文字应一起检查。澳大利亚消费者法一般没有要求所有非食品都标原产地。其他产品或进口法规可能另有规定。企业主动使用的声称要有相应事实支持。

准备物料来源、各国制造工序、实物进入和离开工序时的状态、设计及包装合同。ACCC 说明，“Made in”一般关注最后一次实质性转变发生在哪个国家，以及成品在身份、性质或基本特征上发生的变化。请当地负责人用本款实际工序复核选词，并审视整张页面给买方的印象。

例如陶瓷杯在境外烧制成型，澳大利亚团队设计礼盒并在当地装盒。记录已验证的设计或包装事实，向客户指出“澳大利亚制造”的拟稿需要另外的制造依据，再让品牌方选择有据可查的表达。

上线前把主图、广告、零售盒三处声称列在一张表上，各自对应生产或设计证据。任一工艺迁移或文案修改，都应触发相应版本复查。$body$,
    $tpl$[SKU] 在 [国家/工序] 完成制造步骤，在 [国家] 完成 [设计/包装]。请依据 [证据] 审核商品页和包装拟采用的产地表述 [文案]。
For [SKU], manufacturing steps [steps] occur in [country], and [design/packing] in [country]. Please review the proposed origin wording [claim] for the listing and pack against [evidence].$tpl$,
    $list$列出各国投入、工序及成品状态
拆分制造、设计和包装声称
核对图像、广告和包装整体印象
记录获批文案、证据和复核人$list$
  ),
  (
    'kb-market-de-shipment-packaging', '境外网店直发德国时谁负责电商寄递包装登记与申报', '市场与选品', '市场准入、包装工程、德国渠道负责人', '德国', '直接寄送德国终端用户的包装',
    'https://www.verpackungsregister.org/en/knowledge-bases/mail-order-companies-and-online-retailers',
    $body$新开德国直邮渠道时，把寄件箱、胶带、填充物及商品零售包装分别列出来。德国中央包装登记机构（ZSVR）说明，面向终端用户的电商寄递包装在欧盟《包装和包装废弃物法规》（PPWR）下归入运输包装。先分清直接寄给消费者的包装和企业间整托周转的外包装。

按实际物流确认谁组合寄递包装、谁从境外直接寄给德国终端用户，以及各方使用的品牌。ZSVR 指出，这种直邮场景中，境外企业对其使用的寄递包装至少承担制造商和生产者角色，既涉及技术文件和符合性声明，也涉及回收融资。商品销售包装的责任需另查。把企业的 LUCID 登记、品牌、适用的系统参与合同及数量报告分开核对，在德国未设立的生产者须委任授权代表履行当地的延伸生产者责任；LUCID 登记由生产者自行办理。

例如同一玻璃罐，一种由中国网店直接寄给德国消费者，另一种整托交德国批发商后在当地分拣。分别画出包装层级与交付路径，逐条识别责任方。自有产品的 LUCID 登记号或纸箱供应商发票，单独都不能说明该渠道各项义务已经落实。

正式上架前保存渠道责任分工、平台要求的登记证明及生产者自我声明、包装材质重量表和履责凭据。更换代发服务商或外箱结构时按新链路复核。$body$,
    $tpl$[渠道] 的 [包装层级] 由 [主体] 组合并寄往 [目的地]。请确认登记主体 [名称]、品牌 [品牌]、适用系统参与/数量报告 [凭据] 及授权代表安排 [信息]。
For [channel], [entity] assembles [packaging level] for shipment to [destination]. Please confirm the registered producer [name], brand [brand], applicable system participation/reporting [evidence], and representation [details].$tpl$,
    $list$列明各包装层级、组成材料和交付路径
核实境外直邮主体及授权代表安排
核对 LUCID 主体、品牌和系统参与凭据
归档平台提交记录与数量申报底表$list$
  ),
  (
    'kb-market-nz-care-teatowels', '新西兰擦干餐具用巾的护理说明能否放在包装上', '寄样与确认', '纺织跟单、商品质量', '新西兰', '擦干餐具用巾（tea towel）',
    'https://www.comcom.govt.nz/business/your-obligations-as-a-business/consumer-information-standards/care-labelling/',
    $body$为新西兰市场打样前，先把洗护说明和纤维成分拆成两份资料。该国商业委员会的护理标签指南覆盖适用的新服装、家用纺织品和家具织物，线上销售也在说明范围内。

向工厂索取对应纱线、染整和装饰件的洗护试验或技术记录，结合成品确定英文清洗方式、必要保养和不适当处理的警告。标签须清晰易读，购买前容易找到。可以用国际通行符号辅助文字。若指定干洗，指南另要求相应干洗符号。

例如两条装的擦干餐具用巾（tea towel）属于指南列举的可采用非永久性标签的品类，可把护理说明放在附于包装的标签或吊牌上。洗碗布（dish cloth）和清洁布（cleaning cloth）则在该护理标签指南的排除清单内。若买方改为拆包单卖，重新确定每个零售单位如何取得说明。其他商品需单独判断是否要求永久标签，以及标签能否承受相应护理。

用真实零售包装检查陈列和拆分销售两种情况，把护理试验版本、最终英文内容及标签位置照片交给新西兰买方确认。$body$,
    $tpl$[SKU] 以 [单件/套装] 销售。经 [试验或资料] 确认，英文护理说明为 [内容]，标签位于 [位置]。请核对零售时是否拆包。
[SKU] is sold as [single item/set]. Care wording [instructions] is supported by [test/evidence] and shown at [position]. Please confirm whether the pack will be split for sale.$tpl$,
    $list$确认品类、零售单位及拆包方式
核对英文护理文字及适用符号
验证标签可见性及适用的耐久要求
归档工厂依据与买方确认样$list$
  ),
  (
    'kb-market-jp-heatproof-glass', '日本耐热玻璃厨房器具的使用分类与标签稿', '寄样与确认', '商品开发、日本市场跟单', '日本', '用于餐桌或厨房的耐热玻璃器具',
    'https://www.caa.go.jp/policies/policy/representation/household_goods/guide/zakka/zakka_22.html',
    $body$日本消费者厅的该指南适用于全部或部分采用硼硅玻璃或玻璃陶瓷的特定耐热餐用、桌用或厨房用器具。普通装饰花瓶等另有范围说明，接到“所有玻璃制品都印耐热”的要求时，先分型号核实材料和用途。

按样品报告填写规定品名、使用分类、耐热温度差、与产品相符的注意事项，以及标示者姓名或名称和地址或电话号码。使用分类要与证据对应，例如用于热水、微波炉、烤箱或直接火焰，各有相应日文用语。耐热温度差是按规定条件评价的温差，把它写成日常最高使用温度会改变含义。

例如玻璃壶体的记录仅支持热水使用，盖子和密封件另有材质。在上架页和包装样稿上逐处核实所述用途。需要新增烤箱使用场景时，先确认整套产品及各部件的证据和注意事项，再决定能否采用。

按最小销售单位标示。两件以上合装且无拆卖可能时，允许在包装表面标示；使用注意事项仍须以不易从本体脱离的方式标示，例如附着标签或刻印。请日本责任方据此复核日文稿、实物和外盒照片，再批准量产。$body$,
    $tpl$请审查 [型号] 的日文品名 [品名]、使用分类 [类别]、耐热温度差 [数据及报告]、使用注意和标示主体 [信息]，并确认盖件的适用条件 [条件]。
Please review the Japanese product name [name], use category [category], thermal shock resistance [temperature difference/report], precautions and labelling party [details] for [model], including lid conditions [conditions].$tpl$,
    $list$确认器具材质与实际使用范围
匹配温差报告、品名和日文使用分类
核对壶身与盖件用途并检查本体注意事项是否牢固
保存日本责任方核准稿与实物样照$list$
  ),
  (
    'kb-market-uk-upholstery-permanent-label', '英国软包家具取消展示吊牌后怎样验永久标签', '备货与验货', '家具跟单、质量负责人', '英国', '适用规定的家用软包家具',
    'https://www.gov.uk/government/publications/furniture-and-furnishings-fire-safety-regulations/furniture-and-furnishings-fire-safety-amendment-regulations-2025-uk',
    $body$英国团队使用旧版软包家具验货表时，应把销售现场悬挂的展示吊牌与附在家具上的永久标签分成两项。自 2025 年 10 月 30 日起，英国相关修订移除了展示标签要求，适用产品的永久标签义务仍按第 11 条及附表 7 核对。

先确认产品是否属于适用的家用软包家具，再核对具体结构、材料和获准的永久标签样稿。让买方或合规负责人确定适用标签内容及其依据，验货员拍摄标签固定位置、清晰度和对应款号，并核对相关批次资料。修订还调整部分婴幼儿产品的范围，涉及这些品类时重新查分类。

例如某沙发的首件样保留准确的旧展示吊牌，却漏缝永久标签。这一批要补齐永久标签并复验。已有库存是否继续保留展示吊牌，应核对其陈述是否准确。生产放行记录要清楚指出实际查验的是哪一种标签。

在验货表写明使用的规则版本、样稿、永久标签实拍和抽查批次。保留产品防火合规的支持资料，使标签与具体产品相互对应。$body$,
    $tpl$[款号/批次] 的永久标签按 [获批版本] 固定在 [位置]。请核对 [照片/文件] 与产品结构，确认展示吊牌 [保留/移除] 后的放行结论。
For [model/batch], the permanent label [approved revision] is attached at [position]. Please review [photos/evidence] against the construction and confirm release with the display tag [retained/removed].$tpl$,
    $list$按商品结构确认软包家具适用范围
核对永久标签样稿和防火支持资料
抽查本体固定位置并归档批次照片
更新验货表并记录整改、复验与放行$list$
  )
) AS articles(id, title, stage, role_name, market, sku, source_url, body, template, checklist);
