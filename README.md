# Smart Commerce V3 — AI 搜索友好商城

基于 `PRD.md` 的美国独立站项目。当前可演示品牌为 **Northline Market**，目标是先验证商品发现、商品详情、比较、购买指南和基础 SEO/GEO，再补齐持久化订单、采购、履约、财务与管理后台。

> **当前是开发演示，不是可销售的生产网站。**
> 全站只有 12 个合成商品、11 个分类，价格、规格、图片、配送描述和 FAQ 均为演示内容；不代表真实报价、库存、认证、评价或供货承诺。Checkout 不会收款、预留库存、创建持久订单或联系供应商。

## 当前可体验内容

- 首页、分类页、搜索与排序、商品详情页（PDP）、变体/SKU 选择。
- 购物车抽屉、数量修改、Mock Checkout 和演示订单结果。
- 商品比较、3 篇购买指南、About/Contact/Shipping/Returns/Privacy/Terms/FAQ。
- 响应式布局、跳过导航、语义标题、Breadcrumb/FAQ/Article/Product 结构化数据。
- canonical、Open Graph/Twitter metadata、`robots.txt`、Sitemap、`llms.txt`、健康检查。
- Next.js 商品/Checkout API，以及独立的 FastAPI 只读商品 API 与 OpenAPI 文档。
- 演示数据强制 `noindex`；`robots.txt` 对所有爬虫 `Disallow: /`；演示 Sitemap 为空。
- 商品 JSON-LD 不输出虚假 offers、评分、GTIN、MPN 或品牌声明。
- 金额使用十进制字符串传输，使用 `Decimal.js` 计算；演示订单号日期使用 UTC。

## 本地启动

### 环境要求

- Node.js 22+（实测 Node.js 24.16.0）
- pnpm 11+（实测 11.25.0）
- Python 3.12（仅 FastAPI 服务需要；实测 3.12.16）

### 启动商城

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

打开 <http://localhost:3000>。生产模式可运行 `pnpm build` 后执行 `pnpm start`。

### 启动 FastAPI（可选）

当前 Next.js 商城页面直接读取共享 JSON，不依赖 FastAPI 进程；FastAPI 是后续后端服务的只读契约切片。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r services\api\requirements-dev.lock.txt
pnpm dev:api
```

macOS/Linux 创建虚拟环境后，将虚拟环境 Python 安装到 `.venv/bin/python`，其余命令相同。也可通过 `PYTHON` 环境变量指定 Python 可执行文件。

- API：<http://localhost:8000/api/v1/storefront/products>
- OpenAPI Swagger：<http://localhost:8000/docs>
- 就绪检查：<http://localhost:8000/health/ready>

## 常用命令

| 命令 | 作用 |
|---|---|
| `pnpm dev` | Next.js 开发服务器，端口 3000 |
| `pnpm dev:api` | FastAPI 开发服务器，端口 8000 |
| `pnpm typecheck` | TypeScript 类型检查 |
| `pnpm test` | 前端 Vitest 单元测试 |
| `pnpm test:api` | FastAPI/Pytest 契约测试 |
| `pnpm test:docs` | 检查当前文档的本地 Markdown 链接 |
| `pnpm test:all` | 类型检查 + 前端单元测试 + API 测试 + 文档链接检查 |
| `pnpm build` | Next.js 生产构建 |
| `pnpm test:e2e` | Chrome/Playwright 端到端测试；如无运行中的站点会自行构建并启动 |

## 演示数据与配置

唯一演示商品数据源是 [`data/demo/catalog.json`](data/demo/catalog.json)，Next.js 与 FastAPI 均读取该文件。商品图为程序生成的 SVG 占位图，不是供应商实拍图。

复制 `.env.example` 为 `.env.local` 可调整配置；不要把真实密钥提交到 Git 或写入前端变量。

```dotenv
NEXT_PUBLIC_SITE_NAME=Northline Market
NEXT_PUBLIC_SITE_URL=http://localhost:3000
INDEXING_ENABLED=false
ALLOW_MOCK_CHECKOUT=true
```

索引开关有双重保护：只有 `INDEXING_ENABLED=true` **且**数据集 `kind` 不是 `synthetic_demo` 时才允许索引。仅仅修改环境变量不会让合成商品进入 Sitemap 或取消 `noindex`。

## Mock Checkout 的边界

- 没有银行卡字段；要求使用虚构姓名、地址和邮箱，并显式确认 Mock 行为。
- 服务端根据 SKU 和目录价格重新计算小计，不信任客户端价格。
- 必须提供 8–128 字符的 `Idempotency-Key`。相同 key、相同规范化请求返回同一演示订单号；相同 key、不同请求返回 `409`。
- 请求指纹使用 SHA-256；存储只包含请求哈希和非敏感响应，不保存邮箱或地址。
- 幂等记录与订单响应只存在于进程内存，重启即丢失；多实例之间不共享，也没有数据库事务、支付事件或对账能力。
- 运费、税费和最终总额未知，因此返回 `null`，不用虚假的 `0.00` 代替。

生产化时必须替换为持久订单、客户/管理员鉴权、数据库唯一约束和事务、Outbox/Inbox、支付签名验证、审计与对账，不能直接启用真实收款。

## 尚未实现

PostgreSQL/pgvector、Alembic 迁移、Redis/Celery、Docker Compose、登录/RBAC/2FA/审计、商品导入与审核后台、真实 AI 内容流水线、供应商比价与采购、真实支付、物流/售后/财务、GSC/Merchant Center/真实 Feed、实验看板、负载与安全测试、备份恢复和生产部署均未完成。

因此，当前结果不能表述为“10,000 个真实商品已上线”“已接入供应商/支付”“已被 AI 平台收录”或“保证排名/转化”。

## 需求与设计文档

1. [PRD.md](PRD.md) — 统一需求基线，未修改。
2. [PHASE0_CONFIRMATION.md](PHASE0_CONFIRMATION.md) — 已确认的首版范围与待补资料。
3. [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) — 当前阶段、实测结果、阻碍和下一步。
4. [TASKS.md](TASKS.md) — 分阶段状态。
5. [Phase 0 架构设计](docs/phase0/01-architecture.md)
6. [ER、字段与索引](docs/phase0/02-data-model.md)
7. [API 与状态机](docs/phase0/03-api-and-state-machines.md)
8. [AI 内容、SEO/GEO 与比价设计](docs/phase0/04-ai-sourcing-seo.md)
9. [任务、测试、成本与风险](docs/phase0/05-delivery-testing-costs-risks.md)
10. [Amazon 商品数据接入调研](docs/research/amazon-data-access-2026-12-16.md)

原始需求与基线保存在 `docs/baseline/`。真实第三方接口必须具备正式文档、授权和契约测试；真实支付、自动采购与生产部署必须另行确认。
