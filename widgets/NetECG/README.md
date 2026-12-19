# NetECG 0.1.0

**手机流量「心电图」组件** — 用 ICU 监护仪看实时网速：每次采样是一个心跳，
**上跳（绿）= 下载 / 下行，下跳（琥珀）= 上传 / 上行**；速度越高，心跳越猛；没流量时是贴着中线的微小基线波。

- 主脚本页：实时双导联心电图 + 大号上下行读数 + 峰值 / 累计 + 数据源诊断
- 主屏幕组件：小 / 中 / 大 三种尺寸，读最新快照画 ECG
- 锁屏实时活动（可选）：锁屏 / 灵动岛显示上下行速度 + 10 秒方块迷你心电图（每秒 `activity.update`）
- Loon 联动（可选）：附带 Loon 插件，把 Loon 的运行模式 / 策略组 / 选中节点上报进来，并在网速超过阈值时发通知
- 演示模式：不读系统网卡，用合成流量预览波形与实时活动（始终带 `DEMO` 标记）

> 预览图见附件 `netecg-preview.png`（**效果示意 · 示例数据，非真机截图**）

## 文件结构

```
NetECG/
├── script.json        组件元数据
├── index.tsx          主脚本页面（开始/停止监测、数据源、Loon 联动、说明）
├── widget.tsx         主屏幕组件（small / medium / large）
├── live_activity.tsx  锁屏 / 灵动岛实时活动 UI
├── lib/
│   ├── types.ts       类型 / 偏好 / Storage 键
│   ├── format.ts      速度 / 流量 / 时间格式化
│   ├── traffic.ts     getifaddrs 计数器采样（Python ctypes）+ 速率计算
│   ├── engine.ts      采样引擎（可注入采样器与定时器）
│   ├── ecg.ts         流量心电图波形引擎（每次采样 = 一拍 P-QRS-T）
│   ├── theme.ts       深 / 浅两套配色
│   ├── render.ts      Canvas 双导联绘制
│   ├── live.ts        实时活动状态构造（方块迷你柱线）
│   ├── store.ts       Storage 读写 / 快照校验
│   └── bridge.ts      Loon 本地桥接（HttpServer）
├── loon/
│   ├── NetECG.plugin        Loon 插件（cron 每 15 秒 + network-changed）
│   └── netecg-bridge.js     Loon 桥接脚本（兼容对象参数与旧语法字符串参数）
└── README.md
```

## 安装

1. 把这个 zip（`NetECG-0.1.0.zip`）导入 Scripting App（或从脚本市场 / GitHub 一键导入）。
2. 打开 NetECG 脚本 → 点 **开始监测**。第一次会调用 Scripting 内置 Python 读一次网卡计数（无需额外授权）。
3. 长按主屏幕 → 添加 Scripting 小组件 → 编辑 → 选 **NetECG** → 选小 / 中 / 大号。
4. （可选）锁屏显示：在本页打开「锁屏实时活动」，再点「开始监测」。系统设置 → Scripting → 实时活动 需要打开。
5. （可选）Loon 联动：把 `loon/NetECG.plugin` 导入 Loon 并启用，本页保持打开即可。

## 数据从哪来？（重要）

Scripting 的 `Device.networkInterfaces()` 只给 IP 地址，**没有流量计数**。
整机流量来自 iOS 的 `getifaddrs()`：`AF_LINK` 网卡的 `ifa_data → struct if_data` 里的
`ifi_ibytes`（接收字节）和 `ifi_obytes`（发送字节）。

- Scripting 没有把 `getifaddrs` 直接暴露给 JS，所以本脚本用 Scripting 内置的 **Python（ctypes）** 读：
  `pkg/lib/traffic.ts` 里的 `PY_SAMPLE_CODE`。
