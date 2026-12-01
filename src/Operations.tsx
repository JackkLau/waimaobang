import { canRecord } from './teamApi'
import { useEffect, useRef, useState } from 'react'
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
  Table,
  message,
} from 'antd'
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Download,
  FileText,
  Inbox,
  MapPin,
  MessageSquare,
  PackageCheck,
  Plus,
  Search,
  Ship,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { FormItemProps, InputProps, TableColumnType } from 'antd'
import type { LucideIcon } from 'lucide-react'
import { api, errorMessage } from './api'
import type {
  Inquiry,
  OperationalPage,
  Order,
  Product,
  RouteAction,
  Shipment,
  ShipmentStatus,
} from './types'
import { isPageRow, rowsForPage, searchFields } from './operations-types'
import type {
  BusinessRow,
  DomainRow,
  Editor,
  EntryProps,
  EntryValues,
  OperationsProps,
  OptionalId,
  RecordByPage,
  Screen,
} from './operations-types'
import { downloadQuote } from './quoteCsv'
import './operations.css'

const screens: Record<OperationalPage, Screen> = {
  customers: {
    title: '客户管理',
    noun: '客户',
    list: '客户档案',
    add: '新增客户',
    subtitle: '集中管理海外客户、业务往来与跟进记录。',
    icon: Building2,
    search: '搜索公司、联系人或邮箱',
  },
  inquiries: {
    title: '询盘管理',
    noun: '询盘',
    list: '询盘列表',
    add: '登记询盘',
    subtitle: '归集采购需求，从客户询价跟进到正式报价。',
    icon: Inbox,
    search: '搜索客户、商品或询盘内容',
  },
  quotes: {
    title: '报价管理',
    noun: '报价',
    list: '报价记录',
    add: '创建报价',
    subtitle: '核对商品价格与贸易条件，将确认的报价转为订单。',
    icon: FileText,
    search: '搜索客户、商品或报价编号',
  },
  orders: {
    title: '订单管理',
    noun: '订单',
    list: '销售订单',
    add: '从报价生成订单',
    subtitle: '按订单查看成交明细、运输进度与收款余额。',
    icon: ClipboardList,
    search: '搜索订单号、客户或商品',
  },
  shipments: {
    title: '物流追踪',
    noun: '运单',
    list: '运单列表',
    add: '登记运单',
    subtitle: '按运单跟踪运输节点、起讫地点与交付异常。',
    icon: Ship,
    search: '搜索运单号、承运商或地点',
  },
  payments: {
    title: '收款管理',
    noun: '收款',
    list: '收款流水',
    add: '登记收款',
    subtitle: '核对订单应收余额，按实际到账分次登记收款。',
    icon: CircleDollarSign,
    search: '搜索交易流水、订单或客户',
  },
}
const labels: Record<string, string> = {
  new: '待报价',
  quoted: '已报价',
  converted: '已转订单',
  draft: '待转订单',
  confirmed: '已确认',
  in_transit: '运输中',
  delivered: '已签收',
  booked: '已订舱',
  picked_up: '已揽收',
  customs: '清关中',
  exception: '运输异常',
}
const eventOptions = [
  'booked',
  'picked_up',
  'in_transit',
  'customs',
  'delivered',
  'exception',
].map((value) => ({ value, label: labels[value] }))
function isShipmentStatus(value: string | undefined): value is ShipmentStatus {
  return eventOptions.some((option) => option.value === value)
}
function saveEntry(page: OperationalPage, editor: Editor, values: EntryValues) {
  function text(value: string | null | undefined, label: string) {
    const normalized = value?.trim()
    if (!normalized) throw new Error('请填写' + label)
    return normalized
  }
  function number(value: number | undefined, label: string) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
      throw new Error('请填写有效的' + label)
    return value
  }
  if (editor.type === 'note')
    return api(`/api/customers/${encodeURIComponent(editor.id)}/notes`, {
      text: text(values.text, '跟进内容'),
    })
  if (editor.type === 'event') {
    if (!isShipmentStatus(values.status)) throw new Error('请选择物流状态')
    const occurredAt = new Date(text(values.occurredAt, '发生时间'))
    if (!Number.isFinite(occurredAt.getTime()))
      throw new Error('请输入有效的发生时间')
    return api(`/api/shipments/${encodeURIComponent(editor.id)}/events`, {
      status: values.status,
      location: text(values.location, '事件地点'),
      occurredAt: occurredAt.toISOString(),
    })
  }
  if (editor.type === 'convert' || page === 'orders') {
    const quoteId = editor.id || text(values.quoteId, '成交报价')
    return api(`/api/quotes/${encodeURIComponent(quoteId)}/order`, {
      acceptedBy: values.acceptedBy,
      evidence: values.evidence,
      delivery: values.delivery,
      paymentTerms: values.paymentTerms,
    })
  }
  switch (page) {
    case 'customers':
    case 'inquiries': {
      const contact = {
        company: text(values.company, '公司名称'),
        contact: text(values.contact, '联系人'),
        email: text(values.email, '联系邮箱'),
        country: text(values.country, '国家或地区'),
      }
      if (page === 'customers') return api('/api/customers', contact)
      return api('/api/inquiries', {
        ...contact,
        productId: text(values.productId, '商品'),
        quantity: number(values.quantity, '采购数量'),
        message: values.message?.trim() || '',
      })
    }
    case 'quotes':
      return api('/api/quotes', {
        customerId: text(values.customerId, '客户'),
        inquiryId: values.inquiryId?.trim() || undefined,
        productId: text(values.productId, '商品'),
        quantity: number(values.quantity, '数量'),
        unitPrice: number(values.unitPrice, '单价'),
        currency: text(values.currency, '币种'),
        terms: values.terms?.trim() || '',
      })
    case 'shipments':
      return api('/api/shipments', {
        orderId: text(values.orderId, '订单'),
        trackingNo: text(values.trackingNo, '运单号'),
        carrier: text(values.carrier, '承运商'),
        origin: text(values.origin, '起运地'),
        destination: text(values.destination, '目的地'),
        quantity: number(values.quantity, '本次发货数量'),
      })
    case 'payments':
      return api('/api/payments', {
        orderId: text(values.orderId, '订单'),
        amount: number(values.amount, '到账金额'),
        reference: text(values.reference, '交易流水号'),
      })
  }
}
const cash = (amount: number | undefined, currency: string | undefined) => {
  if (amount == null) return '—'
  const number = Number(amount).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return (currency || '') + ' ' + number
}
const fmtDate = (raw: string | number | Date | undefined, time = false) => {
  if (!raw) return '—'
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return String(raw)
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-')
  return time
    ? day + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
    : day
}
const localNow = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19)
}
const preferredName = (product: Product | undefined) =>
  product?.nameZh || product?.name || '未指定商品'
