import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Drawer, Empty, Input, Select, Spin } from 'antd'
import {
  CalendarClock,
  ChevronRight,
  Inbox,
  RefreshCw,
  Search,
} from 'lucide-react'
import type { AttentionItem, Navigate } from './types'
import { attentionPriority, attentionTime } from './dashboardAttention'

export default function WorkspaceReminders({
  rows,
  open,
  error,
  loading,
  onClose,
  onReload,
  navigate,
}: {
  rows: AttentionItem[]
  open: boolean
  error: string
  loading: boolean
  onClose: () => void
  onReload: () => void
  navigate: Navigate
}) {
  const [kind, setKind] = useState<string>(''),
    [query, setQuery] = useState('')
  const kinds = Array.from(new Set(rows.map((r) => r.kind)))
  const selected = kinds.includes(kind) ? kind : ''
  const term = query.trim().toLocaleLowerCase()
  const filtered = useMemo(
    () =>
      rows
        .filter(
          (r) =>
            (!selected || r.kind === selected) &&
            (!term ||
              (r.title + ' ' + r.kind).toLocaleLowerCase().includes(term)),
        )
        .sort(
          (a, b) =>
            attentionPriority(a) - attentionPriority(b) ||
            Date.parse(a.moment) - Date.parse(b.moment),
        ),
    [rows, selected, term],
  )
  useEffect(() => {
    if (!open) {
      setKind('')
      setQuery('')
    }
  }, [open])
  return (
    <Drawer
      title="业务提醒"
      placement="right"
      open={open}
      onClose={onClose}
      width="min(440px, 100vw)"
      rootClassName="ws-notices"
      extra={
        <Button
          type="text"
          icon={<RefreshCw size={16} />}
          onClick={onReload}
          loading={loading}
          aria-label="刷新业务提醒"
        />
      }
    >
      <div className="ws-notice-tools">
        <Input
          prefix={<Search size={15} />}
          allowClear
          aria-label="搜索业务提醒"
          placeholder="按客户、单号或任务查找"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div>
          <Select
            aria-label="提醒类型"
            value={selected}
            onChange={setKind}
            options={[
              { value: '', label: '全部类型' },
              ...kinds.map((s) => ({ value: s, label: s })),
            ]}
          />
          <span aria-live="polite">{filtered.length} 项待办</span>
        </div>
      </div>
      {error && (
        <Alert
          type="error"
          message={error}
          action={
            <Button size="small" onClick={onReload}>
              重试
            </Button>
          }
        />
      )}
      {loading && !rows.length ? (
        <div className="page-load">
          <Spin />
        </div>
      ) : !error && !filtered.length ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={rows.length ? '没有匹配的待办' : '当前没有待处理提醒'}
        >
          {rows.length > 0 && (
            <Button
              onClick={() => {
                setQuery('')
                setKind('')
              }}
            >
              清除筛选
            </Button>
          )}
        </Empty>
      ) : (
        <div className="ws-notice-list">
          {filtered.map((r) => (
            <button
              key={r.page + r.id + r.kind}
              onClick={() => {
                onClose()
                navigate(r.page, { type: 'detail', id: r.id })
              }}
            >
              <span
                className={
                  'ws-notice-symbol' +
                  (attentionPriority(r) === 0 ? ' hot' : '')
                }
              >
                {attentionPriority(r) === 0 ? (
                  <CalendarClock size={17} />
                ) : (
                  <Inbox size={17} />
                )}
              </span>
              <span className="ws-notice-body">
                <strong>{r.title}</strong>
                <small>
                  <b>{r.kind}</b> {attentionTime(r)}
                </small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
      )}
    </Drawer>
  )
}
