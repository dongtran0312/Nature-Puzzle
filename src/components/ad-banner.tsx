import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppStore } from '@/data/appStore';
import { getServices } from '@/services';

/** Banner cuối màn (chỉ home / chủ đề / danh sách màn — SPEC §9.3). Không có QC thì không chiếm chỗ. */
export function AdBanner() {
  const removeAds = useAppStore((s) => s.progress.entitlements.removeAds);
  const { ads } = getServices();
  const enabled = useSyncExternalStore(
    (cb) => ads.subscribe(cb),
    () => ads.isBannerEnabled(),
  );
  const Banner = ads.BannerView;
  if (removeAds || !Banner || !enabled) return null;
  return (
    <View style={styles.wrap}>
      <Banner />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center' } });
