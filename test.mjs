import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { serve } from "./server.mjs";
import { Writable } from "node:stream";
import vm from "node:vm";
const site = serve(),
  local = serve(true);
function get(url, server = site) {
  return new Promise((resolve, reject) => {
    let body = "";
    const response = new Writable({
      write(chunk, _, cb) {
        body += chunk;
        cb();
      },
    });
    response.setHeader = () => {};
    response.writeHead = (code) => {
      response.statusCode = code;
      return response;
    };
    response
      .on("error", reject)
      .on("finish", () => resolve({ code: response.statusCode || 200, body }));
    server.emit("request", { method: "GET", url }, response);
  });
}
test("Serve only public files and keep companion ports local", async () => {
  for (const path of [
    "/",
    "/style.css",
    "/map.svg",
    "/core.js",
    "/app.js",
    "/guide.js",
    "/demo.json",
    "/llms.txt",
    "/LICENSE",
  ])
    assert.ok((await get(path)).body.length);
  for (const path of [
    "/../LOCAL.md",
    "/LOCAL.md",
    "/server.mjs",
    "/constructor",
    "/data/state.json",
  ])
    assert.equal((await get(path)).code, 404);
  assert.deepEqual(JSON.parse((await get("/games.json")).body), []);
  assert.deepEqual(
    JSON.parse((await get("/games.json", local)).body).map((x) => x[2]),
    [8080, 4747],
  );
});
test("Keep chapter gates, undo, imports and reloads consistent across languages", async () => {
  class Element {
    children = [];
    append(...items) {
      this.children.push(...items);
    }
    replaceChildren() {
      this.children = [];
    }
    setAttribute() {}
    focus() {}
    querySelectorAll() {
      return this.children.slice(1).map((label) => label.children[0]);
    }
  }
  const ids = Object.fromEntries(
    [...(await get("/")).body.matchAll(/id="([^"]+)"/g)].map((m) => [
      m[1],
      new Element(),
    ]),
  );
  let raw = null;
  const context = vm.createContext({
    location: { search: "?game=demo" },
    URLSearchParams,
    document: {
      documentElement: {},
      createElement: () => new Element(),
      createElementNS: () => new Element(),
      getElementById: (id) => ids[id],
      querySelector: () => ids.progress,
    },
    confirm: () => true,
    localStorage: {
      getItem: (k) => (k === "nql.language" ? null : raw),
      setItem: (k, s) => {
        if (k !== "nql.language") raw = s;
      },
    },
    fetch: async (p) => ({
      ok: true,
      json: async () => JSON.parse((await get("/" + p)).body),
    }),
  });
  ids.progress = new Element();
  await vm.runInContext(
    (await get("/core.js")).body + ";\n" + (await get("/app.js")).body,
    context,
  );
  const next = () => ids.advance.onclick();
  const check = () => {
    const box = ids.tasks.querySelectorAll().find((x) => !x.checked);
    box.checked = true;
    box.onchange();
  };
  next();
  next();
  assert.match(ids.chapter.textContent, /Last step/);
  function changeLanguage(lang) {
    ids.language.value = lang;
    ids.language.onchange();
  }
  changeLanguage("pt-BR");
  assert.match(ids.chapter.textContent, /Última/);
  next();
  assert.equal(JSON.parse(raw).cursor, 2);
  check();
  const previous = raw;
  changeLanguage("es");
  assert.equal(raw, previous);
  assert.equal(ids.tasks.querySelectorAll()[0].checked, true);
  assert.equal(ids.advance.disabled, true);
  check();
  next();
  assert.equal(JSON.parse(raw).cursor, 3);
  const backup = raw;
  next();
  check();
  next();
  assert.equal(ids.advance.hidden, true);
  ids.undo.onclick();
  ids.undo.onclick();
  assert.equal(raw, backup);
  next();
  const restore = (s) =>
    ids.file.onchange({ target: { files: [{ text: async () => s }] } });
  await restore(JSON.stringify({ ...JSON.parse(backup), checked: [] }));
  assert.equal(JSON.parse(raw).cursor, 4);
  await restore(backup);
  assert.equal(raw, backup);
  await vm.runInContext("start()", context);
  assert.match(ids.chapter.textContent, /02/);

  // A second tab has changed this save since it was opened.
  raw = JSON.stringify({ ...JSON.parse(backup), cursor: 4 });
  next();
  assert.equal(ids.saveIssue.hidden, false);
  assert.equal(ids.progress.value, 3);
  assert.equal(JSON.parse(raw).cursor, 4);
  changeLanguage("es");
  assert.match(ids.saveProblem.textContent, /otra pestaña/);
  await restore(backup);
  assert.equal(JSON.parse(raw).cursor, 4);

  raw = "{broken";
  await vm.runInContext("start()", context);
  assert.equal(ids.saveIssue.hidden, false);
  assert.equal(ids.restoreSave.hidden, false);
  next();
  assert.equal(raw, "{broken");
  assert.equal(ids.progress.value, 0);
  context.confirm = () => false;
  await restore(backup);
  assert.equal(raw, "{broken");
  context.confirm = () => true;
  await restore(backup);
  assert.equal(raw, backup);
  assert.equal(ids.saveIssue.hidden, true);
  await vm.runInContext("start()", context);
  assert.equal(ids.progress.value, 3);
  context.localStorage.setItem = () => {
    throw Error("QuotaExceededError");
  };
  next();
  assert.equal(ids.progress.value, 3);
  assert.equal(ids.saveIssue.hidden, false);
  assert.equal(raw, backup);
});
test("Translations cover every step and preserve checklist positions", async () => {
  const { steps } = JSON.parse((await get("/demo.json")).body);
  const locales = JSON.parse((await get("/locales.json")).body);
  assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
  for (const lang of ["en", "es", "pt-BR"]) {
    const copy = locales[lang];
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(locales.en).sort());
    assert.deepEqual(
      Object.keys(copy.steps),
      steps.map((s) => s.id),
    );
    for (const { id } of steps) {
      const step = copy.steps[id];
      for (const k of ["title", "place", "instruction"])
        assert.ok(step[k]?.trim());
      assert.equal(step.checks?.length, locales.en.steps[id].checks?.length);
    }
  }
});

