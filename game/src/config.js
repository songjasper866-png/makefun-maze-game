// Lanterndeep configuration: level table, colour themes, and tuning constants.
// Every number the game balances on lives here so the other modules stay readable.

export const TILE = 46;                 // world pixels per maze cell
export const PLAYER_SPEED = 5.6;        // cells per second while walking
export const WISP_SPEED = 3.1;          // cells per second for a shadow wisp
export const SIGHT_RADIUS = 5.9;        // lantern light radius, in cells
export const OIL_START = 100;           // lantern oil at the start of a level
export const OIL_DRAIN = 1.05;          // oil burned per second
export const OIL_PER_STAR = 10;          // oil a gathered star feeds back
export const WISP_TOUCH_OIL = 14;       // oil a wisp snuffs out on touch
export const SCORE_STAR = 150;
export const SCORE_KEY = 100;
export const SCORE_GATE = 250;
export const SCORE_LEVEL = 1000;
export const FLARE_COST = 8;            // oil a lantern flare burns
export const FLARE_TIME = 2.6;          // seconds the flare stays lit
export const FLARE_RADIUS = 4.6;        // extra sight radius while flaring
export const FLARE_STUN = 2.4;          // seconds wisps recoil from a flare
export const COMBO_WINDOW = 6;          // seconds to chain the next star

// Eight descents. size is the maze edge in cells (always odd), gates is how many
// locked gates stand between the start and the exit, braid is the share of dead
// ends opened into loops, wisps is how many shadow wisps hunt the lantern.
export const LEVELS = [
  { name: 'The Moss Steps',    size: 15, gates: 1, keys: 1, portals: 0, stars: 6,  wisps: 0, braid: 0.10, theme: 'moss' },
  { name: 'Ember Hollow',      size: 19, gates: 1, keys: 1, portals: 1, stars: 8,  wisps: 0, braid: 0.14, theme: 'ember' },
  { name: 'The Frost Vault',   size: 21, gates: 2, keys: 2, portals: 1, stars: 9,  wisps: 1, braid: 0.16, theme: 'frost' },
  { name: 'Violet Deep',       size: 25, gates: 2, keys: 2, portals: 2, stars: 11, wisps: 1, braid: 0.18, theme: 'violet' },
  { name: 'The Sunken Choir',  size: 27, gates: 2, keys: 3, portals: 2, stars: 12, wisps: 2, braid: 0.20, theme: 'abyss' },
  { name: 'Ashen Galleries',   size: 29, gates: 3, keys: 3, portals: 2, stars: 13, wisps: 2, braid: 0.22, theme: 'ash' },
  { name: 'The Gilded Dark',   size: 31, gates: 3, keys: 3, portals: 3, stars: 15, wisps: 3, braid: 0.24, theme: 'gilded' },
  { name: 'Heart of Lanterndeep', size: 35, gates: 3, keys: 4, portals: 3, stars: 18, wisps: 3, braid: 0.26, theme: 'heart' },
];

// One palette per theme. wallTop/wallFace give the blocks their lit top and shaded
// front; floorA/floorB checker the corridors; glow is the lantern light colour.
export const THEMES = {
  moss:   { sky: '#08130a', floorA: '#22381f', floorB: '#1a2d1a', wallTop: '#5d8a4e', wallFace: '#33502f', wallEdge: '#8fbf74', accent: '#c6ff8a', glow: '#ffca6a', fog: '#05080a' },
  ember:  { sky: '#170906', floorA: '#381d12', floorB: '#2c150d', wallTop: '#9a5632', wallFace: '#5c2f1a', wallEdge: '#e08d4e', accent: '#ffb347', glow: '#ff9a4a', fog: '#0a0505' },
  frost:  { sky: '#06121e', floorA: '#18303f', floorB: '#122634', wallTop: '#5f8fab', wallFace: '#32566b', wallEdge: '#a8dcf5', accent: '#bfe9ff', glow: '#ffd97a', fog: '#04080d' },
  violet: { sky: '#120826', floorA: '#36245e', floorB: '#2b1c4e', wallTop: '#8468c4', wallFace: '#453069', wallEdge: '#b294e8', accent: '#e6c8ff', glow: '#ffc46a', fog: '#07040f' },
  abyss:  { sky: '#04141e', floorA: '#153743', floorB: '#0f2b36', wallTop: '#3a7d8f', wallFace: '#20505e', wallEdge: '#74d4e4', accent: '#9ff0e0', glow: '#ffd97a', fog: '#03090d' },
  ash:    { sky: '#141210', floorA: '#332c24', floorB: '#28221c', wallTop: '#857763', wallFace: '#4f463a', wallEdge: '#c4b294', accent: '#ffd97a', glow: '#ffb86a', fog: '#090807' },
  gilded: { sky: '#181106', floorA: '#3a2d12', floorB: '#2f240e', wallTop: '#a8843a', wallFace: '#68511f', wallEdge: '#f0d07e', accent: '#ffe9a3', glow: '#ffcf6a', fog: '#0b0803' },
  heart:  { sky: '#1a0714', floorA: '#3a1830', floorB: '#2e1226', wallTop: '#96436f', wallFace: '#5c2749', wallEdge: '#e88fc0', accent: '#ffd1e8', glow: '#ffd97a', fog: '#0d040a' },
};

export const DIRECTIONS = [
  { x: 0, y: -1, name: 'north' },
  { x: 1, y: 0, name: 'east' },
  { x: 0, y: 1, name: 'south' },
  { x: -1, y: 0, name: 'west' },
];
