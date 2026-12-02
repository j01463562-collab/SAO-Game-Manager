// Post-turn wiring: account the narrative exchange first, then reconcile the
// final SAO v7.3 HUD as the authoritative displayed state. The initial
// snapshot is taken BEFORE either pass so swipes/deletion restore the true
// pre-message baseline.

import { extension_settings, getContext } from "../../../../extensions.js";
import { extensionName } from "../core/constants.js";
import { gmNotify, logDebug } from "../core/debug.js";
import { runAgentPass } from "../core/agentRunner.js";
import { captureSnapshot, captureSwipeState, restoreSnapshot, restoreSwipeState } from "../core/snapshots.js";
import { parseSaoV73Message, syncStateFromV73 } from "../core/saoV73Parser.js";
import { stateManager, playerLabel } from "../core/stateManager.js";
import { genId } from "../core/schemas.js";
import { autoSelectSaoModeForActiveCard } from "../core/features.js";
import { markSaoNarrationDone, saoPendingNarration } from "./saoQuickBattle.js";

// Marks the pending SAO quick battle events narrated when the generation that
// carried the history block lands. The block was queued by
// narrateCompletedBattle (or the bolt-off turn) and drained by consumeHigh
// during THIS generation — after the reply, the duty is complete.
function markSaoNarratedFromQueue() {
    try {
        // Only when the block actually rode this generation: the queued text
        // was drained at prompt build; the journal still holds pending state.
        const pending = saoPendingNarration();
        if (!pending) return [];
        return markSaoNarrationDone();
    } catch (e) {
        console.error("[SAO Game Manager] narration marking failed:", e);
        return [];
    }
}

const MIN_REPLY_CHARS = 100;

function resolveMessageIndex(eventValue, chat) {
    const values = [
        eventValue,
        eventValue?.messageId,
        eventValue?.message_id,
        eventValue?.mesId,
        eventValue?.index,
    ];
    for (const value of values) {
        const n = typeof value === "number" ? value : (typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN);
        if (Number.isInteger(n) && n >= 0 && n < (chat?.length || 0)) return n;
    }
    return Math.max(0, (chat?.length || 1) - 1);
}

function reconcileHudMessage(message, messageId, { snapshot = false, notify = true } = {}) {
    if (!message || message.is_user) return { detected: false, changed: false, updates: [] };
    const parsed = parseSaoV73Message(message.mes);
    if (!parsed.detected) return { detected: false, changed: false, updates: [] };
    if (snapshot) captureSnapshot(messageId);
    const result = syncStateFromV73(stateManager.getData(), parsed, {
        makeId: genId,
        playerName: playerLabel(),
    });
    if (result.changed) {
        stateManager.emitChange("sao_v73_sync");
        if (notify) gmNotify(`SAO Sync: ${result.updates.slice(0, 3).join(" · ")}`, "info");
        logDebug("postTurn: synchronized SAO v7.3 state", result.updates);
    }
    const swipeId = Number(message.swipe_id);
    if (Number.isFinite(swipeId)) captureSwipeState(messageId, swipeId);
    stateManager.flush();
    return { detected: true, ...result, parsed };
}

// Existing chats are hydrated from their latest committed HUDs when first
// opened. This avoids requiring the user to replay an earlier battle just to
// seed the extension's sheets. Only the latest WORLD, COMBAT and SKILL TREE
// blocks are replayed, oldest-to-newest; no generic LLM pass is run here.
export function syncRecentSaoHistory({ force = false, notify = true } = {}) {
    try {
        const st = getContext();
        if (!extension_settings[extensionName]?.enabled) return { changed: false, count: 0 };
        const data = stateManager.getData();
        const campaign = data.saoCampaign;
        const identityName = String(campaign?.identity?.name || "").trim();
        const isLegacyPlayerAlias = /^(?:you|yourself|your character|the player|player|player character)$/i.test(identityName);
        const personaName = String(playerLabel() || "Player").trim();
        const hasPlayerSheet = !!identityName && !isLegacyPlayerAlias
            ? (data.characters || []).some(char => String(char.name || "").toLowerCase() === identityName.toLowerCase())
            : (data.characters || []).some(char => String(char.name || "").toLowerCase() === personaName.toLowerCase());
        const hasCommittedHud = !!(campaign?.dayLine || campaign?.combat?.party?.length);
        if (!force && campaign && hasPlayerSheet && hasCommittedHud) {
            return { changed: false, count: 0, alreadyHydrated: true };
        }
        const chat = Array.isArray(st?.chat) ? st.chat : [];
        if (!chat.length) return { changed: false, count: 0 };

        const latest = { world: null, combat: null, tree: null };
        const floor = Math.max(0, chat.length - 1600);
        for (let i = chat.length - 1; i >= floor; i--) {
            const message = chat[i];
            if (!message || message.is_user) continue;
            const parsed = parseSaoV73Message(message.mes);
            if (parsed.world && !latest.world) latest.world = { index: i, message, parsed };
            if (parsed.combat && !latest.combat) latest.combat = { index: i, message, parsed };
            if (parsed.tree && !latest.tree) latest.tree = { index: i, message, parsed };
            if (latest.world && latest.combat && latest.tree) break;
        }

        const selected = Object.values(latest).filter(Boolean).sort((a, b) => a.index - b.index);
        if (!selected.length) {
            logDebug("SAO history sync: no recognized WORLD STATE / COMBAT / SKILL TREE HUD found in recent chat.");
            return { changed: false, count: 0 };
        }
        const updates = [];
        for (const entry of selected) {
            const result = syncStateFromV73(data, entry.parsed, { makeId: genId, playerName: playerLabel() });
            if (result.changed) updates.push(...result.updates);
        }
        if (updates.length) {
            stateManager.emitChange("sao_v73_history_hydrate");
            stateManager.flush();
            logDebug("SAO history sync: hydrated latest HUDs", updates);
            if (notify) gmNotify(`SAO history imported: ${[...new Set(updates)].slice(0, 4).join(" · ")}`, "success");
        }
        return { changed: updates.length > 0, count: selected.length, updates };
    } catch (e) {
        console.error("[Game Manager] SAO chat-history sync failed:", e);
        return { changed: false, count: 0, error: e?.message || String(e) };
    }
}

