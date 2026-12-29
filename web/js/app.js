/* lühikesed otsad teedevõrgust karjäärini/objektini ja tagavara-arvutus (linnulend): tee km ≈ 1,3 × linnulend */
const ROADF=1.3;
const G=DATA.G,S=DATA.S,N=DATA.N,O=DATA.O;
const Q=DATA.Q.map(r=>({id:r[0],nimi:r[1],liik:r[2],mat:r[3],lat:r[4],lon:r[5],luba:r[6],kaev:r[7],kuni:r[8],ha:r[9],riik:r[11]||"EE",bkm:r[12],zn:r[13]||"MA",mk:r[14]||"",
  P:r[10].map(p=>({g:p[0],t:p[1],fr:p[2],nf:normFr(p[2]),p:p[3],d:p[4],s:S[p[5]],n:N[p[6]],o:O[p[7]],la:p[8],lam:laMax(p[8]),las:N[p[9]],pe:p[10],pes:N[p[11]],id:p[12],k:p[13]}))}));
function laMax(s){const m=(s||'').match(/(\d+)\D*$/);return m?+m[1]:null}
/* ettevõtted: karjäär kuulub loa omanikule ja selle toodete müüjale (ettevotted.py). COS = valitud ettevõtete tunnused, tühi = kõik.
   Valik kehtib otsingule, projektile ja kaardile; rippmenüü on failis ettevotted.js */
const CO=DATA.E.map(([s,n,ids])=>({s,n,ids})),COX=new Map(CO.map(c=>[c.s,c]));
{const m=new Map(Q.map(q=>(q.co=[],[q.id,q])));CO.forEach(c=>c.ids.forEach(id=>m.get(id).co.push(c.s)))}
let COS=new Set();
const coOk=q=>!COS.size||q.co.some(s=>COS.has(s)),coKey=()=>[...COS].sort().join();
const coKnown=a=>(Array.isArray(a)?a:[]).filter(s=>COX.has(s));
const CRUSH=[4,5,6,7],SANDG=[0,1,7];
const TODAY=new Date().toISOString().slice(0,10);
const $=id=>document.getElementById(id);
function normFr(f){if(!f)return"";return f.replace("31,5","32").replace(/\/6[45]$/,"/63").replace(/^0,063\//,"0,063/")}
/* tootegrupp -> registri maavara (hinnata karjääride jaoks) */
const GMAT={0:["liiv"],1:["liiv"],2:["kruus"],3:["kruus"],4:["kruus"],5:["kruus"],6:["lubjakivi","dolokivi"],7:["kruus","lubjakivi","dolokivi"],8:[],9:[],10:[],11:[],12:[]};
const EXTRA=["savi","turvas","põlevkivi","meremuda","ravimuda"]; // ainult registri maavara

/* L-EST97 <-> WGS84 */
const LE=(()=>{const a=6378137,f=1/298.257222101,e=Math.sqrt(2*f-f*f),d=Math.PI/180;
 const p1=58*d,p2=(59+20/60)*d,p0=(57+31/60+3.19415/3600)*d,l0=24*d,FE=500000,FN=6375000;
 const m=p=>Math.cos(p)/Math.sqrt(1-e*e*Math.sin(p)**2);
 const t=p=>Math.tan(Math.PI/4-p/2)/Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2);
 const n=(Math.log(m(p1))-Math.log(m(p2)))/(Math.log(t(p1))-Math.log(t(p2)));
 const F=m(p1)/(n*Math.pow(t(p1),n)),r0=a*F*Math.pow(t(p0),n);
 return{toWgs(N,E){const x=E-FE,y=r0-(N-FN),r=Math.sqrt(x*x+y*y),tt=Math.pow(r/(a*F),1/n),th=Math.atan2(x,y);
   let ph=Math.PI/2-2*Math.atan(tt);for(let i=0;i<10;i++)ph=Math.PI/2-2*Math.atan(tt*Math.pow((1-e*Math.sin(ph))/(1+e*Math.sin(ph)),e/2));
   return[ph/d,(th/n+l0)/d]},
  toLest(lat,lon){const r=a*F*Math.pow(t(lat*d),n),th=n*(lon*d-l0);return[FN+r0-r*Math.cos(th),FE+r*Math.sin(th)]}}})();
function hav(a,b,c,e){const R=6371.0088,d=Math.PI/180,x=Math.sin((c-a)*d/2)**2+Math.cos(a*d)*Math.cos(c*d)*Math.sin((e-b)*d/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
/* saarte tsoonid ja praamid */
const FER=(DATA.F||[]).map(r=>({id:r[0],nimi:r[1],za:r[2],pa:r[3],a:[r[4],r[5]],zb:r[6],pb:r[7],b:[r[8],r[9]],km:r[10],min:r[11],pilet:r[12],koos:r[13],src:r[14]}));
const ZN={MA:"mandril",SM:"Saaremaal/Muhus",HI:"Hiiumaal",VO:"Vormsil"};
const ZONE=(()=>{const E=GEO.EST,ps=E.type==="MultiPolygon"?E.coordinates:[E.coordinates];
  const inR=(r,x,y)=>{let c=false;for(let i=0,k=r.length-1;i<r.length;k=i++){const xi=r[i][0],yi=r[i][1],xk=r[k][0],yk=r[k][1];if(((yi>y)!==(yk>y))&&(x<(xk-xi)*(y-yi)/(yk-yi)+xi))c=!c}return c};
  const inP=(p,x,y)=>inR(p[0],x,y)&&!p.slice(1).some(h=>inR(h,x,y));
  const find=(x,y)=>ps.find(p=>inP(p,x,y));const Z={SM:find(22.5,58.3),HI:find(22.6,58.85),VO:find(23.2,59.0)};
  const main=ps.reduce((a,b)=>b[0].length>a[0].length?b:a);
  const vd=(p,x,y)=>{let m=1e9;for(const c of p[0]){const d=(c[0]-x)**2*.28+(c[1]-y)**2;if(d<m)m=d}return m};
  return (lat,lon)=>{for(const k of ["SM","HI","VO"])if(Z[k]&&inP(Z[k],lon,lat))return k;
    if(ps.some(p=>inP(p,lon,lat)))return "MA";
    let best="MA",bd=vd(main,lon,lat);for(const k of ["SM","HI","VO"]){if(!Z[k])continue;const d=vd(Z[k],lon,lat);if(d<bd){bd=d;best=k}}return best}})();
/* teekond a→b: sama tsoon = linnulend; muidu läbi sadamate (odavaim variant) */
function route(a,za,b,zb,road,rate,load){
  const air=hav(a[0],a[1],b[0],b[1]);
  if(za===zb)return{air,km:air,drive:air*road,road:air*road,fkm:0,fmin:0,fee:0,fer:[],haul:air*road*rate,path:[{p:[a,b]}]};
  let best=null;
  const go=(z,pt,used,fer)=>{
    if(z===zb){let land=0,pts=[a],segs=[],cur=a;
      fer.forEach(f=>{const fw=f.za===f._from;const p1=fw?f.a:f.b,p2=fw?f.b:f.a;land+=hav(cur[0],cur[1],p1[0],p1[1]);segs.push({p:[cur,p1]},{p:[p1,p2],f:1});cur=p2});
      land+=hav(cur[0],cur[1],b[0],b[1]);segs.push({p:[cur,b]});
      const fkm=fer.reduce((s,f)=>s+f.km,0),fmin=fer.reduce((s,f)=>s+f.min,0),fee=fer.reduce((s,f)=>s+f.pilet,0)/1.24*2/load;
      const haul=land*road*rate+fee,km=land+fkm;
      const key=haul+rate*.8*(fmin+30*fer.length);if(!best||key<best._k-1e-9||(Math.abs(key-best._k)<1e-9&&km<best.km))best={air,km,drive:land*road,road:land*road+fkm,fkm,fmin,fee,fer:fer.map(f=>({nimi:f._from===f.za?f.nimi.split("–").reverse().join("–"):f.nimi,min:f.min,km:f.km,pilet:f.pilet,koos:f.koos,src:f.src})),haul,path:segs,_k:key};return}
    if(fer.length>=3)return;
    FER.forEach(f=>{if(used.has(f.id))return;let nz=null;if(f.za===z)nz=f.zb;else if(f.zb===z)nz=f.za;else return;
      const u=new Set(used);u.add(f.id);go(nz,null,u,[...fer,Object.assign({},f,{_from:z})])})};
  go(za,a,new Set(),[]);
  return best||{air,km:air,drive:air*road,road:air*road,fkm:0,fmin:0,fee:0,fer:[],haul:air*road*rate,path:[{p:[a,b]}]};
}
function bearing(a,b,c,e){const d=Math.PI/180,y=Math.sin((e-b)*d)*Math.cos(c*d),x=Math.cos(a*d)*Math.sin(c*d)-Math.sin(a*d)*Math.cos(c*d)*Math.cos((e-b)*d);
 return["põhja","kirde","ida","kagu","lõuna","edela","lääne","loode"][Math.round(((Math.atan2(y,x)/d+360)%360)/45)%8]}
function normalize(s){return /^\s*-?\d+,\d+\s+-?\d+,\d+\s*$/.test(s)?s.replace(/,/g,"."):s}
function parseCoord(s){
 const nums=(s||"").match(/-?\d+(?:[.,]\d+)?/g);
 if(!nums||nums.length<2) return {err:"Sisesta kaks arvu: laius ja pikkus (või L-EST97 X ja Y)."};
 let [p,q]=nums.slice(0,2).map(v=>parseFloat(v.replace(",",".")));let lat,lon;
 if(Math.abs(p)>1000||Math.abs(q)>1000){[lat,lon]=LE.toWgs(Math.max(p,q),Math.min(p,q))}
 else{if(p<q&&p>20&&q>55)[p,q]=[q,p];lat=p;lon=q}
 if(!(lat>56.9&&lat<59.95&&lon>21.4&&lon<28.4)) return {err:"Koordinaadid jäävad Eestist ja Läti piirialast välja. Kontrolli, kas laius ja pikkus on õiges järjekorras."};
 return {lat,lon};
}
const num=(id,def)=>{const v=parseFloat(String($(id).value).replace(",","."));return isFinite(v)&&v>=0?v:def};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const eur=v=>v==null?"–":v.toFixed(2).replace(".",",");
const REGSRC=q=>q.riik==="LV"?"https://izraktenis.lvgmc.lv/atradnes LVĢMC maapõue infosüsteem (kehtiv kaevandamislimiit)":"https://xgis.maaamet.ee/ Maa- ja Ruumiameti maavarade register";
/* kehtiv luba; killustikuplatsil ilma mäeeraldiseta (luba puudub) ei ole kuupäeva */
const live=q=>!q.kuni||q.kuni>=TODAY;
/* kitsas ekraan (telefon): sama piir on kujunduses, vaated on failis telefon.js */
const NAR=matchMedia("(max-width:900px)");
const stub=q=>({t:"Registri maavara: "+q.mat.join(", "),o:q.kaev||"–",s:REGSRC(q),n:"",la:"",pe:"",p:null});
const fmtKm=k=>k<10?k.toFixed(1).replace(".",","):Math.round(k).toString();
const fmtDate=s=>s?s.split("-").reverse().join("."):"";
/* ---------- hindade värskus ja käsitsi muudatused ---------- */
const STALE_M=12;
let OV={};try{OV=JSON.parse(localStorage.getItem("khind")||"{}")||{}}catch(e){OV={}}
const PIDX=new Map();
Q.forEach(q=>q.P.forEach(p=>{p.p0=p.p;p.d0=p.d;p.q=q;PIDX.set(p.id,p);const o=OV[p.id];if(o&&isFinite(o.p)){p.p=o.p;p.d=o.d;p.ov=true}}));
/* oma tooted: karjäärile, mille hinnakirjas sobivat toodet pole, saab lisada oma hinnaga toote (jääb brauserisse, võti "kown") */
let OWN=[];try{OWN=JSON.parse(localStorage.getItem("kown")||"[]")||[]}catch(e){OWN=[]}
/* l:1 = hind tuli jagamislingiga: kehtib lehe sulgemiseni, brauserisse ei salvestata (vt salvestus.js) */
function ownSave(){try{localStorage.setItem("kown",JSON.stringify(OWN.filter(o=>!o.l)))}catch(e){}}
const ownName=(gi,f)=>String(G[gi]||"").split(" / ")[0]+(f?" "+f:"");
function ownMk(o){const q=Q.find(x=>x.id===o.q);if(!q||G[o.g]==null||PIDX.has(o.id))return null;
 const p={g:o.g,t:ownName(o.g,o.fr),fr:o.fr||"",nf:normFr(o.fr||""),p:o.p,d:o.d,s:"",n:"Oma hind, sisestatud käsitsi (karjääri hinnakirjas seda toodet ei olnud).",o:"",la:o.la||"",lam:laMax(o.la||""),las:o.la?"oma sisestus":"",pe:o.pe||"",pes:o.pe?"oma sisestus":"",id:o.id,k:null,p0:null,d0:null,ov:true,own:true,q};
 q.P.push(p);PIDX.set(p.id,p);return p}
OWN=OWN.filter(o=>o&&isFinite(o.p)&&ownMk(o));
const ageM=d=>{if(!d)return null;const m=d.match(/^(\d{4})-(\d{2})/);if(!m)return null;const n=new Date();return (n.getFullYear()-m[1])*12+(n.getMonth()+1-m[2])};
/* 2 = hinnakiri üle 12 kuu vana, 1 = hinnakirjal pole kuupäeva, 0 = värske */
const stale=p=>p.p==null?0:p.ov?0:!p.d?1:ageM(p.d)>=STALE_M?2:0;
const oldMark=p=>stale(p)===2?` <span class="old" title="Hinnakiri ${fmtDate(p.d)} on üle ${STALE_M} kuu vana">⚠</span>`:"";
function ageTag(p){if(p.p==null)return"";if(p.ov)return` <span class="pill on" title="Algne: ${p.own?"hinnakirjas toodet polnud":p.p0!=null?eur(p.p0)+" €/t":"hind päringul"}${p.d0?" ("+fmtDate(p.d0)+")":""}">${ovLbl(p,"muudetud käsitsi")} ${fmtDate(p.d)}</span>`;
 const s=stale(p);return s===2?` <span class="pill warn">hinnakiri ${fmtDate(p.d)}, ${ageM(p.d)} kuud vana</span>`:s===1?` <span class="tag2">(kuupäevata hinnakiri, kontrollitud ${fmtDate(p.k)})</span>`:` <span class="tag2">(${fmtDate(p.d)})</span>`}
function ovSave(){const S={};Object.keys(OV).forEach(k=>{const o=OV[k];if(!o.l)S[k]=o;else if(o.o)S[k]=o.o});try{localStorage.setItem("khind",JSON.stringify(S))}catch(e){}}
const ovLbl=(p,s)=>p.lk?"hind lingist":p.p0==null?"oma hind":s||"muudetud";
function ovSet(id,val){const p=PIDX.get(id);if(!p)return;
 if(p.own){if(val==null){OWN=OWN.filter(x=>x.id!==id);const i=p.q.P.indexOf(p);if(i>=0)p.q.P.splice(i,1);PIDX.delete(id)}else{const o=OWN.find(x=>x.id===id);p.p=val;p.d=TODAY;p.lk=false;if(o){o.p=val;o.d=TODAY;delete o.l}}ownSave();return ovAfter()}
 const c=OV[id];
 if(val==null&&c&&c.l&&c.o){OV[id]=c.o;p.p=c.o.p;p.d=c.o.d}
 else if(val==null){delete OV[id];p.p=p.p0;p.d=p.d0;p.ov=false}else{OV[id]={p:val,d:TODAY};p.p=val;p.d=TODAY;p.ov=true}
 p.lk=false;ovSave();ovAfter()}
function ovAfter(){PRES=null;ovBar();
 if(MODE==="proj")pjRun();else run();
 try{if(QPOPID!=null){const q=Q.find(x=>x.id===QPOPID);if(q)qShow(qInfo(q))}}catch(e){}}
function ownAdd(q,gi,val){const f=$("fr").value,lv=CRUSH.includes(gi)?+$("la").value:0,pe=SANDG.includes(gi)?$("pesu").value:"";
 let id=9000001;while(PIDX.has(id)||OWN.some(x=>x.id===id))id++;
 const o={id,q:q.id,g:gi,fr:f,la:lv?"LA"+lv:"",pe,p:val,d:TODAY};OWN.push(o);ownSave();ownMk(o);ovAfter()}
function ownEdit(el,q,gi,back){back=back||render;
 el.innerHTML=`<span>${esc(ownName(gi,$("fr").value))} <span class="tag2">(uus toode)</span></span><span class="pedit"><input type="text" inputmode="decimal" placeholder="€/t" aria-label="Hind €/t ilma KM-ta"><button type="button" class="xbtn" data-a="ok">Salvesta</button><button type="button" class="xbtn" data-a="no">Tühista</button></span>`;
 const inp=el.querySelector("input");inp.focus();
 const ok=()=>{const v=parseFloat(inp.value.replace(",","."));if(!(v>0&&v<1000)){inp.style.borderColor="var(--warn)";return}ownAdd(q,gi,Math.round(v*100)/100)};
 inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();ok()}else if(e.key==="Escape")back()};
 el.querySelector('[data-a="ok"]').onclick=ok;el.querySelector('[data-a="no"]').onclick=()=>back()}
/* tabeli rea alla avanev hinnasisestus: hinnakirja „päringul“ tooted või uus oma toode */
function priceRow(tr,q,m){const nx=tr.nextElementSibling;if(nx&&nx.classList.contains("npedit")){nx.remove();return}
 const gi=+$("grp").value.slice(1),er=document.createElement("tr");er.className="npedit";
 er.innerHTML=`<td colspan="${tr.children.length}"><ul class="plist">${m.length?m.map(p=>`<li><span>${esc(p.t)}</span><b>päringul<button type="button" class="xbtn pe" data-pid2="${p.id}" aria-label="Lisa hind">✎</button></b></li>`).join(""):"<li></li>"}</ul><span class="hint">${m.length?"Sisesta müüjalt saadud hind":"Selle karjääri hinnakirjas seda toodet pole. Sisesta müüjalt või loa omanikult saadud hind"} €/t ilma KM-ta (karjääris laaditult). Hind jääb sellesse brauserisse ja arvutus kasutab seda kohe.</span></td>`;
 er.onclick=e=>e.stopPropagation();tr.after(er);
 er.querySelectorAll("[data-pid2]").forEach(k=>k.onclick=()=>ovEdit(k.closest("li"),+k.dataset.pid2));
 if(m.length===1)ovEdit(er.querySelector("li"),m[0].id);else if(!m.length)ownEdit(er.querySelector("li"),q,gi)}
function ovBar(){const ovIds=Object.keys(OV).filter(id=>PIDX.has(+id)&&!OV[id].l),MY=OWN.filter(o=>!o.l),n=ovIds.length+MY.length,b=$("ovbar");if(!b)return;
 if(window.lpBar)lpBar();
 b.innerHTML=n?`<span>Käsitsi muudetud või lisatud hindu: <b>${n}</b></span><button type="button" class="linkbtn" id="ovList">Vaata</button><button type="button" class="linkbtn" id="ovExp">Ekspordi</button><button type="button" class="linkbtn" id="ovClr">Taasta kõik algsed</button><span id="ovMsg"></span><div id="ovTbl" hidden></div>`:`<span>Hinda saad ise parandada või lisada toodetele, millel hind puudub: vajuta ✎ toote real, „+ Lisa oma hind“ / „+ oma hind“ või karjääri infokaardil. Muudatus jääb sellesse brauserisse.</span>`;
 if(!n)return;
 $("ovList").onclick=()=>{const t=$("ovTbl");t.hidden=!t.hidden;if(!t.hidden)t.innerHTML=`<table><tbody>${[...ovIds.map(id=>PIDX.get(+id)),...MY.map(o=>PIDX.get(o.id)).filter(Boolean)].map(p=>`<tr><td>${esc(p.q.nimi)}<br><span class="tag2">${esc(p.t)}${p.own?" · uus toode":""}</span></td><td class="km">${p.p0!=null?eur(p.p0):"–"} → <b>${eur(p.p)}</b> €/t<br><span class="tag2">${fmtDate(p.d)}</span></td><td><button type="button" class="xbtn" data-ovr="${p.id}" title="${p.own?"Eemalda":"Taasta algne"}">↺</button></td></tr>`).join("")}</tbody></table>`;
  t.querySelectorAll("[data-ovr]").forEach(x=>x.onclick=()=>ovSet(+x.dataset.ovr,null))};
 $("ovClr").onclick=()=>{Object.keys(OV).forEach(id=>{const p=PIDX.get(+id);if(p){p.p=p.p0;p.d=p.d0;p.ov=false;p.lk=false}});OV={};ovSave();
  OWN.forEach(o=>{const p=PIDX.get(o.id);if(p){const i=p.q.P.indexOf(p);if(i>=0)p.q.P.splice(i,1);PIDX.delete(o.id)}});OWN=[];ownSave();ovAfter()};
 $("ovExp").onclick=async()=>{const rows=ovIds.map(id=>{const p=PIDX.get(+id);return{toode_id:+id,karjaar:p.q.nimi,toode:p.t,vana_hind:p.p0,uus_hind:p.p,kuupaev:p.d}});
  MY.forEach(o=>{const p=PIDX.get(o.id);if(p)rows.push({toode_id:null,uus_toode:true,karjaar_id:p.q.id,karjaar:p.q.nimi,tootegrupp:G[o.g],toode:p.t,fraktsioon:o.fr||"",la_klass:o.la||"",pesu:o.pe||"",vana_hind:null,uus_hind:p.p,kuupaev:p.d})});
  const txt=JSON.stringify(rows,null,1);
  try{const dl=window.claude&&window.claude.use?await window.claude.use("downloads"):null;
   if(dl){try{await dl.save({filename:"hinnamuudatused.json",data:txt});$("ovMsg").textContent="Salvestatud."}catch(e){}return}}catch(e){}
  try{const u=URL.createObjectURL(new Blob([txt],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="hinnamuudatused.json";document.body.appendChild(a);a.click();a.remove();$("ovMsg").textContent="Laaditud alla: hinnamuudatused.json"}catch(e){$("ovMsg").textContent="Eksport ei õnnestunud."}}}
function ovEdit(li,id){const p=PIDX.get(id);if(!p)return;
 li.innerHTML=`<span>${esc(p.t)}</span><span class="pedit"><input type="text" inputmode="decimal" value="${p.p!=null?String(p.p).replace(".",","):""}" aria-label="Uus hind €/t" placeholder="€/t"><button type="button" class="xbtn" data-a="ok">Salvesta</button>${p.ov?`<button type="button" class="xbtn" data-a="rst">${p.own?"Eemalda":"Taasta algne"}</button>`:""}<button type="button" class="xbtn" data-a="no">Tühista</button></span>`;
 const inp=li.querySelector("input");inp.focus();inp.select();
 const ok=()=>{const v=parseFloat(inp.value.replace(",","."));if(!(v>0&&v<1000)){inp.style.borderColor="var(--warn)";return}ovSet(id,Math.round(v*100)/100)};
 inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();ok()}else if(e.key==="Escape")render()};
 li.querySelector('[data-a="ok"]').onclick=ok;li.querySelector('[data-a="no"]').onclick=()=>render();
 const r=li.querySelector('[data-a="rst"]');if(r)r.onclick=()=>ovSet(id,null)}
const big=v=>Math.round(v).toLocaleString("et-EE");

/* valikud */
function fillGrp(){const v=$("grp").value,n=G.map((g,i)=>Q.filter(q=>coOk(q)&&q.P.some(p=>p.g===i&&p.p!=null)).length);
 $("grp").innerHTML=`<optgroup label="Hinnaandmetega tooted">${G.map((g,i)=>`<option value="g${i}">${g} (${n[i]}${NAR.matches?"":" karjääri"})</option>`).join("")}</optgroup>`+
 `<optgroup label="Ainult maavara registrist (hinnad puuduvad)">${EXTRA.map(m=>`<option value="m:${m}">${m[0].toUpperCase()+m.slice(1)}</option>`).join("")}</optgroup>`;
 if(v)$("grp").value=v}
fillGrp();
function fillFr(want){const v=$("grp").value,sel=want??$("fr").value;
 if(!v.startsWith("g")){$("fr").innerHTML='<option value="">–</option>';$("fr").disabled=true;return}
 const gi=+v.slice(1);const c={},all=new Set();Q.forEach(q=>q.P.forEach(p=>{if(p.g!==gi||!p.nf)return;all.add(p.nf);if(coOk(q))c[p.nf]=(c[p.nf]||new Set()).add(q.id)}));
 /* valitud fraktsioon jääb alles ka siis, kui valitud ettevõtetel seda ei ole */
 if(all.has(sel)&&!c[sel])c[sel]=new Set();
 const ks=Object.keys(c).sort((a,b)=>{const A=a.split("/").map(x=>parseFloat(x.replace(",","."))),B=b.split("/").map(x=>parseFloat(x.replace(",",".")));return A[0]-B[0]||A[1]-B[1]});
 $("fr").disabled=false;$("fr").innerHTML='<option value="">Kõik fraktsioonid</option>'+ks.map(k=>`<option value="${k}">${k} (${c[k].size})</option>`).join("");
 if(ks.includes(sel))$("fr").value=sel}

let target=null,res=[],noPrice=[],sel=0,sortBy="cost",GEN=0,GSTAT="";
/* otsingu seis: vorm -> objekt ja tagasi (brauseri mälu, salvestused ja jagamislink) */
const stGet=()=>({la:$("la").value,pe:$("pesu").value,g:$("grp").value,f:$("fr").value,c:$("coord").value,q:$("qty").value,r:$("rate").value,l:$("load").value,v:$("valid").checked,n:$("nodata").checked,lv:$("lv").checked,s:sortBy,co:[...COS].sort()});
function stSet(o){COS=new Set(coKnown(o.co));coSync();$("grp").value=o.g;if(!$("grp").value)$("grp").value="g4";fillFr(o.f);$("fr").value=o.f;if($("fr").selectedIndex<0)$("fr").value="";$("coord").value=o.c;$("qty").value=o.q;$("rate").value=o.r;if(o.l!=null)$("load").value=o.l;
 $("valid").checked=o.v;$("nodata").checked=o.n;if(o.lv!=null)$("lv").checked=o.lv;if(o.la!=null)$("la").value=o.la;if(o.pe!=null)$("pesu").value=o.pe;sortBy=o.s==="dist"?"dist":"cost";setSort()}
/* valik muutus: loendite arvud, kaardi punktid ja rippmenüü selle järgi */
function coSync(){fillGrp();fillFr();MK.forEach(m=>{const on=coOk(m._q);if(on!==gPts.hasLayer(m))on?gPts.addLayer(m):gPts.removeLayer(m)});
 if(QPOPID!=null&&!coOk(Q.find(q=>q.id===QPOPID))){map.closePopup(QPOP);QSHEET.classList.remove("on");QPOPID=null}
 if(window.coUI)coUI()}
function store(){try{localStorage.setItem("ko2",JSON.stringify(stGet()))}catch(e){}}
function restore(){try{const o=JSON.parse(localStorage.getItem("ko2")||"null");if(!o)return false;stSet(o);return true}catch(e){return false}}
function setSort(){$("sCost").setAttribute("aria-pressed",sortBy==="cost");$("sDist").setAttribute("aria-pressed",sortBy==="dist")}

function matching(q){const v=$("grp").value;if(!v.startsWith("g"))return[];const gi=+v.slice(1),f=$("fr").value;
 const la=CRUSH.includes(gi)?+$("la").value:0,pe=SANDG.includes(gi)?$("pesu").value:"";
 return q.P.filter(p=>p.g===gi&&(!f||p.nf===f||(!p.nf&&(p.p==null||(p.ov&&p.p0==null))))&&(!la||(p.lam!=null&&p.lam<=la))&&(!pe||p.pe===pe))}
function attrUI(){const v=$("grp").value,gi=v.startsWith("g")?+v.slice(1):-1;$("laBox").hidden=!CRUSH.includes(gi);$("peBox").hidden=!SANDG.includes(gi)}
function badges(p){let b="";if(p.la)b+=`<span class="pill" title="${esc(p.las)}">${esc(p.la)}</span>`;if(p.pe)b+=`<span class="pill${p.pe==="pestud"?" on":""}" title="${esc(p.pes)}">${p.pe}${p.pe==="pesemata"&&/eeldus/.test(p.pes)?"*":""}</span>`;return b}
function run(){
 const pc=parseCoord(normalize($("coord").value)),P=$("parsed");
 if(pc.err){P.className="parsed err";P.textContent=pc.err;target=null;res=[];noPrice=[];render();draw();return}
 target=pc;
 P.className="parsed";P.textContent="";
 const valid=$("valid").checked,rate=num("rate",0.2),road=ROADF,load=Math.max(1,num("load",25)),v=$("grp").value;
 const tz=ZONE(pc.lat,pc.lon),TP=[pc.lat,pc.lon];target.zn=tz;const NR=netFrom(pc.lat,pc.lon,rate,load);RUNCTX={NR,TP,tz,rate,load};
 res=[];noPrice=[];
 const lv=$("lv").checked;
 for(const q of Q){
   if(valid&&!live(q))continue;
   if(!lv&&q.riik==="LV")continue;
   if(!coOk(q))continue;
   const rt=netRoute(NR,q,TP,tz,road,rate,load),km=rt.km,haul=rt.haul;
   if(v.startsWith("g")){
     const m=matching(q);const priced=m.filter(p=>p.p!=null);
     if(priced.length){const best=priced.reduce((a,b)=>a.p<=b.p?a:b);res.push({q,km,haul,rt,best,m,price:best.p,total:best.p+haul})}
     else if(m.length) noPrice.push({q,km,haul,rt,m,kind:"päringul"});
     else if($("nodata").checked&&!q.P.some(p=>!p.own)&&q.liik!=="Allmaakaevandus"&&q.liik!=="Merekarjäär"&&q.mat.some(x=>GMAT[+v.slice(1)].includes(x))) noPrice.push({q,km,haul,rt,m:[],kind:"puudub"});
   } else { const mm=v.slice(2); if(q.mat.includes(mm)) noPrice.push({q,km,haul,rt,m:[],kind:"puudub"}) }
 }
 if(sortBy==="dist"){noPrice.forEach(x=>res.push({q:x.q,km:x.km,haul:x.haul,rt:x.rt,best:x.m[0]||stub(x.q),m:x.m,price:null,total:null,np:x.kind}));noPrice=[]}
 res.sort(sortBy==="cost"?(a,b)=>a.total-b.total:(a,b)=>a.km-b.km);
 noPrice.sort((a,b)=>a.km-b.km);
 window._laUnknown=0;if(v.startsWith("g")&&CRUSH.includes(+v.slice(1))&&+$("la").value){const gi=+v.slice(1),f=$("fr").value;window._laUnknown=Q.filter(q=>coOk(q)&&(!valid||live(q))&&q.P.some(p=>p.g===gi&&(!f||p.nf===f)&&p.p!=null&&p.lam==null)).length}
 noPrice=noPrice.slice(0,10);sel=0;
 res.forEach(z=>{z.road=z.rt.road;z.min=z.rt.min??null;z.g=false});
 const gen=++GEN;
 GSTAT="";
 RESALL=res;res=res.slice(0,15);render();draw();store();
 if(window.svStale)svStale();
 if(window.API_URL&&v.startsWith("g")&&res.length)apiRefine(pc,gen);
 if(window.pmUpdate)pmUpdate();
}
let RUNCTX=null;
/* ---------- Pythoni server (FastAPI, api/main.py) ----------
   Kui window.API_URL on seatud, küsib leht hinnad ja järjestuse serverilt. Kui server ei vasta (tasuta server võib magada),
   jääb kehtima brauseris arvutatud tulemus, nii et kasutaja ei pea ootama. */
let RESALL=[];
async function apiRefine(pc,gen){
 const gi=+$("grp").value.slice(1);
 const body={lat:pc.lat,lon:pc.lon,toode:G[gi],fraktsioon:$("fr").value||"",la:+$("la").value||null,pesu:$("pesu").value||null,kogus:num("qty",0),
  veokulu:num("rate",0.2),koorem:Math.max(1,num("load",25)),lahim:sortBy==="dist",ilma_lati:!$("lv").checked,ettevotted:[...COS],top:80};
 const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),9000);
 GSTAT="Küsin tulemust Pythoni serverilt…";render();
 try{
  const r=await fetch(window.API_URL.replace(/\/$/,"")+"/api/otsi",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:ctl.signal});
  clearTimeout(tm);if(!r.ok)throw new Error("HTTP "+r.status);
  const d=await r.json();if(gen!==GEN)return;
  const by=new Map(d.tulemused.map(x=>[x.karjaar_id,x]));let n=0;
  RESALL.forEach(z=>{const s=by.get(z.q.id);if(s&&z.total!=null){z.total=s.kokku;z.haul=s.vedu;z.road=s.tee_km;if(s.min!=null)z.min=s.min;z.srv=1;n++}});
  RESALL.sort(sortBy==="cost"?(a,b)=>(a.total??1e9)-(b.total??1e9):(a,b)=>a.km-b.km);
  res=RESALL.slice(0,15);sel=0;GSTAT=`Hinnad ja järjestus: Pythoni server (${n} karjääri, ${d.teekond}).`;render();draw();store();
 }catch(e){clearTimeout(tm);if(gen!==GEN)return;GSTAT="Pythoni server ei vastanud (tasuta server võib magada) – tulemus on arvutatud brauseris.";render()}
}

