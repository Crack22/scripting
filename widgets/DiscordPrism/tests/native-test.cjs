const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test')
const ts=require('typescript'),crypto=require('node:crypto'),core=require('./build/core.js')
const root=path.resolve(__dirname,'..')
function loadNative(){
 const keys=new Map(),store=new Map(),calls=[],widgets=[],auth=[]
 const Data={fromString:s=>data(Buffer.from(s))}
 function data(b){return {toBase64String:()=>b.toString('base64'),toUint8Array:()=>new Uint8Array(b)}}
 const Keychain={get:k=>keys.get(k)||null,set:(k,v)=>{keys.set(k,v);return true},remove:k=>{keys.delete(k);return true},contains:k=>keys.has(k),getData:k=>keys.get(k)||null,setData:(k,v)=>{keys.set(k,v);return true}}
 class OAuth2{constructor(c){this.options=c}async authorize(options){auth.push({config:this.options,options});return {oauthToken:'fixture-access',oauthRefreshToken:'fixture-refresh',oauthTokenExpiresAt:Date.now()+3600000}}}
 const module={exports:{}}
 const native=fs.readFileSync(path.join(root,'native.ts'),'utf8')
 const js=ts.transpileModule(native,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText
 const context={module,exports:module.exports,require:n=>n==='scripting'?{Script:{name:'Discord Prism',createOAuthCallbackURLScheme:n=>'scripting://oauth_callback/'+encodeURIComponent(n)},Widget:{reloadAll:()=>widgets.push('reload')}}:n==='./core'?core:null,
  Storage:{get:k=>store.get(k),set:(k,v)=>store.set(k,v)},Keychain,Data,Crypto:{generateSymmetricKey:n=>data(crypto.randomBytes(n/8)),sha256:d=>data(crypto.createHash('sha256').update(d.toUint8Array()).digest())},OAuth2,
  UIImage:{fromData:d=>({image:d})},fetch:async(u,init)=>{calls.push({u,init});return {ok:true,status:200,headers:{get:()=>null},json:async()=>u.endsWith('/connections')?[]:{id:'80351110224678912',username:'tester'},data:async()=>data(Buffer.from('fake-png'))}},console}
 vm.runInNewContext(js,context,{filename:'native.js'})
 return {api:module.exports,keys,store,calls,widgets,auth}
}
test('native login generates S256 PKCE and random state without requesting secrets',async()=>{
 const e=loadNative();await e.api.login({clientId:'123456789012345678',showPrivate:false})
 const a=e.auth[0];assert.equal(a.config.consumerSecret,'');assert.equal(a.options.scope,'identify connections');assert.equal(a.options.codeChallengeMethod,'S256');assert.match(a.options.codeVerifier,/^[A-Za-z0-9_-]{43}$/);assert.match(a.options.state,/^[A-Za-z0-9_-]{43}$/)
 const expected=crypto.createHash('sha256').update(a.options.codeVerifier).digest('base64url');assert.equal(a.options.codeChallenge,expected)
 assert.equal(a.options.callbackURL,'scripting://oauth_callback/Discord%20Prism');assert.equal(e.calls.length,2);assert.equal(e.widgets.length,1)
})
test('native invalid client ID blocks OAuth window',async()=>{const e=loadNative();await assert.rejects(e.api.login({clientId:'bad',showPrivate:false}));assert.equal(e.auth.length,0)})
test('native logout clears session, cached profile and avatar',async()=>{const e=loadNative();await e.api.login({clientId:'123456789012345678',showPrivate:false});e.keys.set('discord-prism.avatar.v1','fake');e.keys.set('discord-prism.avatar-id.v1','old');await e.api.logout();assert.equal(e.keys.size,0)})
test('native image identity mismatch never returns another user avatar',()=>{const e=loadNative();e.keys.set('discord-prism.avatar.v1','fake');e.keys.set('discord-prism.avatar-id.v1','other-user:other-avatar');assert.equal(e.api.cachedAvatar({user:{id:'80351110224678912',avatar:'abc'}}),null)})
test('native private account setting defaults to hidden',()=>{const e=loadNative();assert.equal(e.api.config().showPrivate,false)})
const jsx=(type,props)=>typeof type==='function'?type(props):({type,props})
const jsxRuntime={jsx,jsxs:jsx,Fragment:'Fragment'}
function viewModule(){
 const i18n=require('./build/i18n/index.js')
 const scripting={};for(const n of ['VStack','HStack','ZStack','Text','Image','Spacer','Circle','Rectangle','RoundedRectangle'])scripting[n]=n
 const module={exports:{}};const output=ts.transpileModule(fs.readFileSync(path.join(root,'views.tsx'),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,jsxImportSource:'scripting'}}).outputText
 vm.runInNewContext(output,{module,exports:module.exports,require:n=>n==='scripting'?scripting:n==='scripting/jsx-runtime'?jsxRuntime:n==='./i18n'?i18n:core,Date,console})
 return module.exports
}
function walk(n,result=[]){if(Array.isArray(n)){for(const c of n)walk(c,result)}else if(n&&typeof n==='object'){result.push(n);walk(n.props?.children,result)}return result}
function texts(tree){return walk(tree).filter(n=>n.type==='Text').map(n=>n.props.children).flat().join(' ')}
for(const family of ['systemSmall','systemMedium','systemLarge']){
 test(`view ${family}: demo is explicitly marked and names are not interpolated as HTML`,()=>{const v=viewModule(),e=loadNative();const tree=v.PrismCard({snapshot:e.api.DEMO,family,demo:true});assert.ok(texts(tree).includes('演示'));assert.ok(family==='systemSmall'||texts(tree).includes('非真实账号'));assert.equal(tree.props.widgetBackground.gradient.length,2)})
 test(`view ${family}: logged out has no invented profile or online status`,()=>{const tree=viewModule().PrismCard({snapshot:null,family});assert.ok(!texts(tree).includes('在线'));assert.ok(texts(tree).includes('登录 Discord'))})
}
test('medium displays three accounts without platform labels, large displays seven',()=>{const v=viewModule(),e=loadNative();const accounts=['NightRunner','prism-labs','Midnight Frequency','Prism#2087','prism.live','u/prism_lab','@prismnotes'];function tree(family){return v.PrismCard({snapshot:e.api.DEMO,family})}function count(family){const t=texts(tree(family));return accounts.filter(x=>t.includes(x)).length}assert.equal(count('systemMedium'),3);assert.equal(count('systemLarge'),7);assert.ok(!texts(tree('systemMedium')).includes('GitHub'));assert.ok(!texts(tree('systemMedium')).includes('Steam'))})
test('selected connections limit the widget to chosen apps',()=>{const v=viewModule(),e=loadNative();const t=texts(v.PrismCard({snapshot:e.api.DEMO,family:'systemMedium',selected:['steam:demo-steam','github:demo-github']}));assert.ok(t.includes('NightRunner'));assert.ok(t.includes('prism-labs'));assert.ok(!t.includes('Midnight Frequency'))})
test('demo card shows per-app registration ages',()=>{const v=viewModule(),e=loadNative();const t=texts(v.PrismCard({snapshot:e.api.DEMO,family:'systemLarge',demo:true}));assert.match(t,/注册 \d+ 年/);assert.ok(!t.includes('注册 未公开'))})

test('views switch between English and Japanese',()=>{
  const v=viewModule(),e=loadNative(),i18n=require('./build/i18n/index.js')
  const before=i18n.getLang()
  i18n.setLang('en')
  const en=texts(v.PrismCard({snapshot:e.api.DEMO,family:'systemLarge',demo:true}))
  assert.ok(en.includes('Digital Identity'));assert.ok(en.includes('Linked apps'));assert.ok(en.includes('Demo'))
  i18n.setLang('ja')
  const ja=texts(v.PrismCard({snapshot:e.api.DEMO,family:'systemLarge',demo:true}))
  assert.ok(ja.includes('デジタルID'));assert.ok(ja.includes('連携アプリ'))
  i18n.setLang(before)
})
