/* Nos repas · état partagé, calculs (courses, restes, formats) */
'use strict';
const fmtI=n=>Math.round(+n||0).toLocaleString('fr-FR');
const fmtP=n=>(Math.round((+n||0)*10)/10).toLocaleString('fr-FR');
const FRAC={1:'¼',2:'½',3:'¾'};
const fmtF=v=>{v=Math.round((+v||0)*4)/4;const n=Math.floor(v),r=Math.round((v-n)*4);return r?(n?fmtI(n):'')+FRAC[r]:fmtI(n)};
const mLab=m=>(REPAS.find(x=>x[0]===m)||['',''])[1].toLowerCase();
const MI=Object.fromEntries(REPAS.map(([m],i)=>[m,i]));
let CIBLE={kcal:2200,prot:140};
/* deux profils : mêmes plats, parts réparties selon l'objectif kcal de chacun */
let PERS=[{nom:'Axel',kcal:2200,prot:140},{nom:'Aurore',kcal:1600,prot:120}];
const shareOf=i=>2*PERS[i].kcal/(PERS[0].kcal+PERS[1].kcal);
const persT=(t,i)=>({kcal:t.kcal*shareOf(i),prot:t.prot*shareOf(i)});
const pctOf=i=>Math.round(shareOf(i)*50);
/* affichage : la portion de la 1re personne sert de base (1), la 2e en mange kAu */
const kAu=()=>PERS[1].kcal/PERS[0].kcal;
const fmtK=v=>(Math.round(v*100)/100).toLocaleString("fr-FR");
const pOf=i=>i?kAu():1;
const axN=nu=>nu?{kcal:(+nu.kcal||0)*shareOf(0),prot:(+nu.prot||0)*shareOf(0),gluc:(+nu.gluc||0)*shareOf(0),lip:(+nu.lip||0)*shareOf(0)}:nu;
const nutTxt=nu=>fmtI(nu.kcal*shareOf(0))+' kcal · '+fmtI(nu.prot*shareOf(0))+' g prot.';
const baseTxt=()=>`valeurs pour la portion de ${PERS[0].nom} ; ${PERS[1].nom} en mange ${fmtK(kAu())}`;
/* cible en portions standard : moyenne des kcal, protéines suffisantes pour les deux */
function syncCible(){CIBLE={kcal:Math.round((PERS[0].kcal+PERS[1].kcal)/2),prot:Math.ceil(Math.max(PERS[0].prot/shareOf(0),PERS[1].prot/shareOf(1)))}}
syncCible();
const persState=(t,i)=>{const x=persT(t,i),c=PERS[i];return t.kcal===0&&t.prot===0?'na':x.prot>=c.prot*.95&&Math.abs(x.kcal-c.kcal)<=c.kcal*.1?'ok':x.prot<c.prot*.95?'lo':'hi'};
const persTxt=()=>PERS.map(p=>`${p.nom} : ${p.kcal} kcal et ${p.prot} g de protéines`).join(' ; ');
const shareTxt=()=>`Ils mangent les mêmes plats, cuisinés pour deux (2 portions standard par plat), mais se partagent chaque plat selon leurs objectifs (${PERS[1].nom} mange ${fmtK(kAu())} fois la part de ${PERS[0].nom}, soit ${pctOf(0)} % / ${pctOf(1)} % du plat). Objectifs par jour : ${persTxt()}. Les valeurs des recettes sont pour UNE portion standard : par jour, en portions standard, vise environ ${CIBLE.kcal} kcal et au moins ${CIBLE.prot} g de protéines, ce qui donne à chacun son objectif.`;let placard=new Set();
const AVIS={fav:'On adore',ok:'Bien',bof:'Bof'};
const TAGS=['Rapide','Végé','Collation','Petit-déj','Batch cooking','Riche en protéines','Air fryer','Dessert'];
/* équipement de cuisine : Claude en tient compte dans toutes les recettes qu'il écrit */
const EQUIPS=[['airfryer','Air fryer'],['four','Four'],['micro','Micro-ondes'],['blender','Blender ou mixeur'],['robot','Robot cuiseur (Cookeo, Thermomix…)']];
let EQUIP=new Set();
function equipTxt(){if(!EQUIP.size)return '';const l=EQUIPS.filter(([k])=>EQUIP.has(k)).map(x=>x[1]);
  return `\nÉquipement de cuisine du couple : ${l.join(', ')}, en plus des plaques de cuisson.`+(EQUIP.has('four')||EQUIP.has('airfryer')?'':' Ils n’ont pas de four : n’en utilise pas.')+(EQUIP.has('airfryer')&&EQUIP.has('four')?' Dès qu’un plat cuit au four ou à l’air fryer, donne les deux cuissons dans la même étape : d’abord l’appareil le plus adapté à ce plat, puis l’autre entre parenthèses, chacun avec sa température et sa durée (ex. « Air fryer 200 °C, 12 min, secouer à mi-cuisson (ou four 210 °C chaleur tournante, 20 min, retourner à mi-cuisson) » ou « Four 180 °C chaleur tournante, 35 min (ou air fryer 170 °C, 25 min, couvert de papier cuisson) »). En général, l’air fryer convient mieux aux petites quantités, au rapide et au croustillant ; le four aux grands plats, gratins, lasagnes, batch cooking, gâteaux et cuissons longues.':EQUIP.has('airfryer')?' Ils n’ont pas de four : utilise l’air fryer à la place, avec température, durée et moment pour secouer ou retourner.':'')+(EQUIP.has('airfryer')?' Ajoute l’étiquette "Air fryer" quand il est la meilleure cuisson. Les panés et « fritures » sans bain d’huile à l’air fryer (escalopes ou poulet panés, nuggets, poisson pané, frites, potatoes, falafels, beignets de légumes, onion rings, tempura légère…) sont bienvenus : plus légers que la friture, ils ont toute leur place, avec une panure qui croustille (chapelure, panko, flocons d’avoine ou corn flakes, un spray d’huile). Ne force ni le four ni l’air fryer quand la poêle ou la casserole est plus simple (soupes, sauces, pâtes, plats mijotés).':EQUIP.has('four')?' Pour une cuisson au four, donne la température, le mode (chaleur tournante…) et la durée.':'')}
