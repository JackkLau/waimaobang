export type Role = 'admin' | 'sales_lead' | 'sales' | 'operations' | 'finance'
export const roleNames: Record<Role, string> = {
  admin: '管理员',
  sales_lead: '销售主管',
  sales: '业务员',
  operations: '履约与物流',
  finance: '财务',
}
export interface Identity {
  actor: { id: string; name: string; role: Role }
  organization: string
}
export async function teamRequest<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const result = await res.json()
  if (!res.ok) throw new Error(result.error || '业务服务暂时不可用')
  return result as T
}
export const todayLocal = () => {
  const d = new Date()
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}

export function canRecord(
  role: Role,
  page: import('./types').OperationalPage,
): boolean {
  if (role === 'admin') return true
  if (page === 'payments') return role === 'finance'
  if (page === 'shipments') return role === 'operations'
  return role === 'sales' || role === 'sales_lead'
}
