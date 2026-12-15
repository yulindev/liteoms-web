import { useAccess } from '../../../shared/access/access'
import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useId, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Form, Input, Select } from 'antd'

import { t } from '../../../shared/i18n'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { getRequestError } from '../../../shared/api/http-client'
import { warehouseOptions } from '../../warehouses/api/warehouse-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import { SKUPickerModal } from '../../products/components/SKUPickerModal'
import { listMappings, listStores, saveMapping, saveStore } from '../api/channel-api'
import type { Store, StoreInput, Mapping, MappingInput } from '../api/channel-api'

/** StoreEditor 的展示数据与交互回调，请求仍由所属业务管理。 */
interface StoreEditorProps {
  store?: Store
  warehouses: Warehouse[]
  onClose: () => void
  onSaved: () => void
}

/** 店铺编辑保留失败输入，并将已读版本用于乐观并发控制。 */
function StoreEditor({ store, warehouses, onClose, onSaved }: StoreEditorProps) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 表单、同步提交锁与服务端错误仅属于当前编辑会话。
  const [form] = Form.useForm<StoreInput>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  /** 更新完整配置；编码在创建后不可修改。 */
  async function submit(values: StoreInput) {
    if (lock.current) {
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await saveStore({ ...values, expected_version: store?.version }, store?.id)
      onSaved()
      onClose()
    } catch (failure) {
      setError(getRequestError(failure, t('保存失败，请检查配置；版本变化时请关闭后重新打开')))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <BaseModal
      submitFormId={formId}
      size="medium"
      mode="edit"
      submitting={busy}
      open
      title={store ? t('编辑店铺') : t('新建店铺')}
      closable={!busy}
      onRequestClose={() => {
        if (!busy) {
          onClose()
        }
      }}
    >
      {error && (
        <Alert
          type="error"
          title={error}
        />
      )}
      <SchemaForm<StoreInput>
        formProps={{ id: formId }}
        form={form}
        disabled={busy}
        initialValues={store ?? { code: '', name: '', status: 'active' }}
        onFinish={(values) => submit(values)}
        columns={[
          {
            key: 'code',
            label: t('店铺编码'),
            element: <Input disabled={!!store} />,
            rules: [
              {
                required: true,
                whitespace: true,
                max: 64,
                message: t('请填写 1～64 字的编码，不能包含首尾空白'),
              },
            ],
          },
          {
            key: 'name',
            label: t('店铺名称'),
            element: <Input />,
            rules: [{ required: true, whitespace: true, max: 200 }],
          },
          {
            key: 'warehouse_id',
            label: t('履约仓库'),
            element: (
              <Select
                className="w-full min-w-0"
                options={warehouses.map((row) => ({
                  value: row.id,
                  label: `${row.name}${row.status === 'inactive' ? t('（已停用）') : ''}`,
                }))}
              />
            ),
            rules: [{ required: true }],
          },
          {
            key: 'status',
            label: t('状态'),
            element: (
              <Select
                className="w-full min-w-0"
                options={[
                  { value: 'active', label: t('启用') },
                  { value: 'inactive', label: t('停用') },
                ]}
              />
            ),
            rules: [{ required: true }],
          },
        ]}
      />
    </BaseModal>
  )
}

/** MappingEditor 的展示数据与交互回调，请求仍由所属业务管理。 */
interface MappingEditorProps {
  storeId: number
  mapping?: Mapping
  onClose: () => void
  onSaved: () => void
}

