// LevelData.js
// Turns a level (a Tiled map, or a text map from levels.js) into one simple description
// that GameScene can build from. Everything is measured in tiles here.
//
// {
//   name, par, width, height,
//   solid:  [[true, false, ...], ...]  one row per tile row
//   doors:  [{ col, row }, ...]
//   player, ball, hole: { col, row }
//   switches: [{ col, row }, ...]
//   tiledKey: the loaded Tiled map's key, or null for text levels
// }

function levelKey(index) {
  return `level-${index}`;
}

function readLevel(scene, index) {
  const entry = LEVELS[index];
  if (entry.file) {
    const level = readTiledLevel(scene, levelKey(index));
    if (level) return level;
    console.warn(`Couldn't load ${entry.file}, using the text map instead.`);
  }
  return readTextLevel(entry);
}

function readTextLevel(entry) {
  const map = entry.map;
  const level = {
    name: entry.name, par: entry.par, width: map[0].length, height: map.length,
    solid: [], doors: [], switches: [], tiledKey: null,
  };
  map.forEach((line, row) => {
    level.solid.push([...line].map((ch) => ch === '#'));
    [...line].forEach((ch, col) => {
      if (ch === 'P') level.player = { col, row };
      if (ch === 'B') level.ball = { col, row };
      if (ch === 'H') level.hole = { col, row };
      if (ch === 'S') level.switches.push({ col, row });
      if (ch === 'D') level.doors.push({ col, row });
    });
  });
  return level;
}

function readTiledLevel(scene, key) {
  const cached = scene.cache.tilemap.get(key);
  if (!cached || !cached.data) return null;
  const map = cached.data;
  const layer = (name) => map.layers.find((l) => l.name === name);
  const ground = layer('Ground');
  if (!ground || !ground.data) {
    console.warn(`${key}: needs a tile layer called "Ground" (and the map must not be "infinite")`);
    return null;
  }

  const props = {};
  for (const p of map.properties || []) props[p.name] = p.value;

  const level = {
    name: props.name || 'Untitled', par: props.par || 3, width: map.width, height: map.height,
    solid: [], doors: [], switches: [], tiledKey: key,
  };

  for (let row = 0; row < map.height; row++) {
    level.solid.push([]);
    for (let col = 0; col < map.width; col++) level.solid[row].push(ground.data[row * map.width + col] > 0);
  }

  const doors = layer('Doors');
  if (doors && doors.data) {
    doors.data.forEach((gid, i) => { if (gid > 0) level.doors.push({ col: i % map.width, row: Math.floor(i / map.width) }); });
  }

  // Objects snap to the tile they sit in.
  const objects = (layer('Objects') && layer('Objects').objects) || [];
  for (const obj of objects) {
    const cell = { col: Math.floor(obj.x / map.tilewidth), row: Math.floor(obj.y / map.tileheight) };
    const name = (obj.name || '').toLowerCase();
    if (name === 'player') level.player = cell;
    if (name === 'ball') level.ball = cell;
    if (name === 'hole') level.hole = cell;
    if (name === 'switch') level.switches.push(cell);
  }

  for (const needed of ['player', 'ball', 'hole']) {
    if (!level[needed]) {
      console.warn(`${key}: the Objects layer needs a point called "${needed}"`);
      return null;
    }
  }
  return level;
}
