/* ================= KARJÄÄRIOTSIJA 1.0 – ettevõtete valik =================
   Rippmenüü „Ettevõtted“: arvutustesse ja kaardile jäävad ainult valitud ettevõtete karjäärid. Valik (COS), selle kontroll (coOk)
   ja loendite uuendamine (coSync) on failis app.js. Laetakse pärast app.js ja enne salvestus.js. */
const coNm=s=>COX.get(s).n;
const coNames=k=>{const a=[...COS].map(coNm);return a.length<=k?a.join(", "):`${a.slice(0,k-1).join(", ")} ja veel ${a.length-k+1}`};
const coAll=t=>`<button type="button" class="linkbtn" data-coall="1">${t}</button>`;
/* rida tulemuste kohal, et piiratud võrdlust ei peetaks kõigi karjääride võrdluseks */
function coBar(){return COS.size?`<div class="cobar"><span>Ainult: <b>${esc(coNames(4))}</b></span>${coAll("Näita kõiki")}</div>`:""}
/* miks valitud ettevõtetel tulemust ei ole ja mida muuta */
function coNone(){const v=$("grp").value,g=v[0]==="g"?+v.slice(1):-1,one=COS.size===1,A=Q.filter(coOk),who=one?"Valitud ettevõttel":"Valitud ettevõtetel",f=$("fr").value,say=t=>`<p class="empty">${t}</p>`;
 if(g<0)return noPrice.length?"":say(`${who} seda maavara ei ole.`);
 if(noPrice.length)return say(`${who} selle toote ${f?"ja fraktsiooni ":""}avalikku hinda ei ole.`);
 /* toode on olemas, aga karjäärid jäävad välja Läti või loa valiku tõttu */
 const M=A.filter(q=>matching(q).length),lv=!$("lv").checked&&M.some(q=>q.riik==="LV"),ex=$("valid").checked&&M.some(q=>!live(q)&&!(lv&&q.riik==="LV"));
 if(M.length)return say(`${who} on see toode ainult ${[lv?"Läti karjäärides":"",ex?"karjäärides, mille luba on lõppenud":""].filter(Boolean).join(" või ")}. Nende nägemiseks lülita ${[lv?"sisse „Ka Läti karjäärid“":"",ex?"välja „Ainult kehtiva loaga“":""].filter(Boolean).join(" ja ")}.`);
 const has=k=>A.some(q=>q.P.some(p=>p.g===g&&(!k||p.nf===k)));
 if(has(f))return say(`${who} on see toode olemas, aga LA-klassi või pesemise valik jätab selle välja.`);
 const T=[...new Set(A.flatMap(q=>q.P.map(p=>p.g)))].sort((a,b)=>a-b).map(i=>G[i].split(" / ")[0].toLowerCase()),
  more=!$("nodata").checked&&A.some(q=>q.mat.some(x=>GMAT[g].includes(x)))?" Maavara järgi sobivad karjäärid näitab „Näita ka hinnata karjääre“.":"";
 if(!T.length)return say(`Valitud ${one?"ettevõtte":"ettevõtete"} tooteid ja hindu andmebaasis ei ole.${more}`);
 return say(`${who} seda toodet ${f?"selles fraktsioonis ":""}ei ole. ${f&&has()?"Vali „Kõik fraktsioonid“ või muu fraktsioon.":`Hinnakirjas on: ${esc(T.join(", "))}.`}${more}`)}

/* ---------- valiku muutmine ---------- */
function coSet(a){COS=new Set(coKnown(a));coSync();store();
 if(MODE==="proj"){pjRerenderKeepFocus();pjRun()}else if(target)run();else draw();
 if(window.svStale)svStale();if(window.tUpd)tUpd()}
/* rippmenüü ja kaardi kohal olev rida valiku järgi */
function coUI(){const n=COS.size,s=$("coSum");if(!s)return;
 s.textContent=!n?"kõik":n<=2?coNames(2):`${n} valitud`;$("coBox").classList.toggle("on",n>0);
 $("coSel").innerHTML=[...COS].map(k=>`<button type="button" class="coch" data-cox="${k}" aria-label="Eemalda ${esc(coNm(k))}">${esc(coNm(k))}<span aria-hidden="true">×</span></button>`).join("")+(n?coAll("Näita kõiki"):"");
 $("coList").querySelectorAll("input").forEach(i=>i.checked=COS.has(i.value));
 const l=$("coLeg");l.hidden=!n;l.innerHTML=n?`<span class="con">Ainult: <b>${esc(coNames(3))}</b></span>${coAll("Näita kõiki")}`:""}
/* otsing ei erista täpitähti, tühikuid ega sidekriipse: trev2 leiab TREV-2 Grupi */
const coTok=s=>String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").split(/\s+/).map(w=>w.replace(/[^a-z0-9]+/g,"")).filter(Boolean);
function coFilter(){const K=coTok($("coFind").value),L=$("coList");let n=0;
 L.querySelectorAll(".coi").forEach(e=>{const on=K.every(k=>e.dataset.k.includes(k));e.hidden=!on;n+=on});
 L.querySelectorAll(".coh").forEach(h=>{let e=h.nextElementSibling,on=false;while(e&&!e.classList.contains("coh")){on=on||!e.hidden;e=e.nextElementSibling}h.hidden=!on});
 $("coMsg").textContent=n?"Karjäär on ettevõtte oma, kui ettevõte on loa omanik või müüb selle karjääri tooteid.":"Sellise nimega ettevõtet ei ole.";L.scrollTop=0;return n}
(function coInit(){
 const pr=new Set(Q.filter(q=>q.P.some(p=>!p.own&&p.p0!=null)).flatMap(q=>q.co)),
  row=c=>`<label class="coi" data-k="${coTok(c.n).join("")}"><input type="checkbox" value="${c.s}"><span>${esc(c.n)}</span><span class="coc">${c.ids.length}</span></label>`,
  grp=(t,a)=>`<div class="coh"><span>${t}</span><span>karjääre</span></div>${a.sort((x,y)=>y.ids.length-x.ids.length||x.n.localeCompare(y.n,"et")).map(row).join("")}`;
 $("coList").innerHTML=grp("Avaliku hinnakirjaga",CO.filter(c=>pr.has(c.s)))+grp("Avaliku hinnakirjata",CO.filter(c=>!pr.has(c.s)));
 const lg=document.createElement("div");lg.className="legend coleg";lg.id="coLeg";lg.hidden=true;$("mnote").after(lg);
 $("coList").addEventListener("change",e=>{const s=e.target.value;coSet(e.target.checked?[...COS,s]:[...COS].filter(x=>x!==s))});
 $("coFind").addEventListener("input",coFilter);
 /* Enter valib, kui otsingule vastab üks ettevõte */
 $("coFind").addEventListener("keydown",e=>{if(e.key!=="Enter")return;e.preventDefault();const v=[...$("coList").querySelectorAll(".coi:not([hidden]) input")];
  if(v.length===1&&!v[0].checked){coSet([...COS,v[0].value]);e.target.value="";coFilter()}});
 $("coBox").addEventListener("toggle",()=>{if($("coBox").open){if(!NAR.matches)$("coFind").focus({preventScroll:true})}else if($("coFind").value){$("coFind").value="";coFilter()}});
 document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-cox],[data-coall]");if(!b)return;e.preventDefault();
  coSet(b.dataset.cox?[...COS].filter(x=>x!==b.dataset.cox):[])});
 coFilter();coUI();if(COS.size)MODE==="proj"?pjRender():render()})();
