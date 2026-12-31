# Site and masonry test notes

[Editor](Bauplatz.html) · [Four levels](Eckvergleich.html) · [Controls](Bauplatz.md) · [API](Agenten.md)

These measurements describe recorded WebGPU runs. They are useful for comparing geometry, transitions and memory. They do not predict frame rates or guarantee identical pixels on other devices.

## Roofs and damage

[Reedbank](Reethof.html) · [The Old Well](Ruine.html) · [Workshop comparison](Werkstattvergleich.html) · [Roof data](bilder/Dach/Aufwand.json)

| Roof covering | L0 | L1 | L2 | L3 |
| --- | ---: | ---: | ---: | ---: |
| Thatch | 2,044 | 1,212 | 908 | 532 |
| Wood shingles | 14,656 | 9,504 | 6,194 | 3,050 |

The table isolates roof triangles on the tested timber house. The thatch groups reduce close-up roof geometry by about 86%. The wood tests compare the triangles retained on each side of a transition. The eave test checks shared edges and normals. Erasing removes material on both sides. A push can bring down the masonry above a low hit. Undo, repair and reload are separate checks.

The following fixed-camera measurements cover 30 changes in each variant with three viewing angles. Values are absolute RGB channel differences on a scale of 0–255. Thin edges have larger local differences.

| Variant | Highest mean | Largest single difference |
| --- | ---: | ---: |
| [Thatch](bilder/ReetWeit/Uebergaenge.json) | 0.4015 | 37 |
| [Shingles](bilder/Fernsicht/Uebergaenge.json) | 0.3566 | 104 |
| [Damaged house](bilder/RuineWeit/Uebergaenge.json) | 0.3333 | 67 |

## Corner support

![Longhouse corner at four fixed levels](bilder/Eckvergleich.jpg)

Compare the short side of the middle stone and the reveal on the right. L1 retains the outer fracture edges. In L2 the bearing edges remain in contact. The flatter bevel of L3 is most visible when forcing a distant level in a close view.

| Level | Triangles per shaped stone | 189 stones | Whole longhouse | Unsupported pairs before | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| L0 | 64 | 12,096 | 50,020 | 0 | 0 |
| L1 | 44 | 8,316 | 22,340 | 75 | 0 |
| L2 | 28 | 5,292 | 9,992 | 1 | 0 |
| L3 | 12 | 2,268 | 6,718 | 0 | 0 |

Up to 289 rays through the joint footprint compare the upper face of the lower block with the lower face of the upper block. The previous worst L1 gap was 24.83 mm. After correction, the worst L1 pair touched at 40.44% of shared probe hits. The minimum over all sampled conditions was 30.22%. This is a visual contact test only.

The test covered 1,557 pairs across 14 presets with three seeds each. It sampled 24,489 states including 25%, 50% and 75% transitions and neighboring sections at different stages. The table shows fixed levels only. Across 2,586 shaped stones and 7,758 transitions, endpoint triangles matched the next level. Normals and material coordinates were also compared. On a return trip through 42 camera positions, visibility, level and blend matched. Geometry can still change shading and occlusion.

Four additional footprints with angled sides and a setback were tested in both directions as houses and open walls at three thicknesses. The 48 plans retained contact across another 1,248 pairs and 22,236 states. The smallest measured ratio was 39.18%.

[Before](bilder/Bauvergleich/AltAuflage.json) · [After](bilder/Bauvergleich/Auflage.json) · [Free plans](bilder/Bauvergleich/FreieAuflage.json) · [Cameras](Eckfahrt.json)

## Wall relief

Each section transitions separately. Removed vertices move onto the next relief. Section boundaries stay fixed and the original surface anchors material coordinates. Across 14 presets and 2,002 settings, all 260,364 test points had a target. The mapping used 6,065,586 bytes of CPU memory across the 14 models.

In a central 330 × 330 crop, the second switch on a curved river stone wall went from 31,259 to 257 pixels above eight mean absolute RGB levels. On the final fortress wall switch the count rose from 76 to 125. The thresholds changed slightly during development. Thin battlements remain sensitive to changes in distant geometry.

