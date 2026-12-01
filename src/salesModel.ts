import type { Workspace, Product } from './types'
export type LinkKey =
  'customerId' | 'inquiryId' | 'productId' | 'quoteId' | 'parentId'
type Field = {
  key: string
  label: string
  type:
    | 'text'
    | 'number'
    | 'date'
    | 'datetime-local'
    | 'email'
    | 'textarea'
    | 'select'
    | 'file'
  options?: string[]
  required: boolean
}
export interface SalesModule {
  title: string
  group: string
  links: LinkKey[]
  fields: Field[]
}
function field(
  key: string,
  label: string,
  type: Field['type'] = 'text',
  required = false,
): Field {
  return { key, label, type, required }
}
const t = (k: string, l: string) => field(k, l, 'text', true),
  d = (k: string, l: string, req = true) => field(k, l, 'date', req),
  n = (k: string, l: string, req = true) => field(k, l, 'number', req),
  m = (k: string, l: string, req = false) => field(k, l, 'textarea', req),
  f = (k: string, l: string) => field(k, l, 'file')
const s = (k: string, l: string, opts: string[]) => ({
  ...field(k, l, 'select', true),
  options: opts,
})
const cur = (k = 'currency', l = '币种') => t(k, l)
function module(
  title: string,
  group: string,
  links: LinkKey[],
  fields: Field[],
): SalesModule {
  return { title, group, links, fields }
}
export const salesModules = {
  routing: module(
    '自动派单规则',
    '获客与客户',
    [],
    [
      t('title', '规则名称'),
      t('ownerId', '目标业务员'),
      n('hours', '首响时限（小时）'),
      s('enabled', '规则状态', ['启用', '停用']),
      field('market', '国家或地区（留空匹配全部）'),
      field('category', '商品分类（留空匹配全部）'),
    ],
  ),
  assignment: module(
    '询盘分配与首响',
    '获客与客户',
    ['inquiryId'],
    [
      t('owner', '当前负责人'),
      field('ownerId', '移交客户及本询盘给业务员（主管）'),
      s('state', '派单状态', ['待领取', '已领取', '已退回', '已首响']),
      field('deadline', '首响期限', 'datetime-local', true),
      field('respondedAt', '实际首响', 'datetime-local'),
      field('assignedBy', '分配人'),
      field('market', '市场'),
      field('category', '商品分类'),
      field('source', '来源'),
      field('intent', '采购意向'),
      m('reason', '退回或转交说明'),
    ],
  ),
  contact: module(
    '公司联系人与拒联',
    '获客与客户',
    ['customerId'],
    [
      t('name', '联系人姓名'),
      field('email', '商务邮箱', 'email'),
      field('phone', '电话'),
      field('whatsapp', 'WhatsApp'),
      field('wechat', '微信'),
      field('linkedin', 'LinkedIn 公开主页'),
      t('source', '数据来源'),
      field('role', '联系人角色'),
      field('timezone', '时区'),
      field('domain', '公司域名'),
      field('registration', '注册号'),
      field('country', '适用市场'),
      field('channel', '偏好渠道'),
      field('basis', '触达依据'),
      d('refusedAt', '拒联日期', false),
    ],
  ),
  verification: module(
    '客户主体核验',
    '获客与客户',
    ['customerId'],
    [
      t('legalName', '登记名称'),
      t('registration', '注册号'),
      t('country', '注册地'),
      t('registryStatus', '登记状态'),
      d('checkedAt', '核验日期'),
      t('evidence', '官方依据网址或回执编号'),
      s('conclusion', '核验结论', ['一致', '待复核', '已复核']),
      field('poName', '采购单签约主体'),
      m('difference', '差异与复核意见'),
      field('reviewer', '复核人'),
      field('domain', '登记域名'),
    ],
  ),
  outreach: module(
    '主动开发与回复',
    '获客与客户',
    ['customerId'],
    [
      field('email', '目标邮箱', 'email', true),
      field('subject', '邮件主题'),
      t('channel', '触达渠道'),
      t('basis', '可联系依据'),
      d('sentAt', '联系日期'),
      m('message', '实际发出的开发内容', true),
      m('reply', '买家回复'),
      d('nextDate', '下次跟进', false),
      field('owner', '销售负责人'),
    ],
  ),
  followup: module(
    '沟通与跟进任务',
    '获客与客户',
    ['customerId'],
    [
      t('channel', '沟通渠道'),
      t('owner', '跟进负责人'),
      d('nextDate', '下次跟进日期'),
      m('activity', '沟通摘要', true),
      m('commitment', '双方承诺'),
      s('status', '任务状态', ['待办', '完成']),
      f('attachment', '会议或邮件附件'),
    ],
  ),
  opportunity: module(
    '商机漏斗',
    '获客与客户',
    ['customerId', 'productId'],
    [
      s('stage', '商机阶段', ['询价', '寄样', '报价', '谈判', '成交', '丢单']),
      n('amount', '预计成交金额'),
      cur(),
      d('closeDate', '预计成交日'),
      t('owner', '商机负责人'),
      t('nextAction', '下一步行动'),
      m('lossReason', '丢单原因'),
    ],
  ),
  spec: module(
    '款式与规格版本',
    '商品与供货',
    ['productId'],
    [
      t('style', '款号'),
      t('version', '规格版本'),
      t('material', '材质'),
      t('model', '型号'),
      m('specification', '规格说明', true),
      f('chineseSpec', '中文规格书'),
      f('englishSpec', '英文规格书'),
      s('visibility', '目录公开规格', ['仅内部', '公开']),
    ],
  ),
  packing: module(
    '包装与装箱换算',
    '商品与供货',
    ['productId'],
    [
      t('version', '包装版本'),
      n('perCarton', '每箱销售单位数'),
      n('length', '外箱长（cm）'),
      n('width', '外箱宽（cm）'),
      n('height', '外箱高（cm）'),
      n('gross', '每箱毛重（kg）'),
      n('net', '每箱净重（kg）'),
      m('packageNote', '包装层级说明'),
    ],
  ),
  supply: module(
    '供应商价格与交期',
    '商品与供货',
    ['productId'],
    [
      t('supplier', '供应商'),
      t('version', '价目版本／阶梯档'),
      n('minQty', '此档起订量'),
      n('unitCost', '含税采购单价'),
      cur(),
      n('leadDays', '交期（天）'),
      d('validFrom', '生效日期'),
      d('validUntil', '有效期至'),
      field('taxNote', '税费说明'),
    ],
  ),
  rfq: module(
    '询价澄清与供应商询价',
    '询价与报价',
    ['inquiryId', 'productId'],
    [
      m('specification', '买方确认规格', true),
      n('quantity', '需求数量'),
      d('neededDate', '需求交期'),
      t('supplier', '受询供应商'),
      m('response', '供应商回复／各数量档'),
      n('price', '供应商报价', false),
      field('currency', '币种'),
      d('validUntil', '供应商报价有效期', false),
      m('conditions', '包装及其他条件'),
    ],
  ),
  sample: module(
    '样品寄送与签样',
    '询价与报价',
    ['customerId', 'productId'],
    [
      t('version', '样品版本'),
      s('stage', '样品状态', ['申请', '已寄出', '待确认', '需复样', '已签样']),
      n('fee', '样品费用'),
      cur(),
      t('payer', '费用承担方'),
      field('tracking', '运单号'),
      m('feedback', '买家反馈／复样要求'),
      field('confirmedBy', '签样人'),
      d('confirmedDate', '签样日期', false),
    ],
  ),
  cost: module(
    '多币种成本与毛利',
    '询价与报价',
    ['productId'],
    [
      n('quantity', '数量'),
      n('unitCost', '采购单价（成本币）'),
      cur('costCurrency', '成本币种'),
      cur('currency', '报价币种'),
      n('rate', '1 成本币兑换的报价币'),
      d('rateDate', '汇率日期'),
      n('packing', '整单包装费（报价币）'),
      n('freight', '卖方承担整单运费（报价币）'),
      n('other', '卖方其他费用（报价币）'),
      n('price', '报价单价（报价币）'),
      t('incoterm', '贸易术语'),
      t('place', '指定地点'),
      field('supplierRef', '采购成本来源'),
      field('note', '汇率依据及费用说明'),
    ],
  ),
  quoteVersion: module(
    '报价版本与审批',
    '询价与报价',
    ['quoteId'],
    [
      t('version', '报价版本号'),
      n('quantity', '拟成交数量'),
      n('price', '拟成交单价'),
      cur(),
      t('incoterm', '贸易术语'),
      t('place', '指定地点'),
      t('payment', '付款条款'),
      t('delivery', '交货期'),
      d('validUntil', '有效至'),
      m('tierText', '阶梯起订量及单价', true),
      field('seller', '卖方公司抬头'),
      field('sellerAddress', '卖方联系地址'),
      n('margin', '预计毛利率 %'),
      s('specialTerm', '特殊账期', ['否', '是']),
      s('state', '报价状态', ['草稿', '待审批', '已批准', '已发出']),
      field('reviewer', '审批人'),
      m('approvalNote', '审批意见'),
      f('evidence', '报价附件'),
    ],
  ),
  confirmation: module(
    '形式发票与客方确认',
    '询价与报价',
    ['quoteId', 'parentId'],
    [
      t('purchaseOrder', '买方采购单号'),
      t('acceptedBy', '客户确认人'),
      d('confirmationDate', '确认日期'),
      m('customerTerms', '客户确认的价格和付款条款', true),
      m('differences', '与已发报价差异（无差异请填一致）', true),
      m('resolution', '差异处理和交接意见', true),
      f('attachment', '采购单或确认邮件'),
      f('contract', '成交合同'),
    ],
  ),
} as const
export type SalesKind = keyof typeof salesModules
export interface SalesRecord extends Partial<Record<LinkKey, string | null>> {
  id: string
  kind: SalesKind
  revision: number
  updatedAt: string
  attrs: Record<string, string>
}
export interface SalesState {
  salespeople: { value: string; label: string }[]
  records: SalesRecord[]
  aliases: { aliasId: string; canonicalId: string; reason: string }[]
  intakes: {
    inquiryId: string
    destination: string
    language: string
    source: string
    filename: string
  }[]
  archives: string[]
}
export const labels: Record<LinkKey, string> = {
  customerId: '客户公司',
  productId: '商品 SKU',
  inquiryId: '买家询盘',
  quoteId: '基础报价',
  parentId: '已发出的报价版本',
}
export function optionsFor(
  k: LinkKey,
  ws: Workspace,
  products: Product[],
  state: SalesState,
  quoteId?: string,
) {
  const cust = (id: string) =>
    ws.customers.find((x) => x.id === id)?.company || id
  if (k === 'customerId')
    return ws.customers.map((x) => ({
      value: x.id,
      label: x.company + ' · ' + x.email,
    }))
  if (k === 'productId')
    return products.map((p) => ({
      value: p.id,
      label: p.sku + ' · ' + p.nameZh,
    }))
  if (k === 'inquiryId')
    return ws.inquiries.map((x) => ({
      value: x.id,
      label: cust(x.customerId) + ' · ' + x.id.slice(0, 12),
    }))
  if (k === 'quoteId')
    return ws.quotes.map((x) => ({
      value: x.id,
      label:
        cust(x.customerId) +
        ' · ' +
        x.currency +
        ' ' +
        x.unitPrice +
        ' · ' +
        x.id.slice(0, 9),
    }))
  return state.records
    .filter(
      (r) =>
        r.kind === 'quoteVersion' &&
        r.quoteId === quoteId &&
        r.attrs.state === '已发出',
    )
    .map((r) => ({
      value: r.id,
      label: r.attrs.version + ' · ' + r.attrs.currency + ' ' + r.attrs.price,
    }))
}
export async function salesRequest<T>(
  path: string,
  body?: unknown,
  method = 'POST',
): Promise<T> {
  const multi = body instanceof FormData
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : method,
    headers:
      body === undefined || multi ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : multi ? body : JSON.stringify(body),
  })
  const value = await res.json()
  if (!res.ok) throw new Error(value.error || '业务请求失败')
  return value
}
export function salesCsv(filename: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v)
    return (
      '"' +
      (/^[\s\uFEFF]*[=@+\-]/u.test(s) ? "'" : '') +
      s.replaceAll('"', '""') +
      '"'
    )
  }
  const url = URL.createObjectURL(
    new Blob(
      ['\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n')],
      { type: 'text/csv;charset=utf-8' },
    ),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = filename + '.csv'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function gross(a: Record<string, string>) {
  const q = Number(a.quantity) || 0
  const revenue = q * Number(a.price || 0)
  const cost =
    q * Number(a.unitCost || 0) * Number(a.rate || 0) +
    Number(a.packing || 0) +
    Number(a.freight || 0) +
    Number(a.other || 0)
  return {
    cost,
    profit: revenue - cost,
    margin: revenue ? ((revenue - cost) / revenue) * 100 : 0,
  }
}
