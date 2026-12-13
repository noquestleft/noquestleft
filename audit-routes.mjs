import { readFileSync } from "node:fs";
import engine from "./core.js";
import assert from "node:assert/strict";

const file = process.argv[2];
if (!file) throw Error("Pass the path to a Leonida layers.json file.");
const guide = JSON.parse(
  readFileSync(new URL("./web/leonida.json", import.meta.url)),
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
  const scheduled = engine.guideStops(
    game,
    step,
    atlas.guide?.[step.id]?.stops,
    nearby,
  );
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
  // Search each confirmed stop as well as the mission origin. Proximity alone
  // says nothing about building access, floor or story timing.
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
    stops: scheduled.filter((r) => !r.nearby).map((r) => r.id),
    nearby: scheduled.filter((r) => r.nearby).map((r) => r.id),
    note: !!step.note,
    review: review.sort((a, b) => a.distance - b.distance),
  };
});
const summary = {
  edition,
  steps: steps.length,
  withRoutes: steps.filter((s) => s.stops.length).length,
  stops: steps.flatMap((s) => s.stops).length,
  distinctPins: across.size,
  withNotes: steps.filter((s) => s.note).length,
  remainingCandidates: new Set(
    steps
      .flatMap((s) => s.review.map((r) => r.id))
      .filter((id) => !across.has(id)),
  ).size,
};
console.log(JSON.stringify({ summary, steps }, null, 2));
