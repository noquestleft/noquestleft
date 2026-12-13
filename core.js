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
  // Match the optional sync service without requiring a hosted map to restore.
  function validIds(ids, limit) {
    return (
      Array.isArray(ids) &&
      ids.length <= limit &&
      ids.every(
        (id) =>
          typeof id === "string" &&
          id.length > 0 &&
          id.length <= 300 &&
          !/[\0\uD800-\uDFFF]/u.test(id) &&
          [...id].length <= 150,
      ) &&
      new Set(ids).size === ids.length
    );
  }

  function validateSave(data, campaign, steps, guide) {
    const fields = ["campaign", "version", "cursor", "checked", "visits"];
    if (
      data?.campaign !== campaign ||
      data.version !== 1 ||
      Object.keys(data).some((field) => !fields.includes(field)) ||
      !Number.isInteger(data.cursor) ||
      data.cursor < 0 ||
      data.cursor > steps.length ||
      !validIds(data.checked, 500) ||
      (Object.hasOwn(data, "visits") && !validIds(data.visits, 12000))
    )
      throw Error("Invalid save");
    if (guide) {
      if (!review(steps, data.cursor, data.checked).valid)
        throw Error("Invalid checklist");
      return { ...data, visits: data.visits ?? [] };
    }
    const valid = steps
      .slice(0, data.cursor + 1)
      .flatMap((s) => (s.checks || []).map((_, i) => s.id + "/" + i));
    if (
      !data.checked.every((k) => valid.includes(k)) ||
      steps
        .slice(0, data.cursor)
        .some((s) =>
          s.checks?.some((_, i) => !data.checked.includes(s.id + "/" + i)),
        )
    )
      throw Error("Invalid checklist");
    return data;
  }

  // Some atlas revisions assigned more than one ID to the same pickup.
  // Resolve old visits for display without rewriting a stored save on load.
  function guideVisits(game, visits) {
    const aliases = game.visitAliases || {};
    return new Set(
      visits.map((id) => (Object.hasOwn(aliases, id) ? aliases[id] : id)),
    );
  }

  function routeEntries(game, step, route) {
    return route
      .filter((r) => !r.ultimate || game.id.endsWith("-ultimate"))
      .map(({ id, point, from, title, separate }) => ({
        id,
        point,
        visit: separate ? "stop-" + step.id + "-" + id : id,
        instruction: game.stopLabels?.[from ?? step.id]?.[id] ?? title,
      }));
  }

  // Optional trips share visits with the atlas but never change the main route.
  function guideDetours(game, step) {
    return routeEntries(game, step, step.detours ?? []);
  }

  function guideStops(game, step, atlas = [], candidates = []) {
    const excluded = new Set(step.detours?.map((row) => row.id));
    const route =
      step.route ??
      atlas
        .filter(([id]) => !excluded.has(id))
        .map(([id, title]) => ({ id, title }));
    const result = routeEntries(game, step, route);
    if (
      step.route ||
      game.id === "vale" ||
      step.precision === "area" ||
      step.id === "1-1" ||
      route.length >= 4
    )
      return result;
    const used = new Set(route.map(({ id }) => id));
    const distance = (r) =>
      Math.hypot(step.point[0] - r[3], step.point[1] - r[4]);
    const near = candidates
      .filter(
        (r) =>
          !excluded.has(r[0]) &&
          !used.has(r[0]) &&
          !game.visitAliases?.[r[0]] &&
          distance(r) <= 135,
      )
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, 3);
    return result.concat(
      near.map(([id]) => ({
        id,
        visit: id,
        instruction: game.stopLabels?.[step.id]?.[id],
        nearby: true,
      })),
    );
  }

  // A single atlas layer can contain several different kinds of pickups.
  function itemLabel(
    game,
    locale,
    [id, layer, title],
    instruction,
    includeCategory = true,
  ) {
    const [kind, canonical] = game.items?.[id] || [];
    const name = game.itemNames?.[id] ?? canonical ?? title;
    const type = locale.itemTypes?.[kind];
    if (instruction)
      return instruction.replace(" {type}", type ? " (" + type + ")" : "");
    if (type) return name + " (" + type + ")";
    return includeCategory ? locale.kinds[layer] + " · " + name : name;
  }

  // Always start from the original language. IDs and coordinates never come from translations.
  function localizedGuide(source, lang) {
    const copy = source.translations?.[lang];
    if (!copy)
      return {
        steps: source.steps,
        mysteries: source.mysteries,
        stopLabels: source.stops || {},
        itemNames: source.itemNames,
      };
    const steps = source.steps.map((s) => ({
      ...s,
      ...copy.steps[s.id],
      tasks: s.tasks.map((task) => ({ ...task, ...copy.tasks[task.id] })),
    }));
    const mysteries = source.mysteries?.map((route) => {
      const text = copy.mysteries[route.id];
      return {
        ...route,
        title: text.title,
        note: text.note,
        steps: route.steps.map(([id, , , ...extra], index) => [
          id,
          text.steps[index][0],
          text.steps[index][1],
          ...extra.slice(0, 1),
          ...(extra.length > 1 ? [text.steps[index][2]] : []),
        ]),
      };
    });
    return {
      steps,
      mysteries,
      stopLabels: copy.stops || {},
      itemNames: copy.itemNames,
    };
  }
  const api = {
    validateSave,
    guideVisits,
    guideStops,
    guideDetours,
    itemLabel,
    localizedGuide,
    review,
    available,
    plan,
    budget,
    nearby,
    audit,
  };
  if (typeof module === "object") module.exports = api;
  else root.Companion = api;
})(globalThis);
