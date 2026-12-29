/* ================= KARJÄÄRIOTSIJA 1.0 – sõiduaeg ja veograafik päris liikluse järgi =================
   Sõiduajad tulevad Google'i teenusest Routes API (sama võti mis Google'i kaardil, js/google.js):
   - praegune aeg valitud karjäärist objektile, uueneb iga 5 minuti järel, kuni leht on ees;
   - tüüpiline aeg nädalapäeva ja kellaaja järgi mõlemas suunas, selle järgi arvutatakse veograafik.
   Google arvestab sõiduautoga, sest veoki teekonda ta Eestis ei paku. Veoki aeg = tööriista veokiaeg + ummiku lisaaeg
   (võrreldes kolmapäeva keskpäevaga), aga mitte vähem kui Google'i aeg.
   Google'i tingimuste järgi vastuseid ei salvestata: need on ainult avatud lehe mälus, ei lähe brauseri mällu, linki ega Excelisse.
   Laetakse pärast lisad.js ja google.js. */
const LKU="https://routes.googleapis.com/directions/v2:computeRoutes",LKFREE=5000,LKB="3:720";
const LKD=["","E","T","K","N","R","L","P"],LKDN=["","esmaspäeval","teisipäeval","kolmapäeval","neljapäeval","reedel","laupäeval","pühapäeval"];
const LK=new Map();let LKERR="",LKDIR="o",LKSTART="",LKACT=Date.now(),LKT=null,LKRUN=null,LKOPEN=false;
function lkOn(){return!!(window.LOCAL&&gKey())}
/* veebilehe ühise võtmega küsitakse sõiduaega alles siis, kui kasutaja on seda ise soovinud */
const lkAuto=()=>{if(gOwn())return true;try{return localStorage.getItem("k1glk")==="1"}catch(e){return false}};

/* ---------- Eesti aeg, tööpäevad ja riigipühad (päev = UTC kesköö millisekundites) ---------- */
const LKF=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Tallinn",hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
const lkLoc=ms=>{const p={};LKF.formatToParts(ms).forEach(x=>p[x.type]=+x.value);return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)};
const lkUtc=l=>{let t=l-(lkLoc(l)-l);return l-(lkLoc(t)-t)};
const lkIso=t=>new Date(t).toISOString().slice(0,10),lkW=t=>(new Date(t).getUTCDay()+6)%7+1,lkToday=()=>{const l=lkLoc(Date.now());return l-l%864e5};
const lkDt=t=>{const s=lkIso(t),y=s.slice(0,4);return`${LKD[lkW(t)]} ${s.slice(8)}.${s.slice(5,7)}${y===lkIso(lkToday()).slice(0,4)?"":"."+y}`};
function lkEaster(y){const a=y%19,b=y/100|0,c=y%100,d=(19*a+b-(b/4|0)-((b-((b+8)/25|0)+1)/3|0)+15)%30,e=(32+2*(b%4)+2*(c/4|0)-d-c%4)%7,f=d+e-7*((a+11*d+22*e)/451|0)+114;return Date.UTC(y,(f/31|0)-1,f%31+1)}
const lkPuha=t=>["01-01","02-24","05-01","06-23","06-24","08-20","12-24","12-25","12-26"].includes(lkIso(t).slice(5))||[-2,0,49].includes(Math.round((t-lkEaster(new Date(t).getUTCFullYear()))/864e5));
const lkWork=t=>lkW(t)<=S2.W&&(S2.W>6||!lkPuha(t));
const lkStart0=()=>{let t=lkToday();if(lkLoc(Date.now())-t>S2.A*36e5)t+=864e5;while(!lkWork(t))t+=864e5;return t};
const lkStart=()=>{const t=Date.parse(LKSTART+"T00:00:00Z");return t>=lkToday()?t:lkStart0()};
/* tüüpilise nädala päev: lähim selline nädalapäev, mis ei ole riigipüha ega jõuluaeg */
function lkTyD(w){let t=lkToday()+864e5;for(let i=0;i<60;i++,t+=864e5){const m=lkIso(t).slice(5);if(lkW(t)===w&&!lkPuha(t)&&m<"12-23"&&m>"01-02")return t}return t}
const lkMs=(w,m)=>lkUtc(lkTyD(w)+m*6e4);

