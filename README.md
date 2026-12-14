# Golf Platformer

A 2D browser platformer where you run and jump to your golf ball and line up the next shot. Fewer strokes means a better score.

## Play it

1. Download or clone this repository.
2. Double-click `index.html`. It opens in your browser and nothing needs installing.

## Controls (keyboard and mouse for now)

| Action | Keys |
| --- | --- |
| Run | A / D or ← / → |
| Jump | Space, W or ↑ |
| Line up a shot (next to the ball) | E |
| Aim | ← / → while lined up |
| Swing | Hold Space to start the power meter, let go to hit |
| Stop lining up | E or Esc |
| Mouse shot (next to the ball) | Click, drag back like a slingshot, let go |
| Restart the hole | R |

Hitting the ball into a pit costs a penalty stroke and puts it back where it was.

## How the code is laid out

| File | What it does |
| --- | --- |
| `index.html` | The web page. Loads the files below in order. |
| `src/main.js` | Starts Phaser: screen size, gravity, which scene to run. |
| `src/levels.js` | The levels, drawn as text. `#` is ground, `P` player, `B` ball, `H` hole. |
| `src/GameScene.js` | All the gameplay: movement, aiming, the ball, scoring. |
| `lib/` | The [Phaser](https://phaser.io) game framework (v4.3.0, MIT licence). |

## Easy things to try

- Change the numbers in `TUNING` at the top of `src/GameScene.js` (jump height, ball bounce, shot power) and refresh the page.
- Edit the map in `src/levels.js` to move platforms or the hole. Keep every row the same length.
- Set `debug: true` in `src/main.js` to see the collision boxes.
