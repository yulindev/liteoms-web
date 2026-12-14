# 查询与提交表单

公共层直接复用 Ant Design Form、Row、Col。参考 ProComponents 配置化字段和 QueryFilter 的思路，不引入完整 ProComponents 依赖，不包含接口、分页状态和业务参数转换。

## 目录与依赖

所有公共 UI 按组件嵌套一层目录，名称使用 kebab-case；组件文件使用 PascalCase。`SearchTable → QueryForm → form-fields`，`SchemaForm → form-fields`。`base-modal` 和 `base-drawer` 共享 `base-overlay`，内部测试就近放置，不再创建 ui 根目录兼容入口。

| 目录                             | 职责                                       |
| -------------------------------- | ------------------------------------------ |
| query-form                       | 查询布局、两行折叠、操作区、容器宽度观察   |
| schema-form                      | 无按钮的提交表单、草稿、校验和提交互斥     |
| form-fields                      | 两类表单共享字段、关联渲染和原生 Form.Item |
| search-table                     | 组合查询、工具栏、反馈、表格和受控分页     |
| base-modal / base-drawer         | 弹层原生适配                               |
| base-overlay                     | 弹层头尾、正文、生命周期和保护             |
| page-container / page-popconfirm | 页面布局与缓存页临时确认                   |

## 共享 columns

字段包含稳定 `key`、`label`、`element` 或 `render`、可选 `name`、`rules`、`dependencies`、`visible`、`colProps`、`itemProps`、`extra`。`name` 默认使用 key，可设置嵌套路径；同页 Form 默认拥有独立名称。

`element` 传原生控件；`render({ form, values })` 生成依赖其他字段的控件。有关联时显式提供 dependencies，避免所有字段变化都重建控件；关联校验仍使用原生 rules。visible 条件只决定业务展示，异步选项、值清理、请求转换由业务管理，不在 render 中修改其他值或发请求。

Switch、Checkbox 通过 itemProps.valuePropName 绑定。动态明细可用 SchemaForm.children 组合原生 Form.List；多个独立表单协作使用 Form.Provider。日期范围仍直接使用 DatePicker.RangePicker，在表单中保留完整区间，仅在 API 参数边界拆分和转 ISO 时间。

## QueryForm

默认 vertical 布局；Row/Col 使用 24 栅格，按容器宽度选择一至四列。默认 gutter 为 [16,16]，Form.Item 不叠加底部 margin。`grid.column` 和字段 colProps 可设置 span 或响应式 span，查询区不使用业务指定的 offset/order/flex；操作区的 span 和 offset 统一计算。

默认收起，`collapsedRows=2` 包含最后的操作区。字段按配置顺序保留前缀，超出部分仅在外层 Col 设置 display:none，原控件和字段值保留。折叠字段仍参与查询和校验；错误在折叠区域时展开后定位。业务 visible=false 与折叠不同，业务负责明确保值及请求字段范围。

操作区提供带图标的查询、重置及有 Tooltip 的展开/收起按钮。不足两行时不显示展开入口。支持 defaultCollapsed，或 collapsed/onCollapsedChange 完全受控；受控情况下调用方需响应变更才能展开。展开不查询、重置默认保留展开状态。

查询字段和操作区共用纯布局计算：逐项累计 span，超过 24 换行；能放下操作区时 offset=24-本行占用-操作区占用，否则换行，offset=24-操作区占用。容器缩放、语言切换后重新计算，隐藏页面的零宽测量不覆盖有效布局。按钮单行测量，必要时扩大操作列；极窄到连一组按钮都无法容纳的容器需要业务提供足够最小可用宽度。

主要参数：columns、form、initialValues、onSearch、onReset、searchOnReset、loading、disabled、collapsedRows、折叠控制、grid、formProps、searchButtonProps 和 resetButtonProps。grid.actionSpan 可指定操作列最小宽度，实际仍需满足按钮宽度。

查询与 Enter 均经原生校验后触发 onSearch。重置恢复所有 initialValues 字段，通知 onReset；默认再校验并触发一次 onSearch，searchOnReset=false 时只重置。onReset 不再次发请求。QueryForm 不标记编辑草稿，不把操作区传送到弹层底部。

## SearchTable 接入

表格头部及分页见[查询表格](search-table.md)。SearchTable.columns 为表格列，searchColumns 为查询字段，onSearch/onReset 为唯一查询及重置通知入口；searchProps 配置其余 QueryForm 能力，例如初始值、Form 实例、grid 和折叠状态。searchProps 不允许重复声明 columns/onSearch/onReset。旧 searchGrid、searchFormProps 已移除。

loading 默认同步查询按钮，可通过 searchProps.loading 独立设置。无查询字段时不渲染查询区。输入草稿归 QueryForm，已应用条件、数据、页码和每页数量归业务页面；刷新和翻页继续使用已应用条件。业务 onSearch 负责重置第一页、取消旧查询及旧结果保护。不要在 onReset 再次更新查询，否则会重复触发。

## SchemaForm

SchemaForm 不生成按钮，不提供 actions 或 onReset。默认单列；grid.column 和字段 colProps 支持多列与跨列，默认 gutter 同样为 [16,16]。

独立页面自行渲染业务按钮，通过 form.submit() 或原生按钮的 form 属性触发校验。弹层推荐为 SchemaForm.formProps.id 和 BaseModal/BaseDrawer.submitFormId 传相同的稳定 useId 值，保存按钮由弹层生成。业务复杂底部可继续用 BaseOverlayActions；不再经过 SchemaForm 搬移按钮。

```tsx
const formId = useId()

<BaseModal open title="编辑" submitFormId={formId} onRequestClose={onClose}>
  <SchemaForm
    columns={columns}
    formProps={{ id: formId }}
    onFinish={onSave}
  />
</BaseModal>
```

只有校验通过后，SchemaForm 才进入提交互斥并调用业务 onFinish；onFinish 必须返回实际 Promise。submitting 和 disabled 禁用字段，组件内同步锁防止重复提交，弹层场景统一加入关闭保护；校验失败不锁住弹层。不把 form.submit() 再套一层异步 runSubmit，否则可能阻止校验后的真正提交。

成功后的关闭、刷新由业务决定，失败保留输入；未处理异常只展示安全提示，不自动重试。库存等未知结果继续使用业务持久化原请求和原幂等键。SchemaForm 默认跟踪用户输入草稿，程序赋值、选择器和明细操作需额外登记 data-page-dirty；登录设置 trackDraft=false，敏感内容不进入存储。

initialValues 只用于初始化；切换编辑对象应重新挂载或明确重置。内部 Form 不搬到父组件，避免新建和编辑串值；外部 Form 实例仍由业务管理。主题、语言变化不得重建表单。

## 验证

覆盖两行边界、跨列与整行、操作区换行和 offset、折叠保值、重置一次查询、隐藏错误展开、容器缩放与零宽隐藏恢复、语言切换、原生区间值、嵌套字段和关联校验、无按钮表单的外部提交、弹层互斥和业务流程回归。实际视口和焦点视觉效果需浏览器验收。
