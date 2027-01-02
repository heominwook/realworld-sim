/* [B297→B298] 📈 투자·주식·코인·배당·예적금 한눈에 미니 스트립 + 1탭 포트폴리오 바로가기 UX — RW_INVEST_UX297 b297-1.0.0
 *  [B298] 터치 타깃 통일: [포트폴리오 →]/[투자 열기 →] .iu297-go min-height 30→32px · padding 0 10px (B295 디렉터리 32px 기준). VERSION 문자열은 유지.
 *  - B291 대출 · B293 부동산 스트립과 통일된 디자인의 독립 경량 모듈.
 *  - 기존 app.js · engine-sim.js · engine-loan-ux291.js · engine-housing-ux293.js 를 **한 줄도 고치지 않고**
 *    런타임 DOM 관찰(MutationObserver) + DOM 주입 + RW_APP.handleAction 호출만으로 붙는다.
 *  - 1) 투자 화면 상단과 자산 구성(가계부 모달, #overlay .asset-acc 앞)에 미니 스트립(#invest-ux297-strip)을 주입한다:
 *       · 보유 0건: 📈 투자 미보유 · 예적금/주식/코인 살펴보기 + [투자 열기 →]
 *       · 보유 1건↑: 총 평가액 · 평가손익(±%) · 예상 월 배당·이자 합계
 *                   + 유형 배지(📈 주식 · 🪙 코인 · 🏦 예적금 · 🏢 리츠, 보유 유형만 · 건수) + [포트폴리오 →]
 *       · 투자 화면 = 사업/금융 탭의 주식(stock) · 🪙 코인(coin) · 🏦 금융(fin) 서브탭 상단(서브탭 줄 바로 아래)
 *         + 자산 구성 모달(총자산 줄 아래 · 자산 항목 목록 바로 위)
 *  - 2) [포트폴리오 →] 1탭: 자산 구성 모달(자산 비중 / 수익률 분석 카드)을 열고
 *         · 보유가 있는 주식/코인 자산 행을 자동 펼침(보유 내역 표시) → 📊 자산 비중 / 수익률 분석 카드로 부드럽게 스크롤 → 1.8초 플래시
 *       [투자 열기 →] 1탭: 사업/금융 › 주식 탭으로 이동 + 주식시장 섹션 자동 펼침 + 스크롤 + 1.8초 플래시
 *  - 계산(읽기 전용): 주식 평가액 = 수량 × 현재가(외화는 SIM.stockKrw 원화 환산) · 코인 = 수량 × 시세 ·
 *       예적금 = 정기예금(원금+발생이자) + 적금(SIM.finSavingsValue) · 평가손익 = (총 평가액 − 취득원금) ÷ 취득원금
 *       · 예상 월 배당 = SIM.dividendMonthlyEstimate(s).gross(월 환산 세전 평균, 리츠 포함)
 *       · 예상 월 이자 = Σ round(정기예금 원금 × 연금리 ÷ 12) + Σ round(적금 누적 납입액 × 연금리 ÷ 12)
 *  - 성능: 보유 종목 순회 1회 + SIM 읽기 전용 함수 · DOM 주입은 멱등(시그니처 동일 시 변경 0) · setTimeout(0) 디바운스.
 *  - 돈 복사 0 · 세이브 필드 0 · p.cash 변동 0 (읽기 전용 UI). 상태 변경은 UI 표시(모달·탭·펼침·스크롤·플래시)뿐.
 *  - 로드 순서: index.html engine-housing-ux293.js 다음 · app.js 앞(스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b297-1.0.0';
  if (root.RW_INVEST_UX297 && root.RW_INVEST_UX297.v === 297) return;
  var sim = root.RW_SIM || null;
  var DOC = (typeof document !== 'undefined') ? document : null;

  var STRIP_ID = 'invest-ux297-strip';
  var CSS_ID = 'ux297-css';
  var STRIP_ATTR = 'data-ux297-strip';

  /* 스트립을 주입할 사업/금융 서브탭 — 주식 · 🪙 코인 · 🏦 금융(예금·적금) */
  var INVEST_SUBS = ['stock', 'coin', 'fin'];
  /* 유형 배지 — 표시 순서 고정(주식 → 코인 → 예적금 → 리츠) */
  var TYPE_ORDER = ['stock', 'coin', 'deposit', 'reit'];
  var TYPE_LABEL = { stock: '📈 주식', coin: '🪙 코인', deposit: '🏦 예적금', reit: '🏢 리츠' };

  /* 1탭 목적지 */
  var TARGETS = {
    open: { mode: 'open', reason: 'open', tab: 'biz', sub: 'stock', secKey: '주식시장총종목', kw: '주식시장', label: '주식시장' },
    portfolio: { mode: 'portfolio', reason: 'portfolio', modal: 'ledger', cardId: 'portfolio-analytics-card', kw: '자산 비중', label: '포트폴리오' }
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
  function round1(v) {
    var n = safeNum(v);
    return (n < 0 ? -1 : 1) * Math.round(Math.abs(n) * 10) / 10;
  }
  function pctTxt(v) {
    var n = safeNum(v);
    var sign = n > 0 ? '+' : (n < 0 ? '-' : '');
    return sign + Math.abs(round1(n)).toFixed(1) + '%';
  }
  function signedWon(v) {
    var n = Math.round(safeNum(v));
    var sign = n > 0 ? '+' : (n < 0 ? '-' : '');
    return sign + fmtWon(Math.abs(n));
  }

  /* ─────────────────────────── 투자 데이터 읽기(읽기 전용) ─────────────────────────── */
  function coinListOf(s) { return (s && s.x4 && s.x4.stock && s.x4.stock.coins) || []; }
  function finOf(p) { return (p && p.fin && typeof p.fin === 'object') ? p.fin : {}; }
  function isReitStock(st) {
    if (!st) return false;
    try { if (sim && typeof sim.reitSubtypeOfStock === 'function') return !!sim.reitSubtypeOfStock(st); } catch (e) { }
    var sec = String(st.sector || '');
    return sec === '리츠·배당' || sec === '부동산' || !!st.reitType;
  }
  function targetOf(sm) {
    if (!sm) return TARGETS.open;
    return sm.state === 'hold' ? TARGETS.portfolio : TARGETS.open;
  }

  /* 요약 계산 — p.stocks · p.coins · p.fin.deposits/savings 순회 1회 + SIM 읽기 전용 함수 */
  function summarize(s) {
    var out = {
      state: 'empty', holdingsCount: 0,
      stockCount: 0, reitCount: 0, coinCount: 0, depositCount: 0, termCount: 0, savingsCount: 0,
      stockValue: 0, reitValue: 0, coinValue: 0, depositValue: 0,
      stockCost: 0, reitCost: 0, coinCost: 0, depositCost: 0,
      totalValue: 0, totalCost: 0, pnl: 0, pnlPct: 0, hasCost: false,
      divMonthlyGross: 0, divMonthlyNet: 0,
      interestMonthly: 0, monthlyTotal: 0,
      target: null, sig: ''
    };
    if (!s || !s.player) { out.target = TARGETS.open; return out; }
    var p = s.player;
    var i, id, h, st, m, qty, px, value, cost, c;

    /* 1) 주식 — 리츠(리츠·배당/부동산 섹터)는 🏢 리츠로 분류 */
    var stocks = (p.stocks && typeof p.stocks === 'object') ? p.stocks : {};
    var stockIds = Object.keys(stocks);
    for (i = 0; i < stockIds.length; i++) {
      id = stockIds[i];
      h = stocks[id];
      if (!h || !(safeNum(h.qty) > 0)) continue;
      st = null;
      try { st = (sim && typeof sim.stockByIdIn === 'function') ? sim.stockByIdIn(s, id) : null; } catch (eSt) { st = null; }
      m = s.stocks && s.stocks[id];
      if (!st || !m) continue;
      qty = safeNum(h.qty);
      px = safeNum(m.price);
      try { if (sim && typeof sim.stockKrw === 'function') px = safeNum(sim.stockKrw(s, st), px); } catch (ePx) { }
      value = Math.round(qty * px);
      cost = Math.round(safeNum(h.avgKrw) * qty);
      if (isReitStock(st)) {
        out.reitCount++; out.reitValue += value; out.reitCost += cost;
      } else {
        out.stockCount++; out.stockValue += value; out.stockCost += cost;
      }
    }

    /* 2) 코인 */
    var coins = coinListOf(s);
    var coinMap = {};
    for (i = 0; i < coins.length; i++) { c = coins[i]; if (c && c.id != null) coinMap[c.id] = c; }
    var coinHold = (p.coins && typeof p.coins === 'object') ? p.coins : {};
    var coinIds = Object.keys(coinHold);
    for (i = 0; i < coinIds.length; i++) {
      id = coinIds[i];
      h = coinHold[id];
      if (!h || !(safeNum(h.qty) > 0)) continue;
      c = coinMap[id];
      if (!c) continue;
      value = Math.round(safeNum(h.qty) * safeNum(c.price));
      cost = Math.round(Math.max(0, safeNum(h.cost)));
      out.coinCount++; out.coinValue += value; out.coinCost += cost;
    }

    /* 3) 예적금 — 정기예금(F.deposits) + 적금(F.savings) */
    var F = finOf(p);
    var interestMonthly = 0;
    var deposits = Array.isArray(F.deposits) ? F.deposits : [];
    for (i = 0; i < deposits.length; i++) {
      var d = deposits[i];
      if (!d || d.status !== 'active') continue;
      var principal = Math.max(0, Math.round(safeNum(d.principal)));
      var depAccrued = Math.max(0, safeNum(d.accrued));
      out.depositCount++; out.termCount++;
      out.depositValue += principal + Math.round(depAccrued);
      out.depositCost += principal;
      var depRate = safeNum(d.rate);
      if (depRate > 0 && principal > 0) interestMonthly += Math.round(principal * depRate / 100 / 12);
    }
    var savings = Array.isArray(F.savings) ? F.savings : [];
    for (i = 0; i < savings.length; i++) {
      var sv = savings[i];
      if (!sv || sv.status !== 'active') continue;
      var paid = (sv.paidTotal != null) ? Math.max(0, Math.round(safeNum(sv.paidTotal))) : Math.max(0, Math.round(safeNum(sv.paidCount) * safeNum(sv.monthly)));
      var svVal = 0;
      try { if (sim && typeof sim.finSavingsValue === 'function') svVal = Math.max(0, Math.round(safeNum(sim.finSavingsValue(sv)))); } catch (eSv) { svVal = 0; }
      if (!(svVal > 0)) svVal = paid + Math.max(0, Math.round(safeNum(sv.govAdd))) + Math.max(0, Math.round(safeNum(sv.accrued)));
      out.depositCount++; out.savingsCount++;
      out.depositValue += svVal;
      out.depositCost += paid;
      var svRate = safeNum(sv.rate);
      if (svRate > 0 && paid > 0) interestMonthly += Math.round(paid * svRate / 100 / 12);
    }
    out.interestMonthly = interestMonthly;

    /* 4) 예상 월 배당(월 환산 세전 평균) — 주식·리츠 보유 시 SIM.dividendMonthlyEstimate */
    if (out.stockCount + out.reitCount > 0 && sim && typeof sim.dividendMonthlyEstimate === 'function') {
      try {
        var dm = sim.dividendMonthlyEstimate(s) || {};
        out.divMonthlyGross = Math.max(0, Math.round(safeNum(dm.gross)));
        out.divMonthlyNet = Math.max(0, Math.round(safeNum(dm.net)));
      } catch (eDm) { out.divMonthlyGross = 0; out.divMonthlyNet = 0; }
    }

    /* 5) 합계 */
    out.totalValue = out.stockValue + out.reitValue + out.coinValue + out.depositValue;
    out.totalCost = out.stockCost + out.reitCost + out.coinCost + out.depositCost;
    out.pnl = out.totalValue - out.totalCost;
    out.hasCost = out.totalCost > 0;
    out.pnlPct = out.hasCost ? round1(out.pnl / out.totalCost * 100) : 0;
    out.holdingsCount = out.stockCount + out.reitCount + out.coinCount + out.depositCount;
    out.monthlyTotal = out.divMonthlyGross + out.interestMonthly;
    out.state = out.holdingsCount > 0 ? 'hold' : 'empty';
    out.target = targetOf(out);
    out.sig = [out.state, out.stockCount, out.reitCount, out.coinCount, out.depositCount,
      out.totalValue, out.totalCost, out.pnl, out.pnlPct, out.monthlyTotal, out.divMonthlyGross,
      out.interestMonthly, out.target.reason].join('|');
    return out;
  }

  /* ─────────────────────────── HTML 생성 ─────────────────────────── */
  function goBtnHtml(mode, label, aria) {
    return '<button type="button" class="iu297-go" data-ux297-go="1" data-ux297-mode="' + esc(mode) + '" aria-label="' + esc(aria) + '">' + esc(label) + '</button>';
  }
  function stripHtml(sm) {
    if (!sm) return '';
    if (sm.state !== 'hold') {
      return '<div class="invest-ux297-strip is-empty" ' + STRIP_ATTR + '="1" data-ux297-state="empty" data-ux297-sig="' + esc(sm.sig) + '" role="region" aria-label="투자·자산 한눈에">'
        + '<div class="iu297-head">'
        + '<span class="iu297-empty-msg" data-ux297-empty="1">📈 투자 미보유 · 예적금/주식/코인 살펴보기</span>'
        + goBtnHtml('open', '투자 열기 →', '투자 화면으로 이동')
        + '</div>'
        + '</div>';
    }
    var pnlCls = sm.pnl > 0 ? ' is-up' : (sm.pnl < 0 ? ' is-down' : ' is-flat');
    var pctStr = sm.hasCost ? pctTxt(sm.pnlPct) : '—';
    var pnlTxt = signedWon(sm.pnl) + ' (' + pctStr + ')';
    var monthlyTxt = sm.monthlyTotal > 0 ? ('약 ' + fmtWon(sm.monthlyTotal)) : '0원';
    var counts = { stock: sm.stockCount, coin: sm.coinCount, deposit: sm.depositCount, reit: sm.reitCount };
    var values = { stock: sm.stockValue, coin: sm.coinValue, deposit: sm.depositValue, reit: sm.reitValue };
    var badges = '';
    for (var i = 0; i < TYPE_ORDER.length; i++) {
      var t = TYPE_ORDER[i];
      if (!(counts[t] > 0)) continue;
      badges += '<span class="iu297-type" data-ux297-badge="' + t + '" data-ux297-count="' + counts[t] + '" data-ux297-value="' + values[t] + '">' + esc(TYPE_LABEL[t]) + ' <b>' + counts[t] + '</b></span>';
    }
    return '<div class="invest-ux297-strip" ' + STRIP_ATTR + '="1" data-ux297-state="hold" data-ux297-sig="' + esc(sm.sig) + '"'
      + ' data-ux297-count="' + sm.holdingsCount + '" data-ux297-total="' + sm.totalValue + '" data-ux297-cost="' + sm.totalCost + '"'
      + ' data-ux297-pnl="' + sm.pnl + '" data-ux297-pnlpct="' + sm.pnlPct + '" data-ux297-monthly="' + sm.monthlyTotal + '"'
      + ' data-ux297-div="' + sm.divMonthlyGross + '" data-ux297-int="' + sm.interestMonthly + '" data-ux297-monthly-net="' + (sm.divMonthlyNet + sm.interestMonthly) + '"'
      + ' role="region" aria-label="투자·자산 한눈에">'
      + '<div class="iu297-head">'
      + '<span class="iu297-total">총 평가액 <b>' + esc(fmtWon(sm.totalValue)) + '</b></span>'
      + goBtnHtml('portfolio', '포트폴리오 →', '투자 포트폴리오 화면으로 이동')
      + '</div>'
      + '<div class="iu297-chips">'
      + '<span class="iu297-chip iu297-pnl' + pnlCls + '" data-ux297-chip="pnl">평가손익 <b>' + esc(pnlTxt) + '</b></span>'
      + '<span class="iu297-chip iu297-monthly" data-ux297-chip="monthly">예상 월 배당·이자 <b>' + esc(monthlyTxt) + '</b></span>'
      + badges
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
        '.invest-ux297-strip{margin:6px 0 4px;padding:9px 10px;border-radius:14px;background:var(--fill,rgba(255,255,255,.08));border:1px solid rgba(130,168,255,.24);font-size:12px;line-height:1.4;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;word-break:keep-all}' +
        '.iu297-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-width:0}' +
        '.iu297-total{font-weight:800;color:var(--text,#F2F6FB);min-width:0;flex:1 1 150px;overflow-wrap:anywhere;font-size:12.5px}' +
        '.iu297-total b{font-weight:800}' +
        '.iu297-empty-msg{font-weight:800;color:var(--text,#F2F6FB);min-width:0;flex:1 1 170px;overflow-wrap:anywhere;font-size:12.5px}' +
        '.iu297-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;min-width:0}' +
        '.iu297-chip{display:inline-flex;align-items:center;flex-wrap:wrap;gap:2px;max-width:100%;min-width:0;padding:2px 8px;border-radius:99px;font-size:11px;line-height:1.35;box-sizing:border-box;background:rgba(184,200,218,.12);border:1px solid rgba(184,200,218,.28);color:var(--quiet,#B8C8DA);overflow-wrap:anywhere}' +
        '.iu297-chip b{color:var(--text,#F2F6FB);font-weight:800}' +
        '.iu297-chip.iu297-pnl.is-up{background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.42);color:#BBF7D0}' +
        '.iu297-chip.iu297-pnl.is-up b{color:#DCFCE7}' +
        '.iu297-chip.iu297-pnl.is-down{background:rgba(255,176,176,.14);border-color:rgba(255,138,138,.45);color:#FFC0C0}' +
        '.iu297-chip.iu297-pnl.is-down b{color:#FFD5D5}' +
        '.iu297-chip.iu297-monthly{background:rgba(74,222,128,.10);border-color:rgba(74,222,128,.30);color:#A7F3D0}' +
        '.iu297-chip.iu297-monthly b{color:#D1FAE5}' +
        '.iu297-type{display:inline-flex;align-items:center;gap:3px;max-width:100%;padding:2px 8px;border-radius:99px;font-size:10.5px;font-weight:800;line-height:1.3;white-space:nowrap;border:1px solid transparent;box-sizing:border-box}' +
        '.iu297-type b{font-weight:800}' +
        '.iu297-type[data-ux297-badge="stock"]{background:rgba(96,165,250,.18);border-color:rgba(96,165,250,.42);color:#BFDBFE}' +
        '.iu297-type[data-ux297-badge="coin"]{background:rgba(251,191,36,.16);border-color:rgba(251,191,36,.40);color:#FDE68A}' +
        '.iu297-type[data-ux297-badge="deposit"]{background:rgba(125,211,252,.16);border-color:rgba(125,211,252,.40);color:#BAE6FD}' +
        '.iu297-type[data-ux297-badge="reit"]{background:rgba(196,181,253,.16);border-color:rgba(196,181,253,.40);color:#DDD6FE}' +
        '.iu297-go{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;margin-left:auto;min-height:32px;padding:0 10px;border-radius:9px;border:1px solid rgba(130,168,255,.55);background:rgba(130,168,255,.16);color:#DCE7FF;font-size:11px;font-weight:800;line-height:1.2;white-space:nowrap;cursor:pointer;touch-action:manipulation}' +
        '.iu297-go:active{transform:scale(.97)}' +
        '.iu297-flash{animation:iu297flash 1.8s ease-out 1;border-radius:12px}' +
        '@keyframes iu297flash{0%{box-shadow:0 0 0 2px rgba(130,168,255,.85),0 0 0 5px rgba(130,168,255,.25)}100%{box-shadow:0 0 0 2px rgba(130,168,255,0),0 0 0 5px rgba(130,168,255,0)}}';
      DOC.head.appendChild(st);
      return true;
    } catch (e) { return false; }
  }

  /* ─────────────────────────── DOM 주입 ─────────────────────────── */
  function makeStripEl(sm) {
    var wrap = DOC.createElement('div');
    wrap.innerHTML = stripHtml(sm);
    return wrap.firstElementChild;
  }
  function isInvestTab() {
    try {
      var A = root.RW_APP;
      if (!A || !A.UI || A.UI.tab !== 'biz') return false;
      var sub = String((A.UI.sub && A.UI.sub.biz) || '');
      return INVEST_SUBS.indexOf(sub) >= 0;
    } catch (e) { return false; }
  }
  function isLedgerOpen() {
    try {
      var ov = DOC.getElementById('overlay');
      return !!(ov && !ov.classList.contains('hidden') && ov.querySelector('.asset-acc'));
    } catch (e) { return false; }
  }
  function siblingStrips(parent) {
    var out = [];
    if (!parent) return out;
    var kids = parent.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] && kids[i].getAttribute && kids[i].getAttribute(STRIP_ATTR) === '1') out.push(kids[i]);
    }
    return out;
  }
  /* anchor 부모 안에서 anchor 바로 앞/뒤에 스트립 1개만 유지(멱등) */
  function placeStrip(anchor, before, sm) {
    if (!anchor || !anchor.parentNode) return false;
    var scope = anchor.parentNode;
    var changed = false;
    var existing = siblingStrips(scope);
    var wantPrev = before ? anchor.previousElementSibling : null;
    var wantNext = before ? null : anchor.nextElementSibling;
    var keep = null;
    if (wantPrev && wantPrev.getAttribute && wantPrev.getAttribute(STRIP_ATTR) === '1') keep = wantPrev;
    else if (wantNext && wantNext.getAttribute && wantNext.getAttribute(STRIP_ATTR) === '1') keep = wantNext;
    if (!keep && existing.length) keep = existing[0];
    for (var i = 0; i < existing.length; i++) {
      if (existing[i] !== keep) { try { scope.removeChild(existing[i]); changed = true; } catch (e0) { } }
    }
    if (keep) {
      var okPos = before ? (keep.nextElementSibling === anchor) : (keep.previousElementSibling === anchor);
      if (!okPos) { try { scope.insertBefore(keep, before ? anchor : anchor.nextSibling); changed = true; } catch (e1) { } }
      if (keep.getAttribute('data-ux297-sig') !== sm.sig) {
        var el2 = makeStripEl(sm);
        if (el2) {
          try { scope.replaceChild(el2, keep); changed = true; } catch (e2) {
            try { scope.removeChild(keep); scope.insertBefore(el2, before ? anchor : anchor.nextSibling); changed = true; } catch (e3) { }
          }
        }
      }
      return changed;
    }
    var el = makeStripEl(sm);
    if (el) { try { scope.insertBefore(el, before ? anchor : anchor.nextSibling); changed = true; } catch (e4) { } }
    return changed;
  }
  /* 투자 서브탭(주식·코인·금융) 상단 — 서브탭 줄(.biz-sub-row) 바로 아래 */
  function ensureInvestStrip(sm) {
    if (!DOC || !isInvestTab()) return false;
    var scr = DOC.getElementById('screen');
    if (!scr) return false;
    var anchor = null, fallback = null, kids = scr.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (!k || !k.classList) continue;
      if (!anchor && k.classList.contains('biz-sub-row')) anchor = k;
      if (!fallback && k.classList.contains('biz-groups')) fallback = k;
    }
    if (anchor && anchor.parentNode === scr) return placeStrip(anchor, false, sm);
    if (fallback && fallback.parentNode === scr) return placeStrip(fallback, false, sm);
    if (scr.firstElementChild) return placeStrip(scr.firstElementChild, true, sm);
    return false;
  }
  /* 자산 구성(가계부 모달) — 자산 항목 목록(.asset-acc) 바로 위의 스트립 블록.
     B293 부동산 스트립은 .asset-acc 바로 앞에 자신을 고정하므로, 그 스트립이 있으면 그 앞에 붙어
     두 모듈이 서로 위치를 옮기는 핑퐁(관찰자 무한 재적용)을 피한다. 순서: [투자 스트립] [부동산 스트립] .asset-acc */
  function ensureLedgerStrip(sm) {
    if (!DOC) return false;
    var ov = DOC.getElementById('overlay');
    if (!ov || ov.classList.contains('hidden')) return false;
    var acc = ov.querySelector('.asset-acc');
    if (!acc) return false;
    var anchor = acc;
    var prev = acc.previousElementSibling;
    if (prev && prev.getAttribute && prev.getAttribute('data-ux293-strip') === '1') anchor = prev;
    return placeStrip(anchor, true, sm);
  }
  function syncStripIds() {
    if (!DOC) return;
    var strips = DOC.querySelectorAll('[' + STRIP_ATTR + '="1"]');
    if (!strips.length) return;
    var primary = null;
    var ov = DOC.getElementById('overlay');
    if (ov && !ov.classList.contains('hidden')) primary = ov.querySelector('[' + STRIP_ATTR + '="1"]');
    if (!primary) {
      var scr = DOC.getElementById('screen');
      primary = scr ? scr.querySelector('[' + STRIP_ATTR + '="1"]') : null;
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
      var wantInvest = isInvestTab();
      var wantLedger = isLedgerOpen();
      if (!wantInvest && !wantLedger) { syncStripIds(); return 0; }
      var A = root.RW_APP;
      var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
      if (!s || !s.player) return 0;
      var sm = summarize(s);
      if (wantInvest && ensureInvestStrip(sm)) changed++;
      if (wantLedger && ensureLedgerStrip(sm)) changed++;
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
  function findInvestSection(tg) {
    if (!DOC || !tg) return null;
    var scr = DOC.getElementById('screen');
    if (!scr) return null;
    var secs = scr.querySelectorAll('section.sec');
    var want = 'biz:' + tg.sub + '|' + tg.secKey;
    var i, ds, t, tx;
    for (i = 0; i < secs.length; i++) {
      ds = secs[i].getAttribute('data-sec') || '';
      if (ds === want || ds.indexOf(want) === 0) return secs[i];
    }
    for (i = 0; i < secs.length; i++) {
      t = secs[i].querySelector('.sec-t');
      tx = t ? (t.textContent || '') : '';
      if (tg.kw && tx.indexOf(tg.kw) >= 0) return secs[i];
    }
    for (i = 0; i < secs.length; i++) {
      ds = secs[i].getAttribute('data-sec') || '';
      if (ds.indexOf('biz:' + tg.sub + '|') === 0) return secs[i];
    }
    return null;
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
    var opened = 0, guard = 0;
    while (el && el !== DOC.body && guard++ < 40) {
      if (el.tagName === 'DETAILS' && !el.open) { try { el.open = true; opened++; } catch (e0) { } }
      el = el.parentElement;
    }
    return opened;
  }
  function pasteFlash(el, ms) {
    if (!el || !el.classList) return false;
    try {
      el.classList.add('iu297-flash');
      setTimeout(function () { try { el.classList.remove('iu297-flash'); } catch (e) { } }, ms || 1900);
      return true;
    } catch (e2) { return false; }
  }

  /* [투자 열기 →] — 사업/금융 › 주식 탭 + 주식시장 섹션 자동 펼침 + 스크롤 + 플래시 */
  function followOpen(tg) {
    if (!DOC) return null;
    tg = tg || TARGETS.open;
    var scr = DOC.getElementById('screen');
    if (!scr) { API._lastFollow = { mode: 'open', reason: tg.reason, scrolled: false }; return API._lastFollow; }
    try { apply(); } catch (eA) { }
    var sec = findInvestSection(tg);
    var opened = openSection(sec);
    sec = findInvestSection(tg) || sec;
    var detailsOpened = 0;
    try { detailsOpened = openAncestorDetails(sec); } catch (eD) { }
    var res = { mode: 'open', reason: tg.reason, sub: tg.sub, matchedSec: sec ? sec.getAttribute('data-sec') : null, opened: !!opened, detailsOpened: detailsOpened, scrolled: false, top: null, flashed: false };
    if (!sec) { API._lastFollow = res; return res; }
    try {
      var r = sec.getBoundingClientRect(), sr = scr.getBoundingClientRect();
      var top = Math.max(0, Math.round(scr.scrollTop + (r.top - sr.top) - 10));
      res.top = top;
      if (typeof scr.scrollTo === 'function') scr.scrollTo({ top: top, behavior: 'smooth' }); else scr.scrollTop = top;
      res.scrolled = true;
    } catch (e0) {
      try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); res.scrolled = true; } catch (e1) { }
    }
    try {
      var head = sec.querySelector('.sec-h') || sec;
      res.flashed = pasteFlash(head, 1900);
    } catch (e3) { }
    res.scrollHeight = scr.scrollHeight; res.clientHeight = scr.clientHeight;
    API._lastFollow = res;
    return res;
  }
  /* [포트폴리오 →] 1단계 — 자산 구성 모달 확인 + 보유 자산 행(주식/코인) 자동 펼침 */
  function primaryAssetKey(sm) {
    if (!sm) return null;
    if (sm.stockCount + sm.reitCount > 0) return 'stock';
    if (sm.coinCount > 0) return 'coin';
    return null; /* 예적금만 있으면 펼칠 상세 행이 없음(금융상품·예금 상세 미구현) → 펼침 생략 */
  }
  function followPortfolioPhase1(token, tg) {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    var ov = DOC.getElementById('overlay');
    if (!ov || ov.classList.contains('hidden') || !ov.querySelector('.asset-acc')) {
      API._lastFollow = { mode: 'portfolio', reason: tg.reason, overlayOpen: false, scrolled: false };
      return null;
    }
    var sm = summarize(s);
    var assetKey = primaryAssetKey(sm);
    var clicked = false, expanded = false;
    if (assetKey) {
      var row = ov.querySelector('.asset-row[data-k="' + assetKey + '"]');
      if (row) {
        if (!(A && A.UI && A.UI.assetOpen === assetKey)) {
          try { row.click(); clicked = true; expanded = true; } catch (e0) { }
        } else expanded = true;
      }
    }
    setTimeout(function () { if (token === _followToken) { try { followPortfolioPhase2(token, tg, assetKey, clicked, expanded); } catch (e2) { } } }, 90);
    return null;
  }
  /* [포트폴리오 →] 2단계 — 재렌더된 모달에서 📊 자산 비중 / 수익률 분석 카드로 스크롤 + 플래시 */
  function followPortfolioPhase2(token, tg, assetKey, clicked, expanded) {
    tg = tg || TARGETS.portfolio;
    var A = root.RW_APP;
    var ov = DOC.getElementById('overlay');
    if (!ov || ov.classList.contains('hidden')) return null;
    try { apply(); } catch (eA) { }
    var sheet = ov.querySelector('.sheet');
    var card = ov.querySelector('#' + tg.cardId) || ov.querySelector('.pf-card');
    var res = {
      mode: 'portfolio', reason: tg.reason, overlayOpen: true, modal: (A && A.UI && A.UI.modal) ? A.UI.modal.type : null,
      assetKey: assetKey || null, assetClicked: !!clicked, assetOpen: (A && A.UI) ? (A.UI.assetOpen || null) : null,
      assetExpanded: !!expanded, targetId: card ? card.id : null,
      scrolled: false, top: null, flashed: false
    };
    if (sheet && card) {
      try {
        var r = card.getBoundingClientRect(), sr = sheet.getBoundingClientRect();
        /* 시트 상단 고정 헤더(.sheet-head, sticky)에 카드 제목이 가리지 않도록 헤더 높이만큼 내려서 맞춘다 */
        var stickyH = 0;
        try {
          var headEl = ov.querySelector('.sheet-head');
          var win = DOC.defaultView || root;
          if (headEl && win && win.getComputedStyle) {
            var hcs = win.getComputedStyle(headEl);
            if (hcs && (hcs.position === 'sticky' || hcs.position === 'fixed')) stickyH = headEl.getBoundingClientRect().height || 0;
          }
        } catch (eStk) { stickyH = 0; }
        var off = Math.round(stickyH) + 8;
        var top = Math.max(0, Math.round(sheet.scrollTop + (r.top - sr.top) - off));
        res.top = top;
        if (typeof sheet.scrollTo === 'function') sheet.scrollTo({ top: top, behavior: 'smooth' }); else sheet.scrollTop = top;
        res.scrolled = true;
      } catch (e0) {
        try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); res.scrolled = true; } catch (e1) { }
      }
      res.flashed = pasteFlash(card, 1900);
    }
    res.assetOpen = (A && A.UI) ? (A.UI.assetOpen || null) : res.assetOpen;
    res.scrollHeight = sheet ? sheet.scrollHeight : 0; res.clientHeight = sheet ? sheet.clientHeight : 0;
    API._lastFollow = res;
    return res;
  }
  function scheduleFollow(tg) {
    var token = ++_followToken;
    var run = function () {
      if (token !== _followToken) return;
      try {
        if (tg && tg.mode === 'open') followOpen(tg);
        else followPortfolioPhase1(token, tg || TARGETS.portfolio);
      } catch (e) { }
    };
    if (typeof root.requestAnimationFrame === 'function') {
      root.requestAnimationFrame(function () { setTimeout(run, 70); });
    } else {
      setTimeout(run, 70);
    }
  }
  function closeModalIfAny() {
    var A = root.RW_APP, UI = A && A.UI;
    if (!UI) return;
    if (UI.modal) {
      try { if (typeof A.closeModal === 'function') A.closeModal(); } catch (e0) { }
      if (UI.modal) {
        UI.modal = null; UI._modalScroll = 0;
        try { if (typeof A.renderOverlay === 'function') A.renderOverlay(); } catch (e1) { }
      }
    }
  }
  function manualNavigate(tg) {
    var A = root.RW_APP;
    if (!A || !A.UI) return false;
    var UI = A.UI;
    UI.tab = tg.tab || 'biz'; UI.sub = UI.sub || {}; UI.sub.biz = tg.sub || 'stock';
    UI.modal = null; UI._modalScroll = 0;
    try { if (typeof A.renderOverlay === 'function') A.renderOverlay(); } catch (e0) { }
    try {
      UI.dirty = true;
      if (typeof A.renderScreen === 'function') A.renderScreen();
      if (typeof A.updateHUD === 'function') A.updateHUD();
    } catch (e1) { return false; }
    return true;
  }
  /* [투자 열기 →] 1탭: 모달 닫기 → 사업/금융 › 주식 탭 이동 → 주식시장 섹션 펼침+스크롤+플래시 */
  function goOpen() {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    if (!A || !s || !A.UI) return false;
    var tg = TARGETS.open;
    closeModalIfAny();
    var nav = false;
    try {
      if (typeof A.handleAction === 'function') {
        A.handleAction('tab', { dataset: { tab: tg.tab } });
        A.handleAction('subtab', { dataset: { kind: 'biz', val: tg.sub } });
        nav = !!(A.UI && A.UI.tab === tg.tab && A.UI.sub && A.UI.sub.biz === tg.sub);
      }
    } catch (e) { nav = false; }
    if (!nav) nav = manualNavigate(tg);
    if (!nav) return false;
    scheduleFollow(tg);
    return true;
  }
  /* [포트폴리오 →] 1탭: 자산 구성 모달 열기(이미 열려 있으면 유지) → 보유 행 펼침+분석 카드 스크롤+플래시 */
  function goPortfolio() {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    if (!A || !s || !A.UI) return false;
    var tg = TARGETS.portfolio;
    if (!isLedgerOpen()) {
      closeModalIfAny();
      var opened = false;
      try {
        if (typeof A.handleAction === 'function') { A.handleAction('openLedger', { dataset: {} }); opened = isLedgerOpen(); }
      } catch (e) { opened = false; }
      if (!opened) {
        try {
          A.UI.modal = { type: 'ledger' };
          if (typeof A.renderOverlay === 'function') A.renderOverlay();
          opened = isLedgerOpen();
        } catch (e2) { opened = false; }
      }
      if (!opened) return false;
    }
    scheduleFollow(tg);
    return true;
  }
  function go() {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    if (!s || !s.player) return false;
    var sm = summarize(s);
    return sm.state === 'hold' ? goPortfolio() : goOpen();
  }
  function onClick(ev) {
    try {
      var t = ev && ev.target;
      if (!t || !t.closest) return;
      var btn = t.closest('[data-ux297-go]');
      if (!btn) return;
      if (ev.preventDefault) ev.preventDefault();
      if (ev.stopPropagation) ev.stopPropagation();
      go();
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
    v: 297, VERSION: VERSION, STRIP_ID: STRIP_ID, CSS_ID: CSS_ID, STRIP_ATTR: STRIP_ATTR,
    INVEST_SUBS: INVEST_SUBS, TYPE_ORDER: TYPE_ORDER, TYPE_LABEL: TYPE_LABEL, TARGETS: TARGETS,
    esc: esc, fmtWon: fmtWon, curScale: curScale, safeNum: safeNum, round1: round1, pctTxt: pctTxt, signedWon: signedWon,
    coinListOf: coinListOf, finOf: finOf, isReitStock: isReitStock, targetOf: targetOf, primaryAssetKey: primaryAssetKey,
    summarize: summarize, stripHtml: stripHtml, goBtnHtml: goBtnHtml,
    injectCss: injectCss, apply: apply, scheduleApply: scheduleApply, bind: bind,
    isInvestTab: isInvestTab, isLedgerOpen: isLedgerOpen, siblingStrips: siblingStrips, placeStrip: placeStrip,
    ensureInvestStrip: ensureInvestStrip, ensureLedgerStrip: ensureLedgerStrip, syncStripIds: syncStripIds,
    findInvestSection: findInvestSection, openSection: openSection, openAncestorDetails: openAncestorDetails,
    followOpen: followOpen, followPortfolioPhase1: followPortfolioPhase1, followPortfolioPhase2: followPortfolioPhase2,
    scheduleFollow: scheduleFollow, closeModalIfAny: closeModalIfAny, manualNavigate: manualNavigate,
    goOpen: goOpen, goPortfolio: goPortfolio, go: go, onClick: onClick
  };
  API._lastFollow = null;
  root.RW_INVEST_UX297 = API;
  if (sim) { try { sim.investUx297 = API; } catch (eS) { } }
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
