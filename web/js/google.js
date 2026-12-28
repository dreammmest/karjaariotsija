/* ================= KARJÄÄRIOTSIJA 1.0 – Google'i aluskaart ja liiklusinfo =================
   Kaardipildid tulevad Google'i ametliku teenuse Map Tiles API kaudu ja vajavad API võtit. Võti on kas veebilehe oma
   (window.GOOGLE_KEY, ehitusel GitHubi saladusest GOOGLE_MAPS_KEY) või kasutaja enda oma, mis jääb ainult tema brauserisse ("k1gkey").
   Google'i tingimuste järgi on kaardil Google Mapsi logo ja vaatele vastav andmete viide ning kaardipilte ei salvestata.
   Laetakse pärast app.js; setBase() kutsub gBase(), kui aluskaart vahetub. */
const GAPI="https://tile.googleapis.com/";
let GTR=true,GSES=null,GREQ=0,GCT=null,GET=0,GT0=0,GMEM="";
try{GTR=localStorage.getItem("k1gliik")!=="0"}catch(e){}
const gOwn=()=>{if(GMEM)return GMEM;try{return localStorage.getItem("k1gkey")||""}catch(e){return""}};
const gKey=()=>gOwn()||window.GOOGLE_KEY||"";
/* sama vaade Google Mapsis, võtit ei ole vaja */
const gHref=()=>{const c=map.getCenter();return`https://www.google.com/maps/@?api=1&map_action=map&center=${c.lat.toFixed(5)}%2C${c.lng.toFixed(5)}&zoom=${Math.round(map.getZoom())}&basemap=roadmap&layer=traffic`};

/* ---------- seanss ja kaardipildid ---------- */
/* vea põhjus eesti keeles; svc = teenus, millelt küsiti (kaart või sõiduaeg, js/liiklus.js) */
function gWhy(e,st,svc="Map Tiles API"){const d=e&&Array.isArray(e.details)?e.details.find(x=>x&&x.reason):null,R=d?d.reason:"",tm=svc!=="Map Tiles API";
 if(!e&&!st)return(tm?"Google'i sõiduaega ei saanud küsida.":"Google'i kaarti ei saanud laadida.")+" Kontrolli internetiühendust.";
 if(R==="API_KEY_INVALID")return"Google ei tunne seda võtit. Kontrolli, kas võti kopeeriti tervikuna.";
 if(R==="SERVICE_DISABLED")return`Selle võtme projektis ei ole teenus „${svc}“ sisse lülitatud.`;
 if(R==="BILLING_DISABLED")return"Selle võtme projektis ei ole arveldus (Billing) sisse lülitatud.";
 if(R==="API_KEY_SERVICE_BLOCKED")return`Võtme piirangud ei luba teenust „${svc}“. Lisa see võtme lubatud teenuste hulka.`;
 if(R==="API_KEY_HTTP_REFERRER_BLOCKED")return/^https?:$/.test(location.protocol)?`Võtme piirangud ei luba seda veebilehte. Lisa lubatud aadresside hulka ${location.origin}/*`:"See võti töötab ainult veebilehel, mitte arvutisse salvestatud failis.";
 if(st===429||/QUOTA|LIMIT/.test(R))return tm?"Google'i sõiduaja päringute lubatud maht on praegu täis.":"Google'i kaardi lubatud maht on praegu täis.";
 return(tm?"Google ei andnud sõiduaega":"Google ei luba kaarti näidata")+(e&&e.message?": "+String(e.message).slice(0,160):".")}
