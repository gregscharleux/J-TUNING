import {Fauteuil, REFUSE, ATTENDRE, hexa, somme} from './fauteuil.js';
import {MODES, MESSAGES, BANDE, icone, peint} from './modes.js';
const $ = i => document.getElementById(i), tous = s => [...document.querySelectorAll(s)], dodo = ms => new Promise(r => setTimeout(r, ms));
const U = n => `7b1e000${n}-5f0a-4c1b-9d57-fa07e0110001`, lis = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, ecris = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let appareil, f, cle, garde, plan, veille, noms = [], direct = false, e = {}, vue = 'piloter', travail = false, voulu = false, bas = 0, niveau = .4, choisi = '', changeA = 0;
const dit = t => $('dit').textContent = t;
let tAvis; const avis = t => { $('avis').textContent = t; $('avis').hidden = false; clearTimeout(tAvis); tAvis = setTimeout(() => $('avis').hidden = true, 4500); };
const tente = p => p.catch(x => { if (f && !f.fini) avis(`Échec : ${x.message}.`); });
const fiche = () => MODES[e.mode] || {titre: e.mode || '', scene: 'J', couleur: '#ff5a1f', boutons: [['A', 'A', 'eclair', '#ff5a1f'], ['B', 'B', 'eclair', '#ffab1f'], ['C', 'C', 'eclair', '#43d9ff']]};

