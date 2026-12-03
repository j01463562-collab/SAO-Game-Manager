// SAO Cardinal System — v8.3.0 Extension Floor Gate, Ecology Spawner & Independent Ally Presets
// Mirrors src/shared/saoFloorRegistry.ts in pure zero-dependency ESM JS for SillyTavern.

export function mulberry32(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const FLOOR_GATE_POLICY = Object.freeze({
    totalFloors: 100,
    initialUnlocked: [1],
});

const CANON_FLOOR_MAP = {
    1: {
        town: "Town of Beginnings / Tolbana / Horunka",
        biome: "Grassy Plains, Woods & Kobold Labyrinth",
        baseLv: 2,
        bossName: "Illfang the Kobold Lord",
        bossProv: "[C — Prog Vol 1 / Main Vol 8]",
        bossLv: 9,
        bars: 4,
        armor: 4,
        fieldBosses: [
            "Fatal Scythe [Special Blackiron Lv 90 Boss — DO NOT AGGRO AT LOW LV]",
            "Queen Nepenthes [Horunka Deep Woods Event]",
        ],
        laDrop: "Coat of Midnight (Unique Dark Coat, +Armor/+Stealth) [C]",
        phase2: "LAST BAR: Discards bone axe and buckler; draws giant Curved Talwar, leaping curved-blade arts with higher speed and +30% DMG.",
        adds: "Ruin Kobold Sentinels (spawn periodically bars 4->2)",
        ecology: [
            { slug: "frenzy_boar", name: "Frenzy Boar", lvMin: 1, lvMax: 3, armor: 0, weight: 32, maxPack: 3 },
            { slug: "dire_wolf", name: "Dire Wolf", lvMin: 2, lvMax: 4, armor: 0, weight: 22, maxPack: 3 },
            { slug: "little_nepenthes", name: "Little Nepenthes", lvMin: 2, lvMax: 4, armor: 0, weight: 18, maxPack: 2 },
            { slug: "ruin_kobold_trooper", name: "Ruin Kobold Trooper", lvMin: 3, lvMax: 5, armor: 2, weight: 18, maxPack: 3 },
            { slug: "ruin_kobold_sentinel", name: "Ruin Kobold Sentinel", lvMin: 4, lvMax: 6, armor: 3, weight: 10, maxPack: 2 },
        ],
    },
    2: {
        town: "Urbus / Marome / Taran",
        biome: "Canyons, Mesas & Bovine Meadows",
        baseLv: 7,
        bossName: "Asterios the Taurus King",
        bossProv: "[C — Prog Vol 1]",
        bossLv: 12,
        bars: 3,
        armor: 5,
        fieldBosses: ["General Baran & Colonel Nato (Duo Tauruses [C, P01])", "Bullbous Bow (Berserk Wild Bull [C, P01])"],
        laDrop: "Tauric Battle-Plate & Bronze Heavy Horn-Axe [C/O]",
        phase2: "LAST BAR (<33% HP): Dual-wields massive giant hammer alongside horn charges; AoE ground-quake telegraphed 1 round.",
        adds: "Taurus Guard (spawns Bar 2)",
        ecology: [
            { slug: "trembling_ox", name: "Trembling Ox", lvMin: 6, lvMax: 9, armor: 0, weight: 26, maxPack: 2 },
            { slug: "scavenger_toad", name: "Scavenger Toad", lvMin: 5, lvMax: 7, armor: 0, weight: 26, maxPack: 3 },
            { slug: "wind_wasp", name: "Wind Wasp Swarm", lvMin: 5, lvMax: 8, armor: 0, weight: 24, maxPack: 3 },
            { slug: "taurus_striker", name: "Lesser Taurus Striker", lvMin: 7, lvMax: 10, armor: 3, weight: 24, maxPack: 2 },
        ],
    },
    3: {
        town: "Zumfut / Dark Elf Camp",
        biome: "Giant Forest Canopies & Elf War Borderland",
        baseLv: 11,
        bossName: "Nerius the Evil Treant",
        bossProv: "[C — Prog Vol 2]",
        bossLv: 15,
        bars: 5,
        armor: 4,
        fieldBosses: ["Forest Moth Queen [P02 Side Biome]"],
        laDrop: "Queendoms' Blade / Queen's Knightsblade (Top-tier F3 Sword) [C]",
        phase2: "BARS 2->1: Tentacle-root floor eruption hits up to 4 targets; dark sap acid debuffs Armor (-2).",
        adds: "Creeping Mandragora & Dryad Saplings",
        ecology: [
            { slug: "thicket_spider", name: "Thicket Spider", lvMin: 9, lvMax: 12, armor: 1, weight: 30, maxPack: 3 },
            { slug: "dire_wolf", name: "Canopy Dire Wolf", lvMin: 9, lvMax: 12, armor: 0, weight: 25, maxPack: 3 },
            { slug: "sly_shrewman", name: "Sly Shrewman", lvMin: 10, lvMax: 12, armor: 0, weight: 20, maxPack: 2 },
            { slug: "crystal_scorpion", name: "Forest Crystal Scorpion", lvMin: 11, lvMax: 13, armor: 3, weight: 25, maxPack: 2 },
        ],
    },
    4: {
        town: "Rovia / Lake Yofel",
        biome: "Sunken Gorges, Rapids & Waterfalls",
        baseLv: 15,
        bossName: "Wythege the Hippocampus",
        bossProv: "[C — Prog Vol 3]",
        bossLv: 18,
        bars: 6,
        armor: 5,
        fieldBosses: ["Magnatherium [C, P03]", "Biceps Archelon [C, P03]", "Theakeelpie [C, P09]"],
        laDrop: "Scale-Forged Marine Mantle & Trident Lance [O]",
        phase2: "LAST BAR: Submerges briefly, erupts in tidal whirlpool AoE striking all ranged/melee lanes.",
        adds: "Ichthyoid Spearfishers",
        ecology: [
            { slug: "ichthyoid_cultivator", name: "Ichthyoid Cultivator", lvMin: 13, lvMax: 16, armor: 1, weight: 30, maxPack: 3 },
            { slug: "blue_slime", name: "Canyon Slime", lvMin: 12, lvMax: 15, armor: 0, weight: 22, maxPack: 3 },
            { slug: "sly_shrewman", name: "Gorge Sly Shrewman", lvMin: 14, lvMax: 16, armor: 0, weight: 24, maxPack: 2 },
            { slug: "crystal_scorpion", name: "Crystal Scorpion", lvMin: 15, lvMax: 17, armor: 4, weight: 24, maxPack: 2 },
        ],
    },
    5: {
        town: "Karluin / Shiyaya",
        biome: "Sunken Catacombs & Relic Ruins",
        baseLv: 19,
        bossName: "Fuscus the Vacant Colossus",
        bossProv: "[C — Prog Vol 4–5 / Vol 27]",
        bossLv: 22,
        bars: 6,
        armor: 7,
        fieldBosses: ["Crypt Tomb Golem [P04 Relic Ruin]"],
        laDrop: "Flag of Valor (Unique Guild-Banner Relic Drop) [C]",
        phase2: "LAST 2 BARS: Chest cavity glows crimson—fires wide thermal beam & summons Undead Skeleton Knights.",
        adds: "Catacomb Skeleton Knights",
        ecology: [
            { slug: "stone_golem", name: "Ruin Golem", lvMin: 17, lvMax: 20, armor: 5, weight: 28, maxPack: 2 },
            { slug: "crystal_scorpion", name: "Crypt Scorpion", lvMin: 18, lvMax: 20, armor: 4, weight: 24, maxPack: 3 },
            { slug: "skeleton_scout", name: "Undead Catacomb Sentinel", lvMin: 18, lvMax: 21, armor: 2, weight: 28, maxPack: 3 },
            { slug: "covetous_ooze", name: "Covetous Ooze", lvMin: 17, lvMax: 19, armor: 0, weight: 20, maxPack: 2 },
        ],
    },
    6: {
        town: "Stachion / Goskai / Lake Talpha",
        biome: "Paved Roman Citadel, Puzzles & Underground Lake",
        baseLv: 23,
        bossName: "The Irrational Cube",
        bossProv: "[C — Prog Vol 6]",
        bossLv: 25,
        bars: 1,
        armor: 8,
        fieldBosses: ["Ophiometus [C, P06]", "Southern Stone Centipede Boss [C, P06]"],
        laDrop: "Stachion Logic Gauntlets & Cube Core Prism [O]",
        phase2: "HYPER-ADAPTIVE GEOMETRY (<50% HP): Rotates 6 stone rune faces—reflects front melee unless attacked on glowing glyph flank.",
        adds: "Cube Drone Shards",
        ecology: [
            { slug: "covetous_ooze", name: "Covetous Ooze & Slimes", lvMin: 20, lvMax: 23, armor: 0, weight: 26, maxPack: 3 },
            { slug: "lizardman_guard", name: "Archon Lizardman", lvMin: 22, lvMax: 25, armor: 4, weight: 28, maxPack: 3 },
            { slug: "geo_crawler", name: "Geo Crawler", lvMin: 22, lvMax: 25, armor: 3, weight: 26, maxPack: 2 },
            { slug: "fallen_elf_raider", name: "Fallen Elf Scout", lvMin: 23, lvMax: 26, armor: 3, weight: 20, maxPack: 2 },
        ],
    },
    7: {
        town: "Volupta Grand Casino / Caldera",
        biome: "Gambling Citadel, Lava Crags & Arena Vaults",
        baseLv: 27,
        bossName: "Aghyellr the Igneous Wyrm",
        bossProv: "[C — Prog Vol 8]",
        bossLv: 29,
        bars: 6,
        armor: 6,
        fieldBosses: ["Casino Monster-Arena Champions [C, P07-P08]"],
        laDrop: "Igneous Wyrmfang Saber & Flame-Ward Cloak [O]",
        phase2: "LAST 2 BARS: Spreads fiery wings—breathing sweeping magma lines and tail slams knocking down frontliners.",
        adds: "Molten Salamander Whelps",
        ecology: [
            { slug: "lava_worm", name: "Jagged Magma Worm", lvMin: 25, lvMax: 28, armor: 2, weight: 28, maxPack: 3 },
            { slug: "flame_elemental", name: "Lesser Fire Elemental", lvMin: 26, lvMax: 28, armor: 1, weight: 24, maxPack: 3 },
            { slug: "lizardman_guard", name: "Basalt Lizardman", lvMin: 26, lvMax: 29, armor: 4, weight: 28, maxPack: 2 },
            { slug: "drunk_ape_young", name: "Crag Ape", lvMin: 25, lvMax: 28, armor: 0, weight: 20, maxPack: 2 },
        ],
    },
    8: {
        town: "Castle Galey Outpost / Ash Basin",
        biome: "Volcanic Ash Plains & Sulfurous Marsh",
        baseLv: 30,
        bossName: "Wadjet the Flaming Serpent",
        bossProv: "[C — Main Vol 22]",
        bossLv: 33,
        bars: 7,
        armor: 6,
        fieldBosses: ["Elf War Gate vanguard skirmishers"],
        laDrop: "Gale Blade / Flame-Quenching Rapier [C/O]",
        phase2: "BARS 3->1: Summons Fire Elementals from ceiling craters, whips blazing coils hitting 4 targets simultaneously.",
        adds: "Fire Elementals (wave spawns)",
        ecology: [
            { slug: "flame_elemental", name: "Fire Elemental", lvMin: 28, lvMax: 32, armor: 1, weight: 34, maxPack: 4 },
            { slug: "lava_worm", name: "Jagged Sulfur Worm", lvMin: 29, lvMax: 32, armor: 2, weight: 24, maxPack: 3 },
            { slug: "geo_crawler", name: "Basalt Geo Crawler", lvMin: 30, lvMax: 33, armor: 4, weight: 22, maxPack: 2 },
            { slug: "drunk_ape_young", name: "Ash-Fang Ape", lvMin: 29, lvMax: 31, armor: 0, weight: 20, maxPack: 3 },
        ],
    },
    10: {
        town: "Sanctuary Border Citadel",
        biome: "Bamboo Mist & Castle of a Thousand Serpents",
        baseLv: 35,
        bossName: "Kagachi the Samurai Lord",
        bossProv: "[EXT-CANON — Castle of a Thousand Serpents]",
        bossLv: 38,
        bars: 5,
        armor: 7,
        fieldBosses: ["Serpent Temple Gate-Guardian"],
        laDrop: "Karakurenai Katana / Serpent-Crest Plate [EXT]",
        phase2: "LAST 2 BARS: Draws blazing nodachi into full iaijutsu tornado slash, punishing grouped frontliners.",
        adds: "Serpent Vassal Automaton",
        ecology: [
            { slug: "lizardman_champion", name: "Serpent-Scale Guard", lvMin: 33, lvMax: 36, armor: 4, weight: 30, maxPack: 3 },
            { slug: "ninja_construct", name: "Bamboo Doll Construct", lvMin: 34, lvMax: 36, armor: 3, weight: 25, maxPack: 3 },
            { slug: "thicket_spider", name: "Mist-Bamboo Spider", lvMin: 33, lvMax: 35, armor: 1, weight: 25, maxPack: 3 },
            { slug: "dire_wolf", name: "Shadow Hound", lvMin: 34, lvMax: 37, armor: 0, weight: 20, maxPack: 2 },
        ],
    },
    15: {
        town: "Basalt Ridge Outpost",
        biome: "Crag Monoliths & Ancient Basalt Citadel",
        baseLv: 41,
        bossName: "Crag-Armor Chimera (Floor 15 Stone Beast)",
        bossProv: "[C — Vol 8 Stone Beast / Title O]",
        bossLv: 44,
        bars: 5,
        armor: 8,
        fieldBosses: ["Monolith Stone Gargoyle"],
        laDrop: "Monolith Shield & Crag-Heart Greaves [O]",
        phase2: "LAST BAR: Shatters outer granite shells to triple lunge velocity, sweeping tails across wide angles.",
        adds: "Granite Gargoylelings",
        ecology: [
            { slug: "stone_golem", name: "Basalt Golem", lvMin: 39, lvMax: 42, armor: 6, weight: 30, maxPack: 2 },
            { slug: "geo_crawler", name: "Crag Geo Crawler", lvMin: 40, lvMax: 43, armor: 4, weight: 30, maxPack: 2 },
            { slug: "crystal_scorpion", name: "Onyx Scorpion", lvMin: 39, lvMax: 42, armor: 4, weight: 20, maxPack: 3 },
            { slug: "wind_wasp", name: "Razor-Wing Hornet", lvMin: 40, lvMax: 42, armor: 0, weight: 20, maxPack: 3 },
        ],
    },
    25: {
        town: "Quarter-Mark Citadel",
        biome: "Shattered Colosseum & Brutal Quarter-Milestone Labyrinth",
        baseLv: 48,
        bossName: "Doppel-Goliath Two-Headed Giant",
        bossProv: "[C — Vol 1 & Vol 22 Quarter Boss]",
        bossLv: 54,
        bars: 6,
        armor: 8,
        fieldBosses: ["Iron Vanguard Minotaur"],
        laDrop: "Twin-Crown Vanguard Claymore & Quarter-Wall Buckle [O]",
        phase2: "BARS 3->1: Dual heads roar opposing freeze/shock beams; cleaves frontline knights per swing.",
        adds: "Labyrinth Minotaur Wardens",
        ecology: [
            { slug: "minotaur_brute", name: "Labyrinth Minotaur", lvMin: 47, lvMax: 50, armor: 4, weight: 32, maxPack: 2 },
            { slug: "lizardman_champion", name: "Quarter-Guard Lizardman", lvMin: 46, lvMax: 49, armor: 5, weight: 28, maxPack: 3 },
            { slug: "stone_golem", name: "Citadel Sentinel", lvMin: 48, lvMax: 51, armor: 6, weight: 22, maxPack: 2 },
            { slug: "dire_wolf", name: "Feral Hellhound", lvMin: 47, lvMax: 50, armor: 0, weight: 18, maxPack: 3 },
        ],
    },
    26: {
        town: "Lakeside Bastion",
        biome: "Highland Lakefront & Open Strategy Plazas",
        baseLv: 50,
        bossName: "Abyssal Lake Leviathan",
        bossProv: "[C Era F26 Field Boss / Floor Boss O]",
        bossLv: 55,
        bars: 5,
        armor: 6,
        fieldBosses: ["Lakefront Behemoth (Knights of the Blood Debut Event [C, Vol 22])"],
        laDrop: "Crimson-White Oath Sabre [O]",
        phase2: "LAST 2 BARS: Calls torrential wave slam across shore platform, chilling and slowing clustered allies.",
        adds: "Deepwater Sahagin",
        ecology: [
            { slug: "ichthyoid_cultivator", name: "Highland Ichthyoid", lvMin: 48, lvMax: 51, armor: 2, weight: 30, maxPack: 3 },
            { slug: "blue_slime", name: "Stormwater Ooze", lvMin: 48, lvMax: 50, armor: 0, weight: 25, maxPack: 3 },
            { slug: "lizardman_champion", name: "Shoreline Drake-Guard", lvMin: 49, lvMax: 52, armor: 4, weight: 25, maxPack: 2 },
            { slug: "crystal_scorpion", name: "Pearlhide Scorpion", lvMin: 49, lvMax: 52, armor: 4, weight: 20, maxPack: 2 },
        ],
    },
    27: {
        town: "Rombal (Carved Rock City)",
        biome: "Carved Crags, Ore Caverns & Sandstone Labyrinth",
        baseLv: 52,
        bossName: "Two-Headed Four-Armed Dark Giant",
        bossProv: "[C — Vol 7 New Aincrad / Vol 22 F27]",
        bossLv: 57,
        bars: 6,
        armor: 8,
        fieldBosses: ["Sandstone Ore-Elemental Swarm"],
        laDrop: "Four-Arm Obsidian Halberd [O]",
        phase2: "LAST 2 BARS: All 4 heavy weapons whirl into overlapping ground-shattering sweeps.",
        adds: "Dark Dwarves & Ore Elementals",
        ecology: [
            { slug: "dark_dwarf", name: "Sandstone Dark Dwarf", lvMin: 50, lvMax: 53, armor: 4, weight: 32, maxPack: 3 },
            { slug: "ore_elemental", name: "Ore Elemental", lvMin: 51, lvMax: 54, armor: 6, weight: 28, maxPack: 3 },
            { slug: "geo_crawler", name: "Crag Geo Crawler", lvMin: 50, lvMax: 53, armor: 4, weight: 22, maxPack: 2 },
            { slug: "jagged_worm", name: "Rock-Borer Worm", lvMin: 51, lvMax: 54, armor: 3, weight: 18, maxPack: 2 },
        ],
    },
    35: {
        town: "Mishe",
        biome: "Forest of Wandering (Winter Evergreen Pines)",
        baseLv: 58,
        bossName: "Elder Frost Wendigo",
        bossProv: "[C Era — Nicholas Event / Floor Boss O]",
        bossLv: 62,
        bars: 5,
        armor: 6,
        fieldBosses: ["Nicholas the Renegade (Lv 60 Christmas Event Boss [C, Vol 2])"],
        laDrop: "Winterheart Halberd / (Special Event: Divine Stone of Returning Soul [C])",
        phase2: "LAST 2 BARS: Blinding blizzard slows party actions unless cleansed or flanked closely.",
        adds: "Drunk Apes (F35 Forest native) & Snow Wolves",
        ecology: [
            { slug: "drunk_ape", name: "Drunk Ape", lvMin: 54, lvMax: 58, armor: 0, weight: 34, maxPack: 3 },
            { slug: "dire_wolf", name: "Frost Dire Wolf", lvMin: 55, lvMax: 58, armor: 0, weight: 26, maxPack: 3 },
            { slug: "giant_whip_spider", name: "Pine Whip Spider", lvMin: 56, lvMax: 59, armor: 2, weight: 20, maxPack: 2 },
            { slug: "frost_elemental", name: "Snow Sprite Elemental", lvMin: 56, lvMax: 60, armor: 2, weight: 20, maxPack: 3 },
        ],
    },
    50: {
        town: "Algade",
        biome: "Grand Labyrinth & Midway Quarter Fortress",
        baseLv: 68,
        bossName: "Hecatoncheires — Many-Armed Metal Statue",
        bossProv: "[C — Vol 1 / Vol 10 Quarter Boss]",
        bossLv: 75,
        bars: 8,
        armor: 10,
        fieldBosses: ["Midway Siege Colossus"],
        laDrop: "Liberator's Aegis & Hundred-Arm Steel Core [O]",
        phase2: "BARS 4->1: Dozens of articulated bronze-iron arms slam independent trajectories simultaneously.",
        adds: "Animated Bronze Halberdiers",
        ecology: [
            { slug: "stone_golem", name: "Algade Metal Automaton", lvMin: 66, lvMax: 70, armor: 8, weight: 32, maxPack: 2 },
            { slug: "lizardman_champion", name: "Labyrinth Wyrm-Knight", lvMin: 67, lvMax: 71, armor: 6, weight: 26, maxPack: 3 },
            { slug: "minotaur_brute", name: "Obsidian Minotaur", lvMin: 67, lvMax: 71, armor: 5, weight: 24, maxPack: 2 },
            { slug: "shadow_knight", name: "Abyssal Armor Sentinel", lvMin: 68, lvMax: 72, armor: 7, weight: 18, maxPack: 2 },
        ],
    },
    55: {
        town: "Grandam / Western Mountain Slope",
        biome: "Snow-Capped Granite Peaks & Ice Ridges",
        baseLv: 72,
        bossName: "Glacial Titan of Grandam",
        bossProv: "[C Era — X'rphan the White Wyrm / Floor Boss O]",
        bossLv: 77,
        bars: 6,
        armor: 8,
        fieldBosses: ["X'rphan the White Wyrm (West Mountain Crystallite Ingot Dragon [C, Vol 7])"],
        laDrop: "Crystallite Dragonbane & Glacier Plate [C/O]",
        phase2: "LAST 2 BARS: Shattering frost shockwaves and freezing gale slam.",
        adds: "Ice Wyverns & Frost Elementals",
        ecology: [
            { slug: "frost_wyvern", name: "Ridge Frost Wyvern", lvMin: 70, lvMax: 74, armor: 4, weight: 30, maxPack: 2 },
            { slug: "frost_elemental", name: "Mountain Ice Elemental", lvMin: 70, lvMax: 73, armor: 2, weight: 28, maxPack: 3 },
            { slug: "drunk_ape", name: "Yeti Peak-Ape", lvMin: 71, lvMax: 74, armor: 0, weight: 22, maxPack: 2 },
            { slug: "stone_golem", name: "Crystallite Golem", lvMin: 72, lvMax: 75, armor: 7, weight: 20, maxPack: 2 },
        ],
    },
    67: {
        town: "Solstice Keep / High Citadel",
        biome: "High-Tier Battlements & Dark Canyons",
        baseLv: 80,
        bossName: "Citadel Warlord of the 67th Floor",
        bossProv: "[C Milestone — Vol 1 L5171 Fuurinkazan Miracle]",
        bossLv: 83,
        bars: 6,
        armor: 9,
        fieldBosses: ["Canyon Bone-Wyvern"],
        laDrop: "Crimson Vanguard Katana & Citadel Crest [O]",
        phase2: "LAST 2 BARS: Switches stance to dual sweeping poleaxes; relentless heavy strikes.",
        adds: "Citadel Shieldbearers",
        ecology: [
            { slug: "shadow_knight", name: "67th-Tier Black Knight", lvMin: 78, lvMax: 81, armor: 7, weight: 32, maxPack: 2 },
            { slug: "lizardman_champion", name: "Highland Dragonkin", lvMin: 78, lvMax: 81, armor: 6, weight: 28, maxPack: 3 },
            { slug: "giant_whip_spider", name: "Abyssal Fang Spider", lvMin: 79, lvMax: 82, armor: 3, weight: 20, maxPack: 2 },
            { slug: "minotaur_brute", name: "War-Horn Minotaur", lvMin: 79, lvMax: 82, armor: 6, weight: 20, maxPack: 2 },
        ],
    },
    74: {
        town: "Kamdet",
        biome: "Twisting Torchlit Stone Maze & Blue-Crystal Chambers",
        baseLv: 84,
        bossName: "The Gleameyes",
        bossProv: "[C — Main Vol 1]",
        bossLv: 88,
        bars: 4,
        armor: 7,
        fieldBosses: ["Ragout Rabbit (Ultra-Rare S-Rank Delicacy Hunt in F74 Woods [C, Vol 1])"],
        laDrop: "Demon-Horn Relic Greaves & Kamdet Crystal Seal [O]",
        phase2: "LAST 2 BARS: Discards standard blocking—catastrophic wide greatsword sweeps + crushing shoulder rush [C].",
        adds: "Demonic Goat-Hound Imps",
        ecology: [
            { slug: "lizardman_champion", name: "Demon-Labyrinth Lizardman", lvMin: 81, lvMax: 85, armor: 6, weight: 32, maxPack: 3 },
            { slug: "dire_wolf", name: "Kamdet Shadow Wolf", lvMin: 81, lvMax: 84, armor: 0, weight: 25, maxPack: 3 },
            { slug: "shadow_knight", name: "Kamdet Demon Guard", lvMin: 83, lvMax: 86, armor: 7, weight: 25, maxPack: 2 },
            { slug: "ragout_rabbit", name: "Ragout Rabbit (Ultra-Rare)", lvMin: 10, lvMax: 15, armor: 0, weight: 4, maxPack: 1 },
        ],
    },
    75: {
        town: "Collinia",
        biome: "Charnel Bone Labyrinth & Anti-Crystal Sanctum",
        baseLv: 88,
        bossName: "The Skullreaper",
        bossProv: "[C — Main Vol 1]",
        bossLv: 92,
        bars: 4,
        armor: 9,
        fieldBosses: ["Anti-Crystal Centipede Spawn [Chamber Trap]"],
        laDrop: "Reaper Chitin Mantle & (Plot Twist: Heathcliff Duel Revelation [C])",
        phase2: "ANTI-CRYSTAL SEAL ACTIVE: Hangs upside-down from vaulted ceiling and drops onto frontline with twin bone-scythe forelimbs.",
        adds: "None (Pure nightmare ambush)",
        ecology: [
            { slug: "giant_whip_spider", name: "Bone-Labyrinth Centipede", lvMin: 86, lvMax: 90, armor: 5, weight: 34, maxPack: 2 },
            { slug: "shadow_knight", name: "Skull-Plate Warden", lvMin: 87, lvMax: 91, armor: 8, weight: 28, maxPack: 2 },
            { slug: "undead_wraith", name: "Collinia Charnel Wraith", lvMin: 86, lvMax: 90, armor: 3, weight: 22, maxPack: 3 },
            { slug: "stone_golem", name: "Ossuary Colossus", lvMin: 88, lvMax: 92, armor: 8, weight: 16, maxPack: 1 },
        ],
    },
    100: {
        town: "Ruby Palace Approach",
        biome: "Blinding White-Gold Citadel & Final Throne Sanctum",
        baseLv: 98,
        bossName: "Heathcliff — Crimson Paladin (Kayaba Akihiko)",
        bossProv: "[C — Main Vol 1 Final / EXT-CANON: An Incarnate of the Radius (OS)]",
        bossLv: 100,
        bars: 8,
        armor: 10,
        fieldBosses: ["An Incarnate of the Radius (Floor 100 Ruby Palace Alternate Boss [EXT-CANON, OS])"],
        laDrop: "Aincrad Liberation Key — The World Seed / Liberation of 6,000 Survivors [C]",
        phase2: "FINAL SEAL: Cruciform Kite Shield + Liberator Longsword duel OR Incarnate of the Radius radiant waves.",
        adds: "None (Pure 1v1 / Final Raid Climax)",
        ecology: [
            { slug: "seraph_sentinel", name: "Ruby Palace Seraph Guard", lvMin: 96, lvMax: 99, armor: 8, weight: 40, maxPack: 2 },
            { slug: "shadow_knight", name: "Palace Royal Knight", lvMin: 97, lvMax: 100, armor: 9, weight: 35, maxPack: 2 },
            { slug: "dragon_summit", name: "Aincrad Summit Wyrm", lvMin: 98, lvMax: 100, armor: 7, weight: 25, maxPack: 1 },
        ],
    },
};

const BIOME_ARCHETYPES = [
    {
        band: [9, 20],
        prefix: "Emerald",
        bossTitles: ["Verdant Wyvern", "Obsidian Stag-King", "Ironbark Colossus", "Crimson Scarab", "Storm-Crested Chimera", "Canyon Basilisk", "Sunken Hydra"],
        pool: ["lizardman_guard", "crystal_scorpion", "geo_crawler", "dire_wolf"],
    },
    {
        band: [21, 34],
        prefix: "Frontier",
        bossTitles: ["Raging Frost Bear", "Canyon Gorgon", "Misty-Hollow Revenant", "Wild-West Iron-Train Automaton", "Twin-River Kraken", "Thorn-Crown Dryad", "Bronze Gladiator"],
        pool: ["drunk_ape", "minotaur_brute", "lizardman_champion", "thicket_spider"],
    },
    {
        band: [36, 49],
        prefix: "Craft-Belt",
        bossTitles: ["Prismatic Sea Serpent", "Cinder-Quarry Behemoth", "Amber-Wood Mantis", "Pasture Dire-Bull", "Jaile Iron-Warden", "Cliffside Roc", "Crystal-Cave Wyrm", "Duskmere Kelpie", "Harrowstead Dullahan", "Pneuma-Bloom Empress", "Forge-Hammer Golem", "Myujen Shadow-Knight"],
        pool: ["drunk_ape", "pneuma_flower", "stone_golem", "giant_whip_spider"],
    },
    {
        band: [51, 66],
        prefix: "Veteran",
        bossTitles: ["Pit-Abyssal Spider", "Skyhold Griffin", "Larchgate Boreal Bear", "Emberfield Phoenix-Drake", "Molten Titan", "Basalt Drake", "Twin-Heart Leviathan", "Danac Plains War-Boar", "Vane-Gale Harpy Queen", "Glacier Minotaur", "Frosthall Frost-Giant", "Rimefang Wolf-King", "Canyon Echo-Colossus", "Cobble-Shade Gargoyle", "Fogharbor Kraken"],
        pool: ["frost_wyvern", "shadow_knight", "minotaur_brute", "frost_elemental"],
    },
    {
        band: [68, 85],
        prefix: "Upper-Tier",
        bossTitles: ["Sablewood Vampire-Lord", "Sand-Emperor Basilisk", "Selmburg Iron Archon", "Wind-Mesa Thunderbird", "Elven-Isle Leviathan", "Thunderhead Colossus", "Ashreach Magma-Wyrm", "Volcano Obsidian-Salamander", "Crater-King Ignis", "Gladiator Champion", "Aether-Glass Phoenix", "Beast-King Chimera", "Wantia Royal Arch-Knight", "Port-Cove Kraken-Lord", "Shrine Celestial Foo-Lion", "Martial Emperor Jade-Dragon"],
        pool: ["shadow_knight", "dragon_summit", "ore_elemental", "giant_whip_spider"],
    },
    {
        band: [86, 99],
        prefix: "Summit",
        bossTitles: ["Glassfall Mirror-Seraph", "Steam-Oni Overlord", "Starless-Deep Void-Hydra", "Toybox Clockwork Jester-King", "High-Summit Void-Reaper", "Silver-Chateau Arch-Duelist", "Sky-Ruin Dragon-Lich", "Wyrmgate Elder Sovereign", "Mutated Chimera Prime", "Crown-Fortress Warden", "Four-Season Treant Deity", "Sable Court Nightmare-King", "Aurora Light-Archon", "Ruby Gatekeeper Tyrant"],
        pool: ["dragon_summit", "seraph_sentinel", "undead_wraith", "shadow_knight"],
    },
];

const ECO_TEMPLATES = {
    lizardman_guard: { name: "Floor Lizardman Guard", armor: 4 },
    crystal_scorpion: { name: "Crystal Scorpion", armor: 4 },
    geo_crawler: { name: "Geo Crawler", armor: 3 },
    dire_wolf: { name: "Tier Dire Wolf", armor: 0 },
    drunk_ape: { name: "Drunk Ape", armor: 0 },
    minotaur_brute: { name: "Floor Minotaur Brute", armor: 5 },
    lizardman_champion: { name: "Lizardman Champion", armor: 5 },
    thicket_spider: { name: "Venom Thicket Spider", armor: 1 },
    pneuma_flower: { name: "Pneuma Flower Predator", armor: 0 },
    stone_golem: { name: "Labyrinth Stone Golem", armor: 7 },
    giant_whip_spider: { name: "Giant Whip Spider", armor: 3 },
    frost_wyvern: { name: "Glacial Wyvern", armor: 4 },
    shadow_knight: { name: "Dark Abyssal Knight", armor: 7 },
    frost_elemental: { name: "Frost Elemental", armor: 2 },
    dragon_summit: { name: "Summit Wyrm", armor: 7 },
    ore_elemental: { name: "Ore Elemental", armor: 6 },
    seraph_sentinel: { name: "Palace Seraph Sentinel", armor: 8 },
    undead_wraith: { name: "Labyrinth Wraith", armor: 3 },
};

const KNOWN_FLOOR_TOWNS = {
    11: "Taft", 12: "Seris", 19: "Rosalia Highlands", 20: "Sunlit Savanna Outpost",
    22: "Coral Forest Cabin Zone", 24: "Panareze", 28: "Wolves’ Crag", 31: "Kanon",
    38: "Jaile / Quarry Basin", 46: "Pneuma Conservatory", 47: "Floria (Hill of Memories)",
    48: "Lindarth (Lisbeth’s Forge)", 49: "Myujen", 56: "Pani", 57: "Marten", 59: "Danac",
    61: "Selmburg", 65: "Coble", 66: "Fogharbor", 68: "Sablewood", 70: "Elven-Isle Bastion",
    72: "Volcano Caldera Ring", 73: "Crater Citadel", 76: "Wisteria Sanctuary",
    80: "Aether-Glass Promenade", 83: "Wantia Capital", 90: "High-Summit Spire",
    91: "Silver Chateau", 95: "Crown Fortress", 99: "Ruby Antechamber",
};

const FLOOR_CACHE = new Map();

export function getFloorSummary(floorNum) {
    const n = Math.max(1, Math.min(100, Math.trunc(Number(floorNum) || 1)));
    if (FLOOR_CACHE.has(n)) return FLOOR_CACHE.get(n);

    const canon = CANON_FLOOR_MAP[n];
    if (canon) {
        const full = { floor: n, ...canon };
        FLOOR_CACHE.set(n, full);
        return full;
    }

    const baseLv = Math.min(97, Math.round(n * 0.92 + 5));
    const bossLv = Math.min(99, baseLv + 4);
    const bars = n >= 75 ? 6 : n >= 40 ? 5 : 4;
    const armor = Math.min(9, Math.floor(n / 12) + 3);
    const arch = BIOME_ARCHETYPES.find(a => n >= a.band[0] && n <= a.band[1]) || BIOME_ARCHETYPES[0];
    const titleIdx = (n - arch.band[0]) % arch.bossTitles.length;
    const bossTitle = arch.bossTitles[titleIdx];
    const town = KNOWN_FLOOR_TOWNS[n] || `Floor ${n} Bastion`;

    const ecology = arch.pool.map((slug, idx) => {
        const tpl = ECO_TEMPLATES[slug] || { name: slug, armor: 2 };
        return {
            slug,
            name: tpl.name,
            lvMin: Math.max(1, baseLv - 2 + (idx % 2)),
            lvMax: Math.min(99, baseLv + 2),
            armor: tpl.armor,
            weight: idx === 0 ? 32 : idx === 1 ? 26 : idx === 2 ? 22 : 20,
            maxPack: tpl.armor >= 6 ? 2 : 3,
        };
    });

    const summary = {
        floor: n,
        town,
        biome: `${arch.prefix} Tier · Floor ${n} Labyrinth`,
        baseLv,
        bossName: `${bossTitle} — Floor ${n} Guardian`,
        bossProv: "[O — Cardinal Tier Architecture]",
        bossLv,
        bars,
        armor,
        fieldBosses: [`Floor ${n} Labyrinth Elite Guard`],
        laDrop: `${bossTitle} Trophy Relic & Floor ${n} Key [O]`,
        phase2: "LAST 2 BARS: Enters overdrive stance—telegraphs sweeping cleave and accelerates strike cadence.",
        adds: `Floor ${n} Sentry Constructs`,
        ecology,
    };
    FLOOR_CACHE.set(n, summary);
    return summary;
}

export function isFloorUnlocked(floor, unlockedFloors = [1]) {
    const n = Math.trunc(Number(floor) || 1);
    if (n <= 1) return true;
    return Array.isArray(unlockedFloors) && unlockedFloors.includes(n);
}

export function canTravelToFloor(floor, unlockedFloors = [1]) {
    const target = Math.trunc(Number(floor));
    if (!Number.isFinite(target) || target < 1 || target > 100) {
        return { ok: false, reason: "Floor must be between 1 and 100." };
    }
    if (!isFloorUnlocked(target, unlockedFloors)) {
        const prev = target - 1;
        const prevFloor = getFloorSummary(prev);
        return {
            ok: false,
            reason: `Floor ${target} teleport gate is SEALED. Defeat Floor ${prev} Boss (${prevFloor.bossName}) first.`,
        };
    }
    return { ok: true };
}

export function unlockNextFloorOnBossClear(bossFloor, unlockedFloors = [1], bossesCleared = []) {
    const fl = Math.max(1, Math.min(100, Math.trunc(Number(bossFloor) || 1)));
    const unlocked = new Set(Array.isArray(unlockedFloors) && unlockedFloors.length > 0 ? unlockedFloors : [1]);
    const cleared = new Set(Array.isArray(bossesCleared) ? bossesCleared : []);
    unlocked.add(1);
    unlocked.add(fl);
    cleared.add(fl);
    const newlyUnlockedFloor = fl < 100 && !unlocked.has(fl + 1) ? fl + 1 : null;
    if (newlyUnlockedFloor) unlocked.add(newlyUnlockedFloor);
    return {
        unlockedFloors: Array.from(unlocked).sort((a, b) => a - b),
        floorBossesCleared: Array.from(cleared).sort((a, b) => a - b),
        newlyUnlockedFloor,
    };
}

export function normalizeExplicitArmor(rawArmor) {
    const parsed = Math.trunc(Number(rawArmor));
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return parsed;
}

function pickWeightedSpecies(ecology, rng) {
    const totalWeight = ecology.reduce((sum, s) => sum + Math.max(1, s.weight), 0);
    let target = rng() * totalWeight;
    for (const species of ecology) {
        target -= Math.max(1, species.weight);
        if (target <= 0) return species;
    }
    return ecology[0];
}

export function spawnFloorEncounterPack(floorNum, seed, countOverride = null) {
    const floor = getFloorSummary(floorNum);
    const rng = mulberry32(seed);
    const primary = pickWeightedSpecies(floor.ecology, rng);
    const maxPack = Math.max(1, primary.maxPack);
    const packCount = countOverride
        ? Math.max(1, Math.min(4, Math.trunc(countOverride)))
        : Math.max(1, Math.min(maxPack, 1 + Math.floor(rng() * maxPack)));

    const foes = [];
    for (let i = 0; i < packCount; i += 1) {
        const species = i === 0 || rng() < 0.7 ? primary : pickWeightedSpecies(floor.ecology, rng);
        const span = Math.max(0, species.lvMax - species.lvMin);
        const level = species.lvMin + Math.floor(rng() * (span + 1));
        const armor = normalizeExplicitArmor(species.armor);
        const maxHp = Math.round(45 + level * 16 + armor * 5);
        const dmg = Math.max(6, Math.round(7 + level * 2.1));
        const xpReward = Math.max(25, Math.round(level * 26 + armor * 4));
        const suffix = packCount > 1 ? ` ${String.fromCharCode(65 + i)}` : "";
        const spawnId = `fl${floor.floor}-s${seed >>> 0}-${i + 1}-${species.slug}`;

        foes.push({
            id: spawnId,
            spawnId,
            seed: seed >>> 0,
            speciesSlug: species.slug,
            name: `${species.name}${suffix}`,
            level,
            hp: maxHp,
            maxHp,
            armor,
            dmg,
            xpReward,
            count: 1,
            shared: false,
            isBoss: false,
            telegraph: {
                name: armor === 0 ? "Ferocious lunge" : "Armored strike",
                pow: dmg,
            },
        });
    }
    return foes;
}

export function spawnFloorBoss(floorNum, seed) {
    const floor = getFloorSummary(floorNum);
    const maxHp = Math.round(140 + floor.bossLv * 38 + floor.bars * 45);
    const dmg = Math.max(18, Math.round(14 + floor.bossLv * 2.4));
    const xpReward = Math.max(240, Math.round(floor.bossLv * 65 + floor.bars * 40));
    const spawnId = `fl${floor.floor}-boss-s${seed >>> 0}`;

    return {
        id: spawnId,
        spawnId,
        seed: seed >>> 0,
        speciesSlug: `boss_f${floor.floor}`,
        name: floor.bossName,
        floor: floor.floor,
        level: floor.bossLv,
        hp: maxHp,
        maxHp,
        armor: normalizeExplicitArmor(floor.armor),
        dmg,
        xpReward,
        count: 1,
        shared: false,
        isBoss: true,
        bars: floor.bars,
        currentBar: floor.bars,
        phase: 1,
        laDrop: floor.laDrop,
        drops: floor.laDrop ? [{ name: floor.laDrop, qty: 1 }] : [],
        kit: [
            { name: "Boss Signature Barrage", pow: Math.round(dmg * 1.15) },
            { name: "Overdrive Cleave", pow: Math.round(dmg * 1.35) },
        ],
    };
}

export const DEFAULT_ALLY_PRESETS = Object.freeze([
    { id: "kirito", name: "Kirito", weapon: "Anneal Blade", role: "fighter", aiRole: "striker", baseLv: 5, baseHp: 120, baseMp: 18, weaponTier: 2, armorTier: 2 },
    { id: "asuna", name: "Asuna", weapon: "Wind Fleuret", role: "fighter", aiRole: "striker", baseLv: 5, baseHp: 110, baseMp: 20, weaponTier: 2, armorTier: 2 },
    { id: "klein", name: "Klein", weapon: "Curved Katana", role: "fighter", aiRole: "striker", baseLv: 5, baseHp: 120, baseMp: 16, weaponTier: 2, armorTier: 2 },
    { id: "agil", name: "Agil", weapon: "Two-Handed Battle Axe", role: "tank", aiRole: "tank", baseLv: 6, baseHp: 160, baseMp: 14, weaponTier: 2, armorTier: 4 },
    { id: "argo", name: "Argo", weapon: "Steel Claws / Throwing Daggers", role: "scout", aiRole: "scout", baseLv: 6, baseHp: 105, baseMp: 22, weaponTier: 2, armorTier: 1 },
    { id: "kizmel", name: "Kizmel", weapon: "Curved Scimitar & Kite Shield", role: "knight", aiRole: "tank", baseLv: 15, baseHp: 165, baseMp: 24, weaponTier: 3, armorTier: 4 },
    { id: "silica", name: "Silica", weapon: "Steel Dagger", role: "scout", aiRole: "healer", baseLv: 4, baseHp: 95, baseMp: 22, weaponTier: 1, armorTier: 1 },
    { id: "lisbeth", name: "Lisbeth", weapon: "Forged War-Mace", role: "fighter", aiRole: "striker", baseLv: 5, baseHp: 115, baseMp: 16, weaponTier: 2, armorTier: 3 },
    { id: "leafa", name: "Leafa", weapon: "Sylph Longblade", role: "mage", aiRole: "healer", baseLv: 6, baseHp: 105, baseMp: 34, weaponTier: 2, armorTier: 1 },
    { id: "sinon", name: "Sinon", weapon: "PGM Ultima Ratio Hecate II", role: "sniper", aiRole: "sniper", baseLv: 8, baseHp: 100, baseMp: 28, weaponTier: 4, armorTier: 1 },
    { id: "yuuki", name: "Yuuki", weapon: "Obsidian Sword", role: "sword saint", aiRole: "striker", baseLv: 9, baseHp: 115, baseMp: 26, weaponTier: 3, armorTier: 2 },
    { id: "alice", name: "Alice", weapon: "Fragrant Olive Sword", role: "knight", aiRole: "tank", baseLv: 10, baseHp: 145, baseMp: 34, weaponTier: 4, armorTier: 4 },
    { id: "eugeo", name: "Eugeo", weapon: "Blue Rose Sword", role: "knight", aiRole: "striker", baseLv: 8, baseHp: 125, baseMp: 32, weaponTier: 4, armorTier: 3 },
    { id: "yui", name: "Yui", weapon: "System Support", role: "adviser", aiRole: "adviser", baseLv: 1, baseHp: 40, baseMp: 30, weaponTier: 0, armorTier: 0 },
]);

export function findAllyPreset(nameOrId) {
    const needle = String(nameOrId || "").trim().toLowerCase();
    if (!needle) return null;
    return DEFAULT_ALLY_PRESETS.find(p => p.id === needle || p.name.toLowerCase() === needle) || null;
}
