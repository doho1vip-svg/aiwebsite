# Phase 0-03：OpenAPI 设计、接口契约与状态机

状态：**方案已确认，实施中**。实际完成范围见 [DEVELOPMENT_STATUS.md](../../DEVELOPMENT_STATUS.md)。以下为自有系统 API 设计，不是任何供应商或平台的真实接口。Phase 1 起由 FastAPI 生成 OpenAPI 3.1，并通过契约测试与前端类型生成保持一致。

## 1. 通用约定

- 前缀：`/api/v1`；商城公开端点与管理端点分离：`/api/v1/storefront/*`、`/api/v1/admin/*`。为兼容基线，核心资源仍可在 `/api/v1/products` 等管理路径提供，但权限必须按路径明确。
- 认证：商城客户使用 HttpOnly 会话；管理员使用独立会话、密码 + TOTP 2FA。服务间内部 token 仅用于 Worker/内部网络，不得暴露给浏览器。
- 成功响应：

```json
{
  "data": {},
  "meta": {
    "request_id": "req_01J...",
    "cursor": null,
    "has_more": false
  }
}
```

- 错误响应使用 `application/problem+json`，同时保持统一机器可读字段：

```json
{
  "type": "https://docs.example.com/errors/validation_error",
  "title": "Request validation failed",
  "status": 422,
  "code": "validation_error",
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/storefront/checkout",
  "request_id": "req_01J...",
  "errors": [
    {"field": "items[0].quantity", "code": "greater_than", "message": "Must be greater than 0."}
  ]
}
```

- 分页：`limit` 默认 20、最大 100；`cursor` 不透明；排序字段必须在 allowlist 中。列表筛选、时间范围和导出均记录审计。
- 时间：RFC 3339 UTC，例如 `2026-12-16T08:00:00Z`。
- 金额：JSON 中使用十进制字符串，例如 `"39.99"`，禁止 float；同时返回 `currency: "USD"`。
- 幂等：结账、创建 PaymentIntent、退款、采购审批/执行/对账等写操作要求 `Idempotency-Key`。服务端保存 key、请求体 SHA-256、资源 ID 和响应；同 key 不同请求体返回 `409 idempotency_key_reused`。
- 乐观锁：订单、采购单、商品等更新接受 `If-Match` 或 `row_version`；冲突返回 `409 version_conflict`。
- 长任务：返回 `202` 与 `job_id`；状态通过 `GET /jobs/{id}` 查询。支持暂停、恢复、取消和逐项错误。
- 限流：公开搜索/购物车/结账/联系表单分别限流；管理 API 按用户与权限限流；Webhook 按提供商和来源限制。
- 权限：使用 `module:action`，例如 `product:read`、`product:publish`、`procurement:approve`、`secret:read`、`finance:refund`。拒绝默认记录安全审计。

## 2. 权限矩阵（摘要）

| 角色 | 允许范围 |
|---|---|
| admin | 全部，但密钥读取、真实支付/采购开关和权限变更需额外审计/二次确认 |
| catalog | 商品、分类、属性、图片、导入；不能采购审批/退款/权限 |
| researcher | 选品、来源、研究评分；不能发布或查看采购成本以外的财务? 按实际分配 |
| procurement | 供应商、报价、比价、采购执行；不能修改已发布商品内容或退款 |
| finance | 支付、退款审核、成本、利润、导出；不能管理角色/密钥 |
| support | 订单、地址受限脱敏视图、物流、售后；不能看完整密钥/采购成本 |
| developer | Prompt、模型、任务、日志（脱敏）、Feed；不能审批采购/退款或读取明文客户地址 |
| read_only | 只读后台报表，无导出敏感数据权限 |

## 3. 商城 Storefront API

