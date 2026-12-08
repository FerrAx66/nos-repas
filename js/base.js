/* Nos repas : outils de base (dates, formats, constantes) */
'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const JOURS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const REPAS=[['pdej','Petit-déj'],['matin','Collation matin',1],['midi','Midi'],['gouter','Collation aprèm',1],['soir','Soir']];
const PAL=[['#e8432e','#fff'],['#f6b21b','#1d1724'],['#1f9e8f','#fff'],['#e85d9a','#fff'],['#2f5bd3','#fff'],['#7a9a2e','#fff'],['#7b3fa0','#fff']];
const sw=i=>{const p=PAL[i%7];return `--c:${p[0]};--t:${p[1]}`};
const swR=r=>sw(parseInt(hash(String(r.id)),36)%7);
let scrollTo=true;
const norm=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/s$/,'');
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)?n:0};
const hash=s=>{let x=5381;for(const c of s)x=(Math.imul(x,33)^c.codePointAt(0))>>>0;return x.toString(36)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const monday=d=>{d=new Date(d.getFullYear(),d.getMonth(),d.getDate());d.setDate(d.getDate()-(d.getDay()+6)%7);return d};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fmtD=d=>d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