// ---- Connexion
async function ouvre() {
  // Chrome refuse deux demandes Bluetooth à la fois : tout passe par une file, et on réessaie si une ancienne demande traîne encore
  let file = Promise.resolve();
  const tour = fn => { const p = file.then(async () => {
    for (let i = 0; ; i++) try { return await fn(); } catch (x) { if (i > 11 || !/in progress/i.test(x.message)) throw x; await dodo(100 + 50 * i); }
  }); file = p.catch(() => {}); return p; };
  try {
    const s = await tour(() => appareil.gatt.connect()), sv = await tour(() => s.getPrimaryService(U(1)));
    const r = await tour(() => sv.getCharacteristic(U(3))), c = await tour(() => sv.getCharacteristic(U(4))), d = await tour(() => sv.getCharacteristic(U(5)));
    const t = await tour(() => r.readValue()), lien = {bloc: Math.max(20, t.getUint16(1, true) - 3), commande: m => tour(() => c.writeValueWithResponse(m)), donnees: m => tour(() => d.writeValueWithoutResponse(m))};
    c.addEventListener('characteristicvaluechanged', x => { const v = x.target.value; lien.surMessage?.(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); });
    await tour(() => c.startNotifications());
    const fin = () => { appareil.removeEventListener('gattserverdisconnected', fin); lien.surFin(); perdu(); };
    appareil.addEventListener('gattserverdisconnected', fin);
    return new Fauteuil(lien);
  } catch (x) { appareil.gatt.disconnect(); throw x; }  // repartir de zéro au prochain essai
}
const connecteur = window.fauxFauteuil || {choisit: () => navigator.bluetooth.requestDevice({filters: [{services: [U(1)]}]}), ouvre};
function accueil(t, bouton = true) { $('app').hidden = true; $('accueil').hidden = false; $('code').hidden = true; $('connecte').hidden = !bouton; dit(t); $('guide').close(); veille?.release?.(); }
let reprise = 0;
async function perdu() {  // coupure : on cherche le même fauteuil pendant une minute, sans rien redemander
  relacheTout(); finJeu();
  if (travail) return;
  if (!voulu || !cle) return accueil('Fauteuil déconnecté.');
  const moi = ++reprise, fin = Date.now() + 60000;
  accueil('Connexion perdue. Je cherche le fauteuil…'); $('connecte').textContent = 'Choisir le fauteuil';
  while (moi == reprise && Date.now() < fin) {
    await dodo(1500); if (moi != reprise) return;
    try { const g = await connecteur.ouvre(); if (moi != reprise) return; f = g; await f.entre(cle); return await pret(); } catch {}
  }
  if (moi == reprise) accueil('Fauteuil introuvable. Vérifie qu\'il est allumé.');
}
window.perdu = perdu;
async function demarre() {
  const i = await f.info();
  if (!i.code) return dit("Aucun code n'est enregistré dans le fauteuil : il faut le définir par USB.");
  if (i.protocole != 1) return dit('Cette app est trop ancienne pour ce fauteuil. Ferme-la et rouvre-la avec Internet.');
  garde = 'cle-' + hexa(i.sel);
  const m = localStorage.getItem(garde);
  if (m) { try { cle = Uint8Array.from(m.match(/../g), h => parseInt(h, 16)); await f.entre(cle); return await pret(); } catch (x) { if (x.etat != REFUSE) throw x; localStorage.removeItem(garde); } }
  $('code').hidden = false; $('chiffres').value = ''; $('chiffres').focus(); dit('Connecté. Entre le code du fauteuil.');
}
const attend = x => { const s = x.suite?.length > 1 && (x.suite[0] | x.suite[1] << 8); return s ? ` Réessaie dans ${s} s.` : ''; };
$('connecte').onclick = async () => {
  if (!window.fauxFauteuil && !navigator.bluetooth) return dit('Ce navigateur ne sait pas se connecter. Utilise Chrome sur Android ou sur ordinateur.');
  reprise++; $('connecte').disabled = true;
  try { dit('Choisis « J TUNING » dans la liste.'); appareil = await connecteur.choisit(); dit('Connexion…'); f = await connecteur.ouvre(); $('connecte').hidden = true; await demarre(); }
  catch (x) { appareil?.gatt?.disconnect(); $('connecte').hidden = false; dit(x.name == 'NotFoundError' ? 'Aucun fauteuil choisi.' : `Échec : ${x.message}.${attend(x)}`); }
  $('connecte').disabled = false;
};
$('code').onsubmit = async ev => {
  ev.preventDefault();
  try {
    dit('Vérification…');
    const i = await f.info(); cle = await Fauteuil.cle($('chiffres').value, i.sel);
    await f.entre(cle);
    if ($('retient').checked) localStorage.setItem(garde, hexa(cle));
    await pret();
  } catch (x) { $('chiffres').value = ''; dit(x.etat == REFUSE ? 'Code faux.' + attend(x) : x.etat == ATTENDRE ? "Trop d'essais." + attend(x) : `Échec : ${x.message}.`); }
};
async function pret() {
  f.surJeu = surJeu; voulu = true;
  const l = await f.modes(); direct = !!l; noms = l || Object.keys(MODES);
  try { veille = await navigator.wakeLock?.request('screen'); } catch {}
  await montre(); if (!direct && e.modes < noms.length) noms = noms.filter(n => n != 'JEUX');
  tuiles(); $('accueil').hidden = true; $('app').hidden = false; va('piloter'); taille();
  if (e.essai) { avis('Vérification du nouveau programme…'); await tente(f.confirme().then(() => avis('Mise à jour confirmée.'))); }
  tente(cherche());
}
document.addEventListener('visibilitychange', async () => { if (document.hidden) relacheTout(); else if (!$('app').hidden) try { veille = await navigator.wakeLock?.request('screen'); } catch {} });

