// SAO Living World v7.3 adapter.
// Parses the card's WORLD STATE, COMBAT, and SKILL TREE panels, then mirrors
// committed values into Game Manager without overwriting its scenario brief.
// Kept DOM/ST-free so the parser and reconciler can be exercised with node:test.

import {
    buildSaoTree,
    effectivePower,
    getSaoNode,
    isSaoTree,
    saoMaxHpForLevel,
    saoMaxMpForLevel,
} from "./saoSkillCatalog.js";

function parseIntLoose(raw) {
    const cleaned = String(raw ?? "").replace(/,/g, "").trim();
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.trunc(n) : null;
}

// SillyTavern Regex scripts can render the machine HUD as HTML for display.
// The card normally keeps the stored message Markdown-only, but this adapter
// also tolerates HTML-formatted chat exports and cards using persistent HTML.
function decodeHtmlEntities(value) {
    return String(value ?? "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
        .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))));
}

export function normalizeSaoMessage(rawText) {
    let text = String(rawText ?? "");
    if (/<\/?(?:div|span|p|br|strong|em|pre|code|li|h[1-6])\b/i.test(text)) {
        text = text
            .replace(/<br\b[^>]*>/gi, "\n")
            .replace(/<\/(?:div|p|pre|li|h[1-6])\s*>/gi, "\n")
            .replace(/<[^>]*>/g, "");
    }
    return decodeHtmlEntities(text)
        .replace(/\r/g, "")
        .replace(/[ \t]+$/gm, "")
        .replace(/\n{3,}/g, "\n\n");
}

function extractAfterHeader(text, headerMatch) {
    if (!headerMatch) return "";
    const rest = text.slice(headerMatch.index + headerMatch[0].length);
    const end = /^\s*\*\*\*\s*$/m.exec(rest);
    return (end ? rest.slice(0, end.index) : rest).trim();
}

// Split only on separators at top level. SAO uses the same middle dot between
// list entries and inside parentheses (e.g. "HP 44/90 · Armor 8").
export function splitSaoTopLevel(value, separator = "·") {
    const text = String(value ?? "");
    const out = [];
    let start = 0;
    let round = 0;
    let square = 0;
    let curly = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === "(") round++;
        else if (ch === ")") round = Math.max(0, round - 1);
        else if (ch === "[") square++;
        else if (ch === "]") square = Math.max(0, square - 1);
        else if (ch === "{") curly++;
        else if (ch === "}") curly = Math.max(0, curly - 1);

        if (!round && !square && !curly && text.startsWith(separator, i)) {
            const part = text.slice(start, i).trim();
            if (part) out.push(part);
            i += separator.length - 1;
            start = i + 1;
        }
    }
    const tail = text.slice(start).trim();
    if (tail) out.push(tail);
    return out;
}

function splitFirst(value, separator) {
    const text = String(value ?? "");
    const index = text.indexOf(separator);
    return index < 0 ? [text.trim(), ""] : [text.slice(0, index).trim(), text.slice(index + separator.length).trim()];
}

function parseDayLine(line) {
    if (!line) return null;
    const day = /\bDay\s+(\d+)/i.exec(line);
    const time = /\|\s*([0-9]{1,2}:[0-9]{2})\s*([A-Z]{2,5})\b/.exec(line);
    const date = /\bDay\s+\d+\s*[·|]\s*([^|]+?)\s*\|/.exec(line);
    return {
        raw: line,
        day: day ? parseIntLoose(day[1]) : null,
        date: date ? date[1].trim() : null,
        time: time ? time[1] : null,
        clock: time ? time[2] : null,
    };
}

function parseIdentity(line) {
    const rest = String(line ?? "").replace(/^Identity:\s*/i, "");
    const parts = splitSaoTopLevel(rest, "|");
    const name = parts.shift() || "";
    const metrics = parts.shift() || "";
    const roleAndKit = parts.join(" | ");
    const [rolePart, kitPart] = splitFirst(roleAndKit, "— Kit:");
    const lv = /\bLv\s*(\d+)/i.exec(metrics);
    const xp = /\bXP\s*([\d,]+)\s*\/\s*([\d,]+)/i.exec(metrics);
    const sp = /\bSP\s*(\d+)/i.exec(metrics);
    return {
        name: name.trim(),
        level: lv ? parseIntLoose(lv[1]) : null,
        exp: xp ? parseIntLoose(xp[1]) : null,
        expMax: xp ? parseIntLoose(xp[2]) : null,
        sp: sp ? parseIntLoose(sp[1]) : null,
        role: rolePart.trim(),
        kit: kitPart.trim(),
    };
}

function parseLoadout(rest) {
    return splitSaoTopLevel(rest).map((entry) => {
        const match = /^(.+?)\s+(✓|⏳\s*(\d+))(?:\s*\(([^)]*)\))?$/i.exec(entry);
        if (!match) return null;
        const meta = match[4] || "";
        const pow = /\bPow\s*(\d+)/i.exec(meta);
        const mp = /\bMP\s*(\d+)/i.exec(meta);
        const cd = /\bCD\s*(\d+)/i.exec(meta);
        return {
            name: match[1].trim(),
            ready: match[2] === "✓",
            cooldownLeft: match[3] ? parseIntLoose(match[3]) : 0,
            pow: pow ? parseIntLoose(pow[1]) : null,
            mpCost: mp ? parseIntLoose(mp[1]) : null,
            cooldown: cd ? parseIntLoose(cd[1]) : null,
            meta,
        };
    }).filter(Boolean);
}

