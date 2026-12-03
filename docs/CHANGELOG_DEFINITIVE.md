# Changelog — SAO Game Manager Definitive Edition

## 2.1.4 — UI Bootstrap Isolation and Deep Error Scan

- Built from the exact uploaded v2.1.2 UI Fix ZIP baseline.
- Reduced the root entry point to four essential static imports.
- Mounts the floating window and settings drawer before dynamically importing the rest of the extension.
- Waits for SillyTavern APP_INITIALIZED; native DOM-ready fallback no longer requires jQuery.
- Adds HTTP-aware template loading and required-element checks.
- Adds emergency open/close controls so the user can access the panel if the main UI module fails.
- Isolates each module import and initialization step; reports the exact failure in the mounted UI and console.
- Normalizes malformed legacy settings before the settings UI reads them.
- Adds checks for every dynamic import path and every extension-local or SillyTavern host-relative import.
- Adds package tests for UI lifecycle, mount selectors, template structure, and fail-safe controls.
- Leaves the supplied v8.2 card and existing gameplay modules unchanged.

## 2.1.6 — Quick Battle interception hardening

- Hardened every host-script named import on the interception path (`saveChatConditional` in inject/quickBattle.js + inject/saoQuickBattle.js, `system_message_types` in inject/bondLine.js): a missing export on older SillyTavern builds previously failed the module import — and with it the WHOLE generate-interceptor chain, so bolt-ON turns silently fell through to the story LLM. All three now resolve lazily with safe fallbacks.
- `core/uiStartup.js` now starts via an 8-second timeout fallback when the host never emits APP_INITIALIZED/APP_READY to a late listener, so the Quick Battle hooks always register.
- `initInterceptor()` logs registration to the console and exposes `window.__gmInterceptorCheck()` for a one-call armed/missing report.
- `initSaoQuickBattle()` logs initialization so the hook chain is visible in the browser console.
- Added `download/sao_gm_fix/quickbattle-diagnostic.js` — a paste-into-console script that checks every link the bolt needs (module load, gmInterceptor global, event API, settings flags, chat mode, bolt state, live enemies, player sheet) and prints a ✔/✘ report.
- npm test: 117/117 pass; npm run build: PASS (unchanged behavior for healthy installs).
