import { Input } from 'antd'
import type { FormColumn } from '../../../shared/ui/SchemaForm'
import type { Recipient } from '../api/order-api'

/** 新建表单使用扁平字段，发送时转换为收货快照对象。 */
export interface RecipientFields { recipient_name: string; recipient_phone: string; province: string; city: string; district: string; address_line: string; postal_code: string }
/** 配置字段继续使用公共 SchemaForm；电话不限定为某一国家手机号。 */
export function recipientColumns<T extends RecipientFields>(): FormColumn<T>[] {
  return [
    { key: 'recipient_name', label: '收货人', element: <Input autoComplete="off" />, rules: [{ required: true, whitespace: true, max: 100 }] },
    { key: 'recipient_phone', label: '联系电话', element: <Input autoComplete="off" />, rules: [{ required: true, max: 40 }, { pattern: /^[0-9+() -]+$/, message: '请输入有效联系电话' }, { validator: async (_, value: string) => { if ((value ?? '').replace(/\D/g, '').length < 3) throw new Error('联系电话至少包含三位数字') } }] },
    { key: 'province', label: '省份', element: <Input />, rules: [{ max: 100 }] },
    { key: 'city', label: '城市', element: <Input />, rules: [{ max: 100 }] },
    { key: 'district', label: '区县', element: <Input />, rules: [{ max: 100 }] },
    { key: 'address_line', label: '详细地址', element: <Input.TextArea rows={2} />, rules: [{ required: true, whitespace: true, max: 500 }] },
    { key: 'postal_code', label: '邮编', element: <Input />, rules: [{ max: 20 }] },
  ]
}
/** 所有空值显式转为空字符串，与固定创建协议保持一致。 */
export function toRecipient(values: RecipientFields): Recipient { return { name: values.recipient_name, phone: values.recipient_phone, province: values.province ?? '', city: values.city ?? '', district: values.district ?? '', address_line: values.address_line, postal_code: values.postal_code ?? '' } }
