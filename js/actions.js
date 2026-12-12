/* Nos repas · écritures, gestes, menus, réglages, actions et synchro */
'use strict';
/* ---------- actions ---------- */
async function delRecipe(id){
  if(!db||!id)return;const r=rec(id);if(!r)return;const data={...r};delete data.id;
  try{const ps=await db.collection('planning').where('recetteId','==',id).get();const slots=ps.docs.map(x=>({id:x.id,data:{...x.data()}}));
    recW(id,null);await bulk(slots.map(x=>()=>{if(x.data.week===W())planW(x.data.day,x.data.meal,null);return db.doc('planning/'+x.id).delete()}));
    toast(`${r.nom} supprimée${slots.length?` (retirée de ${slots.length} créneau${slots.length>1?'x':''})`:''}.`,'Annuler',async()=>{recW(id,data);await bulk(slots.map(x=>()=>x.data.week===W()?planW(x.data.day,x.data.meal,x.data):db.doc('planning/'+x.id).set(x.data)));toast('Recette restaurée.')})}
  catch(e){toast(e&&e.code==='invalid_argument'?"Suppression refusée : ce compte n’a pas le droit d’écrire.":'Échec de la suppression, réessaie.')}
}
/* ---------- affichage instantané : on montre le résultat avant la confirmation de la base ---------- */
const ovPlan=new Map(),ovRec=new Map();let ovSeq=0;
const pkey=(d,m)=>d+'_'+m;
function applyOvPlan(){for(const [k,o] of ovPlan){if(o.v===null)delete plan[k];else plan[k]=o.v}}
function applyOvRec(){if(!ovRec.size)return;const by=new Map(recettes.map(r=>[r.id,r]));for(const [id,o] of ovRec){if(o.v===null)by.delete(id);else by.set(id,{id,...o.v})}recettes=[...by.values()].sort((a,b)=>String(a.nom).localeCompare(String(b.nom),'fr'))}
function planW(d,m,v){const k=pkey(d,m),seq=++ovSeq;ovPlan.set(k,{v,seq});if(v===null)delete plan[k];else{plan[k]=v;popK=k;popT=Date.now()}rr('plan');
  const p=v===null?sref(d,m).delete():sref(d,m).set(v);return p.then(()=>true,e=>{toast('Modification non enregistrée, réessaie.');return false}).finally(()=>setTimeout(()=>{if(ovPlan.get(k)?.seq===seq)ovPlan.delete(k)},1500))}
function recW(id,v){const seq=++ovSeq;ovRec.set(id,{v,seq});applyOvRec();rr('rec');
  const p=v===null?db.doc('recettes/'+id).delete():db.doc('recettes/'+id).set(v);return p.then(()=>true,e=>{toast('Modification non enregistrée, réessaie.');return false}).finally(()=>setTimeout(()=>{if(ovRec.get(id)?.seq===seq)ovRec.delete(id)},1500))}
const slotData=(d,m,body)=>({week:W(),day:+d,meal:m,reste:false,...body});
async function bulk(jobs,n=8){let i=0,fail=0;const run=async()=>{while(i<jobs.length){const j=jobs[i++];try{await j()}catch(e){fail++}}};await Promise.all(Array.from({length:Math.min(n,jobs.length)},run));if(fail)toast(fail+' modification(s) non enregistrée(s), réessaie.')}
async function clearSlots(keys,label){
  if(!db)return;const saved=keys.map(k=>[k,plan[k]]).filter(x=>x[1]);if(!saved.length){toast('Rien à retirer.');return}
  const jobs=saved.map(([k])=>{const [d,m]=k.split('_');return planW(d,m,null)});
  toast(`${label} · ${saved.length} repas`,'Annuler',async()=>{await Promise.all(saved.map(([k,s])=>{const [d,m]=k.split('_');return planW(d,m,s)}));toast('Rétabli')});
  await Promise.all(jobs);
}
/* appui long sur un repas : on le soulève, puis on le glisse vers un autre créneau, ou on relâche sur place pour le retirer */
document.body.insertAdjacentHTML('beforeend','<div id="dtip" aria-live="polite">Glissez vers un autre repas · relâchez sur place pour retirer</div>');
{let lpT=null,lpEl=null,lpX=0,lpY=0,lpAt=0,lift=null,ghost=null,over=null;
 const cancel=()=>{clearTimeout(lpT);lpT=null;if(lpEl)lpEl.classList.remove('lp');lpEl=null};
 const slotAt=(x,y)=>{const el=document.elementFromPoint(x,y);return el&&el.closest('[data-a=slot]')};
 const moveG=(x,y)=>{if(ghost)ghost.style.transform=`translate(${Math.round(x-42)}px,${Math.round(y-78)}px)`};
 const endLift=()=>{document.body.classList.remove('dragging');if(ghost)ghost.remove();ghost=null;if(over)over.classList.remove('over');over=null;if(lift)lift.el.classList.remove('lifted');lift=null;$('#dtip').classList.remove('show')};
 document.addEventListener('pointerdown',e=>{if(lift||e.button>0)return;const rc=e.target.closest('[data-rc]');
   if(rc){lpEl=rc;lpX=e.clientX;lpY=e.clientY;rc.classList.add('lp');lpT=setTimeout(()=>{cancel();lpAt=Date.now();try{navigator.vibrate&&navigator.vibrate(25)}catch(x){}openRecMenu(rc.dataset.rc)},500);return}
   const hd=e.target.closest('[data-dh]');
   if(hd){lpEl=hd;lpX=e.clientX;lpY=e.clientY;hd.classList.add('lp');lpT=setTimeout(()=>{cancel();lpAt=Date.now();try{navigator.vibrate&&navigator.vibrate(25)}catch(x){}openDay(+hd.dataset.dh)},500);return}
   const b=e.target.closest('[data-a=slot]');if(!b||!plan[b.dataset.d+'_'+b.dataset.m])return;lpEl=b;lpX=e.clientX;lpY=e.clientY;b.classList.add('lp');
   lpT=setTimeout(()=>{const d=b.dataset.d,m=b.dataset.m,s0=plan[d+'_'+m];cancel();if(!s0)return;lpAt=Date.now();try{navigator.vibrate&&navigator.vibrate(25)}catch(x){}
     const r=s0.recetteId&&rec(s0.recetteId);lift={d,m,el:b,x:lpX,y:lpY,name:r?r.nom:s0.texte||'Repas'};b.classList.add('lifted');document.body.classList.add('dragging');
     ghost=document.createElement('div');ghost.id='ghost';ghost.innerHTML=(r?(r.photo?miniDish(r):''):'<span class="tx">✎</span>')+`<b>${esc(shortName(lift.name))}</b>`;document.body.append(ghost);moveG(lpX,lpY);$('#dtip').classList.add('show')},500)},{passive:true});
 document.addEventListener('pointermove',e=>{
   if(lift){moveG(e.clientX,e.clientY);const t=slotAt(e.clientX,e.clientY),ok=t&&!(t.dataset.d===lift.d&&t.dataset.m===lift.m)?t:null;if(ok!==over){if(over)over.classList.remove('over');over=ok;if(over)over.classList.add('over')}return}
   if(lpT&&(Math.abs(e.clientX-lpX)>10||Math.abs(e.clientY-lpY)>10))cancel()},{passive:true});
 document.addEventListener('touchmove',e=>{if(lift&&e.cancelable)e.preventDefault()},{passive:false});
 document.addEventListener('pointerup',e=>{if(!lift){cancel();return}const L=lift,t=over,moved=Math.hypot(e.clientX-L.x,e.clientY-L.y)>24;endLift();lpAt=Date.now();
   if(t)moveSlot(L.d,L.m,t.dataset.d+'_'+t.dataset.m);else if(!moved)clearSlots([L.d+'_'+L.m],L.name+' retiré')},true);
 document.addEventListener('pointercancel',()=>{if(lift)endLift();else cancel()},true);
 document.addEventListener('scroll',()=>{if(!lift)cancel()},{passive:true,capture:true});
 document.addEventListener('click',e=>{if(Date.now()-lpAt<700&&e.target.closest('[data-a=slot],[data-dh],[data-rc]')){e.stopPropagation();e.preventDefault()}},true);
 document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-a=slot],[data-dh],[data-rc]'))e.preventDefault()});}
