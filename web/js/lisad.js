/* ================= KARJÄÄRIOTSIJA 1.0 – lisad: veograafik ja mahtude järgi jaotus =================
   Laaditakse pärast app.js-i; app.js kutsub siinseid funktsioone, kui need olemas on.
   (Sama loogika on 2.0 prototüübis failis js/v2.js.) */
const n1=v=>v==null||!isFinite(v)?"–":(Math.round(v*10)/10).toLocaleString("et-EE");
const nf=v=>String(v).replace(".",",");

/* ---------- veograafiku seaded ---------- */
/* H tööpäev h, T0 laadimine + mahalaadimine min, N veokeid; ainult liikluse järgi arvutamisel ka A tööpäeva algus h (poole tunni täpsusega)
   ja W tööpäevi nädalas */
const S2D={H:10,T0:25,N:1,A:7,W:5};
const hm=m=>{const x=Math.round(m),p=v=>String(v).padStart(2,"0");return p(Math.floor(x/60)%24)+":"+p(x%60)};
const hmP=t=>{const m=String(t||"").match(/^(\d{1,2})[:.](\d{2})/);return m&&+m[1]<24&&+m[2]<60?+m[1]+m[2]/60:NaN};
/* veokite eraldi koormad: L = iga veoki koorem t või puudub, B = ühine koorem, mis kehtis enne neid */
const LDMAX=40,ldArr=a=>{const x=(Array.isArray(a)?a:[]).map(v=>Math.round(+v*100)/100);return x.length>1&&x.length<=LDMAX&&x.every(v=>v>=1&&v<=100)?x:null};
/* salvestatud seadetest võetakse ainult tuntud ja korras väärtused */
function s2Read(o){const r={};if(o){Object.keys(S2D).forEach(k=>{if(isFinite(o[k]))r[k]=+o[k]});const L=ldArr(o.L);if(L){r.L=L;r.B=+o.B>=1?+o.B:25}}return r}
let S2=Object.assign({},S2D);
try{Object.assign(S2,s2Read(JSON.parse(localStorage.getItem("k1set")||"null")))}catch(e){}
function s2Save(){try{localStorage.setItem("k1set",JSON.stringify(S2))}catch(e){}if(window.svStale)svStale()}
/* väljad on index.html-is (kastis ka veoki koorem, id="load", mida kasutavad nii üks punkt kui projekt) */
let s2T=null;
const s2Go=()=>{clearTimeout(s2T);s2T=setTimeout(()=>{if(MODE==="proj"){if(PRES)pjRender()}else render()},200)};
const loadSet=v=>{const L=$("load"),t=nf(v);if(num("load",0)===+v){s2Go();return}L.value=t;L.dispatchEvent(new Event("input"))};
function s2Bind(){const b=$("s2box");if(!b)return;b.querySelectorAll("[data-s2]").forEach(i=>{const k=i.dataset.s2;i.value=k==="A"?hm(S2.A*60):k==="W"?String(S2.W):nf(S2[k])});ldUI(1);
 b.oninput=e=>{const k=e.target.dataset.s2,i=e.target.dataset.ld;
  if(i!=null){const v=pf(e.target.value,0);if(!(v>=1&&v<=100))return;const a=ldList();a[+i]=Math.round(v*100)/100;S2.L=a;s2Save();loadSet(ldAvg(a));ldUI();return}
  if(!k)return;const v=k==="A"?hmP(e.target.value):parseFloat(e.target.value.replace(",","."));if(!(v>=0))return;const on=fl()||S2.L&&S2.N<2&&num("load",25)===S2.B;S2[k]=k==="N"?Math.max(1,Math.round(v)):v;s2Save();
  /* veokite arv muutus: loetelu ja keskmine koorem samuti */
  if(k==="N"){if(on){const a=ldList();loadSet(a?ldAvg(a):S2.B)}ldUI()}s2Go()};
 b.onchange=e=>{if(e.target.id!=="ldOn")return;const on=e.target.checked;if(on){S2.B=num("load",25)||25;S2.L=Array(S2.N).fill(Math.max(1,S2.B))}else delete S2.L;s2Save();loadSet(on?ldAvg(S2.L):S2.B||25);ldUI(1);if(on){const i=$("ldList").querySelector("input");i.focus();i.select()}};
 b.onclick=e=>{if(e.target.id!=="s2Reset")return;S2=Object.assign({},S2D);s2Save();loadSet(25);s2Bind()}}

