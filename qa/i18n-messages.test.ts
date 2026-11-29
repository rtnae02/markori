import assert from "node:assert/strict";
import test from "node:test";
import { getMessages } from "../src/i18n/messages.ts";

function collectVisibleCopy(value: unknown, path = "messages.en"): string[] {
  if (typeof value === "string") {
    return [`${path}: ${value}`];
  }
  if (typeof value === "function") {
    const rendered = (value as (...args: unknown[]) => unknown)("Sample", 2);
    return collectVisibleCopy(rendered, `${path}()`);
  }
  if (!value || typeof value !== "object") {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) => (
    collectVisibleCopy(child, `${path}.${key}`)
  ));
}

test("English extension copy contains no untranslated Korean text", () => {
  const visibleCopy = collectVisibleCopy(getMessages("en"));
  assert.doesNotMatch(visibleCopy.join("\n"), /[가-힣]/u);
});
