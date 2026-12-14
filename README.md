# Golf Platformer

A 2D browser platformer where you drive a golf buggy to your golf ball and line up the next shot. Fewer strokes means a better score.

## Play it

Play the latest version at **https://battlejaxx.github.io/Golf-Platformer/**. It updates a minute or two after each merge.

You can also double-click `index.html`, but browsers block loading art files that way, so you get the grey box version.

## Controls

Keyboard and mouse, a controller, and touch screens all work. The hints at the bottom of the screen change to match whatever you used last.

| Action | Keyboard / mouse | Controller | Touch |
| --- | --- | --- | --- |
| Drive (hops into the buggy) | A / D or ← / → | Left stick or d-pad | ◀ ▶ buttons |
| Jump | Space, W or ↑ | A (Cross) | JUMP button |
| Hop out and line up a shot (next to the ball) | E | X or Y (Square or Triangle) | |
| Aim | ← / → while lined up | Point the left stick | |
| Swing | Hold Space for the power meter, let go to hit | Hold A, let go to hit | |
| Stop lining up | E or Esc | B (Circle) | |
| Slingshot shot (next to the ball) | Click, drag back, let go | | Drag back from anywhere, let go |
| Restart the hole | R | Back (Share) | ↺ button |
| Back to the menu | Esc | Start (Options) | ☰ button |
| Sound on/off (menu) | M | | Tap "Sound" |

A controller shows up once you press any button on it, which is a browser rule.

Hitting the ball into a pit costs a penalty stroke and puts it back where it was.

The orange gate blocks the hole until you hit the red target with your ball.

Your best score for each hole is saved in your browser and shown on the menu.

## How the code is laid out

| File | What it does |
| --- | --- |
| `index.html` | The web page. Loads the files below in order. |
| `src/main.js` | Starts Phaser: screen size, gravity, which scenes to run. |
| `src/BootScene.js` | Loads the art and Tiled levels, then shows the menu. |
| `src/MenuScene.js` | Title screen and level select, with each hole's best score. |
| `src/Save.js` | Saves best scores and the sound setting in the browser. |
| `src/Sfx.js` | Sound effects, made in code for now (swing, bounce, cup, switch...). |
| `src/assets.js` | The list of art files, and the golfer's animation rows and frame counts. |
| `src/LevelData.js` | Reads a Tiled map or a text map into one shape the game builds from. |
| `src/levels.js` | The list of levels: a Tiled file each, plus a text map backup. `#` ground, `/` `\` and `a`-`d` slopes, `P` player, `B` ball, `H` hole, `S` switch target, `D` door. |
| `src/Controls.js` | Reads keyboard, controller and touch, and turns them into actions like "jump" or "aim". |
| `src/GameScene.js` | All the gameplay: movement, aiming, the ball, scoring. |
| `levels/` | Tiled maps (JSON). Open `level-01.json` in Tiled to see how one is set up. |
| `assets/` | Art. `assets/tiles/tiles.png` is a placeholder tileset to paint over. |
| `lib/` | The [Phaser](https://phaser.io) game framework (v4.3.0, MIT licence), using its Matter physics for slopes and bounces. |

## Easy things to try

- Change the numbers in `TUNING` at the top of `src/GameScene.js` (jump height, ball bounce, shot power) and refresh the page.
- Edit the map in `src/levels.js` to move platforms or the hole. Keep every row the same length.
- Set `debug: true` in `src/main.js` to see the collision shapes.

## Adding art

Follow the art and level spec. Drop a file in with the right name and it appears in the game. Anything missing is drawn as a grey box. If your golfer's animations have different frame counts, change `GOLFER_ANIMS` in `src/assets.js`.
