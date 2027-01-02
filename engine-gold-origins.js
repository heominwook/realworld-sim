/* [B300a] 👑 금수저 25종 가문 배경 모듈 + 가문 신탁 폐지 — RW_GOLD_ORIGINS b300a-1.0.0
 *  - 금수저(tierId==='gold') 전용 **25종 가문 배경**(5대 분류: asset/corp/fin/public/media).
 *  - 기존의 억지 동네 세금(parentLand)·가문 신탁 동결 금고(parentTrustB269)·고정 부모 사업체 배당(300만/월)을
 *    새 금수저 출발에서는 쓰지 않는다: applyOrigin() 이 p.flags.parentLand/parentBusiness 를 끄고, 출생지 구역을
 *    원래 소유주(중립/초기 세력)로 되돌리고, 배경별 현실적 시작 현금(3천만~15억) + 부모 가문 자산/지분(데이터) +
 *    성년(19~59세) 월 가문 지원금 + 고유 특전(능력치·인맥·각 시스템 보너스 계수) + 리스크(데이터·함수)를 부여한다.
 *  - 기존 세이브의 parentTrustB269 잔액은 migrateLegacyParentTrust() 로 가문 자산(지분·부동산)으로 안전 전환
 *    (현금 입금 0원 · 잔액 0원 · 총가치 보존 · 재실행 시 추가 전환 0).
 *  - 기존 engine-sim.js / app.js 는 **한 줄도 고치지 않는다**: dailyBus 등록(월 가문 지원금) + sim.newGame 래퍼(opts.goldOriginId/originId)만.
 *  - 돈 복사 0원: applyOrigin 멱등(같은 배경 재적용 시 변동 0), 다른 배경 전환은 '갓 시작한 상태(base 스냅샷 존재·지원금 0원)'에서만
 *    허용하고 base 로 되돌린 뒤 적용한다. 진행된 세이브(나이>2세·신탁 잔액>0)에는 현금/능력치를 다시 지급하지 않는다(legacy 모드).
 *  - 공개 전역: window.RW_GOLD_ORIGINS = { v, LIST, CATEGORIES, getById, pickRandom, applyOrigin, summary,
 *      migrateLegacyParentTrust, isBusinessEligible, isLargestShareholder, familyEstate, riskProfile, tickSupport, ... }
 *  - 로드 순서: index.html engine-sim.js 뒤 · app.js 앞 (스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b300a-1.0.0';
  var GO_V = 300;
  if (root.RW_GOLD_ORIGINS && root.RW_GOLD_ORIGINS.v === GO_V) return;
  var sim = root.RW_SIM || null;
  var DAY_MIN = 1440;
  var SUPPORT_MIN_AGE = 19;
  var SUPPORT_MAX_AGE = 60;

  /* ─────────────────────────── 공통 헬퍼 ─────────────────────────── */
  function nnum(v, d) { v = +v; return isFinite(v) ? v : (d == null ? 0 : d); }
  function r0(v) { return Math.round(nnum(v, 0)); }
  function clamp(v, a, b) { v = nnum(v, a); return v < a ? a : (v > b ? b : v); }
  function fmtWon(n) {
    try { if (sim && sim._int && typeof sim._int.fmtWonX === 'function') return sim._int.fmtWonX(n); } catch (e) {}
    n = nnum(n, 0); var a = Math.abs(Math.round(n)); var neg = n < 0;
    if (a >= 1e12) return (neg ? '-' : '') + (Math.round(a / 1e11) / 10) + '조원';
    if (a >= 1e8) return (neg ? '-' : '') + (Math.round(a / 1e7) / 10) + '억원';
    if (a >= 1e4) return (neg ? '-' : '') + Math.round(a / 1e4).toLocaleString('ko-KR') + '만원';
    return (neg ? '-' : '') + a.toLocaleString('ko-KR') + '원';
  }
  function cloneAssets(arr) {
    return (arr || []).map(function (a) {
      return { kind: a.kind || 'asset', label: a.label || '', value: r0(a.value), stakePct: a.stakePct != null ? +a.stakePct : undefined, detail: a.detail || '' };
    });
  }
  function copyStats(st) {
    var o = {}; if (!st) return o;
    Object.keys(st).forEach(function (k) { if (typeof st[k] === 'number') o[k] = st[k]; });
    return o;
  }
  function cap(s) { return (s && s.player) || null; }
  function ageOfState(s) { try { return (sim && sim.ageOf) ? sim.ageOf(s) : 18; } catch (e) { return 18; } }
  function dtOf(s) { try { if (sim && sim.dt) return sim.dt(s.clock); } catch (e) {} var d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; }
  function stateHash(s) {
    var x = 2166136261 >>> 0;
    function mix(str) { str = String(str || ''); for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } }
    try { mix(s && s.player ? s.player.name : ''); mix(s && s.player ? s.player.regionId : ''); mix(s && s.createdAt ? s.createdAt : ''); mix(s && s.clock ? Math.round(s.clock / DAY_MIN) : 0); } catch (e) {}
    return x >>> 0;
  }

  /* ─────────────────────────── 분류 (5종) ─────────────────────────── */
  var CATEGORIES = [
    { id: 'asset', label: '자산·부동산', name: '자산·부동산', icon: '🏢', desc: '건물·땅·건설·관광·생활 인프라를 대물림하는 자산형 가문' },
    { id: 'corp', label: '기업·오너', name: '기업·오너', icon: '👑', desc: '실기업 지분과 경영권을 승계하는 오너 가문' },
    { id: 'fin', label: '금융·투자', name: '금융·투자', icon: '💹', desc: '투자·여신·회계로 자본을 굴리는 금융 명문가' },
    { id: 'public', label: '공직·전문직', name: '공직·전문직', icon: '🏛️', desc: '정계·관가·법조·의료·군·학계의 전문직 명문가' },
    { id: 'media', label: '미디어·글로벌·생활', name: '미디어·글로벌·생활', icon: '📡', desc: '여론·셀럽·외식·무역·글로벌·지역 토호 가문' }
  ];
  var CAT_MAP = {};
  CATEGORIES.forEach(function (c) { CAT_MAP[c.id] = c; });

  /* ─────────────────────────── 특전 계수 라벨 ─────────────────────────── */
  var BONUS_LABELS = {
    realestate_insight: '부동산·경매 정보',
    biz_bid: '공공입찰·수의계약 가산',
    loan_benefit: '대출 금리 우대(%p)',
    construction_cost: '건설 원가 절감(%)',
    hotel_tourism: '관광·숙박·항공 사업(%)',
    global_language: '어학·외국어 가산',
    media_image: '여론·이미지 방어(%)',
    parking_cash: '생활 인프라 현금흐름(%)',
    biz_startup: '창업 성공·초기 매출(%)',
    finance_ma: 'M&A·기업금융 가산',
    job_hire: '취업 서류·면접 가산',
    politics_appoint: '고위공직 임명·내 라인 가산',
    invest_info: '투자 정보 우위',
    job_promo: '승진 가산',
    biz_export: '수출·해외 거래(%)',
    semi_rnd: '반도체·소부장 R&D(%)',
    it_tech: '개발·AI·IT 적성',
    edu_grad: '대학원·논문 속도(%)',
    retail_md: '유통·MD·상권 감각',
    media_income: '광고·협찬 수입(%)',
    trade_network: '무역·해운 거래처',
    pharma_rnd: '제약·바이오 인허가(%)',
    medical_exam: '의·치·한 수련 가산',
    academia_research: '연구·논문·특허(%)',
    invest_return: '투자 수익률(%p)',
    finance_credit: '여신·심사·자금조달 가산',
    accounting_tax: '회계·절세·감사 가산',
    edu_gpa: '내신·학점(%)',
    politics_elect: '선거 가산',
    job_special: '추천 특채 가산',
    puborg_hire: '공공기관 채용 가산',
    legal_exam: '법조 시험 가산',
    legal_defense: '소송·송무 방어 가산',
    medical_clinic: '개원 브랜드·초기 환자(%)',
    military_academy: '사관학교·경찰대 가산',
    military_promo: '진급 가산',
    academia_prof: '교수 임용 가산',
    edu_csat: '수능 준비도 가산',
    sports_train: '운동·체력 성장(%)',
    biz_franchise: '프랜차이즈·요식 경영(%)',
    global_overseas: '해외 진출·유학 가산',
    land_farm: '농축수산 수익(%)',
    land_local: '지역 민심·지자체 가산'
  };

  /* ─────────────────────────── 25종 가문 배경 원본 데이터 ─────────────────────────── */
  var RAW = [
    /* ══════════ 1. 자산·부동산 (4종) ══════════ */
    {
      id: 'realestate', cat: 'asset', name: '부동산·자산가', icon: '🏢', weight: 5,
      concept: '강남·도심 빌딩과 땅을 대물림하는 임대 자산가 집안',
      desc: '부모 명의의 오피스 빌딩·상가·토지를 임대해 월세와 보증금으로 현금이 흐르는 집안. 건물이 곧 자산이자 신용이다.',
      cash: 800000000, supportMonthly: 5000000, parentShare: 0,
      asset: '부모 명의 오피스 빌딩 3동·상가 8개 (약 740억원)',
      parentAssets: [
        { kind: 'realestate', label: '강남·도심 오피스 빌딩 3동', value: 52000000000 },
        { kind: 'realestate', label: '분당·광교 상가 8개', value: 18000000000 },
        { kind: 'financial', label: '임대보증금·운용자금', value: 4000000000 }
      ],
      stats: { business: 6, knowledge: 2, charm: 2 },
      traits: ['집주인 집안'],
      bonuses: { realestate_insight: 15, biz_bid: 5, loan_benefit: 0.3 },
      connections: [
        { name: '건물주·자산관리 인맥', desc: '중개·감정평가·세무·시설관리 거래처' },
        { name: '시중은행 PB 센터', desc: '고액 자산가 전담 PB 소개' }
      ],
      perks: [
        { name: '부동산·경매 정보 우위 +15', desc: '경매·급매·재개발 정보와 감정·중개 인맥' },
        { name: '건물 담보 대출 금리 우대 +0.3%p', desc: '은행 PB·지점장 네트워크' },
        { name: '임대·상권 감각', desc: '상가·빌딩 임대 수익 판단 유리' }
      ],
      risks: [
        { id: 'prop_tax', icon: '🧾', name: '보유세·종부세', desc: '다주택·고가 건물 보유세 부담이 매년 커진다', level: 3 },
        { id: 'vacancy', icon: '🏚️', name: '공실·임대료 하락', desc: '경기 침체 시 공실과 임대료 하락이 겹친다', level: 2 },
        { id: 'rate', icon: '📈', name: '금리 상승', desc: '건물 담보 대출 이자 부담이 커진다', level: 2 }
      ],
      businessEligible: false, largestShareholder: false
    },
    {
      id: 'devbuilder', cat: 'asset', name: '건설·시공·디벨로퍼', icon: '🏗️', weight: 4,
      concept: '재개발·재건축·토목을 직접 시공하는 건설 오너 집안',
      desc: '시행·시공사 지분을 쥐고 재개발·토지 매입·공공발주를 하는 건설 오너 집안. 현장과 발주처가 곧 밥줄이다.',
      cash: 600000000, supportMonthly: 4000000, parentShare: 62,
      asset: '종합건설사 지분 62% · 보유 토지·장비·사옥 (약 630억원)',
      parentAssets: [
        { kind: 'equity', label: '종합건설사 지분 62%', value: 42000000000, stakePct: 62 },
        { kind: 'realestate', label: '보유 토지·장비·사옥', value: 21000000000 }
      ],
      stats: { business: 5, health: 3, martial: 2 },
      traits: ['현장 체질'],
      bonuses: { construction_cost: 12, biz_bid: 15, realestate_insight: 8 },
      connections: [
        { name: '건설·시공·건자재 인맥', desc: '협력업체·레미콘·철근·골조 거래처' },
        { name: '공공 발주처·재개발 조합', desc: '입찰·수의계약·정비사업 정보' }
      ],
      perks: [
        { name: '공공입찰·수의계약 가산 +15', desc: '발주처·입찰 정보와 실적 인맥' },
        { name: '건설 원가 절감 +12%', desc: '자재·노무·장비 조달 단가 우위' },
        { name: '재개발·토지 정보', desc: '정비사업·토지 매입 정보 우위' }
      ],
      risks: [
        { id: 'pf', icon: '🏚️', name: '부동산 PF 경색·미분양', desc: '시행 프로젝트 자금 경색과 미분양 적체', level: 3 },
        { id: 'rate', icon: '📈', name: '금리 급등', desc: '브리지론·PF 이자 부담 급증', level: 2 },
        { id: 'cost', icon: '🧱', name: '원자재·인건비 상승', desc: '공사비 급등으로 수익성이 훼손된다', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'hotelresort', cat: 'asset', name: '호텔·리조트·항공', icon: '✈️', weight: 3,
      concept: '호텔·리조트·면세·항공을 거느린 관광·레저 집안',
      desc: '호텔·리조트 체인과 관광·면세 사업을 운영하는 집안. VIP 접객 인맥과 브랜드가 자산이다.',
      cash: 400000000, supportMonthly: 3500000, parentShare: 38,
      asset: '호텔·리조트 체인 지분 38% · 리조트 부지 · 면세 사업 자금 (약 420억원)',
      parentAssets: [
        { kind: 'equity', label: '호텔·리조트 체인 지분 38%', value: 26000000000, stakePct: 38 },
        { kind: 'realestate', label: '제주·강원 리조트 부지', value: 14000000000 },
        { kind: 'financial', label: '면세·여행 사업 운용자금', value: 2000000000 }
      ],
      stats: { charm: 6, business: 4 },
      traits: ['접객 명가'],
      bonuses: { hotel_tourism: 15, global_language: 8, media_image: 5 },
      connections: [
        { name: '호텔·항공·여행사 인맥', desc: '항공사 임원·여행사 대표·면세점 거래처' },
        { name: 'VIP 접객 네트워크', desc: '외빈·연회·행사 소개' }
      ],
      perks: [
        { name: '관광·숙박·항공 사업 +15%', desc: '객실·면세·항공 수요와 단가 판단 우위' },
        { name: '어학·외국어 가산 +8', desc: '외국인 접객·해외 호텔 인맥' },
        { name: 'VIP 접객·행사 인맥', desc: '호텔·리조트 연회와 스태프 운영 경험' }
      ],
      risks: [
        { id: 'pandemic', icon: '🦠', name: '감염병·계절 변동', desc: '여행 수요가 끊기면 매출이 급감한다', level: 3 },
        { id: 'cycle', icon: '📉', name: '경기·환율 변동', desc: '경기와 환율에 따라 해외 수요가 출렁인다', level: 2 },
        { id: 'capex', icon: '🏨', name: '시설 투자·감가', desc: '노후 객실 리모델링과 감가상각 부담', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'parkingbldg', cat: 'asset', name: '주차·빌딩관리·렌터카', icon: '🅿️', weight: 3,
      concept: '주차장·빌딩관리·렌터카로 매일 현금이 들어오는 생활 인프라 집안',
      desc: '화려하진 않아도 주차장·빌딩관리·렌터카에서 매일 현금이 들어오는 생활 인프라 집안. 현금흐름이 끝판왕이다.',
      cash: 300000000, supportMonthly: 3000000, parentShare: 51,
      asset: '주차·빌딩관리·렌터카 법인 지분 51% · 시내 주차장 부지 6곳 (약 300억원)',
      parentAssets: [
        { kind: 'equity', label: '주차·빌딩관리·렌터카 법인 지분 51%', value: 18000000000, stakePct: 51 },
        { kind: 'realestate', label: '시내 주차장 부지 6곳', value: 12000000000 }
      ],
      stats: { business: 5, health: 2 },
      traits: ['현금흐름 달인'],
      bonuses: { parking_cash: 15, biz_startup: 5, construction_cost: 4 },
      connections: [
        { name: '빌딩 관리·경비·미화 인맥', desc: '용역·시설관리 계약 거래처' },
        { name: '렌터카·정비 네트워크', desc: '차량 조달·정비·보험 단가 우위' }
      ],
      perks: [
        { name: '생활 인프라 현금흐름 +15%', desc: '주차·관리·렌터카의 매일 현금 수익' },
        { name: '시설·건물 관리 노하우', desc: '원가와 용역 단가를 꿰고 있다' },
        { name: '렌터카·차량 조달 인맥', desc: '차량 구매·정비·보험 우대' }
      ],
      risks: [
        { id: 'labor', icon: '👷', name: '인건비·감가', desc: '관리 용역 인건비와 차량·시설 감가 부담', level: 2 },
        { id: 'competition', icon: '⚔️', name: '경쟁 과열', desc: '주차·렌터카 업체 간 가격 경쟁', level: 2 },
        { id: 'accident', icon: '🚗', name: '차량 사고·정비', desc: '렌터카 사고·보험·정비 비용 리스크', level: 2 }
      ],
      businessEligible: true, largestShareholder: false
    },

    /* ══════════ 2. 기업·오너 (6종) ══════════ */
    {
      id: 'chaebol', cat: 'corp', name: '재벌·대기업 오너', icon: '👑', weight: 1,
      concept: '상장 그룹 지분과 경영권을 승계하는 최상위 오너 집안',
      desc: '지주회사와 계열 상장사 지분으로 그룹을 지배하는 최상위 오너 집안. 경영권 승계와 상속세가 인생의 큰 산이다.',
      cash: 1500000000, supportMonthly: 10000000, parentShare: 31,
      asset: '그룹 지주회사 지분 31% · 계열 상장사 지분 · 본사 사옥 (약 3,350억원)',
      parentAssets: [
        { kind: 'equity', label: '그룹 지주회사 지분 31%', value: 210000000000, stakePct: 31 },
        { kind: 'equity', label: '계열 상장사 지분 묶음', value: 95000000000, stakePct: 18 },
        { kind: 'realestate', label: '본사 사옥·그룹 부동산', value: 30000000000 }
      ],
      stats: { business: 8, politics: 5, charm: 4 },
      traits: ['오너 3세', '그룹 인맥'],
      bonuses: { finance_ma: 15, biz_bid: 12, job_hire: 10, politics_appoint: 8, media_image: 10, invest_info: 10 },
      connections: [
        { name: '그룹 임원·사외이사', desc: '계열사 인사·승진·경영권 경쟁' },
        { name: '정관계·법무·회계법인', desc: '대형 로펌·회계법인·정책 인맥' },
        { name: '주요 기관투자자', desc: '외국인·연기금 펀드 소개' }
      ],
      perks: [
        { name: 'M&A·기업금융 가산 +15', desc: '딜 소싱·인수·합병 자본 인맥' },
        { name: '취업·승진·기관 인맥 +10', desc: '계열사 채용·임원 추천' },
        { name: '여론 방어 +10% · 투자 정보 +10', desc: '홍보·법무·증권 리서치 인맥' }
      ],
      risks: [
        { id: 'watchdog', icon: '🏛️', name: '공정위·국세청 조사', desc: '일감 몰아주기·탈세·불공정거래 조사', level: 3 },
        { id: 'inherit_tax', icon: '💰', name: '상속세 폭탄', desc: '수천억 상속세와 최대주주 할증평가', level: 3 },
        { id: 'cycle', icon: '📉', name: '실적 부진 동반 하락', desc: '계열사 실적이 나빠지면 지분가치가 함께 빠진다', level: 3 },
        { id: 'scandal', icon: '📰', name: '총수 스캔들', desc: '구설·비위가 그룹 전체 평판을 흔든다', level: 2 }
      ],
      businessEligible: false, largestShareholder: true
    },
    {
      id: 'manufacturer', cat: 'corp', name: '중견·알짜 제조기업', icon: '🏭', weight: 4,
      concept: '탄탄한 비상장 중견 제조사를 30년 키워낸 오너 집안',
      desc: '비상장 중견 제조사를 30년 키워낸 오너 집안. 현장·기술·납품처가 탄탄하고 가업승계 공제 대상이다.',
      cash: 400000000, supportMonthly: 3000000, parentShare: 72,
      asset: '중견 제조사 지분 72% · 공장 부지·설비 (약 480억원)',
      parentAssets: [
        { kind: 'equity', label: '중견 제조사 지분 72%', value: 33000000000, stakePct: 72 },
        { kind: 'realestate', label: '공장 부지·설비', value: 15000000000 }
      ],
      stats: { business: 6, knowledge: 3, health: 2 },
      traits: ['현장형 오너'],
      bonuses: { biz_startup: 8, job_promo: 8, biz_export: 8, semi_rnd: 5 },
      connections: [
        { name: '협력사·납품처 인맥', desc: '대기업 1차 벤더·부품 발주처' },
        { name: '산업단지·지자체', desc: '공장 인허가·지원금·세제 정보' }
      ],
      perks: [
        { name: '창업·공장 경영 +8%', desc: '생산·품질·납기 관리 노하우' },
        { name: '승진·임원 루트 +8', desc: '제조 현장 출신 임원 승진 우대' },
        { name: '수출·납품 거래 +8%', desc: '해외 바이어·부품 수출 인맥' }
      ],
      risks: [
        { id: 'cycle', icon: '📉', name: '경기 침체', desc: '주문 감소와 가동률 하락', level: 2 },
        { id: 'price', icon: '🏷️', name: '납품 단가 인하', desc: '발주처 단가 압박', level: 2 },
        { id: 'labor', icon: '👷', name: '노사·원가 상승', desc: '임금·원자재·전기료 상승', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'itplatform', cat: 'corp', name: 'IT·플랫폼·스타트업', icon: '💻', weight: 4,
      concept: '벤처 엑싯과 테크 지분을 가진 창업가 집안',
      desc: '벤처 엑싯과 상장 플랫폼 지분을 가진 테크 창업가 집안. 개발·AI 적성과 엔젤투자 인맥이 무기다.',
      cash: 800000000, supportMonthly: 4000000, parentShare: 24,
      asset: '상장 플랫폼사 지분 24% · 비상장 테크 지분 · 엔젤투자금 (약 650억원)',
      parentAssets: [
        { kind: 'equity', label: '상장 플랫폼사 지분 24%', value: 48000000000, stakePct: 24 },
        { kind: 'equity', label: '비상장 테크 스타트업 지분', value: 12000000000, stakePct: 35 },
        { kind: 'financial', label: '엔젤투자·운용자금', value: 5000000000 }
      ],
      stats: { knowledge: 6, business: 5, charm: 2 },
      traits: ['테크 창업 가문'],
      bonuses: { it_tech: 15, biz_startup: 15, invest_info: 8, job_hire: 5 },
      connections: [
        { name: '벤처캐피털·엔젤 인맥', desc: '시드·시리즈 투자 유치 소개' },
        { name: '개발자·테크 커뮤니티', desc: 'CTO·스타트업 대표 네트워크' }
      ],
      perks: [
        { name: '개발·AI·IT 적성 +15', desc: '코딩·제품·플랫폼 감각' },
        { name: '창업·스타트업 성공 +15%', desc: '초기 제품·투자 유치 노하우' },
        { name: '투자·엔젤 인맥 +8', desc: '테크 종목 정보와 엔젤투자 소개' }
      ],
      risks: [
        { id: 'tech', icon: '⚡', name: '기술 변화·밸류에이션 폭락', desc: '기술 세대교체와 버블 붕괴', level: 3 },
        { id: 'dilution', icon: '📊', name: '스톡옵션·지분 희석', desc: '투자·스톡옵션으로 지분율 하락', level: 2 },
        { id: 'competition', icon: '⚔️', name: '경쟁 심화', desc: '플랫폼 경쟁·규제 강화', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'semicon', cat: 'corp', name: '반도체·소부장', icon: '🔬', weight: 2,
      concept: '글로벌 공급망에 납품하는 반도체·소부장 오너 집안',
      desc: '반도체 장비·부품·소재를 글로벌 공급망에 납품하는 소부장 오너 집안. 공학·연구 인맥이 최상이다.',
      cash: 700000000, supportMonthly: 4000000, parentShare: 29,
      asset: '소부장 상장사 지분 29% · 클린룸·공장 설비 (약 620억원)',
      parentAssets: [
        { kind: 'equity', label: '소부장 상장사 지분 29%', value: 40000000000, stakePct: 29 },
        { kind: 'business', label: '클린룸·공장 설비', value: 22000000000 }
      ],
      stats: { knowledge: 7, business: 4 },
      traits: ['공학 가풍'],
      bonuses: { semi_rnd: 15, it_tech: 8, biz_export: 10, edu_grad: 8 },
      connections: [
        { name: '반도체·소재 연구 인맥', desc: '연구소·대학 연구실 공동 R&D' },
        { name: '글로벌 장비·소재 구매처', desc: '해외 팹·장비사 바이어' }
      ],
      perks: [
        { name: '반도체·소부장 R&D +15%', desc: '공정·소재·장비 기술 판단 우위' },
        { name: '수출·해외 납품 +10%', desc: '글로벌 공급망 거래처' },
        { name: '공학·대학원 적성 +8', desc: '연구실·대학원 루트 우대' }
      ],
      risks: [
        { id: 'semi_cycle', icon: '📉', name: '반도체 사이클', desc: '다운사이클 시 발주와 단가 급락', level: 3 },
        { id: 'capex', icon: '🏭', name: '설비투자 부담', desc: '고가 장비·클린룸 투자비', level: 2 },
        { id: 'export_ctl', icon: '🚧', name: '수출 통제', desc: '해외 규제·공급망 재편 리스크', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'retailmalls', cat: 'corp', name: '유통·백화점·이커머스', icon: '🛍️', weight: 3,
      concept: '백화점·대형몰·이커머스 유통망을 가진 집안',
      desc: '백화점·대형몰·이커머스 유통망과 물류센터를 가진 집안. 상권·MD·소비 트렌드를 읽는 감각이 무기다.',
      cash: 700000000, supportMonthly: 4000000, parentShare: 27,
      asset: '유통 그룹 상장 지분 27% · 백화점·물류센터 부동산 (약 640억원)',
      parentAssets: [
        { kind: 'equity', label: '유통 그룹 상장 지분 27%', value: 38000000000, stakePct: 27 },
        { kind: 'realestate', label: '백화점·물류센터 부동산', value: 26000000000 }
      ],
      stats: { business: 6, charm: 4 },
      traits: ['상권 감각'],
      bonuses: { retail_md: 15, biz_startup: 8, media_income: 6, trade_network: 5 },
      connections: [
        { name: '입점사·브랜드 MD 인맥', desc: '패션·식품·뷰티 브랜드 담당자' },
        { name: '물류·유통 거래처', desc: '3PL·납품·상권 부동산 인맥' }
      ],
      perks: [
        { name: '유통·MD·상권 감각 +15', desc: '입점·판기·가격 전략 판단 우위' },
        { name: '창업·소매 사업 +8%', desc: '유통망·납품 루트 활용' },
        { name: '광고·협찬 수입 +6%', desc: '브랜드·쇼룸 홍보 시너지' }
      ],
      risks: [
        { id: 'consume', icon: '📉', name: '소비 침체', desc: '내수 위축으로 매출 감소', level: 2 },
        { id: 'rent', icon: '🏬', name: '오프라인 임대료', desc: '대형 점포 임대료·관리비 부담', level: 2 },
        { id: 'pricewar', icon: '⚔️', name: '가격 경쟁', desc: '이커머스·대형마트 출혈 경쟁', level: 2 }
      ],
      businessEligible: false, largestShareholder: true
    },
    {
      id: 'pharma', cat: 'corp', name: '제약·바이오·헬스케어', icon: '💊', weight: 3,
      concept: '신약·의료기기·건강기능식품 기업을 가진 헬스케어 집안',
      desc: '신약·의료기기·건강기능식품 기업을 가진 헬스케어 집안. 연구·임상·인허가 루트가 강점이다.',
      cash: 600000000, supportMonthly: 3500000, parentShare: 26,
      asset: '제약 상장사 지분 26% · 바이오·헬스케어 비상장 지분 (약 480억원)',
      parentAssets: [
        { kind: 'equity', label: '제약 상장사 지분 26%', value: 34000000000, stakePct: 26 },
        { kind: 'business', label: '바이오·헬스케어 비상장 지분', value: 14000000000 }
      ],
      stats: { knowledge: 7, business: 4, health: 2 },
      traits: ['의약 가풍'],
      bonuses: { pharma_rnd: 15, medical_exam: 6, edu_grad: 8, academia_research: 8 },
      connections: [
        { name: '제약·바이오 연구 인맥', desc: '임상·인허가·특허 자문' },
        { name: '병원·의료진 네트워크', desc: '임상시험·처방·학회 인맥' }
      ],
      perks: [
        { name: '제약·바이오 인허가 +15%', desc: '임상 설계·허가·특허 노하우' },
        { name: '의약·연구 적성 +8', desc: '대학원·연구·보건의료 루트' },
        { name: '의료·병원 인맥 +6', desc: '임상·개원 자문 네트워크' }
      ],
      risks: [
        { id: 'trial', icon: '🧪', name: '임상 실패·규제', desc: '임상 실패와 허가 지연 리스크', level: 3 },
        { id: 'rnd_loss', icon: '📉', name: '장기 R&D 적자', desc: '신약 개발 장기 적자', level: 2 },
        { id: 'approval', icon: '⏳', name: '허가 지연', desc: '식약처·해외 승인 지연', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },

    /* ══════════ 3. 금융·투자 (3종) ══════════ */
    {
      id: 'investhouse', cat: 'fin', name: '투자·금융 명문가(PEF/VC 통합)', icon: '📈', weight: 4,
      concept: 'PEF·VC와 대형 딜을 다루는 투자 명문가',
      desc: '사모펀드(PEF)·벤처캐피털(VC)과 대형 금융 딜을 다루는 집안. 딜 소싱·기업 인수·자본 시장 인맥이 무기다.',
      cash: 1000000000, supportMonthly: 5000000, parentShare: 15,
      asset: '운용사·펀드 지분 · 포트폴리오 기업 지분 15% · 사옥 (약 1,020억원)',
      parentAssets: [
        { kind: 'financial', label: '운용사·펀드 지분', value: 60000000000 },
        { kind: 'equity', label: '포트폴리오 기업 지분', value: 30000000000, stakePct: 15 },
        { kind: 'realestate', label: '여의도·강남 사옥', value: 12000000000 }
      ],
      stats: { business: 7, knowledge: 5, politics: 3 },
      traits: ['자본 시장 인맥'],
      bonuses: { invest_info: 15, finance_ma: 15, invest_return: 12, loan_benefit: 0.5 },
      connections: [
        { name: 'PEF·VC 심사역 인맥', desc: '딜 소싱·공동투자·인수 자문' },
        { name: '증권사 IB·기관투자자', desc: 'IPO·블록딜·자금 조달' }
      ],
      perks: [
        { name: '투자 정보 우위 +15', desc: '딜·IPO·기관 수급 정보' },
        { name: 'M&A·기업금융 가산 +15', desc: '인수·합병·구조조정 노하우' },
        { name: '투자 수익률 +12%p · 대출 우대 +0.5%p', desc: '자본 시장·은행 인맥' }
      ],
      risks: [
        { id: 'crash', icon: '📉', name: '폭락장·레버리지', desc: '레버리지 청산·평가손실 확대', level: 3 },
        { id: 'rate_cycle', icon: '📈', name: '금리 사이클', desc: '고금리 장기화로 딜·회수 지연', level: 2 },
        { id: 'fss', icon: '🏛️', name: '금융당국 제재', desc: '불완전판매·이해상충 제재', level: 2 }
      ],
      businessEligible: false, largestShareholder: true
    },
    {
      id: 'secondfin', cat: 'fin', name: '제2금융(보험·카드·캐피탈)', icon: '💳', weight: 3,
      concept: '보험·카드·캐피탈로 여신·수신 네트워크를 쥔 집안',
      desc: '보험·카드·캐피탈·저축은행으로 여신·수신 네트워크를 쥔 집안. 자금 조달력과 금융 인맥이 강점이다.',
      cash: 800000000, supportMonthly: 4500000, parentShare: 22,
      asset: '금융지주·보험사 지분 22% · 카드·캐피탈 계열 지분 (약 640억원)',
      parentAssets: [
        { kind: 'equity', label: '금융지주·보험사 지분 22%', value: 44000000000, stakePct: 22 },
        { kind: 'financial', label: '카드·캐피탈 계열 지분', value: 20000000000 }
      ],
      stats: { business: 6, knowledge: 4 },
      traits: ['금융 네트워크'],
      bonuses: { finance_credit: 15, loan_benefit: 0.6, invest_info: 8, job_hire: 6 },
      connections: [
        { name: '금융사 임원·심사역', desc: '여신·상품·영업점 인맥' },
        { name: '설계사·에이전시 조직', desc: '보험 GA·카드 영업 조직' }
      ],
      perks: [
        { name: '여신·심사·자금조달 +15', desc: '대출 심사·한도·금리 협상 우위' },
        { name: '대출 금리 우대 +0.6%p', desc: '금융사 인맥' },
        { name: '금융권 취업·투자 정보 +8', desc: '금융권 채용·상품 정보' }
      ],
      risks: [
        { id: 'delinq', icon: '📉', name: '연체율 급등', desc: '대출 부실·연체율 상승', level: 3 },
        { id: 'fss', icon: '🏛️', name: '금감원 규제', desc: '건전성·내부통제·영업 제재', level: 3 },
        { id: 'soundness', icon: '📊', name: '건전성 이슈', desc: '자본비율·유동성 압박', level: 2 }
      ],
      businessEligible: false, largestShareholder: true
    },
    {
      id: 'accounting', cat: 'fin', name: '회계·세무·컨설팅(빅4 파트너)', icon: '📊', weight: 3,
      concept: '빅4 파트너와 세무·회계법인을 배출한 전문가 집안',
      desc: '글로벌 회계법인(빅4) 파트너와 세무·회계법인을 배출한 전문가 집안. 숫자·절세·감사·재무 실사에 강하다.',
      cash: 150000000, supportMonthly: 2500000, parentShare: 0,
      asset: '회계·세무법인 파트너 지분 · 금융저축·사옥 보증금 (약 130억원)',
      parentAssets: [
        { kind: 'business', label: '회계·세무법인 파트너 지분', value: 8000000000 },
        { kind: 'financial', label: '저축·투자·사옥 보증금', value: 5000000000 }
      ],
      stats: { knowledge: 6, business: 5, charm: 2 },
      traits: ['숫자에 강한 집안'],
      bonuses: { accounting_tax: 15, finance_ma: 10, edu_gpa: 5, invest_info: 8 },
      connections: [
        { name: '회계·세무·컨설팅 인맥', desc: '빅4·법인 파트너·재경 임원' },
        { name: '상장사 재무·감사 팀', desc: '재무제표·공시·내부회계 정보' }
      ],
      perks: [
        { name: '회계·절세·감사 +15', desc: '재무제표·세무·회계 감각' },
        { name: 'M&A 실사·기업금융 +10', desc: '실사·가치평가·자문 노하우' },
        { name: '학점·투자 재무 분석 +5', desc: '재경·회계 공부에 유리' }
      ],
      risks: [
        { id: 'fine', icon: '⚖️', name: '과징금·징계', desc: '감사 실패·이해상충으로 징계', level: 2 },
        { id: 'lawsuit', icon: '📜', name: '책임 소송', desc: '자문·감사 책임 소송', level: 2 },
        { id: 'audit_fail', icon: '📉', name: '감사 실패', desc: '회계 부정·분식 리스크 노출', level: 2 }
      ],
      businessEligible: false, largestShareholder: false
    },

    /* ══════════ 4. 공직·전문직 (6종) ══════════ */
    {
      id: 'politics', cat: 'public', name: '정치권·고위공직', icon: '🏛️', weight: 3,
      concept: '현금은 소박하지만 정계·관가 인맥과 내 라인이 탄탄한 집안',
      desc: '현금은 소박하지만 국회·정부·당 인맥과 보좌진·고위공직 네트워크가 탄탄한 집안. 선거와 임명에서 강하다.',
      cash: 30000000, supportMonthly: 2000000, parentShare: 0,
      asset: '아파트·땅·예금 등 공직자 재산 (약 50억원)',
      parentAssets: [
        { kind: 'realestate', label: '아파트·땅·근저당', value: 3500000000 },
        { kind: 'financial', label: '예금·공직자 재산', value: 1500000000 }
      ],
      stats: { politics: 8, charm: 4, knowledge: 3 },
      traits: ['관가 인맥'],
      bonuses: { politics_elect: 15, politics_appoint: 15, media_image: 8, job_special: 8 },
      connections: [
        { name: '당·정책위·보좌진', desc: '공천·정책·법안 정보' },
        { name: '고위공직자·장차관', desc: '임명·인사·예산 인맥' },
        { name: '지연·학연 네트워크', desc: '지역 조직과 동문 인맥' }
      ],
      perks: [
        { name: '선거 가산 +15', desc: '조직·자금·유권자 네트워크' },
        { name: '고위공직 임명·내 라인 +15', desc: '관가 인맥과 추천' },
        { name: '여론·이미지 방어 +8%', desc: '언론·메시지 대응 경험' }
      ],
      risks: [
        { id: 'election', icon: '🗳️', name: '선거·청문회', desc: '선거 비용·검증·청문회 리스크', level: 3 },
        { id: 'audit', icon: '🔍', name: '국감·외부 압박', desc: '국정감사·특검·언론 보도', level: 3 },
        { id: 'scandal', icon: '📰', name: '스캔들', desc: '비리·인사 청탁 구설', level: 2 },
        { id: 'low_cash', icon: '💸', name: '현금 자산 적음', desc: '공직자 재산은 현금이 얇다', level: 1 }
      ],
      businessEligible: false, largestShareholder: false
    },
    {
      id: 'pubexec', cat: 'public', name: '공기업·공공기관 임원(354곳 직결)', icon: '🚇', weight: 4,
      concept: '공공기관 임원과 발주처 인맥으로 채용·입찰 정보가 먼저 오는 집안',
      desc: '공공기관·준정부기관 임원과 발주처 인맥으로 채용·특채·입찰 정보가 먼저 오는 집안.',
      cash: 50000000, supportMonthly: 2000000, parentShare: 0,
      asset: '지방 거점 아파트·상가 · 저축·연금 (약 40억원)',
      parentAssets: [
        { kind: 'realestate', label: '지방 거점 아파트·상가', value: 2500000000 },
        { kind: 'financial', label: '저축·연금·퇴직금', value: 1500000000 }
      ],
      stats: { politics: 5, knowledge: 4, business: 3 },
      traits: ['기관 인맥'],
      bonuses: { puborg_hire: 15, job_special: 12, biz_bid: 10, politics_appoint: 8 },
      connections: [
        { name: '공공기관 임원·인사팀', desc: '354개 공공기관 채용·추천 정보' },
        { name: '발주처·입찰 담당자', desc: '공공입찰·수의계약 정보' }
      ],
      perks: [
        { name: '공공기관 채용 가산 +15', desc: '채용 공고·인재상·면접 정보' },
        { name: '추천 특채 가산 +12', desc: '임원 추천·낙하산 루트' },
        { name: '공공입찰·수의계약 +10', desc: '발주처 인맥과 사업 정보' }
      ],
      risks: [
        { id: 'audit', icon: '🔍', name: '감사원·국감', desc: '채용 비리·입찰 담합 감사', level: 3 },
        { id: 'parachute', icon: '🪂', name: '낙하산 논란', desc: '임원 추천·낙하산 비판', level: 2 },
        { id: 'lobby', icon: '📰', name: '인사 청탁 노출', desc: '청탁·알선 구설', level: 2 }
      ],
      businessEligible: false, largestShareholder: false
    },
    {
      id: 'legal', cat: 'public', name: '법조인 명문가', icon: '⚖️', weight: 3,
      concept: '대법관·대형 로펌 대표를 배출한 법조 명문가',
      desc: '판검사·대형 로펌 대표를 배출한 법조 명문가. 법학 학습·법조 시험·송무 방어와 법조 인맥이 강점이다.',
      cash: 120000000, supportMonthly: 2500000, parentShare: 0,
      asset: '대형 로펌 파트너 지분 · 서초 사옥·아파트 (약 210억원)',
      parentAssets: [
        { kind: 'business', label: '대형 로펌 파트너 지분', value: 12000000000 },
        { kind: 'realestate', label: '서초 법조타운 사옥·아파트', value: 9000000000 }
      ],
      stats: { knowledge: 7, politics: 4, charm: 3 },
      traits: ['법조 명문'],
      bonuses: { legal_exam: 15, legal_defense: 12, politics_appoint: 6, edu_gpa: 5 },
      connections: [
        { name: '판검사·로펌 변호사', desc: '송무·형사·기업법무 자문' },
        { name: '법원·검찰 실무 인맥', desc: '소송 절차·기일 정보' }
      ],
      perks: [
        { name: '법조 시험 가산 +15', desc: '법학·변호사시험·사법시험 학습 우위' },
        { name: '소송·송무 방어 +12', desc: '변호인 선임·방어 전략 노하우' },
        { name: '고위공직 임명·학점 +6', desc: '법조 출신 공직 루트' }
      ],
      risks: [
        { id: 'corruption', icon: '⚖️', name: '부패·스캔들 타격 2배', desc: '법조인 비위는 여론 타격이 크다', level: 3 },
        { id: 'ethics', icon: '📜', name: '변호사 비리', desc: '수임 비리·이해상충 징계', level: 2 },
        { id: 'fame', icon: '📉', name: '평판 하락', desc: '법조 명문의 평판 리스크', level: 2 }
      ],
      businessEligible: false, largestShareholder: false
    },
    {
      id: 'medical', cat: 'public', name: '의료인 명문가(의·치·한)', icon: '🩺', weight: 4,
      concept: '대학병원장·개원의를 배출한 의료 명문가',
      desc: '대학병원장·개원의·치과·한의원을 배출한 의료 명문가. 의·치·한 수련과 개원 브랜드, 의료 인맥이 강점이다.',
      cash: 200000000, supportMonthly: 3000000, parentShare: 0,
      asset: '대형 의원·병원 지분 · 병원 건물·의료장비 (약 240억원)',
      parentAssets: [
        { kind: 'business', label: '대형 의원·병원 지분', value: 16000000000 },
        { kind: 'realestate', label: '병원 건물·의료장비', value: 8000000000 }
      ],
      stats: { knowledge: 7, health: 4, charm: 2 },
      traits: ['의사 집안'],
      bonuses: { medical_exam: 15, medical_clinic: 12, edu_gpa: 6, academia_research: 5 },
      connections: [
        { name: '대학병원 교수·전공의', desc: '수련·임용·학회 인맥' },
        { name: '개원의·의료기기 거래처', desc: '개원·장비·원무 노하우' }
      ],
      perks: [
        { name: '의·치·한 수련 가산 +15', desc: '의대·치대·한의대 수련 루트' },
        { name: '개원 브랜드·초기 환자 +12%', desc: '의료 명문 브랜드와 소개' },
        { name: '학점·연구 적성 +6', desc: '의학·보건 공부에 유리' }
      ],
      risks: [
        { id: 'malpractice', icon: '⚖️', name: '의료분쟁', desc: '진료·수술 분쟁과 배상', level: 2 },
        { id: 'clinic_loss', icon: '🏥', name: '병원 경영 적자', desc: '인건비·장비·임대료 부담', level: 2 },
        { id: 'training', icon: '📚', name: '수련·개원 경쟁', desc: '전공의·개원 경쟁 심화', level: 2 }
      ],
      businessEligible: true, largestShareholder: false
    },
    {
      id: 'military', cat: 'public', name: '국방·장성·경찰 고위직', icon: '🎖️', weight: 2,
      concept: '참모총장·경찰 고위직을 배출한 규율과 명예의 집안',
      desc: '장성·경찰 고위직을 배출한 규율과 명예의 집안. 사관학교·경찰대 입시와 진급, 체력·규율에서 압도적이다.',
      cash: 60000000, supportMonthly: 2000000, parentShare: 0,
      asset: '관사·아파트·토지 · 예금·연금 (약 42억원)',
      parentAssets: [
        { kind: 'realestate', label: '관사·아파트·토지', value: 3000000000 },
        { kind: 'financial', label: '예금·연금', value: 1200000000 }
      ],
      stats: { health: 5, martial: 8, politics: 3 },
      traits: ['군인 집안'],
      bonuses: { military_academy: 15, military_promo: 12, politics_appoint: 6, job_special: 5 },
      connections: [
        { name: '장성·영관·경찰 간부', desc: '진급·보직·전역 인맥' },
        { name: '사관학교·경찰대 동문', desc: '선후배 네트워크' }
      ],
      perks: [
        { name: '사관학교·경찰대 가산 +15', desc: '입시·체력·면접 우위' },
        { name: '진급 가산 +12', desc: '보직·진급 인맥' },
        { name: '고위공직 임명·특채 +6', desc: '군·경 출신 공직 루트' }
      ],
      risks: [
        { id: 'honor', icon: '🎖️', name: '품위 유지·엄격한 가풍', desc: '규율 위반 시 낙인이 크다', level: 2 },
        { id: 'fame', icon: '📉', name: '평판 리스크', desc: '군·경 비위 보도에 취약', level: 2 },
        { id: 'low_cash', icon: '💸', name: '현금 자산 적음', desc: '공직 재산은 현금이 얇다', level: 1 }
      ],
      businessEligible: false, largestShareholder: false
    },
    {
      id: 'academia', cat: 'public', name: '학계·연구 명문가', icon: '🎓', weight: 3,
      concept: '석학·국책연구소장을 배출한 학문 명문가',
      desc: '석학·국책연구소장·교수를 배출한 학문 명문가. 학업·대학원·논문·특허·교수 임용에서 최상이다. 현금은 보통 이하.',
      cash: 40000000, supportMonthly: 1800000, parentShare: 0,
      asset: '대학가 아파트·서재·토지 · 저축·판권 (약 40억원)',
      parentAssets: [
        { kind: 'realestate', label: '대학가 아파트·서재·토지', value: 2800000000 },
        { kind: 'financial', label: '저축·연구·판권 자산', value: 1200000000 }
      ],
      stats: { knowledge: 9, charm: 2 },
      traits: ['학문 명가'],
      bonuses: { edu_gpa: 12, edu_grad: 15, academia_research: 12, academia_prof: 12, edu_csat: 8 },
      connections: [
        { name: '석학·교수·연구소장', desc: '추천서·공동연구·심사 인맥' },
        { name: '대학원·학회 네트워크', desc: '논문·특허·학회 발표 루트' }
      ],
      perks: [
        { name: '내신·학점 +12% · 수능 +8', desc: '학업 학습 환경과 과외 인맥' },
        { name: '대학원·논문 +15%', desc: '연구 설계·논문 지도' },
        { name: '연구·특허 +12% · 교수 임용 +12', desc: '학계 인맥과 심사 정보' }
      ],
      risks: [
        { id: 'low_cash', icon: '💸', name: '현금 자산 적음', desc: '저술·강연 외 현금 소득이 얇다', level: 2 },
        { id: 'tenure', icon: '📚', name: '연구 경쟁·임용', desc: '논문·임용 경쟁 심화', level: 2 },
        { id: 'income', icon: '📉', name: '소득 제한', desc: '학계 외 사업 소득 제한', level: 1 }
      ],
      businessEligible: false, largestShareholder: false
    },

    /* ══════════ 5. 미디어·글로벌·생활 (6종) ══════════ */
    {
      id: 'media', cat: 'media', name: '언론사·출판·콘텐츠', icon: '📰', weight: 3,
      concept: '신문·방송·출판 그룹을 가진 여론 형성 집안',
      desc: '신문·방송·대형 출판사를 가진 여론 형성 집안. 이미지 방어·홍보·특종 인맥이 강력하다.',
      cash: 500000000, supportMonthly: 3500000, parentShare: 35,
      asset: '언론·출판 그룹 지분 35% · 방송국·인쇄소 부동산 (약 340억원)',
      parentAssets: [
        { kind: 'equity', label: '언론·출판 그룹 지분 35%', value: 24000000000, stakePct: 35 },
        { kind: 'realestate', label: '방송국·인쇄소 부동산', value: 10000000000 }
      ],
      stats: { charm: 5, knowledge: 5, politics: 3 },
      traits: ['여론 인맥'],
      bonuses: { media_image: 15, media_income: 10, politics_elect: 8, job_special: 8 },
      connections: [
        { name: '기자·PD·논설위원', desc: '특종·보도·해명 기사 인맥' },
        { name: '광고주·홍보대행사', desc: '광고·협찬·캠페인 지면' }
      ],
      perks: [
        { name: '여론·이미지 방어 +15%', desc: '스캔들 타격 완화·해명 보도' },
        { name: '광고·협찬 수입 +10%', desc: '미디어 플랫폼과 광고주 인맥' },
        { name: '정치·특채 인맥 +8', desc: '정치권·기업 홍보 루트' }
      ],
      risks: [
        { id: 'trust', icon: '📉', name: '미디어 신뢰도 추락', desc: '편향 보도·오보로 신뢰 하락', level: 2 },
        { id: 'retaliation', icon: '🏛️', name: '정치 보복', desc: '정권 교체 시 압박·세무조사', level: 2 },
        { id: 'ad_drop', icon: '📊', name: '광고 매출 감소', desc: '플랫폼 전환으로 지면·광고 위축', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'star', cat: 'media', name: '연예·스포츠 스타(기획사 통합)', icon: '🎤', weight: 3,
      concept: '톱배우·아이돌·국대 스타와 기획사를 함께 둔 셀럽 집안',
      desc: '톱배우·아이돌·국가대표 스타와 엔터테인먼트 기획사를 함께 둔 셀럽 집안. 매력·인지도·광고 수입이 압도적이다.',
      cash: 400000000, supportMonthly: 3000000, parentShare: 45,
      asset: '엔터테인먼트 기획사 지분 45% · 광고·음원 자산 · 스튜디오 (약 280억원)',
      parentAssets: [
        { kind: 'equity', label: '엔터테인먼트 기획사 지분 45%', value: 14000000000, stakePct: 45 },
        { kind: 'financial', label: '광고·음원·로열티 자산', value: 8000000000 },
        { kind: 'realestate', label: '청담·성수 스튜디오·빌딩', value: 6000000000 }
      ],
      stats: { charm: 9, health: 4, martial: 3 },
      traits: ['스타 집안', '인지도'],
      bonuses: { media_income: 15, media_image: 12, sports_train: 10, job_special: 8, global_language: 5 },
      connections: [
        { name: '방송·광고·플랫폼 인맥', desc: '출연·협찬·광고 캐스팅' },
        { name: '엔터·스포츠 관계자', desc: '기획사·에이전시·구단 인맥' }
      ],
      perks: [
        { name: '광고·협찬 수입 +15%', desc: '인지도와 팬덤 기반 수익' },
        { name: '여론·이미지 방어 +12%', desc: '매니지먼트·홍보 대응' },
        { name: '운동·체력 성장 +10%', desc: '스포츠·체대·예체능 루트' }
      ],
      risks: [
        { id: 'gossip', icon: '📰', name: '구설·악성 이슈', desc: '사생활·구설로 이미지 급락', level: 3 },
        { id: 'fame_drop', icon: '📉', name: '인기 하락·변동 소득', desc: '전성기 종료·소득 급변', level: 3 },
        { id: 'injury', icon: '🤕', name: '부상·전성기', desc: '스포츠 부상·짧은 전성기', level: 2 }
      ],
      businessEligible: false, largestShareholder: false
    },
    {
      id: 'foodfranchise', cat: 'media', name: '대형 요식·프랜차이즈', icon: '🍽️', weight: 3,
      concept: '수백 개 가맹점을 거느린 외식 프랜차이즈 오너 집안',
      desc: '수백 개 가맹점을 거느린 외식 프랜차이즈 오너 집안. 상권·메뉴·가맹 운영 노하우와 물류 인맥이 무기다.',
      cash: 350000000, supportMonthly: 3000000, parentShare: 70,
      asset: '프랜차이즈 본사 지분 70% · 공장·물류·상권 점포 (약 250억원)',
      parentAssets: [
        { kind: 'equity', label: '프랜차이즈 본사 지분 70%', value: 17000000000, stakePct: 70 },
        { kind: 'realestate', label: '공장·물류·상권 점포', value: 8000000000 }
      ],
      stats: { business: 6, charm: 4, health: 2 },
      traits: ['외식 명가'],
      bonuses: { biz_franchise: 15, biz_startup: 10, retail_md: 8, job_special: 5 },
      connections: [
        { name: '가맹점주·상권 인맥', desc: '점포·임대·상권 정보' },
        { name: '식자재·물류 거래처', desc: '원가·납품·유통 단가 우위' }
      ],
      perks: [
        { name: '프랜차이즈·요식 경영 +15%', desc: '메뉴·가맹·물류 운영 노하우' },
        { name: '창업 성공·초기 매출 +10%', desc: '상권 분석·점포 노하우' },
        { name: '유통·상권 감각 +8', desc: '외식 트렌드와 임대차 정보' }
      ],
      risks: [
        { id: 'rent', icon: '🏬', name: '임대료·인건비', desc: '점포 임대료와 최저임금 부담', level: 2 },
        { id: 'trend', icon: '📉', name: '식자재·트렌드', desc: '원가 급등과 트렌드 변화', level: 2 },
        { id: 'franchise_dispute', icon: '⚖️', name: '가맹 갈등', desc: '가맹점주 분쟁·본사 제재', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'shippingtrade', cat: 'media', name: '해운·물류·무역 거상', icon: '🚢', weight: 2,
      concept: '상선·물류센터·해외 거래처를 가진 무역 거상 집안',
      desc: '상선·물류센터·무역 거래처를 가진 거상 집안. 해운·물류·수출입과 외화 금융 인맥이 강점이다.',
      cash: 500000000, supportMonthly: 3500000, parentShare: 33,
      asset: '해운·물류 상장사 지분 33% · 상선·터미널 지분 · 외화 (약 480억원)',
      parentAssets: [
        { kind: 'equity', label: '해운·물류 상장사 지분 33%', value: 28000000000, stakePct: 33 },
        { kind: 'business', label: '상선 용선·터미널 지분', value: 16000000000 },
        { kind: 'financial', label: '외화·무역 금융', value: 4000000000 }
      ],
      stats: { business: 6, knowledge: 4, politics: 2 },
      traits: ['바다 인맥'],
      bonuses: { trade_network: 15, biz_export: 12, global_language: 8, invest_info: 5 },
      connections: [
        { name: '해운·포워딩·터미널 인맥', desc: '선복·운임·통관 정보' },
        { name: '해외 바이어·외국계 은행', desc: '수출입·외화 금융 거래처' }
      ],
      perks: [
        { name: '무역·해운 거래처 +15', desc: '수출입·운송·통관 거래처' },
        { name: '수출·해외 거래 +12%', desc: '바이어·무역 금융 노하우' },
        { name: '어학·외국어 +8 · 투자 정보 +5', desc: '해외 시장·환율 감각' }
      ],
      risks: [
        { id: 'fx_oil', icon: '💱', name: '환율·유가', desc: '환율·유가 급변으로 원가·수익 출렁', level: 3 },
        { id: 'freight', icon: '📉', name: '해상 운임 급변', desc: '운임 폭락·선복 과잉', level: 3 },
        { id: 'export_ctl', icon: '🚧', name: '수출 통제', desc: '통상 규제·물류 차질', level: 2 }
      ],
      businessEligible: true, largestShareholder: true
    },
    {
      id: 'globaldiplo', cat: 'media', name: '글로벌 외교·해외 영주', icon: '🌐', weight: 2,
      concept: '외교관·다국적 임원과 해외 자산을 둔 글로벌 집안',
      desc: '외교관·다국적 기업 임원과 해외 자산을 둔 글로벌 집안. 어학·유학·해외 투자에서 압도적이지만 국내 인맥은 약하다.',
      cash: 400000000, supportMonthly: 3000000, parentShare: 0,
      asset: '해외 계좌·외화·펀드 · 해외 주택·다국적 주식 (약 290억원)',
      parentAssets: [
        { kind: 'financial', label: '해외 계좌·외화·펀드', value: 15000000000 },
        { kind: 'realestate', label: '해외 주택·국내 부동산', value: 8000000000 },
        { kind: 'equity', label: '다국적 기업 주식', value: 6000000000 }
      ],
      stats: { knowledge: 5, charm: 6, politics: 3 },
      traits: ['글로벌 엘리트'],
      bonuses: { global_language: 15, global_overseas: 15, invest_info: 8, edu_grad: 8 },
      connections: [
        { name: '외교관·다국적 임원', desc: '해외 주재·국제기구 인맥' },
        { name: '해외 대학·동문', desc: '유학·해외 취업 루트' }
      ],
      perks: [
        { name: '어학·외국어 +15', desc: '복수 언어·국제 감각' },
        { name: '해외 진출·유학 +15', desc: '해외 대학·다국적 기업 루트' },
        { name: '투자 정보 +8 · 대학원 +8', desc: '해외 시장·대학원 인맥' }
      ],
      risks: [
        { id: 'local_weak', icon: '🇰🇷', name: '국내 인맥 약함', desc: '국내 학연·지연·내 라인이 얇다', level: 2 },
        { id: 'fx_tax', icon: '💱', name: '환율·해외 세제', desc: '환율·해외 금융소득 세제 변수', level: 2 },
        { id: 'home_politics', icon: '🏛️', name: '본국 정치 변동', desc: '외교·통상 정책 변화 리스크', level: 1 }
      ],
      businessEligible: false, largestShareholder: false
    },
    {
      id: 'landowner', cat: 'media', name: '지역 대지주(농축수산 토호)', icon: '🌾', weight: 3,
      concept: '농지·과수원·양식장·선단을 가진 지역 토호 집안',
      desc: '농지·과수원·양식장·선단을 가진 지역 토호 집안. 지역 민심·지자체·식품 원재료에서 강하고 땅이 많다.',
      cash: 200000000, supportMonthly: 2500000, parentShare: 0,
      asset: '농지·과수원·임야 · 양식장·선단·가공공장 (약 270억원)',
      parentAssets: [
        { kind: 'realestate', label: '농지·과수원·임야', value: 18000000000 },
        { kind: 'business', label: '양식장·선단·가공공장', value: 9000000000 }
      ],
      stats: { health: 5, business: 4, politics: 3 },
      traits: ['토호 집안'],
      bonuses: { land_farm: 15, land_local: 15, politics_elect: 8, biz_startup: 5 },
      connections: [
        { name: '지역 유지·상인회·농협', desc: '지역 민심·지자체·조합 인맥' },
        { name: '식품·유통 구매처', desc: '농축수산물 납품·가공 거래처' }
      ],
      perks: [
        { name: '농축수산 수익 +15%', desc: '농지·양식장·선단 운영 노하우' },
        { name: '지역 민심·지자체 +15', desc: '지역 선거·인허가·보조금 인맥' },
        { name: '선거·창업 +8', desc: '지역 기반 정치·사업 루트' }
      ],
      risks: [
        { id: 'climate', icon: '🌦️', name: '기후·작황', desc: '흉년·재해로 수확 급감', level: 3 },
        { id: 'price_crash', icon: '📉', name: '수급 폭락', desc: '농축수산물 가격 폭락', level: 2 },
        { id: 'land_reg', icon: '📜', name: '상속·개발 제한', desc: '농지·임야 규제와 상속 부담', level: 2 }
      ],
      businessEligible: false, largestShareholder: false
    }
  ];

  /* ─────────────────────────── 정규화(빌드) ─────────────────────────── */
  function buildOrigin(o) {
    var out = {};
    Object.keys(o).forEach(function (k) { out[k] = o[k]; });
    out.initialCash = r0(o.cash);
    out.categoryId = o.cat;
    out.categoryName = CAT_MAP[o.cat] ? CAT_MAP[o.cat].label : o.cat;
    out.icon = o.icon || '👑';
    out.supportMonthly = r0(o.supportMonthly);
    out.parentShare = +o.parentShare || 0;
    out.stakePct = out.parentShare;
    out.parentAssets = cloneAssets(o.parentAssets);
    out.parentAssetsTotal = out.parentAssets.reduce(function (a, x) { return a + r0(x.value); }, 0);
    out.assetValue = out.parentAssetsTotal;
    out.businessEligible = !!o.businessEligible;
    out.largestShareholder = !!o.largestShareholder;
    out.weight = +o.weight || 1;
    out.perkMods = {
      stats: copyStats(o.stats),
      traits: (o.traits || []).slice(),
      bonuses: Object.assign({}, o.bonuses || {}),
      connections: (o.connections || []).map(function (c) { return { name: c.name || '', desc: c.desc || '' }; })
    };
    out.perks = (o.perks || []).map(function (p) { return (typeof p === 'string') ? { name: p, desc: '' } : { name: p.name || '', desc: p.desc || '' }; });
    out.risks = (o.risks || []).map(function (r) { return { id: r.id || '', icon: r.icon || '⚠️', name: r.name || '', desc: r.desc || '', level: +r.level || 2 }; });
    out.perkLines = out.perks.map(function (p) { return p.desc ? (p.name + ' — ' + p.desc) : p.name; });
    out.riskLines = out.risks.map(function (r) { return r.name + (r.desc ? ' — ' + r.desc : ''); });
    out.riskLevel = out.risks.reduce(function (a, r) { return Math.max(a, r.level || 1); }, 0);
    out.badges = [];
    if (out.businessEligible) out.badges.push('🏛️ 가업상속공제 대상');
    if (out.largestShareholder) out.badges.push('👑 최대주주 +20% 할증');
    out.desc = o.desc || o.concept || '';
    return out;
  }
  var LIST = RAW.map(buildOrigin);
  var BY_ID = {};
  LIST.forEach(function (o) { BY_ID[o.id] = o; });

  /* ─────────────────────────── 랜덤(가중치·시드) ─────────────────────────── */
  function hashSeed(seed) {
    if (typeof seed === 'number' && isFinite(seed)) return (seed >>> 0) || 1;
    var str = String(seed == null ? '' : seed), h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function mulberry32(a) {
    a = (a >>> 0) || 1;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function pickRandomId(seed) {
    var useSeed = seed != null && seed !== '';
    var rnd = useSeed ? mulberry32(hashSeed(seed)) : Math.random;
    var total = LIST.reduce(function (a, o) { return a + (o.weight || 1); }, 0);
    var r = rnd() * total;
    for (var i = 0; i < LIST.length; i++) { r -= (LIST[i].weight || 1); if (r < 0) return LIST[i].id; }
    return LIST[LIST.length - 1].id;
  }
  function pickRandom(seed) {
    var id = pickRandomId(seed);
    var o = BY_ID[id];
    if (o) { try { Object.defineProperty(o, 'toString', { value: function () { return o.id; }, configurable: true, enumerable: false }); } catch (e) {} }
    return o;
  }
  function resolveId(idOrObj) {
    if (idOrObj == null) return null;
    if (typeof idOrObj === 'object') {
      if (idOrObj.id != null) return String(idOrObj.id);
      if (idOrObj.originId != null) return String(idOrObj.originId);
      if (idOrObj.goldOriginId != null) return String(idOrObj.goldOriginId);
      return null;
    }
    return String(idOrObj);
  }
  function getById(id) {
    var id2 = resolveId(id);
    if (!id2) return null;
    return BY_ID[id2] || null;
  }

  /* ─────────────────────────── 가문 신탁/부모 땅 폐지 헬퍼 ─────────────────────────── */
  function worldObj() { return root.RW_WORLD || null; }
  function initialOwnerOf(regionId) {
    try {
      var W = worldObj(); if (!W) return null;
      var reg = (W.REGION_MAP && W.REGION_MAP[regionId]) || (W.REGIONS && W.REGIONS[regionId]);
      if (!reg) return null;
      return (W.INITIAL_OWNERS_RESOLVED && W.INITIAL_OWNERS_RESOLVED[reg.key]) || (W.INITIAL_OWNERS && W.INITIAL_OWNERS[reg.key]) || 'neutral';
    } catch (e) { return null; }
  }
  function revertBirthRegion(s) {
    try {
      var p = s && s.player; if (!p) return false;
      var rs = s.regions && s.regions[p.regionId]; if (!rs) return false;
      if (rs.owner !== 'me') return false;
      var W = worldObj(); var reg = W && ((W.REGION_MAP && W.REGION_MAP[p.regionId]) || (W.REGIONS && W.REGIONS[p.regionId]));
      var init = initialOwnerOf(p.regionId);
      rs.owner = init || 'neutral';
      rs.support = 0;
      if (reg) rs.troops = (rs.owner === 'neutral') ? r0(reg.guard) : Math.round(nnum(reg.guard, 0) * 1.4);
      return true;
    } catch (e) { return false; }
  }
  function legacyTrustBal(s) {
    try { var p = s && s.player; var t = p && p.parentTrustB269; return (t && typeof t === 'object') ? Math.max(0, r0(t.bal)) : 0; } catch (e) { return 0; }
  }

  /* ─────────────────────────── 상태 스냅샷(전환용) ─────────────────────────── */
  function captureBase(s) {
    var p = s.player; var rs = s.regions && s.regions[p.regionId];
    return {
      cash: r0(p.cash),
      lifetimeEarned: r0(p.lifetime && p.lifetime.earned),
      stats: copyStats(p.stats),
      traits: Array.isArray(p.traits) ? p.traits.slice() : [],
      flags: { parentLand: !!(p.flags && p.flags.parentLand), parentBusiness: !!(p.flags && p.flags.parentBusiness) },
      ledgerCash: (typeof s._ledgerCash === 'number') ? s._ledgerCash : r0(p.cash),
      goalSeed: (s.goalChain && typeof s.goalChain.seed === 'number') ? s.goalChain.seed : null,
      region: rs ? { id: p.regionId, owner: rs.owner, support: rs.support, troops: rs.troops } : null,
      at: s.clock
    };
  }
  function restoreBase(s, go) {
    var b = go && go.base; if (!b) return false;
    var p = s.player;
    p.cash = b.cash;
    if (p.lifetime) p.lifetime.earned = b.lifetimeEarned;
    if (b.stats && p.stats) Object.keys(p.stats).forEach(function (k) { if (typeof b.stats[k] === 'number') p.stats[k] = b.stats[k]; });
    if (Array.isArray(b.traits)) p.traits = b.traits.slice();
    if (p.flags && b.flags) { p.flags.parentLand = !!b.flags.parentLand; p.flags.parentBusiness = !!b.flags.parentBusiness; }
    if (b.region && s.regions && s.regions[b.region.id]) { var rs = s.regions[b.region.id]; rs.owner = b.region.owner; rs.support = b.region.support; rs.troops = b.region.troops; }
    if (typeof b.ledgerCash === 'number') s._ledgerCash = b.ledgerCash;
    if (b.goalSeed != null && s.goalChain) s.goalChain.seed = b.goalSeed;
    s._ledgerRec = 0;
    return true;
  }
  function canSwitch(s, go) {
    if (!go || !go.base) return false;
    if (go.legacyMode) return false;
    if (go.legacy && go.legacy.converted > 0) return false;
    if (go.supportPaid > 0 || go.supportMonths > 0) return false;
    return true;
  }

  /* ─────────────────────────── 현금·능력치 적용 ─────────────────────────── */
  function setCashExact(s, target, label, detail) {
    var p = s.player; var before = r0(p.cash); target = Math.max(0, r0(target));
    var delta = target - before; if (!delta) return 0;
    if (sim && typeof sim.cashDelta === 'function') sim.cashDelta(p, delta); else p.cash = target;
    if (p.lifetime) p.lifetime.earned = Math.max(0, r0(p.lifetime.earned) + delta);
    try { if (sim && typeof sim.ledgerAdd === 'function') sim.ledgerAdd(s, '가족', label, delta, true, [{ k: '가족', t: detail || label, a: delta }]); } catch (e) {}
    try { if (sim && typeof sim.ledgerSync === 'function') sim.ledgerSync(s, '가문 배경 정산', '가족'); else { s._ledgerCash = r0(p.cash); s._ledgerRec = 0; } } catch (e2) { s._ledgerCash = r0(p.cash); s._ledgerRec = 0; }
    return delta;
  }
  function applyStats(s, def) {
    var p = s.player; var added = {};
    var st = def.perkMods.stats || {};
    Object.keys(st).forEach(function (k) {
      var v = +st[k]; if (!v || !p.stats || !(k in p.stats)) return;
      try { if (sim && sim._int && typeof sim._int.addStat === 'function') sim._int.addStat(p, k, v); else p.stats[k] = clamp(p.stats[k] + v, 0, 100); }
      catch (e) { p.stats[k] = clamp(p.stats[k] + v, 0, 100); }
      added[k] = v;
    });
    return added;
  }
  function applyTraits(s, def) {
    var p = s.player; if (!Array.isArray(p.traits)) p.traits = [];
    var added = [];
    (def.perkMods.traits || []).forEach(function (t) { if (t && p.traits.indexOf(t) < 0) { p.traits.push(t); added.push(t); } });
    return added;
  }

  /* ─────────────────────────── applyOrigin ─────────────────────────── */
  function doApply(s, def, opts) {
    opts = opts || {};
    var p = s.player;
    var legacyMode = !!opts.legacyMigration;
    var base = legacyMode ? null : captureBase(s);
    var regionReverted = false;
    if (p.flags) {
      if (p.flags.parentLand) regionReverted = revertBirthRegion(s);
      p.flags.parentLand = false;
      p.flags.parentBusiness = false;
    }
    var cashBefore = r0(p.cash);
    var cashDiff = 0, statsAdded = {}, traitsAdded = [];
    if (!legacyMode) {
      cashDiff = setCashExact(s, def.cash, '가문 배경 — ' + def.name, '가문 배경 확정: ' + def.name + ' 시작 현금 ' + fmtWon(def.cash) + ' (이전 시작 현금 ' + fmtWon(cashBefore) + ')');
      statsAdded = applyStats(s, def);
    }
    traitsAdded = applyTraits(s, def);
    var go = {
      v: GO_V, id: def.id, cat: def.cat, appliedAt: s.clock,
      initialCash: legacyMode ? 0 : def.cash,
      cashDelta: cashDiff,
      parentAssets: cloneAssets(def.parentAssets),
      supportMonthly: def.supportMonthly,
      supportMonthKey: '', supportPaid: 0, supportMonths: 0,
      legacy: null, legacyMode: legacyMode,
      regionReverted: regionReverted
    };
    if (base) go.base = base;
    p.goldOrigin = go;
    if (opts.quiet !== true) {
      try {
        if (sim && sim.pushFeed) sim.pushFeed(s, def.icon + ' 가문 배경 확정 — ' + def.name + ' · 시작 현금 ' + fmtWon(def.cash) + ' · 부모 가문 자산 ' + fmtWon(def.assetValue) + (def.businessEligible ? ' · 가업상속공제 대상' : '') + (def.largestShareholder ? ' · 최대주주 지분' : ''), 'good');
      } catch (e) {}
    }
    var sum = summary(s);
    return {
      ok: true, changed: true, id: def.id, name: def.name, icon: def.icon, cat: def.cat,
      initialCash: legacyMode ? 0 : def.cash, cashBefore: cashBefore, cashAfter: r0(p.cash), cashDelta: cashDiff,
      parentAssetsTotal: def.assetValue, supportMonthly: def.supportMonthly,
      statsAdded: statsAdded, traitsAdded: traitsAdded, regionReverted: regionReverted, legacyMode: legacyMode,
      summary: sum
    };
  }

  function applyOrigin(s, id, opts) {
    opts = opts || {};
    try {
      var p = cap(s);
      if (!p) return { ok: false, reason: 'no_state', msg: '게임 상태가 없습니다' };
      if (p.tierId !== 'gold' && !opts.allowNonGold) return { ok: false, reason: 'not_gold_tier', msg: '금수저 세이브 전용 기능입니다' };
      var idStr = resolveId(id);
      if (idStr == null) idStr = resolveId(opts.id != null ? opts.id : (opts.originId != null ? opts.originId : (opts.goldOriginId != null ? opts.goldOriginId : null)));
      if (!idStr || idStr === 'random' || idStr === 'rand' || idStr === '🎲') { idStr = pickRandomId(opts.seed); }
      var def = BY_ID[idStr];
      if (!def) return { ok: false, reason: 'unknown_origin', id: idStr, msg: '알 수 없는 가문 배경입니다: ' + idStr };

      var cur = (p.goldOrigin && p.goldOrigin.v === GO_V && p.goldOrigin.id) ? p.goldOrigin : null;
      if (cur) {
        if (cur.id === def.id) {
          return { ok: true, changed: false, idempotent: true, duplicate: true, id: def.id, name: def.name, amount: 0, msg: '이미 적용된 가문 배경입니다 (중복 지급 0원)', summary: summary(s) };
        }
        if (canSwitch(s, cur)) {
          restoreBase(s, cur); p.goldOrigin = null;
        } else {
          return { ok: false, reason: 'already_applied', id: cur.id, requestedId: def.id, msg: '이미 다른 가문 배경이 적용된 세이브입니다 (중복 지급 방지)' };
        }
      }
      /* 진행된 금수저 세이브(나이>2세 또는 구 신탁 잔액>0): 현금/능력치 재지급 없이 legacy 모드로 적용 */
      var progressed = (!opts.forceNormal) && (ageOfState(s) > 2.0 || legacyTrustBal(s) > 0);
      if (progressed) {
        var r = doApply(s, def, { legacyMigration: true, quiet: opts.quiet });
        r.progressed = true;
        /* 구 신탁 잔액이 있으면 함께 전환 */
        if (legacyTrustBal(s) > 0) { try { migrateLegacyParentTrust(s, { id: def.id, quiet: opts.quiet }); } catch (eMig) {} r.summary = summary(s); }
        return r;
      }
      return doApply(s, def, opts);
    } catch (e) {
      return { ok: false, reason: 'error', msg: String((e && e.message) || e) };
    }
  }

  /* ─────────────────────────── 월 가문 지원금 (dailyBus) ─────────────────────────── */
  function tickSupport(s, dd) {
    try {
      var p = s && s.player; if (!p || !p.alive) return 0;
      var go = p.goldOrigin; if (!go || go.v !== GO_V) return 0;
      var def = BY_ID[go.id]; if (!def) return 0;
      var age = ageOfState(s);
      if (age < SUPPORT_MIN_AGE || age >= SUPPORT_MAX_AGE) return 0;
      var d = dd || dtOf(s);
      var mk = d.y + '-' + d.m;
      if (go.supportMonthKey === mk) return 0;
      go.supportMonthKey = mk;
      var base = Math.max(0, r0(go.supportMonthly != null ? go.supportMonthly : def.supportMonthly));
      if (!(base > 0)) return 0;
      var amt = base;
      try { if (sim && sim._int && typeof sim._int.priceOf === 'function') amt = sim._int.priceOf(s, base); } catch (eP) {}
      amt = Math.max(0, r0(amt));
      if (!(amt > 0)) return 0;
      if (sim && typeof sim.cashDelta === 'function') sim.cashDelta(p, amt); else p.cash = r0(p.cash) + amt;
      if (p.lifetime) p.lifetime.earned = r0(p.lifetime.earned) + amt;
      go.supportPaid = r0(go.supportPaid) + amt;
      go.supportMonths = r0(go.supportMonths) + 1;
      try { if (sim && typeof sim.ledgerAdd === 'function') sim.ledgerAdd(s, '가족', '가문 지원금 — ' + def.name, amt, false, [{ k: '가족', t: '부모님 가문 지원금 (' + def.name + ' · 월 ' + fmtWon(base) + ')', a: amt }]); } catch (eL) {}
      try { if (sim && typeof sim.pushFeed === 'function') sim.pushFeed(s, '💎 가문 지원금 ' + fmtWon(amt) + ' — ' + def.name, 'money'); } catch (eF) {}
      return amt;
    } catch (e) { return 0; }
  }

  /* ─────────────────────────── 기존 세이브 안전 전환 ─────────────────────────── */
  function migrateLegacyParentTrust(s, opts) {
    opts = opts || {};
    try {
      var p = cap(s);
      if (!p) return { ok: false, amount: 0, msg: '게임 상태가 없습니다' };
      var bal = legacyTrustBal(s);
      var go = (p.goldOrigin && p.goldOrigin.v === GO_V && BY_ID[p.goldOrigin.id]) ? p.goldOrigin : null;
      if (!go) {
        if (p.tierId !== 'gold' && !opts.force && bal <= 0) return { ok: false, amount: 0, msg: '금수저 가문 세이브가 아닙니다' };
        var rid = resolveId(opts.id != null ? opts.id : opts.originId);
        if (!rid || rid === 'random') rid = pickRandomId(opts.seed != null ? opts.seed : stateHash(s));
        var def = BY_ID[rid];
        if (!def) return { ok: false, amount: 0, msg: '알 수 없는 가문 배경입니다' };
        var r = doApply(s, def, { legacyMigration: true, quiet: opts.quiet });
        if (!r || !r.ok) return { ok: false, amount: 0, msg: (r && (r.msg || r.reason)) || '전환 실패' };
        go = p.goldOrigin;
      }
      var converted = 0;
      if (bal > 0) {
        converted = bal;
        go.parentAssets = Array.isArray(go.parentAssets) ? go.parentAssets : [];
        go.parentAssets.push({ kind: 'legacy', label: '구 가문 신탁 전환 자산', value: converted, detail: '폐지된 가문 신탁 잔액을 가문 자산(지분·부동산)으로 안전 전환' });
        if (!go.legacy || typeof go.legacy !== 'object') go.legacy = { converted: 0, at: 0, from: '' };
        go.legacy.converted = r0(go.legacy.converted) + converted;
        go.legacy.at = s.clock; go.legacy.from = 'parentTrustB269';
        var t = p.parentTrustB269;
        if (t && typeof t === 'object') { t.bal = 0; t.month = ''; t.paidMonth = 0; t.lastAt = s.clock; t.migratedAt = s.clock; t.disabled = true; t.legacyConverted = r0(t.legacyConverted) + converted; }
        var dname = (BY_ID[go.id] || {}).name || go.id;
        try { if (sim && typeof sim.ledgerAdd === 'function') sim.ledgerAdd(s, '가족', '가문 신탁 잔액 전환 — 가문 자산', 0, true, [{ k: '가족', t: '구 가문 신탁 ' + fmtWon(converted) + ' → ' + dname + ' 가문 자산으로 전환 (현금 입금 아님 · 신탁 잔액 0원)', a: 0 }]); } catch (eL) {}
        try { if (sim && typeof sim.pushFeed === 'function') sim.pushFeed(s, '🔄 가문 신탁 잔액 ' + fmtWon(converted) + ' → ' + dname + ' 가문 자산으로 전환 완료 (현금 입금 0원)', 'info'); } catch (eF) {}
      }
      var d2 = BY_ID[go.id] || {};
      var msg = converted > 0 ? ('가문 신탁 ' + fmtWon(converted) + '을 ' + (d2.name || go.id) + ' 가문 자산으로 전환했습니다 (현금 입금 0원)') : ((d2.name || go.id) + ' 가문 배경이 적용되어 있습니다 — 전환할 신탁 잔액이 없습니다');
      return { ok: true, amount: converted, msg: msg, id: go.id, converted: converted, balanceAfter: 0, summary: summary(s) };
    } catch (e) {
      return { ok: false, amount: 0, msg: '전환 오류: ' + String((e && e.message) || e) };
    }
  }

  /* ─────────────────────────── 요약·자산·리스크 ─────────────────────────── */
  function activeBonuses(def) {
    var out = [];
    var b = (def.perkMods && def.perkMods.bonuses) || {};
    Object.keys(b).forEach(function (k) {
      var v = b[k]; var label = BONUS_LABELS[k] || k;
      out.push({ key: k, label: label, value: v, text: label + ' +' + v });
    });
    return out;
  }
  function summary(s) {
    var p = cap(s);
    if (!p) return null;
    var go = (p.goldOrigin && p.goldOrigin.v === GO_V) ? p.goldOrigin : null;
    var def = go ? BY_ID[go.id] : null;
    var bal = legacyTrustBal(s);
    if (!go || !def) {
      return {
        applied: false, active: false, id: null, name: '', cat: '', categoryId: '', categoryName: '', icon: '',
        concept: '', desc: '', cash: 0, asset: '', assetValue: 0, initialCash: 0,
        parentAssets: [], parentAssetsTotal: 0, familyEstateTotal: 0, parentShare: 0,
        perks: [], risks: [], perkMods: null, badges: [],
        businessEligible: false, largestShareholder: false,
        legacy: null, legacyMode: false, legacyTrustBalance: bal, canConvertLegacy: bal > 0
      };
    }
    var assets = (go.parentAssets && go.parentAssets.length) ? go.parentAssets : def.parentAssets;
    var total = assets.reduce(function (a, x) { return a + r0(x.value); }, 0);
    return {
      applied: true, active: true,
      id: def.id, name: def.name, icon: def.icon, cat: def.cat, categoryId: def.cat, categoryName: def.categoryName,
      concept: def.concept, desc: def.desc,
      cash: go.initialCash != null ? go.initialCash : def.cash,
      initialCash: go.initialCash != null ? go.initialCash : def.cash,
      asset: def.asset, assetValue: def.assetValue,
      parentAssets: assets, parentAssetsTotal: total, familyEstateTotal: total,
      parentShare: def.parentShare, stakePct: def.parentShare,
      supportMonthly: go.supportMonthly != null ? go.supportMonthly : def.supportMonthly,
      supportPaid: r0(go.supportPaid), supportMonths: r0(go.supportMonths), supportMonthKey: go.supportMonthKey || '',
      appliedAt: go.appliedAt,
      stats: def.perkMods.stats, bonuses: def.perkMods.bonuses, bonusList: activeBonuses(def),
      traits: def.perkMods.traits, connections: def.perkMods.connections,
      perks: def.perks, risks: def.risks, perkLines: def.perkLines, riskLines: def.riskLines,
      riskLevel: def.riskLevel, badges: def.badges,
      businessEligible: def.businessEligible, largestShareholder: def.largestShareholder,
      legacy: go.legacy || null, legacyMode: !!go.legacyMode,
      legacyTrustBalance: bal, canConvertLegacy: bal > 0
    };
  }
  function familyEstate(s) {
    var p = cap(s); var go = p && p.goldOrigin && p.goldOrigin.v === GO_V ? p.goldOrigin : null;
    if (!go) return { total: 0, byKind: {}, items: [] };
    var def = BY_ID[go.id] || {};
    var items = (go.parentAssets && go.parentAssets.length) ? go.parentAssets : (def.parentAssets || []);
    var byKind = {}; var total = 0;
    items.forEach(function (a) { var v = r0(a.value); total += v; byKind[a.kind || 'asset'] = r0(byKind[a.kind || 'asset']) + v; });
    return { total: total, byKind: byKind, items: items };
  }
  function riskProfile(s) {
    var p = cap(s); var go = p && p.goldOrigin && p.goldOrigin.v === GO_V ? p.goldOrigin : null;
    var def = go ? BY_ID[go.id] : null;
    if (!def) return { id: null, level: 0, count: 0, risks: [], exposure: 0 };
    var exposure = def.risks.reduce(function (a, r) { return a + (r.level || 1); }, 0);
    return { id: def.id, name: def.name, level: def.riskLevel, count: def.risks.length, risks: def.risks, exposure: exposure };
  }
  function getAppliedOrigin(s) {
    var p = cap(s); var go = p && p.goldOrigin && p.goldOrigin.v === GO_V ? p.goldOrigin : null;
    return go ? (BY_ID[go.id] || null) : null;
  }

  /* ─────────────────────────── 자격 판정 (B300b 연동) ─────────────────────────── */
  function originIdArg(x) {
    if (x && typeof x === 'object' && x.player) { var p = x.player; return (p.goldOrigin && p.goldOrigin.v === GO_V) ? p.goldOrigin.id : null; }
    if (x && typeof x === 'object' && x.id != null) return String(x.id);
    return x != null ? String(x) : null;
  }
  function isBusinessEligible(originId) {
    var d = BY_ID[originIdArg(originId)];
    return !!(d && d.businessEligible);
  }
  function isLargestShareholder(originId) {
    var d = BY_ID[originIdArg(originId)];
    return !!(d && d.largestShareholder);
  }

  /* ─────────────────────────── 훅 설치 (dailyBus · newGame 래퍼) ─────────────────────────── */
  function installHooks() {
    try {
      if (!sim) return;
      if (sim.dailyBus && typeof sim.dailyBus.register === 'function') {
        sim.dailyBus.register('goldOrigins', 68, function (s, d) { return tickSupport(s, d); });
      }
      if (typeof sim.newGame === 'function' && !sim.__goldOrigins300Wrap) {
        var orig = sim.newGame;
        var wrapped = function (opts) {
          var st = orig.apply(this, arguments);
          try {
            var want = null;
            if (opts && typeof opts === 'object') {
              if (opts.goldOriginId != null && opts.goldOriginId !== false) want = opts.goldOriginId;
              else if (opts.originId != null && opts.originId !== false) want = opts.originId;
            }
            if (want != null && st && st.player && st.player.tierId === 'gold') {
              if (want === true || want === 'random' || want === 'rand') want = null;
              applyOrigin(st, want, { seed: opts && opts.goldOriginSeed != null ? opts.goldOriginSeed : undefined });
            }
          } catch (e) {}
          return st;
        };
        wrapped.__goldOrigins300Wrap = true;
        sim.newGame = wrapped;
        sim.__goldOrigins300Wrap = true;
      }
    } catch (e) {}
  }

  var API = {
    v: GO_V, version: VERSION,
    LIST: LIST, CATEGORIES: CATEGORIES, BONUS_LABELS: BONUS_LABELS,
    SUPPORT_MIN_AGE: SUPPORT_MIN_AGE, SUPPORT_MAX_AGE: SUPPORT_MAX_AGE,
    getById: getById,
    pickRandom: pickRandom, pickRandomId: pickRandomId,
    applyOrigin: applyOrigin,
    summary: summary,
    migrateLegacyParentTrust: migrateLegacyParentTrust,
    isBusinessEligible: isBusinessEligible,
    isLargestShareholder: isLargestShareholder,
    familyEstate: familyEstate,
    riskProfile: riskProfile,
    getAppliedOrigin: getAppliedOrigin,
    tickSupport: tickSupport,
    _internal: { buildOrigin: buildOrigin, stateHash: stateHash, hashSeed: hashSeed, captureBase: captureBase, restoreBase: restoreBase, legacyTrustBal: legacyTrustBal, initialOwnerOf: initialOwnerOf }
  };
  root.RW_GOLD_ORIGINS = API;
  if (sim) { try { sim.goldOrigins = API; } catch (e) {} }
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  installHooks();
})(typeof window !== 'undefined' ? window : globalThis);
