/* ================= DISTANTSIKAART: iga koha kaugus mööda teid lähima sobiva karjäärini (km) =================
   Hinda ei arvesta: sisse lähevad kõik karjäärid, kus valitud toode on olemas, ka „hind päringul“.
   Laetakse pärast app.js ja enne lisad.js. app.js kutsub pmUpdate() pärast iga arvutust ja pmMode() režiimi vahetusel. */
let PMON=false,PMLAY=null,PMG=null;
map.createPane("pmP").style.zIndex=356;map.getPane("pmP").style.pointerEvents="none";
/* värviskaala: kreemjas valge = lähedal, punane = kaugel. Astmed on kauguste kvantiilidel (PMQ), nii et iga
   värvivahemik katab Eestis umbes sama suure ala. */
const PMRAMP=[[255,253,242],[255,240,190],[254,203,116],[248,140,66],[222,58,44],[164,26,36]];
const PMQ=[.02,.2,.4,.6,.8,.98];
function pmCol(v,S){const n=S.length-1;if(v<=S[0])return PMRAMP[0];if(v>=S[n])return PMRAMP[n];
 let i=0;while(i<n-1&&v>=S[i+1])i++;const f=(v-S[i])/Math.max(1e-6,S[i+1]-S[i]),a=PMRAMP[i],b=PMRAMP[i+1];
 return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]}
/* ruudustik (Mercatori vahedega, ruut ~2 km) ja Eesti maismaa mask, et värv lõpeks rannajoonel ja riigipiiril */
const PMB={lat0:57.45,lat1:59.85,lon0:21.6,lon1:28.3,NC:168,NRW:132,K:8};
const pmMy=la=>Math.log(Math.tan(Math.PI/4+la*Math.PI/360));PMB.y0=pmMy(PMB.lat0);PMB.y1=pmMy(PMB.lat1);
let PMM=null;
function pmMask(){if(PMM)return PMM;
 const {lat0,lon0,lon1,y0,y1,NC,NRW,K}=PMB,W=NC*K,H=NRW*K,cv=document.createElement("canvas");cv.width=W;cv.height=H;const cx=cv.getContext("2d",{willReadFrequently:true});
 const polys=g=>g.type==="MultiPolygon"?g.coordinates:[g.coordinates],
  fill=g=>polys(g).forEach(p=>{cx.beginPath();p.forEach(r=>{r.forEach((c,i)=>{const x=(c[0]-lon0)/(lon1-lon0)*W,y=(y1-pmMy(c[1]))/(y1-y0)*H;i?cx.lineTo(x,y):cx.moveTo(x,y)});cx.closePath()});cx.fill("evenodd")});
 cx.fillStyle="#000";fill(GEO.EST);cx.globalCompositeOperation="destination-out";fill(GEO.LAKES);
 const d=cx.getImageData(0,0,W,H).data,a=new Uint8Array(W*H);for(let i=0;i<a.length;i++)a[i]=d[4*i+3]>127?1:0;
 return PMM={cv,a,W,H}}
/* mitme lähtepunktiga Dijkstra kõigist karjääridest korraga; kaal = meetrid (ka praamilõik), own = lähima karjääri indeks */
function netNearest(src){const D=NETD,N=D.N,dist=new Float64Array(N).fill(Infinity),own=new Int32Array(N).fill(-1);
 const hk=[],hv=[];const push=(k,v)=>{let i=hk.length;hk.push(k);hv.push(v);while(i>0){const p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hv[i]=hv[p];i=p}hk[i]=k;hv[i]=v};
 const pop=()=>{const v=hv[0],lk=hk.pop(),lv=hv.pop();if(hk.length){let i=0;const n=hk.length;while(true){let l=2*i+1;if(l>=n)break;if(l+1<n&&hk[l+1]<hk[l])l++;if(hk[l]>=lk)break;hk[i]=hk[l];hv[i]=hv[l];i=l}hk[i]=lk;hv[i]=lv}return v};
 src.forEach((s,i)=>{if(s.w<dist[s.n]){dist[s.n]=s.w;own[s.n]=i;push(s.w,s.n)}});
 while(hk.length){const d0=hk[0],u=pop();if(d0>dist[u])continue;
  for(let p=D.off[u];p<D.off[u+1];p++){const v=D.an[p],nd=d0+D.el[D.ae[p]];if(nd<dist[v]){dist[v]=nd;own[v]=own[u];push(nd,v)}}}
 return{dist,own}}
