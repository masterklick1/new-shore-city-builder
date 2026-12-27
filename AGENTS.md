# Project rules

- The mobile game lives in `expo/`. Game rules (map, story, machines, driving, economy) are pure TypeScript under `expo/lib/game/` with no React or react-native imports, tested with `bun test lib/game` from `expo/`. Why: rules stay checkable without a phone.
- Player-facing strings live in `expo/lib/i18n.ts` and `expo/lib/game/story.ts` with `ru` and `en` for each. Why: the game ships in both languages.
- On a phone the valley is a 3D scene (`expo/components/Valley3D.tsx`, built by pure three.js modules in `expo/lib/scene/`); the browser preview and phones where the scene cannot start show the top-down view from painted sprites in `expo/assets/game/` (machines point up in the file). Both views draw the same game state from `expo/lib/game/`. Why: 3D cannot run in the preview, and the game must stay playable there.
