/* [B300c] 👑 금수저 가문 배경 선택 UI + 인게임 가문 배경·상속세 시뮬 카드 — RW_GOLD_ORIGINS_UI b300c-1.0.0
 *  · 신규 전용 독립 UI 모듈(기존 app.js · engine-sim.js 무수정). index.html 스크립트 1줄 + 이 파일 단독.
 *  · (1) 새 게임 시작 — '출발 등급: 금수저' 선택 시 「👑 금수저 가문 배경」 블록(#go300-pick)을 주입하고,
 *        [가문 배경 선택] → 시트/모달(#go300-ov > .go300-sheet) openGoldOriginPicker():
 *          - 5개 대분류 필터 칩(전체 · 자산·부동산 · 기업·오너 · 금융·투자 · 공직·전문직 · 미디어·글로벌·생활) + 🎲 랜덤 배정
 *          - 카드마다 배경명 · 한줄 컨셉 · 초기 지원(현금/자산) · 핵심 특전 · 리스크 배지 · 가업상속/할증 해당 배지
 *          - 카드를 누르면 즉시 선택(UI.startForm.goldOriginId) · 시트 닫힘 · 토스트
 *        선택값은 SIM.newGame 래핑으로 새 게임에 전달: opts.goldOriginId → newGame 반환 후 상태에 배경이 없으면
 *        RW_GOLD_ORIGINS.applyOrigin(s, id) 를 1회 호출(멱등 가정). 미선택 시 pickRandom 또는 자체 랜덤(🎲 랜덤 배정).
 *  · (2) 인게임 「가문/심복」 탭 › 가문 서브탭 최상단에 아코디언 섹션(family:family|go300) + 카드 #go300-card 주입:
 *          - 현재 배경명 · 대분류 · 부모 자산/지분 · 활성 특전 · 리스크 요약 · 가업상속/할증 배지
 *          - 예상 상속세 미니 프리뷰: 예상 상속세 · 실효세율 · 가업상속공제 · 최대주주 +20% 할증 · 연부연납 예상액
 *            (SIM.successionTaxEstimate(s, {discount, rivalPenalty}) 반환값 — B300b 확장 필드 bizDed/bizDedYears/
 *             largestShareAdd/largestShareBase 가 있으면 표시, 없으면 0/— 로 방어)
 *          - 구세이브 동결 parentTrust(parentTrustB269.bal 등) 잔액이 남아 있으면 [🔄 가문 자산으로 전환] 버튼 노출
 *            → RW_GOLD_ORIGINS.migrateLegacyParentTrust(s) 호출
 *  · (3) window.RW_GOLD_ORIGINS(B300a) 미로드 시에도 크래시 0 — 내장 미리보기 카탈로그 25종으로 동작(미리보기 표기).
 *        로드되어 있으면 항상 RW_GOLD_ORIGINS.LIST/CATEGORIES/pickRandom/isBusinessEligible/isLargestShareholder/
 *        summary/applyOrigin/migrateLegacyParentTrust 를 사용한다(런타임 감지 · 카탈로그 자동 재구축).
 *  · (4) 모바일 UX: 360×780 강제 다크(#0B1420/#152232/#F2F6FB) · 모든 텍스트 대비 4.5:1 이상 ·
 *        모든 버튼·필터 칩 터치 타깃 min-height 36px · 가로 넘침 0(docSW 360) · 돈 복사 0(상태 직접 변경 없음 —
 *        applyOrigin/migrateLegacyParentTrust 같은 엔진 API 호출과 UI.startForm 선택값만).
 *  · 로드 순서: index.html app.js 바로 앞(다른 UX 모듈 다음).
 */