import engine from "./core.js";
for (const [pack, ultimate, count, total] of [
  ["vale", false, 163, null],
  ["leonida", false, 91, 121],
  ["leonida", true, 91, 126],
]) {
  test(
    "Finish all gates and reject invalid saves · " +
      pack +
      (ultimate ? " Ultimate" : ""),
    async () => {
      const { steps } = JSON.parse((await get("/" + pack + ".json")).body);
      assert.equal(steps.length, count);
      const checked = [],
        done = new Set();
      for (const step of steps)
        step.tasks = step.tasks.filter((r) => ultimate || !r.ultimate);
      for (const [i, step] of steps.entries()) {
        assert.ok(step.title && step.place && step.instruction, step.id);
        assert.ok(
          engine.available(step, (k) => done.has(k)),
          step.id,
        );
        assert.ok(!done.has(step.id));
        done.add(step.id);
        assert.equal(engine.review(steps, i, checked).valid, true, step.id);
        for (const r of step.tasks) {
          assert.ok(!checked.includes(r.id));
          assert.ok(
            r.title &&
              steps
                .slice(i)
                .some((s) => s.id === r.deadline && s.chapter === step.chapter),
            r.id,
          );
          assert.ok(
            (r.requires || []).every((k) => checked.includes(k)),
            r.id,
          );
          const gate = steps.findIndex((s) => s.id === r.deadline);
          assert.ok(
            engine
              .review(steps, gate, checked)
              .pending.some((t) => t.id === r.id),
          );
          assert.equal(engine.review(steps, gate + 1, checked).valid, false);
          checked.push(r.id);
        }
        assert.equal(engine.review(steps, i, checked).pending.length, 0);
      }
      if (total) assert.equal(checked.length, total);
      assert.equal(engine.review(steps, steps.length, checked).valid, true);
      assert.equal(engine.review(steps, 0, checked).valid, false);
      assert.equal(
        engine.review(steps, steps.length, [...checked, checked[0]]).valid,
        false,
      );
    },
  );
}

test("Only current and eligible task locations are charted", async () => {
  assert.equal((await get("/navigation.js")).code, 200);
  for (const id of ["vale", "leonida"]) {
    const g = JSON.parse((await get("/" + id + ".json")).body);
    const check = (pair) =>
      assert.ok(pair.length === 2 && pair.every(Number.isFinite));
    for (const [, x, y] of g.landmarks) check([x, y]);
    for (const [i, s] of g.steps.entries()) {
      check(s.point);
      if (id === "vale") assert.match(s.marker, /^[a-zA-Z0-9_-]+$/);
      const { active } = engine.review(g.steps, i, []);
      for (const r of s.tasks)
        if (r.point) {
          check(r.point);
          assert.ok(active.includes(r));
        }
      for (const next of g.steps.slice(i + 1))
        assert.ok(!next.tasks.some((r) => active.includes(r)));
    }
  }
});

