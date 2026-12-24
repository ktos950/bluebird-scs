// Terminal Bluebird SCS: statyczna strona dla serwera fabularnego.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`);
const bezOgonkow = (t) => t.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const zl = (n) => new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' }).format(n);
const stan = { baza: null, ja: JSON.parse(sessionStorage.getItem('ja') || 'null'), wykaz: null };
const pamiec = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const I = {
  pulpit: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', prawo: 'M12 3v18M6 21h12M5 6h14M5 6l-3 8h6zM19 6l-3 8h6z', kontrola: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3', id: 'M3 5h18v14H3zM7 10h4v5H7zM14 10h4M14 14h4',
  sprawdz: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16', normy: 'M6 8h12l1 13H5zM9 8V5a3 3 0 016 0v3', progi: 'M4 20V10M10 20V4M16 20v-7M22 20H2', historia: 'M12 7v5l4 2M3 12a9 9 0 109-9 9 9 0 00-8 5M4 3v5h5', pouczenia: 'M4 4h16v12H9l-5 5z',
};
const ikona = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${I[n]}"/></svg>`;
let czasK; const powiedz = (t) => { const k = $('#komunikat'); k.textContent = t; k.className = 'jest'; clearTimeout(czasK); czasK = setTimeout(() => { k.className = ''; }, 3200); };
const kopiuj = async (t) => { try { await navigator.clipboard.writeText(t); powiedz('Skopiowano'); } catch { powiedz('Przeglądarka zablokowała kopiowanie'); } };

// ── Dane ──
const pobierz = async (u) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { kod: r.status }); return r.json(); };
async function baza() {
  if (stan.baza) return stan.baza;
  const b = await pobierz('dane/artykuly.json');
  for (const a of b.akty) for (const x of a.art) { x.akt = a; x.s = bezOgonkow(`${x.o || ''} ${x.t.join(' ')}`); }
  return (stan.baza = b);
}
const wykaz = async () => (stan.wykaz = await pobierz('dane/legitymacje.json')).legitymacje;
const bajty = (b) => Uint8Array.from(atob(b), (z) => z.charCodeAt(0));
async function zaloguj(nr, kod) {
  let k;
  try { k = await pobierz(`dane/konta/${nr}.json`); } catch (e) { throw new Error(e.kod === 404 ? 'Nieprawidłowy numer lub kod dostępu.' : 'Brak połączenia z bazą. Spróbuj ponownie.'); }
  const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(kod), 'PBKDF2', false, ['deriveKey']);
  const klucz = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bajty(k.sol), iterations: k.iteracje }, m, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let d; try { d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bajty(k.iv) }, klucz, bajty(k.dane)); } catch { throw new Error('Nieprawidłowy numer lub kod dostępu.'); }
  const ja = JSON.parse(new TextDecoder().decode(d)), w = (await wykaz())[nr];
  if (ocen(w).kl !== 'ok') throw new Error('Legitymacja jest nieważna. Skontaktuj się z zarządem.');
  stan.ja = ja; sessionStorage.setItem('ja', JSON.stringify(ja));
}
const wyloguj = () => { stan.ja = null; sessionStorage.removeItem('ja'); location.hash = '#/'; rysuj(); };
const naDate = (t) => { const [d, m, r] = t.split('.'); return new Date(+r, m - 1, +d, 23, 59, 59); };
function ocen(w) {
  if (!w) return { kl: 'zle', t: 'Brak w ewidencji', o: 'Taki numer nie został wydany.' };
  if (w.status !== 'wazna') return { kl: 'zle', t: 'Legitymacja unieważniona', o: `Nie uprawnia do czynności od ${w.od}.` };
  if (naDate(w.wazna) < new Date()) return { kl: 'zle', t: 'Legitymacja po terminie', o: `Ważność minęła ${w.wazna}.` };
  return { kl: 'ok', t: 'Legitymacja ważna', o: 'Funkcjonariusz pełni służbę.' };
}

// ── Minimalne wynagrodzenie: podstawa progów i mandatów (art. 48 i 53 KKS) ──
const MIN = { 2025: 4666, 2026: 4806, 2027: 4950 };
const minimalne = (d = new Date()) => MIN[d.getFullYear()] ?? MIN[Math.max(...Object.keys(MIN))];

