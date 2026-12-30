// Dialogue avec le fauteuil, sans rien de la page. « lien » : {commande(octets), donnees(octets), surMessage, surFin, bloc}
export const OP = {INFO: 1, CODE: 2, ETAT: 3, REGLE: 4, BOUTON: 5, MICRO: 6, MOUVEMENT: 7, MODES: 8, FICHIER: 0x20, FICHIER_FIN: 0x21, EFFACE: 0x22, LISTE: 0x23, PROGRAMME: 0x30, PROGRAMME_FIN: 0x31, CONFIRME: 0x32, ABANDON: 0x3F, MORCEAU: 0x40, JEU: 0x41};
export const ETATS = ['OK', 'commande inconnue', 'code demandé', 'code faux', 'il faut attendre', 'demande refusée', 'plus assez de place', 'écriture impossible', 'fichier abîmé pendant le transfert', 'transfert déjà en cours', "ce fichier n'est pas un programme du fauteuil", 'reprise', "aucun code n'est enregistré dans le fauteuil"];
export const OK = 0, REFUSE = 3, ATTENDRE = 4, REPRENDRE = 11, SANS_CODE = 12;
const TOURS = 20000, FENETRE = 4096, te = new TextEncoder(), td = new TextDecoder(), dodo = ms => new Promise(r => setTimeout(r, ms));
const u32 = n => [n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24], lit32 = (d, i) => (d[i] | d[i + 1] << 8 | d[i + 2] << 16 | d[i + 3] << 24) >>> 0;
export const hexa = d => [...d].map(v => v.toString(16).padStart(2, '0')).join('');
export const somme = async d => new Uint8Array(await crypto.subtle.digest('SHA-256', d));

export class Erreur extends Error { constructor(etat, suite) { super(ETATS[etat] || 'réponse inconnue'); this.etat = etat; this.suite = suite; } }

