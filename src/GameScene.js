// GameScene.js
// One golf "hole": run and jump to your ball, line up a shot, and sink it in as few strokes as you can.

const TILE = 32;

// Matter physics measures speed in pixels per frame (1/60 of a second).
// TUNING below uses pixels per second, which is easier to think about, so we convert.
const PER_FRAME = 1 / 60;

// Collision groups: the golfer and the ball both hit the level, but never each other.
const CATEGORY = { level: 0x0001, player: 0x0002, ball: 0x0004 };

// The golfer's physics body changes size when they get in or out of the buggy.
// h is the height: the body's bottom always stays on the ground when it swaps.
const PLAYER_BODIES = {
  foot: { w: 20, h: 30, chamfer: 6 },
  buggy: { w: 44, h: 22, chamfer: 8 },
};

// Slope shapes, as corner points inside one 32x32 tile (0,0 is the top-left corner).
const SLOPES = {
  up45:      [[0, 32], [32, 32], [32, 0]],            // rises to the right, 45°
  down45:    [[0, 0], [0, 32], [32, 32]],             // falls to the right, 45°
  up22low:   [[0, 32], [32, 32], [32, 16]],           // rises to the right, 22.5°, bottom half
  up22high:  [[0, 16], [0, 32], [32, 32], [32, 0]],   // rises to the right, 22.5°, top half
  down22high:[[0, 0], [0, 32], [32, 32], [32, 16]],   // falls to the right, 22.5°, top half
  down22low: [[0, 16], [0, 32], [32, 32]],            // falls to the right, 22.5°, bottom half
};

