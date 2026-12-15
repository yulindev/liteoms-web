import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useId, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Descriptions, Form, Input, Space, Spin, Tabs } from 'antd'

import { formatDateTime } from '../../../shared/i18n/format'
import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { formatMoney } from '../../../shared/utils/money'
import { OrderDetailModal } from '../../orders/components/OrderDetailModal'
import {
  getExternalOrder,
  getResolutionPreview,
  listResolutions,
} from '../../channels/api/channel-api'
import type { ExternalDetail, Resolution, ResolutionPreview } from '../../channels/api/channel-api'
import { getImportItem, listAttempts, listImportActions } from '../api/import-api'
import type { Attempt, ImportAction, ItemDetail, ImportWrite } from '../api/import-api'

/** 状态文本保持错误与执行状态分离。 */
export const ITEM_LABELS = {
  pending: '等待处理',
  processing: '处理中',
  retry_wait: '等待自动重试',
  blocked: '业务阻塞',
  failed: '失败',
  succeeded: '成功',
}

/** 展示不可变解析中的内部 SKU、成交价、映射依据和仓库。 */
function ResolutionView({ resolution }: { resolution: Resolution | null }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  return resolution ? (
    <>
      <Descriptions
        items={[
          {
            key: 'id',
            label: t('解析 ID / 版本'),
            children: `${resolution.id || t('待保存')} / ${resolution.version}`,
          },
          { key: 'warehouse', label: t('仓库 ID'), children: resolution.warehouse_id },
          { key: 'config', label: t('店铺配置版本'), children: resolution.store_version },
          { key: 'actor', label: t('执行身份'), children: resolution.actor_key },
          { key: 'reason', label: t('原因'), children: resolution.reason },
        ]}
      />
      <SearchTable
        container="plain"
        header={false}
        options={false}
        rowKey="sku_id"
        defaultSize="small"
        pagination={false}
        dataSource={resolution.plan.items}
        columns={[
          { width: 120, key: 'sku_id', title: t('内部 SKU ID'), dataIndex: 'sku_id' },
          { width: 120, key: 'quantity', title: t('数量'), dataIndex: 'quantity' },
          {
            width: 120,
            key: 'column-2',
            title: t('成交价（元）'),
            render: (_, row) => formatMoney(row.price),
          },
        ]}
        scroll={{ x: 360 }}
        tableProps={{ tableLayout: 'auto' }}
      />
      <SearchTable
        container="plain"
        header={false}
        options={false}
        rowKey="external_sku_code"
        defaultSize="small"
        pagination={false}
        dataSource={resolution.mappings}
        columns={[
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'external_sku_code',
            title: t('外部 SKU'),
            dataIndex: 'external_sku_code',
          },
          { width: 120, key: 'mapping_id', title: t('映射 ID'), dataIndex: 'mapping_id' },
          {
            width: 120,
            key: 'mapping_version',
            title: t('映射版本'),
            dataIndex: 'mapping_version',
          },
          { width: 120, key: 'sku_id', title: t('内部 SKU ID'), dataIndex: 'sku_id' },
        ]}
        scroll={{ x: 530 }}
        tableProps={{ tableLayout: 'auto' }}
      />
    </>
  ) : (
    <Alert
      type="info"
      title={t('尚未形成有效解析')}
    />
  )
}

