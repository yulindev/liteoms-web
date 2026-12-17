# 字典管理与共享缓存

类型 ID 保存在 URL，筛选和分页保存在 Activity 内存；左侧筛选不改变当前类型选择。管理列表包含停用数据，与可用快照分离。手工同步及写入后刷新有请求互斥和旧结果保护。

资料编辑复用SchemaForm、BaseModal，停用使用PagePopconfirm。编码创建后只读。资料修改必须先读取详情版本，版本冲突保留表单，用户主动重新读取；结果未知时保留原请求并显式确认。保存成功后独立同步业务快照，缓存同步失败不会重新提交保存。

shared/dictionaries负责可用数据：

- DictionaryProvider在认证作用域内初始化，账号和角色共同组成缓存键。
- useDictionary(typeCode)提供type、options、loading、error、refresh。
- getDictionaryLabel(typeCode,itemCode)供普通工具函数读取当前内存索引，缺失返回undefined。
- sessionStorage只负责本标签页刷新恢复；退出、会话过期清当前字典缓存。浏览器可能提供会话恢复，不能把sessionStorage当作敏感数据安全边界。
- 进入登录态读取，焦点恢复超过5分钟条件刷新，管理写成功强制获取；ETag/304减少正文传输。
- 请求去重、取消、序号保护；损坏缓存丢弃，存储不可用仍保留内存，读取失败明确提示并可重试。

管理列表包含停用数据，与可用快照分离。订单取消及库存盘点接入必填原因分类，提交编码和自由说明；历史记录展示后端保存的名称快照。订单生命周期、角色等稳定规则仍由业务代码定义，不转为可随意修改的字典。

接口与业务约束见 [后端字典设计](../../../liteoms-api/docs/design/dictionary-design.md) 和 [接口契约](../../../liteoms-api/docs/api/dictionary.yaml)。后端环境准备统一见 [API README](../../../liteoms-api/README.md)。
