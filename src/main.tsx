import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { articleLink } from './knowledgeModel'
import { createRoot } from 'react-dom/client'
import {
  App as AntApp,
  Alert,
  Button,
  ConfigProvider,
  Drawer,
  Dropdown,
  Empty,
  Form,
  Input,
  Spin,
  unstableSetRender,
} from 'antd'
import zhCN from 'antd/locale/zh_CN'
import enUS from 'antd/locale/en_US'
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  ChevronRight,
  Globe2,
  LogOut,
  Menu,
  PanelLeft,
  Search,
  UsersRound,
} from 'lucide-react'
import { api, ApiError, errorMessage } from './api'
import type {
  GuideStage,
  Navigate,
  AttentionItem,
  Page,
  Product,
  RouteAction,
  Workspace,
} from './types'
import { teamRequest, type Identity } from './teamApi'
import { theme } from './theme'
import './app.css'
import './workspace-shell.css'
import { pages, groups, accessible, pathFor } from './workspaceNavigation'
import { WorkspaceSidebar } from './WorkspaceSidebar'
import WorkspaceSearch from './WorkspaceSearch'
import WorkspaceReminders from './WorkspaceReminders'
const Dashboard = lazy(() =>
  import('./dashboard').then(({ Dashboard }) => ({ default: Dashboard })),
)
const Catalog = lazy(() => import('./Catalog'))
const Products = lazy(() => import('./Products'))
const Operations = lazy(() => import('./Operations'))
const SalesDesk = lazy(() => import('./SalesDesk'))
const AcquisitionDesk = lazy(() => import('./AcquisitionDesk'))
const FulfillmentDesk = lazy(() => import('./FulfillmentDesk'))
const TransportDesk = lazy(() => import('./TransportDesk'))
const LibraryDesk = lazy(() => import('./LibraryDesk'))
const ContractsDesk = lazy(() => import('./ContractsDesk'))
const TeamDesk = lazy(() => import('./TeamDesk'))
const Guides = lazy(() => import('./Guides'))
const GuideDrawer = lazy(() =>
  import('./Guides').then((module) => ({ default: module.GuideDrawer })),
)

// Ant Design 5 delegates transient roots (messages and button effects) to React 19.
const transientRoots = new WeakMap<
  Element | DocumentFragment,
  ReturnType<typeof createRoot>
>()
unstableSetRender((node, container) => {
  let root = transientRoots.get(container)
  if (!root) {
    root = createRoot(container)
    transientRoots.set(container, root)
  }
  root.render(node)
  return async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
    if (root === transientRoots.get(container)) {
      root.unmount()
      transientRoots.delete(container)
    }
  }
})
interface Route {
  page: Page | 'missing'
  action: RouteAction | null
}

function isRouteAction(value: unknown): value is RouteAction {
  if (typeof value !== 'object' || value === null || !('type' in value))
    return false
  if (value.type !== 'create' && value.type !== 'detail') return false
  return (
    (!('id' in value) || typeof value.id === 'string') &&
    (!('inquiryId' in value) || typeof value.inquiryId === 'string') &&
    (!('orderId' in value) || typeof value.orderId === 'string') &&
    (!('articleId' in value) || typeof value.articleId === 'string') &&
    (!('supplierId' in value) || typeof value.supplierId === 'string') &&
    (!('libraryTab' in value) ||
      ['articles', 'tasks', 'sources', 'suppliers'].includes(
        String(value.libraryTab),
      ))
  )
}

