// Portable campaign primitives. A pack supplies IDs, coordinates and rules.
(function (root) {
  function available(step, done) {
    return (
      (step.requires || []).every(done) && !(step.excludes || []).some(done)
    );
  }

  function plan(steps, status) {
    const done = (id) => status[id] === "done";
    const open = steps.filter(
      (step) => !["done", "skipped", "excluded"].includes(status[step.id]),
    );
    const blocked = open.filter((step) => !available(step, done));
    return {
      next: open.find((step) => available(step, done)) || null,
      blocked,
      open,
    };
  }

  function budget(steps, status, costs, left, extra = 0) {
    const { open } = plan(steps, status);
    let known = 0,
      unknown = 0;
    for (const step of open) {
      const cost = costs?.[step.id] ?? step.segments;
      if (cost == null) unknown++;
      else known += cost;
    }
    return { known, unknown, margin: left - known - extra };
  }

  function nearby(origin, points, radius, limit) {
    return points
      .map((point) => ({
        point,
        distance: Math.hypot(point.x - origin.x, point.y - origin.y),
      }))
      .filter((entry) => entry.distance <= radius)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, limit)
      .map((entry) => entry.point);
  }

  function audit(rows, done) {
    const pending = rows.filter((row) => !done(row.id));
    return {
      pending,
      total: rows.length,
      completed: rows.length - pending.length,
    };
  }

  const api = { available, plan, budget, nearby, audit };
  if (typeof module === "object") module.exports = api;
  else root.Companion = api;
})(globalThis);
