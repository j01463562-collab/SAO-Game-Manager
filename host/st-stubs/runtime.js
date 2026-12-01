// SillyTavern browser sandbox runtime shared across all host stub modules.
// Preserves extension_settings and chat/chatMetadata in localStorage and
// provides a simulated ConnectionManagerRequestService pre-seeded for Sword Art Online
// (Floor 74 Aincrad / Cardinal System) so party sheets, SAO HP bars,
// 8-class skill trees, hotbar, dice, and combat work immediately on load.

import { buildSaoTree, effectivePower, saoMaxHpForLevel, saoMaxMpForLevel } from "/scripts/extensions/third-party/SAO-Game-Manager/core/saoSkillCatalog.js";

const SETTINGS_KEY = "gm_st_sandbox_settings_v3_sao";
const CHAT_KEY = "gm_st_sandbox_chat_v3_sao";

export const event_types = {
    CHAT_CHANGED: "chat_changed",
    MESSAGE_SENT: "message_sent",
    GENERATION_AFTER_COMMANDS: "generation_after_commands",
    MESSAGE_RECEIVED: "message_received",
    USER_MESSAGE_RENDERED: "user_message_rendered",
    CHARACTER_MESSAGE_RENDERED: "character_message_rendered",
    MESSAGE_SWIPED: "message_swiped",
    MESSAGE_SWIPE_DELETED: "message_swipe_deleted",
    GENERATION_ENDED: "generation_ended",
    MORE_MESSAGES_LOADED: "more_messages_loaded",
    MESSAGE_DELETED: "message_deleted",
    SWIPED: "swiped",
    WORLDINFO_ENTRIES_LOADED: "worldinfo_entries_loaded",
    CONNECTION_PROFILE_LOADED: "connection_profile_loaded",
};

export const system_message_types = {
    NARRATOR: "narrator",
    GENERIC: "generic",
};

class AsyncEventEmitter {
    constructor() {
        this._listeners = new Map();
    }
    on(event, fn) {
        if (!this._listeners.has(event)) this._listeners.set(event, []);
        this._listeners.get(event).push(fn);
        return this;
    }
    once(event, fn) {
        const wrapper = async (...args) => {
            this.removeListener(event, wrapper);
            return await fn(...args);
        };
        return this.on(event, wrapper);
    }
    removeListener(event, fn) {
        const arr = this._listeners.get(event);
        if (!arr) return this;
        const idx = arr.indexOf(fn);
        if (idx !== -1) arr.splice(idx, 1);
        return this;
    }
    off(event, fn) {
        return this.removeListener(event, fn);
    }
    async emit(event, ...args) {
        const arr = [...(this._listeners.get(event) || [])];
        for (const fn of arr) {
            await fn(...args);
        }
    }
}

function buildSeededSaoChar({ id, name, hp, hpMax, st, stMax, mp, mpMax, level, exp, sp, attrs, items, starterNodes }) {
    const tree = buildSaoTree(starterNodes);
    const skills = [];
    const passives = [];

    for (const node of tree.nodes) {
        if (node.rank > 0) {
            if (node.type === "passive") {
                const entryId = `gm_seed_${id}_${node.id}`;
                const pEntry = {
                    id: entryId,
                    name: node.name,
                    ptype: "special",
                    description: `[${node.id} · Rank ${node.rank}/${node.maxRank}] ${node.description}`,
                    from_tree: node.id,
                };
                passives.push(pEntry);
                node.applied = { kind: "entry", type: "passive", entryId };
            } else {
                const entryId = `gm_seed_${id}_${node.id}`;
                const sEntry = {
                    id: entryId,
                    name: node.name,
                    cost: node.mpCost ? `${node.mpCost} MP` : "",
                    cooldown: node.cooldown || 0,
                    cooldown_left: 0,
                    description: `[${node.id} · Rank ${node.rank}/${node.maxRank}] Pow ${effectivePower(node, node.rank)} · ${node.description}`,
                    from_tree: node.id,
                };
                skills.push(sEntry);
                node.applied = { kind: "entry", type: "skill", entryId };
            }
        }
    }

    return {
        id,
        name,
        progression: { level, exp, skill_points: sp },
        resources: [
            { id: `gm_${id}_hp`, name: "Health", value: hp, min: 0, max: hpMax, always_inject: true },
            { id: `gm_${id}_st`, name: "Stamina", value: st, min: 0, max: stMax },
            { id: `gm_${id}_mp`, name: "Mana", value: mp, min: 0, max: mpMax },
        ],
        attributes: attrs.map((a, idx) => ({ id: `gm_${id}_attr_${idx}`, name: a.name, value: a.value })),
        traits: [],
        inventory: items.map((it, idx) => ({ id: `gm_${id}_item_${idx}`, name: it.name, qty: it.qty, description: it.desc })),
        skills,
        passives,
        statuses: [],
        skillTree: tree,
    };
}