// ── Widoki ──
const W = {};
W.logowanie = () => ({ html: `<form class="start" id="f"><img src="ikona.png?v=2" alt=""><div><h1>Bluebird SCS</h1><p class="cichy">Mobilny terminal służbowy</p></div>
  <label>Numer legitymacji<input name="nr" inputmode="numeric" autocomplete="off" maxlength="7" pattern="\\d{7}" required placeholder="7 cyfr"></label>
  <label>Kod dostępu<input name="kod" autocomplete="off" autocapitalize="characters" maxlength="14" required placeholder="XXXX-XXXX-XXXX"></label>
  <p class="blad" role="alert"></p><button class="btn glowny">Zaloguj</button><a class="btn cienki" href="#/weryfikacja">Sprawdź legitymację bez logowania</a>
  <p class="maly cichy">Kod dostaniesz na Discordzie komendą <b>/bluebird</b>. To terminal serwera fabularnego RP, niezwiązany z prawdziwą Służbą Celno-Skarbową. Nie wpisuj tu prawdziwych danych ani haseł.</p></form>`,
  po() { $('#f').onsubmit = async (e) => { e.preventDefault(); const f = e.target, b = $('button', f), kod = f.kod.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); b.disabled = true; b.textContent = 'Sprawdzam…'; $('.blad', f).textContent = '';
    try { await zaloguj(f.nr.value.trim(), kod); location.hash = '#/'; rysuj(); } catch (x) { $('.blad', f).textContent = x.message; b.disabled = false; b.textContent = 'Zaloguj'; } }; } });

W.pulpit = () => { const j = stan.ja; return { html: `<div class="stos duzy"><a class="tozsamosc" href="#/legitymacja">${j.foto ? `<img src="${esc(j.foto)}" alt="">` : ''}<div><h2>${esc(j.imie)}</h2><p>${esc(j.stopien)}</p><p class="cichy maly">${esc(j.wydzial)}</p></div></a>
  <div class="akcje">${[['kontrola', 'kontrola', 'Nowa kontrola'], ['artykuly', 'prawo', 'Artykuły'], ['weryfikacja', 'sprawdz', 'Sprawdź legitymację'], ['normy', 'normy', 'Normy przywozu'], ['progi', 'progi', 'Progi i mandaty'], ['pouczenia', 'pouczenia', 'Pouczenia'], ['historia', 'historia', 'Moje dokumenty']].map(([h, i, t]) => `<a href="#/${h}">${ikona(i)}<span>${t}</span></a>`).join('')}</div>
  <button class="btn cienki" id="wyl">Wyloguj</button></div>`, po() { $('#wyl').onclick = wyloguj; } }; };

