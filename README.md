# Golf Platformer

A 2D browser platformer where you run and jump to your golf ball and line up the next shot. Fewer strokes means a better score.

## Play it

1. Download or clone this repository.
2. Double-click `index.html`. It opens in your browser and nothing needs installing.

## Controls

Keyboard and mouse, a controller, and touch screens all work. The hints at the bottom of the screen change to match whatever you used last.

| Action | Keyboard / mouse | Controller | Touch |
| --- | --- | --- | --- |
| Run | A / D or ← / → | Left stick or d-pad | ◀ ▶ buttons |
| Jump | Space, W or ↑ | A (Cross) | JUMP button |
| Line up a shot (next to the ball) | E | X or Y (Square or Triangle) | |
| Aim | ← / → while lined up | Point the left stick | |
| Swing | Hold Space for the power meter, let go to hit | Hold A, let go to hit | |
| Stop lining up | E or Esc | B (Circle) | |
| Slingshot shot (next to the ball) | Click, drag back, let go | | Drag back from anywhere, let go |
| Restart the hole | R | Back (Share) | ↺ button |

A controller shows up once you press any button on it, which is a browser rule.

Hitting the ball into a pit costs a penalty stroke and puts it back where it was.

The orange gate blocks the hole until you hit the red target with your ball.

## How the code is laid out

| File | What it does |
| --- | --- |
| `index.html` | The web page. Loads the files below in order. |
| `src/main.js` | Starts Phaser: screen size, gravity, which scene to run. |
| `src/levels.js` | The levels, drawn as text. `#` ground, `P` player, `B` ball, `H` hole, `S` switch target, `D` door. |
| `src/Controls.js` | Reads keyboard, controller and touch, and turns them into actions like "jump" or "aim". |
| `src/GameScene.js` | All the gameplay: movement, aiming, the ball, scoring. |
| `lib/` | The [Phaser](https://phaser.io) game framework (v4.3.0, MIT licence). |

## Easy things to try

- Change the numbers in `TUNING` at the top of `src/GameScene.js` (jump height, ball bounce, shot power) and refresh the page.
- Edit the map in `src/levels.js` to move platforms or the hole. Keep every row the same length.
- Set `debug: true` in `src/main.js` to see the collision boxes.
