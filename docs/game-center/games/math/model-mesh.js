// Each section describes a beveled cross-section along the X axis.
export function loft(sections, color, orient = point => point) {
  const rings = sections.map(([x, y, height, width]) => [
    [-1, -.65], [-1, .65], [-.65, 1], [.65, 1],
    [1, .65], [1, -.65], [.65, -1], [-.65, -1],
  ].map(([dy, dz]) => orient({ x, y: y + dy * height, z: dz * width })));

  const faces = [rings[0]];
  for (let section = 1; section < rings.length; section++) {
    const before = rings[section - 1];
    const after = rings[section];
    for (let edge = 0; edge < before.length; edge++) {
      const next = (edge + 1) % before.length;
      faces.push([before[edge], after[edge], after[next], before[next]]);
    }
  }
  faces.push([...rings.at(-1)].reverse());
  return faces.map(vertices => ({ vertices, color }));
}

export function box(x, y, z, length, height, width, color) {
  return loft([
    [x - length / 2, y, height / 2, width / 2],
    [x + length / 2, y, height / 2, width / 2],
  ], color, point => ({ ...point, z: point.z + z }));
}

export function upright(sections, color, side = 0) {
  return loft(sections, color, ({ x, y, z }) => ({ x: y, y: x, z: side - z }));
}

export function disc(x, y, z, radius, thickness, color) {
  return loft([
    [-thickness / 2, 0, radius, radius],
    [thickness / 2, 0, radius, radius],
  ], color, point => ({ x: x + point.z, y: y + point.y, z: z - point.x }));
}

export function beam(x1, y1, x2, y2, z, start, end, color) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return loft([[0, 0, start, start], [Math.hypot(x2 - x1, y2 - y1), 0, end, end]], color,
    point => ({ x: x1 + point.x * cosine - point.y * sine, y: y1 + point.x * sine + point.y * cosine, z: z + point.z }));
}