- 读的是**整机所有 App** 的网卡累计字节（不是只有 Scripting），不需要 VPN、越狱或特殊权限。
- 计数器是 32 位，约 4GB 回绕一次；`wrapDelta()` 处理回绕，也把异常「归零」当成重置丢弃。
- 每次采样把前后两帧做差 ÷ 时间 = 速度（B/s）。支持 0.5 / 1 / 2 秒采样间隔；App 被挂起超过 60 秒时下一帧只重建基线，避免把平均值当网速。
- 网卡筛选：「自动」= `en* / pdp_ip* / eth* / wlan* / rmnet*`（排除 lo / utun / awdl / llw / anpi / ap / bridge，避免 VPN 隧道重复计数）；也可选 Wi‑Fi、蜂窝、全部。
- 链路类型（Wi‑Fi / 蜂窝）优先按哪类网卡真的在收发判断；没流量时用 `Device.networkInterfaces()` 的地址兜底。

> 如果真机上「测试数据源」报错或读到 0 个网卡：把报错文本和「发现网卡」列表发给开发者即可定位。

## 波形规则

- **每次采样 = 一拍**，所以 1 秒采样时正好是 60 bpm 的「心律」。
- 振幅按速度取对数映射（1KB/s 以下几乎贴地，达到参考峰值时满幅）；参考峰值 = `max(本次峰值, 窗口最大值) × 1.12`，最低 512 KB/s。
- 下载波（绿 `#3DFFB0`）向上，上传波（琥珀 `#FFB84D`）向下镜像；最新一拍带荧光，右缘有扫描头。
- 窗口：主页面 16 拍，组件小号 10 / 中号 18 / 大号 26 拍（按快照时间截取，不足左补空白拍）。
- 空数据时画中线并显示「打开 NetECG 脚本开始监测」。

## 三种显示形态

| 形态 | 刷新方式 | 说明 |
|---|---|---|
| **主脚本页面** | 每 0.5 / 1 / 2 秒（随采样） | 真正的实时：大波形 + 大读数 + 峰值/累计 + 数据源诊断 + 全部设置 |
| **主屏幕组件** | 读 Storage 快照；主页面监测时最多每 30 秒请求 `Widget.reloadAll()` | WidgetKit 会节流，桌面组件**不是逐秒实时**；过期会显示 `○ STALE / 无更新 · x 分钟前`，停止后显示 `○ PAUSED` |
| **锁屏实时活动** | 每次采样 `activity.update()`（约 1 秒） | 需要打开「锁屏实时活动」+ 开始监测（会同时开启静音音频保活）；灵动岛紧凑区显示 `↓/↑` 数值，展开/锁屏显示速度 + 10 秒方块迷你心电图 |

三尺寸组件内容：

- **小号 155×155**：`NET ECG` + 状态、大号 `↓ 速度`、双导联 ECG、`↑ 速度` + 时间、底部链路 / 数据过期提示
- **中号 329×155**：顶栏（标题 / 状态 / 链路）、左侧下载 + 上传读数、右侧 18 拍 ECG、底部峰值 · 累计 · 更新时间
- **大号 329×345**：监护仪整屏 —— 大号读数、26 拍大 ECG、峰值下载 / 峰值上传 / 本次累计、Loon 在线状态与策略节点、窗口 / 采样信息

## 设置项

| 设置 | 说明 |
|---|---|
| 网卡 | 自动 / Wi‑Fi / 蜂窝 / 全部 |
| 采样间隔 | 0.5 秒 / 1 秒 / 2 秒 |
| 演示模式 | 合成流量（和预览图同源），不调用 Python；所有显示带 `DEMO` |
| 后台保持 | `BackgroundKeeper.keepAlive()` 静音音频保活，锁屏 / 切后台后继续采样（略耗电；iOS 仍可能中断） |
| 锁屏实时活动 | 见上；需 iOS 16.2+ 且系统允许 Scripting 实时活动 |
| Loon 本地桥接 | 127.0.0.1 上的 HttpServer（默认端口 18960），只在 NetECG 主页面打开期间存在 |
| 桥接端口 | 改端口后 Loon 插件 `[Argument]` 的 `port` 要同步改 |