function render(){
 try{if(QPOPID!=null){const q=Q.find(x=>x.id===QPOPID);if(q)qShow(qInfo(q))}}catch(e){}
 const o=$("out");if(!target){o.innerHTML="";if(window.tUpd)tUpd();return}
 const qty=num("qty",0),rate=num("rate",0.2),road=ROADF;
 let h=window.coBar?coBar():"";
 if(res.length){
  const r=res[sel],q=r.q;const dir=`https://www.google.com/maps/dir/?api=1&origin=${target.lat.toFixed(5)},${target.lon.toFixed(5)}&destination=${q.lat},${q.lon}`;
  if(GSTAT)h+=`<p class="hint">${esc(GSTAT)}</p>`;
  if(window._laUnknown)h+=`<p class="hint">LA-filter jätab välja ${window._laUnknown} karjääri, mille toote LA-klass ei ole avalikult teada.</p>`;
  h+=`<div class="best"><span class="tag">${sel===0?(sortBy==="cost"?"Odavaim kokku":(r.np?"Lähim karjäär (hind päringul)":"Lähim hinnaga karjäär")):"Valitud: "+(sel+1)+". koht"}</span>
  <h2>${esc(q.nimi)}</h2>${varuLine(q,qty)}
  ${r.rt.fer.length?`<div class="dist"><b>${r.rt.net?"":"~"}${fmtKm(r.road)} km</b><span>${r.rt.net?"mööda teid ja praamiga":"läbi sadamate"}, praam ${r.rt.fer.map(f=>esc(f.nimi)+" (~"+f.min+" min)").join(" + ")} · autoga ${r.rt.net?"":"~"}${fmtKm(r.rt.drive)} km + praamiga ${fmtKm(r.rt.fkm)} km${r.rt.net?" · sõiduaeg ~"+Math.round(r.rt.min)+" min k.a praam (ooteajata)":""} · linnulennult ${fmtKm(r.rt.air)} km</span></div>`+`<p class="hint ferry">Karjäär on ${ZN[q.zn]}, objekt ${ZN[target.zn]}. Veokulu sisaldab praamipileteid ${eur(r.rt.fee)} €/t: ${r.rt.fer.map(f=>esc(f.nimi)+" "+eur(f.pilet)+" € (KM-ga; "+esc(f.koos)+")").join("; ")}, arvestatud ilma KM-ta, edasi-tagasi (tagasi tühjalt) ja koormaga ${fmtKm(num("load",25))} t veoki kohta.<br>${r.rt.fer.map(f=>{const u=/veeteed/.test(f.src)?"https://www.veeteed.com/":"https://www.praamid.ee/";return `<a class="flink" href="${u}" target="_blank" rel="noopener">Piletid: ${esc(f.nimi)} ↗</a>`}).join("")}</p>`:(r.rt.net?`<div class="dist"><b>${fmtKm(r.road)} km</b><span>mööda teid · sõiduaeg ~${Math.round(r.rt.min)} min · linnulennult ${fmtKm(r.rt.air)} km ${bearing(target.lat,target.lon,q.lat,q.lon)} suunas</span></div>`:`<div class="dist"><b>${fmtKm(r.km)} km</b><span>linnulennult objektist ${bearing(target.lat,target.lon,q.lat,q.lon)} suunas · tee hinnanguliselt ~${fmtKm(r.km*road)} km${NETD?" (karjäär on teedevõrgust väljas)":NETERR?"":" (teedevõrk laadib…)"}</span></div>`)}
  ${r.price==null?`<div class="cost"><div><span>Materjal</span><b>päringul</b></div><div><span>Vedu</span><b>${eur(r.haul)} €/t</b></div><div class="tot"><span>Kokku</span><b>${eur(r.haul)} €/t<span class="cm"> + materjal</span></b></div></div>
  ${qty?`<div class="hint">Vedu ${big(qty)} t ≈ <b>${big(qty*r.haul)} €</b> ilma KM-ta. Materjali hinna küsi müüjalt${r.q.riik==="LV"&&r.np==="päringul"?" (LVM Vidzeme +371 29335178)":""}.</div>`:""}`:`<div class="cost"><div><span>Materjal</span><b>${eur(r.price)} €/t</b></div><div><span>Vedu</span><b>${eur(r.haul)} €/t</b></div><div class="tot"><span>Kokku</span><b>${eur(r.total)} €/t</b></div></div>
  ${qty?`<div class="hint">${big(qty)} t × ${eur(r.total)} €/t ≈ <b>${big(qty*r.total)} €</b> (materjal ${big(qty*r.price)} € + vedu ${big(qty*r.haul)} €, ilma KM-ta)</div>`:""}`}
  ${window.v2Best?v2Best(r,qty):""}
  <ul class="plist">${r.m.length?"":`<li><span>${esc(r.best.t)}</span><b>hind puudub${$("grp").value.startsWith("g")?`<button type="button" class="xbtn pe" data-own="${q.id}" title="Lisa oma hind" aria-label="Lisa oma hind">✎</button>`:""}</b></li>`}${r.m.map(p=>`<li><span>${esc(p.t)} ${badges(p)}${ageTag(p)}</span><b>${p.p!=null?eur(p.p)+" €/t":"päringul"}<button type="button" class="xbtn pe" data-pid="${p.id}" title="Muuda hinda" aria-label="Muuda hinda">✎</button></b></li>`).join("")}</ul>
  ${r.price!=null&&stale(r.best)===2?`<p class="hint stalew">⚠ Selle karjääri hinnakiri on ${ageM(r.best.d)} kuud vana (${fmtDate(r.best.d)}). Küsi müüjalt kehtiv hind ja paranda see siin nupuga ✎.</p>`:""}
  ${window.tMore?tMore(r):""}<div class="tdb">
  ${r.best.la?`<div class="src">LA allikas: ${esc(r.best.las)}</div>`:""}${r.best.pe?`<div class="src">Pesemine: ${esc(r.best.pes)}</div>`:""}
  ${q.riik==="LV"?`<p class="hint lvnote">Läti karjäär, Eesti piirist ${fmtKm(q.bkm)} km. Käibemaks Lätis 21%.</p>`:""}<dl><dt>Müüja</dt><dd>${esc(r.best.o||"–")}</dd>${q.luba?`<dt>Loa omanik / kaevandaja</dt><dd>${esc(q.kaev||"–")}</dd><dt>${q.riik==="LV"?"Kaevandamislimiit kehtib":"Luba kehtib"}</dt><dd>${fmtDate(q.kuni)}</dd>`:""}<dt>Koordinaadid</dt><dd><span class="mono" id="bc">${q.lat.toFixed(5)}, ${q.lon.toFixed(5)}</span> <button type="button" class="linkbtn tonly" data-cp="1">Kopeeri</button></dd></dl>
  ${r.best.n?`<div class="src">Märkus: ${esc(r.best.n)}</div>`:""}${q.mk?`<div class="src">Karjäär: ${esc(q.mk)}</div>`:""}
  ${r.best.own?`<div class="src">Allikas: ${r.best.lk?"jagamislink, saatja sisestatud hind":"oma hind, sisestatud"} ${fmtDate(r.best.d)}</div>`:`<div class="src">Allikas: <a href="${esc(r.best.s.split(" ")[0])}" target="_blank" rel="noopener">${esc(r.best.s)}</a></div>`}
  </div><div class="actions"><a class="btn" href="${dir}" target="_blank" rel="noopener">Teekond Google Mapsis</a><button class="btn ghost" type="button" id="cp" data-cp="1">Kopeeri koordinaadid</button>${window.tActs?tActs():""}</div></div>
  <div class="tbl"><table class="tk tk1"><thead><tr><th></th><th>Karjäär</th><th class="km">tee km</th><th class="km">€/t</th><th class="km">Kokku €/t</th>${window.zCo2?`<th class="km" title="Veo heide kg CO₂e tonni kohta">CO₂ kg/t</th>`:""}</tr></thead><tbody>
  ${res.map((x,i)=>`<tr data-i="${i}" class="${i===sel?"sel":""}"><td class="n">${i+1}</td><td class="kn">${esc(x.q.nimi)}<br><span class="tag2">${esc(x.best.t)}</span> ${badges(x.best)}</td><td class="km"><span data-u="km">${x.g||x.rt.net?fmtKm(x.road):"~"+fmtKm(x.road)}</span>${x.rt.fer.length?`<br><span class="tag2 fer">praam</span>`:""}</td><td class="pr" data-l="materjal">${x.price==null?(x.np==="puudub"?"puudub":"päringul")+($("grp").value.startsWith("g")?`<br><button type="button" class="xbtn pe addp" data-rpi="${i}">+ oma hind</button>`:""):eur(x.price)+oldMark(x.best)}${x.best&&x.best.ov?`<br><span class="tag2 own">${ovLbl(x.best)}</span>`:""}</td><td class="km kt" data-u="€/t">${x.total==null?"vedu "+eur(x.haul):eur(x.total)}</td>${window.zCo2?`<td class="km co2c">${n1(zCo2(x))}</td>`:""}</tr>`).join("")}
  </tbody></table></div>`+(window.v2After?v2After():"");
 } else if(COS.size&&window.coNone)h+=coNone();
 else if($("grp").value.startsWith("g")) h+=`<p class="empty">Selle toote ja fraktsiooniga hinnaga karjääri ei leitud. Vali „Kõik fraktsioonid" või lülita sisse „Näita ka hinnata karjääre".</p>`;
 if(noPrice.length){
  h+=`<h3 class="sub">${$("grp").value.startsWith("g")?"Lähimad ilma avaliku hinnata":"Lähimad karjäärid (hinnaandmed puuduvad)"}</h3>
  <div class="tbl"><table class="tk tk2"><thead><tr><th>Karjäär</th><th>Andmed</th><th class="km">km</th><th class="km">vedu €/t</th></tr></thead><tbody>
  ${noPrice.map(x=>`<tr class="np"><td>${esc(x.q.nimi)}<br><span class="tag2">${esc(x.q.kaev||"")}</span></td><td>${x.kind==="päringul"?"toode olemas, hind päringul"+(x.q.riik==="LV"?" (LVM)":"")+`<br><button type="button" class="xbtn pe addp" data-npi="${noPrice.indexOf(x)}">+ Lisa oma hind</button>`:"ainult registri maavara: "+esc(x.q.mat.join(", "))+($("grp").value.startsWith("g")?`<br><button type="button" class="xbtn pe addp" data-npi="${noPrice.indexOf(x)}">+ Lisa oma hind</button>`:"")}</td><td class="km"><span data-u="km">${fmtKm(x.km)}</span>${x.rt.fer.length?`<br><span class="tag2 fer">praam</span>`:""}</td><td class="km" data-l="vedu" data-u="€/t">${eur(x.haul)}</td></tr>`).join("")}
  </tbody></table></div>`;
 }
 o.innerHTML=h;if(window.v2Bind)v2Bind(o);if(window.lkSee)lkSee();if(window.tUpd)tUpd();
 o.querySelectorAll("[data-pid]").forEach(b=>b.onclick=()=>ovEdit(b.closest("li"),+b.dataset.pid));
 /* hinnata tooted: oma hinna lisamine otse tabelist */
 o.querySelectorAll("[data-npi]").forEach(b=>b.onclick=e=>{e.stopPropagation();const x=noPrice[+b.dataset.npi];if(x)priceRow(b.closest("tr"),x.q,x.m)});
 o.querySelectorAll("[data-rpi]").forEach(b=>b.onclick=e=>{e.stopPropagation();const x=res[+b.dataset.rpi];if(x)priceRow(b.closest("tr"),x.q,x.m)});
 o.querySelectorAll("[data-own]").forEach(b=>b.onclick=()=>{const q=Q.find(z=>z.id===+b.dataset.own);if(q)ownEdit(b.closest("li"),q,+$("grp").value.slice(1))});
 o.querySelectorAll("tbody tr[data-i]").forEach(tr=>tr.onclick=()=>{sel=+tr.dataset.i;render();draw();if(window.tRow)tRow()});
 o.querySelectorAll(".vvaru").forEach(d=>d.addEventListener("toggle",()=>{VOPEN=d.open}));
 o.querySelectorAll("[data-cp]").forEach(cp=>cp.onclick=()=>{const t=$("bc").textContent,was=cp.textContent;const ok=()=>{cp.textContent="Kopeeritud";setTimeout(()=>cp.textContent=was,1500)};
  const fb=()=>{const r=document.createRange();r.selectNodeContents($("bc"));const s=getSelection();s.removeAllRanges();s.addRange(r)};
  try{navigator.clipboard.writeText(t).then(ok,fb)}catch(e){fb()}});
}

