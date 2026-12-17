# 公共 UI 概览

公共组件负责布局和交互，业务页面负责请求、权限、参数转换及数据状态。

| 需求 | 组件与详细约定 |
| --- | --- |
| 查询和编辑 | [QueryForm 与 SchemaForm](forms.md)：字段、校验和草稿 |
| 列表 | [SearchTable](search-table.md)：查询区、表格、分页和列设置 |
| 弹层 | [BaseModal、BaseDrawer](base-overlays.md)：提交和关闭保护 |
| 危险动作确认 | `PagePopconfirm`，配合缓存页面生命周期使用 |
| 未知结果写入 | [写入恢复](../architecture/durable-mutations.md)：原请求及幂等键 |

布局使用项目主题、Ant Design 栅格及 Tailwind；避免全局 `.ant-*` 覆盖。宽表固定操作列和横向滚动由业务列配置。缓存页程序赋值、选择器及明细操作需要显式标记草稿，见 [路由页签](../architecture/route-tabs.md)。
