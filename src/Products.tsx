import { useRef, useState } from 'react'
import type { TableColumnsType } from 'antd'
import type { GuideStage, Product, ProductInput } from './types'
import {
  Alert,
  AutoComplete,
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Select,
  Table,
} from 'antd'
import { BookOpen, Boxes, Check, Pencil, Plus, Search } from 'lucide-react'
import { api, errorMessage } from './api'
import { placeholderImage, ProductImage } from './Catalog'
import './operations.css'
import './products.css'

const localPhotos = [
  ['tumbler', '随行杯'],
  ['tote', '帆布袋'],
  ['mug', '马克杯'],
  ['board', '竹餐板'],
  ['towels', '厨房巾'],
  ['jar', '储物罐'],
].map(([id, label]) => ({ value: '/products/' + id + '.jpg', label }))
const required = [{ required: true, whitespace: true, message: '请填写此项' }]
const validCurrencies =
  typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('currency')
    : [
        'USD',
        'CNY',
        'HKD',
        'EUR',
        'GBP',
        'CAD',
        'AUD',
        'JPY',
        'CHF',
        'SGD',
        'AED',
        'NZD',
        'KRW',
        'INR',
        'MXN',
        'BRL',
        'SEK',
        'NOK',
        'DKK',
      ]
const commonCurrencies = [
  'USD',
  'CNY',
  'EUR',
  'GBP',
  'HKD',
  'JPY',
  'CAD',
  'AUD',
]
const currencyOptions = [
  ...new Set([...commonCurrencies, ...validCurrencies]),
].map((value) => ({ value, label: value }))
const fields = {
  name: 180,
  nameZh: 180,
  sku: 80,
  category: 90,
  description: 4000,
  unit: 60,
  image: 2000,
}
const getAmount = (p: Product) =>
  p.currency +
  ' ' +
  Number(p.price).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
function validPhoto(_: unknown, value: string | undefined) {
  if (
    !value ||
    /^\/products\/[a-z0-9][a-z0-9_.-]*\.(jpg|jpeg|png|gif|webp|avif|svg)$/i.test(
      value,
    )
  )
    return Promise.resolve()
  try {
    const url = new URL(value.trim())
    if (
      url.protocol === 'https:' &&
      url.hostname &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !url.port
    )
      return Promise.resolve()
  } catch {
    /* Show the same correction for invalid and incomplete URLs. */
  }
  return Promise.reject(
    new Error('请输入有效的 HTTPS 图片地址，或选用下方示例图。'),
  )
}
type ProductForm = Omit<ProductInput, 'image' | 'description'> & {
  image?: string
  description?: string
}
interface ProductEditorProps {
  product?: Product
  categories: string[]
  close: () => void
  saved: () => Promise<void>
}

