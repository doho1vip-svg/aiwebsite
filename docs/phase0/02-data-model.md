# Phase 0-02：完整逻辑数据模型、ER 与索引

状态：**方案已确认，实施中**。实际完成范围见 [DEVELOPMENT_STATUS.md](../../DEVELOPMENT_STATUS.md)。这是逻辑模型，不是已经执行的迁移。物理迁移在 Phase 1 起由 Alembic 管理；实施时可在不改变语义的前提下补充约束和索引。

## 1. 建模约定

- 业务实体主键：应用生成的 UUIDv7，`id UUID PRIMARY KEY`。高频追加日志/事件可用 `BIGINT IDENTITY`，在表项中单独注明。
- 业务表默认包含：`created_at TIMESTAMPTZ NOT NULL DEFAULT now()`、`updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`、`row_version BIGINT NOT NULL DEFAULT 1`。
- 追加型表只含 `created_at`，不更新/删除；财务、支付、采购、订单快照禁止物理删除。
- 金额：`NUMERIC(18,4)`；汇率：`NUMERIC(18,8)`；百分比/评分：`NUMERIC(9,4)`。所有金额行带 `currency CHAR(3)`，首批 `USD`。
- 状态使用 `VARCHAR(40)` + 数据库 CHECK 与领域状态机；枚举值变更通过迁移。
- 可变长文本 `TEXT`；结构化扩展用 `JSONB`，但需要查询/关联的核心字段必须列化。
- 所有外键显式声明。财务/订单/采购历史默认 `ON DELETE RESTRICT`；购物车、明细等从属数据可级联。
- 唯一约束、部分唯一索引和幂等键是最终防线，不能只依赖应用锁。
- 时间全部 UTC；有效期、预计送达、监控窗口均存 `TIMESTAMPTZ`。
- 加密字段命名 `*_ciphertext`、`key_version`；禁止把明文密钥放入 `raw_json`、日志或审计。
- 大表分区候选：`crawler_access_logs`、`ai_usage_logs`、`tracking_events`、`search_performance_metrics`、`conversion_events`、`outbox_events` 按月分区；初期可先普通表，迁移前根据量级决定。

### 通用索引命名

`ix_<table>_<columns>`、`uq_<table>_<columns>`、`ck_<table>_<rule>`、`fk_<table>_<ref>`。  
下文 `IDX` 表示普通/复合索引，`UQ` 表示唯一，`GIN` 表示 JSONB/全文索引，`TRGM` 表示 pg_trgm，`PARTIAL` 表示部分索引。

## 2. 商品、来源与内容 ER 总览

```mermaid
erDiagram
  CATEGORIES ||--o{ PRODUCTS : categorizes
  BRANDS ||--o{ PRODUCTS : brands
  PRODUCTS ||--o{ PRODUCT_VARIANTS : has
  PRODUCT_VARIANTS ||--|| SKUS : sells
  PRODUCTS ||--o{ PRODUCT_IMAGES : displays
  PRODUCTS ||--o{ PRODUCT_ATTRIBUTES : normalizes
  PRODUCTS ||--o{ PRODUCT_FACTS : verifies
  PRODUCT_FACTS ||--o{ PRODUCT_FACT_SOURCES : evidenced_by
  PRODUCTS ||--o{ PRODUCT_CONTENT_VERSIONS : versions
  PRODUCT_CONTENT_VERSIONS ||--o{ PRODUCT_FAQS : contains
  PRODUCT_CONTENT_VERSIONS ||--o{ CONTENT_VALIDATION_RESULTS : checks
  PRODUCT_CONTENT_VERSIONS ||--o{ CONTENT_QUALITY_SCORES : scores
  PRODUCTS ||--o{ PRODUCT_FINGERPRINTS : fingerprints
  DISCOVERY_SOURCES ||--o{ RESEARCH_PRODUCTS : provides
  RESEARCH_PRODUCTS ||--o{ SOURCE_SNAPSHOTS : snapshots
  RESEARCH_PRODUCTS ||--o{ PRODUCT_SOURCE_MAP : maps
  PRODUCTS ||--o{ PRODUCT_SOURCE_MAP : discovered_from
  CATEGORIES ||--o{ CATEGORY_ATTRIBUTES : requires
  ATTRIBUTES ||--o{ CATEGORY_ATTRIBUTES : defines
  ATTRIBUTES ||--o{ PRODUCT_ATTRIBUTES : values
  CONTENT_GUIDES ||--o{ CONTENT_GUIDE_PRODUCTS : references
  PRODUCTS ||--o{ CONTENT_GUIDE_PRODUCTS : referenced_by
  PRODUCT_COMPARISONS ||--o{ PRODUCT_COMPARISON_ITEMS : contains
  PRODUCTS ||--o{ PRODUCT_COMPARISON_ITEMS : compared
```

## 3. 商品目录表

### `categories`
附加字段：`parent_id UUID FK categories`、`slug CITEXT`、`name VARCHAR(160)`、`description TEXT?`、`status VARCHAR(24)`、`sort_order INT`、`level INT`、`path LTREE?/TEXT`、`seo_title?`、`seo_description?`、`content_version_id UUID?`、`image_id UUID?`。  
索引：`UQ(slug)`；`IDX(parent_id,sort_order)`；`IDX(status)`；`IDX(path)`（若用文本路径则 GIN/操作符索引）。

### `brands`
`slug CITEXT`、`name VARCHAR(160)`、`normalized_name`、`website_url?`、`logo_image_id?`、`rights_status`、`status`。  
索引：`UQ(slug)`；`UQ(normalized_name)`；`IDX(status)`。

### `attributes`
`code VARCHAR(80)`、`name`、`data_type`（text/number/boolean/enum/json）、`unit?`、`options_json JSONB`、`is_variant_axis BOOL`、`is_filterable BOOL`、`is_key_match BOOL`、`status`。  
索引：`UQ(code)`；`IDX(status)`。

### `category_attributes`
`category_id`、`attribute_id`、`required BOOL`、`required_for_match BOOL`、`filterable BOOL`、`variant_role`、`sort_order`、`validation_rules JSONB`。  
索引：`UQ(category_id,attribute_id)`；`IDX(attribute_id)`；`IDX(category_id,required_for_match)`。

### `products`
`product_group_key UUID?`（归并变体/重复组）、`slug CITEXT`、`name`、`brand_id?`、`primary_category_id`、`status`、`current_content_version_id UUID?`、`approved_facts_version INT?`、`published_at?`、`unpublished_at?`、`tax_code?`、`hs_code?`、`origin_country?`、`condition`、`compliance_status`、`rights_status`、`search_vector TSVECTOR?`、`search_document JSONB?`、`last_indexed_at?`、`archived_at?`。  
索引：`UQ(slug)`；`IDX(status,published_at DESC)`；`IDX(primary_category_id,status)`；`IDX(brand_id,status)`；`IDX(product_group_key)`；`GIN(search_vector)`；`TRGM(name)`；`PARTIAL IDX(published_at) WHERE status='Published'`。

### `product_categories`
`product_id`、`category_id`、`is_primary BOOL`、`sort_order`。  
索引：`UQ(product_id,category_id)`；`IDX(category_id,product_id)`；`PARTIAL UQ(product_id) WHERE is_primary`。

### `product_variants`
`product_id`、`external_key?`、`name`、`variant_attributes JSONB`、`position INT`、`status`、`is_default BOOL`、`image_id?`。  
索引：`UQ(product_id,external_key)`；`IDX(product_id,position)`；`PARTIAL UQ(product_id) WHERE is_default`。

