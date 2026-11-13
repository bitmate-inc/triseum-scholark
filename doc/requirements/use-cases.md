# ScholArk — Use Cases

## Target MVP Classification Appendix

This matrix classifies the documented use cases against the target MVP roadmap. It does not guarantee that every target-MVP use case will fit into the initial 2-3 month pilot. Milestone 2 will baseline that minimum usable pilot set using business value, architectural risk, dependency readiness, and available capacity.

**MVP** means included in the target ScholArk product scope across the new Admin app and Student and Instructor portals. **Future** means excluded from the target MVP. **Mixed** means only the stated portion is included or its owning application remains to be assigned. **TBD** means discovery must select one of the documented alternatives.

| Use Case | Classification | MVP Boundary or Rationale |
| --- | --- | --- |
| UC-01 | MVP | Student self-registration. |
| UC-02 | MVP | Invitation-based Instructor onboarding; other invited User Types are future work. |
| UC-03 | MVP | User Type switching when a portal user has both Student and Instructor access. |
| UC-04 | MVP | Preferred language storage and internationalization-ready behavior; MVP UI ships in English. |
| UC-05 | MVP | Student licensed-game list with active licenses first and expired licenses retained in history. |
| UC-06 | MVP | For-credit path through institution, course, classroom, and ClassroomGameListing selection. |
| UC-07 | MVP | Last active institution defaulting. |
| UC-08 | Mixed | Student submission and routing are MVP; Milestone 2 selects the routing mechanism, while ScholArk Support resolution UI/workflow is future work. |
| UC-09 | Mixed | Student submission and routing are MVP; Milestone 2 selects the routing mechanism, while ScholArk Support resolution UI/workflow is future work. |
| UC-10 | Mixed | Student submission and routing are MVP; Milestone 2 selects the routing mechanism, while ScholArk Support resolution UI/workflow is future work. |
| UC-11 | MVP | Not-for-credit catalog acquisition of a fixed-term license for a publicly listed GameVersion through Stripe checkout and webhook confirmation, with explicit language selection and no classroom association; public checkout creates a standard license. |
| UC-12 | MVP | For-credit acquisition of a fixed-term license for the GameVersion selected by a ClassroomGameListing, with classroom language and course type snapshots; the license links directly to the listing; purchase is Student-paid or institution-funded by code redemption; institution invoicing is excluded. |
| UC-13 | MVP | Launch of the exact permitted web-game version while the license is active; native desktop launching is excluded. |
| UC-14 | MVP | Resume behavior for the representative MVP game under the approved cross-version state policy. |
| UC-15 | MVP | Student progress presentation using the mapping applicable to each source Game Version. |
| UC-16 | MVP | Available student grading information under the approved historical-record and Game Version policies. |
| UC-17 | Mixed | Student support entry and request routing are MVP; Milestone 2 selects the routing mechanism, while support administration is future work. |
| UC-18 | MVP | Invitation-based Instructor onboarding. |
| UC-19 | MVP | Assigned classroom view. |
| UC-20 | MVP | Classroom student view. |
| UC-21 | MVP | Student progress view. |
| UC-22 | MVP | Student grade view. |
| UC-23 | MVP | Target-MVP grading rules are retained; Milestone 2 determines the minimum grading behavior required in the initial pilot. |
| UC-24 | MVP | New Admin app creates and configures classrooms; detailed workflow and initial-pilot acceptance are baselined in Milestone 2. |
| UC-25 | MVP | New Admin app maintains classroom Instructor assignments and supports authorized Instructor access. |
| UC-26 | MVP | New Admin app supports publishing immutable ClassroomGameListings; Milestone 2 decides any additional Instructor-facing listing workflow. |
| UC-27 | MVP | New Admin app maintains approved classroom game-usage settings; custom content remains future Game Forge scope. |
| UC-28 | Mixed | New Admin app maintains catalog records; mapping MVP game records to ScholArk's generic structure is included, with the supporting mechanism selected in Milestone 2. |
| UC-29 | MVP | Mapping MVP game-play and game-state records to ScholArk's generic structure is required; Milestone 2 determines whether configuration, scripts, or authoring tools support it. |
| UC-30 | Future | Selling games without full ScholArk services is excluded from MVP. |
| UC-31 | MVP | Event ingestion for the representative Triseum game, with each game-play record associated with the relevant Student Game and source Game Version. |
| UC-32 | MVP | State ingestion/resume support for the representative Triseum game, with each game-state record associated with the relevant Student Game and source Game Version; storage and cross-version compatibility remain discovery decisions. |
| UC-33 | MVP | Mapping MVP game data to ScholArk's generic structure is required for progress, metrics, and grading; Milestone 2 selects the maintainable mapping and authoring mechanism. |
| UC-34 | Mixed | Student and Instructor metrics are MVP; Game Company metrics are future work. |
| UC-35 | Mixed | New Admin app maintains approved configuration; portals consume current compatible configuration. The authoring boundary is baselined in Milestone 2. |
| UC-36 | MVP | Current configuration retrieval for the representative MVP game. |
| UC-37 | Future | Direct LMS synchronization is excluded from MVP. |
| UC-38 | MVP | An Instructor initiates an LMS-oriented grade-file export for an authorized classroom. Discovery baselines the finite target-MVP format list and classroom/student mapping; later formats require explicit scope and forecast revision. |
| UC-39 | MVP | Within the for-credit path, the Student redeems an institution-funded ClassroomGameListing using an acquisition code that activates a fixed-term license; code generation and license authority are discovery decisions. |
| UC-40 | MVP | After expiry, the Student can acquire a separate new license; expired license history is retained. |
| UC-41 | MVP | An authorized user creates a ClassroomGameListing directly for a Classroom and GameVersion, snapshotting classroom language and course type and including payer, optional student price, duration, and availability terms; included quantity is informational and institutional billing is out of scope. |
| UC-42 | MVP | An authorized user publishes an immutable ClassroomGameListing; changes require a replacement listing. |
| UC-43 | Future | Game Forge can create a data-only GameCustomization for a selected Game Version; unpublished customizations are drafts and published customizations are immutable. |
| UC-44 | MVP | Authorized ScholArk administrators can review date-filtered publisher sales and institution-funded license-consumption reports; reports do not represent institution invoices, enforced seat quotas, or gameplay. |

