import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colors, darkColors, themeColors } from '../src/theme.ts';
import { statusInfo } from '../src/utils/calendar.ts';

test('ambos temas exponen los mismos tokens y respetan la paleta Laixia', () => {
  assert.deepEqual(Object.keys(colors).sort(), Object.keys(darkColors).sort());
  assert.equal(themeColors('light').background, '#F5F6FA');
  assert.equal(themeColors('dark').background, '#0B1020');
  assert.equal(themeColors('dark').surface, '#141A2C');
  assert.equal(themeColors('dark').primary, '#B49AFF');
  assert.equal(themeColors('dark').button, '#7650C7');
});

test('los estados del calendario se adaptan al tema sin cambiar sus etiquetas', () => {
  for (const state of ['AVAILABLE', 'OCCUPIED', 'BLOCKED', 'OTHER']) {
    const light = statusInfo(state, colors);
    const dark = statusInfo(state, darkColors);
    assert.equal(light.label, dark.label);
    assert.notEqual(light.color, dark.color);
    assert.notEqual(light.background, dark.background);
  }
  assert.equal(statusInfo('AVAILABLE').color, colors.success);
});
