// A peça em 3D: malha do bloco talhado, material e pintura. Usado por talha.html e execucao.html.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bloco, FILAS, COLS, PE, TOPO } from './talha.js';
const TAU = Math.PI * 2;
// malha: pé cru, parte talhada, topo cru, tampa
export const EX = 14, LIN = FILAS + 2 * EX + 2, LC = COLS + 1;
export function malha(R){ const p = new Float32Array(LIN * LC * 3), ix = []; for(let i = 0; i < LIN; i++) for(let j = 0; j < LC; j++){ const jj = j % COLS, a = jj / COLS * TAU, f = i - EX; let r, t;
    if(i === LIN - 1){ r = 0.0005; t = 1; } else if(f < 0){ r = R && f === -1 ? R[jj] * 1.002 : bloco(a); t = PE * Math.min(1, i / (EX - 2)); } else if(f >= FILAS){ const q = Math.min(1, (f - FILAS) / EX); r = (R ? R[(FILAS - 1) * COLS + jj] : bloco(a)) * (R ? Math.sqrt(1 - q * q * 0.9) : 1); t = TOPO + (1 - TOPO) * q; } else { r = R ? R[f * COLS + jj] : bloco(a); t = PE + (TOPO - PE) * f / FILAS; }
    p.set([r * Math.cos(a), -1.05 + 2.1 * t, r * Math.sin(a)], (i * LC + j) * 3); }
  for(let i = 0; i < LIN - 1; i++) for(let j = 0; j < COLS; j++){ const a = i * LC + j, b = a + LC; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal; for(let i = 0; i < LIN; i++){ const a = i * LC, b = a + COLS, v = new T.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g; }
export function material(R3){ const barro = new T.MeshStandardMaterial({vertexColors: true, roughness: 0.88, side: T.DoubleSide, envMap: new T.PMREMGenerator(R3).fromScene(new RoomEnvironment(), 0.04).texture, envMapIntensity: 0.4});
barro.onBeforeCompile = h => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float brilho; varying float vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = brilho;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vB;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.88, 0.13, vB);'); };
return barro; }
const C = x => new T.Color(x), mix = (a, b, k) => a.clone().lerp(b, Math.max(0, Math.min(1, k))), rampa = (x, a, b) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// Regras da pintura, iguais para todas as peças:
// 1. onde o som não tocou, material nu, branco e sem brilho
// 2. a cor é a da nota que sustenta o acorde, a mesma do teclado; ruído não tem nota, então é cinza
// 3. o pigmento é transparente e escorre: fino nas quinas (quase branco), grosso nos cortes (cor funda)
// 4. harmonia = brilho; onde nada combina, fica fosco
const BRANCO = C('#e9e5dc'), pigmento = pc => pc < 0 ? C('#9a958e') : C().setHSL(((120 + pc * 30) % 360) / 360, pc < 2 || pc === 11 ? 0.36 : 0.55, 0.42);
export function pinta(g, R){ const n = LIN * LC, cor = new Float32Array(n * 3), br = new Float32Array(n), nu = BRANCO;
  const tons = R && Array.from({length: FILAS}, (_, f) => { const c = C('#000'); let w = 0; for(let k = -8; k <= 8; k++){ const e = Math.exp(-k * k / 18), q = pigmento(R.fund[Math.max(0, Math.min(FILAS - 1, f + k))]); c.r += q.r * e; c.g += q.g * e; c.b += q.b * e; w += e; } return c.multiplyScalar(1 / w); });   // na troca de acorde uma cor escorre para a outra
  for(let i = 0; i < LIN; i++){ const f = Math.min(FILAS - 1, i - EX), ok = R && f >= 0, toca = ok ? R.toca[f] : 0, lustro = ok ? toca * (1 - rampa(R.erro[f], 0.22, 0.62)) : 0, tampa = Math.max(0, i - EX - FILAS) / EX;
    for(let j = 0; j < LC; j++){ let c = nu; if(ok){ const J = j % COLS, r = R[f * COLS + J]; let m = 0; for(let u = -2; u <= 2; u++) for(let v = -2; v <= 2; v++) m += R[Math.max(0, Math.min(FILAS - 1, f + u * 7)) * COLS + (J + v * 14 + COLS) % COLS] / 25;
        const fundo = (m - r) / 0.05 * Math.max(0, 1 - tampa * 2.5);
        const grosso = toca * (fundo < 0 ? 0.5 * Math.exp(fundo * 2.6) : 0.5 + 1.5 * Math.min(1, fundo)), t = tons[f]; c = C().setRGB(nu.r * t.r ** grosso, nu.g * t.g ** grosso, nu.b * t.b ** grosso); }   // luz que sobra depois de atravessar a camada
      cor.set([c.r, c.g, c.b], (i * LC + j) * 3); br[i * LC + j] = lustro; } }
  g.setAttribute('color', new T.BufferAttribute(cor, 3)); g.setAttribute('brilho', new T.BufferAttribute(br, 1)); return g; }
