import { canRecord, roleNames, type Role } from './teamApi'
import { useEffect, useId, useRef, useState } from 'react'
import { Button, Dropdown, Select } from 'antd'
import DashboardQueue, { type QueueProps } from './dashboardQueue'
import './dashboard.css'
import type { LucideIcon } from 'lucide-react'
import type {
  Navigate,
  OperationalPage,
  Order,
  Shipment,
  Workspace,
} from './types'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  Globe2,
  Inbox,
  MessageSquareText,
  Plus,
  ReceiptText,
  Ship,
  Truck,
  Wallet,
  Waypoints,
} from 'lucide-react'

type DashboardProps = QueueProps & {
  data: Workspace
  navigate: Navigate
  role: Role
}
type DatedRow = { createdAt: string }
const periods = [7, 30, 90] as const
type Period = (typeof periods)[number]
type DateRange = { days: Period; start: number; end: number }
type Point = [x: number, y: number]
type Port = [
  name: string,
  aliases: string[],
  longitude: number,
  latitude: number,
]

export const fmtNumber = (n: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(
    Number(n) || 0,
  )
export const stamp = (t: string | number) =>
  t
    ? new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(t))
    : '—'
const labels: Record<Order['status'] | Shipment['status'], string> = {
  confirmed: '待发货',
  in_transit: '运输中',
  delivered: '已签收',
  booked: '已订舱',
  picked_up: '已提货',
  customs: '清关中',
  exception: '异常',
}
export function Status({
  value,
}: {
  value: Order['status'] | Shipment['status']
}) {
  return (
    <span className={'dt-status ' + (value || '')}>
      <i />
      {labels[value] || value || '待更新'}
    </span>
  )
}
const rangeStart = (days: number, end: number) => {
  const d = new Date(end)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - (days - 1))
  return d.getTime()
}
const windowRows = <T extends DatedRow>(
  rows: readonly T[],
  start: number,
  end: number,
) =>
  rows.filter((r) => {
    const t = Date.parse(r.createdAt)
    return t >= start && t <= end
  })
