# 架构基线（待Codex细化）
```mermaid
flowchart TD
 A[授权商品来源] --> B[选品与商品主库]
 B --> C[AI事实与内容引擎]
 C --> D[审核发布]
 D --> E[Next.js商城]
 D --> F[渠道Feed]
 E --> G[订单与支付]
 G --> H[同款识别与比价]
 H --> I[采购审核与执行]
 I --> J[物流售后与财务]
 E --> K[索引与流量实验]
 F --> K
 K --> C
```
PostgreSQL为事实来源；Redis/Celery承担异步任务，pgvector支持匹配。事务Outbox连接付款、比价、采购、Feed事件，消费者幂等；任务状态持久化。前台只读发布版本；管理API独立鉴权。Adapter隔离供应商、支付、AI、Feed。外部调用有超时、限流、熔断和预算。Codex需补充部署图、容量估算、状态机及ADR，不直接选定付费服务。
