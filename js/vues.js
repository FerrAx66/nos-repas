/* Nos repas · affichage des onglets (planning, journée, recettes, courses) */
'use strict';
/* ---------- render ---------- */
function render(){
  const end=addD(week,6);
  $('#wlab').textContent=`${fmtD(week)} – ${fmtD(end)}`;$('#today').hidden=key(week)===key(monday(new Date()));
  document.querySelectorAll('nav.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===tab));
  const v=$('#v');v.className=tab==='planning'?'wrap':tab==='recettes'?'wrap mid':'wrap narrow';$('#v').dataset.tab=tab;
  if(tab==='planning')renderPlan(v);else if(tab==='jour')renderJour(v);else if(tab==='recettes')renderRec(v);else renderCourses(v);
  popK='';
}
const pop=k=>popK===k&&Date.now()-popT<1200?' pop':'';
/* rappel du soir : ce qu'il faut préparer pour demain */
function autoPrep(nd){const out=[];for(const it of dayItems(nd)){if(!it.r||it.s.reste)continue;for(const st of it.r.etapes||[])if(PREPKW.test(st))out.push({pour:it.r.nom,t:st});for(const i of it.r.ingredients||[])if(/surgel/i.test(i.nom))out.push({pour:it.r.nom,t:'Sortir du congélateur : '+i.nom});if((it.r.tags||[]).includes('Batch cooking'))out.push({pour:it.r.nom,t:'Peut se cuisiner la veille pour gagner du temps.'})}return out}
function prepTasks(nd){const pd=prepDoc[key(week)+'_'+nd];if(pd&&pd.items&&pd.items.length)return pd.items.filter(x=>!x.done&&!/matin/i.test(x.quand||'')).map(x=>x.tache);return autoPrep(nd).map(x=>x.t)}
function eveBanner(skip){const now=new Date(),ti=(now.getDay()+6)%7;if(now.getHours()<16||ti>=6||key(week)!==key(monday(now))||skip===ti+1)return '';const t=prepTasks(ti+1);if(!t.length)return '';
  return `<button class="eve" data-a="jour" data-d="${ti+1}"><span class="eve-i" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg></span><span class="eve-t"><b>Ce soir, pour demain</b><small>${esc(t.slice(0,2).join(' · '))}${t.length>2?` · +${t.length-2}`:''}</small></span><em>Voir</em></button>`}
let viewPref='auto',jday=null;try{viewPref=localStorage.getItem('repas-view')||'auto'}catch(e){}
const isCompact=()=>viewPref==='grid'||(viewPref==='auto'&&window.innerWidth<900);
const ABR={pdej:'P.-déj',matin:'Coll. matin',midi:'Midi',gouter:'Coll. aprèm',soir:'Soir'};
const dayState=t=>{const a=[0,1].map(i=>persState(t,i));return a.includes('na')?'na':a.includes('lo')?'lo':a.includes('hi')?'hi':'ok'};
const ini=i=>esc(String(PERS[i].nom).slice(0,2));
function persBars(t,full){return PERS.map((c,i)=>{const x=persT(t,i),pk=Math.min(100,x.kcal/c.kcal*100),pp=Math.min(100,x.prot/c.prot*100),okP=x.prot>=c.prot*.95,over=x.kcal>c.kcal*1.1;
  return `<div class="pbar"><small class="pbn">${esc(c.nom)}${full?` · ${fmtK(pOf(i))} portion`:''}</small><div class="mt${over?' over':''}"><span><b>${fmtI(x.kcal)}</b> / ${fmtI(c.kcal)} kcal</span><i><s style="width:${pk}%"></s></i></div><div class="mt pr${okP?' ok':''}"><span><b>${fmtI(x.prot)}</b> / ${c.prot} g prot.${okP?' ✓':''}</span><i><s style="width:${pp}%"></s></i></div></div>`}).join('')}
const shortName=n=>{const w=String(n).replace(/[,(].*$/,'').split(/\s+/).filter(x=>!/^(de|du|des|la|le|les|au|aux|et|à|d'|l')$/i.test(x));return w.slice(0,2).join(' ')};
const miniDish=r=>thumb(r);
function renderPlan(v){
  const today=key(new Date());let n=0;const old=v.querySelector('.week'),sl=old?old.scrollLeft:0,cmp=isCompact(),nb=Object.keys(plan).length;
  const vis=slotsShown();
  const tools=`<div class="sum"><span class="tools">${S?'<button class="pill hot" data-a="propw">Proposer la semaine</button>':''}<button class="pill" data-a="cib">${PERS.map(p=>fmtI(p.kcal)).join(' / ')} kcal</button></span><button class="pill more" data-a="more" aria-label="Plus d’options">⋯</button>${cmp?'':'<span class="scb"><button data-a="scl" data-s="-1" aria-label="Jours précédents">‹</button><button data-a="scl" data-s="1" aria-label="Jours suivants">›</button></span>'}</div>`;
  if(cmp){
    let h='<div class="wg" role="grid"><div class="wg-c"></div>'+JOURS.map((j,d)=>{const dt=addD(week,d);return `<button class="wg-d${key(dt)===today?' now':''}${notes[d]?' nt':''}" style="${sw(d)}" data-a="jour" data-d="${d}" data-dh="${d}" aria-label="Journée du ${j} ${fmtD(dt)}${notes[d]?' : '+esc(notes[d]):''}"><b>${j.slice(0,3)}</b><span>${dt.getDate()}</span></button>`}).join('');
    for(const [m,lab,sn] of vis){
      h+=`<div class="wg-l${sn?' sn':''}">${ABR[m]}</div>`;
      h+=JOURS.map((j,d)=>{const s=plan[d+'_'+m];if(!s)return `<button class="wg-x${sn?' sn':''}" data-a="slot" data-d="${d}" data-m="${m}" aria-label="${j} ${lab} : ajouter">+</button>`;
        n++;const r=s.recetteId&&rec(s.recetteId);
        const rp=repOf(d,m);
        return `<button class="wg-x full${s.reste?' rs':''}${rp?' rpl':''}${pop(d+'_'+m)}" style="${sw(d)}" data-a="slot" data-d="${d}" data-m="${m}" aria-label="${j} ${lab} : ${esc(r?r.nom:s.texte)}">${persOf(s)!==2?`<i class="pb">${persOf(s)}p</i>`:''}${r?(r.photo?miniDish(r):''):'<span class="tx">✎</span>'}<small lang="fr">${esc(shortName(r?r.nom:s.texte||'?'))}</small>${rp?`<b class="rpn">${esc(shortName(rp.nom))}</b>`:''}</button>`}).join('');
    }
    h+='<div class="wg-l tl">kcal<br>prot.<br><small>par pers.</small></div>'+JOURS.map((j,d)=>{const t=jour(d);return `<button class="wg-t pp2 ${dayState(t)}" data-a="jour" data-d="${d}" aria-label="${JOURS[d]} : ${PERS.map((c,i)=>{const x=persT(t,i);return esc(c.nom)+' '+fmtI(x.kcal)+' kcal, '+fmtI(x.prot)+' g'}).join(' ; ')}">${[0,1].map(i=>{const x=persT(t,i);return `<span class="pp ${persState(t,i)}"><em>${ini(i)}</em><b>${t.kcal?fmtP(Math.round(x.kcal/100)/10)+'k':'–'}</b><span>${t.prot?fmtI(x.prot)+'g':''}</span></span>`}).join('')}</button>`}).join('')+'</div>';
    v.innerHTML=eveBanner()+tipCard()+tools+(nb||!db?'':emptyWeek())+h+`<p class="hint" style="margin-top:8px">Pastilles du bas, une par personne (${PERS.map((c,i)=>ini(i)+' = '+esc(c.nom)).join(', ')}) : vert dans la cible, orange kcal à revoir, rouge protéines insuffisantes.</p>`;
  }else{
    v.innerHTML=eveBanner()+tipCard()+tools+(nb||!db?'':emptyWeek())+'<div class="week" id="wkg">'+JOURS.map((j,d)=>{
      const dt=addD(week,d),now=key(dt)===today,t=jour(d);
      const slots=vis.map(([m,lab,sn])=>{const s=plan[d+'_'+m];
        if(!s)return `<button class="slot${sn?' sn':''}" data-a="slot" data-d="${d}" data-m="${m}"><i>${lab}</i><em class="vide">${sn?'+ Collation':'+ Ajouter'}</em></button>`;
        n++;const r=s.recetteId&&rec(s.recetteId),nu=slotNut(s);
        const body=r?`${r.photo?firstIco(r):''}<em>${esc(r.nom)}</em>${nu&&nu.kcal?`<span class="tag">${nutTxt(nu)}</span>`:''}`:s.recetteId?'<em class="vide">Recette supprimée</em>':`<em>${esc(s.texte)}</em><span class="tag">${nu?fmtI(nu.kcal)+' kcal · '+fmtI(nu.prot)+' g prot.':'texte libre'}</span>`;
        const rp=repOf(d,m);
        return `<button class="slot${sn?' sn':''} full${r&&r.photo?' hp':''}${rp?' rpl':''}${pop(d+'_'+m)}" data-a="slot" data-d="${d}" data-m="${m}"><i>${lab}${s.reste?' <b class="rb">reste</b>':''}${persOf(s)!==2?` <b class="rb">${persOf(s)} pers.</b>`:''}</i>${body}${rp?`<em class="rpn">→ ${esc(rp.nom)}</em>`:''}</button>`}).join('');
      return `<section class="col${now?' now':''}" style="${sw(d)}"><h3 data-dh="${d}">${j}<span>${fmtD(dt)}</span>${now?'<u>Aujourd’hui</u>':''}</h3>${notes[d]?`<button class="cnote" data-a="note" data-d="${d}">✎ ${esc(notes[d])}</button>`:''}${slots}
      <div class="tot">${persBars(t,false)}
      <button class="prop" data-a="jour" data-d="${d}">Ouvrir la journée</button></div></section>`}).join('')+'</div>';
    const g=$('#wkg'),nw=g.querySelector('.now');
    if(scrollTo){scrollTo=false;g.scrollLeft=nw?nw.offsetLeft-g.offsetLeft-2:0}else g.scrollLeft=sl;
    g.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')g.scrollBy({left:(e.key==='ArrowRight'?1:-1)*g.clientWidth*.8,behavior:'smooth'})};g.tabIndex=0;
  }
  v.insertAdjacentHTML('beforeend',`<p class="hint">${n} repas planifiés, pour deux sauf indication ; ${esc(baseTxt())} portion.</p>`);
}
const emptyWeek=()=>emptyState('Semaine vide',S?'Touchez « Proposer la semaine » : Claude peut aussi reprendre des plats de la semaine dernière.':'Ajoutez des repas avec les +.','',1);
/* astuces des gestes, montrées une fois */
let tipSeen=false;try{tipSeen=localStorage.getItem('repas-tip1')==='1'}catch(e){}
const tipCard=()=>tipSeen?'':`<div class="tip"><b>Astuces</b><ul><li><b>Touchez</b> un repas pour le changer.</li><li><b>Maintenez</b> un repas puis glissez-le pour le déplacer, ou relâchez sur place pour le retirer.</li><li><b>Maintenez</b> un jour pour le vider ou le faire reproposer.</li><li>Le <b>logo</b> ouvre les réglages.</li></ul><button class="pill hot" data-a="tipok">Compris</button></div>`;

/* ---------- Journée ---------- */
const PREPKW=/veille|la nuit|une nuit|frigo|réfrigérateur|décongel|mariner|marinade|tremper|trempage|reposer/i;
function dayItemsAll(d){return REPAS.map(([m,lab])=>({m,lab,s:plan[d+'_'+m]})).filter(x=>x.s).map(x=>({...x,r:x.s.recetteId&&rec(x.s.recetteId)}))}
const dayItems=d=>dayItemsAll(d).filter(x=>!repOf(d,x.m));
function dayShopping(d){const mp=new Map(),cp=cookPlan('w');for(const it of dayItems(d)){const c=cp.get(d+'_'+it.m);if(!it.r||!c||!c.p)continue;const f=c.p/(num(it.r.portions)||2);for(const i of it.r.ingredients||[]){const nom=String(i.nom||'').trim();if(!nom)continue;const [u,uf]=unitOf(i.unite),k=norm(nom)+'|'+u;let e=mp.get(k);if(!e){e={nom,u,ul:String(i.unite||'').trim().replace(/s$/,''),q:0};mp.set(k,e)}e.q+=num(i.qte)*uf*f}}return [...mp.values()].sort((a,b)=>a.nom.localeCompare(b.nom,'fr'))}
let prepDoc={};
function renderJour(v){
  const todayI=(new Date().getDay()+6)%7,isCur=key(week)===key(monday(new Date()));
  const eve=new Date().getHours()>=18&&todayI<6;
  if(jday==null)jday=isCur?(eve?todayI+1:todayI):0;
  const d=jday,dt=addD(week,d),t=jour(d),items=dayItems(d);
  const nd=d+1,nItems=nd<7?dayItems(nd):[];
  const auto=nd<7?autoPrep(nd):[],cp=cookPlan('w'),vis=slotsShown();
  const pk=key(week)+'_'+nd,pd=prepDoc[pk];
  v.innerHTML=eveBanner(d)+`<div class="jd-days">${JOURS.map((j,i)=>{const x=addD(week,i);return `<button data-a="jsel" data-d="${i}" data-dh="${i}" aria-pressed="${i===d}" class="${isCur&&i===todayI?'tdy':''}" style="${sw(i)}"><b>${j.slice(0,3)}</b><span>${x.getDate()}</span></button>`}).join('')}</div>
  ${isCur&&eve&&d===todayI+1?`<p class="note" style="margin:0 0 10px">C’est le soir : voici demain, avec ce qu’il faut préparer ce soir en bas de page.</p>`:''}<section class="jd-hero" style="${sw(d)}"><div class="jd-ttl"><h2>${JOURS[d]} ${fmtD(dt)}</h2>${isCur&&d===todayI?'<u>Aujourd’hui</u>':''}</div>
  <button class="jnote${notes[d]?' on':''}" data-a="note" data-d="${d}">${notes[d]?'✎ '+esc(notes[d]):'+ Note du jour (sport, resto, invités…)'}</button>
  <div class="td-t">${persBars(t,true)}
  <p>${!t.kcal?'Rien de chiffré pour l’instant.':PERS.map((c,i)=>{const x=persT(t,i),rp=c.prot-x.prot,rk=c.kcal-x.kcal;return `<b>${esc(c.nom)}</b> : `+(rp<=c.prot*.05?'protéines ✓':`il manque ${fmtI(rp)} g de protéines`)+(rk>0?` · reste ${fmtI(rk)} kcal`:rk<-c.kcal*.1?` · ${fmtI(-rk)} kcal au-dessus`:'')}).join('<br>')}</p></div>
  ${vis.every(([m])=>plan[d+'_'+m])?'<p class="jd-done">✓ Journée complète</p>':S?`<button class="btn" style="width:100%;margin-top:10px" data-a="prop" data-d="${d}">${items.length?'Compléter la journée avec Claude':'Proposer la journée avec Claude'}</button>`:''}</section>
  <div class="sech"><h3 class="sec">Au menu</h3>${items.length?`<button class="btn d sm" data-a="clrday" data-d="${d}">Vider la journée</button>`:''}</div><div class="jd-meals">${vis.map(([m,lab])=>{const s=plan[d+'_'+m],r=s&&s.recetteId&&rec(s.recetteId),nu=slotNut(s),c=cp.get(d+'_'+m),cook=c&&c.p&&c.p!==2?c.p:0;
    if(!s)return `<button class="jd-m empty" data-a="slot" data-d="${d}" data-m="${m}"><i>${lab}</i><span>+ Ajouter</span></button>`;
    const rp=repOf(d,m);
    return `<div class="jd-m${rp?' rpl':''}${pop(d+'_'+m)}"><button class="jd-mb" data-a="slot" data-d="${d}" data-m="${m}">${r?`<span class="jd-ill">${miniDish(r)}</span>`:''}<span class="jd-tx"><i>${lab}${s.reste?' <b class="rb">reste</b>':''}</i><b>${esc(r?r.nom:s.texte||'Recette supprimée')}</b><small>${nu?(r?PERS.map((c,i)=>esc(c.nom)+' '+fmtI(nu.kcal*shareOf(i))+' kcal · '+fmtI(nu.prot*shareOf(i))+' g').join(' — '):fmtI(nu.kcal)+' kcal · '+fmtI(nu.prot)+' g prot.'):''}${r&&r.temps?' · '+esc(r.temps):''}</small>${rp?`<small class="rpt">Remplacé par ${esc(rp.nom)} · ${fmtI(rp.kcal)} kcal</small>`:''}${cook&&!rp?`<small class="ck4">À cuisiner pour ${cook}${c.restes.length?' : reste prévu ':''}${c.restes.map(k=>restLab(k,d)).join(', ')}</small>`:''}</span></button><div class="jd-act">${rp?`<button class="pill" data-a="hdel" data-id="${esc(rp.id)}" data-d="${d}">Rétablir le repas</button>`:`${r?`<button class="pill" data-a="fiche" data-id="${esc(r.id)}"${cook?` data-p="${cook}"`:''}>Fiche</button>${(r.etapes||[]).length?`<button class="pill hot" data-a="cook" data-id="${esc(r.id)}"${cook?` data-p="${cook}"`:''}>Cuisiner</button>`:''}`:''}<button class="pill" data-a="himp" data-d="${d}" data-m="${m}">Imprévu</button>`}</div></div>`}).join('')}</div>
  <div class="sech"><h3 class="sec">Hors planning</h3>${(hors[d]||[]).length?`<small class="hp-s">${fmtI((hors[d]||[]).reduce((a,x)=>a+(+x.kcal||0),0))} kcal</small>`:''}</div>
  ${(hors[d]||[]).map(x=>`<div class="hp-i"><span><b>${esc(x.nom)}</b><small>${fmtI(x.kcal)} kcal · ${fmtI(x.prot)} g prot.${x.remplace?' · à la place du '+mLab(x.remplace):''}</small></span><button class="x" data-a="hdel" data-id="${esc(x.id)}" data-d="${d}" aria-label="Retirer ${esc(x.nom)}">×</button></div>`).join('')}
  <button class="jd-m empty hp-add" data-a="hadd" data-d="${d}"><i>Pas prévu</i><span>+ J’ai mangé autre chose</span></button>
  ${(()=>{const L=dayShopping(d);return L.length?`<details class="jd-ing"><summary>Ingrédients de la journée (${L.length})</summary>${L.map(e=>`<div><span>${esc(e.nom)}</span><b>${esc(fmtQ(e.q,e.u,e.ul))}</b></div>`).join('')}</details>`:''})()}
  ${nd<7?`<section class="prep"><h3>Préparer demain · ${JOURS[nd]}</h3>
    ${nItems.length?`<p class="hint" style="margin:0 0 8px">${nItems.map(x=>esc(x.r?x.r.nom:x.s.texte)).join(' · ')}</p>`:'<p class="hint" style="margin:0">Rien de prévu demain pour l’instant.</p>'}
    ${pd&&pd.items&&pd.items.length?`<div class="prep-l">${pd.items.map((x,i)=>`<label class="prep-i${x.done?' on':''}"><input type="checkbox" data-a="pdone" data-k="${esc(pk)}" data-i="${i}"${x.done?' checked':''}><span><b>${esc(x.quand||'')}</b> ${esc(x.tache||'')}${x.duree?` <small>${esc(x.duree)}</small>`:''}${x.pour?`<small> · ${esc(x.pour)}</small>`:''}</span></label>`).join('')}${pd.conseil?`<p class="note" style="margin-top:8px">${esc(pd.conseil)}</p>`:''}</div>`
    :auto.length?`<div class="prep-l">${auto.map(x=>`<div class="prep-i"><span>${esc(x.t)}<small> · ${esc(x.pour)}</small></span></div>`).join('')}</div>`:(nItems.length?'<p class="hint" style="margin:0">Aucune préparation repérée la veille.</p>':'')}
    ${S&&nItems.some(x=>x.r)?`<button class="btn g" style="width:100%;margin-top:10px" data-a="prepai" data-d="${nd}">${pd?'Refaire le plan de préparation':'Plan de préparation avec Claude'}</button>`:''}
    ${DL&&prepTasks(nd).length?`<button class="btn g" style="width:100%;margin-top:8px" data-a="ics" data-d="${nd}">Me le rappeler à ${esc(RAPH.replace(':','h'))} (calendrier)</button>`:''}</section>`:`<p class="hint">Pour préparer lundi, passez à la semaine suivante.</p>`}`;
}
async function prepAI(nd){
  const items=dayItems(nd).filter(x=>x.r);if(!items.length)return;
  open(`<h2>Préparer ${JOURS[nd].toLowerCase()}</h2><p class="note" id="pst">Claude organise la préparation…</p><div class="row"><button class="btn g" data-a="close">Annuler</button></div>`);
  askCtl=new AbortController();
  const data=items.map(x=>({creneau:x.lab,plat:x.r.nom,reste:!!x.s.reste,temps:x.r.temps||'',ingredients:(x.r.ingredients||[]).map(i=>[i.qte,i.unite,i.nom].filter(Boolean).join(' ')),etapes:x.r.etapes||[]}));
  const prompt=`Tu aides un couple à préparer ses repas du lendemain (${JOURS[nd]}), cuisinés pour deux. Repas prévus : ${JSON.stringify(data)}${notes[nd]?`\nNote du couple pour ce jour : « ${notes[nd]} ».`:''}
Fais un plan de préparation concret et court : ce qu'il vaut mieux faire la veille au soir (décongeler, faire tremper, mariner, cuire à l'avance le riz ou les œufs, préparer les bocaux, couper les légumes, préparer la gamelle du midi…) et ce qui reste à faire le matin. Ne mets que des tâches utiles, 3 à 8 au total, dans l'ordre. Ignore les repas marqués reste (sauf pour rappeler de les sortir du frigo).
Réponds UNIQUEMENT en JSON : {"items":[{"quand":"Ce soir" ou "Demain matin","tache":"phrase courte","duree":"10 min","pour":"nom du plat"}],"conseil":"une phrase"}`;
  try{const o=await S.json(prompt,{signal:askCtl.signal,modelTier:'default'});
    const it=(Array.isArray(o&&o.items)?o.items:[]).slice(0,10).map(x=>({quand:String(x&&x.quand||'').slice(0,30),tache:String(x&&x.tache||'').slice(0,200),duree:String(x&&x.duree||'').slice(0,20),pour:String(x&&x.pour||'').slice(0,80),done:false})).filter(x=>x.tache);
    if(!it.length)throw {code:'bad'};
    const pk=key(week)+'_'+nd;await w(db.doc('prep/'+pk).set({week:key(week),items:it,conseil:String(o.conseil||'').slice(0,300),maj:Date.now()}));prepDoc[pk]={items:it,conseil:o.conseil||''};close();render();toast('Plan de préparation prêt.')}
  catch(e){const st=$('#pst');if(st)st.textContent=errMsg(e)}
}
/* ---------- envies avant proposition ---------- */
const LASTW='Reprendre des plats de la semaine dernière';
const ENVIES=[LASTW,'Asiatique','Méditerranéen','Mexicain','Léger','Végé','Rapide','Sans cuisson','Batch cooking','Graines et oléagineux','Réconfortant','Poisson'];
let lastPrefs={};try{lastPrefs=JSON.parse(localStorage.getItem('repas-prefs')||'{}')||{}}catch(e){}
function openPrefs(days,repl){
  const P=lastPrefs;
  open(`<h2>${days.length>1?'Proposer la semaine':(repl?'Reproposer ':'Proposer ')+JOURS[days[0]].toLowerCase()}</h2>${repl?'<p class="note" style="margin:0 0 10px">Claude refait toute la journée avec d’autres plats. Rien ne change tant que vous n’avez pas validé.</p>':''}<p class="hint" style="margin-top:0">Indiquez vos envies : tout est facultatif. Claude choisit dans vos recettes et en crée si rien ne correspond.</p>
  <label class="l">Envies générales</label><div class="chipsx" style="flex-wrap:wrap">${ENVIES.map(x=>`<button data-a="penv" data-v="${esc(x)}" aria-pressed="${(P.tags||[]).includes(x)}">${esc(x)}</button>`).join('')}</div>
  <input class="in" id="pg" style="margin-top:8px" placeholder="Autre chose ? ex. pas de porc, budget serré…" value="${esc(P.general||'')}">
  ${slotsShown().map(([m,lab])=>`<label class="l" for="pf_${m}">${lab}</label><input class="in" id="pf_${m}" placeholder="${{pdej:'ex. salé, rapide',matin:'ex. graines, fruit',midi:'ex. plutôt asiat, à emporter',gouter:'ex. shake après la salle',soir:'ex. léger, poisson'}[m]}" value="${esc((P.slots||{})[m]||'')}">`).join('')}
  <div class="row"><button class="btn g" data-a="close">Annuler</button><button class="btn" data-a="pgo" data-days="${days.join(',')}"${repl?' data-rep="1"':''}>Proposer</button></div>`,'fw');
}
function recMatch(r,f){if(!f)return true;const t=norm(r.nom)+' '+(r.ingredients||[]).map(i=>norm(i.nom)).join(' ')+' '+(r.tags||[]).map(norm).join(' ');return f.split(/\s+/).every(w2=>t.includes(w2))}
function sortRec(l){const k=r=>r.nutri||{};const by={nom:(a,b)=>String(a.nom).localeCompare(String(b.nom),'fr'),prot:(a,b)=>(+k(b).prot||0)-(+k(a).prot||0),kcal:(a,b)=>(+k(a).kcal||1e9)-(+k(b).kcal||1e9),ratio:(a,b)=>((+k(b).prot||0)/(+k(b).kcal||1e9))-((+k(a).prot||0)/(+k(a).kcal||1e9))};return [...l].sort(by[fsort]||by.nom)}
function renderRec(v){
  const f=sortRec(recettes.filter(r=>(!ftag||(ftag==='__fav'?r.avis==='fav':(r.tags||[]).includes(ftag)))));
  const big=recettes.length>=6;
  v.innerHTML=(S&&!big?`<button class="ask" data-a="ask"><span class="spark" aria-hidden="true"></span><span><b>Demander une fiche à Claude</b><small>Une envie, un lien TikTok, ou une recette copiée d’un site</small></span></button>`:'')+
    `<div class="bar sbar"><input class="in" id="q" type="search" placeholder="Plat ou ingrédient…" value="${esc(q)}" aria-label="Chercher une recette">${S&&big?'<button class="btn g askb" data-a="ask" aria-label="Demander une fiche à Claude"><span class="spark" aria-hidden="true"></span>Claude</button>':''}<button class="btn" data-a="new">+ Nouvelle</button></div>
    <div class="filt"><div class="chipsx">${['','__fav',...TAGS].map(t=>`<button data-a="ftag" data-v="${esc(t)}" aria-pressed="${ftag===t}">${t===''?'Toutes':t==='__fav'?'♥ Favoris':t}</button>`).join('')}</div>
    <label class="srt">Trier <select id="fs">${[['nom','Nom'],['prot','Plus de protéines'],['ratio','Protéines / kcal'],['kcal','Moins de kcal']].map(([k,l])=>`<option value="${k}"${fsort===k?' selected':''}>${l}</option>`).join('')}</select></label></div>`+
    (f.length?'<div class="grid">'+f.map(r=>`<div class="cardw" data-id="${esc(r.id)}"${recMatch(r,norm(q))?'':' hidden'}><button class="card" data-a="fiche" data-id="${esc(r.id)}" data-rc="${esc(r.id)}">${r.avis==="fav"?'<span class="fav">♥</span>':''}${cover(r)}<b>${esc(r.nom||'Sans nom')}</b><small>${[r.temps?esc(r.temps):'',r.portions?esc(r.portions)+' pers.':'',...(r.tags||[]).slice(0,2).map(esc)].filter(Boolean).join(' · ')}</small>${r.nutri&&r.nutri.kcal?`<span class="kp"><b>${fmtI(r.nutri.kcal*shareOf(0))} kcal</b><b class="p">${fmtI(r.nutri.prot*shareOf(0))} g prot.</b></span>`:''}</button><button class="cmore" data-a="rmenu" data-id="${esc(r.id)}" aria-label="Actions pour ${esc(r.nom||'cette recette')}">⋯</button></div>`).join('')+'</div>'
+'<p class="empty" id="nores" hidden>Aucune recette ne correspond.</p>'
    :(recettes.length?`<p class="empty">Aucune recette ne correspond.</p>`:emptyState('Aucune recette pour l’instant','Ajoutez votre premier plat, ou demandez-le à Claude.',`<button class="pill hot" data-a="new">+ Nouvelle recette</button>`)));
  const qi=$('#q'),filt=()=>{const f2=norm(q);let n=0;v.querySelectorAll('.cardw').forEach(c=>{const r=rec(c.dataset.id),ok=!!r&&recMatch(r,f2);c.hidden=!ok;if(ok)n++});const e=$('#nores');if(e)e.hidden=!!n||!v.querySelector('.cardw')};
  qi.oninput=()=>{q=qi.value;filt()};filt();
  $('#fs').onchange=e=>{fsort=e.target.value;try{localStorage.setItem('repas-sort',fsort)}catch(x){}render()};
}
function renderCourses(v){
  const L=liste(),todo=L.filter(e=>!e.st.coche&&!e.st.stock),inCart=L.filter(e=>e.st.coche),stock=L.filter(e=>e.st.stock&&!e.st.coche);
  const pc=L.length?Math.round((inCart.length+stock.length)/L.length*100):0;
  const row=e=>{const id='c'+hash(e.k);return `<div class="it${e.st.coche?' on':''}${e.st.stock?' stk':''}" style="--rc:${rayColor(e.nom)}"><input type="checkbox" id="${id}" data-a="chk" data-k="${esc(e.k)}"${e.st.coche?' checked':''} aria-label="Dans le panier"><label for="${id}">${esc(e.nom)}${e.plats.size?`<small>${esc([...e.plats].join(' · '))}</small>`:''}</label><span class="q">${esc(qtyTxt(e))}</span>${e.st.coche?'':`<button class="stkb${e.st.stock?' on':''}" data-a="stk" data-k="${esc(e.k)}" aria-label="${e.st.stock?'À acheter finalement':'J’en ai déjà'}">${e.st.stock?'À acheter':'J’ai'}</button>`}${e.x?`<button class="x" data-a="xdel" data-id="${esc(e.id)}" aria-label="Retirer">×</button>`:''}</div>`};
  const groups=RAYONS.map(([r,lab,col])=>{const it=todo.filter(e=>e.ray===r).sort((a,b)=>a.nom.localeCompare(b.nom,'fr'));return it.length?`<section class="ray" style="--rc:${col}"><h3><span></span>${lab}<em>${it.length}</em></h3>${it.map(row).join('')}</section>`:''}).join('');
  v.innerHTML=`<div class="cart"><div class="cart-per">Courses ${esc(periodLab())}</div><div class="cart-h"><div><b>${inCart.length+stock.length}</b> / ${L.length} articles</div><small class="live"><i></i>En direct à deux</small></div><i class="cart-p"><s style="width:${pc}%"></s></i>${todo.length?'<button class="btn shopb" data-a="shop">Mode magasin</button>':''}<div class="row cart-r"><button class="btn g" data-a="copy">Copier</button><a class="btn g lnk2" data-a="wa" href="#" target="_blank" rel="noopener">WhatsApp</a>${DL?'<button class="btn g" data-a="dlist">Imprimable</button>':''}</div></div>
  <div class="habs"><div class="habs-h"><b>Habituels</b><span><button class="pill" data-a="hman">Gérer</button>${habits.length?'<button class="pill hot" data-a="hall">Tout ajouter</button>':''}</span></div>
  ${habits.length?`<div class="chipsx">${habits.map(h=>`<button data-a="hadd" data-id="${esc(h.id)}" aria-pressed="${inWeek(h.nom)}">${inWeek(h.nom)?'✓ ':'+ '}${esc(h.nom)}</button>`).join('')}</div>`:'<p class="hint" style="margin:0">Café, lait, papier toilette… enregistrez vos achats de chaque semaine pour les ajouter en un geste.</p>'}</div>
  <form class="addx" id="xf"><input class="in" id="xn" placeholder="Ajouter : lessive, café…" aria-label="Article à ajouter"><input class="in" id="xq" placeholder="Qté" aria-label="Quantité"><button class="btn addb" aria-label="Ajouter à la liste">+</button></form>
  ${freeMeals().length?`<p class="note" style="margin:0 0 12px">Sans liste d’ingrédients : ${esc(freeMeals().join(', '))}. Pensez à ajouter ce qu’il faut à la main.</p>`:''}
  <p class="hint" style="margin:-4px 0 12px">Rangé par rayon, quantités selon le nombre de personnes, restes compris. « J’ai » retire un article, et l’appli s’en souvient.</p>`+
  (groups||(L.length?emptyState('Tout est pris','Bonnes courses !'):emptyState('Liste vide','Planifiez des repas cette semaine : leurs ingrédients s’additionnent ici.')))+
  (inCart.length?`<details class="done"><summary>Dans le panier (${inCart.length})</summary>${inCart.map(row).join('')}</details>`:'')+
  (stock.length?`<details class="done"><summary>Déjà au placard (${stock.length})</summary>${stock.map(row).join('')}</details>`:'');
  $('#xf').onsubmit=ev=>{ev.preventDefault();const n2=$('#xn').value.trim();if(!n2||!db)return;w(db.collection('extras').add({week:W(),nom:n2,qte:$('#xq').value.trim(),coche:false,stock:false,rayon:rayonOf(n2)}));$('#xn').value='';$('#xq').value='';$('#xn').focus()};
}

function open(html,cls){const pn=$('#pn');pn.onclick=null;pn.className='pn'+(cls?' '+cls:(/class="fiche|data-f="nom/.test(html)?' fw':''));pn.innerHTML='<div class="grab" aria-hidden="true"></div><button class="shx" data-a="close" aria-label="Fermer">×</button>'+html;pn.scrollTop=0;pn.style.transform='';if(!/shm/.test(cls||''))shopOn=false;$('#sh').classList.add('open')}
function close(){$('#sh').classList.remove('open');edit=null;fscale=null;shopOn=false;if(askCtl){askCtl.abort();askCtl=null}relLock();rr()}
{const pn=$('#pn');let y0=null,x0=0,dy=0;
 pn.addEventListener('touchstart',e=>{y0=null;if(pn.scrollTop>0||e.touches.length>1||e.target.closest('input,textarea,select,.chipsx,.sug'))return;y0=e.touches[0].clientY;x0=e.touches[0].clientX;dy=0},{passive:true});
 pn.addEventListener('touchmove',e=>{if(y0==null)return;dy=e.touches[0].clientY-y0;const dx=e.touches[0].clientX-x0;if(dy<=0||Math.abs(dx)>dy){if(dy<-4||Math.abs(dx)>12)y0=null;pn.style.transform='';return}e.preventDefault();pn.style.transition='none';pn.style.transform=`translateY(${dy}px)`},{passive:false});
 pn.addEventListener('touchend',()=>{if(y0==null)return;y0=null;pn.style.transition='';if(dy>110){pn.style.transform='translateY(110%)';setTimeout(close,180)}else pn.style.transform=''});}
$('#sh').addEventListener('click',e=>{if(e.target.id==='sh')close()});

