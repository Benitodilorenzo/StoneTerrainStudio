# Site editor

[Open the mill yard](Bauplatz.html) · [Thatched cottage](Reethof.html) · [Ruins](Ruine.html) · [Compare studies](Werkstattvergleich.html) · [API](Agenten.md)

Open `StoneTerrainStudio.html` from the extracted download or [build it locally](README.md). Reedbank opens with a cottage, a wall, a well and two rocks. Select any object to see its settings. Click the project name to switch examples. Use **Clear** to start over and **Undo** to restore the previous scene.

![Mill yard with a selected timber house](bilder/Bauplatz/Hof.jpg)

## Build a house

1. Choose **Empty site** in the project menu. Set a surface under **Ground**. Open **Area & relief** to adjust site size, relief, vegetation and sun.
2. Switch to **Plan**. Choose **House**, select a preset and click the site. Alternatively drag a **Rectangle** or use **Freeform** to place corners. Double-click, press Enter or select **Done** to close the house. A wall stays open.
3. Drag a gold corner. Adjacent corners move with it on rectangular plans. Hold Shift to free the corner. If the gable roof no longer fits, the editor adjusts it. Drag the curved arrow around the building in plan view or sideways in 3D. Hold Shift for 15° increments.
4. Type exact dimensions and rotation under **Dimensions**. Both decimal points and commas are accepted. Under **Construction** choose the masonry, frame and roof. Expand **Shape & details** to adjust braces, bay width, shutters or seed. **Randomize** preserves the footprint.
5. Choose a tool under **Doors & windows** and click a wall. Select **Move** and drag the handle along the edge. Offset measures from the start of the edge to the center of the opening. The last valid position is retained when openings collide or a wall becomes too short.
6. Double-click or press F to focus. Press Enter to open the workshop. **Apply** updates the selected object. Use **Scene** to search for objects by name, type or ID.

[Plan view](bilder/Bauplatz/Grundriss.jpg) · [Moving an opening](bilder/Bauplatz/Oeffnung.jpg) · [Eye level](bilder/Bauplatz/Augenhoehe.jpg)

## Age a roof

Open [Reedbank](Reethof.html). Choose a gable or pyramid roof, then set **Roofing** to **Thatch** or **Wood shingles**. Drag **Roof age** from 0 to 100%. Reeds turn gray, edges fray and rain leaves dark streaks. Shingles develop chipped edges and deposits under the overlaps. Use **Wetness** separately for current weather.

## Make a ruin

Open [The Old Well](Ruine.html), select the gable and choose **Ruin → Rebuild** to start with an intact wall. Set the eraser radius, drag over masonry, beams or roofing and release. One stroke counts as one undo step. With **Push**, choose the force and click near the top for a small notch or lower down for a larger breach. Walk through a wide opening at eye level. **Rebuild** repairs only the selection. Collapse uses a local fracture model and cannot predict structural safety.

[Compare breaches](Werkstattvergleich.html#bresche) · [Damaged thatch](bilder/Abbruch/ReetAbgedeckt.jpg)

## Bank soil against a wall

Choose **Ground → Raise** or **Lower** and enable **Facing side only**. Face the wall and begin brushing near its base. The gold edge marks the contact line. In plan view the starting point determines which side receives soil. Disable the option to sculpt freely. Raise and lower soften near existing peaks and hollows. The foundation is leveled again when an object moves.

[Front](bilder/Erdarbeit/Angelegt.jpg) · [Back](bilder/Erdarbeit/Rueckseite.jpg) · [Crest](bilder/Erdarbeit/Kuppe.jpg)

## Paths and tracks

Choose one surface for the site, then paint local patches. Try mud on a meadow. Adjust moisture and softness, then use **Tracks** to lay a path or footprints. Adjust stride for a walking trail. The ground profile workshop samples an 8 × 8 m area at the center. Applying a profile keeps site size and existing strokes. For a draw well or spring well, select **Well**, click the ground and adjust the dimensions and water level.

[Clay](bilder/Spuren/Lehm.jpg) · [Wet footprint](bilder/Spuren/Nass.jpg) · [Sand](bilder/Spuren/Sand.jpg) · [Snow](bilder/Spuren/Schnee.jpg)

## Navigation and files

| Control | Action |
| --- | --- |
| Left drag | Move the selection, edit a handle or draw |
| Right drag | Orbit in 3D, pan in plan view, look around at eye level |
| Middle drag and scroll | Pan and zoom in 3D or plan view |
| Eye level | Start 1.62 m above the terrain. Scroll to walk and Shift-scroll to sidestep |
| Choose position | Click the plan and drag in the direction you want to face |
| Esc | Cancel the current gesture or return to selection |
| Ctrl Z and Ctrl Y | Undo and redo up to 48 steps |
| Ctrl D and Delete | Duplicate or remove the selection |
| Ctrl S and Ctrl O | Save or open a project |

Save before reloading or closing the tab. The local JSON records plans, terrain settings and strokes. Click the project name for **Save selection** and **Export site as OBJ**. The OBJ contains full geometry in meters including terrain. Procedural materials, vegetation borders and view atlases stay in the lab. On small screens use the sliders icon to open **Properties** and **View** to return.

## Compare detail levels

Expand **Detail & distance** and compare L0 to L3 at a fixed camera. The switch affects the scene and the counts describe the selection. **Auto** uses projected size. **Far** moves to a distant view. Simplified geometry remains visible until images are ready.

Use **Generate 144 views** for a structure. Save the resulting ZIP and use **Open atlas** to restore it. Moving a structure is supported. Changes to geometry, rotation or lighting require a matching atlas. Inspect thin battlements, eaves and narrow openings. Shadows have a separate pass.

[Corner comparison](Eckvergleich.html) · [Measurement notes](Bauplatz-Pruefung.md)