/** 外部 SKU 编码不可变，选择内部 SKU 时复用商品模块的分页选择器。 */
function MappingEditor({ storeId, mapping, onClose, onSaved }: MappingEditorProps) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [form] = Form.useForm<MappingInput>()
  const [picking, setPicking] = useState(false)
  // 通过选择器赋值不触发表单的用户输入事件，单独登记选择变化。
  const [skuChanged, setSKUChanged] = useState(false)
  const [skuLabel, setSkuLabel] = useState(
    mapping ? `${mapping.sku_code} / ${mapping.sku_name}` : '',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  /** 保存映射并刷新所在表格；不会重写历史解析。 */
  async function submit(values: MappingInput) {
    if (lock.current) {
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await saveMapping(storeId, { ...values, expected_version: mapping?.version }, mapping?.id)
      onSaved()
      onClose()
    } catch (failure) {
      setError(getRequestError(failure, t('映射保存失败，请核对 SKU 和配置版本')))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <BaseModal
      submitFormId={formId}
      size="medium"
      mode="edit"
      submitting={busy}
      open
      title={mapping ? t('编辑 SKU 映射') : t('新建 SKU 映射')}
      closable={!busy}
      onRequestClose={() => {
        if (!busy) {
          onClose()
        }
      }}
    >
      {error && (
        <Alert
          type="error"
          title={error}
        />
      )}
      <SchemaForm<MappingInput>
        formProps={{ id: formId }}
        form={form}
        disabled={busy}
        initialValues={mapping ?? { external_sku_code: '' }}
        onFinish={(values) => submit(values)}
        columns={[
          {
            key: 'external_sku_code',
            label: t('外部 SKU 编码（区分大小写）'),
            element: <Input disabled={!!mapping} />,
            rules: [{ required: true, whitespace: true, max: 128 }],
          },
          {
            key: 'sku_id',
            label: t('内部 SKU ID'),
            element: (
              <Input
                readOnly
                addonAfter={
                  <Button
                    disabled={busy}
                    onClick={() => setPicking(true)}
                  >
                    {t('选择 SKU')}
                  </Button>
                }
              />
            ),
            rules: [{ required: true, message: t('请选择内部 SKU') }],
          },
        ]}
      />
      <p data-page-dirty={skuChanged ? 'true' : undefined}>{skuLabel}</p>
      {picking && (
        <SKUPickerModal
          onClose={() => setPicking(false)}
          onSelect={(sku) => {
            setSKUChanged(true)
            form.setFieldValue('sku_id', sku.id)
            setSkuLabel(`${sku.sku_code} / ${sku.name}`)
            setPicking(false)
          }}
        />
      )}
    </BaseModal>
  )
}

/** 店铺映射列表独立分页，修改映射后历史任务仍按其保存的解析执行。 */
function MappingList({ store, onClose }: { store: Store; onClose: () => void }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [query, setQuery] = useState({ page: 1, pageSize: 20, keyword: '' })
  const [rows, setRows] = useState<Mapping[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editor, setEditor] = useState<{ mapping?: Mapping }>()
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listMappings(store.id, query.page, query.pageSize, query.keyword, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('映射加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [store.id, query, revision])
  return (
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('{{value0}} · SKU 映射', { value0: store.name })}
      onRequestClose={onClose}
    >
      <Alert
        type="info"
        title={t('配置变更只影响新解析。历史任务需要先预览并明确重新解析，才使用新的映射和仓库。')}
      />
      <SearchTable<Mapping, { keyword?: string }>
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}
        container="plain"
        options={{ columnSettings: true }}
        tableKey="ChannelStoresPage-0"
        rowKey="id"
        dataSource={rows}

        loading={loading}
        error={error}

        onRefresh={() => setRevision((value) => value + 1)}
        onSearch={(values) => setQuery({ ...query, keyword: values.keyword ?? '', page: 1 })}
        searchColumns={[
          {
            key: 'keyword',
            label: t('外部 / 内部 SKU'),
            element: <Input allowClear />,
            rules: [{ max: 128 }],
          },
        ]}
        header={{
          actions: (
            <PermissionGate permission="channel:mapping-write">
              <Button
                type="primary"
                onClick={() => setEditor({})}
              >
                {t('新建映射')}
              </Button>
            </PermissionGate>
          ),
        }}
        columns={[
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'external_sku_code',
            title: t('外部 SKU'),
            dataIndex: 'external_sku_code',
          },
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'sku_code',
            title: t('内部 SKU'),
            dataIndex: 'sku_code',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'sku_name',
            title: t('规格'),
            dataIndex: 'sku_name',
          },
          { width: 120, key: 'version', title: t('版本'), dataIndex: 'version' },
          {
            width: 128,
            key: 'actions',
            title: t('操作'),
            render: (_, row) => (
              <PermissionGate permission="channel:mapping-write">
                <Button
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setEditor({ mapping: row })}
                >
                  {t('编辑映射')}
                </Button>
              </PermissionGate>
            ),
          },
        ]}
        scroll={{ x: 768 }}
        tableProps={{ tableLayout: 'auto' }}
      />
      {editor && (
        <MappingEditor
          storeId={store.id}
          mapping={editor.mapping}
          onClose={() => setEditor(undefined)}
          onSaved={() => setRevision((value) => value + 1)}
        />
      )}
    </BaseDrawer>
  )
}