### `skus`
`variant_id UUID FK`、`sku_code CITEXT`、`gtin?`、`mpn?`、`manufacturer?`、`upc?`、`ean?`、`weight_kg NUMERIC(10,3)?`、`length_cm/width_cm/height_cm NUMERIC(10,2)?`、`volume_cm3?`、`status`、`reorderable BOOL`、`metadata JSONB`。  
索引：`UQ(variant_id)`；`UQ(sku_code)`；`IDX(gtin)`；`IDX(mpn,manufacturer)`；`IDX(status)`。

### `product_attributes`
`product_id?`、`variant_id?`、`attribute_id`、`fact_id?`、`value_text?`、`value_number NUMERIC?`、`value_bool?`、`value_json JSONB?`、`unit?`、`is_public BOOL`、`source_status`。  
约束：product/variant 至少一个；索引：`UQ(product_id,variant_id,attribute_id,fact_id)`（NULL 唯一性需用 `COALESCE` 表达式索引）；`IDX(attribute_id,value_text)`；`IDX(attribute_id,value_number)`；`GIN(value_json)`；`IDX(variant_id)`。

### `product_images`
`product_id`、`variant_id?`、`storage_key`、`original_url?`、`source_type`、`rights_status`、`license_reference?`、`checksum_sha256`、`mime_type`、`width/height INT`、`alt_text?`、`position`、`status`、`metadata JSONB`。  
索引：`IDX(product_id,position)`；`IDX(variant_id)`；`IDX(checksum_sha256)`；`IDX(rights_status,status)`。

### `product_fingerprints`
`product_id`、`facts_version INT`、`canonical_title`、`normalized_attributes JSONB`、`identifiers JSONB`、`image_hashes JSONB`、`text_hash CHAR(64)`、`semantic_hash?`、`fingerprint_json JSONB`、`algorithm_version`、`computed_at`。  
索引：`UQ(product_id,facts_version,algorithm_version)`；`IDX(text_hash)`；`GIN(normalized_attributes)`。

### `product_reviews`（仅真实评论）
`product_id`、`customer_id?`、`order_item_id?`、`rating SMALLINT`、`title?`、`body`、`status`（pending/published/rejected）、`source`、`verified_purchase BOOL`、`external_review_id?`、`published_at?`、`moderation_reason?`。  
索引：`UQ(source,external_review_id)`（外部 ID 非空时）；`IDX(product_id,status,published_at DESC)`；`IDX(order_item_id)`；`CHECK(rating BETWEEN 1 AND 5)`。

### `cms_pages`
`slug`、`locale`、`title`、`body_mdx/text`、`page_type`、`status`、`seo_title?`、`seo_description?`、`published_at?`、`version INT`、`updated_by?`。  
索引：`UQ(slug,locale)`；`IDX(status,page_type)`。

### `navigation_items`
`menu_code`、`parent_id?`、`label`、`url`、`category_id?`、`position`、`visible`、`locale`。  
索引：`IDX(menu_code,locale,position)`。

### `homepage_blocks`
`code`、`block_type`、`title?`、`config_json JSONB`、`position`、`enabled`、`starts_at?`、`ends_at?`、`version`。  
索引：`IDX(enabled,position)`；`UQ(code)`。

## 4. 选品与来源表

### `discovery_sources`
`code`、`name`、`source_type`（retailer/marketplace/feed/manual）、`base_url?`、`authorization_status`、`terms_reference?`、`capabilities_json JSONB`、`enabled`。  
索引：`UQ(code)`；`IDX(enabled,authorization_status)`。

### `research_products`
`discovery_source_id`、`external_product_id?`、`discovery_url TEXT`、`title?`、`brand?`、`raw_attributes JSONB`、`status`、`selection_score NUMERIC(9,4)?`、`score_dimensions JSONB`、`score_version?`、`rights_status`、`risk_flags JSONB`、`last_fetched_at?`、`import_batch_id?`。  
索引：`UQ(discovery_source_id,external_product_id)`（外部 ID 非空）；`IDX(status,selection_score DESC)`；`IDX(import_batch_id)`；`IDX(discovery_url)`；`GIN(raw_attributes)`。

### `source_snapshots`
`research_product_id`、`captured_at`、`fetch_status`、`http_status?`、`raw_payload_key?`、`content_hash`、`price_amount?`、`currency?`、`stock_text?`、`sales_rank?`（仅真实获得）、`rating?`、`review_count?`、`heat_metrics JSONB`、`error_code?`。  
索引：`IDX(research_product_id,captured_at DESC)`；`IDX(content_hash)`；`IDX(fetch_status,captured_at)`。

### `product_source_map`
`product_id`、`research_product_id?`、`discovery_source_id`、`external_product_id?`、`discovery_url`、`match_status`、`first_seen_at`、`last_seen_at`、`metadata JSONB`。  
索引：`UQ(discovery_source_id,external_product_id,product_id)`（用部分索引处理空值）；`IDX(product_id)`；`IDX(research_product_id)`；`IDX(discovery_url)`。

## 5. 事实、内容与 Prompt 表

### `product_facts`
`product_id`、`attribute_code`、`fact_key`、`value_json JSONB`、`unit?`、`normalized_value?`、`status`（unverified/verified/conflicting/rejected/expired）、`confidence?`、`is_critical BOOL`、`valid_from`、`valid_to?`、`verified_at?`、`verified_by?`、`created_by`。  
索引：`IDX(product_id,attribute_code,status)`；`IDX(product_id,fact_key,valid_to)`；`GIN(value_json)`；`IDX(status,verified_at)`。

### `product_fact_sources`
`fact_id`、`source_type`（supplier/manual/authorized_api/manufacturer_document）、`source_url?`、`source_snapshot_id?`、`document_storage_key?`、`excerpt?`、`rights_status`、`retrieved_at`、`verified_by?`、`verification_note?`。  
索引：`IDX(fact_id)`；`IDX(source_snapshot_id)`；`IDX(source_type,retrieved_at)`。

### `product_content_versions`
`product_id`、`version_no INT`、`status`（generating/draft/validation_failed/in_review/approved/published/archived）、`product_title`、`seo_title?`、`meta_description?`、`feed_title?`、`feed_description?`、`short_description?`、`long_description?`、`product_summary?`、`key_features JSONB`、`target_audience JSONB`、`use_cases JSONB`、`problems_solved JSONB`、`specifications JSONB`、`buying_considerations JSONB`、`limitations JSONB`、`faq JSONB`、`search_intents JSONB`、`image_alt_text JSONB`、`structured_data JSONB`、`claim_fact_map JSONB`、`facts_version INT`、`prompt_version_id?`、`model_config_id?`、`content_hash CHAR(64)`、`locale`、`reviewed_by?`、`approved_by?`、`published_at?`、`created_by`。  
索引：`UQ(product_id,version_no)`；`UQ(product_id,content_hash)`；`IDX(status,updated_at)`；`PARTIAL UQ(product_id) WHERE status='published'`；`GIN(search_intents)`；`GIN(specifications)`。

### `product_faqs`
`content_version_id`、`product_id`、`question`、`answer`、`fact_ids UUID[]`、`intent_code?`、`position`、`is_valuable BOOL`、`status`。  
索引：`IDX(content_version_id,position)`；`IDX(product_id)`；`GIN(fact_ids)`。

