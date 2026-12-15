import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { useTranslation } from 'react-i18next'
import { Alert, Descriptions, Spin, Tabs, Tooltip } from 'antd'
import { useEffect, useState } from 'react'

import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { getRequestError } from '../../../shared/api/http-client'
import { formatMoney } from '../../../shared/utils/money'
import { getOrder } from '../api/order-api'
import type { OrderDetail } from '../api/order-api'

import { DocumentHistory, EventHistory } from './OrderHistory'

/** 详情使用一致性快照展示收货信息和数量，历史通过分页子资源读取。 */
export function OrderDetailModal({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [detail, setDetail] = useState<OrderDetail>()
  const [error, setError] = useState<string>()
  useEffect(() => {
    const controller = new AbortController()
    void getOrder(orderId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setDetail(value)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('订单详情加载失败')))
        }
      })
    return () => controller.abort()
  }, [orderId])
  return (
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('订单详情')}
      onRequestClose={onClose}
    >
      {error ? (
        <Alert
          type="error"
          title={error}
        />
      ) : !detail ? (
        <Spin />
      ) : (
        <>
          <Descriptions
            column={2}
            items={[
              { key: 'no', label: t('订单号'), children: detail.order_no },
              {
                key: 'source',
                label: t('来源'),
                children: detail.source_type === 'manual' ? t('手工') : t('模拟渠道'),
              },
              { key: 'warehouse', label: t('仓库'), children: detail.warehouse_name },
              {
                key: 'state',
                label: t('生命周期'),
                children: detail.lifecycle === 'open' ? t('处理中') : t('已结束'),
              },
              {
                key: 'progress',
                label: t('数量进度'),
                children: t(
                  '订购 {{value0}} / 待履约 {{value1}} / 已取消 {{value2}} / 已发货 {{value3}}',
                  {
                    value0: detail.ordered_quantity,
                    value1: detail.remaining_quantity,
                    value2: detail.cancelled_quantity,
                    value3: detail.shipped_quantity,
                  },
                ),
              },
              {
                key: 'amount',
                label: t('原始总额'),
                children: `¥ ${formatMoney(detail.total_amount)}`,
              },
              {
                key: 'cancelled',
                label: t('取消金额'),
                children: `¥ ${formatMoney(detail.cancelled_amount)}`,
              },
              {
                key: 'shipped',
                label: t('发货金额'),
                children: `¥ ${formatMoney(detail.shipped_amount)}`,
              },
              { key: 'reference', label: t('客户参考信息'), children: detail.customer_reference },
              { key: 'remark', label: t('订单备注'), children: detail.remark },
              { key: 'recipient', label: t('收货人'), children: detail.recipient.name },
              { key: 'phone', label: t('联系电话'), children: detail.recipient.phone },
              {
                key: 'address',
                label: t('收货地址'),
                children: [
                  detail.recipient.province,
                  detail.recipient.city,
                  detail.recipient.district,
                  detail.recipient.address_line,
                ]
                  .filter(Boolean)
                  .join(' '),
              },
              { key: 'postal', label: t('邮编'), children: detail.recipient.postal_code },
            ]}
          />
          <Tabs
            destroyOnHidden
            items={[
              {
                key: 'items',
                label: t('明细与预留'),
                children: (
                  <SearchTable
                    container="plain"
                    header={false}
                    options={false}
                    rowKey="id"
                    dataSource={detail.items}
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    columns={[
                      {
                        render: (value: string) => (
                          <Tooltip title={value}>
                            <span className="block max-w-80 truncate">{value || '—'}</span>
                          </Tooltip>
                        ),
                        minWidth: 220,
                        className: 'whitespace-nowrap',
                        key: 'product_name',
                        title: t('商品快照'),
                        dataIndex: 'product_name',
                      },
                      {
                        minWidth: 200,
                        className: 'whitespace-nowrap',
                        key: 'sku_code',
                        title: 'SKU',
                        dataIndex: 'sku_code',
                      },
                      {
                        render: (value: string) => (
                          <Tooltip title={value}>
                            <span className="block max-w-80 truncate">{value || '—'}</span>
                          </Tooltip>
                        ),
                        minWidth: 220,
                        className: 'whitespace-nowrap',
                        key: 'sku_name',
                        title: t('规格快照'),
                        dataIndex: 'sku_name',
                      },
                      {
                        className: 'whitespace-nowrap',
                        minWidth: 200,
                        key: 'column-3',
                        title: t('成交单价（元）'),
                        render: (_, item) => formatMoney(item.price),
                      },
                      {
                        className: 'whitespace-nowrap',
                        minWidth: 140,
                        key: 'quantity',
                        title: t('订购'),
                        dataIndex: 'quantity',
                      },
                      {
                        className: 'whitespace-nowrap',
                        minWidth: 240,
                        key: 'remaining_reserved',
                        title: t('待履约 / 剩余预留'),
                        dataIndex: 'remaining_reserved',
                      },
                      {
                        className: 'whitespace-nowrap',
                        minWidth: 140,
                        key: 'released_quantity',
                        title: t('已取消'),
                        dataIndex: 'released_quantity',
                      },
                      {
                        className: 'whitespace-nowrap',
                        minWidth: 140,
                        key: 'consumed_quantity',
                        title: t('已出库'),
                        dataIndex: 'consumed_quantity',
                      },
                    ]}
                    tableProps={{
                      tableLayout: 'auto',
                      onHeaderRow: () => ({ className: 'whitespace-nowrap' }),
                    }}
                  />
                ),
              },
              {
                key: 'shipments',
                label: t('发货记录'),
                children: (
                  <DocumentHistory
                    orderId={orderId}
                    kind="ship"
                  />
                ),
              },
              {
                key: 'cancellations',
                label: t('取消记录'),
                children: (
                  <DocumentHistory
                    orderId={orderId}
                    kind="cancel"
                  />
                ),
              },
              {
                key: 'events',
                label: t('操作时间线'),
                children: <EventHistory orderId={orderId} />,
              },
            ]}
          />
        </>
      )}
    </BaseDrawer>
  )
}