| 方法 | 路径 | 鉴权 | 说明 / 关键约束 |
|---|---|---|---|
| GET | `/storefront/home` | 公开 | 已启用首页模块、分类和商品；只返回已发布数据 |
| GET | `/storefront/categories` | 公开 | 分类树；仅启用且有可索引内容的节点按策略返回 |
| GET | `/storefront/categories/{slug}` | 公开 | 分类详情、筛选属性、SEO 内容、商品列表 |
| GET | `/storefront/brands/{slug}` | 公开 | 品牌页；无授权品牌素材不得使用 |
| GET | `/storefront/search` | 公开 | `q`、category、brand、price、attributes、in_stock、sort、cursor |
| GET | `/storefront/products/{slug}` | 公开 | 已发布商品组、变体、事实、内容、真实报价摘要、配送承诺 |
| GET | `/storefront/products/{slug}/offers` | 公开 | 仅前台可展示的售价/库存/配送；绝不返回供应商成本或采购链接 |
| GET | `/storefront/guides/{slug}` | 公开 | 已发布指南及动态引用商品 |
| GET | `/storefront/comparisons/{slug}` | 公开 | 已发布商品比较；不得虚构测试结论 |
| GET | `/storefront/pages/{slug}` | 公开 | About/Contact/Shipping/Returns/Privacy/Terms/FAQ |
| POST | `/storefront/contact` | 公开 + 限流 | 客服消息；外部提交按不可信文本处理 |
| POST | `/storefront/carts` | 公开 | 创建访客购物车，返回 cart token（非敏感、可轮换） |
| GET | `/storefront/carts/{id}` | 客户/购物车 token | 当前购物车与价格重算 |
| POST | `/storefront/carts/{id}/items` | 同上 | 添加 SKU、数量；服务端校验可售状态 |
| PATCH | `/storefront/carts/{id}/items/{item_id}` | 同上 | 修改数量；不得信任客户端单价 |
| DELETE | `/storefront/carts/{id}/items/{item_id}` | 同上 | 删除明细 |
| POST | `/storefront/checkout` | 公开 + 幂等 + 限流 | 创建订单和 PaymentIntent；价格、税费、配送由服务端计算 |
| GET | `/storefront/orders/{order_number}` | 客户/安全查询 token | 订单状态、脱敏地址、明细、包裹与退款；不可仅凭自增 ID 查询 |
| POST | `/storefront/orders/{order_number}/cancel-request` | 客户/查询 token | 创建取消请求；是否可取消由履约状态决定 |
| POST | `/storefront/returns` | 客户/查询 token | 退货/退款申请，上传证据需走受限上传接口 |
| GET/POST | `/storefront/account/*` | 客户会话 | 注册、登录、登出、邮箱验证、地址、订单；与管理员身份隔离 |
| POST | `/analytics/events` | 公开 + 限流 | 首方匿名行为事件；服务端校验事件名和载荷，不接收机器人伪造购买 |

### 商品详情响应示例（节选）

```json
{
  "data": {
    "slug": "example-product",
    "product_group_id": "uuid",
    "title": "Verified product title",
    "summary": "Only claims supported by approved facts.",
    "seo": {"title": "...", "description": "...", "canonical": "https://shop.example/products/example-product"},
    "content_version": 12,
    "variants": [
      {"sku": "SKU-001", "attributes": {"size": "M"}, "price": "39.99", "currency": "USD", "availability": "in_stock"}
    ],
    "specifications": [{"name": "Material", "value": "Verified value", "unit": null}],
    "faq": [{"question": "...", "answer": "..."}],
    "shipping_promise": {"min_days": 3, "max_days": 7, "basis": "published_policy", "as_of": "2026-12-16T08:00:00Z"},
    "images": [{"url": "...", "alt": "...", "width": 1200, "height": 1200}],
    "structured_data": {}
  },
  "meta": {"request_id": "req_..."}
}
```

### Checkout 请求与响应

