# LiteOMS Web

通过服务端授权导航树和稳定 `route_id` 渲染菜单与页面，业务操作按具体能力展示。设计见 [动态菜单与授权管理](docs/features/access.md)，文档入口见 [文档导航](docs/README.md)。

LiteOMS 管理后台。提供账号登录、会话恢复、角色展示和退出。后台使用 Ant Design 布局，用户管理按具体能力提供分页筛选、新建、启用、禁用和逻辑删除。登录、搜索及新建表单使用 `Form.Item.rules` 校验。

商品查询与维护按服务端授予的能力开放。支持创建草稿、维护 SKU 和上下架；商品与 SKU 编号不可修改，价格以分输入。

库存页面支持搜索、分页、流水查看、补货和盘点，入口按具体能力开放。
写入结果未知时保留原请求，支持原内容确认；恢复记录按账号保存于 sessionStorage，不含登录凭据。

公共配置组件的参数和扩展方式见 [组件说明](docs/components/shared-ui.md)。
用户、商品和库存模块已复用搜索分页表格及配置表单；请求、角色权限、确认操作、
分页回退与领域校验继续由对应业务模块负责。

## 本地开发

使用 Node.js 22.12+（22.x）或 24+ 和 npm。先按 [LiteOMS API README](../liteoms-api/README.md) 启动后端并准备测试账号。

```powershell
npm install
npm run dev
```

打开终端打印的本地地址。Vite 将浏览器发出的 `/api/*` 请求转发到 `http://127.0.0.1:8080`，转发时移除 `/api` 前缀。后端地址不同时，复制 `.env.example` 为 `.env.local` 后修改 `LITEOMS_API_TARGET`。验证代理可访问 `/api/health`。

## 检查与联调

```powershell
npm run typecheck
npm run build
```

运行 `npm test` 验证配置表单、搜索重置分页、库存只读入口、盘点冲突及超时重试。
这些交互测试使用模拟接口，真实数据库事务和权限由后端集成测试覆盖。

- 在登录页提交空表单，确认字段错误出现且没有发出登录请求。尝试包含多字节字符的超长账号或密码，确认按 UTF-8 字节数拦截。
- 用有效账号登录，确认进入工作台。刷新后应恢复会话，退出后再次访问首页应回到登录页。
- 使用错误密码应保留表单并显示错误。会话检查遇到服务异常时显示重试入口，退出结果未知时可再次发起退出。
- 用管理员登录并进入用户管理，验证筛选、分页、创建、禁用、启用和删除。已删除账号名仍不可复用。业务员直接访问 `/users` 应收到页面的无权限提示。
- 在业务员使用后台期间由管理员禁用该账号。随后若有受保护 API 请求返回 `401`，应清理后台页面并回到登录页。

## 公共请求层

`src/shared/api/http-client.ts` 使用浏览器 Fetch，统一同源 Cookie、查询参数、JSON、15 秒超时、取消及错误处理。受保护 API 标记 `requiresSession` 后，`401` 通知应用会话过期，`403` 通知重新检查授权并由页面反馈。写入结果未知时遵循[原请求恢复规则](docs/architecture/durable-mutations.md)。

