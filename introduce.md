# 对影 5.3 Local

Windows：解压后双击 start.bat（需 Node.js、npm、Python）。首次安装需要网络。启动后访问 http://127.0.0.1:8080/ 。在 backend/.env 填入自己的模型 API Key；无需 Lovable 或 Supabase 登录。模型调用仍联网，文本会发送给配置的服务商。不要分享密钥或 SQLite 文件。实验台 http://127.0.0.1:8080/lab 。停止时关闭两个终端窗口。原云端历史不会迁移。本地数据库未加密，仅供单人开发。旧文档为历史基线，见 docs/07_Local迁移.md。模型名称及账户余额需自行核实。

5.3 起回应分四种姿态：安全优先、焦虑/烦躁（重度 / 轻度，三段式，动作与收尾由服务端拼）、可反思、常规。判定规则在 backend/strategy.py，Prompt 在 backend/prompts.py；规则原文见 docs/08_焦虑回应规则.md，改动说明见 docs/09_5.3改动说明.md。