/* samad karjäärid, mis on otsingu nimekirjas „Lähim“ */
function pmHas(q){const v=$("grp").value;if(!v.startsWith("g"))return q.mat.includes(v.slice(2));
 if(matching(q).length)return true;
 return $("nodata").checked&&!q.P.some(p=>!p.own)&&q.liik!=="Allmaakaevandus"&&q.liik!=="Merekarjäär"&&q.mat.some(x=>GMAT[+v.slice(1)].includes(x))}
const pmOn=()=>PMON&&MODE==="one";window.pmOn=pmOn;
function pmClear(){if(PMLAY){map.removeLayer(PMLAY);PMLAY=null}PMG=null}
function pmLegend(html){const l=$("pmLeg");if(l){l.hidden=!PMON;l.innerHTML=html}}
const pmKm=x=>x<10?fmtKm(x):String(Math.round(x));
/* kui kursorit kaardil pole (nt telefonis), näita objekti kaugust */
function pmRest(){const a=target?[...RESALL,...noPrice]:[];if(!a.length)return"Liigu kursoriga kaardil";
 const m=a.reduce((x,y)=>y.km<x.km?y:x);return`Objektist <b>${fmtKm(m.km)} km</b>, lähim ${esc(m.q.nimi)}`}
function pmUpdate(){
 if(!pmOn()){pmClear();pmLegend("");return}
 if(!NETD){pmLegend("Distantsikaart: teedevõrk laadib…");return}
 const v=$("grp").value,valid=$("valid").checked,lv=$("lv").checked,src=[];
 Q.forEach(q=>{if(valid&&!live(q))return;if(!lv&&q.riik==="LV")return;if(!coOk(q)||q.nn<0||!pmHas(q))return;src.push({n:q.nn,w:q.nd*ROADF*1000,q})});
 if(!src.length){pmClear();pmLegend(COS.size?"Valitud ettevõtetel seda toodet ei ole.":"Seda toodet pole üheski karjääris. Lülita sisse „Näita ka hinnata karjääre“ või muuda valikut.");return}
 const {dist,own}=netNearest(src),{lat0,lat1,lon0,lon1,y0,y1,NC,NRW,K}=PMB,M=pmMask(),iy=y=>(2*Math.atan(Math.exp(y))-Math.PI/2)*180/Math.PI;
 const V=new Float32Array(NC*NRW).fill(NaN),O=new Int32Array(NC*NRW).fill(-1),vals=[];
 for(let r=0;r<NRW;r++){const la=iy(y1-(r+.5)/NRW*(y1-y0));for(let c=0;c<NC;c++){const nn=NETD.near(la,lon0+(c+.5)/NC*(lon1-lon0),6);
  if(!nn||!isFinite(dist[nn.n]))continue;const i=r*NC+c;V[i]=dist[nn.n]/1000+nn.km*ROADF;O[i]=own[nn.n];
  if(M.a[(r*K+K/2)*M.W+c*K+K/2])vals.push(V[i])}}
 if(!vals.length){pmClear();pmLegend("");return}
 vals.sort((a,b)=>a-b);const S=PMQ.map(k=>Math.round(vals[Math.min(vals.length-1,Math.floor(vals.length*k))]));for(let i=1;i<S.length;i++)S[i]=Math.max(S[i],S[i-1]+1);
 const sm=document.createElement("canvas");sm.width=NC;sm.height=NRW;const sx=sm.getContext("2d"),im=sx.createImageData(NC,NRW);
 for(let i=0;i<V.length;i++){if(!isFinite(V[i]))continue;const c=pmCol(V[i],S);im.data[4*i]=c[0];im.data[4*i+1]=c[1];im.data[4*i+2]=c[2];im.data[4*i+3]=255}
 sx.putImageData(im,0,0);
 const cv=document.createElement("canvas");cv.width=M.W;cv.height=M.H;const cx=cv.getContext("2d");cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality="high";cx.drawImage(sm,0,0,M.W,M.H);
 cx.globalCompositeOperation="destination-in";cx.drawImage(M.cv,0,0);
 pmClear();PMLAY=L.imageOverlay(cv.toDataURL("image/png"),[[lat0,lon0],[lat1,lon1]],{pane:"pmP",opacity:.88,interactive:false,className:"pmimg"}).addTo(map);
 PMG={V,O,S,src};
 const g=v.startsWith("g")?G[+v.slice(1)]+($("fr").value?" "+$("fr").value:""):v.slice(2);
 pmLegend(`<span class="pmt">Kaugus mööda teid lähima karjäärini, km: <b>${esc(g)}</b> (${src.length} karjääri${COS.size?" valitud ettevõtetelt":""}, ka hind päringul)</span>
  <span class="pmscale" role="img" aria-label="Värviskaala: hele ${S[0]} km kuni punane ${S[S.length-1]} km"><i style="background:linear-gradient(90deg,${PMRAMP.map(c=>`rgb(${c})`).join(",")})"></i><span class="pmticks">${S.map((x,i)=>`<span>${i===0?"≤ ":i===S.length-1?"≥ ":""}${x}</span>`).join("")}</span></span>
  <span class="pmv" id="pmVal">${pmRest()}</span>`)}