/* ---------- veokite koormad ---------- */
/* kõik veokid koos koormatega; kui veokeid on lisatud, saavad uued ühise koorma */
const ldList=()=>S2.L&&S2.N>1&&S2.N<=LDMAX?Array.from({length:S2.N},(_,i)=>S2.L[i]||S2.B||25):null;
const ldAvg=a=>Math.round(a.reduce((x,y)=>x+y,0)/a.length*100)/100;
/* eraldi koormad kehtivad ainult siis, kui veoki koorma väljal on nende keskmine: teise koormaga avatud link, otsing või projekt lülitab need välja */
function fl(){const a=ldList();return a&&Math.abs(num("load",25)-ldAvg(a))<.006?a:null}
function ldUI(force){const b=$("ldBox");if(!b)return;const a=fl(),l=$("ldList"),h=$("ldHint");
 b.hidden=S2.N<2||S2.N>LDMAX;$("ldOn").checked=!!a;$("load").readOnly=!!a;$("loadL").textContent=a?"Keskmine koorem (t)":"Veoki koorem (t)";l.hidden=h.hidden=!a;
 const t=document.querySelector("[data-pj=trucks]");if(t&&t.readOnly!==!!a){t.readOnly=!!a;t.value=a?S2.N:PJ.trucks??""}else if(t&&a)t.value=S2.N;
 if(!a){l.innerHTML="";return}
 if(force||l.children.length!==a.length)l.innerHTML=a.map((v,i)=>`<label class="f"><span class="lbl">Veok ${i+1}, t</span><input type="text" inputmode="decimal" data-ld="${i}" value="${nf(v)}"></label>`).join("");
 h.innerHTML=`Ühe ringiga kokku ${n2(a.reduce((x,y)=>x+y,0))} t. Kandevõime on registreerimistunnistusel, numbrimärgi järgi näitab seda ka Transpordiameti <a href="https://eteenindus.mnt.ee/public/soidukTaustakontroll.jsf" target="_blank" rel="noopener">sõiduki taustakontroll</a>. Haagise kandevõime liida juurde.`}
/* mitu koormat on t tonni jaoks vaja. Eraldi koormate korral sõidavad kõik veokid ringe korraga ja viimasel ringil ainult nii mitu, kui on vaja (suuremad enne);
   per = iga veoki reisid */
function fleet(t,load){const L=fl();if(!L)return{loads:Math.ceil(t/load),per:null};
 const sum=L.reduce((a,b)=>a+b,0),w=Math.floor(t/sum+1e-9),per=L.map(()=>w);let rest=t-w*sum;
 for(const i of L.map((_,i)=>i).sort((a,b)=>L[b]-L[a]||a-b)){if(rest<=1e-6)break;per[i]++;rest-=L[i]}
 return{loads:per.reduce((a,b)=>a+b,0),per}}
/* rida "Veokid": reisid koorma suuruse järgi, d = [vähim, suurim] reiside arv veoki kohta päevas */
function ldRow(per,d){const L=fl();if(!L||!per)return"";const M=new Map();L.forEach((v,i)=>{const o=M.get(v)||{n:0,r:0};o.n++;o.r+=per[i];M.set(v,o)});const sum=L.reduce((a,b)=>a+b,0);
 return`<div class="v2row"><span class="v2k">Veokid</span><span>${[...M].map(([v,o])=>`${o.n>1?o.n+" × ":""}${n2(v)} t: ${big(o.r)} reisi`).join(" · ")}${d&&d[1]?`. Päevas kokku ${d[0]===d[1]?big(d[1]*sum):big(d[0]*sum)+"–"+big(d[1]*sum)} t`:""}</span></div>`}

