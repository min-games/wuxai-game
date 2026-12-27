# Jianghu of Shadows

A wuxia action platformer built with TypeScript and Canvas. Guide a wandering swordsman through three connected chapters, collect jade seals and decide the fate of a river community.

- **The Silent Pass** takes you across mountain paths to the Keeper of the Bell.
- **Temple of Embers** adds spear guards, acolytes, timed furnaces and the Ashen Abbot.
- **Moonfall Crossing** leads through a flooded market to the Tide Marshal. Choose a vow, cross sinking skiffs or climb the roofs, and board the last ferry.

### Saving and replaying

The chapter selector previews each route without changing your save. Choose **Continue journey** to restore your progress at the latest red lantern or the chapter entrance. Enemies you defeated stay down. The game also remembers your time, falls, seals, experience, gear and vow. Health and chi refill on return.

There is one automatic save in this browser. If the browser blocks storage, it lasts for this tab only. Starting a different chapter or restarting asks before replacing the journey. A fresh start puts you at level one. Finish the third chapter to see the ending for your vow, or replay the ending from the chapter selector.

## Play online

[Play Jianghu of Shadows](https://min-games.github.io/wuxai-game/).

The repository is hosted at https://github.com/min-games/wuxai-game. GitHub Actions
runs the tests and production build, then deploys dist/ to GitHub Pages after
each successful push to main. Pull requests run validation without deploying.
Vite uses /wuxai-game/ as its base path so assets load from the project site.

## Managed workspace

This game is an independent Git repository at repos/wuxai-game in
min-games/min-games-workspace. From the workspace root:

```sh
ws repo list
ws repo sync wuxai-game
ws run codex "Describe the game change" --repo wuxai-game --no-integrate
ws inspect <candidate-id>
ws integrate <candidate-id>
git -C repos/wuxai-game push origin main
```

The migration preserves the original Git history and imports the current local
playable game, including files that were uncommitted in the source directory.

## Run locally

Use Node.js 24.

```sh
npm ci
npm run dev
```

Open the Local URL printed by Vite (default `http://localhost:5173/wuxai-game/`; Vite selects another port if occupied). Click **Enter the jianghu** to begin.

```sh
npm run build  # Type-check and produce dist/
npm test       # Physics, combat, save recovery and complete runs with both vows
npx playwright install --with-deps --only-shell chromium
npm run test:e2e   # Build and exercise keyboard, touch and reloads on the Pages path
```

## Controls

| Key | Action |
| --- | --- |
| A / D or left / right arrows | Move |
| Space, W, or up arrow | Jump, then press again for a double jump |
| J | Light sword attack |
| K | Heavy sword attack |
| L | Parry (short timing window) |
| Shift | Dash for 12 chi before equipment bonuses |
| E | Chi wave for 35 chi |
| F | Rest at a lantern or use the chapter exit |
| 1 / 2 | Choose the Reed Watch or Storm Herons when prompted |
| Escape | Pause / resume |
| C | Character stats, inventory, and equipment |

Compact layouts provide touch buttons. The header has independent controls for music and sound effects, a guide to combat and the route, and fullscreen mode.

## The journey

Enemies flash amber before attacking. Parry to avoid damage, replenish chi, and stagger melee opponents; ranged projectiles can be reflected. Light attacks recover quickly; heavy attacks deal more damage. Chi regenerates slowly and through successful hits.

Cross the gaps using double jumps and dashes. A jade seal waits on the elevated path. Rest at the red lantern near the middle of the stage with F to refill resources and set your respawn point. Defeat the Keeper in the final court, approach the bell, and press F. Choose **Enter Chapter II** to continue; your time, falls, and collected seal carry forward, and health and chi refill.

Inside the temple, furnace grates glow for one second before erupting for one second, then cool for two seconds. Jump over them, dash through, or take the elevated galleries. Spear guards strike from further away; acolytes aim chi bolts at you. Their bolts can be parried back.

The Ashen Abbot alternates aimed projectile volleys with a staff sweep that releases low waves in both directions. Jump the floor waves, reflect projectiles, and attack between telegraphs. Below half health, volleys gain two extra orbs and attacks accelerate. Rest at the two temple lanterns with F. Defeat the Abbot, then press F at the oath altar to continue to the river.

Boatwoman Lin asks you to choose a vow. With the **Reed Watch**, a successful parry restores 12 health as well as chi. With the **Storm Herons**, a dash deals one light strike to each enemy you pass through. Your choice changes the final scene.

Jump before a skiff sinks when its ropes flash gold. The route above the Silk Market leads to the third seal and the Moonwake Knot. Reavers carry the Reaver’s Saber. The Tide Marshal rushes across the quay, summons waterspouts and throws a returning blade. Leap over his rush, avoid marked water and parry the blade. Defeat him for the Tidecaller’s Mantle, then use F at the ferry.

## RPG progression

Every defeated enemy grants XP, displayed above their position. XP carries across increasing thresholds (80 XP to level 2, then 120, 160, and so on), up to level 8. Each level adds 12 maximum health, 8 maximum chi, 2 light damage, 3 heavy damage, 3 chi damage, and 0.3 chi regeneration per second. Level-ups fully restore resources and show a gold ring, particles, and a banner; optional sound is available.

Press **C** or choose **Character** to pause and open your character screen. It shows current and maximum resources, attack damage, armor, chi regeneration, dash cost, XP, and journey records. Equip one weapon, one robe, and one charm. Inventory cards show each item's bonuses and the difference from your current equipment. Gear changes the character's robe and blade colors, as well as the combat stats. Swapping gear clamps resources to the new limits and never heals you.

Loot is deterministic and goes directly into your inventory; equipping is manual. Repeated drops never duplicate an item. Swordsmen drop Riversteel Jian, archers drop Reedwoven Cloak, shades drop Wind Knot, spear guards drop Iron Brocade, and acolytes drop Ember Bead. The Keeper drops Moonkeeper's Jian, the Abbot drops Oath of Embers, and the earlier jade seals grant Jade Pendant. Armor reduces damage by a flat amount, with a minimum of 1 damage per hit.

XP, levels, inventory and equipment survive deaths and carry across all three chapters. An enemy can award XP only once per journey.

## Implementation

Gameplay runs in fixed 60 Hz steps. Canvas draws articulated characters, scenery, parallax layers and effects. Chapter illustrations, fonts, the optional score and synthesized effects are local. See [art and sound credits](docs/art-and-sound.md).

- `src/game.ts` coordinates the simulation, combat and rendering.
- `src/world.ts` and `src/chapters.ts` define physics, world geometry and encounters.
- `src/pass.ts`, `src/temple.ts`, `src/river.ts` and `src/river-combat.ts` implement chapter scenery and hazards.
- `src/character.ts`, `src/character-screen.ts`, `src/progression.ts` and `src/vows.ts` define animation, gear, rewards and abilities.
- `src/main.ts`, `src/controls.ts` and `src/journey.ts` handle menus, input and versioned saves.
- `tests/` includes a complete playthrough using normal game inputs. `e2e/` covers the production build in Chromium.
