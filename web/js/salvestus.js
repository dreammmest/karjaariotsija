/* ================= KARJÄÄRIOTSIJA 1.0 – salvestatud objektid ja jagamislink =================
   Laaditakse viimasena. Salvestused on ainult selles brauseris (võti "k1salv").
   Jagamislink kannab otsingu või projekti sisendit aadressi #-osas, mida brauser serverile ei saada.
   Hinnad ja teekonnad arvutatakse avamise hetkel, seega annab vana link värske tulemuse. */
const SVURL="https://dreammmest.github.io/karjaariotsija/";
/* arvutisse salvestatud failist ja Claude'i lehelt tehtud link viib avalikule veebilehele */
const svBase=()=>window.LOCAL&&/^https?:$/.test(location.protocol)?location.origin+location.pathname:SVURL;
const svSlug=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const GSL=G.map(g=>svSlug(g.split(" / ")[0])),svPl=(n,a,b)=>n+" "+(n===1?a:b);
const svNum=(v,d)=>{const x=parseFloat(String(v??"").replace(",","."));return isFinite(x)&&x>=0&&x<1e9?String(x):d};
const svIn=(v,L,d)=>L.includes(String(v))?String(v):d;
const LAV=["25","30","35","40","50"],PEV=["pestud","pesemata"];
const svFr=v=>/^[\d.,/]{1,15}$/.test(String(v||""))?String(v):"";
const z2=v=>String(v).padStart(2,"0"),svDay=t=>{const d=new Date(t||"");return isNaN(d)?"":`${z2(d.getDate())}.${z2(d.getMonth()+1)}.${d.getFullYear()}`};
const svDate=d=>/^\d{4}-\d\d-\d\d$/.test(d||"")?d:TODAY;

