# ScholArk Portal API

NestJS modular monolith providing ScholArk portal business capabilities and HTTP APIs. Persistence uses MikroORM with PostgreSQL.

## Structure

API layers:

```text
src/app/www/                   HTTP, WebSocket, and other delivery transports
src/app/core/feature/           Business capabilities, described below
src/app/core/infrastructure/    Database and external-system adapters
src/app/core/shared/            Cross-cutting app utilities, added only when needed
src/lib/                        Adapted, app-local reusable primitives
```

- `account/` — Account identities and authentication, including registration, email verification, password workflows, and auth tokens.
- `acquisition/` — Owns code redemption, checkout, Stripe reconciliation, acquisition events and user billing reads. The events module also records invitation issuance and revocation.
- `gameplay/` — Owns game state, progress snapshots, play events and their persistence.
- `grading/` — Owns grading rules, calculation, grade results, publication and the background freeze worker.
- `admin/` — Administrative identity plus read/write use cases for managing education records, catalog data, acquisition codes, and billing.
- `catalog/` — Learner-facing game discovery, featured games, user-library reads, and institution/course/section catalog queries.
- `education/` — Institutions, courses, sections, instructors, section game listings, acquisition codes and instructor rosters.
- `game/` — Games, versions, customizations, public listings, licenses, resources, agreements and launch tickets.
- `media/` — Shared media metadata for image and video assets.
- `publisher/` — Publisher records and publisher membership.
- `support/` — Persisted support tickets, requester-visible conversations, Admin-only notes, urgency/status auditing, and requester/Admin queries and commands.
- `taxonomy/` — Classification terms used to organize and discover games.
- `user/` — Portal user records and user profile read/update operations.

Each SectionGameListing has one grading option. LMS file export remains format-specific work; the pilot LMS format and stable external student identifier must be selected before an export adapter is added.

Instructors save grading options with `POST /api/v1/instructor/me/sections/{sectionId}/game-listings/{sectionGameListingId}/grading-rules`. The API displays live grades before the listing cutoff and final grades after the cutoff job stores them. Editing the option after cutoff queues a replacement calculation using the same cutoff progress.

The instructor section endpoint returns up to 50 roster rows per game listing and includes the total matching student count. Use `listingId`, `offset`, `search`, and `progress` to browse a listing. Supply `listingId` and `studentId` together to fetch that student's full progress and grade breakdown.

The student library, payment history and instructor section directory accept `limit` (1–50) and `offset` (starting at 0). Supplying either returns `totalItemCount` for the filtered result. The portal requests 20 rows per page. Omitting both preserves full-list responses for existing clients. Section search and term filters apply before pagination. Library institution choices span all section licenses. Billing can return a selected attempt outside the requested page if it belongs to the current user and scope.

Commands that need both repository and direct MikroORM access use `MikroOrmUnitOfWork.transactional`. Its callback receives the same manager used by the repositories. The HTTP delivery layer maps expected `ApplicationError` failures to response codes. Unexpected exceptions remain internal errors.

Controllers remain thin and delegate to one-use-case command or query classes. Features own their models and repositories. Infrastructure exposes technical capabilities and must not contain business workflows.

## Naming

Collection properties and variables use a singular noun followed by `List`, such as `gameList`, `taxonomyList`, and `configDefinitionList`. Do not use plural collection identifiers such as `games`, `taxonomyTerms`, or `definitions`. Framework-owned keys and external protocol fields retain the names required by their contracts.

## Local Setup

The repository includes a committed `.env` with safe local defaults. Put developer-specific overrides and secrets in the ignored `.env.local`; it takes precedence over `.env`. Run the local services, prepare the database, and start the API from the repository root:

```bash
pnpm install
pnpm docker:start
pnpm db:setup
pnpm dev:api
```

The HTTP API listens on the configured `PORT`. Its liveness endpoint is `GET /api/v1/health/alive`, and its dependency health endpoint is `GET /api/v1/health/status`.

Swagger UI is available at `http://localhost:3001/api/v1/doc`. The OpenAPI JSON document is available at `http://localhost:3001/api/v1/doc-json`.


## Configuration

Environment variables are validated at startup and exposed through namespaced Nest configuration.

The committed `.env` provides local defaults. `.env.local` overrides it for both the NestJS application and MikroORM CLI commands. Set `NODE_ENV=stage` to load `.env.stage.local`, then `.env.stage`, followed by `.env.local` and `.env`.