## Loon 联动（可选）

**Loon 本身不提供系统流量计数**（它的脚本 API 没有流量字段），所以分工是：

- 流量数据 → 始终来自 iOS 网卡计数（getifaddrs），不依赖 Loon；
- Loon 插件 → 每 15 秒把 `running_model` / `final` / 各策略组的选中项 / `$loon` 版本 POST 到 `http://127.0.0.1:<port>/netecg/loon`；
  NetECG 回包带上当前 `speed { down, up, totalDown, totalUp, ... }`，Loon 脚本在超过 `threshold` 时发通知（30 秒内只提醒一次，点通知跳回 Scripting 的 NetECG）。

### 安装

1. 在 Loon 中导入 `loon/NetECG.plugin`，或从 Loon 插件仓库安装：
   `https://raw.githubusercontent.com/Crack22/loon-plugins/main/loon-netecg/NetECG.plugin`
   （web 跳转：`https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Floon-plugins%2Fmain%2Floon-netecg%2FNetECG.plugin` ），启用。
2. 打开 NetECG 主页面（「Loon 本地桥接」保持开启），本页会显示「本地桥接 · 127.0.0.1:18960 · 运行中」。
3. 约 15 秒内本页 Loon 卡片会变成「Loon 在线 · 分流 · 节点选择 · 香港 01」；组件大号也会显示。

### 插件参数

| 参数 | 默认 | 说明 |
|---|---|---|
| `port` | 18960 | 必须与 NetECG 页面里的桥接端口一致 |
| `threshold` | 0 | 上下行合计超过该值（KB/s）时通知；0 = 关闭 |
| `script_name` | NetECG | 点通知时跳转的 Scripting 脚本名 |

### 本地接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/netecg/ping` | `{ok, app:"NetECG", v, ts}` |
| POST | `/netecg/loon` | 上报 Loon 状态（JSON），返回当前速度 |
| GET | `/netecg/speed` | 当前速度 / 累计 / 最近采样（调试用，页面里「查看 JSON」） |

排查：如果 Loon 一直不显示在线——① NetECG 页面是否打开 / 桥接是否运行中；② 端口是否一致；③ 在 Loon 日志里看 `NetECG 状态上报` 是否有 timeout（本机回环请求通常走直连）。

## 隐私

- 所有采样、计算、波形都在本机完成；不联网、不上传任何数据。
- 只有 `HttpServer` 监听 `127.0.0.1`（回环），供 Loon 插件访问。
- 偏好和最后快照存在 Scripting 的 `Storage`（键：`netecg.prefs.v1` / `netecg.snapshot.v1` / `netecg.loon.v1`）。

## 已知限制 / 排查

- **组件不是实时**：iOS 限制 WidgetKit 刷新频率。看实时请留在主页面，或开锁屏实时活动。
- **实时活动不显示**：确认系统 设置 → Scripting → 实时活动 已开；确认已点「开始监测」且页面上开了「锁屏实时活动」；模拟器 / 部分机型不支持灵动岛但锁屏仍可显示。
- **锁屏 / 后台停止采样**：iOS 会挂起后台 App；「后台保持」靠静音音频（`BackgroundKeeper`）尽量延长，不保证永久。
- **Python 不可用 / 读到 0 个网卡**：Scripting 的内置 Python 若被关闭/精简，或系统限制 getifaddrs，本页会显示具体错误；点「测试数据源」可看到原始发现列表。
- **演示模式与真实模式混用**：切回真实模式后第一拍会重建基线（速率为 0），从第二拍开始正常。
- **只读 32 位计数**：极高速（> 128MB/采样间隔）时回绕判断可能偏保守，按 0 处理一拍。

## 更新日志

### 0.1.0
- 首个版本：getifaddrs 实时采样、双导联流量 ECG、三尺寸组件、主页面 ICU 控制台、锁屏实时活动、Loon 本地桥接 + 插件 + 高速提醒、演示模式。
