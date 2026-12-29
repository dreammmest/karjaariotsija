/* ================= KARJÄÄRIOTSIJA 1.0 – riigi- ja KOV teede materjalinõuded projektis =================
   Lõigule valitakse tee liik ja liiklus (Tallinnas koormusklass), siit tulevad iga kihi nõuded. Vaikimisi nõudeid ei kontrollita.
   Tee numbri ja kilomeetrite järgi täidab lõigu avalik teeregister: punktid, pikkus, katte laius ja liiklussagedus.
   Tööriist kontrollib LA-klassi, kihi paksust ja fraktsiooni; ülejäänud omadusi andmebaasis ei ole, need on tabelis ja Excelis kirjas,
   et neid saaks müüja toimivusdeklaratsioonist kontrollida.
   Arvud on võetud allpool nimetatud dokumentidest seisuga NQD. Kui mõni neist muutub, paranda tabelid ja kuupäevad siin.
   Laetakse pärast lisad.js ja enne telefon.js; app.js kutsub siinseid funktsioone, kui need olemas on. */
const NQD="29.12.2026",TAF="https://www.transpordiamet.ee/sites/default/files/documents/";
/* [nimi, liik ja redaktsioon, aadress, lühinimi] */
const NQS={
 M101:["Tee ehitamise kvaliteedi nõuded","määrus nr 101, redaktsioon 29.11.2024","https://www.riigiteataja.ee/akt/126112024003","määrus nr 101"],
 KKEJ:["Killustikust katendikihtide ehitamine","Transpordiameti juhend KT_025_J8_r2, 09.12.2026",TAF+"2026-12/KT_025_J8_r2_Killustikust%20katendikihtide%20ehitamine.pdf","KT_025_J8_r2"],
 DREEN:["Muldkeha ja dreenkihi juhise lisa 1","Transpordiamet, 10.06.2024",TAF+"2024-06/Lisa_1_Muldkeha%20ja%20dreenkihi%20projekteerimise%2C%20ehitamise%20ja%20remondi%20juhis%20dreenivuse%20tagamise%20lisa%201.pdf","dreenkihi juhise lisa 1"],
 KAT:["Elastsete teekatendite projekteerimine, tabel 24","Transpordiameti juhend KT_025_J21_r3, 16.03.2026",TAF+"2026-03/KT_025_J21_r3_Elastsete%20teekatendite%20projekteerimine.pdf","KT_025_J21_r3"],
 TLN:["Tallinna tänavate projekteerimise ja ehitamise nõuded","Tallinna Linnavalitsuse määrus nr 35, 05.08.2025","https://www.riigiteataja.ee/akt/412082025002","Tallinna määrus nr 35"]};

/* ---------- nõuete tabelid: [purustatud terad, suurim LA, külmakindlus, plaatsustegur, peenosised, terastikuline koostis] ---------- */
const nqA=["C90/3",30,"F4"],nqB=["C50/10",35,"F4"],nqG="GC80/20",nqO="OC85, GA või GO";
/* KT_025_J8_r2 tabel 1 (fraktsioneeritud ja ridakillustik) ja tabel 2 (sidumata segud, mille d = 0); võti on tabeli rida.
   Tabelis 2 on 0/63 segu peenosiste piir UF5 asemel UF3. */
const NQ1={1:["C90/3",30,"FNaCl4","FI20","f2",nqG],2:[...nqA,"FI20","f4",nqG],3:[...nqA,"FI20","f4",nqG],4:[...nqA,"FI20","f4",nqG],5:[...nqB,"FI35","f4",nqG],6:[...nqB,"FI35","f4",nqG],7:["C50/30",40,"F8","FI35","f4",nqG]};
const NQ2={1:["C90/3",30,"FNaCl4","FI25","UF7",nqO],2:[...nqA,"FI25","UF5",nqO],3:[...nqA,"FI25","UF5",nqO],4:[...nqA,"FI25","UF5",nqO],5:[...nqB,"FI25","UF5",nqO],6:[...nqB,"FI35","UF5",nqO],7:["C50/30",40,"F4","FI35","UF5","OC85, GA, GB, GC, GO, GP või GE"]};
/* Tallinna määruse tabel 8 (fraktsioneeritud killustik) ja tabel 9 (sidumata segud); võti on koormusklasside veerg */
const NQT1={A:[...nqA,"FI20","f2",nqG],D:[...nqA,"FI20","f4",nqG],E:[...nqB,"FI35","f4",nqG]},NQT2={A:[...nqA,"FI20","","OC85"],D:[...nqA,"FI20","","OC85"],E:[...nqB,"FI35","","OC85"]};
/* liiklus: [tunnus, nimi, aluse ülakihi või ainsa kihi tabelirida, alakihi tabelirida]; Tallinnas [koormusklass, nimi, tabeli veerg] */
const NQK=[["kl","Kergliiklustee, sõiduautode parkla",7,7]],NQV=[["3000","500–3000",6,6],["6000","3000–6000",4,5],["6001","6000 ja rohkem, Evaj kuni 300 MPa",3,3],["6002","6000 ja rohkem, Evaj üle 300 MPa",1,2]];
const NQC={R:[...NQK,["500","alla 500",7,7],...NQV],K:[...NQK,["200","alla 200",0,0],["500","200–500",7,7],...NQV],
 T:[["A1","A1: üle 30 000 (2+2)","A"],["B2","B2: 10 000–30 000 (2+2), üle 8000 (1+1)","A"],["C3","C3: 2500–8000","A"],["D4","D4: 500–2500","D"],["E5","E5: kuni 500","E"],["F6","F6: kõnnitee, jalgrattatee","E"]]};
