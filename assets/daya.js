/* DAYA — couche de données locale (phase de validation de marché).
   Tout est conservé dans le navigateur (localStorage). Aucun paiement n'est encaissé.
   Étape suivante prévue : brancher une base en ligne (ex. Supabase) derrière ces mêmes fonctions. */
(function () {
  const KEY = 'daya.v1';
  const empty = { users: [], session: null, interests: [], gifts: [], cagnottes: [], candidatures: [], messages: [], commandes: [], events: [] };

  function load() { try { return Object.assign({}, empty, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, empty); } }
  function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }
  function uid(p) { return (p || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }
  function now() { return new Date().toISOString(); }
  async function hash(s) {
    if (!(window.crypto && crypto.subtle)) return 'plain:' + s;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('daya|' + s));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  function track(type, data) { const db = load(); db.events.push({ type, data: data || {}, at: now() }); save(db); }

  const D = {
    track,
    /* ---- comptes ---- */
    user() { const db = load(); return db.users.find(u => u.id === db.session) || null; },
    async signup(f) {
      const db = load();
      const email = (f.courriel || '').trim().toLowerCase();
      if (!email || !f.motdepasse) throw new Error('Courriel et mot de passe requis.');
      if (db.users.some(u => u.courriel === email)) throw new Error('Un compte existe déjà avec ce courriel. Connectez-vous.');
      const u = { id: uid('u'), prenom: f.prenom || '', nom: f.nom || '', courriel: email, telephone: f.telephone || '', ville: f.ville || '', profil: f.profil || '', pw: await hash(f.motdepasse), createdAt: now(), cartes: [] };
      db.users.push(u); db.session = u.id; save(db);
      track('compte_cree', { ville: u.ville, profil: u.profil });
      return u;
    },
    async login(email, pw) {
      const db = load();
      const u = db.users.find(x => x.courriel === (email || '').trim().toLowerCase());
      if (u && u.fournisseur === 'google' && !u.pw) throw new Error('Ce compte utilise la connexion Google. Cliquez sur « Continuer avec Google ».');
      if (!u || u.pw !== await hash(pw)) throw new Error('Courriel ou mot de passe incorrect.');
      db.session = u.id; save(db); track('connexion'); return u;
    },
    logout() { const db = load(); db.session = null; save(db); },
    updateUser(patch) { const db = load(); const u = db.users.find(x => x.id === db.session); if (!u) return null; Object.assign(u, patch); save(db); return u; },
    requireUser(redirect) { const u = D.user(); if (!u) location.href = (redirect || 'connexion.html') + '?suite=' + encodeURIComponent(location.pathname.split('/').pop() + location.hash); return u; },

    /* ---- intérêt / accompagnement ---- */
    interest() { const u = D.user(); const db = load(); return db.interests.find(i => i.userId === (u && u.id)) || null; },
    saveInterest(patch) {
      const u = D.user(); if (!u) return null; const db = load();
      let i = db.interests.find(x => x.userId === u.id);
      if (!i) { i = { userId: u.id, createdAt: now() }; db.interests.push(i); }
      Object.assign(i, patch, { updatedAt: now() }); save(db);
      track('interet', { services: i.services, forfait: i.forfait, zone: i.zone }); return i;
    },

    /* ---- cartes-cadeaux (offrir seul) ---- */
    createGift(f) {
      const db = load(); const u = D.user();
      const g = Object.assign({ id: uid('cc'), code: 'DAYA-' + Math.random().toString(36).slice(2, 8).toUpperCase(), userId: u ? u.id : null, statut: 'préinscription', createdAt: now() }, f);
      db.gifts.push(g); save(db); track('carte_cadeau_intention', { forfait: g.forfait, montant: g.montant }); return g;
    },
    gifts() { const u = D.user(); const db = load(); if (!u) return []; return db.gifts.filter(g => g.userId === u.id || (g.courrielDest && g.courrielDest.toLowerCase() === u.courriel) || (u.cartes || []).includes(g.code)); },
    activateCard(code) {
      const db = load(); const u = db.users.find(x => x.id === db.session); if (!u) throw new Error('Connectez-vous.');
      code = (code || '').trim().toUpperCase();
      const g = db.gifts.find(x => x.code === code); const c = db.cagnottes.find(x => x.code === code);
      if (!g && !c) throw new Error('Aucune carte trouvée avec ce code.');
      u.cartes = u.cartes || []; if (!u.cartes.includes(code)) u.cartes.push(code); save(db); track('carte_activee', { code }); return g || c;
    },

    /* ---- cagnottes (offrir ensemble) ---- */
    createCagnotte(f) {
      const db = load(); const u = D.user();
      const c = Object.assign({ id: uid('cg'), code: 'DAYA-' + Math.random().toString(36).slice(2, 8).toUpperCase(), userId: u ? u.id : null, contributions: [], statut: 'ouverte', createdAt: now() }, f);
      db.cagnottes.push(c); save(db); track('cagnotte_creee', { forfait: c.forfait, objectif: c.objectif }); return c;
    },
    cagnotte(id) { return load().cagnottes.find(c => c.id === id) || null; },
    myCagnottes() { const u = D.user(); if (!u) return []; return load().cagnottes.filter(c => c.userId === u.id || (c.courrielOrg && c.courrielOrg.toLowerCase() === u.courriel) || (u.cartes || []).includes(c.code)); },
    contribute(id, f) {
      const db = load(); const c = db.cagnottes.find(x => x.id === id); if (!c) throw new Error('Cagnotte introuvable.');
      const u = D.user();
      const k = Object.assign({ id: uid('k'), userId: u ? u.id : null, createdAt: now() }, f);
      c.contributions.push(k); save(db); track('contribution_intention', { cagnotte: id, montant: k.montant }); return k;
    },
    myContributions() {
      const u = D.user(); if (!u) return [];
      const out = []; load().cagnottes.forEach(c => c.contributions.forEach(k => { if (k.userId === u.id || (k.courriel && k.courriel.toLowerCase() === u.courriel)) out.push(Object.assign({ cagnotte: c }, k)); }));
      return out;
    },
    total(c) { return (c.contributions || []).reduce((s, k) => s + (Number(k.montant) || 0), 0); },

    /* ---- candidatures ---- */
    apply(f) { const db = load(); const a = Object.assign({ id: uid('ca'), createdAt: now() }, f); db.candidatures.push(a); save(db); track('candidature', { ville: a.ville }); return a; },

    /* ---- commandes (forfait + facturation, sans paiement) ---- */
    commande(f) {
      const db = load(); const u = D.user();
      const c = Object.assign({ id: uid('co'), userId: u ? u.id : null, statut: 'en attente de paiement', createdAt: now() }, f);
      db.commandes.push(c); if (u) { const x = db.users.find(y => y.id === u.id); Object.assign(x, { prenom: f.facturation.prenom, nom: f.facturation.nom, telephone: f.facturation.telephone, ville: f.facturation.ville }); }
      save(db); track('commande_intention', { forfait: c.forfait, ville: f.facturation.ville }); return c;
    },
    facturation() { const u = D.user(); if (!u) return null; const l = load().commandes.filter(c => c.userId === u.id); return l.length ? l[l.length - 1].facturation : null; },

    /* ---- contact ---- */
    contact(f) { const db = load(); const m = Object.assign({ id: uid('m'), createdAt: now() }, f); db.messages.push(m); save(db); track('message_contact', { sujet: m.sujet }); return m; },

    /* ---- mesure (phase de validation) ---- */
    metrics() {
      const db = load();
      const count = (arr, key) => arr.reduce((m, x) => { const v = x[key] || '—'; m[v] = (m[v] || 0) + 1; return m; }, {});
      const services = {}; db.interests.forEach(i => (i.services || []).forEach(s => services[s] = (services[s] || 0) + 1));
      return { comptes: db.users.length, interets: db.interests.length, services, forfaits: count(db.interests, 'forfait'), cartes: db.gifts.length, cagnottes: db.cagnottes.length, contributions: db.cagnottes.reduce((s, c) => s + c.contributions.length, 0), zones: count(db.users, 'ville'), candidatures: db.candidatures.length, messages: db.messages.length, commandes: db.commandes.length, evenements: db.events.length };
    },
    export() { return JSON.stringify(load(), null, 2); },

    /* ---- utilitaires ---- */
    readPhoto(file) {
      if (!file) return Promise.resolve(null);
      return new Promise(res => { const img = new Image(); const url = URL.createObjectURL(file); img.onload = () => { const c = document.createElement('canvas'); const r = Math.min(1, 900 / img.width); c.width = img.width * r; c.height = img.height * r; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); }; img.onerror = () => res(null); img.src = url; });
    },
    money(n) { return new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 }).format(Number(n) || 0); },
    date(s) { if (!s) return ''; const d = new Date(s.length === 10 ? s + 'T12:00:00' : s); return d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' }); },
    esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    form(el) { const o = {}; new FormData(el).forEach((v, k) => { if (k.endsWith('[]')) { (o[k.slice(0, -2)] = o[k.slice(0, -2)] || []).push(v); } else o[k] = v; }); return o; },
    param(k) { return new URLSearchParams(location.search).get(k); },
    /* Tarifs des forfaits ($ CA). null = pas encore communiqué. */
    PRIX: { '15': null, '30': null, '45': null },
    prix(k) { const v = D.PRIX[k]; return v == null ? '' : D.money(v); },

    /* ---- connexion Google (Google Identity Services) ---- */
    GOOGLE_CLIENT_ID: '',
    googleButton(el, suite) {
      if (!el) return;
      if (!D.GOOGLE_CLIENT_ID) { el.classList.add('hidden'); return; }
      const run = () => {
        google.accounts.id.initialize({ client_id: D.GOOGLE_CLIENT_ID, callback: async r => { try { await D.loginGoogle(r.credential); location.href = suite || 'espace.html'; } catch (e) { alert(e.message); } } });
        google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'fr', width: el.clientWidth || 320 });
      };
      if (window.google && google.accounts) run(); else { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = run; document.head.appendChild(s); }
    },
    async loginGoogle(credential) {
      const p = JSON.parse(decodeURIComponent(atob(credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
      const db = load(); const email = (p.email || '').toLowerCase();
      if (!email) throw new Error('Google n’a pas transmis de courriel.');
      let u = db.users.find(x => x.courriel === email);
      if (!u) { u = { id: uid('u'), prenom: p.given_name || '', nom: p.family_name || '', courriel: email, telephone: '', ville: '', profil: '', fournisseur: 'google', createdAt: now(), cartes: [] }; db.users.push(u); track('compte_cree', { fournisseur: 'google' }); }
      db.session = u.id; save(db); track('connexion', { fournisseur: 'google' }); return u;
    },

    FORFAITS: { '15': 'DAYA Essentiel — 15 jours', '30': 'DAYA Signature — 30 jours', '45': 'DAYA Sérénité — 45 jours', 'libre': 'Montant libre' },
    FICHES: { '15': { nom: 'DAYA Essentiel', duree: '15 jours', photo: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=800&h=500&fit=crop&q=70&auto=format' }, '30': { nom: 'DAYA Signature', duree: '30 jours', photo: 'https://images.unsplash.com/photo-1544126592-807ade215a0b?w=800&h=500&fit=crop&q=70&auto=format' }, '45': { nom: 'DAYA Sérénité', duree: '45 jours', photo: 'https://images.unsplash.com/photo-1543342384-1f1350e27861?w=800&h=500&fit=crop&crop=faces&q=70&auto=format' } },
    SERVICES: ['Entretien léger et rangement de la maison', 'Préparation des repas', 'Assistance dans les soins quotidiens du nouveau-né', 'Accompagnement nocturne', 'Organisation du quotidien familial', 'Présence humaine et soutien postnatal']
  };
  window.DAYA = D;

  /* ---- navigation commune ---- */
  document.addEventListener('DOMContentLoaded', () => {
    const page = location.pathname.split('/').pop() || 'index.html';
    const u = D.user();
    const right = document.querySelector('.nav .right');
    if (right) {
      right.innerHTML = u
        ? `<a class="login" href="espace.html">Bonjour ${D.esc(u.prenom || '')}</a><a class="btn btn-dark btn-sm" href="espace.html">Mon espace <span class="ic">→</span></a>`
        : `<a class="login" href="connexion.html">Se connecter</a><a class="btn btn-dark btn-sm" href="inscription.html">Créer un compte <span class="ic">→</span></a>`;
      const links = document.querySelector('.nav .links');
      if (links) links.insertAdjacentHTML('beforeend', u
        ? `<a class="m-only" href="espace.html">Mon espace</a>`
        : `<a class="m-only" href="connexion.html">Se connecter</a><a class="m-only" style="border:0;margin:0;padding-top:6px" href="inscription.html">Créer un compte</a>`);
    }
    document.querySelectorAll('.nav .links a').forEach(a => { if (a.getAttribute('href').split('#')[0] === page && !a.getAttribute('href').includes('#')) a.classList.add('on'); });
    const burger = document.querySelector('.nav .burger');
    if (burger) burger.addEventListener('click', () => document.querySelector('.nav').classList.toggle('open'));
    document.querySelectorAll('[data-prix]').forEach(el => el.textContent = D.prix(el.dataset.prix));
    track('page_vue', { page });
  });
})();
