// IMPORTS
import { extension_settings, getContext } from "../../../extensions.js";
import { saveSettingsDebounced } from "../../../../script.js";
// Settings
import { loadSettings, saveSettings, defaultSettings, initSettingsListeners } from "./settings/settingsManager.js";
export { loadSettings, saveSettings, defaultSettings };
// Core
import { extensionName, extensionFolderPath } from "./core/constants.js";
export { extensionName };
import { stateManager } from "./core/stateManager.js";
import { logDebug } from "./core/debug.js";
export { logDebug };
// UI
import { mainPanel } from "./ui/mainPanel.js";
import { bubbleButton } from "./ui/bubbleButton.js";
import { hotbar } from "./ui/hotbar.js";
import { settingsUI } from "./ui/settingsUI.js";
import { notifications } from "./ui/notifications.js";
import { initSaoChatHook } from "./ui/saoChatHook.js";
import { autoSelectSaoModeForActiveCard } from "./core/features.js";
import { resolveExtensionSettingsHost } from "./core/uiMount.js";
// Injection
import { initMacros } from "./inject/macro.js";
import { initPreTurn } from "./inject/preTurn.js";
import { initPostTurn } from "./inject/postTurn.js";
import { initBondLines } from "./inject/bondLine.js";
import { initInterceptor } from "./inject/interceptor.js";
import { initQuickBattle } from "./inject/quickBattle.js";
import { initSaoQuickBattle } from "./inject/saoQuickBattle.js";
import { initRouterHeat } from "./inject/routerHeat.js";
import { initWiOrdering } from "./inject/wiOrdering.js";
// Connection profiles
import { swapProfile } from "./util/profileSwapper.js";
export { swapProfile };
// Attachment restore
import { initAttachmentRestore } from "./util/messageDom.js";

// Base functions
// Utility to get ST context
function getST() {
    return getContext();
}

// Startup
jQuery(async () => {
    const stage = (name, details = undefined) => {
        if (details === undefined) console.info(`[Game Manager] ${name}`);
        else console.info(`[Game Manager] ${name}`, details);
    };
    try {
        stage("Starting UI bootstrap", { version: extensionVersionSafe(), url: import.meta.url });

        // Resolve the template relative to this actual installed extension,
        // rather than relying on a manually maintained folder name.
        const templateUrl = new URL("./index.html", import.meta.url).href;
        const settingsHtml = await $.get(templateUrl);
        const tempDiv = $("<div>").html(settingsHtml);
        const floatingWindow = tempDiv.find("#gm_floating_window").first();
        const settingsBlock = tempDiv.find("#gm_settings_block").first();
        if (!floatingWindow.length) throw new Error(`UI template is missing #gm_floating_window (${templateUrl})`);
        if (!settingsBlock.length) throw new Error(`UI template is missing #gm_settings_block (${templateUrl})`);

        // Remove any remnants from a partially completed previous startup.
        $("#gm_floating_window, #gm_settings_block").remove();
        $("body").append(floatingWindow);

        // Current SillyTavern uses #extensions_settings2 for third-party
        // extension controls. Older versions can fall back to #extensions_settings.
        const settingsHostSelector = resolveExtensionSettingsHost(selector => $(selector).length > 0);
        if (!settingsHostSelector) {
            throw new Error("Could not find #extensions_settings2 or #extensions_settings. The SillyTavern Extensions settings panel is not available yet.");
        }
        $(settingsHostSelector).append(settingsBlock);
        stage("UI template mounted", { templateUrl, settingsHost: settingsHostSelector, floatingWindow: $("#gm_floating_window").length, settingsBlock: $("#gm_settings_block").length });

        await loadSettings();

        // One-time recovery for users upgrading from a build whose settings
        // drawer was mounted in the legacy container. This makes the repaired
        // floating manager visible once; subsequent close/open choices persist.
        const currentSettings = extension_settings[extensionName];
        if (currentSettings && currentSettings.ui_bootstrap_version !== "2.1.2") {
            currentSettings.window_state = currentSettings.window_state || {};
            currentSettings.window_state.open = true;
            currentSettings.open_panel_on_start = true;
            currentSettings.ui_bootstrap_version = "2.1.2";
            saveSettingsDebounced();
            stage("Restored Game Manager panel visibility after UI upgrade");
        }

        // loadSettings() initializes the per-chat state store. Detect the
        // active SAO card immediately so the very first user turn uses SAO mode.
        const saoModeApplied = autoSelectSaoModeForActiveCard();
        if (saoModeApplied) stage("SAO Living World adapter selected on startup");
        stateManager.initPersistenceHooks();
        initSettingsListeners();
        settingsUI.init();
        notifications.init();
        mainPanel.init();
        stage("Floating panel initialized", { visible: $("#gm_floating_window").is(":visible") });
        bubbleButton.init();
        hotbar.init();
        initMacros();
        initPreTurn();
        initPostTurn();
        initBondLines();
        initInterceptor();
        initQuickBattle();
        initSaoQuickBattle();
        initRouterHeat();
        initWiOrdering();
        initAttachmentRestore();
        initSaoChatHook();

        logDebug("Game Manager initialized.", extension_settings[extensionName]);
        stage("Initialization complete");
    } catch (e) {
        const details = e instanceof Error ? { name: e.name, message: e.message, stack: e.stack } : { value: String(e), type: e?.constructor?.name || typeof e };
        console.error("[Game Manager] Failed to initialize:", details, e);
        try {
            if (!$("#gm_settings_block").length) {
                const fallback = $("#extensions_settings2").length ? $("#extensions_settings2") : $("#extensions_settings");
                if (fallback.length) fallback.prepend($(`<div class="inline-drawer gm_settings"><div class="inline-drawer-toggle inline-drawer-header"><b>SAO Game Manager — startup error</b></div><div class="inline-drawer-content"><pre style="white-space:pre-wrap"></pre></div></div>`).find("pre").text(details.message || String(e)).end());
            }
        } catch (fallbackError) {
            console.error("[Game Manager] Could not render startup diagnostic:", fallbackError);
        }
    }
});

function extensionVersionSafe() {
    try { return extension_settings?.[extensionName]?.ui_bootstrap_version || "2.1.2"; }
    catch { return "2.1.2"; }
}