Print a complete dotenv payload with `.env.stage` overlaid on `.env` for deployment import:

```bash
pnpm --silent --filter scholark-portal-api env:export:stage
```

Configuration files under `src/config` are loaded automatically. Each file must default-export a Nest `registerAs` factory and may export an `envSchema` object; all discovered schemas are merged for startup validation, and duplicate environment-variable definitions fail fast.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MIKRO_ORM_DATABASE_URL` | Yes | - | PostgreSQL connection URL |
| `MIKRO_ORM_DEBUG` | No | `false` | Enable MikroORM debug logging |
| `STRIPE_API_KEY` | Yes | Local placeholder | Stripe API key; use a test-mode key for local development |
| `STRIPE_PORTAL_URL` | Yes | `http://localhost:3000` | Portal origin used for Stripe redirects |
| `STRIPE_WEBHOOK_SECRET` | Yes | Local placeholder | Webhook signing secret; replace with the value printed by `pnpm stripe:listen` |
| `REDIS_URL` | Yes | - | Redis connection URL for browser-session storage |
| `AUTH_SESSION_SECRET` | Yes | - | Secret used to sign browser-session cookies |
| `AUTH_JWT_SECRET` | Yes | - | Secret used by the available JWT auth transport |
| `ACQUISITION_CODE_ENCRYPTION_SECRET` | No | `AUTH_JWT_SECRET` | Stable secret of at least 32 characters used to encrypt newly issued codes for authorized display |
| `AUTH_COOKIE_SECURE` | No | `false` | Send the browser-session cookie only over HTTPS |
| `AUTH_COOKIE_SAME_SITE` | No | `strict` | Browser-session cookie policy: `strict`, `lax`, or `none` |
| `AUTH_SESSION_REDIS_PREFIX` | No | `scholark:session:` | Redis key prefix used for browser sessions |
| `CORS_ORIGIN` | No | Reflect the request origin | Comma-separated allowed web origins |
| `PORT` | Yes | - | HTTP listen port |
| `ROUTER_BASE_URL` | No | `api` | Base URL used when generating API links |
| `TRUST_PROXY` | No | `false` | Trust Express proxy headers |
| `GAME_PROXY_ENABLED` | No | `false` | Enable the legacy proxy and its game runtime endpoints |
| `GAME_PROXY_PUBLIC_ORIGIN` | Production when proxy is enabled | None | HTTPS public origin routed to the API's `/api/v1/game/*` endpoints |
| `GAME_PROXY_ALLOW_SAME_ORIGIN_DEV` | No | `false` | Allow the local API origin as the game origin outside production |
| `GAME_PROXY_ALLOW_HTTP_UPSTREAM` | No | `false` | Explicitly allow unencrypted HTTP between the API proxy and game upstream |
| `GAME_PROXY_COOKIE_NAME` | No | `scholark_game` | HttpOnly cookie name for game sessions |
| `GAME_PROXY_TICKET_TTL_SECONDS` | No | `60` | Maximum one-time launch ticket lifetime (10-120 seconds) |
| `GAME_PROXY_SESSION_TTL_SECONDS` | No | `3600` | Maximum game session lifetime, bounded by license expiry |

Apply the database schema update before deploying the acquisition-code and pricing changes. The email invitation feature adds a nullable recipient digest to acquisition codes. Apply the safe schema update before deploying it. Retain the acquisition-code encryption secret while emailed codes are valid. Configure `STRIPE_PORTAL_URL` to the portal origin used by instructors and recipients. Set a stable acquisition-code encryption secret before issuing new codes so JWT key rotation does not affect code display. Codes issued before this change can still be redeemed with their original value, and the portals display their saved suffix.

Scholark defaults to direct launch. It checks the user's license and assigned agreement, then opens the game version's HTTP or HTTPS Play URL without forwarding Scholark credentials. The game uses its configured services for authentication, saves, and telemetry. Direct launch needs no game proxy origin.

