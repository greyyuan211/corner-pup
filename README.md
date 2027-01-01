# Corner Pup

Corner Pup is a desktop pet with badminton and tennis games featuring two original pup sisters made for this app.

The little sister sits in a corner of your screen. Stroke her to pet her, feed her, and she talks to you from time to time. The big sister is waiting on the court.

## Install on Windows

1. Open the latest release: <https://github.com/greyyuan211/corner-pup/releases/latest>
2. Under **Assets**, download `Corner-Pup-Setup-<version>.exe`.
3. Open the downloaded file. It installs for your account only and needs no administrator rights. When it finishes, the little sister appears at the bottom-right corner of your screen.
4. The installer is not code-signed yet, so Windows may show a blue **Windows protected your PC** box. Click **More info**, then **Run anyway**.

Corner Pup checks for a new version when it starts and every 6 hours. It downloads one in the background and installs it the next time you quit from the tray menu.

To remove it, open **Settings**, then **Apps**, then **Installed apps**, and uninstall **Corner Pup**. Your pet's saved state is kept in case you install it again.

## Playing

- Hover over the little sister for the Pet, Feed and Play buttons, or use the tray icon menu. Play opens the game you played last; switch between badminton and tennis with the Game buttons on the pause card, or with Play in the tray menu.
- Drag her to another corner and she walks back to the nearest one.
- In 1 Player badminton you play the computer: **A** and **D** move, **W** jumps, **S** dives, **J** smashes, **K** drops and **L** clears. **P** or **Esc** pauses.
- In 2 Players badminton two people share one keyboard. Player 1 uses **A** and **D** to move, **W** to jump, **S** to dive, **C** to clear, **V** to drop and **B** to smash. Player 2 uses the arrow keys to move, jump and dive, with **J** to smash, **K** to drop and **L** to clear. Only the server can serve. Choose the mode in the pause card or in Settings.
- Tennis has the same two modes. In 1 Player you play the computer (Easy, Normal or Hard): **A** and **D** move, **W** jumps, **V** hits and **B** smashes. The arrow keys and **L**, **K** and **J** also work while the tennis keys are unchanged. In 2 Players, Player 1 uses **A** and **D**, **W**, **V** and **B**, and Player 2 uses the arrow keys with **L** to hit and **K** to smash.
- Tennis is played with real scoring (0, 15, 30, 40, deuce and advantage, first to 1, 3 or 6 games, and the serve changes each game) or as a simple race to 7, 11 or 21 points. A serve has to bounce before it can be returned. Any other ball can be hit on the volley or after one bounce, and a second bounce loses the point. Hit while holding the back key for a lob, and hit in the air for a volley. Pick grass, clay or hard courts in the pause card or in Settings.
- A swing (clear, drop or hit) and a smash play different motions. Every key can be changed in Settings under Controls, or with Change keys on the pause card: click a key, then press the one you want. A key that is already used is swapped, and Reset keys brings the starting keys back.

## Development

You need Node 22.

```sh
npm ci
npm run dev          # start the app with hot reload
npm run typecheck
npm run lint
npm test             # unit tests for core, art and the desktop shell
npm run build
npm run test:launch  # launches the built app and checks the corner and game windows
npm run dist:win     # builds the installer into apps/desktop/release without publishing
```

`packages/core` holds the game rules and pet state, `packages/art` draws the pups, and `apps/desktop` is the Electron shell.

## Releasing

1. Set the same new version in every `package.json` and merge it.
2. Tag the merge commit on `main` as `v<version>` and push the tag.

The Release workflow runs the checks, builds the installer and publishes `Corner-Pup-Setup-<version>.exe` and `latest.yml` to a GitHub release. Installed copies read `latest.yml` to update themselves.
