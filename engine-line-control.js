/* [B282] 👑 회사 장악률 · 기관 장악률 (실질 장악 / 완전 장악) — RW_LINE_CONTROL v b282-1.0.0
 * 사용자 확정 기획(2027-01-02 07:16~07:20 KST):
 *  1) 장악률 3줄 계산 — B281 TO 단일 소스(RW_LINE_HEADCOUNT.usageOf/totalSeatCap) 그대로 사용, 본체(p.job) 포함.
 *      · 수뇌부 장악률   = (Lv.5 + Lv.4 내 라인 인원) ÷ (Lv.5 + Lv.4 정원)      [외교부 Lv.6 장관은 Lv.5 이상으로 수뇌부 합산]
 *      · 중간간부 장악률 = (Lv.3 + Lv.2 내 라인 인원) ÷ (Lv.3 + Lv.2 정원)
 *      · 전체 장악률     = (전 직급 내 라인 인원) ÷ totalSeatCap(entityRef)
 *  2) 장악 단계 판정
 *      · 미장악(기본) / 🟡 영향력 = 전체 30%↑ 또는 수뇌부 1명↑
 *      · 🔑 실질 장악 = 수뇌부 장악률 > 50% (실제 과반: used*2 > cap — cap 2명이면 2/2=100% 여야 과반)
 *      · 👑 완전 장악 = 실질 장악 AND 중간간부 장악률 >= 70% (used*100 >= cap*70)
 *      → 사원·대리(Lv.1)까지 안 채워도 실질 실세(수뇌부·중간간부) 인정.
 *  3) 단계별 효과(전부 엔진 실연동) — EFFECTS 표가 단일 소스
 *      · 실질 장악: 🤝 추천 특채 비용 ×0.75(−25%) · 성공률 +15%p · 발주·수의계약 우대 +5%p · 신용 +5 · B278 빈 자리 우선 노출(prio 1)
 *                   리스크: 노출도 월 +0.5 (소폭↑)
 *      · 완전 장악: 🤝 추천 특채 비용 ×0.50(−50%) · 성공률 +30%p · 🕵️ 비리 특채 적발률 ×0.55 · 내부 감사·징계 방어(lobbyRisk ×0.5)
 *                   · 발주·수의계약 우대 +12%p · 신용 +12 · B278 자리 승계 최우선권(prio 2 · TTL 2배 · 같은 기업 재직자 우선)
 *                   리스크: 노출도 월 +1.0 · 외부 압박(국정감사·검찰·공정위) 판정 → 적발 시 노출 +10 + 연쇄 수사(노출 100 → B221 비선 수사) + 경고 피드
 *  4) UI — B281 `🧮 기관·기업별 직급 정원(TO)` 각 기관/기업 카드의 TO 줄 바로 아래에 장악률 배지 + 3줄 게이지 + 효과/리스크 한 줄
 *      공공기관(354곳)·외교부·검찰 = `기관 장악률`, 일반 기업(35개사) = `회사 장악률`
 *  - 돈 복사 0: 이 모듈은 어떤 현금도 만들거나 쓰지 않는다(월간 압박 Δcash 0).
 *  - 독립 모듈(engine-line-control.js) — engine-line-headcount.js 카드 훅 · engine-line-specialhire.js 비용/확률/적발 훅
 *      · engine-line-succession.js 빈 자리 우선순위 훅 · engine-line-career.js 로비 적발 위험/powers 훅 + index.html 스크립트 1줄.
 *  [B289] 장악률 게이지 표시·강조 정합(모듈 버전 문자열은 b282-1.0.0 유지 — B282 테스트 계약 · 동작 추가 0):
 *      · 초록 강조(lc282-on)는 반올림 pct 가 아니라 정확 정수 판정(rowJudge = meetsMajority/meetsMid70/meetsAll30)로만.
 *      · 반올림 표시가 판정과 어긋나는 니어미스만 정확 표기(소수 1자리 버림) — 71/102 → `69.6% · 1석 부족`(다음 문턱 행만 「N석 부족」) · 30/101(완전 장악) → `29.7%`.
 *      · 기준을 충족한 기존 표기(10/18(56%) · 72/102(71%) · 82/256(32%) · 10/256(4%) 등)는 B282 그대로.
 */