const NQN={R:"Riigitee",K:"KOV tee",T:"Tallinna tänav"};
/* kihi otstarve */
const NQR={y:"aluse ülakiht või ainus kiht",a:"aluse alakiht",l:"kiilumiskillustik",k:"kruuskate",p:"tugipeenar",d:"liiva- või dreenkiht",m:"muldkeha täide",x:"muu, nõudeta"};
/* Transpordiameti makseartiklid (Teetööde tehnilised kirjeldused 2019) */
const NQM={y:["40501","Killustikalus","m²"],a:["40501","Killustikalus","m²"],l:["40501","Killustikalus (kiilumine)","m²"],k:["40511","Sidumata segust kate","m²"],p:["44501","Peenarde kindlustamine","m²"],d:["30501","Dreenkiht","m²"],m:["30402","Muldkeha juurdeveetavast pinnasest","m³"]};

/* ---------- lõigu liiklus, kihi otstarve ja nõue ---------- */
const nqC=s=>{const a=s&&NQC[s.nt];return a?a.find(x=>x[0]===s.nk)||null:null};
const nqFr=f=>{const m=String(f||"").replace(/,/g,".").match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);return m?{d:+m[1],D:+m[2]}:null};
const nqCr=L=>[4,5,6].includes(+L.g),nqGr=g=>[2,3,4,5].includes(+g);
/* kihid on nimekirjas ülevalt alla: esimene killustikukiht on aluse ülakiht, järgmised alakihid */
function nqAuto(s,L){const g=+L.g;if(nqCr(L))return s.layers.find(x=>nqCr(x)&&(!x.ot||x.ot==="y"||x.ot==="a"))===L?"y":"a";return g<4?"d":"x"}
const nqRole=(s,L)=>NQR[L.ot]?L.ot:nqAuto(s,L);
/* v = tabelirida, la = suurim lubatud LA, src = [dokument, koht], t = nõue sõnadega, rec = KOV teel soovitus;
   nf = valitud toote fraktsioon, kui kihil fraktsiooni ei ole */
function nqReq(s,L,nf){const c=nqC(s);if(!c)return null;const r=nqRole(s,L),T=s.nt==="T",f=nqFr(L.f||nf),mix=!!f&&f.d===0;let v=null,src,t="";
 if(r==="x")return null;
 if("yal".includes(r)){
  if(T){v=(mix?NQT2:NQT1)[c[2]];src=["TLN",`tabel ${mix?9:8}`]}
  else if(!c[2]){v=["C50/30",40,"","","UF7","GA, GB, GC, GO, GP või GE"];src=["M101","§ 12 lg 6"]}
  else{const n=r==="a"?c[3]:c[2];v=(mix?NQ2:NQ1)[n].slice();if(v[4]==="UF5"&&f.D>=60&&f.D<=65)v[4]="UF3";src=["KKEJ",`tabel ${mix?2:1} rida ${n}`]}}
 else if(r==="k"){v=["C50/30",35,"F4","","",""];t="segu lisa 10 pos 5 või 6";src=["M101","§ 15"]}
 else if(r==="p"){t="segu lisa 10 pos 5 või 6";src=["M101","lisa 10"]}
 else{t="peenosised alla 5%, tihendatult kuni 7%";if(T){t+=", filtratsioon vähemalt 0,5 m ööpäevas";src=["TLN","p 3.2"]}else src=["DREEN",r==="m"?"p 1 ja 3":"p 1"]}
 return{r,v,la:v&&v[1]||0,src,t,rec:s.nt==="K"&&src[0]!=="M101",strict:!!(PJ&&PJ.ns)}}
