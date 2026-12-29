let plan;
const checked = (name) => $$('input[name="' + name + '"]:checked').map((el) => +el.value);
function paintOutput(c, d, sku, format) {
  paint(c, d, sku);
  if (format === "jpg") {
    const ctx = c.getContext("2d");
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.restore();
  }
}
function exportDialog() {
  plan = newPlan(state.output, state.sku, state.d.ratio, items.length);
  showProofs();
}
function showProofs(focusIndex) {
  const body = `<div class="proofGrid" id="proofs"></div>
    <div class="proofTools">
    <div class="heading">选择商品<span class="spacer"></span><button class="muted" data-do="allSku">全选 / 取消</button></div>
    <div class="skuChecks">${items
      .map(
        (_, i) => `<label><i></i><span>${esc(skuName(i))}</span>
      <input type="checkbox" name="exportSku" value="${i}" ${plan.skus.includes(i) ? "checked" : ""}></label>`,
      )
      .join("")}</div>
    <div class="heading">输出画幅<span class="spacer"></span><button class="muted" data-do="pair">方图 + 竖图</button></div>
    <div class="sizeChecks">${sizes
      .map(
        ([name, w, h], i) => `<label>
      <input type="checkbox" name="exportRatio" value="${i}" ${plan.ratios.includes(i) ? "checked" : ""}>
      <b>${name}</b><small>${w} × ${h}</small></label>`,
      )
      .join("")}</div>
    <div class="heading">文件格式<div class="spacer"></div><div id="formats">${["png", "jpg"]
      .map(
        (ext) =>
          `<button data-do="format" data-k="${ext}" aria-pressed="${plan.format === ext}">${ext.toUpperCase()}</button>`,
      )
      .join("")}</div></div>
    <p class="proofNote">${state.d.hide.product ? "<b>商品图层已隐藏。</b><br>" : ""}多张自动打包为 ZIP。JPG 透明处填白，PNG 保留透明区域。</p></div>`;
  dialog(
    "export",
    "导出商品图",
    body,
    `<div id="totals" aria-live="polite"></div><span class="spacer"></span><button class="primary" data-do="download"></button>`,
    "proof",
  );
  $(".dialogHeader").firstChild.after(
    Object.assign(document.createElement("small"), { textContent: "点击成片可单独微调" }),
  );
  $$(".skuChecks i").forEach((el, i) => thumb(el, items[i], 0.91));
  exportCount();
  if (focusIndex != null) $$(".proofTile")[focusIndex]?.focus();
}
function exportCount() {
  plan.skus = checked("exportSku");
  plan.ratios = checked("exportRatio");
  const batch = outputs(plan);
  $("#totals").textContent = `${plan.skus.length} 个商品 × ${plan.ratios.length} 种画幅`;
  btn("download").innerHTML = svg("Download", 16) + `导出 ${batch.length} 张`;
  btn("download").disabled = !batch.length;
  const grid = $("#proofs");
  grid.dataset.count = Math.min(3, batch.length);
  if (!batch.length) {
    grid.innerHTML = `<div class="proofEmpty">${svg("Image", 30)}请至少选择一个商品和一种画幅</div>`;
    return;
  }
  grid.innerHTML = batch
    .map(({ sku, ratio }, n) => {
      const name = esc(skuName(sku));
      const label = sizes[ratio][0];
      const marked = !!state.d.frames?.[frameKey(sku, ratio)];
      return `<button class="proofTile" data-do="refine" data-i="${n}" aria-label="微调 ${name} ${label}">
      <div>${marked ? "<em>已微调</em>" : ""}<i>${svg("SlidersHorizontal", 15)}</i></div>
      <span><b>${name}</b><small>${label}</small></span></button>`;
    })
    .join("");
  $$(".proofTile > div").forEach((box, n) => {
    const { sku, ratio } = batch[n];
    const [, w, h] = sizes[ratio];
    const k = Math.min(
      1,
      (batch.length < 3 ? 860 : batch.length > 18 ? 320 : 480) / Math.max(w, h),
    );
    const c = makeCanvas(Math.round(w * k), Math.round(h * k));
    paintOutput(c, outputLayout(state.d, sku, ratio), sku, plan.format);
    box.append(c);
  });
  if (JSON.stringify(state.output) !== JSON.stringify(plan)) {
    state.output = copy(plan);
    save();
  }
}
function refine(_, index) {
  const { sku, ratio } = outputs(plan)[index];
  const [label, w, h] = sizes[ratio];
  let draft = outputLayout(state.d, sku, ratio);
  function range(k, name, min = 0, max = 100) {
    return `<label>${name}<output></output><input data-adjust="${k}" type="range" min="${min}" max="${max}"></label>`;
  }
  const hasTitle = draft.text && !draft.hide.text;
  const body = `<div class="proofView"><canvas id="proofArt" width="${w}" height="${h}" aria-label="拖动商品或标题调整此图"></canvas></div>
    <div class="proofTools">
    <div class="proofTitle">${esc(skuName(sku))}</div>
    <p class="proofSub">${skuId(sku)}　·　${label}　·　${w} × ${h}</p>
    ${
      !draft.hide.product
        ? range("scale", "商品高度", 15, 94) +
          range("x", "水平中心") +
          range("y", "底部位置") +
          (!draft.hide.shadow ? range("shadow", "阴影浓度") : "")
        : "<p>主画布已隐藏商品图层。</p>"
    }
    ${hasTitle ? range("ts", "标题字号", 2, 14) + range("tx", "标题水平位置") + range("ty", "标题垂直位置") : ""}
    <button class="outline" id="restoreFrame">${svg("RotateCcw", 14)}恢复画布构图</button>
    <p class="proofNote">可直接在图上拖动。微调仅应用于这款商品的 ${label} 成片，其他图片和主画布保持不变。</p></div>`;
  dialog(
    "refine",
    "单张微调",
    body,
    `<button class="outline" data-do="backProof">取消</button><button class="primary" id="applyFrame">${svg("Check", 16)}应用微调</button>`,
    "proof",
  );
  const canvas = $("#proofArt");
  const fields = $$("[data-adjust]");
  function redraw() {
    paintOutput(canvas, draft, sku, plan.format);
    for (const input of fields) {
      input.value = draft[input.dataset.adjust];
      input.previousElementSibling.value = input.value + "%";
    }
  }
  for (const input of fields)
    input.oninput = () => {
      draft[input.dataset.adjust] = +input.value;
      if (["x", "y", "scale"].includes(input.dataset.adjust)) constrain(draft, sku);
      redraw();
    };
  let move;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const box = canvas.getBoundingClientRect();
    const y = ((e.clientY - box.top) * 100) / box.height;
    const text =
      hasTitle &&
      (draft.hide.product || Math.abs(y - draft.ty) <= Math.max(3, ((draft.ts * w) / h) * 0.8));
    if (!text && draft.hide.product) return;
    move = { x: e.clientX, y: e.clientY, box, base: { ...draft }, text };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!move || !e.isPrimary) return;
    const { x, y, box, base, text } = move;
    const [kx, ky] = text ? ["tx", "ty"] : ["x", "y"];
    draft[kx] = clamp(Math.round(base[kx] + ((e.clientX - x) * 100) / box.width), 0, 100);
    draft[ky] = clamp(Math.round(base[ky] + ((e.clientY - y) * 100) / box.height), 0, 100);
    if (!text) constrain(draft, sku);
    redraw();
  };
  canvas.onlostpointercapture = () => (move = null);
  $("#restoreFrame").onclick = () => {
    draft = { ...state.d, ratio };
    redraw();
  };
  $("#applyFrame").onclick = () => {
    const key = frameKey(sku, ratio);
    const next = { ...state.d, frames: { ...state.d.frames } };
    setFrame(next, sku, ratio, draft);
    if (JSON.stringify(next.frames[key]) !== JSON.stringify(state.d.frames?.[key])) {
      remember();
      state.d.frames = next.frames;
      markEdited();
      draw();
      save();
    }
    showProofs(index);
  };
  redraw();
}
function safe(v) {
  return v.replace(/[\\/:*?"<>|]/g, "_").slice(0, 36);
}
async function download() {
  if (loading) return;
  const batch = outputs(plan);
  if (!batch.length) return;
  loading = true;
  const ext = plan.format,
    files = [];
  const type = ext === "jpg" ? "image/jpeg" : "image/png";
  $$("#dialog button,#dialog input").forEach((el) => (el.disabled = true));
  const c = makeCanvas(1);
  try {
    for (const { sku, ratio } of batch) {
      const [, w, h] = sizes[ratio];
      c.width = w;
      c.height = h;
      paintOutput(c, outputLayout(state.d, sku, ratio), sku, ext);
      const blob = await blobOf(c, type);
      files.push({
        name: `${skuId(sku)}_${safe(skuName(sku))}_${w}x${h}.${ext}`,
        bytes: new Uint8Array(await blob.arrayBuffer()),
      });
      btn("download").textContent = `打包中 ${files.length}/${batch.length}`;
    }
    const single = files.length === 1;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      single ? new Blob([files[0].bytes], { type }) : zipParts(files),
    );
    link.download = single ? files[0].name : `${safe(state.name)}_${files.length}张.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 45000);
    loading = false;
    closeDialog();
    toast("已生成 " + files.length + " 张图片，请查看浏览器下载");
  } catch {
    loading = false;
    showProofs();
    toast("打包失败，已保留微调和选择，请减少数量后重试");
  } finally {
    c.width = c.height = 1;
  }
}
