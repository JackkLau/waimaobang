import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Drawer,
  Empty,
  Input,
  Select,
  Spin,
  Table,
  Tag,
} from 'antd'
import { BookOpen, Download, History, Plus, Search } from 'lucide-react'
import { errorMessage } from './api'
import type { Navigate, Product, Workspace } from './types'
import {
  gross,
  labels,
  optionsFor,
  salesCsv,
  salesModules,
  salesRequest,
  type LinkKey,
  type SalesKind,
  type SalesRecord,
  type SalesState,
} from './salesModel'
import { LeadImport, MergeCustomers } from './salesLeads'
import { TierEditor, tiersFrom } from './salesTiers'
import { SalesGuide, type SalesTab } from './salesGuide'
import OutreachTemplates from './OutreachTemplates'
import { contactEntries, emailKey, optedOutEmails } from './customerContacts'
import './sales.css'
type Props = {
  role?: string
  data: Workspace
  products: Product[]
  refresh: () => Promise<void>
  navigate: Navigate
}
const groups = ['获客与客户', '商品与供货', '询价与报价', '成交归档']
const kinds = Object.keys(salesModules) as SalesKind[]
type Tab = SalesTab
const empty: SalesState = {
  salespeople: [],
  records: [],
  intakes: [],
  aliases: [],
  archives: [],
}
const now = () => new Date().toLocaleDateString('en-CA')
const qty = (n: number) =>
  n.toLocaleString('zh-CN', { maximumFractionDigits: 3 })
