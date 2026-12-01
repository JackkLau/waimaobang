export type Section = 'logistics' | 'finance'
export type Flow =
  | 'rate'
  | 'freeCreate'
  | 'pickup'
  | 'returnEmpty'
  | 'gateIn'
  | 'loaded'
  | 'freeDeadline'
  | 'freeClose'
  | 'batch'
  | 'adopt'
  | 'cancel'
  | 'booking'
  | 'packing'
  | 'milestone'
  | 'exception'
  | 'finish'
  | 'reschedule'
  | 'schedule'
  | 'plan'
  | 'collection'
  | 'extension'
  | 'receipt'
  | 'import'
  | 'confirm'
  | 'allocation'
  | 'difference'
  | 'resolve'
export type DataValue =
  string | number | boolean | null | DataValue[] | { [key: string]: DataValue }
export type Detail = Record<string, DataValue>
export interface LedgerRow {
  id: string
  kind: string
  title: string
  summary: string
  status: string
  created: string
  detail: Detail
}
export type Choice = { value: string; label: string }
export type Choices = Partial<
  Record<
    | 'orders'
    | 'rates'
    | 'batches'
    | 'batchOrders'
    | 'plans'
    | 'receipts'
    | 'openReceipts',
    Choice[]
  >
>
type FieldType =
  | 'text'
  | 'long'
  | 'number'
  | 'date'
  | 'instant'
  | 'choose'
  | 'file'
  | 'csv'
  | 'lines'
