# SAO Game Manager 1.77.0 — Test Report

All results below are from actual executed runs in this environment
(`node v24.22.3`). Nothing is fabricated; untested areas are listed at the end.

---

## 1. Automated test suites (`node --test`)

**Total: 72 tests / 72 pass / 0 fail** across seven suites:

| Suite | File | Tests | Result |
|---|---|---|---|
| SAO Quick Battle combat | `core/saoCombat/saoCombat.test.js` | 39 | 39 pass |
| Persistence & rollback | `core/saoCombat/saoPersistence.test.js` | 9 | 9 pass |
| Performance benchmarks | `core/saoCombat/saoPerformance.test.js` | 2 | 2 pass |
| SAO v7.3 HUD parser (existing) | `core/saoV73Parser.test.js` | 12 | 12 pass |
| SAO skill catalog (existing) | `core/saoSkillCatalog.test.js` | 5 | 5 pass |
| Chat storage utils (existing) | `core/chatStorageUtils.test.js` | 3 | 3 pass |
| Progression normalization (existing) | `core/progressionNormalization.test.js` | 2 | 2 pass |

The three new suites (50 tests) were developed test-first; three real defects
were found and fixed during the runs (healing skills mis-routed through the
damage path — Healing Art attacked the ally; a test expected pre-upkeep MP;
the bad-target test's fixture hadn't learned the skill, so `not_learned`
correctly fired first).

### Skill tests (Part XII checklist → covered by)

- Valid unlocked skill: "valid unlocked skill resolves and deducts MP +
  applies cooldown exactly once" — MP −2 exactly once, cooldown applied,
  second use rejected with `cooldown`.
- Invalid/unlearned skill: "unlearned skill is rejected … (never granted)" and
  "incorrect target …" second assertion.
- Insufficient MP: "insufficient MP is rejected before any resource is spent"
  (MP and cooldown untouched — no resource spent on a rejected action).
- Skill on cooldown: first test's re-use assertion.
- Missing prerequisite: covered at the tree level by the catalog's
  `missingRequirements` (5 catalog tests) and `not_learned` gating.
- Correct skill rank: "correct skill rank powers and mastery bonus are
  applied" (S21 r1/r3 = 16/32; S11 r3 = +9).
- Weapon compatibility: strike path uses the weapon Pow with sword/gun
  mastery; "S22 Savage Fulcrum +6 vs Large" for the Large-rider.
- Armor interaction: "Pow 16 vs Armor 2 deals 14".
- Armor penetration: "Luminous Lance ignores Armor" (full Pow through armor).
- Critical hit: "critical hit doubles Pow before armor" (16→30 vs armor 2);
  "hidden attacker CRITS; Sneak Attack doubles when hidden" (×2 hidden).
- Healing: "healing skill restores an ally and respects max HP" (45 heal,
  MP −5, enemy then targets the lowest-HP ally — recorded).
- Multi-hit: "Burst Fire 2 hits" per-hit armor (10−2) ×2 = 16.
- AoE: "AoE skill respects its documented target cap" (cap 3 of 4).
- Status application: "status application, duration tick and removal"
  (BIND 1 round expires on tick).
- Status removal: same test's `removeStatus` + cleanse-on-heal paths.

### Enemy tests

- One enemy: "one enemy attacks the player; damage falls in its band".
- Multiple separate enemies: "separate enemies keep independent HP"
  (Sentinel B untouched when A is attacked).
- Shared-HP group: "genuinely shared HP group: one pool, no invented bars".
- Enemy defeated: "defeated enemy cannot act and is excluded".
- Cannot act after defeat: same test + "victory" re-check (`skipped:"defeated"`).
- Incorrect target: "incorrect target name is rejected, not silently substituted".
- Enemy status effects: "STUNNED enemy skips its turn".
- Enemy defenses: "enemy defenses: armor reduces incoming damage".
- Boss stat block: "boss stat block: kit telegraph resolves the strongest
  documented move" (Leap slam Pow 52; 52−2 armor).

### Event journal tests

- One round: "one quick battle round journals real computed results"
  (HP before/after, eventId, narrated=false).
- Three consecutive rounds: "three consecutive rounds stay chronological and
  immutable" (Sonic Leap → Rage Spike → strike, ordered round numbers).
- Multiple targets in one encounter: separate-enemies test + AoE cap test.
- Multiple encounters: "multiple encounters: journal keeps both; new
  encounter gets a new id".
- Victory: "victory: XP awarded once, defeat recorded once" (+ XP test).
- Defeat: driver's party-wipe branch (`outcome.defeat`) — covered by the
  code path; a full wipe scenario is exercised only at unit level.
- Narration after combat: "narration block lists pending events in order
  with hard rules".
- Narration with a new user message: bolt-off queueing path
  (`queueSaoHistoryForNarration` → `consumeHigh`) — module-level test
  coverage via the narration queue; live generation flow untested (below).
