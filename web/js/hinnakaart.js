/* ================= HINNAKAART: iga koha odavaim tarnitud hind (materjal + vedu mööda teid) valitud tootele =================
   Laetakse pärast app.js ja enne lisad.js. app.js kutsub pmUpdate() pärast iga arvutust ja pmMode() režiimi vahetusel. */
let PMON=false,PMLAY=null,PMG=null;
map.createPane("pmP").style.zIndex=356;map.getPane("pmP").style.pointerEvents="none";
/* värviskaala: erekollane = odav, punane = kallis. Astmed on hinna kvantiilidel (PMQ), nii et iga
   värvivahemik katab kaardil umbes sama suure ala ja muutus paistab ka seal, kus hinnad on lähestikku. */
const PMRAMP=[[255,255,64],[255,214,0],[255,146,0],[255,72,0],[224,0,16],[150,0,24]];
const PMQ=[.02,.2,.4,.6,.8,.98];
function pmCol(v,S){const n=S.length-1;if(v<=S[0])return PMRAMP[0];if(v>=S[n])return PMRAMP[n];
 let i=0;while(i<n-1&&v>=S[i+1])i++;const f=(v-S[i])/Math.max(1e-6,S[i+1]-S[i]),a=PMRAMP[i],b=PMRAMP[i+1];
 return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f]}
/* mitme lähtepunktiga Dijkstra: lähtekaal = materjali hind (meetrites veokulu järgi); praamil pilet */
function netMulti(src,rate,load){const D=NETD,N=D.N,dist=new Float64Array(N).fill(Infinity),r=Math.max(rate,.01),feeT=f=>f.pilet/1.24*2/load;
 const hk=[],hv=[];const push=(k,v)=>{let i=hk.length;hk.push(k);hv.push(v);while(i>0){const p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hv[i]=hv[p];i=p}hk[i]=k;hv[i]=v};
 const pop=()=>{const v=hv[0],lk=hk.pop(),lv=hv.pop();if(hk.length){let i=0;const n=hk.length;while(true){let l=2*i+1;if(l>=n)break;if(l+1<n&&hk[l+1]<hk[l])l++;if(hk[l]>=lk)break;hk[i]=hk[l];hv[i]=hv[l];i=l}hk[i]=lk;hv[i]=lv}return v};
 src.forEach(s=>{if(s.w<dist[s.n]){dist[s.n]=s.w;push(s.w,s.n)}});
 while(hk.length){const d0=hk[0],u=pop();if(d0>dist[u])continue;
  for(let p=D.off[u];p<D.off[u+1];p++){const v=D.an[p],e=D.ae[p],fj=D.ferOf[e],w=fj>=0?feeT(D.fer[fj].f)/r*1000:D.el[e],nd=d0+w;if(nd<dist[v]){dist[v]=nd;push(nd,v)}}}
 return dist}
const pmOn=()=>PMON&&MODE==="one"&&$("grp").value.startsWith("g");window.pmOn=pmOn;
function pmClear(){if(PMLAY){map.removeLayer(PMLAY);PMLAY=null}PMG=null}
function pmLegend(html){const l=$("pmLeg");if(l){l.hidden=!PMON;l.innerHTML=html}}
/* kursori all oleva koha hind; kui kursorit pole (telefon), siis objekti asukoha odavaim hind */
function pmRest(){const t=typeof RESALL!=="undefined"&&target?RESALL.filter(x=>x.total!=null).map(x=>x.total):[];
 return t.length?`Objekti asukohas <b>${eur(Math.min(...t))} €/t</b>`:"Liigu kursoriga kaardil"}
