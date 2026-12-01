import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Form, Input, InputNumber } from 'antd'
import { FileText, Paperclip, X } from 'lucide-react'
import type { Product } from './types'
import { loadDraft, saveDraft, units } from './catalogData'
import type { BuyerForm } from './catalogData'

type Props = {
  product: Product
  zh: boolean
  saving: boolean
  onSaving: (v: boolean) => void
  onSent: (id: string) => void
  report: (err: Issue | null) => void
}

export type Issue =
  'fields' | 'retry' | 'size' | 'type' | 'reattach' | 'destination' | 'quantity'
const issues: Record<Issue, [string, string]> = {
  fields: [
    'Review the highlighted fields before sending.',
    '请检查标出的字段后重新提交。',
  ],
  retry: [
    'The inquiry could not be sent. Your entries are still here. Please try again.',
    '询盘发送失败，已保留填写内容。请稍后重试。',
  ],
  size: [
    'Choose a non-empty attachment of up to 5 MB.',
    '请选择不超过 5 MB 的非空附件。',
  ],
  type: ['Choose a PDF, PNG or JPEG file.', '请选择 PDF、PNG 或 JPEG 文件。'],
  reattach: [
    'Reattach the file from your draft, or remove it before sending.',
    '请重新选择草稿中的附件，或移除附件后提交。',
  ],
  destination: [
    'Enter a delivery destination or country / region.',
    '请填写交货目的地或国家／地区。',
  ],
  quantity: ['Check the requested quantity.', '请检查采购数量。'],
}
export const issueText = (issue: Issue, zh: boolean) =>
  issues[issue][zh ? 1 : 0]
const required = (en: string, cn: string, zh: boolean) => [
  {
    required: true,
    whitespace: true,
    message: zh ? '请填写' + cn : 'Enter ' + en + '.',
  },
]

function serverIssue(message: string): Issue {
  if (/file size|5 MB/i.test(message)) return 'size'
  if (/PDF, PNG|附件/i.test(message)) return 'type'
  if (/quantity/i.test(message)) return 'quantity'
  if (/destination/i.test(message)) return 'destination'
  return 'retry'
}

