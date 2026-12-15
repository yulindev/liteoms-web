import { useTranslation } from 'react-i18next'
import { t } from '../../../shared/i18n'
import { Button, Input, Select, Tag } from 'antd'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'
import { useEffect, useState } from 'react'
import { useAccess } from '../../../shared/access/access'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { PagePopconfirm } from '../../../shared/ui/page-popconfirm/PagePopconfirm'
import { getRequestError } from '../../../shared/api/http-client'
import { listUsers, roleOptions } from '../../access/api/access-api'
import type { ManagedUser, Role, AccessQuery } from '../../access/api/access-api'
import { AccessEditorModal } from '../../access/components/AccessEditorModal'
import { useAccessMutation } from '../../access/hooks/use-access-mutation'

/** 用户基本资料、角色分配、密码重置分别提交，不把授权能力隐式放入普通编辑。 */
export function UsersPage() {
  // 语言改变时更新界面配置，保留当前业务草稿。
  useTranslation()
  const { can, access } = useAccess()
  const [query, setQuery] = useState<AccessQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<ManagedUser[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState<ManagedUser | null>()
  const [assigning, setAssigning] = useState<ManagedUser>()
  const [resetting, setResetting] = useState<ManagedUser>()
  const [roles, setRoles] = useState<Role[]>([])
  const mutation = useAccessMutation(() => {
    setEditing(undefined)
    setAssigning(undefined)
    setResetting(undefined)
    setRevision((v) => v + 1)
  }, 'users')
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listUsers(query, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('用户加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [query, revision])
  useEffect(() => {
    if (!assigning) {
      return
    }
    const controller = new AbortController()
    void roleOptions(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setRoles(items)
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('角色选项加载失败')))
        }
      })
    return () => controller.abort()
  }, [assigning])
  return (
    <>
      {mutation.notice}
      <SearchTable<ManagedUser, Pick<AccessQuery, 'keyword' | 'status'>>
        rowKey="id"
        dataSource={rows}
        loading={loading}
        error={error}
        tableKey="users"
        searchColumns={[
          {
            key: 'keyword',
            label: t('账号 / 姓名'),
            element: <Input allowClear />,
            rules: [{ max: 100 }],
          },
          {
            key: 'status',
            label: t('状态'),
            element: (
              <Select
                allowClear
                options={[
                  { value: 'active', label: t('启用') },
                  { value: 'disabled', label: t('停用') },
                ]}
              />
            ),
          },
        ]}
        onSearch={(filters) => setQuery({ ...filters, page: 1, pageSize: query.pageSize })}
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}
        onRefresh={() => setRevision((v) => v + 1)}
        header={{
          actions: can('user:create') && (
            <Button
              type="primary"
              disabled={mutation.blocked}
              onClick={() => setEditing(null)}
            >
              {t('新增用户')}
            </Button>
          ),
        }}
        scroll={{ x: 1050 }}
        columns={[
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'username',
            title: t('账号'),
            dataIndex: 'username',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'display_name',
            title: t('姓名'),
            dataIndex: 'display_name',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'roles',
            title: t('角色'),
            render: (_, row) =>
              row.is_super_admin ? (
                <Tag color="gold">{t('超级管理员')}</Tag>
              ) : (
                row.roles.map((role) => <Tag key={role.id}>{role.name}</Tag>)
              ),
          },
          {
            minWidth: 130,
            className: '[overflow-wrap:anywhere]',
            key: 'status',
            title: t('状态'),
            render: (_, row) => <Tag>{row.status === 'active' ? t('启用') : t('停用')}</Tag>,
          },
          {
            key: 'actions',
            title: t('操作'),
            fixed: 'right',
            width: 340,
            render: (_, row) =>
              !row.is_super_admin && (
                <>
                  {can('user:update') && (
                    <Button
                      size="small"
                      variant="text"
                      color="primary"
                      disabled={mutation.blocked}
                      onClick={() => setEditing(row)}
                    >
                      {t('编辑')}
                    </Button>
                  )}
                  {access?.is_super_admin && (
                    <Button
                      size="small"
                      variant="text"
                      color="primary"
                      disabled={mutation.blocked}
                      onClick={() => setAssigning(row)}
                    >
                      {t('分配角色')}
                    </Button>
                  )}
                  {can('user:reset-password') && (
                    <Button
                      size="small"
                      variant="text"
                      color="primary"
                      disabled={mutation.blocked}
                      onClick={() => setResetting(row)}
                    >
                      {t('重置密码')}
                    </Button>
                  )}
                  {can('user:status') && (
                    <PagePopconfirm
                      title={
                        t('确认') + (row.status === 'active' ? t('停用') : t('启用')) + t('用户？')
                      }
                      description={t('停用后撤销该账号全部会话。')}
                      onConfirm={() =>
                        mutation.submit({
                          path: '/users/' + row.id + '/status',
                          method: 'PUT',
                          body: {
                            request_id: crypto.randomUUID(),
                            version: row.version,
                            status: row.status === 'active' ? 'disabled' : 'active',
                          },
                        })
                      }
                    >
                      <Button
                        size="small"
                        variant="text"
                        color={row.status === 'active' ? 'danger' : 'primary'}
                        disabled={mutation.blocked}
                      >
                        {row.status === 'active' ? t('停用') : t('启用')}
                      </Button>
                    </PagePopconfirm>
                  )}
                  {can('user:delete') && (
                    <PagePopconfirm
                      title={t('确认删除用户？')}
                      description={t('账号逻辑删除，保留订单及操作历史引用。')}
                      onConfirm={() =>
                        mutation.submit({
                          path: '/users/' + row.id,
                          method: 'DELETE',
                          body: { request_id: crypto.randomUUID(), version: row.version },
                        })
                      }
                    >
                      <Button
                        size="small"
                        variant="text"
                        color="danger"
                        disabled={mutation.blocked}
                      >
                        {t('删除')}
                      </Button>
                    </PagePopconfirm>
                  )}
                </>
              ),
          },
        ]}
        tableProps={{ tableLayout: 'auto' }}
      />
      {editing !== undefined && (
        <AccessEditorModal<{ username: string; display_name: string; password?: string }>
          title={editing ? t('编辑用户') : t('新增用户')}
          initialValues={editing ?? { username: '', display_name: '', password: '' }}
          busy={mutation.busy}
          sensitiveFields={['password']}
          error={mutation.notice}
          onClose={() => setEditing(undefined)}
          columns={[
            {
              key: 'username',
              label: t('账号'),
              element: <Input disabled={!!editing} />,
              rules: [
                { required: true, whitespace: true },
                {
                  transform: measureUtf8Bytes,
                  type: 'number' as const,
                  max: 64,
                  message: t('账号不能超过 64 字节'),
                },
              ],
            },
            {
              key: 'display_name',
              label: t('姓名'),
              element: <Input />,
              rules: [{ required: true, whitespace: true, max: 100 }],
            },
            ...(!editing
              ? [
                  {
                    key: 'password',
                    label: t('初始密码'),
                    element: <Input.Password autoComplete="new-password" />,
                    rules: [
                      {
                        required: true,
                        transform: measureUtf8Bytes,
                        type: 'number' as const,
                        min: 8,
                        max: 72,
                        message: t('密码须为 8 至 72 字节'),
                      },
                    ],
                  },
                ]
              : []),
          ]}
          onSubmit={async (values) => {
            if (!mutation.blocked) {
              await mutation.submit({
                path: editing ? '/users/' + editing.id : '/users',
                method: editing ? 'PUT' : 'POST',
                body: {
                  ...values,
                  request_id: crypto.randomUUID(),
                  version: editing?.version ?? 0,
                },
              })
            }
          }}
        />
      )}
      {assigning && (
        <AccessEditorModal<{ role_ids: number[] }>
          title={t('分配角色：') + assigning.username}
          initialValues={{ role_ids: assigning.roles.map((role) => role.id) }}
          busy={mutation.busy}
          error={mutation.notice}
          onClose={() => setAssigning(undefined)}
          columns={[
            {
              key: 'role_ids',
              label: t('角色'),
              element: (
                <Select
                  mode="multiple"
                  options={[
                    ...roles.map((role) => ({ value: role.id, label: role.name })),
                    ...assigning.roles
                      .filter((assigned) => !roles.some((role) => role.id === assigned.id))
                      .map((role) => ({
                        value: role.id,
                        label: role.name + t('（停用）'),
                        disabled: true,
                      })),
                  ]}
                />
              ),
              extra: t('多个角色的权限取并集，清空即撤销所有角色。'),
            },
          ]}
          onSubmit={async (values) => {
            if (!mutation.blocked) {
              await mutation.submit({
                path: '/users/' + assigning.id + '/roles',
                method: 'PUT',
                body: {
                  role_ids: values.role_ids ?? [],
                  request_id: crypto.randomUUID(),
                  version: assigning.version,
                },
              })
            }
          }}
        />
      )}
      {resetting && (
        <AccessEditorModal<{ password: string }>
          title={t('重置密码：') + resetting.username}
          initialValues={{ password: '' }}
          busy={mutation.busy}
          sensitiveFields={['password']}
          error={mutation.notice}
          onClose={() => setResetting(undefined)}
          columns={[
            {
              key: 'password',
              label: t('新密码'),
              element: <Input.Password autoComplete="new-password" />,
              rules: [
                {
                  required: true,
                  transform: measureUtf8Bytes,
                  type: 'number' as const,
                  min: 8,
                  max: 72,
                  message: t('密码须为 8 至 72 字节'),
                },
              ],
              extra: t('保存后该账号全部会话失效。'),
            },
          ]}
          onSubmit={async (values) => {
            if (!mutation.blocked) {
              await mutation.submit({
                path: '/users/' + resetting.id + '/password-resets',
                method: 'POST',
                body: {
                  password: values.password,
                  request_id: crypto.randomUUID(),
                  version: resetting.version,
                },
              })
            }
          }}
        />
      )}
    </>
  )
}
