import { MemoryFileOps } from './fileOps';
import { createJsonStore } from './jsonStore';

type Doc = { schemaVersion: number; n: number };
const isDoc = (v: unknown): v is Doc =>
  typeof v === 'object' && v !== null && typeof (v as Doc).n === 'number';

describe('jsonStore', () => {
  it('đọc file chưa có trả null', async () => {
    const store = createJsonStore(new MemoryFileOps());
    expect(await store.read('progress.json')).toBeNull();
  });

  it('ghi rồi đọc lại; giữ bản .bak của lần ghi trước', async () => {
    const ops = new MemoryFileOps();
    const store = createJsonStore(ops);
    await store.write('p.json', { schemaVersion: 1, n: 1 });
    await store.write('p.json', { schemaVersion: 1, n: 2 });
    expect(await store.read('p.json', isDoc)).toEqual({ schemaVersion: 1, n: 2 });
    expect(JSON.parse(ops.files.get('p.json.bak')!)).toEqual({ schemaVersion: 1, n: 1 });
    expect(ops.exists('p.json.tmp')).toBe(false);
  });

  it('file chính hỏng → khôi phục từ .bak và ghi lại file chính', async () => {
    const ops = new MemoryFileOps();
    const store = createJsonStore(ops);
    await store.write('p.json', { schemaVersion: 1, n: 1 });
    await store.write('p.json', { schemaVersion: 1, n: 2 });
    ops.files.set('p.json', '{"schemaVersion":1,"n":'); // bị kill giữa lúc ghi
    expect(await store.read('p.json', isDoc)).toEqual({ schemaVersion: 1, n: 1 });
    expect(JSON.parse(ops.files.get('p.json')!)).toEqual({ schemaVersion: 1, n: 1 });
  });

  it('file chính sai schema → dùng .bak', async () => {
    const ops = new MemoryFileOps();
    const store = createJsonStore(ops);
    await store.write('p.json', { schemaVersion: 1, n: 5 });
    await store.write('p.json', { schemaVersion: 1, n: 6 });
    ops.files.set('p.json', '{"foo":1}');
    expect(await store.read('p.json', isDoc)).toEqual({ schemaVersion: 1, n: 5 });
  });

  it('không ghi đè .bak tốt bằng file chính đang hỏng', async () => {
    const ops = new MemoryFileOps();
    const store = createJsonStore(ops);
    await store.write('p.json', { schemaVersion: 1, n: 1 });
    await store.write('p.json', { schemaVersion: 1, n: 2 });
    ops.files.set('p.json', 'garbage');
    await store.write('p.json', { schemaVersion: 1, n: 3 });
    expect(JSON.parse(ops.files.get('p.json.bak')!)).toEqual({ schemaVersion: 1, n: 1 });
    expect(await store.read('p.json', isDoc)).toEqual({ schemaVersion: 1, n: 3 });
  });

  it('bị kill sau khi ghi .tmp nhưng trước khi move → file chính cũ vẫn nguyên', async () => {
    const ops = new MemoryFileOps();
    const store = createJsonStore(ops);
    await store.write('p.json', { schemaVersion: 1, n: 1 });
    const failing = Object.assign(Object.create(Object.getPrototypeOf(ops)), ops) as MemoryFileOps;
    failing.move = async () => {
      throw new Error('killed');
    };
    await expect(
      createJsonStore(failing).write('p.json', { schemaVersion: 1, n: 9 }),
    ).rejects.toThrow();
    expect(await store.read('p.json', isDoc)).toEqual({ schemaVersion: 1, n: 1 });
  });

  it('các lần ghi chồng nhau được nối tiếp, lần cuối thắng', async () => {
    const store = createJsonStore(new MemoryFileOps());
    await Promise.all([1, 2, 3, 4, 5].map((n) => store.write('p.json', { schemaVersion: 1, n })));
    expect(await store.read('p.json', isDoc)).toEqual({ schemaVersion: 1, n: 5 });
  });

  it('cả hai bản đều hỏng → null (caller dùng mặc định, không xóa file)', async () => {
    const ops = new MemoryFileOps();
    ops.files.set('p.json', 'x');
    ops.files.set('p.json.bak', 'y');
    expect(await createJsonStore(ops).read('p.json', isDoc)).toBeNull();
    expect(ops.files.get('p.json')).toBe('x');
  });
});
