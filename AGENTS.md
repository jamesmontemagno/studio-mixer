# Working on Studio mixer

- Keep the sample fictional. Use generated geometry and artwork, not photos,
  personal layouts, names, local paths or tracking. Keep real-world adaptations
  in a separate private copy. Do not publish, enable Pages, add deployment
  automation or change visibility without explicit approval.
- Open the project root. Use Node.js 22.12+ with npm. Run `.\setup.ps1` on
  Windows or `bash setup.sh` on macOS. Edit `src/` and `build.mjs`, never the
  generated page. Preserve offline use and the bundled Three.js license.
- For another space, try **Room dimensions**, **Place** and **Rig** first.
  Change defaults and bounds in `src/model.mjs`, geometry in `src/set.mjs`,
  and procedural art in `src/surfaces.mjs`. Units are centimeters from the
  left end of the backdrop: X right, Y up, Z into the room. Match pivots and
  footprints. Keep the rig linked and existing layout files readable; version
  the file format and storage key together for incompatible changes.
- Run `npm run build` and `npm test`. Open `docs/index.html` offline. Check
  Room, Plan, Camera and Walk, all five looks, both desk heights, and layout
  export/import. Verify `docs/` contains only the rebuilt page and `.nojekyll`.
  Review source and the embedded output before an initial commit or push.
