# 订单创建与履约

`OrdersPage` 负责筛选、列表、详情和写入恢复；`CreateOrderModal` 收集仓库、收货信息和 SKU 明细。创建请求生成 `request_id`，服务端负责最终权限、库存和业务校验。

`FulfillmentModal` 基于打开时的订单详情提交取消或发货，明细携带订单行和数量，`expected_order_version` 使用该详情版本。取消另需原因分类和说明。编辑期间不要因 Activity 重新激活而静默替换版本；版本冲突时关闭、刷新并由用户重新核对。

订单创建和履约由页面的 `useDurableMutation` 保留未知结果的原请求，刷新后可恢复但不会自动发送；见 [写入恢复](../architecture/durable-mutations.md)。`OrderDetailModal` 和 `OrderHistory` 负责详情及历史展示。业务规则以 [后端履约设计](../../../liteoms-api/docs/design/fulfillment-design.md) 及接口契约为准。
