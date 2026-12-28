/* ================= KARJÄÄRIOTSIJA 1.0 – telefonivaade =================
   Kitsal ekraanil (NAR, kuni 900 px) on lehel kolm vaadet: otsing, tulemus ja kaart. Neid vahetab alumine riba.
   Vaate määravad <body> klassid: vt = tulemus, vk = kaart üle kogu ekraani, mp = projektirežiim (setMode).
   Kujundus on css/lisad.css lõpus. Laiemal ekraanil see fail midagi ei muuda.
   Laetakse pärast lisad.js ja enne salvestus.js. */
let VW="otsing",VWK="",VWM=null,LKV="";const VWY={otsing:0,tulemus:0};
/* mille kohta kaart praegu käib: uue otsingu või muudetud projektiga avanedes suumib kaart ise õigesse kohta */
const vwKey=()=>MODE==="proj"?"p"+JSON.stringify([PJ.segs.map(s=>[s.a,s.b]),PRES&&PRES.rows.map(r=>r.pick&&r.pick.q.id)]):[target&&target.lat,target&&target.lon,$("grp").value,$("fr").value].join("|");
function vwShow(v){
 if(v!=="tulemus"&&v!=="kaart")v="otsing";
 /* kaart on lehe peal: selle all jääb leht samale kohale */
 if(VW!=="kaart")VWY[VW]=scrollY;
 VW=v;const B=document.body;B.classList.toggle("vk",v==="kaart");if(v!=="kaart")B.classList.toggle("vt",v==="tulemus");
 document.querySelectorAll(".ttabs [data-go]").forEach(b=>b.dataset.go===v?b.setAttribute("aria-current","true"):b.removeAttribute("aria-current"));
 if(NAR.matches&&v==="kaart"&&VWM!==vwKey())$("fitRes").click();
 tUpd();if(NAR.matches&&v!=="kaart")scrollTo(0,VWY[v])}
/* Telefoni tagasi-nupp viib eelmisse vaatesse. Sama vaade ajaloos ei kordu, nii et lehelt lahkumiseks piisab paarist vajutusest. */
const vwSt=()=>{let s=null;try{s=history.state}catch(e){}return s&&Array.isArray(s.vw)&&s.vw.length?s.vw:["otsing"]};
function vwGo(v){if(!NAR.matches||v===VW)return;
 try{const s=vwSt(),i=s.indexOf(v);if(i<0)history.pushState({vw:[...s,v]},"");else if(i<s.length-1)history.go(i+1-s.length)}catch(e){}
 vwShow(v)}
/* lingi või salvestuse avamine viib otse tulemuseni; lingi puhul on tulemus esimene vaade */
function tGo(link){if(!NAR.matches)return false;VWY.tulemus=0;
 if(link){try{history.replaceState({vw:["tulemus"]},"")}catch(e){}vwShow("tulemus");scrollTo(0,0)}
 else if(VW==="tulemus")scrollTo(0,0);else vwGo("tulemus");return true}
/* tabeli rida valib karjääri, mille andmed on lehe ülaosas */
function tRow(){if(NAR.matches)scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}
function tActs(){return`<button type="button" class="btn ghost tonly" data-go="kaart" data-fit="1">Näita kaardil</button><button type="button" class="btn ghost tonly" data-sv="share">Jaga linki</button>`}

/* müüja, loa ja allika andmed avanevad tulemuse vaates ühest reast */
let TDET=false;
function tMore(r){const m=r.price!=null&&r.best.o&&!r.best.own?`Müüja ${esc(r.best.o)}, luba ja allikas`:"Luba, asukoht ja allikas";
 return`<button type="button" class="tmore tonly" data-tm="1" aria-expanded="${TDET}">${m}</button>`}

/* ---------- riba ja otsingu kokkuvõte ---------- */
/* projektis: millise punkti järgmine puudutus kaardil määrab (sama valik mis pjMapClick) */
function tNext(){let e=LASTC&&document.body.contains(LASTC)?LASTC:null;
 if(!e){const S=document.querySelectorAll("#psegs .pseg"),s=S[S.length-1];if(!s)return"";const a=s.querySelector('[data-k="a"]');e=a.value?s.querySelector('[data-k="b"]'):a}
 const s=findSeg(e.closest(".pseg").dataset.s);return s?`${s.nimi}, ${e.dataset.k==="a"?"algus":"lõpp"}`:""}
