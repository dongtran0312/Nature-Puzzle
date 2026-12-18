/** Logic thuần của thử thách hàng ngày (SPEC §5). Không import React Native. */
import type { DailyEntry, DailyManifest, LocalizedText } from './models';
import { addDays, dateSeed } from './progressLogic';

export const DAILY_DEFAULTS = {
  cols: 6,
  rows: 8,
  rotation: false,
  timeLimitSec: 480,
  previewLimit: 2,
  ghostOpacity: 0,
} as const;

export const FALLBACK_COUNT = 14;
export const CACHE_KEEP = 7;

export type DailyParams = {
  cols: number;
  rows: number;
  rotation: boolean;
  timeLimitSec: number;
  previewLimit: number;
  ghostOpacity: number;
};

/** Thông số của ngày: mặc định, manifest ghi đè từng trường hợp lệ. */
export function dailyParams(entry?: DailyEntry | null): DailyParams {
  const p: DailyParams = { ...DAILY_DEFAULTS };
  if (!entry) return p;
  const int = (v: unknown, lo: number, hi: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : undefined;
  p.cols = int(entry.cols, 2, 12) ?? p.cols;
  p.rows = int(entry.rows, 2, 16) ?? p.rows;
  if (typeof entry.rotation === 'boolean') p.rotation = entry.rotation;
  p.timeLimitSec = int(entry.timeLimitSec, 0, 3600) ?? p.timeLimitSec;
  p.previewLimit = int(entry.previewLimit, -1, 20) ?? p.previewLimit;
  return p;
}

/** Ảnh dự phòng: chọn theo seed % 14 (SPEC §5.1). Trả về chỉ số 0..13. */
export function fallbackIndex(date: string): number {
  return dateSeed(date) % FALLBACK_COUNT;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHA_RE = /^[0-9a-f]{64}$/;

/** Kiểm tra manifest tải về; bỏ các mục hỏng thay vì từ chối cả file. */
export function parseManifest(raw: unknown): DailyManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as { schemaVersion?: unknown; entries?: unknown };
  if (m.schemaVersion !== 1 || !Array.isArray(m.entries)) return null;
  const entries: DailyEntry[] = [];
  for (const e of m.entries as Record<string, unknown>[]) {
    if (!e || typeof e !== 'object') continue;
    const title = e.title as LocalizedText | undefined;
    if (
      typeof e.date === 'string' &&
      DATE_RE.test(e.date) &&
      typeof e.imageUrl === 'string' &&
      /^https:\/\//.test(e.imageUrl) &&
      typeof e.sha256 === 'string' &&
      SHA_RE.test(e.sha256.toLowerCase()) &&
      title &&
      typeof title.vi === 'string' &&
      typeof title.en === 'string'
    ) {
      entries.push({ ...(e as unknown as DailyEntry), sha256: e.sha256.toLowerCase() });
    }
  }
  return { schemaVersion: 1, entries };
}

export function findEntry(manifest: DailyManifest | null, date: string): DailyEntry | null {
  return manifest?.entries.find((e) => e.date === date) ?? null;
}

export type DailySource =
  /** Ảnh từ manifest, đã tải và khớp SHA-256 → gửi điểm. */
  | { kind: 'remote'; entry: DailyEntry; uri: string; offline: false; submitScore: true }
  /** Manifest không có ngày này: mọi người cùng nhận ảnh dự phòng → vẫn gửi điểm. */
  | { kind: 'fallback'; index: number; offline: false; submitScore: true }
  /** Không mạng / không cache / ảnh lỗi → nhãn "Ngoại tuyến", không gửi điểm. */
  | { kind: 'fallback'; index: number; offline: true; submitScore: false };

/**
 * Quyết định nguồn ảnh hôm nay.
 * @param manifest manifest mới nhất có được (tải mới hoặc bản lưu), null nếu chưa từng có.
 * @param manifestFresh manifest vừa tải thành công (có mạng).
 * @param cachedUri ảnh của ngày đã có trong cache và đã kiểm SHA, hoặc null.
 */
export function resolveDailySource(
  date: string,
  manifest: DailyManifest | null,
  manifestFresh: boolean,
  cachedUri: string | null,
): DailySource {
  const entry = findEntry(manifest, date);
  if (entry && cachedUri) {
    return { kind: 'remote', entry, uri: cachedUri, offline: false, submitScore: true };
  }
  if (manifestFresh && !entry) {
    return { kind: 'fallback', index: fallbackIndex(date), offline: false, submitScore: true };
  }
  return { kind: 'fallback', index: fallbackIndex(date), offline: true, submitScore: false };
}

/** Những ngày nên tải sẵn: hôm nay và ngày mai. */
export function datesToPrefetch(today: string): string[] {
  return [today, addDays(today, 1)];
}

/** Ngày cần xoá khỏi cache: giữ tối đa `keep` ngày mới nhất (ngày tương lai luôn giữ). */
export function datesToEvict(cached: string[], today: string, keep = CACHE_KEEP): string[] {
  const past = cached.filter((d) => d <= today).sort();
  const extra = past.length + cached.filter((d) => d > today).length - keep;
  return extra > 0 ? past.slice(0, Math.min(extra, past.length)) : [];
}

export function bytesToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}