test("Leonida keeps clues distinct from route completion and gates related mysteries", async () => {
  const { mysteries, clues, steps } = JSON.parse(
    (await get("/leonida.json")).body,
  );
  const linked = new Set(clues);
  assert.equal(linked.size, 41);
  assert.equal(mysteries.length, 6);
  assert.equal(mysteries.flatMap((r) => r.steps).length, 34);
  const completed = new Set(),
    keys = new Set();
  for (const r of mysteries) {
    if (r.requires) assert.ok(completed.has(r.requires));
    if (r.side) {
      assert.ok(steps.some((s) => s.tasks.some((t) => t.id === r.side)));
      completed.add(r.side);
    }
    for (const id of r.related || []) assert.ok(linked.has(id));
    for (const [i, [id, place, text]] of r.steps.entries()) {
      if (id?.startsWith("easter-egg-")) assert.ok(linked.has(id));
      assert.ok(text && place);
      const key = "mystery/" + r.id + "/" + i;
      assert.ok(!keys.has(key) && !linked.has(key));
      keys.add(key);
    }
  }
  assert.equal(completed.size, 3);
});

test("Library resumes Ultimate without replacing the Standard save", async () => {
  const elements = Object.fromEntries(
    [...(await get("/")).body.matchAll(/id="([^"]+)"/g)].map(([, id]) => [
      id,
      { setAttribute() {} },
    ]),
  );
  const storage = new Map([
    [
      "questlyn:leonida-ultimate",
      JSON.stringify({
        version: 1,
        campaign: "leonida-ultimate",
        cursor: 3,
        checked: [],
      }),
    ],
  ]);
  const events = {};
  const context = vm.createContext({
    URLSearchParams,
    location: { search: "" },
    window: { addEventListener: (k, f) => (events[k] = f) },
    document: { documentElement: {}, getElementById: (id) => elements[id] },
    localStorage: { getItem: (k) => storage.get(k) },
    fetch: async (path) => ({
      ok: true,
      json: async () => JSON.parse((await get("/" + path)).body),
    }),
  });
  await vm.runInContext((await get("/app.js")).body, context);
  assert.equal(elements.shelf.hidden, false);
  assert.equal(elements.player.hidden, true);
  assert.equal(elements.city.href, "?game=leonida&edition=ultimate");
  assert.match(elements.cityStart.textContent, /3\/91/);
  storage.set(
    "questlyn:leonida",
    JSON.stringify({ version: 1, campaign: "leonida", cursor: 1, checked: [] }),
  );
  events.pageshow();
  assert.equal(elements.city.href, "?game=leonida");
  assert.match(elements.cityStart.textContent, /1\/91/);
  assert.match(elements.special.textContent, /3\/91/);
  assert.equal(storage.size, 2);
});
test("The launch manifest and library art are on the public allowlist", async () => {
  const manifest = JSON.parse((await get("/site.webmanifest")).body);
  assert.equal(manifest.start_url, "./");
  for (const name of [
    ...manifest.icons.map((i) => i.src),
    "share.png",
    "icon-180.png",
    "coast.svg",
    "keep.svg",
    "logo.svg",
  ]) {
    assert.equal((await get("/" + name)).code, 200);
  }
});

test("Only the browser client is public on standalone installations", async () => {
  assert.equal((await get("/account.js")).code, 200);
  for (const path of ["/api/session", "/sync/service.py", "/sync/schema.sql"]) {
    assert.equal((await get(path)).code, 404);
  }
});

