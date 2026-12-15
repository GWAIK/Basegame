# Cacophobia

A browser game built with TypeScript, Vite, and PixiJS: a first-person cinematic view with camera look, Ink dialogue, and scenes described in plain JSON files.

The project is split in two:

- `content/` holds images, sound, levels, and dialogue. Artists and writers work here and never need to open `src/`.
- `src/` holds the engine. Programmers work here.

## Install and run

```bash
npm install
npm run dev              # game at /
npm run builder          # dialogue editor at /builder.html
```

Open the URL Vite prints (usually `http://localhost:5173`). Saving any file in `content/` reloads the page. The dialogue builder lives in `src/dialogue-builder/` and saves into `content/story/` and each chapter's `story/` folder.

## Build

```bash
npm run build     # type-checks, then writes the game to dist/
npm run preview   # serves dist/ locally
```

`dist/` uses relative URLs, so it runs from any folder: itch.io, GitHub Pages, or an unzipped folder. For itch.io, zip the contents of `dist/` (with `index.html` at the root of the zip) and upload it as an HTML project.

## Content

```text
content/
  chapters/
    chapter-1/
      chapter.json        level order, and what each level needs before it opens
      levels/
        level-0/
          level.json      scenes, ambience, and interactions
          day-study.webp  art only this level uses
        level-1/
      story/
        level-1.ink       this chapter's knots, one file per level
  levels-utility/         levels outside any chapter: the menu, test benches
    menu/
    level-sandbox-lock/
  story/
    story.ink             global VAR lines, and INCLUDE session.ink
    session.ink           knots the engine calls for every chapter (empty for now), written by hand
  shared/                 art and sound used by more than one level
    backgrounds/
    audio/
    portraits/
    ui/
  schemas/                editor autocomplete for the JSON files
```

Everything here is found automatically. A new chapter is a folder with a `chapter.json`, a new level is a folder with a `level.json`, and a new `.ink` file in a chapter's `story/` folder is included by itself. No code change, and nothing to register. Pictures and sounds go in `shared/` when another level uses them too.

A level inside a chapter has a full id made of both folder names: `chapter-1/level-2`. A level in `content/levels-utility` keeps its folder name: `menu`.

Images can be PNG, JPG, or WEBP. An animated WebP loops by itself at the timing stored in the file, including in Safari. Sound files can be MP3, OGG, WAV, or M4A.

### Add a scene

Put the image in `content/shared/backgrounds/`, then add an entry to `scenes` in `level.json`:

```json
{
  "$schema": "../../../../schemas/level.schema.json",
  "name": "Level 1",
  "startScene": "hana",
  "scenes": {
    "hana": {
      "name": "Hana",
      "fit": "contain",
      "background": "/shared/backgrounds/hana.webp"
    },
    "test": {
      "name": "Test",
      "fit": "cover",
      "background": "/shared/backgrounds/BG1_test.webp",
      "ambience": { "file": "/shared/audio/room.wav", "volume": 0.65 },
      "characters": [
        { "image": "/shared/characters/ticket.webp", "x": 640, "y": 300, "scale": 0.45 }
      ],
      "triggers": [
        {
          "id": "ticket",
          "x": 640,
          "y": 300,
          "width": 864,
          "height": 486,
          "actions": [
            { "sound": "/shared/audio/click.wav" },
            { "dialogue": "ch1_level1_stairwell" },
            { "shake": { "intensity": 8, "duration": 280 } },
            { "go": "hana" }
          ]
        }
      ]
    }
  }
}
```

| Field | Effect |
| --- | --- |
| `startScene` | Scene opened when the level starts. Defaults to the first one |
| `name` | Label in the editor dock |
| `timer` | `countdown` is the one-minute clock, the default in a chapter. `racing` is the huge red clock. `none` hides it, the default in `content/levels-utility` |
| `ambience` | Looping background sound. On a scene, it replaces the level's ambience |
| `fit` | `cover` fills the screen and crops the edges. `contain` shows the whole image, with bars around it |
| `background` | Image path. Leave it out for a dark placeholder |
| `characters` | Images placed on the background |
| `dialogue` | Ink knot played when the scene opens, before `onEnter` |
| `onEnter` | Actions run when the scene opens |
| `look` | `false` holds the camera still. The menu uses this |
| `texts` | Lines drawn on the scene. They are not clickable |
| `triggers` | Click boxes. A `label` draws a button. Without one, the box stays invisible |

