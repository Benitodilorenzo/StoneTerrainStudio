# Control Stone & Terrain Studio with JSON

[Site editor](Bauplatz.html) · [Example job](Beispiel-Hofauftrag.json) · [Resolved scene](Beispiel-Anger.json) · [Building plans](Bauplan.md) · [Mixed scene](Beispiel-Landschaft.json)

Use meters throughout. Plan coordinates are `[x,z]`, with +X right and +Z down. Cameras use `[x,y,z]` with +Y up. Object yaw is clockwise in degrees. Foot angles use radians. Preset keys and format identifiers are stable across languages.

## First job

Open `Beispiel-Hofauftrag.json` via **Open** on the site to create a timber house, curved wall, well, path and three muddy footprints. **Save** downloads the resolved project. To add a single object to the current site, use **Open object or recipe** in the project menu.

```sh
node werkzeug.mjs catalog
node werkzeug.mjs describe cliff coast
node werkzeug.mjs Beispiel-Hofauftrag.json
node werkzeug.mjs Beispiel-Hofauftrag.json --out Output/Green01 --obj --atlas
```

Without `--out`, the CLI validates and prints JSON. Use `-` to read stdin. Rendering needs a current `npm run build`, local Chrome and Playwright. Choose a fresh directory. The CLI writes `Recipe.json`, `View.jpg` and `Metrics.json` and refuses to overwrite output files. Errors return exit code 1 and a JSON object with `ok: false` and `error` on stderr. No external model or game connection is required.

| Option | Effect |
| --- | --- |
| `--width 1480 --height 864` | 280 to 4,096 pixels on each axis |
| `--ui` | Capture controls with the scene |
| `--obj` | Write `Model.obj` for a site or nature study. Keep JSON for procedural materials |
| `--id haus` | Export this object and its views. Omit for a full site OBJ with terrain |
| `--atlas` | One atlas with 144 views per structure or 121 per rock. The CLI uses the first available ID from `--id`, `view.id` or the first object |
| `--native compact` or `--native full` | Write `Rock.forest` for a single rock |

## Site commands

Use `target: "site"` and a sequence of changes. Start with `base: "empty"` (default), `"initial"` for the mill yard, or a saved `anderswelt-hof-1` project. A command array alone also works.

```json
{
  "target": "site",
  "commands": [
    {"op":"set","name":"Creekside","light":29},
    {"op":"ground","patch":{"style":"meadow","size":36,"relief":0.74}},
    {"op":"add","id":"house","template":"fachhaus","z":-3,"yaw":8},
    {"op":"edit","id":"house","patch":{"brace":"knee","rock":"slate","wear":0.74}},
    {"op":"draw","id":"wall","plan":{"kind":"wall","bond":"river","height":1,"coping":true},"points":[[-4,6],[1,6],[5,4]]},
    {"op":"add","id":"spring","template":"spring","x":-6,"z":3},
    {"op":"brush","mode":"mud","radius":1.75,"power":0.86,"points":[[-2,3],[-1.4,3]]},
    {"op":"brush","mode":"foot","power":0.9,"points":[[-2,3,-0.65,1],[-1.7,2.4,-0.6,-1]]}
  ],
  "samples":[[-2,3],[1,6]],
  "view":{"mode":"camera","eye":[-12,7,17],"target":[0,1.3,0]}
}
```

| Operation | Input |
| --- | --- |
| `set` | name and sun elevation light in degrees |
| `ground` | patch with style, size, seed, relief, soft, wet, press, path and life |
| `add` | id, template or plan, optional x, z, yaw and name |
| `place` | id, preset or full recipe, position, yaw, scale and sink |
| `soil` | Ground workshop recipe. Keeps site size and adds stamps relative to the center |
| `draw` | id, plan and world points. The bounding box center becomes the local origin |
| `move` | id and x, z, yaw or name |
| `edit` | id and patch for the local plan |
| `vertex` | id and the same number of local points. Use adaptRoof to allow roof changes |
| `resize` | id, axis 0 for X or 1 for Z, value in meters |
| `opening` | id and opening with kind, zero-based edge, offset at, width, height and sill |
| `remove` | id of the object |
| `brush` | mode, points, radius, power and optional bank for raise or lower |
| `damage` | id, kind erase or push, radius, trail or at, and force for a push |
| `repair` | id of the damaged building or wall |
| `clearBrush` | Remove all site strokes |

For example, `{"op":"place","id":"rock","preset":"granite","x":2,"z":1,"sink":0.2,"scale":1}` places a boulder. See `targets.site.objects` in the catalog. Scale multiplies dimensions. Sink lowers the base in meters. Use `patch.sink` for embedding or replace `patch.recipe` with a complete recipe to edit materials. Other consumers must support nested `plan.recipe` records, including freeform masks. Coast previews start at 4% scale on site. Rock footprints are approximate.

Sites span 8 to 90 m per side and allow 96 objects per file. Use `fachhaus` for a timber house, `flussmauer` for a river stone wall, `bergfried` for a keep, `ringmauer` for a curtain wall, `well` or `spring` for wells. See the [plan reference](Bauplan.md) for all shape and opening constraints.

Ground styles include `forest`, `leaves`, `field`, `meadow`, `earth`, `clay`, `sand` and `snow`. Brush modes include `raise`, `lower`, `level`, `smooth`, `wet`, `dry`, `path`, `mud`, `foot`, `press` and `lift`. Use up to 4,096 points per stroke. Space stamps closely for continuous lines. Foot points are `[x,z,angle,side]`. Angle zero faces −Z. Alternate sides 1 and −1.