test("Translate all guide steps, tasks, stops and mysteries without changing progress keys", async () => {
  for (const name of ["vale", "leonida"]) {
    const g = JSON.parse((await get("/" + name + ".json")).body);
    const original = JSON.stringify(g);
    for (const lang of ["en", "es", "pt-BR"]) {
      const { steps, mysteries, stopLabels } = engine.localizedGuide(g, lang);
      for (const [i, s] of steps.entries()) {
        const base = g.steps[i];
        assert.equal(s.id, base.id);
        assert.deepEqual(s.point, base.point);
        if (lang === "pt-BR") assert.deepEqual(s, base);
        else {
          assert.ok(s.instruction && s.instruction !== base.instruction, s.id);
          if (name === "vale")
            assert.ok(
              s.title !== base.title && s.quest.split(" · ").length === 2,
            );
        }
        for (const [j, t] of s.tasks.entries()) {
          const row = base.tasks[j];
          assert.equal(t.id, row.id);
          assert.equal(t.deadline, row.deadline);
          assert.deepEqual(t.requires, row.requires);
          if (lang !== "pt-BR") {
            assert.ok(g.translations[lang].tasks[t.id].title);
            if (row.detail)
              assert.ok(t.detail && t.detail !== row.detail, t.id);
          }
        }
      }
      if (name === "leonida" && lang !== "pt-BR") {
        assert.equal(Object.keys(stopLabels["1-3"]).length, 10);
        assert.deepEqual(Object.keys(stopLabels), Object.keys(g.stops));
        for (const [key, labels] of Object.entries(stopLabels))
          assert.deepEqual(Object.keys(labels), Object.keys(g.stops[key]));
        for (const [i, m] of mysteries.entries()) {
          const route = g.mysteries[i];
          assert.notEqual(m.note, route.note);
          for (const [j, row] of m.steps.entries()) {
            assert.equal(row[0], route.steps[j][0]);
            assert.equal(row[3], route.steps[j][3]);
            assert.notEqual(row[2], route.steps[j][2]);
            if (route.steps[j][4]) {
              assert.notEqual(row[4], route.steps[j][4]);
              assert.deepEqual(
                row[4].match(/\d+/g),
                route.steps[j][4].match(/\d+/g),
              );
            }
          }
        }
      }
    }
    assert.equal(JSON.stringify(g), original);
  }
});

test("Guide layout and language controls ship together on standalone hosts", async () => {
  const html = (await get("/")).body;
  const keys = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(keys).size, keys.length);
  for (const id of [
    "guideSheet",
    "grip",
    "dock",
    "findPlace",
    "review",
    "advance",
    "tasks",
    "stops",
    "mysteryBox",
    "saves",
    "targets",
    "chart",
  ])
    assert.ok(keys.includes(id), id);
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(
    (m) => m[1].split("?")[0],
  );
  assert.ok(
    scripts.includes("guide.js") &&
      scripts.indexOf("guide.js") < scripts.indexOf("app.js"),
  );
  for (const file of scripts) assert.equal((await get("/" + file)).code, 200);
  const locales = JSON.parse((await get("/locales.json")).body);
  for (const locale of Object.values(locales)) {
    assert.deepEqual(
      Object.keys(locale.mobile).sort(),
      Object.keys(locales.en.mobile).sort(),
    );
    for (const tab of ["map", "missions", "collection", "secrets", "more"])
      assert.ok(locale.mobile[tab + "Tab"].length);
  }
});

test("Identify individual pickups in the same map layer across language changes", async () => {
  const game = JSON.parse((await get("/leonida.json")).body);
  const locales = JSON.parse((await get("/locales.json")).body);
  const source = { ...game };
  for (const [lang, book, magazine, comic, beard] of [
    ["en", "Book", "Magazine", "Comic", "Beard"],
    ["es", "Libro", "Revista", "Cómic", "Barba"],
    ["pt-BR", "Livro", "Revista", "HQ", "Barba"],
  ]) {
    Object.assign(game, engine.localizedGuide(source, lang));
    const t = locales[lang];
    for (const [id, [kind]] of Object.entries(game.items))
      assert.ok(t.itemTypes[kind], lang + " " + id);
    assert.deepEqual(
      Object.keys(game.itemNames).sort(),
      Object.keys(source.itemNames).sort(),
    );
    for (const [step, id, title] of [
      ["1-3", "magazine-045", "Orca"],
      ["1-3", "magazine-041", "Lethal by Design"],
      ["1-19", "magazine-058", "Passion B.C."],
      ["3-15", "magazine-109", "Lethal by Design"],
    ]) {
      const row = [id, "magazine", title];
      const expected = title + " (" + book + ")";
      assert.equal(engine.itemLabel(game, t, row), expected);
      const text = engine.itemLabel(game, t, row, game.stopLabels[step][id]);
      assert.ok(text.includes(expected) && !text.includes("{type}"), text);
    }
    const label = (id, name) =>
      engine.itemLabel(game, t, [id, "magazine", name]);
    assert.equal(
      label("magazine-014", "High Rollerz 3"),
      "High Rollerz #37 (" + magazine + ")",
    );
    assert.equal(
      label("comics-006", "Children of Wizard Wang"),
      "Children of Wizard Wang (" + comic + ")",
    );
    assert.equal(
      label("magazine-052", "Revista de estilo: barba"),
      beard + " (" + t.itemTypes.style + ")",
    );
    assert.equal(label("unknown", "Example"), t.kinds.magazine + " · Example");
    assert.equal(
      engine.itemLabel(
        game,
        t,
        ["safehouse-001", "safehouse", "Home"],
        "Visit the house.",
      ),
      "Visit the house.",
    );
  }
});

