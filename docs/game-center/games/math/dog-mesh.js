import { loft, upright } from './model-mesh.js';

const fur = [114, 199, 123];
const darkFur = [75, 153, 97];
const muzzle = [166, 217, 140];
const facialFeatures = [25, 65, 43];

function leg(x, side) {
  return upright([
    [.06, x, .17, .13],
    [.46, x - .035, .12, .103],
    [.72, x + .035, .16, .13],
  ], darkFur, side);
}

function ear(side) {
  return upright([
    [-1.01, .57, .035, .028],
    [-.86, .64, .095, .072],
    [-.61, .69, .16, .119],
  ], darkFur, side);
}

function eye(side) {
  const marks = [
    { x: .94, y: -.575 }, { x: 1.022, y: -.515 },
    { x: .94, y: -.46 }, { x: .875, y: -.515 },
  ];
  const vertices = marks.map(point => ({ ...point, z: side * .316 }));
  if (side < 0) vertices.reverse();
  return { vertices, color: facialFeatures };
}

export const dogParts = [
  loft([[-.99, -.013, .20, .23], [-.68, -.02, .31, .33], [.28, -.025, .34, .36], [.56, -.10, .25, .28]], fur),
  leg(.29, -.24),
  leg(-.66, .235),
  leg(.29, .24),
  leg(-.66, -.235),
  loft([[-1.49, -.69, .055, .06], [-1.42, -.47, .15, .085], [-1.22, -.24, .12, .10], [-.90, -.11, .087, .09]], darkFur),
  loft([[.34, -.25, .24, .235], [.61, -.47, .31, .32], [.97, -.48, .28, .29], [1.14, -.38, .19, .21]], fur),
  loft([[.94, -.33, .16, .24], [1.27, -.29, .139, .176], [1.43, -.29, .092, .13]], muzzle),
  [...ear(-.193), ...ear(.193)],
  [
    ...loft([[1.38, -.31, .079, .114], [1.53, -.315, .064, .089]], facialFeatures),
    eye(-1),
    eye(1),
  ],
];