/* créneaux réservés : petit-déj et collations n'acceptent que les recettes étiquetées ; midi et soir les refusent */
const SLOTTAG={pdej:'Petit-déj',matin:'Collation',gouter:'Collation'};
const slotOk=(r,m)=>{const t=(r&&r.tags)||[],need=SLOTTAG[m];return need?t.includes(need):!t.includes('Petit-déj')&&!t.includes('Collation')};
function slotNut(s){const r=s&&s.recetteId&&rec(s.recetteId);if(r&&r.nutri)return r.nutri;if(s&&!s.recetteId&&(s.kcal||s.prot))return {kcal:+s.kcal||0,prot:+s.prot||0,gluc:0,lip:0};return null}
/* imprévu : un extra « à la place de » un repas prévu remplace ce repas (kcal, courses) */
const repOf=(d,m)=>(hors[d]||[]).find(x=>x.remplace===m);
function jour(d){const t={kcal:0,prot:0};for(const [m] of REPAS){if(repOf(d,m))continue;const nu=slotNut(plan[d+'_'+m]);if(nu){t.kcal+=+nu.kcal||0;t.prot+=+nu.prot||0}}for(const x of hors[d]||[]){t.kcal+=+x.kcal||0;t.prot+=+x.prot||0}return t}
const firstIco=r=>thumb(r,'mi');
const SCHEMA=`{"nom":"nom court et appétissant","portions":"2","temps":"35 min","tags":["Rapide"],"ingredients":[{"qte":"200","unite":"g","nom":"farine","illu":"farine"}],"etapes":["étape courte et claire, avec la durée si besoin (ex. cuire 20 min)"],"notes":"une astuce en une phrase","nutri":{"kcal":520,"prot":38,"gluc":55,"lip":14}}`;
const RULES=`Règles : ingrédients courants de supermarché français ; unités métriques courtes (g, kg, ml, cl, l, c. à s., c. à c., pincée) ou unite vide pour un élément compté (ex. qte "2", unite "", nom "oignon") ; nom de l'ingrédient au singulier, sans la quantité ; qte en chiffres ou vide ; "illu" = la clé d'illustration la plus proche parmi [${ILLU.join(', ')}] ou "" si aucune ne correspond ; "tags" = 0 à 3 étiquettes parmi [${TAGS.join(', ')}] ; 3 à 8 étapes ; "nutri" = valeurs PAR PORTION (kcal, protéines, glucides, lipides en grammes), estimées à partir des quantités avec des valeurs de référence type table Ciqual, nombres entiers. Mets toujours l'étiquette "Petit-déj" à un petit-déjeuner et "Collation" à une collation (en-cas de 150 à 400 kcal), et jamais ces deux étiquettes à un plat principal de midi ou du soir.`;
function cleanRecipe(o,base){
  if(!o||typeof o!=='object'||!o.nom)throw {code:'bad'};
  const str=x=>String(x??'').trim().slice(0,200),nb=x=>Math.max(0,Math.round(+x||0)),hx=x=>/^#[0-9a-f]{6}$/i.test(x||'')?x:'';
  const nu=o.nutri&&typeof o.nutri==='object'?{kcal:nb(o.nutri.kcal),prot:nb(o.nutri.prot),gluc:nb(o.nutri.gluc),lip:nb(o.nutri.lip)}:null;
  return {id:base?base.id:null,photo:base?base.photo:'',source:base?base.source||'':'',avis:base?base.avis||'':'',base:base?base.base:0,visuel:null,nom:str(o.nom),portions:str(o.portions)||'2',temps:str(o.temps),notes:str(o.notes),nutri:nu,
    tags:(Array.isArray(o.tags)?o.tags:[]).filter(t=>TAGS.includes(t)).slice(0,4),
    etapes:(Array.isArray(o.etapes)?o.etapes:[]).slice(0,15).map(x=>String(x??'').trim().slice(0,500)),
    ingredients:(Array.isArray(o.ingredients)?o.ingredients:[]).slice(0,30).map(i=>({qte:str(i&&i.qte),unite:str(i&&i.unite),nom:str(i&&i.nom),illu:ILLU.includes(i&&i.illu)?i.illu:''})).filter(i=>i.nom)};
}
const errMsg=e=>e&&e.code==='cancel'?'Demande à Claude annulée.':e&&e.code==='rate_limited'?'Claude est très sollicité, réessaie dans un moment.':e&&e.code==='not_granted'?'Claude n’est pas disponible sur cette page.':'Ça n’a pas marché, reformule ou réessaie.';
const httpsUrl=u=>/^https:\/\/[^\s"'<>]+$/.test(String(u||''))?String(u).slice(0,500):'';
const recBody=e=>({avis:e.avis||'',source:httpsUrl(e.source),nom:e.nom.trim(),portions:String(e.portions).trim(),temps:String(e.temps||'').trim(),photo:e.photo||'',notes:e.notes||'',nutri:e.nutri||null,visuel:e.visuel||null,tags:Array.isArray(e.tags)?e.tags:[],
  etapes:(Array.isArray(e.etapes)?e.etapes:String(e.etapes||'').split('\n')).map(x=>String(x).replace(/^\s*\d+[.)]\s*/,'').trim()).filter(Boolean),
  ingredients:e.ingredients.filter(i=>String(i.nom).trim()).map(i=>({qte:String(i.qte).trim(),unite:String(i.unite).trim(),nom:String(i.nom).trim(),illu:i.illu||''})),maj:Date.now()});
