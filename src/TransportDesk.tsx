import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Alert,
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Upload,
  message,
} from 'antd'
import {
  ArrowDownToLine,
  FileUp,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import type { Workspace } from './types'
import { actions, detailLabels, groups, names } from './transport-model'
import type {
  Choices,
  DataValue,
  DeskField,
  Detail,
  Flow,
  LedgerRow,
  Section,
} from './transport-model'
import { transportGuides, downloadTransportGuide } from './transport-help'
import './transport.css'

interface Props {
  data: Workspace
  refresh: () => Promise<void>
  section?: Section
  initialRecordId?: string | null
  onRecordChange?: (id: string | null) => void
}
interface AllocationLine {
  orderId?: string
  quantity?: number
}
type Values = Record<string, string | number | AllocationLine[] | undefined>
type Editor = { flow: Flow; row?: LedgerRow }
const csvHeader = '账户,流水号,付款方,入账日,币种,净额,手续费,状态,凭证'
const isoLocal = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19)
}
const local = (v: string) =>
  v.includes('T') && Number.isFinite(Date.parse(v))
    ? new Date(v).toLocaleString('zh-CN', { hour12: false })
    : v
const val = (v: DataValue | undefined) =>
  typeof v === 'number' || typeof v === 'string' ? String(v) : ''
const errText = (e: unknown) =>
  e instanceof Error ? e.message : '暂时无法连接服务，请重试。'
