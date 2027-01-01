// Writes what Windows shows about a program (its name, version and what it is) into a built etch.exe.
// Blood puts its own name and version there and has no option for it. Run it after the build and before any signing.
//   node setup/details.mjs out/etch-windows-x64.exe
import { readFileSync, writeFileSync } from "node:fs";

const file = process.argv[2];
if (!file) { console.error("usage: node setup/details.mjs FILE.exe"); process.exit(2); }
const stop = (why) => { console.error(`${file}: ${why}, so nothing was written`); process.exit(1); };
const version = /VERSION: str = "(\d+)\.(\d+)\.(\d+)"/.exec(readFileSync(new URL("../app/update.blood", import.meta.url), "utf8"))?.slice(1).map(Number);
if (!version) stop("app/update.blood has no version");
const plain = version.join(".");
const DETAILS = {
  FileDescription: "Etch, charts and diagrams for coding agents",
  FileVersion: plain,
  InternalName: "etch",
  OriginalFilename: "etch.exe",
  ProductName: "Etch",
  ProductVersion: plain,
};

const pad = (b, to) => Buffer.concat([b, Buffer.alloc((to - (b.length % to)) % to)]);
const wide = (t) => Buffer.from(t + "\0", "utf16le");
// One block of a VERSIONINFO: its length, the length of its value, whether that is text, its name, the value and the blocks inside.
const block = (name, value, text, inside = []) => {
  const head = Buffer.alloc(6);
  let all = pad(Buffer.concat([head, wide(name)]), 4);
  all = Buffer.concat([all, value]);
  for (const b of inside) all = Buffer.concat([pad(all, 4), b]);
  all.writeUInt16LE(all.length, 0);
  all.writeUInt16LE(text ? value.length / 2 : value.length, 2);
  all.writeUInt16LE(text ? 1 : 0, 4);
  return all;
};
const none = Buffer.alloc(0);
const fixed = Buffer.alloc(52);
const [high, low] = [version[0] * 65536 + version[1], version[2] * 65536];
// The mark of the block, its format, the version of the file and of the product, which flags count, Windows, and a program.
[0xfeef04bd, 0x10000, high, low, high, low, 0x3f, 0, 0x40004, 1].forEach((x, i) => fixed.writeUInt32LE(x, i * 4));
// American English, in Unicode.
const info = block("VS_VERSION_INFO", fixed, false, [
  block("StringFileInfo", none, true, [block("040904B0", none, true, Object.entries(DETAILS).map(([k, v]) => block(k, wide(v), true)))]),
  block("VarFileInfo", none, true, [block("Translation", Buffer.from([0x09, 0x04, 0xb0, 0x04]), false)]),
]);

const exe = readFileSync(file);
const pe = exe.length > 64 ? exe.readUInt32LE(0x3c) : 0;
if (exe.toString("latin1", 0, 2) !== "MZ" || exe.toString("latin1", pe, pe + 4) !== "PE\0\0" || exe.readUInt16LE(pe + 24) !== 0x20b) stop("it isn't a 64-bit program for Windows");
const dirs = pe + 24 + 112;
if (exe.readUInt32LE(dirs + 4 * 8 + 4)) stop("it is signed already");
const first = pe + 24 + exe.readUInt16LE(pe + 20);
const parts = Array.from({ length: exe.readUInt16LE(pe + 6) }, (_, i) => first + i * 40);
const s = parts.find((at) => exe.toString("latin1", at, at + 6) === ".rsrc\0");
if (!s) stop("it has no resources");
const [base, room, from] = [12, 16, 20].map((o) => exe.readUInt32LE(s + o));

// Every resource in it, as the kind it is and where its entry stands.
const found = [];
let tree = 0;
const walk = (at, kind) => {
  const n = exe.readUInt16LE(from + at + 12) + exe.readUInt16LE(from + at + 14);
  tree = Math.max(tree, at + 16 + n * 8);
  for (let i = 0; i < n; i++) {
    const [id, to] = [0, 4].map((o) => exe.readUInt32LE(from + at + 16 + i * 8 + o));
    if (to >>> 31) { walk(to & 0x7fffffff, kind ?? id); continue; }
    tree = Math.max(tree, to + 16);
    const start = exe.readUInt32LE(from + to) - base + from;
    found.push({ kind, entry: to, data: Buffer.from(exe.subarray(start, start + exe.readUInt32LE(from + to + 4))) });
  }
};
walk(0);
const own = found.filter((r) => r.kind === 16);
if (own.length !== 1) stop("it hasn't got exactly one block of version details");
own[0].data = info;

// The tree stays as it is, and the resources go behind it one after the other.
let made = Buffer.from(exe.subarray(from, from + tree));
for (const r of found) {
  made = pad(made, 8);
  made.writeUInt32LE(base + made.length, r.entry);
  made.writeUInt32LE(r.data.length, r.entry + 4);
  made = Buffer.concat([made, r.data]);
}
if (made.length > room) stop(`its resources need ${made.length} bytes and have room for ${room}`);
exe.fill(0, from, from + room);
made.copy(exe, from);
exe.writeUInt32LE(made.length, s + 8);
exe.writeUInt32LE(made.length, dirs + 2 * 8 + 4);
writeFileSync(file, exe);
console.log(`${file}: ${DETAILS.ProductName} ${plain}, ${DETAILS.FileDescription}`);