/* ---------- päringud ja nende loendur ---------- */
const lkMon=()=>new Date(Date.now()-8*36e5).toISOString().slice(0,7);let LKQ={m:lkMon(),n:0};
function lkUsed(add){try{const o=JSON.parse(localStorage.getItem("k1gq")||"null");if(o&&o.m===LKQ.m&&o.n>LKQ.n)LKQ.n=o.n}catch(e){}
 if(LKQ.m!==lkMon())LKQ={m:lkMon(),n:0};if(add){LKQ.n+=add;try{localStorage.setItem("k1gq",JSON.stringify(LKQ))}catch(e){}}return LKQ.n}
const lkPl=(n,a,b)=>n+" "+(n===1?a:b),lkErr=(t,all)=>Object.assign(new Error(t),{all});
/* a -> b; ms = väljumise aeg (puudumisel praegu); path = ka teekonna joon kaardile */
async function lkAsk(a,b,ms,path){const w=p=>({location:{latLng:{latitude:p[0],longitude:p[1]}}}),B={origin:w(a),destination:w(b),travelMode:"DRIVE",routingPreference:"TRAFFIC_AWARE_OPTIMAL"};if(ms)B.departureTime=new Date(ms).toISOString();
 for(let i=0;;i++){let r=null,d=null;
  try{r=await fetch(LKU,{method:"POST",headers:{"Content-Type":"application/json","X-Goog-Api-Key":gKey(),"X-Goog-FieldMask":"routes.duration,routes.distanceMeters"+(path?",routes.polyline.encodedPolyline":"")},body:JSON.stringify(B)});d=await r.json()}catch(e){}
  if(r&&r.ok&&d){lkUsed(1);const x=d.routes&&d.routes[0],s=x?parseFloat(x.duration):NaN;if(!(s>0))throw lkErr("Google ei leidnud selle karjääri ja objekti vahel teekonda.");
   return{s,km:(x.distanceMeters||0)/1000,path:path&&x.polyline?lkLine(x.polyline.encodedPolyline||""):null}}
  if(i<1&&(!r||r.status>=500)){await new Promise(z=>setTimeout(z,600));continue}
  throw lkErr(gWhy(d&&d.error,r?r.status:0,"Routes API"),true)}}
function lkLine(s){const P=[];let i=0,y=0,x=0;const n=()=>{let r=0,h=0,b;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<h;h+=5}while(b>=32);return r&1?~(r>>1):r>>1};while(i<s.length){y+=n();x+=n();P.push([y/1e5,x/1e5])}return P}
async function lkPool(L,f){const q=[...L];let bad=null;await Promise.all([1,2,3,4,5,6,7,8].map(async()=>{while(q.length&&!bad)try{await f(q.shift())}catch(e){bad=bad||e}}));if(bad)throw bad}

/* ---------- karjääri ja objekti paar ----------
   S[suund]["päev:minut"] = Google'i sõiduaeg sekundites; suund o = karjäärist objektile, r = tagasi */
function lkPair(q,p){const k=q.id+"|"+p[0].toFixed(4)+","+p[1].toFixed(4);let x=LK.get(k);
 if(!x)LK.set(k,x={q:NETD&&q.nn>=0?nc(q.nn):[q.lat,q.lon],p:[p[0],p[1]],S:{o:{},r:{}},eta:null,typ:"",flat:false,run:null,err:"",ask:0});return x}
const lkCur=()=>{const r=MODE==="one"&&target?res[sel]:null;return r&&(NETD||NETERR)?{r,p:lkPair(r.q,[target.lat,target.lon])}:null};
const lkCfg=()=>[S2.A,S2.H,S2.W].join("|");
/* väljumise ajad, mille kohta küsitakse: tööpäeva algus ja lõpp, tipptunnid tihedamalt, keskpäev */
function lkGrid(){const A=Math.round(S2.A*60),E=A+Math.round(Math.min(S2.H,24)*60),C=[420,480,540,720,900,960,1020,1080],g=[A,...C,...C.map(m=>m+1440)].filter((m,i)=>!i||m>=A+20&&m<=E-20);g.push(E);
 for(let i=1;i<g.length;i++)if(g[i]-g[i-1]>300)g.splice(i,0,Math.round((g[i]+g[i-1])/60)*30);return g}
/* proov: esmaspäeva hommik (8:00) ja reede õhtupoolik (16:00) või neile lähim aeg tööpäeva sees, ka öises vahetuses;
   kui need ei erine keskpäevast, ei ole ülejäänud aegu vaja küsida */