let hors={};
let A=null,S=null,db=null,recettes=[],plan={},coches={},extras=[],notes={},tab='planning',week=monday(new Date()),subs=[],q='',edit=null,delArm=false,ftag='',fsort='nom',fscale=null,shopOn=false,popK='',popT=0;
let RAPH='19:00',SNACKS=true,SHOPD=0,planNext={},ver=0;
/* jours dont le midi est le reste du dîner de la veille (0 = lundi, reste du dimanche soir) */
let VEILLE=new Set();
const restLab=(k,d)=>{const nx=k[0]==='n',[dd,mm]=(nx?k.slice(1):k).split('_');return nx?JOURS[dd].toLowerCase()+' prochain '+mLab(mm):(+dd===d?'':JOURS[dd].toLowerCase()+' ')+mLab(mm)};
try{const t=localStorage.getItem('repas-tab');if(t)tab=t;fsort=localStorage.getItem('repas-sort')||'nom';RAPH=localStorage.getItem('repas-rappel')||'19:00';SNACKS=localStorage.getItem('repas-snacks')!=='0'}catch(e){}
/* créneaux affichés : les collations peuvent être masquées (elles restent visibles si un repas y est prévu) */
const slotsShown=()=>REPAS.filter(([m,,sn])=>!sn||SNACKS||Object.values(plan).some(x=>x&&x.meal===m));
const persOf=x=>Math.max(1,Math.min(20,Math.round(+(x&&x.pers)||2)));