function parseWorldCondition(line) {
    const rest = String(line ?? "").replace(/^Condition:\s*/i, "");
    const marker = /\s+[—-]\s+Resources:\s*/i;
    const idx = rest.search(marker);
    const conditionPart = idx >= 0 ? rest.slice(0, idx).trim() : rest.trim();
    const resourcePart = idx >= 0 ? rest.slice(idx).replace(marker, "").trim() : "";
    const hp = /\bHP\s*([\d,]+)\s*\/\s*([\d,]+)/i.exec(conditionPart);
    const mp = /\bMP\s*([\d,]+)\s*\/\s*([\d,]+)/i.exec(conditionPart);
    const currency = /¤\s*([\d,]+)/.exec(resourcePart);
    const party = /\bparty\s+(\d+)\s*\/\s*(\d+)/i.exec(resourcePart);
    const items = [];
    for (const token of splitSaoTopLevel(resourcePart)) {
        if (/^¤\s*[\d,]+$/i.test(token) || /^party\s+\d+\s*\/\s*\d+$/i.test(token)) continue;
        const item = /^(.+?)\s*[×x]\s*(\d+)$/i.exec(token);
        if (item) items.push({ name: item[1].trim(), qty: parseIntLoose(item[2]) });
    }
    let conditionText = conditionPart
        .replace(/\bHP\s*[\d,]+\s*\/\s*[\d,]+/i, "")
        .replace(/\bMP\s*[\d,]+\s*\/\s*[\d,]+/i, "")
        .replace(/[·|]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    conditionText = conditionText.replace(/^[,;\s]+|[,;\s]+$/g, "");
    return {
        hp: hp ? parseIntLoose(hp[1]) : null,
        hpMax: hp ? parseIntLoose(hp[2]) : null,
        mp: mp ? parseIntLoose(mp[1]) : null,
        mpMax: mp ? parseIntLoose(mp[2]) : null,
        currency: currency ? parseIntLoose(currency[1]) : null,
        items,
        potions: items, // backward-compatible alias for earlier adapter builds
        partyCount: party ? parseIntLoose(party[1]) : null,
        partyMax: party ? parseIntLoose(party[2]) : null,
        conditionText,
        resourceText: resourcePart,
    };
}

function parseWorldParty(rest) {
    return splitSaoTopLevel(rest).map((segment) => {
        const match = /^([^()]+?)\s*\((.*)\)$/.exec(segment);
        if (!match) return { name: segment.trim(), weapon: "", role: "" };
        const inner = splitSaoTopLevel(match[2]);
        return {
            name: match[1].trim(),
            weapon: inner[0] || "",
            role: inner.slice(1).join(" · "),
        };
    }).filter(member => member.name && !/^none$/i.test(member.name));
}

function parseEraLine(value) {
    const line = String(value ?? "").trim();
    const match = /^(.*?)\s+[—-]\s*Lane:\s*(.*?)\s+[—-]\s*Branch:\s*(.*)$/i.exec(line);
    if (!match) return { raw: line, code: line || null, lane: null, branch: null };
    return {
        raw: line,
        code: match[1].trim(),
        lane: match[2].trim(),
        branch: match[3].trim(),
    };
}

function parseWorldBlock(body) {
    const lines = String(body ?? "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const world = {
        dayLine: null, day: null, place: null, eraLine: null, era: null,
        campaignObjective: null, modes: [], mirror: null, source: null, arc: null,
        identity: null, loadout: [], condition: null, party: [],
        scene: null, openThreads: [],
    };
    for (const line of lines) {
        if (!world.dayLine && /^Day\s+\d+/i.test(line)) {
            world.dayLine = line;
            world.day = parseDayLine(line);
        } else if (line.startsWith("◆")) {
            world.place = line.replace(/^◆\s*/, "").trim();
        } else if (/^Era:/i.test(line)) {
            world.eraLine = line.replace(/^Era:\s*/i, "").trim();
            world.era = parseEraLine(world.eraLine);
        } else if (/^Campaign Objective:/i.test(line)) {
            const rest = line.replace(/^Campaign Objective:\s*/i, "");
            const modeSplit = /\s*\|\s*Modes:\s*/i.exec(rest);
            if (modeSplit) {
                const index = rest.search(/\s*\|\s*Modes:\s*/i);
                world.campaignObjective = rest.slice(0, index).trim();
                world.modes = splitSaoTopLevel(rest.slice(index).replace(/^\s*\|\s*Modes:\s*/i, ""));
            } else {
                world.campaignObjective = rest.trim();
            }
        } else if (/^Modes:/i.test(line)) {
            world.modes = splitSaoTopLevel(line.replace(/^Modes:\s*/i, ""));
        } else if (/^Mirror:/i.test(line)) {
            world.mirror = line.replace(/^Mirror:\s*/i, "").trim();
        } else if (/^Source:/i.test(line)) {
            world.source = line.replace(/^Source:\s*/i, "").trim();
            const arc = /\bArc:\s*([^·|]+)/i.exec(world.source);
            world.arc = arc ? arc[1].trim() : null;
        } else if (/^Identity:/i.test(line)) {
            world.identity = parseIdentity(line);
        } else if (/^Loadout:/i.test(line)) {
            world.loadout = parseLoadout(line.replace(/^Loadout:\s*/i, ""));
        } else if (/^Condition:/i.test(line)) {
            world.condition = parseWorldCondition(line);
        } else if (/^Party:/i.test(line)) {
            world.party = parseWorldParty(line.replace(/^Party:\s*/i, ""));
        } else if (/^Threads\s*[—-]\s*Current Scene:/i.test(line)) {
            world.scene = line.replace(/^Threads\s*[—-]\s*Current Scene:\s*/i, "").trim();
        } else if (/^Threads\s*[—-]\s*Open:/i.test(line)) {
            world.openThreads = splitSaoTopLevel(line.replace(/^Threads\s*[—-]\s*Open:\s*/i, ""), " · ");
        }
    }
    return world;
}

function parseFoeList(rest) {
    return splitSaoTopLevel(rest).map((segment) => {
        const match = /^(.+?)\s*\((.*)\)$/.exec(segment);
        if (!match) return null;
        const details = match[2];
        const level = /\bLv\s*(\d+)/i.exec(details);
        const hp = /(?:HP\s*)?(\d+)\s*\/\s*(\d+)/i.exec(details);
        const name = match[1].trim();
        const countMatch = /[×x]\s*(\d+)\s*$/i.exec(name);
        return {
            name,
            count: countMatch ? parseIntLoose(countMatch[1]) : 1,
            sharedHp: /\bshared\b/i.test(details),
            level: level ? parseIntLoose(level[1]) : null,
            hp: hp ? parseIntLoose(hp[1]) : null,
            hpMax: hp ? parseIntLoose(hp[2]) : null,
        };
    }).filter(Boolean);
}

function parseCombatParty(rest) {
    return splitSaoTopLevel(rest).map((segment) => {
        const hp = /^(.+?)\s+HP\s+.*?(\d+)\s*\/\s*(\d+)(?:.*?\bMP\s*(\d+)\s*\/\s*(\d+))?/i.exec(segment);
        if (!hp) return null;
        return {
            name: hp[1].trim(),
            hp: parseIntLoose(hp[2]),
            hpMax: parseIntLoose(hp[3]),
            mp: hp[4] ? parseIntLoose(hp[4]) : null,
            mpMax: hp[5] ? parseIntLoose(hp[5]) : null,
        };
    }).filter(Boolean);
}

function parseCombatSkills(rest) {
    const parsed = [];
    let inheritedOwner = "";
    for (const segment of splitSaoTopLevel(rest)) {
        let body = segment;
        const ownerPart = /^(.+?)\s+[—-]\s+(.+)$/.exec(segment);
        if (ownerPart) {
            inheritedOwner = ownerPart[1].trim();
            body = ownerPart[2].trim();
        }
        const match = /^(.+?)\s+(✓|⏳\s*(\d+))(?:\s*\(([^)]*)\))?$/i.exec(body);
        if (!match) continue;
        const meta = match[4] || "";
        parsed.push({
            owner: inheritedOwner,
            name: match[1].trim(),
            cooldownLeft: match[3] ? parseIntLoose(match[3]) : 0,
            pow: (m => m ? parseIntLoose(m[1]) : null)(/\bPow\s*(\d+)/i.exec(meta)),
            mpCost: (m => m ? parseIntLoose(m[1]) : null)(/\bMP\s*(\d+)/i.exec(meta)),
            cooldown: (m => m ? parseIntLoose(m[1]) : null)(/\bCD\s*(\d+)/i.exec(meta)),
            meta,
        });
    }
    return parsed;
}