### `search_intent_library`
`code`、`intent_type`（budget/function/material/size/audience/scenario/compatibility/problem/comparison/season/shipping）、`category_id?`、`locale`、`pattern_text`、`synonyms JSONB`、`status`、`source`（human/ai_hypothesis/search_console）。  
索引：`UQ(code,locale)`；`IDX(intent_type,status)`；`GIN(synonyms)`。

### `product_search_intents`
`product_id`、`content_version_id`、`intent_id?`、`query_text`、`intent_type`、`source_type`、`supporting_fact_ids UUID[]`、`observed_volume?`（仅真实来源，禁止虚构）、`priority?`、`metadata JSONB`。  
索引：`IDX(product_id,intent_type)`；`IDX(content_version_id)`；`IDX(source_type)`；`GIN(supporting_fact_ids)`。

### `category_content`
`category_id`、`version_no`、`title`、`body`、`seo_title?`、`seo_description?`、`status`、`facts_snapshot JSONB`、`approved_by?`、`published_at?`。  
索引：`UQ(category_id,version_no)`；`IDX(status)`。

### `content_guides`
`slug`、`locale`、`title`、`guide_type`（buying/budget/season/comparison）、`summary`、`body`、`category_id?`、`status`、`hero_image_id?`、`seo_title?`、`seo_description?`、`published_at?`、`reviewed_by?`、`facts_snapshot JSONB`、`created_by`。  
索引：`UQ(slug,locale)`；`IDX(status,published_at DESC)`；`IDX(category_id)`。

### `content_guide_products`
`guide_id`、`product_id`、`position`、`relation_reason`、`mentioned_claims JSONB`、`is_dynamic BOOL`。  
索引：`UQ(guide_id,product_id)`；`IDX(product_id)`。

### `product_comparisons`
`slug`、`locale`、`title`、`intro`、`criteria JSONB`、`status`、`seo_title?`、`seo_description?`、`published_at?`、`facts_snapshot JSONB`。  
索引：`UQ(slug,locale)`；`IDX(status)`。

### `product_comparison_items`
`comparison_id`、`product_id`、`position`、`highlight_fields JSONB`、`tradeoffs JSONB`。  
索引：`UQ(comparison_id,product_id)`；`IDX(product_id)`。

### `content_quality_scores`
`content_version_id`、`title_score`、`intent_score`、`attribute_score`、`scenario_score`、`originality_score`、`faq_score`、`structured_score`、`fact_score`、`readability_score`、`total_score`、`formula_version`、`passed BOOL`、`calculated_at`。  
索引：`UQ(content_version_id,formula_version)`；`IDX(total_score)`；`IDX(passed)`。

### `content_validation_results`
`content_version_id`、`rule_code`、`severity`（info/warning/error/blocker）、`passed`、`message`、`field_path?`、`evidence JSONB`、`validator_version`、`created_at`（追加型）。  
索引：`IDX(content_version_id,passed,severity)`；`IDX(rule_code,created_at)`。

### `prompt_templates`
`code`、`task_type`、`channel`、`category_id?`、`description`、`current_version_id?`、`status`。  
索引：`UQ(code,channel,category_id)`（空类目用表达式唯一索引）；`IDX(task_type,status)`。

### `prompt_template_versions`
`template_id`、`version_no`、`system_prompt`、`user_template`、`output_schema JSONB`、`model_config_json JSONB`、`variables JSONB`、`changelog`、`status`、`approved_by?`、`created_by`。  
索引：`UQ(template_id,version_no)`；`IDX(status)`。

### `content_generation_jobs`
`job_run_id?`、`product_id`、`task_type`、`idempotency_key`、`input_hash`、`status`、`attempt`、`content_version_id?`、`prompt_version_id?`、`model_config_id?`、`provider_request_id?`、`error_code?`、`tokens_input/output INT`、`cost_amount?`、`currency?`、`started_at?`、`finished_at?`。  
索引：`UQ(idempotency_key)`；`IDX(product_id,status)`；`IDX(job_run_id)`；`IDX(status,started_at)`。

## 6. 实验、搜索监控与分析表

### `content_experiments`
`code`、`name`、`hypothesis`、`status`（draft/running/paused/completed/archived）、`start_at?`、`end_at?`、`allocation_salt`、`assignment_version`、`metrics_json JSONB`、`sample_plan JSONB`、`created_by`。  
索引：`UQ(code)`；`IDX(status,start_at)`。

### `content_experiment_groups`
`experiment_id`、`group_code`（A/B/C/D/E）、`name`、`content_policy JSONB`、`target_count INT`、`sort_order`。  
索引：`UQ(experiment_id,group_code)`。

### `content_experiment_products`
`experiment_id`、`product_id`、`group_id`、`content_version_id?`、`stratum`（category/price/demand bucket）、`assigned_at`、`exposure_at?`、`removed_at?`。  
索引：`UQ(experiment_id,product_id)`；`IDX(group_id,stratum)`；`IDX(product_id)`。

### `indexing_checks`
`url`、`product_id?`、`channel`（google/bing）、`method`（search_console/url_inspection/manual）、`status`（not_checked/checked/unknown/error）、`index_state?`（indexed/not_indexed/crawled_not_indexed等真实返回）、`http_status?`、`checked_at?`、`quota_cost INT`、`evidence_key?`、`error_code?`。  
索引：`IDX(product_id,checked_at DESC)`；`IDX(status,checked_at)`；`IDX(channel,url,checked_at)`。

### `crawler_access_logs`（高频追加，BIGINT IDENTITY）
`observed_at`、`verified_at?`、`bot_name`、`verification_status`（verified/unverified/failed）、`ip_hash?`、`user_agent`、`url`、`http_status`、`bytes?`、`duration_ms?`、`request_id?`、`referrer?`、`country?`。  
索引：`IDX(observed_at)`；`IDX(bot_name,observed_at)`；`IDX(url,observed_at)`；`PARTIAL IDX(verified_at) WHERE verification_status='verified'`；按月分区。

### `ai_test_queries`
`query_text`、`locale`、`country`、`query_type`、`funnel_stage?`、`persona?`、`category_id?`、`query_set_version`、`status`。  
索引：`UQ(query_text,locale,country,query_set_version)`；`IDX(category_id,query_type)`。

### `ai_visibility_tests`
`query_id`、`channel`（chatgpt/gemini/other）、`test_method`（authorized_api/consumer_manual）、`model_or_product?`、`region`、`run_at`、`tester?`、`experiment_id?`、`raw_evidence_key?`、`status`、`error_code?`。  
索引：`IDX(channel,run_at DESC)`；`IDX(query_id,run_at)`；`IDX(experiment_id)`；`IDX(test_method,status)`。

### `ai_visibility_results`
`test_id`、`product_id?`、`cited_url?`、`brand_mentioned BOOL`、`product_cited BOOL`、`recommended BOOL`、`position?`、`evidence_excerpt?`、`confidence?`、`created_at`（追加型）。  
索引：`IDX(test_id,position)`；`IDX(product_id,created_at)`；`IDX(product_id,recommended)`。

