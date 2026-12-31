# Phase 4 implementation checklist

- [ ] Shared difficulty: presets, per-player persisted recommendations and fixed session configurations are connected to Survival, Boss Battle, Tower Climb, Combo Rush, Sniper, Treasure Hunt and Time Attack; integrate applicable remaining games
- [ ] Stage A: Bob's 27, Around the Clock, Catch 40, 121 Challenge, JDC Challenge and Scoring Challenge are available via the existing practice engine; complete remaining game-specific integration
- [ ] Stage B: all eight arcade games are implemented; balance and final integration remain
- [x] Stage C: adaptive X01 opponents and Ghost Player
- [ ] Stage D: game-specific progression, comparable records, statistics and final integration

Bob's 27 is available from Training and Practice Like a Pro. Its standard
rules use 27 starting points and stop at zero or below; the optional practice
variant continues until DBull. Other start scores are practice variants.
Completed results store the starting score, variant, number of darts, doubles
hit and last completed target. Personal records are separated by start score
and continuation rule; the standard full exercise also contributes to the
Bob's 27 achievement series. Sessions started before these fields existed may
not have enough information for these records.

Around the Clock supports any segment, singles, doubles or triples, a chosen
number of hits per target, optional dart and time limits and an optional
bullseye finish. The bullseye also requires the chosen number of hits. The
result records elapsed time, darts and hits per target, accuracy inputs and
whether all targets were completed. The results screen shows the target with
the most misses. Completed exercises have a fewest-darts record separated by
all rule settings; reaching a limit without completing the targets does not
create such a record. Sessions use the existing `pro-practice` storage and
progression path. Adaptive presets, dedicated achievements and missions, and
a compact no-scroll gameplay layout are not yet integrated for this exercise.

Catch 40 implements the full 61–100 exercise with two three-dart visits per
target, standard double-out and bust rules, and the specified 99 bonus. A
bust ends the current visit; scoring counts the darts actually thrown.
Results store each attempt and a standard-rules personal best is awarded only
after all 40 targets. Sessions use the existing `pro-practice` storage and
progression path; dedicated achievements and missions remain outstanding.

121 Challenge extends the shared double-out practice logic with a configurable
start, goal, dart limit and attempt limit. A checkout within three actually
thrown darts locks the minimum; failed attempts return to that minimum. The
session ends at the goal or attempt limit, with attempts and highest checkout
stored in the result. Records are separated by all four configuration values.
The existing multiplayer 121 Banker exercise retains its original behavior.

JDC Challenge follows the specified 54-dart ruleset: Shanghai 10–15, one dart
per double and bullseye, then Shanghai 16–20. Results store each stage score
and Shanghai bonuses; records apply only to this exact ruleset. Dedicated
achievements and missions remain outstanding.

Scoring Challenge supports 30, 60 or 100 darts and all segments, 20s, 19s or
a random target per visit. Random targets are fixed at session start and
survive undo and resume. Results retain visit scores, partial final visits,
target hits and selected random targets. Records are separated by dart count
and target variant. Dedicated achievements and missions remain outstanding.

The shared adaptive recommendation uses the latest 30 eligible completed X01
visits with known scores and dart counts. At least 10 visits and 30 darts are
required; otherwise it recommends Beginner. Busts contribute zero points, and
an existing recommendation can change by at most one preset when the sample
changes. An unchanged sample retains the prior recommendation; previewing it
does not persist it. No XP or player level is used.

X01 supports a local computer opponent with five presets, Adaptive, or custom
settings for target average, triple and double accuracy, single accuracy,
form variation, checkout strategy and preferred double. Adaptive uses the
shared recommendation, fixed at the start of the match. The estimated average
is a target, not a guarantee; double-out attempts and busts affect actual
results. The selected delay is applied per visit. Individual simulated darts
are shown on the scoreboard and obey double-out and bust rules. A pending turn
is cancelled when leaving and is restarted after a checkpoint is resumed.
Bot darts are not stored as human visits or included in human statistics.
Winning against an Advanced or Professional preset contributes to a bot
achievement; Adaptive wins can contribute to bot missions. The presets have
been checked with seeded simulated 501 legs but still need real-world balancing.

Ghost Player replays one of the selected player's own completed, winning X01
legs, with the same 301 or 501 starting score and double-out rules. Only a
single-leg match is offered; the human starts. The original visit scores,
busts and any recorded darts are replayed in order, while total-only visits
remain total-only. Legs with incomplete or inconsistent scores, missing
finishes or ambiguous visit timestamps are omitted rather than guessed.
The replay is captured in the match checkpoint and continues after resuming,
even if the original history is later changed. Replayed visits do not enter
human statistics; beating the ghost contributes to a dedicated achievement.

Survival is available under Arcade with five difficulty presets or Adaptive
selection and configurable starting lives. The selected configuration remains
fixed for the session, while challenges progress according to the game rules.
The game stores checkpoints, actual throws and results, supports undo before
completion, and integrates with progression and variant-separated records.
On compact mobile screens, segment tabs reduce the input to one grid at a
time. Very short viewports can still require vertical scrolling; undo after a
completed game is not available. Adaptive selection is not yet connected to
the other new training game modes.

