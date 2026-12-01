import type { Customer, Product, Quote } from './types'

type ExportQuote = Quote & { code?: string }

function spreadsheetCell(value: string | number | undefined | null) {
  const text = String(value ?? '')
  // A quoted CSV cell can still execute as a formula when opened in a spreadsheet.
  const needsPrefix = /^[\t\r\n]|^[\s\uFEFF]*[=+@＝＋－＠-]/u.test(text)
  return '"' + (needsPrefix ? "'" : '') + text.replaceAll('"', '""') + '"'
}

export function quoteCsv(
  quote: ExportQuote,
  customer: Customer | undefined,
  product: Product | undefined,
  issueDate: string,
) {
  const unitPrice = Number(quote.unitPrice).toFixed(2)
  const totalCents = BigInt(unitPrice.replace('.', '')) * BigInt(quote.quantity)
  const total =
    (totalCents / 100n).toString() +
    '.' +
    (totalCents % 100n).toString().padStart(2, '0')
  const headers = [
    '报价编号 / Quote number',
    '报价日期 / Issue date',
    '客户公司 / Buyer',
    '联系人 / Contact',
    '邮箱 / Email',
    '商品编码 / SKU',
    '商品名称 / Product',
    '英文品名 / Product (English)',
    '数量 / Quantity',
    '单位 / Unit',
    '单价 / Unit price',
    '币种 / Currency',
    '报价总额 / Total',
    '贸易及付款条件 / Terms',
  ]
  const values = [
    quote.code || quote.id,
    issueDate,
    customer?.company,
    customer?.contact,
    customer?.email,
    product?.sku,
    product?.nameZh || product?.name,
    product?.name,
    quote.quantity,
    product?.unit,
    unitPrice,
    quote.currency,
    total,
    quote.terms,
  ]
  return (
    '\uFEFF' +
    [headers, values]
      .map((row) => row.map(spreadsheetCell).join(','))
      .join('\r\n') +
    '\r\n'
  )
}

export function downloadQuote(
  quote: ExportQuote,
  customer: Customer | undefined,
  product: Product | undefined,
  issueDate: string,
) {
  const csv = quoteCsv(quote, customer, product, issueDate)
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = '报价单-Quotation-' + (quote.code || quote.id) + '.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
