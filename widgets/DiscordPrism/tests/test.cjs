const assert = require('node:assert/strict')
const test = require('node:test')
const {DiscordClient,KEYS,SafeError,visibleConnections,joined,avatarURL,handle,form,safeMessage,SCOPES,accountAge,connectionAge,chooseConnections,parseSteamSince} = require('./build/core.js')
const config={clientId:'123456789012345678',showPrivate:false}
const user={id:'80351110224678912',username:'tester',global_name:'Test',avatar:'abc',email:'must-not-cache@example.invalid'}
const connections=[
 {id:'1',name:'public',type:'steam',verified:true,visibility:1,integrations:[{secret:'not-needed'}]},
 {id:'2',name:'private',type:'github',verified:true,visibility:0},
 {id:'3',name:'revoked',type:'xbox',verified:true,visibility:1,revoked:true}
]
function response(status,data,headers={}) {return {ok:status>=200&&status<300,status,headers:{get:k=>headers[k]??null},json:async()=>data}}
function env(sequence=[],options={}) {
 const map=new Map(),calls=[];let now=10000000
 const io={get:k=>map.get(k)??null,set:(k,v)=>map.set(k,v),remove:k=>map.delete(k),now:()=>now,
 request:async(url,init)=>{calls.push({url,init});const r=sequence.shift();if(r instanceof Error)throw r;if(!r)throw Error('unexpected request');return r}}
 const client=new DiscordClient(io,{...config,...options})
 const session={clientId:config.clientId,accessToken:'fixture-access',refreshToken:'fixture-refresh',expiresAt:now+3600000}
 client.saveSession(session)
 return {client,map,calls,session,io,time:t=>{now=t}}
}
function snapshot(now=10000000){return {user,connections:[connections[0]],updatedAt:now,nextFetchAt:now+1800000}}
test('permissions are limited to identify and connections',()=>assert.equal(SCOPES,'identify connections'))
test('default filtering hides private and revoked links',()=>assert.deepEqual(visibleConnections(connections,false).map(x=>x.name),['public']))
test('explicit privacy opt-in still excludes revoked links',()=>assert.deepEqual(visibleConnections(connections,true).map(x=>x.name).sort(),['private','public']))
test('unauthenticated widget never shows cached account',async()=>{const e=env();e.client.logout();e.map.set(KEYS.cache,JSON.stringify(snapshot()));assert.equal((await e.client.load()).snapshot,null);assert.equal(e.calls.length,0)})
test('configuration mismatch cannot expose another account',async()=>{const e=env();e.client.config.clientId='999999999999999999';assert.equal((await e.client.load()).signedIn,false)})
test('valid cached profile avoids all network traffic',async()=>{const e=env();e.map.set(KEYS.cache,JSON.stringify(snapshot()));assert.equal((await e.client.load()).notice,'');assert.equal(e.calls.length,0)})
test('successful fetch uses Bearer only on fixed Discord API routes',async()=>{const e=env([response(200,user),response(200,connections)]);const m=await e.client.load();assert.equal(m.snapshot.connections.length,1);assert.equal(e.calls.length,2);for(const c of e.calls){assert.ok(c.url.startsWith('https://discord.com/api/v10/users/@me'));assert.equal(c.init.headers.Authorization,'Bearer fixture-access')}})
test('cache strips email, nested integrations, private entries',async()=>{const e=env([response(200,user),response(200,connections)]);await e.client.load();const c=e.map.get(KEYS.cache);assert.ok(!/email|integrations|private|revoked"/.test(c.replace('"revoked":false','')));assert.ok(!c.includes('fixture-access'))})
test('background extension never rotates refresh token',async()=>{const e=env();e.client.saveSession({...e.session,expiresAt:0});e.map.set(KEYS.cache,JSON.stringify(snapshot()));const m=await e.client.load(false,true);assert.equal(m.notice,'打开脚本续期');assert.equal(e.calls.length,0)})
test('foreground refresh is form encoded without client secret',async()=>{const e=env([response(200,{access_token:'new-access',refresh_token:'rotated-refresh',expires_in:3600,token_type:'Bearer',scope:SCOPES}),response(200,user),response(200,connections)]);e.client.saveSession({...e.session,expiresAt:0});await e.client.load(true,true);const p=new URLSearchParams(e.calls[0].init.body);assert.equal(p.get('grant_type'),'refresh_token');assert.equal(p.get('client_id'),config.clientId);assert.equal(p.get('client_secret'),null);assert.equal(e.client.session().refreshToken,'rotated-refresh')})
test('missing refresh rotation field preserves old refresh token',async()=>{const e=env([response(200,{access_token:'new',expires_in:3600,token_type:'Bearer'}),response(200,user),response(200,[])]);e.client.saveSession({...e.session,expiresAt:0});await e.client.load(true,true);assert.equal(e.client.session().refreshToken,e.session.refreshToken)})
test('401 marks access expired and does not erase refresh recovery',async()=>{const e=env([response(401,{token:'never-show'})]);const m=await e.client.load();assert.equal(e.client.session().expiresAt,0);assert.equal(e.client.session().refreshToken,'fixture-refresh');assert.ok(!m.notice.includes('never-show'))})
test('network error preserves cached data',async()=>{const e=env([Error('fixture-secret-error')]);e.map.set(KEYS.cache,JSON.stringify(snapshot()));const m=await e.client.load(true,true);assert.equal(m.snapshot.user.id,user.id);assert.ok(!m.notice.includes('fixture-secret'))})
test('429 respects retry-after and retains old profile',async()=>{const e=env([response(429,{retry_after:7200})]);e.map.set(KEYS.cache,JSON.stringify(snapshot()));const m=await e.client.load(true,true);assert.ok(m.notice.includes('限流'));assert.equal(m.snapshot.nextFetchAt,10000000+7200000);await e.client.load();assert.equal(e.calls.length,1)})
test('incomplete connection fetch never replaces complete cache',async()=>{const e=env([response(200,user),response(503,{})]);e.map.set(KEYS.cache,JSON.stringify(snapshot()));const before=e.map.get(KEYS.cache);await e.client.load(true,true);assert.equal(e.map.get(KEYS.cache),before)})
test('invalid profile fails safely',async()=>{const e=env([response(200,{id:'not-an-id'})]);assert.equal((await e.client.load()).snapshot,null);assert.equal(e.calls.length,1)})
test('single instance coalesces concurrent refreshes',async()=>{const e=env([response(200,user),response(200,connections)]);await Promise.all([e.client.load(),e.client.load(),e.client.load()]);assert.equal(e.calls.length,2)})
test('logout deletes local authorization and profile',()=>{const e=env();e.map.set(KEYS.cache,JSON.stringify(snapshot()));e.client.logout();assert.equal(e.map.size,0)})
test('privacy disable purges private names from existing cache',()=>{const e=env();e.map.set(KEYS.cache,JSON.stringify({...snapshot(),connections}));e.client.trimPrivate();assert.ok(!e.map.get(KEYS.cache).includes('private'))})
test('raw exceptions never reach human error messages',()=>{assert.ok(!safeMessage(Error('fixture-access')).includes('fixture-access'));assert.ok(!safeMessage(new SafeError('auth')).includes('fixture'))})
test('malformed JSON cache does not crash',async()=>{const e=env([response(200,user),response(200,[])]);e.map.set(KEYS.cache,'not-json');assert.equal((await e.client.load()).snapshot.user.id,user.id)})
test('helpers use safe URLs, exact encoding and no fake online status',()=>{assert.equal(avatarURL({...user,avatar:'../../bad'}),null);assert.equal(handle({...user,discriminator:'0'}),'@tester');assert.equal(form({a:'x&y z'}),'a=x%26y%20z');assert.match(joined(user.id),/^\d{4}\.\d{2}$/)})
test('account age is whole calendar months in Chinese',()=>{
  const snowflake=(ts)=>((BigInt(ts)-1420070400000n)<<22n).toString()
  const start=Date.UTC(2020,0,15)
  assert.equal(accountAge(snowflake(start),Date.UTC(2026,0,15)),'6 年')
  assert.equal(accountAge(snowflake(start),Date.UTC(2026,0,14)),'5 年 11 个月')
  assert.equal(accountAge(snowflake(Date.UTC(2025,5,1)),Date.UTC(2025,7,1)),'2 个月')
  assert.equal(accountAge(snowflake(Date.UTC(2025,5,1)),Date.UTC(2025,5,10)),'不足 1 个月')
  assert.equal(accountAge('invalid',Date.now()),'—')
})
test('connection age uses only public timestamps',()=>{
  const snowflake=((BigInt(Date.UTC(2020,4,1))-1288834974657n)<<22n).toString()
  assert.match(connectionAge({id:snowflake,name:'x',type:'twitter',verified:true,visibility:1},Date.UTC(2026,4,1)),/^6 年$/)
  assert.equal(connectionAge({id:'abc',name:'spotify-user',type:'spotify',verified:true,visibility:1},Date.UTC(2026,4,1)),'')
  assert.equal(connectionAge({id:'1',name:'gh',type:'github',verified:true,visibility:1,since:Date.UTC(2018,0,1)},Date.UTC(2026,0,1)),'8 年')
})
test('selected connections preserve a stable order and ignore stale keys',()=>{
  const chosen=chooseConnections(connections,['github:2','missing:9','steam:1'])
  assert.deepEqual(chosen.map(c=>c.name),['private','public'])
  assert.equal(chooseConnections(connections,null).length,3)
  assert.equal(chooseConnections(connections,[]).length,0)
})

test('Steam public XML date text is parsed, not treated as a number',()=>{
  assert.equal(parseSteamSince('<profile><memberSince>July 17, 2008</memberSince></profile>',Date.UTC(2026,0,1)),Date.UTC(2008,6,17))
  assert.equal(parseSteamSince('<memberSince>1607731200</memberSince>',Date.UTC(2026,0,1)),1607731200000)
  assert.equal(parseSteamSince('<profile><privacyState>friendsonly</privacyState></profile>',Date.now()),null)
  assert.equal(parseSteamSince('<memberSince>999</memberSince>',Date.now()),null)
})

test('language tags resolve to the four supported languages',()=>{
  const i18n=require('./build/i18n/index.js')
  assert.equal(i18n.tagToLang('zh-Hans-CN'),'zh-Hans')
  assert.equal(i18n.tagToLang('zh-CN'),'zh-Hans')
  assert.equal(i18n.tagToLang('zh-Hant-TW'),'zh-Hant')
  assert.equal(i18n.tagToLang('zh-HK'),'zh-Hant')
  assert.equal(i18n.tagToLang('ja-JP'),'ja')
  assert.equal(i18n.tagToLang('en-US'),'en')
  assert.equal(i18n.tagToLang('fr-FR'),null)
})
test('manual language switch translates UI and age strings',()=>{
  const i18n=require('./build/i18n/index.js')
  const before=i18n.getLang()
  i18n.setLang('en')
  assert.equal(i18n.t('appTitle'),'Digital Identity')
  assert.match(accountAge('80351110224678912',Date.UTC(2026,0,1)),/^\d+ yr( \d+ mo)?$/)
  assert.equal(i18n.t('remaining',{n:4}),'View 4 more ›')
  i18n.setLang('zh-Hant')
  assert.equal(i18n.t('appTitle'),'數位身分')
  i18n.setLang('ja')
  assert.equal(i18n.t('appTitle'),'デジタルID')
  i18n.setLang('zh-Hans')
  assert.equal(i18n.t('appTitle'),'数字身份')
  i18n.setLang(before)
})