export default function CatalogInquiry({
  product,
  zh,
  saving,
  onSaving,
  onSent,
  report,
}: Props) {
  const [form] = Form.useForm<BuyerForm>()
  const [original] = useState(() => loadDraft(product.id))
  const draft = useRef(original)
  const [filename, setFilename] = useState(original.filename)
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<Issue | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const prevZh = useRef(zh)
  useEffect(() => {
    if (prevZh.current === zh) return
    prevZh.current = zh
    const fields = form
      .getFieldsError()
      .filter((f) => f.errors.length)
      .map((f) => f.name)
    if (fields.length) void form.validateFields(fields).catch(() => {})
  }, [zh, form])
  const changeFile = (next: File | null) => {
    setFile(next)
    setFilename(next?.name || '')
    setFileError(
      next
        ? next.size === 0 || next.size > 5 * 1024 * 1024
          ? 'size'
          : !/\.(pdf|jpe?g|png)$/i.test(next.name)
            ? 'type'
            : null
        : null,
    )
    draft.current = { ...draft.current, filename: next?.name || '' }
    saveDraft(product.id, draft.current)
    if (!next && fileInput.current) fileInput.current.value = ''
    report(null)
  }
  const submit = async (values: BuyerForm) => {
    if (pending.current) return
    if (fileError || (filename && !file)) {
      report(fileError || 'reattach')
      fileInput.current?.focus()
      return
    }
    pending.current = true
    onSaving(true)
    report(null)
    try {
      const body = new FormData()
      const fields = {
        ...values,
        productId: product.id,
        destination: values.destination?.trim() || values.country.trim(),
        quantity: String(values.quantity),
        language: zh ? 'zh' : 'en',
        sourcePage: location.pathname,
      }
      for (const [key, value] of Object.entries(fields))
        if (value) body.append(key, value.trim())
      if (file) body.append('file', file)
      const response = await fetch('/api/sales/public-inquiry', {
        method: 'POST',
        body,
      })
      const result = await response.json()
      if (!response.ok || typeof result?.id !== 'string' || !result.id) {
        const issue = serverIssue(
          typeof result?.error === 'string' ? result.error : '',
        )
        if (issue === 'size' || issue === 'type') setFileError(issue)
        report(issue)
        return
      }
      saveDraft(product.id, null)
      onSent(result.id)
    } catch {
      report('retry')
    } finally {
      pending.current = false
      onSaving(false)
    }
  }
  return (
    <Form<BuyerForm>
      id="buyer-inquiry-form"
      layout="vertical"
      form={form}
      requiredMark={false}
      disabled={saving}
      onFinish={submit}
      onFinishFailed={() => report('fields')}
      initialValues={{ quantity: product.moq, ...original.values }}
      scrollToFirstError={{ focus: true }}
      onValuesChange={(_, values) => {
        draft.current = { ...draft.current, values }
        saveDraft(product.id, draft.current)
        report(null)
      }}
      noValidate
      className="buyer-form"
    >
      {(Object.keys(original.values).length > 0 || !!original.filename) && (
        <p className="buyer-draft" role="status">
          {zh
            ? '已恢复此商品在本标签页的询盘草稿。'
            : 'Your inquiry draft for this item was restored from this tab.'}
        </p>
      )}
      <fieldset>
        <legend>{zh ? '联系方式' : 'Contact details'}</legend>
        <Form.Item<BuyerForm>
          label={zh ? '公司名称' : 'Company name'}
          name="company"
          rules={required('your company name', '公司名称', zh)}
        >
          <Input autoComplete="organization" maxLength={180} />
        </Form.Item>
        <div className="buyer-pair">
          <Form.Item<BuyerForm>
            label={zh ? '联系人' : 'Contact name'}
            name="contact"
            rules={required('a contact name', '联系人', zh)}
          >
            <Input autoComplete="name" maxLength={120} />
          </Form.Item>
          <Form.Item<BuyerForm>
            label={zh ? '国家或地区' : 'Country / region'}
            name="country"
            rules={required('a country or region', '国家或地区', zh)}
          >
            <Input autoComplete="country-name" maxLength={100} />
          </Form.Item>
        </div>
        <Form.Item<BuyerForm>
          label={zh ? '联系邮箱' : 'Email address'}
          name="email"
          rules={[
            ...required('your email address', '联系邮箱', zh),
            {
              type: 'email',
              message: zh ? '请输入有效邮箱' : 'Enter a valid email address.',
            },
          ]}
        >
          <Input type="email" autoComplete="email" maxLength={254} />
        </Form.Item>
      </fieldset>
      <fieldset>
        <legend>{zh ? '采购需求' : 'Order requirements'}</legend>
        <div className="buyer-pair">
          <Form.Item<BuyerForm>
            label={
              (zh ? '采购数量（' : 'Quantity (') +
              units(product.unit, 2, zh) +
              (zh ? '）' : ')')
            }
            name="quantity"
            extra={
              zh
                ? '参考起订量 ' + product.moq.toLocaleString()
                : 'Minimum order: ' + product.moq.toLocaleString()
            }
            rules={[
              {
                required: true,
                message: zh ? '请输入数量' : 'Enter a quantity.',
              },
              {
                type: 'integer',
                min: 1,
                max: 100000000,
                message: zh
                  ? '请输入 1 至 100,000,000 的整数'
                  : 'Enter a whole number from 1 to 100,000,000.',
              },
            ]}
          >
            <InputNumber min={1} max={100000000} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item<BuyerForm>
            name="destination"
            label={
              zh ? '交货目的地（选填）' : 'Delivery destination (optional)'
            }
            extra={zh ? '默认同国家或地区' : 'Defaults to country / region.'}
          >
            <Input maxLength={240} />
          </Form.Item>
        </div>
        <Form.Item<BuyerForm>
          label={
            zh ? '采购规格与交期（选填）' : 'Sourcing requirements (optional)'
          }
          name="message"
        >
          <Input.TextArea
            rows={3}
            maxLength={4000}
            placeholder={
              zh
                ? '规格、目标交期或定制要求'
                : 'Specifications, delivery date or customization requirements'
            }
          />
        </Form.Item>
        <div className="buyer-attachment">
          <label htmlFor="buyer-attachment">
            {zh ? '规格附件（选填）' : 'Specification attachment (optional)'}
          </label>
          <div className="buyer-file-row">
            <label className="buyer-file-picker">
              <Paperclip size={16} aria-hidden />
              {zh ? '选择文件' : 'Choose file'}
              <input
                id="buyer-attachment"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                ref={fileInput}
                disabled={saving}
                aria-describedby="buyer-file-help"
                onChange={(e) => changeFile(e.target.files?.[0] || null)}
              />
            </label>
            <small id="buyer-file-help">
              {zh ? 'PDF、PNG、JPEG · 最大 5 MB' : 'PDF, PNG, JPEG · Max 5 MB'}
            </small>
          </div>
          {filename && (
            <div className="buyer-file-name">
              <FileText size={15} aria-hidden />
              <span>{filename}</span>
              <Button
                size="small"
                type="text"
                aria-label={zh ? '移除附件' : 'Remove attachment'}
                icon={<X size={16} />}
                onClick={() => changeFile(null)}
              />
            </div>
          )}
          {(fileError || (filename && !file)) && (
            <Alert
              role="alert"
              type={fileError ? 'error' : 'warning'}
              showIcon
              message={issueText(fileError || 'reattach', zh)}
            />
          )}
        </div>
      </fieldset>
    </Form>
  )
}
