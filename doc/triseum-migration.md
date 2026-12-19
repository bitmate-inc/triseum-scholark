# Triseum to Scholark migration assessment

The legacy findings are from a read-only review of the DBCode MySQL copy on 2026-12-18. The event sample covers the 500 highest event IDs. Scoring procedures were inspected without being executed. Scholark staging data was imported separately for the demo.

## Staging demo and known differences

The catalog import mapped 5 games and 13 versions, 1,099 institutions, 2,562 courses, and 2,834 sections. It imported 134 resource links and one EULA revision as drafts. The existing Mecenas 2.0 version and its three linked Scholark licenses were preserved.

| Area | Legacy behavior | Scholark demo behavior |
|---|---|---|
| Classroom game assignments | The contract links a classroom to SKUs. A SKU can unlock one or more products. | The importer creates one draft listing per classroom and game version. It created 2,417 drafts from 3,802 candidates. |
| Student prices | The storefront sells the selected SKU. A classroom can offer both a standalone game license and a pre-purchase package for the same product. | A listing has one student price. Use the contract unit price when present. Otherwise use the unique price among linked standalone, single-product SKUs, excluding `PRE` SKUs. Bundle choices are omitted. |
| Institutional prices | The institution can pay through a contract shared across games or classrooms. Student checkout was free for institution-paid purchases. | Preserve the contract payer and unit rate when present. Set a package price and quantity when the contract covers one classroom and one product. Shared package allocation stays for review. |
| Dates and license terms | Classrooms can have open bounds, and classroom dates can differ from contract dates. | Use the classroom start and end, with classroom creation and expiry as fallbacks. Each imported listing has a fixed license end at the classroom end. |
| Builds and documents | The product metadata combines download links, browser launch URLs and supporting documents. All products point to a shared EULA. | Store browser runtimes, audience-scoped resources and EULA revisions separately. The eight download-only versions remain in the catalog without a browser runtime. Legacy acceptance history stays in the source. |
| Launch and progress | The original browser builds call the Triseum portal for authentication, saves and events. | Launch directly at the existing HTTP or HTTPS Play URL after Scholark’s license and EULA checks. The compatibility adapter is deferred. A direct launch continues to use the game’s configured services. Live launch, save and telemetry parity remain unverified. |

