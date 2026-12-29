# Test report

Version 1.0.0, tested on 28 December 2026 in a Linux container (4 cores). The browser tests ran against the files extracted from `EarthFactory-GitHub.zip`, served from a subfolder the way GitHub Pages does it.

No physical iPhone and no Safari was available. Everything called "iPhone size" below is desktop Chromium with that viewport and simulated touch.

## Results

| Suite | How | Checks | Failed |
| --- | --- | --- | --- |
| Rules, economy, power, saves | Node v22.24.0, no browser | 67 | 0 |
| Playing the game | Chromium 159.0.8154.112, touch or mouse | 163 | 0 |
| Layout at nine sizes | Chromium, 50 checks for each size | 450 | 0 |
| Large factories | Chromium | 9 | 0 |

## What the browser tests do

| Scenario | Checks | Content |
| --- | --- | --- |
| tutorial | 23 | all ten steps with taps on the real interface; game time is sped up in between and some money is added |
| building | 26 | preview, rotation, repeat, undo, moving, full refund, belts, undergrounds, blueprints with export and import |
| machine | 17 | hand mining, bulk upgrades, recipes, sorter filter, priority, on and off, status hints |
| camera | 17 | drag, pinch, limits, two finger cancel, turning the phone, page does not scroll |
| keyboard | 14 | mouse and keyboard control |
| saves | 14 | continue, slots, export, import, damaged copy, full storage, alpha import |
| offline | 5 | three hours away, no double payment, clock set back |
| progress | 12 | routes, regions, research, prestige |
| audio | 7 | silent before the first touch, mute, no clipping |
| pwa | 8 | subfolder, manifest, start and play without a connection |
| update | 6 | new version waits for the player, saves survive |
| fromalpha | 5 | the new game replaces the cached alpha and imports its save |
| webclip | 3 | the profile contains only a Web Clip |
| steadytap | 6 | panels do not move or refresh under a finger |

The layout checks open every panel and tab at 375x667, 390x844, 393x852, 428x926, 430x932, 844x390, 926x428, 1024x768 and 1920x1080, and look for elements that overlap, leave the screen, get cut off or are too small to tap. Two of the 50 use the largest text setting.

## Large factories

Time for the simulation in Node, with that many working machines and twice as many belts:

| Machines | One step | Share of one core at 20 steps a second | Save file |
| --- | --- | --- | --- |
| 102 | 0.049 ms | 0.1% | 25 KB |
| 501 | 0.116 ms | 0.2% | 95 KB |
| 1002 | 0.262 ms | 0.5% | 183 KB |
| 5001 | 1.669 ms | 3.3% | 886 KB |

In Chromium, 5,000 machines took 1.2 to 1.6 ms of script for a simulation step and 0.2 to 0.4 ms to prepare a frame, with 8 to 12 draw calls. This leaves out the work of the graphics chip. A phone is slower than this machine, so these numbers are no promise of a frame rate on an iPhone.

## Pacing

A bot with human reaction times builds simple lines from an empty plot. It earned the first $1M, which opens prestige, after 82 and 83 minutes in Balanced (two seeds) and 108 minutes in Hardcore. It never got stuck. The bot stops there.

## Bugs found in the last round and fixed

- The "Sell products" step of the tutorial could hang although the factory was selling.
- A running laboratory completed the step "Connect a belt".
- Panels slid while opening, so a quick tap could miss its button. Before the fix 6 of 135 taps were lost, afterwards none of 135.
- Automatic belt routes could pass the output or waste side of another machine and collect its goods.
- A machine with a full belt was told to connect a belt.

Each has a test now.

## Not tested

- Any physical iPhone or iPad: frame rate, heat, battery use, the Dynamic Island, the switch and volume buttons.
- Safari and its engine. The code avoids features that Safari 15 lacks, but only a real device can confirm it.
- Installing the Web Clip profile in iOS.
- Uploading to GitHub Pages itself. A local server with the same subfolder layout was used.
- A complete playthrough past the first prestige by a person. Ten layers are covered by rules tests.
- Screen readers.

## First things to check on your iPhone

Open the game in Safari, tap ore, build a drill, pinch and drag, turn the phone, leave the app for a few minutes and come back. Then add it to the Home Screen and start it once in airplane mode.
