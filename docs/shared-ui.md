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

页面内容以 12、16、20px 为主要间距：页面留白窄屏12px、桌面16px；卡片内容 16px，编辑表单项默认 16px，操作按钮组 12px。主题配置在 `src/app/theme.ts`，图标与标签内部微间距保持组件语义。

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

## Tailwind 样式约定

布局与静态宽度直接在所属 JSX 声明，统一从 `src/app/styles.css` 生成；旧 app.css 已移除。搜索控件明确使用 `w-full min-w-0`，不使用固定最小宽度和全局 `.ant-*` 选择器。栅格间距由 Row/Col 的 16px gutter 管理；SchemaForm 在栅格模式为 Form.Item 设置 `mb-0 min-w-0`，字段级 itemProps.className 不应加入冲突的间距类。搜索操作使用原生 Space wrap。

PageModal 通过官方 classNames.body 默认设置正文直接子元素的 16px 间距，调用方 body 类名可完整替换默认规则；对象与回调形式均保留，styles 原样透传。普通确认框使用 Ant Design 自身布局，不套用业务正文间距。主题 Token 继续管理卡片和普通表单内部间距。

页面区块由缓存内容容器统一分隔，业务页不要再叠加提示框底部 margin。断点显式使用 768px、576px 配合 Ant Design，不用 Tailwind 默认 sm/lg 去替换搜索列数。仅布局相关规则迁移，表格 scroll、弹框 width 等原生属性保留。

## 表格行内操作

操作列使用原生 Button 的 `variant="text"` 和默认 `size="small"`，查看、编辑和选择使用 primary，删除、停用、下架及业务取消使用 danger；辅助取消使用 default。行内操作不再使用 Space 包装来增加间距或换行。搜索及工具栏按钮保持原有层级。

直接危险动作使用 PagePopconfirm，说明对象及业务影响，提交期间同时锁定触发和确认按钮；删除账号、禁用账号、下架商品和停用仓库均执行确认。订单取消、盘点等需要输入信息的操作保留表单确认，不重复叠加气泡。订单草稿行移除也需确认，确认仅改变本地草稿，不修改库存。

## 宽表操作列固定

字段较多或需要横向滚动的列表，将操作列放在末尾并配置原生 `fixed: 'right'`、明确的像素 width 和 `scroll.x`。列宽按最大按钮组合预留，操作列使用 whitespace-nowrap 防止挤压换行。商品的规格维护与状态操作作为相邻的右侧固定列，普通单号、订单链接仍是数据列。短表不强制固定。

固定规则由业务列配置表达，SearchTable 继续原样透传 columns 与 scroll，不猜测列标题、不引入自动列数阈值或自定义 sticky CSS。当前覆盖商品、库存、订单、用户、渠道店铺、导入任务和明细、库存选择及订单草稿明细。
