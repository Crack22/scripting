# Scripting 小组件

适用于 iPhone 主屏幕，支持小、中、大三种尺寸。

## <img src="docs/icons/prism.svg" width="24" height="24" alt=""> Discord Prism

展示 Discord 头像、昵称和注册时长，自选要显示的 Steam、GitHub 等关联账号。

**[一键导入][dp-import]**　[真机预览][dp-site]　[下载 ZIP][dp-zip]　[源码](widgets/DiscordPrism/)

## <img src="docs/icons/ldstatus.svg" width="24" height="24" alt=""> LDStatus

查看 Linux.do 信任等级和升级进度，六款等级徽章可选。中号默认只显示未完成项，也可在 Scripting 中自选 1–6 项。

**[一键导入][ld-import]**　[真机预览][ld-site]　[下载 ZIP][ld-zip]　[源码](widgets/LDStatus/)

## <img src="docs/icons/pulse.svg" width="24" height="24" alt=""> GitHub Pulse

把 GitHub 的今日提交、连续天数、一年贡献热力图和 Star 总数放进主屏幕，点组件直达同步页。

**[一键导入][gp-import]**　[真机预览][gp-site]　[下载 ZIP][gp-zip]　[源码](widgets/GitHubPulse/)

## <img src="docs/icons/steam.svg" width="24" height="24" alt=""> Steam Pulse

把 Steam 的近两周时长、最近在玩和愿望单打折提醒放进主屏幕，深浅双主题，Web API key 可选。

**[一键导入][sp-import]**　[官网][sp-site]　[下载 ZIP][sp-zip]　[源码](widgets/SteamPulse/)

## <img src="docs/icons/statusmetro.svg" width="24" height="24" alt=""> StatusMetro

把 OpenAI、Anthropic、Cursor、Mistral、GitHub、Cloudflare、Vercel、npm、Discord 的运行状态画成一张地铁线路图，深浅双主题，简／繁／英／日四语言。

**[一键导入][sm-import]**　[官网][sm-site]　[下载 ZIP][sm-zip]　[源码](widgets/StatusMetro/)

## <img src="docs/icons/trainboard.svg" width="24" height="24" alt=""> TrainBoard

12306 余票大屏：小号显示下一趟车的发车倒计时，中号三趟翻牌行，大号完整站台屏（时钟、多行车次、席别与余票）。深浅双主题，简／繁／英／日四语言，不登录不下单。

**[一键导入][tb-import]**　[官网][tb-site]　[下载 ZIP][tb-zip]　[源码](widgets/TrainBoard/)

## <img src="docs/icons/netecg.svg" width="24" height="24" alt=""> NetECG

把手机 / Mac 整机上传 / 下载做成医院监护仪式的心电图：每次采样是一个心跳，下载向上、上传向下，速度越高心跳越猛。三尺寸组件、锁屏实时活动（iOS）、Loon 桥接与高速提醒，深浅双主题；0.1.2 起支持 Scripting for Mac。

**[一键导入][ne-import]**　[官网][ne-site]　[下载 ZIP][ne-zip]　[源码](widgets/NetECG/)

## <img src="docs/icons/tickertape.svg" width="24" height="24" alt=""> TickerTape

证券行情 LED 屏：A股/港股/美股自选行情，小号大数字、中号 3 标的、大号指数条+6 标的。深色 LED 大屏 / 浅色纸质交割单，红涨绿跌可切，简/繁/英/日四语言。

**[一键导入][tt-import]**　[下载 ZIP][tt-zip]　[源码](widgets/TickerTape/)

## <img src="docs/icons/flipcal.svg" width="24" height="24" alt=""> FlipCal

撕历 · 倒数日与节假日：今天与农历、下一个法定假期倒计时与调休提醒、自定义倒数日与发薪日。深色黑胶翻页钟，浅色红头撕历纸，简／繁／英／日四语言；节假日按年缓存，组件不联网。

**[一键导入][fc-import]**　[官网][fc-site]　[下载 ZIP][fc-zip]　[源码](widgets/FlipCal/)

## <img src="docs/icons/skydeck.svg" width="24" height="24" alt=""> SkyDeck

天象台：带月海/环形山细节的月相盘、日出日落与晨昏暮光、月出月落、流星雨年度表、沿海潮汐、今晚云量与可解释的观星指数，另有日落倒计时实时活动。天文全部本地计算、离线可用，云量与潮汐走 Open-Meteo 免费接口。三尺寸，深蓝星盘 / 纸质天文历双主题，简／繁／英／日四语言。

**[一键导入][sd-import]**　[官网][sd-site]　[下载 ZIP][sd-zip]　[源码](widgets/SkyDeck/)

---

<details>
<summary><strong>首次安装与设置</strong></summary>

