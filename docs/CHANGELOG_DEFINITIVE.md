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

## 2.1.7 — THE bolt fix (root cause found and corrected)

**Bug:** with the SAO Quick Battle bolt ON, sending a combat action still went to the
story LLM instead of resolving mechanically.

**Root cause (verified against SillyTavern's own script.js):** inside `Generate()`,
SillyTavern emits `GENERATION_AFTER_COMMANDS` **before** the user message is added to
the chat (`sendMessageAsUser` → `MESSAGE_SENT`), and runs the generate interceptors
only after both. The extension resolved quick rounds in the `GENERATION_AFTER_COMMANDS`
handler — at which point `_pendingSao` was still null (the user's action had not been
captured yet, because `MESSAGE_SENT` had not fired). So the round was never resolved,
the interceptor found no result, never aborted, and the story model was called. The
same ordering exists in ST 1.12.6 and the current release branch — the feature could
never work for normal sends as wired.

**Fix:** `saoQuickInterceptor` now resolves the round itself when it finds a pending
action without a result (by then the user message exists in the chat, which is exactly
what its `userMsgId === chat.length - 1` guard checks). Rejected actions still fall
through to the story model; no-sheet/no-live-foes turns still stand aside (e.g. after
the fight is over, the model narrates the aftermath).

Also hardened the reply path: initialize `data.saoCampaign` defensively, guard
`roundCardsFor` against a missing encounter, and tolerate hosts that don't expose
`addOneMessage`.

Proven in a SillyTavern replica harness (same event names, awaited emitter, exact
`Generate()` order): bolt ON → send → generation aborted, no LLM call, HP applied to
sheets, quick reply posted; a 3-round fight resolves entirely in JS with +XP on
victory and zero LLM calls until the fight ends.

## 2.1.8 — natural attack text + the target button

**Why typed attacks still said "Not a quick battle action":** the action parser
only accepted verb-first commands ("Strike X", "Attack X", "Use [skill] on X").
Anything a person actually types in roleplay — "I attack the kobold with my
sword", "I swing my sword at the sentinel", "I'll attack now" — parsed as
dialogue, and the quick battle stood aside for the LLM. The skill button worked
because it writes an exactly-formatted command into the send bar.

**Parser widening (core/saoCombat/saoActionParser.js):** subject prefixes
("I", "I'll", "we"), first-person verb forms, more attack verbs (slash, stab,
chop, slice, cleave, bash, punch, kick, lunge, charge, assault), weapon-then-
target forms ("I stab my dagger at the goblin" -> target "goblin"), and a
natural-language fallback that finds an attack verb anywhere in the message and
extracts the target from the prepositional phrase. Ordinary roleplay ("I greet
the shopkeeper", "I head to the market") stays dialogue — it never consumes a
round and still goes to the story model.

**Target button (new, inject/saoQuickBattle.js + style.css):** a crosshair next
to the bolt by the send bar. It lists the Game Manager's live enemies — the same
sheets the quick-battle engine fights (saoActive, HP > 0). Clicking a foe
completes the pending command in the send bar: an empty bar becomes "Strike
against <foe>", a skill command ("Use Sonic Leap [S21] — ") gains the target,
and an existing target clause is replaced. The list refreshes on chat change,
state change, and inputbar mount.

Proven in the SillyTavern replica harness: typed natural attack, skill-button
phrase, and target-button phrase all abort the generation with zero LLM calls;
plain dialogue still falls through to the model (1 call). Suite: 119/119.