let DL=null;
const BAKC=['recettes','planning','courses','extras','habituels','placard','prep','reglages','notes','horsplan'];
function listText(){const L=liste().filter(e=>!e.st.coche&&!e.st.stock),out=['Courses '+periodLab()];
  for(const [r,lab] of RAYONS){const it=L.filter(e=>e.ray===r);if(it.length){out.push('','— '+lab+' —');it.forEach(e=>out.push('☐ '+e.nom+(qtyTxt(e)?' : '+qtyTxt(e):'')))}}
  const fr=freeMeals();if(fr.length)out.push('','(Sans liste d’ingrédients : '+fr.join(', ')+')');return out.join('\n')}
function freeMeals(){return periodSlots().filter(x=>!x.s.recetteId&&x.s.texte&&!(x.k[0]!=='n'&&repOf(x.s.day,x.s.meal))).map(x=>x.s.texte+' ('+JOURS[x.s.day].toLowerCase()+' '+mLab(x.s.meal)+')')}
const printCss='body{font:15px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1d1724;max-width:720px;margin:32px auto;padding:0 20px}h1{font-size:26px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 6px;border-bottom:2px solid #e8432e;padding-bottom:4px}p.m{color:#6e6577;margin:0 0 12px}ul{padding-left:20px}li{margin:3px 0}ol li{margin:6px 0}.k{display:inline-block;margin-right:10px;font-weight:700}@media print{body{margin:0}}';
const pageOf=(t,b)=>`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(t)}</title><style>${printCss}</style></head><body>${b}</body></html>`;
async function saveFile(name,data,type){if(!DL){toast('Téléchargement indisponible ici.');return}try{await DL.save({filename:name,data:new Blob([data],{type})});toast('Fichier prêt.')}catch(e){toast('Téléchargement annulé.')}}
function openBak(){open(`<h2>Sauvegarde</h2><p class="hint" style="margin-top:0">Téléchargez toutes vos données (recettes, planning, courses, réglages) dans un fichier, ou restaurez un fichier enregistré avant.</p>
  <button class="btn" style="width:100%" data-a="bakdl">Télécharger la sauvegarde</button>
  <label class="btn g up" style="width:100%;justify-content:center;margin-top:8px">Restaurer depuis un fichier<input type="file" accept="application/json,.json" id="bakf" hidden></label>
  <p class="hint">La restauration ajoute les recettes absentes et met à jour celles qui existent déjà. Pour le planning, les courses, les notes, les extras et les réglages, seuls les éléments manquants sont remis : rien de récent n’est écrasé, rien n’est supprimé.</p>`);}
{const t=document.getElementById('toast');let x0=null,dx=0;
 t.addEventListener('pointerdown',e=>{if(e.target.closest('.tact'))return;x0=e.clientX;dx=0;t.style.transition='none';t.setPointerCapture?.(e.pointerId)});
 t.addEventListener('pointermove',e=>{if(x0===null)return;dx=e.clientX-x0;t.style.transform=`translateX(${dx}px)`;t.style.opacity=String(Math.max(0,1-Math.abs(dx)/220))});
 const end=()=>{if(x0===null)return;x0=null;t.style.transition='';if(Math.abs(dx)>70){t.style.transform=`translateX(${dx>0?110:-110}%)`;t.style.opacity='0';clearTimeout(toast.h);setTimeout(()=>{t.classList.remove('show');t.style.transform='';t.style.opacity=''},200)}else{t.style.transform='';t.style.opacity=''}};
 t.addEventListener('pointerup',end);t.addEventListener('pointercancel',end);}
