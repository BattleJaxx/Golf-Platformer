// assets.js
// Every art file the game knows about. A file that doesn't exist yet is simply skipped,
// and the game draws a grey box in its place, so art can be added one piece at a time.

const ASSETS = [
  { key: 'tiles', type: 'image', url: 'assets/tiles/tiles.png' },
  { key: 'golfer', type: 'spritesheet', url: 'assets/sprites/golfer.png', frameWidth: 48, frameHeight: 48 },
  { key: 'ball', type: 'image', url: 'assets/sprites/ball.png' },
  { key: 'flag', type: 'spritesheet', url: 'assets/sprites/flag.png', frameWidth: 32, frameHeight: 96 },
  { key: 'switch', type: 'spritesheet', url: 'assets/sprites/switch.png', frameWidth: 32, frameHeight: 32 },
  { key: 'bg-sky', type: 'image', url: 'assets/backgrounds/background-sky.png' },
  { key: 'bg-hills', type: 'image', url: 'assets/backgrounds/background-hills.png' },
];

// The golfer's animations: which row of golfer.png, and how many frames from the left.
// Change the frame counts here to match your sprite sheet.
const GOLFER_ANIMS = {
  idle:      { row: 0, frames: 4, fps: 6,  loop: true },
  run:       { row: 1, frames: 6, fps: 12, loop: true },
  jump:      { row: 2, frames: 1, fps: 1,  loop: false },
  fall:      { row: 2, frames: 1, fps: 1,  loop: false, startFrame: 1 },
  address:   { row: 3, frames: 1, fps: 1,  loop: false },
  swing:     { row: 4, frames: 5, fps: 18, loop: false },
  celebrate: { row: 5, frames: 4, fps: 8,  loop: true },
};

const FLAG_ANIM = { frames: 4, fps: 6 };
