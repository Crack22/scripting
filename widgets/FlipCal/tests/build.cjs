// 测试构建：把 lib/*.ts 用 Node 内置类型剥离转成 tests/build/*.mjs（无第三方依赖）
// 相对 import 补 .mjs 后缀；"scripting" 模块在单测里不出现（纯函数层不依赖它）。
const fs = require("node:fs");
const path = require("node:path");
const { stripTypeScriptTypes } = require("node:module");

const root = path.join(__dirname, "..");
const outDir = path.join(__dirname, "build");
fs.mkdirSync(outDir, { recursive: true });

const files = fs.readdirSync(path.join(root, "lib")).filter((f) => f.endsWith(".ts"));
for (const file of files) {
  const src = fs.readFileSync(path.join(root, "lib", file), "utf8");
  let code = stripTypeScriptTypes(src);
  code = code.replace(/from\s+"(\.\/[\w-]+)"/g, 'from "$1.mjs"');
  fs.writeFileSync(path.join(outDir, file.replace(/\.ts$/, ".mjs")), code);
}
console.log("built", files.length, "lib files -> tests/build/");
