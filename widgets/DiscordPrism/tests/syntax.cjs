// This is syntax validation, not a substitute for official Scripting runtime declarations.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const root=path.resolve(__dirname,'..')
let count=0
for(const file of fs.readdirSync(root).filter(x=>/\.tsx?$/.test(x))){
 const result=ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{
  fileName:file,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,jsxImportSource:'scripting'}})
 const errors=(result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error)
 if(errors.length){for(const e of errors)console.error(file,ts.flattenDiagnosticMessageText(e.messageText,'\n'));process.exitCode=1}
 else {count++;console.log('Syntax OK:',file)}
}
if(!process.exitCode)console.log(`${count} TS/TSX syntax checks passed (native API types NOT checked)`)