/* ---------- veograafik: ring = sõit sinna ja tagasi (praamiga koos ülesõiduajaga) + laadimine ---------- */
function oneWayMin(rt,z){if(z&&z.g&&z.min)return z.min;if(rt.min!=null&&isFinite(rt.min))return rt.min;return (rt.drive||rt.road||0)/55*60+(rt.fmin||0)}
function sched(t,min1,load){const cyc=2*min1+S2.T0,trips=Math.floor(S2.H*60/cyc),{loads,per}=fleet(t,load);return{cyc,trips,loads,per,vd:trips>0?loads/trips:Infinity}}
const fmtDays=d=>!isFinite(d)?"–":d<1?"alla 1 tööpäeva":`${n1(d)} tööpäeva`;
/* liikluse järgi arvutatud graafik (js/liiklus.js), kui see on olemas; muidu ringi pikkuse järgi */
function v2Vedu(r,qty){const load=Math.max(1,num("load",25)),P=window.lkPlan&&lkPlan(r.q,[target.lat,target.lon],r.rt,fleet(qty,load).loads,S2.N);if(P)return lkVedu(P);
 const s=sched(qty,oneWayMin(r.rt,r),load);return s.trips?`<b>${big(s.loads)} koormat</b> · ring ~${Math.round(s.cyc)} min, ${s.trips} reisi veoki kohta päevas · ${S2.N} veokiga <b>${fmtDays(s.vd/S2.N)}</b>`:`üks ring (~${n1(s.cyc/60)} h) ei mahu ${n1(S2.H)}-tunnisesse tööpäeva`}
/* rida veokite reisidega; id-ga kast, sest liikluse järgi arvutamisel vahetatakse see koos vedude reaga */
function v2Fleet(r,qty){if(!fl())return"";const s=sched(qty,oneWayMin(r.rt,r),Math.max(1,num("load",25))),T=window.lkTrips?lkTrips(r.q,[target.lat,target.lon],r.rt):null;return ldRow(s.per,T?[T.t0,T.t1]:[s.trips,s.trips])}
function v2Best(r,qty){
 const h=qty>0?`<div class="v2rows"><div class="v2row"><span class="v2k">Vedu</span><span id="lkVedu">${v2Vedu(r,qty)}</span></div><div id="ldRow">${v2Fleet(r,qty)}</div></div>`:"",g=window.lkBox?lkBox(r):"";
 return h||g?`<div class="v2w">${h}${g}</div>`:""}

/* ---------- mahtude järgi jaotus: minimaalse kuluga voog ----------
   allikas -> kiht (vajadus t) -> karjääri materjaliklass (kaevandatav varu, aastamäär × tarneperiood) -> sihtpunkt;
   kui mahtudest ei jätku, läheb ülejääk "puudu" sõlme väga suure hinnaga ja kuvatakse hoiatus. */
function mcf(){const G=[];const ens=i=>{while(G.length<=i)G.push([])};
 return{G,add(u,v,cap,cost){ens(u);ens(v);const e={v,cap,cost,f:0,r:G[v].length},b={v:u,cap:0,cost:-cost,f:0,r:G[u].length};G[u].push(e);G[v].push(b);return e},
  run(s,t,maxF){let flow=0,cost=0;const N=G.length;
   while(flow<maxF-1e-7){const d=new Float64Array(N).fill(Infinity),inq=new Uint8Array(N),pv=new Int32Array(N).fill(-1),pe=new Int32Array(N).fill(-1);d[s]=0;const qq=[s];let h=0;inq[s]=1;
    while(h<qq.length){const u=qq[h++];inq[u]=0;const A=G[u];for(let i=0;i<A.length;i++){const e=A[i];if(e.cap-e.f>1e-9&&d[u]+e.cost<d[e.v]-1e-9){d[e.v]=d[u]+e.cost;pv[e.v]=u;pe[e.v]=i;if(!inq[e.v]){inq[e.v]=1;qq.push(e.v)}}}}
    if(d[t]===Infinity)break;let p=maxF-flow;for(let v=t;v!==s;v=pv[v]){const e=G[pv[v]][pe[v]];p=Math.min(p,e.cap-e.f)}
    for(let v=t;v!==s;v=pv[v]){const e=G[pv[v]][pe[v]];e.f+=p;G[v][e.r].f-=p}flow+=p;cost+=p*d[t]}
   return{flow,cost}}}}
