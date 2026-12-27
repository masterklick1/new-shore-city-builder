# Project rules

- The mobile game lives in `expo/`. Game rules (map, story, machines, driving, economy) are pure TypeScript under `expo/lib/game/` with no React or react-native imports, tested with `bun test lib/game` from `expo/`. Why: rules stay checkable without a phone.
- Player-facing strings live in `expo/lib/i18n.ts` and `expo/lib/game/story.ts` with `ru` and `en` for each. Why: the game ships in both languages.
- The valley is drawn top-down from painted sprites in `expo/assets/game/` (machines point up in the file). Why: one art direction for every machine and tile.
