import { useEffect, useRef, useState } from 'react'
import { App, Button, Space, Tag } from 'antd'
import {
  ArrowLeft,
  ChevronRight,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  History,
  Link as LinkIcon,
} from 'lucide-react'
import {
  articleLink,
  downloadKnowledgeTemplate,
  paragraphs,
  safeSource,
  type Article,
} from './knowledgeModel'
import { FavoriteButton } from './knowledgeBrowser'
import { quoteWorkbookFor } from './quoteWorkbooks'

export function ReaderNavigation({
  back,
  library,
}: {
  back: () => void
  library: () => void
}) {
  return (
    <nav className="kb-reader-nav" aria-label="文章导航">
      <Button onClick={back} icon={<ArrowLeft size={15} />}>
        {history.state?.returnFromArticle ? '返回上一页' : '返回知识库'}
      </Button>
      <span className="kb-reader-crumb">
        <a
          href="/library"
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
            library()
          }}
        >
          外贸知识库
        </a>
        <ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">文章详情</span>
      </span>
    </nav>
  )
}
interface ReaderProps {
  article: Article
  versions: Article[]
  today: string
  editable: boolean
  busy: boolean
  saved: boolean
  savingFavorite: boolean
  favorite: () => void
  linkRevision?: number
  viewRevision: (revision: number) => void
  revise: () => void
  publish: () => void
  apply: () => void
}
function BodyLines({ lines }: { lines: string[] }) {
  const groups: { list: boolean; lines: string[] }[] = []
  for (const raw of lines) {
    const item = raw.match(/^(?:[-*•]|\d+[.、)）])\s*(.+)$/u)
    const list = Boolean(item),
      line = item?.[1] ?? raw
    const last = groups[groups.length - 1]
    if (last && last.list === list) last.lines.push(line)
    else groups.push({ list, lines: [line] })
  }
  return (
    <>
      {groups.map((group, i) =>
        group.list ? (
          <ul key={i}>
            {group.lines.map((line, j) => (
              <li key={j}>{line}</li>
            ))}
          </ul>
        ) : (
          group.lines.map((line, j) => <p key={i + '-' + j}>{line}</p>)
        ),
      )}
    </>
  )
}
export default function KnowledgeReader({
  article,
  versions,
  today,
  editable,
  busy,
  saved,
  savingFavorite,
  favorite,
  linkRevision,
  viewRevision,
  revise,
  publish,
  apply,
}: ReaderProps) {
  const { message } = App.useApp()
  const [history, setHistory] = useState(false)
  const latest = versions[0]?.revision === article.revision
  const latestPublished =
    versions.find((v) => v.status === 'published')?.revision ===
    article.revision
  const valid = !article.validUntil || article.validUntil >= today
  const source = safeSource(article.sourceUrl)
  const items = article.checklist
    .split(/\r?\n/u)
    .map((t) => t.trim())
    .filter(Boolean)
  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text)
      message.success('已复制' + what)
    } catch {
      message.warning(
        what === '文章链接' ? '可复制地址栏中的文章链接' : '请选中模板文字复制',
      )
    }
  }
  const workbook = quoteWorkbookFor(article)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const previous = document.title
    document.title = article.title + ' · 外贸知识库'
    title.current?.focus({ preventScroll: true })
    return () => {
      document.title = previous
    }
  }, [article.id, article.title, article.revision])
  const sections = [
    { id: 'kb-body', title: '正文' },
    ...(items.length ? [{ id: 'kb-tasks', title: '订单任务清单' }] : []),
    ...(article.template.trim()
      ? [{ id: 'kb-template', title: '配套模板' }]
      : []),
    { id: 'kb-source', title: '来源与版本' },
  ]
  return (
    <div className="kb-reader">
      <nav className="kb-reader-sections" aria-label="本文目录">
        <h2>本文目录</h2>
        {sections.map((section) => (
          <button
            key={section.id}
            onClick={() => {
              const target = document.getElementById(section.id)
              target?.focus({ preventScroll: true })
              target?.scrollIntoView({ block: 'start' })
            }}
          >
            {section.title}
          </button>
        ))}
      </nav>
      <article aria-labelledby="kb-article-title">
        <header className="kb-reader-head">
          <div>
            <span>{article.stage}</span>
            <Tag>v{article.revision}</Tag>
            <Tag color={article.status === 'draft' ? 'orange' : 'green'}>
              {article.status === 'draft' ? '待审核' : '已发布'}
            </Tag>
            {!latest && <Tag>历史版本</Tag>}
            {!valid && <Tag color="red">已失效</Tag>}
          </div>
          <h1 id="kb-article-title" tabIndex={-1} ref={title}>
            {article.title}
          </h1>
          <dl className="kb-byline">
            <div>
              <dt>适用岗位</dt>
              <dd>{article.role}</dd>
            </div>
            <div>
              <dt>市场</dt>
              <dd>{article.market}</dd>
            </div>
            <div>
              <dt>商品</dt>
              <dd>{article.sku}</dd>
            </div>
          </dl>
          <Space size={8} wrap className="kb-reader-tools">
            <FavoriteButton
              text
              article={article}
              saved={saved}
              busy={savingFavorite}
              onClick={favorite}
            />
            <Button
              type="text"
              size="small"
              icon={<LinkIcon size={14} />}
              onClick={() =>
                copy(
                  new URL(
                    articleLink(article.id, linkRevision),
                    window.location.origin,
                  ).href,
                  '文章链接',
                )
              }
            >
              复制文章链接
            </Button>
          </Space>
        </header>
        <div className="kb-reading-body" id="kb-body" tabIndex={-1}>
          {paragraphs(article.body).map((s, i) => (
            <section key={i}>
              {s.heading && <h2>{s.heading}</h2>}
              <BodyLines lines={s.lines} />
            </section>
          ))}
        </div>
        {!!items.length && (
          <section className="kb-reading-block" id="kb-tasks" tabIndex={-1}>
            <h2>
              <ClipboardCheck size={18} />
              订单任务清单 <small>{items.length} 项</small>
            </h2>
            <ol className="kb-checklist">
              {items.map((line, i) => (
                <li key={i}>
                  {line.replace(/^(?:[-*•]|\d+[.、)）])\s*/u, '')}
                </li>
              ))}
            </ol>
            {latestPublished && valid && (
              <Button type="primary" onClick={apply}>
                套用到订单
              </Button>
            )}
          </section>
        )}
        {article.template.trim() && (
          <section className="kb-reading-block" id="kb-template" tabIndex={-1}>
            <h2>
              <FileText size={18} />
              配套模板
            </h2>
            <pre className="kb-template">{article.template}</pre>
            <Space wrap>
              <Button
                icon={<Copy size={14} />}
                onClick={() => copy(article.template, '模板')}
              >
                复制模板
              </Button>
              <Button
                icon={<Download size={14} />}
                onClick={() => downloadKnowledgeTemplate(article)}
              >
                下载模板
              </Button>
              {workbook && (
                <Button
                  href={workbook.href}
                  download={workbook.filename}
                  icon={<Download size={14} />}
                >
                  {workbook.label}
                </Button>
              )}
            </Space>
          </section>
        )}
        <section
          className="kb-reading-block kb-source"
          id="kb-source"
          tabIndex={-1}
        >
          <h2>来源与版本</h2>
          <dl>
            <div>
              <dt>原始来源</dt>
              <dd>
                {source ? (
                  <a href={source.href} target="_blank" rel="noreferrer">
                    {source.hostname} <ExternalLink size={13} />
                  </a>
                ) : (
                  '未登记原始链接'
                )}
              </dd>
            </div>
            {article.sourceCheckedOn && (
              <div>
                <dt>资料核对日</dt>
                <dd>{article.sourceCheckedOn}</dd>
              </div>
            )}
            <div>
              <dt>编辑人</dt>
              <dd>{article.editor || '未登记'}</dd>
            </div>
            <div>
              <dt>复核人</dt>
              <dd>
                {article.reviewer ||
                  (article.status === 'draft' ? '待审核' : '未登记')}
              </dd>
            </div>
            {article.validUntil && (
              <div>
                <dt>有效至</dt>
                <dd>{article.validUntil}</dd>
              </div>
            )}
          </dl>
          <Space wrap>
            {editable && latest && <Button onClick={revise}>编辑新版本</Button>}
            {editable && latest && article.status === 'draft' && valid && (
              <Button loading={busy} type="primary" onClick={publish}>
                审核并发布
              </Button>
            )}
            <Button
              aria-expanded={history}
              icon={<History size={14} />}
              onClick={() => setHistory(!history)}
            >
              版本记录
            </Button>
          </Space>
          {history && (
            <ul className="kb-history">
              {versions.map((v) => (
                <li key={v.revision}>
                  <button
                    aria-pressed={v.revision === article.revision}
                    onClick={() => viewRevision(v.revision)}
                  >
                    <strong>v{v.revision}</strong>
                    <span>{v.title}</span>
                    <small>
                      {v.status === 'published' ? '已发布' : '待审核'}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </div>
  )
}
