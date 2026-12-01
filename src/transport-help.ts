export interface TransportGuide {
  steps: string[]
  headers: string[]
  sample: string[]
}
const containerGuide: TransportGuide = {
  steps: [
    '先选运输批次。既有运单可从装运批次关联执行批次。同一批次、箱号与港段共用实际节点。船司场内、场外或合并用箱与码头堆存分别建账。',
    '按合同选港口时区、起始日、免费和收费日历、结束日口径。工作日默认周一至周五，可填写停工日与补班日。约定的阶梯费率可写为 1=40, 6=65。',
    '末个免费日的前三天开始提示。目的港按提重箱或还空箱止计。起运港的场外费在重箱进港时停计，场内、堆存和合并费在装船时停计。书面调整的末个免费日可凭证登记。',
    '财务在箱费核对核实同币种、同税费范围及单箱账单，实际与预计不符时说明原因，零费用可附免收证明结案。',
  ],
  headers: [
    '批次 / Shipment',
    '箱号 / Container',
    '港段 / Port leg',
    '收费方 / Biller',
    '费项 / Charge',
    '负责人 / Owner',
    '港口时区 / Time zone',
    '起算事件 / Start event',
    '起算当地日期 / Start date',
    '免费天数 / Free days',
    '起始日口径 / Start day rule',
    '免费期日历 / Free calendar',
    '收费日历 / Charge calendar',
    '结束日口径 / End day rule',
    '停工日 / Holidays',
    '补班日 / Extra workdays',
    '币种 / Currency',
    '阶梯日费 / Daily tariff',
    '计价条款 / Basis',
    '提箱 / Pickup',
    '还空箱 / Empty return',
    '重箱进港 / Full gate-in',
    '装船 / Loaded on board',
    '末个免费日 / Last free day',
    '调整日及依据 / Agreed extension',
    '预计金额 / Estimated',
    '实账金额 / Billed',
    '差额说明 / Variance note',
    '合同、交接单及账单 / Evidence',
  ],
  sample: [
    'BATCH-01',
    'ABCD1234567',
    '目的港',
    '示例船司',
    '场外用箱',
    '陈敏',
    'Asia/Shanghai',
    '提箱',
    '2026-05-06',
    '5',
    '含起算日',
    '自然日',
    '自然日',
    '含结束日',
    '',
    '',
    'USD',
    '1=40,6=65',
    '单箱、不含税',
    '2026-05-06 10:00',
    '2026-05-12 10:00',
    '',
    '',
    '2026-05-10',
    '',
    '80',
    '80',
    '',
    '合同及交接凭证编号',
  ],
}
export const transportGuides: Record<string, TransportGuide> = {
  free: containerGuide,
  freeBills: containerGuide,
  batch: {
    steps: [
      '选择有效报价或手工填写承运人和航线，按每张订单的可发数量添加分配行。',
      '同一批次可包含多张订单。已有运单可在详情里关联执行批次，保留原有轨迹。',
      '只有未实装、无实际运输节点的批次可取消。取消后订单可发数量恢复，在批次保留取消原因。',
    ],
    headers: [
      '总运单 / Master reference',
      '订单 / Order',
      '货物数量 / Quantity',
      '承运人 / Carrier',
      '起运地 / Origin',
      '目的地 / Destination',
      '交期 / Delivery date',
    ],
    sample: [
      'DEMO-MASTER',
      'DEMO-ORDER',
      '100',
      '示例货代',
      'Shanghai',
      'Hamburg',
      'YYYY-MM-DD',
    ],
  },
  rates: {
    steps: [
      '按书面报价逐项登记基础运价、附加费、币种、人民币折算汇率和有效期，并附货代报价。',
      '勾选两条以上报价，可按相同航线、运输方式、计费单位和服务范围比较折人民币总额。',
      '采用报价后登记运输批次，系统保存选中报价快照。',
    ],
    headers: [
      '货代 / Forwarder',
      '航线 / Route',
      '服务范围 / Scope',
      '计费口径 / Unit',
      '基本运费 / Freight',
      '附加费 / Surcharges',
      '币种 / Currency',
      '折人民币汇率 / CNY rate',
      '有效期 / Valid until',
    ],
    sample: [
      '示例货代',
      'Shanghai–Hamburg',
      '港到港',
      '40HQ',
      '1000',
      '50',
      'USD',
      '7.0',
      'YYYY-MM-DD',
    ],
  },
  book: {
    steps: [
      '按货代确认书登记订舱号、船名航次、交仓地，并分别为截补料、截重、截关或进仓指定负责人和截止时间。',
      '每箱选择批次内订单并填写实装数量、毛净重、体积、箱封号和主分单；上传或录入交接凭证。',
      '在事项详情办理改期或完成，记录通知对象和回执。',
    ],
    headers: [
      '批次 / Batch',
      '订单 / Order',
      '箱号 / Container',
      '封号 / Seal',
      '实装数量 / Units',
      '净重 kg / Net',
      '毛重 kg / Gross',
      '体积 m³ / Volume',
      '凭证 / Proof',
    ],
    sample: [
      'BATCH-01',
      'ORDER-01',
      'CT-01',
      'SEAL-01',
      '10',
      '21',
      '23',
      '0.18',
      '仓库签收单编号',
    ],
  },
  track: {
    steps: [
      '为每段运输登记计划、预计或实际节点，并记录地点、来源和凭证。',
      '发生甩柜、破损或延误时建异常任务，指定负责人和处理期限。在事项详情记录后续处理。',
      '实际签收需记录签收方和回单。批次内运单的实际节点会同步至订单物流记录。',
    ],
    headers: [
      '批次 / Batch',
      '单号 / Reference',
      '节点 / Milestone',
      '时间性质 / Time type',
      '地点 / Location',
      '时间和时区 / Timestamp',
      '来源 / Source',
      '回单 / POD',
    ],
    sample: [
      'BATCH-01',
      'AWB-01',
      '签收',
      '实际',
      'Hamburg',
      'YYYY-MM-DDTHH:mm+01:00',
      '承运人',
      '签收凭据编号',
    ],
  },
  due: {
    steps: [
      '在订舱或异常事项中指定截止时间和负责人。',
      '本页列出全部未完成事项，48 小时内到期或逾期的事项会单独标记。',
      '核实改期或完成结果，并在处理信息里写明通知对象。',
    ],
    headers: [
      '批次 / Batch',
      '事项 / Task',
      '责任人 / Owner',
      '截止时间 / Deadline',
      '通知对象 / Notify',
      '处理结果 / Outcome',
    ],
    sample: [
      'BATCH-01',
      '截补料',
      '单证员',
      'YYYY-MM-DDTHH:mm+08:00',
      '货代',
      '待确认',
    ],
  },
  plans: {
    steps: [
      '在“按合同生成计划”选择订单，核对成交条款，填写首期比例、触发条件和日期，系统扣除已有收款后生成首期和尾款。100% 只生成一笔，也可逐笔登记应收。',
      '按计划余额和逾期天数安排催款。延期时另记批准人和新到期日。',
      '到账后在计划详情发起核销，保留业务与财务记录的关联。',
    ],
    headers: [
      '订单 / Order',
      '发票 / Invoice',
      '应收节点 / Instalment',
      '应收金额 / Amount',
      '到期日 / Due date',
      '触发依据 / Trigger',
      '负责人 / Owner',
    ],
    sample: [
      'ORDER-01',
      'INV-01',
      '订金',
      '100.00',
      'YYYY-MM-DD',
      '合同签订后 5 天',
      '财务',
    ],
  },
  bank: {
    steps: [
      '手工登记银行回执，或下载对账单导入模板并以 UTF-8 CSV 导入；按收款账户和交易流水号查重。',
      '出现同号异额或内容冲突时整批撤回，修正源文件后重试。',
      '买家水单需用银行回单确认实际到账，再参与核销。净额填实际到账金额，手续费另列。',
    ],
    headers: [
      '账户 / Account',
      '流水号 / Reference',
      '付款方 / Payer',
      '币种 / Currency',
      '到账净额 / Net amount',
      '手续费 / Fee',
    ],
    sample: ['收款账户 A', 'BANK-01', 'Example Buyer', 'USD', '100.00', '2.00'],
  },
  alloc: {
    steps: [
      '选择已确认到账、尚有余额的流水，再选待收发票节点。',
      '输入本次使用的流水原币金额。同币种汇率填 1，跨币种填写成交或约定汇率和折算依据。',
      '按发票逐次分配，同一发票可由不同流水支付，每次匹配均可回查订单收款。',
    ],
    headers: [
      '流水号 / Receipt',
      '发票 / Invoice',
      '使用原币 / Source amount',
      '折算汇率 / FX rate',
      '核销金额 / Applied amount',
      '依据 / Basis',
      '复核人 / Reviewer',
    ],
    sample: ['BANK-01', 'INV-01', '100.00', '1', '100.00', '同币种', '财务'],
  },
  diff: {
    steps: [
      '查看未匹配、部分匹配或退款流水，按差额原因及凭证登记跟进事项。',
      '可对一条流水、一个应收节点或两者建立关联，指定责任人。',
      '收到补款或核实手续费等差额后，补齐流水和核销，再记录处置结果。',
    ],
    headers: [
      '流水 / Receipt',
      '发票 / Invoice',
      '差额原因 / Reason',
      '负责人 / Owner',
      '待办 / Follow-up',
      '结果 / Resolution',
    ],
    sample: ['BANK-01', 'INV-01', '短款', '财务', '向客户核对', '待确认'],
  },
}
export function downloadTransportGuide(name: string, guide: TransportGuide) {
  const csv =
    '\uFEFF' +
    [guide.headers, guide.sample]
      .map((row) =>
        row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(','),
      )
      .join('\r\n') +
    '\r\n'
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name + '-中英双语.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
