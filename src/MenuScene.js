// MenuScene.js
// The title screen and level select. Works with keyboard, controller, mouse and touch.

class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  init(data) {
    this.selected = (data && data.levelIndex) || 0;
  }

  create() {
    const { width, height } = this.scale;
    this.sfx = new Sfx(this);
    this.cameras.main.setBackgroundColor(COLORS.sky);
    if (this.textures.exists('bg-sky')) this.add.image(0, 0, 'bg-sky').setOrigin(0).setDisplaySize(width, height);
    if (this.textures.exists('bg-hills')) this.add.image(0, 0, 'bg-hills').setOrigin(0).setDisplaySize(width, height);

    const outline = { stroke: '#1d2b36', strokeThickness: 8 };
    this.add.text(width / 2, 90, 'GOLF PLATFORMER', { fontSize: '56px', color: '#ffffff', fontStyle: 'bold', ...outline })
      .setOrigin(0.5);
    this.add.text(width / 2, 145, 'Fewest strokes wins', { fontSize: '20px', color: '#ffd23f', ...outline, strokeThickness: 5 })
      .setOrigin(0.5);

    // One row per level.
    this.rows = LEVELS.map((entry, index) => {
      const level = readLevel(this, index);
      const best = Save.getBest(index);
      const y = 220 + index * 56;
      const box = this.add.rectangle(width / 2, y, 560, 46, 0x000000, 0.35).setStrokeStyle(3, 0xffffff, 0)
        .setInteractive({ useHandCursor: true });
      const bestText = best === null ? 'Best: -' : `Best: ${best}`;
      this.add.text(width / 2 - 260, y, `${index + 1}.  ${level.name}`, { fontSize: '22px', color: '#ffffff' }).setOrigin(0, 0.5);
      this.add.text(width / 2 + 260, y, `Par ${level.par}    ${bestText}`, { fontSize: '20px', color: '#ffffff' }).setOrigin(1, 0.5);
      box.on('pointerover', () => this.select(index));
      box.on('pointerdown', () => this.startLevel(index));
      return box;
    });

    this.soundButton = this.add.text(width - 20, 20, '', { fontSize: '18px', color: '#ffffff', ...outline, strokeThickness: 4 })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true });
    this.soundButton.on('pointerdown', () => this.toggleSound());
    this.updateSoundButton();

    this.add.text(width / 2, height - 36, '↑/↓ choose   Enter, Space or A to play   M for sound   Tap a hole to play',
      { fontSize: '16px', color: '#ffffff', ...outline, strokeThickness: 4 }).setOrigin(0.5);

    this.keys = this.input.keyboard.addKeys('UP,DOWN,W,S,ENTER,SPACE,M');
    this.padWasDown = {};
    this.stickCooldown = 0;
    this.select(Math.min(this.selected, LEVELS.length - 1));
  }

  select(index) {
    if (index !== this.selected) this.sfx.play('select');
    this.selected = index;
    this.rows.forEach((row, i) => row.setStrokeStyle(3, 0xffd23f, i === index ? 1 : 0));
  }

  startLevel(index) {
    this.sfx.play('select');
    this.scene.start('GameScene', { levelIndex: index });
  }

  toggleSound() {
    Save.setMuted(!Save.isMuted());
    this.updateSoundButton();
    this.sfx.play('select');
  }

  updateSoundButton() {
    this.soundButton.setText(Save.isMuted() ? 'Sound: off (M)' : 'Sound: on (M)');
  }

  update(time, deltaMs) {
    const JustDown = Phaser.Input.Keyboard.JustDown;
    const k = this.keys;
    let move = 0;
    if (JustDown(k.UP) || JustDown(k.W)) move = -1;
    if (JustDown(k.DOWN) || JustDown(k.S)) move = 1;
    let confirm = JustDown(k.ENTER) || JustDown(k.SPACE);
    if (JustDown(k.M)) this.toggleSound();

    const gamepads = this.input.gamepad;
    const pad = gamepads && gamepads.total > 0 ? gamepads.getPad(0) : null;
    if (pad) {
      const pressed = (i) => pad.buttons[i] && pad.buttons[i].pressed && !this.padWasDown[i];
      if (pressed(12)) move = -1; // d-pad up
      if (pressed(13)) move = 1;  // d-pad down
      if (pressed(0)) confirm = true; // A
      this.stickCooldown -= deltaMs;
      if (Math.abs(pad.leftStick.y) > 0.6 && this.stickCooldown <= 0) {
        move = Math.sign(pad.leftStick.y);
        this.stickCooldown = 250;
      }
      pad.buttons.forEach((b, i) => { this.padWasDown[i] = b.pressed; });
    }

    if (move !== 0) this.select(Phaser.Math.Wrap(this.selected + move, 0, LEVELS.length));
    if (confirm) this.startLevel(this.selected);
  }
}
