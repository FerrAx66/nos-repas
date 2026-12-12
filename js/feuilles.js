/* Nos repas · feuilles : choix d’un plat, éditeur, fiche, mode cuisine */
'use strict';
/* ---------- slot sheet ---------- */
const slotLab=(d,m)=>JOURS[d]+' · '+(REPAS.find(x=>x[0]===m)||['',''])[1].toLowerCase();
const sref=(d,m,wk)=>db.doc('planning/'+(wk||W())+'_'+d+'_'+m);
function openSlot(d,m){
  const s=plan[d+'_'+m],r=s&&s.recetteId&&rec(s.recetteId);
  const cur=s?`<div class="curslot">${r?`<div class="cs-h">${firstIco(r)}<b>${esc(r.nom)}</b></div>`:`<div class="cs-h"><b>${esc(s.texte||'Recette supprimée')}</b></div>`}
    <div class="persr"><span>Pour combien ?</span><div class="stp sm"><button data-a="pers" data-s="-1" data-d="${d}" data-m="${m}" aria-label="Une personne de moins">−</button><b>${persOf(s)} pers.</b><button data-a="pers" data-s="1" data-d="${d}" data-m="${m}" aria-label="Une personne de plus">+</button></div></div>
    <label class="chk"><input type="checkbox" id="rst" data-d="${d}" data-m="${m}"${s.reste?' checked':''}> C’est un reste : on en cuisine plus au repas précédent du même plat</label>
    <div class="lbl">Déplacer vers</div><div class="bar" style="margin:0"><select class="in" id="mv">${JOURS.map((j,dd)=>REPAS.map(([mm,lb])=>`<option value="${dd}_${mm}"${dd==d&&mm===m?' selected':''}>${j} · ${lb.toLowerCase()}${plan[dd+'_'+mm]&&!(dd==d&&mm===m)?' (occupé, échange)':''}</option>`).join('')).join('')}</select><button class="btn g" data-a="mvgo" data-d="${d}" data-m="${m}">OK</button></div>
    <div class="row">${r?`<button class="btn g" data-a="fiche" data-id="${esc(r.id)}">Voir la fiche</button>`:''}<button class="btn d" data-a="pclr" data-d="${d}" data-m="${m}">Vider</button></div></div>`:'';
  const prevR=[];{const seen=new Set();for(const [dd,mm] of [[d-1,'soir'],[d-1,'midi'],[+d,'midi'],[d-2,'soir']]){if(dd<0||(dd==d&&mm===m))continue;const x=plan[dd+'_'+mm],r3=x&&x.recetteId&&rec(x.recetteId);if(r3&&!seen.has(r3.id)&&!(s&&s.recetteId===r3.id)){seen.add(r3.id);prevR.push({r:r3,lab:(dd==d?'aujourd’hui':JOURS[dd].toLowerCase())+' '+(REPAS.find(z=>z[0]===mm)||['',''])[1].toLowerCase()})}}}
  const resteH=prevR.length&&!/matin|gouter/.test(m)?`<h3 class="sec">Reprendre en reste</h3><div class="rst-l">${prevR.map(x=>`<button class="pick" data-a="prest" data-id="${esc(x.r.id)}" data-d="${d}" data-m="${m}">${firstIco(x.r)}<span>${esc(x.r.nom)}<small>prévu ${esc(x.lab)} · on en cuisine le double</small></span></button>`).join('')}</div>`:'';
  const tg0=SLOTTAG[m]&&recettes.some(r2=>(r2.tags||[]).includes(SLOTTAG[m]))?SLOTTAG[m]:'';
  open(`<h2>${slotLab(d,m)}</h2>${cur}${resteH}<h3 class="sec">${s?'Changer de plat':'Choisir un plat'}</h3><input class="in" id="ps" placeholder="Chercher un plat ou un ingrédient"><div class="chipsx" style="margin:8px 0">${['',...TAGS].map(t=>`<button data-a="ptag" data-v="${esc(t)}" aria-pressed="${t===tg0}">${t||'Toutes'}</button>`).join('')}</div><div id="pl"></div>
  <details class="fold"${s&&!s.recetteId?' open':''}><summary>+ Autre chose : resto, repas dehors…</summary><input class="in" id="pt" placeholder="Ex. resto japonais, pique-nique…" value="${esc(s&&!s.recetteId?s.texte:'')}"><div class="two" style="margin-top:6px"><input class="in" id="pk" inputmode="numeric" placeholder="kcal (estim.)" value="${esc(s&&!s.recetteId&&s.kcal||'')}"><input class="in" id="pq" inputmode="numeric" placeholder="Protéines g" value="${esc(s&&!s.recetteId&&s.prot||'')}"></div>${S?`<div class="estr"><button class="btn g sm" data-a="pest">Estimer avec Claude</button><label class="btn g sm imgonly" hidden>Depuis une photo<input type="file" accept="image/*" id="pph" hidden></label></div><p id="pst" class="note" hidden></p>`:''}<button class="btn" style="width:100%;margin-top:6px" data-a="ptx" data-d="${d}" data-m="${m}">Valider</button></details>`);
  let tg=tg0;
  const draw=()=>{const f=norm($('#ps').value);const l=sortRec(recettes.filter(r2=>recMatch(r2,f)&&(!tg||(r2.tags||[]).includes(tg))));
    $('#pl').innerHTML=l.length?l.map(r2=>`<button class="pick${s&&s.recetteId===r2.id?' sel':''}" data-a="ppick" data-id="${esc(r2.id)}" data-d="${d}" data-m="${m}">${firstIco(r2)}<span>${esc(r2.nom||'Sans nom')}<small>${r2.nutri&&r2.nutri.kcal?fmtI(r2.nutri.kcal)+' kcal · '+fmtI(r2.nutri.prot)+' g prot.':''}</small></span></button>`).join(''):'<p class="empty" style="padding:12px">Aucune recette. Créez-en dans l’onglet Recettes.</p>'};
  $('#ps').oninput=draw;draw();
  $('#pn').onclick=e=>{const b=e.target.closest('[data-a=ptag]');if(!b)return;tg=b.dataset.v;document.querySelectorAll('[data-a=ptag]').forEach(x=>x.setAttribute('aria-pressed',x===b));draw()};
  const rs=$('#rst');if(rs)rs.onchange=()=>{const cur=plan[d+'_'+m];if(cur)planW(d,m,{...cur,reste:rs.checked})};
}
const setSlot=(d,m,body)=>db&&planW(d,m,slotData(d,m,body));

