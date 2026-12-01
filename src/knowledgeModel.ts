export interface Article {
  id: string
  revision: number
  title: string
  stage: string
  role: string
  market: string
  sku: string
  sourceUrl: string
  sourceCheckedOn?: string | null
  validUntil: string | null
  body: string
  template: string
  checklist: string
  status: 'draft' | 'published'
  editor: string
  reviewer: string
}

export const stages = [
  '市场与选品',
  '获客与触达',
  '询盘与跟进',
  '寄样与确认',
  '报价与谈判',
  '签约与接单',
  '备货与验货',
  '单证与报关',
  '物流与交付',
  '收付与退税',
  '售后与复购',
]
export function articleVersions(articles: Article[]) {
  const versions = new Map<string, Article[]>()
  for (const article of articles) {
    const existing = versions.get(article.id)
    if (existing) existing.push(article)
    else versions.set(article.id, [article])
  }
  for (const rows of versions.values())
    rows.sort((a, b) => b.revision - a.revision)
  return versions
}
const normalize = (raw: string) =>
  raw.normalize('NFKC').toLocaleLowerCase().trim()
export function matchesKeywords(query: string, values: string[]) {
  const terms = normalize(query)
    .split(/[\s，,；;]+/u)
    .filter(Boolean)
  const text = normalize(values.join(' '))
  return terms.every((term) => text.includes(term))
}
export function articleMatches(article: Article, query: string) {
  return matchesKeywords(query, [
    article.title,
    article.stage,
    article.role,
    article.market,
    article.sku,
    article.body,
    article.template,
    article.checklist,
    article.editor,
    article.reviewer,
    article.sourceUrl,
  ])
}
export type FacetKey = 'role' | 'market' | 'sku'
export function facetValues(key: FacetKey, raw: string) {
  return raw
    .split(/[、,，；;]+/u)
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      if (key === 'market' && ['全部', '全球', '通用'].includes(value))
        return '通用'
      if (key === 'sku' && ['全部', '通用'].includes(value)) return '通用'
      return value
    })
}
export function paragraphs(body: string) {
  const sections: { heading: string; lines: string[] }[] = []
  let current = { heading: '', lines: [] as string[] }
  const flush = () => {
    if (current.heading || current.lines.length) sections.push(current)
  }
  for (const line of body
    .split(/\r?\n/u)
    .map((s) => s.trim())
    .filter(Boolean)) {
    const md = line.match(/^#{1,6}\s+(.+)$/u)
    const named = line.match(
      /^(摘要|导读|前置资料|前置条件|场景|适用场景|适用情形|用途|目标|操作|操作步骤|操作要点|要点|概述|举例|示例|练习|完成标准|编写依据|检查清单|常见问题|交付物)[：:](.*)$/u,
    )
    if (md || named) {
      flush()
      current = {
        heading: md?.[1] ?? named?.[1] ?? '',
        lines: named?.[2]?.trim() ? [named[2].trim()] : [],
      }
    } else current.lines.push(line)
  }
  flush()
  return sections
}
export function articleSummary(article: Article) {
  const sections = paragraphs(article.body)
  const lead =
    sections.find(
      (s) =>
        /^(摘要|导读|用途|适用场景|适用情形|操作要点|操作|目标|要点|概述)$/u.test(
          s.heading,
        ) && s.lines.length,
    ) ?? sections.find((s) => s.lines.length)
  return (lead?.lines[0] ?? article.body).replace(/^[-*]\s+/u, '')
}
export const articleLink = (id: string, revision?: number) =>
  '/library/articles/' +
  encodeURIComponent(id) +
  (revision ? '?revision=' + revision : '')
export function safeSource(raw: string) {
  try {
    const url = new URL(raw)
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password
      ? url
      : undefined
  } catch {
    return undefined
  }
}
export function downloadKnowledgeTemplate(article: Article) {
  downloadTextTemplate(
    article.template,
    article.title + '-v' + article.revision + '-模板',
  )
}
export function downloadTextTemplate(content: string, filename: string) {
  const url = URL.createObjectURL(
    new Blob(['\uFEFF' + content], {
      type: 'text/plain;charset=utf-8',
    }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = filename.replace(/[\\/:*?"<>|]/gu, '-') + '.txt'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export async function setArticleFavorite(id: string, favorite: boolean) {
  const response = await fetch(
    '/api/library/favorites/' + encodeURIComponent(id),
    {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorite }),
    },
  )
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const msg =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : '收藏保存失败，请重试'
    throw new Error(msg)
  }
}
