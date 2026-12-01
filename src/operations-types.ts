import type {
  Customer,
  GuideStage,
  Inquiry,
  Navigate,
  OperationalPage,
  Order,
  Product,
  Quote,
  RouteAction,
  Workspace,
} from './types'
import type { LucideIcon } from 'lucide-react'

export interface OperationsProps {
  role: import('./teamApi').Role
  page: OperationalPage
  data: Workspace
  products: Product[]
  refresh: () => Promise<void>
  guide: (page: GuideStage) => void
  navigate: Navigate
  action?: RouteAction | null
  clearAction?: () => void
}

export interface Screen {
  title: string
  noun: string
  list: string
  add: string
  subtitle: string
  icon: LucideIcon
  search: string
}

export type Editor =
  | { type: 'create'; inquiryId?: string; orderId?: string; id?: never }
  | {
      type: 'note' | 'event' | 'convert'
      id: string
      orderId?: never
      inquiryId?: never
    }

export type OptionalId = string | null | undefined
export type RecordByPage = {
  [K in OperationalPage]: Workspace[K][number] & { kind: K }
}
export type BusinessRow = RecordByPage[OperationalPage]
export type DomainRow = Workspace[OperationalPage][number]

export function rowsForPage(
  state: Workspace,
  page: OperationalPage,
): BusinessRow[] {
  switch (page) {
    case 'customers':
      return state.customers.map((row) => ({ ...row, kind: page }))
    case 'inquiries':
      return state.inquiries.map((row) => ({ ...row, kind: page }))
    case 'quotes':
      return state.quotes.map((row) => ({ ...row, kind: page }))
    case 'orders':
      return state.orders.map((row) => ({ ...row, kind: page }))
    case 'shipments':
      return state.shipments.map((row) => ({ ...row, kind: page }))
    case 'payments':
      return state.payments.map((row) => ({ ...row, kind: page }))
  }
}

export function isPageRow<K extends OperationalPage>(
  row: BusinessRow,
  page: K,
): row is RecordByPage[K] {
  return row.kind === page
}

export function searchFields(row: BusinessRow): string[] {
  switch (row.kind) {
    case 'customers':
      return [row.company, row.contact, row.email, row.country]
    case 'inquiries':
      return [row.message]
    case 'quotes':
      return [row.terms]
    case 'orders':
      return [row.code]
    case 'shipments':
      return [row.trackingNo, row.carrier, row.origin, row.destination]
    case 'payments':
      return [row.reference]
  }
}

export type EntryValues = Partial<
  Pick<Customer, 'company' | 'contact' | 'country' | 'email'> &
    Pick<Inquiry, 'message' | 'quantity' | 'productId' | 'customerId'> &
    Pick<Quote, 'inquiryId' | 'unitPrice' | 'currency' | 'terms'> & {
      acceptedBy: string
      evidence: string
      paymentTerms: string
      delivery: string
      quoteId: string
      orderId: string
      trackingNo: string
      carrier: string
      origin: string
      destination: string
      text: string
      location: string
      occurredAt: string
      status: string
      amount: number
      reference: string
    }
>

export interface EntryProps {
  page: OperationalPage
  meta: Screen
  state: Workspace
  products: Product[]
  editor: Editor
  closeEditor: () => void
  saving: boolean
  failure: string
  save: (values: EntryValues) => Promise<void>
  company: (row: DomainRow) => string
  itemName: (row: DomainRow) => string
  order: (id: OptionalId) => Order | undefined
  inquiry: (id: OptionalId) => Inquiry | undefined
  product: (id: OptionalId) => Product | undefined
  navigate: Navigate
}
