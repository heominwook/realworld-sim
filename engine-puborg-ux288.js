/* [B288→B295] 🏛️ 공공기관 354곳 디렉터리 탐색 UX 경량 향상 — RW_PUBORG_UX288 b288-1.1.0
 *  [B295] UX 폴리시 2종:
 *      (1) 터치 타깃 통일 ≥32px — 프리셋 칩·정렬 토글 min-height 32px(padding 6px 10px · gap 6px, 현황판 .ov285-chip 규격) · ⭐ 별표 버튼 min-height 32px(64×32 · min-width 32px).
 *      (2) 프리셋 칩 카운트 = 현재 유형·분야·검색어(type/field/q)와의 **교집합** 실시간 반영(예: 유형 공기업 → '전체 30') — presetCounts(s, snap, base) · toolbarHtml/apply 공용. base 없으면 기존 전역 카운트 그대로.
 *  - 기존 engine-public-orgs.js(B279)·engine-line-headcount.js(B281)·engine-line-control.js(B282)를
 *    **한 줄도 고치지 않고** 런타임 래핑 + DOM 즉시 필터만으로 붙는 독립 경량 모듈.
 *  - 커리어 → 🏛️ 공공기관 탭의 「🏛️ 전체 공공기관 디렉터리 (354곳)」(#pbo-dir) 안에
 *    원탭 프리셋 필터 칩 줄(#puborg-ux288)을 추가한다:
 *        전체 / ⭐ 즐겨찾기 / 👑·🔑 내 라인 장악 / 🟢 정원 여유 / 📍 내 지역 / ✅ 지원 가능
 *  - 기관 즐겨찾기(⭐) 토글: localStorage 전용(rw_puborg_stars_b288_v1) — 세이브 JSON 필드 0(비대화 0).
 *  - 🟢 정원 여유: B281 RW_LINE_HEADCOUNT 정원표(profileOf/playerSeat/caps)를 읽어
 *    본체가 들어갈 직급(Lv.1 신입사원 · 공공기관 재직자는 현 직급 그대로 전보) 자리가 남은 기관만 추린다.
 *  - 👑·🔑 내 라인 장악: B282 RW_LINE_CONTROL.controlOfProf(decideStage)로 완전 장악·실질 장악만 추린다.
 *  - 정렬 토글 2종: 👑 장악순(완전 → 실질 → 영향력 → 없음) · ⭐ 즐겨찾기 먼저(핀 고정).
 *  - ✅ 지원 가능: 지금 이 화면에서 [입사 지원] 또는 [전보] 버튼이 눌리는 기관(지원 요건 충족 + 정원 여유).
 *  - 성능: 기관 354곳 상태 스냅샷은 라인·본체 시그니처가 바뀔 때만 1회 재집계(캐시) → 필터/정렬 < 5ms.
 *  - 돈 복사 0 · 세이브 필드 0 · 읽기 전용(순수 UI). 상태 변경은 localStorage 즐겨찾기와 메모리 UI 상태뿐.
 *  - 로드 순서: index.html engine-line-overview.js 다음 · app.js 앞(스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b288-1.1.0';
  var sim = root.RW_SIM || null;
  if (root.RW_PUBORG_UX288 && root.RW_PUBORG_UX288.v === 288) return;

  var LS_KEY = 'rw_puborg_stars_b288_v1';
  var PAGE = 60;

  var PRESETS = [
    { id: 'all', label: '전체', title: '공공기관 354곳 전체' },
    { id: 'star', label: '⭐ 즐겨찾기', title: '즐겨찾기한 기관만' },
    { id: 'ctrl', label: '👑·🔑 내 라인 장악', title: '내 라인이 완전 장악·실질 장악한 기관만' },
    { id: 'free', label: '🟢 정원 여유', title: '본체가 들어갈 직급 자리가 남은 기관만' },
    { id: 'region', label: '📍 내 지역', title: '본체 거주 시·도에 본사가 있는 기관만' },
    { id: 'eligible', label: '✅ 지원 가능', title: '지금 입사 지원·전보가 가능한 기관만' }
  ];
  var PRESET_IDS = { all: 1, star: 1, ctrl: 1, free: 1, region: 1, eligible: 1 };
  var SIDO_SHORT = {
    '서울': '서울', '서울특별시': '서울', '부산': '부산', '부산광역시': '부산', '대구': '대구', '대구광역시': '대구',
    '인천': '인천', '인천광역시': '인천', '광주': '광주', '광주광역시': '광주', '대전': '대전', '대전광역시': '대전',
    '울산': '울산', '울산광역시': '울산', '세종': '세종', '세종특별자치시': '세종', '경기': '경기', '경기도': '경기',
    '강원': '강원', '강원도': '강원', '강원특별자치도': '강원', '충북': '충북', '충청북도': '충북',
    '충남': '충남', '충청남도': '충남', '전북': '전북', '전라북도': '전북', '전북특별자치도': '전북',
    '전남': '전남', '전라남도': '전남', '경북': '경북', '경상북도': '경북', '경남': '경남', '경상남도': '경남',
    '제주': '제주', '제주도': '제주', '제주특별자치도': '제주'
  };

  /* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
  function P() { return root.RW_PUBORGS || null; }
  function HC() { return root.RW_LINE_HEADCOUNT || null; }
  function RC() { return root.RW_LINE_CONTROL || null; }
  function STATE() { var sm = root.RW_SIM || null; return (sm && sm.state) || null; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function normQ(q) { return String(q == null ? '' : q).replace(/\s+/g, '').toLowerCase().slice(0, 30); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function normPreset(id) { id = String(id == null ? '' : id); return PRESET_IDS[id] ? id : 'all'; }

  /* ─────────────────────────── 정적 인덱스 (카탈로그 1회 캐시) ─────────────────────────── */
  var ORG_IDX = {}, ORG_HQ = {}, ORG_STATIC = {}, _staticReady = false;
  function ensureStatic() {
    if (_staticReady) return;
    var p = P(); if (!p || !p.ORGS) return;
    _staticReady = true;
    var hc = HC();
    for (var i = 0; i < p.ORGS.length; i++) {
      var o = p.ORGS[i];
      ORG_IDX[o.id] = i; ORG_HQ[o.id] = String(o.hq || '');
    }
  }
  function orgStatic(id) {
    var st = ORG_STATIC[id]; if (st) return st;
    var hc = HC(); var prof = null;
    try { prof = hc && hc.profileOf ? hc.profileOf('pubcorp', id) : null; } catch (e) { prof = null; }
    st = { prof: prof, caps: (prof && prof.caps) || {}, maxLevel: (prof && prof.maxLevel) || 5 };
    ORG_STATIC[id] = st; return st;
  }

  /* ─────────────────────────── UI 상태(메모리 전용 · 세이브 무관) ─────────────────────────── */
  var ux = { preset: 'all', sortCtrl: false, pinStar: false };

  /* ─────────────────────────── 즐겨찾기 (localStorage 전용) ─────────────────────────── */
  var stars = {};      /* { orgId: 1 } — Set 대신 객체(ES5 호환) */
  var starCountCache = -1;
  function loadStars() {
    stars = {}; starCountCache = -1;
    try {
      var raw = root.localStorage ? root.localStorage.getItem(LS_KEY) : null;
      if (!raw) return 0;
      var arr = JSON.parse(raw);
      if (!arr || !arr.length) return 0;
      var p = P(); var n = 0;
      for (var i = 0; i < arr.length; i++) {
        var id = String(arr[i] == null ? '' : arr[i]);
        if (!id || stars[id]) continue;
        if (p && p.byId && !p.byId(id)) continue;     /* 없는 기관 id 는 버림 */
        stars[id] = 1; n++;
      }
      return n;
    } catch (e) { return 0; }
  }
  function saveStars() {
    try {
      var arr = []; for (var id in stars) if (stars[id]) arr.push(id);
      if (root.localStorage) root.localStorage.setItem(LS_KEY, JSON.stringify(arr));
      return true;
    } catch (e) { return false; }
  }
  function isStar(id) { return !!stars[String(id)]; }
  function starIds() { var a = []; for (var id in stars) if (stars[id]) a.push(id); return a; }
  function starCount() { var n = 0; for (var id in stars) if (stars[id]) n++; return n; }
  function toggleStar(id) {
    id = String(id == null ? '' : id);
    var p = P(); if (!p || !p.byId || !p.byId(id)) return false;
    if (stars[id]) delete stars[id]; else stars[id] = 1;
    starCountCache = -1;
    saveStars();
    return !!stars[id];
  }
  function setStar(id, on) {
    id = String(id == null ? '' : id);
    var p = P(); if (!p || !p.byId || !p.byId(id)) return false;
    if (on) stars[id] = 1; else delete stars[id];
    starCountCache = -1; saveStars();
    return !!stars[id];
  }
  function setStars(arr) {
    stars = {}; starCountCache = -1;
    var p = P();
    if (arr && arr.length) for (var i = 0; i < arr.length; i++) {
      var id = String(arr[i] == null ? '' : arr[i]);
      if (id && (!p || !p.byId || p.byId(id))) stars[id] = 1;
    }
    saveStars(); return starIds();
  }

  /* ─────────────────────────── 내 지역 (본체 거주 시·도) ─────────────────────────── */
  function regionShort(name) {
    var n = String(name == null ? '' : name).trim();
    if (!n) return '';
    if (SIDO_SHORT[n]) return SIDO_SHORT[n];
    for (var k in SIDO_SHORT) if (n.indexOf(k) === 0) return SIDO_SHORT[k];
    return '';
  }
  function regionOf(s) {
    try {
      var W = root.RW_WORLD; var p = s && s.player; if (!W || !p) return '';
      var reg = (W.REGIONS && p.regionId != null) ? W.REGIONS[p.regionId] : null;
      if (!reg) return '';
      var sid = reg.sidoId;
      var sm = (W.SIDO_MAP && sid != null) ? W.SIDO_MAP[sid] : null;
      if (sm) {
        var sh = sm.shortName || regionShort(sm.name) || regionShort(sm.metro);
        if (sh) return regionShort(sh) || sh;
      }
      var sh2 = regionShort(reg.metro) || regionShort(reg.fullName);
      return sh2 || '';
    } catch (e) { return ''; }
  }

  /* ─────────────────────────── 상태 스냅샷(읽기 전용 · 시그니처 캐시) ─────────────────────────── */
  var _snap = null;
  function stateSig(s) {
    var out = ''; var pp = s && s.proxyPol;
    if (pp && pp.nodes) {
      for (var uid in pp.nodes) {
        var n = pp.nodes[uid]; if (!n || !n.career) continue;
        var c = n.career;
        out += uid + ':' + c.track + ':' + (c.level || 1) + ':' + (c.corpId || c.entity || '') + ':' + (c.jobId || '') + ';';
      }
    }
    var p = s && s.player;
    if (p) {
      if (p.job) out += '|J:' + p.job.id + ':' + (p.job.rankIdx || 0);
      out += '|R:' + (p.regionId || '');
      out += '|E:' + ((p.edu && p.edu.degree) || '') + ':' + Math.round(num(p.stats && p.stats.knowledge, 0));
      out += '|T:' + Math.floor(num(s.clock, 0) / 1440) + ':' + (num(p.prisonUntil, 0) > num(s.clock, 0) ? 1 : 0);
    }
    return out;
  }
  function snapshot(s) {
    ensureStatic();
    var sig = stateSig(s);
    if (_snap && _snap.sig === sig) return _snap;
    var p = P(); var hc = HC(); var rc = RC();
    if (!p || !p.ORGS) return { sig: sig, targetLv: 1, region: '', byId: {}, counts: { all: 0, ctrl: 0, free: 0, region: 0, eligible: 0 } };
    var snap = { sig: sig, targetLv: 1, region: regionOf(s), byId: {}, counts: { all: p.ORGS.length, ctrl: 0, free: 0, region: 0, eligible: 0 } };

    /* ① 내 라인 + 본체 현원을 기관 id·직급별로 한 번만 순회 */
    var use = {};
    if (hc && s && s.proxyPol && s.proxyPol.nodes) {
      var nodes = s.proxyPol.nodes;
      for (var uid in nodes) {
        var n = nodes[uid]; if (!n || !n.career) continue;
        var c = n.career; if (c.track !== 'pubcorp') continue;
        var prof = null; try { prof = hc.profileOfCareer ? hc.profileOfCareer(s, c) : null; } catch (e1) { prof = null; }
        var pid = prof ? String(prof.id) : String(c.corpId || c.entity || '');
        if (!pid) continue;
        var lv = Math.max(1, Math.floor(num(c.level, 1)));
        var um = use[pid] || (use[pid] = {}); um[lv] = (um[lv] || 0) + 1;
      }
    }
    var seat = null; try { seat = hc && hc.playerSeat ? hc.playerSeat(s) : null; } catch (e2) { seat = null; }
    if (seat && seat.track === 'pubcorp') {
      var slv = Math.max(1, Math.floor(num(seat.level, 1)));
      snap.targetLv = slv;
      var um2 = use[String(seat.id)] || (use[String(seat.id)] = {}); um2[slv] = (um2[slv] || 0) + 1;
    }

    /* ② 본체 취업 상태 — 지원/전보 가능 판정에 사용 */
    var employed = !!(s && s.player && s.player.job);
    var pubEmp = false, jobId = '';
    if (employed) {
      jobId = String(s.player.job.id);
      try { pubEmp = p.isPubOrgJob ? !!p.isPubOrgJob(s.player.job.id) : false; } catch (e3) { pubEmp = false; }
    }
    var sm = root.RW_SIM || sim;
    var topMin = (rc && rc.TOP_MIN_LEVEL) || 4, midMap = (rc && rc.MID_LEVELS) || {}, use2 = !!rc;
    var orgs = p.ORGS, targetLv = snap.targetLv, reg = snap.region;
    for (var i = 0; i < orgs.length; i++) {
      var o = orgs[i];
      var stt = orgStatic(o.id);
      var caps = stt.caps, maxLv = stt.maxLevel;
      var um3 = use[o.id];
      var top = { used: 0, cap: 0 }, mid = { used: 0, cap: 0 }, low = { used: 0, cap: 0 }, all = { used: 0, cap: 0 };
      for (var L = 1; L <= maxLv; L++) {
        var cap = num(caps[L], 0); if (cap <= 0) continue;
        var used = (um3 && num(um3[L], 0)) || 0;
        all.used += used; all.cap += cap;
        /* [B309] 공공기관: 수뇌부 = 상임이사·부사장·사장(Lv.6+) · 중간간부 = 부장·차장·과장(Lv.3~5) — RC.roleOf 단일 소스 */
        var _rl = (rc && rc.roleOf && stt.prof) ? rc.roleOf(stt.prof, L) : ((L >= topMin) ? 'top' : (midMap[L] ? 'mid' : 'low'));
        if (_rl === 'top') { top.used += used; top.cap += cap; }
        else if (_rl === 'mid') { mid.used += used; mid.cap += cap; }
        else { low.used += used; low.cap += cap; }
      }
      top.pct = top.cap > 0 ? Math.round(top.used * 100 / top.cap) : 0;
      mid.pct = mid.cap > 0 ? Math.round(mid.used * 100 / mid.cap) : 0;
      low.pct = low.cap > 0 ? Math.round(low.used * 100 / low.cap) : 0;
      all.pct = all.cap > 0 ? Math.round(all.used * 100 / all.cap) : 0;
      var stage = 'none';
      if (rc && stt.prof) {
        try {
          var ctl = rc.controlOfProf(s, stt.prof, { top: top, mid: mid, low: low, all: all, maxLevel: maxLv });
          stage = (ctl && ctl.stage) || 'none';
        } catch (e4) { stage = 'none'; }
      }
      var capT = num(caps[targetLv], 0), usedT = (um3 && num(um3[targetLv], 0)) || 0;
      var free = capT > 0 && usedT < capT;
      var eligible = false;
      if (!employed) {
        try {
          var chk = sm && sm.checkJobReq ? sm.checkJobReq(o.jobId) : null;
          eligible = !!(chk && chk.ok) && free;
        } catch (e5) { eligible = false; }
      } else if (pubEmp && jobId !== String(o.jobId)) {
        eligible = free;
      }
      var rank = stage === 'full' ? 3 : (stage === 'substantial' ? 2 : (stage === 'influence' ? 1 : 0));
      var rec = { free: free, stage: stage, rank: rank, used: usedT, cap: capT, eligible: eligible };
      snap.byId[o.id] = rec;
      if (rank >= 2) snap.counts.ctrl++;
      if (free) snap.counts.free++;
      if (reg && ORG_HQ[o.id] === reg) snap.counts.region++;
      if (eligible) snap.counts.eligible++;
    }
    _snap = snap;
    return snap;
  }

  function matchPreset(id, preset, snap, starsArg) {
    if (!preset || preset === 'all') return true;
    var r = snap && snap.byId ? snap.byId[id] : null;
    if (preset === 'star') return !!((starsArg || stars)[id]);
    if (!r) return false;
    if (preset === 'ctrl') return r.rank >= 2;
    if (preset === 'free') return !!r.free;
    if (preset === 'eligible') return !!r.eligible;
    if (preset === 'region') return !!snap.region && ORG_HQ[id] === snap.region;
    return true;
  }
  /* [B295] 현재 디렉터리 UI 상태의 기본 필터(유형·분야·검색어) — 교집합 카운트 기준 */
  function currentBase() {
    try {
      var p = P(); var us = (p && p.uiState) ? p.uiState() : null;
      if (!us) return null;
      return { type: us.type || 'all', field: us.field || 'all', q: normQ(us.q || '') };
    } catch (e) { return null; }
  }
  /* [B295] base(유형·분야·검색어)가 있으면 그 교집합 안에서 프리셋별 카운트를 센다(예: 공기업 → 전체 30).
   *  base 가 없거나 전부 'all' 이면 기존 전역 카운트(snap.counts) 그대로 — 기존 API 호환. */
  function presetCounts(s, snap, base) {
    snap = snap || snapshot(s);
    var p = P();
    var type = (base && base.type) || 'all', field = (base && base.field) || 'all', q = normQ((base && base.q) || '');
    if (type !== 'all' || field !== 'all' || q) {
      var out = { all: 0, star: 0, ctrl: 0, free: 0, region: 0, eligible: 0 };
      var orgs = (p && p.ORGS) || [];
      for (var i = 0; i < orgs.length; i++) {
        var o = orgs[i];
        if (type !== 'all' && o.type !== type) continue;
        if (field !== 'all' && o.field !== field) continue;
        if (q && String(o._meta || '').indexOf(q) < 0) continue;
        out.all++;
        if (stars[o.id]) out.star++;
        if (matchPreset(o.id, 'ctrl', snap)) out.ctrl++;
        if (matchPreset(o.id, 'free', snap)) out.free++;
        if (matchPreset(o.id, 'region', snap)) out.region++;
        if (matchPreset(o.id, 'eligible', snap)) out.eligible++;
      }
      return out;
    }
    var sc = 0;
    for (var id in stars) if (stars[id] && (!p || !p.byId || p.byId(id))) sc++;
    return {
      all: snap.counts.all, star: sc, ctrl: snap.counts.ctrl, free: snap.counts.free,
      region: snap.region ? snap.counts.region : 0, eligible: snap.counts.eligible
    };
  }
  function cmpIds(snap, sortCtrl, pinStar) {
    return function (a, b) {
      if (pinStar) {
        var sa = stars[a] ? 1 : 0, sb = stars[b] ? 1 : 0;
        if (sa !== sb) return sb - sa;
      }
      if (sortCtrl) {
        var ra = (snap.byId[a] && snap.byId[a].rank) || 0, rb = (snap.byId[b] && snap.byId[b].rank) || 0;
        if (ra !== rb) return rb - ra;
      }
      return (ORG_IDX[a] || 0) - (ORG_IDX[b] || 0);
    };
  }
  /* 순수 필터/정렬 — 354곳 배열 연산만(테스트·성능 측정용 · DOM 無) */
  function filterOrgs(s, opt) {
    opt = opt || {};
    ensureStatic();
    var snap = snapshot(s);
    var p = P(); if (!p || !p.ORGS) return [];
    var preset = normPreset(opt.preset != null ? opt.preset : ux.preset);
    var type = opt.type || 'all', field = opt.field || 'all', q = normQ(opt.q || '');
    var sortCtrl = opt.sortCtrl != null ? !!opt.sortCtrl : ux.sortCtrl;
    var pinStar = opt.pinStar != null ? !!opt.pinStar : ux.pinStar;
    var out = [], orgs = p.ORGS;
    for (var i = 0; i < orgs.length; i++) {
      var o = orgs[i];
      if (type !== 'all' && o.type !== type) continue;
      if (field !== 'all' && o.field !== field) continue;
      if (q && o._meta.indexOf(q) < 0) continue;
      if (!matchPreset(o.id, preset, snap)) continue;
      out.push(o.id);
    }
    if (sortCtrl || pinStar) out.sort(cmpIds(snap, sortCtrl, pinStar));
    if (opt.limit != null) out = out.slice(0, opt.limit);
    return out;
  }
  function presetCountsOf(s, base) { return presetCounts(s, null, base); }

  /* ─────────────────────────── CSS ─────────────────────────── */
  function injectCss() {
    try {
      if (typeof document === 'undefined' || !document.head) return;
      if (document.getElementById('ux288-css')) return;
      var st = document.createElement('style'); st.id = 'ux288-css';
      st.textContent =
        '.ux288-bar{margin:4px 0 5px;min-width:0;max-width:100%;box-sizing:border-box}' +
        '.ux288-row{display:flex;flex-wrap:wrap;gap:6px;min-width:0;margin:0 0 4px}' +
        '.ux288-chip,.ux288-sort{display:inline-flex;align-items:center;justify-content:center;gap:3px;max-width:100%;height:auto;min-height:32px;min-width:0;padding:6px 10px;font-size:11px;font-weight:700;line-height:1.25;border-radius:99px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);color:var(--fg,#e5e7eb);white-space:nowrap;cursor:pointer;box-sizing:border-box}' +
        '.ux288-chip .ux288-n{font-size:10px;font-weight:800;color:var(--quiet,#9aa3b2);font-variant-numeric:tabular-nums}' +
        '.ux288-chip.on{background:var(--key,#eaf2fa);color:var(--on-key,#0b1420);border-color:transparent}' +
        '.ux288-chip.on .ux288-n{color:inherit;opacity:.72}' +
        '.ux288-chip[data-ux288-preset="star"].on{background:#fbbf24;color:#1a1200}' +
        '.ux288-chip[data-ux288-preset="ctrl"].on{background:#4ade80;color:#04210f}' +
        '.ux288-chip[data-ux288-preset="free"].on{background:#86efac;color:#04210f}' +
        '.ux288-chip[data-ux288-preset="region"].on{background:#93c5fd;color:#08182e}' +
        '.ux288-chip[data-ux288-preset="eligible"].on{background:#c4b5fd;color:#140b2e}' +
        '.ux288-sort{font-size:10.5px}' +
        '.ux288-sort.on{background:rgba(96,165,250,.18);border-color:#3b82f6;color:#bfdbfe}' +
        '.ux288-sort[data-ux288-sort="star"].on{background:rgba(251,191,36,.16);border-color:#7a5a1a;color:#fcd34d}' +
        '.ux288-info{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);margin:1px 0 0;overflow-wrap:anywhere;word-break:break-word}' +
        '.ux288-nofit{font-size:11px;line-height:1.35;color:#fbbf24;margin:4px 0 0;overflow-wrap:anywhere}' +
        '.ux288-nofit[hidden]{display:none}' +
        '.pbo-row .r .ux288-star{display:block;width:100%;min-width:32px;box-sizing:border-box;height:auto;min-height:32px;padding:4px 4px;font-size:14px;line-height:1.15;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.04);color:var(--quiet,#9aa3b2);cursor:pointer}' +
        '.pbo-row .r .ux288-star.on{color:#fbbf24;border-color:#7a5a1a;background:rgba(251,191,36,.12)}' +
        '.pbo-row[data-ux288-starred="1"] .t{box-shadow:inset 2px 0 0 #fbbf24;padding-left:5px}';
      document.head.appendChild(st);
    } catch (e) { }
  }

  /* ─────────────────────────── HTML (서버사이드 문자열 주입) ─────────────────────────── */
  function lvLabel(lv) {
    try { var hc = HC(); if (hc && hc.shortName) { var p = P(); var org0 = p && p.byId ? p.byId(p.ORGS[0].id) : null; } } catch (e) { }
    var nm = { 1: 'Lv.1 사원', 2: 'Lv.2 대리', 3: 'Lv.3 과장', 4: 'Lv.4 차장', 5: 'Lv.5 부장', 6: 'Lv.6 상임이사', 7: 'Lv.7 부사장', 8: 'Lv.8 사장/기관장' }; /* [B309] 8단계 직급 */
    return nm[lv] || ('Lv.' + lv);
  }
  function toolbarHtml(s) {
    var snap = snapshot(s);
    var base = currentBase();
    var c = presetCounts(s, snap, base);
    var cur = normPreset(ux.preset);
    var scoped = !!(base && (base.type !== 'all' || base.field !== 'all' || base.q));
    var h = '<div class="ux288-bar" id="puborg-ux288" data-ux288-cur="' + esc(cur) + '" data-ux288-sort-ctrl="' + (ux.sortCtrl ? 1 : 0) + '" data-ux288-pin-star="' + (ux.pinStar ? 1 : 0) + '" data-ux288-region="' + esc(snap.region || '') + '" data-ux288-target-lv="' + snap.targetLv + '" data-ux288-scoped="' + (scoped ? 1 : 0) + '">';
    h += '<div class="ux288-row ux288-presets" role="group" aria-label="공공기관 빠른 필터 프리셋">';
    for (var i = 0; i < PRESETS.length; i++) {
      var pr = PRESETS[i]; var on = (pr.id === cur);
      h += '<button type="button" class="ux288-chip' + (on ? ' on' : '') + '" data-ux288-preset="' + esc(pr.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(pr.title) + '">' + esc(pr.label) + ' <span class="ux288-n" data-ux288-cnt="' + esc(pr.id) + '">' + (c[pr.id] || 0) + '</span></button>';
    }
    h += '</div>';
    h += '<div class="ux288-row ux288-sorts" role="group" aria-label="공공기관 정렬">';
    h += '<button type="button" class="ux288-sort' + (ux.sortCtrl ? ' on' : '') + '" data-ux288-sort="ctrl" aria-pressed="' + (ux.sortCtrl ? 'true' : 'false') + '" title="완전 장악 → 실질 장악 → 영향력 순으로 정렬">👑 장악순</button>';
    h += '<button type="button" class="ux288-sort' + (ux.pinStar ? ' on' : '') + '" data-ux288-sort="star" aria-pressed="' + (ux.pinStar ? 'true' : 'false') + '" title="즐겨찾기 기관을 맨 위에 핀 고정">⭐ 즐겨찾기 먼저</button>';
    h += '</div>';
    h += '<div class="ux288-info" id="ux288-info">📍 내 지역 ' + esc(snap.region || '확인 불가') + ' · 🟢 정원 기준 ' + esc(lvLabel(snap.targetLv)) + ' 자리 · ⭐ 즐겨찾기는 이 기기에만 저장</div>';
    h += '<div class="ux288-nofit" id="ux288-nofit" hidden>선택한 프리셋에 맞는 기관이 없습니다 — [전체]를 눌러 354곳을 모두 보세요.</div>';
    h += '</div>';
    return h;
  }
  function enhanceHtml(html) {
    try {
      if (!html || typeof html !== 'string' || html.indexOf('id="pbo-dir"') < 0) return html;
      var tb = toolbarHtml(STATE());
      var anchor = '<div class="pbo-chips" role="group" aria-label="기관 유형 필터">';
      var ix = html.indexOf(anchor);
      if (ix >= 0) html = html.slice(0, ix) + tb + html.slice(ix);
      else {
        var ci = html.indexOf('id="pbo-dir"'); var gt = html.indexOf('>', ci);
        if (gt > 0) html = html.slice(0, gt + 1) + tb + html.slice(gt + 1);
      }
      var ROW_OPEN = '<div class="item pbo-row"', RDIV = '<div class="r">', IDA = 'data-pbo-id="';
      var parts = html.split(ROW_OPEN);
      for (var i = 1; i < parts.length; i++) {
        var seg = parts[i];
        var pi = seg.indexOf(IDA); if (pi < 0) continue;
        var q1 = seg.indexOf('"', pi + IDA.length); if (q1 < 0) continue;
        var id = seg.slice(pi + IDA.length, q1);
        var ri = seg.indexOf(RDIV); if (ri < 0) continue;
        var on = !!stars[id];
        var btn = '<button type="button" class="ux288-star' + (on ? ' on' : '') + '" data-ux288-star="' + esc(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (on ? '즐겨찾기 해제' : '즐겨찾기 추가') + '" title="' + (on ? '⭐ 즐겨찾기 해제' : '☆ 즐겨찾기') + '">' + (on ? '⭐' : '☆') + '</button>';
        parts[i] = seg.slice(0, ri + RDIV.length) + btn + seg.slice(ri + RDIV.length);
      }
      return parts.join(ROW_OPEN);
    } catch (e) { return html; }
  }

  /* ─────────────────────────── DOM 즉시 필터·정렬 ─────────────────────────── */
  var _wasSorted = false, _applyTimer = null;
  function apply() {
    if (typeof document === 'undefined' || !document.getElementById) return null;
    var listEl = document.getElementById('pbo-list'); if (!listEl) return null;
    var p = P(); if (!p || !p.ORGS) return null;
    ensureStatic();
    var s = STATE();
    var snap = snapshot(s);
    var us = p.uiState ? p.uiState() : { type: 'all', field: 'all', q: '', shown: PAGE };
    var type = us.type || 'all', field = us.field || 'all', q = normQ(us.q || ''), lim = num(us.shown, PAGE) || PAGE;
    var cur = normPreset(ux.preset);
    var total = p.ORGS.length;

    var rows = [], ch = listEl.children;
    for (var i = 0; i < ch.length; i++) if (ch[i].getAttribute && ch[i].getAttribute('data-pbo-id')) rows.push(ch[i]);

    /* ① 정렬: 정렬 토글이 켜져 있거나 직전에 정렬돼 있었다면 원하는 순서로 재배치 */
    if (ux.sortCtrl || ux.pinStar || _wasSorted) {
      var want = (ux.sortCtrl || ux.pinStar);
      if (want) {
        var cmpRow = cmpIds(snap, ux.sortCtrl, ux.pinStar);
        rows.sort(function (ra, rb) { return cmpRow(ra.getAttribute('data-pbo-id'), rb.getAttribute('data-pbo-id')); });
        var same = true;
        for (var o = 0; o < rows.length; o++) if (listEl.children[o] !== rows[o]) { same = false; break; }
        if (!same) {
          var frag = document.createDocumentFragment();
          for (var k = 0; k < rows.length; k++) frag.appendChild(rows[k]);
          listEl.appendChild(frag);
        }
        _wasSorted = true;
      } else {
        /* 기본순 복귀 — 카탈로그 순서로 되돌림 */
        rows.sort(function (a, b) { return (ORG_IDX[a.getAttribute('data-pbo-id')] || 0) - (ORG_IDX[b.getAttribute('data-pbo-id')] || 0); });
        var same2 = true;
        for (var o2 = 0; o2 < rows.length; o2++) if (listEl.children[o2] !== rows[o2]) { same2 = false; break; }
        if (!same2) {
          var frag2 = document.createDocumentFragment();
          for (var k2 = 0; k2 < rows.length; k2++) frag2.appendChild(rows[k2]);
          listEl.appendChild(frag2);
        }
        _wasSorted = false;
      }
    }

    /* ② 매칭(기존 유형·분야·검색 + 프리셋) → 표시/숨김 · 즐겨찾기 별 갱신 */
    var matches = 0, shown = 0;
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r], id = row.getAttribute('data-pbo-id');
      var base = true;
      if (type !== 'all' && row.getAttribute('data-type') !== type) base = false;
      if (base && field !== 'all' && row.getAttribute('data-field') !== field) base = false;
      if (base && q && String(row.getAttribute('data-meta') || '').indexOf(q) < 0) base = false;
      var hit = base && matchPreset(id, cur, snap);
      if (hit) {
        matches++;
        if (shown < lim) { row.style.display = ''; shown++; } else row.style.display = 'none';
      } else row.style.display = 'none';
      /* 별 버튼 표시 동기화(값이 바뀐 행만) */
      var on = !!stars[id];
      if (row.__ux288Star !== on) {
        var sb = row.__ux288StarEl;
        if (!sb) { sb = row.querySelector ? row.querySelector('.ux288-star') : null; row.__ux288StarEl = sb; }
        if (sb) {
          sb.textContent = on ? '⭐' : '☆';
          if (sb.classList) { if (on) sb.classList.add('on'); else sb.classList.remove('on'); }
          sb.setAttribute('aria-pressed', on ? 'true' : 'false');
          sb.setAttribute('title', on ? '⭐ 즐겨찾기 해제' : '☆ 즐겨찾기');
        }
        row.setAttribute('data-ux288-starred', on ? '1' : '0');
        row.__ux288Star = on;
      }
    }

    /* ③ 카운트·더보기·안내 (기존 #pbo-count 서식 유지) */
    var cnt = document.getElementById('pbo-count');
    if (cnt) cnt.textContent = '표시 ' + shown + ' / ' + matches + '곳 (전체 ' + total + '곳)';
    var more = document.getElementById('pbo-more');
    if (more) {
      if (matches > shown) { more.style.display = ''; more.textContent = '더 보기 (+' + PAGE + '곳 · 남은 ' + (matches - shown) + '곳)'; }
      else more.style.display = 'none';
    }
    var bar = document.getElementById('puborg-ux288');
    if (bar) {
      bar.setAttribute('data-ux288-cur', cur);
      bar.setAttribute('data-ux288-sort-ctrl', ux.sortCtrl ? '1' : '0');
      bar.setAttribute('data-ux288-pin-star', ux.pinStar ? '1' : '0');
      bar.setAttribute('data-ux288-shown', String(shown));
      bar.setAttribute('data-ux288-matches', String(matches));
      var c = presetCounts(s, snap, { type: type, field: field, q: q });
      bar.setAttribute('data-ux288-scoped', (type !== 'all' || field !== 'all' || !!q) ? '1' : '0');
      var pbs = bar.querySelectorAll('[data-ux288-preset]');
      for (var a = 0; a < pbs.length; a++) {
        var pid = pbs[a].getAttribute('data-ux288-preset'); var pon = (pid === cur);
        if (pon) pbs[a].classList.add('on'); else pbs[a].classList.remove('on');
        pbs[a].setAttribute('aria-pressed', pon ? 'true' : 'false');
        var ne = pbs[a].querySelector('.ux288-n'); if (ne) ne.textContent = String(c[pid] || 0);
      }
      var sbs = bar.querySelectorAll('[data-ux288-sort]');
      for (var b = 0; b < sbs.length; b++) {
        var sk = sbs[b].getAttribute('data-ux288-sort');
        var son = (sk === 'ctrl') ? ux.sortCtrl : ux.pinStar;
        if (son) sbs[b].classList.add('on'); else sbs[b].classList.remove('on');
        sbs[b].setAttribute('aria-pressed', son ? 'true' : 'false');
      }
      var nf = document.getElementById('ux288-nofit');
      if (nf) { if (matches === 0) { nf.removeAttribute('hidden'); if (nf.style) nf.style.display = ''; } else { nf.setAttribute('hidden', ''); if (nf.style) nf.style.display = 'none'; } }
    }
    return { shown: shown, matches: matches, total: total, preset: cur };
  }
  function scheduleApply() {
    try {
      if (typeof document === 'undefined' || !document.getElementById) return;
      if (_applyTimer != null) return;
      _applyTimer = setTimeout(function () { _applyTimer = null; try { apply(); } catch (e) { } }, 0);
    } catch (e) { }
  }

  /* ─────────────────────────── 상태 변경 API ─────────────────────────── */
  function setPreset(id) { ux.preset = normPreset(id); return ux.preset; }
  function setSortCtrl(on) { ux.sortCtrl = !!on; return ux.sortCtrl; }
  function setPinStar(on) { ux.pinStar = !!on; return ux.pinStar; }
  function getState() { return { preset: ux.preset, sortCtrl: ux.sortCtrl, pinStar: ux.pinStar }; }
  function resetState() { ux.preset = 'all'; ux.sortCtrl = false; ux.pinStar = false; }

  /* ─────────────────────────── 클릭 위임 ─────────────────────────── */
  function onClick(ev) {
    try {
      var t = ev && ev.target; if (!t || !t.closest) return;
      var pb = t.closest('[data-ux288-preset]');
      if (pb) { if (ev.preventDefault) ev.preventDefault(); setPreset(pb.getAttribute('data-ux288-preset')); apply(); return; }
      var sb = t.closest('[data-ux288-sort]');
      if (sb) {
        if (ev.preventDefault) ev.preventDefault();
        var sk = sb.getAttribute('data-ux288-sort');
        if (sk === 'ctrl') ux.sortCtrl = !ux.sortCtrl;
        else if (sk === 'star') ux.pinStar = !ux.pinStar;
        apply(); return;
      }
      var st = t.closest('[data-ux288-star]');
      if (st) {
        if (ev.preventDefault) ev.preventDefault();
        if (ev.stopPropagation) ev.stopPropagation();
        toggleStar(st.getAttribute('data-ux288-star')); apply(); return;
      }
    } catch (e) { }
  }
  var _bound = false;
  function bind() {
    if (_bound) return;
    if (typeof document === 'undefined' || !document.addEventListener) return;
    _bound = true;
    document.addEventListener('click', onClick, false);
  }

  /* ─────────────────────────── 기존 API 런타임 래핑(파일 무수정) ─────────────────────────── */
  function wrap() {
    var p = P(); if (!p || p.__ux288) return false;
    try { Object.defineProperty(p, '__ux288', { value: true, enumerable: false }); } catch (e) { p.__ux288 = true; }
    if (typeof p.screenHtml === 'function') {
      var oS = p.screenHtml;
      p.screenHtml = function (s, pl) {
        var h = oS.apply(this, arguments);
        try { h = enhanceHtml(h); scheduleApply(); } catch (e1) { }
        return h;
      };
    }
    if (typeof p.act === 'function') {
      var oA = p.act;
      p.act = function (a, el) {
        var r = oA.apply(this, arguments);
        try { var k = el && el.dataset ? el.dataset.k : ''; if (k === 'setType' || k === 'setField' || k === 'more') apply(); } catch (e2) { }
        return r;
      };
    }
    if (typeof p.onInput === 'function') {
      var oI = p.onInput;
      p.onInput = function (t) {
        var r = oI.apply(this, arguments);
        try { if (r) { var sf = t && t.dataset ? t.dataset.sf : ''; if (sf === 'pboQ') apply(); } } catch (e3) { }
        return r;
      };
    }
    if (typeof p.open === 'function') {
      var oO = p.open;
      p.open = function (id) {
        try { ux.preset = 'all'; } catch (e4) { }
        return oO.apply(this, arguments);
      };
    }
    return true;
  }

  /* ─────────────────────────── 초기화 ─────────────────────────── */
  injectCss();
  loadStars();
  wrap();
  if (typeof document !== 'undefined' && document.addEventListener) {
    bind();
    try { document.addEventListener('DOMContentLoaded', function () { try { bind(); loadStars(); scheduleApply(); } catch (e) { } }, { once: true }); } catch (eD) { }
  }

  /* ─────────────────────────── API 노출 ─────────────────────────── */
  var API = {
    v: 288, VERSION: VERSION, LS_KEY: LS_KEY, PAGE: PAGE, PRESETS: PRESETS,
    getState: getState, setPreset: setPreset, setSortCtrl: setSortCtrl, setPinStar: setPinStar, resetState: resetState,
    isStar: isStar, starIds: starIds, starCount: starCount, toggleStar: toggleStar, setStar: setStar, setStars: setStars, loadStars: loadStars, saveStars: saveStars,
    regionOf: regionOf, regionShort: regionShort,
    snapshot: snapshot, presetCounts: presetCounts, presetCountsOf: presetCountsOf, currentBase: currentBase,
    matchPreset: matchPreset, filterOrgs: filterOrgs, lvLabel: lvLabel,
    toolbarHtml: toolbarHtml, enhanceHtml: enhanceHtml, apply: apply, scheduleApply: scheduleApply,
    injectCss: injectCss, bind: bind, wrap: wrap, onClick: onClick
  };
  root.RW_PUBORG_UX288 = API;
  if (sim) try { sim.pubOrgUx288 = API; } catch (eS) { }
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
