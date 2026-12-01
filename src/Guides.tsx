import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { GuideStage } from './types'
import { Button, Drawer, Empty, Input } from 'antd'
import {
  ArrowRight,
  BookOpen,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  ListChecks,
  MessagesSquare,
  PackageSearch,
  Search,
  Ship,
  Users,
  Wallet,
} from 'lucide-react'
import './guides.css'

type Section = '售前与报价' | '履约与结算'
interface FlowGuide {
  stage: GuideStage
  section: Section
  icon: LucideIcon
  label: string
  title: string
  summary: string
  steps: [title: string, instructions: string][]
  output: string
  template: string
  columns: string[]
  example: (string | number)[]
}

const guides: FlowGuide[] = [
  {
    stage: 'catalog',
    section: '售前与报价',
    icon: Boxes,
    label: '商品目录',
    title: '整理商品资料与采购规格',
    summary: '统一 SKU、英文规格、参考单价和起订量，让买家能按同一口径询价。',
    steps: [
      [
        '核对身份与规格',
        '给每个规格分配唯一 SKU。对照工厂资料填写材质、尺寸、容量和包装单位，再交叉检查中英文名称。',
      ],
      [
        '确认商务信息',
        '向供应商确认最小起订量、参考币种、单位和价格有效期，记录可定制的项目。',
      ],
      [
        '检查买家视图',
        '在英文目录打开商品，核对图片、规格、价格单位和询盘入口，把修改内容交给目录维护人。',
      ],
    ],
    output: '一条可供买家询价的双语商品资料。',
    template: '商品资料表',
    columns: [
      '商品编码 / SKU',
      '中文品名 / Chinese name',
      '英文品名 / Product name',
      '材质 / Material',
      '规格 / Specification',
      '起订量 / MOQ',
      '单位 / Unit',
      '参考单价 / Reference price',
      '币种 / Currency',
      '定制要求 / Customization',
    ],
    example: [
      'DW-001',
      '双层不锈钢随行杯',
      'Double-Wall Stainless Steel Tumbler',
      'Stainless steel',
      '500 ml',
      300,
      'piece',
      6.8,
      'USD',
      'Laser engraving',
    ],
  },
  {
    stage: 'customers',
    section: '售前与报价',
    icon: Users,
    label: '客户管理',
    title: '建立客户档案与跟进记录',
    summary:
      '确认采购主体、联系渠道和关键需求，把下一次跟进时间交到具体负责人手里。',
    steps: [
      [
        '确认客户主体',
        '从询盘、展会名片或正式往来邮件取得公司全称、国家、联系人和商务邮箱；用邮箱及公司名称检索已有记录。',
      ],
      [
        '建档并登记来源',
        '录入客户的公司与联系方式，把线索来源、采购岗位、意向产品和可使用的联系渠道记入跟进记录。',
      ],
      [
        '安排下一次行动',
        '每次沟通后写下买家反馈、待回复的问题和下次联系日，让同事能接续跟进。',
      ],
    ],
    output: '一个可追溯来源、有下一步动作的客户档案。',
    template: '客户跟进表',
    columns: [
      '客户公司 / Company',
      '国家地区 / Country or region',
      '联系人 / Contact',
      '邮箱 / Email',
      '线索来源 / Source',
      '需求 / Requirement',
      '下次行动 / Next action',
      '跟进日期 / Follow-up date',
      '负责人 / Owner',
    ],
    example: [
      'Example Trading',
      'Canada',
      'Alex Lee',
      'alex@example.com',
      'Trade show',
      'Printed canvas bags',
      'Confirm artwork',
      'YYYY-MM-DD',
      'Sales owner',
    ],
  },
  {
    stage: 'inquiries',
    section: '售前与报价',
    icon: MessagesSquare,
    label: '询盘管理',
    title: '澄清询盘并准备报价',
    summary: '把零散的采购要求整理成清晰的规格、数量、交货地和时间。',
    steps: [
      [
        '阅读原始需求',
        '核对询盘来源、公司、SKU、数量及留言。若只收到照片或通用品名，向买家索取尺寸、材质或样品。',
      ],
      [
        '补齐报价条件',
        '询问目的港或指定交货地、包装、印刷、期望出运日和贸易术语，标记仍待买家确认的内容。',
      ],
      [
        '交接给报价人',
        '将澄清后的规格发给供应商核价，汇总买家邮件和询盘编号；条件齐备后从本询盘创建报价。',
      ],
    ],
    output: '一组双方确认、可用于核价的询盘条件。',
    template: '询盘澄清单',
    columns: [
      '询盘编号 / Inquiry',
      '客户 / Buyer',
      '商品编码 / SKU',
      '材质规格 / Specification',
      '数量 / Quantity',
      '目的地 / Destination',
      '包装要求 / Packaging',
      '期望出运日 / Target ship date',
      '待确认 / Open questions',
    ],
    example: [
      'INQ-EXAMPLE',
      'Example Trading',
      'BG-002',
      '12 oz cotton canvas',
      1000,
      'Rotterdam',
      'Individual kraft bag',
      'YYYY-MM-DD',
      'Confirm print colors',
    ],
  },
  {
    stage: 'quotes',
    section: '售前与报价',
    icon: FileText,
    label: '报价管理',
    title: '核算成本并发出正式报价',
    summary: '明确数量、币种、单位和贸易术语，记录客户接受的报价版本。',
    steps: [
      [
        '准备成本依据',
        '汇总采购、包装和按报价条件由卖方承担的运杂费，核对币种、换算汇率及报价有效期。',
      ],
      [
        '核对报价条款',
        '从询盘建立报价，复核数量与单价，填写贸易术语、指定地点、交期、付款安排和有效期。',
      ],
      [
        '记录买家确认',
        '发送给买家后保留发出版本。若规格或价格有调整，记录版本和修改内容，按买家书面接受的版本转单。',
      ],
    ],
    output: '可追溯到询盘及买家确认的报价。',
    template: '双语报价单',
    columns: [
      '报价编号 / Quote ID',
      '版本 / Revision',
      '买方 / Buyer',
      '商品编码 / SKU',
      '数量 / Quantity',
      '币种 / Currency',
      '单价 / Unit price',
      '贸易术语与地点 / Term and named place',
      '付款条件 / Payment terms',
      '有效至 / Valid until',
    ],
    example: [
      'Q-EXAMPLE',
      'V1',
      'Example Trading',
      'DW-001',
      1000,
      'USD',
      6.8,
      'FOB Shanghai',
      '30% deposit; 70% balance',
      'YYYY-MM-DD',
    ],
  },
  {
    stage: 'orders',
    section: '履约与结算',
    icon: ClipboardList,
    label: '订单管理',
    title: '将买家确认转为销售订单',
    summary: '对照买家采购单锁定成交版本，明确交期、付款节点和履约责任人。',
    steps: [
      [
        '复核成交文件',
        '将买家采购单或书面确认与报价逐项比对，核对公司、SKU、数量、币种、单价和贸易条件。',
      ],
      [
        '生成并检查订单',
        '在已确认报价上执行转单，打开关联销售订单，核对金额并记录客户采购单号与内部单号。',
      ],
      [
        '交接履约事项',
        '向跟单员交付包装要求、交期、发货地和待收款节点。分批发货时标明每批数量和日期。',
      ],
    ],
    output: '关联已接受报价、可交给跟单员履约的销售订单。',
    template: '订单交接表',
    columns: [
      '销售订单 / Sales order',
      '买方采购单 / Buyer PO',
      '报价版本 / Accepted quote',
      '商品编码 / SKU',
      '订购数量 / Quantity',
      '币种 / Currency',
      '成交单价 / Unit price',
      '交货条件 / Delivery terms',
      '预计出运 / Target ship date',
      '跟单员 / Coordinator',
    ],
    example: [
      'SO-EXAMPLE',
      'PO-EXAMPLE',
      'Q-EXAMPLE V1',
      'DW-001',
      1000,
      'USD',
      6.8,
      'FOB Shanghai',
      'YYYY-MM-DD',
      'Order owner',
    ],
  },
  {
    stage: 'shipments',
    section: '履约与结算',
    icon: Ship,
    label: '物流追踪',
    title: '登记运单并跟踪运输节点',
    summary:
      '用承运人或货代回执登记每次状态、地点和事件时间，跟进延误和签收异常。',
    steps: [
      [
        '关联订单与运单',
        '核对对应销售订单、发货批次、运输方式、承运人、正式运单号和起讫地点。',
      ],
      [
        '登记节点并核对时间',
        '按订舱、揽收、运输、清关及签收登记实际发生的事件，保留来源、地点和当地时区。',
      ],
      [
        '处理异常与签收',
        '遇到延误或破损时记录原因、责任人和下一次查询时间；收到签收凭证后核对件数并归档。',
      ],
    ],
    output: '一条带有实际运输节点和签收依据的运单。',
    template: '物流节点跟踪表',
    columns: [
      '订单编号 / Order ID',
      '运单编号 / Tracking number',
      '承运人 / Carrier',
      '起运地 / Origin',
      '目的地 / Destination',
      '事件 / Event',
      '当地日期时间 / Local date and time',
      '时区 / Time zone',
      '地点 / Location',
      '凭证 / Evidence',
      '下一步 / Next action',
    ],
    example: [
      'SO-EXAMPLE',
      'TRK-EXAMPLE',
      'Example Freight',
      'Shanghai',
      'Hamburg',
      'Picked up',
      'YYYY-MM-DD HH:MM',
      'UTC+08:00',
      'Shanghai warehouse',
      'Pickup receipt',
      'Confirm departure',
    ],
  },
  {
    stage: 'payments',
    section: '履约与结算',
    icon: Wallet,
    label: '收款管理',
    title: '逐笔核对到账并核销应收',
    summary: '按银行实际入账核对金额、币种及流水号，记录分次收款和订单余额。',
    steps: [
      [
        '核对到账凭证',
        '以银行入账通知或支付机构结算单为依据，核对付款人、实际到账日、币种、金额和流水号。',
      ],
      [
        '关联订单和本次实收',
        '在收款管理选择对应订单，仅登记本次实收；遇到手续费、短款或币种不一致时，先交财务确认。',
      ],
      [
        '复核剩余应收',
        '比较订单应收总额与累计已收金额，记录未结余额及下次催收日。将流水凭证与订单归档。',
      ],
    ],
    output: '可核对银行凭证的收款流水及订单余额。',
    template: '收款核对表',
    columns: [
      '订单编号 / Order ID',
      '买方 / Buyer',
      '订单总额 / Order total',
      '币种 / Currency',
      '累计已收（本次前） / Prior receipts',
      '本次到账 / Current receipt',
      '未收余额 / Remaining balance',
      '银行流水号 / Bank reference',
      '到账日期 / Value date',
      '复核人 / Reviewer',
    ],
    example: [
      'SO-EXAMPLE',
      'Example Trading',
      6800,
      'USD',
      0,
      2040,
      4760,
      'BANK-EXAMPLE',
      'YYYY-MM-DD',
      'Finance owner',
    ],
  },
]
const sections: ('全部' | Section)[] = ['全部', '售前与报价', '履约与结算']
const escapeCell = (value: string | number) =>
  '"' + String(value).replaceAll('"', '""') + '"'