The classifications identify target-roadmap scope, not requirement deletion or initial-engagement sequencing. Future and unselected TBD cases remain part of the longer-term product requirements.

## 1. User & Account Management

### UC-01 — Student creates an account
**Actor:** Student

1. User establishes a login and password.
2. User is established as a Student User Type.
3. User can subsequently acquire games.

### UC-02 — Invited user establishes an account
**Actor:** Invited User

1. User receives an invitation from an authorized ScholArk user.
2. User follows the invitation link.
3. User establishes an account with the invited User Type.

### UC-03 — User switches User Type
**Actor:** User

1. A person has more than one User Type associated with their account.
2. User selects the option to switch User Type.
3. User accesses only the data and actions authorized for the selected User Type.

### UC-04 — User selects preferred language
**Actor:** User

1. User has a preferred language as part of their User Profile.
2. ScholArk uses the preferred language for the user experience.

---

## 2. Student — Game Acquisition

### UC-05 — Student views licensed games
**Actor:** Student

1. Student logs in.
2. Student sees games for which they have current or historical licenses.
3. Games with active licenses are shown first, with license status and expiration information.
4. Games with expired licenses remain visible in history but cannot be launched.
5. Student can acquire a separate new license through an available listing; existing licenses are not renewed.

### UC-06 — Student acquires a game for educational credit
**Actor:** Student

