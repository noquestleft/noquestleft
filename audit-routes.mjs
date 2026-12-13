import { readFileSync } from "node:fs";
import engine from "./core.js";
import assert from "node:assert/strict";

const file = process.argv[2];
if (!file) throw Error("Pass the path to a Leonida layers.json file.");
const guide = JSON.parse(
  readFileSync(new URL("./web/leonida.json", import.meta.url)),
);
const { decisions } = JSON.parse(
  readFileSync(new URL("./route-decisions.json", import.meta.url)),
);
const atlas = JSON.parse(readFileSync(file));
const rows = new Map(atlas.rows.map((row) => [row[0], row]));
assert.equal(rows.size, atlas.rows.length, "Duplicate atlas IDs");
const aliases = guide.visitAliases;
for (const [id, target] of Object.entries(aliases)) {
  assert.ok(rows.has(id) && rows.has(target), id);
  assert.ok(!Object.hasOwn(aliases, target), target);
}
const kinds = new Set([...atlas.near, "streetart", "bottle", "carpart"]);
const candidates = atlas.rows.filter(
  ([id, kind]) => kinds.has(kind) && !Object.hasOwn(aliases, id),
);
const nearby = atlas.near.flatMap((kind) =>
  candidates.filter((r) => (guide.layerOverrides[r[0]] ?? r[1]) === kind),
);
const edition = process.argv.includes("--ultimate")
  ? "leonida-ultimate"
  : "leonida";
const game = { ...guide, ...engine.localizedGuide(guide, "en"), id: edition };
const across = new Set();
const steps = game.steps.map((step) => {
  const route = engine.guideStops(
    game,
    step,
    atlas.guide?.[step.id]?.stops,
    nearby,
  );
  const detours = engine.guideDetours(game, step);
  const scheduled = [...route, ...detours];
  const ids = scheduled.map((r) => r.id);
  assert.equal(ids.length, new Set(ids).size, step.id);
  for (const stop of scheduled) {
    const row = rows.get(stop.id);
    const label = step.id + " / " + stop.id;
    assert.ok(row, label + " missing from atlas");
    if (stop.point) {
      assert.deepEqual(row.slice(3, 5), stop.point, label + " moved");
      assert.ok(stop.instruction, label + " missing instructions");
      across.add(stop.id);
    }
  }
  // Search from the mission origin, confirmed stops and optional detours.
  // Proximity alone says nothing about access, floor or story timing.
  const anchors = [
    ...(step.precision === "place" ? [step.point] : []),
    ...scheduled.filter((r) => r.point).map((r) => r.point),
  ];
  const review = [];
  for (const [id, , , x, y] of candidates) {
    if (ids.includes(id)) continue;
    const distance = Math.min(
      ...anchors.map(([u, v]) => Math.hypot(u - x, v - y)),
    );
    if (distance <= 60) review.push({ id, distance: Math.round(distance) });
  }
  return {
    step: step.id,
    chapter: step.chapter,
    precision: step.precision,
    stops: route.filter((r) => !r.nearby).map((r) => r.id),
    detours: detours.map((r) => r.id),
    nearby: route.filter((r) => r.nearby).map((r) => r.id),
    note: !!step.note,
    review: review.sort((a, b) => a.distance - b.distance),
  };
});
for (const [id, decision] of Object.entries(decisions)) {
  const row = rows.get(id);
  assert.ok(row, id + " decision missing from atlas");
  assert.deepEqual(row.slice(3, 5), decision.point, id + " decision moved");
  if (decision.step === null || (decision.ultimate && edition === "leonida"))
    continue;
  const step = steps.find((s) => s.step === decision.step);
  assert.ok(
    step && (step.stops.includes(id) || step.detours.includes(id)),
    decision.step + " / " + id + " decision missing from route or detours",
  );
}
const remaining = new Set(
  steps
    .flatMap((s) => s.review.map((r) => r.id))
    .filter((id) => !across.has(id)),
);
const unreviewedIds = [...remaining].filter(
  (id) => !Object.hasOwn(decisions, id),
);
const summary = {
  edition,
  steps: steps.length,
  withRoutes: steps.filter((s) => s.stops.length).length,
  stops: steps.flatMap((s) => s.stops).length,
  withDetours: steps.filter((s) => s.detours.length).length,
  detours: steps.flatMap((s) => s.detours).length,
  distinctPins: across.size,
  withNotes: steps.filter((s) => s.note).length,
  remainingCandidates: remaining.size,
  unreviewed: unreviewedIds.length,
};
console.log(JSON.stringify({ summary, unreviewedIds, steps }, null, 2));
