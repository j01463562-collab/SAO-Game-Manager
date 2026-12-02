// SAO Quick Battle round driver — the single entry point the SillyTavern
// side (inject/saoQuickBattle.js) calls. Bridges ST sheet records into the
// pure combat engine's combatant shape, resolves one player action into a
// full round, journals it, and syncs the results back onto the sheets.
//
// State bridging contract:
//   state = { player, party:[...], foes:[...], saoCampaign }  — plain objects
//   (GM sheets for characters/enemies mapped by the caller). The driver only
//   touches hp/mp/cooldowns/statuses/telegraph fields on those records.

import {
    resolveSkillUse, resolveStrike, resolveEnemyTurn, setNextTelegraph,
    roundEndUpkeep, xpForDefeat, masteryBonus, conditionalPow,
} from "./saoCombatEngine.js";
import {
    computeDamage, applyDamage, applyHeal, potionHeal, isDefeated,
    combatantHp, hasStatus, applyStatus,
} from "./saoCombatMath.js";
import { parseSaoAction, validateSkillUse } from "./saoActionParser.js";
import {
    ensureJournal, activeEncounter, beginEncounter, commitRound,
    completeEncounter, buildNarrationBlock, pendingNarration,
} from "./saoQuickBattleJournal.js";
import { getSaoNode } from "../saoSkillCatalog.js";

function liveFoes(state) {
    return (state.foes || []).filter(f => !isDefeated(f));
}

function findTarget(state, name) {
    const needle = String(name || "").toLowerCase().trim();
    if (!needle) return null;
    const words = needle.split(/\s+/).filter(Boolean);
    // Match enemies first (A/B suffixes), then allies by name.
    for (const f of liveFoes(state)) {
        const fname = String(f.name || "").toLowerCase();
        if (fname === needle || fname.includes(needle) || needle.includes(fname)) return f;
    }
    for (const f of liveFoes(state)) {
        const fname = String(f.name || "").toLowerCase();
        if (words.length > 1 && words.every(w => fname.includes(w))) return f;
    }
    for (const a of (state.party || [])) {
        const an = String(a.name || "").toLowerCase();
        if (an === needle || an.includes(needle)) return a;
    }
    return null;
}