/* nõude osad; purustatud terade kategooria käib kruusast materjali kohta. noLA = ilma LA-klassita, lu = lühidalt (kihi kaardil, ilma terastikulise koostiseta) */
function nqParts(q,g,noLA,lu){const o=[];if(q.v){const[C,la,F,FI,f,T]=q.v;if(la&&!noLA)o.push("LA"+la);if(C&&nqGr(g))o.push(C);[F,FI,f,lu?"":T].forEach(x=>x&&o.push(x))}if(q.t)o.push(q.t);return o}
const nqSrc=q=>NQS[q.src[0]][3]+", "+q.src[1]+(q.rec?" (soovitus)":"");
/* paksuse ja fraktsiooni kontroll: [märkus, alus] */
function nqNotes(s,L,q){const N=[],h=pf(L.h,0),f=nqFr(L.f),r=q.r,T=s.nt==="T",add=(t,a)=>N.push([t,a]),M="määrus nr 101 ",J="KT_025_J8_r2 p 3.1.6",is=x=>x===32?f.D>=31&&f.D<=32:f.D>=60&&f.D<=65;if(!(h>0))return N;
 if(r==="y"||r==="a"){
  if(h>25)add("Üle 25 cm alus ehitatakse mitme kihina.",T?"Tallinna määrus nr 35, p 3.3":M+"§ 12 lg 3");
  else if(h<10)add("Aluse kiht peab olema 10–25 cm paks.",M+"§ 12 lg 5");
  if(f){
   if(T&&f.d<16)add("Alus ehitatakse fraktsioneeritud killustikust kiiludes, nt 16/32 või 32/63.","Tallinna määrus nr 35, p 3.3");
   else if(h<f.D*.15-1e-9)add(`Fraktsiooni ${L.f} kiht peab olema vähemalt ${n1(Math.ceil(f.D*.15*2-1e-9)/2)} cm paks.`,M+"§ 12 lg 5");
   else if(f.d===0&&s.nt==="K"&&s.nk==="200"){if(f.D<16)add("Suurim tera peab olema vähemalt 16 mm.",M+"§ 12 lg 6")}
   else if(f.d===0&&h>=10&&h<=25){
    if(!is(32)&&!is(63))add("Aluse segu on 0/31,5 või 0/63.",M+"§ 12 lg 3");
    else if(h>=16&&is(32))add("16–25 cm kihis kasutatakse segu 0/63.",M+"§ 12 lg 3");
    else if(h<16&&is(63))add("10–15 cm kihis kasutatakse segu 0/31,5.",M+"§ 12 lg 3")}
   else if(f.d>=4&&h<=25){
    if(f.D<=32&&h>20)add(`Fraktsioon ${L.f} sobib kuni 20 cm kihile.`,J);
    else if(f.d>=31&&h<20)add(`Fraktsioon ${L.f} sobib 20–30 cm kihile.`,J);
    else if(f.d<16&&f.D>32&&h<15)add(`Fraktsioon ${L.f} sobib 15–25 cm kihile.`,J)}}
  if(s.nk==="kl"&&r==="y"&&s.layers.filter(x=>"ya".includes(nqRole(s,x))).reduce((a,x)=>a+pf(x.h,0),0)<20)add("Kergliiklustee killustikalus peab olema 20 cm paks.","KT_025_J8_r2 p 3.1.8")}
 else if(r==="k"||r==="p"){if(r==="k"&&h<(s.kt==="R6"?8:12))add("Kruuskatte ülakiht peab olema vähemalt 12 cm paks.",M+"§ 5 lg 1");
  if(f&&!(f.d===0&&(f.D===16||is(32))))add((r==="k"?"Kruuskatte":"Tugipeenra")+" segu on 0/16 või 0/31,5.",M+"lisa 10")}
 else if(!T&&r==="d"&&(+L.g===6||+L.g===7))add("Paekivimaterjal dreenkihti ei sobi, erandiks on WA24 1 ja filtratsioon vähemalt 2 m ööpäevas.","muldkeha ja dreenkihi juhis p 6.3");
 else if(!T&&r==="m"&&(+L.g===6||+L.g===7))add("Paekivimaterjal sobib muldesse lisanõuetega veeimavusele ja filtratsioonile.","muldkeha ja dreenkihi juhis p 6.3");
 return N}
/* kiilumiskillustik: [fraktsioon, kg/m²] põhifraktsiooni järgi (määrus nr 101 § 12 lg 2, KT_025_J8_r2 p 4.3) */
function nqWedge(s,L,r){const f=nqFr(L.f),u=s.layers[s.layers.indexOf(L)-1];if(!f||!"ya".includes(r)||u&&nqRole(s,u)==="l")return null;return f.d===16&&f.D>=31&&f.D<=32?["4/16",25]:f.d>=31&&f.d<=32&&f.D>=60&&f.D<=65?["8/16",25]:null}

/* ---------- lõigu ja kihi väljad projekti paneelis ---------- */
const TRM=new Map();
function nqSegH(s){const a=NQC[s.nt],c=nqC(s),o=(v,t,x)=>`<option value="${v}"${v===(x||"")?" selected":""}>${esc(t)}</option>`,T=s.nt==="T",
 h=!c?"":s.nt==="K"?s.nk==="200"?"Määruse nr 101 miinimum.":"Määruses nr 101 siin LA-nõuet ei ole, aluseks on Transpordiameti juhend.":c[2]==="A"?"Kõrge pinnasevee korral on nõue LA25 ja FNaCl4.":c[0]==="F6"?"F6 veergu tabelis ei ole, arvestatud on E5 nõuet.":"",
 e=TRM.get(s.id),t=[s.tt,+s.ak?`AKÖL ${big(+s.ak)}`:""].filter(Boolean).join(", ");
 return`<div class="nqs"><div class="pg2"><label><span>Nõuded</span><select data-k="nt">${o("","Ei kontrolli",s.nt)}${Object.entries(NQN).map(([k,n])=>o(k,n,s.nt)).join("")}</select></label>${a?`<label><span>${T?"Koormusklass":"Sõidukit ööpäevas"}</span><select data-k="nk">${o("","Vali…",s.nk)}${a.map(x=>o(x[0],x[1],s.nk)).join("")}</select></label>`:""}</div>
 ${a&&window.LOCAL?`<div class="pg3">${[["tn","Tee nr",T?"7840001":s.nt==="K"?"7970010":"11155"],["k1","Algus km","0,2"],["k2","Lõpp km","0,8"]].map(([k,n,p])=>`<label><span>${n}</span><input type="text" inputmode="${k==="tn"?"numeric":"decimal"}" data-k="${k}" value="${esc(s[k]||"")}" placeholder="nt ${p}"></label>`).join("")}</div>
 <div class="nqtr"><button type="button" class="ghostbtn" data-act="treg">Täida teeregistrist</button><span class="${e?"perr":"hint"}" role="status">${esc(e||t)}</span></div>`:""}
 ${h?`<div class="hint">${h}</div>`:""}${s.kt&&NQF[s.kt]&&c?`<div class="hint nqkt">${nqFillNote(s)}</div>`:""}${c&&PJ.segs.length>1?`<button type="button" class="linkbtn" data-act="nqall">Kasuta samu nõudeid kõigil lõikudel</button>`:""}</div>`}
