import type { FileOps } from './fileOps';

/**
 * Lưu JSON an toàn (SPEC §8.3):
 *  - Ghi: ghi `<name>.tmp` → sao `<name>` hiện tại sang `<name>.bak` → move `.tmp` đè `<name>`.
 *  - Đọc: `<name>` hỏng/thiếu → thử `<name>.bak` và khôi phục lại `<name>` từ đó.
 *  - Không bao giờ xóa file chính; app bị kill giữa chừng thì luôn còn ít nhất một bản hợp lệ.
 */
export type Validator<T> = (value: unknown) => value is T;

export interface JsonStore {
  read<T>(name: string, validate?: Validator<T>): Promise<T | null>;
  write(name: string, value: unknown): Promise<void>;
  /** File chính có tồn tại (kể cả khi hỏng)? */
  exists(name: string): boolean;
  /** Giữ lại bản không đọc được dưới tên khác trước khi ghi bản mới — không bao giờ xoá trắng. */
  preserve(name: string, suffix: string): Promise<void>;
}

export function createJsonStore(ops: FileOps): JsonStore {
  async function tryRead<T>(file: string, validate?: Validator<T>): Promise<T | null> {
    if (!ops.exists(file)) return null;
    try {
      const parsed: unknown = JSON.parse(await ops.read(file));
      if (parsed === null || (validate && !validate(parsed))) return null;
      return parsed as T;
    } catch {
      return null;
    }
  }

  // Ghi nối tiếp theo từng file để hai lần ghi chồng nhau không làm hỏng .tmp.
  const queues = new Map<string, Promise<void>>();

  return {
    async read<T>(name: string, validate?: Validator<T>): Promise<T | null> {
      const main = await tryRead(name, validate);
      if (main !== null) return main;
      const backup = await tryRead(`${name}.bak`, validate);
      if (backup !== null) {
        try {
          await ops.copy(`${name}.bak`, name);
        } catch {
          // Khôi phục thất bại không chặn việc chơi: vẫn trả dữ liệu từ .bak.
        }
      }
      return backup;
    },

    exists(name: string): boolean {
      return ops.exists(name);
    },

    async preserve(name: string, suffix: string): Promise<void> {
      if (ops.exists(name)) await ops.copy(name, `${name}.${suffix}`);
    },

    write(name: string, value: unknown): Promise<void> {
      const json = JSON.stringify(value);
      if (json === undefined)
        return Promise.reject(new Error('jsonStore: value is not serializable'));
      const run = async () => {
        const tmp = `${name}.tmp`;
        await ops.write(tmp, json);
        if ((await tryRead(name)) !== null) await ops.copy(name, `${name}.bak`);
        await ops.move(tmp, name);
      };
      const prev = queues.get(name) ?? Promise.resolve();
      const next = prev.catch(() => undefined).then(run);
      queues.set(name, next);
      return next;
    },
  };
}
