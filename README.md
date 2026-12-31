# Stone & Terrain Studio

## [Open the live 3D editor](https://benitodilorenzo.github.io/StoneTerrainStudio/)

Start with the Reedbank cottage or choose **Clear** to build from scratch. No installation or sign-in required.

Build a thatched cottage, draw a stone wall along a slope, or carve a sea arch from a sketch. Stone & Terrain Studio is a local 3D editor for procedural rocks, terrain and historic structures. Save your scene as editable JSON, including object placement and brush strokes.

[![Open the editor with a cottage, boulders and a well](vorschau/editor.jpg)](https://benitodilorenzo.github.io/StoneTerrainStudio/)

## Run locally

**Web build** — Run `npm ci` and `npm run build:web`. Serve `dist/` over HTTPS or localhost. This version loads materials as needed. The 3D tools, example scenes and gallery are included. Scene files stay in the browser until you save them locally.

**Offline package** — Extract the ZIP and open `StoneTerrainStudio.html` in Chrome. The editor embeds its materials and runs without a server or account. Keep the adjacent files for the gallery and documentation.

**From source** — Use Node.js 22.14 or newer and npm in the repository root.

```sh
npm ci
npm run build
```

Open `StoneTerrainStudio.html`. The status bar shows the active renderer. WebGPU is preferred. The files `index.html`, `hof.html` and `atelier.html` are build templates.

## Try a first scene

1. **Reedbank** opens ready to edit. Select the cottage and adjust **Roof age**. **Clear** gives you an empty site. **Undo** brings your work back.
2. Select **Nature** and click the terrain to place a rock or cliff. For a custom shape, open **Freeform** and draw up to three outlines or import masks.
3. Choose **House**, **Wall** or **Well**. Drag corners to reshape a building. Use **Ruin** to erase material or push a wall until part of it falls.
4. **Scene** finds objects even when hidden behind others. Select **Open in workshop** for a close look. **Apply** returns your edits to the same position.
5. Use **Ground** and **Tracks** to shape terrain, lay paths and add footprints. **Save** downloads the scene. The project name opens a menu for individual recipes and OBJ export.

![Material, weather and distance controls in the rock workshop](vorschau/werkstatt.jpg)

| Control | Action |
| --- | --- |
| Left drag | Move, reshape or draw |
| Right drag and scroll | Orbit and zoom |
| Plan and Eye level | Arrange from above or walk through the site |
| F and Enter | Focus the selection or open the workshop |
| Esc | Exit the current tool |
| Ctrl Z, Ctrl Y, Ctrl S | Undo, redo, save |

Coasts and cliffs enter the site as scaled objects. Ocean water appears only in the coastal study. Complex rock footprints are approximate. The ground workshop samples the center of the site. OBJ carries geometry. Keep the JSON to edit procedural materials.

## Guides

- [Site controls](Bauplatz.md) and [building plans](Bauplan.md)
- [Cliffs, ground and shape masks](Landschaft.md)
- [JSON and browser API](Agenten.md) and [mixed scene](Beispiel-Landschaft.json)
- [Geometry and rendering measurements](Bauplatz-Pruefung.md)
- [Third-party notices](THIRD_PARTY.md) and [MIT license](LICENSE)

Open `Studien.html` for the local gallery. Direct links into `StoneTerrainStudio.html` support `#rock`, `#wall`, `#cliff`, `#ground`, `#draw` and `#hof`. Existing project identifiers, filenames and URL parameters remain compatible with earlier saves.

## Development

```sh
npm test
npm run test:ui
npm run cli -- catalog
npm run cli -- Beispiel-Landschaft.json
npm run cli -- Beispiel-Landschaft.json --out Output/FirstScene
```

Run the build before the browser test or a render with `--out`. Both use a local Chrome installation. Browser test captures go to `tmp/ui`. The generator and format tests run in Node.

`npm run stage` assembles the source tree in an empty `release/StoneTerrainStudio`. `npm run release` builds the offline ZIP in `release`. Both run locally. The generated viewer stays outside Git.
