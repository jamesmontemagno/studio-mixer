# Studio mixer

Arrange a fictional recording studio, light the subject and check the shot before
moving any furniture. Five looks have distinct artwork, furniture arrangements
and accent pieces without moving your desk, camera or lights.

**Open `docs/index.html` in a current browser with WebGL 2.** If you use
**Code > Download ZIP**, extract it first. You can copy just the HTML file to
another computer. It works offline without a server, account, webcam or install.
When you're online, **View on GitHub** in the header opens the source in a new
tab without leaving your layout.

## Try a setup

1. Start in **Room** (`1`). Drag to orbit, Shift-drag to pan, and scroll or pinch
   to zoom. Choose **Looks** to try a different backdrop.
2. Select the room dimensions at the top (on small screens, **Save > Room
   dimensions**). Enter inside measurements in centimeters. In **Room** (`1`) or
   **Plan** (`2`), drag any piece to move it, or enter exact values in **Place**.
   Push furniture against a wall and it turns flush with its back to the wall;
   the work table turns to face the wall so you can sit at a window. Hold **Alt**
   while dragging to place freely. Drag the round handle next to a selected piece
   or press `R` / `Shift+R` to rotate it in 15° steps. Wall pieces rotate in the
   plane of the backdrop. Moving or rotating the work table moves the seat,
   camera and lights with it.
3. Drag the window, door, slat feature wall and wall panels along their walls,
   or toward another wall to move them there. Choose **Wall** in **Place** to
   switch walls directly. Overlaps and a blocked doorway show a warning but are
   never prevented.
4. Switch to **Camera** (`3`) and try **Seated** and **Standing**. In **Rig**,
   adjust the lens, aim, light positions, power and color temperature. Toggle
   **Subject** for a neutral scale guide. The 16:9 preview, lighting estimates
   and clearance warnings are planning aids, not physical measurements.
   Fresh or reset layouts start at a seated camera height of 136 cm to clear
   the monitor. Saved layouts keep their height; adjust it in **Rig > Lens > Height**.
5. Use **Walk** (`4`) to look around. Drag to turn and move with WASD and Q/E
   or the on-screen controls. `G` toggles guides, `F` toggles focus, `?` shows
   shortcuts.

The studio dog rests to the right of the desk in all five looks. Drag it
anywhere on the floor, or hide it from **Place**. In **Walk**, hold `Q` to get
down to eye level. It appears in **Camera** only when in frame.

## Add a piece

Open **Ideas** to browse 31 optional pieces by **Shelf**, **Wall** or **Floor**.
Pick a card to add it and open **Place**. Pick it again to edit the same piece,
or select the **placed** count to see your collection. **Find** zooms in on it.

Drag a piece in **Room** or **Plan**. Hang wall pieces at the right
height in **Room**. Drop a small accent on a dot or choose **Surface** in
**Place** to make it move with the furniture. Edit a position to detach it.
**Hide** keeps the placement for later; **Remove** clears it so you can start
fresh. Switching looks replaces untouched preset accents, keeps your additions
and edited accents, and moves accents off missing surfaces.

## Align a live camera

In **Camera**, open **Live camera** and choose **Start camera**. Allow camera
access in your browser, then pick a device. Choose **Side by side** for matching
16:9 views or **Overlay** and adjust the live feed opacity to line up edges.
The live image is center-cropped to 16:9 rather than stretched. Adjust the
simulated lens, pan, tilt and roll in **Rig** and the physical camera or set
until the framing matches.

The browser only requests video, never audio. The live feed is not uploaded,
recorded or included in layout files or PNGs. **Stop camera** or leave Camera
view to release it. If your browser blocks camera access from a local file,
open the page via `localhost` or HTTPS; the simulated preview still works
without camera access.

## Compare and save

**Compare** pins one layout while you edit another. Switch between A and B and
download each one before reloading if you want both. Only the active layout
autosaves, and browser storage for local files can vary.

Use **Save > Download layout** to keep a JSON file, then **Save > Open a layout**
on another machine. Layouts from earlier versions still open, with the window,
door, wall features and dog in their default places. **Save current view** exports a clean PNG without the UI
or guides. Keep personal layouts and images outside the repository.

## Edit and rebuild

Only development needs [Node.js](https://nodejs.org/) **22.12 or newer** with
npm. The lockfile pins Three.js 0.180.0 and esbuild 0.28.2. From the project root:

| System | If Node.js is missing | Set up or refresh |
| --- | --- | --- |
| Windows (PowerShell) | `winget install --id OpenJS.NodeJS.LTS --exact --source winget` | `.\setup.ps1` |
| macOS (Terminal) | `brew install node` or use the Node.js installer | `bash setup.sh` |

Reopen your terminal after installing Node.js. Both scripts restore locked
dependencies with `npm ci`, rebuild the standalone page and run the tests.
For later edits run `npm run build` and `npm test`. Reopen `docs/index.html`;
download your layout before using **Save > Reset studio** to see new defaults.

### Adapt the example

Try the controls first. To change defaults, open the project root in your editor
or Copilot and edit `src/`, not the bundled HTML.

| Change | Starting point |
| --- | --- |
| Room limits, furniture footprints, desk travel, rig, looks | `src/model.mjs` (`dimensions`, `objects`, `newProject`, `decorate`) |
| Wall snapping, window/door/wall feature placement | `src/model.mjs` (`snapToWall`, `nearestWall`, `limits`) |
| Walls, openings, furniture geometry and scale guide | `src/set.mjs` |
| Studio dog, markings and coat texture | `src/dog.mjs`, `shortFur()` in `src/surfaces.mjs` |
| Ideas catalog, surface locations and 3D props | `src/ideas.mjs`, `src/props.mjs` |
| Artwork, materials and screen graphics | `src/surfaces.mjs` |
| View controls, dragging, rotate handle, framing and PNG output | `src/viewport.mjs` |
| Menus, fields, saving and styling | `src/app.mjs`, `src/inspector.mjs`, `src/shell.html`, `src/style.css` |

The origin is the left end of the backdrop at floor level. X runs right, Y up
and Z into the room. Keep model footprints and mesh pivots aligned. Use a
private working copy for real measurements; the sample uses procedural art and
geometry, not downloaded assets.

## Static hosting

The complete static site is `docs/index.html` and `docs/.nojekyll`. A local
build does not publish anything. After reviewing the full tree and explicitly
approving publication, a maintainer can choose **Settings > Pages > Deploy from
a branch > main > /docs**. A Pages site can be public even for a private
repository. Never put personal files in `docs/`.

## License

Studio Mixer is free and open source under the [MIT License](LICENSE).
The standalone HTML includes the license notices for Studio Mixer and Three.js.