当前的 API 以同源 JSON 为主，使用 Fetch 即可覆盖这些需求，且无需新依赖。Axios 提供实例、拦截器和转换能力，适合以后出现多套请求配置或更复杂传输需求时评估。umi-request 提供 Fetch 中间件、拦截器和可选缓存，在目前的 Vite 项目中收益有限。 [Fetch 标准](https://fetch.spec.whatwg.org/) · [Axios 拦截器](https://axios-http.com/docs/interceptors) · [umi-request 功能](https://github.com/umijs/umi-request)

## 部署路径

将 `dist/` 作为 SPA 静态资源部署，`/login` 等页面路径回退到 `index.html`。在同一站点配置 `/api/*` 反向代理，移除 `/api` 前缀后转发到后端。HTTPS 环境按后端配置启用 Secure Cookie。

## 多仓与手工订单

新增仓库管理、多 SKU 维护、SKU 加入仓库、仓库库存筛选及手工订单。库存路径使用列表 `id`，不能使用 `sku_id`。仓库、库存和订单操作按具体能力开放，订单读取与取消按各自数据范围授权。

创建订单先选择启用仓库，再选择本仓 SKU，可用量是查询快照；成交价格和库存校验以后端为准。订单创建立即预留，必填收货快照。部分取消与分批发货按明细输入明确数量并绑定订单版本；详情展示数量进度、金额、单据与分页时间线。

订单未知结果与库存一样按账号保存原请求，在同标签页刷新后可通过“确认原操作结果”重试；确认前禁止新操作。关闭应用内路由页签不会删除原请求；浏览器标签页关闭后的存储生命周期取决于浏览器会话恢复行为。仓库与订单页面按路由延迟加载，继续复用 SearchTable、SchemaForm。

建议联调：管理员查看演示订单并发货，检查实际库存与预留同时减少；另建订单后取消，检查仅预留减少。使用操作员验证只能访问自己的订单，无法发货。后台设计与数量规则见 [多仓与订单指南](../liteoms-api/docs/design/fulfillment-design.md)。

## 渠道与导入

具有对应能力的用户可访问“渠道店铺”和“导入与异常”。先配置店铺仓库及外部 SKU 映射，再下载样例或上传最多 2 MiB 的 JSON 文件。任务由后端工作器处理，页面展示汇总、逐项错误和内部订单链接；工作器可通过后端配置禁用。

库存不足修复后可沿用原解析重试；变更仓库或映射时先查看新旧解析，再填写原因确认重新解析。确认绑定原解析 ID 与预览指纹，配置变化时要求重新预览。任务请求未知结果按账号保存，确认原操作前不允许新写入。

订单单据、执行历史、人工恢复记录、解析版本都支持分页。库存“占用”入口追溯预留订单，操作员只能看到自己的订单。设计说明见 [渠道导入设计](../liteoms-api/docs/design/channels-design.md)。

## 路由页签与页面缓存

头部与主体之间新增路由页签。右键可关闭其他或关闭所有；只有当前标签展示刷新。菜单切换保留页面内存状态，浏览器刷新仅恢复菜单记录，密码不缓存。提交进行中禁止销毁相关页面，丢弃编辑需确认。详见 [路由页签设计与扩展约定](docs/architecture/route-tabs.md)。

## Tailwind CSS

已锁定 `tailwindcss@4.3.5`、`@tailwindcss/vite@4.3.5`，由 Vite 官方插件生成样式，无需单独运行 CLI。入口为 `src/app/styles.css`，仅扫描 `src` 目录。

样式层级为 `theme → base → antd → components → utilities`，使用 Ant Design 官方 `StyleProvider layer`。保留既有 Ant Design reset，不启用 Tailwind Preflight；Ant Design 内部外观优先通过主题 Token 调整，工具类负责布局和响应式。项目普通 CSS 经统一入口进入 components 层，不要再从 TSX 单独导入无层级 CSS。

应用布局、路由页签、公共搜索表单及业务页面静态样式已迁移到 Tailwind CSS，旧 `app.css` 已移除。组件内部间距使用 Ant Design Token、Row/Col gutter 和 Tailwind 工具类；避免重复叠加间距。依赖安装使用 `npm install`，验证运行 `npm test -- --maxWorkers=2` 和 `npm run build`。

## 字典管理

具有对应能力的用户通过字典管理菜单维护类型与选项。已登录用户按认证作用域读取有效字典，内存读取并用 sessionStorage 保留本标签页刷新缓存。订单取消和库存盘点已接入原因分类。交互、缓存及接口约定见 [字典功能说明](docs/features/dictionaries.md)。

## 应用外壳与国际化

头部单行展示五个业务模块与主题、语言、账号图标；侧栏按模块分组，窄屏使用抽屉。支持简体中文、英文及浅色/深色/系统主题，搜索只预留扩展位置。主题、语言长期保存，侧栏与页签按账号角色会话隔离；工作台增加权限过滤的快捷入口。

代码拆分、存储约定和扩展方式见[应用外壳说明](docs/architecture/application-shell.md)。菜单和角色管理已接入服务端授权；页面组件由本地路由注册表加载。

## 代码格式与检查

项目使用本地 Prettier、ESLint Flat Config 和 EditorConfig；Git 通过 `.gitattributes` 统一文本换行为 LF。详细规则见 AGENTS.md 的代码排版与可读性约束。

| 命令                         | 用途                                           |
| ---------------------------- | ---------------------------------------------- |
| `npm run format`             | 格式化源码、测试、配置与文档                   |
| `npm run format:check`       | 只检查排版，不修改文件                         |
| `npm run lint`               | 检查 TypeScript、类型导入和 Hooks 依赖，零警告 |
| `npm run lint:fix`           | 自动修复明确可修复项，不代替人工审查           |
| `npm run check`              | 依次执行格式、ESLint 和类型检查                |
| `npm test -- --maxWorkers=2` | 业务与交互回归                                 |
| `npm run build`              | 类型检查与生产构建                             |

默认 2 空格、建议行宽 100、TS 单引号、JSX 双引号、无分号、尾随逗号；多属性 JSX 每行一个属性。长文案和 Tailwind 类名不为凑行宽随意拆接。编辑器保存格式化应使用项目版本和配置。

`node_modules`、`dist`、`coverage`、锁文件和本地环境配置不参与格式化；锁文件按仓库约定忽略提交。

## 公共弹框与抽屉

编辑与详情统一使用 BaseModal、BaseDrawer；无按钮的 SchemaForm 通过表单 ID 关联固定底部保存入口。组件选择、尺寸、加载与提交、草稿关闭检查及缓存页面行为见[公共弹框与抽屉说明](docs/components/base-overlays.md)。

查询区与表格组合、两行折叠、操作区 offset、字段联动及 UI 目录约定见[查询与提交表单](docs/components/forms.md)。

SearchTable 头部采用自定义业务节点与内置图标工具组合，支持 card/plain、列显示及账号隔离的会话偏好，分页统一为受控对象。接口和接入说明见[查询表格](docs/components/search-table.md)。

## 文档维护规范

- **README 范围**：维护项目概述、环境要求、安装启动、必要配置、验证与部署。新增功能影响这些内容时，更新对应章节；功能概述保持简短，不按开发批次追加页面功能专节。
- **详细内容归属**：导航、路由和缓存等架构说明放入 `docs/architecture/`；公共组件的参数、交互和接入约定放入 `docs/components/`；业务页面的筛选、状态和操作流程放入 `docs/features/`。
- **联调说明**：前端文档记录接口使用方式、字段映射和异常交互，完整接口契约、数据库初始化及迁移步骤链接到后端文档，保持与实际接口一致。
- **单一来源**：同一规则或操作流程保持一个主要维护位置，其他文档使用相对链接引用；新增专题同步更新 [文档导航](docs/README.md)。开发过程和阶段性完成记录通过 Git 查询。
- **格式与校验**：README、导航及短篇说明的标题不编号；长篇指南按章节编号。修改后检查标题层级、命令、示例和本地链接，清理失效说明，避免写入凭据或真实敏感数据。
