# Scout-Desktop-Assistant
Scout is an interactive 3D desktop companion who explores your Windows environment, climbs and sits on application windows, follows your cursor, reacts to your activities, and playfully retrieves his hat. He features customizable animations, autonomous behavior, physics, and privacy controls.

## Run on Windows x64

1. Install [Node.js](https://nodejs.org/) 22.12 or newer with npm.
2. Download this repository with **Code → Download ZIP** and extract it, or clone it with Git.
3. Double-click **Start Scout.cmd**. The first launch downloads the pinned dependencies and Electron. Later launches use the local runtime. Blender is optional for authoring.

Right-click Scout for Motion Studio or press **Ctrl + Alt + Shift + L** for Desktop Life. Use **Ctrl + Alt + Shift + H** to hide or show Scout and **Ctrl + Alt + Shift + R** to recover his position.

## Privacy and controls

Scout uses local Windows helpers to detect window geometry, exposed icons, process names and mouse activity. Desktop Life includes privacy mode, exclusions and pause. Audio-level reactions are opt-in. See [Desktop Life](Desktop%20Life.md) for details, shortcuts and limitations.

## Customize and test

- [Blender template](Scout.blend) and [animation guide](Read%20me.txt)
- Run `node verify.cjs` for physics checks and `npm run build` after changing renderer source.
- After setup, run `node_modules\electron\dist\Scout.exe . --check` in Command Prompt for an isolated animation check.
- Windows helper binaries and their C# source are included. The Electron runtime is installed locally and excluded from Git.