For 745 Variant Limits v1.3 listings, the legacy contract links both the $30 `VAR110030` standalone license and the $100 `PRE100010` package. The demo uses the standalone offer. The copy contains 933 Stripe transactions for the standalone SKU and 121 for the package. The legacy API prices the SKU selected in the cart and then issues keys for the SKU’s products. [Legacy offer selection and purchase](../apps-triseum/triseum-api-source/store/store_v2.js#L262)

The standalone SKU rule filled prices on 747 staging drafts. The 341 remaining drafts with incomplete pricing include 22 student listings with bundle-only prices and 319 institutional listings with incomplete package terms.

For the staging demo, we published the four additional browser versions and the 2,076 listings with complete pricing. Mecenas 2.0 was already published, bringing the browser total to five. Publication records the actual staging publish time. The 2,068 expired classroom listings remain closed, and all 2,076 retain their original license cutoff. The eight download-only versions remain unpublished. Priced listings for those versions can be marked published in the staging admin but remain unavailable to acquire. Four published listings had open classroom windows and a published browser build at verification time. The 341 incomplete listings remain drafts.

The importer held 1,385 listing candidates. Of those, 895 have classroom end dates on or before the available start, 468 lack a complete window, 18 lack a recognized payer, and four reference unmapped sections. Pricing and availability on imported drafts should be reviewed before any real checkout or publication. Users, memberships, new licenses, gameplay, grades, and payment history remain outside the demo.

## Future learner migration pilot

Start with one Mecenas v2 class with a complete scoring grid, a known instructor and confirmed access dates. Import into an isolated Scholark staging database with outbound email, LMS updates, billing and publishing disabled. Compare one complete and one partial attempt against a legacy report for that same class and cutoff. Repeat with Variant and Lumière before generalizing.

### Source relationships

Arrows point from child to parent. Dashed links are logical joins without a declared foreign key in the inspected metadata.

```mermaid
flowchart LR
  savegames --> users_products
  users_products --> users_classrooms
  users_products --> products
  users_classrooms --> login
  users_classrooms --> roles
  users_classrooms --> classroom
  classroom -. contract_id .-> contracts
  contracts --> institution
  contracts_to_skus --> contracts
  contracts_to_skus --> skus
  skus_to_products --> skus
  skus_to_products -. products_product_id .-> products
  event --> game
  game -. player_id .-> login
  game -. class_id .-> classroom
  game -. product_id .-> products
  recordedturn --> recordedgame
  recordedgame -. userId .-> login
  recordedgame -. classId .-> classroom
  classroom_game_scoring -. classID .-> classroom
  classroom_game_scoring -. productID .-> products
```

## Mapping and reconciliation

| Source | Evidence in copy | Scholark action |
|---|---|---|
| userdb.login | 14,609 rows, 14,609 distinct lowercased trimmed emails including one blank, 14 disabled, 13,966 verified | Match by legacy ID first. Check existing User email collisions separately. Hold blank and conflicting identities, preserve disabled status and require account claim before linking AccountIdentity. Omit passwords, sessions and grants. |
| mis.institution, contracts, userdb.classroom | 2,871 classes, 2,835 contract matches, 2,834 institution matches spanning 969 institution names | Map to Institution and Section. Review 37 unresolved classes. Group courses only within institutions using verified course identity. Generate stable unique section codes and slugs. Keep original term and dates in staging. |
| userdb.users_classrooms → roles | 13,348 student and 4,238 instructor memberships across 14,457 users. All 17,586 resolve to login and class, with unique user/class/role triples. | Link Instructor and InstructorUser to sections. Preserve memberships without products in staging. One instructor has grader=1. Review privileges separately. |
| userdb.products | 13 product IDs including demos, older versions and alpha | Explicitly map product UUID to Game and GameVersion. Several share a short name. Check builds, language and runtime compatibility before publishing. |
| mis.contracts_to_skus → skus_to_products | 21,062 of 21,125 product access rows match a class contract product | Build distinct SectionGameListing candidates by class and mapped version. Reconcile 63 exceptions and duplicate SKU paths. Verify payer, pricing units, license duration and course type before enabling real checkout. |
| userdb.users_products | 15,061 student and 6,064 instructor rows. Each role has unique user/class/product triples. | Join user_class_id to users_classrooms.id. Stage each row by its own ID. Resolve instructor preview versus paid access and overlapping roles before issuing GameLicense. Avoid double counting older classroom_product_*_records. |
| userdb.gamekeys, log.transactions and transaction_items | 107,586 keys, 15,278 with login IDs. 14,865 USD transaction records. | Reconcile historical purchases privately through transactionID and item gamekey. Keep refunds and payments separate from access. Avoid creating Stripe charges or redemption events. Reissue only confirmed outstanding codes. |
| userdb.savegames | 2,765 valid JSON rows for 2,763 user_product_id values. Sample keys include data, codex and modified. | GameState is unique per license. Resolve competing saves by validated revision and game compatibility. The legacy savedata API also uses S3. Check object availability before promising resume support. |

### Access exceptions

The [classroom lookup](../apps-triseum/triseum-api-source/classroom/classroom_v3.js#L62) treats null bounds as open. At inspection time 13 classes with a future end date passed this check, covering 1,302 product rows including 1,271 student rows. Of those 1,302 rows, 1,282 linked to contracts with past end dates. A further 1,396 open-ended classes passed the lookup, including 937 with inactive contracts. Neither a classroom date nor contract status alone establishes entitlement. Reconcile actual launch rights before enabling imported licenses. Preserve historical access separately.

| Product in the 13 dated classes | Student rows |
|---|---:|
| Variant Limits v1.3 | 873 |
| Mecenas v2 | 211 |
| Lumière v2 | 78 |
| Hemut v1 | 70 |
| Variant Limits v1 | 39 |

## Scores and progress

The usage schema contains executable scoring logic. These procedures produce points and completion. Final academic grades or LMS submissions cannot be inferred solely from their output.

* **GetMecenasScores** joins recordedgames-Mecenas.recordedgame to recordedturn, applies the turn update cutoff, groups distinct learner/level/turn combinations across retries and sums classroom weights. A successful level 4 game determines completion. The default grid has 24, 21, 21 and 24 turns worth 90 raw points. Across 95 classrooms, 129 of 8,550 weights differ from defaults. The game table has 111,118 rows and lacks a product ID. Resolve version ambiguity using class membership and build data.
* **GetLumiereScores** counts quest ends plus starts of final quests 13, 18 and 15 in acts 1–3. It credits missing earlier quests up to the highest observed quest per act and sums classroom weights. Completion requires all three act completion events. Default weights total 160 across 46 quests. Across 67 classrooms, 1,275 of 3,082 weights differ from defaults. Preserve decimal precision down to 0.001. ScoringMethod 0 also adjusts level4 using LumiereHours, LumierePct and LumierePoints. The time branch requires positive level4 although it starts at zero. Verify against reports before reproducing this behavior.
* **GetVariantScores** counts distinct first 35 characters of puzzle completion payloads by level through cutoff, excluding Assessment. Level 4 with at least 24 qualifying completions marks completion. Preserve the original serialized parameter for parity checks. A JSON reserialization can change this key. One sampled puzzle/complete payload was `{"name":"G1Z3P3.2:4","zone":"3","order":"160","attempts":"1","infoButton":"0"}`.
* No equivalent Hemut scoring procedure was visible. Preserve raw activity pending a verified rule.

The classroom grids match all 11,632 rows to default level/sublevel keys. The procedures join classroom weights directly. Missing classroom grids need review before applying defaults. Preserve classroom_product_cutoff and the three Lumière LMS assignment rows separately.

**Do not use usage.game_summary as current progress.** All 11,063 summaries were last updated by January 2022. Gameplay extends into December 2026. Of 22,115 variant_analytics.game rows, 10,974 match user/class/product access. The 10,685 demo rows have no login match, leaving 456 unmatched non-demo rows. Keep demos separate. Record unresolved joins without fabricating users.

### Target grading and validation

1. Preserve raw IDs and event timestamps in restricted staging. Use a mapping keyed by source schema, table and primary key with target UUID, transform version and source hash. For scoring grids validate composite keys. Batch events by event_id and turns by recordedgameId plus turn. Keep a replayable archive of detailed telemetry.
2. Build [GameProgressSnapshot](../apps/scholark-portal-api/src/app/core/feature/game/model/game.progress.snapshot.entity.ts) per resolved license from cutoff-aware gameplay. Keep sessions, duration, completion and earned points separate. Import selected GamePlayEvent history with deterministic event IDs if needed. Avoid counting replays twice.
3. Define versioned progressStructure and [SectionGameGradingRule](../apps/scholark-portal-api/src/app/core/feature/education/model/section.game.grading.rule.entity.ts). The [calculator](../apps/scholark-portal-api/src/app/core/feature/education/service/section.game.grading.calculator.ts#L144) scales earned points by possible points and scoreMaximum. A shared version denominator can misrepresent classroom-specific weights. Validate per-class normalization or add explicit weighting support. Keep raw scores alongside any conversion.
4. The local Mecenas CSV shows 90 turns → 100 points and 24 → 27. The calculator gives 26.666… at 24/90 × 100. Verify rounding and scale per classroom. Treat CSVs as examples until matched to a class and cutoff. Compare individual level totals, duration, completion and final points before creating GameGradeResult. Keep discrepancies out of published grades.
5. Reconcile every source row to imported, held or excluded with reason. Check for duplicate licenses and missing links, rerun staging to verify stable IDs and counts, and validate one save in each compatible build. Refresh changed rows from a final consistent snapshot before cutover.

Keep game content schemas (codex, messages and artwork), support tickets and financial archives separate from the learner migration. Exclude IP lookup data, marketing contacts and admin credentials from the first import.