/* hors planning : ce qu'on a mangé en plus, compté dans le jour (valeurs par personne) */
const HQ=[['Carré de chocolat',55,1],['Pomme',80,0],['Banane',105,1],['Poignée d’amandes (30 g)',175,6],['Barre protéinée',200,20],['Shaker de whey',120,24],['Yaourt nature',60,5],['Croissant',260,5],['Pain au chocolat',300,5],['Part de pizza',280,12],['Bière 25 cl',105,1],['Verre de vin',85,0],['Café latte',120,6]];
function openHors(d,m0){open(`<h2>${m0?'Imprévu':'J’ai mangé autre chose'}</h2><p class="hint" style="margin-top:0">${JOURS[d]} ${fmtD(addD(week,d))} · compté dans les kcal et protéines du jour, pour une personne.</p>
  ${(()=>{const L=dayItemsAll(d).filter(x=>!repOf(d,x.m));return L.length?`<label class="l" for="hor">À la place de</label><select class="in" id="hor"><option value="">Rien, c’est en plus</option>${L.map(x=>`<option value="${x.m}"${x.m===m0?' selected':''}>${esc(x.lab)} · ${esc(x.r?x.r.nom:x.s.texte||'')}</option>`).join('')}</select><label class="l" for="hon">Ce que tu as mangé</label>`:''})()}
  <input class="in" id="hon" maxlength="80" placeholder="Ex. resto japonais, 2 parts de pizza…"><div class="two" style="margin-top:6px"><input class="in" id="hok" inputmode="numeric" placeholder="kcal"><input class="in" id="hoq" inputmode="numeric" placeholder="Protéines (g)"></div>
  ${S?`<div class="estr"><button class="btn g sm" data-a="hest">Estimer avec Claude</button><label class="btn g sm imgonly" hidden>Depuis une photo<input type="file" accept="image/*" id="hph" hidden></label></div>`:''}<p id="hos" class="note" hidden></p>
  <h3 class="sec">Raccourcis</h3><div class="sug">${HQ.map((x,i)=>`<button data-a="hq" data-i="${i}">${esc(x[0])}</button>`).join('')}</div>
  <div class="row"><button class="btn" data-a="hsave" data-d="${d}">Ajouter</button></div>`);showImg()}
function showImg(){if(S&&S.limits)S.limits().then(l=>{if(l&&l.images)document.querySelectorAll('.imgonly').forEach(x=>x.hidden=false)}).catch(()=>{})}
function addHors(d,nom,kcal,prot,id,remplace,quiet){if(!db)return;id=id||uid();remplace=remplace&&plan[d+'_'+remplace]?remplace:'';
  const cp0=remplace?cookPlan('w').get(d+'_'+remplace):null;
  const o={week:W(),day:+d,nom:String(nom).slice(0,80),kcal:+kcal||0,prot:+prot||0,at:Date.now(),remplace};(hors[d]=hors[d]||[]).push({id,...o});rr('plan');
  const p=w(db.doc('horsplan/'+id).set(o));if(quiet)return p;
  if(!remplace){toast(`${o.nom} : +${fmtI(o.kcal)} kcal, +${fmtI(o.prot)} g prot.`);return p}
  const s0=plan[d+'_'+remplace],r=s0&&s0.recetteId&&rec(s0.recetteId),lost=cp0&&cp0.restes&&cp0.restes.length?cp0.restes.map(k=>restLab(k,-1)).join(', '):'';
  const undo=()=>{hors[d]=(hors[d]||[]).filter(z=>z.id!==id);rr('plan');w(db.doc('horsplan/'+id).delete());toast('Repas prévu rétabli')};
  if(!r){toast(`${mLab(remplace)[0].toUpperCase()+mLab(remplace).slice(1)} remplacé par ${o.nom}.`,'Annuler',undo);return p}
  const t=nextFree(d,remplace);
  toast(`${r.nom} remplacé par ${o.nom}${lost?` (reste prévu ${lost} non cuisiné)`:''}.${t?' Replacer le plat '+(t[0]===d?'ce ':JOURS[t[0]].toLowerCase()+' ')+mLab(t[1])+' ?':''}`,t?'Replacer':'Annuler',t?()=>{setSlot(t[0],t[1],{recetteId:r.id,texte:'',kcal:0,prot:0,pers:persOf(s0)});toast(`${r.nom} replacé ${(t[0]===d?'ce ':JOURS[t[0]].toLowerCase()+' ')+mLab(t[1])}.`,'Annuler',()=>planW(t[0],t[1],null))}:undo);
  return p}
/* prochain midi ou soir libre après un créneau, dans la semaine */
function nextFree(d,m){const L=[];for(let dd=d;dd<7;dd++)for(const mm of ['midi','soir'])if(dd>d||MI[mm]>MI[m])L.push([dd,mm]);return L.find(([dd,mm])=>!plan[dd+'_'+mm])||null}
/* estimation des kcal et protéines par Claude, depuis un texte ou une photo */
async function estimate(f,img){if(!S)return;const n=$(f.n),st=$(f.st),t=(n&&n.value||'').trim();if(!t&&!img){toast('Décris ce que tu as mangé, ou ajoute une photo.');return}
  st.hidden=false;st.textContent=img?'Claude regarde la photo…':'Claude estime…';
  const prompt=`Estime l'apport nutritionnel pour UNE personne. ${img?'La photo montre ce qui a été mangé (portion visible pour une personne).'+(t?' Précisions : « '+t+' ».':''):'Ce qui a été mangé : « '+t+' ».'} Sans quantité précise, prends une portion française courante. Compte aussi ce qui se voit peu (huile, sauce, beurre).
Réponds UNIQUEMENT en JSON : {"nom":"nom court du plat","kcal":nombre,"prot":nombre en g,"detail":"une phrase : portions estimées"}`;
  try{const o=await S.json(prompt,{modelTier:'quick',...(img?{images:[img]}:{})});if(!$(f.st))return;const k=Math.max(0,Math.round(+o.kcal||0)),p=Math.max(0,Math.round(+o.prot||0));
    if(n&&!t&&o.nom)n.value=String(o.nom).slice(0,80);$(f.k).value=k||'';$(f.q).value=p||'';st.textContent=`Estimation : ${fmtI(k)} kcal, ${fmtI(p)} g de protéines${o.detail?' — '+String(o.detail).slice(0,200):''}. Ajuste si besoin.`}
  catch(e){if($(f.st))st.textContent=errMsg(e)}}
