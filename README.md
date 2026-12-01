# scripting

Scripting iOS 主屏幕小组件与实用脚本集合。集中保存源码、安装包与简明使用说明，方便自用和分享。

![Discord Prism 设计预览（非真机渲染）](docs/preview.jpg)

> 图中为设计预览，不是 Scripting / WidgetKit 真机渲染。

## 快速安装 Discord Prism

[一键导入 Scripting（ZIP）](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A//raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip%22%5D) · [直接下载 ZIP](https://raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip)

导入后运行一次脚本，按页内三步填写 Discord Application ID，授权后到 iOS 主屏幕添加 Scripting 小组件并选择 **Discord Prism**。首次使用需要创建 Discord 应用，无法只凭仓库一键完成登录。

## 固定更新链接

每个组件都使用固定入口：`downloads/<组件名>-latest.zip`。导入地址保持不变；升级时只覆盖该 ZIP，并递增 `script.json` 里的 `version`。历史版本仍可保留作回滚。

Discord Prism 固定入口：

`https://raw.githubusercontent.com/Crack22/scripting/main/downloads/DiscordPrism-latest.zip`

LDStatus 固定入口：

`https://raw.githubusercontent.com/Crack22/scripting/main/downloads/LDStatus-latest.zip`

自动更新需要在 Scripting 的脚本设置里把远程来源设为这个地址，并设置检查间隔（最小 1800 秒），再打开 App 的全局“自动更新”。受 iOS 后台调度限制，不保证准时执行。

## 快速安装 LDStatus

![LDStatus 设计预览（非真机渲染）](docs/LDStatus-preview.jpg)

[一键导入 Scripting（ZIP）](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A//cdn.jsdelivr.net/gh/Crack22/scripting%40main/downloads/LDStatus-latest.zip%22%5D) · [直接下载 ZIP](https://cdn.jsdelivr.net/gh/Crack22/scripting@main/downloads/LDStatus-latest.zip)

导入后先打开脚本（不是组件），点「登录并同步」在弹出窗口登录 Linux.do，随后到 iOS 主屏幕添加 Scripting 小组件并选择 **LDStatus**。小组件不能联网，数据在脚本内同步后写入本机快照。

## 组件

| 组件 | 功能 | 状态 |
| --- | --- | --- |
| [Discord Prism](widgets/DiscordPrism/) | 深色极简个人名片、Discord 官方授权、逐项注册时长、自选展示、查看 Steam／GitHub 等关联应用；小／中／大主屏幕组件 | 0.3.6 测试版，原生登录及布局待真机验收 |
| [LDStatus](widgets/LDStatus/) | Linux.do / IDCFlare 信任等级进度、12 项升级要求、缺口提示、90 天记录；小／中／大与锁屏组件，中组件指标可自选 | 0.1.4 测试版，脚本界面已在真机打开，登录抓取与组件渲染待验收 |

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

LDStatus 语法检查（需要 esbuild）：

```sh
cd widgets/LDStatus
for f in index.tsx widget.tsx lib/*.ts lib/*.tsx; do
  esbuild "$f" --bundle --external:scripting --jsx=preserve --outfile=/dev/null
done
```

包括严格 TypeScript 核心编译、TS/TSX 语法检查、模拟网络/安全存储测试及视图树检查。没有伪造原生声明；Scripting 对应版本的官方类型、WidgetKit 布局和 OAuth 回调需实际设备验证。
