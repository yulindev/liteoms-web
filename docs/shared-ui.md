# 公共表单与搜索表格

封装参考 Ant Design ProComponents 的配置化思路：
[ProTable](https://github.com/ant-design/pro-components/blob/master/guidelines/components/pro-table.md)
及 [SchemaForm](https://procomponents.ant.design/components/schema-form/)。
当前项目沿用 Ant Design，无需再安装 ProComponents。

## 查询、提交和表格

查询使用 query-form/QueryForm，提交使用无按钮的 schema-form/SchemaForm，字段配置由 form-fields 共享。search-table/SearchTable 组合查询区、工具栏、反馈和分页表格，请求归业务页面。

尺寸、两行折叠、offset、重置语义、字段关联及迁移约定见[查询与提交表单](forms.md)。SchemaForm 不再提供 actions/onReset；弹层保存按钮通过 submitFormId 关联原生表单。SearchTable 的查询扩展集中到 searchProps，旧 searchGrid/searchFormProps 已移除。

表格数据、columns、rowKey、loading 和 pagination 保持受控；tableProps 保留其他原生扩展，不能覆盖已明确管理的数据、展示状态和分页字段。旧顶层分页属性及 paginationOptions 已合并为分页对象，toolbar 改为 header.actions。具体头部、列设置和事件约定见[查询表格](search-table.md)。搜索及重置回到第一页由业务 onSearch 统一处理；删除后页码回退仍属业务数据逻辑。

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

- QueryForm 按表单容器宽度选择一至四列，水平和垂直 gutter 都为 16px。
- `searchProps.grid` 可覆盖 gutter、默认 column 和 actionSpan，操作区 offset 由公共布局计算。
- 字段的 `colProps` 覆盖对应断点宽度，例如 `{ xl: 12 }` 占宽屏两列。
- SchemaForm 默认单列并使用原生栅格；可选 grid 和字段 colProps 用于多列及跨列。
- 栅格模式移除 Form.Item 底部默认外边距，避免与 gutter 叠加。查询按钮区通过原生 offset 保持末行右对齐。

时间区间直接配置 Ant Design 的 `DatePicker.RangePicker`，不封装日期控件。表单和查询状态保存完整 Dayjs 区间，仅在 API 组装 HTTP 参数时拆成 created_from / created_to 并转为 ISO 时间。清空不携带任何端点；截止继续为不含上界。dayjs 作为显式直接依赖，版本与现有依赖树一致。

所有菜单及选择器搜索通过 SearchTable 统一使用 16px 横向、纵向 gutter；移除用户和商品页面的旧 users-filters flex 布局覆盖，避免不同菜单间距不一致。

## 缓存页生命周期

SchemaForm 编辑默认跟踪草稿，trackDraft=false 可用于查询等无保存语义的表单，SearchTable 组合的 QueryForm 不产生草稿标记。程序赋值、表格数量和文件读取需额外标记草稿。SearchTable 在已有数据时使用轻量更新提示，失败保留旧数据并给出说明。

BaseModal、BaseDrawer 统一编辑和详情弹层，PagePopconfirm 处理临时确认关闭。尺寸、固定底部、提交及草稿关闭保护见[公共弹框与抽屉](base-overlays.md)。页面可见性由共享 PageLifecycleContext 提供，不依赖 app 路由层。完整约定见 [路由页签设计](route-tabs.md)。

## Tailwind 样式约定

布局与静态宽度直接在所属 JSX 声明，统一从 `src/app/styles.css` 生成；旧 app.css 已移除。搜索控件明确使用 `w-full min-w-0`，不使用固定最小宽度和全局 `.ant-*` 选择器。栅格间距由 Row/Col 的 16px gutter 管理；SchemaForm 在栅格模式为 Form.Item 设置 `mb-0 min-w-0`，字段级 itemProps.className 不应加入冲突的间距类。搜索操作使用原生 Space wrap。

BaseModal、BaseDrawer 的正文包装层提供直接子元素 16px 间距；通过官方 styles、classNames 调整语义区域，结构性滚动和视口限制由公共组件维护。普通确认框使用 Ant Design 自身布局，不套用业务正文间距。主题 Token 继续管理卡片和普通表单内部间距。

页面区块由缓存内容容器统一分隔，业务页不要再叠加提示框底部 margin。断点显式使用 768px、576px 配合 Ant Design，不用 Tailwind 默认 sm/lg 去替换搜索列数。仅布局相关规则迁移，表格 scroll 等原生属性保留，弹层宽度统一通过 size 或 contentWidth 配置。

## 表格行内操作

操作列使用原生 Button 的 `variant="text"` 和默认 `size="small"`，查看、编辑和选择使用 primary，删除、停用、下架及业务取消使用 danger；辅助取消使用 default。行内操作不再使用 Space 包装来增加间距或换行。搜索及工具栏按钮保持原有层级。

直接危险动作使用 PagePopconfirm，说明对象及业务影响，提交期间同时锁定触发和确认按钮；删除账号、禁用账号、下架商品和停用仓库均执行确认。订单取消、盘点等需要输入信息的操作保留表单确认，不重复叠加气泡。订单草稿行移除也需确认，确认仅改变本地草稿，不修改库存。

## 宽表操作列固定

字段较多或需要横向滚动的列表，将操作列放在末尾并配置原生 `fixed: 'right'`、明确的像素 width 和 `scroll.x`。列宽按最大按钮组合预留，操作列使用 whitespace-nowrap 防止挤压换行。商品的规格维护与状态操作作为相邻的右侧固定列，普通单号、订单链接仍是数据列。短表不强制固定。

固定规则由业务列配置表达，SearchTable 继续原样透传 columns 与 scroll，不猜测列标题、不引入自动列数阈值或自定义 sticky CSS。当前覆盖商品、库存、订单、用户、渠道店铺、导入任务和明细、库存选择及订单草稿明细。
