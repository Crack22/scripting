// SkyDeck · 云量同步（主脚本用，组件不引用本文件）
// 失败降级：沿用上次快照的云量并记录 cloudError，绝不抛异常清空界面；
// 位置变了则旧云量作废（cloud 置 null，指数标离线，天文部分照常）。

import { fetchCloud } from "./cloud";
import type { FetchLike } from "./geo";
import type { Place, Snapshot } from "./model";

export interface SyncResult {
  snapshot: Snapshot;
  ok: boolean;
  error?: string;
}

export async function syncCloud(
  fetchFn: FetchLike,
  place: Place,
  prev: Snapshot | null,
  now: number = Date.now(),
): Promise<SyncResult> {
  try {
    const cloud = await fetchCloud(fetchFn, place);
    return { snapshot: { place, fetchedAt: now, cloud }, ok: true };
  } catch (e: any) {
    const error = String(e?.message ?? e ?? "error");
    const samePlace = prev && prev.place.lat === place.lat && prev.place.lon === place.lon;
    return {
      snapshot: {
        place,
        fetchedAt: samePlace ? prev.fetchedAt : 0,
        cloud: samePlace ? prev.cloud : null,
        cloudError: error,
      },
      ok: false,
      error,
    };
  }
}