(function (root) {
  'use strict';
  var VERSION = 'b300c-1.0.0';
  var SECKEY = 'family:family|go300';
  var DOC = (typeof document !== 'undefined') ? document : null;
  if (root.RW_GOLD_ORIGINS_UI && root.RW_GOLD_ORIGINS_UI.v === 300) return;

  /* ─────────────────────────── 상수 ─────────────────────────── */
  var CATS = [
    { id: 'all', label: '전체', icon: '' },
    { id: 'asset', label: '자산·부동산', icon: '🏢' },
    { id: 'corp', label: '기업·오너', icon: '🏭' },
    { id: 'fin', label: '금융·투자', icon: '💹' },
    { id: 'public', label: '공직·전문직', icon: '🏛️' },
    { id: 'media', label: '미디어·글로벌·생활', icon: '🌐' }
  ];
  var CAT_IDS = { all: 1, asset: 1, corp: 1, fin: 1, public: 1, media: 1 };
  var CAT_MAP = {};
  for (var ci = 0; ci < CATS.length; ci++) CAT_MAP[CATS[ci].id] = CATS[ci];
  var CAT_KW = [
    ['asset', ['자산', '부동산', '건설', '호텔', '리조트', '항공', '주차', '빌딩', '렌터카', 'asset', 'realty', 'realestate', 'estate']],
    ['corp', ['기업', '오너', '제조', '플랫폼', '스타트업', '반도체', '소부장', '유통', '백화점', '이커머스', '제약', '바이오', '헬스케어', 'corp', 'biz', 'owner', 'company']],
    ['fin', ['금융', '투자', '보험', '카드', '캐피탈', '회계', '세무', '컨설팅', 'fin', 'finance', 'invest', 'pef', 'vc']],
    ['public', ['공직', '전문직', '정치', '공기업', '공공기관', '법조', '의료', '국방', '장성', '경찰', '학계', '연구', 'public', 'pub', 'gov']],
    ['media', ['미디어', '글로벌', '생활', '언론', '출판', '콘텐츠', '연예', '스포츠', '요식', '프랜차이즈', '해운', '물류', '무역', '외교', '영주', '대지주', '농축수산', '토호', 'media', 'global', 'life']]
  ];

  /* 내장 미리보기 카탈로그 25종 — RW_GOLD_ORIGINS(B300a) 미로드 시에만 사용 */
  var FB_ROWS = [
    /* [id, cat, name, concept, cash(원), assetText, parentAssets, parentShare, perks[], risks[], bizEligible, largestShareholder] */
    ['asset_realtor', 'asset', '부동산·자산가', '강남·분당 빌딩과 상가를 수십 채 굴리는 임대 자산가 집안', 300000000, '상가·빌딩 12동 (약 480억원)', '부모 보유 상가·빌딩·토지 (약 480억원)', '임대 지분 100%', ['월세·임대 수입 안정', '부동산 거래·경매 정보 우위', '보증금 담보 대출 우대'], ['보유세·종부세 부담', '공실·금리 상승 민감'], false, false],
    ['asset_dev', 'asset', '건설·시공·디벨로퍼', '재개발·신축 현장을 직접 지휘하는 건설 오너 집안', 200000000, '건설사 지분 38% + 시행 프로젝트 3건', '건설사 지분 38%·시행 프로젝트 3건 (약 320억원)', '건설사 지분 38%', ['공사 원가·착공 정보 우위', '분양·입찰 인맥'], ['미분양·PF 보증 리스크', '안전사고·하자 소송'], true, true],
    ['asset_hotel', 'asset', '호텔·리조트·항공', '관광·호텔·항공을 아우르는 레저 사업가 집안', 300000000, '호텔 2곳·리조트 1곳 지분 (약 300억원)', '호텔·리조트 지분 (약 300억원)', '호텔·리조트 지분 42%', ['관광·숙박 수요 정보 우위', '해외 호텔 인맥'], ['계절·유가·환율 변동', '감염병·경기 침체 직격'], true, true],
    ['asset_parking', 'asset', '주차·빌딩관리·렌터카', '주차장·빌딩 관리·렌터카를 묶어 현금흐름을 만드는 집안', 150000000, '주차장 9개·렌터카 120대 (약 120억원)', '주차장 9개·렌터카 120대 (약 120억원)', '운영사 지분 55%', ['현금성 임대 수입', '법인차·렌터카 거래 우대'], ['요금 규제·주차 수요 변화', '차량 감가·사고 비용'], true, false],

    ['corp_chaebol', 'corp', '재벌·대기업 오너', '계열사 수십 곳을 거느린 대기업 총수 가문', 500000000, '그룹 지주사 지분 28% (약 4,800억원)', '그룹 지주사·계열사 지분 (약 4,800억원)', '지주사 지분 28%', ['계열사 취업·임원 승진 우대', '자금 조달·M&A 정보 우위', '사회적 인맥'], ['상속세·지배구조 감시', '반독점·총수 리스크'], true, true],
    ['corp_midmfg', 'corp', '중견·알짜 제조기업', '틈새 부품으로 꾸준히 버는 중견 제조 오너 집안', 250000000, '제조사 지분 52% (약 350억원)', '제조사 지분 (약 350억원)', '제조사 지분 52%', ['제조 원가·납품 인맥', '은행 여신 우대'], ['납품처 의존·원자재 가격', '승계 세금 부담'], true, true],
    ['corp_it', 'corp', 'IT·플랫폼·스타트업', '플랫폼 창업으로 승부하는 테크 오너 집안', 400000000, '스타트업 지분 41% (약 600억원)', '스타트업 지분 (약 600억원)', '스타트업 지분 41%', ['창업·투자 네트워크', '개발·IT 인재 영입 우위'], ['플랫폼 규제·경쟁', '기업가치 급변'], true, true],
    ['corp_semi', 'corp', '반도체·소부장', '반도체 장비·소재를 납품하는 소부장 오너 집안', 300000000, '소부장 기업 지분 46% (약 700억원)', '소부장 기업 지분 (약 700억원)', '소부장 기업 지분 46%', ['반도체 업황 정보 우위', '대기업 납품 인맥'], ['업황 사이클 급락', '특허·기술 유출 리스크'], true, true],
    ['corp_retail', 'corp', '유통·백화점·이커머스', '백화점과 온라인몰을 함께 굴리는 유통 오너 집안', 300000000, '유통사 지분 34% (약 420억원)', '유통사 지분 (약 420억원)', '유통사 지분 34%', ['상권·입점 정보 우위', '물류·브랜드 인맥'], ['소비 침체·재고 리스크', '온라인 경쟁 심화'], true, true],
    ['corp_bio', 'corp', '제약·바이오·헬스케어', '신약·의료기기로 성장하는 바이오 오너 집안', 350000000, '제약사 지분 39% (약 520억원)', '제약사 지분 (약 520억원)', '제약사 지분 39%', ['임상·허가 정보 우위', '병원·제약 인맥'], ['임상 실패·급락', '식약처 허가 지연'], true, true],

    ['fin_invest', 'fin', '투자·금융 명문가', '사모펀드·벤처투자로 기업을 사고파는 금융 명문가', 500000000, '운용사 지분 45% + 펀드 지분 (약 800억원)', '운용사·펀드 지분 (약 800억원)', '운용사 지분 45%', ['투자·M&A 딜 정보 우위', '증권사·출자자 인맥'], ['투자 실패·평판 리스크', '금융감독원 검사'], true, true],
    ['fin_nonbank', 'fin', '제2금융 (보험·카드·캐피탈)', '보험·카드·캐피탈을 거느린 제2금융 오너 집안', 400000000, '금융그룹 지분 31% (약 900억원)', '금융그룹 지분 (약 900억원)', '금융그룹 지분 31%', ['대출·여신 우대', '금융 인맥'], ['연체율·금리 변동', '금융당국 규제'], true, true],
    ['fin_accounting', 'fin', '회계·세무·컨설팅', '빅4 파트너를 배출한 회계·세무 명문가', 200000000, '회계법인 파트너 지분·자산 (약 90억원)', '회계법인 파트너 지분·자산 (약 90억원)', '파트너 지분 22%', ['세무·회계 자문 무료', '기업 감사·자문 인맥'], ['감사 적발·평판 리스크', '이해상충 규제'], false, false],

    ['pub_politics', 'public', '정치권·고위공직', '국회의원·장관을 배출한 정치 명문가', 200000000, '부모 지역 기반·자산 (약 110억원)', '부모 지역 기반·자산 (약 110억원)', '지역 기반', ['정치·행정 인맥', '출마·선거 지지 기반'], ['스캔들·수사 리스크', '공직 윤리 규제'], false, false],
    ['pub_publicorg', 'public', '공기업·공공기관 임원', '공기업·공공기관 임원을 배출한 집안', 150000000, '부모 축적 자산 (약 70억원)', '부모 축적 자산 (약 70억원)', '없음', ['공공기관 채용·내부 정보 우위', '관가 인맥'], ['청탁·이권 개입 리스크', '인사청문회'], false, false],
    ['pub_law', 'public', '법조인 명문가', '대형 로펌·검사·판사를 배출한 법조 명문가', 250000000, '로펌 지분·부동산 (약 130억원)', '로펌 지분·부동산 (약 130억원)', '로펌 지분 35%', ['법률 자문·소송 우위', '법조·사법 인맥'], ['변호사 윤리·징계', '여론·평판 리스크'], false, false],
    ['pub_medical', 'public', '의료인 명문가', '개원의·치과·한의원을 운영하는 의료 명문가', 250000000, '병원·의원 지분 (약 160억원)', '병원·의원 지분 (약 160억원)', '의원 지분 50%', ['의료 자문·건강 관리 우위', '의료계 인맥'], ['의료사고·소송', '건강보험 삭감'], true, false],
    ['pub_military', 'public', '국방·장성·경찰 고위직', '장성·경찰 고위직을 배출한 안보 명문가', 120000000, '부모 축적 자산 (약 50억원)', '부모 축적 자산 (약 50억원)', '없음', ['군·경 인맥', '체력·훈련 우대'], ['사건·사고 책임', '전역 후 인맥 단절'], false, false],
    ['pub_academy', 'public', '학계·연구 명문가', '명문대 교수·연구자를 배출한 학자 집안', 150000000, '부모 축적 자산 (약 60억원)', '부모 축적 자산 (약 60억원)', '없음', ['학업·연구 성과 우대', '학계 인맥'], ['연구비·표절 시비', '임용 경쟁'], false, false],

    ['media_press', 'media', '언론사·출판·콘텐츠', '종합일간지·출판사를 소유한 언론 집안', 200000000, '언론사 지분 48% (약 240억원)', '언론사 지분 (약 240억원)', '언론사 지분 48%', ['언론·여론 영향력', '취재·정보 인맥'], ['명예훼손 소송', '정권 교체 리스크'], true, true],
    ['media_star', 'media', '연예·스포츠 스타', '대형 기획사를 이끄는 연예·스포츠 명문가', 300000000, '기획사 지분 44% (약 300억원)', '기획사 지분 (약 300억원)', '기획사 지분 44%', ['연예·스포츠 인맥', '매력·미디어 노출 우대'], ['스캔들·사생활 리스크', '소속사 분쟁'], true, true],
    ['media_food', 'media', '대형 요식·프랜차이즈', '전국 프랜차이즈를 전개한 외식 오너 집안', 180000000, '프랜차이즈 본사 지분 58% (약 140억원)', '프랜차이즈 본사 지분 (약 140억원)', '본사 지분 58%', ['상권·프랜차이즈 정보 우위', '식품 유통 인맥'], ['식품 안전 사고', '가맹점 분쟁'], true, true],
    ['media_shipping', 'media', '해운·물류·무역 거상', '배와 컨테이너로 국제 무역을 하는 거상 집안', 250000000, '해운사 지분 37% (약 560억원)', '해운사 지분 (약 560억원)', '해운사 지분 37%', ['수출입·환율 정보 우위', '항만·물류 인맥'], ['운임 사이클 급락', '유가·해상 사고'], true, true],
    ['media_global', 'media', '글로벌 외교·해외 영주', '해외 주재·국제기구 인맥을 가진 글로벌 집안', 300000000, '해외 자산 (약 220억원)', '해외 자산 (약 220억원)', '해외 법인 지분 60%', ['해외 진출·외국어 우대', '국제 인맥'], ['환율·체류 자격 변동', '본국 정치 리스크'], false, false],
    ['media_landlord', 'media', '지역 대지주 (농축수산 토호)', '지방 대지와 농축수산 사업을 가진 토호 집안', 120000000, '토지 18만 평·축산 시설 (약 200억원)', '토지 18만 평·축산 시설 (약 200억원)', '토지 지분 80%', ['토지·농축수산 소득', '지역 인맥'], ['가축 질병·기후 리스크', '농지 규제'], true, false]
  ];
  var FALLBACK = [];
  (function () {
    for (var i = 0; i < FB_ROWS.length; i++) {
      var r = FB_ROWS[i];
      FALLBACK.push({
        id: r[0], cat: r[1], name: r[2], concept: r[3], cash: r[4], assetText: r[5],
        parentAssets: r[6], parentShare: r[7], perks: r[8].slice(), risks: r[9].slice(),
        biz: !!r[10], largest: !!r[11], _fb: true
      });
    }
  })();

  /* ─────────────────────────── 상태 · 헬퍼 ─────────────────────────── */
  var state = { cat: 'all', open: false, selectedId: null, lastRandomId: null };
  var _cat = null, _catById = {}, _catSrc = '', _catRef = null;
  var _applyTimer = null, _bound = false, _obs = null;

  function ORG() { return root.RW_GOLD_ORIGINS || null; }
  function A() { return root.RW_APP || null; }
  function SIM() { return root.RW_SIM || null; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function toast(msg) { try { var a = A(); if (a && typeof a.toast === 'function') { a.toast(msg); return true; } } catch (e) { } return false; }

  /* 원화 포맷(앱 fmtWon 규칙과 동일한 축약: 원/만원/억원/조원) */
  function won(n) {
    n = Number(n); if (!isFinite(n)) return '—';
    var a = Math.abs(Math.round(n)); var neg = n < 0 && a > 0; var out;
    if (a < 10000) out = a.toLocaleString('ko-KR') + '원';
    else if (a < 1e8) { var m = a / 1e4; var mv = m >= 100 ? Math.round(m) : Math.round(m * 10) / 10; out = mv >= 10000 ? '1억원' : (mv.toLocaleString('ko-KR') + '만원'); }
    else if (a < 1e12) { var e = a / 1e8; out = (e >= 100 ? Math.round(e).toLocaleString('ko-KR') : (Math.round(e * 10) / 10).toLocaleString('ko-KR')) + '억원'; }
    else out = (Math.round(a / 1e11) / 10).toLocaleString('ko-KR') + '조원';
    return (neg ? '-' : '') + out;
  }
  function pct(x) { var v = num(x) * 100; return (Math.round(v * 10) / 10).toLocaleString('ko-KR') + '%'; }

  /* ─────────────────────────── 카탈로그 정규화 ─────────────────────────── */
  function normCat(raw) {
    if (raw == null) return null;
    var s = String(raw).trim(); if (!s) return null;
    var low = s.toLowerCase();
    if (CAT_IDS[s] || CAT_IDS[low]) { if (low === 'all') return null; return low; }
    var o = ORG();
    if (o && Array.isArray(o.CATEGORIES)) {
      for (var i = 0; i < o.CATEGORIES.length; i++) {
        var c = o.CATEGORIES[i]; if (!c) continue;
        var cid = String(c.id || c.key || c.code || '');
        var cl = String(c.label || c.name || c.title || '');
        if (s === cid || s === cl) return normCat(cid || cl);
        if (cl && (cl === s || cl.indexOf(s) >= 0 || s.indexOf(cl) >= 0)) return normCat(cid || cl);
      }
    }
    for (var k = 0; k < CAT_KW.length; k++) {
      var id = CAT_KW[k][0];
      if (low === id) return id;
      for (var j = 0; j < CAT_KW[k][1].length; j++) if (low.indexOf(CAT_KW[k][1][j]) >= 0) return id;
    }
    return null;
  }
  function pickVal(o, keys) {
    if (!o || typeof o !== 'object') return null;
    for (var i = 0; i < keys.length; i++) { var k = keys[i]; if (k in o && o[k] != null && o[k] !== '') return o[k]; }
    return null;
  }
  function pickStr(o, keys) {
    var v = pickVal(o, keys);
    if (v == null) return '';
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'number' && isFinite(v)) return String(v);
    if (Array.isArray(v)) { var a = []; for (var i = 0; i < v.length; i++) { var t = itemText(v[i]); if (t) a.push(t); } return a.join(' · '); }
    if (typeof v === 'object') { var t2 = pickStr(v, ['text', 'label', 'name', 'title', 'desc', 'description', 'value']); return t2; }
    return '';
  }
  function itemText(x) {
    if (x == null) return '';
    if (typeof x === 'string') return x.trim();
    if (typeof x === 'number') return String(x);
    if (typeof x === 'object') {
      var n = pickStr(x, ['name', 'label', 'title', 'text', 'msg']);
      var d = pickStr(x, ['desc', 'description', 'detail', 'effect', 'note']);
      if (n && d && d !== n && d.indexOf(n) < 0) return n + ' — ' + d;
      return n || d || '';
    }
    return '';
  }
  function normList(v) {
    var out = [];
    if (v == null) return out;
    if (typeof v === 'string') {
      var parts = v.split(/\s*(?:[·•,;|]|\n)\s*/);
      for (var i = 0; i < parts.length; i++) if (parts[i].trim()) out.push(parts[i].trim());
      return out;
    }
    if (Array.isArray(v)) { for (var j = 0; j < v.length; j++) { var t = itemText(v[j]); if (t) out.push(t); } return out; }
    if (typeof v === 'object') { var ks = Object.keys(v); for (var k = 0; k < ks.length; k++) { var t2 = itemText(v[ks[k]]) || ks[k]; if (t2) out.push(t2); } }
    return out;
  }
  /* {name, desc} 배열 → 이름만(배지·칩용) */
  function normNames(v) {
    var out = [];
    if (v == null) return out;
    if (typeof v === 'string') return normList(v);
    if (Array.isArray(v)) {
      for (var i = 0; i < v.length; i++) {
        var x = v[i]; if (x == null) continue;
        if (typeof x === 'string') { if (x.trim()) out.push(x.trim()); }
        else if (typeof x === 'object') { var n = pickStr(x, ['name', 'label', 'title', 'text']); if (n) out.push(n); }
      }
      return out;
    }
    if (typeof v === 'object') { var ks = Object.keys(v); for (var k = 0; k < ks.length; k++) { var t = itemText(v[ks[k]]) || ks[k]; if (t) out.push(t); } }
    return out;
  }
  function maxRiskLevel(v) {
    var mx = 0;
    if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) { var lv = v[i] && Number(v[i].level); if (lv > mx) mx = lv; } }
    return mx;
  }
  /* 금액/텍스트 혼용 필드 → 표시 문자열 */
  function moneyText(v) {
    if (v == null) return '';
    if (typeof v === 'number') return isFinite(v) ? won(v) : '';
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'object') {
      var parts = [];
      var keys = Object.keys(v);
      for (var i = 0; i < keys.length && parts.length < 4; i++) {
        var k = keys[i]; var x = v[k];
        if (x == null || x === '') continue;
        if (typeof x === 'number' && isFinite(x)) parts.push(won(x));
        else if (typeof x === 'string') parts.push(x.trim());
      }
      return parts.join(' · ');
    }
    return '';
  }
  function cashOf(x) {
    var v = pickVal(x, ['cash', 'initialCash', 'startCash', 'seedCash', 'cash18', 'cashAt18', 'supportCash', 'initialCashWon']);
    if (v == null) { var g = pickVal(x, ['initial', 'support', 'start']); if (g && typeof g === 'object') v = pickVal(g, ['cash', 'cash18', 'cashWon']); }
    if (v == null) { var pa = pickVal(x, ['parents', 'parent']); if (pa && typeof pa === 'object') v = pickVal(pa, ['cash', 'supportCash', 'support', 'cashSupport']); }
    if (v == null) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var n = Number(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) && String(v).length ? n : null;
  }
  function assetOf(x) {
    var v = pickVal(x, ['assetText', 'assetsText', 'initialAssets', 'assetsDesc', 'assetDesc', 'startAssets', 'supportAssets', 'initialAsset', 'asset', 'assets']);
    if (v == null) { var g = pickVal(x, ['initial', 'support', 'start']); if (g && typeof g === 'object') v = pickVal(g, ['asset', 'assets', 'assetText', 'equity']); }
    return moneyText(v);
  }
  function parentAssetsOf(x) {
    if (!x || typeof x !== 'object') return '';
    var vt = pickVal(x, ['parentAssetsText', 'parentAssetsDesc', 'parentTotalAssetsText']);
    if (typeof vt === 'string' && vt.trim()) return vt.trim();
    var arr = pickVal(x, ['parentAssets', 'parentsAssets']);
    if (Array.isArray(arr)) {
      var total = 0, labels = [], any = false;
      for (var i = 0; i < arr.length; i++) {
        var a = arr[i]; if (!a || typeof a !== 'object') continue; any = true;
        if (a.value != null && isFinite(Number(a.value))) total += Number(a.value);
        var l = a.label || a.name || a.title || ''; if (l) labels.push(String(l).trim());
      }
      var tot = pickVal(x, ['parentAssetsTotal', 'parentAssetTotal', 'assetValue', 'parentAssetsWon']);
      if (tot != null && isFinite(Number(tot)) && Number(tot) > 0) total = Number(tot);
      if (any) {
        var head = labels.length ? (labels[0] + (labels.length > 1 ? ' 외 ' + (labels.length - 1) + '건' : '')) : '';
        if (total > 0 && head) return won(total) + ' · ' + head;
        if (total > 0) return won(total);
        if (head) return head;
      }
    }
    var v2 = pickVal(x, ['parentAssets', 'parentAsset', 'parentWealth', 'parentTotalAssets', 'parentEstate']);
    if (v2 != null && !Array.isArray(v2)) { var s2 = moneyText(v2); if (s2) return s2; }
    var pa = pickVal(x, ['parents', 'parent']);
    if (pa && typeof pa === 'object') { var s3 = moneyText(pickVal(pa, ['assets', 'asset', 'wealth', 'estate', 'totalAssets'])); if (s3) return s3; }
    var eok = pickVal(x, ['parentAssetsEok', 'parentAssetEok']);
    if (eok != null) return won(num(eok) * 1e8);
    return '';
  }
  function parentShareOf(x) {
    if (!x || typeof x !== 'object') return '';
    var v = pickVal(x, ['parentShare', 'parentShareText', 'parentStake', 'parentEquity', 'parentEquityText', 'stakeText', 'shareText', 'stakePct', 'sharePct', 'parentEquityPct', 'stake', 'equity']);
    if (v == null) { var pa = pickVal(x, ['parents', 'parent']); if (pa && typeof pa === 'object') v = pickVal(pa, ['share', 'stake', 'equity', 'shareText', 'sharePct', 'stakePct', 'equityPct']); }
    if (v == null) return '';
    if (typeof v === 'number') { if (!isFinite(v) || v === 0) return ''; var pv = (v > 0 && v < 1) ? v * 100 : v; return (Math.round(pv * 10) / 10).toLocaleString('ko-KR') + '%'; }
    var s = String(v).trim(); if (!s || /^0\s*%?$/.test(s)) return ''; return s;
  }
  function boolOf(x, keys) {
    for (var i = 0; i < keys.length; i++) { var v = x[keys[i]]; if (typeof v === 'boolean') return v; if (v === 1 || v === '1' || v === 'true') return true; if (v === 0 || v === '0' || v === 'false') return false; }
    return null;
  }
  function normOrigin(x) {
    if (!x || typeof x !== 'object') return null;
    var id = String(pickVal(x, ['id', 'key', 'code', 'originId', 'originKey']) || '');
    if (!id) return null;
    var cashV = cashOf(x);
    var bizV = boolOf(x, ['bizEligible', 'isBusinessEligible', 'businessEligible', 'bizSuccession', 'bizInherit', 'familyBiz', 'biz']);
    var larV = boolOf(x, ['largestShareholder', 'isLargestShareholder', 'largestShare', 'largest', 'surcharge', 'shareSurcharge']);
    var riskRaw = pickVal(x, ['risks', 'risksList', 'downsides', 'penalties', 'drawbacks', 'dangers', 'risk']);
    var supV = pickVal(x, ['supportMonthly', 'monthlySupport', 'familySupport']);
    var sup = (supV != null && isFinite(Number(supV))) ? Math.max(0, Number(supV)) : null;
    var o = {
      id: id,
      cat: normCat(pickVal(x, ['cat', 'category', 'categoryId', 'catId', 'catKey', 'group', 'groupId', 'categoryLabel'])),
      name: pickStr(x, ['name', 'title', 'label', 'nm']) || id,
      icon: pickStr(x, ['icon', 'emoji']),
      concept: pickStr(x, ['concept', 'tagline', 'oneLiner', 'summary', 'desc', 'description', 'blurb', 'line', 'subtitle', 'motto']),
      desc: pickStr(x, ['desc', 'description']),
      cash: cashV,
      cashText: (cashV != null && cashV >= 0) ? won(cashV) : '',
      support: sup,
      supportText: (sup != null && sup > 0) ? won(sup) : '',
      assetText: assetOf(x),
      parentAssets: parentAssetsOf(x),
      parentShare: parentShareOf(x),
      perks: normNames(pickVal(x, ['perks', 'perksList', 'benefits', 'specials', 'advantages', 'boons', 'perk'])),
      risks: normNames(riskRaw),
      riskLevel: maxRiskLevel(riskRaw),
      biz: bizV === true,
      largest: larV === true,
      _fb: false
    };
    return o;
  }
  function buildCatalog() {
    var o = ORG();
    var useOrg = !!(o && Array.isArray(o.LIST) && o.LIST.length);
    var src = useOrg ? 'org' : 'fallback';
    if (_cat && _catSrc === src && _catRef === o) return _cat;
    var list = [], seen = {};
    if (useOrg) {
      for (var i = 0; i < o.LIST.length; i++) {
        var n = normOrigin(o.LIST[i]); if (!n) continue;
        if (seen[n.id]) { n.id = n.id + '_' + (i + 1); }
        seen[n.id] = 1; list.push(n);
      }
    }
    if (!list.length) { src = 'fallback'; for (var j = 0; j < FALLBACK.length; j++) list.push(FALLBACK[j]); }
    _cat = list; _catSrc = src; _catRef = o; _catById = {};
    for (var k = 0; k < list.length; k++) _catById[list[k].id] = list[k];
    return _cat;
  }
  function catalog() { return buildCatalog(); }
  function catalogSrc() { buildCatalog(); return _catSrc; }
  function catById(id) { buildCatalog(); return _catById[String(id)] || null; }
  function catMeta(id) { return CAT_MAP[id] || { id: id || '', label: id ? String(id) : '기타', icon: '' }; }

  /* B300a 자격 함수 우선, 없으면 정의 플래그 */
  function isBiz(o) {
    if (!o) return false;
    var g = ORG();
    if (g && typeof g.isBusinessEligible === 'function') { try { return !!g.isBusinessEligible(o.id); } catch (e) { } }
    return !!o.biz;
  }
  function isLargest(o) {
    if (!o) return false;
    var g = ORG();
    if (g && typeof g.isLargestShareholder === 'function') { try { return !!g.isLargestShareholder(o.id); } catch (e) { } }
    return !!o.largest;
  }

  /* ─────────────────────────── 상태에서 배경 읽기 ─────────────────────────── */
  function summaryOf(s) {
    if (!s) return null;
    var g = ORG();
    if (g && typeof g.summary === 'function') {
      try {
        var sm = g.summary(s);
        if (sm && typeof sm === 'object') return sm;
        if (typeof sm === 'string' && sm) { var d = catById(sm); return d ? { id: sm } : { id: sm }; }
      } catch (e) { }
    }
    return null;
  }
  function originIdFrom(obj) {
    if (!obj || typeof obj !== 'object') return null;
    var keys = ['goldOriginId', 'goldOriginKey', 'goldOrigin', 'originId', 'origin', 'goldId', 'goldOriginID'];
    for (var i = 0; i < keys.length; i++) {
      var v = obj[keys[i]]; if (v == null) continue;
      if (typeof v === 'string' && v.trim()) return v.trim();
      if (typeof v === 'object') { var id = v.id || v.key || v.originId || v.code; if (id) return String(id); }
    }
    return null;
  }
  function originIdOf(s) {
    if (!s) return null;
    var sm = summaryOf(s);
    if (sm) { var sid = sm.id || sm.originId || sm.key || sm.code || null; if (sid) return String(sid); }
    var holders = [s, s.player, s.gold, s.meta, s.family];
    if (s.player) holders.push(s.player.gold, s.player.goldOrigin, s.player.origin);
    for (var i = 0; i < holders.length; i++) { var id = originIdFrom(holders[i]); if (id) return id; }
    return null;
  }
  function legacyTrustBal(s) {
    if (!s) return 0;
    var p = s.player || {}; var best = 0;
    var cands = [p.parentTrustB269, p.parentTrust, s.parentTrust, (s.family && s.family.parentTrust)];
    for (var i = 0; i < cands.length; i++) {
      var t = cands[i]; if (!t || typeof t !== 'object') continue;
      var b = num(t.bal != null ? t.bal : (t.balance != null ? t.balance : 0));
      if (b > best) best = b;
    }
    try { var sm = summaryOf(s); if (sm && sm.legacyTrustBalance != null && isFinite(Number(sm.legacyTrustBalance)) && Number(sm.legacyTrustBalance) > best) best = Number(sm.legacyTrustBalance); } catch (e) { }
    return Math.round(best);
  }

  /* ─────────────────────────── 상속세 미니 프리뷰 ─────────────────────────── */
  function taxInfo(s) {
    var out = { ok: false, taxAmt: null, effRate: null, bizDed: null, bizDedYears: null, largestShareBase: null, largestShareAdd: null, installment: null, cashShortfall: null, liquidationCover: null, discount: false, rivalPenalty: false, gross: null, net: null, taxable: null };
    var sm = SIM(); if (!sm || typeof sm.successionTaxEstimate !== 'function') return out;
    var pv = null; try { if (typeof sm.successionPreview === 'function') pv = sm.successionPreview(s); } catch (e0) { pv = null; }
    var opts = {}; if (pv) { opts.discount = !!pv.taxDiscount; opts.rivalPenalty = !!pv.rivalPenalty; }
    var est = null; try { est = sm.successionTaxEstimate(s, opts); } catch (e1) { est = null; }
    if (!est) return out;
    out.ok = true;
    out.taxAmt = Math.max(0, Math.round(num(est.taxAmt)));
    out.net = Math.max(0, Math.round(num(est.netEstate)));
    out.gross = Math.max(0, Math.round(num(est.grossEstate)));
    out.taxable = Math.max(0, Math.round(num(est.taxable)));
    out.effRate = (est.effectiveRate != null && isFinite(Number(est.effectiveRate))) ? Number(est.effectiveRate) : (out.net > 0 ? out.taxAmt / out.net : 0);
    out.bizDed = (est.bizDed != null && isFinite(Number(est.bizDed))) ? Math.max(0, Math.round(Number(est.bizDed))) : null;
    out.bizDedYears = (est.bizDedYears != null && isFinite(Number(est.bizDedYears))) ? Number(est.bizDedYears) : null;
    out.bizEligible = (est.bizEligible != null) ? !!est.bizEligible : null;
    out.bizDedCap = (est.bizDedCap != null && isFinite(Number(est.bizDedCap))) ? Math.max(0, Math.round(Number(est.bizDedCap))) : null;
    out.largestShareBase = (est.largestShareBase != null && isFinite(Number(est.largestShareBase))) ? Math.max(0, Math.round(Number(est.largestShareBase))) : null;
    out.largestShareAdd = (est.largestShareAdd != null && isFinite(Number(est.largestShareAdd))) ? Math.max(0, Math.round(Number(est.largestShareAdd))) : null;
    out.installment = Math.max(0, Math.round(num(est.installmentNeed)));
    out.cashShortfall = Math.max(0, Math.round(num(est.cashShortfall)));
    out.liquidationCover = Math.max(0, Math.round(num(est.liquidationCover)));
    out.discount = !!opts.discount; out.rivalPenalty = !!opts.rivalPenalty;
    return out;
  }

  /* ─────────────────────────── 뷰모델 (인게임 카드) ─────────────────────────── */
  function viewModel(s) {
    var p = (s && s.player) || {};
    var id = originIdOf(s);
    var def = id ? catById(id) : null;
    var smRaw = summaryOf(s);
    var sm = smRaw || {};
    var applied = !!(smRaw && smRaw.applied !== false && (sm.id || sm.name));
    var o = def || {};
    var name = String((applied ? (sm.name || sm.title) : '') || o.name || (id ? id : ''));
    var catId = normCat((applied ? (sm.cat || sm.category || sm.categoryId) : '') || o.cat) || null;
    var concept = String((applied ? (sm.concept || sm.tagline) : '') || o.concept || sm.desc || '');
    var parentAssets = (applied ? moneyText(pickVal(sm, ['parentAssetsStr', 'parentWealth', 'parentAsset'])) : '') || parentAssetsOf(sm) || o.parentAssets || '';
    var parentShare = parentShareOf(sm) || o.parentShare || '';
    var perks = applied ? normNames(pickVal(sm, ['perks', 'perksList', 'benefits', 'activePerks'])) : [];
    if (!perks.length) perks = (o.perks || []).slice();
    var risks = applied ? normNames(pickVal(sm, ['risks', 'risksList', 'downsides'])) : [];
    if (!risks.length) risks = (o.risks || []).slice();
    var cash = null;
    if (applied && sm.cash != null && isFinite(Number(sm.cash)) && Number(sm.cash) > 0) cash = Number(sm.cash);
    else if (o.cash != null && isFinite(Number(o.cash))) cash = Number(o.cash);
    var support = applied && sm.supportMonthly != null && isFinite(Number(sm.supportMonthly)) ? Number(sm.supportMonthly) : (o.support != null ? o.support : null);
    var assetText = moneyText(pickVal(sm, ['assetText', 'assetsText', 'assetStr'])) || o.assetText || '';
    var riskLevel = o.riskLevel || 0;

    /* 상태에서 보완(부모 땅·사업체 배당 — B300a 미적용 구세이브 포함) */
    var derived = [];
    if (!parentAssets) {
      try {
        var W = root.RW_WORLD || {};
        var reg = (W.REGIONS || {})[p.regionId] || null;
        if (p.flags && p.flags.parentLand && reg) derived.push('부모 땅 ' + (reg.fullName || reg.name || p.regionId) + (reg.priceEok ? ' (' + reg.priceEok + '억원)' : ''));
      } catch (e0) { }
      if (p.flags && p.flags.parentBusiness) derived.push('부모 사업체(월 배당 300만원)');
      parentAssets = derived.join(' · ');
    }
    if (!parentShare) { if (isLargest(o)) parentShare = '최대주주 지분 (기업 지배)'; }

    var biz = isBiz(o) && !!o.id;
    var largest = isLargest(o) && !!o.id;
    var tax = taxInfo(s);
    var legacyBal = legacyTrustBal(s);

    var effTxt = tax.ok ? pct(tax.effRate) : '—';
    var bizTxt;
    if (!tax.ok) bizTxt = '—';
    else if (tax.bizDed != null) {
      if (tax.bizDed > 0) bizTxt = won(tax.bizDed) + (tax.bizDedYears != null ? ' (보유 ' + tax.bizDedYears + '년)' : '');
      else bizTxt = ((tax.bizEligible != null ? tax.bizEligible : biz) ? '0원 (공제 한도·대상 자산 없음)' : '대상 아님');
    } else bizTxt = biz ? '—' : '대상 아님';
    var surTxt;
    if (!tax.ok) surTxt = '—';
    else if (tax.largestShareAdd != null) {
      if (tax.largestShareAdd > 0) surTxt = '+' + won(tax.largestShareAdd) + (tax.largestShareBase ? ' (주식 평가 ' + won(tax.largestShareBase) + ')' : '');
      else surTxt = (largest ? '0원 (할증 대상 아님)' : '대상 아님');
    } else surTxt = largest ? '—' : '대상 아님';

    return {
      id: o.id || id || '', name: name || '금수저 가문', icon: o.icon || sm.icon || '', catId: catId, catLabel: catMeta(catId).label, catIcon: catMeta(catId).icon,
      concept: concept, cashText: (cash != null ? won(cash) : ''), supportText: (support != null && support > 0 ? won(support) : ''), assetText: assetText,
      parentAssets: parentAssets || '—', parentShare: parentShare || '—',
      perks: perks, risks: risks, riskLevel: riskLevel, biz: biz, largest: largest,
      tax: tax, legacyBal: legacyBal,
      taxLine: { taxAmt: tax.ok ? won(tax.taxAmt) : '—', eff: effTxt, bizDed: bizTxt, surcharge: surTxt, installment: tax.ok ? won(tax.installment) : '—' },
      summaryShort: (name || '금수저 가문') + (tax.ok ? ' · 예상 상속세 ' + won(tax.taxAmt) : '')
    };
  }

  /* ─────────────────────────── HTML — 시작 화면 선택 블록 ─────────────────────────── */
  function selectedIdFromForm() {
    try { var a = A(); if (a && a.UI && a.UI.startForm && a.UI.startForm.goldOriginId) return String(a.UI.startForm.goldOriginId); } catch (e) { }
    return state.selectedId || null;
  }
  function pickBlockHtml() {
    var id = selectedIdFromForm(); var o = id ? catById(id) : null;
    var fb = catalogSrc() === 'fallback';
    var h = '<div class="go300-pick-h"><span aria-hidden="true">👑</span> 금수저 가문 배경</div>';
    if (o) {
      var cm = catMeta(o.cat);
      h += '<div class="go300-pick-name">' + (o.icon ? '<span aria-hidden="true">' + esc(o.icon) + '</span> ' : '') + esc(o.name) + '</div>';
      var sub = [];
      if (o.cat) sub.push(cm.label);
      if (o.concept) sub.push(o.concept);
      if (o.cashText) sub.push('초기 현금 ' + o.cashText);
      if (o.supportText) sub.push('월 지원금 ' + o.supportText);
      if (o.assetText) sub.push(o.assetText);
      h += '<div class="go300-pick-sub">' + esc(sub.join(' · ')) + '</div>';
    } else {
      h += '<div class="go300-pick-name">미선택 — 시작하면 🎲 랜덤 배정</div>';
      h += '<div class="go300-pick-sub">25종 중 하나를 직접 고르거나, 그냥 시작하면 자동으로 랜덤 배정됩니다.</div>';
    }
    if (fb) h += '<div class="go300-warn">⚠ 가문 배경 모듈(RW_GOLD_ORIGINS) 미로드 — 미리보기 목록으로 표시 중</div>';
    h += '<button type="button" class="btn primary go300-open-btn" id="go300-open" data-go300-act="open">' + (o ? '👑 가문 배경 바꾸기' : '👑 가문 배경 선택 (25종)') + '</button>';
    return h;
  }

  /* ─────────────────────────── HTML — 선택 시트/모달 ─────────────────────────── */
  function filteredList() {
    var list = catalog();
    if (state.cat === 'all') return list;
    var out = []; for (var i = 0; i < list.length; i++) if (list[i].cat === state.cat) out.push(list[i]);
    return out;
  }
  function countText() {
    var n = filteredList().length;
    if (state.cat === 'all') return '전체 ' + n + '종';
    return catMeta(state.cat).label + ' ' + n + '종';
  }
  function chipsHtml() {
    var list = catalog(); var counts = { all: list.length };
    for (var i = 0; i < list.length; i++) { var c = list[i].cat; if (c) counts[c] = (counts[c] || 0) + 1; }
    var h = '';
    for (var k = 0; k < CATS.length; k++) {
      var c2 = CATS[k]; var on = state.cat === c2.id;
      h += '<button type="button" class="go300-chip' + (on ? ' on' : '') + '" data-go300-cat="' + c2.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        (c2.icon ? '<span aria-hidden="true">' + c2.icon + '</span> ' : '') + esc(c2.label) + ' <small>' + (counts[c2.id] || 0) + '</small></button>';
    }
    return h;
  }
  function cardHtml(o) {
    var cm = catMeta(o.cat);
    var sel = selectedIdFromForm() === o.id;
    var h = '<button type="button" class="go300-card' + (sel ? ' on' : '') + '" data-go300-pick="' + esc(o.id) + '" aria-pressed="' + (sel ? 'true' : 'false') + '">';
    h += '<span class="go300-card-top"><span class="go300-cat-pill">' + (cm.icon ? '<span aria-hidden="true">' + cm.icon + '</span> ' : '') + esc(cm.label) + '</span>';
    if (isBiz(o)) h += '<span class="go300-bdg go300-bdg-biz">🏛 가업상속 해당</span>';
    if (isLargest(o)) h += '<span class="go300-bdg go300-bdg-sur">📈 할증 +20% 해당</span>';
    h += '</span>';
    h += '<span class="go300-name">' + (o.icon ? '<span aria-hidden="true">' + esc(o.icon) + '</span> ' : '') + esc(o.name) + '</span>';
    if (o.concept) h += '<span class="go300-concept">' + esc(o.concept) + '</span>';
    var ini = [];
    if (o.cashText) ini.push('현금 ' + o.cashText);
    if (o.supportText) ini.push('월 지원금 ' + o.supportText);
    if (o.assetText) ini.push(o.assetText);
    if (ini.length) h += '<span class="go300-meta"><b class="go300-mk">초기 지원</b> ' + esc(ini.join(' · ')) + '</span>';
    if (o.parentAssets || o.parentShare) {
      var pa = []; if (o.parentAssets) pa.push(o.parentAssets); if (o.parentShare) pa.push(o.parentShare);
      h += '<span class="go300-meta"><b class="go300-mk">부모 자산·지분</b> ' + esc(pa.join(' · ')) + '</span>';
    }
    if (o.perks.length) h += '<span class="go300-meta"><b class="go300-mk">핵심 특전</b> ' + esc(o.perks.join(' · ')) + '</span>';
    if (o.risks.length) {
      h += '<span class="go300-riskrow"><b class="go300-mk">리스크</b> ';
      for (var i = 0; i < o.risks.length; i++) h += '<span class="go300-bdg go300-bdg-risk">⚠ ' + esc(o.risks[i]) + '</span>';
      h += '</span>';
    }
    h += '</button>';
    return h;
  }
  function listHtml() {
    var list = filteredList();
    if (!list.length) return '<div class="go300-empty">이 대분류에 표시할 배경이 없습니다.<br>다른 대분류를 골라 보세요.</div>';
    var h = '';
    for (var i = 0; i < list.length; i++) h += cardHtml(list[i]);
    return h;
  }
  function sheetInnerHtml() {
    return '' +
      '<div class="go300-handle" aria-hidden="true"></div>' +
      '<div class="go300-top">' +
        '<div class="go300-head">' +
          '<div class="go300-head-t">' +
            '<h2 class="go300-title" id="go300-title">👑 금수저 가문 배경</h2>' +
            '<div class="go300-desc">5개 대분류 · 25종 — 초기 지원·특전·리스크가 다릅니다. 카드를 누르면 선택됩니다.</div>' +
          '</div>' +
          '<button type="button" class="go300-x" data-go300-close aria-label="가문 배경 선택 닫기">✕</button>' +
        '</div>' +
        '<div class="go300-chips" role="tablist" aria-label="대분류 필터">' + chipsHtml() + '</div>' +
        '<div class="go300-frow">' +
          '<span class="go300-count" id="go300-count">' + esc(countText()) + '</span>' +
          '<button type="button" class="go300-rand" id="go300-random" data-go300-act="random">🎲 랜덤 배정</button>' +
        '</div>' +
      '</div>' +
      '<div class="go300-list" id="go300-list">' + listHtml() + '</div>' +
      '<p class="go300-foot">선택하지 않고 시작하면 25종 중 하나가 🎲 랜덤 배정됩니다.</p>';
  }
  function refreshSheet() {
    if (!DOC) return;
    var listEl = DOC.getElementById('go300-list'); if (!listEl) return;
    listEl.innerHTML = listHtml();
    var c = DOC.getElementById('go300-count'); if (c) c.textContent = countText();
    var chips = DOC.querySelectorAll('#go300-ov .go300-chips [data-go300-cat]');
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute('data-go300-cat') === state.cat;
      if (on) chips[i].classList.add('on'); else chips[i].classList.remove('on');
      chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  /* ─────────────────────────── 시트 열기/닫기/선택 ─────────────────────────── */
  function openGoldOriginPicker() {
    if (!DOC || !DOC.body) return false;
    if (DOC.getElementById('go300-ov')) { state.open = true; return true; }
    if (state.cat !== 'all' && !CAT_IDS[state.cat]) state.cat = 'all';
    var ov = DOC.createElement('div');
    ov.id = 'go300-ov'; ov.className = 'go300-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'go300-title');
    var sh = DOC.createElement('div'); sh.className = 'go300-sheet'; sh.id = 'go300-sheet';
    sh.innerHTML = sheetInnerHtml();
    ov.appendChild(sh);
    DOC.body.appendChild(ov);
    state.open = true;
    try { sh.scrollTop = 0; } catch (e) { }
    return true;
  }
  function closeGoldOriginPicker() {
    state.open = false;
    if (!DOC) return false;
    var ov = DOC.getElementById('go300-ov'); if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    return true;
  }
  function setCat(cat) {
    cat = String(cat || 'all'); if (!CAT_IDS[cat]) cat = 'all';
    state.cat = cat; refreshSheet();
    try { var sh = DOC.getElementById('go300-sheet'); if (sh) sh.scrollTop = Math.min(sh.scrollTop, 120); } catch (e) { }
    return cat;
  }
  function selectOrigin(id, opts) {
    id = String(id == null ? '' : id); if (!id) return false;
    var o = catById(id); if (!o) return false;
    var a = A();
    try { if (a && a.UI && a.UI.startForm) a.UI.startForm.goldOriginId = id; } catch (e) { }
    state.selectedId = id;
    opts = opts || {};
    if (state.open) closeGoldOriginPicker();
    toast((opts.random ? '🎲 랜덤 배정 — ' : '👑 가문 배경: ') + o.name + (catalogSrc() === 'fallback' ? ' (미리보기)' : ''));
    scheduleApply();
    return true;
  }
  function randomPick() {
    var list = filteredList(); if (!list.length) list = catalog(); if (!list.length) return null;
    var id = null; var g = ORG();
    if (state.cat === 'all' && g && typeof g.pickRandom === 'function') {
      try {
        var seed = ((Date.now() % 2147483647) ^ Math.floor(Math.random() * 2147483647)) >>> 0;
        var r = g.pickRandom(seed);
        id = (typeof r === 'string') ? r : (r && typeof r === 'object' ? (r.id || r.key || r.originId || null) : null);
      } catch (e0) { id = null; }
    }
    if (!id || !catById(id) || (state.cat !== 'all' && catById(id).cat !== state.cat)) {
      var pick = list[Math.floor(Math.random() * list.length)]; id = pick.id;
    }
    state.lastRandomId = id;
    selectOrigin(id, { random: true });
    return id;
  }
  function migrateLegacy() {
    var a = A(); var s = (a && typeof a.S === 'function') ? a.S() : (SIM() && SIM().state);
    if (!s || !s.player) { toast('진행 중인 게임이 없습니다'); return { ok: false, msg: 'no_state' }; }
    var g = ORG();
    if (!g || typeof g.migrateLegacyParentTrust !== 'function') {
      toast('가문 배경 모듈(RW_GOLD_ORIGINS)이 아직 로드되지 않았습니다');
      return { ok: false, msg: 'no_module' };
    }
    var r = null;
    try { r = g.migrateLegacyParentTrust(s); } catch (e) { r = { ok: false, msg: '전환 처리 중 오류가 발생했습니다' }; }
    var ok = !(r && r.ok === false);
    if (ok) {
      var amt = (r && (r.amount != null ? r.amount : (r.moved != null ? r.moved : (r.converted != null ? r.converted : (r.bal != null ? r.bal : null)))));
      toast((r && r.msg) ? r.msg : ('🔄 가문 자산으로 전환 완료' + (amt ? ' — ' + won(amt) : '')));
      try { if (a && a.UI) a.UI.dirty = true; } catch (e1) { }
      try { if (a && typeof a.renderScreen === 'function') a.renderScreen(); } catch (e2) { }
      try { if (a && typeof a.updateHUD === 'function') a.updateHUD(); } catch (e3) { }
      scheduleApply();
    } else toast((r && r.msg) || '전환할 동결 신탁 잔액이 없습니다');
    return r || { ok: ok };
  }

  /* ─────────────────────────── 인게임 카드 HTML ─────────────────────────── */
  function ingameCardHtml(vm) {
    var h = '<div class="card go300-ing" id="go300-card">';
    h += '<h3 class="go300-ing-h">👑 내 가문 배경 — ' + (vm.icon ? '<span aria-hidden="true">' + esc(vm.icon) + '</span> ' : '') + esc(vm.name) + '</h3>';
    h += '<div class="go300-ing-top">';
    if (vm.catId) h += '<span class="go300-cat-pill">' + (vm.catIcon ? '<span aria-hidden="true">' + vm.catIcon + '</span> ' : '') + esc(vm.catLabel) + '</span>';
    if (vm.biz) h += '<span class="go300-bdg go300-bdg-biz">🏛 가업상속 해당</span>';
    if (vm.largest) h += '<span class="go300-bdg go300-bdg-sur">📈 최대주주 할증 +20%</span>';
    h += '</div>';
    if (vm.concept) h += '<div class="go300-ing-concept">' + esc(vm.concept) + '</div>';
    h += '<div class="kv"><span class="k">가문 배경</span><span class="v">' + esc(vm.name) + '</span></div>';
    h += '<div class="kv"><span class="k">대분류</span><span class="v">' + esc(vm.catId ? vm.catLabel : '—') + '</span></div>';
    h += '<div class="kv"><span class="k">부모 자산</span><span class="v">' + esc(vm.parentAssets) + '</span></div>';
    h += '<div class="kv"><span class="k">부모 지분</span><span class="v">' + esc(vm.parentShare) + '</span></div>';
    if (vm.cashText || vm.assetText) {
      var ini = []; if (vm.cashText) ini.push('현금 ' + vm.cashText); if (vm.supportText) ini.push('월 지원금 ' + vm.supportText + ' (19~59세)'); if (vm.assetText) ini.push(vm.assetText);
      h += '<div class="kv"><span class="k">초기 지원</span><span class="v">' + esc(ini.join(' · ')) + '</span></div>';
    }
    h += '<div class="go300-sec-t">✨ 활성 특전</div>';
    if (vm.perks.length) {
      h += '<div class="go300-tagwrap">';
      for (var i = 0; i < vm.perks.length; i++) h += '<span class="go300-perk">' + esc(vm.perks[i]) + '</span>';
      h += '</div>';
    } else h += '<div class="go300-muted">표시할 특전 정보가 없습니다.</div>';
    h += '<div class="go300-sec-t">⚠ 리스크</div>';
    if (vm.risks.length) {
      h += '<div class="go300-tagwrap">';
      for (var j = 0; j < vm.risks.length; j++) h += '<span class="go300-bdg go300-bdg-risk">⚠ ' + esc(vm.risks[j]) + '</span>';
      h += '</div>';
    } else h += '<div class="go300-muted">표시할 리스크 정보가 없습니다.</div>';

    h += '<div class="go300-tax" id="go300-tax">';
    h += '<div class="go300-tax-h">🏛️ 예상 상속세 미니 프리뷰</div>';
    h += '<div class="kv"><span class="k">예상 상속세</span><span class="v"><b id="go300-kv-tax">' + esc(vm.taxLine.taxAmt) + '</b></span></div>';
    h += '<div class="kv"><span class="k">실효세율</span><span class="v" id="go300-kv-eff">' + esc(vm.taxLine.eff) + '</span></div>';
    h += '<div class="kv"><span class="k">가업상속공제</span><span class="v" id="go300-kv-biz">' + esc(vm.taxLine.bizDed) + '</span></div>';
    h += '<div class="kv"><span class="k">최대주주 +20% 할증</span><span class="v" id="go300-kv-sur">' + esc(vm.taxLine.surcharge) + '</span></div>';
    h += '<div class="kv"><span class="k">연부연납 예상액</span><span class="v" id="go300-kv-ins">' + esc(vm.taxLine.installment) + '</span></div>';
    if (vm.tax.ok) {
      var notes = [];
      if (vm.tax.discount) notes.push('가정법원 가사조정 50% 감면 반영');
      if (vm.tax.rivalPenalty) notes.push('친족 경쟁 열세 +20% 가산 반영');
      if (vm.tax.cashShortfall > 0) notes.push('현금 부족 ' + won(vm.tax.cashShortfall) + ' — 주식·코인 매각 대납 ' + won(vm.tax.liquidationCover) + ' 후 잔액이 연부연납으로 이관');
      h += '<div class="note">현재 재산 기준 산출 상속세 · 일괄공제·배우자공제 반영(유언장 기부 감면 반영 전)' + (notes.length ? ' · ' + esc(notes.join(' · ')) : '') + '</div>';
    } else {
      h += '<div class="note">상속세 산출 함수를 사용할 수 없어 지금은 미리보기를 표시하지 않습니다.</div>';
    }
    h += '</div>';

    if (vm.legacyBal > 0) {
      h += '<div class="go300-legacy" id="go300-legacy">';
      h += '<div class="go300-legacy-t">🏛️ 구세이브 동결 가문 신탁 잔액 <b>' + esc(won(vm.legacyBal)) + '</b></div>';
      h += '<div class="go300-legacy-d">가문 신탁에 묶여 있던 잔액을 이 가문 배경의 자산으로 옮길 수 있습니다.</div>';
      h += '<button type="button" class="btn primary full go300-mig" id="go300-migrate" data-go300-act="migrate">🔄 가문 자산으로 전환</button>';
      h += '</div>';
    }
    h += '<div class="note">금수저 가문 배경은 새 게임 시작 때 고른 배경입니다. 특전·리스크는 배경마다 다르며, 상속세 프리뷰는 지금 보유한 재산을 그대로 물려준다고 가정한 값입니다.</div>';
    h += '</div>';
    return h;
  }

  /* ─────────────────────────── DOM 주입 — 시작 화면 ─────────────────────────── */
  function applyStart(scr, a) {
    var s = (a && typeof a.S === 'function') ? a.S() : null;
    var goldBtn = scr.querySelector('button.tier-card[data-tier="gold"]');
    var existing = DOC.getElementById('go300-pick');
    if (s || !goldBtn) { if (existing && existing.parentNode) existing.parentNode.removeChild(existing); return; }
    var goldSel = false;
    try { goldSel = !!(a && a.UI && a.UI.startForm && a.UI.startForm.tierId === 'gold'); } catch (e) { }
    if (!goldSel) { if (existing && existing.parentNode) existing.parentNode.removeChild(existing); return; }
    var card = goldBtn.closest ? goldBtn.closest('.card') : null;
    if (!card) return;
    var sig = 'pick|' + (selectedIdFromForm() || '') + '|' + catalogSrc() + '|' + catalog().length;
    if (existing && existing.parentNode === card && existing.getAttribute('data-go300-sig') === sig) return;
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    var box = DOC.createElement('div'); box.id = 'go300-pick'; box.className = 'go300-pick';
    box.setAttribute('data-go300-sig', sig);
    box.innerHTML = pickBlockHtml();
    card.appendChild(box);
  }

  /* ─────────────────────────── DOM 주입 — 인게임 가문 카드 ─────────────────────────── */
  function applyFamily(scr, a) {
    var s = (a && typeof a.S === 'function') ? a.S() : null;
    if (!s || !s.player) return;
    var UI = (a && a.UI) || {};
    if (UI.tab !== 'family') return;
    var sub = (UI.sub && UI.sub.family) || 'family';
    if (sub !== 'family') return;
    var kids = scr.children, first = null;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.tagName === 'SECTION' && (k.getAttribute('data-sec') || '').indexOf('family:family|') === 0) { first = k; break; }
    }
    if (!first) return;
    var p = s.player;
    var id = originIdOf(s);
    var eligible = (p.tierId === 'gold') || !!id;
    var section = scr.querySelector('section.sec[data-sec="' + SECKEY + '"]');
    if (!eligible) { if (section && section.parentNode) section.parentNode.removeChild(section); return; }
    var vm = viewModel(s);
    var sig = JSON.stringify([vm.id, vm.name, vm.catId, vm.concept, vm.parentAssets, vm.parentShare, vm.cashText, vm.assetText, vm.perks, vm.risks, vm.biz, vm.largest, vm.tax.ok, vm.tax.taxAmt, vm.tax.effRate, vm.tax.bizDed, vm.tax.bizDedYears, vm.tax.largestShareAdd, vm.tax.largestShareBase, vm.tax.installment, vm.tax.cashShortfall, vm.tax.discount, vm.tax.rivalPenalty, vm.legacyBal]);
    var openPref = true;
    try { var m = UI.openSections; if (m && typeof m.has === 'function' && m.has(SECKEY)) openPref = !!m.get(SECKEY); } catch (e) { }
    if (section && section.parentNode === scr && section.getAttribute('data-go300-sig') === sig) {
      var oNow = section.classList.contains('open');
      if (oNow !== openPref) { section.classList.toggle('open', openPref); var b0 = section.querySelector('.sec-h'); if (b0) b0.setAttribute('aria-expanded', openPref ? 'true' : 'false'); }
      return;
    }
    if (section && section.parentNode) section.parentNode.removeChild(section);
    section = DOC.createElement('section');
    section.className = 'sec' + (openPref ? ' open' : '');
    section.setAttribute('data-sec', SECKEY);
    section.setAttribute('data-go300-sig', sig);
    section.innerHTML = '<button type="button" class="sec-h" data-a="toggleSec" data-sec="' + SECKEY + '" aria-expanded="' + (openPref ? 'true' : 'false') + '">' +
      '<span class="sec-ico" aria-hidden="true">▶</span>' +
      '<span class="sec-t">👑 내 가문 배경 · 상속세 시뮬</span>' +
      '<span class="sec-s">' + esc(vm.summaryShort) + '</span></button>' +
      '<div class="sec-body">' + ingameCardHtml(vm) + '</div>';
    scr.insertBefore(section, first);
  }

  function apply() {
    if (!DOC) return 0;
    try {
      var scr = DOC.getElementById('screen'); if (!scr) return 0;
      var a = A();
      applyStart(scr, a);
      applyFamily(scr, a);
    } catch (e) { }
    return 1;
  }
  function scheduleApply() {
    try {
      if (typeof setTimeout !== 'function') { apply(); return; }
      if (_applyTimer != null) return;
      /* [B312] setTimeout(0) → 마이크로태스크 — DOM 변이와 같은 태스크(같은 페인트 프레임) 안에서 주입해 1프레임 늦은 2차 페인트(깜빡임) 제거 */
      var run = function () { _applyTimer = null; try { apply(); } catch (e) { } };
      if (typeof queueMicrotask === 'function') { _applyTimer = 1; queueMicrotask(run); }
      else if (typeof Promise === 'function') { _applyTimer = 1; Promise.resolve().then(run); }
      else { _applyTimer = setTimeout(run, 0); }
    } catch (e) { }
  }

  /* ─────────────────────────── 이벤트 ─────────────────────────── */
  function onClick(ev) {
    try {
      var t = ev && ev.target; if (!t || !t.closest) return;
      if (t.id === 'go300-ov') { if (ev.preventDefault) ev.preventDefault(); closeGoldOriginPicker(); return; }
      var el = t.closest('[data-go300-cat],[data-go300-pick],[data-go300-act],[data-go300-close]');
      if (!el) return;
      if (el.hasAttribute('data-go300-cat')) { if (ev.preventDefault) ev.preventDefault(); setCat(el.getAttribute('data-go300-cat')); return; }
      if (el.hasAttribute('data-go300-pick')) { if (ev.preventDefault) ev.preventDefault(); selectOrigin(el.getAttribute('data-go300-pick')); return; }
      if (el.hasAttribute('data-go300-close')) { if (ev.preventDefault) ev.preventDefault(); closeGoldOriginPicker(); return; }
      var act = el.getAttribute('data-go300-act');
      if (act === 'open') { if (ev.preventDefault) ev.preventDefault(); openGoldOriginPicker(); return; }
      if (act === 'random') { if (ev.preventDefault) ev.preventDefault(); randomPick(); return; }
      if (act === 'migrate') { if (ev.preventDefault) ev.preventDefault(); migrateLegacy(); return; }
    } catch (e) { }
  }
  function onKey(ev) {
    try { if (ev && (ev.key === 'Escape' || ev.keyCode === 27) && state.open) { closeGoldOriginPicker(); } } catch (e) { }
  }

  /* ─────────────────────────── SIM.newGame 래핑 (선택 배경 적용) ─────────────────────────── */
  function applyToState(s, id) {
    if (!s || !id) return false;
    var g = ORG(); if (!g || typeof g.applyOrigin !== 'function') return false;
    try {
      var cur = originIdOf(s);
      if (cur && String(cur) === String(id)) return true;
      var r = g.applyOrigin(s, id);
      return !(r && r.ok === false);
    } catch (e) { return false; }
  }
  function hookNewGame() {
    var sm = SIM(); if (!sm || typeof sm.newGame !== 'function' || sm.__go300hooked) return false;
    var orig = sm.newGame;
    sm.newGame = function (opts) {
      var o = opts || {};
      var chosen = null;
      try {
        if (o.tierId === 'gold') {
          chosen = o.goldOriginId || o.originId || null;
          if (!chosen) { try { var a = A(); if (a && a.UI && a.UI.startForm && a.UI.startForm.goldOriginId) chosen = String(a.UI.startForm.goldOriginId); } catch (e0) { } }
          if (!chosen && catalog().length) {
            var g = ORG(); var rid = null;
            if (g && typeof g.pickRandom === 'function') { try { var r = g.pickRandom((Date.now() ^ Math.floor(Math.random() * 2147483647)) >>> 0); rid = typeof r === 'string' ? r : (r && (r.id || r.key)); } catch (e1) { rid = null; } }
            if (!rid || !catById(rid)) { var l = catalog(); rid = l[Math.floor(Math.random() * l.length)].id; }
            chosen = rid;
          }
          if (chosen) { o.goldOriginId = chosen; if (!o.originId) o.originId = chosen; }
        }
      } catch (e2) { }
      var res = orig.apply(this, arguments);
      try { if (chosen) applyToState(sm.state || res, chosen); } catch (e3) { }
      try { if (chosen) { var a2 = A(); if (a2 && a2.UI && a2.UI.startForm) a2.UI.startForm.goldOriginId = null; } } catch (e4) { }
      return res;
    };
    try { sm.__go300hooked = true; } catch (e5) { }
    return true;
  }

  /* ─────────────────────────── CSS ─────────────────────────── */
  function injectCss() {
    if (!DOC || DOC.getElementById('go300-css')) return;
    var st = DOC.createElement('style'); st.id = 'go300-css';
    st.textContent = [
      /* 시작 화면 블록 */
      '.go300-pick{margin-top:10px;background:rgba(251,191,36,.10);border:1px solid rgba(251,191,36,.50);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.go300-pick-h{display:flex;align-items:center;gap:5px;font-size:12px;font-weight:800;color:#FBBF24;line-height:1.3}',
      '.go300-pick-name{font-size:15px;font-weight:800;color:#F2F6FB;line-height:1.3;overflow-wrap:anywhere}',
      '.go300-pick-sub{font-size:12px;color:#CEDBEA;line-height:1.45;overflow-wrap:anywhere}',
      '.go300-warn{font-size:11.5px;color:#FBBF24;line-height:1.4;font-weight:700;overflow-wrap:anywhere}',
      '.go300-open-btn{min-height:44px;width:100%;margin-top:2px}',
      /* 오버레이 · 시트 */
      '.go300-ov{position:fixed;inset:0;z-index:120;background:rgba(0,0,0,.66);display:flex;align-items:flex-end;justify-content:center;padding:64px 0 0}',
      '.go300-sheet{background:#152232;color:#F2F6FB;width:100%;max-width:560px;max-height:calc(100dvh - 70px);overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;overscroll-behavior:contain;border-radius:20px 20px 0 0;padding:0 14px calc(16px + var(--sab));box-shadow:var(--shadow)}',
      '.go300-handle{width:36px;height:4px;border-radius:99px;background:rgba(255,255,255,.22);margin:8px auto 2px}',
      '.go300-top{position:sticky;top:0;z-index:5;background:#152232;padding:2px 0 8px;margin:0 -2px}',
      '.go300-head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:2px 2px 6px}',
      '.go300-head-t{min-width:0;flex:1 1 auto}',
      '.go300-title{margin:0;font-size:17px;font-weight:800;letter-spacing:-0.02em;color:#F2F6FB;line-height:1.3}',
      '.go300-desc{margin:2px 0 0;font-size:12px;color:#B8C8DA;line-height:1.4;overflow-wrap:anywhere}',
      '.go300-x{appearance:none;border:0;background:rgba(255,255,255,.10);color:#F2F6FB;width:40px;height:40px;min-width:40px;min-height:40px;border-radius:99px;font-size:16px;font-weight:800;flex:0 0 auto;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}',
      '.go300-x:active{transform:scale(.94)}',
      '.go300-chips{display:flex;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;touch-action:pan-x;overscroll-behavior-x:contain;padding:2px 2px 3px;scrollbar-width:none;min-width:0}',
      '.go300-chips::-webkit-scrollbar{display:none}',
      '.go300-chip{flex:0 0 auto;min-height:36px;padding:0 11px;border-radius:99px;border:0;background:rgba(255,255,255,.10);color:#D5E1EE;font-weight:700;font-size:12.5px;white-space:nowrap;cursor:pointer;display:inline-flex;align-items:center;gap:3px}',
      '.go300-chip small{font-size:11px;font-weight:700;color:#C3D2E2}',
      '.go300-chip.on{background:#EAF2FA;color:#0B1420}',
      '.go300-chip.on small{color:#0B1420}',
      '.go300-chip:active{transform:scale(.96)}',
      '.go300-frow{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;padding:0 2px}',
      '.go300-count{font-size:12px;font-weight:700;color:#B8C8DA;min-width:0;overflow-wrap:anywhere}',
      '.go300-rand{flex:0 0 auto;min-height:36px;padding:0 12px;border-radius:99px;border:1px solid rgba(251,191,36,.65);background:rgba(251,191,36,.14);color:#FBBF24;font-weight:800;font-size:12.5px;white-space:nowrap;cursor:pointer;display:inline-flex;align-items:center;gap:4px}',
      '.go300-rand:active{transform:scale(.96)}',
      '.go300-list{display:flex;flex-direction:column;gap:8px;padding:2px 0 4px;min-width:0}',
      '.go300-empty{font-size:12.5px;color:#B8C8DA;background:rgba(255,255,255,.06);border-radius:12px;padding:12px;line-height:1.5;text-align:center}',
      '.go300-card{display:flex;flex-direction:column;align-items:stretch;gap:4px;width:100%;text-align:left;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);border-radius:14px;padding:11px 12px;color:#F2F6FB;cursor:pointer;min-height:44px;font-family:inherit;font-size:13px;line-height:1.4}',
      '.go300-card.on{border-color:#FBBF24;background:rgba(251,191,36,.12)}',
      '.go300-card:active{transform:scale(.985)}',
      '.go300-card-top{display:flex;flex-wrap:wrap;align-items:center;gap:4px}',
      '.go300-cat-pill{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:800;padding:3px 8px;border-radius:99px;background:rgba(130,168,255,.18);color:#C7D6FF;white-space:nowrap}',
      '.go300-bdg{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:800;padding:3px 8px;border-radius:99px;white-space:normal;text-align:left;line-height:1.3}',
      '.go300-bdg-biz{background:rgba(74,222,128,.16);color:#86EFAC}',
      '.go300-bdg-sur{background:rgba(251,191,36,.16);color:#FCD34D}',
      '.go300-bdg-risk{background:rgba(255,176,176,.16);color:#FFC2C2}',
      '.go300-name{display:block;font-size:15px;font-weight:800;color:#F2F6FB;line-height:1.3;letter-spacing:-0.01em;overflow-wrap:anywhere}',
      '.go300-concept{display:block;font-size:12.5px;color:#C9D6E4;line-height:1.45;overflow-wrap:anywhere}',
      '.go300-meta{display:block;font-size:12px;color:#D5E1EE;line-height:1.45;overflow-wrap:anywhere}',
      '.go300-mk{font-weight:800;color:#9FB2C4;margin-right:2px}',
      '.go300-riskrow{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-top:1px}',
      '.go300-foot{margin:10px 0 0;font-size:11.5px;color:#9FB2C4;line-height:1.45;text-align:center}',
      /* 인게임 카드 */
      '.go300-ing{min-width:0}',
      '.go300-ing-h{margin:0 0 4px}',
      '.go300-ing-top{display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 4px}',
      '.go300-ing-concept{font-size:12.5px;color:#B8C8DA;line-height:1.45;margin:0 0 4px;overflow-wrap:anywhere}',
      '.go300-sec-t{font-size:12px;font-weight:800;color:#9FB2C4;margin:8px 0 4px;line-height:1.3}',
      '.go300-tagwrap{display:flex;flex-wrap:wrap;gap:4px;min-width:0}',
      '.go300-perk{display:inline-flex;align-items:center;font-size:11.5px;font-weight:700;padding:4px 9px;border-radius:99px;background:rgba(74,222,128,.14);color:#9BF0B4;line-height:1.35;overflow-wrap:anywhere;text-align:left}',
      '.go300-muted{font-size:12px;color:#9FB2C4;line-height:1.4}',
      '.go300-tax{margin-top:10px;background:rgba(255,255,255,.06);border-radius:14px;padding:10px 10px 8px;min-width:0}',
      '.go300-tax-h{font-size:13px;font-weight:800;color:#F2F6FB;margin:0 0 4px;line-height:1.3}',
      '.go300-tax .kv{padding:2px 0}',
      '.go300-tax .kv .k{color:#B8C8DA;flex:0 0 auto}',
      '.go300-tax .kv .v{color:#F2F6FB;min-width:0;overflow-wrap:anywhere}',
      '.go300-tax .note{color:#C9D6E4;background:rgba(255,255,255,.06)}',
      '.go300-legacy{margin-top:10px;background:rgba(251,191,36,.10);border:1px solid rgba(251,191,36,.50);border-radius:14px;padding:10px 10px 10px;min-width:0}',
      '.go300-legacy-t{font-size:13px;font-weight:800;color:#FCD34D;line-height:1.4;overflow-wrap:anywhere}',
      '.go300-legacy-d{font-size:12px;color:#D5E1EE;line-height:1.45;margin:3px 0 8px;overflow-wrap:anywhere}',
      '.go300-mig{min-height:44px}',
      '.go300-ing > .note{color:#C9D6E4;background:rgba(255,255,255,.06)}',
      '.go300-ing > .kv .k{flex:0 0 auto;white-space:nowrap}',
      '.go300-ing > .kv .v{min-width:0;overflow-wrap:anywhere}'
    ].join('\n');
    (DOC.head || DOC.documentElement).appendChild(st);
  }

  /* ─────────────────────────── 초기화 ─────────────────────────── */
  function bind() {
    if (_bound || !DOC || !DOC.addEventListener) return false;
    _bound = true;
    DOC.addEventListener('click', onClick, false);
    DOC.addEventListener('keydown', onKey, false);
    try {
      if (typeof root.MutationObserver === 'function' || typeof MutationObserver === 'function') {
        var MO = root.MutationObserver || MutationObserver;
        _obs = new MO(function () { if (root.__RW_UX_SYNC_B312) return; scheduleApply(); });
        var scr = DOC.getElementById('screen'); if (scr) { try { _obs.observe(scr, { childList: true, subtree: true }); } catch (e0) { } }
      }
    } catch (e1) { }
    try {
      DOC.addEventListener('DOMContentLoaded', function () { try { injectCss(); hookNewGame(); scheduleApply(); } catch (e2) { } }, { once: true });
    } catch (e3) { }
    try { root.addEventListener('load', function () { try { hookNewGame(); scheduleApply(); } catch (e4) { } }); } catch (e5) { }
    scheduleApply();
    return true;
  }
  function init() {
    try { injectCss(); } catch (e0) { }
    try { hookNewGame(); } catch (e1) { }
    try { bind(); } catch (e2) { }
  }
  if (DOC) {
    if (DOC.readyState === 'loading') { try { DOC.addEventListener('DOMContentLoaded', init, { once: true }); } catch (eL) { } } else init();
  }

  /* ─────────────────────────── 공개 API ─────────────────────────── */
  var API = {
    v: 300, VERSION: VERSION, SECKEY: SECKEY,
    CATS: CATS,
    openGoldOriginPicker: openGoldOriginPicker, open: openGoldOriginPicker,
    closeGoldOriginPicker: closeGoldOriginPicker, close: closeGoldOriginPicker,
    isOpen: function () { return !!state.open; },
    setCat: setCat, selectOrigin: selectOrigin, randomPick: randomPick, migrateLegacy: migrateLegacy,
    catalog: catalog, filteredList: filteredList, catById: catById, catalogSrc: catalogSrc,
    viewModel: viewModel, ingameCardHtml: ingameCardHtml, pickBlockHtml: pickBlockHtml,
    taxInfo: taxInfo, legacyTrustBal: legacyTrustBal, originIdOf: originIdOf,
    won: won, apply: apply, scheduleApply: scheduleApply, injectCss: injectCss, hookNewGame: hookNewGame,
    getState: function () { return { cat: state.cat, open: state.open, selectedId: state.selectedId, lastRandomId: state.lastRandomId }; }
  };
  root.RW_GOLD_ORIGINS_UI = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: 300, VERSION: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
