/* [B223] 💎 명품 시스템 전면 심화 — 부티크·VIP·웨이팅·오픈런 드로우·리셀 시세·진품 감정·케어/폴리싱·착용 버프·금고·상속
 * 독립 전용 모듈(engine-luxury.js): engine-sim.js 5MiB 한도 보존 · app.js 2훅 + index.html script 1줄만 수정.
 *  - 카탈로그: 4대 카테고리(⌚ 시계 · 👜 가방 · 💠 하이주얼리 · 🖼️ 리미티드) × 4등급(엔트리→부티크→하이엔드→메종 원오브원) × 2메종 = 32종.
 *  - 정가 = priceOf(s, base) → 물가연동(×π). 리셀 시세 = 정가 × 리셀 배수 × 시세 트렌드(경기·소비심리·해시) × 상태 × 풀세트.
 *  - 구매 루트 3종: ① 공식 부티크/백화점(VIP 실적 → 등급 → 웨이팅 배정) ② 오픈런/드로우(1일 1회·월 2회 캡) ③ 리셀/중고(감정 수수료, 미감정 가품 사기 리스크).
 *  - 돈복사 원천 차단: 부티크 구매분 30일 내 즉시 매각 = 신품 감가(min(리셀배수, 0.82)) + 거래 수수료 8~12% → Δcash ≤ 0.
 *  - 상태 s.luxury 는 최상위(세대 승계 시 그대로 후계자에게 상속 · 착용 해제·금고 보관) · 순자산(감정가) 합산은 sim.assetBreakdown/netWorth 래핑.
 *  - 액션: data-a="luxAct" data-do="..." → RW_LUXURY.act(a, el) (app.js handleAction 훅) · 패널: RW_LUXURY.panelHtml(s,p) (app.js lifeMainLayoutB95 훅).
 */