// ---- Écran principal
function tuiles() {
  $('modes').replaceChildren(...noms.map(n => {
    const m = MODES[n], b = document.createElement('button'), k = document.createElement('span'), c = document.createElement('canvas'), t = document.createElement('span');
    b.dataset.n = n; b.style.setProperty('--k', m?.couleur || '#ff5a1f'); k.className = 'cadre'; c.className = 'ecran'; c.width = 32; c.height = 16; c.setAttribute('aria-hidden', 'true'); t.textContent = m?.titre || n;
    k.append(c); b.append(k, t); b.onclick = () => choisit(n); return b;
  })); affiche(true);
}
async function choisit(n) {
  if (e.marche === false) return avis('Rallume d\'abord le fauteuil.');
  if (n == e.mode) return;
  navigator.vibrate?.(12); relacheTout(); finJeu(); e.mode = n; e.act = ''; changeA = Date.now(); affiche();
  await tente((async () => {
    if (direct) await f.regle(6, noms.indexOf(n));
    else for (let i = 0; i < noms.length + 1; i++) { if ((await f.etat()).mode == n) break; await f.bouton(3, true); await dodo(60); await f.bouton(3, false); await dodo(180); }  // ancien programme : on avance mode par mode
    changeA = 0; await montre();
  })());
}
let vuMode = null;
function affiche(force) {
  const m = fiche(), allume = e.marche !== false;
  document.body.style.setProperty('--m', m.couleur); $('mode').textContent = allume ? m.titre : 'Éteint';
  $('marche').className = allume ? '' : 'non'; $('marche').setAttribute('aria-label', allume ? 'Éteindre' : 'Allumer');
  for (const b of $('modes').children) b.setAttribute('aria-pressed', allume && b.dataset.n == e.mode);
  if (force || vuMode != e.mode) {
    vuMode = e.mode; choisi = '';
    $('vroum').hidden = !m.vroum; $('vroum').innerHTML = `<span></span><small>Reste appuyé pour accélérer</small>`; $('vroum').firstChild.textContent = m.vroum || '';
    $('effets').hidden = !m.boutons.length; $('effets').replaceChildren(...m.boutons.map(([l, nom, ic, k]) => { const b = document.createElement('button'), t = document.createElement('span'); b.dataset.l = l; b.dataset.b = {A: 4, B: 5, C: 6}[l]; b.style.setProperty('--k', k); b.innerHTML = icone(ic); t.textContent = nom; b.append(t); appui(b); return b; }));
    $('personnes').hidden = !(m.bande && direct); $('pad').hidden = $('aide').hidden = !m.jeu; $('mots').hidden = !!m.jeu; $('bpm').textContent = '';
  }
  $('actions').style.opacity = allume ? 1 : .35; $('actions').inert = !allume;
  for (const b of $('effets').children) b.classList.toggle('on', e.act == b.dataset.l);
  if (e.act != 'A') choisi = ''; for (const b of $('bande').children) b.classList.toggle('on', b.textContent == choisi);
}
async function montre() {
  const x = await f.etat(); if (Date.now() - changeA < 2500) { x.mode = e.mode; x.act = e.act; }  // un changement est en route : ne pas revenir en arrière à l'écran
  e = x;
  for (const [k, i] of [['lum', 'lum'], ['vol', 'vol'], ['vroum', 'vroumv']]) if (k in e && document.activeElement != $(i)) curseur(i, e[k]);
  $('pousse').checked = !!e.pousse; $('matrices').hidden = !('sens' in e); for (const m of [1, 2, 4]) $('m' + m).checked = !!(e.sens & m);
  $('apprend').disabled = !e.avant;
  affiche(); return e;
}
const curseur = (i, v) => { $(i).value = v; $(i).style.setProperty('--v', (v - $(i).min) / ($(i).max - $(i).min) * 100 + '%'); $('o' + i).textContent = v + ' %'; };
[['lum', 0], ['vol', 1], ['vroumv', 2]].forEach(([i, q]) => { let t; $(i).oninput = () => { curseur(i, +$(i).value); clearTimeout(t); t = setTimeout(() => tente(f.regle(q, +$(i).value)), 120); }; $(i).onchange = () => $(i).blur(); });
const tenus = new Map(), relacheTout = () => { for (const l of [...tenus.values()]) l(); };
function appui(b) {
  const n = +b.dataset.b;
  const lache = () => { if (!tenus.has(b)) return; tenus.delete(b); b.classList.remove('on'); if (n == 5) bas = 0; if (f.fini) return; tente(f.bouton(n, false).then(() => n > 3 && n < 7 && !enJeu && dodo(120).then(montre))); };
  const presse = () => { if (tenus.has(b) || !f || f.fini) return; tenus.set(b, lache); b.classList.add('on'); navigator.vibrate?.(n == 5 ? 25 : 12); if (n == 5) bas = 1; tente(f.bouton(n, true)); };
  b.onpointerdown = x => { try { b.setPointerCapture(x.pointerId); } catch {} presse(); }; b.onpointerup = b.onpointercancel = lache; b.oncontextmenu = x => x.preventDefault();
  b.onkeydown = x => { if ((x.key == ' ' || x.key == 'Enter') && !x.repeat) presse(); }; b.onkeyup = b.onblur = lache;
}
tous('[data-b]').forEach(appui);
$('mots').append(...MESSAGES.map(([l, t]) => { const b = document.createElement('button'); b.textContent = t; b.dataset.b = {X: 7, Y: 8, Z: 9}[l]; appui(b); return b; }));
$('bande').append(...BANDE.map((n, i) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { navigator.vibrate?.(12); choisi = n; e.act = 'A'; affiche(); tente(f.regle(7, i).then(() => dodo(200)).then(montre).then(() => { if (e.act == 'A') { choisi = n; affiche(); } })); }; return b; }));
$('marche').onclick = async () => {
  $('marche').disabled = true; relacheTout();
  await tente((async () => { if (direct) await f.regle(8, e.marche === false ? 1 : 0); else { await f.bouton(11, true); await dodo(2200); await f.bouton(11, false); } finJeu(); await dodo(100); await montre(); })());
  $('marche').disabled = false;
};
$('marche').innerHTML = icone('marche'); $('i-son').innerHTML = icone('son'); $('i-lum').innerHTML = icone('lumiere');
for (const [c, n] of [['h', 'haut'], ['b', 'bas'], ['g', 'gauche'], ['dr', 'droite']]) $('pad').querySelector('.' + c).innerHTML = icone(n);
for (const b of tous('nav button')) { b.insertAdjacentHTML('afterbegin', icone(b.dataset.i)); b.onclick = () => va(b.dataset.v); }
function va(v) { if (v != vue) relacheTout(); vue = v; for (const b of tous('nav button')) b.dataset.v == v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); for (const x of ['piloter', 'reglages', 'maj']) $('v-' + x).hidden = x != v; scrollTo(0, 0); if (v == 'reglages') tests(); if (v == 'maj' && !travail && !plan) tente(cherche()); }

