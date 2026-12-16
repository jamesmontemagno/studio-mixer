// Wall pieces pivot about their center; the others stand on their base.
const wall = (name, width, height, depth, across, y) =>
  ({ name, width, height, depth, kind: 'wall', across, y });
const floor = (name, width, height, depth, across, along, rot) =>
  ({ name, width, height, depth, kind: 'floor', across, along, rot });
const shelf = (name, width, height, depth, preferred) =>
  ({ name, width, height, depth, kind: 'shelf', preferred });

export const ideas = {
  pegArcade: floor('Retro peg arcade', 65, 161, 57, .87, .39, -28),
  citrus: floor('Tangerine lamp', 46, 138, 46, .68, .21, 0),
  pothos: shelf('Trailing pothos', 29, 29, 22, 'case4L'),
  clock: wall('Studio clock', 46, 46, 7, .8, 235),
  petBed: floor('Pet bed', 78, 22, 59, .16, .78, 16),
  vinyl: wall('Vinyl display', 104, 46, 7, .52, 252),
  paper: floor('Rice-paper lamp', 43, 113, 43, .08, .22, 0),
  games: shelf('Game collection', 29, 23, 23, 'case3R'),
  pictureLedge: wall('Oak picture ledge', 116, 46, 32, .16, 249),
  seaGlass: shelf('Sea-glass vase', 17, 31, 17, 'consoleLeft'),
  creator: wall('Creator plaque', 41, 53, 5, .27, 162),
  crate: floor('Record crate', 45, 40, 41, .37, .19, 15),
  tinyMic: shelf('Mini microphone', 17, 29, 15, 'console'),
  sunset: wall('Sunset study', 58, 74, 5, .78, 143),
  succulent: shelf('Succulent', 24, 21, 24, 'sideTable'),
  oakStrip: wall('Slatted oak strip', 37, 196, 6, .95, 125),
  opal: shelf('Opal globe lamp', 22, 29, 22, 'consoleRight'),
  plinth: floor('Birch plinth', 44, 72, 44, .81, .21, -8),
  stack: shelf('Stacked books', 28, 17, 21, 'case2L'),
  amber: wall('Amber light bar', 102, 9, 7, .51, 226),
  pipePot: shelf('Pipe planter', 28, 28, 16, 'case4R'),
  rail: wall('Display rail', 120, 20, 32, .49, 246),
  bookends: shelf('Terrazzo bookends', 31, 23, 16, 'case3L'),
  awards: shelf('Glass awards', 29, 30, 14, 'case5L'),
  bouquet: shelf('Collectibles & flowers', 31, 28, 15, 'consoleFarLeft'),
  plush: shelf('Gold figure & plush', 31, 24, 17, 'case2R'),
  lantern: shelf('Framed landscape & lantern', 32, 24, 13, 'consoleFarRight'),
  favorites: shelf('Favorite books', 28, 29, 18, 'case5R'),
  panelA: wall('Gray acoustic panel 1', 42, 104, 8, .74, 153),
  panelB: wall('Gray acoustic panel 2', 42, 104, 8, .83, 153),
  panelC: wall('Gray acoustic panel 3', 42, 104, 8, .92, 153)
};

// Clear bays in the furniture's local coordinates. A slot travels with its host.
function bay(host, label, x, y, z, width, depth, height = 40) {
  return { host, label, x, y, z, width, depth, height };
}

export const slots = {
  console: bay('lowboard', 'Console · center', 0, 64.7, 1, 34, 39),
  consoleLeft: bay('lowboard', 'Console · left', -35, 64.7, 1, 34, 39),
  consoleRight: bay('lowboard', 'Console · right', 35, 64.7, 1, 34, 39),
  consoleFarLeft: bay('lowboard', 'Console · far left', -70, 64.7, 1, 34, 39),
  consoleFarRight: bay('lowboard', 'Console · far right', 70, 64.7, 1, 34, 39),
  sideTable: bay('sidecar', 'Side table', 0, 52, 0, 32, 32),
  pedestal: bay('plinth', 'Birch plinth', 0, 72, 0, 42, 42),
  ledge: bay('pictureLedge', 'Picture ledge', 32, -18, 0, 40, 28),
  railLeft: bay('rail', 'Display rail · left', -38, 3, 0, 36, 28),
  railMid: bay('rail', 'Display rail · center', 0, 3, 0, 36, 28),
  railRight: bay('rail', 'Display rail · right', 38, 3, 0, 36, 28)
};
for (let row = 5; row >= 1; row--) {
  const y = 6.75 + (row - 1) * 40.5;
  slots[`case${row}L`] = bay('stacker', `Bookcase ${row} · left`, -19, y, 2, 36, 33, 36);
  slots[`case${row}R`] = bay('stacker', `Bookcase ${row} · right`, 19, y, 2, 36, 33, 36);
}
for (const [side, x] of [['left', -13], ['right', 13]]) {
  slots[`upper-${side}`] = bay('lowboard', `Console · upper ${side} cubby`, x, 39.7, 7, 25, 25, 21);
  slots[`lower-${side}`] = bay('lowboard', `Console · lower ${side} cubby`, x, 15.7, 7, 25, 25, 20);
}

export function freeSlots(project, except) {
  const used = new Set(Object.entries(project.items).filter(([id]) => id !== except).map(([, p]) => p.slot));
  return Object.keys(slots).filter(key => project.items[slots[key].host]?.on && !used.has(key));
}
