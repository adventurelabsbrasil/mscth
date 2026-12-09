// forma pelo timbre: cada família do General MIDI cai na forma certa
const test = require('node:test');
const assert = require('node:assert');
const { formaDe } = require('../tunel/formas.js');

test('cada família tem a sua forma', () => {
  assert.strictEqual(formaDe({fam:'piano', prog:0}), 'piano');
  assert.strictEqual(formaDe({fam:'guitarra', prog:25, drive:0}), 'corda');
  assert.strictEqual(formaDe({fam:'guitarra', prog:30, drive:1}), 'distorcida');
  assert.strictEqual(formaDe({fam:'baixo', prog:34}), 'baixo');
  assert.strictEqual(formaDe({fam:'baixo', prog:32}), 'contrabaixo');
  assert.strictEqual(formaDe({fam:'cordas', prog:43}), 'contrabaixo');
  assert.strictEqual(formaDe({fam:'cordas', prog:40}), 'arco');
  assert.strictEqual(formaDe({fam:'cordas', prog:45}), 'corda');
  assert.strictEqual(formaDe({fam:'metais', prog:56}), 'sopro');
  assert.strictEqual(formaDe({fam:'órgão', prog:19}), 'tubo');
  assert.strictEqual(formaDe({fam:'voz', prog:52, vocal:true}), 'voz');
});

test('sem trilha (piano solo) é piano', () => {
  assert.strictEqual(formaDe(null), 'piano');
});