A path starting with `/` starts from `content/`. Shared files use that form: `/shared/backgrounds/hallway.webp`. Several levels can point at the same file. A path without `/` stays inside the level folder, for something only that level uses.

The `$schema` line gives autocomplete and inline errors in Cursor and VS Code.

### New level

Add `content/chapters/chapter-1/levels/level-4/level.json`, then add `{ "id": "level-4" }` to `levels` in that chapter's `chapter.json`. Point its scenes at the files in `shared/`. The editor dock lists it on the next reload. The red box warns about a level folder missing from `chapter.json`, and about an entry with no folder.

### Chapters

```json
{
  "$schema": "../../schemas/chapter.schema.json",
  "name": "One Minute",
  "levels": [
    { "id": "level-0" },
    {
      "id": "level-1",
      "gates": [
        { "requires": { "item.wireless-mouse": true }, "message": "Try buying something in the shop first." }
      ]
    }
  ]
}
```

Start Focus opens the current chapter's level for the day: each finished focus day moves one step down `levels`, and the last level repeats. Before opening it, the `gates` run in order. The first one whose `requires` fails shows its `message` instead, so buying the item it asks for is what moves the story on.

The first time Start Focus opens a chapter, a title card shows "Chapter 1" and `name` on black. A click or Enter skips it.

A new chapter is `content/chapters/chapter-2/` with its own `chapter.json`, `levels/`, and `story/`. `{ "chapter": "chapter-2" }` in any action list makes it the current chapter. Each chapter counts its own days, in `day.chapter-2`.

### Game state and requires

Everything the player has done is kept in one place, the game state, as keys and values:

| Key | Value |
| --- | --- |
| `item.<shop id>` | `true` once that shop item is bought |
| `coins` | The wallet |
| `day.<chapter>` | Finished focus days in that chapter |
| `chapter` | The current chapter, such as `chapter-1` |
| `shop.unlocked` | `true` after the first finished day |
| `lock.<level id>/<lock id>` | `true` once that lock is solved, such as `lock.chapter-1/level-3/door` |
| `trigger.<level id>/<scene>/<trigger>` | `true` once that one-time trigger ran |
| any Ink `VAR` name | That Ink fact, kept in step both ways |

A trigger with `requires` only shows while every test passes, and appears as soon as they do. Chapter `gates` use the same tests:

```json
{
  "id": "drawer",
  "requires": { "lock.chapter-1/level-3/door": true, "reply": "surprised", "calls": { ">=": 2 } },
  "actions": [{ "set": { "found_key": true } }, { "dialogue": "ch1_level3_key" }]
}
```

A plain value means equal. An object holds one comparison: `==`, `!=`, `>`, `>=`, `<`, `<=`. A key that was never set reads as `false`, `0`, or `""`.

`{ "set": { "found_key": true } }` writes keys. A key that is an Ink `VAR` changes in Ink too. Ink can also read an engine key when a `VAR` with the same name in underscores exists: `VAR item_wireless_mouse = false` follows the purchase.

The state lasts until the page reloads, like before. `game.state.snapshot()` and `restore()` are what a save will use. The editor dock's State tab shows and edits it.

### Menu

The game opens `content/levels-utility/menu` when that folder exists. It is a normal level. The title is a `texts` line, and Play, Settings, and Quit are triggers with a `label`. Settings is another scene in the same level, with Fullscreen, a Back button, and a smaller Dev mode button. Fullscreen uses `{ "fullscreen": true }` and the button reads On or Off. Escape leaves fullscreen as well. Start Focus uses `{ "focus": true }`, Shop uses `{ "shop": true }`. Quit uses `{ "quit": true }`. Dev mode uses `{ "dev": true }` and opens the editor dock, including in a published build. Change the words, positions, and sounds in that `level.json`.

### Sound and clicks

`ambience` on the level loops under every scene. A scene with its own `ambience` replaces it until the player leaves. `volume` goes from 0 to 1.

`onEnter` and each trigger `actions` list run in order:

