# DartLab Phase 1 architecture

## Runtime and persistence choice

DartLab is plain JavaScript served directly to the browser by both the PWA and
Cordova. It has no bundler, TypeScript compiler, backend, or server-side
database. Phase 1 uses native IndexedDB so the same asynchronous, offline
database runs in a browser and Android WebView without adding a runtime
dependency. Shared record contracts are JSDoc typedefs in `www/js/domain.js`;
game rules remain in their existing game controllers.

`www/js/database.js` owns IndexedDB and the transaction boundary. It opens
`dartlab-local` at schema version 2, creates missing stores and indexes during
`onupgradeneeded`, and provides asynchronous CRUD and lifecycle operations.
`www/js/statistics.js` is a synchronous in-memory statistics projection backed
by asynchronous IndexedDB writes. The projection is loaded before the UI is
initialized. Persistence failures are logged and shown to the user.

## Schema version 2

All stores except `settings` use `id` as their key path; `events` use
`eventId`, and `settings` use `key`.

| Store | Purpose and important fields |
|---|---|
| `players` | Local profiles: `id`, `displayName`, optional `avatar`, `kind`, `createdAt`, `updatedAt`. |
| `gameSessions` | Mode, lifecycle status, start/update/completion timestamps, serializable game metadata. Statuses include `active`, `completed`, `abandoned`, and `legacy`. |
| `gameParticipants` | Session/player association, participant role and order, display name at play time. |
| `gameResults` | Per-player rank, score, win state, and game-specific result data. |
| `sets` | X01 set number, lifecycle, winner and metadata. |
| `legs` | X01 leg number, parent set, winner and metadata. |
| `visits` | Existing game-specific visit fields plus session/player IDs, score source, optional known dart count, detail level and timestamp. |
| `dartThrows` | Individual recorded darts normalized by visit, with order, label/segment, score, coordinates and source. |
| `highscores` | Player-linked Half-It records and recorded timestamp. |
| `events` | Durable, uniquely keyed domain events with session ID, type, time and payload. |
| `settings` | Caller preference, player input-mode settings and migration marker. |
| `playerProgress` | Per-player total XP, level, streak and equipped cosmetics. |
| `xpTransactions` | Append-only, event-deduplicated XP reward ledger. |
| `achievementProgress` | Per-player achievement progress and permanent unlock time. |
| `missions` | Versioned daily and weekly assignments with progress and completion state. |
| `personalRecords` | Current best records, linked to the source session. |
| `activityDays` | Local-date activity summaries for the calendar. |
| `unlockables` | Per-player unlocked titles and badges. |
| `gamificationSessions` | Completed-session projections used for progression and corrections. |
| `processedGamificationEvents` | Idempotency markers for completion and correction events. |
| `progressionOutbox` | Durable, retryable progression events for future subscribers. |
| `gamificationNotifications` | Persistent per-player post-session notifications. |

IDs are UUIDs generated with the Web Crypto API. If a secure random generator
is unavailable, creation fails explicitly instead of producing weak IDs.
Records are JSON-compatible to keep backup and later transport straightforward.
Active sessions also carry a versioned `checkpoint` record on their session
object. This uses the existing session store, so checkpoint support does not
require a database schema upgrade. Checkpoints are removed atomically when a
session completes or is explicitly abandoned.

## Domain data and input detail

The shared contracts cover `Player`, `GameSession`, `GameParticipant`,
`GameResult`, `Set`, `Leg`, `Visit`, `DartThrow`, and `Highscore`. Each visit
retains the existing `detail` distinction:

- `darts`: individually entered darts only; missing positions are not filled in.
- `partial`: some individual darts are known and the rest remain unknown.
- `visit`: only the entered visit total is known; the dart list is empty.

`scoreSource` is `recorded`, `derived`, or `unknown`. Current game input marks
player-entered scores as recorded and does not derive dart hits from totals.
Unknown visit dart count is stored as `null`. Heatmap and accuracy statistics
use only recorded dart details and known target flags.

## Domain events

`www/js/event-bus.js` validates event names against the shared event type list,
persists events before dispatch, and rejects duplicate event IDs. The event
contract includes `game.started`, `visit.completed`, `visit.corrected`, `dart.thrown`,
`dart.corrected`, `leg.completed`, `set.completed`, `game.completed`,
`game.abandoned`, and `training.completed`, plus progression events such as
`xp.awarded`, `achievement.unlocked`, `mission.completed`, and
`personal_record.improved`.

X01 records visits, legs, sets, match results and lifecycle events. Half-It
records individual visits and final per-player scores/highscores. Practice Like
a Pro records actual dart actions, undo corrections and its final training
result. Checkout Trainer records a player-linked training session and its
aggregate result; hypothetical checkout answers are not persisted as actual
dart throws. The event log is durable and visit corrections replace the current
statistics projection while preserving the prior visit in the correction
event.

## Resumable sessions

Half-It, X01, Practice Like a Pro, and Checkout Trainer save a JSON-compatible
checkpoint after gameplay changes. The game-selection screen lists active
sessions and offers resume or explicit abandonment. Restoring validates the
checkpoint version and the mode-specific state before showing the game. Timed
Practice Like a Pro exercises retain their absolute deadline, so elapsed time
continues while the app is closed. Older active sessions without a checkpoint
remain visible as non-resumable and can be marked abandoned by the player.

## Profiles and migration

The player manager supports creating, editing and deleting local profiles,
optional avatar URLs, guest profiles for default player names, and profile
selection in existing game setup fields. Deleting a profile detaches the
profile ID from past records but preserves the display name captured at play
time.

On first open, `migrateLegacy` reads and validates these existing
`localStorage` keys: `halfItPlayerNames`, `halfItStatistics`,
`halfItHighscores`, `halfItPlayerInputModes`, and `callerSoundEnabled`. It
imports names, visit history, highscores and settings in one IndexedDB
transaction, marks the migration in `settings`, and leaves the source keys
untouched. Subsequent opens see the marker and do not duplicate records.
Malformed or unsupported legacy formats stop startup with an explicit error;
they are not overwritten. Legacy visits are grouped into `legacy` sessions
because their original data does not reliably say whether a whole match was
completed or abandoned. Older versions did not persist Pro Practice or
Checkout Trainer results, so there is no reliable history to migrate for those
modes.

## Backup and restore

`www/js/backup.js` exports the full database as
`{ format: "dartlab-backup", version: 2, exportedAt, data }`. Import validates
the version, collection keys, record identifiers, and session/profile
references before starting a replacement transaction. The UI limits files to
20 MB and asks for explicit confirmation before replacing local data. A
successful import also sets the migration marker, preventing retained legacy
keys from being imported over the restored database on the next launch.
Version 1 backups are upgraded in memory with empty progression collections
before validation and restore.

## Known limitations

- Checkout Trainer currently stores aggregate correct/question/streak results,
  not individual hypothetical routes. Practice Like a Pro action events are
  stored and used only for progression when their actual dart actions are
  recorded.
- Player avatars are stored as optional URLs but are not displayed in the UI.
- The current statistics UI still focuses on Half-It and X01; additional
  mode-specific statistics should be derived from the shared results/events in
  a later phase.
- There is no account, network, synchronization, or remote database layer.
  Future synchronization should consume stable local IDs and serialized event
  records through a separate adapter.

Recommended next steps are a general game-history view, additional
mode-specific statistics, and an opt-in synchronization design only after
conflict and privacy behavior is specified. Phase 2 progression details are in
[phase-2-progression.md](./phase-2-progression.md).
