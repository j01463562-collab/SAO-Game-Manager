import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const extensionRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignoredDirs = new Set(["node_modules", ".git"]);
function listJs(dir) {
    const result = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory() && (ignoredDirs.has(entry.name) || (dir === extensionRoot && entry.name === "host"))) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) result.push(...listJs(full));
        else if (entry.isFile() && entry.name.endsWith(".js")) result.push(full);
    }
    return result;
}

test("all relative imports that target this extension resolve to real files", () => {
    const missing = [];
    const importPattern = /(?:\bfrom\s*|\bimport\s*)["'](\.{1,2}\/[^"']+)["']/g;
    for (const file of listJs(extensionRoot)) {
        const source = fs.readFileSync(file, "utf8");
        for (const match of source.matchAll(importPattern)) {
            const specifier = match[1];
            const target = path.resolve(path.dirname(file), specifier);
            const relativeToRoot = path.relative(extensionRoot, target);
            // Imports escaping the extension tree are SillyTavern host modules
            // (extensions.js, script.js, macros, etc.) and cannot be resolved here.
            if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot)) continue;
            if (!fs.existsSync(target)) missing.push(`${path.relative(extensionRoot, file)} -> ${specifier}`);
        }
    }
    assert.deepEqual(missing, [], `Missing extension-local imports:\n${missing.join("\n")}`);
});
