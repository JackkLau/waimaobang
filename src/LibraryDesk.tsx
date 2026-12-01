import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Alert,
  AutoComplete,
  App,
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { Plus, Search } from 'lucide-react'
import {
  articleVersions,
  matchesKeywords,
  setArticleFavorite,
  stages,
  type Article,
} from './knowledgeModel'
import KnowledgeBrowser from './knowledgeBrowser'
import KnowledgeReader, { ReaderNavigation } from './knowledgeReader'
import SupplierDirectory, { type DomesticSupplier } from './SupplierDirectory'
import { errorMessage } from './api'
import './knowledge.css'
import { roleNames, teamRequest, todayLocal, type Role } from './teamApi'
import type { LibraryTab, Navigate, Workspace } from './types'
interface Source {
  code: string
  name: string
  category: string
  description: string
  method: string
  guidance: string
  url: string
  audience: string
  owner: string
  retainDays: number | null
  reviewOn: string | null
  note: string
}
interface Task {
  id: string
  orderId: string
  code: string
  title: string
  owner: string
  due: string
  done: boolean
}
interface Library {
  articles: Article[]
  favorites: string[]
  sources: Source[]
  suppliers: DomesticSupplier[]
  tasks: Task[]
}
const required = [{ required: true, message: '请填写此项' }]
const options = (values: string[]) =>
  Array.from(new Set(values))
    .filter(Boolean)
    .map((value) => ({ value, label: value }))