function toast(m,act,fn){const t=$('#toast');t.textContent='';const sp=document.createElement('span');sp.className='tmsg';sp.textContent=m;t.append(sp);if(act){const b=document.createElement('button');b.textContent=act;b.className='tact';b.onclick=()=>{t.classList.remove('show');fn()};t.append(b)}t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),act?7000:3200)}
async function w(p){try{await p;return true}catch(e){const c=e&&e.code;toast(c==='invalid_argument'?"Modification refusée : ce compte n’a pas le droit d’écrire.":c==='quota_exceeded'?'Stockage plein.':"Échec de l'enregistrement, réessaie.");return false}}
const W=()=>key(week);
const rec=id=>recettes.find(r=>r.id===id);
const isOpen=()=>$('#sh').classList.contains('open');

/* ---------- courses ---------- */
const UNITS=[[/^(g|gr|gramme)$/,'g',1],[/^kg$/,'g',1000],[/^mg$/,'g',.001],[/^ml$/,'ml',1],[/^cl$/,'ml',10],[/^dl$/,'ml',100],[/^(l|litre)$/,'ml',1000],[/^(c\.? ?a\.? ?s\.?|cas|cs|cuillere a soupe)$/,'c. à s.',1],[/^(c\.? ?a\.? ?c\.?|cac|cc|cuillere a cafe)$/,'c. à c.',1],[/^(piece|pc|unite)?$/,'',1]];
function unitOf(u){const n=norm(u).replace(/\s+/g,' ');for(const [re,b,f] of UNITS)if(re.test(n))return [b,f];return [n,1]}
function fmtQ(q,u,lab){
  if(!q)return u||'';
  if(u==='g'){if(q>=1000)return fmtP(Math.round(q/100)/10)+' kg';return fmtI(q>=100?Math.ceil(q/10)*10:Math.ceil(q))+' g'}
  if(u==='ml'){if(q>=1000)return fmtP(Math.round(q/100)/10)+' l';if(q>=10)return fmtI(Math.ceil(q/10))+' cl';return fmtI(Math.ceil(q))+' ml'}
  if(u==='')return fmtI(Math.ceil(q-0.05));
  if(u==='c. à s.'||u==='c. à c.')return fmtF(Math.ceil(q*2)/2)+' '+u;
  const n=Math.ceil(q-0.05);return fmtI(n)+' '+(lab||u)+(n>1&&!/s$/.test(lab||u)?'s':'');
}
const RAYONS=[
 ['fl','Fruits & légumes','#4f9a3c'],['bo','Boulangerie','#c98a42'],['vi','Boucherie & charcuterie','#b8342e'],['po','Poissonnerie','#2f5bd3'],
 ['cr','Crèmerie, œufs & fromages','#e0b030'],['es','Épicerie salée','#c4692b'],['su','Épicerie sucrée & petit-déj','#e85d9a'],['sg','Surgelés','#5fa8d3'],
 ['bs','Boissons','#7b3fa0'],['ma','Maison & hygiène','#6e6577'],['au','Autres','#9a8f9f']];
