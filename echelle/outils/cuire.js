/* Cuit les figurines dans source/03-nains.js : positions, normales et couleurs en binaire. node outils/cuire.js 0.95 */
const fs = require('fs'), pas = +process.argv[2] || 0.8;
global.BABYLON = { Color3: { FromHexString: h => ({ toLinearSpace: () => { const c = [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)); return { r: c[0], g: c[1], b: c[2] }; } }) } };
const src = ['../source/02-briques.js', 'nains.sculpture.js'].map(f => fs.readFileSync(__dirname + '/' + f, 'utf8')).join('\n').replace(/^const /gm, 'var ');
(0, eval)(src); maille = (s, n, pos, ind, nor, uv, col) => ({ pos, ind, nor, col });
{ const m = maille; // garde l'orientation des triangles de la brique d'origine
  maille = (s, n, pos, ind, nor, uv, col) => { for (let i = 0; i < ind.length; i += 3) { const [a, b, c] = [ind[i] * 3, ind[i + 1] * 3, ind[i + 2] * 3], ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[b], vy = pos[c + 1] - pos[b + 1], vz = pos[c + 2] - pos[b + 2]; if ((uy * vz - uz * vy) * (nor[a] + nor[b] + nor[c]) + (uz * vx - ux * vz) * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + (ux * vy - uy * vx) * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) { const t = ind[i]; ind[i] = ind[i + 2]; ind[i + 2] = t; } } return m(s, n, pos, ind, nor, uv, col); }; }
const b64 = t => Buffer.from(t.buffer).toString('base64'), out = [];
for (let v = 0; v < 3; v++) { const M = [0, 1, 2].map(c => modele(null, 'n', sculptureNain(v, c), [-23, 0, -25], [27, 58, 21], pas)), m = M[0], n = m.pos.length / 3;
  const C = M.map(q => b64(Uint8Array.from(Array.from({ length: n * 3 }, (_, i) => Math.round(255 * Math.sqrt(Math.min(1, q.col[(i / 3 | 0) * 4 + i % 3])))))));
  out.push({ n, p: b64(Int16Array.from(m.pos, x => Math.round(x * 5e5))), o: b64(Int8Array.from(m.nor, x => Math.round(x * 127))), i: b64(Uint16Array.from(m.ind)), c: C }); console.log(v, n, 'points', m.ind.length / 3, 'triangles'); }
fs.writeFileSync(__dirname + '/../source/03-nains.js', '/* FIGURINES CUITES par cuire.js, ne pas modifier à la main. */\nconst NAINS_CUITS = ' + JSON.stringify(out) + ';\n'); console.log(fs.statSync(__dirname + '/../source/03-nains.js').size / 1024 | 0, 'Ko');
