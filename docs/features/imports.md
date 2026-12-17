# 导入与异常恢复

`ImportsPage` 负责选择店铺、读取 JSON、提交及任务列表；`ImportItemModal` 展示任务项、尝试和操作历史。提交与人工恢复使用 `useDurableMutation` 保存原请求，见 [写入恢复](../architecture/durable-mutations.md)。

原解析重试沿用既有解析；重新解析先请求预览，确认时携带 `expected_resolution_id` 和 `preview_hash`。预览尚未取得时不能提交；版本或配置变化时按服务端错误提示重新预览。已展示的预览不会因为缓存页重新激活而静默替换。

页面根据任务状态、错误和 `import:retry`、`import:reparse` 能力控制入口；服务端仍会重新验证。活跃任务会触发列表更新，隐藏页面的查询需要取消。状态和业务规则见 [后端渠道导入设计](../../../liteoms-api/docs/design/channels-design.md)。
