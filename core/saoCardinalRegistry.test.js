import test from "node:test";
import assert from "node:assert/strict";
import {
    canTravelToFloor,
    getFloorSummary,
    isFloorUnlocked,
    mulberry32,
    normalizeExplicitArmor,
    spawnFloorBoss,
    spawnFloorEncounterPack,
    unlockNextFloorOnBossClear,
} from "./saoCardinalRegistry.js";
import { parseSao82Message } from "./adapters/sao82/sao82HudParser.js";
import { syncCombatEnemies } from "./adapters/sao82/sao82EnemySync.js";
import { resolveQuickRound } from "./saoCombat/saoQuickBattleDriver.js";

test("saoCardinalRegistry enforces 100-floor gate locks and preserves Armor 0", () => {
    assert.equal(isFloorUnlocked(1, [1]), true);
    assert.equal(isFloorUnlocked(2, [1]), false);
    assert.equal(canTravelToFloor(2, [1]).ok, false);

    const next = unlockNextFloorOnBossClear(1, [1], []);
    assert.deepEqual(next.unlockedFloors, [1, 2]);
    assert.equal(next.newlyUnlockedFloor, 2);
    assert.equal(isFloorUnlocked(2, next.unlockedFloors), true);
    assert.equal(canTravelToFloor(2, next.unlockedFloors).ok, true);

    assert.equal(normalizeExplicitArmor(0), 0);
    assert.equal(normalizeExplicitArmor(4), 4);

    const r1 = mulberry32(4242)();
    const r2 = mulberry32(4242)();
    assert.equal(r1, r2);
});

test("Floor 1-100 summaries, seeded MonsterFactory (Armor 0), and Floor Bosses", () => {
    const f1 = getFloorSummary(1);
    assert.equal(f1.bossName, "Illfang the Kobold Lord");
    const f74 = getFloorSummary(74);
    assert.equal(f74.bossName, "The Gleameyes");
    const f100 = getFloorSummary(100);
    assert.match(f100.bossName, /Heathcliff/);

    const pack1 = spawnFloorEncounterPack(1, 1001, 2);
    const pack2 = spawnFloorEncounterPack(1, 1001, 2);
    assert.deepEqual(pack1, pack2);
    assert.equal(pack1.length, 2);
    assert.ok(pack1[0].spawnId.startsWith("fl1-s1001-1-"));
    if (/Frenzy Boar|Dire Wolf|Little Nepenthes/.test(pack1[0].name)) {
        assert.equal(pack1[0].armor, 0);
    }

    const boss = spawnFloorBoss(1, 777);
    assert.equal(boss.isBoss, true);
    assert.equal(boss.bars, 4);
    assert.equal(boss.armor, 4);
});

test("HUD parser and sync preserve explicit Armor 0, spawnId, and Boss Bar metadata", () => {
    const msg = [
        "⚔ COMBAT · R1",
        "Foes: Frenzy Boar [@fl1-s42-1-frenzy_boar] (Lv 2 · Armor 0 · HP 77/77) · Illfang the Kobold Lord (Lv 9 · Armor 4 · Bar 2/4 · Phase 2 · HP 120/662)",
        "Party: Kirito HP 120/120 MP 14/14",
        "Turn order: Kirito → Frenzy Boar",
        "Skills: Kirito — Sonic Leap ✓ (Pow 16 · MP 2 · CD 2)",
    ].join("\n");

    const parsed = parseSao82Message(msg);
    assert.equal(parsed.detected, true);
    assert.equal(parsed.combat.foes.length, 2);
    assert.equal(parsed.combat.foes[0].armor, 0);
    assert.equal(parsed.combat.foes[0].spawnId, "fl1-s42-1-frenzy_boar");
    assert.equal(parsed.combat.foes[1].isBoss, true);
    assert.equal(parsed.combat.foes[1].currentBar, 2);
    assert.equal(parsed.combat.foes[1].bars, 4);
    assert.equal(parsed.combat.foes[1].phase, 2);

    const data = { enemies: [] };
    syncCombatEnemies(data, parsed.combat);
    const boar = data.enemies.find(e => e.name === "Frenzy Boar");
    const boarArmor = boar.attributes.find(a => a.name === "Armor");
    assert.equal(boarArmor.value, 0);
    assert.equal(boar.saoSpawnId, "fl1-s42-1-frenzy_boar");
});

test("QuickBattleDriver runs independent Ally AI and unlocks Floor Gate on Boss defeat", () => {
    const boss = spawnFloorBoss(1, 555);
    boss.hp = 10;
    boss.armor = 0;

    const state = {
        player: {
            id: "p1", name: "Kael", level: 9, hp: 140, maxHp: 140, mp: 20, maxMp: 20,
            weaponPow: 24, weapon: { name: "Steel Rapier", pow: 24 },
            skillTree: { nodes: [{ id: "R11", rank: 2 }, { id: "B41", rank: 1 }] },
            cooldowns: {}, statuses: [],
        },
        party: [
            { id: "y1", name: "Yui", aiRole: "adviser", level: 1, hp: 40, maxHp: 40, statuses: [] },
            { id: "s1", name: "Silica", aiRole: "healer", level: 4, hp: 30, maxHp: 95, statuses: [] },
        ],
        foes: [boss],
        saoCampaign: { activeFloor: 1, unlockedFloors: [1], floorBossesCleared: [] },
    };

    const res = resolveQuickRound(state, "Strike Illfang", { rng: () => 0.5 });
    assert.equal(res.ok, true);
    assert.equal(res.outcome.unlockedFloor, 2);
    assert.deepEqual(state.saoCampaign.unlockedFloors, [1, 2]);
    assert.deepEqual(state.saoCampaign.floorBossesCleared, [1]);
    assert.ok(res.outcome.laDrop.includes("Coat of Midnight"));
});