```json
{
  "cart_id": "uuid",
  "email": "customer@example.com",
  "customer_id": null,
  "shipping_address": {
    "recipient": "Name",
    "line1": "Address line 1",
    "line2": null,
    "city": "City",
    "state": "CA",
    "postal_code": "90001",
    "country": "US"
  },
  "shipping_method": "standard",
  "payment_provider": "mock",
  "attribution": {"utm_source": "chatgpt", "utm_medium": "ai_search", "referrer": "https://chatgpt.com/"}
}
```

```json
{
  "data": {
    "order_number": "SC-20261216-000001",
    "status": "pending_payment",
    "payment_status": "pending",
    "amounts": {"subtotal": "39.99", "shipping": "0.00", "tax": "0.00", "total": "39.99", "currency": "USD"},
    "payment_intent": {"id": "uuid", "provider": "mock", "client_action": {"type": "mock_redirect"}}
  },
  "meta": {"request_id": "req_..."}
}
```

服务端必须重新计算价格、折扣、税费（若已启用税务）和配送承诺；客户端提交的总额、成本、利润、库存均不被信任。

## 4. 管理后台 API

### 商品、事实与内容

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET/POST | `/admin/products` | `product:read/write` | 列表/创建；列表含状态、完整性、质量分、最新报价时间 |
| GET/PATCH | `/admin/products/{id}` | `product:read/write` | 详情/更新；状态变更走专用动作 |
| POST | `/admin/products/import` | `product:import` | CSV/XLSX/授权来源导入，返回 202 job |
| POST | `/admin/products/bulk-update` | `product:write` | 白名单批量字段，异步执行并逐项报告 |
| POST | `/admin/products/{id}/submit-review` | `product:write` | 提交审核 |
| POST | `/admin/products/{id}/approve` | `product:approve` | 审核事实、权利、合规和质量分 |
| POST | `/admin/products/{id}/publish` | `product:publish` | 仅已批准版本；生成发布事件 |
| POST | `/admin/products/{id}/unpublish` | `product:publish` | 下架并同步 Feed 事件 |
| GET/POST | `/admin/products/{id}/facts` | `fact:read/write` | 事实列表/新增候选事实及来源 |
| POST | `/admin/facts/{id}/verify` | `fact:verify` | 验证/驳回冲突事实 |
| POST | `/admin/content/generate` | `content:generate` | 单商品或批次；输入 fact 版本、prompt、实验组 |
| GET | `/admin/content/versions/{id}` | `content:read` | 内容、评分、校验、事实映射 |
| POST | `/admin/content/{id}/validate` | `content:validate` | 重新运行确定性与 AI 校验 |
| POST | `/admin/content/{id}/approve` | `content:approve` | 人工批准；AI 无权调用 |
| POST | `/admin/content/{id}/publish` | `content:publish` | 发布新版本 |
| POST | `/admin/content/{id}/rollback` | `content:publish` | 以历史版本创建新版本并发布，不删除历史 |
| GET/POST | `/admin/prompts`、`/admin/prompts/{id}/versions` | `prompt:read/write` | Prompt 与版本；批准后才能用于生产批次 |
| POST | `/admin/prompts/{id}/test` | `prompt:write` | 小样本测试，记录模型、token、成本与差异 |
| GET/POST | `/admin/guides`、`/admin/comparisons` | `content:write` | 指南/比较及商品引用 |