function scheduleSaoHistorySync() {
    setTimeout(() => {
        const modeApplied = autoSelectSaoModeForActiveCard();
        if (modeApplied) gmNotify("SAO Living World detected: SAO campaign features enabled for this chat.", "success");
        syncRecentSaoHistory({ notify: true });
    }, 220);
}

function updatesEnabled() {
    const settings = extension_settings[extensionName];
    return !!(settings?.enabled && settings?.auto_update);
}

function storyTextForTracker(raw) {
    return String(raw ?? "")
        .replace(/###\s*WORLD STATE\s*###[\s\S]*?(?:\r?\n\*\*\*|$)/gi, "")
        .replace(/###\s*⚔\s*COMBAT[^\n]*###[\s\S]*?(?:\r?\n\*\*\*|$)/gi, "")
        .replace(/🌳\s*SKILL TREE[^\n]*(?:\r?\n(?:(?!\*\*\*|###)[^\n]*)*)?/gi, "")
        .trim();
}

function isOocExchange(chat, messageId, replyText = "") {
    if (/^\s*(?:OOC:|\/ooc\b)/i.test(String(replyText || ""))) return true;
    const index = Number.isFinite(messageId) ? messageId : (chat?.length || 0) - 1;
    for (let i = index - 1; i >= 0; i--) {
        const prior = chat?.[i];
        if (!prior) continue;
        if (prior.is_user) return /^\s*(?:OOC:|\/ooc\b)/i.test(String(prior.mes || ""));
    }
    return false;
}

function shouldRunPostPass(chat, msg, messageId, parsed) {
    if (!updatesEnabled()) return false;
    if (!Array.isArray(chat) || chat.length < 2) {
        logDebug("postTurn: chat has fewer than 2 messages — tracker skipped");
        return false;
    }
    if (isOocExchange(chat, messageId, msg?.mes)) {
        logDebug("postTurn: OOC exchange — no campaign state changes");
        return false;
    }
    // Once an SAO campaign exists, gameplay turns must carry its machine HUD.
    // Save/Report/catalog/OOC responses intentionally have no HUD and must
    // not be interpreted as new world events by the generic post-pass.
    if (stateManager.getData().saoCampaign && !parsed?.detected) {
        logDebug("postTurn: SAO reference/non-gameplay reply without HUD — tracker skipped");
        return false;
    }
    if (storyTextForTracker(msg?.mes).length < MIN_REPLY_CHARS) {
        logDebug(`postTurn: narrative reply under ${MIN_REPLY_CHARS} chars — tracker skipped`);
        return false;
    }
    return true;
}

// Manual run: re-run on the last AI message from its pre-message baseline,
// then let the v7.3 HUD reconcile absolute values after the tracker commits.
export async function manualRun() {
    const st = getContext();
    if (!updatesEnabled()) {
        logDebug("manual run skipped — agentic updates disabled");
        return 0;
    }
    const mesId = st.chat.length - 1;
    const msg = st.chat[mesId];
    if (!msg || msg.is_user) {
        logDebug("manual run skipped — no AI message found");
        return 0;
    }
    const parsed = parseSaoV73Message(msg.mes);
    if (!shouldRunPostPass(st.chat, msg, mesId, parsed)) {
        logDebug("manual run skipped — OOC, non-gameplay, or updates disabled");
        return 0;
    }
    restoreSnapshot(mesId);
    const applied = await runAgentPass("manual", mesId);
    if (parsed.detected) {
        captureSnapshot(mesId);
        const result = syncStateFromV73(stateManager.getData(), parsed, { makeId: genId, playerName: playerLabel() });
        if (result.changed) stateManager.emitChange("sao_v73_sync");
        const swipeId = Number(msg.swipe_id);
        if (Number.isFinite(swipeId)) captureSwipeState(mesId, swipeId);
    }
    return applied;
}

export function initPostTurn() {
    const st = getContext();

    st.eventSource.on(st.event_types.MESSAGE_RECEIVED, async (mesId) => {
        try {
            const settings = extension_settings[extensionName];
            if (!settings?.enabled) return;

            const id = resolveMessageIndex(mesId, st.chat);
            const msg = st.chat[id];
            if (!msg || msg.is_user) return;

            // Quick battle replies already committed their mechanical effects.
            if (msg.gm_quick && Number(msg.swipe_id ?? 0) === Number(msg.gm_quick.swipe ?? 0)) return;
            // SAO quick battle replies likewise carry no narration duty.
            if (msg.gm_sao_quick && Number(msg.swipe_id ?? 0) === Number(msg.gm_sao_quick.swipe ?? 0)) return;

            // SAO Quick Battle delayed narration (Part VI): when the pending
            // journal was injected into THIS generation (the block was queued
            // and drained for it), the model just narrated the history — mark
            // those events narrated exactly once, after the reply lands.
            const narratedIds = markSaoNarratedFromQueue();
            if (narratedIds.length) {
                gmNotify(`Quick battle history narrated (${narratedIds.length} encounter${narratedIds.length === 1 ? "" : "s"}).`, "success");
                stateManager.persist();
                stateManager.emitChange("sao_quick_narrated");
            }

            const parsed = parseSaoV73Message(msg.mes);
            if (parsed.detected) captureSnapshot(id);

            // First account narrative changes against the pre-message state.
            // This keeps the post-pass from mistaking final HUD readouts for
            // new costs/damage and avoids double-paying skill uses.
            if (shouldRunPostPass(st.chat, msg, id, parsed)) {
                // The LLM post-pass is supplementary. A failed Agentic model
                // call must never prevent deterministic HUD reconciliation.
                try {
                    await runAgentPass("post_pass", id);
                } catch (e) {
                    console.error("[Game Manager] SAO post-pass failed; continuing with HUD sync:", e);
                }
            }

            // The SAO HUD is the deterministic mechanical snapshot. It must
            // synchronize even when the optional LLM post-pass is disabled or
            // unavailable.
            if (parsed.detected) reconcileHudMessage(msg, id, { notify: true });
            else if (/^\s*(?:###\s*⚔\s*COMBAT|###\s*WORLD STATE|Foes:|Campaign Objective:|Identity:)/im.test(String(msg.mes || ""))) {
                logDebug("postTurn: SAO-like HUD found but header was not recognized; inspect the card's HUD format.");
            }
            // Also commit generic post-pass changes in this reply, even when
            // the response did not contain an SAO HUD block.
            stateManager.flush();
        } catch (e) {
            console.error("[Game Manager] post-turn tracker failed:", e);
        }
    });

    // On chat switches, stateManager's CHAT_CHANGED listener loads the chat
    // metadata first; defer hydration briefly so this listener sees that state.
    if (st.event_types.CHAT_CHANGED) {
        st.eventSource.on(st.event_types.CHAT_CHANGED, () => scheduleSaoHistorySync());
    }

    // If the extension is re-enabled while a campaign is already open, import
    // the last saved HUDs immediately instead of waiting for another response.
    scheduleSaoHistorySync();

    // SWIPED — the tracked state follows the selected swipe version.
    st.eventSource.on(st.event_types.SWIPED, async (mesId) => {
        try {
            const id = Number.isFinite(mesId) ? mesId : st.chat.length - 1;
            const msg = st.chat?.[id];
            if (!msg || msg.is_user) return;
            const swipeId = Number(msg.swipe_id);
            if (!Number.isFinite(swipeId)) return;
            if (restoreSwipeState(id, swipeId)) {
                logDebug(`postTurn: state restored for swipe #${swipeId} of message ${id}`);
            }
        } catch (e) {
            console.error("[Game Manager] swipe state restore failed:", e);
        }
    });

    logDebug("postTurn: tracker wired to MESSAGE_RECEIVED + SWIPED + chat-history hydration (SAO HUD reconciled independently of post-pass)");
}
