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

// ---- andamento e pedal ----
const tempo = (dt, bpm) => { const us = Math.round(60000000 / bpm); return [...dt, 0xff, 0x51, 0x03, (us >> 16) & 0xff, (us >> 8) & 0xff, us & 0xff]; };
const on = (dt, m) => [...dt, 0x90, m, 100];
const off = (dt, m) => [...dt, 0x80, m, 0];
const cc64 = (dt, v) => [...dt, 0xb0, 64, v];
const D0 = [0x00], D480 = [0x83, 0x60];   // 0 e 480 ticks (uma semínima)

test('andamento único: bpm e tempos como sempre', () => {
  const r = parseMidi(midi(header(), track([...tempo(D0, 90), ...on(D0, 60), ...off(D480, 60), ...on(D0, 62), ...off(D480, 62), ...EOT])));
  assert.equal(r.bpm, 90);
  assert.deepEqual(r.notes.map(n => [n.s, n.d]), [[0, 1], [1, 1]]);
  assert.deepEqual(r.tempos, [{ s: 0, bpm: 90 }]);
});

test('mudança de andamento: a nota depois do ritardando cai no tempo real', () => {
  // 120 bpm por 1 semínima, depois 60 bpm (metade da velocidade): a 2ª nota dura o dobro em tempo real
  const r = parseMidi(midi(header(), track([...tempo(D0, 120), ...on(D0, 60), ...off(D480, 60), ...tempo(D0, 60), ...on(D0, 62), ...off(D480, 62), ...on(D0, 64), ...off(D480, 64), ...EOT])));
  assert.equal(r.bpm, 120);
  const [a, b2, c] = r.notes;
  assert.equal(a.s, 0); assert.equal(a.d, 1);
  assert.equal(b2.s, 1); assert.equal(b2.d, 2);     // 1 semínima a 60 bpm = 2 semínimas a 120
  assert.equal(c.s, 3);
  assert.deepEqual(r.tempos, [{ s: 0, bpm: 120 }, { s: 1, bpm: 60 }]);
});

test('andamento em trilha separada (formato 1) vale para as outras trilhas', () => {
  const h = [...ascii('MThd'), ...u32(6), ...u16(1), ...u16(2), ...u16(480)];
  const conductor = track([...tempo(D0, 120), ...tempo(D480, 240), ...EOT]);
  const music = track([...on(D0, 60), ...off(D480, 60), ...on(D0, 62), ...off(D480, 62), ...EOT]);
  const r = parseMidi(midi(h, conductor, music));
  assert.equal(r.notes[1].s, 1);
  assert.equal(r.notes[1].d, 0.5);                  // a 240 bpm, 1 semínima = meia semínima a 120
});

test('pedal segura a nota solta até subir', () => {
  const r = parseMidi(midi(header(), track([...cc64(D0, 127), ...on(D0, 60), ...off(D480, 60), ...cc64(D480, 0), ...EOT])));
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].d, 2);
});

test('sem pedal a nota termina no note-off', () => {
  const r = parseMidi(midi(header(), track([...on(D0, 60), ...off(D480, 60), ...cc64(D480, 0), ...EOT])));
  assert.equal(r.notes[0].d, 1);
});

test('re-ataque da mesma tecla com pedal fecha a nota anterior', () => {
  const r = parseMidi(midi(header(), track([...cc64(D0, 127), ...on(D0, 60), ...off(D480, 60), ...on(D480, 60), ...off(D480, 60), ...cc64(D480, 0), ...EOT])));
  assert.deepEqual(r.notes.map(n => [n.s, n.d]), [[0, 2], [2, 2]]);
});

test('pedal que nunca sobe: nota vai até o fim da trilha', () => {
  const r = parseMidi(midi(header(), track([...cc64(D0, 127), ...on(D0, 60), ...off(D480, 60), ...[0x83, 0x60, 0xff, 0x2f, 0x00]])));
  assert.equal(r.notes[0].d, 2);
});

// pitch-bend: a curva de cada nota, em semitons (extensão padrão ±2; RPN 0 muda a extensão)
test('bend dentro da nota vira curva em semitons (extensão padrão ±2)', () => {
  // nota 0–480; no meio (240) o bend vai a +1 semitom (8192 + 4096 = 12288 → lsb 0, msb 96)
  const ev = [0x00, 0x90, 60, 100, 0x81, 0x70, 0xe0, 0, 96, 0x81, 0x70, 0x80, 60, 0, ...EOT];
  const r = parseMidi(midi(header(), track(ev)));
  assert.deepEqual(r.notes[0].bend, [[0, 0], [0.5, 1]]);
});

test('RPN 0 muda a extensão do bend (±12)', () => {
  const rpn = [0x00, 0xb0, 101, 0, 0x00, 0xb0, 100, 0, 0x00, 0xb0, 6, 12];
  // +2 semitons em ±12: 8192 + 1365 = 9557 → lsb 9557 & 127 = 85, msb 74
  const ev = [...rpn, 0x00, 0x90, 60, 100, 0x81, 0x70, 0xe0, 85, 74, 0x81, 0x70, 0x80, 60, 0, ...EOT];
  const r = parseMidi(midi(header(), track(ev)));
  assert.ok(Math.abs(r.notes[0].bend[1][1] - 2) < 0.01, `${r.notes[0].bend[1][1]}`);
});

test('nota sem bend não ganha curva', () => {
  const r = parseMidi(midi(header(), track([...NOTE, ...EOT])));
  assert.equal(r.notes[0].bend, undefined);
});
