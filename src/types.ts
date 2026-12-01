export interface Product {
  id: string
  sku: string
  name: string
  nameZh: string
  category: string
  description: string
  image: string
  moq: number
  unit: string
  price: number
  currency: string
}

export type ProductInput = Omit<Product, 'id'>

interface BusinessRecord {
  id: string
  createdAt: string
}

export interface CustomerInput {
  company: string
  contact: string
  email: string
  country: string
}

export interface Note {
  acquisitionChannel?: string
  text: string
  createdAt: string
}

export interface Customer extends BusinessRecord, CustomerInput {
  notes: Note[]
}

export interface InquiryInput extends CustomerInput {
  productId: string
  quantity: number
  message: string
}

export interface Inquiry extends BusinessRecord {
  customerId: string
  productId: string
  quantity: number
  message: string
  status: 'new' | 'quoted' | 'converted'
}

export interface QuoteInput {
  customerId: string
  inquiryId?: string
  productId: string
  quantity: number
  unitPrice: number
  currency: string
  terms: string
}

export interface Quote extends BusinessRecord, Omit<QuoteInput, 'inquiryId'> {
  inquiryId: string | null
  confirmationState: 'manual' | 'pending' | 'accepted'
  status: 'draft' | 'converted'
}

export interface Order extends BusinessRecord {
  code: string
  customerId: string
  quoteId: string
  productId: string
  quantity: number
  total: number
  paidTotal: number
  currency: string
  status: 'confirmed' | 'in_transit' | 'delivered'
}

export type ShipmentStatus =
  'booked' | 'picked_up' | 'in_transit' | 'customs' | 'delivered' | 'exception'

export interface ShipmentEvent {
  status: ShipmentStatus
  location: string
  occurredAt: string
}

export interface ShipmentInput {
  orderId: string
  trackingNo: string
  carrier: string
  origin: string
  destination: string
  quantity?: number
}

export interface Shipment extends BusinessRecord, ShipmentInput {
  quantity: number
  quantityEstimated: boolean
  status: ShipmentStatus
  events: ShipmentEvent[]
}

export interface PaymentInput {
  orderId: string
  amount: number
  reference: string
}

export interface Payment extends BusinessRecord, PaymentInput {
  currency: string
}

export interface Activity extends BusinessRecord {
  kind: string
  title: string
  detail: string
}

export interface Workspace {
  customers: Customer[]
  inquiries: Inquiry[]
  quotes: Quote[]
  orders: Order[]
  shipments: Shipment[]
  payments: Payment[]
  activities: Activity[]
}

export type OperationalPage = Exclude<keyof Workspace, 'activities'>
export type GuideStage = OperationalPage | 'catalog'
export type Page =
  | OperationalPage
  | 'catalog'
  | 'dashboard'
  | 'products'
  | 'guides'
  | 'sales'
  | 'acquisition'
  | 'contracts'
  | 'fulfillment'
  | 'transport'
  | 'finance'
  | 'library'
  | 'team'

export type LibraryTab = 'articles' | 'suppliers' | 'tasks' | 'sources'
export type AcquisitionTab = 'channels' | 'contacts' | 'templates' | 'outreach'

export interface RouteAction {
  type: 'create' | 'detail'
  id?: string
  inquiryId?: string
  orderId?: string
  articleId?: string
  articleRevision?: number
  supplierId?: string
  libraryTab?: LibraryTab
  acquisitionTab?: AcquisitionTab
  customerId?: string
  contactId?: string
  query?: string
}
export type Navigate = (page: Page, action?: RouteAction | null) => void

export interface AttentionItem {
  page:
    | 'inquiries'
    | 'orders'
    | 'shipments'
    | 'finance'
    | 'transport'
    | 'fulfillment'
    | 'library'
  id: string
  kind: string
  title: string
  moment: string
}
