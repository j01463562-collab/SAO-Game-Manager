// SAO Living World v8.2.0 Enemy Synchronization
// Preserves exact enemy identities, shared vs individual HP pools, explicitly reported
// levels only, and non-destructive archival of defeated/inactive encounters.

import { ensureResource, normalizeNameKey } from "./sao82CharacterSync.js";
import { writeSaoQuickRuntime } from "../../saoCombat/saoQuickRuntime.js";

const COMBAT_TAG_RE = /^(?:v73|v82|sao)_combat$/i;

function foeIdentityKey(name) {
    return normalizeNameKey(String(name || "").replace(/\s*[×x]\d+\s*$/i, ""));
}

export function archiveActiveEnemies(data, options = {}) {
    data.enemies = Array.isArray(data.enemies) ? data.enemies : [];
    let changed = false;
    for (const enemy of data.enemies) {
        if (enemy.saoActive !== false) {
            enemy.saoActive = false;
            changed = true;
        }
        const before = (enemy.statuses || []).length;
        enemy.statuses = (enemy.statuses || []).filter(s => !COMBAT_TAG_RE.test(String(s?.saoSource || "")));
        if (enemy.statuses.length !== before) changed = true;
        writeSaoQuickRuntime(enemy, { statuses: [], telegraph: null, defeatRecorded: !!enemy.saoDefeated }, { includeTelegraph: true });
    }
    if (changed && options.reason) {
        data.saoCampaign = data.saoCampaign || {};
        data.saoCampaign.lastEncounterEndedAt = Date.now();
    }
    return changed;
}

