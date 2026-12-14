// Controls.js
// Reads the keyboard, a game controller and the on-screen touch buttons,
// and turns them all into one simple set of actions for the game to use.
// The game never asks "is the A key down?", it asks "does the player want to move left?".

// Standard controller button numbers (Xbox names; PlayStation in brackets).
const PAD = {
  A: 0,      // (Cross)    jump / hold for power
  B: 1,      // (Circle)   step away from the ball
  X: 2,      // (Square)   line up a shot
  Y: 3,      // (Triangle) line up a shot
  BACK: 8,   // (Share)    restart the hole
  START: 9,  // (Options)  back to the menu
  LEFT: 14,  // d-pad
  RIGHT: 15, // d-pad
};

class Controls {
  constructor(scene) {
    this.scene = scene;
    this.keys = scene.input.keyboard.addKeys('W,A,D,UP,LEFT,RIGHT,SPACE,ENTER,E,ESC,R');
    this.padWasDown = {};
    this.touch = { left: false, right: false, jumpQueued: false };

    // Which device was used last. The hints on screen change to match it.
    this.device = scene.sys.game.device.input.touch ? 'touch' : 'keyboard';
    scene.input.keyboard.on('keydown', () => { this.device = 'keyboard'; });
    scene.input.on('pointerdown', (pointer) => { this.device = pointer.wasTouch ? 'touch' : 'keyboard'; });

    if (scene.sys.game.device.input.touch) this.createTouchButtons();
  }

  // Call once per frame. Returns what the player wants to do right now.
  read() {
    const k = this.keys;
    const JustDown = Phaser.Input.Keyboard.JustDown;
    const pad = this.getPad();

    const state = {
      moveX: 0,           // -1 left, 0 still, 1 right
      jump: false,        // pressed this frame
      lineUp: false,      // pressed this frame (E, or X/Y on a controller)
      stepAway: false,    // pressed this frame (Esc, or B)
      swingPressed: false,
      swingHeld: false,
      swingReleased: false,
      aimTurn: 0,         // -1 or 1 to turn the aim arrow
      aimAngle: null,     // set when the controller stick points somewhere
      restart: false,
      menu: false,        // pressed this frame (Esc, or Start)
      confirm: false,     // pressed this frame (Space, Enter, or A)
    };

    // ----- Keyboard -----
    const left = k.LEFT.isDown || k.A.isDown;
    const right = k.RIGHT.isDown || k.D.isDown;
    if (left) state.moveX -= 1;
    if (right) state.moveX += 1;
    state.aimTurn = state.moveX;
    const space = JustDown(k.SPACE);
    state.jump = space || JustDown(k.UP) || JustDown(k.W);
    state.swingPressed = space;
    state.swingHeld = k.SPACE.isDown;
    state.swingReleased = Phaser.Input.Keyboard.JustUp(k.SPACE);
    state.lineUp = JustDown(k.E);
    const esc = JustDown(k.ESC);
    state.stepAway = esc;
    state.menu = esc;
    state.confirm = space || JustDown(k.ENTER);
    state.restart = JustDown(k.R);

    // ----- Controller -----
    if (pad) {
      const stickX = pad.leftStick.x;
      const stickY = pad.leftStick.y;
      const dpadLeft = this.padHeld(pad, PAD.LEFT);
      const dpadRight = this.padHeld(pad, PAD.RIGHT);
      let padMove = 0;
      if (dpadLeft || stickX < -0.4) padMove = -1;
      if (dpadRight || stickX > 0.4) padMove = 1;
      if (padMove !== 0) state.moveX = padMove;
      if (dpadLeft) state.aimTurn = -1;
      if (dpadRight) state.aimTurn = 1;

      // Point the stick to aim. Only upwards or flat shots are allowed.
      if (Math.hypot(stickX, stickY) > 0.5) {
        state.aimAngle = Phaser.Math.Clamp(Math.atan2(Math.min(stickY, 0), stickX), -Math.PI, 0);
      }

      const aPressed = this.padPressed(pad, PAD.A);
      state.jump = state.jump || aPressed;
      state.swingPressed = state.swingPressed || aPressed;
      state.swingHeld = state.swingHeld || this.padHeld(pad, PAD.A);
      state.swingReleased = state.swingReleased || this.padReleased(pad, PAD.A);
      state.lineUp = state.lineUp || this.padPressed(pad, PAD.X) || this.padPressed(pad, PAD.Y);
      state.stepAway = state.stepAway || this.padPressed(pad, PAD.B);
      state.restart = state.restart || this.padPressed(pad, PAD.BACK);
      state.menu = state.menu || this.padPressed(pad, PAD.START);
      state.confirm = state.confirm || aPressed;

      if (pad.buttons.some((b) => b.pressed) || Math.hypot(stickX, stickY) > 0.4) this.device = 'gamepad';
      this.rememberPad(pad);
    }

    // ----- Touch buttons -----
    if (this.touch.left) state.moveX = -1;
    if (this.touch.right) state.moveX = 1;
    if (this.touch.jumpQueued) {
      state.jump = true;
      this.touch.jumpQueued = false;
    }

    return state;
  }

  // ----- Controller helpers -----

  getPad() {
    const gamepads = this.scene.input.gamepad;
    if (!gamepads || gamepads.total === 0) return null;
    return gamepads.getPad(0);
  }

  padHeld(pad, index) {
    return !!(pad.buttons[index] && pad.buttons[index].pressed);
  }

  padPressed(pad, index) {
    return this.padHeld(pad, index) && !this.padWasDown[index];
  }

  padReleased(pad, index) {
    return !this.padHeld(pad, index) && !!this.padWasDown[index];
  }

  rememberPad(pad) {
    pad.buttons.forEach((button, index) => { this.padWasDown[index] = button.pressed; });
  }

  // ----- On-screen buttons for phones and tablets -----

  createTouchButtons() {
    const { width, height } = this.scene.scale;
    const y = height - 70;
    this.makeButton(80, y, '◀', (down) => { this.touch.left = down; });
    this.makeButton(190, y, '▶', (down) => { this.touch.right = down; });
    this.makeButton(width - 80, y, 'JUMP', (down) => { if (down) this.touch.jumpQueued = true; });
    this.makeButton(width - 40, 40, '↺', (down) => { if (down) this.scene.restartHole(); }, 26);
    this.makeButton(width - 100, 40, '☰', (down) => { if (down) this.scene.goToMenu(); }, 26);
  }

  makeButton(x, y, label, onChange, radius = 46) {
    const button = this.scene.add.circle(x, y, radius, 0x000000, 0.35)
      .setStrokeStyle(3, 0xffffff, 0.7)
      .setScrollFactor(0)
      .setDepth(30)
      .setInteractive();
    button.isTouchButton = true; // so the game knows not to start a shot from this touch
    this.scene.add.text(x, y, label, { fontSize: radius > 30 ? '24px' : '20px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(31);

    button.on('pointerdown', () => onChange(true));
    button.on('pointerup', () => onChange(false));
    button.on('pointerout', () => onChange(false));
  }
}
