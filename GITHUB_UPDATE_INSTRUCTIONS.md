# GitHub update instructions — SAO Game Manager Definitive Edition 2.1.4

This release was built from the exact uploaded `SAO_Game_Manager_Definitive_Edition_v2.1.2_UI_Fix.zip` source archive, not from the older v2.1.0 archive.

1. Back up your current GitHub clone.
2. Extract the GitHub patch ZIP into the root of your existing `SAO-Game-Manager` repository, allowing files to overwrite. Do not create a nested folder.
3. Verify `manifest.json`, `index.js`, and `index.html` are directly in the repository root and both `manifest.json` and `package.json` report `2.1.4`.
4. Run `npm test`, `npm run build`, and `npm run lint`.
5. Commit and push to the branch SillyTavern installs (usually `main`).
6. In SillyTavern → Extensions → Manage Extensions, update the GitHub extension, then refresh the page.

On startup, the browser console should show:
- `[SAO Game Manager] UI startup registered via APP_INITIALIZED`
- `[SAO Game Manager] Starting UI bootstrap`
- `[SAO Game Manager] UI template loaded and mounted`
- `[SAO Game Manager] Floating panel initialized`
- `[SAO Game Manager] Initialization complete`

If a subsystem fails after the UI shell mounts, the visible panel displays a startup warning instead of failing silently. Copy that warning and the first matching console stack trace when reporting a problem.

The patch changes source files locally; it does not push to GitHub automatically.
