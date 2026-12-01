import { useEffect, useRef, useState } from 'react'
import {
  Alert,
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Tag,
} from 'antd'
import { BookOpen, FileText, Layers3, Plus, Search } from 'lucide-react'
import { errorMessage } from './api'
import { teamRequest, todayLocal, type Role } from './teamApi'
import type { Workspace, Product, Navigate } from './types'
import { useLinkedDeskRecord } from './fulfillmentModel'
import './fulfillment.css'

interface Archive {
  origin?: string
  verified?: boolean
  recordedAt?: string
  note?: string
  confirmation?: {
    attrs?: Record<string, string>
    recordedBy?: string
    recordedAt?: string
  } | null
  version?: { attrs?: Record<string, string> } | null
  quote?: { terms?: string }
  product?: { sku: string; name_zh: string }
}
interface ContractLine {
  position: number
  orderId: string
  quoteId: string
  productId: string
  sku: string
  name: string
  code: string
  quantity: number
  total: number
  currency: string
  status: string
  shipped: number
  delivered: number
  paid: number
  evidence: Archive
  plans: { batch: string; quantity: number; dueDate: string; status: string }[]
}
export interface TradeContract {
  id: string
  code: string
  customerId: string
  currency: string
  buyerReference: string
  createdAt: string
  total: number
  lines: ContractLine[]
}
interface Batch {
  id: string
  contractId: string
  reference: string
  invoice: string
  carrier: string
  origin: string
  destination: string
  createdAt: string
}
interface Packing {
  consignee: string
  id: string
  orderId: string
  contractId: string
  title: string
  batch: string
  quantity: number
  carrier: string | null
  origin: string | null
  destination: string | null
}
interface Registry {
  contracts: TradeContract[]
  batches: Batch[]
  packings: Packing[]
}
interface Props {
  data: Workspace
  products: Product[]
  refresh: () => Promise<unknown>
  navigate: Navigate
  role: Role
  onRecordChange?: (id: string | null) => void
  initialRecordId?: string
}
interface ContractForm {
  customer: string
  currency: string
  quoteIds: string[]
  buyerReference?: string
  acceptedBy?: string
  evidence?: string
  delivery?: string
  paymentTerms?: string
}
interface BatchForm {
  consignee: string
  packingIds: string[]
  reference: string
  invoice: string
  invoiceDate: string
  seller: string
  buyer: string
  carrier: string
  origin: string
  destination: string
}
const rule = [{ required: true, message: '请填写此项' }]
const money = (currency: string, amount: number) =>
  currency +
  ' ' +
  amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
