# SAO Game Manager v2.3.0 — Phase 3 Architecture & Sync Changelog

This changelog documents all Phase 3 Cardinal System upgrades applied to `SAO-Game-Manager` so it mirrors **SAO Living World v8.3.0** cleanly and deterministically in JavaScript.

## Summary of Changes

1. **`core/saoCardinalRegistry.js` (Full Floor Gate + Seeded Ecology Registry)**
   - Added complete Floors 1–100 registry (`getFloorSummary`, `canTravelToFloor`, `isFloorUnlocked`, `unlockNextFloorOnBossClear`).
   - Added deterministic `mulberry32` seeded `MonsterFactory` (`spawnFloorEncounterPack`, `spawnFloorBoss`) strictly preserving `Armor: 0` on unarmored beasts (`normalizeExplicitArmor`).
   - Added `DEFAULT_ALLY_PRESETS` (14 canon companions with independent `baseLv`, `weaponTier`, `armorTier`, and `aiRole`: `striker`, `tank`, `healer`, `scout`, `sniper`, `adviser`).

2. **`core/adapters/sao82/sao82HudParser.js` & `sao82EnemySync.js`**
   - Extended `parseCombatFoesLine` to preserve explicit `Armor 0` / `Arm 0` / `Def 0`, parse `@spawnId` tokens (`[@fl1-...]`), and parse Boss metadata (`Bar X/Y`, `Phase 1|2`, `Boss`).
   - Updated `syncCombatEnemies` so explicit `Armor: 0` is stored on `enemy.attributes` without ever being coerced to `1`, alongside `saoSpawnId`, `saoBoss`, `saoBars`, `saoCurrentBar`, and `saoPhase`.

3. **`core/adapters/sao82/sao82CampaignSync.js`, `core/adapters/sao82/index.js` & `core/injection.js`**
   - Added persistent Floor Gate tracking (`activeFloor`, `unlockedFloors`, `floorBossesCleared`, `treeMode`, `lastLaDrop`) inside `data.saoCampaign` and `buildPortableCampaignSave`.
   - Updated SillyTavern prompt injection (`saoCampaignBlock` and `buildTurnContext`) to emit explicit foe `Armor` attributes (including `Armor 0`) and current Cardinal Gate state.

4. **`core/saoCombat/saoCombatEngine.js`, `core/saoCombat/saoQuickBattleDriver.js` & `inject/saoQuickBattle.js`**
   - Wired all Extended 72-node Skill Tree branches (`R` Rapier, `D` Dual Blades, `W` Heavy/Spear, `B` Defense stances: `B11` Guard bonus, `B21` Parry Timing, `B31` Iron Guard, `B41` Immortal Object, `B22` Provoke, `B42` Aegis Wall, `D31` Cross Block).
   - Added Boss Phase 2 Overdrive (`+30% DMG` below 50% HP / Phase 2).
   - Replaced flat ally strikes with role-driven Independent Ally AI (`healer` heals allies < 55% HP, `tank` triggers `PROVOKE`, `sniper` pierces Armor, `scout` deals +20% vs unarmored foes, `adviser` restores HP/MP without brawling).
   - Fixed `traitsToStats` in `inject/saoQuickBattle.js` so `Armor: 0` in `enemy.attributes` is respected before `tierArmor(lvl)` fallback, and fixed `campaign.party` + ally stat resolution.
   - Defeating a Floor Boss in Quick Battle automatically unlocks `floor + 1` Gate and awards its `laDrop`.

5. **Unit Tests (`core/saoCardinalRegistry.test.js`)**
   - Added verification tests for 100-floor gate locks, seeded ecology `Armor: 0` fidelity, HUD parsing/sync, Ally AI roles, and Boss Gate unlock on defeat.
