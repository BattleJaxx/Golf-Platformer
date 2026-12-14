// assets.js
// Every art file the game knows about. A file that doesn't exist yet is simply skipped,
// and the game draws a grey box in its place, so art can be added one piece at a time.

const ASSETS = [
  { key: 'tiles', type: 'image', url: 'assets/tiles/tiles.png' },
  { key: 'golfer', type: 'spritesheet', url: 'assets/sprites/golfer.png', frameWidth: 48, frameHeight: 48 },
  { key: 'buggy', type: 'spritesheet', url: 'assets/sprites/buggy.png', frameWidth: 64, frameHeight: 48 },
  { key: 'ball', type: 'image', url: 'assets/sprites/ball.png' },
  { key: 'flag', type: 'spritesheet', url: 'assets/sprites/flag.png', frameWidth: 32, frameHeight: 96 },
  { key: 'switch', type: 'spritesheet', url: 'assets/sprites/switch.png', frameWidth: 32, frameHeight: 32 },
  { key: 'bg-sky', type: 'image', url: 'assets/backgrounds/background-sky.png' },
  { key: 'bg-hills', type: 'image', url: 'assets/backgrounds/background-hills.png' },
];

// The golfer's animations (on foot): which row of golfer.png, and how many frames from the left.
// Change the frame counts here to match your sprite sheet.
const GOLFER_ANIMS = {
  idle:      { row: 0, frames: 4, fps: 6,  loop: true },
  fall:      { row: 1, frames: 1, fps: 1,  loop: false },
  address:   { row: 2, frames: 1, fps: 1,  loop: false },
  swing:     { row: 3, frames: 5, fps: 18, loop: false },
  celebrate: { row: 4, frames: 4, fps: 8,  loop: true },
};

// The golf buggy's animations, from buggy.png (64x48 frames, wheels on the bottom row).
// Every row except "parked" has the golfer sitting in it.
// "hop" is the golfer jumping in. Getting out plays it backwards.
const BUGGY_ANIMS = {
  parked: { row: 0, frames: 1, fps: 1,  loop: false },  // empty buggy
  idle:   { row: 1, frames: 2, fps: 4,  loop: true },
  drive:  { row: 2, frames: 4, fps: 12, loop: true },
  air:    { row: 3, frames: 1, fps: 1,  loop: false },
  hop:    { row: 4, frames: 5, fps: 14, loop: false },  // golfer standing beside it -> sitting in it
};

const FLAG_ANIM = { frames: 4, fps: 6 };
