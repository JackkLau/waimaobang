import type { AttentionItem } from './types'

const day = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
})
const cutoff = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function attentionPriority(
  item: AttentionItem,
  now = new Date(),
): 0 | 1 | 2 {
  if (item.kind === '异常货件' || item.kind.includes('逾期')) return 0
  if (item.kind.startsWith('免费期')) return 1
  if (item.page === 'transport')
    return Date.parse(item.moment) <= now.getTime() ? 0 : 1
  if (item.page === 'fulfillment' || item.page === 'library') {
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-')
    return item.moment.slice(0, 10) < today ? 0 : 1
  }
  return 2
}

export function attentionTime(item: AttentionItem) {
  const date = new Date(item.moment)
  if (!Number.isFinite(date.getTime())) return ''
  if (item.page === 'inquiries') return day.format(date) + ' 收到'
  if (item.page === 'shipments') return day.format(date) + ' 建档'
  if (item.kind === '待发货') return day.format(date) + ' 接单'
  // The free-time detail owns the port-local calendar date and timezone.
  if (item.kind.startsWith('免费期')) return ''
  if (item.page === 'transport') return cutoff.format(date) + ' 截止'
  // Preserve calendar-only deadlines without shifting them into the prior day.
  const [, month, dateOfMonth] = item.moment.slice(0, 10).split('-')
  return Number(month) + '月' + Number(dateOfMonth) + '日到期'
}