1. Student chooses to acquire a game.
2. ScholArk asks whether the game is for educational credit.
3. Student confirms that it is.
4. ScholArk presents institutions with active classrooms containing published ClassroomGameListings.
5. Student selects an institution.
6. ScholArk presents courses currently using at least one game.
7. Student selects a course.
8. ScholArk presents applicable classrooms for that course.
9. Student selects a classroom.
10. ScholArk presents the published, active ClassroomGameListings for that classroom.
11. Student selects a listing not already acquired by that Student.
12. If the Student already has not-for-credit Student Game or license history for the same GameVersion, language, and course type, ScholArk follows the license reuse and historical-record rules established during discovery.
13. Otherwise, the listing's designated payor determines whether the purchase is Student-paid or institution-funded.
14. Student continues through the corresponding Stripe purchase or acquisition-code redemption flow.

### UC-07 — Student selects a default institution
**Actor:** Student

1. Student chooses to acquire a game for educational credit.
2. ScholArk identifies the last institution with which the student had an active game, if applicable.
3. That institution is presented as the default option.

### UC-08 — Student reports an unlisted institution
**Actor:** Student / Admin Support

1. Student does not find their institution in the institution list.
2. Student enters the institution name, course name, instructor name, and a message.
3. ScholArk creates a persistent Support ticket with the requester identity and submitted context.
4. ScholArk confirms submission and makes the ticket available in the requester's Support history.
5. Admin Support handles the ticket through the Admin app workflow in UC-17.

### UC-09 — Student reports an unlisted classroom
**Actor:** Student / Admin Support

1. Student selects an institution.
2. Student selects a course and does not find their classroom.
3. Student provides the classroom name and a message.
4. ScholArk creates a persistent Support ticket with the selected institution/course context and requester identity.
5. ScholArk confirms submission and makes the ticket available in the requester's Support history.
6. Admin Support handles the ticket through the Admin app workflow in UC-17.

### UC-10 — Student reports an unlisted game
**Actor:** Student / Admin Support

1. Student selects an institution and course.
2. Student does not find the desired game.
3. Student provides the desired game title and a message.
4. ScholArk creates a persistent Support ticket with the selected institution/course context and requester identity.
5. ScholArk confirms submission and makes the ticket available in the requester's Support history.
6. Admin Support handles the ticket through the Admin app workflow in UC-17.

### UC-11 — Student acquires a game not for educational credit
**Actor:** Student

1. Student indicates that the game is not for educational credit.
2. Student browses the ScholArk game catalog without selecting an institution, course, or classroom.
3. Student selects a publicly listed GameVersion and a language explicitly covered by one of its price groups.
4. Student purchases the selected language through Stripe.
5. ScholArk activates a Student-paid fixed-term license with `courseType = standard`, preserving the selected language and with no classroom association.

### UC-12 — Student acquires a classroom game listing
**Actor:** Student

1. Student opens the selected classroom and sees its ClassroomGameListings, each linked directly to a GameVersion and carrying the classroom's language and course-type snapshots.
2. Student selects a listing not already acquired by that Student for the selected classroom.
3. If the Student already has a not-for-credit Student Game or license history for the same GameVersion, language, and course type, ScholArk applies the existing-license and historical-record rules established during discovery.
4. Otherwise, the listing's designated payor determines the purchase type as Student-purchased or institution-funded.
5. For a Student-purchased game, the Student pays through Stripe and ScholArk activates a fixed-term license.
6. For an institution-funded listing, the Student continues to acquisition-code redemption.
7. ScholArk activates a license for the exact GameVersion associated with the listing, using the listing's language and course-type snapshots and configured license duration.
8. The license references the ClassroomGameListing directly, preserving its classroom context without a separate classroom-game enrollment entity.

### UC-39 — Student redeems an institution-funded listing
**Actor:** Student

1. Within the for-credit path, the Student opens a classroom and selects a ClassroomGameListing whose designated payor is institution-funded.
2. ScholArk asks the student for an acquisition code.
3. Student enters the acquisition code.
4. ScholArk validates the code using the mechanism established during discovery.
5. ScholArk activates or records the Student's fixed-term license for the listing's exact GameVersion, language, and course type.
6. Institution invoicing remains outside the MVP.