function bins<T extends DatedRow>(
  rows: readonly T[],
  start: number,
  end: number,
  n: number,
  value: (row: T) => number = () => 1,
) {
  const points = new Array<number>(n).fill(0)
  const width = (end - start + 1) / n
  for (const r of rows) {
    const t = Date.parse(r.createdAt)
    if (t >= start && t <= end) {
      const index = Math.min(n - 1, Math.floor((t - start) / width))
      points[index] = (points[index] ?? 0) + value(r)
    }
  }
  return points
}
function curved(p: Point[]) {
  return p
    .map(([x, y], i) => {
      const a = p[i - 1]
      if (!a) return 'M' + x + ',' + y
      const mid = (a[0] + x) / 2
      return 'C' + mid + ',' + a[1] + ' ' + mid + ',' + y + ' ' + x + ',' + y
    })
    .join(' ')
}
function Spark({ values, color }: { values: number[]; color: string }) {
  const id = useId().replaceAll(':', '')
  const min = Math.min(...values),
    span = Math.max(...values) - min
  const pts = values.map<Point>((v, i) => [
    2 + (i * 72) / (values.length - 1),
    25 - (span ? ((v - min) * 18) / span : 8),
  ])
  const d = curved(pts)
  return (
    <svg aria-hidden="true" viewBox="0 0 76 30" className="kpi-spark">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={color} stopOpacity=".17" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + ' L74,30 L2,30 Z'} fill={'url(#' + id + ')'} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
type KpiProps<T extends DatedRow> = DateRange & {
  label: string
  icon: LucideIcon
  color: string
  tint: string
  rows: readonly T[]
  value?: (row: T) => number
  unit?: string
  onClick: () => void
}
function Kpi<T extends DatedRow>({
  label,
  icon: Icon,
  color,
  tint,
  rows,
  value,
  days,
  end,
  start,
  unit,
  onClick,
}: KpiProps<T>) {
  const sum = (xs: readonly T[]) =>
    xs.reduce((a, r) => a + (value ? value(r) : 1), 0)
  const total = sum(windowRows(rows, start, end))
  const last = sum(windowRows(rows, rangeStart(days, start - 1), start - 1))
  const change = last ? Math.round(((total - last) * 100) / last) : null
  const chart = bins(rows, start, end, 11, value)
  return (
    <button className="kpi-card" onClick={onClick}>
      <span className="kpi-heading">
        <span className="kpi-icon" style={{ background: tint, color }}>
          <Icon size={16} />
        </span>
        {label}
      </span>
      <span className="kpi-number">
        {unit === 'USD' ? '$' : ''}
        {fmtNumber(total)}
        {unit && <small>{unit}</small>}
      </span>
      <span className="kpi-foot">
        <span
          className={
            'delta ' +
            (change === null || change === 0
              ? 'neutral'
              : change < 0
                ? 'fall'
                : 'rise')
          }
        >
          {change === null ? (
            '—'
          ) : change === 0 ? null : change < 0 ? (
            <ArrowDownRight size={12} />
          ) : (
            <ArrowUpRight size={12} />
          )}{' '}
          {change === null ? '' : Math.abs(change) + '%'}
        </span>
        <span>较上期</span>
      </span>
      <Spark values={chart} color={color} />
    </button>
  )
}

const trendKeys = ['inquiries', 'orders'] as const
type TrendKey = (typeof trendKeys)[number]
function Trends({
  data,
  days,
  start,
  end,
}: DateRange & { data: Pick<Workspace, TrendKey> }) {
  const [visible, setVisible] = useState({ inquiries: true, orders: true })
  const [hover, setHover] = useState<number | null>(null)
  const chartArea = useRef<HTMLDivElement>(null)
  const [w, setWidth] = useState(600)
  useEffect(() => {
    const chart = chartArea.current
    if (!chart) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(200, entry.contentRect.width))
    })
    observer.observe(chart)
    return () => observer.disconnect()
  }, [])
  const n = days === 7 ? 7 : 10,
    h = 168,
    l = 33,
    r = 12,
    t = 13,
    b = 25
  const colors = { inquiries: '#366af3', orders: '#1aa99f' },
    titles = { inquiries: '新增询盘', orders: '成交订单' }
  const bucketStarts = Array.from({ length: n }, (_, index) => {
    const date = new Date(start)
    date.setDate(date.getDate() + index * (days / n))
    return date.getTime()
  })
  const calendarBins = (rows: DatedRow[]) => {
    const totals = new Array<number>(n).fill(0)
    for (const row of rows) {
      const time = Date.parse(row.createdAt)
      if (time < start || time > end) continue
      const bucket = bucketStarts.findLastIndex((from) => time >= from)
      if (bucket >= 0) totals[bucket] = (totals[bucket] ?? 0) + 1
    }
    return totals
  }
  const series = {
    inquiries: calendarBins(data.inquiries),
    orders: calendarBins(data.orders),
  }
  const active = trendKeys.filter((k) => visible[k])
  const mx = Math.max(
    4,
    Math.ceil(Math.max(0, ...active.flatMap((k) => series[k])) / 4) * 4,
  )
  const x = (i: number) => l + (i * (w - l - r)) / (n - 1),
    y = (num: number) => h - b - (num * (h - b - t)) / mx,
    date = (i: number) => stamp(bucketStarts[i] ?? start)
  const id = useId().replaceAll(':', '')
  function toggle(k: TrendKey) {
    if (visible[k] && active.length === 1) return
    setVisible({ ...visible, [k]: !visible[k] })
  }
  return (
    <section className="desk-panel trends-panel">
      <div className="panel-head">
        <h2>
          <ChartNoAxesCombined size={18} />
          业务趋势
        </h2>
        <div className="chart-legend">
          {trendKeys.map((k) => (
            <button
              key={k}
              className={visible[k] ? '' : 'muted'}
              aria-pressed={visible[k]}
              onClick={() => toggle(k)}
            >
              <i style={{ background: colors[k] }} />
              {titles[k]}
            </button>
          ))}
        </div>
      </div>
      <div className="chart-sub">
        <span>
          {days === 7 ? '每日' : '每 ' + days / n + ' 天'}询盘与订单数量
        </span>
        <small>单位：笔</small>
      </div>
      <div
        className="chart-wrap"
        ref={chartArea}
        tabIndex={0}
        role="group"
        aria-label="趋势数据，使用左右方向键查看各时段"
        onFocus={() => setHover((i) => i ?? n - 1)}
        onBlur={() => setHover(null)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const direction = event.key === 'ArrowRight' ? 1 : -1
          setHover((i) =>
            Math.max(0, Math.min(n - 1, (i ?? n - 1) + direction)),
          )
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setHover(null)
        }}
      >
        <svg
          role="img"
          aria-label={'近' + days + '天新增询盘与成交订单数量趋势'}
          viewBox={'0 0 ' + w + ' ' + h}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#688bf3" stopOpacity=".22" />
              <stop offset="1" stopColor="#688bf3" stopOpacity=".015" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line
                x1={l}
                x2={w - r}
                y1={y((mx * i) / 4)}
                y2={y((mx * i) / 4)}
                stroke="#e4e9f0"
                strokeDasharray="3 4"
              />
              <text x={l - 9} y={y((mx * i) / 4) + 4} textAnchor="end">
                {(mx * i) / 4}
              </text>
            </g>
          ))}
          {active.map((k) => {
            const path = curved(series[k].map((v, i) => [x(i), y(v)]))
            return (
              <g key={k}>
                {k === 'inquiries' && (
                  <path
                    d={
                      path +
                      ' L' +
                      x(n - 1) +
                      ',' +
                      (h - b) +
                      ' L' +
                      x(0) +
                      ',' +
                      (h - b) +
                      ' Z'
                    }
                    fill={'url(#' + id + ')'}
                  />
                )}
                <path
                  d={path}
                  stroke={colors[k]}
                  strokeWidth="2.7"
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                />
              </g>
            )
          })}
          {Array.from({ length: n }, (_, i) => (
            <g key={i}>
              {(i === 0 ||
                i === n - 1 ||
                (i < n - 2 && i % (w < 430 ? 3 : 2) === 0)) && (
                <text
                  x={x(i)}
                  y={h - 4}
                  textAnchor={
                    i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'
                  }
                >
                  {date(i)}
                </text>
              )}
              <rect
                x={Math.max(0, x(i) - (w - l - r) / (n - 1) / 2)}
                width={(w - l - r) / (n - 1)}
                y={t}
                height={h - b - t}
                fill="transparent"
                onPointerEnter={() => setHover(i)}
                onPointerDown={() => setHover(i)}
              >
                <title>
                  {date(i) +
                    ' 起：询盘 ' +
                    series.inquiries[i] +
                    ' 笔，订单 ' +
                    series.orders[i] +
                    ' 笔'}
                </title>
              </rect>
            </g>
          ))}
          {hover !== null && hover < n && (
            <g pointerEvents="none">
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={t}
                y2={h - b}
                stroke="#99a9c1"
                strokeDasharray="3 3"
              />
              {active.map((k) => (
                <circle
                  key={k}
                  cx={x(hover)}
                  cy={y(series[k][hover] ?? 0)}
                  r="4"
                  fill={colors[k]}
                  stroke="white"
                  strokeWidth="2"
                />
              ))}
            </g>
          )}
        </svg>
        {hover !== null && hover < n && (
          <span className="chart-tip" aria-live="polite">
            {date(hover)} 起 · 询盘 {series.inquiries[hover]} · 订单{' '}
            {series.orders[hover]}
          </span>
        )}
      </div>
    </section>
  )
}
const ports: Port[] = [
  ['上海', ['shanghai', '上海'], 121.5, 31.2],
  ['宁波', ['ningbo', '宁波'], 121.6, 29.9],
  ['深圳', ['shenzhen', 'yantian', '深圳', '盐田'], 114.1, 22.5],
  ['鹿特丹', ['rotterdam', '鹿特丹'], 4.5, 51.9],
  ['洛杉矶', ['los angeles', '洛杉矶'], -118.2, 33.7],
  ['汉堡', ['hamburg', '汉堡'], 10, 53.5],
  ['新加坡', ['singapore', '新加坡'], 103.8, 1.3],
  ['伦敦', ['london', '伦敦'], -0.1, 51.5],
  ['纽约', ['new york', '纽约'], -74, 40.7],
  ['悉尼', ['sydney', '悉尼'], 151.2, -33.9],
  ['横滨', ['yokohama', '横滨'], 139.6, 35.5],
  ['东京', ['tokyo', '东京'], 139.7, 35.7],
  ['青岛', ['qingdao', '青岛'], 120.4, 36.1],
  ['广州', ['guangzhou', '广州'], 113.3, 23.1],
  ['温哥华', ['vancouver', '温哥华'], -123.1, 49.3],
]
const findPort = (name: string | undefined) =>
  ports.find((p) => p[1].some((v) => (name || '').toLowerCase().includes(v)))
