import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('OTA y APK usan el mismo canal y entorno de producción', () => {
  const eas = readJson('../eas.json');
  const scripts = readJson('../package.json').scripts;
  assert.equal(eas.build.preview.channel, 'production');
  assert.equal(eas.build.preview.environment, 'production');
  assert.equal(eas.build.preview.android.buildType, 'apk');
  assert.match(scripts['update:android'], /--platform android/);
  assert.match(scripts['update:android'], /--channel production/);
  assert.match(scripts['update:android'], /--environment production/);
});

test('las actualizaciones validan compatibilidad y no fuerzan esperas al iniciar', () => {
  const { expo } = readJson('../app.json');
  assert.equal(expo.runtimeVersion.policy, 'fingerprint');
  assert.equal(expo.updates.url, `https://u.expo.dev/${expo.extra.eas.projectId}`);
  assert.equal(expo.updates.checkAutomatically, 'ON_LOAD');
  assert.equal(expo.updates.fallbackToCacheTimeout, 0);
  assert.notEqual(expo.updates.disableAntiBrickingMeasures, true);
});