const codeOf = (row: { id: string; code?: string } | undefined) =>
  row?.code || row?.id || '—'
function remainingQuantity(order: Order | undefined, shipments: Shipment[]) {
  if (!order) return 0
  const assigned = shipments.filter((row) => row.orderId === order.id)
  // Earlier records represent whole-order shipments and have no quantity field.
  if (assigned.some((row) => row.quantity == null)) return 0
  return Math.max(
    0,
    Number(order.quantity) -
      assigned.reduce((total, row) => total + Number(row.quantity), 0),
  )
}
const balanceOf = (order?: Order) =>
  order
    ? (Math.round(order.total * 100) - Math.round(order.paidTotal * 100)) / 100
    : 0
const requiredText = [
  { required: true, whitespace: true, message: '请填写此项' },
]
const requiredChoice = [{ required: true, message: '请选择此项' }]
const requiredNumber = [{ required: true, message: '请填写金额或数量' }]
const option = (value: string, label: string) => ({ value, label })
const chooseProps = {
  showSearch: true,
  optionFilterProp: 'label',
  placeholder: '请选择',
  notFoundContent: '没有匹配记录',
}
const blank = '—'
function Status({ value }: { value: string }) {
  return (
    <span className={'ops-status ops-status-' + value}>
      <i aria-hidden="true" />
      {labels[value] || value || '待更新'}
    </span>
  )
}
function field(title: string, content: ReactNode) {
  return (
    <div className="ops-field" key={title}>
      <dt>{title}</dt>
      <dd>{content ?? blank}</dd>
    </div>
  )
}
function Records({
  title,
  entries,
  empty,
  glyph: Glyph,
}: {
  title: string
  entries: ReactNode[]
  empty: string
  glyph: LucideIcon
}) {
  return (
    <section className="ops-records">
      <h3>
        <Glyph size={17} />
        {title}
      </h3>
      {entries.length ? (
        <ul>
          {entries.map((entry, i) => (
            <li key={i}>{entry}</li>
          ))}
        </ul>
      ) : (
        <p>{empty}</p>
      )}
    </section>
  )
}
function TextField({
  name,
  label,
  rules = requiredText,
  ...props
}: InputProps & {
  name: keyof EntryValues
  label: string
  rules?: FormItemProps['rules']
}) {
  return (
    <Form.Item name={name} label={label} rules={rules}>
      <Input maxLength={180} {...props} />
    </Form.Item>
  )
}
function BasicContactFields() {
  return (
    <>
      <TextField
        name="company"
        label="公司名称"
        placeholder="客户的完整公司名称"
      />
      <div className="ops-form-cols">
        <TextField
          name="contact"
          label="联系人"
          maxLength={120}
          placeholder="姓名"
        />
        <TextField
          name="country"
          label="国家 / 地区"
          maxLength={100}
          placeholder="例如：德国"
        />
      </div>
      <TextField
        name="email"
        label="联系邮箱"
        type="email"
        maxLength={254}
        placeholder="name@company.com"
        rules={[
          ...requiredText,
          { type: 'email', message: '请输入有效邮箱地址' },
        ]}
      />
    </>
  )
}
function NoteField({
  name,
  label,
  placeholder,
  required = true,
  maxLength = 4000,
}: {
  name: keyof EntryValues
  label: string
  placeholder: string
  required?: boolean
  maxLength?: number
}) {
  return (
    <Form.Item name={name} label={label} rules={required ? requiredText : []}>
      <Input.TextArea
        autoSize={{ minRows: 3, maxRows: 8 }}
        maxLength={maxLength}
        placeholder={placeholder}
      />
    </Form.Item>
  )
}
function Panel({
  role,
  page,
  data,
  products = [],
  refresh,
  guide,
  navigate,
  action,
  clearAction,
}: OperationsProps) {
  const writable = canRecord(role, page)
  const meta = screens[page]
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [current, setCurrent] = useState(1)
  const detailId = action?.type === 'detail' ? action.id : null
  const openRecord = (id: string) => navigate(page, { type: 'detail', id })
  const [requestedEditor, setEditor] = useState<Editor | null>(null)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [syncIssue, setSyncIssue] = useState(false)
  const [notice, noticeHolder] = message.useMessage()
  const busy = useRef(false)
  const seen = useRef<RouteAction | null>(null)
  const state = data
  const rows = rowsForPage(state, page)
  const customer = (id: OptionalId) =>
    state.customers.find((row) => row.id === id)
  const product = (id: OptionalId) => products.find((row) => row.id === id)
  const order = (id: OptionalId) => state.orders.find((row) => row.id === id)
  const inquiry = (id: OptionalId) =>
    state.inquiries.find((row) => row.id === id)
  const linkedOrder = (row: DomainRow) =>
    'orderId' in row ? order(row.orderId) : undefined
  const relatedCustomer = (row: DomainRow) =>
    customer(
      'customerId' in row ? row.customerId : linkedOrder(row)?.customerId,
    )
  const relatedProduct = (row: DomainRow) =>
    product('productId' in row ? row.productId : linkedOrder(row)?.productId)
  const company = (row: DomainRow) =>
    relatedCustomer(row)?.company || '未指定客户'
  const itemName = (row: DomainRow) => preferredName(relatedProduct(row))
  const quoteOrder = (id: string) =>
    state.orders.find((row) => row.quoteId === id)
  const show = (target: OperationalPage, id: OptionalId) => {
    if (!id) return
    navigate(target, { type: 'detail', id })
  }
  const detail = rows.find((row) => row.id === detailId)
  const editor =
    writable &&
    (requestedEditor?.type === 'create'
      ? !detailId
      : !!detail && requestedEditor?.id === detail.id)
      ? requestedEditor
      : null
  useEffect(() => {
    if (requestedEditor && !editor) setEditor(null)
  }, [requestedEditor, editor])
  const detailUnit = detail ? relatedProduct(detail)?.unit : undefined
  const openEditor = (next: Editor = { type: 'create' }) => {
    if (!writable || busy.current) return
    setFailure('')
    setEditor(next)
  }
  useEffect(() => {
    if (!action || action === seen.current) return
    seen.current = action
    if (action.type === 'create') {
      openEditor({
        type: 'create',
        inquiryId: action.inquiryId,
        orderId: action.orderId,
      })
      clearAction?.()
    }
  }, [action, clearAction])
  const closeEditor = () => setEditor(null)
  const retryRefresh = async () => {
    try {
      await refresh()
      setSyncIssue(false)
    } catch {
      setSyncIssue(true)
    }
  }
  const save = async (values: EntryValues) => {
    if (busy.current || !editor) return
    const submittedFrom = location.href
    busy.current = true
    setSaving(true)
    setFailure('')
    try {
      const result = await saveEntry(page, editor, values)
      setEditor(null)
      await retryRefresh()
      if (location.href !== submittedFrom) return
      const success: Record<Editor['type'], string> = {
        create: page === 'orders' ? '已生成销售订单' : '已保存' + meta.noun,
        note: '已保存跟进记录',
        event: '已更新物流轨迹',
        convert: '已生成销售订单',
      }
      notice.success(success[editor.type])
      if (editor.type === 'convert' && result?.id)
        navigate('orders', { type: 'detail', id: result.id })
      else if (editor.type === 'create' && result?.id) {
        setFilter('')
        setQuery('')
        setCurrent(1)
        openRecord(result.id)
      }
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      busy.current = false
      setSaving(false)
    }
  }
  const linked = (target: OperationalPage, id: OptionalId, title?: string) =>
    id ? (
      <button
        type="button"
        className="ops-link"
        onClick={() => show(target, id)}
      >
        {title || id}
        <ChevronRight size={13} />
      </button>
    ) : (
      blank
    )
  const detailLinks = <T extends DomainRow>(
    target: OperationalPage,
    list: T[],
    getText: (row: T) => string,
  ) => list.map((row) => linked(target, row.id, getText(row)))
  const stateOf = (row: BusinessRow) =>
    row.kind === 'customers'
      ? row.country
      : row.kind === 'payments'
        ? row.currency
        : row.status
  const filters = [...new Set(rows.map(stateOf).filter(Boolean))]
  const searchText = query.trim().toLocaleLowerCase()
  const filtered = rows
    .filter(
      (row) =>
        (!filter || stateOf(row) === filter) &&
        (!searchText ||
          [
            row.id,
            ...searchFields(row),
            codeOf(linkedOrder(row)),
            company(row),
            itemName(row),
            'status' in row && labels[row.status],
          ]
            .filter(Boolean)
            .join(' ')
            .toLocaleLowerCase()
            .includes(searchText)),
    )
    .sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
    )
  const rowLink = (row: BusinessRow, title: string, secondary?: string) => (
    <div className="ops-ident">
      <button
        className="ops-main-link"
        type="button"
        onClick={() => openRecord(row.id)}
      >
        {title}
      </button>
      {secondary && <small>{secondary}</small>}
    </div>
  )
  const col = (
    title: string,
    render: (row: BusinessRow) => ReactNode,
    width: number,
  ): TableColumnType<BusinessRow> => ({
    title,
    key: title,
    align: ['总金额', '订单金额', '待收余额', '到账金额', '采购数量'].includes(
      title,
    )
      ? 'right'
      : 'left',
    render: (_, row) => render(row),
    width,
  })
  const pageColumn = <K extends OperationalPage>(
    kind: K,
    title: string,
    render: (row: RecordByPage[K]) => ReactNode,
    width: number,
  ) => col(title, (row) => (isPageRow(row, kind) ? render(row) : null), width)
  const statusCol = col(
    '状态',
    (r) => <Status value={'status' in r ? r.status : ''} />,
    106,
  )
  const dateCol = col(
    '创建日期',
    (r) => <span className="ops-mono">{fmtDate(r.createdAt)}</span>,
    126,
  )
  const columns = {
    customers: [
      pageColumn(
        'customers',
        '客户名称',
        (r) => rowLink(r, r.company, r.country),
        210,
      ),
      pageColumn('customers', '联系人', (r) => r.contact || blank, 112),
      pageColumn('customers', '联系邮箱', (r) => r.email || blank, 195),
      pageColumn(
        'customers',
        '跟进记录',
        (r) => (r.notes?.length || 0) + ' 条',
        100,
      ),
      dateCol,
    ],
    inquiries: [
      pageColumn(
        'inquiries',
        '客户 / 询盘',
        (r) => rowLink(r, company(r), codeOf(r)),
        197,
      ),
      pageColumn('inquiries', '意向商品', itemName, 164),
      pageColumn(
        'inquiries',
        '采购数量',
        (r) => Number(r.quantity).toLocaleString('zh-CN'),
        100,
      ),
      statusCol,
      dateCol,
    ],
    quotes: [
      pageColumn(
        'quotes',
        '报价编号 / 客户',
        (r) => rowLink(r, codeOf(r), company(r)),
        204,
      ),
      pageColumn('quotes', '报价商品', itemName, 160),
      pageColumn(
        'quotes',
        '总金额',
        (r) => cash(r.quantity * r.unitPrice, r.currency),
        145,
      ),
      statusCol,
      dateCol,
    ],
    orders: [
      pageColumn(
        'orders',
        '订单号 / 客户',
        (r) => rowLink(r, codeOf(r), company(r)),
        200,
      ),
      pageColumn('orders', '成交商品', itemName, 154),
      pageColumn('orders', '订单金额', (r) => cash(r.total, r.currency), 142),
      pageColumn(
        'orders',
        '待收余额',
        (r) => cash(balanceOf(r), r.currency),
        142,
      ),
      statusCol,
    ],
    shipments: [
      pageColumn(
        'shipments',
        '运单号 / 承运商',
        (r) => rowLink(r, r.trackingNo, r.carrier),
        180,
      ),
      pageColumn(
        'shipments',
        '起运地 → 目的地',
        (r) => (
          <span>
            {r.origin || blank} → {r.destination || blank}
          </span>
        ),
        205,
      ),
      pageColumn(
        'shipments',
        '销售订单',
        (r) => linked('orders', r.orderId, codeOf(linkedOrder(r))),
        170,
      ),
      statusCol,
    ],
    payments: [
      pageColumn(
        'payments',
        '收款流水号',
        (r) => rowLink(r, r.reference || codeOf(r), company(r)),
        190,
      ),
      pageColumn(
        'payments',
        '销售订单',
        (r) => linked('orders', r.orderId, codeOf(linkedOrder(r))),
        173,
      ),
      pageColumn(
        'payments',
        '到账金额',
        (r) => (
          <strong className="ops-amount">
            {cash(r.amount, r.currency || linkedOrder(r)?.currency)}
          </strong>
        ),
        148,
      ),
      pageColumn('payments', '登记日期', (r) => fmtDate(r.createdAt), 126),
    ],
  }[page]
  columns.push(
    col(
      '操作',
      (r) => (
        <button
          type="button"
          className="ops-link"
          onClick={() => openRecord(r.id)}
        >
          查看
          <ChevronRight size={13} />
        </button>
      ),
      78,
    ),
  )
  return (
    <section className="ops-page">
      {noticeHolder}
      <header className="ops-heading">
        <div>
          <h1>{meta.title}</h1>
          <p>{meta.subtitle}</p>
        </div>
        <div className="ops-actions">
          {page === 'customers' && writable && (
            <Button
              onClick={() =>
                navigate('acquisition', {
                  type: 'detail',
                  acquisitionTab: 'contacts',
                })
              }
            >
              客户通讯录
            </Button>
          )}
          <Button icon={<BookOpen size={16} />} onClick={() => guide(page)}>
            流程指南
          </Button>
          <Button
            type="primary"
            icon={<Plus size={16} />}
            disabled={!writable}
            onClick={() => openEditor()}
          >
            {meta.add}
          </Button>
        </div>
      </header>
      {detailId && !detail && (
        <Alert
          type="warning"
          showIcon
          message="这条记录当前不可用，请检查链接或客户归属。"
          action={
            <Button size="small" onClick={clearAction}>
              返回列表
            </Button>
          }
        />
      )}
      {syncIssue && (
        <Alert
          type="warning"
          showIcon
          message="记录已保存，列表暂未刷新。"
          action={
            <Button size="small" onClick={retryRefresh}>
              重新加载
            </Button>
          }
        />
      )}
      <section className="ops-list" aria-label={meta.list}>
        <div className="ops-list-head">
          <div className="ops-list-title">
            <meta.icon size={19} />
            <h2>{meta.list}</h2>
            <span>{rows.length}</span>
          </div>
          <div className="ops-filters">
            <Input
              allowClear
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setCurrent(1)
              }}
              prefix={<Search size={15} />}
              placeholder={meta.search}
              aria-label={meta.search}
            />
            <Select
              aria-label="筛选记录"
              value={filter}
              onChange={(v) => {
                setFilter(v)
                setCurrent(1)
              }}
              options={[
                option(
                  '',
                  page === 'customers'
                    ? '全部地区'
                    : page === 'payments'
                      ? '全部币种'
                      : '全部状态',
                ),
                ...filters.map((v) => option(v, labels[v] || v)),
              ]}
            />
          </div>
        </div>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filtered}
          size="middle"
          scroll={{ x: page === 'orders' ? 860 : 720 }}
          pagination={
            filtered.length > 10
              ? {
                  current,
                  pageSize: 10,
                  onChange: setCurrent,
                  showSizeChanger: false,
                }
              : false
          }
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  rows.length
                    ? '没有符合条件的记录'
                    : '暂无' + meta.noun + '记录'
                }
              >
                {rows.length ? (
                  <Button
                    onClick={() => {
                      setQuery('')
                      setFilter('')
                    }}
                  >
                    清除筛选
                  </Button>
                ) : (
                  <Button disabled={!writable} onClick={() => openEditor()}>
                    {meta.add}
                  </Button>
                )}
              </Empty>
            ),
          }}
        />
        <div className="ops-table-end">
          共 {filtered.length} 条{meta.noun}记录
        </div>
      </section>
      <Drawer
        title={meta.noun + '详情'}
        width="min(540px, 100vw)"
        open={!!detailId && !editor}
        onClose={clearAction}
        className="ops-drawer"
      >
        {detail ? (
          <>
            <div className="ops-detail-top">
              <span className="ops-detail-symbol">
                <meta.icon size={25} />
              </span>
              <div>
                <h2>
                  {detail.kind === 'customers'
                    ? detail.company
                    : detail.kind === 'shipments'
                      ? detail.trackingNo
                      : detail.kind === 'payments'
                        ? detail.reference
                        : codeOf(detail)}
                </h2>
                <p>
                  {detail.kind === 'customers'
                    ? detail.country
                    : company(detail)}
                </p>
              </div>
              {'status' in detail && <Status value={detail.status} />}
            </div>
            <dl className="ops-facts">
              {detail.kind === 'customers' && (
                <>
                  {field('联系人', detail.contact)}
                  {field('联系邮箱', detail.email)}
                  {field('国家 / 地区', detail.country)}
                </>
              )}
              {(detail.kind === 'inquiries' ||
                detail.kind === 'quotes' ||
                detail.kind === 'orders') && (
                <>
                  {field(
                    '客户',
                    linked('customers', detail.customerId, company(detail)),
                  )}
                  {field('商品', itemName(detail))}
                  {field(
                    '数量',
                    Number(detail.quantity).toLocaleString('zh-CN') +
                      (detailUnit ? ' ' + detailUnit : ''),
                  )}
                </>
              )}
              {detail.kind === 'inquiries' && field('采购需求', detail.message)}
              {detail.kind === 'quotes' && (
                <>
                  {field('报价单价', cash(detail.unitPrice, detail.currency))}
                  {field(
                    '报价总额',
                    cash(detail.quantity * detail.unitPrice, detail.currency),
                  )}
                  {field('贸易及付款条件', detail.terms)}
                  {detail.inquiryId &&
                    field('来源询盘', linked('inquiries', detail.inquiryId))}
                </>
              )}
              {detail.kind === 'orders' && (
                <>
                  {field(
                    '已安排发运',
                    (
                      detail.quantity -
                      remainingQuantity(detail, state.shipments)
                    ).toLocaleString('zh-CN'),
                  )}
                  {field(
                    '剩余可发数量',
                    remainingQuantity(detail, state.shipments).toLocaleString(
                      'zh-CN',
                    ),
                  )}
                  {field('订单总额', cash(detail.total, detail.currency))}
                  {field('已收金额', cash(detail.paidTotal, detail.currency))}
                  {field('待收余额', cash(balanceOf(detail), detail.currency))}
                  {field('成交报价', linked('quotes', detail.quoteId))}
                </>
              )}
              {(detail.kind === 'shipments' || detail.kind === 'payments') &&
                field(
                  '销售订单',
                  linked('orders', detail.orderId, codeOf(linkedOrder(detail))),
                )}
              {detail.kind === 'shipments' && (
                <>
                  {field(
                    '本次发货数量',
                    detail.quantity != null
                      ? Number(detail.quantity).toLocaleString('zh-CN')
                      : '历史运单 · 按整单计',
                  )}
                  {field('承运商', detail.carrier)}
                  {field('起运地', detail.origin)}
                  {field('目的地', detail.destination)}
                </>
              )}
              {detail.kind === 'payments' && (
                <>
                  {field(
                    '到账金额',
                    cash(
                      detail.amount,
                      detail.currency || linkedOrder(detail)?.currency,
                    ),
                  )}
                  {field('交易参考号', detail.reference)}
                </>
              )}
              {field('创建时间', fmtDate(detail.createdAt, true))}
            </dl>
            <div className="ops-detail-actions">
              {detail.kind === 'customers' && writable && (
                <Button
                  onClick={() =>
                    navigate('acquisition', {
                      type: 'detail',
                      acquisitionTab: 'contacts',
                      customerId: detail.id,
                    })
                  }
                >
                  管理联系方式
                </Button>
              )}
              {detail.kind === 'customers' && writable && (
                <Button
                  type="primary"
                  icon={<MessageSquare size={15} />}
                  onClick={() => openEditor({ type: 'note', id: detail.id })}
                >
                  添加跟进记录
                </Button>
              )}
              {detail.kind === 'inquiries' &&
                writable &&
                detail.status !== 'converted' && (
                  <Button
                    type="primary"
                    onClick={() =>
                      navigate('quotes', {
                        type: 'create',
                        inquiryId: detail.id,
                      })
                    }
                  >
                    创建报价
                    <ArrowRight size={15} />
                  </Button>
                )}
              {detail.kind === 'quotes' &&
                writable &&
                (quoteOrder(detail.id) ? (
                  <Button
                    onClick={() => show('orders', quoteOrder(detail.id)?.id)}
                  >
                    查看销售订单
                    <ArrowRight size={15} />
                  </Button>
                ) : inquiry(detail.inquiryId)?.status === 'converted' ? (
                  <span className="ops-form-note">
                    此询盘已通过其他报价成交。
                  </span>
                ) : (
                  <Button
                    type="primary"
                    onClick={() =>
                      openEditor({ type: 'convert', id: detail.id })
                    }
                  >
                    生成销售订单
                  </Button>
                ))}
              {detail.kind === 'quotes' && (
                <Button
                  icon={<Download size={15} />}
                  onClick={() =>
                    downloadQuote(
                      detail,
                      relatedCustomer(detail),
                      relatedProduct(detail),
                      fmtDate(detail.createdAt),
                    )
                  }
                >
                  下载双语报价单
                </Button>
              )}
              {detail.kind === 'orders' && (
                <>
                  <Button
                    disabled={
                      !canRecord(role, 'shipments') ||
                      remainingQuantity(detail, state.shipments) === 0
                    }
                    onClick={() =>
                      navigate('shipments', {
                        type: 'create',
                        orderId: detail.id,
                      })
                    }
                  >
                    登记运单
                  </Button>
                  {canRecord(role, 'payments') && balanceOf(detail) > 0 && (
                    <Button
                      type="primary"
                      onClick={() =>
                        navigate('payments', {
                          type: 'create',
                          orderId: detail.id,
                        })
                      }
                    >
                      登记收款
                    </Button>
                  )}
                </>
              )}
              {detail.kind === 'shipments' && writable && (
                <Button
                  type="primary"
                  icon={<MapPin size={15} />}
                  onClick={() => openEditor({ type: 'event', id: detail.id })}
                >
                  添加物流节点
                </Button>
              )}
            </div>
            {detail.kind === 'customers' && (
              <>
                <Records
                  title="跟进记录"
                  glyph={MessageSquare}
                  empty="还没有跟进记录。"
                  entries={[...(detail.notes || [])]
                    .sort((a, b) =>
                      String(b.createdAt).localeCompare(String(a.createdAt)),
                    )
                    .map((n) => (
                      <>
                        <b>{n.text}</b>
                        <small>{fmtDate(n.createdAt, true)}</small>
                      </>
                    ))}
                />
                <Records
                  title="相关询盘"
                  glyph={Inbox}
                  empty="暂无相关询盘。"
                  entries={detailLinks(
                    'inquiries',
                    state.inquiries.filter((r) => r.customerId === detail.id),
                    (r) => itemName(r) + ' · ' + codeOf(r),
                  )}
                />
                <Records
                  title="客户订单"
                  glyph={ClipboardList}
                  empty="暂无相关订单。"
                  entries={detailLinks(
                    'orders',
                    state.orders.filter((r) => r.customerId === detail.id),
                    (r) => codeOf(r) + ' · ' + cash(r.total, r.currency),
                  )}
                />
              </>
            )}
            {detail.kind === 'inquiries' && (
              <Records
                title="关联报价"
                glyph={FileText}
                empty="这条询盘尚未生成报价。"
                entries={detailLinks(
                  'quotes',
                  state.quotes.filter((r) => r.inquiryId === detail.id),
                  (r) =>
                    codeOf(r) +
                    ' · ' +
                    cash(r.unitPrice * r.quantity, r.currency),
                )}
              />
            )}
            {detail.kind === 'orders' && (
              <>
                <Records
                  title="物流运单"
                  glyph={Ship}
                  empty="尚未登记运单。"
                  entries={detailLinks(
                    'shipments',
                    state.shipments.filter((r) => r.orderId === detail.id),
                    (r) =>
                      r.trackingNo + ' · ' + (labels[r.status] || r.status),
                  )}
                />
                {canRecord(role, 'payments') && (
                  <Records
                    title="收款明细"
                    glyph={CircleDollarSign}
                    empty="尚无收款流水。"
                    entries={detailLinks(
                      'payments',
                      state.payments.filter((r) => r.orderId === detail.id),
                      (r) =>
                        (r.reference || r.id) +
                        ' · ' +
                        cash(r.amount, r.currency),
                    )}
                  />
                )}
              </>
            )}
            {detail.kind === 'shipments' && (
              <Records
                title="运输轨迹"
                glyph={PackageCheck}
                empty="添加物流节点以开始跟踪。"
                entries={[...(detail.events || [])]
                  .sort((a, b) =>
                    String(b.occurredAt).localeCompare(String(a.occurredAt)),
                  )
                  .map((e) => (
                    <>
                      <b>
                        {labels[e.status] || e.status} ·{' '}
                        {e.location || '地点待补充'}
                      </b>
                      <small>{fmtDate(e.occurredAt, true)}</small>
                    </>
                  ))}
              />
            )}
          </>
        ) : (
          <Empty description="找不到此记录，请刷新列表后重试。">
            <Button onClick={retryRefresh}>刷新列表</Button>
          </Empty>
        )}
      </Drawer>
      {editor && (
        <EntryForm
          key={editor.type + (editor.id || '')}
          {...{
            page,
            meta,
            state,
            products,
            editor,
            closeEditor,
            saving,
            failure,
            save,
            company,
            itemName,
            order,
            inquiry,
            product,
            navigate,
          }}
        />
      )}
    </section>
  )
}

