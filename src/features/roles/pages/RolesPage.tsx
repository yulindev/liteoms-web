import { useTranslation } from 'react-i18next'
import { t } from '../../../shared/i18n'
import { Button, Input, Select, Tag } from 'antd'
import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { PagePopconfirm } from '../../../shared/ui/page-popconfirm/PagePopconfirm'
import { useAccess } from '../../../shared/access/access'
import { getRequestError } from '../../../shared/api/http-client'
import { listRoles, listUsers } from '../../access/api/access-api'
import type { Role, ManagedUser, AccessQuery } from '../../access/api/access-api'
import { useAccessMutation } from '../../access/hooks/use-access-mutation'
import { AccessEditorModal } from '../../access/components/AccessEditorModal'
import { RolePermissionsDrawer } from '../components/RolePermissionsDrawer'

/** 角色列表、基本资料、能力授权及成员查询各自维护状态和读取反馈。 */
export function RolesPage() {
  // 语言改变时更新界面配置，保留当前业务草稿。
  useTranslation()
  const { can } = useAccess()
  const [query, setQuery] = useState<AccessQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Role[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState<Role | null>()
  const [authorizing, setAuthorizing] = useState<Role>()
  const [members, setMembers] = useState<Role>()
  const mutation = useAccessMutation(() => {
    setEditing(undefined)
    setRevision((value) => value + 1)
  }, 'roles')
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listRoles(query, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('角色加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [query, revision])
  return (
    <>
      {mutation.notice}
      <SearchTable<Role, Pick<AccessQuery, 'keyword' | 'status'>>
        rowKey="id"
        dataSource={rows}
        loading={loading}
        error={error}
        tableKey="roles"
        options={{ columnSettings: true }}
        searchColumns={[
          {
            key: 'keyword',
            label: t('名称 / 编码'),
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
                  { value: 'inactive', label: t('停用') },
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
          actions: can('role:write') && (
            <Button
              type="primary"
              disabled={mutation.blocked}
              onClick={() => setEditing(null)}
            >
              {t('新增角色')}
            </Button>
          ),
        }}
        scroll={{ x: 990 }}
        columns={[
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'code',
            title: t('编码'),
            dataIndex: 'code',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'name',
            title: t('名称'),
            dataIndex: 'name',
          },
          {
            minWidth: 240,
            className: '[overflow-wrap:anywhere]',
            key: 'description',
            title: t('说明'),
            dataIndex: 'description',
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
            width: 270,
            render: (_, row) => (
              <>
                {can('role:write') && (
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
                {can('role:write') && (
                  <SuperAdminAuthorization
                    role={row}
                    onOpen={() => setAuthorizing(row)}
                    disabled={mutation.blocked}
                  />
                )}
                <Button
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setMembers(row)}
                >
                  {t('成员')}
                </Button>
                {can('role:status') && (
                  <PagePopconfirm
                    title={t('确认{{value0}}角色？', {
                      value0: row.status === 'active' ? '停用' : '启用',
                    })}
                    description={t('角色停用后，其授权在后续请求中立即失效。')}
                    onConfirm={() =>
                      mutation.submit({
                        path: `/roles/${row.id}/status`,
                        method: 'PUT',
                        body: {
                          request_id: crypto.randomUUID(),
                          version: row.version,
                          status: row.status === 'active' ? 'inactive' : 'active',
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
              </>
            ),
          },
        ]}
        tableProps={{ tableLayout: 'auto' }}
      />
      {editing !== undefined && (
        <AccessEditorModal<{ code: string; name: string; description: string }>
          title={editing ? t('编辑角色') : t('新增角色')}
          initialValues={editing ?? { code: '', name: '', description: '' }}
          busy={mutation.busy}
          error={mutation.notice}
          onClose={() => setEditing(undefined)}
          columns={[
            {
              key: 'code',
              label: t('编码'),
              element: <Input disabled={!!editing} />,
              rules: [{ required: true, pattern: /^[a-z][a-z0-9-]{0,63}$/ }],
            },
            {
              key: 'name',
              label: t('名称'),
              element: <Input />,
              rules: [{ required: true, whitespace: true, max: 100 }],
            },
            {
              key: 'description',
              label: t('说明'),
              element: <Input.TextArea />,
              rules: [{ max: 1000 }],
            },
          ]}
          onSubmit={async (values) => {
            if (!mutation.blocked) {
              await mutation.submit({
                path: editing ? `/roles/${editing.id}` : '/roles',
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
      {authorizing && (
        <RolePermissionsDrawer
          role={authorizing}
          onClose={() => setAuthorizing(undefined)}
          onSuccess={() => setRevision((v) => v + 1)}
        />
      )}{' '}
      {members && (
        <RoleMembersDrawer
          role={members}
          onClose={() => setMembers(undefined)}
        />
      )}
    </>
  )
}
/** 授权集合修改仅超级管理员开放，角色写权限不能自行提权。 */
function SuperAdminAuthorization({
  onOpen,
  disabled,
}: {
  role: Role
  onOpen: () => void
  disabled: boolean
}) {
  const { access } = useAccess()
  return access?.is_super_admin ? (
    <Button
      size="small"
      variant="text"
      color="primary"
      disabled={disabled}
      onClick={onOpen}
    >
      {t('授权')}
    </Button>
  ) : null
}
/** 角色成员按服务器分页读取，不把用户列表完整加载到浏览器。 */
function RoleMembersDrawer({ role, onClose }: { role: Role; onClose: () => void }) {
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<ManagedUser[]>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string>()
  useEffect(() => {
    const controller = new AbortController()
    void listUsers({ page, pageSize: 20 }, controller.signal, role.id)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('成员读取失败')))
        }
      })
    return () => controller.abort()
  }, [page, role.id])
  return (
    <BaseDrawer
      open
      mode="view"
      title={t('角色成员：{{value0}}', { value0: role.name })}
      size="large"
      onRequestClose={onClose}
    >
      <SearchTable<ManagedUser>
        rowKey="id"
        dataSource={rows}
        error={error}
        pagination={{ current: page, pageSize: 20, total, onChange: setPage }}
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
            minWidth: 130,
            className: '[overflow-wrap:anywhere]',
            key: 'status',
            title: t('状态'),
            dataIndex: 'status',
          },
        ]}
        scroll={{ x: 490 }}
        tableProps={{ tableLayout: 'auto' }}
      />
    </BaseDrawer>
  )
}
