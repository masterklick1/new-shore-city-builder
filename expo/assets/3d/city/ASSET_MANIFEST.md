# City 3D asset pack

Initial GLB assets imported from [kayquer/kit-cidade-lowpoly](https://github.com/kayquer/kit-cidade-lowpoly).

The upstream repository publishes these models under **CC0 1.0 Universal** (see the copied `LICENSE` file). The imported source files are preserved without modification.

## Imported models

| Asset | In-game path | Current integration |
|---|---|---|
| Economic house | `expo/assets/3d/city/residential/casa_economica.glb` | Connected to residential GLB renderer |
| Apartment building | `expo/assets/3d/city/residential/predio_apartamentos.glb` | Connected to residential GLB renderer |
| Tall residential building | `expo/assets/3d/city/residential/predio_alto.glb` | Connected to residential GLB renderer |
| Small shop | `expo/assets/3d/city/commercial/loja_simples.glb` | Imported; not yet connected to live scene |
| School | `expo/assets/3d/city/public/escola.glb` | Imported; not yet connected to live scene |
| Hospital | `expo/assets/3d/city/public/hospital.glb` | Imported; not yet connected to live scene |
| Police station | `expo/assets/3d/city/public/policia.glb` | Imported; not yet connected to live scene |
| Factory | `expo/assets/3d/city/industrial/fabrica.glb` | Imported; not yet connected to live scene |

## Integration history

- **PR #47** — imported the eight CC0 GLB source files and the upstream license.
- **PR #48** — added three residential building type IDs and persisted the selected type in game state.
- **PR #49** — connected the three residential GLB models to the 3D renderer. The renderer keeps a procedural fallback for loading failures and legacy saves without a selected type.
- **PR #50** — wired the gameplay build action to open the building picker and pass the selected residential type into the work operation.
- **PR #51** — documented candidate open asset sources and the import/integration workflow.

## Important status notes

- Only the three residential models are currently connected to the live 3D building renderer.
- The other five models are present in the repository as source assets; they are **not** yet selectable or rendered in the live city.
- The residential picker currently has three options. It does not yet provide true 3D preview cards, building costs, unlock requirements, or multi-tile footprints.
- Visual appearance and picker interaction in the user's updated Lovable Preview still require user-side confirmation. CI passing does not replace visual testing in the deployed preview.
- Future imports must be recorded here with their exact source URL, author, license, modifications, and integration status. Check each file's license individually before import, even when the repository generally advertises CC0.
