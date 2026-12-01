import type {
  CustomerInput,
  InquiryInput,
  Note,
  PaymentInput,
  Product,
  ProductInput,
  QuoteInput,
  ShipmentEvent,
  ShipmentInput,
  Workspace,
} from './types'

export type WriteArgs =
  | [path: '/api/customers', body: CustomerInput]
  | [path: `/api/customers/${string}/notes`, body: Pick<Note, 'text'>]
  | [path: '/api/inquiries', body: InquiryInput]
  | [path: '/api/quotes', body: QuoteInput]
  | [
      path: `/api/quotes/${string}/order`,
      body: {
        acceptedBy?: string
        evidence?: string
        delivery?: string
        paymentTerms?: string
      },
    ]
  | [path: '/api/shipments', body: ShipmentInput]
  | [path: `/api/shipments/${string}/events`, body: ShipmentEvent]
  | [path: '/api/payments', body: PaymentInput]
  | [path: '/api/products', body: ProductInput]
  | [path: `/api/products/${string}`, body: ProductInput, method: 'PUT']

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '请求未完成，请稍后重试。'
}

export function api(path: '/api/workspace'): Promise<Workspace>
export function api(path: '/api/catalog'): Promise<{ products: Product[] }>
export function api(
  path: '/api/session',
  body: { password: string; login?: string },
): Promise<{ authenticated: boolean }>
export function api(
  path: '/api/session',
  body: undefined,
  method: 'DELETE',
): Promise<{ authenticated: boolean }>
export function api(...args: WriteArgs): Promise<{ id: string }>
export async function api(
  path: string,
  payload?: unknown,
  method?: string,
): Promise<unknown> {
  const response = await fetch(path, {
    method: method || (payload === undefined ? 'GET' : 'POST'),
    credentials: 'same-origin',
    headers:
      payload === undefined ? {} : { 'Content-Type': 'application/json' },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  })
  let result: unknown
  try {
    result = await response.json()
  } catch {
    result = null
  }
  if (!response.ok || result === null) {
    const message =
      result !== null &&
      typeof result === 'object' &&
      'error' in result &&
      typeof result.error === 'string'
        ? result.error
        : ''
    throw new ApiError(
      message || '暂时无法连接业务服务，请稍后重试。',
      response.status,
    )
  }
  return result
}
