"use strict";
function navigation(game, key) {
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
    el("targets").value = String(index);
    el("coordinates").textContent =
      (t[p.precision] || t.reference) +
      " · " +
      p.point.map((n) => Math.round(n)).join(", ");
    canvas.setAttribute(
      "aria-label",
      p.title + " · " + el("coordinates").textContent,
    );
    refresh();
  }
  function fit() {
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
  el("homePin").onclick = () => locate(0);
  el("wide").onclick = fit;
  el("targets").onchange = (e) => locate(Number(e.target.value));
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
      ArrowRight: [-50],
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
    const distances = points.map((p) => {
      const [x, y] = world(p.point);
      return Math.hypot(
        (x - center[0]) * scale + width / 2 - e.offsetX,
        (y - center[1]) * scale + height / 2 - e.offsetY,
      );
    });
    const min = Math.min(...distances);
    if (min < 20) locate(distances.indexOf(min));
  };
  function drawTiles(left, top) {
    if (!tiles) return;
    const z = Math.min(native, Math.max(0, Math.ceil(Math.log2(scale * 32))));
    const span = (size * 32) / 2 ** z;
    const generation = epoch;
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
        if (cache.has(id)) continue;
        cache.set(id, null);
        createImageBitmap(tile)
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
            el("mapState").textContent = t.badMap;
          });
      }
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
    ctx.fillStyle = "#e3fff51c";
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
    const origin = chosen ? current : prev;
    if (origin) {
      const [x, y] = screen(world(origin.point));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(cx, cy);
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = "#a2f0cc";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);
      dot(x, y, 11, "#122a2a");
      label("✓", x, y + 4);
    }
    for (const [i, p] of points.entries()) {
      if (i === chosen) continue;
      const [x, y] = screen(world(p.point));
      dot(x, y, 11, "#14272a");
      label(i ? String(i) : "◆", x, y + 4);
    }
    dot(cx, cy, 25, "#ffca7840");
    dot(cx, cy, 16, "#122126");
    dot(cx, cy, 13, "#ffcd82");
    ctx.fillStyle = "#14272a";
    ctx.font = "bold 12px system-ui";
    ctx.fillText(chosen ? String(chosen) : "◆", cx, cy + 4);
    label(
      chosen ? points[chosen].title.slice(0, 32) : current.place.slice(0, 32),
      cx,
      cy - 26,
      "#ffdfaa",
    );
    label("N ↑", 25, 24);
    label(t.units + " · " + Math.round(65 / scale), width / 2, height - 13);
    ctx.fillStyle = "#d8e7e6";
    ctx.fillRect(width / 2 - 32, height - 8, 65, 2);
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
  return (index, active, checked, copy) => {
    t = copy;
    const step = game.steps[index];
    el("navigator").hidden = !step;
    if (!step) {
      current = null;
      return;
    }
    const reset = current?.id !== step.id;
    const last = points[chosen]?.id;
    current = step;
    points = [
      step,
      ...active.filter((r) => r.point && !checked.includes(r.id)),
    ];
    el("targets").replaceChildren(
      ...points.map(
        (p, i) =>
          new Option((i ? i : "◆") + " · " + (i ? p.title : step.place), i),
      ),
    );
    el("targets").disabled = points.length === 1;
    for (const id of ["wide", "loadMap", "homePin"]) el(id).textContent = t[id];
    for (const id of ["plus", "minus", "targets"])
      el(id).setAttribute("aria-label", t[id]);
    el("mapState").textContent = tiles ? t.localMap : t.schematic;
    el("sourceMap").href = dw
      ? "https://dawnwalkergameguide.wiki/map?marker=" +
        encodeURIComponent(step.marker)
      : "https://gatormap.com/";
    el("sourceMap").textContent = dw
      ? "Dawnwalker Wiki ↗"
      : "Gator Map · Rockstar Games / GTADB ↗";
    el("mapHint").textContent = step.margin ? t.margin : t.mapHint;
    const next = reset
      ? 0
      : Math.max(
          0,
          points.findIndex((p) => p.id === last),
        );
    if (reset || points[next]?.id !== last) locate(next);
    else {
      chosen = next;
      el("targets").value = String(next);
      el("coordinates").textContent =
        (t[points[chosen].precision] || t.reference) +
        " · " +
        points[chosen].point.map((n) => Math.round(n)).join(", ");
      refresh();
    }
  };
}