const pos = (p: Port): Point => [
  ((p[2] + 180) * 400) / 360,
  ((83 - p[3]) * 164) / 150,
]
function WorldRoutes({
  shipments,
  navigate,
}: {
  shipments: Shipment[]
  navigate: Navigate
}) {
  const active = shipments.filter((s) => s.status !== 'delivered')
  const chosen =
    active.find((s) => findPort(s.origin) && findPort(s.destination)) ||
    active[0] ||
    shipments[0]
  const origin = findPort(chosen?.origin),
    dest = findPort(chosen?.destination)
  const routes = [
    ...new Map(active.map((s) => [s.origin + '|' + s.destination, s])).values(),
  ]
    .flatMap((shipment) => {
      const from = findPort(shipment.origin),
        to = findPort(shipment.destination)
      return from && to ? [{ id: shipment.id, from, to }] : []
    })
    .slice(0, 4)
  function route(s: { id: string; from: Port; to: Port }, i: number) {
    const p = pos(s.from),
      q = pos(s.to)
    const midX = (p[0] + q[0]) / 2,
      midY = Math.min(p[1], q[1]) - Math.min(31, Math.abs(p[0] - q[0]) * 0.19)
    const color = i === 0 ? '#5af0d2' : '#7b9de5'
    return (
      <g key={s.id}>
        <path
          d={`M${p} Q${midX},${midY} ${q}`}
          fill="none"
          stroke={color}
          strokeWidth={i === 0 ? 1.7 : 1.15}
          strokeDasharray={i === 0 ? undefined : '3 3'}
        />
        {[p, q].map(([x, y], j) => (
          <g key={j}>
            <circle
              cx={x}
              cy={y}
              r={i === 0 ? 6 : 4}
              fill={color}
              opacity=".18"
            />
            <circle cx={x} cy={y} r="2.4" fill={color} />
          </g>
        ))}
      </g>
    )
  }
  return (
    <section className="map-panel">
      <div className="map-heading">
        <h2>
          <Globe2 size={18} />
          物流追踪
        </h2>
        <button onClick={() => navigate('shipments')} aria-label="查看全部物流">
          <ArrowUpRight size={17} />
        </button>
      </div>
      <div className="map-metric">
        <b>{fmtNumber(active.length)}</b>
        <span>票跟踪中</span>
      </div>
      <svg
        className="route-map"
        viewBox="0 0 400 155"
        role="img"
        aria-label="在途货件起讫港示意图"
      >
        <image href="/world-land.svg" width="400" height="164" />
        {routes.map(route)}
      </svg>
      <button
        className="map-bottom"
        onClick={() =>
          navigate(
            'shipments',
            chosen ? { type: 'detail', id: chosen.id } : undefined,
          )
        }
      >
        <span className="map-ship">
          <Ship size={18} />
        </span>
        <span className="map-bottom-text">
          <strong>
            {chosen ? (
              <>
                {origin?.[0] || chosen.origin} <span>→</span>{' '}
                {dest?.[0] || chosen.destination}
              </>
            ) : (
              '暂无货运记录'
            )}
          </strong>
          <small>{chosen?.trackingNo || '查看物流管理'}</small>
        </span>
        {chosen && (
          <span className="map-badge">
            <i />
            {labels[chosen.status] || chosen.status}
          </span>
        )}
      </button>
    </section>
  )
}