/** 渠道配置入口仅管理员可见，服务端逐接口重复鉴权。 */
export function ChannelStoresPage() {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()
  const { can } = useAccess()
  const canMaintainStore = can('channel:store-write')

  const [query, setQuery] = useState({ page: 1, pageSize: 20, keyword: '' })
  const [rows, setRows] = useState<Store[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [optionsError, setOptionsError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editor, setEditor] = useState<{ store?: Store }>()
  const [mappingStore, setMappingStore] = useState<Store>()
  useEffect(() => {
    if (!canMaintainStore) {
      return
    }
    const controller = new AbortController()
    void warehouseOptions(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setWarehouses(result)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setOptionsError(getRequestError(failure, t('仓库加载失败，请刷新页面')))
        }
      })
    return () => controller.abort()
  }, [canMaintainStore])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listStores(query.page, query.pageSize, query.keyword, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('店铺加载失败')))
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
      <SearchTable<Store, { keyword?: string }>
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}
        options={{ columnSettings: true }}
        tableKey="ChannelStoresPage-1"
        scroll={{ x: 1100 }}
        rowKey="id"
        dataSource={rows}

        loading={loading}
        error={error ?? optionsError}

        onRefresh={() => setRevision((value) => value + 1)}
        onSearch={(values) => setQuery({ ...query, keyword: values.keyword ?? '', page: 1 })}
        searchColumns={[
          {
            key: 'keyword',
            label: t('编码 / 名称'),
            element: <Input allowClear />,
            rules: [{ max: 128 }],
          },
        ]}
        header={{
          actions: (
            <PermissionGate permission="channel:store-write">
              <Button
                type="primary"
                disabled={!!optionsError}
                onClick={() => setEditor({})}
              >
                {t('新建店铺')}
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
            minWidth: 140,
            className: '[overflow-wrap:anywhere]',
            key: 'column-2',
            title: t('渠道'),
            render: () => t('模拟渠道'),
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'warehouse_name',
            title: t('仓库'),
            dataIndex: 'warehouse_name',
          },
          {
            minWidth: 130,
            className: '[overflow-wrap:anywhere]',
            key: 'column-4',
            title: t('状态'),
            render: (_, row) => (row.status === 'active' ? t('启用') : t('停用')),
          },
          { width: 120, key: 'version', title: t('版本'), dataIndex: 'version' },
          {
            key: 'actions',
            fixed: 'right' as const,
            width: 168,
            className: 'whitespace-nowrap',
            title: t('操作'),
            render: (_, row) => (
              <>
                <PermissionGate permission="channel:store-write">
                  <Button
                    size="small"
                    variant="text"
                    color="primary"
                    disabled={!!optionsError}
                    onClick={() => setEditor({ store: row })}
                  >
                    {t('编辑')}
                  </Button>
                </PermissionGate>
                <Button
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setMappingStore(row)}
                >
                  {t('SKU 映射')}
                </Button>
              </>
            ),
          },
        ]}
        tableProps={{ tableLayout: 'auto' }}
      />
      {editor && (
        <StoreEditor
          store={editor.store}
          warehouses={warehouses}
          onClose={() => setEditor(undefined)}
          onSaved={() => setRevision((value) => value + 1)}
        />
      )}
      {mappingStore && (
        <MappingList
          store={mappingStore}
          onClose={() => {
            setMappingStore(undefined)
            setRevision((value) => value + 1)
          }}
        />
      )}
    </>
  )
}
