# Landscape workshop

[Site](Bauplatz.html) · [Site controls](Bauplatz.md) · [JSON API](Agenten.md) · [Comparison](Ansichten.html) · [Gallery](Studien.html)

Use the [workshop comparison](Werkstattvergleich.html) to inspect 20 pairs of captures. Drag the divider over the [granite ridge](Werkstattvergleich.html#grat), the [plowed field](Werkstattvergleich.html#acker) or the [roof](Werkstattvergleich.html#reet).

## Move between site and workshop

[The Old Green](Bauplatz.html?entwurf=anger) combines a house, a curved river stone wall, a well and tracks. Use the site to position objects and open the workshop for individual details. The [thatched cottage](Reethof.html) has modeled eaves, a bound ridge and a roof age control. [The Old Well](Ruine.html) demonstrates damaged masonry and reconstruction.

In a standalone study, drag to orbit, scroll to zoom and double-click to focus. Use **Overview**, **Detail** and **Eye level** for repeatable views.

## Study types

- **Masonry** includes walls, openings, roofless houses and wells. Draw a plan or load a preset. For a facade or rubble or dry stone wall, **100 walls · Far model** shows a family of instances sharing one shell. A new seed changes the family. See [building plans](Bauplan.md).
- **Steep slopes** combine inclined fracture planes, broken ledges and talus. Adjust setback and orbit to the side to inspect an overhang. Sea arches have open geometry. The ocean, static surf and distant cliffs provide context.
- **Ground** starts with a deformable height field. Shift-drag to indent or select a tool for lifting soil, adding moisture or placing individual footprints. **Make trail** lays eleven staggered stamps. Adjust softness to smooth hills and the pressure response to change footprint depth. Choose **Orbit camera** when finished. Standalone recipes accept up to 4,000 edits.
- **Freeform** combines front, right and top outlines. Start with one. Empty views leave the remaining axes unconstrained. **Outline** replaces a contour, **Pen** adds material and **Eraser** removes it. Each mask uses 192 × 192 samples. The generator retains the largest connected body. To control a hidden recess, edit another view. Transparent images use alpha. Otherwise the light area is filled unless inverted.
- **Single rocks** offer twelve rock types with different shapes, grain, bedding and water response. Several share the same source scans. Use **Dry**, **Rain** or **Splash** to inspect the material. Shift-click places a splash. The scale marks eye level at 1.65 m. Inspect the [fixed camera transitions](bilder/Uebergaenge.html) or export a 121-view atlas.

## Save and exchange

Save the recipe before reloading. JSON preserves parameters, strokes and any masks. Camera position is separate. OBJ exports the main geometry in meters with +Y up, including woodwork or talus where applicable. Instanced wall previews export one template. Vegetation, background scenery, water, light and WebGPU materials remain in the preview.

In the landscape workshop, supply a PNG Blob or File as `pngBlob`. Mask indices are 0 for front, 1 for right and 2 for top.

~~~js
const lab = window.landschaft
lab.activate('draw')
await lab.mask(0, pngBlob, false)
const recipe = lab.snapshot()
lab.restore(recipe)
~~~

Wait for readiness before sampling. In ground mode, `lab.sample(x,z)` uses meters relative to the center. For the site editor use `window.bauplatz.sample(x,z)`. See the [API guide](Agenten.md) for the two stroke formats.

## Early measurements

These are historical triangle counts. For later measurements see [building plans](Bauplan.md) and [technical checks](Bauplatz-Pruefung.md).

| Study | Result |
| --- | --- |
| Fieldstone house with timber, seed 374 | 26,286 model triangles |
| 100 walls in one geometry group | 14,800 excluding wood and plants |
| First freeform arch | 25,300 |
| Coast with talus | 94,388 on the model, 192,249 including scenery |
| Forest floor, 8 × 8 m | 81,608 for ground, 127,664 with plants and deadwood |
| Powder snow trail | 115,200 and approximately 6.65 cm compression at step six |

## Implementation

- `bauplan.mjs` validates dimensions and corners. `gewande.mjs` builds surrounds and corner stones. `lagen.mjs` builds the material layers. `abschnitte.mjs` selects local resolution.
- `brandung.mjs`, `kluft.mjs`, `felslicht.mjs` and `wasserlinie.mjs` handle coast geometry, rock structure, shading and foam.
- `studien.mjs` assembles the scene. `mauer.mjs` generates the shell and joints. `reliefraum.mjs` extracts surfaces from volume fields. `konturen.mjs` manages sketches. `boden.mjs` calculates height, contact and footprints. `naturlicht.mjs`, `bewuchs.mjs` and `sorten.mjs` supply materials, plants and variants.
- [GroundsJS](https://github.com/maxliebscher/GroundsJS) informed the design of contact, editing and furrows. See [asset sources](THIRD_PARTY.md) for scans and licenses.
