# DartLab Phase 2: offline progression

## Architecture

Progression is a local projection over the existing player profiles, completed
game sessions, visits, recorded dart actions, results, and domain events. The
game controllers remain responsible for game rules; `gamification.js` subscribes
to `game.completed`, `training.completed`, `visit.corrected`, and
`dart.corrected`. It does not infer individual darts from a visit total.

The IndexedDB schema is version 2. Completing or correcting a session commits
all progression changes and a processed-event marker in one read/write
transaction. This makes XP, progress, unlocks, activity, notifications, and
the progression outbox idempotent across retries. Outbox events are written
with the projection and dispatched after commit so future local consumers can
subscribe without changing individual game modes.

## Stored collections

| Collection | Purpose |
|---|---|
| `playerProgress` | Total XP, calculated level, streak dates and equipped cosmetics. |
| `xpTransactions` | Append-only player rewards with source event and reason. |
| `achievementProgress` | Progress and permanent unlock time for each achievement. |
| `missions` | Daily/weekly assignments, eligibility snapshot, progress and completion. |
| `personalRecords` | Current player bests with the source game mode and session. |
| `activityDays` | Local-calendar activity and earned XP totals. |
| `unlockables` | Earned titles and badges; equipped choices stay in player progress. |
| `gamificationSessions` | Validated per-player session facts used for projections and corrections. |
| `processedGamificationEvents` | Idempotency markers for completed/corrected domain events. |
| `progressionOutbox` | Durable progression events awaiting dispatch. |
| `gamificationNotifications` | Persistent per-player post-session summaries. |

All records are JSON-serializable and keyed with stable IDs. Deleting a player
removes that player's progression data while retaining the existing behavior of
preserving anonymized game history.

## XP and levels

Base completion XP is configured per game mode: X01 30, Half-It 25, Practice
Like a Pro 20, and Checkout Trainer 15. Mission rewards add their configured
amount plus a 35 XP completion bonus. Achievements, improved records, and
one-time streak milestones have separately configured rewards. A completed
session can earn its base reward only once; abandoned sessions do not earn it.
There is no level cap.

The level curve is configurable in `gamification-config.js`: each next level
requires `round(100 * 1.12^(level - 1))` XP. The XP ledger is the audit trail;
the displayed level and progress bar are derived from the total.

## Achievements and missions

The catalog contains 50 achievements across games, scoring, X01, Half-It,
recorded dart detail, consistency, missions, and records. Progress is attached
to a player and unlocks are permanent. The catalog contains 15 daily and 15
weekly mission templates; three of each are assigned per player and period.
Assignments are deterministic for the player and local calendar period, and
completed assignments remain in history.

Mission selection respects available evidence: double/triple missions are not
assigned until the player has individually recorded such darts. Numeric goals
start at 60% for fewer than five completed sessions or when recent visit
averages are below 35, 80% for five through nineteen sessions or averages
below 50, and 100% otherwise. Some high-score missions are deferred for new
players; a 140+ mission can use a 100+ threshold until that player has recorded
a 100-point visit, and 180 missions require a previously recorded 140+ visit.

## Streaks, records, and cosmetics

Training streaks use the device's local calendar date and only advance when a
session completes. Repeating a session on the same date does not extend a
streak. A missed day is applied when a later session completes, so an
unfinished current day does not reset a streak prematurely. Activity tiles use
the same local date.

Records include highest visit score, highest X01 checkout, best Half-It score,
and most doubles in a session. Corrections rebuild those projections from the
eligible completed sessions. Fifteen cosmetic titles and badges can be earned
from levels, achievements, and streaks; players can equip or unequip an earned
title and badge from the progress dashboard.

Notifications are persisted and can be disabled in the dashboard. They are
shown after a completed or corrected session, never during an active visit.
Progression events include `xp.awarded`, `player.leveled_up`,
`achievement.unlocked`, `mission.completed`, `personal_record.improved`,
`streak.milestone`, and `unlockable.unlocked`.

## Corrections and migration

A correction recalculates locked achievement and active mission progress,
personal records, and activity counts from the corrected visit/action data.
Previously earned XP and unlocked achievements are never removed. If corrected
final data newly meets an achievement or mission goal, its reward is granted
once against the correction event.

The database upgrade creates the new stores without rewriting existing
sessions. On first enable, DartLab records a rollout timestamp and processes
only completed sessions from that point forward for ordinary progression. It
does not award retroactive XP or ordinary achievements.

Career shirt achievements are an exception: their zero-XP progress is
reconstructed from completed, player-linked sessions, including earlier
history, and existing corresponding achievements remain eligible. Only
recorded individual darts count for bullseyes, T20, Shanghai, a verified
170 checkout, and a nine-dart 501 leg. A nine-darter must have three complete
visits, a continuous 501-to-zero score and a double finish. The Oche Club
streak uses completed Practice Like a Pro and Checkout Trainer sessions on
consecutive local dates, not the general activity streak. Corrections can
change locked progress; already unlocked achievements remain permanent.

Backup exports use version 2 and include all progression collections. A
version 1 backup is accepted and upgraded in memory with empty Phase 2
collections before restore. Restoring still requires explicit confirmation.

## Known limitations and next steps

- Checkout Trainer persists aggregate answers, not hypothetical dart routes.
- Mission difficulty adapts to session history and recorded scoring evidence;
  it is not yet personalized from a statistical model or coaching engine.
- Activity is based on completed sessions; starting and abandoning a game does
  not extend a streak or earn completion XP.
- Progress remains local to this device. There is no login, remote service, or
  synchronization conflict policy.
- A future phase can add a unified game-history screen, richer per-mode
  statistics, optional cloud sync, and achievements/missions authoring tools.