function nqLayT(s,L){const q=nqReq(s,L);if(!q)return"";const w=nqWedge(s,L,q.r),Lm=segLen(s).Lm,t=w&&Lm?Lm*pf(L.w,0)*w[1]/1000:0;
 return`<div class="nqr">Nõue: ${esc(nqParts(q,L.g,0,1).join(", "))}</div>${nqNotes(s,L,q).map(x=>`<div class="nqn">⚠ ${esc(x[0])}</div>`).join("")}${w?`<div class="nqr">Kiilumiseks lisandub fr ${w[0]}, ${w[1]} kg/m²${t?` (${big(t)} t)`:""}. <button type="button" class="linkbtn" data-act="kiil">Lisa kihina</button></div>`:""}`}
function nqLayH(s,L){if(!nqC(s))return"";const a=nqAuto(s,L);
 return`<select data-k="ot" aria-label="Kihi otstarve"><option value="">Otstarve: ${esc(NQR[a])}</option>${Object.entries(NQR).filter(([k])=>k!==a||L.ot===k).map(([k,n])=>`<option value="${k}"${L.ot===k?" selected":""}>Otstarve: ${esc(n)}</option>`).join("")}</select><div class="nqt">${nqLayT(s,L)}</div>`}
/* teksti sisestamisel uuendatakse ainult nõuete read; L = muudetud kiht */
function nqInp(k,s,sEl,L){if(L){if(k==="h"&&s.kt){delete s.kt;const n=sEl.querySelector(".nqkt");if(n)n.remove()}}
 else if(k==="tn"||k==="k1"||k==="k2"){delete s.ak;delete s.tt;TRM.delete(s.id);const n=sEl.querySelector(".nqtr [role=status]");if(n)n.textContent=""}
 const kt=sEl.querySelector(".nqkt");if(kt&&s.kt)kt.innerHTML=nqFillNote(s);
 if(nqC(s))sEl.querySelectorAll(".player").forEach(e=>{const l=s.layers.find(x=>x.id===e.dataset.l),t=e.querySelector(".nqt");if(l&&t)t.innerHTML=nqLayT(s,l)})}

/* ---------- tüüpkatendid: [nimi, asfalt ja pindamine (tööriist neid ei arvuta), kihid ülevalt alla [otstarve, grupp, fraktsioon, cm, laiendus m], liiklus] ----------
   Kihtide kogupaksused on juhendi tabelist 24 ja Tallinna määruse joonistelt 1, 4–7; jaotus kuni 25 cm kihtideks ja fraktsioonid on valitud samade juhendite järgi. */
const NQF={
 R1:["Kergliiklustee, eramu mahasõit, parkla","asfalt AC surf 5 cm",[["y",6,"4/32",20,.3],["d",0,"",20,.8]],["kl","200","500"]],
 R2:["500–1500 sõidukit, bussipeatus","asfalt AC surf 4 ja AC base 6 cm",[["y",6,"4/32",10,.5],["a",6,"4/63",20,1],["d",0,"",28,1.5]],["3000"]],
 R3:["Raskeliikluse mahasõit","asfalt AC 16 surf 7 ja AC 32 base 10 cm",[["y",6,"4/32",15,.5],["a",6,"4/63",25,1],["d",0,"",40,1.5]],["200","500","3000"]],
 R4:["Kergkatend, 300–1500 sõidukit","MSE 20 8 cm ja kahekordne pindamine",[["y",4,"0/32",10,.5],["a",4,"0/63",20,1],["a",4,"0/63",20,1]],["500","3000"]],
 R5:["Kruusatee, kuni 300 sõidukit","",[["k",4,"0/32",12,.3],["y",4,"0/63",20,.5],["a",4,"0/63",25,1]],["200","500"]],
 R6:["Pinnatud kruusatee, 100–300 sõidukit","kahekordne pindamine",[["k",4,"0/32",8,.3],["y",4,"0/63",20,.5],["a",4,"0/63",25,1]],["200","500"]],
 R7:["Immutatud killustik, 300–500 sõidukit","kahekordne pindamine ja ülemise 6 cm immutamine",[["y",6,"16/32",12,.5],["a",4,"0/63",20,1],["a",4,"0/63",20,1]],["500"]],
 A1:["A1, killustikalus 40 cm","asfalt SMA 5, AC bin 5 ja AC base 14 cm",[["y",6,"16/32",15,.5],["a",6,"32/63",25,1],["d",0,"",30,1.5]]],
 B2:["B2, killustikalus 35 cm","asfalt SMA 5, AC bin 5 ja AC base 9 cm",[["y",6,"16/32",15,.5],["a",6,"32/63",20,1],["d",0,"",30,1.5]]],
 C3:["C3, killustikalus 30 cm","asfalt AC surf 4, AC bin 5 ja AC base 7 cm",[["y",6,"16/32",10,.5],["a",6,"32/63",20,1],["d",0,"",30,1.5]]],
 D4:["D4, killustikalus 30 cm","asfalt AC surf 5 ja AC base 6 cm",[["y",6,"16/32",10,.5],["a",6,"32/63",20,1],["d",0,"",30,1.5]]],
 E5:["E5, killustikalus 25 cm","asfalt AC surf 6 cm",[["y",6,"32/63",25,.5],["d",0,"",25,1.5]]],
 F6:["F6, killustikalus 20 cm","asfalt AC surf 5 cm",[["y",6,"16/32",20,.3],["d",0,"",20,.8]]]};
