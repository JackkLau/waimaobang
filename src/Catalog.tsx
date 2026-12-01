import { useEffect, useMemo, useRef, useState } from 'react'
import type { ImgHTMLAttributes, MouseEvent } from 'react'
import { Alert, Button, ConfigProvider, Drawer, Empty, Input, Spin } from 'antd'
import enUS from 'antd/locale/en_US'
import zhCN from 'antd/locale/zh_CN'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Globe2,
  PanelsTopLeft,
  Search,
  Send,
  SlidersHorizontal,
} from 'lucide-react'
import type { Navigate, Product } from './types'
import { salesRequest } from './salesModel'
import {
  categoryName,
  languageFromLocation,
  loadDraft,
  money,
  productDescription,
  productName,
  productUrl,
  units,
} from './catalogData'
import CatalogInquiry, { issueText } from './catalogInquiry'
import type { Issue } from './catalogInquiry'
import './catalog.css'

export const placeholderImage = '/products/placeholder.svg'
export function ProductImage({
  src,
  alt,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { alt: string }) {
  return (
    <img
      {...props}
      src={src || placeholderImage}
      alt={alt}
      onError={({ currentTarget }) => {
        if (currentTarget.getAttribute('src') !== placeholderImage)
          currentTarget.src = placeholderImage
      }}
    />
  )
}

const specLabels: Record<string, [string, string]> = {
  style: ['Style', '款号'],
  material: ['Material', '材质'],
  model: ['Model', '型号'],
  specification: ['Specification', '规格'],
}
function LanguageButton({
  zh,
  toggle,
  disabled = false,
}: {
  zh: boolean
  toggle: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="buyer-language"
      aria-label={zh ? '切换目录语言为英文' : 'Switch catalog language'}
      onClick={toggle}
      disabled={disabled}
    >
      <Globe2 size={16} aria-hidden />
      <span lang={zh ? 'en' : 'zh-CN'}>{zh ? 'English' : '中文'}</span>
    </button>
  )
}
function ProductDetails({
  product,
  close,
  zh,
  toggle,
}: {
  zh: boolean
  product: Product
  close: () => void
  toggle: () => void
}) {
  const [step, setStep] = useState<'detail' | 'form' | 'sent'>('detail')
  const [reference, setReference] = useState('')
  const [saving, setSaving] = useState(false)
  const [issue, setIssue] = useState<Issue | null>(null)
  const [spec, setSpec] = useState<Record<string, string>>({})
  const [specError, setSpecError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle')
  const panel = useRef<HTMLDivElement>(null)
  const draft = step === 'detail' ? loadDraft(product.id) : null
  const hasDraft =
    !!draft && (!!draft.filename || Object.keys(draft.values).length > 0)
  const name = productName(product, zh)
  const link = productUrl(product.sku, zh).href
  const lang = zh ? 'zh-CN' : 'en'
  useEffect(() => {
    let active = true
    salesRequest<Record<string, string>>(
      '/api/sales/public-spec/' + encodeURIComponent(product.id),
    )
      .then((data) => {
        if (active) {
          setSpec(data)
          setSpecError(false)
        }
      })
      .catch(() => {
        if (active) setSpecError(true)
      })
    return () => {
      active = false
    }
  }, [product.id, attempt])
  useEffect(() => {
    const parent = panel.current?.closest('.ant-drawer-body')
    if (parent) parent.scrollTop = 0
  }, [step])
  async function copyProductLink() {
    try {
      await navigator.clipboard.writeText(link)
      setCopy('copied')
    } catch {
      setCopy('manual')
    }
  }
  const title =
    step === 'detail'
      ? zh
        ? '商品详情'
        : 'Product details'
      : step === 'form'
        ? zh
          ? '索取报价'
          : 'Request a quote'
        : zh
          ? '询盘回执'
          : 'Inquiry confirmation'
  return (
    <Drawer
      open
      onClose={() => {
        if (!saving) close()
      }}
      closable={!saving}
      maskClosable={!saving}
      keyboard={!saving}
      width="min(100%, 570px)"
      rootClassName="buyer-drawer"
      title={<span lang={lang}>{title}</span>}
      extra={
        <LanguageButton
          zh={zh}
          disabled={saving}
          toggle={() => {
            setCopy('idle')
            toggle()
          }}
        />
      }
      footer={
        step === 'sent' ? null : (
          <div lang={lang}>
            {step === 'form' && issue && (
              <Alert
                type="error"
                showIcon
                role="alert"
                message={issueText(issue, zh)}
                className="buyer-form-error"
              />
            )}
            {step === 'detail' ? (
              <Button
                key="open-inquiry"
                type="primary"
                size="large"
                block
                onClick={(event) => {
                  event.preventDefault()
                  setStep('form')
                }}
              >
                {hasDraft
                  ? zh
                    ? '继续填写询盘'
                    : 'Continue inquiry'
                  : zh
                    ? '索取报价'
                    : 'Request a quote'}
                <ArrowRight size={17} aria-hidden />
              </Button>
            ) : (
              <Button
                key="send-inquiry"
                type="primary"
                size="large"
                block
                htmlType="submit"
                form="buyer-inquiry-form"
                loading={saving}
                icon={<Send size={16} />}
              >
                {zh ? '提交询盘' : 'Send inquiry'}
              </Button>
            )}
          </div>
        )
      }
    >
      <div ref={panel} lang={lang}>
        {step === 'detail' && (
          <div className="buyer-detail">
            <div className="buyer-detail-image">
              <ProductImage
                className="buyer-detail-photo"
                src={product.image}
                alt={name}
              />
              <span className="buyer-category">
                {categoryName(product.category, zh)}
              </span>
            </div>
            <div className="buyer-detail-meta">
              <small>SKU {product.sku}</small>
              <button
                className="buyer-copy"
                type="button"
                onClick={() => void copyProductLink()}
              >
                {copy === 'copied' ? <Check size={15} /> : <Copy size={15} />}
                <span aria-live="polite">
                  {copy === 'copied'
                    ? zh
                      ? '链接已复制'
                      : 'Link copied'
                    : zh
                      ? '复制商品链接'
                      : 'Copy product link'}
                </span>
              </button>
            </div>
            {copy === 'manual' && (
              <Input
                aria-label={zh ? '商品链接' : 'Product link'}
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
                autoFocus
              />
            )}
            <h2>{name}</h2>
            <dl className="buyer-price-strip">
              <div>
                <dt>{zh ? '参考单价' : 'Reference price'}</dt>
                <dd>
                  {money(product, zh)}{' '}
                  <small>/ {units(product.unit, 1, zh)}</small>
                </dd>
              </div>
              <div>
                <dt>{zh ? '最小起订量' : 'Minimum order'}</dt>
                <dd>
                  {product.moq.toLocaleString()}{' '}
                  <small>{units(product.unit, product.moq, zh)}</small>
                </dd>
              </div>
            </dl>
            {(product.description || Object.keys(spec).length > 0) && (
              <h3>{zh ? '商品规格' : 'Product specifications'}</h3>
            )}
            {product.description && <p>{productDescription(product, zh)}</p>}
            {Object.keys(spec).length > 0 && (
              <dl className="buyer-specs">
                {Object.entries(spec)
                  .filter(([, v]) => v)
                  .map(([key, value]) => (
                    <div key={key}>
                      <dt>{specLabels[key]?.[zh ? 1 : 0] || key}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
              </dl>
            )}
            {specError && (
              <Alert
                type="warning"
                showIcon
                message={
                  zh
                    ? '补充规格暂时无法读取。'
                    : 'Additional specifications could not be loaded.'
                }
                action={
                  <Button size="small" onClick={() => setAttempt((i) => i + 1)}>
                    {zh ? '重试' : 'Retry'}
                  </Button>
                }
              />
            )}
          </div>
        )}
        {step === 'form' && (
          <>
            <button
              className="buyer-back"
              disabled={saving}
              onClick={() => {
                setStep('detail')
                setIssue(null)
              }}
            >
              <ArrowLeft size={15} /> {zh ? '商品详情' : 'Product details'}
            </button>
            <div className="buyer-selected">
              <ProductImage src={product.image} alt="" />
              <div>
                <small>SKU {product.sku}</small>
                <strong>{name}</strong>
              </div>
            </div>
            <CatalogInquiry
              product={product}
              zh={zh}
              report={setIssue}
              saving={saving}
              onSaving={setSaving}
              onSent={(id) => {
                setReference(id)
                setStep('sent')
              }}
            />
          </>
        )}
        {step === 'sent' && (
          <div className="buyer-success" role="status">
            <span>
              <Check size={30} />
            </span>
            <h2>{zh ? '询盘已发送' : 'Inquiry sent'}</h2>
            <p>
              {zh
                ? '销售团队已收到您关于「' +
                  name +
                  '」的采购需求，将通过您填写的邮箱联系。'
                : 'The sales team has received your request for ' +
                  name +
                  ' and can reply to the email address you provided.'}
            </p>
            <dl className="buyer-specs">
              <div>
                <dt>{zh ? '询盘编号' : 'Inquiry reference'}</dt>
                <dd>{reference}</dd>
              </div>
            </dl>
            <Button type="primary" onClick={close}>
              {zh ? '返回目录' : 'Back to catalog'}
            </Button>
          </div>
        )}
      </div>
    </Drawer>
  )
}

const currentSku = () => new URLSearchParams(location.search).get('sku') || ''
const all = 'All products'
export default function Catalog({
  products = [],
  loading = false,
  error = false,
  retry,
  navigate,
}: {
  products?: Product[]
  loading?: boolean
  error?: boolean
  retry?: () => void
  navigate: Navigate
}) {
  const [zh, setZh] = useState(languageFromLocation)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(all)
  const [sku, setSku] = useState(currentSku)
  const selected = products.find(
    (p) => p.sku.toLowerCase() === sku.toLowerCase(),
  )
  const opener = useRef<HTMLAnchorElement | null>(null)
  const categories = useMemo(
    () => [all, ...new Set(products.map((p) => p.category))],
    [products],
  )
  const query = search.trim().toLowerCase()
  const filtered = products.filter(
    (p) =>
      (category === all || p.category === category) &&
      [
        p.name,
        p.nameZh,
        p.sku,
        p.category,
        categoryName(p.category, zh),
        productDescription(p, zh),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query),
  )
  useEffect(() => {
    function read() {
      setSku(currentSku())
      setZh(languageFromLocation())
      if (!currentSku()) opener.current?.focus({ preventScroll: true })
    }
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = zh ? '商品目录 · 外贸帮' : 'Product Catalog · Waimaobang'
  }, [zh])
  function toggleLanguage() {
    const language = zh ? 'en' : 'zh'
    try {
      localStorage.setItem('wmb.catalog.language', language)
    } catch {
      /* Browser storage may be disabled. */
    }
    const url = new URL(location.href)
    url.searchParams.set('lang', language)
    history.replaceState(history.state, '', url)
    setZh(!zh)
  }
  function openProduct(event: MouseEvent<HTMLAnchorElement>, p: Product) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    event.preventDefault()
    opener.current = event.currentTarget
    history.pushState(
      { ...history.state, catalogSelection: true },
      '',
      productUrl(p.sku, zh),
    )
    setSku(p.sku)
  }
  function closeProduct() {
    if (history.state?.catalogSelection) {
      history.back()
      return
    }
    const url = new URL(location.href)
    url.searchParams.delete('sku')
    history.replaceState(history.state, '', url)
    setSku('')
    opener.current?.focus({ preventScroll: true })
  }
  return (
    <ConfigProvider locale={zh ? zhCN : enUS}>
      <div className="buyer-catalog" lang={zh ? 'zh-CN' : 'en'}>
        <header className="buyer-bar">
          <div className="buyer-boundary">
            <div className="buyer-brand">
              <img src="/brand.svg" alt="" />
              Waimaobang
            </div>
            <div className="buyer-bar-end">
              <LanguageButton zh={zh} toggle={toggleLanguage} />
              <button
                className="buyer-workspace"
                aria-label={zh ? '团队工作台' : 'Team workspace'}
                onClick={() => navigate('dashboard')}
              >
                <PanelsTopLeft size={17} className="buyer-workspace-icon" />
                <span>{zh ? '团队工作台' : 'Team workspace'}</span>
                <ArrowUpRight size={15} className="buyer-external-icon" />
              </button>
            </div>
          </div>
        </header>
        <main className="buyer-boundary buyer-content">
          <div className="buyer-heading">
            <div>
              <h1>{zh ? '商品目录' : 'Product catalog'}</h1>
              <p>
                {zh
                  ? '按规格、起订量和参考单价选品。'
                  : 'Specifications, order minimums and reference pricing.'}
              </p>
            </div>
            <Input
              aria-label={zh ? '搜索商品目录' : 'Search the product catalog'}
              size="large"
              className="buyer-search"
              prefix={<Search size={17} />}
              allowClear
              placeholder={zh ? '搜索商品或 SKU' : 'Search products or SKU'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="buyer-filter">
            <div
              className="buyer-category-tabs"
              role="group"
              aria-label={zh ? '商品分类' : 'Product category'}
            >
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat)}
                >
                  {categoryName(cat, zh)}
                </button>
              ))}
            </div>
            <label className="buyer-mobile-filter">
              <SlidersHorizontal size={15} aria-hidden />
              <span>{zh ? '分类' : 'Category'}</span>
              <select
                aria-label={zh ? '商品分类' : 'Product category'}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {categoryName(cat, zh)}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden />
            </label>
            <span aria-live="polite" hidden={loading || error}>
              {filtered.length}{' '}
              {zh ? '款商品' : filtered.length === 1 ? 'product' : 'products'}
            </span>
          </div>
          {error && (
            <Alert
              type="error"
              showIcon
              className="buyer-unavailable"
              message={
                zh
                  ? '商品目录暂时无法加载。'
                  : 'The catalog could not be loaded.'
              }
              action={
                <Button size="small" loading={loading} onClick={retry}>
                  {zh ? '重新加载' : 'Retry'}
                </Button>
              }
            />
          )}
          {sku && !loading && !error && !selected && (
            <Alert
              type="info"
              showIcon
              className="buyer-unavailable"
              message={
                zh
                  ? '此链接的商品已从目录移除。'
                  : 'The item in this link is no longer in the catalog.'
              }
              action={
                <Button size="small" onClick={closeProduct}>
                  {zh ? '查看目录' : 'View catalog'}
                </Button>
              }
            />
          )}
          {filtered.length > 0 ? (
            <div className="buyer-grid">
              {filtered.map((product, index) => (
                <a
                  className="buyer-card"
                  key={product.id}
                  href={productUrl(product.sku, zh).href}
                  onClick={(e) => openProduct(e, product)}
                  aria-label={
                    zh
                      ? '查看商品详情：' + productName(product, true)
                      : 'View details for ' + productName(product, false)
                  }
                >
                  <div className="buyer-card-photo">
                    <ProductImage
                      src={product.image}
                      alt=""
                      loading={index < 3 ? 'eager' : 'lazy'}
                    />
                    <span className="buyer-category">
                      {categoryName(product.category, zh)}
                    </span>
                  </div>
                  <div className="buyer-card-body">
                    <small className="buyer-sku">SKU {product.sku}</small>
                    <h2>{productName(product, zh)}</h2>
                    <div className="buyer-card-bottom">
                      <div>
                        <small>{zh ? '参考单价' : 'Reference price'}</small>
                        <strong>
                          {money(product, zh)}{' '}
                          <em>/ {units(product.unit, 1, zh)}</em>
                        </strong>
                      </div>
                      <div>
                        <small>{zh ? '起订量' : 'Min. order'}</small>
                        <strong>
                          {product.moq.toLocaleString()}{' '}
                          <em>{units(product.unit, product.moq, zh)}</em>
                        </strong>
                      </div>
                      <span className="buyer-card-arrow">
                        <ArrowUpRight size={16} />
                      </span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          ) : loading ? (
            <div
              className="buyer-empty"
              role="status"
              aria-label={zh ? '正在加载商品' : 'Loading products'}
            >
              <Spin />
            </div>
          ) : error ? null : (
            <div className="buyer-empty">
              <Empty
                description={
                  products.length
                    ? zh
                      ? '没有匹配的商品。'
                      : 'No products match these filters.'
                    : zh
                      ? '暂无可用商品。'
                      : 'No products are available yet.'
                }
              />
              {products.length > 0 && (
                <Button
                  onClick={() => {
                    setSearch('')
                    setCategory(all)
                  }}
                >
                  {zh ? '清除筛选' : 'Clear filters'}
                </Button>
              )}
            </div>
          )}
        </main>
        {selected && (
          <ProductDetails
            key={selected.id}
            zh={zh}
            product={selected}
            close={closeProduct}
            toggle={toggleLanguage}
          />
        )}
      </div>
    </ConfigProvider>
  )
}
