// As três músicas da talha: os primeiros 35 segundos de cada uma. Precisa de tunel/midi-parse.js na página.
async function le(u, ode){ const q = parseMidi(await (await fetch(u)).arrayBuffer()), seg = 60 / q.bpm, ns = q.notes.map(n => ({midi: n.m, vel: ode ? (n.tr === 1 ? 0.72 : 0.48) : 0.55, t0: n.s * seg, t1: (n.s + n.d * 0.96) * seg})).sort((a, b) => a.t0 - b.t0); return [ns, Math.max(...ns.map(n => n.t1))]; }
const ate35 = ([ns]) => { const q = ns.filter(n => n.t0 < 34).map(n => ({...n, t1: Math.min(35, n.t1)})); return [q, 35]; };
export async function musicas(){ const um = async (id, nome, sub, arq, ode) => { const [ns, fim] = ate35(await le('../midis/' + arq, ode)); return {id, nome, sub, ns, fim}; };
  return Promise.all([um('ode', 'Ode à Alegria', 'Beethoven, em Sol', 'ode-alegria.mid', true), um('bach', 'Prelúdio em Dó', 'Bach', 'bach-preludio-do.mid'), um('elise', 'Für Elise', 'Beethoven, em Lá menor', 'fur-elise.mid')]); }
