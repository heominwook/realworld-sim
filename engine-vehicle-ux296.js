/* [B296] 🚗 차량·유지비·이동수단 한눈에 요약 스트립 + 1탭 차량·관리 바로가기 UX — RW_VEHICLE_UX296 b296-1.0.0
 *  - B291 대출 스트립 · B293 부동산 스트립과 통일된 디자인의 독립 경량 모듈.
 *  - 기존 app.js · engine-sim.js 를 **한 줄도 고치지 않고**
 *    런타임 DOM 관찰(MutationObserver) + DOM 주입 + RW_APP.handleAction 호출만으로 붙는다.
 *  - 1) 생활 탭 최상단(서브탭 바로 아래)과 자산 요약(자산 구성·가계부 모달, #overlay .asset-acc 앞)에
 *       미니 스트립(#vehicle-ux296-strip)을 주입한다:
 *         · 보유 차량 0대: 🚶 도보·대중교통 배지 · `대중교통·도보 이용 중` · 월 유지비 0원 · 보유 0대 · [구매 →]
 *         · 보유 1대↑ : 대표 차종 배지(🚗 자동차 / 🛵 이륜차 / 🚲 자전거) · 대표 차종 이름
 *                        · 월 유지비(연료 + 보험 + 정비 합계, 게임 월 정산과 동일 배수) · 연료/보험/정비 구성
 *                        · 보유 대수(차종 혼합 시 차종별 대수) · 자동차세(연납 완료/6·12월) · 리스(월 리스료·연체)
 *                        · 🛡️ 자동차보험 계약(가입 중 D-day / 만료 / 미가입, 보유 자동차가 있을 때) · ⚠ 번호판 영치
 *                        · ⚠ 이륜 면허 미보유 · 📢 리콜 대상(차량에 리콜 플래그가 있을 때만 — 현재 데이터 0건)
 *                        · [차량·관리 →] 1탭 버튼
 *  - 2) [차량·관리 →] 탭: 생활 › 생활(main) › 🚗 이동수단 섹션 1탭 이동 + 접힌 섹션 자동 펼침 + #vehicle-shop-card로 부드러운 스크롤 + 1.8초 플래시
 *       [구매 →] 탭(0대): 앱 자체 액션 vehStoreGo(가까운 차량 매장으로 이동) → 실패 시 생활 › 이동수단 섹션으로 폴백
 *  - 성능: 요약은 p.vehicles.owned 순회 1회 + SIM/LIFE 읽기 전용 값(가격지수·CAROPT 유지비 배수) · DOM 주입은 멱등(시그니처 동일 시 변경 0) · setTimeout(0) 디바운스.
 *  - 돈 복사 0 · 세이브 필드 0 · p.cash 변동 0 (읽기 전용 UI). 상태 변경은 UI 표시(탭·펼침·스크롤·플래시)뿐.
 *  - 로드 순서: index.html app.js 바로 앞(스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b296-1.0.0';
  if (root.RW_VEHICLE_UX296 && root.RW_VEHICLE_UX296.v === 296) return;
  var sim = root.RW_SIM || null;
  var life = root.RW_LIFE || null;
  var DOC = (typeof document !== 'undefined') ? document : null;

  var STRIP_ID = 'vehicle-ux296-strip';
  var CSS_ID = 'ux296-css';

  /* 이동수단 종류 — 표시 순서 고정(자동차 → 이륜차 → 자전거 → 도보·대중교통) */
  var TYPE_ORDER = ['car', 'moto', 'bike', 'none'];
  var TYPE_LABEL = {
    car: '🚗 자동차',
    moto: '🛵 이륜차',
    bike: '🚲 자전거',
    none: '🚶 도보·대중교통'
  };
  var EMPTY_NAME = '대중교통·도보 이용 중';

  /* 1탭 목적지 — 생활 탭 + 서브탭 main + 섹션 life:main|이동수단 */
  var TARGETS = {
    manage: { tab: 'life', sub: 'main', secKey: 'life:main|이동수단', kw: '이동수단', cardId: 'vehicle-shop-card', reason: 'manage', label: '내 이동수단' },
    buy: { tab: 'life', sub: 'main', secKey: 'life:main|이동수단', kw: '이동수단', cardId: 'vehicle-shop-card', reason: 'buy', label: '차량 구매' }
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

  /* ─────────────────────────── 차량 데이터 읽기(읽기 전용) ─────────────────────────── */
  function vehicleMap() {
    try { return (life && life.VEHICLE_MAP) ? life.VEHICLE_MAP : {}; } catch (e) { return {}; }
  }
  function vehiclesOf(p) {
    return (p && p.vehicles && Array.isArray(p.vehicles.owned)) ? p.vehicles.owned : [];
  }
  /* 보유 차량(레거시 'none' 제외, 정의 존재) — 배열 순서 보존 */
  function ownedVehicles(p) {
    var map = vehicleMap(), ids = vehiclesOf(p), out = [];
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (!id || id === 'none') continue;
      var v = map[id];
      if (v) out.push(v);
    }
    return out;
  }
  /* 활성 리스 차량(자동차·이륜차, 연체 3회 미만) — x3 리스 계약 우선, 없으면 p.vehicles.leased 미러 */
  function leasedOf(s, p) {
    var out = [];
    var contracts = (s && s.x3 && s.x3.lease && Array.isArray(s.x3.lease.contracts)) ? s.x3.lease.contracts : null;
    var map = vehicleMap();
    var i, c, def;
    if (contracts && contracts.length) {
      for (i = 0; i < contracts.length; i++) {
        c = contracts[i];
        if (!c || c.status !== 'active') continue;
        if (c.kind !== 'car' && c.kind !== 'moto') continue;
        if ((c.overdue || 0) >= 3) continue;
        def = map[c.refId] || null;
        out.push({
          uid: String(c.uid || ''), refId: String(c.refId || ''), kind: String(c.kind || ''),
          name: String(c.name || (def && def.name) || '리스 차량'),
          monthly: Math.max(0, Math.round(safeNum(c.monthly, 0))), overdue: Math.max(0, Math.round(safeNum(c.overdue, 0))),
          def: def
        });
      }
      if (out.length) return out;
    }
    var mirror = (p && p.vehicles && Array.isArray(p.vehicles.leased)) ? p.vehicles.leased : [];
    for (i = 0; i < mirror.length; i++) {
      c = mirror[i];
      if (!c || !c.refId) continue;
      if (c.kind && c.kind !== 'car' && c.kind !== 'moto') continue;
      if ((c.overdue || 0) >= 3) continue;
      def = map[c.refId] || null;
      var mon = 0;
      if (contracts && contracts.length) {
        for (var j = 0; j < contracts.length; j++) {
          if (contracts[j] && contracts[j].uid === c.uid) { mon = Math.max(0, Math.round(safeNum(contracts[j].monthly, 0))); break; }
        }
      }
      out.push({
        uid: String(c.uid || ''), refId: String(c.refId || ''), kind: String(c.kind || (def && def.isCar ? 'car' : 'moto')),
        name: String(c.name || (def && def.name) || '리스 차량'),
        monthly: mon, overdue: Math.max(0, Math.round(safeNum(c.overdue, 0))), def: def
      });
    }
    return out;
  }
  function kindOf(v) {
    if (!v) return 'none';
    if (v.isCar) return 'car';
    if (v.isMoto) return 'moto';
    return 'bike';
  }
  /* 월 정산(engine-sim 유지비 정산)과 같은 배수: 물가지수 × (1e9↑ 럭셔리 1.5배) × 카옵션 upkeepMul */
  function upkeepMultiplier(s, v) {
    var mul = 1;
    try { mul = (sim && typeof sim.priceIndexOf === 'function') ? (safeNum(sim.priceIndexOf(s), 1) || 1) : 1; } catch (e0) { mul = 1; }
    var B2 = (sim && sim.B2) || null;
    var luxP = (B2 && safeNum(B2.upkeepLuxPrice, 0) > 0) ? safeNum(B2.upkeepLuxPrice, 1e9) : 1e9;
    var luxM = (B2 && safeNum(B2.upkeepLuxMul, 0) > 0) ? safeNum(B2.upkeepLuxMul, 1.5) : 1.5;
    if (v && safeNum(v.price, 0) >= luxP) mul *= luxM;
    var coMul = 1;
    try {
      if (life && life.CAROPT_B150 && typeof life.CAROPT_B150.effectsFor === 'function' && v && v.id && v.id !== 'none') {
        var e = life.CAROPT_B150.effectsFor(s, v);
        if (e && safeNum(e.upkeepMul, 1) > 0) coMul = safeNum(e.upkeepMul, 1);
      }
    } catch (e1) { coMul = 1; }
    return mul * coMul;
  }
  function yearOf(s) {
    try { if (sim && typeof sim.dt === 'function') return sim.dt(s.clock).y; } catch (e0) { }
    return 0;
  }
  /* engine-sim autoTaxPaidYearOf 와 동일 규칙(읽기 전용) */
  function autoTaxPaidYearOf(tw, vid, y) {
    var lvt = tw && tw.lvt;
    if (!lvt || !y) return false;
    if (lvt.autoPaid && lvt.autoPaid[vid] === y) return true;
    if (lvt.autoYear === y && (!lvt.autoPaid || !Object.keys(lvt.autoPaid).length)) return true;
    return false;
  }
  function annualTaxOf(v) {
    try {
      if (life && typeof life.vehicleAnnualTaxOf === 'function') return Math.max(0, Math.round(safeNum(life.vehicleAnnualTaxOf(v), 0)));
    } catch (e0) { }
    return Math.max(0, Math.round(safeNum(v && v.annualTax, 0)));
  }
  function targetOf(sm) {
    if (!sm) return TARGETS.buy;
    return (sm.totalCount > 0) ? TARGETS.manage : TARGETS.buy;
  }

  /* 요약 계산 — p.vehicles.owned 순회 1회(읽기 전용) */
  function summarize(s) {
    var out = {
      state: 'none', typeLabel: TYPE_LABEL.none, repId: '', repName: EMPTY_NAME, repKind: 'none', repKmh: 0,
      ownedCount: 0, leasedCount: 0, totalCount: 0,
      carCount: 0, motoCount: 0, bikeCount: 0, multiType: false, typeMixLabel: '',
      monthlyTotal: 0, fuelMonthly: 0, insureMonthly: 0, maintMonthly: 0, otherMonthly: 0,
      leaseMonthly: 0, leaseOverdue: 0,
      taxYear: 0, taxPaid: false, taxCount: 0,
      hasCar: false, autoIns: 'none', autoInsDday: null, autoInsPremium: 0,
      plateSeized: false, plateSeizedCount: 0,
      motoLicenseOk: true, motoNeedLicense: '',
      recall: false,
      target: TARGETS.buy, reason: 'buy', sig: ''
    };
    if (!s || !s.player) { return out; }
    var p = s.player;
    var owned = ownedVehicles(p);
    var leased = leasedOf(s, p);
    var i, v, kind, mul, charge;

    for (i = 0; i < owned.length; i++) {
      v = owned[i];
      kind = kindOf(v);
      out.ownedCount++;
      if (kind === 'car') out.carCount++; else if (kind === 'moto') out.motoCount++; else out.bikeCount++;
      if (safeNum(v.upkeep, 0) > 0) {
        mul = upkeepMultiplier(s, v);
        charge = Math.round(safeNum(v.upkeep, 0) * mul);
        out.monthlyTotal += charge;
        if (kind === 'car') {
          out.fuelMonthly += Math.round(safeNum(v.fuelYear, 0) / 12 * mul);
          out.insureMonthly += Math.round(safeNum(v.insuranceYear, 0) / 12 * mul);
          out.maintMonthly += Math.round(safeNum(v.maintYear, 0) / 12 * mul);
        } else {
          out.otherMonthly += charge;
        }
      }
      if (kind === 'car') {
        out.taxCount++;
        out.taxYear += annualTaxOf(v);
      }
    }
    out.leasedCount = leased.length;
    var leasedCar = 0;
    for (i = 0; i < leased.length; i++) {
      out.leaseMonthly += safeNum(leased[i].monthly, 0);
      if (leased[i].overdue > out.leaseOverdue) out.leaseOverdue = leased[i].overdue;
      if (leased[i].kind === 'car' || (leased[i].def && leased[i].def.isCar)) leasedCar++;
    }
    out.totalCount = out.ownedCount + out.leasedCount;
    out.hasCar = (out.carCount + leasedCar) > 0;

    /* 대표 차종: 현재 탑승(current) → 첫 보유 차량 → 첫 리스 차량 */
    var map = vehicleMap();
    var curId = (p.vehicles && p.vehicles.current) || 'none';
    var repDef = null, repId = '';
    if (curId && curId !== 'none' && map[curId]) {
      var curOwned = vehiclesOf(p).indexOf(curId) >= 0;
      var curLeased = false;
      for (i = 0; i < leased.length; i++) { if (leased[i].refId === curId) { curLeased = true; break; } }
      if (curOwned || curLeased) { repDef = map[curId]; repId = curId; }
    }
    if (!repDef && owned.length) { repDef = owned[0]; repId = repDef.id; }
    if (!repDef && leased.length) { repDef = leased[0].def || map[leased[0].refId] || null; repId = leased[0].refId; }

    if (out.totalCount > 0 && repDef) {
      out.repKind = kindOf(repDef);
      out.repId = String(repId || repDef.id || '');
      out.repName = String(repDef.name || '');
      out.state = out.repKind;
      out.typeLabel = TYPE_LABEL[out.repKind] || TYPE_LABEL.none;
      try {
        if (sim && typeof sim.playerTransport === 'function') {
          var tr = sim.playerTransport(s);
          out.repKmh = Math.max(0, Math.round(safeNum(tr && tr.kmh, 0)));
        }
      } catch (eTr) { out.repKmh = 0; }
      if (out.repKind === 'moto') {
        try {
          if (sim && typeof sim.motoLicenseInfo === 'function' && repDef) {
            var li = sim.motoLicenseInfo(p, repDef);
            out.motoLicenseOk = !!(li && li.ok);
            out.motoNeedLicense = String((li && li.needLabel) || '');
          }
        } catch (eLi) { out.motoLicenseOk = true; out.motoNeedLicense = ''; }
      }
      if (repDef && (repDef.recall || repDef.recallCampaign)) out.recall = true;
    } else {
      out.state = 'none';
      out.typeLabel = TYPE_LABEL.none;
      out.repName = EMPTY_NAME;
      out.repKind = 'none';
    }

    /* 차종 혼합 표기 */
    var mix = [];
    if (out.carCount > 0) mix.push('자동차 ' + out.carCount);
    if (out.motoCount > 0) mix.push('이륜차 ' + out.motoCount);
    if (out.bikeCount > 0) mix.push('자전거 ' + out.bikeCount);
    out.multiType = mix.length > 1;
    out.typeMixLabel = out.multiType ? mix.join(' · ') : '';

    /* 자동차세 연납 여부(보유 자동차 전부 연납 시 true) */
    if (out.taxCount > 0) {
      var tw = p.taxWin || null;
      var y = yearOf(s);
      var allPaid = true;
      for (i = 0; i < owned.length; i++) {
        if (kindOf(owned[i]) !== 'car') continue;
        if (!autoTaxPaidYearOf(tw, owned[i].id, y)) { allPaid = false; break; }
      }
      out.taxPaid = allPaid;
    }

    /* 번호판 영치 */
    var tw2 = p.taxWin || null;
    var seizedCount = 0;
    if (tw2 && tw2.plateSeizedBy && typeof tw2.plateSeizedBy === 'object') {
      for (i = 0; i < owned.length; i++) { if (tw2.plateSeizedBy[owned[i].id]) seizedCount++; }
      for (i = 0; i < leased.length; i++) { if (leased[i].refId && tw2.plateSeizedBy[leased[i].refId]) seizedCount++; }
    }
    if (!seizedCount && tw2 && tw2.plateSeized === true) seizedCount = 1;
    out.plateSeizedCount = seizedCount;
    out.plateSeized = seizedCount > 0;

    /* 자동차보험 계약(플레이어 보험 p.insurance.policies.auto) — 보유 자동차가 있을 때만 표시 */
    if (out.hasCar) {
      var insP = (p.insurance && p.insurance.policies && p.insurance.policies.auto) ? p.insurance.policies.auto : null;
      if (insP && +insP.until > 0) {
        out.autoInsPremium = Math.max(0, Math.round(safeNum(insP.premium, 0)));
        if (+insP.until > s.clock) {
          out.autoIns = 'active';
          out.autoInsDday = Math.max(0, Math.ceil((+insP.until - s.clock) / 1440));
        } else {
          out.autoIns = 'expired';
        }
      } else {
        out.autoIns = 'none';
      }
    }

    out.target = targetOf(out);
    out.reason = out.target.reason;
    out.sig = [out.state, out.repId, out.ownedCount, out.leasedCount, out.monthlyTotal, out.fuelMonthly, out.insureMonthly,
      out.maintMonthly, out.otherMonthly, out.leaseMonthly, out.leaseOverdue, out.taxYear, out.taxPaid ? 1 : 0,
      out.autoIns, out.autoInsDday === null ? '' : out.autoInsDday,
      out.plateSeizedCount, out.motoLicenseOk ? 1 : 0, out.recall ? 1 : 0, out.repName, out.typeMixLabel, out.reason].join('|');
    return out;
  }

  /* ─────────────────────────── HTML 생성 ─────────────────────────── */
  function goBtnHtml(mode) {
    var m = (mode === 'buy') ? 'buy' : 'manage';
    var label = (m === 'buy') ? '구매 →' : '차량·관리 →';
    var aria = (m === 'buy') ? '차량 구매 매장으로 이동' : '차량·관리 화면으로 이동';
    return '<button type="button" class="vu296-go" data-ux296-go="1" data-ux296-mode="' + m + '" aria-label="' + aria + '">' + label + '</button>';
  }
  function moneyTxt(n) { return n > 0 ? ('월 ' + fmtWon(n)) : '0원'; }
  function stripHtml(sm) {
    if (!sm) return '';
    var state = sm.state || 'none';
    var badge = sm.typeLabel || TYPE_LABEL[state] || TYPE_LABEL.none;
    var mode = (sm.totalCount > 0) ? 'manage' : 'buy';
    var chips = '';
    var moneyChip = '<span class="vu296-chip vu296-money" data-ux296-monthly="' + sm.monthlyTotal + '">월 유지비 <b>' + esc(moneyTxt(sm.monthlyTotal)) + '</b></span>';
    var countChip = '<span class="vu296-chip vu296-count" data-ux296-count="' + sm.ownedCount + '">보유 <b>' + sm.ownedCount + '대</b></span>';
    chips += moneyChip;
    if (state === 'none') {
      chips += countChip;
    } else {
      if (sm.carCount > 0 && (sm.fuelMonthly + sm.insureMonthly + sm.maintMonthly + sm.otherMonthly) > 0) {
        var bkTxt = '연료 <b>' + esc(fmtWon(sm.fuelMonthly)) + '</b> · 보험 <b>' + esc(fmtWon(sm.insureMonthly)) + '</b> · 정비 <b>' + esc(fmtWon(sm.maintMonthly)) + '</b>';
        if (sm.otherMonthly > 0) bkTxt += ' · 기타 <b>' + esc(fmtWon(sm.otherMonthly)) + '</b>';
        chips += '<span class="vu296-chip vu296-break" data-ux296-break="1" data-ux296-fuel="' + sm.fuelMonthly + '" data-ux296-insure="' + sm.insureMonthly + '" data-ux296-maint="' + sm.maintMonthly + '" data-ux296-other="' + sm.otherMonthly + '">' + bkTxt + '</span>';
      }
      chips += countChip;
      if (sm.multiType && sm.typeMixLabel) {
        chips += '<span class="vu296-chip vu296-mix" data-ux296-car="' + sm.carCount + '" data-ux296-moto="' + sm.motoCount + '" data-ux296-bike="' + sm.bikeCount + '">' + esc(sm.typeMixLabel) + '</span>';
      }
      if (sm.leasedCount > 0) {
        var leaseCls = 'vu296-chip vu296-lease' + (sm.leaseOverdue > 0 ? ' is-warn' : '');
        chips += '<span class="' + leaseCls + '" data-ux296-lease="' + sm.leasedCount + '" data-ux296-leasemonthly="' + sm.leaseMonthly + '" data-ux296-leaseoverdue="' + sm.leaseOverdue + '">리스 <b>' + sm.leasedCount + '대 · ' + esc(moneyTxt(sm.leaseMonthly)) + '</b>' + (sm.leaseOverdue > 0 ? ' · 연체 ' + sm.leaseOverdue + '회' : '') + '</span>';
      }
      if (sm.taxYear > 0) {
        chips += '<span class="vu296-chip vu296-tax" data-ux296-taxyear="' + sm.taxYear + '" data-ux296-taxpaid="' + (sm.taxPaid ? '1' : '0') + '">자동차세 <b>연 ' + esc(fmtWon(sm.taxYear)) + '</b> · <span class="vu296-sub">' + (sm.taxPaid ? '연납 완료' : '6·12월') + '</span></span>';
      }
      if (sm.hasCar) {
        if (sm.autoIns === 'active') {
          chips += '<span class="vu296-chip vu296-ins is-on" data-ux296-ins="1" data-ux296-insdday="' + sm.autoInsDday + '" data-ux296-inspremium="' + sm.autoInsPremium + '">🛡️ 자동차보험 <b>가입 중</b> · ' + esc(sm.autoInsDday === 0 ? 'D-DAY' : ('D-' + sm.autoInsDday)) + '</span>';
        } else if (sm.autoIns === 'expired') {
          chips += '<span class="vu296-chip vu296-ins is-off" data-ux296-ins="0" data-ux296-insexpired="1">🛡️ 자동차보험 <b>만료</b></span>';
        } else {
          chips += '<span class="vu296-chip vu296-ins is-off" data-ux296-ins="0">🛡️ 자동차보험 <b>미가입</b></span>';
        }
      }
      if (sm.repKind === 'moto' && sm.motoLicenseOk === false) {
        chips += '<span class="vu296-chip vu296-warn is-warn" data-ux296-lic="0">⚠ ' + esc(sm.motoNeedLicense || '면허') + ' 미보유</span>';
      }
      if (sm.plateSeized) {
        chips += '<span class="vu296-chip vu296-warn is-warn" data-ux296-seized="' + sm.plateSeizedCount + '">🚫 번호판 영치</span>';
      }
      if (sm.recall) {
        chips += '<span class="vu296-chip vu296-warn is-warn" data-ux296-recall="1">📢 리콜 대상</span>';
      }
    }
    return '<div class="vehicle-ux296-strip' + (state === 'none' ? ' is-empty' : '') + '" data-ux296-strip="1" data-ux296-state="' + esc(state) + '" data-ux296-count="' + sm.ownedCount + '" data-ux296-leased="' + sm.leasedCount + '" data-ux296-total="' + sm.totalCount + '" data-ux296-monthly="' + sm.monthlyTotal + '" data-ux296-fuel="' + sm.fuelMonthly + '" data-ux296-insure="' + sm.insureMonthly + '" data-ux296-maint="' + sm.maintMonthly + '" data-ux296-other="' + sm.otherMonthly + '" data-ux296-taxyear="' + sm.taxYear + '" data-ux296-ins="' + esc(sm.autoIns) + '" data-ux296-insdday="' + (sm.autoInsDday === null ? '' : sm.autoInsDday) + '" data-ux296-seized="' + sm.plateSeizedCount + '" data-ux296-reason="' + esc(sm.reason) + '" data-ux296-sig="' + esc(sm.sig) + '" role="region" aria-label="차량·이동수단 한눈에">'
      + '<div class="vu296-head">'
      + '<span class="vu296-type" data-ux296-badge="' + esc(state) + '">' + esc(badge) + '</span>'
      + '<span class="vu296-name">' + esc(sm.repName || EMPTY_NAME) + '</span>'
      + goBtnHtml(mode)
      + '</div>'
      + '<div class="vu296-chips">' + chips + '</div>'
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
        '.vehicle-ux296-strip{margin:6px 0 4px;padding:9px 10px;border-radius:14px;background:var(--fill,rgba(255,255,255,.08));border:1px solid rgba(130,168,255,.24);font-size:12px;line-height:1.4;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;word-break:keep-all}' +
        '.vu296-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-width:0}' +
        '.vu296-type{display:inline-flex;align-items:center;flex:0 0 auto;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:800;line-height:1.35;white-space:nowrap;border:1px solid transparent;box-sizing:border-box}' +
        '.vu296-type[data-ux296-badge="car"]{background:rgba(96,165,250,.18);border-color:rgba(96,165,250,.44);color:#BFDBFE}' +
        '.vu296-type[data-ux296-badge="moto"]{background:rgba(251,191,36,.16);border-color:rgba(251,191,36,.42);color:#FDE68A}' +
        '.vu296-type[data-ux296-badge="bike"]{background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.40);color:#BBF7D0}' +
        '.vu296-type[data-ux296-badge="none"]{background:rgba(184,200,218,.14);border-color:rgba(184,200,218,.34);color:#D7E3F0}' +
        '.vu296-name{font-weight:800;color:var(--text,#F2F6FB);font-size:12.5px;min-width:0;flex:1 1 110px;overflow-wrap:anywhere}' +
        '.vu296-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;min-width:0}' +
        '.vu296-chip{display:inline-flex;align-items:center;flex-wrap:wrap;gap:2px;max-width:100%;min-width:0;padding:2px 8px;border-radius:99px;font-size:11px;line-height:1.35;box-sizing:border-box;background:rgba(184,200,218,.12);border:1px solid rgba(184,200,218,.28);color:var(--quiet,#B8C8DA);overflow-wrap:anywhere}' +
        '.vu296-chip b{color:var(--text,#F2F6FB);font-weight:800}' +
        '.vu296-chip.vu296-money{background:rgba(130,168,255,.14);border-color:rgba(130,168,255,.34);color:#DCE7FF}' +
        '.vu296-chip.vu296-money b{color:#F2F6FB}' +
        '.vu296-chip.vu296-tax{background:rgba(251,191,36,.14);border-color:rgba(251,191,36,.38);color:#FDE68A}' +
        '.vu296-chip.vu296-tax b{color:#FDE68A}' +
        '.vu296-chip.vu296-ins.is-on{background:rgba(74,222,128,.14);border-color:rgba(74,222,128,.38);color:#BBF7D0}' +
        '.vu296-chip.vu296-ins.is-on b{color:#DCFCE7}' +
        '.vu296-chip.vu296-ins.is-off{background:rgba(251,146,60,.14);border-color:rgba(251,146,60,.36);color:#FED7AA}' +
        '.vu296-chip.vu296-ins.is-off b{color:#FDBA74}' +
        '.vu296-chip.vu296-lease{background:rgba(196,181,253,.14);border-color:rgba(196,181,253,.38);color:#DDD6FE}' +
        '.vu296-chip.vu296-mix{background:rgba(125,211,252,.12);border-color:rgba(125,211,252,.32);color:#BAE6FD}' +
        '.vu296-chip.vu296-warn.is-warn,.vu296-chip.vu296-lease.is-warn{background:rgba(251,146,60,.22);border-color:rgba(251,146,60,.62);color:#FED7AA}' +
        '.vu296-chip.vu296-warn.is-warn b,.vu296-chip.vu296-lease.is-warn b{color:#FDBA74}' +
        '.vu296-sub{font-weight:700;opacity:.9}' +
        '.vu296-go{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;margin-left:auto;min-height:32px;padding:0 10px;border-radius:9px;border:1px solid rgba(130,168,255,.55);background:rgba(130,168,255,.16);color:#DCE7FF;font-size:11px;font-weight:800;line-height:1.2;white-space:nowrap;cursor:pointer;touch-action:manipulation}' +
        '.vu296-go:active{transform:scale(.97)}' +
        '.vu296-flash{animation:vu296flash 1.8s ease-out 1}' +
        '@keyframes vu296flash{0%{background-color:rgba(251,146,60,.38)}100%{background-color:transparent}}' +
        '.vu296-cardflash{animation:vu296cardflash 1.8s ease-out 1}' +
        '@keyframes vu296cardflash{0%{box-shadow:0 0 0 2px rgba(251,146,60,.75)}100%{box-shadow:0 0 0 2px rgba(251,146,60,0)}}';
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
  function isLifeTab() {
    try { var A = root.RW_APP; return !!(A && A.UI && A.UI.tab === 'life'); } catch (e) { return false; }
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
      if (kids[i].getAttribute && kids[i].getAttribute('data-ux296-strip') === '1') out.push(kids[i]);
    }
    return out;
  }
  /* anchor 바로 앞/뒤에 스트립 1개만 유지(멱등 · 시그니처 동일 시 변경 0) */
  function placeStrip(anchor, before, sm) {
    if (!anchor || !anchor.parentNode) return false;
    var container = anchor.parentNode;
    var changed = false;
    var existing = childStrips(container);
    var adj = before ? anchor.previousElementSibling : anchor.nextElementSibling;
    var keep = (adj && adj.getAttribute && adj.getAttribute('data-ux296-strip') === '1') ? adj : (existing.length ? existing[0] : null);
    for (var i = 0; i < existing.length; i++) {
      if (existing[i] !== keep) { try { existing[i].parentNode.removeChild(existing[i]); changed = true; } catch (e0) { } }
    }
    if (keep) {
      var okPos = before ? (keep.nextElementSibling === anchor) : (keep.previousElementSibling === anchor);
      if (!okPos) {
        try { container.insertBefore(keep, before ? anchor : anchor.nextSibling); changed = true; } catch (e1) { }
      }
      if (keep.getAttribute('data-ux296-sig') !== sm.sig) {
        var el2 = makeStripEl(sm);
        if (el2 && keep.parentNode) { keep.parentNode.replaceChild(el2, keep); changed = true; }
      }
      return changed;
    }
    var el = makeStripEl(sm);
    if (el) {
      try { container.insertBefore(el, before ? anchor : anchor.nextSibling); changed = true; } catch (e2) { }
    }
    return changed;
  }
  /* 생활 탭 최상단 — .subtabs-wrap 바로 아래(첫 콘텐츠 앞) */
  function ensureLifeStrip(sm) {
    if (!DOC || !isLifeTab()) return false;
    var scr = DOC.getElementById('screen');
    if (!scr) return false;
    var tabs = null, kids = scr.children, i;
    for (i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k && k.classList && k.classList.contains('subtabs-wrap')) { tabs = k; break; }
    }
    if (tabs && tabs.parentNode === scr) {
      var next = tabs.nextElementSibling;
      if (next) {
        if (next.getAttribute && next.getAttribute('data-ux296-strip') === '1') {
          var changed = false;
          if (next.getAttribute('data-ux296-sig') !== sm.sig) {
            var el2 = makeStripEl(sm);
            if (el2) { scr.replaceChild(el2, next); changed = true; }
          }
          var ex = childStrips(scr);
          for (var d = 0; d < ex.length; d++) { if (ex[d] !== next && ex[d].parentNode === scr) { try { scr.removeChild(ex[d]); changed = true; } catch (eD0) { } } }
          return changed;
        }
        var elN = makeStripEl(sm);
        if (elN) { scr.insertBefore(elN, next); return true; }
      } else {
        var elA = makeStripEl(sm);
        if (elA) { scr.appendChild(elA); return true; }
      }
      return false;
    }
    var firstSec = scr.querySelector('section.sec');
    if (firstSec && firstSec.parentNode === scr) return placeStrip(firstSec, true, sm);
    return placeStrip(scr.firstElementChild, true, sm);
  }
  /* 자산 구성·가계부 모달(#overlay) — .asset-acc 앞.
     · B293 주거 스트립(data-ux293-strip)은 .asset-acc 바로 앞에 자신을 고정하고,
     · B297 투자 스트립(data-ux297-strip)은 그 주거 스트립(없으면 .asset-acc) 바로 앞에 자신을 고정한다.
     → 우리는 그 앞(투자 스트립이 있으면 그 앞)에 붙어 세 모듈이 서로 밀어내는 핑퐁 없이
       [차량 296][투자 297][주거 293].asset-acc 순서로 고정된다. */
  function ensureLedgerStrip(sm) {
    if (!DOC) return false;
    var ov = DOC.getElementById('overlay');
    if (!ov || ov.classList.contains('hidden')) return false;
    var acc = ov.querySelector('.asset-acc');
    if (!acc) return false;
    var anchor = acc;
    var prev = acc.previousElementSibling;
    if (prev && prev.getAttribute && prev.getAttribute('data-ux293-strip') === '1') anchor = prev;
    var prev2 = anchor.previousElementSibling;
    if (prev2 && prev2.getAttribute && prev2.getAttribute('data-ux297-strip') === '1') anchor = prev2;
    return placeStrip(anchor, true, sm);
  }
  function syncStripIds() {
    if (!DOC) return;
    var strips = DOC.querySelectorAll('[data-ux296-strip="1"]');
    if (!strips.length) return;
    var primary = null;
    var ov = DOC.getElementById('overlay');
    if (ov && !ov.classList.contains('hidden')) primary = ov.querySelector('[data-ux296-strip="1"]');
    if (!primary) {
      var scr = DOC.getElementById('screen');
      primary = scr ? scr.querySelector('[data-ux296-strip="1"]') : null;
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
      var wantLife = isLifeTab();
      var wantLedger = isLedgerOpen();
      if (!wantLife && !wantLedger) { syncStripIds(); return 0; }
      var A = root.RW_APP;
      var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
      if (!s || !s.player) return 0;
      var sm = summarize(s);
      if (wantLife && ensureLifeStrip(sm)) changed++;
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
  function findVehicleSection(tg) {
    if (!DOC) return null;
    var scr = DOC.getElementById('screen');
    if (!scr) return null;
    var want = (tg && tg.secKey) || TARGETS.manage.secKey;
    var kw = (tg && tg.kw) || TARGETS.manage.kw;
    var secs = scr.querySelectorAll('section.sec');
    var i, ds;
    for (i = 0; i < secs.length; i++) {
      ds = secs[i].getAttribute('data-sec') || '';
      if (ds === want || ds.indexOf(want) === 0) return secs[i];
    }
    for (i = 0; i < secs.length; i++) {
      var t = secs[i].querySelector('.sec-t');
      var tx = t ? (t.textContent || '') : '';
      if (kw && tx.indexOf(kw) >= 0) return secs[i];
    }
    var card = scr.querySelector('#' + ((tg && tg.cardId) || TARGETS.manage.cardId));
    if (card && card.closest) {
      var s2 = card.closest('section.sec');
      if (s2) return s2;
    }
    return null;
  }
  function openSection(sec) {
    if (!sec) return false;
    if (sec.classList.contains('open')) {
      var h0 = sec.querySelector('.sec-h');
      if (h0) h0.setAttribute('aria-expanded', 'true');
      return true;
    }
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
    tg = tg || TARGETS.manage;
    var scr = DOC.getElementById('screen');
    var sec = findVehicleSection(tg);
    var opened = openSection(sec);
    sec = findVehicleSection(tg) || sec;
    var detailsOpened = 0;
    try { detailsOpened = openAncestorDetails(sec); } catch (eD) { }
    var res = { subtab: tg.sub, secKey: tg.secKey, reason: tg.reason, matchedSec: sec ? sec.getAttribute('data-sec') : null, opened: !!opened, detailsOpened: detailsOpened, scrolled: false, top: null, flashed: false, cardFound: false, cardFlashed: false };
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
      head.classList.add('vu296-flash');
      res.flashed = true;
      setTimeout(function () { try { head.classList.remove('vu296-flash'); } catch (e2) { } }, 1900);
    } catch (e3) { }
    try {
      var card = sec.querySelector('#' + tg.cardId) || (scr.querySelector ? scr.querySelector('#' + tg.cardId) : null);
      if (card) {
        res.cardFound = true;
        card.classList.add('vu296-cardflash');
        res.cardFlashed = true;
        setTimeout(function () { try { card.classList.remove('vu296-cardflash'); } catch (e4) { } }, 1900);
      }
    } catch (e5) { }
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
    UI.tab = tg.tab || 'life'; UI.sub = UI.sub || {}; UI.sub.life = tg.sub || 'main';
    UI.modal = null; UI._modalScroll = 0;
    try { if (typeof A.renderOverlay === 'function') A.renderOverlay(); } catch (e0) { }
    try {
      UI.dirty = true;
      if (typeof A.renderScreen === 'function') A.renderScreen();
      if (typeof A.updateHUD === 'function') A.updateHUD();
    } catch (e1) { return false; }
    return true;
  }
  /* 생활 탭 + main 서브탭으로 이동(앱 자체 액션 tab·subtab 우선, 실패 시 직접 설정) */
  function navigateTo(tg) {
    var A = root.RW_APP, UI = A && A.UI;
    if (!A || !UI) return false;
    var tab = tg.tab || 'life', sub = tg.sub || 'main';
    if (UI.tab !== tab && typeof A.handleAction === 'function') {
      try { A.handleAction('tab', { dataset: { tab: tab } }); } catch (e0) { }
    }
    if (UI.tab !== tab) { return manualNavigate(tg); }
    if (UI.sub && UI.sub.life !== sub) {
      var done = false;
      if (typeof A.handleAction === 'function') {
        try { A.handleAction('subtab', { dataset: { kind: 'life', val: sub } }); done = (UI.sub && UI.sub.life === sub); } catch (e1) { done = false; }
      }
      if (!done) {
        UI.sub = UI.sub || {}; UI.sub.life = sub;
        try { A.renderScreen(); } catch (e2) { }
      }
    }
    return !!(UI.tab === tab && UI.sub && UI.sub.life === sub);
  }
  /* [차량·관리 →] 1탭: 생활 › 이동수단 섹션으로 이동 → 자동 펼침 + 스크롤 + 플래시 */
  function goManage() {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    if (!A || !s || !A.UI) return false;
    var sm = summarize(s);
    var tg = (sm.totalCount > 0) ? TARGETS.manage : TARGETS.buy;
    closeModalIfAny();
    var nav = navigateTo(tg);
    if (!nav) return false;
    scheduleFollow(tg);
    API._lastGo = { mode: tg.reason, tab: A.UI.tab, sub: A.UI.sub && A.UI.sub.life };
    return true;
  }
  /* [구매 →] 1탭(0대): 앱 자체 액션 vehStoreGo(가까운 차량 매장으로 이동) → 실패 시 이동수단 섹션으로 폴백 */
  function goBuy() {
    var A = root.RW_APP;
    if (!A || !A.UI) return false;
    var s = (typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    closeModalIfAny();
    var ok = false;
    try {
      if (typeof A.handleAction === 'function') {
        A.handleAction('vehStoreGo', { dataset: {} });
        ok = !!(A.UI && A.UI.tab === 'world');
      }
    } catch (e0) { ok = false; }
    API._lastBuy = { ok: ok, tab: A.UI && A.UI.tab, reason: ok ? 'store' : 'fallback' };
    if (ok) return true;
    var sm = summarize(s);
    var tg = (sm.totalCount > 0) ? TARGETS.manage : TARGETS.buy;
    var nav = navigateTo(tg);
    if (nav) scheduleFollow(tg);
    return nav;
  }
  function onClick(ev) {
    try {
      var t = ev && ev.target;
      if (!t || !t.closest) return;
      var btn = t.closest('[data-ux296-go]');
      if (!btn) return;
      if (ev.preventDefault) ev.preventDefault();
      if (ev.stopPropagation) ev.stopPropagation();
      var mode = btn.getAttribute('data-ux296-mode') || 'manage';
      if (mode === 'buy') goBuy(); else goManage();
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
    v: 296, VERSION: VERSION, STRIP_ID: STRIP_ID, CSS_ID: CSS_ID,
    TYPE_ORDER: TYPE_ORDER, TYPE_LABEL: TYPE_LABEL, EMPTY_NAME: EMPTY_NAME, TARGETS: TARGETS,
    esc: esc, fmtWon: fmtWon, curScale: curScale, safeNum: safeNum,
    vehicleMap: vehicleMap, vehiclesOf: vehiclesOf, ownedVehicles: ownedVehicles, leasedOf: leasedOf,
    kindOf: kindOf, upkeepMultiplier: upkeepMultiplier, yearOf: yearOf,
    autoTaxPaidYearOf: autoTaxPaidYearOf, annualTaxOf: annualTaxOf,
    summarize: summarize, targetOf: targetOf, stripHtml: stripHtml, goBtnHtml: goBtnHtml,
    injectCss: injectCss, apply: apply, scheduleApply: scheduleApply, bind: bind,
    isLifeTab: isLifeTab, isLedgerOpen: isLedgerOpen, childStrips: childStrips, placeStrip: placeStrip,
    ensureLifeStrip: ensureLifeStrip, ensureLedgerStrip: ensureLedgerStrip, syncStripIds: syncStripIds,
    findVehicleSection: findVehicleSection, openSection: openSection, openAncestorDetails: openAncestorDetails,
    followOpenAndScroll: followOpenAndScroll, scheduleFollow: scheduleFollow,
    closeModalIfAny: closeModalIfAny, navigateTo: navigateTo, manualNavigate: manualNavigate,
    goManage: goManage, goBuy: goBuy, onClick: onClick
  };
  root.RW_VEHICLE_UX296 = API;
  if (sim) { try { sim.vehicleUx296 = API; } catch (eS) { } }
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
