<div align="center">
  <p><a href="README.md">简体中文</a> · <strong>English</strong></p>
  <img src="docs/logo.svg" width="72" height="72" alt="Forma Studio">
  <h1>Forma Studio · Product Image Editor</h1>
  <p>Compose one product shot, then export matching square and portrait images for every SKU.</p>
  <p><code>Vanilla JavaScript</code> · <code>Canvas 2D</code> · <code>IndexedDB</code> · <code>MIT</code></p>
  <p><strong><a href="https://github.com/yuezehan49-dot/forma-studio/releases/download/v1.1.0/Forma-Studio.html">Download v1.1.0</a></strong> · <a href="https://github.com/yuezehan49-dot/forma-studio/releases/download/v1.1.0/Forma-Studio-1.1.0.zip">App, source and guides</a> · <a href="https://github.com/yuezehan49-dot/forma-studio/releases/tag/v1.1.0">Release notes</a></p>
  <p>
    <strong><a href="#local-library">Local library</a></strong> ·
    <a href="#batch-export">Batch export</a> ·
    <a href="#fine-tune-one-image">Fine-tune one image</a> ·
    <a href="#scenes-and-titles">Scenes and titles</a> ·
    <a href="#task-queue">Task queue</a> ·
    <a href="#build-from-source">Build from source</a>
  </p>
</div>

![The summer sunscreen project in Forma Studio, with products on the left, a central canvas, scene controls on the right and saved versions below](docs/workspace.png)

**Open the editor** · Download `Forma-Studio.html` and double-click it. If you downloaded the full ZIP, extract it and open `dist/Forma-Studio.html`. No installation or API key is required. The interface is in Simplified Chinese, and the instructions below include the original button labels.

Your browser handles search, compositing, drafts and exports locally. **AI 场景** (AI scenes) matches keywords to four preset backgrounds and varies the crop and color. The prototype simulates image generation, device authorization, memory readings and inference times. It includes no image model or automatic background removal.

> **Try it first** · Select **导出** (Export) and **方图 + 竖图** (Square + portrait). Click the mint portrait, adjust its size and select **应用微调** (Apply). Only one of the six previews should change.

## Local library

1. Click **资料库** (Library) in the top bar and search for `防晒 海岸` (sunscreen, coast). Select **夏日防晒 · 视觉规范** (Summer sunscreen guidelines), then **查看参考与建议** (Review sources and suggestion).
2. Check **参考来源** (Sources). With the built-in samples, the coast guidelines and Sunny Coast version are checked. The rainforest entry stays unchecked. Adjust the sources, edit the suggested text, then select **填入场景描述** (Use as scene description). The current image stays in place. Click **生成场景** to queue new variations.
3. To reuse a layout directly, choose **历史构图** (Past layouts), pick a version and click **复用构图** (Reuse layout). The selected product stays the same. Undo to return.
4. Click **添加资料** (Add reference) and choose **品牌规范** (Brand guidelines) or **商品资料** (Product notes). Paste text or import a UTF-8 TXT or MD file, up to 20,000 characters per entry. Click **保存资料** (Save). You can now search, edit or delete the entry.

![The search for sunscreen and coast returns a brand guideline and a saved layout. The selected excerpts appear below the editable suggestion.](docs/sources.png)

**Search and optional model support** · The library searches titles, categories and passages locally, including adjacent pairs of Chinese characters. You can review up to three sources. By default the editor assembles excerpts and preserves manual edits when you change the selection. **本地模型改写** (Rewrite locally) appears only when the browser already has a usable on-device language model. It uses the checked excerpts on request. The editor never downloads a model or calls a cloud service. Check the wording against the sources before applying it.

## Batch export

Start with the built-in summer sunscreen project (夏日防晒系列). These three portraits came from a single export. The bottle changes while the coastline, placement and contact shadow stay consistent.

| Sun Orange · SKU-01 | Cream White · SKU-02 | Mint · SKU-03 |
| :---: | :---: | :---: |
| ![Orange sunscreen bottle on a stone ledge by the sea](docs/sku-01.jpg) | ![Cream sunscreen bottle on the same ledge](docs/sku-02.jpg) | ![Mint sunscreen bottle on the same ledge](docs/sku-03.jpg) |

1. In **版本记录** (Version history) below the canvas, select **V1 · 晴日海岸** (Sunny Coast). Click each product on the left to check its placement.
2. Click **导出** (Export) in the upper right. Select **日光橙** (Sun Orange), **奶油白** (Cream White) and **薄荷青** (Mint).
3. Click **方图 + 竖图** (Square + portrait) to select **1:1** and **3:4**. Choose **JPG** under **文件格式** (File format), check all six previews, then click **导出 6 张** (Export 6 images).

<p align="center">
  <img src="docs/export.png" width="900" alt="The export dialog with three products, two aspect ratios and JPG selected">
</p>

Unzip `夏日防晒系列_6张.zip`. Each product has a 1024 × 1024 square and a 960 × 1280 portrait. The two mint files are `SKU-03_薄荷青_1024x1024.jpg` and `SKU-03_薄荷青_960x1280.jpg`.

> **How many files will I get?** Multiply the number of products by the number of output sizes. **生成数量** controls how many scene variations you request. You can export the current layout immediately.

## Fine-tune one image

To enlarge the mint bottle in the portrait only, click the **薄荷青 3:4** preview. Set **商品高度** (Product height) to 70%, drag the bottle into place and click **应用微调** (Apply). The preview gains an **已微调** (Adjusted) badge. The other five images and main canvas stay unchanged.