| Action | Effect |
| --- | --- |
| `{ "sound": "/shared/audio/click.wav" }` | Plays once, at `volume` if set. Does not wait |
| `{ "dialogue": "ch1_level1_stairwell" }` | Plays that Ink knot and waits until it closes |
| `{ "go": "hana" }` | Opens that scene in the same level, then stops the list |
| `{ "level": "level-1" }` | Opens that level of the same chapter, then stops the list. A full id leaves the chapter: `chapter-2/level-0`, `menu` |
| `{ "set": { "door_open": true } }` | Writes into the game state. See Game state and requires |
| `{ "chapter": "chapter-2" }` | Makes that chapter the current one for the next Start Focus |
| `{ "focus": true }` | Title card the first time, the one-minute picker, then the chapter's level for the day |
| `{ "shop": true }` | Opens the shop |
| `{ "quit": true }` | Tries to close the window. If the tab stays open, a line asks the player to close it |
| `{ "dev": true }` | Shows or hides the editor dock (same as Shift+F6) |
| `{ "fullscreen": true }` | Fills the screen, or returns to the window. The button label follows |
| `{ "shake": true }` | Shakes the camera. An object can set `intensity` and `duration` |
| `{ "lock": "door" }` | Opens that combination lock of the level, then stops the list. A solved lock does nothing |

A trigger's `x` and `y` are its center, in pixels of the background, same as a character. `width` and `height` are the clickable size. A `label` draws that word as a button. Without a label the box is invisible. The pointer changes over it.

The boxes are drawn by one component, `Triggers`. A scene parents it and sets what a click does. The same component can be used on any scene.

With dev mode on, Triggers → Show boxes draws every box. Click one to select it: drag the box to move it, drag a white handle to resize it. Values shows `id`, `x`, `y`, `width`, and `height`. Copy values puts that line on the clipboard so it can replace the trigger in `level.json`. While the boxes are shown, a click edits instead of running the action. Dev mode is on during local development. In a published build, Settings → Dev mode turns it on.

The browser stays silent until the first click or key press. The ambience and any sound requested before that start on that gesture. The editor dock's Play tab has a Master slider for the whole mix.

### Combination locks

A lock is a panel of wheels the player turns with clicks until they match a code. Declare it under `locks` in `level.json`, then open it from a trigger:

```json
"locks": {
  "door": {
    "title": "Door lock",
    "values": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    "combination": [2, 4, 0, 7],
    "panel": "/shared/ui/lock-panel.webp",
    "sounds": {
      "change": { "file": "/shared/audio/lock-tick.wav", "volume": 0.7 },
      "solve": { "file": "/shared/audio/lock-unlock.wav", "volume": 0.9 }
    },
    "onSolved": [{ "go": "open" }]
  }
}
```

```json
{ "id": "door-lock", "once": false, "x": 990, "y": 830, "width": 170, "height": 260, "actions": [{ "lock": "door" }] }
```

| Field | Effect |
| --- | --- |
| `values` | What every wheel cycles through, in order. Text or numbers |
| `combination` | One value per wheel. Its length is the number of wheels, up to 6 |
| `start` | Values shown the first time. Defaults to the first value on every wheel |
| `title` | Line at the top of the panel |
| `panel` | Backdrop image. Without it, a plain plate is drawn |
| `sounds` | `change`, `solve`, `open`, `close`. One left out uses the default in `src/lock/LockConfig.ts`. `null` keeps it silent |
| `onSolved` | Actions run once the solved panel has closed |

Each arrow turns its wheel one step, and a click on a wheel turns it forward. The close button leaves at any time, and the wheels stay where they were for the next visit. Once the code matches, the panel shows Unlocked, closes, and that lock never opens again: triggers that open it disappear. The opening trigger needs `"once": false`, or it would vanish the first time the player leaves.

Code can listen too: `game.events.on('lock:solved', ({ levelId, lockId }) => …)`. `lock:open` and `lock:close` exist as well. Solved locks and wheel positions last until the page reloads, like the rest of the progression.

`content/levels-utility/level-sandbox-lock` is a test bench for this. In development, `http://localhost:5173/?level=level-sandbox-lock` opens it directly. `?level=chapter-1/level-3` opens a chapter level the same way. The scene tools have Reset locks under Locks.

### Place a character

`x` and `y` are the center of the character, in pixels of the background image: open the background in an image editor and read the coordinates of the spot. The character stays on that spot at any window size. `scale` is relative to the background, `1` keeps the image's own size.

Transparent margins around an animated character are trimmed when it loads, so a 1920×1080 export with a small character in the middle is fine. Backgrounds are never trimmed, so their pixel coordinates stay exact.