function ProductEditor({
  product,
  categories,
  close,
  saved,
}: ProductEditorProps) {
  const [form] = Form.useForm<ProductForm>()
  const initialImage =
    product?.image === placeholderImage ? '' : product?.image || ''
  const photo = Form.useWatch('image', form) || ''
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const pending = useRef(false)
  const submit = async (values: ProductForm) => {
    if (pending.current) return
    pending.current = true
    setSaving(true)
    setFailure('')
    const body: ProductInput = {
      sku: values.sku.trim(),
      name: values.name.trim(),
      nameZh: values.nameZh.trim(),
      category: values.category.trim(),
      description: (values.description || '').trim(),
      image: (values.image || '').trim(),
      moq: values.moq,
      unit: values.unit.trim(),
      price: values.price,
      currency: values.currency.trim(),
    }
    try {
      if (product)
        await api(
          `/api/products/${encodeURIComponent(product.id)}`,
          body,
          'PUT',
        )
      else await api('/api/products', body)
      await saved()
    } catch (error) {
      setFailure(errorMessage(error) || '保存失败，请重试。')
    } finally {
      pending.current = false
      setSaving(false)
    }
  }
  return (
    <Drawer
      title={product ? '编辑商品' : '添加商品'}
      open
      width="min(100%, 610px)"
      maskClosable={!saving}
      keyboard={!saving}
      closable={!saving}
      onClose={() => !pending.current && close()}
      rootClassName="wp-drawer"
    >
      <Form<ProductForm>
        layout="vertical"
        form={form}
        requiredMark={false}
        noValidate
        disabled={saving}
        onFinish={submit}
        scrollToFirstError={{ focus: true }}
        initialValues={
          product
            ? { ...product, image: initialImage, price: Number(product.price) }
            : { moq: 1, unit: 'piece', currency: 'USD', image: '' }
        }
      >
        <div className="wp-pair">
          <Form.Item<ProductForm>
            name="sku"
            label="商品编码（SKU）"
            rules={required}
          >
            <Input maxLength={fields.sku} placeholder="如 DW-001" />
          </Form.Item>
          <Form.Item<ProductForm>
            name="category"
            label="英文分类"
            rules={required}
          >
            <AutoComplete<string, { value: string }>
              maxLength={fields.category}
              options={categories.map((value) => ({ value }))}
              filterOption={(q, opt) =>
                opt?.value.toLowerCase().includes(q.toLowerCase()) ?? false
              }
              placeholder="输入或选择分类"
            />
          </Form.Item>
        </div>
        <Form.Item<ProductForm> name="name" label="英文品名" rules={required}>
          <Input maxLength={fields.name} placeholder="显示在买家目录中" />
        </Form.Item>
        <Form.Item<ProductForm> name="nameZh" label="中文品名" rules={required}>
          <Input maxLength={fields.nameZh} placeholder="供团队检索和跟单" />
        </Form.Item>
        <Form.Item<ProductForm> name="description" label="英文商品说明（选填）">
          <Input.TextArea
            rows={3}
            maxLength={fields.description}
            placeholder="描述材质、规格、包装和定制选项"
          />
        </Form.Item>
        <div className="wp-pair">
          <Form.Item<ProductForm>
            name="moq"
            label="最小起订量"
            rules={[
              { required: true, message: '请输入起订量' },
              {
                type: 'integer',
                min: 1,
                max: 100000000,
                message: '请输入 1 至 100,000,000 之间的整数',
              },
            ]}
          >
            <InputNumber min={1} max={100000000} />
          </Form.Item>
          <Form.Item<ProductForm>
            name="unit"
            label="英文计量单位"
            rules={required}
          >
            <Input maxLength={fields.unit} placeholder="piece、set 或 carton" />
          </Form.Item>
        </div>
        <div className="wp-pair">
          <Form.Item<ProductForm>
            name="price"
            label="参考单价"
            rules={[
              { required: true, message: '请输入参考单价' },
              {
                validator: (_: unknown, v: number | undefined) =>
                  v == null ||
                  (v >= 0 &&
                    v <= 999999999999.99 &&
                    /^\d+(\.\d{1,2})?$/.test(String(v)))
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error('请输入非负价格，最多保留两位小数'),
                      ),
              },
            ]}
          >
            <InputNumber min={0} max={999999999999.99} step={0.01} />
          </Form.Item>
          <Form.Item<ProductForm>
            name="currency"
            label="报价币种"
            rules={[{ required: true, message: '请选择币种' }]}
          >
            <Select<string>
              showSearch
              options={currencyOptions}
              optionFilterProp="label"
            />
          </Form.Item>
        </div>
        <Form.Item<ProductForm>
          name="image"
          label="商品图片"
          extra="选择示例图或填写企业 HTTPS 图片地址，留空将使用占位图。"
          rules={[{ validator: validPhoto }]}
        >
          <Input
            maxLength={fields.image}
            placeholder="https://company.example/product.jpg"
            allowClear
          />
        </Form.Item>
        <div className="wp-options" role="group" aria-label="选择商品示例图">
          {localPhotos.map((item) => (
            <button
              type="button"
              disabled={saving}
              key={item.value}
              aria-label={'使用' + item.label + '示例图'}
              aria-pressed={photo === item.value}
              onClick={() => form.setFieldValue('image', item.value)}
            >
              <ProductImage src={item.value} alt="" />
              <span>{item.label}</span>
              {photo === item.value && (
                <i>
                  <Check size={11} />
                </i>
              )}
            </button>
          ))}
        </div>
        {failure && (
          <Alert type="error" showIcon role="alert" message={failure} />
        )}
        <div className="wp-controls">
          <Button onClick={close} disabled={saving}>
            取消
          </Button>
          <Button htmlType="submit" type="primary" loading={saving}>
            保存商品
          </Button>
        </div>
      </Form>
    </Drawer>
  )
}
function ProductPreview({
  product,
  close,
  editable,
  edit,
}: {
  product: Product
  close: () => void
  editable: boolean
  edit: () => void
}) {
  return (
    <Drawer
      title="商品预览"
      open
      width="min(100%, 500px)"
      onClose={close}
      rootClassName="wp-drawer"
    >
      <ProductImage
        className="wp-preview-img"
        src={product.image}
        alt={product.name}
      />
      <div className="wp-preview-caption">
        <span>{product.category}</span>
        <code>{product.sku}</code>
      </div>
      <h2>{product.name}</h2>
      <p>{product.nameZh}</p>
      <p className="wp-preview-desc">{product.description}</p>
      <dl className="wp-preview-specs">
        <div>
          <dt>最小起订量</dt>
          <dd>
            {Number(product.moq).toLocaleString()} {product.unit}
          </dd>
        </div>
        <div>
          <dt>参考单价</dt>
          <dd>
            {getAmount(product)} / {product.unit}
          </dd>
        </div>
      </dl>
      <Button
        type="primary"
        icon={<Pencil size={15} />}
        disabled={!editable}
        onClick={edit}
      >
        编辑商品
      </Button>
    </Drawer>
  )
}
interface ProductsProps {
  editable: boolean
  onRecord: (id: string | null) => void
  ready?: boolean
  initialProductId?: string
  products?: Product[]
  refreshProducts: () => Promise<void | boolean>
  guide: (stage: GuideStage) => void
}
export default function Products({
  products = [],
  editable,
  initialProductId,
  ready = true,
  onRecord,
  refreshProducts,
  guide,
}: ProductsProps) {
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState(''),
    [page, setPage] = useState(1)
  const [editor, setEditor] = useState<{ product?: Product } | null>(null)
  const preview = products.find((p) => p.id === initialProductId)
  const [result, setResult] = useState<'' | 'saved' | 'refreshError'>(''),
    [refreshing, setRefreshing] = useState(false)
  const categories = [...new Set(products.map((p) => p.category))]
  const query = search.trim().toLowerCase()
  const matches = products.filter(
    (p) =>
      (!category || p.category === category) &&
      [p.sku, p.name, p.nameZh, p.category]
        .join(' ')
        .toLowerCase()
        .includes(query),
  )
  const reloadSaved = async () => {
    setRefreshing(true)
    try {
      if ((await refreshProducts()) === false) throw new Error()
      setResult('saved')
    } catch {
      setResult('refreshError')
    } finally {
      setRefreshing(false)
    }
  }
  const saved = async () => {
    setEditor(null)
    await reloadSaved()
  }
  const columns: TableColumnsType<Product> = [
    {
      title: '商品',
      key: 'name',
      width: 300,
      render: (_, p) => (
        <button
          type="button"
          className="wp-name"
          onClick={() => onRecord(p.id)}
        >
          <ProductImage src={p.image} alt="" />
          <span>
            <b>{p.nameZh}</b>
            <small>{p.name}</small>
          </span>
        </button>
      ),
    },
    {
      title: '商品编码',
      dataIndex: 'sku',
      width: 106,
      render: (_: unknown, p) => <code>{p.sku}</code>,
    },
    { title: '分类', dataIndex: 'category', width: 122 },
    {
      title: '最小起订量',
      key: 'moq',
      width: 105,
      align: 'right',
      render: (_, p) => Number(p.moq).toLocaleString() + ' ' + p.unit,
    },
    {
      title: '参考单价',
      key: 'price',
      width: 112,
      align: 'right',
      render: (_, p) => getAmount(p),
    },
    {
      title: '操作',
      key: 'edit',
      width: 70,
      align: 'right',
      render: (_, p) => (
        <Button
          type="link"
          className="wp-edit"
          disabled={!editable}
          onClick={() => {
            setResult('')
            setEditor({ product: p })
          }}
        >
          编辑
        </Button>
      ),
    },
  ]
  return (
    <div className="ops-page wp-page">
      {ready && initialProductId && !preview && (
        <Alert
          type="warning"
          message="该商品已不存在或当前账户无法查看。"
          action={
            <Button size="small" onClick={() => onRecord(null)}>
              返回商品列表
            </Button>
          }
        />
      )}
      <div className="ops-heading">
        <div>
          <h1>商品管理</h1>
          <p>维护买家目录中的商品规格、起订量和参考价格。</p>
        </div>
        <div className="ops-actions">
          <Button
            icon={<BookOpen size={15} />}
            onClick={() => guide('catalog')}
          >
            流程指南
          </Button>
          <Button
            type="primary"
            icon={<Plus size={16} />}
            disabled={!editable}
            onClick={() => {
              setResult('')
              setEditor({})
            }}
          >
            添加商品
          </Button>
        </div>
      </div>
      {result && (
        <Alert
          className="wp-result"
          role="status"
          showIcon
          type={result === 'saved' ? 'success' : 'warning'}
          message={
            result === 'saved'
              ? '商品已保存，买家目录已更新。'
              : '商品已保存，列表暂未刷新。'
          }
          action={
            result === 'refreshError' && (
              <Button size="small" loading={refreshing} onClick={reloadSaved}>
                重新加载
              </Button>
            )
          }
        />
      )}
      <section className="ops-list">
        <div className="ops-list-head">
          <div className="ops-list-title">
            <Boxes size={18} />
            <h2>商品列表</h2>
            <span>{matches.length}</span>
          </div>
          <div className="ops-filters">
            <Input
              aria-label="搜索商品"
              prefix={<Search size={15} />}
              allowClear
              placeholder="搜索 SKU、中文或英文品名"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            <Select<string>
              aria-label="按分类筛选"
              value={category}
              options={[
                { value: '', label: '全部分类' },
                ...categories.map((value) => ({ value, label: value })),
              ]}
              onChange={(v) => {
                setCategory(v)
                setPage(1)
              }}
            />
          </div>
        </div>
        <Table<Product>
          rowKey="id"
          dataSource={matches}
          columns={columns}
          scroll={{ x: 825 }}
          pagination={{
            current: page,
            pageSize: 10,
            showSizeChanger: false,
            hideOnSinglePage: true,
            onChange: setPage,
          }}
          locale={{
            emptyText: (
              <Empty
                description={
                  products.length ? '没有符合条件的商品' : '还没有商品'
                }
              >
                <Button
                  onClick={() => {
                    if (products.length) {
                      setSearch('')
                      setCategory('')
                      setPage(1)
                    } else if (editable) setEditor({})
                  }}
                >
                  {products.length ? '清除筛选' : '添加商品'}
                </Button>
              </Empty>
            ),
          }}
        />
      </section>
      {preview && (
        <ProductPreview
          editable={editable}
          product={preview}
          close={() => onRecord(null)}
          edit={() => {
            setEditor({ product: preview })
            setResult('')
            onRecord(null)
          }}
        />
      )}
      {editor && (
        <ProductEditor
          product={editor.product}
          categories={categories}
          close={() => setEditor(null)}
          saved={saved}
        />
      )}
    </div>
  )
}
