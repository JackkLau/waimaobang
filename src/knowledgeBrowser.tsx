import { useLibraryFilters } from './libraryNavigation'
import { Button, Empty, Input, Pagination, Select, Spin } from 'antd'
import {
  Bookmark,
  BookOpen,
  CircleX,
  Files,
  FolderTree,
  Search,
  UsersRound,
} from 'lucide-react'
import {
  articleLink,
  articleMatches,
  articleSummary,
  facetValues,
  stages,
  type Article,
  type FacetKey,
} from './knowledgeModel'

interface BrowserProps {
  articles: Article[]
  favorites: string[]
  loading: boolean
  today: string
  initialStage: string
  pendingFavorites: Set<string>
  openArticle: (id: string) => void
  favorite: (id: string) => void
}
const facets: { key: FacetKey; label: string }[] = [
  { key: 'role', label: '岗位' },
  { key: 'market', label: '市场' },
  { key: 'sku', label: '商品' },
]
const pageSize = 8
export function FavoriteButton({
  article,
  saved,
  busy,
  onClick,
  text = false,
}: {
  article: Article
  saved: boolean
  busy: boolean
  onClick: () => void
  text?: boolean
}) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={'kb-bookmark' + (text ? ' with-label' : '')}
      aria-pressed={saved}
      aria-label={(saved ? '取消收藏：' : '收藏：') + article.title}
      title={saved ? '取消收藏' : '收藏文章'}
    >
      <Bookmark
        size={16}
        aria-hidden="true"
        fill={saved ? 'currentColor' : 'none'}
      />
      {text && (saved ? '已收藏' : '收藏文章')}
    </button>
  )
}
export default function KnowledgeBrowser({
  articles,
  favorites,
  loading,
  today,
  initialStage,
  pendingFavorites,
  openArticle,
  favorite,
}: BrowserProps) {
  const allStages = [...new Set([...stages, ...articles.map((a) => a.stage)])]
  const initialIsStage = allStages.includes(initialStage)
  const [filters, update] = useLibraryFilters('articleFilters', {
    pickedStage: null as string | null,
    typedQuery: null as string | null,
    role: '',
    market: '',
    sku: '',
    savedOnly: false as boolean,
    page: 1,
  })
  const stage = filters.pickedStage ?? (initialIsStage ? initialStage : '')
  const query = filters.typedQuery ?? (initialIsStage ? '' : initialStage)
  const { savedOnly, page } = filters
  const saved = new Set(favorites)
  const matches = articles.filter(
    (a) =>
      (!savedOnly || saved.has(a.id)) &&
      articleMatches(a, query) &&
      facets.every(
        ({ key }) =>
          !filters[key] || facetValues(key, a[key]).includes(filters[key]),
      ),
  )
  const counts = new Map<string, number>()
  for (const row of matches)
    counts.set(row.stage, (counts.get(row.stage) ?? 0) + 1)
  const visible = matches
    .filter((a) => !stage || a.stage === stage)
    .sort(
      (a, b) =>
        allStages.indexOf(a.stage) - allStages.indexOf(b.stage) ||
        a.title.localeCompare(b.title, 'zh-CN'),
    )
  const currentPage = Math.max(
    1,
    Math.min(page, Math.ceil(visible.length / pageSize)),
  )
  const selectStage = (value: string) => {
    update({ pickedStage: value, page: 1 })
  }
  const reset = () =>
    update({
      pickedStage: '',
      typedQuery: '',
      role: '',
      market: '',
      sku: '',
      savedOnly: false,
      page: 1,
    })
  const filtered = !!(
    query ||
    stage ||
    savedOnly ||
    filters.role ||
    filters.market ||
    filters.sku
  )
  return (
    <div className="kb-layout">
      <nav className="kb-stages" aria-label="知识库业务阶段">
        <h2>
          <FolderTree size={17} />
          流程目录
        </h2>
        <div className="kb-desktop-stages">
          {['', ...allStages].map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={stage === name}
              onClick={() => selectStage(name)}
            >
              <span>{name || '全部阶段'}</span>
              <small>{name ? (counts.get(name) ?? 0) : matches.length}</small>
            </button>
          ))}
        </div>
        <Select
          className="kb-mobile-stages"
          aria-label="选择业务阶段"
          value={stage}
          onChange={selectStage}
          options={['', ...allStages].map((s) => ({
            value: s,
            label:
              (s || '全部阶段') +
              '（' +
              (s ? (counts.get(s) ?? 0) : matches.length) +
              '）',
          }))}
        />
      </nav>
      <section className="kb-articles" aria-label="知识文章列表">
        <div className="kb-browse-head">
          <h2>
            <BookOpen size={18} />
            {stage || '全部知识文章'}
          </h2>
          <button
            type="button"
            className="kb-saved-filter"
            aria-pressed={savedOnly}
            onClick={() => {
              update({ savedOnly: !savedOnly, page: 1 })
            }}
          >
            <Bookmark size={15} fill={savedOnly ? 'currentColor' : 'none'} />
            我的收藏{' '}
            <span>{articles.filter((a) => saved.has(a.id)).length}</span>
          </button>
        </div>
        <div className="kb-search">
          <Input
            aria-label="搜索资源"
            size="large"
            allowClear
            prefix={<Search size={16} />}
            value={query}
            onChange={(e) => {
              update({ typedQuery: e.target.value, page: 1 })
            }}
            placeholder="搜索文章、清单或模板，多个关键词用空格分隔"
          />
          <div className="kb-facets">
            {facets.map(({ key, label }) => (
              <Select
                key={key}
                showSearch
                allowClear
                aria-label={label + '筛选'}
                placeholder={'全部' + label}
                value={filters[key]}
                onChange={(v: string | undefined) => {
                  update({ [key]: v ?? '', page: 1 })
                }}
                options={[
                  ...new Set(articles.flatMap((a) => facetValues(key, a[key]))),
                ]
                  .sort((a, b) => a.localeCompare(b, 'zh-CN'))
                  .map((v) => ({
                    value: v,
                    label: v,
                  }))}
              />
            ))}
            {filtered && (
              <button type="button" className="kb-reset" onClick={reset}>
                <CircleX size={13} />
                清除筛选
              </button>
            )}
          </div>
        </div>
        <div className="kb-result-count" aria-live="polite">
          {loading ? '正在读取文章…' : '共 ' + visible.length + ' 篇文章'}
        </div>
        {loading ? (
          <div className="kb-empty">
            <Spin />
          </div>
        ) : !visible.length ? (
          <Empty
            className="kb-empty"
            description={
              savedOnly ? '当前条件下没有收藏文章' : '没有符合条件的文章'
            }
          >
            {filtered && <Button onClick={reset}>查看全部文章</Button>}
          </Empty>
        ) : (
          <ul className="kb-results">
            {visible
              .slice((currentPage - 1) * pageSize, currentPage * pageSize)
              .map((a) => (
                <li key={a.id}>
                  <div className="kb-result-main">
                    <div className="kb-result-meta">
                      <span>{a.stage}</span>
                      <span className="kb-version">v{a.revision}</span>
                      {a.status === 'draft' && (
                        <span className="kb-draft">待审核</span>
                      )}
                      {a.validUntil && a.validUntil < today && (
                        <span className="kb-expired">已失效</span>
                      )}
                    </div>
                    <a
                      className="kb-title-link"
                      href={articleLink(a.id)}
                      onClick={(e) => {
                        if (
                          e.button !== 0 ||
                          e.metaKey ||
                          e.ctrlKey ||
                          e.altKey ||
                          e.shiftKey
                        )
                          return
                        e.preventDefault()
                        openArticle(a.id)
                      }}
                    >
                      {a.title}
                    </a>
                    <p>{articleSummary(a)}</p>
                    <div className="kb-row-foot">
                      <span>
                        <UsersRound size={13} />
                        {a.role}
                      </span>
                      {!facetValues('market', a.market).includes('通用') && (
                        <span>{a.market}</span>
                      )}
                      {!facetValues('sku', a.sku).includes('通用') && (
                        <span>{a.sku}</span>
                      )}
                      {a.template.trim() && (
                        <span>
                          <Files size={13} />
                          配套模板
                        </span>
                      )}
                    </div>
                  </div>
                  <FavoriteButton
                    article={a}
                    saved={saved.has(a.id)}
                    busy={pendingFavorites.has(a.id)}
                    onClick={() => favorite(a.id)}
                  />
                </li>
              ))}
          </ul>
        )}
        {visible.length > pageSize && (
          <div className="kb-pagination">
            <Pagination
              current={currentPage}
              pageSize={pageSize}
              total={visible.length}
              showSizeChanger={false}
              responsive
              onChange={(page) => update({ page })}
            />
          </div>
        )}
      </section>
    </div>
  )
}
