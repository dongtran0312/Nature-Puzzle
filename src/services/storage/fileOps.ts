/** Thao tác file tối thiểu mà jsonStore cần — tách ra để test không phụ thuộc thiết bị. */
export interface FileOps {
  exists(name: string): boolean;
  read(name: string): Promise<string>;
  write(name: string, content: string): Promise<void>;
  /** Ghi đè đích nếu đã tồn tại. */
  move(from: string, to: string): Promise<void>;
  /** Ghi đè đích nếu đã tồn tại. */
  copy(from: string, to: string): Promise<void>;
}

/** Bản trong bộ nhớ cho test. */
export class MemoryFileOps implements FileOps {
  readonly files = new Map<string, string>();
  exists(name: string): boolean {
    return this.files.has(name);
  }
  async read(name: string): Promise<string> {
    const v = this.files.get(name);
    if (v === undefined) throw new Error(`ENOENT: ${name}`);
    return v;
  }
  async write(name: string, content: string): Promise<void> {
    this.files.set(name, content);
  }
  async move(from: string, to: string): Promise<void> {
    const v = await this.read(from);
    this.files.set(to, v);
    this.files.delete(from);
  }
  async copy(from: string, to: string): Promise<void> {
    this.files.set(to, await this.read(from));
  }
}