function record(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}
function isValue(v: unknown): v is DataValue {
  return (
    v === null ||
    ['string', 'number', 'boolean'].includes(typeof v) ||
    (Array.isArray(v) && v.every(isValue)) ||
    (record(v) && Object.values(v).every(isValue))
  )
}
function ledger(v: unknown): v is LedgerRow {
  return (
    record(v) &&
    ['id', 'kind', 'title', 'summary', 'created', 'status'].every(
      (k) => typeof v[k] === 'string',
    ) &&
    record(v.detail) &&
    Object.values(v.detail).every(isValue)
  )
}
async function send(
  path: string,
  body?: Values | Record<string, unknown> | FormData,
): Promise<unknown> {
  const form = body instanceof FormData
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers:
      body === undefined || form
        ? undefined
        : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  })
  const json: unknown = await response.json()
  if (!response.ok)
    throw new Error(
      record(json) && typeof json.error === 'string'
        ? json.error
        : '请求未完成，请重试。',
    )
  return json
}
function csvExample() {
  const url = URL.createObjectURL(
    new Blob(
      [
        '\uFEFF' +
          csvHeader +
          '\r\n示例美元账户,请替换交易编号,示例买方,2026-01-01,USD,200.00,5.00,已到账,银行回单编号\r\n',
      ],
      { type: 'text/csv;charset=utf-8' },
    ),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = '银行流水导入模板.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function DetailView({ d }: { d: Detail }) {
  return (
    <dl className="td-detail">
      {Object.entries(d)
        .filter(
          ([k, v]) =>
            detailLabels[k] &&
            v !== null &&
            v !== '' &&
            (!Array.isArray(v) || v.length > 0),
        )
        .map(([k, v]) => (
          <div key={k}>
            <dt>{detailLabels[k]}</dt>
            <dd>{showValue(v)}</dd>
          </div>
        ))}
    </dl>
  )
}
function showValue(v: DataValue): ReactNode {
  if (Array.isArray(v))
    return (
      <div className="td-nested">
        {v.map((x, i) => (
          <div key={i}>{showValue(x)}</div>
        ))}
      </div>
    )
  if (v !== null && typeof v === 'object') return <DetailView d={v} />
  const s = val(v)
  if (/^\/api\/files\/[a-zA-Z0-9_-]+$/.test(s))
    return (
      <a href={s} target="_blank" rel="noreferrer">
        查看附件
      </a>
    )
  return names[s] || local(s) || '—'
}
function UploadEvidence({
  value = '',
  onChange,
}: {
  value?: string
  onChange?: (value: string) => void
}) {
  const [error, setError] = useState(''),
    [loading, setLoading] = useState(false)
  async function upload(file: File) {
    setLoading(true)
    setError('')
    try {
      const f = new FormData()
      f.append('file', file)
      const out = await send('/api/files', f)
      if (!record(out) || typeof out.url !== 'string')
        throw new Error('附件未返回引用地址')
      onChange?.(out.url)
    } catch (e) {
      setError(errText(e))
    } finally {
      setLoading(false)
    }
  }
  return (
    <>
      <Space.Compact block>
        <Input
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder="填写凭证编号或上传文件"
        />
        <Upload
          showUploadList={false}
          beforeUpload={(f) => {
            void upload(f)
            return false
          }}
        >
          <Button loading={loading} icon={<FileUp size={14} />}>
            上传
          </Button>
        </Upload>
      </Space.Compact>
      {error && <small role="alert">{error}</small>}
    </>
  )
}
function CsvInput({
  value = '',
  onChange,
}: {
  value?: string
  onChange?: (value: string) => void
}) {
  const [error, setError] = useState('')
  return (
    <>
      <Space wrap>
        <Button
          size="small"
          icon={<ArrowDownToLine size={14} />}
          onClick={csvExample}
        >
          下载 CSV 模板
        </Button>
        <Upload
          showUploadList={false}
          accept=".csv,text/csv"
          beforeUpload={(file) => {
            if (file.size > 54000) {
              setError('请将文件拆分为小于 54 KB 的批次。')
              return false
            }
            setError('')
            void file.text().then(
              (x) => onChange?.(x.replace(/^\uFEFF/, '')),
              () => setError('文件无法读取，请重新选择。'),
            )
            return false
          }}
        >
          <Button size="small">选择对账单</Button>
        </Upload>
      </Space>
      {error && <p role="alert">{error}</p>}
      <Input.TextArea
        rows={5}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={csvHeader}
      />
    </>
  )
}
function freeAnchors(leg: string, kind: string) {
  if (leg === '起运港')
    return [
      kind === '场内用箱' || kind === '码头堆存' ? '重箱进港' : '提箱',
      '约定事件',
    ]
  const portEvents = ['卸船', '可提货', '约定事件']
  return kind === '场外用箱'
    ? ['提箱', ...portEvents]
    : kind === '合并用箱'
      ? [...portEvents, '提箱']
      : portEvents
}
function toPayload(editor: Editor, values: Values) {
  const { flow } = editor
  const b: Record<string, unknown> = {},
    d: Record<string, string> = {}
  const log = ['booking', 'packing', 'milestone', 'exception'].includes(flow)
  for (const f of actions[flow].fields) {
    let v = values[f.key]
    if (v === undefined || v === '') continue
    if (f.type === 'instant') {
      if (typeof v !== 'string' || !Number.isFinite(new Date(v).getTime()))
        throw new Error('请输入有效时间')
      v = new Date(v).toISOString()
    }
    if (f.nested || (flow === 'packing' && f.key === 'orderId')) {
      d[f.key] = String(v).trim()
      continue
    }
    b[f.key] = typeof v === 'string' ? v.trim() : v
  }
  if (log) {
    b.kind = flow
    b.detail = d
    if (flow === 'milestone') b.title = d.node
  }
  if (flow === 'reschedule' || flow === 'finish')
    b.action = flow === 'finish' ? 'complete' : 'reschedule'
  if (flow === 'pickup' || flow === 'returnEmpty')
    b.movement = flow === 'pickup' ? '提箱' : '还箱'
  if (flow === 'gateIn') b.movement = '还箱'
  if (flow === 'loaded') b.movement = '装船'
  if (flow === 'freeCreate' && (b.anchor === '提箱' || b.anchor === '重箱进港'))
    delete b.anchorDate
  if (
    flow === 'freeCreate' &&
    b.freeCalendar === '自然日' &&
    b.chargeCalendar === '自然日'
  ) {
    delete b.holidays
    delete b.extraDays
  }
  if (flow === 'collection' || flow === 'extension') b.kind = flow
  return b
}
function EditorModal({
  editor,
  rows,
  data,
  section,
  close,
  done,
}: {
  editor: Editor
  rows: LedgerRow[]
  data: Workspace
  section: Section
  close: () => void
  done: (text: string) => Promise<void>
}) {
  const [form] = Form.useForm<Values>()
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const writing = useRef(false)
  const { flow, row } = editor,
    config = actions[flow]
  const [requestId] = useState(() =>
    Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) =>
      v.toString(16).padStart(8, '0'),
    ).join(''),
  )
  const selectedOrderId = Form.useWatch('orderId', form)
  const pct = Number(Form.useWatch('ratio', form) ?? 30)
  const scheduleOrder = data.orders.find((o) => o.id === selectedOrderId)
  const terms = scheduleOrder
    ? data.quotes.find((q) => q.id === scheduleOrder.quoteId)?.terms
    : ''
  const paid = scheduleOrder
    ? data.payments
        .filter((p) => p.orderId === scheduleOrder.id)
        .reduce((sum, p) => sum + p.amount, 0)
    : 0
  const feeCategory = String(Form.useWatch('category', form) || '场外用箱')
  const portLeg = String(Form.useWatch('leg', form) || '目的港')
  const freeAnchor = Form.useWatch('anchor', form) || '提箱'
  const freeCalendar = Form.useWatch('freeCalendar', form) || '自然日'
  const chargeCalendar = Form.useWatch('chargeCalendar', form) || '自然日'
  const billed = Form.useWatch('actual', form)
  const scheduleFields = config.fields
    .filter((f) => {
      if (flow !== 'freeCreate') return true
      if (f.key === 'anchorDate')
        return freeAnchor !== '提箱' && freeAnchor !== '重箱进港'
      if (f.key === 'extraDays' || f.key === 'holidays')
        return freeCalendar === '工作日' || chargeCalendar === '工作日'
      return true
    })
    .filter(
      (f) =>
        !(
          flow === 'schedule' &&
          pct === 100 &&
          ['finalTrigger', 'finalDue'].includes(f.key)
        ),
    )
  const selected = Form.useWatch('batchId', form)
  const batch = rows.find((r) => r.id === selected)
  const eligible = Array.isArray(batch?.detail.lines) ? batch.detail.lines : []
  const balances = new Map(
    data.orders.map((o) => [
      o.id,
      o.quantity -
        data.shipments
          .filter((s) => s.orderId === o.id)
          .reduce((n, s) => n + s.quantity, 0),
    ]),
  )
  const labels = new Map(data.customers.map((c) => [c.id, c.company]))
  const orderOptions = data.orders
    .filter((o) => flow !== 'batch' || (balances.get(o.id) || 0) > 0)
    .map((o) => ({
      value: o.id,
      label:
        o.code +
        ' · ' +
        (labels.get(o.customerId) || '') +
        (flow === 'batch'
          ? ' · 可发 ' + balances.get(o.id)
          : ' · ' + o.currency),
    }))
  const choices: Choices = {
    orders: orderOptions,
    batches: rows
      .filter((r) => r.kind === 'batch' && r.status !== '已取消')
      .map((r) => ({ value: r.id, label: r.title })),
    rates: rows
      .filter((r) => r.kind === 'rate' && r.status === '有效')
      .map((r) => ({
        value: r.id,
        label: r.title + ' · CNY ' + val(r.detail.totalCny),
      })),
    batchOrders: eligible.flatMap((x) =>
      x &&
      !Array.isArray(x) &&
      typeof x === 'object' &&
      typeof x.orderId === 'string'
        ? [
            {
              value: x.orderId,
              label:
                val(x.order) + ' · ' + val(x.product) + ' · ' + val(x.quantity),
            },
          ]
        : [],
    ),
    plans: rows
      .filter(
        (r) =>
          r.kind === 'plan' &&
          (flow === 'difference' || Number(r.detail.balance) > 0),
      )
      .map((r) => ({
        value: r.id,
        label:
          r.title +
          ' · ' +
          r.summary +
          ' · ' +
          val(r.detail.currency) +
          ' ' +
          val(r.detail.balance),
      })),
    receipts: rows
      .filter((r) => r.kind === 'receipt')
      .map((r) => ({ value: r.id, label: r.title + ' · ' + r.summary })),
    openReceipts: rows
      .filter(
        (r) =>
          r.kind === 'receipt' &&
          r.detail.status === 'credited' &&
          Number(r.detail.balance) > 0,
      )
      .map((r) => ({
        value: r.id,
        label:
          r.title +
          ' · ' +
          val(r.detail.currency) +
          ' ' +
          val(r.detail.balance),
      })),
  }
  const initial: Values = {}
  for (const f of config.fields) {
    if (f.initial !== undefined) initial[f.key] = f.initial
    if (f.type === 'instant' && f.key === 'eventAt') initial[f.key] = isoLocal()
    if (f.type === 'lines') initial.lines = [{}]
  }
  if (row?.kind === 'batch') initial.batchId = row.id
  if (row?.kind === 'freeTime' && flow === 'freeClose') {
    initial.currency = val(row.detail.currency)
  }
  if (row?.kind === 'freeTime' && flow === 'freeDeadline')
    initial.deadline = val(row.detail.last_free)
  if (row?.kind === 'plan') initial.planId = row.id
  if (row?.kind === 'receipt') initial.receiptId = row.id
  if (row?.kind === 'rate' && flow === 'batch') {
    initial.rateId = row.id
    for (const key of ['origin', 'destination', 'carrier'])
      initial[key] = val(row.detail[key])
  }
  const selection = (key: string, id: string) => {
    if (flow === 'freeCreate' && (key === 'category' || key === 'leg'))
      form.setFieldValue(
        'anchor',
        freeAnchors(
          key === 'leg' ? id : portLeg,
          key === 'category' ? id : feeCategory,
        )[0],
      )
    if (key === 'batchId') form.setFieldValue('orderId', undefined)
    if (key === 'rateId') {
      const r = rows.find((item) => item.id === id)
      if (r)
        for (const k of ['origin', 'destination', 'carrier'])
          form.setFieldValue(k, val(r.detail[k]))
    }
  }
  const widget = (f: DeskField): ReactNode => {
    switch (f.type) {
      case 'date':
        return <Input type="date" />
      case 'instant':
        return <Input type="datetime-local" step={1} />
      case 'number':
        return (
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            max={
              f.key === 'freeDays'
                ? 365
                : f.key === 'ratio'
                  ? 100
                  : 999999999999
            }
            precision={
              ['fx', 'volume', 'net', 'gross'].includes(f.key)
                ? 8
                : f.key === 'actual'
                  ? 4
                  : ['pieces', 'freeDays'].includes(f.key)
                    ? 0
                    : 2
            }
          />
        )
      case 'long':
        return (
          <Input.TextArea
            autoSize={{ minRows: 2, maxRows: 6 }}
            maxLength={1800}
          />
        )
      case 'file':
        return <UploadEvidence />
      case 'csv':
        return <CsvInput />
      case 'choose':
        return (
          <Select
            showSearch
            allowClear={f.optional}
            getPopupContainer={(node) => node.parentElement || document.body}
            optionFilterProp="label"
            placeholder="请选择"
            notFoundContent="暂无符合条件的记录"
            options={
              typeof f.options === 'string'
                ? choices[f.options]
                : f.key === 'anchor'
                  ? f.options?.filter((o) =>
                      freeAnchors(portLeg, feeCategory).includes(o.value),
                    )
                  : f.options
            }
            onChange={(v) => selection(f.key, v)}
          />
        )
      default:
        return (
          <Input
            maxLength={1600}
            readOnly={flow === 'freeClose' && f.key === 'currency'}
            placeholder={f.key === 'tariff' ? '例如 1=40, 6=65' : undefined}
          />
        )
    }
  }
  async function save(values: Values) {
    if (writing.current) return
    writing.current = true
    setBusy(true)
    setError('')
    try {
      const result = await send(
        '/api/transport/' +
          section +
          '/' +
          config.path.replace('{id}', encodeURIComponent(row?.id || '')),
        {
          ...toPayload(editor, values),
          ...(flow === 'allocation' ? { requestId } : {}),
        },
      )
      let text = '已保存' + config.title
      if (
        flow === 'import' &&
        record(result) &&
        typeof result.id === 'string'
      ) {
        const [added, total] = result.id.split('/')
        text =
          '已新增 ' +
          added +
          ' 条流水，跳过 ' +
          (Number(total) - Number(added)) +
          ' 条重复记录'
      }
      close()
      await done(text)
    } catch (e) {
      setError(errText(e))
    } finally {
      writing.current = false
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      title={config.title}
      onCancel={() => {
        if (!busy) close()
      }}
      maskClosable={false}
      width={580}
      confirmLoading={busy}
      okText={config.title}
      cancelText="取消"
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form
        layout="vertical"
        form={form}
        initialValues={initial}
        onFinish={save}
        noValidate
        className="td-form"
      >
        {row && (
          <p className="td-context">
            {row.title} · {row.summary}
          </p>
        )}
        {error && <Alert type="error" message={error} showIcon />}
        {flow === 'freeCreate' && (
          <p className="td-context">
            {portLeg === '起运港'
              ? '提空箱后，场外用箱费在重箱进港时停计；场内用箱、堆存和合并费在装船时停计。'
              : '提重箱后，场内用箱与堆存费停计；场外及合并用箱费在还空箱时停计。'}
          </p>
        )}
        {row &&
          (flow === 'freeClose' ||
            flow === 'freeDeadline' ||
            flow === 'pickup' ||
            flow === 'returnEmpty') && (
            <div className="td-free-summary">
              <span>
                末个免费日 <b>{val(row.detail.last_free) || '待起算节点'}</b>
              </span>
              <span>
                {val(row.detail.charge_days) || 0} 个收费日 · 预计{' '}
                <b>
                  {val(row.detail.currency)} {val(row.detail.estimated) || 0}
                </b>
              </span>
              {flow === 'freeClose' && typeof billed === 'number' && (
                <span>
                  账单减预计{' '}
                  <b>
                    {val(row.detail.currency)}{' '}
                    {Number((billed - Number(row.detail.estimated)).toFixed(4))}
                  </b>
                </span>
              )}
            </div>
          )}
        {flow === 'schedule' && scheduleOrder && (
          <div className="td-context">
            <p>
              <strong>{scheduleOrder.code}</strong> · 订单总额{' '}
              {scheduleOrder.currency} {scheduleOrder.total} · 已收{' '}
              {paid.toFixed(2)}
            </p>
            <p>原成交条款：{terms || '未填写'}</p>
            <p>
              按订单金额拆分，既有收款先冲抵首期。100%
              生成单一付款节点，尾款按总额减首期计算。
            </p>
          </div>
        )}
        {scheduleFields.map((f) =>
          f.type === 'lines' ? (
            <Form.List name="lines" key={f.key}>
              {(fields, ops) => (
                <div className="td-lines">
                  <strong>分配订单与数量</strong>
                  {fields.map((line, i) => (
                    <div className="td-line" key={line.key}>
                      <Form.Item
                        label={'订单 ' + (i + 1)}
                        name={[line.name, 'orderId']}
                        rules={[{ required: true, message: '请选择订单' }]}
                      >
                        <Select
                          showSearch
                          getPopupContainer={(node) =>
                            node.parentElement || document.body
                          }
                          optionFilterProp="label"
                          options={orderOptions}
                        />
                      </Form.Item>
                      <Form.Item
                        label="本次发货数量"
                        name={[line.name, 'quantity']}
                        rules={[{ required: true, message: '请填写数量' }]}
                      >
                        <InputNumber min={1} max={100000000} precision={0} />
                      </Form.Item>
                      <Button
                        aria-label={'移除订单 ' + (i + 1)}
                        disabled={fields.length === 1}
                        icon={<Trash2 size={14} />}
                        onClick={() => ops.remove(line.name)}
                      />
                    </div>
                  ))}
                  <Button onClick={() => ops.add({})} icon={<Plus size={14} />}>
                    添加拼运订单
                  </Button>
                </div>
              )}
            </Form.List>
          ) : (
            <Form.Item
              key={f.key}
              name={f.key}
              label={f.label}
              extra={
                f.type === 'instant'
                  ? '按当前设备时区 ' +
                    Intl.DateTimeFormat().resolvedOptions().timeZone +
                    ' 填写。'
                  : f.key === 'tariff'
                    ? '从第 1 个收费日开始，按顺序填写。固定日费率示例 1=40。'
                    : f.key === 'holidays'
                      ? '基础工作日为周一至周五；停工或补班日期按 YYYY-MM-DD 填写。'
                      : f.key === 'zone'
                        ? '按港口当地日历计算，如 Europe/Rotterdam、America/Los_Angeles。'
                        : undefined
              }
              rules={
                f.optional &&
                !(
                  f.key === 'varianceNote' &&
                  typeof billed === 'number' &&
                  billed !== Number(row?.detail.estimated)
                )
                  ? []
                  : [{ required: true, message: '请填写' + f.label }]
              }
            >
              {widget(f)}
            </Form.Item>
          ),
        )}
      </Form>
    </Modal>
  )
}
function rowActions(row: LedgerRow, section: Section): Flow[] {
  switch (row.kind) {
    case 'freeTime': {
      if (section === 'finance')
        return row.status === '待核账' ? ['freeClose'] : []
      const next: Flow[] = []
      if (!row.detail.picked_up) next.push('pickup')
      else if (!row.detail.returned)
        next.push(row.detail.leg === '起运港' ? 'gateIn' : 'returnEmpty')
      else if (row.detail.leg === '起运港' && !row.detail.loaded)
        next.push('loaded')
      if (row.status !== '已结案' && row.detail.start_day)
        next.push('freeDeadline')
      return next
    }
    case 'legacyShipment':
      return ['adopt']
    case 'rate':
      return row.status === '有效' ? ['batch'] : []
    case 'batch':
      return row.status === '已取消'
        ? []
        : [
            'booking',
            'packing',
            'milestone',
            'exception',
            'freeCreate',
            'cancel',
          ]
    case 'booking':
    case 'exception':
      return ['已处理', '批次已取消'].includes(row.status)
        ? []
        : ['finish', 'reschedule']
    case 'plan':
      return Number(row.detail.balance) > 0
        ? ['allocation', 'collection', 'extension', 'difference']
        : ['difference']
    case 'receipt':
      return row.status === '待确认到账'
        ? ['confirm', 'difference']
        : row.detail.status === 'credited' && Number(row.detail.balance) > 0
          ? ['allocation', 'difference']
          : ['difference']
    case 'difference':
      return row.status === '待处理' ? ['resolve'] : []
    default:
      return []
  }
}
function sameRateBasis(rows: LedgerRow[]) {
  return rows.every((r) =>
    ['origin', 'destination', 'scope', 'mode', 'cargo', 'unit'].every(
      (k) =>
        val(r.detail[k]).trim().toLowerCase() ===
        val(rows[0].detail[k]).trim().toLowerCase(),
    ),
  )
}
export default function TransportDesk(props: Props) {
  return <Board key={props.section || 'logistics'} {...props} />
}
function Board({
  data,
  refresh,
  section = 'logistics',
  initialRecordId,
  onRecordChange,
}: Props) {
  const tabs = groups[section]
  const [tab, setTab] = useState(tabs[0].key),
    [rows, setRows] = useState<LedgerRow[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [freeFilter, setFreeFilter] = useState('全部'),
    [query, setQuery] = useState(
      () => new URLSearchParams(window.location.search).get('q') || '',
    ),
    [localRecordId, setLocalRecordId] = useState<string | null>(
      () =>
        initialRecordId ??
        new URLSearchParams(window.location.search).get('record'),
    ),
    [editor, setEditor] = useState<Editor | null>(null),
    [checked, setChecked] = useState<string[]>([]),
    [comparing, setComparing] = useState(false)
  const [help, setHelp] = useState(false)
  const [notices, holder] = message.useMessage()
  const recordId = onRecordChange ? (initialRecordId ?? null) : localRecordId
  const detail = recordId ? rows.find((r) => r.id === recordId) : undefined
  const routeQuery = new URLSearchParams(window.location.search).get('q') || ''
  useEffect(() => {
    setQuery(routeQuery)
  }, [routeQuery])
  useEffect(() => {
    if (onRecordChange) return
    const read = () =>
      setLocalRecordId(
        new URLSearchParams(window.location.search).get('record'),
      )
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [onRecordChange])
  useEffect(() => {
    if (!detail) return
    setTab((current) => {
      const currentTab = tabs.find((t) => t.key === current)
      const validDue =
        current !== 'due' ||
        ['已逾期', '即将到期', '待跟进'].includes(detail.status)
      const validDiff =
        current !== 'diff' ||
        detail.kind !== 'receipt' ||
        ['未认款', '部分核销', '退款待核对'].includes(detail.status)
      if (currentTab?.kinds.includes(detail.kind) && validDue && validDiff)
        return current
      return tabs.find((t) => t.kinds.includes(detail.kind))?.key ?? current
    })
  }, [detail, tabs])
  useEffect(() => {
    if (recordId) {
      setEditor(null)
      setComparing(false)
      setHelp(false)
    }
  }, [recordId])
  const seq = useRef(0)
  const load = useCallback(async () => {
    const n = ++seq.current
    setLoading(true)
    try {
      const response = await send('/api/transport/' + section)
      if (
        !record(response) ||
        !Array.isArray(response.records) ||
        !response.records.every(ledger)
      )
        throw new Error('台账格式错误，请刷新。')
      if (seq.current === n) {
        setRows(response.records)
        setError('')
      }
    } catch (e) {
      if (seq.current === n) setError(errText(e))
    } finally {
      if (seq.current === n) setLoading(false)
    }
  }, [section])
  useEffect(() => {
    void load()
    return () => {
      seq.current++
    }
  }, [load])
  const active = tabs.find((t) => t.key === tab) || tabs[0]
  const search = query.trim().toLocaleLowerCase()
  const shown = rows.filter((r) => {
    if (search)
      return [r.title, r.summary, r.status, JSON.stringify(r.detail)]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search)
    if (!active.kinds.includes(r.kind)) return false
    if (
      ['free', 'freeBills'].includes(tab) &&
      freeFilter !== '全部' &&
      r.status !== freeFilter
    )
      return false
    if (tab === 'due')
      return ['已逾期', '即将到期', '待跟进'].includes(r.status)
    if (tab === 'diff' && r.kind === 'receipt')
      return ['未认款', '部分核销', '退款待核对'].includes(r.status)
    return true
  })
  const showDetail = (r: LedgerRow | null) => {
    const nextId = r?.id ?? null
    if (nextId === recordId) return
    if (onRecordChange) {
      onRecordChange(nextId)
      return
    }
    const url = new URL(window.location.href)
    if (nextId) {
      url.searchParams.set('record', nextId)
      window.history.pushState(window.history.state, '', url)
    } else {
      url.searchParams.delete('record')
      window.history.replaceState(window.history.state, '', url)
    }
    setLocalRecordId(nextId)
  }
  const selected = rows.filter(
    (r) => checked.includes(r.id) && r.kind === 'rate',
  )
  const open = (flow: Flow, r?: LedgerRow) => {
    showDetail(null)
    setEditor({ flow, row: r })
  }
  const done = async (text: string) => {
    notices.success(text)
    await load()
    try {
      await refresh()
    } catch {
      setError('已保存，业务总览尚未同步。请刷新。')
    }
  }
  const stateColor = (status: string) =>
    ['已逾期', '即将到期', '未认款', '待处理', '退款待核对'].includes(status)
      ? 'orange'
      : ['已处理', '已核销', '有效', '已结案'].includes(status)
        ? 'green'
        : 'blue'
  return (
    <section className="td-desk">
      {holder}
      <header className="ops-heading">
        <div>
          <h1>{section === 'logistics' ? '运输执行台' : '应收与核销'}</h1>
          <p>
            {section === 'logistics'
              ? '从货代询价、订单拼运到装箱交仓，逐票跟进截止时间和运输异常。'
              : '按发票建立付款节点，将银行流水分配到应收计划并核对差额。'}
          </p>
        </div>
        <Space wrap>
          <Button onClick={() => setHelp(true)}>流程指南与模板</Button>
          <Button
            onClick={load}
            icon={<RefreshCw size={15} />}
            loading={loading}
          >
            刷新台账
          </Button>
        </Space>
      </header>
      {error && (
        <Alert
          type="error"
          message={error}
          showIcon
          action={<Button onClick={load}>重试</Button>}
        />
      )}
      <div className="td-panel">
        <Tabs
          activeKey={tab}
          items={tabs.map((t) => ({ key: t.key, label: t.name }))}
          onChange={(k) => {
            setTab(k)
            setQuery('')
            setFreeFilter('全部')
            setChecked([])
          }}
        />
        <div className="td-tools">
          <Input
            aria-label="搜索执行台记录"
            prefix={<Search size={15} />}
            placeholder={
              section === 'logistics'
                ? '搜索箱号、提单号、运单、订单或客户'
                : '搜索发票、银行流水、订单或客户'
            }
            allowClear
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Space wrap>
            {['free', 'freeBills'].includes(tab) && (
              <Select
                aria-label="箱费状态"
                value={freeFilter}
                onChange={setFreeFilter}
                options={[
                  '全部',
                  '待提箱起算',
                  '待进港起算',
                  '免费期内',
                  '即将到期',
                  '已逾期',
                  '待核账',
                  '已结案',
                ].map((v) => ({
                  value: v,
                  label:
                    v +
                    ' (' +
                    rows.filter(
                      (r) =>
                        r.kind === 'freeTime' &&
                        (v === '全部' || r.status === v),
                    ).length +
                    ')',
                }))}
              />
            )}
            {tab === 'rates' && (
              <Button
                disabled={selected.length < 2}
                onClick={() => setComparing(true)}
              >
                比选已勾运价
              </Button>
            )}
            {active.flows.map((flow, i) => (
              <Button
                key={flow}
                type={i === 0 ? 'primary' : 'default'}
                onClick={() => open(flow)}
              >
                {actions[flow].title}
              </Button>
            ))}
          </Space>
        </div>
        <Table<LedgerRow>
          size="middle"
          rowKey="id"
          loading={loading}
          dataSource={shown}
          scroll={{ x: 720 }}
          pagination={
            shown.length > 12 ? { pageSize: 12, showSizeChanger: false } : false
          }
          rowSelection={
            tab === 'rates' && !search
              ? {
                  selectedRowKeys: checked,
                  onChange: (keys) => setChecked(keys.map(String)),
                  preserveSelectedRowKeys: false,
                }
              : undefined
          }
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={search ? '没有匹配的执行记录' : '当前暂无记录'}
              />
            ),
          }}
          columns={[
            {
              title: '记录 / 业务关联',
              render: (_, r) => (
                <div className="td-id">
                  <button onClick={() => showDetail(r)}>{r.title}</button>
                  <small>{r.summary}</small>
                </div>
              ),
            },
            {
              title: '事项',
              render: (_, r) => names[r.kind] || r.kind,
              width: 105,
            },
            {
              title: '状态',
              render: (_, r) => (
                <Tag color={stateColor(r.status)}>{r.status}</Tag>
              ),
              width: 100,
            },
            {
              title:
                tab === 'free'
                  ? '末个免费日'
                  : tab === 'freeBills'
                    ? '预计 / 实际'
                    : section === 'logistics'
                      ? '截止 / 交期'
                      : '金额 / 未核销',
              render: (_, r) =>
                r.kind === 'freeTime' ? (
                  <div className="td-id">
                    <strong>
                      {section === 'logistics'
                        ? val(r.detail.last_free) || '待起算节点'
                        : val(r.detail.currency) +
                          ' ' +
                          (val(r.detail.estimated) || '0')}
                    </strong>
                    <small>
                      {section === 'logistics'
                        ? val(r.detail.stop_event) +
                          '止计 · ' +
                          (val(r.detail.charge_days) || '0') +
                          ' 个收费日'
                        : '实际 ' + (val(r.detail.actual_charge) || '待核对')}
                    </small>
                  </div>
                ) : section === 'logistics' ? (
                  local(
                    val(r.detail.dueAt) ||
                      val(r.detail.expected) ||
                      val(r.detail.expires),
                  ) || '—'
                ) : (
                  [
                    val(r.detail.currency),
                    val(r.detail.amount),
                    r.detail.balance !== undefined
                      ? ' / ' + val(r.detail.balance)
                      : '',
                  ]
                    .join(' ')
                    .trim() || '—'
                ),
            },
            {
              title: '操作',
              width: ['free', 'freeBills'].includes(tab) ? 160 : 75,
              render: (_, r) =>
                r.kind === 'freeTime' &&
                rowActions(r, section).some((f) => f !== 'freeDeadline') ? (
                  <Space size={2}>
                    <Button
                      type="link"
                      size="small"
                      onClick={() => open(rowActions(r, section)[0], r)}
                    >
                      {actions[rowActions(r, section)[0]].title}
                    </Button>
                    <Button
                      type="link"
                      size="small"
                      onClick={() => showDetail(r)}
                    >
                      详情
                    </Button>
                  </Space>
                ) : (
                  <Button
                    type="link"
                    size="small"
                    onClick={() => showDetail(r)}
                  >
                    详情
                  </Button>
                ),
            },
          ]}
        />
      </div>
      <Drawer
        open={!!recordId}
        title={detail ? names[detail.kind] + '详情' : '记录详情'}
        onClose={() => showDetail(null)}
        width="min(600px, 100vw)"
      >
        {recordId &&
          !detail &&
          (loading ? (
            <Spin aria-label="正在加载记录" />
          ) : error ? (
            <Alert
              type="error"
              showIcon
              message={error}
              action={<Button onClick={load}>重试</Button>}
            />
          ) : (
            <Empty description="记录不存在或当前账户无权查看">
              <Button onClick={() => showDetail(null)}>返回列表</Button>
            </Empty>
          ))}
        {detail && (
          <>
            <h2>{detail.title}</h2>
            <p className="td-context">{detail.summary}</p>
            <Tag color={stateColor(detail.status)}>{detail.status}</Tag>
            {detail.kind === 'freeTime' && (
              <div className="td-free-summary">
                <span>
                  末个免费日{' '}
                  <b>{val(detail.detail.last_free) || '待起算节点'}</b>
                </span>
                <span>
                  预计{' '}
                  <b>
                    {val(detail.detail.currency)}{' '}
                    {val(detail.detail.estimated) || '0'}
                  </b>
                </span>
                <span>
                  停止计费 <b>{val(detail.detail.stop_event)}</b>
                </span>
              </div>
            )}
            <DetailView d={detail.detail} />
            <Space wrap>
              {rowActions(detail, section).map((f, i) => (
                <Button
                  key={f}
                  type={i === 0 ? 'primary' : 'default'}
                  onClick={() => open(f, detail)}
                >
                  {actions[f].title}
                </Button>
              ))}
            </Space>
          </>
        )}
      </Drawer>
      <Modal
        open={comparing}
        title="同口径运价比选"
        width={680}
        footer={<Button onClick={() => setComparing(false)}>关闭</Button>}
        onCancel={() => setComparing(false)}
      >
        {selected.length > 0 && !sameRateBasis(selected) && (
          <Alert
            type="warning"
            message="航线、服务范围、货类或计费口径不同，请先向货代核对后比较。"
            showIcon
          />
        )}
        {selected
          .toSorted(
            (a, b) => Number(a.detail.totalCny) - Number(b.detail.totalCny),
          )
          .map((r) => (
            <div className="td-compare" key={r.id}>
              <div>
                <strong>{r.title}</strong>
                <small>
                  {r.summary} · 有效至 {val(r.detail.expires)}
                </small>
              </div>
              <b>CNY {val(r.detail.totalCny)}</b>
              {r.status === '有效' && (
                <Button
                  onClick={() => {
                    setComparing(false)
                    open('batch', r)
                  }}
                >
                  采用此报价
                </Button>
              )}
            </div>
          ))}
      </Modal>
      <Drawer
        title={active.name + ' · 流程指南'}
        open={help}
        onClose={() => setHelp(false)}
        width="min(510px, 100vw)"
      >
        <p>
          <a
            href={
              '/library?' +
              new URLSearchParams({
                q: section === 'finance' ? '收付与退税' : '物流与交付',
              })
            }
          >
            查阅本环节知识文章
          </a>
        </p>
        <ol className="td-guide">
          {transportGuides[tab].steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <Button
          icon={<ArrowDownToLine size={15} />}
          onClick={() =>
            downloadTransportGuide(active.name, transportGuides[tab])
          }
        >
          下载中英双语模板
        </Button>
        {tab === 'bank' && (
          <Button type="link" onClick={csvExample}>
            下载可导入的银行 CSV
          </Button>
        )}
      </Drawer>
      {editor && (
        <EditorModal
          key={editor.flow + (editor.row?.id || '')}
          {...{ editor, rows, data, section, done }}
          close={() => setEditor(null)}
        />
      )}
    </section>
  )
}
