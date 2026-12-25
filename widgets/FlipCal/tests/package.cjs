// FlipCal 打包：把运行文件打成 downloads/FlipCal-<版本>.zip 并同步 FlipCal-latest.zip
// 用法：在仓库根目录执行 node widgets/FlipCal/tests/package.cjs
// zip 内只含 index.tsx / widget.tsx / script.json / README.md / lib/*.ts(x)，
// 与仓库其它组件的 zip 结构一致；docs/ 与 tests/ 不进 zip。
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const appDir = path.join(__dirname, "..");
const repoDir = path.join(appDir, "..", "..");
const meta = JSON.parse(fs.readFileSync(path.join(appDir, "script.json"), "utf8"));
const version = meta.version;

const files = ["index.tsx", "widget.tsx", "script.json", "README.md"];
for (const f of fs.readdirSync(path.join(appDir, "lib")).sort()) {
  if (f.endsWith(".ts") || f.endsWith(".tsx")) files.push(`lib/${f}`);
}

const downloads = path.join(repoDir, "downloads");
fs.mkdirSync(downloads, { recursive: true });
for (const name of [`FlipCal-${version}.zip`, "FlipCal-latest.zip"]) {
  const out = path.join(downloads, name);
  fs.rmSync(out, { force: true });
  execFileSync("zip", ["-q", "-X", out, ...files], { cwd: appDir });
  console.log("packed", path.relative(repoDir, out), `(${files.length} files)`);
}
