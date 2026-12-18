import { resolveLanguage } from './language';

describe('resolveLanguage', () => {
  it('mặc định tiếng Việt khi máy không có ngôn ngữ hỗ trợ', () => {
    expect(resolveLanguage([])).toBe('vi');
    expect(resolveLanguage(['fr', 'ja'])).toBe('vi');
    expect(resolveLanguage([null, undefined])).toBe('vi');
  });

  it('theo ngôn ngữ máy', () => {
    expect(resolveLanguage(['en'])).toBe('en');
    expect(resolveLanguage(['en-US'])).toBe('en');
    expect(resolveLanguage(['vi-VN', 'en'])).toBe('vi');
    expect(resolveLanguage(['fr', 'EN_gb'])).toBe('en');
  });

  it('lựa chọn của người chơi được ưu tiên', () => {
    expect(resolveLanguage(['en'], 'vi')).toBe('vi');
    expect(resolveLanguage(['vi'], 'en')).toBe('en');
  });
});