const nqFills=s=>Object.keys(NQF).filter(k=>s.nt==="T"?k===s.nk:(NQF[k][3]||[]).includes(s.nk));
function nqPresetO(s){const a=nqC(s)?nqFills(s):[];return a.length?`<optgroup label="${s.nt==="T"?"Tallinna tüüpkonstruktsioon":"Transpordiameti katendikataloog"}">${a.map(k=>`<option value="nq:${k}">${esc(NQF[k][0])}</option>`).join("")}</optgroup>`:""}
function nqFill(s,k){const F=NQF[k];if(!F)return;const B=pf(s.B,6)||6;s.kt=k;s.layers=F[2].map(([ot,g,f,h,e])=>mkLayer(g,f,h,+(B+e).toFixed(2)));
 /* otstarve märgitakse ainult seal, kus automaatne valik oleks teine */
 s.layers.forEach((L,i)=>{if(F[2][i][0]==="k")L.ot="k"});s.layers.forEach((L,i)=>{if(nqRole(s,L)!==F[2][i][0])L.ot=F[2][i][0]})}
function nqFillNote(s){const F=NQF[s.kt],T=s.nt==="T",o=[F[1]?`Tüüpkatendile lisandub ${esc(F[1])}, tööriist seda ei arvuta.`:"",T?"Täitepinnas sõltub aluspinnasest, lisa see vajadusel ise.":""],w=[];
 if(!T&&+s.ak>1500)w.push("Kataloog kehtib kuni 1500 sõidukit ööpäevas.");if(s.nt==="R"&&s.kt!=="R1"&&segLen(s).Lm>200)w.push("Riigiteel võib kataloogi kasutada kuni 200 m lõigul.");
 if(["R1","R3","R7"].includes(s.kt)&&(nqReq(s,s.layers[0])||{}).la===40)o.push("Kataloogis on killustikul LA35, märkus 5 lubab alla 500 sõiduki korral LA40.");
 return o.filter(Boolean).join(" ")+w.map(x=>` <span class="nqn">⚠ ${x}</span>`).join("")}

/* ---------- teeregister: avalik WFS teenus (Transpordiamet), päring läheb otse brauserist ja sisaldab ainult tee numbrit ja kilomeetreid ---------- */
const TRU="https://teeregister-api.mnt.ee/teenus/wfs?service=WFS&version=2.0.0&request=GetFeature&outputFormat=application%2Fjson%3B%20subtype%3Dgeojson&typeNames=ms:",TRC=new Map();
const trIs=(k,op,v)=>`<PropertyIs${op}><ValueReference>${k}</ValueReference><Literal>${v}</Literal></PropertyIs${op}>`;
async function trGet(t,n,a,b){const f=trIs("tee_number","EqualTo",n)+(isFinite(a)&&isFinite(b)?trIs("alguskm","LessThan",b)+trIs("loppkm","GreaterThan",a):"");
 const u=TRU+t+"&filter="+encodeURIComponent(`<Filter xmlns="http://www.opengis.net/fes/2.0">${isFinite(a)&&isFinite(b)?`<And>${f}</And>`:f}</Filter>`);
 if(TRC.has(u))return TRC.get(u);const c=new AbortController(),w=setTimeout(()=>c.abort(),25000);
 try{const r=await fetch(u,{signal:c.signal,referrerPolicy:"no-referrer",credentials:"omit"});if(!r.ok)throw new Error("teeregister "+r.status);const F=(await r.json()).features||[];TRC.set(u,F);return F}finally{clearTimeout(w)}}
/* kilomeeter: 45,2 või 45+200 */
const trKm=v=>{const m=String(v??"").trim().match(/^(\d{1,3})(?:[.,](\d{1,3})|\s*\+\s*(\d{1,3}))?$/);return!m?NaN:m[3]?+m[1]+m[3]/1000:+(m[1]+"."+(m[2]||0))};
const trT=k=>nf(Math.round(k*1000)/1000);
/* punkt teejoonel kilomeetri järgi: teeosa pikkus registris ja joone pikkus võivad veidi erineda, seepärast suhte järgi */
function trPt(O,k){const o=O.find(x=>k>=x.a-1e-9&&k<=x.b+1e-9)||O.reduce((x,y)=>Math.min(Math.abs(y.a-k),Math.abs(y.b-k))<Math.min(Math.abs(x.a-k),Math.abs(x.b-k))?y:x),g=o.g,D=[0];
 for(let i=1;i<g.length;i++)D.push(D[i-1]+Math.hypot(g[i][0]-g[i-1][0],g[i][1]-g[i-1][1]));
 const t=Math.min(1,Math.max(0,(k-o.a)/(o.b-o.a||1)))*D[D.length-1];let i=1;while(i<g.length-1&&D[i]<t)i++;const u=(t-D[i-1])/(D[i]-D[i-1]||1),E=g[i-1][0]+u*(g[i][0]-g[i-1][0]),Nn=g[i-1][1]+u*(g[i][1]-g[i-1][1]);
 return LE.toWgs(Nn,E).map(x=>x.toFixed(5)).join(", ")}
