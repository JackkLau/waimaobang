import { useEffect, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { UsersRound } from 'lucide-react'
import { roleNames, teamRequest, type Role } from './teamApi'
import type { Workspace } from './types'
type Member = {
  id: string
  login: string
  name: string
  role: Role
  active: boolean
}
type Team = {
  members: Member[]
  owners: { customerId: string; memberId: string }[]
  audits: {
    actor: string
    target: string
    method: string
    path: string
    status: number
    at: string
  }[]
}
export default function TeamDesk({ data }: { data: Workspace }) {
  const [team, setTeam] = useState<Team>()
  const [failure, setFailure] = useState('')
  const [mode, setMode] = useState('')
  const [credential, setCredential] = useState('')
  const [busy, setBusy] = useState(false)
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const load = async () => {
    try {
      setTeam(await teamRequest<Team>('/api/team'))
      setFailure('')
    } catch (e) {
      setFailure((e as Error).message)
    }
  }
  useEffect(() => {
    void load()
  }, [])
  const save = async (action: string, values: Record<string, unknown>) => {
    setBusy(true)
    try {
      if (action === 'assign') await teamRequest('/api/team/assign', values)
      else {
        const r = await teamRequest<{ credential: string }>(
          '/api/team/member',
          { action, ...values },
        )
        setCredential(r.credential)
      }
      setMode('')
      await load()
      message.success('已保存')
    } catch (e) {
      message.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const open = (s: string) => {
    form.resetFields()
    setMode(s)
  }
  return (
    <div className="wg-page">
      <div className="wg-heading">
        <div>
          <h1>团队与权限</h1>
          <p>管理成员、分配客户，查询业务操作和附件访问记录。</p>
        </div>
      </div>
      {failure && (
        <Alert
          type="error"
          message={failure}
          action={<Button onClick={load}>重试</Button>}
        />
      )}
      <section className="resource-panel">
        <Tabs
          items={[
            {
              key: 'members',
              label: '团队成员',
              children: (
                <>
                  <Button
                    type="primary"
                    icon={<UsersRound size={16} />}
                    onClick={() => open('create')}
                  >
                    添加成员
                  </Button>
                  <Table<Member>
                    rowKey="id"
                    scroll={{ x: 660 }}
                    dataSource={team?.members}
                    columns={[
                      { title: '姓名', dataIndex: 'name' },
                      { title: '登录名', dataIndex: 'login' },
                      {
                        title: '岗位',
                        dataIndex: 'role',
                        render: (r: Role) => roleNames[r],
                      },
                      {
                        title: '状态',
                        dataIndex: 'active',
                        render: (v: boolean) => (
                          <Tag color={v ? 'green' : 'default'}>
                            {v ? '启用' : '停用'}
                          </Tag>
                        ),
                      },
                      {
                        title: '账户操作',
                        render: (_, m) => (
                          <Space>
                            <Popconfirm
                              title="轮换密钥并退出旧会话？"
                              onConfirm={() => save('rotate', { id: m.id })}
                            >
                              <Button type="link">轮换密钥</Button>
                            </Popconfirm>
                            <Popconfirm
                              title={m.active ? '停用此账户？' : '启用此账户？'}
                              onConfirm={() =>
                                save(m.active ? 'disable' : 'enable', {
                                  id: m.id,
                                })
                              }
                            >
                              <Button type="link">
                                {m.active ? '停用' : '启用'}
                              </Button>
                            </Popconfirm>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'owners',
              label: '客户归属',
              children: (
                <>
                  <Button onClick={() => open('assign')}>分配客户</Button>
                  <Table
                    rowKey="id"
                    dataSource={data.customers}
                    columns={[
                      { title: '客户', dataIndex: 'company' },
                      {
                        title: '业务员',
                        render: (_, r) =>
                          team?.members.find(
                            (m) =>
                              m.id ===
                              team.owners.find((o) => o.customerId === r.id)
                                ?.memberId,
                          )?.name || '待分配',
                      },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'audit',
              label: '操作审计',
              children: (
                <Table
                  rowKey={(_, i) => String(i)}
                  scroll={{ x: 720 }}
                  dataSource={team?.audits}
                  columns={[
                    {
                      title: '时间',
                      dataIndex: 'at',
                      render: (s: string) =>
                        new Date(s).toLocaleString('zh-CN'),
                    },
                    { title: '操作人', dataIndex: 'actor' },
                    {
                      title: '请求',
                      render: (_, r) => r.method + ' ' + r.path,
                    },
                    { title: '关联记录', dataIndex: 'target', ellipsis: true },
                    {
                      title: '结果',
                      dataIndex: 'status',
                      render: (s: number) => s || '处理中',
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </section>
      <Modal
        open={!!mode}
        title={mode === 'assign' ? '分配客户归属' : '添加团队成员'}
        onCancel={() => setMode('')}
        onOk={() => form.submit()}
        confirmLoading={busy}
        destroyOnHidden
      >
        <Form
          noValidate
          scrollToFirstError={{ focus: true }}
          form={form}
          layout="vertical"
          onFinish={(v) => save(mode, v)}
          preserve={false}
        >
          {mode === 'assign' ? (
            <>
              <Form.Item
                label="客户"
                name="customerId"
                rules={[{ required: true }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  options={data.customers.map((c) => ({
                    value: c.id,
                    label: c.company,
                  }))}
                />
              </Form.Item>
              <Form.Item
                label="业务员"
                name="memberId"
                rules={[{ required: true }]}
              >
                <Select
                  options={team?.members
                    .filter((m) => m.active && m.role === 'sales')
                    .map((m) => ({ value: m.id, label: m.name }))}
                />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item name="name" label="姓名" rules={[{ required: true }]}>
                <Input maxLength={90} />
              </Form.Item>
              <Form.Item
                name="login"
                label="登录名"
                rules={[
                  {
                    required: true,
                    pattern: /^[a-z0-9][a-z0-9._-]{1,59}$/,
                    message: '请输入 2–60 位小写字母、数字、点、下划线或短横线',
                  },
                ]}
              >
                <Input autoComplete="off" />
              </Form.Item>
              <Form.Item name="role" label="岗位" rules={[{ required: true }]}>
                <Select
                  options={Object.entries(roleNames).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
      <Modal
        title="成员登录密钥"
        open={!!credential}
        onCancel={() => setCredential('')}
        footer={<Button onClick={() => setCredential('')}>已妥善保存</Button>}
      >
        <p>此密钥仅在本次创建或轮换后显示。请通过团队的私密渠道交给成员。</p>
        <Input.Password value={credential} readOnly autoComplete="off" />
      </Modal>
    </div>
  )
}
