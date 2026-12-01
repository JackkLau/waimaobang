import { useId, useMemo, useRef, useState } from 'react'
import { Alert, App, Button, Input, Select as AntSelect, type GetRef } from 'antd'
import { ArrowRight, ChevronRight, Copy, Mail, UserRound } from 'lucide-react'
import type { Customer } from './types'
import type { SalesRecord } from './salesModel'
import { emailKey, optedOutEmails } from './customerContacts'
import {
  outreachPlaceholders, outreachRecipients,
  outreachStages, outreachTemplates, renderOutreachCopy,
  type OutreachCopy, type OutreachLanguage, type OutreachStage,
} from './outreachTemplateData'
import './outreachTemplates.css'

export interface OutreachTemplateDraft extends OutreachCopy {
  customerId: string
  contactId: string
  email: string
  basis: string
  channel: 'Email'
  templateId: string
  templateLanguage: OutreachLanguage
}

export interface OutreachTemplatesProps {
  customers: Customer[]
  records: SalesRecord[]
  initialCustomerId?: string
  initialEmail?: string
  initialTemplateId?: string
  initialLanguage?: OutreachLanguage
  senderName?: string
  mode?: 'library' | 'picker'
  onApply: (draft: OutreachTemplateDraft) => void
}

const templateById = new Map(outreachTemplates.map(template => [template.id, template]))

