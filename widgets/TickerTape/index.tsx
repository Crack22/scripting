// TickerTape · 主脚本入口
// 入口必须是 Navigation.present(<HomeView />)，出错 Dialog.alert，最后 Script.exit()。

import { Navigation, Script } from "scripting";
import { HomeView } from "./lib/ui";

async function main() {
  try {
    await Navigation.present(<HomeView />);
  } catch (e: any) {
    try {
      await Dialog.alert({
        title: "TickerTape",
        message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e),
      });
    } catch { /* ignore */ }
  } finally {
    Script.exit();
  }
}

void main();
