// Ce que l'app affiche pour chaque mode. Un mode absent d'ici marche quand même, avec des boutons A, B, C simples.
// nom : celui du fichier /modes/x.json. boutons : [lettre, nom affiché, icône, couleur]. b : B est « vroum » (à maintenir) ou un effet.
export const MODES = {
  'TUNING':      {titre: 'Tuning', scene: 'feu', couleur: '#ff5a1f', vroum: 'VROUM', boutons: [['A', 'Feu rose', 'flamme', '#ff4fa3'], ['C', 'Feu bleu', 'flamme', '#38a8ff']]},
  'GTA 6':       {titre: 'GTA 6', scene: 'route', couleur: '#ff4f8b', vroum: 'VROUM', boutons: [['A', 'Hélico', 'helico', '#7fd4ff'], ['C', 'Braquage', 'dollar', '#4be38a']]},
  'LES PLOTS':   {titre: 'Les plots', scene: 'plot', couleur: '#ffab1f', vroum: 'Le van', bande: true, boutons: [['A', 'Au suivant', 'suivant', '#ffab1f'], ['C', 'Danse', 'danse', '#d778ff']]},
  'TECHNO':      {titre: 'Techno', scene: 'barres', couleur: '#b06bff', tempo: true, boutons: [['A', 'Drop', 'drop', '#ff4fa3'], ['B', 'Strobe', 'eclair', '#ffffff'], ['C', 'Boule disco', 'boule', '#43d9ff']]},
  'CIRCULATION': {titre: 'Circulation', scene: 'feux', couleur: '#ff4b3a', boutons: [['A', 'Gauche', 'gauche', '#ff9a1f'], ['B', 'Warning', 'triangle', '#ff4b3a'], ['C', 'Droite', 'droite', '#ff9a1f']]},
  'JEUX':        {titre: 'Jeux', scene: 'jeux', couleur: '#33db78', jeu: true, boutons: []},
};
export const MESSAGES = [['X', 'Dans le Buenoo'], ['Y', 'Plot life'], ['Z', 'Devine']];
// Même ordre que BANDE dans effets.h : le numéro est envoyé au fauteuil
export const BANDE = ['Cléo', 'Odilon', 'Greg', 'Titou', 'Eva', 'Arthur', 'Paul', 'François', 'Gali', 'Max', 'Marion', 'Inès', 'Audrey', 'Capuche', 'Jules', 'Guillaume'];

// Icônes en points, comme le logo. # : allumé
const D = {
  flamme: '....#....|...##....|...###...|..####.#.|.######.#|.#######.|##..####.|##...###.|.##..##..',
  helico: '.#######.|....#....|..#####..|.##..####|#...#####|#########|.#######.|..#...#..|.#######.',
  dollar: '....#....|..#####..|.#..#....|.#..#....|..####...|....#.#..|....#.#..|.#####...|....#....',
  suivant: '.........|##...##..|###..###.|####.####|#########|####.####|###..###.|##...##..|.........',
  danse: '...##....|...##...#|#......#.|.######..|...##....|...##....|..#..#...|.#....#..|.#.....#.',
  drop: '#...#...#|.#..#..#.|..#...#..|....#....|##.###.##|....#....|..#...#..|.#..#..#.|#...#...#',
  eclair: '.....##..|....##...|...##....|..######.|....###..|....##...|...##....|..##.....|..#......',
  boule: '....#....|....#....|..#####..|.#.#.#.#.|#########|#.#.#.#.#|#########|.#.#.#.#.|..#####..',
  gauche: '....#....|...##....|..###....|.########|#########|.########|..###....|...##....|....#....',
  droite: '....#....|....##...|....###..|########.|#########|########.|....###..|....##...|....#....',
  haut: '....#....|...###...|..#####..|.#######.|#########|...###...|...###...|...###...|...###...',
  bas: '...###...|...###...|...###...|...###...|#########|.#######.|..#####..|...###...|....#....',
  triangle: '....#....|....#....|...###...|...#.#...|..##.##..|..##.##..|.#######.|.###.###.|#########',
  volant: '..#####..|.#.....#.|#.......#|#..###..#|#########|#..###..#|#...#...#|.#..#..#.|..#####..',
  reglage: '.#...#...|.#...#..#|###..#..#|.#..###.#|.#...#..#|.#...#.##|.#...#..#|.#...#..#|.#...#..#',
  maj: '...###...|...###...|...###...|.#######.|..#####..|...###...|....#....|.........|#########',
  marche: '....#....|.#..#..#.|#...#...#|#...#...#|#.......#|#.......#|#.......#|.#.....#.|..#####..',
  son: '....#....|...##..#.|.####...#|.####.#.#|.####.#.#|.####.#.#|.####...#|...##..#.|....#....',
  lumiere: '....#....|.#.....#.|...###...|..#####..|#.#####.#|..#####..|...###...|.#.....#.|....#....',
};
export const icone = n => `<svg class="i" viewBox="0 0 9 9" aria-hidden="true">${(D[n] || D.eclair).split('|').map((l, y) => [...l].map((c, x) => c == '#' ? `<circle cx="${x + .5}" cy="${y + .5}" r=".46"/>` : '').join('')).join('')}</svg>`;

