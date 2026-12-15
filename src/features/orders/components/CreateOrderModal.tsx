import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { BaseOverlayActions } from '../../../shared/ui/base-overlay/base-overlay-context'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Form, Input, InputNumber, Select, Space } from 'antd'
import { useState } from 'react'

import { t } from '../../../shared/i18n'
import { PagePopconfirm as Popconfirm } from '../../../shared/ui/page-popconfirm/PagePopconfirm'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { formatMoney } from '../../../shared/utils/money'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { StockPickerModal } from '../../inventory/components/StockPickerModal'
import type { Stock } from '../../inventory/api/inventory-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import type { OrderWrite } from '../api/order-api'

import { recipientColumns, toRecipient } from './recipient-fields'
import type { RecipientFields } from './recipient-fields'

/** 订单表头由配置表单维护，明细使用独立受控表格。 */
interface Values extends RecipientFields {
  warehouse_id: number
  customer_reference: string
  remark: string
}
/** 明细保留查询快照，仅用于输入提示；实际价格和库存以后端为准。 */
interface DraftLine {
  stock: Stock
  quantity: number
}

/** CreateOrderModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface CreateOrderModalProps {
  warehouses: Warehouse[]
  busy: boolean
  error?: string
  onClose: () => void
  onSubmit: (input: OrderWrite) => Promise<boolean>
}

/** 创建订单立即预留库存，不提供创建后直接编辑功能。 */
export function CreateOrderModal({
  warehouses,
  busy,
  error,
  onClose,
  onSubmit,
}: CreateOrderModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 切换仓库会清空明细，防止把原仓库存带到新仓。
  const [form] = Form.useForm<Values>()
  const warehouseId = Form.useWatch('warehouse_id', form)
  const [lines, setLines] = useState<DraftLine[]>([])
  const [picking, setPicking] = useState(false)
  const [localError, setLocalError] = useState<string>()
  /** 检查明细后生成一次逻辑操作的新请求号。 */
  async function submit(values: Values) {
    if (!lines.length) {
      setLocalError(t('请至少添加一个 SKU'))
      return
    }
    if (
      lines.some(
        (line) =>
          !Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 100000,
      )
    ) {
      setLocalError(t('每行数量必须为 1～100,000 的整数'))
      return
    }
    setLocalError(undefined)
    const closed = await onSubmit({
      kind: 'create',
      body: {
        request_id: crypto.randomUUID(),
        warehouse_id: values.warehouse_id,
        customer_reference: values.customer_reference ?? '',
        remark: values.remark ?? '',
        recipient: toRecipient(values),
        items: lines.map((line) => ({ sku_id: line.stock.sku_id, quantity: line.quantity })),
      },
    })
    if (closed) {
      onClose()
    }
  }
  return (
    <BaseDrawer
      size="extraLarge"
      mode="edit"
      submitting={busy}
      open
      title={t('创建手工订单')}
      onRequestClose={() => {
        if (!busy) {
          onClose()
        }
      }}
      closable={!busy}
    >
      <Alert
        type="info"
        title={t('创建成功即预留库存；一个订单只使用一个仓库，支持部分取消和分批发货。')}
      />
      {(error || localError) && (
        <Alert
          type="error"
          title={localError ?? error}
        />
      )}
      <SchemaForm<Values>
        form={form}
        disabled={busy}
        initialValues={{
          warehouse_id: warehouses.find((item) => item.is_default)?.id,
          customer_reference: '',
          remark: '',
        }}
        onFinish={(values) => submit(values)}
        columns={[
          {
            key: 'warehouse_id',
            label: t('履约仓库'),
            element: (
              <Select
                onChange={() => setLines([])}
                options={warehouses
                  .filter((item) => item.status === 'active')
                  .map((item) => ({ value: item.id, label: item.name }))}
              />
            ),
            rules: [{ required: true }],
          },
          {
            key: 'customer_reference',
            label: t('客户参考信息'),
            element: <Input />,
            rules: [{ max: 200 }],
          },
          {
            key: 'remark',
            label: t('订单备注'),
            element: <Input.TextArea />,
            rules: [{ max: 1000 }],
          },
          ...recipientColumns<Values>(),
        ]}
      />
      <Space>
        <Button
          disabled={busy || !warehouseId || lines.length >= 50}
          onClick={() => setPicking(true)}
        >
          {t('添加本仓 SKU')}
        </Button>
        <span>{t('最多 50 行；库存与成交金额以提交结果为准。')}</span>
      </Space>
      <div data-page-dirty={lines.length > 0 ? 'true' : undefined}>
        <SearchTable<DraftLine>
          container="plain"
          header={false}
          options={false}
          scroll={{ x: 900 }}
          rowKey={(line) => line.stock.sku_id}
          dataSource={lines}
          pagination={false}
          columns={[
            {
              minWidth: 180,
              className: '[overflow-wrap:anywhere]',
              key: 'column-0',
              title: t('商品 / 规格'),
              render: (_, line) => `${line.stock.product_name} / ${line.stock.sku_name}`,
            },
            {
              minWidth: 170,
              className: '[overflow-wrap:anywhere]',
              key: 'column-1',
              title: 'SKU',
              render: (_, line) => line.stock.sku_code,
            },
            {
              width: 120,
              key: 'column-2',
              title: t('查询时可用'),
              render: (_, line) => line.stock.available,
            },
            {
              width: 120,
              key: 'column-3',
              title: t('单价（元）'),
              render: (_, line) => formatMoney(line.stock.price),
            },
            {
              minWidth: 160,
              className: '[overflow-wrap:anywhere]',
              key: 'column-4',
              title: t('数量'),
              render: (_, line) => (
                <InputNumber
                  aria-label={t('{{value0}} 数量', { value0: line.stock.sku_code })}
                  disabled={busy}
                  min={1}
                  max={100000}
                  precision={0}
                  value={line.quantity}
                  onChange={(value) =>
                    setLines((current) =>
                      current.map((item) =>
                        item.stock.id === line.stock.id ? { ...item, quantity: value ?? 0 } : item,
                      ),
                    )
                  }
                />
              ),
            },
            {
              key: 'actions',
              fixed: 'right' as const,
              width: 88,
              className: 'whitespace-nowrap',
              title: t('操作'),
              render: (_, line) => (
                <Popconfirm
                  title={t('确认移除 {{value0}}？', { value0: line.stock.sku_code })}
                  description={t('仅移除当前订单草稿明细，不改变实际库存。')}
                  disabled={busy}
                  okButtonProps={{ danger: true, disabled: busy }}
                  onConfirm={() => {
                    if (!busy) {
                      setLines((current) =>
                        current.filter((item) => item.stock.id !== line.stock.id),
                      )
                    }
                  }}
                >
                  <Button
                    size="small"
                    variant="text"
                    color="danger"
                    disabled={busy}
                  >
                    {t('移除')}
                  </Button>
                </Popconfirm>
              ),
            },
          ]}
          tableProps={{ tableLayout: 'auto' }}
        />
      </div>
      <BaseOverlayActions>
        <Button
          type="primary"
          loading={busy}
          onClick={() => form.submit()}
        >
          {t('创建并预留库存')}
        </Button>
      </BaseOverlayActions>
      {picking && warehouseId && (
        <StockPickerModal
          warehouseId={warehouseId}
          onClose={() => setPicking(false)}
          onSelect={(stock) => {
            if (lines.some((line) => line.stock.sku_id === stock.sku_id)) {
              setLocalError(t('同一订单不能重复添加 SKU'))
            } else {
              setLines([...lines, { stock, quantity: 1 }])
              setLocalError(undefined)
            }
            setPicking(false)
          }}
        />
      )}
    </BaseDrawer>
  )
}
