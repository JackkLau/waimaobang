import {
  BookOpen,
  Boxes,
  ClipboardList,
  Factory,
  FileSignature,
  FileText,
  Globe2,
  Inbox,
  Landmark,
  LayoutDashboard,
  LibraryBig,
  Network,
  Ship,
  Telescope,
  Truck,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Page } from './types'
import type { Role } from './teamApi'

type NavItem = [page: Page, name: string, icon: LucideIcon]
export const groups: { name: string; items: NavItem[] }[] = [
  { name: '工作空间', items: [['dashboard', '业务总览', LayoutDashboard]] },
  {
    name: '销售与商品',
    items: [
      ['acquisition', '获客工作台', Telescope],
      ['inquiries', '询盘管理', Inbox],
      ['customers', '客户跟进', Users],
      ['products', '商品管理', Boxes],
      ['quotes', '报价管理', FileText],
      ['sales', '销售与商品协作', Network],
    ],
  },
  {
    name: '订单与交付',
    items: [
      ['orders', '订单管理', ClipboardList],
      ['contracts', '多商品合同', FileSignature],
      ['fulfillment', '履约与单证', Factory],
      ['shipments', '物流追踪', Ship],
      ['transport', '运输执行', Truck],
    ],
  },
  {
    name: '财务结算',
    items: [
      ['payments', '收款管理', Wallet],
      ['finance', '应收与核销', Landmark],
    ],
  },
  {
    name: '业务资源',
    items: [
      ['guides', '流程指南与模板', BookOpen],
      ['library', '外贸知识库', LibraryBig],
      ['team', '团队与权限', UsersRound],
      ['catalog', '买家商品目录', Globe2],
    ],
  },
]
export const pages = groups.flatMap((g) => g.items)
export const pathFor = (page: Page) => (page === 'dashboard' ? '/' : '/' + page)
export function accessible(page: Page, role: Role) {
  if (role === 'admin') return true
  if (page === 'team') return false
  if (page === 'sales' || page === 'acquisition')
    return role === 'sales_lead' || role === 'sales'
  if (page === 'fulfillment') return role === 'operations' || role === 'finance'
  if (page === 'transport') return role === 'operations'
  if (page === 'finance' || page === 'payments') return role === 'finance'
  return true
}
