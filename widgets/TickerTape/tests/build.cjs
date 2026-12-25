// 测试构建：把 lib/*.ts 转译到 tests/build/（已 gitignore）
// 需要 typescript：npm i -D typescript，或 NODE_PATH 指向已有安装。
const fs = require("node:fs");
const path = require("node:path");

let ts;
try {
  ts = require("typescript");
} catch {
  console.error("找不到 typescript，请先 npm i -D typescript（或用 NODE_PATH 指向已有安装）");
  process.exit(1);
}

const root = path.resolve(__dirname, "..");
const outDir = path.join(__dirname, "build");
fs.mkdirSync(outDir, { recursive: true });

const PURE = ["config", "model", "i18n", "palette", "api", "store", "drawkit", "ticker"];
for (const name of PURE) {
  const src = path.join(root, "lib", name + ".ts");
  if (!fs.existsSync(src)) continue;
  const js = ts.transpileModule(fs.readFileSync(src, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText;
  fs.writeFileSync(path.join(outDir, name + ".js"), js);
}
console.log("build ok:", PURE.join(", "));