### 选品、供应商、同款与比价

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/admin/research/import` | `research:import` | 单链接/批量链接/CSV/XLSX；未授权平台只允许人工数据，不绕过限制 |
| GET | `/admin/research/products` | `research:read` | 来源、评分、权利状态、数据完整度 |
| POST | `/admin/research/{id}/approve` | `research:approve` | 转为商品草稿，不直接发布 |
| GET/POST | `/admin/suppliers` | `supplier:read/write` | 供应商与状态 |
| PATCH | `/admin/suppliers/{id}` | `supplier:write` | 配置、暂停、仓库与规则 |
| POST | `/admin/suppliers/{id}/credentials` | `secret:write` | 写入/轮换密钥；响应永不返回明文 |
| POST | `/admin/suppliers/{id}/test-connection` | `supplier:test` | 仅验证授权与能力；结果记录时间，不伪造成功 |
| POST | `/admin/suppliers/{id}/sync` | `supplier:sync` | 异步同步；不支持的能力返回 `unsupported` |
| GET/POST | `/admin/supplier-products` | `supplier:read` | 采购商品、报价、库存和映射 |
| POST | `/admin/sourcing/match` | `match:write` | 对 SKU/候选执行匹配 |
| POST | `/admin/matches/{id}/review` | `match:approve` | 人工确认/拒绝；关键冲突不能被评分覆盖 |
| POST | `/admin/sourcing/search` | `sourcing:run` | 对 SKU/订单发起比价，202 |
| POST | `/admin/orders/{id}/sourcing/run` | `sourcing:run` | 支付后也可由系统幂等触发 |
| GET | `/admin/sourcing/tasks/{id}` | `sourcing:read` | 状态、进度、部分失败、候选结果 |
| GET | `/admin/sourcing/tasks/{id}/results` | `sourcing:read` | 成本分项、ETA、利润、匹配证据、排除原因 |
| POST | `/admin/sourcing/results/{id}/select` | `procurement:approve` | 选择报价并创建采购审批记录 |
| GET/POST/PATCH | `/admin/sourcing/rules` | `sourcing:rule` | 全局/类目/供应商/SKU/订单规则与版本 |

### 订单、支付、采购、物流、售后、财务

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/admin/orders`、`GET /admin/orders/{id}` | `order:read` | 订单、快照、支付、采购、包裹、利润；地址按权限脱敏 |
| POST | `/admin/orders/{id}/cancel` | `order:cancel` | 状态机校验，记录原因；可能触发退款/采购取消 |
| POST | `/admin/refunds` | `finance:refund` | 创建退款，幂等；真实退款默认关闭 |
| POST | `/admin/payments/{id}/reconcile` | `finance:reconcile` | 未知支付结果主动查单，不能直接标成功 |
| GET | `/admin/procurement` | `procurement:read` | 采购单、异常、Unknown 队列 |
| GET | `/admin/procurement/{id}` | `procurement:read` | 成本、明细、尝试、状态历史 |
| POST | `/admin/procurement/{id}/approve` | `procurement:approve` | 重验报价、库存、地址、利润；记录审批快照 |
| POST | `/admin/procurement/{id}/execute` | `procurement:execute` | 默认创建人工采购任务；自动执行需双重开关和显式授权 |
| POST | `/admin/procurement/{id}/reconcile` | `procurement:reconcile` | 先查供应商原订单；未知时禁止盲目重试/换源 |
| POST | `/admin/procurement/{id}/cancel` | `procurement:execute` | 仅状态允许且供应商确认后关闭 |
| POST | `/admin/shipments` | `fulfillment:write` | 人工/API 创建包裹并关联订单明细 |
| POST | `/admin/shipments/{id}/sync` | `fulfillment:write` | 查询真实轨迹；失败保留旧状态 |
| POST | `/admin/returns/{id}/review` | `support:refund_review` | 批准/拒绝退货退款 |
| GET | `/admin/finance/profits` | `finance:read` | 预计/实际/贡献/经营利润，按 SKU/订单/类目/供应商/渠道 |
| GET | `/admin/finance/export` | `finance:export` | 异步 CSV/XLSX；审计导出 |
| GET | `/admin/finance/supplier-refunds` | `finance:read` | 供应商退款与对账 |

