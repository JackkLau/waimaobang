import { useEffect, useRef } from 'react'
import { useLibraryFilters } from './libraryNavigation'
import {
  Alert,
  App,
  Button,
  Empty,
  Input,
  Pagination,
  Segmented,
  Select,
  Skeleton,
  Tag,
} from 'antd'
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  ChevronRight,
  Copy,
  Download,
  MapPin,
  Search,
} from 'lucide-react'
import {
  articleLink,
  articleMatches,
  downloadTextTemplate,
  matchesKeywords,
  safeSource,
  stages,
  type Article,
} from './knowledgeModel'
import './suppliers.css'

export interface DomesticSupplier {
  id: string
  region: string
  locality: string
  kind: '企业' | '市场平台'
  name: string
  primaryCategory: string
  products: string
  contactMethod: string
  contactUrl: string
  sourceUrl: string
  checkedOn: string
  inquiryNote: string
}

function inquiryTemplate(row: DomesticSupplier) {
  const isMarket = row.kind === '市场平台'
  return [
    (isMarket
      ? '寻源需求 / Sourcing request'
      : '采购询价 / Request for quotation') +
      ' — ' +
      row.name,
    '采购方 / Buyer [填写公司名称]',
    '品类线索 / Product category: ' + row.products,
    '所需产品、规格和版本 / Item, specifications and revision [ ]',
    '数量、单位、目的地与交期 / Quantity, unit, destination and required date [ ]',
    '本次需核实的问题 / Points to confirm: ' + row.inquiryNote,
    isMarket
      ? '请提供相应商户名称、公开商位或目录链接 / Please identify relevant vendors and their public listings. [ ]'
      : '请分列打样费、起订量、阶梯单价、币种税费、交货地点与有效期 / Please quote sample costs, MOQ, price breaks, currency, taxes, delivery point and quote validity. [ ]',
    '书面回复、报价主体与下一步 / Written response, quoting entity and next step [ ]',
  ].join('\n')
}

function PublicLink({ url, label }: { url: string; label: string }) {
  const link = safeSource(url)
  if (!link) return null
  return (
    <a href={link.href} target="_blank" rel="noreferrer">
      {label}
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  )
}