1. 在 iPhone 上安装 **Scripting**（不是 Scriptable），点上方「一键导入」。
2. 在 Scripting 中运行一次脚本：
   - **Discord Prism**：按提示创建 Discord 应用，填写 Application ID 并授权。
   - **LDStatus**：登录 Linux.do，等升级指标出现后关闭登录窗口。之后点组件进入同步页，默认打开时刷新，前台每 20 分钟刷新一次。
   - **GitHub Pulse**：填 GitHub 用户名并同步一次；想更准确可填只读 Token。之后点组件进入同步页。
   - **Steam Pulse**：填 SteamID64 / 自定义 ID / 主页链接同步一次；想显示每款游戏的两周时长再填 Web API key（可选）。
   - **StatusMetro**：点右上角「刷新」同步一次（首次进入没有快照会自动同步）。组件只显示上次同步的快照，数据来自各家 statuspage.io 公开接口，无需 key。
   - **TrainBoard**：填出发站 / 到达站 / 日期（如「北京南」「上海虹桥」或电报码 VNP / AOH），点「同步余票」。组件只显示上次同步的快照，数据来自 12306 公开余票接口，不登录、不查个人信息、不下单。
   - **NetECG**：点「开始监测」即可（内置 Python 读 getifaddrs 网卡计数，统计整机流量，无需 VPN / 授权）；组件显示最后快照，实时看主页面或打开「锁屏实时活动」。Loon 联动可选：从 [loon-plugins](https://github.com/Crack22/loon-plugins/tree/main/loon-netecg) 导入 `loon-netecg/NetECG.plugin` 并保持页面打开；页面里可选要跟随的 Loon 策略组（全球策略 / 节点选择 / 油管视频…），切换节点后 15 秒内页面和大号组件跟着变。
   - **TickerTape**：打开脚本点「刷新行情」同步一次（首次进入无快照会自动同步），自选代码 6 位自动识别沪深、4–5 位港股、字母美股。组件只显示上次同步的快照，数据来自东方财富公开接口，无需 key。行情有延时，仅供看盘，不构成投资建议。
   - **FlipCal**：打开主脚本一次会自动拉取法定节假日数据并缓存；添加你的倒数日、设置发薪日即可。组件只读本地缓存，不联网。
   - **SkyDeck**：点「使用当前位置」读取设备定位（需定位权限，位置只存本地），或搜城市名选候选、直接填经纬度（没设置默认北京）；换城市后自动刷新组件并同步今晚云量。天文（月相/日出日落）本地计算、离线可用，组件只显示上次同步的云量快照。
3. 长按主屏幕空白处，添加 Scripting 小组件。长按组件，选「编辑小组件」，指定刚导入的脚本。

</details>

<details>
<summary><strong>更新组件</strong></summary>

手动更新时，重新点对应的「一键导入」即可。需要自动更新时，长按「下载 ZIP」复制链接，将其设为 Scripting 脚本的远程来源，设置检查间隔并开启全局自动更新。实际更新时间由 iOS 调度。

</details>

[dp-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FCrack22%2Fscripting%2Freleases%2Flatest%2Fdownload%2FDiscordPrism-latest.zip%22%5D
[dp-site]: https://crack22.github.io/scripting/
[dp-zip]: https://github.com/Crack22/scripting/releases/latest/download/DiscordPrism-latest.zip
[ld-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FLDStatus-latest.zip%22%5D
[ld-site]: https://crack22.github.io/scripting/ldstatus/
[ld-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/LDStatus-latest.zip
[gp-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FGitHubPulse-latest.zip%22%5D
[gp-site]: https://crack22.github.io/scripting/github-pulse/
[gp-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/GitHubPulse-latest.zip
[sp-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FSteamPulse-latest.zip%22%5D
[sp-site]: https://crack22.github.io/scripting/steam-pulse/
[sp-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/SteamPulse-latest.zip
[sm-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FStatusMetro-latest.zip%22%5D
[sm-site]: https://crack22.github.io/scripting/status-metro/
[sm-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/StatusMetro-latest.zip
[tb-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FTrainBoard-latest.zip%22%5D
[tb-site]: https://crack22.github.io/scripting/trainboard/
[tb-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/TrainBoard-latest.zip
[ne-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FNetECG-latest.zip%22%5D
[ne-site]: https://crack22.github.io/scripting/netecg/
[ne-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/NetECG-latest.zip
[tt-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FTickerTape-latest.zip%22%5D
[tt-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/TickerTape-latest.zip
[fc-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FFlipCal-latest.zip%22%5D
[fc-site]: https://crack22.github.io/scripting/flipcal/
[fc-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/FlipCal-latest.zip
[sd-import]: https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FSkyDeck-latest.zip%22%5D
[sd-site]: https://crack22.github.io/scripting/skydeck/
[sd-zip]: https://raw.githubusercontent.com/Crack22/scripting/main/downloads/SkyDeck-latest.zip
