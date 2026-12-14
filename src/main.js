// main.js
// Starts the game. This is the place to change the screen size or physics settings.

const config = {
  type: Phaser.AUTO,
  width: 960,
  height: 540,
  parent: 'game',
  backgroundColor: '#87c5ea',
  pixelArt: true, // keep pixel art sharp instead of blurry when scaled up
  scale: {
    mode: Phaser.Scale.FIT,          // shrink or grow to fit the browser window
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    gamepad: true,      // turn on controller support
    activePointers: 3,  // allow a few fingers at once on touch screens
  },
  physics: {
    default: 'matter', // Matter physics handles slopes, ramps and angled bounces
    matter: {
      gravity: { y: 0.9 }, // about 900 pixels per second, each second
      debug: false,        // set to true to see the collision shapes
    },
  },
  scene: [BootScene, MenuScene, GameScene], // BootScene loads the files, then shows the menu
};

const game = new Phaser.Game(config);
