/* [B293→B298] 🏠 부동산·전월세·보유세 한눈에 미니 스트립 + 1탭 계약·관리 바로가기 UX — RW_HOUSING_UX293 b293-1.0.0
 *  [B298] 터치 타깃 통일: [계약·관리 →] .hu293-go min-height 30→32px · padding 0 10px (B295 디렉터리 32px 기준). VERSION 문자열은 유지.
 *  - B291 대출 요약 스트립과 통일된 디자인의 독립 경량 모듈.
 *  - 기존 app.js · engine-sim.js · engine-loan-ux291.js 를 **한 줄도 고치지 않고**
 *    런타임 DOM 관찰(MutationObserver) + DOM 주입 + RW_APP.handleAction('estateTab') 호출만으로 붙는다.
 *  - 1) 부동산 탭 최상단(서브탭 바로 아래)과 자산 요약(자산 구성·가계부 모달, #overlay .asset-acc 앞)에
 *       미니 스트립(#housing-ux293-strip)을 주입한다:
 *         거주 형태 배지(🏠 자가 / 🔑 전세 / 📄 월세 / 📄 반전세 / 🏡 본가) · 거주지 이름
 *         · 월세·관리비 합계(월세 + 수선·유지비, 읽기 전용) · 계약 만기 D-day(30일 이내 주황 강조 · 임박)
 *         · 보유 주택 수(무주택 / 1주택 / 다주택 N채) · 보유세 월환산(보유 주택이 있을 때)
 *         · [계약·관리 →] 1탭 버튼
 *  - 2) [계약·관리 →] 탭: 상태에 따라 가장 필요한 부동산 섹션으로 1탭 이동 + 접힌 섹션 자동 펼침 + 부드러운 스크롤 + 1.8초 플래시
 *         · 만기 30일 이내(세입자) → 부동산 › 내 집 › 🏠 지금 사는 집 (갱신 5% 상한 · 계약 해지)
 *         · 만기 30일 이내(임대인) → 부동산 › 내 부동산 › 📈 내 부동산 포트폴리오 (임대 종료 · 임대 관리)
 *         · 월세·반전세 세입자     → 부동산 › 내 집 › 이번 달 주거 현금흐름 (월세·이자·유지비·보유세)
 *         · 보유 주택(보유세>0)    → 부동산 › 세금 › 🧾 보유세 요약
 *         · 보유 주택(보유세 0)    → 부동산 › 내 부동산 › 📈 내 부동산 포트폴리오
 *         · 그 외(전세·본가)       → 부동산 › 내 집 › 🏠 지금 사는 집
 *  - 성능: 주거 요약은 p.homes 순회 1회 + SIM 읽기 전용 계산(보유세는 보유 주택이 있을 때만) · DOM 주입은 멱등(시그니처 동일 시 변경 0) · setTimeout(0) 디바운스.
 *  - 돈 복사 0 · 세이브 필드 0 · p.cash 변동 0 (읽기 전용 UI). 상태 변경은 UI 표시(탭·펼침·스크롤·플래시)뿐.
 *  - 로드 순서: index.html engine-loan-ux291.js 다음 · app.js 앞(스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b293-1.0.0';
  if (root.RW_HOUSING_UX293 && root.RW_HOUSING_UX293.v === 293) return;
  var sim = root.RW_SIM || null;
  var life = root.RW_LIFE || null;
  var DOC = (typeof document !== 'undefined') ? document : null;

  var STRIP_ID = 'housing-ux293-strip';
  var CSS_ID = 'ux293-css';
  var SOON_DAYS = 30;

  /* 거주 형태 — 표시 순서 고정(자가 → 전세 → 월세 → 반전세 → 본가) */
  var TYPE_ORDER = ['own', 'jeonse', 'monthly', 'semi', 'parents', 'orphanage', 'other'];
  var TYPE_LABEL = {
    own: '🏠 자가',
    jeonse: '🔑 전세',
    monthly: '📄 월세',
    semi: '📄 반전세',
    parents: '🏡 본가',
    orphanage: '🏡 보육원',
    other: '🏠 거주'
  };

  /* 1탭 목적지 — 부동산 서브탭 + 섹션 키(estate:<subtab>|<secKey>) + 제목 키워드 */
  var TARGETS = {
    'due': { subtab: 'home', secKey: 'estatehomenow', kw: '지금 사는 집', reason: 'due', label: '지금 사는 집' },
    'due-landlord': { subtab: 'invest', secKey: 'estateinvestpf', kw: '내 부동산 포트폴리오', reason: 'due-landlord', label: '내 부동산' },
    'rent': { subtab: 'home', secKey: 'estatehomecash', kw: '주거 현금흐름', reason: 'rent', label: '주거 현금흐름' },
    'tax': { subtab: 'tax', secKey: 'estatetaxhold', kw: '보유세 요약', reason: 'tax', label: '보유세 요약' },
    'manage': { subtab: 'invest', secKey: 'estateinvestpf', kw: '내 부동산 포트폴리오', reason: 'manage', label: '내 부동산' },
    'home': { subtab: 'home', secKey: 'estatehomenow', kw: '지금 사는 집', reason: 'home', label: '지금 사는 집' }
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

  /* ─────────────────────────── 주거 데이터 읽기(읽기 전용) ─────────────────────────── */
  function homesOf(p) { return (p && Array.isArray(p.homes)) ? p.homes : []; }
  function primaryOf(p) {
    var homes = homesOf(p);
    var pid = (p && p.housing) ? p.housing.primaryHomeId : null;
    if (!pid) return null;
    for (var i = 0; i < homes.length; i++) {
      if (homes[i] && homes[i].uid === pid) return homes[i];
    }
    return null;
  }
  function typeOfMode(mode) {
    if (mode === 'owned' || mode === 'presale' || mode === 'redev_ticket') return 'own';
    if (mode === 'jeonse') return 'jeonse';
    if (mode === 'monthly') return 'monthly';
    if (mode === 'semi') return 'semi';
    return 'other';
  }
  /* ensureHousing 이 이미 돌았는지 확인 — 아니면 주거 비용을 직접 계산하는 폴백으로 읽기 전용 유지 */
  function housingReady(s) {
    var p = s && s.player;
    if (!p || !p.housing) return false;
    if (!Array.isArray(p.homes) || !Array.isArray(p.housing.furniture)) return false;
    if (!Array.isArray(p.presales) || !Array.isArray(p.redevs) || !Array.isArray(p.premises)) return false;
    if (!Array.isArray(s.housingLog) || !s.housingMarket) return false;
    if (!p.cheong || typeof p.cheong !== 'object') return false;
    return true;
  }
  function fallbackOutflow(s, primary, housing, type) {
    var rent = 0, upkeep = 0, interest = 0;
    var mul = 1;
    try { if (sim && typeof sim.priceIndexOf === 'function') mul = sim.priceIndexOf(s) || 1; } catch (e0) { mul = 1; }
    if (primary && primary.lease && primary.lease.role === 'tenant' && primary.lease.kind !== 'jeonse') {
      rent = Math.round(safeNum(primary.legacy ? (primary.legacyMonthly || 0) : (primary.lease.monthly || 0), 0) * mul);
    } else if (!primary && type === 'monthly' && life && life.HOUSING_MAP) {
      var hs = life.HOUSING_MAP[(housing && housing.id) || ''];
      if (hs) rent = Math.round(safeNum(hs.monthly, 0) * mul);
    }
    return { rent: Math.max(0, rent), upkeep: Math.max(0, upkeep), interest: Math.max(0, interest) };
  }

  /* [B307] 만기 D-day 단일 헬퍼 — SIM.estateDdayInfo 사용(미로드 시 동일 규칙 폴백). 과거를 0으로 클램프하지 않는다.
     미래 diff>0 → D-N (1~30일만 soon=만기 임박) · 당일 diff===0 → D-DAY · 과거 diff<0 → D+N (만기 경과) */
  function ddayInfoOf(clock, endAt) {
    if (sim && typeof sim.estateDdayInfo === 'function') return sim.estateDdayInfo(clock, endAt);
    var c = +clock || 0, e = +endAt || 0;
    if (!(e > 0)) return { has: false, diff: null, days: 0, state: 'none', future: false, today: false, past: false, overdue: false, soon: false, short: '—', txt: '—', badge: '' };
    var diff = Math.floor(e / 1440) - Math.floor(c / 1440);
    var days = Math.abs(diff), future = diff > 0, today = diff === 0, past = diff < 0;
    var soon = (future && days <= SOON_DAYS) || today;
    var short = today ? 'D-DAY' : (future ? ('D-' + days) : ('D+' + days));
    return { has: true, diff: diff, days: days, state: today ? 'today' : (future ? 'future' : 'past'), future: future, today: today, past: past, overdue: past, soon: soon, short: short, txt: past ? (short + ' (만기 경과)') : short, badge: past ? '만기 경과' : (soon ? '만기 임박' : '') };
  }

  function targetOf(sm) {
    if (!sm) return TARGETS.home;
    if (sm.dday !== null && (sm.ddaySoon || sm.ddayOverdue || sm.dday < 0)) return (sm.ddayRole === 'landlord') ? TARGETS['due-landlord'] : TARGETS.due;
    if (sm.rent > 0) return TARGETS.rent;
    if (sm.ownedCount > 0 && sm.taxYear > 0) return TARGETS.tax;
    if (sm.ownedCount > 0) return TARGETS.manage;
    return TARGETS.home;
  }

  /* 요약 계산 — p.homes 순회 1회 + SIM 읽기 전용 함수(주거 현금흐름·보유세) */
  function summarize(s) {
    var out = {
      type: 'other', typeLabel: TYPE_LABEL.other, mode: '', name: '', hasPrimary: false, isLegacy: false,
      rent: 0, upkeep: 0, interest: 0, monthlyTotal: 0, deposit: 0, leaseMonthly: 0,
      ownedCount: 0, ownLabel: '무주택', multi: false,
      taxYear: 0, taxMonthly: 0,
      dday: null, ddayEndAt: 0, ddayDays: 0, ddayState: 'none', ddayOverdue: false, ddayShort: '', ddayTxt: '', ddayName: '', ddayRole: '', ddayKind: '', ddaySoon: false, contractCount: 0,
      target: null, sig: ''
    };
    if (!s || !s.player) { out.target = TARGETS.home; return out; }
    var p = s.player;
    var homes = homesOf(p);
    var housing = p.housing || {};
    var primary = primaryOf(p);
    var i, h, ls;

    /* 1) 현재 거주 형태 */
    if (primary) {
      out.hasPrimary = true;
      out.mode = String(primary.mode || '');
      out.type = typeOfMode(primary.mode);
      out.name = String(primary.name || '');
      out.typeLabel = TYPE_LABEL[out.type] || TYPE_LABEL.other;
      if (primary.lease && primary.lease.role === 'tenant') {
        out.deposit = Math.max(0, Math.round(safeNum(primary.lease.deposit, 0)));
        out.leaseMonthly = Math.max(0, Math.round(safeNum(primary.lease.monthly, 0)));
      }
    } else {
      var hid = String(housing.id || 'parents');
      var hs = (life && life.HOUSING_MAP) ? life.HOUSING_MAP[hid] : null;
      out.name = String((hs && hs.name) || (hid === 'parents' ? '부모님 집' : ''));
      if (hid === 'parents') { out.type = 'parents'; out.typeLabel = TYPE_LABEL.parents; }
      else if (hid === 'orphanage') { out.type = 'orphanage'; out.typeLabel = TYPE_LABEL.orphanage; }
      else if (hs) { out.type = 'monthly'; out.typeLabel = TYPE_LABEL.monthly; out.isLegacy = true; out.mode = 'legacy'; }
      else { out.type = 'parents'; out.typeLabel = TYPE_LABEL.parents; }
    }

    /* 2) 월세·관리비 합계(월세 + 수선·유지비) — SIM.housingMonthlyOutflow 읽기 전용 */
    var of = null;
    try {
      if (sim && typeof sim.housingMonthlyOutflow === 'function' && housingReady(s)) of = sim.housingMonthlyOutflow(s);
    } catch (eOf) { of = null; }
    if (!of) of = fallbackOutflow(s, primary, housing, out.type);
    out.rent = Math.max(0, Math.round(safeNum(of.rent, 0)));
    out.upkeep = Math.max(0, Math.round(safeNum(of.upkeep, 0)));
    out.interest = Math.max(0, Math.round(safeNum(of.interest, 0)));
    out.monthlyTotal = out.rent + out.upkeep;

    /* 3) 보유 주택 수 · 보유세 */
    var owned = 0;
    for (i = 0; i < homes.length; i++) {
      h = homes[i];
      if (!h) continue;
      if ((h.mode === 'owned' || h.mode === 'presale' || h.mode === 'redev_ticket') && (h.owner === 'me' || !h.owner)) owned++;
    }
    out.ownedCount = owned;
    out.multi = owned >= 2;
    out.ownLabel = owned <= 0 ? '무주택' : (owned === 1 ? '1주택' : ('다주택 (' + owned + '채)'));
    if (owned > 0) {
      try {
        if (sim && typeof sim.housingHoldingTax === 'function' && housingReady(s)) {
          var ht = sim.housingHoldingTax(s);
          out.taxYear = Math.max(0, Math.round(safeNum(ht && ht.total, 0)));
          out.taxMonthly = Math.max(0, Math.round(safeNum(ht && ht.perMonth, 0)));
        }
      } catch (eHt) { out.taxYear = 0; out.taxMonthly = 0; }
    }

    /* 4) 계약 만기 D-day — 실거주 임차 계약 + 임대인 임대 계약 중 가장 임박한 것 */
    var best = null;
    for (i = 0; i < homes.length; i++) {
      h = homes[i];
      if (!h) continue;
      ls = h.lease;
      if (!ls || ls.vacatedAt) continue;
      var endAt = +ls.endAt || 0;
      if (!(endAt > 0)) continue;
      var isPrimary = (h === primary);
      var isLandlord = (ls.role === 'landlord');
      if (!isPrimary && !isLandlord) continue;
      out.contractCount++;
      var di = ddayInfoOf(s.clock, endAt);
      var cand = { dday: di.diff, days: di.days, state: di.state, overdue: !!di.overdue, short: di.short, txt: di.txt, soon: !!di.soon, endAt: endAt, name: String(h.name || ''), role: isLandlord ? 'landlord' : 'tenant', kind: String(ls.kind || h.mode || ''), primary: isPrimary };
      if (!best || cand.dday < best.dday || (cand.dday === best.dday && cand.primary && !best.primary)) best = cand;
    }
    if (best) {
      out.dday = best.dday;
      out.ddayEndAt = best.endAt;
      out.ddayDays = best.days;
      out.ddayState = best.state;
      out.ddayOverdue = best.overdue;
      out.ddayShort = best.short;
      out.ddayTxt = best.txt;
      out.ddayName = best.name;
      out.ddayRole = best.role;
      out.ddayKind = best.kind;
      out.ddaySoon = best.soon;
    }

    out.target = targetOf(out);
    out.sig = [out.type, out.name, out.rent, out.upkeep, out.ownedCount, out.taxMonthly,
      out.dday === null ? '' : out.dday, out.ddayEndAt, out.ddayRole, out.target.reason].join('|');
    return out;
  }

  /* ─────────────────────────── HTML 생성 ─────────────────────────── */
  function goBtnHtml(extraClass) {
    return '<button type="button" class="hu293-go' + (extraClass ? ' ' + extraClass : '') + '" data-ux293-go="1" aria-label="부동산 계약·관리 화면으로 이동">계약·관리 →</button>';
  }
  function ddayTxt(dday) {
    var d = +dday || 0;
    if (d === 0) return 'D-DAY';
    if (d < 0) return 'D+' + (-d) + ' (만기 경과)';
    return 'D-' + d;
  }
  function stripHtml(sm) {
    if (!sm) return '';
    var t = sm.type || 'other';
    var typeLabel = sm.typeLabel || TYPE_LABEL[t] || TYPE_LABEL.other;
    var moneyTxt = sm.monthlyTotal > 0 ? ('월 ' + fmtWon(sm.monthlyTotal)) : '0원';
    var moneyChip = '<span class="hu293-chip hu293-money" data-ux293-monthly="' + sm.monthlyTotal + '" data-ux293-rent="' + sm.rent + '" data-ux293-upkeep="' + sm.upkeep + '">월세·관리비 합계 <b>' + esc(moneyTxt) + '</b></span>';
    var ddayChip;
    if (sm.dday !== null && sm.dday !== undefined) {
      var soon = !!sm.ddaySoon;
      var overdue = !!sm.ddayOverdue || sm.dday < 0;
      var state = overdue ? 'past' : (sm.dday === 0 ? 'today' : 'future');
      ddayChip = '<span class="hu293-chip hu293-dday' + (soon ? ' is-soon' : '') + (overdue ? ' is-overdue' : '') + '" data-ux293-dday="' + sm.dday + '" data-ux293-soon="' + (soon ? '1' : '0') + '" data-ux293-overdue="' + (overdue ? '1' : '0') + '" data-ux293-state="' + state + '" data-ux293-role="' + esc(sm.ddayRole) + '">'
        + (sm.ddayRole === 'landlord' ? '임대 만기 ' : '계약 만기 ')
        + (overdue ? ('<b>D+' + (-sm.dday) + '</b> <span class="hu293-soontag hu293-overdue-tag">만기 경과</span>') : ('<b>' + esc(ddayTxt(sm.dday)) + '</b>' + (soon ? ' <span class="hu293-soontag">만기 임박</span>' : '')))
        + '</span>';
    } else {
      ddayChip = '<span class="hu293-chip hu293-dday" data-ux293-dday="" data-ux293-soon="0" data-ux293-overdue="0" data-ux293-state="none">계약 만기 <b>없음</b></span>';
    }
    var ownChip = '<span class="hu293-chip hu293-own' + (sm.multi ? ' is-multi' : '') + '" data-ux293-owned="' + sm.ownedCount + '" data-ux293-ownlabel="' + esc(sm.ownLabel) + '">보유 주택 <b>' + esc(sm.ownLabel) + '</b></span>';
    var taxChip = (sm.ownedCount > 0 && sm.taxMonthly > 0)
      ? '<span class="hu293-chip hu293-tax" data-ux293-tax="' + sm.taxYear + '" data-ux293-taxm="' + sm.taxMonthly + '">보유세 월환산 <b>월 ' + esc(fmtWon(sm.taxMonthly)) + '</b></span>'
      : '';
    var nameHtml = sm.name ? '<span class="hu293-name">' + esc(sm.name) + '</span>' : '';
    return '<div class="housing-ux293-strip" data-ux293-strip="1" data-ux293-type="' + esc(t) + '" data-ux293-reason="' + esc(sm.target && sm.target.reason || '') + '" data-ux293-sig="' + esc(sm.sig) + '" role="region" aria-label="부동산·거주 한눈에">'
      + '<div class="hu293-head">'
      + '<span class="hu293-type" data-ux293-badge="' + esc(t) + '">' + esc(typeLabel) + '</span>'
      + nameHtml
      + goBtnHtml()
      + '</div>'
      + '<div class="hu293-chips">' + moneyChip + ddayChip + ownChip + taxChip + '</div>'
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
        '.housing-ux293-strip{margin:6px 0 4px;padding:9px 10px;border-radius:14px;background:var(--fill,rgba(255,255,255,.08));border:1px solid rgba(130,168,255,.24);font-size:12px;line-height:1.4;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;word-break:keep-all}' +
        '.hu293-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-width:0}' +
        '.hu293-type{display:inline-flex;align-items:center;flex:0 0 auto;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:800;line-height:1.35;white-space:nowrap;border:1px solid transparent;box-sizing:border-box}' +
        '.hu293-type[data-ux293-badge="own"]{background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.40);color:#BBF7D0}' +
        '.hu293-type[data-ux293-badge="jeonse"]{background:rgba(196,181,253,.16);border-color:rgba(196,181,253,.40);color:#DDD6FE}' +
        '.hu293-type[data-ux293-badge="monthly"],.hu293-type[data-ux293-badge="semi"]{background:rgba(125,211,252,.16);border-color:rgba(125,211,252,.40);color:#BAE6FD}' +
        '.hu293-type[data-ux293-badge="parents"],.hu293-type[data-ux293-badge="orphanage"],.hu293-type[data-ux293-badge="other"]{background:rgba(184,200,218,.14);border-color:rgba(184,200,218,.34);color:#D7E3F0}' +
        '.hu293-name{font-weight:800;color:var(--text,#F2F6FB);font-size:12.5px;min-width:0;flex:1 1 110px;overflow-wrap:anywhere}' +
        '.hu293-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;min-width:0}' +
        '.hu293-chip{display:inline-flex;align-items:center;flex-wrap:wrap;gap:2px;max-width:100%;min-width:0;padding:2px 8px;border-radius:99px;font-size:11px;line-height:1.35;box-sizing:border-box;background:rgba(184,200,218,.12);border:1px solid rgba(184,200,218,.28);color:var(--quiet,#B8C8DA);overflow-wrap:anywhere}' +
        '.hu293-chip b{color:var(--text,#F2F6FB);font-weight:800}' +
        '.hu293-chip.hu293-dday.is-soon{background:rgba(251,146,60,.22);border-color:rgba(251,146,60,.62);color:#FED7AA}' +
        '.hu293-chip.hu293-dday.is-soon b{color:#FDBA74}' +
        '.hu293-chip.hu293-dday.is-overdue{background:rgba(248,113,113,.20);border-color:rgba(248,113,113,.62);color:#FECACA}' +
        '.hu293-chip.hu293-dday.is-overdue b{color:#FCA5A5}' +
        '.hu293-soontag{display:inline-block;padding:0 5px;border-radius:99px;background:rgba(251,146,60,.34);color:#FFEDD5;font-size:10px;font-weight:800;white-space:nowrap}' +
        '.hu293-soontag.hu293-overdue-tag{background:rgba(248,113,113,.38);color:#FEE2E2}' +
        '.hu293-chip.hu293-own.is-multi{background:rgba(96,165,250,.16);border-color:rgba(96,165,250,.42);color:#BFDBFE}' +
        '.hu293-chip.hu293-own.is-multi b{color:#DBEAFE}' +
        '.hu293-chip.hu293-tax{background:rgba(251,191,36,.14);border-color:rgba(251,191,36,.38);color:#FDE68A}' +
        '.hu293-chip.hu293-tax b{color:#FDE68A}' +
        '.hu293-go{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;margin-left:auto;min-height:32px;padding:0 10px;border-radius:9px;border:1px solid rgba(130,168,255,.55);background:rgba(130,168,255,.16);color:#DCE7FF;font-size:11px;font-weight:800;line-height:1.2;white-space:nowrap;cursor:pointer;touch-action:manipulation}' +
        '.hu293-go:active{transform:scale(.97)}' +
        '.hu293-flash{animation:hu293flash 1.8s ease-out 1}' +
        '@keyframes hu293flash{0%{background-color:rgba(251,146,60,.38)}100%{background-color:transparent}}';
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
  function isEstateTab() {
    try { var A = root.RW_APP; return !!(A && A.UI && A.UI.tab === 'estate'); } catch (e) { return false; }
  }
  function isLedgerOpen() {
    try {
      var ov = DOC.getElementById('overlay');
      return !!(ov && !ov.classList.contains('hidden') && ov.querySelector('.asset-acc'));
    } catch (e) { return false; }
  }
  function childStrips(container) {
    var out = [];
    if (!container) return out;
    var kids = container.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].getAttribute && kids[i].getAttribute('data-ux293-strip') === '1') out.push(kids[i]);
    }
    return out;
  }
  /* 컨테이너의 지정 위치(anchor 바로 앞/뒤)에 스트립 1개만 유지(멱등) */
  function placeStrip(container, anchor, before, sm) {
    if (!container || !anchor || !anchor.parentNode) return false;
    var changed = false;
    var existing = childStrips(container);
    var keep = null;
    var wantPrev = before ? anchor.previousElementSibling : null;
    var wantNext = before ? null : anchor.nextElementSibling;
    if (wantPrev && wantPrev.getAttribute && wantPrev.getAttribute('data-ux293-strip') === '1') keep = wantPrev;
    else if (wantNext && wantNext.getAttribute && wantNext.getAttribute('data-ux293-strip') === '1') keep = wantNext;
    if (!keep && existing.length) keep = existing[0];
    for (var i = 0; i < existing.length; i++) {
      if (existing[i] !== keep) { try { existing[i].parentNode.removeChild(existing[i]); changed = true; } catch (e0) { } }
    }
    if (keep) {
      /* 위치가 anchor 와 어긋나면 옮긴다 */
      var okPos = before ? (keep.nextElementSibling === anchor) : (keep.previousElementSibling === anchor);
      if (!okPos) {
        try { anchor.parentNode.insertBefore(keep, before ? anchor : anchor.nextSibling); changed = true; } catch (e1) { }
      }
      if (keep.getAttribute('data-ux293-sig') !== sm.sig) {
        var el2 = makeStripEl(sm);
        if (el2 && keep.parentNode) { keep.parentNode.replaceChild(el2, keep); changed = true; }
      }
      return changed;
    }
    var el = makeStripEl(sm);
    if (el) {
      try { anchor.parentNode.insertBefore(el, before ? anchor : anchor.nextSibling); changed = true; } catch (e2) { }
    }
    return changed;
  }
  function ensureEstateStrip(sm) {
    if (!DOC || !isEstateTab()) return false;
    var scr = DOC.getElementById('screen');
    if (!scr) return false;
    var tabs = null, firstSec = null, kids = scr.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (!k || !k.classList) continue;
      if (!tabs && k.classList.contains('subtabs-wrap')) tabs = k;
      if (!firstSec && k.tagName === 'SECTION' && k.classList.contains('sec')) firstSec = k;
    }
    if (tabs) {
      /* 서브탭 바로 아래(첫 섹션 앞) = 부동산 탭 최상단 */
      if (tabs.parentNode !== scr) return false;
      var next = tabs.nextElementSibling;
      if (next) {
        if (next.getAttribute && next.getAttribute('data-ux293-strip') === '1') {
          if (next.getAttribute('data-ux293-sig') !== sm.sig) {
            var el2 = makeStripEl(sm);
            if (el2) { scr.replaceChild(el2, next); return true; }
          }
          /* 중복 스트립 정리 */
          var dup = false, ex = childStrips(scr);
          for (var d = 0; d < ex.length; d++) { if (ex[d] !== next) { try { scr.removeChild(ex[d]); dup = true; } catch (e0) { } } }
          return dup;
        }
        var elN = makeStripEl(sm);
        if (elN) { scr.insertBefore(elN, next); return true; }
      } else {
        var elA = makeStripEl(sm);
        if (elA) { scr.appendChild(elA); return true; }
      }
      return false;
    }
    if (firstSec && firstSec.parentNode === scr) return placeStrip(scr, firstSec, true, sm);
    return placeStrip(scr, scr.firstElementChild, true, sm);
  }
  function ensureLedgerStrip(sm) {
    if (!DOC) return false;
    var ov = DOC.getElementById('overlay');
    if (!ov || ov.classList.contains('hidden')) return false;
    var acc = ov.querySelector('.asset-acc');
    if (!acc) return false;
    return placeStrip(ov, acc, true, sm);
  }
  function syncStripIds() {
    if (!DOC) return;
    var strips = DOC.querySelectorAll('[data-ux293-strip="1"]');
    if (!strips.length) return;
    var primary = null;
    var ov = DOC.getElementById('overlay');
    if (ov && !ov.classList.contains('hidden')) primary = ov.querySelector('[data-ux293-strip="1"]');
    if (!primary) {
      var scr = DOC.getElementById('screen');
      primary = scr ? scr.querySelector('[data-ux293-strip="1"]') : null;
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
      var wantEstate = isEstateTab();
      var wantLedger = isLedgerOpen();
      if (!wantEstate && !wantLedger) { syncStripIds(); return 0; }
      var A = root.RW_APP;
      var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
      if (!s || !s.player) return 0;
      var sm = summarize(s);
      if (wantEstate && ensureEstateStrip(sm)) changed++;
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
  function findEstateSection(tg) {
    if (!DOC || !tg) return null;
    var scr = DOC.getElementById('screen');
    if (!scr) return null;
    var secs = scr.querySelectorAll('section.sec');
    var want = 'estate:' + tg.subtab + '|' + tg.secKey;
    var i, ds;
    for (i = 0; i < secs.length; i++) {
      ds = secs[i].getAttribute('data-sec') || '';
      if (ds === want || ds.indexOf(want) === 0) return secs[i];
    }
    for (i = 0; i < secs.length; i++) {
      var t = secs[i].querySelector('.sec-t');
      var tx = t ? (t.textContent || '') : '';
      if (tg.kw && tx.indexOf(tg.kw) >= 0) return secs[i];
    }
    for (i = 0; i < secs.length; i++) {
      ds = secs[i].getAttribute('data-sec') || '';
      if (ds.indexOf('estate:' + tg.subtab + '|') === 0) return secs[i];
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
    var opened = 0;
    var guard = 0;
    while (el && el !== DOC.body && guard++ < 40) {
      if (el.tagName === 'DETAILS' && !el.open) { try { el.open = true; opened++; } catch (e0) { } }
      el = el.parentElement;
    }
    return opened;
  }
  function followOpenAndScroll(tg) {
    if (!DOC) return null;
    tg = tg || TARGETS.home;
    var scr = DOC.getElementById('screen');
    var sec = findEstateSection(tg);
    var opened = openSection(sec);
    sec = findEstateSection(tg) || sec;
    var detailsOpened = 0;
    try { detailsOpened = openAncestorDetails(sec); } catch (eD) { }
    var res = { subtab: tg.subtab, secKey: tg.secKey, reason: tg.reason, matchedSec: sec ? sec.getAttribute('data-sec') : null, opened: !!opened, detailsOpened: detailsOpened, scrolled: false, top: null, flashed: false };
    if (!scr || !sec) { API._lastFollow = res; return res; }
    try {
      var r = sec.getBoundingClientRect(), sr = scr.getBoundingClientRect();
      var top = Math.max(0, Math.round(scr.scrollTop + (r.top - sr.top) - 10));
      res.top = top;
      if (typeof scr.scrollTo === 'function') scr.scrollTo({ top: top, behavior: 'smooth' });
      else scr.scrollTop = top;
      res.scrolled = true;
    } catch (e0) {
      try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); res.scrolled = true; } catch (e1) { }
    }
    try {
      var head = sec.querySelector('.sec-h') || sec;
      head.classList.add('hu293-flash');
      res.flashed = true;
      setTimeout(function () { try { head.classList.remove('hu293-flash'); } catch (e2) { } }, 1900);
    } catch (e3) { }
    res.scrollHeight = scr.scrollHeight; res.clientHeight = scr.clientHeight;
    API._lastFollow = res;
    return res;
  }
  function scheduleFollow(tg) {
    var token = ++_followToken;
    var run = function () { if (token === _followToken) { try { followOpenAndScroll(tg); } catch (e) { } } };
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
    UI.tab = 'estate'; UI.sub = UI.sub || {}; UI.sub.estate = tg.subtab;
    UI.modal = null; UI._modalScroll = 0;
    try { if (typeof A.renderOverlay === 'function') A.renderOverlay(); } catch (e0) { }
    try {
      UI.dirty = true;
      if (typeof A.renderScreen === 'function') A.renderScreen();
      if (typeof A.updateHUD === 'function') A.updateHUD();
    } catch (e1) { return false; }
    return true;
  }
  /* [계약·관리 →] 1탭: 앱 자체 액션 estateTab 실행 → 실패 시 동일 상태 직접 설정 → 섹션 펼침+스크롤+플래시 */
  function goManage() {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    if (!A || !s || !A.UI) return false;
    var sm = summarize(s);
    var tg = sm.target || targetOf(sm);
    closeModalIfAny();
    var nav = false;
    try {
      if (typeof A.handleAction === 'function') A.handleAction('estateTab', { dataset: { val: tg.subtab } });
      nav = !!(A.UI && A.UI.tab === 'estate' && A.UI.sub && A.UI.sub.estate === tg.subtab);
    } catch (e) { nav = false; }
    if (!nav) nav = manualNavigate(tg);
    if (!nav) return false;
    scheduleFollow(tg);
    return true;
  }
  function onClick(ev) {
    try {
      var t = ev && ev.target;
      if (!t || !t.closest) return;
      var btn = t.closest('[data-ux293-go]');
      if (!btn) return;
      if (ev.preventDefault) ev.preventDefault();
      if (ev.stopPropagation) ev.stopPropagation();
      goManage();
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
    v: 293, VERSION: VERSION, STRIP_ID: STRIP_ID, CSS_ID: CSS_ID, SOON_DAYS: SOON_DAYS,
    TYPE_ORDER: TYPE_ORDER, TYPE_LABEL: TYPE_LABEL, TARGETS: TARGETS,
    esc: esc, fmtWon: fmtWon, curScale: curScale, safeNum: safeNum, ddayTxt: ddayTxt, ddayInfoOf: ddayInfoOf,
    homesOf: homesOf, primaryOf: primaryOf, typeOfMode: typeOfMode, housingReady: housingReady,
    summarize: summarize, targetOf: targetOf, stripHtml: stripHtml, goBtnHtml: goBtnHtml,
    injectCss: injectCss, apply: apply, scheduleApply: scheduleApply, bind: bind,
    isEstateTab: isEstateTab, isLedgerOpen: isLedgerOpen, childStrips: childStrips,
    ensureEstateStrip: ensureEstateStrip, ensureLedgerStrip: ensureLedgerStrip, syncStripIds: syncStripIds,
    findEstateSection: findEstateSection, openSection: openSection, openAncestorDetails: openAncestorDetails,
    followOpenAndScroll: followOpenAndScroll, scheduleFollow: scheduleFollow,
    closeModalIfAny: closeModalIfAny, goManage: goManage, manualNavigate: manualNavigate, onClick: onClick
  };
  root.RW_HOUSING_UX293 = API;
  if (sim) { try { sim.housingUx293 = API; } catch (eS) { } }
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
