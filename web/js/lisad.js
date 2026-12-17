/* ================= KARJÄÄRIOTSIJA 1.0 – lisad: veograafik ja mahtude järgi jaotus =================
   Laaditakse pärast app.js-i; app.js kutsub siinseid funktsioone, kui need olemas on.
   (Sama loogika on 2.0 prototüübis failis js/v2.js.) */
const n1=v=>v==null||!isFinite(v)?"–":(Math.round(v*10)/10).toLocaleString("et-EE");
const nf=v=>String(v).replace(".",",");

/* ---------- veograafiku seaded ---------- */
const S2D={H:10,T0:25,N:1,fw:30};
let S2=Object.assign({},S2D);
try{const o=JSON.parse(localStorage.getItem("k1set")||"null");if(o)Object.keys(S2D).forEach(k=>{if(isFinite(o[k]))S2[k]=+o[k]})}catch(e){}
function s2Save(){try{localStorage.setItem("k1set",JSON.stringify(S2))}catch(e){}}
function s2Panel(){
 const f=(k,l)=>`<label class="f"><span class="lbl">${l}</span><input type="text" inputmode="decimal" data-s2="${k}" value="${nf(S2[k])}"></label>`;
 return`<summary>Veograafiku seaded</summary><div class="form s2f">
  <div class="two">${f("H","Tööpäev, h")}${f("T0","Laadimine + mahalaadimine, min")}</div>
  <div class="two">${f("N","Veokeid")}${f("fw","Praami ootus ühes suunas, min")}</div>
  <div class="row"><button type="button" class="linkbtn" id="s2Reset">Taasta vaikeväärtused</button></div></div>`}
let s2T=null;
function s2Bind(){const b=$("s2box");if(!b)return;b.innerHTML=s2Panel();
 b.oninput=e=>{const k=e.target.dataset.s2;if(!k)return;const v=parseFloat(e.target.value.replace(",","."));if(!(v>=0))return;S2[k]=k==="N"?Math.max(1,Math.round(v)):v;s2Save();
  clearTimeout(s2T);s2T=setTimeout(()=>{if(MODE==="proj"){if(PRES)pjRender()}else render()},200)};
 b.onclick=e=>{if(e.target.id!=="s2Reset")return;S2=Object.assign({},S2D);s2Save();s2Bind();if(MODE==="proj"){if(PRES)pjRender()}else render()}}

/* ---------- veograafik: ring = sõit sinna ja tagasi + laadimine; praamiga lisandub ootus mõlemas suunas ---------- */
function oneWayMin(rt,z){if(z&&z.g&&z.min)return z.min;if(rt.min!=null&&isFinite(rt.min))return rt.min;return (rt.drive||rt.road||0)/55*60+(rt.fmin||0)}
function sched(t,min1,nfer,load){const cyc=2*min1+S2.T0+2*nfer*S2.fw,trips=Math.floor(S2.H*60/cyc),loads=Math.ceil(t/load);return{cyc,trips,loads,vd:trips>0?loads/trips:Infinity}}
const fmtDays=d=>!isFinite(d)?"–":d<1?"alla 1 tööpäeva":`${n1(d)} tööpäeva`;
function v2Best(r,qty){
 if(!(qty>0))return"";const load=Math.max(1,num("load",25)),s=sched(qty,oneWayMin(r.rt,r),r.rt.fer.length,load);
 return`<div class="v2rows"><div class="v2row"><span class="v2k">Vedu</span><span>${s.trips?`<b>${big(s.loads)} koormat</b> · ring ~${Math.round(s.cyc)} min, ${s.trips} reisi veoki kohta päevas · ${S2.N} veokiga <b>${fmtDays(s.vd/S2.N)}</b>`:`üks ring (~${n1(s.cyc/60)} h) ei mahu ${n1(S2.H)}-tunnisesse tööpäeva`}</span></div></div>`}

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
function projStats(){
 const load=PRES.load,Q2=new Map();let vd=0,loads=0,tt=0,noFit=0;
 PRES.rows.forEach(r=>ALC(r).forEach(a=>{const c=a.c,s=sched(a.t,oneWayMin(c.rt),c.rt.fer.length,load);tt+=a.t;loads+=s.loads;if(isFinite(s.vd))vd+=s.vd;else noFit++;
  const o=Q2.get(c.q.id)||{q:c.q,t:0,loads:0,vd:0,cyc:s.cyc,trips:s.trips,km:c.rt.road};o.t+=a.t;o.loads+=s.loads;o.vd+=isFinite(s.vd)?s.vd:0;Q2.set(c.q.id,o)}));
 return{vd,loads,tt,noFit,byQ:[...Q2.values()].sort((a,b)=>b.t-a.t)}}
function v2ProjSummary(){if(!PRES||!PRES.rows.some(r=>r.pick))return"";
 const S=projStats(),N=Math.max(1,Math.round(pf(PJ.trucks,S2.N))),D=pf(PJ.days,null);
 return`<div class="v2rows"><div class="v2row"><span class="v2k">Vedu</span><span>${big(S.loads)} koormat · ${n1(S.vd)} veokipäeva · ${N} veokiga ~<b>${fmtDays(S.vd/N)}</b>${D>0?` · ${n1(D)} tööpäevaga valmimiseks on vaja <b>${Math.ceil(S.vd/D)} veokit</b>`:""}${S.noFit?` <span class="pill warn">${S.noFit} veol ei mahu ring tööpäeva</span>`:""}</span></div></div>`}