With `GAME_PROXY_ENABLED=true`, the game origin serves the one-time ticket exchange and versioned runtime API at `/api/v1/game/launch/exchange`, `/api/v1/game/config`, `/api/v1/game/events`, `/api/v1/game/state`, and `/api/v1/game/progress`, as well as proxied game content under `/api/v1/game/content/`. Each Game Version defines its section hierarchy, labels, and metric definitions in its admin-managed `progressStructure`. Games report only the configured `sectionIndex` and metric values; ScholArk resolves labels and possible points from the licensed Game Version. `PUT /api/v1/game/progress` replaces the progress snapshot for the authenticated license. Completion percentages are stored as supplied and are not converted using a global threshold. Resume state remains separate at `/api/v1/game/state`. The proxy resolves its upstream from the licensed Game Version's admin-managed `runUrl`; publisher-domain verification and protection from internal-network destinations remain open security design work. HTTP upstreams are disabled by default; enabling them permits unencrypted API-to-game traffic and should be limited to legacy development/test builds.

For example, the Game Version can define this structure:

```json
{
	"schemaVersion": 1,
	"sectionList": [
		{ "sectionIndex": "0", "label": "Act 1", "metricList": [{ "key": "points", "label": "Points", "pointsPossible": 120 }] },
		{ "sectionIndex": "0.0", "label": "Scene 1", "metricList": [{ "key": "points", "label": "Points", "pointsPossible": 60 }] }
	]
}
```

The game then sends progress using those dotted indices and metric keys:

```json
{
	"schemaVersion": 1,
	"summary": {
		"completionPercent": 54,
		"playTimeSeconds": 32394,
		"sessionCount": 26,
		"metrics": { "totalPoints": 108 }
	},
	"sectionList": [
		{ "sectionIndex": "0", "metrics": { "points": 120 }, "completionPercent": 60 },
		{ "sectionIndex": "0.0", "metrics": { "points": 40.5 } }
	]
}
```

Section indices follow the configured hierarchy (`0` is a top-level section and `0.0` is its first child). Each parent index must exist in the Game Version structure, and section indices and metric keys must be valid and unique within a snapshot. The progress `schemaVersion` must match the configured structure. A later request replaces the whole snapshot. Missing metric values remain unknown; ScholArk does not infer a completion boolean from a platform-wide threshold.

## Validation

```bash
pnpm --filter scholark-portal-api check-types
pnpm --filter scholark-portal-api lint
pnpm --filter scholark-portal-api test
pnpm --filter scholark-portal-api build
```

## Database

Prepare a local database by safely adding/updating its schema from the current entities and running the default fixture seeder. The schema update does not drop existing tables or columns:

```bash
pnpm db:setup
```

The seed is idempotent and refreshes the development fixtures without resetting the database. To seed again without changing the schema, run `pnpm db:seed`.
`pnpm db:setup` runs the schema update and the default full fixture set. To update the schema and choose a seed profile manually, run `pnpm db:schema:update`, then one of:

```bash
pnpm db:seed
pnpm db:seed:triseum-catalog
pnpm db:seed:triseum-section
```

`db:seed` runs the full default development fixture set. `db:seed:triseum-catalog` seeds only user1 as admin and the ARTé: Mecenas, ARTé: Lumière, and ARTé: Hemut games with their versions. `db:seed:triseum-section` seeds those games and versions, the admin and teacher accounts, one institution and section, one assigned game, and one acquisition for user1. Seeds are additive; use a clean database when you need only one profile's records.

To discard and rebuild local PostgreSQL data, run `pnpm db:reset`. This drops and recreates the PostgreSQL schema without seeding, and preserves MinIO and other Docker volumes. Run one of the seed commands above afterward. Do not run this against a database containing data you need.

Schema synchronization is for local development only. Do not use it as a production schema deployment process.

See the [portal deployment guide](../../doc/deployment.md) for the Vercel, Render, Neon, and Upstash configuration.

See [MikroORM notes](doc/notes/mikro-orm.md) for CLI loader, metadata,
entity-modeling, and local database troubleshooting details.

### Fresh database setup and testing

The current MikroORM entities define the full schema, including the grading and payment indexes. PostgreSQL 12 needs `pgcrypto` for the UUID defaults.

Use an isolated, freshly seeded database and Redis for end-to-end testing. Demo licenses and listing windows are relative to the seed run. The suite drives the worker explicitly, uses local Stripe signature verification, and rejects remote payment calls. Set `SMTP_JSON_TRANSPORT=true` to capture mail locally.

### Runtime behavior