/* kaart (Leaflet) */
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const EST_BOUNDS=[[57.3,21.65],[59.75,28.25]];
const map=L.map("map",{zoomControl:true,preferCanvas:true,minZoom:6,maxZoom:18,zoomSnap:.5,wheelPxPerZoomLevel:90,
  maxBounds:[[56.6,19.8],[60.6,30.2]],maxBoundsViscosity:.8,attributionControl:true}).fitBounds(EST_BOUNDS);
map.attributionControl.setPrefix(false);
map.createPane("landP").style.zIndex=350;map.createPane("lineP").style.zIndex=380;
const R=L.canvas({padding:.5}),RL=L.canvas({padding:.5,pane:"landP"}),RB=L.canvas({padding:.5,pane:"lineP"});
/* aluskaardid: töötavad arvutisse salvestatud failis; artifactis blokeerib turvapiirang välised pildid */
const TMS="https://tiles.maaamet.ee/tm/tms/1.0.0/";
const BASE={
  kontuur:null,
  kaart:L.tileLayer(TMS+"kaart@GMC/{z}/{x}/{y}.png",{tms:true,maxZoom:18,maxNativeZoom:18,attribution:"Aluskaart © Maa- ja Ruumiamet"}),
  satelliit:L.layerGroup([L.tileLayer(TMS+"foto@GMC/{z}/{x}/{y}.jpg",{tms:true,maxZoom:18,maxNativeZoom:18,attribution:"Ortofoto © Maa- ja Ruumiamet"}),
    L.tileLayer(TMS+"hybriid@GMC/{z}/{x}/{y}.png",{tms:true,maxZoom:18,maxNativeZoom:18})])
};
let baseName="kontuur";
/* kaardikihist sõltuvad värvid: valitud karjäär ja teekond (roheline), praamitee ning nende ääred */
function mapCol(){const a=baseName==="satelliit",g=baseName==="google",k=g||baseName==="kaart";
 /* Google'i kaardil on teekond tume, sest roheline, oranž ja punane tähistavad seal liiklust */
 return{line:g?"#17211d":null,pick:a?"#2df598":k?"#0a8f4f":css("--pick"),edge:a?"#04140c":k?"#ffffff":css("--halo"),fer:a?"#62e4ff":k?"#0b2f8a":css("--ferry"),fedge:a?"#00121c":k?"#ffffff":css("--ferry-halo")}}
/* praamitee: katkendjoon heleda (satelliidil tumeda) äärega, et see mere taustal välja paistaks */
function ferLine(p,w,g,C){L.polyline(p,{renderer:R,color:C.fedge,weight:w+3,opacity:.95,lineCap:"butt",interactive:false}).addTo(g);
 L.polyline(p,{renderer:R,color:C.fer,weight:w,opacity:1,dashArray:"10 5",lineCap:"butt",interactive:false}).addTo(g)}
/* vektor: maismaa, järved, rannajoon, riigipiir */
const GG=GEO;
const gLand=L.layerGroup().addTo(map),gLines=L.layerGroup().addTo(map);
let lyr={};
function buildGeo(){
  gLand.clearLayers();gLines.clearLayers();
  const sat=baseName!=="kontuur";
  const land=css("--land"),land2=css("--land2"),coast=css("--coast"),border=css("--border"),sea=css("--sea"),halo=css("--halo");
  map.getContainer().style.background=sat?"#0b1a26":sea;
  const fill=(g,c,o)=>L.geoJSON(g,{renderer:RL,interactive:false,style:{stroke:false,fill:true,fillColor:c,fillOpacity:o}});
  if(!sat){
    ["LVA","RUS","FIN"].forEach(k=>GG[k]&&fill(GG[k],land2,1).addTo(gLand));
    fill(GG.EST,land,1).addTo(gLand);
    fill(GG.LAKES,sea,1).addTo(gLand);
  }
  if(baseName==="google")return; /* Google'i kaardil on rannajoon ja piirid olemas */
  const line=(g,o)=>L.geoJSON(g,{renderer:RB,interactive:false,style:Object.assign({fill:false,lineJoin:"round"},o)});
  /* rannajoon = maismaa servad (k.a järved) */
  ["EST","LVA","RUS","FIN","LAKES"].forEach(k=>GG[k]&&line(GG[k],{color:sat?"#ffffff":coast,weight:sat?1.2:1.3,opacity:sat?.85:1}).addTo(gLines));
  /* riigipiir: hele alusjoon + tume katkendjoon */
  line(GG.BORDER,{color:halo,weight:7,opacity:sat?.55:.9}).addTo(gLines);
  line(GG.BORDER,{color:border,weight:3,dashArray:"9 6",opacity:1}).addTo(gLines);
}
const NAMES=[["EESTI",58.75,25.6],["LÄTI",57.62,25.2],["VENEMAA",58.3,28.1],["SOOME",59.98,24.3],["Läänemeri",57.85,21.95],["Soome laht",59.72,26.0],["Peipsi järv",58.95,27.2],["Liivi laht",57.95,23.6]];
const gNames=L.layerGroup().addTo(map);
NAMES.forEach(([t,la,lo])=>L.marker([la,lo],{interactive:false,keyboard:false,icon:L.divIcon({className:"mlabel"+(/^[A-ZÄÕÖÜ]+$/.test(t)?" cty":" wtr"),html:t,iconSize:null})}).addTo(gNames));
/* karjäärid */
const gPts=L.layerGroup().addTo(map),gRes=L.layerGroup().addTo(map);
const MK=new Map();
Q.forEach(q=>{const m=L.circleMarker([q.lat,q.lon],{renderer:R,radius:3,weight:1,fillOpacity:1});m._q=q;
  m.on("mouseover",()=>{const mm=matching(q).filter(p=>p.p!=null);const pr=mm.length?Math.min(...mm.map(p=>p.p)):null;
    m.bindTooltip(`<b>${esc(q.nimi)}</b><br>${pr!=null?"alates "+eur(pr)+" €/t":esc(q.mat.join(", "))}${target?" · "+fmtKm(hav(target.lat,target.lon,q.lat,q.lon))+" km linnulennult":""}`,{direction:"top",offset:[0,-4]}).openTooltip()});
  m.on("click",e=>{L.DomEvent.stopPropagation(e);m.closeTooltip();qClick(q)});
  m.addTo(gPts);MK.set(q.id,m)});
/* ---------- karjääri infokaart (avaneb punktile vajutades) ---------- */
const QPOP=L.popup({className:"qpop",maxWidth:360,minWidth:250,maxHeight:380,autoPanPadding:[16,16],closeButton:true});
let QPOPID=null;
QPOP.on("remove",()=>{if(!QSHEET.classList.contains("on"))QPOPID=null});
/* kitsal ekraanil (telefon) avaneb info kaardi allservas lehena, sest hüpikaken ei mahu ära */
const QSHEET=L.DomUtil.create("div","qsheet qpop",map.getContainer());
QSHEET.innerHTML='<button type="button" class="qx" aria-label="Sulge">×</button><div class="qbody"></div>';
L.DomEvent.disableClickPropagation(QSHEET);L.DomEvent.disableScrollPropagation(QSHEET);
QSHEET.querySelector(".qx").onclick=()=>{QSHEET.classList.remove("on");QPOPID=null};
map.on("click",()=>{if(QSHEET.classList.contains("on")){QSHEET.classList.remove("on");QPOPID=null}});
const qNarrow=()=>map.getSize().x<520;
function qShow(html){if(QSHEET.classList.contains("on"))QSHEET.querySelector(".qbody").innerHTML=html;else if(map.hasLayer(QPOP))QPOP.setContent(html)}
function qClick(q){
  if(MODE!=="proj"){const i=res.findIndex(z=>z.q.id===q.id);if(i>=0&&i!==sel){sel=i;render();draw()}}
  openQInfo(q)}
function openQInfo(q){
  QPOPID=q.id;
  if(qNarrow()){map.closePopup(QPOP);const b=QSHEET.querySelector(".qbody");b.innerHTML=qInfo(q);b.scrollTop=0;QSHEET.classList.add("on");return}
  QSHEET.classList.remove("on");
  const ms=map.getSize();QPOP.options.maxWidth=Math.min(360,ms.x-64);QPOP.options.minWidth=Math.min(250,QPOP.options.maxWidth);QPOP.options.maxHeight=Math.max(180,Math.min(380,ms.y-110));
  QPOP.setLatLng([q.lat,q.lon]).setContent(qInfo(q)).openOn(map)}
/* infokaardil: hinna muutmine ja oma hinna lisamine (ka karjäärile, mille hinnakirjas toodet pole) */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-qown]");if(!b)return;e.preventDefault();e.stopPropagation();
 const q=Q.find(z=>z.id===+b.dataset.qown);if(!q)return;const box=b.parentNode;box.classList.add("pedit2");ownEdit(box,q,+$("grp").value.slice(1),()=>qShow(qInfo(q)))},true);
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-qpe]");if(!b)return;e.preventDefault();e.stopPropagation();
 const id=+b.dataset.qpe,p=PIDX.get(id);if(!p)return;const td=b.closest("td");td.style.whiteSpace="normal";
 td.innerHTML=`<span class="pedit"><input type="text" inputmode="decimal" value="${p.p!=null?String(p.p).replace(".",","):""}" placeholder="€/t" aria-label="Hind €/t ilma KM-ta"><button type="button" class="xbtn" data-a="ok">Salvesta</button>${p.ov?`<button type="button" class="xbtn" data-a="rst">${p.own?"Eemalda":"Taasta algne"}</button>`:""}<button type="button" class="xbtn" data-a="no">Tühista</button></span>`;
 const inp=td.querySelector("input");inp.focus();inp.select();
 const ok=()=>{const v=parseFloat(inp.value.replace(",","."));if(!(v>0&&v<1000)){inp.style.borderColor="var(--warn)";return}ovSet(id,Math.round(v*100)/100)};
 const back=()=>qShow(qInfo(p.q));
 inp.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();ok()}else if(ev.key==="Escape")back()};
 td.querySelector('[data-a="ok"]').onclick=ok;td.querySelector('[data-a="no"]').onclick=back;const r=td.querySelector('[data-a="rst"]');if(r)r.onclick=()=>ovSet(id,null)},true);