(function(root){
'use strict';
var VERSION='b223-1.0.0';
var MARK='[B223]';
var DAY_MIN=1440;

/* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
function SIM(){return root.RW_SIM||(typeof window!=='undefined'?window.RW_SIM:null)||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r2(v){return Math.round(v*100)/100;}
function ESC(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function won(n){try{var sim=SIM();if(sim&&sim.fmtWonX)return sim.fmtWonX(n);}catch(e){}return Math.round(+n||0).toLocaleString('ko-KR')+'원';}
function wonFull(n){return Math.round(+n||0).toLocaleString('ko-KR')+'원';}
function DT(s,clock){try{var sim=SIM();if(sim&&sim.dt)return sim.dt(clock!=null?clock:s.clock);}catch(e){}return {y:0,m:0,d:0,dayKey:'0-0-0'};}
function FEED(s,t,k){try{if(s&&Array.isArray(s.feed)){var i=INT();if(i.pushFeed)i.pushFeed(s,t,k||'info');}}catch(e){}}
function LEDGER(s,kind,label,amt,detail){try{var i=INT();if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}
function NEWS(s,headline,body,kind){try{var sim=SIM();if(sim&&sim.pushNews)sim.pushNews(s,{tag:'[명품]',cat:'life',headline:headline,body:body||'',kind:kind||'info'});}catch(e){}}
function price(s,base){var sim=SIM();try{if(sim&&sim.priceOf)return Math.max(0,Math.round(sim.priceOf(s,base)));}catch(e){}return Math.max(0,Math.round(+base||0));}

/* 해시 기반 결정론 난수 (0..1) — 리셀 시세·가품·드로우·배정 모두 재현 가능 */
function hash01(str){
  var h=2166136261>>>0;str=String(str);
  for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
  h^=h>>>13;h=Math.imul(h,1274126177);h^=h>>>16;
  return (h>>>0)/4294967296;
}
function roll(s,tag){
  var st=s&&s.luxury;var seq=1;if(st){st.seq=(st.seq||0)+1;seq=st.seq;}
  return hash01(tag+'|'+Math.floor(s&&s.clock||0)+'|'+seq+'|'+String((s&&s.player&&s.player.name)||''));
}

/* ─────────────────────────── 카탈로그 (4카테고리 × 4티어 × 2메종 = 32종) ─────────────────────────── */
var CAT_ORDER=['watch','bag','jewel','limited'];
var CATS={
  watch:{id:'watch',name:'시계',sub:'워치메이킹',icon:'⌚',careName:'오버홀·폴리싱',carePct:0.035,careGain:40},
  bag:{id:'bag',name:'가방',sub:'레더',icon:'👜',careName:'레더 케어',carePct:0.015,careGain:30},
  jewel:{id:'jewel',name:'하이주얼리',sub:'파인 주얼리',icon:'💠',careName:'광택·세척',carePct:0.012,careGain:30},
  limited:{id:'limited',name:'리미티드',sub:'리미티드 컬렉션·아트',icon:'🖼️',careName:'보존·복원 케어',carePct:0.02,careGain:25}
};
var TIER_NAMES=['엔트리','부티크','하이엔드','메종 원오브원'];
var TIER_RULES=[
  {buyVip:0,waitVip:null},   /* 엔트리: 누구나 정가 즉시 구매 */
  {buyVip:1,waitVip:0},      /* 부티크: VIP 실버 이상 즉시 · 미만은 웨이팅 */
  {buyVip:99,waitVip:1},     /* 하이엔드: 웨이팅(실버+) 또는 오픈런 드로우 */
  {buyVip:99,waitVip:3}      /* 메종 원오브원: 웨이팅(VVIP/블랙) 또는 오픈런 드로우 */
];
var BRAND_ORDER=['orfe','chronos','lavie','noir','eclat','aurore','liminal','velvet'];
var BRANDS={
  orfe:{id:'orfe',name:'오르페 오르조네리',short:'오르페',cat:'watch',icon:'⌚'},
  chronos:{id:'chronos',name:'크로노스 메종',short:'크로노스',cat:'watch',icon:'⌚'},
  lavie:{id:'lavie',name:'메종 라비에',short:'라비에',cat:'bag',icon:'👜'},
  noir:{id:'noir',name:'아틀리에 누아',short:'누아',cat:'bag',icon:'👜'},
  eclat:{id:'eclat',name:'에클라 주얼리',short:'에클라',cat:'jewel',icon:'💠'},
  aurore:{id:'aurore',name:'오로르 브리앙',short:'오로르',cat:'jewel',icon:'💠'},
  liminal:{id:'liminal',name:'스튜디오 리미널',short:'리미널',cat:'limited',icon:'🖼️'},
  velvet:{id:'velvet',name:'벨벳 아트하우스',short:'벨벳',cat:'limited',icon:'🖼️'}
};
/* 가상 메종(법적 안전) — price=기본 정가(×π 물가연동) · resell=리셀 배수 · scarcity=연간 할당 수량 · charm=착용 매력 */
var CATALOG=[
  /* ⌚ 시계 — 워치메이킹 */
  {id:'orfe0',brand:'orfe',tier:0,name:'오르페 클래식 36',price:4800000,resell:0.82,scarcity:999,charm:1},
  {id:'orfe1',brand:'orfe',tier:1,name:'오르페 문페이즈 크로노',price:14800000,resell:0.95,scarcity:240,charm:3},
  {id:'orfe2',brand:'orfe',tier:2,name:'오르페 투르비옹 오르',price:46000000,resell:1.14,scarcity:48,charm:6},
  {id:'orfe3',brand:'orfe',tier:3,name:'오르페 그랑 콤플리카시옹 1/1',price:210000000,resell:1.62,scarcity:4,charm:10},
  {id:'chr0',brand:'chronos',tier:0,name:'크로노스 아틀라스 38',price:5900000,resell:0.80,scarcity:999,charm:1},
  {id:'chr1',brand:'chronos',tier:1,name:'크로노스 퍼페추얼 GV',price:19500000,resell:0.92,scarcity:210,charm:3},
  {id:'chr2',brand:'chronos',tier:2,name:'크로노스 스켈레톤 로열',price:58000000,resell:1.10,scarcity:36,charm:6},
  {id:'chr3',brand:'chronos',tier:3,name:'크로노스 셀레스티얼 원오브원',price:320000000,resell:1.55,scarcity:3,charm:10},
  /* 👜 가방 — 레더 */
  {id:'lav0',brand:'lavie',tier:0,name:'라비에 미니 토트',price:2900000,resell:0.80,scarcity:999,charm:1},
  {id:'lav1',brand:'lavie',tier:1,name:'라비에 아르케 숄더',price:8900000,resell:1.06,scarcity:300,charm:3},
  {id:'lav2',brand:'lavie',tier:2,name:'라비에 크루아제 익조틱',price:26000000,resell:1.24,scarcity:60,charm:6},
  {id:'lav3',brand:'lavie',tier:3,name:'라비에 오트 마리옹 1/5',price:98000000,resell:1.78,scarcity:5,charm:10},
  {id:'noi0',brand:'noir',tier:0,name:'누아 사코슈',price:3400000,resell:0.78,scarcity:999,charm:1},
  {id:'noi1',brand:'noir',tier:1,name:'누아 카프리스 트래블',price:11200000,resell:1.02,scarcity:260,charm:3},
  {id:'noi2',brand:'noir',tier:2,name:'누아 모노그램 크로커',price:31000000,resell:1.18,scarcity:45,charm:6},
  {id:'noi3',brand:'noir',tier:3,name:'누아 피에스 유니크',price:130000000,resell:1.70,scarcity:3,charm:10},
  /* 💠 하이주얼리 */
  {id:'ecl0',brand:'eclat',tier:0,name:'에클라 실버 디바',price:3200000,resell:0.78,scarcity:999,charm:1},
  {id:'ecl1',brand:'eclat',tier:1,name:'에클라 디아망 솔리테어',price:12500000,resell:0.92,scarcity:220,charm:3},
  {id:'ecl2',brand:'eclat',tier:2,name:'에클라 파르레 콜리에',price:38000000,resell:1.08,scarcity:40,charm:6},
  {id:'ecl3',brand:'eclat',tier:3,name:'에클라 오르 비앙 1/3',price:165000000,resell:1.42,scarcity:3,charm:10},
  {id:'aur0',brand:'aurore',tier:0,name:'오로르 펜던트',price:3900000,resell:0.76,scarcity:999,charm:1},
  {id:'aur1',brand:'aurore',tier:1,name:'오로르 이어링 듀오',price:9800000,resell:0.90,scarcity:200,charm:3},
  {id:'aur2',brand:'aurore',tier:2,name:'오로르 티아라 임페리얼',price:44000000,resell:1.05,scarcity:30,charm:6},
  {id:'aur3',brand:'aurore',tier:3,name:'오로르 디아독스 1/2',price:190000000,resell:1.38,scarcity:2,charm:10},
  /* 🖼️ 리미티드 컬렉션·아트 */
  {id:'lim0',brand:'liminal',tier:0,name:'리미널 에디션 프린트',price:1800000,resell:0.74,scarcity:999,charm:1},
  {id:'lim1',brand:'liminal',tier:1,name:'리미널 레진 오브제',price:6400000,resell:0.88,scarcity:180,charm:3},
  {id:'lim2',brand:'liminal',tier:2,name:'리미널 라이트 박스 12판',price:22000000,resell:1.10,scarcity:24,charm:6},
  {id:'lim3',brand:'liminal',tier:3,name:'리미널 원오브원 캔버스',price:145000000,resell:1.60,scarcity:2,charm:10},
  {id:'vel0',brand:'velvet',tier:0,name:'벨벳 아트 포스터',price:1400000,resell:0.72,scarcity:999,charm:1},
  {id:'vel1',brand:'velvet',tier:1,name:'벨벳 세라믹 스컬프처',price:5200000,resell:0.86,scarcity:160,charm:3},
  {id:'vel2',brand:'velvet',tier:2,name:'벨벳 브론즈 에디션',price:18000000,resell:1.06,scarcity:20,charm:6},
  {id:'vel3',brand:'velvet',tier:3,name:'벨벳 마스터피스 1/1',price:120000000,resell:1.52,scarcity:2,charm:10}
];
var CATALOG_MAP={};CATALOG.forEach(function(it){CATALOG_MAP[it.id]=it;});
var BRAND_ITEMS={};BRAND_ORDER.forEach(function(b){BRAND_ITEMS[b]=[];});
CATALOG.forEach(function(it){it.cat=BRANDS[it.brand].cat;it.tierName=TIER_NAMES[it.tier];it.drawable=(it.tier>=2);BRAND_ITEMS[it.brand].push(it);});

/* 정책 상수 */
var VIP_NAMES=['일반','실버','골드','VVIP/블랙'];
var VIP_BASE=[0,12000000,60000000,240000000];   /* 브랜드 누적 실적 → VIP 등급 (×π 물가연동) */
var FEE_BY_TIER=[0.08,0.09,0.10,0.12];          /* 리셀 매각 거래 수수료 8~12% */
var FAKE_RATE=[0.18,0.16,0.12,0.08];            /* 미감정 리셀 구매 가품 사기 확률 (등급별 8~18%) */
var LIST_P=[0.55,0.50,0.38,0.22];               /* 일일 리셀 매물 등장 확률 (등급별) */
var SHORT_HOLD_MIN=30*DAY_MIN;                  /* 부티크 구매 후 30일 내 즉시 매각 = 신품 감가 */
var SHORT_HOLD_MULT=0.82;                       /* 신품 감가 배수 (리셀배수와 min → Δcash ≤ 0 보장) */
var NOFULLSET_MULT=0.88;                        /* 풀세트(박스·보증서) 미보유 감가 12% */
var APPRAISE_PCT=0.03;                          /* 정품 감정 수수료 = 시세의 3% (최소 priceOf 30,000) */
var CHARM_CAP=10;                               /* 착용 매력 버프 상한 */
var SOCIAL_CAP=0.04;                            /* 사교·비즈니스 계약 성공률 버프 상한 (+4%p) */
var DRAW_MONTH_CAP=2;                           /* 오픈런 드로우 월 당첨 캡 (돈복사 차단) */
var DRAW_BASE=[0,0,0.06,0.012];                 /* 드로우 당첨 확률 기본값 (하이엔드 6% · 원오브원 1.2%) */
var ALLOC_WAIT_MIN=3*DAY_MIN;                   /* 웨이팅 배정 유효 72시간 */
var ALLOC_DRAW_MIN=2*DAY_MIN;                   /* 드로우 당첨 유효 48시간 */
var WEAR_DECAY_EVERY=7;                         /* 착용 마모: 7일마다 상태 −1 */

/* ─────────────────────────── 상태 ─────────────────────────── */
function ensure(s){
  if(!s||typeof s!=='object')return null;
  if(!s.luxury||typeof s.luxury!=='object')s.luxury={v:223};
  var st=s.luxury;
  if(typeof st.v!=='number')st.v=223;
  if(!st.brands||typeof st.brands!=='object')st.brands={};
  BRAND_ORDER.forEach(function(b){if(!st.brands[b]||typeof st.brands[b]!=='object')st.brands[b]={spend:0};if(typeof st.brands[b].spend!=='number'||!isFinite(st.brands[b].spend))st.brands[b].spend=0;});
  if(!Array.isArray(st.owned))st.owned=[];
  st.owned=st.owned.filter(function(x){return x&&typeof x==='object'&&CATALOG_MAP[x.itemId];});
  if(typeof st.seq!=='number'||!isFinite(st.seq))st.seq=0;
  st.owned.forEach(function(inst){
    if(typeof inst.uid!=='string'||!inst.uid){st.seq++;inst.uid='lx'+st.seq;}
    if(typeof inst.cond!=='number'||!isFinite(inst.cond))inst.cond=100;
    inst.cond=Math.max(0,Math.min(100,Math.round(inst.cond)));
    if(typeof inst.boughtAt!=='number'||!isFinite(inst.boughtAt))inst.boughtAt=s.clock||0;
    if(typeof inst.price!=='number'||!isFinite(inst.price))inst.price=0;
    if(typeof inst.box!=='boolean')inst.box=(inst.fullSet!==false);
    if(typeof inst.cert!=='boolean')inst.cert=(inst.fullSet!==false);
    if(typeof inst.fullSet!=='boolean')inst.fullSet=!!(inst.box&&inst.cert);
    if(typeof inst.appraised!=='boolean')inst.appraised=true;
    if(typeof inst.fake!=='boolean')inst.fake=false;
    if(typeof inst.fakeKnown!=='boolean')inst.fakeKnown=!!inst.appraised;
    if(typeof inst.vault!=='boolean')inst.vault=false;
    if(typeof inst.worn!=='boolean')inst.worn=false;
    if(inst.source!=='boutique'&&inst.source!=='draw'&&inst.source!=='resell')inst.source='boutique';
    if(typeof inst.serial!=='string'||!inst.serial)inst.serial='LX223-'+pad4(st.seq)+'-'+String(inst.itemId).toUpperCase();
    if(inst.fake&&inst.worn)inst.worn=false;
  });
  if(!Array.isArray(st.wait))st.wait=[];
  st.wait=st.wait.filter(function(w){return w&&CATALOG_MAP[w.itemId]&&typeof w.at==='number';});
  if(st.alloc&&(!st.alloc.itemId||!CATALOG_MAP[st.alloc.itemId]||typeof st.alloc.expires!=='number'))st.alloc=null;
  if(!st.draw||typeof st.draw!=='object')st.draw={};
  ['wins','lastAt','total'].forEach(function(k){if(typeof st.draw[k]!=='number'||!isFinite(st.draw[k]))st.draw[k]=0;});
  if(typeof st.draw.dayKey!=='string')st.draw.dayKey='';
  if(typeof st.draw.monthKey!=='string')st.draw.monthKey='';
  if(!st.market||typeof st.market!=='object')st.market={};
  if(typeof st.market.day!=='number'||!isFinite(st.market.day))st.market.day=-1;
  if(!st.market.trend||typeof st.market.trend!=='object')st.market.trend={};
  CAT_ORDER.forEach(function(c){if(typeof st.market.trend[c]!=='number'||!isFinite(st.market.trend[c]))st.market.trend[c]=1;});
  if(typeof st.market.sent!=='number'||!isFinite(st.market.sent))st.market.sent=50;
  if(!st.stats||typeof st.stats!=='object')st.stats={};
  ['bought','sold','spent','earned','fees','appraisals','fakes','care','draws','drawWins','waits','confiscated'].forEach(function(k){if(typeof st.stats[k]!=='number'||!isFinite(st.stats[k]))st.stats[k]=0;});
  if(typeof st.lastDay!=='number'||!isFinite(st.lastDay))st.lastDay=-1;
  if(typeof st.gen!=='number'||!isFinite(st.gen))st.gen=(s.generation||1);
  /* 세대 승계 동기화 — s.luxury 는 최상위 상태라 후계자에게 그대로 상속된다(착용만 해제·금고 유지) */
  if((s.generation||1)!==st.gen){
    var n=st.owned.length,val=_estateValue(s,st);
    st.owned.forEach(function(inst){inst.worn=false;});
    st.gen=(s.generation||1);
    FEED(s,'💎 가문 컬렉션 승계 — '+n+'점 · 감정가 '+won(val)+' → '+(s.generation||1)+'세 (착용 해제 · 금고 보관 유지)','info');
  }
  return st;
}
function pad4(n){n=Math.max(0,Math.floor(+n||0));return ('0000'+n).slice(-4);}

/* ─────────────────────────── 시세·가치 ─────────────────────────── */
function trendOf(st,cat){return (st&&st.market&&st.market.trend&&typeof st.market.trend[cat]==='number')?st.market.trend[cat]:1;}
function refreshMarket(s){
  var st=ensure(s);if(!st)return null;
  var dayIdx=Math.floor((s.clock||0)/DAY_MIN);
  if(st.market.day===dayIdx)return st.market;
  var sent=50;try{var sim=SIM();if(sim&&sim.macroSentiment)sent=sim.macroSentiment(s);}catch(e){}
  sent=clamp(sent,0,100);
  var tr={};
  CAT_ORDER.forEach(function(cat){
    var h=hash01('trend|'+dayIdx+'|'+cat);
    var v=0.86+0.22*(sent/100)+0.10*(h-0.5);
    tr[cat]=Math.round(clamp(v,0.85,1.20)*1000)/1000;
  });
  st.market.day=dayIdx;st.market.trend=tr;st.market.sent=Math.round(sent);
  return st.market;
}
function condMult(c){c=clamp(c,0,100);return 0.55+0.45*(c/100);}
function isFullSet(inst){return !!(inst&&inst.box&&inst.cert);}
function effectiveResellMult(s,inst){
  var it=CATALOG_MAP[inst.itemId];if(!it)return 0;
  if(inst.source==='boutique'){
    var held=(s.clock||0)-(inst.boughtAt||0);
    if(held<SHORT_HOLD_MIN)return Math.min(it.resell,SHORT_HOLD_MULT);
  }
  return it.resell;
}
function resaleGrossSt(s,st,inst){
  var it=CATALOG_MAP[inst.itemId];if(!it)return 0;
  var base=price(s,it.price);
  var v=base*effectiveResellMult(s,inst)*trendOf(st,it.cat)*condMult(inst.cond)*(isFullSet(inst)?1:NOFULLSET_MULT);
  return Math.round(v);
}
function feeRateOf(inst){var it=CATALOG_MAP[inst.itemId];return it?FEE_BY_TIER[it.tier]:0.10;}
function resaleNetSt(s,st,inst){
  if(!inst||inst.fake)return 0;
  var g=resaleGrossSt(s,st,inst);
  return Math.round(g*(1-feeRateOf(inst)));
}
function resaleGross(s,inst){var st=ensure(s);return st?resaleGrossSt(s,st,inst):0;}
function resaleNet(s,inst){var st=ensure(s);return st?resaleNetSt(s,st,inst):0;}
function _estateValue(s,st){
  var v=0;if(!st||!st.owned)return 0;
  for(var i=0;i<st.owned.length;i++){v+=resaleNetSt(s,st,st.owned[i]);}
  return Math.round(v);
}
function estateValue(s){var st=ensure(s);return st?_estateValue(s,st):0;}
function genuineCount(s){var st=ensure(s);if(!st)return 0;var n=0;st.owned.forEach(function(i){if(!i.fake)n++;});return n;}

/* ─────────────────────────── VIP ─────────────────────────── */
function vipOf(s,brandId){
  var st=ensure(s);var spend=(st&&st.brands&&st.brands[brandId])?st.brands[brandId].spend:0;
  var tier=0;
  for(var i=1;i<VIP_BASE.length;i++){if(spend>=price(s,VIP_BASE[i]))tier=i;}
  var next=tier<VIP_BASE.length-1?price(s,VIP_BASE[tier+1]):null;
  return {tier:tier,name:VIP_NAMES[tier],spend:spend,nextAt:next,pct:next?Math.min(100,Math.round(spend/Math.max(1,next)*100)):100};
}
function vipName(t){return VIP_NAMES[clamp(Math.round(+t||0),0,3)];}

/* 웨이팅·드로우 확률 */
function waitChance(tier,vip){
  if(tier===1)return 0.10+vip*0.05;
  if(tier===2)return 0.05+vip*0.02;
  if(tier===3)return 0.012+vip*0.006;
  return 0;
}
function drawChance(tier,vip){
  if(tier===2)return DRAW_BASE[2]+vip*0.01;
  if(tier===3)return DRAW_BASE[3]+vip*0.006;
  return 0;
}

/* ─────────────────────────── 인스턴스 생성 ─────────────────────────── */
function addInstance(s,st,it,opts){
  opts=opts||{};
  st.seq++;
  var inst={uid:'lx'+st.seq,itemId:it.id,serial:'LX223-'+pad4(st.seq)+'-'+String(it.id).toUpperCase(),boughtAt:Math.floor(s.clock||0),price:Math.round(opts.price!=null?opts.price:price(s,it.price)),cond:opts.cond!=null?clamp(Math.round(opts.cond),0,100):100,box:opts.box!==false,cert:opts.cert!==false,fullSet:false,appraised:opts.appraised!==false,fake:!!opts.fake,fakeKnown:opts.fakeKnown!==undefined?!!opts.fakeKnown:(opts.appraised!==false),source:opts.source||'boutique',vault:!!opts.vault,worn:false};
  inst.fullSet=!!(inst.box&&inst.cert);
  st.owned.push(inst);
  return inst;
}
function findInst(st,uid){for(var i=0;i<st.owned.length;i++){if(st.owned[i].uid===uid)return st.owned[i];}return null;}
function removeInst(st,uid){for(var i=0;i<st.owned.length;i++){if(st.owned[i].uid===uid){st.owned.splice(i,1);return true;}}return false;}

/* ─────────────────────────── ① 부티크 구매 / 웨이팅 ─────────────────────────── */
function boutiqueBuy(s,itemId){
  var st=ensure(s),p=s&&s.player,it=CATALOG_MAP[itemId];
  if(!st||!p)return {ok:false,msg:'상태 오류'};
  if(!it)return {ok:false,msg:'상품 오류'};
  var rule=TIER_RULES[it.tier];
  if(it.tier>=2)return {ok:false,msg:it.tierName+' 등급은 부티크 즉시 구매 불가 — 웨이팅 배정 또는 오픈런 드로우를 이용하세요'};
  var vip=vipOf(s,it.brand);
  if(vip.tier<rule.buyVip)return {ok:false,msg:'부티크 등급은 VIP 실버 이상만 즉시 구매 가능 — 웨이팅 등록 또는 오픈런을 이용하세요'};
  var cost=price(s,it.price);
  if((p.cash||0)<cost)return {ok:false,msg:'현금 부족 — 정가 '+won(cost)};
  p.cash-=cost;p.lifetime.spent=(p.lifetime.spent||0)+cost;
  LEDGER(s,'생활','명품 부티크 구매 — '+it.name+' ('+BRANDS[it.brand].name+')',-cost,[{k:'생활',t:it.name+' 공식 부티크 정가 구매 (×π 물가연동)',a:-cost}]);
  st.brands[it.brand].spend+=cost;
  st.stats.bought++;st.stats.spent+=cost;
  var inst=addInstance(s,st,it,{price:cost,source:'boutique',appraised:true,box:true,cert:true,cond:100});
  FEED(s,'💎 명품 부티크 구매 — '+it.name+' 정가 '+won(cost)+' · '+BRANDS[it.brand].short+' VIP 실적 +'+won(cost),'info');
  return {ok:true,msg:'💎 '+it.name+' 구매 완료 — 정가 '+won(cost)+' · '+BRANDS[it.brand].short+' VIP '+vipName(vipOf(s,it.brand).tier),inst:inst,cost:cost};
}
function joinWait(s,itemId){
  var st=ensure(s),it=CATALOG_MAP[itemId];
  if(!st)return {ok:false,msg:'상태 오류'};
  if(!it)return {ok:false,msg:'상품 오류'};
  if(it.tier===0)return {ok:false,msg:'엔트리 등급은 웨이팅 없이 바로 구매할 수 있습니다'};
  var rule=TIER_RULES[it.tier];
  if(vipOf(s,it.brand).tier>=rule.buyVip)return {ok:false,msg:'이미 즉시 구매 가능한 VIP 등급입니다'};
  if(st.wait.some(function(w){return w.itemId===itemId;}))return {ok:false,msg:'이미 웨이팅 리스트에 올라 있습니다'};
  var vip=vipOf(s,it.brand).tier;
  if(rule.waitVip!=null&&vip<rule.waitVip)return {ok:false,msg:'웨이팅 등록은 '+(rule.waitVip>=3?'VVIP/블랙':'VIP 실버')+' 이상만 가능합니다 (현재 '+vipName(vip)+')'};
  st.wait.push({itemId:itemId,at:Math.floor(s.clock||0)});
  st.stats.waits++;
  FEED(s,'⏳ 명품 웨이팅 등록 — '+it.name+' ('+BRANDS[it.brand].short+' · 배정 시 72시간 내 정가 수령)','info');
  return {ok:true,msg:'⏳ 웨이팅 등록 — '+it.name+' (매일 0시 배정 추첨)',itemId:itemId};
}
function cancelWait(s,itemId){
  var st=ensure(s);if(!st)return {ok:false,msg:'상태 오류'};
  for(var i=0;i<st.wait.length;i++){if(st.wait[i].itemId===itemId){var it=CATALOG_MAP[itemId];st.wait.splice(i,1);return {ok:true,msg:'웨이팅 취소 — '+(it?it.name:itemId)};}}
  return {ok:false,msg:'웨이팅 중인 상품이 아닙니다'};
}
function claim(s){
  var st=ensure(s),p=s&&s.player;
  if(!st||!p)return {ok:false,msg:'상태 오류'};
  if(!st.alloc)return {ok:false,msg:'수령 대기 중인 배정이 없습니다'};
  var it=CATALOG_MAP[st.alloc.itemId];
  if(!it){st.alloc=null;return {ok:false,msg:'배정 정보 오류'};}
  if((s.clock||0)>st.alloc.expires){st.alloc=null;return {ok:false,msg:'배정 유효시간이 지났습니다 — 다음 기회를 노리세요'};}
  var cost=price(s,it.price);
  if((p.cash||0)<cost)return {ok:false,msg:'현금 부족 — 정가 '+won(cost)+' (유효시간 내 필요)'};
  var via=st.alloc.via;
  p.cash-=cost;p.lifetime.spent=(p.lifetime.spent||0)+cost;
  LEDGER(s,'생활','명품 배정 수령 — '+it.name+(via==='draw'?' (오픈런 드로우 당첨)':' (부티크 웨이팅 배정)'),-cost,[{k:'생활',t:it.name+' 정가 매입 (×π 물가연동)',a:-cost}]);
  st.brands[it.brand].spend+=cost;
  st.stats.bought++;st.stats.spent+=cost;
  st.alloc=null;
  var inst=addInstance(s,st,it,{price:cost,source:via==='draw'?'draw':'boutique',appraised:true,box:true,cert:true,cond:100});
  FEED(s,(via==='draw'?'🏃 오픈런 드로우':'🎉 부티크 웨이팅')+' 수령 완료 — '+it.name+' 정가 '+won(cost),'good');
  return {ok:true,msg:'🎉 '+it.name+' 수령 완료 — 정가 '+won(cost),inst:inst,cost:cost,via:via};
}

/* ─────────────────────────── ② 오픈런 / 드로우 ─────────────────────────── */
function monthKeyOf(s){var d=DT(s);return d.y+'-'+(d.m<10?'0':'')+d.m;}
function drawEnter(s,itemId){
  var st=ensure(s),p=s&&s.player,it=CATALOG_MAP[itemId];
  if(!st||!p)return {ok:false,msg:'상태 오류'};
  if(!it)return {ok:false,msg:'상품 오류'};
  if(!it.drawable)return {ok:false,msg:'오픈런 드로우는 하이엔드·메종 원오브원 한정판만 응모 가능합니다'};
  var d=DT(s),dayKey=d.dayKey,mk=monthKeyOf(s);
  if(st.draw.monthKey!==mk){st.draw.monthKey=mk;st.draw.wins=0;}
  if(st.draw.dayKey===dayKey)return {ok:false,msg:'오늘 오픈런 응모는 이미 완료했습니다 (하루 1회)'};
  if(st.draw.wins>=DRAW_MONTH_CAP)return {ok:false,msg:'이번 달 드로우 당첨 한도('+DRAW_MONTH_CAP+'회)를 다 썼습니다 — 다음 달에 다시'};
  if(st.alloc&&(s.clock||0)<=st.alloc.expires)return {ok:false,msg:'수령 대기 중인 배정이 있습니다 — 먼저 수령하세요'};
  st.draw.dayKey=dayKey;st.draw.lastAt=Math.floor(s.clock||0);st.stats.draws++;
  var vip=vipOf(s,it.brand).tier;
  var ch=drawChance(it.tier,vip);
  var win=roll(s,'draw|'+it.id)<ch;
  if(win){
    st.alloc={itemId:it.id,via:'draw',at:Math.floor(s.clock||0),expires:Math.floor(s.clock||0)+ALLOC_DRAW_MIN};
    st.draw.wins++;st.draw.total++;st.stats.drawWins++;
    FEED(s,'🎉 오픈런 드로우 당첨 — '+it.name+' (48시간 내 정가 '+won(price(s,it.price))+' 수령)','good');
    NEWS(s,'오픈런 드로우 당첨 — '+it.name,'명품 한정판 오픈런에서 당첨됐다. 48시간 내 정가 수령.','good');
    return {ok:true,win:true,msg:'🎉 오픈런 드로우 당첨! 48시간 내 정가 수령 — '+it.name,alloc:st.alloc,chance:ch};
  }
  FEED(s,'🏃 오픈런 드로우 응모 — 아쉽게 미당첨 ('+it.name+' · 내일 다시 응모 가능)','info');
  return {ok:true,win:false,msg:'🏃 오픈런 응모 완료 — 미당첨 (내일 다시)',chance:ch};
}

/* ─────────────────────────── ③ 리셀·감정 ─────────────────────────── */
function listingOf(s,itemId){
  var st=ensure(s),it=CATALOG_MAP[itemId];if(!st||!it)return null;
  var dayIdx=Math.floor((s.clock||0)/DAY_MIN);
  var h=hash01('list|'+dayIdx+'|'+it.id);
  if(h>=LIST_P[it.tier])return null;
  var h2=hash01('lsx|'+dayIdx+'|'+it.id);
  var h3=hash01('lsf|'+dayIdx+'|'+it.id);
  var fullSet=h3>0.25,box,cert;
  if(fullSet){box=true;cert=true;}else{box=h3<0.5;cert=!box;}
  var cond=68+Math.floor(h2*32);
  var base=price(s,it.price)*it.resell*trendOf(st,it.cat)*condMult(cond)*(fullSet?1:NOFULLSET_MULT);
  var ask=Math.round(base*(1.04+0.05*hash01('lsa|'+dayIdx+'|'+it.id)));
  var appFee=Math.max(price(s,30000),Math.round(ask*APPRAISE_PCT));
  return {itemId:it.id,ask:ask,appFee:appFee,totalApp:ask+appFee,cond:cond,box:box,cert:cert,fullSet:fullSet};
}
function resellList(s){
  var out=[];CATALOG.forEach(function(it){var L=listingOf(s,it.id);if(L)out.push(L);});return out;
}
function resellBuy(s,itemId,withAppraise){
  var st=ensure(s),p=s&&s.player,it=CATALOG_MAP[itemId];
  if(!st||!p)return {ok:false,msg:'상태 오류'};
  if(!it)return {ok:false,msg:'상품 오류'};
  var L=listingOf(s,itemId);
  if(!L)return {ok:false,msg:'오늘 리셀 시장에 이 매물이 없습니다 — 내일 다시 확인하세요'};
  var total=withAppraise?L.totalApp:L.ask;
  if((p.cash||0)<total)return {ok:false,msg:'현금 부족 — '+(withAppraise?'감정 포함 ':'')+won(total)};
  p.cash-=total;p.lifetime.spent=(p.lifetime.spent||0)+total;
  var fake=false;
  if(!withAppraise){fake=(roll(s,'fake|'+it.id)<FAKE_RATE[it.tier]);}
  LEDGER(s,'생활','명품 리셀 구매 — '+it.name+(withAppraise?' (정품 감정)':' (미감정)'),-total,[{k:'생활',t:it.name+' 리셀 시장 매입'+(withAppraise?' + 정품 감정료 '+won(L.appFee):' (미감정 · 가품 위험)'),a:-total}]);
  st.stats.bought++;st.stats.spent+=total;
  if(withAppraise)st.stats.appraisals++;
  if(fake)st.stats.fakes++;
  var inst=addInstance(s,st,it,{price:total,cond:L.cond,box:L.box,cert:L.cert,appraised:!!withAppraise,fake:fake,fakeKnown:!!withAppraise,source:'resell'});
  if(withAppraise){
    FEED(s,'🔎 정품 감정 완료 후 리셀 구매 — '+it.name+' '+won(total)+' (감정료 '+won(L.appFee)+' · 100% 정품 확인)','info');
    return {ok:true,msg:'🔎 정품 감정 구매 완료 — '+it.name+' '+won(total),inst:inst,total:total,fake:false};
  }
  FEED(s,'🛒 리셀 구매(미감정) — '+it.name+' '+won(total)+' · 정품 여부 미확인 (감정 권장)','info');
  return {ok:true,msg:'🛒 리셀 구매 완료 — '+it.name+' '+won(total)+' (미감정 · 정품 감정 권장)',inst:inst,total:total,fake:fake};
}
function appraiseFeeOf(s,inst,it){
  var base=resaleGrossSt(s,ensure(s),inst);
  return Math.max(price(s,30000),Math.round(Math.max(price(s,it.price)*0.2,base)*APPRAISE_PCT));
}
function appraise(s,uid){
  var st=ensure(s),p=s&&s.player;if(!st||!p)return {ok:false,msg:'상태 오류'};
  var inst=findInst(st,uid);if(!inst)return {ok:false,msg:'보유하지 않은 상품'};
  if(inst.appraised)return {ok:false,msg:'이미 정품 감정을 받은 상품입니다'};
  var it=CATALOG_MAP[inst.itemId];
  var fee=appraiseFeeOf(s,inst,it);
  if((p.cash||0)<fee)return {ok:false,msg:'현금 부족 — 감정료 '+won(fee)};
  p.cash-=fee;p.lifetime.spent=(p.lifetime.spent||0)+fee;
  LEDGER(s,'생활','명품 정품 감정 — '+it.name,-fee,[{k:'생활',t:it.name+' 정품 감정 수수료 (100% 판별)',a:-fee}]);
  inst.appraised=true;inst.fakeKnown=true;st.stats.appraisals++;
  if(inst.fake){
    inst.worn=false;
    FEED(s,'🚨 가품 판정 — '+it.name+' · 위조품으로 확인돼 거래·착용 불가 (매입가 손실)','bad');
    return {ok:true,genuine:false,msg:'🚨 가품 판정 — '+it.name+' (거래·착용 불가 · 폐기 가능)',fee:fee};
  }
  FEED(s,'✅ 정품 감정 — '+it.name+' · 보증서 발급 (감정료 '+won(fee)+')','good');
  return {ok:true,genuine:true,msg:'✅ 정품 감정 완료 — '+it.name+' (감정료 '+won(fee)+')',fee:fee};
}
function sell(s,uid){
  var st=ensure(s),p=s&&s.player;if(!st||!p)return {ok:false,msg:'상태 오류'};
  var inst=findInst(st,uid);if(!inst)return {ok:false,msg:'보유하지 않은 상품'};
  var it=CATALOG_MAP[inst.itemId];
  if(inst.fake){
    removeInst(st,uid);st.stats.confiscated++;
    FEED(s,'🚨 가품 적발 — '+it.name+' 리셀 플랫폼 검수에서 압수 (정산 0원)','bad');
    return {ok:true,confiscated:true,net:0,msg:'🚨 가품 적발 — 압수·정산 0원 ('+it.name+')'};
  }
  var gross=resaleGrossSt(s,st,inst),net=resaleNetSt(s,st,inst),fee=gross-net;
  var heldDays=Math.floor(((s.clock||0)-(inst.boughtAt||0))/DAY_MIN);
  p.cash+=net;p.lifetime.earned=(p.lifetime.earned||0)+net;
  LEDGER(s,'생활','명품 리셀 매각 — '+it.name+' (수수료 '+Math.round(feeRateOf(inst)*100)+'%)',net,[{k:'생활',t:it.name+' 리셀 매각 · 시세 '+won(gross)+' − 거래 수수료 '+Math.round(feeRateOf(inst)*100)+'% '+won(fee)+' (보유 '+heldDays+'일 · 상태 '+inst.cond+' · '+(isFullSet(inst)?'풀세트':'풀세트 누락')+')',a:net}]);
  removeInst(st,uid);
  st.stats.sold++;st.stats.earned+=net;st.stats.fees+=fee;
  FEED(s,'💰 명품 리셀 매각 — '+it.name+' · 정산 '+won(net)+' (수수료 '+won(fee)+' 차감)','money');
  return {ok:true,net:net,gross:gross,fee:fee,msg:'💰 '+it.name+' 매각 완료 — 정산 '+won(net)+' (수수료 '+won(fee)+')'};
}
function discard(s,uid){
  var st=ensure(s);if(!st)return {ok:false,msg:'상태 오류'};
  var inst=findInst(st,uid);if(!inst)return {ok:false,msg:'보유하지 않은 상품'};
  var it=CATALOG_MAP[inst.itemId];
  removeInst(st,uid);
  FEED(s,'🗑️ 명품 폐기 — '+it.name,'info');
  return {ok:true,msg:'🗑️ 폐기 완료 — '+it.name};
}

/* ─────────────────────────── 착용·케어·금고 ─────────────────────────── */
function care(s,uid){
  var st=ensure(s),p=s&&s.player;if(!st||!p)return {ok:false,msg:'상태 오류'};
  var inst=findInst(st,uid);if(!inst)return {ok:false,msg:'보유하지 않은 상품'};
  var it=CATALOG_MAP[inst.itemId],cat=CATS[it.cat];
  if(inst.fakeKnown&&inst.fake)return {ok:false,msg:'가품 판정 품목은 케어할 수 없습니다'};
  if(inst.cond>=100)return {ok:false,msg:'이미 최상 상태(100)입니다'};
  var cost=Math.round(price(s,it.price)*cat.carePct);
  if((p.cash||0)<cost)return {ok:false,msg:'현금 부족 — '+cat.careName+' '+won(cost)};
  p.cash-=cost;p.lifetime.spent=(p.lifetime.spent||0)+cost;
  LEDGER(s,'생활','명품 '+cat.careName+' — '+it.name,-cost,[{k:'생활',t:it.name+' '+cat.careName+' (정가의 '+Math.round(cat.carePct*1000)/10+'% · ×π)',a:-cost}]);
  var before=inst.cond;inst.cond=Math.min(100,inst.cond+cat.careGain);st.stats.care++;
  FEED(s,'🧼 '+cat.careName+' — '+it.name+' 상태 '+before+'→'+inst.cond+' ('+won(cost)+')','good');
  return {ok:true,condBefore:before,condAfter:inst.cond,cost:cost,msg:'🧼 '+cat.careName+' 완료 — '+it.name+' 상태 '+before+'→'+inst.cond+' ('+won(cost)+')'};
}
function wearToggle(s,uid){
  var st=ensure(s);if(!st)return {ok:false,msg:'상태 오류'};
  var inst=findInst(st,uid);if(!inst)return {ok:false,msg:'보유하지 않은 상품'};
  var it=CATALOG_MAP[inst.itemId];
  if(inst.worn){inst.worn=false;FEED(s,'착용 해제 — '+it.name,'info');return {ok:true,worn:false,msg:'착용 해제 — '+it.name};}
  if(inst.fakeKnown&&inst.fake)return {ok:false,msg:'가품 판정 품목은 착용할 수 없습니다'};
  st.owned.forEach(function(o){if(o.worn&&o.itemId!==inst.itemId){var oit=CATALOG_MAP[o.itemId];if(oit&&oit.cat===it.cat)o.worn=false;}});
  inst.worn=true;inst.vault=false;
  var cb=charmBonus(s);
  FEED(s,'✨ 착용 — '+it.name+' (매력 +'+it.charm+' · 컬렉션 버프 '+cb+'/'+CHARM_CAP+')','info');
  return {ok:true,worn:true,charm:cb,msg:'✨ 착용 — '+it.name+' (매력 버프 '+cb+'/'+CHARM_CAP+')'};
}
function vaultToggle(s,uid){
  var st=ensure(s);if(!st)return {ok:false,msg:'상태 오류'};
  var inst=findInst(st,uid);if(!inst)return {ok:false,msg:'보유하지 않은 상품'};
  var it=CATALOG_MAP[inst.itemId];
  inst.vault=!inst.vault;if(inst.vault)inst.worn=false;
  FEED(s,(inst.vault?'🔐 금고 보관 — ':'🔐 금고에서 꺼냄 — ')+it.name,'info');
  return {ok:true,vault:inst.vault,msg:(inst.vault?'🔐 금고 보관 — ':'🔐 금고에서 꺼냄 — ')+it.name};
}
function wornItems(s){var st=ensure(s);if(!st)return [];return st.owned.filter(function(i){return i.worn&&!i.fake;});}
function charmBonus(s){
  var sum=0;try{wornItems(s).forEach(function(i){var it=CATALOG_MAP[i.itemId];if(it)sum+=it.charm;});}catch(e){}
  return Math.min(CHARM_CAP,sum);
}
function prestigeOf(s){
  var st=ensure(s);if(!st)return 0;var v=0;
  st.owned.forEach(function(i){if(i.fake)return;var it=CATALOG_MAP[i.itemId];if(it)v+=[1,2,4,8][it.tier];});
  return v;
}
function socialBonus(s){var c=charmBonus(s);return Math.round(Math.min(SOCIAL_CAP,(c/CHARM_CAP)*SOCIAL_CAP)*10000)/10000;}
function businessBonus(s){return socialBonus(s);}
function inheritValueOf(s){return estateValue(s);}

/* ─────────────────────────── 일일 틱 (dailyBus 등록) ─────────────────────────── */
function dailyTick(s,d){
  if(!s||!s.player)return null;
  var st=ensure(s);if(!st)return null;
  var dayIdx=Math.floor((s.clock||0)/DAY_MIN);
  if(st.lastDay===dayIdx)return {skip:true,day:dayIdx};
  st.lastDay=dayIdx;
  refreshMarket(s);
  var out={day:dayIdx,alloc:null,expired:false,wearDecay:0};
  /* ① 배정 만료 */
  if(st.alloc&&(s.clock||0)>st.alloc.expires){st.alloc=null;out.expired=true;FEED(s,'⏳ 명품 배정 유효시간이 지나 자동 취소됐습니다.','warn');}
  /* ② 웨이팅 리스트 일일 배정 */
  if(!st.alloc&&st.wait.length){
    for(var i=0;i<st.wait.length;i++){
      var w=st.wait[i],it=CATALOG_MAP[w.itemId];if(!it)continue;
      var vip=vipOf(s,it.brand).tier;
      var p=waitChance(it.tier,vip);
      var h=hash01('wait|'+dayIdx+'|'+w.itemId+'|'+w.at);
      if(h<p){
        st.alloc={itemId:w.itemId,via:'wait',at:Math.floor(s.clock||0),expires:Math.floor(s.clock||0)+ALLOC_WAIT_MIN,waitAt:w.at};
        st.wait.splice(i,1);out.alloc=st.alloc;
        FEED(s,'🎉 부티크 웨이팅 배정 — '+it.name+' · 72시간 내 정가 '+won(price(s,it.price))+' 수령','good');
        NEWS(s,'부티크 웨이팅 배정 — '+it.name,'백화점 부티크에서 '+it.name+' 수령 안내가 도착했다. 72시간 내 정가 수령.','good');
        break;
      }
    }
  }
  /* ③ 착용 마모 (7일마다 −1) */
  if(dayIdx%WEAR_DECAY_EVERY===0){
    st.owned.forEach(function(inst){if(inst.worn&&!inst.fake&&inst.cond>10){inst.cond=Math.max(10,inst.cond-1);out.wearDecay++;}});
  }
  return out;
}

/* ─────────────────────────── 액션 디스패치 (app.js handleAction 훅) ─────────────────────────── */
var UI={tab:'boutique',brand:''};
function act(a,el){
  try{
    var sim=SIM(),s=sim&&sim.state,p=s&&s.player;if(!s||!p)return {ok:false,msg:'상태 없음'};
    var d=(el&&el.dataset)||{};var op=d.do||'';
    var r=null;
    if(op==='tab'){UI.tab=d.tab||'boutique';return {ok:true,render:true};}
    if(op==='brand'){UI.brand=d.brand||'orfe';return {ok:true,render:true};}
    if(op==='buy')r=boutiqueBuy(s,d.id);
    else if(op==='wait')r=joinWait(s,d.id);
    else if(op==='unwait')r=cancelWait(s,d.id);
    else if(op==='claim')r=claim(s);
    else if(op==='draw')r=drawEnter(s,d.id);
    else if(op==='resbuy')r=resellBuy(s,d.id,d.app==='1');
    else if(op==='sell')r=sell(s,d.uid);
    else if(op==='wear')r=wearToggle(s,d.uid);
    else if(op==='care')r=care(s,d.uid);
    else if(op==='appraise')r=appraise(s,d.uid);
    else if(op==='vault')r=vaultToggle(s,d.uid);
    else if(op==='discard')r=discard(s,d.uid);
    else return {ok:false,msg:'알 수 없는 명품 액션'};
    return {ok:!!r.ok,msg:r.msg||null,render:true};
  }catch(e){
    return {ok:false,msg:'명품 처리 오류: '+((e&&e.message)||e)};
  }
}

/* ─────────────────────────── UI (360px · 생활 탭 카드) ─────────────────────────── */
function injectCss(){
  try{
    if(typeof document==='undefined'||!document.head)return;
    if(document.getElementById('lux223-css'))return;
    var st=document.createElement('style');st.id='lux223-css';
    st.textContent=
      '#lux223-card{min-width:0;overflow:hidden}'+
      '#lux223-card *{min-width:0}'+
      '#lux223-card h3{margin:0 0 2px}'+
      '#lux223-card .lux-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:8px 0 6px}'+
      '#lux223-card .lux-tabs .chip{width:100%;height:40px;min-height:40px;padding:0 4px;font-size:12px;display:inline-flex;align-items:center;justify-content:center;gap:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
      '#lux223-card .lux-brands{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:2px 0 4px}'+
      '#lux223-card .lux-brands .chip{height:38px;min-height:38px;padding:0 2px;font-size:11.5px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
      '#lux223-card .lux-vip{background:var(--fill);border-radius:12px;padding:8px 10px;margin-top:6px}'+
      '#lux223-card .lux-item{background:var(--fill);border-radius:12px;padding:8px 10px;margin-top:6px}'+
      '#lux223-card .lux-h{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}'+
      '#lux223-card .lux-nm{font-weight:800;font-size:13px;line-height:1.3;flex:1 1 auto;min-width:0;overflow-wrap:anywhere}'+
      '#lux223-card .lux-pr{font-weight:800;font-size:12.5px;white-space:nowrap;flex:0 0 auto}'+
      '#lux223-card .lux-meta{margin:3px 0 0;font-size:11px;color:var(--quiet);line-height:1.5;overflow-wrap:anywhere}'+
      '#lux223-card .lux-meta .tag{margin-right:3px}'+
      '#lux223-card .lux-acts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px}'+
      '#lux223-card .lux-acts.one{grid-template-columns:1fr}'+
      '#lux223-card .lux-acts .btn{min-height:40px;padding:4px 6px;font-size:12px;line-height:1.2;white-space:normal;overflow-wrap:anywhere}'+
      '#lux223-card .lux-btnrow{display:flex;justify-content:flex-end;flex:0 0 auto}'+
      '#lux223-card .lux-btnrow .btn{min-height:40px;padding:4px 10px;font-size:12px;line-height:1.2}'+
      '#lux223-card .lux-viprow{display:grid;grid-template-columns:76px 52px 1fr;gap:6px;align-items:center;font-size:11.5px;padding:2px 0}'+
      '#lux223-card .lux-viprow .bar{height:6px;margin:0}'+
      '#lux223-card .lux-bar{height:6px;border-radius:99px;background:var(--fill2);overflow:hidden;margin:5px 0 2px}'+
      '#lux223-card .lux-bar>i{display:block;height:100%;border-radius:99px;background:var(--green)}'+
      '#lux223-card .lux-bar.blue>i{background:var(--blue)}'+
      '#lux223-card .lux-cond{height:6px;border-radius:99px;background:var(--fill2);overflow:hidden;margin:4px 0 2px}'+
      '#lux223-card .lux-cond>i{display:block;height:100%;border-radius:99px;background:var(--amber)}'+
      '#lux223-card .note{margin-top:6px}'+
      '#lux223-card .lux-sec{margin:10px 0 0;font-size:12px;font-weight:800;color:var(--key)}';
    document.head.appendChild(st);
  }catch(e){}
}
function srcName(src){return src==='draw'?'오픈런 드로우':(src==='resell'?'리셀 구매':'부티크 구매');}
function tierStar(t){return t===3?'★★★':(t===2?'★★':(t===1?'★':''));}

/* [B241] 생활 탭 [일상 소품] — 내 소유물 요약(읽기 전용)만 표시. 구매·웨이팅·오픈런·리셀은 백화점 1F/4F에서만 실행. */
function lifeSummaryHtml(s,p){
  if(!s||!p)return '';
  var st;try{st=ensure(s);if(refreshMarket)refreshMarket(s);}catch(e){return '';}
  if(!st)return '';
  var now=Math.floor(s.clock||0);
  var val=_estateValue(s,st);
  var cb=charmBonus(s), sb=socialBonus(s);
  var h='';
  h+='<div class="card lux-card" id="lux223-card" data-sec-key="luxury-panel" data-sec-title="💎 내 명품 컬렉션" data-sec-sum="'+st.owned.length+'점 · 감정가 '+won(val)+'">';
  h+='<h3>💎 내 명품 컬렉션 <small class="muted" style="font-weight:600">HAUTE MAISON</small></h3>';
  h+='<p class="sub" style="margin:2px 0 6px">보유 명품 현황 — 부티크 구매·웨이팅·오픈런 드로우·리셀은 루미에르백화점 1F/4F에서 이용합니다.</p>';
  h+='<div class="kv"><span class="k">보유품</span><span class="v">'+st.owned.length+'점 · 감정가 '+won(val)+'</span></div>';
  h+='<div class="kv"><span class="k">착용 버프</span><span class="v">매력 +'+cb+'/'+CHARM_CAP+' · 사교·계약 +'+r2(sb*100)+'%p</span></div>';
  h+='<div class="kv"><span class="k">누적 실적</span><span class="v">구매 '+st.stats.bought+'건 · 매각 '+st.stats.sold+'건</span></div>';
  if(st.alloc&&now<=st.alloc.expires){
    var ai=CATALOG_MAP[st.alloc.itemId];
    if(ai){
      var hrs=Math.max(1,Math.ceil((st.alloc.expires-now)/60));
      h+='<div class="note">🎉 <b>'+ESC(ai.name)+'</b> '+(st.alloc.via==='draw'?'오픈런 드로우 당첨':'부티크 웨이팅 배정')+' · 정가 '+won(price(s,ai.price))+' · 남은 '+hrs+'시간 — 루미에르백화점 1F에서 수령하세요.</div>';
    }
  }
  if(st.owned.length){
    var arr=st.owned.slice().reverse();
    h+='<div class="pill-row" style="margin-top:6px">'+arr.slice(0,10).map(function(inst){var it=CATALOG_MAP[inst.itemId];if(!it)return '';return '<span class="tag'+(inst.worn?' good':'')+'">'+ESC(it.name)+(inst.worn?' · 착용 중':'')+(inst.vault?' · 🔐':'')+'</span>';}).join('')+(arr.length>10?'<span class="muted">외 '+(arr.length-10)+'점</span>':'')+'</div>';
  }else{
    h+='<div class="note">아직 보유한 명품이 없습니다 — 루미에르백화점 1F 명품 부티크에서 첫 컬렉션을 시작하세요.</div>';
  }
  h+='<div class="note">💎 <b>부티크 구매·VIP 웨이팅·오픈런 드로우</b>는 루미에르백화점 <b>1F 명품 부티크</b>, <b>리셀 매물·정품 감정·착용/매각 관리(내 컬렉션)</b>는 <b>4F 리셀·감정소</b>에서 이용할 수 있어요.</div>';
  h+='</div>';
  return h;
}

function panelHtml(s,p){
  if(!s||!p)return '';
  var st;try{st=ensure(s);refreshMarket(s);}catch(e){return '';}
  if(!st)return '';
  var now=Math.floor(s.clock||0);
  var val=_estateValue(s,st);
  var cb=charmBonus(s), sb=socialBonus(s);
  var h='';
  h+='<div class="card lux-card" id="lux223-card" data-sec-key="luxury-panel" data-sec-title="💎 내 명품 컬렉션" data-sec-sum="'+st.owned.length+'점 · 감정가 '+won(val)+'">';
  h+='<h3>💎 내 명품 컬렉션 <small class="muted" style="font-weight:600">HAUTE MAISON</small></h3>';
  h+='<p class="sub" style="margin:2px 0 6px">⌚ 시계 · 👜 가방 · 💠 하이주얼리 · 🖼️ 리미티드 — 부티크 VIP, 웨이팅, 오픈런 드로우, 리셀 시세, 정품 감정까지.</p>';
  h+='<div class="kv"><span class="k">내 컬렉션</span><span class="v">'+st.owned.length+'점 · 감정가 '+won(val)+'</span></div>';
  h+='<div class="kv"><span class="k">착용 버프</span><span class="v">매력 +'+cb+'/'+CHARM_CAP+' · 사교·계약 +'+r2(sb*100)+'%p</span></div>';
  h+='<div class="kv"><span class="k">누적 실적</span><span class="v">구매 '+st.stats.bought+'건 · 매각 '+st.stats.sold+'건</span></div>';

  /* 배정(수령 대기) 배너 */
  if(st.alloc&&now<=st.alloc.expires){
    var ai=CATALOG_MAP[st.alloc.itemId];
    if(ai){
      var hrs=Math.max(1,Math.ceil((st.alloc.expires-now)/60));
      h+='<div class="note" style="border:1px solid rgba(74,222,128,.5)">🎉 <b>'+ESC(ai.name)+'</b> '+(st.alloc.via==='draw'?'오픈런 드로우 당첨':'부티크 웨이팅 배정')+' · 정가 '+won(price(s,ai.price))+' · 남은 '+hrs+'시간'+
        '<div class="lux-acts one" style="margin-top:6px"><button type="button" class="btn primary" data-a="luxAct" data-do="claim">지금 정가 수령 ('+won(price(s,ai.price))+')</button></div></div>';
    }
  }

  /* 탭 */
  var tabs=[['boutique','🛍️ 부티크·웨이팅'],['draw','🏃 오픈런 드로우'],['resell','🔄 리셀·감정'],['collection','👑 내 컬렉션']];
  h+='<div class="lux-tabs">'+tabs.map(function(t){return '<button type="button" class="chip'+(UI.tab===t[0]?' on':'')+'" data-a="luxAct" data-do="tab" data-tab="'+t[0]+'">'+t[1]+'</button>';}).join('')+'</div>';

  if(UI.tab!=='collection')h+=brandBarHtml();
  if(UI.tab==='boutique')h+=tabBoutique(s,st,p);
  else if(UI.tab==='draw')h+=tabDraw(s,st,p);
  else if(UI.tab==='resell')h+=tabResell(s,st,p);
  else h+=tabCollection(s,st,p);

  h+='</div>';
  return h;
}

function brandBarHtml(){
  var bid=(BRANDS[UI.brand])?UI.brand:'';
  return '<div class="lux-brands">'+BRAND_ORDER.map(function(b){var br=BRANDS[b];return '<button type="button" class="chip'+(bid===b?' on':'')+'" data-a="luxAct" data-do="brand" data-brand="'+b+'">'+br.icon+' '+ESC(br.short)+'</button>';}).join('')+'</div>';
}
function tabBoutique(s,st,p){
  var h='';
  var bid=(BRANDS[UI.brand])?UI.brand:'';
  if(!bid)return '<div class="note">👆 브랜드 칩을 하나 고르면 취급 품목·VIP 등급이 표시됩니다.</div>';
  var br=BRANDS[bid],vp=vipOf(s,bid);
  h+='<div class="lux-vip">';
  h+='<div class="lux-h"><div class="lux-nm">'+br.icon+' '+ESC(br.name)+' <span class="tag '+(vp.tier>=2?'good':'')+'">VIP '+ESC(vp.name)+'</span></div><div class="lux-pr">'+won(vp.spend)+'</div></div>';
  h+='<div class="lux-bar'+(vp.tier>=2?'':' blue')+'"><i style="width:'+vp.pct+'%"></i></div>';
  h+='<div class="lux-meta">'+(vp.nextAt!=null?('다음 등급까지 '+won(Math.max(0,vp.nextAt-vp.spend))+' · 브랜드 실적 = 부티크·배정 정가 매입 누적'):'최고 등급 VVIP/블랙 달성 — 메종 원오브원 웨이팅 등록 가능')+'</div>';
  h+='</div>';
  BRAND_ITEMS[bid].forEach(function(it){
    var pitem=price(s,it.price),rule=TIER_RULES[it.tier];
    var inWait=st.wait.some(function(w){return w.itemId===it.id;});
    var isAlloc=!!(st.alloc&&st.alloc.itemId===it.id&&Math.floor(s.clock||0)<=st.alloc.expires);
    h+='<div class="lux-item">';
    h+='<div class="lux-h"><div class="lux-nm">'+ESC(it.name)+'</div><div class="lux-pr">'+won(pitem)+'</div></div>';
    h+='<div class="lux-meta"><span class="tag">'+ESC(it.tierName)+' '+tierStar(it.tier)+'</span><span class="tag">리셀 ×'+it.resell.toFixed(2)+'</span><span class="tag">연간 '+it.scarcity+'점</span><span class="tag">매력 +'+it.charm+'</span></div>';
    h+='<div class="lux-acts one">';
    if(isAlloc)h+='<button type="button" class="btn primary" data-a="luxAct" data-do="claim">배정 수령 '+won(pitem)+'</button>';
    else if(it.tier===0||(it.tier===1&&vp.tier>=rule.buyVip))h+='<button type="button" class="btn" data-a="luxAct" data-do="buy" data-id="'+it.id+'">정가 구매 '+won(pitem)+'</button>';
    else if(inWait)h+='<button type="button" class="btn" data-a="luxAct" data-do="unwait" data-id="'+it.id+'">웨이팅 중 · 취소</button>';
    else{
      var okv=(rule.waitVip!=null&&vp.tier>=rule.waitVip);
      h+='<button type="button" class="btn" data-a="luxAct" data-do="wait" data-id="'+it.id+'"'+(okv?'':' disabled')+'>'+(okv?'웨이팅 등록':('웨이팅: '+(rule.waitVip>=3?'VVIP/블랙':'VIP 실버')+' 이상'))+'</button>';
    }
    h+='</div></div>';
  });
  if(st.wait.length){
    h+='<div class="note">⏳ <b>웨이팅 리스트</b><br>'+st.wait.map(function(w){var it=CATALOG_MAP[w.itemId];var d=Math.max(0,Math.floor(((s.clock||0)-w.at)/DAY_MIN));return '· '+ESC(it.name)+' — D+'+d+' (매일 배정 추첨 · 배정 시 72시간 내 수령)';}).join('<br>')+'</div>';
  }
  h+='<div class="note">🏛️ VIP 등급 일반→실버→골드→VVIP/블랙 · 브랜드별 누적 실적(×π)으로 승급. 등급이 높을수록 웨이팅 배정 확률↑ · 원오브원은 VVIP/블랙만 웨이팅 가능.</div>';
  return h;
}

function tabDraw(s,st,p){
  var h='';
  var bid=(BRANDS[UI.brand])?UI.brand:'';
  if(!bid)return '<div class="note">👆 브랜드 칩을 하나 고르면 오픈런 드로우 응모 품목이 표시됩니다 — 응모 무료 · <b>1일 1회</b> · 월 최대 '+DRAW_MONTH_CAP+'회.</div>';
  var d=DT(s),dayKey=d.dayKey,mk=monthKeyOf(s);
  if(st.draw.monthKey!==mk){st.draw.monthKey=mk;st.draw.wins=0;}
  var drawnToday=(st.draw.dayKey===dayKey);
  var wins=st.draw.wins;
  h+='<div class="note">🏃 <b>오픈런 드로우</b> — 하이엔드·메종 원오브원 한정판. 응모 무료 · <b>1일 1회</b> · <b>월 당첨 최대 '+DRAW_MONTH_CAP+'회</b> · 당첨 시 48시간 내 정가 수령(리셀 프리미엄 가능, 수량 캡으로 차익 제한).</div>';
  h+='<div class="kv"><span class="k">오늘 응모</span><span class="v">'+(drawnToday?'완료 (1/1)':'가능 (0/1)')+'</span></div>';
  h+='<div class="kv"><span class="k">이번 달 당첨</span><span class="v">'+wins+' / '+DRAW_MONTH_CAP+'</span></div>';
  CATALOG.filter(function(it){return it.drawable&&it.brand===bid;}).forEach(function(it){
    var pitem=price(s,it.price),vip=vipOf(s,it.brand).tier,ch=drawChance(it.tier,vip);
    var isAlloc=!!(st.alloc&&st.alloc.itemId===it.id&&Math.floor(s.clock||0)<=st.alloc.expires);
    var blocked=(!isAlloc)&&(drawnToday||wins>=DRAW_MONTH_CAP);
    h+='<div class="lux-item"><div class="lux-h"><div class="lux-nm">'+ESC(it.name)+'</div><div class="lux-pr">'+won(pitem)+'</div></div>';
    h+='<div class="lux-meta"><span class="tag">'+ESC(it.tierName)+' '+tierStar(it.tier)+'</span><span class="tag">'+BRANDS[it.brand].short+'</span><span class="tag">당첨 '+r2(ch*100)+'%</span><span class="tag">리셀 ×'+it.resell.toFixed(2)+'</span></div>';
    h+='<div class="lux-acts one">';
    if(isAlloc)h+='<button type="button" class="btn primary" data-a="luxAct" data-do="claim">배정 수령 '+won(pitem)+'</button>';
    else h+='<button type="button" class="btn" data-a="luxAct" data-do="draw" data-id="'+it.id+'"'+(blocked?' disabled':'')+'>'+(blocked?(drawnToday?'오늘 응모 완료':'월 당첨 한도 도달'):'🏃 오픈런 응모 (정가 '+won(pitem)+')')+'</button>';
    h+='</div></div>';
  });
  return h;
}

function tabResell(s,st,p){
  var h='';
  var bid=(BRANDS[UI.brand])?UI.brand:'';
  var m=refreshMarket(s)||st.market;
  h+='<div class="lux-vip"><div class="lux-meta" style="font-weight:800;color:var(--key);margin:0 0 2px">📈 오늘의 리셀 시세 <span class="muted" style="font-weight:600">경기·소비심리 '+Math.round(m.sent)+' · 트렌드 해시</span></div>';
  CAT_ORDER.forEach(function(cat){
    var tr=trendOf(st,cat),pct=Math.round(clamp((tr-0.85)/0.35,0,1)*100);
    h+='<div class="lux-viprow"><span>'+CATS[cat].icon+' '+CATS[cat].name+'</span><span class="tag">×'+tr.toFixed(2)+'</span><span class="bar'+(tr>=1?' green':'')+'" style="height:6px"><i style="width:'+pct+'%"></i></span></div>';
  });
  h+='</div>';
  if(!bid){h+='<div class="note">👆 브랜드 칩을 하나 고르면 오늘의 리셀 매물이 표시됩니다.</div>';return h;}
  var list=resellList(s).filter(function(L){var it=CATALOG_MAP[L.itemId];return it&&it.brand===bid;});
  h+='<div class="lux-sec">🔄 '+ESC(BRANDS[bid].short)+' 오늘의 리셀 매물 ('+list.length+'건)</div>';
  if(!list.length)h+='<div class="note">오늘은 이 브랜드의 리셀 매물이 없습니다 — 내일 새 매물이 올라옵니다.</div>';
  list.forEach(function(L){
    var it=CATALOG_MAP[L.itemId];
    h+='<div class="lux-item">';
    h+='<div class="lux-h"><div class="lux-nm">'+ESC(it.name)+'</div><div class="lux-pr">'+won(L.ask)+'</div></div>';
    h+='<div class="lux-meta"><span class="tag">'+ESC(it.tierName)+'</span><span class="tag '+(L.fullSet?'good':'bad')+'">'+(L.fullSet?'풀세트 (박스+보증서)':'풀세트 누락')+'</span><span class="tag">상태 '+L.cond+'</span><span class="tag">'+BRANDS[it.brand].short+'</span></div>';
    h+='<div class="lux-acts">';
    h+='<button type="button" class="btn" data-a="luxAct" data-do="resbuy" data-id="'+it.id+'" data-app="1">🔎 정품 감정 구매 '+won(L.totalApp)+'</button>';
    h+='<button type="button" class="btn" data-a="luxAct" data-do="resbuy" data-id="'+it.id+'" data-app="0">미감정 구매 '+won(L.ask)+'</button>';
    h+='</div></div>';
  });
  h+='<div class="note">🔎 정품 감정 = 100% 정품(수수료 3%) · 미감정 구매는 가품 위험(등급별 8~18%) · 매각 수수료 8~12% · 30일 내 단타 매각은 신품 감가(×0.82).</div>';
  return h;
}

function tabCollection(s,st,p){
  var h='';
  if(!st.owned.length)return '<div class="note">👑 아직 보유한 명품이 없습니다 — 부티크 · 오픈런 드로우 · 리셀로 첫 컬렉션을 시작하세요.</div>';
  var arr=st.owned.slice().reverse();
  arr.forEach(function(inst){
    var it=CATALOG_MAP[inst.itemId],cat=CATS[it.cat];
    var net=inst.fake?0:resaleNetSt(s,st,inst);
    var careCost=Math.round(price(s,it.price)*cat.carePct);
    var fee=inst.appraised?0:appraiseFeeOf(s,inst,it);
    var bd=DT(s,inst.boughtAt);
    var tags='<span class="tag">'+ESC(it.tierName)+'</span>';
    if(inst.worn)tags+='<span class="tag good">착용 중</span>';
    if(inst.vault)tags+='<span class="tag">🔐 금고</span>';
    if(inst.fakeKnown&&inst.fake)tags+='<span class="tag bad">가품 판정</span>';
    else if(inst.fakeKnown)tags+='<span class="tag good">정품 감정</span>';
    else tags+='<span class="tag">미감정</span>';
    tags+='<span class="tag '+(isFullSet(inst)?'good':'bad')+'">'+(isFullSet(inst)?'풀세트':'부분(박스·보증서 누락)')+'</span>';
    h+='<div class="lux-item" data-uid="'+ESC(inst.uid)+'">';
    h+='<div class="lux-h"><div class="lux-nm">'+ESC(it.name)+'</div><div class="lux-pr">'+(inst.fake&&inst.fakeKnown?'거래 불가':won(net))+'</div></div>';
    h+='<div class="lux-meta">'+tags+'</div>';
    h+='<div class="lux-meta">SN '+ESC(inst.serial)+' · '+bd.y+'.'+(bd.m<10?'0':'')+bd.m+'.'+(bd.d<10?'0':'')+bd.d+' '+srcName(inst.source)+' · 매입 '+won(inst.price)+'</div>';
    h+='<div class="lux-cond"><i style="width:'+inst.cond+'%"></i></div>';
    h+='<div class="lux-meta">상태 '+inst.cond+'/100 · '+cat.careName+' '+won(careCost)+' → +'+cat.careGain+'</div>';
    h+='<div class="lux-acts">';
    if(inst.fakeKnown&&inst.fake){
      h+='<button type="button" class="btn" data-a="luxAct" data-do="discard" data-uid="'+ESC(inst.uid)+'">🗑️ 가품 폐기</button>';
    }else{
      h+='<button type="button" class="btn'+(inst.worn?' primary':'')+'" data-a="luxAct" data-do="wear" data-uid="'+ESC(inst.uid)+'">'+(inst.worn?'착용 해제':'✨ 착용 (매력 +'+it.charm+')')+'</button>';
      h+='<button type="button" class="btn" data-a="luxAct" data-do="care" data-uid="'+ESC(inst.uid)+'"'+(inst.cond>=100?' disabled':'')+'>🧼 '+ESC(cat.careName)+' '+won(careCost)+'</button>';
      if(!inst.appraised)h+='<button type="button" class="btn" data-a="luxAct" data-do="appraise" data-uid="'+ESC(inst.uid)+'">🔎 정품 감정 '+won(fee)+'</button>';
      h+='<button type="button" class="btn" data-a="luxAct" data-do="vault" data-uid="'+ESC(inst.uid)+'">'+(inst.vault?'🔓 금고에서 꺼내기':'🔐 금고 보관')+'</button>';
      h+='<button type="button" class="btn" data-a="luxAct" data-do="sell" data-uid="'+ESC(inst.uid)+'">💰 매각 '+won(net)+'</button>';
    }
    h+='</div></div>';
  });
  h+='<div class="note">✨ 착용 버프는 매력·사교·비즈니스 계약 성공률에 소폭 작용합니다(매력 상한 +'+CHARM_CAP+' · 계약 성공률 상한 +'+r2(SOCIAL_CAP*100)+'%p). 상태가 낮을수록 리셀가가 하락하며 오버홀·폴리싱·레더 케어·광택·보존 케어로 회복됩니다. 금고 보관은 착용 마모를 막고 세대 승계 시 그대로 상속됩니다.</div>';
  return h;
}

/* ─────────────────────────── sim 래핑 (engine-sim.js 무수정 통합) ─────────────────────────── */
function luxuryDetail(s){
  var st=ensure(s);var rows=[];
  st.owned.forEach(function(inst){
    var it=CATALOG_MAP[inst.itemId];
    var net=inst.fake?0:resaleNetSt(s,st,inst);
    rows.push({name:it.name+(inst.worn?' (착용 중)':'')+(inst.vault?' 🔐':''),v:net,sub:it.tierName+' · '+BRANDS[it.brand].short+' · SN '+inst.serial+' · 상태 '+inst.cond+'/100 · '+(isFullSet(inst)?'풀세트':'부분')+' · 매입 '+won(inst.price)+(inst.fake?' · 가품':(inst.appraised?'':' · 미감정'))});
  });
  var sum=0;rows.forEach(function(r){sum+=r.v;});
  return {key:'luxury',label:'명품 컬렉션 ('+rows.length+'점 · 감정가)',rows:rows,total:sum,note:rows.length?'명품 컬렉션 감정가 = 리셀 시세 × 상태 × 풀세트 − 수수료 (실현가치 기준 · 금고 포함).':'보유 내역 없음 — 생활 탭 💎 명품관에서 시작하세요.'};
}
function wrapSim(){
  var sim=SIM();if(!sim)return false;
  if(sim.__luxB223Wrapped)return true;
  sim.__luxB223Wrapped=true;
  var _ab=sim.assetBreakdown;
  if(typeof _ab==='function'){
    sim.assetBreakdown=function(s){
      var ab=_ab.apply(this,arguments);
      try{
        var st=ensure(s);var lv=st?_estateValue(s,st):0;
        if(lv>0&&ab&&Array.isArray(ab.items)){
          var n=0;st.owned.forEach(function(i){if(!i.fake)n++;});
          ab.items.push({key:'luxury',label:'명품 컬렉션 ('+n+'점 · 감정가)',v:lv});
          ab.assets=(ab.assets||0)+lv;ab.net=(ab.net||0)+lv;ab.total=(ab.total||0)+lv;
        }
      }catch(eLuxAb){}
      return ab;
    };
  }
  var _nw=sim.netWorth;
  if(typeof _nw==='function'){
    sim.netWorth=function(s){
      var v=_nw.apply(this,arguments);
      try{var st=ensure(s);if(st)v+=_estateValue(s,st);}catch(eLuxNw){}
      return v;
    };
  }
  var _nwn=sim.netWorthNet;
  if(typeof _nwn==='function'){
    sim.netWorthNet=function(s){
      try{return Math.round(sim.netWorth(s)-(sim.debtTotalOf?sim.debtTotalOf(s):0));}catch(eLuxNwn){return _nwn.apply(this,arguments);}
    };
  }
  var _rw=sim.realWealthSummary;
  if(typeof _rw==='function'){
    sim.realWealthSummary=function(s){
      var r=_rw.apply(this,arguments);
      try{
        var st=ensure(s);var lv=st?_estateValue(s,st):0;
        var P=(sim.priceIndexOf?sim.priceIndexOf(s):1)||1;
        var rv=Math.round(lv/P);
        if(r&&rv>0){r.real=(r.real||0)+rv;r.realAssets=(r.realAssets||0)+rv;r.nominal=(r.nominal||0)+lv;r.luxuryReal=rv;r.luxuryNominal=lv;}
      }catch(eLuxRw){}
      return r;
    };
  }
  var _abd=sim.assetBreakdownDetails;
  if(typeof _abd==='function'){
    sim.assetBreakdownDetails=function(s,key){
      if(key==='luxury'){try{return luxuryDetail(s);}catch(eLuxD){}}
      return _abd.apply(this,arguments);
    };
  }
  var _ec=sim.effCharm;
  if(typeof _ec==='function'){
    sim.effCharm=function(s){
      var v=_ec.apply(this,arguments);
      try{var cb=charmBonus(s);if(cb>0)v=Math.min(120,Math.round(v+cb));}catch(eLuxEc){}
      return v;
    };
  }
  return true;
}

/* dailyBus 등록 — 웨이팅 배정·시세 갱신·배정 만료·착용 마모 */
function registerBus(){
  try{
    var sim=SIM();
    if(sim&&sim.dailyBus&&sim.dailyBus.register){
      sim.dailyBus.register('luxuryB223',70,function(s,d){try{return dailyTick(s,d);}catch(e){return null;}});
    }
  }catch(e){}
}

try{injectCss();}catch(e){}
try{wrapSim();}catch(e){}
try{registerBus();}catch(e){}

root.RW_LUXURY={
  v:VERSION,mark:MARK,
  CATS:CATS,CAT_ORDER:CAT_ORDER,TIERS:TIER_NAMES,TIER_RULES:TIER_RULES,BRANDS:BRANDS,BRAND_ORDER:BRAND_ORDER,BRAND_ITEMS:BRAND_ITEMS,CATALOG:CATALOG,CATALOG_MAP:CATALOG_MAP,
  VIP_NAMES:VIP_NAMES,VIP_BASE:VIP_BASE,FEE_BY_TIER:FEE_BY_TIER,FAKE_RATE:FAKE_RATE,SHORT_HOLD_MULT:SHORT_HOLD_MULT,SHORT_HOLD_MIN:SHORT_HOLD_MIN,NOFULLSET_MULT:NOFULLSET_MULT,APPRAISE_PCT:APPRAISE_PCT,CHARM_CAP:CHARM_CAP,SOCIAL_CAP:SOCIAL_CAP,DRAW_MONTH_CAP:DRAW_MONTH_CAP,DRAW_BASE:DRAW_BASE,ALLOC_WAIT_MIN:ALLOC_WAIT_MIN,ALLOC_DRAW_MIN:ALLOC_DRAW_MIN,
  ensure:ensure,vipOf:vipOf,vipName:vipName,waitChance:waitChance,drawChance:drawChance,refreshMarket:refreshMarket,trendOf:trendOf,
  price:price,resaleGross:resaleGross,resaleNet:resaleNet,estateValue:estateValue,genuineCount:genuineCount,inheritValueOf:inheritValueOf,prestigeOf:prestigeOf,charmBonus:charmBonus,socialBonus:socialBonus,businessBonus:businessBonus,
  boutiqueBuy:boutiqueBuy,joinWait:joinWait,cancelWait:cancelWait,claim:claim,drawEnter:drawEnter,listingOf:listingOf,resellList:resellList,resellBuy:resellBuy,appraise:appraise,appraiseFeeOf:appraiseFeeOf,sell:sell,discard:discard,care:care,wearToggle:wearToggle,vaultToggle:vaultToggle,
  dailyTick:dailyTick,act:act,panelHtml:panelHtml,lifeSummaryHtml:lifeSummaryHtml,UI:UI,
  _t:{hash01:hash01,roll:roll,condMult:condMult,isFullSet:isFullSet,effectiveResellMult:effectiveResellMult,feeRateOf:feeRateOf,monthKeyOf:monthKeyOf,addInstance:addInstance,findInst:findInst,wornItems:wornItems,luxuryDetail:luxuryDetail,wrapSim:wrapSim,registerBus:registerBus}
};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RW_LUXURY;
})(typeof window!=='undefined'?window:globalThis);
