let libraryQuery = "",
  libraryFilter = "",
  selectedSource,
  modelRun;
function stopModel() {
  modelRun?.abort();
  modelRun = null;
}
function library() {
  dialog(
    "library",
    "本地资料库",
    `<div class="libList">
    <input id="libSearch" type="search" maxlength="80" placeholder="搜索品牌、商品、场景或标题" aria-label="搜索本地资料" value="${esc(libraryQuery)}">
    <div id="libFilters">${["", "品牌规范", "商品资料", "历史构图"]
      .map(
        (type) =>
          `<button data-type="${type}" aria-pressed="${libraryFilter === type}">${type || "全部"}</button>`,
      )
      .join("")}</div>
    <div id="libResults"></div></div><div id="libDetail"></div>`,
    `<small>${svg("HardDrive", 14)} 仅保存在当前浏览器</small><span class="spacer"></span><button class="dark" data-do="newNote">${svg("Plus", 16)}添加资料</button>`,
    "library",
  );
  const entries = sourceList(state.notes, state.versions);
  let results, visible;
  const list = $("#libResults"),
    detail = $("#libDetail");
  const renderResults = () => {
    stopModel();
    results = rankSources(
      entries.filter((s) => !libraryFilter || s.type === libraryFilter),
      libraryQuery,
    );
    visible = 12;
    renderList();
    if (!results.length) {
      detail.innerHTML = `<div class="noSource">${svg("FolderOpen", 32)}<strong>没有找到资料</strong>试试“海岸”或“薄荷青”，也可以添加自己的资料。</div>`;
    } else {
      const pos = results.findIndex((x) => x.id === selectedSource);
      choose(pos >= 0 && pos < visible ? pos : 0);
    }
  };
  function renderList() {
    list.innerHTML =
      results
        .slice(0, visible)
        .map(
          (s, i) => `<button class="libItem" data-idx="${i}">
      <i>${s.layout ? "" : svg(s.type === "品牌规范" ? "Palette" : "Box", 19)}</i>
      <span><b>${esc(s.title)}</b><small>${s.type}${s.sample ? " · 示例" : ""}</small></span></button>`,
        )
        .join("") +
      (results.length > visible
        ? `<button class="moreNotes">显示更多 · 剩余 ${results.length - visible} 条</button>`
        : "");
    $$(".libItem").forEach((b, i) => {
      if (results[i].layout) b.firstElementChild.append(preview(results[i].layout, state.sku, 112));
      b.setAttribute("aria-pressed", results[i].id === selectedSource);
      b.onclick = () => choose(i);
    });
    const more = $(".moreNotes");
    if (more)
      more.onclick = () => {
        const scroll = list.scrollTop;
        visible += 12;
        renderList();
        list.scrollTop = scroll;
      };
  }
  function choose(i) {
    stopModel();
    const entry = results[i];
    selectedSource = entry.id;
    $$(".libItem").forEach((b, n) => b.setAttribute("aria-pressed", i === n));
    const isVersion = !!entry.layout;
    detail.innerHTML = `<div class="libType">${entry.type}${entry.sample ? " · 示例" : ""}<div class="spacer"></div>
      ${isVersion ? sizes[entry.layout.ratio][0] : `<button class="muted" id="editNote">${svg("Pencil", 14)}编辑</button>`}</div>
      <h2>${esc(entry.title)}</h2>
      ${isVersion ? '<div id="libImage"></div>' : ""}
      <p class="sourceText"></p>
      ${entry.body.trim().length > 175 ? '<details class="sourceFull"><summary>查看资料全文</summary><p></p></details>' : ""}
      <div class="libActions">${isVersion ? `<button class="dark" data-do="version" data-i="${entry.version}">复用构图</button>` : ""}
      <button class="${isVersion ? "outline" : "dark"}" id="useExcerpt">${svg("ArrowRight", 15)}填入场景描述</button></div>
      <div class="recipe"><div class="heading">${svg("Layers3", 16)}整理场景建议</div>
      <p>从匹配资料里选择来源，整理成可编辑的场景描述。</p>
      <button class="outline" id="compose">查看参考与建议</button></div>`;
    $(".sourceText").textContent = entry.snippet;
    if ($(".sourceFull")) $(".sourceFull p").textContent = entry.body;
    if (isVersion) $("#libImage").append(preview(entry.layout, state.sku, 500));
    else $("#editNote").onclick = () => noteForm(entry);
    $("#useExcerpt").onclick = () => useDescription(entry.snippet);
    $("#compose").onclick = () =>
      compose([entry, ...results.filter((e) => e !== entry)].slice(0, 3));
    detail.scrollTop = 0;
  }
  function compose(refs) {
    const defaults = compatibleSources(refs, styles, libraryQuery);
    detail.innerHTML = `<button class="muted" id="backSource">← 返回资料</button>
      <h2>场景建议</h2><p id="modelState" role="status">本地摘录 · 正在检查设备模型</p>
      <textarea maxlength="200" rows="5" id="proposal" aria-label="场景建议"></textarea>
      <div class="libActions"><button class="outline" id="runModel" hidden>本地模型改写</button>
      <button class="dark" id="useProposal">填入场景描述</button></div>
      <div class="recipe"><div class="heading">参考来源 <span id="refCount"></span></div>
      ${refs.map((s, i) => `<div class="cite"><label><input type="checkbox" name="reference" ${defaults[i] ? "checked" : ""}>${esc(s.title)}</label><p>${esc(s.snippet)}</p></div>`).join("")}</div>`;
    detail.scrollTop = 0;
    const run = $("#runModel"),
      message = $("#modelState"),
      field = $("#proposal"),
      use = $("#useProposal");
    $("#backSource").onclick = () => choose(results.indexOf(refs[0]));
    const boxes = $$(".cite input");
    const chosen = () => refs.filter((_, i) => boxes[i].checked);
    let baseline = "",
      hint = "本地摘录 · 正在检查设备模型";
    function refreshExcerpt() {
      const sources = chosen();
      const limit = Math.floor(196 / sources.length);
      const text = sources
        .map((s) => s.snippet.split(/[。！？\n]/)[0].slice(0, limit))
        .filter(Boolean)
        .join("。");
      if (field.value === baseline) field.value = text;
      else {
        message.textContent = "来源已变更，已保留你的编辑。可重新摘录。";
        $("#resetExcerpt").hidden = false;
      }
      baseline = text;
      boxes.forEach((b) => (b.disabled = sources.length === 1 && b.checked));
      $("#refCount").textContent = "· 已选 " + sources.length + " / " + refs.length;
      use.disabled = !field.value.trim();
    }
    const reset = document.createElement("button");
    reset.className = "muted";
    reset.id = "resetExcerpt";
    reset.hidden = true;
    reset.textContent = "重新摘录";
    reset.onclick = () => {
      field.value = baseline;
      message.textContent = hint;
      reset.hidden = true;
      field.oninput();
    };
    message.after(reset);
    boxes.forEach((b) => (b.onchange = refreshExcerpt));
    refreshExcerpt();
    field.oninput = () => (use.disabled = !field.value.trim());
    field.oninput();
    use.onclick = () => useDescription(field.value);
    modelReady(globalThis.LanguageModel).then((ready) => {
      run.hidden = !ready;
      hint = ready
        ? "当前为资料摘录，可用本机模型改写。"
        : "本地摘录 · 未检测到可直接使用的浏览器模型";
      message.textContent = hint;
    });
    run.onclick = async () => {
      const controller = new AbortController();
      modelRun = controller;
      message.textContent = "正在本机根据参考资料改写…";
      boxes.forEach((b) => (b.disabled = true));
      reset.disabled = true;
      field.readOnly = run.disabled = use.disabled = true;
      const timeout = setTimeout(() => controller.abort(), 45000);
      try {
        const generated = await groundedPrompt(
          globalThis.LanguageModel,
          libraryQuery,
          chosen(),
          controller.signal,
        );
        if (controller.signal.aborted || !field.isConnected) return;
        field.value = generated;
        reset.hidden = false;
        message.textContent = "本地模型建议 · 请对照下方来源核实后再使用";
      } catch {
        message.textContent = "本机改写未完成，已保留原文。";
      } finally {
        clearTimeout(timeout);
        if (modelRun === controller) modelRun = null;
        reset.disabled = false;
        const n = chosen().length;
        boxes.forEach((b) => (b.disabled = n === 1 && b.checked));
        field.readOnly = run.disabled = use.disabled = false;
      }
    };
  }
  $("#libSearch").oninput = (e) => {
    libraryQuery = e.target.value;
    selectedSource = null;
    renderResults();
  };
  $$("#libFilters button").forEach(
    (b) =>
      (b.onclick = () => {
        libraryFilter = b.dataset.type;
        $$("#libFilters button").forEach((el) => el.setAttribute("aria-pressed", el === b));
        renderResults();
      }),
  );
  renderResults();
  if (!mobile.matches) $("#libSearch").focus();
}
function useDescription(value) {
  if (!value.trim()) return;
  change((d) => {
    d.prompt = value.trim().slice(0, 200);
    state.vid = null;
  });
  setPanel(false);
  closeDialog();
  $("#prompt").focus();
  toast("已填入场景描述，可编辑后生成或撤销");
}
function noteForm(entry) {
  stopModel();
  const note = entry || {
    title: "",
    body: "",
    type: libraryFilter === "商品资料" ? "商品资料" : "品牌规范",
  };
  dialog(
    "note",
    entry ? "编辑资料" : "添加资料",
    `<div class="noteForm"><label>资料类别<select id="noteType"><option>品牌规范</option><option>商品资料</option></select></label>
    <label>资料名称<input type="text" id="noteTitle" maxlength="60" placeholder="例如，夏日系列拍摄要求"></label>
    <div class="heading"><label for="noteBody">资料正文</label><span class="spacer"></span><button class="muted" id="pickNote">${svg("Upload", 14)}导入 TXT / MD</button></div>
    <input type="file" id="noteFile" accept=".txt,.md,.markdown" hidden><textarea id="noteBody" maxlength="20000" placeholder="粘贴产品特点、拍摄要求或品牌规范"></textarea>
    <small id="noteTip" role="status">每条最多 20,000 字。文件仅在本机读取。</small></div>`,
    `${entry ? '<button class="muted" id="deleteNote">删除资料</button>' : ""}<span class="spacer"></span><button class="outline" data-do="library">取消</button><button class="primary" id="saveNote">保存资料</button>`,
    "wide",
  );
  const title = $("#noteTitle"),
    field = $("#noteBody"),
    type = $("#noteType"),
    file = $("#noteFile"),
    tip = $("#noteTip");
  type.value = note.type;
  title.value = note.title;
  field.value = note.body;
  title.focus();
  $("#pickNote").onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0];
    file.value = "";
    if (!f) return;
    try {
      if (!/\.(txt|md|markdown)$/i.test(f.name) || f.size > 100000) throw new Error();
      const content = await f.text();
      if (!content.trim() || content.length > 20000 || content.includes("\0")) throw new Error();
      if (!title.value.trim()) title.value = f.name.replace(/\.[^.]+$/, "").slice(0, 60);
      field.value = content;
      tip.textContent = `已读取 ${content.length} 字，保存后可检索。`;
    } catch {
      tip.textContent = "请使用非空 UTF-8 TXT 或 MD 文件，最多 20,000 字。";
    }
  };
  function done(id) {
    selectedSource = id;
    libraryQuery = libraryFilter = "";
    save();
    library();
  }
  $("#saveNote").onclick = () => {
    if (!title.value.trim() || !field.value.trim()) {
      tip.textContent = "请填写资料名称和正文。";
      return;
    }
    const data = {
      id: note.id || uid(),
      title: title.value.trim(),
      type: type.value,
      body: field.value.trim(),
    };
    state.notes = [data, ...state.notes.filter((n) => n.id !== data.id)];
    done(data.id);
  };
  if (entry)
    $("#deleteNote").onclick = (e) => {
      if (!e.currentTarget.dataset.confirm) {
        e.currentTarget.dataset.confirm = "yes";
        e.currentTarget.textContent = "确认删除此条";
        return;
      }
      state.notes = state.notes.filter((n) => n.id !== note.id);
      done(null);
    };
}
