// Run with `npm test` (Node 23.6 or later reads the TypeScript file directly).
import assert from "node:assert/strict";
import { test } from "node:test";
import { missionRequestLimit } from "./request-limit.ts";

test("asks for one batch when the phone holds no mission", () => {
  assert.equal(missionRequestLimit(0, 10, 50), 10);
});

test("asks for one batch more than the missions kept on the phone", () => {
  // Ten skipped missions on the phone: even if the API sends them back first, ten new ones still fit.
  assert.equal(missionRequestLimit(10, 10, 50), 20);
  assert.equal(missionRequestLimit(7, 10, 50), 17);
});

test("never asks for more than the API accepts", () => {
  assert.equal(missionRequestLimit(40, 10, 50), 50);
  assert.equal(missionRequestLimit(500, 10, 50), 50);
});

test("stays a valid request for odd inputs", () => {
  assert.equal(missionRequestLimit(-3, 10, 50), 10);
  assert.equal(missionRequestLimit(0, 0, 50), 1);
});