/* ---------- kodeerimine ---------- */
const b64u={enc:u=>{let s="";for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")},
 dec:t=>{const s=atob(t.replace(/-/g,"+").replace(/_/g,"/"));const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}};
const jEnc=o=>b64u.enc(new TextEncoder().encode(JSON.stringify(o))),jDec=t=>JSON.parse(new TextDecoder().decode(b64u.dec(t)));
async function zEnc(o){try{return"z"+b64u.enc(new Uint8Array(await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()))}catch(e){return"j"+jEnc(o)}}
async function zDec(t){if(t[0]!=="z")return jDec(t.slice(1));
 /* lahtipakkimisel on piir, et vigane või pahatahtlik link lehte ei umbistaks */
 const rd=new Blob([b64u.dec(t.slice(1))]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),A=[];let n=0;
 for(;;){const{done,value}=await rd.read();if(done)break;n+=value.length;if(n>2e6){rd.cancel();throw new Error("link on liiga suur")}A.push(value)}
 return JSON.parse(await new Blob(A).text())}

/* ühe punkti otsing <-> loetavad parameetrid: vaikeväärtusi linki ei panda */
function oneEnc(o){const c=parseCoord(normalize(o.c||""));if(c.err||!o.g)return null;
 const P=[],add=(k,v)=>P.push(k+"="+encodeURIComponent(v).replace(/%2F/g,"/").replace(/%2C/g,",")),gi=o.g[0]==="g"?+o.g.slice(1):-1;
 add("koht",c.lat.toFixed(5)+","+c.lon.toFixed(5));add("toode",gi>=0?GSL[gi]:"maavara-"+svSlug(o.g.slice(2)));if(o.f)add("fr",o.f);
 const q=svNum(o.q,"");if(q)add("kogus",q);if(CRUSH.includes(gi)&&+o.la)add("la",o.la);if(SANDG.includes(gi)&&o.pe)add("pesu",o.pe);
 const r=svNum(o.r,"0.2"),l=svNum(o.l,"25");if(r!=="0.2")add("vedu",r);if(l!=="25")add("koorem",l);
 if(o.s==="dist")add("jarjestus","lahim");if(o.v===false)add("luba","koik");if(o.n)add("hinnata","1");if(o.lv===false)add("lati","0");
 if(o.co&&o.co.length)add("ettevote",[...o.co].sort().join(","));
 return P.join("&")}
function oneDec(str){const p=new URLSearchParams(str),k=(p.get("koht")||"").split(",").map(Number);if(k.length!==2||!k.every(isFinite))return null;
 const c=k[0].toFixed(5)+", "+k[1].toFixed(5);if(parseCoord(c).err)return null;
 const t=p.get("toode")||"",gi=GSL.indexOf(t),m=EXTRA.find(x=>"maavara-"+svSlug(x)===t);if(gi<0&&!m)return null;
 return{g:gi>=0?"g"+gi:"m:"+m,f:svFr(p.get("fr")),c,q:svNum(p.get("kogus"),""),la:svIn(p.get("la"),LAV,"0"),pe:svIn(p.get("pesu"),PEV,""),r:svNum(p.get("vedu"),"0.20"),l:svNum(p.get("koorem"),"25"),
  s:p.get("jarjestus")==="lahim"?"dist":"cost",v:p.get("luba")!=="koik",n:p.get("hinnata")==="1",lv:p.get("lati")!=="0",co:coKnown((p.get("ettevote")||"").split(","))}}
/* mitu lingis nimetatud ettevõtet siin andmebaasis enam ei ole */
const coLost=a=>{const x=a.filter(Boolean),n=x.length-coKnown(x).length;return!n?"":n===x.length?` Lingis valitud ettevõt${n===1?"et":"teid"} andmebaasis enam ei ole, näidatud on kõik ettevõtted.`:` ${n} lingis valitud ettevõtet andmebaasis enam ei ole.`};

/* projekt <-> lühike kuju; lahti pakkides võetakse ainult tuntud väljad ja antakse uued sisemised tunnused */
const svS=v=>String(v??"");
function pjPack(o){const ix=new Map(),cs=[...(o.co||COS)].sort(),co=cs.length?{f:cs}:{};return{v:1,n:svS(o.nimi),o:o.opt||"seg",r:svS(o.rate),l:svS(o.load),k:o.valid===false?0:1,e:o.lv===false?0:1,d:svS(o.dur),w:svS(o.trucks),t:svS(o.days),
 s:o.segs.map((s,i)=>[svS(s.nimi),svS(s.a),svS(s.b),svS(s.len),svS(s.B),s.layers.map((L,j)=>{ix.set(s.id+"|"+L.id,[i,j]);return[GSL[+L.g]||"",svS(L.f),svS(L.la||"0"),svS(L.pe),svS(L.h),svS(L.w),svS(L.rho),svS(L.k),...(NQR[L.ot]?[L.ot]:[])]}),...(NQC[s.nt]?[[s.nt,...["nk","kt","tn","k1","k2","ak","tt"].map(k=>svS(s[k]))]]:[])]),
 p:Object.entries(o.pick||{}).filter(([k])=>ix.has(k)).map(([k,id])=>[...ix.get(k),+id]),...(o.ns?{q:1}:{}),...co}}
function pjUnpack(d){if(!d||d.v!==1||!Array.isArray(d.s)||!d.s.length||d.s.length>400)return null;
 const tx=(v,n)=>svS(v).replace(/[\u0000-\u001f]+/g," ").slice(0,n),nu=v=>/^[\d.,]{0,12}$/.test(svS(v).trim())?svS(v).trim():"",M=new Map();let miss=0;
 const segs=d.s.filter(s=>Array.isArray(s)&&Array.isArray(s[5])).map((s,i)=>{const id=uid(),layers=[];
  s[5].slice(0,40).forEach((L,j)=>{const g=GSL.indexOf(L&&L[0]);if(g<0){miss++;return}
   const l={id:uid(),g,f:svFr(L[1]),la:svIn(L[2],LAV,"0"),pe:svIn(L[3],PEV,""),h:nu(L[4]),w:nu(L[5]),rho:nu(L[6]),k:nu(L[7]),...(NQR[L[8]]?{ot:L[8]}:{})};M.set(i+","+j,id+"|"+l.id);layers.push(l)});
  return{id,nimi:tx(s[0],120),a:tx(s[1],60),b:tx(s[2],60),len:nu(s[3]),B:nu(s[4]),layers,...nqUn(s[6])}});
 if(!segs.length)return null;
 const o={nimi:tx(d.n,120),opt:svIn(d.o,["seg","one","cap"],"seg"),rate:nu(d.r)||"0.20",load:nu(d.l)||"25",valid:d.k!==0,lv:d.e!==0,segs,pick:{}};
 [["dur","d"],["trucks","w"],["days","t"]].forEach(([k,x])=>{if(nu(d[x]))o[k]=nu(d[x])});
 (Array.isArray(d.p)?d.p:[]).forEach(x=>{const k=Array.isArray(x)&&M.get(x[0]+","+x[1]);if(k&&Number.isInteger(x[2]))o.pick[k]=x[2]});
 if(d.q===1)o.ns=true;o.miss=miss;o.co=coKnown(d.f);return o}
/* lõigu tee liik, liiklus, tüüpkatend ja teeregistri andmed: ainult tuntud väärtused */
function nqUn(x){const o={},nt=Array.isArray(x)&&svIn(x[0],["R","K","T"],"");if(!nt)return o;const add=(k,v)=>{if(v)o[k]=v},km=v=>isFinite(trKm(v))?svS(v).trim():"";
 o.nt=nt;add("nk",NQC[nt].some(y=>y[0]===x[1])&&x[1]);add("kt",o.nk&&nqFills(o).includes(x[2])&&x[2]);add("tn",/^\d{1,7}$/.test(svS(x[3]))&&svS(x[3]));add("k1",km(x[4]));add("k2",km(x[5]));add("ak",/^\d{1,6}$/.test(svS(x[6]))&&+x[6]);add("tt",svS(x[7]).replace(/[\u0000-\u001f]+/g," ").slice(0,80));return o}
const pjEmpty=o=>!o.nimi&&o.segs.every(s=>!s.a&&!s.b&&!s.len);

/* ---------- enda sisestatud hinnad lingis (ainult saatja valikul) ---------- */
/* ok(p): kas hind puudutab seda otsingut või projekti; muid enda hindu link ei avalda */
const svOk=m=>m==="one"?p=>coOk(p.q)&&matching(p.q).includes(p):p=>coOk(p.q)&&PJ.segs.some(s=>s.layers.some(L=>matchP(p.q,L).includes(p)));
function svPrices(m){const ok=svOk(m),H=[],U=[];
 Object.keys(OV).forEach(id=>{const p=PIDX.get(+id),o=OV[id];if(p&&ok(p))H.push([+id,p.q.id,GSL[p.g],p.nf,o.p,o.d])});
 OWN.forEach(o=>{const p=PIDX.get(o.id);if(p&&ok(p))U.push([o.q,GSL[o.g],o.fr||"",o.la||"",o.pe||"",o.p,o.d])});
 return{H,U,n:H.length+U.length}}
/* saaja pool: hinnad kehtivad lehe sulgemiseni ega muuda tema enda salvestatud hindu */
const svPr=v=>typeof v==="number"&&v>0&&v<1000?Math.round(v*100)/100:null;
function lpApply(H,U){let n=0;
 (Array.isArray(H)?H:[]).slice(0,500).forEach(x=>{if(!Array.isArray(x))return;const[id,kid,gs,nf,v0,d]=x,v=svPr(v0),p=PIDX.get(id);
  /* hind läheb kirja ainult siis, kui toode on andmebaasis endiselt sama */
  if(v==null||!p||p.own||p.q.id!==kid||GSL[p.g]!==gs||p.nf!==nf||p.p===v)return;
  const c=OV[id];OV[id]={p:v,d:svDate(d),l:1,o:c?(c.l?c.o:c):null};p.p=v;p.d=OV[id].d;p.ov=true;p.lk=true;n++});
 (Array.isArray(U)?U:[]).slice(0,500).forEach(x=>{if(!Array.isArray(x))return;const[kid,gs,fr,la,pe,v0,d]=x,v=svPr(v0),g=GSL.indexOf(gs);if(v==null||g<0||!Q.some(q=>q.id===kid))return;
  if(OWN.some(o=>o.q===kid&&o.g===g&&(o.fr||"")===svFr(fr)&&o.p===v))return;
  let id=9000001;while(PIDX.has(id)||OWN.some(o=>o.id===id))id++;
  const o={id,q:kid,g,fr:svFr(fr),la:svIn(la,LAV.map(z=>"LA"+z),""),pe:svIn(pe,PEV,""),p:v,d:svDate(d),l:1},p=ownMk(o);if(!p)return;OWN.push(o);p.lk=true;p.n="Hind tuli jagamislingiga, selle sisestas saatja.";n++});
 return n}
/* rida paneeli all, kuni lingiga tulnud hindu on kasutusel */
function lpBar(){const n=Object.values(OV).filter(o=>o.l).length+OWN.filter(o=>o.l).length,b=$("lpbar");b.hidden=!n;
 if(!n){$("svNote").querySelectorAll("[data-lp]").forEach(x=>x.remove());return}
 b.innerHTML=`<span>Lingiga tulnud hindu: <b>${n}</b> (kehtivad lehe sulgemiseni)</span><button type="button" class="linkbtn" data-lpk="1">Jäta alles</button><button type="button" class="linkbtn" data-lpk="0">Eemalda</button>`}
const lpSay=t=>{const x=$("lpNote");if(x)x.textContent=t};
function lpKeep(){Object.keys(OV).forEach(id=>{const o=OV[id];if(o.l){delete o.l;delete o.o;const p=PIDX.get(+id);if(p)p.lk=false}});
 OWN.forEach(o=>{if(o.l){delete o.l;const p=PIDX.get(o.id);if(p)p.lk=false}});ovSave();ownSave();ovAfter();lpSay("Saatja hinnad on nüüd sinu käsitsi sisestatud hindade hulgas.")}
function lpDrop(){Object.keys(OV).forEach(id=>{const o=OV[id],p=PIDX.get(+id);if(!o.l||!p)return;p.lk=false;if(o.o){OV[id]=o.o;p.p=o.o.p;p.d=o.o.d}else{delete OV[id];p.p=p.p0;p.d=p.d0;p.ov=false}});
 OWN.filter(o=>o.l).forEach(o=>{const p=PIDX.get(o.id);if(p){const i=p.q.P.indexOf(p);if(i>=0)p.q.P.splice(i,1);PIDX.delete(o.id)}});OWN=OWN.filter(o=>!o.l);ovAfter();lpSay("Saatja hinnad on eemaldatud.")}

/* ---------- salvestused ---------- */
const SVK="k1salv";let SV=[],SVCUR={},svUndo=null;
function svLoad(){try{const a=JSON.parse(localStorage.getItem(SVK)||"[]");SV=(Array.isArray(a)?a:[]).filter(x=>x&&x.n&&x.d&&(x.m==="one"?typeof x.d==="string":x.m==="proj"))}catch(e){}}
function svStore(){try{localStorage.setItem(SVK,JSON.stringify(SV));return true}catch(e){return false}}
/* sama nimega salvestus uueneb; automaatkoopiaid hoitakse kuni 5 */
function svPut(m,n,d,auto){svLoad();const i=SV.findIndex(x=>x.m===m&&x.n===n),old=i>=0?SV.splice(i,1)[0]:null;
 const x={m,n,t:new Date().toISOString(),d};if(auto)x.a=1;SV.unshift(x);
 if(auto)SV.filter(z=>z.a).slice(5).forEach(z=>SV.splice(SV.indexOf(z),1));
 const ok=svStore();if(!ok)SV.shift();svRender();return{ok,old}}
function svMeta(x){const dt=svDay(x.t),only=a=>a&&a.length?` · ${a.length>1?svPl(a.length,"","ettevõtet"):COX.get(a[0]).n}`:"";
 if(x.m==="proj"){const s=Array.isArray(x.d.s)?x.d.s:[],k=s.reduce((S,z)=>S+(Array.isArray(z[5])?z[5].length:0),0);return`Projekt · ${svPl(s.length,"lõik","lõiku")}, ${svPl(k,"kiht","kihti")}${only(coKnown(x.d.f))} · ${dt}`}
 const o=oneDec(x.d);if(!o)return dt;const g=o.g[0]==="g"?String(G[+o.g.slice(1)]).split(" / ")[0]:o.g.slice(2);
 return`${g}${o.f?" "+o.f:""}${o.q?" · "+big(+o.q)+" t":""} · ${o.c}${only(o.co)} · ${dt}`}
function svRender(){const b=$("svList");if(!b)return;b.hidden=!SV.length&&!svUndo;$("svCnt").textContent=SV.length;
 $("svItems").innerHTML=SV.map((x,i)=>`<li><button type="button" class="svo" data-svo="${i}"><b>${esc(x.n)}</b><span class="tag2">${esc(svMeta(x))}</span></button><button type="button" class="xbtn" data-svd="${i}" title="Kustuta" aria-label="Kustuta ${esc(x.n)}">✕</button></li>`).join("")}
function svMsg(h){const m=$("svMsg");if(m)m.innerHTML=h||""}

/* pooleli projekt, mida ei ole salvestatud, jääb teise projekti (nw) avamisel automaatkoopiana alles.
   Koopiat ei ole vaja, kui sama sisu on juba salvestatud, avatakse uuesti või avati lingist ja jäi muutmata. */
const SVA="k1ava";
function pjGuard(nw){if(!PJ||pjEmpty(PJ))return null;const d=pjPack(PJ),k=JSON.stringify(d);let was=null;try{was=localStorage.getItem(SVA)}catch(e){}
 if(k===was||k===JSON.stringify(pjPack(nw))||SV.some(x=>x.m==="proj"&&JSON.stringify(x.d)===k))return null;
 const t=new Date(),b=`${PJ.nimi||"Salvestamata projekt"} (koopia ${z2(t.getDate())}.${z2(t.getMonth()+1)} ${z2(t.getHours())}:${z2(t.getMinutes())}`;let n=b+")",i=2;
 while(SV.some(x=>x.m==="proj"&&x.n===n))n=`${b}, ${i++})`;
 return svPut("proj",n,d,true).ok?n:null}
/* telefonis avaneb tulemuse vaade, arvutis keritakse tulemuseni; link=1: leht avati jagamislingiga */
const svGo=(e,link)=>{if(window.tGo&&tGo(link))return;try{e.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}catch(_){}};
function oneOpen(o){stSet(o);ldUI(1);if(PJ.load!==$("load").value){PJ.load=$("load").value;PRES=null;pjSave()}attrUI();$("ex").hidden=true;AUTOFIT=true;lastKey="";if(MODE!=="one")setMode("one");else run()}
function pjOpen(o){COS=new Set(o.co);coSync();delete o.miss;delete o.co;PJ=o;PRES=null;LASTC=null;$("load").value=PJ.load;ldUI(1);store();pjSave();pjPanel();setMode("proj");pjFit()}
function svOpen(x){$("svNote").hidden=true;s2Own();
 if(x.m==="one"){const o=oneDec(x.d);if(!o){svMsg("Seda salvestust ei õnnestunud avada.");return}oneOpen(o);SVCUR.one=x.n;$("svList").open=false;svGo($("out"));return}
 const o=pjUnpack(x.d);if(!o){svMsg("Seda salvestust ei õnnestunud avada.");return}
 const c=pjGuard(o);pjOpen(o);$("svList").open=false;
 if(c)svNote(`Projekt „${esc(x.n)}“ on avatud. Sinu eelmine projekt oli salvestamata, koopia on „Salvestatud“ all: „${esc(c)}“.`);
 svGo($("pres"))}

/* ---------- teade tulemuste kohal ---------- */
function svNote(h,acts){const n=$("svNote");(MODE==="proj"?$("pout"):$("out")).before(n);
 n.innerHTML=`<span>${h}</span>${(acts||[]).map((a,i)=>`<button type="button" class="linkbtn" data-nb="${i}">${a[0]}</button>`).join("")}<button type="button" class="svx" aria-label="Sulge teade">×</button>`;
 n.hidden=false;n.querySelector(".svx").onclick=()=>n.hidden=true;
 n.querySelectorAll("[data-nb]").forEach(b=>b.onclick=()=>{acts[+b.dataset.nb][1](b)})}

/* ---------- nupud: Salvesta ja Jaga linki ---------- */
/* režiimi vahetamisel ei käi teade ega avatud kast enam selle kohta, mis ekraanil on */
function svMode(){$("svNote").hidden=true;SVB.hidden=true}
const SVB=document.createElement("div");SVB.className="svbox";SVB.hidden=true;
function svProjRow(){return`<div class="row"><button type="button" class="ghostbtn" data-sv="save">Salvesta projekt</button><button type="button" class="ghostbtn" data-sv="share">Jaga linki</button></div>`}
function svShareBtn(){return`<button type="button" class="ghostbtn" data-sv="share">Jaga linki</button>`}
/* kui otsing või projekt muutub, ei vasta avatud link enam sellele, mis ekraanil on */
function svStale(){SVB.hidden=true}
const svSay=(h,bad)=>{SVB.innerHTML=`<span class="${bad?"perr":"hint"}" role="status">${h}</span>`;SVB.hidden=false};
/* pooleli muudatus arvutatakse enne läbi, et link ja salvestus vastaksid sellele, mis ekraanil on */
function svFlush(btn){const m=MODE==="proj"?"proj":"one";
 if(m==="proj"){if(pjTimer){clearTimeout(pjTimer);pjTimer=null;pjRun()}}
 else{const c=parseCoord(normalize($("coord").value));if(!c.err&&(!target||c.lat!==target.lat||c.lon!==target.lon)){$("ex").hidden=true;AUTOFIT=true;run()}}
 /* ümberarvutus joonistab tulemuse uuesti: võta sama nupp uuest vaatest */
 const again=x=>document.querySelector(`${x} [data-sv=${btn.dataset.sv}]`),b=btn.isConnected?btn:m==="proj"?again("#pres")||again("#proj"):again("#out")||again("#frm");
 b.closest(".row,.actions").after(SVB);return m}
function svSave(btn){const m=svFlush(btn);
 const d=m==="one"?oneEnc(stGet()):pjPack(PJ);
 if(m==="one"&&!d){svSay("Sisesta enne objekti koordinaadid.",1);return}
 if(m==="proj"&&pjEmpty(PJ)){svSay("Sisesta enne vähemalt ühe lõigu algus.",1);return}
 const go=n=>{n=n.trim().slice(0,120);if(!n){let i=1;const b=m==="one"?"Objekt ":"Projekt ";while(SV.some(x=>x.m===m&&x.n===b+i))i++;n=b+i}
  if(m==="proj"&&PJ.nimi!==n){PJ.nimi=n;const p=$("pName");if(p)p.value=n;pjSave();if(PRES)pjRender();d.n=n}
  if(!SVB.isConnected)(m==="proj"?$("pName").closest("label").nextElementSibling:btn.closest(".row,.actions")).after(SVB);
  const r=svPut(m,n,d);SVCUR[m]=n;const old=r.ok&&r.old&&JSON.stringify(r.old.d)!==JSON.stringify(d)?r.old:null;
  svSay(r.ok?`„${esc(n)}“ on ${r.old?"uuendatud":"salvestatud"}. Leiad selle paneeli ülaosast „Salvestatud“ alt. Salvestus jääb ainult sellesse brauserisse, teise arvutisse saad selle viia lingiga.${old?' <button type="button" class="linkbtn" id="svOld">Taasta eelmine versioon</button>':""}`:"Salvestamine ei õnnestunud, sest brauser ei luba siin andmeid hoida. Kasuta „Jaga linki“ ja hoia link alles.",!r.ok);
  if(old)$("svOld").onclick=()=>{svLoad();const i=SV.findIndex(x=>x.m===m&&x.n===n);if(i>=0)SV.splice(i,1,old);else SV.unshift(old);svStore();svRender();svSay(`„${esc(n)}“ on salvestuste all jälle eelmisel kujul.`)}};
 if(m==="proj"&&PJ.nimi.trim()){go(PJ.nimi);return}
 /* varasemat nime pakutakse ainult sama asukoha puhul, muidu kirjutaks uus objekt vana üle */
 const koht=x=>new URLSearchParams(x).get("koht"),cur=m==="one"?SV.find(x=>x.m==="one"&&x.n===SVCUR.one&&koht(x.d)===koht(d)):null;
 SVB.innerHTML=`<label class="f"><span class="lbl">${m==="one"?"Objekti nimi":"Projekti nimi"}</span><span class="svl"><input type="text" id="svName" maxlength="120" placeholder="${m==="one"?"nt Kose kergtee, I etapp":"nt Tartu mnt kergliiklustee"}" value="${esc(cur?cur.n:"")}"><button type="button" class="btn" id="svOk">Salvesta</button></span></label><span class="hint" id="svHint"></span>`;
 SVB.hidden=false;const i=$("svName");i.focus();i.select();$("svOk").onclick=()=>go(i.value);
 const hint=()=>{const h=$("svHint");h.textContent=SV.some(x=>x.m===m&&x.n===i.value.trim())?"Selle nimega salvestus on juba olemas, see uuendatakse.":"";h.hidden=!h.textContent};i.oninput=hint;hint();
 i.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();go(i.value)}else if(e.key==="Escape"){e.preventDefault();SVB.hidden=true}}}

