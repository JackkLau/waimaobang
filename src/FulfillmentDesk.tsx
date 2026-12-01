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
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from 'antd'
import {
  BookOpen,
  ClipboardCheck,
  Download,
  FileText,
  Paperclip,
  Plus,
  Search,
} from 'lucide-react'
import { errorMessage } from './api'
import {
  documentKinds,
  downloadTemplate,
  fulfillmentFetch,
  statusDue,
  useLinkedDeskRecord,
} from './fulfillmentModel'
import type {
  DeskProps,
  DeskState,
  FileRef,
  FormValues,
  FulfillmentRecord,
  FulfillmentSpec,
} from './fulfillmentModel'
import './fulfillment.css'

const opt = (value: string, label: string) => ({ value, label })
const rule = [{ required: true, message: '请填写此项' }]
const lookup = {
  showSearch: true,
  optionFilterProp: 'label',
  allowClear: true,
} as const
const fileLink = (file: FileRef) => (
  <a
    href={'/api/files/' + encodeURIComponent(file.id)}
    target="_blank"
    rel="noreferrer"
  >
    {file.name}
  </a>
)
const base = '/api/fulfillment'
const date = (raw: string) =>
  new Date(raw).toLocaleString('zh-CN', { hour12: false })
const publicSources = [
  ['中国税则与归类依据', 'https://online.customs.gov.cn/ocportal/mySearch/'],
  [
    '欧盟准入与税费',
    'https://trade.ec.europa.eu/access-to-markets/en/my-trade-assistant',
  ],
  ['美国进口税则', 'https://hts.usitc.gov/'],
]