/* ---------- editor ---------- */
function openEdit(r){
  edit=r?{base:r.id?(r.maj||0):0,id:r.id||null,avis:r.avis||'',source:r.source||'',nom:r.nom||'',portions:String(r.portions||''),temps:r.temps||'',photo:r.photo||'',notes:r.notes||'',tags:[...(r.tags||[])],etapes:Array.isArray(r.etapes)?r.etapes.join('\n'):String(r.etapes||''),nutri:r.nutri?{...r.nutri}:null,visuel:r.visuel?{...r.visuel}:null,ingredients:(r.ingredients||[]).map(i=>({...i}))}:{id:null,nom:'',portions:'2',temps:'',photo:'',notes:'',tags:[],etapes:'',nutri:null,ingredients:[{qte:'',unite:'',nom:''}]};
  delArm=false;drawEdit();
}
function drawEdit(){
  const e=edit,nu=e.nutri||{};
  open(`<h2>${e.id?'Modifier la recette':'Nouvelle recette'}</h2>
  ${S?`<div class="fix"><label class="l" for="fq" style="margin-top:0">Modifier avec Claude</label><div class="bar" style="margin:0"><input class="in" id="fq" placeholder="Ex. : pour 4, version végétarienne, plus de protéines…"><button class="btn" data-a="fixgo">OK</button></div>
  <div class="sug">${['Corriger et compléter','Calculer les valeurs nutritionnelles','Plus riche en protéines','Version plus légère','Pour 4 personnes'].map(x=>`<button data-a="fixsug">${x}</button>`).join('')}</div><details class="fjs"><summary>Ou colle directement une fiche JSON</summary><textarea class="in" id="fjs" rows="5" placeholder="Colle ici la réponse de Claude ou un code JSON (avec ou sans le bloc de code)"></textarea><div class="row" style="margin-top:8px">${navigator.clipboard&&navigator.clipboard.readText?'<button class="btn g sm" data-a="fjspaste">Coller</button>':''}<button class="btn sm" data-a="fjsgo">Appliquer à la fiche</button></div></details><p class="note" id="fst" style="display:none"></p></div>`:''}
  <label class="l" for="en">Nom du plat</label><input class="in" id="en" data-f="nom" value="${esc(e.nom)}" placeholder="Lasagnes, curry de lentilles…">
  <div class="two"><span><label class="l" for="ep">Personnes</label><input class="in" id="ep" data-f="portions" inputmode="numeric" value="${esc(e.portions)}"></span><span><label class="l" for="et">Temps</label><input class="in" id="et" data-f="temps" value="${esc(e.temps)}" placeholder="30 min"></span></div>
  <label class="l">Étiquettes</label><div class="chipsx">${TAGS.map(t=>`<button data-a="tag" data-v="${esc(t)}" aria-pressed="${e.tags.includes(t)}">${t}</button>`).join('')}</div>
  ${A?`<label class="l">Photo du plat</label><div class="ph">${e.photo?`<img src="${esc(photoUrl(e.photo))}" alt=""><button class="btn g" data-a="phrm">Retirer</button>`:`<label class="btn g up">Ajouter une photo<input type="file" accept="image/*" id="phf" hidden></label><small>Une photo en PNG ou JPG (Gemini, ou la vôtre). Sinon, une vignette avec l’initiale s’affiche.</small>`}</div>`:''}
  <label class="l">Ingrédients <span style="font-weight:400;color:var(--mute)">(quantité · unité · nom, pour toute la recette)</span></label>
  ${e.ingredients.map((i,n)=>`<div class="ing"><input class="in" data-i="${n}" data-g="qte" value="${esc(i.qte)}" placeholder="200" inputmode="decimal" aria-label="Quantité"><input class="in" data-i="${n}" data-g="unite" value="${esc(i.unite)}" placeholder="g" aria-label="Unité"><input class="in" data-i="${n}" data-g="nom" value="${esc(i.nom)}" placeholder="Farine" aria-label="Ingrédient"><button class="x" data-a="irm" data-i="${n}" aria-label="Retirer">×</button></div>`).join('')}
  <button class="btn g" data-a="iadd" style="width:100%">+ Ingrédient</button>
  <label class="l">Valeurs nutritionnelles <span style="font-weight:400;color:var(--mute)">(par portion)</span></label>
  <div class="four">${[['kcal','kcal'],['prot','Protéines g'],['gluc','Glucides g'],['lip','Lipides g']].map(([k,l])=>`<span><small>${l}</small><input class="in" data-n="${k}" inputmode="numeric" value="${esc(nu[k]??'')}" aria-label="${l}"></span>`).join('')}</div>
  <label class="l" for="es">Préparation <span style="font-weight:400;color:var(--mute)">(une étape par ligne, les durées deviennent des minuteurs)</span></label><textarea class="in" id="es" data-f="etapes" rows="6">${esc(e.etapes)}</textarea>
  <label class="l" for="eo">Astuce / notes</label><textarea class="in" id="eo" data-f="notes" rows="2">${esc(e.notes)}</textarea>
  <div class="row">${e.id?`<button class="btn d" data-a="edel">${delArm?'Confirmer la suppression':'Supprimer'}</button>`:''}<button class="btn g" data-a="close">Annuler</button><button class="btn" data-a="esave">Enregistrer</button></div>
  <div id="conf" class="note warn" hidden><b>Cette recette a été modifiée entre-temps</b> (sans doute depuis l’autre téléphone). Enregistrer remplacera cette version.<div class="row"><button class="btn g" data-a="ereload" data-id="${esc(e.id||'')}">Voir la nouvelle version</button><button class="btn d" data-a="esave2">Remplacer quand même</button></div></div>`,'fw');
}
async function shrink(f,max=1600){try{const bm=await createImageBitmap(f);const k=Math.min(1,max/Math.max(bm.width,bm.height)),cv=document.createElement('canvas');cv.width=Math.round(bm.width*k);cv.height=Math.round(bm.height*k);cv.getContext('2d').drawImage(bm,0,0,cv.width,cv.height);const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.85));return b||f}catch(e){return f}}
$('#pn').addEventListener('change',async ev=>{const t=ev.target;
  if((t.id==='hph'||t.id==='pph')&&t.files&&t.files[0]){const f=t.files[0];t.value='';const img=await shrink(f,1024);return estimate(t.id==='hph'?{n:'#hon',k:'#hok',q:'#hoq',st:'#hos'}:{n:'#pt',k:'#pk',q:'#pq',st:'#pst'},img)}
  if(t.id==='bakf'&&t.files[0]){try{const o=JSON.parse(await t.files[0].text());if(!o||o.app!=='nos-repas'||!Array.isArray(o.recettes))throw 0;let n=0;
    for(const r of o.recettes.slice(0,500)){if(!r||!r.id||!r.nom)continue;const id=String(r.id).replace(/[^A-Za-z0-9_\-.~:@+]/g,'').slice(0,100);if(!id)continue;const x={...r};delete x.id;if(!String(x.photo||'').startsWith('sb:'))x.photo='';try{x.ingredients=(Array.isArray(x.ingredients)?x.ingredients:[]).map(i=>({qte:String(i.qte||''),unite:String(i.unite||''),nom:String(i.nom||''),illu:ILLU.includes(i.illu)?i.illu:''}))}catch(e){continue}if(await w(db.doc('recettes/'+id).set(x)))n++}
    for(const h of (Array.isArray(o.habituels)?o.habituels:[]).slice(0,200)){if(h&&h.nom&&!habits.some(z=>norm(z.nom)===norm(h.nom)))await w(db.collection('habituels').add({nom:String(h.nom).slice(0,80),qte:String(h.qte||'').slice(0,20)}))}
    let nd=0;const D=Array.isArray(o.docs)?o.docs:[],have={};
    for(const c of BAKC.filter(c=>c!=='recettes'&&c!=='habituels')){try{have[c]=new Set((await db.collection(c).get()).docs.map(x=>x.id))}catch(e){have[c]=null}}
    await bulk(D.slice(0,5000).map(x=>()=>{const p=String(x&&x.path||'').split('/');if(p.length!==2||!have[p[0]]||!x.data||typeof x.data!=='object')return;const id=p[1].replace(/[^A-Za-z0-9_\-.~:@+]/g,'').slice(0,150);if(!id||have[p[0]].has(id))return;have[p[0]].add(id);nd++;return db.doc(p[0]+'/'+id).set(x.data)}));
    close();toast(n+' recette(s) restaurée(s)'+(nd?', '+nd+' autre(s) élément(s) (planning, courses, notes, réglages…)':'')+'.')}catch(e){toast('Fichier de sauvegarde non reconnu.')}return}if((t.id!=='phf'&&t.id!=='fph')||!A||!t.files[0])return;
  const f=t.files[0];if(f.size>40e6){toast('Photo trop lourde.');return}
  toast('Envoi de la photo…');
  try{const up=await A.upload(await shrink(f));
    if(t.id==='phf'){if(edit){edit.photo=up.id;drawEdit()}}
    else{const id=t.dataset.id;if(db&&await w(db.doc('recettes/'+id).update({photo:up.id}))){const r=rec(id);if(r)r.photo=up.id;openFiche(id);toast('Photo ajoutée.')}}
  }catch(e){toast("La photo n'a pas pu être envoyée.")}});