function lkTest(){const g=lkGrid(),d=(m,h)=>{const x=Math.abs(m-h)%1440;return Math.min(x,1440-x)},c=h=>g.reduce((a,b)=>d(b,h)<d(a,h)?b:a);return[[1,c(480)],[5,c(960)]]}
/* nädalapäeva nimi; üle südaöö kestva tööpäeva hommik on juba järgmine päev */
const lkDn=(w,m)=>LKDN[(w-1+(m>=1440?1:0))%7+1];
function lkMiss(p,full){const L=[["o",3,720],["r",3,720]];lkTest().forEach(([w,m])=>L.push(["o",w,m],["r",w,m]));
 if(full)for(let w=1;w<=S2.W;w++)lkGrid().forEach(m=>L.push(["o",w,m],["r",w,m]));
 return[...new Map(L.map(x=>[x.join(),x])).values()].filter(([k,w,m])=>p.S[k][w+":"+m]==null)}
async function lkTyp(p,full,step){
 const go=async L=>{p.run.N+=L.length;step&&step();await lkPool(L,async([k,w,m])=>{p.S[k][w+":"+m]=(await lkAsk(k==="o"?p.q:p.p,k==="o"?p.p:p.q,lkMs(w,m))).s;p.run.n++;step&&step()})};
 p.run={n:0,N:0};p.err="";p.ask=0;
 try{await go(lkMiss(p));
  const add=(k,w,m)=>(p.S[k][w+":"+m]-p.S[k][LKB])/60,slow=lkTest().some(([w,m])=>["o","r"].some(k=>add(k,w,m)>=Math.max(2,.04*p.S[k][LKB]/60)));
  if(full||slow)await go(lkMiss(p,true));p.flat=!full&&!slow;p.typ=lkCfg()}
 catch(e){if(e.all)LKERR=e.message;else p.err=e.message}
 p.run=null}
/* Google'i aeg minutites antud päeval ja väljumise ajal: küsitud aegade vahel sirgjooneline */
function lkG(p,k,w,m){const S=p.S[k],g=lkGrid().filter(x=>S[w+":"+x]!=null);if(!g.length)return S[LKB]/60;
 let i=0;while(i<g.length&&g[i]<m)i++;const v=j=>S[w+":"+g[j]]/60;if(!i)return v(0);if(i===g.length)return v(i-1);const f=(m-g[i-1])/(g[i]-g[i-1]);return v(i-1)+(v(i)-v(i-1))*f}
const lkTruck=(g,b,tv)=>Math.max(g,tv+Math.max(0,g-b));
/* veoki sõiduaeg; tv = tööriista veokiaeg ilma ummikuteta */
const lkTime=(p,tv,k,w,m)=>{const b=p.S[k][LKB]/60;return lkTruck(p.flat?b:lkG(p,k,w,m),b,tv)};

/* ---------- veograafik ---------- */
/* ühe veoki tööpäev: laadimine, sõit objektile, mahalaadimine, sõit tagasi; loeb ainult ring, mis mahub tööpäeva.
   del = koormate objektile jõudmise ajad, cyc = ringide pikkused minutites */
function lkDay(p,tv,w){const A=S2.A*60,E=A+S2.H*60,h=S2.T0/2,del=[],cyc=[];let t=A,one=0;
 for(let i=0;i<300;i++){const a=t+h,b=a+lkTime(p,tv,"o",w,a),c=b+h,d=c+lkTime(p,tv,"r",w,c);if(!i)one=d-t;if(d>E+1e-6||d<=t)break;del.push(b);cyc.push(d-t);t=d}
 return{n:del.length,del,cyc,one}}
/* reisid nädalapäevade kaupa; null, kui selle paari kohta tüüpilist liiklust ei ole küsitud */
function lkTrips(q,pt,rt){if(!lkOn()||!(NETD||NETERR))return null;const p=lkPair(q,pt);if(!p.typ||p.typ!==lkCfg())return null;
 const d=[null],tv=oneWayMin(rt);for(let w=1;w<=S2.W;w++)d.push(lkDay(p,tv,w));const D=d.slice(1),C=D.flatMap(x=>x.cyc.length?x.cyc:[x.one]),n=D.map(x=>x.n);
 return{p,d,avg:n.reduce((a,b)=>a+b,0)/n.length,t0:Math.min(...n),t1:Math.max(...n),c0:Math.min(...C),c1:Math.max(...C)}}
