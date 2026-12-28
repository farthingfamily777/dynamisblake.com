// Casa O'Faydin — Seeded Dice-Rolled Backstories ("Little AI Box") & Global Mood/Save System
import { clamp, hashString, mulberry32, pick, safeInt, safeText, storageGet, storageSet } from "./utils.js";

const BIRTHPLACES = [
  "Red Clay Crossing", "High Oak Ridge", "Salt Creek Landing", "Old Mill Hollow",
  "Cedar Bend", "Copper Bell Valley", "Limestone Ford", "Sunlit Meadow",
  "Piney Creek", "Stonebridge Hamlet", "Amber Field", "Clearwater Springs",
];

const FAMILIES = [
  "raised by a kind blacksmith uncle who sang while hammering iron",
  "the fourth of seven loud, cheerful siblings",
  "brought up by a grandmother famous for her honey sourdough",
  "born to wandering mapmakers who drew every creek and hill",
  "raised beside a quiet orchard with two loyal farm dogs",
  "the youngest child of a stone mason who built three town wells",
  "brought up by a retired riverboat pilot with endless tall tales",
  "raised in a family of weavers who dyed wool with wild berries",
];

const TRADES = [
  "Stone Mason", "Herbalist", "Lantern Maker", "Village Baker", "Mapmaker",
  "Carpenter", "Wool Weaver", "Shepherd", "Chronicler", "Clockmaker",
  "Innkeeper", "Basket Weaver", "Blacksmith", "Pilgrim Guide",
];

const PAST_EVENTS = [
  "survived the Great Autumn Flood by rafting neighbors across the creek",
  "found a carved brass compass buried beneath an old oak stump",
  "helped rebuild the Pilgrim's Shrine after a fierce summer windstorm",
  "won the harvest footrace by taking the muddy shortcut through the reeds",
  "traded a pocketful of painted pebbles for a real cartographer's atlas",
  "guided a lost caravan safely through the foggy pines before nightfall",
  "repaired the town well pulley in a single afternoon with scrap timber",
  "spotted a falling star land beyond the east ridge and hiked out to see it",
];

const HOPES = [
  "hope to build a bright schoolhouse where every kid can read and draw",
  "dream of mapping every hidden trail across Later Earth",
  "want to open a cozy porch bakery with warm bread for weary travelers",
  "hope to plant a hundred shade oaks along the cobblestone road",
  "wish to collect a hundred true stories into a leather-bound book",
  "dream of crafting the finest lantern in the valley",
  "hope to see peace and laughter fill the town square every evening",
];

const FEARS = [
  "worry the slimes and beetles in the wilds might wander into the gardens",
  "am careful around deep water ever since dropping a favorite hat in the pond",
  "fear forgetting the old folk songs if nobody writes them down",
  "keep a lantern lit because the pines get awfully quiet after dusk",
  "worry the roof tiles might rattle loose during the next spring storm",
];

const SECRETS = [
  "I keep a small pouch of lucky river stones hidden under the plaza bench. You can tell a true friend by how they treat strangers.",
  "Years ago I tucked a thank-you note inside the brickwork of the Pilgrim's Shrine. Every time I pass it, I smile.",
  "I secretly practice sword footwork behind the tavern barrels so I can help guard the town if trouble ever comes.",
  "I know a quiet spot by the eastern pines where wildflowers bloom even in late autumn.",
  "My grandmother taught me that the bravest pilgrims are the ones who stop to listen before they speak.",
  "I carved my initials on the underside of the wooden bridge plank when I was nine years old.",
];

const RUMORS = [
  "Folks say the Pilgrim's Shrine on the northwest terrace restores a traveler's strength if you stop by.",
  "A pack of bouncy emerald slimes and goblin scouts has been spotted in the eastern wilds.",
  "The tavern keeper brews spiced apple cider that smells wonderful all the way across the square.",
  "Word is that any pilgrim who earns enough experience can learn the Spellsword skill and wield blade and magic together.",
  "Travelers who use the Construction Kit have been sketching brand-new plazas and villages of their own.",
  "They say the cobblestone road was laid stone by stone by three generations of local masons.",
];

