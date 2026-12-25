// 语法检查：全部 ts/tsx 转译过一遍（不查 Scripting 原生类型，与 DiscordPrism 同法）
// 用法：node tests/syntax.cjs（需 typescript，见 build.cjs 说明）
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
const files = [];
for (const dir of [root, path.join(root, "lib")]) {
  for (const f of fs.readdirSync(dir)) {
    if (/\.tsx?$/.test(f)) files.push(path.join(dir, f));
  }
}
let count = 0;
for (const file of files.sort()) {
  const result = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: path.basename(file),
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      jsxImportSource: "scripting",
    },
  });
  const errors = (result.diagnostics || []).filter((d) => d.category === ts.DiagnosticCategory.Error);
  if (errors.length) {
    for (const e of errors) console.error(file, ts.flattenDiagnosticMessageText(e.messageText, "\n"));
    process.exitCode = 1;
  } else {
    count++;
    console.log("Syntax OK:", path.relative(root, file));
  }
}
if (!process.exitCode) console.log(`${count} TS/TSX syntax checks passed (native API types NOT checked)`);
