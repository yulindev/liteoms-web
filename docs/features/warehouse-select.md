# 仓库远程选择

`features/warehouses/hooks/use-warehouse-options` 和 `components/WarehouseSelect` 封装仓库 lookups。关键词搜索使用 300ms 防抖，滚动分页并按 ID 去重；关键词变化、关闭或隐藏时取消旧请求，避免迟到结果覆盖当前选项。

已选仓库通过详情 lookup 单独回显，不依赖当前搜索页。回显失败保留选择并允许重试，404 与网络失败分开处理；停用仓可用于查询历史数据，写入仍以对应业务校验为准。工作台筛选和缓存见 [业务工作台](dashboard.md)。
