"use strict";

// This view only coordinates the map and existing campaign controls. The engine owns progress.
function guideDeck(game) {
  const player = el("player"),
    header = document.querySelector("header");
  const panel = player.querySelector(".panel"),
    viewport = player.querySelector(".viewport");
  const node = (tag, text) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    return n;
  };
  const move = (id, ...keys) => el(id).append(...keys.map(el));
  const icons = {
    map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17M15 5v17",
    missions: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 13l3 3 5-5",
    collection: "M3 7l9-5 9 5-9 5z M3 7v10l9 5 9-5V7M12 12v10M7.5 4.5l9 5",
    secrets: "M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z",
    more: "M4 6h16M4 12h16M4 18h16",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
    layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
    target:
      "M12 2v4m0 12v4M2 12h4m12 0h4M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    expand: "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
    close: "M5 5l14 14M19 5L5 19",
  };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
      path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", icons[name]);
    svg.append(path);
    return svg;
  }
  player.append(el("guideTemplate").content.cloneNode(true));
  document.body.classList.add("guiding");
  header.insertBefore(el("heading"), el("accountButton"));
  const short = node("span");
  short.id = "tally";
  el("heading").append(short);
  const body = el("sheetBody");
  const tabs = ["map", "missions", "collection", "secrets", "more"];
  const buttons = tabs.map((name) => {
    const b = node("button");
    b.id = name + "Tab";
    b.append(icon(name), node("span"));
    b.onclick = () => open(name);
    el("dock").append(b);
    return b;
  });
  viewport.append(el("mapBar"), el("recenter"), el("credit"));
  el("find").prepend(icon("search"));
  el("filters").append(icon("layers"));
  el("recenter").append(icon("target"));
  move("actions", "advance", "undo");
  move(
    "objective",
    "title",
    "quest",
    "warning",
    "instruction",
    "stops",
    "tasks",
  );
  el("stage").replaceWith(el("chapter"));
  panel.remove();
  move("focusBox", "pinList");
  move("log", "position", "track", "targets");
  el("log").append(el("timeline"));
  move("layerTools", "layer", "layerCount");
  const filter = node("label"),
    unvisited = node("input"),
    hint = node("p");
  unvisited.type = "checkbox";
  filter.append(unvisited, node("span"));
  el("layerTools").append(filter, hint);
  move("discoverTools", "modes", "mysteryBox");
  const secretList = node("div");
  el("discover").append(secretList);
  move(
    "extras",
    "region",
    "area",
    "notice",
    "edition",
    "coordinates",
    "mapState",
    "mapHint",
    "loadMap",
    "mapFile",
    "official",
    "sourceMap",
    "boundaryCredit",
    "saves",
    "games",
  );
  el("extras").append(document.querySelector("aside"));
  el("mapBar").after(el("homePin"), el("wide"));
  const next = node("button");
  next.id = "nextVisit";
  el("warning").after(next);
  const routeDetails = node("details"),
    routeSummary = node("summary");
  routeDetails.id = "routeDetails";
  el("stops").before(routeDetails);
  routeDetails.append(routeSummary, el("stops"));
  const detourDetails = node("details"),
    detourSummary = node("summary"),
    detours = node("div");
  detourDetails.id = "detourDetails";
  detours.id = "detours";
  detourDetails.append(detourSummary, detours);
  routeDetails.after(detourDetails);
  const compactLanguage = matchMedia("(max-width:900px)");
  const languages = Array.from(el("language").options, (o) => o.text);
  function languageLabels() {
    Array.from(el("language").options).forEach((o, i) => {
      o.label = compactLanguage.matches
        ? o.value.split("-")[0].toUpperCase()
        : languages[i];
      o.setAttribute("aria-label", languages[i]);
    });
  }
  languageLabels();
  compactLanguage.onchange = languageLabels;
  el("brand").setAttribute("aria-label", "No Quest Left");
  el("title").setAttribute("aria-live", "polite");

  const back = node("button");
  back.id = "backToGuide";
  el("discover").append(back);
  back.onclick = () => open("map");
  let map,
    t,
    m,
    steps,
    state,
    pending,
    previous,
    mode = "map",
    focus,
    level = 1,
    limit = 30;

  const label = (id, str) => {
    el(id).setAttribute("aria-label", str);
    el(id).title = str;
  };
  function size(value) {
    level = value;
    player.dataset.level = String(level);
    el("grip").setAttribute("aria-expanded", String(level === 2));
    label("grip", level === 2 ? m.collapse : m.expand);
    label("expand", level === 0 ? t.closeMap : t.expandMap);
    el("expand").replaceChildren(icon(level === 0 ? "close" : "expand"));
    el("expand").setAttribute("aria-pressed", String(level === 0));
    if (level === 0) body.scrollTop = 0;
    collapsedTitle.hidden = level !== 0;
    collapsedTitle.textContent =
      mode === "map" ? el("title").textContent : m[mode + "Tab"];
    el("grip").setAttribute(
      "aria-label",
      (level === 2 ? m.collapse : m.expand) +
        " · " +
        collapsedTitle.textContent,
    );
  }
  let start,
    dragged = false;
  const grip = el("grip");
  const collapsedTitle = node("b");
  grip.append(collapsedTitle);
  grip.onpointerdown = (e) => {
    start = e.clientY;
    dragged = false;
    grip.setPointerCapture(e.pointerId);
  };
  grip.onpointerup = (e) => {
    const dy = e.clientY - start;
    dragged = Math.abs(dy) > 18;
    if (dragged) size(Math.min(2, Math.max(0, level - Math.sign(dy))));
  };
  grip.onclick = (e) => {
    if (!e.detail || !dragged) size(level === 2 ? 1 : level + 1);
  };
  el("expand").onclick = () => size(level === 0 ? 1 : 0);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (level !== 1) size(1);
    else if (mode !== "map" || focus !== undefined) open("map");
  });
  function open(name, depth) {
    if (!t) return;
    const changed = mode !== name;
    if (changed || focus !== undefined) {
      focus = undefined;
      map.clear();
    }
    if (
      (name === "map" || name === "missions") &&
      map.ready &&
      map.layer !== "near" &&
      map.points.length
    )
      map.selectMode("near");
    mode = name;
    routeDetails.open = detourDetails.open = name === "missions";
    size(depth ?? (name === "map" ? 1 : 2));
    render();
    body.scrollTop = 0;
  }
  el("find").onclick = () => {
    open("collection");
    el("findPlace").focus({ preventScroll: true });
  };
  el("filters").onclick = () => {
    open("collection");
    el("findPlace").blur();
    el("findPlace").value = "";
    results();
    el("layer").focus({ preventScroll: true });
  };
  el("credit").onclick = () => open("more");
  el("dismiss").onclick = () => {
    if (map.layer === "clue" || map.layer === "easteregg") {
      open("secrets", 1);
      return;
    }
    focus = undefined;
    map.clear();
    render();
    body.scrollTop = 0;
  };
  el("recenter").onclick = () => {
    if (mode !== "secrets" || map.layer !== "mystery") open("map");
    el("homePin").click();
  };
  el("homePin").addEventListener("click", () => {
    if (focus !== undefined) el("dismiss").click();
  });
  function pin(i) {
    mode = "map";
    focus = i === 0 ? undefined : i;
    if (i !== null) map.clear();
    size(1);
    render();
    body.scrollTop = 0;
  }
  function choose(kind) {
    size(1);
    map.selectMode(kind);
    if (!["near", "none", "mystery", "easteregg", "clue"].includes(kind))
      map.fit();
    size(1);
    render();
    body.scrollTop = 0;
  }
  function resultButton(name, detail, fn) {
    const button = node("button");
    button.className = "result";
    button.append(node("span", name), node("span", detail));
    button.onclick = fn;
    return button;
  }
  const normalize = (v) =>
    v
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  function results() {
    const out = el("results"),
      q = normalize(el("findPlace").value.trim());
    out.replaceChildren();
    if (!map.ready) {
      out.textContent = m.noLayers;
      return;
    }
    const categories = [],
      rows = [];
    for (const [kind, group] of map.groups) {
      const title = t.kinds[kind] || kind,
        seen = group.filter((r) => map.visited.has(r[0])).length;
      if (!q) {
        if (unvisited.checked && seen === group.length) continue;
        const b = resultButton(title, seen + " / " + group.length, () =>
          choose(kind),
        );
        b.setAttribute("aria-pressed", String(map.layer === kind));
        categories.push(b);
      } else {
        for (const r of group)
          if (
            (!unvisited.checked || !map.visited.has(r[0])) &&
            normalize(map.searchLabel(r, true)).includes(q)
          )
            rows.push(r);
      }
    }
    out.append(...categories);
    for (const r of rows.slice(0, limit))
      out.append(
        resultButton(
          map.searchLabel(r),
          (map.visited.has(r[0]) ? "✓ " : "") + t.kinds[r[1]],
          () => map.show(r),
        ),
      );
    if (rows.length > limit)
      out.append(
        resultButton(m.moreResults, "+", () => {
          limit += 30;
          results();
        }),
      );
    if (!out.childElementCount) out.textContent = m.empty;
  }
  el("findPlace").oninput = () => {
    limit = 30;
    results();
  };
  unvisited.onchange = () => {
    map.hideVisited(unvisited.checked);
    results();
  };
  el("layer").addEventListener("change", () => size(1), true);
  el("layer").addEventListener("change", () => {
    if (map.layer === "mystery") {
      open("secrets", 1);
      return;
    }
    results();
  });
  // Reveal the map before a secret layer's click handler measures it to fit the pins.
  el("modes").addEventListener("click", () => size(1), true);
  el("modes").addEventListener("click", () => {
    body.scrollTop = 0;
    render();
  });
  el("review").onclick = () => {
    if (focus !== undefined || mode !== "map") open("map", 2);
    else size(2);
    const target =
      el("tasks").querySelector("label:has(input:not(:checked))") ||
      el("tasks");
    body.scrollTop =
      target.getBoundingClientRect().top -
      body.getBoundingClientRect().top +
      body.scrollTop -
      34;
  };
  function render() {
    const current = steps[state.cursor],
      done = !current;
    if (done) {
      mode = "map";
      focus = undefined;
      level = 1;
    }
    if (
      (focus === null && !map.selected.length) ||
      (focus != null && !map.points[focus])
    )
      focus = undefined;
    const focused = focus !== undefined,
      reading = mode === "map" && !focused;
    player.dataset.page = mode;
    player.classList.toggle("finished", done);
    buttons.forEach((b, i) => {
      b.lastChild.textContent = m[tabs[i] + "Tab"];
      b.setAttribute("aria-pressed", String(tabs[i] === mode));
      b.disabled = done && i !== 0 && i !== 4;
    });
    el("dock").hidden = done;
    for (const [id, show] of Object.entries({
      focusBox: focused,
      brief: reading || mode === "missions",
      log: mode === "missions",
      atlasTools: mode === "collection",
      discover: mode === "secrets",
      extras: mode === "more" || done,
      actions: reading || mode === "missions",
    }))
      el(id).hidden = !show;

    el("remaining").textContent = current?.place || "";
    short.textContent = state.cursor + " / " + steps.length;
    el("find").lastChild.textContent = m.search;
    el("credit").textContent = map.ready
      ? game === "vale"
        ? "Dawnwalker Wiki ↗"
        : "Gator Map · Rockstar Games / GTADB ↗"
      : t.schematic;
    label("filters", t.layers);
    label("recenter", t.homePin);
    label("dismiss", m.returnMap);
    el("review").hidden = !pending.length;
    el("review").textContent = m.review + " · " + pending.length;
    el("advance").hidden = done;
    const route = map.points.filter((p) => p.visit && !p.detour);
    const extras = map.points.filter((p) => p.detour);
    detourDetails.hidden = !extras.length;
    detourSummary.textContent =
      m.detours +
      " · " +
      extras.filter((p) => map.visited.has(p.visit)).length +
      " / " +
      extras.length;
    const upcoming = route.find((p) => !map.visited.has(p.visit));
    next.hidden = !upcoming || !reading;
    routeDetails.hidden = !route.length;
    routeSummary.textContent =
      (route.every((p) => p.nearby) ? t.near : m.routeStops) +
      " · " +
      route.filter((p) => map.visited.has(p.visit)).length +
      " / " +
      route.length;
    if (mode === "missions") routeDetails.open = detourDetails.open = true;
    el("grip").hidden = done;
    el("findPlace").disabled = !map.ready;
    if (upcoming) {
      const i = map.points.indexOf(upcoming);
      next.replaceChildren(
        node(
          "small",
          (upcoming.nearby ? t.near : m.nextStop) +
            " · " +
            i +
            "/" +
            route.length,
        ),
        node("span", upcoming.title),
      );
      next.onclick = () => {
        map.locate(i);
        pin(i);
      };
    }
    if (focused) {
      el("focusDetail").replaceChildren();
      const p = map.points[focus];
      el("focusLabel").textContent = !p
        ? m.places
        : !focus
          ? current.place
          : p.detour
            ? m.detours + " · +" + p.detour + " · " + current.title
            : p.visit || game === "vale"
              ? m.stop + " " + focus + " · " + current.title
              : "! · " +
                (p.deadline === current.id ? t[p.timing] : t.suggested);
      if (p) {
        el("focusDetail").append(node("h2", p.title));
        if (!p.visit && p.detail) el("focusDetail").append(node("p", p.detail));
        if (p.visit) {
          const checked = map.visited.has(p.visit);
          const b = node("button", checked ? "✓ " + m.visited : m.visit);
          b.className = "primary";
          b.onclick = () => {
            map.toggle(p.visit);
            if (!checked && map.visited.has(p.visit)) {
              const i = map.points.findIndex(
                (r) =>
                  r.visit &&
                  Boolean(r.detour) === Boolean(p.detour) &&
                  !map.visited.has(r.visit),
              );
              if (i > 0) {
                map.locate(i);
                pin(i);
              } else {
                map.locate(0);
                open("map");
              }
            }
          };
          el("focusDetail").append(b);
        }
      }
    }
    el("log").querySelector("h2").textContent = m.chapterLog;
    if (mode === "missions") {
      const recent = steps.slice(0, state.cursor).reverse();
      el("timeline").replaceChildren(
        node("small", m.history + " · " + recent.length),
        ...recent.map((s) => node("p", "✓ " + s.chapter + " · " + s.title)),
      );
    }
    el("atlasTools").querySelector("h2").textContent = m.collectionTab;
    el("findPlace").placeholder = m.search;
    label("findPlace", m.search);
    filter.lastChild.textContent = m.foundOnly;
    hint.textContent = m.atlasHint;
    if (mode === "collection") results();
    el("discover").querySelector("h2").textContent = m.secretsTab;
    back.textContent = "← " + m.returnMap;
    if (mode === "secrets") {
      secretList.replaceChildren();
      if (!map.ready) secretList.textContent = m.noLayers;
      else if (game === "vale") {
        for (const k of [
          "haunted-sites",
          "curious-houses",
          "ancient-circles",
          "wisps",
          "people-in-danger",
          "monster-lairs",
        ]) {
          const group = map.groups.get(k);
          if (!group) continue;
          secretList.append(
            resultButton(
              t.kinds[k],
              group.filter((r) => map.visited.has(r[0])).length +
                " / " +
                group.length,
              () => choose(k),
            ),
          );
        }
      } else if (el("mysteryBox").hidden) secretList.textContent = t.separate;
    }
    el("extras").querySelector("h2").textContent = m.options;
    size(level);
  }
  return {
    connect(api) {
      map = api;
    },
    pin,
    clearPin() {
      if (focus !== undefined) el("dismiss").click();
    },
    open,
    render,
    prepare(copy, all, save, required) {
      t = copy;
      m = t.mobile;
      steps = all;
      state = save;
      pending = required;
      if (previous !== state.cursor) {
        // Fit the new route against the restored viewport, including after undo.
        mode = "map";
        focus = undefined;
        player.classList.remove("finished");
        el("dock").hidden = false;
        size(1);
        body.scrollTop = 0;
        routeDetails.open = detourDetails.open = false;
        previous = state.cursor;
      }
    },
  };
}
