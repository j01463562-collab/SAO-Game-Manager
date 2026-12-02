// Read-only SAO v7.3 campaign dashboard. The campaign record is populated by
// core/saoV73Parser.js from the card's own WORLD STATE / COMBAT HUD; this view
// makes that synchronized state visible without replacing the native HUD.

import { stateManager } from "../core/stateManager.js";
import { progression } from "../core/progression.js";
import { isSaoTree, saoXpToNext } from "../core/saoSkillCatalog.js";
import { getManagerChatStore } from "../core/chatStorage.js";
import { gmSettings, getQuickBattle, setQuickBattle } from "../core/features.js";
import {
    ensureJournal, activeEncounter, pendingNarration, journalStatusLine,
} from "../core/saoCombat/saoQuickBattleJournal.js";
import { narrateCompletedBattle, queueSaoHistoryForNarration } from "../inject/saoQuickBattle.js";

function line(label, value) {
    if (value === null || value === undefined || String(value).trim() === "") return null;
    return $("<div>").addClass("gm_sao_campaign_line").append(
        $("<span>").addClass("gm_sao_campaign_label").text(label),
        $("<span>").addClass("gm_sao_campaign_value").text(String(value)),
    );
}

function section(title, content) {
    if (!content?.length) return null;
    const box = $("<section>").addClass("gm_sao_campaign_section");
    box.append($("<div>").addClass("gm_section_header").append($("<b>").text(title)));
    const body = $("<div>").addClass("gm_sao_campaign_section_body");
    for (const item of content) if (item) body.append(item);
    if (!body.children().length) return null;
    box.append(body);
    return box;
}

function chip(text, kind = "") {
    return $("<span>").addClass(`gm_sao_campaign_chip ${kind}`.trim()).text(text);
}

function sheetSummary(sheet, fallbackName = "") {
    if (!sheet) return fallbackName;
    const hp = (sheet.resources || []).find(r => /^(?:hp|health)$/i.test(String(r.name || "")));
    const mp = (sheet.resources || []).find(r => /^(?:mp|mana)$/i.test(String(r.name || "")));
    const p = progression.trackOf(sheet);
    const knownLevel = sheet.progression?.level_known !== false && sheet.progression?.level !== null && sheet.progression?.level !== undefined;
    const parts = [knownLevel ? `Lv ${p.level}` : "Level unreported"];
    if (isSaoTree(sheet.skillTree) && knownLevel) parts.push(`XP ${p.exp}/${saoXpToNext(p.level)}`, `${p.skill_points} SP`);
    else if (isSaoTree(sheet.skillTree) && p.skill_points > 0) parts.push(`${p.skill_points} SP`);
    if (hp) parts.push(`HP ${hp.value ?? 0}/${hp.max ?? "?"}`);
    if (mp) parts.push(`MP ${mp.value ?? 0}/${mp.max ?? "?"}`);
    const conditions = (sheet.statuses || []).map(s => s.name).filter(Boolean).slice(0, 3);
    if (conditions.length) parts.push(conditions.join(", "));
    return `${sheet.name || fallbackName}: ${parts.join(" · ")}`;
}

