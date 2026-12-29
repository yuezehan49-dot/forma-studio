import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (file) => readFileSync(join(root, file), "utf8");
const png = (file) =>
  "data:image/png;base64," + readFileSync(join(root, "src/assets", file)).toString("base64");

// Bundle only these explicit inputs. The result works directly from disk.
export function renderApp() {
  const blocks = {
    style: read("src/style.css") + "\n" + read("src/studio.css"),
    licenses: read("LICENSE") + "\n" + read("THIRD_PARTY_NOTICES.txt"),
    icons: JSON.stringify(JSON.parse(read("src/icons.json"))),
    products: png("products.png"),
    scenes: png("scenes.png"),
    zip: read("src/zip.js"),
    workflows: read("src/workflows.js"),
    proof: read("src/proof.js"),
    library: read("src/library.js"),
    app: read("src/app.js"),
  };
  return read("src/index.html").replace(/%%%([a-z]+)%%%/g, (_, key) => {
    if (!Object.hasOwn(blocks, key)) throw new Error("Unknown block " + key);
    return blocks[key];
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = join(root, "dist");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "Forma-Studio.html"), renderApp());
  console.log("Built dist/Forma-Studio.html");
}