### `search_performance_metrics`（按日/渠道追加或 upsert）
`metric_date DATE`、`channel`（google_search/bing/search_console/other）、`page_type`、`page_id?`、`url?`、`experiment_group_id?`、`impressions BIGINT`、`clicks BIGINT`、`ctr NUMERIC(9,6)?`、`position NUMERIC(9,4)?`、`sessions BIGINT`、`orders BIGINT`、`revenue NUMERIC(18,4)`、`contribution_profit NUMERIC(18,4)`、`content_cost NUMERIC(18,4)`、`currency CHAR(3)`、`imported_at`、`data_source`。  
索引：`UQ(metric_date,channel,url,experiment_group_id,data_source)`（空组用 COALESCE 表达式）；`IDX(metric_date,channel)`；`IDX(page_id,metric_date)`；`IDX(experiment_group_id,metric_date)`。

### `traffic_sessions`
`session_key_hash`、`first_seen_at`、`last_seen_at`、`first_referrer?`、`first_utm_source/medium/campaign/term/content?`、`landing_path?`、`country?`、`region?`、`device_type?`、`bot_status`、`consent_state`、`customer_id?`。  
索引：`UQ(session_key_hash)`；`IDX(first_seen_at)`；`IDX(first_utm_source,first_utm_campaign)`；`IDX(customer_id)`。

### `conversion_events`（追加型，BIGINT IDENTITY）
`event_id UUID`（幂等）、`session_id?`、`event_name`（landing/view_item/add_to_cart/begin_checkout/purchase等）、`occurred_at`、`order_id?`、`product_id?`、`sku_id?`、`quantity?`、`value_amount?`、`currency?`、`utm JSONB`、`referrer?`、`experiment_group_id?`、`metadata JSONB`、`received_at`。  
索引：`UQ(event_id)`；`IDX(order_id,event_name)`；`IDX(session_id,occurred_at)`；`IDX(event_name,occurred_at)`；`IDX(experiment_group_id,occurred_at)`。

## 7. 供应商、报价与同款 ER

```mermaid
erDiagram
  SUPPLIERS ||--o{ SUPPLIER_CREDENTIALS : owns
  SUPPLIERS ||--o{ SUPPLIER_CAPABILITIES : declares
  SUPPLIERS ||--o{ SUPPLIER_WAREHOUSES : operates
  SUPPLIERS ||--o{ SUPPLIER_PRODUCTS : catalogs
  SUPPLIER_PRODUCTS ||--o{ SUPPLIER_OFFERS : offers
  SUPPLIER_WAREHOUSES ||--o{ SUPPLIER_OFFERS : ships_from
  SUPPLIER_PRODUCTS ||--o{ SUPPLIER_INVENTORY : stocks
  SUPPLIER_PRODUCTS ||--o{ SUPPLIER_PRODUCT_MAP : maps
  SKUS ||--o{ SUPPLIER_PRODUCT_MAP : sourced_as
  SKUS ||--o{ PRODUCT_MATCHES : candidate
  SUPPLIER_PRODUCTS ||--o{ PRODUCT_MATCHES : matched_to
  PRODUCT_MATCHES ||--o{ MATCH_REVIEWS : reviewed_by
  SOURCING_TASKS ||--o{ SOURCING_RESULTS : produces
  SUPPLIER_OFFERS ||--o{ SOURCING_RESULTS : quoted_by
  PRODUCT_MATCHES ||--o{ SOURCING_RESULTS : uses_match
  SOURCING_RULES ||--o{ SOURCING_TASKS : governs
```

### `suppliers`
`code`、`name`、`supplier_type`（dropship/wholesale/retailer/manual）、`status`、`base_url?`、`support_email?`、`terms_url?`、`commercial_license_verified BOOL`、`dropship_allowed BOOL`、`return_policy JSONB`、`default_handling_days?`、`default_shipping_days?`、`risk_flags JSONB`、`paused_reason?`、`paused_at?`。  
索引：`UQ(code)`；`IDX(status,supplier_type)`。

### `supplier_credentials`
`supplier_id`、`name`、`secret_ciphertext TEXT`、`key_version`、`credential_hint?`、`status`、`expires_at?`、`last_verified_at?`、`created_by`、`rotated_at?`。  
索引：`IDX(supplier_id,status)`；不得存储完整密钥到审计/日志。

### `supplier_capabilities`
`supplier_id`、`capability`（authenticate/search_products/get_product/get_inventory/get_price/get_shipping_quote/create_order/get_order_status/get_tracking/cancel_order/webhook等）、`supported`、`verification_status`（unknown/documented/contract_tested/verified）、`documentation_url?`、`contract_reference?`、`rate_limits JSONB`、`batch_capabilities JSONB`、`verified_at?`、`notes?`。  
索引：`UQ(supplier_id,capability)`；`IDX(supplier_id,supported,verification_status)`。

### `supplier_warehouses`
`supplier_id`、`external_warehouse_id?`、`name`、`country_code`、`state_code?`、`city?`、`postal_code?`、`address_ciphertext?`、`is_us`、`handling_days_min/max?`、`shipping_zones JSONB`、`status`。  
索引：`UQ(supplier_id,external_warehouse_id)`；`IDX(country_code,status)`。

### `supplier_products`
`supplier_id`、`external_product_id`、`external_variant_id?`、`title`、`brand?`、`gtin?`、`mpn?`、`manufacturer?`、`supplier_product_url`（采购来源，可含授权引用但不得公开）、`image_urls JSONB`、`raw_attributes JSONB`、`normalized_attributes JSONB`、`rights_status`、`status`、`last_synced_at?`、`content_hash?`。  
索引：`UQ(supplier_id,external_product_id,external_variant_id)`（空变体用表达式）；`IDX(gtin)`；`IDX(mpn,manufacturer)`；`GIN(normalized_attributes)`；`TRGM(title)`；`IDX(status,last_synced_at)`。

### `supplier_product_map`
`supplier_product_id`、`sku_id`、`match_id?`、`mapping_status`（candidate/verified/rejected/expired）、`verified_by?`、`verified_at?`、`external_sku?`、`notes?`、`created_at/updated_at`。  
索引：`UQ(supplier_product_id,sku_id)`；`IDX(sku_id,mapping_status)`；`IDX(match_id)`。

### `supplier_offers`
`supplier_product_id`、`warehouse_id?`、`external_offer_id?`、`currency`、`unit_cost NUMERIC(18,4)?`、`moq INT`、`pack_size INT`、`handling_days_min/max?`、`shipping_cost_estimate?`、`purchase_tax_estimate?`、`other_fees JSONB`、`total_cost_estimate?`、`cost_completeness`（complete/incomplete/unknown）、`offer_status`、`valid_from`、`valid_until?`、`observed_at`、`raw_snapshot_key?`、`source`（api/manual/csv）。  
索引：`IDX(supplier_product_id,observed_at DESC)`；`IDX(warehouse_id,valid_until)`；`IDX(offer_status,valid_until)`；`IDX(currency)`。

### `supplier_inventory`
`supplier_product_id`、`warehouse_id?`、`quantity_available INT?`、`inventory_status`（in_stock/low/out_of_stock/unknown/discontinued）、`observed_at`、`stale_after?`、`raw_snapshot_key?`、`source`。  
索引：`IDX(supplier_product_id,warehouse_id,observed_at DESC)`；`IDX(inventory_status,observed_at)`。API 失败只能写 `unknown` 的新观测，不能覆盖成 `out_of_stock`。

### `supplier_performance`
`supplier_id`、`period_start DATE`、`period_end DATE`、`orders_count`、`confirmed_count`、`on_time_shipment_rate?`、`cancel_rate?`、`defect_rate?`、`avg_handling_days?`、`avg_shipping_days?`、`return_rate?`、`source`、`notes`。  
索引：`UQ(supplier_id,period_start)`。

