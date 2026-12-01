# scripting

Scripting iOS 主屏幕小组件与实用脚本集合。集中保存源码、安装包与简明使用说明，方便自用和分享。

![Discord Prism 真机小组件截图（个人信息已打码）](docs/preview.jpg)

> 真机截图；头像、昵称与账号信息已打码。

---

## Discord Prism · 把 Discord 身份放在主屏幕

Discord Prism 是一张深色极简的 Discord 身份卡。它把头像、昵称、账号注册时长，以及 Steam、GitHub、Spotify、X 等关联应用，收进一张不打扰的主屏幕小组件。

- 小／中／大三种尺寸，深色留白与细线边框
- 关联应用同时显示平台名、账号名和平台公开的注册时长
- 脚本内自由勾选组件展示哪些应用
- Discord 官方只读授权，只请求基本资料与关联账号
- 凭据保存在本机 Keychain，不上传自建服务器

**不喧哗，只展示真正的你。**

### 安装 Discord Prism

[**一键导入 Scripting**](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A//raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip%22%5D) · [直接下载 ZIP](https://raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip) · [介绍页](https://crack22.github.io/scripting/)

导入后运行一次脚本，按页内三步填写 Discord Application ID，授权后到 iOS 主屏幕添加 Scripting 小组件并选择 **Discord Prism**。首次使用需要创建 Discord 应用，无法只凭仓库一键完成登录。

---

## LDStatus · 把 Linux.do 信任等级放进主屏幕

读取 Linux.do / IDCFlare 的信任级别页面，把 12 项升级要求的完成度、最需要补的指标和近期记录收进小组件。数据只在打开脚本同步时更新，不上传任何服务器。

![LDStatus 组件预览（设计稿，非真机渲染）](docs/LDStatus-preview.jpg)

- 小／中／大与锁屏矩形组件，深色细线风格
- 逐项显示当前值 / 目标值；举报、禁言、封禁等反向指标按上限判断
- 中组件指标可自选，大组件双列展示全部要求
- 登录在脚本内的网页容器完成，会话与数据都留在本机

### 安装 LDStatus

[**一键导入 Scripting**](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A//cdn.jsdelivr.net/gh/Crack22/scripting%40main/downloads/LDStatus-latest.zip%22%5D) · [直接下载 ZIP](https://cdn.jsdelivr.net/gh/Crack22/scripting@main/downloads/LDStatus-latest.zip) · [源码](https://github.com/Crack22/scripting/tree/main/widgets/LDStatus)

导入后先打开脚本（不是组件），点「登录并同步」在弹出窗口登录 Linux.do；同步成功后到 iOS 主屏幕添加 Scripting 小组件并选择 **LDStatus**。小组件不能联网，显示的是最近一次同步的快照。

---

## 组件一览

| 组件 | 功能 | 状态 | 导入 |
| --- | --- | --- | --- |
| [Discord Prism](widgets/DiscordPrism/) | 深色极简个人名片、Discord 官方授权、逐项注册时长、自选展示、关联应用；小／中／大组件 | 0.3.6 · 核心功能已真机验收 | [导入](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A//raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip%22%5D) |
| [LDStatus](widgets/LDStatus/) | Linux.do / IDCFlare 信任等级进度、12 项升级要求、缺口提示、近期记录；小／中／大与锁屏组件 | 0.1.4 · 界面已真机打开，登录抓取与组件渲染待验收 | [导入](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A//cdn.jsdelivr.net/gh/Crack22/scripting%40main/downloads/LDStatus-latest.zip%22%5D) |

组件目录内提供完整源码及 README；`downloads/` 放可导入的 ZIP。尚未合并的组件请查看 Pull requests，不代表稳定版发布。

## 固定更新链接

每个组件都使用固定入口：`downloads/<组件名>-latest.zip`。导入地址保持不变；升级时只覆盖该 ZIP，并递增 `script.json` 里的 `version`。历史版本仍可保留作回滚。

| 组件 | 固定入口 |
| --- | --- |
| Discord Prism | `https://raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip` |
| LDStatus | `https://raw.githubusercontent.com/Crack22/scripting/main/downloads/LDStatus-latest.zip` |

自动更新需要在 Scripting 的脚本设置里把远程来源设为对应地址，并设置检查间隔（最小 1800 秒），再打开 App 的全局“自动更新”。受 iOS 后台调度限制，不保证准时执行。

## 使用原则

- 仅适用于 **Scripting App**，不是 Scriptable，也不是网页小组件。
- 使用官方授权，不分享账号密码、用户 Token、Cookie 或 Client Secret。
- 公开仓库不存放登录凭据、个人配置、真实账号资料或运行缓存。
- 离线测试不能替代真机测试；每个组件会明确列出限制和验收状态。

## 开发与测试

Discord Prism 离线检查：

```sh
cd widgets/DiscordPrism
npm install
npm test
```

LDStatus 语法检查（需要 esbuild）：

```sh
cd widgets/LDStatus
for f in index.tsx widget.tsx lib/*.ts lib/*.tsx; do
  esbuild "$f" --bundle --external:scripting --jsx=preserve --outfile=/dev/null
done
```

包括严格 TypeScript 核心编译、TS/TSX 语法检查、模拟网络/安全存储测试及视图树检查。没有伪造原生声明；Scripting 对应版本的官方类型、WidgetKit 布局和 OAuth 回调需实际设备验证。
