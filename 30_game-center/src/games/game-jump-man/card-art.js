const boot = 'M8 4v10l-3 2v3h15v-4h-6V4Z';
const spring = 'M5 5h14M7 5l10 4-10 4 10 4H7M5 21h14';
const gust = 'M3 8h13a2 2 0 1 0-2-2M3 12h17M5 16h10a2 2 0 1 1-2 2';

// Draw each item named in the book on a compact 24 × 24 grid.
const designs = {
  springBoot: 'M7 3v6l-3 2v2h15v-3h-7V3ZM8 13l7 3-7 3h8M5 21h14',
  lightBoot: 'M8 5v8l-3 2v4h15v-3h-7V5Z M8 8H4L2 5h6m0 6H5L3 8',
  charge: 'M4 7h15v10H4Zm15 3h2v4h-2M12 8l-3 5h4l-1 4',
  feather: 'M4 21c6-6 8-13 16-17-1 9-4 15-12 14m2-5h5m-2-4h5',
  tailwind: gust + 'M17 9l3 3-3 3',
  runup: 'M2 7h6M3 11h4M6 15h3m4-7h8m-7 0 5 3-5 3 5 3h-5m-2 3h9',
  toe: 'M5 4l5 10 7-2 3 3-11 5-5-11M16 7l3-3m0 6h3',
  softSole: boot + 'M5 21q2-2 4 0t4 0t4 0t4 0',
  speedBoot: 'M8 6v7l-2 3v3h15v-4h-7V6ZM2 8h4m-4 4h4m-5 4h3',
  cape: 'M11 4q6-2 9 2l-2 14q-5 1-8-3t-7 0q5-3 8-13Zm3 2 4 1',
  grip: boot + 'M7 19v3m4-3v3m4-3v3m4-3v3',
  wallSpring: 'M5 3v18M5 8h4m-4 8h4m2-7 3 3-3 3 5 2m0-9h5l-2-2m2 2-2 2',
  heel: boot + 'M6 15H3v5h4m1-4 3 2',
  brake: 'M4 5h16l-3 8H7Zm4 0 3 8m5-8-3 8m-1 0v6m-3-3 3 3 3-3M7 21h10',
  highWall: 'M5 3v18m0-13h4m-4 6h4m-4 5h4m3 0q0-10 7-13m-4 0h4v4',
  shield: 'M4 5l8-2 8 2v7c0 4-4 7-8 9-4-2-8-5-8-9ZM8 12l3 3 5-6',
  heart: 'M12 20 4 12C0 6 7 2 12 8c5-6 12-2 8 4Zm0-9v5m-2.5-2.5h5',
  recovery: 'M19 9a8 8 0 1 0-1 8M19 4v5h-5m-2 7V8m-3 3 3-3 3 3',
  net: 'M3 7q9 18 18 0M3 7h18m-16 4h14m-11 4h8M8 7l3 11m5-11-3 11',
  landing: 'M3 18h18M8 12l3 3 5-6M4 7v5m-2-2 2 2 2-2m12 3 2 2 2-2',
  breath: 'M4 20v-3l-1-2 3-4V8a6 6 0 0 1 12-1m-4 4h6m-7 4h9m-7 4h5',
  cool: 'M3 9h18l-2 6h-5l-2-3-2 3H5Zm5 9q4 3 8 0',
  excellent: 'M7 4h10v5a5 5 0 0 1-10 0Zm0 2H3c0 4 2 6 5 6m9-6h4c0 4-2 6-5 6m-4 2v5m-5 1h10',
  combo: 'M14 7l2-2a3 3 0 0 1 4 4l-4 4a3 3 0 0 1-4 0m-2 4-2 2a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0m-3 4 6-6',
  noMiss: 'M12 3l3 3 4 1v5l2 3-4 3-5 3-5-3-4-3 2-3V7l4-1Zm-4 9 3 3 5-6',
  collector: 'M4 4h12v14H4Zm5 4h11v13H9Zm3 7h5m-2.5-2.5v5',
  roll: 'M19 9a8 8 0 1 0-1 9m1-14v5h-5m-2 1a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  wallLanding: 'M4 3v18h16M4 8q8 0 13 8m-5-1 5 1v-5',
  rocketBoot: 'M7 4v8l-3 3h12l4-3-4-3h-3V4ZM7 16l-3 5m7-5-2 4m6-4-1 3',
  heavySpring: spring + 'M8 2h8v3H8Zm0 15h8v4H8Z',
  slipperyBoot: 'M7 4v7l-3 2v3h16v-3h-7V4Zm-5 15h5m2 2h6m2-2h5',
  risk: 'M12 3 2 20h20ZM12 9v5m0 3v.5',
  weight: 'M9 8V6a3 3 0 0 1 6 0v2m-10 0h14l2 13H3Z',
  wetBoot: 'M6 4v9l-3 2v4h15v-3h-6V4Zm13 0c-1 3-3 4-3 6a3 3 0 0 0 6 0c0-2-2-3-3-6Z',
  headwind: gust + 'M6 9l-3 3 3 3',
  hurry: 'M12 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm0 3v4l3 2M10 3h4m4 3 2-2M3 8h3m-5 4h4',
  floorBarrier: 'M3 15h18v5H3Zm3 0v5m6-5v5m6-5v5M12 3v8m-3-3 3 3 3-3M5 6v5m14-5v5',
};

export function cardIcon(design) {
  const icon = document.createElement('canvas');
  icon.width = icon.height = 48;
  const context = icon.getContext('2d');
  if (context) {
    context.scale(2, 2);
    context.strokeStyle = '#f4f6e8';
    context.lineWidth = 1.7;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke(new Path2D(designs[design]));
  }
  return icon;
}
