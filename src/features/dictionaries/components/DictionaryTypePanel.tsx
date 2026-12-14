import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useTranslation } from 'react-i18next'
import { PlusOutlined, SyncOutlined } from '@ant-design/icons'
import { Button, Card, Form, Input, List, Pagination, Select, Tag, Alert, Tooltip } from 'antd'
import { useEffect } from 'react'
import type { ReactNode } from 'react'

import { t } from '../../../shared/i18n'
import { QueryForm } from '../../../shared/ui/query-form/QueryForm'
import type { DictionaryQuery, DictionaryRecord } from '../api/dictionary-api'

/** DictionaryTypePanel 的展示数据与交互回调，请求仍由所属业务管理。 */
interface DictionaryTypePanelProps {
  rows: DictionaryRecord[]
  total: number
  query: DictionaryQuery
  selected?: number
  loading: boolean
  error?: string
  disabled: boolean
  onQuery: (query: DictionaryQuery) => void
  onSelect: (id: number) => void
  onCreate: () => void
  onSync: () => void
  syncing: boolean
  renderActions: (record: DictionaryRecord) => ReactNode
}

/** 左侧查询与当前选中独立，翻页不会自动改变右侧业务对象。 */
export function DictionaryTypePanel({
  rows,
  total,
  query,
  selected,
  loading,
  error,
  disabled,
  onQuery,
  onSelect,
  onCreate,
  onSync,
  syncing,
  renderActions,
}: DictionaryTypePanelProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [form] = Form.useForm<{ keyword?: string; status?: string; source?: string }>()
  // 抽屉与宽屏面板共用已提交条件，切换屏宽后不显示过期筛选。
  useEffect(() => {
    form.setFieldsValue({ keyword: query.keyword, status: query.status, source: query.source })
  }, [form, query])
  return (
    <Card
      title={t('字典类型')}
      styles={{ header: { paddingInline: 12 }, body: { padding: 12 } }}
      extra={
        <div className="flex items-center gap-2">
          <Tooltip title={t('dictionary.syncTooltip')}>
            <Button
              size="small"
              type="text"
              icon={<SyncOutlined />}
              loading={syncing}
              disabled={syncing}
              onClick={onSync}
            >
              {t('dictionary.sync')}
            </Button>
          </Tooltip>
          <PermissionGate permission="dictionary:write">
            <Button
              size="small"
              type="primary"
              icon={<PlusOutlined />}
              disabled={disabled}
              onClick={onCreate}
              aria-label={t('新建类型')}
            >
              {t('dictionary.create')}
            </Button>
          </PermissionGate>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <QueryForm<{ keyword?: string; status?: string; source?: string }>
          form={form}
          disabled={disabled}
          grid={{ column: { span: 24 } }}
          onSearch={(values) => onQuery({ ...values, page: 1, pageSize: query.pageSize })}
          columns={[
            {
              key: 'keyword',
              label: t('类型名称 / 编码'),
              element: <Input allowClear />,
              rules: [{ max: 100 }],
            },
            {
              key: 'status',
              label: t('类型状态'),
              element: (
                <Select
                  className="w-full min-w-0"
                  allowClear
                  options={[
                    { value: 'active', label: t('启用') },
                    { value: 'inactive', label: t('停用') },
                  ]}
                />
              ),
            },
            {
              key: 'source',
              label: t('类型来源'),
              element: (
                <Select
                  className="w-full min-w-0"
                  allowClear
                  options={[
                    { value: 'builtin', label: t('内置') },
                    { value: 'custom', label: t('自定义') },
                  ]}
                />
              ),
            },
          ]}
        />
        {error && (
          <Alert
            type="error"
            title={error}
          />
        )}
        <List
          loading={loading && rows.length === 0}
          dataSource={rows}
          locale={{ emptyText: t('暂无匹配类型，请调整查询或新建类型。') }}
          renderItem={(type) => (
            <List.Item
              key={type.id}
              className="py-1"
            >
              <div
                data-dictionary-type={type.id}
                className={
                  type.id === selected
                    ? 'w-full rounded border border-solid border-[var(--app-selected-border)] bg-[var(--app-selected-bg)] p-2'
                    : 'w-full rounded border border-solid border-transparent p-2 hover:bg-[var(--app-bg)]'
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <Tooltip title={type.description || type.name}>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={type.id === selected}
                      onClick={() => onSelect(type.id)}
                      className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left font-medium disabled:cursor-not-allowed"
                    >
                      {type.name}
                    </button>
                  </Tooltip>
                  <div className="flex shrink-0 items-center gap-1">
                    <Tag className="m-0">{type.source === 'builtin' ? t('内置') : t('自定义')}</Tag>
                    <Tag
                      className="m-0"
                      color={type.status === 'active' ? 'success' : 'default'}
                    >
                      {type.status === 'active' ? t('启用') : t('停用')}
                    </Tag>
                  </div>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={disabled}
                    aria-pressed={type.id === selected}
                    onClick={() => onSelect(type.id)}
                    title={type.code}
                    aria-label={t('dictionary.selectType', { name: type.name })}
                    className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-xs text-[var(--app-text-secondary)] disabled:cursor-not-allowed"
                  >
                    {type.code}
                  </button>
                  <div className="flex shrink-0 items-center">{renderActions(type)}</div>
                </div>
              </div>
            </List.Item>
          )}
        />
        <Pagination
          size="small"
          current={query.page}
          pageSize={query.pageSize}
          total={total}
          showSizeChanger={false}
          disabled={disabled}
          onChange={(page) => onQuery({ ...query, page })}
        />
      </div>
    </Card>
  )
}
