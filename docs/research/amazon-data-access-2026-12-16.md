# Amazon 商品数据接入调研

日期：2026-12-16（Asia/Shanghai）
问题：能否通过亚马逊公开、免费的 API 获取 100 个商品，用于当前独立站？

## 结论摘要

**没有发现一个面向公众、无需账号/审核、可任意获取 Amazon 商品并将图文用于独立站销售的官方免费 API。**

需要先区分两种业务：

| 目标 | 可能的官方接口 | 是否适合当前独立站 |
|---|---|---|
| 内容站/带货，用户点击后到 Amazon 购买并赚取联盟佣金 | **Creators API**（PA-API 5 的继任者） | 技术上适合商品发现、详情、图片和联盟链接；但页面主目的必须是推广 Amazon，商品内容只能链接到 Amazon，不能用于独立站自己的销售/采购履约 |
| 已是 Amazon Seller/Vendor，需要目录、属性、图片、销售排名等 | **Selling Partner API（SP-API）Catalog Items** | 仅面向 Sellers/Vendors，需要开发者注册、应用与角色授权；不是面向公众的商品数据库，也不当然授予独立站复用图文或采购转售的权利 |
| 独立站自己收款、发货、售后 | 无通用 Amazon 官方“搬运+代发”接口 | 应使用已获授权的品牌/供应商/分销货源及素材 Feed；Amazon 可作为选品研究来源，但不能绕过限制抓取或复制内容 |

因此，“从 Amazon 拿 100 个商品”如果指复制商品资料到独立站并自行销售，**不能仅凭 Creators API 或 SP-API 完成合规闭环**。如果指做 Amazon 联盟导购，则可以申请 Creators API，并把当前商城改为“查看 Amazon 价格/购买”的跳转模式。

## Creators API 的当前事实

官方来源：

- [PA-API 5 Deprecation Notice](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/paapiv5-deprecation)
- [Creators API Introduction](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction)
- [Register for Creators API](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/onboarding/register-for-creators-api)
- [API Rates](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/concepts/api-rates)
- [US Associates Program Policies / IP License](https://affiliate-program.amazon.com/help/operating/policies/)

截至调研日：

1. **PA-API 5 已弃用**。官方说明继续调用可能得到 `403 AccessDeniedException`；新集成应使用 Creators API，而不是旧教程中的 PA-API 5。
2. Creators API 是 REST API，提供 `SearchItems`、`GetItems`、`GetVariations`、`GetBrowseNodes`，支持关键词、分类、ASIN、变体和图片等资源。
3. Amazon Associates 计划**免费加入**；本次阅读的 Creators API 文档未列出按请求收费的公开价格，但这不等于无条件开放或永久免费。
4. 准入并非只注册即可：
   - Introduction 明确写有“过去 30 天至少 10 笔 qualifying sales”的要求；
   - Registration 页面又要求 Associates 账号经过审核并获得最终接受，且仅向已经带来合格销售的联盟成员开放，并可通过 Contact Us 申请最终接受；
   - 两处表述侧重不同，实际以 Associates Central 的申请资格和审核结果为准。
5. 创建凭证后的前 30 天，初始配额最高为 **1 TPS、8,640 TPD**；之后配额与通过 API 产生的已发货收入相关。连续 30 天没有合格推荐销售可能失去 API 访问；恢复取决于后续推荐销售发货。
6. `GetItems` 一次最多可传 10 个 ASIN。仅就 100 个 ASIN 的导入量而言技术上不大，真正限制是准入、合规、更新频率和素材使用，而不是“100”这个数量。
7. 美国联盟协议/IP License 的关键限制（按公开文本的初步理解）：
   - Product Advertising Content 只能用于以推广 Amazon 站点、推动 Amazon 销售为主要目的的网站/应用；
   - 每次使用必须链接到对应 Amazon 页面，不能把相关内容导向非 Amazon 商品页；
   - 不得将内容用于推广非 Amazon 站点上销售的商品；
   - 不得为转售或商业用途通过联盟链接购买商品，也不得在站点上提供商品供转售或商业使用；
   - 图片本身不能存储/缓存，但可保存图片链接最长 24 小时；其他非图片内容的缓存也有严格时限和刷新要求；
   - 未经明确书面批准，不得为聚合、分析、提取、改变用途，或用于直接训练/微调机器学习及基础模型而访问/使用 API 或内容；
   - 价格/可用性展示需按规则添加日期时间戳，并保留 API 返回的链接参数和归属信息。

以上不是法律意见；实际接入前应再次阅读最新协议，必要时由熟悉美国电商/知识产权的专业人士审核。

## SP-API 的当前事实

官方来源：

- [Catalog Items API](https://developer-docs.amazon.com/sp-api/docs/catalog-items-api)
- [SP-API Roles](https://developer-docs.amazon.com/sp-api/docs/roles-in-the-selling-partner-api)

截至调研日：

- Catalog Items API 当前版本为 `v2022-04-01`，页面标明可用性为 **Sellers and Vendors**。
- 可检索商品摘要、属性、分类、尺寸、商品标识、图片、销售排名和关系，也可按标识或关键词搜索。
- `getCatalogItem` 和 `searchCatalogItems` 至少需要 **Product Listing** 角色。
- 开发者需要注册、创建应用并完成相应授权；它不是无需身份的公共商品搜索接口。
- 即使能读取 Amazon 目录，也不等于取得品牌图片、描述、评论用于独立站的许可，更不等于获得可采购库存或代发能力。

## 对当前项目的影响

这与 PRD 中的边界一致：Amazon US 可作为“选品发现来源”，但 `discovery_url` 不能替代采购来源；未授权平台应使用人工录入、授权数据源或 CSV，不绕过访问限制，也不复制无权使用的图片、描述、品牌素材或评论。

当前项目只有明确标记的合成商品，没有 Amazon 凭证，也没有调用任何认证 API 或抓取 Amazon 页面。因此：

- 不能把 Amazon 商品写成已导入、已授权或可采购；
- 不能把 Amazon 价格、库存、配送天数当作独立站报价或履约承诺；
- 若走联盟模式，需要调整当前“加入购物车/Mock Checkout”的产品路径，改为 Amazon 联盟跳转与披露；
- 若走独立销售模式，需要另行取得供应商/品牌的商品资料和素材授权。

## 需要用户决定的路线

1. **Amazon 联盟导购模式**：是否接受用户点击“View on Amazon”后离开本站购买？是否已有 Associates 账号、最终接受状态和合格销售？若已有 Creators API 凭证，应在本地 `.env.local` 配置，不要在聊天中发送 Secret。
2. **独立站自营/代发模式**：是否已有 Amazon Seller/Vendor 账号？是否有品牌方或授权供应商允许把图文用于独立站并提供库存、发货和退货？若没有，应优先获取 Doba/Saleyee/品牌分销等正式授权和 API 文档。
3. **仅把 Amazon 作为选品研究**：先人工记录 ASIN/需求信号，再寻找同款的授权采购渠道；不得未授权抓取或搬运内容。

在用户确认路线、提供必要授权之前，不实现真实 Amazon Adapter，不虚构 Amazon 数据或接入成功。
