-- Operational guidance linked to specific institutions, policy versions and jurisdictions.
INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-27',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-settle-buyer-limit', '下一批能否赊销？按买方未收余额复核信保额度', '备货与验货', '销售、跟单、财务', '中国出口', '通用',
 'https://xm.sinosure.com.cn/khfw/wytb/cjwtdy/tbsx/165631.shtml',
 $body$给老客户分批赊销时，出库前把同一买方的已发未收款和本批拟发金额放到一张表里。中国信保厦门分公司投保答疑说明，买方信用限额按累计未收汇的最高余额测算。应查买方主体、付款方式、核批条件及有效状态，再按本企业的保单计算。

假设获批的循环限额为 80,000 美元，按本保单应计入的未收余额为 52,000 美元，新一批拟赊销 36,000 美元。货款尚未到账时发出，预计峰值为 88,000 美元，高出限额 8,000 美元。这个数表示额度缺口，实际赔付还取决于承保条件和理赔核定。

若销售称“买方已经汇款”，取得财务到账确认，并核实保单对额度恢复的条件和时间，再重算本批可用余额。若仍有缺口，可向保险人申请增额，或与买方书面商定改变发运金额、付款安排及对应日期。

把核批通知和资金流水关联到订单。买方改用另一关联公司下单、账期改变或限额被撤销时，重新核定本批条件。$body$,
 $tpl$买方全称与保单号 / Legal buyer and policy no. [ ]
付款方式与账期 / Payment method and tenor [ ]
核批限额与币种 / Approved limit and currency [ ]
未收金额、本批金额、峰值 / Open balance, planned shipment and peak [ ]
请核实可用额度 / Please confirm the limit available for shipment [ ] on [ ].$tpl$,
 $list$核对核批通知中的买方、账期、生效条件和币种
