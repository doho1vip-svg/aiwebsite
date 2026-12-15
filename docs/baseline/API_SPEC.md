# 内部 API 设计基线
统一 /api/v1，OpenAPI，分页、权限、错误码、request_id。长任务返回202及job_id，状态可查询。以下是自有接口，不是第三方API。
| 模块 | 方法与路径（省略前缀） |
|---|---|
| 商品 | GET/POST /products; GET/PATCH /products/{id}; POST /products/import; POST /products/{id}/publish; POST /products/bulk-update |
| 选品 | POST /research/import; GET /research/products; POST /research/{id}/approve |
| 供应商 | GET/POST /suppliers; PATCH /suppliers/{id}; POST /suppliers/{id}/test-connection; POST /suppliers/{id}/sync |
| 内容 | POST /content/generate; POST /content/{id}/validate; POST /content/{id}/approve; POST /content/{id}/rollback; GET/POST /prompts |
| 比价 | POST /sourcing/search; POST /sourcing/match; POST /sourcing/orders/{id}/run; GET /sourcing/tasks/{id}/results; POST /sourcing/matches/{id}/approve; GET/POST /sourcing/rules |
| 订单 | POST /checkout; GET /orders; GET /orders/{id}; POST /orders/{id}/cancel; POST /orders/{id}/refund |
| 支付 | POST /payments/intents; POST /webhooks/payments/{provider} |
| 采购 | GET /procurement; POST /procurement/{id}/approve; POST /procurement/{id}/execute; POST /procurement/{id}/reconcile |
| 物流 | GET /shipments; POST /shipments/{id}/sync; POST /returns |
| 财务 | GET /finance/profits; GET /finance/export |
| Feed | POST /feeds/generate; POST /feeds/sync; GET /feeds/jobs/{id}; GET /feeds/errors |
| 实验 | GET/POST /experiments; POST /indexing/check; POST /visibility/tests; POST /visibility/results; GET /analytics/search |
| 任务 | GET /jobs/{id}; POST /jobs/{id}/pause; POST /jobs/{id}/resume; POST /jobs/{id}/cancel |
Codex需补充每个接口的请求/响应Schema、鉴权、状态转换、幂等、错误示例及契约测试。支付与采购不得接受客户端自行声明成功。