### UC-40 — Student acquires a new license after expiry
**Actor:** Student

1. Student views an expired license in library history.
2. Student returns to the public-listing or classroom-listing acquisition flow.
3. ScholArk validates the selected listing and any required payment or acquisition code.
4. ScholArk creates a separate fixed-term license and acquisition record; the expired license remains unchanged.

---

## 3. Student — Playing & Progress

### UC-13 — Student launches a licensed game
**Actor:** Student

1. Student views a licensed game.
2. Student selects **Play**.
3. ScholArk confirms that the Student has an active license.
4. ScholArk resolves the Game Version permitted by the license and classroom rules established during discovery.
5. ScholArk launches that version using the stored game website.
6. If the license is expired or does not permit the required version, ScholArk denies launch and directs the Student to the applicable new-acquisition path.
7. The student's login and/or password may be entered into the game.

### UC-14 — Student resumes a game
**Actor:** Student / Game

1. Student exits a game.
2. The game creates a game-state record associated with the Student's Game and source Game Version.
3. Student later returns to the game.
4. ScholArk and the game apply the version compatibility, migration, fallback, or reset rule established during discovery.
5. The game resumes from compatible or successfully migrated state; otherwise, the approved fallback or confirmed reset behavior applies without deleting historical records.

### UC-15 — Student views game progress
**Actor:** Student

1. Student selects a licensed game.
2. Student views game-play progress with the applicable Game Version context where versions affect interpretation.
3. ScholArk presents progress based on the Student Game's game-play records and the mapping version applicable to each source Game Version.

### UC-16 — Student views grading information
**Actor:** Student

1. Grading information is available for a Student Game with records eligible under the approved classroom-association and Game Version policies.
2. Student views the grading information with sufficient version context to explain how it was calculated.

---

## 4. Student — Support

### UC-17 — Student requests support
**Actor:** Student or Instructor / Admin Support

1. A signed-in Student or Instructor accesses Support from the portal.
2. The requester chooses General, Game technical support, Unlisted institution, Unlisted classroom, or Unlisted game and submits the category-specific details and message. Available ScholArk institution, course, game, and version context is attached to the request.
3. ScholArk validates and stores the ticket and its initial public message with Normal urgency and Open status.
4. The requester receives confirmation and can view the ticket, public replies, and status in Support history; requesters can access and reply only to their own tickets.
5. An Admin user reviews and manages tickets in the Admin Support inbox. Admin users can set urgency to Normal, Low, or High, change status among Open, In progress, and Resolved, send public replies, and add private notes. Urgency defaults to Normal; status and urgency changes are recorded with actor and time.
6. Private notes are never returned to portal users. A requester reply to a Resolved ticket reopens it as Open.
7. Support is implemented within ScholArk; no external ticketing service, email notification, attachment, assignment, or separate priority workflow is included. Ticket retention/deletion policy remains to be defined.

---

## 5. Instructor

### UC-18 — Instructor establishes an account
**Actor:** Instructor / ScholArk Employee

1. ScholArk employee sends an invitation email.
2. Instructor follows the invitation link.
3. Instructor establishes an account.

### UC-19 — Instructor views assigned classrooms
**Actor:** Instructor

1. Instructor logs in.
2. Instructor views the courses/classrooms assigned to them.
3. The instructor may be assigned to classes at one or more institutions.

### UC-20 — Instructor views students
**Actor:** Instructor

1. Instructor selects a classroom.
2. Instructor views students in the class who have acquired the game.

### UC-21 — Instructor views student progress
**Actor:** Instructor

1. Instructor selects a classroom/game.
2. Instructor views progress derived from each Student Game's records according to the classroom-association, Game Version, mapping-version, and historical-record policies established during discovery.

### UC-22 — Instructor views student grades
**Actor:** Instructor

1. Instructor selects a classroom/game.
2. Instructor views grades derived from eligible Student Game records according to the historical-record and Game Version grading policies established during discovery.