const RKW=[['sg','surgele'],['es','jus de citron|creme de coco|lait de coco|concasse|coulis|pulpe|en boite|conserve|sauce soja|moutarde|olive|cornichon|bouillon|cube|thon en|mais|pois chiche|lasagne|tagliatelle|penne|fusilli|coquillette|vermicelle|gnocchi|haricot rouge|tomate seche|pesto|ketchup|mayonnaise|vinaigre|huile|pate|spaghetti|riz|semoule|quinoa|boulgour|lentille|sel|poivre|epice|curry|cumin|paprika|herbes de provence|chapelure|nouille|tortilla|wrap'],
 ['su','farine|sucre|miel|chocolat|cacao|flocon|avoine|granola|muesli|cereale|whey|proteine en poudre|amande|noix|noisette|cajou|raisin sec|datte|confiture|levure|vanille|maizena|beurre de cacahuete|sirop|compote'],
 ['cr','pate feuilletee|pate brisee|pate sablee|pate a pizza|pate fraiche|pates fraiche|ravioli|lait|creme|yaourt|skyr|fromage|beurre|oeuf|œuf|tofu|parmesan|mozzarella|feta|ricotta|mascarpone|emmental|gruyere|comte|chevre|kefir'],
 ['vi','jambon|lardon|bacon|saucisse|chorizo|poulet|dinde|boeuf|bœuf|steak|porc|veau|agneau|viande|canard|merguez|escalope'],['po','saumon|thon|cabillaud|colin|crevette|poisson|truite|sardine|moule|merlu|dorade|maquereau'],
 ['bo','pain|baguette|brioche|bagel|burger bun|pain de mie'],['bs','vin|biere|jus|eau|cafe|the |soda|cidre|eau gazeuse'],
 ['ma','lessive|papier|savon|eponge|dentifrice|shampo|gel douche|sac poubelle|liquide vaisselle|essuie|mouchoir|deodorant|rasoir|coton'],
 ['fl','tomate|oignon|ail|echalote|carotte|pomme de terre|patate|citron|lime|basilic|persil|coriandre|menthe|ciboulette|thym|romarin|aneth|champignon|poivron|piment|courgette|aubergine|brocoli|chou|salade|epinard|roquette|mache|avocat|concombre|poireau|celeri|radis|betterave|potiron|butternut|courge|haricot vert|petits pois|gingembre|pomme|poire|banane|orange|kiwi|fraise|framboise|myrtille|fruits rouges|mangue|ananas|raisin|peche|abricot|clementine|fenouil|asperge|navet|panais|legume|fruit|herbe|laitue|endive|patate douce|echalote|blette']];
