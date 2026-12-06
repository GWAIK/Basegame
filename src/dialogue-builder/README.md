# Dialogue Builder

Visual Ink editor for Cacophobia. Game text is English. Export is `.ink` only.

Open `/builder.html` while `npm run dev` is running, or `npm run builder`.

**Save to game** writes `content/story/story.ink` (facts) and `content/chapters/chapter-N/story/level-M.ink` (knots, named `chN_levelM_suffix`). The game includes every chapter file by itself and reloads.

Full controls: facts, levels, knots, lines, choices, events, `# sound` / `# shake` / `# go` / `# level` / `# quit`, set-fact, and conditions. See the root `README.md` section **Write dialogue**.