### UC-23 — Instructor defines game grading
**Actor:** Instructor

1. Instructor defines how game play is graded.
2. The grading is based on the structure of game play established by ScholArk employees.
3. ScholArk applies the grading-history policy established during discovery when Student Game records predate the classroom association.
4. ScholArk applies the Game Version compatibility and grading-rule migration policy when game-play structure changes.

---

## 6. ScholArk Administration

### UC-24 — ScholArk employee creates a classroom
**Actor:** ScholArk Employee

1. Employee creates a classroom within an institution.
2. Employee specifies the instructor.
3. Employee specifies course number/name.
4. Employee specifies how the game will be used.
5. Employee specifies the language.
6. Employee selects a GameVersion and creates a ClassroomGameListing directly for the classroom; the listing snapshots the classroom's language and course type.
7. Employee specifies the listing's designated payor, optional student price, informational included quantity, license duration, and availability period.
8. Employee may select a compatible customization and publication time.
9. The listing's GameVersion and snapshotted terms govern acquisition; included quantity does not limit acquisitions.

### UC-25 — ScholArk employee assigns an instructor
**Actor:** ScholArk Employee

1. Employee configures a classroom.
2. Employee assigns an instructor to the classroom.

### UC-26 — ScholArk employee assigns game versions
**Actor:** ScholArk Employee

1. Employee configures a classroom.
2. Employee selects a GameVersion and creates a ClassroomGameListing directly linked to that classroom.
3. Employee configures designated payor, student price when applicable, informational included quantity, license duration, optional customization, and availability dates.
4. Once published, the listing cannot be edited; a replacement listing is required for a change.
5. The listed GameVersion is available for student acquisition while the listing is active and published.

### UC-27 — ScholArk employee configures game usage
**Actor:** ScholArk Employee

1. Employee configures the Classroom's course type and language.
2. ScholArk stores `courseType` and `language` on the Classroom, independent of GameVersion capability metadata.
3. Custom content is a future Game Forge capability and is published as a new immutable GameCustomization rather than changing a GameVersion.

### UC-41 — Authorized user creates a classroom game listing
**Actor:** ScholArk Employee

1. Employee selects a Classroom and GameVersion.
2. Employee creates a ClassroomGameListing directly linked to both.
3. Employee sets designated payor, optional student price, informational included quantity, license duration, availability dates, and optional customization.
4. Institution-funded listings have no student price; included quantity is not enforced.
5. Institutional billing and invoicing are outside the MVP.

### UC-42 — Authorized user publishes a classroom game listing
**Actor:** ScholArk Employee / Authorized Instructor

1. Authorized user reviews the ClassroomGameListing's Classroom, GameVersion, language/course-type snapshots, payer, price, duration, and availability terms.
2. ScholArk validates that institution-funded listings have no student price and that any customization belongs to the selected GameVersion.
3. ScholArk publishes the listing.
4. After publication, the listing cannot be changed; the authorized user creates a replacement listing instead.
5. A change to game content requires a new immutable GameVersion.

### UC-43 — Instructor creates a GameCustomization
**Actor:** Instructor / Game Forge

1. Instructor selects a publisher Game Version that supports customization.
2. Instructor adds data-only custom content, such as text or media.
3. Game Forge saves the customization as a draft while `publishedAt` is null.
4. When the customization is approved, Game Forge sets `publishedAt`.
5. A published GameCustomization cannot be edited; changes require a new customization.
6. The customization must be selected by a ClassroomGameListing before students can acquire licenses that include it.

### UC-44 — Authorized ScholArk administrator reviews acquisition reports
**Actor:** ScholArk Administrator

