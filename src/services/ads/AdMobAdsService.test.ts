import { resolveAdUnitIds } from './AdMobAdsService';

jest.mock('react-native-google-mobile-ads', () => ({
  __esModule: true,
  default: () => ({ initialize: jest.fn() }),
  TestIds: {
    ADAPTIVE_BANNER: 'test-banner',
    INTERSTITIAL: 'test-inter',
    REWARDED: 'test-rewarded',
  },
  AdEventType: {},
  AdsConsent: {},
  AdsConsentPrivacyOptionsRequirementStatus: { REQUIRED: 'REQUIRED' },
  BannerAd: () => null,
  BannerAdSize: {},
  InterstitialAd: {},
  RewardedAd: {},
  RewardedAdEventType: {},
}));

describe('resolveAdUnitIds', () => {
  const real = {
    banner: 'ca-app-pub-1/1',
    interstitial: 'ca-app-pub-1/2',
    rewarded: 'ca-app-pub-1/3',
  };
  it('bản dev luôn dùng TestIds kể cả khi có ID thật', () => {
    expect(resolveAdUnitIds(true, real)).toEqual({
      banner: 'test-banner',
      interstitial: 'test-inter',
      rewarded: 'test-rewarded',
    });
  });
  it('bản prod dùng ID thật, thiếu ID nào thì lùi về test ID đó', () => {
    expect(resolveAdUnitIds(false, { ...real, rewarded: '' })).toEqual({
      banner: real.banner,
      interstitial: real.interstitial,
      rewarded: 'test-rewarded',
    });
  });
});
