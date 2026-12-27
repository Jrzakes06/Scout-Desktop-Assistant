# Scout · Desktop Life

Start Scout.cmd runs the local app. Right-click Scout, then choose **Desktop life**. The animation library, imported clips and assignments still use the original profile. Scout's Blender template and meshes haven't been replaced.

## Control Scout

Hold **Ctrl + Alt + Shift** and press one of these keys. Global shortcuts are available when Windows lets Scout register them.

| Key | Action |
| --- | --- |
| L | Open Desktop Life, including when Scout is hidden |
| H | Hide or show Scout |
| P | Pause or resume |
| R | Show Scout and recover near the lower right of the primary work area |

Pause stops desktop sensing, roaming and clip playback on the desktop. It keeps controls available. Privacy turns off both Windows helpers, system-wide tracking, the idle timer and app context. Scout can still roam on the current work area and react to direct interactions. Hide stops the sensors. The fullscreen setting hides Scout automatically for detected borderless fullscreen apps. The **Stay visible** choice leaves normal behavior on. Standard maximized windows remain usable.

Add process names such as example.exe to Exclusions, separated by commas, then leave the field. Entries match executable names exactly, ignoring case and .exe. Excluded processes are omitted as platforms and Scout hides while one is foreground. Privacy turns off foreground detection too, so use Hide when you need unconditional invisibility. Use Quit from Motion Studio to exit.

## Try it

1. With Gravity and Window platforms on, put a normal window low enough to leave at least 302 logical pixels above the top edge. Keep that edge exposed and use **Visit ledge** or drop Scout a little above it. Move the window gently. Scout rides it. Remove the support to see a fall. A large jump in position may dislodge Scout.
2. Try **Taskbar**, **Walk**, **Run**, **Crawl**, **Sit** and **Laptop**. Short ledges constrain walking speed. Leave the controls open beside the character. The controls window is excluded as a platform. Actions may wait for a jump or fall to end.
3. Grab the torso, move slowly or shake gently, then release. The last velocity affects the landing. Drag to another monitor to move the home area there. To leave Scout floating at a chosen position turn Gravity off. Drag the cap separately to play fetch. Right-click opens the original studio. Brush the head to trigger a heart.
4. Turn on **Show collision map** and scroll down. Blue frames represent windows, teal lines show exposed ledges, gold boxes are exposed desktop icons, and pink shows the character anchor and current target. The map is a local schematic of the current monitor. No screenshot is taken.
5. Set Autonomy to zero to stop new spontaneous trips. Activity reactions, gravity, direct controls and manual previews are separate. Speed affects travel along ledges. Affection weights waves and cursor visits. Personality, recent actions, energy, curiosity, mood, inactivity and time affect decisions. Sleep and context gestures are procedural. A return after more than a minute of inactivity can trigger your greeting.
6. **Output meter** is off by default. With it on, the system playback peak modulates dance height and occasional listening reactions. Scout never needs microphone access. This is amplitude response, not precise beat or notification classification.

## Data and reliability

The bundled Surfaces.exe helper uses Win32 window events with periodic reconciliation, DWM frames, foreground process names, shell geometry, UI Automation and optional playback peaks. It reads item rectangles, Explorer view identity and accessible progress values where available. It checks only the aggregate Recycle Bin count for a transition to empty. ScoutClicks.exe passes pointer presses and left-button release locally. No window titles, app text, personal file paths, passwords, typed keys, screen contents or audio recordings are collected. Visual props are replicas. Nothing is sent externally and the interactions do not operate other apps or your files.

Settings and favorite placement stay under %APPDATA%\ScoutDesktop in habitat.json and position.json. Imported clips stay in the original Chromium profile. The debug view is transient. The app renders at a reduced rate during sleep or pause and skips drawing while hidden.

## Limits

- Platform detection uses rectangular bounds and approximate occlusion. No ledge is offered above a maximized window or where Scout cannot fit. Hand IK during the hang and pull and leg motion are approximations. Fast changes, very short ledges and extreme custom clips can cause slipping or clipping. Cursor reach is a gesture and never captures or moves the pointer. Transparent pixel hit testing is frame-based, with a short delay at fast edges. During direct drag or cap play Windows can temporarily retain pointer capture.
- The bottom work-area edge is the default floor. Auto-hidden horizontal taskbars use the screen edge while hidden and can raise the floor on reveal. Vertical bars use work-area bounds. Button hopping and Start targeting require accessible buttons. Without those, Scout uses the edge and an approximate end position. The clock gesture uses system time. It does not read the clock display.
- Explorer selection and navigation reactions depend on the active shell view's accessibility provider. A changed view or first focus is a cue, not proof of a folder opening. Transfer progress works only for supported foreground Explorer dialogs. Browser downloads and protected windows are not monitored. The Recycle Bin reaction can also fire after the last item is restored. Up to 100 desktop items are cached. Desktop games use nearby exposed icons and a rectangular cutout, not pixel-perfect shell masking. Peeking, pushing, cleaning and carrying are visual gestures.
- Context is inferred from common executable names, so a video or game in a browser may be treated as browsing. Generic launch detection uses newly visible app processes. No semantic application or media analysis. Exclusive fullscreen games can suppress overlays.
- Monitor geometry is converted from physical pixels to Electron display units. Roaming stays on the current monitor. Hat play is scoped to one work area. Mixed-DPI transitions require a real hardware check.
- Scout has a visor with glowing eyes. The update adds a blink and smile overlay. There is no speech stream, viseme rig, hair simulation, cloth simulation or pajama mesh. For richer motion, author dedicated foot-planted locomotion, sit, climb, pickup and sleep clips, a mouth or visor viseme set with speech timing, and optional cloth or hair bones and sleepwear. Keep Scout's existing 51-bone clip contract for imported actions.

## Maintenance and verification

Source files are beside the launcher. world.js handles movement and choices. habitat.js connects the local helpers, display calculations and controls. poses.js and attention.js layer pose and gaze over existing actions. life.html and life.js implement the control panel. Rebuild the renderer in a development copy with npm ci and npm run build. Compile Surfaces.cs and Meter.cs together with the 64-bit .NET Framework compiler and references to Accessibility, System.Web.Extensions, WindowsBase, UIAutomationClient and UIAutomationTypes. No build is required to run.

Run node verify.cjs for simulated surface checks. The Electron --check test described in Read me.txt runs in a separate profile. During development the live helper observed an owned test window moving, resizing, minimizing, restoring and closing. The physics test landed on the window and dropped to the floor after support was lost. The system reported one display at 125% scaling, 85 desktop items, a hidden taskbar and no accessible taskbar buttons. Multiple monitors were simulated. Button-specific reactions, actual file transfers, Recycle Bin emptying, protected surfaces, live games and mixed-DPI hardware were not end-to-end tested.