Boss Battle offers five solo encounters: a number target, a specific double,
a specific triple, a double-out checkout and a target alternating between
single, double and triple. Each round permits three darts; a target boss
attacks after a round containing a miss, while the checkout boss attacks after
an unsuccessful or bust checkout. A hit deals 10, 25 or 40 damage according
to its segment; a completed checkout deals 50. Presets determine player and
boss health, attack damage and checkout difficulty. These values are
centralized in `boss-battle.js`; the chosen configuration stays fixed during
a battle. Actual dart events and boss damage are kept separate.

Boss battles support Adaptive or manual selection, checkpoints, undo before
completion, XP, daily and weekly boss-win missions, win achievements and
fewest-darts records separated by boss and difficulty. Session completion XP
is scaled up to the normal award over 15 recorded darts, limiting rewards
from very short battles. Very short viewports can still require scrolling;
undo after a finished battle is not available. Boss balancing is an initial
configuration and needs playtesting.

Tower Climb supports 10, 25 and 50 floors or an endless tower, with five
manual presets or Adaptive selection. Every floor allows three darts and
cycles through a number, score threshold, two distinct numbers, any double
(including bullseye), and double-out checkout. The challenge tier increases
every five floors and is capped at the highest configured tier. A failed
floor costs one life and is retried; the game ends when all lives are lost or
the fixed tower is completed. Checkpoints preserve the current floor and
partial attempt; undo is available before completion.

Results store the highest floor reached, completed floors, failed challenges,
darts and fixed configuration. Floor records are separated by difficulty and
tower length. XP scales over 15 recorded darts, and achievements and missions
use a single session's highest reached floor. Very short viewports can still
require scrolling; the initial difficulty balance needs playtesting.

Combo Rush offers 10, 20 or 30 rounds, with five difficulty presets or Adaptive.
Each round asks for a number, score threshold, double or triple; higher
presets require more precise targets, fewer darts and longer streaks to build
the multiplier. A successful challenge awards 100 arcade points multiplied
by the current combo, starting at 1x and capped at 5x. A failed challenge
resets the combo, but the game continues until all rounds have been played.
On Professional, a 5x combo requires 13 consecutive successes, so it is only
reachable in the longer variants.

Results store scores, round settings, successes, highest multiplier and longest
streak. Actual dart events are separate from arcade points. Personal records
are separated by difficulty and round count; achievements, missions and scaled
completion XP reuse the existing progression system. Checkpoints and pre-finish
undo are supported. Very short viewports can still require scrolling; the
initial balance needs playtesting.

Sniper offers 10, 20 or 30 precision targets, five manual difficulties or
Adaptive selection. Targets cycle through numbers and exact singles, doubles,
triples or bullseye according to difficulty. The bullseye target requires
DBull; a number target accepts any segment of that number. Each hit advances
immediately and awards 100 arcade points; exhausting the available darts moves
to the next target without points. Actual ordered darts and per-target results
are recorded, and accuracy is derived from hits divided by darts thrown.
Total-score input cannot represent these targets and is not offered for Sniper.

Checkpoints and undo before completion are supported. Completed games award
scaled XP and contribute to missions, perfect-session achievements and records
separated by difficulty and target count. Timed Sniper is not implemented.
Very short viewports can still require scrolling; the initial balance needs
playtesting.

Capture the Board is a local two-player game with a 3, 5 or 7-point capture
threshold. Players alternate three-dart visits. Singles, doubles and triples
contribute 1, 2 and 3 strength respectively to numbers 1–20; bulls and misses
do not affect territory. An opponent's hit first removes the current strength;
at zero the number becomes neutral and any remaining strength starts the
attacker's claim. A number is owned upon reaching the threshold and remains
owned until its strength reaches zero. The compact board shows ownership and
partial claims; a question mark denotes an unfinished claim.

The game can end after 5, 10 or 20 complete rounds, when a player holds 5,
10 or 20 numbers, or when all 20 numbers are owned. Target and full-board
conditions end the game immediately, potentially during a turn. The player
with the most numbers wins; ties are possible. Results, actual darts and progression belong to
each player; records are separated by threshold and end condition. Checkpoints
and undo before completion are supported. Capture the Board has no solo or AI
mode and no adaptive difficulty, because this is a symmetric local contest.
The initial balance and compact layout need further playtesting; very short
viewports can require scrolling.

Treasure Hunt generates distinct hidden numbers once per session and stores
them in checkpoints. Clues reveal either the number or a number range and the
required segment; difficulty controls the number of treasures, starting darts,
clue precision and segment requirements. Hits reveal virtual bonuses in a
fixed cycle: extra score, two darts, a 2x multiplier on the next find, and an
exact clue for the next treasure. The game ends when all treasures are found
or darts run out. Undo restores the previous state without rerolling locations.
Completed searches record discoveries, scores and actual darts, with separate
records by difficulty and progression for each player. Initial balancing needs
playtesting; undo after a completed game is not available.

Time Attack offers 2, 5 or 10 minutes and the shared difficulty presets.
Each exact recorded hit advances the target and awards 100 points; results
keep hits, darts and derived accuracy. The timer can be paused for unhurried
entry and darts can be recorded while paused. A running timer continues across
reloads, while a paused timer remains paused; undo never restores elapsed time.
Results and records are separated by duration and difficulty. These are local,
trust-based scores, not a way to verify throwing speed. The initial target
balance needs playtesting; undo after the timer expires is unavailable.

Practice Like a Pro also has a 121 Banker exercise, but it does not yet meet
every Phase 4 requirement. Other unfinished modes are not advertised as new
standalone games.
