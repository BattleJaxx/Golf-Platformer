// GameScene.js
// One golf "hole": run and jump to your ball, line up a shot, and sink it in as few strokes as you can.

const TILE = 32;

// Tweak these numbers to change how the game feels.
const TUNING = {
  playerSpeed: 220,       // run speed, pixels per second
  playerJump: 460,        // jump strength
  ballRadius: 7,
  ballBounce: 0.45,       // 0 = no bounce, 1 = bounces forever
  rollKeepPerSecond: 0.4, // share of rolling speed kept after one second on the ground
  rollBrake: 220,         // extra slow-down while rolling, pixels per second each second
  maxShotPower: 950,      // ball speed for a full-power shot
  reach: 46,              // how close the player must be to hit the ball
  aimTurnSpeed: 1.6,      // radians per second when aiming with the keyboard
  meterSeconds: 1.4,      // time for the power meter to go from empty to full
  dragForFullPower: 220,  // pixels to pull back the mouse for a full-power shot
};

const COLORS = {
  sky: 0x87c5ea,
  ground: 0x4c7a3a,
  groundEdge: 0x3a5e2c,
  player: 0xe8553f,
  ball: 0xffffff,
  hole: 0x1d1d1d,
  flag: 0xffd23f,
  aim: 0xffffff,
  door: 0xb5651d,
  doorEdge: 0x7a4012,
  switchOff: 0xe23b3b,
  switchOn: 0x3bd16f,
};