### SEO、Feed、实验、任务与系统

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| POST | `/admin/feeds/generate` | `feed:write` | 本地生成 XML/JSON/CSV，202 |
| POST | `/admin/feeds/sync` | `feed:sync` | 仅已授权且能力验证的渠道；否则返回 `blocked` |
| GET | `/admin/feeds/jobs/{id}` | `feed:read` | 进度、错误、输出、计数 |
| GET | `/admin/feeds/errors` | `feed:read` | 字段级错误与重试 |
| GET/POST | `/admin/experiments` | `experiment:read/write` | 创建实验、分层和样本计划 |
| POST | `/admin/experiments/{id}/start` | `experiment:approve` | 冻结分配盐、规则和开始时间 |
| GET | `/admin/experiments/{id}/dashboard` | `experiment:read` | 按组展示真实抓取/索引/引用/访问/订单/利润 |
| POST | `/admin/indexing/checks` | `seo:check` | 按配额抽样；普通商品不得误用 Indexing API |
| POST | `/admin/visibility/tests` | `geo:test` | 区分授权 API 与消费者界面人工测试 |
| POST | `/admin/visibility/results` | `geo:test` | 录入真实观察与证据，不允许虚构推荐 |
| GET | `/admin/analytics/search` | `analytics:read` | GSC/日志/AI 测试/首方转化，Unknown 单独归类 |
| GET | `/admin/jobs/{id}` | `job:read` | 进度、checkpoint、错误汇总 |
| POST | `/admin/jobs/{id}/pause` | `job:control` | 安全暂停 |
| POST | `/admin/jobs/{id}/resume` | `job:control` | 从 checkpoint 恢复 |
| POST | `/admin/jobs/{id}/cancel` | `job:control` | 取消未开始项；已提交外部请求进入对账 |
| GET/POST/PATCH | `/admin/users`、`/admin/roles` | `iam:read/admin` | 用户、角色、权限；高风险变更二次确认 |
| GET | `/admin/audit-logs` | `audit:read` | 脱敏审计；不可通过 API 修改/删除 |
| GET/PATCH | `/admin/settings` | `settings:read/write` | 全局开关、预算、策略；真实资金/生产开关需额外授权 |

## 5. Webhook 与公共 SEO 端点

- `POST /api/v1/webhooks/payments/{provider}`：验签、时间戳检查、事件去重；先持久化再快速返回，业务异步处理。未知事件返回 200 并标记 ignored，避免无意义重试；签名失败返回 401。
- `POST /api/v1/webhooks/suppliers/{provider}`：仅在供应商正式文档和授权支持时启用，同样验签与去重。
- `GET /sitemap.xml`：Sitemap Index，分片如 `sitemap-products-00001.xml`、`sitemap-categories.xml`、`sitemap-guides.xml`。
- `GET /robots.txt`：按环境生成；非生产默认 `Disallow: /`，生产按已确认的爬虫策略生成。
- `GET /feeds/{channel}.xml|json`：仅本地已生成且授权公开的 Feed；私有供应商 Feed 不可公开访问。
- `GET /health/live`、`GET /health/ready`：不泄露依赖凭证；ready 检查数据库/迁移版本等。

## 6. 关键接口示例

### 发起比价

`POST /api/v1/admin/sourcing/search`，要求 `Idempotency-Key`：

```json
{
  "order_id": "uuid",
  "order_item_ids": ["uuid"],
  "strategy": "lowest_eligible_total_cost",
  "allow_deep_search": true
}
```

`202 Accepted`：

```json
{"data": {"job_id": "uuid", "sourcing_task_ids": ["uuid"], "status": "queued"}, "meta": {"request_id": "req_..."}}
```

结果中的每项必须含：供应商、匹配状态与评分、关键冲突、报价时间、有效期、数量、成本分项、ETA、是否满足 7 天、利润率、排除原因、是否推荐。

### 采购执行

```json
{
  "sourcing_result_id": "uuid",
  "expected_row_version": 7,
  "approved_by_note": "Verified match and address."
}
```

服务端在执行事务中重验：审批权限、报价有效性、库存、地址可达、关键规格、最低利润、全局/供应商暂停、幂等键和自动采购开关。默认生成 `manual_purchase_task`，不向真实供应商下单。若返回超时/5xx/无法确认，采购状态进入 `unknown`，后续只能先查原单。

## 7. 状态机

### 7.1 支付状态

