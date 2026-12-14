# scripting

Scripting iOS 主屏幕小组件与实用脚本集合。集中保存源码、安装包与简明使用说明，方便自用和分享。

![Discord Prism 真机小组件截图（个人信息已打码）](docs/preview.jpg)

> 真机截图；头像、昵称与账号信息已打码。

## Discord Prism

把 Discord 身份，安静地放在主屏幕。

Discord Prism 是一张深色极简的 Discord 身份卡。它把头像、昵称、账号注册时长，以及 Steam、GitHub、Spotify、X 等关联应用，收进一张不打扰的主屏幕小组件。

- 小／中／大三种尺寸，深色留白与细线边框
- 关联应用同时显示平台名、账号名和平台公开的注册时长
- 脚本内自由勾选组件展示哪些应用
- Discord 官方只读授权，只请求基本资料与关联账号
- 凭据保存在本机 Keychain，不上传自建服务器

**不喧哗，只展示真正的你。**

[打开介绍页](https://crack22.github.io/scripting/)

## 快速安装 Discord Prism

[一键导入 Scripting（ZIP）](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A//raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip%22%5D) · [直接下载 ZIP](https://raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip)

导入后运行一次脚本，按页内三步填写 Discord Application ID，授权后到 iOS 主屏幕添加 Scripting 小组件并选择 **Discord Prism**。首次使用需要创建 Discord 应用，无法只凭仓库一键完成登录。

## LDStatus · Linux.do

[打开介绍页与真机预览](https://crack22.github.io/scripting/ldstatus/) · [一键导入 Scripting](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Fscripting%2Fmain%2Fdownloads%2FLDStatus-latest.zip%22%5D) · [下载 ZIP](https://raw.githubusercontent.com/Crack22/scripting/main/downloads/LDStatus-latest.zip)

**中号组件默认只显示未完成项**，优先展示进度最低的两项。也可以在 Scripting → LDStatus →「中组件显示」中自选 1–6 项，按勾选顺序显示。全部关闭即可恢复自动模式。

<details><summary>查看 LDStatus 真机截图与使用说明</summary>

![中号组件，手动选择 6 项的示例](docs/ldstatus/medium.jpg)

小号看首要缺口，大号查看全部升级指标。支持简体中文、繁體中文、English、日本語。首次使用请登录 Linux.do 同步，之后点「仅刷新数据」即可更新本机记录。

</details>

## 固定更新链接

每个组件都使用固定入口：`downloads/<组件名>-latest.zip`。导入地址保持不变；升级时只覆盖该 ZIP，并递增 `script.json` 里的 `version`。历史版本仍可保留作回滚。

Discord Prism 固定入口：

`https://raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip`

自动更新需要在 Scripting 的脚本设置里把远程来源设为这个地址，并设置检查间隔（最小 1800 秒），再打开 App 的全局“自动更新”。受 iOS 后台调度限制，不保证准时执行。

## 组件

| 组件 | 功能 | 状态 |
| --- | --- | --- |
| [Discord Prism](widgets/DiscordPrism/) | 深色极简个人名片、Discord 官方授权、逐项注册时长、自选展示、查看 Steam／GitHub 等关联应用；小／中／大主屏幕组件 | 0.4.0 · 核心功能已真机验收 |
| [LDStatus](widgets/LDStatus/) | Linux.do 信任等级和升级进度；小／中／大，支持自选指标和四种语言 · [介绍页](https://crack22.github.io/scripting/ldstatus/) | 0.2.2 · 三种尺寸已真机验收 |

组件目录内提供完整源码及 README；`downloads/` 放可导入的 ZIP。尚未合并的组件请查看 Pull requests，不代表稳定版发布。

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

包括严格 TypeScript 核心编译、TS/TSX 语法检查、模拟网络/安全存储测试及视图树检查。没有伪造原生声明；Scripting 对应版本的官方类型、WidgetKit 布局和 OAuth 回调需实际设备验证。