test("Gear Up lists all five readings before the shop and keeps older visits", async () => {
  const source = JSON.parse((await get("/leonida.json")).body);
  const locales = JSON.parse((await get("/locales.json")).body);
  const visits = ["magazine-045", "magazine-041"];
  const expected = [
    ["safehouse-001", [-2355, -5533]],
    ["magazine-045", [-2358, -5517]],
    ["magazine-041", [-2362, -5530]],
    ["magazine-040", [-2349, -5536]],
    ["magazine-027", [-2346, -5526]],
    ["magazine-026", [-2349, -5520]],
    ["ammu-nation-006", [-2131, -5539]],
  ];
  for (const [lang, bag] of [
    ["pt-BR", "saco de pancadas"],
    ["en", "punching bag"],
    ["es", "saco de boxeo"],
  ]) {
    const game = { ...source, ...engine.localizedGuide(source, lang) };
    const step = game.steps[2];
    const route = step.route;
    assert.deepEqual(
      route.map(({ id, point }) => [id, point]),
      expected,
    );
    assert.ok(step.instruction.includes(bag));
    const labels = route.map(({ id }) => {
      const text = game.stopLabels[step.id][id];
      assert.ok(text);
      return engine.itemLabel(game, locales[lang], [id], text);
    });
    const titles = [
      "Orca",
      "Lethal by Design",
      "Ashes of Glory",
      "Off the Hook",
      "Body Copy",
    ];
    const review = engine
      .review(game.steps, 19, [])
      .pending.find((r) => r.id === "reading");
    for (const [i, title] of titles.entries()) {
      const type = locales[lang].itemTypes[i < 3 ? "book" : "magazine"];
      assert.ok(
        labels[i + 1].includes(title + " (" + type + ")"),
        labels[i + 1],
      );
      assert.ok(review.detail.includes(title));
    }
    assert.ok(labels[4].includes(bag));
    assert.match(labels[4], /Go Where the Bird Flies/);
    assert.ok(
      engine.review(game.steps, 10, []).pending.some((r) => r.id === "repairs"),
    );
    const save = engine.validateSave(
      {
        campaign: game.id,
        version: 1,
        cursor: 2,
        checked: ["cash-trailer"],
        visits,
      },
      game.id,
      game.steps,
      true,
    );
    assert.deepEqual(
      route.filter(({ id }) => save.visits.includes(id)).map(({ id }) => id),
      visits,
    );
    assert.deepEqual(engine.review(game.steps, 2, save.checked).pending, []);
  }
});

test("Localize nearby visits separately from required objectives and preserve the in-game inscription", async () => {
  const source = JSON.parse((await get("/leonida.json")).body);
  const locales = JSON.parse((await get("/locales.json")).body);
  const game = { ...source };
  const id = "easter-egg-001";
  const row = [id, "easteregg", "Easter egg: «Hay que encontrarlo»"];
  const visits = [id];
  for (const [lang, title, hint] of [
    ["pt-BR", "Grafite na cabana", "parede externa da cabana"],
    ["en", "Cabin graffiti", "outside wall of the cabin"],
    ["es", "Grafiti en la cabaña", "pared exterior de la cabaña"],
    ["pt-BR", "Grafite na cabana", "parede externa da cabana"],
  ]) {
    Object.assign(game, engine.localizedGuide(source, lang));
    const t = locales[lang];
    const short = engine.itemLabel(game, t, row, undefined, false);
    assert.ok(short.startsWith(title));
    assert.equal(
      engine.itemLabel(game, t, row),
      t.kinds.easteregg + " · " + short,
    );
    const stop = engine.itemLabel(game, t, row, game.stopLabels["1-2"][id]);
    assert.ok(stop.includes(hint));
    assert.ok(stop.includes("HE MUST BE FOUND"));
    assert.doesNotMatch(stop + short, /Hay que encontrarlo/);
    const save = engine.validateSave(
      { campaign: game.id, version: 1, cursor: 1, checked: [], visits },
      game.id,
      game.steps,
      true,
    );
    assert.deepEqual(save.visits, [id]);
    assert.deepEqual(
      engine.review(game.steps, 1, save.checked).pending.map((task) => task.id),
      ["cash-trailer"],
    );
    assert.equal(
      engine.review(game.steps, 1, ["cash-trailer"]).pending.length,
      0,
    );
  }
  assert.equal(row[2], "Easter egg: «Hay que encontrarlo»");
});