const txt = (name: string, label: string, multi = false, optional = false) => (
  <Form.Item
    key={name}
    name={name}
    label={label}
    rules={optional ? [] : required}
  >
    {multi ? (
      <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} />
    ) : (
      <Input />
    )}
  </Form.Item>
)
export default function LibraryDesk({
  data,
  role,
  navigate,
  initialStage = '',
  initialTaskId,
  supplierId,
  onCloseSupplier,
  tab: active,
  initialArticleId,
  articleRevision,
  onArticleChange,
  onClearTask,
  onTasksChanged,
}: {
  data: Workspace
  role: Role
  navigate: Navigate
  initialTaskId?: string
  supplierId?: string
  onCloseSupplier: () => void
  tab: LibraryTab
  initialArticleId?: string
  articleRevision?: number
  onArticleChange: (id: string | null, revision?: number) => void
  onClearTask: () => void
  onTasksChanged: () => void
  initialStage?: string
}) {
  const [lib, setLib] = useState<Library>({
    articles: [],
    favorites: [],
    tasks: [],
    sources: [],
    suppliers: [],
  })
  const [err, setErr] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [term, setTerm] = useState('')
  const versions = useMemo(() => articleVersions(lib.articles), [lib.articles])
  const latest = useMemo(
    () => Array.from(versions.values()).flatMap((rows) => rows.slice(0, 1)),
    [versions],
  )
  const publishedArticles = useMemo(
    () =>
      Array.from(versions.values()).flatMap((rows) => {
        const published = rows.find((row) => row.status === 'published')
        if (!published) return []
        return [
          {
            ...published,
            linkRevision:
              rows[0] === published ? undefined : published.revision,
          },
        ]
      }),
    [versions],
  )
  const revisions = initialArticleId
    ? (versions.get(initialArticleId) ?? [])
    : []
  const article =
    articleRevision === undefined
      ? revisions[0]
      : revisions.find((v) => v.revision === articleRevision)
  const closeArticle = () => onArticleChange(null)
  const [source, setSource] = useState<Source | null>(null)
  const [task, setTask] = useState<Task | null>(null)
  const [mode, setMode] = useState('')
  const [busy, setBusy] = useState(false)
  const submitLock = useRef(false)
  const articleBase = useRef<{ id: string; revision: number } | null>(null)
  useEffect(() => {
    setMode((current) =>
      current === 'article' || current === 'checklist' ? '' : current,
    )
  }, [initialArticleId, articleRevision])
  const [pendingFavorites, setPendingFavorites] = useState(new Set<string>())
  const pendingRef = useRef(new Set<string>())
  const changes = useRef(new Map<string, { seq: number; favorite: boolean }>())
  const favoriteSeq = useRef(0)
  const loadSeq = useRef(0)
  const [form] = Form.useForm()
  const { message } = App.useApp()
  const load = useCallback(async () => {
    const request = ++loadSeq.current,
      before = favoriteSeq.current
    try {
      const result = await teamRequest<Library>('/api/library')
      if (request !== loadSeq.current) return
      const favorites = new Set(result.favorites ?? [])
      for (const [id, change] of changes.current)
        if (change.seq > before) {
          if (change.favorite) favorites.add(id)
          else favorites.delete(id)
        }
      setLib({ ...result, favorites: [...favorites] })
      setErr('')
      setLoaded(true)
    } catch (e) {
      if (request === loadSeq.current) setErr(errorMessage(e))
    }
  }, [])
  async function favorite(id: string) {
    if (pendingRef.current.has(id)) return
    const next = !lib.favorites.includes(id)
    pendingRef.current.add(id)
    setPendingFavorites(new Set(pendingRef.current))
    try {
      await setArticleFavorite(id, next)
      changes.current.set(id, { seq: ++favoriteSeq.current, favorite: next })
      setLib((old) => ({
        ...old,
        favorites: next
          ? [...new Set([...old.favorites, id])]
          : old.favorites.filter((v) => v !== id),
      }))
      message.success(next ? '已加入我的收藏' : '已取消收藏')
    } catch (e) {
      message.error(errorMessage(e))
    } finally {
      pendingRef.current.delete(id)
      setPendingFavorites(new Set(pendingRef.current))
    }
  }
  useEffect(() => {
    void load()
  }, [load])
  useLayoutEffect(() => {
    const view = history.state?.libraryReturnView
    if (!loaded || !view) return
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: view.scrollY || 0, behavior: 'instant' })
      const container = document.querySelector('main')
      if (view.link && container) {
        Array.from(container.querySelectorAll<HTMLAnchorElement>('a'))
          .find((a) => a.getAttribute('href') === view.link)
          ?.focus({ preventScroll: true })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [initialArticleId, loaded, supplierId])
  const edit = role === 'admin' || role === 'sales_lead'
  const today = todayLocal()
  const start = (kind: string, values: object = {}) => {
    articleBase.current = article
      ? { id: article.id, revision: article.revision }
      : null
    form.resetFields()
    form.setFieldsValue(values)
    setMode(kind)
  }
  const post = async (path: string, v: unknown) => {
    if (submitLock.current) return
    submitLock.current = true
    setBusy(true)
    try {
      const result = await teamRequest<{ id: string }>(
        '/api/library/' + path,
        v,
      )
      await load()
      setMode('')
      if (path === 'article') onArticleChange(result.id)
      if (path === 'checklist') {
        navigate('library', { type: 'detail', libraryTab: 'tasks' })
      }
      setSource(null)
      setTask(null)
      if (path === 'task' || path === 'checklist') {
        onTasksChanged()
        if (initialTaskId) onClearTask()
      }
      message.success('已保存')
    } catch (e) {
      message.error((e as Error).message)
    } finally {
      submitLock.current = false
      setBusy(false)
    }
  }
  const save = (v: Record<string, unknown>) => {
    switch (mode) {
      case 'article':
        return post(mode, {
          id: articleBase.current?.id || '',
          revision: articleBase.current?.revision || 0,
          sourceUrl: '',
          sourceCheckedOn: '',
          validUntil: '',
          ...v,
        })
      case 'source':
        return post(mode, { url: '', guidance: '', reviewOn: '', ...v })
      case 'task':
        return post(mode, { id: task?.id, done: task?.done, ...v })
      default:
        return post('checklist', {
          id: articleBase.current?.id,
          revision: articleBase.current?.revision,
          ...v,
        })
    }
  }
  const match = (values: string[]) => matchesKeywords(term, values)
  const compose = () => {
    setSource(null)
    start('article', {
      stage: stages.includes(initialStage) ? initialStage : undefined,
      market: '全部',
      sku: '全部',
    })
  }
  return (
    <div className="kb-page">
      {initialArticleId ? (
        <ReaderNavigation
          back={closeArticle}
          library={() => navigate('library')}
        />
      ) : (
        !supplierId && (
          <header className="desk-page-heading kb-header">
            <div>
              <h1>外贸知识库</h1>
              <p>查阅业务流程与实务模板，把检查清单分派到订单。</p>
            </div>
            {edit && active === 'articles' && !initialArticleId && (
              <Button
                type="primary"
                icon={<Plus size={15} />}
                onClick={compose}
              >
                编写文章
              </Button>
            )}
          </header>
        )
      )}
      {err && (
        <Alert
          type="error"
          message={err}
          action={<Button onClick={load}>重试</Button>}
        />
      )}
      {!initialArticleId &&
        initialTaskId &&
        loaded &&
        !err &&
        (() => {
          const current = lib.tasks.find((t) => t.id === initialTaskId)
          return current ? (
            <section className="ws-task-focus" aria-label="当前任务">
              <div>
                <Tag
                  color={
                    current.done
                      ? 'green'
                      : current.due < today
                        ? 'volcano'
                        : 'blue'
                  }
                >
                  {current.done
                    ? '已完成'
                    : current.due < today
                      ? '逾期任务'
                      : '待办任务'}
                </Tag>
                <h2>{current.title}</h2>
                <p>
                  {current.owner} · 截止 {current.due} · {current.code}
                </p>
              </div>
              <Space wrap>
                <Button
                  onClick={() =>
                    navigate('orders', { type: 'detail', id: current.orderId })
                  }
                >
                  查看关联订单
                </Button>
                <Button
                  onClick={() => {
                    setTask(current)
                    start('task', { owner: current.owner, due: current.due })
                  }}
                >
                  改派
                </Button>
                <Button
                  type="primary"
                  loading={busy}
                  onClick={() =>
                    post('task', { id: current.id, done: !current.done })
                  }
                >
                  {current.done ? '重新打开任务' : '完成任务'}
                </Button>
                <Button type="text" onClick={onClearTask}>
                  关闭
                </Button>
              </Space>
            </section>
          ) : (
            <Alert
              type="warning"
              message="这项任务当前不可用"
              action={<Button onClick={onClearTask}>返回任务列表</Button>}
            />
          )
        })()}
      {initialArticleId && !loaded && !err && (
        <div
          className="kb-reader-status"
          role="status"
          aria-label="正在加载文章"
        >
          <Skeleton active title paragraph={{ rows: 5 }} />
        </div>
      )}
      {initialArticleId && loaded && !err && !article && (
        <Alert
          type="warning"
          showIcon
          message={
            articleRevision === undefined
              ? '文章不存在或当前账户无权查看'
              : '此版本不存在或当前账户无权查看'
          }
          action={<Button onClick={closeArticle}>返回文章列表</Button>}
        />
      )}
      {!initialArticleId && (
        <section
          className={
            'kb-tabs-area' +
            (active === 'articles' || active === 'suppliers'
              ? ''
              : ' resource-panel')
          }
        >
          {!supplierId && (
            <Tabs
              activeKey={active}
              onChange={(k) => {
                navigate('library', {
                  type: 'detail',
                  libraryTab: k as LibraryTab,
                })
                setTerm('')
              }}
              items={[
                { key: 'articles', label: '知识文章' },
                { key: 'suppliers', label: '国内供应商' },
                { key: 'tasks', label: '订单任务' },
                { key: 'sources', label: '数据来源' },
              ]}
            />
          )}
          {active === 'articles' ? (
            <KnowledgeBrowser
              key={initialStage}
              articles={latest}
              favorites={lib.favorites}
              loading={!loaded && !err}
              today={today}
              initialStage={initialStage}
              pendingFavorites={pendingFavorites}
              openArticle={onArticleChange}
              favorite={favorite}
            />
          ) : active === 'suppliers' ? (
            (loaded || !err) && (
              <SupplierDirectory
                suppliers={lib.suppliers ?? []}
                articles={publishedArticles}
                openArticle={onArticleChange}
                loading={!loaded}
                supplierId={supplierId}
                close={onCloseSupplier}
                open={(id) =>
                  navigate('library', {
                    type: 'detail',
                    libraryTab: 'suppliers',
                    supplierId: id,
                  })
                }
              />
            )
          ) : (
            <div className="resource-tools">
              <Input
                allowClear
                prefix={<Search size={15} />}
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder={
                  active === 'sources'
                    ? '搜索来源、编号或数据内容'
                    : '搜索任务、负责人或订单'
                }
                aria-label="搜索资源"
              />
              {edit && active === 'sources' && (
                <Button
                  type="primary"
                  icon={<Plus size={15} />}
                  onClick={() => {
                    setSource(null)
                    start('source', { audience: 'team' })
                  }}
                >
                  补录来源
                </Button>
              )}
            </div>
          )}
          {active === 'tasks' && (
            <Table<Task>
              rowKey="id"
              scroll={{ x: 660 }}
              loading={!loaded && !err}
              dataSource={lib.tasks.filter((t) =>
                match([t.code, t.title, t.owner]),
              )}
              columns={[
                { title: '任务', dataIndex: 'title' },
                {
                  title: '订单',
                  render: (_, t) => (
                    <Button
                      type="link"
                      onClick={() =>
                        navigate('orders', { type: 'detail', id: t.orderId })
                      }
                    >
                      {t.code}
                    </Button>
                  ),
                },
                { title: '负责人', dataIndex: 'owner' },
                { title: '截止日', dataIndex: 'due' },
                {
                  title: '状态',
                  render: (_, t) => (
                    <Tag
                      color={t.done ? 'green' : t.due < today ? 'red' : 'blue'}
                    >
                      {t.done ? '已完成' : t.due < today ? '逾期' : '待办'}
                    </Tag>
                  ),
                },
                {
                  title: '操作',
                  render: (_, t) => (
                    <Space>
                      <Button
                        type="link"
                        onClick={() => {
                          setTask(t)
                          start('task', { owner: t.owner, due: t.due })
                        }}
                      >
                        改派
                      </Button>
                      <Button
                        type="link"
                        onClick={() =>
                          post('task', { id: t.id, done: !t.done })
                        }
                      >
                        {t.done ? '重新打开' : '完成'}
                      </Button>
                    </Space>
                  ),
                },
              ]}
            />
          )}
          {active === 'sources' && (
            <Table<Source>
              rowKey="code"
              scroll={{ x: 640 }}
              loading={!loaded && !err}
              dataSource={lib.sources.filter((s) =>
                match([s.code, s.name, s.description, s.category]),
              )}
              columns={[
                { title: '编号', dataIndex: 'code' },
                {
                  title: '来源',
                  render: (_, s) => (
                    <Button type="link" onClick={() => setSource(s)}>
                      {s.name}
                    </Button>
                  ),
                },
                { title: '类别', dataIndex: 'category' },
                { title: '责任人', render: (_, s) => s.owner || '待指定' },
                {
                  title: '复核',
                  render: (_, s) =>
                    s.reviewOn ? (
                      <Tag color={s.reviewOn < today ? 'red' : 'blue'}>
                        {s.reviewOn < today ? '逾期 · ' : ''}
                        {s.reviewOn}
                      </Tag>
                    ) : (
                      '待登记'
                    ),
                },
              ]}
            />
          )}
        </section>
      )}
      {article && (
        <KnowledgeReader
          key={article.id}
          article={article}
          versions={revisions}
          today={today}
          editable={edit}
          busy={busy}
          saved={lib.favorites.includes(article.id)}
          savingFavorite={pendingFavorites.has(article.id)}
          favorite={() => favorite(article.id)}
          linkRevision={articleRevision}
          viewRevision={(revision) => onArticleChange(article.id, revision)}
          apply={() => start('checklist')}
          publish={() =>
            post('publish', { id: article.id, revision: article.revision })
          }
          revise={() =>
            start('article', {
              title: article.title,
              stage: article.stage,
              role: article.role,
              market: article.market,
              sku: article.sku,
              sourceUrl: article.sourceUrl,
              sourceCheckedOn: article.sourceCheckedOn ?? '',
              validUntil: article.validUntil ?? '',
              body: article.body,
              template: article.template,
              checklist: article.checklist,
            })
          }
        />
      )}
      <Drawer
        title="数据来源登记"
        open={!initialArticleId && !!source && !mode}
        onClose={() => setSource(null)}
        width="min(94vw,530px)"
      >
        {source && (
          <div className="resource-detail">
            <Tag>{source.code}</Tag>
            <h2>{source.name}</h2>
            {[
              ['可取得的数据', source.description],
              ['接入途径', source.method],
              ['更新依据', source.guidance],
              [
                '可见范围',
                source.audience === 'team'
                  ? '所有岗位'
                  : roleNames[source.audience as Role],
              ],
              ['维护责任人', source.owner || '待指定'],
              [
                '保存期限',
                source.retainDays == null
                  ? '待登记'
                  : source.retainDays + ' 天',
              ],
              ['人工补录 / 复核意见', source.note || '待复核'],
            ].map(([k, v]) => (
              <p key={k}>
                <b>{k}</b>
                <br />
                {v}
              </p>
            ))}
            {source.url && (
              <p>
                <a target="_blank" rel="noreferrer" href={source.url}>
                  访问原始来源 ↗
                </a>
              </p>
            )}
            {edit && (
              <Button
                onClick={() =>
                  start('source', {
                    ...source,
                    reviewOn: source.reviewOn || '',
                  })
                }
              >
                登记授权与复核意见
              </Button>
            )}
          </div>
        )}
      </Drawer>
      <Modal
        rootClassName="kb-editor"
        open={!!mode}
        onCancel={() => setMode('')}
        onOk={() => form.submit()}
        confirmLoading={busy}
        width={640}
        title={
          {
            article: '编辑知识草稿',
            source: '维护数据来源',
            task: '改派任务',
            checklist: '将清单分派到订单',
          }[mode]
        }
        destroyOnHidden
      >
        <Form
          noValidate
          scrollToFirstError={{ focus: true }}
          layout="vertical"
          form={form}
          onFinish={save}
          preserve={false}
        >
          {mode === 'article' ? (
            <>
              {txt('title', '标题')}
              <Form.Item name="stage" label="业务阶段" rules={required}>
                <AutoComplete
                  options={options([...stages, ...latest.map((a) => a.stage)])}
                  placeholder="选择已有阶段，或输入团队自定义阶段"
                  filterOption={(q, o) => String(o?.value ?? '').includes(q)}
                />
              </Form.Item>
              <div className="resource-grid">
                {txt('role', '适用岗位')}
                {txt('market', '适用市场')}
                {txt('sku', '适用商品或 SKU')}
              </div>
              {txt('body', '前置条件、操作步骤及完成标准', true)}
              {txt('template', '双语模板及示例', true)}
              {txt('checklist', '订单任务清单（每行一项）', true)}
              {txt('sourceUrl', '原始来源链接', false, true)}
              <Form.Item name="sourceCheckedOn" label="资料核对日">
                <Input type="date" />
              </Form.Item>
              <Form.Item name="validUntil" label="有效期">
                <Input type="date" />
              </Form.Item>
            </>
          ) : mode === 'source' ? (
            <>
              <Form.Item name="code" label="来源编号" rules={required}>
                <Input disabled={!!source} />
              </Form.Item>
              {txt('name', '来源名称')}
              {txt('category', '类别')}
              {txt('description', '可取得的数据', true)}
              {txt('method', '授权与接入途径', true)}
              {txt('guidance', '更新依据', true, true)}
              {txt('url', '原始链接', false, true)}
              <Form.Item name="audience" label="可见范围" rules={required}>
                <Select
                  options={[
                    { value: 'team', label: '所有岗位' },
                    ...Object.entries(roleNames)
                      .filter(([k]) => role === 'admin' || k === role)
                      .map(([value, label]) => ({ value, label })),
                  ]}
                />
              </Form.Item>
              {txt('owner', '维护责任人')}
              <Form.Item name="retainDays" label="保存天数" rules={required}>
                <InputNumber min={0} max={36500} />
              </Form.Item>
              <Form.Item name="reviewOn" label="下次复核日期">
                <Input type="date" />
              </Form.Item>
              {txt('note', '人工补录或复核意见', true)}
            </>
          ) : (
            <>
              {mode === 'checklist' && (
                <Form.Item name="orderId" label="关联订单" rules={required}>
                  <Select
                    showSearch
                    optionFilterProp="label"
                    options={data.orders.map((o) => ({
                      value: o.id,
                      label: o.code,
                    }))}
                  />
                </Form.Item>
              )}
              {txt('owner', '负责人')}
              <Form.Item name="due" label="截止日" rules={required}>
                <Input type="date" />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </div>
  )
}