/** 原始外部事实与全部解析版本可追溯，JSON 以纯文本显示。 */
function ExternalFacts({ externalId }: { externalId: number }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [detail, setDetail] = useState<ExternalDetail>()
  const [rows, setRows] = useState<Resolution[]>([])
  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void Promise.all([
      getExternalOrder(externalId, controller.signal),
      listResolutions(externalId, query.page, query.pageSize, controller.signal),
    ])
      .then(([value, page]) => {
        if (!controller.signal.aborted) {
          setDetail(value)
          setRows(page.items)
          setTotal(page.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('外部事实加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [externalId, query])
  return (
    <>
      {error && (
        <Alert
          type="error"
          title={error}
        />
      )}
      {detail && (
        <>
          <TypographyBlock title={t('当前解析')}>
            <ResolutionView resolution={detail.current_resolution} />
          </TypographyBlock>
          <details>
            <summary>{t('首次原始事实')}</summary>
            <pre className="whitespace-pre-wrap wrap-anywhere">
              {JSON.stringify(detail.raw_payload, null, 2)}
            </pre>
          </details>
          <details>
            <summary>{t('规范化事实')}</summary>
            <pre className="whitespace-pre-wrap wrap-anywhere">
              {JSON.stringify(detail.normalized_payload, null, 2)}
            </pre>
          </details>
        </>
      )}
      <SearchTable<Resolution, object>
        container="plain"
        rowKey="id"
        loading={loading}
        dataSource={rows}

        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ page, pageSize }),
        }}

        columns={[
          { width: 120, key: 'id', title: t('解析 ID'), dataIndex: 'id' },
          { width: 120, key: 'version', title: t('版本'), dataIndex: 'version' },
          { width: 120, key: 'warehouse_id', title: t('仓库 ID'), dataIndex: 'warehouse_id' },
          { width: 120, key: 'store_version', title: t('配置版本'), dataIndex: 'store_version' },
          {
            minWidth: 240,
            className: '[overflow-wrap:anywhere]',
            key: 'reason',
            title: t('原因'),
            dataIndex: 'reason',
          },
          {
            minWidth: 140,
            className: '[overflow-wrap:anywhere]',
            key: 'actor_key',
            title: t('身份'),
            dataIndex: 'actor_key',
          },
        ]}
        tableProps={{
          tableLayout: 'auto',
          expandable: { expandedRowRender: (row) => <ResolutionView resolution={row} /> },
        }}
        scroll={{ x: 860 }}
      />
    </>
  )
}

/** 局部内容标题，避免业务弹框堆叠大字号。 */
function TypographyBlock({ title, children }: { title: string; children: React.ReactNode }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()
  return (
    <section>
      <h4>{title}</h4>
      {children}
    </section>
  )
}

/** 执行历史与人工操作分别分页；摘要条数不会截断追溯能力。 */
function ExecutionHistory({ itemId, kind }: { itemId: number; kind: 'attempts' | 'actions' }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [actions, setActions] = useState<ImportAction[]>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    const load =
      kind === 'attempts'
        ? listAttempts(itemId, query.page, query.pageSize, controller.signal).then((result) => {
            if (!controller.signal.aborted) {
              setAttempts(result.items)
              setTotal(result.total)
            }
          })
        : listImportActions(itemId, query.page, query.pageSize, controller.signal).then(
            (result) => {
              if (!controller.signal.aborted) {
                setActions(result.items)
                setTotal(result.total)
              }
            },
          )
    void load
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('历史加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [itemId, kind, query, revision])
  const common = {
    rowKey: 'id',
    loading,
    error,
    pagination: {
      current: query.page,
      pageSize: query.pageSize,
      total,
      onChange: (page: number, pageSize: number) => setQuery({ page, pageSize }),
    },
    onRefresh: () => setRevision((value) => value + 1),
  }
  return kind === 'attempts' ? (
    <SearchTable<Attempt, object>
      container="plain"
      {...common}
      dataSource={attempts}
      columns={[
        { width: 120, key: 'round_number', title: t('轮次'), dataIndex: 'round_number' },
        { width: 120, key: 'resolution_id', title: t('解析 ID'), dataIndex: 'resolution_id' },
        {
          minWidth: 130,
          className: '[overflow-wrap:anywhere]',
          key: 'status',
          title: t('状态'),
          dataIndex: 'status',
        },
        {
          minWidth: 140,
          className: '[overflow-wrap:anywhere]',
          key: 'column-3',
          title: t('错误码 / 阶段'),
          render: (_, row) => `${row.failure.code} / ${row.failure.stage}`,
        },
        {
          minWidth: 240,
          className: '[overflow-wrap:anywhere]',
          key: 'column-4',
          title: t('说明'),
          render: (_, row) => row.failure.message,
        },
        {
          minWidth: 140,
          className: '[overflow-wrap:anywhere]',
          key: 'column-5',
          title: t('开始'),
          render: (_, row) => formatDateTime(row.started_at),
        },
        {
          minWidth: 140,
          className: '[overflow-wrap:anywhere]',
          key: 'column-6',
          title: t('结束'),
          render: (_, row) => (row.finished_at ? formatDateTime(row.finished_at) : t('执行中')),
        },
      ]}
      scroll={{ x: 1030 }}
      tableProps={{ tableLayout: 'auto' }}
    />
  ) : (
    <SearchTable<ImportAction, object>
      container="plain"
      {...common}
      dataSource={actions}
      columns={[
        {
          minWidth: 140,
          className: '[overflow-wrap:anywhere]',
          key: 'actions',
          title: t('操作'),
          render: (_, row) => (row.type === 'retry' ? t('原解析重试') : t('重新解析')),
        },
        {
          minWidth: 140,
          className: '[overflow-wrap:anywhere]',
          key: 'actor_key',
          title: t('执行身份'),
          dataIndex: 'actor_key',
        },
        {
          minWidth: 240,
          className: '[overflow-wrap:anywhere]',
          key: 'reason',
          title: t('原因'),
          dataIndex: 'reason',
        },
        {
          minWidth: 140,
          className: '[overflow-wrap:anywhere]',
          key: 'column-3',
          title: t('旧 / 新解析'),
          render: (_, row) =>
            `${row.old_resolution_id ?? t('无')} / ${row.new_resolution_id ?? t('无')}`,
        },
        { width: 120, key: 'request_id', title: t('请求标识'), dataIndex: 'request_id' },
        {
          minWidth: 180,
          className: '[overflow-wrap:anywhere]',
          key: 'column-5',
          title: t('时间'),
          render: (_, row) => formatDateTime(row.created_at),
        },
      ]}
      scroll={{ x: 960 }}
      tableProps={{ tableLayout: 'auto' }}
    />
  )
}

/** RecoveryModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface RecoveryModalProps {
  item: ItemDetail
  kind: 'retry' | 'reparse'
  busy: boolean
  error?: string
  onClose: () => void
  onSubmit: (input: ImportWrite) => Promise<boolean>
}

/** 恢复动作独立弹框；重新解析先展示预览并绑定配置指纹与当前解析 ID。 */
function RecoveryModal({ item, kind, busy, error, onClose, onSubmit }: RecoveryModalProps) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 已展示的预览保持不可变，激活页面不能静默更换待确认的计划。
  const previewLoaded = useRef(false)
  const [preview, setPreview] = useState<ResolutionPreview>()
  const [current, setCurrent] = useState<ExternalDetail>()
  const [loadError, setLoadError] = useState<string>()
  const [form] = Form.useForm<{ reason: string }>()
  useEffect(() => {
    if (previewLoaded.current || kind !== 'reparse' || !item.external_order_id) {
      return
    }
    const controller = new AbortController()
    void Promise.all([
      getResolutionPreview(item.external_order_id, controller.signal),
      getExternalOrder(item.external_order_id, controller.signal),
    ])
      .then(([value, old]) => {
        if (!controller.signal.aborted) {
          previewLoaded.current = true
          setPreview(value)
          setCurrent(old)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(getRequestError(failure, t('无法解析，请先修复店铺、仓库和 SKU 映射')))
        }
      })
    return () => controller.abort()
  }, [kind, item.external_order_id])
  return (
    <BaseDrawer
      submitFormId={formId}
      size="extraLarge"
      mode="edit"
      submitting={busy}
      open
      title={kind === 'retry' ? t('沿用原解析重试') : t('预览并重新解析')}
      closable={!busy}
      onRequestClose={() => {
        if (!busy) {
          onClose()
        }
      }}
    >
      <Alert
        type="warning"
        title={
          kind === 'retry'
            ? t('沿用解析 {{value0}}，开启新的执行轮次。请先修复库存、商品或服务故障。', {
                value0: item.resolution_id ?? t('尚未形成'),
              })
            : t('重新解析将使用当前仓库和 SKU 映射。请核对以下变化后确认。')
        }
      />
      {(loadError || error) && (
        <Alert
          type="error"
          title={loadError ?? error}
        />
      )}
      {kind === 'reparse' &&
        (!preview ? (
          !loadError && <Spin />
        ) : (
          <>
            <TypographyBlock title={t('当前解析')}>
              <ResolutionView resolution={current?.current_resolution ?? null} />
            </TypographyBlock>
            <TypographyBlock title={t('本次新解析')}>
              <ResolutionView resolution={preview.resolution} />
            </TypographyBlock>
          </>
        ))}
      <SchemaForm<{ reason: string }>
        formProps={{ id: formId }}
        form={form}
        disabled={busy || (kind === 'reparse' && !preview)}
        onFinish={(values) => {
          return onSubmit({
            kind,
            itemId: item.id,
            body: {
              request_id: crypto.randomUUID(),
              reason: values.reason,
              expected_resolution_id:
                kind === 'reparse' ? (preview?.current_resolution_id ?? 0) : null,
              preview_hash: kind === 'reparse' ? (preview?.preview_hash ?? '') : '',
            },
          }).then((close) => {
            if (close) {
              onClose()
            }
          })
        }}
        columns={[
          {
            key: 'reason',
            label: t('处理原因'),
            element: <Input.TextArea />,
            rules: [{ required: true, whitespace: true, max: 1000 }],
          },
        ]}
      />
    </BaseDrawer>
  )
}

/** ImportItemModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface ImportItemModalProps {
  itemId: number
  busy: boolean
  error?: string
  onClose: () => void
  onSubmit: (input: ImportWrite) => Promise<boolean>
}

/** 异常项详情展示事实、错误、历史和可用恢复方式，不允许直接修改执行状态。 */
export function ImportItemModal({ itemId, busy, error, onClose, onSubmit }: ImportItemModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [detail, setDetail] = useState<ItemDetail>()
  const [loadError, setLoadError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [recovery, setRecovery] = useState<'retry' | 'reparse'>()
  const [orderId, setOrderId] = useState<number>()
  // 过期时间仅用于展示恢复入口；服务端仍在事务内验证真实租约和执行者。
  const expired =
    detail?.status === 'processing' &&
    detail.lease_expires_at !== null &&
    Date.parse(detail.lease_expires_at) <= Date.now()
  useEffect(() => {
    const controller = new AbortController()
    setLoadError(undefined)
    void getImportItem(itemId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setDetail(value)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(getRequestError(failure, t('任务项加载失败')))
        }
      })
    return () => controller.abort()
  }, [itemId, revision])
  return (
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('导入项 #{{value0}}', { value0: itemId })}
      onRequestClose={onClose}
    >
      {loadError && (
        <Alert
          type="error"
          title={loadError}
        />
      )}
      <Button onClick={() => setRevision((value) => value + 1)}>{t('刷新详情')}</Button>
      {!detail ? (
        <Spin />
      ) : (
        <>
          <Descriptions
            items={[
              { key: 'store', label: t('店铺'), children: detail.store_name },
              { key: 'no', label: t('外部单号'), children: detail.external_order_no },
              { key: 'status', label: t('状态'), children: t(ITEM_LABELS[detail.status]) },
              {
                key: 'attempt',
                label: t('轮次 / 本轮尝试'),
                children: `${detail.round_number} / ${detail.attempt_count}`,
              },
              {
                key: 'resolution',
                label: t('执行解析 ID'),
                children: detail.resolution_id ?? t('无'),
              },
              {
                key: 'order',
                label: t('内部订单'),
                children: detail.order_id ? (
                  <Button
                    type="link"
                    onClick={() => setOrderId(detail.order_id ?? undefined)}
                  >
                    {t('查看订单 #')}
                    {detail.order_id}
                  </Button>
                ) : (
                  t('尚未创建')
                ),
              },
              {
                key: 'next',
                label: t('下次执行时间'),
                children: formatDateTime(detail.next_run_at),
              },
            ]}
          />
          {detail.failure.code && (
            <Alert
              type="error"
              title={`${detail.failure.code} · ${detail.failure.category} · ${detail.failure.stage}`}
              description={detail.failure.message}
            />
          )}
          {error && (
            <Alert
              type="error"
              title={error}
            />
          )}
          <Space>
            {(['blocked', 'failed'].includes(detail.status) || expired) && !detail.order_id && (
              <>
                <PermissionGate permission="import:retry">
                  <Button
                    disabled={
                      busy ||
                      (!detail.failure.retryable && !expired) ||
                      detail.failure.needs_resolution ||
                      !detail.resolution_id
                    }
                    onClick={() => setRecovery('retry')}
                  >
                    {t('原解析重试')}
                  </Button>
                </PermissionGate>
                <PermissionGate permission="import:reparse">
                  <Button
                    disabled={
                      busy || !detail.external_order_id || detail.failure.category === 'data'
                    }
                    onClick={() => setRecovery('reparse')}
                  >
                    {t('预览并重新解析')}
                  </Button>
                </PermissionGate>
              </>
            )}
          </Space>
          <Tabs
            items={[
              {
                key: 'observed',
                label: t('本次导入事实'),
                children: (
                  <pre className="whitespace-pre-wrap wrap-anywhere">
                    {JSON.stringify(detail.observed_payload, null, 2)}
                  </pre>
                ),
              },
              {
                key: 'attempts',
                label: t('执行历史'),
                children: (
                  <ExecutionHistory
                    itemId={itemId}
                    kind="attempts"
                  />
                ),
              },
              {
                key: 'actions',
                label: t('人工操作记录'),
                children: (
                  <ExecutionHistory
                    itemId={itemId}
                    kind="actions"
                  />
                ),
              },
              ...(detail.external_order_id
                ? [
                    {
                      key: 'external',
                      label: t('外部事实与解析版本'),
                      children: <ExternalFacts externalId={detail.external_order_id} />,
                    },
                  ]
                : []),
            ]}
          />
          {recovery && (
            <RecoveryModal
              item={detail}
              kind={recovery}
              busy={busy}
              error={error}
              onClose={() => {
                setRecovery(undefined)
                setRevision((value) => value + 1)
              }}
              onSubmit={onSubmit}
            />
          )}
        </>
      )}
      {orderId && (
        <OrderDetailModal
          orderId={orderId}
          onClose={() => setOrderId(undefined)}
        />
      )}
    </BaseDrawer>
  )
}
