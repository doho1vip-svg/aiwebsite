# 数据库设计基线
| 实体组 | 核心表 |
|---|---|
| 商品 | products, variants, skus, categories, attributes, category_attributes, product_attributes, brands, product_images, product_fingerprints |
| 来源 | research_products, discovery_sources, source_snapshots, product_source_map |
| 供应商 | suppliers, supplier_credentials, supplier_capabilities, supplier_products, supplier_offers, supplier_product_map, warehouses, supplier_inventory, supplier_performance |
| 比价 | product_matches, match_reviews, sourcing_tasks, sourcing_results, sourcing_rules, price_history, inventory_history, shipping_quotes, purchase_decisions, purchase_exceptions |
| 内容 | product_content_versions, product_fact_sources, search_intent_library, product_search_intents, product_faqs, category_content, content_guides, content_guide_products, product_comparisons, content_quality_scores, content_validation_results, content_generation_jobs, prompt_templates, prompt_template_versions |
| 实验 | content_experiments, content_experiment_groups, content_experiment_products, indexing_checks, crawler_access_logs, ai_test_queries, ai_visibility_tests, ai_visibility_results, search_performance_metrics |
| 订单 | customers, customer_addresses, carts, cart_items, orders, order_items, order_item_snapshots, order_status_history |
| 采购 | procurement_orders, procurement_items, procurement_attempts, procurement_status_history |
| 财务 | payment_intents, payments, payment_events, refunds, order_costs, financial_transactions, operating_expenses, profit_snapshots |
| 物流 | shipments, shipment_items, tracking_events, return_requests, return_items, supplier_refunds |
| 渠道 | feed_channels, feed_items, feed_jobs, feed_errors, channel_product_status, traffic_sessions, conversion_events |
| 系统 | users, roles, permissions, user_roles, system_settings, ai_model_configs, ai_usage_logs, task_logs, webhook_events, audit_logs, outbox_events |
关系：Product 1:N Variant 1:1 SKU；SKU N:M Supplier Product经映射及Offer；Product N:M Discovery Source；Order 1:N Order Item；Order 1:N Procurement Order，采购明细关联订单明细；Shipment N:M Order Item经shipment_items；Product 1:N Content Version；Experiment 1:N Group，商品每实验唯一分组。事实、报价、内容和订单快照版本化。
约束：SKU唯一；供应商+外部ID+变体唯一；支付事件provider+event_id唯一；采购幂等键唯一；外键及查询索引；金额NUMERIC及币种，UTC时间；历史财务不可随意删除。密钥加密，向量记录模型版本。Codex第一轮输出完整字段、ER图、索引、状态约束及迁移计划，避免重复实体。