$('#pn').addEventListener('input',ev=>{const t=ev.target;if(!edit)return;
  if(t.dataset.f)edit[t.dataset.f]=t.value;else if(t.dataset.g){const ig=edit.ingredients[+t.dataset.i];ig[t.dataset.g]=t.value;if(t.dataset.g==='nom')ig.illu=''}
  else if(t.dataset.n){edit.nutri={...(edit.nutri||{}),[t.dataset.n]:t.value===''?'':Math.max(0,Math.round(+t.value.replace(',','.')||0))}}});

/* ---------- fiche ---------- */
function nutriBlock(r){
  const nu=r.nutri&&r.nutri.kcal?axN(r.nutri):r.nutri;
  if(!nu||!nu.kcal)return `<div class="nut empty-n"><p>Pas encore de valeurs nutritionnelles.</p>${S?`<button class="btn g" data-a="fixnut" data-id="${esc(r.id)}">Estimer avec Claude</button>`:''}</div>`;
  const tot=(nu.prot*4+nu.gluc*4+nu.lip*9)||1,row=(k,lab,g,col)=>`<div class="mac ${k}"><span>${lab}</span><b>${fmtI(g)} g</b><i><s style="width:${Math.round(g*(k==='lip'?9:4)/tot*100)}%;background:${col}"></s></i></div>`;
  return `<div class="nut"><div class="kc"><b>${fmtI(nu.kcal)}</b><span>kcal · portion ${esc(PERS[0].nom)}</span></div>
  <div class="pro"><b>${fmtI(nu.prot)} g</b><span>protéines</span></div>
  <div class="macs">${row('prot','Protéines',nu.prot,'#e8432e')}${row('gluc','Glucides',nu.gluc,'#f6b21b')}${row('lip','Lipides',nu.lip,'#1f9e8f')}</div></div><div class="parts">${PERS.map((c,i)=>{const f=pOf(i);return `<div><b>${esc(c.nom)} · ${fmtK(f)} portion</b><span>${fmtI(nu.kcal*f)} kcal · ${fmtI(nu.prot*f)} g prot.</span><small>${Math.round(nu.kcal*f/c.kcal*100)} % de son objectif kcal</small></div>`}).join('')}</div><p class="hint">Valeurs estimées. Base : la portion de ${esc(PERS[0].nom)} ; ${esc(PERS[1].nom)} en mange ${fmtK(kAu())} (le plat cuisiné pour deux couvre les deux assiettes). ${nu.kcal?fmtP(nu.prot/nu.kcal*100)+' g de protéines pour 100 kcal.':''}</p>`;
}
function durM(t){const x=String(t);let m=x.match(/(\d+)\s*h(?:eures?)?(?:\s*(\d{1,2})(?:\s*(?:min|mn))?)?(?![a-zà-ü])/i);if(m)return {s:(+m[1])*3600+(+(m[2]||0))*60,t:m[0].trim()};m=x.match(/(\d+(?:[.,]\d+)?)\s*(?:minutes?|min|mn)(?![a-z])/i);if(m)return {s:Math.round(num(m[1])*60),t:m[0].trim()};return null}
const durOf=t=>(durM(t)||{s:0}).s;
/* quantités dans l'assiette de chacun, pour un plat cuisiné pour deux */
function plateBlock(r){const ig=(r.ingredients||[]).filter(i=>num(i.qte));if(!ig.length||fscale!==2)return '';
  const q=(i,s)=>{const sv=fscale;fscale=s;const o=scaledQ(i,r);fscale=sv;return o};
  return `<h3 class="sec">Dans l’assiette</h3><div class="plate"><div class="pl-h"><span></span>${PERS.map((c,i)=>`<b>${esc(c.nom)}<small>${fmtK(pOf(i))} portion</small></b>`).join('')}</div>${ig.map(i=>`<div class="pl-r"><span>${esc(i.nom)}</span>${[0,1].map(k=>`<em>${esc(q(i,shareOf(k)))}</em>`).join('')}</div>`).join('')}</div><p class="hint">Pour servir : partagez le plat cuisiné selon ces quantités (${pctOf(0)} % / ${pctOf(1)} %).</p>`}
