# Karjääriotsija

**Krister Leppiku projekt.** Tööriist tee- ja kõnniteeehituse materjalide (liiv, kruus, killustik jm) odavaima või lähima karjääri leidmiseks Eestis ja Põhja-Lätis: materjali hind + vedu mööda teid (OpenStreetMapi teedevõrk), praamid saartele, maavaravarud ja projektirežiim lõikude ja kihtidega.

Veebileht: https://dreammmest.github.io/karjaariotsija/

## Ülesehitus

```
karjaarid.db          andmebaas (karjäärid, tooted ja hinnad, praamid, maavaravarud)
teedevork.bin.gz      OpenStreetMapi teedevõrk (veokite kiirused, praamid)
leia_karjaar.py       Python: odavaim/lähim karjäär ühele objektile (käsurida)
projekt.py            Python: projekt lõikude ja kihtidega -> kogused, karjäärid, Excel
ettevotted.py         Python: loa omanike ja müüjate nimekujudest üks ettevõtete loend
muuda_hind.py         Python: hindade parandamine ja ajalugu
varud/                maavarade registri eksport ja import (tabel varu)
api/main.py           Python backend (FastAPI): /api/otsi, /api/projekt, /api/projekt/xlsx
web/                  veebilehe lähtefailid (index.html, css/, js/, data/geo.json)
build/build.py        ehitus: andmebaas + lähtefailid -> dist/site (GitHub Pages) ja üksikfailid
.github/workflows/    GitHub Actions: iga muudatuse järel test + ehitus + avaldamine
render.yaml           Pythoni API tasuta Render.com teenusena
```

GitHub Actions käivitab iga muudatuse järel Pythoni: kontrollib arvutusi (`build/test_api.py`), ehitab andmebaasist veebilehe andmefailid (`build/build.py`) ja avaldab lehe. Veebileht arvutab teekonnad ise brauseris; kui GitHubi muutujas `KARJAAR_API_URL` on Pythoni serveri aadress, küsib leht hinnad ja järjestuse serverilt ning kasutab brauseri arvutust ainult siis, kui server ei vasta.

Kitsal ekraanil (telefon ja püstine tahvel, kuni 900 px) on lehel kolm vaadet, mida vahetab alumine riba: otsing, tulemus ja kaart. Tabelite read laotakse seal kirjeteks, et ükski veerg ei jääks ekraanilt välja. Kood: `web/js/telefon.js` ja `web/css/lisad.css` lõpp.

## Kasutamine arvutis

```
python leia_karjaar.py                      # küsib toote, fraktsiooni ja koordinaadid
python projekt.py projekt_naidis.csv        # projekti arvutus, tulemus Excelis (pip install openpyxl)
python leia_karjaar.py "Purustatud kruus" 0/32 59.18 25.17 --ettevote TREV-2   # ainult ühe ettevõtte karjäärid (ka projekt.py)
python ettevotted.py trev                   # ettevõtete nimed, tunnused ja karjääride arv
python build/build.py                       # ehita veebileht kausta dist/
python muuda_hind.py --impordi hinnamuudatused.json   # veebilehel parandatud/lisatud hinnad (ka uued oma tooted) andmebaasi
pip install -r api/requirements.txt
uvicorn api.main:app --reload               # API: http://127.0.0.1:8000/docs
```

## Ettevõtete valik

Veebilehe rippmenüü „Ettevõtted“ jätab arvutustesse ja kaardile ainult valitud ettevõtete karjäärid. Valik kehtib otsingus (odavaim ja lähim), projektis ja distantsikaardil ning läheb kaasa salvestuse ja lingiga. Karjäär kuulub ettevõttele, kui ettevõte on loa omanik või müüb selle karjääri tooteid. Ettevõtete loendi koostab andmebaasist `ettevotted.py`, veebilehe osa on failis `web/js/ettevotted.js`. API-s on sama valik väljal `ettevotted`.

## Teede materjalinõuded projektis

Projektirežiimis saab lõigule valida, kelle nõuete järgi materjale kontrollitakse: riigitee, KOV tee või Tallinna tänav. Vaikimisi nõudeid ei kontrollita. Kood ja nõuete tabelid: `web/js/nouded.js`.