export function syncCombatEnemies(data, combat, options = {}) {
    const makeId = options.makeId || (() => `sao_${Math.random().toString(36).slice(2, 9)}`);
    const combatSourceTag = options.legacySourceTags ? "v73_combat" : "sao_combat";
    data.enemies = Array.isArray(data.enemies) ? data.enemies : [];
    let changed = false;

    // Mark previously active enemies inactive unless present in this round's Foes line
    for (const existing of data.enemies) {
        if (existing.saoActive !== false) {
            existing.saoActive = false;
            changed = true;
        }
    }

    const activeFoeObjects = [];
    for (const foe of combat.foes || []) {
        if (!foe?.name) continue;
        let enemy = data.enemies.find(e => normalizeNameKey(e?.name) === normalizeNameKey(foe.name))
            || data.enemies.find(e => e?.saoSharedHp && foe.sharedHp && foeIdentityKey(e?.name) === foeIdentityKey(foe.name));

        if (!enemy) {
            enemy = {
                id: makeId(),
                name: foe.name,
                saoEnemy: true,
                saoActive: true,
                saoSharedHp: !!foe.sharedHp,
                saoSharedPool: !!foe.sharedHp,
                saoGroupCount: foe.count || 1,
                saoDefeated: foe.hp != null && foe.hp <= 0,
                progression: {
                    level: foe.level ?? null,
                    level_known: foe.level != null,
                    exp: 0,
                    skill_points: 0,
                },
                resources: [],
                attributes: [],
                traits: [],
                inventory: [],
                skills: [],
                passives: [],
                statuses: [],
            };
            data.enemies.push(enemy);
            changed = true;
        } else {
            if (enemy.name !== foe.name) { enemy.name = foe.name; changed = true; }
            if (enemy.saoEnemy !== true) { enemy.saoEnemy = true; changed = true; }
            if (enemy.saoActive !== true) { enemy.saoActive = true; changed = true; }
            if (!!enemy.saoSharedHp !== !!foe.sharedHp) { enemy.saoSharedHp = !!foe.sharedHp; changed = true; }
            if (!!enemy.saoSharedPool !== !!foe.sharedHp) { enemy.saoSharedPool = !!foe.sharedHp; changed = true; }
            const nextCount = foe.count || 1;
            if (enemy.saoGroupCount !== nextCount) { enemy.saoGroupCount = nextCount; changed = true; }
            if (foe.level != null) {
                enemy.progression = enemy.progression || {};
                if (enemy.progression.level !== foe.level || !enemy.progression.level_known) {
                    enemy.progression.level = foe.level;
                    enemy.progression.level_known = true;
                    changed = true;
                }
            }
        }

        enemy.resources = Array.isArray(enemy.resources) ? enemy.resources : [];
        enemy.traits = Array.isArray(enemy.traits) ? enemy.traits : [];
        enemy.statuses = Array.isArray(enemy.statuses) ? enemy.statuses : [];

        if (foe.hp != null || foe.hpMax != null) {
            changed = ensureResource(enemy, "Health", foe.hp, foe.hpMax, makeId) || changed;
            const defeated = foe.hp != null && foe.hp <= 0;
            if (!!enemy.saoDefeated !== defeated) {
                enemy.saoDefeated = defeated;
                if (defeated) enemy.saoActive = false;
                changed = true;
            }
        }
        if (foe.armor != null) {
            const armorAttr = (enemy.attributes || []).find(a => normalizeNameKey(a?.name) === "armor");
            if (armorAttr) {
                if (armorAttr.value !== foe.armor) { armorAttr.value = foe.armor; changed = true; }
            } else {
                enemy.attributes = enemy.attributes || [];
                enemy.attributes.push({ id: makeId(), name: "Armor", value: foe.armor });
                changed = true;
            }
        }

        if (foe.sharedHp) {
            const poolTrait = enemy.traits.find(t => normalizeNameKey(t?.name) === "hp pool");
            const desc = `Shared pool across ${foe.count || 2} foes`;
            if (!poolTrait) {
                enemy.traits.push({ id: makeId(), name: "HP Pool", value: desc });
                changed = true;
            } else if (poolTrait.value !== desc) {
                poolTrait.value = desc;
                changed = true;
            }
        }

        activeFoeObjects.push(enemy);
    }

    // Apply combat statuses targeting foes
    const activeByEnemyId = new Map();
    for (const st of combat.statuses || []) {
        const foeTarget = activeFoeObjects.find(e =>
            normalizeNameKey(e.name) === normalizeNameKey(st.owner)
            || foeIdentityKey(e.name) === foeIdentityKey(st.owner)
        );
        if (!foeTarget) continue;
        const key = normalizeNameKey(st.name);
        if (!activeByEnemyId.has(foeTarget.id)) activeByEnemyId.set(foeTarget.id, new Set());
        activeByEnemyId.get(foeTarget.id).add(key);

        let cur = foeTarget.statuses.find(x => COMBAT_TAG_RE.test(String(x?.saoSource || "")) && normalizeNameKey(x?.name) === key);
        if (!cur) {
            foeTarget.statuses.push({
                id: makeId(),
                name: st.name,
                effect: st.duration != null
                    ? `SAO combat status; ${st.duration} round(s) remaining.`
                    : "SAO combat status active.",
                saoSource: combatSourceTag,
                saoDuration: st.duration,
            });
            changed = true;
        } else if (cur.saoDuration !== st.duration) {
            cur.saoDuration = st.duration;
            changed = true;
        }
    }

    for (const enemy of activeFoeObjects) {
        const activeSet = activeByEnemyId.get(enemy.id) || new Set();
        const before = enemy.statuses.length;
        enemy.statuses = enemy.statuses.filter(s =>
            !COMBAT_TAG_RE.test(String(s?.saoSource || "")) || activeSet.has(normalizeNameKey(s?.name))
        );
        if (enemy.statuses.length !== before) changed = true;
        const quickStatuses = (combat.statuses || []).filter(st =>
            normalizeNameKey(st.owner) === normalizeNameKey(enemy.name)
            || foeIdentityKey(st.owner) === foeIdentityKey(enemy.name)
        ).map(st => ({
            name: st.name,
            rounds: st.duration == null ? 0 : Math.max(0, Math.trunc(Number(st.duration) || 0)),
            persistent: st.duration == null,
            note: `Synchronized from SAO COMBAT HUD${st.duration == null ? " (until cleared)" : ` (${st.duration} round(s))`}`,
        }));
        writeSaoQuickRuntime(enemy, {
            statuses: quickStatuses,
            telegraph: null,
            defeatRecorded: !!enemy.saoDefeated,
        }, { includeTelegraph: true });
    }

    return { changed, activeFoes: activeFoeObjects };
}