// ---- Aperçus : des multiples de 32 points, pour des ronds réguliers
function taille() { const l = Math.min(innerWidth, 520) - 24; const k = Math.floor(l / 32) * 32; $('grand').style.width = k + 'px'; $('grand').style.height = k / 2 + 'px'; }
addEventListener('resize', taille); taille();
const calmeSvp = matchMedia('(prefers-reduced-motion: reduce)'); let image = 0, vroum = 0;
(function anime(ms) {
  requestAnimationFrame(anime); if (document.hidden || ms - image < 50) return; image = ms;
  const t = calmeSvp.matches ? 2 : ms / 1000; vroum += ((bas && fiche().vroum ? 1 : 0) - vroum) * .16;
  if (vue != 'piloter' || $('app').hidden) return;
  if (!enJeu && !imageJeu) peint($('grand'), e.marche === false ? 'noir' : fiche().scene, t, {act: e.act || '', vroum, niveau});
  if (!((ms / 50 | 0) % 3)) for (const b of $('modes').children) peint(b.querySelector('canvas'), MODES[b.dataset.n]?.scene || 'J', t * .7);
})(0);

// ---- Suivi : la manette du fauteuil change aussi le mode et le volume
(async function suit() {
  for (let i = 0; ; i++) {
    await dodo(450);
    if (!f || f.fini || travail || $('app').hidden || document.hidden || vue != 'piloter' || enJeu) continue;
    try {
      if (fiche().tempo && e.marche !== false) { const m = await f.micro(); niveau = m.signal ? Math.max(0, Math.min(1, (m.db + 55) / 35)) : .3; $('bpm').textContent = !m.signal ? 'Micro muet' : m.bpm ? m.bpm + ' BPM' : 'J\'écoute…'; }
      if (i % 4 == 0 && !tenus.size) await montre();
    } catch {}
  }
})();

