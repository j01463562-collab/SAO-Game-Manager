# 🐴 SAO Game Manager | SAO Living World Integration 1.76.3

⚠️ UNDER TESTING ⚠️

A customizable manager for scenarios for SillyTavern focused in minimal injection and auto-setup. Setup a scenario and characters by giving brief information and the Wizard will use all your world books and cards to make it happen, deciding if the scenario has progression and how it works. Fully compatible with other macro-exposed extensions with custom fields.
This extension has a focus and limits, it doesn't try to go overboard with features. Aiming to ground the story logic like a game, using factual examples.
- It's crafted to be mobile friendly as well.

## 🚀 Installation

1. Open SillyTavern, go to the Extensions menu (boxes icon).
2. Click "Install Extension" at the top right.
3. Paste this URL and click 'Install for me':
```plaintext
https://github.com/j01463562-collab/SAO-Game-Manager
```

⚠️ *This system makes use of extra API calls and context injection, proceed at your own responsability and beware of usage costs* ⚠️

## IMPORTANT:
This extension DOES NOT inject content by itself. It just exposes macros and expects you to do it, if there's no values they will be empty.
**Context injection** - two macros, minimal XML:
- `{{gamemaster-low-priority}}` - persistent context: active warnings + shared resources flagged "Always inject" (the star feature, e.g.money that is always relevant). Place in the middle as possible or before summary/chat history. Makes cache miss if changed.
- `{{gamemaster-high-priority}}` - one-shot immediate reports: roll results and transaction checks. Place together with your top chat instructions. If you have writing guidances or other injections put them there.
- Place them anywhere in your preset; Whatever you feel the best.
- It's highly recommended to use a quick agentic model like GLM FLASH 5.3 or Gemini Flash Lite. Tweak thinking effort for faster results or more creative results.
- The pen icon on the panel switch across the standard and edit mode. You can only make changes/setup in the edit mode.