function RecordEditor({
  spec,
  records,
  record,
  data,
  products,
  presets,
  onSave,
  onClose,
}: {
  spec: FulfillmentSpec
  records: FulfillmentRecord[]
  presets: Record<string, Record<string, string>>
  record?: FulfillmentRecord
  onSave: () => Promise<void>
  onClose: () => void
} & DeskProps) {
  const [form] = Form.useForm<FormValues>(),
    [files, setFiles] = useState<FileRef[]>(record?.attachments ?? []),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [error, setError] = useState(''),
    [modal, modalContext] = Modal.useModal()
  const lock = useRef(false),
    fileInput = useRef<HTMLInputElement>(null)
  const orderId = Form.useWatch('orderId', form),
    shipmentId = Form.useWatch('shipmentId', form),
    customerId = Form.useWatch('customerId', form),
    productId = Form.useWatch('productId', form),
    relId = Form.useWatch('relatedId', form)
  const order = data.orders.find((o) => o.id === orderId),
    ship = data.shipments.find((s) => s.id === shipmentId),
    pack = records.find((r) => r.id === relId)
  const orderScope = spec.scope === 'order' || spec.scope === 'shipment'
  const allocated = records.filter(
    (r) =>
      r.id !== record?.id &&
      r.kind === spec.key &&
      r.orderId === orderId &&
      r.status !== '已取消',
  )
  const rowQty = (r: FulfillmentRecord) =>
    spec.key === 'packing'
      ? Number(r.fields.cartons) * Number(r.fields.perCarton)
      : Number(r.fields.quantity)
  const remaining =
    order && ['packing', 'production', 'schedule'].includes(spec.key)
      ? Math.min(
          order.quantity - allocated.reduce((n, r) => n + rowQty(r), 0),
          ship && spec.key === 'packing'
            ? ship.quantity -
                allocated
                  .filter((r) => r.shipmentId === ship.id)
                  .reduce((n, r) => n + rowQty(r), 0)
            : Infinity,
        )
      : undefined
  const initial: Partial<FormValues> = {
    kind: spec.key,
    title: record?.title ?? '',
    owner: record?.owner ?? '',
    status: record?.status ?? spec.statuses[0],
    orderId: record?.orderId ?? undefined,
    productId: record?.productId ?? undefined,
    customerId: record?.customerId ?? undefined,
    quoteId: record?.quoteId ?? undefined,
    shipmentId: record?.shipmentId ?? undefined,
    relatedId: record?.relatedId ?? undefined,
    dueDate: record?.dueDate ?? undefined,
    fields: record?.fields ?? {},
    packingIds: record?.snapshot.packingIds ?? [],
    version: record?.version ?? 0,
  }
  const related = records.filter(
    (r) =>
      r.kind === spec.related &&
      r.orderId === orderId &&
      (!shipmentId || !r.shipmentId || r.shipmentId === shipmentId) &&
      (spec.key !== 'documents' || r.status === '已核实'),
  )
  const close = () => {
    if (busy || uploading) return
    if (
      form.isFieldsTouched() ||
      files.length !== (record?.attachments.length ?? 0)
    ) {
      modal.confirm({
        title: '放弃未保存的修改？',
        okText: '放弃修改',
        cancelText: '继续填写',
        onOk: onClose,
      })
    } else onClose()
  }
  const selectOrder = (id: string | undefined) => {
    const o = data.orders.find((row) => row.id === id)
    form.setFieldsValue({
      shipmentId: undefined,
      relatedId: undefined,
      packingIds: [],
    })
    if (spec.key === 'documents' && o) {
      form.setFieldValue(['fields', 'currency'], o.currency)
      form.setFieldValue(
        ['fields', 'buyer'],
        data.customers.find((c) => c.id === o.customerId)?.company ?? '',
      )
    }
  }
  const selectShipment = (id: string | undefined) => {
    const s = data.shipments.find((row) => row.id === id)
    form.setFieldValue('relatedId', undefined)
    form.setFieldValue('packingIds', [])
    if (spec.key === 'bill' && s) {
      form.setFieldValue(['fields', 'origin'], s.origin)
      form.setFieldValue(['fields', 'destination'], s.destination)
    }
  }
  const preset = order ? presets[order.productId] : undefined
  function usePreset() {
    if (!preset || !remaining || remaining <= 0) return
    const per = Number(preset.perCarton)
    if (!Number.isFinite(per) || per < 1) return
    const cartons = Math.max(1, Math.floor(remaining / per))
    const actualPer = Math.min(per, remaining)
    const f = (key: string, v: string | number) =>
      form.setFieldValue(['fields', key], v)
    f('cartons', cartons)
    f('perCarton', actualPer)
    f(
      'dimensions',
      [preset.length, preset.width, preset.height].join(' × ') + ' cm',
    )
    f('packingVersion', preset.version ?? '')
    if (actualPer === per) {
      f('grossKg', +(Number(preset.gross) * cartons).toFixed(3))
      f('netKg', +(Number(preset.net) * cartons).toFixed(3))
    }
    const volume =
      (Number(preset.length) *
        Number(preset.width) *
        Number(preset.height) *
        cartons) /
      1e6
    if (volume > 0) f('volume', +volume.toFixed(3))
  }
  const upload = async (file: File) => {
    if (uploading) return
    setUploading(true)
    setError('')
    try {
      const body = new FormData()
      body.append('file', file)
      const saved = await fulfillmentFetch<FileRef>('/api/files', {
        method: 'POST',
        body,
      })
      setFiles((old) => [...old, saved])
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }
  const submit = async (values: FormValues) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      const payload = {
        ...values,
        kind: spec.key,
        version: record?.version ?? 0,
        fields: Object.fromEntries(
          Object.entries(values.fields ?? {}).map(([k, v]) => [
            k,
            v == null ? '' : String(v),
          ]),
        ),
        attachments: files,
      }
      await fulfillmentFetch(record ? base + '/' + record.id : base, {
        method: record ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      await onSave()
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <Drawer
      open
      title={(record ? '编辑' : '新建') + spec.label}
      width={650}
      onClose={close}
      closable={!busy}
      maskClosable={false}
      footer={
        <div className="ful-actions">
          <Button onClick={close} disabled={busy}>
            取消
          </Button>
          <Button
            type="primary"
            loading={busy}
            disabled={uploading}
            onClick={() => form.submit()}
          >
            保存记录
          </Button>
        </div>
      }
    >
      {modalContext}
      {error && <Alert type="error" showIcon message={error} />}
      <Form
        noValidate
        scrollToFirstError={{ focus: true }}
        form={form}
        layout="vertical"
        initialValues={initial}
        onFinish={submit}
      >
        <Form.Item name="title" label="记录标题" rules={rule}>
          <Input
            maxLength={180}
            placeholder={spec.label + ' · 批次或客户简称'}
          />
        </Form.Item>
        {orderScope ? (
          <Form.Item name="orderId" label="销售订单 / 商品行" rules={rule}>
            <Select
              {...lookup}
              disabled={!!record}
              onChange={selectOrder}
              options={data.orders.map((o) =>
                opt(
                  o.id,
                  o.code +
                    ' · ' +
                    (products.find((p) => p.id === o.productId)?.nameZh ??
                      o.productId),
                ),
              )}
            />
          </Form.Item>
        ) : (
          <>
            <Form.Item name="productId" label="关联商品" rules={rule}>
              <Select
                {...lookup}
                disabled={!!record}
                options={products.map((p) =>
                  opt(p.id, p.sku + ' · ' + p.nameZh),
                )}
              />
            </Form.Item>
            {spec.scope === 'customer' && (
              <>
                <Form.Item name="customerId" label="交易客户" rules={rule}>
                  <Select
                    {...lookup}
                    options={data.customers.map((c) => opt(c.id, c.company))}
                  />
                </Form.Item>
                <Form.Item name="quoteId" label="相关报价">
                  <Select
                    {...lookup}
                    options={data.quotes
                      .filter(
                        (q) =>
                          q.customerId === customerId &&
                          q.productId === productId,
                      )
                      .map((q) =>
                        opt(
                          q.id,
                          q.id + ' · ' + q.currency + ' ' + q.unitPrice,
                        ),
                      )}
                  />
                </Form.Item>
              </>
            )}
          </>
        )}
        {orderScope && (
          <Form.Item
            name="shipmentId"
            label="关联货件"
            rules={spec.scope === 'shipment' ? rule : undefined}
          >
            <Select
              {...lookup}
              disabled={!order}
              onChange={selectShipment}
              placeholder="选择该订单的货件"
              options={data.shipments
                .filter((s) => s.orderId === orderId)
                .map((s) => opt(s.id, s.trackingNo + ' · ' + s.destination))}
            />
          </Form.Item>
        )}
        {spec.related && (
          <Form.Item
            name="relatedId"
            label="前序业务记录"
            rules={spec.key === 'documents' ? rule : undefined}
          >
            <Select
              {...lookup}
              disabled={!order}
              options={related.map((r) =>
                opt(r.id, r.title + ' · ' + r.status),
              )}
              placeholder={
                spec.key === 'documents'
                  ? '选择已核实的实际装箱记录'
                  : '关联前序环节，便于追溯'
              }
            />
          </Form.Item>
        )}
        {spec.key === 'documents' && order && (
          <Form.Item name="packingIds" label="合并其他已核实装箱批次">
            <Select
              {...lookup}
              mode="multiple"
              options={related
                .filter((r) => r.id !== relId)
                .map((r) => opt(r.id, r.title + ' · ' + r.fields.batch))}
            />
          </Form.Item>
        )}
        {spec.key === 'packing' && preset && (
          <p>
            <Button onClick={usePreset} disabled={!remaining || remaining <= 0}>
              引用商品包装参数
            </Button>{' '}
            <small>按整箱估算，零头另录；请按实装复核。</small>
          </p>
        )}
        {order && (
          <p className="ful-context">
            订单 {order.code} · 订购 {order.quantity} · {order.currency}{' '}
            {order.total.toLocaleString()}
            {ship ? ' · 货件数量 ' + ship.quantity : ''}
            {remaining !== undefined ? ' · 本批可分配 ' + remaining : ''}
            {pack && spec.key === 'documents'
              ? ' · 实装 ' +
                Number(pack.fields.cartons) * Number(pack.fields.perCarton)
              : ''}
          </p>
        )}
        <div className="ful-grid">
          <Form.Item name="owner" label="负责人" rules={rule}>
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="status" label="业务状态" rules={rule}>
            <Select options={spec.statuses.map((s) => opt(s, s))} />
          </Form.Item>
          {spec.due && (
            <Form.Item
              name="dueDate"
              label={
                spec.key === 'certificate'
                  ? '证书有效期至'
                  : spec.key === 'schedule'
                    ? '本批约定交期'
                    : spec.key === 'production'
                      ? '工厂承诺日期'
                      : '处理期限'
              }
              rules={rule}
            >
              <Input type="date" />
            </Form.Item>
          )}
        </div>
        {spec.fields.map((f) => (
          <Form.Item
            key={f.key}
            name={['fields', f.key]}
            label={f.label}
            rules={[
              ...(f.required ? rule : []),
              ...(f.type === 'url'
                ? [{ type: 'url' as const, message: '请输入完整网址' }]
                : []),
            ]}
          >
            {f.type === 'area' ? (
              <Input.TextArea
                autoSize={{ minRows: 2, maxRows: 5 }}
                maxLength={4000}
              />
            ) : f.type === 'date' ? (
              <Input type="date" />
            ) : ['integer', 'nonnegative', 'decimal', 'percent'].includes(
                f.type,
              ) ? (
              <InputNumber
                style={{ width: '100%' }}
                min={f.type === 'integer' ? 1 : 0}
                max={f.type === 'percent' ? 100 : 100000000}
                precision={
                  f.type === 'integer' || f.type === 'nonnegative' ? 0 : 3
                }
              />
            ) : (
              <Input maxLength={4000} />
            )}
          </Form.Item>
        ))}
        <Form.Item label="资料与凭证">
          <input
            ref={fileInput}
            type="file"
            hidden
            accept=".pdf,.png,.jpg,.jpeg,.csv,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void upload(file)
            }}
          />
          <Button
            icon={<Paperclip size={15} />}
            loading={uploading}
            disabled={files.length >= 12 || busy}
            onClick={() => fileInput.current?.click()}
          >
            上传文件
          </Button>
          <small className="ful-file-hint">
            PDF、PNG、JPEG、CSV 或纯文本，每个文件最多 5 MiB。
          </small>
          {files.map((f) => (
            <div key={f.id} className="ful-file">
              {fileLink(f)}
              <Button
                type="text"
                size="small"
                onClick={() =>
                  setFiles((old) => old.filter((x) => x.id !== f.id))
                }
              >
                移除
              </Button>
            </div>
          ))}
        </Form.Item>
      </Form>
    </Drawer>
  )
}

