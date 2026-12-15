import { encodeQuery } from '../../../shared/utils/query-search'
import { WarehouseSelect } from '../../warehouses/components/WarehouseSelect'
import { PermissionGate } from '../../../shared/access/PermissionGate'
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons'
import { useId, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Form, Input, Select, Tabs, Tooltip } from 'antd'

import { formatDateTime } from '../../../shared/i18n/format'
import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { useDurableMutation } from '../../../shared/hooks/use-durable-mutation'
import { getRequestError } from '../../../shared/api/http-client'
import { storeOptions } from '../../channels/api/channel-api'
import type { Store } from '../../channels/api/channel-api'
import {
  getImportSample,
  listImportItems,
  listJobs,
  parseImportFile,
  parsePendingImport,
  writeImport,
} from '../api/import-api'
import type { ImportItem, ImportQuery, ImportResult, ImportWrite, Job } from '../api/import-api'
import { ImportItemModal, ITEM_LABELS } from '../components/ImportItemModal'

/** 文件与请求统一限制为 2 MiB，提交正文额外检查请求包装后的体积。 */
const MAX_FILE_BYTES = 2 * 1024 * 1024

/** SubmitImportModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface SubmitImportModalProps {
  stores: Store[]
  busy: boolean
  error?: string
  onClose: () => void
  onSubmit: (input: ImportWrite) => Promise<boolean>
}

/** 导入表单读取本地 JSON，错误保留用户原文，不把上传逻辑放入公共表单。 */
function SubmitImportModal({ stores, busy, error, onClose, onSubmit }: SubmitImportModalProps) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [form] = Form.useForm<{ store_id: number; content: string }>()
  const [filename, setFilename] = useState('manual.json')
  // 文件读取后通过接口赋值，不触发 Form.onValuesChange，需要额外标记草稿。
  const [fileChanged, setFileChanged] = useState(false)
  const [localError, setLocalError] = useState<string>()
  /** File.text 读取失败时保留原草稿，超限文件不进入解析与上传。 */
  async function readFile(file?: File) {
    if (!file) {
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setLocalError(t('JSON 文件不能超过 2 MiB'))
      return
    }
    try {
      const text = await file.text()
      parseImportFile(JSON.parse(text))
      setFileChanged(true)
      form.setFieldValue('content', text)
      setFilename(file.name.slice(0, 200))
      setLocalError(undefined)
    } catch {
      setLocalError(t('文件内容必须是合法 JSON，包含 1～100 张订单的 orders 数组'))
    }
  }
  /** 先检查文件结构，明细业务错误交给后端逐项报告。 */
  async function submit(values: { store_id: number; content: string }) {
    try {
      const orders = parseImportFile(JSON.parse(values.content))
      const input: ImportWrite = {
        kind: 'submit',
        body: { request_id: crypto.randomUUID(), store_id: values.store_id, filename, orders },
      }
      if (new Blob([JSON.stringify(input.body)]).size > MAX_FILE_BYTES) {
        setLocalError(t('完整提交内容不能超过 2 MiB，请减少订单数量'))
        return
      }
      setLocalError(undefined)
      if (await onSubmit(input)) {
        onClose()
      }
    } catch (failure) {
      setLocalError(failure instanceof Error ? failure.message : t('JSON 解析失败'))
    }
  }
  return (
    <BaseDrawer
      submitFormId={formId}
      size="extraLarge"
      mode="edit"
      submitting={busy}
      open
      title={t('导入模拟渠道订单')}
      closable={!busy}
      onRequestClose={() => {
        if (!busy) {
          onClose()
        }
      }}
    >
      <Alert
        type="info"
        title={t(
          '最多 100 张订单，每单最多 50 行，仅接收 new 状态和 CNY 整数分金额。结构错误整批拒绝，业务错误逐项记录。',
        )}
      />
      {(localError || error) && (
        <Alert
          type="error"
          title={localError ?? error}
        />
      )}
      <p data-page-dirty={fileChanged ? 'true' : undefined}>
        <label>
          {t('读取 JSON 文件')}
          <input
            aria-label={t('JSON 文件')}
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(event) => void readFile(event.target.files?.[0])}
          />
        </label>
      </p>
      <SchemaForm<{ store_id: number; content: string }>
        formProps={{ id: formId }}
        form={form}
        disabled={busy}
        initialValues={{ content: '' }}
        onFinish={(values) => submit(values)}
        columns={[
          {
            key: 'store_id' as const,
            label: t('导入店铺'),
            element: (
              <Select
                className="w-full min-w-0"
                options={stores
                  .filter((store) => store.status === 'active')
                  .map((store) => ({
                    value: store.id,
                    label: `${store.name} · ${store.warehouse_name}`,
                  }))}
              />
            ),
            rules: [{ required: true }],
          },
          {
            key: 'content',
            label: t('JSON 内容'),
            element: <Input.TextArea rows={16} />,
            rules: [{ required: true, whitespace: true }],
          },
        ]}
      />
    </BaseDrawer>
  )
}

