# Phase 0-01：最终技术架构与部署基线

状态：**方案已确认，实施中**。实际完成范围见 [DEVELOPMENT_STATUS.md](../../DEVELOPMENT_STATUS.md)。本文件是 Phase 0 设计，不代表已开发、已部署或已接通任何真实第三方服务。
需求基线：`PRD.md`；原始设计基线保存在 `docs/baseline/`。

## 1. 架构决策摘要

| 决策 | 推荐方案 | 理由 / 约束 |
|---|---|---|
| 形态 | 模块化单体 + 独立异步 Worker | 10k 商品、50k SKU 初期无需微服务；减少部署与事务复杂度 |
| 前台 | Next.js App Router + TypeScript + Tailwind | 商品核心信息服务端渲染，利于搜索爬虫与首屏；storefront/admin 使用独立路由组和权限边界 |
| 后端 | FastAPI + SQLAlchemy 2 + Pydantic | 沿用 PRD 建议；OpenAPI、数据校验、AI/数据处理生态完整 |
| 数据库 | PostgreSQL 16 + pgvector | 商品/订单事实来源、事务、全文检索、向量候选召回 |
| 缓存/队列 | Redis + Celery；数据库 Outbox/Inbox | Redis 不作为唯一任务事实来源；任务、事件、幂等与恢复以数据库为准 |
| 对象存储 | S3 兼容；本地 MinIO，生产用 S3/R2 等 | 图片、导入文件、供应商原始快照、证据文件；数据库只存 key/hash |
| 迁移 | Alembic，线性迁移，禁止启动时自动改生产库 | 每阶段可升级、可回滚备份；破坏性变更分多次发布 |
| 鉴权 | 管理员邮箱密码 + TOTP 2FA + RBAC；客户会话独立 | Cookie HttpOnly/SameSite；写操作防 CSRF；管理 API 与商城 API 授权策略分离 |
| 支付/采购 | Adapter + 显式能力开关；默认 Mock/人工 | `REAL_PAYMENT_ENABLED=false`、`AUTO_PURCHASE_ENABLED=false`；Mock 数据显著标记 |
| 金额 | `NUMERIC(18,4)` 存储，业务计算用 Decimal，展示按币种舍入 | 禁止浮点；订单保存币种、汇率快照和舍入规则版本 |
| 时间 | 数据库与 API 均为 UTC `TIMESTAMPTZ`；仅展示层转 America/New_York 等 | 审计、报价有效期、SLA 均用 UTC 比较 |
| 部署 | Docker Compose 起步；CI 构建与测试；生产先单区域 US | 不在 Phase 0 购买服务器或修改 DNS；上线/生产部署需单独确认 |

### ADR-001：保留 Next.js + FastAPI 双服务，而不是初期合并为纯 Next.js

PRD 建议 FastAPI。虽然纯 TypeScript 单体可减少一种运行时，但 AI 内容、事实校验、Embedding、供应商数据归一化和后续批处理更适合保留 Python 生态。初期只部署一个 API 服务和一个 Worker 镜像，不拆分微服务。

代价是两个进程、两套 DTO。缓解方式：OpenAPI 生成 TypeScript 客户端，Zod 只用于 BFF/表单边界；关键状态与金额由后端领域层最终裁决。若 Phase 1 发现本地 Python/Docker 安装成为持续阻碍，可提出 ADR-002 重新评估，但不得在未确认时擅自更换核心架构。

### ADR-002：SEO/GEO 不是独立后期模块

商品、内容版本、事实、Feed、实验、索引检查、爬虫日志和流量归因在同一数据库设计中。Phase 2 的每个商品页面必须具备语义 HTML、canonical、Metadata、基础 JSON-LD、Sitemap 入口和图片 Alt；Phase 7 再扩展实验、Feed 与 AI 可见性。

### ADR-003：所有外部报价都有“新鲜度、完整性、证据、未知”四态

供应商超时、解析失败或授权失败不得写成“无货”。报价必须记录来源、抓取时间、有效期、币种、税费/运费完整性和原始证据。不完整或过期报价不能进入自动采购。

## 2. 模块关系