// Petites scènes de 32 x 16 points, calculées par le téléphone. p : tableau de 32*16*4 octets ; t : secondes ; e : {act, vroum, niveau}
const bruit = (x, y) => { const s = Math.sin(x * 12.99 + y * 78.23) * 43758.55; return s - Math.floor(s); };
const doux = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, l = (p, q, k) => p + (q - p) * k * k * (3 - 2 * k); return l(l(bruit(a, b), bruit(a + 1, b), u), l(bruit(a, b + 1), bruit(a + 1, b + 1), u), v); };
const PLOT = ['...###...', '...###...', '...ooo...', '..#####..', '..ooooo..', '..###o#..', '.####o##.', '.####o##.', '.#o##o##.', '####oo###', '.........', '#########'];
const FEUX = {A: [[80, 0, 40], [255, 30, 120], [255, 120, 190], [255, 225, 240]], C: [[0, 10, 70], [0, 70, 255], [40, 170, 255], [220, 245, 255]], '': [[60, 8, 0], [255, 60, 0], [255, 150, 10], [255, 240, 170]]};
const plot = (met, X, Y, k = 1) => PLOT.forEach((l, y) => [...l].forEach((c, x) => c != '.' && met(X + x, Y + y, c == 'o' ? [255 * k, 240 * k, 215 * k] : [255 * k, 90 * k, 25 * k])));
const SCENES = {
  feu(met, t, e) {
    const C = FEUX[e.act] || FEUX[''], h = e.act ? 15 : 7 + 9 * e.vroum;
    for (let x = 0; x < 32; x++) for (let y = 0; y < 16; y++) {
      const v = doux(x * .32, y * .28 + t * 3.2) * .75 + doux(x * .8, y * .5 + t * 6) * .35, k = v * 1.5 - (15 - y) / h; if (k <= 0) continue;
      const q = Math.min(2.999, k * 3.4), i = Math.floor(q), f = q - i; met(x, y, [0, 1, 2].map(j => C[i][j] + (C[i + 1][j] - C[i][j]) * f));
    }
  },
  route(met, t, e) {
    const v = t * (e.act ? 1.6 : .7 + 2 * e.vroum), g = e.act == 'A' || e.act == 'C' ? Math.floor(t * 3) & 1 : -1;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
      if (y < 9) { const d = Math.hypot(x - 15.5, (y - 7) * 1.05), k = y / 8; if (d < 5.2 && !(y > 5 && y % 2)) met(x, y, [255, 215 - y * 22, 60 + y * 8]); else met(x, y, g < 0 ? [70 + 150 * k, 10 + 45 * k, 110 + 10 * k] : g ^ (x > 15) ? [20, 40, 190] : [170, 10, 30]); }
      else { const z = 1 / (y - 8.2), c = Math.abs(x - 15.5) * z, r = c < 1.6; met(x, y, c < .14 && (z * 5 + v) % 1 < .5 ? [255, 240, 180] : r ? c > 1.35 ? [255, 60, 160] : [22, 16, 42] : [60, 10, 75]); }
    }
    for (const X of [3, 27]) { for (let y = 4; y < 11; y++) met(X, y, [15, 5, 25]); for (const [a, b] of [[-2, 4], [-1, 3], [0, 3], [1, 3], [2, 4], [-3, 5], [3, 5]]) met(X + a, b, [10, 40, 35]); }
  },
  plot(met, t, e) {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const a = Math.atan2(y - 8, x - 16), d = Math.hypot(x - 16, y - 8), k = Math.max(0, 1 - d / (13 + 5 * e.vroum)) * (.45 + .55 * Math.max(0, Math.sin(a * 8 + t * .9))); met(x, y, e.act == 'C' ? [150 * k, 40 * k, 230 * k] : [230 * k, 140 * k, 20 * k]); }
    if (e.act == 'C') for (const i of [0, 1, 2]) plot(met, 1 + i * 11, 2 + (Math.sin(t * 13 + i * 2) > 0 ? 1 : 0)); else plot(met, 12, 2 + (e.act && Math.sin(t * 9) > 0 ? 1 : 0));
  },
  barres(met, t, e) {
    if (e.act == 'B') { const k = Math.floor(t * 4) & 1 ? 40 : 110; for (let i = 0; i < 512; i++) if ((i & 31) % 8 < 5) met(i & 31, i >> 5, [k, k, k * 1.1]); return; }  // jamais de vrai flash sur le téléphone
    if (e.act == 'C') { for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const u = (x - 15.5) / 6.5, v = (y - 8) / 6.5, d = u * u + v * v; if (d < 1) { const z = Math.sqrt(1 - d), h = Math.floor(Math.atan2(u, z) * 3 + t * 1.5), w = Math.floor(v * 3.4), k = .35 + .65 * bruit(h, w); met(x, y, [[255, 60, 170], [150, 70, 255], [50, 170, 255], [255, 140, 40]][(h + w & 3 + 4) & 3].map(c => c * k)); } else if (bruit(Math.floor(x / 2 - t * 2), y >> 1) > .86) met(x, y, [90, 50, 150]); } return; }
    if (e.act == 'A') { for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const a = Math.atan2(y - 7.5, x - 15.5), d = Math.hypot(x - 15.5, y - 7.5); if (Math.sin(a * 9) > .15) met(x, y, [255, 60, 170].map((c, i) => c * (.25 + .75 * Math.max(0, Math.sin(d * .5 - t * 9))) * (i == 1 && d < 4 ? 3 : 1))); } return; }
    for (let b = 0; b < 16; b++) { const h = Math.max(1, Math.min(15, (3 + 9 * doux(b * .7, t * 2.4)) * (.55 + .9 * e.niveau))), n = Math.round(h); for (let j = 0; j < n; j++) { const c = j == n - 1 ? [255, 255, 255] : [130 + 125 * Math.sin(b * .4 + t * .5), 40 + 60 * j / 15, 255 - 90 * j / 15]; met(b * 2, 15 - j, c); met(b * 2 + 1, 15 - j, c.map(v => v * (j == n - 1 ? 1 : .55))); } }
  },
  feux(met, t, e) {
    const on = t / .75 % 1 < .62, f = t / .75 % 1 / .62;
    for (let y = 5; y < 11; y++) for (let x = 0; x < 32; x++) if ((y == 5 || y == 10) && (x < 9 || x > 22)) met(x, y, [150, 12, 8]);
    if (!e.act) return plot(met, 12, 2);
    if (e.act == 'B') { for (let y = 1; y < 15; y++) for (const s of [-1, 1]) for (const w of [0, 1]) if (y < 14) met(Math.round(15.5 + s * (y * .55 + w)), y, on ? [255, 40, 20] : [70, 8, 4]); for (let x = 7; x < 25; x++) met(x, 14, on ? [255, 40, 20] : [70, 8, 4]); }
    for (const s of e.act == 'A' ? [-1] : e.act == 'C' ? [1] : [-1, 1]) for (let i = 0; i < (e.act == 'B' ? 2 : 4); i++) if (on && f * 5 > i) for (let y = 1; y < 15; y++) for (const w of [0, 1, 2]) { const x = 15.5 + s * ((e.act == 'B' ? 9 : 0) + i * 5 + 4 - Math.abs(y - 7.5) * .6 + w * .9); met(Math.round(x), y, [255, 135, 10]); }
  },
  jeux(met, t) {
    const n = Math.floor(t * 7), P = i => { const k = (i % 88 + 88) % 88; return k < 30 ? [1 + k, 1] : k < 43 ? [30, 1 + k - 29] : k < 73 ? [30 - (k - 43), 14] : [1, 14 - (k - 73)]; };
    for (let i = 0; i < 14; i++) { const [x, y] = P(n - i); met(x, y, i ? [20, 220 - i * 11, 80] : [220, 255, 220]); }
    const [X, Y] = P((Math.floor(n / 22) + 1) * 22); met(X, Y, [255, 50, 40]);
    const bx = 15.5 + 9 * Math.sin(t * 1.5), by = 7.5 + 4 * Math.sin(t * 2.1); met(Math.round(bx), Math.round(by), [255, 255, 255]);
    for (const j of [-1, 0, 1]) { met(5, Math.round(by + j), [255, 120, 30]); met(26, Math.round(by * .8 + 1.5 + j), [60, 140, 255]); }
  },
  J(met, t) { for (let i = 0; i < 512; i++) { const k = bruit(i, 3) * .5 + .5 * Math.sin(t * .8 + bruit(i, 9) * 6.3); if (k > .72) met(i & 31, i >> 5, [16, 60, 68]); } plot(met, 12, 2); },
  noir() {},
};
export function peint(c, scene, t, e = {act: '', vroum: 0, niveau: .4}) {  // c : canvas de 32 x 16
  const x = c.getContext('2d'), im = c.im ||= x.createImageData(32, 16), p = im.data;
  for (let i = 0; i < 2048; i += 4) { p[i] = 18; p[i + 1] = 58; p[i + 2] = 66; p[i + 3] = 255; }
  (SCENES[scene] || SCENES.J)((X, Y, c) => { if (X < 0 || X > 31 || Y < 0 || Y > 15) return; const i = (Y * 32 + X) * 4; p[i] = Math.max(18 * (1 - c[0] / 128), c[0]); p[i + 1] = Math.max(58 * (1 - (c[0] + c[1] + c[2]) / 160), c[1]); p[i + 2] = Math.max(66 * (1 - (c[0] + c[1] + c[2]) / 160), c[2]); }, t, e);
  x.putImageData(im, 0, 0);
}