const tMat=()=>{const v=$("grp").value;return(v[0]==="g"?String(G[+v.slice(1)]).split(" / ")[0]:v.slice(2))+($("fr").value?" "+$("fr").value:"")};
function tStripH(){const K=VW==="kaart";
 const H=(a,b,c,g)=>`<span class="ts1">${a}</span><span class="ts2">${b}</span>${c?`<span class="ts3">${c}</span>`:""}${g?'<span class="gm" translate="no">Google Maps</span>':""}`;
 if(MODE==="proj"){const R=PRES?PRES.rows.filter(r=>r.pick):[],n=K?tNext():"",hint=n?`Puuduta kaarti: ${esc(n)}`:"";
  if(!R.length)return H(esc(PJ.nimi||"Projekt"),hint||"Sisesta lõigu algus või vali see kaardil");
  return H(esc(PJ.nimi||"Projekt"),hint||`${big(R.reduce((S,r)=>S+r.t,0))} t materjali koos veoga`,`${big(R.reduce((S,r)=>S+r.pick.total*r.t,0))} €`)}
 if(!target)return H("Objekti asukoht on valimata",K?"Puuduta kaarti, et see määrata":"Sisesta koordinaadid või vali asukoht kaardil");
 const r=res[sel];if(!r)return H("Hinnaga karjääri ei leitud",noPrice.length?`Lähim ilma hinnata: ${esc(noPrice[0].q.nimi)}, ${fmtKm(noPrice[0].km)} km`:COS.size?"Muuda toodet või ettevõtete valikut":"Muuda toodet või fraktsiooni");
 const km=(r.g||r.rt.net?"":"~")+fmtKm(r.road)+" km",c=window.lkOn&&lkOn()?lkCur():null,et=c?lkEtaV(c.p,r.rt):null,ko=sel?`${sel+1}. koht`:sortBy==="cost"?"Odavaim":"Lähim";
 return H(esc(r.q.nimi),et?`${km}, ${Math.round(et.min)} min, kohal kell ${et.at}`:K?`${km}. Puuduta kaarti, et muuta asukohta`:`${ko}, ${km} mööda teid`,r.total==null?"hind päringul":`${eur(r.total)} €/t`,et)}
function tCtxH(){
 if(!target)return`<div class="tc1">Sisesta objekti koordinaadid või vali asukoht kaardil.</div><button type="button" class="btn" data-go="kaart">Vali kaardil</button>`;
 const q=num("qty",0),sg=(k,t)=>`<button type="button" data-ts="${k}" aria-pressed="${sortBy===k}">${t}</button>`;
 return`<div class="tc1"><b>${esc(tMat())}</b>${q?`, ${big(q)}\u00a0t`:""}<br><span class="tag2">${target.lat.toFixed(5)}, ${target.lon.toFixed(5)}</span></div><span class="seg" role="group" aria-label="Järjestus">${sg("cost","Odavaim")}${sg("dist","Lähim")}</span>`}
function tUpd(){const s=$("tStrip");if(!s||!NAR.matches)return;
 $("tOts").textContent=MODE==="proj"?"Projekt":"Otsing";s.innerHTML=tStripH();$("tCtx").innerHTML=MODE==="proj"?"":tCtxH();
 /* uue otsingu tulemust näidatakse algusest; kaardil endal tehtud muudatuse järel jääb kaart paigale */
 const k=MODE==="proj"?"p":vwKey()+"|"+sel;if(k!==VWK){VWK=k;if(VW!=="tulemus")VWY.tulemus=0}
 if(VW==="kaart")VWM=vwKey();if(window.lkSee&&VW!==LKV){LKV=VW;lkSee()}}
function tFit(){const r=res[sel];if(r&&target){map.fitBounds(L.latLngBounds([[target.lat,target.lon],[r.q.lat,r.q.lon],...r.rt.path.flatMap(s=>s.p)]).pad(.2),{maxZoom:13,animate:false});VWM=vwKey()}}
/* lõigu punktide valimiseks: olemasolevate punktide juurde, tühja projekti puhul jääb kaart nagu oli */
function tFitSeg(){const P=pjGeom().flatMap(g=>g.b?[g.a,g.b]:[g.a]);if(P.length)map.fitBounds(L.latLngBounds(P).pad(.4),{maxZoom:13,animate:false});VWM=vwKey()}

/* ---------- käivitus ---------- */
(function tInit(){
 if(!FIRSTVISIT)document.body.classList.add("tuttav");
 if(NAR.matches)try{history.scrollRestoration="manual"}catch(e){}
 document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-go],[data-ts],[data-tm]");if(!b)return;e.preventDefault();
  if(b.dataset.tm){TDET=!TDET;b.setAttribute("aria-expanded",TDET);return}
  if(b.dataset.ts){$(b.dataset.ts==="dist"?"sDist":"sCost").click();return}
  /* lõigu nupp: täida kõigepealt tühi algus, siis lõpp; viimati valitud väli jääb kehtima */
  if(b.dataset.pt){const S=b.closest(".pseg"),a=S.querySelector('[data-k="a"]'),z=S.querySelector('[data-k="b"]');if(!LASTC||!S.contains(LASTC)||LASTC.value)LASTC=!a.value?a:!z.value?z:S.contains(LASTC)?LASTC:a;tFitSeg()}
  if(b.dataset.fit)tFit();if(b.id==="tStrip")VWY.tulemus=0;
  if(b.dataset.go===VW)scrollTo({top:0,behavior:"smooth"});else vwGo(b.dataset.go)});
 /* „Leia karjäär“ ja Enter viivad tulemuse vaatesse; vigase koordinaadi korral jääb vorm ette */
 $("frm").querySelector("[type=submit]").addEventListener("click",()=>{if(!NAR.matches)return;if(target){VWY.tulemus=0;vwGo("tulemus")}else $("coord").focus()});
 addEventListener("popstate",()=>{const s=vwSt();vwShow(s[s.length-1])});
 NAR.addEventListener("change",tUpd);
 /* sõrmega on väikest punkti raske tabada: tulemustel on puuteala suurem, teistel karjääridel alles lähemal suumil,
    muidu ei saaks kaugelt vaates enam objekti asukohta määrata */
 if(matchMedia("(pointer:coarse)").matches){MK.forEach(m=>m._clickTolerance=()=>map.getZoom()<9?2:9);window.tTol=m=>m._clickTolerance=()=>10;draw()}
 const s=vwSt();vwShow(s[s.length-1])})();
