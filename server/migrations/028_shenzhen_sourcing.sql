INSERT INTO domestic_suppliers
    (id, region, locality, kind, name, products, contact_url, source_url, checked_on, inquiry_note)
VALUES
    ('shenzhen-fullink', '深圳', '宝安区新安街道', '企业', '深圳市显盈科技股份有限公司',
     '数字信号拓展坞、信号转换器及信号转换线',
     'https://cn.fullink.com/contact/', 'https://cn.fullink.com/about/', DATE '2026-11-28',
     '请按主机型号 [ ]、系统版本 [ ]、外接显示器数量及目标分辨率/刷新率 [ ] 推荐具体料号。请分列样品与 [数量] 件报价、配套线材、兼容性测试条件和可供货日期。'),
    ('shenzhen-aoni', '深圳', '宝安区新安街道（总部）', '企业', '深圳奥尼电子股份有限公司',
     '电脑及电视外置摄像头、办公视听终端 ODM',
     'https://www.anc.cn/contact.html', 'https://www.anc.cn/odm.html', DATE '2026-11-28',
     '请通过官网摄像头 OEM/ODM 业务入口询问桌面会议型号。给出桌面到发言人距离 [ ]、视野范围 [ ]、目标系统 [ ] 和数量 [ ]，要求回复对焦方式、收音条件、样机配置及该型号的制造和交付地点。'),
    ('shenzhen-fenda', '深圳', '宝安区石岩街道（总部）', '企业', '深圳市奋达科技股份有限公司',
     '电声音频产品、智能音箱及家用美发电器',
     'https://www.fenda.com/contactus', 'https://www.fenda.com/about', DATE '2026-11-28',
     '以桌面音箱为例，向官网 OEM/ODM 业务提出摆放尺寸 [ ]、有线输入接口 [ ]、左右声道配置 [ ]、包装语言 [ ] 和首批量 [ ]，请按候选型号分别列出样机版本、定制范围、开发费用和补单交期。'),
    ('shenzhen-rapoo', '深圳', '南山区（商务联系地址）', '企业', '深圳雷柏科技股份有限公司',
     '办公键盘、鼠标及电脑外设',
     'https://www.rapoo.cn/contact', 'https://www.rapoo.cn/about', DATE '2026-11-28',
     '通过商务合作入口咨询项目采购。请对 [数量] 套办公键鼠，按键位布局 [ ]、字符语言 [ ]、目标系统 [ ] 和连接方式 [ ] 提供现有型号、接收器配置、成套包装及保修执行地区，并区分样品与批量价格。'),
    ('shenzhen-yuto', '深圳', '宝安区石岩街道', '企业', '深圳市裕同包装科技股份有限公司',
     '零售彩盒、纸箱、包装盒、标签及包装装潢印刷品',
     'https://webcn.szyuto.com/contact', 'https://cn.szyuto.com/newsdetail/9968', DATE '2026-11-28',
     '在产品咨询表填写成品外尺寸 [ ]、内装商品重量与方向 [ ]、纸材/表面效果 [ ] 及数量 [ ]。请分列结构白样、印刷签样和大货单价，说明刀模费、颜色确认方法和装箱运输前的成品检验条件。'),
    ('shenzhen-lianchuang', '深圳', '龙岗区南湾街道', '企业', '深圳市联创科技集团有限公司',
     '家用电风扇、循环扇及冷风扇',
     'https://www.szlianc.com/contact', 'https://www.lian-home.com/about.html', DATE '2026-11-28',
     '面向集团出口业务确认实际签约及生产主体。对 [市场] 桌面风扇提供尺寸限制 [ ]、供电规格 [ ]、噪声验收距离/档位 [ ] 与试单量 [ ]，请列出候选型号、样机测试条件、包装尺寸与交期。'),
    ('shenzhen-gifts-fair', '深圳', '宝安区（深圳国际会展中心展馆）', '市场平台', '中国（深圳）国际礼品及家居用品展览会（励展华博）',
     '礼品、家居用品、文具、小家电等展商名录和买家服务',
     'https://oct.rxhuabo.com.cn/list.html', 'https://oct.rxhuabo.com.cn/about.html', DATE '2026-11-28',
     '通过当届展商名录按 [品类] 和 [规格] 联系商户，确认其实际生产地、签约主体和是否接受本次采购量。符合主办方大买家条件时，可另申请采购配对。展馆所在地仅为对接地点。');

INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-28',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-sourcing-sz-dock-rfq', '买家询问“双屏 4K”时怎样向深圳拓展坞厂商问清型号', '询盘与跟进',
 '采购、销售工程师、产品经理', '深圳采购及目标销售市场', '通过 DisplayPort Alt Mode 输出视频的 USB-C 拓展坞',
 'https://www.displayport.org/faq/',
 $body$买家经常只给一张接口照片和一句“双屏 4K”。先问清主机能否从该端口输出视频、两台屏要独立扩展还是镜像，以及各屏需要的分辨率和刷新率，再请供应商选具体料号。VESA 的 DisplayPort 问答说明了经 USB-C 使用 DisplayPort 的条件及识别方式。