/* menu d'une recette (bouton ⋯ ou appui long sur la carte) */
function openRecMenu(id){const r=rec(id);if(!r)return;const n=Object.values(plan).filter(x=>x&&x.recetteId===id).length;
  open(`<div class="rm-h">${thumb(r,'rm-t')}<div><h2>${esc(r.nom||'Sans nom')}</h2><p class="hint" style="margin:2px 0 0">${n?`Prévue ${n} fois cette semaine`:'Pas prévue cette semaine'}</p></div></div><div class="menu">
  <button data-a="fiche" data-id="${esc(id)}">Voir la fiche</button>
  <button data-a="edit" data-id="${esc(id)}">Modifier</button>
  ${S?`<button data-a="editai" data-id="${esc(id)}">Modifier avec Claude</button>`:''}
  <button data-a="fplan" data-id="${esc(id)}">Ajouter au planning</button>
  <button class="dang" data-a="rdel" data-id="${esc(id)}">Supprimer la recette<small>${n?`Retirée aussi du planning (${n} repas), annulable`:'Annulable quelques secondes'}</small></button></div>`)}
/* menu d'une journée (appui long sur le jour) */
function openDay(d){const n=REPAS.filter(([m])=>plan[d+'_'+m]).length,emp=REPAS.length-n;
  open(`<h2>${JOURS[d]} ${fmtD(addD(week,d))}</h2><p class="hint" style="margin-top:0">${n?`${n} repas prévu${n>1?'s':''}`:'Rien de prévu'}${notes[d]?' · '+esc(notes[d]):''}</p><div class="menu">
  ${S&&n?`<button data-a="dprop" data-d="${d}">Reproposer toute la journée<small>Claude remplace ${n>1?'les '+n+' repas':'le repas'} par d’autres, à valider</small></button>`:''}
  ${S&&emp?`<button data-a="dfill" data-d="${d}">${n?'Compléter les créneaux vides':'Proposer la journée'}<small>${n?'Garde les repas déjà prévus':'Claude remplit la journée, à valider'}</small></button>`:''}
  <button data-a="jour" data-d="${d}">Ouvrir la journée</button>
  <button data-a="note" data-d="${d}">${notes[d]?'Modifier la note du jour':'Ajouter une note du jour'}</button>
  ${n?`<button class="dang" data-a="dclr" data-d="${d}">Vider la journée<small>${n} repas retiré${n>1?'s':''}, annulable</small></button>`:''}</div>`)}
/* midi = reste de la veille : un dîner choisi remplit le lendemain midi s'il est libre */
async function veilleMidi(d,id){const n=(d+1)%7;if(!VEILLE.has(n)||!db)return false;const r=rec(id);if(!r)return false;
  if(d<6){if(plan[n+'_midi'])return false;setSlot(n,'midi',{recetteId:id,texte:'',kcal:0,prot:0,reste:true});toast(`Reste mis ${JOURS[n].toLowerCase()} midi : cuisinez ${r.nom} en double.`);return true}
  const wk=key(addD(week,7));try{const x=await sref(0,'midi',wk).get();if(x.exists)return false;await sref(0,'midi',wk).set({week:wk,day:0,meal:'midi',reste:true,recetteId:id,texte:'',kcal:0,prot:0});toast(`Reste mis lundi prochain midi : cuisinez ${r.nom} en double.`);return true}catch(e){return false}}
/* restes : proposer de placer le reste d'un plat prévu pour 4 ou plus */
function offerReste(d,m,id){const r=rec(id),p=num(r&&r.portions);if(!r||p<4||!/^(midi|soir)$/.test(m))return;
  const c=cookPlan().get(d+'_'+m);if(c&&c.restes&&c.restes.length)return;
  const cand=m==='soir'?[[d+1,'midi'],[d+1,'soir']]:[[d,'soir'],[d+1,'midi']],t=cand.find(([dd,mm])=>dd<7&&!plan[dd+'_'+mm]);if(!t)return;
  const lab=(t[0]===d?'ce ':JOURS[t[0]].toLowerCase()+' ')+mLab(t[1]);
  setTimeout(()=>toast(`Recette pour ${fmtI(p)} : mettre le reste ${lab} ?`,'Oui',()=>{setSlot(t[0],t[1],{recetteId:id,texte:'',kcal:0,prot:0,reste:true});toast(`Reste ajouté ${lab}, compté dans les courses.`)}),60)}
/* notes du jour */
const NSUG=['Sport le soir','Sport le midi','Repos','Resto le midi','Resto le soir','Invités le soir','Soirée chargée','Télétravail'];
const ovNote=new Map();
function openNote(d){open(`<h2>Note · ${JOURS[d]} ${fmtD(addD(week,d))}</h2><p class="hint" style="margin-top:0">Visible par vous deux. Claude en tient compte quand il propose les repas.</p><input class="in" id="nt" maxlength="120" placeholder="Ex. sport le soir, invités…" value="${esc(notes[d]||'')}"><div class="sug">${NSUG.map(x=>`<button data-a="nsug">${x}</button>`).join('')}</div><div class="row">${notes[d]?`<button class="btn d" data-a="nsave" data-d="${d}" data-clear="1">Effacer</button>`:''}<button class="btn" data-a="nsave" data-d="${d}">Enregistrer</button></div>`)}
function setNote(d,t){if(!db)return;t=String(t||'').trim().slice(0,120);const k=String(d);ovNote.set(k,{v:t,at:Date.now()});if(t)notes[d]=t;else delete notes[d];rr('note');
  const ref=db.doc('notes/'+W()+'_'+d);return w(t?ref.set({week:W(),day:+d,texte:t}):ref.delete())}
/* rappels : fichier calendrier avec alarme, la veille au soir */
const icsEsc=t=>String(t).replace(/\\/g,'\\\\').replace(/[,;]/g,x=>'\\'+x).replace(/\n/g,'\\n');
const icsFold=l=>{const out=[];let c=[...l];while(c.length>60){out.push(c.slice(0,60).join(''));c=c.slice(60)}out.push(c.join(''));return out.join('\r\n ')};
function icsFor(days){
  const [hh,mm]=RAPH.split(':').map(Number),p2=n=>String(n).padStart(2,'0'),dt=x=>`${x.getFullYear()}${p2(x.getMonth()+1)}${p2(x.getDate())}T${p2(isFinite(hh)?hh:19)}${p2(isFinite(mm)?mm:0)}00`;
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),ev=[];
  for(const nd of days){const t=prepTasks(nd);if(!t.length)continue;const plats=dayItems(nd).map(x=>x.r?x.r.nom:x.s.texte).filter(Boolean);
    ev.push('BEGIN:VEVENT','UID:nos-repas-'+key(week)+'-'+nd,'DTSTAMP:'+stamp,'DTSTART:'+dt(addD(week,nd-1)),'DURATION:PT15M','SUMMARY:'+icsEsc('Préparer '+JOURS[nd].toLowerCase()+(plats.length?' : '+plats.slice(0,3).join(', '):'')),'DESCRIPTION:'+icsEsc(t.map(x=>'• '+x).join('\n')),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEsc('Préparer demain'),'TRIGGER:PT0M','END:VALARM','END:VEVENT')}
  if(!ev.length)return null;return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Nos repas//FR','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].map(icsFold).join('\r\n')+'\r\n'}
