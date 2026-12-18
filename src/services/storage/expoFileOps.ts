import { File, Paths } from 'expo-file-system';

import type { FileOps } from './fileOps';

/** FileOps trên thư mục document của app (an toàn, không bị hệ thống dọn). */
export class ExpoFileOps implements FileOps {
  private file(name: string): File {
    return new File(Paths.document, name);
  }
  exists(name: string): boolean {
    return this.file(name).exists;
  }
  read(name: string): Promise<string> {
    return this.file(name).text();
  }
  async write(name: string, content: string): Promise<void> {
    const f = this.file(name);
    if (!f.exists) f.create();
    await f.write(content);
  }
  move(from: string, to: string): Promise<void> {
    return this.file(from).move(this.file(to), { overwrite: true });
  }
  copy(from: string, to: string): Promise<void> {
    return this.file(from).copy(this.file(to), { overwrite: true });
  }
}