function v2ProjExtra(){if(!PRES||!PRES.rows.some(r=>r.pick))return"";const S=projStats();let h="";
 if(PJ.opt==="cap"&&V2CAP.length)h+=`<details class="v2det" open><summary>Mahtude kasutus (registri kaevandatav varu ja ${n1(pf(PJ.dur,12))} kuu aastamäär)</summary><div class="tbl"><table><thead><tr><th>Karjäär</th><th>Materjal</th><th class="km">Projektis t</th><th class="km">Võimalik t</th><th class="km">Kasutus</th></tr></thead><tbody>
  ${V2CAP.map(i=>`<tr><td>${esc(i.q.nimi)}</td><td>${esc(i.cl||"andmed puuduvad")}</td><td class="km">${big(i.used)}</td><td class="km">${i.cap==null?"teadmata":big(i.cap)}</td><td class="km">${i.cap?Math.round(i.used/i.cap*100)+"%":"–"}</td></tr>`).join("")}</tbody></table></div>
  <p class="hint">Karjäärid, mille kohta registris andmeid pole (nt Läti), saavad piiramatu mahu. Mahud on maa sees oleva varu järgi, mitte laoseis.</p></details>`;
 h+=`<details class="v2det"><summary>Veograafik karjääride kaupa</summary><div class="tbl"><table><thead><tr><th>Karjäär</th><th class="km">t</th><th class="km">tee km</th><th class="km">koormaid</th><th class="km">ring min</th><th class="km">reise / veok / päev</th><th class="km">veokipäevi</th></tr></thead><tbody>
  ${S.byQ.map(o=>`<tr><td>${esc(o.q.nimi)}</td><td class="km">${big(o.t)}</td><td class="km">${fmtKm(o.km)}</td><td class="km">${big(o.loads)}</td><td class="km">${Math.round(o.cyc)}</td><td class="km">${o.trips||"–"}</td><td class="km">${n1(o.vd)}</td></tr>`).join("")}</tbody></table></div>
  <p class="hint">Ring = sõit karjääri ja tagasi + laadimine ja mahalaadimine (${n1(S2.T0)} min)${PRES.rows.some(r=>ALC(r).some(a=>a.c.rt.fer.length))?` + praami ootus ${n1(S2.fw)} min suunas`:""}; tööpäev ${n1(S2.H)} h (muuda „Veograafiku seadetes“).</p></details>`;
 return h}
function v2PanelFields(){return`<div class="two"><label class="f"><span class="lbl">Tarneperiood, kuud</span><input type="text" inputmode="decimal" data-pj="dur" value="${esc(PJ.dur??12)}"><span class="hint">mahtude jaotuses: aastamäär × periood</span></label>
 <label class="f"><span class="lbl">Veokeid / tähtaeg tööpäevades</span><span class="pg2"><input type="text" inputmode="decimal" data-pj="trucks" value="${esc(PJ.trucks??"")}" placeholder="${S2.N}"><input type="text" inputmode="decimal" data-pj="days" value="${esc(PJ.days??"")}" placeholder="tähtaeg"></span></label></div>`}

/* ---------- Exceli lisaleht ---------- */
function v2Xlsx(wb,head,F){
 const ws=wb.addWorksheet("Jaotus ja vedu",{views:[{state:"frozen",ySplit:1}]});
 ws.columns=[{header:"Lõik",width:20},{header:"Kiht",width:6},{header:"Materjal",width:30},{header:"Karjäär",width:30},{header:"Müüja",width:24},{header:"Kogus t",width:10},{header:"Kokku €/t",width:11},{header:"Summa €",width:12},{header:"Tee km",width:9},{header:"Koormaid",width:10},{header:"Ring min",width:9},{header:"Veokipäevi",width:11}];
 head(ws.getRow(1));let i=0;
 PRES.rows.forEach(r=>ALC(r).forEach(a=>{const c=a.c,s=sched(a.t,oneWayMin(c.rt),c.rt.fer.length,PRES.load);
  const row=ws.addRow([r.s.nimi,r.li+1,matName(r.L),c.q.nimi,c.best.o,a.t,c.total,c.total*a.t,c.rt.road,s.loads,Math.round(s.cyc),isFinite(s.vd)?s.vd:null]);
  [[6,F.INT],[7,F.EUR],[8,F.EUR0],[9,"0.0"],[10,F.INT],[12,"0.0"]].forEach(([j,f])=>row.getCell(j).numFmt=f);if(i++%2)row.eachCell({includeEmpty:true},x=>x.fill={type:"pattern",pattern:"solid",fgColor:{argb:F.ZEBRA}})}));
 const S=projStats(),N=Math.max(1,Math.round(pf(PJ.trucks,S2.N))),t=ws.rowCount+2;
 [["Veokipäevi kokku",S.vd,"0.0"],[`Tööpäevi ${N} veokiga`,S.vd/N,"0.0"],["Tööpäev h / laadimine min",`${S2.H} / ${S2.T0}`,null]]
  .forEach(([k,v,f],j)=>{const r=ws.getRow(t+j);r.getCell(1).value=k;r.getCell(1).font={bold:true};r.getCell(4).value=v;if(f)r.getCell(4).numFmt=f})}

/* ---------- käivitus ---------- */
(function lisadInit(){s2Bind();pjPanel();if(MODE==="proj")pjRun();else run()})();
