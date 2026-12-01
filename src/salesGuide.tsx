import { Button, Drawer } from 'antd'
import { Download, LibraryBig } from 'lucide-react'
import { salesCsv, salesModules, type SalesKind, labels } from './salesModel'
import type { Navigate } from './types'

export type SalesTab = SalesKind | 'import' | 'merge' | 'archives'
type Guidance = {
  role: string
  required: string
  steps: [string, string, string]
  done: string
  article: string
}
const guides: Record<SalesTab, Guidance> = {
  routing: {
    role: '销售主管',
    required: '启用的业务员账户、涵盖的国家或商品分类、承诺的首响时限。',
    steps: [
      '在团队管理确认业务员已启用，选定规则负责人。',
      '填写目标国家、分类和首响小时数，留空的条件匹配全部。',
      '启用规则，检查下一笔条件相符的询盘是否生成负责人及截止时间。',
    ],
    done: '新询盘有明确负责人和时限。已有客户沿用原业务员。',
    article: '询盘',
  },
  assignment: {
    role: '销售主管、业务员',
    required: '买家询盘编号、市场、商品分类及实际首响记录。',
    steps: [
      '选择待跟进的询盘，核对来源和采购意向。',
      '主管指定负责人；业务员领取，需退回时写明原因。',
      '实际回复后登记时间并选择已首响，检查逾期标记。',
    ],
    done: '能沿版本记录追溯每次交接和实际首响时间。',
    article: '询盘',
  },
  import: {
    role: '销售、展会团队',
    required: '获授权的展会或渠道 CSV，含公司、联系人、邮箱、国家和线索来源。',
    steps: [
      '下载示例，按实际采集内容整理 CSV。',
      '选择文件、映射字段，查看逐行重复、拒联和格式检查。',
      '导入合格行，下载失败行并修订，在下次导入时重试。',
    ],
    done: '合格线索形成档案，所有失败行均可找回。',
    article: '获客',
  },
  merge: {
    role: '销售主管',
    required: '候选公司的登记号、企业域名、邮箱及可核实的主体一致依据。',
    steps: [
      '查看查重提示，也可从列表手工选择两个档案。',
      '核定保留主档与归并对象，确认联系人与交易归属。',
      '写下依据后确认合并，在主档检查交易、跟进和被合并邮箱。',
    ],
    done: '统一客户档案能追溯原主体与合并理由，拒联记录仍有效。',
    article: '客户',
  },
  contact: {
    role: '销售、客户经理',
    required: '企业主体、联系人名片或询盘、联系渠道与使用依据。',
    steps: [
      '在现有公司下添加联系人，记录角色、时区、邮箱和来源。',
      '核实适用市场、联系渠道及允许使用该渠道的依据。',
      '收件人拒联时记录日期并保存，审阅历史版本。',
    ],
    done: '每位联系人有独立来源、渠道和当前拒联状态。',
    article: '客户',
  },
  verification: {
    role: '业务员、合规复核人',
    required: '买方注册地、法定名称、注册号、采购单签约主体和官方登记依据。',
    steps: [
      '按注册地查官方企业登记，记录核验时间、现行状态和依据。',
      '把登记名称、注册号与采购单抬头逐一比对。',
      '填写差异、处理结论与复核人，保留原查询记录。',
    ],
    done: '每个实体差异均有结论，疑点能找到负责复核的人。',
    article: '客户',
  },
  outreach: {
    role: '销售',
    required: '目标企业、联系人、可联系依据、实际开发信及买方回复。',
    steps: [
      '核对联系偏好与拒联状态，按需求改写双语模板。',
      '通过企业邮箱联系，回录发出的正文、渠道和下次行动。',
      '保存买家回复后选择意向商品和数量，将回复转为询盘。',
    ],
    done: '外联有依据，回复能接续到正式询盘。',
    article: '获客',
  },
  followup: {
    role: '业务员、销售主管',
    required: '客户档案、沟通摘要、已承诺事项、会议纪要或邮件附件。',
    steps: [
      '选中对应客户，登记沟通渠道和双方承诺。',
      '确定负责人和下次跟进日期，上传相关附件。',
      '检查逾期待办，行动完成后保存结果并标记完成。',
    ],
    done: '负责人、下一行动日期及完成状态可查。',
    article: '客户',
  },
  opportunity: {
    role: '业务员、销售主管',
    required: '客户、意向 SKU、预估金额和预计成交窗口。',
    steps: [
      '选择客户和商品，从实际所在的销售阶段开始记录。',
      '记录预估金额币种、负责人、预计成交日和下一步行动。',
      '按进展更新阶段；丢单写明原因，按阶段核查漏斗。',
    ],
    done: '每个在跟商机有下一步动作，已结束商机有结果。',
    article: '商机',
  },
  spec: {
    role: '商品专员、业务员',
    required: '供应商规格、款号、SKU、材质型号、中英文资料及版本。',
    steps: [
      '选定单一 SKU，核对款式、型号及可承诺的规格。',
      '登记规格版本，上传中英文规格书。',
      '选择可公开的参数；在买家详情页复核公开版本。',
    ],
    done: '业务和制单引用同一 SKU，公开规格可与内部附件区分。',
    article: '商品',
  },
  packing: {
    role: '商品专员、仓库、跟单',
    required: '每箱装量、装好后的箱规、毛净重和包装版本。',
    steps: [
      '核对单位；长宽高填厘米，整箱毛净重填千克。',
      '输入本次销售数量试算箱数、方数和毛净重。',
      '保存版本并导出装箱参数，实际出货时对照仓库记录复核。',
    ],
    done: '给定出货数量能还原箱数、总方数与重量估算。',
    article: '装箱',
  },
  supply: {
    role: '采购、业务员',
    required: '供应商有效报价、阶梯起订量、币种、含税成本和交期。',
    steps: [
      '按 SKU、供应商和数量档分别建记录。',
      '填入含税成本、起订量、生效及截止日期、交期。',
      '询价或试算时按需求数量与日期选用有效价格。',
    ],
    done: '同一 SKU 的供应商和数量档可比较，能追溯成本版本。',
    article: '采购',
  },
  rfq: {
    role: '销售、采购',
    required: '买家原询盘、澄清后的规格、需求数量及最迟交期。',
    steps: [
      '选择原询盘和本行商品，不同规格或供应商分别建立询价行。',
      '联系工厂取得单价、数量阶梯、包装及有效期限。',
      '记录回复和待澄清项，或选用已有供货条件。',
    ],
    done: '每一询价行均有规格、需求量、交期和工厂回复。',
    article: '询价',
  },
  sample: {
    role: '销售、跟单',
    required: '样品版本、买方确认人、费用承担方与实际物流信息。',
    steps: [
      '登记版本、费用与付款方，安排寄样。',
      '发出后记录运单号和买家反馈；修改后另行记录复样版本。',
      '买家签样后登记确认人、确认日，并复核最终版本。',
    ],
    done: '寄送、反馈、复样和签样历史可以追溯。',
    article: '寄样',
  },
  cost: {
    role: '销售、采购、财务',
    required: '供应商单位成本、汇率及日期、数量、贸易术语和卖方承担的费用。',
    steps: [
      '选定成本币、报价币及汇率方向，核对成本适用日期和数量。',
      '录入整单包装、运费及其他卖方费用，填写报价地点。',
      '调整报价单价，核对预计成本和毛利，保留依据后保存。',
    ],
    done: '成本与费用在同币种汇总，毛利可按已保存输入复算。',
    article: '报价',
  },
  quoteVersion: {
    role: '销售、审批主管',
    required: '已建基础报价、分档单价、成本依据、交货地点和付款条件。',
    steps: [
      '选基础报价，填写版本、阶梯与拟成交价，核对数量适用的档位。',
      '低毛利或特殊账期先送审；审批后存下意见，再锁定发出版本。',
      '下载中英报价或形式发票，跟进有效期并保存客户接受凭据。',
    ],
    done: '发出版本锁定，单价、条款、规格与审批留痕一致。',
    article: '报价',
  },
  confirmation: {
    role: '销售、跟单',
    required: '已发报价版本、客户采购单或确认邮件、买方确认人和日期。',
    steps: [
      '关联基础报价及有效的已发版本，核对金额和付款条件。',
      '记录客户确认、差异及处理结果，上传购买单据或合同。',
      '下载形式发票，从报价管理转单，核对冻结的成交资料。',
    ],
    done: '买方确认对应唯一已发版本，跟单可据此建单。',
    article: '订单',
  },
  archives: {
    role: '跟单、销售主管',
    required: '已由确认报价生成的销售订单及相应成交凭据。',
    steps: [
      '通过订单号选择成交时保存的快照。',
      '核对数量、金额、报价版本、规格、客户确认及附件引用。',
      '历史迁移订单查看来源说明，将需补充的原始证据交给跟单员。',
    ],
    done: '可区分原始成交数据与历史推断项，冻结资料可供后续单证核对。',
    article: '订单',
  },
}
const special: Record<
  'import' | 'merge' | 'archives',
  { title: string; headers: string[] }
