# SAO Game Manager 1.77.0 — Installation Guide

Windows-focused. Pairs with the card
`SAO_Living_World_v7.3.3_Game_Manager_Integrated.json` (v7.3.3).

---

## 1. What you are installing

- `Game_Manager_SAO_v7.3_Integrated_1.77.0.zip` — the SillyTavern extension
  (files at the ZIP's root: `manifest.json`, `index.js`, …).
- `SAO_Living_World_v7.3.3_Game_Manager_Integrated.json` — the matching
  card (import it; it keeps every lorebook entry, Regex script and greeting
  from v7.3.2).

Requirements: SillyTavern 1.12.x+ with Extensions enabled; a text model
connected as usual (Quick Battle itself makes zero model calls).

## 2. Install the extension (from ZIP)

1. Start SillyTavern (`Start.bat`).
2. Open the UI → click the **puzzle-piece (Extensions)** icon in the top bar.
3. In the top panel, next to "Install extension", choose **Install via ZIP**:
   - Select `Game_Manager_SAO_v7.3_Integrated_1.77.0.zip`
     (the archive's files are at its root — no nested folder to fix).
   - Wait for "Extension installed successfully".
4. **Reload the page** (F5). "SAO Game Manager" appears in the extensions list.

Manual alternative (if you prefer files on disk):

1. Extract the ZIP to
   `SillyTavern\data\default-user\extensions\third-party\game-manager-sao\`
   (Windows path example:
   `C:\SillyTavern\data\default-user\extensions\third-party\game-manager-sao\manifest.json`).
2. Reload the page.

Upgrading from 1.76.3: install over it (same folder). Chat state keeps working:
the storage namespace (`game_manager_sao`) is unchanged and the new fields are
additive. Your existing campaigns, sheets and skill trees are preserved.

## 3. Update via GitHub Desktop (if you keep the repo)

1. In GitHub Desktop: **File → Add Local Repository** → select your cloned
   `SAO-Game-Manager` folder (or **File → Clone Repository** first).
2. Replace the folder's contents with the 1.77.0 ZIP's contents
   (extract the ZIP into the folder, overwriting).
3. Commit ("Update to 1.77.0 — SAO Quick Battle") and Push.
4. On the SillyTavern machine: **Repository → Pull origin**, then reload the
   browser page.

## 4. Import the card

1. SillyTavern top bar → **Character Management (person icon)** →
   **Import Character** → select
   `SAO_Living_World_v7.3.3_Game_Manager_Integrated.json`.
2. Start a NEW chat with the card (or continue an existing v7.3.2 chat —
   state restores from that chat; the card data itself is unchanged apart
   from the added Quick Battle contract).

The first card reply prints the WORLD STATE HUD; the extension auto-selects
the SAO Living World mode for the chat and builds the player sheet
(same behavior as 1.76.3).

## 5. Prompt Manager / macro placement

The extension's macros must be in the prompt for injection (HUD sync +
delayed narration). In **Prompt Manager** (or your preset):

1. Open **AI Response Configuration → Prompt Manager**.
2. Add two entries at depth 4 (or any depth — these render as prompt
   injections):
   - `{{gamemaster-low-priority}}`
   - `{{gamemaster-high-priority}}`
3. Keep them enabled. The high-priority macro is the channel the SAO Quick
   Battle history rides when narration is due — with it missing, the bolt
   still works, but delayed narration falls back to nothing injected
   (the Narrate button will notify you).

## 6. Quick Battle usage

1. Open a chat with the SAO card. After the first HUD, the SAO lightning
   bolt appears next to the Send button (gold when ON).
   - Tooltip says the active mode: "SAO QUICK BATTLE" vs
     "Normal Narrated Combat".
2. **Bolt OFF (default):** normal SAO play — the story model narrates and
   resolves combat; Game Manager reconciles the HUD afterward (1.76.3
   behavior, unchanged).
3. **Bolt ON:** type a combat action and send:
   - `Use Sonic Leap against Ruin Kobold Sentinel A.`
   - `Guard against Sentinel B.`
   - `Use Healing Art on Asuna.`
   - `Use a health potion.`
   - `Have my party defend the entrance.`
   - `Attack the kobold with my sword.` (basic weapon strike)
   The round resolves deterministically (damage, MP, cooldowns, ally and
   enemy turns) and a result card appears instead of a story reply. The
   action is recorded once in the persistent journal.
4. Rejected actions (unlearned skill, not enough MP, cooldown, unknown
   target) do NOT consume a round — a notice explains why, and the story
   continues normally.
5. Run as many rounds as you like. The Campaign tab (puzzle icon → Game
   Manager panel → Campaign) shows the active encounter, round count, live
   foes and how many battles await narration.

## 7. Narrating the completed battle

Turn the bolt OFF, then either:

- **Send any message** (even a line of dialogue like "look around"): the
  next generation first narrates the recorded battle history as a full SAO
  scene, then continues with your new instruction. The events are marked
  narrated and never repeat.
- Or press **Narrate Completed Battle** in the Campaign panel: it triggers
  the narration generation directly — no user message is inserted.
- **View Action History** shows the full recorded journal at any time.

## 8. Save / restore

- Everything (sheets, skills, journal, narration markers) saves
  automatically into the current chat's metadata — reopening the same chat
  restores it; a different chat starts separate.
- **Save Now** (Campaign panel) forces an immediate durable flush.
- Closing SillyTavern/server restart: state lives in the chat file; nothing
  is kept only in memory.
- Swiping a quick-battle reply restores the pre-round state (the round
  rolls back); deleting the message does the same. Narrated history stays.

## 9. Settings reference (new in 1.77)

| Setting | Effect |
|---|---|
| SAO Quick Battle (extensions settings) | Master switch for the SAO bolt + engine |
| Quick battle button | Hides/shows the bolt on the input bar |
| SAO mode per chat | Extensions → Game Manager → Chat Mode: SAO Living World |

## 10. Troubleshooting

- **No bolt visible:** the chat must run the SAO Living World mode (check
  Chat Mode in the Game Manager settings block) and "SAO Quick Battle" must
  be checked in extension settings.
- **"No live enemies":** Quick Battle stands aside when nothing hostile is
  tracked — the story generates normally.
- **A skill refuses:** the message tells you exactly why (not learned /
  MP / cooldown / target). Spend SP via `spend 1 SP on [ID]` or the Skill
  Tree UI first.
- **History didn't narrate:** ensure `{{gamemaster-high-priority}}` is in the
  prompt (section 5), then press Narrate Completed Battle.
