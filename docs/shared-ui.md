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