// Tweak these numbers to change how the game feels.
const TUNING = {
  gravity: 900,           // pixels per second, each second (set in main.js as 0.9)
  buggySpeed: 300,        // golf buggy driving speed, pixels per second
  buggyJump: 440,         // buggy hop strength
  hopSeconds: 0.35,       // how long hopping in or out of the buggy takes
  ballRadius: 7,
  ballBounce: 0.45,       // 0 = no bounce, 1 = bounces forever
  rollKeepPerSecond: 0.4, // share of rolling speed kept after one second on the ground
  rollBrake: 220,         // extra slow-down while rolling, pixels per second each second
  maxShotPower: 950,      // ball speed for a full-power shot
  reach: 46,              // how close the golfer must be to hit the ball (on foot)
  buggyReach: 64,         // how close the buggy must be to hop out and play the ball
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

    this.sfx = new Sfx(this);
    this.cameras.main.setBackgroundColor(COLORS.sky);
    this.createBackground();
    this.buildLevel();
    this.createPlayer();
    this.createBall();
    this.createInput();
    this.createHud();

    this.watchContacts();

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
    // Walls on the left, right and top. No floor, so the ball can fall out of bounds.
    this.matter.world.setBounds(0, 0, this.worldWidth, this.worldHeight + 2000, 64, true, true, true, false);
    this.doors = [];
    this.switches = [];

    // Draw the Tiled layers if there is tile art. Otherwise the blocks below are drawn as grey boxes.
    this.tileArt = this.drawTileLayers();

    // Join solid tiles into as few big blocks as possible.
    // Fewer joins means the ball and golfer don't catch on the seams between tiles.
    for (const block of mergeSolidTiles(level.solid)) this.addSolid(block.col, block.row, block.width, block.height);
    for (const slope of level.slopes) this.addSlope(slope.col, slope.row, slope.shape);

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

  addSolid(col, row, widthInTiles, heightInTiles) {
    const w = widthInTiles * TILE;
    const h = heightInTiles * TILE;
    const block = this.add.rectangle(col * TILE + w / 2, row * TILE + h / 2, w, h, COLORS.ground);
    block.setStrokeStyle(2, COLORS.groundEdge);
    block.setVisible(!this.tileArt); // with tile art the block still collides, it just isn't drawn
    this.matter.add.gameObject(block, levelBodyOptions()); // static: it never moves
  }

  addSlope(col, row, shape) {
    const points = SLOPES[shape].map(([x, y]) => ({ x: col * TILE + x, y: row * TILE + y }));
    const Matter = Phaser.Physics.Matter.Matter;
    const centre = Matter.Vertices.centre(points);
    this.matter.add.fromVertices(centre.x, centre.y, [points], levelBodyOptions());
    if (!this.tileArt) {
      this.add.graphics().fillStyle(COLORS.ground).fillPoints(points, true)
        .lineStyle(2, COLORS.groundEdge).strokePoints(points, true);
    }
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
    this.matter.add.gameObject(door, levelBodyOptions());
    this.doors.push(door);
  }

  checkSwitches() {
    for (const sw of this.switches) {
      if (sw.on || !Phaser.Geom.Circle.Contains(sw.area, this.ball.x, this.ball.y)) continue;
      sw.on = true;
      const first = sw.parts[0];
      if (first.setFrame && first.texture.key === 'switch') first.setFrame(1);
      else first.setFillStyle(COLORS.switchOn);
      this.tweens.add({ targets: sw.parts, scale: 1.4, duration: 120, yoyo: true });
      this.sfx.play('switch');
      this.openDoors();
    }
  }

  openDoors() {
    const doors = this.doors;
    this.doors = [];
    if (doors.length === 0) return;
    this.flashMessage('Switch hit! The gate is open');
    this.cameras.main.shake(150, 0.004);
    this.sfx.play('door');
    for (const door of doors) {
      this.matter.world.remove(door.body); // stop blocking straight away
      this.tweens.add({ targets: door, alpha: 0, scaleX: 0.2, duration: 400, onComplete: () => door.destroy() });
    }
    if (this.doorLayer) this.tweens.add({ targets: this.doorLayer, alpha: 0, duration: 400 });
  }

  createPlayer() {
    const start = this.playerStart;
    // The physics body is an invisible box. The golfer and buggy you see are drawn on top of it.
    this.player = this.add.rectangle(start.x, start.y, 20, 30, 0x000000, 0);
    this.matter.add.gameObject(this.player, {});
    this.mode = 'foot'; // 'foot', 'buggy', 'hopIn' (getting in) or 'hopOut' (getting out)
    this.facing = 1;    // 1 = right, -1 = left
    const bottom = start.y + TILE / 2;
    this.setPlayerBody('foot', start.x, bottom);
    this.parkedBuggy = { x: start.x - 32, bottom }; // the empty buggy waits here while you're on foot
    this.createGolferView();
    this.createBuggyView();
    this.lastSafeSpot = { x: this.player.x, y: this.player.y };
  }

  setPlayerBody(kind, x, bottom) {
    const size = PLAYER_BODIES[kind];
    this.player.setBody({ type: 'rectangle', width: size.w, height: size.h }, {
      chamfer: { radius: size.chamfer }, // rounded corners slide over bumps and up ramps
      friction: 0,
      frictionAir: 0,
      collisionFilter: { category: CATEGORY.player, mask: CATEGORY.level },
    });
    this.player.setFixedRotation(); // never tip over
    this.player.setPosition(x, bottom - size.h / 2);
    this.player.setVelocity(0, 0);
    this.bodyKind = kind;
  }

  playerBottom() {
    return this.player.body.position.y + PLAYER_BODIES[this.bodyKind].h / 2;
  }

  createGolferView() {
    if (this.textures.exists('golfer')) {
      this.golferView = this.add.sprite(0, 0, 'golfer', 0).setOrigin(0.5, 1); // feet on the bottom of the frame
    } else {
      this.golferView = this.add.rectangle(0, 0, 20, 30, COLORS.player).setOrigin(0.5, 1);
    }
    this.golferView.setDepth(5);
  }

  createBuggyView() {
    if (this.textures.exists('buggy')) {
      this.buggyView = this.add.sprite(0, 0, 'buggy', 0).setOrigin(0.5, 1);
    } else {
      // Grey box buggy: wheels, a body, a roof on two posts, and a driver who shows when you're in it.
      const wheel = (x) => this.add.circle(x, -6, 6, 0x333333);
      this.driver = this.add.rectangle(-2, -20, 12, 16, COLORS.player);
      this.buggyView = this.add.container(0, 0, [
        this.driver,
        this.add.rectangle(0, -12, 44, 14, 0xf4f4f4).setStrokeStyle(2, 0x999999),
        this.add.rectangle(-16, -26, 3, 18, 0x999999),
        this.add.rectangle(12, -26, 3, 18, 0x999999),
        this.add.rectangle(-2, -36, 38, 5, 0x3a8f4a),
        wheel(-13),
        wheel(13),
      ]);
    }
    this.buggyView.setDepth(4);
  }

  // Getting into the buggy: the golfer hops into the parked buggy, then you drive.
  startHopIn() {
    this.mode = 'hopIn';
    this.hop = {
      time: 0,
      from: { x: this.player.body.position.x, y: this.playerBottom() },
      to: { x: this.parkedBuggy.x, y: this.parkedBuggy.bottom },
      done: () => {
        this.setPlayerBody('buggy', this.parkedBuggy.x, this.parkedBuggy.bottom);
        this.mode = 'buggy';
      },
    };
    this.sfx.play('jump');
    this.playBuggyAnim('hop', false);
  }

  // Getting out next to the ball. `then` runs once the golfer is standing.
  startHopOut(then) {
    const x = this.player.body.position.x;
    const bottom = this.playerBottom();
    this.facing = this.ball.x >= x ? 1 : -1;
    this.parkedBuggy = { x, bottom };
    const spot = { x: x + this.facing * 26, y: bottom };
    this.setPlayerBody('foot', spot.x, spot.y);
    this.mode = 'hopOut';
    this.hop = {
      time: 0,
      from: { x, y: bottom },
      to: spot,
      done: () => {
        this.mode = 'foot';
        if (then) then();
      },
    };
    this.sfx.play('jump');
    this.playBuggyAnim('hop', true);
  }

  updateHop(dt) {
    if (!this.hop) return;
    this.player.setVelocityX(0);
    this.hop.time += dt;
    if (this.hop.time >= TUNING.hopSeconds) {
      const done = this.hop.done;
      this.hop = null;
      done();
    }
  }

  playBuggyAnim(name, backwards) {
    const key = `buggy-${name}`;
    if (!this.buggyView.anims || !this.anims.exists(key)) return;
    if (backwards) this.buggyView.playReverse(key, true);
    else this.buggyView.play(key, true);
  }

  // Moves the golfer and buggy pictures to match the physics body, and picks their animations.
  animatePlayer(dt) {
    const pos = this.player.body.position;
    const bottom = this.playerBottom();
    const v = this.player.body.velocity;
    const moving = Math.abs(v.x) > 0.2;
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    const hasBuggyArt = !!this.buggyView.anims;
    const hopping = this.mode === 'hopIn' || this.mode === 'hopOut';

    // Where the buggy is drawn.
    if (this.mode === 'buggy') {
      if (moving) this.facing = v.x < 0 ? -1 : 1;
      this.buggyView.setPosition(pos.x, bottom);
    } else {
      this.buggyView.setPosition(this.parkedBuggy.x, this.parkedBuggy.bottom);
    }
    if (hasBuggyArt) this.buggyView.setFlipX(this.facing < 0);
    else this.buggyView.setScale(this.facing, 1);
    if (this.driver) this.driver.setVisible(this.mode === 'buggy');

    // Where the golfer is drawn: standing, or partway through a hop (a little arc).
    if (hopping) {
      const t = Math.min(this.hop ? this.hop.time / TUNING.hopSeconds : 1, 1);
      if (this.hop) {
        this.golferView.setPosition(
          Phaser.Math.Linear(this.hop.from.x, this.hop.to.x, t),
          Phaser.Math.Linear(this.hop.from.y, this.hop.to.y, t) - Math.sin(Math.PI * t) * 24,
        );
      }
    } else {
      this.golferView.setPosition(pos.x, bottom);
    }
    // With buggy art, the hop is drawn in the buggy's own animation, so the golfer sprite hides.
    this.golferView.setVisible(this.mode === 'foot' || (hopping && !hasBuggyArt));

    const aiming = this.state === 'address' || this.drag;
    const golferFacing = aiming ? (this.ball.x < pos.x ? -1 : 1) : this.facing;
    if (this.golferView.anims) this.golferView.setFlipX(golferFacing < 0);

    // Animations.
    if (this.mode === 'buggy') {
      if (!this.playerOnGround) this.playBuggyAnim('air');
      else this.playBuggyAnim(moving ? 'drive' : 'idle');
    } else if (this.mode === 'foot') {
      this.playBuggyAnim('parked');
    }
    if (!this.golferView.anims || this.mode !== 'foot') return;
    let anim = 'idle';
    if (this.state === 'won') anim = 'celebrate';
    else if (this.swingTimer > 0) anim = 'swing';
    else if (aiming) anim = 'address';
    else if (!this.playerOnGround) anim = 'fall';
    const key = `golfer-${anim}`;
    if (this.anims.exists(key)) this.golferView.play(key, true);
  }

  createBall() {
    const r = TUNING.ballRadius;
    if (this.textures.exists('ball')) {
      this.ball = this.add.image(this.ballStart.x, this.ballStart.y, 'ball');
    } else {
      this.ball = this.add.circle(this.ballStart.x, this.ballStart.y, r, COLORS.ball);
      this.ball.setStrokeStyle(1, 0x999999);
    }
    this.matter.add.gameObject(this.ball, {
      shape: { type: 'circle', radius: r },
      restitution: TUNING.ballBounce,
      friction: 0.02,     // a little grip, so it spins as it rolls
      frictionAir: 0,
      collisionFilter: { category: CATEGORY.ball, mask: CATEGORY.level },
    });
    this.ball.setDepth(6);
    this.ball.setStatic(true); // a resting ball is pinned in place until it's hit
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
      if (this.mode === 'buggy') this.startHopOut(); // hop out while you pull back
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
      if (power <= 0.05) return;
      if (this.mode === 'hopOut') {
        // Still climbing out: swing as soon as the golfer is standing.
        const done = this.hop.done;
        this.hop.done = () => {
          done();
          if (this.canHitBall()) this.hitBall(power);
        };
      } else if (this.canHitBall()) {
        this.hitBall(power);
      }
    });
  }

  // Every physics step, work out whether the golfer and ball are standing on something,
  // and which way the ground they're on is facing (flat, or tilted on a slope).
  watchContacts() {
    this.matter.world.on('beforeupdate', () => {
      this.playerOnGround = false;
      this.ballOnGround = false;
      this.groundNormal = { x: 0, y: -1 };
    });
    const check = (event) => {
      for (const pair of event.pairs) {
        const a = pair.bodyA.parent;
        const b = pair.bodyB.parent;
        const n = pair.collision.normal; // points from body B towards body A
        for (const [body, who] of [[this.player.body, 'player'], [this.ball.body, 'ball']]) {
          if (a !== body && b !== body) continue;
          // The normal pointing from the ground towards us. Mostly upwards means we're standing on it.
          const up = a === body ? { x: n.x, y: n.y } : { x: -n.x, y: -n.y };
          if (up.y > -0.5) continue;
          if (who === 'player') {
            this.playerOnGround = true;
            this.groundNormal = up;
          } else {
            this.ballOnGround = true;
          }
        }
      }
    };
    this.matter.world.on('collisionstart', check);
    this.matter.world.on('collisionstart', (event) => {
      // A clack when the ball lands or hits a wall. Louder for harder hits.
      for (const pair of event.pairs) {
        if (pair.bodyA.parent !== this.ball.body && pair.bodyB.parent !== this.ball.body) continue;
        const v = this.ball.body.velocity;
        const speed = Math.hypot(v.x, v.y) / PER_FRAME;
        if (speed > 60) this.sfx.play('bounce', Math.min(speed / 600, 1));
      }
    });
    this.matter.world.on('collisionactive', check);
  }

  canHitBall() {
    if (this.mode === 'hopIn' || this.mode === 'hopOut') return false;
    const centre = this.player.body.position;
    const distance = Phaser.Math.Distance.Between(centre.x, centre.y, this.ball.x, this.ball.y);
    const reach = this.mode === 'buggy' ? TUNING.buggyReach : TUNING.reach;
    return this.ballResting && distance <= reach && this.playerOnGround;
  }

  hitBall(power) {
    const speed = power * TUNING.maxShotPower * PER_FRAME;
    this.sfx.play('swing', power);
    this.ball.setStatic(false);
    this.ball.setVelocity(Math.cos(this.aimAngle) * speed, Math.sin(this.aimAngle) * speed);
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
    if (input.menu && this.state !== 'address') {
      this.goToMenu();
      return;
    }
    if (this.state === 'won') {
      if (input.confirm) this.nextLevelOrReplay();
      this.animatePlayer(dt);
      return;
    }

    this.updateHop(dt);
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

  goToMenu() {
    this.scene.start('MenuScene', { levelIndex: this.levelIndex });
  }

  hasNextLevel() {
    return this.levelIndex + 1 < LEVELS.length;
  }

  nextLevelOrReplay() {
    if (this.hasNextLevel()) this.scene.restart({ levelIndex: this.levelIndex + 1 });
    else this.restartHole();
  }

  updateWalking(input) {
    if (this.mode === 'hopIn' || this.mode === 'hopOut') return; // busy hopping

    if (this.mode === 'foot') {
      this.player.setVelocityX(0);
      // Any move or jump on foot: hop into the buggy first.
      if ((input.moveX !== 0 || input.jump) && this.playerOnGround) this.startHopIn();
      else if (input.lineUp && this.canHitBall()) this.enterAddress();
      return;
    }

    // Driving the buggy.
    const speed = input.moveX * TUNING.buggySpeed * PER_FRAME;
    if (input.jump && this.playerOnGround) {
      this.sfx.play('jump');
      this.player.setVelocity(speed, -TUNING.buggyJump * PER_FRAME);
    } else if (this.playerOnGround) {
      // Drive along the ground, following its slope up or down instead of flying off the top.
      const n = this.groundNormal;
      this.player.setVelocity(-n.y * speed, n.x * speed);
    } else {
      this.player.setVelocityX(speed);
    }

    if (this.playerOnGround) this.lastSafeSpot = { x: this.player.x, y: this.player.y };

    // Press E (or X on a controller) next to the ball: hop out and line up a shot.
    if (input.lineUp && this.canHitBall()) this.startHopOut(() => this.enterAddress());
  }

  enterAddress() {
    if (!this.canHitBall()) return;
    this.state = 'address';
    this.player.setVelocity(0, 0);
    this.aimAngle = this.ball.x >= this.player.x ? -Math.PI / 4 : (-3 * Math.PI) / 4;
  }

  updateAddress(input, dt) {
    if (this.playerOnGround) this.player.setVelocity(0, 0);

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
    const v = this.ball.body.velocity;
    const speed = Math.hypot(v.x, v.y) / PER_FRAME; // pixels per second

    if (this.ballOnGround && speed > 0) {
      // Rolling friction on the ground. Gravity still pulls it down slopes, so it keeps rolling downhill.
      const slowed = Math.max(0, speed * Math.pow(TUNING.rollKeepPerSecond, dt) - TUNING.rollBrake * dt);
      this.ball.setVelocity(v.x * slowed / speed, v.y * slowed / speed);
    }

    // In the cup and slow enough? It's in!
    if (this.holeZone && Phaser.Geom.Rectangle.Contains(this.holeZone, this.ball.x, this.ball.y) &&
        speed < 400) {
      this.sinkBall();
      return;
    }

    // Count how long the ball has been nearly still. After a moment it's at rest.
    if (this.ballOnGround && speed < 12) this.restTimer += dt;
    else this.restTimer = 0;

    if (this.restTimer > 0.25) {
      this.ball.setVelocity(0, 0);
      this.ball.setAngularVelocity(0);
      this.ball.setStatic(true);
      this.ballResting = true;
      this.lastBallSpot = { x: this.ball.x, y: this.ball.y };
      this.followCamera(this.player);
    }
  }

  checkOutOfBounds() {
    if (this.ball.y > this.worldHeight + 40) {
      this.strokes += 1; // penalty stroke
      this.ball.setStatic(true);
      this.ball.setPosition(this.lastBallSpot.x, this.lastBallSpot.y);
      this.ballResting = true;
      this.followCamera(this.player);
      this.flashMessage('Out of bounds! +1 stroke');
      this.sfx.play('out');
      this.updateHud();
    }
    if (this.player.y > this.worldHeight + 40) {
      this.player.setPosition(this.lastSafeSpot.x, this.lastSafeSpot.y - 4);
      this.player.setVelocity(0, 0);
    }
  }

  sinkBall() {
    this.state = 'won';
    this.ball.setStatic(true);
    this.player.setVelocity(0, 0);
    this.aimGraphics.clear();
    this.prompt.setText('');

    const diff = this.strokes - this.level.par;
    const names = { '-3': 'Albatross!', '-2': 'Eagle!', '-1': 'Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Double bogey' };
    const name = this.strokes === 1 ? 'Hole in one!' : names[diff] || (diff > 0 ? `+${diff}` : `${diff}`);

    this.sfx.play('cup');
    const best = Save.getBest(this.levelIndex);
    const newBest = Save.recordScore(this.levelIndex, this.strokes);
    const bestLine = newBest ? (best === null ? 'First clear!' : `New best! (was ${best})`) : `Best: ${best}`;

    const { width, height } = this.scale;
    const ui = (obj) => obj.setScrollFactor(0).setDepth(21);
    ui(this.add.rectangle(width / 2, height / 2 + 10, 460, 290, 0x000000, 0.75)).setDepth(20);
    ui(this.add.text(width / 2, height / 2 - 85, name, { fontSize: '40px', color: '#ffd23f', fontStyle: 'bold' }).setOrigin(0.5));
    ui(this.add.text(width / 2, height / 2 - 35,
      `${this.strokes} ${this.strokes === 1 ? 'stroke' : 'strokes'} (par ${this.level.par})\n${bestLine}`,
      { fontSize: '20px', color: '#ffffff', align: 'center' }).setOrigin(0.5));

    // Buttons you can click or tap. The keys for them are shown on each one.
    const device = this.controls.device;
    const keys = {
      keyboard: { go: 'Space', again: 'R', menu: 'Esc' },
      gamepad: { go: 'A', again: 'Back', menu: 'Start' },
      touch: { go: '', again: '', menu: '' },
    }[device];
    const label = (text, key) => (key ? `${text} (${key})` : text);
    const buttons = [
      [this.hasNextLevel() ? label('Next hole', keys.go) : label('Play again', keys.go), () => this.nextLevelOrReplay()],
      ...(this.hasNextLevel() ? [[label('Play again', keys.again), () => this.restartHole()]] : []),
      [label('Menu', keys.menu), () => this.goToMenu()],
    ];
    buttons.forEach(([text, action], i) => {
      const y = height / 2 + 30 + i * 40;
      const box = ui(this.add.rectangle(width / 2, y, 260, 34, 0xffffff, 0.15).setStrokeStyle(2, 0xffffff, 0.6));
      ui(this.add.text(width / 2, y, text, { fontSize: '18px', color: '#ffffff' }).setOrigin(0.5));
      box.setInteractive({ useHandCursor: true }).on('pointerdown', action);
      box.isTouchButton = true;
    });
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
    const gravity = TUNING.gravity;
    g.fillStyle(COLORS.aim, 0.9);
    for (let i = 1; i <= 12; i++) {
      const t = i * 0.05;
      g.fillCircle(this.ball.x + vx * t, this.ball.y + vy * t + 0.5 * gravity * t * t, 3 - i * 0.15);
    }

    // Power meter above the player.
    const x = this.player.body.position.x - 30;
    const y = this.player.body.position.y - 40;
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

  updatePrompt() {
    // Hints for whichever device was used last.
    const hints = {
      keyboard: {
        swing: 'Let go of SPACE to swing!',
        address: '←/→ aim   hold SPACE for power   E to step away',
        ready: 'Press E to line up a shot, or click and drag back to aim with the mouse',
        walk: 'Drive to your ball (A/D or ←/→, jump with SPACE/W/↑)',
      },
      gamepad: {
        swing: 'Let go of A to swing!',
        address: 'Point the stick to aim   hold A for power   B to step away',
        ready: 'Press X to line up a shot',
        walk: 'Drive to your ball (stick or d-pad, A to jump)',
      },
      touch: {
        swing: '',
        address: '',
        ready: 'Drag back from anywhere to aim, let go to hit',
        walk: 'Drive to your ball with ◀ ▶ and JUMP',
      },
    }[this.controls.device];

    let text = hints.walk;
    if (this.mode === 'hopIn' || this.mode === 'hopOut') text = '';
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

// Options shared by every piece of the level that doesn't move.
function levelBodyOptions() {
  return { isStatic: true, friction: 0.6, restitution: 0, collisionFilter: { category: CATEGORY.level } };
}

// Turns a grid of solid tiles into big rectangles: first join tiles along each row,
// then stack rows that line up exactly. Returns [{ col, row, width, height }] in tiles.
function mergeSolidTiles(solid) {
  const rows = solid.length;
  const used = solid.map((line) => line.map(() => false));
  const blocks = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < solid[row].length; col++) {
      if (!solid[row][col] || used[row][col]) continue;
      let width = 0;
      while (col + width < solid[row].length && solid[row][col + width] && !used[row][col + width]) width++;
      let height = 1;
      const rowFits = (r) => {
        for (let c = col; c < col + width; c++) if (!solid[r][c] || used[r][c]) return false;
        // Only stack if the row below is the same length, so no ledge gets hidden inside a block.
        const leftEdge = col === 0 || !solid[r][col - 1] || used[r][col - 1];
        const rightEdge = col + width >= solid[r].length || !solid[r][col + width];
        return leftEdge && rightEdge;
      };
      while (row + height < rows && rowFits(row + height)) height++;
      for (let r = row; r < row + height; r++) for (let c = col; c < col + width; c++) used[r][c] = true;
      blocks.push({ col, row, width, height });
    }
  }
  return blocks;
}