/* saatmise tekstis hindu ei ole, sest need võivad põhineda enda sisestatud pakkumisel */
function svText(m){if(m==="proj")return`${PJ.nimi||"Projekt"}, ${svPl(PJ.segs.length,"lõik","lõiku")}`;
 const v=$("grp").value,g=v[0]==="g"?String(G[+v.slice(1)]).split(" / ")[0]:v.slice(2),q=num("qty",0);
 return`${g}${$("fr").value?" "+$("fr").value:""}${q?`, ${big(q)} t`:""}`}
async function svLink(m,pr){const P=svPrices(m),s2=Object.keys(S2D).some(k=>S2[k]!==S2D[k]);
 if(m==="one"){let u=oneEnc(stGet());if(!u)return{err:"Sisesta enne objekti koordinaadid."};
  if(fl())u+="&koormad="+fl().join(",");else if(S2.N!==S2D.N)u+="&veokeid="+S2.N;if(S2.H!==S2D.H)u+="&toopaev="+S2.H;if(S2.T0!==S2D.T0)u+="&laadimine="+S2.T0;if(S2.A!==S2D.A)u+="&algus="+hm(S2.A*60);if(S2.W!==S2D.W)u+="&paevad="+S2.W;
  if(pr&&P.n)u+="&hinnad="+jEnc([P.H,P.U]);return{url:svBase()+"#"+u,n:P.n}}
 if(pjEmpty(PJ))return{err:"Sisesta enne vähemalt ühe lõigu algus."};
 const d=pjPack(PJ);if(s2)d.S=[S2.H,S2.T0,S2.N,S2.A,S2.W,...(fl()?[fl()]:[])];if(pr&&P.n){d.h=P.H;d.u=P.U}
 return{url:svBase()+"#projekt="+await zEnc(d),n:P.n}}
