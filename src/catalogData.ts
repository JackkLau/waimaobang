import type { InquiryInput, Product } from './types'

export type BuyerForm = Omit<InquiryInput, 'productId' | 'message'> & {
  destination?: string
  message?: string
}
export interface InquiryDraft {
  values: Partial<BuyerForm>
  filename: string
}
const draftKey = (id: string) => 'wmb.inquiry-draft.v1.' + id

export function loadDraft(id: string): InquiryDraft {
  const blank = { values: {}, filename: '' }
  try {
    const item = JSON.parse(sessionStorage.getItem(draftKey(id)) || 'null')
    if (!item || typeof item.values !== 'object' || item.values === null)
      return blank
    const values: Partial<BuyerForm> = {}
    for (const field of [
      'company',
      'contact',
      'country',
      'email',
      'destination',
      'message',
    ] as const) {
      if (typeof item.values[field] === 'string')
        values[field] = item.values[field]
    }
    if (Number.isFinite(item.values.quantity))
      values.quantity = item.values.quantity
    return {
      values,
      filename: typeof item.filename === 'string' ? item.filename : '',
    }
  } catch {
    return blank
  }
}

export function saveDraft(id: string, draft: InquiryDraft | null) {
  try {
    if (draft) sessionStorage.setItem(draftKey(id), JSON.stringify(draft))
    else sessionStorage.removeItem(draftKey(id))
  } catch {
    // The current form still works when the browser disables session storage.
  }
}

export function languageFromLocation() {
  const language = new URLSearchParams(location.search).get('lang')
  if (language === 'zh' || language === 'en') return language === 'zh'
  try {
    return localStorage.getItem('wmb.catalog.language') === 'zh'
  } catch {
    return false
  }
}

export function productUrl(sku: string, zh: boolean) {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('sku', sku)
  url.searchParams.set('lang', zh ? 'zh' : 'en')
  return url
}

const categoriesZh: Record<string, string> = {
  'All products': '全部商品',
  Drinkware: '饮具',
  Bags: '箱包',
  'Kitchen & Dining': '厨房餐具',
  Textiles: '纺织品',
}
export const categoryName = (category: string, zh: boolean) =>
  zh ? categoriesZh[category] || category : category
const quantities: Record<string, [string, string]> = {
  piece: ['件', 'pieces'],
  set: ['套', 'sets'],
  box: ['盒', 'boxes'],
  pair: ['对', 'pairs'],
  carton: ['箱', 'cartons'],
  pack: ['包', 'packs'],
  roll: ['卷', 'rolls'],
}
export const units = (unit: string, count: number, zh: boolean) =>
  zh
    ? quantities[unit]?.[0] || unit
    : count === 1
      ? unit
      : quantities[unit]?.[1] || unit
export const productName = (p: Product, zh: boolean) =>
  zh ? p.nameZh || p.name : p.name || p.nameZh
export const money = (p: Product, zh: boolean) =>
  new Intl.NumberFormat(zh ? 'zh-CN' : 'en-US', {
    style: 'currency',
    currency: p.currency || 'USD',
    currencyDisplay: 'code',
  }).format(p.price)

const descriptionsZh: Record<string, string> = {
  'A 500 ml insulated steel tumbler with a powder-coated finish and a splash-resistant lid. Custom colors and laser engraving available.':
    '500 毫升不锈钢保温随行杯，表面采用粉末涂层，配防泼溅杯盖。支持定制颜色与激光雕刻。',
  'A reusable heavyweight cotton canvas tote with reinforced handles and a generous print area for retail and promotional collections.':
    '厚实棉帆布购物袋，提手加固，可重复使用。大面积印花区域适合零售商品和推广活动定制。',
  'A 350 ml stoneware mug with a satin glaze and a comfortable handle. Supplied in individual protective cartons.':
    '350 毫升炻瓷马克杯，采用柔光釉面，配舒适杯把。每只独立装入防护纸盒。',
  'A smooth bamboo serving board for everyday presentation, with a hanging hole and space for custom engraving.':
    '表面光滑的竹制餐板，适合日常摆盘，设有悬挂孔和定制雕刻区域。',
  'A set of two woven linen-blend tea towels with hanging loops. Available with private-label packaging.':
    '亚麻混纺厨房巾，两条一套，带悬挂环。支持自有品牌包装。',
  'A clear 750 ml glass jar with a fitted bamboo lid, designed for pantry assortments and refill stores.':
    '750 毫升透明玻璃储物罐，配贴合的竹盖，适合厨房收纳系列与散装补充商品门店。',
}
export const productDescription = (p: Product, zh: boolean) =>
  zh ? descriptionsZh[p.description] || p.description : p.description
