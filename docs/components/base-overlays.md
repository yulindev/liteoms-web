# 公共弹框与抽屉

`BaseModal` 与 `BaseDrawer` 基于当前安装的 Ant Design 组件，统一尺寸、固定头尾、正文滚动、提交互斥、草稿确认及缓存页生命周期。组件不调用业务接口、不自动重试，也不根据 Promise 成功自动关闭。

## 选择容器

| 场景                                    | 建议                                         |
| --------------------------------------- | -------------------------------------------- |
| 简单新建、编辑、单个动作，约 1–8 个字段 | BaseModal                                    |
| 多区块、明细、选择列表，约 9–20 个字段  | BaseDrawer，默认右侧打开                     |
| 长流程、多步骤、需要独立 URL 的复杂任务 | 独立页面                                     |
| 移动导航、字典类型导航                  | BaseDrawer，mode="navigation"，footer={null} |

字段数量只作参考，优先考虑任务复杂度和上下文。不会随字段数、窗口宽度自动在 Modal 和 Drawer 之间切换，避免重建编辑会话。

## 尺寸和布局

两种容器共用 `size`：small 480、medium 640（默认）、large 800、extraLarge 960，单位为 px；确有必要时用正数 `contentWidth` 覆盖预设。Modal 宽度受视口减 32px 限制；Drawer 小于 Ant Design sm 断点时占满宽度。

头部提供 `title`、可选 `description` 和 `headerExtra`；头部放辅助信息，主要提交放底部。底部左侧 `footerExtra` 展示提示，右侧先取消后主要操作；只有正文滚动。移动端正文留白 16px，桌面 20px。使用官方 `styles`、`classNames` 调整语义区域，不新增全局 `.ant-*` 覆盖。容器的滚动、视口限制和提交保护不可通过透传参数绕开。

## 表单与提交

SchemaForm 不生成按钮。弹层提供 submitFormId，与 SchemaForm.formProps.id 使用同一个稳定 useId，保存按钮通过原生 form 属性触发校验。校验通过后，SchemaForm 将实际业务 Promise 纳入弹层提交与关闭保护，不要把 form.submit 再套进 runSubmit。

复杂业务底部可继续用 BaseOverlayActions 放置业务按钮；原生提交按钮传 onSubmit={() => form.submit()} 关联表单。QueryForm 的查询操作始终在查询区，不进入弹层底部。

直接执行无表单动作时使用 onSubmit，容器保护其 Promise；与 submitFormId 二选一。submitText、submitDisabled、submitButtonProps 调整保存按钮。两种入口均未配置时不生成保存按钮。mode="view" 默认仅关闭，footer={null} 隐藏底部。更详细约定见[查询与提交表单](forms.md)。

提交成功后由业务更新列表、清理草稿并设置 open=false；提交失败保留输入。未处理异常显示安全提示，不暴露内部错误。组件内置提交锁只保证当前实例互斥，服务端幂等仍由业务请求层负责。库存等结果未知操作继续保留原请求、原幂等键及确认入口，不自动关闭、取消或重放。

## 关闭与编辑会话

取消、关闭图标和 Escape 统一经过 `onRequestClose`。编辑模式不允许点遮罩关闭；提交期间关闭及重复提交均被阻止。草稿默认读取正文中的 `data-page-dirty` 标记，也可传 `dirty` 布尔值或函数。草稿存在时先询问保留还是放弃，再执行可选的异步 `beforeClose`；异步返回后重新检查当前会话、可见性、最上层身份及提交状态。

普通表单使用 SchemaForm 草稿能力，非表单编辑需提供 dirty 或同步标记。`mode="view"`、`mode="navigation"` 默认不检查草稿，仍可显式传 dirty 覆盖。只有业务成功关闭可以直接改变 open，用户取消必须经过统一入口。

`sessionKey` 使用稳定的编辑目标 ID，新建可用独立标识。切换目标会使旧的异步关闭结果失效，并重新挂载正文。若 Form 实例或编辑状态由外层持有，还应在外层用编辑目标作为组件 key，或明确重置字段；单独改变正文 key 不会清空外部 Form store。不要把主题、语言或窗口尺寸当作 sessionKey。

建议限制为一个主容器加一个必要的辅助选择容器；只允许最上层申请关闭。遮罩、键盘、焦点管理继续由 Ant Design 负责，不任意设置 zIndex。

## 缓存页面和加载状态

公共组件通过共享 `PageLifecycleContext` 感知页面显示状态。页签隐藏会收起弹层和临时确认，但不等于业务取消，不销毁当前编辑内容，不取消写请求；恢复后继续展示。敏感字段仍由业务在隐藏时清理。页面弹层沿用缓存页的挂载上下文，不自行挂到全局 body。

`loading` 用于首次获取详情，正文显示骨架；不要用它替代保存状态，否则正文切换为骨架会卸载字段。保存使用 `submitting`。加载错误通过 `error` 和可选 `onRetry` 展示；写入结果未知时不能把重试按钮当作重新提交入口。

## 代码拆分与验证

`BaseModal.tsx`、`BaseDrawer.tsx` 负责原生容器适配；`base-overlay/` 下类型、尺寸、头部、正文、底部、操作区上下文及控制 Hook 分开维护。业务 API 留在各自 feature 中。

测试覆盖配置表单的底部提交及校验、提交期间互斥、草稿保留与丢弃、异步关闭竞争、编辑会话隔离、缓存页隐藏恢复、嵌套关闭顺序和异常保留输入。商品、用户及库存履约等回归继续使用业务测试。浏览器中的实际高度、窄屏、焦点与深色主题需在服务启动后做人工视觉验收。
