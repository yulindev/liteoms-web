import { useTranslation } from 'react-i18next'
import { Alert, Button, Input, InputNumber, Modal, Spin } from 'antd'
import { useEffect, useRef, useState } from 'react'

import { t } from '../../../shared/i18n'
import { PageModal } from '../../../shared/ui/PageModal'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { getRequestError } from '../../../shared/api/http-client'
import { getDictionary } from '../api/dictionary-api'
import type { DictionaryRecord, DictionaryWrite } from '../api/dictionary-api'

/** 类型和选项共享编辑交互，目标保持不可变，不把管理状态混入资料更新。 */
export interface EditorTarget {
  kind: 'type' | 'item'
  id?: number
  typeId?: number
}
interface Values {
  name: string
  code: string
  description: string
  sort_order: number
}

/** DictionaryEditorModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface DictionaryEditorModalProps {
  target: EditorTarget
  typeName?: string
  busy: boolean
  error?: string
  onClose: () => void
  onSubmit: (value: DictionaryWrite) => Promise<boolean>
  onReload: () => void
}

export function DictionaryEditorModal({
  target,
  typeName,
  busy,
  error,
  onClose,
  onSubmit,
  onReload,
}: DictionaryEditorModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [data, setData] = useState<DictionaryRecord>()
  const [loadError, setLoadError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const loaded = useRef(false)
  const [confirmation, context] = Modal.useModal()
  useEffect(() => {
    if (!target.id || loaded.current) {
      return
    }
    const controller = new AbortController()
    setLoadError(undefined)
    void getDictionary(
      target.id,
      controller.signal,
      target.kind === 'item' ? target.typeId : undefined,
    )
      .then((value) => {
        if (!controller.signal.aborted) {
          loaded.current = true
          setData(value)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(getRequestError(failure, t('读取最新字典失败，请重试。')))
        }
      })
    return () => controller.abort()
  }, [target.id, target.kind, target.typeId, attempt])
  /** 版本冲突后主动重新读取前确认丢弃当前输入，不静默替换版本。 */
  async function reload() {
    if (busy) {
      return
    }
    const dirty = document.querySelector('[data-dictionary-editor] [data-page-dirty="true"]')
    if (
      dirty &&
      !(await confirmation.confirm({
        title: t('放弃当前输入并读取最新内容？'),
        okText: t('重新读取'),
        cancelText: t('保留编辑'),
      }))
    ) {
      return
    }
    loaded.current = false
    setData(undefined)
    onReload()
    setAttempt((value) => value + 1)
  }
  return (
    <PageModal
      open
      title={t(
        target.kind === 'type'
          ? target.id
            ? 'dictionary.editType'
            : 'dictionary.newType'
          : target.id
            ? 'dictionary.editItem'
            : 'dictionary.newItem',
      )}
      footer={null}
      closable={!busy}
      mask={{ closable: !busy }}
      onCancel={() => {
        if (!busy) {
          onClose()
        }
      }}
    >
      {target.kind === 'item' && (
        <p>
          {t('所属类型：')}
          {typeName}
          {t('（不可修改）')}
        </p>
      )}
      {error && (
        <Alert
          type="error"
          title={error}
        />
      )}
      {loadError && (
        <Alert
          type="error"
          title={loadError}
        />
      )}
      {target.id && (
        <Button
          disabled={busy}
          onClick={() => void reload()}
        >
          {t('重新读取')}
        </Button>
      )}
      {target.id && !data ? (
        !loadError && <Spin />
      ) : (
        <div data-dictionary-editor="true">
          <SchemaForm<Values>
            key={attempt}
            formProps={{ onValuesChange: onReload }}
            disabled={busy}
            initialValues={{
              name: data?.name ?? data?.label ?? '',
              code: data?.code ?? '',
              description: data?.description ?? '',
              sort_order: data?.sort_order ?? 0,
            }}
            onFinish={(values) => {
              const input: DictionaryWrite = {
                ...target,
                body: {
                  request_id: crypto.randomUUID(),
                  description: values.description ?? '',
                  sort_order: values.sort_order,
                  ...(target.id ? { expected_version: data?.version } : { code: values.code }),
                  ...(target.kind === 'type' ? { name: values.name } : { label: values.name }),
                },
              }
              void onSubmit(input).then((close) => {
                if (close) {
                  onClose()
                }
              })
            }}
            columns={[
              {
                key: 'name',
                label: target.kind === 'type' ? t('类型名称') : t('选项名称'),
                element: <Input />,
                rules: [{ required: true, whitespace: true, max: 100 }],
              },
              {
                key: 'code',
                label: t('编码'),
                itemProps: error?.startsWith(t('编码已存在'))
                  ? { validateStatus: 'error', help: error }
                  : undefined,
                element: <Input disabled={!!target.id} />,
                extra: t('以小写字母开头，仅含小写字母、数字和下划线；创建后不可修改。'),
                rules: [
                  {
                    required: true,
                    pattern: /^[a-z][a-z0-9_]{0,63}$/,
                    message: t('请输入 1～64 位小写编码'),
                  },
                ],
              },
              {
                key: 'sort_order',
                label: t('排序'),
                element: (
                  <InputNumber
                    min={0}
                    max={1000000}
                    precision={0}
                  />
                ),
                rules: [{ required: true, type: 'integer', min: 0, max: 1000000 }],
              },
              {
                key: 'description',
                label: t('说明'),
                element: <Input.TextArea rows={3} />,
                rules: [{ max: 1000 }],
              },
            ]}
            actions={
              <div className="flex gap-3">
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={busy}
                >
                  {t('保存')}
                </Button>
                <Button
                  disabled={busy}
                  onClick={onClose}
                >
                  {t('取消')}
                </Button>
              </div>
            }
          />
        </div>
      )}
      {context}
    </PageModal>
  )
}
