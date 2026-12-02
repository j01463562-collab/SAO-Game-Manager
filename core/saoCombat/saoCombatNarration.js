// SAO Quick Battle narration queue — the one-shot indirection between the
// journal (core/saoCombat/) and the injection channel (core/injection.js).
// Kept in its own module so injection.js never imports the SillyTavern-facing
// inject/ layer (no circular import) while the ST side queues and drains
// through these two pure functions.

let _queuedNarration = "";

// Queue the pending-journal block for the next prompt build (once).
export function queueSaoQuickNarration(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    _queuedNarration = clean;
}

// Drain: returns and clears the queued block (one-shot semantics).
export function drainSaoQuickHistory() {
    const t = _queuedNarration;
    _queuedNarration = "";
    return t;
}

export function hasQueuedNarration() {
    return _queuedNarration.length > 0;
}
