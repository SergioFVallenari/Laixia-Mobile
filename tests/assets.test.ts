import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const { expo } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));

test('el ícono, favicon y splash nativo solo referencian archivos existentes', () => {
  assert.equal(expo.icon, './assets/icon.png');
  assert.equal(expo.android.icon, './assets/icon.png');
  const plugin = expo.plugins.find((item: unknown) => Array.isArray(item) && item[0] === 'expo-splash-screen');
  assert.ok(plugin);
  assert.equal(plugin[1].image, './assets/icon.png');
  for (const path of [expo.icon, expo.android.icon, expo.web.favicon, plugin[1].image, './assets/splash.png']) {
    assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), `${path} no existe`);
  }
  assert.equal(expo.android.adaptiveIcon, undefined);
});