test("Match save validation across local restores and optional sync", async () => {
  const game = JSON.parse((await get("/leonida.json")).body);
  const base = { campaign: game.id, version: 1, cursor: 0, checked: [] };
  const validate = (save) =>
    engine.validateSave(save, game.id, game.steps, true);
  assert.deepEqual(validate(base), { ...base, visits: [] });
  const visits = ["future/marker", "mystery/new/0", "🌎".repeat(150)];
  assert.deepEqual(validate({ ...base, visits }).visits, visits);
  for (const invalid of [
    null,
    "x",
    ["a", "a"],
    [""],
    [null],
    ["a\0b"],
    ["\udfff"],
    ["z".repeat(151)],
    Array.from({ length: 12001 }, (_, i) => String(i)),
  ])
    assert.throws(() => validate({ ...base, visits: invalid }));
  assert.throws(() => validate({ ...base, extra: "unexpected" }));
  assert.throws(() => validate({ ...base, campaign: "leonida-ultimate" }));
  const demo = JSON.parse((await get("/demo.json")).body);
  const copy = JSON.parse((await get("/locales.json")).body).en.steps;
  const steps = demo.steps.map((s) => ({ ...s, ...copy[s.id] }));
  const restore = (save) => engine.validateSave(save, demo.id, steps, false);
  const valid = { ...base, campaign: demo.id, cursor: 2, checked: ["barco/0"] };
  assert.deepEqual(restore(valid), valid);
  assert.throws(() => restore({ ...valid, checked: ["barco/0", "barco/0"] }));
  assert.throws(() => restore({ ...valid, cursor: 3 }));
  assert.throws(() => restore({ ...valid, extra: true }));
});

