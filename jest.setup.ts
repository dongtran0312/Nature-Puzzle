// Mock tối thiểu cho các module native dùng trong test.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'vi', languageTag: 'vi-VN' }],
}));

// Reanimated/Worklets không có phần native trong Jest.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
// Mock của Reanimated 4 vẫn nạp phần native → dùng bản tối thiểu cho các màn UI.
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  const sv = <T>(value: T) => {
    const o = { value, get: () => o.value, set: (v: T) => (o.value = v) };
    return o;
  };
  const Animated = { View, createAnimatedComponent: (c: unknown) => c };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useSharedValue: sv,
    makeMutable: sv,
    useAnimatedStyle: () => ({}),
    useDerivedValue: (fn: () => unknown) => sv(fn()),
    useFrameCallback: () => undefined,
    withTiming: (v: unknown) => v,
    withDelay: (_: number, v: unknown) => v,
    withSequence: (...v: unknown[]) => v[v.length - 1],
  };
});