async function svCopy(t){try{await navigator.clipboard.writeText(t);return true}catch(e){}
 const i=$("svUrl");if(i){i.focus();i.select();try{if(document.execCommand("copy"))return true}catch(e){}}return false}
async function svShare(btn){const m=svFlush(btn);
 const r=await svLink(m,false);if(r.err){svSay(r.err,1);return}
 SVB.innerHTML=`<label class="f"><span class="lbl">${m==="one"?"Otsingu link":"Projekti link"}</span><span class="svl"><input type="text" id="svUrl" readonly value="${esc(r.url)}"><button type="button" class="btn" id="svCp">Kopeeri</button></span></label>
 ${r.n?`<label class="chk"><input type="checkbox" id="svPr"> Lisa lingile ka käsitsi sisestatud hinnad (${r.n})</label>`:""}
 <span class="hint"><span id="svSt" role="status"></span> Avaja näeb sama ${m==="one"?"otsingut":"projekti"}, hinnad arvutatakse avamise hetke andmetega.<span id="svPn"></span></span>
 ${window.LOCAL&&navigator.share?`<div class="row"><button type="button" class="linkbtn" id="svSend">Saada rakendusega…</button></div>`:""}`;
 SVB.hidden=false;const st=(ok,auto)=>{$("svSt").textContent=ok?"Link on kopeeritud.":auto?"Link on valmis, vajuta „Kopeeri“.":"Brauser ei lubanud kopeerida. Link on valitud, kopeeri see käsitsi.";if(!ok&&!auto){const i=$("svUrl");i.focus();i.select()}};
 const pn=()=>{const c=$("svPr");$("svPn").textContent=!c?"":c.checked?" Saaja näeb ka käsitsi sisestatud hindu.":" Käsitsi sisestatud hinnad lingiga kaasa ei lähe, seega võib saaja tulemus erineda."};
 const cp=async auto=>st(await svCopy($("svUrl").value),auto===true);$("svCp").onclick=()=>cp();$("svUrl").onfocus=e=>e.target.select();
 const c=$("svPr");if(c)c.onchange=async()=>{const x=await svLink(m,c.checked);if(x.url)$("svUrl").value=x.url;pn();cp(true)};pn();
 const s=$("svSend");if(s)s.onclick=async()=>{try{await navigator.share({title:"Karjääriotsija",text:svText(m),url:$("svUrl").value})}catch(e){}};
 cp(true)}