test("Keep puzzle inscriptions literal and mission spoilers hidden across languages", async () => {
  const g = JSON.parse((await get("/leonida.json")).body);
  for (const lang of ["pt-BR", "en", "es"]) {
    const { mysteries, steps } = engine.localizedGuide(g, lang);
    const clues = mysteries
      .find((m) => m.id === "signal")
      .steps.filter(([, title]) => title.startsWith("LPL "));
    assert.equal(clues.length, 12);
    for (const [, title, detail] of clues)
      assert.equal(
        detail.match(/[“"]([^”"]+)[”"]/)?.[1],
        title.split(" · ").at(-1),
      );
    for (const id of ["1-18", "4-25", "5-7"]) {
      const suffix = {
        "pt-BR": "nome oculto",
        en: "title hidden",
        es: "título oculto",
      }[lang];
      assert.ok(steps.find((step) => step.id === id).title.endsWith(suffix));
    }
  }
});

test("Every authored route works with no layers, including return visits and edition restrictions", async () => {
  const source = JSON.parse((await get("/leonida.json")).body);
  const locales = JSON.parse((await get("/locales.json")).body);
  for (const lang of ["pt-BR", "en", "es"]) {
    const game = { ...source, ...engine.localizedGuide(source, lang) };
    const earlier = new Map();
    for (const step of game.steps) {
      const rows = engine.guideStops(game, step);
      assert.equal(
        new Set(rows.map((r) => r.visit)).size,
        rows.length,
        step.id,
      );
      if (step.note && lang !== "pt-BR")
        assert.notEqual(
          step.note,
          source.steps.find((s) => s.id === step.id).note,
        );
      for (const { id, point, instruction } of rows) {
        assert.ok(
          instruction && point.length === 2 && point.every(Number.isFinite),
          id,
        );
        const text = engine.itemLabel(game, locales[lang], [id], instruction);
        assert.doesNotMatch(text, /\{type\}|undefined/);
        if (game.items[id])
          assert.ok(
            text.includes(
              "(" + locales[lang].itemTypes[game.items[id][0]] + ")",
            ),
            text,
          );
      }
      for (const row of step.route || [])
        if (row.from) {
          const origin = earlier.get(row.from);
          assert.ok(origin, step.id);
          assert.deepEqual(
            row.point,
            origin.route.find((r) => r.id === row.id).point,
          );
        }
      for (const task of step.tasks)
        for (const id of task.visits || [])
          assert.ok(
            rows.some((r) => r.visit === id),
            task.id,
          );
      earlier.set(step.id, step);
    }
    const garage = earlier.get("5-5");
    assert.equal(engine.guideStops(game, garage).length, 0);
    assert.deepEqual(
      engine
        .guideStops({ ...game, id: game.id + "-ultimate" }, garage)
        .map((r) => r.id),
      ["standout-vehicle-268"],
    );
    assert.match(
      earlier.get("3-4").tasks.find((t) => t.id === "statue").detail,
      /Bobby Ambrose/,
    );
    assert.match(earlier.get("3-14").note, /1010xGROTTI/);
    assert.equal(
      engine
        .guideStops(game, earlier.get("3-14"))
        .filter((r) => r.id.startsWith("mural-")).length,
      5,
    );
  }
});

test("A second visit to the same house can track a different activity without losing earlier pickups", async () => {
  const game = JSON.parse((await get("/leonida.json")).body);
  const route = (id) =>
    engine.guideStops(
      game,
      game.steps.find((s) => s.id === id),
    );
  const original = [
    "safehouse-001",
    "magazine-045",
    "magazine-027",
    "card-vice-city-narcos-001",
    "card-vice-city-narcos-029",
    "collectible-card-092",
    "card-right-wing-035",
    "constructor",
    "mystery/signal/1",
  ];
  const saved = structuredClone(original);
  const seen = engine.guideVisits(game, original);
  assert.deepEqual(original, saved);
  assert.ok(seen.has("constructor") && seen.has("mystery/signal/1"));
  const marked = (id) =>
    route(id)
      .filter((s) => seen.has(s.visit))
      .map((s) => s.id);
  assert.deepEqual(marked("1-14"), []);
  assert.deepEqual(marked("1-20"), ["magazine-045", "magazine-027"]);
  assert.deepEqual(marked("2-11"), [
    "card-vice-city-narcos-029",
    "card-los-santos-corkers-033",
  ]);
  assert.deepEqual(marked("3-26"), ["card-right-wing-014"]);
  assert.equal(route("1-20").length, 5);
  assert.equal(route("2-11").length, 5);
  assert.equal(route("1-21").length, 0);
  assert.ok(route("1-19").some((r) => r.id === "magazine-058"));
  assert.ok(route("5-4").some((r) => r.id === "luxury-watch-022"));
  assert.ok(route("1-10").every((r) => r.id !== "hidden-package-124"));
});

test("An older atlas cannot override a route or reintroduce stops during a locked sequence", async () => {
  const game = JSON.parse((await get("/leonida.json")).body);
  const atlas = [["safehouse-001", "old house stop"]];
  const candidates = [
    ["hidden-package-124", "package", "", -2349, -5532],
    ["magazine-040", "magazine", "", -2349, -5536],
  ];
  const stops = (id) =>
    engine.guideStops(
      game,
      game.steps.find((s) => s.id === id),
      atlas,
      candidates,
    );
  assert.deepEqual(stops("1-21"), []);
  assert.equal(stops("1-3").length, 7);
  assert.ok(stops("1-10").every((r) => r.id !== "hidden-package-124"));
  const [hosted, nearest] = engine.guideStops(
    game,
    { id: "sample", point: [-2349, -5536] },
    atlas,
    candidates,
  );
  assert.equal(hosted.instruction, "old house stop");
  assert.ok(nearest.nearby && nearest.id === "magazine-040");
  assert.deepEqual(
    engine.guideStops({ id: "vale" }, { id: "sample" }, [], candidates),
    [],
  );
});

test("Every reviewed atlas entry has a decision, a source and the correct localized destination", async () => {
  const { decisions } = JSON.parse(
    readFileSync(new URL("./route-decisions.json", import.meta.url)),
  );
  const source = JSON.parse((await get("/leonida.json")).body);
  const locales = JSON.parse((await get("/locales.json")).body);
  const rows = Object.entries(decisions);
  const original = rows.filter(([, r]) => r.n <= 92);
  assert.deepEqual(
    original.map(([, r]) => r.n).sort((a, b) => a - b),
    Array.from({ length: 92 }, (_, i) => i + 1),
  );
  assert.equal(new Set(rows.map(([, r]) => r.n)).size, rows.length);
  assert.equal(original.filter(([, r]) => r.kind === "stop").length, 10);
  assert.equal(
    original.filter(([, r]) => r.step && r.kind !== "stop").length,
    42,
  );
  for (const [id, r] of rows) {
    assert.ok(
      r.reason &&
        r.sources.length &&
        r.sources.every((url) => new URL(url).protocol === "https:"),
      id,
    );
    assert.ok(
      [
        "stop",
        "optional",
        "later",
        "secret",
        "map",
        "random",
        "unconfirmed",
        "duplicate",
      ].includes(r.kind),
      id,
    );
    if (["random", "unconfirmed", "duplicate", "map"].includes(r.kind))
      assert.equal(r.step, null, id);
  }
  for (const lang of ["pt-BR", "en", "es"])
    for (const edition of ["leonida", "leonida-ultimate"]) {
      const t = locales[lang];
      const game = {
        ...source,
        ...engine.localizedGuide(source, lang),
        id: edition,
      };
      const routed = new Set();
      assert.ok(t.mobile.detours);
      for (const step of game.steps) {
        const main = engine.guideStops(game, step);
        const extras = engine.guideDetours(game, step);
        const all = [...main, ...extras];
        assert.equal(new Set(all.map((r) => r.id)).size, all.length, step.id);
        for (const row of all) {
          const r = decisions[row.id];
          if (!r) continue;
          assert.equal(r.step, step.id, row.id);
          assert.equal(main.includes(row), r.kind === "stop", row.id);
          assert.deepEqual(row.point, r.point, row.id);
          assert.ok(row.instruction, row.id);
          const label = engine.itemLabel(game, t, [row.id], row.instruction);
          assert.doesNotMatch(label, /\{type\}|undefined/);
          if (game.items[row.id])
            assert.ok(
              label.includes("(" + t.itemTypes[game.items[row.id][0]] + ")"),
              row.id,
            );
          routed.add(row.id);
        }
      }
      for (const [id, r] of rows) {
        assert.ok(game.itemNames[id], lang + " / " + id);
        assert.equal(
          routed.has(id),
          Boolean(r.step) && (!r.ultimate || edition === "leonida-ultimate"),
          id,
        );
      }
    }
});

test("Detours keep their own progress, respect editions and stay out of restricted missions", async () => {
  const g = JSON.parse((await get("/leonida.json")).body);
  const extras = (id, game = g) =>
    engine
      .guideDetours(
        game,
        game.steps.find((s) => s.id === id),
      )
      .map((r) => r.visit);
  const gear = extras("1-3");
  assert.deepEqual(gear, [
    "basketball-092",
    "easter-egg-030",
    "easter-egg-132",
  ]);
  const save = {
    campaign: g.id,
    version: 1,
    cursor: 2,
    checked: ["cash-trailer"],
    visits: ["magazine-045", "magazine-041", gear[0]],
  };
  const restored = engine.validateSave(
    structuredClone(save),
    g.id,
    g.steps,
    true,
  );
  assert.deepEqual(restored, save);
  const visited = engine.guideVisits(g, restored.visits);
  assert.equal(
    engine.guideStops(g, g.steps[2]).filter((r) => visited.has(r.visit)).length,
    2,
  );
  assert.equal(gear.filter((id) => visited.has(id)).length, 1);
  assert.deepEqual(engine.review(g.steps, 2, restored.checked).pending, []);
  assert.ok(
    engine
      .review(g.steps, 10, restored.checked)
      .pending.some((t) => t.id === "repairs"),
  );
  assert.ok(extras("3-10").includes("hidden-package-124"));
  assert.ok(extras("4-24").includes("waink-landmark-024"));
  for (const id of ["1-21", "4-25", "5-7"]) assert.deepEqual(extras(id), []);
  const ultimate = { ...g, id: "leonida-ultimate" };
  for (const id of ["wyman-car-003", "wyman-car-005"]) {
    assert.ok(!extras("2-9").includes(id));
    assert.ok(extras("2-9", ultimate).includes(id));
  }
  const step = {
    id: "sample",
    point: [1, 1],
    detours: [{ id: "optional", point: [1, 2], ultimate: true }],
  };
  for (const game of [g, ultimate]) {
    assert.deepEqual(
      engine.guideStops(
        game,
        step,
        [["optional", "old"]],
        [["optional", "card", "old", 1, 2]],
      ),
      [],
    );
  }
});
