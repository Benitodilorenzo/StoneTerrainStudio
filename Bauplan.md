# Natural stone and building plans

[Site](Bauplatz.html) · [Plan workshop](Bauwerk.html) · [JSON API](Agenten.md) · [Compare views](Ansichten.html) · [Corner detail](Eckvergleich.html#Kante-02)

## Work with a plan

Choose a preset in the masonry workshop. Changing the preset replaces the current plan. Use the drawing tool to move corners, draw a new outline, vary open wall heights or place openings. The canvas shows entrances in orange and windows in teal. **Draw in 3D** projects the stroke onto the ground. Tilt the camera down first. Save a plan for reuse or a complete recipe for later editing.

To inspect a corner, open the longhouse and use **Outside**, **Inside** and **Top**. Drag the divider across the [outer corner](Eckvergleich.html#Kante-02) to compare levels. The alternating long sides tie the two wall runs together. Check the lower bearing edges as well as the silhouette. Use a timber preset to see the posts, shutters and roof in context.

## Plan format

A low wall with a raised arch in its center section can be described as follows.

~~~json
{
  "kind": "wall",
  "points": [[-5,0,1.3],[-2,1,2.9],[2,1,2.9],[5,-1,1.6]],
  "height": 2.9, "thickness": 0.54, "seed": 518,
  "rock": "gneiss", "bond": "field", "trim": "stone",
  "coping": true, "block": 0.36, "moss": 0.44, "wear": 0.64,
  "openings": [{"kind":"arch","edge":1,"at":2,"width":1.55,"height":2.25}]
}
~~~

This rectangular house leaves room for automatic windows and a door.

~~~json
{"kind":"house","points":[[-4,3],[4,3],[4,-3],[-4,-3]],"roof":"none","crown":"gable","rock":"slate","bond":"slabs","trim":"stone"}
~~~

| Input | Meaning |
| --- | --- |
| kind, points | wall takes 2–24 points and house takes 3–24. Use [x,z] or [x,z,height] in meters. Y points up from the base at zero |
| height, thickness | Height 0.58–8 m, thickness 0.20–1.20 m. Maximum edge 36 m, total 104 m. Avoid acute bends and crossings |
| crown | plain, broken, gable or battlements. Open roofs allow independent corner heights. Stone gables need a rectangle |
| covering, roofAge | thatch or shingles for gable and pyramid roofs. Age 0–1, default 0.79 |
| damage | Local hits or strokes. See [banking and damage](Agenten.md#thatch-banking-and-damage) |
| roof, rise | Default none. auto selects gable on rectangles, otherwise hip or flat. Rise 0.25–6 m. Use equal eaves with a plain crown |
| rock | granite, gohrisch, limestone, sandstone, basalt, slate, gneiss, chalk, rhyolite, quartzite, tuff, dolomite |
| bond, trim, coping | mixed rubble, field stones, river stones, slabs or courses. Trim options are stone, wood and frame. Enable coping on open walls |
| shutters, bay, brace | Shutters work with wood or frame. Timber bay width 0.61–3.8 m. Braces can be diagonal, cross or knee |
| crown=battlements | Merlon height 0.44–1.58 m, pitch 1.32–3.80 m. Toggle walk and buttress. Set walkWidth to 0.47–1.86 m |
| openings | Up to 64. Omit for automatic openings where possible. Supply [] for solid walls |
| opening fields | kind is door, window, arch or round. edge starts at 0. at measures from the edge start to the center. Set width, height and sill above the base. For round openings, width is diameter |
| seed, block, wear, moss, wet, life, light | Integer seed 0–2,147,483,647. Block size 0.18–0.81 m. Four intensities 0–1. Sun elevation 6–76 degrees |

## Validate and render

~~~sh
node auftrag.mjs Beispiel-Haus.json
node auftrag.mjs Beispiel-Haus.json --out Output/Corner01 --corner 0 --side outside
node auftrag.mjs Beispiel-Mauer.json --out Output/Wall01 --view whole --obj
~~~

Node returns JSON with ok, plan, span and perimeter. Errors go to stderr with exit code 1. Use a fresh output directory and a current browser build for renders. Playwright launches local Chrome and writes View.jpg, Recipe.json and optionally Model.obj. Choose whole, eye or detail. For a corner replace --view with a zero-based corner index and a side of outside, inside or over. The result also reports camera position, target and vertical field of view.

### JavaScript

Validate geometry directly in Node.

~~~js
import {normalize} from './bauplan.mjs'
import {vorlagen} from './bauarten.mjs'
const house = normalize({...vorlagen.feldhaus[1], seed:191})
console.log(house.spec, house.perimeter)
~~~

In the loaded plan workshop use the browser API.

~~~js
const lab = window.landschaft
const input = structuredClone(lab.templates().vorlagen.kuestenhof[1])
input.points[1][0] += 1
input.points[2][0] += 1
const plan = lab.validate(input)
const result = await lab.build(plan)
console.log(result.assets, result.fullAssets, lab.segments())
console.log(lab.corner(0, 'outside'))
console.log(lab.corner(0, 'over'))
console.log(lab.viewpoint(), lab.stats().groups)
console.log(lab.camera([1,1.65,7], [0,1.4,2]))
~~~

`lab.plan()` returns the normalized plan. Use `lab.snapshot()` and `lab.restore(recipe)` for a complete recipe. `lab.template('saulen')` loads the basalt coast. After template, activate or restore, wait for `lab.ready()` to return yes and handle error. Coastal width stores one tenth of the full length shown in the editor.

## Visual references

[Staffa](https://en.wikipedia.org/wiki/Staffa) informed the tilted basalt groups. [Seven Sisters](https://en.wikipedia.org/wiki/Seven_Sisters,_East_Sussex) informed the contrast of turf and chalk. Compare bedding at the [Cliffs of Moher](https://en.wikipedia.org/wiki/Cliffs_of_Moher), fractured pillars in the [Elbe Sandstone Mountains](https://en.wikipedia.org/wiki/Elbe_Sandstone_Mountains) and vegetated gullies at [Verdon](https://en.wikipedia.org/wiki/Verdon_Gorge) and [Nā Pali](https://en.wikipedia.org/wiki/Nā_Pali_Coast_State_Park). Architectural references include [fieldstone](https://en.wikipedia.org/wiki/Fieldstone), [blackhouses](https://en.wikipedia.org/wiki/Blackhouse_(building)) and the [Cotswolds](https://en.wikipedia.org/wiki/Cotswolds).

## Historical camera tests

[Camera runs](Aufwand.json) used a 1,512 × 890 lab window. [Profiles](Profile.json) record additional presets. Counts below are triangles. See [current measurement notes](Bauplatz-Pruefung.md) for transitions and view atlases.

| Design | Nearest section | Model | Scene | Full model |
| --- | ---: | ---: | ---: | ---: |
| 14.79 m wall | 0.78 m | 22,184 | 34,559 | 35,916 |
| Wall | 6.78 m | 6,198 | 18,573 | 35,916 |
| Wall | 24.77 m | 1,820 | 11,068 | 35,916 |
| 540 m gneiss coast | 4.03 m | 50,294 | 61,238 | 126,408 |
| Gneiss coast | 36.33 m | 39,746 | 50,690 | 126,408 |
| Gneiss coast | 103.45 m | 32,376 | 40,874 | 126,408 |
| Gneiss coast | 453.18 m | 4,593 | 12,521 | 126,408 |

[Corner joints](Eckanschluesse.json) · [Corner camera path](Eckfahrt.json) · [Bearing tests](bilder/Bauvergleich/Auflage.json) · [Example arch](Beispiel-Bogen.json) · [Rendered arch](bilder/Agentenbogen.jpg) · [Local coastal detail](bilder/Felsenkamm.jpg)
