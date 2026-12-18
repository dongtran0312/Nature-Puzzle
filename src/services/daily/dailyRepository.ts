import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import { DAILY_BASE_URL } from '@/core/env';
import {
  bytesToHex,
  datesToEvict,
  datesToPrefetch,
  findEntry,
  parseManifest,
  resolveDailySource,
  type DailySource,
} from '@/data/dailyLogic';
import type { DailyManifest } from '@/data/models';

import { getServices } from '..';

const MANIFEST_FILE = 'daily_manifest.json';
const FETCH_TIMEOUT_MS = 8000;
const DATE_FILE_RE = /^(\d{4}-\d{2}-\d{2})\.img$/;

/** Ảnh daily lưu ở thư mục document (Paths.cache có thể bị hệ thống dọn bất cứ lúc nào). */
function cacheDir(): Directory {
  const d = new Directory(Paths.document, 'daily');
  if (!d.exists) d.create({ intermediates: true });
  return d;
}

function imageFile(date: string): File {
  return new File(cacheDir(), `${date}.img`);
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
  } finally {
    clearTimeout(id);
  }
}

async function sha256Of(file: File): Promise<string> {
  const bytes = await file.bytes();
  return bytesToHex(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes));
}

/** Tải manifest mới; lỗi → dùng bản đã lưu. */
async function loadManifest(): Promise<{ manifest: DailyManifest | null; fresh: boolean }> {
  const { store } = getServices();
  if (DAILY_BASE_URL) {
    try {
      const res = await fetchWithTimeout(
        `${DAILY_BASE_URL.replace(/\/$/, '')}/daily/manifest.json`,
      );
      if (res.ok) {
        const manifest = parseManifest(await res.json());
        if (manifest) {
          await store.write(MANIFEST_FILE, manifest).catch(() => undefined);
          return { manifest, fresh: true };
        }
      }
    } catch {
      // không mạng → dùng bản lưu
    }
  }
  const saved = await store.read<unknown>(MANIFEST_FILE).catch(() => null);
  return { manifest: parseManifest(saved), fresh: false };
}

/** Trả về URI ảnh đã tải và khớp SHA-256; tải nếu cần (khi có manifest). */
async function ensureImage(
  manifest: DailyManifest | null,
  date: string,
  allowDownload: boolean,
): Promise<string | null> {
  const entry = findEntry(manifest, date);
  if (!entry) return null;
  const file = imageFile(date);
  try {
    if (file.exists) {
      if ((await sha256Of(file)) === entry.sha256) return file.uri;
      file.delete();
    }
    if (!allowDownload) return null;
    const tmp = new File(cacheDir(), `${date}.part`);
    if (tmp.exists) tmp.delete();
    await File.downloadFileAsync(entry.imageUrl, tmp);
    if ((await sha256Of(tmp)) !== entry.sha256) {
      tmp.delete();
      console.warn('[daily] sha256 mismatch', date);
      return null;
    }
    tmp.move(file);
    return file.uri;
  } catch (e) {
    console.warn('[daily] image', date, e);
    return null;
  }
}

function evict(today: string) {
  try {
    const dates: string[] = [];
    for (const f of cacheDir().list()) {
      const m = f instanceof File ? DATE_FILE_RE.exec(f.name) : null;
      if (m) dates.push(m[1]);
    }
    for (const d of datesToEvict(dates, today)) imageFile(d).delete();
  } catch {
    // bỏ qua
  }
}

/** Nguồn ảnh cho `date` (UTC) + tải sẵn ngày mai ở nền. */
export async function loadDaily(date: string): Promise<DailySource> {
  const { manifest, fresh } = await loadManifest();
  const uri = await ensureImage(manifest, date, fresh);
  if (fresh) {
    const [, tomorrow] = datesToPrefetch(date);
    void ensureImage(manifest, tomorrow, true).then(() => evict(date));
  }
  return resolveDailySource(date, manifest, fresh, uri);
}
