// BootScene.js
// Loads the art and level files, then starts the game.

class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const { width, height } = this.scale;
    const label = this.add.text(width / 2, height / 2, 'Loading...', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    this.load.on('progress', (p) => label.setText(`Loading... ${Math.round(p * 100)}%`));

    // Browsers block loading files when index.html is opened by double-clicking it.
    // In that case skip the art and use grey boxes and the text levels.
    if (window.location.protocol === 'file:') {
      console.info('Opened as a file, so art and Tiled levels are skipped. Use the GitHub Pages link to see them.');
      return;
    }

    // Missing files are fine: the game uses grey boxes instead.
    this.load.on('loaderror', (file) => console.info(`Not found yet, using a grey box: ${file.url}`));

    for (const asset of ASSETS) {
      if (asset.type === 'image') this.load.image(asset.key, asset.url);
      if (asset.type === 'spritesheet') {
        this.load.spritesheet(asset.key, asset.url, { frameWidth: asset.frameWidth, frameHeight: asset.frameHeight });
      }
    }
    LEVELS.forEach((level, index) => {
      if (level.file) this.load.tilemapTiledJSON(levelKey(index), level.file);
    });
  }

  create() {
    this.createAnimations();
    this.scene.start('GameScene', { levelIndex: 0 });
  }

  createAnimations() {
    if (this.textures.exists('golfer')) {
      const columns = Math.floor(this.textures.get('golfer').getSourceImage().width / 48);
      const totalFrames = this.textures.get('golfer').frameTotal - 1; // minus Phaser's '__BASE' frame
      for (const [name, anim] of Object.entries(GOLFER_ANIMS)) {
        const first = anim.row * columns + (anim.startFrame || 0);
        const last = first + anim.frames - 1;
        if (last >= totalFrames) {
          console.warn(`golfer.png has no frames for "${name}" yet (row ${anim.row + 1})`);
          continue;
        }
        this.anims.create({
          key: `golfer-${name}`,
          frames: this.anims.generateFrameNumbers('golfer', { start: first, end: last }),
          frameRate: anim.fps,
          repeat: anim.loop ? -1 : 0,
        });
      }
    }
    if (this.textures.exists('flag')) {
      const frames = Math.min(FLAG_ANIM.frames, this.textures.get('flag').frameTotal - 1);
      this.anims.create({
        key: 'flag-wave',
        frames: this.anims.generateFrameNumbers('flag', { start: 0, end: frames - 1 }),
        frameRate: FLAG_ANIM.fps,
        repeat: -1,
      });
    }
  }
}