- Redis errors are logged once per outage. Readiness includes a bounded Redis ping. Liveness stays at `/api/v1/health/alive`.
- JSON requests are capped at 2 MiB. Only the Stripe webhook reads an unparsed body, capped at 1 MiB. XML remains capped at 5 MiB.
- New student-paid listings require a positive price. Institution-funded access continues through codes. A verified payment that cannot issue a license enters `reconciliation_required`. Support can inspect the reason in admin billing. Check the existing payment again after resolving the conflict. Do not start a second payment. The API does not automatically refund.
- Editing an assignment can archive its original terms. A checkout retry closes obsolete open Stripe sessions before offering a replacement. A pending archived attempt without a linked session gets a 120-second grace period. A verified payment retains its original terms. If its fixed license has already expired, billing flags it for review without issuing a license.
- A duration day is 24 hours in UTC. An explicit fixed license end takes precedence.
- Code lists include totals and a latest-redemption preview. Detail accepts independent `redemptionOffset` and `eventOffset` values and returns up to 50 entries of each kind. Redeemed email invitations are `used`. Shared classroom codes remain reusable.
- Registration returns 409 on duplicate emails and 422 for command validation failures. Launch returns 409 with the agreement to accept when required.

### Import the legacy Triseum catalog

The CLI reads a consistent MySQL snapshot before opening the PostgreSQL merge transaction. Apply runs serialize the merge with an advisory lock. Reports include `sourceReadMs` and `totalMs`. Avoid overlapping source reads for concurrent apply runs because an older snapshot could arrive last.

Set `TRISEUM_READONLY_DATABASE_URL` to a MySQL login with SELECT access to the copy's `userdb` and `mis` schemas. Set `MIKRO_ORM_DATABASE_URL` to the intended Scholark database. Use the existing safe schema update workflow to add the import, resource and agreement tables before the first preview.

```sh
pnpm --filter scholark-portal-api cli triseum:import --dry-run
pnpm --filter scholark-portal-api cli triseum:import --manifest /path/to/reviewed.json --dry-run
pnpm --filter scholark-portal-api cli triseum:import --manifest /path/to/reviewed.json --apply
```

Add `--only games`, `--only institutions`, or `--only classrooms` to run a single domain. Use `--only listings` to create classroom game listings after the games and sections are mapped. Import games and institutions before classrooms when running them separately. Apply and preview use the same reconciliation logic. Existing matches with different IDs or labels can be approved in `adopt` using the report's source key and the verified target UUID. Published records and local edits are preserved. Missing source records remain in Scholark and appear in the report.

Example review manifest. Replace the illustrative IDs and use confirmed commercial terms.

```json
{
  "adopt": {
    "institutions/institution/Example University": "1fb4a010-6e59-4383-b72b-35e413bbc615"
  },
  "classrooms": {
    "legacy-class-id": {
      "courseName": "Art History",
      "courseCode": "ART-101",
      "language": "en"
    }
  },
  "listings": {
    "legacy-class-id:legacy-product-id": {
      "startAt": "2026-09-01T04:00:00Z",
      "endAt": "2026-12-20T04:00:00Z",
      "licenseDurationDays": 120,
      "designatedPayor": "student",
      "studentMinorUnits": 2495
    }
  }
}
```

Classroom overrides also accept `institution`, using the exact legacy institution name. Classroom language defaults to `en`. Institutional listing terms use `includedLicenseQuantity`, `includedMinorUnits`, and `additionalMinorUnits` in USD. Choose either `licenseDurationDays` or `licenseEndAt`. By default, the importer derives the payer and unit price from the contract. When the contract price is blank, student listings use a single unambiguous price from the linked single-game SKUs. The importer skips PrePurchase SKUs and multi-game bundle prices. The classroom start and end dates define availability. If those are missing, the importer uses the classroom creation date or expiry respectively. Licenses end with the classroom. Assignments with no usable dates or payer are held. Drafts with missing prices or shared institutional package details require completion in Scholark before publishing. The manifest overrides the inferred terms. Imported listings, versions, resources, and agreement revisions start unpublished. The optional `runtimes` map accepts reviewed browser URLs keyed by legacy product ID.

Review legacy URLs before publishing. Three Mecenas releases use HTTP in the copy and can launch directly. Prefer verified HTTPS URLs when available. Approved agreement URLs must point to a revision-specific document that the publisher keeps immutable. Scholark locks the revision record once published. The external host controls access to the linked files, even when Scholark restricts who can see their links.
