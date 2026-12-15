# 查询表格

SearchTable 基于 Ant Design Table，组合 QueryForm、列表头部、反馈区和受控分页；不内置 request、业务权限、导出或写请求重试。表格列继续使用原生 columns，不重写排序、选择、展开和固定列协议。

## 区域与容器

查询区和列表区分别展示，默认 card；container="plain" 适用于抽屉和内嵌明细。容器模式切换只改变 Card 外观，不重建查询输入。无查询字段或无头部内容时不生成空区域。外围间距16px，业务按钮间距12px，工具图标紧凑排列。

头部 header 接受 content、actions、extra 三个 ReactNode，分别为左侧上下文、右侧业务操作和最右工具扩展，公共层不解析、不克隆节点。没有默认菜单标题。header=false 隐藏整个头部；只有业务操作与工具同时存在时才显示分隔线。窄容器自然换行，图标工具保持一组。

## 工具与列配置

options 默认开启密度，有 onRefresh 才显示刷新；columnSettings 显式开启。options=false 禁用内置工具，仍可渲染业务节点。刷新只通知业务读取已应用筛选和页码，不提交查询草稿；加载期间禁止重复刷新，不统一禁用业务按钮。

密度对应原生 large/middle/small，默认 middle，可用 defaultSize 指定初始值。密度菜单提供“重置表格设置”，恢复初始密度及全部可配置列；列设置面板的“重置”仅恢复列显示。不会改变查询、分页、勾选或发出请求。

列设置使用稳定 columns[].key，缺少或重复 key 的列不提供隐藏入口；配置标签默认来自 title，函数标题回退 key，可由 columnSettings 的 key/label/required 覆盖。分组结构保留，只控制叶子显示。原生 hidden 和 responsive 限制不会被用户设置绕过，右侧固定列默认必须显示；至少保留一个普通数据列。首版不提供列拖拽、列宽调整和固定位置设置。

tableKey 存在且应用提供 UserScopeContext 时，将密度和隐藏列 key 保存到按账号角色隔离的 sessionStorage；无任一标识只使用内存。存储损坏或禁用回退默认，失效 key 在应用时忽略，新列默认显示，不保存行数据或选择状态。表格 key 应在同一账号中唯一，不能使用翻译后的标题。主题语言切换不修改 key。

工具面板相互关闭，页签隐藏卸载工具层以关闭临时面板；设置保留在外层，返回页面继续使用。

## 分页和原生扩展

pagination=false 表示不分页，否则传 current、pageSize、total、onChange 及原生展示属性。默认显示总数和每页数量；切换每页数量从第一页开始。删除后的页码回退由业务决定。旧 page/pageSize/total/onPageChange/paginationOptions 顶层参数已合并，不保留双入口。

分页与排序/筛选通过原生 Table.onChange 的 action 区分；paginate 只通知 pagination.onChange，sort/filter 只通知 onTableChange。原生分页配置的 onChange/onShowSizeChange 不另行绑定业务回调，避免表头筛选内部重置页码时重复发请求。服务端排序配置 sorter=true，参数白名单和页码重置由业务处理；公共层不自动对当前页数据排序。

rowSelection 直接使用原生配置，选择受控并由业务清理。tableProps 支持展开、空状态、单元格等其他原生能力，不能重复声明组件专用字段。宽表 scroll.x、固定操作列 fixed:right 沿用原生配置，不做自动高度计算。编辑明细使用 plain、header=false、options=false、pagination=false，保留原来的数量输入和确认按钮。

## 加载与错误

首次读取使用 Table loading；已有行更新时保留行并显示轻量状态。读取失败展示安全错误和可用重试按钮，旧数据继续显示但明确提示未更新；无数据时显示加载失败文案，避免误认没有业务记录。业务 notice 原样展示。依赖最新版本的行操作由业务决定禁用或重新读取，不把读取失败当作操作权限。

## 页面接入与验证

商品、用户、库存、订单、仓库、渠道、字典和导入列表已迁移，菜单列表显式启用列设置并提供稳定 tableKey；抽屉、选择器和历史列表使用 plain。原生订单草稿、履约数量及历史单据、解析明细同样使用公共表格的无分页模式，不增加工具栏或改变业务编辑规则。业务操作通过 header.actions 传入。

验证包括头部节点、容器切换保值、分页与表头筛选单次通知、列设置限制和账号隔离、页面隐藏关闭工具层、密度不触发请求、旧数据反馈及原有业务回归。浏览器真实窄屏、浮层和固定列效果仍需服务启动后的视觉验收。

## 列宽与布局

列配置沿用 Ant Design 原生属性。名称、编码、单号和说明等内容列按实际需要配置 minWidth，配合 tableProps.tableLayout='auto'；数量、状态与操作列保留明确宽度。宽表使用 scroll.x 和原生固定列，横向滚动宽度应与列宽总量匹配。

minWidth 仅在 auto 布局生效。使用原生 ellipsis 的商品、字典表保留 fixed 布局，为各列设置 width，避免省略行为与最小宽度互相冲突。不在 SearchTable 内全局强制布局，也不添加自定义顶层 minWidth。