function Details({
  record,
  spec,
  close,
  edit,
}: {
  record: FulfillmentRecord
  spec: FulfillmentSpec
  close: () => void
  edit: () => void
}) {
  const [history, setHistory] = useState<FulfillmentRecord[]>([]),
    [error, setError] = useState(''),
    [selected, setSelected] = useState(record.version)
  useEffect(() => {
    let active = true
    fulfillmentFetch<FulfillmentRecord[]>(base + '/' + record.id + '/history')
      .then((r) => {
        if (active) setHistory(r)
      })
      .catch((e) => {
        if (active) setError(errorMessage(e))
      })
    return () => {
      active = false
    }
  }, [record.id, record.version])
  const view = history.find((r) => r.version === selected) ?? record
  return (
    <Drawer
      open
      title={spec.label + '详情'}
      width={620}
      onClose={close}
      extra={<Button onClick={edit}>编辑</Button>}
    >
      <h2>{view.title}</h2>
      <Space wrap>
        <Tag color="blue">{view.status}</Tag>
        <span>{view.owner}</span>
        <span>更新于 {date(view.updatedAt)}</span>
      </Space>
      {error && <Alert type="error" message={error} />}
      <div className="ful-section">
        <label>查看版本 </label>
        <Select
          value={selected}
          onChange={setSelected}
          options={(history.length ? history : [record]).map((r) => ({
            value: r.version,
            label: 'V' + r.version + ' · ' + date(r.updatedAt),
          }))}
        />
      </div>
      <dl className="ful-detail">
        {view.dueDate && (
          <>
            <dt>截止日</dt>
            <dd>
              {view.dueDate} {statusDue(view)}
            </dd>
          </>
        )}
        {spec.fields.map((f) => (
          <div key={f.key}>
            <dt>{f.label}</dt>
            <dd>{view.fields[f.key] || '—'}</dd>
          </div>
        ))}
      </dl>
      {!!view.attachments.length && (
        <div className="ful-section">
          <h3>归档凭证</h3>
          {view.attachments.map((f) => (
            <p key={f.id}>{fileLink(f)}</p>
          ))}
        </div>
      )}
      {view.kind === 'documents' && (
        <div className="ful-section">
          <h3>出运单证</h3>
          <p>
            {view.snapshot.orderCode} · 实装 {view.snapshot.quantity} ·{' '}
            {view.snapshot.currency} {view.snapshot.amount}
          </p>
          <Space wrap>
            {documentKinds.map(([type, label]) => (
              <Button
                key={type}
                href={
                  base +
                  '/' +
                  view.id +
                  '/print/' +
                  type +
                  '?version=' +
                  view.version
                }
                target="_blank"
                rel="noreferrer"
                icon={<FileText size={14} />}
              >
                {label}
              </Button>
            ))}
          </Space>
        </div>
      )}
    </Drawer>
  )
}
const guideStages: Record<string, string> = {
  classification: '单证与报关',
  certificate: '市场与选品',
  compliance: '签约与接单',
  schedule: '签约与接单',
  production: '备货与验货',
  inspection: '备货与验货',
  packing: '备货与验货',
  documents: '单证与报关',
  customs: '单证与报关',
  bill: '物流与交付',
  tax: '收付与退税',
  claim: '售后与复购',
}