function defaultChatState() {
    const kirito = buildSeededSaoChar({
        id: "gm_sao_kirito",
        name: "Kirito",
        hp: 290, hpMax: saoMaxHpForLevel(14),
        st: 112, stMax: 140,
        mp: 30, mpMax: saoMaxMpForLevel(14),
        level: 14, exp: 420, sp: 6,
        attrs: [
            { name: "Strength", value: 18 },
            { name: "Agility", value: 21 },
            { name: "Dexterity", value: 16 },
            { name: "Vitality", value: 14 },
        ],
        items: [
            { name: "Elucidator", qty: 1, desc: "Monster-drop demonic one-handed longsword." },
            { name: "Dark Repulser", qty: 1, desc: "Crystallite ingot sword forged by Lisbeth." },
            { name: "Potion", qty: 2, desc: "Restores 40 HP on consumption." },
        ],
        starterNodes: ["S11", "S11", "S21", "S12"],
    });

    const asuna = buildSeededSaoChar({
        id: "gm_sao_asuna",
        name: "Asuna",
        hp: 138, hpMax: saoMaxHpForLevel(14), // 38% -> Yellow caution gauge
        st: 120, stMax: 140,
        mp: 32, mpMax: saoMaxMpForLevel(14),
        level: 14, exp: 390, sp: 3,
        attrs: [
            { name: "Strength", value: 15 },
            { name: "Agility", value: 23 },
            { name: "Dexterity", value: 19 },
            { name: "Vitality", value: 12 },
        ],
        items: [
            { name: "Lambent Light", qty: 1, desc: "Masterwork rapier crafted for extreme thrust speed." },
            { name: "Teleport Crystal", qty: 1, desc: "Warps user to nearest safe town plaza." },
        ],
        starterNodes: ["A11", "A11", "A21"],
    });

    const klein = buildSeededSaoChar({
        id: "gm_sao_klein",
        name: "Klein",
        hp: 54, hpMax: saoMaxHpForLevel(12), // 16.9% -> Crimson critical gauge
        st: 72, stMax: 125,
        mp: 20, mpMax: saoMaxMpForLevel(12),
        level: 12, exp: 180, sp: 2,
        attrs: [
            { name: "Strength", value: 17 },
            { name: "Agility", value: 15 },
            { name: "Dexterity", value: 14 },
            { name: "Vitality", value: 16 },
        ],
        items: [
            { name: "Karakurenai Katana", qty: 1, desc: "Curved katana favored by Fuurinkazan's guild leader." },
            { name: "Potion", qty: 1, desc: "Standard HP recovery draught." },
        ],
        starterNodes: ["S11", "S12"],
    });

    const gleamEyes = {
        id: "gm_sao_gleam_eyes",
        name: "The Gleam Eyes",
        progression: { level: 74, exp: 0, skill_points: 0 },
        resources: [
            { id: "gm_boss_hp", name: "Health", value: 420, min: 0, max: 480 },
            { id: "gm_boss_st", name: "Stamina", value: 180, min: 0, max: 200 },
        ],
        attributes: [
            { id: "gm_b_a1", name: "Strength", value: 28 },
            { id: "gm_b_a2", name: "Vitality", value: 26 },
        ],
        traits: [],
        inventory: [],
        skills: [
            { id: "gm_b_s1", name: "Zanbatou Cleave", cost: "", cooldown: 2, cooldown_left: 0, description: "Sweeping demonic greatsword arc hitting all frontline Vanguard fighters." },
        ],
        passives: [
            { id: "gm_b_p1", name: "Floor 74 Boss Armor", ptype: "special", description: "Blue-scale hide resisting uncharged normal slashes." },
        ],
        statuses: [],
    };

    return {
        chatId: "sao-aincrad-floor74",
        chat: [
            {
                name: "Cardinal System",
                is_user: false,
                is_system: false,
                send_date: "19:42",
                mes: "Floor 74 · Labyrinth Boss Chamber. Torchlight catches the jagged obsidian pillars as The Gleam Eyes stalks forward, dragging its massive zanbatou across the flagstones. Klein's HP bar dips into the crimson danger zone while Asuna holds the flank with Lambent Light drawn.",
                swipe_id: 0,
                swipes: [
                    "Floor 74 · Labyrinth Boss Chamber. Torchlight catches the jagged obsidian pillars as The Gleam Eyes stalks forward, dragging its massive zanbatou across the flagstones. Klein's HP bar dips into the crimson danger zone while Asuna holds the flank with Lambent Light drawn.",
                ],
                extra: {},
            },
        ],
        chatMetadata: {
            note_prompt: "Sword Art Online — Aincrad Floor 74 Labyrinth. Track Sword Skills, Switch timing, HP color bands (Green/Yellow/Red), and anti-crystal boss pressure.",
            game_manager: {
                data: {
                    scenario: {
                        text: "Aincrad Floor 74 Labyrinth Boss Raid against The Gleam Eyes. Teleport Crystals are blocked by an Anti-Crystal Zone.",
                        inject: true,
                    },
                    progression: {
                        enabled: true,
                        exp_base: 100,
                        exp_step: 50,
                        exp_growth: 1.15,
                        max_level: 100,
                        skill_points_per_level: 1,
                        bonus_every: 5,
                        attr_points_per_level: 0,
                        attr_cost_every: 10,
                        attr_starting_budget: 24,
                    },
                    characters: [kirito, asuna, klein],
                    enemies: [gleamEyes],
                    enemyArchive: [],
                    roster: [
                        { id: "gm_sao_klein_ally", name: "Lisbeth", note: "Master Blacksmith in Lindarth (Floor 48)" },
                    ],
                    sharedResources: [
                        { id: "gm_sao_cor", name: "¤ (Cor)", qty: 3150, always_inject: true, description: "SAO Living World currency." },
                        { id: "gm_sao_hc", name: "Healing Crystal", qty: 3, always_inject: true, description: "Emergency HP recovery crystal." },
                        { id: "gm_sao_tc", name: "Teleport Crystal", qty: 2, description: "Safe-zone escape crystal." },
                    ],
                    custom: [],
                    warnings: [
                        { id: "gm_sao_warn_1", name: "Anti-Crystal Zone", text: "Floor 74 Boss Room: Teleport Crystals are locked during battle." },
                    ],
                    threads: [],
                },
            },
        },
    };
}

function loadJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return fallback();
}

function saveJson(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch { /* ignore */ }
}

function buildSimulatedResponse(messages) {
    const sys = String(messages?.[0]?.content || "");
    const usr = String(messages?.[1]?.content || "");
    const actionMatch = usr.match(/PLAYER ACTION(?: TO JUDGE)?:\s*([\s\S]*?)(?:\n\n|\nReminder:|$)/i);
    const action = (actionMatch?.[1] || "").trim();

    if (sys.includes("PRE-PASS ROUTER")) {
        const lower = action.toLowerCase();
        if (/\b(spend\s+\d+\s*sp)\b/i.test(lower)) {
            return "<nothing/>";
        }
        if (/\b(attack|strike|slash|leap|vorpal|starburst|linear|eclipse|gleam|fight|switch|parry|cleave)\b/.test(lower)) {
            return `<combat engaged="true" speed="16"/>\n<note text="Sword Skill exchange engaged inside the Boss Chamber."/>`;
        }
        if (/\b(buy|pay|cor|crystal|potion|spend|trade)\b/.test(lower)) {
            return `<transaction resource="Cor" delta="-150" comparison="Standard Floor 74 merchant price"/>\n<relevant names="Cor"/>`;
        }
        if (/\b(dodge|leap|sneak|hide|heal|use|cast|parry|inspect)\b/.test(lower)) {
            return `<roll needed="true" title="Sword Skill Check: ${action.slice(0, 44).replace(/"/g, "'") || "Action"}"/>`;
        }
        return "<nothing/>";
    }

    if (sys.includes("DICE ENGINE")) {
        const title = (action || "Cardinal Check").slice(0, 48).replace(/"/g, "'");
        return [
            `<roll title="${title}">`,
            `<tier name="Critical Failure" chance="8">System post-motion delay locks the stance, leaving an opening.</tier>`,
            `<tier name="Failure" chance="22">The Sword Skill grazes off heavy boss armor with a shower of sparks.</tier>`,
            `<tier name="Success" chance="52">Azure Sword Skill light arcs cleanly into the target, carving HP off the gauge.</tier>`,
            `<tier name="Critical Success" chance="18">Clean Switch timing triggers a devastating critical stagger window.</tier>`,
            `</roll>`,
        ].join("\n");
    }

    if (sys.includes("accountant for a tabletop-style roleplay")) {
        return `<transaction applies="true" amount="-150" comparison="Cor expenditure verified by Cardinal System"/>`;
    }

    if (sys.includes("SCENARIO SETUP WIZARD") || sys.includes("<setup>")) {
        return `<setup>
  <brief inject="true">Sword Art Online — Aincrad Floor 74 Labyrinth Boss Raid.</brief>
  <progression mode="xp" base="500" step="100" points_per_level="1"/>
  <party>
    <char name="Kirito" role="protagonist">
      <resource name="Health" value="290" max="340" min="0"/>
      <resource name="Stamina" value="112" max="140" min="0"/>
      <resource name="Mana" value="52" max="60" min="0"/>
      <attribute name="Strength" value="18"/>
      <attribute name="Agility" value="21"/>
    </char>
  </party>
</setup>`;
    }

    if (sys.includes("CHARACTER GENERATOR") || sys.includes("<character")) {
        return `<character name="Silica" role="ally">
  <resource name="Health" value="180" max="210" min="0"/>
  <resource name="Stamina" value="95" max="110" min="0"/>
  <attribute name="Agility" value="19"/>
  <attribute name="Dexterity" value="16"/>
  <item name="Ebony Dagger" qty="1" desc="Lightweight dagger suited for swift beast-tamer strikes."/>
  <skill name="Shadow Step" cooldown="3" desc="Acrobatic flank step around heavy enemy sweeps."/>
</character>`;
    }

    if (sys.includes("OPPOSITION") || sys.includes("COMBAT ORACLE") || sys.includes("<contest") || sys.includes("<odds")) {
        if (sys.includes("OPPOSITION") || sys.includes("enemy actions")) {
            return `<acts><act actor="The Gleam Eyes" action="Brings down a crimson zanbatou shockwave" target="Kirito"/></acts>`;
        }
        return `<odds>
  <group index="0">
    <tier name="Critical Failure" chance="10">The blade catches on the floor flagstones during post-motion delay.</tier>
    <tier name="Failure" chance="22">The boss parries the strike with its massive zanbatou flat.</tier>
    <tier name="Success" chance="50">Sword Skill light erupts cleanly, carving a chunk out of the boss HP bar.</tier>
    <tier name="Critical Success" chance="18">Critical weak-point hit triggers a blinding shatter effect across the target.</tier>
  </group>
</odds>`;
    }

    return `<grant_exp amount="120" reason="Survived an exchange inside Floor 74 Labyrinth"/>`;
}

function createRuntime() {
    const extension_settings = loadJson(SETTINGS_KEY, () => ({}));
    if (!extension_settings.connectionManager) {
        extension_settings.connectionManager = {
            selectedProfile: "sandbox-sim",
            profiles: [
                { id: "sandbox-sim", name: "Cardinal System (Simulated GM)" },
            ],
        };
    }

    const chatState = loadJson(CHAT_KEY, defaultChatState);
    const eventSource = new AsyncEventEmitter();
    const macroRegistry = new Map();

    let saveSettingsTimer = null;
    const saveSettingsDebounced = () => {
        clearTimeout(saveSettingsTimer);
        saveSettingsTimer = setTimeout(() => saveJson(SETTINGS_KEY, extension_settings), 100);
    };

    const saveChat = () => {
        saveJson(CHAT_KEY, {
            chatId: chatState.chatId,
            chat: chatState.chat,
            chatMetadata: chatState.chatMetadata,
        });
    };

    const substituteParams = (text, opts = {}) => {
        let out = String(text ?? "");
        const charName = opts.name2Override || context.name2 || "Cardinal System";
        const userName = context.name1 || "Kirito";
        out = out.replace(/\{\{user\}\}/gi, userName);
        out = out.replace(/\{\{char\}\}/gi, charName);
        out = out.replace(/\{\{time\}\}/gi, new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        for (const [key, entry] of macroRegistry.entries()) {
            const re = new RegExp(`\\{\\{${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\}\\}`, "g");
            if (re.test(out)) {
                try {
                    const val = typeof entry.handler === "function" ? entry.handler() : "";
                    out = out.replace(re, String(val ?? ""));
                } catch {
                    out = out.replace(re, "");
                }
            }
        }
        return out;
    };

    const context = {
        chatId: chatState.chatId,
        chat: chatState.chat,
        chatMetadata: chatState.chatMetadata,
        name1: "Kirito",
        name2: "Cardinal System",
        characterId: 0,
        characters: [
            {
                name: "Cardinal System",
                description: "Sword Art Online — Aincrad Floor 74 Labyrinth Boss Chamber.",
                scenario: "Kirito, Asuna, and Klein face The Gleam Eyes inside the Floor 74 Anti-Crystal Zone.",
                avatar: "default",
            },
        ],
        extensionSettings: extension_settings,
        powerUserSettings: {
            personas: {},
            persona_description: "The Black Swordsman — frontline solo beater carrying Elucidator and Dark Repulser.",
        },
        eventSource,
        event_types,
        saveSettingsDebounced,
        saveChat,
        saveMetadata: saveChat,
        getCurrentChatId: () => chatState.chatId,
        addOneMessage(msg) {
            if (typeof window.__stRenderMessage === "function") {
                window.__stRenderMessage(msg, context.chat.indexOf(msg));
            }
        },
        ConnectionManagerRequestService: {
            async sendRequest(_profileId, messages, _maxTokens, opts = {}) {
                const fullText = buildSimulatedResponse(messages);
                if (opts?.stream) {
                    return async function* () {
                        const chunks = fullText.split(/(?=<tier\b)/i);
                        let acc = "";
                        for (const chunk of chunks) {
                            acc += chunk;
                            await new Promise(r => setTimeout(r, 120));
                            yield { text: acc };
                        }
                    };
                }
                await new Promise(r => setTimeout(r, 150));
                return { text: fullText, content: fullText };
            },
        },
        registerMacro(key, handler) {
            macroRegistry.set(key, { handler });
        },
        evaluateMacros(text) {
            return substituteParams(text);
        },
        resetDemoChat() {
            const fresh = defaultChatState();
            chatState.chatId = fresh.chatId;
            chatState.chat.splice(0, chatState.chat.length, ...fresh.chat);
            for (const k of Object.keys(chatState.chatMetadata)) delete chatState.chatMetadata[k];
            Object.assign(chatState.chatMetadata, fresh.chatMetadata);
            saveChat();
        },
    };

    globalThis.getContext = () => context;

    return {
        extension_settings,
        getContext: () => context,
        saveSettingsDebounced,
        saveChatConditional: async () => saveChat(),
        substituteParams,
        generateRaw: async ({ prompt }) => buildSimulatedResponse([{ role: "system", content: prompt }, { role: "user", content: prompt }]),
        eventSource,
        event_types,
        system_message_types,
        macroRegistry,
        online_status: "online",
        getThumbnailUrl: (_type, file) => file || "",
        getRequestHeaders: () => ({ "Content-Type": "application/json" }),
    };
}

export const runtime = (globalThis.__ST_SANDBOX__ ||= createRuntime());
