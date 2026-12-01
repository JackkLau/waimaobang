-- Mainland China export procedures. Templates are internal handoff records.
INSERT INTO team_articles
    (id, revision, title, stage, role_name, market, sku, source_url, source_checked_on,
     body, template, checklist, status, editor, reviewer)
SELECT id, 1, title, stage, role_name, market, sku, source_url, DATE '2026-11-27',
       body, template, checklist, 'published', '系统内置', ''
FROM (VALUES
('kb-cn-origin-issue', '中国出口原产地证书：从申请回执到交付买家', '单证与报关', '单证、跟单', '中国出口', '需原产地证书的货物',
 'https://online.customs.gov.cn/static/pages/guides/000729003002/000729003002.html',
 $body$买家在装船前要求提供原产地证书，先取得对方要求的证书名称、收件方式和交付时间。按目的地、协议及货物情况核实是否符合对应签证条件。下面以向中国海关申请为例。

在海关政务服务一体化平台进入税费业务中的原产地管理，选择原产地证书签发。新建相应证书并按实际发票、货物及原产依据填报。提交后在证书查询中查看审核回执；收到退回时，按反馈定位错误行，核对依据后修改并重新提交。

例如订单两种款式分列发票，回执提示其中一行货描有误。单证员先核对实物及英文货描，再修正相应行，保留重报后的审核结果。审核通过后，支持自助打印的版式化证书可通过国际贸易“单一窗口”打印。打印前核对文件标题，买家需要证书时，交付签发的证书，认证凭条单独归档。按买家确认的方式发送，记录证书编号、发出时间和签收反馈。若已签发后又有变化，联系签证机构核实适用的更正手续。$body$,
 $tpl$订单与发票号 / Order and invoice references [ ]
目的地、证书名称及依据 / Destination, certificate type and origin evidence [ ]
申请编号、提交日 / Application reference and submission date [ ]
回执状态、退回项及处理 / Review status, issues and corrections [ ]
证书号、交付方式及收悉 / Certificate number, delivery method and acknowledgement [ ]$tpl$,
 $list$确认买家要求的证书、品项和原产依据
提交申请并核实最终审核回执及核准内容
按约定交付证书并保存收悉记录$list$),
('kb-cn-rebate-rate', '报价前如何核对中国出口商品退税率', '报价与谈判', '财务、业务员', '中国出口', '拟测算出口退税的商品',
 'https://www.chinatax.gov.cn/chinatax/c102449/c5244920/content.html',
 $body$客户询问更换材质后是否可以维持原价。先把新旧款分别交给商品和单证人员，确认材质、用途、规格及拟采用的中国出口商品代码。业务员将退税假设作为报价测算输入，由财务核实。

国家税务总局列出两种查询方式。其一是从总局网站“纳税服务”进入“出口退税率查询”，按商品代码或名称查找；其二是在电子税务局“我要查询”的出口退税信息下查询。用商品名称找到候选后，把完整代码、商品描述、税种和查询结果并排核对，保存取数时间及页面。

例如供应商报价单上两款都叫“收纳盒”，其中一款改了主体材料。若只有旧款编码得到确认，就让新款保留待核标记，把两款的成本表分开。由财务结合企业类型、实际出口日期、届时有效政策及业务条件复核适用性，再放行定稿报价；后续申报时归档复核依据。$body$,
 $tpl$型号及实际材质用途 / Model, material and use [ ]
拟用商品代码与确认人 / Commodity code and reviewer [ ]
官方查询结果、查询日期 / Official lookup result and lookup date [ ]
预计出口日及适用条件 / Expected export date and conditions [ ]
报价版本、财务复核与复查日期 / Quote revision, finance approval and next check [ ]$tpl$,
 $list$向商品及单证人员确认本款规格和商品代码
按完整代码核实查询结果并保存查询日期
由财务确认适用条件并更新对应版本报价$list$),
('kb-cn-first-fx', '首次办理货物贸易收付汇：核对境内企业名录', '收付与退税', '财务、跟单', '中国大陆', '货物贸易',
 'https://www.safe.gov.cn/safe/2024/0407/24204.html',
 $body$境内新设外贸公司准备收第一笔海外货款时，先查本主体是否已进入贸易外汇收支企业名录。汇发〔2024〕11 号明确，一般开展货物贸易外汇收支的企业应在首笔收支前向境内银行办理名录登记。通知规定，年度货物贸易收汇或付汇累计低于等值 20 万美元（不含 20 万）的小微跨境电商企业，凭交易电子信息办理时可免于该项登记。请财务向经办银行核实主体、累计金额和办理方式。

由财务核对营业执照上的主体、统一社会信用代码、注册地址与联系方式，向经办银行确认线上或线下提交渠道，按银行要求递交正式申请表。在“数字外管”平台查询结果，将登记主体、完成日期和银行经办记录交给负责收款的同事。

例如集团已有出口记录，新设销售子公司第一次以自己的名义签约收汇，需要用新公司的主体信息核查。若银行返回主体不匹配，先请财务查名称或登记变更情况，再向业务员反馈款项安排。内部交接表只登记结果和凭证位置，账户密码由获授权人员保管。$body$,
 $tpl$境内主体与统一社会信用代码 / Domestic entity and registration ID [ ]
交易类型与计划首笔收支日 / Transaction type and planned first receipt or payment [ ]
经办银行与办理路径 / Handling bank and filing route [ ]
名录结果或例外确认依据 / Registration result or verified exemption basis [ ]
结果查询日、凭证位置、经办人 / Verification date, evidence and owner [ ]$tpl$,
 $list$核查本合同主体的名录状态及适用办理路径
按银行要求提交正式材料或取得例外条件确认
查询办理结果并将记录交接给收款负责人$list$),
('kb-cn-ip-recordal', '自有品牌出口：准备中国知识产权海关保护备案', '单证与报关', '商品、法务', '中国进出口', '自有品牌商品',
 'https://online.customs.gov.cn/static/pages/guides/002029002000/002029002000.html',
 $body$自有品牌委托多家工厂生产时，权利人可为受中国法律保护的相关知识产权向海关总署申请保护备案。先确定拟备案权利的类型、权利人和有效状态，再按海关办事指南为每项权利整理对应材料。

以注册商标为例，核对权利主体、注册证明、核定商品及标样；如有被许可人，整理其名称、使用范围、许可期限及证明。拍摄合法货物及包装的清晰照片，标出可用于识别的主要特征，并记录实际生产方和进出口主体。有已知侵权线索时，使其证据与合法货物样本在档案中清楚区分。

例如新包装改用了另一枚注册商标，原档案里的照片只展示旧标。由权利人核对新商标的权利证明、核定商品及该项备案状态。新商标尚未备案且要申请保护备案时，需另行申请；原备案所涉权利的资料变化，才办理相应变更。通过海关政务服务一体化平台知识产权板块办理，归档核准结果、有效期和负责维护的人员。$body$,
 $tpl$权利类型、权利人、权利号 / Right type, owner and registration number [ ]
核定商品及权利状态 / Covered goods and rights status [ ]
许可主体、范围、期限 / Licensee, scope and term [ ]
合法商品、包装样照与版本 / Genuine goods, packaging photos and version [ ]
备案结果、有效期及维护人 / Recordal result, validity and owner [ ]$tpl$,
 $list$核验拟备案权利的主体、证明和商品范围
整理许可资料及合法商品包装识别照片
归档办理结果并安排权利或授权变化后的复核$list$)
) AS content(id,title,stage,role_name,market,sku,source_url,body,template,checklist);
