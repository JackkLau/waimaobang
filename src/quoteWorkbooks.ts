import type { Article } from './knowledgeModel'

const metroWorkbook = {
  href: '/templates/regional-quote-comparison.xlsx',
  filename: '四地采购比价表.xlsx',
  label: '下载四地比价表（Excel）',
}

const industryWorkbook = {
  href: '/templates/industry-belt-quote-comparison.xlsx',
  filename: '灯饰玩具鞋服五金采购比价表.xlsx',
  label: '下载产业带比价表（Excel）',
}

const byArticle = new Map([
  ['kb-sourcing-gz-glass-quote', metroWorkbook],
  ['kb-sourcing-fs-tile-carton', metroWorkbook],
  ['kb-sourcing-dg-box-cost', metroWorkbook],
  ['kb-sourcing-nb-mop-compare', metroWorkbook],
  ['kb-sourcing-zs-lightstrip-cost', industryWorkbook],
  ['kb-sourcing-st-toyset-cost', industryWorkbook],
  ['kb-sourcing-qz-fabric-cost', industryWorkbook],
  ['kb-sourcing-yk-bottle-cost', industryWorkbook],
])

export function quoteWorkbookFor(article: Article) {
  return article.revision === 1 ? byArticle.get(article.id) : undefined
}