function parseCombatStatuses(rest) {
    return splitSaoTopLevel(rest).map((segment) => {
        const match = /^(.+?)\s+(.+?)\s*\((\d+)\)$/.exec(segment);
        if (!match) return null;
        return { owner: match[1].trim(), name: match[2].trim(), duration: parseIntLoose(match[3]) };
    }).filter(Boolean);
}

function parseCombatBlock(header, body) {
    const roundMatch = /\bR(\d+)\b/i.exec(header);
    const combat = {
        round: roundMatch ? parseIntLoose(roundMatch[1]) : null,
        foes: [], party: [], skills: [], statuses: [], statusLinePresent: false,
        turnOrder: null, log: null, commands: null,
    };
    const lines = String(body ?? "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    for (const line of lines) {
        if (/^Foes:/i.test(line)) {
            combat.foes = parseFoeList(line.replace(/^Foes:\s*/i, ""));
        } else if (/^Party:/i.test(line)) {
            combat.party = parseCombatParty(line.replace(/^Party:\s*/i, ""));
        } else if (/^Skills:/i.test(line)) {
            combat.skills = parseCombatSkills(line.replace(/^Skills:\s*/i, ""));
        } else if (/^Status:/i.test(line)) {
            combat.statusLinePresent = true;
            const rest = line.replace(/^Status:\s*/i, "");
            combat.statuses = /^none$/i.test(rest) ? [] : parseCombatStatuses(rest);
        } else if (/^Turn order:/i.test(line)) {
            combat.turnOrder = line.replace(/^Turn order:\s*/i, "").trim();
        } else if (/^Log\s*[—-]/i.test(line)) {
            combat.log = line.replace(/^Log\s*[—-]\s*/i, "").trim();
        } else if (/^Commands:/i.test(line)) {
            combat.commands = line.replace(/^Commands:\s*/i, "").trim();
        }
    }
    if (combat.round === null) {
        const roundFromLog = /\bR(\d+)\s*:/i.exec(combat.log || "");
        if (roundFromLog) combat.round = parseIntLoose(roundFromLog[1]);
    }
    return combat;
}