### `product_embeddings`
`entity_type`（product/supplier_product）、`entity_id UUID`、`embedding vector`、`dimensions INT`、`model_provider`、`model_name`、`model_version`、`content_hash`、`created_at`。  
索引：`UQ(entity_type,entity_id,model_name,model_version)`；`IDX(model_name,model_version,dimensions)`；固定模型维度并完成数据量验证后再建 HNSW/IVFFlat 索引。

### `product_matches`
`sku_id`、`supplier_product_id`、`method`（identifier/rule/ai/manual）、`image_score?`、`title_score?`、`spec_score?`、`identifier_score?`、`brand_model_score?`、`total_score?`、`evidence JSONB`、`conflicts JSONB`、`missing_critical_attributes JSONB`、`status`（candidate/pending_review/verified/rejected/similar_only/expired）、`algorithm_version`、`model_version?`、`reviewed_by?`、`reviewed_at?`、`expires_at?`。  
索引：`IDX(sku_id,status,total_score DESC)`；`IDX(supplier_product_id,status)`；`IDX(status,reviewed_at)`；`GIN(conflicts)`。

### `match_reviews`（追加型）
`match_id`、`reviewer_id`、`decision`、`reason_code?`、`note?`、`before_status`、`after_status`、`evidence JSONB`、`created_at`。  
索引：`IDX(match_id,created_at)`；`IDX(reviewer_id,created_at)`。

### `sourcing_rules`
`scope_type`（global/category/supplier/sku/order）、`scope_id UUID?`、`name`、`priority INT`、`config JSONB`、`version_no INT`、`enabled`、`effective_from`、`effective_until?`、`approved_by?`、`created_by`。  
索引：`IDX(scope_type,scope_id,priority)`；`IDX(enabled,effective_from)`；`UQ(scope_type,scope_id,version_no)`（空 scope 用表达式）。

### `sourcing_tasks`
`order_id?`、`order_item_id?`、`sku_id?`、`trigger_type`（paid/no_stock/out_of_stock/price_increase/low_margin/expired_quote/manual/scheduled）、`status`（queued/running/paused/succeeded/partial/failed/canceled）、`idempotency_key`、`input_hash`、`rule_version`、`priority`、`attempt`、`cursor?`、`candidate_count`、`error_code?`、`budget_amount?`、`started_at?`、`finished_at?`、`expires_at?`。  
索引：`UQ(idempotency_key)`；`IDX(status,priority,created_at)`；`IDX(order_id)`；`IDX(sku_id,created_at DESC)`。

### `sourcing_results`
`sourcing_task_id`、`sku_id`、`order_item_id?`、`supplier_id`、`supplier_offer_id?`、`product_match_id?`、`shipping_quote_id?`、`quantity INT`、`unit_cost`、`product_cost`、`shipping_cost`、`purchase_tax`、`handling_fee`、`other_fees`、`discount`、`total_cost`、`currency`、`exchange_rate?`、`estimated_delivery_min/max`、`eta_days?`、`margin_amount?`、`margin_rate?`、`eligibility_status`（eligible/excluded/unknown）、`exclusion_reasons JSONB`、`rank?`、`recommended BOOL`、`quote_snapshot JSONB`、`calculation_version`、`observed_at`、`expires_at?`。  
索引：`IDX(sourcing_task_id,rank)`；`IDX(sku_id,supplier_id,observed_at DESC)`；`IDX(eligibility_status,recommended)`；`IDX(supplier_offer_id)`。

### `price_history`
`supplier_offer_id`、`supplier_product_id`、`sku_id?`、`unit_cost`、`currency`、`observed_at`、`valid_until?`、`source`、`change_ratio?`。  
索引：`IDX(supplier_offer_id,observed_at DESC)`；`IDX(sku_id,observed_at DESC)`；按月分区候选。

### `inventory_history`
`supplier_product_id`、`warehouse_id?`、`quantity_available?`、`status`、`observed_at`、`source`。  
索引：`IDX(supplier_product_id,observed_at DESC)`；`IDX(status,observed_at)`。

### `shipping_quotes`
`supplier_id`、`warehouse_id?`、`destination_country`、`destination_postal_code?`、`destination_state?`、`items_hash`、`quantity_total`、`weight_kg?`、`service_level?`、`cost?`、`currency?`、`eta_min_days/max_days?`、`tax?`、`completeness`、`status`、`valid_until?`、`observed_at`、`request_hash`、`raw_snapshot_key?`、`error_code?`。  
索引：`UQ(request_hash,observed_at)`；`IDX(supplier_id,observed_at DESC)`；`IDX(valid_until,completeness)`。

### `purchase_decisions`
`order_id`、`order_item_id?`、`sourcing_result_id?`、`decision`（recommend/approve/reject/manual_switch/save_backup/consolidate）、`selected_total_cost?`、`currency?`、`reason_code`、`reason_note?`、`rule_snapshot JSONB`、`decided_by?`、`decided_at`。  
索引：`IDX(order_id,decided_at)`；`IDX(sourcing_result_id)`；`IDX(decided_by)`。

### `purchase_exceptions`
`procurement_order_id?`、`procurement_attempt_id?`、`order_id?`、`supplier_id`、`code`（out_of_stock/price_increase/spec_mismatch/address_unreachable/timeout/unknown/canceled/wrong_item等）、`severity`、`status`（open/in_review/resolved/ignored）、`details JSONB`、`resolution?`、`assigned_to?`、`occurred_at`、`resolved_at?`。  
索引：`IDX(status,severity,occurred_at)`；`IDX(order_id)`；`IDX(supplier_id,code)`。

### `supplier_monitor_states`
`supplier_id`、`sku_id?`、`scope_type`、`next_run_at`、`last_run_at?`、`last_success_at?`、`last_status`、`consecutive_failures INT`、`budget_period?`、`etag/cursor?`。  
索引：`UQ(supplier_id,sku_id,scope_type)`；`IDX(next_run_at,last_status)`。

## 8. 订单、支付、采购、物流与财务 ER

```mermaid
erDiagram
  CUSTOMERS ||--o{ CUSTOMER_ADDRESSES : has
  CUSTOMERS ||--o{ CARTS : owns
  CARTS ||--o{ CART_ITEMS : contains
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDER_ITEMS ||--|| ORDER_ITEM_SNAPSHOTS : preserves
  ORDERS ||--o{ PAYMENT_INTENTS : initiates
  PAYMENT_INTENTS ||--o{ PAYMENTS : captures
  PAYMENTS ||--o{ REFUNDS : refunds
  ORDERS ||--o{ PROCUREMENT_ORDERS : fulfills
  PROCUREMENT_ORDERS ||--o{ PROCUREMENT_ITEMS : contains
  PROCUREMENT_ORDERS ||--o{ PROCUREMENT_ATTEMPTS : audits
  PROCUREMENT_ORDERS ||--o{ SHIPMENTS : ships
  SHIPMENTS ||--o{ SHIPMENT_ITEMS : contains
  SHIPMENTS ||--o{ TRACKING_EVENTS : tracks
  ORDERS ||--o{ RETURN_REQUESTS : returns
  RETURN_REQUESTS ||--o{ RETURN_ITEMS : includes
  ORDERS ||--o{ FINANCIAL_TRANSACTIONS : posts
  ORDERS ||--o{ PROFIT_SNAPSHOTS : calculates
```

