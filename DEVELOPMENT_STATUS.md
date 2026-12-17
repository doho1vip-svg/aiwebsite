# 开发状态

更新时间：2026-12-17（Asia/Shanghai）

## Doba 美国发货试点

- 在 Next.js 的 Camping & Hiking 类目加入 7 条 Doba 商品预览。逐条记录公开商品链接、商品编号、供应商、美国发货字段及公开页面的处理和配送时效。缺失的配送时效记录为 `null`。商品使用通用占位图，实拍图和独立站使用权待审核。
- 第一批通过本地 JSON 快照导入，继续使用现有搜索、详情页、购物车和 Mock Checkout。每件统一使用 USD 10.00 测试价。Doba 商品编号与测试 SKU 分开保存。FastAPI 仍提供原有合成数据契约。
- 类目卡片与商品详情已支持同一张审核通过的主图。收到授权素材后按 Doba 商品编号在 `data/demo/doba-camping-preview.json` 填写 `approvedPhoto`，记录图片地址与授权来源。图片缺失或无法加载时使用占位图。当前 7 款均未收到授权素材。
- 主图改动验证了占位图页面可访问，TypeScript、生产构建、Vitest 15/15 和 Chrome Playwright 8/8 均通过。真实图片加载待素材到位后验证。
- 演示订单生成后，回执展示关联的 Doba 商品编号及模拟交接、发货和送达步骤。实际履约字段保持 `not_submitted`。幂等重放、订单仅存内存、未知运费与税费等规则沿用现有实现。Doba 预览保留 noindex，未加入商品结构化数据、Sitemap 和 `llms.txt`。
- 实际验证包括 TypeScript 检查通过、Vitest 15/15、FastAPI 契约测试 6/6、Chrome Playwright 8/8、Next.js 生产构建通过并生成 43 个静态页面、文档本地链接检查通过。Playwright 验证了类目、详情、美国发货标记、测试价格、模拟订单、履约回执和清空购物车。
- 待验证 Doba 正式导出或授权 API、变体 SKU、实时售价与库存、目的地运费、供应商和平台限制、素材权利、真实支付、采购、物流状态和退货。Render 部署及生产测试尚未验证。
- 后续正式商品数据可使用 [Doba 官方商品导出](https://www.doba.com/help/detail/KRCebcveDoVQ) 或 [Retailer API](https://open.doba.com/)，按 [Doba 条款](https://www.doba.com/site/terms) 核对素材与转售限制。
- Render 配置预留 `DOBA_APP_KEY` 与 `DOBA_PRIVATE_KEY`，健康接口不报告凭证状态。用户已在 Render 保存凭证。对照 [Doba Query SPU Detail](https://open.doba.com/apidoc/retailer/interface/571)，新增只读脚本 `node scripts/query-doba-photos.mjs D01027R32W6`，验证单款后可用 `--all` 查询全部 7 款。
- 脚本按 `children[].stocks[]` 中的准确商品编号和美国仓地区匹配 `skuPicList`，输出待审核的图片链接。缺失、重复匹配或链接不符合要求时跳过。脚本不改写商品目录。使用 Mock 执行了 5 项契约测试，覆盖签名、密钥格式、匹配、异常和凭证缺失，全部通过。
- Render 的 `doho1vip-svg/aiwebsite` 主分支构建在编译前最多执行一次双人露营椅查询。结果留在构建日志，查询失败时商城仍可构建。审核完成后可以设置 `DOBA_PHOTO_PROBE_ENABLED=false` 停止后续部署中的检查。
- 首次 Render 构建日志显示私钥变量名不匹配。现已支持服务已有的 `DOBA_PRIVATE_KEY_BASE64`。签名测试覆盖 PEM 以及以 Base64 保存的 DER 或 PEM。
- Render 预览版本 `4d1e4df` 已成功部署。构建时实际调用 Doba，准确匹配 `D01027R32W6` 的美国仓变体并返回 12 个候选图片链接。第一张候选图的 HTTP HEAD 返回 200 和 `image/jpeg`。主图仍待素材审核，尚未写入商品目录。
- 用户确认这批 Doba 素材可用于独立站。首款美国仓双人露营椅主图采用实际 Retailer API 返回的第一张图片，保留 Doba 原始链接。后续查询仅处理尚无主图的美国发货商品。

## 当前阶段

用户已选择 **A：AI 搜索商城 MVP 优先**。当前完成的是一个**可运行、可演示的 A 阶段垂直切片**，不是 Phase 1–10 全部完成，也不是可上线的真实商城。

- Phase 0：架构与实施设计完成。
- Phase 1/2/5/7：仅完成下述局部切片。
- 真实支付、自动采购、生产部署：仍关闭，未执行。

## 本轮已完成

### 商城前台

- 临时品牌 Northline Market；`demo-2026-12-16` 数据集包含 **12 个合成商品、11 个分类、3 篇购买指南和 7 个信息页**。
- 首页、分类、搜索/排序、PDP、变体/SKU、规格、包装清单、适用场景、局限与 FAQ。
- 商品比较、指南列表与详情、About/Contact/Shipping/Returns/Privacy/Terms/FAQ、404。
- 购物车 LocalStorage 状态、数量编辑、移除、抽屉与移动端布局。
- Mock Checkout：虚构信息确认、服务端 SKU 价格重算、演示订单结果、购物车清空。
- 商品 SVG 占位图、健康检查、响应式样式和基础无障碍语义。

### AI 搜索/SEO/GEO 基础

- 服务端渲染/静态生成 HTML、语义标题、Breadcrumb、FAQ、Article 和 Product JSON-LD。
- canonical、Open Graph/Twitter metadata、robots metadata、Sitemap、`llms.txt`。
- 合成数据强制 `noindex, nofollow, nocache`；`/robots.txt` 为全站 `Disallow: /`；演示 Sitemap 返回空数组。
- Product JSON-LD 不生成虚假 offers、评分、GTIN、MPN 或品牌。
- 索引开关同时检查显式环境变量和真实数据类型，避免误把演示商品开放索引。

### API 与工程基座

- Next.js：商品列表/详情、健康检查、Mock Checkout。
- FastAPI：健康存活/就绪、商品列表/搜索/父分类含子分类、商品详情、`application/problem+json` 404、请求 ID、OpenAPI。
- 两端共享 `data/demo/catalog.json`，但当前 Next.js 页面直接调用本地 TypeScript 数据层，**尚未改为通过 HTTP 调用 FastAPI**。
- 金额接口使用十进制字符串，例如 `"price": "34.99"`、`amounts.subtotal: "34.99"`；前端使用 `Decimal.js` 计算，未知运费/税费/总额返回 `null`。
- 订单号日期使用 UTC；Mock 订单仅保存在进程内存，重启丢失。
- Checkout 强制 `Idempotency-Key`；相同 key 和相同规范化载荷重放同一响应，不同载荷返回 409。请求指纹为 SHA-256，规范化会递归排序对象键并保留数组顺序。
- pnpm workspace、TypeScript、Vitest、Playwright、Pytest、Python venv 和依赖锁文件已配置。
- `.gitignore` 覆盖依赖、Python 虚拟环境、构建产物、测试输出、本地数据和密钥文件；`.env.example` 未包含真实密钥。

## 实际运行的验证

以下命令均在项目根目录实际执行：

| 命令/检查 | 实际结果 |
|---|---|
| `pnpm typecheck` | PASS，无 TypeScript 错误 |
| `pnpm test` | PASS，4 个测试文件、**14 个测试**通过 |
| `pnpm test:api` | PASS，**6 个 API 契约测试**通过；有 1 条 Starlette TestClient/httpx 弃用警告，不影响结果 |
| `pnpm test:docs` | PASS，10 个当前文档中的 **20 个本地链接**均可解析 |
| `pnpm build` | PASS，Next.js 生产构建成功，**36 个静态页面**生成 |
| `pnpm test:e2e` | PASS，Chrome/Playwright **7/7** 通过，包括 390px 移动端无横向溢出、搜索到 PDP、Mock Checkout、幂等重放/冲突、SEO 防护和 404 |
| `pnpm dev:api` + HTTP 请求 | Uvicorn 在 8000 端口启动成功；`/health/ready` 返回 200，缺失商品返回 404 和一致的 `request_id` |
| 浏览器控制台 | 前一轮 E2E 检查无控制台错误；本轮未新增人工控制台审查 |
| PRD 基线 | Phase 0 已核验 `PRD.md` 与 `docs/baseline/PRD.md` SHA-256 一致，PRD 未修改 |
| Phase 0 文档链接 | 已检查：0 个失效本地链接；示例 JSON 可解析 |

本轮修复的实际问题：

1. FastAPI 详情路由的 `dict | JSONResponse` 返回注解触发响应模型错误，已通过 `response_model=None` 修复。
2. 中间件未把生成的 request ID 写入 `request.state`，导致错误体显示 `unavailable`；已修复并增加断言。
3. 商品金额初版使用 `price_cents`，与 PRD/API_SPEC 的十进制字符串约定不一致；已改为十进制字符串和 Decimal 计算。
4. 初版幂等哈希的 JSON replacer 会漏掉嵌套 SKU/数量；已改为递归规范化 + SHA-256，并增加回归测试。

## 未测试项与未验证声明

- **未做人工视觉验收**：当前模型不能查看本地截图；只生成了桌面/移动截图并执行 DOM、布局和浏览器断言。截图位于 `artifacts/`，该目录被 Git 忽略。
- E2E 仅使用本机 Chrome；未覆盖 Firefox、Safari/WebKit、真实移动设备或完整无障碍审计。
- 未执行负载、容量、SAST/依赖扫描、OWASP 基线、CSRF/越权、备份恢复、故障注入或多实例并发测试。
- 未验证真实支付、Webhook、供应商、物流、AI 模型、GSC、Merchant Center、广告归因或任何第三方报价。
- 未执行 PostgreSQL/Redis/Alembic 迁移、Docker Compose、RBAC/2FA/审计或后台权限测试，因为这些能力尚未实现。
- 未验证生产构建在域名、HTTPS、CDN、真实爬虫和真实 AI 抓取器下的表现。
- 没有真实商品转化、收录、排名、流量或收入数据；不得作保证性声明。

## 架构决策与临时边界

1. **先以 JSON 目录验证前台信息架构**：适合少量合成数据和快速演示，不替代商品数据库、事实来源、审核版本和图片权利管理。
2. **Next.js 与 FastAPI 暂时并存**：前者负责页面和 Mock Checkout，后者作为后端 API 契约切片；后续应由 FastAPI 提供统一持久化领域服务，避免长期维护两套业务逻辑。
3. **Mock Checkout 只做请求级演示**：内存 Map 不具备生产幂等、并发控制、持久化或对账能力；不能视为订单系统。
4. **未知费用不填零**：运费、税费和最终总额在未计算时为 `null`。
5. **演示内容默认不开放索引**：即使部署到公网，也应保持 noindex/robots disallow，直到替换为真实、合规、审核后的商品。
6. **成本与工期仍是规划估算**：Phase 0 文档中的人日和云费用区间不是供应商报价或交付承诺。

## 外部数据调研：Amazon

已完成 [Amazon 商品数据接入调研](docs/research/amazon-data-access-2026-12-16.md)（2026-12-16）。结论：Creators API 面向已审核的 Amazon Associates 联盟导购，SP-API 面向授权 Sellers/Vendors；二者都不是可任意搬运图文到独立站自营的公共免费货源。等待用户确认“Amazon 联盟跳转”还是“独立站自营/代发”，在授权和正式凭证到位前不实现真实接入。
## 阻碍与需要用户提供

1. 是否能提供 **100 个真实商品**及合规的图片、文案、品牌/认证素材授权。当前有 12 个合成商品和 7 个待完成商业审核的 Doba 商品预览。
2. 供应商名单、正式 API 文档、账号授权、代发/退货条款和真实报价；没有则继续使用人工/CSV，不能虚构接入。
3. 美国经营主体、支付服务商、税务、客服与退货地址方案。
4. 域名、品牌视觉偏好、AI 模型预算，以及是否允许把商品事实发送给所选模型。
5. 是否有 Search Console、Merchant Center 等平台授权。
6. 是否同意下一阶段优先补齐 **PostgreSQL/Alembic、RBAC/2FA/审计、持久订单与管理后台**，而不是继续扩展静态页面。

## 下一步建议

- 若目标是尽快形成可审核的真实商品试点：先提供 100 个真实商品及素材权利清单，再做导入、事实校验、审核和真实数据索引门禁。
- 若继续内部开发：进入 Phase 1 持久化工程基座，将商品、订单、幂等、审计和任务状态迁入数据库；随后再接支付/采购 Adapter。
- 在真实数据、正式授权和生产确认之前，不开放索引、不启用真实支付、不执行自动采购、不部署生产。

## Git 记录

- Phase 0 设计初始提交：`673c1f1 Document Phase 0 commerce architecture`。
- 商城、API、测试与文档的实现已纳入 Git；具体提交哈希可通过 `git log --oneline` 查看。