const REAL_STORIES = [
  {
    title: "The Tortoise and the Hare (Aesop)",
    text: "Aesop told of a steady tortoise who beat a boasting hare simply by keeping at it, step after step. Brick by brick wins the road.",
  },
  {
    title: "The Ant and the Grasshopper (Aesop)",
    text: "In Aesop's fable, the ant worked cheerfully all summer storing grain so winter would be warm and safe. Good preparation brings peace.",
  },
  {
    title: "Cincinnatus at the Plow (Plutarch)",
    text: "Plutarch wrote of Cincinnatus, a farmer called to lead Rome through danger, who saved his people and then walked right back to his plow.",
  },
  {
    title: "Alexander and Bucephalus (Plutarch)",
    text: "Plutarch tells how young Alexander noticed the wild horse Bucephalus was only afraid of its own shadow, turned it toward the sun, and won its trust.",
  },
  {
    title: "Penelope's Loom (Homer's Odyssey)",
    text: "In Homer's Odyssey, wise Penelope wove by day and unwove by night to protect her home until Odysseus finally returned across the sea.",
  },
  {
    title: "David and Goliath (1 Samuel 17)",
    text: "A young shepherd with five smooth stones from the brook faced a towering giant with courage and faith—and stood his ground for his people.",
  },
  {
    title: "The Good Samaritan (Luke 10)",
    text: "When a traveler lay hurt beside the road, it was an unexpected stranger who stopped, bandaged his wounds, and paid for his care at the inn.",
  },
  {
    title: "Gonzales 1835 (Texas Frontier History)",
    text: "On the Texas frontier at Gonzales, the townsfolk stood firm beside their little brass cannon and stitched a bold banner: 'Come and Take It.'",
  },
  {
    title: "San Jacinto 1836 (Texas Frontier History)",
    text: "Sam Houston led his outnumbered Texian volunteers across the grassy prairie at San Jacinto, turning the whole tide of Texas history in eighteen minutes.",
  },
  {
    title: "The Longhorn Trail Drives (Texas Frontier History)",
    text: "After the hard years, Texas drovers guided vast herds of tough longhorns up the Chisholm Trail, singing quiet songs at night to keep the cattle calm.",
  },
];

const FAVOR_TYPES = [
  {
    kind: "clear_pests",
    label: "Clear Wild Pests",
    ask: "Could you head into the outlying wilds and clear out 1 pesky foe (a slime, goblin, beetle, or skeleton)? Come back once you've done it!",
    doneText: "You cleared them out! The whole neighborhood can breathe easier. Here is your reward, friend.",
    coins: 25,
    xp: 35,
  },
  {
    kind: "heirloom",
    label: "Find Lost Heirloom",
    ask: "I misplaced my grandfather's brass compass somewhere near the town well or shrine. Have you spotted a shiny keepsake on your wanderings?",
    doneText: "You found it! That brass compass means the world to my family. Thank you kindly!",
    coins: 20,
    xp: 30,
  },
  {
    kind: "lost_pet",
    label: "Spot Stray Pup",
    ask: "My little spotted barn pup trotted off toward the pond bridge. If you walk past the water and check that he's safe, let me know!",
    doneText: "Safe and sound by the reeds! You have a kind heart, traveler. Please take these coins for your trouble.",
    coins: 20,
    xp: 30,
  },
  {
    kind: "deliver_parcel",
    label: "Deliver Parcel",
    ask: "I wrapped a warm loaf of bread for our neighbors across the square. Could you carry my greetings to anyone else in town and come tell me how they're faring?",
    doneText: "Marvelous! Good neighbors make a town feel like home. Here is a little thank-you for the errand.",
    coins: 18,
    xp: 28,
  },
];

const DEFAULT_FIRST_NAMES = [
  "Clara", "Bram", "Maren", "Gideon", "Tessa", "Rowan", "Nora", "Silas",
  "Ariadne", "Caleb", "Wren", "Tobias", "Lydia", "Oren", "Phoebe", "Miles",
];

const DEFAULT_LAST_NAMES = [
  "Brook", "Miller", "Hawthorne", "Stone", "Fletcher", "Mercer", "Ashford",
  "Alder", "Shepherd", "Bramwell", "Caldwell", "Reed", "Whitaker", "Vance",
];