function monthsTo(d){const m=(d||"").match(/^(\d{4})-(\d{2})/);if(!m)return null;const n=new Date();return (m[1]-n.getFullYear())*12+(m[2]-(n.getMonth()+1))}
/* ---------- maavaravarud (maavarade register, mäeeraldiste eksport) ---------- */
/* VARU[id] = [[kasutusala, ühik, plokkide jääkvaru, kaevandatav jääkvaru, 5 a keskm. kaevandatud/a, jooksva aasta kaevandatud, max aastamäär, loa keskm. aastamäär, ammendumise aasta, max-aastamääraga korrigeeritud kaevandatav varu], ...] */
const VCLS=k=>/liiv/.test(k)?"liiv":/kruus/.test(k)?"kruus":/lubjakivi/.test(k)?"lubjakivi":/dolokivi/.test(k)?"dolokivi":/savi/.test(k)?"savi":/turvas/.test(k)?"turvas":"muu";
const VDENS={liiv:1.7,kruus:1.9,lubjakivi:2.5,dolokivi:2.5,savi:1.9,turvas:1,muu:2};
const GCLS=[["liiv"],["liiv"],["kruus","liiv"],["kruus"],["kruus"],["kruus"],["lubjakivi","dolokivi"],["kruus","lubjakivi","dolokivi"],[],["kruus","lubjakivi","dolokivi"],[],[],[]];
const vT=(e,x)=>x*1000*(e[1]==="tuh.t"?1:VDENS[VCLS(e[0])]);
const vNum=x=>Math.round(x).toLocaleString("et-EE");
const vN1=x=>(Math.round(x*10)/10).toLocaleString("et-EE");
const vAv=e=>e[9]>0?Math.min(e[3],e[9]):e[3];
const vCap=e=>e[6]>0?e[6]:e[7]>0?e[7]:0;
/* kokku tonnides antud tootegrupi materjalile: kaevandatav varu, 5 a keskmine, vaba aastamaht (aastamäär − 5 a keskmine) */
function qVaru(q,g){const V=VARU[q.id];if(!V)return null;const cl=g==null||g===""||isNaN(g)?null:GCLS[g];if(cl&&!cl.length)return null;
 const E=V.filter(e=>!cl||cl.includes(VCLS(e[0])));if(!E.length)return null;
 let kj=0,m5=0,free=0,cap=true,me=null;
 E.forEach(e=>{kj+=vT(e,vAv(e));m5+=vT(e,e[4]);if(e[10]){me=me||e}else{const c=vCap(e);if(c>0)free+=vT(e,Math.max(0,c-e[4]));else cap=false}});
 /* mäeeraldise aastamäär kehtib kõigile kasutusaladele kokku: arvesta üks kord, miinus kogu mäeeraldise 5 a keskmine */
 if(me){const c=vCap(me);if(c>0){const all=V.reduce((S,e)=>S+(e[10]?e[4]:0),0);free+=vT(me,Math.max(0,c-all))}else cap=false}
 return{kj,m5,free:cap?free:null,E}}
function curG(){const v=$("grp").value;return v&&v[0]==="g"?+v.slice(1):null}
let VOPEN=false;
const varuBox=(sum,body)=>`<details class="vinfo vvaru"${VOPEN?" open":""}><summary>${sum}</summary><div class="vbody">${body}</div></details>`;
function varuLine(q,qty){if(!q.luba)return"";const V=qVaru(q,curG());if(!V){return VARU[q.id]||q.riik!=="EE"?"":varuBox("Maavaravaru",`Maavaravaru andmed registris puuduvad.`)}
 const w=qty>V.kj?` <span class="pill warn">kogus ületab varu</span>`:V.free!=null&&qty>V.free?` <span class="pill warn">üle ühe aasta vaba mahu</span>`:"";
 const cls=[...new Set(V.E.map(e=>VCLS(e[0])))].join(", ");
 return varuBox(`Maavaravaru${w}`,`<ul><li>Kaevandatav ${cls}: <b>~${vNum(V.kj)} t</b></li>${V.free!=null?`<li>Vaba aastamaht: ~${vNum(V.free)} t/a</li>`:""}${V.m5>0?`<li>Viimase 5 a keskmine kaevandamine: ~${vNum(V.m5)} t/a</li>`:""}</ul><p class="vnote">Maavarade register, seis ${VARUSEIS}. Kaevandatav jääkvaru maa sees, mitte laoseis.</p>`)}
function varuSec(q){const V=VARU[q.id];if(!q.luba)return"";
 if(!V||!V.length)return q.riik==="EE"?`<div class="qsec tag2">Maavaravaru andmed registris puuduvad (luba ei kehti või andmeid pole).</div>`:"";
 const me=V.find(e=>e[10]&&vCap(e)>0),mu=me&&(me[1]==="tuh.t"?"tuh t":"tuh m³");
 return `<div class="qsec"><details class="vinfo qvaru"><summary>Maavaravaru</summary><div class="vbody"><div class="qlab">Register ${VARUSEIS}</div><table class="qp"><tbody>`+V.map(e=>{const u=e[1]==="tuh.t"?"tuh t":"tuh m³",av=vAv(e),c=e[10]?0:vCap(e);
  return `<tr><td>${esc(e[0])}<br><span class="tag2">kaevandatud 5 a keskm. ${vN1(e[4])} ${u}/a${c>0?` · ${e[6]>0?"max":"loa"} aastamäär ${vN1(c)} ${u}/a`:""}${e[8]>0&&av>0?` · ammendub ~${e[8]}`:""}</span></td><td class="km">${vN1(av)} ${u}<br><span class="tag2">≈ ${vNum(vT(e,av))} t</span></td></tr>`}).join("")+
  `</tbody></table>${me?`<div class="tag2">Mäeeraldise ${me[6]>0?"maksimaalne":"loa"} aastamäär ${vN1(vCap(me))} ${mu}/a (kõik kasutusalad kokku).</div>`:""}<div class="tag2">Kaevandatav jääkvaru maa sees, mitte laoseis. Tonnid on hinnang mahukaalu järgi (liiv 1,7, kruus 1,9, lubja- ja dolokivi 2,5 t/m³).</div></div></details></div>`}
function qInfo(q){
  const row=(k,v)=>v==null||v===""?"":`<tr><th>${k}</th><td>${v}</td></tr>`;
  const [Nn,E]=LE.toLest(q.lat,q.lon);
  /* loa staatus */
  let st="";
  if(q.kuni){const mt=monthsTo(q.kuni);st=q.kuni<TODAY?` <span class="pill warn">luba lõppenud</span>`:mt!=null&&mt<12?` <span class="pill warn">lõpeb ${mt<=1?"lähikuul":mt+" kuu pärast"}</span>`:""}
  const zn=q.zn&&q.zn!=="MA"?ZN[q.zn]:"";
  let h=`<div class="qi"><div class="qh"><b>${esc(q.nimi)}</b><span class="tag2">${esc(q.liik||"")}${q.mat.length?" · "+esc(q.mat.join(", ")):""}</span></div><table class="qt">`;
  h+=row(q.riik==="LV"?"Kaevandaja":q.luba?"Loa omanik":"Tootja",esc(q.kaev||"–"));
  if(q.luba){h+=row(q.riik==="LV"?"Limiidi nr":"Loa number",esc(q.luba));h+=row("Kehtib kuni",(q.kuni?fmtDate(q.kuni):"–")+st)}
  h+=row("Mäeeraldis",q.ha!=null?String(q.ha).replace(".",",")+" ha":"");
  h+=row("Asukoht",`${q.lat.toFixed(5)}, ${q.lon.toFixed(5)}<br><span class="tag2">L-EST97 X ${Math.round(Nn)}, Y ${Math.round(E)}${zn?" · "+zn:""}</span>`);
  if(q.riik==="LV")h+=row("Riik",`Läti${q.bkm!=null?" · Eesti piirist ~"+fmtKm(q.bkm)+" km":""}`);
  if(q.mk)h+=row("Märkus",esc(q.mk));
  h+=`</table>`;
  /* kaugus ja hind valitud objektini */
  if(MODE!=="proj"&&target){
    const z=res.find(x=>x.q.id===q.id)||noPrice.find(x=>x.q.id===q.id);let rt=z&&z.rt;
    if(!rt){const rate=num("rate",0.2),road=ROADF,load=Math.max(1,num("load",25));rt=netRoute(netFrom(target.lat,target.lon,rate,load),q,[target.lat,target.lon],target.zn||ZONE(target.lat,target.lon),road,rate,load)}
    const ri=res.findIndex(x=>x.q.id===q.id);
    h+=`<div class="qsec"><div class="qlab">Objektini</div>${fmtKm(rt.km)} km ${rt.net?"mööda teid":"(hinnang)"}${rt.min!=null?" · ~"+Math.round(rt.min)+" min":""}${rt.fer&&rt.fer.length?` · <span class="tag2 fer">praam: ${rt.fer.map(f=>esc(f.nimi)).join(", ")}</span>`:""}<br>Vedu ${eur(rt.haul)} €/t`;
    if(ri>=0&&res[ri].total!=null)h+=` · <b>koos materjaliga ${eur(res[ri].total)} €/t</b> <span class="tag2">(${ri+1}. koht)</span>`;
    h+=`</div>`}
  if(MODE==="proj"&&PRES){const n=PRES.rows.filter(x=>x.pick&&x.pick.q.id===q.id).length;if(n)h+=`<div class="qsec"><div class="qlab">Projektis</div>valitud ${n} kihile</div>`}
  h+=varuSec(q);
  /* tooted ja hinnad */
  const mset=new Set(MODE!=="proj"?matching(q):[]);
  if(q.P.length){
    const P=[...q.P].sort((a,b)=>a.g-b.g||(a.p??1e9)-(b.p??1e9));
    h+=`<div class="qsec"><div class="qlab">Tooted ja hinnad (${P.length})</div><table class="qp"><tbody>`+P.map(p=>`<tr${mset.has(p)?' class="on"':""}><td>${esc(p.t)}${p.fr&&!String(p.t).includes(p.fr)?" "+esc(p.fr):""}${p.la?`<br><span class="tag2">${esc(p.la)}${p.pe?" · "+esc(p.pe):""}</span>`:p.pe?`<br><span class="tag2">${esc(p.pe)}</span>`:""}</td><td class="km" data-qtd="${p.id}">${p.p!=null?eur(p.p)+" €/t"+oldMark(p):"päringul"}<button type="button" class="xbtn pe" data-qpe="${p.id}" title="${p.p!=null?"Muuda hinda":"Lisa oma hind"}" aria-label="${p.p!=null?"Muuda hinda":"Lisa oma hind"}">✎</button>${p.d?`<br><span class="tag2">${p.ov?ovLbl(p)+" ":""}${fmtDate(p.d)}</span>`:""}</td></tr>`).join("")+`</tbody></table>`;
    const ops=[...new Set(P.map(p=>p.o).filter(Boolean))];if(ops.length)h+=`<div class="tag2">Müüja: ${ops.map(esc).join(", ")}</div>`;
    h+=`</div>`}
  else h+=`<div class="qsec tag2">Hinnakirja andmeid pole – hind tuleb küsida loa omanikult.${MODE!=="proj"&&$("grp").value.startsWith("g")?`<div class="qown"><button type="button" class="xbtn pe addp" data-qown="${q.id}">+ Lisa oma hind: ${esc(ownName(+$("grp").value.slice(1),$("fr").value))}</button></div>`:""}</div>`;
  /* lingid */
  const srcs=[...new Set(q.P.map(p=>p.s).filter(s=>s&&/^https?:/.test(s)))].slice(0,3);
  const host=u=>{try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return u}};
  const reg=REGSRC(q),ru=reg.split(" ")[0];
  h+=`<div class="qlinks">${srcs.map(u=>`<a class="flink" href="${esc(u)}" target="_blank" rel="noopener">Hinnakiri: ${esc(host(u))}</a>`).join("")}${q.luba?`<a class="flink" href="${esc(ru)}" target="_blank" rel="noopener">${q.riik==="LV"?"LVĢMC register":"Maavarade register"}</a>`:""}<a class="flink" href="https://www.google.com/maps/search/?api=1&query=${q.lat},${q.lon}" target="_blank" rel="noopener">Google Maps</a></div>`;
  return h+`</div>`}
function rad(){const z=map.getZoom();return z<8?2.4:z<10?3.2:z<12?4.5:6}
let lastKey="",AUTOFIT=true;
/* valitud karjääri nimesilt: kui see jääks kaardi servast välja, nihkub see kaardi sisse */
let LBL=null,LBC=null;
function lblW(t){LBC=LBC||document.createElement("canvas").getContext("2d");LBC.font='600 12px "Public Sans",system-ui,sans-serif';return Math.ceil(LBC.measureText(t).width)+16}
function lblFix(){const e=LBL&&LBL.m._icon;if(!e)return;const W=map.getSize().x,px=map.latLngToContainerPoint(LBL.m.getLatLng()).x;
 e.style.marginLeft=((px<0||px>W?px+10:Math.max(6,Math.min(px+10,W-LBL.w-6)))-px)+"px"}