```mermaid
flowchart LR
  subgraph Client[访问端]
    B[Google/Bing/AI 搜索爬虫]
    U[美国消费者浏览器]
    A[运营人员]
  end

  subgraph Edge[接入层]
    CDN[CDN/WAF/TLS]
    WEB[Next.js Storefront + Admin SSR]
  end

  subgraph App[应用层]
    API[FastAPI 模块化 REST API]
    AUTH[身份/RBAC/2FA/审计]
    CAT[商品/分类/变体/事实]
    CONTENT[AI 内容/审核/实验]
    ORDER[购物车/结账/订单]
    SOURCE[同款/比价/采购决策]
    FULFILL[支付/采购/物流/售后/财务]
    CHANNEL[Feed/SEO/索引/分析]
  end

  subgraph Async[异步与集成]
    W[Celery Workers]
    BEAT[定时调度]
    OUT[Outbox 分发器]
    ADP[AI/支付/供应商/物流 Adapter]
  end

  DB[(PostgreSQL + pgvector)]
  REDIS[(Redis: 缓存/队列/限流)]
  OBJ[(S3 兼容对象存储)]
  EXT[授权 AI/支付/供应商/搜索平台]

  B --> CDN --> WEB
  U --> CDN --> WEB
  A --> CDN --> WEB
  WEB -->|服务端内部调用 / OpenAPI 客户端| API
  API --> AUTH
  API --> CAT & CONTENT & ORDER & SOURCE & FULFILL & CHANNEL
  API --> DB
  API --> REDIS
  API --> OBJ
  API --> OUT
  OUT --> W
  BEAT --> W
  W --> DB
  W --> REDIS
  W --> OBJ
  W --> ADP
  ADP --> EXT
```

### 后端模块边界

```text
backend/app/
  modules/
    identity/       # 用户、角色、会话、2FA、审计
    catalog/        # 分类、品牌、商品、变体、SKU、图片
    research/       # 选品、来源快照、导入、评分
    facts/          # 事实、来源、验证与权利状态
    content/        # 文案版本、校验、Prompt、指南、FAQ
    experiments/    # 分组、索引、AI 可见性、搜索指标
    suppliers/      # 供应商、凭证、能力、商品、报价、库存
    matching/       # 指纹、候选、评分、人工复核
    sourcing/       # 比价任务、规则、成本、采购推荐
    orders/         # 购物车、结账、订单与快照
    payments/       # PaymentIntent、Webhook、退款
    procurement/    # 采购单、尝试、未知结果对账
    fulfillment/    # 物流、退货、供应商退款
    finance/        # 成本、利润、汇率、经营费用
    channels/       # Feed、渠道状态与错误
    analytics/      # 会话、转化、爬虫访问
    system/         # 设置、任务、Outbox、AI 用量
  adapters/
    ai/ payments/ suppliers/ shipping/ storage/ search_console/
  workers/
  migrations/
  tests/
```

模块之间只能通过明确的 service 接口或领域事件调用，禁止跨模块直接修改对方核心表。金额、库存、订单状态和采购幂等由拥有该聚合的模块负责。

## 3. 核心请求链路

### 3.1 商品页

1. 爬虫或浏览器请求稳定商品 URL。
2. Next.js 服务端调用内部只读商品 API；仅返回 `Published` 且当前内容版本已批准的数据。
3. 商品标题、摘要、规格、FAQ、价格、库存和配送承诺的核心 HTML 直接输出，不依赖客户端 JS。
4. 价格/库存使用短 TTL 缓存并由发布、报价、库存事件主动失效；页面不把动态价格写死进 AI 文案。
5. JSON-LD、canonical、hreflang（如未来多语言）、OG 与 Feed 使用同一发布快照。
6. 爬虫日志只记录经官方机制验证的机器人；无法验证的 UA 标记为 `unverified`，不得据此声称 AI 收录。

### 3.2 支付后自动比价

```text
支付 Webhook 验签
  -> payment_events 唯一约束去重
  -> 支付状态机 + 订单 paid 状态（同一事务）
  -> outbox_events(order.paid)
  -> Inbox 幂等消费
  -> 创建唯一 sourcing_task（order_id + 规则版本 + 输入哈希）
  -> 并行刷新合格供应商报价
  -> 匹配硬门槛 + 总成本排序
  -> 人工审核 / 按已确认规则进入采购审批
```

支付成功不能由前端回调声明；采购执行不能由重试或多个 Worker 重复创建。

### 3.3 内容生成与发布

