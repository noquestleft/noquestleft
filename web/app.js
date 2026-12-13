"use strict";
const el = (id) => document.getElementById(id);
const notify = (text) => (el("status").textContent = text);
async function start() {
  const params = new URLSearchParams(globalThis.location?.search);
  const choice = params.get("game");
  const home = !["leonida", "vale", "demo"].includes(choice);
  const guide = choice === "leonida" || choice === "vale";
  const ultimate = choice === "leonida" && params.get("edition") === "ultimate";
  const [game, links, locales] = await Promise.all(
    [guide ? choice + ".json" : "demo.json", "games.json", "locales.json"].map(
      async (path) => {
        const response = await fetch(
          ["locales.json", "leonida.json", "vale.json"].includes(path)
            ? path + "?v=review92a"
            : path,
        );
        if (!response.ok) throw Error(path);
        return response.json();
      },
    ),
  );
  const deck = guide ? guideDeck(choice) : null;
  const renderChart = guide ? navigation(game, choice, draw, deck) : null;
  if (guide) {
    if (ultimate) game.id += "-ultimate";
    for (const s of game.steps)
      s.tasks = s.tasks.filter((r) => !r.ultimate || ultimate);
    el("map").hidden = true;
    el("journey").hidden = false;
    el("edition").hidden = choice !== "leonida";
    el("edition").href = ultimate
      ? "?game=leonida"
      : "?game=leonida&edition=ultimate";
  }

  const source = { ...game };
  // Keep the original storage key so existing players can resume.
  let lang = globalThis.navigator?.language?.split("-")[0] || "en";
  if (lang === "pt") lang = "pt-BR";
  try {
    lang = localStorage.getItem("nql.language") || lang;
  } catch {}
  if (!Object.hasOwn(locales, lang)) lang = "en";
  let t = locales[lang];
  const cloud = globalThis.accountSync
    ? await accountSync(game.id, home, () => t)
    : null;
  let steps;
  let message = "status";
  let issue = "",
    damaged = false;
  function showIssue(code) {
    issue = code;
    el("saveIssue").hidden = !code;
    if (!code) return;
    el("saveProblem").textContent = t[code];
    el("saveCopy").textContent = damaged ? t.exportOriginal : t.export;
    el("reloadSave").textContent = t.reloadSave;
    el("reloadSave").hidden = code === "unreadableSave";
    el("restoreSave").textContent = t.import;
    el("resetSave").textContent = t.resetSave;
    el("restoreSave").hidden = el("resetSave").hidden =
      !damaged || code === "tabChanged";
  }
  function report(key) {
    message = key;
    notify(t[key]);
  }
  function localize() {
    t = locales[lang];
    if (guide) Object.assign(game, Companion.localizedGuide(source, lang));
    steps = game.steps.map((s) => ({ ...s, ...t.steps[s.id] }));
    document.documentElement.lang = lang;
    el("language").value = lang;
    for (const id of ["games", "language"])
      el(id).setAttribute("aria-label", t[id]);
    for (const id of [
      "campaign",
      "demo",
      "advance",
      "undo",
      "export",
      "import",
      "host",
    ])
      el(id).textContent = t[id];

    if (guide) {
      el("demo").textContent = t.guide;
      el("campaign").textContent =
        game.title +
        (choice === "leonida"
          ? ultimate
            ? " · Ultimate"
            : " · Standard"
          : "");
      el("notice").textContent = t.notice;
      el("edition").textContent = ultimate ? t.standard : t.edition;
    }
    el("back").hidden = home;
    el("back").textContent = "← " + t.back;
    el("shelf").hidden = !home;
    for (const id of ["heading", "player", "saves"]) el(id).hidden = home;
    if (home) {
      for (const id of [
        "eyebrow",
        "first",
        "accent",
        "tagline",
        "cityInfo",
        "castleInfo",
        "private",
        "tryDemo",
      ])
        el(id).textContent = t[id];
      const label = (id, total) => {
        try {
          const save = cloud?.account
            ? cloud.source(id)
            : JSON.parse(localStorage.getItem("questlyn:" + id));
          if (
            save?.campaign === id &&
            save.version === 1 &&
            Number.isInteger(save.cursor) &&
            save.cursor >= 0 &&
            save.cursor <= total
          ) {
            if (save.cursor === total)
              return t.complete + " · " + total + "/" + total;
            if (save.cursor || save.checked?.length || save.visits?.length)
              return t.resume + " · " + save.cursor + "/" + total;
          }
        } catch {}
        return t.begin;
      };
      const standard = label("leonida", 91),
        ultimateLabel = label("leonida-ultimate", 91);
      const preferUltimate = ultimateLabel !== t.begin && standard === t.begin;
      el("city").href = preferUltimate
        ? "?game=leonida&edition=ultimate"
        : "?game=leonida";
      el("special").href = preferUltimate
        ? "?game=leonida"
        : "?game=leonida&edition=ultimate";
      el("special").textContent =
        (preferUltimate
          ? "Standard"
          : ultimateLabel === t.begin
            ? "Ultimate"
            : "Ultimate · " + ultimateLabel) + " ↗";
      el("cityStart").textContent = preferUltimate
        ? "Ultimate · " + ultimateLabel
        : standard;
      el("castleStart").textContent = label("vale", 163);
      el("covers").setAttribute("aria-label", t.library);
    }
    cloud?.translate();
    showIssue(issue);
    report(message);
  }
  localize();
  if (home) {
    window.addEventListener("pageshow", localize);
    window.addEventListener("storage", (e) => {
      if (!e.key || e.key.startsWith("questlyn:")) localize();
    });
  }
  el("language").onchange = () => {
    lang = el("language").value;
    try {
      localStorage.setItem("nql.language", lang);
    } catch {}
    localize();
    if (!home) draw();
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
  if (home) {
    if (cloud) cloud.update = localize;
    return;
  }
  function validate(data) {
    return Companion.validateSave(data, game.id, steps, guide);
  }
  const initial = () => ({
    campaign: game.id,
    version: 1,
    cursor: 0,
    checked: [],
  });
  let state = initial();
  // Retain the original bytes even on parse errors. A confirmed restore may
  // replace them only if no other tab has written a newer save since loading.
  let raw;
  try {
    if (cloud?.account) {
      const data = cloud.source(game.id);
      if (data) state = validate(data);
      raw = null;
    } else {
      raw = localStorage.getItem(key);
      if (raw !== null) state = validate(JSON.parse(raw));
    }
  } catch {
    damaged = !cloud?.account && typeof raw === "string";
    showIssue(damaged ? "unreadableSave" : "error");
    report("error");
    if (!damaged) raw = undefined;
  }
  if (cloud?.account && raw !== undefined)
    cloud.attach({
      validate,
      report,
      getLocal: () => state,
      apply: (data) => {
        state = data;
        showIssue("");
        draw();
      },
    });
  if (!cloud?.account) {
    const checkStorage = () => {
      try {
        if (raw !== undefined && localStorage.getItem(key) !== raw)
          showIssue("tabChanged");
      } catch {
        showIssue("error");
      }
    };
    globalThis.addEventListener?.("storage", (event) => {
      if (event.key === key || event.key === null) checkStorage();
    });
    globalThis.addEventListener?.("pageshow", checkStorage);
  }
  function save(next, restore = false) {
    try {
      if (raw === undefined) throw Error();
      const valid = validate(next);
      if (cloud?.account) cloud.save(valid);
      else {
        if (localStorage.getItem(key) !== raw) {
          showIssue("tabChanged");
          return;
        }
        if (damaged && !restore) {
          showIssue("unreadableSave");
          return;
        }
        const json = JSON.stringify(valid);
        localStorage.setItem(key, json);
        raw = json;
        damaged = false;
        report("saved");
      }
      state = valid;
      showIssue("");
    } catch {
      showIssue("failedWrite");
      report("error");
    } finally {
      draw();
    }
  }
  function draw() {
    const n = state.cursor;
    const status = Object.fromEntries(
      steps.slice(0, n).map((s) => [s.id, "done"]),
    );
    const step = Companion.plan(steps, status).next;
    const end = step && steps[n + 1]?.chapter !== step.chapter;
    const chapter = steps.filter((s) => s.chapter === step?.chapter);
    const offset = chapter.indexOf(step);
    el("count").textContent = n + " / " + steps.length + " " + t.count;
    document.querySelector("progress").max = steps.length;
    document.querySelector("progress").value = n;
    el("chapter").textContent = step
      ? t.chapter +
        " " +
        step.chapter +
        " · " +
        (end ? t.last : t.step + " " + (offset + 1))
      : t.end;
    el("title").textContent = step?.title || (guide ? t.completeGuide : t.done);
    el("instruction").textContent =
      step?.instruction || (guide ? t.completeText : t.finish);
    el("place").textContent = step?.place || t.campaign;
    const tasks = el("tasks");
    tasks.replaceChildren();
    if (guide) {
      const { active, pending } = Companion.review(steps, n, state.checked);
      deck.prepare(t, steps, state, pending);
      renderChart(n, active, state.checked, t, state.visits || [], (visits) =>
        save({ ...state, visits }),
      );
      el("advance").disabled = !step || pending.length > 0;
      el("advance").hidden = !step;
      el("undo").disabled = n === 0;
      const upcoming =
        step &&
        (steps[n + 1]?.gate ||
          steps[n + 1]?.tasks.some((row) => row.timing === "before") ||
          active.some(
            (r) =>
              r.deadline === steps[n + 1]?.id &&
              r.timing === "before" &&
              !state.checked.includes(r.id),
          ));
      const warning = step?.gate
        ? t.gate
        : end
          ? t.last
          : upcoming
            ? t.upcoming
            : "";
      el("warning").hidden = !(step?.note || warning);
      el("warning").textContent = [step?.note, warning]
        .filter(Boolean)
        .join(" ");
      el("region").textContent = choice === "vale" ? "Vale Sangora" : "Leonida";
      el("area").textContent = step?.place || t.end;
      el("quest").textContent = [
        step?.quest,
        t[step?.phase],
        step?.optional ? t.optional : null,
      ]
        .filter(Boolean)
        .join(" · ");
      el("position").textContent = step
        ? t.chapter +
          " " +
          step.chapter +
          " · " +
          (offset + 1) +
          " / " +
          chapter.length
        : t.done;
      el("track").replaceChildren();
      chapter.forEach((s, i) => {
        const mark = document.createElement("span");
        mark.className = i < offset ? "past" : i === offset ? "here" : "";
        el("track").append(mark);
      });
      if (active.length) {
        const summary = document.createElement("b");
        summary.textContent = pending.length
          ? t.required + " · " + pending.length
          : active.every((r) => state.checked.includes(r.id))
            ? t.checked
            : t.suggested;
        tasks.append(summary);
      }
      const ordered = active
        .slice()
        .sort(
          (a, b) =>
            Number(b.deadline === step.id) - Number(a.deadline === step.id),
        );
      const visited = Companion.guideVisits(game, state.visits || []);
      for (const row of ordered) {
        const label = document.createElement("label"),
          box = document.createElement("input"),
          copy = document.createElement("span"),
          tag = document.createElement("small");
        box.type = "checkbox";
        box.checked = state.checked.includes(row.id);
        const needed = (row.requires || []).filter(
          (k) => !state.checked.includes(k),
        );
        box.disabled = needed.length > 0;
        tag.textContent =
          row.deadline === step.id ? t[row.timing] : t.suggested;
        if (row.deadline === step.id || pending.length) copy.append(tag);
        copy.append(row.title);
        if (row.detail) copy.append(" · " + row.detail);
        if (row.visits?.length) {
          const progress = document.createElement("small");
          progress.textContent =
            t.mobile.routeStops +
            " · " +
            row.visits.filter((id) => visited.has(id)).length +
            " / " +
            row.visits.length;
          copy.append(progress);
        }
        if (needed.length)
          copy.append(
            " · " +
              t.previous +
              " · " +
              needed
                .map((k) => active.find((r) => r.id === k)?.title)
                .join(", "),
          );
        box.onchange = () => {
          const checked = new Set(state.checked);
          if (box.checked) checked.add(row.id);
          else {
            checked.delete(row.id);
            for (const s of steps)
              for (const r of s.tasks)
                if (r.requires?.some((k) => !checked.has(k)))
                  checked.delete(r.id);
          }
          save({ ...state, checked: [...checked] });
        };
        label.append(box, copy);
        tasks.append(label);
      }
      deck.render();
      return;
    }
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
    if (!el("advance").disabled) {
      save({ ...state, cursor: state.cursor + 1 });
    }
  };
  el("undo").onclick = () => {
    const cursor = state.cursor - 1;
    if (cursor >= 0)
      save({
        ...state,
        cursor,
        checked: guide
          ? state.checked.filter((k) =>
              steps
                .slice(0, cursor + 1)
                .some((s) => s.tasks.some((r) => r.id === k)),
            )
          : state.checked.filter(
              (k) => !k.startsWith(steps[cursor + 1]?.id + "/"),
            ),
      });
  };
  el("reloadSave").onclick = () => location.reload();
  el("restoreSave").onclick = () => el("file").click();
  el("resetSave").onclick = () => {
    if (damaged && confirm(t.resetPrompt)) save(initial(), true);
  };
  el("saveCopy").onclick = el("export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([damaged ? raw : JSON.stringify(state)], {
        type: "application/json",
      }),
    );
    a.download = game.id + (damaged ? "-original.json" : ".json");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  el("import").onclick = () => el("file").click();
  el("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > (guide ? 2000000 : 50000)) throw Error();
      const data = validate(JSON.parse(await file.text()));
      if (confirm(t.replace + " · " + data.cursor)) save(data, true);
    } catch {
      if (damaged && issue !== "tabChanged") showIssue("invalid");
      report("invalid");
    }
    e.target.value = "";
  };
  draw();
}
start().catch(() => {
  el("loadError").hidden = false;
  el("loadError").textContent =
    "Could not load No Quest Left. Please reload the page.";
});