map.on("moveend",lblFix);
function draw(){
  if(MODE==="proj"){LBL=null;drawProj();return}
  const MC=mapCol(),on=css("--dot-on"),off=css("--dot"),acc=MC.pick,ink=css("--ink"),pan=css("--panel"),sat=baseName!=="kontuur";
  const r=rad();
  const gv=$("grp").value,mm=gv.startsWith("m:")?gv.slice(2):null,NP=new Set(noPrice.map(x=>x.q.id));
  MK.forEach(m=>{if(!coOk(m._q))return;const h=matching(m._q).length>0||(mm&&m._q.mat.includes(mm))||NP.has(m._q.id);m.setStyle({radius:h?r+.6:r*.85,color:sat?"#000":pan,weight:sat?.8:.6,fillColor:h?(sat?"#ffe066":on):(sat?"#cfd8dc":off)});if(h)m.bringToFront()});
  gRes.clearLayers();LBL=null;
  if(!target)return;
  const T=[target.lat,target.lon];
  const rl=(z,st,edge)=>z.rt.path.forEach(s=>{if(!s.f)L.polyline(s.p,Object.assign({renderer:R,interactive:false},st)).addTo(gRes);else if(!edge)ferLine(s.p,Math.max(2.6,st.weight),gRes,MC)});
  /* distantsikaardi värvilisel taustal: teekond tume heleda äärega, parimatel punktidel valge rõngas */
  const PM=!!(window.pmOn&&pmOn()),RC=PM?"#17211d":MC.line||acc;
  res.forEach((z,i)=>{if(i!==sel)rl(z,{color:RC,weight:PM?1.5:sat?1.8:1.3,opacity:PM?.6:sat?.85:.55})});
  res.forEach((z,i)=>{const m=L.circleMarker([z.q.lat,z.q.lon],{renderer:R,radius:i===sel?r+5:r+2.5,color:PM?"#fff":pan,weight:i===sel?(PM?3:2.5):(PM?2:1),fillColor:acc,fillOpacity:1});if(window.tTol)tTol(m);
    m.on("click",e=>{L.DomEvent.stopPropagation(e);m.closeTooltip();qClick(z.q)});
    m.bindTooltip(`${i+1}. ${esc(z.q.nimi)} · ${z.total==null?"hind päringul":eur(z.total)+" €/t"}`,{direction:"top",offset:[0,-6]});m.addTo(gRes)});
  noPrice.forEach(x=>{rl(x,{color:PM?RC:ink,weight:1,opacity:PM?.6:.35,dashArray:"4 5"});
    const m=L.circleMarker([x.q.lat,x.q.lon],{renderer:R,radius:r+2.5,color:acc,weight:2,fillColor:pan,fillOpacity:1});if(window.tTol)tTol(m);
    m.on("click",function(e){L.DomEvent.stopPropagation(e);this.closeTooltip();qClick(x.q)}).bindTooltip(`${esc(x.q.nimi)} · ${x.kind==="päringul"?"toode olemas, hind päringul":"registri maavara: "+esc(x.q.mat.join(", "))} · ${fmtKm(x.km)} km`,{direction:"top",offset:[0,-6]}).addTo(gRes)});
  const b=res[sel];
  const gp=b&&baseName==="google"&&window.lkPath?lkPath(b.q):null;
  if(gp)[{color:MC.edge,weight:7,opacity:.95},{color:RC,weight:3.6,opacity:1}].forEach(s=>L.polyline(gp,{renderer:R,interactive:false,...s}).addTo(gRes));
  if(b){if(!gp){rl(b,{color:PM?"#fff":MC.edge,weight:7,opacity:.95},true);rl(b,{color:RC,weight:3.6,opacity:1})}!gp&&b.rt.fer.length&&b.rt.path.filter(s=>s.f).forEach(s=>[s.p[0],s.p[s.p.length-1]].forEach(pp=>L.circleMarker(pp,{renderer:R,radius:5,color:MC.fer,weight:2.5,fillColor:MC.fedge,fillOpacity:1,interactive:false}).addTo(gRes)));
    const t=`${b.q.nimi} · ${b.total==null?"hind päringul":eur(b.total)+" €/t"}`;
    LBL={w:lblW(t),m:L.marker([b.q.lat,b.q.lon],{interactive:false,icon:L.divIcon({className:"mbest",html:esc(t),iconSize:null,iconAnchor:[-10,28]})}).addTo(gRes)};lblFix()}
  L.marker(T,{interactive:false,icon:L.divIcon({className:"mtarget",html:'<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="8" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M17 1v9M17 24v9M1 17h9M24 17h9" stroke="currentColor" stroke-width="2.5"/></svg>',iconSize:[34,34],iconAnchor:[17,17]})}).addTo(gRes);
  /* uue otsingu korral suumi objektile ja parimatele */
  const key=T.join(",")+"|"+$("grp").value+"|"+$("fr").value;
  if(key!==lastKey){lastKey=key;if(!AUTOFIT)return;AUTOFIT=false;const pts=[T,...res.slice(0,5).map(z=>[z.q.lat,z.q.lon]),...(res[0]?res[0].rt.path.flatMap(s=>s.p):[]),...noPrice.slice(0,res.length?(NAR.matches?0:3):5).map(x=>[x.q.lat,x.q.lon])];map.stop();map.fitBounds(L.latLngBounds(pts).pad(.25),{maxZoom:12,animate:false})}
}
map.on("zoomend",draw);
map.on("click",e=>{if(MODE==="proj"){pjMapClick(e.latlng);return}$("coord").value=e.latlng.lat.toFixed(5)+", "+e.latlng.lng.toFixed(5);$("ex").hidden=true;run()});
/* kihivalik */
function setBase(n){
  if(n!=="kontuur"&&!window.LOCAL){$("mnote").hidden=false;return}
  Object.values(BASE).forEach(l=>l&&map.hasLayer(l)&&map.removeLayer(l));
  baseName=n;if(BASE[n])BASE[n].addTo(map);
  if(BASE[n])BASE[n].eachLayer?BASE[n].eachLayer(l=>l.bringToBack&&l.bringToBack()):BASE[n].bringToBack();
  document.querySelectorAll("#layers button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.l===n));
  document.querySelector(".mapp").classList.toggle("sat",n!=="kontuur");document.querySelector(".mapp").classList.toggle("aero",n==="satelliit");document.querySelector(".mapp").classList.toggle("goo",n==="google");
  if(window.gBase)gBase(n);buildGeo();draw();try{localStorage.setItem("kbase",n)}catch(e){}
}
document.querySelectorAll("#layers button").forEach(b=>b.onclick=()=>setBase(b.dataset.l));
/* mäeeraldiste piirid: Maa- ja Ruumiameti maavarade registri WMS (laaditakse otse kasutaja brauserisse) */
map.createPane("meP").style.zIndex=360;map.getPane("meP").style.pointerEvents="none";
const ME_MINZ=8;
const ME=window.LOCAL?L.tileLayer.wms("https://teenus.maaamet.ee/ows/maardlad",{pane:"meP",layers:"maeeraldis_tm_aktiivne,maeeraldis_taotletav,maeeraldis_aktiivne,Maaaines",format:"image/png",transparent:true,version:"1.3.0",crs:L.CRS.EPSG4326,minZoom:ME_MINZ,maxZoom:19,opacity:.9,attribution:"Mäeeraldised: Maa- ja Ruumiamet, maavarade register"}):null;
let meOn=false;
function meZoomNote(){const z=$("meZoom");if(z)z.textContent=meOn&&map.getZoom()<ME_MINZ?"(suumi lähemale)":""}
function setMe(on){
  if(on&&!ME){$("mnote").hidden=false;return}
  meOn=!!on;$("meBtn").setAttribute("aria-pressed",meOn);$("meLeg").hidden=!meOn;
  if(ME){if(meOn)ME.addTo(map);else map.removeLayer(ME)}
  meZoomNote();try{localStorage.setItem("kme",meOn?"1":"0")}catch(e){}}
$("meBtn").onclick=()=>setMe(!meOn);
if(ME){const im=$("meImg");im.onload=()=>{im.hidden=false};im.onerror=()=>{im.hidden=true};im.src="https://teenus.maaamet.ee/ows/maardlad?service=WMS&version=1.3.0&request=GetLegendGraphic&layer=maeeraldis_aktiivne&format=image/png&sld_version=1.1.0"}
map.on("zoomend",meZoomNote);
{let v=null;try{v=localStorage.getItem("kme")}catch(e){}if(window.LOCAL&&v!=="0")setMe(true)}
$("fitEst").onclick=()=>map.fitBounds(EST_BOUNDS);
$("fitRes").onclick=()=>{if(MODE==="proj"){pjFit();return}if(!target)return;map.fitBounds(L.latLngBounds([[target.lat,target.lon],...res.slice(0,5).map(z=>[z.q.lat,z.q.lon]),...noPrice.slice(0,res.length?(NAR.matches?0:3):5).map(x=>[x.q.lat,x.q.lon])]).pad(.25),{maxZoom:13})};
buildGeo();
try{const k=localStorage.getItem("kbase");if(k&&BASE[k]&&window.LOCAL)setBase(k)}catch(e){}
const retheme=()=>{buildGeo();draw()};
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",retheme);
new MutationObserver(retheme).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
new ResizeObserver(()=>map.invalidateSize()).observe($("map"));

/* nupuvajutus ja Enter (Enter käivitab sama nupu); vormi saatmist ei kasutata, sest osa manustatud lehti keelab selle */
$("frm").querySelector("[type=submit]").addEventListener("click",e=>{e.preventDefault();$("ex").hidden=true;AUTOFIT=true;lastKey="";run()});
$("frm").addEventListener("submit",e=>e.preventDefault());
$("grp").addEventListener("change",()=>{fillFr();attrUI();run()});
["fr","valid","nodata","la","pesu","lv"].forEach(id=>$(id).addEventListener("change",run));
["qty","rate"].forEach(id=>$(id).addEventListener("input",()=>{if(target)run()}));
/* veoki koorem on veograafiku seadetes ja kehtib mõlemas režiimis */
$("load").addEventListener("input",()=>{if(PJ){PJ.load=$("load").value;pjSave()}store();if(MODE==="proj")pjSchedule();else{PRES=null;if(target)run()}});
$("coord").addEventListener("input",()=>$("ex").hidden=true);
$("sCost").onclick=()=>{sortBy="cost";setSort();run()};$("sDist").onclick=()=>{sortBy="dist";setSort();run()};
const FIRSTVISIT=!restore();
if(!FIRSTVISIT){$("ex").hidden=true}else{$("grp").value="g4";fillFr();$("fr").value="0/32";$("coord").value="59.18000, 25.17000"}
attrUI();
ovBar();
run();

/* ================= PROJEKTI REŽIIM + KIHI KALKULAATOR ================= */
var MODE="one";
/* puistetihedus t/m³ ja tihendustegur (tihendatud kiht / puistes), eeldused – kasutaja saab muuta */
const DEF={0:[1.6,1.15],1:[1.6,1.15],2:[1.8,1.2],3:[1.7,1.2],4:[1.65,1.3],5:[1.55,1.3],6:[1.5,1.4],7:[1.6,1.25],8:[1.3,1.15],9:[1.5,1.0],10:[1.5,1.3],11:[1.4,1.25],12:[1.7,1.2]};
/* eeltäidised: [tootegrupp, fraktsioon, paksus cm, laiendus m (kihi laius = katte laius + laiendus)] */
const PRESET={
 soidutee:{nimi:"Sõidutee",B:6,L:[[6,"0/32",15,.5],[6,"0/63",20,1],[0,"",30,1.5]]},
 kergtee:{nimi:"Kergliiklustee",B:3,L:[[6,"0/32",12,.3],[6,"0/63",15,.5],[0,"",25,.8]]},
 konnitee:{nimi:"Kõnnitee",B:2.5,L:[[6,"0/32",15,.3],[0,"",20,.6]]},
 parkla:{nimi:"Parkla / plats",B:10,L:[[6,"0/32",15,.4],[6,"0/63",25,.8],[0,"",30,1.2]]}
};
/* fraktsioonid tootegrupi kaupa; arvutatakse uuesti, kui ettevõtete valik muutub */
function frList(g){const k=coKey();if(frList.k!==k){frList.k=k;frList.v=G.map((_,gi)=>{const c={};Q.forEach(q=>coOk(q)&&q.P.forEach(p=>{if(p.g===gi&&p.nf&&p.p!=null)c[p.nf]=(c[p.nf]||new Set()).add(q.id)}));
 return Object.keys(c).sort((a,b)=>{const A=a.split("/").map(x=>parseFloat(x.replace(",","."))),B=b.split("/").map(x=>parseFloat(x.replace(",",".")));return A[0]-B[0]||A[1]-B[1]}).map(k=>[k,c[k].size])})}
 return frList.v[g]||[]}
const uid=()=>Math.random().toString(36).slice(2,9);
const pf=(v,d)=>{const x=parseFloat(String(v??"").replace(",","."));return isFinite(x)?x:d};
const n2=v=>v==null?"–":(Math.round(v*100)/100).toString().replace(".",",");
function mkLayer(g,f,h,w){const d=DEF[g]||[1.6,1.2];return{id:uid(),g,f,la:"0",pe:"",h,w,rho:d[0],k:d[1]}}
function presetLayers(key,B){const P=PRESET[key];return P.L.map(([g,f,h,e])=>mkLayer(g,f,h,+(B+e).toFixed(2)))}
function mkSeg(n,prev){return{id:uid(),nimi:"Lõik "+n,a:"",b:"",len:"",B:prev?prev.B:6,layers:prev?prev.layers.map(l=>Object.assign({},l,{id:uid()})):presetLayers("soidutee",6),...(prev&&prev.nt?{nt:prev.nt,...(prev.nk?{nk:prev.nk}:{}),...(prev.kt?{kt:prev.kt}:{})}:{})}}
let PJ=null,PRES=null,LASTC=null,pjKey="",pjTimer=null;
function pjLoad(){try{PJ=JSON.parse(localStorage.getItem("kproj")||"null")}catch(e){PJ=null}
 if(!PJ||!Array.isArray(PJ.segs)||!PJ.segs.length)PJ={nimi:"",opt:"seg",rate:$("rate").value,load:$("load").value,valid:true,lv:true,segs:[mkSeg(1)]}}
function pjSave(){try{localStorage.setItem("kproj",JSON.stringify(PJ))}catch(e){}if(window.svStale)svStale()}
const findSeg=id=>PJ.segs.find(s=>s.id===id);
const layerT=(L,Lm)=>Lm*pf(L.w,0)*pf(L.h,0)/100*pf(L.rho,0)*pf(L.k,1);
function segLen(s){const a=parseCoord(normalize(s.a||"")),b=s.b?parseCoord(normalize(s.b)):null;
 const auto=a&&!a.err&&b&&!b.err?hav(a.lat,a.lon,b.lat,b.lon)*1000:null;const man=pf(s.len,null);return{a,b,auto,Lm:man!=null&&man>0?man:auto}}

/* ---------- paneel ---------- */
function laOpts(v){return[["0","LA: kõik"],["25","LA ≤ 25"],["30","LA ≤ 30"],["35","LA ≤ 35"],["40","LA ≤ 40"],["50","LA ≤ 50"]].map(([k,t])=>`<option value="${k}"${k===String(v)?" selected":""}>${t}</option>`).join("")}
function peOpts(v){return[["","Pesemine: kõik"],["pestud","Ainult pestud"],["pesemata","Ainult pesemata"]].map(([k,t])=>`<option value="${k}"${k===v?" selected":""}>${t}</option>`).join("")}
function grpOpts(v){return G.map((g,i)=>`<option value="${i}"${i===+v?" selected":""}>${esc(g)}</option>`).join("")}
function frOpts(g,v){const L=frList(g);return`<option value="">Kõik fraktsioonid</option>`+L.map(([k,n])=>`<option value="${esc(k)}"${k===v?" selected":""}>${esc(k)} (${n})</option>`).join("")+(v&&!L.some(x=>x[0]===v)?`<option value="${esc(v)}" selected>${esc(v)} (hinda pole)</option>`:"")}
function layerHTML(s,L,i,Lm){
 const t=Lm?layerT(L,Lm):null;
 return`<div class="player" data-s="${s.id}" data-l="${L.id}">
  <div class="plh"><span class="pln">${i+1}. kiht</span><span class="plt">${t!=null?big(t)+" t":"–"}</span><button type="button" class="xbtn" data-act="dell" title="Eemalda kiht" aria-label="Eemalda kiht">✕</button></div>
  <select data-k="g" aria-label="Toode">${grpOpts(L.g)}</select>
  <div class="pg2 pgf">${CRUSH.includes(+L.g)?`<select data-k="la" aria-label="LA-klass">${laOpts(L.la)}</select>`:""}${SANDG.includes(+L.g)?`<select data-k="pe" aria-label="Pesemine">${peOpts(L.pe)}</select>`:""}<select data-k="f" aria-label="Fraktsioon">${frOpts(L.g,L.f)}</select></div>
  <div class="pg4">
   <label><span>Paksus cm</span><input type="text" inputmode="decimal" data-k="h" value="${esc(L.h)}"></label>
   <label><span>Laius m</span><input type="text" inputmode="decimal" data-k="w" value="${esc(L.w)}"></label>
   <label><span>Puiste t/m³</span><input type="text" inputmode="decimal" data-k="rho" value="${esc(L.rho)}"></label>
   <label><span>Tihendus</span><input type="text" inputmode="decimal" data-k="k" value="${esc(L.k)}"></label>
  </div>${window.nqLayH?nqLayH(s,L):""}</div>`}
function segHint(s,Lm){return`${Lm?`Arvutuspikkus ${big(Lm)} m${pf(s.len,null)?"":" (algus–lõpp linnulennult, täpsusta vajadusel)"}.`:"Sisesta pikkus või lõpp-punkt."}${NAR.matches?"":" Klõps kaardil täidab viimati valitud koordinaadivälja, klõps lõigu otspunktil eemaldab selle."}`}
const lenPh=a=>a?Math.round(a)+(NAR.matches?"":" (kaardilt)"):"nt 850";
function segRefresh(sEl,s){const {a,b,auto,Lm}=segLen(s);
 sEl.querySelector(".perrc").innerHTML=s.a&&a&&a.err?`<span class="perr">Algus: ${esc(a.err)}</span>`:s.b&&b&&b.err?`<span class="perr">Lõpp: ${esc(b.err)}</span>`:"";
 sEl.querySelector(".phint").textContent=segHint(s,Lm);
 sEl.querySelector('[data-k="len"]').placeholder=lenPh(auto);
 sEl.querySelectorAll(".player").forEach(le=>{const L=s.layers.find(x=>x.id===le.dataset.l);le.querySelector(".plt").textContent=Lm?big(layerT(L,Lm))+" t":"–"});if(window.nqInp)nqInp("",s,sEl)}
function segHTML(s,i){
 const {a,b,auto,Lm}=segLen(s);
 const err=s.a&&a&&a.err?`<span class="perr">Algus: ${esc(a.err)}</span>`:s.b&&b&&b.err?`<span class="perr">Lõpp: ${esc(b.err)}</span>`:"";
 return`<div class="pseg" data-s="${s.id}">
  <div class="psh"><input type="text" class="pname" data-k="nimi" value="${esc(s.nimi)}" aria-label="Lõigu nimi"><button type="button" class="xbtn" data-act="dup" title="Kopeeri lõik">⧉</button><button type="button" class="xbtn" data-act="dels" title="Eemalda lõik" aria-label="Eemalda lõik">✕</button></div>
  <div class="pg2">
   <label><span>Algus (lat, lon)</span><input type="text" class="pc" data-k="a" value="${esc(s.a)}" placeholder="58.38000, 26.72000"></label>
   <label><span>Lõpp (valikuline)</span><input type="text" class="pc" data-k="b" value="${esc(s.b)}" placeholder="valikuline"></label>
  </div>
  <button type="button" class="ghostbtn tonly" data-go="kaart" data-pt="1">Vali punktid kaardil</button>
  <div class="pg2">
   <label><span>Pikkus m</span><input type="text" inputmode="decimal" data-k="len" value="${esc(s.len)}" placeholder="${lenPh(auto)}"></label>
   <label><span>Katte laius m</span><input type="text" inputmode="decimal" data-k="B" value="${esc(s.B)}"></label>
  </div>
  <div class="perrc">${err}</div><div class="hint phint">${segHint(s,Lm)}</div>
  ${window.nqSegH?nqSegH(s):""}
  <div class="players">${s.layers.map((L,j)=>layerHTML(s,L,j,Lm)).join("")}</div>
  <div class="row prow"><button type="button" class="ghostbtn" data-act="addl">+ Kiht</button>
   <select data-act="preset" aria-label="Eeltäidis"><option value="">Eeltäidis…</option>${Object.entries(PRESET).map(([k,p])=>`<option value="${k}">${p.nimi}</option>`).join("")}${window.nqPresetO?nqPresetO(s):""}</select></div>
 </div>`}
function pjPanel(){
 $("proj").innerHTML=`
 <div class="form">
  <label class="f"><span class="lbl">Projekti nimi</span><input type="text" id="pName" value="${esc(PJ.nimi||"")}" placeholder="nt Tartu mnt kergliiklustee"></label>
  ${window.svProjRow?svProjRow():""}
  <div class="two">
   <label class="f"><span class="lbl">Veokulu €/t·km</span><input type="text" id="pRate" inputmode="decimal" value="${esc(PJ.rate)}"></label>
  </div>
  <div>
   <label class="f"><span class="lbl">Karjääri valik</span><select id="pOpt"><option value="seg"${PJ.opt==="seg"?" selected":""}>Odavaim iga lõigu jaoks</option><option value="one"${PJ.opt==="one"?" selected":""}>Üks karjäär iga materjali kohta</option><option value="cap"${PJ.opt==="cap"?" selected":""}>Mahtude järgi jaotatud (varud ja aastamäär)</option></select></label>
  </div>
  ${window.v2PanelFields?v2PanelFields():""}
  <div class="row"><label class="chk"><input type="checkbox" id="pValid"${PJ.valid!==false?" checked":""}> Ainult kehtiva loaga</label><label class="chk"><input type="checkbox" id="pLv"${PJ.lv!==false?" checked":""}> Ka Läti karjäärid</label></div>
  <span class="hint">Kogus (t) = pikkus × laius × paksus × puistetihedus × tihendustegur. Puistetihedus ja tihendustegur on tüüpilised eeldused – kontrolli projekti või tarnija andmetega.</span>
 </div>
 <div id="psegs">${PJ.segs.map(segHTML).join("")}</div>
 <div class="row prow"><button type="button" class="btn" id="pAdd">+ Lisa lõik</button><button type="button" class="ghostbtn" id="pImpBtn">Impordi lõigud</button><button type="button" class="ghostbtn" id="pClear">Tühjenda projekt</button></div>
 ${window.v2SaveBar?v2SaveBar():""}
 <div id="pImp" hidden class="form">
  <label class="f"><span class="lbl">Üks lõik real: nimi; algus; lõpp; pikkus m${window.LOCAL?" või tee nr; algus km; lõpp km":""}</span><textarea id="pImpTxt" rows="5" placeholder="Lõik A; 58.3800, 26.7200; 58.3850, 26.7300; 750&#10;Lõik B; 58.3850, 26.7300; ; 400${window.LOCAL?"&#10;2; 45,2; 47,8":""}"></textarea></label>
  <div class="row"><button type="button" class="btn" id="pImpGo">Lisa lõigud</button><span class="hint">Uued lõigud saavad viimase lõigu kihid. Lõpp ja pikkus võivad puududa (üks neist on vajalik).</span></div>
 </div>
`;
}
function pjRerenderSegs(){$("psegs").innerHTML=PJ.segs.map(segHTML).join("")}
function pjSchedule(){clearTimeout(pjTimer);pjTimer=setTimeout(()=>{pjTimer=null;pjRun()},250)}

/* ---------- arvutus ---------- */
function matchP(q,L){const gi=+L.g,f=L.f||"",la=CRUSH.includes(gi)?+(L.la||0):0,pe=SANDG.includes(gi)?(L.pe||""):"";
 return q.P.filter(p=>p.p!=null&&p.g===gi&&(!f||p.nf===f||(!p.nf&&p.ov&&p.p0==null))&&(!la||(p.lam!=null&&p.lam<=la))&&(!pe||p.pe===pe)&&(!window.nqSeg||nqOk(L,p)))}
const matKey=L=>[L.g,L.f||"",CRUSH.includes(+L.g)?L.la||"0":"0",SANDG.includes(+L.g)?L.pe||"":""].join("|")+(window.nqSeg?nqKey(L):"");
const matName=L=>G[+L.g]+(L.f?" "+L.f:"")+(CRUSH.includes(+L.g)&&+L.la?" LA≤"+L.la:"")+(SANDG.includes(+L.g)&&L.pe?" "+L.pe:"")+(window.nqSeg?nqName(L):"");
const noPick=r=>window.nqSeg?nqMiss(r):"hinnaga toodet ei leitud";
function pjRun(){
 pjSave();if(window.nqSeg)PJ.segs.forEach(s=>nqSeg(s));
 const rate=pf(PJ.rate,.2),road=ROADF,load=Math.max(1,pf(PJ.load,25));
 const QQ=Q.filter(q=>coOk(q)&&(PJ.valid===false||live(q))&&(PJ.lv!==false||q.riik!=="LV"));
 const rows=[],warn=[];
 PJ.segs.forEach((s,si)=>{
  const {a,b,Lm}=segLen(s);
  if(!a||a.err){if(s.a||s.layers.length)warn.push(`${esc(s.nimi)}: algus puudub või on vigane.`);return}
  if(!Lm){warn.push(`${esc(s.nimi)}: pikkus puudub (sisesta pikkus või lõpp-punkt).`);return}
  const mid=b&&!b.err?[(a.lat+b.lat)/2,(a.lon+b.lon)/2]:[a.lat,a.lon],z=ZONE(mid[0],mid[1]),NRs=netFrom(mid[0],mid[1],rate,load);
  s.layers.forEach((L,li)=>{
   const t=layerT(L,Lm);if(!(t>0)){warn.push(`${esc(s.nimi)}, ${li+1}. kiht: kogus on 0 (kontrolli paksust ja laiust).`);return}
   const C=new Map();
   QQ.forEach(q=>{const m=matchP(q,L);if(!m.length)return;const best=m.reduce((x,y)=>y.p<x.p?y:x);
    const rt=netRoute(NRs,q,mid,z,road,rate,load);C.set(q.id,{q,best,rt,price:best.p,haul:rt.haul,total:best.p+rt.haul})});
   const sorted=[...C.values()].sort((x,y)=>x.total-y.total);
   rows.push({s,si,L,li,t,m3:Lm*pf(L.w,0)*pf(L.h,0)/100,mid,a,b:b&&!b.err?b:null,C,sorted,pick:sorted[0]||null,key:matKey(L)});
  })});
 /* üks karjäär materjali kohta: vali karjäär, mis katab kõik selle materjali read ja annab väikseima kogusumma */
 if(PJ.opt==="one"){
  const byKey={};rows.forEach(r=>(byKey[r.key]=byKey[r.key]||[]).push(r));
  Object.values(byKey).forEach(rs=>{let bestId=null,bestSum=Infinity;
   const ids=new Set(rs[0].C.keys());rs.slice(1).forEach(r=>{for(const id of [...ids])if(!r.C.has(id))ids.delete(id)});
   ids.forEach(id=>{const sum=rs.reduce((S,r)=>S+r.C.get(id).total*r.t,0);if(sum<bestSum){bestSum=sum;bestId=id}});
   if(bestId!=null)rs.forEach(r=>r.pick=r.C.get(bestId));
   else warn.push(`${esc(matName(rs[0].L))}: ükski karjäär ei kata kõiki lõike, valitud odavaim iga lõigu jaoks.`)})}
 /* käsitsi valitud alternatiivid */
 PJ.pick=PJ.pick||{};rows.forEach(r=>{r.k=r.s.id+"|"+r.L.id;r.best0=r.pick;const id=PJ.pick[r.k];if(id!=null){const c=r.C.get(+id);if(c){r.pick=c;r.manual=true}else if(!COS.size)delete PJ.pick[r.k]}});
 if(PJ.opt==="cap"&&window.v2Alloc)v2Alloc(rows,warn);
 /* maavaravaru kontroll: kogu projekti vajadus karjääri ja materjaliklassi kaupa */
 if(PJ.opt!=="cap"){const A={};rows.forEach(r=>{if(!r.pick)return;const g=r.pick.best&&r.pick.best.g;const k=r.pick.q.id+"|"+(GCLS[g]||[]).join(",");const o=A[k]=A[k]||{q:r.pick.q,g,t:0};o.t+=r.t});
  Object.values(A).forEach(o=>{const V=qVaru(o.q,o.g);if(!V)return;
   if(o.t>V.kj)warn.push(`${esc(o.q.nimi)}: projekti vajadus ${vNum(o.t)} t ületab registri järgi kaevandatava jääkvaru (~${vNum(V.kj)} t).`);
   else if(V.free!=null&&o.t>V.free)warn.push(`${esc(o.q.nimi)}: projekti vajadus ${vNum(o.t)} t on suurem kui ühe aasta vaba maht (~${vNum(V.free)} t/a = loa aastamäär − 5 a keskmine kaevandamine); tarne võib venida üle aasta.`)})}
 PRES={rows,warn,rate,road,load,co:coKey()};
 pjRender();draw();
}

/* ---------- tulemused ---------- */
function pjRender(){
 const {rows,warn,load}=PRES,ok=rows.filter(r=>r.pick),miss=rows.filter(r=>!r.pick);
 const mat=ok.reduce((S,r)=>S+r.pick.price*r.t,0),ved=ok.reduce((S,r)=>S+r.pick.haul*r.t,0),tt=ok.reduce((S,r)=>S+r.t,0),tr=ok.reduce((S,r)=>S+(window.fleet?fleet(r.t,load).loads:Math.ceil(r.t/load)),0);
 const fer=ok.some(r=>r.pick.rt.fer.length);
 /* materjalide kokkuvõte */
 const M={};ok.forEach(r=>{const k=r.key+"#"+r.pick.q.id;const o=M[k]=M[k]||{name:matName(r.L),q:r.pick.q,best:r.pick.best,t:0,m3:0,sum:0,mat:0};o.t+=r.t;o.m3+=r.m3;o.sum+=r.pick.total*r.t;o.mat+=r.pick.price*r.t});
 const mrows=Object.values(M).sort((a,b)=>a.name.localeCompare(b.name,"et")||b.t-a.t);
 const alt=r=>r.sorted.filter(c=>c!==r.pick).slice(0,3).map(c=>`${c.q.nimi} ${eur(c.total)} €/t`).join("; ");
 $("pout").innerHTML=(window.coBar?coBar():"")+(!rows.length&&!warn.length?`<p class="hint" style="margin-top:16px">Sisesta vähemalt ühe lõigu algus ja pikkus.</p>`:`
 <div class="best pbest">
  <span class="tag">${esc(PJ.nimi||"Projekt")} · ${PJ.opt==="one"?"üks karjäär materjali kohta":PJ.opt==="cap"?"mahtude järgi jaotatud":"odavaim iga lõigu jaoks"}</span>
  <div class="cost"><div><span>Materjal</span><b>${big(mat)} €</b></div><div><span>Vedu</span><b>${big(ved)} €</b></div><div class="tot"><span>Kokku</span><b>${big(mat+ved)} €</b></div></div>
  ${window.v2ProjSummary?v2ProjSummary():""}${window.nqSum?nqSum():""}
  <div class="hint">${big(tt)} t, umbes ${big(tr)} veokoormat (${window.fl&&fl()?"keskmiselt ":""}${n2(load)} t), ilma KM-ta. Teekond: ${NETD?"mööda teid":"hinnanguline (teedevõrk laadib…)"}${fer?", saartele koos praamipiletiga":""}.</div>
  ${ok.some(r=>stale(r.pick.best)===2)?`<div class="hint stalew">⚠ ${ok.filter(r=>stale(r.pick.best)===2).length} kihi hind pärineb üle ${STALE_M} kuu vanast hinnakirjast (tabelis märgitud ⚠). Küsi müüjalt kehtiv hind.</div>`:""}
  ${warn.length||miss.length?`<div class="pwarn">${warn.map(w=>`<div>${w}</div>`).join("")}${miss.map(r=>`<div>${esc(r.s.nimi)}, ${r.li+1}. kiht (${esc(matName(r.L))}): ${noPick(r)}.</div>`).join("")}</div>`:""}
  <div class="row"><button type="button" class="btn" id="pXlsx">Laadi alla Excel</button><button type="button" class="ghostbtn" id="pCsv">CSV</button><button type="button" class="ghostbtn" id="pCopy">Kopeeri tabel</button>${window.svShareBtn?svShareBtn():""}${window.reqHTML?`<button type="button" class="ghostbtn" id="pReq">Koosta hinnapäringud</button>`:""}<span class="hint" id="pMsg"></span></div>
  <div id="pReqBox" hidden></div>
 </div>
 <div class="tbl"><table class="tk tk3"><caption class="pcap">Materjalid</caption><thead><tr><th>Materjal</th><th>Karjäär</th><th class="km">t</th><th class="km">m³</th><th class="km">€/t</th><th class="km">Summa €</th></tr></thead><tbody>
  ${mrows.map(o=>`<tr><td>${esc(o.name)}</td><td>${esc(o.q.nimi)}<br><span class="hint">${esc(o.best.o)}</span></td><td class="km" data-u="t">${big(o.t)}</td><td class="km" data-u="m³">${big(o.m3)}</td><td class="km" data-u="€/t">${eur(o.sum/o.t)}</td><td class="km ks" data-u="€">${big(o.sum)}</td></tr>`).join("")}
 </tbody></table></div>
 <div class="tbl"><table class="ptbl tk tk4"><caption class="pcap">Lõigud ja kihid</caption><thead><tr><th>Lõik / kiht</th><th>Karjäär</th><th class="km">t</th><th class="km">tee km</th><th class="km">mat. €/t</th><th class="km">vedu €/t</th><th class="km">Summa €</th><th><span class="vh">Alternatiivid</span></th></tr></thead><tbody>
  ${pjSegRows(rows)}
 </tbody></table></div>
 ${window.nqExtra?nqExtra():""}${window.v2ProjExtra?v2ProjExtra():""}
 <p class="hint">Vajuta ▾, et näha iga kihi alternatiivseid karjääre ja valida neist mõni muu. Lõigu real ▾ avab korraga kõigi selle lõigu kihtide alternatiivid. ${Object.keys(PJ.pick||{}).length?`<button type="button" class="linkbtn" id="pPickClr">Taasta kõikjal odavaim valik</button>`:""}</p>`);
 pjAltBind();if(window.tUpd)tUpd();if(window.v2ProjBind)v2ProjBind();const X=$("pXlsx");if(X)X.onclick=pjXlsx;const C=$("pCsv");if(C)C.onclick=pjCsv;const K=$("pCopy");if(K)K.onclick=pjCopy;
}
/* ---------- eksport ---------- */
function pjData(){return PRES.rows.map(r=>{const p=r.pick;return{loik:r.s.nimi,nr:r.li+1,mat:matName(r.L),h:pf(r.L.h,0),w:pf(r.L.w,0),Lm:Math.round(segLen(r.s).Lm*10)/10,rho:pf(r.L.rho,0),k:pf(r.L.k,1),m3:r.m3,t:r.t,
 q:p?(r.alloc&&r.alloc.length>1?r.alloc.map(x=>x.c.q.nimi+" "+Math.round(x.t)+" t").join(" + "):p.q.nimi):noPick(r),o:p?(r.alloc&&r.alloc.length>1?[...new Set(r.alloc.map(x=>x.c.best.o))].join(", "):p.best.o):"",toode:p?p.best.t:"",km:p?p.rt.road:null,praam:p?p.rt.fer.map(x=>x.nimi).join(" + "):"",hind:p?p.price:null,vedu:p?p.haul:null,
 alt:p?r.sorted.filter(c=>c!==p).slice(0,3).map(c=>`${c.q.nimi} ${eur(c.total)} €/t`).join("; "):"",src:p?String(p.best.s||"").split(" ")[0]:"",qq:p?p.q:null,hk:p?(p.best.ov?ovLbl(p.best,"muudetud käsitsi")+" "+fmtDate(p.best.d):p.best.d?fmtDate(p.best.d)+(stale(p.best)===2?" (üle 12 kuu vana)":""):"kuupäevata, kontrollitud "+fmtDate(p.best.k)):"",nq:window.nqSeg?nqCells(r):["",""]}})}
const PJOPEN=new Set();
function pjAltList(r){
 const top=r.sorted.slice(0,8);if(r.pick&&!top.includes(r.pick))top.push(r.pick);
 const base=r.pick?r.pick.total:0;
 return`<div class="altbox"><table class="tk tk5"><thead><tr><th>Karjäär</th><th>Toode</th><th class="km">tee km</th><th class="km">mat. €/t</th><th class="km">vedu €/t</th><th class="km">kokku €/t</th><th class="km">vahe kihile €</th><th></th></tr></thead><tbody>
  ${top.map((c,ix)=>{const sel=c===r.pick,dif=(c.total-base)*r.t;
   return`<tr class="${sel?"altsel":""}"><td>${esc(c.q.nimi)}${c.rt.fer.length?` <span class="tag2 fer">praam</span>`:""}${c===r.sorted[0]?` <span class="tag2">odavaim</span>`:""}<br><span class="hint">${esc(c.best.o)}</span></td><td>${esc(c.best.t)}${oldMark(c.best)}${window.nqSeg?nqTag(r.L,c.best):""}</td><td class="km" data-u="km">${c.rt.net?"":"~"}${fmtKm(c.rt.road)}</td><td class="km" data-l="mat.">${eur(c.price)}</td><td class="km" data-l="vedu">${eur(c.haul)}</td><td class="km ks" data-u="€/t"><b>${eur(c.total)}</b></td><td class="km kd ${dif>0.5?"up":dif<-0.5?"down":""}"${sel?"":` data-u="€"`}>${sel?"valitud":(dif>0?"+":"")+big(dif)}</td>
    <td>${sel?"":`<button type="button" class="xbtn" data-pick="${esc(r.k)}" data-q="${c.q.id}">Vali</button>`}</td></tr>`}).join("")}
 </tbody></table>${r.sorted.length>top.length?`<div class="hint">Kokku ${r.sorted.length} sobivat karjääri, näidatud ${top.length} odavamat.</div>`:""}${r.manual?`<button type="button" class="linkbtn" data-pick="${esc(r.k)}" data-q="">Taasta odavaim (${esc(r.sorted[0].q.nimi)})</button>`:""}</div>`}
function pjSegRows(rows){
 const out=[];let cur=null;
 rows.forEach(r=>{
  if(r.s!==cur){cur=r.s;const rs=rows.filter(x=>x.s===cur),ok=rs.filter(x=>x.pick),sum=ok.reduce((S,x)=>S+x.pick.total*x.t,0),tt=rs.reduce((S,x)=>S+x.t,0),sk="S|"+cur.id,open=rs.every(x=>PJOPEN.has(x.k));
   out.push(`<tr class="segrow"><td colspan="2"><b>${esc(cur.nimi)}</b> <span class="hint">${rs.length} kihti${segLen(cur).Lm?", "+big(segLen(cur).Lm)+" m":""}</span></td><td class="km" data-u="t">${big(tt)}</td><td></td><td></td><td></td><td class="km ks" data-u="€"><b>${big(sum)}</b></td><td><button type="button" class="altbtn" data-seg="${cur.id}" aria-expanded="${open}" title="Kõigi kihtide alternatiivid">${open?"▴":"▾"}</button></td></tr>`)}
  const open=PJOPEN.has(r.k);
  out.push(r.pick?`<tr class="lrow${r.manual?" manual":""}"><td>${r.li+1}. ${esc(matName(r.L))}<br><span class="hint">${n2(pf(r.L.h,0))} cm × ${n2(pf(r.L.w,0))} m</span></td><td>${esc(r.pick.q.nimi)}${r.pick.rt.fer.length?` <span class="tag2 fer">praam</span>`:""}${r.manual?` <span class="pill on">käsitsi valitud</span>`:""}${window.v2SplitTag?v2SplitTag(r):""}<br><span class="hint">${esc(r.pick.best.t)}</span>${window.nqSeg?nqTag(r.L,r.pick.best):""}</td><td class="km" data-u="t">${big(r.t)}</td><td class="km" data-u="km">${r.pick.rt.net?"":"~"}${fmtKm(r.pick.rt.road)}</td><td class="km" data-l="mat.">${eur(r.pick.price)}${oldMark(r.pick.best)}</td><td class="km" data-l="vedu">${eur(r.pick.haul)}</td><td class="km ks" data-u="€">${big(r.pick.total*r.t)}</td><td><button type="button" class="altbtn" data-alt="${esc(r.k)}" aria-expanded="${open}" title="Alternatiivid (${r.sorted.length})">${open?"▴":"▾"}<span class="altn">${r.sorted.length}</span></button></td></tr>`+
   (open?`<tr class="altrow"><td colspan="8">${pjAltList(r)}</td></tr>`:""):
   `<tr class="lrow"><td>${r.li+1}. ${esc(matName(r.L))}</td><td colspan="7" class="hint">${noPick(r)}</td></tr>`)});
 return out.join("")}
function pjAltBind(){
 const o=$("pout");
 o.querySelectorAll("[data-alt]").forEach(b=>b.onclick=()=>{const k=b.dataset.alt;PJOPEN.has(k)?PJOPEN.delete(k):PJOPEN.add(k);pjRender()});
 o.querySelectorAll("[data-seg]").forEach(b=>b.onclick=()=>{const ks=PRES.rows.filter(x=>x.s.id===b.dataset.seg&&x.pick).map(x=>x.k),all=ks.every(k=>PJOPEN.has(k));ks.forEach(k=>all?PJOPEN.delete(k):PJOPEN.add(k));pjRender()});
 o.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{PJ.pick=PJ.pick||{};const k=b.dataset.pick;if(b.dataset.q)PJ.pick[k]=+b.dataset.q;else delete PJ.pick[k];pjSave();pjRun()});
 const c=$("pPickClr");if(c)c.onclick=()=>{PJ.pick={};pjSave();pjRun()}}