let V2CAP=[];
function v2Alloc(rows,warn){
 const yrs=Math.max(.1,pf(PJ.dur,12)/12),INF=1e15,F=mcf(),SRC=0,SNK=1,DUM=2,keys=new Map(),info=new Map(),redges=[];let nid=3;
 const node=k=>{if(!keys.has(k))keys.set(k,nid++);return keys.get(k)};
 F.add(DUM,SNK,INF,0);
 const live=rows.filter(r=>r.sorted&&r.sorted.length);let dem=0;
 live.forEach(r=>{const ri=nid++;dem+=r.t;F.add(SRC,ri,r.t,0);F.add(ri,DUM,INF,1e5);
  r.sorted.slice(0,25).forEach(c=>{const q=c.q,cls=GCLS[c.best.g]||[],V=VARU[q.id];
   const link=k=>{const e=F.add(ri,node(k),INF,c.total);redges.push({r,c,e,k})};
   if(!V||!cls.length){const k=q.id+"|*";if(!info.has(k)){info.set(k,{q,cl:"",cap:null,used:0});F.add(node(k),SNK,INF,0)}link(k);return}
   cls.forEach(cl=>{const Ec=V.filter(e=>VCLS(e[0])===cl);if(!Ec.length)return;const k=q.id+"|"+cl;
    if(!info.has(k)){let kj=0,fr=0,lim=true,me=false;Ec.forEach(e=>{kj+=vT(e,vAv(e));if(e[10])me=true;else{const cp=vCap(e);if(cp>0)fr+=vT(e,Math.max(0,cp-e[4]))*yrs;else lim=false}});
     const cap=!me&&lim?Math.min(kj,fr):kj;info.set(k,{q,cl,cap,kj,used:0});
     if(me){const mk=q.id+"|ME";if(!info.has(mk)){const m=V.find(e=>e[10]&&vCap(e)>0),all=V.reduce((S,e)=>S+(e[10]?e[4]:0),0),mc=m?vT(m,Math.max(0,vCap(m)-all))*yrs:null;
       info.set(mk,{q,cl:"mäeeraldis kokku",cap:mc,used:0,me:1});F.add(node(mk),SNK,mc==null?INF:mc,0)}F.add(node(k),node(mk),cap,0)}
     else F.add(node(k),SNK,cap,0)}
    link(k)})})});
 if(!live.length){V2CAP=[];return}
 F.run(SRC,SNK,dem);
 const A=new Map();redges.forEach(x=>{if(x.e.f>1e-6){const m=A.get(x.r)||new Map();const o=m.get(x.c)||{c:x.c,t:0};o.t+=x.e.f;m.set(x.c,o);A.set(x.r,m);info.get(x.k).used+=x.e.f;const mk=x.c.q.id+"|ME";if(info.has(mk)&&x.k.indexOf("|*")<0)info.get(mk).used+=x.e.f}});
 live.forEach(r=>{const al=[...(A.get(r)||new Map()).values()].sort((a,b)=>b.t-a.t),got=al.reduce((S,a)=>S+a.t,0);r.alloc=al;r.manual=false;
  if(!al.length){r.pick=null;warn.push(`${esc(r.s.nimi)}, ${r.li+1}. kiht (${esc(matName(r.L))}): registri mahtudest ei jätku – ühelgi sobival karjääril pole vaba mahtu.`);return}
  if(r.t-got>.5)warn.push(`${esc(r.s.nimi)}, ${r.li+1}. kiht (${esc(matName(r.L))}): puudu ${big(r.t-got)} t – sobivate karjääride registri mahud said otsa.`);
  if(al.length===1)r.pick=al[0].c;
  else{const m=al[0].c,sum=k=>al.reduce((S,a)=>S+a.c[k]*a.t,0)/got;r.pick={q:m.q,best:m.best,rt:m.rt,price:sum("price"),haul:sum("haul"),total:sum("total"),split:true}}});
 const cheap=live.filter(r=>r.sorted[0]&&r.pick&&r.pick.q!==r.sorted[0].q).length;
 if(cheap)warn.push(`Mahtude järgi jaotus: ${cheap} kihil ei saa odavaimat karjääri täies mahus kasutada (registri kaevandatav varu või aastamäär ${n1(yrs*12)} kuu kohta).`);
 V2CAP=[...info.values()].filter(i=>i.used>.5).sort((a,b)=>b.used-a.used)}
function v2SplitTag(r){if(!r.alloc||r.alloc.length<2)return"";return`<br><span class="tag2 split">jagatud: ${r.alloc.map(a=>`${esc(a.c.q.nimi)} ${big(a.t)} t`).join(" + ")}</span>`}