export function rollNpcProfile(npc) {
  const seed = safeInt(npc.seed || hashString(npc.id || npc.name || "pilgrim"));
  const rng = mulberry32(seed);
  const rolledName = `${pick(rng, DEFAULT_FIRST_NAMES)} ${pick(rng, DEFAULT_LAST_NAMES)}`;
  const name = safeText(npc.name || rolledName);
  const birthplace = pick(rng, BIRTHPLACES);
  const family = pick(rng, FAMILIES);
  const trade = pick(rng, TRADES);
  const pastEvent = pick(rng, PAST_EVENTS);
  const hope = pick(rng, HOPES);
  const fear = pick(rng, FEARS);
  const secret = pick(rng, SECRETS);
  const rumor = pick(rng, RUMORS);
  const favoriteStory = pick(rng, REAL_STORIES);
  const favor = pick(rng, FAVOR_TYPES);

  // Oblivion-style persuasion preferences: shuffle 4 actions -> [-2, -1, +1, +2]
  const actions = ["admire", "joke", "coerce", "boast"];
  for (let i = actions.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [actions[i], actions[j]] = [actions[j], actions[i]];
  }
  const prefs = {
    [actions[0]]: 2,   // loves
    [actions[1]]: 1,   // likes
    [actions[2]]: -1,  // dislikes
    [actions[3]]: -2,  // strongly dislikes
  };

  // Initial mood between 48 and 64
  const baseMood = safeInt(48 + Math.floor(rng() * 17));

  return {
    id: npc.id || `npc_${seed}`,
    seed,
    name,
    trade,
    birthplace,
    family,
    pastEvent,
    hope,
    fear,
    secret,
    rumor,
    favoriteStory,
    favor,
    prefs,
    baseMood,
    customTopics: Array.isArray(npc.customTopics) ? npc.customTopics : [],
  };
}

// ============================================================
// Global Save & Mood Store (isolated when playing a Kit level!)
// ============================================================

const MAIN_MOODS_KEY = "casa_remake_moods_v1";
const MAIN_PLAYER_KEY = "casa_remake_player_v1";

let mainMoodsCache = null;
let mainPlayerCache = null;
let stateChangeListener = null;
export function onStateChange(fn) { stateChangeListener = fn; }
function mainMoods() {
  if (!mainMoodsCache) mainMoodsCache = storageGet(MAIN_MOODS_KEY, {}) || {};
  return mainMoodsCache;
}
export function getAllMoods() { return { ...mainMoods() }; }
export function replaceMainState(player, moods) {
  mainPlayerCache = { ...defaultPlayer(), ...(player || {}) };
  mainMoodsCache = { ...(moods || {}) };
  storageSet(MAIN_PLAYER_KEY, mainPlayerCache);
  storageSet(MAIN_MOODS_KEY, mainMoodsCache);
}
export function freshPlayerState() { return { ...defaultPlayer(), spellswordUnlocked: true, discovered: [] }; }

let kitMoods = {};
let kitPlayer = null;

function defaultPlayer() {
  return {
    coins: 45,
    xp: 0,
    level: 1,
    foesDefeated: 0,
    spellswordUnlocked: false,
    quests: {}, // npcId -> "active" | "ready" | "done"
    talkedTo: [],
  };
}

export function resetKitPlayState() {
  kitMoods = {};
  kitPlayer = defaultPlayer();
}

export function getNpcMood(npcId, baseMood = 55, isKitPlay = false) {
  const map = isKitPlay ? kitMoods : mainMoods();
  if (typeof map[npcId] === "number") return clamp(safeInt(map[npcId]), 0, 100);
  return clamp(safeInt(baseMood), 0, 100);
}

export function setNpcMood(npcId, mood, isKitPlay = false) {
  const clean = clamp(safeInt(mood), 0, 100);
  if (isKitPlay) kitMoods[npcId] = clean;
  else {
    const map = mainMoods();
    map[npcId] = clean;
    storageSet(MAIN_MOODS_KEY, map);
    stateChangeListener?.();
  }
  return clean;
}

export function getPlayerState(isKitPlay = false) {
  if (isKitPlay) {
    if (!kitPlayer) kitPlayer = defaultPlayer();
    return kitPlayer;
  }
  if (!mainPlayerCache) {
    mainPlayerCache = { ...defaultPlayer(), ...(storageGet(MAIN_PLAYER_KEY, null) || {}) };
  }
  return structuredClone(mainPlayerCache);
}

export function peekPlayerState(isKitPlay = false) {
  if (isKitPlay) return getPlayerState(true);
  if (!mainPlayerCache) getPlayerState(false);
  return mainPlayerCache;
}

export function savePlayerState(state, isKitPlay = false) {
  const clean = {
    ...state,
    coins: Math.max(0, safeInt(state.coins)),
    xp: Math.max(0, safeInt(state.xp)),
    level: Math.max(1, safeInt(1 + Math.floor(Math.max(0, state.xp) / 100))),
    foesDefeated: Math.max(0, safeInt(state.foesDefeated)),
    bounty: Math.max(0, safeInt(state.bounty || 0)),
  };
  if (isKitPlay) kitPlayer = clean;
  else {
    mainPlayerCache = structuredClone(clean);
    storageSet(MAIN_PLAYER_KEY, clean);
    stateChangeListener?.();
  }
  return clean;
}
