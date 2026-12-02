# Updating the GitHub repository to SAO Game Manager v2.1.2

The ZIP does not modify GitHub automatically. Your SillyTavern screenshot shows the extension installed from `j01463562-collab` at v2.1.1. To make SillyTavern receive this UI fix, commit these files to the repository's `main` branch:

- `index.js`
- `index.html`
- `core/injection.js`
- `core/constants.js`
- `core/uiMount.js` (new)
- `core/uiMount.test.js` (new)
- `core/importIntegrity.test.js` (new)
- `manifest.json`
- `package.json`
- `README.md`
- `docs/CHANGELOG_DEFINITIVE.md`
- `docs/INSTALLATION_GUIDE.md`
- `docs/TEST_REPORT.md`
- `docs/RELEASE_NOTES.md`
- `docs/ARCHITECTURE.md`
- `docs/SAO_V82_INTEGRATION_REPORT.md`
- `docs/MIGRATION_GUIDE.md`
- `host/st-host.html`

Recommended workflow: extract this archive into your existing local Git clone of `SAO-Game-Manager`, allowing the files to overwrite, run `npm test`, then commit and push the changes to `main`. Do not create a nested `SAO_Game_Manager_Definitive_Edition_v2.1.2/` folder inside the repository.

After the push completes, return to SillyTavern → Extensions → Manage Extensions and update the SAO Game Manager repository. Confirm the displayed version is `2.1.2`, then refresh SillyTavern. The first v2.1.2 startup opens the floating panel once.
