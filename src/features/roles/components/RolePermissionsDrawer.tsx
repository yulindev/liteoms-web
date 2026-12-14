import { t } from '../../../shared/i18n'
import { Alert, Button, Select, Spin, Tree } from 'antd'
import { useTranslation } from 'react-i18next'
import type { TreeProps } from 'antd'
import type { PermissionNode } from '../../access/api/access-api'
import { useEffect, useState } from 'react'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { permissionCatalog, rolePermissions } from '../../access/api/access-api'
import type { Grant, Permission, Role } from '../../access/api/access-api'
import { getRequestError } from '../../../shared/api/http-client'
import { useAccessMutation } from '../../access/hooks/use-access-mutation'

/** 权限父节点只做当前子能力的聚合，数据范围逐能力设置，不存在角色级全局范围。 */
export function RolePermissionsDrawer({
  role,
  onClose,
  onSuccess,
}: {
  role: Role
  onClose: () => void
  onSuccess: () => void
}) {
  const { i18n } = useTranslation()
  const [tree, setTree] = useState<PermissionNode[]>([])
  const [catalog, setCatalog] = useState<Permission[]>([])
  const [original, setOriginal] = useState<Grant[]>([])
  const [grants, setGrants] = useState<Grant[]>([])
  const [version, setVersion] = useState(0)
  const [error, setError] = useState<string>()
  const [loaded, setLoaded] = useState(false)
  const mutation = useAccessMutation(() => {
    onSuccess()
    onClose()
  }, 'role-permissions:' + role.id)
  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([
      permissionCatalog(controller.signal),
      rolePermissions(role.id, controller.signal),
    ])
      .then(([items, result]) => {
        if (!controller.signal.aborted) {
          setCatalog(items.items)
          setTree(items.tree)
          setOriginal(result.permissions)
          setGrants(result.permissions)
          setVersion(result.version)
          setLoaded(true)
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('授权读取失败')))
        }
      })
    return () => controller.abort()
  }, [role.id])
  const selected = grants.map((g) => g.code)

  const added = selected.filter((code) => !original.some((g) => g.code === code)).length
  const removed = original.filter((g) => !selected.includes(g.code)).length
  const changed = grants.filter((g) =>
    original.some((prior) => prior.code === g.code && prior.scope !== g.scope),
  ).length
  /** 树标题沿用双语菜单；数据范围控件只针对选中的范围能力。 */
  function buildTree(nodes: PermissionNode[]): TreeProps['treeData'] {
    return nodes.map((node) => ({
      key: node.key,
      title: (
        <div className="flex items-center justify-between gap-3">
          <span>{i18n.language.startsWith('en') ? node.name_en : node.name_zh}</span>
          {node.scoped && selected.includes(node.permission) && (
            <Select
              size="small"
              aria-label={node.name_zh + t('数据范围')}
              value={grants.find((grant) => grant.code === node.permission)?.scope}
              options={[
                { value: 'own', label: t('仅本人手工订单') },
                { value: 'all', label: t('全部订单') },
              ]}
              onClick={(event) => event.stopPropagation()}
              onChange={(scope) =>
                setGrants((rows) =>
                  rows.map((grant) =>
                    grant.code === node.permission ? { ...grant, scope } : grant,
                  ),
                )
              }
            />
          )}
        </div>
      ),
      children: node.children.length ? buildTree(node.children) : undefined,
    }))
  }
  return (
    <BaseDrawer
      open
      mode="edit"
      size="large"
      title={t('角色授权：{{value0}}', { value0: role.name })}
      submitting={mutation.busy}
      onRequestClose={onClose}
      submitText={t('保存授权')}
      submitDisabled={!loaded || mutation.blocked}
      onSubmit={() =>
        mutation.submit({
          path: `/roles/${role.id}/permissions`,
          method: 'PUT',
          body: { request_id: crypto.randomUUID(), version, permissions: grants },
        })
      }
    >
      {mutation.notice}
      {error && (
        <Alert
          type="error"
          title={error}
        />
      )}{' '}
      {!loaded && !error && <Spin />}
      {loaded && (
        <div
          data-page-dirty={JSON.stringify(original) !== JSON.stringify(grants) ? 'true' : undefined}
          className="flex flex-col gap-4"
        >
          <Alert
            type="info"
            title={t('新增 {{value0}} 项 · 撤销 {{value1}} 项 · 范围变更 {{value2}} 项', {
              value0: added,
              value1: removed,
              value2: changed,
            })}
            description={t(
              '勾选父节点只授予当前能力；新能力不会自动授予。仅本人指本人创建的手工订单。',
            )}
          />
          <Tree
            checkable
            disabled={mutation.blocked}
            checkedKeys={selected}
            onCheck={(keys) => {
              const checked = Array.isArray(keys) ? keys : keys.checked
              setGrants(
                catalog
                  .filter((p) => checked.includes(p.code))
                  .map(
                    (p) =>
                      grants.find((g) => g.code === p.code) ?? {
                        code: p.code,
                        scope: p.scoped ? 'own' : '',
                      },
                  ),
              )
            }}
            treeData={buildTree(tree)}
          />
          <Button
            onClick={() => setGrants(original)}
            disabled={mutation.blocked}
          >
            {t('恢复原授权')}
          </Button>
        </div>
      )}
    </BaseDrawer>
  )
}
