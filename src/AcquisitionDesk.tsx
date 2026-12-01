import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Empty, Input, Spin, Table } from 'antd'
import {
  BookOpen,
  BookUser,
  Mail,
  MessagesSquare,
  Plus,
  Search,
  Telescope,
} from 'lucide-react'
import { errorMessage } from './api'
import AcquisitionChannels from './AcquisitionChannels'
import ContactDirectory from './ContactDirectory'
import OutreachTemplates, {
  type OutreachTemplateDraft,
} from './OutreachTemplates'
import { SalesEditor, type SalesEditorInput } from './SalesDesk'
import { salesRequest, type SalesRecord, type SalesState } from './salesModel'
import type { ContactEntry } from './customerContacts'
import type {
  AcquisitionTab,
  Navigate,
  Product,
  RouteAction,
  Workspace,
} from './types'
import type { Role } from './teamApi'
import './acquisition.css'
import './operations.css'

const tabs = [
  { key: 'channels', label: '获客渠道', icon: Telescope },
  { key: 'contacts', label: '客户通讯录', icon: BookUser },
  { key: 'templates', label: '邮件模板', icon: Mail },
  { key: 'outreach', label: '触达记录', icon: MessagesSquare },
] as const

function OutreachLog({
  records,
  data,
  edit,
}: {
  records: SalesRecord[]
  data: Workspace
  edit: (r?: SalesRecord) => void
}) {
  const [query, setQuery] = useState('')
  const companies = new Map(data.customers.map((c) => [c.id, c.company]))
  const rows = records.filter(
    (r) =>
      r.kind === 'outreach' &&
      [
        companies.get(r.customerId || ''),
        r.attrs.email,
        r.attrs.subject,
        r.attrs.message,
        r.attrs.reply,
        r.attrs.owner,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  return (
    <section aria-label="触达记录">
      <div className="acq-section-title">
        <div>
          <h2>触达记录</h2>
          <p>在实际联系后登记邮件，收到回复后可继续跟进或转为买家询盘。</p>
        </div>
        <Button
          type="primary"
          icon={<Plus size={15} />}
          disabled={!data.customers.length}
          onClick={() => edit()}
        >
          登记触达
        </Button>
      </div>
      <div className="acq-list-filters">
        <Input
          aria-label="搜索触达记录"
          allowClear
          prefix={<Search size={15} />}
          placeholder="搜索客户、邮箱、邮件主题或回复"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <Table
        rowKey="id"
        size="middle"
        dataSource={rows}
        scroll={{ x: 680 }}
        pagination={{ pageSize: 8, hideOnSinglePage: true }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={query ? '没有匹配的触达记录' : '还没有触达记录'}
            />
          ),
        }}
        columns={[
          {
            title: '邮件 / 客户',
            render: (_, r) => (
              <div className="acq-person">
                <Button type="link" size="small" onClick={() => edit(r)}>
                  {r.attrs.subject || '查看触达内容'}
                </Button>
                <small>{companies.get(r.customerId || '')}</small>
              </div>
            ),
          },
          { title: '收件人', render: (_, r) => r.attrs.email },
          { title: '联系日期', render: (_, r) => r.attrs.sentAt },
          {
            title: '回复',
            render: (_, r) => (r.attrs.reply ? '已收到' : '待回复'),
          },
          { title: '下次跟进', render: (_, r) => r.attrs.nextDate || '—' },
        ]}
      />
    </section>
  )
}