export interface DeskField {
  key: string
  label: string
  type: FieldType
  options?: Choice[] | keyof Choices
  optional?: boolean
  initial?: string | number
  nested?: boolean
}
export interface ActionDef {
  title: string
  path: string
  fields: DeskField[]
}
const f = (
  key: string,
  label: string,
  type: FieldType = 'text',
  other: Partial<DeskField> = {},
): DeskField => ({ key, label, type, ...other })
const opt = (items: string[]) => items.map((value) => ({ value, label: value }))
const options = (
  key: string,
  label: string,
  values: string[],
  other: Partial<DeskField> = {},
) => f(key, label, 'choose', { options: opt(values), ...other })
const menu = (
  key: string,
  label: string,
  source: keyof Choices,
  optional = false,
) => f(key, label, 'choose', { options: source, optional })
const note = (key: string, label: string) => f(key, label, 'long')
const input = (
  key: string,
  label: string,
  type: FieldType = 'text',
  optional = false,
) => f(key, label, type, { nested: true, optional })
const currency = f('currency', '币种', 'text', { initial: 'USD' })
const date = f('due', '到期日', 'date')
const owner = f('owner', '负责人')
const evidence = f('evidence', '凭证编号、链接或文件', 'file')
const batch = menu('batchId', '运输批次', 'batches')
const eventTime = f('eventAt', '发生 / 登记时间', 'instant')
const dueTime = f('dueAt', '截止时间', 'instant')
const order = menu('orderId', '销售订单', 'orders')
const mode = ['海运', '空运', '快递', '铁路', '公路']
const statusChoices = [
  { value: 'advice', label: '买家水单' },
  { value: 'credited', label: '银行已到账' },
  { value: 'refund', label: '退款待核对' },
]
export const actions: Record<Flow, ActionDef> = {
  freeCreate: {
    title: '登记免费期',
    path: 'free-times',
    fields: [
      batch,
      f('box', '箱号'),
      options('leg', '计费港段', ['目的港', '起运港'], { initial: '目的港' }),
      options(
        'category',
        '费用项目',
        ['场外用箱', '场内用箱', '合并用箱', '码头堆存'],
        { initial: '场外用箱' },
      ),
      f('provider', '收费方（船司或码头）'),
      owner,
      f('zone', '港口时区（IANA 名称）', 'text', { initial: 'Asia/Shanghai' }),
      options(
        'anchor',
        '计时起点',
        ['提箱', '卸船', '可提货', '重箱进港', '约定事件'],
        {
          initial: '提箱',
        },
      ),
      f('anchorDate', '起算事件当地日期', 'date'),
      f('freeDays', '免费天数', 'number', { initial: 7 }),
      options('startRule', '免费期起始日', ['含起算日', '次日起算'], {
        initial: '含起算日',
      }),
      options('freeCalendar', '免费期日历', ['自然日', '工作日'], {
        initial: '自然日',
      }),
      options('chargeCalendar', '超期计费日历', ['自然日', '工作日'], {
        initial: '自然日',
      }),
      options('endRule', '超期计费结束日', ['含结束日', '不含结束日'], {
        initial: '含结束日',
      }),
      f('holidays', '停工日期（逗号分隔）', 'text', { optional: true }),
      f('extraDays', '补班日期（逗号分隔）', 'text', { optional: true }),
      currency,
      f('tariff', '阶梯日费率（收费起始天数=每箱每日金额）'),
      f('basis', '计价条款（含税口径、港口、适用合同）', 'long'),
      evidence,
    ],
  },
  pickup: {
    title: '登记提箱',
    path: 'free-times/{id}/move',
    fields: [eventTime, evidence],
  },
  returnEmpty: {
    title: '登记还箱',
    path: 'free-times/{id}/move',
    fields: [eventTime, evidence],
  },
  gateIn: {
    title: '登记重箱进港',
    path: 'free-times/{id}/move',
    fields: [eventTime, evidence],
  },
  loaded: {
    title: '登记装船',
    path: 'free-times/{id}/move',
    fields: [eventTime, evidence],
  },
  freeDeadline: {
    title: '调整末个免费日',
    path: 'free-times/{id}/deadline',
    fields: [
      f('deadline', '书面确认的末个免费日', 'date'),
      note('reason', '调整原因'),
      evidence,
    ],
  },
  freeClose: {
    title: '核账并结案',
    path: 'free-times/{id}/close',
    fields: [
      f('currency', '账单币种'),
      f('actual', '该箱该费项账单金额', 'number'),
      f('bill', '账单、零费用确认或附件', 'file'),
      f('varianceNote', '差额原因', 'long', { optional: true }),
    ],
  },
  rate: {
    title: '登记货代报价',
    path: 'rates',
    fields: [
      f('carrier', '承运人 / 货代'),
      f('origin', '起运地'),
      f('destination', '目的地'),
      options('scope', '服务范围', ['门到门', '港到港', '门到港', '港到门']),
      options('mode', '运输方式', mode),
      f('cargo', '货物类别'),
      f('unit', '计费口径（箱型、件重或每票）'),
      f('amount', '基本运费', 'number'),
      f('surcharge', '附加费', 'number', { initial: 0 }),
      currency,
      f('fx', '1 单位报价币折人民币', 'number', { initial: 1 }),
      f('expires', '报价有效至', 'date'),
      evidence,
    ],
  },
  batch: {
    title: '新建装运批次',
    path: 'batches',
    fields: [
      menu('rateId', '选用货代报价', 'rates', true),
      f('reference', '总运单号 / 批次号'),
      f('carrier', '承运人 / 货代'),
      f('origin', '起运地'),
      f('destination', '目的地'),
      f('expected', '预计交付日', 'date'),
      f('lines', '订单分配', 'lines'),
    ],
  },
  adopt: {
    title: '关联执行批次',
    path: 'legacy/{id}/adopt',
    fields: [f('expected', '预计交付日', 'date')],
  },
  cancel: {
    title: '取消未出运批次',
    path: 'batches/{id}/cancel',
    fields: [note('reason', '取消原因')],
  },
  booking: {
    title: '登记订舱与截止提醒',
    path: 'logs',
    fields: [
      batch,
      options('title', '事项', [
        '申请订舱',
        '货代确认',
        '截补料',
        '截关',
        '截重',
        '进仓',
        '船期变更',
      ]),
      f('bookingNo', '订舱号', 'text', { nested: true }),
      input('voyage', '船名航次 / 航班'),
      input('warehouse', '交仓地点', 'text', true),
      input('evidence', '货代确认附件或参考号', 'file', true),
      owner,
      eventTime,
      dueTime,
    ],
  },
  packing: {
    title: '登记实装与交仓',
    path: 'logs',
    fields: [
      batch,
      menu('orderId', '批次内订单', 'batchOrders'),
      f('title', '装箱记录名称'),
      input('box', '箱号'),
      input('seal', '封号', 'text', true),
      input('pieces', '实装订单单位数', 'number'),
      input('gross', '毛重 kg', 'number'),
      input('net', '净重 kg', 'number'),
      input('volume', '体积 m³', 'number'),
      input('master', '主运单号', 'text', true),
      input('house', '分单号 / 末端运单号', 'text', true),
      input('evidence', '交仓或交接凭证', 'file'),
      eventTime,
    ],
  },
  milestone: {
    title: '补录运输节点',
    path: 'logs',
    fields: [
      batch,
      options(
        'node',
        '节点',
        ['提货', '离港', '到港', '放行', '签收', '运输异常', '中转', '其他'],
        { nested: true },
      ),
      options('mode', '运输段', mode, { nested: true }),
      f('nature', '时间性质', 'choose', {
        nested: true,
        options: [
          { value: 'planned', label: '计划' },
          { value: 'estimated', label: '预计' },
          { value: 'actual', label: '实际' },
        ],
        initial: 'actual',
      }),
      input('location', '地点'),
      input('source', '数据来源'),
      input('tracking', '箱号或运单号', 'text', true),
      input('signer', '签收方（实际签收时必填）', 'text', true),
      input('evidence', '回执或签收凭证', 'file', true),
      eventTime,
    ],
  },
  exception: {
    title: '登记异常任务',
    path: 'logs',
    fields: [
      batch,
      options('title', '异常类型', [
        '延误',
        '甩柜',
        '查验',
        '破损',
        '少货',
        '其他',
      ]),
      input('reason', '异常情况与原因', 'long'),
      owner,
      dueTime,
      eventTime,
      input('evidence', '证据或货代反馈', 'file', true),
    ],
  },
  finish: {
    title: '完成事项',
    path: 'logs/{id}/action',
    fields: [note('note', '处置及通知结果')],
  },
  reschedule: {
    title: '变更截止时间',
    path: 'logs/{id}/action',
    fields: [dueTime, note('note', '改期原因及通知对象')],
  },
  schedule: {
    title: '按合同生成计划',
    path: 'schedule',
    fields: [
      order,
      f('invoice', '发票或合同编号'),
      options('firstTitle', '首期类型', ['订金', '全款', '账期应收'], {
        initial: '订金',
      }),
      f('ratio', '首期占订单金额（%）', 'number', { initial: 30 }),
      f('firstTrigger', '首期触发条款'),
      f('firstDue', '首期到期日', 'date'),
      f('finalTrigger', '尾款触发条款'),
      f('finalDue', '尾款到期日', 'date'),
      owner,
    ],
  },
  plan: {
    title: '新建应收计划',
    path: 'plans',
    fields: [
      order,
      f('invoice', '发票或合同编号'),
      options('title', '付款节点', ['订金', '尾款', '账期应收', '分期款']),
      f('amount', '此节点应收金额（订单币种）', 'number'),
      date,
      f('trigger', '触发依据（合同条款）'),
      owner,
    ],
  },
  collection: {
    title: '记录催款',
    path: 'plans/{id}/action',
    fields: [f('reviewer', '跟进人'), note('note', '催款方式与客户反馈')],
  },
  extension: {
    title: '批准延期',
    path: 'plans/{id}/action',
    fields: [
      f('reviewer', '批准人'),
      f('due', '新到期日', 'date'),
      note('note', '批准依据及延期原因'),
    ],
  },
  receipt: {
    title: '登记收款凭证',
    path: 'receipts',
    fields: [
      f('account', '收款账户'),
      f('reference', '交易流水号'),
      f('payer', '付款方'),
      f('valueDate', '入账或汇出日', 'date'),
      currency,
      f('amount', '实际净额', 'number'),
      f('fee', '已扣手续费', 'number', { initial: 0 }),
      f('status', '凭证状态', 'choose', {
        options: statusChoices,
        initial: 'credited',
      }),
      evidence,
    ],
  },
  import: {
    title: '导入银行对账单',
    path: 'import',
    fields: [f('csv', '选择银行 CSV 或粘贴内容', 'csv')],
  },
  confirm: {
    title: '确认实际到账',
    path: 'receipts/{id}/confirm',
    fields: [evidence],
  },
  allocation: {
    title: '分配并核销',
    path: 'allocations',
    fields: [
      menu('receiptId', '已到账流水', 'openReceipts'),
      menu('planId', '应收节点 / 发票', 'plans'),
      f('amount', '本次使用流水原币金额', 'number'),
      f('fx', '1 单位流水币折应收币', 'number', { initial: 1 }),
      f('basis', '跨币种折算依据', 'text', { optional: true }),
      f('reviewer', '财务复核人'),
    ],
  },
  difference: {
    title: '登记待处理差额',
    path: 'differences',
    fields: [
      menu('receiptId', '关联流水', 'receipts', true),
      menu('planId', '关联应收节点', 'plans', true),
      options('category', '差额类别', [
        '手续费',
        '短款',
        '退款',
        '未认款',
        '其他',
      ]),
      owner,
      note('note', '原因与待处理事项'),
    ],
  },
  resolve: {
    title: '解决差额',
    path: 'differences/{id}/resolve',
    fields: [note('result', '处理结果及凭证')],
  },
}
export const groups: Record<
  Section,
  { key: string; name: string; flows: Flow[]; kinds: string[] }[]