const lkR=(a,b)=>Math.round(a)===Math.round(b)?String(Math.round(a)):`${Math.round(a)}–${Math.round(b)}`;
function lkPlan(q,pt,rt,loads,N){const T=lkTrips(q,pt,rt);if(!T||!T.t1)return T?{T}:null;
 let left=loads,n=0,first=null,end=null;for(let t=lkStart(),i=0;i<9000&&left>0;i++,t+=864e5){if(!lkWork(t))continue;if(first==null)first=t;n++;const d=T.d[lkW(t)],cap=d.n*N;if(left<=cap){end={t,m:d.del[Math.ceil(left/N)-1]};left=0}else left-=cap}
 return{T,loads,N,n,first,end}}
/* rida „Vedu“ tulemuses */
function lkVedu(P){const T=P.T;if(!T.t1)return`üks ring (~${n1(T.c0/60)} h) ei mahu ${n1(S2.H)}-tunnisesse tööpäeva`;
 return`<b>${big(P.loads)} koormat</b> · ring ${lkR(T.c0,T.c1)} min, ${lkR(T.t0,T.t1)} reisi veoki kohta päevas · ${P.N} veokiga <b>${lkPl(P.n,"tööpäev","tööpäeva")}</b>: algus ${lkDt(P.first)} kell ${hm(S2.A*60)}, viimane koorem kohal ${P.end?`${lkDt(P.end.t+(P.end.m>=1440?864e5:0))} kell ${hm(P.end.m)}`:"–"}`}
/* n-is tööpäev alates algusest */
const lkNth=n=>{let t=lkStart();for(;;t+=864e5)if(lkWork(t)&&--n<=0)return t};

/* ---------- praegune sõiduaeg ---------- */
function lkEtaV(p,rt){if(!p.eta||p.S.o[LKB]==null)return null;const g=p.eta.s/60,b=p.S.o[LKB]/60,min=lkTruck(g,b,oneWayMin(rt));return{min,add:Math.max(0,g-b),at:hm((lkLoc(Date.now())%864e5)/6e4+min)}}
async function lkEta(p){if(p.eb)return;p.eb=1;p.err="";lkPaint(p,1);
 try{const [e]=await Promise.all([lkAsk(p.q,p.p,0,1),p.S.o[LKB]==null?lkAsk(p.q,p.p,lkMs(3,720)).then(x=>{p.S.o[LKB]=x.s}):0]);p.eta={t:Date.now(),s:e.s,km:e.km,path:e.path}}
 catch(e){if(e.all)LKERR=e.message;else p.err=e.message}
 p.eb=0;lkPaint(p,1);if(baseName==="google"&&lkCur()&&lkCur().p===p)draw()}
/* Google'i enda teekond valitud karjäärist objektile, joonistatakse Google'i kaardile */
function lkPath(q){const c=lkCur();return lkOn()&&c&&c.r.q===q&&c.p.eta?c.p.eta.path:null}
/* kutsutakse pärast tulemuse joonistamist ja vaate vahetust */
function lkSee(){clearTimeout(LKT);lkBar();if(!lkOn()||!lkAuto()||LKERR)return;
 LKT=setTimeout(()=>{const c=lkCur();if(!c||document.hidden||NAR.matches&&VW==="otsing"||Date.now()-LKACT>9e5||lkUsed()>=LKFREE)return;if(!c.p.err&&(!c.p.eta||Date.now()-c.p.eta.t>3e5))lkEta(c.p)},800)}