/* ---------- lingi avamine ---------- */
/* veograafiku seaded tulevad lingist kaasa ja kehtivad lehe sulgemiseni, enda salvestatud seaded jäävad alles */
const s2Set=o=>{S2=Object.assign({},S2D,o);s2Bind()};
function s2Own(){let o=null;try{o=JSON.parse(localStorage.getItem("k1set")||"null")}catch(e){}s2Set(s2Read(o))}
/* L = veokite koormad (massiiv või "25,18,20"); veoki koorma väljal on nende keskmine */
function s2Link(H,T0,N,A,W,L){const o={},ld=ldArr(typeof L==="string"?L.split(","):L);if(A!=null&&A!==""&&+A>=0&&+A<24)o.A=Math.min(23.5,Math.round(A*2)/2);if([5,6,7].includes(+W))o.W=+W;if(+H>0&&+H<=24)o.H=+H;if(T0!=null&&T0!==""&&+T0>=0&&+T0<=600)o.T0=+T0;if(+N>=1&&+N<=500)o.N=Math.round(+N);if(ld){o.N=ld.length;o.L=ld;o.B=ldAvg(ld)}s2Set(o)}
/* esmakülastaja näidisotsingut ei ole vaja taastada pakkuda */
const SV0=FIRSTVISIT?oneEnc(stGet()):null;
async function svHash(){const h=location.hash.slice(1);if(!/(^|&)(koht|projekt)=/.test(h))return;
 /* aadress puhtaks: lehe uuesti laadimisel jäävad alles saaja enda muudatused */
 try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}
 const P=new URLSearchParams(h);
 try{let n=0,msg,acts=[];
  if(P.has("projekt")){const d=await zDec(P.get("projekt")),o=pjUnpack(d);if(!o)throw new Error("tundmatu kuju");
   const miss=o.miss,c=pjGuard(o);s2Link(...(Array.isArray(d.S)?d.S:[]));n=lpApply(d.h,d.u);pjOpen(o);try{localStorage.setItem(SVA,JSON.stringify(pjPack(PJ)))}catch(e){}
   msg=`Projekt${o.nimi?` „${esc(o.nimi)}“`:""} avati lingist.${c?` Sinu enda pooleli projekt on alles „Salvestatud“ all: „${esc(c)}“.`:""}${miss?` ${svPl(miss,"kiht jäi","kihti jäi")} välja, sest seda materjali siin ei ole.`:""}${coLost(Array.isArray(d.f)?d.f.map(String):[])}`}
  else{const o=oneDec(h);if(!o)throw new Error("tundmatu kuju");const prev=oneEnc(stGet()),same=prev===SV0||prev===oneEnc(o);
   s2Link(P.get("toopaev"),P.get("laadimine"),P.get("veokeid"),hmP(P.get("algus")),P.get("paevad"),P.get("koormad"));if(P.has("hinnad")){try{const a=jDec(P.get("hinnad"));n=lpApply(a[0],a[1])}catch(e){}}
   oneOpen(o);SVCUR.one="";msg="Otsing avati lingist.";
   if(o.f&&$("fr").value!==o.f)msg+=` Fraktsiooni ${esc(o.f)} andmebaasis enam ei ole, näidatud on kõik fraktsioonid.`;
   msg+=coLost((P.get("ettevote")||"").split(","));
   if(prev&&!same)acts.push(["Taasta minu eelmine otsing",()=>{$("svNote").hidden=true;s2Own();oneOpen(oneDec(prev))}])}
  if(n){msg+=` <span id="lpNote">Kaasa tuli ${svPl(n,"saatja sisestatud hind","saatja sisestatud hinda")} (märge „hind lingist“). ${n===1?"See kehtib":"Need kehtivad"}, kuni lehe sulged.</span>`;
   acts.unshift([n===1?"Jäta hind alles":"Jäta hinnad alles",lpKeep],[n===1?"Eemalda hind":"Eemalda hinnad",lpDrop])}
  svNote(msg,acts);if(n)[0,1].forEach(i=>{const b=$("svNote").querySelector(`[data-nb="${i}"]`);if(b)b.dataset.lp="1"});
  ovBar();svGo($("svNote"),1)}
 catch(e){console.warn("jagamislink",e);svNote("Linki ei õnnestunud avada. Võib-olla jäi see kopeerimisel poolikuks, küsi saatjalt uus link.");svGo($("svNote"),1)}}

