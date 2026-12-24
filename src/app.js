"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s));
const svg = (k, n = 17, w = 1.75) =>
  `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;
const tick = `<i class="tick">${svg("Check", 12, 3.3)}</i>`;
const btn = (k) => $('[data-do="' + k + '"]'),
  clamp = (v, min, max) => Math.min(Math.max(min, v), max),
  copy = (o) => structuredClone(o);
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const uid = () => Math.random().toString(36).slice(2);
function makeCanvas(w, h = w) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function load(src) {
  return new Promise((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });
}
const styles = [
  {
    name: "晴日海岸",
    prompt: "晴朗的地中海海岸，阳光洒在浅色岩石台面上，远处是蔚蓝海面，橄榄枝投下斑驳树影。",
    re: /海|沙滩|度假|蓝天|sea|beach|coast/i,
  },
  {
    name: "柑橘暖阳",
    prompt: "暖橙色的摄影棚，午后阳光穿过棕榈叶，斜长的影子落在墙面，台面右侧点缀半颗柑橘。",
    re: /橙|橘|桃|果|暖|orange|sunset/i,
  },
  {
    name: "雨林晨露",
    prompt: "清晨的热带雨林，墨绿色的龟背竹叶上挂着露珠，阳光照亮中央的天然岩板。",
    re: /雨|林|绿|苔|竹|露|forest|green/i,
  },
  {
    name: "柔光白棚",
    prompt: "柔白的极简影棚，米色丝绸从右侧自然垂落，弧形拱门和窗影营造柔和的层次。",
    re: /白|简|丝|柔|纯|white|silk/i,
  },
];
const sizes = [
  ["1:1", 1024, 1024],
  ["3:4", 960, 1280],
  ["4:5", 1024, 1280],
  ["16:9", 1536, 864],
];
const names = ["日光橙", "奶油白", "薄荷青"],
  colors = ["#f9e4d3", "#f4efe5", "#e1f1ec"];
const layout = (s = 0) => ({
  style: s,
  variant: 0,
  prompt: styles[s].prompt,
  ratio: 0,
  x: 50,
  y: 81,
  scale: 62,
  shadow: 63,
  blur: 0,
  light: 100,
  text: "",
  tx: 50,
  ty: 10,
  ts: 5,
  color: "#ffffff",
  hide: {},
});
const initial = () => ({
  name: "夏日防晒系列",
  sku: 0,
  imports: [],
  choice: 2,
  d: layout(),
  versions: styles.map((o, i) => ({ id: i + 1, d: layout(i), label: o.name })),
  seq: 4,
  vid: 1,
  jobs: [],
  paused: false,
});
let state = initial(),
  backdrops,
  items = [],
  db,
  toastTimer,
  back = [],
  ahead = [],
  tool = "pointer",
  panel = "scene",
  compare = false,
  zoom = 1,
  px = 0,
  py = 0,
  drag = null,
  modal = "",
  timer,
  loading = false;
const skuName = (i) => (i < 3 ? names[i] : state.imports[i - 3].name);
const skuId = (i) => "SKU-" + String(i + 1).padStart(2, "0");
function toast(msg) {
  let n = $("#toast");
  n.textContent = msg;
  n.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (n.hidden = true), 2900);
}
async function openStore() {
  let req = indexedDB.open("formaStudio-open-v1", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("local");
  db = await new Promise((ok, no) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = no;
  });
  const prev = await new Promise((ok, no) => {
    let r = db.transaction("local").objectStore("local").get("project");
    r.onsuccess = () => ok(r.result);
    r.onerror = no;
  });
  if (prev) {
    state = prev;
    for (let j of state.jobs)
      if (j.status === "running") {
        j.status = "waiting";
        j.pct = 0;
      }
  }
}
function save() {
  const el = $("#saved");
  const error = () => {
    el.textContent = "未能保存 · 请及时导出";
    el.style.color = "#cd4d2b";
  };
  if (!db) return error();
  try {
    const tr = db.transaction("local", "readwrite");
    tr.objectStore("local").put(state, "project");
    tr.oncomplete = () => {
      el.innerHTML = svg("CheckCheck", 15) + "已保存至本地";
      el.style.color = "";
    };
    tr.onabort = tr.onerror = error;
  } catch {
    error();
  }
}
function remember() {
  back.push(copy({ d: state.d, vid: state.vid }));
  if (back.length > 80) back.shift();
  ahead = [];
}
function change(f) {
  remember();
  f(state.d);
  compare = false;
  render();
  save();
}
function historyStep(reverse) {
  let from = reverse ? ahead : back,
    to = reverse ? back : ahead;
  if (from.length) {
    to.push(copy({ d: state.d, vid: state.vid }));
    Object.assign(state, from.pop());
    compare = false;
    render();
    save();
  }
}
// The contact sheets are embedded. Each product's pixels always come from its own cutout.
function cropSheet(sheet, x, y, w, h) {
  let c = makeCanvas(w, h);
  c.getContext("2d").drawImage(sheet, x, y, w, h, 0, 0, w, h);
  return c;
}
function scene(ctx, d, w, h) {
  let crop = backdrops[d.style],
    v = d.variant;
  let factor = Math.max(w, h) * (1 + [0, 0.095, 0.16, 0.035, 0.12, 0.08][v] + d.blur * 0.006);
  let dx = (w - factor) * [0.5, 0.18, 0.82, 0.45, 0.69, 0.3][v],
    dy = (h - factor) * 0.79;
  ctx.save();
  let power = d.light * [1, 1.035, 0.965, 1.05, 1, 0.97][v];
  ctx.filter = `brightness(${power}%) saturate(${[100, 112, 104, 90, 96, 116][v]}%) blur(${(d.blur * w) / 1024}px)`;
  ctx.drawImage(crop, dx, dy, factor, factor);
  ctx.restore();
}
function rect(d, i, w, h) {
  let img = items[i],
    ph = (h * d.scale) / 100,
    pw = (ph * img.width) / img.height;
  if (pw > w * 0.9) {
    pw = w * 0.9;
    ph = (pw * img.height) / img.width;
  }
  let x = clamp((w * d.x) / 100, pw * 0.5, w - pw * 0.5),
    y = clamp((h * d.y) / 100, ph, h);
  return { x: x - pw / 2, y: y - ph, w: pw, h: ph };
}
function paint(c, d = state.d, i = state.sku, orig = false) {
  const ctx = c.getContext("2d"),
    w = c.width,
    h = c.height;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  if (!orig && !d.hide.bg) scene(ctx, d, w, h);
  const r = rect(orig ? layout() : d, i, w, h);
  if (!orig && !d.hide.shadow && !d.hide.product && d.shadow > 0) {
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h * 0.987);
    function shade(x, y, a, b, alpha, angle = 0) {
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(x, y);
      ctx.scale(a, b);
      let g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, "rgba(39,20,8," + (alpha * d.shadow) / 100 + ")");
      g.addColorStop(0.45, "rgba(56,25,6," + (alpha * d.shadow) / 145 + ")");
      g.addColorStop(1, "rgba(42,23,9,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    shade(r.w * 0.59, 0, r.w * 1.22, r.h * 0.068, 0.63, -0.1);
    shade(0, 0, r.w * 0.69, r.h * 0.045, 0.77);
    shade(0, r.h * 0.002, r.w * 0.52, r.h * 0.022, 0.98);
    ctx.restore();
  }
  if (orig || !d.hide.product) ctx.drawImage(items[i], r.x, r.y, r.w, r.h);
  if (!orig && !d.hide.text && d.text) {
    ctx.save();
    ctx.font = `650 ${(w * d.ts) / 100}px "Helvetica Neue","PingFang SC",sans-serif`;
    ctx.fillStyle = d.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let tw = Math.min(w * 0.93, ctx.measureText(d.text).width);
    ctx.fillText(
      d.text,
      clamp((w * d.tx) / 100, tw / 2, w - tw / 2),
      clamp((h * d.ty) / 100, (w * d.ts) / 160, h - (w * d.ts) / 160),
      w * 0.93,
    );
    ctx.restore();
  }
}
function thumb(el, img, f = 0.8) {
  let c = makeCanvas(140),
    k = (f * 140) / Math.max(img.width, img.height);
  c.getContext("2d").drawImage(
    img,
    (140 - img.width * k) / 2,
    (140 - img.height * k) / 2,
    img.width * k,
    img.height * k,
  );
  el.replaceChildren(c);
}
function preview(d, i = state.sku, n = 260) {
  let [, w, h] = sizes[d.ratio],
    c = makeCanvas(n, Math.round((n * h) / w));
  paint(c, d, i);
  return c;
}
function draw() {
  let c = $("#art"),
    [, w, h] = sizes[state.d.ratio];
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  paint(c, state.d, state.sku, compare);
  $("#compareLabel").hidden = !compare;
  $("#dimension").textContent = w + " × " + h;
  $("#artName").textContent = skuName(state.sku);
  btn("compare").classList.toggle("active", compare);
  btn("compare").querySelector("span").textContent = compare ? "返回合成" : "对比原图";
  syncControls();
  position();
}
function position() {
  let view = $("#view"),
    c = $("#art"),
    b = $("#board");
  let off = innerWidth < 830 ? 138 : innerHeight <= 723 ? 144 : innerHeight <= 800 ? 164 : 182;
  let s =
    Math.min(
      (view.clientWidth - (innerWidth < 830 ? 32 : 66)) / c.width,
      (view.clientHeight - off) / c.height,
    ) * zoom;
  let w = c.width * s,
    h = c.height * s;
  b.style.width = w + "px";
  b.style.height = h + "px";
  b.style.transform = `translate(calc(-50% + ${px}px), calc(-50% + ${py + 18}px))`;
  $("#zoom").textContent = Math.round(s * 100) + "%";
  btn("less").disabled = zoom <= 0.45;
  btn("more").disabled = zoom >= 3;
}
function syncControls() {
  for (let k of ["pointer", "pan", "type"]) btn(k).classList.toggle("active", k === tool);
  btn("undo").disabled = !back.length;
  btn("redo").disabled = !ahead.length;
  $("#view").style.cursor = $("#art").style.cursor =
    tool === "pan" ? "grab" : compare ? "default" : tool === "type" ? "text" : "move";
}
function assetRows() {
  $("#assetCount").textContent = items.length;
  $("#skus").innerHTML = items
    .map(
      (img, i) =>
        `<button data-do="sku" data-i="${i}" class="sku ${state.sku === i ? "active" : ""}"><span class="swatch" style="background:${colors[i] || "#f2f2f0"}"></span><span><b>${esc(skuName(i))}</b><small>${skuId(i)}</small></span>${state.sku === i ? tick : ""}</button>`,
    )
    .join("");
  $$(".swatch").forEach((el, i) => thumb(el, items[i]));
}
function layerRows() {
  let d = state.d;
  let rows = [
    ["product", "商品主体"],
    ["shadow", "接触阴影"],
    ["bg", "场景背景"],
  ];
  if (d.text) rows.unshift(["text", "标题文字"]);
  $("#layers").innerHTML = rows
    .map(
      ([k, label]) =>
        `<div class="layer"><button data-do="layer" data-k="${k}" class="${d.hide[k] ? "off" : ""}"><span class="thumb" id="layer${k}">${k === "text" ? svg("Type") : k === "shadow" ? '<i class="shadowIcon"></i>' : ""}</span>${label}${k === "product" ? '<i class="lock" title="主体像素锁定，可移动与缩放">' + svg("LockKeyhole", 13) + "</i>" : ""}</button><button class="iconBtn" data-do="eye" data-k="${k}" title="${d.hide[k] ? "显示" : "隐藏"}${label}">${svg(d.hide[k] ? "EyeOff" : "Eye", 15)}</button></div>`,
    )
    .join("");
  thumb($("#layerproduct"), items[state.sku]);
  thumb($("#layerbg"), backdrops[d.style], 1);
}
function versionList() {
  let list = $("#versions");
  $("#versionCount").textContent = state.versions.length;
  list.innerHTML =
    state.versions
      .slice(0, 12)
      .map(
        (v) =>
          `<button class="version ${state.vid === v.id ? "active" : ""}" data-do="version" data-i="${v.id}" aria-label="版本 ${v.id} ${v.label}" title="V${v.id} · ${v.label}"><i class="vTag">V${v.id}</i></button>`,
      )
      .join("") +
    '<button class="version new" data-do="snapshot" title="将画布存为新版本">' +
    svg("Plus", 19) +
    "</button>";
  $$(".version:not(.new)").forEach((el, i) =>
    el.prepend(preview(state.versions[i].d, state.sku, 140)),
  );
}
function render() {
  let d = state.d;
  $("#project").textContent = state.name;
  assetRows();
  layerRows();
  versionList();
  $$(".preset").forEach((el, i) => {
    el.classList.toggle("active", d.style === i);
    el.lastChild.hidden = d.style !== i;
  });
  $("#prompt").value = d.prompt;
  $("#limit").textContent = d.prompt.length + " / 200";
  $$("#ratios button").forEach((el, i) => el.classList.toggle("active", d.ratio === i));
  setCopies(0);
  if (panel === "edit") editPanel();
  draw();
  statusBar();
}
function setCopies(inc) {
  state.choice = clamp(state.choice + inc, 1, 4);
  $("#copies").textContent = state.choice;
  btn("dec").disabled = state.choice === 1;
  btn("inc").disabled = state.choice === 4;
}
function preset(i) {
  change((d) => {
    d.style = i;
    d.variant = 0;
    d.prompt = styles[i].prompt;
    d.hide.bg = false;
    state.vid = null;
  });
}
function fit() {
  zoom = 1;
  px = py = 0;
  position();
}
function snapshot(d, label) {
  let v = { id: ++state.seq, d: copy(d), label };
  state.versions.unshift(v);
  return v;
}
function applyVersion(i) {
  let v = state.versions.find((v) => v.id === i);
  if (!v) return;
  change(() => {
    state.d = copy(v.d);
    state.vid = i;
  });
  fit();
  closeDialog();
}
function setPanel(edit) {
  panel = edit ? "edit" : "scene";
  if (!edit && tool === "type") tool = "pointer";
  for (let id of ["editPanel", "editFooter"]) $("#" + id).hidden = !edit;
  for (let id of ["scenePanel", "generateFooter"]) $("#" + id).hidden = edit;
  btn("editTab").classList.toggle("active", edit);
  btn("sceneTab").classList.toggle("active", !edit);
  if (edit) editPanel();
  syncControls();
}
function editPanel() {
  const d = state.d;
  function range(k, label, min, max, unit = "%") {
    return `<label for="r${k}">${label}<span><output id="o${k}">${d[k]}</output>${unit}</span></label><input data-key="${k}" type="range" id="r${k}" value="${d[k]}" min="${min}" max="${max}">`;
  }
  $("#editPanel").innerHTML =
    `<div class="group"><div class="heading">商品位置<span class="spacer"></span><button class="muted" data-do="resetProduct">${svg("RotateCcw", 13)}复位</button></div>
 ${range("scale", "商品高度", 15, 94)}${range("x", "水平中心", 0, 100)}${range("y", "底部位置", 0, 100)}
 <div class="editRow"><button class="outline" data-do="align">${svg("AlignHorizontalJustifyCenter", 15)}水平居中</button><button class="muted" data-do="compare">${svg("Columns2", 14)}原图</button></div></div>
 <div class="group"><div class="heading">光影与景深</div>${range("shadow", "阴影浓度", 0, 100)}${range("light", "背景亮度", 55, 150)}${range("blur", "背景模糊", 0, 16, " px")}</div>
 <div class="group"><div class="heading">标题文字<span class="spacer"></span><button class="iconBtn" data-do="deleteText" title="移除文字">${svg("Trash2", 15)}</button></div><input type="text" id="titleText" data-key="text" maxlength="40" placeholder="输入标题，可在画布上拖动" value="${esc(d.text)}">${range("ts", "字号", 2, 14, "% 画宽")}<label>文字颜色<input data-key="color" type="color" value="${d.color}"></label></div>`;
}
function textTool(add = true) {
  compare = false;
  tool = "type";
  setPanel(true);
  if (add && !state.d.text)
    change((d) => {
      d.text = "SUMMER  EDIT";
      d.hide.text = false;
      state.vid = null;
    });
  let field = $("#titleText");
  field.focus();
  field.select();
  field.scrollIntoView({ block: "nearest" });
  draw();
}
function constrain(d, i = state.sku) {
  const [, w, h] = sizes[d.ratio],
    r = rect(d, i, w, h);
  d.x = Math.round(((r.x + r.w / 2) / w) * 100);
  d.y = Math.round(((r.y + r.h) / h) * 100);
}
function markEdited() {
  state.vid = null;
  $(".version.active")?.classList.remove("active");
  compare = false;
}
function syncRanges() {
  for (let input of $$("#editPanel input[type=range]")) {
    let k = input.dataset.key;
    input.value = state.d[k];
    $("#o" + k).value = state.d[k];
  }
}
let editGroup;
document.addEventListener("input", (e) => {
  let el = e.target,
    k = el.dataset.key;
  if (el.id === "prompt") k = "prompt";
  if (!k) return;
  if (editGroup !== el) {
    remember();
    editGroup = el;
  }
  const d = state.d;
  d[k] = el.type === "range" ? +el.value : el.value;
  if (k === "prompt") $("#limit").textContent = el.value.length + " / 200";
  else {
    markEdited();
    if (k === "text") {
      d.hide.text = false;
      layerRows();
    }
    if (["x", "y", "scale"].includes(k)) constrain(d);
    if (k === "shadow" && d.hide.shadow) {
      d.hide.shadow = false;
      layerRows();
    }
    syncRanges();
  }
  draw();
  save();
});
document.addEventListener("change", () => (editGroup = null));
document.addEventListener("focusout", () => (editGroup = null));
$("#view").addEventListener("pointerdown", (e) => {
  let panning = tool === "pan" || e.button === 1;
  if (!panning && (e.target !== $("#art") || compare)) return;
  let a = $("#art").getBoundingClientRect(),
    x = ((e.clientX - a.x) / a.width) * 100,
    y = ((e.clientY - a.y) / a.height) * 100,
    d = state.d;
  let textHit =
    d.text &&
    !d.hide.text &&
    (tool === "type" ||
      (Math.abs(y - d.ty) < (d.ts * 0.7 * a.width) / a.height &&
        Math.abs(x - d.tx) < Math.min(48, d.text.length * d.ts * 0.44)));
  let kind = panning ? "pan" : textHit ? "text" : "product";
  if (kind === "product" && d.hide.product) return;
  drag = { kind, cx: e.clientX, cy: e.clientY, px, py, a, d: copy(d), moved: false };
  $("#view").setPointerCapture(e.pointerId);
});
$("#view").addEventListener("pointermove", (e) => {
  if (!drag) return;
  let { kind, cx, cy, a, d } = drag,
    dx = e.clientX - cx,
    dy = e.clientY - cy;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  if (kind === "pan") {
    px = drag.px + dx;
    py = drag.py + dy;
    position();
    return;
  }
  if (!drag.moved) {
    remember();
    markEdited();
    drag.moved = true;
  }
  let t = kind === "text",
    kx = t ? "tx" : "x",
    ky = t ? "ty" : "y";
  state.d[kx] = clamp(Math.round(d[kx] + (dx / a.width) * 100), 0, 100);
  state.d[ky] = clamp(Math.round(d[ky] + (dy / a.height) * 100), 0, 100);
  if (!t) constrain(state.d);
  syncRanges();
  draw();
});
$("#view").addEventListener("lostpointercapture", () => {
  if (drag?.moved) save();
  drag = null;
});
function statusBar() {
  const total = state.jobs.filter((j) => ["running", "waiting"].includes(j.status)).length;
  let count = $("#taskCount");
  count.hidden = !total;
  count.textContent = total;
  let busy = total && !state.paused;
  $("#device").innerHTML =
    `<div class="row">${svg("Cpu", 16)}本地 AI 主机<span class="spacer"></span><i class="dot"></i></div><small>模拟显存<span>${busy ? "16.2" : "6.4"} / 24 GB</span></small><span class="track"><em style="width:${busy ? 67.5 : 26.7}%"></em></span>`;
}
function generate() {
  if (!state.d.prompt.trim()) return toast("请先输入场景描述或选择风格");
  if (state.jobs.filter((j) => j.status === "waiting").length >= 24)
    return toast("待处理任务较多，请先完成部分任务");
  const d = copy(state.d);
  let match = styles.findIndex((s) => s.re.test(d.prompt));
  if (!styles[d.style].re.test(d.prompt) && match >= 0) d.style = match;
  d.hide.bg = false;
  let seed = Array.from(d.prompt).reduce((a, v) => a + v.codePointAt(0), 0) + state.seq;
  for (let n = 0; n < state.choice; n++) {
    const frame = { ...d, variant: 1 + ((seed + n) % 5) };
    state.jobs.push({ id: uid(), i: state.sku, d: frame, pct: 0, status: "waiting" });
  }
  save();
  statusBar();
  tickQueue();
  toast(
    `已加入 ${state.choice} 个任务，${state.paused ? "队列已暂停" : "完成后请在版本记录中选用"}`,
  );
}
function tickQueue() {
  if (state.paused) return;
  let j =
    state.jobs.find((j) => j.status === "running") ||
    state.jobs.find((j) => j.status === "waiting");
  if (!j) return;
  j.status = "running";
  j.pct += 4;
  if (j.pct >= 100) {
    j.status = "done";
    j.vid = snapshot(j.d, styles[j.d.style].name).id;
    save();
    versionList();
    $("#versions").scrollLeft = 0;
    if (modal === "gallery") gallery();
    toast(`V${j.vid} 已加入版本记录，当前画布保持不变`);
  }
  if (j.pct === 4 || j.status === "done") statusBar();
  if (modal === "queue") {
    const line = $(".job .running");
    if (line && j.status === "running" && j.pct > 4) {
      line.textContent = "模拟生成中 · " + j.pct + "%";
      line.nextElementSibling.firstChild.style.width = j.pct + "%";
    } else queueDialog();
  }
}
function jobAction(cmd, id) {
  let j = state.jobs.find((j) => j.id === id);
  if (cmd === "pause") state.paused = !state.paused;
  if (cmd === "cancel") j.status = "cancelled";
  if (cmd === "retry") {
    j.pct = 0;
    j.status = "waiting";
  }
  if (cmd === "up") {
    state.jobs.splice(state.jobs.indexOf(j), 1);
    state.jobs.unshift(j);
  }
  if (cmd === "fail") {
    j.status = "failed";
    j.pct = 0;
  }
  save();
  statusBar();
  queueDialog();
}
function dialog(type, title, body, foot = "", extra = "") {
  modal = type;
  $("#shade").hidden = false;
  let d = $("#dialog");
  d.className = extra;
  d.innerHTML = `<div class="dialogHeader">${title}<span class="spacer"></span><button class="iconBtn" data-do="close" title="关闭">${svg("X", 19)}</button></div><div class="dialogBody">${body}</div>${foot ? '<div class="dialogFooter">' + foot + "</div>" : ""}`;
}
function closeDialog() {
  if (loading) return;
  modal = "";
  $("#shade").hidden = true;
  $("#dialog").replaceChildren();
}
function queueDialog() {
  let pending = state.jobs
    .filter((j) => ["waiting", "running"].includes(j.status))
    .sort((a, b) => Number(b.status === "running") - Number(a.status === "running"));
  let finished = state.jobs.filter((j) => !pending.includes(j)).reverse();
  let rows = [...pending, ...finished]
    .map((j) => {
      const control = (doIt, ic, title) =>
        `<button class="iconBtn" data-do="job" data-k="${doIt}" data-id="${j.id}" title="${title}">${svg(ic, 16)}</button>`;
      const label = {
        waiting: "等待中",
        running: (state.paused ? "暂停中" : "模拟生成中") + " · " + j.pct + "%",
        failed: "模拟显存不足 · 请重试",
        cancelled: "已取消",
        done: "已完成 · V" + j.vid,
      }[j.status];
      let ops =
        j.status === "done"
          ? `<button class="muted" data-do="version" data-i="${j.vid}">查看${svg("ArrowRight", 14)}</button>`
          : j.status === "waiting" || j.status === "running"
            ? (j.status === "waiting"
                ? control("up", "ArrowUp", "在等待任务中置顶")
                : control("fail", "TriangleAlert", "模拟显存不足")) +
              control("cancel", "X", "取消此任务")
            : control("retry", "RefreshCw", "重试此任务");
      return `<div class="job"><span class="jobImg" data-id="${j.id}"></span><div class="spacer"><b>${styles[j.d.style].name} · ${sizes[j.d.ratio][0]}</b><small class="${j.status}">${label}</small>${j.status === "running" ? '<div class="track"><em style="width:' + j.pct + '%"></em></div>' : ""}</div><div class="jobControls">${ops}</div></div>`;
    })
    .join("");
  let body = `<div class="summary">单卡串行 · ${pending.length} 个待完成<span class="spacer"></span><button class="outline" data-do="job" data-k="pause">${svg(state.paused ? "Play" : "Pause", 14)}${state.paused ? "继续队列" : "暂停队列"}</button></div>${rows || '<div class="empty">暂无任务。点击「生成场景」加入队列。</div>'}`;
  let foot = "<small>任务按提交时的构图生成。点击运行中的警示图标可模拟失败。</small>";
  if (modal === "queue") {
    const area = $(".dialogBody"),
      v = area.scrollTop;
    area.innerHTML = body;
    area.scrollTop = v;
  } else dialog("queue", "任务队列", body, foot);
  $$(".jobImg").forEach((el) => {
    let j = state.jobs.find((j) => j.id === el.dataset.id);
    el.append(preview(j.d, j.i, 96));
  });
}
function gallery() {
  dialog(
    "gallery",
    "版本记录",
    `<div class="gallery">${state.versions.map((v) => `<button class="galleryItem ${v.id === state.vid ? "active" : ""}" data-do="version" data-i="${v.id}"><span>V${v.id}　${v.label}</span></button>`).join("")}</div>`,
    "<small>点击版本恢复构图，保留当前选择的商品。可通过撤销返回。</small>",
    "wide",
  );
  $$(".galleryItem").forEach((el, i) => el.prepend(preview(state.versions[i].d)));
}
function help() {
  dialog(
    "help",
    "关于这份原型",
    `<div class="read"><h3>先定一张，再做一组</h3><p>选择场景风格，直接拖动商品，或在「画布调整」中修改阴影和文字。三个 SKU 共用一套构图。「导出」可以同时勾选多个商品和比例。</p>
 <h3>哪些操作是模拟的？</h3><p>页面在本地运行，未加载模型。生成会按海岸、柑橘、雨林、白棚等关键词匹配预置背景，用裁切和色调模拟候选，其他描述沿用所选风格。生成计时、主机授权和显存均为演示数据。</p>
 <p>导入支持透明 PNG、WebP 和 JPEG，保留原图背景，不自动抠图。合成、文字、版本、浏览器本地保存和导出可真实使用。清除浏览器数据或更换文件路径可能导致草稿不可用。</p>
 <h3>画布快捷键</h3><p>V 选择　 H 平移　 T 文字　 B 原图　 0 适应窗口<br>⌘ / Ctrl + Z 撤销　 ⇧ + ⌘ / Ctrl + Z 重做</p></div>`,
  );
}
function device() {
  dialog(
    "device",
    "本地主机 · 演示配置",
    `<div class="read"><h3>${svg("Cpu")}　Studio 01</h3><p>参考设备为 24 GB 显存、64 GB 内存的单卡主机。任务只在本机排队。</p>
 <div class="kv"><span>本地账号</span><b>设计师 · 演示用户</b><span>设备授权</span><b>离线授权有效（模拟）</b><span>场景模型</span><b>FLUX.2 [klein] 4B · BF16</b><span>主体分割</span><b>SAM 2.1 Hiera Small</b><span>运行方式</span><b>预置素材 · 无真实推理</b></div>
 <p>正式版的授权失效时暂停新推理，仍可打开项目、编辑图层和导出已有成果。</p></div>`,
  );
}
function rename() {
  dialog(
    "rename",
    "项目名称",
    '<input type="text" id="rename" maxlength="32" value="' + esc(state.name) + '">',
    '<button class="outline" data-do="close">取消</button><button class="dark" data-do="rename">保存</button>',
  );
  $("#rename").select();
}
async function importFiles(files) {
  if (!files.length) return;
  let added = 0;
  for (const f of files) {
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
      f.size > 20 * 1024 * 1024 ||
      items.length >= 15
    )
      continue;
    let url = URL.createObjectURL(f);
    try {
      let img = await load(url),
        k = Math.min(1, 2400 / Math.max(img.width, img.height));
      let c = makeCanvas(
        Math.max(1, Math.floor(k * img.width)),
        Math.max(1, Math.floor(k * img.height)),
      );
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let data = await blobOf(c, "image/png");
      state.imports.push({ name: f.name.replace(/\.[^.]+$/, "").slice(0, 32), data });
      items.push(c);
      state.sku = items.length - 1;
      added++;
    } catch {
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (added) {
    compare = false;
    render();
    save();
    $("#skus").scrollTop = 9999;
    $("#skus").scrollLeft = 9999;
  }
  toast(
    added === files.length
      ? "已导入 " + added + " 件商品，保留原图背景"
      : "成功导入 " + added + " 件。限 20 MB 内 PNG、JPEG、WebP，最多 15 件",
  );
  $("#file").value = "";
}
function blobOf(c, type) {
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), type, 0.95));
}
function exportDialog() {
  const body = `<div class="heading">选择商品<span class="spacer"></span><button class="muted" data-do="allSku">全选 / 取消</button></div>
 <div class="skuChecks">${items.map((_, i) => `<label><input type="checkbox" name="exportSku" value="${i}" ${(state.imports.length ? i === state.sku : true) ? "checked" : ""}><span>${esc(skuName(i))}</span></label>`).join("")}</div>
 <div class="heading">输出画幅</div><div class="sizeChecks">${sizes.map(([name, w, h], i) => `<label><input type="checkbox" name="exportRatio" value="${i}" ${i === state.d.ratio ? "checked" : ""}><b>${name}</b><small>${w} × ${h}</small></label>`).join("")}</div>
 <div class="heading">文件格式<span class="spacer"></span><div id="formats"><button class="active" data-do="format" data-k="png">PNG</button><button data-do="format" data-k="jpg">JPG</button></div></div>
 <div class="exportNotice">${state.d.hide.product ? "商品图层已隐藏。" : ""}按当前画布合成，自动适配各画幅。多张图片打包为 ZIP，JPG 透明处填白。</div>`;
  dialog(
    "export",
    "导出商品图",
    body,
    '<div id="totals"></div><span class="spacer"></span><button class="primary" data-do="download"></button>',
    "wide",
  );
  $$(".skuChecks label").forEach((el, i) => el.prepend(preview(state.d, i, 220)));
  $$(".sizeChecks label").forEach((el, i) =>
    el.prepend(preview({ ...state.d, ratio: i }, state.sku, 210)),
  );
  exportCount();
}
const checked = (name) => $$('input[name="' + name + '"]:checked').map((el) => +el.value);
function exportCount() {
  const n = checked("exportSku").length,
    m = checked("exportRatio").length;
  $("#totals").textContent = `${n} 个商品 × ${m} 种画幅`;
  btn("download").innerHTML = svg("Download", 16) + `导出 ${n * m} 张`;
  btn("download").disabled = !n || !m;
}
function safe(v) {
  return v.replace(/[\\/:*?"<>|]/g, "_").slice(0, 36);
}
async function download() {
  if (loading) return;
  loading = true;
  let skus = checked("exportSku"),
    ratios = checked("exportRatio"),
    ext = $("#formats .active").dataset.k,
    files = [];
  $$("#dialog button,#dialog input").forEach((el) => (el.disabled = true));
  try {
    for (let i of skus)
      for (let ratio of ratios) {
        let [, w, h] = sizes[ratio],
          c = makeCanvas(w, h);
        paint(c, { ...state.d, ratio }, i);
        if (ext === "jpg") {
          let ctx = c.getContext("2d");
          ctx.globalCompositeOperation = "destination-over";
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, w, h);
        }
        let blob = await blobOf(c, ext === "jpg" ? "image/jpeg" : "image/png");
        files.push({
          name: `${skuId(i)}_${safe(skuName(i))}_${w}x${h}.${ext}`,
          bytes: new Uint8Array(await blob.arrayBuffer()),
        });
        btn("download").textContent = "打包中 " + files.length + "/" + skus.length * ratios.length;
      }
    let single = files.length === 1;
    let data = single
      ? new Blob([files[0].bytes], { type: ext === "jpg" ? "image/jpeg" : "image/png" })
      : zipParts(files);
    let link = document.createElement("a");
    link.href = URL.createObjectURL(data);
    link.download = single ? files[0].name : safe(state.name) + "_" + files.length + "张.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 45000);
    loading = false;
    closeDialog();
    toast("已生成 " + files.length + " 张图片，请查看浏览器下载");
  } catch {
    loading = false;
    exportDialog();
    toast("打包失败，请减少导出数量后重试");
  }
}
const actions = {
  project: rename,
  rename: () => {
    let n = $("#rename").value.trim();
    if (n) {
      state.name = n;
      $("#project").textContent = n;
      save();
      closeDialog();
    } else toast("项目名称不能为空");
  },
  help,
  device,
  queue: queueDialog,
  job: (el) => jobAction(el.dataset.k, el.dataset.id),
  close: closeDialog,
  sku: (_, i) => {
    state.sku = i;
    compare = false;
    render();
    save();
  },
  import: () => $("#file").click(),
  pointer: () => {
    tool = "pointer";
    compare = false;
    draw();
  },
  pan: () => {
    tool = "pan";
    syncControls();
  },
  type: () => textTool(),
  deleteText: () =>
    change((d) => {
      d.text = "";
      state.vid = null;
    }),
  undo: () => historyStep(false),
  redo: () => historyStep(true),
  sceneTab: () => setPanel(false),
  editTab: () => setPanel(true),
  preset: (_, i) => preset(i),
  shuffle: () => preset((state.d.style + 1) % styles.length),
  ratio: (_, i) => {
    change((d) => {
      d.ratio = i;
      constrain(d);
      state.vid = null;
    });
    fit();
  },
  inc: () => {
    setCopies(1);
    save();
  },
  dec: () => {
    setCopies(-1);
    save();
  },
  generate,
  compare: () => {
    compare = !compare;
    draw();
  },
  less: () => {
    zoom = Math.max(0.45, zoom - 0.15);
    position();
  },
  more: () => {
    zoom = Math.min(3, zoom + 0.15);
    position();
  },
  fit,
  layer: (el) => {
    let k = el.dataset.k;
    if (k === "text") return textTool();
    if (k === "bg") return setPanel(false);
    setPanel(true);
    tool = "pointer";
    syncControls();
    $("#r" + (k === "shadow" ? "shadow" : "scale")).focus();
  },
  eye: (el) =>
    change((d) => {
      let k = el.dataset.k;
      d.hide[k] = !d.hide[k];
      state.vid = null;
    }),
  resetProduct: () =>
    change((d) => {
      Object.assign(d, { x: 50, y: 81, scale: 62 });
      state.vid = null;
    }),
  align: () =>
    change((d) => {
      d.x = 50;
      state.vid = null;
    }),
  version: (_, i) => applyVersion(i),
  gallery,
  snapshot: () => {
    let v = snapshot(state.d, "手动保存");
    state.vid = v.id;
    versionList();
    $("#versions").scrollLeft = 0;
    save();
    toast("已保存为 V" + v.id);
  },
  export: exportDialog,
  allSku: () => {
    let els = $$(".skuChecks input"),
      v = !els.every((el) => el.checked);
    els.forEach((el) => (el.checked = v));
    exportCount();
  },
  format: (el) => {
    $$("#formats button").forEach((b) => b.classList.toggle("active", b === el));
  },
  download,
};
async function init() {
  $("#bloom").innerHTML = Array.from(
    { length: 10 },
    (_, i) =>
      `<rect x="13" y=".3" rx="3" width="6" height="15" transform="rotate(${36 * i} 16 16)"/>`,
  ).join("");
  $$("i[data-icon]").forEach(
    (n) =>
      (n.outerHTML = svg(
        n.dataset.icon,
        n.closest(".toolbar")
          ? 18
          : n.closest(".viewControls,.muted,.help,.boardTitle,#demoNote")
            ? 14
            : 16,
      )),
  );
  await openStore().catch(() => (db = null));
  let [a, b] = await Promise.all([load(productsSrc), load(sceneSrc)]);
  items = [80, 573, 1067].map((x) => cropSheet(a, x, 16, 389, 993));
  for (const f of state.imports) {
    let u = URL.createObjectURL(f.data);
    items.push(await load(u));
    URL.revokeObjectURL(u);
  }
  backdrops = styles.map((_, i) =>
    cropSheet(b, 2 + (i % 2) * 627, 2 + Math.floor(i / 2) * 627, 623, 623),
  );
  $("#presets").innerHTML = styles
    .map(
      (s, i) =>
        `<button class="preset" data-do="preset" data-i="${i}"><span>${s.name}</span>${tick}</button>`,
    )
    .join("");
  $$(".preset").forEach((el, i) => el.prepend(backdrops[i]));
  $("#ratios").innerHTML = sizes
    .map(
      ([label, w, h], i) =>
        `<button data-do="ratio" data-i="${i}"><i style="height:${Math.min(16, (19 * h) / w)}px;width:${Math.min(19, (16 * w) / h)}px"></i>${label}</button>`,
    )
    .join("");
  render();
  save();
  new ResizeObserver(position).observe($("#view"));
  document.addEventListener("click", (e) => {
    if (e.target === $("#shade")) return closeDialog();
    let el = e.target.closest("button[data-do]");
    if (el && !el.disabled) actions[el.dataset.do]?.(el, +el.dataset.i);
  });
  $("#file").addEventListener("change", (e) => importFiles([...e.target.files]));
  $("#shade").addEventListener("change", () => {
    if (modal === "export") exportCount();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (modal) closeDialog();
      else {
        compare = false;
        tool = "pointer";
        draw();
      }
      return;
    }
    if (modal === "rename" && e.key === "Enter") return actions.rename();
    if (modal || e.target.matches("input,textarea")) return;
    let key = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (key === "z") {
        e.preventDefault();
        historyStep(e.shiftKey);
      } else if (key === "s") {
        e.preventDefault();
        actions.snapshot();
      }
      return;
    }
    let k = { v: "pointer", h: "pan", t: "type", b: "compare", 0: "fit", "+": "more", "-": "less" }[
      key
    ];
    if (k) {
      e.preventDefault();
      actions[k]();
    }
  });
  timer = setInterval(tickQueue, 210);
}
init().catch((e) => {
  console.error(e);
  toast("原型加载失败，请重新打开完整 HTML 文件");
});

const mobile = matchMedia("(max-width:829px)");
document.addEventListener("click", (e) => {
  if (!mobile.matches) return;
  const key = e.target.closest("[data-do]")?.dataset.do;
  if (["preset", "ratio", "version", "shuffle", "snapshot", "generate"].includes(key)) {
    requestAnimationFrame(() => $("#workspace").scrollIntoView({ block: "start" }));
  }
});
