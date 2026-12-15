import { useTranslation } from 'react-i18next'
import { Button, Input } from 'antd'
import { useEffect, useState } from 'react'

import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listSKUs } from '../api/sku-api'
import type { SKU } from '../api/sku-api'

/** 全局 SKU 分页选择器，由商品模块公开供入仓和下单复用。 */
export function SKUPickerModal({
  onSelect,
  onClose,
}: {
  onSelect: (sku: SKU) => void
  onClose: () => void
}) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 关键词提交后重置页码，过期查询通过 AbortController 取消。
  const [query, setQuery] = useState({ page: 1, keyword: '' })
  const [rows, setRows] = useState<SKU[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listSKUs(query.page, query.keyword, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('SKU 加载失败')))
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
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('选择 SKU')}
      onRequestClose={onClose}
    >
      <SearchTable<SKU, { keyword?: string }>
        pagination={{
          ...{ showSizeChanger: false },
          current: query.page,
          pageSize: 20,
          total: total,
          onChange: (page) => setQuery({ ...query, page }),
        }}
        container="plain"
        rowKey="id"
        dataSource={rows}

        loading={loading}
        error={error}

        onRefresh={() => setRevision((value) => value + 1)}
        onSearch={(values) => setQuery({ page: 1, keyword: values.keyword ?? '' })}
        searchColumns={[
          {
            key: 'keyword',
            label: t('商品 / SKU'),
            element: <Input allowClear />,
            rules: [{ max: 200 }],
          },
        ]}
        columns={[
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'product_name',
            title: t('商品'),
            dataIndex: 'product_name',
          },
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'sku_code',
            title: t('SKU 编码'),
            dataIndex: 'sku_code',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'name',
            title: t('规格'),
            dataIndex: 'name',
          },
          {
            width: 120,
            key: 'column-3',
            title: t('单价（元）'),
            render: (_, row) => (row.price / 100).toFixed(2),
          },
          {
            width: 128,
            key: 'actions',
            title: t('操作'),
            render: (_, row) => (
              <Button
                size="small"
                variant="text"
                color="primary"
                onClick={() => onSelect(row)}
              >
                {t('选择')}
              </Button>
            ),
          },
        ]}
        scroll={{ x: 778 }}
        tableProps={{ tableLayout: 'auto' }}
      />
    </BaseDrawer>
  )
}
