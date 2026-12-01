import { emailKey, optedOutEmails } from './customerContacts'
import { useMemo, useState } from 'react'
import { Alert, Button, Input, Select, Table } from 'antd'
import type { Customer, Workspace } from './types'
import { errorMessage } from './api'
import { salesCsv, salesRequest, type SalesState } from './salesModel'

export function parseSalesCSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [],
    cell = '',
    quoted = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === '"') {
      if (quoted && s[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (ch === ',' || ch === '\n' || ch === '\r')) {
      row.push(cell.trim())
      cell = ''
      if (ch !== ',') {
        if (ch === '\r' && s[i + 1] === '\n') i++
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else cell += ch
  }
  if (quoted) throw new Error('CSV 引号未闭合')
  row.push(cell.trim())
  if (row.some(Boolean)) rows.push(row)
  if (rows.length > 101)
    throw new Error('每批最多导入 100 条线索，请拆分文件。')
  return rows
}
const headers = {
  company: '公司',
  contact: '联系人',
  email: '邮箱',
  country: '国家',
  source: '来源',
  campaign: '活动',
  collectedAt: '采集时间',
}
type Key = keyof typeof headers
const keys = Object.keys(headers) as Key[]
export function LeadImport({
  data,
  state,
  onChange,
}: {
  data: Workspace
  state: SalesState
  onChange: () => Promise<void>
}) {
  const [csv, setCSV] = useState<string[][]>([]),
    [map, setMap] = useState<Partial<Record<Key, number>>>({}),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(''),
    [lastFailed, setLastFailed] = useState<string[][]>([])
  const preview = useMemo(() => {
    const seen = new Set([
      ...data.customers.map((c) => emailKey(c.email)),
      ...state.records
        .filter((r) => r.kind === 'contact' && r.attrs.email)
        .map((r) => emailKey(r.attrs.email)),
    ])
    const denied = optedOutEmails(state.records)
    return csv.slice(1).map((r, i) => {
      const vals = {
        company: '',
        contact: '',
        email: '',
        country: '',
        source: '',
        campaign: '',
        collectedAt: '',
      }
      for (const k of keys) {
        const col = map[k]
        if (col !== undefined) vals[k] = r[col] || ''
      }
      const email = emailKey(vals.email)
      let issue = ''
      if (
        !vals.company ||
        !vals.contact ||
        !vals.country ||
        !vals.source ||
        !/^\S+@\S+\.\S+$/.test(email)
      )
        issue = '缺少必填字段或邮箱无效'
      else if (denied.has(email)) issue = '联系人已拒联'
      else if (seen.has(email)) issue = '邮箱重复'
      if (!issue) seen.add(email)
      return { i: i + 2, vals, issue }
    })
  }, [csv, map, state, data])
  async function read(file?: File) {
    if (!file) return
    setError('')
    setSuccess('')
    setLastFailed([])
    try {
      if (file.size > 512000) throw new Error('请选择 500 KB 以内的 CSV')
      const rows = parseSalesCSV(await file.text())
      if (rows.length < 2) throw new Error('CSV 需要表头和数据行')
      setCSV(rows)
      const m: Partial<Record<Key, number>> = {}
      keys.forEach((k) => {
        const ix = rows[0].findIndex(
          (h) =>
            h.trim().toLowerCase() === k.toLowerCase() ||
            h.includes(headers[k]),
        )
        if (ix >= 0) m[k] = ix
      })
      setMap(m)
    } catch (e) {
      setError(errorMessage(e))
      setCSV([])
    }
  }
  const valid = preview.filter((r) => !r.issue)
  const failedRows = preview.filter((r) => r.issue)
  const failedCSV =
    csv.length && failedRows.length
      ? [
          [...csv[0], '当前校验结果'],
          ...failedRows.map((r) => [...csv[r.i - 1], r.issue]),
        ]
      : lastFailed
  async function save() {
    setBusy(true)
    setError('')
    try {
      await salesRequest('/api/sales/import', {
        rows: valid.map((r) => r.vals),
      })
      setLastFailed(failedRows.length ? failedCSV : [])
      setSuccess('已导入 ' + valid.length + ' 条线索')
      setCSV([])
      await onChange()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="sales-special">
      <h2>展会与渠道线索导入</h2>
      <p>上传 CSV，匹配列名后预览重复、拒联和缺失字段。只提交校验通过的行。</p>
      <Button
        onClick={() =>
          salesCsv('线索导入示例', [
            Object.values(headers),
            [
              'Example Trading',
              'Buyer',
              'buyer@example.com',
              'Canada',
              '展会名片',
              '行业展览',
              '2026-01-15',
            ],
          ])
        }
      >
        下载 CSV 示例
      </Button>
      {failedCSV.length > 1 && (
        <Button onClick={() => salesCsv('待修正线索', failedCSV)}>
          下载失败行（{failedCSV.length - 1}）
        </Button>
      )}
      <label className="sales-file">
        选择 CSV 文件
        <input
          aria-label="选择线索 CSV"
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => void read(e.target.files?.[0])}
        />
      </label>
      {error && <Alert type="error" message={error} />}{' '}
      {success && <Alert type="success" message={success} />}
      {csv.length > 0 && (
        <>
          <div className="sales-form-grid">
            {keys.map((k) => (
              <label key={k}>
                {headers[k]}
                <Select
                  allowClear
                  value={map[k]}
                  options={csv[0].map((h, i) => ({ label: h, value: i }))}
                  onChange={(v) => setMap({ ...map, [k]: v })}
                />
              </label>
            ))}
          </div>
          <Table
            rowKey="i"
            size="small"
            pagination={{ pageSize: 8 }}
            dataSource={preview}
            columns={[
              { title: '行', dataIndex: 'i' },
              { title: '公司', render: (_, r) => r.vals.company },
              { title: '邮箱', render: (_, r) => r.vals.email },
              { title: '校验', render: (_, r) => r.issue || '可导入' },
            ]}
            scroll={{ x: 520 }}
          />
          <Button
            type="primary"
            disabled={!valid.length}
            loading={busy}
            onClick={save}
          >
            导入 {valid.length} 条有效线索
          </Button>
        </>
      )}
    </div>
  )
}
function normalize(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}
const consumerDomains = new Set([
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'qq.com',
  '163.com',
  'icloud.com',
])
export function MergeCustomers({
  data,
  state,
  onChange,
}: {
  data: Workspace
  state: SalesState
  onChange: () => Promise<void>
}) {
  const [canonical, setCanonical] = useState(''),
    [alias, setAlias] = useState(''),
    [reason, setReason] = useState(''),
    [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const options = data.customers.map((c) => ({
    value: c.id,
    label: c.company + ' · ' + c.email,
  }))
  function tokens(c: Customer) {
    const domain = c.email.split('@')[1]?.toLowerCase()
    const base = [normalize(c.company), c.email.toLowerCase()]
    if (domain && !consumerDomains.has(domain)) base.push(domain)
    for (const r of state.records.filter(
      (r) =>
        r.customerId === c.id && ['verification', 'contact'].includes(r.kind),
    ))
      for (const s of [r.attrs.registration, r.attrs.domain])
        if (s) base.push(s.toLowerCase())
    return base
  }
  const matches = useMemo(() => {
    const seen = new Map<string, Customer[]>(),
      pairs: { one: Customer; two: Customer; value: string }[] = [],
      used = new Set<string>()
    for (const c of data.customers) {
      for (const t of new Set(tokens(c))) {
        const existing = seen.get(t) || []
        for (const one of existing) {
          const key = one.id + '/' + c.id
          if (!used.has(key)) {
            pairs.push({ one, two: c, value: t })
            used.add(key)
          }
        }
        existing.push(c)
        seen.set(t, existing)
      }
    }
    return pairs
  }, [data.customers, state.records])
  async function save() {
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await salesRequest('/api/sales/merge', {
        canonicalId: canonical,
        aliasId: alias,
        reason,
      })
      setStatus('已合并，原档及合并依据保留在历史中。')
      setCanonical('')
      setAlias('')
      setReason('')
      await onChange()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="sales-special">
      <h2>客户查重与合并</h2>
      <p>
        根据登记号、公司名、域名或邮箱提示候选项。合并后交易、联系人和沟通记录都关联到主档。
      </p>
      {matches.length > 0 ? (
        <ul>
          {matches.slice(0, 30).map((p) => (
            <li key={p.one.id + p.two.id}>
              {p.one.company} / {p.two.company} · {p.value}{' '}
              <Button
                type="link"
                onClick={() => {
                  setCanonical(p.one.id)
                  setAlias(p.two.id)
                }}
              >
                选择
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p>当前客户没有相同的登记号、名称、域名或邮箱。</p>
      )}
      <div className="sales-form-grid">
        <label>
          保留的主档
          <Select
            showSearch
            optionFilterProp="label"
            value={canonical || undefined}
            onChange={setCanonical}
            options={options}
          />
        </label>
        <label>
          待合并档案
          <Select
            showSearch
            optionFilterProp="label"
            value={alias || undefined}
            onChange={setAlias}
            options={options.filter((x) => x.value !== canonical)}
          />
        </label>
      </div>
      <label>
        人工复核依据
        <Input.TextArea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={800}
        />
      </label>
      {status && <Alert type="success" message={status} />}{' '}
      {error && <Alert type="error" message={error} />}
      <Button
        type="primary"
        disabled={!canonical || !alias || canonical === alias || !reason.trim()}
        loading={busy}
        onClick={save}
      >
        确认合并至主档
      </Button>
    </div>
  )
}
