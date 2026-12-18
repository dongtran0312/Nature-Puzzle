// Config plugin của modules/play-games (SPEC §9.2):
// - ghi android/app/src/main/res/values/games-ids.xml với game_services_project_id
// - thêm <meta-data com.google.android.gms.games.APP_ID> vào AndroidManifest
// Không có appId → không làm gì (bản dev chưa cấu hình Play Console vẫn build được).
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const META = 'com.google.android.gms.games.APP_ID';

function gamesIdsXml(appId) {
  if (!/^\d+$/.test(appId)) throw new Error(`[play-games] appId phải là chuỗi số, nhận "${appId}"`);
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Sinh bởi modules/play-games/app.plugin.js — không sửa tay. -->
<resources>
  <string name="game_services_project_id" translatable="false">${appId}</string>
</resources>
`;
}

const withPlayGames = (config, props = {}) => {
  const appId = String(props.appId ?? '').trim();
  if (!appId) return config;

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/values');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'games-ids.xml'), gamesIdsXml(appId));
      return cfg;
    },
  ]);

  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      app,
      META,
      '@string/game_services_project_id',
    );
    return cfg;
  });
};

module.exports = withPlayGames;
module.exports.gamesIdsXml = gamesIdsXml;