function pmUpdate(){
 if(!PMON||MODE!=="one"){pmClear();pmLegend("");return}
 const v=$("grp").value;if(!v.startsWith("g")){pmClear();pmLegend("Hinnakaart vajab hinnaga toodet: vali materjali alt toode.");return}
 if(!NETD){pmLegend("Hinnakaart: teedevõrk laadib…");return}
 const rate=num("rate",.2),load=Math.max(1,num("load",25)),valid=$("valid").checked,lv=$("lv").checked,src=[];
 Q.forEach(q=>{if(valid&&q.kuni&&q.kuni<TODAY)return;if(!lv&&q.riik==="LV")return;if(q.nn<0)return;const m=matching(q).filter(p=>p.p!=null);if(!m.length)return;
  const p=Math.min(...m.map(x=>x.p));src.push({n:q.nn,w:p/Math.max(rate,.01)*1000+q.nd*ROADF*1000})});
 if(!src.length){pmClear();pmLegend("Selle toote kohta hinnaga karjääre pole.");return}
 const dist=netMulti(src,rate,load);
 const lat0=57.45,lat1=59.85,lon0=21.6,lon1=28.3,NC=168,NRW=132,my=la=>Math.log(Math.tan(Math.PI/4+la*Math.PI/360)),iy=y=>(2*Math.atan(Math.exp(y))-Math.PI/2)*180/Math.PI;
 const y0=my(lat0),y1=my(lat1),V=new Float32Array(NC*NRW).fill(NaN),vals=[];
 for(let r=0;r<NRW;r++){const la=iy(y1-(r+.5)/NRW*(y1-y0));for(let c=0;c<NC;c++){const lo=lon0+(c+.5)/NC*(lon1-lon0),nn=NETD.near(la,lo,2);
  if(!nn||nn.km>3||!isFinite(dist[nn.n]))continue;const val=dist[nn.n]/1000*Math.max(rate,.01)+nn.km*ROADF*rate;V[r*NC+c]=val;vals.push(val)}}
 if(!vals.length){pmClear();pmLegend("");return}
 vals.sort((a,b)=>a-b);const S=PMQ.map(k=>vals[Math.min(vals.length-1,Math.floor(vals.length*k))]);
 const cv=document.createElement("canvas");cv.width=NC;cv.height=NRW;const cx=cv.getContext("2d"),im=cx.createImageData(NC,NRW);
 for(let i=0;i<V.length;i++){if(!isFinite(V[i]))continue;const c=pmCol(V[i],S);im.data[4*i]=c[0];im.data[4*i+1]=c[1];im.data[4*i+2]=c[2];im.data[4*i+3]=255}
 cx.putImageData(im,0,0);
 pmClear();PMLAY=L.imageOverlay(cv.toDataURL("image/png"),[[lat0,lon0],[lat1,lon1]],{pane:"pmP",opacity:.85,interactive:false,className:"pmimg"}).addTo(map);
 PMG={V,S,NC,NRW,lat0,lat1,lon0,lon1,y0,y1,my};
 const g=G[+v.slice(1)]+($("fr").value?" "+$("fr").value:"");
 pmLegend(`<span class="pmt">Odavaim hind kohale tooduna, €/t: <b>${esc(g)}</b> (veokulu ${nf(rate)} €/t·km)</span>
  <span class="pmscale" role="img" aria-label="Värviskaala: kollane ${eur(S[0])} €/t kuni punane ${eur(S[S.length-1])} €/t"><i style="background:linear-gradient(90deg,${PMRAMP.map(c=>`rgb(${c})`).join(",")})"></i><span class="pmticks">${S.map((x,i)=>`<span>${i===0?"≤ ":i===S.length-1?"≥ ":""}${eur(x)}</span>`).join("")}</span></span>
  <span class="pmv" id="pmVal">${pmRest()}</span>`)}
function pmMode(m){const b=$("pmBtn");if(b)b.disabled=m==="proj";if(m==="proj"){pmClear();const l=$("pmLeg");if(l)l.hidden=true}}
(function pmInit(){
 const fit=$("fitRes");if(!fit)return;const b=document.createElement("button");b.type="button";b.className="ghostbtn";b.id="pmBtn";b.setAttribute("aria-pressed","false");
 b.title="Värvib kaardi selle järgi, kui odavalt valitud toode igasse kohta kohale jõuab (materjal + vedu mööda teid)";b.textContent="Hinnakaart";fit.parentNode.insertBefore(b,fit);
 const lg=document.createElement("div");lg.className="pmleg";lg.id="pmLeg";lg.hidden=true;$("mnote").after(lg);
 b.onclick=()=>{PMON=!PMON;b.setAttribute("aria-pressed",PMON);try{localStorage.setItem("k1pm",PMON?"1":"0")}catch(e){}pmUpdate();draw()};
 map.on("mousemove",e=>{if(!PMG)return;const el=$("pmVal");if(!el)return;const {V,NC,NRW,lat0,lat1,lon0,lon1,y0,y1,my}=PMG,la=e.latlng.lat,lo=e.latlng.lng;
  if(la<lat0||la>lat1||lo<lon0||lo>lon1){el.innerHTML=pmRest();return}const r=Math.floor((y1-my(la))/(y1-y0)*NRW),c=Math.floor((lo-lon0)/(lon1-lon0)*NC),x=V[r*NC+c];
  el.innerHTML=isFinite(x)?`Kursori kohal ~<b>${eur(x)} €/t</b>`:"Selle koha lähedal teed pole"});
 map.on("mouseout",()=>{const el=$("pmVal");if(PMG&&el)el.innerHTML=pmRest()});
 try{if(localStorage.getItem("k1pm")==="1"){PMON=true;b.setAttribute("aria-pressed","true")}}catch(e){}
 pmMode(MODE)})();