function RegionalGuides({
  articles,
  region,
  heading,
  openArticle,
}: {
  articles: (Article & { linkRevision?: number })[]
  region: string
  heading: string
  openArticle: (id: string, revision?: number) => void
}) {
  const guides = articles
    .filter(
      (article) =>
        article.status === 'published' &&
        article.id.startsWith('kb-sourcing-') &&
        articleMatches(article, region),
    )
    .sort((a, b) => stages.indexOf(a.stage) - stages.indexOf(b.stage))
  if (!guides.length) return null
  return (
    <section className="supplier-regional-guides" aria-label={heading}>
      <h3>{heading}</h3>
      <ul className="supplier-guides">
        {guides.map((guide) => (
          <li key={guide.id}>
            <a
              href={articleLink(guide.id, guide.linkRevision)}
              onClick={(event) => {
                if (
                  event.button !== 0 ||
                  event.ctrlKey ||
                  event.metaKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return
                event.preventDefault()
                openArticle(guide.id, guide.linkRevision)
              }}
            >
              {guide.title}
              <ChevronRight size={13} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

interface DirectoryProps {
  suppliers: DomesticSupplier[]
  articles: (Article & { linkRevision?: number })[]
  loading: boolean
  supplierId?: string
  open: (id: string) => void
  openArticle: (id: string, revision?: number) => void
  close: () => void
}
function SupplierProfile({
  supplier,
  articles,
  openArticle,
  close,
}: Pick<DirectoryProps, 'articles' | 'openArticle' | 'close'> & {
  supplier: DomesticSupplier
}) {
  const { message } = App.useApp()
  const template = inquiryTemplate(supplier)
  const market = supplier.kind === '市场平台'
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const previousTitle = document.title
    document.title = supplier.name + ' · 国内供应商名录'
    title.current?.focus({ preventScroll: true })
    return () => {
      document.title = previousTitle
    }
  }, [supplier.id, supplier.name])
  return (
    <article
      className="supplier-directory supplier-details"
      aria-labelledby="supplier-name"
    >
      <Button icon={<ArrowLeft size={15} />} onClick={close}>
        返回供应商名录
      </Button>
      <header className="supplier-profile-head">
        <span className="supplier-geo">
          <MapPin size={14} aria-hidden="true" />
          {supplier.region} · {supplier.locality}
        </span>
        <h1 id="supplier-name" ref={title} tabIndex={-1}>
          {supplier.name}
        </h1>
        <Tag>{supplier.primaryCategory}</Tag>
        <Tag>{supplier.kind}</Tag>
        <p>{supplier.products}</p>
      </header>
      <div className="supplier-profile-columns">
        <div>
          <h3>联系与核验</h3>
          <p className="supplier-channel">{supplier.contactMethod}</p>
          <div className="supplier-links">
            <PublicLink
              url={supplier.contactUrl}
              label={market ? '访问市场平台' : '公开业务联系入口'}
            />
            <PublicLink url={supplier.sourceUrl} label="查看资料依据" />
          </div>
          <p className="supplier-date">
            公开资料核对日{' '}
            <time dateTime={supplier.checkedOn}>{supplier.checkedOn}</time>
          </p>
          <h3>本次询问要点</h3>
          <p>{supplier.inquiryNote}</p>
          <RegionalGuides
            articles={articles}
            region={supplier.region}
            heading="相关采购指南"
            openArticle={openArticle}
          />
        </div>
        <section aria-labelledby="supplier-template-title">
          <h3 id="supplier-template-title">
            {market ? '寻源需求模板' : '供应商询价模板'}
          </h3>
          <pre>{template}</pre>
          <div className="supplier-template-actions">
            <Button
              icon={<Copy size={15} />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(template)
                  message.success('模板已复制')
                } catch {
                  message.warning('请选中模板文字复制，或下载文本文件')
                }
              }}
            >
              复制模板
            </Button>
            <Button
              icon={<Download size={15} />}
              onClick={() =>
                downloadTextTemplate(
                  template,
                  supplier.name + (market ? '-寻源需求' : '-采购询价'),
                )
              }
            >
              下载模板
            </Button>
          </div>
        </section>
      </div>
    </article>
  )
}
export default function SupplierDirectory({
  suppliers,
  articles,
  loading,
  supplierId,
  open,
  openArticle,
  close,
}: DirectoryProps) {
  const [{ region, category, kind, term, page }, update] = useLibraryFilters(
    'supplierFilters',
    {
      region: '',
      category: '',
      kind: '全部类型',
      term: '',
      page: 1,
    },
  )
  const selected = suppliers.find((row) => row.id === supplierId)
  if (supplierId) {
    if (loading) return <Skeleton active title paragraph={{ rows: 6 }} />
    if (!selected)
      return (
        <Alert
          showIcon
          type="warning"
          message="未找到该供应来源"
          action={<Button onClick={close}>返回名录</Button>}
        />
      )
    return (
      <SupplierProfile
        supplier={selected}
        articles={articles}
        openArticle={openArticle}
        close={close}
      />
    )
  }
  const regions = [...new Set(suppliers.map((s) => s.region))].sort((a, b) =>
    a.localeCompare(b, 'zh-CN'),
  )
  const regionalSuppliers = region
    ? suppliers.filter((s) => s.region === region)
    : suppliers
  const categories = [
    ...new Set(regionalSuppliers.map((s) => s.primaryCategory)),
  ].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  const rows = regionalSuppliers.filter(
    (s) =>
      (!category || s.primaryCategory === category) &&
      (kind === '全部类型' || kind === s.kind) &&
      matchesKeywords(term, [
        s.name,
        s.region,
        s.locality,
        s.products,
        s.primaryCategory,
        s.contactMethod,
        s.kind,
        s.inquiryNote,
      ]),
  )
  const pageSize = 8
  const current = Math.max(1, Math.min(page, Math.ceil(rows.length / pageSize)))
  function reset() {
    update({ term: '', region: '', category: '', kind: '全部类型', page: 1 })
  }
  return (
    <section className="supplier-directory" aria-label="国内供应商名录">
      <div className="supplier-directory-head">
        <h2>
          <Building2 size={19} aria-hidden="true" />
          国内供应商名录
        </h2>
        <p>
          按产地和品类寻找供货线索。资料核对日记录公开页面的查阅时间，起订量、报价和交期以对方书面回复为准。
        </p>
      </div>
      <div className="supplier-filters">
        <Input
          size="large"
          aria-label="搜索供应商"
          prefix={<Search size={16} />}
          allowClear
          value={term}
          onChange={(e) => {
            update({ term: e.target.value, page: 1 })
          }}
          placeholder="搜索企业、产品或联系方式"
        />
        <Select
          size="large"
          aria-label="主营品类"
          value={category}
          onChange={(value) => {
            update({ category: value, page: 1 })
          }}
          options={[
            { value: '', label: '全部主营品类' },
            ...categories.map((value) => ({ value, label: value })),
          ]}
        />
        <Segmented
          size="large"
          aria-label="供应来源类型"
          value={kind}
          options={['全部类型', '企业', '市场平台']}
          onChange={(value) => {
            update({ kind: value, page: 1 })
          }}
        />
      </div>
      <div className="supplier-regions" role="group" aria-label="供应商地区">
        {['', ...regions].map((r) => (
          <Button
            key={r}
            type={region === r ? 'primary' : 'default'}
            aria-label={r || '全部地区'}
            autoInsertSpace={false}
            aria-pressed={region === r}
            onClick={() => {
              const keepCategory =
                !r ||
                suppliers.some(
                  (s) => s.region === r && s.primaryCategory === category,
                )
              update({
                region: r,
                category: keepCategory ? category : '',
                page: 1,
              })
            }}
          >
            {r || '全部地区'}
          </Button>
        ))}
      </div>
      {loading ? (
        <Skeleton active paragraph={{ rows: 5 }} />
      ) : (
        <>
          {region && (
            <RegionalGuides
              openArticle={openArticle}
              articles={articles}
              region={region}
              heading={region + '采购案例与模板'}
            />
          )}
          <p className="supplier-count" role="status">
            {[region || '全部地区', category].filter(Boolean).join(' · ')} ·{' '}
            {rows.filter((r) => r.kind === '企业').length} 家企业 ·{' '}
            {rows.filter((r) => r.kind === '市场平台').length} 个市场平台
          </p>
          {!rows.length ? (
            <Empty
              description={
                suppliers.length ? '没有符合条件的供应来源' : '暂无供应商资料'
              }
            >
              {suppliers.length > 0 && (
                <Button onClick={reset}>清除筛选</Button>
              )}
            </Empty>
          ) : (
            <ul className="supplier-list">
              {rows
                .slice((current - 1) * pageSize, current * pageSize)
                .map((row) => (
                  <li key={row.id}>
                    <div className="supplier-identity">
                      <span className="supplier-geo">
                        <MapPin size={13} aria-hidden="true" />
                        {row.region} · {row.locality} · {row.primaryCategory}
                      </span>
                      <h3>
                        <a
                          href={
                            '/library?' +
                            new URLSearchParams({
                              tab: 'suppliers',
                              supplier: row.id,
                            })
                          }
                          onClick={(e) => {
                            if (
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.altKey
                            )
                              return
                            e.preventDefault()
                            open(row.id)
                          }}
                        >
                          {row.name}
                        </a>
                      </h3>
                      <p>{row.products}</p>
                      <p className="supplier-channel">{row.contactMethod}</p>
                    </div>
                    <div className="supplier-row-actions">
                      <Tag
                        color={row.kind === '市场平台' ? 'geekblue' : undefined}
                      >
                        {row.kind}
                      </Tag>
                      <Button size="small" onClick={() => open(row.id)}>
                        {row.kind === '市场平台'
                          ? '查看寻源信息'
                          : '查看询价信息'}
                      </Button>
                    </div>
                  </li>
                ))}
            </ul>
          )}
          {rows.length > pageSize && (
            <Pagination
              align="end"
              size="small"
              current={current}
              total={rows.length}
              pageSize={pageSize}
              showSizeChanger={false}
              onChange={(page) => update({ page })}
            />
          )}
        </>
      )}
    </section>
  )
}
