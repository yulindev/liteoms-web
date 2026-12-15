import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useId, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Input, Select, Space, Tag } from 'antd'

import { t } from '../../../shared/i18n'
import { PagePopconfirm as Popconfirm } from '../../../shared/ui/page-popconfirm/PagePopconfirm'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { getRequestError } from '../../../shared/api/http-client'
import {
  listWarehouses,
  saveWarehouse,
  setDefaultWarehouse,
  setWarehouseStatus,
} from '../api/warehouse-api'
import type { Warehouse, WarehouseInput, WarehouseQuery } from '../api/warehouse-api'

/** 仓库页面保留请求与状态管理，公共组件只接收配置和回调。 */
export function WarehousesPage({ canEdit }: { canEdit: boolean }) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 查询、编辑、错误和写入互斥状态。
  const [query, setQuery] = useState<WarehouseQuery>({ page: 1, pageSize: 20 })
  const [revision, setRevision] = useState(0)
  const [rows, setRows] = useState<Warehouse[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [editing, setEditing] = useState<Warehouse | null>()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listWarehouses(query, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('仓库加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [query, revision])
  /** 写请求串行执行；保存成功后重新查询。 */
  async function mutate(action: () => Promise<void>, close = false) {
    if (lock.current) {
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await action()
      if (close) {
        setEditing(undefined)
      }
      setRevision((value) => value + 1)
    } catch (failure) {
      setError(getRequestError(failure, t('保存失败，请重试')))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <>
      <SearchTable<Warehouse, Pick<WarehouseQuery, 'keyword' | 'status'>>
        searchColumns={[
          {
            key: 'keyword',
            label: t('warehouse.keyword'),
            element: <Input allowClear />,
            rules: [{ max: 200 }],
          },
          {
            key: 'status',
            label: t('仓库状态'),
            element: (
              <Select
                className="w-full"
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
        options={{ columnSettings: true }}
        tableKey="WarehousesPage-0"
        rowKey="id"
        dataSource={rows}

        loading={loading}
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}
        error={error}

        onRefresh={() => setRevision((value) => value + 1)}
        header={{
          actions: canEdit && (
            <PermissionGate permission="warehouse:write">
              <Button
                type="primary"
                onClick={() => setEditing(null)}
              >
                {t('新增仓库')}
              </Button>
            </PermissionGate>
          ),
        }}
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
            minWidth: 130,
            className: '[overflow-wrap:anywhere]',
            key: 'column-2',
            title: t('状态'),
            render: (_, row) => (
              <Space
                wrap
                size={12}
              >
                <Tag>{row.status === 'active' ? t('启用') : t('停用')}</Tag>
                {row.is_default && <Tag color="blue">{t('默认仓库')}</Tag>}
              </Space>
            ),
          },
          {
            width: 192,
            key: 'actions',
            title: t('操作'),
            render: (_, row) =>
              canEdit && (
                <>
                  <PermissionGate permission="warehouse:write">
                    <Button
                      size="small"
                      variant="text"
                      color="primary"
                      disabled={busy}
                      onClick={() => setEditing(row)}
                    >
                      {t('编辑')}
                    </Button>
                  </PermissionGate>
                  <PermissionGate permission="warehouse:status">
                    <Popconfirm
                      disabled={busy || loading || row.is_default}
                      okButtonProps={{
                        danger: row.status === 'active',
                        loading: busy,
                        disabled: busy || loading || row.is_default,
                      }}
                      cancelButtonProps={{ disabled: busy }}
                      description={t('仓库：{{value0}}', { value0: row.name })}
                      title={
                        row.status === 'active'
                          ? t('停用后禁止新业务，已有订单仍可处理，确认停用？')
                          : t('确认启用仓库？')
                      }
                      onConfirm={() => mutate(() => setWarehouseStatus(row))}
                    >
                      <Button
                        size="small"
                        variant="text"
                        color={row.status === 'active' ? 'danger' : 'primary'}
                        loading={busy}
                        disabled={busy || loading || row.is_default}
                      >
                        {row.status === 'active' ? t('停用') : t('启用')}
                      </Button>
                    </Popconfirm>
                  </PermissionGate>
                  {!row.is_default && row.status === 'active' && (
                    <PermissionGate permission="warehouse:default">
                      <Popconfirm
                        disabled={busy || loading}
                        description={t('后续默认使用「{{value0}}」，已有订单仓库不变。', {
                          value0: row.name,
                        })}
                        okButtonProps={{ loading: busy, disabled: busy || loading }}
                        cancelButtonProps={{ disabled: busy }}
                        title={t('确认设为默认仓库？')}
                        onConfirm={() => mutate(() => setDefaultWarehouse(row.id))}
                      >
                        <Button
                          size="small"
                          variant="text"
                          color="primary"
                          loading={busy}
                          disabled={busy || loading}
                        >
                          {t('设为默认')}
                        </Button>
                      </Popconfirm>
                    </PermissionGate>
                  )}
                </>
              ),
          },
        ]}
        scroll={{ x: 672 }}
        tableProps={{ tableLayout: 'auto' }}
      />
      {editing !== undefined && (
        <BaseModal
          submitFormId={formId}
          sessionKey={editing?.id ?? 'new'}
          size="medium"
          mode="edit"
          submitting={busy}
          open
          title={editing ? t('编辑仓库') : t('新增仓库')}
          onRequestClose={() => {
            if (!busy) {
              setEditing(undefined)
            }
          }}
        >
          {error && (
            <Alert
              type="error"
              title={error}
            />
          )}
          <SchemaForm<WarehouseInput>
            formProps={{ id: formId }}
            disabled={busy}
            initialValues={editing ?? { code: '', name: '' }}
            onFinish={(values) => mutate(() => saveWarehouse(values, editing?.id), true)}
            columns={[
              {
                key: 'code',
                label: t('仓库编码'),
                element: <Input disabled={!!editing} />,
                rules: [{ required: true, whitespace: true, max: 64 }],
              },
              {
                key: 'name',
                label: t('仓库名称'),
                element: <Input />,
                rules: [{ required: true, whitespace: true, max: 200 }],
              },
            ]}
          />
        </BaseModal>
      )}
    </>
  )
}
