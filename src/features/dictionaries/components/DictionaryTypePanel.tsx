import { useTranslation } from 'react-i18next'
import { Button, Card, Form, Input, List, Pagination, Select, Tag, Alert } from 'antd'
import { useEffect } from 'react'

import { t } from '../../../shared/i18n'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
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
  onRefresh: () => void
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
  onRefresh,
}: DictionaryTypePanelProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [form] = Form.useForm<{ keyword?: string; status?: string; source?: string }>()
  // 抽屉与宽屏面板共用已提交条件，切换屏宽后不显示过期筛选。
  useEffect(() => {
    form.setFieldsValue({ keyword: query.keyword, status: query.status, source: query.source })
  }, [form, query])
  return (
    <Card title={t('字典类型')}>
      <div className="flex flex-col gap-4">
        <SchemaForm<{ keyword?: string; status?: string; source?: string }>
          form={form}
          trackDraft={false}
          disabled={disabled}
          grid={{ column: { span: 24 } }}
          initialValues={query}
          onFinish={(values) => onQuery({ ...values, page: 1, pageSize: query.pageSize })}
          onReset={() => onQuery({ page: 1, pageSize: query.pageSize })}
          actions={
            <Form.Item className="mb-0">
              <div className="flex gap-3">
                <Button
                  type="primary"
                  htmlType="submit"
                >
                  {t('查询')}
                </Button>
                <Button
                  onClick={() => {
                    form.setFieldsValue({ keyword: '', status: undefined, source: undefined })
                    onQuery({ page: 1, pageSize: query.pageSize })
                  }}
                >
                  {t('重置')}
                </Button>
              </div>
            </Form.Item>
          }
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
        <div className="flex flex-wrap gap-3">
          <Button
            type="primary"
            disabled={disabled}
            onClick={onCreate}
          >
            {t('新建类型')}
          </Button>
          <Button
            disabled={loading}
            onClick={onRefresh}
          >
            {t('刷新类型')}
          </Button>
        </div>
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
            <List.Item key={type.id}>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={type.id === selected}
                onClick={() => onSelect(type.id)}
                className={
                  type.id === selected
                    ? 'w-full cursor-pointer rounded border border-solid border-[var(--app-selected-border)] bg-[var(--app-selected-bg)] p-3 text-left disabled:cursor-not-allowed'
                    : 'w-full cursor-pointer rounded border border-solid border-transparent bg-transparent p-3 text-left hover:bg-[var(--app-bg)] disabled:cursor-not-allowed'
                }
              >
                <span className="block font-medium">
                  {type.id === selected ? '● ' : ''}
                  {type.name}
                </span>
                <span className="block text-xs wrap-anywhere">{type.code}</span>
                <span className="mt-2 block">
                  <Tag>{type.source === 'builtin' ? t('内置') : t('自定义')}</Tag>
                  <Tag color={type.status === 'active' ? 'success' : 'default'}>
                    {type.status === 'active' ? t('启用') : t('停用')}
                  </Tag>
                </span>
              </button>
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