export function renderSaoCampaign(container) {
    const data = stateManager.getData();
    const campaign = data.saoCampaign;
    const wrap = $("<div>").addClass("gm_list gm_sao_campaign");
    if (!campaign || typeof campaign !== "object") {
        wrap.append($("<div>").addClass("gm_empty").text("The SAO campaign dashboard appears after the card prints its first WORLD STATE or COMBAT HUD."));
        container.append(wrap);
        return;
    }

    const era = campaign.era || {};
    const heading = $("<div>").addClass("gm_sao_campaign_hero");
    heading.append(
        $("<div>").addClass("gm_sao_campaign_kicker").text("SWORD ART ONLINE · LIVING WORLD"),
        $("<div>").addClass("gm_sao_campaign_title").text(era.code || "Active SAO Campaign"),
    );
    const tags = $("<div>").addClass("gm_sao_campaign_chips");
    if (era.lane) tags.append(chip(`LANE · ${era.lane}`));
    if (era.branch) tags.append(chip(era.branch, "branch"));
    if (campaign.modes?.length) for (const mode of campaign.modes) tags.append(chip(mode, "mode"));
    if (campaign.mirror) tags.append(chip(`Mirror · ${campaign.mirror}`, "mirror"));
    heading.append(tags);
    if (campaign.dayLine) heading.append($("<div>").addClass("gm_sao_campaign_clock").text(campaign.dayLine));
    wrap.append(heading);

    const overview = [
        line("Location", campaign.place),
        line("Campaign objective", campaign.campaignObjective),
        line("Source", campaign.source),
        line("Active arc", campaign.arc),
    ];
    const overviewSection = section("Campaign overview", overview);
    if (overviewSection) wrap.append(overviewSection);

    const findSheet = name => (data.characters || []).find(ch => String(ch.name || "").toLowerCase() === String(name || "").toLowerCase());
    const playerName = campaign.identity?.name;
    const player = findSheet(playerName);
    const playerLines = [];
    if (player) {
        playerLines.push(line("Character", sheetSummary(player, playerName)));
        const kit = player.traits?.find(t => String(t.name || "").toLowerCase() === "loadout");
        if (kit?.value) playerLines.push(line("Equipment", kit.value));
        const items = (player.inventory || []).filter(item => Number(item.qty) > 0).map(item => `${item.name} ×${item.qty ?? 1}`);
        if (items.length) playerLines.push(line("Inventory", items.join(" · ")));
    } else if (playerName) {
        playerLines.push(line("Character", playerName));
    }
    if (campaign.activeWalletKey && campaign.wallets?.[campaign.activeWalletKey] !== undefined) {
        playerLines.push(line("Active-world wallet", `${campaign.activeWalletKey} · ¤ ${campaign.wallets[campaign.activeWalletKey]}`));
    }
    const playerSection = section("Player sheet", playerLines);
    if (playerSection) wrap.append(playerSection);

    if (campaign.activeParty?.length) {
        const partyRows = campaign.activeParty.map(member => {
            const sheet = findSheet(member.name);
            const extras = [member.weapon, member.role].filter(Boolean).join(" · ");
            return line("Party member", `${sheetSummary(sheet, member.name)}${extras ? ` · ${extras}` : ""}`);
        });
        const partySection = section(`Active party · ${campaign.activeParty.length}`, partyRows);
        if (partySection) wrap.append(partySection);
    }

    if (campaign.combat) {
        const combat = campaign.combat;
        const combatRows = [];
        if (combat.round !== null && combat.round !== undefined) combatRows.push(line("Round", combat.round));
        if (combat.foes?.length) combatRows.push(line("Active foes", combat.foes.map(foe => `${foe.name} Lv ${foe.level ?? "?"} · ${foe.hp ?? "?"}/${foe.hpMax ?? "?"} HP`).join(" | ")));
        if (combat.party?.length) combatRows.push(line("Combat party", combat.party.map(member => `${member.name}: ${member.hp ?? "?"}/${member.hpMax ?? "?"} HP${member.mp !== null && member.mp !== undefined ? ` · ${member.mp}/${member.mpMax ?? "?"} MP` : ""}`).join(" | ")));
        if (combat.statuses?.length) combatRows.push(line("Combat statuses", combat.statuses.map(status => `${status.owner}: ${status.name} (${status.duration})`).join(" · ")));
        if (combat.turnOrder) combatRows.push(line("Turn order", combat.turnOrder));
        const combatSection = section("Live combat", combatRows);
        if (combatSection) wrap.append(combatSection);
    }

    if (campaign.currentScene) {
        const sceneSection = section("Current scene", [line("In progress", campaign.currentScene)]);
        if (sceneSection) wrap.append(sceneSection);
    }
    if (campaign.openThreads?.length) {
        const threadRows = campaign.openThreads.map(thread => line("Open thread", thread));
        const threadSection = section(`Open threads · ${campaign.openThreads.length}`, threadRows);
        if (threadSection) wrap.append(threadSection);
    }

    // ---- SAO Quick Battle panel (Part VII visibility requirements) ----
    const qbFeature = !!gmSettings().feature_sao_quick_battle;
    const journal = campaign ? ensureJournal(campaign) : null;
    const enc = journal ? activeEncounter(journal) : null;
    const pending = journal ? pendingNarration(journal) : [];
    if (qbFeature) {
        const qbBox = $("<section>").addClass("gm_sao_campaign_section gm_sao_qb");
        qbBox.append($("<div>").addClass("gm_section_header").append($("<b>").text("SAO Quick Battle")));

        const modeChip = $("<div>").addClass("gm_sao_campaign_chips");
        const boltOn = getQuickBattle();
        modeChip.append(
            $("<span>").addClass(`gm_sao_campaign_chip ${boltOn ? "mode" : ""}`)
                .text(boltOn ? "SAO QUICK BATTLE (bolt ON)" : "NORMAL NARRATED COMBAT (bolt OFF)"),
        );
        if (enc) modeChip.append($("<span>").addClass("gm_sao_campaign_chip").text(`Encounter ${enc.encounterId} · round ${enc.rounds}${enc.status !== "active" ? ` · ${enc.status}` : ""}`));
        if (pending.length) modeChip.append($("<span>").addClass("gm_sao_campaign_chip branch").text(`${pending.length} battle(s) awaiting narration`));
        if (journal && journalStatusLine(journal)) {
            const liveFoes = (data.enemies || []).filter(e => e.saoActive !== false && !e.saoDefeated).length;
            modeChip.append($("<span>").addClass("gm_sao_campaign_chip").text(`${liveFoes} live foe(s)`));
        }
        qbBox.append(modeChip);

        const btnRow = $("<div>").addClass("gm_sao_qb_buttons");
        const narrateBtn = $("<button>").addClass("menu_button gm_small_btn").text("Narrate Completed Battle")
            .attr("title", "Narrates the completed quick battle(s) through the story model — the committed action history is injected; no combat is re-run and no user message is inserted.");
        narrateBtn.on("click", async () => {
            narrateBtn.prop("disabled", true).text("Narrating…");
            try { await narrateCompletedBattle(); } finally { narrateBtn.prop("disabled", false).text("Narrate Completed Battle"); }
        });
        if (!pending.length) narrateBtn.prop("disabled", true).attr("title", "No completed quick battle is waiting for narration.");
        const viewBtn = $("<button>").addClass("menu_button gm_small_btn").text("View Action History")
            .attr("title", "Opens the campaign log with the quick battle action journal.");
        viewBtn.on("click", () => {
            const lines = [];
            for (const e of journal || []) {
                lines.push(`— ${e.encounterId}${e.location ? ` at ${e.location}` : ""} · ${e.rounds} round(s) · ${e.status} · narration ${e.narrationStatus}`);
                for (const ev of e.events) lines.push(`  R${ev.round}: ${ev.actor || "?"}${ev.skillName ? ` uses ${ev.skillName}` : ""}${ev.targetName ? ` → ${ev.targetName}` : ""}${Number.isFinite(ev.damage) ? ` · ${ev.damage} dmg (${ev.hpBefore}→${ev.hpAfter})` : ""}${Number.isFinite(ev.healing) ? ` · heals ${ev.healing}` : ""}${ev.defeated ? " — DEFEATED" : ""}`);
            }
            const text = lines.length ? lines.join("\n") : "No quick battle history yet.";
            const win = $("<div>").addClass("gm_modal_overlay").css({ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" });
            const box = $("<div>").addClass("gm_sao_qb_history").css({ background: "var(--SmartThemeBlurTintColor, #111)", border: "1px solid #5eeaff55", borderRadius: 8, maxWidth: "min(680px, 90vw)", maxHeight: "70vh", overflow: "auto", padding: 16, whiteSpace: "pre-wrap", fontFamily: "monospace", fontSize: 12 });
            box.text(text);
            const close = $("<button>").addClass("menu_button").text("Close").css({ marginTop: 8 });
            win.append($("<div>").append(box, close));
            close.on("click", () => win.remove());
            win.on("click", (ev) => { if (ev.target === win[0]) win.remove(); });
            $("body").append(win);
        });
        const returnBtn = $("<button>").addClass("menu_button gm_small_btn").text("Return to Normal Narration")
            .attr("title", "Turns the bolt off: the story model resumes full narrated combat; the pending quick battle history narrates first.");
        returnBtn.on("click", () => {
            if (setQuickBattle(false)) narrateBtn.prop("disabled", true);
        });
        btnRow.append(narrateBtn, viewBtn, returnBtn);
        qbBox.append(btnRow);
        const hint = $("<div>").addClass("gm_sao_campaign_note")
            .text("Bolt ON: actions resolve mechanically (damage, MP, cooldowns, enemy turns) and are journaled. Bolt OFF: the next message narrates the recorded history through the story model, then normal SAO combat resumes. Rounds resolve exactly once.");
        qbBox.append(hint);
        wrap.append(qbBox);
    }

    const saveRow = $("<div>").addClass("gm_sao_campaign_save_row");
    const savedAt = getManagerChatStore({ create: false })?.lastSavedAt;
    const saveStatus = $("<span>").addClass("gm_sao_campaign_save_status").text(
        savedAt ? `Saved with this chat · ${new Date(savedAt).toLocaleTimeString()}` : "Automatically saved with this chat"
    );
    const saveButton = $("<button>").addClass("menu_button gm_sao_campaign_save_button").text("Save now");
    saveButton.on("click", async () => {
        saveButton.prop("disabled", true).text("Saving…");
        const saved = await stateManager.flush();
        saveButton.prop("disabled", false).text("Save now");
        if (saved) {
            saveStatus.text(`Saved with this chat · ${new Date().toLocaleTimeString()}`);
        } else {
            saveStatus.text("No active chat metadata is available; reopen a chat and try again.");
        }
    });
    saveRow.append(saveStatus, saveButton);
    wrap.append(saveRow);

    const footnote = $("<div>").addClass("gm_sao_campaign_note")
        .text("SAO campaign data is stored in this SillyTavern chat and restored when you reopen the same chat. Narrative canon, NPC decisions, divergence, and battle resolution remain with the SAO card.");
    wrap.append(footnote);
    container.append(wrap);
}
