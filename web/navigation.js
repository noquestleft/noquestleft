"use strict";
function navigation(game, key, redraw, deck) {
  const dw = key === "vale",
    canvas = el("chart"),
    ctx = canvas.getContext("2d");
  const world = ([x, y]) => (dw ? [x, y] : [16384 + x, 16384 - y]);
  const size = dw ? 512 : 256,
    native = dw ? 5 : 6;
  const cache = new Map(),
    fingers = new Map();
  let t,
    current,
    points = [],
    chosen = 0,
    center = [0, 0],
    scale = 1,
    width,
    height,
    frame,
    tiles,
    epoch = 0;
  const base = "./cartography/v1/" + key + "/";
  let data,
    omitVisited = false,
    visited = new Set(),
    onVisit,
    hosted = false,
    hit = [],
    selected = [],
    stops = [],
    icons = {},
    lookup = new Map(),
    groups = new Map(),
    shrine;
  let routeId,
    waypoint,
    atlasTarget,
    lastTarget,
    checkedStory = [];
  const guided = () => el("layer").value === "mystery";
  const mark = (r, i) => "mystery/" + r.id + "/" + i;
  function progress(r) {
    const gap = r.steps.findIndex((_, i) => !visited.has(mark(r, i)));
    return gap < 0 ? r.steps.length : gap;
  }
  // Keep the location in More and the canvas label in sync without moving the map.
  function describeTarget() {
    const route = points[chosen];
    const mystery = guided();
    const row = mystery ? waypoint : atlasTarget;
    const title = mystery
      ? el("scene").textContent
      : row
        ? describe(row)
        : route?.title;
    const point = row ? row.slice(3, 5) : mystery ? null : route?.point;
    const precision = row ? t.reference : t[route?.precision] || t.reference;
    const coordinates = point
      ? precision + " · " + point.map(Math.round).join(", ")
      : "";
    el("coordinates").textContent = coordinates;
    el("coordinates").hidden = !point;
    canvas.setAttribute(
      "aria-label",
      [title, coordinates].filter(Boolean).join(" · "),
    );
  }
  function focusClue() {
    if (!waypoint) return;
    center = world(waypoint.slice(3));
    scale = 0.85;
    describeTarget();
    refresh();
  }
  function selectMode(value) {
    selected = [];
    hit = [];
    lastTarget = null;
    el("layer").value = value;
    loadLayer();
    if (!guided()) {
      locate(0);
      el("homePin").textContent = t.homePin;
    }
    if (value === "easteregg" || value === "clue") fit();
  }
  function secrets() {
    if (dw || !data) return;
    const active = guided();
    el("modes").hidden = false;
    el("mysteryBox").hidden = !active;
    el("targets").hidden = active;
    el("stops").hidden = el("detours").hidden = active;
    for (const k of ["easteregg", "clue", "mystery"]) {
      const b = el(k + "Mode");
      b.textContent = t[k + "Tab"];
      b.setAttribute("aria-pressed", String(el("layer").value === k));
      b.onclick = () => selectMode(el("layer").value === k ? "near" : k);
    }
    el("homePin").disabled = active && !waypoint;
    if (!active) {
      waypoint = null;
      lastTarget = null;
      el("mapHint").textContent = t.onlineHint;
      return;
    }
    const routes = game.mysteries.filter(
      (r) => r.chapter <= Number(current.chapter),
    );
    const available = (r) =>
      !r.requires ||
      checkedStory.includes(r.requires) ||
      routes.some(
        (a) => a.side === r.requires && progress(a) === a.steps.length,
      );
    const route =
      routes.find((r) => r.id === routeId && available(r)) ||
      routes.find((r) => available(r) && progress(r) < r.steps.length) ||
      routes[0];
    routeId = route.id;
    const n = progress(route),
      step = route.steps[n];
    const box = el("mysterySelect");
    box.setAttribute("aria-label", t.mysteryTab);
    box.replaceChildren(
      ...routes.map((r) => {
        const item = new Option(
          r.title + " · " + progress(r) + "/" + r.steps.length,
          r.id,
        );
        item.disabled = !available(r);
        return item;
      }),
    );
    box.value = route.id;
    box.onchange = () => {
      routeId = box.value;
      lastTarget = null;
      loadLayer();
    };
    el("layerCount").textContent =
      t.mysteryTab +
      " · " +
      routes.filter((r) => progress(r) === r.steps.length).length +
      " / " +
      routes.length +
      " · " +
      t.suggestedChapter +
      " " +
      current.chapter;
    el("scene").textContent = step
      ? t.step + " " + (n + 1) + " · " + step[1]
      : t.mysteryComplete;
    el("secretDetail").textContent = step
      ? step[2]
      : route.side
        ? t.checkStory
        : t.separate;
    el("tips").textContent = route.note;
    el("tipTitle").textContent = t.prep;
    el("solution").hidden = !step?.[4];
    el("solutionTitle").textContent = t.solution;
    el("solutionText").textContent = step?.[4] || "";
    el("mNext").hidden = !step;
    el("mNext").textContent = t.completeStep;
    el("mUndo").disabled = !n;
    el("mUndo").textContent = t.undo;
    el("mNext").onclick = () => {
      if (step) toggle(mark(route, n));
    };
    el("mUndo").onclick = () => {
      if (n) toggle(mark(route, n - 1));
    };
    const token = mark(route, n);
    if (token !== lastTarget) {
      el("solution").open = false;
      el("prep").open = false;
      waypoint = step && lookup.get(step[0]);
      lastTarget = token;
      if (waypoint) focusClue();
    }
    el("alt").hidden = !step?.[3];
    el("alt").textContent = t.alt;
    el("alt").onclick = () => {
      waypoint = lookup.get(waypoint?.[0] === step[0] ? step[3] : step[0]);
      focusClue();
    };
    describeTarget();
    el("secretNoPin").hidden = !!waypoint || !step;
    el("secretNoPin").textContent = t.noPin;
    el("homePin").disabled = !waypoint;
    el("mapHint").textContent = t.separate;
  }
  function toggle(id) {
    const next = new Set(visited);
    if (!next.delete(id)) next.add(id);
    onVisit([...next]);
  }
  function describe(row, instruction) {
    return Companion.itemLabel(game, t, row, instruction);
  }
  function listRows(rows) {
    if (rows.length) {
      atlasTarget = rows[0];
      describeTarget();
    }
    const out = el("pinList");
    out.replaceChildren();
    for (const r of rows) {
      const label = document.createElement("label"),
        box = document.createElement("input");
      box.type = "checkbox";
      box.checked = visited.has(r[0]);
      box.onchange = () => toggle(r[0]);
      label.append(box, describe(r));
      out.append(label);
      if (r[1] === "clue") {
        const route = game.mysteries.find(
          (a) =>
            a.steps.some(([id, , , alt]) => id === r[0] || alt === r[0]) ||
            a.related?.includes(r[0]),
        );
        if (route) {
          const button = document.createElement("button");
          button.disabled = route.chapter > Number(current.chapter);
          button.textContent = button.disabled
            ? t.suggestedFrom + " " + route.chapter
            : t.openMystery + " · " + route.title;
          button.onclick = () => {
            routeId = route.id;
            selectMode("mystery");
            deck.open("secrets");
          };
          out.append(button);
        }
      }
    }
    out.hidden = !rows.length;
  }
  function loadLayer() {
    const type = el("layer").value;
    const rows = groups.get(type) || [];
    const count = rows.filter((r) => visited.has(r[0])).length;
    el("layerCount").textContent = rows.length
      ? count + " / " + rows.length + " · " + t.collected
      : "";
    listRows(selected);
    secrets();
    refresh();
  }
  el("layer").onchange = () => selectMode(el("layer").value);
  deck.connect({
    searchLabel(row, includeCategory = false) {
      return Companion.itemLabel(game, t, row, undefined, includeCategory);
    },
    hideVisited(value) {
      omitVisited = value;
      refresh();
    },
    get points() {
      return points;
    },
    get groups() {
      return groups;
    },
    get ready() {
      return !!data;
    },
    get visited() {
      return visited;
    },
    get selected() {
      return selected;
    },
    get layer() {
      return el("layer").value;
    },
    clear() {
      selected = [];
      listRows([]);
    },
    toggle,
    selectMode,
    locate,
    fit,
    show(row) {
      selectMode(row[1]);
      center = world(row.slice(3));
      scale = dw ? 0.4 : 0.85;
      selected = [row];
      listRows(selected);
      refresh();
      deck.pin(null);
    },
  });
  function setup() {
    if (!data) return;
    if (el("layer").lang === document.documentElement.lang) {
      loadLayer();
      return;
    }
    el("layer").lang = document.documentElement.lang;
    const type = el("layer").value || "near";
    const items = [new Option(t.near, "near"), new Option(t.only, "none")];
    if (!dw)
      items.push(
        new Option(t.mysteryTab + " · " + game.mysteries.length, "mystery"),
      );
    if (dw) items.push(new Option(t.boundaries, "regions"));
    for (const [k, rows] of [...groups].sort(([a], [b]) =>
      t.kinds[a].localeCompare(t.kinds[b]),
    ))
      items.push(new Option(t.kinds[k] + " · " + rows.length, k));
    el("layer").replaceChildren(...items);
    el("layer").value = type;
    el("layer").setAttribute("aria-label", t.layers);
    el("layer").hidden = false;
    el("boundaryCredit").hidden = !dw;
    loadLayer();
  }
  function loadStops() {
    if (dw && !current.margin) {
      const dist = (r) =>
        Math.hypot(current.point[0] - r[3], current.point[1] - r[4]);
      shrine = groups
        .get("shrines")
        ?.slice()
        .sort((a, b) => dist(a) - dist(b))[0];
    } else shrine = null;
    const route = Companion.guideStops(
      game,
      current,
      data?.guide?.[current.id]?.stops,
      !dw && !current.route
        ? data?.near?.flatMap((k) => groups.get(k) || [])
        : [],
    );
    const detours = Companion.guideDetours(game, current).map((r, i) => ({
      ...r,
      detour: i + 1,
    }));
    stops = [...route, ...detours].flatMap(
      ({ id, visit, instruction, point, nearby, detour }) => {
        const row = lookup.get(id);
        if (!row && (!point || !instruction)) return [];
        return [
          {
            id: "stop-" + current.id + "-" + id,
            visit,
            nearby,
            detour,
            title: describe(row ?? [id], instruction),
            point: row ? row.slice(3, 5) : point,
          },
        ];
      },
    );
    el("stops").replaceChildren();
    el("detours").replaceChildren();
    for (const [i, p] of stops.entries()) {
      const div = document.createElement("div"),
        box = document.createElement("input"),
        button = document.createElement("button");
      box.type = "checkbox";
      box.checked = visited.has(p.visit);
      box.setAttribute("aria-label", p.title);
      box.onchange = () => toggle(p.visit);
      button.textContent =
        (p.detour ? "+" + p.detour : i + 1) + " · " + p.title;
      button.onclick = () => {
        locate(i + 1);
        deck.pin(i + 1);
      };
      div.append(box, button);
      el(p.detour ? "detours" : "stops").append(div);
    }
  }
  function glyph(kind, x, y, r) {
    if (dw) return;
    if (kind === "clue") {
      ctx.fillStyle = "#ffd278";
      ctx.font = "bold 17px system-ui";
      ctx.fillText("?", x, y + 6);
      return;
    }
    if (!icons[kind]) {
      const img = new Image();
      img.onload = refresh;
      icons[kind] = img;
      img.src = base + "icons/" + kind + ".svg";
    }
    if (icons[kind].naturalWidth)
      ctx.drawImage(icons[kind], x - r, y - r, 2 * r, 2 * r);
  }
  function overlays(screen, dot, label) {
    hit = [];
    if (!data) return;
    const layer = el("layer").value;
    if (layer === "regions") {
      ctx.strokeStyle = "#ffdc85";
      ctx.lineWidth = 2;
      for (const region of data.regions)
        for (const polygon of region)
          for (const ring of polygon) {
            ctx.beginPath();
            for (const p of ring) ctx.lineTo(...screen(p));
            ctx.closePath();
            ctx.stroke();
          }
    }
    const defaults = dw
      ? data.places
      : [
          "shop",
          "store",
          "safehouse",
          "food",
          "transport",
          "vehicle",
          "magazine",
          "flamingo",
          "card",
          "treasure",
        ];
    const rows =
      layer === "near"
        ? defaults.flatMap((k) => groups.get(k) || [])
        : groups.get(layer) || [];
    const cells = new Map();
    const reserved = points.map((p) => screen(world(p.point)));
    for (const r of rows) {
      if (omitVisited && visited.has(r[0])) continue;
      const [x, y] = screen(world([r[3], r[4]]));
      if (x < 0 || y < 0 || x > width || y > height) continue;
      if (
        layer === "near" &&
        (scale < 0.08 ||
          reserved.some(
            ([px, py]) => Math.hypot(px - x, py - y) < (stops.length ? 85 : 40),
          ))
      )
        continue;
      const spacing = layer === "near" ? 68 : 44;
      const id = Math.floor(x / spacing) + ":" + Math.floor(y / spacing);
      if (!cells.has(id)) cells.set(id, { x, y, rows: [] });
      cells.get(id).rows.push(r);
    }
    for (const item of cells.values()) {
      const { x, y, rows } = item,
        k = rows[0][1],
        color = data.colors[k] || "#ffcf78";
      const done = rows.every((r) => visited.has(r[0]));
      if (dw) {
        dot(x, y - 10, 11, "#131d18");
        dot(x, y - 10, 9, done ? "#687371" : "#364f41");
        dot(x, y - 10, 4, color);
      } else {
        dot(x, y, 14, color);
        dot(x, y, 12, "#15272e");
        glyph(k, x, y, 9);
      }
      if (done || rows.length > 1) {
        dot(x + 9, y - 12, 10, "#102428");
        label(done ? "✓" : String(rows.length), x + 9, y - 8);
      }
      hit.push({ ...item, y: dw ? y - 10 : y });
    }
  }
  function routePins(screen, dot, label) {
    const placed = [];
    const targets = points.map((p) => screen(world(p.point)));
    const start = targets[chosen];
    const order = [
      chosen,
      ...points.map((_, i) => i).filter((i) => i !== chosen),
    ];
    // Keep numbered pins clear of floating controls. Leader lines retain the actual coordinates.
    const bounds = canvas.getBoundingClientRect();
    const controls = [
      "mapBar",
      "expand",
      "plus",
      "minus",
      "wide",
      "recenter",
      "credit",
      "grip",
    ]
      .map((id) => el(id).getBoundingClientRect())
      .filter((r) => r.width && r.height);
    const occupied = (x, y) =>
      (!dw && (x < 18 || y < 18 || x > width - 18 || y > height - 18)) ||
      controls.some(
        (r) =>
          x + bounds.left >= r.left - 18 &&
          x + bounds.left <= r.right + 18 &&
          y + bounds.top >= r.top - 18 &&
          y + bounds.top <= r.bottom + (dw ? 36 : 18),
      ) ||
      placed.some((p) => Math.hypot(x - p.x, y - p.y) < 34);
    for (const i of order) {
      if (i !== chosen && scale < 0.05 && !points[i].visit) continue;
      const [a, b] = targets[i];
      let x = a,
        y = b;
      if (a < -18 || b < -18 || a > width + 18 || b > height + 18) continue;
      for (let j = 0; j < 48 && occupied(x, y); j++) {
        const ang = ((j + 2) * Math.PI) / 4,
          rad = 39 + Math.floor(j / 8) * 34;
        x = Math.max(18, Math.min(width - 18, a + Math.cos(ang) * rad));
        y = Math.max(18, Math.min(height - 18, b + Math.sin(ang) * rad));
      }
      if (occupied(x, y)) {
        x = a;
        y = b;
      }
      placed.push({ x, y, i });
      if (a !== x || b !== y) {
        ctx.strokeStyle = "#17292b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    for (const { x, y, i } of placed.reverse()) {
      const p = points[i];
      if (i === chosen) dot(x, y, 21, "#fff8");
      if (dw) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 13, y - 16);
        ctx.arc(x, y - 20, 14, Math.PI * 0.9, Math.PI * 2.1);
        ctx.closePath();
        ctx.fillStyle = "#be4034";
        ctx.fill();
        ctx.strokeStyle = "#fff6da";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        dot(x, y, 16, "#15272e");
        const color = !i
          ? "#ff91bd"
          : !p.visit
            ? "#ffce86"
            : visited.has(p.visit)
              ? "#65847a"
              : p.detour
                ? "#afceff"
                : "#a2f0cc";
        dot(x, y, 14, color);
        if (!i) {
          if (data) glyph("mission", x, y, 10);
          else label("◆", x, y + 4);
        } else {
          ctx.fillStyle = "#102428";
          ctx.font = "bold 14px system-ui";
          ctx.fillText(
            !p.visit
              ? "!"
              : visited.has(p.visit)
                ? "✓"
                : p.detour
                  ? "+" + p.detour
                  : String(i),
            x,
            y + 5,
          );
        }
      }
      hit.push({ x, y: dw ? y - 18 : y, i });
    }
    const [cx, cy] = start;
    ctx.font = "bold 12px system-ui";
    if (!stops.length && scale > 0.05 && !dw)
      label(
        chosen ? points[chosen].title.slice(0, 30) : current.place.slice(0, 30),
        cx,
        cy - (dw ? 42 : 26),
        "#ffdfaa",
      );
  }
  const fetchJSON = async (path) => {
    const res = await fetch(base + path + ".json");
    if (!res.ok) throw Error();
    return res.json();
  };
  Promise.all([fetchJSON("index"), fetchJSON("layers")])
    .then(([index, pack]) => {
      if (tiles || !index || !Array.isArray(pack.rows)) return;
      data = pack;
      const clues = new Set(game.clues);
      for (const r of data.rows) {
        if (game.visitAliases?.[r[0]]) continue;
        if (game.layerOverrides?.[r[0]]) r[1] = game.layerOverrides[r[0]];
        if (r[1] === "easteregg" && clues.has(r[0])) r[1] = "clue";
        lookup.set(r[0], r);
        if (!groups.has(r[1])) groups.set(r[1], []);
        groups.get(r[1]).push(r);
      }
      const files = new Map();
      for (const [prefix, ys] of Object.entries(index))
        for (const y of ys) {
          const id = prefix + "/" + y;
          files.set(id, base + id + (dw ? ".webp" : ".jpg"));
        }
      tiles = files;
      hosted = true;
      if (current) redraw();
    })
    .catch(() => {
      if (t && !tiles) el("mapState").textContent = t.schematic;
    });

  function refresh() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        drawChart();
      });
  }
  function locate(index) {
    chosen = index;
    const p = points[index];
    if (!p) return;
    atlasTarget = undefined;
    center = world(p.point);
    const distances = game.landmarks
      .map(([, x, y]) => Math.hypot(x - p.point[0], y - p.point[1]))
      .sort((a, b) => a - b);
    scale =
      tiles && !p.margin
        ? p.precision === "area"
          ? 0.12
          : 0.75
        : Math.min(
            0.22,
            (Math.min(canvas.clientWidth, canvas.clientHeight) * 0.44) /
              distances[4],
          );
    if (tiles && dw && p.margin) {
      scale = Math.max(
        canvas.clientWidth / 12288,
        canvas.clientHeight / 15360,
        0.045,
      );
      center = [
        Math.min(center[0], 12288 - canvas.clientWidth / (2 * scale)),
        Math.max(canvas.clientHeight / (2 * scale), center[1]),
      ];
    }
    el("targets").value = String(index);
    describeTarget();
    refresh();
  }
  function fit() {
    if (canvas.clientWidth <= 55 || canvas.clientHeight <= 55) return;
    const coords = [
      ...points.map((p) => world(p.point)),
      ...game.landmarks.map(([, x, y]) => world([x, y])),
    ];
    const [x, y] = [0, 1].map((i) => coords.map((c) => c[i]));
    const w = Math.max(...x) - Math.min(...x),
      h = Math.max(...y) - Math.min(...y);
    center = [
      (Math.max(...x) + Math.min(...x)) / 2,
      (Math.max(...y) + Math.min(...y)) / 2,
    ];
    scale = Math.min(
      (canvas.clientWidth - 55) / w,
      (canvas.clientHeight - 55) / h,
    );
    refresh();
  }
  function zoom(
    factor,
    x = canvas.clientWidth / 2,
    y = canvas.clientHeight / 2,
  ) {
    const next = Math.max(0.009, Math.min(4, scale * factor));
    center[0] += (x - canvas.clientWidth / 2) * (1 / scale - 1 / next);
    center[1] += (y - canvas.clientHeight / 2) * (1 / scale - 1 / next);
    scale = next;
    refresh();
  }
  function pan(dx, dy) {
    center[0] -= dx / scale;
    center[1] -= dy / scale;
    refresh();
  }
  el("plus").onclick = () => zoom(2);
  el("minus").onclick = () => zoom(0.5);
  el("homePin").onclick = () => (guided() ? focusClue() : locate(0));
  el("wide").onclick = fit;
  el("targets").onchange = (e) => {
    const i = Number(e.target.value);
    locate(i);
    deck.pin(i);
  };
  canvas.onwheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.003), e.offsetX, e.offsetY);
  };
  canvas.onkeydown = (e) => {
    const delta = {
      ArrowUp: [0, 50],
      ArrowDown: [0, -50],
      ArrowLeft: [50, 0],
      ArrowRight: [-50, 0],
    }[e.key];
    if (delta) {
      e.preventDefault();
      pan(...delta);
    }
  };
  let tap;
  canvas.onpointerdown = (e) => {
    tap = fingers.size ? null : [e.offsetX, e.offsetY];
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointermove = (e) => {
    const before = fingers.get(e.pointerId);
    if (!before) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 1) pan(e.clientX - before[0], e.clientY - before[1]);
    else if (fingers.size === 2) {
      const [x, y] = [...fingers].find(([id]) => id !== e.pointerId)[1];
      zoom(
        Math.hypot(e.clientX - x, e.clientY - y) /
          Math.max(1, Math.hypot(before[0] - x, before[1] - y)),
      );
    }
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => fingers.delete(e.pointerId);
  canvas.onclick = (e) => {
    if (!tap || Math.hypot(e.offsetX - tap[0], e.offsetY - tap[1]) > 6) return;
    if (guided()) return;
    for (const pin of hit.slice().reverse()) {
      if (Math.hypot(pin.x - e.offsetX, pin.y - e.offsetY) > 19) continue;
      if (pin.i != null) {
        locate(pin.i);
        deck.pin(pin.i);
      } else {
        selected = pin.rows;
        listRows(selected);
        deck.pin(null);
      }
      return;
    }
    if (["easteregg", "clue"].includes(el("layer").value)) {
      selected = [];
      listRows([]);
      deck.clearPin();
      return;
    }
    const distances = points.map((p) => {
      const [x, y] = world(p.point);
      return Math.hypot(
        (x - center[0]) * scale + width / 2 - e.offsetX,
        (y - center[1]) * scale + height / 2 - e.offsetY,
      );
    });
    const min = Math.min(...distances);
    if (min < 20) {
      const i = distances.indexOf(min);
      locate(i);
      deck.pin(i);
    } else {
      selected = [];
      listRows([]);
      deck.clearPin();
    }
  };
  function drawTiles(left, top) {
    if (!tiles) return;
    const z = Math.min(native, Math.max(0, Math.ceil(Math.log2(scale * 32))));
    const span = (size * 32) / 2 ** z;
    const generation = epoch;
    let pending = 0;
    for (
      let x = Math.floor(left / span);
      x <= (left + width / scale) / span;
      x++
    )
      for (
        let y = Math.floor(top / span);
        y <= (top + height / scale) / span;
        y++
      ) {
        const id = [z, x, y].join("/");
        const tile = tiles.get(id);
        if (!tile) continue;
        let img = cache.get(id);
        if (img) {
          ctx.drawImage(
            img,
            x * span,
            y * span,
            span + 0.5 / scale,
            span + 0.5 / scale,
          );
          continue;
        }
        pending++;
        if (cache.has(id)) continue;
        cache.set(id, null);
        (typeof tile === "string"
          ? fetch(tile).then((res) => {
              if (!res.ok) throw Error();
              return res.blob();
            })
          : Promise.resolve(tile)
        )
          .then((blob) => createImageBitmap(blob))
          .then((bitmap) => {
            if (
              generation !== epoch ||
              bitmap.width !== size ||
              bitmap.height !== size
            ) {
              bitmap.close();
              return;
            }
            cache.set(id, bitmap);
            if (cache.size > 96) {
              const old = cache.keys().next().value;
              cache.get(old)?.close();
              cache.delete(old);
            }
            refresh();
          })
          .catch(() => {
            if (generation !== epoch) return;
            cache.delete(id);
            el("mapState").textContent = hosted ? t.mapError : t.badMap;
          });
      }
    canvas.setAttribute("aria-busy", String(pending > 0));
  }
  function drawChart() {
    if (!current || !canvas.clientWidth) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    const left = center[0] - width / (2 * scale),
      top = center[1] - height / (2 * scale);
    const screen = ([x, y]) => [(x - left) * scale, (y - top) * scale];
    const gradient = ctx.createRadialGradient(
      width / 2,
      height / 2,
      0,
      width / 2,
      height / 2,
      width,
    );
    gradient.addColorStop(0, dw ? "#3e3429" : "#164746");
    gradient.addColorStop(1, "#0a171d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-left, -top);
    const grid = 2 ** Math.ceil(Math.log2(48 / scale));
    ctx.fillStyle = tiles ? "transparent" : "#e3fff51c";
    for (
      let x = Math.ceil(left / grid) * grid;
      x < left + width / scale;
      x += grid
    )
      ctx.fillRect(x, top, 1 / scale, height / scale);
    for (
      let y = Math.ceil(top / grid) * grid;
      y < top + height / scale;
      y += grid
    )
      ctx.fillRect(left, y, width / scale, 1 / scale);
    drawTiles(left, top);
    ctx.restore();
    const [cx, cy] = screen(world(points[chosen].point));
    function dot(x, y, r, color) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    function label(text, x, y, color = "#d8e7e6") {
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#0b1b20";
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }
    ctx.font = "600 12px system-ui";
    ctx.textAlign = "center";
    if (!tiles) {
      ctx.strokeStyle = "#ccf9e22b";
      ctx.lineWidth = 1;
      for (const r of [55, 110, 165]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const boxes = [
      [cx - 92, cy - 42, cx + 92, cy + 27],
      [width - 60, 0, width, 104],
      [0, 0, 50, 33],
      [0, height - 32, width, height],
      ...points.map((p) => {
        const [x, y] = screen(world(p.point));
        return [x - 13, y - 13, x + 13, y + 13];
      }),
    ];
    if (!tiles)
      for (const [name, u, v] of game.landmarks) {
        const [x, y] = screen(world([u, v]));
        if (x < 0 || y < 0 || x > width || y > height) continue;
        const half = ctx.measureText(name).width / 2 + 5;
        dot(x, y, 3, "#b7dfcb");
        if (half > width / 2 - 4) continue;
        for (const offset of [18, -15, 37, -34, 56, -53, 75, -72]) {
          const tx = Math.min(width - half - 3, Math.max(half + 3, x)),
            ty = y + offset;
          if (
            ty < 16 ||
            ty > height - 34 ||
            boxes.some(
              ([l, t, r, b]) =>
                tx + half > l && tx - half < r && ty + 6 > t && ty - 14 < b,
            )
          )
            continue;
          boxes.push([tx - half, ty - 14, tx + half, ty + 6]);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(tx, ty + (offset > 0 ? -12 : 5));
          ctx.strokeStyle = "#b7dfcb99";
          ctx.lineWidth = 1;
          ctx.stroke();
          label(name, tx, ty);
          break;
        }
      }
    const prev =
      game.steps[game.steps.findIndex((s) => s.id === current.id) - 1];
    const primary = stops.filter((p) => !p.detour);
    const path = current.route
      ? primary
      : primary.length
        ? [current, ...primary]
        : points[chosen]?.detour
          ? []
          : chosen
            ? [current, points[chosen]]
            : shrine
              ? [{ point: shrine.slice(3) }, current]
              : prev && !dw
                ? [prev, current]
                : [];
    const secretLayer = ["mystery", "easteregg", "clue"].includes(
      el("layer").value,
    );
    if (!secretLayer && path.length) {
      ctx.beginPath();
      for (const p of path) ctx.lineTo(...screen(world(p.point)));
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = dw ? "#ffd78a" : "#87ffde";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);
      if (shrine) {
        const [x, y] = screen(world(shrine.slice(3)));
        dot(x, y, 10, "#2c4435");
        label("✦", x, y + 4);
      }
    }
    overlays(screen, dot, label);
    if (!secretLayer) routePins(screen, dot, label);
    if (guided() && waypoint) {
      const [x, y] = screen(world(waypoint.slice(3)));
      dot(x, y, 22, "#20153588");
      dot(x, y, 17, "#d8b4fe");
      dot(x, y, 14, "#30184f");
      ctx.font = "bold 21px system-ui";
      label("?", x, y + 8, "#eddaff");
    }
    if (width > 600) label("N ↑", width - 90, 37);
    if (width <= 540) return;
    label(t.units + " · " + Math.round(65 / scale), width / 2, height - 20);
    ctx.fillStyle = "#d8e7e6";
    ctx.fillRect(width / 2 - 32, height - 15, 65, 2);
  }
  el("loadMap").onclick = () => el("mapFile").click();
  el("mapFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      const length = new DataView(
        await file.slice(0, 4).arrayBuffer(),
      ).getUint32(0, true);
      if (length > 2000000) throw Error();
      const data = JSON.parse(await file.slice(4, 4 + length).text());
      if (
        data.format !== "nqlmap1" ||
        data.game !== key ||
        !Array.isArray(data.index) ||
        !data.index.length ||
        data.index.length > 50000
      )
        throw Error();
      let pos = 4 + length;
      const next = new Map();
      for (const row of data.index) {
        if (
          !Array.isArray(row) ||
          row.length !== 4 ||
          !row.every((n) => Number.isSafeInteger(n) && n >= 0)
        )
          throw Error();
        const [z, x, y, len] = row;
        if (z > native || x > 256 || y > 256 || !len || len > 2000000)
          throw Error();
        next.set(
          [z, x, y].join("/"),
          file.slice(pos, pos + len, dw ? "image/webp" : "image/jpeg"),
        );
        pos += len;
      }
      if (pos !== file.size || next.size !== data.index.length) throw Error();
      tiles = next;
      hosted = false;
      epoch++;
      for (const b of cache.values()) b?.close();
      cache.clear();
      el("mapState").textContent = t.localMap;
      locate(chosen);
    } catch {
      el("mapState").textContent = t.badMap;
    }
  };
  new ResizeObserver(refresh).observe(canvas);
  let ready = false;
  return (index, active, checked, copy, visits, visit) => {
    checkedStory = checked;
    visited = Companion.guideVisits(game, visits);
    onVisit = visit;
    el("expand").setAttribute("aria-label", copy.expandMap);
    t = copy;
    const step = game.steps[index];
    el("navigator").hidden = !step;
    if (!step) {
      current = null;
      points = [];
      el("navigator").classList.remove("expanded");
      el("stops").replaceChildren();
      el("detours").replaceChildren();
      return;
    }
    const reset = current?.id !== step.id || (!ready && data);
    ready = !!data;
    const last = points[chosen]?.id;
    current = step;
    if (reset) {
      if (ready && el("layer").value !== "near") {
        el("layer").value = "near";
        lastTarget = null;
      }
      selected = [];
      hit = [];
    }
    setup();
    loadStops();
    points = [
      step,
      ...stops,
      ...active.filter(
        (r) =>
          r.point &&
          !checked.includes(r.id) &&
          (r.requires || []).every((id) => checked.includes(id)) &&
          !stops.some((p) => String(p.point) === String(r.point)),
      ),
    ];
    el("targets").replaceChildren(
      ...points.map(
        (p, i) =>
          new Option(
            (!i ? "◆" : p.detour ? "+" + p.detour : p.visit || dw ? i : "!") +
              " · " +
              (i ? p.title : step.place),
            i,
          ),
      ),
    );
    el("targets").disabled = points.length === 1;
    for (const id of ["wide", "loadMap", "homePin"]) el(id).textContent = t[id];
    for (const id of ["plus", "minus", "targets"])
      el(id).setAttribute("aria-label", t[id]);
    el("loadMap").hidden = hosted;
    el("mapState").textContent = hosted
      ? t.online
      : tiles
        ? t.localMap
        : t.schematic;
    el("official").href = dw
      ? "https://www.bandainamcoent.com/games/dawnwalker"
      : "https://www.rockstargames.com/VI";
    el("official").textContent = t.official;
    el("sourceMap").href = dw
      ? "https://dawnwalkergameguide.wiki/map?marker=" +
        encodeURIComponent(step.marker)
      : "https://gatormap.com/";
    el("sourceMap").textContent = dw
      ? "Dawnwalker Wiki ↗"
      : "Gator Map · Rockstar Games / GTADB ↗";
    el("mapHint").textContent = step.margin
      ? t.margin
      : hosted
        ? t.onlineHint
        : t.mapHint;
    if (guided()) {
      el("homePin").disabled = !waypoint;
      el("mapHint").textContent = t.separate;
      return;
    }
    el("homePin").disabled = false;
    const next = reset
      ? 0
      : Math.max(
          0,
          points.findIndex((p) => p.id === last),
        );
    if (reset || points[next]?.id !== last) {
      locate(next);
      const primary = stops.filter((p) => !p.detour);
      if (primary.length && next === 0 && reset) {
        const route = [step, ...primary].map((p) => world(p.point));
        const xs = route.map((p) => p[0]),
          ys = route.map((p) => p[1]);
        const maxX = Math.max(...xs),
          minX = Math.min(...xs),
          maxY = Math.max(...ys),
          minY = Math.min(...ys);
        center = [(maxX + minX) / 2, (maxY + minY) / 2];
        scale = Math.min(
          2,
          Math.max(0.01, (canvas.clientWidth - 124) / Math.max(1, maxX - minX)),
          Math.max(
            0.01,
            (canvas.clientHeight - 120) / Math.max(1, maxY - minY),
          ),
        );
      }
    } else {
      chosen = next;
      el("targets").value = String(next);
      describeTarget();
      refresh();
    }
  };
}