// Ustawa nie używa potocznych słów, więc zamieniamy je na jej język; końcówki obcinamy ze względu na odmianę
const POTOCZNE = { papieros: 'akcyz', fajk: 'akcyz', alkohol: 'akcyz', wodk: 'akcyz', paliw: 'olej', rop: 'olej', gotowk: 'srodkow pienieznych', pieniadz: 'srodkow pienieznych', automat: 'automat', kasyn: 'hazard', lapowk: 'korzysc' };
const rdzen = (s) => { const p = Object.keys(POTOCZNE).find((k) => s.startsWith(k)); return p ? POTOCZNE[p] : s.length > 7 ? s.slice(0, -2) : s.length > 4 ? s.slice(0, -1) : s; };
const wstep = (x) => x.t.find((t) => t.length > 12) || x.t[0];
W.artykuly = async () => {
  await baza(); let filtr = sessionStorage.getItem('filtr') || 'czyny';
  const F = { czyny: 'Czyny zabronione', kks: 'Cały KKS', kas: 'Ustawa o KAS', ulub: 'Zapisane' };
  return { tytul: 'Artykuły', html: `<div class="stos"><label>Numer lub słowo<input type="search" id="q" placeholder="np. 86, papierosy, akcyza" value="${esc(sessionStorage.getItem('q') || '')}"></label><div class="filtry" role="group" aria-label="Zakres">${Object.entries(F).map(([k, t]) => `<button data-f="${k}" aria-pressed="${k === filtr}">${t}</button>`).join('')}</div><p class="cichy maly" id="ile" aria-live="polite"></p><ul class="lista" id="l"></ul><p class="maly cichy">${stan.baza.akty.map((a) => `<a href="${a.url}" target="_blank" rel="noopener">${esc(a.nazwa)}</a>: ${esc(a.zrodlo)}`).join('<br>')}<br>Stan na ${stan.baza.stan}. Krótkie nazwy artykułów są redakcyjne.</p></div>`,
    po() {
      const lista = () => {
        const q = $('#q').value.trim(), nr = /^(?:art\.?\s*)?(\d+[a-ząćęłńóśźż]*)\s*(kks|kas)?$/i.exec(q), sl = bezOgonkow(q).split(/\s+/).filter(Boolean).map(rdzen), ul = pamiec.get('ulubione', []);
        sessionStorage.setItem('q', q); sessionStorage.setItem('filtr', filtr);
        let w = stan.baza.akty.flatMap((a) => a.art).filter((x) => (filtr === 'ulub' ? ul.includes(`${x.akt.id}/${x.n}`) : filtr === 'czyny' ? x.w || x.p : x.akt.id === filtr));
        if (nr) w = w.filter((x) => x.n.toLowerCase().startsWith(nr[1].toLowerCase()) && (!nr[2] || x.akt.id === nr[2].toLowerCase())); else if (sl.length) w = w.filter((x) => sl.every((s) => x.s.includes(s))).sort((a, b) => sl.every((s) => bezOgonkow(b.o || '').includes(s)) - sl.every((s) => bezOgonkow(a.o || '').includes(s)));
        $('#ile').textContent = w.length ? `Znaleziono: ${w.length}` : filtr === 'ulub' && !q ? 'Nie masz jeszcze zapisanych artykułów.' : 'Brak wyników. Spróbuj krótszego słowa lub innego zakresu.';
        $('#l').innerHTML = w.map((x) => { let f = wstep(x); if (!nr && sl[0]) f = x.t.find((t) => bezOgonkow(t).includes(sl[0])) || f; return `<li><a href="#/art/${x.akt.id}/${encodeURIComponent(x.n)}"><b class="nr">${esc(x.n)}<br><span class="cichy maly">${x.akt.skrot}</span></b><span>${x.o ? `<b>${esc(x.o)}</b>` : ''}<span class="skrot">${podswietl(f, nr ? '' : sl[0])}</span></span></a></li>`; }).join('');
      };
      $('#q').oninput = lista; $$('[data-f]').forEach((b) => { b.onclick = () => { filtr = b.dataset.f; $$('[data-f]').forEach((z) => z.setAttribute('aria-pressed', z === b)); lista(); }; }); lista();
    } };
};
function podswietl(t, s) {
  if (!s) return esc(t); const i = bezOgonkow(t).indexOf(s); if (i < 0) return esc(t);
  const od = i > 70 ? i - 45 : 0; return `${od ? '…' : ''}${esc(t.slice(od, i))}<mark>${esc(t.slice(i, i + s.length))}</mark>${esc(t.slice(i + s.length))}`;
}
const znajdz = (akt, n) => stan.baza.akty.find((a) => a.id === akt)?.art.find((x) => x.n === n);
W.art = async (akt, n) => {
  await baza(); const x = znajdz(akt, n); if (!x) return { tytul: 'Artykuł', html: '<p>Nie ma takiego artykułu.</p>' };
  const id = `${akt}/${n}`, ma = () => pamiec.get('ulubione', []).includes(id);
  return { tytul: `Art. ${n} ${x.akt.skrot}`, html: `<article class="stos"><div>${x.o ? `<h2>${esc(x.o)}</h2>` : ''}<p class="cichy maly">${esc(x.r)}</p></div>
    ${x.w ? '<p class="info">Ten czyn może być <b>wykroczeniem skarbowym</b>. Mandat jest możliwy tylko w granicach art. 137 KKS.</p>' : x.p ? '<p class="info">Tylko <b>przestępstwo skarbowe</b>. Mandatu nie można nałożyć.</p>' : ''}${x.u ? `<p class="info">${esc(x.u)}</p>` : ''}
    <div class="przepis">${x.t.map((t) => `<p class="${/^(\d+[a-z]*|[a-z]{1,2})\) /.test(t) ? 'pkt' : /^podlega karze/.test(t) ? 'kara' : ''}">${esc(t)}</p>`).join('')}</div>
    <div class="rzad"><button class="btn" id="u">${ma() ? 'Usuń z zapisanych' : 'Zapisz'}</button><button class="btn" id="k">Kopiuj</button>${(x.w || x.p) && stan.ja ? `<a class="btn glowny" href="#/kontrola/${encodeURIComponent(n)}">Użyj w kontroli</a>` : ''}</div></article>`,
  po() { $('#u').onclick = () => { const u = pamiec.get('ulubione', []); pamiec.set('ulubione', ma() ? u.filter((z) => z !== id) : [...u, id]); $('#u').textContent = ma() ? 'Usuń z zapisanych' : 'Zapisz'; }; $('#k').onclick = () => kopiuj(`Art. ${n} ${x.akt.skrot}\n${x.t.join('\n')}`); } };
};

