# 前端文档导航

本目录维护页面交互、组件接口、状态与缓存规则。环境与启动步骤见 [项目 README](../README.md)，协作约束见 [AGENTS.md](../AGENTS.md)。

## 应用架构

- [应用外壳](architecture/application-shell.md)：头部、侧栏、模块切换、主题和语言。
- [路由页签与缓存](architecture/route-tabs.md)：Activity、刷新、关闭、草稿和退出保护。

## 公共组件

- [公共组件概览](components/shared-ui.md)
- [弹框与抽屉](components/base-overlays.md)
- [查询与提交表单](components/forms.md)
- [查询表格](components/search-table.md)

## 业务交互与接口接入

- [业务工作台](features/dashboard.md)
- [动态菜单与多角色授权](features/access.md)
- [字典页面与缓存](features/dictionaries.md)

本目录维护前端架构、页面交互、公共组件和状态缓存规则。后端环境准备见 [后端 README](../../liteoms-api/README.md)，接口契约与数据库说明见 [后端文档导航](../../liteoms-api/docs/README.md)。

## 验证

- [浏览器验收清单](verification/browser-acceptance.md)：仓库选择、工作台跳转、表格宽度及业务主流程，由开发者手动执行。