function pjTable(sep){
 const D=pjData(),f=v=>v==null||!isFinite(v)?"":String(Math.round(v*100)/100).replace(".",",");
 /* jagatud projekti nimed võivad tulla teistelt: valemimärgiga algav tekst jääb Excelis tekstiks */
 const q=s=>'"'+String(s??"").replace(/^(?=[=+\-@])/,"'").replace(/"/g,'""')+'"';
 const H=["Lõik","Kiht","Materjal","Paksus cm","Laius m","Pikkus m","Maht m³","Kogus t","Karjäär","Müüja","Toode","Tee km","Praam","Materjal €/t","Vedu €/t","Kokku €/t","Summa €"],nq=D.some(d=>d.nq[0]);if(nq)H.push("Nõue","LA tootel");
 const out=[H.map(q).join(sep)];
 D.forEach(d=>out.push([q(d.loik),d.nr,q(d.mat),f(d.h),f(d.w),f(d.Lm),f(d.m3),f(d.t),q(d.q),q(d.o),q(d.toode),f(d.km),q(d.praam),f(d.hind),f(d.vedu),d.hind!=null?f(d.hind+d.vedu):"",d.hind!=null?f((d.hind+d.vedu)*d.t):"",...(nq?d.nq.map(q):[])].join(sep)));
 return out.join("\r\n")}
const pjFile=ext=>((PJ.nimi||"projekt").replace(/[^0-9A-Za-zÀ-ž _-]+/g,"").trim().replace(/\s+/g,"_")||"projekt")+"_karjaarid."+ext;
const pjMsg=t=>{const m=$("pMsg");if(m)m.textContent=t};
async function pjSaveFile(name,data,mime){
 try{const dl=window.claude&&window.claude.use?await window.claude.use("downloads"):null;
  if(dl){try{await dl.save({filename:name,data});pjMsg("Fail salvestatud: "+name)}catch(e){pjMsg(e&&e.code==="declined"?"":"Faili salvestamine ei õnnestunud siin ("+(e&&e.code||"viga")+"). Kasuta „Kopeeri tabel“.")}return}}catch(e){}
 try{const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:mime}));const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);pjMsg("Fail laaditud alla: "+name)}
 catch(e){pjMsg("Allalaadimine ei õnnestunud, kasuta „Kopeeri tabel“.")}}
