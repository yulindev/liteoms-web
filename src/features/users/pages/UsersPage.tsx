import { Alert, Button, Card, Form, Input, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useRef, useState } from 'react'
import type { LoginCredentials } from '../../auth/api/auth-api'
import { getRequestError, HttpError } from '../../../shared/api/http-client'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'
import { createOperator, deleteOperator, listUsers, setOperatorStatus } from '../api/user-api'
import type { ManagedUser, UserQuery } from '../api/user-api'
import { CreateOperatorModal } from '../components/CreateOperatorModal'

/** 搜索表单只管理已定义的筛选字段。 */
type UserFilters = Pick<UserQuery, 'username' | 'status'>

// 首次进入和重置时使用 API 的默认分页。
const INITIAL_QUERY: UserQuery = { page: 1, pageSize: 20 }

/** 管理员查询用户及维护业务员状态。 */
export function UsersPage() {
  // 已提交的查询与表单当前输入分别管理，分页继续使用已提交条件。
  const [filterForm] = Form.useForm<UserFilters>()
  const [query, setQuery] = useState(INITIAL_QUERY)
  const [revision, setRevision] = useState(0)
  // 列表、加载及读请求反馈。
  const [rows, setRows] = useState<ManagedUser[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string>()
  // 写操作互斥，新建错误显示在对话框内。
  const mutationLock = useRef(false)
  const [pending, setPending] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [createError, setCreateError] = useState<string>()
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string }>()

  useEffect(() => {
    // 切换页码、筛选或离开页面时，取消旧请求并忽略其结果。
    const controller = new AbortController()
    setLoading(true)
    setLoadError(undefined)
    void listUsers(query, controller.signal)
      .then(({ items, total }) => {
        if (controller.signal.aborted) return
        // 删除当前页最后一条记录时回退到仍有数据的页码。
        const lastPage = Math.max(1, Math.ceil(total / query.pageSize))
        if (query.page > lastPage) {
          setQuery({ ...query, page: lastPage })
          return
        }
        setRows(items)
        setTotal(total)
        setLoading(false)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setRows([])
        setTotal(0)
        setLoadError(getRequestError(error, '暂时无法加载用户，请重试。'))
        setLoading(false)
      })
    return () => controller.abort()
  }, [query, revision])

  /** 重新获取当前筛选下的数据。 */
  function reloadUsers() {
    setLoading(true)
    setRevision((value) => value + 1)
  }

  /** 校验通过后将搜索条件应用到首页。 */
  function applyFilters(filters: UserFilters) {
    setLoading(true)
    setQuery({ ...filters, page: 1, pageSize: query.pageSize })
  }

  /** 清空输入并重新加载列表第一页。 */
  function resetFilters() {
    filterForm.resetFields()
    applyFilters({})
  }

  /** 执行一次写请求，成功后刷新，失败交给触发该操作的页面组件。 */
  async function mutate(action: () => Promise<void>, success: string, onError: (error: unknown) => void) {
    if (mutationLock.current) return
    mutationLock.current = true
    setPending(true)
    setFeedback(undefined)
    try {
      await action()
      setFeedback({ type: 'success', text: success })
      reloadUsers()
    } catch (error) {
      onError(error)
    } finally {
      mutationLock.current = false
      setPending(false)
    }
  }

  /** 创建账号，冲突时保留输入并提示更换账号。 */
  async function handleCreate(credentials: LoginCredentials) {
    setCreateError(undefined)
    await mutate(async () => {
      await createOperator(credentials)
      setCreateOpen(false)
    }, '业务员已创建。', (error) => {
      if (error instanceof HttpError && error.status === 409) {
        setCreateError('该账号已被使用，已删除账号的名称也会保留。')
        return
      }
      setCreateError(getRequestError(error, '创建未成功确认，请检查输入或刷新列表确认结果。'))
    })
  }

  /** 对业务员执行已确认操作，并在记录失效时刷新列表。 */
  function handleRowAction(action: () => Promise<void>, success: string) {
    return mutate(action, success, (error) => {
      if (error instanceof HttpError && error.status === 404) {
        setFeedback({ type: 'error', text: '该业务员已不存在，列表已重新加载。' })
        reloadUsers()
        return
      }
      setFeedback({ type: 'error', text: getRequestError(error, '操作未成功确认，请刷新列表检查结果。') })
    })
  }

  // 业务员才有可操作的状态与删除入口。
  const columns: TableColumnsType<ManagedUser> = [
    { title: '账号', dataIndex: 'username', key: 'username' },
    { title: '角色', key: 'role', render: (_, user) => user.role === 'admin' ? '管理员' : '业务员' },
    {
      title: '状态', key: 'status', render: (_, user) => user.status === 'active'
        ? <Tag color="success">已启用</Tag>
        : <Tag>已禁用</Tag>,
    },
    {
      title: '创建时间', key: 'createdAt', render: (_, user) =>
        new Date(user.created_at).toLocaleString('zh-CN', { hour12: false }),
    },
    {
      title: '操作', key: 'actions', render: (_, user) => {
        if (user.role !== 'operator') return '—'
        // 根据当前状态选择启用或禁用。
        const willDisable = user.status === 'active'
        const statusAction = willDisable ? '禁用' : '启用'
        return (
          <Space>
            <Popconfirm
              title={`确认${statusAction} ${user.username}？`}
              description={willDisable ? '禁用会撤销该账号的会话。' : undefined}
              onConfirm={() => handleRowAction(
                () => setOperatorStatus(user.id, willDisable ? 'disabled' : 'active'),
                `业务员已${statusAction}。`,
              )}
            >
              <Button size="small" disabled={pending || loading}>{statusAction}</Button>
            </Popconfirm>
            <Popconfirm
              title={`确认删除 ${user.username}？`}
              description="删除后账号无法登录，账号名称仍会保留。"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleRowAction(() => deleteOperator(user.id), '业务员已删除。')}
            >
              <Button size="small" danger disabled={pending || loading}>删除</Button>
            </Popconfirm>
          </Space>
        )
      },
    },
  ]

  return (
    <>
      <Typography.Title level={2}>用户管理</Typography.Title>
      <Card>
        <Space orientation="vertical" size="middle" className="full-width">
          <div className="users-toolbar">
            <Form name="user-filters" form={filterForm} layout="inline" className="users-filters" onFinish={applyFilters}>
              <Form.Item label="账号" name="username" rules={[
                { transform: measureUtf8Bytes, type: 'number', max: 64, message: '账号关键词不能超过 64 字节' },
              ]}>
                <Input allowClear placeholder="输入账号关键词" />
              </Form.Item>
              <Form.Item label="状态" name="status">
                <Select allowClear placeholder="全部状态" className="users-status-filter" options={[
                  { value: 'active', label: '已启用' },
                  { value: 'disabled', label: '已禁用' },
                ]} />
              </Form.Item>
              <Space wrap>
                <Button htmlType="submit">查询</Button>
                <Button onClick={resetFilters}>重置</Button>
              </Space>
            </Form>
            <Space wrap>
              <Button onClick={reloadUsers} disabled={loading}>刷新</Button>
              <Button type="primary" disabled={pending} onClick={() => {
                setCreateError(undefined)
                setCreateOpen(true)
              }}>新建业务员</Button>
            </Space>
          </div>
          {feedback && <Alert type={feedback.type} showIcon title={feedback.text} />}
          {loadError && <Alert type="error" showIcon title={loadError} />}
          <Table
            rowKey="id"
            columns={columns}
            dataSource={rows}
            loading={loading}
            scroll={{ x: 680 }}
            pagination={{
              current: query.page, pageSize: query.pageSize, total, showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              onChange: (page, pageSize) => {
                setLoading(true)
                setQuery({ ...query, page: pageSize === query.pageSize ? page : 1, pageSize })
              },
            }}
          />
        </Space>
      </Card>
      <CreateOperatorModal
        open={createOpen}
        pending={pending}
        error={createError}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
      />
    </>
  )
}
