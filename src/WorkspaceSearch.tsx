import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Alert, Button, Empty, Input, Modal, Segmented, Spin } from 'antd'
import type { InputRef } from 'antd'
import { ArrowDownUp, ArrowRight, CornerDownLeft, Search } from 'lucide-react'
import type { Navigate, Page, Product, Workspace } from './types'
import type { Role } from './teamApi'
import { accessible, groups, pages } from './workspaceNavigation'

type Result = {
  page: Page
  id?: string
  supplierId?: string
  title: string
  detail: string
  terms?: string
}
type Remote = Result & { id: string }
const icons = new Map(pages.map(([page, , Icon]) => [page, Icon]))
const names = new Map(pages.map(([page, name]) => [page, name]))
const categories = ['全部', '业务记录', '知识文章', '功能入口'] as const
type Category = (typeof categories)[number]
const resultKey = (r: Result) =>
  r.supplierId ? 'supplier:' + r.supplierId : r.page + ':' + (r.id || '')
function businessRecords(data: Workspace, products: Product[]): Result[] {
  const customers = new Map(data.customers.map((c) => [c.id, c.company]))
  const items = new Map(products.map((p) => [p.id, p.nameZh || p.name]))
  return [
    ...products.map((p) => ({
      page: 'products' as const,
      id: p.id,
      title: p.nameZh || p.name,
      detail: p.sku + ' · ' + p.name,
    })),
    ...data.customers.map((c) => ({
      page: 'customers' as const,
      id: c.id,
      title: c.company,
      detail: [c.contact, c.country].filter(Boolean).join(' · '),
      terms: c.email,
    })),
    ...data.inquiries.map((i) => ({
      page: 'inquiries' as const,
      id: i.id,
      title: customers.get(i.customerId) || i.id,
      detail: (items.get(i.productId) || '询盘') + ' · ' + i.id,
    })),
    ...data.quotes.map((q) => ({
      page: 'quotes' as const,
      id: q.id,
      title: customers.get(q.customerId) || q.id,
      detail: (items.get(q.productId) || '报价') + ' · ' + q.id,
    })),
    ...data.orders.map((o) => ({
      page: 'orders' as const,
      id: o.id,
      title: o.code || o.id,
      detail: customers.get(o.customerId) || '',
    })),
    ...data.shipments.map((s) => ({
      page: 'shipments' as const,
      id: s.id,
      title: s.trackingNo,
      detail: s.origin + ' → ' + s.destination,
    })),
    ...data.payments.map((p) => ({
      page: 'payments' as const,
      id: p.id,
      title: p.reference,
      detail: p.currency + ' ' + p.amount,
    })),
  ]
}
function score(r: Result, term: string, words: string[]) {
  const keys = [
    r.title,
    r.id || '',
    r.detail,
    r.terms || '',
    names.get(r.page) || '',
  ].map((x) => x.toLocaleLowerCase())
  if (keys[0] === term || (r.id && keys[1] === term)) return 4
  if (keys[0].startsWith(term) || keys[1].startsWith(term)) return 3
  if (keys[2].startsWith(term) || keys[0].includes(term)) return 2
  return words.every((word) => keys.some((v) => v.includes(word))) ? 1 : 0
}
export default function WorkspaceSearch({
  open,
  onClose,
  data,
  products,
  navigate,
  role,
}: {
  open: boolean
  onClose: () => void
  data: Workspace | null
  products: Product[]
  navigate: Navigate
  role: Role
}) {
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState<Category>('全部'),
    [active, setActive] = useState(0)
  const [remote, setRemote] = useState<{
    key: string
    rows: Remote[]
    error?: string
  }>({ key: '', rows: [] })
  const [retry, setRetry] = useState(0)
  const input = useRef<InputRef>(null)
  const listId = useId()
  const term = query.trim().toLocaleLowerCase()
  const scope =
    category === '知识文章'
      ? 'articles'
      : category === '业务记录'
        ? 'records'
        : ''
  const searchParams = new URLSearchParams({ q: term })
  if (scope) searchParams.set('scope', scope)
  const remoteKey = searchParams.toString()
  const modules = useMemo<Result[]>(
    () =>
      groups.flatMap((g) =>
        g.items
          .filter(([page]) => accessible(page, role))
          .map(([page, title]) => ({
            page,
            title,
            detail: g.name,
            terms:
              page === 'acquisition'
                ? 'acquisition 获客渠道 邮件模板 客户通讯录 联系方式 触达记录'
                : page,
          })),
      ),
    [role],
  )
  const records = useMemo(
    () =>
      data
        ? businessRecords(data, products).filter((r) =>
            accessible(r.page, role),
          )
        : [],
    [data, products, role],
  )
  useEffect(() => {
    if (!open || !term || category === '功能入口') return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/search?' + remoteKey, {
          signal: controller.signal,
          credentials: 'same-origin',
        })
        if (!res.ok) throw new Error('查询失败')
        const rows: Remote[] = await res.json()
        if (!controller.signal.aborted) setRemote({ key: remoteKey, rows })
      } catch {
        if (!controller.signal.aborted)
          setRemote({ key: remoteKey, rows: [], error: '在线检索暂时失败。' })
      }
    }, 160)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [term, remoteKey, category, open, retry])
  const results = useMemo(() => {
    if (!term)
      return category === '业务记录' || category === '知识文章' ? [] : modules
    const words = term.split(/\s+/)
    const local: Result[] = [
      ...(category === '业务记录' || category === '知识文章' ? [] : modules),
      ...(category === '功能入口' || category === '知识文章' ? [] : records),
    ]
    const linked =
      category !== '功能入口' && remote.key === remoteKey ? remote.rows : []
    const found = [
      ...linked.map((r) => ({ r, score: Math.max(1, score(r, term, words)) })),
      ...local.map((r) => ({ r, score: score(r, term, words) })),
    ]
      .filter((x) => x.score > 0 && accessible(x.r.page, role))
      .sort((a, b) => b.score - a.score)
    const keys = new Set<string>()
    return found
      .filter(({ r }) => {
        const k = resultKey(r)
        if (keys.has(k)) return false
        keys.add(k)
        return true
      })
      .map((x) => x.r)
  }, [term, category, modules, remote, remoteKey, records, role])
  const visible = results.slice(0, 40),
    index = Math.min(active, Math.max(0, visible.length - 1))
  const loading = !!term && category !== '功能入口' && remote.key !== remoteKey
  const start = (value: string) => {
    setQuery(value)
    setActive(0)
  }
  const pick = (r: Result) => {
    onClose()
    if (r.supplierId) {
      navigate('library', {
        type: 'detail',
        libraryTab: 'suppliers',
        supplierId: r.supplierId,
      })
      return
    }
    navigate(
      r.page,
      r.id
        ? r.page === 'library'
          ? { type: 'detail', articleId: r.id }
          : { type: 'detail', id: r.id }
        : null,
    )
  }
  useEffect(() => {
    if (open)
      document
        .getElementById(listId + '-' + index)
        ?.scrollIntoView({ block: 'nearest' })
  }, [open, index, listId])
  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="工作台搜索"
      width={590}
      footer={null}
      destroyOnHidden
      className="ws-search"
      afterOpenChange={(show) => {
        if (show) input.current?.focus()
        else {
          setQuery('')
          setCategory('全部')
          setActive(0)
          setRemote({ key: '', rows: [] })
        }
      }}
      keyboard
    >
      <Input
        ref={input}
        size="large"
        value={query}
        allowClear
        maxLength={160}
        aria-label="搜索业务记录或功能"
        placeholder="搜索客户、供应商、单号、知识或功能"
        prefix={<Search size={18} />}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={
          visible.length ? listId + '-' + index : undefined
        }
        onChange={(e) => start(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          if (e.key === 'Escape') {
            e.stopPropagation()
            onClose()
            return
          }
          if (!visible.length) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setActive(
              (index + (e.key === 'ArrowDown' ? 1 : -1) + visible.length) %
                visible.length,
            )
          }
          if (e.key === 'Enter') {
            e.preventDefault()
            pick(visible[index])
          }
        }}
      />
      <div className="ws-search-tabs">
        <Segmented<Category>
          options={[...categories]}
          value={category}
          onChange={(value) => {
            setCategory(value)
            setActive(0)
            input.current?.focus()
          }}
        />
        <span role="status">
          {loading ? (
            <Spin size="small" />
          ) : term ? (
            results.length + ' 个结果'
          ) : category === '全部' || category === '功能入口' ? (
            '按模块跳转'
          ) : null}
        </span>
      </div>
      {category !== '功能入口' && remote.key === remoteKey && remote.error && (
        <Alert
          type="warning"
          message={remote.error}
          action={
            <Button
              size="small"
              onClick={() => {
                setRemote({ key: '', rows: [] })
                setRetry((n) => n + 1)
              }}
            >
              重试
            </Button>
          }
        />
      )}
      <div
        className="ws-results"
        id={listId}
        role="listbox"
        aria-label="搜索结果"
      >
        {visible.map((r, i) => {
          const Icon = icons.get(r.page) || Search
          return (
            <button
              role="option"
              aria-selected={i === index}
              id={listId + '-' + i}
              type="button"
              tabIndex={-1}
              key={resultKey(r)}
              onClick={() => pick(r)}
              className={i === index ? 'is-active' : ''}
            >
              <span className="ws-result-icon">
                <Icon size={17} />
              </span>
              <span className="ws-result-copy">
                <strong>{r.title}</strong>
                <small>{r.detail}</small>
              </span>
              {r.id && (
                <span className="ws-result-kind">
                  {r.supplierId ? '国内供应商' : names.get(r.page)}
                </span>
              )}
              <ArrowRight size={14} />
            </button>
          )
        })}
      </div>
      {!visible.length && !loading && (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            term
              ? '没有匹配的结果，试试公司名、单号或知识关键词'
              : category === '知识文章'
                ? '输入术语、标题或正文关键词查找文章'
                : '输入公司名、SKU 或单号查找业务记录'
          }
        />
      )}
      <div className="ws-keys">
        <span>
          <ArrowDownUp size={13} /> 选择
        </span>
        <span>
          <CornerDownLeft size={13} /> 打开
        </span>
        {results.length > visible.length && (
          <span>显示前 {visible.length} 项</span>
        )}
        <span>
          <kbd>Esc</kbd> 关闭
        </span>
      </div>
    </Modal>
  )
}