> = {
  logistics: [
    {
      key: 'batch',
      name: '装运批次',
      flows: ['batch'],
      kinds: ['batch', 'cancellation', 'legacyShipment'],
    },
    { key: 'rates', name: '运价比选', flows: ['rate'], kinds: ['rate'] },
    {
      key: 'book',
      name: '订舱与装箱',
      flows: ['booking', 'packing'],
      kinds: ['booking', 'packing'],
    },
    {
      key: 'track',
      name: '轨迹与异常',
      flows: ['milestone', 'exception'],
      kinds: ['milestone', 'exception'],
    },
    {
      key: 'free',
      name: '免费期与还箱',
      flows: ['freeCreate'],
      kinds: ['freeTime'],
    },
    {
      key: 'due',
      name: '截止提醒',
      flows: [],
      kinds: ['booking', 'exception', 'freeTime'],
    },
  ],
  finance: [
    {
      key: 'plans',
      name: '应收与账龄',
      flows: ['schedule', 'plan'],
      kinds: ['plan'],
    },
    {
      key: 'bank',
      name: '银行流水',
      flows: ['receipt', 'import'],
      kinds: ['receipt', 'legacyPayment'],
    },
    {
      key: 'alloc',
      name: '收款核销',
      flows: ['allocation'],
      kinds: ['allocation'],
    },
    { key: 'freeBills', name: '箱费核对', flows: [], kinds: ['freeTime'] },
    {
      key: 'diff',
      name: '差额与未认款',
      flows: ['difference'],
      kinds: ['difference', 'receipt'],
    },
  ],
}
export const detailLabels: Record<string, string> = {
  leg: '计费港段',
  loaded: '实际装船时间',
  load_evidence: '装船凭证',
  feeCategory: '费用项目',
  provider: '收费方',
  zone: '港口时区',
  anchor: '计时起点',
  start_day: '起算当地日期',
  free_days: '免费天数',
  free_calendar: '免费期日历',
  start_rule: '起算日口径',
  last_free: '末个免费日',
  override_reason: '最新调整原因',
  charge_calendar: '收费日历',
  end_rule: '结束日口径',
  holidays: '额外停工日',
  extra_days: '额外补班日',
  stop_event: '停止计费节点',
  picked_up: '实际提箱时间',
  returned: '还箱 / 重箱进港时间',
  pickup_evidence: '提箱凭证',
  return_evidence: '还箱凭证',
  terms_evidence: '合同或费率凭证',
  tariff: '每箱每日费率',
  charge_days: '累计收费日数',
  estimated: '预计费用',
  actual_charge: '实际账单金额',
  variance: '账单减预计',
  bill: '账单凭证',
  variance_note: '差额原因',
  contract: '生成时合同快照',
  orderTotal: '合同总额',
  paidAtCreation: '生成时已收款',
  terms: '原成交条款',
  ratio: '首期占比（%）',
  carrier: '承运人',
  origin: '起运地',
  destination: '目的地',
  scope: '服务范围',
  mode: '运输方式',
  cargo: '货类',
  unit: '计费口径',
  amount: '金额',
  surcharge: '附加费',
  currency: '币种',
  fx: '折算汇率',
  expires: '报价有效至',
  evidence: '凭证',
  totalCny: '折人民币总价',
  reference: '流水 / 运单号',
  expected: '预计交付日',
  rate_snapshot: '选定报价快照',
  lines: '批次分配',
  order: '订单',
  customer: '客户',
  product: '商品',
  quantity: '数量',
  batch: '运输批次',
  owner: '负责人',
  eventAt: '节点时间',
  dueAt: '截止时间',
  result: '处理结果',
  history: '跟进记录',
  note: '说明',
  at: '操作时间',
  action: '操作',
  due: '到期日',
  invoice: '发票或合同',
  title: '应收节点',
  order_code: '订单',
  company: '客户',
  balance: '剩余金额',
  trigger_basis: '触发依据',
  overdueDays: '逾期天数',
  account: '收款账户',
  payer: '付款方',
  value_date: '入账 / 汇出日',
  fee: '手续费',
  confirmed_evidence: '银行到账凭证',
  source_amount: '使用流水原币',
  sourceCurrency: '流水币种',
  reviewer: '复核人',
  basis: '折算依据',
  category: '差额原因',
  box: '箱号',
  seal: '封号',
  pieces: '实装数量',
  gross: '毛重 kg',
  net: '净重 kg',
  volume: '体积 m³',
  master: '主运单号',
  house: '分单 / 末端运单',
  voyage: '船名航次 / 航班',
  bookingNo: '订舱号',
  warehouse: '交仓地',
  nature: '时间性质',
  location: '地点',
  signer: '签收方',
  source: '数据来源',
  tracking: '关联单号',
  reason: '原因',
  node: '运输节点',
  created_at: '登记时间',
}
export const names: Record<string, string> = {
  freeTime: '箱务费项',
  legacyShipment: '已有运单',
  legacyPayment: '订单收款',
  booked: '已订舱',
  picked_up: '已揽收',
  in_transit: '运输中',
  customs: '清关中',
  delivered: '已签收',
  rate: '货代报价',
  batch: '装运批次',
  booking: '订舱提醒',
  packing: '实装交仓',
  milestone: '运输节点',
  exception: '异常事项',
  cancellation: '取消记录',
  plan: '应收节点',
  receipt: '银行流水',
  allocation: '核销明细',
  difference: '收款差额',
  actual: '实际',
  estimated: '预计',
  planned: '计划',
  complete: '完成',
  reschedule: '改期',
  extension: '延期',
  collection: '催款',
}