export class Fauteuil {
  constructor(lien) {
    this.lien = lien; this.id = 0; this.attente = new Map(); this.file = Promise.resolve(); this.fini = false;
    lien.surMessage = m => this.recoit(m);
    lien.surFin = () => { this.fini = true; for (const a of this.attente.values()) a.non(new Error('connexion perdue')); this.attente.clear(); this.reveil?.(); };
  }
  recoit(m) {
    if (m[0] == OP.MORCEAU) { this.accuse = {etat: m[2], pos: lit32(m, 3)}; this.reveil?.(); return; }
    if (m[0] == OP.JEU) { if (m.length == 103) this.surJeu?.({ecran: m[3] & 15, pong: !!(m[3] & 16), deux: !!(m[3] & 32), scores: [m[4], m[5]], moitie: m[6], points: m.slice(7)}); return; }
    const a = this.attente.get(m[1]);
    if (!a || a.op != m[0]) return;
    this.attente.delete(m[1]);
    m[2] == OK ? a.oui(m.slice(3)) : a.non(new Erreur(m[2], m.slice(3)));
  }
  // une commande à la fois : le Bluetooth du téléphone refuse deux écritures en même temps
  va(op, d = [], delai = 6000) {
    const r = this.file.then(() => new Promise((oui, non) => {
      if (this.fini) return non(new Error('connexion perdue'));
      const id = this.id = this.id % 255 + 1, t = setTimeout(() => { this.attente.delete(id); non(new Error('le fauteuil ne répond pas')); }, delai);
      const f = g => v => { clearTimeout(t); g(v); };
      this.attente.set(id, {op, oui: f(oui), non: f(non)});
      this.lien.commande(new Uint8Array([op, id, ...d])).catch(e => { this.attente.delete(id); f(non)(e); });
    }));
    this.file = r.catch(() => {});
    return r;
  }
  async info() {
    const d = await this.va(OP.INFO);
    return {protocole: d[0], code: !!d[1], admis: !!d[2], defi: d.slice(3, 19), sel: d.slice(19, 35), version: td.decode(d.slice(35))};
  }
  static async cle(code, sel) {
    const k = await crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: TOURS}, k, 256));
  }
  async entre(cle) {  // cle : 32 octets tirés du code. Le code lui-même n'est jamais envoyé
    const i = await this.info(), k = await crypto.subtle.importKey('raw', cle, {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
    await this.va(OP.CODE, new Uint8Array(await crypto.subtle.sign('HMAC', k, i.defi)));
  }
  async etat() { return JSON.parse(td.decode(await this.va(OP.ETAT))); }
  regle(quoi, v) { return this.va(OP.REGLE, [quoi, v]); }
  bouton(b, appuye) { return this.va(OP.BOUTON, [b, appuye ? 1 : 0]); }
  async micro() { const d = await this.va(OP.MICRO); return {db: d[0] << 24 >> 24, basses: d[1], bpm: d[2], signal: !!(d[3] & 1), joue: !!(d[3] & 2), musique: !!(d[3] & 4), reglable: d.length > 7, fond: d[4] << 24 >> 24, marge: d[5] / 5, seuil: d[6] / 5, calme: d[7] << 24 >> 24}; }
  async modes() { try { return td.decode(await this.va(OP.MODES)).split('\n').filter(Boolean); } catch (e) { if (e.etat != 1) throw e; return null; } }  // null : programme d'avant jeux-7
  async mouvement() { const d = await this.va(OP.MOUVEMENT); return {ok: !!(d[0] & 1), connu: !!(d[0] & 2), sda: !!(d[0] & 4), scl: !!(d[0] & 8), inverse: !!(d[0] & 16), sda0: !!(d[0] & 32), scl0: !!(d[0] & 64), secousse: d[1] / 10, tourne: d[2], poussees: d[3], freins: d[4], rates: d[5] || 0, pertes: d[6] || 0, secousses: d[7] || 0}; }
  efface(nom) { return this.va(OP.EFFACE, te.encode(nom)); }
  async liste() {
    const l = new Map();
    for (let i = 0; i < 500; i++) { const d = await this.va(OP.LISTE, [i & 255, i >> 8]); if (!d.length) break; l.set(td.decode(d.slice(4)), lit32(d, 0)); }
    return l;
  }
  async confirme() {  // attend que le nouveau programme ait assez tourné
    for (let i = 0; i < 40; i++) {
      try { await this.va(OP.CONFIRME); return; } catch (e) { if (e.etat != ATTENDRE) throw e; await dodo(Math.min(e.suite[0] || 1, 5) * 1000); }
    }
    throw new Error('le nouveau programme ne se confirme pas');
  }
  async envoie(nom, d, avance = () => {}) {  // nom vide : c'est le programme
    const op = nom ? OP.FICHIER : OP.PROGRAMME;
    this.accuse = null;
    await this.va(op, [...u32(d.length), ...await somme(d), ...te.encode(nom || '')]);
    try {
      const pas = Math.min(480, this.lien.bloc - 4);
      let o = 0, sur = 0, muet = 0;
      while (sur < d.length) {
        if (this.fini) throw new Error('connexion perdue');
        const a = this.accuse;
        if (a) {
          this.accuse = null; muet = 0;
          if (a.etat == REPRENDRE) o = sur = a.pos;
          else if (a.etat != OK) throw new Erreur(a.etat);
          else { sur = a.pos; if (o < sur) o = sur; }
          avance(sur / d.length);
        } else if (o < d.length && o - sur < FENETRE) {
          const p = d.subarray(o, o + pas), m = new Uint8Array(4 + p.length);
          m.set(u32(o)); m.set(p, 4);
          await this.lien.donnees(m);
          o += p.length;
        } else {
          await new Promise(r => { this.reveil = r; setTimeout(r, 1500); });
          this.reveil = null;
          if (!this.accuse) { if (++muet > 8) throw new Error('le fauteuil ne répond plus'); o = sur; }  // tout renvoyer depuis le dernier accusé
        }
      }
      await this.va(nom ? OP.FICHIER_FIN : OP.PROGRAMME_FIN, [], 20000);
    } catch (e) { if (!this.fini) await this.va(OP.ABANDON).catch(() => {}); throw e; }
  }
}