async function saveIcs(days,name){const t=icsFor(days);if(!t){toast('Aucune préparation à rappeler.');return}await saveFile(name,t,'text/calendar');}
/* mode magasin : grande liste à cocher, en direct, écran allumé */
function drawShop(){const pn=$('#pn'),y=pn.scrollTop,L=liste(),todo=L.filter(e=>!e.st.coche&&!e.st.stock),done=L.filter(e=>e.st.coche),tot=todo.length+done.length;
  const row=e=>`<button class="sh-i${e.st.coche?' on':''}" data-a="shopchk" data-k="${esc(e.k)}" style="--rc:${rayColor(e.nom)}"><span class="sh-b" aria-hidden="true"></span><span class="sh-n">${esc(e.nom)}</span><b>${esc(qtyTxt(e))}</b></button>`;
  const groups=RAYONS.map(([r,lab,col])=>{const it=todo.filter(e=>e.ray===r).sort((a,b)=>a.nom.localeCompare(b.nom,'fr'));return it.length?`<h3 class="sh-r" style="--rc:${col}"><span></span>${lab}</h3>${it.map(row).join('')}`:''}).join('');
  open(`<div class="shop"><div class="sh-top"><h2>Mode magasin</h2><span><b>${done.length}</b> / ${tot}</span></div><i class="ckbar"><s style="width:${tot?done.length/tot*100:0}%"></s></i>${groups||emptyState('Tout est dans le panier','Bravo, bonnes courses !')}${done.length?`<h3 class="sh-r dn"><span></span>Dans le panier (${done.length})</h3>${done.map(row).join('')}`:''}<p class="hint">Les coches s’affichent en direct sur vos deux téléphones. L’écran reste allumé.</p></div>`,'fw shm');shopOn=true;pn.scrollTop=y}
function openEquip(){open(`<h2>Notre équipement</h2><p class="hint" style="margin-top:0">Claude en tient compte dans toutes les recettes qu’il écrit : fiches, imports et propositions de la semaine. Avec un four et un air fryer, chaque fiche donne les deux cuissons, la plus adaptée en premier, avec température et durée.</p>
  <div class="chipsx" style="flex-wrap:wrap">${EQUIPS.map(([k,l])=>`<button data-a="eqt" data-v="${k}" aria-pressed="${EQUIP.has(k)}">${esc(l)}</button>`).join('')}</div>
  <div class="row"><button class="btn" data-a="close">Terminé</button></div>`)}
function openVeille(){open(`<h2>Midis = reste de la veille</h2><p class="hint" style="margin-top:0">Les jours cochés, le midi reprend le plat du dîner de la veille (le lundi : celui du dimanche soir). On cuisine donc le soir en double, et les courses en tiennent compte. Claude choisit pour ces soirs-là des plats qui se réchauffent et se transportent bien.</p>
  <div class="chipsx" style="flex-wrap:wrap">${JOURS.map((j,i)=>`<button data-a="vlt" data-v="${i}" aria-pressed="${VEILLE.has(i)}">${esc(j)}</button>`).join('')}</div>
  <div class="row"><button class="btn g" data-a="vlwk">Lundi → vendredi</button><button class="btn" data-a="close">Terminé</button></div>`)}
/* réglages (logo) */
function openSettings(){open(`<h2>Réglages</h2><div class="menu set">
  <button data-a="cib">Nos objectifs<small>${PERS.map(p=>esc(p.nom)+' '+fmtI(p.kcal)+' kcal · '+p.prot+' g').join(' — ')}</small></button>
  <button data-a="vtog">Affichage du planning<small>${isCompact()?'Grille compacte':'Colonnes détaillées'} · toucher pour changer</small></button>
  <button data-a="snk">Collations du matin et de l’après-midi<small>${SNACKS?'Affichées':'Masquées (sauf si un repas y est prévu)'} · toucher pour changer</small></button>
  <button data-a="veille">Midis = reste de la veille<small>${VEILLE.size?JOURS.filter((j,i)=>VEILLE.has(i)).map(j=>j.slice(0,3).toLowerCase()+'.').join(' '):'Jamais'} · on cuisine le soir en double</small></button>
  <button data-a="equip">Notre équipement<small>${EQUIP.size?esc(EQUIPS.filter(([k])=>EQUIP.has(k)).map(x=>x[1].replace(/ \(.*$/,'')).join(', ')):'Non précisé'} · Claude en tient compte dans ses recettes</small></button>
  <label class="mrow">Semaine de courses<select id="shd">${JOURS.map((j,i)=>`<option value="${i}"${i===SHOPD?' selected':''}>du ${j.toLowerCase()} au ${JOURS[(i+6)%7].toLowerCase()}</option>`).join('')}</select></label>
  <label class="mrow">Heure des rappels de préparation<input type="time" id="rph" value="${esc(RAPH)}"></label>
  ${DL?'<button data-a="bak">Sauvegarde et restauration<small>Télécharger ou restaurer toutes vos données</small></button>':''}</div><div id="setx"></div>`);
  $('#rph').onchange=e=>{RAPH=e.target.value||'19:00';try{localStorage.setItem('repas-rappel',RAPH)}catch(x){}};
  $('#shd').onchange=e=>{SHOPD=+e.target.value;db&&w(db.doc('reglages/courses').set({jour:SHOPD}));watchWeek();toast(`La liste de courses couvre du ${JOURS[SHOPD].toLowerCase()} au ${JOURS[(SHOPD+6)%7].toLowerCase()}.`)};
  if(window.__settingsExtra)window.__settingsExtra($('#setx'))}
{const br=document.querySelector('.brand');if(br){br.setAttribute('role','button');br.tabIndex=0;br.setAttribute('aria-label','Réglages');br.onclick=openSettings;br.onkeydown=e=>{if(e.key==='Enter')openSettings()}}}
async function moveSlot(d,m,to){
  const [d2,m2]=to.split('_');if(+d2===+d&&m2===m)return close();
  const a=plan[d+'_'+m],b=plan[d2+'_'+m2];close();
  if(!a)return;
  const p=Promise.all([planW(d2,m2,{...a,day:+d2,meal:m2,week:W()}),b?planW(d,m,{...b,day:+d,meal:m,week:W()}):planW(d,m,null)]);
  toast(b?'Repas échangés.':`Déplacé vers ${JOURS[d2].toLowerCase()} ${mLab(m2)}.`,'Annuler',()=>moveSlot(d2,m2,d+'_'+m));await p;
}
const ovChk=new Map();
function setCheck(k,patch){
  if(!db)return;
  if(k.startsWith('x:')){const x=extras.find(z=>z.id===k.slice(2));if(x)Object.assign(x,patch);ovChk.set(k,{v:patch,at:Date.now()});rr('shop');return w(db.doc('extras/'+k.slice(2)).update(patch))}
  const cur=coches[k]||{},nv={coche:!!cur.coche,stock:!!cur.stock,...patch};coches[k]=nv;ovChk.set(k,{v:nv,at:Date.now()});rr('shop');return w(db.doc('courses/'+W()+'_'+hash(k)).set({week:W(),k,...nv}));
}
const fresh=o=>o&&Date.now()-o.at<1500;