/* ---------- vaade ---------- */
const lkDateI=()=>`<input type="date" data-lkdate aria-label="Töö algus" value="${lkIso(lkStart())}" min="${lkIso(lkToday())}">`;
const lkBtn=(k,t,c)=>`<button type="button" class="${c||"linkbtn"}" data-lk="${k}">${t}</button>`;
function lkEtaH(p,r){
 if(LKERR)return`<span class="perr">${esc(LKERR)}</span> ${lkBtn("again","Proovi uuesti")}`;
 const v=lkEtaV(p,r.rt),km=p.eta?p.eta.km:0;
 if(!v)return p.err?`<span class="perr">${esc(p.err)}</span> ${lkBtn("eta","Proovi uuesti")}`:p.eb?"Küsin praegust sõiduaega…":lkBtn("eta","Näita sõiduaega praeguse liiklusega");
 return`Praegu väljudes kohal kell <b>${v.at}</b>, sõit <b>${Math.round(v.min)} min</b>${v.add>=1?` (ummik lisab ${Math.round(v.add)} min)`:" (ummikut ei ole)"}${km>1&&Math.abs(km-r.rt.road)>Math.max(1,r.rt.road*.1)?`, Google'i teekond ${fmtKm(km)} km`:""}${p.eb?"":` ${lkBtn("eta","Uuenda")}`}`}
function lkTypH(p,r){if(LKERR)return"";const cfg=p.typ===lkCfg(),free=`Google'i päringuid sel kuul siit brauserist ${big(lkUsed())}, tasuta on ${big(LKFREE)}`;
 if(p.run)return`<span class="hint" role="status">Küsin tüüpilisi sõiduaegu eri päevadel ja kellaaegadel: ${p.run.n}/${p.run.N}</span>`;
 if(p.ask)return`<span class="hint">Selleks on vaja kuni ${p.ask} päringut ja tasuta maht (${big(LKFREE)} kuus) saab täis: kasutatud on ${big(lkUsed())}. Üle selle küsib Google 1000 päringu eest 10 dollarit.</span> ${lkBtn(p.askf?"fullok":"typok","Arvuta ikkagi")}`;
 if(!cfg){const n=lkMiss(p,true).length;return`${lkBtn("typ",p.typ?"Arvuta veograafik uue tööaja järgi":"Arvuta veograafik tüüpilise liikluse järgi","btn ghost")}<span class="hint">Kuni ${n} päringut. ${free}.</span>`}
 const date=`<label class="lkdt">Töö algus ${lkDateI()}</label>`;
 if(p.flat){const m=Math.max(0,...lkTest().flatMap(([w,x])=>["o","r"].map(k=>(p.S[k][w+":"+x]-p.S[k][LKB])/60))),n=lkMiss(p,true).length;
  return`<div class="lkc">${date}</div><p class="hint">Tüüpiline liiklus seda teekonda oluliselt ei pikenda: ${lkTest().map(([w,x])=>`${lkDn(w,x)} kell ${hm(x)}`).join(" ja ")} on lisa ${m<1?"alla 1 min":`kuni ${Math.round(m)} min`}. ${lkBtn("full",`Küsi siiski kõik päevad ja kellaajad (${n} päringut)`)}</p>`}
 const tv=oneWayMin(r.rt),g=lkGrid(),W=Array.from({length:S2.W},(_,i)=>i+1),k=LKDIR,b=p.S[k][LKB]/60,V=g.map(m=>W.map(w=>({w,m,t:lkTime(p,tv,k,w,m),d:Math.max(0,lkG(p,k,w,m)-b)}))),F=V.flat(),lo=F.reduce((x,y)=>y.t<x.t-1e-6?y:x),hi=F.reduce((x,y)=>y.t>x.t+1e-6?y:x),T=lkTrips(r.q,p.p,r.rt),sg=(x,t)=>`<button type="button" data-lkd="${x}" aria-pressed="${k===x}">${t}</button>`;
 return`<div class="lkc"><span class="seg" role="group" aria-label="Suund">${sg("o","Objektile")}${sg("r","Tagasi")}</span>${date}</div>
 <table class="lkt"><caption class="hint">Veoki sõiduaeg minutites väljumise päeva ja kellaaja järgi</caption><thead><tr><th>Kell</th>${W.map(w=>`<th>${LKD[w]}</th>`).join("")}</tr></thead>
 <tbody>${V.map((R,i)=>`<tr><th>${hm(g[i])}</th>${R.map(x=>`<td style="--p:${Math.round(Math.min(70,x.d/b*220))}%" title="${lkDn(x.w,x.m)} kell ${hm(x.m)} väljudes kohal kell ${hm(x.m+x.t)}">${Math.round(x.t)}</td>`).join("")}</tr>`).join("")}</tbody>
 <tfoot><tr><th>Reise</th>${W.map(w=>`<td>${T.d[w].n}</td>`).join("")}</tr></tfoot></table>
 <p class="hint">${hi.t-lo.t>=1?`Kiireim on ${lkDn(lo.w,lo.m)} kell ${hm(lo.m)} (${Math.round(lo.t)} min), aeglaseim ${lkDn(hi.w,hi.m)} kell ${hm(hi.m)} (${Math.round(hi.t)} min). `:""}Reise = mitu ringi veok sel päeval jõuab. Google arvestab sõiduautoga, veoki ajaks on võetud ${Math.round(tv)} min ja ummiku lisaaeg. ${free}.</p>`}
function lkBox(r){if(!lkOn()||!(NETD||NETERR))return"";const p=lkPair(r.q,[target.lat,target.lon]);
 return`<div class="lk"><div class="lkh"><span id="lkEta">${lkEtaH(p,r)}</span><span class="gm" translate="no">Google Maps</span></div><div id="lkTyp">${lkTypH(p,r)}</div></div>`}
/* sama aeg Google'i kaardi reas */
function lkBar(){const g=$("gEta"),c=lkOn()&&!LKERR?lkCur():null,v=c?lkEtaV(c.p,c.r.rt):null;if(g)g.textContent=v?`Praegu ${Math.round(v.min)} min, kohal kell ${v.at}`:""}
/* uuendab ainult oma ridu, et pooleli hinna sisestus tulemuses alles jääks; eta=1: ainult praegune aeg */
function lkPaint(p,eta){const c=lkCur(),e=$("lkEta");lkBar();
 if(!c||!e||p&&c.p!==p)return;e.innerHTML=lkEtaH(c.p,c.r);if(!eta||LKERR){$("lkTyp").innerHTML=lkTypH(c.p,c.r);lkVeduP(c)}if(window.tUpd)tUpd()}
function lkVeduP(c){const e=$("lkVedu"),q=num("qty",0);if(e&&q>0){e.innerHTML=v2Vedu(c.r,q);const l=$("ldRow");if(l)l.innerHTML=v2Fleet(c.r,q)}}
/* veograafiku seadetes: võtme lisamine või päringute arv */
function lkSet(){const b=$("lkSet"),on=lkOn();$("s2T").hidden=!on;b.hidden=!window.LOCAL;
 b.innerHTML=on?`Sõiduaeg ja veograafik liikluse järgi: Google'i päringuid sel kuul siit brauserist ${big(lkUsed())}, tasuta on ${big(LKFREE)}.`:`Sõiduaeg ja veograafik päris liikluse järgi vajab Google'i võtit. ${lkBtn("key","Lisa võti")}`}
/* võti lisati, vahetati või eemaldati */
function lkKey(){LKERR="";LK.clear();lkSet();if(MODE==="proj"){if(PRES)pjRender()}else render()}

/* ---------- projekt ---------- */
/* kokkuvõtte rida: töö algus ja valmimine; days = tööpäevi kokku */
const lkPjD=days=>`valmis umbes <b>${lkDt(lkNth(Math.max(1,Math.ceil(days-1e-9))))}</b>, arvestatud tüüpilise liiklusega`;
/* kokkuvõttest veograafiku juurde, kus on arvutamise nupp ja päringute arv */
function lkPjL(){return lkOn()&&(NETD||NETERR)&&!LKRUN?` · ${lkBtn("projbox","Arvesta tüüpilise liiklusega")}`:""}
const lkPjRow=days=>`<div class="v2row"><span class="v2k">Algus</span><span class="lkpd">${lkDateI()}<span id="lkPjD">${lkPjD(days)}</span></span></div>`;
const lkPairs=()=>{const M=new Map();if(PRES)PRES.rows.forEach(r=>ALC(r).forEach(a=>{const p=lkPair(a.c.q,r.mid);M.set(p,a.c)}));return[...M.keys()]};
function lkProj(){if(!lkOn()||!(NETD||NETERR))return"";const P=lkPairs(),L=P.filter(p=>p.typ!==lkCfg()),n=L.reduce((s,p)=>s+lkMiss(p,true).length,0),use=`Google'i päringuid sel kuul siit brauserist ${big(lkUsed())}, tasuta on ${big(LKFREE)}.`;
 const gm='<span class="gm" translate="no">Google Maps</span>';
 if(LKERR)return`<div class="lk"><div class="lkh"><span class="perr">${esc(LKERR)}</span>${gm}</div>${lkBtn("again","Proovi uuesti")}</div>`;
 if(LKRUN)return`<div class="lk"><div class="lkh"><span class="hint" id="lkPj" role="status">Küsin tüüpilisi sõiduaegu…</span>${gm}</div></div>`;
 if(!L.length)return`<div class="lk"><div class="lkh"><span class="hint">Ringid ja reisid on arvutatud tüüpilise liikluse järgi (tööpäev algab kell ${hm(S2.A*60)}, päevade erinevus vahemikuna). Google arvestab sõiduautoga, veoki ajale on liidetud ummiku lisaaeg. ${use}</span>${gm}</div></div>`;
 const e=P.find(p=>p.err),over=lkUsed()+n>LKFREE;
 return`<div class="lk"><div class="lkh"><span>${lkBtn("proj",over?"Arvuta ikkagi":"Arvuta tüüpilise liikluse järgi","btn ghost")}</span>${gm}</div>${e?`<span class="perr">${esc(e.err)}</span>`:""}<span class="hint">${lkPl(L.length,"teekond","teekonda")}, kuni ${big(n)} päringut. ${use}${over?" Tasuta maht saab täis, üle selle küsib Google 1000 päringu eest 10 dollarit.":""}</span></div>`}
async function lkProjRun(){if(LKRUN)return;LKOPEN=true;LKRUN={};const L=lkPairs().filter(p=>p.typ!==lkCfg());pjRender();
 let i=0;for(const p of L){i++;await lkTyp(p,false,()=>{const e=$("lkPj");if(e&&p.run)e.textContent=`Küsin tüüpilisi sõiduaegu: teekond ${i}/${L.length}, ${p.run.n}/${p.run.N}`});if(LKERR)break}
 LKRUN=null;if(MODE==="proj"&&PRES)pjRender();lkSet()}

/* ---------- käivitus ---------- */
async function lkGo(full,ok){const c=lkCur();if(!c||c.p.run)return;const p=c.p,n=lkMiss(p,true).length;if(!ok&&lkUsed()+n>LKFREE){p.ask=n;p.askf=full;lkPaint(p);return}
 await lkTyp(p,full,()=>{const x=lkCur();if(x&&x.p===p&&$("lkTyp"))$("lkTyp").innerHTML=lkTypH(p,x.r)});lkPaint(p);lkSet()}
(function lkInit(){
 document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-lk],[data-lkd]");if(!b)return;e.preventDefault();
  if(b.dataset.lkd){LKDIR=b.dataset.lkd;const c=lkCur();if(c)$("lkTyp").innerHTML=lkTypH(c.p,c.r);return}
  const k=b.dataset.lk,c=lkCur();
  if(k==="key"){if(NAR.matches)vwGo("kaart");gBox();const x=$("gBox");if(!NAR.matches)x.scrollIntoView({block:"nearest"})}
  else if(k==="again"){LKERR="";if(MODE==="proj")pjRender();else{render();if(c)lkEta(c.p)}}
  else if(k==="eta"){try{localStorage.setItem("k1glk","1")}catch(x){}if(c)lkEta(c.p)}
  else if(k==="projbox"){LKOPEN=true;const x=document.querySelector("#pout .lk"),d=x&&x.closest("details");if(d){d.open=true;x.scrollIntoView({block:"center"})}}
  else if(k==="proj")lkProjRun();else lkGo(k.startsWith("full"),k.endsWith("ok"))});
 document.addEventListener("change",e=>{if(e.target.dataset.lkdate==null)return;LKSTART=e.target.value;const c=lkCur(),d=$("lkPjD");if(c)lkVeduP(c);else if(d&&PRES)d.innerHTML=lkPjD(projStats().vd/pjTrucks())});
 ["pointerdown","pointermove","keydown","scroll"].forEach(t=>addEventListener(t,()=>{const old=Date.now()-LKACT>9e5;LKACT=Date.now();if(old)lkSee()},{passive:true,capture:true}));
 document.addEventListener("visibilitychange",()=>{if(!document.hidden){LKACT=Date.now();lkPaint(null,1);lkSee()}});
 /* kohalejõudmise kellaaeg liigub ajaga kaasa; vananenud sõiduaeg küsitakse uuesti */
 setInterval(()=>{if(document.hidden||!lkOn())return;const c=lkCur();if(c&&c.p.eta){lkPaint(c.p,1);lkSee()}},20000);
 lkSet();if(lkOn())lkKey()})();