async function pjCsv(){await pjSaveFile(pjFile("csv"),new Blob(["\ufeff"+pjTable(";")],{type:"text/csv;charset=utf-8"}),"text/csv")}
let XLP=null;
function loadExcel(){if(window.ExcelJS)return Promise.resolve(window.ExcelJS);if(XLP)return XLP;
 XLP=new Promise((ok,no)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js";s.onload=()=>window.ExcelJS?ok(window.ExcelJS):no(new Error("ExcelJS"));s.onerror=()=>{XLP=null;no(new Error("Exceli teeki ei saanud laadida"))};document.head.appendChild(s)});return XLP}
async function pjXlsx(){
 pjMsg("Koostan Exceli faili…");
 let X;try{X=await loadExcel()}catch(e){pjMsg("Exceli teeki ei saanud laadida – kasuta CSV-d või „Kopeeri tabel“.");return}
 const D=pjData(),wb=new X.Workbook(),today=new Date().toLocaleDateString("et-EE");
 wb.creator="Karjääriotsija";wb.created=new Date();wb.calcProperties.fullCalcOnLoad=true;
 const ACC="FF14774A",WARN="FFA3570B",HEAD="FF1E2A26",ZEBRA="FFF4F2EC",LINE="FFD9D5CB",EUR='#,##0.00 "€"',EUR0='#,##0 "€"',INT='#,##0';
 const head=row=>{row.eachCell(c=>{c.font={bold:true,color:{argb:"FFFFFFFF"}};c.fill={type:"pattern",pattern:"solid",fgColor:{argb:HEAD}};c.alignment={vertical:"middle",wrapText:true};c.border={bottom:{style:"thin",color:{argb:LINE}}}});row.height=30};
 /* --- Lõigud ja kihid --- */
 const S=wb.addWorksheet("Kokkuvõte"),ws=wb.addWorksheet("Lõigud ja kihid",{views:[{state:"frozen",ySplit:1}]});
 ws.columns=[{header:"Lõik",key:"a",width:20},{header:"Kiht",key:"b",width:6},{header:"Materjal",key:"c",width:30},{header:"Paksus cm",key:"d",width:9},{header:"Laius m",key:"e",width:8},{header:"Pikkus m",key:"f",width:10},
  {header:"Maht m³",key:"g",width:10},{header:"Puistetihedus t/m³",key:"h",width:11},{header:"Tihendus-tegur",key:"i",width:10},{header:"Kogus t",key:"j",width:10},{header:"Karjäär",key:"k",width:30},{header:"Müüja",key:"l",width:24},
  {header:"Toode",key:"m",width:28},{header:"Tee km",key:"n",width:10},{header:"Praam",key:"o",width:18},{header:"Materjal €/t",key:"p",width:11},{header:"Vedu €/t",key:"q",width:10},{header:"Kokku €/t",key:"r",width:11},
  {header:"Summa €",key:"s",width:13},{header:"Alternatiivid",key:"t",width:60},{header:"Hinnakirja kuupäev",key:"u",width:24}];
 head(ws.getRow(1));
 D.forEach((d,i)=>{const n=i+2,ok=d.hind!=null;
  const row=ws.addRow({a:d.loik,b:d.nr,c:d.mat,d:d.h,e:d.w,f:d.Lm,g:{formula:`F${n}*E${n}*D${n}/100`,result:d.m3},h:d.rho,i:d.k,j:{formula:`G${n}*H${n}*I${n}`,result:d.t},k:d.q,l:d.o,m:d.toode,
   n:d.km,o:d.praam,p:d.hind,q:d.vedu,r:ok?{formula:`P${n}+Q${n}`,result:d.hind+d.vedu}:null,s:ok?{formula:`J${n}*R${n}`,result:(d.hind+d.vedu)*d.t}:null,t:d.alt,u:d.hk});
  if(/vana/.test(d.hk))row.getCell("u").font={color:{argb:WARN}};
  if(!ok)row.getCell("k").font={italic:true,color:{argb:WARN}};
  if(i%2)row.eachCell({includeEmpty:true},c=>c.fill={type:"pattern",pattern:"solid",fgColor:{argb:ZEBRA}})});
 const last=D.length+1,T=last+1;
 [["d","0"],["e","0.0#"],["f",INT],["g",INT],["h","0.00"],["i","0.00"],["j",INT],["n","0.0"],["p",EUR],["q",EUR],["r",EUR],["s",EUR0]].forEach(([k,f])=>{ws.getColumn(k).numFmt=f});
 const tr=ws.getRow(T);tr.getCell("a").value="KOKKU";
 const sumG=D.reduce((S,d)=>S+d.m3,0),sumJ=D.reduce((S,d)=>S+d.t,0),sumS=D.reduce((S,d)=>S+(d.hind!=null?(d.hind+d.vedu)*d.t:0),0);
 tr.getCell("g").value={formula:`SUM(G2:G${last})`,result:sumG};tr.getCell("j").value={formula:`SUM(J2:J${last})`,result:sumJ};tr.getCell("s").value={formula:`SUM(S2:S${last})`,result:sumS};
 tr.eachCell({includeEmpty:true},c=>{c.font={bold:true};c.border={top:{style:"medium",color:{argb:HEAD}}}});
 ws.autoFilter={from:"A1",to:`U${last}`};ws.getColumn("b").alignment={horizontal:"center"};ws.getColumn("t").alignment={wrapText:true,vertical:"top"};ws.getColumn("t").width=44;
 /* --- Kokkuvõte --- */
 S.columns=[{width:30},{width:30},{width:24},{width:12},{width:12},{width:12},{width:14}];
 S.getCell("A1").value=PJ.nimi||"Projekt";S.getCell("A1").font={bold:true,size:16};
 S.getCell("A2").value=`Karjääriotsija · koostatud ${today} · hinnad ilma KM-ta`;S.getCell("A2").font={color:{argb:"FF6B7570"}};
 const par=[["Karjääri valik",PJ.opt==="one"?"Üks karjäär iga materjali kohta":PJ.opt==="cap"?"Mahtude järgi jaotatud (varud ja aastamäär)":"Odavaim iga lõigu jaoks"],["Veokulu €/t·km",pf(PJ.rate,.2)],["Veoki koorem t",pf(PJ.load,25)],["Teekond",NETD?"Mööda teid, saartele koos praamipiletiga; karjääri sissesõit hinnanguline":"Hinnang: linnulend × tegur, saartele läbi sadamate koos praamipiletiga"]];
 if(COS.size)par.push(["Ainult ettevõtted",[...COS].map(s=>COX.get(s).n).join(", ")]);
 if(window.nqSeg&&nqRows().length)par.push(["Materjalinõuded","Kihtide kaupa lehel „Nõuded“"+(PJ.ns?", ainult teadaoleva LA-klassiga tooted":"")]);
 par.forEach((x,i)=>{S.getCell(4+i,1).value=x[0];S.getCell(4+i,2).value=x[1];S.getCell(4+i,1).font={color:{argb:"FF6B7570"}};S.getCell(4+i,2).alignment={horizontal:"left"}});
 const R0=10,L="'Lõigud ja kihid'!";
 const tots=[["Materjal",{formula:`SUMPRODUCT(${L}J2:J${last},${L}P2:P${last})`,result:PRES.rows.reduce((s,r)=>s+(r.pick?r.pick.price*r.t:0),0)},EUR0],
  ["Vedu",{formula:`SUMPRODUCT(${L}J2:J${last},${L}Q2:Q${last})`,result:PRES.rows.reduce((s,r)=>s+(r.pick?r.pick.haul*r.t:0),0)},EUR0],
  ["KOKKU",{formula:`${L}S${T}`,result:sumS},EUR0],["Kogus t",{formula:`${L}J${T}`,result:sumJ},INT],
  ["Veokoormaid (ligikaudu)",{formula:`SUMPRODUCT(ROUNDUP(${L}J2:J${last}/B6,0))`,result:PRES.rows.reduce((s,r)=>s+Math.ceil(r.t/pf(PJ.load,25)),0)},INT]];
 tots.forEach((x,i)=>{const c1=S.getCell(R0+i,1),c2=S.getCell(R0+i,2);c1.value=x[0];c2.value=x[1];c2.numFmt=x[2];c1.font={bold:true};c2.font={bold:true,size:x[0]==="KOKKU"?14:11,color:x[0]==="KOKKU"?{argb:ACC}:undefined};c2.alignment={horizontal:"left"}});
 const M={};PRES.rows.forEach(r=>{if(!r.pick)return;const k=r.key+"#"+r.pick.q.id;const o=M[k]=M[k]||{name:matName(r.L),q:r.pick.q.nimi,o:r.pick.best.o,t:0,m3:0,sum:0};o.t+=r.t;o.m3+=r.m3;o.sum+=r.pick.total*r.t});
 const H0=R0+tots.length+2;const hr=S.getRow(H0);["Materjal","Karjäär","Müüja","Kogus t","Maht m³","Keskm. €/t","Summa €"].forEach((h,i)=>hr.getCell(i+1).value=h);head(hr);
 Object.values(M).sort((a,b)=>a.name.localeCompare(b.name,"et")||b.t-a.t).forEach((o,i)=>{const row=S.getRow(H0+1+i);[o.name,o.q,o.o,o.t,o.m3,o.sum/o.t,o.sum].forEach((v,j)=>row.getCell(j+1).value=v);
  row.getCell(4).numFmt=INT;row.getCell(5).numFmt=INT;row.getCell(6).numFmt=EUR;row.getCell(7).numFmt=EUR0;if(i%2)row.eachCell({includeEmpty:true},c=>c.fill={type:"pattern",pattern:"solid",fgColor:{argb:ZEBRA}})});
 const miss=PRES.rows.filter(r=>!r.pick),wr=H0+Object.keys(M).length+2;
 [...PRES.warn.map(w=>w.replace(/<[^>]+>/g,"").replace(/&amp;/g,"&")),...miss.map(r=>`${r.s.nimi}, ${r.li+1}. kiht (${matName(r.L)}): ${noPick(r)}.`)].forEach((w,i)=>{const c=S.getCell(wr+i,1);c.value="! "+w;c.font={color:{argb:WARN}}});
 S.getCell(wr+PRES.warn.length+miss.length+1,1).value="Kogused arvutuvad lehel „Lõigud ja kihid“ valemitega: muuda paksust, laiust, pikkust, puistetihedust või tihendustegurit ja summad uuenevad. Puistetihedus ja tihendustegur on tüüpilised eeldused.";
 S.getCell(wr+PRES.warn.length+miss.length+1,1).font={italic:true,color:{argb:"FF6B7570"}};
 /* --- Karjäärid --- */
 const K=wb.addWorksheet("Karjäärid",{views:[{state:"frozen",ySplit:1}]});
 K.columns=[{header:"Karjäär",width:32},{header:"Müüja",width:26},{header:"Riik",width:6},{header:"Laius",width:10},{header:"Pikkus",width:10},{header:"Kaevandaja / loa omanik",width:34},{header:"Luba kuni",width:12},{header:"Materjalid projektis",width:44},{header:"Kogus t",width:10},{header:"Hinna allikas",width:50}];
 head(K.getRow(1));
 const QS={};PRES.rows.forEach(r=>{if(!r.pick)return;const o=QS[r.pick.q.id]=QS[r.pick.q.id]||{q:r.pick.q,o:r.pick.best.o,src:String(r.pick.best.s||"").split(" ")[0],m:new Set(),t:0};o.m.add(matName(r.L));o.t+=r.t});
 Object.values(QS).forEach((o,i)=>{const row=K.addRow([o.q.nimi,o.o,o.q.riik==="LV"?"Läti":"Eesti",o.q.lat,o.q.lon,o.q.kaev||"",o.q.kuni?o.q.kuni.split("-").reverse().join("."):"",[...o.m].join("; "),o.t,o.src?{text:o.src,hyperlink:o.src}:""]);
  row.getCell(9).numFmt=INT;row.getCell(4).numFmt="0.00000";row.getCell(5).numFmt="0.00000";if(o.src)row.getCell(10).font={color:{argb:"FF1F6FB2"},underline:true}});
 if(window.nqXlsx)nqXlsx(wb,head,{ZEBRA,INT});
 if(window.v2Xlsx)v2Xlsx(wb,head,{ACC,HEAD,ZEBRA,LINE,EUR,EUR0,INT});
 wb.views=[{activeTab:0}];
 wb.worksheets.forEach(x=>x.pageSetup={orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:9});
 const buf=await wb.xlsx.writeBuffer();
 await pjSaveFile(pjFile("xlsx"),new Blob([buf],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
async function pjCopy(){const t=pjTable("\t").replace(/"/g,"");const m=$("pMsg");
 try{await navigator.clipboard.writeText(t);if(m)m.textContent="Tabel kopeeritud – kleebi Excelisse."}
 catch(e){const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand("copy")}catch(_){}ta.remove();if(m)m.textContent=ok?"Tabel kopeeritud – kleebi Excelisse.":"Kopeerimine ei õnnestunud."}}

/* ---------- kaart ---------- */
function pjGeom(){return PJ.segs.map(s=>{const a=parseCoord(normalize(s.a||"")),b=s.b?parseCoord(normalize(s.b)):null;
 return{s,a:a&&!a.err?[a.lat,a.lon]:null,b:b&&!b.err?[b.lat,b.lon]:null}}).filter(g=>g.a)}
function drawProj(){
 const MC=mapCol(),acc=MC.pick,pan=css("--panel"),off=css("--dot"),sat=baseName!=="kontuur",r=rad(),SC=sat?"#3ff4ff":css("--seg")||"#00c2e8",HL=sat?"#002a33":pan;
 const PK=x=>x.alloc&&x.alloc.length?x.alloc.map(a=>a.c):[x.pick];
 const used=new Set(PRES?PRES.rows.filter(x=>x.pick).flatMap(x=>PK(x).map(c=>c.q.id)):[]);
 MK.forEach(m=>{if(!coOk(m._q))return;const h=used.has(m._q.id);m.setStyle({radius:h?r+2.5:r*.85,color:sat?"#000":pan,weight:h?1.5:.6,fillColor:h?acc:(sat?"#cfd8dc":off)});if(h)m.bringToFront()});
 gRes.clearLayers();
 if(PRES)PRES.rows.forEach(x=>{if(!x.pick)return;PK(x).forEach(c=>c.rt.path.forEach(s=>{if(s.f)ferLine(s.p,2.6,gRes,MC);else L.polyline(s.p,{renderer:R,color:MC.line||acc,weight:sat?2.2:1.8,opacity:sat?.85:.6,interactive:false}).addTo(gRes)}))});
 pjGeom().forEach(g=>{
  if(g.b){L.polyline([g.a,g.b],{renderer:R,color:HL,weight:11,opacity:.9,lineCap:"round",interactive:false}).addTo(gRes);
   L.polyline([g.a,g.b],{renderer:R,color:SC,weight:7,opacity:1,lineCap:"round",interactive:false}).addTo(gRes)}
  const mid=g.b?[(g.a[0]+g.b[0])/2,(g.a[1]+g.b[1])/2]:g.a;
  L.marker(mid,{interactive:false,icon:L.divIcon({className:"mseg",html:esc(g.s.nimi),iconSize:null,iconAnchor:[-10,10]})}).addTo(gRes)});
 /* lõigu otspunktid: klõps eemaldab punkti ja järgmine kaardiklõps paneb selle uude kohta */
 PJ.segs.forEach(s=>[["a",s.a],["b",s.b]].forEach(([k,v])=>{if(!v)return;const p=parseCoord(normalize(v));if(!p||p.err)return;
  L.circleMarker([p.lat,p.lon],{renderer:R,radius:6.5,color:HL,weight:2,fillColor:SC,fillOpacity:1,bubblingMouseEvents:false})
   .bindTooltip(`${esc(s.nimi)}: ${k==="a"?"algus":"lõpp"}<br><span class="tag2">klõpsa, et eemaldada</span>`,{direction:"top",offset:[0,-6]})
   .on("click",e=>{L.DomEvent.stop(e);segPtClear(s,k)}).addTo(gRes)}));
 used.forEach(id=>{const q=Q.find(z=>z.id===id);const ms=PRES.rows.filter(x=>x.pick&&PK(x).some(c=>c.q.id===id));
  L.circleMarker([q.lat,q.lon],{renderer:R,radius:r+4,color:pan,weight:2,fillColor:acc,fillOpacity:1}).bindTooltip(`${esc(q.nimi)}<br>${[...new Set(ms.map(x=>matName(x.L)))].map(esc).join("<br>")}<br>${big(ms.reduce((S,x)=>S+(x.alloc?x.alloc.filter(a=>a.c.q.id===id).reduce((s2,a)=>s2+a.t,0):x.t),0))} t`,{direction:"top",offset:[0,-6]}).addTo(gRes)});
}
/* suum ainult nupuga „Suumi tulemustele“ */
function pjFit(){const pts=[];pjGeom().forEach(g=>{pts.push(g.a);if(g.b)pts.push(g.b)});
 if(PRES)PRES.rows.forEach(x=>x.pick&&pts.push([x.pick.q.lat,x.pick.q.lon]));
 if(pts.length)map.fitBounds(L.latLngBounds(pts).pad(.2),{maxZoom:13})}
function segPtClear(s,k){s[k]="";
 const sEl=document.querySelector(`#psegs .pseg[data-s="${s.id}"]`);
 if(sEl){const inp=sEl.querySelector(`[data-k="${k}"]`);if(inp){inp.value="";LASTC=inp}segRefresh(sEl,s)}
 pjSave();draw();pjSchedule()}
function pjMapClick(ll){
 const v=ll.lat.toFixed(5)+", "+ll.lng.toFixed(5);
 let el=LASTC&&document.body.contains(LASTC)?LASTC:null;
 if(!el){const segs=[...document.querySelectorAll("#psegs .pseg")];const s=segs[segs.length-1];if(!s)return;const a=s.querySelector('[data-k="a"]'),b=s.querySelector('[data-k="b"]');el=!a.value?a:b}
 el.value=v;const seg=findSeg(el.closest(".pseg").dataset.s);seg[el.dataset.k]=v;
 /* järgmine klõps täidab sama lõigu lõpu, kui algus sai just täidetud */
 if(el.dataset.k==="a"){const b=el.closest(".pseg").querySelector('[data-k="b"]');if(b&&!b.value)LASTC=b}
 segRefresh(el.closest(".pseg"),seg);draw();pjSchedule()}
function pjRerenderKeepFocus(){const k=LASTC?[LASTC.closest(".pseg").dataset.s,LASTC.dataset.k]:null;pjRerenderSegs();if(k){const e=document.querySelector(`.pseg[data-s="${k[0]}"] [data-k="${k[1]}"]`);if(e)LASTC=e}}

/* ---------- sündmused ---------- */
function pjBind(){
 const P=$("proj");
 P.addEventListener("focusin",e=>{if(e.target.classList.contains("pc"))LASTC=e.target});
 P.addEventListener("input",e=>{const t=e.target;
  if(t.id==="pName"){PJ.nimi=t.value;pjSave();return}
  if(t.id==="pRate"){PJ[t.id.slice(1).toLowerCase()]=t.value;pjSchedule();return}
  if(t.dataset&&t.dataset.pj){PJ[t.dataset.pj]=t.value;pjSchedule();return}
  if(t.id==="pImpTxt")return;
  const sEl=t.closest(".pseg");if(!sEl||!t.dataset.k||t.tagName==="SELECT")return;const s=findSeg(sEl.dataset.s);
  const lEl=t.closest(".player");if(lEl){const L=s.layers.find(x=>x.id===lEl.dataset.l);L[t.dataset.k]=t.value;
   const Lm=segLen(s).Lm;lEl.querySelector(".plt").textContent=Lm?big(layerT(L,Lm))+" t":"–";if(window.nqInp)nqInp(t.dataset.k,s,sEl,L)}
  else{s[t.dataset.k]=t.value;if(["a","b","len"].includes(t.dataset.k))segRefresh(sEl,s);else if(window.nqInp)nqInp(t.dataset.k,s,sEl)}
  pjSchedule()});
 P.addEventListener("change",e=>{const t=e.target;
  if(t.id==="pOpt"){PJ.opt=t.value;pjRun();return}
  if(t.id==="pValid"||t.id==="pLv"){PJ[t.id==="pValid"?"valid":"lv"]=t.checked;pjRun();return}
  const sEl=t.closest(".pseg");if(!sEl)return;const s=findSeg(sEl.dataset.s);
  if(window.nqChange&&nqChange(t,s))return;
  if(t.dataset.act==="preset"&&t.value.startsWith("nq:")){nqFill(s,t.value.slice(3));pjRerenderSegs();pjRun();return}
  if(t.dataset.act==="preset"&&t.value){delete s.kt;const B=pf(s.B,PRESET[t.value].B)||PRESET[t.value].B;s.layers=presetLayers(t.value,B);pjRerenderSegs();pjRun();return}
  if(t.tagName==="SELECT"&&t.dataset.k){const L=s.layers.find(x=>x.id===t.closest(".player").dataset.l);L[t.dataset.k]=t.dataset.k==="g"?+t.value:t.value;
   if(t.dataset.k==="g"){const d=DEF[L.g];L.rho=d[0];L.k=d[1];L.f="";L.la="0";L.pe="";delete L.ot;delete s.kt}
   pjRerenderSegs();pjRun();return}
});
 P.addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;
  if(t.id==="pAdd"){const p=PJ.segs[PJ.segs.length-1],n=mkSeg(PJ.segs.length+1,p);if(window.nqNext)nqNext(n,p);PJ.segs.push(n);pjRerenderSegs();LASTC=document.querySelector("#psegs .pseg:last-child [data-k=a]");LASTC&&LASTC.focus();pjSave();return}
  if(t.id==="pImpBtn"){$("pImp").hidden=!$("pImp").hidden;return}
  if(t.id==="pClear"){PJ.segs=[mkSeg(1)];PJ.pick={};PJ.nimi="";delete PJ.ns;$("pName").value="";pjRerenderSegs();pjRun();return}
  if(t.id==="pImpGo"){const lines=$("pImpTxt").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),tr=[];let n=0;
   lines.forEach(l=>{const c=l.split(/\s*[;\t]\s*/);if(c.length<2)return;const prev=PJ.segs[PJ.segs.length-1];const s=mkSeg(PJ.segs.length+1,prev),km=window.trLine&&trLine(c);
    if(km){if(s.nt!==km.nt){delete s.nk;delete s.kt}Object.assign(s,km);tr.push(s)}else{s.nimi=c[0]||s.nimi;s.a=c[1]||"";s.b=c[2]||"";s.len=c[3]||""}
    if(!n&&PJ.segs.length===1&&!PJ.segs[0].a)PJ.segs[0]=Object.assign(s,{layers:PJ.segs[0].layers});else PJ.segs.push(s);n++});
   $("pImpTxt").value="";$("pImp").hidden=true;pjRerenderSegs();pjRun();if(tr.length)trRun(tr);return}
  const sEl=t.closest(".pseg");if(!sEl)return;const s=findSeg(sEl.dataset.s);
  if(window.nqClick&&nqClick(t,s))return;
  if(t.dataset.act==="dels"){PJ.segs=PJ.segs.filter(x=>x!==s);if(!PJ.segs.length)PJ.segs=[mkSeg(1)];pjRerenderSegs();pjRun()}
  else if(t.dataset.act==="dup"){const c=mkSeg(PJ.segs.length+1,s);c.nimi=s.nimi+" (koopia)";c.len=s.len;c.B=s.B;PJ.segs.splice(PJ.segs.indexOf(s)+1,0,c);pjRerenderSegs();pjRun()}
  else if(t.dataset.act==="addl"){delete s.kt;const last=s.layers[s.layers.length-1];s.layers.push(last?Object.assign({},last,{id:uid()},last.ot==="l"?{ot:""}:{}):mkLayer(6,"0/32",15,pf(s.B,6)+.5));pjRerenderSegs();pjRun()}
  else if(t.dataset.act==="dell"){delete s.kt;const id=t.closest(".player").dataset.l;s.layers=s.layers.filter(x=>x.id!==id);pjRerenderSegs();pjRun()}});
}
function setMode(m){MODE=m;try{localStorage.setItem("kmode",m)}catch(e){}
 document.body.classList.toggle("mp",m==="proj");
 $("mOne").setAttribute("aria-pressed",m==="one");$("mProj").setAttribute("aria-pressed",m==="proj");
 $("frm").hidden=m==="proj";$("out").hidden=m==="proj";$("proj").hidden=m!=="proj";
 $("oLegend").hidden=m==="proj";$("pres").hidden=m!=="proj";$("pLegend").hidden=m!=="proj";
 if(window.pmMode)pmMode(m);if(window.svMode)svMode();
 if(m==="proj"){if(!PRES||PRES.co!==coKey()){pjRerenderSegs();pjRun()}else{draw();if(window.tUpd)tUpd()}}else run()}
pjLoad();PJ.load=$("load").value;pjPanel();pjBind();
$("mOne").onclick=()=>setMode("one");$("mProj").onclick=()=>setMode("proj");
try{if(localStorage.getItem("kmode")==="proj")setMode("proj")}catch(e){}

/* ================= TEEDEVÕRK (OpenStreetMap) – teekonnad mööda teid otse brauseris ================= */
var NETD=null,NETERR=null;
async function netLoad(){
 try{
  /* üksikfailis on võrk lehe sees (NETB64), veebilehel eraldi failina (data/teedevork.dat) */
  let u;if(typeof NETB64!=="undefined"){const s=atob(NETB64);u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i)}
  else{const r=await fetch("data/teedevork.dat");if(!r.ok)throw new Error("teedevõrgu fail puudub ("+r.status+")");u=new Uint8Array(await r.arrayBuffer())}
  const ab=u[0]===0x1f&&u[1]===0x8b?await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer():u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength);
  const dv=new DataView(ab);let o=0;const N=dv.getUint32(0,true),E=dv.getUint32(4,true),P=dv.getUint32(8,true);o=12;
  const la=new Int32Array(N),lo=new Int32Array(N);
  for(let i=0;i<N;i++){la[i]=dv.getInt32(o,true);o+=4}for(let i=0;i<N;i++){lo[i]=dv.getInt32(o,true);o+=4}
  const EX=FER.length*1,eu=new Uint32Array(E+EX),ev=new Uint32Array(E+EX),el=new Float32Array(E+EX),et=new Float32Array(E+EX),gs=new Uint32Array(E),gc=new Uint16Array(E);
  for(let i=0;i<E;i++){eu[i]=dv.getUint32(o,true);ev[i]=dv.getUint32(o+4,true);el[i]=dv.getUint16(o+8,true)*10;et[i]=dv.getUint16(o+10,true);gs[i]=dv.getUint32(o+12,true);gc[i]=dv.getUint16(o+16,true);o+=18}
  const gd=new Int16Array(P*2);for(let i=0;i<P*2;i++){gd[i]=dv.getInt16(o,true);o+=2}
  /* ruudustik lähima sõlme otsinguks */
  const CL=0.02,CO=0.04,grid=new Map();
  for(let i=0;i<N;i++){const k=Math.floor(la[i]/1e5/CL)*10000+Math.floor(lo[i]/1e5/CO);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(i)}
  const D={N,E,la,lo,eu,ev,el,et,gs,gc,gd,grid,CL,CO,fer:[]};
  D.near=(lat,lon,maxr=6)=>{const ci=Math.floor(lat/CL),cj=Math.floor(lon/CO),c=Math.cos(lat*Math.PI/180);let best=-1,bd=Infinity;
   for(let r=0;r<=maxr;r++){for(let i=ci-r;i<=ci+r;i++)for(let j=cj-r;j<=cj+r;j++){if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==r)continue;const a=grid.get(i*10000+j);if(!a)continue;
     for(const n of a){const dy=(la[n]/1e5-lat)*110.57,dx=(lo[n]/1e5-lon)*111.32*c,d=dx*dx+dy*dy;if(d<bd){bd=d;best=n}}}
    if(best>=0&&Math.sqrt(bd)<r*CL*110.57)break}
   return best<0?null:{n:best,km:Math.sqrt(bd)}};
  /* praamid virtuaalsete servadena */
  let k=E;FER.forEach((f,fi)=>{const A=D.near(f.a[0],f.a[1]),B=D.near(f.b[0],f.b[1]);if(!A||!B)return;eu[k]=A.n;ev[k]=B.n;el[k]=f.km*1000;et[k]=f.min*60;D.fer.push({e:k,fi,f});k++});
  const EE=k;D.EE=EE;
  /* naabrusloend (CSR) */
  const deg=new Uint32Array(N+1);for(let i=0;i<EE;i++){deg[eu[i]+1]++;deg[ev[i]+1]++}for(let i=0;i<N;i++)deg[i+1]+=deg[i];
  const fill=deg.slice(0,N),an=new Uint32Array(2*EE),ae=new Uint32Array(2*EE);
  for(let i=0;i<EE;i++){let p=fill[eu[i]]++;an[p]=ev[i];ae[p]=i;p=fill[ev[i]]++;an[p]=eu[i];ae[p]=i}
  D.off=deg;D.an=an;D.ae=ae;D.ferOf=new Int16Array(EE).fill(-1);D.fer.forEach((x,j)=>D.ferOf[x.e]=j);
  /* karjäärid lähima teesõlmega */
  Q.forEach(q=>{const r=D.near(q.lat,q.lon,12);q.nn=r?r.n:-1;q.nd=r?r.km:0});
  NETD=D;
 }catch(e){NETERR=String(e&&e.message||e);console.warn("teedevõrk",e)}
}
/* Dijkstra objektist kõigisse sõlmedesse; kaal = sõidetud meetrid, praamil pileti €/t ümberarvutatud meetriteks */
const NETC=new Map();
function netFrom(lat,lon,rate,load){
 const D=NETD;if(!D)return null;
 const key=lat.toFixed(5)+","+lon.toFixed(5)+","+rate+","+load;if(NETC.has(key))return NETC.get(key);
 const s=D.near(lat,lon,12);if(!s)return null;
 const N=D.N,dist=new Float64Array(N).fill(Infinity),road=new Float32Array(N),tm=new Float32Array(N),fee=new Float32Array(N),fkm=new Float32Array(N),fmin=new Float32Array(N),mask=new Uint8Array(N),pe=new Int32Array(N).fill(-1);
 const feeT=f=>f.pilet/1.24*2/load,r=Math.max(rate,.01);
 const hk=[],hv=[];const push=(k,v)=>{let i=hk.length;hk.push(k);hv.push(v);while(i>0){const p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hv[i]=hv[p];i=p}hk[i]=k;hv[i]=v};
 const pop=()=>{const v=hv[0],lk=hk.pop(),lv=hv.pop();if(hk.length){let i=0;const n=hk.length;while(true){let l=2*i+1;if(l>=n)break;if(l+1<n&&hk[l+1]<hk[l])l++;if(hk[l]>=lk)break;hk[i]=hk[l];hv[i]=hv[l];i=l}hk[i]=lk;hv[i]=lv}return v};
 dist[s.n]=0;push(0,s.n);
 while(hk.length){const d0=hk[0],u=pop();if(d0>dist[u])continue;
  for(let p=D.off[u];p<D.off[u+1];p++){const v=D.an[p],e=D.ae[p],fj=D.ferOf[e];
   let w,ro=road[u],t=tm[u]+D.et[e],fe=fee[u],fk=fkm[u],fm=fmin[u],mk=mask[u];
   if(fj>=0){const F=D.fer[fj].f,c=feeT(F);/* praami valikul arvesta ka sõidu- ja ooteaega (~30 min), et pikk ümbersõit kahe praamiga ei tunduks odavam */w=c/r*1000+(F.min+30)*800;fe+=c;fk+=F.km;fm+=F.min;mk|=(1<<fj)|((D.eu[e]===u?1:0)<<(fj+4))}else{w=D.el[e];ro+=D.el[e]}
   const nd=d0+w;if(nd<dist[v]){dist[v]=nd;road[v]=ro;tm[v]=t;fee[v]=fe;fkm[v]=fk;fmin[v]=fm;mask[v]=mk;pe[v]=e;push(nd,v)}}}
 const R={s:s.n,skm:s.km,lat,lon,dist,road,tm,fee,fkm,fmin,mask,pe};
 if(NETC.size>60)NETC.delete(NETC.keys().next().value);NETC.set(key,R);return R}