function pmMode(m){const b=$("pmBtn");if(b)b.disabled=m==="proj";if(m==="proj"){pmClear();const l=$("pmLeg");if(l)l.hidden=true}}
(function pmInit(){
 const fit=$("fitRes");if(!fit)return;const b=document.createElement("button");b.type="button";b.className="ghostbtn";b.id="pmBtn";b.setAttribute("aria-pressed","false");
 b.title="Värvib kaardi selle järgi, kui kaugel mööda teid on lähim karjäär, kus valitud toode on olemas";b.textContent="Distantsikaart";fit.parentNode.insertBefore(b,fit);
 const lg=document.createElement("div");lg.className="pmleg";lg.id="pmLeg";lg.hidden=true;$("mnote").after(lg);
 b.onclick=()=>{PMON=!PMON;b.setAttribute("aria-pressed",PMON);try{localStorage.setItem("k1dist",PMON?"1":"0")}catch(e){}pmUpdate();draw()};
 map.on("mousemove",e=>{if(!PMG)return;const el=$("pmVal");if(!el)return;const {lat0,lat1,lon0,lon1,y0,y1,NC,NRW,K}=PMB,la=e.latlng.lat,lo=e.latlng.lng,M=pmMask();
  const fy=(y1-pmMy(la))/(y1-y0),fx=(lo-lon0)/(lon1-lon0);
  if(fx<0||fx>=1||fy<0||fy>=1||!M.a[Math.floor(fy*M.H)*M.W+Math.floor(fx*M.W)]){el.innerHTML=pmRest();return}
  const i=Math.floor(fy*NRW)*NC+Math.floor(fx*NC),x=PMG.V[i];
  el.innerHTML=isFinite(x)?`Kursori kohal ~<b>${pmKm(x)} km</b>, lähim ${esc(PMG.src[PMG.O[i]].q.nimi)}`:"Siia teed ei ulatu"});
 map.on("mouseout",()=>{const el=$("pmVal");if(PMG&&el)el.innerHTML=pmRest()});
 try{localStorage.removeItem("k1pm");if(localStorage.getItem("k1dist")==="1"){PMON=true;b.setAttribute("aria-pressed","true")}}catch(e){}
 pmMode(MODE)})();