收集主机具体型号、操作系统、主机说明书中端口支持的模式、显示器输入端口和线材型号。请供应商回复一张测试组合表，标清测试主机、坞站型号、线材、同时接入的设备与实测结果。没有测试过的主机组合单独标记并约定补测。

假设深圳供应商提供的样图展示两块屏都亮，买方需要一边开演示、一边看备注。要求用指定主机同时显示不同内容，并记录两屏各自的刷新率。若只有单屏达到了目标，把双屏实测值和替代报价交买家选择。

完成条件是双方签认同一张配置表和对应的样机编号。报价单引用该版本，新系统、线材或端口组合另行核对。$body$,
 $tpl$主机型号、系统及端口模式 / Host, OS and port mode [ ]
拓展坞与线材型号 / Dock and cable models [ ]
屏幕数量及各屏目标 / Number of displays and target resolution/refresh per display [ ]
独立扩展或镜像 / Extended or mirrored desktops [ ]
请按此组合实测并注明样机编号。Please test this configuration and identify the sample revision [ ].$tpl$,
 $list$取得主机端口依据、屏幕输入及线材型号
向供应商核实双屏显示方式与各屏实测数据
将双方认可的组合表版本关联样机及正式报价$list$),

('kb-sourcing-sz-component-change', '把深圳电子代工的关键物料替换写进采购合同', '签约与接单',
 '采购、质量工程师、跟单', '深圳采购', '定制电脑外设及桌面消费电子',
 'https://www.ti.com/en-us/quality-reliability/quality/product-change-notification',
 $body$采购合同写“功能相同可替代”时，样机和大货可能在客户最关心的指标上产生差异。先确定需事前批准的关键料号、可按清单使用的替代料，以及仅需通知的变更，由有权限的客户或采购代表签认。

按成品型号保存已签样版本、关键物料清单（BOM）及认可制造地点。约定供方提出变更时提交受影响型号、原/新料号或地点、变更原因、预期影响、验证方案、样品可用日、拟切换批次及旧料分界。德州仪器的元件变更通知可作为字段参考，具体批准人、期限和处置由买卖双方写入订单。

假设一批会议摄像头拟换用另一款麦克风，样机仍能开机出图，却可能改变拾音表现。请按原样机的距离和环境比较两版录音，保留测试文件。只获准试装的批次与获准量产的批次分开登记；通知已送达和客户批准量产分别留痕。

结案后，把书面决定交采购、工厂与验货员，留出可追溯到成品箱号的首个切换批次。未批准的变更按合同约定暂缓相应批次。$body$,
 $tpl$变更申请 / Change request [编号 / ID]
成品与样机版本 / Product and approved sample [ ]  原/新料号或场地 / Old and proposed part or site [ ]
原因、影响及验证结果 / Reason, impact and verification results [ ]
试装批次、拟量产首批 / Pilot lot and proposed first production lot [ ]
授权决定与生效批次 / Authorized decision and effective lot [ ]$tpl$,
 $list$签认关键物料清单、样机版本及变更审批人
取得供方变更说明和实测对比，区分试装与量产授权
将获批切换批次通知仓库及质检并关联成品箱号$list$),

('kb-sourcing-sz-split-acceptance', '将深圳工厂的分批交货拆成可核对的验收和结算节点', '签约与接单',
 '采购、质检、财务', '深圳境内采购', '分批交付的外设、礼盒及家居商品',
 'https://ipc.court.gov.cn/zh-cn/news/view-371.html',
 $body$海外客户希望先收到新品发布用货时，国内采购合同需要明确首批交给谁、剩余批次怎么验、每笔付款由什么证据触发。适用中国法的买卖合同可参照《民法典》第五百九十六条列出的质量、履行、检验及结算事项设计条款。

把订单各行拆成批次附件，逐批写交付数量、仓址、收货联系人、最晚到仓日、适用签样和检验方法。标清到仓清点、技术验收和财务结算分别由谁签字。约定短交、待检、返修与补交时怎样通知、留证和更新后续批次，避免一张司机签收单触发整单尾款。

假设 1,000 套办公键鼠中首批 300 套交深圳集运仓，余下 700 套另发。首批实到 290 套，其中 10 套键位待核，则仓收 290 套、合格 280 套、待判 10 套、未到 10 套。依双方约定的结算条件确认本次可结数量，分别给待判与缺货建立处理单。

双方签认分批表后，采购能从每一笔应付回查对应批次、验收结果和已结金额。海外销售合同若有不同的交付条件，另外保留对应关系。$body$,
 $tpl$分批交付附件 / Instalment delivery schedule
订单行、批次与计划数量 / PO line, lot and planned quantity [ ]  交付地点及日期 / Place and delivery date [ ]
签样及验收人 / Approved sample and inspector [ ]  实收、合格、待判、短少 / Received, accepted, on hold and short [ ]
结算触发证据及金额 / Payment evidence required and eligible amount [ ]  补货安排 / Shortfall resolution [ ]$tpl$,
 $list$按批次确认数量、交付地点、签样版本与验收人
书面区分仓收、品质验收和财务结算的触发凭证
将短交或待判记录关联补交批次并复核整单余额$list$)
) AS articles(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