### Write dialogue

Dialogues are Ink. Prefer the **Dialogue Builder** in this repo (`src/dialogue-builder/`): a visual editor with no manual Ink typing. It writes `.ink` into `content/story/` and each chapter's `story/` folder. The on-screen panel stays the game's dialogue box (bottom line, red choice list).

```text
content/story/
  story.ink                 global VAR lines, and INCLUDE session.ink
  session.ink               knots the engine calls for every chapter, written by hand
content/chapters/chapter-1/story/
  level-1.ink               knots for chapter 1, level 1
  level-3.ink               knots for chapter 1, level 3
```

Every `.ink` file in a chapter's `story/` folder is included by itself: no `INCLUDE` line to write. One story is compiled for the whole game, so knot names must be unique across chapters. Builder knots are prefixed by chapter and level, so `=== ch1_level1_stairwell ===` is `{ "dialogue": "ch1_level1_stairwell" }`.

```ink
=== ch1_level1_intro ===
Lucy: I should probably finish this before midnight.
Unknown: Are you still there? # sound: shared/audio/whisper.wav
Lucy: ...Yeah.
-> END
```

`Name: line` sets the speaker. A line without that prefix is narration. A tag gives the game an order: `# sound: shared/audio/whisper.wav`, `# shake`, `# event: surprised`, `# go: hana`, `# level: level-2` (same chapter, or a full id), `# quit`. Paths in `# sound` start under `content/` (same as level JSON without the leading slash). A choice is a line starting with `*`. The words in brackets are the reply on screen; what follows is said once it is picked. `# event: name` is the name the game receives. Click, Space, or Enter advances. Arrows move the highlight, Enter picks it, and so does a click. Escape closes. `# go`, `# level`, and `# quit` close the dialogue and then change scene, change level, or ask to quit.

A fact set with `~ reply = "surprised"` stays true for the rest of the game, so a later knot can test it.

#### Dialogue Builder

```bash
npm run builder          # opens /builder.html
# or, with the game already running:
# open http://localhost:5173/builder.html
# Editor dock (Shift+F6) → Builder
```

1. Edit the story in the builder (facts, chapters, levels, knots, lines, choices, commands, conditions).
2. Click **Save to game**. That writes `content/story/story.ink` and `content/chapters/chapter-N/story/level-M.ink` and the game reloads. It never writes `session.ink`.
3. Point the scene or trigger at the knot: `{ "dialogue": "ch1_level1_stairwell" }`.
4. Sound tags must name files that exist under `content/` (for example `shared/audio/whisper.wav`). Scene tags must name a scene of the current level, level tags a level of the same chapter or a full id.

A story saved in the builder before chapters existed opens in chapter 1. Its knots keep their suffix and gain the chapter prefix: `level1_caught` becomes `ch1_level1_caught`.

Save to game replaces each level file with what the builder holds. A knot written by hand in that file and missing from the builder is lost, so write it in the builder, or in a file of its own in the chapter's `story/` folder.

**Download .ink** is a backup only. Day-to-day writing uses **Save to game**.

### When something is wrong

Mistakes in content do not crash the game. In development, a red box lists each one with its file and field, for example a typo in a field name, a missing image, or a dialogue id that does not exist. A missing image is replaced by a placeholder.

File names are case-sensitive on itch.io. `Hana.webp` and `hana.webp` are different files there, even if your computer treats them as the same. The red box warns about this.

## Chapter Reboot

`content/chapters/chapter-reboot/` is the chapter a new game starts on (`START_CHAPTER` in `src/progression/Progression.ts`). Chapter 1 is still there; switch to it from the editor dock, State tab.

It must look like a real Pomodoro app until Iris notices the player, so `chapter.json` sets `"titleCard": false`.

Iris is a student who sat down for one session on Oct 31, 2019 and never got up. She is sincere from start to end; the app is the only antagonist. Whenever the app notices her (or the player), it restores her and runs the clock down at full speed.