```mermaid
stateDiagram-v2
  [*] --> created
  created --> processing
  created --> failed
  created --> expired
  processing --> succeeded
  processing --> failed
  processing --> unknown
  unknown --> succeeded: provider_reconciled
  unknown --> failed: provider_reconciled
  succeeded --> partially_refunded
  succeeded --> refunded
  partially_refunded --> refunded
  failed --> [*]
  expired --> [*]
```

只有验签 Webhook、可信查单或链上验证可迁移到 `succeeded`；客户端回调不能改变状态。

### 7.2 客户订单履约主状态

支付、采购、物流和退款分别保存子状态；主状态是可重算的投影，不替代子状态。

```text
pending_payment -> paid -> sourcing_pending -> sourcing -> sourcing_review
  -> procurement_pending -> procuring -> procurement_confirmed
  -> partially_shipped -> shipped -> delivered -> closed

任意未终态 -> canceling -> canceled / 回到原状态
paid 之后 -> refunding -> partially_refunded / refunded
procuring/procurement_confirmed -> procurement_exception
procurement_exception -> procuring / canceled / refunding
```

禁止从 `pending_payment` 直接到 `paid` 以外的“已付款”状态；禁止未发货直接 `delivered`，除非有真实/人工确认的履约证据并记录原因。

### 7.3 比价任务

```text
queued -> running -> succeeded
                  -> partial（部分供应商失败，但至少有完整结果）
                  -> failed（无可用结果且发生系统失败）
running <-> paused
queued/running/paused -> canceled
failed -> queued（使用新 attempt/幂等规则；不得重复外部写操作）
```

供应商超时记录为该供应商 `unknown`，其他供应商继续；全部确认缺货与全部 API 失败是不同结果。

### 7.4 采购单

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> pending_approval
  pending_approval --> approved
  pending_approval --> canceled
  approved --> submitting
  submitting --> submitted
  submitting --> failed
  submitting --> unknown
  submitted --> confirmed
  submitted --> partially_confirmed
  unknown --> confirmed: reconcile_found
  unknown --> failed: reconcile_not_found
  unknown --> canceled: supplier_confirmed_canceled
  confirmed --> closed
  partially_confirmed --> closed
  failed --> approved: safe_manual_retry
  approved --> canceled
```

`unknown` 禁止自动换供应商或再次提交。`failed` 只有在供应商明确未创建订单且幂等策略允许时才可安全重试。

### 7.5 内容版本

```text
generating -> draft
generating -> failed（可重试，不影响旧发布版本）
draft -> validation_failed -> draft
draft -> in_review -> approved -> published -> archived
in_review -> draft（驳回）
approved -> draft（事实变更后失效）
published -> archived（新版本发布或下架）
```

事实新版本使依赖旧事实的批准版本标记 `stale`；已发布版本可继续展示直到重新审核，但关键合规风险应立即下架。

### 7.6 退货/退款

```text
requested -> review -> approved -> label_issued -> in_transit -> received -> processing -> completed
review -> rejected -> closed
approved/received/processing -> refunding -> partially_refunded/refunded
```

退款金额、退货数量、供应商退款独立记录；重复 Webhook 和重复审批不得重复退款。

## 8. 契约测试要求

- 每个端点：未认证、无权限、参数错误、不存在、状态冲突、幂等冲突、成功响应 Schema。
- 金额字符串与 Decimal 精度；UTC 时间；分页稳定性；并发更新。
- Webhook：有效签名、无效签名、重复事件、乱序事件、未知事件、重试后最终一致。
- 采购：重复执行、并发 Worker、报价过期、利润不足、Unknown 对账、供应商部分失败。
- 第三方 Adapter：正式文档对应的请求/响应 fixture、授权失败、限流、超时、字段缺失；Mock 测试不得标记为真实契约通过。
- 生成 OpenAPI 后做 breaking-change 检查；前端 TypeScript 类型由该 Spec 生成。
