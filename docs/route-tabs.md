# 路由页签与页面缓存

## 使用行为

- 页签位于头部和主体之间；工作台固定显示，其余菜单访问后加入，同一路径只有一个页签。
- 点击标签切换；右键提供“关闭其他”“关闭所有”。只有当前地址对应的标签右键显示“刷新”。右键打开菜单不会切换路由。
- 关闭当前页先返回左侧邻页，再考虑右侧，最后工作台；关闭所有回到工作台。“关闭其他”保留目标和工作台。
- 刷新仅重建当前页面实例，其他页面的筛选、输入和滚动不受影响。
- 有在途写请求的页面不能关闭或刷新；批量关闭先整体检查，不会关闭一半后失败。存在编辑草稿时统一确认一次。
- 正常切换菜单无需丢弃草稿。修改密码不缓存，菜单导航离开前提示；浏览器前进后退离开密码页直接销毁敏感内容。
- 每个菜单的主标题已移除，标题由菜单与页签表达；弹框、详情区域及工作台卡片标题保留。

## 两种状态的存活范围

| 状态 | 切换菜单 | 浏览器刷新 | 浏览器标签页关闭 |
| --- | --- | --- | --- |
| 已打开的菜单和顺序 | 保留 | sessionStorage 恢复 | 通常清除 |
| 表单、筛选、分页、滚动等页面内存 | 保留 | 重建 | 清除 |
| 未确认写操作的原请求 | 保留 | 按账号恢复 | 遵循原有 sessionStorage 生命周期 |
| 密码等敏感表单 | 隐藏时清理 | 清理 | 清理 |

浏览器的“恢复上次会话”可能自行恢复 sessionStorage；应用不能保证浏览器级别的安全擦除。页签只存版本和允许访问的路径，业务数据及密码不放入菜单记录。

## 代码职责

| 位置 | 职责 |
| --- | --- |
| app/route-catalog.tsx | 菜单元数据、访问范围、懒加载和独立 Routes location |
| app/route-tabs/RouteWorkspace.tsx | 页签调度、URL 同步、关闭/刷新/退出保护 |
| app/route-tabs/tab-state.ts | 关闭范围及关闭后目的地的纯函数 |
| app/route-tabs/tab-storage.ts | 按账号保存、过滤、恢复菜单记录 |
| app/route-tabs/CachedPage.tsx | Activity、独立滚动、弹层容器、单页错误边界 |
| shared/api/mutation-tracker.ts | 请求开始时捕获所属实例，finally 完成登记 |
| shared/hooks/page-lifecycle.tsx | 向公共组件提供页面可见性，不依赖 app 层 |
| shared/ui/PageModal.tsx、PagePopconfirm.tsx | 使用原生 Ant Design 参数，处理缓存页弹层生命周期 |
| shared/ui/SchemaForm.tsx | 编辑表单用户输入时标记草稿；搜索关闭草稿跟踪 |

页签身份由规范路径确定，刷新版本决定是否创建新实例；账号或角色变化时布局整体重建。恢复的菜单只创建标签记录，首次点击才挂载页面，避免登录后一次请求所有菜单。

每个页面用自己的 Routes location，隐藏页面不读取别的页面的匹配上下文。缓存最多为当前菜单目录中的 8 个页面，不做会悄悄丢失草稿的自动淘汰。

## Activity 与业务 Effect

Activity 隐藏时保留组件状态和 DOM，并清理 Effect；重新显示时重新执行 Effect。参考 [React Activity 文档](https://react.dev/reference/react/Activity)。

- 查询必须使用 AbortController 并在清理时取消，返回结果先检查 signal。隐藏页不继续轮询；激活后读取最新列表。
- 后台查询保留原有行；失败显示错误及旧数据说明。有数据时显示轻量更新提示，不覆盖整表加载遮罩。
- 编辑快照例外：履约的订单版本、重新解析的预览指纹一经展示，不因激活而悄悄更新。版本冲突仍交给服务端拒绝，用户重新打开核对。
- 写请求不因隐藏而取消。全局计数在 Activity 外保留，直到响应正文读取或失败处理结束；未知结果仍使用原业务持久化请求机制确认，关闭路由页签不清掉该记录。
- Modal 挂在页面自己的容器中，隐藏时关闭焦点与展示状态，返回恢复普通编辑。临时 Popconfirm 不恢复；原生 Select/RangePicker 切菜单时接收关闭事件。
- 业务员初始密码额外 resetFields，避免 Form store 清空后保留的输入控件 DOM 仍显示密码。
- 单页渲染错误由该页错误边界接管，可右键当前标签刷新；其他页签继续使用。

## 扩展约定

1. 新菜单同时在路由目录及 RouteView 登记，禁止从 sessionStorage 接受任意路径或历史权限。
2. 业务请求统一经过 requestJson；写操作由用户在活动页发起，禁止隐藏页面自动发起新写入或自动重放未知请求。
3. 普通编辑使用 SchemaForm，搜索使用 SearchTable。表格数量、SKU 选择、文件读取等通过程序赋值的草稿，额外在所属 DOM 标记 data-page-dirty=true。
4. 缓存页弹框使用 PageModal，临时确认使用 PagePopconfirm；不要自行把弹层挂到全局 body。日期范围继续直接使用原生 DatePicker.RangePicker。
5. 关闭、刷新及退出只删除页签自身记录，不使用 sessionStorage.clear()。强制会话失效直接卸载全部缓存，防止旧账号内容继续展示。
6. 浏览器离开时有草稿或在途请求，注册 beforeunload 原生提示；浏览器决定是否实际展示，不能将其当作事务保证。

## 验证

- route-tabs.test.tsx 覆盖路径过滤、账号隔离、关闭顺序、懒恢复、路由上下文、滚动、查询清理、草稿确认、当前页刷新、隐藏提交保护和弹框恢复。
- App.test.tsx 使用真实布局与业务页面，在 StrictMode 下验证编辑切页恢复、权限过滤、退出清理及敏感密码清理；网络使用显式测试响应。
- 运行 npm test -- --maxWorkers=2 和 npm run build。布局视觉、移动端溢出和真实浏览器焦点仍需浏览器验证。

## 布局样式

布局已迁移到 Tailwind。缓存页仍使用独立绝对定位滚动容器，并显式保护 hidden 属性；不更换 Activity、页面实例版本或滚动 ref。页面留白 12px、最大宽度 90rem，区块间距 16px。Tabs 内部布局使用官方 classNames.header/body，不依赖全局选择器。测试通过 data-route-page、data-route-tab-label 定位，不依赖样式类名。
