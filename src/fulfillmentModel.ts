import { useEffect, useState, type MouseEvent } from 'react'
import { ApiError } from './api'
import type { Product, Workspace } from './types'
export type FileRef = { id: string; name: string }
export type FulfillmentField = {
  key: string
  label: string
  type:
    | 'text'
    | 'area'
    | 'url'
    | 'date'
    | 'integer'
    | 'nonnegative'
    | 'decimal'
    | 'percent'
  required: boolean
}
export type FulfillmentSpec = {
  key: string
  label: string
  group: string
  role: string
  scope: 'product' | 'customer' | 'order' | 'shipment'
  due: boolean
  related: string
  statuses: string[]
  fields: FulfillmentField[]
  guide: string
  source: string
  sourceUrl: string
}
export type FulfillmentRecord = {
  id: string
  kind: string
  productId: string
  orderId: string | null
  customerId: string | null
  quoteId: string | null
  shipmentId: string | null
  relatedId: string | null
  owner: string
  title: string
  status: string
  dueDate: string | null
  fields: Record<string, string>
  attachments: FileRef[]
  version: number
  createdAt: string
  updatedAt: string
  snapshot: {
    quantity?: number
    packingIds?: string[]
    currency?: string
    amount?: string
    orderCode?: string
  }
}
export type DeskState = {
  specs: FulfillmentSpec[]
  records: FulfillmentRecord[]
  packingPresets?: Record<string, Record<string, string>>
}
export type DeskProps = {
  data: Workspace
  products: Product[]
  onRecordChange?: (id: string | null) => void
  initialRecordId?: string
}
export function useLinkedDeskRecord(
  page: 'contracts' | 'fulfillment',
  initialRecordId?: string,
  onRecordChange?: (id: string | null) => void,
) {
  const [localId, setLocalId] = useState<string | null>(initialRecordId ?? null)
  useEffect(() => {
    if (!onRecordChange) setLocalId(initialRecordId ?? null)
  }, [initialRecordId, onRecordChange])
  const id = onRecordChange ? (initialRecordId ?? null) : localId
  const selectRecord = onRecordChange ?? setLocalId
  function linkFor(recordId: string) {
    return {
      href:
        '/' + page + '?' + new URLSearchParams({ record: recordId }).toString(),
      onClick(event: MouseEvent<HTMLAnchorElement>) {
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        selectRecord(recordId)
      },
    }
  }
  return { id, selectRecord, linkFor }
}

export type FormValues = {
  kind: string
  productId?: string
  orderId?: string
  customerId?: string
  quoteId?: string
  shipmentId?: string
  relatedId?: string
  owner: string
  title: string
  status: string
  dueDate?: string
  packingIds?: string[]
  fields: Record<string, string | number>
  attachments?: FileRef[]
  version: number
}
export async function fulfillmentFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, { credentials: 'same-origin', ...init })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok || result === null) {
    const reason =
      result &&
      typeof result === 'object' &&
      'error' in result &&
      typeof result.error === 'string'
        ? result.error
        : '履约服务暂时不可用'
    throw new ApiError(reason, response.status)
  }
  return result as T
}
export function statusDue(row: FulfillmentRecord): string {
  if (
    !row.dueDate ||
    ['已完成', '已处理', '已取消', '已失效'].includes(row.status)
  )
    return ''
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  const delta =
    (new Date(row.dueDate + 'T00:00:00').getTime() - date.getTime()) / 86400000
  if (delta < 0) return row.kind === 'certificate' ? '证书已过期' : '已逾期'
  if (row.kind === 'certificate' && delta <= 30) return '证书将到期'
  return delta === 0 ? '今日到期' : ''
}
export function downloadTemplate(spec: FulfillmentSpec) {
  const cells = [
    '标题',
    '负责人',
    '关联商品 SKU',
    '订单号',
    '运单号',
    '状态',
    ...(spec.due ? ['截止日期'] : []),
    ...spec.fields.map((f) => f.label),
  ]
  const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"'
  const sample = [
    '示例 ' + spec.label,
    '责任人姓名',
    'SKU',
    '',
    '',
    spec.statuses[0] ?? '',
    ...(spec.due ? ['YYYY-MM-DD'] : []),
    ...spec.fields.map((f) =>
      f.type === 'date'
        ? 'YYYY-MM-DD'
        : f.type === 'integer'
          ? '1'
          : f.required
            ? '必填'
            : '',
    ),
  ]
  const file = new Blob(
    [
      '\uFEFF' +
        [cells, sample].map((r) => r.map(quote).join(',')).join('\r\n'),
    ],
    { type: 'text/csv;charset=utf-8' },
  )
  const href = URL.createObjectURL(file),
    a = document.createElement('a')
  a.href = href
  a.download = spec.label + '-填写模板.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 500)
}
export const documentKinds = [
  ['invoice', '商业发票'],
  ['packing', '装箱单'],
  ['declaration', '申报资料草稿'],
] as const
