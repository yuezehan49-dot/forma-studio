import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Script, runInNewContext } from "node:vm";
import { renderApp } from "../scripts/build.mjs";

test("the offline bundle embeds both images and a valid script", () => {
  const html = renderApp();
  assert.doesNotMatch(html, /%%%\w+%%%/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /<(?:script|img|link)\b[^>]*\b(?:src|href)=/i);
  const images = [...html.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)];
  assert.equal(images.length, 2);
  for (const [i, file] of ["products.png", "scenes.png"].entries()) {
    const bytes = readFileSync(new URL("../src/assets/" + file, import.meta.url));
    assert.deepEqual(Buffer.from(images[i][1], "base64"), bytes);
  }
  const script = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(script);
  new Script(script[1]);
});

test("ZIP export preserves UTF-8 names, offsets, bytes and integrity checks", async () => {
  const source = readFileSync(new URL("../src/zip.js", import.meta.url), "utf8");
  const { zipParts, crc32 } = runInNewContext(source + "\n;({ zipParts, crc32 })", {
    TextEncoder,
    Blob,
  });
  assert.equal(crc32(Buffer.from("123456789")), 0xcbf43926);
  const files = [
    { name: "SKU-01_日光橙.png", bytes: Buffer.from([1, 2, 3]) },
    { name: "SKU-02_薄荷青.png", bytes: Buffer.from([4, 5, 6, 7]) },
  ];
  const zip = Buffer.from(await zipParts(files).arrayBuffer());
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  assert.equal(zip.readUInt16LE(end + 10), files.length);
  let dir = zip.readUInt32LE(end + 16);
  for (const file of files) {
    assert.equal(zip.readUInt32LE(dir), 0x02014b50);
    const p = zip.readUInt32LE(dir + 42);
    assert.equal(zip.readUInt32LE(p), 0x04034b50);
    assert.equal(zip.readUInt16LE(p + 6) & 0x800, 0x800);
    const length = zip.readUInt16LE(p + 26);
    const start = p + 30 + length;
    assert.equal(zip.toString("utf8", p + 30, start), file.name);
    assert.equal(zip.toString("utf8", dir + 46, dir + 46 + length), file.name);
    assert.equal(zip.readUInt32LE(p + 14), crc32(file.bytes));
    assert.deepEqual(zip.subarray(start, start + zip.readUInt32LE(p + 18)), file.bytes);
    dir += 46 + length;
  }
  assert.equal(dir, end);
});