// Resolve one quick battle round. Returns { ok, events, cards, error }.
export function resolveQuickRound(state, rawAction, opts = {}) {
    const rng = opts.rng || Math.random;
    const intent = parseSaoAction(rawAction, state);
    const player = state.player;

    // No live foes: quick battle must not force an encounter.
    if (intent.kind === "dialogue" || intent.kind === "noncombat") {
        return { ok: false, reason: "not_an_action", error: "Not a quick battle action — the story continues normally.", intent };
    }
    if (!liveFoes(state).length) {
        return { ok: false, reason: "no_enemies", error: "No live enemies — quick battle stands aside.", intent };
    }

    const journal = ensureJournal(state.saoCampaign);
    let encounter = activeEncounter(journal) || beginEncounter(journal, {
        location: opts.location || state.saoCampaign?.place || "",
        era: state.saoCampaign?.era?.code || "",
        lane: state.saoCampaign?.era?.lane || "",
    });
    const roundNumber = encounter.rounds + 1;
    const events = [];
    const mpBefore = player.mp ?? 0;

    // ---- player action ----
    if (intent.kind === "skill") {
        const v = validateSkillUse(player, intent);
        if (!v.ok) return { ok: false, reason: v.reason, error: v.error, intent };
        const target = intent.target ? findTarget(state, intent.target) : liveFoes(state)[0];
        if (!target) {
            return { ok: false, reason: "bad_target", error: `No live target matches "${intent.target}".`, intent };
        }
        const allyTarget = state.party?.find(a => String(a.name || "").toLowerCase() === String(intent.target || "").toLowerCase()) || null;
        const r = resolveSkillUse(state, player, { ...intent, rank: v.rank, allyTarget }, [target]);
        if (r.error) return { ok: false, reason: "no_scope", error: r.error, intent };
        for (const ev of r.events) ev.mpSpent = ev.action === "skill" ? v.node.mpCost : undefined;
        events.push(...r.events);
        events[0] && (events[0].cooldownApplied = v.node.cooldown);
    } else if (intent.kind === "strike") {
        const target = findTarget(state, intent.target) || liveFoes(state)[0];
        if (!target) return { ok: false, reason: "bad_target", error: `No live target matches "${intent.target}".`, intent };
        const r = resolveStrike(state, player, target);
        if (r.error) return { ok: false, reason: "no_scope", error: r.error, intent };
        events.push(...r.events);
    } else if (intent.kind === "guard") {
        applyStatus(player, "GUARD", 1, "Guarding");
        player.guardThisRound = true;
        events.push({ actor: player.name, action: "guard", skillName: "Guard", detail: "Guarding: halved damage this round, +6 MP regen" });
    } else if (intent.kind === "potion") {
        const inv = player.inventory || [];
        const potion = inv.find(i => /potion|crystal/i.test(String(i.name || "")) && Number(i.qty ?? 1) > 0);
        if (!potion) return { ok: false, reason: "no_potion", error: "No potion left in inventory.", intent };
        potion.qty = Math.max(0, (potion.qty ?? 1) - 1);
        const { heal } = potionHeal(player);
        const r = applyHeal(player, heal);
        events.push({ actor: player.name, action: "potion", skillName: "Potion", healing: r.healed, hpBefore: r.before, hpAfter: r.after, detail: `Potion: +${r.healed} HP (60% max)` });
    } else if (intent.kind === "party_defend") {
        for (const a of state.party || []) applyStatus(a, "GUARD", 1, "defending");
        events.push({ actor: "party", action: "order", skillName: "Defend", detail: "The party guards this round." });
    } else if (intent.kind === "spend") {
        return { ok: false, reason: "spend_in_panel", error: "Spend SP from the Skill Tree panel or the normal narrated flow.", intent };
    }

    // ---- defeat bookkeeping on player hits (before enemy turns) ----
    const newlyDefeated = [];
    for (const f of state.foes || []) {
        if (isDefeated(f) && !f.defeatRecorded) {
            f.defeatRecorded = true;
            newlyDefeated.push(f);
        }
    }

    // ---- ally simple attacks (basic strikes only; never invented kits) ----
    for (const ally of (state.party || [])) {
        if (isDefeated(ally) || hasStatus(ally, "STUN") || hasStatus(ally, "BIND")) continue;
        const weaponPow = clampNum(ally.weaponPow ?? ally.weapon?.pow ?? 10, 1, 999);
        const foe = liveFoes(state)[0];
        if (!foe) break;
        const d = computeDamage(weaponPow, foe, {});
        const applied = applyDamage(foe, d.dealt);
        events.push({
            actor: ally.name, action: "ally", skillName: "Weapon strike",
            targetId: foe.id, targetName: foe.name, hpBefore: applied.before,
            hpAfter: applied.after, damage: applied.amount, pow: weaponPow,
            detail: `Pow ${weaponPow} − Armor ${d.armor} → ${d.dealt}`, defeated: applied.after <= 0,
        });
        if (isDefeated(foe) && !foe.defeatRecorded) { foe.defeatRecorded = true; newlyDefeated.push(foe); }
    }

    // ---- enemy turns ----
    for (const foe of state.foes || []) {
        const r = resolveEnemyTurn(state, foe, rng);
        if (r.skipped) {
            events.push({ actor: foe.name, action: "enemy_skip", detail: `${foe.name} cannot act (${r.skipped}).` });
            continue;
        }
        for (const ev of r.events) if (ev.defeated) player.tookDamage = true;
        events.push(...r.events);
        const tell = setNextTelegraph(foe, rng);
        if (tell) events.push({ actor: foe.name, action: "tell", detail: `${foe.name} telegraphs ${tell.name} (Pow ${tell.pow}) for next round.` });
    }

    // ---- round end upkeep ----
    const upkeep = roundEndUpkeep(state, { guarded: intent.kind === "guard" });
    events.push(...upkeep);

    // ---- commit to journal (idempotent) ----
    const committed = commitRound(encounter, roundNumber, events);
    if (!committed.ok) {
        return { ok: false, reason: "duplicate_round", error: `Round ${roundNumber} already committed — action resolved once.`, intent };
    }

    // ---- encounter completion ----
    let outcome = null;
    if (!liveFoes(state).length) {
        const xp = newlyDefeated.reduce((sum, f) => sum + xpForDefeat(f, player.level || 1), 0)
            + (state.saoCampaign?.pendingXp || 0);
        // Last Attack rule: killer's side takes full XP — the player's party
        // dealt the final blow in a quick round, so full XP is awarded.
        const drops = newlyDefeated.flatMap(f => Array.isArray(f.drops) ? f.drops : []);
        completeEncounter(encounter, { outcome: "complete", xp, drops });
        outcome = { xp, defeated: newlyDefeated.map(f => f.name), drops };
    } else if (isDefeated(player) && (state.party || []).every(a => isDefeated(a))) {
        completeEncounter(encounter, { outcome: "defeated" });
        outcome = { defeat: true };
    }

    return {
        ok: true, round: roundNumber, encounterId: encounter.encounterId,
        events, intent, outcome,
        cards: { groups: [roundGroup(roundNumber, events)], over: encounter.status !== "active", round: encounter.rounds },
        narrationPending: pendingNarration(journal).length > 0,
    };
}

function roundGroup(roundNumber, events) {
    const items = [];
    for (const ev of events) {
        if (ev.action === "upkeep" || ev.action === "tell" || ev.action === "enemy_skip") continue;
        const text = ev.defeated
            ? `${ev.damage} damage — ${ev.targetName} DEFEATED`
            : Number.isFinite(ev.damage) ? `${ev.damage} damage${ev.crit ? " (CRIT)" : ""}`
                : Number.isFinite(ev.healing) ? `heals ${ev.healing} HP`
                    : ev.skillName || ev.move || "action";
        items.push({ who: ev.actor || "·", text, tone: ev.action === "enemy" ? "bad" : (ev.defeated || ev.action === "skill") ? "good" : "info", hint: ev.detail });
    }
    const first = events.find(e => e.action !== "upkeep") || events[0];
    return {
        result: `Round ${roundNumber}`,
        who: "SAO Quick Battle",
        move: `${items.length} resolved actions`,
        story: first ? eventText(first) : "",
        effects: [{ who: "Round", items }],
    };
}

function eventText(ev) {
    const bits = [];
    if (ev.detail) bits.push(ev.detail);
    else if (Number.isFinite(ev.damage)) bits.push(`${ev.damage} damage`);
    return bits.join(" · ");
}

function clampNum(v, min, max) {
    const n = Math.trunc(Number(v) || 0);
    return Math.max(min, Math.min(max, n));
}

export { buildNarrationBlock, pendingNarration };