export default function OutreachTemplates({
  customers, records, initialCustomerId, initialEmail = '', initialTemplateId,
  initialLanguage = 'en', senderName, mode = 'library', onApply,
}: OutreachTemplatesProps) {
  const prefix = useId()
  const { message: notice } = App.useApp()
  const [stage, setStage] = useState<OutreachStage | '全部'>('全部')
  const [sceneId, setSceneId] = useState(initialTemplateId || '')
  const [language, setLanguage] = useState<OutreachLanguage>(initialLanguage)
  const [customerId, setCustomerId] = useState(
    initialCustomerId || (customers.length === 1 ? customers[0].id : ''),
  )
  const [chosenEmail, setChosenEmail] = useState(emailKey(initialEmail))
  const [edits, setEdits] = useState<Record<string, OutreachCopy>>({})
  const subjectRef = useRef<HTMLInputElement>(null)
  const bodyRef = useRef<GetRef<typeof Input.TextArea>>(null)
  const isPicker = mode === 'picker'
  const titleId = prefix + '-title'
  const filtered = stage === '全部' ? outreachTemplates : outreachTemplates.filter(t => t.stage === stage)
  const template = templateById.get(sceneId) || outreachTemplates[0]
  const customer = customers.length === 1 ? customers[0] : customers.find(c => c.id === customerId)
  const recipientList = useMemo(
    () => outreachRecipients(customer, records, customer?.id === initialCustomerId ? initialEmail : ''),
    [customer, records, initialCustomerId, initialEmail],
  )
  const refused = useMemo(() => optedOutEmails(records), [records])
  const recipient = recipientList.find(r => r.email === chosenEmail)
    || recipientList.find(r => r.email === emailKey(customer?.email || ''))
    || recipientList[0]
  const denied = Boolean(recipient && refused.has(recipient.email))
  const sharedKey = JSON.stringify([template.id, language, '', ''])
  const key = JSON.stringify([template.id, language, customer?.id || '', recipient?.email || ''])
  const values = { contact: recipient?.name, company: customer?.company, sender: senderName }
  const copy = edits[key] || renderOutreachCopy(
    template, language, values, key === sharedKey ? undefined : edits[sharedKey],
  )
  const pending = outreachPlaceholders(copy.subject + '\n' + copy.message)

  function changeStage(next: OutreachStage | '全部') {
    setStage(next)
    if (next !== '全部' && template.stage !== next) {
      const first = outreachTemplates.find(t => t.stage === next)
      if (first) setSceneId(first.id)
    }
  }

  function chooseCustomer(id: string | undefined) {
    setCustomerId(id || '')
    setChosenEmail('')
  }

  function edit(field: keyof OutreachCopy, value: string) {
    setEdits(prev => ({ ...prev, [key]: { ...copy, [field]: value } }))
  }

  function locatePlaceholder() {
    const text = pending[0]
    if (!text) return
    const input = copy.subject.includes(text) ? subjectRef.current : bodyRef.current?.resizableTextArea?.textArea
    if (!input) return
    const start = input.value.indexOf(text)
    input.focus()
    input.setSelectionRange(start, start + text.length)
  }

  async function copyField(field: keyof OutreachCopy) {
    if (denied || !copy[field].trim()) return
    const name = field === 'subject' ? '主题' : '正文'
    try {
      await navigator.clipboard.writeText(copy[field])
      notice.success('已复制' + name + (outreachPlaceholders(copy[field]).length ? '，仍含待填写字段' : ''))
    } catch {
      const input = field === 'subject' ? subjectRef.current : bodyRef.current?.resizableTextArea?.textArea
      input?.focus()
      input?.select()
      notice.warning('请用系统复制命令复制已选中的' + name)
    }
  }

  function apply() {
    if (!customer || !recipient?.email || denied || !copy.subject.trim() || !copy.message.trim()) return
    onApply({
      customerId: customer.id, contactId: recipient.contactId, email: recipient.email,
      basis: recipient.basis, channel: 'Email', templateId: template.id,
      templateLanguage: language, subject: copy.subject.trim(), message: copy.message.trim(),
    })
  }

  const stageSelect = (
    <AntSelect<OutreachStage | '全部'>
      aria-label="筛选销售阶段" value={stage} onChange={changeStage}
      options={(['全部', ...outreachStages] as const).map(value => ({
        value, label: value === '全部' ? '全部阶段' : value,
      }))}
    />
  )

  return (
    <section className={'outreach-templates' + (isPicker ? ' outreach-picker' : '')}
      aria-labelledby={titleId}
      onKeyDown={e => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
      }}>
      <header className="outreach-heading">
        <div>
          <h2 id={titleId}>{isPicker ? '选用邮件模板' : '场景邮件模板库'}</h2>
          {!isPicker && <p>{outreachTemplates.length} 个客户沟通场景 · 中英文邮件</p>}
        </div>
        {!isPicker && <div className="outreach-stage-select">{stageSelect}</div>}
      </header>
      <div className="outreach-layout">
        {!isPicker && (
          <nav className="outreach-index" aria-label="邮件场景">
            {outreachStages.filter(group => stage === '全部' || group === stage).map(group => (
              <div key={group} className="outreach-index-group">
                <h3>{group}</h3>
                {outreachTemplates.filter(t => t.stage === group).map(t => (
                  <button key={t.id} type="button" aria-pressed={t.id === template.id}
                    onClick={() => setSceneId(t.id)}>
                    <span>{t.title}</span><ChevronRight size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
            ))}
          </nav>
        )}
        <div className="outreach-main">
          <div className="outreach-compact-index">
            {isPicker && <div><span>销售阶段</span>{stageSelect}</div>}
            <div><span>邮件场景</span>
              <AntSelect<string> aria-label="选择邮件场景" showSearch optionFilterProp="label"
                value={template.id} onChange={setSceneId}
                options={filtered.map(t => ({ value: t.id, label: t.title }))} />
            </div>
          </div>

          <div className="outreach-scene">
            <div><h3>{template.title}</h3><p>{template.purpose}</p></div>
            <div className="outreach-language" role="group" aria-label="邮件语言">
              <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
              <button type="button" aria-pressed={language === 'zh'} onClick={() => setLanguage('zh')}>中文</button>
            </div>
          </div>
          <div className="outreach-recipients">
            <div>
              <span><UserRound size={14} aria-hidden="true" />客户公司</span>
              <AntSelect<string>
                aria-label="模板客户公司" placeholder={customers.length ? '选择客户，预填邮件' : '暂无可选客户'}
                showSearch optionFilterProp="label" allowClear={customers.length !== 1}
                disabled={!customers.length || (customers.length === 1 && customer?.id === customers[0].id)}
                value={customer?.id} onChange={chooseCustomer}
                options={customers.map(c => ({ value: c.id, label: c.company }))}
              />
            </div>
            <div>
              <span><Mail size={14} aria-hidden="true" />收件联系人</span>
              <AntSelect<string> aria-label="模板收件联系人"
                placeholder={customer ? '暂无联系邮箱' : '先选择客户公司'}
                disabled={!recipientList.length} value={recipient?.email}
                showSearch optionFilterProp="label" onChange={setChosenEmail}
                options={recipientList.map(r => ({
                  value: r.email,
                  label: [r.name, r.email, refused.has(r.email) ? '已拒联' : ''].filter(Boolean).join(' · '),
                }))}
              />
            </div>
          </div>
          {denied && <Alert type="warning" showIcon
            message="该邮箱已登记拒联。可查看模板，复制和填入触达记录已停用。" />}

          <div className="outreach-letter">
            <div className="outreach-field-head">
              <label htmlFor={prefix + '-subject'}>邮件主题</label>
              <Button size="small" type="text" htmlType="button" icon={<Copy size={13} />}
                disabled={denied || !copy.subject.trim()} onClick={() => void copyField('subject')}>复制主题</Button>
            </div>
            <input ref={subjectRef} id={prefix + '-subject'} lang={language === 'zh' ? 'zh-CN' : 'en'}
              autoComplete="off" className="outreach-subject" readOnly={denied}
              value={copy.subject} onChange={e => edit('subject', e.target.value)} />
            <div className="outreach-field-head">
              <label htmlFor={prefix + '-body'}>邮件正文</label>
              <Button size="small" type="text" htmlType="button" icon={<Copy size={13} />}
                disabled={denied || !copy.message.trim()} onClick={() => void copyField('message')}>复制正文</Button>
            </div>
            <Input.TextArea ref={bodyRef} id={prefix + '-body'} lang={language === 'zh' ? 'zh-CN' : 'en'}
              className="outreach-body-text" autoSize={{ minRows: 7, maxRows: 16 }} readOnly={denied}
              value={copy.message} onChange={e => edit('message', e.target.value)} />
            {!denied && pending.length > 0 && (
              <button type="button" className="outreach-pending" onClick={locatePlaceholder}>
                定位待填写字段（{pending.length}）
              </button>
            )}
          </div>
          <footer className="outreach-footer">
            <p>{customer && recipient ? '在邮箱中手工发送后，再保存实际触达记录。'
              : '可先预览或复制模板，选择客户与联系人后可填写触达记录。'}</p>
            <Button type="primary" htmlType="button" disabled={!customer || !recipient?.email || denied || !copy.subject.trim() || !copy.message.trim()}
              onClick={apply}>{isPicker ? '填入触达记录' : '继续填写触达记录'}<ArrowRight size={15} aria-hidden="true" /></Button>
          </footer>
        </div>
      </div>
    </section>
  )
}