/* ---------- käivitus ---------- */
(function svInit(){
 document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-sv],[data-lpk]");if(!b)return;e.preventDefault();
  if(b.dataset.lpk)b.dataset.lpk==="1"?lpKeep():lpDrop();else if(b.dataset.sv==="save")svSave(b);else svShare(b)});
 $("svItems").onclick=e=>{const d=e.target.closest("[data-svd]"),o=e.target.closest("[data-svo]");
  if(d){svLoad();const x=SV.splice(+d.dataset.svd,1)[0];if(!x)return;svUndo=x;svStore();svRender();svMsg(`Kustutatud: „${esc(x.n)}“. <button type="button" class="linkbtn" id="svBack">Võta tagasi</button>`);
   $("svBack").onclick=()=>{svLoad();SV.unshift(svUndo);SV.sort((a,b)=>(b.t||"").localeCompare(a.t||""));svUndo=null;svStore();svRender();svMsg("")};return}
  if(o){const x=SV[+o.dataset.svo];if(x){svMsg("");svOpen(x)}}};
 /* teises vahekaardis tehtud salvestused */
 addEventListener("storage",e=>{if(e.key===SVK){svLoad();svRender()}});
 addEventListener("hashchange",svHash);
 svLoad();svRender();pjPanel();if(MODE==="proj"&&PRES)pjRender();
 svHash();
})();