/* ---------- projekti kokkuvõte ja tabelid ---------- */
const ALC=r=>r.alloc&&r.alloc.length?r.alloc:r.pick?[{c:r.pick,t:r.t}]:[];
/* raw = ilma liikluseta (Excel); g = mitu vedu on arvutatud liikluse järgi */
function projStats(raw){
 const load=PRES.load,Q2=new Map(),per=fl()?fl().map(()=>0):null;let vd=0,loads=0,tt=0,noFit=0,g=0,all=0;
 PRES.rows.forEach(r=>ALC(r).forEach(a=>{const c=a.c,s=sched(a.t,oneWayMin(c.rt),load),T=!raw&&window.lkTrips?lkTrips(c.q,r.mid,c.rt):null;all++;
  if(T){g++;s.vd=T.avg?s.loads/T.avg:Infinity;s.cyc=[T.c0,T.c1];s.trips=[T.t0,T.t1]}
  if(per&&s.per)s.per.forEach((x,i)=>per[i]+=x);
  tt+=a.t;loads+=s.loads;if(isFinite(s.vd))vd+=s.vd;else noFit++;
  const o=Q2.get(c.q.id)||{q:c.q,t:0,loads:0,vd:0,cyc:s.cyc,trips:s.trips,km:c.rt.road};if(T&&o.cyc.length)[["cyc",T.c0,T.c1],["trips",T.t0,T.t1]].forEach(([k,x,y])=>o[k]=[Math.min(o[k][0],x),Math.max(o[k][1],y)]);o.t+=a.t;o.loads+=s.loads;o.vd+=isFinite(s.vd)?s.vd:0;Q2.set(c.q.id,o)}));
 return{vd,loads,per,tt,noFit,g:g&&g===all,byQ:[...Q2.values()].sort((a,b)=>b.t-a.t)}}
/* eraldi koormatega on veokid nimekirjas, siis projekti oma veokite arvu ei kasutata */
const pjTrucks=()=>fl()?S2.N:Math.max(1,Math.round(pf(PJ.trucks,S2.N)));
function v2ProjSummary(){if(!PRES||!PRES.rows.some(r=>r.pick))return"";
 const S=projStats(),N=pjTrucks(),D=pf(PJ.days,null);
 return`<div class="v2rows"><div class="v2row"><span class="v2k">Vedu</span><span>${big(S.loads)} koormat · ${n1(S.vd)} veokipäeva · ${N} veokiga ~<b>${fmtDays(S.vd/N)}</b>${D>0?` · ${n1(D)} tööpäevaga valmimiseks on vaja <b>${Math.ceil(S.vd/D)} veokit</b>${fl()?` (keskmine koorem ${n2(PRES.load)} t)`:""}`:""}${S.noFit?` <span class="pill warn">${S.noFit} veol ei mahu ring tööpäeva</span>`:""}${window.lkPjL&&!S.g?lkPjL():""}</span></div>${ldRow(S.per)}${S.g&&S.vd?lkPjRow(S.vd/N):""}</div>`}
function v2ProjExtra(){if(!PRES||!PRES.rows.some(r=>r.pick))return"";const S=projStats();let h="";
 if(PJ.opt==="cap"&&V2CAP.length)h+=`<details class="v2det" open><summary>Mahtude kasutus (registri kaevandatav varu ja ${n1(pf(PJ.dur,12))} kuu aastamäär)</summary><div class="tbl"><table class="tk tk7"><thead><tr><th>Karjäär</th><th>Materjal</th><th class="km">Projektis t</th><th class="km">Võimalik t</th><th class="km">Kasutus</th></tr></thead><tbody>
  ${V2CAP.map(i=>`<tr><td>${esc(i.q.nimi)}</td><td>${esc(i.cl||"andmed puuduvad")}</td><td class="km" data-l="projektis" data-u="t">${big(i.used)}</td><td class="km" data-l="võimalik"${i.cap==null?"":` data-u="t"`}>${i.cap==null?"teadmata":big(i.cap)}</td><td class="km ks">${i.cap?Math.round(i.used/i.cap*100)+"%":"–"}</td></tr>`).join("")}</tbody></table></div>
  <p class="hint">Karjäärid, mille kohta registris andmeid pole (nt Läti), saavad piiramatu mahu. Mahud on maa sees oleva varu järgi, mitte laoseis.</p></details>`;
 h+=`<details class="v2det"${window.lkProj&&LKOPEN?" open":""}><summary>Veograafik karjääride kaupa</summary><div class="tbl"><table class="tk tk6"><thead><tr><th>Karjäär</th><th class="km">t</th><th class="km">tee km</th><th class="km">koormaid</th><th class="km">ring min</th><th class="km">reise / veok / päev</th><th class="km">veokipäevi</th></tr></thead><tbody>
  ${S.byQ.map(o=>`<tr><td>${esc(o.q.nimi)}</td><td class="km" data-u="t">${big(o.t)}</td><td class="km" data-u="km">${fmtKm(o.km)}</td><td class="km" data-u="koormat">${big(o.loads)}</td><td class="km" data-l="ring" data-u="min">${o.cyc.length?lkR(...o.cyc):Math.round(o.cyc)}</td><td class="km" data-u="reisi veoki kohta päevas">${o.trips.length?lkR(...o.trips):o.trips||"–"}</td><td class="km ks" data-u="veokipäeva">${n1(o.vd)}</td></tr>`).join("")}</tbody></table></div>
  <p class="hint">Ring = sõit karjääri ja tagasi + laadimine ja mahalaadimine (${n1(S2.T0)} min)${PRES.rows.some(r=>ALC(r).some(a=>a.c.rt.fer.length))?" (praamiga koos ülesõiduajaga, ooteajata)":""}; tööpäev ${n1(S2.H)} h (muuda „Veograafiku seadetes“).</p>${window.lkProj?lkProj():""}</details>`;
 return h}