function scaledQ(i,r){const base=num(r.portions)||2,f=(fscale||base)/base,n=num(i.qte);if(!n)return [i.qte,i.unite].filter(Boolean).join(' ');const v=n*f,met=['g','ml'].includes(unitOf(i.unite)[0])&&String(i.unite).trim();
  return [met?fmtP(v<10?Math.round(v*2)/2:Math.round(v)):v<10?fmtF(v):fmtI(Math.round(v)),i.unite].filter(Boolean).join(' ')}
function openFiche(id){
  const r=rec(id);if(!r)return;edit=null;if(fscale==null)fscale=2;
  const st=(r.etapes||[]).filter(x=>String(x).trim());
  open(`<div class="fiche" style="${swR(r)}"><div class="fcov">${cover(r)}${A?`<label class="phb">${r.photo?'Changer la photo':'Ajouter une photo'}<input type="file" accept="image/*" id="fph" data-id="${esc(r.id)}" hidden></label>`:''}${r.photo?`<button class="phb gemb" data-a="phdel" data-id="${esc(r.id)}">Supprimer la photo</button>`:`<button class="phb gemb" data-a="gemp" data-id="${esc(r.id)}">Texte pour Gemini</button>`}</div><h2>${esc(r.nom||'Sans nom')}</h2>
  <div class="avis">${Object.entries(AVIS).map(([k,l])=>`<button data-a="avis" data-v="${k}" data-id="${esc(r.id)}" aria-pressed="${r.avis===k}">${k==='fav'?'♥ ':''}${l}</button>`).join('')}</div>
  <div class="chips">${r.temps?`<span class="chip">${esc(r.temps)}</span>`:''}${(r.tags||[]).map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div>${nutriBlock(r)}
  <div class="sech"><h3 class="sec">Ingrédients</h3><div class="stp sm"><button data-a="fsc" data-s="-1" data-id="${esc(r.id)}" aria-label="Moins de personnes">−</button><b>${fmtI(fscale)} pers.</b><button data-a="fsc" data-s="1" data-id="${esc(r.id)}" aria-label="Plus de personnes">+</button></div></div>
  <div class="ings">${(r.ingredients||[]).map(i=>`<div class="ig">${icon(i)}<span>${i.qte||i.unite?`<b>${esc(scaledQ(i,r))}</b>`:''}${esc(i.nom)}</span></div>`).join('')||'<p class="empty">Pas encore d’ingrédients.</p>'}</div>${plateBlock(r)}
  ${st.length?`<div class="sech"><h3 class="sec">Préparation</h3><button class="btn g sm" data-a="cook" data-id="${esc(r.id)}">Mode cuisine</button></div><ol class="steps">${st.map(x=>{const s=durOf(x);return `<li><span>${esc(x)}${s?` <button class="tmb" data-a="tmr" data-s="${s}" data-l="${esc(r.nom)}">Minuteur ${esc(durM(x).t)}</button>`:''}</span></li>`}).join('')}</ol>`:''}
  ${r.notes?`<h3 class="sec">Astuce</h3><p class="note">${esc(r.notes)}</p>`:''}
  ${httpsUrl(r.source)?`<a class="srcl" href="${esc(httpsUrl(r.source))}" target="_blank" rel="noopener noreferrer">${/tiktok\./i.test(r.source)?'Voir la vidéo TikTok':/instagram\./i.test(r.source)?'Voir la publication Instagram':/youtu/i.test(r.source)?'Voir la vidéo YouTube':'Voir la recette d’origine'} ↗</a>`:''}
  <div class="fact"><button class="btn" data-a="edit" data-id="${esc(r.id)}">Modifier</button>${S?`<button class="btn g" data-a="editai" data-id="${esc(r.id)}">Avec Claude</button>`:''}<button class="btn g fmb" data-a="fmore" aria-label="Plus d’actions" aria-expanded="false">⋯</button></div>
  <div class="fmenu" hidden>${DL?`<button data-a="dfiche" data-id="${esc(r.id)}">Version imprimable</button>`:''}<button data-a="fplan" data-id="${esc(r.id)}">Ajouter au planning</button><button class="dang" data-a="fdel" data-id="${esc(r.id)}">Supprimer la recette</button></div></div>`,'fw');
}
function openPlanFor(id){const r=rec(id);if(!r)return;const first=JOURS.map((j,dd)=>REPAS.map(([mm])=>dd+'_'+mm)).flat().find(k=>!plan[k]&&/midi|soir/.test(k))||'0_midi';
  open(`<h2>Ajouter au planning</h2><p class="hint" style="margin-top:0">${esc(r.nom)} · semaine du ${fmtD(week)}</p><select class="in" id="fpw">${JOURS.map((j,dd)=>REPAS.map(([mm,lb])=>`<option value="${dd}_${mm}"${dd+'_'+mm===first?' selected':''}>${j} · ${lb.toLowerCase()}${plan[dd+'_'+mm]?' (remplace)':''}</option>`).join('')).join('')}</select><div class="row"><button class="btn" data-a="fpgo" data-id="${esc(id)}">Ajouter</button></div>`)}
