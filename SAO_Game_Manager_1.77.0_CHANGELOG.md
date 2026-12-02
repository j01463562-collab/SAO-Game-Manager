# SAO Game Manager 1.77.0 — Changelog

Upgrade of **Game Manager SAO v1.76.3** to **1.77.0**, introducing the SAO
Cardinal Quick Battle engine, the persistent action journal, delayed narration,
and the matching card **SAO Living World v7.3.3**.

Built on: `Game_Manager_SAO_v7.3_Integrated_1.76.3.zip`.
Card authority: `SAO_Living_World_v7.3.2_Game_Manager_Integrated.json`
(regression baseline: v7.3.0).

---

## 1. What was built

### 1.1 The dedicated SAO combat engine — `core/saoCombat/` (new)

A deterministic, SillyTavern-free combat core that runs under `node --test`.
The generic contest engine (`core/contest/`) is **not** used for SAO rounds —
feature_combat remains OFF in SAO Living World mode exactly as before.

| Module | Role |
|---|---|
| `saoCombatMath.js` | Damage core: Pow-vs-Armor, crit ×2 before armor, pierce, guard halving, multi-hit per-hit armor, AoE caps, status apply/tick, healing, potion 60% |
| `saoActionParser.js` | Natural-language commands → intents (`Use Sonic Leap against X`, `Guard`, `potion`, `party defend`, `strike`); unknown skills never silently granted |
| `saoCombatEngine.js` | Skill resolution, mastery passives, hidden/execute/Large/Sharpen conditionals, heal/support routing, enemy AI (telegraphs, kit precedence, STUN/BIND skips, BLIND scatter, PROVOKE respect, lowest-HP targeting), round-end upkeep (+3/+6 MP, cooldown ticks, Battle Healing) |
| `saoQuickBattleJournal.js` | The persistent action journal: encounters, immutable ordered events, idempotent round commit, narration blocks, round cards |
| `saoQuickBattleDriver.js` | One entry point: bridges GM sheets → combatant state, resolves the full round (player → allies → enemies → upkeep → defeat/XP), commits the journal |
| `saoCombatNarration.js` | The one-shot narration queue between the journal and the injection channel |

**Damage rule (documented assumption):** the card treats a skill's listed Pow
as its complete damage value against Armor: `dealt = max(1, Pow (+bonuses) ×
crit − Armor)`, pierce skips Armor. The card never prints a stricter formula;
this derivation is transparent and configurable in `SAO_DAMAGE_RULES`.

**Never double-counting:** a skill's Pow already includes the weapon; the
engine adds only documented bonuses (path mastery, hidden, Sharpen, Large).

### 1.2 SAO Quick Battle — `inject/saoQuickBattle.js` (new)

- New feature flag `feature_sao_quick_battle` (default ON) + settings checkbox.
- A dedicated lightning bolt (`#gm_sao_quick_battle`) visible only in SAO
  Living World chats; the generic bolt is untouched for other modes.
- Bolt ON: MESSAGE_SENT captures the action; GENERATION_AFTER_COMMANDS
  resolves the round deterministically; the interceptor cancels the story
  call; a result-card message (`gm_sao_quick` metadata) replaces the reply.
  Rejected actions (unlearned skill, no MP, cooldown, bad target) do NOT
  consume a round — the story generates normally with a notice.
- Bridging: GM sheets (HP/MP resources, cooldowns, skill-tree ranks, enemy
  HP/armor/dmg/kit from synced [STAT] traits, card monster-tier defaults)
  are mapped in, resolved, and synced back into the SAME campaign state —
  never a second competing state (Part VIII contract).
- Shared-HP groups stay one pool; separate enemies keep independent bars;
  defeated enemies never act; the Last-Attack XP rule awards full XP once.

### 1.3 The persistent action journal (Part V)

