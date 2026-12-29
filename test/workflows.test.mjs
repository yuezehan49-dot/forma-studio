import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../src/workflows.js", import.meta.url), "utf8");
const {
  outputLayout,
  setFrame,
  newPlan,
  outputs,
  rankSources,
  sourceList,
  demoNotes,
  compatibleSources,
  groundedPrompt,
} = runInNewContext(
  source +
    ";({outputLayout,setFrame,newPlan,outputs,rankSources,sourceList,demoNotes,compatibleSources,groundedPrompt})",
);

test("six outputs share a layout until one SKU and aspect ratio is adjusted", () => {
  const base = { x: 50, y: 81, scale: 62, shadow: 63, ratio: 0, text: "sale" };
  const out = outputs({ skus: [0, 1, 2], ratios: [0, 1] });
  const before = out.map(({ sku, ratio }) => outputLayout(base, sku, ratio).scale);
  setFrame(base, 2, 1, { ...base, scale: 70, x: 58 });
  assert.equal(out.length, 6);
  assert.equal(base.x, 50);
  assert.equal(base.scale, 62);
  const after = out.map(({ sku, ratio }) => outputLayout(base, sku, ratio).scale);
  assert.equal(after.filter((v, i) => before[i] !== v).length, 1);
  assert.equal(outputLayout(base, 2, 1).x, 58);
  assert.equal(outputLayout(base, 2, 0).x, 50);
  base.shadow = 21;
  assert.equal(outputLayout(base, 2, 1).shadow, 21);
  const saved = structuredClone(base);
  setFrame(base, 2, 1, base);
  assert.equal(Object.keys(base.frames).length, 0);
  assert.equal(outputLayout(saved, 2, 1).x, 58);
});

test("plans handle empty selections, imported products and all sixty combinations", () => {
  const p = newPlan(null, 1, 1, 3);
  assert.equal(outputs(p).length, 3);
  p.ratios = [1, 3];
  assert.equal(outputs(newPlan(p, 1, 1, 3)).length, 6);
  assert.equal(outputs(newPlan(p, 3, 0, 4))[0].sku, 3);
  assert.equal(outputs({ ...p, skus: [] }).length, 0);
  const all = outputs({ skus: Array.from({ length: 15 }, (_, i) => i), ratios: [0, 1, 2, 3] });
  assert.equal(new Set(all.map(({ sku, ratio }) => sku + "-" + ratio)).size, 60);
});

test("search returns matching passages and actual versions with no unrelated fallback", () => {
  const notes = [
    ...demoNotes,
    { title: "照片", type: "商品资料", body: "产品".repeat(150) + "。黄金时刻用暖色调。" },
  ];
  const index = sourceList(notes, [
    { id: 5, label: "手动保存", d: { text: "MORNING DEW", prompt: "绿色雨林" } },
  ]);
  assert.equal(rankSources(index, "防晒 海岸")[0].id, "brand");
  assert.match(rankSources(index, "黄金时刻")[0].snippet, /暖色调/);
  assert.equal(rankSources(index, "morning")[0].version, 5);
  assert.equal(rankSources(index, "火山岩浆").length, 0);
  assert.equal(rankSources(index, "").length, 4);
});

test("unavailable and downloadable models never start a session", async () => {
  for (const status of ["unavailable", "downloadable", "downloading"]) {
    let attempts = 0;
    const api = {
      availability: async () => status,
      create() {
        attempts++;
      },
    };
    await assert.rejects(groundedPrompt(api, "海岸", demoNotes, new AbortController().signal));
    assert.equal(attempts, 0);
  }
});

test("local model adapter includes only retrieved excerpts, supports abort and destroys sessions", async () => {
  let disposed = 0;
  const fake = {
    availability: async () => "available",
    create: async () => ({
      prompt: async (request) => {
        assert.match(request, /选中段落/);
        assert.doesNotMatch(request, /不相关的原文/);
        return " 浅色海岸 ";
      },
      destroy: () => disposed++,
    }),
  };
  const entries = [{ title: "规范", snippet: "选中段落", body: "不相关的原文" }];
  const ctrl = new AbortController();
  assert.equal(await groundedPrompt(fake, "海岸", entries, ctrl.signal), "浅色海岸");
  assert.equal(disposed, 1);
  ctrl.abort();
  await assert.rejects(groundedPrompt(fake, "海岸", entries, ctrl.signal));
  assert.equal(disposed, 1);
});

test("a coast search leaves rainforest evidence available but unchecked", () => {
  const catalog = sourceList(demoNotes, [
    { id: 1, label: "晴日海岸", d: { style: 0, prompt: "阳光海岸" } },
  ]);
  const refs = rankSources(catalog, "防晒 海岸");
  const enabled = compatibleSources(refs, [{ re: /海/ }, { re: /雨林/ }], "防晒 海岸");
  assert.equal(refs.length, 3);
  assert.deepEqual(Array.from(enabled), [true, true, false]);
});
