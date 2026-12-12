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

  function review(steps, cursor, checked) {
    const seen = new Set(checked);
    const current = steps[cursor];
    const rows = steps.slice(0, cursor + 1).flatMap((s) => s.tasks || []);
    const active = rows.filter(
      (r) =>
        r.deadline === current?.id ||
        (!seen.has(r.id) && current) ||
        current?.tasks.includes(r),
    );
    return {
      active,
      pending: active.filter(
        (r) => r.deadline === current?.id && !seen.has(r.id),
      ),
      valid:
        seen.size === checked.length &&
        checked.every((id) => rows.some((r) => r.id === id)) &&
        rows.every(
          (r) =>
            (!seen.has(r.id) || (r.requires || []).every((k) => seen.has(k))) &&
            (seen.has(r.id) ||
              !steps.slice(0, cursor).some((s) => s.id === r.deadline)),
        ),
    };
  }
  const api = { review, available, plan, budget, nearby, audit };
  if (typeof module === "object") module.exports = api;
  else root.Companion = api;
})(globalThis);
