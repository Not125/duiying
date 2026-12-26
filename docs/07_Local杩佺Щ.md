# 5.2 Local 实施记录
保留 React 页面，将页面的数据和 AI 请求转接至本地 FastAPI；SQLite 保存会话。移除 OAuth 路由、MCP 和原云函数源码（原 ZIP 作为历史备份）。原 npm 锁文件保留，含未使用的旧依赖。回应规则在 backend/prompts.py 与 main.py，文学候选在 literature.json。新增 /lab B/C 对照，不等于正式 A/B 实验。旧五份文档为 5.0/5.1 历史基线，不代表当前部署架构。无云端历史迁移；无真实模型测试；仅本地单用户。安全分流为初步规则，不能用于正式开放测试。
