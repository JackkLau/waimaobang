import type { Customer } from './types'
import { contactEntries, emailKey } from './customerContacts'
import type { SalesRecord } from './salesModel'

export type OutreachLanguage = 'en' | 'zh'
export const outreachStages = ['客户开发', '询盘与样品', '报价与成交', '交付与复购'] as const
export type OutreachStage = (typeof outreachStages)[number]

export interface OutreachCopy {
  subject: string
  message: string
}
export interface OutreachTemplate {
  id: string
  stage: OutreachStage
  title: string
  purpose: string
  en: OutreachCopy
  zh: OutreachCopy
}

function copy(subject: string, body: string, language: OutreachLanguage): OutreachCopy {
  return {
    subject,
    message: language === 'zh'
      ? `{{contact}}，您好！\n\n${body}\n\n{{sender}}`
      : `Hi {{contact}},\n\n${body}\n\nBest regards,\n{{sender}}`,
  }
}

function scene(
  id: string, stage: OutreachStage, title: string, purpose: string,
  enSubject: string, enBody: string, zhSubject: string, zhBody: string,
): OutreachTemplate {
  return { id, stage, title, purpose, en: copy(enSubject, enBody, 'en'), zh: copy(zhSubject, zhBody, 'zh') }
}

export const outreachTemplates: readonly OutreachTemplate[] = [
  scene('buyer-introduction', '客户开发', '首次开发', '根据已核实的采购线索，询问买家是否愿意了解一款商品。',
    'A question about [product] for {{company}}',
    'I came across [specific sourcing request or point of contact]. We supply [product] in [relevant specification]. Would it be useful if I sent a one-page specification and pricing for your typical order size?\n\nIf someone else handles this category, I would appreciate a referral. If you would prefer no further contact, please let me know.',
    '关于{{company}}采购【商品】的一个问题',
    '我通过【具体采购需求或接洽渠道】了解到贵司正在关注这一品类。我们供应【商品】，可提供【与买家相关的规格】。如果您愿意了解，我可以按您常用的订货量准备一页规格与价格说明。\n\n若由其他同事负责，欢迎转介。若您希望停止联系，也请告诉我。'),
  scene('trade-show-followup', '客户开发', '展会会后跟进', '承接现场谈过的款式和需求，与买家确认一个下一步。',
    'Following up on [item] at [trade show]',
    'It was good to meet you at [trade show]. You mentioned [specific requirement] when we discussed [item]. I noted [point agreed at the booth].\n\nWould you prefer a sample or a quotation first? I can prepare it once you confirm [detail needed].',
    '跟进【展会】上讨论的【款式】',
    '很高兴在【展会】与您见面。讨论【款式】时，您提到【具体需求】，我们当时约定【现场商定的事项】。\n\n您想先看样品还是先了解报价？请确认【尚需核实的细节】，我将据此准备。'),
  scene('inquiry-clarification', '询盘与样品', '询盘回复与规格确认', '收到采购询盘后，补齐影响报价和交期的数量、规格与目的地。',
    'Details for your [product] enquiry',
    'Thank you for your enquiry about [product]. To quote on the right basis, could you confirm the quantity per variant, the specification or drawing revision, and the delivery destination for {{company}}?\n\nIf your order requires retail packaging or a fixed arrival date, please include those details. I will use them to separate product costs and delivery charges.',
    '请确认【商品】的询价规格',
    '谢谢您就【商品】向我们询价。为给{{company}}准备准确报价，请确认各款数量、规格或图纸版本，以及交货目的地。\n\n如需零售包装或有指定到货日期，也请一并告知。我会据此分别列出商品费用和送货费用。'),
  scene('product-options', '询盘与样品', '按需求推荐选款', '围绕买家的实际用途比较两款商品，邀请买家选样。',
    'Two options for [intended use]',
    'For [intended use], I suggest comparing [model A] with [model B]. The main difference for your team is [verified difference]. For [buyer priority], I would start with [preferred model] because [reason].\n\nWhich model would you like to review? I can then prepare its specifications and a sample quotation for {{company}}.',
    '供【使用场景】选样的两款商品',
    '针对【使用场景】，建议比较【型号 A】和【型号 B】。两款在实际使用上的主要区别是【已核实的差异】。考虑到您最看重【买家关注点】，我建议先看【优先型号】，理由是【推荐依据】。\n\n请告诉我想先看哪款，我会为{{company}}准备规格表和样品报价。'),
  scene('sample-review', '询盘与样品', '寄样后收集反馈', '核对样品版本、实收情况和可执行的改样意见。',
    'Feedback on sample [sample reference]',
    'Have you received sample [sample reference], revision [revision]? Please check the appearance, fit and packaging against the specification we discussed.\n\nCould you mark each item as approved or requiring a change, and share a photo or measurement for each change? We will use your written comments to confirm the next sample or production step.',
    '请反馈样品【样品编号】的评审结果',
    '请问是否已收到【样品编号】、版本【版次】？请对照约定规格检查外观、适配性和包装。\n\n烦请逐项标明通过或需修改。改动处请附照片或测量值，我们将依据您的书面意见确认复样或下一步生产安排。'),
  scene('formal-quotation', '报价与成交', '提交正式报价', '把价格对应的版本、数量、贸易术语、地点和有效期写清楚。',
    'Quotation [quote reference] for [product]',
    'Here are the terms of quotation [quote reference] for [product]. For [quantity and unit], the unit price is [currency and price], on [trade term, named place and edition]. The quotation is valid until [valid-through date].\n\nThe price includes [included items]. [Separately charged items] are quoted separately. Could you confirm the quantity and delivery point before we prepare the order?',
    '【商品】的正式报价【报价编号】',
    '现向您提交【报价编号】，商品为【商品】。按【数量及单位】计算，单价为【币种及金额】，采用【贸易术语、指定地点及版本】，报价有效至【有效日期】。\n\n价格已含【所含项目】，另计【另计项目】。请您核实数量和交货地点，我们再准备订单。'),
  scene('quote-followup', '报价与成交', '报价未回复跟进', '让买家能快速指出仍待确认的条款或暂停项目。',
    'Any open points on quotation [quote reference]?',
    'I am checking whether quotation [quote reference] reached you. Is there anything outstanding on price, specification or delivery that I can help resolve?\n\nIf the project is on hold, please tell me when a follow-up would be useful. I can also close this enquiry if it is no longer current.',
    '报价【报价编号】还有哪些事项需要核实？',
    '想确认您是否已收到【报价编号】。价格、规格或交期中是否有需要我进一步核实的事项？\n\n如果项目暂缓，您可以告诉我合适的跟进时间。如果需求已经结束，我也可以关闭这次询价。'),
  scene('price-objection', '报价与成交', '回应价格异议', '核对可比报价中的规格和费用，再讨论可行的降本选项。',
    'Comparing the price basis for [product]',
    'Thank you for sharing your target for [product]. Could you confirm whether the comparison uses the same material, order quantity, packing and delivery point? Our quotation includes [included costs].\n\nOne option to review is [proposed change]. It would affect [specification, quantity or lead time]. Would you like a revised quotation for that option alongside the original?',
    '核对【商品】的报价口径',
    '谢谢您分享【商品】的目标价。为了逐项比较，请确认对比方案采用的材质、数量、包装和交货地点。我们的报价已含【所含费用】。\n\n可以一起评估【备选调整方案】，它会影响【规格、数量或交期变化】。是否需要我保留原方案，并列出调整后的报价？'),
  scene('purchase-order-check', '报价与成交', '采购单差异确认', '逐条核对采购单与最后报价，取得买方书面确认。',
    'One point to confirm on PO [PO number]',
    'Thank you for PO [PO number]. When we compared it with quotation [quote reference], we found a difference in [line or term]. The PO states [PO value], while the quotation states [quoted value].\n\nPlease confirm the intended value in writing or issue an updated PO. We will confirm the production schedule after we reconcile this point.',
    '请确认采购单【采购单号】的一项差异',
    '谢谢您发来采购单【采购单号】。与报价【报价编号】比对后，【行号或条款】存在差异。采购单写的是【采购单内容】，报价写的是【报价内容】。\n\n烦请书面确认应采用的内容，或提供更新后的采购单。两份资料一致后，我们会再确认生产安排。'),
  scene('schedule-change', '交付与复购', '交期变更协商', '区分原日期、新预计日期与买家需要决定的交付方案。',
    'Delivery options for order [order number]',
    'Order [order number] was scheduled for [original milestone and date]. Because of [verified reason], our current estimate is [revised milestone and date]. This affects [items and quantity].\n\nWe can offer [available option and cost impact]. Would that work for your receiving schedule? I will update you again on [next update date].',
    '请确认订单【订单号】的交付安排',
    '订单【订单号】原定【原节点和日期】。由于【已核实原因】，目前预计【新节点和日期】，涉及【款号及数量】。\n\n目前可选方案为【可行选项及费用影响】。请问能否配合贵司收货安排？我将在【下次更新时间】提供进展。'),
  scene('invoice-reconciliation', '交付与复购', '发票及余款核对', '提供发票、已到账和待核实金额，请买家协助对账。',
    'Balance check for invoice [invoice number]',
    'We are reconciling invoice [invoice number] for order [order number]. Our records as of [statement date] show [amount credited] received and [open balance and currency] outstanding, with payment due on [due date].\n\nIf you have already paid, could you share the payment date and transaction reference? If the balance differs from your records, please flag the amount so our finance teams can reconcile it.',
    '核对发票【发票号】的收款余额',
    '我们正在核对订单【订单号】的发票【发票号】。截至【对账日期】，我方已到账【实收金额】，账面待核实余额为【余额及币种】，约定到期日为【到期日】。\n\n如已安排付款，烦请提供付款日期和交易参考号。若贵司记录有差异，请告知金额，以便双方财务核对。'),
  scene('repeat-order', '交付与复购', '老客户补货', '引用上次采购的款号和版本，确认下一批需求与改动。',
    'Planning the next order for [previous SKU]',
    'For the last {{company}} order, you selected [previous SKU], revision [revision]. How is it performing, and are you planning a further order?\n\nIf so, could you share the quantity, target arrival date and any changes to the artwork or packaging? I will check current pricing and availability against the version you approve.',
    '关于【上批款号】的补货计划',
    '{{company}}上次订购了【上批款号】，版本为【版次】。请问使用情况如何，近期是否有补货计划？\n\n如有需求，请告知本批数量、期望到货日期，以及图稿或包装改动。我会按您确认的版本重新核对价格和可供数量。'),
]