逐票勾对已发未收款及银行实际到账凭证
算出本批发运后的峰值并标注额度缺口
在出库前留存增额决定或变更后的交付安排$list$),
('kb-settle-insurance-notice', '逾期报损后又收到部分货款，如何更新索赔档案', '收付与退税', '财务、销售', '中国（深圳A款）', '通用',
 'https://sx.sinosure.com.cn/images/gywm/gsjj/xxpl/bxcpjbxx/2026/03/30/1488210527525208064.pdf',
 $body$本例适用中国信保《短期出口信用保险综合保险（4.0版）（深圳A款）》第八至十条和第十七、十八条。先把发票到期日、保险条款约定的风险事件，以及知道或应当知道该事件的日期分别记录。不同保单请重新核对条文和批单。

该条款规定，拖欠风险须自知道或应当知道风险发生之日起 30 天内提交《可能损失通知书》，其他约定风险为 10 个工作日内。提交报损后要求赔偿的，除事先经保险人书面同意外，应在提交报损之日起 4 个月内提交索赔申请及所需单证。把两次提交和各自回执分开留档。

例如报损余额为 18,000 美元，买方在保险赔付前又付 3,000 美元。假设这笔发票是该买方最早到期的保单内应收，全额按序冲抵后，该票剩余 15,000 美元。依本款，在报损后收到付款或追回款项，应于收到款项之日起 10 个工作日内书面通知保险人，同时指明流水日期、币种与对应发票。

多张发票并存时，按第十八条，风险发生后至赔付前收到的买方付款，除保险人书面同意外，按到期先后冲抵保险项下应收款。若汇款附言另有指定，采用不同分配方式前须获保险人书面同意。赔付后收回款项时改按第十七条分配，在收到后 10 个工作日内退还保险人应得部分。$body$,
 $tpl$保单版本与买方 / Policy wording and buyer [ ]
风险类型及知悉日 / Risk event and date known [ ]
报损提交日与回执 / Loss notice date and receipt [ ]
新到账、归属与余款 / Recovery, invoice allocation and remaining balance [ ]
We received [amount] on [date] against invoice [ ]. Please acknowledge this update.$tpl$,
 $list$按本企业保单逐项核定风险触发日和报损期限
提交可能损失通知书并保存送达回执
单独登记正式索赔期限及待提交凭证
按保单期限书面通知保险人每笔到账并保存送达凭证、更新余额$list$),
('kb-settle-factoring-dispute', '出口双保理遇到质量扣款，怎样核对应收账款', '收付与退税', '财务、销售、跟单', '通用', '通用',
 'https://www.boc.cn/cbservice/cb3/cb35/200807/t20080703_890.html',
 $body$采用中国银行介绍的出口双保理时，出口商将应收账款转让给出口保理商，再由其转让给进口保理商。先记录核准买方、信用额度、适用账期、转让通知和融资合同。银行介绍的信用风险保障有核准额度和无贸易纠纷等条件，实际覆盖范围应查本笔协议。

假设已转让发票为 24,000 欧元，买方以质量问题提出 3,000 欧元扣款。记录争议金额、批次、异议日期和买方来函，其余 21,000 欧元单列为买方尚未提出异议的部分。请保理商书面确认两部分的处理方式、追索安排和所需证据。

已收到银行融资款的订单要分别登记融资本金、买方实际付款和银行结清通知。买方打算直接汇给出口商时，按已生效转让通知向保理商核对收款路径，防止一笔应收出现两套收款指示。

交付签收、验货、往来和允许折让的审批单应关联到原发票。等买方与保理商确认争议处理结果后，再凭协议和结算通知更新剩余债权。$body$,
 $tpl$买方与保理合同号 / Buyer and factoring agreement [ ]
发票、转让日与账期 / Invoice, assignment date and tenor [ ]
已提异议与其余金额 / Disputed and other open amounts [ ]
融资余额与收款指示 / Advance balance and payment instructions [ ]
Please confirm the treatment of the disputed [amount] and the documents required for invoice [ ].$tpl$,
 $list$核实保理合同、额度批复和转让通知的适用范围
将异议金额和其余款项分列并附买方证据
向保理商确认追索条件和客户收款路径
依据争议处理结论核销融资与买方实际付款$list$),
('kb-settle-forfaiting-net', '远期银行付款承诺做福费廷，按净到款比较报价', '报价与谈判', '财务、销售', '通用', '通用',
 'https://www.boc.cn/cbservice/cb3/cb35/200806/t20080627_887.html',
 $body$远期出口收款已有可转让的银行承兑或延期付款承诺，企业希望把到期债权提前变现时，可向银行询问福费廷买断。中国银行的产品说明列有适用债权和办理材料。询价时提交承诺行、承诺文件、面额、到期日和转让条件，请银行确认标的合格。

试算一笔 120,000 美元、距到期 90 天的债权。假设银行报价为按实际天数除以 360 的年化 4% 单利，另收固定费用 180 美元，则贴现息为 120,000 × 4% × 90 ÷ 360 = 1,200 美元，预计净到款为 118,620 美元。这里的费率、费用和天数都是算例假设。

向两家银行比价时，统一预计起息日、到期日、币种与债权金额，注明报价有效期和费用承担方。若起息日随文件审核推迟，或另有汇款费，应让银行按实际条件更新净额。

仅取得买方订单或未经银行确认的付款预期时，请银行先说明仍缺哪些合格凭证。签署后归档转让文件、贴现清单及入账流水，用实际到款回填测算差异。$body$,
 $tpl$承诺行及付款凭证 / Obligor bank and undertaking reference [ ]
面额、起息日与到期日 / Face value, value date and maturity [ ]
利率、日数基础、费用 / Discount rate, day-count basis and fees [ ]
预计净到款与报价有效期 / Indicative net proceeds and quote expiry [ ]
Please quote the net proceeds for [amount] maturing on [date], including all applicable fees.$tpl$,
 $list$请拟买入银行确认债权凭证、转让条件和币种
统一起息日和日数基础后逐项核算贴现息
将每项费用及预计净到款纳入报价比较
归档买断文件并以银行流水复核实际入账$list$),
('kb-settle-standby-window', '备用信用证的索款窗口是否覆盖最后付款日', '签约与接单', '财务、销售、单证', '通用', '通用',
 'https://academy.iccwbo.org/trade-finance/article/a-comprehensive-guide-to-standby-letters-of-credit/',
 $body$买方以备用信用证（SBLC）为赊销货款提供保障时，受益人先通过银行核实来证，并将基础合同付款日期与备用证提示条件逐项对照。ICC Academy 的实务说明指出，备用证的履行取决于符合其条款的提示。核对证面援引的规则，如 ISP98 或 UCP 600，以及开证行、金额和到期地点。

例如货款 8 月 28 日到期，备用证 8 月 30 日到期，却要求受益人声明“已催款满五个日历日仍未收到款项”。若到期未付才于 8 月 28 日催款，则到 8 月 30 日尚无法如实签署该声明。签约前应商请延后到期日或修改声明条件，取得生效修改后重新演算。

将每项所需文件拆成签署人、准确措辞、提交形式和送达地点。分别向通知行或交单银行核实营业日与接收时间、纸件递送耗时或约定的电子提交渠道，并预留备件时间。

发生未付款时，按实际事实和证面条件准备提示，记录开证行或指定接收方的收件时间。遇到合同延期，重新检查备用证是否同步展期。$body$,
 $tpl$备用证号、规则、开证行 / Standby no., applicable rules and issuer [ ]
基础付款日及催款等待期 / Payment due date and demand waiting period [ ]
最早可如实声明日 / Earliest date the statement can truthfully be signed [ ]
提示地点、方式与到期时间 / Place, method and expiry for presentation [ ]
Please amend standby [ ] to allow a complying presentation after the payment due date of [ ].$tpl$,
 $list$通过银行核验备用证及生效修改并登记适用规则
把最后付款日与最早可满足声明的日期并排列出
确认提示地点、接收时间、提交方式和签署人
将修订结果与合同延期日历同时归档$list$),
('kb-settle-collection-amend', '托收单已到代收行，买方要求从 D/P 改成 D/A', '单证与报关', '单证、财务、销售', '通用', '通用',
 'https://library.iccwbo.org/content/tfb/RULES/tfb-urc522-rules.htm?AGENT=ICC_EST',
 $body$一票货物按即期付款交单（D/P）办理，买方因资金安排提出改为承兑交单（D/A）。先查看托收指示是否明确援引 URC 522，并向托收行确认原始单据是否仍在代收行、有没有放单、买方是否已付款。下述规则适用于援引 URC 522 的托收。

例如发票为 28,000 美元，买方拟按承兑后 45 天付款。D/A 下若按指示凭承兑放单，买方就可能在货款实际到账之前取得单据。买方承兑本身不产生银行付款保证。先就新增赊销风险、现有信保或其他保障、货物保管成本取得内部审批。

URC 522 第 4 条规定了银行接收指示的来源，第 7 条涉及付款或承兑交单的明确指示。本案中的出口商是托收委托人，由其通过原托收行提交经授权的修改，请该行传递并核实代收行的执行状态。把汇票期限起算点、交单条件和费用逐项写清。

收到银行回执后登记承兑日、计算到期日并安排催收。若查询时单据已释放，先取得放单时间、依据与收件凭证，再与托收行处理异常。$body$,
 $tpl$托收编号与原交单条件 / Collection reference and original release terms [ ]
单据当前状态 / Current status of documents [ ]
拟变更的条件及期限起点 / Proposed release terms and tenor basis [ ]
授权人及银行回执 / Approver and bank acknowledgement [ ]
Please confirm whether the documents under collection [ ] remain held pending our instructions.$tpl$,
 $list$向原托收行确认正本所在及是否已经放单
审批付款交单改承兑交单引入的买方信用风险
经原托收行传递明确修改并取回办理回执
核对承兑日、到期日并排入收款跟进清单$list$),
('kb-settle-fr-agent', '法国货物销售代理签约前，谁签订单、谁收佣金', '签约与接单', '销售、管理', '法国', '通用',
 'https://entreprendre.service-public.gouv.fr/vosdroits/F37410',
 $body$拟聘法国本地人员持续代表出口商洽谈货物销售时，先画出订单与资金路径。法国政府企业服务页说明，商业代理独立地、持续地代表委托人谈判，并可在获授权时代表其签约。请法国专业顾问结合实际履行方式和适用法复核关系及合同。

逐项约定地区、客户范围、已有客户、直销订单的佣金归属、签约及折扣权限。让双方各举一单说明买方与谁签约、谁开票和承担欠款风险。若当地伙伴实际以自己名义买货再转售，应把这一流程交给顾问一并判断。

例示合同把一笔可归属销售的未税计佣额定为 16,000 欧元，约定佣金率 4%，初算为 640 欧元。退货、折让和撤销订单需按协议及适用规则复核佣金取得、扣减和支付时点，保留每笔的计算依据。

终止合作前，核对未完成订单、未清佣金、通知和可能产生的终止补偿。法国制度设有条件和例外，签约时可以约定资料交接方式，并为终止前后的归属争议保留书面证据。$body$,
 $tpl$委托人与代理 / Principal and agent [ ]
地区、指定客户和已有客户 / Territory, named accounts and existing accounts [ ]
签约和折扣权限 / Authority to conclude contracts and grant discounts [ ]
订单来源、计佣额与费率 / Order origin, commission base and rate [ ]
For buyer [ ], please confirm who signs the order and how commission on direct sales is calculated.$tpl$,
 $list$用一笔拟议订单核对实际签约、开票与资金路径
列明客户范围、价格权限和直销佣金归属
按约定计佣基数核算样单并登记退货处理依据
请当地顾问审阅终止通知、佣金和补偿条款$list$),
('kb-settle-icc-mediation', '跨境质量争议准备 ICC 调解，怎样整理事实和方案', '售后与复购', '销售、跟单、管理', '通用', '通用',
 'https://iccwbo.org/dispute-resolution/dispute-resolution-services/adr/mediation/mediation-rules/',
 $body$买卖双方认可交付数量，却对质量扣款及复检方式有分歧时，可查合同是否已有 ICC 调解约定。有事先协议和没有事先协议的申请路径，分别见《ICC 调解规则》第 2、3 条。没有事先协议时，一方可以提出请求，由中心协助征询各方参加意愿。

申请资料可从双方名称与联系方式、争议简述、可估算金额、相关约定、语言和时间建议开始。整理双方认可与仍在争议的事实，注明哪些证据待取得。另查合同通知期限、诉讼时效或仲裁时限，请专业顾问确认需采取的保权措施。

例如已签收 600 件，买方称其中 80 件不合格。附订单规格、80 件的批次照片、签收及抽样记录，为补发、联合复检或折价各写出成本、完成日期与可接受条件。另列其余 520 件的付款立场，请买方书面核实。

调解员协助当事方沟通。达成协议时，把替换数量、运输费承担、付款日期、结案条件和授权签署人写入和解文本，再把承诺分派给负责团队追踪。$body$,
 $tpl$合同与调解条款 / Contract and mediation clause [ ]
双方联系人及授权 / Party contacts and authority [ ]
争议数量、金额与证据 / Disputed quantity, value and evidence [ ]
可协商方案与执行日期 / Settlement options and implementation dates [ ]
We propose mediation regarding [issue] under contract [ ]. Please confirm your contact and preferred language.$tpl$,
 $list$核实合同调解约定、通知要求及独立进行的保权期限
制作双方无争议事实、争议事实与证据清单
为复检、补发或折让准备金额和可执行日期
核实签署权限并将达成的和解义务逐项跟进$list$),
('kb-settle-uk-vat-credit', '英国本地已开 VAT 发票的退货，如何出具贷项通知', '售后与复购', '财务、销售', '英国', '通用',
 'https://www.gov.uk/guidance/vat-guide-notice-700',
 $body$英国 VAT 注册供应商已对一笔英国境内销售开具 VAT 发票，后来与客户达成真实退货或降价协议，可对照英国税务海关总署《VAT guide (VAT Notice 700)》第 18.2 节检查贷项通知。仅因买方欠款需要核销时，须另查坏账减免条件。先核实实际开票主体和该笔交易的税务处理。

例如原货物按 20% 征税，双方同意退回 10 件，每件未税价 12 英镑。应冲减未税金额为 120 英镑，VAT 为 24 英镑，合计 144 英镑。税率以原交易为依据，部分退货应能追溯到原发票行。

贷项通知记录自身编号、日期、供应商名称地址及 VAT 注册号、客户名称地址，并指向原发票编号及日期。按每种货物说明分别列数量和贷项金额，注明未税贷项、适用税率和以英镑表达的 VAT 贷项。

若按本例实际向客户退款并调减 VAT，按第 18.2.3 节在支付退款后 14 日内出具贷项通知。按第 18.2.6 节，本例降价通常在退款支付所在会计期间作 VAT 调整。将原发票、退货协议、付款日、通知和申报期关联起来。双方约定抵下期款时，记录抵账凭证并请财务确认该安排的生效日及处理期间。$body$,
 $tpl$贷项编号及日期 / Credit note number and date [ ]
供应商、地址及 VAT 号 / Supplier, address and VAT registration no. [ ]
客户名称与地址 / Customer name and address [ ]
原发票、商品与数量 / Original invoice and date, item and quantity credited [ ]
未税金额、税率、VAT（英镑）/ Net credit, VAT rate and VAT credited in GBP [ ]
退款日或抵账依据、调整期间 / Refund date or offset evidence and VAT period [ ]
Credit of [amount] against invoice [ ] relates to the agreed return of [quantity/item].$tpl$,
 $list$核对开票主体、原发票税率和双方确认的真实退货或折让
分行计算未税贷项、VAT 及合计并复查数量
填写通知编号、双方资料及原发票可追溯信息
按实际退款日复核出具期限与调整期间，归档通知和付款或抵账凭证$list$),
('kb-settle-eu-late-instalment', '欧盟企业分期欠款，按已逾期本金拆开催收', '收付与退税', '财务、销售', '欧盟', '通用',
 'https://europa.eu/youreurope/business/finance-and-tax/making-receiving-payments/late-payment/index_en.htm',
 $body$欧盟企业间供货合同约定分期付款时，先判断合同适用法、相关成员国转化规则及供应商是否已履约。欧盟《商业交易迟延付款指令》2011/7/EU 第 5 条规定，约定分期时，逾期利息和补偿按已逾期的金额计算。欧洲委员会 Your Europe 的迟延付款专题提供各国法定利率等查询入口。

例示一张 15,000 欧元发票分三期，每期 5,000 欧元。第一期结清，第二期到期仅收 2,000 欧元，第三期尚未到期。若已收款的归属无争议，本次催收的到期本金为 3,000 欧元。附逐期到账记录，并明确第三期仍按原日期支付。

有约定到期日时，利息一般自其翌日起计算。计算前核对适用约定或法定利率、期间、后续部分还款及相关国家规则。日期跨越利率调整期时分段记账。另列追偿费用的法律依据和发票归属，避免把同一笔费用按每期重复累计。

写给买方的对账信分列未到期、到期和已收部分，并写明使用的到账日期与币种。如买方对款项分配有异议，请其提供汇款附言，再由财务修订分期台账。本例适用于符合条件的商业交易。$body$,
 $tpl$合同适用法与发票 / Governing law and invoice [ ]
期次、到期日、应付与实收 / Instalment, due date, amount due and received [ ]
已逾期本金与起算日 / Overdue principal and interest start date [ ]
适用利率及期间 / Applicable interest rate and period [ ]
Our records show [amount] outstanding on instalment [ ] due on [ ]. Please confirm the payment allocation.$tpl$,
 $list$核对适用法、合同分期表及每笔付款归属
将余额区分为已逾期本金和未到期分期
按适用利率与期间复核利息及费用依据
向买方发送逐期对账单并记录回复和补款日期$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
