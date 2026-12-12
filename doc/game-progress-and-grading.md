# Game progress and grading

## Model

The examples below are representative JSON shapes; IDs and timestamps are illustrative.

### `GameVersion.progressStructure`

**Purpose:** Defines the versioned progress contract for a game build, including hierarchical sections and the metrics reported for each section. A metric is gradeable when it declares `pointsPossible`; metrics without it are reported but excluded from points grading.

```json
{
  "schemaVersion": 1,
  "sectionList": [
    {
      "sectionIndex": "0",
      "label": "Level 1",
      "metricList": [
        { "key": "points", "label": "Points", "pointsPossible": 24 },
        { "key": "bonusPoints", "label": "Bonus points" },
        { "key": "timeSpentSeconds", "label": "Time spent (seconds)" }
      ]
    },
    {
      "sectionIndex": "0.0",
      "label": "Opening puzzle",
      "metricList": [
        { "key": "points", "label": "Points", "pointsPossible": 10 },
        { "key": "bonusPoints", "label": "Bonus points" },
        { "key": "hintsUsed", "label": "Hints used" }
      ]
    },
    {
      "sectionIndex": "0.2",
      "label": "Memory challenge",
      "metricList": [
        { "key": "points", "label": "Points", "pointsPossible": 14 },
        { "key": "accuracy", "label": "Accuracy", "pointsPossible": 20 },
        { "key": "bonusPoints", "label": "Bonus points" }
      ]
    },
    {
      "sectionIndex": "1",
      "label": "Mission 2",
      "metricList": [
        { "key": "points", "label": "Points", "pointsPossible": 30 },
        { "key": "bonusPoints", "label": "Bonus points" },
        { "key": "completedObjectives", "label": "Objectives completed" }
      ]
    }
  ]
}
```

This illustrates the structure properties: `schemaVersion`, `sectionList`, hierarchical `sectionIndex`, section `label`, and each section's `metricList`. Every metric has a `key` and `label`; `pointsPossible` is optional and determines whether it participates in points grading.

### `GameProgressSnapshot`

**Purpose:** Stores the latest progress reported for a game license, with an optional summary and per-section progress. There is at most one current snapshot per license.

```json
{
  "id": "snapshot-123",
  "gameLicenseId": "license-456",
  "schemaVersion": 1,
  "content": {
    "summary": {
      "playTimeSeconds": 420,
      "sessionCount": 2,
      "completionPercent": 100,
      "completed": true,
      "metrics": { "totalScore": 80 }
    },
    "sectionList": [
      {
        "sectionIndex": "0",
        "metrics": { "score": 80 },
        "completionPercent": 100,
        "completed": true
      },
      {
        "sectionIndex": "0.1",
        "metrics": { "accuracy": 16 },
        "completionPercent": 100,
        "completed": true
      }
    ]
  },
  "updatedAt": "2026-11-05T12:30:00.000Z"
}
```

### `SectionGameGradingRule`

**Purpose:** Stores a revisioned grading configuration for a section game listing. The rule selects the progress schema and grading method, the sections to use, and the maximum score.

```json
{
  "id": "rule-789",
  "sectionGameListingId": "listing-234",
  "createdByUserId": "user-567",
  "revision": 2,
  "config": {
    "schemaVersion": 1,
    "progressSchemaVersion": 1,
    "method": "points",
    "sectionIndexList": ["0"],
    "scoreMaximum": 100
  },
  "createdAt": "2026-10-30T09:00:00.000Z"
}
```

For completion-threshold grading, the `config` instead uses `method: "completion_threshold"` and sets `completionThresholdPercent`, for example:

```json
{
  "schemaVersion": 1,
  "progressSchemaVersion": 1,
  "method": "completion_threshold",
  "sectionIndexList": [],
  "scoreMaximum": 100,
  "completionThresholdPercent": 80
}
```

### `GameGradeResult`

**Purpose:** Persists a calculated grade for a particular license, rule revision, and source progress snapshot. The source hash identifies the exact progress used, avoiding duplicate results for the same inputs.

```json
{
  "id": "grade-890",
  "gameLicenseId": "license-456",
  "gradingRuleId": "rule-789",
  "progressSnapshotId": "snapshot-123",
  "sourceProgressUpdatedAt": "2026-11-05T12:30:00.000Z",
  "sourceProgressHash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "sourceProgressContent": {
    "summary": { "completionPercent": 100, "completed": true },
    "sectionList": [{ "sectionIndex": "0", "metrics": { "score": 80 } }]
  },
  "content": {
    "scoreGiven": 80,
    "scoreMaximum": 100,
    "percentage": 80,
    "activityProgress": "completed",
    "gradingProgress": "fully_graded",
    "sectionResultList": [
      {
        "sectionIndex": "0",
        "label": "Mission 1",
        "points": 80,
        "pointsPossible": 100,
        "percentage": 80
      }
    ]
  },
  "createdAt": "2026-11-05T12:30:01.000Z"
}
```

The main relationships are:

```text
GameVersion 1 ── 0..1 progressStructure
GameLicense 1 ── 0..1 GameProgressSnapshot
SectionGameListing 1 ── many SectionGameGradingRule revisions
GameLicense 1 ── many GameGradeResult snapshots
GameGradeResult ── one SectionGameGradingRule
GameGradeResult ── one GameProgressSnapshot
```

`GameProgressStructure` defines a positive schema version and a list of sections. Section indexes must be unique and hierarchical parents must exist. Each section defines unique metrics; metrics with `pointsPossible` participate in points grading. The API validates submitted schema versions, section indexes, and metric keys against the structure configured on the license's game version.