function migrateArticleLink() {
  const url = new URL(location.href)
  const legacy = url.searchParams.get('article')
  if (url.pathname.replace(/\/$/, '') !== '/library' || !legacy) return
  url.pathname = articleLink(legacy)
  for (const name of ['article', 'record', 'supplier', 'tab', 'q'])
    url.searchParams.delete(name)
  history.replaceState(history.state, '', url)
}
const readRoute = (): Route => {
  const path = location.pathname.replace(/^\/+|\/+$/g, '') || 'dashboard'
  const match = /^library\/articles\/([^/]+)$/.exec(path)
  if (match) {
    try {
      const articleId = decodeURIComponent(match[1])
      const revision = new URLSearchParams(location.search).get('revision')
      return {
        page: 'library',
        action: {
          type: 'detail',
          articleId,
          ...(revision !== null
            ? {
                articleRevision: /^([1-9]\d*)$/.test(revision)
                  ? Number(revision)
                  : 0,
              }
            : {}),
        },
      }
    } catch {
      return { page: 'missing', action: null }
    }
  }
  const p = path
  const state: unknown = history.state
  const action =
    state !== null && typeof state === 'object' && 'action' in state
      ? state.action
      : null
  const params = new URLSearchParams(location.search)
  const record = params.get('record')
  const articleId = p === 'library' ? params.get('article') : null
  const supplierId = p === 'library' ? params.get('supplier') : null
  const tab = p === 'library' ? params.get('tab') : null
  let selected = isRouteAction(action) ? action : null
  if (p === 'acquisition') {
    const section = params.get('tab')
    selected = {
      type: 'detail',
      acquisitionTab:
        section === 'contacts' ||
        section === 'templates' ||
        section === 'outreach'
          ? section
          : 'channels',
      customerId: params.get('customer') || undefined,
      contactId: params.get('contact') || undefined,
    }
  } else if (articleId) selected = { type: 'detail', articleId }
  else if (supplierId)
    selected = { type: 'detail', libraryTab: 'suppliers', supplierId }
  else if (record) selected = { type: 'detail', id: record }
  else if (tab === 'suppliers' || tab === 'tasks' || tab === 'sources')
    selected = { type: 'detail', libraryTab: tab }
  return {
    page: pages.find(([key]) => key === p)?.[0] ?? 'missing',
    action: selected,
  }
}
function useRoute() {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const read = () => {
      migrateArticleLink()
      setRoute(readRoute())
    }
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])
  const navigate = useCallback<Navigate>((page, action = null) => {
    const previous = readRoute()
    const samePage = previous.page === page
    const isDetail =
      action?.type === 'detail' &&
      !!(action.id || action.articleId || action.supplierId)
    const wasDetail =
      previous.action?.type === 'detail' &&
      !!(
        previous.action.id ||
        previous.action.articleId ||
        previous.action.supplierId
      )
    const fromList = samePage && !wasDetail && isDetail
    const fromDetail = samePage && wasDetail && isDetail
    const query =
      samePage && isDetail
        ? new URLSearchParams(location.search)
        : new URLSearchParams()
    query.delete('record')
    query.delete('article')
    query.delete('revision')
    query.delete('supplier')
    if (action?.articleId || action?.id) query.delete('tab')
    if (action?.type === 'detail' && action.id) query.set('record', action.id)
    if (page === 'library' && action?.supplierId)
      query.set('supplier', action.supplierId)
    if (
      page === 'library' &&
      action?.libraryTab &&
      action.libraryTab !== 'articles'
    )
      query.set('tab', action.libraryTab)
    if (action?.query) query.set('q', action.query)
    if (page === 'acquisition') {
      if (action?.acquisitionTab && action.acquisitionTab !== 'channels')
        query.set('tab', action.acquisitionTab)
      if (action?.customerId) query.set('customer', action.customerId)
      if (action?.contactId) query.set('contact', action.contactId)
    }
    const article = page === 'library' ? action?.articleId : undefined
    const currentArticle = previous.action?.articleId
    const url = article
      ? articleLink(article, action?.articleRevision)
      : pathFor(page) + (query.size ? '?' + query : '')
    const supplier = page === 'library' ? action?.supplierId : undefined
    const sameLibraryRecord = !!(
      (article && article === currentArticle) ||
      (supplier && supplier === previous.action?.supplierId)
    )
    if (
      (article || supplier) &&
      previous.page === 'library' &&
      !sameLibraryRecord
    ) {
      const link = document.activeElement?.closest('a')
      history.replaceState(
        {
          ...history.state,
          libraryReturnView: {
            scrollY: window.scrollY,
            link: link?.getAttribute('href') ?? '',
          },
        },
        '',
      )
    }
    const state = {
      action,
      ...(article
        ? {
            returnFromArticle:
              currentArticle === article
                ? !!history.state?.returnFromArticle
                : true,
          }
        : {}),
      ...(samePage && action?.supplierId
        ? { supplierFilters: history.state?.supplierFilters }
        : {}),
      returnToList: supplier
        ? previous.page === 'library' &&
          previous.action?.libraryTab === 'suppliers' &&
          (!wasDetail || (sameLibraryRecord && !!history.state?.returnToList))
        : fromList || (fromDetail && !!history.state?.returnToList),
    }
    if (
      (article || supplier
        ? sameLibraryRecord
        : !currentArticle && !previous.action?.supplierId && fromDetail) ||
      (!action &&
        !previous.action &&
        url === location.pathname + location.search)
    ) {
      history.replaceState(state, '', url)
    } else {
      history.pushState(state, '', url)
    }
    setRoute({ page, action })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  const clearAction = useCallback(() => {
    const u = new URL(location.href)
    if (readRoute().action?.articleId) {
      if (history.state?.returnFromArticle || history.state?.returnToList)
        history.back()
      else {
        history.replaceState({}, '', '/library')
        setRoute(readRoute())
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      return
    }
    if (
      (u.searchParams.has('record') ||
        u.searchParams.has('article') ||
        u.searchParams.has('supplier')) &&
      history.state?.returnToList
    ) {
      history.back()
      return
    }
    u.searchParams.delete('record')
    u.searchParams.delete('article')
    if (u.searchParams.has('supplier')) {
      u.searchParams.delete('supplier')
      u.searchParams.set('tab', 'suppliers')
    }
    history.replaceState({}, '', u.pathname + u.search + u.hash)
    setRoute(readRoute())
  }, [])
  return { ...route, navigate, clearAction }
}
function Login({
  refresh,
  navigate,
}: {
  refresh: () => Promise<void>
  navigate: Navigate
}) {
  const [busy, setBusy] = useState(false),
    [err, setErr] = useState('')
  async function submit({
    password,
    login,
  }: {
    password: string
    login?: string
  }) {
    setBusy(true)
    setErr('')
    try {
      await api('/api/session', { password, login })
      await refresh()
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="login-card">
      <img src="/brand.svg" width="44" alt="外贸帮" />
      <h1>登录团队工作台</h1>
      <p>使用管理员分配的登录名和密钥访问工作台。</p>
      {err && <Alert message={err} type="error" />}
      <Form<{ password: string; login?: string }>
        noValidate
        scrollToFirstError={{ focus: true }}
        layout="vertical"
        onFinish={submit}
      >
        <Form.Item label="登录名" name="login">
          <Input autoComplete="username" placeholder="工作区管理员可留空" />
        </Form.Item>
        <Form.Item
          label="登录密钥"
          name="password"
          rules={[{ required: true, message: '请输入团队密码' }]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={busy} block>
          登录
        </Button>
      </Form>
      <Button type="link" onClick={() => navigate('catalog')}>
        进入买家商品目录 <ArrowUpRight size={14} />
      </Button>
    </div>
  )
}
function Root() {
  const { page, navigate, action, clearAction } = useRoute()
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [switchAccount, setSwitchAccount] = useState(false)
  const [attention, setAttention] = useState<AttentionItem[]>([])
  const [attentionError, setAttentionError] = useState('')
  const [attentionLoading, setAttentionLoading] = useState(true)
  const attentionVersion = useRef(0)
  const identityVersion = useRef(0)
  const [narrow, setNarrow] = useState(
    () => matchMedia('(max-width: 800px)').matches,
  )
  const role = identity?.actor.role || 'sales'
  const catalogVersion = useRef(0)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [products, setProducts] = useState<Product[]>([]),
    [catError, setCatError] = useState(''),
    [data, setData] = useState<Workspace | null>(null),
    [error, setError] = useState(''),
    [login, setLogin] = useState(false),
    [stage, guide] = useState<GuideStage | null>(null),
    [mobile, setMobile] = useState(false),
    [compact, setCompact] = useState(() => {
      try {
        return localStorage.getItem('wmb.sidebar.compact') === 'true'
      } catch {
        return false
      }
    }),
    [search, setSearch] = useState(false),
    [notices, setNotices] = useState(false)
  const isPublic = page === 'catalog',
    pageName = pages.find((p) => p[0] === page)?.[1] || '页面不存在'
  const refresh = useCallback(async () => {
    const request = ++identityVersion.current
    try {
      const next = await api('/api/workspace')
      const who = await teamRequest<Identity>('/api/me')
      if (request !== identityVersion.current) return
      setIdentity(who)
      setData(next)
      setLogin(false)
      setError('')
    } catch (e) {
      if (request !== identityVersion.current) return
      if (e instanceof ApiError && e.status === 401) {
        setLogin(true)
        setIdentity(null)
        setData(null)
      } else setError(errorMessage(e))
      throw e
    }
  }, [])
  const loadCatalog = useCallback(async () => {
    const version = ++catalogVersion.current
    setCatalogLoading(true)
    try {
      const next = await api('/api/catalog')
      if (version !== catalogVersion.current) return
      setProducts(next.products)
      setCatError('')
    } catch (e) {
      if (version !== catalogVersion.current) return
      setCatError(errorMessage(e))
      throw e
    } finally {
      if (version === catalogVersion.current) setCatalogLoading(false)
    }
  }, [])
  useEffect(() => {
    loadCatalog().catch(() => {})
  }, [loadCatalog])
  useEffect(() => {
    if (!isPublic) refresh().catch(() => {})
    const focus = () => {
      if (!isPublic) refresh().catch(() => {})
    }
    window.addEventListener('focus', focus)
    return () => window.removeEventListener('focus', focus)
  }, [isPublic, refresh])
  useEffect(() => {
    setMobile(false)
    setNotices(false)
    guide(null)
    if (!isPublic) {
      document.documentElement.lang = 'zh-CN'
      document.title = pageName + ' · 外贸帮'
    }
  }, [page, pageName, isPublic])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !isPublic &&
        data &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'k'
      ) {
        e.preventDefault()
        setSearch((v) => !v)
      }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [isPublic, data])
  useEffect(() => {
    const media = matchMedia('(max-width: 800px)')
    const resize = () => {
      setNarrow(media.matches)
      if (!media.matches) setMobile(false)
    }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  const loadAttention = useCallback(async () => {
    const version = ++attentionVersion.current
    setAttentionLoading(true)
    try {
      const rows = await teamRequest<AttentionItem[]>('/api/attention')
      if (version === attentionVersion.current) {
        setAttention(rows)
        setAttentionError('')
      }
    } catch (e) {
      if (version === attentionVersion.current)
        setAttentionError(errorMessage(e))
    } finally {
      if (version === attentionVersion.current) setAttentionLoading(false)
    }
  }, [])
  useEffect(() => {
    if (data && !isPublic) void loadAttention()
    else {
      setAttention([])
      setAttentionError('')
      setAttentionLoading(true)
    }
    return () => {
      attentionVersion.current++
    }
  }, [data, isPublic, page, loadAttention])
  const changeRecord = useCallback(
    (id: string | null) => {
      if (!id) clearAction()
      else if (page !== 'missing') navigate(page, { type: 'detail', id })
    },
    [page, clearAction, navigate],
  )
  const toggleCompact = () => {
    setCompact(!compact)
    try {
      localStorage.setItem('wmb.sidebar.compact', String(!compact))
    } catch {
      /* Browser storage is optional. */
    }
  }
  const retry = (
    <Button
      size="small"
      onClick={() => {
        loadCatalog().catch(() => {})
        if (!isPublic) refresh().catch(() => {})
      }}
    >
      重试
    </Button>
  )
  let body
  if (isPublic)
    body = (
      <Catalog
        products={products}
        loading={catalogLoading}
        error={!!catError}
        retry={() => void loadCatalog().catch(() => {})}
        navigate={navigate}
      />
    )
  else
    body = (
      <div
        className={[
          'desk-shell',
          mobile && 'sidebar-shown',
          compact && 'sidebar-compact',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {narrow ? (
          <Drawer
            open={mobile}
            onClose={() => setMobile(false)}
            placement="left"
            width="min(302px, 87vw)"
            title="工作台导航"
            closable={false}
            destroyOnHidden
            rootClassName="ws-mobile-nav"
          >
            <WorkspaceSidebar
              {...{ page, navigate, identity }}
              mobile
              onClose={() => setMobile(false)}
            />
          </Drawer>
        ) : (
          <WorkspaceSidebar
            {...{ page, navigate, identity, compact }}
            onClose={() => {}}
          />
        )}
        <div className="desk-main">
          <header className="desk-topbar">
            <div className="breadcrumbs">
              <button
                className="mobile-toggle"
                onClick={() => setMobile(true)}
                aria-label="打开菜单"
                aria-expanded={mobile}
              >
                <Menu size={20} />
              </button>
              <button
                className="desktop-crumb-icon"
                aria-label={compact ? '展开侧栏' : '收起侧栏'}
                title={compact ? '展开侧栏' : '收起侧栏'}
                aria-expanded={!compact}
                onClick={toggleCompact}
              >
                <PanelLeft size={16} />
              </button>
              <span>
                {groups.find((g) => g.items.some(([key]) => key === page))
                  ?.name || '工作空间'}
              </span>
              <ChevronRight size={13} />
              <b>{pageName}</b>
            </div>
            <div className="top-tools">
              <button
                className="ws-search-trigger"
                aria-label="搜索业务记录"
                title="查找业务记录或功能"
                onClick={() => setSearch(true)}
                disabled={!data}
              >
                <Search size={16} />
                <span>查找业务记录或功能</span>
                <kbd>
                  {/Mac|iPad|iPhone/.test(navigator.platform) ? '⌘' : 'Ctrl'} K
                </kbd>
              </button>
              <button
                className="header-catalog"
                onClick={() => navigate('catalog')}
              >
                <Globe2 size={15} />
                买家目录 <ArrowUpRight size={13} />
              </button>
              <i />
              <button
                aria-label="查看业务提醒"
                title="业务提醒"
                className="bell"
                onClick={() => {
                  setNotices(true)
                  void loadAttention()
                }}
                disabled={!data}
              >
                <Bell size={18} />
                {attention.length > 0 && <em />}
              </button>
              <Dropdown
                trigger={['click']}
                menu={{
                  items: [
                    {
                      key: 'guide',
                      label: '团队流程指南',
                      icon: <BookOpen size={15} />,
                    },
                    ...(role === 'admin' || role === 'sales_lead'
                      ? [
                          { key: 'contacts', label: '导出客户联系人' },
                          { key: 'costs', label: '导出供应成本版本' },
                        ]
                      : []),
                    ...(role === 'admin' || role === 'finance'
                      ? [{ key: 'payments', label: '导出订单收款流水' }]
                      : []),
                    {
                      key: 'switch',
                      label: '切换成员账户',
                      icon: <UsersRound size={15} />,
                    },
                    {
                      key: 'logout',
                      label: '退出团队会话',
                      icon: <LogOut size={15} />,
                    },
                  ],
                  onClick: async ({ key }) => {
                    if (['contacts', 'costs', 'payments'].includes(key)) {
                      const a = document.createElement('a')
                      a.href = '/api/exports/' + key
                      a.download = ''
                      a.click()
                    } else if (key === 'guide') navigate('guides')
                    else {
                      try {
                        await api('/api/session', undefined, 'DELETE')
                        identityVersion.current++
                        attentionVersion.current++
                        setSearch(false)
                        setNotices(false)
                        setAttention([])
                        setData(null)
                        setIdentity(null)
                        setLogin(true)
                        setSwitchAccount(key === 'switch')
                        navigate(key === 'switch' ? 'dashboard' : 'catalog')
                      } catch (e) {
                        setError(errorMessage(e))
                      }
                    }
                  },
                }}
              >
                <button
                  aria-label="团队账户"
                  title={identity?.actor.name}
                  className="header-avatar"
                >
                  {identity?.actor.id === 'workspace-admin'
                    ? '贸'
                    : identity?.actor.name.slice(0, 1) || '贸'}
                </button>
              </Dropdown>
            </div>
          </header>
          <main key={identity?.actor.id} className="desk-content">
            <Suspense
              fallback={
                <div
                  className="page-load"
                  role="status"
                  aria-label="正在加载页面"
                >
                  <Spin />
                </div>
              }
            >
              {(catError || error) && (
                <Alert
                  className="app-alert"
                  showIcon
                  message={error || catError}
                  type="error"
                  action={retry}
                />
              )}
              {page === 'missing' ? (
                <Empty description="页面不存在">
                  <Button onClick={() => navigate('dashboard')}>
                    返回业务总览
                  </Button>
                </Empty>
              ) : login || switchAccount ? (
                <Login
                  refresh={async () => {
                    await refresh()
                    setSwitchAccount(false)
                  }}
                  navigate={navigate}
                />
              ) : !data ? (
                <div className="page-load">
                  {!error && <Spin size="large" />}
                </div>
              ) : !accessible(page, role) ? (
                <Empty description="当前岗位没有此页面权限">
                  <Button onClick={() => navigate('dashboard')}>
                    返回业务总览
                  </Button>
                </Empty>
              ) : page === 'dashboard' ? (
                <Dashboard
                  {...{
                    data,
                    navigate,
                    role,
                    attention,
                    attentionLoading,
                    attentionError,
                  }}
                  onOpenAttention={() => {
                    setNotices(true)
                    void loadAttention()
                  }}
                  onRetryAttention={loadAttention}
                />
              ) : page === 'products' ? (
                <Products
                  editable={
                    role === 'admin' ||
                    role === 'operations' ||
                    role === 'sales_lead'
                  }
                  products={products}
                  ready={!catalogLoading && !catError}
                  initialProductId={action?.id}
                  onRecord={changeRecord}
                  refreshProducts={loadCatalog}
                  guide={guide}
                />
              ) : page === 'guides' ? (
                <Guides
                  openGuide={guide}
                  openLibrary={() => navigate('library')}
                />
              ) : page === 'library' ? (
                <LibraryDesk
                  key={
                    new URLSearchParams(location.search).get('q') || 'library'
                  }
                  data={data}
                  role={role}
                  navigate={navigate}
                  tab={
                    action?.articleId
                      ? 'articles'
                      : action?.id
                        ? 'tasks'
                        : (action?.libraryTab ?? 'articles')
                  }
                  initialArticleId={action?.articleId}
                  supplierId={action?.supplierId}
                  onCloseSupplier={clearAction}
                  articleRevision={action?.articleRevision}
                  onArticleChange={(articleId, articleRevision) =>
                    articleId
                      ? navigate('library', {
                          type: 'detail',
                          articleId,
                          articleRevision,
                        })
                      : clearAction()
                  }
                  initialTaskId={action?.id}
                  onClearTask={() =>
                    navigate('library', { type: 'detail', libraryTab: 'tasks' })
                  }
                  onTasksChanged={loadAttention}
                  initialStage={
                    new URLSearchParams(location.search).get('q') || ''
                  }
                />
              ) : page === 'contracts' ? (
                <ContractsDesk
                  {...{ data, products, navigate, refresh, role }}
                  onRecordChange={changeRecord}
                  initialRecordId={action?.id}
                />
              ) : page === 'team' ? (
                <TeamDesk data={data} />
              ) : page === 'sales' ? (
                <SalesDesk {...{ data, products, refresh, navigate, role }} />
              ) : page === 'acquisition' ? (
                <AcquisitionDesk
                  {...{ data, products, refresh, navigate, role, action }}
                  senderName={identity?.actor.name}
                />
              ) : page === 'fulfillment' ? (
                <FulfillmentDesk
                  {...{ data, products }}
                  onRecordChange={changeRecord}
                  initialRecordId={action?.id}
                />
              ) : page === 'transport' || page === 'finance' ? (
                <TransportDesk
                  key={page}
                  {...{ data, refresh }}
                  section={page === 'finance' ? 'finance' : 'logistics'}
                  initialRecordId={action?.id}
                  onRecordChange={changeRecord}
                />
              ) : (
                <Operations
                  {...{
                    page,
                    role,
                    data,
                    products,
                    refresh,
                    guide,
                    navigate,
                    action,
                    clearAction,
                  }}
                />
              )}
            </Suspense>
          </main>
        </div>
        {stage && (
          <Suspense fallback={null}>
            <GuideDrawer
              stage={stage}
              onClose={() => guide(null)}
              openLibrary={() => {
                const term: Record<GuideStage, string> = {
                  catalog: '市场与选品',
                  inquiries: '询盘与跟进',
                  customers: '获客与触达',
                  quotes: '报价与谈判',
                  orders: '签约与接单',
                  shipments: '物流与交付',
                  payments: '收付与退税',
                }
                guide(null)
                navigate('library', { type: 'detail', query: term[stage] })
              }}
            />
          </Suspense>
        )}
        {data && (
          <WorkspaceSearch
            key={identity?.actor.id}
            open={search}
            onClose={() => setSearch(false)}
            {...{ data, products, navigate, role }}
          />
        )}
        <WorkspaceReminders
          rows={attention}
          open={notices && !!data}
          loading={attentionLoading}
          error={attentionError}
          onClose={() => setNotices(false)}
          onReload={loadAttention}
          navigate={navigate}
        />
      </div>
    )
  return (
    <ConfigProvider theme={theme} locale={isPublic ? enUS : zhCN}>
      <AntApp>
        <Suspense
          fallback={
            <div className="page-load">
              <Spin size="large" />
            </div>
          }
        >
          {body}
        </Suspense>
      </AntApp>
    </ConfigProvider>
  )
}
migrateArticleLink()
const root = document.getElementById('root')
if (!root) throw new Error('缺少应用挂载节点 #root')
createRoot(root).render(<Root />)