W.legitymacja = () => { const j = stan.ja, link = `${location.href.split('#')[0]}#/weryfikacja/${j.nr}`; const q = qrcode(0, 'M'); q.addData(link); q.make();
  return { tytul: 'Moja legitymacja', html: `<div class="stos duzy"><section class="leg"><div class="naglowek"><img src="ikona.png?v=2" alt=""><div><h2>Służba Celno-Skarbowa</h2><small>Legitymacja służbowa, serwer fabularny RP</small></div></div><div class="gora">${j.foto ? `<img class="foto" src="${esc(j.foto)}" alt="Zdjęcie postaci">` : ''}<div><h2>${esc(j.imie)}</h2><p>${esc(j.stopien)}</p><small>${esc(j.wydzial)}</small></div></div><dl><dt>Numer</dt><dd>${esc(j.nr)}</dd><dt>Nick Roblox</dt><dd>${esc(j.nick)}</dd><dt>Ważna do</dt><dd>${esc(j.wazna)}</dd><dt>Wydał(a)</dt><dd>${esc(j.wydal)}</dd></dl><p class="zywy" data-zegar></p></section><div class="qr">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div><p class="cichy maly">Kontrolowany może zeskanować kod i sprawdzić ważność legitymacji.</p></div>` }; };

W.weryfikacja = async (nr) => ({ tytul: 'Sprawdź legitymację', html: `<div class="stos duzy"><form id="f" class="stos"><label>Numer legitymacji<input name="nr" inputmode="numeric" maxlength="7" pattern="\\d{7}" required value="${esc(nr || '')}" placeholder="7 cyfr"></label><button class="btn glowny">Sprawdź</button></form><div id="w" aria-live="polite"></div></div>`,
  po() { const spr = async (n) => { const c = $('#w'); c.innerHTML = '<p>Sprawdzam…</p>';
    try { const w = Object.hasOwn(await wykaz(), n) ? stan.wykaz.legitymacje[n] : null, o = ocen(w); c.innerHTML = `<div class="stos"><div class="wynik ${o.kl}"><h2>${o.t}</h2><p>${esc(o.o)}</p></div>${w?.imie ? `<dl><dt>Imię i nazwisko</dt><dd>${esc(w.imie)}</dd><dt>Stopień</dt><dd>${esc(w.stopien)}</dd><dt>Miejsce służby</dt><dd>${esc(w.wydzial)}</dd><dt>Ważna do</dt><dd>${esc(w.wazna)}</dd></dl>` : ''}<p class="cichy maly">Ewidencja zaktualizowana: ${stan.wykaz.stan ? new Date(stan.wykaz.stan).toLocaleString('pl-PL') : 'jeszcze nigdy'}</p></div>`; } catch { c.innerHTML = '<p class="blad">Brak połączenia z ewidencją. Spróbuj ponownie.</p>'; } };
  $('#f').onsubmit = (e) => { e.preventDefault(); spr(e.target.nr.value); }; if (/^\d{7}$/.test(nr || '')) spr(nr); } });

W.normy = () => ({ tytul: 'Normy przywozu', html: `<form class="stos" id="f"><p class="cichy maly">Podróżny spoza Unii Europejskiej, towar do użytku osobistego. Ilości na jedną osobę.</p>
  <label>Transport<select name="tr"><option value="lad">Samochód, autobus, pociąg, pieszo</option><option value="lot">Samolot lub statek</option></select></label><label>Wiek<select name="wiek"><option value="1">Ukończone 17 lat</option><option value="0">Poniżej 17 lat</option></select></label>
  <div class="rzad">${[['pap', 'Papierosy (szt.)'], ['cyg', 'Cygaretki (szt.)'], ['cyga', 'Cygara (szt.)'], ['tyt', 'Tytoń (g)'], ['moc', 'Alkohol ponad 22% (l)'], ['sla', 'Alkohol do 22% (l)'], ['wino', 'Wino niemusujące (l)'], ['piwo', 'Piwo (l)'], ['war', 'Inne towary (euro)'], ['got', 'Gotówka (euro)']].map(([n, t]) => `<label>${t}<input name="${n}" type="number" min="0" step="any" inputmode="decimal"></label>`).join('')}</div><div id="w" class="stos" aria-live="polite"></div>
  <p class="cichy maly">Podstawa: art. 56 ustawy o VAT, a dla gotówki obowiązek zgłoszenia od 10 000 euro (art. 106f KKS).</p></form>`,
  po() { const f = $('#f'), licz = () => { const v = (n) => +f[n].value || 0, lot = f.tr.value === 'lot', m = f.wiek.value === '1', z = lot ? [200, 100, 50, 250] : [40, 20, 10, 50];
    const tyt = v('pap') / z[0] + v('cyg') / z[1] + v('cyga') / z[2] + v('tyt') / z[3], alk = v('moc') + v('sla') / 2, L = [], e = 1e-9;
    if (tyt) L.push([m && tyt <= 1 + e, 'Wyroby tytoniowe', m ? `Wykorzystano ${Math.round(tyt * 100)}% normy` : 'Zwolnienie nie przysługuje przed 17. rokiem życia']);
    if (alk) L.push([m && alk <= 1 + e, 'Alkohol i napoje alkoholowe', m ? `Wykorzystano ${Math.round(alk * 100)}% normy łącznej` : 'Zwolnienie nie przysługuje przed 17. rokiem życia']);
    if (v('wino')) L.push([m && v('wino') <= 4, 'Wino niemusujące', `${v('wino')} l z 4 l`]); if (v('piwo')) L.push([m && v('piwo') <= 16, 'Piwo', `${v('piwo')} l z 16 l`]);
    if (v('war')) L.push([v('war') <= (lot ? 430 : 300), 'Wartość towarów', `${v('war')} euro z ${lot ? 430 : 300} euro`]); if (v('got')) L.push([v('got') < 10000, 'Gotówka', v('got') < 10000 ? 'Bez obowiązku zgłoszenia' : 'Wymaga pisemnego zgłoszenia']);
    $('#w').innerHTML = L.map(([ok, t, o]) => `<div class="wynik ${ok ? 'ok' : 'zle'}"><h3>${ok ? 'W normie' : v('got') >= 10000 && t === 'Gotówka' ? 'Do zgłoszenia' : 'Ponad normę'}: ${t}</h3><p>${o}</p></div>`).join('') + (L.some((x) => !x[0]) ? '<a class="btn glowny" href="#/kontrola">Rozpocznij kontrolę</a>' : ''); }; f.oninput = licz; f.onsubmit = (e) => e.preventDefault(); } });

