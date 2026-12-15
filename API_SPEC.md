# API 设计（Phase 0 定稿待确认）

自有 API 统一 `/api/v1`，分为 Storefront、Admin、Webhook 与公共 SEO/健康端点。FastAPI 将在实施阶段生成 OpenAPI 3.1，并生成前端 TypeScript 客户端。

详见 [API、Schema、鉴权、幂等、错误格式与状态机](docs/phase0/03-api-and-state-machines.md)。

支付与采购不得接受客户端自行声明成功；所有金额以十进制字符串传输；长任务返回 202 和 job_id；敏感管理接口需要权限、2FA 与审计。此文件不是第三方平台 API 文档。

原始 API 基线保存在 `docs/baseline/API_SPEC.md`。
