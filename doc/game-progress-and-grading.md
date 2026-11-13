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

### `ClassroomGameGradingRule`

**Purpose:** Stores a revisioned grading configuration for a classroom game listing. The rule selects the progress schema and grading method, the sections to use, and the maximum score.

```json
{
  "id": "rule-789",
  "classroomGameListingId": "listing-234",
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
ClassroomGameListing 1 ── many ClassroomGameGradingRule revisions
GameLicense 1 ── many GameGradeResult snapshots
GameGradeResult ── one ClassroomGameGradingRule
GameGradeResult ── one GameProgressSnapshot
```

`GameProgressStructure` defines a positive schema version and a list of sections. Section indexes must be unique and hierarchical parents must exist. Each section defines unique metrics; metrics with `pointsPossible` participate in points grading. The API validates submitted schema versions, section indexes, and metric keys against the structure configured on the license's game version.

## How progress flows

1. A game version's progress structure is returned with the authenticated game-session configuration.
2. The game reports a progress snapshot for its license. The API validates it and upserts the latest snapshot for that license.
3. After saving progress, the API attempts to calculate a grade for classroom licenses. Non-classroom licenses do not have a classroom grading rule and are not graded.
4. Student library responses expose progress, the version's progress structure, and the applicable grade result. Instructor responses include student progress and grades.

## Grade calculation

Rules support two methods:

- **Points:** For every selected section, sum the submitted values of metrics that define `pointsPossible`. Combine the selected sections, then calculate:

  ```text
  percentage = total points / total possible points × 100
  scoreGiven = percentage / 100 × scoreMaximum
  ```

  The result is `fully_graded` when the activity is complete and `pending` while it is still in progress. Missing required progress data leaves the grade `not_ready`. Incompatible schema/rule combinations are marked `incompatible`; points rules must select at least one section, and cannot select a parent section and one of its descendants together.

- **Completion threshold:** Compare `completionPercent` with the configured threshold. Once the activity is considered complete, award `scoreMaximum` if the threshold is met, otherwise award zero; `percentage` is the awarded score divided by the maximum score. If completion is not reported and the threshold has not been reached, the activity remains in progress and the grade is pending.

Grade results retain the source progress hash, content, and timestamp. While a classroom listing is active, the instructor view uses a grade matching the current progress snapshot. At listing expiry, progress updated after the listing end is excluded and the result is frozen to eligible progress at or before expiry. The latest grading-rule revision created by the listing end is the effective rule; grading rules cannot be changed after expiry.
