/* [B291→B298] 💳 대출·닥터론·학자금 1탭 상환 바로가기 UX — RW_LOAN_UX291 b291-1.0.0
 *  [B298] 터치 타깃 통일: [상환·관리 →] .lu291-go min-height 30→32px · padding 0 10px (B295 디렉터리 32px 기준). VERSION 문자열은 유지.
 *  - 사용자 실플레이 불편("대출 갚는 곳이 안 보인다" — `신용등급 계단 · 대출` 섹션이 접혀 있음) 해소.
 *  - 기존 app.js · engine-sim.js · engine-line-headcount.js 를 **한 줄도 고치지 않고**
 *    런타임 DOM 관찰(MutationObserver) + DOM 주입 + RW_APP.handleAction('loanGoMine') 호출만으로 붙는 독립 경량 모듈.
 *  - 1) 자산/통장/금융 화면의 보유 대출 요약 줄(#asset-loan-line · #cash-loan-line · #fin-loan-line, B259) 헤더에
 *       미니 버튼 [상환·관리 →] 를 추가한다.
 *       탭 시 사업/금융 → 자금·대출(cash) 이동 + 접힌 `신용등급 계단 · 대출` 자동 펼침(내 대출·대환·구제 탭)
 *       + `내 대출` 영역으로 부드럽게 스크롤 + 1.8초 플래시.
 *  - 2) 보유 대출 1건↑일 때만 보이는 대출 요약 미니 스트립(#loan-ux291-strip):
 *       총 잔액 · 이번 달 예상 이자(잔액×실효금리÷12, ICL 유예 중이면 0) · 가장 높은 금리 대출명 + [상환·관리 →]
 *       + 닥터론 / 학자금(ICL) / 주담대 / 신용대출 등 보유 대출 유형 배지.
 *  - 성능: 요약은 p.loans 순회 1회(loanDebtSummary 읽기 전용) · DOM 주입은 멱등(이미 있으면 변경 0) · rAF/setTimeout 디바운스.
 *  - 돈 복사 0 · 세이브 필드 0 · p.cash 변동 0 (읽기 전용 UI).
 *  - 로드 순서: index.html engine-ach-b287.js 다음 · app.js 앞(스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b291-1.0.0';
  if (root.RW_LOAN_UX291 && root.RW_LOAN_UX291.v === 291) return;
  var sim = root.RW_SIM || null;
  var life = root.RW_LIFE || null;
  var DOC = (typeof document !== 'undefined') ? document : null;

  var LINE_IDS = ['asset-loan-line', 'cash-loan-line', 'fin-loan-line'];
  var LINE_ID_SET = { 'asset-loan-line': 1, 'cash-loan-line': 1, 'fin-loan-line': 1 };
  var STRIP_ID = 'loan-ux291-strip';
  var CSS_ID = 'ux291-css';

  /* 카테고리 정의 — 표시 순서 고정(닥터론 → 학자금(ICL) → 주담대 → 전세 → 신용대출 → 사업자 → 자동차 → 담보) */
  var CAT_ORDER = ['doctor', 'icl', 'mortgage', 'jeonse', 'credit', 'biz', 'auto', 'secured'];
  var CAT_LABEL = {
    doctor: '🩺 닥터론',
    icl: '🎓 학자금(ICL)',
    mortgage: '🏠 주담대',
    jeonse: '🔑 전세대출',
    credit: '💳 신용대출',
    biz: '🏢 사업자대출',
    auto: '🚗 자동차',
    secured: '📄 담보대출'
  };

  /* ─────────────────────────── 포맷 헬퍼 ─────────────────────────── */
  function safeNum(v, fb) { v = +v; return isFinite(v) ? v : (fb || 0); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function curScale() {
    try { return (sim && typeof sim.currencyScaleNow === 'function') ? (sim.currencyScaleNow() || 1) : 1; } catch (e) { return 1; }
  }
  /* app.js fmtWon 과 동일한 표기(원/만원/억원/조원) — 물가·화폐개혁 배율 반영 */
  function fmtWon(n) {
    if (n === null || n === undefined || isNaN(n)) return '-';
    n = n / curScale();
    var a = Math.abs(Math.round(n));
    var neg = n < 0 && a > 0;
    var out;
    if (a < 10000) out = a.toLocaleString('ko-KR') + '원';
    else if (a < 1e8) {
      var m = a / 1e4;
      var mv = m >= 100 ? Math.round(m) : Math.round(m * 10) / 10;
      out = mv >= 10000 ? '1억원' : (mv.toLocaleString('ko-KR') + '만원');
    } else if (a < 1e12) {
      var e = a / 1e8;
      out = (e >= 100 ? Math.round(e).toLocaleString('ko-KR') : (Math.round(e * 10) / 10).toLocaleString('ko-KR')) + '억원';
    } else {
      out = (Math.round(a / 1e11) / 10).toLocaleString('ko-KR') + '조원';
    }
    return (neg ? '-' : '') + out;
  }
  /* 연 금리(소수) → 퍼센트 문자열(최대 소수 2자리, 불필요한 0 제거) */
  function ratePct(rate) {
    var p = Math.round(safeNum(rate, 0) * 10000) / 100;
    if (p % 1 === 0) return String(p);
    return p.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  }

  /* ─────────────────────────── 대출 분류 ─────────────────────────── */
  function classify(item) {
    if (!item) return { id: 'credit', label: CAT_LABEL.credit };
    var pid = String(item.productId || '');
    var kind = String(item.kind || '');
    var name = String(item.productName || item.name || '');
    if (pid === 'bank_doctor_loan' || name.indexOf('닥터론') >= 0) return { id: 'doctor', label: CAT_LABEL.doctor };
    if (item.icl || kind === 'student' || pid === 'stu_tuition' || pid === 'stu_living' || name.indexOf('학자금') >= 0) return { id: 'icl', label: CAT_LABEL.icl };
    if (kind === 'mortgage' || kind === 'policy_mortgage') return { id: 'mortgage', label: CAT_LABEL.mortgage };
    if (kind === 'jeonse') return { id: 'jeonse', label: CAT_LABEL.jeonse };
    if (kind === 'business' || kind === 'policy_biz' || kind === 'lease') return { id: 'biz', label: CAT_LABEL.biz };
    if (kind === 'auto' || kind === 'auto_loan') return { id: 'auto', label: CAT_LABEL.auto };
    if (kind === 'stock' || kind === 'bond' || kind === 'deposit' || kind === 'insurance') return { id: 'secured', label: CAT_LABEL.secured };
    return { id: 'credit', label: CAT_LABEL.credit };
  }
  function categoryOf(item) { return classify(item).id; }

  function shortNameOf(item) {
    var pid = item && item.productId;
    var prod = (pid && life && life.LOAN_PRODUCT_MAP) ? life.LOAN_PRODUCT_MAP[pid] : null;
    if (prod && prod.short) return prod.short;
    if (prod && prod.name) return prod.name;
    return String((item && (item.productName || item.name)) || '대출');
  }
  function fullNameOf(item) {
    var pid = item && item.productId;
    var prod = (pid && life && life.LOAN_PRODUCT_MAP) ? life.LOAN_PRODUCT_MAP[pid] : null;
    if (item && item.productName) return String(item.productName);
    if (prod && prod.name) return String(prod.name);
    return '대출';
  }

  /* ─────────────────────────── 요약 계산(읽기 전용) ─────────────────────────── */
  function rawLoanMap(p) {
    var map = {};
    var list = (p && p.loans) || [];
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      if (l && l.uid != null) map[l.uid] = l;
    }
    return map;
  }
  function iclDeferred(s, raw, item) {
    try {
      if (sim && typeof sim.loanICLDeferred === 'function' && raw) return !!sim.loanICLDeferred(s, raw);
    } catch (e) { }
    return !!(item && item.deferred);
  }
  /* loanDebtSummary(s) 를 읽기 전용으로 사용. 실패 시 p.loans 단순 정규화 폴백. */
  function debtItems(s) {
    var items = [];
    if (sim && typeof sim.loanDebtSummary === 'function') {
      try {
        var ds = sim.loanDebtSummary(s);
        if (ds && Array.isArray(ds.items)) items = ds.items;
      } catch (e) { items = []; }
    }
    if (items.length) return items;
    /* 폴백 — engine 없이도 동작 */
    var p = s && s.player, out = [];
    ((p && p.loans) || []).forEach(function (l, idx) {
      if (!l || l.status === 'closed' || l.status === 'bankrupt') return;
      var bal = Math.max(0, Math.round(safeNum(l.principal, 0)));
      if (bal <= 0) return;
      var eff = safeNum(l.rate, 0);
      if (l.rateType === 'variable' && sim && sim.macroEffectiveLoanRate) { try { eff = sim.macroEffectiveLoanRate(s, l.rate); } catch (e0) { } }
      out.push({
        uid: l.uid != null ? l.uid : null, legacyIndex: l.productId ? undefined : idx,
        productId: l.productId || null, productName: l.productName || '대출',
        kind: l.kind || (l.icl ? 'student' : 'credit'), principal: bal, rate: l.rate, effRate: eff,
        status: l.status || 'active', icl: !!l.icl, legacy: !l.productId
      });
    });
    return out;
  }

  function summarize(s) {
    var out = {
      count: 0, totalBalance: 0, monthlyInterest: 0, deferredCount: 0,
      topRateLoan: null, badges: [], items: [], byCategory: {}, sig: ''
    };
    if (!s || !s.player) return out;
    var p = s.player;
    var rawMap = rawLoanMap(p);
    var items = debtItems(s);
    var byCat = {};
    var sigParts = [];
    var top = null;
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it) continue;
      var principal = Math.max(0, Math.round(safeNum(it.principal, 0)));
      if (principal <= 0) continue;
      if (it.status === 'closed' || it.status === 'bankrupt') continue;
      var cat = classify(it);
      var effRate = safeNum(it.effRate, safeNum(it.rate, 0));
      var raw = (it.uid != null) ? rawMap[it.uid] : null;
      var deferred = false;
      var monthlyInterest = 0;
      if (cat.id === 'icl' && iclDeferred(s, raw, it)) {
        deferred = true;
      } else if (it.productId === 'illegal_loan' || it.kind === 'illegal') {
        var wk = raw && raw.weekRate != null ? safeNum(raw.weekRate, effRate) : effRate;
        monthlyInterest = Math.round(principal * wk * 52 / 12);
      } else {
        monthlyInterest = Math.round(principal * effRate / 12);
      }
      if (monthlyInterest < 0) monthlyInterest = 0;
      out.count++;
      out.totalBalance += principal;
      out.monthlyInterest += monthlyInterest;
      if (deferred) out.deferredCount++;
      byCat[cat.id] = (byCat[cat.id] || 0) + 1;
      var row = {
        uid: it.uid != null ? it.uid : null, productId: it.productId || null,
        name: shortNameOf(it), productName: fullNameOf(it),
        category: cat.id, label: cat.label, kind: it.kind || '',
        principal: principal, rate: effRate, ratePct: ratePct(effRate),
        monthlyInterest: monthlyInterest, deferred: deferred, legacy: !!it.legacy
      };
      out.items.push(row);
      sigParts.push([row.uid || '', row.productId || '', row.category, row.principal, row.rate, row.deferred ? 1 : 0].join(':'));
      if (!top || effRate > top.rate || (effRate === top.rate && principal > top.principal)) {
        top = { uid: row.uid, productId: row.productId, name: row.productName, shortName: row.name, productName: row.productName, category: row.category, rate: effRate, ratePct: row.ratePct, principal: principal };
      }
    }
    out.topRateLoan = top;
    out.byCategory = byCat;
    for (var c = 0; c < CAT_ORDER.length; c++) {
      var cid = CAT_ORDER[c];
      if (byCat[cid]) out.badges.push({ id: cid, label: CAT_LABEL[cid], count: byCat[cid] });
    }
    out.sig = sigParts.join('|');
    return out;
  }

  /* ─────────────────────────── HTML 생성 ─────────────────────────── */
  function goBtnHtml(extraClass) {
    return '<button type="button" class="lu291-go' + (extraClass ? ' ' + extraClass : '') + '" data-ux291-go="1" aria-label="대출 상환·관리 화면으로 이동">상환·관리 →</button>';
  }
  function stripHtml(sm) {
    if (!sm || !sm.count) return '';
    var badges = '';
    for (var i = 0; i < sm.badges.length; i++) {
      var b = sm.badges[i];
      badges += '<span class="lu291-badge" data-ux291-badge="' + esc(b.id) + '">' + esc(b.label) + '</span>';
    }
    var top = sm.topRateLoan;
    var intTxt;
    if (sm.monthlyInterest > 0) intTxt = '약 ' + fmtWon(sm.monthlyInterest);
    else if (sm.deferredCount > 0) intTxt = '0원 (유예)';
    else intTxt = '0원';
    var deferTag = (sm.deferredCount > 0) ? '<span class="lu291-defer">학자금 이자 유예 ' + sm.deferredCount + '건</span>' : '';
    var bestHtml = top
      ? '<span class="lu291-best">최고 금리 <b data-ux291-best="' + esc(top.name) + '">' + esc(top.name) + '</b> <span data-ux291-best-rate="' + esc(top.ratePct) + '">연 ' + esc(top.ratePct) + '%</span></span>'
      : '';
    return '<div class="loan-ux291-strip" data-ux291-strip="1" data-ux291-count="' + sm.count + '" data-ux291-sig="' + esc(sm.sig) + '" role="region" aria-label="보유 대출 한눈에">'
      + '<div class="lu291-head">'
      + '<span class="lu291-total">💳 보유 대출 <b>' + sm.count + '건</b> · 총 잔액 <b data-ux291-total="' + Math.round(sm.totalBalance) + '">' + esc(fmtWon(sm.totalBalance)) + '</b></span>'
      + goBtnHtml()
      + '</div>'
      + '<div class="lu291-badges">' + badges + '</div>'
      + '<div class="lu291-line">'
      + '<span class="lu291-int">이번 달 예상 이자 <b data-ux291-interest="' + Math.round(sm.monthlyInterest) + '">' + esc(intTxt) + '</b></span>'
      + bestHtml
      + deferTag
      + '</div>'
      + '</div>';
  }

  /* ─────────────────────────── CSS ─────────────────────────── */
  function injectCss() {
    try {
      if (!DOC || !DOC.head) return false;
      if (DOC.getElementById(CSS_ID)) return true;
      var st = DOC.createElement('style');
      st.id = CSS_ID;
      st.textContent =
        '.loan-ux291-strip{margin:6px 0 4px;padding:9px 10px;border-radius:14px;background:var(--fill,rgba(255,255,255,.08));border:1px solid rgba(130,168,255,.24);font-size:12px;line-height:1.4;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;word-break:keep-all}' +
        '.lu291-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-width:0}' +
        '.lu291-total{font-weight:800;color:var(--text,#F2F6FB);min-width:0;flex:1 1 150px;overflow-wrap:anywhere;font-size:12.5px}' +
        '.lu291-total b{font-weight:800}' +
        '.lu291-badges{display:flex;flex-wrap:wrap;gap:4px;margin:5px 0 4px;min-width:0}' +
        '.lu291-badge{display:inline-flex;align-items:center;max-width:100%;padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:800;line-height:1.3;white-space:nowrap;border:1px solid transparent;box-sizing:border-box}' +
        '.lu291-badge[data-ux291-badge="doctor"]{background:rgba(96,165,250,.18);border-color:rgba(96,165,250,.42);color:#BFDBFE}' +
        '.lu291-badge[data-ux291-badge="icl"]{background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.40);color:#BBF7D0}' +
        '.lu291-badge[data-ux291-badge="mortgage"]{background:rgba(251,191,36,.16);border-color:rgba(251,191,36,.40);color:#FDE68A}' +
        '.lu291-badge[data-ux291-badge="jeonse"]{background:rgba(196,181,253,.16);border-color:rgba(196,181,253,.40);color:#DDD6FE}' +
        '.lu291-badge[data-ux291-badge="credit"]{background:rgba(184,200,218,.14);border-color:rgba(184,200,218,.34);color:#D7E3F0}' +
        '.lu291-badge[data-ux291-badge="biz"]{background:rgba(251,146,60,.16);border-color:rgba(251,146,60,.40);color:#FED7AA}' +
        '.lu291-badge[data-ux291-badge="auto"]{background:rgba(125,211,252,.16);border-color:rgba(125,211,252,.40);color:#BAE6FD}' +
        '.lu291-badge[data-ux291-badge="secured"]{background:rgba(148,163,184,.16);border-color:rgba(148,163,184,.36);color:#CBD5E1}' +
        '.lu291-line{display:flex;flex-wrap:wrap;align-items:center;gap:2px 8px;min-width:0;color:var(--quiet,#B8C8DA);font-size:11.5px}' +
        '.lu291-line b{color:var(--text,#F2F6FB);font-weight:800}' +
        '.lu291-int,.lu291-best{min-width:0;overflow-wrap:anywhere}' +
        '.lu291-defer{display:inline-block;padding:1px 6px;border-radius:99px;background:rgba(74,222,128,.14);color:#BBF7D0;font-size:10px;font-weight:800;white-space:nowrap}' +
        '.lu291-go{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;margin-left:auto;min-height:32px;padding:0 10px;border-radius:9px;border:1px solid rgba(130,168,255,.55);background:rgba(130,168,255,.16);color:#DCE7FF;font-size:11px;font-weight:800;line-height:1.2;white-space:nowrap;cursor:pointer;touch-action:manipulation}' +
        '.lu291-go:active{transform:scale(.97)}' +
        '.loan-brief[data-ux291="1"] .loan-brief-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-width:0}' +
        '.lu291-headtxt{min-width:0;flex:1 1 140px;overflow-wrap:anywhere}' +
        '.loan-brief[data-ux291="1"] .loan-brief-head .lu291-go{margin-left:auto}' +
        '.lu291-flash{animation:lu291flash 1.8s ease-out 1;border-radius:6px}' +
        '@keyframes lu291flash{0%{background:rgba(130,168,255,.34)}100%{background:transparent}}';
      DOC.head.appendChild(st);
      return true;
    } catch (e) { return false; }
  }

  /* ─────────────────────────── DOM 주입 ─────────────────────────── */
  function makeGoBtn() {
    var b = DOC.createElement('button');
    b.type = 'button';
    b.className = 'lu291-go';
    b.setAttribute('data-ux291-go', '1');
    b.setAttribute('aria-label', '대출 상환·관리 화면으로 이동');
    b.textContent = '상환·관리 →';
    return b;
  }
  function makeStripEl(sm) {
    var wrap = DOC.createElement('div');
    wrap.innerHTML = stripHtml(sm);
    return wrap.firstElementChild;
  }
  function findBriefs() {
    var list = DOC.querySelectorAll('.loan-brief');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var id = list[i].id || '';
      if (LINE_ID_SET[id]) out.push(list[i]);
    }
    return out;
  }
  function decorateBrief(brief, sm) {
    if (!brief) return false;
    var changed = false;
    var head = brief.querySelector('.loan-brief-head');
    if (head && !head.querySelector('[data-ux291-go]')) {
      var span = DOC.createElement('span');
      span.className = 'lu291-headtxt';
      while (head.firstChild) span.appendChild(head.firstChild);
      head.appendChild(span);
      head.appendChild(makeGoBtn());
      brief.setAttribute('data-ux291', '1');
      changed = true;
    }
    if (sm && sm.count > 0) {
      /* 자금·대출 화면처럼 요약 줄이 접힌 section 안에 있으면, section 헤더 앞(=화면 맨 위)에 스트립을 둬서 바로 보이게 한다 */
      var anchor = brief;
      try {
        var sec = brief.closest ? brief.closest('section.sec') : null;
        if (sec && sec.parentNode && sec.parentNode.id === 'screen') anchor = sec;
      } catch (e0) { }
      var prev = anchor.previousElementSibling;
      var next = anchor.nextElementSibling;
      var existing = (prev && prev.getAttribute && prev.getAttribute('data-ux291-strip') === '1') ? prev
        : ((next && next.getAttribute && next.getAttribute('data-ux291-strip') === '1') ? next : null);
      if (!existing) {
        var el = makeStripEl(sm);
        if (el && anchor.parentNode) { anchor.parentNode.insertBefore(el, anchor); changed = true; }
      } else if (existing.getAttribute('data-ux291-sig') !== sm.sig) {
        var el2 = makeStripEl(sm);
        if (el2 && existing.parentNode) { existing.parentNode.replaceChild(el2, existing); changed = true; }
      }
    }
    return changed;
  }
  function syncStripIds() {
    if (!DOC) return;
    var strips = DOC.querySelectorAll('[data-ux291-strip="1"]');
    if (!strips.length) return;
    var primary = null;
    var ov = DOC.getElementById('overlay');
    if (ov && !ov.classList.contains('hidden')) primary = ov.querySelector('[data-ux291-strip="1"]');
    if (!primary) {
      var scr = DOC.getElementById('screen');
      primary = scr ? scr.querySelector('[data-ux291-strip="1"]') : null;
    }
    if (!primary) primary = strips[0];
    for (var i = 0; i < strips.length; i++) {
      var el = strips[i];
      if (el === primary) {
        if (el.id !== STRIP_ID) { try { el.id = STRIP_ID; } catch (e0) { el.setAttribute('id', STRIP_ID); } }
      } else if (el.id === STRIP_ID) {
        try { el.removeAttribute('id'); } catch (e1) { }
      }
    }
  }
  function apply() {
    if (!DOC) return 0;
    var changed = 0;
    try {
      var briefs = findBriefs();
      if (!briefs.length) { syncStripIds(); return 0; }
      var A = root.RW_APP;
      var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
      if (!s) return 0;
      var sm = summarize(s);
      if (!sm.count) {
        /* 대출 0건 — 기존 요약 줄도 없어야 정상. 혹시 남아 있으면 버튼만 정리하지 않고 그대로 둔다(앱 렌더 결과 존중) */
        return 0;
      }
      for (var i = 0; i < briefs.length; i++) {
        if (decorateBrief(briefs[i], sm)) changed++;
      }
      syncStripIds();
    } catch (e) { }
    return changed;
  }

  /* ─────────────────────────── 스케줄러 · 관찰자 ─────────────────────────── */
  var _applyTimer = null, _bound = false, _obs = null;
  function scheduleApply() {
    try {
      if (!DOC || !DOC.getElementById) return;
      if (_applyTimer != null) return;
      /* [B312] setTimeout(0) → 마이크로태스크 — DOM 변이와 같은 태스크(같은 페인트 프레임) 안에서 주입해 1프레임 늦은 2차 페인트(깜빡임) 제거 */
      var run = function () { _applyTimer = null; try { apply(); } catch (e) { } };
      if (typeof queueMicrotask === 'function') { _applyTimer = 1; queueMicrotask(run); }
      else if (typeof Promise === 'function') { _applyTimer = 1; Promise.resolve().then(run); }
      else { _applyTimer = setTimeout(run, 0); }
    } catch (e) { }
  }
  function bind() {
    if (_bound || !DOC || !DOC.addEventListener) return false;
    _bound = true;
    DOC.addEventListener('click', onClick, false);
    try {
      if (typeof root.MutationObserver === 'function' || typeof MutationObserver === 'function') {
        var MO = root.MutationObserver || MutationObserver;
        _obs = new MO(function () { if (root.__RW_UX_SYNC_B312) return; scheduleApply(); });
        var scr = DOC.getElementById('screen'); if (scr) { try { _obs.observe(scr, { childList: true, subtree: true }); } catch (e0) { } }
        var ov = DOC.getElementById('overlay'); if (ov) { try { _obs.observe(ov, { childList: true, subtree: true }); } catch (e1) { } }
      }
    } catch (e2) { }
    try { DOC.addEventListener('DOMContentLoaded', function () { try { injectCss(); scheduleApply(); } catch (e3) { } }, { once: true }); } catch (e4) { }
    try { root.addEventListener('load', function () { try { scheduleApply(); } catch (e5) { } }); } catch (e6) { }
    scheduleApply();
    return true;
  }

  /* ─────────────────────────── 1탭 이동 + 자동 펼침 + 부드러운 스크롤 ─────────────────────────── */
  var _followToken = 0;
  function findLoanSection() {
    if (!DOC) return null;
    var secs = DOC.querySelectorAll('#screen section.sec');
    for (var i = 0; i < secs.length; i++) {
      var t = secs[i].querySelector('.sec-t');
      var tx = t ? (t.textContent || '') : '';
      if (tx.indexOf('신용등급 계단') >= 0) return secs[i];
    }
    for (var j = 0; j < secs.length; j++) {
      var k = secs[j].getAttribute('data-sec') || '';
      if (k.indexOf('loancenter') >= 0) return secs[j];
    }
    return null;
  }
  function findMyLoansEl() {
    if (!DOC) return null;
    var lc = DOC.getElementById('loan-center');
    if (lc) {
      var cands = lc.querySelectorAll('.muted');
      for (var i = 0; i < cands.length; i++) {
        var tx = (cands[i].textContent || '').replace(/\s+/g, ' ').trim();
        if (/^내 대출\s*\(/.test(tx)) return cands[i];
      }
      var all = lc.querySelectorAll('div,span,h3,h4,p');
      for (var k = 0; k < all.length; k++) {
        if (all[k].children && all[k].children.length) continue;
        var tx2 = (all[k].textContent || '').replace(/\s+/g, ' ').trim();
        if (/^내 대출\s*\(/.test(tx2)) return all[k];
      }
    }
    return DOC.getElementById('loan-tier-chips') || DOC.getElementById('loan-center');
  }
  function openSection(sec) {
    if (!sec) return false;
    if (sec.classList.contains('open')) return true;
    var head = sec.querySelector('.sec-h');
    if (head) { try { head.click(); } catch (e0) { } }
    if (!sec.classList.contains('open')) {
      sec.classList.add('open');
      if (head) head.setAttribute('aria-expanded', 'true');
      try {
        var A = root.RW_APP, UI = A && A.UI;
        var key = sec.getAttribute('data-sec') || '';
        if (UI && UI.openSections && typeof UI.openSections.set === 'function' && key) UI.openSections.set(key, true);
      } catch (e1) { }
    } else {
      var h2 = sec.querySelector('.sec-h');
      if (h2) h2.setAttribute('aria-expanded', 'true');
    }
    return sec.classList.contains('open');
  }
  function openAncestorDetails(el) {
    var guard = 0;
    while (el && el !== DOC.body && guard++ < 40) {
      if (el.tagName === 'DETAILS' && !el.open) { try { el.open = true; } catch (e0) { } }
      el = el.parentElement;
    }
  }
  function followOpenAndScroll() {
    if (!DOC) return null;
    var scr = DOC.getElementById('screen');
    var sec = findLoanSection();
    var opened = openSection(sec);
    /* B70 slimming 으로 카드 안쪽이 <details class="biz-acc"> 세부 항목 아코디언으로 한 번 더 접혀 있으면 함께 펼친다 */
    var lc = DOC.getElementById('loan-center');
    var detailsOpened = 0;
    try {
      var probe = lc || findMyLoansEl();
      var guard = 0;
      while (probe && probe !== DOC.body && guard++ < 40) {
        if (probe.tagName === 'DETAILS' && !probe.open) { probe.open = true; detailsOpened++; }
        probe = probe.parentElement;
      }
    } catch (eD) { }
    var target = findMyLoansEl();
    var res = { opened: !!opened, detailsOpened: detailsOpened, scrolled: false, top: null };
    if (!scr || !target) return res;
    try {
      var r = target.getBoundingClientRect(), sr = scr.getBoundingClientRect();
      var top = Math.max(0, Math.round(scr.scrollTop + (r.top - sr.top) - 10));
      res.top = top;
      if (typeof scr.scrollTo === 'function') scr.scrollTo({ top: top, behavior: 'smooth' });
      else scr.scrollTop = top;
      res.scrolled = true;
    } catch (e0) {
      try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); res.scrolled = true; } catch (e1) { }
    }
    try {
      target.classList.add('lu291-flash');
      setTimeout(function () { try { target.classList.remove('lu291-flash'); } catch (e2) { } }, 1900);
    } catch (e3) { }
    res.scrollHeight = scr.scrollHeight; res.clientHeight = scr.clientHeight;
    API._lastFollow = res;
    return res;
  }
  function scheduleFollow() {
    var token = ++_followToken;
    var run = function () { if (token === _followToken) { try { followOpenAndScroll(); } catch (e) { } } };
    if (typeof root.requestAnimationFrame === 'function') {
      root.requestAnimationFrame(function () { setTimeout(run, 70); });
    } else {
      setTimeout(run, 70);
    }
  }
  function manualNavigate() {
    var A = root.RW_APP;
    if (!A || !A.UI) return false;
    var UI = A.UI;
    UI.tab = 'biz'; UI.sub = UI.sub || {}; UI.sub.biz = 'cash';
    if (!UI.loan || typeof UI.loan !== 'object') UI.loan = { tier: 'mine', sub: null, fin: null, productId: null, amount: 10000000, months: null, method: null, grace: 0, sort: 'recommended', showReport: false, showAllFin: false, compare: false, refiFrom: null, reliefKind: null };
    UI.loan.tier = 'mine'; UI.loan.sub = null; UI.loan.fin = null;
    UI.modal = null; UI._modalScroll = 0;
    try { if (typeof A.renderOverlay === 'function') A.renderOverlay(); } catch (e0) { }
    try { UI.dirty = true; if (typeof A.renderScreen === 'function') A.renderScreen(); if (typeof A.updateHUD === 'function') A.updateHUD(); } catch (e1) { return false; }
    return true;
  }
  /* [상환·관리 →] 1탭: 앱 자체 액션 loanGoMine(내 대출로) 실행 → 실패 시 동일 상태 직접 설정 */
  function goRepay() {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    if (!A || !s) return false;
    var nav = false;
    try {
      if (typeof A.handleAction === 'function') A.handleAction('loanGoMine', { dataset: {} });
      nav = !!(A.UI && A.UI.tab === 'biz' && A.UI.sub && A.UI.sub.biz === 'cash');
    } catch (e) { nav = false; }
    if (!nav) nav = manualNavigate();
    if (!nav) return false;
    scheduleFollow();
    return true;
  }
  function onClick(ev) {
    try {
      var t = ev && ev.target;
      if (!t || !t.closest) return;
      var btn = t.closest('[data-ux291-go]');
      if (!btn) return;
      if (ev.preventDefault) ev.preventDefault();
      if (ev.stopPropagation) ev.stopPropagation();
      goRepay();
    } catch (e) { }
  }

  /* ─────────────────────────── 초기화 · API 노출 ─────────────────────────── */
  try { injectCss(); } catch (eI0) { }
  try { bind(); } catch (eI1) { }
  if (DOC && DOC.readyState === 'loading') {
    try { DOC.addEventListener('DOMContentLoaded', function () { try { bind(); scheduleApply(); } catch (eD0) { } }, { once: true }); } catch (eD1) { }
  } else if (DOC) {
    try { bind(); scheduleApply(); } catch (eD2) { }
  }

  var API = {
    v: 291, VERSION: VERSION, LINE_IDS: LINE_IDS, STRIP_ID: STRIP_ID, CSS_ID: CSS_ID,
    CAT_ORDER: CAT_ORDER, CAT_LABEL: CAT_LABEL,
    esc: esc, fmtWon: fmtWon, ratePct: ratePct, curScale: curScale,
    classify: classify, categoryOf: categoryOf, shortNameOf: shortNameOf, fullNameOf: fullNameOf,
    summarize: summarize, stripHtml: stripHtml, goBtnHtml: goBtnHtml,
    injectCss: injectCss, apply: apply, scheduleApply: scheduleApply, bind: bind,
    decorateBrief: decorateBrief, syncStripIds: syncStripIds, findBriefs: findBriefs,
    findLoanSection: findLoanSection, findMyLoansEl: findMyLoansEl, openSection: openSection, openAncestorDetails: openAncestorDetails,
    followOpenAndScroll: followOpenAndScroll, scheduleFollow: scheduleFollow,
    goRepay: goRepay, manualNavigate: manualNavigate, onClick: onClick
  };
  root.RW_LOAN_UX291 = API;
  if (sim) { try { sim.loanUx291 = API; } catch (eS) { } }
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
