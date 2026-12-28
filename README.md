# Earth Factory’s

An incremental factory game in pixel art that runs in the browser. It has no server, no accounts and no tracking. Everything is saved on your device.

## Put it online with GitHub Pages

You can do all of this on an iPhone.

1. Download `EarthFactory-GitHub.zip`. In the Files app, tap it once. A folder with the same name appears.
2. Open github.com in Safari and sign in. Create a repository (the plus sign, New repository), or open the one you already use. On a free account it has to be public for GitHub Pages to work.
3. In the repository tap Add file, then Upload files, then "choose your files". Open the unzipped folder, tap the three dots, Select, and select every file. All files sit next to each other, so you do not have to create folders. `index.html` must end up at the top level of the repository.
4. Tap Commit changes.
5. Open Settings, then Pages. Under "Build and deployment" choose "Deploy from a branch", select `main` and `/ (root)`, and save.
6. After a minute or two the Pages screen shows the address, normally `https://YOUR-NAME.github.io/YOUR-REPOSITORY/`.

If you replace the alpha, upload the new files over the old ones. `mill.png`, `mill.ttf` and `music.mp3` belong to the alpha and can be deleted. Use the same address and the game offers to import the cash, research and prestige from your alpha saves.

## Install it on an iPhone

1. Open the address in Safari.
2. Tap Share, then "Add to Home Screen", then Add. If you see a switch called "Open as Web App", leave it on.
3. Start the game from the new icon once while you are online. After that it also works without a connection.

Safari and the Home Screen app keep separate saves. Pick one of them early. To move a factory, use More, Save slots, Export in one place and Import file in the other.

Safari can delete the data of websites you have not opened for a while. The Home Screen app is safer. Export a backup now and then in either case.

### Optional Web Clip profile

Settings, "Make a Web Clip profile" creates a small `.mobileconfig` file with a full screen icon for your address. It contains nothing else: no certificates, no device management, no VPN and no restrictions. You can remove it in Settings, General, VPN and Device Management. iOS calls it unsigned, which is expected. "Add to Home Screen" gives the same result without a profile.

## Updating

Upload the new files over the old ones. Players get a message that a new version is ready and decide when to restart. Saves are kept.

## Files

The game itself is `index.html`, `game.js`, `style.css`, `sw.js`, `manifest.webmanifest`, `atlas.png`, `logo.png`, `font.woff2`, `OFL.txt` (font licence) and the icons. The editable project is in `EarthFactory-Source.zip`. See `GAME_GUIDE.md` for how to play, `CHANGELOG.md` for what changed since the alpha and `TEST_REPORT.md` for what was tested.

## Working on the source

You need Node 20 or newer.

```
cd EarthFactory-Source
npm install
npm run build        # writes dist/
npm run serve        # http://localhost:8080
npm test             # rules, economy, saves
npm run test:browser # needs Playwright with Chromium
npm run art          # draws all graphics again from code
```

`DEVELOPMENT.md` explains the structure.