class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  init(data) {
    this.levelIndex = (data && data.levelIndex) || 0;
  }

  create() {
    this.level = readLevel(this, this.levelIndex);
    this.strokes = 0;
    this.state = 'play'; // 'play' (walking), 'address' (lining up with keys), 'won'
    this.aimAngle = -Math.PI / 4;
    this.meterTime = 0;
    this.charging = false;
    this.drag = null; // mouse drag in progress
    this.restTimer = 0;
    this.swingTimer = 0;

    this.cameras.main.setBackgroundColor(COLORS.sky);
    this.createBackground();
    this.buildLevel();
    this.createPlayer();
    this.createBall();
    this.createInput();
    this.createHud();

    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.ball, this.solids);
    this.physics.add.collider(this.player, this.doors);
    this.physics.add.collider(this.ball, this.doors);

    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameraTarget = this.player;
  }

  // ---------- Building the level ----------

  createBackground() {
    const { width, height } = this.scale;
    if (this.textures.exists('bg-sky')) {
      this.add.image(0, 0, 'bg-sky').setOrigin(0).setScrollFactor(0).setDisplaySize(width, height).setDepth(-10);
    }
    if (this.textures.exists('bg-hills')) {
      // Scrolls slower than the level, which makes it look far away.
      this.hills = this.add.tileSprite(0, 0, width, height, 'bg-hills').setOrigin(0).setScrollFactor(0).setDepth(-9);
    }
  }

  buildLevel() {
    const level = this.level;
    this.worldWidth = level.width * TILE;
    this.worldHeight = level.height * TILE;
    // The top of the level is a ceiling, so the ball can't fly over doors. The bottom is open (out of bounds).
    this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight + 2000);
    this.solids = [];
    this.doors = this.physics.add.staticGroup();
    this.switches = [];

    // Draw the Tiled layers if there is tile art. Otherwise the blocks below are drawn as grey boxes.
    this.tileArt = this.drawTileLayers();

    for (let row = 0; row < level.height; row++) {
      // Join neighbouring solid tiles in a row into one long block.
      // This stops the ball catching on the seams between tiles.
      let runStart = -1;
      for (let col = 0; col <= level.width; col++) {
        const solid = col < level.width && level.solid[row][col];
        if (solid && runStart === -1) runStart = col;
        if (!solid && runStart !== -1) {
          this.addSolid(runStart, row, col - runStart);
          runStart = -1;
        }
      }
    }

    const centre = (cell) => ({ x: cell.col * TILE + TILE / 2, y: cell.row * TILE + TILE / 2 });
    this.playerStart = centre(level.player);
    this.ballStart = { x: centre(level.ball).x, y: (level.ball.row + 1) * TILE - TUNING.ballRadius };
    this.addHole(level.hole.col * TILE, level.hole.row * TILE);
    for (const cell of level.switches) this.addSwitch(cell.col * TILE, cell.row * TILE);
    for (const cell of level.doors) this.addDoor(cell.col * TILE, cell.row * TILE);
  }

  drawTileLayers() {
    if (!this.level.tiledKey || !this.textures.exists('tiles')) return false;
    const map = this.make.tilemap({ key: this.level.tiledKey });
    const tilesetInfo = map.tilesets[0];
    const tileset = tilesetInfo && map.addTilesetImage(tilesetInfo.name, 'tiles');
    if (!tileset) {
      console.warn('The Tiled map needs its tileset embedded (tick "Embed in map")');
      return false;
    }
    for (const name of ['Ground', 'Decor']) {
      if (map.getLayerIndex(name) !== null) map.createLayer(name, tileset, 0, 0);
    }
    if (map.getLayerIndex('Doors') !== null) this.doorLayer = map.createLayer('Doors', tileset, 0, 0);
    return true;
  }

  addSolid(col, row, length) {
    const w = length * TILE;
    const block = this.add.rectangle(col * TILE + w / 2, row * TILE + TILE / 2, w, TILE, COLORS.ground);
    block.setStrokeStyle(2, COLORS.groundEdge);
    block.setVisible(!this.tileArt); // with tile art the block still collides, it just isn't drawn
    this.physics.add.existing(block, true); // true = static, it never moves
    this.solids.push(block);
  }

  addHole(x, y) {
    if (!this.tileArt) {
      // The cup: a dark tile the ball drops into. (With tile art, paint the cup tile on the Decor layer.)
      this.add.rectangle(x + TILE / 2, y + TILE / 2, TILE, TILE, COLORS.hole);
    }
    if (this.textures.exists('flag')) {
      const flag = this.add.sprite(x + TILE / 2, y, 'flag').setOrigin(0.5, 1);
      if (this.anims.exists('flag-wave')) flag.play('flag-wave');
    } else {
      this.add.rectangle(x + TILE / 2, y - 48, 3, 96, 0xdddddd);
      this.add.triangle(x + TILE / 2 + 2, y - 96, 0, 0, 30, 10, 0, 20, COLORS.flag).setOrigin(0, 0);
    }
    this.holeZone = new Phaser.Geom.Rectangle(x + 4, y + 8, TILE - 8, TILE - 8);
  }

  addSwitch(x, y) {
    // A target floating in the air. The ball flies through it and flips it on.
    const cx = x + TILE / 2;
    const cy = y + TILE / 2;
    let parts;
    if (this.textures.exists('switch')) {
      parts = [this.add.sprite(cx, cy, 'switch', 0)];
    } else {
      parts = [
        this.add.circle(cx, cy, 13, COLORS.switchOff).setStrokeStyle(4, 0xffffff),
        this.add.circle(cx, cy, 4, 0xffffff),
      ];
    }
    this.switches.push({ parts, on: false, area: new Phaser.Geom.Circle(cx, cy, 13 + TUNING.ballRadius) });
  }

  addDoor(x, y) {
    const door = this.add.rectangle(x + TILE / 2, y + TILE / 2, TILE, TILE, COLORS.door);
    door.setStrokeStyle(2, COLORS.doorEdge);
    door.setVisible(!this.doorLayer);
    this.doors.add(door);
  }

  checkSwitches() {
    for (const sw of this.switches) {
      if (sw.on || !Phaser.Geom.Circle.Contains(sw.area, this.ball.x, this.ball.y)) continue;
      sw.on = true;
      const first = sw.parts[0];
      if (first.setFrame && first.texture.key === 'switch') first.setFrame(1);
      else first.setFillStyle(COLORS.switchOn);
      this.tweens.add({ targets: sw.parts, scale: 1.4, duration: 120, yoyo: true });
      this.openDoors();
    }
  }

  openDoors() {
    const doors = this.doors.getChildren().slice();
    if (doors.length === 0) return;
    this.flashMessage('Switch hit! The gate is open');
    this.cameras.main.shake(150, 0.004);
    for (const door of doors) {
      door.body.enable = false; // stop blocking straight away
      this.tweens.add({ targets: door, alpha: 0, scaleX: 0.2, duration: 400, onComplete: () => door.destroy() });
    }
    if (this.doorLayer) this.tweens.add({ targets: this.doorLayer, alpha: 0, duration: 400 });
  }

  createPlayer() {
    const start = this.playerStart;
    if (this.textures.exists('golfer')) {
      // 48x48 frames with a 20x30 body standing at the bottom middle of the frame.
      this.player = this.add.sprite(start.x, start.y - 9, 'golfer', 0);
      this.physics.add.existing(this.player);
      this.player.body.setSize(20, 30).setOffset(14, 18);
    } else {
      this.player = this.add.rectangle(start.x, start.y, 20, 30, COLORS.player);
      this.physics.add.existing(this.player);
    }
    this.player.setDepth(5);
    this.player.body.setCollideWorldBounds(true);
    this.player.body.setMaxVelocityY(900);
    this.lastSafeSpot = { x: this.player.x, y: this.player.y };
  }

  // Picks the golfer's animation. Does nothing for the grey box.
  animatePlayer(dt) {
    if (!this.player.anims) return;
    const body = this.player.body;
    if (this.state === 'address' || this.drag) this.player.setFlipX(this.ball.x < this.player.x);
    else if (body.velocity.x !== 0) this.player.setFlipX(body.velocity.x < 0);

    this.swingTimer = Math.max(0, this.swingTimer - dt);
    let anim = 'idle';
    if (this.state === 'won') anim = 'celebrate';
    else if (this.swingTimer > 0) anim = 'swing';
    else if (this.state === 'address' || this.drag) anim = 'address';
    else if (!body.blocked.down) anim = body.velocity.y < 0 ? 'jump' : 'fall';
    else if (body.velocity.x !== 0) anim = 'run';

    const key = `golfer-${anim}`;
    if (this.anims.exists(key)) this.player.play(key, true);
  }

  createBall() {
    const r = TUNING.ballRadius;
    if (this.textures.exists('ball')) {
      this.ball = this.add.image(this.ballStart.x, this.ballStart.y, 'ball');
      this.physics.add.existing(this.ball);
      this.ball.body.setCircle(r, this.ball.width / 2 - r, this.ball.height / 2 - r);
    } else {
      this.ball = this.add.circle(this.ballStart.x, this.ballStart.y, r, COLORS.ball);
      this.ball.setStrokeStyle(1, 0x999999);
      this.physics.add.existing(this.ball);
      this.ball.body.setCircle(r);
    }
    this.ball.setDepth(6);
    this.ball.body.setBounce(TUNING.ballBounce);
    this.ball.body.setCollideWorldBounds(true);
    this.ball.body.setMaxVelocity(1400, 1400);
    this.ballResting = true;
    this.lastBallSpot = { ...this.ballStart };

    this.aimGraphics = this.add.graphics().setDepth(7);
  }

  // ---------- Controls ----------

  createInput() {
    this.controls = new Controls(this);

    // Mouse and touch shots: drag back from anywhere on the screen, like a slingshot.
    this.input.on('pointerdown', (pointer, over) => {
      if (over.some((obj) => obj.isTouchButton)) return; // that touch was on a button
      if (this.drag || this.state === 'won' || !this.canHitBall()) return;
      this.drag = { pointerId: pointer.id, startX: pointer.x, startY: pointer.y, power: 0 };
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.drag || pointer.id !== this.drag.pointerId) return;
      // Pull back like a slingshot: the ball goes the opposite way to your drag.
      const dx = this.drag.startX - pointer.x;
      const dy = this.drag.startY - pointer.y;
      const length = Math.hypot(dx, dy);
      if (length > 4) this.aimAngle = Math.atan2(dy, dx);
      this.drag.power = Math.min(length / TUNING.dragForFullPower, 1);
    });

    this.input.on('pointerup', (pointer) => {
      if (!this.drag || pointer.id !== this.drag.pointerId) return;
      const power = this.drag.power;
      this.drag = null;
      if (power > 0.05 && this.canHitBall()) this.hitBall(power);
    });
  }

  canHitBall() {
    const feet = this.player.body.center;
    const distance = Phaser.Math.Distance.Between(feet.x, feet.y, this.ball.x, this.ball.y);
    return this.ballResting && distance <= TUNING.reach && this.player.body.blocked.down;
  }

  hitBall(power) {
    const speed = power * TUNING.maxShotPower;
    this.ball.body.setVelocity(Math.cos(this.aimAngle) * speed, Math.sin(this.aimAngle) * speed);
    this.ballResting = false;
    this.restTimer = 0;
    this.charging = false;
    this.strokes += 1;
    this.state = 'play';
    this.swingTimer = 0.35;
    this.followCamera(this.ball);
    this.updateHud();
  }

  // ---------- Every frame ----------

  update(time, deltaMs) {
    const dt = deltaMs / 1000;
    const input = this.controls.read();

    if (input.restart) {
      this.restartHole();
      return;
    }
    if (this.state === 'won') {
      this.animatePlayer(dt);
      return;
    }

    if (this.state === 'address') this.updateAddress(input, dt);
    else this.updateWalking(input);

    this.checkSwitches();
    this.updateBall(dt);
    if (this.state === 'won') return;
    this.checkOutOfBounds();
    this.drawAim();
    this.updatePrompt();
    this.animatePlayer(dt);
    if (this.hills) this.hills.tilePositionX = this.cameras.main.scrollX * 0.3;
  }

  restartHole() {
    this.scene.restart({ levelIndex: this.levelIndex });
  }

  updateWalking(input) {
    const body = this.player.body;
    body.setVelocityX(input.moveX * TUNING.playerSpeed);

    if (input.jump && body.blocked.down) body.setVelocityY(-TUNING.playerJump);

    if (body.blocked.down) this.lastSafeSpot = { x: this.player.x, y: this.player.y };

    // Press E (or X on a controller) next to the ball to line up a shot.
    if (input.lineUp && this.canHitBall()) {
      this.state = 'address';
      body.setVelocityX(0);
      const facingRight = this.ball.x >= this.player.x;
      this.aimAngle = facingRight ? -Math.PI / 4 : (-3 * Math.PI) / 4;
    }
  }

  updateAddress(input, dt) {
    this.player.body.setVelocityX(0);

    if (input.lineUp || input.stepAway) {
      this.state = 'play';
      this.charging = false;
      return;
    }

    // Left/right turn the aim arrow, or point the controller stick where you want to hit.
    if (input.aimAngle !== null) this.aimAngle = input.aimAngle;
    else this.aimAngle += input.aimTurn * TUNING.aimTurnSpeed * dt;
    this.aimAngle = Phaser.Math.Clamp(this.aimAngle, -Math.PI, 0); // only aim upwards or flat

    // Hold Space (or A) to start the power meter. It swings up and down; let go to swing the club.
    if (input.swingPressed) {
      this.charging = true;
      this.meterTime = 0;
    }
    if (this.charging) {
      this.meterTime += dt;
      if (input.swingReleased || !input.swingHeld) this.hitBall(this.meterPower());
    }
  }

  meterPower() {
    // Goes 0 -> 1 -> 0 -> 1 ... like a classic golf game power bar.
    const t = (this.meterTime / TUNING.meterSeconds) % 2;
    return Math.max(0.05, t <= 1 ? t : 2 - t);
  }

  updateBall(dt) {
    if (this.ballResting) return;
    const body = this.ball.body;

    if (body.blocked.down) {
      // Rolling friction on the ground.
      body.velocity.x *= Math.pow(TUNING.rollKeepPerSecond, dt);
      const brake = TUNING.rollBrake * dt;
      body.velocity.x = Math.abs(body.velocity.x) <= brake ? 0 : body.velocity.x - Math.sign(body.velocity.x) * brake;
      if (Math.abs(body.velocity.y) < 30) body.velocity.y = 0;
    }

    // In the cup and slow enough? It's in!
    if (this.holeZone && Phaser.Geom.Rectangle.Contains(this.holeZone, this.ball.x, this.ball.y) &&
        body.speed < 400) {
      this.sinkBall();
      return;
    }

    // Count how long the ball has been nearly still. After a moment it's at rest.
    if (body.blocked.down && Math.abs(body.velocity.x) < 12) this.restTimer += dt;
    else this.restTimer = 0;

    if (this.restTimer > 0.25) {
      body.setVelocity(0, 0);
      this.ballResting = true;
      this.lastBallSpot = { x: this.ball.x, y: this.ball.y };
      this.followCamera(this.player);
    }
  }

  checkOutOfBounds() {
    if (this.ball.y > this.worldHeight + 40) {
      this.strokes += 1; // penalty stroke
      this.ball.body.reset(this.lastBallSpot.x, this.lastBallSpot.y);
      this.ballResting = true;
      this.followCamera(this.player);
      this.flashMessage('Out of bounds! +1 stroke');
      this.updateHud();
    }
    if (this.player.y > this.worldHeight + 40) {
      this.player.body.reset(this.lastSafeSpot.x, this.lastSafeSpot.y - 4);
    }
  }

  sinkBall() {
    this.state = 'won';
    this.ball.body.setVelocity(0, 0);
    this.ball.body.setAllowGravity(false);
    this.player.body.setVelocity(0, 0);
    this.aimGraphics.clear();
    this.prompt.setText('');

    const diff = this.strokes - this.level.par;
    const names = { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' };
    const name = this.strokes === 1 ? 'Hole in one!' : names[diff] || (diff > 0 ? `+${diff}` : `${diff}`);

    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, 420, 170, 0x000000, 0.7).setScrollFactor(0).setDepth(20);
    this.add.text(width / 2, height / 2 - 30, name, { fontSize: '40px', color: '#ffd23f', fontStyle: 'bold' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(21);
    this.add.text(width / 2, height / 2 + 25,
      `${this.strokes} ${this.strokes === 1 ? 'stroke' : 'strokes'} (par ${this.level.par})\n${this.restartHint()} to play again`,
      { fontSize: '20px', color: '#ffffff', align: 'center' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(21);
  }

  followCamera(target) {
    if (this.cameraTarget === target) return;
    this.cameraTarget = target;
    this.cameras.main.startFollow(target, true, 0.08, 0.08);
  }

  // ---------- Drawing the aim and the HUD ----------

  drawAim() {
    const g = this.aimGraphics;
    g.clear();

    let power = null;
    if (this.drag) power = this.drag.power;
    else if (this.state === 'address') power = this.charging ? this.meterPower() : 0.5;
    if (power === null) return;

    // Dotted preview of the start of the ball's flight.
    const speed = power * TUNING.maxShotPower;
    const vx = Math.cos(this.aimAngle) * speed;
    const vy = Math.sin(this.aimAngle) * speed;
    const gravity = this.physics.world.gravity.y;
    g.fillStyle(COLORS.aim, 0.9);
    for (let i = 1; i <= 12; i++) {
      const t = i * 0.05;
      g.fillCircle(this.ball.x + vx * t, this.ball.y + vy * t + 0.5 * gravity * t * t, 3 - i * 0.15);
    }

    // Power meter above the player.
    const x = this.player.body.center.x - 30;
    const y = this.player.body.center.y - 40;
    g.fillStyle(0x000000, 0.6);
    g.fillRect(x, y, 60, 8);
    g.fillStyle(power > 0.85 ? 0xff4d4d : 0xffd23f, 1);
    g.fillRect(x + 1, y + 1, 58 * power, 6);
  }

  createHud() {
    const style = { fontSize: '20px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 };
    this.hud = this.add.text(16, 12, '', style).setScrollFactor(0).setDepth(10);
    this.prompt = this.add.text(this.scale.width / 2, this.scale.height - 30, '', { ...style, fontSize: '16px' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(10);
    this.message = this.add.text(this.scale.width / 2, 60, '', { ...style, color: '#ffd23f' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(10);
    this.updateHud();
  }

  updateHud() {
    this.hud.setText(`${this.level.name}   Par ${this.level.par}   Strokes ${this.strokes}`);
  }

  restartHint() {
    const device = this.controls.device;
    if (device === 'gamepad') return 'Press BACK';
    if (device === 'touch') return 'Tap ↺';
    return 'Press R';
  }

  updatePrompt() {
    // Hints for whichever device was used last.
    const hints = {
      keyboard: {
        swing: 'Let go of SPACE to swing!',
        address: '←/→ aim   hold SPACE for power   E to step away',
        ready: 'Press E to line up a shot, or click and drag back to aim with the mouse',
        walk: 'Run to your ball (A/D or ←/→, jump with SPACE/W/↑)',
      },
      gamepad: {
        swing: 'Let go of A to swing!',
        address: 'Point the stick to aim   hold A for power   B to step away',
        ready: 'Press X to line up a shot',
        walk: 'Run to your ball (stick or d-pad, A to jump)',
      },
      touch: {
        swing: '',
        address: '',
        ready: 'Drag back from anywhere to aim, let go to hit',
        walk: 'Run to your ball with ◀ ▶ and JUMP',
      },
    }[this.controls.device];

    let text = hints.walk;
    if (this.state === 'address') text = this.charging ? hints.swing : hints.address;
    else if (this.drag) text = 'Let go to hit';
    else if (this.canHitBall()) text = hints.ready;
    else if (!this.ballResting) text = 'Watch it go...';
    this.prompt.setText(text);
  }

  flashMessage(text) {
    this.message.setText(text);
    this.time.delayedCall(1800, () => this.message.setText(''));
  }
}
