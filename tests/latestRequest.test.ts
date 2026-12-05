import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLatestRequest } from '../src/utils/latestRequest.ts';

test('respuestas fuera de orden no reemplazan el mes más reciente', async () => {
  const requests = createLatestRequest();
  let finishNovember!: () => void;
  let visible = '';
  const isNovemberLatest = requests.start();
  const november = new Promise<void>(resolve => { finishNovember = resolve; }).then(() => {
    if (isNovemberLatest()) visible = '2026-11';
  });
  const isDecemberLatest = requests.start();
  await Promise.resolve().then(() => { if (isDecemberLatest()) visible = '2026-12'; });
  finishNovember();
  await november;
  assert.equal(visible, '2026-12');
});

test('navegar o desmontar invalida también errores y finally de la solicitud previa', () => {
  const requests = createLatestRequest();
  const first = requests.start();
  assert.equal(first(), true);
  requests.invalidate();
  assert.equal(first(), false);
  const next = requests.start();
  assert.equal(first(), false);
  assert.equal(next(), true);
  requests.invalidate();
  assert.equal(next(), false);
});
