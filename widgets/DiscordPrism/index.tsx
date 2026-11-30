import { VStack, HStack, Text, Image, Spacer, Button, TextField, Toggle, ScrollView, NavigationStack, Navigation, Script, Widget, Dialog, useState } from 'scripting'
import { Config, Model, Snapshot, SafeError, safeMessage, validClientId, visibleConnections, service } from './core'
import { client, config, saveConfig, login, logout, cachedAvatar, updateAvatar, callbackURL, DEMO } from './native'
import { PrismCard } from './views'

const BG = '#15132C', SUB = '#B8B2D5', CYAN = '#71E8FF'
type Family = 'systemSmall' | 'systemMedium' | 'systemLarge'
function filtered(snapshot: Snapshot | null, c: Config): Snapshot | null {
  return snapshot ? {...snapshot, connections:visibleConnections(snapshot.connections, c.showPrivate)} : null
}
// Synchronous recovery is intentional: never issue another network request after a partial logout/login.
function localModel(c: Config): Model {
  const api = client(c), session = api.session()
  const signedIn = !!session && session.clientId === c.clientId
  return {signedIn, snapshot:signedIn ? api.cache() : null, notice:''}
}
function persist(c: Config) {
  saveConfig(c)
  const stored = config()
  if (stored.clientId !== c.clientId || stored.showPrivate !== c.showPrivate) throw new SafeError('storage')
}

