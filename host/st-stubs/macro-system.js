import { runtime } from "/scripts/st-runtime.js";

export const macros = {
    category: {
        MISC: "misc",
    },
    registry: {
        registerMacro(key, opts) {
            runtime.macroRegistry.set(key, opts || {});
        },
    },
};
