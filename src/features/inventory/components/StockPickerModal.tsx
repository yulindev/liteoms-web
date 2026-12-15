import { useTranslation } from 'react-i18next'
import { Button, Input } from 'antd'
import { useEffect, useState } from 'react'

import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listInventory } from '../api/inventory-api'
import type { Stock } from '../api/inventory-api'

/** StockPickerModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface StockPickerModalProps {
  warehouseId: number
  onSelect: (stock: Stock) => void
  onClose: () => void
}

/** 在指定仓库分页选择库存；可用量只用于提示，提交时后端再次校验。 */
export function StockPickerModal({ warehouseId, onSelect, onClose }: StockPickerModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 本弹窗固定仓库，查询参数变化后取消前一次请求。
  const [query, setQuery] = useState({ page: 1, pageSize: 20, name: '', sku_code: '' })
  const [rows, setRows] = useState<Stock[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listInventory({ ...query, warehouse_id: warehouseId }, controller.signal, true)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('库存加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [query, warehouseId, revision])
  return (
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('选择本仓 SKU')}
      onRequestClose={onClose}
    >
      <SearchTable<Stock, { name?: string; sku_code?: string }>
        container="plain"
        scroll={{ x: 900 }}
        rowKey="id"
        dataSource={rows}

        loading={loading}
        error={error}
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}

        onRefresh={() => setRevision((value) => value + 1)}
        onSearch={(values) =>
          setQuery({ ...query, page: 1, name: values.name ?? '', sku_code: values.sku_code ?? '' })
        }
        searchColumns={[
          {
            key: 'name',
            label: t('商品名称'),
            element: <Input allowClear />,
            rules: [{ max: 200 }],
          },
          {
            key: 'sku_code',
            label: t('SKU 编码'),
            element: <Input allowClear />,
            rules: [{ max: 64 }],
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
            title: 'SKU',
            dataIndex: 'sku_code',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'sku_name',
            title: t('规格'),
            dataIndex: 'sku_name',
          },
          { width: 120, key: 'available', title: t('可用件数'), dataIndex: 'available' },
          {
            width: 120,
            key: 'column-4',
            title: t('当前单价（元）'),
            render: (_, row) => (row.price / 100).toFixed(2),
          },
          {
            key: 'actions',
            fixed: 'right' as const,
            width: 88,
            className: 'whitespace-nowrap',
            title: t('操作'),
            render: (_, row) => (
              <Button
                size="small"
                variant="text"
                color="primary"
                disabled={row.available <= 0}
                onClick={() => onSelect(row)}
              >
                {t('添加')}
              </Button>
            ),
          },
        ]}
        tableProps={{ tableLayout: 'auto' }}
      />
    </BaseDrawer>
  )
}
