# 公共表单与搜索表格

封装参考 Ant Design ProComponents 的配置化思路：
[ProTable](https://github.com/ant-design/pro-components/blob/master/guidelines/components/pro-table.md)
及 [SchemaForm](https://procomponents.ant.design/components/schema-form/)。
当前项目沿用 Ant Design，无需再安装 ProComponents。

## SchemaForm

位置：`src/shared/ui/SchemaForm.tsx`。

- `columns`：字段配置，包含字段 `key`、`label`、控件 `element`、
  Ant Design `rules` 及可选 `extra`。
- `form`：可选的 Ant Design Form 实例，允许外部提交、校验和重置。
- `initialValues`：首次挂载时的初始值；编辑不同记录应重新挂载或显式调用 Form API。
- `onFinish`：校验通过时返回值，不负责调用接口。
- `formProps`：扩展原生 Form 选项，例如 `name`、`preserve`、`clearOnDestroy`、
  `onValuesChange`；不能覆盖组件管理的 form、onFinish 等字段。
- 字段的 `itemProps`：扩展原生 Form.Item，例如 `validateFirst`、`dependencies`、
  `tooltip`，不能覆盖字段名称、标签、校验规则和控件。
- `disabled`：禁用字段；`layout`：表单布局。
- `actions`：替换默认按钮区域；传 `null` 隐藏，适用于弹窗自己管理按钮。

控件通过配置传入，能组合 Input、InputNumber、Select 等组件，避免公共层内置库存规则。
控件应支持 Ant Design Form 的 value/onChange 绑定。动态字段由调用方构造新的 columns。

## SearchTable

位置：`src/shared/ui/SearchTable.tsx`。

- `searchColumns` 配置搜索表单；搜索草稿保存在表单中，提交后的条件由页面保存。
- `columns` 沿用 Ant Design Table 的类型及渲染能力。
- 页面传入 `dataSource`、`rowKey`、`loading`、`error`。
- 分页由 `page`、`pageSize`、`total` 和 `onPageChange` 完全控制。
  切换每页数量时回调页码重置为 1。
- `onSearch`、`onReset`、`onRefresh` 只通知页面；页面自行更新参数、取消旧查询和请求接口。
- `toolbar` 可放置业务按钮；`scroll` 控制宽表滚动。
- `notice`：业务反馈插槽，例如成功提示；组件不负责产生业务结果。
- `tableProps`：扩展原生 Table 的选择、行事件、尺寸等配置；
  columns、dataSource、rowKey、loading、scroll 和 pagination 仍由专用属性控制。
- `paginationOptions`：扩展分页外观，例如 showTotal 和 pageSizeOptions；
  current、pageSize、total 和 onChange 仍由受控属性管理。
- `searchFormProps`：搜索 Form 的原生扩展，例如表单名称和布局样式类。

搜索、重置时的页码重置由页面负责，示例为 `InventoryPage.tsx`。
公共组件不包含业务路径、Fetch、会话、缓存或幂等处理。

用户和商品页面已复用这些组件。删除用户后的页码回退属于列表数据处理，
仍由 UsersPage 在请求完成后计算；公共表格不能仅根据本页数据自行决定业务状态。
商品编辑弹窗采用重新挂载及 clearOnDestroy 清理旧初始值；账号弹窗关闭后销毁，
避免再次新建时保留密码。编号只读、金额校验和业务确认提示仍由模块配置。

## 库存接入

`InventoryPage` 使用搜索表格，`MovementsModal` 使用同一组件显示流水分页。
`InventoryWriteModal` 使用配置表单，将补货与盘点差异保留在业务模块。
API 响应以 unknown 接收并校验；数量要求 JS 安全整数，不自动截断不安全数字。
补货及盘点的最终规则、权限和幂等结果以服务端为准。
SchemaForm 在未传 formProps.name 时为每个实例生成稳定的独立名称，避免搜索区与嵌套弹框同名字段出现重复 DOM ID；标签能准确关联自己的输入控件。调用方可以显式命名，但需保证同页唯一。

## 持久化写操作

`shared/hooks/use-durable-mutation.ts` 通过调用方传入的 parse、execute、onSuccess 管理原请求恢复，不内置业务接口。使用账号隔离的 storageKey，发送前先保存完整请求；结果未知时保留原内容，仅允许确认原操作。页面负责禁用新操作，公共 Hook 防止同次重复提交。订单与导入各自使用当前协议解析器，不自动兼容旧草稿或自动发出恢复请求。

## 紧凑布局与时间筛选

页面内容以 12、16、20px 为主要间距：页面留白 16×20px，窄屏 12px；卡片内容 16px，编辑表单项默认 16px，操作按钮组 12px。主题配置在 `src/app/theme.ts`，图标与标签内部微间距保持组件语义。

搜索区采用 Form 配合 Ant Design Row/Col。Form 保留值绑定、标签、校验及错误反馈；Row/Col 统一列宽和换行。单靠 inline Form 默认边距适合少量宽度各异的字段，但多条件时不易对齐且换行间距不足，因此当前搜索统一采用响应式栅格。

- SearchTable 默认 xs 一列、sm 两列、lg 三列、xl 四列，水平和垂直 gutter 都为 16px。
- `searchGrid` 可以覆盖 gutter、默认 column 和 actions；仅调整 gutter 时仍保留默认响应式列数。
- 字段的 `colProps` 覆盖对应断点宽度，例如 `{ xl: 12 }` 占宽屏两列。
- SchemaForm 的 `grid` 为可选配置，普通编辑表单继续使用原布局；未指定默认列宽时，每个字段占满一行。
- 栅格模式移除 Form.Item 底部默认外边距，避免与 gutter 叠加。按钮区跟随条件换行。

时间区间直接配置 Ant Design 的 `DatePicker.RangePicker`，不封装日期控件。表单和查询状态保存完整 Dayjs 区间，仅在 API 组装 HTTP 参数时拆成 created_from / created_to 并转为 ISO 时间。清空不携带任何端点；截止继续为不含上界。dayjs 作为显式直接依赖，版本与现有依赖树一致。

所有菜单及选择器搜索通过 SearchTable 统一使用 16px 横向、纵向 gutter；移除用户和商品页面的旧 users-filters flex 布局覆盖，避免不同菜单间距不一致。

## 缓存页生命周期

SchemaForm 编辑默认跟踪草稿，trackDraft=false 可用于查询等无保存语义的表单，SearchTable 已默认关闭。程序赋值、表格数量和文件读取需额外标记草稿。SearchTable 在已有数据时使用轻量更新提示，失败保留旧数据并给出说明。

PageModal、PagePopconfirm 沿用 Ant Design 原生参数，分别处理普通弹框恢复、临时确认关闭。页面可见性由共享 PageLifecycleContext 提供，不依赖 app 路由层。完整约定见 [路由页签设计](route-tabs.md)。