function App({initial}:{initial:Config}) {
  const dismiss = Navigation.useDismiss()
  const [c, setC] = useState(initial)
  const [id, setId] = useState(initial.clientId)
  const [model, setModel] = useState<Model>({signedIn:false, snapshot:null, notice:''})
  const [image, setImage] = useState<UIImage | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [settings, setSettings] = useState(!validClientId(initial.clientId))
  const [family, setFamily] = useState<Family>('systemLarge')
  // A stable synchronous latch prevents rapid taps before the next state render.
  const [gate] = useState({locked:false, started:false, c:initial, hidePrivate:!initial.showPrivate})
  const redirect = callbackURL()

  function publish(m: Model, current: Config) {
    const next = {...m, snapshot:m.signedIn ? filtered(m.snapshot, current) : null}
    setModel(next)
    setImage(cachedAvatar(next.snapshot))
  }
  function recover() {
    const stored = config()
    // A failed privacy-cache purge must not redisplay the data just hidden by the user.
    const current = {...stored, showPrivate:stored.showPrivate && !gate.hidePrivate}
    gate.c = current
    setC(current)
    publish(localModel(current), current)
  }
  async function run(label: string, action: () => Promise<void>) {
    if (gate.locked) return
    gate.locked = true
    setBusy(label); setError(''); setInfo('')
    try { await action() }
    catch (e) {
      try { recover() } catch { setModel({signedIn:false, snapshot:null, notice:''}); setImage(null) }
      setError(safeMessage(e))
    } finally { gate.locked = false; setBusy('') }
  }
  async function refresh(current: Config, force: boolean) {
    const m = await client(current).load(true, force)
    publish(m, current) // Publish the profile immediately, without waiting for its optional image.
    await updateAvatar(m.snapshot)
    setImage(cachedAvatar(m.snapshot))
    Widget.reloadAll()
  }
  function start() {
    if (gate.started) return
    gate.started = true
    void run('正在读取资料…', async () => {
      recover()
      // Remove any legacy private cache on startup when privacy is off.
      if (!gate.c.showPrivate) client(gate.c).trimPrivate()
      await refresh(gate.c, false)
    })
  }
  function togglePrivacy(value: boolean) {
    void run(value ? '正在读取关联账号…' : '正在隐藏并清理隐私账号…', async () => {
      const next = {...gate.c, showPrivate:value}
      if (!value) {
        gate.hidePrivate = true
        setC(next)
        setModel({...model, snapshot:filtered(model.snapshot, next)})
      }
      persist(next)
      gate.c = next; gate.hidePrivate = !value; setC(next)
      if (!value) {
        client(next).trimPrivate()
        publish(localModel(next), next)
        Widget.reloadAll()
        setInfo('隐私账号已隐藏，缓存已清理。')
      } else {
        await refresh(next, true)
        setInfo('已明确允许显示非公开账号；小组件也将显示，请留意屏幕隐私。')
      }
    })
  }
  function save(authorize: boolean) {
    void run(authorize ? '等待 Discord 授权…' : '正在保存设置…', async () => {
      const next = {...gate.c, clientId:id.trim()}
      if (!validClientId(next.clientId)) throw new SafeError('config')
      // An active account cannot be silently reassigned to a different application.
      const session = client(gate.c).session()
      if (session && next.clientId !== session.clientId) {
        setError('请先退出当前账号，再修改 Application ID。')
        return
      }
      if (authorize) {
        const m = await login(next)
        gate.c = config(); setC(gate.c); setId(gate.c.clientId)
        publish(m, gate.c)
        setInfo(m.snapshot ? '已授权，资料已更新。' : '已授权，资料尚未同步，请刷新重试。')
        setSettings(false)
      } else {
        persist(next)
        gate.c = next; setC(next); setId(next.clientId)
        if (!next.showPrivate) client(next).trimPrivate()
        publish(localModel(next), next)
        Widget.reloadAll()
        setInfo('设置已保存；点击「登录 Discord（测试版）」继续。')
      }
    })
  }
  function signOut() {
    void run('等待退出确认…', async () => {
      const confirmed = await Dialog.confirm({title:'退出 Discord？', message:'将清除本机授权、资料缓存和头像。不会解除 Discord 服务器端授权；可在 Discord「用户设置 → 已授权的应用」撤销。', confirmLabel:'退出并清除', cancelLabel:'取消'})
      if (!confirmed) return
      setBusy('正在退出并清理…')
      await logout()
      publish(localModel(gate.c), gate.c)
      setInfo('已退出并清除本机资料。')
    })
  }

  const demo = !model.signedIn
  const snapshot = demo ? DEMO : filtered(model.snapshot, c)
  const connections = snapshot?.connections || []
  const height = family === 'systemLarge' ? 360 : family === 'systemSmall' ? 180 : 190
  return <NavigationStack preferredColorScheme="dark">
    <ScrollView background={BG} scrollDismissesKeyboard="interactively" onAppear={start}>
      <VStack alignment="leading" spacing={18} padding={18} foregroundStyle="#F4F2FF" navigationTitle="Discord Prism">
        <HStack>
          <VStack alignment="leading" spacing={4}>
            <Text font={25} fontWeight="bold">YOUR DIGITAL IDENTITY</Text>
            <Text font={12} foregroundStyle={CYAN}>DISCORD / PRISM · 登录测试版</Text>
          </VStack>
          <Spacer/>
          <Button title="关闭" disabled={!!busy} action={() => { if (!gate.locked) dismiss() }}/>
        </HStack>
        <Text font={12} foregroundStyle={SUB}>{demo ? '未登录 · 下方为 DEMO 演示数据，不是你的真实账号。' : model.snapshot ? '已关联 Discord · 下方可查看全部账号' : '已授权 · 资料尚未同步，请刷新或重新授权。'}</Text>
        {busy ? <Text font={13} foregroundStyle={CYAN}>{busy}</Text> : null}
        {error ? <Text font={13} foregroundStyle="#FFB5B5">{error}</Text> : null}
        {model.notice && model.signedIn ? <Text font={13} foregroundStyle="#FFD18A">{model.notice} · 当前保留可用的上次资料</Text> : null}
        {info ? <Text font={12} foregroundStyle={CYAN}>{info}</Text> : null}
        <HStack spacing={12}>
          <Button title="小" disabled={!!busy} action={() => setFamily('systemSmall')}/>
          <Button title="中" disabled={!!busy} action={() => setFamily('systemMedium')}/>
          <Button title="大" disabled={!!busy} action={() => setFamily('systemLarge')}/>
          <Text font={11} foregroundStyle={SUB}>App 内卡片布局预览</Text>
        </HStack>
        <VStack frame={{width:family === 'systemSmall' ? 180 : undefined, height, maxWidth:family === 'systemSmall' ? undefined : 'infinity'}} background={BG} clipShape={{type:'rect',cornerRadius:22}}>
          <PrismCard snapshot={snapshot} notice={model.notice} image={demo ? null : image} family={family} demo={demo}/>
        </VStack>
        <HStack spacing={12}>
          {model.signedIn ? <Button title="刷新资料" disabled={!!busy} action={() => { void run('正在刷新资料…', () => refresh(gate.c, true)) }}/> : <Button title="登录 Discord（测试版）" disabled={!!busy} action={() => { if (!gate.locked) { if (validClientId(gate.c.clientId)) save(true); else setSettings(true) } }}/>}
          <Button title={settings ? '收起设置' : '登录设置'} disabled={!!busy} action={() => { if (!gate.locked) setSettings(!settings) }}/>
          {model.signedIn ? <Button title="退出" disabled={!!busy} action={signOut}/> : null}
        </HStack>
        {model.signedIn ? <Button title="重新授权（测试版）" disabled={!!busy} action={() => save(true)}/> : null}
        {settings ? <VStack alignment="leading" spacing={14} padding={16} background="#211D3C" clipShape={{type:'rect',cornerRadius:16}}>
          <Text font={20} fontWeight="bold">三步连接 Discord</Text>
          <Text font={13}>1 · 创建应用，只需 Application ID</Text>
          <Button title="打开 Discord Developer Portal ↗" disabled={!!busy} action={() => { void run('正在打开开发者门户…', async () => {
            const opened = await Safari.openURL('https://discord.com/developers/applications')
            if (!opened) { setError('无法打开浏览器，请稍后重试。'); return }
            setInfo('在门户创建应用，复制 General Information 中的 Application ID。')
          }) }}/>
          <TextField title="Application ID" value={id} onChanged={setId} prompt="16–22 位数字" keyboardType="numberPad" textFieldStyle="roundedBorder" disabled={!!busy || model.signedIn}/>
          {model.signedIn ? <Text font={11} foregroundStyle={SUB}>修改 Application ID 前请先退出。重新授权将以当前应用登录。</Text> : null}
          <Text font={13}>2 · 在应用 OAuth2 → Redirects 添加以下回调</Text>
          <VStack alignment="leading" spacing={8} padding={12} background={BG} clipShape={{type:'rect',cornerRadius:10}}>
            <Text font={13} foregroundStyle={CYAN}>{redirect}</Text>
            <Button title="复制完整回调 URL" disabled={!!busy} action={() => { void run('正在复制回调…', async () => { await Pasteboard.setString(redirect); setInfo('回调 URL 已复制，请原样粘贴并保存。') }) }}/>
          </VStack>
          <Text font={11} foregroundStyle={SUB}>必须与上方地址逐字一致；重命名脚本后需重新配置回调。若门户拒绝该回调格式，请停止并等待兼容性验收。</Text>
          <Text font={13}>3 · 保存并打开 Discord，确认只读授权</Text>
          <HStack spacing={12}>
            <Button title="保存设置" disabled={!!busy} action={() => save(false)}/>
            <Button title="保存并授权（测试版）" disabled={!!busy} action={() => save(true)}/>
          </HStack>
          <Toggle title="显示非公开关联账号（含小组件）" value={c.showPrivate} onChanged={togglePrivacy} disabled={!!busy}/>
          <Text font={11} foregroundStyle={SUB}>默认关闭；开启是明确同意显示 Discord 标记为非公开的关联账号。关闭会立即隐藏并清理本地缓存；这不会更改 Discord 的隐私设置。</Text>
        </VStack> : null}
        <VStack alignment="leading" spacing={10}>
          <Text font={19} fontWeight="bold">{demo ? 'DEMO 关联账号' : '全部关联账号'} · {connections.length}</Text>
          <Text font={11} foregroundStyle={SUB}>{c.showPrivate ? '包含你明确允许展示的非公开账号；锁图标表示非公开。' : '仅显示公开关联账号，不展示隐藏数量或名称。'}</Text>
          {connections.map((connection, index) => {
            const [name, symbol, tint] = service(connection.type)
            return <HStack key={`${connection.type}:${connection.id}:${index}`} spacing={12} padding={12} background="#211D3C" clipShape={{type:'rect',cornerRadius:12}}>
              <Image systemName={symbol} foregroundStyle={tint} font={19} frame={{width:24}}/>
              <VStack alignment="leading" spacing={4}>
                <Text font={11} foregroundStyle={tint}>{name}</Text>
                <Text font={15}>{connection.name}</Text>
                <Text font={10} foregroundStyle={SUB}>{connection.visibility === 1 ? '公开' : '非公开'} · {connection.verified ? '已验证' : '未验证'}</Text>
              </VStack>
              <Spacer minLength={0}/>
              {connection.visibility !== 1 ? <Image systemName="lock.fill" foregroundStyle="#FFD18A"/> : null}
              {connection.verified ? <Image systemName="checkmark.seal.fill" foregroundStyle={tint}/> : null}
            </HStack>
          })}
          {!connections.length ? <Text font={13} foregroundStyle={SUB}>{model.snapshot ? (c.showPrivate ? '暂无可显示的关联账号。' : '暂无公开关联账号；可以在 Discord 中管理 Connections。') : '资料尚未获取成功，请稍后刷新。'}</Text> : null}
        </VStack>
        <VStack alignment="leading" spacing={8} padding={14} background="#211D3C" clipShape={{type:'rect',cornerRadius:14}}>
          <Text font={14} fontWeight="semibold" foregroundStyle="#FFD18A">安全提示 · OAuth 登录测试版，需真机验收</Text>
          <Text font={12} foregroundStyle={SUB}>只需 Application ID。不要粘贴用户 Token、Bot Token 或 Client Secret。授权范围仅 identify 与 connections，不读取消息、邮箱或服务器成员。</Text>
          <Text font={12} foregroundStyle={SUB}>凭据由原生层保存在本机 Keychain。PKCE 的空 secret 兼容性及 Discord 回调尚未真机验证；失败时请勿提供 secret 绕过。此列表是已关联的平台账号，不是 Discord 已授权应用列表。</Text>
          <Text font={11} foregroundStyle={SUB}>隐私账号可能显示在主屏幕上；系统预览、组件裁切和刷新节奏以真机 WidgetKit 为准。</Text>
        </VStack>
      </VStack>
    </ScrollView>
  </NavigationStack>
}

async function main() {
  try {
    await Navigation.present({element:<App initial={config()}/>})
  } catch (e) {
    await Dialog.alert({title:'Discord Prism', message:safeMessage(e)})
  } finally { Script.exit() }
}
void main()
