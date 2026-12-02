// SAO Quick Battle action parser — natural-language commands to structured
// intents. Pure regex matching over the canonical skill names loaded from
// saoSkillCatalog; no LLM call, no DOM. Recognizes:
//   "Use Sonic Leap against Ruin Kobold Sentinel A."
//   "Guard against Sentinel B."            (guard action)
//   "Use Healing Art on Asuna."            (heal ally)
//   "Use a health potion."                  (potion)
//   "Have my party defend the entrance."    (party defend)
//   "Attack Sentinel A with my sword."      (basic strike: weapon Pow)
// Unknown skills/actors produce explicit invalid intents (never silent
// substitution) that the UI surfaces as a rejection card.

import { SAO_NODES, getSaoNode } from "../saoSkillCatalog.js";

const NODE_NAME_INDEX = new Map();
for (const n of SAO_NODES) {
    const key = String(n.name || "").toLowerCase();
    if (!NODE_NAME_INDEX.has(key)) NODE_NAME_INDEX.set(key, n);
}

// Escape a literal name for regex embedding.
function escapeRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Longest-name-first alternation over canonical skill names, built once.
const SKILL_ALT = Array.from(NODE_NAME_INDEX.values())
    .map(n => n.name)
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join("|");

const USE_RE = new RegExp(`(?:use|cast|fire|throw|unleash|perform|execute|hit|strike with)\\s+(?:the\\s+)?(?:skill\\s+)?\\[?(${SKILL_ALT})\\]?(?:\\s+\\([A-Z0-9]+\\))?\\s*(?:on|against|at|toward|versus|vs\\.?|->)?\\s*([^.!?\n]*)?`, "i");

const GUARD_RE = /^\s*(?:i\\s+)?(?:guard|defend|brace|block|parry)\b(?:\s+(?:against|from|vs\.?)\s+(.*))?/i;
const POTION_RE = /^\s*(?:use|drink|take|pop)\s+(?:(?:a|an|the|my)\s+)?(?:health\s+|healing\s+)?(?:potion|crystal)\b/i;
const STRIKE_RE = new RegExp(`^\\s*(?:strike|attack|hit|slash|shoot|swing|stab|shoot at|basic attack)\\s+(?:with\\s+(?:my\\s+)?(?:sword|blade|weapon|gun|rapier|spear|knife|dagger|staff|club|axe)\\s*)?(?:at\\s+|against\\s+)?([^.\n!?]*)`, "i");
const PARTY_DEFEND_RE = /^\s*(?:have\s+|let\s+|order\s+)?(?:my\s+|the\s+)?party\b.*\b(?:defend|guard|protect|hold)\b/i;
const SWITCH_RE = /^\s*(?:switch|swap)\b/i;

// A target token: strip trailing punctuation, keep qualifier letters
// ("Ruin Kobold Sentinel A", "Sentinel B", "Asuna").
function cleanTarget(raw) {
    return String(raw || "").replace(/[.,;:!?\s]+$/g, "").trim();
}

export function parseSaoAction(text, context = {}) {
    const input = String(text || "").trim();
    if (!input) return { kind: "empty" };
    const lower = input.toLowerCase();

    // 1. Guard
    if (GUARD_RE.test(input)) {
        const m = GUARD_RE.exec(input);
        return { kind: "guard", target: cleanTarget(m?.[1] || "") };
    }

    // 2. Potion
    if (POTION_RE.test(input)) return { kind: "potion" };

    // 3. Party defend order
    if (PARTY_DEFEND_RE.test(input)) return { kind: "party_defend" };

    // 4. Named skill use — must match a REAL catalog skill.
    const use = USE_RE.exec(input);
    if (use) {
        const node = NODE_NAME_INDEX.get(String(use[1]).toLowerCase());
        if (node) {
            return {
                kind: "skill",
                nodeId: node.id,
                skillName: node.name,
                target: cleanTarget(use[2] || ""),
            };
        }
    }

    // 5. Basic weapon strike (uses equipped weapon Pow, no MP/CD).
    const strike = STRIKE_RE.exec(input);
    if (strike && strike[1]) {
        return { kind: "strike", target: cleanTarget(strike[1]) };
    }

    // 6. "Attack X" alone is also a strike.
    const bare = /^\s*(?:attack|kill|fight)\s+(.+?)\s*$/i.exec(input);
    if (bare) return { kind: "strike", target: cleanTarget(bare[1]) };

    // 7. Explicit spend command from the tree contract ("spend 1 SP on S11").
    const spend = /spend\s+(\d+)\s*sp\s+on\s+\[?([a-z0-9_-]+)\]?/i.exec(input);
    if (spend) return { kind: "spend", amount: Number(spend[1]), nodeId: spend[2].toUpperCase() };

    // 8. Open/close panel phrases are NOT combat actions.
    if (/^(?:open|show|view|close)\b.*(?:skill tree|matrix|panel|menu|inventory)/i.test(input) || SWITCH_RE.test(input)) {
        return { kind: "noncombat" };
    }

    // 9. Anything else: not a quick-battle action — ordinary dialogue. The
    // quick-battle pipeline must NOT consume a round for it.
    return { kind: "dialogue", raw: input.slice(0, 200) };
}

// Resolve an intent's skill against the player's learned loadout. Returns
// { ok, node, rank, error, reason } — reason codes drive rejection cards.
export function validateSkillUse(player, intent) {
    if (intent?.kind !== "skill") return { ok: false, reason: "not_skill" };
    const node = getSaoNode(intent.nodeId);
    if (!node) return { ok: false, reason: "unknown_skill", error: `Skill "${intent.skillName}" does not exist in the Cardinal catalog.` };

    const treeNodes = player?.skillTree?.nodes || [];
    const learned = treeNodes.find(n => n.id === node.id);
    const rank = Math.max(0, Math.trunc(Number(learned?.rank) || 0));
    if (!learned || rank <= 0) {
        return {
            ok: false, reason: "not_learned", node,
            error: `${node.name} is not learned yet (rank 0). Spend SP on [${node.id}] in the Skill Tree first.`,
        };
    }
    if (node.type === "passive") {
        return { ok: false, reason: "passive", node, error: `${node.name} is a passive — always on, not cast.` };
    }
    // MP
    const mp = Math.max(0, Math.trunc(Number(player?.mp) || 0));
    if (mp < node.mpCost) {
        return { ok: false, reason: "no_mp", node, rank, error: `${node.name} needs ${node.mpCost} MP (you have ${mp}). MP regenerates +3 each round end.` };
    }
    // Cooldown
    const cds = player?.cooldowns || {};
    const left = Math.max(0, Math.trunc(Number(cds[node.id]) || 0));
    if (left > 0) {
        return { ok: false, reason: "cooldown", node, rank, error: `${node.name} is cooling down (${left} round${left === 1 ? "" : "s"} left).` };
    }
    return { ok: true, node, rank, mpCost: node.mpCost, cooldown: node.cooldown };
}
