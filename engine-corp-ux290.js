/* [B290→B295] 🏢 실기업 35개사 디렉터리 탐색 UX 경량 향상 — RW_CORP_UX290 b290-1.1.0
 *  [B295] UX 폴리시 3종:
 *      (1) 터치 타깃 통일 ≥32px — 프리셋 칩·정렬 토글 min-height 32px(padding 6px 10px · gap 6px, 현황판 .ov285-chip 규격) ·
 *          검색창 #ux290-q min-height 32px · 행 버튼(☆/🎭 내 라인/🏢 보기) min-height 32px · #hc281-sec 기업 카드 [🏢 35개사에서 보기] 칩 min-height 32px.
 *      (2) 프리셋 칩 카운트 = 현재 검색어(ux.q) 교집합 실시간 반영(예: '은행' 검색 → 전체 5) — presetCounts(s, snap, q) · sectionHtml/apply 공용. q 없으면 기존 전역 카운트 그대로.
 *      (3) 발견성 — 기본 접힘인 「🎭 내 라인 · 조직도」(#px219-card) 섹션:
 *          (a) 접힘 헤더 요약(.sec-s) 뒤에 ` · 🏢 35사` 힌트 DOM 부착(decorateSecHint — data-sec-sum/secSum 문자열은 그대로 두어 B289 호환)
 *          (b) 현황판 카드(#ov285-card) 헤더에 [🏢 35사 디렉터리 →] 점프 버튼(data-ov-jump="#corp-ux290-sec") — 탭 시 섹션 펼침·스크롤·플래시(RW_LINE_OVERVIEW.overviewHtml 런타임 래핑 · panelHtml 별칭 유지).
 *  - B288(공공기관 354곳 UX)의 짝꿍. 기존 app.js · engine-line-headcount.js · engine-public-orgs.js ·
 *    engine-line-career.js 를 **한 줄도 고치지 않고** 런타임 래핑(RW_PROXY_POL.panelHtml) + DOM 즉시 필터만으로 붙는다.
 *  - 커리어 「🎭 내 라인 · 조직도」 패널(#px219-card) 안, B281 TO 섹션(#hc281-sec) 바로 아래에
 *    접이식 디렉터리 「🏢 실기업 35개사 디렉터리」(#corp-ux290-sec)를 추가한다.
 *  - 실기업 35개사 = RW_LINE_CAREER.CORP_ENTS 8개 분야 풀 전체(대기업 23 · 중견 9 · 중소 3).
 *  - 원탭 프리셋 필터 칩(#corp-ux290): 전체 / ⭐ 즐겨찾기 / 👑·🔑 내 라인 장악 / 🟢 정원 여유 / 🏦 금융·대기업
 *      · ⭐ 즐겨찾기: localStorage['rw_corp_stars_b290_v1'] 전용(세이브 JSON 필드 0 · 비대화 0)
 *      · 👑·🔑 내 라인 장악: B282 RW_LINE_CONTROL.controlOfProf(decideStage) 기준 완전·실질 장악(영향력 제외)
 *      · 🟢 정원 여유: B281 RW_LINE_HEADCOUNT 정원표(profileOf·caps·shortName)로 본체 진입 직급
 *          (미취업 → Lv.1 신입 · 기업 재직자는 현 직급) 자리가 남은 회사만
 *      · 🏦 금융·대기업: 대기업·금융 트랙 중 금융 4개 분야(시중은행·증권사·보험사·자산운용사) 17개사
 *  - 정렬 토글 2종(조합 가능): 👑 장악순(full → substantial → influence → none) · ⭐ 즐겨찾기 먼저(핀 고정)
 *  - 회사 검색(회사명·분야·규모 — 예: '은행' '반도체' '중견') 입력 1줄.
 *  - 양방향 내 라인 빠른 이동:
 *      · 회사 행 [🎭 내 라인 N명] → 조직도에서 해당 회사에 있는 내 라인 노드를 펼쳐 스크롤·플래시
 *      · 회사 행 [🏢 보기] → 실제 기업 화면(lcOpenEntity, 기존 액션 재사용)
 *      · #hc281-sec 의 기업 TO 카드 [🏢 35개사에서 보기] → 디렉터리 해당 회사 행으로 스크롤·플래시
 *  - 성능: 회사 35곳 상태 스냅샷은 라인·본체 시그니처가 바뀔 때만 1회 재집계(캐시) → 웜 필터/정렬 < 2ms.
 *  - 돈 복사 0 · 세이브 필드 0 · 읽기 전용(순수 UI). 상태 변경은 localStorage 즐겨찾기와 메모리 UI 상태뿐.
 *  - 로드 순서: index.html engine-ach-b287.js 다음 · app.js 앞(스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b290-1.1.0';
  var sim = root.RW_SIM || null;
  if (root.RW_CORP_UX290 && root.RW_CORP_UX290.v === 290) return;

  var LS_KEY = 'rw_corp_stars_b290_v1';
  var TOTAL = 35;
  var FINANCE_CATS = { bank: 1, sec: 1, ins: 1, amc: 1 };

  var PRESETS = [
    { id: 'all', label: '전체', title: '실기업 35개사 전체(대기업·금융 8개 분야)' },
    { id: 'star', label: '⭐ 즐겨찾기', title: '즐겨찾기한 회사만' },
    { id: 'ctrl', label: '👑·🔑 내 라인 장악', title: '내 라인이 완전 장악·실질 장악한 회사만' },
    { id: 'free', label: '🟢 정원 여유', title: '본체가 들어갈 직급 자리가 남은 회사만' },
    { id: 'finance', label: '🏦 금융·대기업', title: '대기업·금융 트랙의 금융 4개 분야(은행·증권·보험·자산운용)만' }
  ];
  var PRESET_IDS = { all: 1, star: 1, ctrl: 1, free: 1, finance: 1 };

  /* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
  function LC() { return root.RW_LINE_CAREER || null; }
  function HC() { return root.RW_LINE_HEADCOUNT || null; }
  function RC() { return root.RW_LINE_CONTROL || null; }
  function PX() { return root.RW_PROXY_POL || null; }
  function STATE() { var sm = root.RW_SIM || null; return (sm && sm.state) || null; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function normQ(q) { return String(q == null ? '' : q).replace(/\s+/g, '').toLowerCase().slice(0, 30); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function normPreset(id) { id = String(id == null ? '' : id); return PRESET_IDS[id] ? id : 'all'; }
  function toast(msg) { try { var a = root.RW_APP; if (a && a.toast) a.toast(msg); } catch (e) { } }

  /* ─────────────────────────── 정적 카탈로그 (35개사 · 1회 캐시) ─────────────────────────── */
  var COS = [], CO_IDX = {}, CO_BYID = {}, _staticReady = false, _catFails = 0;
  function ensureStatic() {
    if (_staticReady) return true;
    var lc = LC(); if (!lc || !lc.CORP_ENTS || !lc.CORP_ENTS.length) return false;
    var hc = HC();
    var ents = lc.CORP_ENTS;
    for (var ci = 0; ci < ents.length; ci++) {
      var cat = ents[ci]; if (!cat || !cat.pool) continue;
      for (var j = 0; j < cat.pool.length; j++) {
        var it = cat.pool[j]; if (!it || !it.id) continue;
        var id = String(it.id);
        if (CO_IDX[id] != null) continue;
        var prof = null; try { prof = hc && hc.profileOf ? hc.profileOf('corp', id) : null; } catch (e1) { prof = null; }
        var catId = String(cat.id || ''), name = String(it.name || (prof && prof.name) || id);
        var tier = (prof && prof.cls) || (hc && hc.CORP_TIER && hc.CORP_TIER[catId]) || 'mid';
        var tierLabel = (prof && prof.clsLabel) || (tier === 'large' ? '대기업' : (tier === 'small' ? '중소기업' : '중견기업'));
        var catName = String(cat.name || catId), catIcon = String(cat.icon || '🏢');
        var fin = !!FINANCE_CATS[catId];
        var meta = normQ(name + ' ' + catName + ' ' + tierLabel + ' ' + (fin ? '금융' : '') + ' ' + id);
        var co = {
          id: id, idx: COS.length, name: name, cat: catId, catName: catName, catIcon: catIcon,
          tier: tier, tierLabel: tierLabel, finance: fin, meta: meta,
          prof: prof, caps: (prof && prof.caps) || {}, maxLevel: (prof && prof.maxLevel) || 5,
          ranks: (prof && prof.ranks) || (hc && hc.RANK_SHORT && hc.RANK_SHORT.corp) || { 1: '신입', 2: '대리/과장', 3: '팀장', 4: '임원', 5: 'CEO' }
        };
        CO_IDX[id] = co.idx; CO_BYID[id] = co; COS.push(co);
      }
    }
    TOTAL = COS.length;
    _staticReady = COS.length > 0;
    return _staticReady;
  }
  function rankOf(co, lv) { try { var r = co && co.ranks ? co.ranks[lv] : ''; return r || ('Lv.' + lv); } catch (e) { return 'Lv.' + lv; } }

  /* ─────────────────────────── UI 상태(메모리 전용 · 세이브 무관) ─────────────────────────── */
  var ux = { preset: 'all', sortCtrl: false, pinStar: false, q: '' };

  /* ─────────────────────────── 즐겨찾기 (localStorage 전용) ─────────────────────────── */
  var stars = {};
  function loadStars() {
    stars = {};
    try {
      if (!ensureStatic()) { /* 카탈로그 전이어도 localStorage 값은 유지 */ }
      var raw = root.localStorage ? root.localStorage.getItem(LS_KEY) : null;
      if (!raw) return 0;
      var arr = JSON.parse(raw);
      if (!arr || !arr.length) return 0;
      var n = 0;
      for (var i = 0; i < arr.length; i++) {
        var id = String(arr[i] == null ? '' : arr[i]);
        if (!id || stars[id]) continue;
        if (_staticReady && !CO_BYID[id]) continue;      /* 없는 회사 id 는 버림 */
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
    id = String(id == null ? '' : id); ensureStatic();
    if (!CO_BYID[id]) return false;
    if (stars[id]) delete stars[id]; else stars[id] = 1;
    saveStars();
    return !!stars[id];
  }
  function setStar(id, on) {
    id = String(id == null ? '' : id); ensureStatic();
    if (!CO_BYID[id]) return false;
    if (on) stars[id] = 1; else delete stars[id];
    saveStars();
    return !!stars[id];
  }
  function setStars(arr) {
    stars = {}; ensureStatic();
    if (arr && arr.length) for (var i = 0; i < arr.length; i++) {
      var id = String(arr[i] == null ? '' : arr[i]);
      if (id && (!_staticReady || CO_BYID[id])) stars[id] = 1;
    }
    saveStars(); return starIds();
  }

  /* ─────────────────────────── 내 라인 → 회사 노드 찾기 ─────────────────────────── */
  function findLineTarget(s, cid) {
    var best = null;
    try {
      cid = String(cid == null ? '' : cid);
      var pp = s && s.proxyPol; if (!pp || !pp.nodes || !cid) return null;
      var hc = HC();
      for (var uid in pp.nodes) {
        var n = pp.nodes[uid]; if (!n || !n.career) continue;
        var c = n.career; if (c.track !== 'corp') continue;
        var pid = '';
        try { var prof = hc && hc.profileOfCareer ? hc.profileOfCareer(s, c) : null; pid = prof ? String(prof.id) : ''; } catch (e1) { pid = ''; }
        if (!pid) pid = String(c.corpId || c.entity || '');
        if (pid !== cid) continue;
        var lv = Math.max(1, Math.floor(num(c.level, 1)));
        var d = Math.max(1, Math.floor(num(n.depth, 1)));
        var score = lv * 10 - d;
        if (!best || score > best.score || (score === best.score && String(uid) < String(best.uid))) {
          best = { uid: String(uid), name: String(n.name || ''), level: lv, depth: d, score: score };
        }
      }
    } catch (e) { best = null; }
    return best;
  }
  function seatCompanyId(s, seat) {
    try {
      if (!seat || seat.track !== 'corp') return null;
      var keys = [String(seat.id == null ? '' : seat.id)];
      var ks = seat.keys || []; for (var i = 0; i < ks.length; i++) if (keys.indexOf(String(ks[i])) < 0) keys.push(String(ks[i]));
      for (var j = 0; j < COS.length; j++) if (keys.indexOf(COS[j].id) >= 0) return COS[j].id;
      for (var k = 0; k < COS.length; k++) {
        var al = (COS[k].prof && COS[k].prof.aliases) || [];
        for (var m = 0; m < keys.length; m++) if (al.indexOf(keys[m]) >= 0) return COS[k].id;
      }
    } catch (e) { }
    return null;
  }

  /* ─────────────────────────── 상태 스냅샷(읽기 전용 · 시그니처 캐시) ─────────────────────────── */
  var _snap = null;
  function stateSig(s) {
    var out = ''; var pp = s && s.proxyPol;
    if (pp && pp.nodes) {
      for (var uid in pp.nodes) {
        var n = pp.nodes[uid]; if (!n || !n.career) continue;
        var c = n.career;
        if (c.track !== 'corp') continue;
        out += uid + ':' + c.track + ':' + (c.level || 1) + ':' + (c.corpId || c.entity || '') + ':' + (n.depth || 1) + ':' + (n.name || '') + ';';
      }
    }
    var p = s && s.player;
    if (p) {
      if (p.job) out += '|J:' + p.job.id + ':' + (p.job.companyId || '') + ':' + (p.job.rankIdx || 0) + ':' + (p.job.rankTrackId || '');
      out += '|T:' + Math.floor(num(s.clock, 0) / 1440) + ':' + (num(p.prisonUntil, 0) > num(s.clock, 0) ? 1 : 0);
    }
    return out;
  }
  function snapshot(s, force) {
    if (!ensureStatic()) return { sig: '', targetLv: 1, targetKind: 'new', selfCompany: '', byId: {}, counts: { all: 0, ctrl: 0, free: 0, finance: 0 } };
    var sig = stateSig(s);
    if (!force && _snap && _snap.sig === sig) return _snap;
    var hc = HC(), rc = RC();
    var snap = { sig: sig, targetLv: 1, targetKind: 'new', selfCompany: '', byId: {}, counts: { all: COS.length, ctrl: 0, free: 0, finance: 0 } };

    /* ① 내 라인 corp 노드를 회사 id·직급별로 한 번만 순회 */
    var use = {}, lineN = {}, bestBy = {};
    try {
      var pp = s && s.proxyPol;
      if (pp && pp.nodes) {
        for (var uid in pp.nodes) {
          var n = pp.nodes[uid]; if (!n || !n.career) continue;
          var c = n.career; if (c.track !== 'corp') continue;
          var prof = null; try { prof = hc && hc.profileOfCareer ? hc.profileOfCareer(s, c) : null; } catch (e1) { prof = null; }
          var pid = prof ? String(prof.id) : String(c.corpId || c.entity || '');
          if (!pid || !CO_BYID[pid]) continue;
          var lv = Math.max(1, Math.floor(num(c.level, 1)));
          var um = use[pid] || (use[pid] = {}); um[lv] = (um[lv] || 0) + 1;
          lineN[pid] = (lineN[pid] || 0) + 1;
          var d = Math.max(1, Math.floor(num(n.depth, 1))); var score = lv * 10 - d;
          var b = bestBy[pid];
          if (!b || score > b.score || (score === b.score && String(uid) < String(b.uid))) bestBy[pid] = { uid: String(uid), name: String(n.name || ''), level: lv, depth: d, score: score };
        }
      }
    } catch (e2) { }

    /* ② 본체 재직(p.job) → corp 좌석이면 targetLv = 현 직급, 아니면 신입(Lv.1) */
    var seat = null; try { seat = hc && hc.playerSeat ? hc.playerSeat(s) : null; } catch (e3) { seat = null; }
    var selfId = seatCompanyId(s, seat);
    if (selfId) {
      var slv = Math.max(1, Math.floor(num(seat.level, 1)));
      snap.targetKind = 'seat'; snap.targetLv = slv; snap.selfCompany = selfId;
      var um2 = use[selfId] || (use[selfId] = {}); um2[slv] = (um2[slv] || 0) + 1;
    }

    /* [B309] 수뇌부·중간간부 분류는 RC.roleOf(prof, Lv) 단일 소스 — 기업: 수뇌부=상무·전무·부사장·사장(Lv.6+) · 중간간부=부장·차장·과장(3~5) */
    var _roleOf = function (L) { try { if (rc && rc.roleOf && co.prof) return rc.roleOf(co.prof, L); } catch (eR) { } return (L >= ((rc && rc.TOP_MIN_LEVEL) || 4)) ? 'top' : (((rc && rc.MID_LEVELS) || { 2: 1, 3: 1 })[L] ? 'mid' : 'low'); };
    for (var i = 0; i < COS.length; i++) {
      var co = COS[i], caps = (hc && hc.capsOf && co.prof) ? hc.capsOf(s, co.prof) : co.caps, maxLv = co.maxLevel; /* [B302] 매출 연동 동적 정원 */
      var um3 = use[co.id];
      var top = { used: 0, cap: 0 }, mid = { used: 0, cap: 0 }, low = { used: 0, cap: 0 }, all = { used: 0, cap: 0 };
      for (var L = 1; L <= maxLv; L++) {
        var cap = num(caps[L], 0); if (cap <= 0) continue;
        var u = (um3 && num(um3[L], 0)) || 0;
        all.used += u; all.cap += cap;
        var _rl = _roleOf(L);
        if (_rl === 'top') { top.used += u; top.cap += cap; }
        else if (_rl === 'mid') { mid.used += u; mid.cap += cap; }
        else { low.used += u; low.cap += cap; }
      }
      top.pct = top.cap > 0 ? Math.round(top.used * 100 / top.cap) : 0;
      mid.pct = mid.cap > 0 ? Math.round(mid.used * 100 / mid.cap) : 0;
      low.pct = low.cap > 0 ? Math.round(low.used * 100 / low.cap) : 0;
      all.pct = all.cap > 0 ? Math.round(all.used * 100 / all.cap) : 0;
      var stage = 'none';
      if (rc && co.prof) {
        try {
          var ctl = rc.controlOfProf(s, co.prof, { top: top, mid: mid, low: low, all: all, maxLevel: maxLv });
          stage = (ctl && ctl.stage) || 'none';
        } catch (e4) { stage = 'none'; }
      }
      var rank = stage === 'full' ? 3 : (stage === 'substantial' ? 2 : (stage === 'influence' ? 1 : 0));
      var capT = num(caps[snap.targetLv], 0), usedT = (um3 && num(um3[snap.targetLv], 0)) || 0;
      var free = capT > 0 && usedT < capT;
      var b2 = bestBy[co.id] || null;
      snap.byId[co.id] = {
        free: free, open: Math.max(0, capT - usedT), used: usedT, cap: capT,
        stage: stage, rank: rank, top: top, mid: mid, low: low, all: all,
        members: lineN[co.id] || 0, self: (selfId === co.id), best: b2
      };
      if (rank >= 2) snap.counts.ctrl++;
      if (free) snap.counts.free++;
      if (co.finance) snap.counts.finance++;
    }
    _snap = snap;
    return snap;
  }

  /* ─────────────────────────── 필터·정렬 (순수 함수 · DOM 無) ─────────────────────────── */
  function matchPreset(id, preset, snap, starsArg) {
    if (!preset || preset === 'all') return true;
    var co = CO_BYID[id]; if (!co) return false;
    if (preset === 'star') return !!((starsArg || stars)[id]);
    if (preset === 'finance') return !!co.finance;
    var r = snap && snap.byId ? snap.byId[id] : null;
    if (!r) return false;
    if (preset === 'ctrl') return r.rank >= 2;
    if (preset === 'free') return !!r.free;
    return true;
  }
  function matchQ(co, q) { return !q || co.meta.indexOf(q) >= 0; }
  function cmpIds(snap, sortCtrl, pinStar) {
    return function (a, b) {
      if (pinStar) { var sa = stars[a] ? 1 : 0, sb = stars[b] ? 1 : 0; if (sa !== sb) return sb - sa; }
      if (sortCtrl) { var ra = (snap.byId[a] && snap.byId[a].rank) || 0, rb = (snap.byId[b] && snap.byId[b].rank) || 0; if (ra !== rb) return rb - ra; }
      return (CO_IDX[a] || 0) - (CO_IDX[b] || 0);
    };
  }
  function filterCos(s, opt) {
    opt = opt || {}; if (!ensureStatic()) return [];
    var snap = opt.snap || snapshot(s);
    var preset = normPreset(opt.preset != null ? opt.preset : ux.preset);
    var q = normQ(opt.q != null ? opt.q : ux.q);
    var sortCtrl = opt.sortCtrl != null ? !!opt.sortCtrl : ux.sortCtrl;
    var pinStar = opt.pinStar != null ? !!opt.pinStar : ux.pinStar;
    var out = [];
    for (var i = 0; i < COS.length; i++) {
      var co = COS[i];
      if (!matchQ(co, q)) continue;
      if (!matchPreset(co.id, preset, snap)) continue;
      out.push(co.id);
    }
    if (sortCtrl || pinStar) out.sort(cmpIds(snap, sortCtrl, pinStar));
    if (opt.limit != null) out = out.slice(0, opt.limit);
    return out;
  }
  /* [B295] 검색어(q)가 있으면 그 교집합 안에서 프리셋별 카운트(예: '은행' → 전체 5). q 가 없으면 기존 전역 카운트 그대로. */
  function presetCounts(s, snap, qArg) {
    snap = snap || snapshot(s);
    var q = normQ(qArg != null ? qArg : '');
    if (q) {
      var out = { all: 0, star: 0, ctrl: 0, free: 0, finance: 0 };
      for (var i = 0; i < COS.length; i++) {
        var co = COS[i];
        if (!matchQ(co, q)) continue;
        out.all++;
        if (stars[co.id]) out.star++;
        if (co.finance) out.finance++;
        if (matchPreset(co.id, 'ctrl', snap)) out.ctrl++;
        if (matchPreset(co.id, 'free', snap)) out.free++;
      }
      return out;
    }
    return { all: COS.length, star: starCount(), ctrl: snap.counts.ctrl, free: snap.counts.free, finance: snap.counts.finance };
  }
  function lvLabel(lv) {
    /* [B309] 9단계 직급명 라벨 — 업종 그룹별(일반·은행·금융) */
    var g = 'general'; try { if (hc && hc.profileOf) g = (hc.profileOf('corp', '') || {}).x || g; } catch (e0) { }
    var nm = { 1: '사원(Lv.1)', 2: '대리(Lv.2)', 3: '과장(Lv.3)', 4: '차장(Lv.4)', 5: '부장(Lv.5)', 6: '상무(Lv.6)', 7: '전무(Lv.7)', 8: '부사장(Lv.8)', 9: '대표이사/CEO(Lv.9)' };
    return nm[lv] || ('Lv.' + lv);
  }

  /* ─────────────────────────── CSS ─────────────────────────── */
  function injectCss() {
    try {
      if (typeof document === 'undefined' || !document.head) return;
      if (document.getElementById('ux290-css')) return;
      var st = document.createElement('style'); st.id = 'ux290-css';
      st.textContent =
        '.ux290-sec{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:5px 7px;margin:5px 0 6px;font-size:11px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}' +
        '.ux290-sec>summary{list-style:none;cursor:pointer;display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-weight:800;font-size:11.5px;min-width:0;overflow-wrap:anywhere}' +
        '.ux290-sec>summary::-webkit-details-marker{display:none}' +
        '.ux290-sec .tag{font-size:9.5px;padding:0 5px;height:auto;line-height:1.45;white-space:normal;max-width:100%}' +
        '.ux290-body{display:block;min-width:0;margin-top:4px}' +
        '.ux290-bar{margin:4px 0 5px;min-width:0;max-width:100%;box-sizing:border-box}' +
        '.ux290-row2{display:flex;flex-wrap:wrap;gap:6px;min-width:0;margin:0 0 4px}' +
        '.ux290-chip,.ux290-sort{display:inline-flex;align-items:center;justify-content:center;gap:3px;max-width:100%;height:auto;min-height:32px;min-width:0;padding:6px 10px;font-size:11px;font-weight:700;line-height:1.25;border-radius:99px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);color:var(--fg,#e5e7eb);white-space:nowrap;cursor:pointer;box-sizing:border-box}' +
        '.ux290-chip .ux290-n{font-size:10px;font-weight:800;color:var(--quiet,#9aa3b2);font-variant-numeric:tabular-nums}' +
        '.ux290-chip.on{background:var(--key,#eaf2fa);color:var(--on-key,#0b1420);border-color:transparent}' +
        '.ux290-chip.on .ux290-n{color:inherit;opacity:.72}' +
        '.ux290-chip[data-ux290-preset="star"].on{background:#fbbf24;color:#1a1200}' +
        '.ux290-chip[data-ux290-preset="ctrl"].on{background:#4ade80;color:#04210f}' +
        '.ux290-chip[data-ux290-preset="free"].on{background:#86efac;color:#04210f}' +
        '.ux290-chip[data-ux290-preset="finance"].on{background:#93c5fd;color:#08182e}' +
        '.ux290-sort{font-size:10.5px}' +
        '.ux290-sort.on{background:rgba(96,165,250,.18);border-color:#3b82f6;color:#bfdbfe}' +
        '.ux290-sort[data-ux290-sort="star"].on{background:rgba(251,191,36,.16);border-color:#7a5a1a;color:#fcd34d}' +
        '.ux290-q{display:block;width:100%;max-width:100%;box-sizing:border-box;height:auto;min-height:32px;padding:6px 8px;font-size:12px;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.04);color:var(--fg,#e5e7eb);margin:0 0 4px}' +
        '.ux290-info{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);margin:1px 0 0;overflow-wrap:anywhere;word-break:break-word}' +
        '.ux290-nofit{font-size:11px;line-height:1.35;color:#fbbf24;margin:4px 0 0;overflow-wrap:anywhere}' +
        '.ux290-nofit[hidden]{display:none}' +
        '.ux290-list{display:block;min-width:0;margin:0}' +
        '.ux290-list .ux290-row{align-items:flex-start;gap:6px;min-width:0;max-width:100%;box-sizing:border-box;padding:7px 8px;margin:0 0 5px}' +
        '.ux290-row .l{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;word-break:break-word}' +
        '.ux290-row .r{flex:0 0 84px;width:84px;max-width:84px;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:stretch;text-align:center}' +
        '.ux290-row .t{font-size:12.5px;font-weight:800;line-height:1.35;min-width:0;overflow-wrap:anywhere;word-break:break-word}' +
        '.ux290-row .tag{font-size:9.5px;padding:0 5px;height:auto;line-height:1.45;white-space:normal;max-width:100%;font-weight:700}' +
        '.ux290-l1,.ux290-l2,.ux290-l3{font-size:10.5px;line-height:1.45;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:2px 1px 0}' +
        '.ux290-l1{color:var(--fg,#e5e7eb)}' +
        '.ux290-closed{color:#ff8a8a}' +
        '.ux290-st{display:inline-block;max-width:100%;font-size:9.5px;font-weight:800;padding:0 4px;border-radius:6px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);line-height:1.5;white-space:normal}' +
        '.ux290-st.full{color:#fbbf24;border-color:#7a5a1a}' +
        '.ux290-st.substantial{color:#4ade80;border-color:#2f5d3a}' +
        '.ux290-st.influence{color:#facc15;border-color:#5a4a1a}' +
        '.ux290-st.none{color:var(--quiet,#9aa3b2);font-weight:600}' +
        '.ux290-row .r button{display:block;width:100%;box-sizing:border-box;height:auto;min-height:32px;padding:5px 4px;font-size:10.5px;font-weight:700;line-height:1.2;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.04);color:var(--fg,#e5e7eb);white-space:normal;word-break:keep-all;overflow-wrap:anywhere;cursor:pointer}' +
        '.ux290-row .r .ux290-star{font-size:14px;line-height:1.1;color:var(--quiet,#9aa3b2)}' +
        '.ux290-row .r .ux290-star.on{color:#fbbf24;border-color:#7a5a1a;background:rgba(251,191,36,.12)}' +
        '.ux290-row .r .ux290-jump{color:#93c5fd;border-color:#2b4a6f}' +
        '.ux290-row[data-ux290-starred="1"] .t{box-shadow:inset 2px 0 0 #fbbf24;padding-left:5px}' +
        '.ux290-flash{outline:2px solid #60a5fa;outline-offset:2px;border-radius:8px}' +
        '.px-card .chip.ux290-gotor{margin:2px 0 0 4px;height:auto;min-height:32px;padding:6px 10px;font-size:10.5px;line-height:1.3;white-space:normal;max-width:100%;vertical-align:middle}' +
        /* [B295] 발견성 — 현황판 헤더의 35사 디렉터리 점프 버튼 · 접힘 헤더 요약 뒤 힌트 */
        '.px-card .ov285-h .ov285-dirhint{display:inline-flex;align-items:center;justify-content:center;gap:3px;max-width:100%;height:auto;min-height:32px;min-width:0;box-sizing:border-box;margin:0;padding:6px 10px;font-size:10.5px;font-weight:800;line-height:1.3;border-radius:99px;border:1px solid #2b4a6f;background:rgba(96,165,250,.14);color:#93c5fd;white-space:nowrap;cursor:pointer;-webkit-appearance:none;appearance:none}' +
        '.ux290-secHint{font-weight:700;color:#93c5fd}' +
        'section.sec.ov285-alert:not(.open)>.sec-h .sec-s .ux290-secHint{color:inherit}';
      document.head.appendChild(st);
    } catch (e) { }
  }

  /* ─────────────────────────── HTML (서버사이드 문자열 주입) ─────────────────────────── */
  function starBtnHtml(id, on) {
    return '<button type="button" class="ux290-star' + (on ? ' on' : '') + '" data-ux290-star="' + esc(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (on ? '즐겨찾기 해제' : '즐겨찾기 추가') + '" title="' + (on ? '⭐ 즐겨찾기 해제' : '☆ 즐겨찾기') + '">' + (on ? '⭐' : '☆') + '</button>';
  }
  function controlText(rec, rc) {
    var stg = rec.stage || 'none';
    var badge = (rc && rc.STAGES && rc.STAGES[stg] && rc.STAGES[stg].badge) || (stg === 'full' ? '👑 완전 장악' : stg === 'substantial' ? '🔑 실질 장악' : stg === 'influence' ? '🟡 영향력' : '미장악');
    var h = '<span class="ux290-st ' + esc(stg) + '" data-ux290-badge="' + esc(stg) + '">' + esc(badge) + '</span>';
    if (rc) {
      h += ' · 📊 회사 장악률 · 수뇌부 ' + rec.top.used + '/' + rec.top.cap + '(' + rec.top.pct + '%) · 중간간부 ' + rec.mid.used + '/' + rec.mid.cap + '(' + rec.mid.pct + '%) · 전체 ' + rec.all.used + '/' + rec.all.cap + '(' + rec.all.pct + '%)';
    } else {
      h += ' · 📊 회사 장악률';
    }
    return h;
  }
  function rowHtml(s, snap, co, show) {
    var rec = snap.byId[co.id] || { free: false, open: 0, used: 0, cap: 0, stage: 'none', rank: 0, top: { used: 0, cap: 0, pct: 0 }, mid: { used: 0, cap: 0, pct: 0 }, all: { used: 0, cap: 0, pct: 0 }, members: 0, self: false, best: null };
    var rc = RC();
    var on = !!stars[co.id];
    var lv = snap.targetLv; var nm = rankOf(co, lv);
    var l1;
    if (rec.free) l1 = '<div class="ux290-l1" data-ux290-head="1"><b>🟢 ' + esc(nm) + ' ' + rec.used + '/' + rec.cap + '</b> · 여유 ' + rec.open + '석</div>';
    else if (rec.cap > 0 && rec.used > rec.cap) l1 = '<div class="ux290-l1" data-ux290-head="1" data-ux290-over="1"><b class="ux290-closed">🔴 정원 초과 — ' + esc(nm) + ' ' + rec.used + '/' + rec.cap + ' · 신규 충원 중단</b></div>'; /* [B302] 매출 감소로 정원 축소 — 기존 인원 유지 */
    else l1 = '<div class="ux290-l1" data-ux290-head="1"><b class="ux290-closed">🔴 정원 마감 — ' + esc(nm) + ' ' + rec.used + '/' + rec.cap + '</b></div>';
    var l2 = '<div class="ux290-l2" data-ux290-ctl="1">' + controlText(rec, rc) + '</div>';
    var l3;
    if (rec.members > 0) {
      var b = rec.best;
      l3 = '<div class="ux290-l3" data-ux290-line="1">🎭 내 라인 ' + rec.members + '명 — ' + esc(b ? (b.depth + '차 ' + b.name + ' ' + rankOf(co, b.level) + ' Lv.' + b.level) : '소속') + (rec.members > 1 ? (' 외 ' + (rec.members - 1) + '명') : '') + '</div>';
    } else l3 = '<div class="ux290-l3" data-ux290-line="1">🎭 내 라인 없음</div>';
    var r = '<div class="r">' + starBtnHtml(co.id, on);
    if (rec.members > 0) r += '<button type="button" class="ux290-jump" data-ux290-jump="' + esc(co.id) + '" title="조직도에서 이 회사 내 라인 노드로 이동">🎭 내 라인 ' + rec.members + '명</button>';
    r += '<button type="button" class="ux290-open" data-a="lcOpenEntity" data-track="corp" data-kind="company" data-id="' + esc(co.id) + '" title="' + esc(co.name) + ' 실제 기업 화면 열기">🏢 보기</button></div>';
    return '<div class="item ux290-row" data-ux290-co="' + esc(co.id) + '" data-ux290-cat="' + esc(co.cat) + '" data-ux290-tier="' + esc(co.tier) + '" data-ux290-fin="' + (co.finance ? 1 : 0) + '" data-ux290-stage="' + esc(rec.stage) + '" data-ux290-rank="' + rec.rank + '" data-ux290-free="' + (rec.free ? 1 : 0) + '" data-ux290-members="' + rec.members + '" data-ux290-starred="' + (on ? 1 : 0) + '"' + (show ? '' : ' style="display:none"') + '>' +
      '<div class="l"><div class="t">' + esc(co.name) + ' <span class="tag">' + esc(co.catIcon + ' ' + co.catName) + '</span> <span class="tag">' + esc(co.tierLabel) + '</span></div>' + l1 + l2 + l3 + '</div>' + r + '</div>';
  }
  function barHtml(s, snap, c, cur, matches, shown) {
    var h = '<div class="ux290-bar" id="corp-ux290" data-ux290-cur="' + esc(cur) + '" data-ux290-sort-ctrl="' + (ux.sortCtrl ? 1 : 0) + '" data-ux290-pin-star="' + (ux.pinStar ? 1 : 0) + '" data-ux290-q="' + esc(ux.q || '') + '" data-ux290-matches="' + matches + '" data-ux290-shown="' + shown + '" data-ux290-target-lv="' + snap.targetLv + '">';
    h += '<div class="ux290-row2 ux290-presets" role="group" aria-label="실기업 빠른 필터 프리셋">';
    for (var i = 0; i < PRESETS.length; i++) {
      var pr = PRESETS[i]; var on = (pr.id === cur);
      h += '<button type="button" class="ux290-chip' + (on ? ' on' : '') + '" data-ux290-preset="' + esc(pr.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(pr.title) + '">' + esc(pr.label) + ' <span class="ux290-n" data-ux290-cnt="' + esc(pr.id) + '">' + (c[pr.id] || 0) + '</span></button>';
    }
    h += '</div>';
    h += '<div class="ux290-row2 ux290-sorts" role="group" aria-label="실기업 정렬">';
    h += '<button type="button" class="ux290-sort' + (ux.sortCtrl ? ' on' : '') + '" data-ux290-sort="ctrl" aria-pressed="' + (ux.sortCtrl ? 'true' : 'false') + '" title="완전 장악 → 실질 장악 → 영향력 순으로 정렬">👑 장악순</button>';
    h += '<button type="button" class="ux290-sort' + (ux.pinStar ? ' on' : '') + '" data-ux290-sort="star" aria-pressed="' + (ux.pinStar ? 'true' : 'false') + '" title="즐겨찾기 회사를 맨 위에 핀 고정">⭐ 즐겨찾기 먼저</button>';
    h += '</div>';
    h += '<input type="search" class="ux290-q" id="ux290-q" data-ux290-q="1" autocomplete="off" placeholder="회사·분야 검색 (예: 은행 · 반도체 · 중견)" value="' + esc(ux.q || '') + '" aria-label="실기업 검색">';
    h += '<div class="ux290-info" id="ux290-info" data-ux290-info="1">🟢 정원 기준 ' + esc(snap.targetKind === 'seat' ? ('내 현 직급 ' + lvLabel(snap.targetLv)) : '신입(Lv.1) 자리') + ' · 📊 회사 장악률: 실질=수뇌부 과반 · 완전=+중간간부 70%↑ · ⭐ 즐겨찾기는 이 기기에만 저장</div>';
    h += '<div class="ux290-nofit" id="ux290-nofit" data-ux290-nofit="1"' + (matches === 0 ? '' : ' hidden') + '>선택한 프리셋·검색에 맞는 회사가 없습니다 — [전체]를 눌러 35개사를 모두 보세요.</div>';
    h += '</div>';
    return h;
  }
  function sectionHtml(s) {
    try {
      if (!ensureStatic()) return '';
      snap0(s);
      var snap = snapshot(s);
      var c = presetCounts(s, snap, ux.q); var cur = normPreset(ux.preset);
      var vis = filterCos(s, { snap: snap });
      var visSet = {}; for (var v = 0; v < vis.length; v++) visSet[vis[v]] = 1;
      var order = []; for (var i = 0; i < COS.length; i++) order.push(COS[i].id);
      if (ux.sortCtrl || ux.pinStar) order.sort(cmpIds(snap, ux.sortCtrl, ux.pinStar));
      var cntTxt = '표시 ' + vis.length + ' / ' + vis.length + '개사 (전체 ' + COS.length + '개사)';
      var h = '<details class="ux290-sec" id="corp-ux290-sec" data-ux290-sec="1" open>';
      h += '<summary class="ux290-sum" id="corp-ux290-sum" data-ux290-sum="1"><span>🏢 실기업 35개사 디렉터리</span><span class="tag" id="ux290-count" data-ux290-count="1">' + esc(cntTxt) + '</span></summary>';
      h += '<div class="ux290-body">' + barHtml(s, snap, c, cur, vis.length, vis.length);
      h += '<div class="ux290-list" id="corp-ux290-list" data-ux290-list="1">';
      for (var k = 0; k < order.length; k++) h += rowHtml(s, snap, CO_BYID[order[k]], !!visSet[order[k]]);
      h += '</div></div></details>';
      return h;
    } catch (e) { return ''; }
  }
  function snap0(s) { try { snapshot(s); } catch (e) { } }

  function insertBeforeCardClose(html, sec) {
    var i = html.indexOf('id="px219-card"'); if (i < 0) return html;
    var start = html.lastIndexOf('<div', i);
    var re = /<\/?div\b[^>]*>/g; re.lastIndex = start; var depth = 0, m, end = -1;
    while ((m = re.exec(html))) {
      if (m[0].indexOf('</div') === 0) { depth--; if (depth === 0) { end = m.index; break; } }
      else depth++;
    }
    if (end < 0) return html;
    return html.slice(0, end) + sec + html.slice(end);
  }
  function injectGotor(html) {
    try {
      if (!html || html.indexOf('data-hc-org="corp:') < 0) return html;
      /* [B305] 삽입 지점을 모아 한 번에 join — 150KB HTML을 기업 수만큼 재복사하던 O(n²) 제거 */
      var parts = [], pos = 0, from = 0, guard = 0;
      while (guard++ < 60) {
        var i = html.indexOf('data-hc-org="corp:', from); if (i < 0) break;
        var q0 = i + 'data-hc-org="corp:'.length;
        var q1 = html.indexOf('"', q0); if (q1 < 0) break;
        var id = html.slice(q0, q1);
        var hh = html.indexOf('<div class="hc-org-h">', q1); if (hh < 0) break;
        var ce = html.indexOf('</div>', hh); if (ce < 0) break;
        if (html.slice(hh, ce).indexOf('data-ux290-gotor') < 0 && ce >= pos) {
          var co = CO_BYID[id];
          var btn = '<button type="button" class="chip sm ux290-gotor" data-ux290-gotor="' + esc(id) + '" title="' + esc('실기업 35개사 디렉터리에서 ' + (co ? co.name : id) + ' 행으로 이동') + '">🏢 35개사에서 보기</button>';
          parts.push(html.slice(pos, ce)); parts.push(btn); pos = ce;
        }
        from = ce;
      }
      if (!parts.length) return html;
      parts.push(html.slice(pos));
      return parts.join('');
    } catch (e) { return html; }
  }
  function enhancePanel(s, html) {
    try {
      if (!html || typeof html !== 'string') return html;
      if (html.indexOf('id="px219-card"') < 0) return html;
      if (!s || !s.player) return html;
      if (html.indexOf('id="corp-ux290-sec"') < 0) {
        var sec = sectionHtml(s);
        if (sec) {
          var anchor = html.indexOf('id="hc281-sec"');
          var placed = false;
          if (anchor >= 0) {
            var close = html.indexOf('</details>', anchor);
            if (close >= 0) { html = html.slice(0, close + 10) + sec + html.slice(close + 10); placed = true; }
          }
          if (!placed) html = insertBeforeCardClose(html, sec);
        }
      }
      html = injectGotor(html);
      scheduleDecorate();
      return html;
    } catch (e) { return html; }
  }

  /* ─────────────────────────── [B295] 발견성 — 35사 디렉터리 힌트(접힘 헤더 · 현황판) ─────────────────────────── */
  function dirTotal() { try { ensureStatic(); return COS.length || TOTAL; } catch (e) { return TOTAL; } }
  /* 현황판 카드(#ov285-card) 헤더에 [🏢 35사 디렉터리 →] 점프 버튼 주입.
   *  data-ov-jump 는 RW_LINE_OVERVIEW 클릭 위임(jumpTo)이 처리 → #corp-ux290-sec 펼침·스크롤·플래시. */
  function injectDirHint(html) {
    try {
      if (!html || typeof html !== 'string' || html.indexOf('id="ov285-card"') < 0) return html;
      if (html.indexOf('data-ux290-dirhint') >= 0) return html;
      var hi = html.indexOf('class="ov285-h"'); if (hi < 0) return html;
      var gt = html.indexOf('>', hi); if (gt < 0) return html;
      var he = html.indexOf('</div>', gt); if (he < 0) return html;
      var n = dirTotal();
      var btn = '<button type="button" class="ov285-dirhint" data-ux290-dirhint="1" data-ov-jump="#corp-ux290-sec" data-ov-focus="#corp-ux290-sum" title="' + esc('실기업 ' + n + '개사 디렉터리로 이동') + '" aria-label="' + esc('실기업 ' + n + '개사 디렉터리로 이동') + '">🏢 ' + n + '사 디렉터리 →</button>';
      return html.slice(0, he) + btn + html.slice(he);
    } catch (e) { return html; }
  }
  /* 접힘 섹션 헤더 요약(.sec-s) 뒤에 ` · 🏢 35사` 부착 (data-sec-sum 문자열은 그대로 — B289 호환).
   *  매 렌더마다 1회만(멱등) · #px219-card 가 있는 section.sec 의 헤더를 찾는다. */
  function decorateSecHint() {
    try {
      if (typeof document === 'undefined' || !document.getElementById) return false;
      var card = document.getElementById('px219-card'); if (!card || !card.closest) return false;
      var sec = card.closest('section.sec'); if (!sec || !sec.querySelector) return false;
      var sumEl = sec.querySelector('.sec-h .sec-s'); if (!sumEl) return false;
      if (sumEl.querySelector && sumEl.querySelector('[data-ux290-hint]')) return true;
      var n = dirTotal();
      var sp = document.createElement('span');
      sp.setAttribute('data-ux290-hint', '1');
      sp.className = 'ux290-secHint';
      sp.textContent = ' · 🏢 ' + n + '사';
      sumEl.appendChild(sp);
      return true;
    } catch (e) { return false; }
  }
  var _decorTimer = null;
  function scheduleDecorate() {
    try {
      if (typeof document === 'undefined' || !document.getElementById) return;
      if (_decorTimer != null) return;
      _decorTimer = setTimeout(function () { _decorTimer = null; try { decorateSecHint(); } catch (e) { } }, 0);
    } catch (e) { }
  }

  /* ─────────────────────────── DOM 즉시 필터·정렬 ─────────────────────────── */
  function apply() {
    if (typeof document === 'undefined' || !document.getElementById) return null;
    var listEl = document.getElementById('corp-ux290-list'); if (!listEl) return null;
    var bar = document.getElementById('corp-ux290'); if (!bar) return null;
    if (!ensureStatic()) return null;
    var s = STATE(); var snap = snapshot(s);
    var cur = normPreset(ux.preset), q = normQ(ux.q);
    var cmp = cmpIds(snap, ux.sortCtrl, ux.pinStar);

    var rows = [], ch = listEl.children;
    for (var i = 0; i < ch.length; i++) if (ch[i].getAttribute && ch[i].getAttribute('data-ux290-co')) rows.push(ch[i]);

    /* ① 정렬: 원하는 순서(핀·장악순·카탈로그순)로 재배치 (변경 시에만 DOM 이동) */
    var want = rows.slice().sort(function (a, b) { return cmp(a.getAttribute('data-ux290-co'), b.getAttribute('data-ux290-co')); });
    var same = true;
    for (var o = 0; o < rows.length; o++) if (listEl.children[o] !== want[o]) { same = false; break; }
    if (!same) {
      var frag = document.createDocumentFragment();
      for (var k = 0; k < want.length; k++) frag.appendChild(want[k]);
      listEl.appendChild(frag);
    }

    /* ② 매칭(프리셋 + 검색) → 표시/숨김 · 별 버튼 동기화 */
    var matches = 0, shown = 0;
    for (var r = 0; r < want.length; r++) {
      var row = want[r], id = row.getAttribute('data-ux290-co');
      var co = CO_BYID[id];
      var hit = !!co && matchQ(co, q) && matchPreset(id, cur, snap);
      if (hit) { matches++; shown++; row.style.display = ''; } else row.style.display = 'none';
      var on = !!stars[id];
      if (row.__ux290Star !== on) {
        var sb = row.__ux290StarEl;
        if (!sb) { sb = row.querySelector ? row.querySelector('.ux290-star') : null; row.__ux290StarEl = sb; }
        if (sb) {
          sb.textContent = on ? '⭐' : '☆';
          if (sb.classList) { if (on) sb.classList.add('on'); else sb.classList.remove('on'); }
          sb.setAttribute('aria-pressed', on ? 'true' : 'false');
          sb.setAttribute('aria-label', on ? '즐겨찾기 해제' : '즐겨찾기 추가');
          sb.setAttribute('title', on ? '⭐ 즐겨찾기 해제' : '☆ 즐겨찾기');
        }
        row.setAttribute('data-ux290-starred', on ? '1' : '0');
        row.__ux290Star = on;
      }
    }

    /* ③ 카운트·칩·정렬 버튼·nofit 갱신 */
    var cnt = document.getElementById('ux290-count');
    if (cnt) cnt.textContent = '표시 ' + shown + ' / ' + matches + '개사 (전체 ' + COS.length + '개사)';
    bar.setAttribute('data-ux290-cur', cur);
    bar.setAttribute('data-ux290-sort-ctrl', ux.sortCtrl ? '1' : '0');
    bar.setAttribute('data-ux290-pin-star', ux.pinStar ? '1' : '0');
    bar.setAttribute('data-ux290-q', ux.q || '');
    bar.setAttribute('data-ux290-shown', String(shown));
    bar.setAttribute('data-ux290-matches', String(matches));
    var c = presetCounts(s, snap, q);
    var pbs = bar.querySelectorAll('[data-ux290-preset]');
    for (var a = 0; a < pbs.length; a++) {
      var pid = pbs[a].getAttribute('data-ux290-preset'); var pon = (pid === cur);
      if (pon) pbs[a].classList.add('on'); else pbs[a].classList.remove('on');
      pbs[a].setAttribute('aria-pressed', pon ? 'true' : 'false');
      var ne = pbs[a].querySelector('.ux290-n'); if (ne) ne.textContent = String(c[pid] || 0);
    }
    var sbs = bar.querySelectorAll('[data-ux290-sort]');
    for (var b = 0; b < sbs.length; b++) {
      var sk = sbs[b].getAttribute('data-ux290-sort');
      var son = (sk === 'ctrl') ? ux.sortCtrl : ux.pinStar;
      if (son) sbs[b].classList.add('on'); else sbs[b].classList.remove('on');
      sbs[b].setAttribute('aria-pressed', son ? 'true' : 'false');
    }
    var nf = document.getElementById('ux290-nofit');
    if (nf) { if (matches === 0) { nf.removeAttribute('hidden'); if (nf.style) nf.style.display = ''; } else { nf.setAttribute('hidden', ''); if (nf.style) nf.style.display = 'none'; } }
    return { shown: shown, matches: matches, total: COS.length, preset: cur };
  }
  var _applyTimer = null;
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
  function setQ(q) { ux.q = String(q == null ? '' : q).slice(0, 30); return ux.q; }
  function getState() { return { preset: ux.preset, sortCtrl: ux.sortCtrl, pinStar: ux.pinStar, q: ux.q }; }
  function resetState() { ux.preset = 'all'; ux.sortCtrl = false; ux.pinStar = false; ux.q = ''; }

  /* ─────────────────────────── 양방향 내 라인 빠른 이동 ─────────────────────────── */
  function expandAncestors(sel) {
    try {
      var el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return null;
      var cur = el, g = 0;
      while (cur && cur.nodeType === 1 && g++ < 28) { if (cur.tagName === 'DETAILS' && !cur.open) { try { cur.open = true; } catch (e1) { } } cur = cur.parentElement; }
      return el;
    } catch (e) { return null; }
  }
  function flashEl(el) {
    try {
      if (!el || !el.classList) return;
      el.classList.add('ux290-flash');
      setTimeout(function () { try { el.classList.remove('ux290-flash'); } catch (e) { } }, 1400);
    } catch (e) { }
  }
  function scrollFlash(el) {
    try { if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e1) { try { if (el && el.scrollIntoView) el.scrollIntoView(); } catch (e2) { } }
    flashEl(el);
  }
  /* 회사 행 [🎭 내 라인 N명] → 조직도에서 그 회사 노드를 펼쳐 스크롤·플래시 */
  function jumpToLine(cid) {
    try {
      if (typeof document === 'undefined' || !document.querySelector) return false;
      cid = String(cid == null ? '' : cid);
      var s = STATE(); var tgt = findLineTarget(s, cid);
      if (!tgt) { toast('이 회사에 내 라인이 없습니다'); return false; }
      var lc = LC(); var ui = null; try { ui = lc && lc.uiState ? lc.uiState(s) : null; } catch (e0) { ui = null; }
      if (ui) {
        ui.mode = 'tree'; if (!ui.expand || typeof ui.expand !== 'object') ui.expand = {};
        var pp = s && s.proxyPol; var curUid = tgt.uid, guard = 0;
        while (curUid && pp && pp.nodes && pp.nodes[curUid] && guard++ < 12) {
          ui.expand[curUid] = 1;
          var par = pp.nodes[curUid].parentUid; if (!par || par === curUid) break; curUid = par;
        }
      }
      var app = root.RW_APP;
      if (app && app.renderScreen) { try { app.renderScreen(); } catch (e1) { return false; } }
      var co = CO_BYID[cid];
      toast('🎭 ' + (co ? co.name : cid) + ' 내 라인 — ' + tgt.depth + '차 ' + tgt.name + ' ' + rankOf(co, tgt.level) + ' Lv.' + tgt.level + ' 로 이동');
      setTimeout(function () {
        try {
          var found = null;
          var nodes = document.querySelectorAll('#px219-card [data-lc-tn]');
          for (var i = 0; i < nodes.length; i++) if (nodes[i].getAttribute('data-lc-tn') === tgt.uid) { found = nodes[i]; break; }
          if (!found) { var alt = document.querySelector('#hc281-sec .hc-org[data-hc-org="corp:' + cid + '"]'); if (alt) found = alt; }
          if (found) { expandAncestors(found); scrollFlash(found); }
        } catch (e2) { }
      }, 70);
      return true;
    } catch (e) { return false; }
  }
  /* #hc281-sec 기업 TO 카드 [🏢 35개사에서 보기] → 디렉터리 해당 회사 행으로 스크롤·플래시 */
  function jumpToCorp(cid) {
    try {
      cid = String(cid == null ? '' : cid);
      if (!CO_BYID[cid]) return false;
      ux.preset = 'all'; ux.q = '';
      var sec = document.getElementById('corp-ux290-sec'); if (sec) { try { sec.open = true; } catch (e0) { } }
      var qEl = document.getElementById('ux290-q'); if (qEl && qEl.value !== ux.q) { try { qEl.value = ''; } catch (e1) { } }
      apply();
      var row = null; var rows = document.querySelectorAll('#corp-ux290-list [data-ux290-co]');
      for (var i = 0; i < rows.length; i++) if (rows[i].getAttribute('data-ux290-co') === cid) { row = rows[i]; break; }
      if (!row) return false;
      scrollFlash(row);
      return true;
    } catch (e) { return false; }
  }

  /* ─────────────────────────── 클릭·입력 위임 ─────────────────────────── */
  function onClick(ev) {
    try {
      var t = ev && ev.target; if (!t || !t.closest) return;
      var pb = t.closest('[data-ux290-preset]');
      if (pb) { if (ev.preventDefault) ev.preventDefault(); setPreset(pb.getAttribute('data-ux290-preset')); apply(); return; }
      var sb = t.closest('[data-ux290-sort]');
      if (sb) {
        if (ev.preventDefault) ev.preventDefault();
        var sk = sb.getAttribute('data-ux290-sort');
        if (sk === 'ctrl') ux.sortCtrl = !ux.sortCtrl;
        else if (sk === 'star') ux.pinStar = !ux.pinStar;
        apply(); return;
      }
      var st = t.closest('[data-ux290-star]');
      if (st) { if (ev.preventDefault) ev.preventDefault(); if (ev.stopPropagation) ev.stopPropagation(); toggleStar(st.getAttribute('data-ux290-star')); apply(); return; }
      var jp = t.closest('[data-ux290-jump]');
      if (jp) { if (ev.preventDefault) ev.preventDefault(); jumpToLine(jp.getAttribute('data-ux290-jump')); return; }
      var gt = t.closest('[data-ux290-gotor]');
      if (gt) { if (ev.preventDefault) ev.preventDefault(); jumpToCorp(gt.getAttribute('data-ux290-gotor')); return; }
    } catch (e) { }
  }
  function onInput(ev) {
    try {
      var t = ev && ev.target; if (!t || !t.getAttribute) return;
      if (t.getAttribute('data-ux290-q') == null) return;
      ux.q = String(t.value || ''); apply();
    } catch (e) { }
  }
  var _bound = false;
  function bind() {
    if (_bound) return;
    if (typeof document === 'undefined' || !document.addEventListener) return;
    _bound = true;
    document.addEventListener('click', onClick, false);
    document.addEventListener('input', onInput, false);
  }

  /* ─────────────────────────── 기존 API 런타임 래핑(파일 무수정) ─────────────────────────── */
  function wrap() {
    var px = PX(); if (!px || px.__corp290) return false;
    try { Object.defineProperty(px, '__corp290', { value: true, enumerable: false }); } catch (e) { px.__corp290 = true; }
    if (typeof px.panelHtml === 'function') {
      var oP = px.panelHtml;
      px.panelHtml = function (s, p) {
        var h = oP.apply(this, arguments);
        try { h = enhancePanel(s || STATE(), h); } catch (e1) { }
        return h;
      };
    }
    /* [B295] 현황판 카드 헤더에 35사 디렉터리 점프 버튼 — overviewHtml 래핑(panelHtml 별칭 동일 참조 유지) */
    var ov = root.RW_LINE_OVERVIEW;
    if (ov && typeof ov.overviewHtml === 'function' && !ov.__dirHint295) {
      try { Object.defineProperty(ov, '__dirHint295', { value: true, enumerable: false }); } catch (eH) { ov.__dirHint295 = true; }
      var oO = ov.overviewHtml;
      var wO = function (s, p) {
        var h = oO.apply(this, arguments);
        try { h = injectDirHint(h); } catch (e2) { }
        return h;
      };
      ov.overviewHtml = wO;
      if (ov.panelHtml === oO) ov.panelHtml = wO;
    }
    return true;
  }

  /* ─────────────────────────── 초기화 ─────────────────────────── */
  injectCss();
  loadStars();
  wrap();
  if (typeof document !== 'undefined' && document.addEventListener) {
    bind();
    try { document.addEventListener('DOMContentLoaded', function () { try { bind(); loadStars(); scheduleApply(); scheduleDecorate(); } catch (e) { } }, { once: true }); } catch (eD) { }
  }

  /* ─────────────────────────── API 노출 ─────────────────────────── */
  var API = {
    v: 290, VERSION: VERSION, LS_KEY: LS_KEY, FINANCE_CATS: FINANCE_CATS, PRESETS: PRESETS,
    getState: getState, setPreset: setPreset, setSortCtrl: setSortCtrl, setPinStar: setPinStar, setQ: setQ, resetState: resetState,
    isStar: isStar, starIds: starIds, starCount: starCount, toggleStar: toggleStar, setStar: setStar, setStars: setStars, loadStars: loadStars, saveStars: saveStars,
    companies: function () { ensureStatic(); return COS.slice(); }, companyById: function (id) { ensureStatic(); return CO_BYID[String(id)] || null; }, total: function () { ensureStatic(); return COS.length; },
    snapshot: snapshot, presetCounts: presetCounts, matchPreset: matchPreset, filterCos: filterCos, lvLabel: lvLabel,
    findLineTarget: findLineTarget, seatCompanyId: seatCompanyId,
    sectionHtml: sectionHtml, enhancePanel: enhancePanel, barHtml: barHtml, rowHtml: rowHtml, injectGotor: injectGotor,
    injectDirHint: injectDirHint, decorateSecHint: decorateSecHint, scheduleDecorate: scheduleDecorate, dirTotal: dirTotal,
    apply: apply, scheduleApply: scheduleApply, jumpToLine: jumpToLine, jumpToCorp: jumpToCorp,
    injectCss: injectCss, bind: bind, wrap: wrap, onClick: onClick, onInput: onInput
  };
  root.RW_CORP_UX290 = API;
  if (sim) try { sim.corpUx290 = API; } catch (eS) { }
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