/* liiklussagedusest liikluse valik; Evaj järgi eraldi nõuet register ei anna, seega rangem rida */
const nqByAk=(nt,k,nk)=>nt==="K"&&k<200?"200":k<500?"500":k<3000?"3000":k<6000?"6000":nk==="6001"?nk:"6002";
/* täidab lõigu; tagastab veateate või tühja teksti */
async function trFill(s){const n=String(s.tn||"").replace(/\D/g,"");if(!n)return"Sisesta tee number.";
 for(const[k,x]of[["k1","Algus"],["k2","Lõpp"]])if(String(s[k]||"").trim()&&!isFinite(trKm(s[k])))return`${x} km: kirjuta kilomeeter kujul 45,2 või 45+200.`;
 let a=trKm(s.k1),b=trKm(s.k2);if(a>b)[a,b]=[b,a];const R=isFinite(a)&&isFinite(b);
 const[P,K,W]=await Promise.all([trGet("teeosa",n),trGet("n_liiklussagedus",n,R?a:NaN,b),trGet("n_katlai",n,R?a:NaN,b)]),
  O=P.filter(f=>f.geometry&&f.properties.soidutee_nr===1).map(f=>{const p=f.properties,g=f.geometry;return{a:p.m_aadress/1000,b:(p.m_aadress+p.pikkus)/1000,n:p.nimi,g:g.type==="MultiLineString"?g.coordinates.flat():g.coordinates}}).sort((x,y)=>x.a-y.a);
 if(!O.length)return`Teed number ${n} teeregistris ei ole.`;
 const lo=O[0].a,hi=Math.max(...O.map(o=>o.b));if(!isFinite(a))a=lo;if(!isFinite(b))b=hi;
 if(a<lo-5e-4||b>hi+5e-4||b-a<1e-3)return`${O[0].n||"Tee "+n} on teeregistris kilomeetrist ${trT(lo)} kuni ${trT(hi)}.`;
 const cut=F=>F.map(f=>f.properties).map(p=>({p,l:Math.min(b,p.loppkm)-Math.max(a,p.alguskm)})).filter(x=>x.l>1e-6),kal=Math.max(0,...cut(K).map(x=>+x.p.kal||0)),
  w=cut(W).filter(x=>x.p.soidutee_nr===1&&+x.p.katlai>0),wl=w.reduce((S,x)=>S+x.l,0),B=wl?Math.round(w.reduce((S,x)=>S+x.l*x.p.katlai,0)/wl*10)/10:0,old=pf(s.B,0),kl=s.nk==="kl"||s.nk==="F6";
 s.tn=n;s.k1=trT(a);s.k2=trT(b);s.a=trPt(O,a);s.b=trPt(O,b);s.len=String(Math.round((b-a)*1000));s.tt=O[0].n||"";if(kal)s.ak=kal;else delete s.ak;
 if(!s.nimi||/^(Lõik \d+|Tee \d+, km .*)( \(koopia\))?$/.test(s.nimi))s.nimi=`Tee ${n}, km ${s.k1}–${s.k2}`;
 /* tee kõrval oleva kergliiklustee laiust ja liiklust sõidutee andmetest ei võeta */
 if(!kl){if(B){s.B=nf(B);s.layers.forEach(L=>L.w=+Math.max(.5,pf(L.w,0)+B-old).toFixed(2))}if(kal&&s.nt!=="T")s.nk=nqByAk(s.nt,kal,s.nk)}
 return s.nt==="R"&&n.length>5?"See on kohalik tee, vali nõueteks KOV tee.":""}
async function trRun(A){for(const s of A){TRM.set(s.id,"Pärin teeregistrist…");const e=document.querySelector(`.pseg[data-s="${s.id}"] .nqtr`);if(e){const b=e.querySelector("button"),t=e.querySelector("[role=status]");b.disabled=true;t.className="hint";t.textContent=TRM.get(s.id)}
  let r;try{r=await trFill(s)}catch(x){r="Teeregister ei vastanud. Proovi hiljem uuesti või sisesta punktid ise."}
  if(r)TRM.set(s.id,r);else TRM.delete(s.id)}
 pjRerenderKeepFocus();pjRun();if(A.some(s=>s.a&&!TRM.has(s.id)))pjFit()}
/* importimisel: tee nr; algus km; lõpp km */
function trLine(c){if(!window.LOCAL||c.length<3||!/^\d{1,7}$/.test(c[0])||!isFinite(trKm(c[1]))||!isFinite(trKm(c[2])))return null;
 return{nt:c[0].length>5?c[0].startsWith("784")?"T":"K":"R",tn:c[0],k1:c[1],k2:c[2]}}

