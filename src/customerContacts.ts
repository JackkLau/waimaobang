import type { SalesRecord } from './salesModel'
import type { Customer } from './types'

export interface ContactEntry {
  customer: Customer
  record?: SalesRecord
  primary: boolean
  attrs: Record<string, string>
}

export const contactMethods = [
  ['email', '邮箱'],
  ['phone', '电话'],
  ['whatsapp', 'WhatsApp'],
  ['wechat', '微信'],
  ['linkedin', 'LinkedIn'],
] as const

export const emailKey = (email?: string) => (email || '').trim().toLowerCase()

export function contactEntries(customers: Customer[], records: SalesRecord[]) {
  const byCustomer = new Map<string, SalesRecord[]>()
  for (const record of records) {
    if (record.kind !== 'contact' || !record.customerId) continue
    const entries = byCustomer.get(record.customerId) || []
    entries.push(record)
    byCustomer.set(record.customerId, entries)
  }
  return customers.flatMap((customer): ContactEntry[] => {
    const entries = (byCustomer.get(customer.id) || []).map((record) => ({
      customer,
      record,
      attrs: record.attrs,
      primary:
        !!customer.email &&
        emailKey(record.attrs.email) === emailKey(customer.email),
    }))
    if (entries.some((entry) => entry.primary))
      return entries.sort((a, b) => Number(b.primary) - Number(a.primary))
    return [
      {
        customer,
        primary: true,
        attrs: {
          name: customer.contact,
          email: customer.email,
          source: '客户档案',
        },
      },
      ...entries,
    ]
  })
}

export function optedOutEmails(records: SalesRecord[]) {
  return new Set(
    records
      .filter((r) => r.kind === 'contact' && r.attrs.refusedAt && r.attrs.email)
      .map((r) => emailKey(r.attrs.email)),
  )
}
