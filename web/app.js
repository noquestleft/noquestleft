"use strict";
const el = (id) => document.getElementById(id);
const notify = (text) => (el("status").textContent = text);
async function start() {
  const [game, links, locales] = await Promise.all(
    ["demo.json", "games.json", "locales.json"].map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw Error(path);
      return response.json();
    }),
  );
  // Keep the original storage key so existing players can resume.
  let lang = globalThis.navigator?.language?.split("-")[0] || "en";
  if (lang === "pt") lang = "pt-BR";
  try {
    lang = localStorage.getItem("nql.language") || lang;
  } catch {}
  if (!Object.hasOwn(locales, lang)) lang = "en";
  let t = locales[lang];
  let steps;
  let message = "status";
  function report(key) {
    message = key;
    notify(t[key]);
  }
  function localize() {
    t = locales[lang];
    steps = game.steps.map((s) => ({ ...s, ...t.steps[s.id] }));
    document.documentElement.lang = lang;
    el("language").value = lang;
    for (const id of ["games", "language"])
      el(id).setAttribute("aria-label", t[id]);
    for (const id of [
      "headline",
      "lead",
      "campaign",
      "demo",
      "advance",
      "undo",
      "export",
      "import",
      "host",
    ])
      el(id).textContent = t[id];
    report(message);
  }
  localize();
  el("language").onchange = () => {
    lang = el("language").value;
    try {
      localStorage.setItem("nql.language", lang);
    } catch {}
    localize();
    draw();
  };
  const key = "questlyn:" + game.id;
  for (const [name, place, port] of links) {
    const a = document.createElement("a"),
      label = document.createElement("small");
    const url = new URL("/", location.href);
    url.port = port;
    a.href = url.href;
    label.textContent = place + " · local";
    a.append(label, name + " ↗");
    el("games").append(a);
    el("games").hidden = false;
  }
  function validate(data) {
    if (
      data?.campaign !== game.id ||
      data.version !== 1 ||
      !Number.isInteger(data.cursor) ||
      data.cursor < 0 ||
      data.cursor > steps.length ||
      !Array.isArray(data.checked)
    )
      throw Error();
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
      throw Error();
    return data;
  }
  let state = { campaign: game.id, version: 1, cursor: 0, checked: [] };
  let raw;
  try {
    raw = localStorage.getItem(key);
    if (raw) state = validate(JSON.parse(raw));
  } catch {
    report("error");
    raw = undefined;
  }
  function save(next) {
    validate(next);
    try {
      if (raw === undefined || localStorage.getItem(key) !== raw) throw Error();
      const json = JSON.stringify(next);
      localStorage.setItem(key, json);
      raw = json;
      report("saved");
    } catch {
      report("error");
    }
    state = next;
    draw();
  }
  function draw() {
    const n = state.cursor;
    const status = Object.fromEntries(
      steps.slice(0, n).map((s) => [s.id, "done"]),
    );
    const step = Companion.plan(steps, status).next;
    const end = step && steps[n + 1]?.chapter !== step.chapter;
    el("count").textContent = n + " / " + steps.length + " " + t.count;
    document.querySelector("progress").max = steps.length;
    document.querySelector("progress").value = n;
    el("chapter").textContent = step
      ? t.chapter +
        " " +
        step.chapter +
        " · " +
        (end ? t.last : t.step + " " + (n + 1))
      : t.end;
    el("title").textContent = step?.title || t.done;
    el("instruction").textContent = step?.instruction || t.finish;
    el("place").textContent = step?.place || t.campaign;
    const tasks = el("tasks");
    tasks.replaceChildren();
    const checks = (step?.checks || []).map((text, i) => ({
      id: step.id + "/" + i,
      text,
    }));
    const audit = Companion.audit(checks, (id) => state.checked.includes(id));
    if (checks.length) {
      const b = document.createElement("b");
      b.textContent = audit.pending.length
        ? t.pending + " · " + audit.pending.length
        : t.checked;
      tasks.append(b);
      for (const { id, text } of checks) {
        const label = document.createElement("label"),
          box = document.createElement("input");
        box.type = "checkbox";
        box.checked = state.checked.includes(id);
        box.onchange = () => {
          save({
            ...state,
            checked: box.checked
              ? [...state.checked, id]
              : state.checked.filter((k) => k !== id),
          });
          tasks
            .querySelectorAll("input")
            [checks.findIndex((c) => c.id === id)].focus();
        };
        label.append(box, text);
        tasks.append(label);
      }
    }
    el("advance").disabled = !step || !!audit.pending.length;
    el("advance").hidden = !step;
    el("undo").disabled = n === 0;
    const route = el("route");
    route.replaceChildren();
    function svg(tag, attrs) {
      const item = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [key, val] of Object.entries(attrs))
        item.setAttribute(key, val);
      route.append(item);
      return item;
    }
    const path = steps.slice(0, n + 1).map((s) => [8 * s.x, 6 * s.y]);
    svg("polyline", {
      points: path.join(" "),
      stroke: "#132f33",
      "stroke-width": 6,
      "stroke-dasharray": "10 8",
      fill: "none",
    });
    path.forEach(([x, y], i) => {
      svg("circle", {
        cx: x,
        cy: y,
        r: i === n ? 28 : 19,
        stroke: "#142927",
        "stroke-width": 5,
        fill: i === n ? "#ffd08b" : "#a2f0cc",
      });
      svg("text", {
        x,
        y: y + 8,
        "font-size": 24,
        "font-weight": 700,
        "text-anchor": "middle",
        fill: "#17281e",
      }).textContent = i === n ? i + 1 : "✓";
    });
  }
  el("advance").onclick = () => {
    if (!el("advance").disabled) save({ ...state, cursor: state.cursor + 1 });
  };
  el("undo").onclick = () => {
    const cursor = state.cursor - 1;
    if (cursor >= 0)
      save({
        ...state,
        cursor,
        checked: state.checked.filter(
          (k) => !k.startsWith(steps[cursor + 1]?.id + "/"),
        ),
      });
  };
  el("export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(state)], { type: "application/json" }),
    );
    a.download = game.id + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  el("import").onclick = () => el("file").click();
  el("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 50000) throw Error();
      const data = validate(JSON.parse(await file.text()));
      if (confirm(t.replace + " · " + data.cursor)) save(data);
    } catch {
      report("invalid");
    }
    e.target.value = "";
  };
  draw();
}
start().catch(() => notify("Could not load the campaign. Check the server."));