W.progi = () => ({ tytul: 'Progi i mandaty', html: `<form class="stos" id="f"><div class="rzad"><label>Kwota narażona na uszczuplenie lub wartość (zł)<input name="kw" type="number" min="0" step="0.01" inputmode="decimal"></label><label>Rok czynu<select name="rok">${Object.keys(MIN).map((r) => `<option ${+r === new Date().getFullYear() ? 'selected' : ''}>${r}</option>`).join('')}</select></label></div><div id="w" class="stos" aria-live="polite"></div></form>`,
  po() { const f = $('#f'), licz = () => { const m = MIN[f.rok.value], k = f.kw.value === '' ? null : +f.kw.value; const o = k == null ? '' : k <= 5 * m ? ['Nie przekracza ustawowego progu', 'Czyn może być wykroczeniem skarbowym, jeśli przewiduje to dany artykuł.', 'ok'] : k <= 200 * m ? ['Mała wartość', 'Powyżej ustawowego progu: przestępstwo skarbowe.', 'zle'] : k <= 500 * m ? ['Powyżej małej wartości', 'Przestępstwo skarbowe.', 'zle'] : k <= 1000 * m ? ['Duża wartość', 'Przestępstwo skarbowe dużej wartości.', 'zle'] : ['Wielka wartość', 'Przestępstwo skarbowe wielkiej wartości.', 'zle'];
    $('#w').innerHTML = `${o ? `<div class="wynik ${o[2]}"><h2>${o[0]}</h2><p>${o[1]}</p></div>` : ''}<dl><dt>Minimalne wynagrodzenie</dt><dd>${zl(m)}</dd><dt>Ustawowy próg (5×)</dt><dd>${zl(5 * m)}</dd><dt>Najniższy mandat (1/10)</dt><dd>${zl(m / 10)}</dd><dt>Najwyższy mandat (5×)</dt><dd>${zl(5 * m)}</dd><dt>Wyrok nakazowy do (10×)</dt><dd>${zl(10 * m)}</dd><dt>Grzywna sądowa do (20×)</dt><dd>${zl(20 * m)}</dd><dt>Mała wartość do (200×)</dt><dd>${zl(200 * m)}</dd><dt>Duża wartość ponad (500×)</dt><dd>${zl(500 * m)}</dd></dl><p class="cichy maly">Podstawa: <a href="#/art/kks/48">art. 48</a> i <a href="#/art/kks/53">art. 53 KKS</a>.</p>`; }; f.oninput = licz; f.onsubmit = (e) => e.preventDefault(); licz(); } });