/* serva geomeetria (vahepunktid u→v suunas) */
function netGeo(e,fromU){const D=NETD,u=D.eu[e],pts=[];let x=D.la[u],y=D.lo[u];const s=D.gs[e],c=D.gc[e];
 for(let i=0;i<c;i++){x+=D.gd[2*(s+i)];y+=D.gd[2*(s+i)+1];pts.push([x/1e5,y/1e5])}return fromU?pts:pts.reverse()}
const nc=n=>[NETD.la[n]/1e5,NETD.lo[n]/1e5];
/* teekond objektist karjääri (sama kuju mis route()), tagavaraks linnulend × tegur */
function netRoute(R,q,TP,tz,road,rate,load){
 const D=NETD;
 if(!D||!R||q.nn<0||!isFinite(R.dist[q.nn]))return route(TP,tz,[q.lat,q.lon],q.zn,road,rate,load);
 const n=q.nn,air=hav(TP[0],TP[1],q.lat,q.lon),acc=(R.skm+q.nd)*road,drive=R.road[n]/1000+acc,fk=R.fkm[n],fee=R.fee[n];
 const fer=[];D.fer.forEach((x,j)=>{if(R.mask[n]&(1<<j)){const ab=(R.mask[n]>>(j+4))&1;/* materjal liigub vastupidi objekti poolt läbitud suunale */
  fer.push({nimi:ab?x.f.nimi.split("–").reverse().join("–"):x.f.nimi,min:x.f.min,km:x.f.km,pilet:x.f.pilet,koos:x.f.koos,src:x.f.src})}});
 const min=R.tm[n]/60+acc/30*60;
 return{air,km:drive+fk,drive,road:drive+fk,fkm:fk,fmin:R.fmin[n],fee,fer,haul:drive*rate+fee,min,net:true,acc,
  get path(){const segs=[];let cur=[[q.lat,q.lon],nc(n)],v=n,g=0;
   while(v!==R.s&&g++<200000){const e=R.pe[v];if(e<0)break;const u=D.eu[e]===v?D.ev[e]:D.eu[e];
    if(D.ferOf[e]>=0){segs.push({p:cur});segs.push({p:[nc(v),nc(u)],f:1});cur=[nc(u)]}
    else{const g2=netGeo(e,D.eu[e]===u);for(let i=g2.length-1;i>=0;i--)cur.push(g2[i]);cur.push(nc(u))}
    v=u}
   cur.push([R.lat,R.lon]);segs.push({p:cur});return segs}}}
const ROADSRC="OpenStreetMap teedevõrk (© OpenStreetMapi kaastöötajad, ODbL), seis 18.11.2026";
netLoad().then(()=>{if(!NETD)return;NETC.clear();PRES=null;if(MODE==="proj")pjRun();else if(target)run()});