export default function FulfillmentDesk({
  data,
  products,
  initialRecordId,
  onRecordChange,
}: DeskProps) {
  const [desk, setDesk] = useState<DeskState>({ specs: [], records: [] }),
    [group, setGroup] = useState('商品准入'),
    [kind, setKind] = useState('classification'),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [query, setQuery] = useState(''),
    [onlyDue, setOnlyDue] = useState(false),
    [guide, setGuide] = useState(false)
  const [editing, setEditing] = useState<FulfillmentRecord | null | undefined>(
    undefined,
  )
  const {
    id: active,
    selectRecord,
    linkFor,
  } = useLinkedDeskRecord('fulfillment', initialRecordId, onRecordChange)
  const detail = desk.records.find((r) => r.id === active)
  const detailSpec = desk.specs.find((s) => s.key === detail?.kind)
  const refresh = async () => {
    const d = await fulfillmentFetch<DeskState>(base)
    setDesk(d)
    setError('')
    if (!d.specs.some((s) => s.key === kind) && d.specs[0]) {
      setKind(d.specs[0].key)
      setGroup(d.specs[0].group)
    }
  }
  useEffect(() => {
    let active = true
    fulfillmentFetch<DeskState>(base)
      .then((d) => {
        if (active) {
          setDesk(d)
          if (d.specs[0]) {
            setKind(d.specs[0].key)
            setGroup(d.specs[0].group)
          }
        }
      })
      .catch((e) => {
        if (active) setError(errorMessage(e))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])
  const retry = () => {
    setLoading(true)
    refresh()
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }
  useEffect(() => {
    setEditing(undefined)
  }, [active])
  useEffect(() => {
    if (!detailSpec) return
    setGroup(detailSpec.group)
    setKind(detailSpec.key)
  }, [detailSpec])
  const spec = desk.specs.find((s) => s.key === kind),
    records = desk.records.filter((r) => r.kind === kind),
    groups = [...new Set(desk.specs.map((s) => s.group))]
  const itemName = (r: FulfillmentRecord) =>
    products.find((p) => p.id === r.productId)?.sku ?? r.productId
  const orderName = (r: FulfillmentRecord) =>
    data.orders.find((o) => o.id === r.orderId)?.code ?? ''
  const filtered = records.filter(
    (r) =>
      (!onlyDue || !!statusDue(r)) &&
      [
        r.title,
        r.owner,
        r.status,
        itemName(r),
        products.find((p) => p.id === r.productId)?.category,
        products.find((p) => p.id === r.productId)?.nameZh,
        orderName(r),
        ...Object.values(r.fields),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  function choose(s: FulfillmentSpec) {
    setGroup(s.group)
    setKind(s.key)
    setQuery('')
    setOnlyDue(false)
  }
  return (
    <div className="ful-desk">
      <header className="desk-page-heading">
        <div>
          <h1>履约与单证</h1>
          <p>跟踪商品准入、订单交付、出运单证和售后处理。</p>
        </div>
        {spec && (
          <Space wrap>
            <Button
              icon={<BookOpen size={15} />}
              onClick={() => setGuide(true)}
            >
              流程指南
            </Button>
            <Button
              type="primary"
              icon={<Plus size={15} />}
              onClick={() => setEditing(null)}
            >
              新建{spec.label}
            </Button>
          </Space>
        )}
      </header>
      {error && (
        <Alert
          type="error"
          message={error}
          action={<Button onClick={retry}>重试</Button>}
        />
      )}
      {!loading && !error && active && (!detail || !detailSpec) && (
        <Alert
          type="warning"
          showIcon
          message="履约记录不存在或当前账户无权查看"
          action={
            <Button onClick={() => selectRecord(null)}>返回履约列表</Button>
          }
        />
      )}
      {loading ? (
        <Spin />
      ) : (
        spec && (
          <>
            <nav className="ful-groups" aria-label="业务环节">
              {groups.map((g) => (
                <button
                  key={g}
                  aria-current={group === g ? 'page' : undefined}
                  onClick={() => {
                    const s = desk.specs.find((x) => x.group === g)
                    if (s) choose(s)
                  }}
                >
                  {g}
                </button>
              ))}
            </nav>
            <section className="ful-panel">
              <div className="ful-tools">
                <Select
                  aria-label="业务工作单"
                  value={kind}
                  onChange={(v) => {
                    const s = desk.specs.find((x) => x.key === v)
                    if (s) choose(s)
                  }}
                  options={desk.specs
                    .filter((s) => s.group === group)
                    .map((s) => opt(s.key, s.label))}
                />
                <Input
                  allowClear
                  prefix={<Search size={15} />}
                  placeholder="搜索标题、订单、SKU 或负责人"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <Button
                  type={onlyDue ? 'primary' : 'default'}
                  onClick={() => setOnlyDue(!onlyDue)}
                >
                  到期提醒 {records.filter((r) => statusDue(r)).length}
                </Button>
              </div>
              <Table<FulfillmentRecord>
                rowKey="id"
                size="middle"
                dataSource={filtered}
                pagination={{ pageSize: 10, hideOnSinglePage: true }}
                scroll={{ x: 740 }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        query || onlyDue
                          ? '没有符合条件的记录'
                          : '尚未建立' + spec.label + '记录'
                      }
                    />
                  ),
                }}
                columns={[
                  {
                    title: '业务记录',
                    render: (_, r) => (
                      <a className="ful-open" {...linkFor(r.id)}>
                        {r.title}
                      </a>
                    ),
                  },
                  {
                    title: '关联商品 / 订单',
                    render: (_, r) => (
                      <div>
                        {itemName(r)}
                        <small>{orderName(r)}</small>
                      </div>
                    ),
                  },
                  {
                    title: '状态',
                    render: (_, r) => (
                      <>
                        <Tag>{r.status}</Tag>
                        {statusDue(r) && (
                          <Tag color="orange">{statusDue(r)}</Tag>
                        )}
                      </>
                    ),
                  },
                  { title: '负责人', dataIndex: 'owner' },
                  { title: '截止日', render: (_, r) => r.dueDate ?? '—' },
                  { title: '版本', render: (_, r) => 'V' + r.version },
                ]}
              />
            </section>
          </>
        )
      )}
      {spec && editing !== undefined && (
        <RecordEditor
          {...{ data, products, spec }}
          records={desk.records}
          presets={desk.packingPresets ?? {}}
          record={editing ?? undefined}
          onClose={() => setEditing(undefined)}
          onSave={async () => {
            try {
              await refresh()
            } catch (e) {
              setError('记录已保存，刷新失败。' + errorMessage(e))
            }
          }}
        />
      )}
      {detail && detailSpec && editing === undefined && (
        <Details
          key={detail.id + ':' + detail.version}
          record={detail}
          spec={detailSpec}
          close={() => selectRecord(null)}
          edit={() => setEditing(detail)}
        />
      )}
      {spec && (
        <Drawer
          open={guide}
          onClose={() => setGuide(false)}
          width={460}
          title={spec.label + ' · 操作指南'}
        >
          <h3>
            <ClipboardCheck size={18} /> {spec.role}
          </h3>
          <p>{spec.guide}</p>
          <a
            href={
              '/library?' +
              new URLSearchParams({ q: guideStages[spec.key] ?? spec.label })
            }
          >
            查阅相关知识文章
          </a>
          <h3>办理资料</h3>
          <p>
            {spec.sourceUrl ? (
              <a href={spec.sourceUrl} target="_blank" rel="noreferrer">
                {spec.source}
              </a>
            ) : (
              spec.source
            )}
          </p>
          {spec.key === 'classification' &&
            publicSources.map(([label, url]) => (
              <p key={url}>
                <a href={url} target="_blank" rel="noreferrer">
                  {label}
                </a>
              </p>
            ))}
          <h3>填写模板</h3>
          <Typography.Paragraph>
            模板包含必填字段、日期格式和状态。
          </Typography.Paragraph>
          <Button
            icon={<Download size={15} />}
            onClick={() => downloadTemplate(spec)}
          >
            下载 CSV 模板
          </Button>
        </Drawer>
      )}
    </div>
  )
}