const activityIcons = {
  inquiry: MessageSquareText,
  customer: Waypoints,
  quote: ReceiptText,
  order: ClipboardList,
  shipment: Truck,
  payment: Wallet,
  note: MessageSquareText,
}
export function Dashboard({ data, navigate, role, ...queue }: DashboardProps) {
  const [days, setDays] = useState<Period>(30)
  const [currency, setCurrency] = useState('USD')
  const currencies = [...new Set(data.payments.map((p) => p.currency))].sort()
  const displayCurrency = currencies.includes(currency)
    ? currency
    : (currencies[0] ?? 'USD')
  const now = new Date(),
    end = new Date(now).setHours(23, 59, 59, 999),
    start = rangeStart(days, end)
  const mapCustomer = new Map(data.customers.map((c) => [c.id, c]))
  const latest = [...data.orders]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 5)
  const active = [...data.activities]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 4)
  const range = { days, start, end }
  const newActions: [page: OperationalPage, label: string, icon: LucideIcon][] =
    [
      ['inquiries', '登记询盘', Inbox],
      ['customers', '新建客户', Waypoints],
      ['quotes', '新建报价', ReceiptText],
      ['shipments', '登记货件', Ship],
      ['payments', '登记收款', Wallet],
    ]
  const allowedActions = newActions.filter(([page]) => canRecord(role, page))
  const onlyAction = allowedActions.length === 1 ? allowedActions[0] : null
  return (
    <div className="dashboard dashboard-workspace">
      <header className="desk-page-heading">
        <div>
          <h1>业务总览</h1>
          <p className="dashboard-dateline">
            <time dateTime={now.toLocaleDateString('sv-SE')}>
              {new Intl.DateTimeFormat('zh-CN', {
                month: 'long',
                day: 'numeric',
                weekday: 'long',
              }).format(now)}
            </time>
            <span>{roleNames[role]}工作台</span>
          </p>
        </div>
        <div className="heading-buttons">
          {onlyAction ? (
            <Button
              type="primary"
              icon={<Plus size={16} />}
              onClick={() => navigate(onlyAction[0], { type: 'create' })}
            >
              {onlyAction[1]}
            </Button>
          ) : (
            <Dropdown
              trigger={['click']}
              menu={{
                items: allowedActions.map(([key, label, Icon]) => ({
                  key,
                  label,
                  icon: <Icon size={15} />,
                })),
                onClick: ({ key }) => {
                  const action = newActions.find(([page]) => page === key)
                  if (action) navigate(action[0], { type: 'create' })
                },
              }}
            >
              <Button
                type="primary"
                icon={<Plus size={16} />}
                className="new-action"
              >
                新建业务
                <ChevronDown size={13} />
              </Button>
            </Dropdown>
          )}
        </div>
      </header>
      <div className="dashboard-first">
        <DashboardQueue {...queue} navigate={navigate} role={role} />
        <section
          className="desk-panel dashboard-metrics"
          aria-labelledby="dashboard-metrics-title"
        >
          <div className="dashboard-metric-head">
            <h2 id="dashboard-metrics-title">
              <ChartNoAxesCombined size={18} /> 经营概览
            </h2>
            <Select<Period>
              className="period-select"
              aria-label="统计时间范围"
              value={days}
              onChange={setDays}
              prefix={<CalendarDays size={14} />}
              options={periods.map((d) => ({
                value: d,
                label: '近 ' + d + ' 天',
              }))}
            />
          </div>
          <div className="kpi-grid">
            <Kpi
              {...range}
              label="新增询盘"
              icon={Inbox}
              color="#3469ed"
              tint="#eaf0ff"
              rows={data.inquiries}
              onClick={() => navigate('inquiries')}
            />
            <Kpi
              {...range}
              label="成交订单"
              icon={ClipboardList}
              color="#7357d9"
              tint="#f0ebfc"
              rows={data.orders}
              onClick={() => navigate('orders')}
            />
            <Kpi
              {...range}
              label="登记货件"
              icon={Ship}
              color="#168f94"
              tint="#e1f4f1"
              rows={data.shipments}
              onClick={() => navigate('shipments')}
            />
            {canRecord(role, 'payments') ? (
              <div className="metric-currency">
                {currencies.length > 1 && (
                  <select
                    aria-label="收款统计币种"
                    value={displayCurrency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    {currencies.map((code) => (
                      <option key={code}>{code}</option>
                    ))}
                  </select>
                )}
                <Kpi
                  {...range}
                  label="已收款额"
                  icon={CircleDollarSign}
                  color="#d18928"
                  tint="#fff1dc"
                  rows={data.payments.filter(
                    (p) => p.currency === displayCurrency,
                  )}
                  value={(p) => p.amount}
                  unit={displayCurrency}
                  onClick={() => navigate('payments')}
                />
              </div>
            ) : (
              <Kpi
                {...range}
                label="新增客户"
                icon={Waypoints}
                color="#d18928"
                tint="#fff1dc"
                rows={data.customers}
                onClick={() => navigate('customers')}
              />
            )}
          </div>
        </section>
      </div>
      <div className="overview-middle">
        <Trends data={data} days={days} start={start} end={end} />
        <WorldRoutes shipments={data.shipments} navigate={navigate} />
      </div>
      <div
        className={'overview-bottom' + (role === 'admin' ? '' : ' orders-only')}
      >
        <section className="desk-panel orders-panel">
          <div className="panel-head">
            <h2>
              <ClipboardList size={18} />
              近期订单
            </h2>
            <button className="link-action" onClick={() => navigate('orders')}>
              查看全部 <ArrowRight size={13} />
            </button>
          </div>
          <div className="overview-scroll">
            <table className="recent-orders">
              <thead>
                <tr>
                  <th>订单编号 / 客户</th>
                  <th>订单金额</th>
                  <th>状态</th>
                  <th>订单日期</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <button
                        className="order-open"
                        onClick={() =>
                          navigate('orders', { type: 'detail', id: o.id })
                        }
                      >
                        <span className="order-id">{o.code || o.id}</span>
                        <span>
                          {mapCustomer.get(o.customerId)?.company || '—'}
                        </span>
                      </button>
                    </td>
                    <td className="money-cell">
                      {o.currency === 'USD' ? '$' : o.currency + ' '}
                      {fmtNumber(o.total)}
                    </td>
                    <td>
                      <Status value={o.status} />
                    </td>
                    <td className="date-cell">{stamp(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!latest.length && (
              <p className="desk-empty">确认报价并接单后，订单会出现在这里。</p>
            )}
          </div>
        </section>
        {role === 'admin' && (
          <section className="desk-panel activities-panel">
            <div className="panel-head">
              <h2>
                <Activity size={18} />
                业务动态
              </h2>
              <span className="activity-label">最近更新</span>
            </div>
            <div className="activity-list">
              {active.map((a) => {
                const [kind, Icon] =
                  Object.entries(activityIcons).find(([key]) =>
                    a.kind.includes(key),
                  ) ?? (['note', MessageSquareText] as const)
                return (
                  <div key={a.id} className="activity-item">
                    <span className={'activity-pin pin-' + kind}>
                      <Icon size={14} />
                    </span>
                    <div>
                      <strong>{a.title}</strong>
                      <p>{a.detail}</p>
                      <time>
                        {new Intl.DateTimeFormat('zh-CN', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        }).format(new Date(a.createdAt))}
                      </time>
                    </div>
                  </div>
                )
              })}
              {!active.length && (
                <p className="desk-empty">业务操作完成后会显示在这里。</p>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