// ---- Mode JEUX : le fauteuil envoie son image tout seul, en deux moitiés, au moins une fois par seconde. Voir jeux.h
let enJeu = false, imageJeu = false, tJeu;
const TEINTES = [[18, 58, 66], [255, 122, 26], [34, 224, 90], [47, 139, 255], [255, 255, 255], [255, 48, 48], [255, 63, 174], [110, 120, 120]];
function finJeu() { clearTimeout(tJeu); enJeu = imageJeu = false; $('app').classList.remove('partie'); }
function surJeu(m) {
  if (travail || (e.mode != 'JEUX' && Date.now() - changeA < 2500)) return;
  clearTimeout(tJeu); tJeu = setTimeout(() => { finJeu(); if (f && !f.fini) tente(montre()); }, 2500);
  enJeu = m.ecran > 0; imageJeu = true;
  if (e.mode != 'JEUX' && !fiche().jeu) { e.mode = 'JEUX'; e.act = ''; affiche(); }
  $('quitte').disabled = !enJeu; $('app').classList.toggle('partie', enJeu);
  $('aide').textContent = !enJeu ? 'A ou B pour choisir un jeu.' : m.ecran == 1 ? 'À deux : la manette contre le téléphone.' : (m.deux ? 'Vert : la manette. Rose : le téléphone.' : 'Joue avec la manette ou le téléphone.') + (m.ecran == 5 ? ' A pour rejouer.' : '');
  const x = $('grand').getContext('2d'), im = x.getImageData(0, 0, 32, 16);
  for (let i = 0; i < 256; i++) { const b = i * 3, o = b >> 3, c = TEINTES[(m.points[o] | (m.points[o + 1] || 0) << 8) >> (b & 7) & 7], q = ((m.moitie * 8 + (i >> 5)) * 32 + (i & 31)) * 4; im.data[q] = c[0]; im.data[q + 1] = c[1]; im.data[q + 2] = c[2]; im.data[q + 3] = 255; }
  x.putImageData(im, 0, 0);
}
const FLECHES = {ArrowUp: 0, ArrowDown: 1, ArrowLeft: 2, ArrowRight: 3};  // au clavier, sur ordinateur
for (const [quoi, b] of [['keydown', true], ['keyup', false]]) addEventListener(quoi, x => { if (enJeu && x.key in FLECHES) { x.preventDefault(); if (!x.repeat) tente(f.bouton(FLECHES[x.key], b)); } });

// ---- Réglages et tests : rien n'est lu tant que la page est fermée
$('pousse').onchange = () => tente(f.regle(3, $('pousse').checked ? 1 : 0));
for (const m of [1, 2, 4]) $('m' + m).onchange = () => tente(f.regle(5, [1, 2, 4].reduce((s, k) => s + ($('m' + k).checked ? k : 0), 0)));
// N'efface rien sur le fauteuil : seulement le code gardé par ce téléphone. Deux appuis, car il faudra le retaper
{ const b = $('oublie'), mot = b.textContent; let t = 0;
  b.onclick = () => {
    clearTimeout(t);
    if (b.textContent == mot) { b.textContent = 'Tu connais le code ? Appuie encore'; avis('Rien ne s\'efface sur le fauteuil, mais il faudra retaper le code à 6 chiffres.'); t = setTimeout(() => { b.textContent = mot; }, 5000); return; }
    b.textContent = mot; localStorage.removeItem(garde); avis('Code oublié sur cet appareil. Il sera demandé à la prochaine connexion.');
  }; }
