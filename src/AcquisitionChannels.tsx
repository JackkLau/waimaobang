import { useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  Radio,
  Select as AntSelect,
} from 'antd'
import { ArrowUpRight, ChevronRight, Plus, Search } from 'lucide-react'
import { errorMessage } from './api'
import {
  acquisitionMethods,
  type AcquisitionMethod,
} from './acquisitionMethods'
import { salesRequest, type SalesRecord } from './salesModel'
import type { Customer, CustomerInput, Workspace } from './types'
import './acquisitionChannels.css'

type Props = {
  role?: string
  records: SalesRecord[]
  customers: Workspace['customers']
  onChange: () => Promise<void>
  openCustomer: (id: string) => void
}
type Fields = CustomerInput & {
  existingCustomerId?: string
  collectedAt: string
  evidence: string
  basis: string
  nextStep: string
}
const groups = ['全部', '主动开发', '买家来询', '关系引荐', '展会洽谈']
const Field = Form.Item
const required = [{ required: true, whitespace: true, message: '请填写此项' }]
const localDay = () => new Date().toLocaleDateString('en-CA')

function LeadDrawer({
  method,
  customers,
  records,
  onChange,
  openCustomer,
  onClose,
}: Omit<Props, 'role'> & { method: AcquisitionMethod; onClose: () => void }) {
  const [form] = Form.useForm<Fields>()
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [refreshError, setRefreshError] = useState(false)
  const email = (Form.useWatch('email', form) || '').trim().toLowerCase()
  const selectedId = Form.useWatch('existingCustomerId', form)
  const existingCustomer = customers.find((c) => c.id === selectedId)
  const directory = useMemo(() => {
    const byId = new Map(customers.map((customer) => [customer.id, customer]))
    const byEmail = new Map(
      customers.map((customer) => [customer.email.toLowerCase(), customer]),
    )
    const blocked = new Set<string>()
    for (const record of records) {
      if (record.kind !== 'contact' || !record.attrs.email) continue
      const normalized = record.attrs.email.toLowerCase()
      const customer = byId.get(record.customerId || '')
      if (customer && !byEmail.has(normalized))
        byEmail.set(normalized, customer)
      if (record.attrs.refusedAt) blocked.add(normalized)
    }
    return { byEmail, blocked }
  }, [customers, records])
  const match = directory.byEmail.get(email)
  const effectiveEmail =
    mode === 'existing' ? existingCustomer?.email.toLowerCase() : email
  const refused = Boolean(
    effectiveEmail && directory.blocked.has(effectiveEmail),
  )

  async function reload() {
    setBusy(true)
    try {
      await onChange()
      setRefreshError(false)
    } catch {
      setRefreshError(true)
    } finally {
      setBusy(false)
    }
  }
  async function submit(fields: Fields) {
    if (busy || saved || refused || (mode === 'new' && match)) return
    setBusy(true)
    setError('')
    try {
      const identity =
        mode === 'new'
          ? {
              company: fields.company,
              contact: fields.contact,
              country: fields.country,
              email: fields.email,
            }
          : { existingCustomerId: fields.existingCustomerId }
      const result = await salesRequest<{ id: string }>(
        '/api/sales/acquisition',
        {
          ...identity,
          channel: method.id,
          collectedAt: fields.collectedAt,
          evidence: fields.evidence,
          basis: fields.basis,
          nextStep: fields.nextStep,
        },
      )
      setSaved(result.id)
      await reload()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  function useExisting(customer: Customer) {
    setMode('existing')
    form.setFieldsValue({ existingCustomerId: customer.id })
    setError('')
  }
  const submitLabel = mode === 'new' ? '登记并创建客户' : '登记到客户档案'
  return (
    <Drawer
      open
      width="min(536px, 100vw)"
      title={method.name + ' · 登记线索'}
      onClose={busy ? undefined : onClose}
      closable={!busy}
      maskClosable={!busy}
      keyboard={!busy}
      footer={
        saved ? (
          <Button onClick={onClose}>关闭</Button>
        ) : (
          <div className="acq-drawer-actions">
            <Button onClick={onClose} disabled={busy}>
              取消
            </Button>
            <Button
              type="primary"
              loading={busy}
              aria-label={submitLabel}
              aria-busy={busy}
              disabled={busy || refused || Boolean(mode === 'new' && match)}
              onClick={() => form.submit()}
            >
              {submitLabel}
            </Button>
          </div>
        )
      }
    >
      {saved ? (
        <div className="acq-receipt" role="status">
          <Alert
            type="success"
            showIcon
            message="线索已登记"
            description="来源凭据、联系依据和下一步已写入客户跟进记录。"
          />
          {refreshError && (
            <Alert
              type="warning"
              showIcon
              message="列表刷新失败，登记结果已保存"
            />
          )}
          <div className="acq-drawer-actions">
            {refreshError && (
              <Button loading={busy} onClick={reload}>
                重新刷新列表
              </Button>
            )}
            <Button
              type="primary"
              disabled={busy || refreshError}
              onClick={() => openCustomer(saved)}
            >
              打开客户档案
            </Button>
          </div>
        </div>
      ) : (
        <Form
          noValidate
          form={form}
          layout="vertical"
          requiredMark
          onFinish={submit}
          disabled={busy}
          scrollToFirstError={{ focus: true }}
          initialValues={{ collectedAt: localDay() }}
        >
          <Field label="客户归属方式">
            <Radio.Group
              value={mode}
              onChange={(e) => {
                setMode(e.target.value)
                setError('')
              }}
              options={[
                { label: '新建客户', value: 'new' },
                { label: '关联已有客户', value: 'existing' },
              ]}
            />
          </Field>
          {mode === 'new' ? (
            <div className="acq-fields">
              <Field name="company" label="公司名称" rules={required}>
                <Input maxLength={180} />
              </Field>
              <Field name="country" label="国家或地区" rules={required}>
                <Input maxLength={100} />
              </Field>
              <Field name="contact" label="联系人" rules={required}>
                <Input maxLength={120} />
              </Field>
              <Field
                name="email"
                label="业务邮箱"
                validateTrigger="onBlur"
                rules={[
                  ...required,
                  { type: 'email', message: '请填写有效邮箱' },
                ]}
              >
                <Input type="email" maxLength={254} />
              </Field>
            </div>
          ) : (
            <Field
              name="existingCustomerId"
              label="选择已有客户"
              extra="仅追加来源记录，按客户主邮箱检查拒联状态。"
              rules={[{ required: true, message: '请选择客户' }]}
            >
              <AntSelect
                showSearch
                optionFilterProp="label"
                placeholder="按公司或业务邮箱查找"
                notFoundContent="没有匹配的可见客户"
                options={customers.map((c) => ({
                  value: c.id,
                  label: c.company + ' · ' + c.email,
                }))}
              />
            </Field>
          )}
          {refused ? (
            <Alert
              className="acq-inline"
              type="warning"
              showIcon
              message="此邮箱已标记拒联，登记已暂停。"
            />
          ) : (
            mode === 'new' &&
            match && (
              <Alert
                className="acq-inline"
                type="info"
                showIcon
                message={'此邮箱已关联 ' + match.company}
                action={
                  <Button size="small" onClick={() => useExisting(match)}>
                    关联该客户
                  </Button>
                }
              />
            )
          )}
          <Field name="collectedAt" label="采集日期" rules={required}>
            <Input type="date" />
          </Field>
          <Field name="evidence" label="来源凭据" rules={required}>
            <Input maxLength={360} placeholder={method.evidence} />
          </Field>
          <Field name="basis" label="联系依据与范围" rules={required}>
            <Input
              maxLength={280}
              placeholder="例如，买家在邮件中要求报价；未确认时写明待核实"
            />
          </Field>
          <Field name="nextStep" label="下一步与时间" rules={required}>
            <Input.TextArea
              maxLength={500}
              autoSize={{ minRows: 2, maxRows: 5 }}
              placeholder={method.next}
            />
          </Field>
          {error && (
            <Alert role="alert" type="error" showIcon message={error} />
          )}
        </Form>
      )}
    </Drawer>
  )
}

export default function AcquisitionChannels({
  role,
  records,
  customers,
  onChange,
  openCustomer,
}: Props) {
  const [group, setGroup] = useState('全部')
  const [selectedId, setSelectedId] = useState('buyer-site')
  const [editing, setEditing] = useState<AcquisitionMethod | null>(null)
  const [query, setQuery] = useState('')
  const visible = acquisitionMethods.filter(
    (method) =>
      (group === '全部' || method.group === group) &&
      (method.name + method.suitable + method.steps.join(''))
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  )
  const selected =
    visible.find((method) => method.id === selectedId) || visible[0]
  const byChannel = useMemo(() => {
    const map = new Map<string, Customer[]>()
    for (const c of customers) {
      const channels = new Set(c.notes.map((note) => note.acquisitionChannel))
      for (const channel of channels) {
        if (!channel) continue
        const list = map.get(channel) || []
        list.push(c)
        map.set(channel, list)
      }
    }
    return map
  }, [customers])
  const linked = selected ? byChannel.get(selected.id) || [] : []
  const canRegister =
    role === undefined || ['admin', 'sales_lead', 'sales'].includes(role)
  return (
    <section className="acq" aria-label="获客渠道手册">
      <header className="acq-heading">
        <div>
          <h2>获客渠道手册</h2>
          <p>
            选择方法，查看从哪里找买家、如何判断需求，并把来源交给客户负责人。
          </p>
        </div>
        <Input
          aria-label="搜索获客方法"
          className="acq-search"
          allowClear
          prefix={<Search size={15} />}
          placeholder="搜索方法或场景"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>
      <div className="acq-filters" aria-label="获客方式">
        {groups.map((g) => (
          <button
            type="button"
            key={g}
            aria-pressed={group === g}
            onClick={() => setGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>
      {!selected ? (
        <Empty description="没有匹配的获客方法">
          <Button
            onClick={() => {
              setQuery('')
              setGroup('全部')
            }}
          >
            清除筛选
          </Button>
        </Empty>
      ) : (
        <div className="acq-layout">
          <nav aria-label="渠道方法" className="acq-index">
            {visible.map((method) => (
              <button
                type="button"
                key={method.id}
                aria-pressed={method.id === selected.id}
                onClick={() => setSelectedId(method.id)}
              >
                <span>{method.name}</span>
                <span className="acq-index-end">
                  {(byChannel.get(method.id)?.length || 0) > 0 && (
                    <small title="本渠道关联客户数">
                      {byChannel.get(method.id)?.length}
                    </small>
                  )}
                  <ChevronRight size={14} />
                </span>
              </button>
            ))}
          </nav>
          <div className="acq-mobile-methods">
            <label htmlFor="acq-mobile-method">渠道方法</label>
            <AntSelect
              id="acq-mobile-method"
              value={selected.id}
              onChange={setSelectedId}
              options={visible.map((method) => ({
                value: method.id,
                label: method.name,
              }))}
            />
          </div>
          <article className="acq-method">
            <div className="acq-method-title">
              <div>
                {selected.group !== selected.name && <p>{selected.group}</p>}
                <h3>{selected.name}</h3>
              </div>
              {canRegister && (
                <Button
                  type="primary"
                  icon={<Plus size={15} />}
                  onClick={() => setEditing(selected)}
                >
                  登记线索
                </Button>
              )}
            </div>
            <p className="acq-suitable">{selected.suitable}</p>
            <h4>执行步骤</h4>
            <ol>
              {selected.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <div className="acq-evidence">
              <strong>登记时保留</strong>
              <span>{selected.evidence}</span>
            </div>
            {selected.source && (
              <a
                className="acq-source"
                href={selected.source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {selected.source.label}
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            )}
            <details className="acq-linked" key={selected.id}>
              <summary>
                {role === 'sales' ? '我的关联客户' : '关联客户'} ·{' '}
                {linked.length}
              </summary>
              {linked.length ? (
                <ul>
                  {linked.map((c) => (
                    <li key={c.id}>
                      <button onClick={() => openCustomer(c.id)}>
                        {c.company}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>本渠道尚无可见的客户登记。</p>
              )}
            </details>
          </article>
        </div>
      )}
      {editing && (
        <LeadDrawer
          method={editing}
          customers={customers}
          records={records}
          onChange={onChange}
          openCustomer={openCustomer}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}
