# LiteOMS Web

LiteOMS 管理后台。提供账号登录、会话恢复、角色展示和退出。后台使用 Ant Design 布局，管理员可通过左侧菜单进入用户管理，分页筛选、新建、启用、禁用和逻辑删除业务员。登录、搜索及新建表单使用 `Form.Item.rules` 校验。

商品管理对登录用户开放查询，管理员可以新建草稿商品、编辑默认 SKU 价格和上下架。商品与 SKU 编号创建后不可修改；价格以分输入。使用前需先执行后端第 3 号数据库迁移。

## 本地开发

使用 Node.js 22.12+（22.x）或 24+ 和 npm。先按 [LiteOMS API README](../liteoms-api/README.md) 启动后端并准备测试账号。

```powershell
npm ci
npm run dev
```

打开终端打印的本地地址。Vite 将浏览器发出的 `/api/*` 请求转发到 `http://127.0.0.1:8080`，转发时移除 `/api` 前缀。后端地址不同时，复制 `.env.example` 为 `.env.local` 后修改 `LITEOMS_API_TARGET`。验证代理可访问 `/api/health`。

## 检查与联调

```powershell
npm run typecheck
npm run build
```

- 在登录页提交空表单，确认字段错误出现且没有发出登录请求。尝试包含多字节字符的超长账号或密码，确认按 UTF-8 字节数拦截。
- 用有效账号登录，确认首页展示账号和角色。刷新后应恢复会话，退出后再次访问首页应回到登录页。
- 使用错误密码应保留表单并显示错误。会话检查遇到服务异常时显示重试入口，退出结果未知时可再次发起退出。
- 用管理员登录并进入用户管理，验证筛选、分页、创建、禁用、启用和删除。已删除账号名仍不可复用。业务员直接访问 `/users` 应收到页面的无权限提示。
- 在业务员使用后台期间由管理员禁用该账号。随后若有受保护 API 请求返回 `401`，应清理后台页面并回到登录页。

## 公共请求层

`src/shared/api/http-client.ts` 使用浏览器 Fetch，统一同源 Cookie、查询参数、JSON、15 秒超时、取消及错误处理。受保护 API 标记 `requiresSession` 后，`401` 由应用统一处理，`403` 保留在页面显示。写请求失败后可先刷新确认结果。

当前的 API 以同源 JSON 为主，使用 Fetch 即可覆盖这些需求，且无需新依赖。Axios 提供实例、拦截器和转换能力，适合以后出现多套请求配置或更复杂传输需求时评估。umi-request 提供 Fetch 中间件、拦截器和可选缓存，在目前的 Vite 项目中收益有限。 [Fetch 标准](https://fetch.spec.whatwg.org/) · [Axios 拦截器](https://axios-http.com/docs/interceptors) · [umi-request 功能](https://github.com/umijs/umi-request)

## 部署路径

将 `dist/` 作为 SPA 静态资源部署，`/login` 等页面路径回退到 `index.html`。在同一站点配置 `/api/*` 反向代理，移除 `/api` 前缀后转发到后端。HTTPS 环境按后端配置启用 Secure Cookie。