```text
已验证事实版本 -> 输入哈希 -> 缓存/去重 -> AI 结构化输出
  -> JSON Schema + 事实支持 + 合规 + 权利 + 重复检测
  -> 质量评分 -> 人工审核 -> 新版本批准
  -> 发布事务（旧版本归档、缓存失效、Feed Outbox）
```

任何生成失败都保留当前已批准/已发布版本；回滚通过创建新版本完成，不物理删除历史。

## 4. 环境与本地依赖

当前机器检查结果（2026-12-16）：

- Node.js `v24.16.0`、npm `11.13.0`、pnpm `11.25.0`、Git `2.54.0` 可用。
- 未检测到 `py`/`python`、`docker`。
- 当前目录没有 `.git`；尚未初始化 Git。

Phase 1 需在用户确认后安装/启用 Python 3.12+、Docker Desktop（或等效 PostgreSQL/Redis 本地环境），并初始化 Git。安装系统软件、拉取依赖和初始化仓库会在实施前另行说明；不会在本轮执行。

配置原则：

- `.env` 不提交；仅提交不含秘密的 `.env.example`。
- 供应商密钥使用数据库字段级加密，主密钥只存在环境/密钥管理中。
- 前端只获得公开站点配置；任何供应商、AI、支付私钥都不得进入 `NEXT_PUBLIC_*`。
- 开发、测试、生产使用不同数据库、加密密钥和对象存储桶。

## 5. 网络、安全与合规基线

- 外部 URL 抓取必须经过 SSRF 防护：协议/端口 allowlist、DNS 解析后拒绝私网/回环/链路本地/云元数据地址、重定向逐跳校验、超时与响应大小限制。
- 上传文件校验 MIME、扩展名、魔数、大小和图片解码；对象存储默认私有，公开图片走受控 CDN。
- 管理端强制 2FA 后才能访问采购、财务、权限和密钥功能；所有敏感读取与状态变更写审计。
- 客户地址加密或字段级保护，仅履约必要角色可解密；列表默认脱敏。
- Webhook 验签、时间戳容忍、事件唯一约束、原始载荷受控保存；日志去除 Authorization、Cookie、密钥、完整地址和银行卡信息。
- 全站 HTTPS、安全响应头、CSRF、限流、请求体大小限制、参数化查询和输出编码。
- 真实支付上线前需确认美国经营主体、税务、消费者保护、退货政策、支付服务商条款和隐私义务；本项目不提供法律/税务结论。

## 6. 缓存、限流、预算与可靠性

- 前台缓存：分类/商品只读数据、搜索结果和 HTML ISR；用户购物车/账户不共享缓存。
- 第三方调用：每供应商独立并发、QPS、超时、重试、熔断和每日预算；重试仅对幂等读或明确安全操作。
- 批处理：持久化 `job_runs/job_items`，支持游标、断点、暂停、取消、重试和部分成功。
- AI：按任务/模型/类目设置 token、金额和并发预算；达到上限暂停新任务，不影响已发布页面。
- 报价：缓存不等于可采购；下单前必须重验价格、库存、地址、时效和利润。
- 数据库：每日备份 + 备份恢复演练；真实支付后建议 PITR，具体 RPO/RTO 在生产方案中确认。

## 7. 环境晋升

```text
local（Mock 支付/采购/AI 可选）
  -> test（合成数据 + 契约测试，禁止真实资金）
  -> staging（近生产配置，真实接口仅在授权和确认后）
  -> production（单独审批部署、迁移、域名和密钥）
```

生产发布必须包含：迁移评审、备份、回滚方案、健康检查、错误率/队列积压/第三方失败监控、订单与采购对账告警。

## 8. 待确认架构问题

1. 是否接受 ADR-001 的 Next.js + FastAPI 双服务？
2. 是否同意首版部署在美国区域，以及初期基础设施月预算？
3. 是否允许在本机安装 Python 与 Docker，并初始化 Git？
4. AI 搜索爬虫与训练爬虫是否采用不同策略？建议允许搜索/购物爬虫；训练用途单独决定，不与搜索收录混为一谈。
5. 支付首版是否只使用 Mock，并在真实商家资质完成后接入信用卡/钱包？USDT/BTC 是否为首期必需？
6. 是否同意“先 100 个真实商品试点，再扩到 10,000”的发布门禁？