/* ---------- arvutus: nõue on kihi juures (projekti ei salvestu), liiga pehme kivi jääb valikust välja ---------- */
function nqSeg(s){s.layers.forEach(L=>Object.defineProperty(L,"nq",{value:nqReq(s,L),enumerable:false,configurable:true,writable:true}))}
const nqOk=(L,p)=>!L.nq||!L.nq.la||(p.lam==null?!L.nq.strict:p.lam<=L.nq.la);
const nqKey=L=>L.nq&&L.nq.la?"|n"+L.nq.la:"",nqName=L=>L.nq&&L.nq.la&&!(+L.la&&+L.la<=L.nq.la)?` (nõue LA${L.nq.la})`:"";
/* toote LA-klass tulemuste ja alternatiivide juures */
const nqTag=(L,p)=>!L.nq||!L.nq.la?"":p.lam==null?` <span class="pill warn">LA teadmata</span>`:` <span class="pill">${esc(p.la)}</span>`;
const nqMiss=r=>r.L.nq&&r.L.nq.la&&r.L.nq.strict?"teadaoleva LA-klassiga ja hinnaga toodet ei leitud":"hinnaga toodet ei leitud";
const nqRows=()=>PRES?PRES.rows.filter(r=>r.L.nq):[];
/* rida projekti kokkuvõttes */
function nqSum(){const R=nqRows();if(!R.length)return"";const A=R.filter(r=>r.L.nq.la&&r.pick),n=A.filter(r=>r.pick.best.lam!=null).length,w=R.filter(r=>nqNotes(r.s,r.L,r.L.nq).length).length,b=(k,t)=>`<button type="button" class="linkbtn" data-nq="${k}">${t}</button>`,ki=x=>x===1?"ühel kihil":x+" kihil";
 const la=PJ.ns?`Arvestatud on ainult teadaoleva LA-klassiga tooted. ${b("0","Luba ka teisi")}`:!A.length?"":n===A.length?"LA-klass vastab nõudele.":`${n?`LA-klass vastab ${ki(n)}, teadmata ${ki(A.length-n)}.`:"Valitud toodete LA-klass on teadmata."} ${b("1","Arvesta ainult teadaolevaga")}`;
 return`<div class="v2rows"><div class="v2row"><span class="v2k">Nõuded</span><span>${la}${w?` Paksus või fraktsioon vajab kontrolli ${ki(w)}.`:""} ${b("tab","Vaata kihtide kaupa")}</span></div></div>`}
let NQOPEN=false;
function nqExtra(){const R=nqRows();if(!R.length)return"";const S=[...new Set(R.map(r=>r.L.nq.src[0]))];if(R.some(r=>r.s.kt&&r.s.nt!=="T"))S.push("KAT");
 return`<details class="v2det" id="nqDet"${NQOPEN?" open":""}><summary>Nõuded kihtide kaupa</summary><div class="tbl"><table class="tk tk8"><thead><tr><th>Lõik / kiht</th><th>Nõue</th><th>Valitud toode</th><th>Seis</th></tr></thead><tbody>${R.map(r=>{const p=r.pick&&r.pick.best,q=nqReq(r.s,r.L,p&&p.nf),g=p?p.g:r.L.g,rest=nqParts(q,g,1);
  return`<tr><td>${esc(r.s.nimi)}, ${r.li+1}. kiht<br><span class="hint">${esc(NQR[q.r])}, ${n2(pf(r.L.h,0))} cm</span></td><td>${esc(nqParts(q,g).join(", "))}<br><span class="hint">${esc(nqSrc(q))}</span></td><td>${p?`${esc(r.pick.q.nimi)}<br><span class="hint">${esc(p.t)}</span>`:nqMiss(r)}</td><td>${p&&q.la?p.lam==null?`<b class="nqn">LA teadmata.</b> `:`<b>${esc(p.la)} vastab.</b> `:""}${p&&rest.length?`Küsi deklaratsioonist ${esc(rest.join(", "))}.`:""}${nqNotes(r.s,r.L,q).map(x=>`<div class="nqn">⚠ ${esc(x[0])} <span class="hint">${esc(x[1])}</span></div>`).join("")}</td></tr>`}).join("")}</tbody></table></div>
  <p class="hint">LA on purunemiskindlus, C purustatud terad, F külmakindlus, FI plaatsustegur, f ja UF peenosised, GC, GA ja OC terastikuline koostis. Tööriist kontrollib LA-klassi, paksust ja fraktsiooni, muud omadused kontrolli müüja toimivusdeklaratsioonist. Projektis võib tee omanik nõuda rohkem.${R.some(r=>+r.s.ak)?" AKÖL on teeregistri praegune liiklussagedus, juhendi tabelid lähtuvad arvestusaasta prognoosist.":""}</p>
  <p class="hint">Alus (vaadatud ${NQD}): ${S.map(k=>`<a href="${NQS[k][2]}" target="_blank" rel="noopener">${esc(NQS[k][0])}</a>, ${esc(NQS[k][1])}`).join("; ")}.</p></details>`}