W.pouczenia = () => ({ tytul: 'Pouczenia', html: `<div>${[
  ['Rozpoczęcie kontroli', ['„Dzień dobry, [stopień, imię i nazwisko], Służba Celno-Skarbowa. Rozpoczynam kontrolę celno-skarbową. Proszę o dokumenty i przygotowanie towaru do okazania.”', 'Okaż legitymację, zanim zaczniesz czynności. Podaj powód i zakres kontroli.'], 'kas/64'],
  ['Mandat karny', ['Wskaż wykroczenie skarbowe, które zarzucasz, i kwotę grzywny.', '„Może Pan/Pani odmówić przyjęcia mandatu. Wtedy sprawa będzie prowadzona dalej na zasadach ogólnych i może trafić do sądu.”', 'Mandat kredytowany trzeba opłacić w ciągu 7 dni od przyjęcia. Mandatu nie stosuje się, gdy należność nie została uiszczona albo gdy trzeba orzec przepadek przedmiotów.'], 'kks/137'],
  ['Zatrzymanie osoby', ['„Zostaje Pan/Pani zatrzymany(-a) z powodu podejrzenia popełnienia przestępstwa skarbowego.” Podaj konkretną przyczynę.', 'Poinformuj o prawie do kontaktu z adwokatem lub radcą prawnym, zawiadomienia wskazanej osoby, złożenia lub odmowy złożenia oświadczenia, pomocy tłumacza i lekarza oraz zażalenia do sądu.', 'Sporządź protokół i wydaj jego odpis.'], 'kks/113'],
  ['Zatrzymanie towaru', ['Opisz towar: rodzaj, ilość, znaki akcyzy i stan opakowań. Zrób zdjęcia.', 'Przelicz towar przy kontrolowanym i wydaj pokwitowanie.'], 'kks/86'],
  ['Utrudnianie kontroli', ['„Wzywam do zachowania zgodnego z prawem i umożliwienia kontroli. Udaremnianie lub utrudnianie kontroli jest czynem zabronionym.”'], 'kks/83'],
].map(([t, p, a]) => `<details><summary>${t}</summary><div>${p.map((x) => `<p>${x}</p>`).join('')}<a href="#/art/${a}">Zobacz art. ${a.split('/')[1]} ${a.slice(0, 3).toUpperCase()}</a></div></details>`).join('')}</div><p class="cichy maly" data-odstep>Formułki przygotowane na potrzeby gry.</p>` });

