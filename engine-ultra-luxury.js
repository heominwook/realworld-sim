/* ===== [B225] VVIP 초고가 사치품 심화 — 슈퍼요트 · 프라이빗 제트 · 빈티지 와인/위스키 · 파인 아트/골동품 · VVIP 프라이빗 클럽 =====
 * 독립 모듈(신규 파일 engine-ultra-luxury.js) — engine-sim.js 5MiB 한도 절약 + 다른 배치와 충돌 최소화.
 *  - 상태: s.ultraLux (v225). 구세이브에는 없음 → ensure() 가 lazy 초기화(기존 세이브 오류 0).
 *  - 5대 카테고리: yacht(🛥️) · jet(✈️) · wine(🍷) · art(🖼️) · club(🏌️) — 명품 4종(시계·가방·주얼리·리미티드) · 일반 차량과 중복 0.
 *  - 모든 가격·유지비·연회비·감정비·수수료 priceOf(s, ...) 물가연동(×π).
 *  - 월간 유지비 자동 차감(매월): 요트 계류비·승무원 / 전용기 격납고·조종사 / 와인 셀러 보관·보험 / 아트 보관·보험 / 클럽 연회비.
 *       현금 부족 → 연체(a.missed, a.arrears)·경고 3회 → 압류·강제 매각.
 *  - 돈복사 차단: 즉시 매입→매각/경매 시 감가(요트·전용기 22% 즉시) + 수수료(8~15%) → Δcash ≤ 0 보장.
 *       와인 90일·아트 90일·클럽 180일 최소 보유 뒤에만 숙성·트렌드 상승(해시 결정론) 적용.
 *  - 순자산·상속: 감정가 기준 netWorth/assetBreakdown 합산(엔진 앵커 5곳 · sim._int.ul* 훅).
 *       한정승인·상속포기(applySuccessionAcceptance) 시 ulOnRenounce 로 전량 소멸.
 *  - 전용기: travelOptionsFor 에 '내 전용기' 옵션(시간·피로 단축) + 전용기 품격 버프.
 *  - UI: app.js ultraLuxCardHtml → 생활 탭 '🍾 VVIP 사치품 · 자산' 카드(5카테고리 탭 · 보유 목록 · 매입/관리/처분).
 *  - dailyBus 'ultraLuxuryB225' 등록(priority 66) → 매일 tick, 월 바뀜 감지 시 월 유지비.
 *  - 노출: window.RW_ULTRA_LUX = API; sim.ultraLux = API;
 */
