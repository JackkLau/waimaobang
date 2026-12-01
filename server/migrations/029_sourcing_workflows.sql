INSERT INTO team_articles
    (id,revision,title,stage,role_name,market,sku,source_url,source_checked_on,body,template,checklist,status,editor,reviewer)
SELECT id,1,title,stage,role_name,market,sku,source_url,DATE '2026-11-28',body,template,checklist,'published','系统内置',''
FROM (VALUES
('kb-sourcing-show-next-step','展会后买家说“稍后再谈”，怎样约定下一步','询盘与跟进','业务员、销售主管','通用','零售消费品',
 'https://www.trade.gov/feature-article/tips-trade-show-success-part-iii',
 $body$展位上递过名片的买家可能正在补今年的库存，也可能在准备明年的选品会。先找出对方当时点名的产品和待解决的问题。美国商务部的展后跟进指南建议依据现场谈话和买家所处的采购阶段安排联系。

虚构案例：买手看了两款棉质收纳袋，提到下周三有内部选品会，届时只比较有拉链的那款。周一发一张带款号、尺寸、装箱数的规格页，请对方确认需要样品还是价格区间；在跟进记录里把动作写成“等买手确定样品颜色”，记下双方约定的回复日。

若买手改口说本季预算已经用完，询问下次选品月份及是否希望届时联系，再据实调整提醒。买家明确拒绝后登记拒联。把最初询盘、承诺交付的资料、对方回复和下一位跟进责任人关联起来，换同事接手时也能继续对话。$body$,
 $tpl$主题 / Subject: Follow-up on [item] for your [range review / project]
您在 [展会] 关心的是 [用途或规格]。随附 [文件及版本]。
At [event], you mentioned [specific requirement]. I have attached [document/version] for your review.
Would [a sample / a price range] help your team decide on [decision] by [date]?
约定动作、责任人及下次联系日 / Agreed action, owner and next contact date [ ]$tpl$,
 $list$核对现场谈话中买家点名的商品和决策节点
发送约定资料并确认下一步需要谁提供什么
按买家回复更新提醒日期或登记停止联系$list$),
('kb-sourcing-test-report-check','供应商发来检测报告，怎样核验机构、报告和商品型号','询盘与跟进','采购、质检、业务员','中国采购','陶瓷及其他普通消费品',
 'https://www.cnas.org.cn/zxfwpt/bszx/art/2026/art_5f9bbd380d5544bd85d8d31ed8855443.html',
 $body$收到印有 CNAS 标识的报告后，分别核对三件事：出报告的机构、文件本身，以及受测样品与本次订货的关系。CNAS 说明，可用标识中的注册号查机构是否获认可，报告真伪则联系出具实验室确认。

虚构案例：采购方为德化陶瓷杯新款 C-21 询价，供应商提供的报告写的是旧款 C-12。按注册号查实验室，按报告出具时的认可范围逐项核对检测地点、方法和项目，记录报告标注的非认可项目，再从独立找到的实验室业务渠道询证报告编号、日期和页数。采购方记录这一核验的回复日期和经办人。

向工厂索取送检样品图、材质和装饰工艺版本，列出旧款与订货款差别。让质量负责人判断现有报告覆盖哪些项目，哪些变化要补证或重新送样。收到实验室的真实性确认后，仍要将型号适配和目的市场要求的判断单独签核，再向买方答复。$body$,
 $tpl$采购款号、用途、目标市场 / Ordered model, use and market [ ]
样品型号、材料及工艺版本 / Tested model, material and finish [ ]
实验室、注册号及检测项目 / Laboratory, accreditation number and test scope [ ]
报告编号、日期及实验室回复 / Report ID, date and laboratory confirmation [ ]
型号差异、补证项目及负责人 / Differences, additional evidence and reviewer [ ]
Please confirm which model and finish the enclosed report covers and provide the corresponding sample photos.$tpl$,
 $list$从认可机构信息和实验室公开入口核对机构及报告
比对报告样品和拟采购型号的材质、结构与装饰工艺
记录覆盖项和补证安排并由质量负责人确认$list$),
('kb-sourcing-late-acceptance','报价过期才收到买方接受：如何留存时间线并回复','签约与接单','业务员、销售主管、法务','适用 CISG 的国际货物买卖','通用',
 'https://uncitral.un.org/sites/default/files/media-documents/uncitral/en/v1056997-cisg-e-book.pdf',
 $body$先核对报价是否构成要约、适用法、有效截止时间及时区，并确认来件是否按原条件接受。以下讨论当事人适用《联合国国际货物销售合同公约》（CISG）、且没有另行约定改变相关规则的情形。带有价格、数量等重大变更的回复需另行审查。

虚构案例：报价写明周五 17:00 香港时间有效，买方周一才发来完全同意原条件的回复。保存报价、发件及到达记录。依第 21 条第 1 款，要约人若愿意接受迟到回复，可毫不迟延地口头告知买方或发出相应通知。实际操作宜保存书面记录，并先落实有权限的经办人。

另一个情形是书面接受迟到，但文件显示按通常传递本应准时到达。第 21 条第 2 款对此另有规则：除非要约人毫不迟延地口头告知对方其认为要约已失效，或发出相应通知，该接受仍有效。及时请授权人核对事实并决定答复；若接受已经生效，原合同的价格变更须由双方同意。只有确认原要约已失效时，才使用下方失效通知并另行报价。$body$,
 $tpl$原报价及到期时间（含时区）/ Offer and expiry with time zone [ ]
买方发送、卖方收到及证据 / Dispatch, receipt and evidence [ ]
适用依据、双方约定与审批人 / Applicable terms and authorised reviewer [ ]
对外回复选用一项并删去其余选项 / Choose one approved response:
We confirm that we accept your late acceptance of offer [reference] on its original terms.
We consider offer [reference] to have lapsed. Any revised proposal will be sent separately.
回复时间及送达记录 / Reply time and delivery record [ ]$tpl$,
 $list$核实要约条款、适用依据和带时区的发送到达记录
确认是否涉及通常应按期到达的书面接受及是否有变更
由授权人及时选择适用回复，已成立合同的改价取得双方同意$list$),
('kb-sourcing-interruption-notice','供应商停工后，怎样核对合同并通知买家','签约与接单','跟单、采购、合同负责人','采用相应 ICC 示范条款的合同','通用',
 'https://iccwbo.org/wp-content/uploads/sites/3/2020/03/icc-forcemajeure-hardship-clauses-march2020.pdf',
 $body$收到上游停工消息，先确认影响的是哪份订单、哪道工序和哪些数量。核对客户合同中的通知对象、方式、时间和证明材料，再由授权人判断条款是否适用。ICC 2020 年不可抗力示范条款长版有关于第三方不履约、及时通知及采取合理措施减轻影响的规定，实际交易以纳入合同的版本及适用法为准。

虚构案例：两批各 500 件马克杯，第一批已烧成，第二批要用的窑炉所在园区暂停供电。分别核实预计恢复日、实际在制品、替代窑炉和改用其他工厂的许可要求。及时告知买家第一批可交数量、第二批可能受影响的节点、已尝试的替代方案和下次更新时间。

普通交期异常也应持续更新。援引受托第三方不履约时，应核实其受托履行的合同部分，分别审查双方能否合理控制障碍、在订约时预见障碍及避免或克服影响，并核对列举事件的推定范围。按该长版应毫不迟延发出事件通知，通知迟延时，救济从通知到达对方才起算。保留首次通知送达、减损费用、买方指示及障碍结束后的恢复通知。$body$,
 $tpl$订单、合同条款及通知对象 / Order, clause and notice recipient [ ]
事件、时间、证据 / Event, start time and evidence [ ]
已完成及受影响数量 / Completed and affected quantities [ ]
替代履约方案、成本及批准 / Alternatives, costs and approval [ ]
We expect [affected milestone] to be impacted by [event]. We can deliver [available quantity] on [date]. Our next update is due on [date/time].
送达、恢复通知及负责人 / Delivery evidence, resumption notice and owner [ ]$tpl$,
 $list$分批核对供应中断证据、实际受影响工序和数量
检查合同通知要求并记录可行的替代履约措施
保存通知送达凭据，跟进买方决定及恢复交付日期$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