document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-a],[data-t]');if(!b)return;
  if(b.dataset.t){tab=b.dataset.t;try{localStorage.setItem('repas-tab',tab)}catch(e){}render();window.scrollTo({top:0});return}
  const a=b.dataset.a,d=b.dataset.d,m=b.dataset.m;
  if(a==='close')return close();
  if(a==='slot')return openSlot(d,m);
  if(a==='scl'){const g=$('#wkg');g&&g.scrollBy({left:+b.dataset.s*g.clientWidth*.8,behavior:'smooth'});return}
  if(a==='prest'){setSlot(d,m,{recetteId:b.dataset.id,texte:'',kcal:0,prot:0,reste:true});toast('Ajouté en reste.');return close()}
  if(a==='ppick'){setSlot(d,m,{recetteId:b.dataset.id,texte:'',kcal:0,prot:0});close();if(m==='soir'&&await veilleMidi(+d,b.dataset.id))return;return offerReste(+d,m,b.dataset.id)}
  if(a==='hadd')return openHors(+d);
  if(a==='himp')return openHors(+d,m);
  if(a==='hq'){const x=HQ[+b.dataset.i];$('#hon').value=x[0];$('#hok').value=x[1];$('#hoq').value=x[2];$('#hos').hidden=true;return}
  if(a==='hest')return estimate({n:'#hon',k:'#hok',q:'#hoq',st:'#hos'});
  if(a==='pest')return estimate({n:'#pt',k:'#pk',q:'#pq',st:'#pst'});
  if(a==='hsave'){const nom=$('#hon').value.trim(),k=Math.max(0,Math.round(num($('#hok').value))),p=Math.max(0,Math.round(num($('#hoq').value)));if(!nom&&!k){toast('Indique ce que tu as mangé.');return}if(!k&&!p){toast('Ajoute les kcal (ou « Estimer avec Claude »).');return}const rm=($('#hor')||{}).value||'';close();return addHors(+d,nom||'Extra',k,p,null,rm)}
  if(a==='hdel'){const L=hors[d]||[],x=L.find(z=>z.id===b.dataset.id);if(!x||!db)return;hors[d]=L.filter(z=>z!==x);rr('plan');w(db.doc('horsplan/'+x.id).delete());return toast(x.remplace?'Repas prévu rétabli':x.nom+' retiré','Annuler',()=>addHors(+d,x.nom,x.kcal,x.prot,x.id,x.remplace,true))}
  if(a==='ptx'){const t=$('#pt').value.trim();if(t)setSlot(d,m,{recetteId:'',texte:t,kcal:Math.max(0,Math.round(num($('#pk').value))),prot:Math.max(0,Math.round(num($('#pq').value)))});return close()}
  if(a==='pclr'){close();return clearSlots([d+'_'+m],'Repas retiré')}
  if(a==='mvgo')return moveSlot(d,m,$('#mv').value);
  if(a==='tipok'){tipSeen=true;try{localStorage.setItem('repas-tip1','1')}catch(e){}return render()}
  if(a==='pers'){const cur=plan[d+'_'+m];if(!cur)return;const y=$('#pn').scrollTop;planW(d,m,{...cur,pers:Math.max(1,Math.min(20,persOf(cur)+ +b.dataset.s))});openSlot(d,m);$('#pn').scrollTop=y;return}
  if(a==='snk'){SNACKS=!SNACKS;try{localStorage.setItem('repas-snacks',SNACKS?'1':'0')}catch(e){}return openSettings()}  if(a==='dprop')return openPrefs([+d],true);
  if(a==='dfill')return openPrefs([+d]);
  if(a==='dclr'){close();return clearSlots(REPAS.map(([m])=>d+'_'+m),JOURS[+d]+' vidé')}
  if(a==='note')return openNote(+d);
  if(a==='nsug'){const i=$('#nt');if(i)i.value=b.textContent;return}
  if(a==='nsave'){const t=b.dataset.clear?'':$('#nt').value;close();return setNote(+d,t)}
  if(a==='ics')return saveIcs([+d],'rappel-'+norm(JOURS[+d])+'.ics');
  if(a==='icsw'){close();return saveIcs([0,1,2,3,4,5,6],'rappels-semaine-'+W()+'.ics')}
  if(a==='shop'){await getLock();return drawShop()}
  if(a==='shopchk'){const k=b.dataset.k,e=liste().find(x=>x.k===k);if(!e)return;b.classList.add('tick');setTimeout(()=>setCheck(k,{coche:!e.st.coche}),180);return}
  if(a==='fmore'){const mnu=b.closest('.fiche').querySelector('.fmenu');mnu.hidden=!mnu.hidden;b.setAttribute('aria-expanded',!mnu.hidden);if(!mnu.hidden)mnu.scrollIntoView({block:'nearest',behavior:'smooth'});return}
  if(a==='rmenu')return openRecMenu(b.dataset.id);
  if(a==='rdel'){close();return delRecipe(b.dataset.id)}
  if(a==='fplan'){const id=b.dataset.id;return openPlanFor(id)}
  if(a==='fpgo'){const [dd,mm]=$('#fpw').value.split('_');close();setSlot(+dd,mm,{recetteId:b.dataset.id,texte:'',kcal:0,prot:0});toast(`Ajouté ${JOURS[dd].toLowerCase()} ${mLab(mm)}.`);return offerReste(+dd,mm,b.dataset.id)}
  if(a==='propw')return openPrefs([0,1,2,3,4,5,6]);
  if(a==='penv'){b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');return}
  if(a==='pgo'){const days=b.dataset.days.split(',').map(Number),tags=[...document.querySelectorAll('[data-a=penv][aria-pressed=true]')].map(x=>x.dataset.v),general=$('#pg').value.trim(),slots={};for(const [m] of REPAS){const x=($('#pf_'+m)||{}).value;if(x&&x.trim())slots[m]=x.trim()}
    lastPrefs={tags,general,slots};try{localStorage.setItem('repas-prefs',JSON.stringify(lastPrefs))}catch(e){}
    const txt=[tags.filter(x=>x!==LASTW).length?'style général : '+tags.filter(x=>x!==LASTW).join(', '):'',general,...REPAS.filter(([m])=>slots[m]).map(([m,lab])=>lab+' : '+slots[m])].filter(Boolean).join(' ; ');
    return propose(days,{txt,replace:!!b.dataset.rep,last:tags.includes(LASTW)})}
  if(a==='jour'){jday=+b.dataset.d;tab='jour';try{localStorage.setItem('repas-tab',tab)}catch(e){}render();window.scrollTo({top:0});return}
  if(a==='jsel'){jday=+b.dataset.d;return render()}
  if(a==='vtog'){close();viewPref=isCompact()?'cols':'grid';try{localStorage.setItem('repas-view',viewPref)}catch(e){}scrollTo=true;return render()}
  if(a==='prepai')return prepAI(+b.dataset.d);
  if(a==='pdone'){const pk=b.dataset.k,pd=prepDoc[pk];if(!pd)return;pd.items[+b.dataset.i].done=b.checked;b.closest('.prep-i').classList.toggle('on',b.checked);return db&&w(db.doc('prep/'+pk).update({items:pd.items}))}
  if(a==='phdel'){const id=b.dataset.id,r=rec(id);if(!r||!db)return;if(b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent='Confirmer la suppression';return}
    const old=r.photo;if(await w(db.doc('recettes/'+id).update({photo:''}))){r.photo='';if(window.removePhoto)window.removePhoto(old);openFiche(id);toast('Photo supprimée.')}return}
  if(a==='gemp'){const r=rec(b.dataset.id);if(!r)return;const V={bol:'dans un bol en céramique',soupe:'dans un bol, avec un filet de crème',poke:'dans un grand bol',pates:'dans une assiette creuse',gratin:'dans un plat à gratin, une part servie à côté',assiette:'dans une grande assiette blanche',salade:'dans un saladier',tarte:'sur une assiette, une part découpée',pizza:'sur une planche en bois',gateau:'une part sur une petite assiette',yaourt:'dans un bol, garnitures bien visibles',shake:'dans un grand verre',sandwich:'sur une planche',oeufs:'dans une poêle',crepes:'en pile sur une assiette',snack:'dans une petite assiette',rouleaux:'sur une assiette avec une petite sauce'};
    const ing=(r.ingredients||[]).map(i=>i.nom).filter(Boolean).slice(0,6).join(', ');
    const t=`Illustration à l’aquarelle réaliste de « ${r.nom} »${ing?' (ingrédients bien visibles : '+ing+')':''}, servi ${V[dishType(r)]||'dans une assiette'}, vue de trois quarts. Peinture fine et très détaillée sur papier aquarelle à grain : textures des aliments rendues avec précision, couleurs appétissantes et fidèles à la réalité, couches de peinture transparentes, reflets et ombres douces, quelques contours discrets à l’encre fine. Fond en lavis doux turquoise, bleu et violet qui se diffuse sur les bords. Aliments et proportions exacts, pas de style cartoon, pas de rendu photo ni 3D. Plat centré qui remplit bien l’image, format paysage 4:3, sans texte ni logo.`;
    try{await navigator.clipboard.writeText(t);toast('Description copiée : colle-la dans Gemini, enregistre l’image, puis « Ajouter une photo ».')}catch(e){open(`<h2>Description pour Gemini</h2><p class="note">${esc(t)}</p>`)}return}
  if(a==='clrday'){if(b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent='Confirmer';return}return clearSlots(REPAS.map(([m])=>b.dataset.d+'_'+m),JOURS[+b.dataset.d]+' vidé')}
  if(a==='clrweek'){if(b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent='Toucher encore pour vider toute la semaine';return}close();return clearSlots(Object.keys(plan),'Semaine vidée')}
  if(a==='pok')return applyPend();
  if(a==='avis'){const r=rec(b.dataset.id);if(!r||!db)return;const v2=r.avis===b.dataset.v?'':b.dataset.v;r.avis=v2;document.querySelectorAll('[data-a=avis]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===v2));return w(db.doc('recettes/'+r.id).update({avis:v2}))}
  if(a==='cib')return open(`<h2>Nos objectifs</h2><p class="hint" style="margin-top:0">Vous mangez les mêmes plats ; chaque plat est partagé selon vos objectifs kcal. Repère courant en musculation : 1,6 à 2 g de protéines par kg de poids corporel.</p>${PERS.map((c,i)=>`<label class="l" for="cn${i}">Personne ${i+1}</label><input class="in" id="cn${i}" value="${esc(c.nom)}" maxlength="20"><div class="two"><span><label class="l" for="ck${i}">kcal / jour</label><input class="in" id="ck${i}" inputmode="numeric" value="${c.kcal}"></span><span><label class="l" for="cp${i}">Protéines (g)</label><input class="in" id="cp${i}" inputmode="numeric" value="${c.prot}"></span></div>`).join('')}<p class="hint">Partage actuel d’un plat : ${esc(PERS[0].nom)} ${pctOf(0)} %, ${esc(PERS[1].nom)} ${pctOf(1)} %.</p><div class="row"><button class="btn g" data-a="close">Annuler</button><button class="btn" data-a="csave">Enregistrer</button></div>`);
  if(a==='csave'){const np=[0,1].map(i=>({nom:$('#cn'+i).value.trim().slice(0,20)||PERS[i].nom,kcal:Math.round(num($('#ck'+i).value)),prot:Math.round(num($('#cp'+i).value))}));if(!np.every(p=>p.kcal>800&&p.kcal<6000&&p.prot>20&&p.prot<400)){toast('Valeurs à vérifier.');return}PERS=np;syncCible();close();render();db&&w(db.doc('reglages/profils').set({p:PERS}));return}
  if(a==='pagain'){const ds=pend?pend.days:[],pf=pend?pend.prefs:null;pend=null;return propose(ds,pf)}
  if(a==='hman')return openHabs();
  if(a==='hadd'){const h=habits.find(x=>x.id===b.dataset.id);if(h){if(inWeek(h.nom))toast('Déjà dans la liste.');else if(await addHab(h))toast(h.nom+' ajouté.')}return}
  if(a==='hall'){let n=0;for(const h of habits)if(!inWeek(h.nom)&&await addHab(h))n++;toast(n?`${n} habituel${n>1?'s':''} ajouté${n>1?'s':''}.`:'Tout est déjà dans la liste.');return}
  if(a==='hdel'){if(db&&await w(db.doc('habituels/'+b.dataset.id).delete()))setTimeout(openHabs,300);return}
  if(a==='hfrom'){const e=extras.find(x=>x.id===b.dataset.id);if(e&&db&&await w(db.collection('habituels').add({nom:e.nom,qte:e.qte||''})))setTimeout(openHabs,300);return}
  if(a==='prop')return openPrefs([+b.dataset.d]);
  if(a==='new')return openEdit(null);
  if(a==='edit')return openEdit(rec(b.dataset.id));
  if(a==='fiche'){fscale=b.dataset.p?+b.dataset.p:null;return openFiche(b.dataset.id)}
  if(a==='fsc'){const r=rec(b.dataset.id);fscale=Math.max(1,Math.min(20,(fscale||num(r.portions)||2)+ +b.dataset.s));const y=$('#pn').scrollTop;openFiche(r.id);$('#pn').scrollTop=y;return}
  if(a==='cook'){cookR=rec(b.dataset.id);cookI=0;fscale=b.dataset.p?+b.dataset.p:(fscale||2);await getLock();return drawCook()}
  if(a==='ckn'){cookI++;return drawCook()}
  if(a==='ckp'){cookI=Math.max(0,cookI-1);return drawCook()}
  if(a==='tmr'){startTimer(+b.dataset.s,b.dataset.l);toast('Minuteur lancé.');return}
  if(a==='tmstop'){tmEnd=0;clearInterval(tmT);tick();return}
  if(a==='ask')return openAsk();
  if(a==='asug'){$('#aq').value=b.textContent;return}
  if(a==='apaste'){try{const t=(await navigator.clipboard.readText()).trim();if(t){const q2=$('#aq');q2.value=(q2.value.trim()?q2.value.trim()+'\n':'')+t.slice(0,4000)}else toast('Rien à coller.')}catch(e){toast('Collez le lien à la main (appui long dans le champ).')}return}
  if(a==='ago')return runAsk();
  if(a==='bulk')return openBulk();
  if(a==='equip')return openEquip();
  if(a==='veille'){openVeille();return}
  if(a==='vlt'||a==='vlwk'){if(a==='vlwk')VEILLE=new Set([0,1,2,3,4]);else{const k=+b.dataset.v;if(VEILLE.has(k))VEILLE.delete(k);else VEILLE.add(k)}document.querySelectorAll('[data-a=vlt]').forEach(x=>x.setAttribute('aria-pressed',VEILLE.has(+x.dataset.v)));db&&w(db.doc('reglages/repas').set({veille:[...VEILLE].sort()}));return}
  if(a==='eqt'){const k=b.dataset.v;if(EQUIP.has(k))EQUIP.delete(k);else EQUIP.add(k);b.setAttribute('aria-pressed',EQUIP.has(k));db&&w(db.doc('reglages/equipement').set({liste:[...EQUIP]}));return}
  if(a==='bkcopy'){const t=BULK_FMT(($('#bkw')?.value||'').trim().slice(0,600));try{await navigator.clipboard.writeText(t);b.textContent='Copié ✓';toast('Demande copiée : colle-la dans Claude.')}catch(e){const d=document.querySelector('.bkd');if(d){d.open=true;$('#bkp').select()}toast('Copie automatique impossible : sélectionne la demande et copie-la.')}return}
  if(a==='bksug'){const x=$('#bkw');if(x){x.value=b.textContent;x.dispatchEvent(new Event('input'))}return}
  if(a==='bkpaste'){try{const t=await navigator.clipboard.readText(),x=$('#bkin');x.value=(x.value.trim()?x.value.trim()+'\n\n':'')+t;toast('Collé. Colle le lot suivant ou touche « Voir les recettes ».')}catch(e){toast('Collage automatique impossible : appuie longuement dans la case puis Coller.')}return}
  if(a==='bkgo')return bulkPreview();
  if(a==='bksave')return bulkSave();
  if(a==='phrm'){edit.photo='';return drawEdit()}
  if(a==='tag'){const t=b.dataset.v,i=edit.tags.indexOf(t);if(i<0)edit.tags.push(t);else edit.tags.splice(i,1);b.setAttribute('aria-pressed',i<0);return}
  if(a==='ftag'){ftag=b.dataset.v;return render()}
  if(a==='editai'){openEdit(rec(b.dataset.id));setTimeout(()=>$('#fq')?.focus(),50);return}
  if(a==='fixnut'){openEdit(rec(b.dataset.id));return fixWith('Calcule les valeurs nutritionnelles par portion')}
  if(a==='fixsug'){return fixWith(b.textContent)}
  if(a==='fixgo'){const q2=$('#fq').value.trim();if(!q2)return;if(/^(```|\{)/.test(q2)){applyJson(q2);return}fixWith(q2);return}
  if(a==='fjspaste'){try{const t=(await navigator.clipboard.readText()).trim();if(!t){toast('Rien à coller.');return}$('#fjs').value=t;applyJson(t)}catch(e){toast('Colle le texte à la main dans le champ.')}return}
  if(a==='fjsgo'){const t=$('#fjs').value.trim();if(t)applyJson(t);else toast('Colle d’abord le JSON.');return}
  if(a==='iadd'){edit.ingredients.push({qte:'',unite:'',nom:''});drawEdit();const l=document.querySelectorAll('.ing');l[l.length-1]?.querySelector('input')?.focus();return}
  if(a==='irm'){edit.ingredients.splice(+b.dataset.i,1);return drawEdit()}
  if(a==='esave'||a==='esave2'){if(!edit.nom.trim()){toast('Donne un nom au plat.');return}if(!db)return;
    if(a==='esave'&&edit.id){const cur=rec(edit.id);if(cur&&(cur.maj||0)!==edit.base){const x=$('#conf');if(x){x.hidden=false;x.scrollIntoView({block:'center'})}return}}
    const body=recBody(edit),id=edit.id||db.collection('recettes').doc().id;close();
    const p=recW(id,body);openFiche(id);await p;return}
  if(a==='edel'){if(!delArm){delArm=true;return drawEdit()}const id=edit.id;close();return delRecipe(id)}
  if(a==='fdel'){if(b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent='Confirmer la suppression';return}close();return delRecipe(b.dataset.id)}
  if(a==='chk'){const k=b.dataset.k,on=b.checked,it=b.closest('.it');if(it)it.classList.add(on?'going':'back');setTimeout(()=>setCheck(k,{coche:on}),on?320:0);return}
  if(a==='stk'){const k=b.dataset.k;if(k.startsWith('x:')){const cur=extras.find(z=>'x:'+z.id===k)||{};return setCheck(k,{stock:!cur.stock})}
    const nom=k.split('|')[0],ref=db&&db.doc('placard/p'+hash(nom));if(!ref)return;
    if(placard.has(nom)){placard.delete(nom);rr('shop');return w(ref.delete())}placard.add(nom);rr('shop');const e=liste().find(x=>x.k===k);return w(ref.set({k:nom,nom:e?e.nom:nom}))}
  if(a==='xdel'){db&&w(db.doc('extras/'+b.dataset.id).delete());return}
  if(a==='wa'){b.href='https://wa.me/?text='+encodeURIComponent(listText());return}
  if(a==='dlist'){const L=liste().filter(e=>!e.st.coche&&!e.st.stock);let bd=`<h1>Courses</h1><p class="m">${esc(periodLab().replace(/^./,c=>c.toUpperCase()))}</p>`;for(const [r,lab] of RAYONS){const it=L.filter(e=>e.ray===r);if(it.length)bd+=`<h2>${esc(lab)}</h2><ul>${it.map(e=>`<li>☐ ${esc(e.nom)}${qtyTxt(e)?' — <b>'+esc(qtyTxt(e))+'</b>':''}</li>`).join('')}</ul>`}const fr=freeMeals();if(fr.length)bd+=`<h2>Sans liste d’ingrédients</h2><ul>${fr.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;return saveFile('courses-'+W()+'.html',pageOf('Courses',bd),'text/html')}
  if(a==='dfiche'){const r=rec(b.dataset.id);if(!r)return;const nu=r.nutri||{};const bd=`<h1>${esc(r.nom)}</h1><p class="m">${[r.temps,r.portions?r.portions+' pers.':''].filter(Boolean).map(esc).join(' · ')}</p>${nu.kcal?`<p><span class="k">${nu.kcal} kcal</span><span class="k">${nu.prot} g protéines</span><span class="k">${nu.gluc} g glucides</span><span class="k">${nu.lip} g lipides</span> <small>par portion</small></p>`:''}<h2>Ingrédients</h2><ul>${(r.ingredients||[]).map(i=>`<li>${esc([i.qte,i.unite].filter(Boolean).join(' '))} ${esc(i.nom)}</li>`).join('')}</ul>${(r.etapes||[]).length?`<h2>Préparation</h2><ol>${r.etapes.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:''}${r.notes?`<h2>Astuce</h2><p>${esc(r.notes)}</p>`:''}`;return saveFile((norm(r.nom).replace(/[^a-z0-9]+/g,'-').slice(0,40)||'recette')+'.html',pageOf(r.nom,bd),'text/html')}
  if(a==='bak')return openBak();
  if(a==='bakdl'){if(!db)return;const docs=[];for(const c of BAKC){try{const q=await db.collection(c).get();q.docs.forEach(x=>docs.push({path:c+'/'+x.id,data:x.data()}))}catch(e){}}
    const data={app:'nos-repas',version:3,date:new Date().toISOString(),cible:CIBLE,profils:PERS,docs,recettes:recettes.map(r=>({...r})),habituels:habits.map(h=>({...h})),placard:[...placard]};return saveFile('nos-repas-sauvegarde-'+key(new Date())+'.json',JSON.stringify(data,null,1),'application/json')}
  if(a==='ereload'){const id=b.dataset.id;close();return openFiche(id)}
  if(a==='more')return open(`<h2>Options du planning</h2><div class="menu">${DL?'<button data-a="icsw">Rappels de préparation de la semaine (calendrier)</button>':''}<button data-a="vtog">${isCompact()?'Passer en vue détaillée (colonnes)':'Passer en vue compacte (grille)'}</button><button data-a="clrweek" class="dang">Vider toute la semaine</button></div>`);
  if(a==='copy'){try{await navigator.clipboard.writeText(listText());toast('Liste copiée, rangée par rayon.')}catch(e){toast('Copie impossible ici')}}
});

$('#prev').onclick=()=>{week=addD(week,-7);watchWeek()};
$('#next').onclick=()=>{week=addD(week,7);watchWeek()};
$('#today').onclick=$('#wlab').onclick=()=>{week=monday(new Date());watchWeek()};
let lastCmp=null;window.addEventListener('resize',()=>{clearTimeout(window._rz);window._rz=setTimeout(()=>{const c=isCompact();if(c!==lastCmp&&tab==='planning'&&!isOpen()){lastCmp=c;render()}},200)});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&cookR&&isOpen()&&$('.cook'))getLock()});

let timer;
function loading(){clearTimeout(timer);$('#st').textContent='Synchronisation…';timer=setTimeout(()=>$('#st').textContent='Données injoignables pour l’instant, elles peuvent être en retard.',10000)}
function ok(s){if(!s.metadata.fromCache){clearTimeout(timer);$('#st').textContent=''}}
const err=e=>{clearTimeout(timer);$('#st').textContent=e&&e.code==='revoked'?'Accès retiré.':'Synchronisation interrompue. Rouvre la page.'};
const DEP={planning:/plan|rec|note|prep|cible|all/,jour:/plan|rec|note|prep|cible|all/,recettes:/rec|all/,courses:/plan|rec|shop|all/};
let rrq=0,rrAll=false;const rr=(k='all')=>{if(/plan|rec/.test(k))ver++;if(!(DEP[tab]||/./).test(k)&&!(shopOn&&/plan|rec|shop/.test(k)))return;if(rrq)return;rrq=requestAnimationFrame(()=>{rrq=0;if(!isOpen())render();else if(shopOn&&$('.shop'))drawShop()})};
let lastWK='';
function watchWeek(){
  if(lastWK!==W()){jday=null;scrollTo=true}lastWK=W();ovPlan.clear();ovNote.clear();ovChk.clear();plan={};planNext={};coches={};extras=[];notes={};hors={};prepDoc={};ver++;render();
  if(!db)return;subs.forEach(u=>u());const K=W();loading();
  subs=[
    db.collection('planning').where('week','==',K).onSnapshot(s=>{ok(s);plan={};s.docs.forEach(x=>{const o=x.data();plan[o.day+'_'+o.meal]={...o}});applyOvPlan();rr('plan')},err),
    ...(true?[db.collection('planning').where('week','==',key(addD(week,7))).onSnapshot(s=>{planNext={};s.docs.forEach(x=>{const o=x.data();planNext[o.day+'_'+o.meal]={...o}});rr('plan')},()=>{})]:[]),
    db.collection('courses').where('week','==',K).onSnapshot(s=>{coches={};s.docs.forEach(x=>{const o=x.data();coches[o.k]={coche:!!o.coche,stock:!!o.stock}});for(const [k,o] of ovChk)if(fresh(o)&&!k.startsWith('x:'))coches[k]=o.v;rr('shop')},err),
    db.collection('horsplan').where('week','==',K).onSnapshot(s=>{hors={};s.docs.forEach(x=>{const o=x.data();if(o&&Number.isInteger(o.day))(hors[o.day]=hors[o.day]||[]).push({id:x.id,nom:String(o.nom||'Extra'),kcal:+o.kcal||0,prot:+o.prot||0,at:+o.at||0,remplace:REPAS.some(r=>r[0]===o.remplace)?o.remplace:''})});for(const k in hors)hors[k].sort((a,b)=>a.at-b.at);rr('plan')},()=>{}),
    db.collection('notes').where('week','==',K).onSnapshot(s=>{notes={};s.docs.forEach(x=>{const o=x.data();if(o&&o.texte)notes[o.day]=o.texte});for(const [d,o] of ovNote)if(fresh(o)){if(o.v)notes[d]=o.v;else delete notes[d]}rr('note')},()=>{}),
    db.collection('prep').where('week','==',K).onSnapshot(s=>{prepDoc={};s.docs.forEach(x=>{prepDoc[x.id]=x.data()});rr('prep')},()=>{}),
    db.collection('extras').where('week','==',K).onSnapshot(s=>{extras=s.docs.map(x=>({id:x.id,...x.data()}));for(const [k,o] of ovChk)if(fresh(o)&&k.startsWith('x:')){const x=extras.find(z=>z.id===k.slice(2));if(x)Object.assign(x,o.v)}rr('shop')},err)
  ];
}

render();
claude.use('sample').then(x=>{S=x;rr()}).catch(()=>{});
claude.use('assets').then(x=>{A=x}).catch(()=>{});
claude.use('downloads').then(x=>{DL=x;rr()}).catch(()=>{});
claude.use('db').then(d=>{
  db=d;
  if(!db){$('#st').textContent='Ouvre la page connecté à Claude pour synchroniser.';return}
  loading();
  db.collection('recettes').onSnapshot(s=>{ok(s);recettes=s.docs.map(x=>({id:x.id,...x.data()})).sort((a,b)=>String(a.nom).localeCompare(String(b.nom),'fr'));applyOvRec();rr('rec')},err);
  db.collection('placard').onSnapshot(x=>{placard=new Set(x.docs.map(y=>String((y.data()||{}).k||'')));rr('shop')},()=>{});
  db.doc('reglages/courses').onSnapshot(x=>{const o=x.exists&&x.data(),j=o&&Number.isInteger(+o.jour)?Math.max(0,Math.min(6,+o.jour)):0;if(j!==SHOPD){SHOPD=j;watchWeek()}},()=>{});
  /* plans de préparation : on ajoute la semaine aux anciens et on efface ceux de plus d'un mois */
  (async()=>{try{const td=key(new Date());try{if(localStorage.getItem('repas-prepclean')===td)return;localStorage.setItem('repas-prepclean',td)}catch(e){}const old=key(addD(monday(new Date()),-28)),q3=await db.collection('prep').get();for(const x of q3.docs){const wk=x.id.slice(0,10),o=x.data()||{};if(wk<old)await db.doc('prep/'+x.id).delete();else if(!o.week)await db.doc('prep/'+x.id).update({week:wk})}}catch(e){}})();
  db.doc('reglages/repas').onSnapshot(x=>{const o=x.exists&&x.data();VEILLE=new Set((o&&Array.isArray(o.veille)?o.veille:[]).map(Number).filter(n=>n>=0&&n<7));rr('plan')},()=>{});
  db.doc('reglages/equipement').onSnapshot(x=>{const o=x.exists&&x.data();EQUIP=new Set((o&&Array.isArray(o.liste)?o.liste:[]).filter(k=>EQUIPS.some(e=>e[0]===k)))},()=>{});
  db.doc('reglages/profils').onSnapshot(x=>{const o=x.exists&&x.data(),p=o&&Array.isArray(o.p)?o.p:null;if(p&&p.length===2&&p.every(q=>+q.kcal>0&&+q.prot>0)){PERS=p.map(q=>({nom:String(q.nom||'').slice(0,20)||'?',kcal:Math.round(+q.kcal),prot:Math.round(+q.prot)}));syncCible();rr('cible')}},()=>{});
  db.collection('habituels').onSnapshot(x=>{habits=x.docs.map(y=>({id:y.id,...y.data()})).sort((a,b)=>String(a.nom).localeCompare(String(b.nom),'fr'));rr('shop')},()=>{});
  watchWeek();
}).catch(()=>{$('#st').textContent='Synchronisation indisponible.'});