const opt = (value: string, label: string) => ({ value, label })
const searchProps = { showSearch: true, optionFilterProp: 'label' } as const
function snapshotDownload(contract: TradeContract) {
  const file = new Blob(
    [
      JSON.stringify(
        {
          code: contract.code,
          buyerReference: contract.buyerReference,
          currency: contract.currency,
          total: contract.total,
          lines: contract.lines.map((l) => ({
            order: l.code,
            quote: l.quoteId,
            evidence: l.evidence,
          })),
        },
        null,
        2,
      ),
    ],
    { type: 'application/json' },
  )
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = contract.code + '-成交归档.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}
export default function ContractsDesk({
  data,
  products,
  refresh,
  navigate,
  role,
  initialRecordId,
  onRecordChange,
}: Props) {
  const [registry, setRegistry] = useState<Registry>({
      contracts: [],
      batches: [],
      packings: [],
    }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [query, setQuery] = useState(''),
    [editor, setEditor] = useState<'contract' | 'batch' | null>(null),
    [guide, setGuide] = useState(false),
    [failure, setFailure] = useState(''),
    [saving, setSaving] = useState(false)
  const {
    id: active,
    selectRecord,
    linkFor,
  } = useLinkedDeskRecord('contracts', initialRecordId, onRecordChange)
  const [contractForm] = Form.useForm<ContractForm>(),
    [batchForm] = Form.useForm<BatchForm>(),
    [modal, modalContext] = Modal.useModal(),
    lock = useRef(false)
  const customer = Form.useWatch('customer', contractForm),
    currency = Form.useWatch('currency', contractForm),
    selected = Form.useWatch('quoteIds', contractForm) ?? []
  const record = registry.contracts.find((c) => c.id === active),
    used = new Set(
      registry.contracts.flatMap((c) => c.lines.map((l) => l.quoteId)),
    )
  const quotes = data.quotes.filter(
      (q) =>
        !used.has(q.id) && q.customerId === customer && q.currency === currency,
    ),
    chosen = quotes.filter((q) => selected.includes(q.id)),
    manual = chosen.some(
      (q) => q.status !== 'converted' && q.confirmationState === 'manual',
    )
  const canCreate = ['admin', 'sales', 'sales_lead'].includes(role),
    canBatch = ['admin', 'operations'].includes(role)
  const customerName = (id: string) =>
    data.customers.find((c) => c.id === id)?.company ?? id
  const groups = registry.packings.filter((p) => p.contractId === record?.id),
    batches = registry.batches.filter((b) => b.contractId === record?.id)
  const load = async () => {
    const next = await teamRequest<Registry>('/api/contracts')
    setRegistry(next)
    setError('')
  }
  useEffect(() => {
    let live = true
    teamRequest<Registry>('/api/contracts')
      .then((d) => {
        if (live) setRegistry(d)
      })
      .catch((e) => {
        if (live) setError(errorMessage(e))
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    setEditor((current) => (current === 'batch' ? null : current))
  }, [active])
  const close = () => {
    if (saving) return
    const dirty =
      editor === 'contract'
        ? contractForm.isFieldsTouched()
        : batchForm.isFieldsTouched()
    if (dirty)
      modal.confirm({
        title: '放弃未保存的内容？',
        okText: '放弃修改',
        cancelText: '继续填写',
        onOk: () => setEditor(null),
      })
    else setEditor(null)
  }
  const create = () => {
    contractForm.resetFields()
    setFailure('')
    setEditor('contract')
  }
  const prepareBatch = () => {
    batchForm.resetFields()
    batchForm.setFieldsValue({
      buyer: record ? customerName(record.customerId) : '',
      invoiceDate: todayLocal(),
    })
    setFailure('')
    setEditor('batch')
  }
  async function submit(values: ContractForm | BatchForm) {
    if (lock.current) return
    lock.current = true
    setSaving(true)
    setFailure('')
    try {
      let result: { id: string }
      if ('quoteIds' in values) {
        const { customer: _customer, currency: _currency, ...payload } = values
        result = await teamRequest('/api/contracts', payload)
      } else {
        if (!record) throw new Error('请选择主单')
        result = await teamRequest(
          '/api/contracts/' + record.id + '/batches',
          values,
        )
      }
      setEditor(null)
      if ('quoteIds' in values) {
        setLoading(true)
        selectRecord(result.id)
      }
      try {
        await Promise.all([load(), refresh()])
      } catch (e) {
        setError('已保存，请刷新业务列表。' + errorMessage(e))
      } finally {
        setLoading(false)
      }
    } catch (e) {
      setFailure(errorMessage(e))
    } finally {
      lock.current = false
      setSaving(false)
    }
  }
  const shown = registry.contracts.filter((c) =>
    [
      c.code,
      c.buyerReference,
      customerName(c.customerId),
      ...c.lines.flatMap((l) => [l.sku, l.code]),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  )
  return (
    <main className="ful-desk">
      {modalContext}
      <header className="desk-page-heading">
        <div>
          <h1>销售合同</h1>
          <p>汇总多款商品的成交凭证、交付进展与分批收款。</p>
        </div>
        <Space wrap>
          <Button icon={<BookOpen size={15} />} onClick={() => setGuide(true)}>
            办理说明
          </Button>
          {canCreate && (
            <Button type="primary" icon={<Plus size={15} />} onClick={create}>
              新建合同主单
            </Button>
          )}
        </Space>
      </header>
      {error && (
        <Alert
          type="error"
          message={error}
          action={
            <Button
              onClick={() => load().catch((e) => setError(errorMessage(e)))}
            >
              重试
            </Button>
          }
        />
      )}
      {!loading && !error && active && !record && (
        <Alert
          type="warning"
          showIcon
          message="合同不存在或当前账户无权查看"
          action={
            <Button onClick={() => selectRecord(null)}>返回合同列表</Button>
          }
        />
      )}
      {loading ? (
        <Spin />
      ) : (
        <section className="ful-panel">
          <div className="ful-tools">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              allowClear
              prefix={<Search size={15} />}
              placeholder="搜索主单号、采购单号、客户或 SKU"
            />
          </div>
          <Table<TradeContract>
            rowKey="id"
            dataSource={shown}
            scroll={{ x: 680 }}
            size="middle"
            pagination={{ pageSize: 10, hideOnSinglePage: true }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={query ? '没有匹配的合同' : '暂无销售合同主单'}
                />
              ),
            }}
            columns={[
              {
                title: '合同主单',
                render: (_, r) => (
                  <a className="ful-open" {...linkFor(r.id)}>
                    {r.code}
                  </a>
                ),
              },
              { title: '客户', render: (_, r) => customerName(r.customerId) },
              { title: '采购单号', render: (_, r) => r.buyerReference || '—' },
              { title: '商品行', render: (_, r) => r.lines.length },
              {
                title: '成交总额',
                render: (_, r) => money(r.currency, r.total),
              },
              {
                title: '已收款',
                render: (_, r) =>
                  money(
                    r.currency,
                    r.lines.reduce((n, l) => n + l.paid, 0),
                  ),
              },
            ]}
          />
        </section>
      )}
      <Drawer
        open={!!record && !editor}
        onClose={() => selectRecord(null)}
        width={880}
        title={record ? record.code + ' · 合同详情' : '合同详情'}
        extra={
          record && (
            <Button
              onClick={async () => {
                try {
                  const scoped = await teamRequest<TradeContract>(
                    '/api/contracts/' + record.id + '/archive',
                    {},
                  )
                  snapshotDownload(scoped)
                } catch (e) {
                  setError(errorMessage(e))
                }
              }}
            >
              导出成交归档
            </Button>
          )
        }
      >
        {record && (
          <>
            <h2>{customerName(record.customerId)}</h2>
            <Space wrap>
              <Tag>{record.lines.length} 种商品</Tag>
              <strong>{money(record.currency, record.total)}</strong>
              <span>客户采购单 {record.buyerReference || '—'}</span>
            </Space>
            <h3>商品与交付</h3>
            <Table<ContractLine>
              rowKey="orderId"
              size="small"
              dataSource={record.lines}
              pagination={false}
              scroll={{ x: 660 }}
              expandable={{
                expandedRowRender: (l) => (
                  <div>
                    <p>成交凭证 · {l.evidence.origin ?? '归档'}</p>
                    {Object.entries(l.evidence.confirmation?.attrs ?? {}).map(
                      ([key, value]) => (
                        <p key={key}>
                          <strong>
                            {{
                              acceptedBy: '买方确认人',
                              evidence: '书面凭证',
                              delivery: '交期',
                              paymentTerms: '付款条款',
                              purchaseOrder: '客户采购单',
                              confirmationDate: '确认日',
                              customerTerms: '买方条款',
                              differences: '差异',
                              resolution: '处理结果',
                              attachment: '凭证附件',
                              contract: '合同',
                            }[key] ?? key}
                          </strong>{' '}
                          · {value}
                        </p>
                      ),
                    )}
                    {l.evidence.verified !== undefined && (
                      <p>
                        买方确认状态 ·{' '}
                        {l.evidence.verified ? '已归档' : '历史凭证待补'}
                      </p>
                    )}
                    {l.evidence.note && <p>{l.evidence.note}</p>}
                    {l.plans.map((plan, i) => (
                      <p key={i}>
                        交付批次 {plan.batch} · {plan.quantity} 件 ·{' '}
                        {plan.dueDate} · {plan.status}
                      </p>
                    ))}
                    <Button
                      size="small"
                      onClick={() =>
                        navigate('quotes', { type: 'detail', id: l.quoteId })
                      }
                    >
                      关联报价
                    </Button>
                  </div>
                ),
              }}
              columns={[
                {
                  title: '商品 / 订单',
                  render: (_, l) => (
                    <>
                      <b>{l.sku}</b>
                      <small>
                        <button
                          className="ful-open"
                          onClick={() =>
                            navigate('orders', {
                              type: 'detail',
                              id: l.orderId,
                            })
                          }
                        >
                          {l.code}
                        </button>
                      </small>
                    </>
                  ),
                },
                { title: '订购', dataIndex: 'quantity' },
                { title: '已分配', dataIndex: 'shipped' },
                { title: '已签收', dataIndex: 'delivered' },
                {
                  title: '行金额',
                  render: (_, l) => money(l.currency, l.total),
                },
                {
                  title: '已收 / 待收',
                  render: (_, l) => (
                    <>
                      {money(l.currency, l.paid)}
                      <small>{money(l.currency, l.total - l.paid)}</small>
                    </>
                  ),
                },
              ]}
            />
            <div className="ful-section">
              <h3>拼运批次与多行单证</h3>
              {canBatch && (
                <Button icon={<Layers3 size={15} />} onClick={prepareBatch}>
                  编制拼运批次
                </Button>
              )}
              {!batches.length && (
                <p>至少两个商品行的实装记录核实后，可合并制单。</p>
              )}
              {batches.map((b) => (
                <div key={b.id} className="ful-section">
                  <b>
                    {b.reference} · {b.invoice}
                  </b>
                  <p>
                    {b.carrier} · {b.origin} → {b.destination}
                  </p>
                  <Space wrap>
                    {[
                      ['invoice', '商业发票'],
                      ['packing', '装箱单'],
                    ].map(([k, title]) => (
                      <Button
                        key={k}
                        icon={<FileText size={14} />}
                        href={'/api/contracts/batches/' + b.id + '/print/' + k}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {title}
                      </Button>
                    ))}
                  </Space>
                </div>
              ))}
            </div>
          </>
        )}
      </Drawer>
      <Drawer
        open={editor !== null}
        title={editor === 'contract' ? '新建合同主单' : '编制拼运批次'}
        width={610}
        onClose={close}
        maskClosable={false}
        footer={
          <div className="ful-actions">
            <Button disabled={saving} onClick={close}>
              取消
            </Button>
            <Button
              loading={saving}
              type="primary"
              onClick={() =>
                editor === 'contract'
                  ? contractForm.submit()
                  : batchForm.submit()
              }
            >
              保存{editor === 'contract' ? '主单' : '批次'}
            </Button>
          </div>
        }
      >
        {failure && <Alert type="error" message={failure} />}
        {editor === 'contract' ? (
          <Form
            noValidate
            scrollToFirstError={{ focus: true }}
            form={contractForm}
            layout="vertical"
            initialValues={{ currency: 'USD', quoteIds: [] }}
            onFinish={submit}
          >
            <Form.Item label="客户" name="customer" rules={rule}>
              <Select
                {...searchProps}
                options={data.customers.map((c) => opt(c.id, c.company))}
                onChange={() => contractForm.setFieldValue('quoteIds', [])}
              />
            </Form.Item>
            <Form.Item label="合同币种" name="currency" rules={rule}>
              <Select
                options={[
                  ...new Set([
                    'USD',
                    ...data.quotes
                      .filter((q) => q.customerId === customer)
                      .map((q) => q.currency),
                  ]),
                ].map((v) => opt(v, v))}
                onChange={() => contractForm.setFieldValue('quoteIds', [])}
              />
            </Form.Item>
            <Form.Item
              label="商品报价（至少两款不同 SKU）"
              name="quoteIds"
              rules={[
                {
                  validator: (_, v: string[] | undefined) =>
                    !v || v.length < 2
                      ? Promise.reject(new Error('请选择至少两款商品'))
                      : new Set(
                            quotes
                              .filter((q) => v.includes(q.id))
                              .map((q) => q.productId),
                          ).size !== v.length
                        ? Promise.reject(new Error('同一 SKU 只选一份报价'))
                        : Promise.resolve(),
                },
              ]}
            >
              <Select
                {...searchProps}
                mode="multiple"
                disabled={!customer}
                options={quotes.map((q) => ({
                  ...opt(
                    q.id,
                    (products.find((p) => p.id === q.productId)?.sku ??
                      q.productId) +
                      ' · ' +
                      q.quantity +
                      ' × ' +
                      q.unitPrice +
                      ' · ' +
                      q.id,
                  ),
                  disabled:
                    q.confirmationState === 'pending' &&
                    q.status !== 'converted',
                }))}
              />
            </Form.Item>
            <Form.Item label="客户采购单号" name="buyerReference">
              <Input maxLength={180} />
            </Form.Item>
            {!!chosen.length && (
              <p className="ful-context">
                合同预估合计{' '}
                {money(
                  currency ?? 'USD',
                  chosen.reduce((n, q) => n + q.quantity * q.unitPrice, 0),
                )}
              </p>
            )}
            {manual && (
              <>
                {(
                  [
                    ['acceptedBy', '买方确认人'],
                    ['evidence', '书面确认凭证编号'],
                    ['delivery', '约定交期'],
                    ['paymentTerms', '付款条款'],
                  ] as const
                ).map(([k, label]) => (
                  <Form.Item key={k} name={k} label={label} rules={rule}>
                    <Input />
                  </Form.Item>
                ))}
              </>
            )}
          </Form>
        ) : (
          editor === 'batch' && (
            <Form
              noValidate
              scrollToFirstError={{ focus: true }}
              form={batchForm}
              layout="vertical"
              onFinish={submit}
            >
              <Form.Item
                label="已核实装箱记录（至少两个商品行）"
                name="packingIds"
                rules={[
                  {
                    validator: (_, v: string[] | undefined) =>
                      new Set(
                        groups
                          .filter((g) => v?.includes(g.id))
                          .map((g) => g.orderId),
                      ).size >= 2
                        ? Promise.resolve()
                        : Promise.reject(
                            new Error('请选择至少两个商品行的装箱记录'),
                          ),
                  },
                ]}
              >
                <Select
                  {...searchProps}
                  mode="multiple"
                  options={groups.map((p) =>
                    opt(
                      p.id,
                      (record?.lines.find((l) => l.orderId === p.orderId)
                        ?.sku ?? '') +
                        ' · ' +
                        p.batch +
                        ' · ' +
                        p.quantity,
                    ),
                  )}
                  onChange={(selected: string[]) => {
                    const recipient = groups.find(
                      (g) => selected.includes(g.id) && g.consignee,
                    )
                    if (recipient)
                      batchForm.setFieldValue('consignee', recipient.consignee)
                    const p = groups.find(
                      (g) => selected.includes(g.id) && g.carrier,
                    )
                    if (p)
                      batchForm.setFieldsValue({
                        carrier: p.carrier ?? '',
                        consignee: p.consignee ?? '',
                        origin: p.origin ?? '',
                        destination: p.destination ?? '',
                      })
                  }}
                />
              </Form.Item>
              {!groups.length && (
                <p>
                  在“履约与单证 → 交付与单证 →
                  实装与唛头核对”中为商品行登记装箱并核实。
                </p>
              )}
              {(
                [
                  ['reference', '拼运批次号'],
                  ['invoice', '商业发票号'],
                  ['invoiceDate', '开票日期'],
                  ['seller', '卖方完整抬头及地址'],
                  ['buyer', '买方完整抬头及地址'],
                  ['consignee', '实际收货主体'],
                  ['carrier', '承运人'],
                  ['origin', '起运地'],
                  ['destination', '目的地'],
                ] as const
              ).map(([k, label]) => (
                <Form.Item key={k} label={label} name={k} rules={rule}>
                  {k === 'buyer' || k === 'seller' ? (
                    <Input.TextArea rows={2} />
                  ) : (
                    <Input type={k === 'invoiceDate' ? 'date' : 'text'} />
                  )}
                </Form.Item>
              ))}
            </Form>
          )
        )}
      </Drawer>
      <Drawer
        open={guide}
        onClose={() => setGuide(false)}
        title="销售合同办理说明"
      >
        <h3>销售成交归档</h3>
        <p>
          选择同一客户、同一币种的不同 SKU
          报价。已有的确认版本会随商品行冻结；手工确认的报价需记录买方、凭证、交期和付款条款。
        </p>
        <h3>分批交付与收款</h3>
        <p>
          在商品行打开关联订单，分别安排采购、发货和分次收款。合同详情显示每行已签收数量、实收和待收金额。
        </p>
        <h3>多行拼运</h3>
        <p>
          在各订单行核实实装资料，再由单证员选取同一实际收货主体、航线和承运人的货物编成同一批次，打印包含各商品行的商业发票及装箱单。
        </p>
        <Button
          icon={<BookOpen size={15} />}
          onClick={() =>
            navigate('library', { type: 'detail', query: '签约与接单' })
          }
        >
          合同办理指南与模板
        </Button>
      </Drawer>
    </main>
  )
}