/** ImportItemsTable 的展示数据与交互回调，请求仍由所属业务管理。 */
interface ImportItemsTableProps {
  search?: string
  onQueryChange?: (search: string) => void
  stores: Store[]
  jobId?: number
  revision: number
  onSelect: (id: number) => void
}

/** 任务项列表可用于指定任务和跨任务定位，活跃项每三秒刷新，页面卸载即停止。 */
function ImportItemsTable({
  stores,
  jobId,
  revision,
  onSelect,
  onQueryChange,
  search = '',
}: ImportItemsTableProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [searchForm] = Form.useForm<Omit<ImportQuery, 'page' | 'pageSize' | 'job_id'>>()
  const appliedSearch = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (jobId || appliedSearch.current === search) {
      return
    }
    const initial = appliedSearch.current === undefined
    appliedSearch.current = search
    if (initial && !search) {
      return
    }
    const params = new URLSearchParams(search)
    const warehouse = Number(params.get('warehouse_id'))
    const filter: ImportQuery = {
      page: 1,
      pageSize: 20,
      attention: params.get('attention') === 'true' ? 'true' : undefined,
      warehouse_id: warehouse > 0 && Number.isSafeInteger(warehouse) ? warehouse : undefined,
      external_order_no: params.get('external_order_no') ?? undefined,
      store_id: Number(params.get('store_id')) > 0 ? Number(params.get('store_id')) : undefined,
      status: Object.hasOwn(ITEM_LABELS, params.get('status') ?? '')
        ? (params.get('status') as ImportQuery['status'])
        : undefined,
    }
    setQuery(filter)
    searchForm.resetFields()
    searchForm.setFieldsValue(filter)
  }, [search, searchForm, jobId])
  const [query, setQuery] = useState<ImportQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<ImportItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [tick, setTick] = useState(0)
  const active = rows.some((item) => ['pending', 'processing', 'retry_wait'].includes(item.status))
  useEffect(() => {
    if (!active) {
      return
    }
    const timer = window.setInterval(() => setTick((value) => value + 1), 3000)
    return () => window.clearInterval(timer)
  }, [active])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listImportItems({ ...query, job_id: jobId }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('导入项加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [query, jobId, revision, tick])
  return (
    <SearchTable<ImportItem, Omit<ImportQuery, 'page' | 'pageSize' | 'job_id'>>
      pagination={{
        current: query.page,
        pageSize: query.pageSize,
        total: total,
        onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
      }}
      options={{ columnSettings: true }}
      tableKey="ImportsPage-0"
      rowKey="id"
      dataSource={rows}

      loading={loading}
      error={error}

      scroll={{ x: 1478 }}

      onRefresh={() => setTick((value) => value + 1)}
      onSearch={(values) => {
        setQuery({ ...values, page: 1, pageSize: query.pageSize })
        if (!jobId && onQueryChange) {
          const next = encodeQuery({ ...values })
          appliedSearch.current = next
          onQueryChange(next)
        }
      }}
      searchProps={{ form: searchForm }}
      searchColumns={[
        {
          key: 'attention',
          label: t('dash.attention'),
          element: (
            <Select
              allowClear
              options={[{ value: 'true', label: t('dash.attention') }]}
            />
          ),
        },
        {
          key: 'warehouse_id',
          label: t('dash.warehouse'),
          element: <WarehouseSelect />,
        },
        {
          key: 'status',
          label: t('执行状态'),
          element: (
            <Select
              allowClear
              className="w-full min-w-0"
              options={Object.entries(ITEM_LABELS).map(([value, label]) => ({
                value,
                label: t(label),
              }))}
            />
          ),
        },
        ...(!jobId
          ? [
              {
                key: 'store_id' as const,
                label: t('店铺'),
                element: (
                  <Select
                    allowClear
                    className="w-full min-w-0"
                    options={stores.map((store) => ({ value: store.id, label: store.name }))}
                  />
                ),
              },
              {
                key: 'external_order_no' as const,
                label: t('外部单号（精确）'),
                element: <Input allowClear />,
                rules: [{ max: 128 }],
              },
            ]
          : []),
      ]}
      columns={[
        {
          width: 200,
          key: 'column-0',
          title: t('项 ID / 任务 ID'),
          render: (_, row) => `${row.id} / ${row.job_id}`,
        },
        {
          minWidth: 180,
          className: '[overflow-wrap:anywhere]',
          key: 'store_name',
          title: t('店铺'),
          dataIndex: 'store_name',
        },
        {
          minWidth: 220,
          className: '[overflow-wrap:anywhere]',
          key: 'external_order_no',
          title: t('外部单号'),
          dataIndex: 'external_order_no',
        },
        {
          minWidth: 130,
          className: '[overflow-wrap:anywhere]',
          key: 'column-3',
          title: t('状态'),
          render: (_, row) => t(ITEM_LABELS[row.status]),
        },
        {
          width: 120,
          key: 'column-4',
          title: t('轮次 / 尝试'),
          render: (_, row) => `${row.round_number} / ${row.attempt_count}`,
        },
        {
          minWidth: 140,
          className: '[overflow-wrap:anywhere]',
          key: 'column-5',
          title: t('错误码'),
          render: (_, row) => row.failure.code,
        },
        {
          minWidth: 240,
          className: '[overflow-wrap:anywhere]',
          key: 'column-6',
          title: t('错误说明'),
          render: (_, row) => row.failure.message,
        },
        { width: 120, key: 'order_id', title: t('内部订单 ID'), dataIndex: 'order_id' },
        {
          key: 'actions',
          fixed: 'right' as const,
          width: 128,
          className: 'whitespace-nowrap',
          title: t('操作'),
          render: (_, row) => (
            <Button
              size="small"
              variant="text"
              color="primary"
              onClick={() => onSelect(row.id)}
            >
              {t('详情 / 处理')}
            </Button>
          ),
        },
      ]}
      tableProps={{ tableLayout: 'auto' }}
    />
  )
}

/** 导入任务和异常恢复共用同账号的持久化请求，未知结果只能确认原操作。 */
export function ImportsPage({
  username,
  search = '',
  onQueryChange,
}: {
  username: string
  search?: string
  onQueryChange?: (search: string) => void
}) {
  const [activeTab, setActiveTab] = useState(search ? 'items' : 'jobs')
  useEffect(() => {
    if (!search) {
      return
    }
    setActiveTab('items')
    const item = Number(new URLSearchParams(search).get('item_id'))
    if (Number.isSafeInteger(item) && item > 0) {
      setItemId(item)
    }
  }, [search])
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [stores, setStores] = useState<Store[]>([])
  const [optionsError, setOptionsError] = useState<string>()
  const [query, setQuery] = useState<ImportQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Job[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [creating, setCreating] = useState(false)
  const [jobId, setJobId] = useState<number>()
  const [itemId, setItemId] = useState<number>()
  const [feedback, setFeedback] = useState<string>()
  const mutation = useDurableMutation<ImportWrite, ImportResult>({
    storageKey: `liteoms.imports.v1:${username}`,
    parse: parsePendingImport,
    execute: writeImport,
    onSuccess: (result) => {
      setFeedback(
        result.kind === 'submit'
          ? t('导入任务 #{{value0}} 已建立，后台将逐项处理。', { value0: result.id })
          : t('导入项 #{{value0}} 已进入第 {{value1}} 轮。', {
              value0: result.item_id,
              value1: result.round_number,
            }),
      )
      setRevision((value) => value + 1)
    },
  })
  const active = rows.some((job) => job.pending + job.processing + job.retry_wait > 0)
  useEffect(() => {
    if (!active) {
      return
    }
    const timer = window.setInterval(() => setRevision((value) => value + 1), 3000)
    return () => window.clearInterval(timer)
  }, [active])
  useEffect(() => {
    const controller = new AbortController()
    void storeOptions(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setStores(value)
          setOptionsError(undefined)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setOptionsError(getRequestError(failure, t('店铺加载失败，请刷新页面')))
        }
      })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listJobs(query, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('任务加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [query, revision])
  /** 仅下载虚构样例；对象 URL 在下载触发后释放。 */
  async function downloadSample() {
    try {
      const sample = await getImportSample()
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = 'mock-orders.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (failure) {
      setError(getRequestError(failure, t('样例下载失败')))
    }
  }
  return (
    <>
      {feedback && (
        <Alert
          type="success"
          title={feedback}
        />
      )}
      {mutation.error && (
        <Alert
          type="error"
          title={mutation.error}
        />
      )}
      {mutation.pending && (
        <Alert
          type="warning"
          title={t('有一笔导入操作结果待确认')}
          action={
            <Button
              aria-label={t('确认原操作结果')}
              loading={mutation.busy}
              onClick={() => {
                if (mutation.pending) {
                  void mutation.submit(mutation.pending)
                }
              }}
            >
              {t('确认原操作结果')}
            </Button>
          }
        />
      )}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        styles={{ header: { flexWrap: 'wrap', rowGap: 8 } }}
        tabBarExtraContent={{
          right: (
            <div
              className="flex flex-wrap items-center justify-end gap-2"
              data-import-actions="true"
            >
              <Tooltip title={t('下载样例')}>
                <Button
                  size="small"
                  icon={<DownloadOutlined />}
                  aria-label={t('下载样例')}
                  onClick={() => void downloadSample()}
                >
                  {t('imports.sample')}
                </Button>
              </Tooltip>
              <PermissionGate permission="import:submit">
                <Button
                  type="primary"
                  size="small"
                  icon={<UploadOutlined />}
                  aria-label={t('导入 JSON')}
                  disabled={mutation.busy || !!mutation.pending || !!optionsError}
                  onClick={() => {
                    mutation.setError(undefined)
                    setCreating(true)
                  }}
                >
                  {t('imports.import')}
                </Button>
              </PermissionGate>
            </div>
          ),
        }}
        items={[
          {
            key: 'jobs',
            label: t('导入任务'),
            children: (
              <SearchTable<Job, { store_id?: number }>
                pagination={{
                  current: query.page,
                  pageSize: query.pageSize,
                  total: total,
                  onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
                }}
                options={{ columnSettings: true }}
                tableKey="ImportsPage-1"
                scroll={{ x: 1388 }}
                rowKey="id"
                dataSource={rows}

                loading={loading}
                error={error ?? optionsError}

                onRefresh={() => setRevision((value) => value + 1)}
                onSearch={(values) => setQuery({ ...values, page: 1, pageSize: query.pageSize })}
                searchColumns={[
                  {
                    key: 'store_id' as const,
                    label: t('店铺'),
                    element: (
                      <Select
                        allowClear
                        className="w-full min-w-0"
                        options={stores.map((store) => ({ value: store.id, label: store.name }))}
                      />
                    ),
                  },
                ]}
                columns={[
                  { width: 120, key: 'id', title: t('任务 ID'), dataIndex: 'id' },
                  {
                    minWidth: 180,
                    className: '[overflow-wrap:anywhere]',
                    key: 'store_name',
                    title: t('店铺'),
                    dataIndex: 'store_name',
                  },
                  {
                    minWidth: 180,
                    className: '[overflow-wrap:anywhere]',
                    key: 'filename',
                    title: t('文件名'),
                    dataIndex: 'filename',
                  },
                  {
                    minWidth: 200,
                    className: '[overflow-wrap:anywhere]',
                    key: 'column-3',
                    title: t('总数 / 成功'),
                    render: (_, row) => `${row.total} / ${row.succeeded}`,
                  },
                  {
                    minWidth: 200,
                    className: '[overflow-wrap:anywhere]',
                    key: 'column-4',
                    title: t('待处理 / 执行 / 自动重试'),
                    render: (_, row) => `${row.pending} / ${row.processing} / ${row.retry_wait}`,
                  },
                  {
                    minWidth: 200,
                    className: '[overflow-wrap:anywhere]',
                    key: 'column-5',
                    title: t('阻塞 / 失败'),
                    render: (_, row) => `${row.blocked} / ${row.failed}`,
                  },
                  {
                    minWidth: 180,
                    className: '[overflow-wrap:anywhere]',
                    key: 'column-6',
                    title: t('提交时间'),
                    render: (_, row) => formatDateTime(row.created_at),
                  },
                  {
                    key: 'actions',
                    fixed: 'right' as const,
                    width: 128,
                    className: 'whitespace-nowrap',
                    title: t('操作'),
                    render: (_, row) => (
                      <Button
                        size="small"
                        variant="text"
                        color="primary"
                        onClick={() => setJobId(row.id)}
                      >
                        {t('查看明细')}
                      </Button>
                    ),
                  },
                ]}
                tableProps={{ tableLayout: 'auto' }}
              />
            ),
          },
          {
            key: 'items',
            label: t('全部导入项 / 异常定位'),
            children: (
              <ImportItemsTable
                search={search}
                onQueryChange={onQueryChange}
                stores={stores}
                revision={revision}
                onSelect={setItemId}
              />
            ),
          },
        ]}
      />
      {creating && (
        <SubmitImportModal
          stores={stores}
          busy={mutation.busy}
          error={mutation.error}
          onClose={() => setCreating(false)}
          onSubmit={mutation.submit}
        />
      )}
      {jobId && (
        <BaseDrawer
          size="extraLarge"
          mode="view"
          open
          title={t('导入任务 #{{value0}}', { value0: jobId })}
          onRequestClose={() => setJobId(undefined)}
        >
          <ImportItemsTable
            key={jobId}
            stores={stores}
            jobId={jobId}
            revision={revision}
            onSelect={setItemId}
          />
        </BaseDrawer>
      )}
      {itemId && (
        <ImportItemModal
          key={itemId}
          itemId={itemId}
          busy={mutation.busy || !!mutation.pending}
          error={mutation.error}
          onClose={() => setItemId(undefined)}
          onSubmit={mutation.submit}
        />
      )}
    </>
  )
}