1. Administrator selects a publisher-sales report or institution-license report and may filter both by an inclusive start and end date.
2. Publisher sales are grouped by publisher, game, and currency and include completed paid-acquisition count and recorded paid amount. Institution-funded license activations are reported separately and are not included in paid amounts.
3. Institution reporting is grouped by institution, classroom, and listing and includes codes issued, code redemptions, distinct code redeemers, licenses granted, distinct licensees, and active, scheduled, and expired license counts.
4. Paid acquisitions and granted licenses use acquisition dates; code issuance and redemption counts use their respective recorded dates. License status is evaluated when the report is generated.
5. An informational included-license quantity may be displayed but is not treated as an enforced limit or remaining balance. Institutional billing, invoicing, and revenue are not inferred from code issuance or redemption.
6. The administrator can export the currently selected report and date range as CSV.

---

## 7. Game Catalog & Game Companies

### UC-28 — ScholArk employee adds a game to the catalog
**Actor:** ScholArk Employee

1. Employee adds a new game and its publicly available base Game Versions to the ScholArk catalog.
2. Basic game information is established.
3. If ScholArk portals are to be used, the game's game-play records and game-state records are mapped to ScholArk's generic record structure.

### UC-29 — ScholArk maps a game's records
**Actors:** ScholArk / Game Company

1. A game's game-play and game-state records are identified.
2. Each supported Game Version's records are mapped to a versioned ScholArk generic record structure or an explicitly compatible mapping version.
3. ScholArk uses the mapped records to present metrics and support grading.

### UC-30 — ScholArk sells a game without full ScholArk services
**Actor:** ScholArk

1. A game is added to the ScholArk catalog.
2. The game is sold through ScholArk.
3. ScholArk does not provide all other ScholArk services for that game.

---

## 8. Game Records & Progress

### UC-31 — Game generates game-play records
**Actor:** Game

1. Game play generates records when events or milestones occur.
2. Records can be generated when levels, sub-levels, or other game elements are completed.
3. Each record is associated with the relevant Student Game and source Game Version.
4. Records can be used for grading when eligible under the applicable classroom-association and historical-record policy.

### UC-32 — Game generates game-state records
**Actor:** Game

1. Player exits the game.
2. Game creates a game-state record associated with the relevant Student Game and source Game Version.
3. The record allows the player to re-enter where they left off during a later compatible game session, subject to the approved cross-version state policy.

### UC-33 — ScholArk maps game records
**Actors:** ScholArk / Game Company

1. A game's internal structure and terminology are identified.
2. Its game-play records and game-state records are mapped using the mapping version applicable to their source Game Version.
3. ScholArk uses the mapping to present game progress and metrics.
4. Instructors can use the resulting information for grading.

### UC-34 — ScholArk presents game metrics
**Actors:** Student / Instructor / Game Company

1. Game-play records are mapped to ScholArk's generic structure.
2. ScholArk uses the records to present metrics about game progress.
3. Metrics can be presented to students, instructors, and game companies.

---

## 9. Game Configuration

### UC-35 — ScholArk maintains game configuration
**Actor:** ScholArk

1. ScholArk maintains configuration files for games.
2. Configuration can contain language.
3. Configuration can contain game type.
4. Configuration can eventually contain custom content.
5. Each configuration revision identifies its applicable Game Version or compatibility range.

### UC-36 — Game retrieves current configuration
**Actor:** Game

1. Student logs into a game.
2. Game checks whether the classroom configuration is current for the launched Game Version.
3. If it is not current, the game uses the latest approved configuration compatible with that Game Version and classroom.

---

## 10. LMS Integration

### UC-37 — ScholArk sends grades to an LMS
**Actors:** ScholArk / LMS

1. ScholArk has student grades.
2. ScholArk integrates with an LMS such as Canvas, Blackboard, or Moodle.
3. ScholArk sends grades directly to the LMS.

### UC-38 — Instructor exports an LMS grade file for a classroom
**Actor:** Instructor

1. Instructor opens a classroom they are authorized to access.
2. Instructor initiates a grade-file export and selects an available LMS format when more than one format is supported.
3. ScholArk generates the file using the selected format and includes only the applicable students and grades for that classroom.
4. Instructor downloads the generated file.
5. The Instructor or institution uploads the file to the LMS or uses it for manual grade entry.