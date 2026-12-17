# HTTP 与会话错误

`shared/api/http-client.ts` 的 `requestJson` 使用同源 `/api`、Cookie 和 15 秒超时，支持调用方传入 AbortSignal。条件查询可处理 ETag 和 304；返回值为 `unknown`，业务 API 负责校验形状。写请求通过 `mutation-tracker` 登记到正文读取和错误处理结束。

`HttpError` 区分 HTTP、网络、超时和无效响应。`getRequestError` 映射稳定错误码，不直接展示服务端错误原文。标记 `requiresSession` 的请求遇到 401 时发出会话过期事件，403 时通知授权变化；登录和初始会话检查自行处理 401。

查询应在页面隐藏或卸载时取消，并防止过期结果覆盖当前数据。写请求不因页面隐藏而取消，也不自动重试；结果未知的处理见 [写入恢复](durable-mutations.md)。授权重新读取及失败策略见 [动态授权](../features/access.md)。
