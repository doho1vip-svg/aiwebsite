# Pennywoot PayPal Standard Checkout

状态：已确认并实施 Sandbox 代码，PayPal 测试账号联调待凭证。按 [项目 PRD](../../PRD.md)、[订单数据模型](02-data-model.md) 和 [API 与状态机](03-api-and-state-machines.md) 实施。仅允许 Sandbox。

## 现状与分期

当前 Next.js 购物车和 Checkout 接的是内存 Mock 订单。Doba 同步商品仍为只读目录，预览价格不能直接用作真实应收金额。

1. **Sandbox**：复用现有 Checkout 里的购物车和金额展示，增加有醒目标识的 PayPal 测试入口。使用隔离测试商品、Sandbox 商家和测试买家完成创建订单、确认、收款状态核对及 Webhook。关闭功能时现有行为保持原样。
2. **正式收款**：需要独立确认。先具备持久订单账本、可售 SKU 与售价、库存核验、配送区域和费用、税费计算、取消与退款流程，再配置 Live 商家、HTTPS 回调和上线开关。Doba 自动采购单独授权。

## 架构与 ER

```mermaid
erDiagram
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS ||--o{ PAYMENT_INTENTS : starts
  PAYMENT_INTENTS ||--o{ PAYMENTS : records
  PAYMENT_INTENTS ||--o{ PAYMENT_EVENTS : reconciles
```

- 使用 [PayPal Standard Checkout](https://developer.paypal.com/checkout/integrate/) 的商家直连模式。前端使用官方 PayPal JS SDK，服务端通过固定的 Sandbox API 地址与 Orders v2 通信。浏览器只取得 SDK 所需的公开配置或短期客户端令牌。Client Secret 和 OAuth 服务端令牌只留服务器。
- 订单和明细保存服务端计算的 USD 金额与 SKU 快照，沿用 Decimal 及 UTC 约定。独立持久化支付意图、PayPal Order ID、Capture ID 和已验签的 Webhook 事件，防止重启丢单。Sandbox 数据库隔离，生产上线前验收持久存储及备份。记录金额、币种、商家、订单归属和状态，避免日志保留完整支付载荷或个人信息。

## API 与状态

| 拟新增接口 | 职责 |
| --- | --- |
| POST /api/v1/storefront/paypal/orders | 校验购物车、服务端计算金额、保存本地订单并创建 PayPal 订单 |
| POST /api/v1/storefront/paypal/orders/{order_id}/capture | 校验订单归属，提交捕获，核对订单、收款商家、金额及币种 |
| GET /api/v1/storefront/paypal/orders/{order_id} | 按会话或安全查询凭证返回脱敏状态，未知结果可主动查单 |
| POST /api/v1/webhooks/paypal | 调用官方接口验签，按事件 ID 去重，更新已核对的支付状态 |

创建与捕获分别持久化幂等键。超时先查单再决定是否使用原键重试，顺序错乱的 Webhook 不覆盖较新的确认状态。付款人批准后进入待捕获，只有已核对的捕获完成才记为支付成功。拒付、待处理和退款回调单独记录。参考 [PayPal 幂等文档](https://developer.paypal.com/api/make-api-requests/) 和 [Webhook 验签](https://developer.paypal.com/api/webhooks/v1/)。

## 依赖、成本和验收

- Sandbox 阶段需要 PayPal Developer 商家测试应用、测试买家和已授权的回调测试地址。凭证通过本地忽略文件或服务端秘密配置保存，无需发送到聊天或提交到 Git。
- 当前不新增付费服务。未来生产成本取决于 PayPal 商户协议、数据库和部署方案。价格、配送、税费、退款和履约均是正式收款前的明确验收项。
- 开发顺序为持久化和幂等 → Sandbox 创建与捕获 → 结账按钮 → Webhook 与对账 → 契约及浏览器验收。回归包括重复点击、重复与乱序回调、签名失败、金额篡改、买家取消、捕获失败、超时与服务重启。Sandbox 实际联调待配置测试商户凭证后开始。

## 本地配置

单品直购试点为 VEVOR 双人露营椅（D01027R32W6）。本地启用凭证后，访问 [露营椅样品页](http://127.0.0.1:3000/products/doba-d01027r32w6)，选择 **Buy now · PayPal Sandbox**。结账单固定为一件，使用测试目录价格，结果保存在独立 PayPal 测试账本。

使用本地启动器 `node scripts/start-admin-local.mjs` 时，可填写忽略的 `storage/paypal-sandbox.env`。使用其他启动方式可在 Web 服务的私有环境配置对应变量。

    PAYPAL_SANDBOX_ENABLED=true
    PAYPAL_SANDBOX_CLIENT_ID=
    PAYPAL_SANDBOX_CLIENT_SECRET=
    PAYPAL_SANDBOX_MERCHANT_ID=
    PAYPAL_SANDBOX_WEBHOOK_ID=

前三个凭证字段使用同一 Sandbox 商家应用的 Client ID、Client Secret 和商家 Merchant ID。完成配置后重启本地服务，在现有购物车加入测试商品，并打开 `http://127.0.0.1:3000/checkout`。测试买家在 PayPal 登录界面操作。订单及脱敏的捕获状态默认保存于独立的 `storage/paypal-sandbox.sqlite3`。

Sandbox 的 Webhook 需要 PayPal 可访问的 HTTPS 回调 `/api/v1/webhooks/paypal` 和该 Sandbox 应用的 Webhook ID。回调先验签再去重。开发机因为回调不可达时仍可在结账页重新查单。

## Render 单品试点

仅 pennywoot.com 的 D01027R32W6 显示 **Buy now · PayPal Sandbox**。配置前，结账页显示等待商户设置。启用时在 Render 私有环境配置 `PAYPAL_SANDBOX_ENABLED=true`、`PAYPAL_SANDBOX_PUBLIC_PILOT=true` 和上文的三个 Sandbox 商户凭证。只接收主域的同源请求及单件试点 SKU。服务器使用测试目录价并只请求 PayPal Sandbox，不触发采购或发货。

Webhook 可选用 `https://pennywoot.com/api/v1/webhooks/paypal`。免费 Render 实例默认使用临时 SQLite 账本，重启或重新部署会丢失本地测试订单。正式订单仍有独立的持久化和验收要求。
