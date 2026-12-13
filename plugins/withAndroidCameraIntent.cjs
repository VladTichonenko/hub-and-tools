const { withAndroidManifest } = require('expo/config-plugins');

const imageCaptureAction = 'android.media.action.IMAGE_CAPTURE';

module.exports = function withAndroidCameraIntent(config) {
  return withAndroidManifest(config, (config) => {
    const queryGroups = (config.modResults.manifest.queries ??= []);
    const queries = (queryGroups[0] ??= {});
    const intents = (queries.intent ??= []);
    const canResolveCamera = intents.some((intent) =>
      intent.action?.some((action) => action.$['android:name'] === imageCaptureAction));

    // WebView checks for a camera app before delegating <input capture> to it.
    if (!canResolveCamera) {
      intents.push({ action: [{ $: { 'android:name': imageCaptureAction } }] });
    }
    return config;
  });
};
