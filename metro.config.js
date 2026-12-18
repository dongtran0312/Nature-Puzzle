// Thêm .ogg vào danh sách asset (nhạc/hiệu ứng SPEC §9.1 dùng OGG Vorbis).
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('ogg');

module.exports = config;