> = {
  import: {
    title: '渠道线索导入',
    headers: [
      '公司 / Company',
      '联系人 / Contact',
      '邮箱 / Email',
      '国家 / Country',
      '来源 / Source',
      '活动 / Campaign',
      '采集时间 / Collected at',
    ],
  },
  merge: {
    title: '客户查重与合并',
    headers: [
      '保留客户编号 / Primary customer ID',
      '待合并编号 / Alias customer ID',
      '匹配依据 / Identity evidence',
      '复核人 / Reviewer',
      '确认日期 / Confirmed date',
    ],
  },
  archives: {
    title: '冻结订单快照',
    headers: [
      '订单号 / Order',
      '报价版本 / Quote revision',
      '客户采购单 / Buyer PO',
      '数量 / Quantity',
      '金额 / Total',
      '付款条件 / Terms',
      '交期 / Delivery',
      '核对人 / Reviewer',
    ],
  },
}
export function SalesGuide({
  stage,
  close,
  navigate,
}: {
  stage: SalesTab | null
  close: () => void
  navigate: Navigate
}) {
  const info = stage ? guides[stage] : null
  const mod =
    stage && stage in salesModules
      ? salesModules[stage as SalesKind]
      : undefined
  const extra =
    stage && stage in special
      ? special[stage as keyof typeof special]
      : undefined
  const title = mod?.title || extra?.title || ''
  const cols = mod
    ? [
        ...mod.links.map((k) => labels[k] + ' / ' + k),
        ...mod.fields.map(
          (f) => f.label + ' / ' + f.key.replace(/([A-Z])/g, ' $1'),
        ),
      ]
    : extra?.headers || []
  return (
    <Drawer
      open={Boolean(stage)}
      title={title + ' · 办理指南'}
      onClose={close}
      width="min(100%, 520px)"
    >
      {info && (
        <div className="sales-guide">
          <p>
            <strong>负责人</strong>　{info.role}
          </p>
          <h3>前置资料</h3>
          <p>{info.required}</p>
          <h3>办理步骤</h3>
          <ol>
            {info.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h3>完成标准</h3>
          <p>{info.done}</p>
          <div className="sales-actions">
            <Button
              icon={<Download size={15} />}
              onClick={() => salesCsv(title + '空白模板', [cols])}
            >
              下载空白模板
            </Button>
            <Button
              icon={<LibraryBig size={15} />}
              onClick={() => {
                close()
                navigate('library', { type: 'detail', query: info.article })
              }}
            >
              查看团队文章
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  )
}
