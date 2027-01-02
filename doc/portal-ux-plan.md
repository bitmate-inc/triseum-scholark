# ScholArk portal redesign plan

[Open the interactive design preview](portal-design-preview.html) in a browser. Start with the one-student game, choose **Show a larger class**, sort and filter, inspect a student, then switch to **Student**. Jump to the [six-student roster](portal-design-preview.html#roster), [class progress chart](portal-design-preview.html#progress), [publisher usage](portal-design-preview.html#publisher) or [revenue report](portal-design-preview.html#revenue). The preview uses fictional data and a completion-credit rule. It illustrates the hierarchy and interactions. Its dialogs are read-only examples and its state stays in the browser.

## Compare styles

On the instructor or publisher page, use **Style** in the header to change the appearance while keeping the same records, active view, search, filters and sort order. On tablets, use the style dropdown. On phones, tap the palette icon. On [My games](portal-design-preview.html#student), switch between **Refined** and **Original** to compare the student experience. Its setting is independent of the instructor and publisher preview. This control is for the preview. No account preference is saved.

| Instructor roster | What to compare |
| --- | --- |
| [Refined](portal-design-preview.html#roster) | The new default uses a cream background, clear assignment summary, tinted active tab, pale sage table headers and aligned progress bars. |
| [Warm Aero](portal-design-preview.html?style=aero#roster) | The same palette with raised tabs, glass highlights and defined table headers. |
| [Windows 11](portal-design-preview.html?style=win11#roster) | Softly tinted surfaces, rounded panels, a short selection indicator and quiet table dividers. |
| [Original](portal-design-preview.html?style=student#roster) | The flat cream and teal student treatment applied to the same instructor tasks. |
| [Blue Aero](portal-design-preview.html?style=blue#roster) | The earlier blue desktop treatment for comparison. |

## Decision

Use the instructor's game roster as the first working example. Use a familiar desktop layout for instructors and publishers. Use the student portal’s cream, teal and yellow palette as the starting point for all three roles. Share the ScholArk wordmark, core navigation, terminology and grading information across roles. Keep the existing routes, permissions and grading, licensing and payment rules. Education comes first. Publisher reporting remains read-only. LMS exports, changes to game integrations and special treatment for migrated records are out of scope.

The main test for the design is whether a teacher can identify the class, see the assignment requirements and spot a student who needs attention in one glance. For a student, the first screen should answer what to play, when work counts, and what has been recorded.

## Evidence

Reviewed the web routes and feature code, the supplied screenshot, local desktop and phone layouts with seeded accounts, and existing walkthrough captures of grading, access, account and checkout flows. No live payments, invitations, grade changes or game launches were performed.

| Observation | Impact | Change |
| --- | --- | --- |
| The game screen stacks a back link, section, title, cutoff and price, rule, actions, tabs, update space, repeated title, count and four controls above the first row. | The first student starts at 583 CSS px on a 1440 px desktop and 772 px on a 390 px phone in the local demo. | The one-student preview brings this to 382 and 446 px respectively. Aim for under 400 and 500 in the real English demo. |
| A student can show “No score”, “Live grade” and “Pending” at once. The price shares a line with a deadline. | Unrelated facts have equal weight. Missing data can look like poor performance. | Use one result with a qualifying label only where necessary. Give each date and price a meaningful label. |
| Instructor progress references four missing CSS classes in the roster. The details dialog also references the missing progress track and fill. | The percentage appears without the intended visual comparison. | Share one accessible progress indicator with the student view. Test null, zero and full progress. |
| The running local API returned one section and omitted the total for a paged request. The screen showed a real row, “0 sections” and “No assigned sections” together. | The empty state contradicts the content. | Verify the API version and response contract. Derive emptiness from the settled page. Keep an unknown total distinct from zero. |
| The header can show “Instructor” twice. Profile has no h1. Billing, support and the finder start at different heights and use different heading treatments. | A role switch, account menu and page location are hard to distinguish. | Use one portal header and a common page heading. Keep forms narrower than lists. |
| The local publisher page was 4,058 px tall on a 390 px screen, even for an empty reporting period. | Large filters and zero-filled tables push reporting down. | Collapse secondary filters and group empty reporting states. |

### Why navigating feels slow

Measured in Chromium with the local portal and local API, three section → game journeys per configuration, reloading the instructor list before each journey. The first change is the first main-content text change or main element replacement after click. This approximates a visible response. It excludes hover and focus styles. The last column measures the end of the data request from the same click. These small samples are diagnostic, not stage benchmarks.

| Build and network | Destination | First content change | Data response finished |
| --- | --- | ---: | ---: |
| Development, local | Section | 175–564 ms | 258–822 ms |
| Development, local | Game | 340–516 ms | 476–1,016 ms |
| Production build, local | Section | 51–72 ms | 102–153 ms |
| Production build, local | Game | 69–92 ms | 119–177 ms |
| Production build, 150 ms simulated browser latency | Section | 171–176 ms | 340–379 ms |
| Production build, 150 ms simulated browser latency | Game | 330–349 ms | 496–521 ms |

The route request starts promptly. The 300 ms debounce belongs to text search. The protected route goes through the session lookup in `proxy.ts`. Both dynamic destinations lack a route loading boundary. Next loads the destination and its client code, then the mounted component starts its RTK Query request. In the slower browser test the game route response ended around 160 ms, but the roster request started around 340 ms. Instructor resources then load after the roster. Session timing alone cannot explain this trace. Measure the server check and client chunk loading separately on stage.

## Delivery sequence

### 1. Make instructor navigation responsive and fix misleading states

Work in `apps/scholark-portal-web`, starting with `app/[locale]/instructor`, `feature/instructor/client`, `feature/layout/client` and `proxy.ts`.

1. Give the activated link a visible pressed or pending state immediately, including keyboard activation. Keep its label in place. Use a pending hint inside the localized Link with Next's useLinkStatus. Delay any animated spinner until a wait is noticeable. Clear it on navigation, cancellation or error.
2. Add destination-shaped loading boundaries at the section and game segments. Keep the site header and known breadcrumb geometry stable. Reuse the same placeholder for first client data load. Avoid cycling through the old page, a blank spinner, a generic “My courses” heading and finally the real title.
3. Reuse the matching section summary already returned by the list for instant identity and game rows. A direct URL still needs its own lookup. Refresh in the background when stale. Replace unconditional mount refetches only where cache invalidation and freshness are covered.
4. Start the selected route and its exact initial RTK Query on deliberate hover, focus or activation. Reuse the generated section endpoint and the injected roster endpoint with identical arguments. Deduplicate in-flight requests and limit speculative fetches to the intended destination. Avoid fetching every roster on a page. Load resources independently into a stable Resources location. Never pre-trigger launch, email, acceptance or checkout actions.
5. Keep access enforcement server-side and scope cached data to the session. Clear sensitive data on account changes. Never show another section's roster while navigating. Measure proxy work per request, including locale rewrites and background prefetches, before adjusting server behavior. Distinguish session lookup failure from signed-out state where possible.
6. Retain list rows during search, sort, refresh and pagination within the same context. Use a quiet updating indicator and aria-busy. Commit rows, range and controls together. Preserve previous results with retry after a failed refresh. Reset offset on filters and recover if the last page disappears. Keep search, availability, page, scroll and focused row on return.
7. For the contradictory count, check the deployed API against `InstructorSectionListResponseDto` and `PortalListQueryDto`. The current source intends to return a total when paged. Add a paged contract test. If a total is missing, hide the exact total and keep the rows. Show “No assigned sections” only for a settled, unfiltered, empty first page. Distinguish filtered zero matches, permissions and errors.

**Acceptance** — With a warm page, the selected row responds within 100 ms at the 95th percentile, including under 150 ms simulated latency. Measure at least 20 transitions per direction. Record click to feedback, destination heading and usable rows separately. Confirm the roster request overlaps navigation on a cold click and does not repeat on a warm click without a freshness reason. Check direct URLs, Back, fast consecutive clicks, expired sessions and a user switch. Compare a deployed production build with this baseline.

### 2. Establish the shared layout through the instructor workflow

Start with Refined. Compare it with Original and Warm Aero using the same tasks. Ask an instructor to find a student with no report, change the sort and confirm the grading deadline. Ask a student to find the credit requirement, identify the deadline and resume play. A person familiar with desktop software should be able to identify a command, switch views, sort a column and return to the same record without instructions. Validate that assumption with instructors and publishers before rolling the treatment out more widely.

- **Appearance** — Keep the student typography, yellow ScholArk mark, serif wordmark and cream background. Use flat white surfaces for work, pale sage headers with dark green text for tables and courses, and a slightly stronger mint tint for the selected view. Reserve teal for primary actions and progress. Keep labels and icons legible in high contrast mode.
- **Commands** — Keep labeled buttons in predictable locations. Pair a small icon with a verb where it helps recognition. Use a deep teal fill for the single primary action. Make secondary actions recognizable with a fine outline. Provide distinct hover, pressed, disabled and keyboard-focus states.
- **Lists and dialogs** — Group search and filters on a shallow toolbar. Retain native dropdowns. Give sortable columns visible arrows. Highlight the active sort with an arrow, a mint background and a thin teal underline. Align percentages beside equal-width progress bars and use subtle alternating row backgrounds to help readers follow a record across the table. Highlight a row on hover or keyboard focus. Open details with a single click or Enter. Give dialogs a title strip, visible close action and predictable Save and Cancel actions. Escape respects unsaved work. Return focus to the invoking row.
- **Shared behavior** — Allow keyboard traversal and visible focus throughout. Keep the same data and primary actions available on phones. Avoid essential hover-only controls, double-click requirements, decorative window buttons and nested scroll areas. Test Windows high contrast and 125% and 150% display scaling.
- **Scope** — Use a consistent visual hierarchy across student, instructor and publisher pages. Keep the comparison controls in the design preview. Share component behavior, grade meanings, navigation structure, and localized copy. Keep the signed-in role's appearance on shared screens.

- **Shell** — Align header and body to the same centered grid, approximately 1,120 px for lists, 640–760 px for tasks and 440–520 px for account forms. Use 16 px phone gutters. Put the active portal in a labeled selector when switching is possible, account actions behind the avatar with an accessible name, Help in a predictable position and language within reach. Retain the active portal on shared account and support routes.
- **Scale** — Use 28–32 px page titles, 18–20 px group titles and 14–16 px body text. Use tabular numerals for comparable values. Start with 8 px spacing increments, 16 px within groups and 24 px between them. Use 40 px desktop controls and at least 44 px touch targets. Let long names and translated copy wrap.
- **My courses** — Use “My courses” for the instructor navigation, page title, breadcrumb and return links. Lead with the course name. Identify the specific class by its section name or number, institution and term where available. Keep each assigned section independently selectable, even when two rows share a course name. For a section linked to multiple courses, show the section name with the associated courses beneath it and keep one roster. Fall back to the section name when there is no course. Leave the data model, section IDs and routes intact. Keep search and period together. Surface missing grading setup only when actionable. Make the row a real link. Avoid a wall of game names. Show a short summary and an overflow count.
- **Section** — Keep one breadcrumb and one heading. Use aligned columns for game and version, dates and availability, students reporting out of those with access, and grading status. Put open work first where the chosen ordering permits. Keep closed listings and their results reachable. Preserve separate listings for different terms.
- **Section game** — Use a breadcrumb such as “My courses → Renaissance Art · Section 001”. Left-align the game title and quiet version. Right-align “Grading rule” and “Share access”. Make setup or review primary when needed, otherwise emphasize sharing while invitations are available. Keep finalized rules readable and surface closed access accurately. Stack actions below the title on narrow screens.
- **Facts** — Put the requirement, grading deadline with localized time, and student price or institution funding in a single labeled row. Keep access dates distinct when they differ. Place a single contextual notice below for missing setup, review, calculation or unavailable reporting. Do not push the roster down when optional resources arrive.
- **Game navigation** — Place Students (count) and Class progress on a separate line below the assignment facts. Use flat tabs with a mint background and teal underline on the active view. Leave 24 px on desktop or 20 px on mobile between the navigation rule and the top of the content panel. Keep both views aligned and preserve the roster filters while switching.
- **Roster** — Start the panel with search and filtering when needed, otherwise go directly to the student rows. Give resources a quiet entry when available. Put reporting coverage with class progress. Hide the filter bar with one unfiltered student. Never remove an active filter when its results shrink. Search by name or email, filter by progress and sort via Student, Progress and Last report headers with aria-sort. Use one combined mobile sort menu. Keep the result column unsorted until the API supports a meaningful order. Use compact labeled rows on phones.
- **Pagination** — Place the range and navigation once below the rows and only when useful. Parameterize the common pagination control for the 20-item lists and 50-student roster. State filtered totals separately from overall enrollment.
- **Class progress** — Give “Completion by level” its own panel with a single reporting summary. Plot levels in game order on the horizontal axis and student counts on the vertical axis starting at zero. Use vertical bars with exact completion counts above them, including zeros. Draw a solid, labeled horizontal line across the full plot at the total number of students with access. Use the full class total even when only some students report, or when the roster is filtered or paginated. For example, with five reporting out of six students, the reference line stays at six. Use the progress statistics endpoint’s studentCount, reportingCount and per-level completedCount. Retain the bar chart at phone widths, allowing horizontal scrolling within the plot for many levels. Use sparse integer ticks for large classes and make full level names and counts accessible as text. Distinguish no students, no reports, and unsupported tracking. Do not infer completion of required levels from overall game percentage.

**Acceptance** — Use the preview as a spacing reference. Test zero, one, six and more than 50 students, long names, missing grades, an unreported game, a previous listing, and a section with many games. At 1366 × 768 the first roster row and its action should be fully visible with ordinary data.

### 3. Align grading and access decisions across roles

Use `feature/education/shared` for shared display logic. Keep API values authoritative. Put reusable visual pieces in the owning feature and reuse the existing UI button and modal. Keep generated API files untouched.

| Situation | First visible message | Detail |
| --- | --- | --- |
| No report | Awaiting first report | Distinguish unsupported reporting and incompatible data. Never invent 0%. |
| Progress exists, result pending | Grade pending or Credit pending, as applicable | Show last report and the requirement. Avoid a simultaneous “No score” badge. |
| Completion credit | Credit earned, pending or not earned | Use the actual rule and result. Reserve final failure for finalized outcomes. |
| Points, letter or pass/fail | Authoritative result with Live or Final when useful | Show points, mapping and the per-level breakdown on demand. |
| Rule missing, recalculating or under review | One accurate status | Offer teachers the relevant action. Explain to students whether a result is available. |

- **Student details** — Lead with result, progress and last report. Follow with the required levels and earned credit or points. Keep raw metrics collapsed. Restore focus to the originating student after close.
- **Grading rule** — Start with completion credit or graded work. Reveal only relevant level selection, weights and mappings. Keep the total, example result, cutoff and save action visible. Explain any impact on existing results before replacing a rule. Preserve validation, read-only states, discard protection and save feedback.
- **Share access** — Lead with the valid link, code or email action and clear copy/send feedback. Label payer, price, dates and eligibility. Put the student preview below. Hide unavailable actions with an explanation. Keep secrets out of addresses and analytics.
- **Dialogs** — Use a short title, one line of context, a scrollable body and a stable action row. Provide keyboard dismissal and focus return. Use full-height layouts for long editors on phones. Avoid stacked dialogs and duplicate success notices.

**Acceptance** — The same student's outcome agrees on the roster, student details and My games. Test threshold, completion credit, points, pass/fail, letter grades, inactive rules, delayed reports, recalculation and finalization. Preserve every existing scoring contract.

### 4. Simplify the student journey

| Screen | Proposed behavior |
| --- | --- |
| My games | Lead with current work under a pale sage course header with the section and institution. Place the grading deadline beside the credit requirement, pair progress with the recorded result and last report, and make Start or Resume the main action. Keep the access expiry in a separate footer. Give past results a quieter action. Keep upcoming and previous groups available. Avoid a large empty heading above past work. |
| Find a section | Keep the institution → section → game path visible. Preserve the selected institution and search on Back. Include course, term and institution wherever names repeat. Offer context-aware support when a section is missing. |
| Invitation and authentication | Keep game and section identity through sign-in, registration, verification and recovery. Remove the oversized decorative sign-in column when it carries no useful content. Preserve locale and safe return paths, including redemption context. |
| Section and access | Show one concise summary with price or funding, access window, grading deadline and requirements. Give each state a single main action for payment, code redemption, existing access or a return path. Use a stable cover fallback. Explain closed, scheduled and browser-unavailable releases before launch. |
| Payment and billing | Separate processing, review, failure, cancellation and fulfilled access. Show the next action and keep the affected attempt easy to find. Avoid inviting a second purchase while confirming the first. |
| Launch, agreements and resources | Clearly name the game and version, show the agreement and explicit acceptance when required, keep manuals accessible and offer a way back if launch fails. Explain external launch and reporting limitations only where relevant. |
| Progress and results | Use the same rule and result presentation as the instructor. Show what remains for credit when supported, last report and detailed breakdown. Put diagnostic metrics last. |

**Acceptance** — Walk both payer paths and an invitation through sign-in, access and return to My games with test data. Cover already-owned, pending, expired, missing browser URL, expired support, agreement required and unavailable report cases. Verify polling never replaces a usable list with a blank state.

### 5. Finish shared account, support and publisher screens

- Give profile, password, sign-in, recovery and invitation forms one semantic page title, consistent labels, field-level errors and a stable submit area. Keep drafts on recoverable errors.
- Use the common header and list layout for billing. Keep status, amount, date and action aligned on desktop. Use the same fields in a compact mobile record. Reduce the empty state's height.
- For support, retain the ticket list and conversation side by side on desktop. Use list → thread with a return action on mobile. Show one New request action, retain drafts, and carry game and section context into the request.
- Keep publisher reporting secondary and read-only. Put the game and reporting period selectors above Usage and Revenue tabs and retain both selections when switching. Place the selected report’s totals directly over its sortable table. Align numeric columns on the right, show the currency and timezone, and distinguish unique learners across games from each game’s learner count. Put custom dates and grouping behind filters. Keep usage history and revenue trends available below their corresponding reports. Use compact game rows, a quiet zero-data state, accessible charts and a clear distinction between sales, institutional amounts and payouts.

### Release checks

Build each slice in the owning route or feature. Use existing RTK Query endpoints and localized navigation. Share page headers, status messages, list controls and spacing in the portal before considering cross-app changes. Keep English and Spanish messages together.

- Capture before and after at 390, 768, 1366 and 1440 px, plus 320 px and 200% zoom checks. Include long Spanish labels, keyboard-only navigation, focus visibility, reduced motion and screen-reader status announcements.
- Check empty, partial, denied, offline, timeout, retry, stale and background-refresh states. Do not announce every polling interval. Verify scroll and focus after list updates.
- Run the portal type check, lint and production build. Exercise the instructor and student journeys with seeded fixtures. Verify the pagination API contract independently. Re-run timing tests on stage and inspect the slowest requests before changing backend behavior.
- Ship the responsive instructor journey first. Use it as the reference for student work, then apply the same patterns to the secondary screens. Review each slice at laptop and phone widths before proceeding.
