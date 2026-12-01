import { useMemo, useState } from 'react'
import { Button, Empty, Input, Select as FilterSelect, Table, Tag } from 'antd'
import { Mail, Plus, Search } from 'lucide-react'
import {
  contactEntries,
  contactMethods,
  emailKey,
  optedOutEmails,
  type ContactEntry,
} from './customerContacts'
import type { SalesRecord } from './salesModel'
import type { Customer } from './types'

interface Props {
  customers: Customer[]
  records: SalesRecord[]
  selected?: string
  select: (customerId?: string) => void
  edit: (entry?: ContactEntry) => void
  draft: (entry: ContactEntry) => void
}

export default function ContactDirectory({
  customers,
  records,
  selected,
  select,
  edit,
  draft,
}: Props) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'refused'>('all')
  const [page, setPage] = useState(1)
  const contacts = useMemo(
    () => contactEntries(customers, records),
    [customers, records],
  )
  const denied = useMemo(() => optedOutEmails(records), [records])
  const isRefused = (row: ContactEntry) =>
    Boolean(row.attrs.refusedAt || denied.has(emailKey(row.attrs.email)))
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const rows = contacts.filter((row) => {
    if (selected && selected !== row.customer.id) return false
    if (
      (filter === 'refused' && !isRefused(row)) ||
      (filter === 'active' && isRefused(row))
    )
      return false
    const haystack = [
      row.customer.company,
      row.customer.country,
      ...Object.values(row.attrs),
    ]
      .join(' ')
      .toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })
  return (
    <section aria-label="客户通讯录">
      <div className="acq-section-title">
        <div>
          <h2>客户通讯录</h2>
          <p>
            按公司查找采购、财务及物流对接人，维护各自的联系方式和联系偏好。
          </p>
        </div>
        <Button
          type="primary"
          icon={<Plus size={15} />}
          onClick={() => edit()}
          disabled={!customers.length}
        >
          新增联系人
        </Button>
      </div>
      <div className="acq-list-filters">
        <Input
          aria-label="搜索联系人"
          placeholder="姓名、公司或联系方式"
          prefix={<Search size={15} />}
          allowClear
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setPage(1)
          }}
        />
        <FilterSelect<string>
          showSearch
          optionFilterProp="label"
          allowClear
          aria-label="按客户公司筛选"
          placeholder="全部客户公司"
          value={selected}
          options={customers.map((c) => ({ value: c.id, label: c.company }))}
          onChange={(id) => {
            setPage(1)
            select(id)
          }}
        />
        <FilterSelect<'all' | 'active' | 'refused'>
          aria-label="联系状态"
          value={filter}
          options={[
            { value: 'all', label: '全部联系状态' },
            { value: 'active', label: '未登记拒联' },
            { value: 'refused', label: '已拒联' },
          ]}
          onChange={(v) => {
            setPage(1)
            setFilter(v)
          }}
        />
      </div>
      <Table<ContactEntry>
        className="acq-contact-table"
        size="middle"
        rowKey={(r) => r.record?.id || 'primary-' + r.customer.id}
        dataSource={rows}
        scroll={{ x: 750 }}
        pagination={{
          pageSize: 8,
          current: Math.min(page, Math.max(1, Math.ceil(rows.length / 8))),
          onChange: setPage,
          showSizeChanger: false,
          hideOnSinglePage: true,
        }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                customers.length
                  ? '没有符合条件的联系人'
                  : '登记第一条获客线索后，可在这里维护联系人。'
              }
            />
          ),
        }}
        columns={[
          {
            title: '联系人 / 客户',
            width: 180,
            render: (_, r) => (
              <div className="acq-person">
                <strong>{r.attrs.name}</strong>
                <span>{r.customer.company}</span>
                {r.attrs.role && <small>{r.attrs.role}</small>}
              </div>
            ),
          },
          {
            title: '联系方式',
            width: 245,
            render: (_, r) => (
              <dl className="acq-methods">
                {contactMethods
                  .filter(([key]) => r.attrs[key])
                  .map(([key, label]) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{r.attrs[key]}</dd>
                    </div>
                  ))}
              </dl>
            ),
          },
          {
            title: '来源与状态',
            width: 145,
            render: (_, r) => (
              <div className="acq-person">
                <span>{r.attrs.source}</span>
                {r.attrs.channel && <small>偏好 {r.attrs.channel}</small>}
                {isRefused(r) ? (
                  <Tag color="red">已拒联</Tag>
                ) : r.primary ? (
                  <Tag>主档联系人</Tag>
                ) : null}
              </div>
            ),
          },
          {
            title: '操作',
            width: 146,
            render: (_, r) => (
              <div className="acq-actions">
                <Button type="link" size="small" onClick={() => edit(r)}>
                  编辑
                </Button>
                <Button
                  size="small"
                  icon={<Mail size={13} />}
                  disabled={!r.attrs.email || isRefused(r)}
                  onClick={() => draft(r)}
                >
                  起草邮件
                </Button>
              </div>
            ),
          },
        ]}
      />
    </section>
  )
}