- **Teeregister:** tee numbri ja kilomeetrite järgi (nt tee 2, km 45,2–47,8) tulevad lõigu punktid, pikkus, katte laius ja liiklussagedus avalikust [teeregistri WFS teenusest](https://teeregister-api.mnt.ee/teenus/wfs?service=WFS&request=GetCapabilities). Mitu lõiku korraga saab sisestada nupuga „Impordi lõigud“: `tee nr; algus km; lõpp km`. Claude'i lehel ei tööta see osa turvapiirangu tõttu.
- **Kihi nõue** tuleb tee liigist, liiklusest ja kihi otstarbest. Tooted, mille LA-klass on nõudest halvem, jäävad valikust välja. Tooted, mille LA-klass on teadmata, jäävad sisse koos märkega; soovi korral arvestatakse ainult teadaoleva LA-klassiga tooteid.
- **Kontrollitakse** LA-klassi, kihi paksust ja fraktsiooni. Külmakindlust, peenosiseid, plaatsustegurit ja terastikulist koostist andmebaasis ei ole, need on tulemuste tabelis ja Exceli lehel „Nõuded“ kirjas, et neid müüja toimivusdeklaratsioonist kontrollida. Riigiteel on Excelis ka makseartikkel ja selle maht.
- **Tüüpkatendid** (Transpordiameti katendikataloog, Tallinna tüüpkonstruktsioonid) on eeltäidete all.

| Kus kehtib | Dokument | Mida tööriist sealt kasutab |
|---|---|---|
| Kõik avalikud teed | [määrus nr 101](https://www.riigiteataja.ee/akt/126112024003), redaktsioon 29.11.2024 | kihi paksus ja segu (§ 12), alla 200 sõidukiga tee alus (§ 12 lg 6), kruuskate (§ 5, § 15), kiilumise kulu (§ 12 lg 2) |
| Riigiteed, KOV teel soovitus | [KT_025_J8_r2](https://www.transpordiamet.ee/sites/default/files/documents/2026-12/KT_025_J8_r2_Killustikust%20katendikihtide%20ehitamine.pdf), 09.12.2026 | tabelid 1 ja 2 |
| Riigiteed, KOV teel soovitus | [KT_025_J21_r3](https://www.transpordiamet.ee/sites/default/files/documents/2026-03/KT_025_J21_r3_Elastsete%20teekatendite%20projekteerimine.pdf), 16.03.2026 | tüüpkatendid, tabel 24 |
| Riigiteed, KOV teel soovitus | [muldkeha ja dreenkihi juhise lisa 1](https://www.transpordiamet.ee/sites/default/files/documents/2024-06/Lisa_1_Muldkeha%20ja%20dreenkihi%20projekteerimise%2C%20ehitamise%20ja%20remondi%20juhis%20dreenivuse%20tagamise%20lisa%201.pdf), 10.06.2024 | peenosiste piir |
| Tallinna tänavad | [Tallinna määrus nr 35](https://www.riigiteataja.ee/akt/412082025002), 05.08.2025 | tabelid 8 ja 9, tüüpkonstruktsioonid |

Dokumendid on vaadatud 29.12.2026. Teiste omavalitsuste enda nõudeid tööriistas ei ole.

## Google'i kaart, sõiduaeg ja veograafik liikluse järgi

Kaardinupp „Google“ näitab Google'i kaarti koos liiklusinfoga ([Map Tiles API](https://developers.google.com/maps/documentation/tile)). Tulemuse juures on sõiduaeg liikluse järgi ([Routes API](https://developers.google.com/maps/documentation/routes)). Mõlemad kasutavad sama API võtit:

1. Loo [Google Cloudis](https://console.cloud.google.com/google/maps-apis) projekt, lülita sisse arveldus (Billing) ning teenused „Map Tiles API“ ja „Routes API“ ja loo API võti.
2. Piira võtit: „Websites“ alla `https://dreammmest.github.io/*` ja „API restrictions“ alla ainult need kaks teenust.
3. Sea „Quotas“ all päevapiirid: 3000 kaardipilti ja 500 sõiduaja päringut, kõigi külastajate ühisel võtmel 160 päringut. Kuus on tasuta 100 000 kaardipilti ja 5000 sõiduaja päringut, üle selle maksab 1000 sõiduaja päringut 10 dollarit (seis 28.12.2026).

Võtme saab kasutusele võtta kahel viisil:

- **Ainult endale:** kleebi võti veebilehel nupu „Google“ alla. See jääb ainult sellesse brauserisse.
- **Kõigile külastajatele:** lisa GitHubis saladus `GOOGLE_MAPS_KEY` (Settings → Secrets and variables → Actions) ja käivita töövoog uuesti. Võti on siis veebilehe koodis nähtav nagu iga Google'i kaardiga lehe puhul, seega peavad piirangud (punktid 2 ja 3) olema enne paigas.

Võtit ei tohi lisada repositooriumisse. Ilma võtmeta avab sama nupp lingi, millega saab sama vaate koos liiklusega avada Google Mapsis. Kood: `web/js/google.js` (kaart) ja `web/js/liiklus.js` (sõiduaeg ja veograafik).

Kuidas sõiduaega kasutatakse:

- **Praegu:** valitud karjäärist objektile sõidu kestus ja kohalejõudmise kellaaeg, uueneb iga 5 minuti järel. Ühise võtmega küsitakse seda alles siis, kui külastaja nuppu vajutab.
- **Tüüpiline nädal:** nupp „Arvuta veograafik tüüpilise liikluse järgi“ küsib sõiduaja iga tööpäeva eri kellaaegadel mõlemas suunas, vaikeseadetega kuni 70 päringut teekonna kohta. Kui esmaspäeva hommik ja reede õhtupoolik keskpäevast ei erine, piisab kuuest. Projektis on sama nupp jaotises „Veograafik karjääride kaupa“.
- **Veograafik** arvutatakse nende aegade järgi: ringi pikkus ja reiside arv nädalapäeva kaupa, tööpäevade arv ning viimase koorma kohalejõudmise aeg. Nädalavahetused ja riigipühad jäävad vahele, kui „Veograafiku seadetes“ ei ole valitud teisiti.
- **Veoki aeg:** Google arvestab sõiduautoga, sest veokite teekondi ta Eestis ei paku. Veoki ajaks on teedevõrgu veokiaeg, millele on liidetud ummiku lisaaeg kolmapäeva keskpäevaga võrreldes, aga mitte vähem kui Google'i aeg.
- **Andmed:** Google'ile saadetakse karjääri ja objekti koordinaadid. Saadud ajad on ainult avatud lehe mälus, sest Google'i tingimused ei luba neid salvestada. Excelisse ja jagamislinki need ei lähe.

## Veokite koormad

Kui „Veograafiku seadetes“ on mitu veokit, saab igale panna oma koorma. Veokid sõidavad ringe koos ja viimasel ringil läheb teele ainult nii palju veokeid, kui on vaja. Veo hind ja praamipileti osa arvutatakse keskmise koormaga. Kood: `web/js/lisad.js`.

## Salvestamine ja jagamislink

Otsingu või projekti saab veebilehel nimega salvestada (ainult kasutaja enda brauserisse) ja lingina jagada. Link sisaldab sisendit aadressi #-osas, mida brauser serverile ei saada; karjäärid ja hinnad arvutatakse avamisel uuesti. Käsitsi sisestatud hinnad lähevad kaasa ainult saatja valikul. Kood: `web/js/salvestus.js`.

```
https://dreammmest.github.io/karjaariotsija/#koht=58.38000,26.72000&toode=paekillustik&fr=16/32&kogus=850
```

Otsingu parameetrid: `koht` (laius,pikkus), `toode`, `fr`, `kogus` (t), `la`, `pesu` (pestud või pesemata), `vedu` (€/t·km), `koorem` (t), `jarjestus=lahim`, `luba=koik`, `hinnata=1`, `lati=0`, `ettevote` (tunnused komaga, nt `trev-2-grupp,moreen`). Veograafik: `veokeid` või `koormad` (iga veoki koorem tonnides, nt `25,18.5,31`), `toopaev` (h), `laadimine` (min), `algus` (nt `06:30`), `paevad` (5, 6 või 7). Projekti link (`#projekt=…`) on pakitud kujul.

## Andmete seis

- Hinnad, fraktsioonid ja tooted: müüjate hinnakirjad kontrollitud 28.12.2026 (Läti LVM 09.11.2026). Muudatuste logi: `python muuda_hind.py --ajalugu`.
- Load, omanikud, kehtivus ja maavaravarud: maavarade registri väljavõte 30.11.2026.
- Asukohad: mäeeraldiste kaardikiht (seis 10.12.2024), uuematel lubadel taotluse või rendilepingu piir. Kus täpset piiri veel ei ole, on asukoht maardla järgi ligikaudne ja see on andmebaasis kirjas (tabel `karjaar`, veerg `markus`).

Andmed: Maa- ja Ruumiameti maavarade register, LVĢMC (Läti), ettevõtete avalikud hinnakirjad, praamid.ee, veeteed.com, © OpenStreetMapi kaastöötajad (ODbL).
