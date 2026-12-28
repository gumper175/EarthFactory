# Development notes

Plain JavaScript modules, bundled by esbuild into a flat folder with relative paths. No framework and no runtime dependency. Everything that is drawn or heard is generated from code in this project, except the font (Jersey 15, OFL).

## Structure

| Folder | Content |
| --- | --- |
| `src/core` | big numbers, number formats, seeded random numbers |
| `src/data` | items, recipes, machines, regions, research, upgrades, prestige, achievements |
| `src/sim` | the simulation; has no access to the screen and runs in Node |
| `src/render` | WebGL sprite batcher, terrain chunks, lighting, particles |
| `src/ui` | menus, panels, dialogs |
| `src/*.js` | app loop, input, tools, saves, audio, tutorial, Web Clip profile |
| `tools/art` | draws every sprite, the logo and the icons (`npm run art`) |
| `tests` | rules tests, browser tests, benchmark, pacing bot |

## Decisions

- The visible region runs at a fixed 20 steps a second with real items on belts (`region.js`). Other regions, and offline time, use a flow calculation over the same machines (`coarse.js`). A test compares the income of both.
- Undo, moving, blueprints and refunds all go through `build.js`. An entity stores what was paid for it, so refunds are exact and cannot be exploited.
- Worlds are computed from the seed. Saves hold only changes: entities, mined amounts, owned parcels.
- Each save slot alternates between two copies with checksums, plus an hourly backup. A newer copy never replaces the last good one before it is written completely.
- Solar output is constant because day and night are cosmetic.
- Liquids and gases travel in drums and tanks on normal belts. There are no pipes.
- Cables between poles in range appear by themselves.

## Checklist

Done: manual mining, drills, finite deposits, belts in four tiers with junctions and undergrounds, automatic routes, 59 recipes, electricity, waste, pollution, five vehicle types, eight regions, research, upgrades, five named prestige layers and generated ones, events, achievements, milestones, daily challenges, blueprints, tutorial, offline progress, saves with import and export, alpha import, audio, lighting, three layouts, accessibility options, installable offline copy, Web Clip profile.

Open:

- No test on a physical iPhone or in Safari yet.
- Pacing is measured by a bot up to the first prestige. Later layers are checked for correct rules and finite numbers, and have not been played through by a person.
- Factories from the alpha are converted to their value, not to machines.
- Vibration has no effect on iPhones because Safari does not offer it to websites.