function downloadTemplate(guide: FlowGuide) {
  const rows = [guide.columns, guide.example]
  const csv =
    '\ufeff' +
    rows.map((row) => row.map(escapeCell).join(',')).join('\r\n') +
    '\r\n'
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = guide.template + '-中英双语.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function GuideDrawer({
  stage,
  onClose,
  openLibrary,
}: {
  stage: GuideStage | null
  openLibrary: () => void
  onClose: () => void
}) {
  const guide = guides.find((item) => item.stage === stage)
  return (
    <Drawer
      open={Boolean(guide)}
      onClose={onClose}
      title="流程指南"
      width="min(100%, 525px)"
      rootClassName="wg-drawer"
    >
      {guide && (
        <>
          <div className="wg-drawer-intro">
            <div className="wg-icon">
              <guide.icon size={23} />
            </div>
            <span>{guide.label}</span>
          </div>
          <h2>{guide.title}</h2>
          <p>
            负责人 ·{' '}
            {stage === 'payments'
              ? '财务'
              : stage === 'shipments'
                ? '物流跟单'
                : stage === 'orders'
                  ? '订单跟单'
                  : stage === 'catalog'
                    ? '商品专员'
                    : '销售业务员'}
          </p>
          <p>
            前置资料 ·{' '}
            {
              {
                catalog: '已确认的工厂规格与供货条件',
                customers: '买方公司及有效联系渠道',
                inquiries: '已收询盘和买方采购需求',
                quotes: '已核实的采购规格及成本',
                orders: '买方确认报价及采购单',
                shipments: '订单、实装明细及订舱凭据',
                payments: '订单付款约定与银行凭据',
              }[guide.stage]
            }
          </p>
          <p className="wg-summary">{guide.summary}</p>
          <h3>
            <ListChecks size={18} />
            操作步骤
          </h3>
          <ol className="wg-steps">
            {guide.steps.map(([title, body], i) => (
              <li key={title}>
                <span>{i + 1}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="wg-output">
            <CheckCircle2 size={18} />
            <div>
              <strong>本环节交付</strong>
              <p>{guide.output}</p>
            </div>
          </div>
          <h3>
            <FileSpreadsheet size={18} />
            双语模板
          </h3>
          <Button type="link" onClick={openLibrary}>
            查阅本环节知识文章与订单清单 ↗
          </Button>
          <details>
            <summary>查看填写示例</summary>
            <dl>
              {guide.columns.map((label, i) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{guide.example[i]}</dd>
                </div>
              ))}
            </dl>
          </details>
          <div className="wg-attachment">
            <div>
              <strong>{guide.template}</strong>
              <p>CSV · 含中英文字段和一行可替换示例</p>
            </div>
            <Button
              aria-label={'下载' + guide.template}
              icon={<Download size={16} />}
              onClick={() => downloadTemplate(guide)}
            >
              下载
            </Button>
          </div>
        </>
      )}
    </Drawer>
  )
}
export default function Guides({
  openGuide,
  openLibrary,
}: {
  openLibrary: () => void
  openGuide: (stage: GuideStage) => void
}) {
  const [search, setSearch] = useState('')
  const [section, setSection] = useState<'全部' | Section>('全部')
  const term = search.trim().toLowerCase()
  const visible = guides.filter(
    (guide) =>
      (section === '全部' || section === guide.section) &&
      [
        guide.title,
        guide.summary,
        guide.template,
        guide.label,
        guide.section,
        ...guide.steps.flat(),
        ...guide.columns,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term),
  )
  return (
    <div className="wg-page">
      <div className="wg-heading">
        <div>
          <h1>流程指南与模板</h1>
          <p>按业务环节查看操作步骤，下载团队可直接填写的双语模板。</p>
        </div>
      </div>
      <Button onClick={openLibrary} icon={<BookOpen size={15} />}>
        打开外贸知识库
      </Button>
      <section className="wg-panel">
        <div className="wg-toolbar">
          <div className="wg-panel-label">
            <BookOpen size={20} />
            <h2>业务流程指南</h2>
          </div>
          <Input
            prefix={<Search size={16} />}
            className="wg-search"
            placeholder="搜索环节、步骤或模板"
            aria-label="搜索流程指南"
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="wg-filters" role="group" aria-label="业务阶段">
          {sections.map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={item === section}
              onClick={() => setSection(item)}
            >
              {item}
            </button>
          ))}
        </div>
        {visible.length > 0 ? (
          <div className="wg-list">
            {visible.map((guide) => (
              <button
                type="button"
                key={guide.stage}
                className="wg-row"
                onClick={() => openGuide(guide.stage)}
              >
                <div className="wg-icon">
                  <guide.icon size={21} />
                </div>
                <div className="wg-text">
                  <small>{guide.label}</small>
                  <strong>{guide.title}</strong>
                  <p>{guide.summary}</p>
                </div>
                <span className="wg-template-label">
                  <FileCheck2 size={15} />
                  {guide.template}
                </span>
                <ArrowRight aria-hidden="true" size={16} className="wg-arrow" />
              </button>
            ))}
          </div>
        ) : (
          <div className="wg-empty">
            <Empty
              image={<PackageSearch size={35} />}
              imageStyle={{ height: 40 }}
              description="没有匹配的指南"
            />
            <Button
              onClick={() => {
                setSearch('')
                setSection('全部')
              }}
            >
              清除筛选
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