### `customers`
`email_citext CITEXT`、`email_normalized`、`password_hash?`（访客可空）、`email_verified_at?`、`status`、`locale`、`marketing_consent_at?`、`last_login_at?`、`failed_login_count INT`、`locked_until?`、`external_subject?`。  
索引：`UQ(email_normalized)`；`IDX(status)`；`IDX(external_subject)`。

### `customer_addresses`
`customer_id`、`label?`、`recipient_ciphertext`、`address_ciphertext`、`key_version`、`country_code`、`state_code?`、`postal_code?`、`is_default`、`validated_at?`。  
索引：`IDX(customer_id,is_default)`；`IDX(country_code,postal_code)`；不支持按完整明文地址检索。

### `carts`
`customer_id?`、`session_key_hash?`、`status`（active/converted/expired/abandoned）、`currency`、`expires_at`、`converted_order_id?`、`last_activity_at`。  
索引：`IDX(customer_id,status)`；`IDX(session_key_hash,status)`；`IDX(expires_at,status)`。

### `cart_items`
`cart_id`、`sku_id`、`quantity INT`、`added_at`、`updated_at`。  
索引：`UQ(cart_id,sku_id)`；`IDX(sku_id)`；`CHECK(quantity>0)`。

### `orders`
`order_number`、`customer_id?`、`guest_email_ciphertext?`、`guest_email_normalized?`、`status`（pending_payment/paid/sourcing_pending/sourcing/sourcing_review/procurement_pending/procuring/procurement_exception/partially_shipped/shipped/delivered/canceling/canceled/refunding/partially_refunded/refunded/closed）、`payment_status`、`sourcing_status`、`procurement_status`、`fulfillment_status`、`refund_status`、`currency`、`subtotal`、`discount_total`、`shipping_total`、`tax_total`、`grand_total`、`net_sales`、`customer_shipping_promise_min/max`、`shipping_country/state/postal`、`shipping_address_snapshot`、`billing_address_snapshot?`、`attribution_json JSONB`、`idempotency_key`、`checkout_token_hash?`、`paid_at?`、`canceled_at?`、`closed_at?`、`risk_flags JSONB`、`version`。  
索引：`UQ(order_number)`；`UQ(idempotency_key)`；`IDX(customer_id,created_at DESC)`；`IDX(status,created_at)`；`IDX(payment_status,paid_at)`；`IDX(guest_email_normalized)`；`IDX(created_at)`；`GIN(attribution_json)`。

### `order_items`
`order_id`、`product_id`、`variant_id`、`sku_id`、`quantity`、`unit_price`、`line_subtotal`、`discount_amount`、`tax_amount`、`shipping_allocated`、`unit_cost_estimated?`、`line_total`、`fulfilled_quantity INT DEFAULT 0`、`refunded_quantity INT DEFAULT 0`、`returned_quantity INT DEFAULT 0`、`status`、`shipping_promise_min/max?`。  
索引：`UQ(order_id,sku_id)`（若允许同 SKU 分行则改用 `line_key` 唯一）；`IDX(sku_id)`；`IDX(order_id,status)`。

### `order_item_snapshots`
`order_item_id`、`product_title`、`variant_title?`、`sku_code`、`brand_name?`、`image_url?`、`content_version_id?`、`facts_snapshot JSONB`、`attributes_snapshot JSONB`、`price_snapshot JSONB`、`shipping_promise_snapshot JSONB`、`tax_snapshot JSONB`、`created_at`（追加型）。  
索引：`UQ(order_item_id)`；`IDX(content_version_id)`。

### `order_status_history`（追加型）
`order_id`、`from_status?`、`to_status`、`actor_type`（system/admin/customer/provider）、`actor_id?`、`reason_code?`、`note?`、`request_id?`、`created_at`。  
索引：`IDX(order_id,created_at)`；`IDX(to_status,created_at)`。

### `payment_intents`
`order_id`、`provider`、`provider_intent_id?`、`amount`、`currency`、`status`（created/processing/requires_action/succeeded/failed/canceled/expired/unknown）、`idempotency_key`、`client_action?`（仅必要的非敏感前端动作数据）、`payment_method_type?`、`crypto_network?`、`crypto_quote_json?`、`expires_at?`、`last_checked_at?`、`created_at/updated_at`。  
索引：`UQ(provider,provider_intent_id)`（非空）；`UQ(idempotency_key)`；`IDX(order_id,status)`；`IDX(status,expires_at)`。

### `payments`
`payment_intent_id`、`order_id`、`provider`、`provider_payment_id?`、`amount`、`currency`、`status`（pending/succeeded/failed/unknown/refunded/partially_refunded）、`fee_amount?`、`net_amount?`、`captured_amount`、`refunded_amount`、`paid_at?`、`provider_created_at?`、`method_detail JSONB`（不得含银行卡敏感数据）、`reconciliation_status`。  
索引：`UQ(provider,provider_payment_id)`（非空）；`IDX(order_id,status)`；`IDX(status,paid_at)`；`IDX(reconciliation_status)`。

### `payment_events`（追加型）
`provider`、`event_id`、`event_type`、`signature_valid BOOL`、`payload_ciphertext?`、`payload_hash CHAR(64)`、`processing_status`（received/processed/ignored/failed）、`received_at`、`processed_at?`、`error_code?`、`attempts INT`。  
索引：`UQ(provider,event_id)`；`IDX(processing_status,received_at)`；`IDX(event_type,received_at)`。

### `refunds`
`order_id`、`payment_id`、`provider_refund_id?`、`amount`、`currency`、`reason`、`status`（requested/processing/succeeded/failed/unknown/canceled）、`idempotency_key`、`requested_by?`、`provider_event_id?`、`processed_at?`、`notes?`。  
索引：`UQ(idempotency_key)`；`UQ(provider,provider_refund_id)`（需带 provider 字段或通过 payment 关联，实施时明确）；`IDX(order_id,status)`。

### `procurement_orders`
`order_id`、`supplier_id`、`warehouse_id?`、`purchase_decision_id?`、`status`（draft/pending_approval/approved/submitting/submitted/confirmed/partially_confirmed/needs_review/unknown/failed/canceled/closed）、`idempotency_key`、`supplier_order_id?`、`subtotal`、`shipping_cost`、`tax`、`fees`、`discount`、`total_cost`、`currency`、`exchange_rate?`、`shipping_address_snapshot`、`billing_reference?`、`customer_promise_min/max`、`requires_manual_review BOOL`、`auto_purchase_enabled_snapshot BOOL`、`approved_by?`、`approved_at?`、`submitted_at?`、`confirmed_at?`、`unknown_since?`、`last_reconciled_at?`、`canceled_at?`、`notes?`。  
索引：`UQ(idempotency_key)`；`UQ(supplier_id,supplier_order_id)`（非空）；`IDX(order_id,status)`；`IDX(status,unknown_since)`；`IDX(requires_manual_review,created_at)`。

### `procurement_items`
`procurement_order_id`、`order_item_id`、`sku_id`、`supplier_product_id`、`supplier_line_id?`、`quantity`、`unit_cost`、`shipping_allocated`、`tax_allocated`、`fees_allocated`、`total_cost`、`status`、`confirmed_quantity?`、`canceled_quantity?`、`notes?`。  
索引：`IDX(procurement_order_id)`；`IDX(order_item_id)`；`IDX(sku_id)`；`UQ(procurement_order_id,order_item_id,supplier_product_id)`。