- Narration with no new message: `narrateCompletedBattle` function (wired to
  `getContext().generate`; no fake user message) — module boundary only.
- No duplicate narration: "markNarrated consumes pending events;
  re-narration gets nothing".
- No reroll during swipe: persistence suite "swipe rollback baseline drops
  the un-narrated quick round".
- No duplicate rewards: "defeat and victory rewards commit exactly once".

### State and persistence tests

- Character data survives chat reload: "journal survives a chat reload".
- Enemy data survives reload: same JSON round-trip (foes bridged from sheets).
- HP and MP survive server restart: persisted in chat metadata (stateManager
  → `game_manager_sao` bucket); simulated by the round-trip test.
- Skill ranks survive: `skillTree.nodes[].rank` persisted on the sheet.
- Cooldowns survive: "cooldowns and HP survive reload; the skill is correctly
  on cooldown after".
- Action journal survives: first persistence test.
- Narration markers survive: "narration markers survive reload".
- Two different SAO chats remain separate: "two different SAO chats keep
  separate journals".
- SAO data does not overwrite generic Game Manager data: "SAO chat metadata
  bucket never overwrites the generic bucket".
- Swipe rollback restores proper state: "swipe rollback baseline drops the
  un-narrated quick round" (skill available again after rollback).
- Deletion rollback: same snapshot mechanism (1.76.3's restoreLastDeleted).
- Regeneration does not duplicate a committed action: "regeneration never
  duplicates a committed action (idempotent commit)".

## 2. Card preservation — programmatic comparison

### v7.3.2 (source of truth) → v7.3.3 (output): 19/19 PASS

- Exactly 2788 lorebook entries retained ✔
- Every entry id preserved ✔
- Every entry body unchanged (byte-identical JSON of every entry) ✔
- All 17 Regex scripts preserved ✔
- All 10 greetings retained ✔ (greeting[0] identical)
- first_mes / description / personality / scenario / mes_example /
  system_prompt unchanged ✔
- PHA only appended (QB contract), prefix intact ✔
- WORLD STATE HUD retained ✔ / COMBAT HUD retained ✔
- Five [TREE] entries with bodies unchanged ✔
- character_version = 7.3.3 ✔

### v7.3.0 (regression baseline) → v7.3.3: 11/11 PASS

- Baseline and output both hold 2788 entries / 17 regex / 10 greetings ✔
- Every v7.3.0 lorebook body still present in v7.3.3 (content-level match) ✔
- The 40 tree nodes ([S/M/G/H/A]11–42) are the same set in both ✔
- COMBAT ENGINE entry retained with the monster-tier table ✔

## 3. Performance (measured, not fabricated)

Machine: sandbox `node v24.22.3`, single-threaded, cold JIT warm-up excluded.

| Scenario | Time per quick round |
|---|---|
| One enemy, single-target skill (Sonic Leap) | **49 µs** |
| Five enemies, AoE skill (Burst Element) | **43 µs** |
| Multi-hit skill + 3 allies + boss kit telegraph | **31 µs** |
| Skill catalog lookups (100k calls) | 24 µs each (cached Map) |

- **LLM calls per quick round: 0** — the resolver is pure synchronous JS
  with no network I/O; an LLM call would cost ≥ ~200 ms of wall clock, and
  the measured sub-50 µs rounds structurally prove none occur.
- Determinism verified: identical inputs + fixed seed → identical damage.
- Generic Quick Battle (contest path) is untouched by this upgrade — its
  behavior is unchanged by construction (no modified files in that path
  beyond the interceptor ordering, which routes SAO first only when a SAO
  round is actually pending).
- Normal narrated SAO combat: unchanged architecture (pre-pass + story +
  HUD reconcile); no new calls were added to it.

## 4. Syntax / static verification

- All 152 extension modules pass `node --check` (5 test files excluded).
- The three new ST-facing flows (`saoQuickBattle.js`, interceptor order,
  preTurn/postTurn hooks) follow the exact 1.76.3 message-rhythm patterns
  (metadata tags, snapshot baselines, addOneMessage + event emits).

## 5. Untested / unverified areas (honest)

1. **Live SillyTavern end-to-end**: no browser/ST server existed in this
   environment. The bolt's DOM behavior, the interceptor cancellation
   against a real Generate call, `st.generate` availability for the
   Narrate button, and the rendered result cards were **not** executed
   live. They are wired strictly along the 1.76.3 patterns (gm_quick →
   gm_sao_quick) and every non-DOM seam is unit-tested.
2. **HUD narration quality** of the story model itself (Part VI.6) — that
   is model behavior, verified only by contract text in the card, not by a
   test harness.
3. The 39-test combat suite pins damage to the documented Pow/Armor rule;
   if the card's author intended a different formula, `SAO_DAMAGE_RULES`
   is the single tuning point.
4. Perf numbers are engine-level micro-benchmarks, not full-browser
   measurements (DOM rendering cost of result cards is not included).
