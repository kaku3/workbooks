import Random from '../../common/random.js';
import { directions, TILE } from './rules.js';

export const LANTERN = 60;
export const TRAP_KIT = 63;
const steps = Object.values(directions);
const floorGuards = {
  4: { count: 1, tile: TILE.ENEMY0 },
  5: { count: 5, tile: TILE.ENEMY0 },
  7: { count: 3, tile: TILE.ENEMY1 },
  8: { count: 2, tile: TILE.ENEMY1 },
  12: { count: 3, tile: TILE.ENEMY2 },
};

function neighbors(map, id) {
  const width = map[0].length;
  const x = id % width;
  const y = Math.floor(id / width);
  return steps
    .map(([dx, dy]) => [x + dx, y + dy])
    .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < width - 1 && ny < map.length - 1)
    .map(([nx, ny]) => ny * width + nx);
}

function route(map, start, goal, allowWalls = false) {
  const tiles = map.flat();
  const previous = new Map([[start, null]]);
  const costs = new Map([[start, 0]]);
  const pending = [start];
  while (pending.length) {
    if (allowWalls) pending.sort((a, b) => costs.get(b) - costs.get(a));
    const id = allowWalls ? pending.pop() : pending.shift();
    if (id === goal) {
      const path = [];
      for (let cell = id; cell !== null; cell = previous.get(cell)) path.push(cell);
      return path.reverse();
    }
    for (const next of neighbors(map, id)) {
      const wall = tiles[next] === TILE.WALL;
      if (wall && !allowWalls) continue;
      const cost = costs.get(id) + 1 + (wall ? tiles.length : 0);
      if (cost >= (costs.get(next) ?? Infinity)) continue;
      previous.set(next, id);
      costs.set(next, cost);
      pending.push(next);
    }
  }
  return null;
}