### `procurement_attempts`（追加型）
`procurement_order_id`、`attempt_no`、`action`（approve/submit/reconcile/cancel等）、`idempotency_key`、`request_hash`、`request_summary?`、`response_status?`、`provider_request_id?`、`outcome`（success/failure/unknown/timeout/validation_error）、`error_code?`、`started_at`、`finished_at?`、`actor_type`、`actor_id?`。  
索引：`UQ(procurement_order_id,attempt_no,action)`；`UQ(idempotency_key)`；`IDX(outcome,started_at)`。

### `procurement_status_history`（追加型）
`procurement_order_id`、`from_status?`、`to_status`、`reason_code?`、`note?`、`actor_type`、`actor_id?`、`created_at`。  
索引：`IDX(procurement_order_id,created_at)`。

### `shipments`
`order_id`、`procurement_order_id?`、`carrier`、`service_level?`、`tracking_number?`、`status`（pending/label_created/in_transit/out_for_delivery/delivered/exception/lost/returned）、`shipping_cost?`、`currency?`、`label_storage_key?`、`estimated_delivery_min/max?`、`shipped_at?`、`delivered_at?`、`last_synced_at?`、`source`（manual/api/mock）。  
索引：`UQ(carrier,tracking_number)`（非空）；`IDX(order_id,status)`；`IDX(procurement_order_id)`；`IDX(status,last_synced_at)`。

### `shipment_items`
`shipment_id`、`order_item_id`、`procurement_item_id?`、`quantity`。  
索引：`UQ(shipment_id,order_item_id)`；`IDX(order_item_id)`。

### `tracking_events`（追加型）
`shipment_id`、`carrier_event_id?`、`event_code`、`status`、`description?`、`event_time`、`received_at`、`raw_hash?`、`raw_payload_key?`。  
索引：`UQ(shipment_id,carrier_event_id)`（非空）；`IDX(shipment_id,event_time)`；`IDX(status,event_time)`。

### `return_requests`
`order_id`、`customer_id?`、`type`（return/refund/replacement/cancel）、`status`（requested/review/approved/rejected/label_issued/in_transit/received/processing/completed/closed）、`reason_code`、`reason_detail?`、`requested_amount?`、`currency?`、`rma_number?`、`return_label_key?`、`approved_by?`、`approved_at?`、`completed_at?`。  
索引：`UQ(rma_number)`（非空）；`IDX(order_id,status)`；`IDX(status,created_at)`。

### `return_items`
`return_request_id`、`order_item_id`、`quantity`、`condition?`、`resolution`（refund/replacement/restock/dispose）、`refund_amount?`。  
索引：`IDX(return_request_id)`；`IDX(order_item_id)`。

### `supplier_refunds`
`procurement_order_id`、`supplier_id`、`supplier_refund_id?`、`amount`、`currency`、`status`（expected/requested/processing/reconciled/rejected/unknown）、`reason`、`expected_at?`、`reconciled_at?`、`idempotency_key`。  
索引：`UQ(idempotency_key)`；`UQ(supplier_id,supplier_refund_id)`（非空）；`IDX(procurement_order_id,status)`。

### `order_costs`
`order_id`、`order_item_id?`、`cost_type`（procurement/shipping/payment/return/ads/other）、`source_type`（estimated/actual/supplier_invoice/refund/ad_platform）、`source_id?`、`amount`、`currency`、`exchange_rate?`、`incurred_at`、`is_adjustment BOOL`、`note?`。  
索引：`IDX(order_id,cost_type,incurred_at)`；`IDX(source_type,source_id)`；`IDX(incurred_at)`。

### `financial_transactions`（追加型账本）
`order_id?`、`procurement_order_id?`、`refund_id?`、`type`（sale/payment_fee/procurement/shipping/tax/refund/supplier_refund/adjustment）、`direction`（debit/credit）、`amount`、`currency`、`exchange_rate?`、`status`（pending/posted/reconciled/void）、`provider_reference?`、`idempotency_key`、`occurred_at`、`posted_at?`、`metadata JSONB`。  
索引：`UQ(idempotency_key)`；`IDX(order_id,occurred_at)`；`IDX(type,status,occurred_at)`；`IDX(provider_reference)`。

### `profit_snapshots`
`order_id`、`version_no`、`currency`、`net_sales`、`net_customer_shipping`、`procurement_cost`、`fulfillment_cost`、`payment_fee`、`net_return_loss`、`ad_attribution_cost`、`other_order_cost`、`contribution_profit`、`contribution_margin`、`estimated_vs_actual`、`input_hash`、`calculation_version`、`calculated_at`。  
索引：`UQ(order_id,version_no,calculation_version)`；`IDX(calculated_at)`；`IDX(estimated_vs_actual)`。

### `operating_expenses`
`period_start DATE`、`period_end DATE`、`category`（hosting/ai/software/staff/legal/other）、`amount`、`currency`、`vendor?`、`allocation_json JSONB`、`source_reference?`、`created_at`。  
索引：`IDX(period_start,period_end,category)`。

### `currency_rates`
`base_currency`、`quote_currency`、`rate`、`observed_at`、`source`。  
索引：`UQ(base_currency,quote_currency,observed_at)`。

## 9. 渠道、系统、任务与权限表

### `feed_channels`
`code`（google_merchant/openai_product_feed/bing/local_json等）、`name`、`channel_type`、`authorization_status`（not_connected/blocked/authorized/verified）、`merchant_id?`、`config_json`（不含秘密）、`spec_version?`、`enabled`、`last_verified_at?`。  
索引：`UQ(code)`；`IDX(enabled,authorization_status)`。

### `feed_jobs`
`channel_id`、`job_run_id?`、`job_type`（full/incremental/delete/price_stock）、`status`、`cursor?`、`total_count`、`success_count`、`error_count`、`started_at?`、`finished_at?`、`output_storage_key?`、`spec_version?`。  
索引：`IDX(channel_id,started_at DESC)`；`IDX(status)`。

### `feed_items`
`channel_id`、`product_id`、`content_version_id?`、`sku_id?`、`external_item_id?`、`content_hash`、`price_stock_hash?`、`status`（pending/generated/submitted/accepted/rejected/stale/deleted）、`last_generated_at?`、`last_submitted_at?`、`last_accepted_at?`、`last_error_code?`。  
索引：`UQ(channel_id,product_id,sku_id)`；`IDX(status,last_generated_at)`；`IDX(external_item_id)`。

### `feed_errors`（追加型）
`feed_job_id`、`feed_item_id?`、`product_id?`、`external_error_code?`、`field_path?`、`message`、`raw_response_key?`、`retryable BOOL`、`occurred_at`。  
索引：`IDX(feed_job_id,occurred_at)`；`IDX(product_id,occurred_at)`；`IDX(retryable)`。

### `channel_product_status`
`channel_id`、`product_id`、`external_status?`、`eligibility_status`、`issues_json JSONB`、`last_fetched_at?`、`raw_snapshot_key?`。  
索引：`UQ(channel_id,product_id)`；`IDX(eligibility_status)`。

### `users`
`email`、`normalized_email`、`password_hash`、`display_name`、`locale`、`status`、`totp_secret_ciphertext?`、`totp_enabled_at?`、`last_login_at?`、`failed_login_count`、`locked_until?`、`must_change_password BOOL`。  
索引：`UQ(normalized_email)`；`IDX(status)`。

### `roles`
`code`、`name`、`description?`、`is_system BOOL`。  
索引：`UQ(code)`。

