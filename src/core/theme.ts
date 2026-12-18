/** Design tokens dùng chung. Màu nhấn của từng chủ đề nằm trong themes.json (giai đoạn 4). */
export const colors = {
  background: '#F3F8F1',
  surface: '#FFFFFF',
  surfaceMuted: '#E3EEDF',
  primary: '#2E7D32',
  primaryPressed: '#1B5E20',
  onPrimary: '#FFFFFF',
  text: '#1C2A1E',
  textMuted: '#5B6B5D',
  border: '#C8D8C4',
  danger: '#C62828',
  overlay: 'rgba(12, 24, 14, 0.55)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

export const typography = {
  title: { fontSize: 32, fontWeight: '800' as const, letterSpacing: 0.3 },
  heading: { fontSize: 22, fontWeight: '700' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  button: { fontSize: 18, fontWeight: '700' as const },
  caption: { fontSize: 13, fontWeight: '500' as const },
} as const;

/** SPEC §11: vùng chạm tối thiểu 48 dp. */
export const MIN_TOUCH = 48;