## How progress flows

1. A game version's progress structure is returned with the authenticated game-session configuration.
2. The game reports a progress snapshot for its license. The API validates it and upserts the latest snapshot for that license.
3. After saving progress, the API attempts to calculate a grade for section licenses. Non-section licenses do not have a section grading rule and are not graded.
4. Student library responses expose progress, the version's progress structure, and the applicable grade result. Instructor responses include student progress and grades.

## Grade calculation

Rules support three methods:

- **Points:** For every selected section, sum the submitted values of metrics that define `pointsPossible`. Combine the selected sections, then calculate:

  ```text
  percentage = total points / total possible points × 100
  scoreGiven = percentage / 100 × scoreMaximum
  ```

  The result is `fully_graded` when the activity is complete and `pending` while it is still in progress. Missing required progress data leaves the grade `not_ready`. Incompatible schema/rule combinations are marked `incompatible`; points rules must select at least one section, and cannot select a parent section and one of its descendants together.

- **Points for completed levels:** Assign a point value to each selected level. A completed level earns its configured points. At the cutoff, the grade retains all points earned from eligible progress.

- **Completion threshold:** Compare `completionPercent` with the configured threshold. Once the activity is considered complete, award `scoreMaximum` if the threshold is met, otherwise award zero; `percentage` is the awarded score divided by the maximum score. If completion is not reported and the threshold has not been reached, the activity remains in progress and the grade is pending.

Optional inclusive score ranges map awarded points to a letter grade or pass/fail independently. The student and instructor portals display a live grade before the cutoff. Grades are calculated and stored by a background job after the listing cutoff. The job uses the last eligible progress snapshot. The first progress save after cutoff preserves the earlier snapshot, so later gameplay remains separate from grading. Instructors may change the listing's grading option at any time. A change after cutoff queues recalculation from the same cutoff progress and replaces the stored scores.

## ARTe: Mecenas engine integration

Mecenas 2.0 uses progress schema 2. Section indexes `0` through `3` identify Levels 1 through 4 and `4` identifies the tutorial. The engine starts with the tutorial and Level 1 playable, unlocks the following level on a win, and initializes it from the preceding win's metrics and tags or an engine-defined default save. The instructor can include the tutorial in an assignment by selecting it.

Send `PUT /api/v1/game/progress` after a win, with `schemaVersion: 2` and a section entry such as `{"sectionIndex":"0","completed":true,"completionPercent":100,"metrics":{"powerScore":2400,"turns":21}}`. The engine computes the power score using the formula shipped with that game version. Only a won section may submit a power score. The portal accumulates reported wins across saves within a license and retains the best winning score per level. The engine supplies any whole-game summary.

A completion-threshold rule with a level selection computes completion as won levels divided by selected levels. Meeting the threshold earns full credit. Below-threshold work remains pending until the listing deadline, when it earns zero based on progress accepted by the deadline. With an empty selection the rule continues to use the whole-game summary. Points grading remains available for games with bounded assessment metrics.

For remote saves, the game owns the versioned JSON stored by `GET` and `PUT /api/v1/game/state`. Store up to three save files in that document. Each file has a stable ID, last-played time, completed-level states, Codex state, and at most one quick-save. A quick-save includes the current turn, metric values, tags, shown messages, and the remaining message queue in its original sorted order. Pass the server's last `savedAt` as `expectedSavedAt` when writing state, or pass `null` when creating a save document. On HTTP 409, reload the current document and reconcile changes before retrying. The state payload limit is 1 MiB.

Send gameplay telemetry to `POST /api/v1/game/events` with `eventId`, `eventType`, `schemaVersion`, `occurredAt`, and `payload`. Reuse the same event ID on retries. Include `saveFileId` for save-specific activity and `levelAttemptId` and `sectionIndex` for level-specific activity. Event payload fields for the new engine integration are listed below.

| Event types | Payload fields in addition to the applicable identifiers |
| --- | --- |
| `session.start`, `session.leave`, `session.resume` | `sessionId` |
| `level.start` | — |
| `level.complete` | `outcome` (win or loss), `loseCondition` on loss, including time expiry |
| `turn.start` | `turnNumber` |
| `turn.end` | `turnNumber`, `metrics`, `tags` |
| `message.shown`, `message.intel_revealed` | `messageId` |
| `message.response`, `message.art_choice` | `messageId` and `responseId` or `artworkId`, respectively |
| `market.buy`, `market.sell` | `metricKey`, `quantity` |
| `codex.open`, `codex.close` | — |

The game publishes state, telemetry, and progress through their respective endpoints. The portal grades the submitted progress snapshot. Enable schema 2 on a deployed build in coordination with the engine's schema 2 progress reporting.

### Mapping gameplay events to progress

In Admin, use the game version’s event-to-progress mappings to select an event type and event schema version, a configured progress section, and the fields to read from the payload. This example marks Level 1 complete on a win and keeps its highest reported score.

```json
[
  {
    "eventType": "level.complete",
    "eventSchemaVersion": 1,
    "sectionIndex": "0",
    "sectionPath": "sectionIndex",
    "matchPath": "outcome",
    "matchValue": "win",
    "complete": true,
    "metrics": [{ "key": "score", "path": "metrics.score", "aggregate": "maximum" }]
  }
]
```

The target metric must exist in the progress structure. Use `latest` to replace a value on each accepted event. Event retries reuse the same event ID. The existing Mecenas snapshot behavior remains available for versions without mappings.

### Publishing a grading rule

Each listing has one grading option. Saving changes updates that option in place.