/* ---------- eksport ---------- */
/* CSV ja kopeeritud tabeli lisaveerud: [nõue, toote LA-klass] */
const nqCells=r=>{const p=r.pick&&r.pick.best,q=nqReq(r.s,r.L,p&&p.nf);return q?[nqParts(q,p?p.g:r.L.g).join(", "),p&&q.la?p.la||"teadmata":""]:["",""]};
function nqXlsx(wb,head,F){const R=nqRows();if(!R.length)return;const ws=wb.addWorksheet("Nõuded",{views:[{state:"frozen",ySplit:1}]}),ta=R.some(r=>r.s.nt==="R"),tr=R.some(r=>r.s.tn),N=[];
 const C=[["Lõik",22,r=>r.s.nimi],...(tr?[["Tee",34,r=>r.s.tn?`${r.s.tn} ${r.s.tt||""}, km ${r.s.k1||""}–${r.s.k2||""}`:""],["AKÖL",9,r=>+r.s.ak||null,F.INT]]:[]),["Kiht",6,r=>r.li+1],["Tee liik ja liiklus",30,r=>NQN[r.s.nt]+", "+nqC(r.s)[1]],["Kihi otstarve",26,(r,p,q)=>NQR[q.r]],
  ...(ta?[["Makseartikkel",30,(r,p,q)=>r.s.nt==="R"&&NQM[q.r]?NQM[q.r][0]+" "+NQM[q.r][1]:""],["Ühik",7,(r,p,q)=>r.s.nt==="R"&&NQM[q.r]?NQM[q.r][2]:""],["Maht",10,(r,p,q)=>r.s.nt==="R"&&NQM[q.r]?NQM[q.r][2]==="m³"?r.m3:r.m3/(pf(r.L.h,0)/100):null,F.INT]]:[]),
  ["Paksus cm",9,r=>pf(r.L.h,0),"0.0"],["Kogus t",10,r=>r.t,F.INT],["Karjäär",28,r=>r.pick?r.pick.q.nimi:nqMiss(r)],["Toode",28,(r,p)=>p?p.t:""],["LA nõue",9,(r,p,q)=>q.la||null],["LA tootel",12,(r,p,q)=>p&&q.la?p.la||"teadmata":""],["Seis",26,(r,p,q)=>!p||!q.la?"":p.lam==null?"LA teadmata":"LA vastab"],
  ["Kontrolli deklaratsioonist",44,(r,p,q)=>nqParts(q,p?p.g:r.L.g,1).join(", ")],["Paksus ja fraktsioon",48,(r,p,q)=>nqNotes(r.s,r.L,q).map(x=>`${x[0]} (${x[1]})`).join(" ")],["Alus",36,(r,p,q)=>nqSrc(q)]];
 ws.columns=C.map(([header,width])=>({header,width}));head(ws.getRow(1));
 R.forEach((r,i)=>{const p=r.pick&&r.pick.best,q=nqReq(r.s,r.L,p&&p.nf),row=ws.addRow(C.map(c=>c[2](r,p,q)));N.push(q.src[0]);
  row.eachCell({includeEmpty:true},(x,j)=>{x.alignment={vertical:"top",wrapText:true};if(C[j-1][3])x.numFmt=C[j-1][3];if(C[j-1][0]==="Seis"&&x.value==="LA teadmata")x.font={color:{argb:"FFA3570B"}};if(i%2)x.fill={type:"pattern",pattern:"solid",fgColor:{argb:F.ZEBRA}}})});
 ws.autoFilter={from:{row:1,column:1},to:{row:R.length+1,column:C.length}};
 if(R.some(r=>r.s.kt&&r.s.nt!=="T"))N.push("KAT");const t=ws.rowCount+2;
 [["LA on purunemiskindlus, C purustatud terad, F külmakindlus, FI plaatsustegur, f ja UF peenosised, GC, GA ja OC terastikuline koostis."],["Tööriist kontrollib LA-klassi, paksust ja fraktsiooni. Muud omadused kontrolli müüja toimivusdeklaratsioonist."],[`Alus (vaadatud ${NQD}):`],...[...new Set(N)].map(k=>[NQS[k][0]+", "+NQS[k][1],NQS[k][2]])]
  .forEach(([x,u],i)=>{const c=ws.getCell(t+i,1);c.value=u?{text:x,hyperlink:u}:x;c.font=u?{color:{argb:"FF1F6FB2"},underline:true}:{italic:true,color:{argb:"FF6B7570"}}})}

/* ---------- sündmused (app.js pjBind kutsub) ---------- */
/* lõigu rippmenüüd; true = tehtud */
function nqChange(t,s){const k=t.dataset.k;if(k!=="nt"&&k!=="nk")return false;s[k]=t.value;
 if(k==="nt"){delete s.nk;delete s.kt;if(!t.value)delete s.nt;else if(+s.ak&&t.value!=="T")s.nk=nqByAk(t.value,+s.ak)}else{if(!t.value)delete s.nk;if(s.kt&&!nqFills(s).includes(s.kt))delete s.kt}
 TRM.delete(s.id);pjRerenderSegs();pjRun();return true}
/* lõigu nupud; true = tehtud */
function nqClick(t,s){const a=t.dataset.act;if(a==="treg"){trRun([s]);return true}
 if(a==="nqall"){PJ.segs.forEach(x=>{if(x!==s){x.nt=s.nt;x.nk=s.nk;delete x.kt}});pjRerenderSegs();pjRun();return true}
 if(a!=="kiil")return false;
 /* kiilumiskillustik eraldi kihina: paksus on selline, et kogus vastab kulunormile */
 const L=s.layers.find(x=>x.id===t.closest(".player").dataset.l),w=nqWedge(s,L,nqRole(s,L));if(!w)return true;const g=+L.g===5?5:6,d=DEF[g],n=mkLayer(g,w[0],nf(Math.round(w[1]/10/(d[0]*d[1])*1000)/1000),L.w);n.ot="l";s.layers.splice(s.layers.indexOf(L),0,n);pjRerenderSegs();pjRun();return true}
/* uus lõik samal teel algab sealt, kus eelmine lõppes */
function nqNext(n,p){if(p&&p.nt&&p.tn){n.tn=p.tn;n.k1=p.k2||"";n.k2=""}}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-nq]");if(!b)return;const k=b.dataset.nq;
 if(k==="tab"){NQOPEN=true;const d=$("nqDet");if(d){d.open=true;d.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}}
 else{if(k==="1")PJ.ns=true;else delete PJ.ns;pjRun()}});
document.addEventListener("toggle",e=>{if(e.target.id==="nqDet")NQOPEN=e.target.open},true);
if(MODE==="proj"&&PJ.segs.some(nqC))pjRun();