function parseSkillTreeBlock(text) {
    const match = /(🌳\s*SKILL TREE[^\n]*\r?\n(?:(?!\*\*\*|###)[^\n]*(?:\r?\n|$))*)/i.exec(text);
    if (!match) return null;
    const block = match[1];
    const head = /🌳\s*SKILL TREE\s*·\s*([^·\n]+?)\s*·\s*Lv\s*(\d+)\s*·\s*SP\s*(\d+)/i.exec(block);
    const ranks = {};
    const nodeRe = /\[([SMGHARDWB]\d{2})\]\s+[^●○✗→\n]+?\s+([●○]{1,3}|✗)/gi;
    let node;
    while ((node = nodeRe.exec(block)) !== null) {
        const id = node[1].toUpperCase();
        const pips = node[2];
        ranks[id] = pips === "✗" ? 0 : (pips.match(/●/g) || []).length;
    }
    return {
        raw: block.trim(),
        name: head ? head[1].trim() : null,
        level: head ? parseIntLoose(head[2]) : null,
        sp: head ? parseIntLoose(head[3]) : null,
        ranks,
    };
}

export function parseSaoV73Message(rawText) {
    const text = normalizeSaoMessage(rawText);
    const result = { detected: false, kind: null, world: null, combat: null, tree: null };

    // Accept the exact canonical Markdown form, the card's compact Markdown
    // variant (which may omit closing ###), and the visible HTML panel title.
    const worldHeader = /^(?:###\s*WORLD STATE\s*(?:###)?|⚔\s*SWORD ART ONLINE\s*[—-]\s*WORLD STATE)\s*$/im.exec(text);
    if (worldHeader) {
        result.detected = true;
        result.kind = "world";
        result.world = parseWorldBlock(extractAfterHeader(text, worldHeader));
    }

    const combatHeader = /^(?:###\s*⚔\s*COMBAT[^\n]*|⚔\s*COMBAT)\s*$/im.exec(text);
    if (combatHeader) {
        result.detected = true;
        if (!result.kind) result.kind = "combat";
        result.combat = parseCombatBlock(combatHeader[0], extractAfterHeader(text, combatHeader));
    }

    const tree = parseSkillTreeBlock(text);
    if (tree) {
        result.detected = true;
        if (!result.kind) result.kind = "tree";
        result.tree = tree;
    }
    return result;
}

function sameValue(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

// Reconciles parsed SAO HUD data into Game Manager's per-chat state.
// The HUD is treated as a final committed readout; this function does not
// calculate narrative outcomes or replace the scenario brief.
export function syncStateFromV73(data, parsed, { makeId = () => `id_${Math.random().toString(36).slice(2, 9)}`, playerName = "Player" } = {}) {
    if (!data || !parsed?.detected) return { changed: false, updates: [] };
    const resolvedPlayerName = String(playerName || "Player").trim() || "Player";
    const isPlayerAlias = name => /^(?:you|yourself|your character|the player|player|player character)$/i.test(String(name || "").trim());
    // Prefer the campaign's established in-fiction identity over the UI persona
    // label when a compact combat HUD writes only "you".
    const rememberedPlayerName = data.saoCampaign?.identity?.name;
    const activePlayerName = rememberedPlayerName && !isPlayerAlias(rememberedPlayerName)
        ? String(rememberedPlayerName).trim() : resolvedPlayerName;
    const resolveActorName = name => isPlayerAlias(name) ? activePlayerName : String(name || "").trim();
    data.characters ||= [];
    data.enemies ||= [];
    data.sharedResources ||= [];
    const updates = [];
    const mark = label => { if (!updates.includes(label)) updates.push(label); };

    // Older builds could create a literal sheet called "you". Adopt that
    // sheet as the current SillyTavern persona instead of leaving a duplicate.
    const legacyPlayerSheet = data.characters.find(char => isPlayerAlias(char.name));
    const namedPlayerSheet = data.characters.find(char => String(char.name || "").toLowerCase() === activePlayerName.toLowerCase());
    if (legacyPlayerSheet && !namedPlayerSheet && activePlayerName) {
        const oldName = legacyPlayerSheet.name;
        legacyPlayerSheet.aliases = [...new Set([...(legacyPlayerSheet.aliases || []), oldName])];
        legacyPlayerSheet.name = activePlayerName;
        mark(`Player sheet adopted as ${activePlayerName}`);
    }

    const ensureChar = (name, { role = "", level = null, player = false } = {}) => {
        const rawName = String(name || "").trim();
        const alias = isPlayerAlias(rawName);
        const clean = resolveActorName(rawName);
        const needle = clean.toLowerCase();
        const levelKnown = level !== null && level !== undefined && Number.isFinite(Number(level));
        const isPlayer = !!player || alias || needle === activePlayerName.toLowerCase() || needle === resolvedPlayerName.toLowerCase();
        if (!needle) return null;
        let char = data.characters.find(c => String(c.name || "").toLowerCase() === needle
            || (c.aliases || []).some(aliasName => String(aliasName).toLowerCase() === needle));
        if (!char) {
            const lv = levelKnown ? Math.max(1, Math.trunc(Number(level))) : null;
            char = {
                id: makeId(), name: clean,
                // Do not invent HP/MP caps for an NPC whose level is not in
                // the HUD. Their exact combat values are added when shown.
                resources: levelKnown ? [
                    { id: makeId(), name: "Health", value: saoMaxHpForLevel(lv), min: 0, max: saoMaxHpForLevel(lv), always_inject: true },
                    { id: makeId(), name: "Mana", value: saoMaxMpForLevel(lv), min: 0, max: saoMaxMpForLevel(lv) },
                ] : [],
                attributes: [], traits: [], inventory: [], skills: [], passives: [], statuses: [],
                progression: {
                    level: levelKnown ? lv : (isPlayer ? 1 : null),
                    level_known: !!levelKnown || isPlayer,
                    exp: 0, skill_points: isPlayer ? 1 : 0, attr_points: 0,
                },
                ...(isPlayer ? { skillTree: buildSaoTree([]), saoPlayerInitialized: true } : {}),
            };
            if (role) char.traits.push({ id: makeId(), name: "Role", value: role });
            data.characters.push(char);
            mark(`Added ${char.name}`);
        }
        for (const key of ["resources", "traits", "inventory", "skills", "passives", "statuses"]) {
            if (!Array.isArray(char[key])) char[key] = [];
        }
        if (!char.progression || typeof char.progression !== "object") {
            char.progression = { level: levelKnown ? Math.max(1, Math.trunc(Number(level))) : (isPlayer ? 1 : null), level_known: !!levelKnown || isPlayer, exp: 0, skill_points: isPlayer ? 1 : 0, attr_points: 0 };
        }
        if (levelKnown) {
            const lv = Math.max(1, Math.trunc(Number(level)));
            if (Number(char.progression.level) !== lv) char.progression.level = lv;
            char.progression.level_known = true;
        } else if (isPlayer && !char.saoPlayerInitialized) {
            const progression = char.progression;
            const hasEstablishedTrack = progression.level_known === true
                || (Number(progression.level) > 1)
                || (Number(progression.exp) > 0)
                || (Number(progression.skill_points) > 0)
                || (char.skillTree?.nodes || []).some(node => Number(node.rank) > 0);
            if (!hasEstablishedTrack) {
                // SAO v7.3 clean-slate default: Lv 1, XP 0, 1 starting SP.
                // A premade/higher-level start must state its actual track in
                // the WORLD STATE HUD; explicit HUD values always win.
                progression.level = 1;
                progression.level_known = true;
                progression.exp = 0;
                progression.skill_points = Math.max(1, Number(progression.skill_points) || 0);
                mark(`${char.name}: initialized SAO starting progression`);
            }
            char.saoPlayerInitialized = true;
        } else if (char.progression.level_known === undefined && (char.progression.level === null || char.progression.level === undefined)) {
            char.progression.level_known = false;
        }
        if (isPlayer && !isSaoTree(char.skillTree)) {
            // A pre-existing Game Manager character sheet may predate SAO mode.
            // Give the player the canonical SAO tree so SAO XP/SP math and the
            // skill-loadout injection are active from the first parsed HUD.
            char.skillTree = buildSaoTree([]);
            mark(`${char.name}: SAO skill tree initialized`);
        }
        if (isPlayer) char.saoPlayerInitialized = true;
        return char;
    };

    const setRes = (sheet, nameRe, defaultName, value, max) => {
        sheet.resources ||= [];
        let res = sheet.resources.find(resource => nameRe.test(String(resource.name || "")));
        if (!res) {
            res = { id: makeId(), name: defaultName, value: value ?? max ?? 100, min: 0, max: max ?? value ?? 100 };
            sheet.resources.push(res);
            mark(`${sheet.name}: added ${defaultName}`);
        }
        let changed = false;
        if (max !== null && max !== undefined && Number(res.max) !== Number(max)) { res.max = max; changed = true; }
        if (value !== null && value !== undefined && Number(res.value) !== Number(value)) { res.value = value; changed = true; }
        if (changed) mark(`${sheet.name}: ${defaultName}`);
        return res;
    };

    const setCd = (sheet, skillName, cdLeft) => {
        if (!sheet?.skills?.length) return;
        const n = String(skillName || "").trim().toLowerCase();
        const skill = sheet.skills.find(entry => String(entry.name || "").trim().toLowerCase() === n);
        if (skill) {
            const value = Math.max(0, Math.trunc(Number(cdLeft) || 0));
            if (Number(skill.cooldown_left || 0) !== value) {
                skill.cooldown_left = value;
                mark(`${sheet.name}: ${skill.name} cooldown`);
            }
        }
    };

    const ensureLoadoutSkill = (sheet, loadout) => {
        if (!sheet) return;
        const key = String(loadout.name || "").trim().toLowerCase();
        // The Card's compact HUD sometimes omits Pow/MP/CD metadata. The SAO
        // skill tree carries canonical mechanics, so use its matching node as
        // a fallback rather than dropping an otherwise valid learned skill.
        const node = sheet.skillTree?.nodes?.find(entry => String(entry.name || "").trim().toLowerCase() === key);
        const hasMechanics = Number.isFinite(loadout.pow) || Number.isFinite(loadout.mpCost)
            || Number.isFinite(loadout.cooldown) || !!node;
        if (!key || !hasMechanics) return; // Guard/Potion/ordinary utility chips are not skills.
        sheet.skills ||= [];
        let skill = sheet.skills.find(entry => String(entry.name || "").trim().toLowerCase() === key);
        const mpCost = loadout.mpCost ?? node?.mpCost ?? null;
        const cooldown = loadout.cooldown ?? node?.cooldown ?? null;
        const pow = loadout.pow ?? (node ? effectivePower(node, Math.max(1, Number(node.rank) || 1)) : null);
        if (!skill) {
            skill = {
                id: makeId(), name: loadout.name, cost: mpCost ? `${mpCost} MP` : "",
                cooldown: cooldown ?? 0, cooldown_left: loadout.cooldownLeft || 0,
                description: `Observed in the SAO v7.3 Loadout HUD${pow !== null ? `; Pow ${pow}` : ""}.`,
                saoHudObserved: true,
            };
            sheet.skills.push(skill);
            mark(`${sheet.name}: loadout ${loadout.name}`);
        } else {
            if (cooldown !== null && Number(skill.cooldown) !== cooldown) skill.cooldown = cooldown;
            if (mpCost !== null) skill.cost = `${mpCost} MP`;
            skill.cooldown_left = Math.max(0, Number(loadout.cooldownLeft) || 0);
        }
    };

    const setTrait = (sheet, name, value) => {
        if (!value) return;
        sheet.traits ||= [];
        let trait = sheet.traits.find(entry => String(entry.name || "").toLowerCase() === name.toLowerCase());
        if (!trait) {
            trait = { id: makeId(), name, value };
            sheet.traits.push(trait);
            mark(`${sheet.name}: ${name}`);
        } else if (trait.value !== value) {
            trait.value = value;
            mark(`${sheet.name}: ${name}`);
        }
    };

    const syncConditionStatuses = (sheet, conditionText) => {
        if (!sheet) return;
        sheet.statuses ||= [];
        const text = String(conditionText || "").trim();
        const names = (!text || /^(?:—|--|none|normal|no conditions?)$/i.test(text))
            ? []
            : text.split(/\s*[,;]\s*/).map(value => value.trim()).filter(Boolean);
        const active = new Set(names.map(name => name.toLowerCase()));
        for (const name of names) {
            // Reuse an existing tracker-created status when it describes the
            // same condition; do not create a duplicate just because its
            // provenance was originally recorded by the post-pass.
            let status = sheet.statuses.find(entry => String(entry.name || "").toLowerCase() === name.toLowerCase());
            if (!status) {
                status = { id: makeId(), name, effect: "Condition synchronized from the SAO World State HUD.", saoSource: "v73_condition" };
                sheet.statuses.push(status);
                mark(`${sheet.name}: condition ${name}`);
            } else if (status.saoSource !== "v73_condition") {
                status.saoSource = "v73_condition";
                if (!status.effect) status.effect = "Condition synchronized from the SAO World State HUD.";
            }
        }
        const before = sheet.statuses.length;
        sheet.statuses = sheet.statuses.filter(status => status.saoSource !== "v73_condition" || active.has(String(status.name || "").toLowerCase()));
        if (sheet.statuses.length !== before) mark(`${sheet.name}: cleared SAO condition`);
    };

    const setInventoryQty = (sheet, name, qty) => {
        if (!name || qty === null || qty === undefined) return;
        sheet.inventory ||= [];
        const item = sheet.inventory.find(entry => String(entry.name || "").toLowerCase() === name.toLowerCase());
        if (!item) {
            sheet.inventory.push({ id: makeId(), name, qty, description: "Quantity synchronized from the SAO Living World HUD." });
            mark(`${sheet.name}: ${name} ×${qty}`);
        } else if (Number(item.qty) !== Number(qty)) {
            item.qty = qty;
            mark(`${sheet.name}: ${name} ×${qty}`);
        }
    };

    const ensureCampaign = () => {
        if (!data.saoCampaign || typeof data.saoCampaign !== "object" || Array.isArray(data.saoCampaign)) {
            data.saoCampaign = { version: "7.3", wallets: {} };
            mark("SAO campaign initialized");
        }
        if (!data.saoCampaign.wallets || typeof data.saoCampaign.wallets !== "object") data.saoCampaign.wallets = {};
        return data.saoCampaign;
    };

    const setCampaignFields = (fields) => {
        const campaign = ensureCampaign();
        for (const [key, value] of Object.entries(fields)) {
            if (!sameValue(campaign[key], value)) {
                campaign[key] = value;
                mark(`Campaign: ${key}`);
            }
        }
        return campaign;
    };

    const syncWallet = (campaign, world, amount) => {
        if (amount === null || amount === undefined) return;
        const lane = world.era?.lane || "WORLD";
        const era = world.era?.code || "UNSPECIFIED";
        const key = `${lane}:${era}`;
        if (Number(campaign.wallets[key]) !== Number(amount)) {
            campaign.wallets[key] = amount;
            mark(`Wallet ${key}: ¤ ${amount}`);
        }
        if (campaign.activeWalletKey !== key) {
            campaign.activeWalletKey = key;
            mark(`Active wallet: ${key}`);
        }
        let shared = data.sharedResources.find(item => item.saoWalletKey === key);
        if (!shared) {
            shared = {
                id: makeId(), name: `¤ (${key})`, qty: amount,
                description: `SAO wallet for ${key}. The active lane's displayed balance is synchronized from its HUD.`,
                saoWalletKey: key, always_inject: false,
            };
            data.sharedResources.push(shared);
            mark(`Added wallet ${key}`);
        } else if (Number(shared.qty) !== Number(amount)) {
            shared.qty = amount;
            mark(`Updated wallet ${key}`);
        }
    };

    const syncSaoReward = (char, node, rank) => {
        const container = node.type === "passive" ? "passives" : (node.type === "active" || node.type === "stance" ? "skills" : null);
        if (!container) return;
        char[container] ||= [];
        const list = char[container];
        let entry = list.find(item => item.from_tree === node.id);
        if (rank <= 0) {
            if (entry) {
                char[container] = list.filter(item => item !== entry);
                mark(`${char.name}: removed ${node.name}`);
            }
            return;
        }
        const rankNum = Math.max(1, Math.min(node.maxRank || 3, rank));
        const pow = effectivePower(node, rankNum);
        const description = [
            `[${node.id} · Rank ${rankNum}/${node.maxRank || 3}]`,
            pow > 0 ? `${node.type === "passive" ? "Bonus" : "Pow"} ${pow}` : "",
            node.mpCost > 0 ? `${node.mpCost} MP` : "",
            node.cooldown > 0 ? `Cooldown: ${node.cooldown} turns` : "",
            node.description || "",
        ].filter(Boolean).join(" · ");
        if (!entry) {
            entry = { id: makeId(), name: node.name, from_tree: node.id };
            list.push(entry);
            mark(`${char.name}: learned ${node.name}`);
        }
        entry.name = node.name;
        entry.description = description;
        if (container === "skills") {
            entry.cost = node.mpCost > 0 ? `${node.mpCost} MP` : "";
            entry.cooldown = Math.max(0, Number(node.cooldown) || 0);
            entry.cooldown_left = Math.max(0, Number(entry.cooldown_left) || 0);
        } else {
            entry.ptype = "special";
        }
    };

    const syncManaWellCap = (char) => {
        if (!char?.skillTree?.nodes?.length) return;
        const level = Math.max(1, Number(char.progression?.level) || 1);
        const manaNode = char.skillTree.nodes.find(node => node.id === "M11");
        const manaRank = Math.max(0, Number(manaNode?.rank) || 0);
        const manaBonus = manaRank > 0 ? effectivePower(manaNode, manaRank) : 0;
        const maxMp = saoMaxMpForLevel(level) + manaBonus;
        const res = setRes(char, /^(mp|mana)/i, "Mana", null, maxMp);
        if (Number(res.value) > maxMp) res.value = maxMp;
    };

    // 1. WORLD STATE — authoritative current campaign snapshot.
    const world = parsed.world;
    if (world) {
        for (const existingEnemy of data.enemies) existingEnemy.saoActive = false;
        const campaign = setCampaignFields({
            version: "7.3",
            dayLine: world.dayLine,
            day: world.day,
            place: world.place,
            era: world.era,
            campaignObjective: world.campaignObjective,
            modes: world.modes,
            mirror: world.mirror,
            source: world.source,
            arc: world.arc,
            currentScene: world.scene,
            openThreads: world.openThreads,
            conditionText: world.condition?.conditionText || null,
            identity: world.identity ? {
                name: resolveActorName(world.identity.name),
                level: world.identity.level,
                exp: world.identity.exp,
                expMax: world.identity.expMax,
                sp: world.identity.sp,
                role: world.identity.role,
                kit: world.identity.kit,
            } : null,
            activeParty: world.party,
            combat: null,
        });

        const identity = world.identity;
        const mainName = identity?.name || activePlayerName || data.characters[0]?.name || "Player";
        const main = ensureChar(mainName, { level: identity?.level ?? null, player: true });
        if (main && identity) {
            main.progression ||= { level: 1, exp: 0, skill_points: 1 };
            if (identity.level !== null && Number(main.progression.level) !== identity.level) { main.progression.level = identity.level; mark(`${main.name}: Lv ${identity.level}`); }
            if (identity.exp !== null && Number(main.progression.exp) !== identity.exp) { main.progression.exp = identity.exp; mark(`${main.name}: XP ${identity.exp}`); }
            if (identity.sp !== null && Number(main.progression.skill_points) !== identity.sp) { main.progression.skill_points = identity.sp; mark(`${main.name}: ${identity.sp} SP`); }
            if (identity.role) setTrait(main, "Role", identity.role);
            if (identity.kit) setTrait(main, "Loadout", identity.kit);
        }

        if (main && world.condition) {
            const condition = world.condition;
            if (condition.currency === null && campaign.activeWalletKey) {
                const activeKey = `${world.era?.lane || "WORLD"}:${world.era?.code || "UNSPECIFIED"}`;
                if (campaign.activeWalletKey !== activeKey) campaign.activeWalletKey = null;
            }
            if (condition.hp !== null || condition.hpMax !== null) setRes(main, /^(hp|health)/i, "Health", condition.hp, condition.hpMax);
            if (condition.mp !== null || condition.mpMax !== null) setRes(main, /^(mp|mana)/i, "Mana", condition.mp, condition.mpMax);
            for (const item of condition.items || []) setInventoryQty(main, item.name, item.qty);
            syncConditionStatuses(main, condition.conditionText);
            // A peaceful HUD means the turn-based combat panel has closed. Its
            // round-count statuses should no longer linger as active combat chips;
            // any continuing injury/condition is represented by Condition:.
            for (const char of data.characters) {
                const before = (char.statuses || []).length;
                char.statuses = (char.statuses || []).filter(status => status.saoSource !== "v73_combat");
                if (char.statuses.length !== before) mark(`${char.name}: combat statuses cleared`);
            }
            for (const enemy of data.enemies) {
                const before = (enemy.statuses || []).length;
                enemy.statuses = (enemy.statuses || []).filter(status => status.saoSource !== "v73_combat");
                if (enemy.statuses.length !== before) mark(`${enemy.name}: combat statuses cleared`);
            }
            syncWallet(campaign, world, condition.currency);
        }
        if (main) {
            for (const skill of world.loadout || []) {
                ensureLoadoutSkill(main, skill);
                setCd(main, skill.name, skill.cooldownLeft);
            }
        }

        for (const member of world.party || []) {
            // Party HUD entries expose role/equipment but not ally levels.
            // Never copy the player's level onto an NPC; unknown stays unknown.
            const ally = ensureChar(member.name, { role: member.role });
            if (ally) {
                if (!ally.progression || typeof ally.progression !== "object") {
                    ally.progression = { level: null, level_known: false, exp: 0, skill_points: 0, attr_points: 0 };
                    mark(`${ally.name}: progression initialized (level unknown)`);
                }
                if (member.weapon) setTrait(ally, "Weapon", member.weapon);
                if (member.role) setTrait(ally, "Role", member.role);
            }
        }
    }

    // 2. COMBAT HUD — current values for the active party and active foes.
    const combat = parsed.combat;
    if (combat) {
        const campaign = ensureCampaign();
        for (const existingEnemy of data.enemies) existingEnemy.saoActive = false;
        setCampaignFields({
            combat: {
                round: combat.round,
                foes: combat.foes,
                party: (combat.party || []).map(member => ({ ...member, name: resolveActorName(member.name) })),
                turnOrder: combat.turnOrder ? combat.turnOrder.replace(/\byou\b/gi, activePlayerName) : null,
                log: combat.log ? combat.log.replace(/\byou\b/gi, activePlayerName) : null,
                commands: combat.commands,
                statuses: (combat.statuses || []).map(status => ({ ...status, owner: resolveActorName(status.owner) })),
            },
        });
        if (!(parsed.world?.identity) && (combat.party || []).some(member => isPlayerAlias(member.name))) {
            const player = ensureChar(activePlayerName, { player: true });
            if (player) setCampaignFields({ identity: { name: player.name, level: player.progression?.level ?? null, exp: player.progression?.exp ?? 0, sp: player.progression?.skill_points ?? 0 } });
        }
        for (const member of combat.party || []) {
            const char = ensureChar(member.name);
            if (!char) continue;
            setRes(char, /^(hp|health)/i, "Health", member.hp, member.hpMax);
            if (member.mp !== null || member.mpMax !== null) setRes(char, /^(mp|mana)/i, "Mana", member.mp, member.mpMax);
        }
        for (const skill of combat.skills || []) {
            const ownerName = skill.owner ? resolveActorName(skill.owner) : resolvedPlayerName;
            const char = data.characters.find(entry => String(entry.name || "").toLowerCase() === ownerName.toLowerCase())
                || (!skill.owner ? data.characters[0] : null);
            if (char) {
                ensureLoadoutSkill(char, skill);
                setCd(char, skill.name, skill.cooldownLeft);
            }
        }
        for (const foe of combat.foes || []) {
            let enemy = data.enemies.find(entry => String(entry.name || "").toLowerCase() === foe.name.toLowerCase());
            if (!enemy) {
                enemy = {
                    id: makeId(), name: foe.name, saoActive: true, saoEnemy: true,
                    saoGroupCount: foe.count || 1,
                    saoSharedHp: !!foe.sharedHp,
                    resources: [{ id: makeId(), name: "Health", value: foe.hp ?? foe.hpMax ?? 100, min: 0, max: foe.hpMax ?? foe.hp ?? 100 }],
                    attributes: [], traits: [], inventory: [], skills: [], passives: [], statuses: [],
                    progression: { level: foe.level ?? null, level_known: foe.level !== null && foe.level !== undefined, exp: 0, skill_points: 0 },
                };
                data.enemies.push(enemy);
                mark(`Enemy added: ${foe.name}`);
            } else {
                enemy.saoActive = true;
                enemy.saoEnemy = true;
                const groupCount = foe.count || 1;
                if (Number(enemy.saoGroupCount || 1) !== groupCount) { enemy.saoGroupCount = groupCount; mark(`Enemy ${foe.name}: group ×${groupCount}`); }
                if (!!enemy.saoSharedHp !== !!foe.sharedHp) { enemy.saoSharedHp = !!foe.sharedHp; mark(`Enemy ${foe.name}: shared HP ${foe.sharedHp ? "on" : "off"}`); }
                if (foe.level !== null && foe.level !== undefined && Number(enemy.progression?.level) !== foe.level) {
                    enemy.progression = { ...(enemy.progression || {}), level: foe.level, level_known: true };
                    mark(`Enemy ${foe.name}: Lv ${foe.level}`);
                } else if (foe.level !== null && foe.level !== undefined && enemy.progression) {
                    enemy.progression.level_known = true;
                }
                if (foe.hp !== null || foe.hpMax !== null) setRes(enemy, /^(hp|health)/i, "Health", foe.hp, foe.hpMax);
            }
        }
        if (combat.statusLinePresent) {
            const active = new Set();
            for (const status of combat.statuses) {
                const ownerName = resolveActorName(status.owner);
                const target = [...data.characters, ...data.enemies].find(entry => String(entry.name || "").toLowerCase() === ownerName.toLowerCase());
                if (!target) continue;
                target.statuses ||= [];
                const key = `${target.id}:${status.name.toLowerCase()}`;
                active.add(key);
                let current = target.statuses.find(entry => entry.saoSource === "v73_combat" && String(entry.name || "").toLowerCase() === status.name.toLowerCase());
                if (!current) {
                    current = { id: makeId(), name: status.name, effect: `SAO combat status; ${status.duration} round(s) remaining.`, saoSource: "v73_combat", saoDuration: status.duration };
                    target.statuses.push(current);
                    mark(`${target.name}: ${status.name}`);
                } else if (Number(current.saoDuration) !== Number(status.duration)) {
                    current.saoDuration = status.duration;
                    current.effect = `SAO combat status; ${status.duration} round(s) remaining.`;
                    mark(`${target.name}: ${status.name} (${status.duration})`);
                }
            }
            for (const target of [...data.characters, ...data.enemies]) {
                target.statuses = (target.statuses || []).filter(status => status.saoSource !== "v73_combat" || active.has(`${target.id}:${String(status.name || "").toLowerCase()}`));
            }
        }
    }

    // 3. SKILL TREE panel — synchronize exact node ranks and their sheet rewards.
    const tree = parsed.tree;
    if (tree) {
        const targetName = tree.name || resolvedPlayerName || data.characters[0]?.name || "Player";
        const target = ensureChar(targetName, { level: tree.level ?? null, player: true });
        if (target) {
            if (!isSaoTree(target.skillTree)) target.skillTree = buildSaoTree([]);
            target.progression ||= { level: 1, exp: 0, skill_points: 1 };
            if (tree.level !== null && Number(target.progression.level) !== tree.level) { target.progression.level = tree.level; mark(`${target.name}: Lv ${tree.level}`); }
            if (tree.sp !== null && Number(target.progression.skill_points) !== tree.sp) { target.progression.skill_points = tree.sp; mark(`${target.name}: ${tree.sp} SP`); }
            for (const [id, rank] of Object.entries(tree.ranks || {})) {
                let node = target.skillTree.nodes.find(entry => entry.id.toUpperCase() === id);
                if (!node) {
                    const meta = getSaoNode(id);
                    if (!meta) continue;
                    node = { ...meta, rank: 0, unlocked: false };
                    target.skillTree.nodes.push(node);
                }
                const nextRank = Math.max(0, Math.min(node.maxRank || 3, rank));
                if (Number(node.rank || 0) !== nextRank) {
                    node.rank = nextRank;
                    node.unlocked = nextRank > 0;
                    mark(`${target.name}: ${node.name} r${nextRank}`);
                }
                syncSaoReward(target, node, nextRank);
            }
            syncManaWellCap(target);
        }
    }

    return { changed: updates.length > 0, updates };
}
