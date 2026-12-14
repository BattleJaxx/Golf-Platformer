// levels.js
// Each level is a grid of characters. Every character is one 32x32 tile.
//
//   #  solid ground / wall
//   .  empty air
//   P  where the player starts
//   B  where the ball starts
//   H  the hole (leave the tile below it solid so the ball has a cup to sit in)
//   S  a switch target. Hit it with the ball to open every door in the level
//   D  a door tile. Solid until a switch is hit
//   /  a 45° slope rising to the right     \\  a 45° slope falling to the right (type it twice in a JS string)
//   a b  a gentle 22.5° slope rising to the right, over two tiles (a is the low half, b the high half)
//   c d  a gentle 22.5° slope falling to the right, over two tiles (c is the high half, d the low half)
//
// Any gap that goes all the way to the bottom is out of bounds.
//
// A level can also point at a Tiled map with `file`. The text map is then only used
// if the Tiled file can't be loaded.

const LEVELS = [
  {
    file: 'levels/level-01.json',
    name: 'Grey Box 1',
    par: 4,
    map: [
    '#.................................................................D............#',
    '#.................................................................D............#',
    '#.................................................................D............#',
    '#.................................................................D............#',
    '#.................................................................D............#',
    '#.............................................................S...D............#',
    '#.................................................................D............#',
    '#.................................................................D............#',
    '#.........................................................###.....D............#',
    '#...............................................#####.....###.....D............#',
    '#.........................................................###.....D............#',
    '#...................#####...../##########.................###.....D............#',
    '#............................/###########.................###.....D............#',
    '#......PB.................../############.................###.ab####cd.........#',
    '###############...#######################.....##########################H#######',
    '###############...#######################.....##################################',
    '###############...#######################.....##################################',
    ],
  },
];
