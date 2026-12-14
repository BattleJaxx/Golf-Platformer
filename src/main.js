// main.js
// Starts the game. This is the place to change the screen size or physics settings.

const config = {
  type: Phaser.AUTO,
  width: 960,
  height: 540,
  parent: 'game',
  backgroundColor: '#87c5ea',
  scale: {
    mode: Phaser.Scale.FIT,          // shrink or grow to fit the browser window
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    gamepad: true,      // turn on controller support
    activePointers: 3,  // allow a few fingers at once on touch screens
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 900 },
      debug: false, // set to true to see the collision boxes
    },
  },
  scene: [GameScene],
};

const game = new Phaser.Game(config);
