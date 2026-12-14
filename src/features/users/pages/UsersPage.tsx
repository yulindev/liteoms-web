import { useTranslation } from 'react-i18next'
import { Alert, Button, Input, Select, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useRef, useState } from 'react'

import { formatDateTime } from '../../../shared/i18n/format'
import { t } from '../../../shared/i18n'
import { PagePopconfirm as Popconfirm } from '../../../shared/ui/page-popconfirm/PagePopconfirm'
import type { LoginCredentials } from '../../auth/api/auth-api'
import { getRequestError, HttpError } from '../../../shared/api/http-client'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'
import { createOperator, deleteOperator, listUsers, setOperatorStatus } from '../api/user-api'
import type { ManagedUser, UserQuery } from '../api/user-api'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { CreateOperatorModal } from '../components/CreateOperatorModal'

/** 搜索表单只管理已定义的筛选字段。 */
type UserFilters = Pick<UserQuery, 'username' | 'status'>

// 首次进入和重置时使用 API 的默认分页。
const INITIAL_QUERY: UserQuery = { page: 1, pageSize: 20 }

/** 管理员查询用户及维护业务员状态。 */
export function UsersPage() {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 已提交的查询与表单当前输入分别管理，分页继续使用已提交条件。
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
        if (controller.signal.aborted) {
          return
        }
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
        if (controller.signal.aborted) {
          return
        }
        setLoadError(getRequestError(error, t('暂时无法加载用户，请重试。')))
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

  /** 执行一次写请求，成功后刷新，失败交给触发该操作的页面组件。 */
  async function mutate(
    action: () => Promise<void>,
    success: string,
    onError: (error: unknown) => void,
  ) {
    if (mutationLock.current) {
      return
    }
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
    await mutate(
      async () => {
        await createOperator(credentials)
        setCreateOpen(false)
      },
      t('业务员已创建。'),
      (error) => {
        if (error instanceof HttpError && error.status === 409) {
          setCreateError(t('该账号已被使用，已删除账号的名称也会保留。'))
          return
        }
        setCreateError(getRequestError(error, t('创建未成功确认，请检查输入或刷新列表确认结果。')))
      },
    )
  }

  /** 对业务员执行已确认操作，并在记录失效时刷新列表。 */
  function handleRowAction(action: () => Promise<void>, success: string) {
    return mutate(action, success, (error) => {
      if (error instanceof HttpError && error.status === 404) {
        setFeedback({ type: 'error', text: t('该业务员已不存在，列表已重新加载。') })
        reloadUsers()
        return
      }
      setFeedback({
        type: 'error',
        text: getRequestError(error, t('操作未成功确认，请刷新列表检查结果。')),
      })
    })
  }

  // 业务员才有可操作的状态与删除入口。
  const columns: TableColumnsType<ManagedUser> = [
    { title: t('账号'), dataIndex: 'username', key: 'username' },
    {
      title: t('角色'),
      key: 'role',
      render: (_, user) => (user.role === 'admin' ? t('管理员') : t('业务员')),
    },
    {
      title: t('状态'),
      key: 'status',
      render: (_, user) =>
        user.status === 'active' ? (
          <Tag color="success">{t('已启用')}</Tag>
        ) : (
          <Tag>{t('已禁用')}</Tag>
        ),
    },
    {
      title: t('创建时间'),
      key: 'createdAt',
      render: (_, user) => formatDateTime(user.created_at),
    },
    {
      fixed: 'right' as const,
      width: 144,
      className: 'whitespace-nowrap',
      title: t('操作'),
      key: 'actions',
      render: (_, user) => {
        if (user.role !== 'operator') {
          return '—'
        }
        // 根据当前状态选择启用或禁用。
        const willDisable = user.status === 'active'
        const statusAction = willDisable ? t('禁用') : t('启用')
        return (
          <>
            <Popconfirm
              title={t('确认{{value0}} {{value1}}？', {
                value0: statusAction,
                value1: user.username,
              })}
              description={willDisable ? t('禁用会撤销该账号的会话。') : undefined}
              disabled={pending || loading}
              okButtonProps={{
                danger: willDisable,
                loading: pending,
                disabled: pending || loading,
              }}
              cancelButtonProps={{ disabled: pending }}
              onConfirm={() =>
                handleRowAction(
                  () => setOperatorStatus(user.id, willDisable ? 'disabled' : 'active'),
                  t('业务员已{{value0}}。', { value0: statusAction }),
                )
              }
            >
              <Button
                variant="text"
                color={willDisable ? 'danger' : 'primary'}
                size="small"
                loading={pending}
                disabled={pending || loading}
              >
                {statusAction}
              </Button>
            </Popconfirm>
            <Popconfirm
              title={t('确认删除 {{value0}}？', { value0: user.username })}
              description={t('删除后账号无法登录，账号名称仍会保留。')}
              disabled={pending || loading}
              okButtonProps={{ danger: true, loading: pending, disabled: pending || loading }}
              cancelButtonProps={{ disabled: pending }}
              onConfirm={() => handleRowAction(() => deleteOperator(user.id), t('业务员已删除。'))}
            >
              <Button
                variant="text"
                color="danger"
                size="small"
                loading={pending}
                disabled={pending || loading}
              >
                {t('删除')}
              </Button>
            </Popconfirm>
          </>
        )
      },
    },
  ]

  return (
    <>
      <SearchTable<ManagedUser, UserFilters>
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => {
            setLoading(true)
            setQuery({ ...query, page, pageSize })
          },
        }}
        options={{ columnSettings: true }}
        tableKey="UsersPage-0"
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={loading}

        scroll={{ x: 680 }}
        error={loadError}
        notice={
          feedback && (
            <Alert
              type={feedback.type}
              showIcon
              title={feedback.text}
            />
          )
        }
        onSearch={applyFilters}
        onRefresh={reloadUsers}
        searchProps={{ formProps: { name: 'user-filters' } }}

        searchColumns={[
          {
            key: 'username',
            label: t('账号'),
            element: (
              <Input
                allowClear
                placeholder={t('输入账号关键词')}
              />
            ),
            rules: [
              {
                transform: measureUtf8Bytes,
                type: 'number',
                max: 64,
                message: t('账号关键词不能超过 64 字节'),
              },
            ],
          },
          {
            key: 'status',
            label: t('状态'),
            element: (
              <Select
                allowClear
                placeholder={t('全部状态')}
                className="w-full min-w-0"
                options={[
                  { value: 'active', label: t('已启用') },
                  { value: 'disabled', label: t('已禁用') },
                ]}
              />
            ),
          },
        ]}
        header={{
          actions: (
            <Button
              type="primary"
              disabled={pending}
              onClick={() => {
                setCreateError(undefined)
                setCreateOpen(true)
              }}
            >
              {t('新建业务员')}
            </Button>
          ),
        }}
      />
      {createOpen && (
        <CreateOperatorModal
          open={createOpen}
          pending={pending}
          error={createError}
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreate}
        />
      )}
    </>
  )
}
