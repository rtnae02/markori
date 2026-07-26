import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sidebar = readFileSync("src/components/sidebar.tsx", "utf8");

assert.match(
  sidebar,
  /group-hover\/tooltip:opacity-100/,
  "Rail tooltip should still appear while the rail button is hovered.",
);

assert.doesNotMatch(
  sidebar,
  /group-focus-within\/tooltip:opacity-100/,
  "Rail tooltip must not stay visible because a clicked rail button keeps focus.",
);

console.log("sidebar tooltip hover-only guard passed");