const KROKI = ['Okazano legitymację', 'Podano przyczynę kontroli', 'Sprawdzono dokumenty', 'Sprawdzono towar i bagaż', 'Pouczono o prawach'];
const WYNIKI = ['Bez uwag', 'Pouczenie', 'Mandat karny', 'Zatrzymanie towaru', 'Przekazanie do Wydziału Dochodzeniowo-Śledczego'];
W.kontrola = async (art) => {
  await baza(); const cz = stan.baza.akty[0].art.filter((x) => x.w || x.p), m = minimalne();
  const pole = (n, t, o = '') => `<label>${t}<input name="${n}" maxlength="100" ${o}></label>`;
  return { tytul: 'Nowa kontrola', html: `<form class="stos duzy" id="f"><section class="stos"><label>Rodzaj<select name="rodzaj">${['Pojazd osobowy', 'Pojazd ciężarowy', 'Bagaż podróżnego', 'Lokal lub magazyn', 'Punkt gier'].map((x) => `<option>${x}</option>`).join('')}</select></label>${pole('miejsce', 'Miejsce', 'required')}${pole('osoba', 'Kontrolowany (postać lub nick)', 'required')}<div class="rzad">${pole('dok', 'Dokument RP')}${pole('rej', 'Numer rejestracyjny')}</div></section>
    <section><h2>Czynności</h2>${KROKI.map((k, i) => `<label class="znacznik"><input type="checkbox" name="krok" value="${i}">${k}</label>`).join('')}</section>
    <section><h2 class="nadtow">Ujawnione towary</h2><div id="tow"></div><button type="button" class="btn cienki" id="dod">Dodaj towar</button></section>
    <section class="stos"><h2>Rozstrzygnięcie</h2><label>Wynik<select name="wynik">${WYNIKI.map((x) => `<option>${x}</option>`).join('')}</select></label><label>Kwalifikacja prawna<select name="art"><option value="">Brak</option>${cz.map((x) => `<option value="${esc(x.n)}" ${x.n === art ? 'selected' : ''}>art. ${esc(x.n)} KKS${x.o ? `: ${esc(x.o)}` : ''}</option>`).join('')}</select></label>
    <label id="kw" hidden>Kwota mandatu (${zl(m / 10)} do ${zl(5 * m)})<input name="kwota" type="number" step="0.01" min="${m / 10}" max="${5 * m}" inputmode="decimal"></label><label>Uwagi<textarea name="uwagi" maxlength="700"></textarea></label></section>
    <p class="blad" role="alert"></p><button class="btn glowny">Utwórz dokument</button></form>`,
  po() { const f = $('#f'); const wiersz = () => { if ($$('.towar').length >= 10) return powiedz('Najwyżej 10 pozycji'); const d = document.createElement('div'); d.className = 'towar'; d.innerHTML = '<input aria-label="Nazwa towaru" placeholder="Nazwa" maxlength="60"><input aria-label="Ilość" placeholder="Ilość" maxlength="12"><input aria-label="Wartość w złotych" placeholder="Wartość zł" type="number" min="0" step="0.01"><button type="button" aria-label="Usuń towar">×</button>'; $('button', d).onclick = () => d.remove(); $('#tow').append(d); $('input', d).focus(); };
    $('#dod').onclick = wiersz; const wid = () => { const t = f.wynik.value === 'Mandat karny'; $('#kw').hidden = !t; f.kwota.required = t; }; f.wynik.onchange = wid; wid();
    f.onsubmit = (e) => { e.preventDefault(); const x = znajdz('kks', f.art.value), blad = (t) => { $('.blad', f).textContent = t; };
      if (f.wynik.value !== 'Bez uwag' && f.wynik.value !== 'Pouczenie' && !x) return blad('Wybierz kwalifikację prawną.');
      if (f.wynik.value === 'Mandat karny' && !x.w) return blad(`Art. ${x.n} KKS nie przewiduje wykroczenia skarbowego, więc mandat jest niemożliwy.`);
      const t = new Date(), j = stan.ja, dw = (n) => String(n).padStart(2, '0');
      const d = { id: `KT/${j.nr}/${t.getFullYear() % 100}${dw(t.getMonth() + 1)}${dw(t.getDate())}${dw(t.getHours())}${dw(t.getMinutes())}${dw(t.getSeconds())}`, ts: +t, rodzaj: f.rodzaj.value, miejsce: f.miejsce.value.trim(), osoba: f.osoba.value.trim(), dok: f.dok.value.trim(), rej: f.rej.value.trim().toUpperCase(), kroki: $$('[name=krok]:checked', f).map((k) => KROKI[k.value]), towary: $$('.towar').map((r) => $$('input', r).map((i) => i.value.trim())).filter((r) => r[0]), wynik: f.wynik.value, art: x ? `art. ${x.n} KKS${x.o ? ` (${x.o})` : ''}` : '', kwota: f.wynik.value === 'Mandat karny' ? +f.kwota.value : null, uwagi: f.uwagi.value.trim(), kto: j.imie, stopien: j.stopien, nr: j.nr, wyslano: false };
      pamiec.set(`dok-${j.nr}`, [d, ...pamiec.get(`dok-${j.nr}`, [])].slice(0, 200)); location.hash = `#/dokument/${encodeURIComponent(d.id)}`; }; } };
};
const tekstDok = (d) => { const l = '-'.repeat(34); return [`SŁUŻBA CELNO-SKARBOWA`, `Dokument fabularny, serwer RP`, l, d.wynik === 'Mandat karny' ? 'MANDAT KARNY' : 'PROTOKÓŁ KONTROLI', `Nr ${d.id}`, new Date(d.ts).toLocaleString('pl-PL'), l, `Rodzaj: ${d.rodzaj}`, `Miejsce: ${d.miejsce}`, `Kontrolowany: ${d.osoba}`, d.dok && `Dokument: ${d.dok}`, d.rej && `Pojazd: ${d.rej}`, l, 'Czynności:', ...(d.kroki.length ? d.kroki.map((k) => `[x] ${k}`) : ['brak zaznaczonych']), d.towary.length && `${l}\nTowary:`, ...d.towary.map(([n, i, w]) => `${n}${i ? `, ${i}` : ''}${w ? `, ${zl(+w)}` : ''}`), l, `Wynik: ${d.wynik}`, d.art && `Podstawa: ${d.art}`, d.kwota && `KWOTA: ${zl(d.kwota)}`, d.uwagi && `Uwagi: ${d.uwagi}`, l, `${d.stopien} ${d.kto}`, `Legitymacja ${d.nr}`].filter(Boolean).join('\n'); };
const dokumenty = () => pamiec.get(`dok-${stan.ja.nr}`, []);
W.dokument = (id) => { const d = dokumenty().find((x) => x.id === id); if (!d) return { tytul: 'Dokument', html: '<p>Nie ma takiego dokumentu na tym urządzeniu.</p>' };
  return { tytul: d.wynik === 'Mandat karny' ? 'Mandat' : 'Protokół', html: `<div class="stos duzy"><div class="paragon">${esc(tekstDok(d))}\n\n</div><div class="stos nie-drukuj"><button class="btn glowny" id="w">${d.wyslano ? 'Wysłano na Discord' : 'Wyślij na Discord'}</button><div class="rzad"><button class="btn" id="k">Kopiuj</button><button class="btn" id="p">Drukuj</button></div></div></div>`,
  po() { const b = $('#w'); b.disabled = d.wyslano; $('#k').onclick = () => kopiuj(tekstDok(d)); $('#p').onclick = () => print();
    b.onclick = async () => { if (!stan.ja.hook) return powiedz('Kanał Discord nie jest połączony. Skopiuj dokument.'); b.disabled = true; b.textContent = 'Wysyłam…';
      try { const r = await fetch(stan.ja.hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'Bluebird SCS', allowed_mentions: { parse: [] }, embeds: [{ title: `${d.wynik === 'Mandat karny' ? '🧾 Mandat karny' : '📋 Protokół kontroli'}`, color: d.wynik === 'Bez uwag' ? 0x2e8b57 : 0xc9a24b, description: `\`\`\`\n${tekstDok(d).replaceAll('`', "'").slice(0, 3900)}\n\`\`\``, footer: { text: `${d.stopien} ${d.kto} | ${d.nr}` }, timestamp: new Date(d.ts).toISOString() }] }) }); if (!r.ok) throw new Error(r.status);
        d.wyslano = true; pamiec.set(`dok-${stan.ja.nr}`, dokumenty().map((x) => (x.id === d.id ? d : x))); b.textContent = 'Wysłano na Discord'; powiedz('Dokument jest na Discordzie'); } catch (e) { b.disabled = false; b.textContent = 'Wyślij na Discord'; powiedz(e.message === '404' ? 'Połączenie wygasło. Zaloguj się ponownie.' : 'Nie udało się wysłać. Spróbuj ponownie.'); } }; } }; };
W.historia = () => { const l = dokumenty(); return { tytul: 'Moje dokumenty', html: l.length ? `<ul class="lista">${l.map((d) => `<li><a href="#/dokument/${encodeURIComponent(d.id)}"><b class="nr">${new Date(d.ts).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' })}</b><span><b>${esc(d.osoba)}</b><span class="skrot">${esc(d.wynik)}${d.kwota ? `, ${zl(d.kwota)}` : ''}${d.wyslano ? '' : ', niewysłany'}</span></span></a></li>`).join('')}</ul><p class="cichy maly" data-odstep>Dokumenty są zapisane tylko w tej przeglądarce.</p>` : '<div class="stos"><p>Nie masz jeszcze dokumentów. Pojawią się tu po pierwszej kontroli.</p><a class="btn glowny" href="#/kontrola">Rozpocznij kontrolę</a></div>' }; };

// ── Nawigacja ──
const PUBLICZNE = ['weryfikacja', 'artykuly', 'art', 'normy', 'progi'];
let kolej = 0;
async function rysuj() {
  const n = ++kolej, [s = '', ...a] = location.hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  const nazwa = !stan.ja && !PUBLICZNE.includes(s) ? 'logowanie' : Object.hasOwn(W, s) && s !== 'logowanie' ? s : 'pulpit';
  let v; try { v = await W[nazwa](...a); } catch (e) { console.error(e); v = { tytul: 'Brak połączenia', html: '<div class="stos"><p>Nie udało się wczytać danych.</p><button class="btn">Spróbuj ponownie</button></div>', po: () => { $('main button').onclick = rysuj; } }; }
  if (n !== kolej) return;
  $('#naglowek').innerHTML = v.tytul ? `<button class="wstecz" aria-label="Wróć">←</button><h1>${esc(v.tytul)}</h1>` : '';
  const w = $('.wstecz'); if (w) w.onclick = () => (history.length > 1 ? history.back() : (location.hash = '#/'));
  $('#widok').innerHTML = v.html; $('#widok').scrollTop = 0; v.po?.();
  $('#menu').innerHTML = stan.ja ? [['', 'pulpit', 'Pulpit'], ['artykuly', 'prawo', 'Artykuły'], ['kontrola', 'kontrola', 'Kontrola'], ['legitymacja', 'id', 'Legitymacja']].map(([h, i, t]) => `<a href="#/${h}" ${(s || '') === h || (s === 'art' && h === 'artykuly') ? 'aria-current="page"' : ''}>${ikona(i)}${t}</a>`).join('') : '';
  document.title = `${v.tytul || 'Bluebird SCS'} | terminal fabularny RP`; tik();
}
function tik() { const t = new Date(); $('#zegar').textContent = t.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); $('#siec').textContent = navigator.onLine ? 'Połączono' : 'Brak sieci'; const z = $('[data-zegar]'); if (z) z.textContent = t.toLocaleString('pl-PL'); }
setInterval(tik, 1000); addEventListener('hashchange', rysuj);
// Uprawnienia sprawdzamy ponownie po każdym otwarciu: cofnięta legitymacja kończy sesję
if (stan.ja) wykaz().then((w) => { if (ocen(w[stan.ja.nr]).kl !== 'ok') { wyloguj(); powiedz('Legitymacja straciła ważność'); } }, () => {});
rysuj();
