                                                                                         
                                                                                        
                                                              
                                                                      
                                                                                
         
                                                                                                          
                                                                             
                                                                           
                                                                      
                                                  
                                                                           
                                                            
   
(function (root) {
  'use strict';
  var sim = root.RW_SIM, L = root.RW_LIFE;
  if (!sim || !L) return;
  if (root.RW_PUBCORP_SOC && root.RW_PUBCORP_SOC.v === 214) return;                   
  var DAY_MIN = 1440, MONTH_MIN = 365.2425 * DAY_MIN / 12, YEAR_MIN = 365.2425 * DAY_MIN;
  var ORDER = ['ex', 'lh', 'korail', 'iiac'];

  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function clamp(v, a, b) { v = num(v, 0); return v < a ? a : (v > b ? b : v); }
  function r1(v) { return Math.round(num(v, 0) * 10) / 10; }
  function r2(v) { return Math.round(num(v, 0) * 100) / 100; }
                                                  
  function priceOf(s, v) {
    try { if (sim && typeof sim.priceOf === 'function') return sim.priceOf(s, v); } catch (eP) {}
    try { var _i = sim && sim._int; if (_i && typeof _i.priceOf === 'function') return _i.priceOf(s, v); } catch (eP2) {}
    return Math.round(num(v, 0));
  }
  function escH(t) {
    return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function wonW(n) {
    n = num(n, 0); var a = Math.abs(n);
    if (a >= 1e12) return (Math.round(n / 1e11) / 10) + '조원';
    if (a >= 1e8) return (Math.round(n / 1e7) / 10) + '억원';
    if (a >= 1e4) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만원';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }
  function feed(s, msg, kind) { try { if (sim._int && sim._int.pushFeed) sim._int.pushFeed(s, msg, kind || 'info'); } catch (e) {} }
  function ledger(s, cat, label, amount, items) {
    try { if (sim._int && sim._int.ledgerAdd) sim._int.ledgerAdd(s, cat, label, amount, false, items || [{ k: cat, t: label, a: amount }]); } catch (e) {}
  }

                                                                           
  var INSTS = {
    ex: {
      id: 'ex', jobId: 'ex', abbr: 'EX', emblem: '🛣️', name: '한국도로공사', founded: 1969, hq: '김천',
      tagline: '고속도로 · 톨게이트 · 휴게소 · 교량',
      duties: ['고속도로 신규 개통', '톨게이트 통행료 조정', '휴게소 운영권 입찰', '노후교량 안전점검', '민자도로 매입·보상'],
      desc: '고속도로 신규 개통·톨게이트 통행료 조정·휴게소 운영권 입찰·노후교량 안전점검·민자도로 매입/보상 · 7직급(신입→사장) · 사장은 국토교통부장관 제청→대통령 임명(157 임명·인준)',
      ranks: [
        { name: '신입사원 (NCS 공채)', salary: 3600000, months: 24, note: 'NCS 필기·직무면접 — 현장·노선 실무' },
        { name: '대리', salary: 4400000, months: 36, note: '교량·시설 안전점검' },
        { name: '과장', salary: 5600000, months: 42, perk: '톨게이트 통행료 조정 · 휴게소 운영권 입찰' },
        { name: '차장', salary: 6500000, months: 42, perk: '민자도로 매입·보상' },
        { name: '부장 (지사장)', salary: 7500000, months: 48, perk: '고속도로 신규 개통' },
        { name: '본부장·상임이사', salary: 9400000, months: 48, perk: '고속도로망 확충' },
        { name: '사장 (기관장)', salary: 12200000, months: null, note: '국토교통부장관 제청 → 대통령 임명', entryKind: 'appointed',
          entryNote: '한국도로공사 사장 — 국토교통부장관 제청 → 대통령 임명',
          appointMeta: { b157: true, route: 'appoint', process: '국토교통부장관 제청 → 대통령 임명', proposer: '국토교통부장관', review: '', appoint: '대통령', hearing: false, minPolitics: 50 } }
      ]
    },
    lh: {
      id: 'lh', jobId: 'lh', abbr: 'LH', emblem: '🏘️', name: '한국토지주택공사', founded: 2009, hq: '진주',
      tagline: '공공택지 · 공공분양 · 임대 · 재개발',
      duties: ['신도시 공공택지 지정', '공공분양·청약 공급', '공공임대·매입임대 공급', '재개발 용적률 심사', '미분양 매입'],
      desc: '신도시 공공택지 지정·공공분양/청약·공공임대/매입임대 공급·재개발 용적률 심사·미분양 매입 · 7직급(신입→사장) · 사장은 국토교통부장관 제청→대통령 임명(157 임명·인준)',
      ranks: [
        { name: '신입사원 (NCS 공채)', salary: 3650000, months: 24, note: 'NCS 필기·직무면접 — 택지·토지 실무' },
        { name: '대리', salary: 4450000, months: 36, note: '토지이용·택지 수요조사' },
        { name: '과장', salary: 5650000, months: 42, perk: '공공분양·청약 공급 · 공공임대·매입임대' },
        { name: '차장', salary: 6550000, months: 42, perk: '재개발 용적률 심사' },
        { name: '부장 (지역본부장)', salary: 7600000, months: 48, perk: '미분양 주택 매입' },
        { name: '본부장·상임이사', salary: 9500000, months: 48, perk: '신도시 공공택지 지정' },
        { name: '사장 (기관장)', salary: 12400000, months: null, note: '국토교통부장관 제청 → 대통령 임명', entryKind: 'appointed',
          entryNote: '한국토지주택공사 사장 — 국토교통부장관 제청 → 대통령 임명',
          appointMeta: { b157: true, route: 'appoint', process: '국토교통부장관 제청 → 대통령 임명', proposer: '국토교통부장관', review: '', appoint: '대통령', hearing: false, minPolitics: 50 } }
      ]
    },
    korail: {
      id: 'korail', jobId: 'korail', abbr: 'KORAIL', emblem: '🚄', name: '한국철도공사', founded: 2005, hq: '대전',
      tagline: 'KTX · 일반열차 · 화물철도 · 역세권',
      duties: ['KTX·일반열차 증편', '철도 운임 조정', '역세권 복합개발 입찰', '화물철도 수송', '선로 안전점검'],
      desc: 'KTX/일반열차 증편·철도 운임 조정·역세권 복합개발 입찰·화물철도 수송·선로 안전점검 · 7직급(신입→사장) · 사장은 국토교통부장관 제청→대통령 임명(157 임명·인준)',
      ranks: [
        { name: '신입사원 (NCS 공채)', salary: 3580000, months: 24, note: 'NCS 필기·직무면접 — 역무·열차 실무' },
        { name: '대리', salary: 4380000, months: 36, note: '선로 안전점검' },
        { name: '과장', salary: 5550000, months: 42, perk: 'KTX·일반열차 증편 · 철도 운임 조정' },
        { name: '차장', salary: 6450000, months: 42, perk: '화물철도 수송' },
        { name: '부장 (지사장)', salary: 7450000, months: 48, perk: '역세권 복합개발 입찰' },
        { name: '본부장·상임이사', salary: 9300000, months: 48, perk: '고속철도 노선 확충' },
        { name: '사장 (기관장)', salary: 12100000, months: null, note: '국토교통부장관 제청 → 대통령 임명', entryKind: 'appointed',
          entryNote: '한국철도공사 사장 — 국토교통부장관 제청 → 대통령 임명',
          appointMeta: { b157: true, route: 'appoint', process: '국토교통부장관 제청 → 대통령 임명', proposer: '국토교통부장관', review: '', appoint: '대통령', hearing: false, minPolitics: 50 } }
      ]
    },
    iiac: {
      id: 'iiac', jobId: 'iiac', abbr: 'IIAC', emblem: '✈️', name: '인천국제공항공사', founded: 1999, hq: '인천 영종도',
      tagline: '국제선 슬롯 · 면세점 · 터미널 · 화물허브',
      duties: ['신규 국제선 슬롯 배정', '면세점 구역 입찰', '터미널 증설', '화물허브 유치', '보안검색 강화'],
      desc: '신규 국제선 슬롯 배정·면세점 구역 입찰·터미널 증설·화물허브 유치·보안검색 강화 · 7직급(신입→사장) · 사장은 국토교통부장관 제청→대통령 임명(157 임명·인준)',
      ranks: [
        { name: '신입사원 (NCS 공채)', salary: 3680000, months: 24, note: 'NCS 필기·직무면접 — 터미널·여객 실무' },
        { name: '대리', salary: 4480000, months: 36, note: '보안검색 강화' },
        { name: '과장', salary: 5700000, months: 42, perk: '국제선 슬롯 배정 · 면세점 구역 입찰' },
        { name: '차장', salary: 6600000, months: 42, perk: '화물허브 유치' },
        { name: '부장 (지사장)', salary: 7650000, months: 48, perk: '터미널 증설' },
        { name: '본부장·상임이사', salary: 9600000, months: 48, perk: '허브공항 네트워크 확장' },
        { name: '사장 (기관장)', salary: 12500000, months: null, note: '국토교통부장관 제청 → 대통령 임명', entryKind: 'appointed',
          entryNote: '인천국제공항공사 사장 — 국토교통부장관 제청 → 대통령 임명',
          appointMeta: { b157: true, route: 'appoint', process: '국토교통부장관 제청 → 대통령 임명', proposer: '국토교통부장관', review: '', appoint: '대통령', hearing: false, minPolitics: 50 } }
      ]
    }
  };

                                                                 
  function pw(o) {
    o.risk = o.risk || { corruption: 0, expose: 0 };
    if (o.__adltOff === undefined) o.__adltOff = false;
    if (o.legal === undefined) o.legal = true;
    if (o.once === undefined) o.once = false;
    return o;
  }
  var POWERS = [
                   
    pw({ id: 'ex.field', jobs: ['ex'], cat: 'agency', minRank: 0, directRank: 0, name: '노선·교통량 조사', short: '노선·교통량 조사', icon: '🛣️',
      desc: '고속도로 노선·교통량 현장 조사 — 실적 +8 · 스트레스 +3', cdDays: 14, effects: [{ k: 'perf', v: 8 }, { k: 'stress', v: 3 }] }),
    pw({ id: 'ex.bridge_check', jobs: ['ex'], cat: 'agency', minRank: 1, directRank: 1, name: '노후교량 안전점검', short: '노후교량 안전점검', icon: '🌉',
      desc: '노후 교량·터널 안전점검 — 실적 +10 · 지지율 +1 · 스트레스 −2', cdDays: 30, effects: [{ k: 'perf', v: 10 }, { k: 'support', v: 1 }, { k: 'stress', v: -2 }] }),
    pw({ id: 'ex.toll_adjust', jobs: ['ex'], cat: 'agency', minRank: 2, directRank: 3, approvalLabel: '부장', name: '톨게이트 통행료 조정', short: '통행료 조정', icon: '🛂',
      desc: '통행료 조정 — 실적 +10 · 지지율 +2 · 내 구역 지가 ×1.03', cdDays: 90, effects: [{ k: 'perf', v: 10 }, { k: 'support', v: 2 }, { k: 'region', priceMult: 1.03 }] }),
    pw({ id: 'ex.rest_bid', jobs: ['ex'], cat: 'agency', minRank: 2, directRank: 2, name: '휴게소 운영권 입찰', short: '휴게소 운영권 입찰', icon: '🍽️',
      desc: '휴게소 운영권 입찰 — 실적 +10 · 내 사업체 매출 ×1.10 (60일) · 지지율 +1', cdDays: 60, effects: [{ k: 'perf', v: 10 }, { k: 'bizBoost', mult: 1.10, days: 60 }, { k: 'support', v: 1 }] }),
    pw({ id: 'ex.minja_buyout', jobs: ['ex'], cat: 'agency', minRank: 3, directRank: 4, approvalLabel: '부장', name: '민자도로 매입·보상', short: '민자도로 매입·보상', icon: '💼',
      desc: '민자도로 매입·보상 — 실적 +12 · 내 구역 지가 ×1.05 · 세수 ×1.04 · 지지율 +2', cdDays: 120, effects: [{ k: 'perf', v: 12 }, { k: 'region', priceMult: 1.05, incomeMult: 1.04 }, { k: 'support', v: 2 }] }),
    pw({ id: 'ex.new_road', jobs: ['ex'], cat: 'agency', minRank: 4, directRank: 5, approvalLabel: '상임이사', name: '고속도로 신규 개통', short: '고속도로 신규 개통', icon: '🚧',
      desc: '고속도로 신규 개통 — 실적 +14 · 내 구역 지가 ×1.07 · 세수 ×1.05 · 개발 +2 · 지지율 +2 · 건설 업종 +2% (30일)', cdDays: 180,
      effects: [{ k: 'perf', v: 14 }, { k: 'region', priceMult: 1.07, incomeMult: 1.05, dev: 2, support: 2 }, { k: 'marketPulse', sector: '건설', pct: 0.02, days: 30 }] }),
    pw({ id: 'ex.network', jobs: ['ex'], cat: 'agency', minRank: 5, directRank: 6, approvalLabel: '사장', name: '고속도로망 확충', short: '고속도로망 확충', icon: '🛣️',
      desc: '국가간선 고속도로망 확충 — 실적 +18 · 내 구역 지가 ×1.10 · 세수 ×1.07 · 개발 +3 · 지지율 +3 · 건설 업종 +2% (60일)', cdDays: 365,
      effects: [{ k: 'perf', v: 18 }, { k: 'region', priceMult: 1.10, incomeMult: 1.07, dev: 3, support: 3 }, { k: 'marketPulse', sector: '건설', pct: 0.02, days: 60 }] }),

                     
    pw({ id: 'lh.field', jobs: ['lh'], cat: 'agency', minRank: 0, directRank: 0, name: '택지·토지 실무', short: '택지·토지 실무', icon: '🗺️',
      desc: '택지·토지 실무 — 실적 +8 · 스트레스 +3', cdDays: 14, effects: [{ k: 'perf', v: 8 }, { k: 'stress', v: 3 }] }),
    pw({ id: 'lh.land_survey', jobs: ['lh'], cat: 'agency', minRank: 1, directRank: 1, name: '택지 수요·토지이용 조사', short: '택지 수요조사', icon: '📐',
      desc: '택지 수요·토지이용 조사 — 실적 +10 · 내 사업체 건축허가 수수료 −20% (30일)', cdDays: 30, effects: [{ k: 'perf', v: 10 }, { k: 'permit', kind: '건축', pct: -0.2, days: 30 }] }),
    pw({ id: 'lh.public_sale', jobs: ['lh'], cat: 'agency', minRank: 2, directRank: 3, approvalLabel: '부장', name: '공공분양·청약 공급', short: '공공분양·청약', icon: '🏠',
      desc: '공공분양·청약 공급 — 실적 +10 · 내 구역 지가 ×1.04 · 개발 +1 · 지지율 +2', cdDays: 60, effects: [{ k: 'perf', v: 10 }, { k: 'region', priceMult: 1.04, dev: 1 }, { k: 'support', v: 2 }] }),
    pw({ id: 'lh.rental_supply', jobs: ['lh'], cat: 'agency', minRank: 2, directRank: 2, name: '공공임대·매입임대 공급', short: '공공임대 공급', icon: '🔑',
      desc: '공공임대·매입임대 공급 — 실적 +10 · 지지율 +3 · 내 구역 세수 ×1.03 · 개발 +1', cdDays: 60, effects: [{ k: 'perf', v: 10 }, { k: 'support', v: 3 }, { k: 'region', incomeMult: 1.03, dev: 1 }] }),
    pw({ id: 'lh.redev_floor', jobs: ['lh'], cat: 'agency', minRank: 3, directRank: 4, approvalLabel: '부장', name: '재개발 용적률 심사', short: '재개발 용적률 심사', icon: '📈',
      desc: '재개발 용적률 심사 — 실적 +12 · 내 구역 지가 ×1.06 · 세수 ×1.04 · 개발 +2 · 건축허가 수수료 −30% (60일)', cdDays: 120,
      effects: [{ k: 'perf', v: 12 }, { k: 'region', priceMult: 1.06, incomeMult: 1.04, dev: 2 }, { k: 'permit', kind: '건축', pct: -0.3, days: 60 }] }),
    pw({ id: 'lh.unsold_buy', jobs: ['lh'], cat: 'agency', minRank: 4, directRank: 5, approvalLabel: '상임이사', name: '미분양 주택 매입', short: '미분양 주택 매입', icon: '🏚️',
      desc: '미분양 주택 매입 — 실적 +12 · 내 구역 지가 ×1.05 · 세수 ×1.04 · 내 사업체 매출 ×1.10 (90일)', cdDays: 120,
      effects: [{ k: 'perf', v: 12 }, { k: 'region', priceMult: 1.05, incomeMult: 1.04 }, { k: 'bizBoost', mult: 1.10, days: 90 }] }),
    pw({ id: 'lh.new_town', jobs: ['lh'], cat: 'agency', minRank: 5, directRank: 6, approvalLabel: '사장', name: '신도시 공공택지 지정', short: '신도시 택지 지정', icon: '🏙️',
      desc: '신도시 공공택지 지정 — 실적 +18 · 내 구역 지가 ×1.10 · 세수 ×1.07 · 개발 +3 · 지지율 +3 · 건설 업종 +2% (60일)', cdDays: 365,
      effects: [{ k: 'perf', v: 18 }, { k: 'region', priceMult: 1.10, incomeMult: 1.07, dev: 3, support: 3 }, { k: 'marketPulse', sector: '건설', pct: 0.02, days: 60 }] }),

                       
    pw({ id: 'korail.field', jobs: ['korail'], cat: 'agency', minRank: 0, directRank: 0, name: '역무·열차 실무', short: '역무·열차 실무', icon: '🚉',
      desc: '역무·열차 실무 — 실적 +8 · 스트레스 +3', cdDays: 14, effects: [{ k: 'perf', v: 8 }, { k: 'stress', v: 3 }] }),
    pw({ id: 'korail.safety_check', jobs: ['korail'], cat: 'agency', minRank: 1, directRank: 1, name: '선로 안전점검', short: '선로 안전점검', icon: '🛤️',
      desc: '선로·신호 안전점검 — 실적 +10 · 지지율 +1 · 스트레스 −2', cdDays: 30, effects: [{ k: 'perf', v: 10 }, { k: 'support', v: 1 }, { k: 'stress', v: -2 }] }),
    pw({ id: 'korail.train_add', jobs: ['korail'], cat: 'agency', minRank: 2, directRank: 3, approvalLabel: '부장', name: 'KTX·일반열차 증편', short: 'KTX·열차 증편', icon: '🚄',
      desc: 'KTX·일반열차 증편 — 실적 +10 · 내 구역 세수 ×1.04 · 내 사업체 매출 ×1.10 (60일) · 지지율 +1', cdDays: 60,
      effects: [{ k: 'perf', v: 10 }, { k: 'region', incomeMult: 1.04 }, { k: 'bizBoost', mult: 1.10, days: 60 }, { k: 'support', v: 1 }] }),
    pw({ id: 'korail.fare_adjust', jobs: ['korail'], cat: 'agency', minRank: 2, directRank: 2, name: '철도 운임 조정', short: '철도 운임 조정', icon: '🎫',
      desc: '철도 운임 조정 — 실적 +10 · 지지율 +2 · 내 구역 지가 ×1.03', cdDays: 90, effects: [{ k: 'perf', v: 10 }, { k: 'support', v: 2 }, { k: 'region', priceMult: 1.03 }] }),
    pw({ id: 'korail.cargo_train', jobs: ['korail'], cat: 'agency', minRank: 3, directRank: 4, approvalLabel: '부장', name: '화물철도 수송', short: '화물철도 수송', icon: '📦',
      desc: '화물철도 수송 — 실적 +12 · 내 사업체 매출 ×1.10 (60일) · 물류 업종 +1% (30일)', cdDays: 60,
      effects: [{ k: 'perf', v: 12 }, { k: 'bizBoost', mult: 1.10, days: 60 }, { k: 'marketPulse', sector: '물류', pct: 0.01, days: 30 }] }),
    pw({ id: 'korail.station_dev', jobs: ['korail'], cat: 'agency', minRank: 4, directRank: 5, approvalLabel: '상임이사', name: '역세권 복합개발 입찰', short: '역세권 복합개발', icon: '🏢',
      desc: '역세권 복합개발 입찰 — 실적 +13 · 내 구역 지가 ×1.07 · 세수 ×1.05 · 개발 +2 · 지지율 +1', cdDays: 120,
      effects: [{ k: 'perf', v: 13 }, { k: 'region', priceMult: 1.07, incomeMult: 1.05, dev: 2 }, { k: 'support', v: 1 }] }),
    pw({ id: 'korail.network', jobs: ['korail'], cat: 'agency', minRank: 5, directRank: 6, approvalLabel: '사장', name: '고속철도 노선 확충', short: '고속철도 노선 확충', icon: '🚄',
      desc: '고속철도 노선 확충 — 실적 +18 · 내 구역 지가 ×1.10 · 세수 ×1.07 · 개발 +2 · 지지율 +3 · 건설 업종 +2% (60일)', cdDays: 365,
      effects: [{ k: 'perf', v: 18 }, { k: 'region', priceMult: 1.10, incomeMult: 1.07, dev: 2, support: 3 }, { k: 'marketPulse', sector: '건설', pct: 0.02, days: 60 }] }),

                       
    pw({ id: 'iiac.field', jobs: ['iiac'], cat: 'agency', minRank: 0, directRank: 0, name: '터미널·여객 실무', short: '터미널·여객 실무', icon: '🛫',
      desc: '터미널·여객 실무 — 실적 +8 · 스트레스 +3', cdDays: 14, effects: [{ k: 'perf', v: 8 }, { k: 'stress', v: 3 }] }),
    pw({ id: 'iiac.security_check', jobs: ['iiac'], cat: 'agency', minRank: 1, directRank: 1, name: '보안검색 강화', short: '보안검색 강화', icon: '🛡️',
      desc: '보안검색 강화 — 실적 +10 · 지지율 +1 · 스트레스 −2', cdDays: 30, effects: [{ k: 'perf', v: 10 }, { k: 'support', v: 1 }, { k: 'stress', v: -2 }] }),
    pw({ id: 'iiac.slot_assign', jobs: ['iiac'], cat: 'agency', minRank: 2, directRank: 3, approvalLabel: '부장', name: '국제선 슬롯 배정', short: '국제선 슬롯 배정', icon: '🛩️',
      desc: '신규 국제선 슬롯 배정 — 실적 +10 · 내 사업체 매출 ×1.12 (60일) · 지지율 +1 · 소비재 업종 +1% (30일)', cdDays: 60,
      effects: [{ k: 'perf', v: 10 }, { k: 'bizBoost', mult: 1.12, days: 60 }, { k: 'support', v: 1 }, { k: 'marketPulse', sector: '소비재', pct: 0.01, days: 30 }] }),
    pw({ id: 'iiac.dutyfree_bid', jobs: ['iiac'], cat: 'agency', minRank: 2, directRank: 2, name: '면세점 구역 입찰', short: '면세점 구역 입찰', icon: '🛍️',
      desc: '면세점 구역 입찰 — 실적 +10 · 내 사업체 매출 ×1.12 (90일) · 지지율 +1', cdDays: 90, effects: [{ k: 'perf', v: 10 }, { k: 'bizBoost', mult: 1.12, days: 90 }, { k: 'support', v: 1 }] }),
    pw({ id: 'iiac.cargo_hub', jobs: ['iiac'], cat: 'agency', minRank: 3, directRank: 4, approvalLabel: '부장', name: '화물허브 유치', short: '화물허브 유치', icon: '📦',
      desc: '화물허브 유치 — 실적 +12 · 내 사업체 매출 ×1.10 (60일) · 내 구역 세수 ×1.04 · 물류 업종 +1.5% (30일)', cdDays: 90,
      effects: [{ k: 'perf', v: 12 }, { k: 'bizBoost', mult: 1.10, days: 60 }, { k: 'region', incomeMult: 1.04 }, { k: 'marketPulse', sector: '물류', pct: 0.015, days: 30 }] }),
    pw({ id: 'iiac.terminal_expand', jobs: ['iiac'], cat: 'agency', minRank: 4, directRank: 5, approvalLabel: '상임이사', name: '터미널 증설', short: '터미널 증설', icon: '🏗️',
      desc: '터미널 증설 — 실적 +13 · 내 구역 지가 ×1.08 · 세수 ×1.05 · 개발 +2 · 건설 업종 +2% (30일)', cdDays: 180,
      effects: [{ k: 'perf', v: 13 }, { k: 'region', priceMult: 1.08, incomeMult: 1.05, dev: 2 }, { k: 'marketPulse', sector: '건설', pct: 0.02, days: 30 }] }),
    pw({ id: 'iiac.hub_network', jobs: ['iiac'], cat: 'agency', minRank: 5, directRank: 6, approvalLabel: '사장', name: '허브공항 네트워크 확장', short: '허브공항 확장', icon: '🌏',
      desc: '허브공항 네트워크 확장 — 실적 +18 · 내 구역 지가 ×1.10 · 세수 ×1.08 · 개발 +2 · 지지율 +3 · 소비재 업종 +2% (60일)', cdDays: 365,
      effects: [{ k: 'perf', v: 18 }, { k: 'region', priceMult: 1.10, incomeMult: 1.08, dev: 2, support: 3 }, { k: 'marketPulse', sector: '소비재', pct: 0.02, days: 60 }] }),

                                                      
    pw({ id: 'soc.audit_prep', jobs: ORDER.slice(), cat: 'agency', minRank: 1, directRank: 1, name: '자체 감사·청렴 점검', short: '자체 감사·청렴 점검', icon: '🧹',
      desc: '자체 감사·청렴 점검 — 청렴도 +3 · 실적 +2 · 감사 리스크 −15', cdDays: 90, effects: [{ k: 'perf', v: 2 }, { k: 'integrity', v: 3 }],
      handler: 'pubcorpHeat', hargs: [{ k: 'pubcorpHeat', v: -15 }] }),
    pw({ id: 'soc.bid_leak', jobs: ORDER.slice(), cat: 'agency', minRank: 1, directRank: 1, name: '입찰 정보 사전 유출·청탁', short: '입찰 정보 유출·청탁', icon: '📑', legal: false,
      desc: '입찰 정보 사전 유출·청탁 — 실적 +5 · 내 사업체 매출 ×1.08 (30일) · 비리 +8 · 적발 30% · 감사 리스크 +12', cdDays: 120,
      effects: [{ k: 'perf', v: 5 }, { k: 'bizBoost', mult: 1.08, days: 30 }], risk: { corruption: 8, expose: 0.30 },
      handler: 'pubcorpHeat', hargs: [{ k: 'pubcorpHeat', v: 12 }] }),
    pw({ id: 'soc.backroom_deal', jobs: ORDER.slice(), cat: 'agency', minRank: 2, directRank: 2, name: '낙하산 인사·특혜 청탁', short: '낙하산·특혜 청탁', icon: '🎩', legal: false,
      desc: '낙하산 인사·특혜 청탁 — 수당 30일분(월 급여) · 실적 +6 · 비리 +12 · 적발 35% · 감사 리스크 +18', cdDays: 180,
      effects: [{ k: 'stipend', days: 30 }, { k: 'perf', v: 6 }], risk: { corruption: 12, expose: 0.35 },
      handler: 'pubcorpHeat', hargs: [{ k: 'pubcorpHeat', v: 18 }] })
  ];
  function powersOfInst(jid) {
    var out = [];
    for (var i = 0; i < POWERS.length; i++) {
      var pw0 = POWERS[i];
      if ((pw0.jobs || []).indexOf(jid) >= 0 && String(pw0.id).indexOf(jid + '.') === 0) out.push(pw0);
    }
    return out;
  }

                                                                            
  if (L.PUBLIC_LADDERS && !(L.PUBLIC_LADDERS.ex && L.PUBLIC_LADDERS.ex.__b214)) {
    ORDER.forEach(function (id) {
      var inst = INSTS[id];
      L.PUBLIC_LADDERS[id] = {
        id: id, __b214: true, name: inst.name,
        desc: inst.name + ' 7직급(신입사원→대리→과장→차장→부장→본부장·상임이사→사장) · ' + inst.duties.join('·') +
          ' · [임명·인준] 사장 — 국토교통부장관 제청 → 대통령 임명 (157 임명·인준 심사 · 일반 직급은 승진 시험)',
        ranks: inst.ranks
      };
    });
  }
  if (L.JOBS && L.JOB_MAP) {
    ORDER.forEach(function (id) {
      if (L.JOB_MAP[id]) return;
      var inst = INSTS[id];
      var job = {
        id: id, name: inst.name + ' (' + inst.abbr + ')', cat: '공공기관', ladder: id, publicExam: true, kcalPerHour: 22,
        req: { minAge: 19, edu: 'high', stats: { knowledge: id === 'ex' || id === 'korail' ? 48 : 50 } },
        events: [], b214: true, desc: inst.desc
      };
      L.JOBS.push(job); L.JOB_MAP[id] = job;
    });
  }
  if (L.JOB_POWERS && L.JOB_POWER_MAP) {
    POWERS.forEach(function (pw0) {
      if (!L.JOB_POWER_MAP[pw0.id]) { L.JOB_POWERS.push(pw0); L.JOB_POWER_MAP[pw0.id] = pw0; }
    });
  }
                                                                                               
  if (L.PUBLIC_RETIRE_AGE) ORDER.forEach(function (id) { if (L.PUBLIC_RETIRE_AGE[id] == null) L.PUBLIC_RETIRE_AGE[id] = 60; });

                                                                       
  var GRADES = [
    { id: 'S', label: '탁월', min: 90, mult: 1.6, budgetDelta: 0.08 },
    { id: 'A', label: '우수', min: 78, mult: 1.3, budgetDelta: 0.04 },
    { id: 'B', label: '양호', min: 62, mult: 1.0, budgetDelta: 0.00 },
    { id: 'C', label: '보통', min: 46, mult: 0.7, budgetDelta: -0.04 },
    { id: 'D', label: '미흡', min: 30, mult: 0.4, budgetDelta: -0.08 },
    { id: 'E', label: '매우 미흡', min: 0, mult: 0.0, budgetDelta: -0.12 }
  ];
  function gradeFor(score) {
    var sc = clamp(Math.round(num(score, 0)), 0, 100);
    for (var i = 0; i < GRADES.length; i++) if (sc >= GRADES[i].min) return GRADES[i];
    return GRADES[GRADES.length - 1];
  }

                                                                                                                                                         
  function ensure(s) {
    if (!s) return null;
    if (!s.pubcorpSoc || typeof s.pubcorpSoc !== 'object' || Array.isArray(s.pubcorpSoc)) s.pubcorpSoc = { v: 214, inst: {}, transfers: [] };
    var st = s.pubcorpSoc;
    if (typeof st.v !== 'number') st.v = 214;
    if (!st.inst || typeof st.inst !== 'object' || Array.isArray(st.inst)) st.inst = {};
    if (!Array.isArray(st.transfers)) st.transfers = [];
    return st;
  }
  function ensureInst(s, id, anchor) {
    var st = ensure(s); if (!st || ORDER.indexOf(id) < 0) return null;
    var rec = st.inst[id];
    var clk = num(anchor, s && s.player ? (s.player.job && s.player.job.id === id ? num((s.player.job || {}).since, s.clock) : s.clock) : 0);
    if (!rec || typeof rec !== 'object') {
      rec = st.inst[id] = { budget: 1, heat: 0, evalAt: clk, nextEvalAt: clk + YEAR_MIN, nextAuditAt: clk + YEAR_MIN / 2, lastDecayAt: clk, lastEval: null, lastAudit: null, evals: [], auditCount: 0 };
    }
    if (typeof rec.budget !== 'number' || !isFinite(rec.budget) || rec.budget <= 0) rec.budget = 1;
    if (typeof rec.heat !== 'number' || !isFinite(rec.heat)) rec.heat = 0;
    if (typeof rec.evalAt !== 'number' || !isFinite(rec.evalAt)) rec.evalAt = clk;
    if (typeof rec.nextEvalAt !== 'number' || !isFinite(rec.nextEvalAt)) rec.nextEvalAt = rec.evalAt + YEAR_MIN;
    if (typeof rec.nextAuditAt !== 'number' || !isFinite(rec.nextAuditAt)) rec.nextAuditAt = rec.evalAt + YEAR_MIN / 2;
    if (typeof rec.lastDecayAt !== 'number' || !isFinite(rec.lastDecayAt)) rec.lastDecayAt = rec.evalAt;
    if (!Array.isArray(rec.evals)) rec.evals = [];
    if (typeof rec.auditCount !== 'number') rec.auditCount = 0;
    if (typeof rec.evalBonus !== 'number' || !isFinite(rec.evalBonus)) rec.evalBonus = 0;
    return rec;
  }
  function curInstId(s) {
    var p = s && s.player;
    return (p && p.job && ORDER.indexOf(p.job.id) >= 0) ? p.job.id : null;
  }
  function addHeat(s, v) {
    var id = curInstId(s); if (!id) return 0;
    var rec = ensureInst(s, id); if (!rec) return 0;
    rec.heat = r1(clamp(num(rec.heat, 0) + num(v, 0), 0, 100));
    return rec.heat;
  }
  function heatOf(s, id) { var rec = ensureInst(s, id || curInstId(s)); return rec ? r1(rec.heat) : 0; }

  function scoreOf(s, id) {
    var p = s.player; var rec = ensureInst(s, id);
    var perf = clamp(num(p.job && p.job.perf, 0), 0, 100);
    var integ = p.integrity == null ? 60 : clamp(num(p.integrity, 60), 0, 100);
    var corr = clamp(num(p.corruptionRisk, 0), 0, 100);
    var heat = clamp(num(rec.heat, 0), 0, 100);
    var budget = num(rec.budget, 1);
    var raw = perf * 0.45 + integ * 0.20 + (100 - corr) * 0.15 + (100 - heat) * 0.20 + (budget - 1) * 20 + num(rec.evalBonus, 0);
    return clamp(Math.round(raw), 0, 100);
  }

                                                                      
  function evaluate(s, id, opts) {
    opts = opts || {};
    id = id || curInstId(s); if (!id) return null;
    var p = s.player, inst = INSTS[id], rec = ensureInst(s, id); if (!rec) return null;
    var ri = null; try { ri = sim.rankInfo(s); } catch (e) {}
    if (!ri || p.job.id !== id) return null;                          
    var score = scoreOf(s, id);
    var g = gradeFor(score);
    var months = clamp((num(s.clock, 0) - num(rec.evalAt, 0)) / MONTH_MIN, 0, 24);
    var pror = clamp(months / 12, 0, 1);
    var salary = Math.max(0, num(ri.salary, 0));
    var paid = Math.round(salary * 0.5 * g.mult * pror);
    if (paid > 0) {
      p.cash = num(p.cash, 0) + paid;
      if (p.lifetime) p.lifetime.earned = num(p.lifetime.earned, 0) + paid;
      ledger(s, '급여', '경영평가 성과급 (' + inst.name + ' ' + g.id + '등급)', paid,
        [{ k: '급여', t: '기재부 경영평가 ' + g.id + '등급(' + score + '점) 성과급 — 월급여의 ' + Math.round(50 * g.mult * pror) + '%', a: paid }]);
    }
    var prevBudget = num(rec.budget, 1);
    rec.budget = clamp(r2(prevBudget * (1 + g.budgetDelta)), 0.70, 1.35);
    rec.evalBonus = 0;
    rec.evalAt = rec.nextEvalAt;
    var guard = 0; while (rec.nextEvalAt <= num(s.clock, 0) && guard++ < 50) rec.nextEvalAt += YEAR_MIN;
    if (rec.nextEvalAt <= num(s.clock, 0)) rec.nextEvalAt = num(s.clock, 0) + YEAR_MIN;
    var out = { at: num(s.clock, 0), inst: id, score: score, grade: g.id, gradeLabel: g.label, mult: g.mult, budgetDelta: g.budgetDelta, budget: rec.budget, bonus: paid, pror: r2(pror), salary: salary };
    rec.lastEval = out;
    rec.evals.unshift({ at: out.at, grade: g.id, score: score, bonus: paid, budget: rec.budget });
    if (rec.evals.length > 6) rec.evals.length = 6;
    var deltaPct = Math.round(g.budgetDelta * 100);
    feed(s, '📊 기재부 경영평가 ' + g.id + '등급(' + g.label + ') — ' + inst.name + ' ' + score + '점 · 성과급 배수 ×' + g.mult.toFixed(1) +
      (paid > 0 ? ' (' + wonW(paid) + ' 지급)' : ' (지급액 없음)') + ' · 예산 ' + (deltaPct >= 0 ? '+' : '') + deltaPct + '% → ×' + rec.budget.toFixed(2),
      g.id === 'S' || g.id === 'A' ? 'good' : (g.id === 'D' || g.id === 'E' ? 'warn' : 'info'));
    return out;
  }

                                                                   
  function audit(s, id) {
    id = id || curInstId(s); if (!id) return null;
    var p = s.player, inst = INSTS[id], rec = ensureInst(s, id); if (!rec) return null;
    if (!p.job || p.job.id !== id) return null;
    var integ = p.integrity == null ? 60 : clamp(num(p.integrity, 60), 0, 100);
    var corr = clamp(num(p.corruptionRisk, 0), 0, 100);
    var heat = clamp(num(rec.heat, 0), 0, 100);
    var risk = Math.round(heat * 0.6 + (100 - integ) * 0.30 + corr * 0.40);
    var out = { at: num(s.clock, 0), inst: id, risk: risk, heatBefore: r1(heat), result: 'none', label: '', fine: 0, perfDelta: 0 };
    if (risk < 15) {
      out.result = 'none'; out.label = '지적 사항 없음 (모범)'; out.perfDelta = 4;
      rec.evalBonus = clamp(num(rec.evalBonus, 0) + 3, -20, 20);
      rec.heat = r1(Math.max(0, num(rec.heat, 0) - 5));
      if (p.job) p.job.perf = clamp(num(p.job.perf, 0) + 4, 0, 999);
      feed(s, '🛡️ 국정감사·감사원 감사 — ' + inst.name + ' 지적 사항 없음(모범) · 실적 +4 · 평가 보정 +3', 'good');
    } else if (risk < 45) {
      out.result = 'minor'; out.label = '지적 사항 — 시정 요구'; out.perfDelta = -4;
      rec.evalBonus = clamp(num(rec.evalBonus, 0) - 2, -20, 20);
      rec.heat = r1(num(rec.heat, 0) * 0.6);
      if (p.job) p.job.perf = clamp(num(p.job.perf, 0) - 4, 0, 999);
      feed(s, '📋 국정감사·감사원 감사 — ' + inst.name + ' 지적 사항(시정 요구) · 실적 −4 · 평가 보정 −2 · 감사 리스크 ' + rec.heat + '로 완화', 'warn');
    } else {
      out.result = 'audit'; out.label = '감사원 감사 착수 — 징계·환수';
      var fine = Math.round(Math.min(Math.max(priceOf(s, 1000000), num(p.cash, 0) * 0.03), priceOf(s, 30000000)));                              
      fine = Math.max(0, Math.min(fine, Math.floor(Math.max(0, num(p.cash, 0)))));
      out.fine = fine; out.perfDelta = -8;
      if (fine > 0) {
        p.cash = num(p.cash, 0) - fine;
        if (p.lifetime) p.lifetime.spent = num(p.lifetime.spent, 0) + fine;
        ledger(s, '기타', '감사원 환수·징계 (' + inst.name + ')', -fine, [{ k: '기타', t: '감사원 감사 결과 환수·징계금 — ' + inst.name, a: -fine }]);
      }
      p.integrity = clamp((p.integrity == null ? 60 : num(p.integrity, 60)) - 8, 0, 100);
      p.corruptionRisk = clamp(num(p.corruptionRisk, 0) - 4, 0, 100);
      rec.evalBonus = clamp(num(rec.evalBonus, 0) - 6, -20, 20);
      rec.heat = r1(num(rec.heat, 0) * 0.4);
      if (p.job) p.job.perf = clamp(num(p.job.perf, 0) - 8, 0, 999);
      feed(s, '🚨 감사원 감사 착수 — ' + inst.name + ' · 환수·징계 ' + wonW(fine) + ' · 실적 −8 · 청렴도 −8 · 감사 리스크 ' + rec.heat + '로 완화', 'bad');
    }
    rec.auditCount = num(rec.auditCount, 0) + 1;
    rec.lastAudit = out;
    rec.nextAuditAt = num(rec.nextAuditAt, 0) + YEAR_MIN;
    var guard = 0; while (rec.nextAuditAt <= num(s.clock, 0) && guard++ < 50) rec.nextAuditAt += YEAR_MIN;
    if (rec.nextAuditAt <= num(s.clock, 0)) rec.nextAuditAt = num(s.clock, 0) + YEAR_MIN;
    return out;
  }

                                                   
  function tick(s, d) {
    var p = s && s.player; if (!p || !p.job) return null;
    var id = curInstId(s); if (!id) return null;
    var rec = ensureInst(s, id); if (!rec) return null;
    var clk = num(s.clock, 0);
    var steps = Math.floor((clk - num(rec.lastDecayAt, rec.evalAt)) / (30 * DAY_MIN));
    if (steps > 0) {
      rec.heat = r1(clamp(num(rec.heat, 0) - steps * 2, 0, 100));
      rec.lastDecayAt = num(rec.lastDecayAt, rec.evalAt) + steps * 30 * DAY_MIN;
    }
    var out = { eval: null, audit: null };
    if (clk >= num(rec.nextEvalAt, 0)) { try { out.eval = evaluate(s, id); } catch (e1) {} }
    if (clk >= num(rec.nextAuditAt, 0)) { try { out.audit = audit(s, id); } catch (e2) {} }
    return out;
  }

                                                                         
  function transfer(s, targetId, opts) {
    opts = opts || {};
    var p = s && s.player;
    if (!s || !p || !p.job) return { ok: false, msg: '재직 중인 직업이 없습니다' };
    var curId = p.job.id; var curDef = L.JOB_MAP[curId];
    if (curId !== 'public_corp' && ORDER.indexOf(curId) < 0) return { ok: false, msg: '공기업(주요 공기업·4대 SOC 기관) 재직자만 전보할 수 있습니다' };
    if (ORDER.indexOf(targetId) < 0) return { ok: false, msg: '전보 대상 기관이 아닙니다' };
    if (curId === targetId) return { ok: false, msg: '이미 ' + INSTS[targetId].name + ' 소속입니다' };
    var maxCareer = 5;                                          
    var oldIdx = clamp(Math.floor(num(p.job.rankIdx, 0)), 0, 6);
    var newIdx = Math.min(oldIdx, maxCareer);
    var newJob = {
      id: targetId, rankIdx: newIdx, months: num(p.job.months, 0), perf: num(p.job.perf, 0),
      dept: null, since: (p.job.since != null ? p.job.since : num(s.clock, 0))
    };
    var oldName = ''; try { oldName = (sim.rankInfo(s) || {}).name || ''; } catch (e0) {}
    p.job = newJob;
    try { if (typeof sim.resetJobPowers === 'function') sim.resetJobPowers(s); } catch (e1) {}
    try { if (typeof sim.ensureJobPowers === 'function') sim.ensureJobPowers(p); } catch (e2) {}
    var st = ensure(s);
    st.transfers.push({ at: num(s.clock, 0), from: curId, to: targetId, list: st.transfers.length });
    if (st.transfers.length > 8) st.transfers = st.transfers.slice(-8);
    ensureInst(s, targetId, num(s.clock, 0));
    var ri2 = null; try { ri2 = sim.rankInfo(s); } catch (e3) {}
    var newName = (ri2 && ri2.name) || '';
    feed(s, '🔁 기관 전보 — ' + ((curDef && curDef.name) || curId) + ' ' + oldName + ' → ' + INSTS[targetId].name + ' ' + newName + ' (직급·근속·실적 유지)', 'good');
    return { ok: true, from: curId, to: targetId, rankIdx: newIdx, rankName: newName, msg: '🔁 ' + INSTS[targetId].name + ' 전보 완료 — ' + newName + ' (직급·근속·실적 유지)' };
  }

                                                                        
  function nextDays(s, at) { return Math.max(0, Math.ceil((num(at, 0) - num(s.clock, 0)) / DAY_MIN)); }
  function panelHtml(s, p, ri) {
    if (!s || !p || !p.job) return '';
    var jid = p.job.id;
    if (jid === 'public_corp') return legacyPanelHtml(s, p, ri);
    if (ORDER.indexOf(jid) < 0) return '';
    var inst = INSTS[jid], rec = ensureInst(s, jid);
    var gradeId = rec.lastEval ? rec.lastEval.grade : '-';
    var score = rec.lastEval ? rec.lastEval.score : null;
    var mult = rec.lastEval ? rec.lastEval.mult : 1.0;
    var budget = num(rec.budget, 1);
    var h = [];
    h.push('<div class="pub-soc" id="pubcorp-soc-panel" data-inst="' + escH(jid) + '" data-grade="' + escH(gradeId) + '">');
    h.push('<div class="pub-card">');
    h.push('<div class="pub-hd"><span class="pub-emblem" aria-hidden="true">' + inst.emblem + '</span>' +
      '<div class="pub-id"><div class="pub-name">' + escH(inst.name) + ' <span class="pub-abbr">' + escH(inst.abbr) + '</span></div>' +
      '<div class="pub-tag">' + escH(inst.tagline) + ' · ' + inst.founded + '년 설립 · 본사 ' + escH(inst.hq) + '</div></div>' +
      '<span class="pub-grade g-' + escH(gradeId) + '" id="pubcorp-grade-badge">' + (gradeId === '-' ? '경영평가 —' : '경영평가 ' + escH(gradeId)) + '</span></div>');
    h.push('<div class="pub-chips">' +
      '<span class="pub-chip" id="pubcorp-chip-mult">성과급 배수 ×' + mult.toFixed(1) + '</span>' +
      '<span class="pub-chip" id="pubcorp-chip-budget">예산 ×' + budget.toFixed(2) + '</span>' +
      '<span class="pub-chip" id="pubcorp-chip-score">' + (score == null ? '평가 전' : '평가 ' + score + '점') + '</span>' +
      '</div>');
    h.push('<div class="pub-line" id="pubcorp-eval-line">📊 다음 경영평가 <b>D-' + nextDays(s, rec.nextEvalAt) + '</b>' +
      (rec.lastEval ? ' · 직전 ' + escH(rec.lastEval.grade) + '등급 ' + rec.lastEval.score + '점 (성과급 ' + wonW(rec.lastEval.bonus) + ')' : ' · 아직 평가 전') + '</div>');
    var auTxt = rec.lastAudit ? (escH(rec.lastAudit.label) + (rec.lastAudit.fine > 0 ? ' · 환수 ' + wonW(rec.lastAudit.fine) : '')) : '없음';
    h.push('<div class="pub-line" id="pubcorp-audit-line">🛡️ 감사 리스크 <b>' + r1(rec.heat) + '/100</b> · 다음 국정감사·감사원 감사 <b>D-' + nextDays(s, rec.nextAuditAt) + '</b> · 최근: ' + auTxt + '</div>');
    h.push('<div class="pub-acts-title">⚙️ 기관 고유 액션 <span class="pub-mini">' + escH(inst.duties.slice(0, 5).join(' · ')) + '</span></div>');
    var list = powersOfInst(jid);
    var nOn = 0, nAp = 0;
    var btns = [];
    for (var i = 0; i < list.length; i++) {
      var pw0 = list[i];
      var pv = null; try { pv = sim.jobPowerPreview(s, pw0.id); } catch (ePv) { pv = null; }
      var st = pv ? pv.state : 'locked';
      var enabled = (st === 'direct' || st === 'approval');
      if (st === 'direct') nOn++; if (st === 'approval') nAp++;
      var sub = '';
      if (st === 'direct') sub = '사용 가능';
      else if (st === 'approval') sub = '결재 ' + Math.round(num(pv && pv.approveChance, 0) * 100) + '%';
      else if (st === 'cooldown') sub = '쿨다운 ' + num(pv && pv.cdLeft, 0) + '일';
      else if (st === 'locked') sub = '🔒 ' + ((pv && pv.unlockRankName) || '직급');
      else if (st === 'cost') sub = '비용 부족';
      else sub = '사용 불가';
      var cls = 'pub-act ' + (st === 'direct' ? 'pub-on' : (st === 'approval' ? 'pub-ap' : 'pub-off'));
      var title = (pv && pv.reason) ? pv.reason : (pw0.desc || pw0.name);
      if (enabled) {
        btns.push('<button type="button" class="' + cls + '" data-a="useJobPower" data-id="' + escH(pw0.id) + '" data-pub-act="' + escH(pw0.id) + '" title="' + escH(title) + '" aria-label="' + escH(pw0.name + ' — ' + sub) + '">' +
          '<span class="pn">' + pw0.icon + ' ' + escH(pw0.short || pw0.name) + '</span><span class="ps">' + escH(sub) + '</span></button>');
      } else {
        btns.push('<button type="button" class="' + cls + '" data-pub-act="' + escH(pw0.id) + '" disabled title="' + escH(title) + '" aria-label="' + escH(pw0.name + ' — ' + sub) + '">' +
          '<span class="pn">' + pw0.icon + ' ' + escH(pw0.short || pw0.name) + '</span><span class="ps">' + escH(sub) + '</span></button>');
      }
    }
    h.push('<div class="pub-acts" id="pubcorp-acts">' + btns.join('') + '</div>');
    h.push('<div class="pub-line" id="pubcorp-common-line">공통 심화 — 🛡️ 자체 감사·청렴 점검 · 📑 입찰 청탁 · 🎩 낙하산·특혜 청탁은 아래 <b>⚡ 직급 권한</b>에서 실행</div>');
    h.push('</div></div>');
    return h.join('');
  }

  function legacyPanelHtml(s, p, ri) {
    var h = [];
    h.push('<div class="pub-soc" id="pubcorp-soc-panel" data-inst="public_corp">');
    h.push('<div class="pub-card">');
    h.push('<div class="pub-hd"><span class="pub-emblem" aria-hidden="true">🏢</span><div class="pub-id">' +
      '<div class="pub-name">주요 공기업 → 4대 SOC 기관 전보</div>' +
      '<div class="pub-tag">한국도로공사 EX · 한국토지주택공사 LH · 한국철도공사 KORAIL · 인천국제공항공사 IIAC</div></div></div>');
    h.push('<div class="pub-note">4대 기관은 각자 고유 사업(통행료·택지·철도·슬롯)과 <b>기재부 경영평가(S~E)</b>·<b>국정감사·감사원 감사</b> 리스크가 있는 정식 직군입니다. 전보하면 현재 직급 순서·근속·실적이 그대로 유지됩니다(직급 권한 쿨다운은 초기화).</div>');
    h.push('<div class="pub-acts" id="pubcorp-transfer-acts">');
    ORDER.forEach(function (id) {
      var ins = INSTS[id];
      h.push('<button type="button" class="pub-act pub-on" data-a="pubcorpTransfer" data-id="' + id + '" data-pub-transfer="' + id + '" aria-label="' + escH(ins.name) + '로 전보">' +
        '<span class="pn">' + ins.emblem + ' ' + escH(ins.name) + '</span><span class="ps">전보 → ' + escH(ins.abbr) + '</span></button>');
    });
    h.push('</div>');
    h.push('</div></div>');
    return h.join('');
  }

                                                                            
  var _A = null;                         
  function attach(api) { _A = api || null; return true; }
  function doTransfer(s, targetId) {
    var r = transfer(s, targetId);
    var msg = r.msg || (r.ok ? '전보 완료' : '전보할 수 없습니다');
    if (_A && _A.toast) { try { _A.toast(msg); } catch (e) {} }
    if (_A && _A.afterAction) { try { _A.afterAction(); } catch (e2) {} }
    return r;
  }
  function act(a, ds) {
    if (a !== 'pubcorpTransfer') return false;
    var s = (sim && sim.state) || (_A && _A.S ? _A.S() : null);
    if (!s) return true;
    var targetId = ds && ds.id;
    if (!targetId || ORDER.indexOf(targetId) < 0) return true;
    var curName = ''; try { curName = (L.JOB_MAP[s.player.job.id] || {}).name || ''; } catch (e0) {}
    var txt = '현재 ' + curName + ' → ' + INSTS[targetId].name + '로 전보합니다.\n직급 순서·근속·실적은 유지되며, 직급 권한 쿨다운은 초기화됩니다.\n전보 후에는 기관 카드·경영평가·고유 액션이 열립니다.';
    if (_A && _A.openModal) {
      try {
        _A.openModal({ type: 'confirm', title: '🔁 기관 전보 — ' + INSTS[targetId].name, text: txt, okLabel: '전보', onOk: function () { doTransfer(s, targetId); } });
        return true;
      } catch (e1) {}
    }
    doTransfer(s, targetId);
    return true;
  }

                                                                          
  if (sim.POWER_HANDLERS) {
    sim.POWER_HANDLERS.pubcorpHeat = function (s, pw0, target, hargs) {
      var d = 0;
      (Array.isArray(hargs) ? hargs : []).forEach(function (h) { if (h && h.k === 'pubcorpHeat') d += num(h.v, 0); });
      var hv = addHeat(s, d);
      return { label: '감사 리스크 ' + (d >= 0 ? '+' : '−') + Math.abs(d) + ' (현재 ' + hv + '/100)' };
    };
  }

                                                                             
  try {
    if (sim.dailyBus && sim.dailyBus.register) sim.dailyBus.register('pubcorpB214', 64, function (s, d) { try { return tick(s, d); } catch (e) { return null; } });
  } catch (eReg) {}

  var API = {
    v: 214, VERSION: 'B214-pubcorp-soc-1', INSTS: INSTS, ORDER: ORDER, GRADES: GRADES,
    POWERS: POWERS, powersOfInst: powersOfInst, gradeFor: gradeFor,
    ensure: ensure, ensureInst: ensureInst, curInstId: curInstId,
    scoreOf: scoreOf, evaluate: evaluate, audit: audit, tick: tick, transfer: transfer,
    addHeat: addHeat, heatOf: heatOf, panelHtml: panelHtml, act: act, attach: attach, wonW: wonW
  };
  sim.pubcorpSoc = API;
  root.RW_PUBCORP_SOC = API;
})(typeof window !== 'undefined' ? window : globalThis);
