# Body artwork

`male-map-data.json` and `female-map-data.json` are unmodified copies from Open Muscle Map, used under the MIT license in [LICENSE](LICENSE).

- **Source:** https://github.com/PerspicaciousGuy/Open-Muscle-Map (folder `muscle-map/`)
- **Commit:** `df85e6c6cfecb14f66fd0b39a8d409a417cc6407` (2026-10-17)
- **Copied:** 2026-12-24

The license notice must stay with these files, and must appear in the app's acknowledgements when the artwork ships.

Only `src/visuals/body/artwork.ts` reads these files. The artwork names its shapes; `src/visuals/body/muscleMap.ts` decides which of our 18 muscles each one belongs to. The source calls its shapes a schematic fitness diagram, not exact anatomy.