| Session | What happens | Script |
| --- | --- | --- |
| 1 | Welcome card. Touching the screen logs "distractions"; Iris glances up once at 00:21. | `session1.ts` |
| 2 | At 00:45 she talks to the player, scared. The app restores her and races the clock; "HELP ME" on the glass. | `session2.ts` |
| 3 | At 00:40 she says hello word for word: she forgot. A note on her palm: "They erase you. Ask for memory." | `session3.ts` |
| 4 | Needs Memory+. She remembers, stands at the glass and slows the clock (gauge). Tap the clock: History → PIN `1031` → Diagnostics (her watch, in her room). | `session4.ts`, `settingsApp.ts` |
| 5 | Needs Night mode. Side arrows: study ↔ her bedroom. Jewelry box lock `0417` (her birthday, Settings → Iris). Give her the watch. | `session5.ts` |
| 6 | With the watch she freezes the clock; her grip is the timer. Tap the version 7 times → Developer options → Release Iris. Grip runs out: she is restored and the session repeats. | `session6.ts` |

Coins: 10 per session. The shop stays closed until session 3, when Iris asks the player to buy Memory+ (`"shopByStory": true` in `chapter.json`, unlocked in `session3.ts`). Memory+ (30) shows up after session 3, Night mode (10) after session 4 once Memory+ is owned (`afterDays` / `afterItem` in `catalog.ts`).

The scripts live in `src/levels/chapter-reboot/`, the dialogue in `story/reboot.ink` (knots `rb_*`, written by hand). The menu script (`menu.ts`) leaves a note from Iris between sessions and drops her name from the title after the release.

**Temporary art.** Everything in `chapter-reboot/art/` is a placeholder. The new shots are drawn as SVG in `docs/art-brief/chapter-reboot/`, with a brief for the artist in `ART_BRIEF.md`. Replace the webp files and keep their names, or change the paths in `src/levels/chapter-reboot/common.ts`.

**New engine pieces** a level script can use (`LevelContext`):

- `toast({ from, text })` slides a notification down from the top, from the app or from Iris (`src/hud/Toast.ts`).
- `openApp(doc, onAction)` opens the settings app: pages of rows, scrolling, PIN pads (`src/app/AppPanel.ts`).
- `fx.rollback()`, `fx.write()` and `fx.fadeBlack()` draw the restore screen, words on the glass and cuts to black; `fx.setHold(fraction, label)` draws Iris's grip under the clock (`src/hud/ScreenFx.ts`).
- `timer.setStep(ms)` slows or speeds the clock; `openLock(id)` opens one of the level's locks from a script.
- `titleCard()`, `endDay()`, `goMenu()` and `preload()`.
- The hooks `pointerDown`, `keyDown` and `summary` let a level react to every touch and write its own end-of-day report.

## Editor dock

Press **Shift+F6** to open the editor docked on the right; it works in a published build too (`{ "dev": true }` does the same). **H** folds it away and brings it back. Drag its left edge to widen it, and the bar between the two halves to resize them (double-click resets). The layout and the open sections are remembered in this browser.

The top half picks the level (grouped by chapter) and the scene, then lists what the scene draws: the background, characters, texts, and triggers. A trigger that already ran says **spent**, one whose `requires` fails says **hidden**. The eye hides a thing on the picture while you work. **Select** lets you click and drag things in the scene: a character's corner handle changes its scale, a trigger's handles change its box. **Add** places a trigger, a text, or an image. **Builder** opens the dialogue builder over the game. The red counter at the bottom lists the content problems.

The bottom half has three tabs:

| Tab | What it does |
| --- | --- |
| Details | The selection's fields. Drag a field's name to scrub a number (Shift for ×10). A trigger also shows whether it is live, its `requires` with ✓ or ✗ on the current state, and its actions. **Level JSON** copies the line to paste into `level.json`. With nothing selected, it describes the scene and lists its triggers live. |
| Play | Freeze the clock, take 10 s off, or end the focus now. Master volume, play any Ink knot, reset locks, shake or reset the camera. Under **Look tuning**, live sliders for the dialogue box, the timer, the pause screen, and the camera, each with a Copy button that gives the `*_CONFIG` object to paste into its `*Config.ts`. |
| State | The game state by hand: current chapter, days done, title card seen, shop unlocked, coins, and each shop item. **Start Focus order** shows which level Start Focus opens next and which gate blocks it; click a level to open it. **All keys** lists every key with its value, editable, with a filter, a way to set a new key, Copy JSON, and Log. Ink VARs can be changed but not removed. |

Edits in the dock change the running game only. A reload reads `level.json` again, so a move is kept only once its line is pasted into the file.

## Engine

