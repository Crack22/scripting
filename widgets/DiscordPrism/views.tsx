import { VStack, HStack, ZStack, Text, Image, Spacer, Circle, RoundedRectangle } from 'scripting'
import { Snapshot, displayName, handle, joined, service } from './core'
export const COLORS = {text:'#F4F2FF',sub:'#B8B2D5',violet:'#B7A3FF',cyan:'#71E8FF'}
const cardGradient = {
  gradient:[{color:'#271F50',location:0},{color:'#15132C',location:0.48},{color:'#0B1E2C',location:1}],
  startPoint:{x:0,y:0},endPoint:{x:1,y:1}
}
const ringGradient = {
  gradient:[{color:'#D8A8FF',location:0},{color:'#8578FF',location:0.5},{color:'#6DE6FF',location:1}],
  startPoint:{x:0,y:0},endPoint:{x:1,y:1}
}
export function Avatar({name,image,size}:{name:string; image:UIImage|null; size:number}) {
  return <ZStack frame={{width:size+6,height:size+6}}>
    <Circle fill={ringGradient} shadow={{color:'rgba(139,111,255,0.5)',radius:9}}/>
    <Circle fill="#17152E" frame={{width:size+1,height:size+1}}/>
    {image
      ? <Image image={image} resizable scaleToFill frame={{width:size-3,height:size-3}} clipShape="circle"/>
      : <Text font={size*0.38} fontWeight="bold" foregroundStyle="#E2DBFF">{name.slice(0,2).toUpperCase()}</Text>}
  </ZStack>
}
function Header({demo}:{demo:boolean}) {
  return <HStack spacing={5}>
    <Image systemName="sparkle" font={10} foregroundStyle={COLORS.cyan}/>
    <Text font={9} fontWeight="bold" kerning={2} foregroundStyle={COLORS.sub}>DISCORD / PRISM</Text>
    <Spacer/>
    {demo ? <Text font={8} fontWeight="bold" foregroundStyle="#FFD18A">DEMO</Text> : <Image systemName="shield.lefthalf.filled" font={10} foregroundStyle={COLORS.violet}/>}
  </HStack>
}
function ConnectionRow({connection,compact=false}:{connection:Snapshot['connections'][number];compact?:boolean}) {
  const [title,symbol,tint] = service(connection.type)
  return <HStack spacing={8} padding={{vertical:compact?5:7,horizontal:9}}
    background="rgba(255,255,255,0.055)" clipShape={{type:'rect',cornerRadius:10}}>
    <Image systemName={symbol} font={compact?11:13} foregroundStyle={tint} frame={{width:18}}/>
    <VStack alignment="leading" spacing={1}>
      {!compact ? <Text font={8} fontWeight="semibold" foregroundStyle={tint}>{title.toUpperCase()}</Text> : null}
      <Text font={compact?10:12} fontWeight="medium" foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.7}>{compact ? `${title} · ${connection.name}` : connection.name}</Text>
    </VStack>
    <Spacer minLength={1}/>
    {connection.visibility !== 1 ? <Image systemName="lock.fill" font={8} foregroundStyle={COLORS.sub}/> : null}
    {connection.verified ? <Image systemName="checkmark.seal.fill" font={9} foregroundStyle={tint}/> : null}
  </HStack>
}
function Footer({snapshot,notice,demo}:{snapshot:Snapshot|null;notice:string;demo:boolean}) {
  const time = snapshot ? new Date(snapshot.updatedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}) : ''
  return <HStack spacing={3}>
    <Circle fill={notice?'#FFCB85':COLORS.cyan} frame={{width:4,height:4}}/>
    <Text font={8} foregroundStyle={notice?'#FFD49C':COLORS.sub} lineLimit={1}>{demo?'演示数据 · 非真实账号':notice || `资料同步 ${time}`}</Text>
    <Spacer minLength={0}/>
    <Image systemName="arrow.up.right" font={8} foregroundStyle={COLORS.violet}/>
  </HStack>
}
export function PrismCard({snapshot,notice='',image=null,family='systemMedium',demo=false}:{
  snapshot:Snapshot|null;notice?:string;image?:UIImage|null;family?:string;demo?:boolean
}) {
  const small=family==='systemSmall', large=family==='systemLarge'
  const user=snapshot?.user, connections=snapshot?.connections || []
  const name=user?displayName(user):'Your Discord'
  const limit=small?0:large?5:2
  return <VStack alignment="leading" spacing={large?13:8} padding={small?13:15}
    frame={{maxWidth:'infinity',maxHeight:'infinity'}} widgetBackground={cardGradient}>
    <Header demo={demo}/>
    {!user ? <VStack alignment="leading" spacing={8}>
      <Image systemName="person.crop.circle.badge.checkmark" font={34} foregroundStyle={COLORS.violet}/>
      <Text font={small?18:23} fontWeight="bold" foregroundStyle={COLORS.text}>Your digital identity.</Text>
      <Text font={11} foregroundStyle={COLORS.sub}>点击登录 · 连接你的数字世界</Text>
    </VStack> : small ? <VStack alignment="leading" spacing={5}>
      <Avatar name={name} image={image} size={42}/>
      <Text font={17} fontWeight="bold" foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.65}>{name}</Text>
      <Text font={9} foregroundStyle={COLORS.sub} lineLimit={1}>{handle(user)}</Text>
      <HStack spacing={4}>
        <Image systemName="link" font={9} foregroundStyle={COLORS.cyan}/>
        <Text font={9} foregroundStyle={COLORS.cyan}>{connections.length} 个关联账号</Text>
      </HStack>
    </VStack> : <HStack alignment="top" spacing={13}>
      <VStack alignment="leading" spacing={7} frame={{maxWidth:'infinity'}}>
        <HStack spacing={9}>
          <Avatar name={name} image={image} size={large?57:45}/>
          {large ? <VStack alignment="leading" spacing={3}>
            <Text font={23} fontWeight="bold" foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.65}>{name}</Text>
            <Text font={11} foregroundStyle={COLORS.sub} lineLimit={1}>{handle(user)}</Text>
          </VStack> : null}
        </HStack>
        {!large ? <VStack alignment="leading" spacing={3}>
          <Text font={19} fontWeight="bold" foregroundStyle={COLORS.text} lineLimit={1} minScaleFactor={0.6}>{name}</Text>
          <Text font={10} foregroundStyle={COLORS.sub} lineLimit={1}>{handle(user)}</Text>
        </VStack> : null}
        {large ? <HStack spacing={6}>
          <Text font={9} foregroundStyle={COLORS.violet}>SINCE {joined(user.id)}</Text>
          <Spacer/>
          {user.primary_guild?.identity_enabled && user.primary_guild.tag ? <Text font={9} foregroundStyle={COLORS.cyan}>{user.primary_guild.tag}</Text> : null}
          {user.mfa_enabled ? <Image systemName="lock.shield.fill" font={10} foregroundStyle={COLORS.cyan}/> : null}
        </HStack> : null}
      </VStack>
      {!large ? <VStack alignment="leading" spacing={5} frame={{width:140}}>
        <Text font={8} fontWeight="bold" kerning={1} foregroundStyle={COLORS.sub}>CONNECTIONS / {connections.length}</Text>
        {connections.slice(0,limit).map(c=><ConnectionRow connection={c} compact/>)}
        {connections.length===0 ? <Text font={10} foregroundStyle={COLORS.sub}>暂无公开关联账号</Text> : null}
        {connections.length>limit ? <Text font={8} foregroundStyle={COLORS.violet}>+{connections.length-limit} MORE · 点击查看</Text> : null}
      </VStack> : null}
    </HStack>}
    {large && user ? <VStack alignment="leading" spacing={5}>
      <HStack><Text font={9} fontWeight="bold" kerning={1} foregroundStyle={COLORS.sub}>CONNECTED WORLDS</Text><Spacer/><Text font={10} foregroundStyle={COLORS.cyan}>{connections.length}</Text></HStack>
      {connections.slice(0,limit).map(c=><ConnectionRow connection={c} compact/>)}
      {connections.length===0 ? <Text font={12} foregroundStyle={COLORS.sub}>尚无公开的关联账号</Text> : null}
      {connections.length>limit ? <Text font={9} foregroundStyle={COLORS.violet}>另有 {connections.length-limit} 个 · 点击查看全部</Text> : null}
    </VStack> : null}
    <Spacer minLength={0}/>
    <Footer snapshot={snapshot} notice={notice} demo={demo}/>
  </VStack>
}