const RKX=RKW.flatMap(([r,kw])=>kw.split('|').map(k=>[r,' '+norm(k.trim())+(k.endsWith(' ')?' ':'')]));
const RCACHE=new Map();
function rayonOf(nom){const c=RCACHE.get(nom);if(c)return c;const r=rayonOf0(nom);if(RCACHE.size>2000)RCACHE.clear();RCACHE.set(nom,r);return r}
function rayonOf0(nom){const n=' '+norm(nom).replace(/[’']/g,' ')+' ';let best='au',bl=0;for(const [r,k] of RKX)if(k.length>bl&&n.includes(k)){best=r;bl=k.length}return best}
/* créneaux d'une période, dans l'ordre : la semaine affichée, ou (jour des courses ≠ lundi) du jour des courses au veille du même jour la semaine suivante */
function weekSlots(){return Object.entries(plan).filter(([,x])=>x).map(([k,x])=>({k,s:x,o:x.day*10+MI[x.meal]})).sort((a,b)=>a.o-b.o)}
function periodSlots(){if(!SHOPD)return weekSlots();const a=Object.entries(plan).filter(([,x])=>x&&x.day>=SHOPD).map(([k,x])=>({k,s:x,o:(x.day-SHOPD)*10+MI[x.meal]})),b=Object.entries(planNext).filter(([,x])=>x&&x.day<SHOPD).map(([k,x])=>({k:'n'+k,s:x,o:(7-SHOPD+x.day)*10+MI[x.meal]}));return [...a,...b].sort((x,y)=>x.o-y.o)}
const periodLab=()=>{if(!SHOPD)return 'semaine du '+fmtD(week);const a=addD(week,SHOPD),b=addD(a,6);return 'du '+JOURS[a.getDay()?a.getDay()-1:6].slice(0,3).toLowerCase()+'. '+fmtD(a)+' au '+JOURS[b.getDay()?b.getDay()-1:6].slice(0,3).toLowerCase()+'. '+fmtD(b)};
/* restes : un repas « reste » est cuisiné en plus lors du dernier repas normal du même plat, plus tôt dans la période ; chaque repas compte son nombre de personnes */
const cpMemo={};
function cookPlan(which){const w2=which||'w';if(cpMemo[w2]&&cpMemo[w2].v===ver)return cpMemo[w2].m;
  const out=new Map(),src={};
  for(const {k,s:x} of (w2==='p'?periodSlots():weekSlots())){if(!x.recetteId||!rec(x.recetteId)||(k[0]!=='n'&&repOf(x.day,x.meal)))continue;if(!x.reste){const c={p:persOf(x),restes:[]};out.set(k,c);src[x.recetteId]=c}else{const c=src[x.recetteId];if(c){c.p+=persOf(x);c.restes.push(k)}out.set(k,{p:0,reste:true,from:!!c})}}
  if(w2==='w'||!SHOPD){const x=planNext['0_midi'],c=x&&x.reste&&x.recetteId&&src[x.recetteId];if(c&&c===out.get('6_soir')){c.p+=persOf(x);c.restes.push('n0_midi')}}
  cpMemo[w2]={v:ver,m:out};return out}
function liste(){
  const m=new Map(),cp=cookPlan('p');
  for(const {k:k0,s} of periodSlots()){
    const c=cp.get(k0);if(!c||!c.p)continue;const r=rec(s.recetteId);if(!r)continue;
    const f=c.p/(num(r.portions)||2);
    for(const i of r.ingredients||[]){
      const nom=String(i.nom||'').trim();if(!nom)continue;
      const [u,uf]=unitOf(i.unite),k=norm(nom)+'|'+u;
      let e=m.get(k);if(!e){e={k,nom,u,ul:String(i.unite||'').trim().replace(/s$/,''),q:0,plats:new Set(),ray:rayonOf(nom),x:false};m.set(k,e)}
      e.q+=num(i.qte)*uf*f;e.plats.add(r.nom||'Sans nom');
    }
  }
  for(const x of extras)m.set('x:'+x.id,{k:'x:'+x.id,id:x.id,nom:x.nom,qs:x.qte||'',plats:new Set(),ray:x.rayon||rayonOf(x.nom),x:true,st:{coche:!!x.coche,stock:!!x.stock}});
  return [...m.values()].map(e=>e.x?e:{...e,st:{coche:!!(coches[e.k]||{}).coche,stock:placard.has(norm(e.nom))}});
}
const qtyTxt=e=>e.x?e.qs:fmtQ(e.q,e.u,e.ul);
const rayColor=n=>(RAYONS.find(r=>r[0]===rayonOf(n))||RAYONS[RAYONS.length-1])[2];