$('quitter').onclick = () => { voulu = false; reprise++; appareil?.gatt?.disconnect(); if (window.fauxFauteuil) accueil('Fauteuil déconnecté.'); };
let ecoute = 0, zero = [0, 0, 0], brut = [0, 0, 0], pause = false;
$('zero').onclick = () => { zero = [...brut]; compte(); };
const compte = () => ['npou', 'nfre', 'nsec'].forEach((i, k) => { if (brut[k] < zero[k]) zero[k] = 0; $(i).textContent = brut[k] >= 255 ? '255+' : brut[k] - zero[k]; });
const jauge = (i, v) => $(i).style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`;
async function tests() {
  const moi = ++ecoute; $('tmic').textContent = $('tacc').textContent = 'Lecture…';
  const i = await f.info().catch(() => ({})); $('infos').textContent = `Programme ${i.version || '?'}. ${e.manette ? 'Manette branchée' : 'Manette absente'}. ${Math.round((e.libre || 0) / 1024)} Ko libres pour des sons.`;
  while (moi == ecoute && vue == 'reglages' && f && !f.fini && !travail) {
    if (pause || document.hidden) { await dodo(200); continue; }
    try {
      const m = await f.micro(); if (moi != ecoute) return;
      $('calibre').disabled = !m.signal || !m.reglable; $('origine').hidden = !m.reglable || (m.seuil == 7 && m.calme == -52); $('seuil').hidden = !m.reglable;
      if (m.reglable) { jauge('mic', m.signal ? m.marge / 30 : 0); $('seuil').style.left = m.seuil / 30 * 100 + '%'; $('mic').className = m.musique ? 'ok' : ''; } else jauge('mic', (m.db + 90) / 70);
      $('tmic').textContent = !m.signal ? 'Aucun signal : vérifie les fils du micro.' : `${m.db} dB. ` + (m.joue ? 'Le fauteuil joue un son : écoute en pause.' : (m.reglable ? m.musique ? 'Musique reconnue. ' : 'Pas de musique. ' : '') + (m.bpm ? `Tempo : ${m.bpm}.` : '')) + (m.reglable ? '' : ' Installe la mise à jour pour le calibrer.');
      const a = await f.mouvement(); if (moi != ecoute) return;
      jauge('acc', a.ok ? a.secousse / 10 : 0); brut = [a.poussees, a.freins, a.secousses]; compte(); $('apprend').disabled = !a.ok; $('compte').hidden = !a.ok;
      $('tacc').textContent = a.ok ? `Il répond. ${a.connu ? "L'avant est connu." : "L'avant reste à apprendre."}${a.rates ? ` Lectures ratées : ${a.rates} %.` : ''}${a.pertes ? ` Décrochages : ${a.pertes}.` : ''}` : panne(a);
    } catch (x) { if (moi == ecoute && !f.fini) $('tmic').textContent = `Échec : ${x.message}.`; await dodo(800); }
    await dodo(150);
  }
}
const panne = a => 'Il ne répond pas. ' + (a.inverse ? 'Les deux fils sont inversés : SDA va sur la borne 19, SCL sur la 13.'
  : a.sda && a.scl ? 'Les deux fils arrivent bien, mais le module se tait. Éteins 10 s puis rallume. Si ça revient : contact du fil GND, fils SCL et SDA qui se touchent, ou module abîmé.'
  : !a.sda && !a.scl && !a.sda0 && !a.scl0 ? 'Aucun des deux fils ne répond : vérifie SDA (borne 19), SCL (borne 13), puis VCC et GND.'
  : [[a.sda, a.sda0, 'SDA (borne 19)'], [a.scl, a.scl0, 'SCL (borne 13)']].filter(x => !x[0]).map(x => `${x[2]} : ${x[1] ? 'bloqué à 0, il touche GND ou le module est mal alimenté' : 'fil débranché'}.`).join(' '));

// ---- Guides pas à pas. etape : attend le bouton ; renvoie false si on annule
let repond, annule = false;
$('gok').onclick = () => repond?.(true); $('gnon').onclick = () => { annule = true; repond?.(false); $('guide').close(); }; $('guide').oncancel = () => { annule = true; repond?.(false); };
function etape(titre, texte, bouton) { $('gt').textContent = titre; $('gp').textContent = texte; $('gok').hidden = !bouton; $('gok').textContent = bouton || ''; $('gnon').hidden = bouton == 'Fermer'; $('gj').hidden = !!bouton; jauge('gi', 0); if (!$('guide').open) $('guide').showModal(); return bouton ? new Promise(r => repond = r) : null; }
async function guide(fn) { pause = true; annule = false; try { await fn(); } catch (x) { if (!annule && !f.fini) { await etape('Ça n\'a pas marché', x.message + '.', 'Fermer'); } } $('guide').close(); pause = false; }
$('apprend').onclick = () => guide(async () => {
  if (!await etape("Apprendre l'avant", 'Fauteuil immobile, sur un sol plat. Appuie sur Commencer, puis pousse une fois tout droit, franchement.', 'Commencer')) return;
  await f.regle(4, 0); etape('Pousse tout droit', 'Une bonne poussée vers l\'avant, maintenant.');
  for (let i = 0; i < 24 && !annule; i++) { await dodo(500); jauge('gi', (i + 1) / 22); if ((await montre()).avant != 1) break; }
  if (!annule) await etape(e.avant == 3 ? 'C\'est appris' : 'Pas de poussée vue', e.avant == 3 ? 'Pousse encore une ou deux fois : le compteur « Poussées » doit monter.' : 'Recommence en poussant un peu plus fort.', 'Fermer');
});
const milieu = (l, p) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))];
async function mesure(s) {  // les temps où le fauteuil joue lui-même un son ne comptent pas
  const l = []; let vu = 0, joue = 0;
  while (vu < s && !annule) { await dodo(120); const m = await f.micro(); if (!m.signal) throw new Error('le micro ne donne aucun signal'); if (m.joue) { if (++joue > 80) throw new Error('le fauteuil joue un son. Attends qu\'il se taise'); continue; } l.push(m); vu += .15; jauge('gi', vu / s); }
  return l;
}
$('calibre').onclick = () => guide(async () => {
  if (!await etape('1. Le bruit de la pièce', 'Coupe la musique et ne parle pas pendant 6 secondes. Le bruit normal autour, lui, peut rester.', 'C\'est prêt')) return;
  etape('J\'écoute la pièce', 'Encore un peu de silence…');
  const avant = await f.micro(); let bon = false;
  try {
  await f.regle(10, 25); await dodo(700);  // plafond au plus haut le temps de mesurer
  const a = await mesure(2.5); if (annule) return;
  const calme = Math.round(Math.max(-52, Math.min(-30, milieu(a.map(m => m.fond), .95) + 3)));
  await f.regle(10, -calme); await dodo(500);
  const b = await mesure(2.5); if (annule) return;
  const fond = milieu(b.map(m => m.marge), .95);
  if (!await etape('2. La musique', 'Lance la musique au volume le plus faible que le fauteuil doit suivre.', 'Elle joue')) return;
  etape('J\'écoute la musique', 'Laisse-la jouer…');
  const c = await mesure(6); if (annule) return;
  const fort = milieu(c.map(m => m.marge), .4), seuil = Math.max(5, Math.min(15, Math.max(fond + 2.5, fond + (fort - fond) * .4)));
  if (fort < fond + 4) return await etape('Musique trop faible', 'Je ne la distingue pas assez du bruit de la pièce. Monte le son ou rapproche le fauteuil, puis recommence.', 'Fermer');
  await f.regle(9, Math.round(seuil * 5)); bon = true;
  await etape('Micro calibré', fort > fond + 10 ? 'La musique ressort bien du bruit de la pièce.' : 'Ça marche, mais la musique est à peine plus forte que la pièce. Monter un peu le son aiderait.', 'Fermer');
  } finally { if (!bon && !f.fini) await f.regle(10, -avant.calme); }  // annulé ou raté : on remet comme avant
});
$('origine').onclick = () => tente(f.regle(9, 35).then(() => f.regle(10, 52)).then(() => avis('Réglage d\'origine remis.')));

// ---- Mise à jour : mise-a-jour.json liste le programme et tous les fichiers voulus
let rate = '';  // raison du dernier échec : affichée tant qu'une installation n'a pas réussi, même après une reconnexion
async function cherche() {
  $('installe').hidden = true; $('cherche').hidden = true; $('tmaj').textContent = 'Recherche…'; $('maj').textContent = ''; $('omaj').classList.remove('neuf'); plan = null;
  try {
    const r = await fetch('mise-a-jour.json', {cache: 'no-store'}); if (!r.ok) throw 0;
    const m = await r.json(), i = await f.info(), l = await f.liste(), vus = lis('envoyes', {});
    const prog = m.programme && m.programme.version != i.version ? m.programme : null;
    // même taille mais contenu changé : on compare aussi avec ce que ce téléphone a envoyé
    const fic = m.fichiers.filter(x => l.get(x.nom) != x.taille || vus[x.nom] && vus[x.nom] != x.sha256).sort((a, b) => a.nom.startsWith('/modes/') - b.nom.startsWith('/modes/'));
    const trop = (m.retires || []).filter(n => l.has(n));
    plan = {prog, fic, trop};
    const o = (prog?.taille || 0) + fic.reduce((s, x) => s + x.taille, 0);
    if (!prog && !fic.length && !trop.length) { $('tmaj').textContent = 'Tout est à jour'; $('maj').textContent = `Le fauteuil a la version ${i.version}.`; }
    else {
      $('tmaj').textContent = 'Du nouveau pour le fauteuil';
      $('maj').textContent = `${[prog && `Le programme ${prog.version} (il a ${i.version})`, fic.length && `${fic.length} fichier${fic.length > 1 ? 's' : ''} de sons et de modes`, trop.length && `${trop.length} à retirer`].filter(Boolean).join(', ')}. Environ ${Math.max(1, Math.ceil(o / 14800 / 60))} min.`;
      $('installe').hidden = false; $('omaj').classList.add('neuf');
    }
  } catch { $('tmaj').textContent = 'Impossible de vérifier'; $('maj').textContent = 'Il faut Internet pour chercher une mise à jour. Le reste de l\'app marche sans.'; }
  if (rate) $('maj').textContent += ` Dernier essai raté : ${rate}.`;
  $('cherche').hidden = false;
}
$('cherche').onclick = () => tente(cherche());
async function charge(x) {
  const r = await fetch(x.fichier || '.' + x.nom, {cache: 'no-store'}), d = new Uint8Array(await r.arrayBuffer());
  if (!r.ok || d.length != x.taille || hexa(await somme(d)) != x.sha256) throw new Error(`téléchargement incomplet (${x.nom || 'programme'})`);
  return d;
}
$('installe').onclick = async () => {
  travail = true; finJeu(); $('installe').hidden = $('cherche').hidden = true; $('barre').hidden = false; $('barre').value = 0; tous('nav button').forEach(b => b.disabled = true);
  const note = (t, s = '') => { $('tmaj').textContent = t; $('maj').textContent = s; }; let bon = false;
  try {
    note('Téléchargement…');
    const {prog, fic, trop} = plan, tout = [];
    for (const x of [...fic, ...(prog ? [prog] : [])]) tout.push([x, await charge(x)]);  // tout avoir avant de toucher au fauteuil
    const total = tout.reduce((s, [, d]) => s + d.length, 0) || 1; let fait = 0; const t0 = Date.now();
    note('Installation…');
    for (const n of trop) await f.efface(n);
    for (const [x, d] of tout) {
      await f.envoie(x.nom || '', d, k => { const v = (fait + k * d.length) / total, s = (Date.now() - t0) / 1000; $('barre').value = v; $('maj').textContent = `${Math.round(v * 100)} %` + (s > 6 && v > .03 ? `, encore ${Math.max(1, Math.ceil(s / v * (1 - v) / 60))} min environ` : ''); });
      fait += d.length;
      if (x.nom) ecris('envoyes', {...lis('envoyes', {}), [x.nom]: x.sha256});
    }
    if (prog) {
      note('Le fauteuil redémarre…', 'Ne le débranche pas.');
      for (let i = 0; i < 30 && !f.fini; i++) await dodo(200);
      let ok = false;
      for (let i = 0; i < 20 && !ok; i++) { await dodo(1500); try { f = await connecteur.ouvre(); await f.entre(cle); ok = true; } catch {} }
      if (!ok) throw new Error('le fauteuil ne revient pas. Reconnecte-le dans les 5 minutes, sinon il reprend son ancien programme');
      if ((await f.info()).version != prog.version) throw new Error("le fauteuil a gardé l'ancien programme");
      note('Vérification…', 'Environ 30 secondes.'); await f.confirme();
    }
    bon = true; rate = '';
  } catch (x) { rate = x.message + ` (à ${Math.round($('barre').value * 100)} %)`; note('La mise à jour a échoué', x.message[0].toUpperCase() + x.message.slice(1) + '.'); }
  travail = false; $('barre').hidden = true; tous('nav button').forEach(b => b.disabled = false); $('cherche').hidden = false;
  if (f.fini) return perdu();
  if (bon) { await tente(pret()); va('maj'); avis('Mise à jour terminée.'); }
};
if (!window.fauxFauteuil && 'serviceWorker' in navigator && location.protocol == 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