### `permissions`
`code`（如 `product:publish`、`procurement:approve`、`secret:read`）、`description`、`module`。  
索引：`UQ(code)`；`IDX(module)`。

### `user_roles`
`user_id`、`role_id`、`scope_json?`（预留类目/供应商范围）、`granted_by?`、`granted_at`。  
索引：`UQ(user_id,role_id)`；`IDX(role_id)`。

### `role_permissions`
`role_id`、`permission_id`。  
索引：`UQ(role_id,permission_id)`；`IDX(permission_id)`。

### `auth_sessions`
`user_id`、`session_hash`、`csrf_secret_hash?`、`created_at`、`expires_at`、`last_seen_at`、`revoked_at?`、`ip_hash?`、`user_agent?`。  
索引：`UQ(session_hash)`；`IDX(user_id,expires_at)`；`IDX(expires_at)`。

### `system_settings`
`key`、`value_json`、`value_type`、`is_secret_ref`、`description?`、`updated_by?`、`version`。  
索引：`UQ(key)`。秘密值只存密钥管理引用或密文，不存明文。

### `ai_model_configs`
`provider`、`model_name`、`display_name`、`task_types TEXT[]`、`api_credential_ref?`、`base_url?`、`enabled`、`input_price_per_million?`、`output_price_per_million?`、`embedding_price_per_million?`、`currency`、`pricing_verified_at?`、`max_tokens`、`temperature?`、`daily_budget_amount?`、`rate_limits JSONB`、`fallback_config JSONB`。  
索引：`UQ(provider,model_name)`；`IDX(enabled)`。

### `ai_usage_logs`（追加型，BIGINT IDENTITY）
`request_id`、`provider`、`model_name`、`task_type`、`product_id?`、`content_generation_job_id?`、`prompt_version_id?`、`input_tokens`、`output_tokens`、`cached_tokens?`、`cost_amount?`、`currency?`、`latency_ms`、`status`、`error_code?`、`budget_period`、`created_at`。  
索引：`IDX(created_at)`；`IDX(provider,model_name,created_at)`；`IDX(task_type,created_at)`；`IDX(product_id,created_at)`；`IDX(request_id)`；按月分区候选。

### `job_runs`
`job_type`、`status`（queued/running/paused/canceling/canceled/succeeded/partial/failed）、`idempotency_key?`、`cursor?`、`total_items`、`processed_items`、`success_items`、`failed_items`、`checkpoint_json JSONB`、`params_json`（不得含秘密）、`requested_by?`、`attempt`、`max_attempts`、`last_error?`、`scheduled_at?`、`started_at?`、`finished_at?`、`heartbeat_at?`。  
索引：`UQ(idempotency_key)`（非空）；`IDX(status,scheduled_at)`；`IDX(job_type,created_at DESC)`。

### `job_items`
`job_run_id`、`item_key`、`entity_type?`、`entity_id?`、`status`（pending/running/succeeded/failed/skipped/dead_letter）、`attempts`、`input_hash?`、`result_json?`、`error_code?`、`error_public?`、`checkpoint_json?`、`locked_until?`、`last_heartbeat_at?`、`processed_at?`。  
索引：`UQ(job_run_id,item_key)`；`IDX(status,locked_until)`；`IDX(entity_type,entity_id)`。

### `webhook_events`
`provider`、`event_id`、`event_type`、`signature_valid BOOL`、`payload_hash`、`status`、`received_at`、`processed_at?`、`error_code?`。  
索引：`UQ(provider,event_id)`；`IDX(status,received_at)`。支付 Webhook 与供应商 Webhook 可统一落此表；若支付要求更严格原始载荷，则使用 `payment_events`。

### `inbox_events`（追加型）
`consumer_name`、`event_id UUID/BIGINT`、`event_type`、`aggregate_id`、`processed_at`、`created_at`。  
索引：`UQ(consumer_name,event_id)`；`IDX(processed_at)`。

### `outbox_events`（追加型）
`event_id UUID`、`event_type`、`aggregate_type`、`aggregate_id`、`payload_json`、`headers_json?`、`occurred_at`、`available_at`、`published_at?`、`attempts`、`last_error?`。  
索引：`UQ(event_id)`；`IDX(published_at,available_at)`；`IDX(aggregate_type,aggregate_id,occurred_at)`。

### `audit_logs`（追加型，BIGINT IDENTITY）
`actor_type`、`actor_id?`、`action`、`entity_type`、`entity_id?`、`before_json?`（脱敏）、`after_json?`（脱敏）、`reason?`、`request_id?`、`ip_hash?`、`user_agent?`、`created_at`。  
索引：`IDX(actor_id,created_at)`；`IDX(entity_type,entity_id,created_at)`；`IDX(action,created_at)`；按月分区候选。

### `support_tickets`
`order_id?`、`customer_id?`、`contact_email?`、`subject`、`status`（open/pending/customer_waiting/resolved/closed）、`priority`、`assigned_to?`、`source`（contact_form/email/admin）、`last_message_at?`。  
索引：`IDX(status,last_message_at)`；`IDX(order_id)`；`IDX(customer_id)`。

### `support_messages`（追加型）
`ticket_id`、`author_type`（customer/admin/system）、`author_id?`、`body`、`attachments_json?`、`created_at`。  
索引：`IDX(ticket_id,created_at)`。

## 10. 关键完整性约束清单

1. `skus.sku_code` 全局唯一；变体与 SKU 一对一。
2. 有效支付事件 `(provider,event_id)` 唯一；Webhook 重复投递返回成功但不重复入账。
3. 采购 `idempotency_key`、采购尝试键、支付退款键均唯一。
4. 每个商品最多一个 `published` 内容版本；发布切换在事务内完成。
5. 每个实验 `(experiment_id,product_id)` 唯一，防止同一商品跨组污染。
6. 订单金额、采购成本、退款和利润均为 Decimal；数据库检查非负金额与合理数量，调整项除外。
7. 订单明细快照不可因商品改价、内容改版或供应商报价变化而更新。
8. 财务事件通过 `idempotency_key` 去重；退款与供应商退款分别核算，避免重复冲减。
9. 外部报价/库存观测只追加，不覆盖历史；当前状态由最新有效观测派生。
10. 删除权限不得绕过审计；权限变更、密钥读取、采购审批和退款必须记录操作者与原因。

## 11. 迁移与 Partition 计划

- Phase 1：users/roles/permissions、system_settings、job/outbox/inbox、audit。
- Phase 2：catalog、research、product facts 基础表、customers/carts 的访客结构。
- Phase 3：content/prompt/validation/quality、guides/comparisons。
- Phase 4：suppliers、offers、matching、sourcing、price/inventory history。
- Phase 5：orders、payment、order snapshots、status history。
- Phase 6：procurement、shipments、returns、finance。
- Phase 7：experiments、indexing、AI visibility、feed、analytics。
- Phase 8：按真实量级对日志/历史表做分区或索引优化；所有分区迁移先在 50k SKU 数据集验证。

### 补充：`idempotency_records`

通用写接口幂等记录：`scope`、`idempotency_key`、`actor_id?`、`request_hash`、`resource_type?`、`resource_id?`、`response_status?`、`response_body_json?`（不得含秘密/敏感地址）、`state`（locked/completed/failed）、`locked_until?`、`expires_at`、`created_at`。  
索引：`UQ(scope,idempotency_key)`；`IDX(expires_at)`；`IDX(resource_type,resource_id)`。业务唯一约束仍然保留，不能仅依赖此表。
