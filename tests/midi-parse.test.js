// node --test   (acha tests/*.test.js sozinho)
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseMidi } = require('../tunel/midi-parse.js');

const u32 = n => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const u16 = n => [(n >>> 8) & 0xff, n & 0xff];
const ascii = s => Array.from(s, c => c.charCodeAt(0));
const header = (div = 480, ntr = 1) => [...ascii('MThd'), ...u32(6), ...u16(0), ...u16(ntr), ...u16(div)];
const track = events => [...ascii('MTrk'), ...u32(events.length), ...events];
const midi = (...parts) => new Uint8Array(parts.flat()).buffer;

// dó central do tempo 0 ao 480 (uma semínima), fim de trilha
const NOTE = [0x00, 0x90, 60, 100, 0x83, 0x60, 0x80, 60, 0];
const EOT = [0x00, 0xff, 0x2f, 0x00];

test('nota simples começa no tempo zero', () => {
  const r = parseMidi(midi(header(), track([...NOTE, ...EOT])));
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].s, 0);
  assert.equal(r.notes[0].d, 1);
});

test('SysEx antes da nota não desloca o tempo', () => {
  // F0, tamanho 5, 7E 7F 09 01 F7 (GM System On)
  const sysex = [0x00, 0xf0, 0x05, 0x7e, 0x7f, 0x09, 0x01, 0xf7];
  const r = parseMidi(midi(header(), track([...sysex, ...NOTE, ...EOT])));
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].m, 60);
  assert.equal(r.notes[0].s, 0);
  assert.equal(r.notes[0].d, 1);
});

test('SysEx com tamanho de 2 bytes (VLQ) também é pulado certo', () => {
  const data = new Array(200).fill(0x01); data[199] = 0xf7;
  const sysex = [0x00, 0xf0, 0x81, 0x48, ...data];   // 200 = 0x81 0x48
  const r = parseMidi(midi(header(), track([...sysex, ...NOTE, ...EOT])));
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].s, 0);
});

test('divisão de tempo zero é rejeitada (não produz Infinity/NaN)', () => {
  assert.throws(() => parseMidi(midi(header(0), track([...NOTE, ...EOT]))), /divisão de tempo/);
});

test('cabeçalho truncado é rejeitado', () => {
  const h = header().slice(0, 10);
  assert.throws(() => parseMidi(midi(h)), /MIDI/);
});

test('arquivo que não é MIDI é rejeitado', () => {
  assert.throws(() => parseMidi(midi(ascii('RIFF0000WAVEfmt '))), /MThd/);
});

test('trilha que declara mais bytes do que existem não estoura', () => {
  const ev = [...NOTE, ...EOT];
  const t = [...ascii('MTrk'), ...u32(ev.length + 500), ...ev];
  const r = parseMidi(midi(header(), t));
  assert.equal(r.notes.length, 1);
  assert.ok(r.notes.every(n => Number.isFinite(n.s) && Number.isFinite(n.d)));
});