export function balanceFloor(map, floor, seed) {
  const poisonTiles = new Set();
  if (floor === 0) {
    map[1][2] = LANTERN;
    return poisonTiles;
  }

  const width = map[0].length;
  const tiles = map.flat();
  const start = width + 1;
  const key = tiles.indexOf(TILE.KEY2);
  const door = tiles.indexOf(TILE.DOOR);
  const setTile = (id, tile) => {
    tiles[id] = tile;
    map[Math.floor(id / width)][id % width] = tile;
  };
  const connect = (from, to) => {
    const path = route(map, from, to) ?? route(map, from, to, true);
    for (const id of path) if (tiles[id] === TILE.WALL) setTile(id, TILE.FLOOR);
    return path;
  };
  const toKey = connect(start, key);
  const toDoor = connect(key, door);
  const passage = [...new Set([...toKey, ...toDoor])];
  const pathOrder = new Map(passage.map((id, order) => [id, order]));
  const guards = floorGuards[floor];
  const safeTiles = new Set(passage);
  const random = new Random(seed ^ Math.imul(floor, 0x9e3779b9));
  if (floor >= 5 && floor <= 10) {
    const swords = tiles.flatMap((tile, id) => tile === TILE.SWORD ? [id] : []);
    const keep = Math.ceil(swords.length / 2);
    while (swords.length > keep) {
      const [id] = swords.splice(random.nextInt(0, swords.length - 1), 1);
      setTile(id, TILE.FLOOR);
    }
  }
  const connectedTiles = () => {
    const seen = new Set([start]);
    for (const id of seen) {
      for (const next of neighbors(map, id)) if (tiles[next] !== TILE.WALL) seen.add(next);
    }
    return seen;
  };
  const branchFloors = () => [...connectedTiles()].filter(id => tiles[id] === TILE.FLOOR && !safeTiles.has(id));
  const relocate = (id, tile) => {
    setTile(id, TILE.FLOOR);
    const branches = branchFloors();
    if (branches.length) setTile(branches[random.nextInt(0, branches.length - 1)], tile);
  };

  // Keep one route free of overlapping threats. Denser encounters can still sit on branches.
  if ([4, 8, 12, 18, 20].includes(floor)) {
    let enemies = guards?.count ?? 3;
    let lastDanger = -4;
    passage.forEach((id, position) => {
      const tile = tiles[id];
      if (tile !== TILE.PEAK && tile < TILE.ENEMY0) return;
      const room = position - lastDanger >= 4;
      const keep = room && tile !== TILE.PEAK && enemies > 0;
      if (!keep) relocate(id, tile);
      else {
        enemies--;
        lastDanger = position;
      }
    });
  }

  const protectedTiles = new Set([start, key, door]);
  const isInterior = id => id >= width && id < tiles.length - width && id % width > 0 && id % width < width - 1;
  const alternatePath = () => {
    const options = [];
    for (const path of [toKey, toDoor]) {
      for (let i = 1; i < path.length - 1; i++) {
        const [before, center, after] = path.slice(i - 1, i + 2);
        if (![before, center, after].every(id => safeTiles.has(id))) continue;
        if (protectedTiles.has(center) || tiles[center] === TILE.PEAK || tiles[center] >= TILE.ENEMY0) continue;
        if (neighbors(map, center).filter(id => safeTiles.has(id)).length !== 2) continue;
        const delta = center - before;
        const straight = after - center === delta;
        const offset = Math.abs(delta) === 1 ? width : 1;
        const bypasses = straight ? [-offset, offset].map(side => [before + side, center + side, after + side])
          : [[before + after - center]];
        for (const cells of bypasses) {
          if (!cells.every(id => isInterior(id) && !protectedTiles.has(id) && [TILE.FLOOR, TILE.WALL].includes(tiles[id]))) continue;
          if (!neighbors(map, before).includes(cells[0]) || !neighbors(map, after).includes(cells.at(-1))) continue;
          if (cells.some((id, j) => j > 0 && !neighbors(map, cells[j - 1]).includes(id))) continue;
          options.push({ center, cells, straight });
        }
      }
    }
    options.sort((a, b) => Number(b.straight) - Number(a.straight));
    return options[0];
  };
  const shortcut = (tile, poison = false) => {
    const options = tiles.flatMap((value, id) => {
      if (value !== TILE.WALL) return [];
      const exits = neighbors(map, id).filter(next => safeTiles.has(next) && pathOrder.has(next));
      if (exits.length < 2) return [];
      const orders = exits.map(next => pathOrder.get(next));
      const gap = Math.max(...orders) - Math.min(...orders);
      return gap >= 4 ? [{ id, gap }] : [];
    });
    options.sort((a, b) => b.gap - a.gap);
    let id = options[0]?.id;
    if (id === undefined) {
      const bypass = alternatePath();
      if (!bypass) return;
      id = bypass.center;
      for (const cell of bypass.cells) {
        setTile(cell, TILE.FLOOR);
        safeTiles.add(cell);
        protectedTiles.add(cell);
      }
      if (tiles[id] !== TILE.FLOOR) relocate(id, tiles[id]);
      safeTiles.delete(id);
    }
    setTile(id, tile);
    protectedTiles.add(id);
    if (poison) poisonTiles.add(id);
  };

  if ([4, 12, 18, 20].includes(floor)) shortcut(TILE.PEAK);
  if (floor === 8 || floor === 12) shortcut(floor === 8 ? TILE.ENEMY1 : TILE.ENEMY2, true);
  if (floor === 4) {
    const kitTile = passage.slice(1).find(id => !protectedTiles.has(id) && tiles[id] < TILE.PEAK);
    if (kitTile !== undefined) {
      if (tiles[kitTile] !== TILE.FLOOR) relocate(kitTile, tiles[kitTile]);
      setTile(kitTile, TRAP_KIT);
    }
  }
  if (guards) {
    const guardians = passage.flatMap((id, order) => tiles[id] >= TILE.ENEMY0 ? [order] : []);
    const spacing = 5;
    for (let order = 3; order < passage.length && guardians.length < guards.count; order++) {
      const id = passage[order];
      if (tiles[id] !== TILE.FLOOR || protectedTiles.has(id) || guardians.some(at => Math.abs(at - order) < spacing)) continue;
      setTile(id, guards.tile);
      guardians.push(order);
    }
  }
  if (floor <= 10) {
    const close = new Set([start, ...neighbors(map, start)]);
    const candidates = [...connectedTiles()].filter(id => tiles[id] === TILE.FLOOR && !close.has(id));
    const wide = width * map.length >= 100;
    const place = (pool, tile, count) => {
      for (let i = 0; i < count && pool.length; i++) {
        const [id] = pool.splice(random.nextInt(0, pool.length - 1), 1);
        setTile(id, tile);
      }
    };
    // Keep the route used to teach traps and poison on 4F and 8F clear of new hazards.
    const lesson = floor === 4 || floor === 8;
    const branches = candidates.filter(id => !safeTiles.has(id));
    place(branches, TILE.PEAK, wide ? 2 : 1);
    const enemies = candidates.filter(id => tiles[id] === TILE.FLOOR && (!lesson || !safeTiles.has(id)));
    const enemy = floor >= 7 ? TILE.ENEMY1 : TILE.ENEMY0;
    place(enemies, enemy, wide ? 3 : floor >= 3 ? 2 : 1);
  }
  if (floor >= 15) {
    const guards = tiles.flatMap((tile, id) => !safeTiles.has(id) && [TILE.ENEMY2, TILE.ENEMY3, TILE.ENEMY4].includes(tile) ? [id] : []);
    if (guards.length) poisonTiles.add(guards[random.nextInt(0, guards.length - 1)]);
  }

  const branches = branchFloors();
  if (!branches.length) {
    const connected = connectedTiles();
    const alcoves = tiles.flatMap((tile, id) => {
      if (tile !== TILE.WALL || !isInterior(id)) return [];
      const exits = neighbors(map, id).filter(next => tiles[next] !== TILE.WALL);
      return exits.length === 1 && exits[0] !== start && connected.has(exits[0]) ? [id] : [];
    });
    if (alcoves.length) branches.push(alcoves[random.nextInt(0, alcoves.length - 1)]);
  }
  const leaves = branches.filter(id => neighbors(map, id).filter(next => tiles[next] !== TILE.WALL).length === 1);
  const count = Math.max(1, Math.round(branches.length / 36));
  for (let i = 0; i < count && branches.length; i++) {
    const candidates = leaves.length ? leaves : branches;
    const id = candidates[random.nextInt(0, candidates.length - 1)];
    setTile(id, LANTERN);
    branches.splice(branches.indexOf(id), 1);
    if (leaves.includes(id)) leaves.splice(leaves.indexOf(id), 1);
  }
  return poisonTiles;
}
