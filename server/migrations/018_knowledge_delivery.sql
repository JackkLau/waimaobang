INSERT INTO team_articles
  (id, title, stage, role_name, market, sku, source_url, body, template, checklist,
   revision, status, editor, reviewer, source_checked_on)
SELECT id, title, stage, role_name, market, sku, source_url, body, template, checklist,
       1, 'published', '系统内置', '', DATE '2026-11-27'
FROM (VALUES
(
'kb-ops-purchase-release','把买家确认样转成工厂可执行的采购单','备货与验货','采购、跟单','全部','委外生产商品',
'https://asq.org/quality-resources/supplier-quality',
$body$买家签回样品后，采购要把验收条件写到工厂能执行的粒度。供应商的报价、交期和质量能力要放在同一张采购单里核对。

先以销售订单行为起点，给图纸、色卡、包装稿和确认样分别编号。将关键尺寸、公差、测量位置和检验方法写在对应的 SKU 行，再由工厂确认接单数量、首件日期和最晚交仓日。

如果工厂只承诺“按样生产”，让它指出样品版本，并对照列出做不到的项目。例如，改用另一种拉链会同时影响颜色和寿命，应先取得书面变更同意，更新采购单及检验表，再放行该版本。

交付一份经双方确认的采购单、附件版本清单和未决事项表。验货员应能只凭这套文件找到测量位置，并指出谁可以批准偏差。$body$,
$template$采购确认 / Purchase acknowledgement
订单与款号 / PO and SKU [编号]  确认样 / Approved sample [编号与日期]
规格及验收方法 / Specification and test method [参数、公差、位置]
请确认可执行版本、交期及例外。Please confirm the revision, delivery date and any exceptions. [负责人 / Owner] [日期 / Date]$template$,
$tasks$把确认样、图纸和包装稿版本关联到采购订单行
向工厂取得关键规格、首件日期和交仓日的书面确认
将例外项目交给指定批准人并更新检验表$tasks$
),
(
'kb-ops-lot-sampling','按批次编排抽样并判定接收','备货与验货','质检、仓库','全部','批量交付商品',
'https://www.itl.nist.gov/div898/handbook/pmc/section2/pmc21.htm',
$body$验货前，先界定本次判定覆盖的批次，以及哪些缺陷会触发暂停放行。抽样只能支持对该批货作出接收或拒收的决定。

在装箱清单上标出批次、生产线、箱数和数量。采用合同认可的抽样方案，写清样本量、缺陷分类及接收和拒收条件。由检验员在该批中随机取样，保存抽取的箱号和件号，分别记录每项实测和缺陷照片。

例如，两种物料版本混在同一托盘时，先识别各自批量和可追溯范围。用一箱供应商预挑的“标准货”验完其余托盘，会漏掉版本差异。遇到临界或高风险缺陷，将该批标为待判并交给质量负责人。

报告应能关联所用方案、样本、检验记录、最终处置及签字人，补验和返工批次另作标识。$body$,
$template$验货记录 / Lot inspection record
批次与批量 / Lot and lot size [ ]  方案版本 / Sampling plan revision [ ]
样本与缺陷 / Sample IDs and defects [ ]  接收条件 / Acceptance criteria [ ]
本批处置 / Lot disposition [放行、暂扣或返工]  批准人 / Approved by [ ]$template$,
$tasks$确认待检批量和双方认可的抽样方案版本
记录实际抽取的箱号、样本编号和实测数据
对照接收条件签署判定并单独标识待处置货物$tasks$
),
(
'kb-ops-nonconforming-lot','验货失败后隔离、返工与复验','备货与验货','质检、采购','全部','全部',
'https://asq.org/quality-resources/eight-disciplines-8d',
$body$发现批量缺陷时，先控制在库和在途的影响范围，再决定返工或重做。买家需要知道哪些货受影响、下一次何时能得到有证据的答复。

按订单、批号、工位和发现时间登记事实。先暂停受影响箱号的发货，并核查相邻批次是否使用相同物料。让供方提供临时隔离方法、疑似原因和验证办法。将返工方法、复验特性及放行权限分别交给负责人。

例如，接缝开裂的原因可能涉及线材、设备设定或工序。仅凭操作员口述就认定原因，会让同一问题在下一批复发。用复现对照或实测支持结论，并保存返工前后样本。

关闭条件包括受影响数量对得上、复验合格且有授权人放行。仍无法界定范围时，将未验证批次保留在待判清单。$body$,
$template$质量异常 / Nonconformance notice [编号 / NCR]
影响批次及数量 / Affected lots and quantity [ ]  临时隔离 / Containment [ ]
供方请于 [日期] 前提交原因验证与返工方案。Please submit verified cause and rework plan by [date].
复验方法与签署 / Verification method and release authority [ ]$template$,
$tasks$隔离受影响箱号并清点在库、已发及待返工数量
向供方取得原因验证记录和认可的返工方案
复验返工批次并取得授权人的放行或报废结论$tasks$
),
(
'kb-ops-wood-packaging','核对木托盘、衬木与木包装标识','备货与验货','采购、仓库、单证','全部','使用木质包装的货物',
'https://www.ippc.int/en/publications/regulation-wood-packaging-material-international-trade-0/',
$body$包装检查要打开箱体结构图。托盘、加固木条和垫木有时来源不同，需要逐件确认木材类型及目的地要求。

请包装供应商列出原木或实木构件、胶合板等加工材料及使用位置。对照目的地植物保护机构要求和 ISPM 15 的适用范围，核查需处理部件、供应商资格及实际标识。装箱前拍清标识和它所在的整件包装，并把照片对应到箱号。

例如，箱壁全用胶合板，底座却装有实木垫块。这种混合结构应把底座单列核查。标识模糊或更换了托盘时，请有资格的供方核实或更换包装后重新拍照，仓库自行补画标识会破坏证据。

放行依据为材料清单、适用性判断和现场一致的照片。存在例外或目的地附加要求时保留核对来源。$body$,
$template$包装核对 / Wood packaging check
箱号 / Package ID [ ]  部位与材质 / Component and material [ ]
适用要求及出处 / Applicable requirement and source [ ]  处理标识照片 / Treatment mark photo [ ]
请确认包装实物与申报资料一致。Please confirm the packing materials match the shipping records.$template$,
$tasks$取得托盘、衬木和箱体部件的材质清单
按目的地要求核实需处理的部件和供方标识
归档对应箱号的标识近照和完整包装照片$tasks$
),
(
'kb-ops-invoice-packing','按订单行与箱号交叉核对商业发票和装箱单','单证与报关','单证、仓库','全部','全部',
'https://www.trade.gov/common-export-documents',
$body$商业发票说明本次交易的货物和金额，装箱单说明这些货具体装在哪里。两者常以不同粒度记录同一票货，需要能从一份追到另一份。

先按实际出运数量制作发票，核对买卖双方、发票编号、商品描述、计价单位、单价、币种以及合同约定的费用。再用仓库实装数据逐箱列出唛头、货号、件数、箱型及毛净重，汇总每个发票行对应的箱号和数量。

例如，一箱混装 6 件 A 和 4 件 B，应在箱号下分别记录两行，汇总总箱数时该箱只计一次。原订单 100 件本次仅发 80 件，也要将余数留在未发订单行。

定稿时分别检查发票金额加总、装箱数量和实际包装件数，请仓库与单证员签认同一装运批次及版本。$body$,
$template$发票与装箱核对 / Invoice-to-packing reconciliation
发票及行号 / Invoice and line [ ]  箱号 / Carton IDs [ ]  SKU [ ]
发票数量 / Invoiced units [ ]  已装数量 / Packed units [ ]  箱数 / Carton count [ ]
差异与确认人 / Variance and sign-off [ ]$template$,
$tasks$按本次出运数量复核发票行、币种及金额
将每个发票行分配到实装箱号并核对混装箱
与仓库确认毛净重、总箱数和最终版本$tasks$
),
(
'kb-ops-hs-classification','归类前先建立商品事实说明书','单证与报关','单证、产品、报关','全部','新商品或变更型号',
'https://www.wcoomd.org/en/topics/nomenclature/overview/what-is-the-harmonized-system.aspx',
$body$商品名称相同，材料、用途、加工状态或组合方式不同，归类结果也可能不同。新款上线、材质变更或转往新市场时，需要能复核当时使用的商品事实。

收集实物图、材质或成分、功能、工作方式、是否成套以及进口时的状态。将备选编码和依据交给负责申报的一方逐项核对，记录适用税则年度与辖区。HS 的国际层级以六位子目为基础，各辖区的进一步细分需要分别确认。

例如，买家发来的本国长编码可作为讨论线索。若直接写进中国出口申报，可能把目的国细分误当作出口地编码。遇到归类分歧，列出相互排斥的商品事实，补齐资料后再决定是否向主管机关寻求预裁定。

完成时保存两端经核对的编码、所用资料、判断人及日期。材质或功能变动应触发复核。$body$,
$template$商品归类资料 / Classification factsheet
型号与实物状态 / Model and condition as presented [ ]  材料及功能 / Material and function [ ]
辖区及税则版本 / Jurisdiction and tariff edition [ ]  候选编码及依据 / Candidate code and rationale [ ]
请确认所缺的产品事实。Please identify any missing facts needed for classification.$template$,
$tasks$收齐商品材质、功能、实物图及进口状态资料
分别向两端申报人员核对辖区编码和税则版本
将最终依据、复核日期和需重审的变更条件归档$tasks$
),
(
'kb-ops-preferential-origin','用物料和工序证据判断能否主张优惠原产地','单证与报关','单证、采购、成本核算','欧盟','拟申请优惠待遇的商品',
'https://trade.ec.europa.eu/access-to-markets/en/content/quick-guide-rules-origin',
$body$买家要求优惠待遇时，要先确定出口地、进口地和适用安排，再用该安排的产品特定规则判断。HS 归类帮助找到适用规则，原产地判断还要看材料和加工事实。

先核对货物编码、交易日期及是否存在可用的优惠安排。查明产品规则采用税则改变、价值条件、特定工序或其他组合，记录规则版本。向采购取得关键材料来源证明，与物料清单、成本或加工记录互相印证，并核对允许的原产证明形式。

例如，第三国零部件在发货地仅经换箱贴标。即使从该地开票出运，也不能据此承诺优惠。对供应商只给出笼统“本地制造”的物料，列出其对资格判断的影响。

交付可复核的资格结论、材料缺口和证明签发责任人。在结论确认前，给买家明确回复优惠申请仍待核实。$body$,
$template$原产地核对 / Preferential origin review
贸易路线与安排 / Route and arrangement [ ]  产品规则 / Product-specific rule [ ]
材料或加工证据 / Material or processing evidence [ ]  拟用证明 / Proposed proof [ ]
优惠资格目前为 [待核实 / 已核实]。Preferential status is [pending / verified] for shipment [reference].$template$,
$tasks$核对贸易路线、适用优惠安排及产品特定规则
将关键物料来源和生产工序与规则逐项对照
确认允许使用的原产证明并保存资格判断底稿$tasks$
),
(
'kb-ops-eu-ce-evidence','向欧盟买家提交与型号对应的 CE 资料','单证与报关','产品、合规、单证','欧盟','受欧盟协调法规涵盖的商品',
'https://europa.eu/youreurope/business/product-rules-compliance/general-product-compliance/ce-marking/index_en.htm',
$body$收到“请发 CE 证书”的询问时，先确定该型号属于哪些欧盟产品法规，以及制造商应完成哪一种符合性评定。CE 标志仅适用于相关法规要求使用它的产品。

列明产品型号、用途、附件、电源配置和销售形态，逐项核对适用要求。由责任人确认评定路径及是否需要公告机构参与，再整理技术资料、相应试验记录、制造商符合性声明和标识样张。发送前核实资料涵盖买家订购的版本。

例如，相同外壳的机型换了内部供电模块。旧报告能否覆盖新配置，要由技术负责人根据变更和法规复核。来历不明的“通用认证”无法证明该型号已经完成相应程序。

对外提交文件清单及版本，对内保存适用性判断、证据缺口和放行决定。$body$,
$template$欧盟资料交接 / EU conformity file handover
型号与配置 / Model and configuration [ ]  适用法规 / Applicable legislation [ ]
声明及技术资料索引 / Declaration and technical file references [ ]
请确认采购配置与附件覆盖范围。Please confirm that the ordered configuration matches the scope of these documents.$template$,
$tasks$确定型号、用途及适用欧盟法规
核对评定路径、声明签署方与证据覆盖的配置
归档带版本的文件交付清单和产品标识样张$tasks$
),
(
'kb-ops-declaration-change','短装或甩柜后核对报关单及更正回执','单证与报关','单证、报关、物流','中国出口','全部',
'https://online.customs.gov.cn/static/pages/guides/000729001000/000729001000.html',
$body$货代通知少装或换船时，单证员要同时确认原申报状态、实际装运情况及需要更动的字段。已经申报的记录需按海关适用手续处理。

保存原报关单及回执，向仓库、承运人取实际件数、重量、运输工具或未装说明。将原值、实值、差异原因列成对照表，由申报方按原接受申报海关的办事指南判断是否属于可修改或撤销的情形、需要何种证明，以及当前监管状态能否办理。

例如，申报 10 托但装船 9 托时，先确定第 10 托是未装、另船还是现场计数有误。单独修改商业发票并不会更新已申报数据。涉及查验或海关已采取监管措施时，由申报方先确认处理状态。

收到正式处理结果后，把最终报关数据同步给单证和财务。若申请未获受理，记录反馈及后续安排。$body$,
$template$申报差异 / Declaration discrepancy
报关单与行号 / Declaration and line [ ]  原值 / Declared value [ ]  实际值 / Actual value [ ]
原因与证明 / Reason and evidence [ ]  海关处理结果 / Customs decision or receipt [ ]
请核实申报状态及下一步手续。Please confirm the declaration status and required procedure.$template$,
$tasks$锁定原申报版本并收齐短装或换船证明
请申报方核对适用情形、监管状态和所需手续
取得正式处理回执并同步最终单证与财务资料$tasks$
),
(
'kb-ops-booking-vgm','把截补料、截重与进港拆成三个交接点','物流与交付','物流、仓库、单证','全部','海运整箱货物',
'https://www.imo.org/en/ourwork/safety/pages/verification-of-the-gross-mass.aspx',
$body$整箱出运时，订舱回执可能列出不同的单证和场站截止时间。补料、申报经验证的集装箱总重（VGM）和重箱进港分别有提交方及接收方。

按本票订舱确认记录截点、港口时区、渠道和责任人。单证员依据最终装运资料发送补料，仓库和托运人按适用规则提供 VGM。IMO 说明可称量已装货的整箱，或按获准方法汇总货物、包装及固定材料的重量并加箱体皮重。保留箱号、方法、授权签署和提交回执。

例如，装箱单上 9,500 千克是包装货物的毛重，直接照填会漏掉箱皮重。晚加托盘或换箱后应重新核实，不能沿用原箱数据。若临近截点仍无接收回执，请货代书面确认本航次处理安排。

完成应同时取得补料回执、VGM 接收记录和场站进港记录，并核对三者的箱号和航次。$body$,
$template$订舱交接 / Booking handover
订舱和箱号 / Booking and container [ ]  航次与港口时区 / Voyage and port time zone [ ]
补料、VGM、进港截点 / SI, VGM and gate cut-offs [ ]  经验证总重及单位 / Verified gross mass and unit [ ]
各项接收回执 / Acknowledgements [ ]$template$,
$tasks$从本票订舱确认逐项登记补料、截重和进港时间
核对箱号、VGM 方法、签署人及承运人接收回执
补齐场站进港证明并把未达截点的例外报给跟单员$tasks$
),
(
'kb-ops-seawaybill-release','确认正本提单、海运单与放货指令','物流与交付','单证、物流、财务','全部','海运货物',
'https://www.maersk.com/logistics-explained/shipping-documentation/2023/10/03/difference-bill-of-lading-sea-waybill',
$body$提单草稿确认时，就要决定使用何种运输单证、谁可以指示放货，以及是否受信用证或银行托收条件约束。海运单和可转让指示提单的提货安排有重要差异。

核对合同、付款方式、托运人、收货人、通知方和单证形式。使用正本时，向承运人及涉及的银行落实交单、背书或放货要求。使用海运单时，确认记名收货人身份和承运人的交付程序。改为电放或变更收货人要取得相应授权，并核对原正本处理状态。

例如，尾款未收到，买家要求将原定指示提单改成记名海运单。先让财务确认付款敞口，向银行和承运人核实条件，再向有权限的人提交变更。把提单草稿发给客户也应标明用途及版本。

交付记录应能说明最终单证类型、获授权的指令人、交单或放货回执及尚未完成的付款节点。$body$,
$template$放货确认 / Cargo release confirmation
票号与提单号 / Shipment and B/L [ ]  单证类型 / Document type [ ]  收货人 / Consignee [ ]
付款或银行条件 / Payment or bank condition [ ]  授权人及回执 / Authorizer and carrier confirmation [ ]
请书面确认适用的放货条件。Please confirm the applicable release conditions in writing.$template$,
$tasks$对照合同与银行安排确认运输单证及收货人
核实正本流转或海运单交付要求并登记授权人
将最终放货指令、承运人回执与付款状态关联$tasks$
),
(
'kb-ops-tracking-evidence','用实际节点更新到货预报与签收记录','物流与交付','物流、跟单、客服','全部','集装箱及后续配送',
'https://dcsa.org/standards/track-and-trace',
$body$买家询问“货到哪里”时，先区分所问的是船舶、集装箱还是末端交付。预计到港、实际卸船与买家签收发生在不同地点，证明材料也不同。

按订舱号、提单号和箱号建立对应关系。每个节点保存事件性质、地点、发生时间、时区、来源和查询时间。承运人的预计到港时间改变时，保留原预计值，将最新预测和对提货安排的影响通知客户。多箱订单逐箱登记。

例如，承运人显示一只箱已卸船，但另一只仍在中转。应通知买家哪些货已到港、哪些仍在途，并向目的港代理核实提货条件。配送完成后，从实际交接方取签收证明，核对签收人、地点、件数及异常备注。

交付标准是一条可追溯的事件链，买家得到的预报有数据时间，订单完成有覆盖相应数量的交付证据。$body$,
$template$运输更新 / Shipment update [提单号 / B/L] [箱号 / Container]
最新实际节点 / Latest actual event [地点、当地时间、来源]
下一预计节点 / Next estimated event [地点、时间、时区]  影响数量 / Affected units [ ]
下一次更新 / Next update [ ]  签收证明 / Proof of delivery [如适用 / If available]$template$,
$tasks$核对订单、主单、分单与各箱号的对应关系
标注每条事件的预计或实际性质、当地时间和来源
将签收证明核对到实际货量并登记短少或损伤$tasks$
),
(
'kb-ops-container-fees','从合同免费天数核到还箱账单','物流与交付','物流、财务','全部','海运集装箱',
'https://terms.maersk.com/dnd',
$body$同一只集装箱可能产生船司用箱费和码头堆存费。先确认收费方、起运港或目的港、收费项目，以及合同采用场内场外分开计算还是合并计算。

保存订舱适用条款与当地费率表，记下起算事件、免费天数、自然日或工作日、起止日是否计入、币种及阶梯日价。出口通常关注提空箱、重箱进港和装船，进口关注卸船、提重箱和还空箱。各费项用约定事件确认最后免费日，遇书面展期保留批复。

例如，条款约定超期前三天每箱每日 40 美元、第 4 天起 65 美元。若该箱实际计费 4 天，预计为 185 美元。若账单还含码头堆存，应拆开核对，避免在合并费下重复计收同一收费方的场内、场外费。

取得交接凭证后冻结实际日期，逐项比较账单、预计费及差额理由，免收也保留确认。$body$,
$template$箱费核对 / Container charge reconciliation
箱号、港段、收费方 / Container, port leg and biller [ ]  费项 / Charge type [ ]
最后免费日及条款依据 / Last free day and contract basis [ ]  实际结束节点 / Actual stopping event [ ]
预计、账单与差额 / Estimate, invoice and variance [金额与币种]  说明 / Explanation [ ]$template$,
$tasks$登记每箱每费项的收费方、适用费率表和免费日口径
收集提箱、进港、装船或还箱的实际交接凭证
比较预计与实账并将差额原因或免收证明交财务确认$tasks$
),
(
'kb-ops-payment-method','按付款触发条件选择预付、信用证、托收或赊销','收付与退税','财务、销售主管','全部','全部',
'https://www.trade.gov/report/trade-finance-guide',
$body$谈付款条件时，先明确谁先交付价值、凭什么付款、万一对方不付款会留下多大的敞口。电汇是转账方式，可以用于预付、尾款或赊销回款，单写 T/T 无法说明到账时点。

把生产投入、装运、交单及信用期画在同一时间轴。预付比例决定先收多少款。信用证项下按信用证条件相符交单。跟单托收中，D/P 按付款交单，D/A 按承兑交单后仍有付款风险，银行通常承担代收职责。赊销应事先确定客户限额、账期、逾期处理和可用保障。

例如，定制品难转售时，可就覆盖采购投入的定金与尾款触发条件分开谈。若采用托收，还要确认运输单证与目的地放货安排是否能配合控制交付。

双方约定应具体到币种、金额或比例、触发证据、到期日及银行费用承担方，并把未覆盖的风险交给有额度权限的人审批。$body$,
$template$付款节点 / Payment milestone
方式、币种与金额 / Method, currency and amount [ ]  触发条件 / Payment trigger [ ]
到期日与凭证 / Due date and evidence [ ]  银行费用承担 / Bank charges borne by [ ]
请确认订单 [编号] 按以上节点支付。Please confirm these payment milestones for order [reference].$template$,
$tasks$列出出货与收款各节点的未收金额和可控单证
确认付款方式、费用承担、账期和额度授权
将书面条件分解为可核对的应收计划$tasks$
),
(
'kb-ops-lc-review','收到信用证后逐项复核可交单性','收付与退税','单证、财务、销售','全部','信用证结算订单',
'https://www.trade.gov/letter-credit',
$body$接到信用证通知后，应尽早与通知行核实信用证及其修改的真实性和状态，让单证员、工厂和物流人员判断能否在规定条件下交单。

从已通知的文本提取受益人名称、金额、币种、最迟装运日、到期地点与日期、交单期限、装运限制以及每份单据的出具方、内容和份数。把取得检验证书、运输单据和交付银行所需的时间倒排。如果做不到，请买家申请正式改证，并让银行确认修改已生效。

例如，信用证要求由某机构在装运前出报告，但预约日期已晚于船期。买家的邮件理解不能替代生效修改。若已出现不符点，应按银行程序处理并评估被拒付和费用风险。

完成标准为逐条审证表、已确认的修改记录和一套可在期限内交付的单据清单。$body$,
$template$信用证复核 / L/C review
信用证号与修改号 / Credit and amendment [ ]  条款及单据 / Clause and document [ ]
实际安排与差异 / Proposed arrangement and discrepancy [ ]  改证请求 / Requested amendment [ ]
请安排正式修改并由通知行确认。Please arrange a formal amendment for advice through the bank.$template$,
$tasks$按正式通知文本核对装运、到期与交单条件
向各出单方确认可出具的内容、份数和交付日期
将生效改证或不符点处置记录交财务与单证员复核$tasks$
),
(
'kb-ops-bank-detail-change','收到收款账户变更通知时怎样复核','收付与退税','财务、销售主管','全部','全部',
'https://www.fbi.gov/how-we-can-help-you/common-frauds-and-scams/business-email-compromise',
$body$“今天起更换账户”的邮件应进入独立核验。即使发件地址看似熟悉，邮箱也可能被冒用或控制，尤其是恰好接近付款日且要求加急时。

先暂停涉及新账户的付款或代转通知，保存原始邮件和合同账户记录。使用原合同、已核实供应商档案或既有通讯录里的号码，联系原授权人回拨，核对变更理由、受益人名称、银行所在地及生效日期。让另一位授权人员复核并记录确认方式。

例如，邮件附件给出一个“财务经理新号码”，拨打它无法独立证实这封邮件。若已经按可疑指示汇款，应立即通过已知官方渠道联系经办银行，请求其采取适用的止付、追踪或召回措施，并按企业流程报告。

财务主数据仅在核验及审批完成后更新。记录中使用掩码账号并控制原件可见范围。$body$,
$template$账户变更核验 / Bank detail change verification
交易方与订单 / Counterparty and order [ ]  原留存联系方式 / Previously verified contact [ ]
核验时间及授权人 / Verified at and by [ ]  新账户尾号 / New account ending [ ]
付款暂停至独立核验完成。Payment is on hold pending independent verification.$template$,
$tasks$暂停新账户付款并留存原始请求和原合同资料
使用原有可信联系方式回拨授权人并记录核验结果
取得第二人批准后更新主数据，异常汇款立即联系经办行$tasks$
),
(
'kb-ops-bank-to-invoice','按银行入账到发票逐笔分配收款','收付与退税','财务、跟单','全部','跨境汇款订单',
'https://www.swift.com/payments/what-unique-end-end-transaction-reference-uetr',
$body$客户发来的汇出凭证有助于查款，财务确认收款还需要能核对到本方账户的实际入账。先区分汇出、处理中、已入账和退款，再决定可核销金额。

索取付款人、币种、汇出日、银行参考号以及适用时的 UETR，交经办行追踪。取得本方银行流水后按账户及交易参考去重，记录原币净入账和单列手续费。要求买家给出各发票分摊，跨币核销还要保存约定汇率、日期和承担差额的一方。

例如，买方付款说明写 10,000 美元，本方净入账 9,975 美元。先匹配实际入账并登记 25 美元差额，再用回单和合同判断是手续费还是短款。付款人是关联公司时，取得与债务人的关系及代付说明后再归属。

结案时，每笔流水已核销金额和余额能够还原，每张发票仍欠多少也可独立核对。$body$,
$template$汇款匹配 / Remittance allocation
银行参考号或 UETR / Bank reference or UETR [ ]  本方账户尾号 / Beneficiary account ending [ ]
净入账及币种 / Net credit and currency [ ]  发票与分配金额 / Invoice allocations [ ]
请说明差额 [金额] 的依据。Please clarify the basis for the difference of [amount].$template$,
$tasks$用银行参考号核实本方入账并检查重复登记
取得客户发票分配指示并匹配到账净额
记录手续费、汇差或短款的依据和剩余余额$tasks$
),
(
'kb-ops-cn-export-tax-file','按报关单和发票行建立中国出口退税资料目录','收付与退税','财务、税务、单证','中国出口','适用出口退（免）税的货物',
'https://fgk.chinatax.gov.cn/zcfgk/c100012/c5247423/content.html',
$body$一票出口可能对应多张购货凭证或分批出运。先由税务经办人确认企业类型、交易方式和适用政策，再做资料匹配。国家税务总局公告 2026 年第 5 号明确了出口业务申报及备案单证管理。

把订单、出口合同、出口发票、报关单项号与适用的购进或生产资料相连，核对货名、单位换算、数量和主体。按业务实际整理购销合同、运输单据、委托报关相关资料等，制作按申报顺序排列的备案目录并写清存放方式。收汇或视同收汇材料按适用情形另行核对。

例如，一张进货发票所涉货物分两次出口，应在底稿列出各次对应数量和剩余数量。遇品名差异或短装，附真实差异说明和正式凭证，请税务经办人核对后处理，避免为“对齐”而改写原件。

输出资料索引、待补事项及税务机关办理回执。适用税率、当前申报要求和具体办理期限由经办人依据有效政策及主管税务机关口径确认。$body$,
$template$退税资料索引 / Export tax file index
报关单项号 / Declaration item [ ]  出口发票及购进资料 / Export invoice and purchase records [ ]
数量换算与分配 / Unit conversion and quantity allocated [ ]  收汇或例外依据 / Receipt or applicable evidence [ ]
备案单证位置及经办人 / Supporting file location and preparer [ ]  回执 / Filing acknowledgement [ ]$template$,
$tasks$核定交易适用情形并建立报关项与购销凭证的对应关系
核对购销合同、运输单据、受托报关资料及适用的收汇材料
编制备案目录、列明资料缺口并保存办理回执$tasks$
),
(
'kb-ops-cargo-damage','签收发现货损时保全证据并通知索赔','售后与复购','客服、物流、保险经办','全部','出现货损或短少的货物',
'https://www.maersk.com/support/faqs/2026/04/29/ground-freight-damaged-shipment',
$body$货到现场，外箱破损、短少件数和开箱后的产品损坏要分别记录。第一轮记录的价值在于保住现场状态，不必等到损失金额算清才通知有关方。

让实际收货人在交接凭证上写具体可观察的情况，拍摄整票、外包装四周、标签、箱封及受损处。安全允许时保存原包装和货物，开箱按顺序记录内包装、对应序列号或箱号。若开箱后才发现隐损，保留发现时间、交接凭证和原状照片，尽快通知。

例如，凭证应写“12 箱中 2 箱角部压溃”，并在开箱后单列实损件数。联系承运人和保险人时分别核查各自合同的通知渠道、时限和查勘要求，保持可供查验。必要减损措施也要记录。

交付索赔档案应含运输与商业单据、到货证据、损失明细、已采取措施、通知回执及案件号，后续以补充材料更新金额。$body$,
$template$货损初报 / Preliminary notice of loss
运单及箱号 / Transport reference and packages [ ]  交接时间地点 / Delivery time and place [ ]
现场所见与数量 / Observed condition and count [ ]  照片及签收备注 / Photos and delivery exceptions [ ]
请确认案件号及查勘要求。Please acknowledge this notice and advise your case number and inspection requirements.$template$,
$tasks$取得注明实际异常的交接记录并保存开箱前后照片
核对承运条款与保单，分别通知并取得案件号或回执
按箱号汇总实损、凭证和处置费用并跟进查勘$tasks$
),
(
'kb-ops-warranty-return','把海外保修请求落到维修、补件或退换','售后与复购','售后、技术、物流','全部','可维修或更换部件的商品',
'https://www.trade.gov/how-analyze-product-or-services-export-potential',
$body$面对“请立即补发”的要求，先查保修范围、故障位置和当地可执行的服务方式。返回整机、当地维修或寄一个备件，涉及的时间、费用及通关资料可能完全不同。

用订单、序列号、安装时间和故障现象定位型号，向买家索取照片、错误提示和使用环境。对照合同责任、保修范围和销售地适用要求，交技术人员判断处理方式。涉及安全风险时，按产品安全程序处理并给出停用或隔离指引，避免要求买家自行拆解。

例如，买家现场只有替换能力而没有维修人员，可先核对接口及备件版本，再书面确认寄送对象、运费和旧件去向。确需退运时先取得退货授权，向承运人及两端报关人员核实所需资料和货值说明后安排运输。

结案应有客户确认的处理方案、实际执行证明、费用归属及恢复使用或仍待处理的记录。$body$,
$template$售后授权 / Service authorization [编号 / Case ID]
订单、序列号与症状 / Order, serial number and symptom [ ]
方案及旧件去向 / Remedy and disposition of old part [ ]  费用承担与交期 / Cost owner and timing [ ]
请在处理后确认使用状态。Please confirm the operating status after the remedy is completed.$template$,
$tasks$核对订单、序列号、现象证据及适用保修范围
就维修、补件或退运方案书面确认费用和操作责任
收回维修或补发凭证并取得客户使用状态反馈$tasks$
),
(
'kb-ops-reorder-window','用可用库存和补货周期安排复购沟通','售后与复购','客户经理、跟单','全部','有周期性需求的商品',
'https://www.netsuite.com/portal/resource/articles/inventory-management/reorder-point-rop.shtml',
$body$首单签收以后，复购沟通的合适时间取决于客户还能卖多久，以及下一批货从确认到可销售要多久。仅用上次下单日期推算，容易把季节性备货当成长期需求。

向买家确认近期日均消耗、可用库存、已承诺数量、在途到货日和安全缓冲。估算补货点时，用预期补货周期内的需求加上双方约定的缓冲，再查看可及时到货的在途数量。补货周期应包含打样或确认、生产、运输及当地收货准备。

例如，日均销售 20 件，确认到可售约 30 天，缓冲 100 件，则本次讨论的参考补货点为 700 件。若现货只有 650 件，应再问清促销、在途货及未结投诉，之后再谈批量和交期。

输出顾客确认的预测区间、最迟确认窗口和下一次联系日。预测、询价与正式采购单分别记录，避免把意向计入已接订单。$body$,
$template$补货复核 / Replenishment review
SKU 与可用库存 / SKU and available units [ ]  日均消耗 / Daily demand [ ]
补货周期与缓冲 / Lead time and safety stock [ ]  已确认在途 / Confirmed inbound [数量与到货日]
为覆盖 [期间]，请确认预计需求和最迟下单日。Please confirm expected demand for [period] and your latest order date.$template$,
$tasks$向客户取得可用库存、近期消耗及已确认在途数据
核对销售季节性、完整补货周期和约定缓冲
记录客户确认的需求区间、联系日期及采购单状态$tasks$
)
) AS articles(id, title, stage, role_name, market, sku, source_url, body, template, checklist);