const safeFile = (url: string) => /^\/api\/files\/[\w-]+$/.test(url)
type Selection = Partial<Record<LinkKey, string>>
function recordLabel(r: SalesRecord, data: Workspace, products: Product[]) {
  return (
    [
      data.customers.find((v) => v.id === r.customerId)?.company,
      products.find((v) => v.id === r.productId)?.sku,
      r.attrs.title ||
        r.attrs.owner ||
        r.attrs.supplier ||
        r.attrs.name ||
        r.attrs.version,
    ]
      .filter(Boolean)
      .join(' · ') || r.id.slice(0, 12)
  )
}
function remind(r: SalesRecord) {
  const a = r.attrs
  if (
    r.kind === 'assignment' &&
    !a.respondedAt &&
    a.deadline &&
    new Date(a.deadline) < new Date()
  )
    return '首响逾期'
  if (r.kind === 'followup' && a.status !== '完成' && a.nextDate < now())
    return '跟进逾期'
  if (r.kind === 'quoteVersion' && a.validUntil < now()) return '报价已过期'
  return a.state || a.status || a.stage || a.conclusion || ''
}
function printDocument(
  kind: 'PI' | 'Quote',
  r: SalesRecord,
  data: Workspace,
  products: Product[],
  state: SalesState,
) {
  const v =
    r.kind === 'confirmation'
      ? state.records.find((v) => v.id === r.parentId)
      : r
  if (!v) return
  const a = v.attrs,
    p = products.find((x) => x.id === v.productId),
    c = data.customers.find((x) => x.id === v.customerId)
  const rows: (string | number)[][] = [
    [
      kind === 'PI' ? '形式发票 / Proforma invoice' : '报价 / Quotation',
      kind + '-' + v.id.slice(0, 12) + '-' + a.version,
    ],
    ['卖方 / Seller', a.seller || ''],
    ['卖方地址 / Seller address', a.sellerAddress || ''],
    ['客户 / Buyer', a.buyerSnapshot || c?.company || ''],
    ['SKU', a.skuSnapshot || p?.sku || ''],
    ['品名 / Product', a.nameSnapshot || p?.name || ''],
    ['规格 / Specification', a.specificationSnapshot || ''],
    ['装箱参数 / Carton specification', a.packingSnapshot || ''],
    ['数量 / Quantity', a.quantity],
    ['币种 / Currency', a.currency],
    ['单价 / Unit price', a.price],
    ['总额 / Total', (Number(a.price) * Number(a.quantity)).toFixed(2)],
    [
      '阶梯价格 / Quantity breaks',
      tiersFrom(a.tierText)
        .map((t) => t.quantity + '+ ' + t.price)
        .join(' / '),
    ],
    ['交货条款 / Delivery terms', a.incoterm + ' ' + a.place],
    ['付款条件 / Payment terms', a.payment],
    ['交期 / Delivery date', a.delivery],
    ['有效至 / Valid until', a.validUntil],
  ]
  if (r.kind === 'confirmation')
    rows.push(
      ['客户采购单 / Buyer PO', r.attrs.purchaseOrder],
      ['买方确认 / Confirmed by', r.attrs.acceptedBy],
      ['确认日 / Date', r.attrs.confirmationDate],
    )
  salesCsv(rows[0][1].toString(), rows)
}
function Packing({ a }: { a: Record<string, string> }) {
  const [count, setCount] = useState(1)
  const each = Number(a.perCarton),
    boxes = each > 0 ? Math.ceil(count / each) : 0
  const cbm =
    (boxes *
      Number(a.length || 0) *
      Number(a.width || 0) *
      Number(a.height || 0)) /
    1e6
  return (
    <div className="sales-output">
      <strong>装箱试算</strong>
      <label>
        出货数量
        <input
          aria-label="出货数量"
          type="number"
          min="1"
          value={count}
          onChange={(e) => setCount(Math.max(1, Number(e.target.value)))}
        />
      </label>
      <p>
        {qty(boxes)} 箱 · {qty(cbm)} m³ · 毛重上限{' '}
        {qty(boxes * Number(a.gross || 0))} kg · 净重估算{' '}
        {qty(each ? (count / each) * Number(a.net || 0) : 0)} kg
      </p>
      <Button
        size="small"
        onClick={() =>
          salesCsv('装箱试算', [
            [
              '出货数量',
              '箱数',
              '每箱数量',
              '总体积 m³',
              '毛重上限 kg',
              '净重估算 kg',
            ],
            [
              count,
              boxes,
              each,
              cbm,
              boxes * Number(a.gross || 0),
              each ? (count / each) * Number(a.net || 0) : 0,
            ],
          ])
        }
      >
        导出装箱参数
      </Button>
    </div>
  )
}
function Cost({ a }: { a: Record<string, string> }) {
  const v = gross(a)
  return (
    <div className="sales-output">
      预计成本 {a.currency} {qty(v.cost)} · 毛利 {qty(v.profit)} · 毛利率{' '}
      {qty(v.margin)}%
    </div>
  )
}
export interface SalesEditorInput {
  kind: SalesKind
  record?: SalesRecord
  initialCustomerId?: string
  initialAttrs?: Record<string, string>
}
export function SalesEditor({
  kind,
  record,
  initialCustomerId,
  initialAttrs,
  data,
  products,
  state,
  close,
  saved,
}: {
  state: SalesState
  close: () => void
  saved: () => Promise<void>
} & SalesEditorInput &
  Pick<Props, 'data' | 'products'>) {
  const mod = salesModules[kind],
    [attrs, setAttrs] = useState<Record<string, string>>(() =>
      record
        ? { ...record.attrs }
        : {
            ...Object.fromEntries(
              mod.fields.map((f) => [
                f.key,
                f.options?.[0] ||
                  (['currency', 'costCurrency'].includes(f.key)
                    ? 'USD'
                    : f.key === 'rate'
                      ? '1'
                      : ''),
              ]),
            ),
            ...initialAttrs,
          },
    ),
    [links, setLinks] = useState<Selection>(() => {
      const v: Selection = initialCustomerId
        ? { customerId: initialCustomerId }
        : {}
      for (const key of Object.keys(labels) as LinkKey[])
        if (record?.[key]) v[key] = record[key] || ''
      return v
    })
  const [replyProduct, setReplyProduct] = useState(''),
    [replyQuantity, setReplyQuantity] = useState(1),
    [replyResult, setReplyResult] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [upload, setUpload] = useState(''),
    [history, setHistory] = useState<SalesRecord[]>([]),
    [historyVisible, setHistoryVisible] = useState(false)
  const [pickTemplate, setPickTemplate] = useState(false)
  const upd = (k: string, v: string) => setAttrs((p) => ({ ...p, [k]: v }))
  const changeLink = (k: LinkKey, v: string) => {
    setLinks((prev) => ({
      ...prev,
      [k]: v,
      ...(k === 'quoteId' ? { parentId: undefined } : {}),
    }))
    if (k === 'quoteId' && kind === 'quoteVersion') {
      const q = data.quotes.find((x) => x.id === v)
      if (q)
        setAttrs((old) => ({
          ...old,
          quantity: String(q.quantity),
          price: String(q.unitPrice),
          currency: q.currency,
          payment: q.terms,
          version:
            'V' +
            (1 +
              state.records.filter(
                (r) => r.quoteId === q.id && r.kind === 'quoteVersion',
              ).length),
        }))
    }
    if (k === 'customerId' && kind === 'outreach') {
      const c = data.customers.find((x) => x.id === v)
      if (c)
        setAttrs((old) => ({
          ...old,
          email: c.email,
          contactId: '',
          basis: '',
          subject: '',
          message: '',
          templateId: '',
          templateLanguage: '',
          channel: 'Email',
        }))
    }
  }
  const locked = Boolean(
    record &&
    (kind === 'confirmation' ||
      (kind === 'quoteVersion' && record.attrs.state === '已发出')),
  )
  const selectedQuote = state.records.find((r) => r.id === links.parentId)
  const company = data.customers.find((c) => c.id === links.customerId)
  const contacts =
    kind === 'outreach' && company
      ? contactEntries([company], state.records).filter((r) => r.attrs.email)
      : []
  const denied =
    kind === 'outreach' ? optedOutEmails(state.records) : new Set<string>()
  const historicalRecipient =
    record?.kind === 'outreach' &&
    (denied.has(emailKey(record.attrs.email)) ||
      Boolean(
        record.attrs.contactId &&
        !contacts.some(
          (c) =>
            c.record?.id === record.attrs.contactId &&
            emailKey(c.attrs.email) === emailKey(record.attrs.email),
        ),
      ))
  const readOnlyField = (key: string) =>
    locked ||
    Boolean(
      historicalRecipient && !['reply', 'nextDate', 'owner'].includes(key),
    )
  const supplyDate = attrs.rateDate || attrs.neededDate || now()
  const candidates = state.records
    .filter(
      (r) =>
        r.kind === 'supply' &&
        r.productId === links.productId &&
        r.attrs.validFrom <= supplyDate &&
        r.attrs.validUntil >= supplyDate &&
        Number(r.attrs.minQty) <= Number(attrs.quantity || 1),
    )
    .sort((a, b) => Number(b.attrs.minQty) - Number(a.attrs.minQty))
  async function attach(k: string, file?: File) {
    if (!file) return
    setUpload(k)
    setError('')
    try {
      const fd = new FormData()
      fd.append('file', file)
      const result = await salesRequest<{ url: string }>('/api/files', fd)
      upd(k, result.url)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUpload('')
    }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy || upload) return
    setBusy(true)
    setError('')
    try {
      await salesRequest(
        '/api/sales/records' + (record ? '/' + record.id : ''),
        { kind, ...links, attrs, revision: record?.revision || 0 },
        record ? 'PUT' : 'POST',
      )
      await saved()
      close()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Drawer
      open
      width="min(100%, 650px)"
      title={mod.title}
      onClose={() => !busy && !upload && close()}
    >
      <form className="sales-editor" onSubmit={save}>
        <div className="sales-form-grid">
          {mod.links.map((key) => (
            <label key={key}>
              {labels[key]}
              <Select
                aria-label={labels[key]}
                showSearch
                optionFilterProp="label"
                disabled={
                  Boolean(record) ||
                  Boolean(initialCustomerId && key === 'customerId') ||
                  busy
                }
                placeholder="选择关联记录"
                options={optionsFor(key, data, products, state, links.quoteId)}
                value={links[key]}
                onChange={(v) => changeLink(key, v)}
              />
            </label>
          ))}
        </div>
        {selectedQuote && (
          <Alert
            type="info"
            message={
              '已发版本 ' +
              selectedQuote.attrs.version +
              ' · ' +
              selectedQuote.attrs.quantity +
              ' × ' +
              selectedQuote.attrs.currency +
              ' ' +
              selectedQuote.attrs.price +
              ' · ' +
              selectedQuote.attrs.payment
            }
          />
        )}
        {kind === 'contact' && (
          <p>
            邮箱、电话、WhatsApp、微信、LinkedIn
            至少填写一项。主档联系人需保留商务邮箱。
          </p>
        )}
        {kind === 'outreach' && (
          <>
            <div className="sales-output outreach-tools">
              <label>
                选择已登记收件人
                <Select
                  aria-label="选择已登记收件人"
                  disabled={!company || busy || historicalRecipient}
                  placeholder="选择客户后可选取名下联系人"
                  value={
                    contacts.find(
                      (c) => emailKey(c.attrs.email) === emailKey(attrs.email),
                    )?.attrs.email
                  }
                  options={contacts.map((c) => ({
                    value: c.attrs.email,
                    label:
                      c.attrs.name +
                      ' · ' +
                      c.attrs.email +
                      (denied.has(emailKey(c.attrs.email)) ? '（已拒联）' : ''),
                    disabled: denied.has(emailKey(c.attrs.email)),
                  }))}
                  onChange={(v) => {
                    const r = contacts.find((c) => c.attrs.email === v)
                    setAttrs((old) => ({
                      ...old,
                      email: v,
                      contactId: r?.record?.id || '',
                      basis: r?.attrs.basis || '',
                      message: '',
                      subject: '',
                      templateId: '',
                      templateLanguage: '',
                    }))
                  }}
                />
              </label>
              <Button
                size="small"
                aria-expanded={pickTemplate}
                disabled={!company || busy || historicalRecipient}
                onClick={() => setPickTemplate(!pickTemplate)}
              >
                {pickTemplate ? '收起邮件模板' : '选用邮件模板'}
              </Button>
            </div>
            {pickTemplate && company && (
              <OutreachTemplates
                mode="picker"
                customers={[company]}
                records={state.records}
                initialCustomerId={company.id}
                initialTemplateId={attrs.templateId}
                initialEmail={attrs.email}
                initialLanguage={attrs.templateLanguage === 'zh' ? 'zh' : 'en'}
                onApply={({ customerId: _id, ...draft }) => {
                  setAttrs((old) => ({ ...old, ...draft }))
                  setPickTemplate(false)
                }}
              />
            )}
            {historicalRecipient ? (
              <Alert
                type="info"
                showIcon
                message="收件人已拒联或联系方式已更新。仍可补记这封邮件的回复、跟进日期和负责人。"
              />
            ) : (
              denied.has(emailKey(attrs.email)) && (
                <Alert
                  type="warning"
                  showIcon
                  message="该邮箱已登记拒联，请核对收件人。"
                />
              )
            )}
          </>
        )}
        {(kind === 'rfq' || kind === 'cost') && candidates.length > 0 && (
          <label>
            按数量与日期选用供货价
            <Select
              placeholder="选用供应商报价"
              options={candidates.map((r) => ({
                value: r.id,
                label:
                  r.attrs.supplier +
                  ' · ' +
                  r.attrs.minQty +
                  '+ · ' +
                  r.attrs.currency +
                  ' ' +
                  r.attrs.unitCost,
              }))}
              onChange={(id) => {
                const a = candidates.find((r) => r.id === id)!.attrs
                setAttrs((prev) =>
                  kind === 'cost'
                    ? {
                        ...prev,
                        unitCost: a.unitCost,
                        costCurrency: a.currency,
                        supplierRef: a.supplier + ' / ' + a.version,
                      }
                    : {
                        ...prev,
                        supplier: a.supplier,
                        price: a.unitCost,
                        currency: a.currency,
                        validUntil: a.validUntil,
                        response: a.version + ' · 起订 ' + a.minQty,
                      },
                )
              }}
            />
          </label>
        )}
        <div className="sales-form-grid">
          {mod.fields.map((f) => (
            <label
              key={f.key}
              className={
                f.type === 'textarea' || f.type === 'file' ? 'wide' : ''
              }
            >
              {f.label}
              {f.required ? ' *' : ''}
              {f.key === 'tierText' ? (
                <TierEditor
                  disabled={locked || busy}
                  value={attrs[f.key] || ''}
                  change={(v) => upd(f.key, v)}
                />
              ) : f.key === 'ownerId' ? (
                <Select
                  aria-label={f.label}
                  disabled={!state.salespeople?.length || locked || busy}
                  allowClear
                  value={attrs.ownerId || undefined}
                  options={state.salespeople || []}
                  placeholder="选择已启用的业务员"
                  onChange={(v) => {
                    upd('ownerId', v || '')
                    if (kind === 'assignment' && v)
                      upd(
                        'owner',
                        state.salespeople.find((x) => x.value === v)?.label ||
                          '',
                      )
                  }}
                />
              ) : f.type === 'select' ? (
                <Select
                  aria-label={f.label}
                  value={attrs[f.key] || undefined}
                  disabled={locked || busy}
                  options={f.options?.map((value) => ({ value, label: value }))}
                  onChange={(v) => upd(f.key, v)}
                />
              ) : f.type === 'textarea' ? (
                <textarea
                  required={f.required}
                  readOnly={readOnlyField(f.key)}
                  value={attrs[f.key] || ''}
                  onChange={(e) => upd(f.key, e.target.value)}
                  rows={f.key === 'message' && kind === 'outreach' ? 7 : 2}
                />
              ) : f.type === 'file' ? (
                <>
                  {attrs[f.key] && safeFile(attrs[f.key]) && (
                    <a href={attrs[f.key]} target="_blank" rel="noreferrer">
                      下载已关联附件
                    </a>
                  )}
                  {!locked && (
                    <input
                      type="file"
                      disabled={Boolean(upload) || busy}
                      accept=".pdf,.png,.jpeg,.jpg,.txt,.csv"
                      onChange={(e) => void attach(f.key, e.target.files?.[0])}
                    />
                  )}
                </>
              ) : (
                <input
                  type={f.type}
                  step={f.type === 'number' ? 'any' : undefined}
                  readOnly={readOnlyField(f.key)}
                  required={f.required}
                  value={
                    f.type === 'datetime-local' && attrs[f.key]?.endsWith('Z')
                      ? new Date(
                          new Date(attrs[f.key]).getTime() -
                            new Date(attrs[f.key]).getTimezoneOffset() * 60000,
                        )
                          .toISOString()
                          .slice(0, 16)
                      : attrs[f.key] || ''
                  }
                  onChange={(e) => {
                    if (kind === 'outreach' && f.key === 'email') {
                      const email = e.target.value
                      setAttrs((old) => ({
                        ...old,
                        email,
                        contactId: '',
                        basis: '',
                      }))
                      return
                    }
                    upd(
                      f.key,
                      f.type === 'datetime-local' && e.target.value
                        ? new Date(e.target.value).toISOString()
                        : e.target.value,
                    )
                  }}
                />
              )}
            </label>
          ))}
        </div>
        {kind === 'outreach' && record?.attrs.reply && (
          <div className="sales-output">
            <strong>将已保存的回复转为询盘</strong>
            <Select
              aria-label="回复询盘商品"
              placeholder="选择商品"
              value={replyProduct || undefined}
              options={optionsFor('productId', data, products, state)}
              onChange={setReplyProduct}
            />
            <label>
              询价数量
              <input
                type="number"
                min={1}
                step={1}
                value={replyQuantity}
                onChange={(e) => setReplyQuantity(Number(e.target.value))}
              />
            </label>
            <Button
              disabled={!replyProduct || replyQuantity < 1 || busy}
              onClick={async () => {
                setBusy(true)
                try {
                  const x = await salesRequest<{ id: string }>(
                    '/api/sales/outreach/' + record.id + '/inquiry',
                    { productId: replyProduct, quantity: replyQuantity },
                  )
                  setReplyResult('已生成询盘 ' + x.id)
                  await saved()
                } catch (e) {
                  setError(errorMessage(e))
                } finally {
                  setBusy(false)
                }
              }}
            >
              生成买家询盘
            </Button>
            {replyResult && <p>{replyResult}</p>}
          </div>
        )}
        {kind === 'packing' && <Packing a={attrs} />}{' '}
        {kind === 'cost' && <Cost a={attrs} />}
        {error && <Alert type="error" showIcon message={error} />}
        <div className="sales-actions">
          {!locked && (
            <Button
              type="primary"
              htmlType="submit"
              loading={busy}
              disabled={
                Boolean(upload) ||
                (kind === 'outreach' &&
                  !historicalRecipient &&
                  denied.has(emailKey(attrs.email)))
              }
            >
              {kind === 'outreach' ? '保存实际触达记录' : '保存记录'}
            </Button>
          )}
          {record && (
            <Button
              icon={<History size={14} />}
              onClick={async () => {
                try {
                  setHistory(
                    await salesRequest('/api/sales/history/' + record.id),
                  )
                  setHistoryVisible(true)
                } catch (e) {
                  setError(errorMessage(e))
                }
              }}
            >
              版本历史
            </Button>
          )}
          {record && (kind === 'quoteVersion' || kind === 'confirmation') && (
            <Button
              icon={<Download size={14} />}
              onClick={() =>
                printDocument(
                  kind === 'confirmation' ? 'PI' : 'Quote',
                  record,
                  data,
                  products,
                  state,
                )
              }
            >
              {kind === 'confirmation' ? '下载形式发票' : '下载双语报价'}
            </Button>
          )}
        </div>
        {record?.kind === 'quoteVersion' && record.attrs.state === '已发出' && (
          <Button
            size="small"
            onClick={() => printDocument('PI', record, data, products, state)}
          >
            生成形式发票
          </Button>
        )}
        {historyVisible &&
          history.map((r) => (
            <details key={r.revision}>
              <summary>
                第 {r.revision} 次保存 ·{' '}
                {new Date(r.updatedAt).toLocaleString()}
              </summary>
              <dl>
                {mod.fields
                  .filter((f) => r.attrs[f.key])
                  .map((f) => (
                    <div key={f.key}>
                      <dt>{f.label}</dt>
                      <dd>{r.attrs[f.key]}</dd>
                    </div>
                  ))}
              </dl>
            </details>
          ))}
      </form>
    </Drawer>
  )
}
export default function SalesDesk({
  role,
  data,
  products,
  refresh,
  navigate,
}: Props) {
  const [guideStage, setGuideStage] = useState<SalesTab | null>(null)
  const [state, setState] = useState<SalesState>(empty),
    [ready, setReady] = useState(false),
    [tab, setTab] = useState<Tab>('assignment'),
    [group, setGroup] = useState(groups[0]),
    [editor, setEditor] = useState<{
      kind: SalesKind
      record?: SalesRecord
    } | null>(null),
    [query, setQuery] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [archive, setArchive] = useState<Record<string, unknown> | null>(null)
  const load = useCallback(async () => {
    const s = await salesRequest<SalesState>('/api/sales/state')
    setState(s)
    setReady(true)
    setError('')
  }, [])
  useEffect(() => {
    load().catch((e) => setError(errorMessage(e)))
  }, [load])
  const update = async () => {
    await Promise.all([load(), refresh()])
    setNotice('业务数据已更新')
  }
  const select = (g: string, k: Tab) => {
    setGroup(g)
    setTab(k)
    setQuery('')
    setNotice('')
  }
  const rep = role === 'sales'
  const allowed = rep
    ? kinds.filter((k) =>
        [
          'assignment',
          'contact',
          'verification',
          'outreach',
          'followup',
          'opportunity',
          'sample',
        ].includes(k),
      )
    : kinds
  const mods = allowed.filter((k) => salesModules[k].group === group),
    extra: Tab[] =
      !rep && group === groups[0]
        ? ['import', 'merge']
        : group === groups[3]
          ? ['archives']
          : []
  const label = (k: Tab) =>
    k === 'merge'
      ? '客户查重与合并'
      : k === 'import'
        ? '渠道线索导入'
        : k === 'archives'
          ? '冻结订单快照'
          : salesModules[k].title
  const rows = state.records.filter(
    (r) =>
      r.kind === tab &&
      [recordLabel(r, data, products), ...Object.values(r.attrs)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  return (
    <div className="sales-page">
      <div className="ops-heading">
        <div>
          <h1>销售业务中心</h1>
          <p>从渠道线索、商品供货到买方确认，在同一笔业务下维护依据与版本。</p>
        </div>
        <Button onClick={() => navigate('acquisition')}>打开获客工作台</Button>
      </div>
      <Button
        className="sales-guide-button"
        icon={<BookOpen size={15} />}
        onClick={() => setGuideStage(tab)}
      >
        当前环节办理指南
      </Button>
      <SalesGuide
        stage={guideStage}
        close={() => setGuideStage(null)}
        navigate={navigate}
      />
      <nav className="sales-groups" aria-label="销售业务领域">
        {groups
          .filter(
            (g) => !rep || allowed.some((k) => salesModules[k].group === g),
          )
          .map((g) => (
            <button
              key={g}
              aria-pressed={g === group}
              onClick={() =>
                select(
                  g,
                  allowed.find((k) => salesModules[k].group === g) ||
                    'archives',
                )
              }
            >
              {g}
            </button>
          ))}
      </nav>
      {error && (
        <Alert
          type="error"
          message={error}
          action={
            <Button
              size="small"
              onClick={() => load().catch((e) => setError(errorMessage(e)))}
            >
              重试
            </Button>
          }
        />
      )}
      {notice && (
        <Alert
          type="success"
          message={notice}
          closable
          onClose={() => setNotice('')}
        />
      )}
      <div className="sales-body">
        <nav className="sales-sub" aria-label="销售功能">
          {[...mods, ...extra].map((k) => (
            <button
              key={k}
              aria-pressed={tab === k}
              onClick={() => select(group, k)}
            >
              {label(k)}
            </button>
          ))}
        </nav>
        <section className="sales-panel">
          {!ready ? (
            <Spin />
          ) : tab === 'import' ? (
            <LeadImport {...{ data, state, onChange: update }} />
          ) : tab === 'merge' ? (
            <MergeCustomers {...{ data, state, onChange: update }} />
          ) : tab === 'archives' ? (
            <>
              <h2>冻结订单快照</h2>
              {state.archives.length ? (
                state.archives.map((id) => (
                  <div className="sales-archive" key={id}>
                    <strong>
                      {data.orders.find((o) => o.id === id)?.code || id}
                    </strong>
                    <Button
                      onClick={async () => {
                        try {
                          setArchive(
                            await salesRequest('/api/sales/archive/' + id),
                          )
                        } catch (e) {
                          setError(errorMessage(e))
                        }
                      }}
                    >
                      查看成交快照
                    </Button>
                  </div>
                ))
              ) : (
                <Empty description="新销售订单生成后将保存快照" />
              )}
            </>
          ) : (
            <>
              <div className="sales-title">
                <h2>{label(tab)}</h2>
                {tab === 'contact' && (
                  <Button
                    onClick={() =>
                      navigate('acquisition', {
                        type: 'detail',
                        acquisitionTab: 'contacts',
                      })
                    }
                  >
                    打开客户通讯录
                  </Button>
                )}
                {tab === 'outreach' && (
                  <Button
                    onClick={() =>
                      navigate('acquisition', {
                        type: 'detail',
                        acquisitionTab: 'templates',
                      })
                    }
                  >
                    打开邮件模板库
                  </Button>
                )}
                {(tab === 'supply' || tab === 'rfq') && (
                  <Button
                    onClick={() =>
                      navigate('library', {
                        type: 'detail',
                        libraryTab: 'suppliers',
                      })
                    }
                  >
                    查国内供应商
                  </Button>
                )}
                <Button
                  type="primary"
                  icon={<Plus size={15} />}
                  onClick={() => setEditor({ kind: tab })}
                >
                  新增记录
                </Button>
              </div>
              {tab === 'opportunity' && (
                <div className="sales-stages">
                  {['询价', '寄样', '报价', '谈判', '成交', '丢单'].map((s) => (
                    <Tag key={s} onClick={() => setQuery(s)}>
                      {s}{' '}
                      {
                        state.records.filter(
                          (r) => r.kind === tab && r.attrs.stage === s,
                        ).length
                      }
                    </Tag>
                  ))}
                </div>
              )}
              <Input
                aria-label="检索业务记录"
                allowClear
                prefix={<Search size={14} />}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索客户、SKU、状态或负责人"
              />
              <Table
                rowKey="id"
                pagination={{ pageSize: 8, hideOnSinglePage: true }}
                dataSource={rows}
                scroll={{ x: 515 }}
                columns={[
                  {
                    title: '关联与记录',
                    render: (_, r) => (
                      <Button
                        type="link"
                        onClick={() => setEditor({ kind: r.kind, record: r })}
                      >
                        {recordLabel(r, data, products)}
                      </Button>
                    ),
                  },
                  { title: '状态', render: (_, r) => remind(r) || '已登记' },
                  {
                    title: '修改日期',
                    render: (_, r) =>
                      new Date(r.updatedAt).toLocaleDateString(),
                  },
                  { title: '版本', dataIndex: 'revision' },
                ]}
                locale={{ emptyText: <Empty description="暂无匹配记录" /> }}
              />
              {tab === 'assignment' && state.intakes.length > 0 && (
                <details open>
                  <summary>买家提交的询盘资料</summary>
                  {state.intakes.map((i) => (
                    <div key={i.inquiryId} className="sales-intake">
                      <button
                        onClick={() =>
                          navigate('inquiries', {
                            type: 'detail',
                            id: i.inquiryId,
                          })
                        }
                      >
                        {i.inquiryId.slice(0, 12)}
                      </button>
                      <span>
                        {i.destination} · {i.language} · {i.source}
                      </span>
                      {i.filename && (
                        <a href={'/api/sales/inquiry-files/' + i.inquiryId}>
                          下载 {i.filename}
                        </a>
                      )}
                    </div>
                  ))}
                </details>
              )}
              {tab === 'confirmation' && (
                <Button onClick={() => navigate('quotes')}>
                  打开报价管理并转订单
                </Button>
              )}
              {tab === 'verification' && (
                <a
                  href="https://find-and-update.company-information.service.gov.uk/"
                  rel="noreferrer"
                  target="_blank"
                >
                  查英国 Companies House 登记原文
                </a>
              )}
            </>
          )}
        </section>
      </div>
      {editor && (
        <SalesEditor
          {...{
            ...editor,
            data,
            products,
            state,
            close: () => setEditor(null),
            saved: update,
          }}
        />
      )}
      <Drawer
        open={Boolean(archive)}
        onClose={() => setArchive(null)}
        title="订单成交时的冻结数据"
        width="min(95vw,650px)"
      >
        {archive &&
          Object.entries(archive).map(([k, v]) => (
            <section key={k}>
              <h3>
                {{
                  order: '订单',
                  product: '商品',
                  quote: '报价',
                  version: '成交版本',
                  confirmation: '客方确认',
                  specifications: '规格档案',
                }[k] || k}
              </h3>
              <pre className="sales-snapshot">{JSON.stringify(v, null, 2)}</pre>
            </section>
          ))}
      </Drawer>
    </div>
  )
}