![Adjusting the product height, position and shadow for the mint portrait](docs/refine.png)

- If the title is visible, drag it or adjust its font size. Click **取消** (Cancel) to discard pending edits.
- Choose **恢复画布构图** (Reset to canvas layout), then **应用微调** to clear this image’s overrides.
- Applied adjustments travel with the draft. Undo on the main canvas or use **存为新版本** (Save as new version) to keep a snapshot. Each version restores its own adjustments.

## Scenes and titles

Make a rainforest poster for the mint bottle, then reuse the design for the other two colors.

1. Select **薄荷青** (Mint) on the left. Under **AI 场景** (AI scenes), choose **雨林晨露** (Rainforest Dew). Set **画幅比例** (Aspect ratio) to **3:4**.
2. Open **画布调整** (Canvas settings) and enter `MORNING DEW` in **标题文字** (Title). Keep the default white text at 5% of the canvas width. Drag the title on the canvas to reposition it.
3. Click **存为新版本** (Save as new version), then select **奶油白** (Cream White). The new bottle keeps the title, background and shadow. Click **V1** in **版本记录** to return to the coast.

![Mint bottle in a rainforest scene with MORNING DEW above it. The canvas panel shows a product height of 62% and shadow strength of 63%.](docs/edit.png)

**Use your own product.** Click **导入商品** (Import product). A PNG or WebP with a transparent background works best. Drag the product into place. Under **图层** (Layers), use the eye icons to show or hide the title, product, shadow and background. Check layer visibility and review the selected products before exporting.

## Task queue

In **AI 场景**, set **生成数量** (Variations) to 1–4 and click **生成场景** (Generate scenes). Jobs run one at a time using the layout you submitted. You can keep editing while they run. Results appear in **版本记录** and only replace your composition when you select one.

<details>
<summary><strong>See the queue and try recovering a failed job</strong></summary>

1. Open **任务队列** (Task queue) in the upper right. Click **暂停队列** to pause the queue, the up arrow to move a waiting job to the front, or × to cancel one job.
2. Click the warning triangle next to a running job to simulate a GPU memory error. The next job in line will start.
3. Click the circular arrows labeled **重试此任务** (Retry this job). When it finishes, click **查看** (View) to inspect the result on the canvas.

<p align="center">
  <img src="docs/queue.png" width="398" alt="Queue with a running job, a waiting job, a simulated GPU memory failure and completed versions">
</p>
</details>

## Files and drafts

| Feature | Details |
| --- | --- |
| Import | PNG, WebP or JPEG, up to 20 MiB per file. Images with a long edge over 2400 px are scaled down proportionally. A project holds up to 15 products, including the three samples. |
| Output sizes | 1:1 · 1024 × 1024, 3:4 · 960 × 1280, 4:5 · 1024 × 1280, 16:9 · 1536 × 864. |
| Export | One image downloads as PNG or JPG. Multiple images download as a ZIP. Choose PNG to preserve transparency. JPG fills transparent areas with white. |
| Drafts | Once **已保存至本地** (Saved locally) appears, reopen the same file in the same browser to resume. Drafts live in the browser’s IndexedDB. Interrupted jobs return to the queue and start over. |

Clearing browser data, switching browsers or moving the HTML file can make a draft inaccessible. Export important images separately, especially if you see **未能保存 · 请及时导出** (Save failed, export now).

### Keyboard shortcuts

Click outside any text field first. On macOS, use <kbd>⌘</kbd> in place of <kbd>Ctrl</kbd>.

| Keys | Action |
| --- | --- |
| <kbd>V</kbd> / <kbd>H</kbd> / <kbd>T</kbd> | Select / Pan / Text |
| <kbd>B</kbd> / <kbd>0</kbd> | Compare with original / Fit to window |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> | Undo. Add <kbd>Shift</kbd> to redo. |
| <kbd>Ctrl</kbd> + <kbd>S</kbd> | Save as a new version |

## Build from source

Use Node.js 20 or later. Run both commands from the repository root. The tests and build use only built-in Node.js modules, so you can skip `npm install`.

```sh
npm test
npm run build
```

The tests check embedded assets, syntax, ZIP integrity, UTF-8 filenames, search ranking, individual adjustments and local model availability handling. Open `dist/Forma-Studio.html` in a browser after the build. [src/index.html](src/index.html) is the build template. Rebuild after editing the source.

| Files | Purpose |
| --- | --- |
| [src/app.js](src/app.js) · [src/style.css](src/style.css) | Canvas, layers, queue, version history, drafts and responsive layout |
| [src/library.js](src/library.js) · [src/workflows.js](src/workflows.js) | Notes, search, source selection and optional local rewriting |
| [src/proof.js](src/proof.js) · [src/studio.css](src/studio.css) | Batch preview, individual adjustments, exports and layout |
| [src/assets/](src/assets/) · [src/zip.js](src/zip.js) | Sample products and backgrounds, in-browser ZIP packaging |
| [scripts/build.mjs](scripts/build.mjs) · [test/studio.test.mjs](test/studio.test.mjs) · [test/workflows.test.mjs](test/workflows.test.mjs) | Single-file build and automated tests |

## License and assets

Forma Studio uses the [MIT License](LICENSE). The interface uses Lucide icons. See [third-party notices](THIRD_PARTY_NOTICES.txt) for the ISC and MIT terms. The sample products and scenes are AI-generated demo assets. All branding, packaging text and product claims are illustrative.
