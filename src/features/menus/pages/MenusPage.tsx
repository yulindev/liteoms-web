import { useTranslation } from 'react-i18next'
import { t } from '../../../shared/i18n'
import { Button, Input, InputNumber, Select, Tag, TreeSelect } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import type { Key } from 'react'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { PagePopconfirm } from '../../../shared/ui/page-popconfirm/PagePopconfirm'
import { useAccess } from '../../../shared/access/access'
import type { NavigationNode } from '../../../shared/access/access'
import { getRequestError } from '../../../shared/api/http-client'
import { requestJson } from '../../../shared/api/http-client'
import { record } from '../../../shared/api/validation'
import { listMenus } from '../../access/api/access-api'
import { useAccessMutation } from '../../access/hooks/use-access-mutation'
import { AccessEditorModal } from '../../access/components/AccessEditorModal'
import { filterMenuTree } from '../menu-tree'
import type { MenuFilters, MenuRow } from '../menu-tree'

/** 菜单编辑字段独立于树表示，不允许从表单修改保护标记和版本。 */
interface MenuValues {
  parent_id?: number | null
  code: string
  type: 'module' | 'directory' | 'page'
  name_zh: string
  name_en: string
  icon_key: string
  route_id?: string
  sort: number
}
/** 菜单管理支持递归目录、稳定路由选项和双语名称，移动整体由后端验证。 */
export function MenusPage() {
  // 语言改变时更新界面配置，保留当前业务草稿。
  useTranslation()
  const { can } = useAccess()
  const [rows, setRows] = useState<NavigationNode[]>([])
  // 表单输入与已提交条件分离；查询后展开匹配路径，重置恢复完整树。
  const [filters, setFilters] = useState<MenuFilters>({})
  const [expandedKeys, setExpandedKeys] = useState<readonly Key[]>([])
  const view = useMemo(() => filterMenuTree(rows, filters), [rows, filters])
  useEffect(() => {
    setExpandedKeys(view.expandedKeys)
  }, [view])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState<NavigationNode | null>()
  const [routeOptions, setRouteOptions] = useState<string[]>([])
  const [icons, setIcons] = useState<string[]>([])
  const mutation = useAccessMutation(() => {
    setEditing(undefined)
    setRevision((v) => v + 1)
  }, 'menus')
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void Promise.all([
      listMenus(controller.signal),
      requestJson('/menus/route-options', { signal: controller.signal, requiresSession: true }),
    ])
      .then(([items, options]) => {
        if (!controller.signal.aborted) {
          if (!record(options) || !record(options.items) || !record(options.icon_keys)) {
            throw Error('invalid options')
          }
          setRows(items)
          setRouteOptions(Object.keys(options.items))
          setIcons(Object.keys(options.icon_keys))
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('菜单读取失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [revision])
  const blockedParents = new Set<number>()
  function descendants(id: number) {
    blockedParents.add(id)
    for (const row of rows) {
      if (row.parent_id === id) {
        descendants(row.id)
      }
    }
  }
  if (editing) {
    descendants(editing.id)
  }
  const parents = rows
    .filter((row) => row.type !== 'page' && !blockedParents.has(row.id))
    .map((row) => ({ value: row.id, title: row.name_zh, pId: row.parent_id ?? 0 }))
  return (
    <>
      {mutation.notice}
      <SearchTable<MenuRow, MenuFilters>
        rowKey="id"
        dataSource={view.items}
        searchColumns={[
          {
            key: 'keyword',
            label: t('menu.keyword'),
            element: (
              <Input
                allowClear
                maxLength={100}
              />
            ),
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
          {
            key: 'type',
            label: t('menu.type'),
            element: (
              <Select
                allowClear
                options={[
                  { value: 'module', label: t('模块') },
                  { value: 'directory', label: t('目录') },
                  { value: 'page', label: t('页面') },
                ]}
              />
            ),
          },
        ]}
        onSearch={setFilters}
        tableProps={{
          tableLayout: 'auto',
          expandable: { expandedRowKeys: expandedKeys, onExpandedRowsChange: setExpandedKeys },
        }}
        loading={loading}
        error={error}
        pagination={false}
        onRefresh={() => setRevision((v) => v + 1)}
        tableKey="menus"
        header={{
          actions: can('menu:write') && (
            <Button
              type="primary"
              disabled={mutation.blocked}
              onClick={() => setEditing(null)}
            >
              {t('新增菜单')}
            </Button>
          ),
        }}
        scroll={{ x: 1290 }}
        columns={[
          {
            minWidth: 260,
            className: '[overflow-wrap:anywhere]',
            key: 'name',
            title: t('菜单名称'),
            render: (_, row) => (
              <span>
                {row.name_zh}
                {row.contextOnly && <Tag className="ms-2">{t('menu.parentContext')}</Tag>}
              </span>
            ),
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'en',
            title: t('英文名称'),
            dataIndex: 'name_en',
          },
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'code',
            title: t('编码'),
            dataIndex: 'code',
          },
          {
            minWidth: 140,
            className: '[overflow-wrap:anywhere]',
            key: 'type',
            title: t('类型'),
            render: (_, row) =>
              ({ module: t('模块'), directory: t('目录'), page: t('页面') })[row.type],
          },
          { width: 120, key: 'route', title: t('页面标识'), dataIndex: 'route_id' },
          {
            minWidth: 140,
            className: '[overflow-wrap:anywhere]',
            key: 'sort',
            title: t('排序'),
            dataIndex: 'sort',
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
            width: 150,
            render: (_, row) => (
              <>
                {can('menu:write') && (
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
                {can('menu:status') && !row.protected && (
                  <PagePopconfirm
                    title={t('确认{{value0}}菜单？', {
                      value0: row.status === 'active' ? '停用' : '启用',
                    })}
                    description={t('停用父菜单将隐藏其全部子页面；业务能力授权独立维护。')}
                    onConfirm={() =>
                      mutation.submit({
                        path: `/menus/${row.id}/status`,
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
      />
      {editing !== undefined && (
        <AccessEditorModal<MenuValues>
          title={editing ? t('编辑菜单') : t('新增菜单')}
          initialValues={
            editing ?? { code: '', type: 'page', name_zh: '', name_en: '', icon_key: '', sort: 0 }
          }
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
              key: 'type',
              label: t('类型'),
              element: (
                <Select
                  disabled={editing?.protected}
                  options={[
                    { value: 'module', label: t('模块') },
                    { value: 'directory', label: t('目录') },
                    { value: 'page', label: t('页面') },
                  ]}
                />
              ),
            },
            {
              key: 'parent_id',
              label: t('父菜单'),
              dependencies: ['type'],
              render: ({ form }) => (
                <TreeSelect
                  allowClear
                  className="w-full"
                  disabled={editing?.protected || form.getFieldValue('type') === 'module'}
                  treeDataSimpleMode
                  treeData={parents}
                />
              ),
              rules: [
                ({ getFieldValue }) => ({
                  validator: (_, value) =>
                    getFieldValue('type') !== 'module' && !value
                      ? Promise.reject(new Error(t('请选择父菜单')))
                      : Promise.resolve(),
                }),
              ],
            },
            {
              key: 'name_zh',
              label: t('中文名称'),
              element: <Input />,
              rules: [{ required: true, whitespace: true, max: 100 }],
            },
            {
              key: 'name_en',
              label: t('英文名称'),
              element: <Input />,
              rules: [{ required: true, whitespace: true, max: 100 }],
            },
            {
              key: 'icon_key',
              label: t('图标'),
              element: (
                <Select
                  allowClear
                  options={icons.map((value) => ({ value, label: value || t('默认') }))}
                />
              ),
            },
            {
              key: 'route_id',
              label: t('页面标识'),
              dependencies: ['type'],
              visible: ({ form }) => form.getFieldValue('type') === 'page',
              element: (
                <Select
                  showSearch
                  disabled={editing?.protected}
                  options={routeOptions.map((value) => ({ value, label: value }))}
                />
              ),
              rules: [{ required: true }],
            },
            {
              key: 'sort',
              label: t('排序'),
              element: (
                <InputNumber
                  min={-100000}
                  max={100000}
                />
              ),
              rules: [{ required: true }],
            },
          ]}
          onSubmit={async (values) => {
            if (!mutation.blocked) {
              await mutation.submit({
                path: editing ? `/menus/${editing.id}` : '/menus',
                method: editing ? 'PUT' : 'POST',
                body: {
                  ...values,
                  parent_id: values.type === 'module' ? null : (values.parent_id ?? null),
                  route_id: values.type === 'page' ? values.route_id : '',
                  icon_key: values.icon_key ?? '',
                  request_id: crypto.randomUUID(),
                  version: editing?.version ?? 0,
                },
              })
            }
          }}
        />
      )}
    </>
  )
}