(function(root){'use strict';
var VERSION='b282-1.0.0';
var DAY_MIN=1440;
var CYCLE_DAYS=30;              /* 월간 점검 주기(30일) */
var TOP_MIN_LEVEL=4;            /* 수뇌부 = Lv.5 + Lv.4 (Lv.6 이상도 수뇌부 합산) — 외교부·검찰 */
var MID_LEVELS={2:1,3:1};       /* 중간간부 = Lv.3 + Lv.2 */
/* [B309] 기업·공공기관 장악률 분모 — 직급별 TO(새 사다리) 기준:
 *   수뇌부 = 임원 직급(기업 상무·전무·부사장·사장 / 공공기관 상임이사·부사장·사장) → Lv.6 이상
 *   중간간부 = 부장·차장·과장 (Lv.5·4·3) · 말단 = 대리·사원(행원) (Lv.2·1) */
var CORP_TOP_MIN_LEVEL=6, CORP_MID_LEVELS={3:1,4:1,5:1};
var PUB_TOP_MIN_LEVEL=6, PUB_MID_LEVELS={3:1,4:1,5:1};
/* [B309] 외교부 8단계: 수뇌부 = 대사(5)·2차관(6)·1차관(7)·장관(8) · 중간간부 = 참사관(2)·공사참사관(3)·공사(4) · 말단 = 서기관(1) */
var DIPLO_TOP_MIN_LEVEL=5, DIPLO_MID_LEVELS={2:1,3:1,4:1};
/* [B309] 검찰 7단계: 수뇌부 = 차장검사(4)·검사장(5)·고검장(6)·검찰총장(7) · 중간간부 = 부부장검사(2)·부장검사(3) · 말단 = 평검사(1) */
var LEGAL_TOP_MIN_LEVEL=4, LEGAL_MID_LEVELS={2:1,3:1};
function roleOf(prof,lv){
 var tr=prof&&prof.track;lv=Math.floor(+lv||0);
 if(tr==='corp'){if(lv>=CORP_TOP_MIN_LEVEL)return 'top';if(CORP_MID_LEVELS[lv])return 'mid';return 'low';}
 if(tr==='pubcorp'){if(lv>=PUB_TOP_MIN_LEVEL)return 'top';if(PUB_MID_LEVELS[lv])return 'mid';return 'low';}
 if(tr==='diplo'){if(lv>=DIPLO_TOP_MIN_LEVEL)return 'top';if(DIPLO_MID_LEVELS[lv])return 'mid';return 'low';}
 if(tr==='legal'){if(lv>=LEGAL_TOP_MIN_LEVEL)return 'top';if(LEGAL_MID_LEVELS[lv])return 'mid';return 'low';}
 if(lv>=TOP_MIN_LEVEL)return 'top';if(MID_LEVELS[lv])return 'mid';return 'low';
}
var MID_PCT_MIN=70;             /* 완전 장악 — 중간간부 70%↑ */
var ALL_PCT_MIN=30;             /* 영향력 — 전체 30%↑ */

/* 단계 ID · 표시 */
var STAGES={
 none:{id:'none',label:'미장악',badge:'미장악'},
 influence:{id:'influence',label:'영향력',badge:'🟡 영향력'},
 substantial:{id:'substantial',label:'실질 장악',badge:'🔑 실질 장악'},
 full:{id:'full',label:'완전 장악',badge:'👑 완전 장악'}
};
/* 단계별 효과 단일 소스 */
var EFFECTS={
 none:{refCostMult:1,refChanceAdd:0,detMult:1,lobbyRiskMult:1,favor:0,credit:0,seatPrio:0,expPerCycle:0,pressure:false,successionFirst:false},
 influence:{refCostMult:1,refChanceAdd:0,detMult:1,lobbyRiskMult:1,favor:0,credit:0,seatPrio:0,expPerCycle:0,pressure:false,successionFirst:false},
 substantial:{refCostMult:0.75,refChanceAdd:0.15,detMult:1,lobbyRiskMult:1,favor:0.05,credit:5,seatPrio:1,expPerCycle:0.5,pressure:false,successionFirst:false},
 full:{refCostMult:0.50,refChanceAdd:0.30,detMult:0.55,lobbyRiskMult:0.5,favor:0.12,credit:12,seatPrio:2,expPerCycle:1.0,pressure:true,successionFirst:true}
};
var EXP_SUB_CYCLE=EFFECTS.substantial.expPerCycle;   /* 월 +0.5 */
var EXP_FULL_CYCLE=EFFECTS.full.expPerCycle;         /* 월 +1.0 */
var PRESS_BASE=0.15;            /* 외부 압박 기본 판정 확률 */
var PRESS_EXP_DIV=400;          /* 노출도 1당 +0.25%p · 노출 100 → +25%p (상한 50%) */
var PRESS_MAX=0.50;
var PRESS_EXP_ADD=10;           /* 외부 압박 적발 시 노출도 대폭 상승 */
var PRESS_AGENCIES=['국정감사','검찰 수사','공정위 조사'];

/* ─────────────────────────── 공용 헬퍼 (기존 모듈과 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function HC(){return root.RW_LINE_HEADCOUNT||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function zHash(str){var sim=SIM();var f=(sim&&sim.zHash32)||INT().zHash;if(!f)return 2166136261;var h=0;try{h=f(String(str))>>>0;}catch(e){h=2166136261;}return h;}
function h01(str){return (zHash(str)%100000)/100000;}
/* [B305] 렌더 1회 범위 메모 헬퍼(engine-line-career 패널Html 진입에서 스코프 설정) */
function _pmGet(){try{return root.__RW_PANEL_MEMO__||null;}catch(e){return null;}}
/* [B316] 틱 읽기 전용 구간 메모 스코프 — 이미 렌더 메모가 있으면 그대로 사용, 없으면 이 호출 동안만 임시 메모.
 *  contractBonus·runCycle 처럼 상태를 바꾸지 않는 전수 조회에서 controlOfProf/ratesOf/usageOf 재계산 폭주를 막는다(결과 동일). */
function _withMemo(fn){
 var had=null;try{had=root.__RW_PANEL_MEMO__||null;}catch(e){}
 if(had)return fn();
 try{root.__RW_PANEL_MEMO__={};}catch(e2){}
 try{return fn();}finally{try{root.__RW_PANEL_MEMO__=null;}catch(e3){}}
}

/* ─────────────────────────── 상태(구세이브 호환) ─────────────────────────── */
function ensureCtl(pp){
 if(!pp||typeof pp!=='object')return null;
 if(!pp.lc282||typeof pp.lc282!=='object')pp.lc282={v:1,stats:{},lastCycle:null};
 var st=pp.lc282;st.v=1;
 if(!st.stats||typeof st.stats!=='object')st.stats={};
 var ks=['cycles','exposureAdded','externalHits','investigations','substantial','full'];
 for(var i=0;i<ks.length;i++)if(typeof st.stats[ks[i]]!=='number'||!isFinite(st.stats[ks[i]]))st.stats[ks[i]]=0;
 if(st.lastCycle===undefined)st.lastCycle=null;
 if(st.lastCycle!==null&&(typeof st.lastCycle!=='number'||!isFinite(st.lastCycle)))st.lastCycle=null;
 return st;
}

/* ─────────────────────────── 3줄 장악률 계산 ─────────────────────────── */
function pctOf(used,cap){if(!(cap>0))return 0;return Math.round(used*100/cap);}
function meetsMajority(used,cap){return cap>0&&used*2>cap;}                 /* 실제 과반 — cap 2면 2/2(100%)여야 통과 */
function meetsMid70(used,cap){return cap>0&&used*100>=cap*MID_PCT_MIN;}      /* 중간간부 70%↑ */
function meetsAll30(used,cap){return cap>0&&used*100>=cap*ALL_PCT_MIN;}      /* 전체 30%↑ */
/* [B289] 행별 정확 판정 — 표시 반올림과 무관하게 초록 강조(lc282-on)를 결정 */
function rowJudge(key,used,cap){
 if(key==='top')return meetsMajority(used,cap);
 if(key==='mid')return meetsMid70(used,cap);
 if(key==='all')return meetsAll30(used,cap);
 return false;
}
/* [B289] 기준까지 남은 좌석 수(니어미스 표기용) — top 과반=floor(cap/2)+1 · mid 70%=ceil(cap*0.7) · all 30%=ceil(cap*0.3) */
function rowShort(key,used,cap){
 if(!(cap>0))return 0;
 if(key==='top')return Math.floor(cap/2)+1-used;
 if(key==='mid')return Math.ceil(cap*MID_PCT_MIN/100)-used;
 if(key==='all')return Math.ceil(cap*ALL_PCT_MIN/100)-used;
 return 0;
}
/* [B289] 소수 1자리 버림 표기 — 71/102 → 69.6 (반올림으로 70%가 되는 것 방지) */
function pctAcc1(used,cap){if(!(cap>0))return 0;return Math.floor((+used||0)*1000/(+cap))/10;}
function decideStage(r){
 if(!r)return 'none';
 var topMaj=meetsMajority(r.top.used,r.top.cap);
 if(topMaj&&meetsMid70(r.mid.used,r.mid.cap))return 'full';
 if(topMaj)return 'substantial';
 if(meetsAll30(r.all.used,r.all.cap)||r.top.used>=1)return 'influence';
 return 'none';
}
function ratesOf(s,prof){
 var hc=HC();if(!hc||!prof||!hc.usageOf)return null;
 var maxLv=prof.maxLevel||5;
 var top={used:0,cap:0},mid={used:0,cap:0},low={used:0,cap:0},all={used:0,cap:0};
 var dynCaps=(hc.capsOf)?hc.capsOf(s,prof):null; /* [B302] 매출 연동 동적 정원 반영 — 실질/완전 장악 분모 최신화 */
 for(var lv=1;lv<=maxLv;lv++){
  var cap=dynCaps?(+dynCaps[lv]||0):(+((prof.caps||{})[lv])||0);if(cap<=0)continue;
  var u=hc.usageOf(s,prof,lv,null,cap)||{used:0};
  var used=+u.used||0;
  all.used+=used;all.cap+=cap;
   if(roleOf(prof,lv)==='top'){top.used+=used;top.cap+=cap;}
  else if(roleOf(prof,lv)==='mid'){mid.used+=used;mid.cap+=cap;}
  else if(roleOf(prof,lv)==='low'){low.used+=used;low.cap+=cap;}
 }
 top.pct=pctOf(top.used,top.cap);mid.pct=pctOf(mid.used,mid.cap);all.pct=pctOf(all.used,all.cap);low.pct=pctOf(low.used,low.cap);
 return {top:top,mid:mid,low:low,all:all,maxLevel:maxLv};
}
function unitOf(prof){return (prof&&prof.track==='corp')?'회사 장악률':'기관 장악률';}
function controlOfProf0(s,prof,pre){
 try{
  if(!prof)return null;
  var r=pre||ratesOf(s,prof);if(!r)return null;
  var stg=decideStage(r);var eff=EFFECTS[stg];
  return {key:prof.key,track:prof.track,id:prof.id,name:prof.name||'',unit:unitOf(prof),stage:stg,stageLabel:STAGES[stg].label,badge:STAGES[stg].badge,
   top:r.top,mid:r.mid,low:r.low,all:r.all,eff:eff,effId:stg,
   active:(stg==='substantial'||stg==='full')};
 }catch(e){return null;}
}
function controlAt0(s,trackId,entityId,extra){
 try{
  var hc=HC();if(!hc||!hc.profileOf||!trackId)return null;
  if(trackId==='diplo'||trackId==='legal')return controlOfProf(s,hc.profileOf(trackId,''));
  var id=(entityId==null?'':String(entityId));
  return controlOfProf(s,hc.profileOf(trackId,id,extra||null));
 }catch(e){return null;}
}
function controlForCareer(s,c){
 try{
  var hc=HC();if(!hc||!hc.profileOfCareer||!c)return null;
  var prof=hc.profileOfCareer(s,c);if(!prof)return null;
  return controlOfProf(s,prof);
 }catch(e){return null;}
}
function stageAt(s,trackId,entityId,extra){var c=controlAt(s,trackId,entityId,extra);return c?c.stage:'none';}

/* ─────────────────────────── 효과 보정 훅 (specialhire · succession · career) ─────────────────────────── */
function referralMod(s,trackId,entityId,extra){
 var c=null;try{c=controlAt(s,trackId,entityId,extra);}catch(e){}
 var stg=c?c.stage:'none';var e=EFFECTS[stg]||EFFECTS.none;
 return {stage:stg,costMult:e.refCostMult,chanceAdd:e.refChanceAdd,detectMult:e.detMult,name:c?c.name:''};
}
function careerMods(s,c){
 var ctl=null;try{ctl=controlForCareer(s,c);}catch(e){}
 var stg=ctl?ctl.stage:'none';var e=EFFECTS[stg]||EFFECTS.none;
 return {stage:stg,detMult:e.detMult,lobbyRiskMult:e.lobbyRiskMult,name:ctl?ctl.name:''};
}
function seatPriority(s,seat){
 try{
  if(!seat||!seat.track)return 0;
  var tr=seat.track;if(tr!=='pubcorp'&&tr!=='corp'&&tr!=='diplo'&&tr!=='legal')return 0;
  var id=(tr==='diplo'||tr==='legal')?'':(seat.entityId||'');
  var extra=(tr==='corp'&&seat.cat)?{cat:seat.cat}:null;
  var c=controlAt(s,tr,id,extra);return c?c.eff.seatPrio:0;
 }catch(e){return 0;}
}
/* 발주·수의계약 우대(공공기관 favor) · 신용(기업 credit) 합산 — 실질/완전 장악 기관·기업만 */
function contractBonus0(s){
 var out={favor:0,credit:0,substantial:0,full:0,list:[]};
 try{
  var hc=HC();if(!hc||!hc.collectProfiles)return out;
  _withMemo(function(){ /* [B316] 전수 조회 1회 메모 스코프 — 프로필 391곳 × 직급 usageOf 재스캔 제거 */
   var arr=hc.collectProfiles(s)||[];
   for(var i=0;i<arr.length;i++){
    var pr=arr[i].prof;var c=controlOfProf(s,pr);if(!c)continue;
    if(c.stage!=='substantial'&&c.stage!=='full')continue;
    if(c.track==='corp')out.credit+=+c.eff.credit||0;
    else if(c.track==='pubcorp')out.favor+=+c.eff.favor||0;
    if(c.stage==='full')out.full++;else out.substantial++;
    out.list.push({key:c.key,name:c.name,track:c.track,stage:c.stage});
   }
  });
  out.favor=Math.round(out.favor*100)/100;out.credit=Math.round(out.credit);
 }catch(e){}
 return out;
}
/* [B305] 렌더 1회 메모 — 같은 기관·기업 장악률을 후보·패널·현황판이 반복 계산하지 않는다 */
function controlOfProf(s,prof,pre){var m=_pmGet();if(m&&prof&&prof.key){var k='ctl.p|'+prof.key;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];var r=controlOfProf0(s,prof,pre);m[k]=r;return r;}return controlOfProf0(s,prof,pre);}
function controlAt(s,trackId,entityId,extra){var m=_pmGet();if(m&&trackId){var k='ctl.at|'+trackId+'|'+(entityId==null?'':String(entityId))+'|'+(extra&&extra.cat?String(extra.cat):'');if(Object.prototype.hasOwnProperty.call(m,k))return m[k];var r=controlAt0(s,trackId,entityId,extra);m[k]=r;return r;}return controlAt0(s,trackId,entityId,extra);}
function contractBonus(s){var m=_pmGet();if(m){if(Object.prototype.hasOwnProperty.call(m,'ctl.cb'))return m['ctl.cb'];return m['ctl.cb']=contractBonus0(s);}return contractBonus0(s);}

/* ─────────────────────────── 월간 장악 압박 (노출도·외부 압박·연쇄 수사) ─────────────────────────── */
function cycleOf(s){try{var day=Math.floor(((s&&s.clock)||0)/DAY_MIN);return Math.floor(day/CYCLE_DAYS);}catch(e){return 0;}}
function runCycle(s,cycle){
 var out={cycle:cycle,skipped:false,expAdded:0,hits:0,investigations:0,entries:[],exposure:0};
 try{
  var pp=s&&s.proxyPol;if(!s||!s.player||!pp||!pp.nodes)return null;
  var st=ensureCtl(pp);if(!st)return null;
  if(typeof cycle!=='number'||!isFinite(cycle))cycle=cycleOf(s);
  if(st.lastCycle!==null&&cycle<=st.lastCycle){out.skipped=true;out.exposure=pp.exposure||0;return out;}
  var hc=HC();if(!hc||!hc.collectProfiles){st.lastCycle=cycle;return out;}
  var nSub=0,nFull=0;
  _withMemo(function(){ /* [B316] 전수 조회 1회 메모 스코프 — 장악률 재계산 폭주 제거(노출·피드·수사 상태 변경은 장악률 입력이 아님) */
  var arr=hc.collectProfiles(s)||[];
  for(var i=0;i<arr.length;i++){
   var c=controlOfProf(s,arr[i].prof);if(!c||!c.active)continue;
   var add=(c.stage==='full')?EXP_FULL_CYCLE:EXP_SUB_CYCLE;
   pp.exposure=clamp(r1((pp.exposure||0)+add),0,100);out.expAdded=r1(out.expAdded+add);
   if(c.stage==='full')nFull++;else nSub++;
   out.entries.push({key:c.key,name:c.name,stage:c.stage,add:add});
   if(c.stage==='full'&&c.eff.pressure){
    var chance=clamp(PRESS_BASE+(pp.exposure||0)/PRESS_EXP_DIV,PRESS_BASE,PRESS_MAX);
    var roll=h01('b282|press|'+cycle+'|'+c.key);
    if(roll<chance){
     var aIdx=Math.min(PRESS_AGENCIES.length-1,Math.floor(h01('b282|agency|'+cycle+'|'+c.key)*PRESS_AGENCIES.length));
     var agency=PRESS_AGENCIES[aIdx];
     var expBefore=pp.exposure||0;
     pp.exposure=clamp(r1(expBefore+PRESS_EXP_ADD),0,100);out.expAdded=r1(out.expAdded+PRESS_EXP_ADD);
     out.hits++;st.stats.externalHits++;
     st.lastHit={cycle:cycle,agency:agency,key:c.key,name:c.name,at:s.clock||0}; /* [B284] 공공입찰·외부 압박 대응 카드 훅 — 마지막 적발 기관·표적 */
     pushFeed(s,'🕵️ 외부 압박 — '+agency+' 착수! '+c.name+' 완전 장악 라인 겨냥 (노출도 +'+PRESS_EXP_ADD+' → '+pp.exposure+') · 적발 시 연쇄 수사 주의','bad');
     pushNews(s,{tag:'[속보]',cat:'politics',headline:agency+' — '+c.name+' 완전 장악 라인 압박',body:c.name+'이(가) 완전 장악 상태에 이르자 '+agency+'가 내부 결재라인·수의계약을 들여다보기 시작했다. 비선 라인 노출도가 '+pp.exposure+'까지 올랐다.',kind:'bad'});
     if((pp.exposure||0)>=100){
      var B221=root.RW_PROXY_POL_B221||null;
      if(B221&&B221.triggerInvestigation){var inv=B221.triggerInvestigation(s);if(inv&&inv.triggered){out.investigations++;st.stats.investigations++;pushFeed(s,'🚨 연쇄 수사 — 외부 압박(노출도 100) → 검찰·언론 비선 수사 개시','bad');}}
     }
    }
   }
  }
  });
  st.stats.cycles++;st.stats.exposureAdded=r1((st.stats.exposureAdded||0)+out.expAdded);
  st.stats.substantial=nSub;st.stats.full=nFull;st.lastCycle=cycle;
  out.exposure=pp.exposure||0;
  if(out.expAdded>0&&out.hits===0){
   pushFeed(s,'📊 장악 월간 점검 — 실질 장악 '+nSub+'곳'+(nFull?(' · 완전 장악 '+nFull+'곳'):'')+' · 노출도 +'+out.expAdded+' → '+out.exposure+' (장악 유지 노출)','info');
  }
  return out;
 }catch(e){return out;}
}
function dailyTick(s,d){
 try{
  var pp=s&&s.proxyPol;if(!s||!s.player||!pp||!pp.nodes)return null;
  var st=ensureCtl(pp);if(!st)return null;
  var cyc=cycleOf(s);
  if(st.lastCycle===null){st.lastCycle=cyc;return null;}
  if(cyc>st.lastCycle)return runCycle(s,cyc);
 }catch(e){}
 return null;
}

/* ─────────────────────────── UI (360px 좁은 화면 넘침·잘림 0) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('lc282-css'))return;
  var st=document.createElement('style');st.id='lc282-css';
  st.textContent='.px-card .lc282{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:8px;padding:4px 6px;margin:4px 0 2px;font-size:10.5px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lc282-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;font-weight:800;font-size:11px}'+
   '.px-card .lc282-t{font-weight:800}'+
   '.px-card .lc282-badge{display:inline-block;max-width:100%;white-space:normal;font-size:10px;padding:0 5px;border-radius:6px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);line-height:1.5;font-weight:800}'+
   '.px-card .lc282-badge.lc282-full{color:#fbbf24;border-color:#7a5a1a}'+
   '.px-card .lc282-badge.lc282-sub{color:#4ade80;border-color:#2f5d3a}'+
   '.px-card .lc282-badge.lc282-inf{color:#facc15;border-color:#5a4a1a}'+
   '.px-card .lc282-badge.lc282-none{color:var(--quiet,#9aa3b2);font-weight:600}'+
   '.px-card .lc282-rule{font-size:9.5px;font-weight:600;color:var(--quiet,#9aa3b2)}'+
   '.px-card .lc282-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;font-size:10.5px;line-height:1.55}'+
   '.px-card .lc282-k{font-weight:700;color:var(--fg,#e5e7eb);min-width:48px}'+
   '.px-card .lc282-v{color:var(--fg,#e5e7eb);white-space:nowrap}'+
   '.px-card .lc282-bar{flex:1 1 56px;min-width:40px;max-width:100%;height:5px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;display:inline-block}'+
   '.px-card .lc282-bar>i{display:block;height:100%;background:#60a5fa}'+
   '.px-card .lc282-row.lc282-on .lc282-bar>i{background:#4ade80}'+
   '.px-card .lc282-row.lc282-max .lc282-bar>i{background:#fbbf24}'+
   '.px-card .lc282-eff,.px-card .lc282-risk{display:block;font-size:10.5px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word;margin-top:2px}'+
   '.px-card .lc282-eff{color:var(--quiet,#9aa3b2)}'+
   '.px-card .lc282-risk{color:#fbbf24}'+
   '.px-card .lc282-note{display:block;width:100%;max-width:100%;box-sizing:border-box;font-size:10.5px;line-height:1.4;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:2px 0}'+
   '.px-card .lc282-note.lc282-note-full{color:#fbbf24;font-weight:700}';
  document.head.appendChild(st);
 }catch(e){}
}
function badgeHtml(ctl){
 if(!ctl)return '';
 var cls='lc282-none';
 if(ctl.stage==='full')cls='lc282-full';else if(ctl.stage==='substantial')cls='lc282-sub';else if(ctl.stage==='influence')cls='lc282-inf';
 return '<span class="lc282-badge '+cls+'" data-lc282-badge="1" data-lc282-stage="'+esc(ctl.stage)+'">'+esc(ctl.badge)+'</span>';
}
/* [B289] 지금 단계에서 '다음 단계로 올라가는 문턱'인 행 — 이 행만 「N석 부족」을 붙인다(그 외에는 정확 퍼센트만) */
function isGateRow(stage,key){
 if(stage==='substantial')return key==='mid';            /* 실질 → 완전: 중간간부 70%↑ */
 if(stage==='influence')return key==='top';              /* 영향력 → 실질: 수뇌부 과반 */
 if(stage==='none')return key==='top'||key==='all';      /* 미장악 → 영향력: 수뇌부 1명↑ 또는 전체 30%↑ */
 return false;
}
function gaugeRowHtml(key,label,part,thr,stage){
 var used=+part.used||0,cap=+part.cap||0;
 var pct=part.pct||0;
 /* [B289] 초록 강조(lc282-on)는 반올림 pct 가 아니라 정확 정수 판정으로만. 71/102(69.61%) → Math.round 70% + 초록 강조 버그 수정 */
 var on=rowJudge(key,used,cap);
 var cls=(thr&&on)?' lc282-on':'';
 var vTxt=used+'/'+cap+'('+pct+'%)';
 if(thr&&on!==(pct>=thr)){
  /* 반올림 표시가 판정과 어긋나는 니어미스만 정확 표기: 예 71/102 → (69.6% · 1석 부족) · 30/101(완전 장악) → (29.7%) */
  var need=rowShort(key,used,cap);
  vTxt=used+'/'+cap+'('+pctAcc1(used,cap)+'%'+((!on&&need>0&&isGateRow(stage,key))?(' · '+need+'석 부족'):'')+')';
 }
 var h='<div class="lc282-row'+cls+'" data-lc282-row="'+esc(key)+'" data-lc282-hit="'+(on?'1':'0')+'">';
 h+='<span class="lc282-k">'+esc(label)+'</span>';
 h+='<span class="lc282-v">'+vTxt+'</span>';
 h+='<span class="lc282-bar"><i style="width:'+clamp(pct,0,100)+'%"></i></span>';
 h+='</div>';
 return h;
}
function effectText(ctl){
 if(ctl.stage==='full')return '👑 효과: 🤝 추천 특채 비용 −50% · 성공률 +30%p · 🕵️ 비리 특채 적발 ×0.55 · 내부 감사·징계 방어↑ · 발주·수의계약 +12%p · B278 승계 최우선권';
 if(ctl.stage==='substantial')return '🔑 효과: 🤝 추천 특채 비용 −25% · 성공률 +15%p · 발주·수의계약 우대 +5%p · B278 빈 자리 우선 노출';
 if(ctl.stage==='influence')return '🟡 영향력 — 수뇌부(임원: 상무·전무·부사장·사장 / 상임이사·부사장·사장) 과반을 넘으면 실질 장악 (현재 효과 없음)';
 return '미장악 — 수뇌부(임원) 과반 → 실질 장악 · 중간간부(부장·차장·과장) 70%↑ → 완전 장악';
}
function riskText(ctl){
 if(ctl.stage==='full')return '⚠️ 리스크: 노출도 월 +1.0 · 외부 압박(국정감사·검찰·공정위) 적발 시 노출 +10 · 연쇄 수사';
 if(ctl.stage==='substantial')return '⚠️ 리스크: 노출도 월 +0.5 (소폭↑)';
 return '';
}
/* B281 TO 카드 바로 아래에 붙는 장악률 카드 (기관/기업 공통) */
function cardHtml(s,prof,opts){
 try{
  if(!s||!prof)return '';
  var ctl=controlOfProf(s,prof);if(!ctl)return '';
  injectCss();
  var h='<div class="lc282" data-lc282-card="'+esc(ctl.key)+'" data-lc282-stage="'+esc(ctl.stage)+'"'+(ctl.active?' data-lc282-active="1"':'')+'>';
  h+='<div class="lc282-h"><span class="lc282-t" data-lc282-unit="1">📊 '+esc(ctl.unit)+'</span>'+badgeHtml(ctl)+'<span class="lc282-rule" data-lc282-rule="1">실질=수뇌부 과반 · 완전=+중간간부 70%↑</span></div>';
  h+=gaugeRowHtml('top','수뇌부',ctl.top,51,ctl.stage);
  h+=gaugeRowHtml('mid','중간간부',ctl.mid,70,ctl.stage);
  h+=gaugeRowHtml('all','전체',ctl.all,30,ctl.stage);
  h+='<div class="lc282-eff" data-lc282-eff="1">'+esc(effectText(ctl))+'</div>';
  var rk=riskText(ctl);
  if(rk)h+='<div class="lc282-risk" data-lc282-risk="1">'+esc(rk)+'</div>';
  h+='</div>';
  return h;
 }catch(e){return '';}
}
/* B280 특채 목록·상세의 할인·보너스 표기 — 미장악/영향력이면 빈 문자열 */
function specialNoteHtml(s,trackId,entityId,extra){
 try{
  var c=controlAt(s,trackId,entityId,extra);if(!c||!c.active)return '';
  injectCss();
  var t;
  if(c.stage==='full')t='👑 완전 장악 · '+c.name+' — 🤝 추천 특채 비용 −50% · 성공률 +30%p · 🕵️ 비리 특채 적발률 ×0.55 적용 중';
  else t='🔑 실질 장악 · '+c.name+' — 🤝 추천 특채 비용 −25% · 성공률 +15%p 적용 중';
  return '<div class="lc282-note'+(c.stage==='full'?' lc282-note-full':'')+'" data-lc282-note="1" data-lc282-stage="'+esc(c.stage)+'">'+esc(t)+'</div>';
 }catch(e){return '';}
}
/* 라인 커리어 배너 한 줄 — 장악 중인 기관·기업 요약 */
function bannerSummaryHtml(s){
 try{
  var cb=contractBonus(s);if(!cb.list.length)return '';
  var h='📊 장악 기관·기업 — ';
  h+='🔑 실질 장악 '+cb.substantial+'곳';
  if(cb.full)h+=' · 👑 완전 장악 '+cb.full+'곳';
  if(cb.favor>0)h+=' · 발주·수의계약 우대 +'+Math.round(cb.favor*100)+'%p';
  if(cb.credit>0)h+=' · 신용 +'+cb.credit;
  if(cb.full)h+=' · ⚠️ 완전 장악 월간 외부 압박(국정감사·검찰·공정위) 주의';
  return h;
 }catch(e){return '';}
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,VERSION:VERSION,DAY_MIN:DAY_MIN,CYCLE_DAYS:CYCLE_DAYS,
 TOP_MIN_LEVEL:TOP_MIN_LEVEL,MID_PCT_MIN:MID_PCT_MIN,ALL_PCT_MIN:ALL_PCT_MIN,MID_LEVELS:MID_LEVELS,
 CORP_TOP_MIN_LEVEL:CORP_TOP_MIN_LEVEL,CORP_MID_LEVELS:CORP_MID_LEVELS,PUB_TOP_MIN_LEVEL:PUB_TOP_MIN_LEVEL,PUB_MID_LEVELS:PUB_MID_LEVELS,DIPLO_TOP_MIN_LEVEL:DIPLO_TOP_MIN_LEVEL,DIPLO_MID_LEVELS:DIPLO_MID_LEVELS,LEGAL_TOP_MIN_LEVEL:LEGAL_TOP_MIN_LEVEL,LEGAL_MID_LEVELS:LEGAL_MID_LEVELS,roleOf:roleOf,
 STAGES:STAGES,EFFECTS:EFFECTS,
 REF_COST_SUB:EFFECTS.substantial.refCostMult,REF_COST_FULL:EFFECTS.full.refCostMult,
 REF_CHANCE_SUB:EFFECTS.substantial.refChanceAdd,REF_CHANCE_FULL:EFFECTS.full.refChanceAdd,
 DETECT_MULT_FULL:EFFECTS.full.detMult,LOBBY_RISK_MULT_FULL:EFFECTS.full.lobbyRiskMult,
 FAVOR_SUB:EFFECTS.substantial.favor,FAVOR_FULL:EFFECTS.full.favor,CREDIT_SUB:EFFECTS.substantial.credit,CREDIT_FULL:EFFECTS.full.credit,
 EXP_SUB_CYCLE:EXP_SUB_CYCLE,EXP_FULL_CYCLE:EXP_FULL_CYCLE,PRESS_BASE:PRESS_BASE,PRESS_EXP_DIV:PRESS_EXP_DIV,PRESS_MAX:PRESS_MAX,PRESS_EXP_ADD:PRESS_EXP_ADD,PRESS_AGENCIES:PRESS_AGENCIES,
 ensureCtl:ensureCtl,meetsMajority:meetsMajority,meetsMid70:meetsMid70,meetsAll30:meetsAll30,decideStage:decideStage,pctOf:pctOf,rowJudge:rowJudge,rowShort:rowShort,pctAcc1:pctAcc1,isGateRow:isGateRow,
 ratesOf:ratesOf,controlOfProf:controlOfProf,controlAt:controlAt,controlForCareer:controlForCareer,stageAt:stageAt,unitOf:unitOf,
 referralMod:referralMod,detectMult:function(s,trackId,entityId,extra){return referralMod(s,trackId,entityId,extra).detectMult;},careerMods:careerMods,seatPriority:seatPriority,contractBonus:contractBonus,
 cycleOf:cycleOf,runCycle:runCycle,dailyTick:dailyTick,
 cardHtml:cardHtml,badgeHtml:badgeHtml,specialNoteHtml:specialNoteHtml,bannerSummaryHtml:bannerSummaryHtml,effectText:effectText,riskText:riskText,
 injectCss:injectCss,h01:h01
};
root.RW_LINE_CONTROL=API;
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('lineCtrlB282',67,function(s,d){try{return dailyTick(s,d);}catch(e){return null;}});}catch(eReg){}
if(typeof document!=='undefined'){try{injectCss();}catch(eC){}}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
