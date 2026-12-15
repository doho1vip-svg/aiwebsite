# 技术架构（Phase 0 定稿待确认）

推荐：Next.js/TypeScript 商城与后台 + FastAPI 模块化单体 + Celery Worker + PostgreSQL/pgvector + Redis + S3 兼容存储。初期不拆微服务，订单、支付、采购和内容发布通过数据库事务、Outbox/Inbox 与幂等键保证一致性。

完整设计：

- [最终架构、模块与部署](docs/phase0/01-architecture.md)
- [完整 ER、字段与索引](docs/phase0/02-data-model.md)
- [OpenAPI 设计与状态机](docs/phase0/03-api-and-state-machines.md)
- [AI 内容、同款、比价、SEO/GEO/Feed](docs/phase0/04-ai-sourcing-seo.md)
- [任务、测试、容量、成本与风险](docs/phase0/05-delivery-testing-costs-risks.md)
- [待确认决策](PHASE0_CONFIRMATION.md)

原始架构基线已保存到 `docs/baseline/ARCHITECTURE.md`。当前尚未实施应用代码；真实支付、自动采购、生产部署均未启用。