[Mapping](bilder/Bauvergleich/Wandbett.json) · [Before](bilder/Bauvergleich/Wandsprung.json) · [After](bilder/Bauvergleich/Wandfinal.json)

## Cost of 144 views

[Compare seven structures](bilder/Bauvergleich/Direkt.png) · [Inspect magnified seam differences](bilder/Fernsicht/Naht.png)

A building uses seven elevation rings from −10° to directly overhead with 16, 36, 32, 27, 20, 12 and 1 views. Each direction has color and depth at 256, 128 and 64 pixels. Individual rocks use a separate set of 121 directions.

| Model | L0 | L3 | Transition | Impostor | Packed CPU data |
| --- | ---: | ---: | ---: | ---: | ---: |
| Timber house | 52,604 | 10,220 | 6,074 | 2 | 14.40 MiB |
| River stone wall | 15,956 | 2,066 | 534 | 2 | 5.03 MiB |
| Watchtower | 82,768 | 12,130 | 8,554 | 2 | 20.03 MiB |
| Draw well | 10,465 | 2,649 | 2,651 | 2 | 11.09 MiB |
| Spring well | 3,037 | 765 | 695 | 2 | 7.32 MiB |
| Curtain wall | 63,840 | 8,988 | 5,174 | 2 | 7.61 MiB |
| Fieldstone house | 47,156 | 5,268 | 2,090 | 2 | 13.36 MiB |

The comparison uses a projected size of 141 pixels and forces the final impostor column. At 107 and 51 pixels all seven presets switched automatically to two visible triangles. Transition counts include active sections, any substitute geometry and a quad. Shadow depth, texture storage and blending still consume resources.

The shared cache holds up to 88 MiB of packed data. Identical models with matching light can share a set. When full, geometry remains visible. Explicit exports can temporarily exceed the limit. The GPU receives active directions only. Four 256-pixel views with coverage use 1.25 MiB. The smaller sets use 240 KiB and 40 KiB. Blending needs two sizes at once. A 256-pixel intermediate image has about 56% fewer pixels than a 384-pixel image.

Image transitions span 164–112, 87–57 and 35–22 projected pixels. At ±0.001 pixels around the first two boundaries, the mill yard house reached a maximum average absolute difference of 0.478 per channel in a 180 × 180 crop across three directions. At blend completion the maximum average was 0.007. One channel differed by up to 37. Fully forced geometry and impostors can differ more. The watchtower averaged 5.934 levels in the central crop.

[Detailed measurements](bilder/Bauvergleich/Messung.json) · [Transition thresholds](bilder/Fernsicht/Uebergaenge.json) · [Seam data](bilder/Fernsicht/Naht.json)

## Editor checks

| Test | Recorded result |
| --- | --- |
| Transform | Moved a house, freed one corner and rotated by 37°. Width remained editable and the roof adjusted |
| Opening | Moved an opening by 31.8 cm and retained its offset across camera changes |
| Round trip | Drew a house, a wall and an open wall run, placed a well, then reloaded a six-object site and tested undo and redo |
| Selection | Selected a two-triangle impostor and a wall above the horizon at eye level |
| Ground | Level and mud previews agreed with sample points. Moving a house exposed the previously edited ground |
| Tracks | Five footprints refined 63 cells at about 13 mm spacing, adding 4,744 triangles and just under 35 mm of depression. Undo and redo were checked |

[Editing](bilder/Bauplatz/Maus.jpg) · [Plan](bilder/Bauplatz/Grundriss.jpg) · [Opening](bilder/Bauplatz/Oeffnung.jpg) · [Wet footprint](bilder/Spuren/Nass.jpg) · [Mobile layout](bilder/Bauplatz/Mobil.jpg)

The header holds project controls. The left toolbar contains editing tools, the central canvas shows the site and the right panel holds properties. Narrow screens move tools below the canvas and show a property sheet. Desktop viewport tests do not cover mobile GPU drivers or multitouch gestures.

The [example job](Beispiel-Hofauftrag.json) creates [The Old Green](Bauplatz.html?entwurf=anger). See its [recorded samples](bilder/Bauplatz/Anger-Messung.json). The generator builds structural shells, surrounds and wells. Furnished interiors, multistory floor plans and working well mechanisms remain outside these tests.
