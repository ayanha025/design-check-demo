(() => {
  const { HTML, CHANGES, NAME, FIRST, LAYER, ICONS } = window.SCREEN;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const on = new Set();
  let mode = 'look'; // look: 미리 바꿔 둔 세 곳 찾기 · make: 직접 바꿔 보기
  let scanned = false;
  let design = null; // 맞는 화면을 재서 만든 시안
  let run = 0;

  // ---------- 화면 띄우고 재기 ----------
  // 봇은 Playwright 창에서 재고, 여기서는 같은 코드를 iframe 안에서 돌린다
  const pageOf = (frame) => ({ evaluate: async (fn, arg) => JSON.parse(JSON.stringify(await frame.contentWindow.eval(`(${fn})`)(arg))) });
  const show = (frame, html) => new Promise((done) => {
    frame.onload = async () => { frame.onload = null; await frame.contentDocument.fonts.ready; done(); };
    frame.srcdoc = html;
  });
  const change = (frame, ids) => {
    const d = frame.contentDocument;
    const picked = CHANGES.filter((c) => ids.has(c.id));
    const st = d.createElement('style');
    st.textContent = picked.map((c) => c.css ?? '').join('\n');
    d.head.append(st);
    picked.forEach((c) => c.js?.(d));
  };
  // 진짜 시안에서는 Figma 층 이름이 나온다. 연습 화면은 코드 이름 대신 알아보기 쉬운 이름을 붙인다
  const easy = (s) => String(s).replace(/icon\/[\w-]+/g, (m) => ICONS[m] ?? m);
  const named = (f) => { f.children.forEach((c) => { c.name = LAYER[c.name] ?? c.name; }); return f; };
  // 상품 사진(img)은 아이콘이 아니라서 빼고, 사진 칸(.photo)의 자리 · 크기 · 둥글기로 비교한다
  const measure = async (frame) => {
    const m = await window.QA.measure(pageOf(frame));
    return { ...m, icons: m.icons.filter((i) => i.pieces) };
  };

  // 연습용 변환은 360×760 화면 기준이고 모든 버튼을 IconButton 으로 이름 붙인다. 화면 크기를 맞추고, 디자인 시스템 IconButton 만 버튼으로 넘긴다(체크 상자 · 수량 버튼은 안의 아이콘으로 비교)
  const asFigma = (m) => ({ ...window.QA.asFigma({ ...m, buttons: m.buttons.filter((b) => /ds-icon-button/.test(b.selector)) }), absoluteBoundingBox: { x: 0, y: 0, width: 375, height: 812 } });

  /** 봇이 하는 일 그대로: 재기 → 비교 → 원인별로 묶기 → 티켓 글 */
  function compare(app) {
    const res = window.QA.compareScreen({ figma: design, app });
    const screen = { id: '01', name: NAME, figmaNode: '0:1', figmaUrl: '', stateDescribe: NAME, viewport: { width: 375, height: 812 }, diffs: res.diffs, missing: res.missing };
    const report = { project: 'demo', label: '장바구니 시안', dataNote: '지어낸 예시 자료', screens: [screen] };
    const { causes } = window.QA.buildCauses(report);
    return { res, causes, tickets: causes.map((c) => window.QA.buildTicket(c, report, { createdAt: '' })), seen: { texts: app.texts.length, boxes: app.boxes.length, icons: app.icons.length } };
  }

  // ---------- 표시 ----------
  function boxesOf(d, res) {
    if (d.abox) return { a: d.abox };
    for (const list of [res.matches, res.buttonPairs, res.iconPairs, res.boxPairs]) {
      const hit = list?.find((x) => x.f.node === d.figmaNode);
      if (hit) return { a: hit.a, f: hit.f };
    }
    return { f: d.box ?? d.fbox };
  }
  const rect = (b, cls) => `<i class="${cls}" style="left:${b.x - 3}px;top:${b.y - 3}px;width:${b.w + 6}px;height:${b.h + 6}px"></i>`;
  function drawMarks({ causes, res }) {
    $('marks').innerHTML = causes.map((c, n) => {
      let first = null;
      const html = c.items.map((d) => {
        const { a, f } = boxesOf(d, res);
        const far = a && f && ['x', 'y', 'gap', 'width', 'height'].includes(d.property);
        first ??= a ?? f;
        return (a ? rect(a, 'a') : '') + (f && (!a || far) ? rect(f, 'd') : '');
      }).join('');
      return `<div data-n="${n}">${html}${first ? `<b style="left:${Math.max(2, first.x - 15)}px;top:${Math.max(2, first.y - 15)}px">${n + 1}</b>` : ''}</div>`;
    }).join('');
  }
  const cleanLine = (t) => easy(t.line).replace(` (${NAME})`, '');

  /** 티켓 본문(Jira 문서 모양)에서 비교표를 꺼내 세로로 보여 준다 */
  function ticketHtml(t) {
    const doc = t.fields('DEMO').description;
    const txt = (n) => n.text != null ? easy(n.text) : (n.content ?? []).map(txt).join('');
    const [head, ...rows] = doc.content.find((x) => x.type === 'table').content.map((r) => r.content.map(txt));
    const cls = { '시안 값': 'd', '화면 값': 'a' };
    const r = rows[0];
    return `<article class="ticket"><h3>${esc(easy(t.title))}</h3><table>${head.map((h, i) => `<tr><th scope="row">${esc(h)}</th><td class="${cls[h] ?? ''}">${esc(r[i])}</td></tr>`).join('')}</table>${rows.length > 1 ? `<p class="quiet">같은 이유로 ${rows.length - 1}곳이 더 달라요</p>` : ''}</article>`;
  }

  function showResult(out, ms) {
    const { causes, tickets, seen } = out;
    const skipped = CHANGES.filter((c) => c.fine && on.has(c.id));
    $('title').textContent = causes.length ? `다른 곳을 ${causes.length}개 찾았어요` : '시안과 같아요';
    $('summary').textContent = `글자 ${seen.texts}개 · 상자 ${seen.boxes}개 · 아이콘 ${seen.icons}개를 ${Math.max(0.1, ms / 1000).toFixed(1)}초 안에 쟀어요`;
    const why = skipped.map((c) => `<p class="quiet">${esc(c.name)}: ${esc(c.why)}</p>`).join('');
    $('p-list').innerHTML = `${causes.length ? `<ol>${tickets.map((t, n) => `<li><button type="button" aria-pressed="false" data-n="${n}"><b>${n + 1}</b><span>${esc(cleanLine(t))}${causes[n].count > 1 ? `<small>같은 이유로 ${causes[n].count}곳이 달라요</small>` : ''}</span></button></li>`).join('')}</ol>` : ''}${why}${causes.length || why ? '' : '<p class="quiet">바꿀 곳을 골라 다시 찾아 보세요</p>'}`;
    $('p-jira').innerHTML = causes.length ? `<p class="quiet">개발자가 보고 고칠 수 있게 업무 도구 Jira에 이렇게 올려요</p>${tickets.map(ticketHtml).join('')}` : '<p class="quiet">다른 곳이 없으면 수정 요청을 올리지 않아요</p>';
    $('p-talk').innerHTML = `<div class="talk"><p class="me">!검수 ${NAME}</p><p>${esc(causes.length
      ? `⚠️ [${NAME}] 디자인 검수 결과: 시안과 다른 곳 ${causes.length}개\n\n${tickets.map((t) => `• ${cleanLine(t)}`).join('\n')}`
      : `✅ [${NAME}] 디자인 검수 통과\n\n확인한 화면은 시안과 같습니다.`)}</p></div>`;
    $('after').hidden = false;
    $('fix').hidden = mode === 'look' || !causes.length;
    $('legend').hidden = !causes.length;
    drawMarks(out);
    tab('list');
  }
  function tab(name) {
    for (const k of ['list', 'jira', 'talk']) {
      $(`t-${k}`).setAttribute('aria-selected', String(k === name));
      $(`t-${k}`).tabIndex = k === name ? 0 : -1;
      $(`p-${k}`).hidden = k !== name;
    }
  }
  function clearResult() {
    $('marks').innerHTML = '';
    $('after').hidden = $('legend').hidden = true;
    $('title').textContent = mode === 'look' ? '두 화면에 다른 곳이 3개 있어요' : '바꿀 곳을 골라 보세요';
    $('summary').textContent = mode === 'look' ? '먼저 눈으로 찾아본 뒤 자동으로 찾기를 눌러 보세요' : '앱 화면을 바꾼 뒤 자동으로 찾기를 눌러 보세요';
  }

  // ---------- 누르기 ----------
  function drawControls() {
    const groups = [...new Set(CHANGES.map((c) => c.group))];
    $('changes').innerHTML = groups.map((g) => `<fieldset><legend>${g}</legend>${CHANGES.filter((c) => c.group === g).map((c) => `<label><input type="checkbox" data-id="${c.id}">${c.name}</label>`).join('')}</fieldset>`).join('');
  }
  function syncControls() {
    document.querySelectorAll('#changes input').forEach((i) => { i.checked = on.has(i.dataset.id); });
    document.body.dataset.mode = mode;
    fit();
    $('status').textContent = mode === 'look' ? (scanned ? '다 찾았어요' : '다른 곳이 3개 있어요') : on.size ? `${on.size}곳을 바꿨어요` : '바꾼 곳이 없어요';
  }
  async function redraw() {
    const mine = ++run;
    scanned = false;
    $('scan').disabled = true;
    syncControls();
    clearResult();
    await show($('app'), HTML);
    if (mine !== run) return false;
    change($('app'), on);
    $('scan').disabled = false;
    return true;
  }
  async function scan() {
    const mine = run;
    $('scan').disabled = true;
    try {
      const t = performance.now();
      const out = compare(await measure($('app')));
      if (mine !== run) return null;
      scanned = true;
      syncControls();
      view('app');
      showResult(out, performance.now() - t);
      return out;
    } catch (e) {
      console.error(e);
      clearResult();
      $('title').textContent = '화면을 비교하지 못했어요';
      $('summary').textContent = '페이지를 새로 고친 뒤 다시 눌러 주세요';
      return null;
    } finally { if (mine === run) $('scan').disabled = false; }
  }

  $('changes').addEventListener('change', (e) => { const { id } = e.target.dataset; if (e.target.checked) on.add(id); else on.delete(id); redraw(); });
  $('scan').addEventListener('click', async () => { await scan(); $('title').scrollIntoView({ block: 'nearest' }); });
  /** 새 문제: 묶음마다 하나씩, 방금 나온 것은 빼고 고른다 */
  async function another() {
    const pool = CHANGES.filter((c) => !c.fine && !on.has(c.id));
    on.clear();
    for (const g of new Set(pool.map((c) => c.group))) {
      const some = pool.filter((c) => c.group === g);
      on.add(some[Math.floor(Math.random() * some.length)].id);
    }
    mode = 'look';
    const ok = await redraw();
    scrollTo(0, 0);
    if (ok) $('scan').focus({ preventScroll: true });
  }
  $('again').addEventListener('click', another);
  $('shuffle').addEventListener('click', another);
  $('make').addEventListener('click', () => {
    on.clear(); mode = 'make'; redraw();
    $('c-title').focus({ preventScroll: true });
    $('c-title').scrollIntoView({ block: 'nearest' });
  });
  $('reset').addEventListener('click', () => { on.clear(); redraw(); });
  // 휴대폰: 시안과 앱을 같은 자리에서 번갈아 본다
  const views = [...document.querySelectorAll('.flip button')];
  function view(name) {
    document.querySelector('.phones').dataset.view = name;
    views.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
  }
  views.forEach((b) => b.addEventListener('click', () => view(b.dataset.view)));
  $('fix').addEventListener('click', async () => { on.clear(); if (await redraw()) await scan(); });
  $('p-list').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const pick = b.getAttribute('aria-pressed') !== 'true';
    $('p-list').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b && pick)));
    $('marks').querySelectorAll('div').forEach((m) => m.classList.toggle('dim', pick && m.dataset.n !== b.dataset.n));
    if (innerWidth < 600 && pick) { view('app'); document.querySelector('.phones').scrollIntoView({ block: 'start' }); }
  });
  const names = ['list', 'jira', 'talk'];
  names.forEach((k, i) => {
    $(`t-${k}`).addEventListener('click', () => tab(k));
    $(`t-${k}`).addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      const next = names[(i + step + 3) % 3];
      tab(next); $(`t-${next}`).focus();
    });
  });

  // 화면 높이에 맞춰 두 화면이 스크롤 없이 다 보이게 줄인다. 휴대폰은 너비에 맞춘다
  function fit() {
    const w = innerWidth;
    const used = mode === 'look' ? 416 : w < 1180 ? 336 : 680; // 두 화면 말고 옆 칸이 쓰는 너비
    const s = w < 600 ? Math.min((w - 40) / 375, Math.max(0.6, (innerHeight - 128) / 812))
      : w < 860 ? (w - 54) / 2 / 375 : Math.min(0.9, Math.max(0.52, (innerHeight - 190) / 812), (w - used) / 750);
    document.documentElement.style.setProperty('--s', s.toFixed(4));
  }
  addEventListener('resize', fit);
  fit();

  // ---------- 시작 ----------
  window.DEMO = {}; // test.mjs 가 쓴다
  window.DEMO.ready = (async () => {
    drawControls();
    await show($('design'), HTML);
    design = window.QA.extractFrame(named(asFigma(await measure($('design')))), { c1: 'IconButton' });
    FIRST.forEach((id) => on.add(id));
    await redraw();
  })();
  window.DEMO.check = async (ids) => {
    mode = 'make'; on.clear(); ids.forEach((i) => on.add(i));
    await redraw();
    const { causes } = await scan();
    return causes.map((c) => ({ title: c.title, props: [...new Set([c, ...(c.effects ?? [])].flatMap((x) => x.items.map((d) => d.property)))] }));
  };
})();
