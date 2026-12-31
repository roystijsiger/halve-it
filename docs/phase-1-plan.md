# DartLab Phase 1 implementation plan

## Existing architecture

DartLab is an offline-capable Cordova application with a plain JavaScript web/PWA
frontend. It has no frontend framework, module bundler, or TypeScript build. The
browser and Android WebView load scripts directly from `www`. Game rules live
primarily in `game.js`, `x01.js`, and `pro-practice.js`; the checkout trainer
keeps its own short-lived counters. Player names, input preferences, caller
settings, Half-It/X01 visits, and Half-It highscores currently use separate
`localStorage` keys. Statistics are a synchronous projection over stored visits.
X01 and Half-It record visits; Practice Like a Pro and Checkout Trainer do not
currently save completed results.

## Persistence decision

Use the browser's native IndexedDB in both the PWA and Cordova WebView. It
supports asynchronous transactions, structured records, schema upgrades, and
offline use without a backend, external service, or package dependency. Keep the
database implementation in a standalone repository module and keep game rules
independent of IndexedDB. Domain records use serializable JSON-compatible
values and globally unique IDs. JSDoc contracts provide strong editor checking
without introducing a TypeScript compiler or bundler.

## Planned phases

1. **Architecture and scope** — map current code and persistence, choose a
   compatible database, identify legacy data and state unknowns explicitly.
2. **Domain foundation** — define shared player/session/participant/result,
   set/leg/visit/dart/highscore contracts; add an idempotent typed event bus and
   versioned IndexedDB stores/migrations.
3. **Profiles and portability** — implement local profile CRUD, legacy-name
   mapping, versioned validated export/import, and guarded replacement.
4. **Game integration** — register lifecycle and scoring events from existing
   modes, preserve actual dart detail versus visit-only totals, and derive
   statistics from the shared records without changing game rules.
5. **Verification and documentation** — add focused tests, run regression tests,
   document the schema/events/migration guarantees and update this checklist.

## Migration policy and constraints

- Legacy `localStorage` remains untouched until its records have been validated
  and copied in one idempotent database transaction.
- Existing visit records do not prove whether a match was completed or
  abandoned; migrated sessions must retain that uncertainty instead of
  fabricating a lifecycle result.
- Visit-only input stays visit-only. Migration and statistics must never infer
  dart labels, checkout routes, or dart accuracy from a total score.
- The current UI and synchronous rule engines are retained. Database calls are
  asynchronous at persistence boundaries; they must not delay or alter scoring.
- Profile-to-history association is exact only when a stored legacy name can be
  matched. Ambiguous or missing identities remain explicitly unresolved.

## Verification checklist

- [x] Versioned schema opens and upgrades safely.
- [x] Legacy player names, visits, highscores, caller setting, and input-mode
  preferences migrate without deleting source data or duplicating records.
- [x] Player CRUD and guest participation work offline.
- [x] Game sessions, participants, results, visits, throws, and lifecycle events
  have stable IDs and timestamps.
- [x] Undo/correction events do not double-count statistics.
- [x] Individual-dart and total-score input remain distinguishable.
- [x] Active games in all four modes checkpoint and can be resumed or explicitly
  marked abandoned without a database schema upgrade.
- [x] Browser smoke-tested reload/resume for partial X01 and Half-It input,
  Pro Practice progress, and an answered Checkout Trainer question.
- [x] Export/import validate format versions and require confirmation before
  replacing local data.
- [x] X01, Half-It, Practice Like a Pro, Checkout Trainer, and current tests
  remain functional.
- [x] Architecture, schema, event, migration, limitations, and Phase 2 notes are
  documented.
