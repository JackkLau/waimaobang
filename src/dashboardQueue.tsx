import { useState } from 'react'
import {
  ArrowRight,
  BellDot,
  CalendarClock,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  Inbox,
  ListTodo,
  LoaderCircle,
  ReceiptText,
  Ship,
  TriangleAlert,
  Truck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AttentionItem, Navigate } from './types'
import type { Role } from './teamApi'
import { attentionPriority, attentionTime } from './dashboardAttention'

type QueuePage = AttentionItem['page']
type QueueFilter = QueuePage | 'all'

export interface QueueProps {
  attention: AttentionItem[]
  attentionLoading: boolean
  attentionError: string
  onOpenAttention: () => void
  onRetryAttention: () => void
}

const categories: Record<
  QueuePage,
  { name: string; icon: LucideIcon; action: string }
> = {
  inquiries: { name: '询盘', icon: Inbox, action: '跟进询盘' },
  orders: { name: '订单', icon: ClipboardList, action: '查看订单' },
  shipments: { name: '货件', icon: Ship, action: '追踪货件' },
  fulfillment: { name: '履约', icon: FileCheck2, action: '复核记录' },
  transport: { name: '运输', icon: Truck, action: '办理截点' },
  finance: { name: '应收', icon: ReceiptText, action: '核对应收' },
  library: { name: '任务', icon: ListTodo, action: '处理任务' },
}
const roleOrder: Record<Role, QueuePage[]> = {
  admin: [
    'inquiries',
    'orders',
    'shipments',
    'fulfillment',
    'transport',
    'finance',
    'library',
  ],
  sales_lead: ['inquiries', 'orders', 'library', 'shipments'],
  sales: ['inquiries', 'library', 'orders', 'shipments'],
  operations: ['shipments', 'transport', 'fulfillment', 'orders', 'library'],
  finance: ['finance', 'fulfillment', 'library', 'orders'],
}
const rowsPerPage = 4

export default function DashboardQueue({
  attention,
  attentionLoading,
  attentionError,
  onOpenAttention,
  onRetryAttention,
  role,
  navigate,
}: QueueProps & { role: Role; navigate: Navigate }) {
  const [filter, setFilter] = useState<QueueFilter>('all')
  const [page, setPage] = useState(0)
  const now = new Date()
  const categoryOrder = roleOrder[role]
  const count = (key: QueuePage) =>
    attention.filter((item) => item.page === key).length
  const filters = (Object.keys(categories) as QueuePage[]).filter(
    (key) => count(key) > 0,
  )
  const preference = (key: QueuePage) =>
    categoryOrder.includes(key)
      ? categoryOrder.indexOf(key)
      : categoryOrder.length
  filters.sort((a, b) => preference(a) - preference(b))
  const selected = filter !== 'all' && filters.includes(filter) ? filter : 'all'
  const items = attention
    .filter((item) => selected === 'all' || item.page === selected)
    .map((item) => ({ item, tier: attentionPriority(item, now) }))
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        (a.tier === 2 && role !== 'admin'
          ? preference(a.item.page) - preference(b.item.page)
          : 0) ||
        Date.parse(a.item.moment) - Date.parse(b.item.moment) ||
        a.item.title.localeCompare(b.item.title, 'zh-CN'),
    )
  const lastPage = Math.max(0, Math.ceil(items.length / rowsPerPage) - 1)
  const currentPage = Math.min(page, lastPage)
  const first = currentPage * rowsPerPage
  const visible = items.slice(first, first + rowsPerPage)

  return (
    <section
      className="desk-panel work-queue"
      aria-labelledby="work-queue-title"
    >
      <header className="queue-heading">
        <h2 id="work-queue-title">
          <span className="queue-heading-icon">
            <ListTodo size={19} />
          </span>
          岗位待办
        </h2>
        <button className="queue-center" onClick={onOpenAttention}>
          待办中心 <ArrowRight size={14} />
        </button>
      </header>
      {attentionError ? (
        <div className="queue-state" role="alert">
          <TriangleAlert size={25} />
          <strong>待办未能载入</strong>
          <span>{attentionError}</span>
          <button onClick={onRetryAttention}>重新加载</button>
        </div>
      ) : attentionLoading && !attention.length ? (
        <div className="queue-state" role="status">
          <LoaderCircle size={23} className="queue-spinner" />
          正在读取岗位待办…
        </div>
      ) : !attention.length ? (
        <div className="queue-state" role="status">
          <CheckCheck size={29} />
          <strong>当前待办已清空</strong>
          <span>新的业务提醒会显示在这里。</span>
        </div>
      ) : (
        <>
          <div
            className="queue-filters"
            role="group"
            aria-label="按业务筛选待办"
          >
            {(['all', ...filters] as QueueFilter[]).map((key) => (
              <button
                key={key}
                aria-pressed={selected === key}
                onClick={() => {
                  setFilter(key)
                  setPage(0)
                }}
              >
                {key === 'all' ? '全部' : categories[key].name}
                <span>{key === 'all' ? attention.length : count(key)}</span>
              </button>
            ))}
          </div>
          <ul className="queue-rows">
            {visible.map(({ item, tier }, i) => {
              const config = categories[item.page]
              const actionLabel =
                item.page === 'transport' && item.kind.startsWith('免费期')
                  ? '查看免费期'
                  : config.action
              const time = attentionTime(item)
              const Icon =
                tier === 0 ? BellDot : tier === 1 ? CalendarClock : config.icon
              return (
                <li
                  key={[item.page, item.id, item.kind, item.moment, i].join(
                    ':',
                  )}
                >
                  <button
                    className="queue-row"
                    onClick={() =>
                      navigate(item.page, { type: 'detail', id: item.id })
                    }
                  >
                    <span
                      className={
                        'queue-mark tier-' + tier + ' queue-' + item.page
                      }
                      aria-hidden="true"
                    >
                      <Icon size={17} />
                    </span>
                    <span className="queue-copy">
                      <strong>{item.title}</strong>
                      <span className="queue-meta">
                        <span className={'queue-kind tier-' + tier}>
                          {item.kind}
                        </span>
                        {time && <time dateTime={item.moment}>{time}</time>}
                      </span>
                    </span>
                    <span className="queue-action">
                      {actionLabel}
                      <ChevronRight size={14} />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <footer className="queue-footer">
            <span aria-live="polite">
              共 <b>{items.length}</b> 项
              {lastPage > 0 && (
                <>
                  ，当前 {first + 1}–{first + visible.length} 项
                </>
              )}
            </span>
            {lastPage > 0 && (
              <div>
                <button
                  aria-label="上一组待办"
                  disabled={currentPage === 0}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  aria-label="下一组待办"
                  disabled={currentPage === lastPage}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </footer>
        </>
      )}
    </section>
  )
}
