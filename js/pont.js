/* Nos repas · pont : remplace les services de la page Claude par Supabase (base partagée, photos),
   un relais copier-coller vers Claude, et les téléchargements du navigateur.
   Il expose window.claude.use(nom), que le reste de l'appli utilise sans changement. */
'use strict';
(() => {
  const CFG = window.NOS_REPAS_CONFIG;
  const sb = supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const BUCKET = 'photos';
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const AL = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const rid = () => { const a = new Uint8Array(20); crypto.getRandomValues(a); return Array.from(a, b => AL[b % 62]).join(''); };
  const collOf = p => String(p).split('/')[0];
  const idOf = p => String(p).split('/').slice(1).join('/');

  /* ---------- base partagée : toutes les données en mémoire, tenues à jour en direct ---------- */
  const store = new Map();            // chemin "collection/id" -> données
  const subs = new Set();             // abonnements onSnapshot
  let readyRes, readyRej;
  let ready = new Promise((a, b) => { readyRes = a; readyRej = b; });
  ready.catch(() => {});
  const schedule = s => { if (s.q || !s.on) return; s.q = true; queueMicrotask(() => { s.q = false; if (s.on) s.run(); }); };
  const notify = coll => { for (const s of subs) if (s.coll === coll) schedule(s); };

  async function loadAll() {
    const out = new Map();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('docs').select('path,data').order('path').range(from, from + 999);
      if (error) throw error;
      for (const r of data) out.set(r.path, r.data);
      if (data.length < 1000) break;
    }
    store.clear();
    for (const [k, v] of out) store.set(k, v);
    for (const s of subs) schedule(s);
  }

  let chan = null, down = false;
  function listen() {
    if (chan) sb.removeChannel(chan);
    chan = sb.channel('docs-' + rid())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
        if (p.eventType === 'DELETE') {
          const k = p.old && p.old.path;
          if (k && store.has(k)) { store.delete(k); notify(collOf(k)); }
        } else if (p.new && p.new.path) {
          store.set(p.new.path, p.new.data); notify(collOf(p.new.path));
        }
      })
      .subscribe(st => {
        if (st === 'SUBSCRIBED' && down) { down = false; loadAll().catch(() => {}); }
        if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') down = true;
      });
  }
  /* au retour sur l'appli (téléphone en veille, autre appli), on relit tout : c'est petit et ça rattrape ce qui a pu être manqué */
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    if (entered && Date.now() - hiddenAt > 20000) { loadAll().catch(() => {}); if (down) listen(); }
  });

  const mapErr = e => {
    const m = String((e && e.message) || '');
    return { code: e && (e.code === '42501' || /row-level security|permission|not authorized/i.test(m)) ? 'invalid_argument'
      : /quota|exceed|too large/i.test(m) ? 'quota_exceeded' : 'unknown', message: m };
  };
  async function write(path, data) {
    const coll = collOf(path), prev = store.get(path);
    store.set(path, data); notify(coll);
    const { error } = await sb.from('docs').upsert({ path, coll, data, updated_at: new Date().toISOString() });
    if (error) { if (prev === undefined) store.delete(path); else store.set(path, prev); notify(coll); throw mapErr(error); }
  }
  async function del(path) {
    const coll = collOf(path), prev = store.get(path);
    store.delete(path); notify(coll);
    const { error } = await sb.from('docs').delete().eq('path', path);
    if (error) { if (prev !== undefined) store.set(path, prev); notify(coll); throw mapErr(error); }
  }

  const snapDoc = path => {
    const d = store.get(path);
    return { id: idOf(path), ref: docRef(path), exists: d !== undefined, data: () => (d === undefined ? undefined : clone(d)) };
  };
  const snapQuery = (coll, filters) => {
    const docs = [];
    for (const [k, d] of store) if (collOf(k) === coll && filters.every(([f, v]) => d && d[f] === v)) docs.push(snapDoc(k));
    return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
  };
  function watch(coll, run, err) {
    const s = { coll, run, on: true, q: false };
    subs.add(s);
    ready.then(() => schedule(s), e => { if (err) err({ code: 'unavailable', message: String(e && e.message || e) }); });
    return () => { s.on = false; subs.delete(s); };
  }
  function docRef(path) {
    return {
      id: idOf(path), path,
      get: () => ready.then(() => snapDoc(path)),
      set: data => write(path, clone(data)),
      update: part => {
        const cur = store.get(path);
        if (cur === undefined) return Promise.reject({ code: 'not_found' });
        return write(path, { ...cur, ...clone(part) });
      },
      delete: () => del(path),
      onSnapshot: (fn, err) => watch(collOf(path), () => fn(snapDoc(path)), err)
    };
  }
  function query(coll, filters) {
    return {
      where(f, op, v) { if (op !== '==') throw new Error('Seul == est pris en charge'); return query(coll, [...filters, [f, v]]); },
      doc: id => docRef(coll + '/' + (id || rid())),
      add: data => { const r = docRef(coll + '/' + rid()); return r.set(data).then(() => r); },
      get: () => ready.then(() => snapQuery(coll, filters)),
      onSnapshot: (fn, err) => watch(coll, () => fn(snapQuery(coll, filters)), err)
    };
  }
  const db = Object.freeze({ collection: c => query(c, []), doc: p => docRef(p) });

  /* ---------- connexion ---------- */
  let entered = false, user = null, dbRes;
  const dbP = new Promise(r => { dbRes = r; });
  const logo = (document.querySelector('.brand .logo') || document.createElement('span')).outerHTML;
  const gate = document.createElement('div');
  gate.id = 'gate';
  gate.innerHTML = `<div class="gt">${logo}<h1>Nos repas</h1>
    <p class="gmsg" id="gmsg">Connecte-toi pour retrouver vos repas.</p>
    <form id="gform" novalidate>
      <label class="l" for="gmail">E-mail</label><input class="in" type="email" id="gmail" autocomplete="username" inputmode="email" required>
      <label class="l" for="gpass" id="gpl">Mot de passe</label><input class="in" type="password" id="gpass" autocomplete="current-password" minlength="8" required>
      <button class="btn" id="gin">Se connecter</button>
      <button type="button" class="btn g" id="gup">Créer mon compte</button>
      <button type="button" class="glnk" id="gfor">Mot de passe oublié ?</button>
    </form>
    <form id="gnew" hidden novalidate>
      <label class="l" for="gnp">Nouveau mot de passe (8 caractères minimum)</label><input class="in" type="password" id="gnp" autocomplete="new-password" minlength="8" required>
      <button class="btn">Enregistrer le mot de passe</button>
    </form>
    <div id="gout" hidden><button type="button" class="btn g" id="gso">Changer de compte</button></div>
  </div>`;
  document.body.append(gate);
  const $g = s => gate.querySelector(s);
  const msg = (t, warn) => { const m = $g('#gmsg'); m.textContent = t; m.classList.toggle('warn', !!warn); };
  const busy = on => gate.querySelectorAll('button').forEach(b => { b.disabled = on; });
  const showGate = (t, warn, mode) => {
    gate.classList.add('on'); document.documentElement.classList.add('gated');
    $g('#gform').hidden = mode !== undefined; $g('#gnew').hidden = mode !== 'new'; $g('#gout').hidden = mode !== 'out';
    if (t) msg(t, warn);
  };
  const hideGate = () => { gate.classList.remove('on'); document.documentElement.classList.remove('gated'); };
  const frErr = e => {
    const m = String((e && e.message) || e || '');
    if (/invalid login|invalid credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
    if (/not confirmed/i.test(m)) return 'Confirme d’abord ton e-mail avec le lien reçu, puis reconnecte-toi ici.';
    if (/already registered|already exists/i.test(m)) return 'Ce compte existe déjà : connecte-toi.';
    if (/rate limit|too many/i.test(m)) return 'Trop de tentatives, réessaie dans quelques minutes.';
    if (/password/i.test(m)) return 'Mot de passe trop court : 8 caractères minimum.';
    if (/fetch|network/i.test(m)) return 'Pas de connexion internet.';
    return 'Ça n’a pas marché : ' + m;
  };
  const creds = () => {
    const email = $g('#gmail').value.trim(), password = $g('#gpass').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg('Entre une adresse e-mail valide.', true); return null; }
    if (password.length < 8) { msg('Le mot de passe fait au moins 8 caractères.', true); return null; }
    return { email, password };
  };
  $g('#gform').onsubmit = async ev => {
    ev.preventDefault(); const c = creds(); if (!c) return;
    busy(true); msg('Connexion…');
    const { data, error } = await sb.auth.signInWithPassword(c);
    busy(false);
    if (error) return msg(frErr(error), true);
    enter(data.session);
  };
  $g('#gup').onclick = async () => {
    const c = creds(); if (!c) return;
    busy(true); msg('Création du compte…');
    const { data, error } = await sb.auth.signUp({ ...c, options: { emailRedirectTo: location.origin + location.pathname } });
    busy(false);
    if (error) return msg(frErr(error), true);
    if (data.session) return enter(data.session);
    msg('Compte créé. Ouvre le lien reçu par e-mail pour le confirmer, puis reviens te connecter ici.');
  };
  $g('#gfor').onclick = async () => {
    const email = $g('#gmail').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return msg('Entre d’abord ton adresse e-mail, puis touche « Mot de passe oublié ».', true);
    busy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    busy(false);
    msg(error ? frErr(error) : 'Un e-mail t’a été envoyé : ouvre son lien pour choisir un nouveau mot de passe.', !!error);
  };
  $g('#gnew').onsubmit = async ev => {
    ev.preventDefault(); const p = $g('#gnp').value;
    if (p.length < 8) return msg('8 caractères minimum.', true);
    busy(true); const { error } = await sb.auth.updateUser({ password: p }); busy(false);
    if (error) return msg(frErr(error), true);
    msg('Mot de passe enregistré.'); const { data } = await sb.auth.getSession(); if (data.session) enter(data.session);
  };
  $g('#gso').onclick = async () => { await sb.auth.signOut(); location.reload(); };

  let recovering = false;
  sb.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') { recovering = true; showGate('Choisis ton nouveau mot de passe.', false, 'new'); }
    if (ev === 'SIGNED_OUT' && entered) location.reload();
    if (s) user = s.user;
  });

  async function enter(session) {
    if (entered || recovering) return;
    user = session.user;
    const { data, error } = await sb.from('membres').select('email').limit(1);
    if (error) return showGate('Impossible de joindre la base : ' + (error.message || 'erreur inconnue') + '. Vérifie que le fichier supabase/schema.sql a bien été lancé.', true, 'out');
    if (!data.length) return showGate(`Le compte ${user.email} n’est pas encore autorisé. Ajoute cette adresse dans la table « membres » de Supabase, puis rouvre l’appli.`, true, 'out');
    entered = true; hideGate();
    loadAll().then(readyRes, e => { readyRej(e); });
    listen();
    dbRes(db);
  }
  sb.auth.getSession().then(({ data }) => {
    if (data.session && !recovering) enter(data.session); else if (!recovering) showGate();
  }, () => showGate('Pas de connexion internet.', true));

  /* ---------- relais vers Claude : copier la demande, coller la réponse ---------- */
  const relayEl = document.createElement('div');
  relayEl.id = 'relay'; relayEl.setAttribute('role', 'dialog'); relayEl.setAttribute('aria-modal', 'true'); relayEl.setAttribute('aria-labelledby', 'rlh');
  document.body.append(relayEl);
  let relayCur = null;
  function parseAnswer(t) {
    t = String(t || '').trim();
    const m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (m) t = m[1].trim();
    t = t.replace(/[“”]/g, '"');
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('pas de JSON');
    return JSON.parse(t.slice(a, b + 1));
  }
  function relay(prompt, opts, raw) {
    opts = opts || {};
    if (relayCur) relayCur.cancel();
    return new Promise((resolve, reject) => {
      const full = String(prompt) + (raw ? '' : '\n\nIMPORTANT : réponds uniquement avec le JSON demandé, dans un seul bloc de code ```json, sans texte autour.');
      const imgs = Array.isArray(opts.images) && opts.images.length;
      relayEl.innerHTML = `<div class="rl"><h2 id="rlh">Demander à Claude</h2>
        <ol class="rl-st">
          <li><b>Copie la demande</b>, puis colle-la dans une nouvelle conversation Claude${imgs ? ' <b>avec la photo</b> (bouton + ou trombone)' : ''}.
            <div class="rl-row"><button class="btn" data-r="copy">Copier la demande</button><a class="btn g" href="${CFG.claudeUrl}" target="_blank" rel="noopener">Ouvrir Claude</a></div>
            <details><summary>Voir la demande</summary><textarea class="in" readonly rows="6"></textarea></details></li>
          <li><b>Copie la réponse de Claude</b> (bouton Copier du bloc de code), puis reviens ici.
            <div class="rl-row"><button class="btn g" data-r="paste">Coller la réponse</button></div>
            <textarea class="in" id="rlin" rows="4" placeholder="…ou colle la réponse ici à la main"></textarea></li>
        </ol>
        <p class="note warn" id="rlerr" hidden></p>
        <div class="row"><button class="btn g" data-r="cancel">Annuler</button><button class="btn" data-r="ok">Valider</button></div></div>`;
      relayEl.querySelector('details textarea').value = full;
      relayEl.classList.add('on');
      const err = t => { const e = relayEl.querySelector('#rlerr'); e.textContent = t; e.hidden = !t; };
      const finish = () => { relayEl.classList.remove('on'); relayEl.innerHTML = ''; relayCur = null; if (opts.signal) opts.signal.removeEventListener('abort', onAbort); };
      const cancel = () => { finish(); reject({ code: 'cancel', message: 'annulé' }); };
      const onAbort = () => cancel();
      if (opts.signal) { if (opts.signal.aborted) return cancel(); opts.signal.addEventListener('abort', onAbort); }
      relayCur = { cancel };
      const accept = txt => {
        if (!txt.trim()) return err('Colle d’abord la réponse de Claude.');
        if (raw) { finish(); return resolve({ text: txt, truncated: false }); }
        try { const o = parseAnswer(txt); finish(); resolve(o); }
        catch (e) { err('Réponse non reconnue. Copie bien tout le bloc de code de Claude (bouton Copier), puis réessaie.'); }
      };
      relayEl.onclick = async ev => {
        const b = ev.target.closest('[data-r]'); if (!b) return;
        const r = b.dataset.r;
        if (r === 'cancel') return cancel();
        if (r === 'copy') {
          try { await navigator.clipboard.writeText(full); b.textContent = 'Copié ✓'; err(''); }
          catch (e) { const d = relayEl.querySelector('details'); d.open = true; const ta = d.querySelector('textarea'); ta.focus(); ta.select(); err('Copie automatique impossible : sélectionne le texte de la demande et copie-le.'); }
          return;
        }
        if (r === 'paste') {
          try { const t = await navigator.clipboard.readText(); relayEl.querySelector('#rlin').value = t; accept(t); }
          catch (e) { relayEl.querySelector('#rlin').focus(); err('Collage automatique impossible : appuie longuement dans la case ci-dessous et choisis Coller.'); }
          return;
        }
        if (r === 'ok') accept(relayEl.querySelector('#rlin').value);
      };
    });
  }
  const sample = (input, opts) => relay(Array.isArray(input) ? input.map(m => m.content).join('\n\n') : input, opts, true);
  sample.json = (input, opts) => relay(Array.isArray(input) ? input.map(m => m.content).join('\n\n') : input, opts, false);
  sample.limits = async () => ({ images: true });

  /* ---------- photos : Supabase Storage ---------- */
  const assets = Object.freeze({
    upload: async blob => {
      const path = 'p/' + rid() + '.jpg';
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (error) throw mapErr(error);
      return { id: 'sb:' + path };
    }
  });
  /* fichier d'une photo retirée : on l'efface du stockage (sans bloquer si ça échoue) */
  window.removePhoto = id => { if (typeof id === 'string' && id.startsWith('sb:')) sb.storage.from(BUCKET).remove([id.slice(3)]).catch(() => {}); };
  window.photoUrl = id => (typeof id === 'string' && id.startsWith('sb:') ? sb.storage.from(BUCKET).getPublicUrl(id.slice(3)).data.publicUrl : '');

  /* ---------- téléchargements ---------- */
  const downloads = Object.freeze({
    save: async ({ filename, data }) => {
      const file = new File([data], filename, { type: data.type || 'application/octet-stream' });
      if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename }); return;
      }
      const u = URL.createObjectURL(file), a = document.createElement('a');
      a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 30000);
    }
  });

  /* ---------- réglages : compte ---------- */
  window.__settingsExtra = el => {
    if (!el) return;
    el.innerHTML = `<h3 class="sec">Compte</h3><p class="hint" style="margin-top:0">Connecté : <b></b></p><button class="btn g" type="button" id="glog">Se déconnecter</button>`;
    el.querySelector('b').textContent = (user && user.email) || '';
    el.querySelector('#glog').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  };

  window.RELAIS_CLAUDE = true;
  window.claude = Object.freeze({
    use: name => Promise.resolve(name === 'db' ? dbP : name === 'sample' ? sample : name === 'assets' ? assets : name === 'downloads' ? downloads : null)
  });
})();
