// On Windows a browser leaves a key in the registry for each profile. Etch takes away its own, of the browser it used, and nothing else.
// No browser starts: a program that ends at once stands in for it.
//   bun page/check/signs.mjs out/etch-windows-x64.exe
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

if (process.platform !== "win32") { console.log("signs: only on Windows"); process.exit(0); }
const { dlopen, ptr } = await import("bun:ffi");
const exe = resolve(process.argv[2] ?? "out/etch-windows-x64.exe");
const { symbols: reg } = dlopen("advapi32.dll", {
  RegCreateKeyW: { args: ["u64", "ptr", "ptr"], returns: "i32" },
  RegOpenKeyW: { args: ["u64", "ptr", "ptr"], returns: "i32" },
  RegCloseKey: { args: ["u64"], returns: "i32" },
  RegDeleteTreeW: { args: ["u64", "ptr"], returns: "i32" },
});
const USER = 0xffffffff80000001n;
const wide = (t) => ptr(Buffer.from(t + "\0", "utf16le"));
const key = (call, path) => { const out = new BigUint64Array(1); if (reg[call](USER, wide(path), ptr(out)) !== 0) return false; reg.RegCloseKey(out[0]); return true; };
const has = (path) => key("RegOpenKeyW", path);
const makers = { chrome: "Software\\Google\\Chrome", brave: "Software\\BraveSoftware\\Brave-Browser", chromium: "Software\\Chromium" };
const at = (who, name) => `${makers[who]}\\PreferenceMACs\\${name}`;

// What wasn't there before goes again at the end.
const mine = [];
const add = (path) => {
  const parts = path.split("\\");
  for (let i = 2; i <= parts.length; i++) { const p = parts.slice(0, i).join("\\"); if (!has(p)) { mine.push(p); break; } }
  key("RegCreateKeyW", path + "\\inside");
};

const temp = mkdtempSync(join(tmpdir(), "etch-signs-")).replaceAll("\\", "/");
let bad = 0;
const check = (what, ok) => { if (!ok) { bad++; console.log("FAIL", what); } };
try {
  // A process number that no process has, so its server is gone.
  const gone = (n) => `etch-browser-4294967292-${Date.now()}-${n}`;
  const everywhere = (name) => Object.keys(makers).forEach((w) => add(at(w, name)));
  const left = (name) => Object.keys(makers).filter((w) => has(at(w, name))).join(" ");
  const profile = (name, used) => { mkdirSync(`${temp}/${name}`); if (used) writeFileSync(`${temp}/${name}/etch-browser.txt`, used); };

  // Left by a crash: one that says which browser it was, one of an older Etch that doesn't, and a folder that isn't Etch's.
  const [brave, unknown] = [gone(1), gone(2)];
  const other = `etch-browser-test-${process.pid}`;
  for (const n of [brave, unknown, other]) everywhere(n);
  profile(brave, "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"); profile(unknown); profile(other);
  spawnSync(exe, ["keeper", "sweep", temp, String(process.pid)], { timeout: 40_000 });
  check("the sign of the browser that was used goes, and the other two stay: " + left(brave), left(brave) === "chrome chromium");
  check("without a note all three go: " + left(unknown), left(unknown) === "");
  check("a name that isn't Etch's stays: " + left(other), left(other) === "chrome brave chromium");
  check("the folders went, all but the one that isn't Etch's: " + readdirSync(temp), readdirSync(temp).join() === other);

  // A browser that ended.
  const stand = `${temp}/Chromium/Application`;
  mkdirSync(stand, { recursive: true });
  copyFileSync(`${process.env.SystemRoot}/System32/whoami.exe`, `${stand}/chrome.exe`);
  const used = `etch-browser-${process.pid}-${Date.now()}-3`;
  everywhere(used); profile(used);
  spawnSync(exe, ["keeper", `${stand}/chrome.exe`, `${temp}/${used}`, String(process.pid)], { timeout: 40_000, input: "" });
  check("after its browser has ended only that one's sign goes: " + left(used), left(used) === "chrome brave");
  check("and so does the profile", !existsSync(`${temp}/${used}`));
} finally {
  for (const p of mine) reg.RegDeleteTreeW(USER, wide(p));
  rmSync(temp, { recursive: true, force: true });
}
console.log(bad ? `signs: ${bad} failed` : "signs: all good");
process.exit(bad ? 1 : 0);