/* cooking mode, timers, wake lock */
let cookR=null,cookI=0,lock=null;
async function getLock(){try{lock=await navigator.wakeLock?.request('screen')}catch(e){lock=null}}
function relLock(){try{lock&&lock.release()}catch(e){}lock=null}
function drawCook(){const st=(cookR.etapes||[]).filter(x=>String(x).trim()),x=st[cookI]||'',s=durOf(x);
  open(`<div class="cook" style="${swR(cookR)}"><div class="ck-top"><b>${esc(cookR.nom)}</b><span>Étape ${cookI+1} / ${st.length}</span></div>
  <i class="ckbar"><s style="width:${(cookI+1)/st.length*100}%"></s></i><p class="ck-step">${esc(x)}</p>
  ${s?`<button class="btn" data-a="tmr" data-s="${s}" data-l="${esc(cookR.nom)}">Lancer le minuteur (${esc(durM(x).t)})</button>`:''}
  <details class="ck-ing"><summary>Ingrédients</summary>${(cookR.ingredients||[]).map(i=>`<div>${esc(scaledQ(i,cookR))} ${esc(i.nom)}</div>`).join('')}</details>
  <div class="row"><button class="btn g" data-a="ckp"${cookI?'':' disabled'}>Précédente</button>${cookI<st.length-1?'<button class="btn" data-a="ckn">Suivante</button>':`<button class="btn" data-a="close">Terminé, bon appétit</button>`}</div>
  <p class="hint">${lock?'L’écran reste allumé pendant la cuisine.':'Astuce : l’écran peut se mettre en veille, touchez-le de temps en temps.'}</p></div>`,'fw ckm');}
let tmEnd=0,tmT=null,tmL='',actx=null;
function beep(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();for(let i=0;i<3;i++){const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=880;o.connect(g);g.connect(actx.destination);const t0=actx.currentTime+i*.45;g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(.3,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+.35);o.start(t0);o.stop(t0+.4)}}catch(e){}try{navigator.vibrate&&navigator.vibrate([300,150,300])}catch(e){}}
function startTimer(sec,l){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)()}catch(e){}tmEnd=Date.now()+sec*1000;tmL=l;clearInterval(tmT);tick();tmT=setInterval(tick,500)}
function tick(){const el=$('#tmr'),left=Math.max(0,Math.round((tmEnd-Date.now())/1000));if(!tmEnd){el.style.display='none';return}
  el.style.display='flex';el.querySelector('span').textContent=`${tmL} · ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
  if(!left){clearInterval(tmT);tmEnd=0;el.style.display='none';beep();toast('Minuteur terminé : '+tmL)}}