## HOW TO USE IT
1 - Check the ST extension page for the extension, enable the bubble if you are mobile or open the panel if you don't see it.
2 - In that same page scroll to advanced, there you can setup the connection profiles, choose at least the first "Agentic" one.
*(Choose a cheap, low thinking model, then change as you go.)*
*(For the Scenario Wizard, choose a strong model with lots of thinking. That's the one that will craft everything you will need.)*

The UI by default is on the standard mode, if you want to setup the scenario or modify something **click the PEN icon** on the panel, you will enter the creative mode. Once there you can setup the scenario, add characters etc. As you learn at first just setup a scenario and see how it works.

## SAO Living World v7.3 integration

This build includes a dedicated **SAO Living World** per-chat mode and a v7.3 HUD adapter. It is designed to complement the SAO card rather than replace its narration or combat engine:

- The SAO card remains authoritative for canon, lore, character behavior, world simulation, divergence, clocks, and battle resolution.
- Game Manager stores and injects persistent character sheets, the five-path Cardinal skill tree, XP/levels/SP, HP/MP, cooldowns, inventory quantities, lane-specific wallets, party/enemy sheets, and tracked conditions. A dedicated Campaign tab displays the synchronized SAO route, clock, location, objective, party, threads, and live combat state.
- The adapter reads the SAO World State / Combat HUD after each reply and reconciles its absolute values into the extension state. It accepts the card's canonical Markdown, compact COMBAT header, and HTML-formatted panel text; it maps `you` to the active SillyTavern persona and imports the latest saved HUDs when an existing chat is opened.
- Game Manager's generic Combat Mode, Ally AI, dice, bonds, skill suggestions, and Chronogram are disabled in the SAO Living World chat mode to avoid duplicate resolution.

When the **Sword Art Online RPG - The Living World** card is active, this build automatically selects **SAO Living World** for a chat that has no explicitly selected mode. A mode you choose yourself is not overwritten. Keep the extension enabled, **Auto update**, **Context injection**, and **Deep context** on, and add both macros to the SillyTavern prompt:

- `{{gamemaster-high-priority}}` near the top of story instructions / author's note.
- `{{gamemaster-low-priority}}` in the lower-priority context area before chat history / summary.

Check the prompt preview to confirm both macros expand. Set maximum party size to 4 if using the Scenario Wizard for the SAO party. See `SAO_V73_GAME_MANAGER_SETUP.md` for the complete setup and validation checklist.

**Cost note:** the pre-pass router can make one low-cost LLM call for each fresh player action, and the agentic post-pass makes an additional call after substantial assistant replies. Configure a fast, inexpensive Agentic connection profile; keep the primary model for SAO narration. The pre-pass and post-pass can be disabled globally, but doing so also disables their respective automatic tracking/updates.

## SAO automatic synchronization

- Keep the SAO card's WORLD STATE and COMBAT HUD scripts enabled. The parser reads the stored machine HUD and also tolerates the formatted panel output.
- The compact combat header may be `### ⚔ COMBAT` without a closing `###`; that form is supported. The player row should use the campaign character's actual name; the adapter also maps `you` to the active SillyTavern persona for older chats.
- On opening a chat with no usable SAO campaign state, Game Manager scans the most recent 1,600 messages for the latest WORLD STATE, COMBAT, and SKILL TREE panels and imports those records without making an extra LLM call. Legacy `you` sheets are adopted under the active persona name.
- After each new response, the HUD sync runs independently of the optional Agentic post-pass. If the Agentic model call fails, HP/MP/party/enemy HUD reconciliation still runs.
- Enemy group sheets retain a shared HP pool when the HUD says `shared`; SAO enemies do not receive player XP/SP progression bars or XP awards. The Party sheet uses the latest absolute HP/MP in each new HUD.
- The install folder is resolved from the actual module URL, so a GitHub fork named `SAO-Game-Manager` does not need a hard-coded `game-manager-st` path.
- The card remains responsible for narrative/canon and how outcomes happen. Game Manager mirrors the committed readout and feeds it back through the two macros; it does not independently resolve SAO combat.

## Persistence — what survives a SillyTavern restart

**Campaign state is stored with the active SillyTavern chat**, in its `chatMetadata.game_manager_sao` object. SillyTavern's documented chat-metadata API saves this through `saveMetadata()`; the extension also uses debounced saves for ordinary updates and an awaited flush after generation ends. The Campaign tab provides a **Save now** button for a manual flush.

- Close SillyTavern, reopen it, and reopen the **same chat**: its Party, Enemies, resources, progression, skill ranks, conditions, campaign state, snapshots, and chat-mode overrides are restored from that chat's metadata.
- Each chat is independent. Starting a brand-new chat does not automatically clone an old campaign. Use the card's `Save` / `Restore` CAMPAIGN SAVE block to carry a campaign into another chat.
- UI preferences such as the extension window's position and global settings remain in SillyTavern's extension settings, separate from the campaign save.
- On upgrade, the SAO build copies an existing generic `game_manager` chat bucket into `game_manager_sao` once, preserving the old bucket for rollback. It also migrates the old global `GameManager` settings key to `GameManagerSAO` without deleting the old settings.

### Future separate managers for other living worlds

This repository is the SAO profile only. A future Re:Zero or DanMachi fork should use a distinct `managerProfileId`, `chatStorageKey`, and `extensionName` in `core/constants.js` (for example `rezero`, `game_manager_rezero`, and `GameManagerReZero`). New world forks should set `legacyChatStorageKeys = []` unless there is a deliberate data migration. This keeps each manager's settings and per-chat campaign state isolated rather than overwriting SAO data.

## HOW TO BEGIN
> Use Wizard to create every stat and progression you will need and framework from your scenario/persona/character/lorebooks.
*Use "Improved Grounds" if your scenario is inherently not interesting or slice-of-life.*
*"Skip Characters" to let the LLM focus on scenario only.*
> Now you add/refine each character manually or proceed if you made them with the scenario. (Leave roster characters for later)
> Start playing, the pre-gamemaster will decide which information is relevant or when to roll something.
> Check abilities and your skill tree at the Skills Tab. Use skills by mentioning them or their effects.

## What it does.
It does exactly what any other tracker would but provides one-click setups, progression system with skill trees and a pre-LLM gamemaster for skill and dice rolling. It can even keep track of large rosters of characters by moving them across Party and Roster states.

When using the pre-pass, an LLM will also judge your action before it goes to the LLM, if it judges that it may have a chance to fail or its a combat sequence, extra passes will run to address the actions of your party and the enemies and a clash will happen. Each individual action will clash against each other and the gamemaster will decide the odds before the dice rolls. The pre-pass also judges things like how viable is said action and if there's any transactions it lets the story engine knows the value and that it's valid.

You get it right? Progression, Resource Management and dice rolls. You can disable all them separatedly.

Skill trees are generated similar to the scenario and character creator. It uses user input or scenario/lorebook info and finds a way to do it well. The skill trees are biased towards making upgrades instead of flooding you with skills, forcing you to make different builds. The difficulty is decided by your prompt but you can also manually shift the values if you want a more difficult experience.

Nothing is editable without edit mode. Want to cheat? Use the toggle.
Knocked and death states, the pos-turn gamemaster is urged to provide knockouts or death states, if your character gets knocked out and the gamemaster decides that it wants a timeskip, you will wake up in a bed or not wake up at all.

## UI & Examples
Skill Tree System (expands as you reach the end)

![alt text](https://github.com/closuretxt/closure-imgdump/blob/main/exampleskilltree.png)

Clash resolver with multi-character and ally action.

![alt text](https://raw.githubusercontent.com/closuretxt/closure-imgdump/refs/heads/main/clash.png)

Dice roller for one-sided actions and non-combat interactions.

![alt text](https://github.com/closuretxt/closure-imgdump/blob/main/ChanceTracking.png)

Party UI.

![alt text](https://raw.githubusercontent.com/closuretxt/closure-imgdump/refs/heads/main/UI.png)

Character details page (All values are customizeable)

![alt text](https://raw.githubusercontent.com/closuretxt/closure-imgdump/refs/heads/main/image.png)

Change summary

![alt text](https://raw.githubusercontent.com/closuretxt/closure-imgdump/refs/heads/main/resume.png)

## Minimal injections
As said before, your actual LLM just receives relevant information and they are split into high and low priorities. High-priorities are intended to go with your author's note and low-priorities nested inside lorebooks.
"How does a LLM know what matters?" - The specialists will provide warnings and inject information if relevant. "You have about two days of food left.", "Encounter chance increased.", etc. The details do not matter, your story engine is for creative writing.
Everything is made through agentic stuff and different API's, setup cheap flash versions with thinking and let them take the bullet.
This system also doesn't craft lorebook entries or detailed appearance (unless asked to in custom fields), it leaves the autonomy to story and lorebooks still, keeping everything clean and straightforward.

## Why this over X Tracker/Suite/RPG extension?
If you are a power user, most extensions are **highly** disruptive, eat context and have no actual use if you already have ready to go scenarios and characters. This was made for a friend of mine and for myself, but if it finds use out there to someone like me that cares about this thing, then I am glad.

Extra points that this extension has no features that are outside of the scope of it and you can easily inject other information since everything is macro-parsed. (If you don't know what this means then that's alright)

There's no prompt editing available outside of custom fields. I may do something in the future but I wanted to keep this straightforward and easy to get into. It may sound contradictory since its made for a power user but honestly I tried to strike in the middle since I hate extensions that are filled with prompt fields.

It is intended to survive every future technology shift in roleplay, it supports infinite custom fields and complex systems.

## Cache
Cache hit %'s depends on how the specialists go about your scenario and where you put the GM macros.

## AI updates (pre-pass / post-pass)

Every fresh action first goes through a **pre-pass router LLM** (one cheap call) that decides what the turn needs a roll, transactions, warnings, relevant context and specialists execute only that plan. When nothing applies (casual chat), it costs one cheap call and zero injected tokens. After the AI reply, the **post-pass** (agentic call) analyses the exchange and reports concrete changes as XML tool tags which are then applied.

Every feature has its **own toggle** in the settings drawer (Pre-pass router / Setup Wizard / Warnings / Dice rolls / Transactions / Context injection) all independently disableable.

## Scenario Setup Wizard

Bring any scenario or character and set everything up with **one button** (Party tab, edit mode): paste the scenario (or let it infer from the recent chat) and a single setup LLM call proposes full party sheets, shared resources, custom features and warnings. Gacha-scale casts are handled gracefully only a small **party** gets full sheets (capped in settings); every other ally lands in a lightweight **roster** (collapsed chips, never injected into prompts) that you can promote to the party at any time. Nothing is applied until you review and hit Apply (replace or merge). Refine it with more instructions afterwards as many times as you want.

## Agentic features

- **Warnings** - the pre-pass/post-pass can set/clear short remarks ("You have about two days of food left"). They appear as a dismissible note strip in the panel (for you) and are injected via the low-priority macro (for the story LLM) so resource scarcity becomes a real issue.
- **Spawn review** - when the post-pass detects a NEW character or enemy entering the scene (`<new_characters>` tool tag), it queues a review chip instead of auto-creating a minimal sheet: clicking the chip generates the full sheet from the LLM's brief (name, kind, details, level) and opens the Character Creator review page, where you can edit, refine or discard before it touches state. Multiple newcomers in one turn queue up one by one. Requires Character Creator + Agentic updates.
- **Dice rolls** - when the pre-pass judges your action's outcome genuinely uncertain (naming a skill is a hint, not a requirement), the dice LLM provides a title + four ordered chance tiers (Critical Failure / Failure / Success / Critical Success) with outcome lines. A dice bubble animates **above the input bar** while the tiers stream in one by one with animated chance bars; the weighted result pops in, is rendered as a compact bubble on your message (DOM-only - **your message text is never edited**) and queued for high-priority injection. Swiping/deleting the message rolls the state back.
- **Transactions (fair use)** - when the pre-pass detects an implied spend/gain of a shared resource (no verbatim name needed), the transaction flow computes the current value, transaction value, value after, and a plain-language comparison ("Could buy a week's worth of food"). The result is injected as high-priority context and applied to the shared resource.

Both the pre-pass/post-pass and the pre-master LLM calls (router, dice, transactions, setup wizard) run through SillyTavern connection profiles **separate profile options** in the Advanced settings drawer, so you can put them on a fast/cheap model.

## 📄 License

AGPL-3.0 LICENSE || Copyright (C) 2026 closuretxt || Please read LICENSE for more information.
## Automatic SAO card detection

When the active chat uses the `Sword Art Online RPG - The Living World` card (or carries the SAO v7.3 integration marker), the extension selects the `SAO Living World` feature mode automatically if the chat does not already have an explicit mode. This enables Enemy, Progression, Skill Tree, inventory, status, transaction, warning and death tracking while leaving combat and multi-clock resolution to the card. A mode the user explicitly selected is respected.

## World Info / lorebook handling

SillyTavern's narrator continues to receive the card's activated World Info through SillyTavern's normal prompt pipeline; do not copy the entire lorebook into Game Manager. When Game Manager's own Agentic post-pass needs lore context, enable **Deep context** and set **Deep context outlets** to `Blacklist` with an empty outlet list. This passes currently activated World Info/outlet entries to the extension's auxiliary model call, subject to its context cap. It does not inject all 2,788 entries indiscriminately.