function EntryForm({
  page,
  meta,
  state,
  products,
  editor,
  closeEditor,
  saving,
  failure,
  save,
  company,
  itemName,
  order,
  inquiry,
  product,
  navigate,
}: EntryProps) {
  const [form] = Form.useForm<EntryValues>()
  const [dialogs, dialogHolder] = Modal.useModal()
  const requestClose = () => {
    if (saving) return
    if (form.isFieldsTouched())
      dialogs.confirm({
        title: '放弃未保存的内容？',
        okText: '放弃修改',
        cancelText: '继续填写',
        onOk: closeEditor,
      })
    else closeEditor()
  }
  const activeInquiry = Form.useWatch('inquiryId', form) || editor.inquiryId
  const fromInquiry = inquiry(editor.inquiryId)
  const selectedProduct = product(fromInquiry?.productId)
  const customerChoices = state.customers.map((r) =>
    option(r.id, r.company + (r.contact ? ' · ' + r.contact : '')),
  )
  const productChoices = products.map((r) =>
    option(r.id, preferredName(r) + (r.sku ? ' · ' + r.sku : '')),
  )
  const quoteChoices = state.quotes
    .filter(
      (q) =>
        q.status !== 'converted' &&
        inquiry(q.inquiryId)?.status !== 'converted' &&
        !state.orders.some((o) => o.quoteId === q.id),
    )
    .map((q) =>
      option(
        q.id,
        company(q) +
          ' · ' +
          itemName(q) +
          ' · ' +
          cash(q.unitPrice * q.quantity, q.currency) +
          ' · ' +
          codeOf(q),
      ),
    )
  const orderChoices = state.orders
    .filter((o) => {
      if (page === 'payments') return balanceOf(o) > 0
      if (page === 'shipments') return remainingQuantity(o, state.shipments) > 0
      return true
    })
    .map((o) => option(o.id, codeOf(o) + ' · ' + company(o)))
  const selectedOrderId = Form.useWatch('orderId', form) || editor.orderId
  const selectedOrder = order(selectedOrderId)
  const availableQuantity = remainingQuantity(selectedOrder, state.shipments)
  const quantity = Form.useWatch('quantity', form)
  const unitPrice = Form.useWatch('unitPrice', form)
  const currency = Form.useWatch('currency', form)
  const selectedQuoteID = Form.useWatch('quoteId', form)
  const pickedQuote = state.quotes.find(
    (q) => q.id === (editor.id || selectedQuoteID),
  )
  const title =
    {
      create: meta.add,
      note: '添加跟进记录',
      event: '添加物流节点',
      convert: '生成销售订单',
    }[editor.type] || meta.add
  const initial = {
    createdAt: undefined,
    orderId: editor.orderId,
    quantity:
      page === 'shipments' && editor.orderId
        ? remainingQuantity(order(editor.orderId), state.shipments)
        : fromInquiry?.quantity,
    customerId: fromInquiry?.customerId,
    productId: fromInquiry?.productId,
    inquiryId: editor.inquiryId,
    unitPrice: selectedProduct?.price,
    currency: selectedProduct?.currency || 'USD',
    status: 'in_transit',
    occurredAt: localNow(),
  }
  const need: { text: string; target: OperationalPage; label: string } | null =
    editor.type !== 'create'
      ? null
      : page === 'orders' && !quoteChoices.length
        ? {
            text: '请先创建一份可转单的报价。',
            target: 'quotes',
            label: '前往报价管理',
          }
        : ['shipments', 'payments'].includes(page) && !orderChoices.length
          ? {
              text:
                page === 'payments'
                  ? '当前没有待收款的订单。'
                  : '暂无可安排发运的订单，请确认订单和已安排发运的数量。',
              target: 'orders',
              label: '前往订单管理',
            }
          : page === 'quotes' && !customerChoices.length
            ? {
                text: '请先建立客户档案，再为客户报价。',
                target: 'customers',
                label: '前往客户管理',
              }
            : null
  const amounts = (
    label: string,
    name: keyof EntryValues,
    precision: number,
  ) => (
    <Form.Item label={label} name={name} rules={requiredNumber}>
      <InputNumber
        style={{ width: '100%' }}
        min={precision ? 0.01 : 1}
        precision={precision}
        max={precision ? 999999999999.99 : 100000000}
        placeholder={precision ? '0.00' : '输入数量'}
      />
    </Form.Item>
  )
  const productField = (handler?: (id: string) => void) => (
    <Form.Item name="productId" label="商品" rules={requiredChoice}>
      <Select
        {...chooseProps}
        options={productChoices}
        disabled={Boolean(activeInquiry)}
        onChange={handler}
      />
    </Form.Item>
  )
  const prefill = (q: Inquiry | undefined) => {
    if (!q) return
    const p = product(q.productId)
    form.setFieldsValue({
      customerId: q.customerId,
      productId: q.productId,
      quantity: q.quantity,
      unitPrice: p?.price,
      currency: p?.currency || 'USD',
    })
  }
  return (
    <>
      {dialogHolder}
      <Modal
        title={title}
        open
        onCancel={requestClose}
        width={520}
        maskClosable={false}
        keyboard={!saving}
        closable={!saving}
        footer={
          need
            ? [
                <Button key="close" onClick={closeEditor}>
                  关闭
                </Button>,
                <Button
                  type="primary"
                  key="go"
                  onClick={() => navigate(need.target)}
                >
                  {need.label}
                </Button>,
              ]
            : [
                <Button key="cancel" onClick={requestClose} disabled={saving}>
                  取消
                </Button>,
                <Button
                  key="save"
                  type="primary"
                  loading={saving}
                  onClick={() => form.submit()}
                >
                  {title}
                </Button>,
              ]
        }
        className="ops-modal"
      >
        {need ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={need.text} />
        ) : (
          <Form
            form={form}
            layout="vertical"
            noValidate
            initialValues={initial}
            onFinish={save}
            requiredMark
            scrollToFirstError={{ focus: true }}
            preserve={false}
          >
            {failure && (
              <Alert
                type="error"
                showIcon
                message={failure}
                className="ops-form-alert"
              />
            )}
            {editor.type === 'note' && (
              <>
                <p className="ops-form-note">
                  客户 ·{' '}
                  {state.customers.find((row) => row.id === editor.id)?.company}
                </p>
                <NoteField
                  name="text"
                  label="跟进内容"
                  placeholder="记录本次沟通、客户反馈和下次跟进安排"
                />
              </>
            )}
            {editor.type === 'event' && (
              <>
                <p className="ops-form-note">
                  运单 ·{' '}
                  {
                    state.shipments.find((row) => row.id === editor.id)
                      ?.trackingNo
                  }
                </p>
                <Form.Item
                  label="物流状态"
                  name="status"
                  rules={requiredChoice}
                >
                  <Select options={eventOptions} />
                </Form.Item>
                <TextField
                  name="location"
                  label="事件地点"
                  maxLength={160}
                  placeholder="港口、城市或交货地点"
                />
                <Form.Item
                  name="occurredAt"
                  label="发生时间（本地时间）"
                  rules={[
                    { required: true, message: '请选择发生时间' },
                    {
                      validator: (_, value) =>
                        !value || Number.isFinite(new Date(value).getTime())
                          ? Promise.resolve()
                          : Promise.reject(new Error('请输入有效日期和时间')),
                    },
                  ]}
                >
                  <Input type="datetime-local" step={1} />
                </Form.Item>
              </>
            )}
            {(editor.type === 'convert' || page === 'orders') &&
              pickedQuote?.confirmationState === 'pending' && (
                <Alert
                  type="warning"
                  message="当前版本尚待买方确认"
                  description={
                    <Button type="link" onClick={() => navigate('sales')}>
                      前往销售与商品协作，登记买方对发出版本的书面确认
                    </Button>
                  }
                />
              )}
            {(editor.type === 'convert' || page === 'orders') &&
              pickedQuote?.confirmationState === 'accepted' && (
                <Alert
                  type="success"
                  message="买方已书面确认最新报价，成交时将归档该版本。"
                />
              )}
            {editor.type === 'convert' && (
              <div className="ops-conversion">
                <CheckCircle2 size={23} />
                <div>
                  <strong>
                    {pickedQuote ? company(pickedQuote) : '成交报价'}
                  </strong>
                  <p>
                    {pickedQuote
                      ? itemName(pickedQuote) +
                        ' · ' +
                        cash(
                          pickedQuote.unitPrice * pickedQuote.quantity,
                          pickedQuote.currency,
                        )
                      : ''}
                  </p>
                  <p>确认成交后将按这份报价的商品、数量和金额建立销售订单。</p>
                </div>
              </div>
            )}
            {(editor.type === 'convert' || page === 'orders') &&
              pickedQuote?.confirmationState === 'manual' && (
                <>
                  <Form.Item
                    label="买方确认人"
                    name="acceptedBy"
                    rules={requiredText}
                  >
                    <Input maxLength={120} />
                  </Form.Item>
                  <Form.Item
                    label="采购单号或书面确认凭据"
                    name="evidence"
                    rules={requiredText}
                  >
                    <Input maxLength={500} />
                  </Form.Item>
                  <Form.Item
                    label="约定交期"
                    name="delivery"
                    rules={requiredText}
                  >
                    <Input maxLength={300} />
                  </Form.Item>
                  <Form.Item
                    label="确认的付款安排"
                    name="paymentTerms"
                    rules={requiredText}
                  >
                    <Input maxLength={600} />
                  </Form.Item>
                </>
              )}
            {editor.type === 'create' && (
              <>
                {page === 'customers' && <BasicContactFields />}
                {page === 'inquiries' && (
                  <>
                    {customerChoices.length > 0 && (
                      <Form.Item label="从已有客户填写">
                        <Select
                          {...chooseProps}
                          allowClear
                          options={customerChoices}
                          placeholder="选择已有客户，或直接填写下方信息"
                          onChange={(id) => {
                            const c = state.customers.find((r) => r.id === id)
                            if (c)
                              form.setFieldsValue({
                                company: c.company,
                                contact: c.contact,
                                email: c.email,
                                country: c.country,
                              })
                          }}
                        />
                      </Form.Item>
                    )}
                    <BasicContactFields />
                    {productField()}
                    {amounts('采购数量', 'quantity', 0)}
                    <NoteField
                      name="message"
                      label="采购需求"
                      required={false}
                      placeholder="记录规格、交付地点、期望交期等采购要求"
                    />
                  </>
                )}
                {page === 'quotes' && (
                  <>
                    <Form.Item label="来源询盘" name="inquiryId">
                      <Select
                        {...chooseProps}
                        allowClear={!fromInquiry}
                        disabled={Boolean(fromInquiry)}
                        placeholder="直接报价，或关联现有询盘"
                        options={state.inquiries
                          .filter((q) => q.status !== 'converted')
                          .map((q) =>
                            option(
                              q.id,
                              company(q) +
                                ' · ' +
                                itemName(q) +
                                ' · ' +
                                codeOf(q),
                            ),
                          )}
                        onChange={(id) => prefill(inquiry(id))}
                      />
                    </Form.Item>
                    <Form.Item
                      name="customerId"
                      label="客户"
                      rules={requiredChoice}
                    >
                      <Select
                        {...chooseProps}
                        options={customerChoices}
                        disabled={Boolean(activeInquiry)}
                      />
                    </Form.Item>
                    {productField((id) => {
                      const p = product(id)
                      form.setFieldsValue({
                        unitPrice: p?.price,
                        currency: p?.currency || 'USD',
                      })
                    })}
                    <div className="ops-form-cols">
                      {amounts('数量', 'quantity', 0)}
                      {amounts('单价', 'unitPrice', 2)}
                    </div>
                    <Form.Item
                      label="币种"
                      name="currency"
                      rules={requiredChoice}
                    >
                      <Select
                        options={[
                          ...new Set([
                            'USD',
                            'EUR',
                            'CNY',
                            'GBP',
                            'HKD',
                            'AUD',
                            'CAD',
                            'JPY',
                            ...products.map((p) => p.currency).filter(Boolean),
                          ]),
                        ].map((c) => option(c, c))}
                      />
                    </Form.Item>
                    <NoteField
                      name="terms"
                      label="贸易及付款条件"
                      required={false}
                      maxLength={800}
                      placeholder="例如：FOB Shanghai，30% 订金，余款发货前付清"
                    />
                    {quantity !== undefined &&
                      unitPrice !== undefined &&
                      quantity > 0 &&
                      unitPrice > 0 && (
                        <div className="ops-form-total">
                          <span>报价总额</span>
                          <strong>
                            {cash(quantity * unitPrice, currency)}
                          </strong>
                        </div>
                      )}
                  </>
                )}
                {page === 'orders' && (
                  <>
                    <Form.Item
                      name="quoteId"
                      label="成交报价"
                      rules={requiredChoice}
                    >
                      <Select {...chooseProps} options={quoteChoices} />
                    </Form.Item>
                    <p className="ops-form-note">
                      核对客户、商品和金额后生成销售订单。
                    </p>
                  </>
                )}
                {['shipments', 'payments'].includes(page) && (
                  <Form.Item
                    name="orderId"
                    label="销售订单"
                    rules={requiredChoice}
                  >
                    <Select
                      {...chooseProps}
                      options={orderChoices}
                      disabled={Boolean(editor.orderId)}
                      onChange={(id) => {
                        if (page === 'shipments')
                          form.setFieldValue(
                            'quantity',
                            remainingQuantity(order(id), state.shipments),
                          )
                      }}
                    />
                  </Form.Item>
                )}
                {page === 'shipments' && (
                  <>
                    {selectedOrder && (
                      <div className="ops-form-total">
                        <span>订单剩余可发数量</span>
                        <strong>
                          {availableQuantity.toLocaleString('zh-CN')}
                        </strong>
                      </div>
                    )}
                    <Form.Item
                      label="本次发货数量"
                      name="quantity"
                      rules={[
                        ...requiredNumber,
                        {
                          validator: (_, value) =>
                            value == null ||
                            (Number.isInteger(value) &&
                              value > 0 &&
                              value <= availableQuantity)
                              ? Promise.resolve()
                              : Promise.reject(
                                  new Error(
                                    '发货数量须为正整数，且不能超过订单剩余可发数量',
                                  ),
                                ),
                        },
                      ]}
                    >
                      <InputNumber
                        style={{ width: '100%' }}
                        disabled={!selectedOrder || availableQuantity === 0}
                        min={1}
                        max={availableQuantity || undefined}
                        precision={0}
                        placeholder="先选择销售订单"
                      />
                    </Form.Item>
                    <TextField
                      name="trackingNo"
                      label="运单号"
                      maxLength={100}
                      placeholder="提单号、航空运单号或快递单号"
                    />
                    <TextField
                      name="carrier"
                      label="承运商 / 货代"
                      maxLength={120}
                      placeholder="输入承运商或货代名称"
                    />
                    <div className="ops-form-cols">
                      <TextField
                        name="origin"
                        label="起运地"
                        maxLength={160}
                        placeholder="起运港或城市"
                      />
                      <TextField
                        name="destination"
                        label="目的地"
                        maxLength={160}
                        placeholder="目的港或城市"
                      />
                    </div>
                  </>
                )}
                {page === 'payments' && (
                  <>
                    {selectedOrder && (
                      <div className="ops-form-total">
                        <span>待收余额</span>
                        <strong>
                          {cash(
                            balanceOf(selectedOrder),
                            selectedOrder.currency,
                          )}
                        </strong>
                      </div>
                    )}
                    <Form.Item
                      name="amount"
                      label={
                        '实际到账金额' +
                        (selectedOrder
                          ? '（' + selectedOrder.currency + '）'
                          : '')
                      }
                      rules={[
                        ...requiredNumber,
                        {
                          validator: (_, v) =>
                            v == null ||
                            (Number(v) > 0 &&
                              (!selectedOrder ||
                                Number(v) <= balanceOf(selectedOrder)))
                              ? Promise.resolve()
                              : Promise.reject(
                                  new Error(
                                    '请输入大于零且不超过待收余额的金额',
                                  ),
                                ),
                        },
                      ]}
                    >
                      <InputNumber
                        min={0.01}
                        precision={2}
                        style={{ width: '100%' }}
                        placeholder="0.00"
                      />
                    </Form.Item>
                    <TextField
                      name="reference"
                      label="交易流水号"
                      placeholder="银行或收款平台的交易参考号"
                    />
                  </>
                )}
              </>
            )}
          </Form>
        )}
      </Modal>
    </>
  )
}

export default function Operations(props: OperationsProps) {
  if (!screens[props.page]) return null
  return <Panel key={props.page} {...props} />
}