export interface OutreachRecipient {
  contactId: string
  name: string
  email: string
  basis: string
}

export function outreachRecipients(
  customer: Customer | undefined, records: SalesRecord[], initialEmail = '',
): OutreachRecipient[] {
  if (!customer) return []
  const people = new Map<string, OutreachRecipient>()
  const add = (contactId: string, name: string, rawEmail: string, basis: string) => {
    const email = emailKey(rawEmail)
    if (email && !people.has(email)) people.set(email, { contactId, name: name.trim(), email, basis: basis.trim() })
  }
  const entries = contactEntries([customer], records).sort((a, b) => {
    const primaryOrder = Number(b.primary) - Number(a.primary)
    return primaryOrder || (b.record?.updatedAt || '').localeCompare(a.record?.updatedAt || '')
  })
  for (const entry of entries) {
    add(entry.record?.id || '', entry.attrs.name || (entry.primary ? customer.contact : ''),
      entry.attrs.email || '', entry.attrs.basis || '')
  }
  add('', '', initialEmail, '')
  return [...people.values()]
}

const mergeLabels = {
  en: { contact: '[contact name]', company: '[buyer company]', sender: '[your name]' },
  zh: { contact: '【联系人】', company: '【买方公司】', sender: '【发件人姓名】' },
}
export function renderOutreachCopy(
  template: OutreachTemplate, language: OutreachLanguage,
  values: { contact?: string; company?: string; sender?: string },
  shared?: OutreachCopy,
): OutreachCopy {
  const labels = mergeLabels[language]
  function merge(text: string) {
    for (const key of ['contact', 'company', 'sender'] as const) {
      const target = values[key]?.trim() || labels[key]
      // Edited generic drafts contain visible placeholders instead of merge tokens.
      text = text.replaceAll(shared ? labels[key] : `{{${key}}}`, () => target)
    }
    return text
  }
  const source = shared || template[language]
  return { subject: merge(source.subject), message: merge(source.message) }
}

export const outreachPlaceholders = (text: string): string[] =>
  [...new Set(text.match(/\[[^\[\]\n]{1,70}\]|【[^【】\n]{1,70}】/gu) || [])]
