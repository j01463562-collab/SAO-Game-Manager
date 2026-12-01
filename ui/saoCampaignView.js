// Read-only SAO v7.3 campaign dashboard. The campaign record is populated by
// core/saoV73Parser.js from the card's own WORLD STATE / COMBAT HUD; this view
// makes that synchronized state visible without replacing the native HUD.

import { stateManager } from "../core/stateManager.js";
import { progression } from "../core/progression.js";
import { isSaoTree, saoXpToNext } from "../core/saoSkillCatalog.js";
import { getManagerChatStore } from "../core/chatStorage.js";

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
