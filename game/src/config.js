// Lanterndeep configuration: level table, colour themes, and tuning constants.
// Every number the game balances on lives here so the other modules stay readable.

export const TILE = 46;                 // world pixels per maze cell
export const PLAYER_SPEED = 5.6;        // cells per second while walking
export const WISP_SPEED = 3.1;          // cells per second for a shadow wisp
export const SIGHT_RADIUS = 5.2;        // lantern light radius, in cells
export const OIL_START = 100;           // lantern oil at the start of a level
export const OIL_DRAIN = 1.55;          // oil burned per second
export const OIL_PER_STAR = 7;          // oil a gathered star feeds back
export const WISP_TOUCH_OIL = 14;       // oil a wisp snuffs out on touch
export const SCORE_STAR = 150;
export const SCORE_KEY = 100;
export const SCORE_GATE = 250;
export const SCORE_LEVEL = 1000;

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
  moss:   { sky: '#0a120c', floorA: '#1d2b1e', floorB: '#18251a', wallTop: '#4a6b45', wallFace: '#2e4630', wallEdge: '#6f9a63', accent: '#ffd97a', glow: '#ffca6a', fog: '#05080a' },
  ember:  { sky: '#140a08', floorA: '#2b1a14', floorB: '#241510', wallTop: '#7a4630', wallFace: '#4c2a1c', wallEdge: '#c47a4a', accent: '#ffb347', glow: '#ff9a4a', fog: '#0a0505' },
  frost:  { sky: '#081018', floorA: '#16242f', floorB: '#121e28', wallTop: '#4d7186', wallFace: '#2c4657', wallEdge: '#8fc3dd', accent: '#bfe9ff', glow: '#ffd97a', fog: '#04080d' },
  violet: { sky: '#100a1c', floorA: '#2c1f4a', floorB: '#251a3f', wallTop: '#6d54ab', wallFace: '#38265c', wallEdge: '#9a7fd4', accent: '#e6c8ff', glow: '#ffc46a', fog: '#07040f' },
  abyss:  { sky: '#06121a', floorA: '#122a33', floorB: '#0e222a', wallTop: '#2f6472', wallFace: '#1b4049', wallEdge: '#5fb3c4', accent: '#9ff0e0', glow: '#ffd97a', fog: '#03090d' },
  ash:    { sky: '#12100e', floorA: '#292520', floorB: '#211e1a', wallTop: '#6b6154', wallFace: '#423b32', wallEdge: '#a89a83', accent: '#ffd97a', glow: '#ffb86a', fog: '#090807' },
  gilded: { sky: '#141007', floorA: '#2e2410', floorB: '#261d0d', wallTop: '#8a6d2f', wallFace: '#57431c', wallEdge: '#e3c169', accent: '#ffe9a3', glow: '#ffcf6a', fog: '#0b0803' },
  heart:  { sky: '#160812', floorA: '#2c1424', floorB: '#24101d', wallTop: '#7a3560', wallFace: '#4c1f3c', wallEdge: '#d478ab', accent: '#ffd1e8', glow: '#ffd97a', fog: '#0d040a' },
};

export const DIRECTIONS = [
  { x: 0, y: -1, name: 'north' },
  { x: 1, y: 0, name: 'east' },
  { x: 0, y: 1, name: 'south' },
  { x: -1, y: 0, name: 'west' },
];