function v2PanelFields(){return`<div class="two"><label class="f"><span class="lbl">Tarneperiood, kuud</span><input type="text" inputmode="decimal" data-pj="dur" value="${esc(PJ.dur??12)}"><span class="hint">mahtude jaotuses: aastamäär × periood</span></label>
 <label class="f"><span class="lbl">Veokeid / tähtaeg tööpäevades</span><span class="pg2"><input type="text" inputmode="decimal" data-pj="trucks" value="${fl()?S2.N:esc(PJ.trucks??"")}" placeholder="${S2.N}"${fl()?' readonly title="Veokid ja nende koormad on veograafiku seadetes"':""}><input type="text" inputmode="decimal" data-pj="days" value="${esc(PJ.days??"")}" placeholder="tähtaeg"></span></label></div>`}

/* ---------- Exceli lisaleht ---------- */
function v2Xlsx(wb,head,F){
 const ws=wb.addWorksheet("Jaotus ja vedu",{views:[{state:"frozen",ySplit:1}]});
 ws.columns=[{header:"Lõik",width:20},{header:"Kiht",width:6},{header:"Materjal",width:30},{header:"Karjäär",width:30},{header:"Müüja",width:24},{header:"Kogus t",width:10},{header:"Kokku €/t",width:11},{header:"Summa €",width:12},{header:"Tee km",width:9},{header:"Koormaid",width:10},{header:"Ring min",width:9},{header:"Veokipäevi",width:11}];
 head(ws.getRow(1));let i=0;
 PRES.rows.forEach(r=>ALC(r).forEach(a=>{const c=a.c,s=sched(a.t,oneWayMin(c.rt),PRES.load);
  const row=ws.addRow([r.s.nimi,r.li+1,matName(r.L),c.q.nimi,c.best.o,a.t,c.total,c.total*a.t,c.rt.road,s.loads,Math.round(s.cyc),isFinite(s.vd)?s.vd:null]);
  [[6,F.INT],[7,F.EUR],[8,F.EUR0],[9,"0.0"],[10,F.INT],[12,"0.0"]].forEach(([j,f])=>row.getCell(j).numFmt=f);if(i++%2)row.eachCell({includeEmpty:true},x=>x.fill={type:"pattern",pattern:"solid",fgColor:{argb:F.ZEBRA}})}));
 const S=projStats(true),N=pjTrucks(),t=ws.rowCount+2;
 [["Veokipäevi kokku",S.vd,"0.0"],[`Tööpäevi ${N} veokiga`,S.vd/N,"0.0"],["Tööpäev h / laadimine min",`${S2.H} / ${S2.T0}`,null],...(fl()?[["Veokite koormad t",fl().map(nf).join(" / "),null]]:[]),...(projStats().g?[["Sõiduajad","ilma liikluseta (Google'i aegu faili ei panda)",null]]:[])]
  .forEach(([k,v,f],j)=>{const r=ws.getRow(t+j);r.getCell(1).value=k;r.getCell(1).font={bold:true};r.getCell(4).value=v;if(f)r.getCell(4).numFmt=f})}

/* ---------- käivitus ---------- */
(function lisadInit(){s2Bind();pjPanel();if(MODE==="proj")pjRun();else run()})();