export default function AcquisitionDesk({
  role,
  action,
  data,
  products,
  refresh,
  navigate,
  senderName,
}: {
  role: Role
  action: RouteAction | null
  data: Workspace
  products: Product[]
  refresh: () => Promise<void>
  navigate: Navigate
  senderName?: string
}) {
  const tab = action?.acquisitionTab || 'channels'
  const [state, setState] = useState<SalesState | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState<SalesEditorInput | null>(null)
  const load = useCallback(async () => {
    const updated = await salesRequest<SalesState>('/api/sales/state')
    setState(updated)
    setError('')
  }, [])
  useEffect(() => {
    let active = true
    salesRequest<SalesState>('/api/sales/state')
      .then((s) => {
        if (active) setState(s)
      })
      .catch((e) => {
        if (active) setError(errorMessage(e))
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    setEditor(null)
    setNotice('')
  }, [tab, action?.customerId, action?.contactId])
  const update = async () => {
    await Promise.all([load(), refresh()])
  }
  const saved = async () => {
    setNotice('记录已保存')
    try {
      await update()
    } catch (e) {
      setError('记录已保存，刷新失败。' + errorMessage(e))
    }
  }
  const go = (key: AcquisitionTab, customerId?: string, contactId?: string) =>
    navigate('acquisition', {
      type: 'detail',
      acquisitionTab: key,
      customerId,
      contactId,
    })
  const editContact = (entry?: ContactEntry) => {
    if (entry?.record) {
      setEditor({ kind: 'contact', record: entry.record })
      return
    }
    setEditor({
      kind: 'contact',
      initialCustomerId: entry?.customer.id || action?.customerId,
      initialAttrs: entry
        ? { ...entry.attrs, primaryEmail: entry.customer.email }
        : undefined,
    })
  }
  const useDraft = ({ customerId, ...draft }: OutreachTemplateDraft) =>
    setEditor({
      kind: 'outreach',
      initialCustomerId: customerId,
      initialAttrs: draft,
    })
  const customer = data.customers.find((c) => c.id === action?.customerId)
  const record = state?.records.find(
    (r) =>
      r.id === action?.contactId &&
      r.kind === 'contact' &&
      r.customerId === customer?.id,
  )
  const badTarget = Boolean(
    (action?.customerId && !customer) || (action?.contactId && !record),
  )
  return (
    <section className="acq-page">
      <header className="ops-heading">
        <div>
          <h1>获客工作台</h1>
          <p>从发现潜在买家，到找到对接人、准备邮件并记录回复。</p>
        </div>
        <Button
          icon={<BookOpen size={15} />}
          onClick={() =>
            navigate('library', { type: 'detail', query: '获客与触达' })
          }
        >
          获客流程指南
        </Button>
      </header>
      <nav className="acq-nav" aria-label="获客工作台功能">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            type="button"
            key={key}
            aria-current={key === tab ? 'page' : undefined}
            onClick={() => {
              if (key !== tab) go(key)
            }}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>
      {error && (
        <Alert
          type="error"
          showIcon
          message={error}
          action={
            <Button
              size="small"
              onClick={() => update().catch((e) => setError(errorMessage(e)))}
            >
              重新加载
            </Button>
          }
        />
      )}
      {notice && (
        <Alert
          type="success"
          showIcon
          message={notice}
          closable
          onClose={() => setNotice('')}
        />
      )}
      <div className="acq-panel">
        {!state ? (
          !error && <Spin aria-label="正在加载获客资料" />
        ) : badTarget ? (
          <Empty description="该客户或联系人当前不可用">
            <Button onClick={() => go('contacts')}>返回客户通讯录</Button>
          </Empty>
        ) : tab === 'channels' ? (
          <AcquisitionChannels
            {...{
              role,
              records: state.records,
              customers: data.customers,
              onChange: update,
              openCustomer: (id: string) =>
                navigate('customers', { type: 'detail', id }),
            }}
          />
        ) : tab === 'contacts' ? (
          <ContactDirectory
            customers={data.customers}
            records={state.records}
            selected={customer?.id}
            select={(id) => go('contacts', id)}
            edit={editContact}
            draft={(entry) =>
              go('templates', entry.customer.id, entry.record?.id)
            }
          />
        ) : tab === 'templates' ? (
          <OutreachTemplates
            key={(action?.customerId || '') + ':' + (action?.contactId || '')}
            customers={data.customers}
            records={state.records}
            initialCustomerId={customer?.id}
            initialEmail={record?.attrs.email || customer?.email}
            senderName={senderName}
            onApply={useDraft}
          />
        ) : (
          <OutreachLog
            records={state.records}
            data={data}
            edit={(r) =>
              setEditor({
                kind: 'outreach',
                record: r,
                initialAttrs: r ? undefined : { channel: 'Email' },
              })
            }
          />
        )}
      </div>
      {editor && state && (
        <SalesEditor
          {...editor}
          data={data}
          products={products}
          state={state}
          close={() => setEditor(null)}
          saved={saved}
        />
      )}
    </section>
  )
}
