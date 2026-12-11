import { BaseOverlayActions } from '../../../shared/ui/base-overlay/base-overlay-context'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Form, Input, InputNumber, Select } from 'antd'
import { useRef, useState } from 'react'

import { t } from '../../../shared/i18n'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { useDictionary } from '../../../shared/dictionaries/use-dictionary'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import type { FormColumn } from '../../../shared/ui/schema-form/SchemaForm'
import { HttpError, getRequestError } from '../../../shared/api/http-client'
import { writeInventory } from '../api/inventory-api'
import type { InventoryWrite, Stock } from '../api/inventory-api'

/** 写入表单字段，数量在盘点时表示目标实际库存。 */
interface Values {
  amount: number
  reason_code: string
  reason: string
}
/** 弹窗目标包含库存快照或待确认的原请求。 */
export type WriteTarget =
  | { kind: InventoryWrite['kind']; stock: Stock; recovery?: undefined }
  | { kind: InventoryWrite['kind']; recovery: InventoryWrite; stock?: undefined }

/** 恢复当前用户未确认的请求；只接受结构正确的内容。 */
export function readPending(key: string): InventoryWrite | undefined {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (typeof value !== 'object' || value === null) {
      return undefined
    }
    const p = value as Record<string, unknown>
    if (
      typeof p.inventoryId !== 'number' ||
      !Number.isSafeInteger(p.inventoryId) ||
      p.inventoryId <= 0 ||
      (p.kind !== 'receipts' && p.kind !== 'adjustments') ||
      typeof p.request_id !== 'string' ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(p.request_id) ||
      typeof p.reason !== 'string'
    ) {
      return undefined
    }
    if (
      p.kind === 'receipts' &&
      typeof p.quantity === 'number' &&
      Number.isSafeInteger(p.quantity) &&
      p.quantity > 0
    ) {
      return {
        inventoryId: p.inventoryId,
        kind: p.kind,
        request_id: p.request_id,
        quantity: p.quantity,
        reason: p.reason,
      }
    }
    if (
      p.kind === 'adjustments' &&
      typeof p.target_on_hand === 'number' &&
      Number.isSafeInteger(p.target_on_hand) &&
      p.target_on_hand >= 0 &&
      typeof p.reason_code === 'string' &&
      /^[a-z][a-z0-9_]{0,63}$/.test(p.reason_code) &&
      typeof p.version === 'number' &&
      Number.isSafeInteger(p.version) &&
      p.version >= 0
    ) {
      return {
        inventoryId: p.inventoryId,
        kind: p.kind,
        request_id: p.request_id,
        target_on_hand: p.target_on_hand,
        version: p.version,
        reason_code: p.reason_code,
        reason: p.reason,
      }
    }
  } catch {
    /* 无法读取时不自动执行任何写操作。 */
  }
  return undefined
}

/** InventoryWriteModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface InventoryWriteModalProps {
  target: WriteTarget
  storageKey: string
  onClose: () => void
  onSuccess: (message: string) => void
}

/** 补货与盘点共用配置表单；未知结果锁定原内容，只允许原请求重试。 */
export function InventoryWriteModal({
  target,
  storageKey,
  onClose,
  onSuccess,
}: InventoryWriteModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 初始值只在本次弹窗挂载时建立；切换操作由父组件重新挂载。
  const dictionary = useDictionary('inventory_adjustment_reason')
  const [form] = Form.useForm<Values>()
  // busy 控制按钮，lock 同步阻止连续提交；uncertain 保存必须原样重放的请求。
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [uncertain, setUncertain] = useState<InventoryWrite | undefined>(target.recovery)
  const [blocked, setBlocked] = useState(false)
  const lock = useRef(false)
  const isAdjustment = target.kind === 'adjustments'
  // 新盘点使用当前快照；恢复操作使用原输入和原版本，不能自动替换为最新库存。
  const initial: Values = {
    amount:
      target.recovery?.quantity ??
      target.recovery?.target_on_hand ??
      (isAdjustment ? (target.stock?.on_hand ?? 0) : 1),
    reason: target.recovery?.reason ?? '',
    reason_code: target.recovery?.reason_code ?? '',
  }
  const columns: FormColumn<Values>[] = [
    {
      key: 'amount',
      label: isAdjustment ? t('盘点后的实际库存（件）') : t('补货数量（件）'),
      element: (
        <InputNumber
          min={isAdjustment ? (target.stock?.reserved ?? 0) : 1}
          max={1000000}
        />
      ),
      rules: [
        { required: true, message: t('请输入数量') },
        {
          validator: async (_, value: number) => {
            if (
              !Number.isSafeInteger(value) ||
              value > 1000000 ||
              value < (isAdjustment ? (target.stock?.reserved ?? 0) : 1)
            ) {
              throw new Error(t('请输入范围内的整数件数'))
            }
          },
        },
      ],
    },
    ...(isAdjustment
      ? [
          {
            key: 'reason_code' as const,
            label: t('盘点原因分类'),
            element: (
              <Select
                className="w-full min-w-0"
                options={dictionary.options}
                loading={dictionary.loading}
              />
            ),
            rules: [
              { required: true, message: t('请选择盘点原因分类') },
              {
                validator: async (_: unknown, value: string) => {
                  if (value && !dictionary.options.some((item) => item.value === value)) {
                    throw new Error(t('原分类已不可用，请重新选择'))
                  }
                },
              },
            ],
          },
        ]
      : []),
    {
      key: 'reason',
      label: isAdjustment ? t('盘点原因') : t('补货备注'),
      element: <Input.TextArea rows={3} />,
      rules: [
        { required: isAdjustment, whitespace: isAdjustment, message: t('请填写盘点原因') },
        {
          validator: async (_, value: string) => {
            if (Array.from(value ?? '').length > 1000) {
              throw new Error(t('最多 1000 个字符'))
            }
          },
        },
      ],
    },
  ]

  /** 首次提交持久化请求快照；结果未知时复用标识、数量、原因及版本。 */
  async function submit(values: Values) {
    if (lock.current || blocked) {
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      // 恢复模式只接受原请求；没有库存快照时不得生成新的写请求。
      if (!uncertain && !target.stock) {
        throw new Error(t('缺少库存快照'))
      }
      const input: InventoryWrite = uncertain ?? {
        inventoryId: target.stock?.id ?? 0,
        kind: target.kind,
        request_id: crypto.randomUUID(),
        reason: values.reason ?? '',
        ...(isAdjustment
          ? {
              target_on_hand: values.amount,
              reason_code: values.reason_code,
              version: target.stock?.version,
            }
          : { quantity: values.amount }),
      }
      // 无法保存恢复信息时不发送，避免刷新后丢失未知结果的原请求。
      sessionStorage.setItem(storageKey, JSON.stringify(input))
      setUncertain(input)
      const result = await writeInventory(input)
      sessionStorage.removeItem(storageKey)
      onSuccess(
        result.changed
          ? isAdjustment
            ? t('盘点调整已完成。')
            : t('补货已完成。')
          : t('库存未变化，盘点已确认。'),
      )
    } catch (failure) {
      if (
        failure instanceof HttpError &&
        failure.status !== undefined &&
        [400, 403, 404, 409].includes(failure.status)
      ) {
        sessionStorage.removeItem(storageKey)
        setUncertain(undefined)
        const dictionaryFailure = failure.code?.startsWith('dictionary_')
        if ((failure.status === 409 || failure.status === 404) && !dictionaryFailure) {
          setBlocked(true)
        }
        if (dictionaryFailure) {
          void dictionary.refresh().catch(() => {})
        }
        setError(
          failure.code?.startsWith('dictionary_')
            ? getRequestError(failure, t('原因分类不可用，请重新选择。'))
            : failure.status === 409
              ? failure.code === 'inventory_version_conflict'
                ? t('库存已被其他操作更新。请关闭后刷新库存，再重新盘点。')
                : failure.code === 'reserved_stock_conflict'
                  ? t('目标实际库存低于已预留数量。请关闭后刷新并检查库存。')
                  : t('库存版本、预留数量或请求内容发生冲突。请关闭后刷新库存，再重新确认操作。')
              : getRequestError(
                  failure,
                  failure.status === 404
                    ? t('该库存已不存在。')
                    : t('请求无效，请检查输入后再提交。'),
                ),
        )
      } else {
        setError(
          getRequestError(
            failure,
            t('结果尚未确认，请使用“确认原操作结果”重试。也可以稍后重新进入本页继续确认。'),
          ),
        )
      }
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return (
    <BaseModal
      dirty={uncertain ? false : undefined}
      cancelText={uncertain ? t('稍后确认') : t('取消')}
      size="medium"
      mode="edit"
      submitting={busy}
      open
      title={isAdjustment ? t('盘点调整') : t('补货')}
      onRequestClose={onClose}
      closable={!busy}
      keyboard={!busy}
    >
      <p>
        {target.stock
          ? t('{{value0}} / {{value1}}，当前实际库存 {{value2}} 件', {
              value0: target.stock.product_name,
              value1: target.stock.sku_code,
              value2: target.stock.on_hand,
            })
          : t('确认 SKU {{value0}} 的原操作结果', { value0: target.recovery?.inventoryId })}
      </p>
      {isAdjustment && (!dictionary.snapshot || !dictionary.options.length || dictionary.error) && (
        <Alert
          type="warning"
          title={dictionary.error ?? t('盘点原因分类不可用，请刷新字典。')}
          action={
            <Button onClick={() => void dictionary.refresh().catch(() => {})}>
              {t('刷新字典')}
            </Button>
          }
        />
      )}
      {uncertain && (
        <Alert
          type="warning"
          showIcon
          title={t('原操作结果待确认，数量和原因已锁定；重试不会重复增加库存。')}
        />
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
        />
      )}
      <SchemaForm
        form={form}
        columns={columns}
        initialValues={initial}
        disabled={busy || !!uncertain || blocked}
        onFinish={(values) => submit(values)}
      />
      <BaseOverlayActions>
        <Button
          type="primary"
          loading={busy}
          disabled={blocked}
          onClick={() => (uncertain ? void submit(initial) : form.submit())}
        >
          {uncertain ? t('确认原操作结果') : t('确认提交')}
        </Button>
      </BaseOverlayActions>
    </BaseModal>
  )
}