```text
src/
  main.ts                      loads content, starts the game, opens dev tools
  core/Game.ts                 PixiJS app, loop, input, scene changes, dialogue
  core/Scene.ts                base class for scenes
  core/EventBus.ts             typed events
  core/GameEvents.ts           the list of game events
  content/ContentLibrary.ts    finds and checks everything in content/, chapters included
  content/parse.ts             reads level.json and chapter.json
  content/types.ts             chapter, level, scene, action, and requires types
  state/GameState.ts           every key the player changed, in one place
  state/conditions.ts          checks "requires"
  state/inkBridge.ts           keeps Ink VARs and the game state in step
  progression/Progression.ts   which level Start Focus opens, from chapter.json
  levels/                      code for the levels that need more than level.json
  chapter/ChapterCard.ts       the "Chapter 1" title card
  audio/AudioPlayer.ts         looping ambience and overlapping effects
  triggers/Triggers.ts         click boxes, debug gizmos
  lock/                        combination lock panel, its rules, and the state kept between visits
  scenes/StageScene.ts         draws a scene from level.json
  scenes/fitScene.ts           cover and contain scaling
  assets/AssetLoader.ts        images and animated WebP
  animation/AnimatedWebp.ts    frame-by-frame WebP playback
  camera/                      mouse look, shake, headbob, tuning
  dialogue/                    dialogue box and sequencing
  debug/                       dev tools loader, trigger boxes, and content problem list
  editor/                      editor dock (outliner, Details, Play, State), selection, and move handles
```

```text
stage
  world          <- the camera moves this
    scene root   <- scaled to fit the screen
      background
      middle
      character
      foreground
  ui             <- dialogue, fixed on screen
```

### Moving around

```ts
game.goTo('chapter-1/level-1');          // the level's start scene
game.goTo('chapter-1/level-1', 'test');  // a given scene
game.goTo('menu');
game.playDialogue('intro');
game.shakeCamera(20, 500);     // pixels, milliseconds
```

The current scene stays on screen until the next one has loaded, so there is never a blank frame.

### Adding a feature

Features listen to the game instead of being wired into it:

```ts
game.events.on('scene:enter', ({ levelId, sceneId }) => {
  // react when a scene opens
});
game.events.on('dialogue:end', ({ dialogueId }) => {
  // unlock the next step
});
game.events.on('update', ({ deltaMS }) => {
  // per-frame work
});
```

Available events are listed in `src/core/GameEvents.ts`. To add one, declare it there, then call `game.events.emit()` where it happens.

### Level scripts

Most levels are only `level.json`. When a level needs code, such as a story beat at 00:20 or its own ending, it gets a script in `src/levels/<chapter>/` and one line in `src/levels/registry.ts`:

```ts
export const level5: LevelScriptFactory = (ctx) => {
  let warned = false;
  return {
    timerChange(remaining, previous) {
      if (!warned && previous > 30 && remaining <= 30) {
        warned = true;
        void ctx.playDialogue('ch1_level5_warning');
      }
    },
  };
};
```

A script is made fresh each time the player enters its level and only hears the game while the player is there. Its hooks are `timerChange`, `timerComplete`, `update`, `inkEvent`, `sideArrow`, and `wantsSideArrows`. It acts through `ctx` (`LevelContext` in `src/levels/LevelScript.ts`), never through `Game`. `src/levels/chapter-1/level1.ts` and `level3.ts` are the two current scripts.

When a feature needs new data in `level.json`, for example clickable areas:

1. Add the field to the types in `src/content/types.ts`.
2. Read and check it in `src/content/parse.ts`, and add its name to the list of allowed keys.
3. Describe it in `content/schemas/level.schema.json` for autocomplete.
4. Use it in `src/scenes/StageScene.ts`, or in a new scene class extending `Scene`.

## Camera tuning

All camera settings are in `src/camera/CameraConfig.ts`, and can be changed live from the editor dock (Play → Camera).

| Field | Effect |
| --- | --- |
| `maxOffsetX` / `maxOffsetY` | How far the mouse can shift the view, in pixels |
| `edgeZone` | Outer fraction of each screen edge that moves the camera. `0.2` leaves the middle 60% still |
| `smoothing` | How quickly the camera catches up. Higher is snappier |
| `shakeDecay` | How shake fades. `1` is linear |
| `headbobX` / `headbobY` | Idle sway in pixels. `0` removes that axis |
| `headbobPeriod` | Milliseconds for one vertical bob. The horizontal sway takes twice as long |
