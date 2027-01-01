                                                                                  
                                                                        
                                                                       
                                                                       
                                                             
                                                      
                                                                           
                                                                                 
                                                                            
                                                                             
                                                                                                        
                                                                             
   
(function(root){
'use strict';
var sim = root.RW_SIM; if (!sim) return;
if (sim.macroBurnB229 && sim.macroBurnB229.__v === 'B229-1.0.0') return;
var VERSION = 'B229-1.0.0';
var DAY = 1440;
var STATE_KEY = 'macroBurn';

                                                                         
function clamp(v, a, b){ v = +v; if (!isFinite(v)) v = a; return v < a ? a : (v > b ? b : v); }
function nz(v, d){ return (typeof v === 'number' && isFinite(v)) ? v : (d || 0); }
function r2(v){ return Math.round(v * 100) / 100; }
function r3(v){ return Math.round(v * 1000) / 1000; }
function numAdd(a, b){ var v = nz(a, 0) + nz(b, 0); if (!isFinite(v) || v < 0) v = Number.MAX_VALUE; return v; }
function esc(x){ return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function pad2(n){ n = +n || 0; return n < 10 ? '0' + n : '' + n; }
function h32(str){ var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function h01(str){ return (h32(str) % 100000) / 100000; }
function LIF(){ return (sim._int && sim._int.L) || root.RW_LIFE || {}; }
function won(v){
  try { if (sim.fmtWonX) return sim.fmtWonX(Math.round(+v || 0)); } catch (e0) {}
  var a = Math.abs(+v || 0); if (!isFinite(a)) return '-';
  if (a >= 1e16) return (Math.round(a / 1e16 * 10) / 10).toLocaleString('ko-KR') + '경원';
  if (a >= 1e12) return (Math.round(a / 1e12 * 10) / 10).toLocaleString('ko-KR') + '조원';
  if (a >= 1e8) return (Math.round(a / 1e8 * 10) / 10).toLocaleString('ko-KR') + '억원';
  if (a >= 1e4) return Math.round(a / 1e4).toLocaleString('ko-KR') + '만원';
  return Math.round(a).toLocaleString('ko-KR') + '원';
}

                                                                         
function macroOf(s){ return (s && s.living && s.living.macro) || {}; }
function baseOf(s){ var cr = s && s.econ && s.econ.currencyReform; var b = cr && cr.basePriceIndex; return (typeof b === 'number' && isFinite(b) && b > 1) ? b : 1; }
function piOf(s){ try { var v = sim.priceIndexOf ? sim.priceIndexOf(s) : (s && s.econ && s.econ.priceIndex); if (typeof v === 'number' && isFinite(v) && v > 0) return v; } catch (e0) {} return 1; }
function piRelOf(s){ return piOf(s) / baseOf(s); }
function inflOf(s){ return nz(macroOf(s).inflation, 2.4); }
function dtOf(s){ try { var d = sim.dt(s.clock); if (d && typeof d.y === 'number') return d; } catch (e0) {} return { y: 2026, m: 1, d: 1 }; }
function monthKeyOf(d){ return d.y + '-' + pad2(d.m); }
function quarterOf(d){ return d.y + '-Q' + (Math.floor((d.m - 1) / 3) + 1); }
function feed(s, txt, kind){ try { if (sim._int && sim._int.pushFeed) sim._int.pushFeed(s, txt, kind || 'info'); } catch (e0) {} }
function ledger(s, kind, label, amt, detail){ try { if (sim._int && sim._int.ledgerAdd) sim._int.ledgerAdd(s, kind, label, Math.round(amt), false, detail || null); } catch (e0) {} }
function news(s, o){ try { if (sim.pushNews) return sim.pushNews(s, o); } catch (e0) {} return null; }
function ownedRegionList(s){
  try { if (sim.ownedRegions){ var a = sim.ownedRegions(s); if (Array.isArray(a)) return a; } } catch (e0) {}
  try { var p = s && s.player; if (p && s.regions && s.regions[p.regionId]) return [s.regions[p.regionId]]; } catch (e1) {}
  return [];
}

                                                                        
var BANDS = [
  { key: 'bubble', lo: 0, hi: 35, name: '거품·과시 소비', icon: '🫧', color: '#FFB0B0', desc: '사치·과시 브랜드에 보너스(매출↑) · 물가 압력 ↑' },
  { key: 'balanced', lo: 36, hi: 64, name: '균형 시장', icon: '⚖️', color: '#82A8FF', desc: '과열도 냉각도 아닌 중립 분위기' },
  { key: 'virtuous', lo: 65, hi: 100, name: '건전·품격·환원 사회', icon: '🌱', color: '#4ADE80', desc: '기부·ESG·신뢰 브랜드 보너스, 사치·거품 브랜드 감점 · 물가 상승 둔화·디플레이션 압력 ↑' }
];
function bandOf(mood){ mood = clamp(nz(mood, 50), 0, 100); return mood <= 35 ? BANDS[0] : (mood <= 64 ? BANDS[1] : BANDS[2]); }

                                                                       
var PUB16 = [
  { id: 'nps', name: '국민연금공단', icon: '🛡️' },
  { id: 'nhis', name: '국민건강보험공단', icon: '🏥' },
  { id: 'kcomwel', name: '근로복지공단', icon: '🤝' },
  { id: 'public_corp', name: '주요 공기업', icon: '🏭' },
  { id: 'kepco', name: '한국전력공사', icon: '⚡' },
  { id: 'kwater', name: '한국수자원공사', icon: '💧' },
  { id: 'kogas', name: '한국가스공사', icon: '🔥' },
  { id: 'knoc', name: '한국석유공사', icon: '🛢️' },
  { id: 'ex', name: '한국도로공사', icon: '🛣️' },
  { id: 'lh', name: '한국토지주택공사', icon: '🏘️' },
  { id: 'korail', name: '한국철도공사', icon: '🚄' },
  { id: 'iiac', name: '인천국제공항공사', icon: '✈️' },
  { id: 'kdic', name: '예금보험공사', icon: '🏦' },
  { id: 'kamco', name: '한국자산관리공사', icon: '📦' },
  { id: 'hug', name: '주택도시보증공사', icon: '🏠' },
  { id: 'kdb', name: '한국산업은행', icon: '💼' }
];
var PUB_KIND = {
  recover: { name: '잉여금 환수', icon: '💰', verb: '국고 환수' },
  qt: { name: '통화 흡수(QT)', icon: '🧹', verb: '잉여 유동성 흡수' },
  bondburn: { name: '국채·잉여통화 소각', icon: '🔥', verb: '국채·잉여통화 영구 소각' },
  infra: { name: '공공 인프라 기증', icon: '🏗️', verb: '공공 인프라 기증' }
};

                                                                         
var GOALS = [
  { id: 'scholar', name: '장학 기부', icon: '🎓', desc: '인재 양성 장학금' },
  { id: 'research', name: '연구 기부', icon: '🔬', desc: '기초과학·의학 연구비' },
  { id: 'disaster', name: '재난 구호', icon: '🚨', desc: '재난·재해 긴급 구호' }
];
var AMT_TIERS = [1e7, 1e8, 1e10, 1e12];
var UI_AMT = 1e8;
var HONORS = [
  { min: 0, name: '평범한 시민', icon: '👤' },
  { min: 1e8, name: '작은 후원자', icon: '🌱' },
  { min: 1e11, name: '사회 환원가', icon: '🤝' },
  { min: 1e14, name: '선행의 귀감', icon: '🏅' },
  { min: 1e17, name: '화폐를 지킨 가문', icon: '👑' },
  { min: 1e20, name: '시대의 성인', icon: '🏛️' }
];

                                                                           
var K_DEFL = 0.5;                                        
var MAX_DEFL = 4.0;                          
var DEFL_MIN = -3.0;                                        
var DEFL_DECAY = 0.985;                  
var PRESS_UNIT = 1e13;                               
var PRESS_MAX = 12;                   

                                                                       
function zeroStats(){ return { corp: { donate: 0, burn: 0, buyback: 0 }, pub: { recover: 0, qt: 0, bondburn: 0, infra: 0 }, cb: { qt: 0, burn: 0 }, ai: { donate: 0, campaign: 0 }, player: { donate: 0, burn: 0, infra: 0, campaign: 0 } }; }
function zeroPlayer(){ return { donated: 0, burned: 0, infra: 0, campaign: 0, brandPts: 0, brandBuffUntil: 0, brandBuffPct: 0, taxTrust: 0, politicalTrust: 0, lastAt: 0, count: 0, leadMonths: 0 }; }
function ensure(s){
  if (!s || !s.player) return null;
  var st = s[STATE_KEY];
  if (!st || typeof st !== 'object') st = s[STATE_KEY] = { v: 1 };
  if (st.v !== 1) st.v = 1;
  if (typeof st.mood !== 'number' || !isFinite(st.mood)) st.mood = 50;
  st.mood = clamp(st.mood, 0, 100);
  if (typeof st.pressure !== 'number' || !isFinite(st.pressure) || st.pressure < 0) st.pressure = 0;
  if (st.pressure > PRESS_MAX) st.pressure = PRESS_MAX;
  if (typeof st.burnedTotal !== 'number' || !isFinite(st.burnedTotal) || st.burnedTotal < 0) st.burnedTotal = 0;
  if (typeof st.donatedTotal !== 'number' || !isFinite(st.donatedTotal) || st.donatedTotal < 0) st.donatedTotal = 0;
  if (typeof st.lastDayIdx !== 'number') st.lastDayIdx = -1;
  if (typeof st.lastYm !== 'string') st.lastYm = '';
  if (typeof st.lastQ !== 'string') st.lastQ = '';
  if (typeof st.deflNow !== 'number' || !isFinite(st.deflNow)) st.deflNow = 0;
  if (typeof st.deflDays !== 'number' || !isFinite(st.deflDays)) st.deflDays = 0;
  if (typeof st.tickN !== 'number') st.tickN = 0;
  if (typeof st.monthTickN !== 'number') st.monthTickN = 0;
  if (typeof st.quarterTickN !== 'number') st.quarterTickN = 0;
  if (!Array.isArray(st.news)) st.news = [];
  if (st.news.length > 40) st.news.length = 40;
  if (!Array.isArray(st.months)) st.months = [];
  if (st.months.length > 12) st.months.length = 12;
  if (!st.stats || typeof st.stats !== 'object') st.stats = zeroStats();
  var zs = zeroStats();
  Object.keys(zs).forEach(function(g){
    if (!st.stats[g] || typeof st.stats[g] !== 'object') st.stats[g] = zs[g];
    Object.keys(zs[g]).forEach(function(k){ if (typeof st.stats[g][k] !== 'number' || !isFinite(st.stats[g][k]) || st.stats[g][k] < 0) st.stats[g][k] = 0; });
  });
  if (!st.player || typeof st.player !== 'object') st.player = zeroPlayer();
  var zp = zeroPlayer();
  Object.keys(zp).forEach(function(k){ if (typeof st.player[k] !== 'number' || !isFinite(st.player[k])) st.player[k] = zp[k]; });
  if (!st.flags || typeof st.flags !== 'object') st.flags = {};
  return st;
}

                                                                           
function playerTotalOf(st){ var sp = st.stats.player; return numAdd(numAdd(nz(sp.donate), nz(sp.burn)), numAdd(nz(sp.infra), nz(sp.campaign))); }
function worldTotalOf(st){
  var S = st.stats;
  var a = numAdd(S.corp.donate, S.corp.burn), b = numAdd(S.corp.buyback, S.pub.recover), c = numAdd(S.pub.qt, S.pub.bondburn);
  var d = numAdd(S.pub.infra, S.cb.qt), e = numAdd(S.cb.burn, S.ai.donate), f = numAdd(S.ai.campaign, 0);
  return numAdd(numAdd(numAdd(a, b), numAdd(c, d)), numAdd(e, f));
}
function leadShareOf(st){ var p = playerTotalOf(st), w = worldTotalOf(st); var t = p + w; return t > 0 ? p / t : 0; }
function honorOf(s){
  var st = ensure(s); if (!st) return { idx: 0, name: HONORS[0].name, icon: HONORS[0].icon, score: 0, share: 0, lead: false };
  var p = playerTotalOf(st); var idx = 0;
  for (var i = 0; i < HONORS.length; i++) if (p >= HONORS[i].min) idx = i;
  var share = leadShareOf(st); var lead = p >= 1e10 && share >= 0.25;
  if (lead && idx < 4) idx = 4;                                                    
  return { idx: idx, name: HONORS[idx].name, icon: HONORS[idx].icon, score: p, share: share, lead: lead };
}

                                                                           
function newsPush(st, o){
  st.news.unshift({ at: o.at != null ? o.at : 0, y: o.y != null ? o.y : 0, m: o.m != null ? o.m : 0, who: o.who || 'world', kind: o.kind || 'info', amt: Math.round(nz(o.amt, 0)), text: String(o.text || '').slice(0, 200) });
  if (st.news.length > 40) st.news.length = 40;
}

                                                                         
function addPressure(st, amt, pi){
  amt = +amt || 0; if (!(amt > 0)) return 0;
  pi = (typeof pi === 'number' && isFinite(pi) && pi > 0) ? pi : 1;
  var add = amt / (PRESS_UNIT * pi);
  if (!isFinite(add) || add <= 0) return 0;
  st.pressure = Math.min(PRESS_MAX, nz(st.pressure, 0) + add);
  return add;
}
function heatOf(s){
  var infl = inflOf(s);
  var inflHeat = clamp((infl - 2.4) / 2.2, 0, 1);                                 
  var pxHeat = clamp((piRelOf(s) - 3.0) / 5.0, 0, 1);                                         
  var h = Math.max(inflHeat, pxHeat);
  try { if (macroOf(s).phase === 'overheat') h = Math.max(h, 0.35); } catch (e0) {}
  return clamp(h, 0, 1);
}

                                                                   
function dailyPressure(s, st){
  var m = macroOf(s);
  var e = null; try { e = sim.ensureEcon ? sim.ensureEcon(s) : (s.econ || null); } catch (e0) { e = s.econ || null; }
  var press = nz(st.pressure, 0);
  var deflDay = 0;
  var mood = clamp(nz(st.mood, 50), 0, 100);
  if (press > 1e-9){ deflDay += Math.min(MAX_DEFL, press * K_DEFL); press *= DEFL_DECAY; if (press < 1e-6) press = 0; st.pressure = press; }
  if (mood >= 65){ deflDay += 0.010 + (mood - 65) / 35 * 0.020; }
  if (mood <= 35){ deflDay -= 0.004 * (36 - mood) / 36; }
  /* [B267] B229 단위 버그 수정 — 이 값은 연율 인플레에서 빼는 %p인데 매일 그대로 차감돼
     42년 중 41년이 디플레이션(-3% 고정)으로 뒤집혔다. 하루 몫은 월 1회 상당(/30.44)만 반영하고,
     철학적 분위기 둔화만으로 장기 마이너스에 고착되지 않도록 하한(0.2%↑)을 지킨다. */
  var deflDayClamped = clamp(deflDay, -0.5, MAX_DEFL);
  var defl = deflDayClamped / 30.44;
  if (Math.abs(defl) > 1e-12 && m && typeof m === 'object'){
    var inf = nz(m.inflation, 2.4);
    var infFloorB267 = 0.2;
    try { var R267 = sim.econRules ? sim.econRules() : null; if (R267 && typeof R267.inflMin === 'number' && isFinite(R267.inflMin)) infFloorB267 = Math.max(0.2, R267.inflMin); } catch (eR267) {}
    inf = r2(clamp(inf - defl, Math.max(infFloorB267, DEFL_MIN), 5.0));
    if (isFinite(inf)) m.inflation = inf;
    st.deflNow = r2(Math.max(0, deflDayClamped));
    st.deflDays = (inf < 0) ? (nz(st.deflDays, 0) + 1) : 0;
  } else if (st.deflNow !== 0) st.deflNow = 0;
                                                  
  if (e && typeof e === 'object'){
    var base = baseOf(s), floor = 0.5 * base, cap = 10.0 * base;
    if (typeof e.priceIndex !== 'number' || !isFinite(e.priceIndex) || e.priceIndex <= 0) e.priceIndex = base;
    if (e.priceIndex < floor) e.priceIndex = floor;
    if (e.priceIndex > cap) e.priceIndex = cap;
  }
}

                                                                           
function takeCash(p, amt){
  amt = Math.floor(+amt || 0);
  var cash = nz(p && p.cash, 0);
  if (!(amt > 0) || !(cash > 0)) return { taken: 0, delta: 0 };
  var take = Math.min(amt, cash);
  if (!isFinite(take) || take <= 0) return { taken: 0, delta: 0 };
  var before = p.cash;
  try { if (typeof sim.cashDelta === 'function') sim.cashDelta(p, -take); else p.cash = before - take; } catch (e0) { p.cash = before - take; }
  if (typeof p.cash !== 'number' || !isFinite(p.cash) || p.cash < 0) p.cash = 0;
  if (p.cash > before) p.cash = before;               
  var delta = before - p.cash;
  return { taken: take, delta: delta > 0 ? delta : 0 };
}
function amtTier(amt){ return clamp(Math.floor(Math.log10(Math.max(1, +amt || 1))) - 6, 0, 14); }

                                                                  
                                                                       
function bumpBrand(E, s, b, dd){
  if (!E || typeof E.setIndices !== 'function' || typeof E.brandOf !== 'function') return null;
  var br = E.brandOf(s, b); if (!br) return null;
  var patch = {};
  if (dd.aware) patch.aware = clamp(nz(br.aware, 25) + dd.aware, 0, 100);
  if (dd.favor) patch.favor = clamp(nz(br.favor, 50) + dd.favor, 0, 100);
  if (dd.loyalty) patch.loyalty = clamp(nz(br.loyalty, 35) + dd.loyalty, 0, 100);
  if (dd.hype) patch.hype = clamp(nz(br.hype, 0) + dd.hype, 0, 100);
  if (!Object.keys(patch).length) return br;
  E.setIndices(s, b.uid, patch);
  var br2 = E.brandOf(s, b) || br;
  if (typeof E.applyBrandBoost === 'function') { try { E.applyBrandBoost(s, b, br2); } catch (eAb) {} }
  return br2;
}
function brandBoost(s, st, kind, tier){
  var out = { bizN: 0, pts: 0, scoreDelta: 0, buffPct: 0 };
  var p = s.player; var list = Array.isArray(p.businesses) ? p.businesses : [];
  var E = sim.brand9B84 || root.RW_BRAND9_B84 || null;
  var pts = clamp(Math.ceil((tier + 1) * 0.5), 1, 8);
  var dd = { favor: pts, loyalty: Math.max(1, Math.round(pts * 0.7)), aware: Math.max(1, Math.round(pts * 0.5)) };
  if (E && typeof E.setIndices === 'function'){
    for (var i = 0; i < list.length; i++){
      var b = list[i]; if (!b || b.seized) continue;
      var bt = (LIF().BIZ_MAP || {})[b.typeId] || null;
      if (bt && bt.adult && !(s.settings && false)) continue;
      try {
        var br0 = E.brandOf ? E.brandOf(s, b) : null; var sc0 = br0 ? nz(br0.score, 0) : 0;
        var br1 = bumpBrand(E, s, b, dd);
        out.bizN++; out.scoreDelta += (br1 ? nz(br1.score, 0) : 0) - sc0;
      } catch (eB) {}
    }
  }
  out.pts = out.bizN > 0 ? pts : 0;
  out.buffPct = clamp(0.005 + 0.004 * tier, 0.005, 0.05);
  st.player.brandPts = numAdd(st.player.brandPts || 0, out.pts);
  st.player.brandBuffUntil = Math.max(nz(st.player.brandBuffUntil, 0), (s.clock || 0) + 30 * DAY);
  st.player.brandBuffPct = Math.max(nz(st.player.brandBuffPct, 0), out.buffPct);
  return out;
}
function trustBoost(s, p, st, kind, tier){
  var polAdd = clamp(Math.round(1 + tier * 0.4), 1, 8);
  var intAdd = clamp(Math.round(1 + tier * 0.3), 1, 6);
  var taxCut = clamp(1 + Math.floor(tier / 2), 1, 8);
  st.player.politicalTrust = clamp(nz(st.player.politicalTrust, 0) + polAdd, 0, 100);
  st.player.taxTrust = clamp(nz(st.player.taxTrust, 0) + polAdd, 0, 100);
  try { p.integrity = clamp(nz(p.integrity, 100) + intAdd, 0, 100); } catch (e0) {}
  try { if (p.stats) p.stats.politics = clamp(nz(p.stats.politics, 0) + polAdd * 0.5, 0, 100); } catch (e1) {}
  try { if (p.tax) p.tax.risk = Math.max(0, nz(p.tax.risk, 0) - taxCut); } catch (e2) {}
  return { pol: polAdd, integrity: intAdd, taxRiskCut: taxCut };
}

                                                                
function corpTick(s, st, dt, ym, heat, moodV, pi){
  var agg = { donate: 0, burn: 0, buyback: 0, n: 0 };
  var list = Array.isArray(s.aiConglomerates) ? s.aiConglomerates : [];
  var top = null;
  for (var i = 0; i < list.length; i++){
    var c = list[i]; if (!c) continue;
    var cash = nz(c.cash, 0); if (!(cash > 0)) continue;
    var liq = clamp(cash / 2e12, 0.5, 3);
    var rate = (0.0008 + 0.012 * Math.pow(moodV, 1.6) + 0.016 * heat) * liq;            
    var amt = Math.floor(cash * rate);
    if (!(amt > 10000)) continue;
    var dShare = clamp(0.60 - 0.25 * heat, 0.30, 0.75);
    var bShare = clamp(0.15 + 0.15 * moodV, 0.15, 0.35);
    var donate = Math.floor(amt * dShare), buyback = Math.floor(amt * bShare), burn = Math.max(0, amt - donate - buyback);
    var after = cash - amt; if (!isFinite(after) || after < 0) after = 0;
    c.cash = after;
    agg.donate += donate; agg.burn += burn; agg.buyback += buyback; agg.n++;
    if (!top || amt > top.amt) top = { amt: amt, name: c.name || c.id || '대기업' };
  }
  if (agg.n > 0){
    var txt = '🏢 대기업 ' + agg.n + '곳 자율 환원 — 사회 기부 ' + won(agg.donate) + ' · 잉여현금 소각 ' + won(agg.burn) + ' · 자사주 소각 ' + won(agg.buyback) + (top ? ' (최대 ' + top.name + ' ' + won(top.amt) + ')' : '');
    newsPush(st, { at: s.clock, y: dt.y, m: dt.m, who: 'corp', kind: 'corp', amt: agg.donate + agg.burn + agg.buyback, text: txt });
  }
  st.stats.corp.donate = numAdd(st.stats.corp.donate, agg.donate);
  st.stats.corp.burn = numAdd(st.stats.corp.burn, agg.burn);
  st.stats.corp.buyback = numAdd(st.stats.corp.buyback, agg.buyback);
  st.donatedTotal = numAdd(st.donatedTotal, agg.donate);
  st.burnedTotal = numAdd(st.burnedTotal, agg.burn + agg.buyback);
  addPressure(st, agg.burn + agg.buyback, pi);
  agg.top = top;
  return agg;
}

                                                                 
function aiTick(s, st, dt, ym, heat, moodV){
  var agg = { donate: 0, campaign: 0, n: 0 };
  var fs = s.factions || {};
  Object.keys(fs).forEach(function(fid){
    var f = fs[fid]; if (!f) return;
    var cash = nz(f.cash, 0); if (!(cash > 0)) return;
    var name = (f.org && f.org.name) || f.name || fid;
    var rate = 0.0005 + 0.006 * moodV * moodV + 0.004 * heat;
    var amt = Math.floor(cash * rate); if (!(amt > 10000)) return;
    var camp = Math.floor(amt * clamp(0.20 + 0.40 * moodV, 0.20, 0.60));
    var don = Math.max(0, amt - camp);
    var after = cash - amt; if (!isFinite(after) || after < 0) after = 0;
    f.cash = after;
    agg.donate += don; agg.campaign += camp; agg.n++;
  });
  if (agg.n > 0) newsPush(st, { at: s.clock, y: dt.y, m: dt.m, who: 'ai', kind: 'ai', amt: agg.donate + agg.campaign, text: '🤖 AI 세력 ' + agg.n + '곳 — 사회 기부 ' + won(agg.donate) + ' · 건전·품격 캠페인 ' + won(agg.campaign) });
  st.stats.ai.donate = numAdd(st.stats.ai.donate, agg.donate);
  st.stats.ai.campaign = numAdd(st.stats.ai.campaign, agg.campaign);
  st.donatedTotal = numAdd(st.donatedTotal, agg.donate + agg.campaign);
  return agg;
}

                                                        
function isLuxuryBiz(s, b, bt){
  if (!bt) return false;
  try { var t = (bt.tiers && b && b.tier != null) ? bt.tiers[b.tier] : null; if (t && t.vip) return true; } catch (e0) {}
  if (bt.cat === '경매·미술' || bt.id === 'secondhand') return true;
  try { var st = s.brand9B84; var br = st && st.brands && st.brands[b.uid]; if (br && br.grade >= 6) return true; } catch (e1) {}
  return false;
}
function moodBrandTick(s, st, bandKey){
  var p = s.player; var list = Array.isArray(p.businesses) ? p.businesses : [];
  if (!list.length) return 0;
  var E = sim.brand9B84 || root.RW_BRAND9_B84 || null; if (!E || typeof E.setIndices !== 'function') return 0;
  var n = 0;
  for (var i = 0; i < list.length; i++){
    var b = list[i]; if (!b || b.seized) continue;
    var bt = (LIF().BIZ_MAP || {})[b.typeId] || null; if (!bt) continue;
    if (bt.adult && !(s.settings && false)) continue;
    var lux = isLuxuryBiz(s, b, bt);
    try {
      if (bandKey === 'virtuous'){
        if (lux) { bumpBrand(E, s, b, { favor: -1, loyalty: -1, hype: -2 }); n++; }
        else if (bumpBrand(E, s, b, { favor: 1, loyalty: 1 })) n++;
      } else if (bandKey === 'bubble'){
        if (lux) { bumpBrand(E, s, b, { favor: 1, hype: 2 }); n++; }
      }
    } catch (e2) {}
  }
  return n;
}

                                                                            
function monthlyTick(s, st, dt, ym){
  var heat = heatOf(s); var moodV = clamp(st.mood, 0, 100) / 100; var pi = piOf(s);
  var band0 = bandOf(st.mood);
  var rec = { ym: ym, y: dt.y, m: dt.m, at: s.clock, mood0: r2(st.mood), heat: r2(heat), corp: null, ai: null, player: 0, moodAdd: 0 };

  var c = corpTick(s, st, dt, ym, heat, moodV, pi); rec.corp = { donate: c.donate, burn: c.burn, buyback: c.buyback, n: c.n };
  var a = aiTick(s, st, dt, ym, heat, moodV); rec.ai = { donate: a.donate, campaign: a.campaign, n: a.n };

                                     
  var pNow = playerTotalOf(st); var pPrev = nz(st._pPrev, 0);
  var pMonth = pNow > pPrev ? (pNow - pPrev) : 0; st._pPrev = pNow; rec.player = pMonth;

                             
  var world = c.donate + c.burn + c.buyback + a.donate + a.campaign;
  var moodAdd = 0.20 + 120 * (world / PRESS_UNIT) + Math.min(20, 150 * (pMonth / PRESS_UNIT)) - 6.0 * heat + (50 - st.mood) * 0.10;
  if (!isFinite(moodAdd)) moodAdd = 0;
  var moodNew = clamp(st.mood + moodAdd, 0, 100);
  st.mood = moodNew;
  rec.moodAdd = r2(moodAdd); rec.mood1 = r2(moodNew);
  var band1 = bandOf(moodNew);

                     
  try { rec.brandMoodN = moodBrandTick(s, st, band1.key); } catch (eBm) {}

                                  
  var mTotal = world + pMonth;
  var leadPct = mTotal > 0 ? pMonth / mTotal : 0;
  rec.leadPct = r3(leadPct);
  if (pMonth > 0 && leadPct >= 0.25){
    st.player.leadMonths = (st.player.leadMonths || 0) + 1;
    st.mood = clamp(st.mood + 2.0, 0, 100);
    rec.leadBonus = true;
    newsPush(st, { at: s.clock, y: dt.y, m: dt.m, who: 'player', kind: 'lead', amt: pMonth, text: '👑 선도 환원 — 이달 세상 환원의 ' + Math.round(leadPct * 100) + '%를 내가 이끌었다 (' + won(pMonth) + ') · 분위기 +2' });
  } else rec.leadBonus = false;

                            
  try {
    var ctot = c.donate + c.burn + c.buyback, atot = a.donate + a.campaign;
    var head = '자율 환원의 달 — 기업 ' + won(ctot) + ' · AI 세력 ' + won(atot) + ' · 사회 분위기 ' + Math.round(st.mood) + '점(' + band1.name + ')';
    news(s, { tag: '[환원]', cat: 'macro', kind: band1.key === 'virtuous' ? 'good' : 'info', headline: head,
      body: '대기업 사회 기부 ' + won(c.donate) + ' · 잉여현금 소각 ' + won(c.burn) + ' · 자사주 소각 ' + won(c.buyback) + '. 누적 소각 ' + won(st.burnedTotal) + ' · 통화 흡수 압력 ' + r2(st.pressure) + ' · 물가 ' + inflOf(s).toFixed(1) + '%' });
  } catch (eN) {}

  st.months.unshift(rec); if (st.months.length > 12) st.months.length = 12;
  st.lastYm = ym; st.monthTickN = nz(st.monthTickN, 0) + 1;
  return rec;
}

                                                                      
function applyInfraGift(s, amt, inst, tagKey){
  var out = { rid: null, supportAdd: 0, priceMult: null, dev: null, regionName: '' };
  var list = ownedRegionList(s);
  var rid = null;
  if (list.length){
    var pick = list[h32(String(tagKey || inst.id || 'x')) % list.length];
    rid = (pick && pick.id) || null;
    if (!rid && list[0] && typeof list[0] === 'string') rid = list[0];
  }
  if (!rid) rid = (s.player && s.player.regionId) || null;
  if (!rid) return out;
  var rs = s.regions && s.regions[rid]; if (!rs) return out;
  var sAdd = clamp(Math.round(1 + Math.min(4, amtTier(amt) * 0.4)), 1, 5);
  var pm = 1 + clamp(0.004 + 0.002 * amtTier(amt), 0.004, 0.03);
  var dm = 1 + clamp(0.002 + 0.001 * amtTier(amt), 0.002, 0.015);
  rs.support = clamp(nz(rs.support, 0) + sAdd, 0, 100);
  rs.priceMult = Math.min(2.5, r3(nz(rs.priceMult, 1) * pm));
  rs.incomeMult = Math.min(2.5, r3(nz(rs.incomeMult, 1) * dm));
  rs.dev = clamp(nz(rs.dev, 0) + 1, 0, 20);
  out.rid = rid; out.supportAdd = sAdd; out.priceMult = rs.priceMult; out.dev = rs.dev;
  try { var W0 = (sim._int && sim._int.W) || root.RW_WORLD || {}; out.regionName = (W0.REGIONS && W0.REGIONS[rid] && W0.REGIONS[rid].name) || rid; } catch (e) { out.regionName = rid; }
  return out;
}

                                                                 
function quarterlyTick(s, st, dt, qk){
  var heat = heatOf(s); var pi = piOf(s); var moodV = clamp(st.mood, 0, 100) / 100;
  var rec = { qk: qk, at: s.clock, y: dt.y, m: dt.m, heat: r2(heat), cb: { qt: 0 }, pub: { recover: 0, qt: 0, bondburn: 0, infra: 0, n: 0 }, mood0: r2(st.mood) };

                                                                 
  var cbQt = (heat < 0.10) ? 1.5e12 : (4e12 + 2.8e13 * heat);
  cbQt *= (0.9 + 0.2 * h01('cb|' + qk));
  if (st.mood >= 65) cbQt += 2e12 * (st.mood - 64) / 36;                      
  cbQt = Math.round(cbQt * pi);
  if (cbQt > 0){
    st.stats.cb.qt = numAdd(st.stats.cb.qt, cbQt);
    st.burnedTotal = numAdd(st.burnedTotal, cbQt);
    addPressure(st, cbQt, pi);
    rec.cb.qt = cbQt;
    newsPush(st, { at: s.clock, y: dt.y, m: dt.m, who: 'cb', kind: 'qt', amt: cbQt,
      text: '🏛️ 한국은행 — 통화 흡수(QT) · 국채 소각 ' + won(cbQt) + (heat >= 0.5 ? ' (물가 과열 대응)' : ' (완만한 흡수)') });
  }

                    
  for (var i = 0; i < PUB16.length; i++){
    var inst = PUB16[i];
    var roll = h01(inst.id + '|' + qk + '|act');
    var actP = 0.30 + 0.70 * heat;
    if (roll >= actP) continue;
    var mag = (0.35 + 1.65 * heat) * (0.7 + 0.6 * h01(inst.id + '|' + qk + '|mag'));
    var amt = Math.round(5e11 * mag * pi);                      
    if (!(amt > 0)) continue;
    var kk = h01(inst.id + '|' + qk + '|kind');
    var kind = kk < 0.22 ? 'recover' : (kk < 0.52 ? 'qt' : (kk < 0.78 ? 'bondburn' : 'infra'));
    if (kind === 'infra'){
      var g = applyInfraGift(s, amt, inst, inst.id + '|' + qk);
      rec.pub.infra += amt; st.stats.pub.infra = numAdd(st.stats.pub.infra, amt); st.donatedTotal = numAdd(st.donatedTotal, amt); rec.pub.n++;
      newsPush(st, { at: s.clock, y: dt.y, m: dt.m, who: 'pub', kind: 'infra', amt: amt,
        text: PUB_KIND.infra.icon + ' ' + inst.name + ' — 공공 인프라 기증 ' + won(amt) + (g.regionName ? ' · ' + g.regionName + ' 지지율 +' + g.supportAdd + ' · 지가 ×' + g.priceMult : '') });
    } else {
      rec.pub[kind] += amt; st.stats.pub[kind] = numAdd(st.stats.pub[kind], amt); st.burnedTotal = numAdd(st.burnedTotal, amt); addPressure(st, amt, pi); rec.pub.n++;
      newsPush(st, { at: s.clock, y: dt.y, m: dt.m, who: 'pub', kind: kind, amt: amt,
        text: PUB_KIND[kind].icon + ' ' + inst.name + ' — ' + PUB_KIND[kind].verb + ' ' + won(amt) });
    }
  }

                 
  var qTot = rec.cb.qt + rec.pub.recover + rec.pub.qt + rec.pub.bondburn + rec.pub.infra;
  var qm = 0.3 + 2.0 * clamp(qTot / PRESS_UNIT / 8, 0, 1) - 1.2 * heat;
  st.mood = clamp(st.mood + qm, 0, 100);
  rec.moodAdd = r2(qm); rec.mood1 = r2(st.mood);

               
  try {
    var pubTot = rec.pub.recover + rec.pub.qt + rec.pub.bondburn + rec.pub.infra;
    var hq = '분기 통화 흡수·환원 — 중앙은행 QT ' + won(rec.cb.qt) + ' · 공기업·공공기관 16종 ' + rec.pub.n + '곳 ' + won(pubTot) + (heat >= 0.5 ? ' · 물가 과열 대응' : '');
    news(s, { tag: '[통화]', cat: 'macro', kind: heat >= 0.5 ? 'good' : 'info', headline: hq,
      body: '잉여금 환수 ' + won(rec.pub.recover) + ' · 통화 흡수(QT) ' + won(rec.pub.qt) + ' · 국채·잉여통화 소각 ' + won(rec.pub.bondburn) + ' · 공공 인프라 기증 ' + won(rec.pub.infra) + '. 누적 소각 ' + won(st.burnedTotal) + ' · 물가상승률 ' + inflOf(s).toFixed(1) + '%' });
  } catch (eQn) {}

  st.lastQ = qk; st.quarterTickN = nz(st.quarterTickN, 0) + 1;
  return rec;
}

                                                                            
function busTick(s, d){
  var st = ensure(s); if (!st) return null;
  if (st.flags && st.flags.paused) return null;                   
  var dt = (d && typeof d.y === 'number' && typeof d.m === 'number') ? d : dtOf(s);
  var dayIdx = Math.floor(nz(s.clock, 0) / DAY);
  if (st.lastDayIdx === dayIdx) return { skipped: true };
  st.lastDayIdx = dayIdx; st.tickN = nz(st.tickN, 0) + 1;

  dailyPressure(s, st);

  var ym = monthKeyOf(dt);
  if (st.lastYm !== ym) monthlyTick(s, st, dt, ym);
  var qk = quarterOf(dt);
  if (st.lastQ !== qk) quarterlyTick(s, st, dt, qk);
  return { day: dayIdx, ym: ym, qk: qk };
}

                                                                       
function fail(msg){ return { ok: false, msg: msg }; }
function okObj(o){ o = o || {}; o.ok = true; return o; }
function goalOf(id){ for (var i = 0; i < GOALS.length; i++) if (GOALS[i].id === id) return GOALS[i]; return GOALS[0]; }

function act(s, kind, opts){
  opts = opts || {};
  s = s || sim.state;
  var st = ensure(s); if (!st) return fail('게임 상태를 불러올 수 없습니다');
  var p = s.player; if (!p) return fail('플레이어 정보가 없습니다');
  if (p.alive === false) return fail('생존한 상태에서만 참여할 수 있습니다');
  if (st.flags && st.flags.paused) return fail('지금은 거시 환원 틱이 멈춰 있습니다');
  if (['donate', 'infra', 'burn', 'campaign'].indexOf(kind) < 0) return fail('알 수 없는 환원 방식입니다');

  var amt = Math.floor(+opts.amt || 0);
  if (!(amt > 0)) amt = UI_AMT;
  var cashNow = nz(p.cash, 0);
  if (!(cashNow > 0) || amt > cashNow) return fail('현금이 부족합니다 (선택 ' + won(amt) + ' · 보유 ' + won(cashNow) + ')');
  var rec = takeCash(p, amt);
  if (!(rec.taken > 0)) return fail('현금이 부족합니다 (선택 ' + won(amt) + ' · 보유 ' + won(nz(p.cash, 0)) + ')');

  var tier = amtTier(rec.taken);
  var pi = piOf(s);
  var moodGain = 0, moodBefore = st.mood;
  var label = '', newsText = '', goalId = opts.goal || 'scholar';
  var out = { kind: kind, amt: rec.taken, cashDelta: -(rec.taken), cashBefore: null, earnedBefore: nz(p.lifetime && p.lifetime.earned, 0) };
  out.cashBefore = nz(p.cash, 0) + rec.delta;

  if (kind === 'donate'){
    var G = goalOf(goalId); goalId = G.id;
    st.stats.player.donate = numAdd(st.stats.player.donate, rec.taken);
    st.player.donated = numAdd(st.player.donated, rec.taken);
    st.donatedTotal = numAdd(st.donatedTotal, rec.taken);
    moodGain = 0.5 + tier * 0.5;
    label = G.name + ' — ' + G.desc;
    newsText = G.icon + ' 나 — ' + G.name + ' ' + won(rec.taken);
    out.goal = G.id;
  } else if (kind === 'infra'){
    st.stats.player.infra = numAdd(st.stats.player.infra, rec.taken);
    st.player.infra = numAdd(st.player.infra, rec.taken);
    st.donatedTotal = numAdd(st.donatedTotal, rec.taken);
    moodGain = 0.6 + tier * 0.5;
    label = '공공 인프라 기증';
    newsText = '🏗 나 — 공공 인프라 기증 ' + won(rec.taken);
  } else if (kind === 'burn'){
    st.stats.player.burn = numAdd(st.stats.player.burn, rec.taken);
    st.player.burned = numAdd(st.player.burned, rec.taken);
    st.burnedTotal = numAdd(st.burnedTotal, rec.taken);
    addPressure(st, rec.taken, pi);
    moodGain = 0.7 + tier * 0.6;
    label = '화폐 안정 기금 — 영구 소각';
    newsText = '🔥 나 — 화폐 안정 기금 영구 소각 ' + won(rec.taken);
  } else if (kind === 'campaign'){
    st.stats.player.campaign = numAdd(st.stats.player.campaign, rec.taken);
    st.player.campaign = numAdd(st.player.campaign, rec.taken);
    st.donatedTotal = numAdd(st.donatedTotal, rec.taken);
    moodGain = 1.0 + tier * 0.8;
    label = '건전·품격 캠페인';
    newsText = '📣 나 — 건전·품격 캠페인 ' + won(rec.taken);
  }

                                                 
  try { if (p.lifetime) p.lifetime.spent = numAdd(nz(p.lifetime.spent, 0), rec.taken); } catch (e0) {}
  try { ledger(s, '환원', label + ' (' + won(rec.taken) + ')', -rec.taken, [{ k: '환원', t: label, a: -rec.taken }]); } catch (e1) {}

          
  moodGain = r2(moodGain);
  st.mood = clamp(st.mood + moodGain, 0, 100);
  var br = brandBoost(s, st, kind, tier);
  var tr = trustBoost(s, p, st, kind, tier);
  var infraEff = null;
  if (kind === 'infra'){
    try { infraEff = applyInfraGift(s, rec.taken, { id: 'me' }, 'me|' + (s.clock || 0)); } catch (eIe) { infraEff = null; }
  }
  st.player.count = nz(st.player.count, 0) + 1;
  st.player.lastAt = s.clock || 0;

  var honor = honorOf(s);
  out.moodBefore = r2(moodBefore); out.mood = r2(st.mood); out.moodGain = moodGain;
  out.brand = br; out.trust = tr; out.infra = infraEff; out.honor = honor;
  out.cash = p.cash; out.earned = nz(p.lifetime && p.lifetime.earned, 0);
  out.cashDelta = rec.delta > 0 ? -rec.delta : 0;

  var extra = '';
  if (br.bizN > 0) extra += ' · 브랜드 신뢰 +' + br.pts + '점(사업체 ' + br.bizN + '곳)';
  extra += ' · 정치 신뢰 +' + tr.pol + ' · 분위기 +' + moodGain;
  if (infraEff && infraEff.rid) extra += ' · ' + (infraEff.regionName || infraEff.rid) + ' 지지율 +' + infraEff.supportAdd + ' · 지가 ×' + infraEff.priceMult;
  if (honor.lead) extra += ' · 명예 ' + honor.icon + ' ' + honor.name;

  newsPush(st, { at: s.clock, y: dtOf(s).y, m: dtOf(s).m, who: 'player', kind: kind, amt: rec.taken, text: newsText + extra });
  try { news(s, { tag: '[환원]', cat: 'macro', byPlayer: true, kind: 'good', headline: newsText, body: label + ' ' + won(rec.taken) + ' — 사회 분위기 ' + Math.round(st.mood) + '점(' + bandOf(st.mood).name + ')' + extra }); } catch (eN) {}
  try { feed(s, '🌱 ' + newsText + extra, 'good'); } catch (eF) {}

  out.msg = '🌱 ' + label + ' ' + won(rec.taken) + extra;
  return okObj(out);
}

                                                                             
function summary(s){
  var st = ensure(s); if (!st) return null;
  var band = bandOf(st.mood);
  var S = st.stats;
  var corpD = nz(S.corp.donate), corpB = numAdd(nz(S.corp.burn), nz(S.corp.buyback));
  var pubD = nz(S.pub.infra), pubB = numAdd(numAdd(nz(S.pub.recover), nz(S.pub.qt)), numAdd(nz(S.pub.bondburn), numAdd(nz(S.cb.qt), nz(S.cb.burn))));
  var aiD = numAdd(nz(S.ai.donate), nz(S.ai.campaign));
  var meD = numAdd(numAdd(nz(S.player.donate), nz(S.player.infra)), nz(S.player.campaign)), meB = nz(S.player.burn);
  var grand = numAdd(numAdd(corpD, corpB), numAdd(numAdd(pubD, pubB), numAdd(aiD, numAdd(meD, meB))));
  function row(name, icon, d, b){ var t = numAdd(d, b); return { name: name, icon: icon, donate: d, burn: b, total: t, share: grand > 0 ? t / grand : 0 }; }
  return {
    mood: r2(st.mood), moodInt: Math.round(st.mood), band: band,
    pressure: r3(st.pressure), deflNow: r2(st.deflNow), deflDays: nz(st.deflDays, 0),
    pi: r3(piOf(s)), piRel: r3(piRelOf(s)), inflation: r2(inflOf(s)), heat: r3(heatOf(s)),
    burnedTotal: st.burnedTotal, donatedTotal: st.donatedTotal, grand: grand,
    rows: { corp: row('기업', '🏢', corpD, corpB), pub: row('공공·중앙은행', '🏛️', pubD, pubB), ai: row('AI 세력', '🤖', aiD, 0), me: row('나', '🙋', meD, meB) },
    honor: honorOf(s), player: st.player,
    news: st.news.slice(0, 5), months: st.months.slice(0, 4), stats: st.stats,
    lastYm: st.lastYm, lastQ: st.lastQ, monthTickN: nz(st.monthTickN, 0), quarterTickN: nz(st.quarterTickN, 0)
  };
}
function summaryText(s){
  var st = ensure(s); if (!st) return '';
  var b = bandOf(st.mood);
  return b.icon + ' ' + b.name + ' ' + Math.round(st.mood) + ' · 소각 ' + won(st.burnedTotal) + ' · 물가 ×' + piOf(s).toFixed(2);
}

                                                                         
function revMult(s, b, bt){
  var st = s && s[STATE_KEY]; if (!st) return 1;
  var mood = clamp(nz(st.mood, 50), 0, 100);
  var lux = isLuxuryBiz(s, b, bt);
  var m = 1;
  if (mood <= 35){
    m = lux ? (1 + clamp((35 - mood) * 0.0008 + 0.012, 0, 0.05)) : 1.002;
  } else if (mood >= 65){
    m = lux ? (1 - clamp(0.02 + (mood - 65) * 0.0012, 0, 0.06)) : (1 + clamp(0.008 + (mood - 65) * 0.0008, 0, 0.04));
  } else {
    m = lux ? 1.005 : 1.003;
  }
  if (st.player && nz(st.player.brandBuffUntil, 0) > nz(s.clock, 0)) m *= 1 + clamp(nz(st.player.brandBuffPct, 0), 0, 0.06);
  return clamp(m, 0.90, 1.15);
}

                                                                          
var host = null;
function attach(h){ host = h || host; injectStyle(); return true; }
function injectStyle(){
  try {
    if (typeof document === 'undefined' || !document.head) return;
    if (document.getElementById('mb229-style')) return;
    var css = ''.concat(
      ".mbx-card{border:1px solid rgba(74,222,128,.30);border-radius:14px;padding:10px 10px 9px;margin-top:10px;background:linear-gradient(180deg,rgba(74,222,128,.09),rgba(255,255,255,.015));min-width:0;overflow-x:hidden;}\n",
      ".mbx-card h3{word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-sub{font-size:11px;line-height:1.45;color:var(--quiet);word-break:keep-all;overflow-wrap:anywhere;margin:2px 0 6px;}\n",
      ".mbx-gauge{padding:8px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.10);min-width:0;}\n",
      ".mbx-gtop{display:flex;align-items:baseline;justify-content:space-between;gap:6px;min-width:0;}\n",
      ".mbx-gname{font-size:12.5px;font-weight:800;line-height:1.3;word-break:keep-all;overflow-wrap:anywhere;min-width:0;}\n",
      ".mbx-gval{flex:0 0 auto;font-size:15px;font-weight:800;white-space:nowrap;}\n",
      ".mbx-gval small{font-size:10px;font-weight:600;color:var(--quiet);}\n",
      ".mbx-bar{height:8px;border-radius:999px;background:rgba(255,255,255,.10);overflow:hidden;margin-top:5px;}\n",
      ".mbx-bar i{display:block;height:100%;border-radius:999px;}\n",
      ".mbx-gscale{display:flex;justify-content:space-between;gap:4px;margin-top:4px;font-size:9px;line-height:1.25;color:var(--faint);word-break:keep-all;}\n",
      ".mbx-gdesc{margin-top:4px;font-size:10.5px;line-height:1.4;color:var(--quiet);word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-kv{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.06);min-width:0;}\n",
      ".mbx-kv .k{flex:1 1 0;min-width:0;font-size:10.5px;line-height:1.35;color:var(--quiet);word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-kv .v{flex:0 1 auto;min-width:0;text-align:right;font-size:11px;line-height:1.35;font-weight:700;word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-sec-t{margin:9px 0 4px;font-size:11px;font-weight:800;color:var(--text);word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-stack{display:flex;height:8px;border-radius:999px;overflow:hidden;background:rgba(255,255,255,.08);}\n",
      ".mbx-stack i{display:block;height:100%;}\n",
      ".mbx-row{display:flex;justify-content:space-between;align-items:baseline;gap:6px;padding:3px 0;min-width:0;}\n",
      ".mbx-rn{flex:0 0 auto;font-size:10.5px;line-height:1.35;color:var(--quiet);white-space:nowrap;}\n",
      ".mbx-rv{flex:1 1 0;min-width:0;text-align:right;font-size:10.5px;line-height:1.35;font-weight:700;word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-news{display:flex;gap:6px;align-items:flex-start;padding:4px 0;border-bottom:1px dashed rgba(255,255,255,.07);min-width:0;}\n",
      ".mbx-nd{flex:0 0 auto;font-size:9.5px;line-height:1.4;color:var(--faint);white-space:nowrap;}\n",
      ".mbx-nt{flex:1 1 0;min-width:0;font-size:10.5px;line-height:1.4;color:var(--quiet);word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-empty{margin-top:4px;font-size:10.5px;line-height:1.4;color:var(--faint);word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-amt{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin-top:4px;}\n",
      ".mbx-chip{width:100%;min-width:0;min-height:34px;padding:4px 2px;border-radius:9px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:var(--quiet);font:inherit;font-size:10px;line-height:1.2;word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-chip.on{color:var(--text);font-weight:800;border-color:rgba(74,222,128,.55);background:rgba(74,222,128,.16);}\n",
      ".mbx-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-top:6px;}\n",
      ".mbx-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;width:100%;min-width:0;min-height:46px;padding:5px 5px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:var(--text);font:inherit;text-align:center;cursor:pointer;}\n",
      ".mbx-btn span{display:block;font-size:11px;font-weight:700;line-height:1.22;word-break:keep-all;overflow-wrap:anywhere;max-width:100%;}\n",
      ".mbx-btn small{display:block;font-size:9.5px;line-height:1.25;color:var(--quiet);word-break:keep-all;overflow-wrap:anywhere;max-width:100%;}\n",
      ".mbx-btn.off,.mbx-btn:disabled{opacity:.5;cursor:default;}\n",
      ".mbx-warn{margin-top:5px;font-size:10.5px;line-height:1.4;color:#FFD0D0;word-break:keep-all;overflow-wrap:anywhere;}\n",
      ".mbx-note{margin-top:8px;font-size:10px;line-height:1.45;color:var(--faint);word-break:keep-all;overflow-wrap:anywhere;}\n"
    );
    var stl = document.createElement('style'); stl.id = 'mb229-style'; stl.textContent = css;
    document.head.appendChild(stl);
  } catch (e0) {}
}
function ymText(n){
  if (n && n.y && n.m) return n.y + '.' + pad2(n.m);
  try { var d = sim.dt(n && n.at || 0); return d.y + '.' + pad2(d.m); } catch (e0) { return ''; }
}
function cardHtml(s, p){
  var st = ensure(s); if (!st) return '';
  p = p || s.player || {};
  var sm = summary(s); if (!sm) return '';
  var band = sm.band;
  var sumTxt = summaryText(s);
  var h = '';
  h += '<div class="card mbx-card" id="macro-burn-card" data-sec-key="macro-burn-b229" data-sec-sum="' + esc(sumTxt) + '">';
  h += '<h3>🌱 사회 환원 · 통화 소각</h3>';
  h += '<p class="sub mbx-sub">기업·공기업 16종·중앙은행·AI 세력이 스스로 기부·소각·통화 흡수(QT)를 실행하고, 사회 분위기가 물가와 브랜드로 되돌아옵니다.</p>';
  h += '<div class="mbx-gauge" data-band="' + band.key + '">';
  h += '<div class="mbx-gtop"><span class="mbx-gname">' + band.icon + ' ' + esc(band.name) + '</span><span class="mbx-gval">' + Math.round(sm.mood) + ' <small>/ 100</small></span></div>';
  h += '<div class="mbx-bar"><i style="width:' + clamp(Math.round(sm.mood), 0, 100) + '%;background:' + band.color + '"></i></div>';
  h += '<div class="mbx-gscale"><span>0 거품·과시</span><span>36~64 균형</span><span>65 건전·환원 100</span></div>';
  h += '<div class="mbx-gdesc">' + esc(band.desc) + '</div>';
  h += '</div>';
  h += '<div class="mbx-kv"><span class="k">물가 지수 · 물가상승률</span><span class="v">×' + sm.pi.toFixed(2) + ' · ' + sm.inflation.toFixed(1) + '%</span></div>';
  h += '<div class="mbx-kv"><span class="k">통화 흡수 압력 · 오늘 디플레 효과</span><span class="v">압력 ' + sm.pressure.toFixed(2) + (Math.round((sm.deflNow || 0) * 100) > 0 ? ' · −' + (Math.round((sm.deflNow || 0) * 100) / 100).toFixed(2) + '%p' : ' · 0.00%p') + (sm.deflDays > 0 ? ' (디플레 ' + sm.deflDays + '일째)' : '') + '</span></div>';
  h += '<div class="mbx-kv"><span class="k">전 세계 누적 소각 · 기부</span><span class="v">' + esc(won(sm.burnedTotal)) + ' · ' + esc(won(sm.donatedTotal)) + '</span></div>';
  h += '<div class="mbx-kv"><span class="k">내 명예 등급</span><span class="v">' + sm.honor.icon + ' ' + esc(sm.honor.name) + (sm.honor.share > 0 ? ' · 비중 ' + (Math.round(sm.honor.share * 1000) / 10) + '%' : '') + '</span></div>';
  h += '<div class="mbx-sec-t">누적 기부·소각 비중 — 세상 전체</div>';
  h += '<div class="mbx-stack">';
  [['corp', '#6FA0FF'], ['pub', '#4FD1B5'], ['ai', '#A78BFA'], ['me', '#F2B84B']].forEach(function(k){
    var r = sm.rows[k[0]]; var w = Math.round(r.share * 1000) / 10; if (w <= 0) return;
    h += '<i style="width:' + w + '%;background:' + k[1] + '"></i>';
  });
  h += '</div>';
  ['corp', 'pub', 'ai', 'me'].forEach(function(kk){
    var r = sm.rows[kk];
    h += '<div class="mbx-row"><span class="mbx-rn">' + r.icon + ' ' + esc(r.name) + '</span><span class="mbx-rv">' + esc(won(r.total)) + ' · ' + (Math.round(r.share * 1000) / 10) + '%</span></div>';
  });
  h += '<div class="mbx-sec-t">월간 뉴스 로그 (최근 ' + sm.news.length + '건)</div>';
  if (sm.news.length){
    sm.news.forEach(function(n){
      h += '<div class="mbx-news"><span class="mbx-nd">' + esc(ymText(n)) + '</span><span class="mbx-nt">' + esc(n.text) + '</span></div>';
    });
  } else {
    h += '<div class="mbx-empty">아직 기록된 환원 뉴스가 없습니다 — 달이 바뀌면 기업·공공·중앙은행의 자율 기부·소각 뉴스가 쌓입니다.</div>';
  }
  h += '<div class="mbx-sec-t">내 참여 — 강제 아님 · 선택</div>';
  h += '<div class="mbx-amt">';
  AMT_TIERS.forEach(function(v){ h += '<button type="button" class="mbx-chip' + (UI_AMT === v ? ' on' : '') + '" data-a="mb229Amt" data-v="' + v + '">' + esc(won(v)) + '</button>'; });
  h += '</div>';
  var enough = nz(p.cash, 0) >= UI_AMT;
  var dis = enough ? '' : ' disabled';
  var off = enough ? '' : ' off';
  h += '<div class="mbx-acts">';
  GOALS.forEach(function(g){
    h += '<button type="button" class="mbx-btn' + off + '" data-a="mb229Act" data-kind="donate" data-goal="' + g.id + '" data-amt="' + UI_AMT + '"' + dis + '><span>' + g.icon + ' ' + esc(g.name) + '</span><small>' + esc(won(UI_AMT)) + ' · 브랜드 신뢰·정치 신뢰↑</small></button>';
  });
  h += '<button type="button" class="mbx-btn' + off + '" data-a="mb229Act" data-kind="infra" data-amt="' + UI_AMT + '"' + dis + '><span>🏗 공공 인프라 기증</span><small>' + esc(won(UI_AMT)) + ' · 지지율·지가·평판↑</small></button>';
  h += '<button type="button" class="mbx-btn' + off + '" data-a="mb229Act" data-kind="burn" data-amt="' + UI_AMT + '"' + dis + '><span>🔥 화폐 안정 기금</span><small>' + esc(won(UI_AMT)) + ' · 영구 소각 · 디플레 압력↑</small></button>';
  h += '<button type="button" class="mbx-btn' + off + '" data-a="mb229Act" data-kind="campaign" data-amt="' + UI_AMT + '"' + dis + '><span>📣 건전·품격 캠페인</span><small>' + esc(won(UI_AMT)) + ' · 사회 분위기↑</small></button>';
  h += '</div>';
  if (!enough) h += '<div class="mbx-warn">현금이 부족합니다 — 보유 ' + esc(won(nz(p.cash, 0))) + ' (선택 금액 ' + esc(won(UI_AMT)) + ')</div>';
  h += '<div class="mbx-note">기부·소각은 되돌려받지 않는 지출입니다(Δ현금 ≤ 0 · 소득 +0, 돈복사 차단). 선도 시 전 사업체 브랜드 신뢰·세무·정치 신뢰·명예 등급으로 돌려받습니다.</div>';
  h += '</div>';
  return h;
}
function domAct(a, d){
  d = d || {};
  if (a === 'mb229Amt'){
    var v = +d.v || 0;
    if (!(v > 0)) return false;
    UI_AMT = v;
    try { if (host && host.toast) host.toast('환원 금액: ' + won(v)); } catch (e0) {}
    try { if (host && host.afterAction) host.afterAction(); } catch (e1) {}
    return true;
  }
  if (a !== 'mb229Act') return false;
  var s = (host && host.S) ? host.S() : sim.state;
  var kind = d.kind || 'donate';
  var amt = +d.amt || UI_AMT;
  var opts = { amt: amt, goal: d.goal || 'scholar' };
  var r = null;
  try { r = act(s, kind, opts); } catch (e2) { r = { ok: false, msg: '사회 환원 처리 중 오류: ' + ((e2 && e2.message) || e2) }; }
  try { if (r && r.msg && host && host.toast) host.toast(r.msg); } catch (e3) {}
  try { if (host && host.afterAction) host.afterAction(); } catch (e4) {}
  return true;
}

                                                                               
var API = {
  __v: VERSION, version: VERSION, STATE_KEY: STATE_KEY,
  BANDS: BANDS, GOALS: GOALS, PUB16: PUB16, AMT_TIERS: AMT_TIERS, HONORS: HONORS,
  CONST: { K_DEFL: K_DEFL, MAX_DEFL: MAX_DEFL, DEFL_MIN: DEFL_MIN, DEFL_DECAY: DEFL_DECAY, PRESS_UNIT: PRESS_UNIT, PRESS_MAX: PRESS_MAX },
  ensure: ensure, bandOf: bandOf, heatOf: heatOf, honorOf: honorOf, leadShareOf: leadShareOf,
  summary: summary, summaryText: summaryText, cardHtml: cardHtml, attach: attach,
  act: act, domAct: domAct, revMult: revMult, busTick: busTick,
  monthlyTick: monthlyTick, quarterlyTick: quarterlyTick, dailyPressure: dailyPressure,
  getAmt: function(){ return UI_AMT; }, setAmt: function(v){ v = +v; if (v > 0) { UI_AMT = v; return true; } return false; },
  setPaused: function(s, on){ var st = ensure(s); if (!st) return false; st.flags.paused = !!on; return true; }
};
sim.macroBurnB229 = API; sim.macroBurnB229RevMult = revMult; root.RW_MACRO_BURN_B229 = API;
try { if (sim.dailyBus && typeof sim.dailyBus.register === 'function') sim.dailyBus.register('macroBurnB229', 68, busTick, '__mb229'); } catch (eReg) {}
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
