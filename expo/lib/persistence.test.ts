import { expect, test } from "bun:test";

import { shouldApplyHydratedSave } from "./persistence";

test("a stored save can hydrate when no player action happened during the read", () => {
  expect(shouldApplyHydratedSave(0, 0)).toBe(true);
  expect(shouldApplyHydratedSave(7, 7)).toBe(true);
});

test("a late storage read cannot overwrite a newer player action", () => {
  expect(shouldApplyHydratedSave(0, 1)).toBe(false);
  expect(shouldApplyHydratedSave(4, 6)).toBe(false);
});