`campaign.quickBattleJournal` — encounters with unique ids, ordered immutable
events (HP before/after, damage, MP spent, cooldown applied, statuses,
ally/enemy turns, telegraphs, defeats, XP), round counters, narration status.
- Duplicate round commits are rejected (`duplicate_round`) — an action
  resolves exactly once; a repeated generation can never re-execute it.
- Journal survives chat reload (JSON round-trip verified), lives in the
  per-chat `game_manager_sao` bucket, and rolls back with the pre-round
  snapshot on swipe/delete.

### 1.4 Delayed narration (Part VI)

- With the bolt OFF, the next NORMAL generation receives the un-narrated
  journal as `[SAO QUICK BATTLE HISTORY — ALREADY RESOLVED]` — chronological,
  with hard rules (no reroll, no invented actions, no revives, HUD reflects
  the committed state), alongside the user's new message.
- **Narrate Completed Battle** button (SAO campaign panel) triggers a normal
  generation with the journal injected — no fake user message (uses ST's
  `generate` trigger path).
- After the narrated reply lands, postTurn marks those events narrated once;
  they are never re-injected. Narrated history stays reviewable via
  **View Action History**.

### 1.5 UI (Part VII)

Campaign panel additions: mode chip (SAO QUICK BATTLE / NORMAL NARRATED
COMBAT), active encounter + round + live foes, pending-narration count,
buttons (Narrate Completed Battle, View Action History, Return to Normal
Narration, Save Now already existed). Tooltip distinguishes the two modes.
Aincrad-cyan bolt styling.

### 1.6 Card v7.3.3

Programmatic build from v7.3.2: version bump, an appended **SAO Quick Battle
Integration Contract** in the post-history instructions, and an additive
creator note. Everything else is byte-identical (verified: all 2788 lorebook
entries, 17 Regex scripts, 10 greetings, first_mes, description, personality,
scenario, mes_example, system_prompt, the five [TREE] entries, and the
original WORLD STATE / COMBAT HUD contracts).

---

## 2. What was preserved (not broken)

- The entire 1.76.3 codebase: sheets, party/roster, enemies, inventory,
  progression, skill trees, statuses, transactions, warnings, injection and
  macros, campaign persistence, snapshots, swipe/rollback, generic Quick
  Battle, setup wizard, character creator, hotbar, bonds, chrono, all UI.
- The SAO mode preset still disables generic combat/ally-AI/dice/clock —
  the SAO Quick Battle path is separate, not a re-enable of feature_combat.
- AGPL-3.0 LICENSE and attribution retained; new modules carry the same
  upstream architecture credit.

## 3. Compatibility

- Install over 1.76.3: chat state migrates via the existing
  `game_manager_sao` namespace (no migration needed — same bucket, additive
  fields only; `quickBattleJournal` is created on first use).
- The card remains fully functional without the extension (the QB contract
  section simply describes the optional mode).
- Backward/forward data shapes: the journal attaches lazily; older chats
  without it behave exactly as 1.76.3.

## 4. Known limitations (honest)

- The resolver's enemy kit knowledge comes from traits the v7.3 HUD/parser
  records ([STAT] style "Armor/Dmg/Kit" traits). Enemies without recorded
  stats fall back to the card's monster-tier table — mid-fight stat blocks
  the card invents in prose only are not automatically learned until a HUD
  line records them.
- Elemental resistances are not encoded per-enemy in the card's data; the
  engine supports the resistance/vulnerability hooks but has no per-foe
  element table to read.
- Live browser verification (a real SillyTavern session) was not possible in
  this environment: the ST-facing flow (bolt routing, message posting,
  interception) is wired following the 1.76.3 patterns and unit-tested at
  the module boundary, but end-to-end UI behavior in a live SillyTavern
  remains unverified. See TEST_REPORT's "untested areas".
- `narrateCompletedBattle` uses the documented `getContext().generate`
  path; if a specific SillyTavern build lacks it, it degrades to queueing
  the block for the next user message (notified to the user).
