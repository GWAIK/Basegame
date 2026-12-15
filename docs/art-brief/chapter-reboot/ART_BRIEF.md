# Chapter "Reboot": art brief

The SVG files in this folder are rough mock-ups. They show the framing and what must be readable, not the final style. Match the existing study art: soft anime, warm lo-fi light by day, cold blue at night.

## The story in one paragraph

The game looks like a cosy Pomodoro app with a companion, Iris, studying at her desk. In fact Iris is a real student who sat down for one session on **Oct 31, 2019** and never got up. The app turned her into its companion. Each time she tries to talk to the player, the app "restores" her and she forgets. The player helps her remember, finds her grandmother's watch, and frees her. Iris is never a threat: she is scared, sincere and desperate. The horror comes from the app.

## Iris, character sheet

- About 18 years old. Long straight black hair, white headband, yellow eyes, yellow choker.
- Cream turtleneck sweater, dark jeans (see `content/shared/portraits/iris.webp` and the study backgrounds).
- From session 2 on she looks tired: shadows under the eyes, hair a little messy, tears in the scared shots.

## Technical format

- **Square shots** (everything below except the watch): **1600 × 1600 px** minimum, 3200 × 3200 is better. The game shows them in "cover" mode in the square frame, with a light camera sway, so keep 5% of margin on each side.
- Keep the important things away from the **top-right corner** (the clock and Iris's gauge sit there) and the **bottom 25%** (the dialogue box).
- Export as `.webp` into `content/chapters/chapter-reboot/art/` with the **file name in the heading**.

---

## Color rule: yellow means clickable

Across the whole game, highlighter yellow (`#FFE14D`) is reserved for things the player can click: buttons, side arrows, lock wheels, the tappable clock. In the art, keep yellow off anything that is not interactive, and give a touch of yellow (a highlight, a rim of light) to an object the player is meant to click, such as the jewelry box. Iris's own colors (her name, her gauge) are coral (`#F4A27C`), not yellow.

## 1. `iris-glass.webp` (day). Mock-up: `iris-glass.svg`

**When:** session 4. Iris remembers the player for the first time, stands up and comes up to the screen.

**Shot:** Iris standing very close to the "glass" of the screen, framed from the chest up. **Both palms pressed flat against the glass**, fingers spread, pads whitened by the pressure. Face in the middle, eyes wide, eyebrows raised, mouth half open, tears. She is pleading, not threatening.

**Background:** the day study, blurred (desk, window with blinds, tree), warm afternoon light.

**Glass effect:** faint diagonal reflections, a little mist around her palms, a slightly darker edge around the frame. You should feel there is glass between her and us.

## 2. `iris-glass-night.webp` (night). Mock-up: `iris-glass-night.svg`

**When:** start of session 5.

Same pose and framing as #1, but at night: cold blue light, an orange desk lamp behind her on the right, deeper shadows. She looks even more exhausted. Keep the pose identical so the cut between the two shots feels continuous.

## 3. `iris-hand.webp`. Mock-up: `iris-hand.svg`

**When:** session 3. Iris has forgotten the player and finds a note on her own hand.

**Shot:** close-up of her **open palm**, seen from the front (she holds it up to the screen), fingers at the top, sweater cuff at the bottom. Blurred desk behind.

**Writing on her palm (must be readable):**
- At the top, in fresh blue ballpoint, bold capitals: **THEY ERASE YOU** / **ASK FOR MEMORY**
- Below, older, half-erased and crossed-out lines in other inks (red, green, black): "dont trust the restore", "my name is iris", "oct 31 oct 31 oct 31"
- At the bottom, near the wrist, rows of tally marks (groups of 5): she has been counting the restores.

It is the most important image of the chapter for the "she forgets" idea: the text must be readable at 800 px.

## 4. `bedroom-night.webp`. Mock-up: `bedroom-night.svg`

**When:** session 5. The player uses the side arrows to look around the house at night.

**Shot:** Iris's bedroom, empty, at night. A teenager's room left exactly as it was in 2019.
- **Left:** single bed, slightly rumpled duvet. A window with **rain** and a streetlamp or the moon.
- **Wall, middle:** a paper calendar on **OCTOBER 2019**, with the **31 circled in red**.
- **Right:** a wooden chest of drawers lit by a small warm lamp. On top: a **framed photo of the grandmother** and a **jewelry box** (wood, curved lid) with a **brass lock with 4 number wheels** on the front.
- **Gameplay constraint:** the jewelry box is the clickable object. Keep it **around 69% of the width and 51% of the height** of the image, at least 12% of the image wide, and clearly lit. If it moves, tell me its new position so I can update the click zone (`onBox` in `src/levels/chapter-reboot/session5.ts`).

Mood: quiet, sad, frozen in time. Dust, nobody has touched anything.

## 5. `iris-watch-night.webp`. Mock-up: `iris-watch-night.svg`

**When:** end of session 5 and all of session 6. The player gave her the watch.

**Shot:** same framing as #2 (night, at the glass). **Left palm** still flat on the glass. **Right hand** holding up her grandmother's **wristwatch**, dial facing us, giving off a **soft warm golden glow**. Her face has changed: calmer, determined, eyes dry, lips pressed together. It is the first image where she has hope.

## 6. Grandmother's watch (item, optional). Mock-up: `watch.svg`

Used in the brief only for now (it could later go into the "Grandmother's watch" popup).

Small old lady's watch: round gold case, cream dial, black hands **stopped at 7:45**, worn brown leather strap, a thin crack across the glass.

---

## Existing images, to redo with the same names

| File | When | What |
| --- | --- | --- |
| `iris-look.webp` | sessions 2, 3, 4 | Iris at her desk, turning towards the player: the moment she "notices" us. Same framing as `day-study.webp` (portrait 3300 × 5000). |
| `night-study.webp` | sessions 5, 6 | The study at night, Iris at her desk. Portrait 3300 × 5000. |
| `night-empty.webp` | end of session 6 | The same study at night, **empty**: chair pushed back, desk lamp on, the watch is gone. Iris has left. |