(function (root) {
  'use strict';
  var sim = root.RW_SIM, L = root.RW_LIFE;
  if (!sim || !L) return;
  if (root.RW_ULTRA_LUX && root.RW_ULTRA_LUX.v === 225) return; /* 중복 로드 방지(멱등) */

  var DAY = 1440, YEAR = 365.2425 * DAY;
  var VERSION = 'b225-1.0.0';
  var CATS = ['yacht', 'jet', 'wine', 'art', 'club'];
  var CAT_META = {
    yacht: {id: 'yacht', name: '슈퍼요트', icon: '🛥️', label: '🛥️ 요트', short: '요트'},
    jet: {id: 'jet', name: '전용기', icon: '✈️', label: '✈️ 전용기', short: '전용기'},
    wine: {id: 'wine', name: '빈티지 와인·위스키', icon: '🍷', label: '🍷 와인', short: '와인'},
    art: {id: 'art', name: '파인 아트·골동품', icon: '🖼️', label: '🖼️ 아트', short: '아트'},
    club: {id: 'club', name: 'VVIP 프라이빗 클럽', icon: '🏌️', label: '🏌️ 클럽', short: '클럽'}
  };
  var WINE_MIN_HOLD = 90, ART_MIN_HOLD = 90, CLUB_MIN_HOLD = 180;
  var REPOSSESS_MONTHS = 3;
  var CREW_SALARY = 4000000;      /* 승무원·조종사 1인 월 급여 기준 */
  var SELL_FEE = {yacht: 0.08, jet: 0.08, wine: 0.14, art: 0.18, club: 0.10};
  var AUCTION_FEE = {wine: 0.12, art: 0.15};
  var BUFF_CAP = {fame: 10, charm: 5, biz: 5, pol: 5};
  var STAT_KEYS = ['bought', 'sold', 'auctioned', 'tasted', 'exhibited', 'appraised', 'parties', 'network', 'repossessed', 'upkeepPaid', 'crewHired'];

  /* ─────────────────────────── 카탈로그 (5대 카테고리 · 물가연동은 priceOf 로) ─────────────────────────── */
  var DEFS = {
    yacht: [
      {id: 'ul_y_25', cat: 'yacht', name: '아주라 25 피트 크루저', spec: '25ft (7.6m) · 8인 · 2×300마력', price: 280000000, upkeep: 3000000, crew: 1, harbor: '한강 마리나 (서울)', grace: 4, partyCost: 1500000, tier: 1},
      {id: 'ul_y_45', cat: 'yacht', name: '선시커 45 피트 크루저', spec: '45ft (13.7m) · 12인 · 3객실', price: 1500000000, upkeep: 12000000, crew: 2, harbor: '부산 요트마리나', grace: 8, partyCost: 4000000, tier: 2},
      {id: 'ul_y_65', cat: 'yacht', name: '프린세스 65 슈퍼요트', spec: '65ft (19.8m) · 16인 · 4객실 · 승조 3', price: 6000000000, upkeep: 45000000, crew: 3, harbor: '제주 마리나', grace: 14, partyCost: 12000000, tier: 3},
      {id: 'ul_y_88', cat: 'yacht', name: '오세아 88m 메가 슈퍼요트', spec: '88m · 24인 · 8객실 · 승조 12 · 헬기 데크', price: 60000000000, upkeep: 350000000, crew: 12, harbor: '모나코 포트 허큘리스', grace: 26, partyCost: 80000000, tier: 4},
      {id: 'ul_y_110', cat: 'yacht', name: '타이탄 110m 메가 슈퍼요트', spec: '110m · 36인 · 12객실 · 승조 24 · 수영장·헬리패드', price: 200000000000, upkeep: 1100000000, crew: 24, harbor: '두바이 마리나', grace: 40, partyCost: 250000000, tier: 5}
    ],
    jet: [
      {id: 'ul_j_heli', cat: 'jet', name: '에어로스타 H1 비즈니스 헬기', spec: '6인승 · 항속 600km · 250km/h', price: 4500000000, upkeep: 30000000, crew: 1, hangar: '김포 격납고', grace: 6, range: 600, tier: 1},
      {id: 'ul_j_lj', cat: 'jet', name: '에어로스타 LJ-350 라이트 제트', spec: '8인승 · 항속 2,500km · 800km/h', price: 12000000000, upkeep: 60000000, crew: 2, hangar: '김포 격납고', grace: 10, range: 2500, tier: 2},
      {id: 'ul_j_mj', cat: 'jet', name: '에어로스타 MJ-500 미드사이즈 제트', spec: '10인승 · 항속 5,500km · 850km/h', price: 35000000000, upkeep: 150000000, crew: 2, hangar: '인천 비즈니스 항공센터', grace: 16, range: 5500, tier: 3},
      {id: 'ul_j_hj', cat: 'jet', name: '에어로스타 HJ-7500 장거리 제트', spec: '14인승 · 항속 9,500km · 900km/h', price: 120000000000, upkeep: 420000000, crew: 4, hangar: '인천 비즈니스 항공센터', grace: 26, range: 9500, tier: 4},
      {id: 'ul_j_ulr', cat: 'jet', name: '에어로스타 ULR-9000 초장거리 전용기', spec: '18인승 · 항속 13,000km · 920km/h · 침실·샤워실', price: 280000000000, upkeep: 900000000, crew: 6, hangar: '인천 비즈니스 항공센터', grace: 38, range: 13000, tier: 5}
    ],
    wine: [
      {id: 'ul_w_burg', cat: 'wine', name: '부르고뉴 프리미에 크뤼 2019 (6병)', spec: '피노 누아 · 750ml × 6병', price: 9000000, careMonthly: 120000, apprRate: 0.06, apprCapY: 15, grace: 1, tasteLoss: 0.06, tier: 1},
      {id: 'ul_w_bdx', cat: 'wine', name: '보르도 1등급 샤토 2010 (12병)', spec: '카베르네·메를로 · 750ml × 12병', price: 36000000, careMonthly: 300000, apprRate: 0.075, apprCapY: 20, grace: 2, tasteLoss: 0.06, tier: 2},
      {id: 'ul_w_champ', cat: 'wine', name: '샴페인 밀레짐 2008 (매그넘 3병)', spec: '1.5L 매그넘 × 3병', price: 21000000, careMonthly: 200000, apprRate: 0.065, apprCapY: 15, grace: 2, tasteLoss: 0.07, tier: 2},
      {id: 'ul_w_whisky', cat: 'wine', name: '하일랜드 싱글몰트 40년 캐스크', spec: '40년 숙성 · 싱글캐스크 1병', price: 55000000, careMonthly: 250000, apprRate: 0.09, apprCapY: 12, grace: 3, tasteLoss: 0.06, tier: 3},
      {id: 'ul_w_rare', cat: 'wine', name: '스코틀랜드 50년 리미티드 싱글캐스크', spec: '50년 · 전 세계 100병 한정', price: 250000000, careMonthly: 800000, apprRate: 0.10, apprCapY: 10, grace: 4, tasteLoss: 0.06, tier: 4}
    ],
    art: [
      {id: 'ul_a_spark', cat: 'art', artist: '윤서린 (신진)', name: '《무중력 정원》', spec: '신진 작가 · 2025 · 캔버스', price: 18000000, careMonthly: 80000, grace: 2, appraiseFee: 2000000, exhibitCost: 1500000, trendVol: 0.30, tier: 1},
      {id: 'ul_a_mid', cat: 'art', artist: '박도현 (중견)', name: '《푸른 고래》', spec: '중견 작가 · 유화', price: 85000000, careMonthly: 200000, grace: 4, appraiseFee: 3000000, exhibitCost: 2500000, trendVol: 0.24, tier: 2},
      {id: 'ul_a_antique', cat: 'art', artist: '조선 왕실 도공 (18세기)', name: '백자 청화 항아리 (골동품)', spec: '골동품 · 도자기 · 보존 상태 양호', price: 350000000, careMonthly: 500000, grace: 7, appraiseFee: 5000000, exhibitCost: 4000000, trendVol: 0.14, tier: 3},
      {id: 'ul_a_star', cat: 'art', artist: '이사벨 마르케스 (해외 유명)', name: '《붉은 항구》', spec: '해외 유명 작가 · 유화', price: 600000000, careMonthly: 900000, grace: 9, appraiseFee: 6000000, exhibitCost: 6000000, trendVol: 0.20, tier: 3},
      {id: 'ul_a_master', cat: 'art', artist: '권태수 (거장 · 1958)', name: '《달빛 산수》', spec: '국내 거장 · 1958년작', price: 2500000000, careMonthly: 3000000, grace: 16, appraiseFee: 15000000, exhibitCost: 15000000, trendVol: 0.16, tier: 4},
      {id: 'ul_a_legacy', cat: 'art', artist: '앤서니 로크 (세계 거장)', name: '《Golden Hour》', spec: '세계 거장 · 대형 캔버스', price: 8000000000, careMonthly: 9000000, grace: 28, appraiseFee: 40000000, exhibitCost: 30000000, trendVol: 0.14, tier: 5}
    ],
    club: [
      {id: 'ul_c_golf', cat: 'club', name: '그린밸리 CC 무기명 회원권', spec: '명문 골프장 무기명 · 주말 우선 예약', price: 400000000, annualFee: 12000000, grace: 5, networkCost: 2000000, tier: 1},
      {id: 'ul_c_social', cat: 'club', name: '하이드 파크 프라이빗 소셜클럽', spec: '회원제 다이닝·살롱 클럽', price: 1200000000, annualFee: 30000000, grace: 9, networkCost: 4000000, tier: 2},
      {id: 'ul_c_resort', cat: 'club', name: '알파인 헬리패드 리조트 멤버십', spec: '헬기 이착륙장 보유 리조트 · 패밀리', price: 3000000000, annualFee: 80000000, grace: 14, networkCost: 8000000, tier: 3},
      {id: 'ul_c_riviera', cat: 'club', name: '리비에라 요트 클럽 멤버십', spec: '지중해 요트 클럽 · 정박 우선권', price: 5000000000, annualFee: 120000000, grace: 18, networkCost: 12000000, tier: 4},
      {id: 'ul_c_sovereign', cat: 'club', name: '소버린 다이아몬드 클럽', spec: '초대제 프라이빗 클럽 · 세계 정재계 인맥', price: 15000000000, annualFee: 350000000, grace: 30, networkCost: 30000000, tier: 5}
    ]
  };
  var DEFMAP = {};
  CATS.forEach(function (c) { DEFS[c].forEach(function (d) { DEFMAP[d.id] = d; }); });

  /* ─────────────────────────── 유틸 ─────────────────────────── */
  var _A = null;
  var _ui = {tab: ''};
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function clamp(v, a, b) { v = num(v, 0); return v < a ? a : (v > b ? b : v); }
  function escH(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function won(n) {
    n = num(n, 0); var sign = n < 0 ? '-' : '-'; sign = n < 0 ? '-' : ''; var a = Math.abs(n);
    if (a >= 1e16) return sign + (Math.round(a / 1e15) / 100).toLocaleString('ko-KR') + '경원';
    if (a >= 1e12) return sign + (Math.round(a / 1e11) / 10).toLocaleString('ko-KR') + '조원';
    if (a >= 1e8) return sign + (Math.round(a / 1e7) / 10).toLocaleString('ko-KR') + '억원';
    if (a >= 1e4) return sign + Math.round(a / 1e4).toLocaleString('ko-KR') + '만원';
    return sign + Math.round(a).toLocaleString('ko-KR') + '원';
  }
  function priceOf(s, v) {
    try { return sim.priceOf ? sim.priceOf(s, v) : Math.round(v); } catch (e) { return Math.round(v); }
  }
  function nowClock(s) { return (s && typeof s.clock === 'number') ? s.clock : 0; }
  function feed(s, msg, kind) { try { if (sim._int && sim._int.pushFeed) sim._int.pushFeed(s, msg, kind || 'info'); } catch (e) {} }
  function ledger(s, cat, label, amount, detail) {
    try { if (sim._int && sim._int.ledgerAdd) sim._int.ledgerAdd(s, cat, label, amount, false, detail || [{k: cat, t: label, a: amount}]); } catch (e) {}
  }
  function addStatP(p, k, v) { try { if (sim._int && sim._int.addStat) sim._int.addStat(p, k, v); } catch (e) {} }
  function hash01(str) {
    var h = 2166136261;
    try { if (sim.zHash) h = sim.zHash(String(str)); } catch (e) {}
    if (h === 2166136261) { var t = String(str); for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = (h * 16777619) >>> 0; } }
    return (h % 100000) / 100000;
  }
  function ok(x) { var o = {ok: true}; if (x) { for (var k in x) o[k] = x[k]; } return o; }
  function fail(msg) { return {ok: false, msg: msg}; }
  function monthKeyOf(clock) { var d = sim.dt ? sim.dt(clock || 0) : {y: 2026, m: 1}; return d.y * 12 + (d.m - 1); }
  function dtOf(s) { try { return sim.dt(s.clock || 0); } catch (e) { return {y: 0, m: 0, d: 0}; } }

  /* ─────────────────────────── 상태 (구세이브 lazy 초기화) ─────────────────────────── */
  function freshState(s) {
    return {
      v: 225, seq: 0, assets: [],
      monthKey: monthKeyOf(nowClock(s)), lastTickDayIdx: -1,
      grants: {fame: 0, charm: 0, biz: 0, pol: 0},
      stats: {bought: 0, sold: 0, auctioned: 0, tasted: 0, exhibited: 0, appraised: 0, parties: 0, network: 0, repossessed: 0, upkeepPaid: 0, crewHired: 0}
    };
  }
  function ensure(s) {
    if (!s) return null;
    var st = s.ultraLux;
    if (!st || typeof st !== 'object' || st.v !== 225) { st = s.ultraLux = freshState(s); return st; }
    if (!Array.isArray(st.assets)) st.assets = [];
    st.assets = st.assets.filter(function (a) { return a && typeof a === 'object' && a.uid && a.cat && DEFMAP[a.defId]; });
    if (!st.grants || typeof st.grants !== 'object') st.grants = {fame: 0, charm: 0, biz: 0, pol: 0};
    ['fame', 'charm', 'biz', 'pol'].forEach(function (k) { if (typeof st.grants[k] !== 'number' || !isFinite(st.grants[k])) st.grants[k] = 0; });
    if (!st.stats || typeof st.stats !== 'object') st.stats = {};
    STAT_KEYS.forEach(function (k) { if (typeof st.stats[k] !== 'number' || !isFinite(st.stats[k])) st.stats[k] = 0; });
    if (typeof st.seq !== 'number' || !isFinite(st.seq)) st.seq = 0;
    if (typeof st.monthKey !== 'number' || !isFinite(st.monthKey)) st.monthKey = monthKeyOf(nowClock(s));
    if (typeof st.lastTickDayIdx !== 'number' || !isFinite(st.lastTickDayIdx)) st.lastTickDayIdx = -1;
    st.assets.forEach(function (a) {
      if (!a.cd || typeof a.cd !== 'object') a.cd = {};
      if (typeof a.missed !== 'number') a.missed = 0;
      if (typeof a.arrears !== 'number') a.arrears = 0;
      if (typeof a.condition !== 'number') a.condition = 100;
      if (typeof a.tasted !== 'number') a.tasted = 0;
      if (typeof a.staffed !== 'boolean') a.staffed = false;
      if (typeof a.managed !== 'boolean') a.managed = (a.cat === 'wine');
      if (typeof a.appraised !== 'boolean') a.appraised = false;
      if (typeof a.exhibited !== 'boolean') a.exhibited = false;
      if (typeof a.fake !== 'boolean') a.fake = false;
      if (typeof a.paid !== 'number') a.paid = 0;
      if (typeof a.at !== 'number') a.at = 0;
    });
    return st;
  }
  function findAsset(st, uid) {
    if (!st || !Array.isArray(st.assets)) return null;
    for (var i = 0; i < st.assets.length; i++) if (st.assets[i] && st.assets[i].uid === uid) return st.assets[i];
    return null;
  }
  function cdLeft(s, a, key) { if (!a || !a.cd) return 0; var left = ((a.cd[key] || 0) - nowClock(s)) / DAY; return left > 0 ? Math.ceil(left) : 0; }

  /* ─────────────────────────── 평가(감정가)·매각가·월 유지비 ─────────────────────────── */
  function ageDaysOf(s, a) { return Math.max(0, (nowClock(s) - num(a.at, 0)) / DAY); }
  function artTrend(a, ageDays) {
    if (ageDays < ART_MIN_HOLD) return 1;
    var q = Math.min(20, Math.floor((ageDays - ART_MIN_HOLD) / 90));
    if (q <= 0) return 1;
    var d = DEFMAP[a.defId]; var vol = d && d.trendVol ? d.trendVol : 0.2;
    var tr = 1;
    for (var i = 1; i <= q; i++) {
      var period = Math.floor((num(a.at, 0) + (ART_MIN_HOLD + (i - 1) * 90) * DAY) / (90 * DAY));
      var h = hash01('ulart|' + a.defId + '|' + period);
      tr *= 1 + ((h - 0.47) * vol);
      if (tr > 4) tr = 4; if (tr < 0.35) tr = 0.35;
    }
    return tr;
  }
  function clubTrend(a, ageDays) {
    if (ageDays < CLUB_MIN_HOLD) return 1;
    var halves = Math.min(10, Math.floor((ageDays - CLUB_MIN_HOLD) / 180));
    if (halves <= 0) return 1;
    var tr = 1;
    for (var i = 1; i <= halves; i++) {
      var period = Math.floor((num(a.at, 0) + (CLUB_MIN_HOLD + (i - 1) * 180) * DAY) / (180 * DAY));
      var h = hash01('ulclub|' + a.defId + '|' + period);
      tr *= 1 + ((h - 0.44) * 0.12);
      if (tr > 2) tr = 2; if (tr < 0.6) tr = 0.6;
    }
    return tr;
  }
  /* 감정가(시가) — 순자산·상속재산 반영 기준 */
  function valueOf(s, a) {
    if (!a) return 0;
    var d = DEFMAP[a.defId]; if (!d) return 0;
    var base = priceOf(s, d.price);
    var age = ageDaysOf(s, a);
    if (a.cat === 'yacht' || a.cat === 'jet') {
      var ageY = age / 365.2425;
      var dep = Math.max(0.35, 0.78 * Math.pow(0.96, ageY));   /* 신품→중고 즉시 22% 감가, 이후 연 −4% */
      var cond = a.condition == null ? 100 : a.condition;
      var cm = cond >= 80 ? 1 : (cond >= 50 ? 0.85 : (cond >= 20 ? 0.65 : 0.4));
      return Math.round(base * dep * cm);
    }
    if (a.cat === 'wine') {
      var effY = Math.max(0, age - WINE_MIN_HOLD) / 365.2425;
      var capped = Math.min(effY, d.apprCapY);
      var growth = Math.pow(1 + d.apprRate, capped);
      if (!a.managed) growth = 1 + (growth - 1) * 0.5;      /* 보관관리 OFF → 숙성 효율 −50% */
      var tasteM = Math.max(0, 1 - num(a.tasted, 0));
      return Math.round(base * growth * tasteM);
    }
    if (a.cat === 'art') {
      if (a.fake) return Math.round(base * 0.05);            /* 위작 판정 → 5% */
      var tr = artTrend(a, age);
      var apprM = a.appraised ? 1.10 : 1.0;                  /* 진품 감정 프리미엄 +10% */
      return Math.round(base * tr * apprM);
    }
    if (a.cat === 'club') {
      return Math.round(base * clubTrend(a, age));
    }
    return 0;
  }
  /* 매각 기준가(미감정 아트는 55% 헐값) */
  function saleValueOf(s, a) {
    var v = valueOf(s, a);
    if (a && a.cat === 'art' && !a.appraised) v = Math.round(v * 0.55);
    return v;
  }
  function feeOf(a, mode) {
    if (mode === 'auction') return AUCTION_FEE[a.cat] != null ? AUCTION_FEE[a.cat] : null;
    return SELL_FEE[a.cat] != null ? SELL_FEE[a.cat] : 0.10;
  }
  function proceedsOf(s, a, mode) {
    var f = feeOf(a, mode);
    if (f == null) return 0;
    return Math.round(saleValueOf(s, a) * (1 - f));
  }
  function monthlyDueOf(s, a) {
    if (!a) return 0;
    var d = DEFMAP[a.defId]; if (!d) return 0;
    if (a.cat === 'yacht' || a.cat === 'jet') {
      var crewCost = a.staffed ? (d.crew || 0) * CREW_SALARY : 0;
      return priceOf(s, (d.upkeep || 0) + crewCost);
    }
    if (a.cat === 'wine') return a.managed ? priceOf(s, d.careMonthly || 0) : 0;
    if (a.cat === 'art') return priceOf(s, d.careMonthly || 0);
    if (a.cat === 'club') return priceOf(s, Math.round((d.annualFee || 0) / 12));
    return 0;
  }
  function totalMonthlyDue(s) {
    var st = s && s.ultraLux; if (!st || !Array.isArray(st.assets)) return 0;
    var t = 0; st.assets.forEach(function (a) { t += monthlyDueOf(s, a); }); return Math.round(t);
  }
  function prestigeOf(s) {
    var st = s && s.ultraLux; if (!st || st.v !== 225 || !Array.isArray(st.assets)) return 0;
    var sum = 0;
    st.assets.forEach(function (a) {
      var d = DEFMAP[a.defId]; if (!d) return;
      var g = d.grace || 0;
      if (a.cat === 'yacht' || a.cat === 'jet') { if (!a.staffed) g *= 0.4; if ((a.condition == null ? 100 : a.condition) < 50) g *= 0.6; }
      else if (a.cat === 'wine') { if (!a.managed) g *= 0.5; }
      else if (a.cat === 'art') { if (!a.appraised || a.fake) g *= 0.3; if (a.exhibited) g += 2; }
      sum += g;
    });
    return Math.min(100, Math.round(sum));
  }
  function jetPrestigeOf(s) {
    var st = s && s.ultraLux; if (!st || !Array.isArray(st.assets)) return 0;
    var sum = 0;
    st.assets.forEach(function (a) { if (a.cat === 'jet' && a.staffed) { var d = DEFMAP[a.defId]; if (d) sum += (d.grace || 0); } });
    return Math.min(30, Math.round(sum));
  }
  function buffOf(s) { var st = ensure(s); return st.grants; }
  function grantBuff(s, key, n) {
    var st = ensure(s), p = s.player, g = st.grants;
    var room = Math.max(0, (BUFF_CAP[key] || 0) - num(g[key], 0));
    var add = Math.min(room, n);
    if (add <= 0) return 0;
    if (key === 'fame') {
      try { var e = sim.ensureX4 ? sim.ensureX4(s) : null; if (e && e.life) e.life.familyFame = num(e.life.familyFame, 0) + add; } catch (eF) {}
    } else if (key === 'charm') addStatP(p, 'charm', add);
    else if (key === 'biz') addStatP(p, 'business', add);
    else if (key === 'pol') addStatP(p, 'politics', add);
    g[key] = num(g[key], 0) + add;
    return add;
  }

  /* ─────────────────────────── 엔진 훅 (netWorth · assetBreakdown · 상속포기 · 여행) ─────────────────────────── */
  function ulNetValue(s) {
    var st = s && s.ultraLux;
    if (!st || st.v !== 225 || !Array.isArray(st.assets) || !st.assets.length) return 0;
    var t = 0;
    for (var i = 0; i < st.assets.length; i++) { var a = st.assets[i]; if (a && DEFMAP[a.defId]) t += valueOf(s, a); }
    return Math.round(t);
  }
  function ulAssetBreakdown(s) {
    var st = s && s.ultraLux;
    if (!st || st.v !== 225 || !Array.isArray(st.assets) || !st.assets.length) return null;
    return {total: ulNetValue(s), label: 'VVIP 사치품 (' + st.assets.length + '점)'};
  }
  function ulAssetDetail(s) {
    var st = s && s.ultraLux;
    if (!st || st.v !== 225 || !Array.isArray(st.assets) || !st.assets.length) return null;
    var rows = st.assets.map(function (a) {
      var d = DEFMAP[a.defId] || {name: a.defId};
      var sub = CAT_META[a.cat] ? CAT_META[a.cat].name : a.cat;
      if (a.cat === 'wine') sub += ' · 숙성 ' + Math.round(ageDaysOf(s, a) / 36.5) / 10 + '년' + (a.managed ? ' · 관리 ON' : ' · 관리 OFF');
      else if (a.cat === 'art') sub += ' · ' + (a.appraised ? (a.fake ? '위작' : '진품 감정') : '미감정') + (a.exhibited ? ' · 전시 이력' : '');
      else if (a.cat === 'yacht' || a.cat === 'jet') sub += ' · ' + (a.staffed ? '승무원 고용' : '승무원 미고용');
      else if (a.cat === 'club') sub += ' · 연회비 ' + won(priceOf(s, d.annualFee || 0)) + '/년';
      return {name: d.name, v: valueOf(s, a), sub: sub + ' · 월 유지비 ' + won(monthlyDueOf(s, a))};
    });
    return {rows: rows, note: 'VVIP 사치품은 감정가 기준으로 순자산·상속재산에 포함됩니다. 월 유지비는 매월 1일 자동 차감(3개월 연체 시 압류·강제 매각).'};
  }
  function ulOnRenounce(s) {
    if (!s) return;
    var st = s.ultraLux;
    if (st && st.v === 225) { st.assets = []; }
  }
  /* 전용기 이동 옵션 — travelOptionsFor 안에서 호출(add·fin 클로저 전달) */
  function ulTravelOption(s, opts, kind, ctx) {
    try {
      var st = s && s.ultraLux;
      if (!st || st.v !== 225 || !Array.isArray(st.assets) || !st.assets.length) return;
      var distKm = num(ctx && ctx.distKm, 0);
      var isIntl = (kind === 'intl' || kind === 'intl_land');
      if (!isIntl && distKm < 80) return;
      var best = null, bestRange = 0;
      st.assets.forEach(function (a) {
        if (!a || a.cat !== 'jet' || !a.staffed) return;
        if ((a.condition == null ? 100 : a.condition) < 40) return;
        var d = DEFMAP[a.defId]; if (!d || !(d.range >= distKm)) return;
        if (d.range > bestRange) { best = a; bestRange = d.range; }
      });
      if (!best) return;
      var bd = DEFMAP[best.defId];
      var airKm = num(ctx.airKm, distKm);
      var min = Math.max(30, Math.round(airKm / 900 * 60) + 25);
      var cost = priceOf(s, 3000000 + Math.round(distKm * 12000));
      var opt = {
        id: 'ul_jet', name: '내 전용기 · ' + bd.name, icon: '🛩️',
        group: isIntl ? 'intl' : 'long', minutes: min, cost: cost,
        fatigue: 20, stress: -10, comfort: 5,
        route: '전용기 전용 터미널 · 격납고→격납고',
        breakdown: [{label: '전용기 운항 원가 (연료·정비·승무원 · ' + Math.round(distKm) + 'km)', amount: cost}],
        note: '격납고 출발 · 전용 터미널 25분 · 도착 후 바로 이동 (일반 항공 대비 수속 180분 절약)'
      };
      ctx.fin(opt);
      ctx.add(opt);
    } catch (e) {}
  }

  /* ─────────────────────────── 월간 유지비 자동 차감 · 연체 → 압류 ─────────────────────────── */
  function monthUpkeep(s) {
    var st = ensure(s), p = s.player;
    if (!p) return null;
    var assets = st.assets.slice();
    var totalPaid = 0, totalDue = 0, nCharged = 0;
    var cash = Math.max(0, num(p.cash, 0));
    assets.forEach(function (a) {
      var due = monthlyDueOf(s, a);
      if (!(due > 0)) { a.missed = 0; a.arrears = 0; return; }
      totalDue += due; nCharged++;
      if (cash >= due) {
        cash -= due; totalPaid += due; a.missed = 0; a.arrears = 0;
      } else {
        var paidP = cash; totalPaid += paidP; cash = 0;
        var short = due - paidP;
        a.missed = num(a.missed, 0) + 1;
        a.arrears = num(a.arrears, 0) + short;
      }
    });
    if (totalPaid > 0) {
      p.cash = Math.max(0, num(p.cash, 0) - totalPaid);
      if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + totalPaid;
      st.stats.upkeepPaid = num(st.stats.upkeepPaid, 0) + totalPaid;
      ledger(s, '생활', 'VVIP 사치품 유지비·연회비 (월간)', -totalPaid, [{k: '생활', t: 'VVIP 사치품 유지비·연회비 — ' + nCharged + '점 (계류비·격납고·보관·연회비)', a: -totalPaid}]);
    }
    /* 승무원 고용 여부에 따른 상태 변화 */
    assets.forEach(function (a) {
      if (a.cat === 'yacht' || a.cat === 'jet') {
        if (a.staffed) a.condition = Math.min(100, num(a.condition, 100) + 1);
        else a.condition = Math.max(20, num(a.condition, 100) - 1);
      }
    });
    var seized = [];
    assets.forEach(function (a) {
      if (num(a.missed, 0) >= REPOSSESS_MONTHS) seized.push(a);
      else if (num(a.missed, 0) > 0) {
        var d = DEFMAP[a.defId] || {name: 'VVIP 자산'};
        feed(s, '⚠️ ' + d.name + ' 유지비 연체 ' + a.missed + '개월 — 미납 ' + won(a.arrears || 0) + ' (3개월 연체 시 압류·강제 매각)', 'warn');
      }
    });
    if (seized.length) {
      var ids = {}; seized.forEach(function (a) { ids[a.uid] = 1; });
      st.assets = st.assets.filter(function (a) { return !ids[a.uid]; });
      seized.forEach(function (a) {
        var d = DEFMAP[a.defId] || {name: 'VVIP 자산'};
        st.stats.repossessed = num(st.stats.repossessed, 0) + 1;
        feed(s, '🚨 ' + d.name + ' — 유지비 3개월 연체로 압류·강제 매각되었습니다 (미납 ' + won(a.arrears || 0) + ')', 'bad');
      });
    }
    return {due: totalDue, paid: totalPaid, seized: seized.map(function (a) { return a.uid; }), missed: assets.filter(function (a) { return num(a.missed, 0) > 0; }).length};
  }

  /* dailyBus 일일 틱 — 월 바뀜 감지 시 월 유지비 1회 */
  function tick(s, d) {
    if (!s || !s.player) return null;
    var st = ensure(s);
    if (s.player.alive === false) return null;
    var dd = d || (sim.dt ? sim.dt(s.clock || 0) : null);
    if (!dd) return null;
    var dayIdx = Math.floor(nowClock(s) / DAY);
    if (st.lastTickDayIdx === dayIdx) return null;
    st.lastTickDayIdx = dayIdx;
    var mk = dd.y * 12 + (dd.m - 1);
    if (st.monthKey == null) { st.monthKey = mk; return null; }
    if (mk <= st.monthKey) return null;
    st.monthKey = mk;
    return monthUpkeep(s);
  }

  /* ─────────────────────────── 매입 · 매각 ─────────────────────────── */
  function buy(s, defId) {
    var st = ensure(s), p = s.player, d = DEFMAP[defId];
    if (!d) return fail('알 수 없는 VVIP 상품입니다');
    var price = priceOf(s, d.price);
    if (num(p.cash, 0) < price) return fail('현금 부족 — ' + d.name + ' 매입가 ' + won(price) + ' (보유 ' + won(p.cash) + ')');
    p.cash = num(p.cash, 0) - price;
    if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + price;
    st.seq = num(st.seq, 0) + 1;
    var uid = 'ul' + st.seq;
    var a = {
      uid: uid, cat: d.cat, defId: d.id, name: d.name, at: nowClock(s), paid: price,
      staffed: false, condition: 100, managed: (d.cat === 'wine'), tasted: 0,
      appraised: false, exhibited: false, fake: false, cd: {}, missed: 0, arrears: 0
    };
    if (d.cat === 'art') a.fake = hash01('ulfake|' + uid + '|' + d.id) < 0.07;
    st.assets.push(a);
    st.stats.bought = num(st.stats.bought, 0) + 1;
    ledger(s, '투자', 'VVIP 사치품 매입 — ' + d.name, -price, [{k: '투자', t: 'VVIP 사치품 매입 — ' + d.name + ' (' + CAT_META[d.cat].name + ')', a: -price}]);
    feed(s, '🍾 VVIP 사치품 매입 — ' + d.name + ' · ' + won(price) + ' (월 유지비 ' + won(monthlyDueOf(s, a)) + ')', 'good');
    return ok({uid: uid, asset: a, price: price, msg: '🍾 ' + d.name + ' 매입 완료 — ' + won(price) + ' · 월 유지비 ' + won(monthlyDueOf(s, a))});
  }
  function sellAsset(s, uid, mode) {
    var st = ensure(s), p = s.player;
    var a = findAsset(st, uid);
    if (!a) return fail('보유 중인 VVIP 자산이 없습니다');
    var d = DEFMAP[a.defId] || {name: a.name || 'VVIP 자산'};
    var fee = feeOf(a, mode);
    if (fee == null) return fail('경매 매각은 빈티지 와인·위스키와 파인 아트만 가능합니다');
    var val = saleValueOf(s, a);
    var proceeds = Math.round(val * (1 - fee));
    var delta = proceeds - num(a.paid, 0);
    p.cash = num(p.cash, 0) + proceeds;
    if (p.lifetime) p.lifetime.earned = num(p.lifetime.earned, 0) + proceeds;
    st.assets = st.assets.filter(function (x) { return x.uid !== uid; });
    st.stats.sold = num(st.stats.sold, 0) + 1;
    if (mode === 'auction') st.stats.auctioned = num(st.stats.auctioned, 0) + 1;
    var kind = mode === 'auction' ? '경매' : '투자';
    var label = (mode === 'auction' ? 'VVIP 경매 매각 — ' : 'VVIP 처분 매각 — ') + d.name + ' (수수료 ' + Math.round(fee * 100) + '%)';
    ledger(s, kind, label, proceeds, [{k: kind, t: label + ' · 감정가 ' + won(val), a: proceeds}]);
    feed(s, '🔨 ' + d.name + (mode === 'auction' ? ' 경매 낙찰' : ' 처분') + ' — ' + won(proceeds) + ' (수수료 ' + Math.round(fee * 100) + '% · 손익 ' + (delta >= 0 ? '+' : '') + won(delta) + ')', delta >= 0 ? 'money' : 'info');
    return ok({proceeds: proceeds, fee: fee, delta: delta, msg: (mode === 'auction' ? '🔨 경매 매각 +' : '💸 처분 매각 +') + won(proceeds) + ' (수수료 ' + Math.round(fee * 100) + '% · 손익 ' + (delta >= 0 ? '+' : '') + won(delta) + ')'});
  }

  /* ─────────────────────────── 액션들 ─────────────────────────── */
  function toggleCrew(s, uid) {
    var st = ensure(s), p = s.player, a = findAsset(st, uid);
    if (!a || (a.cat !== 'yacht' && a.cat !== 'jet')) return fail('승무원을 고용할 요트·전용기가 없습니다');
    var d = DEFMAP[a.defId];
    var roleName = a.cat === 'yacht' ? '선장·승무원' : '조종사·정비 승무원';
    var crewCostM = priceOf(s, (d.crew || 1) * CREW_SALARY);
    if (!a.staffed) {
      var signFee = crewCostM; /* 1개월 선불 계약금 */
      if (num(p.cash, 0) < signFee) return fail('현금 부족 — ' + roleName + ' 계약금 ' + won(signFee) + ' 필요');
      p.cash = num(p.cash, 0) - signFee;
      if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + signFee;
      a.staffed = true;
      st.stats.crewHired = num(st.stats.crewHired, 0) + 1;
      ledger(s, '생활', 'VVIP ' + roleName + ' 채용 — ' + d.name, -signFee, [{k: '생활', t: roleName + ' ' + (d.crew || 1) + '명 계약금 (1개월 선불)', a: -signFee}]);
      feed(s, '🧑‍✈️ ' + d.name + ' — ' + roleName + ' ' + (d.crew || 1) + '명 고용 (계약금 ' + won(signFee) + ' · 월 유지비 +' + won(crewCostM) + ')', 'good');
      return ok({msg: '🧑‍✈️ ' + roleName + ' ' + (d.crew || 1) + '명 고용 — 월 유지비 +' + won(crewCostM)});
    }
    a.staffed = false;
    feed(s, '🧑‍✈️ ' + d.name + ' — ' + roleName + ' 고용 해제 (월 유지비 −' + won(crewCostM) + ' · 파티·운항 중단)', 'info');
    return ok({msg: '🧑‍✈️ ' + roleName + ' 고용 해제 — 월 유지비 −' + won(crewCostM)});
  }
  function yachtParty(s, uid) {
    var st = ensure(s), p = s.player, a = findAsset(st, uid);
    if (!a || a.cat !== 'yacht') return fail('보유 중인 요트가 없습니다');
    var d = DEFMAP[a.defId];
    if (!a.staffed) return fail('선장·승무원을 먼저 고용하세요 (파티 개최에 필요)');
    var left = cdLeft(s, a, 'party');
    if (left > 0) return fail('앵커링 파티 쿨다운 ' + left + '일');
    var cost = priceOf(s, d.partyCost || 0);
    if (num(p.cash, 0) < cost) return fail('현금 부족 — 파티 비용 ' + won(cost) + ' 필요');
    p.cash = num(p.cash, 0) - cost;
    if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + cost;
    a.cd.party = nowClock(s) + 30 * DAY;
    if (p.needs) {
      p.needs.social = clamp(num(p.needs.social, 0) + 25, 0, 100);
      p.needs.stress = clamp(num(p.needs.stress, 0) - 15, 0, 100);
    }
    var fameAdd = grantBuff(s, 'fame', 1);
    st.stats.parties = num(st.stats.parties, 0) + 1;
    ledger(s, '생활', '요트 앵커링 파티 — ' + d.name, -cost, [{k: '생활', t: '앵커링 파티 (케이터링·승무원·연료)', a: -cost}]);
    feed(s, '🥂 ' + d.name + ' 앵커링 파티 — 사교 +25 · 스트레스 −15' + (fameAdd ? ' · 명성 +' + fameAdd : ' · 명성 상한'), 'good');
    return ok({msg: '🥂 파티 개최 — 사교 +25 · 스트레스 −15' + (fameAdd ? ' · 명성 +' + fameAdd : ' · 명성 상한')});
  }
  function toggleWineCare(s, uid) {
    var st = ensure(s), a = findAsset(st, uid);
    if (!a || a.cat !== 'wine') return fail('보유 중인 와인·위스키가 없습니다');
    var d = DEFMAP[a.defId];
    a.managed = !a.managed;
    feed(s, '🌡️ ' + d.name + ' 셀러 보관 온도·보험 관리 ' + (a.managed ? 'ON — 숙성 100% 반영 (월 ' + won(priceOf(s, d.careMonthly || 0)) + ')' : 'OFF — 숙성 효율 −50% · 보관비 0'), 'info');
    return ok({msg: '🌡️ 보관관리 ' + (a.managed ? 'ON · 월 ' + won(priceOf(s, d.careMonthly || 0)) : 'OFF · 숙성 효율 −50%')});
  }
  function wineTaste(s, uid) {
    var st = ensure(s), p = s.player, a = findAsset(st, uid);
    if (!a || a.cat !== 'wine') return fail('보유 중인 와인·위스키가 없습니다');
    var d = DEFMAP[a.defId];
    var left = cdLeft(s, a, 'taste');
    if (left > 0) return fail('시음 쿨다운 ' + left + '일');
    if (num(a.tasted, 0) >= 0.85) return fail('남은 병이 없어 더 시음할 수 없습니다');
    var loss = d.tasteLoss || 0.06;
    a.tasted = Math.min(0.95, num(a.tasted, 0) + loss);
    a.cd.taste = nowClock(s) + 30 * DAY;
    if (p.needs) {
      p.needs.fatigue = clamp(num(p.needs.fatigue, 0) + 25, 0, 100);
      p.needs.stress = clamp(num(p.needs.stress, 0) - 12, 0, 100);
      p.needs.social = clamp(num(p.needs.social, 0) + 5, 0, 100);
    }
    st.stats.tasted = num(st.stats.tasted, 0) + 1;
    feed(s, '🍷 ' + d.name + ' 시음 — 활력 +25 · 스트레스 −12 · 사교 +5 · 감정가 −' + Math.round(loss * 100) + '%', 'good');
    return ok({msg: '🍷 시음 — 활력 +25 · 스트레스 −12 · 사교 +5 · 감정가 −' + Math.round(loss * 100) + '%'});
  }
  function artAppraise(s, uid) {
    var st = ensure(s), p = s.player, a = findAsset(st, uid);
    if (!a || a.cat !== 'art') return fail('보유 중인 미술품·골동품이 없습니다');
    var d = DEFMAP[a.defId];
    if (a.appraised) return fail('이미 진품 감정을 마친 작품입니다');
    var fee = priceOf(s, d.appraiseFee || 0);
    if (num(p.cash, 0) < fee) return fail('현금 부족 — 진품 감정비 ' + won(fee) + ' 필요');
    p.cash = num(p.cash, 0) - fee;
    if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + fee;
    a.appraised = true; a.appraisedAt = nowClock(s);
    st.stats.appraised = num(st.stats.appraised, 0) + 1;
    ledger(s, '투자', '미술품 진품 감정 — ' + d.name, -fee, [{k: '투자', t: '과학 감정·진위 감정서 발급 (감정비)', a: -fee}]);
    if (a.fake) {
      feed(s, '🖼️ 진품 감정 결과: 위작 판정 — 「' + d.name + '」 가치 5% 수준 (감정가 ' + won(valueOf(s, a)) + ')', 'bad');
      return ok({msg: '⚠️ 위작 판정 — 감정가가 5%로 하락했습니다'});
    }
    feed(s, '🖼️ 진품 감정 통과 — 「' + d.name + '」 감정 프리미엄 +10% (감정가 ' + won(valueOf(s, a)) + ')', 'good');
    return ok({msg: '✅ 진품 감정 통과 — 감정가 +10% (' + won(valueOf(s, a)) + ')'});
  }
  function artExhibit(s, uid) {
    var st = ensure(s), p = s.player, a = findAsset(st, uid);
    if (!a || a.cat !== 'art') return fail('보유 중인 미술품·골동품이 없습니다');
    var d = DEFMAP[a.defId];
    if (!a.appraised) return fail('진품 감정 후에 전시할 수 있습니다');
    if (a.fake) return fail('위작 판정 작품은 전시할 수 없습니다');
    var left = cdLeft(s, a, 'exhibit');
    if (left > 0) return fail('개인 갤러리 전시 쿨다운 ' + left + '일');
    var g = buffOf(s);
    if (g.fame >= BUFF_CAP.fame && g.charm >= BUFF_CAP.charm) return fail('명성·매력 버프 상한 도달 (명성 +' + BUFF_CAP.fame + ' · 매력 +' + BUFF_CAP.charm + ')');
    var cost = priceOf(s, d.exhibitCost || 0);
    if (num(p.cash, 0) < cost) return fail('현금 부족 — 전시회 비용 ' + won(cost) + ' 필요');
    p.cash = num(p.cash, 0) - cost;
    if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + cost;
    a.exhibited = true;
    a.cd.exhibit = nowClock(s) + 60 * DAY;
    st.stats.exhibited = num(st.stats.exhibited, 0) + 1;
    var fameAdd = grantBuff(s, 'fame', d.tier >= 4 ? 2 : 1);
    var charmAdd = grantBuff(s, 'charm', 1);
    ledger(s, '생활', '개인 갤러리 전시회 — ' + d.name, -cost, [{k: '생활', t: '개인 갤러리 기획전·큐레이터·도슨트', a: -cost}]);
    feed(s, '🖼️ 개인 갤러리 전시 개최 — 「' + d.name + '」' + (fameAdd ? ' 명성 +' + fameAdd : ' 명성 상한') + (charmAdd ? ' · 매력 +' + charmAdd : ' · 매력 상한'), 'good');
    return ok({msg: '🖼️ 개인 갤러리 전시 — 「' + d.name + '」' + (fameAdd ? ' 명성 +' + fameAdd : ' 명성 상한') + (charmAdd ? ' · 매력 +' + charmAdd : ' · 매력 상한')});
  }
  function clubNetwork(s, uid) {
    var st = ensure(s), p = s.player, a = findAsset(st, uid);
    if (!a || a.cat !== 'club') return fail('보유 중인 VVIP 멤버십이 없습니다');
    var d = DEFMAP[a.defId];
    var g = buffOf(s);
    if (g.biz >= BUFF_CAP.biz && g.pol >= BUFF_CAP.pol) return fail('인맥 버프 상한 도달 (비즈니스 +' + BUFF_CAP.biz + ' · 정치 +' + BUFF_CAP.pol + ' — 더 이상 상승 없음)');
    var left = cdLeft(s, a, 'network');
    if (left > 0) return fail('회원 인맥 교류 쿨다운 ' + left + '일');
    var cost = priceOf(s, d.networkCost || 0);
    if (num(p.cash, 0) < cost) return fail('현금 부족 — 인맥 교류 접대비 ' + won(cost) + ' 필요');
    p.cash = num(p.cash, 0) - cost;
    if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + cost;
    a.cd.network = nowClock(s) + 30 * DAY;
    var bAdd = grantBuff(s, 'biz', 1), pAdd = grantBuff(s, 'pol', 1);
    st.stats.network = num(st.stats.network, 0) + 1;
    ledger(s, '생활', 'VVIP 클럽 인맥 교류 — ' + d.name, -cost, [{k: '생활', t: '프라이빗 다이닝·라운딩 접대비', a: -cost}]);
    var g2 = buffOf(s);
    feed(s, '🏌️ ' + d.name + ' 회원 인맥 교류 — 비즈니스 ' + (bAdd ? '+' + bAdd : '상한') + ' · 정치 ' + (pAdd ? '+' + pAdd : '상한') + ' (누적 비즈 ' + g2.biz + '/' + BUFF_CAP.biz + ' · 정치 ' + g2.pol + '/' + BUFF_CAP.pol + ')', 'good');
    return ok({msg: '🏌️ 회원 인맥 교류 — 비즈니스 ' + (bAdd ? '+' + bAdd : '상한') + ' · 정치 ' + (pAdd ? '+' + pAdd : '상한')});
  }

  function doAction(s, id, ds) {
    switch (id) {
      case 'ulBuy': return buy(s, ds.kind);
      case 'ulCrew': return toggleCrew(s, ds.uid);
      case 'ulParty': return yachtParty(s, ds.uid);
      case 'ulWineCare': return toggleWineCare(s, ds.uid);
      case 'ulWineTaste': return wineTaste(s, ds.uid);
      case 'ulArtAppraise': return artAppraise(s, ds.uid);
      case 'ulArtExhibit': return artExhibit(s, ds.uid);
      case 'ulClubNetwork': return clubNetwork(s, ds.uid);
      case 'ulSell': return sellAsset(s, ds.uid, 'sell');
      case 'ulAuction': return sellAsset(s, ds.uid, 'auction');
      default: return fail('알 수 없는 VVIP 사치품 동작입니다');
    }
  }
  function act(action, ds) {
    if (action !== 'ulAct') return false;
    var s = (sim && sim.state) || (_A && _A.S ? _A.S() : null);
    if (!s || !s.player) return true;
    ds = ds || {};
    var id = ds.id || '';
    if (id === 'ulTab') {
      _ui.tab = (ds.cat && CAT_META[ds.cat]) ? ds.cat : _ui.tab;
      try { if (_A && _A.afterAction) _A.afterAction(); } catch (e0) {}
      return true;
    }
    var r;
    try { r = doAction(s, id, ds); } catch (e) { r = fail('VVIP 사치품 처리 오류: ' + ((e && e.message) || e)); }
    if (r && r.msg) { try { if (_A && _A.toast) _A.toast(r.msg); } catch (eT) {} }
    if (!r || r.render !== false) { try { if (_A && _A.afterAction) _A.afterAction(); } catch (eA) {} }
    return true;
  }
  function attach(api) { _A = api || null; return true; }

  /* ─────────────────────────── UI: 생활 탭 '🍾 VVIP 사치품 · 자산' 카드 ─────────────────────────── */
  function btn(id, uid, label, sub, cls, dis) {
    return '<button type="button" class="ulx-btn' + (cls ? ' ' + cls : '') + '" data-a="ulAct" data-id="' + escH(id) + '" data-uid="' + escH(uid) + '"' + (dis ? ' disabled' : '') + '>'
      + '<span>' + escH(label) + '</span><small>' + escH(sub) + '</small></button>';
  }
  function chipsOf(s, a) {
    var d = DEFMAP[a.defId] || {};
    var out = [];
    if (a.cat === 'yacht') {
      out.push([a.staffed ? '🧑‍✈️ 선장·승무원 ✓' : '🧑‍✈️ 승무원 미고용', !a.staffed]);
      out.push(['⚓ ' + d.harbor, false]);
      out.push(['🔧 상태 ' + Math.round(num(a.condition, 100)), num(a.condition, 100) < 60]);
    } else if (a.cat === 'jet') {
      out.push([a.staffed ? '👨‍✈️ 조종사·정비 ✓' : '👨‍✈️ 승무원 미고용', !a.staffed]);
      out.push(['🏢 ' + d.hangar, false]);
      out.push(['🛫 항속 ' + Math.round(d.range || 0).toLocaleString('ko-KR') + 'km', false]);
    } else if (a.cat === 'wine') {
      var ageY = ageDaysOf(s, a) / 365.2425;
      out.push(['🍇 숙성 ' + (Math.round(ageY * 10) / 10) + '년', false]);
      out.push([a.managed ? '🌡️ 보관관리 ON' : '🌡️ 보관관리 OFF', !a.managed]);
      out.push(['📈 연 +' + Math.round((d.apprRate || 0) * 1000) / 10 + '%', false]);
    } else if (a.cat === 'art') {
      out.push(['🎨 ' + (d.artist || '작가'), false]);
      out.push([a.appraised ? (a.fake ? '⚠️ 위작 판정' : '✅ 진품 감정') : '❓ 미감정', !a.appraised || a.fake]);
      if (a.exhibited) out.push(['🖼️ 전시 이력', false]);
    } else if (a.cat === 'club') {
      out.push(['📅 연회비 ' + won(priceOf(s, d.annualFee || 0)) + '/년', false]);
      out.push(['🔁 양도 시세 변동', false]);
    }
    if (num(a.missed, 0) > 0) out.push(['⚠️ 연체 ' + a.missed + '개월 · 미납 ' + won(a.arrears || 0), true]);
    return '<div class="ulx-chips">' + out.map(function (c) { return '<span class="ulx-chip' + (c[1] ? ' warn' : '') + '">' + escH(c[0]) + '</span>'; }).join('') + '</div>';
  }
  function actionsOf(s, a) {
    var d = DEFMAP[a.defId] || {};
    var b = [];
    if (a.cat === 'yacht') {
      var crewM = priceOf(s, (d.crew || 1) * CREW_SALARY);
      b.push(btn('ulCrew', a.uid, a.staffed ? '고용 해제' : '선장·승무원 고용', a.staffed ? ('월 −' + won(crewM)) : ('계약금 ' + won(crewM)), a.staffed ? 'on' : ''));
      var cdP = cdLeft(s, a, 'party');
      b.push(btn('ulParty', a.uid, '앵커링 파티', cdP > 0 ? ('쿨다운 ' + cdP + '일') : (won(priceOf(s, d.partyCost || 0)) + ' · 사교 +25'), '', cdP > 0));
      b.push(btn('ulSell', a.uid, '처분 매각', '수수료 8% · ' + won(proceedsOf(s, a, 'sell')), 'danger'));
    } else if (a.cat === 'jet') {
      var crewJ = priceOf(s, (d.crew || 1) * CREW_SALARY);
      b.push(btn('ulCrew', a.uid, a.staffed ? '고용 해제' : '조종사·정비 고용', a.staffed ? ('월 −' + won(crewJ)) : ('계약금 ' + won(crewJ)), a.staffed ? 'on' : ''));
      b.push(btn('ulSell', a.uid, '처분 매각', '수수료 8% · ' + won(proceedsOf(s, a, 'sell')), 'danger'));
    } else if (a.cat === 'wine') {
      b.push(btn('ulWineCare', a.uid, a.managed ? '보관관리 해제' : '보관관리 켜기', a.managed ? '숙성 −50% · 보관비 0' : ('온도·보험 · 월 ' + won(priceOf(s, d.careMonthly || 0))), a.managed ? 'on' : ''));
      var cdT = cdLeft(s, a, 'taste');
      b.push(btn('ulWineTaste', a.uid, '시음', cdT > 0 ? ('쿨다운 ' + cdT + '일') : '활력 +25 · 감정가 −6%', '', cdT > 0));
      b.push(btn('ulAuction', a.uid, '경매 매각', '수수료 12% · ' + won(proceedsOf(s, a, 'auction')), 'danger'));
    } else if (a.cat === 'art') {
      if (!a.appraised) b.push(btn('ulArtAppraise', a.uid, '진품 감정', won(priceOf(s, d.appraiseFee || 0)) + ' · 감정서', 'on'));
      var cdE = cdLeft(s, a, 'exhibit');
      b.push(btn('ulArtExhibit', a.uid, '개인 갤러리 전시', (!a.appraised ? '감정 후 가능' : (cdE > 0 ? ('쿨다운 ' + cdE + '일') : (won(priceOf(s, d.exhibitCost || 0)) + ' · 명성·매력'))), '', (!a.appraised || cdE > 0 || a.fake)));
      b.push(btn('ulAuction', a.uid, '경매 매각', '수수료 15% · ' + won(proceedsOf(s, a, 'auction')), 'danger'));
    } else if (a.cat === 'club') {
      var g = buffOf(s);
      var capReached = (g.biz >= BUFF_CAP.biz && g.pol >= BUFF_CAP.pol);
      var cdN = cdLeft(s, a, 'network');
      b.push(btn('ulClubNetwork', a.uid, '회원 인맥 교류', capReached ? '버프 상한 도달' : (cdN > 0 ? ('쿨다운 ' + cdN + '일') : (won(priceOf(s, d.networkCost || 0)) + ' · 비즈+1·정치+1')), '', (cdN > 0 || capReached)));
      b.push(btn('ulSell', a.uid, '양도', '수수료 10% · ' + won(proceedsOf(s, a, 'sell')), 'danger'));
    }
    return '<div class="ulx-acts">' + b.join('') + '</div>';
  }
  function assetRowHtml(s, a) {
    var d = DEFMAP[a.defId] || {name: a.name, spec: ''};
    var val = valueOf(s, a);
    var due = monthlyDueOf(s, a);
    var h = '<div class="ulx-item" data-ulx-uid="' + escH(a.uid) + '">';
    h += '<div class="ulx-itop"><span class="ulx-iname">' + escH(d.name) + '</span><span class="ulx-ival">' + escH(won(val)) + '</span></div>';
    h += '<div class="ulx-meta">' + escH(d.spec || '') + (due > 0 ? (' · 월 유지비 ' + escH(won(due))) : ' · 월 유지비 없음') + '</div>';
    h += chipsOf(s, a);
    h += actionsOf(s, a);
    h += '</div>';
    return h;
  }
  function catalogRowHtml(s, d) {
    var price = priceOf(s, d.price);
    var meta = '매입 ' + won(price);
    var mDue = 0;
    if (d.cat === 'yacht' || d.cat === 'jet') mDue = priceOf(s, d.upkeep || 0);
    else if (d.cat === 'wine') mDue = priceOf(s, d.careMonthly || 0);
    else if (d.cat === 'art') mDue = priceOf(s, d.careMonthly || 0);
    else if (d.cat === 'club') mDue = priceOf(s, Math.round((d.annualFee || 0) / 12));
    meta += ' · 월 ' + won(mDue);
    if (d.cat === 'wine') meta += ' · 연 +' + Math.round((d.apprRate || 0) * 1000) / 10 + '%';
    if (d.cat === 'club') meta += ' · 연회비 ' + won(priceOf(s, d.annualFee || 0));
    var h = '<div class="ulx-crow">';
    h += '<div class="ulx-cl"><div class="ulx-cname">' + escH(d.name) + '</div><div class="ulx-cspec">' + escH(d.spec || '') + '</div><div class="ulx-cmeta">' + escH(meta) + '</div></div>';
    h += '<button type="button" class="ulx-btn ulx-buy" data-a="ulAct" data-id="ulBuy" data-kind="' + escH(d.id) + '"><span>매입</span><small>' + escH(won(price)) + '</small></button>';
    h += '</div>';
    return h;
  }
  function panelHtml(s, pArg) {
    if (!s || !s.player) return '';
    var p = pArg || s.player;
    var st = ensure(s);
    var tab = CAT_META[_ui.tab] ? _ui.tab : '';
    var meta = tab ? CAT_META[tab] : null;
    var assets = st.assets || [];
    var totalV = ulNetValue(s);
    var monthly = totalMonthlyDue(s);
    var prestige = prestigeOf(s);
    var owned = tab ? assets.filter(function (a) { return a.cat === tab; }) : [];
    var h = '';
    h += '<div class="card ulx-card" id="ultra-luxury-card" data-ulx-tab="' + tab + '" data-sec-key="ultra-lux-panel" data-sec-title="🍾 초고가 사치품 · VVIP 자산" data-sec-sum="' + escH(summaryText(s)) + '">';
    h += '<h3>🍾 VVIP 사치품 · 자산 <small class="ulx-sub">요트·전용기·와인·아트·클럽</small></h3>';
    h += '<div class="ulx-top">'
      + '<div class="ulx-stat"><span>품격 지수</span><b id="ulx-prestige">' + prestige + '<small>/100</small></b></div>'
      + '<div class="ulx-stat"><span>감정가 합계</span><b>' + escH(won(totalV)) + '</b></div>'
      + '<div class="ulx-stat"><span>월 유지비</span><b>' + escH(won(monthly)) + '</b></div>'
      + '</div>';
    /* 연체 경고 */
    var warns = [];
    assets.forEach(function (a) { if (num(a.missed, 0) > 0) { var dd = DEFMAP[a.defId] || {name: 'VVIP 자산'}; warns.push(dd.name + ' (' + a.missed + '개월 · ' + won(a.arrears || 0) + ')'); } });
    if (warns.length) h += '<div class="ulx-warn">⚠️ 유지비 연체 — ' + escH(warns.slice(0, 3).join(' · ')) + (warns.length > 3 ? ' 외 ' + (warns.length - 3) + '건' : '') + ' · 3개월 연체 시 압류·강제 매각</div>';
    /* 카테고리 탭 5개 */
    h += '<div class="ulx-tabs" role="tablist">';
    CATS.forEach(function (c) {
      var n = assets.filter(function (a) { return a.cat === c; }).length;
      var on = (c === tab);
      h += '<button type="button" class="ulx-tab' + (on ? ' on' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-a="ulAct" data-id="ulTab" data-cat="' + c + '">'
        + '<span>' + escH(CAT_META[c].label) + '</span>' + (n ? '<span class="ulx-n">' + n + '점</span>' : '') + '</button>';
    });
    h += '</div>';
    if (!tab) { h += '<div class="ulx-empty">카테고리(요트·전용기·와인·아트·클럽)를 하나 고르면 보유·매입 목록이 표시됩니다.</div></div>'; return h; }
    /* 보유 목록 */
    h += '<div class="ulx-cat-h">' + escH(meta.icon + ' 보유 ' + meta.name + ' · ' + owned.length + '점') + '</div>';
    if (owned.length) {
      owned.forEach(function (a) { h += assetRowHtml(s, a); });
    } else {
      h += '<div class="ulx-empty">보유 중인 ' + escH(meta.name) + ' 자산이 없습니다 — 아래 카탈로그에서 매입하세요.</div>';
    }
    /* 매입 카탈로그 */
    h += '<div class="ulx-cat-h">' + escH(meta.icon + ' ' + meta.name + ' 매입') + '</div>';
    DEFS[tab].forEach(function (d) { h += catalogRowHtml(s, d); });
    h += '<div class="ulx-note">모든 가격·유지비·연회비·감정비·경매 수수료는 물가(×π) 연동 · 월 유지비는 매월 자동 차감(현금 부족 시 연체 경고 → 3개월 연체 압류·강제 매각) · 감정가가 순자산·상속재산에 합산됩니다.</div>';
    h += '</div>';
    return h;
  }
  function summaryText(s) {
    var st = s && s.ultraLux;
    if (!st || st.v !== 225) return '품격 0/100 · 0점';
    return '품격 ' + prestigeOf(s) + '/100 · ' + (st.assets ? st.assets.length : 0) + '점 · ' + won(ulNetValue(s));
  }

  /* ─────────────────────────── 엔진 훅 등록 ─────────────────────────── */
  try {
    if (sim._int) {
      sim._int.ulNetValue = ulNetValue;
      sim._int.ulAssetBreakdown = ulAssetBreakdown;
      sim._int.ulAssetDetail = ulAssetDetail;
      sim._int.ulOnRenounce = ulOnRenounce;
      sim._int.ulTravelOption = ulTravelOption;
    }
  } catch (eInt) {}
  /* dailyBus 등록 — priority 66 (214=64, 215/216 등과 구분) */
  try {
    if (sim.dailyBus && sim.dailyBus.register) sim.dailyBus.register('ultraLuxuryB225', 66, function (s, d) { try { return tick(s, d); } catch (e) { return null; } });
  } catch (eReg) {}

  var API = {
    v: 225, VERSION: VERSION,
    CATS: CATS, CAT_META: CAT_META, DEFS: DEFS, DEFMAP: DEFMAP,
    BUFF_CAP: BUFF_CAP, SELL_FEE: SELL_FEE, AUCTION_FEE: AUCTION_FEE,
    WINE_MIN_HOLD: WINE_MIN_HOLD, ART_MIN_HOLD: ART_MIN_HOLD, CLUB_MIN_HOLD: CLUB_MIN_HOLD,
    REPOSSESS_MONTHS: REPOSSESS_MONTHS, CREW_SALARY: CREW_SALARY,
    ensure: ensure, freshState: freshState,
    valueOf: valueOf, saleValueOf: saleValueOf, proceedsOf: proceedsOf, feeOf: feeOf,
    monthlyDueOf: monthlyDueOf, totalMonthlyDue: totalMonthlyDue,
    prestigeOf: prestigeOf, jetPrestigeOf: jetPrestigeOf, buffOf: buffOf,
    ulNetValue: ulNetValue, ulAssetBreakdown: ulAssetBreakdown, ulAssetDetail: ulAssetDetail,
    ulOnRenounce: ulOnRenounce, ulTravelOption: ulTravelOption,
    tick: tick, monthUpkeep: monthUpkeep,
    buy: buy, sell: sellAsset, toggleCrew: toggleCrew, yachtParty: yachtParty,
    toggleWineCare: toggleWineCare, wineTaste: wineTaste, artAppraise: artAppraise,
    artExhibit: artExhibit, clubNetwork: clubNetwork, doAction: doAction,
    act: act, attach: attach, panelHtml: panelHtml, summary: summaryText,
    _t: {act, attach, setTab: function (c) { if (CAT_META[c]) _ui.tab = c; }, getTab: function () { return _ui.tab; }, grantBuff: grantBuff}
  };
  sim.ultraLux = API;
  root.RW_ULTRA_LUX = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
