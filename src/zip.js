// Use uncompressed ZIP entries since PNG and JPEG are already compressed.
const crcTable = Array.from({ length: 256 }, (_, x) => {
  for (let i = 0; i < 8; i++) x = (x & 1 ? 0xedb88320 : 0) ^ (x >>> 1);
  return x >>> 0;
});
function crc32(bytes) {
  let c = -1;
  for (let b of bytes) c = (c >>> 8) ^ crcTable[(c ^ b) & 255];
  return (c ^ -1) >>> 0;
}
function zipParts(files) {
  let parts = [],
    dir = [],
    offset = 0,
    dirSize = 0;
  function header(length, fields) {
    const data = new Uint8Array(length),
      v = new DataView(data.buffer);
    for (const [p, val, wide] of fields)
      wide ? v.setUint32(p, val, true) : v.setUint16(p, val, true);
    return data;
  }
  for (let { name, bytes } of files) {
    let s = new TextEncoder().encode(name),
      sz = bytes.length;
    const fields = [
      [4, 20],
      [6, 0x800],
      [12, 33],
      [14, crc32(bytes), 1],
      [18, sz, 1],
      [22, sz, 1],
      [26, s.length],
    ];
    let local = header(30, [[0, 0x04034b50, 1], ...fields]),
      central = header(46, [
        [0, 0x02014b50, 1],
        [4, 20],
        ...fields.map(([p, v, w]) => [p + 2, v, w]),
        [42, offset, 1],
      ]);
    parts.push(local, s, bytes);
    dir.push(central, s);
    offset += 30 + s.length + sz;
    dirSize += 46 + s.length;
  }
  return new Blob(
    [
      ...parts,
      ...dir,
      header(22, [
        [0, 0x06054b50, 1],
        [8, files.length],
        [10, files.length],
        [12, dirSize, 1],
        [16, offset, 1],
      ]),
    ],
    { type: "application/zip" },
  );
}