async function gSession(key,tr){const b={mapType:"roadmap",language:"et",region:"EE"};if(tr)b.layerTypes=["layerTraffic"];
 if(devicePixelRatio>=1.5){b.scale="scaleFactor2x";b.highDpi=true}
 let r,d=null;try{r=await fetch(`${GAPI}v1/createSession?key=${encodeURIComponent(key)}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)})}catch(e){throw new Error(gWhy())}
 try{d=await r.json()}catch(e){}
 if(!r.ok||!d||!d.session){const e=d&&d.error;
  /* põhjus ei ole võtmes ega mahus: proovi kaarti ilma liikluskihita */
  if(tr&&r.status!==429&&!(e&&Array.isArray(e.details)&&e.details.some(x=>x&&x.reason)))try{const s=await gSession(key,false);s.no=1;return s}catch(x){}
  throw new Error(gWhy(e,r.status))}
 return{key,tr,s:d.session}}
function gShow(s){const old=BASE.google;if(old&&map.hasLayer(old))map.removeLayer(old);
 GSES=s;GT0=Date.now();BASE.google=L.tileLayer(`${GAPI}v1/2dtiles/{z}/{x}/{y}?session=${encodeURIComponent(s.s)}&key=${encodeURIComponent(s.key)}`,{maxZoom:18}).on("tileerror",gTileErr);
 setBase("google")}
/* pildi viga: aegunud seanss uuendatakse üks kord, muul juhul näidatakse põhjust ja Maa- ja Ruumiameti kaarti */
async function gTileErr(e){const s=GSES;if(Date.now()-GET<30000)return;GET=Date.now();
 let r,d=null;try{r=await fetch(e.tile.src)}catch(x){return}
 if(r.ok||s!==GSES||baseName!=="google")return;try{d=await r.json()}catch(x){}
 let why=gWhy(d&&d.error,r.status);
 if(r.status!==429&&!s.re)try{const n=await gSession(s.key,s.tr);if(s===GSES&&baseName==="google"){n.re=1;gShow(n)}return}catch(x){why=x.message}
 if(s!==GSES||baseName!=="google")return;setBase("kaart");gBox(why+" Seni on näha Maa- ja Ruumiameti kaart.")}
async function gOpen(quiet){
 if(!window.LOCAL){$("mnote").hidden=false;return}
 const key=gKey();if(!key){if(!quiet)gBox();return}
 const n=++GREQ;$("gBar").classList.add("wait");
 try{const s=await gSession(key,GTR);if(n===GREQ)gShow(s)}catch(e){if(n===GREQ)gBox(e.message)}
 if(n===GREQ)$("gBar").classList.remove("wait")}

/* ---------- logo, andmete viide ja liikluse rida ---------- */
const GLG=L.control({position:"bottomleft"});
GLG.onAdd=()=>{const d=L.DomUtil.create("div","glogo");d.innerHTML=`<img src="${window.GLOGO||""}" width="105" height="22" alt="Google Maps">`;return d};
/* Google'i viide on muude kihtide viidetest püstkriipsuga eraldi; tööriista enda teekondade juures nõuavad Google'i tingimused
   kaardil teksti "Routing provided by" */
const gAttr=t=>map.attributionControl.setPrefix(t?`Aluskaart: ${esc(t)} <span aria-hidden="true">|</span> Routing provided by Karjääriotsija`:false);
function gCopy(){clearTimeout(GCT);GCT=setTimeout(async()=>{const s=GSES,b=map.getBounds(),f=x=>x.toFixed(5);if(baseName!=="google"||!s)return;
 try{const r=await fetch(`${GAPI}tile/v1/viewport?session=${encodeURIComponent(s.s)}&key=${encodeURIComponent(s.key)}&zoom=${Math.round(map.getZoom())}&north=${f(b.getNorth())}&south=${f(b.getSouth())}&east=${f(b.getEast())}&west=${f(b.getWest())}`),d=await r.json();
  if(r.ok&&d.copyright&&s===GSES&&baseName==="google")gAttr(d.copyright)}catch(e){}},300)}
function gBase(n){const on=n==="google";$("gBar").hidden=!on;$("gBox").hidden=true;
 if(on){GLG.addTo(map);gAttr(`Map data © ${new Date().getFullYear()} Google`);gCopy();$("gTr").checked=GTR&&!GSES.no;$("gNo").hidden=!GSES.no;$("gBar").classList.toggle("off",!GSES.tr);$("gDel").hidden=!gOwn()}
 else{GREQ++;GLG.remove();gAttr("")}}
/* võtme küsimine; msg = miks kaarti ei saanud näidata */
function gBox(msg){const b=$("gBox"),site=/^https?:$/.test(location.protocol)?location.origin:"https://dreammmest.github.io";b.hidden=false;
 const ext='<span class="row"><a class="flink" data-g="ext" href="https://www.google.com/maps" target="_blank" rel="noopener">Ava sama vaade Google Mapsis ↗</a></span>',x='<button type="button" class="svx" data-g="x" aria-label="Sulge">×</button>';
 /* veebilehe enda võtme viga ei ole külastaja lahendada */
 if(msg&&window.GOOGLE_KEY&&!gOwn()){b.innerHTML=`${x}<span id="gMsg" role="status">${esc(msg)}</span>${ext}`;return}
 b.innerHTML=`${x}
 <span>Google'i kaart, praegune sõiduaeg ja veograafik liikluse järgi vajavad Google Maps API võtit.</span>
 <span class="svl"><input type="text" id="gKey" placeholder="Kleebi võti siia" aria-label="Google Maps API võti" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="btn" data-g="ok">Näita kaarti</button></span>
 <span class="perr" id="gMsg" role="status">${msg?esc(msg):""}</span>
 ${ext}
 <details class="vinfo"><summary>Kuidas võti teha?</summary><div class="vbody"><ol>
  <li>Ava <a href="https://console.cloud.google.com/google/maps-apis" target="_blank" rel="noopener">Google Cloud Console</a>, loo projekt ja lülita sisse arveldus (Billing).</li>
  <li>Lülita sisse teenused „Map Tiles API“ (kaart) ja „Routes API“ (sõiduaeg).</li>
  <li>Loo „Credentials“ all API võti (API key).</li>
  <li>Piira võtit: „Websites“ alla <b>${esc(site)}/*</b> ja „API restrictions“ alla ainult need kaks teenust.</li></ol>
  <p class="vnote">Kuus on tasuta 100 000 kaardipilti ja 5000 sõiduaja päringut. Et maht üle ei läheks, sea „Quotas“ all päevapiiriks 3000 pilti ja 500 päringut. Päringuid loeb ka see leht ja küsib enne tasuta mahu ületamist luba. Võti jääb ainult sellesse brauserisse.</p></div></details>`;
 if(!NAR.matches)$("gKey").focus({preventScroll:true})}
async function gTry(){const i=$("gKey"),k=i.value.trim(),m=$("gMsg"),b=$("gBox").querySelector("[data-g=ok]");
 if(!/^[\w.-]{20,120}$/.test(k)){m.textContent=k?"See ei ole API võtme kujul. Võti on üks pikk sõna ilma tühikuteta.":"Kleebi võti enne lahtrisse.";return}
 const n=++GREQ;b.disabled=true;m.textContent="";
 try{const s=await gSession(k,GTR);if(n!==GREQ)return;GMEM=k;try{localStorage.setItem("k1gkey",k)}catch(e){}gShow(s);if(window.lkKey)lkKey()}
 catch(e){if(n===GREQ&&m.isConnected)m.textContent=e.message}
 b.disabled=false}

(function gInit(){
 const bar=document.createElement("div");bar.className="legend gbar";bar.id="gBar";bar.hidden=true;
 bar.innerHTML=`<b id="gEta"></b><label class="chk"><input type="checkbox" id="gTr"> Liiklusinfo</label><span class="gl">sujuv<i></i>ummik</span><span id="gNo" hidden>Google selle võtmega liiklusinfot ei andnud.</span><a href="https://www.google.com/maps" class="linkbtn" data-g="ext" target="_blank" rel="noopener" title="Ava sama vaade Google Mapsis">Google Mapsis ↗</a><button type="button" class="linkbtn" id="gDel" data-g="del">Eemalda võti</button>`;
 const box=document.createElement("div");box.className="gbox";box.id="gBox";box.hidden=true;$("mnote").after(bar,box);
 document.querySelector("#layers [data-l=google]").onclick=()=>{if(baseName==="google")return;if(!box.hidden){box.hidden=true;return}gOpen()};
 $("gTr").onchange=e=>{GTR=e.target.checked;try{localStorage.setItem("k1gliik",GTR?"1":"0")}catch(x){}gOpen()};
 document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-g]");if(!b)return;const k=b.dataset.g;
  if(k==="ext"){b.href=gHref();return}
  e.preventDefault();if(k==="x")box.hidden=true;else if(k==="ok")gTry();
  else if(k==="del"){GMEM="";try{localStorage.removeItem("k1gkey")}catch(x){}if(window.GOOGLE_KEY)gOpen();else setBase("kaart");if(window.lkKey)lkKey()}});
 box.addEventListener("keydown",e=>{if(e.target.id==="gKey"&&e.key==="Enter"){e.preventDefault();gTry()}});
 map.on("moveend",()=>{if(baseName==="google")gCopy()});
 /* lehele tagasi tulles küsitakse liiklus uuesti, kui pildid on üle 10 minuti vanad */
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&baseName==="google"&&GSES.tr&&Date.now()-GT0>6e5){GT0=Date.now();BASE.google.redraw()}});
 try{if(window.LOCAL&&localStorage.getItem("kbase")==="google")gOpen(true)}catch(e){}
})();