Ground samples report height in meters, material, cover, wear, wet, mud, compression, pooling and rawCover. These are local influences. Negative rawCover values can represent painted mud. Views include orbit, plan, stand, camera and viewSize. Try `{"mode":"viewSize","id":"house","px":140,"az":-33,"alt":11,"lod":-1}` for a fixed projected size. Use -1 for automatic switching, 0 to 3 for fixed geometry, and -2 for an impostor.

## Thatch, banking and damage

[Complete cottage job](Beispiel-Reet.json) · [Complete ruin job](Beispiel-Ruine.json)

```json
{
  "target":"site",
  "commands":[
    {"op":"add","id":"hut","template":"fachhaus","x":0,"z":0},
    {"op":"edit","id":"hut","patch":{"covering":"thatch","roofAge":0.83}},
    {"op":"brush","mode":"raise","radius":1.75,"power":0.54,"points":[[-3.3,3.2],[-2.8,3.21],[-2.4,3.2]],"bank":{"id":"hut","side":1}},
    {"op":"damage","id":"hut","kind":"push","radius":0.65,"force":0.46,"at":[3.43,0.57,2.94]}
  ]
}
```

On an edge directed along `[dx,dz]`, side 1 points toward `[-dz,dx]`. Use -1 for the other side. The stroke uses site coordinates.

Damage uses unrotated local meters `[x,height above base,z]`. Use one hit in `at` with force 0.02 to 1 for a push or up to 384 points in `trail` for an eraser. Radius ranges from 0.17 to 3.8 m. Each object supports 96 strokes and 1,536 points in total. Damage follows the object as it moves. OBJ exports the settled state. The editor shows the fall.

## Single studies

Each line is a separate job.

```jsonl
{"target":"nature","template":"ringmauer","patch":{"walk":true,"merlon":1.12},"view":{"mode":"corner","index":1,"side":"over"}}
{"target":"nature","template":"brandungstor","patch":{"wear":0.76},"view":"whole"}
{"target":"nature","mode":"cliff","style":"shelter","view":"detail"}
{"target":"nature","mode":"ground","style":"clay","stamps":[[0,0,0.154,0.88,"foot",0.17]]}
{"target":"nature","mode":"draw","images":[{"file":"outline.png","index":0}]}
{"target":"rock","patch":{"kind":"boulder","rock":"gneiss","width":2.5,"height":1.5,"depth":1.7,"moss":0.48,"wet":0.35},"splash":[[0,0]]}
```

- **Cliffs** support gorge, escarpment, shelter, arete and coast. See the catalog for coastal profiles. Water is for preview only.
- **Rocks** support field, boulder, pebble, slab, talus and menhir. Use up to three splash pairs in normalized screen coordinates from −1 to +1. For a fixed distance try `{"mode":"metres","metres":20,"az":37}`. See `targets.rock.lod` for named levels.
- **Masks** use indices 0, 1 and 2 for front, right and top. Use PNG, WebP or JPEG up to 12 MiB each. Set negative to true to invert. File paths resolve relative to the job or the working directory for stdin. Validation checks parameters. Rendering reads the files. Alternatively supply three entries in masks, each null or a Base64 encoding of 192 × 192 grayscale values.
- **Ground** stamps are `[x,z,radius,force,type,angle]`. Type is foot, press, lift or wet.
- **Camera** modes include whole, detail, eye, camera, corner and far. A corner needs a plan and a side of outside, inside or over. Far sets projected structure size.

## Browser API

Wait until `document.body.dataset.ready === 'yes'`. Await each operation before the next change. The following example changes the open scene.

```js
const site = window.bauplatz
const job = {target:'site',commands:[
  {op:'add',id:'house',template:'fachhaus'},
  {op:'add',id:'well',template:'spring',x:-6,z:4}
]}
const preview = site.prepare(job)
const result = await site.execute(job)
await site.apply([{op:'move',id:'house',yaw:15},{op:'edit',id:'house',patch:{wear:0.73}}])
site.select('house')
site.view('plan')
const plan = site.project()
const sample = site.sample(-5.3,3.8)
await site.atlas('house')
site.viewSize('house',120,-33,11)
const metrics = site.metrics()
const obj = site.obj({id:'house'})
const zip = await site.atlasZip('house')
```

Use `catalogue()` and `capabilities()` for discovery. `prepare` validates without changing the site. `execute` loads a resolved job. `apply` groups commands into one undo step. Data helpers include `empty`, `template`, `templates`, `validate`, `load` and `project`. Use `camera`, `view`, `viewSize`, `projectPoint` and `groundAt` for camera control and canvas-relative CSS pixels.

`lock(level)` overrides detail. `metrics().items` separates geometry, borders, shadows and impostors. `obj` and `atlasZip` return Blobs. `installAtlas(id,bytes)` accepts ZIP bytes as Uint8Array and checks lighting and orientation. Each 144-view archive includes `views.json` with directions and depth decoding, `views.png`, `z.png` and packed `detail.rgba`, `depth.rgba` and `far.rgba` tiles at 256, 128 and 64 pixels.

Use `window.landschaft` for nature studies and `window.lab` for individual rocks. The CLI opens the correct viewer automatically.
