'use strict';

// Generates the monochrome vector icon (star + sound waves) used by the app and the driver.
// Transparent background, black shapes (Homey tints icons itself).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const W = 1932; // design width of the source artwork
const SW = 20; // stroke width, round caps
const R = SW / 2;

// [x, yTop, yBottom] of the left-hand bars; the right-hand side is mirrored.
const bars = [
  [282, 928, 1002],
  [325, 890, 1035],
  [368, 842, 1090],
  [411, 918, 1010],
  [457, 830, 1100],
  [501, 763, 1168],
  [545, 705, 1225],
  [588, 788, 1143],
  [631, 845, 1085],
  [676, 868, 1050],
];

const lines = [];
for (const [x, y1, y2] of bars) {
  lines.push(`<line x1="${x}" y1="${y1 + R}" x2="${x}" y2="${y2 - R}"/>`);
  lines.push(`<line x1="${W - x}" y1="${y1 + R}" x2="${W - x}" y2="${y2 - R}"/>`);
}
// Outer dashes (horizontal)
lines.push('<line x1="182" y1="966" x2="237" y2="966"/>');
lines.push(`<line x1="${W - 237}" y1="966" x2="${W - 182}" y2="966"/>`);

const star =
  'M966 520 Q990 800 1390 962 Q990 1124 966 1410 Q942 1124 540 962 Q942 800 966 520 Z ' +
  'M966 778 Q990 930 1155 966 Q990 1002 966 1155 Q942 1002 778 966 Q942 930 966 778 Z';

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="150 150 1632 1632">' +
  `<g stroke="#000" stroke-width="${SW}" stroke-linecap="round" fill="none">${lines.join('')}</g>` +
  `<path fill="#000" fill-rule="evenodd" d="${star}"/>` +
  '</svg>\n';

for (const target of ['assets/icon.svg', 'drivers/chromecast/assets/icon.svg']) {
  fs.writeFileSync(path.join(root, target), svg);
  console.log('wrote', target);
}
