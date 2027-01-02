/* [B281] 🧮 전 기업·공공기관 직급별 고정 정원(TO) — 현실 조직 계층 기반
 * 사용자 지시: "자리가 너무 많은데? 본부장도 저렇게 많을 수가 없고. 공사들 본부가 총 몇 개나 있는데. 이런 것도 다 현실화해."
 *              "공공기관 같은 경우에는 보통 본사 하나에, 그리고 본부가 각 시나 도마다 보통 있고. 그 외에 본부에서 파생되어 나온 지점이 있고.
 *               그런 데를 담당하는 부장. 처장이 아니라 차장으로 고치고. 그리고 과장, 차장, 대리, 사원 이렇게 가야지."
 *              "무한대로 놓지 말고. 딱 그 기업마다 정해진 인원 수를 둬."
 *  - 독립 모듈(engine-line-headcount.js) — engine-line-career.js · engine-line-specialhire.js 최소 훅 + index.html 스크립트 1줄.
 *  - 단일 소스 seatCapOf(entityRef, lv) · totalSeatCap(entityRef):
 *      · Lv.5(사장·기관장·CEO·검사장·장관) = 1명 (B277 1인 자리 규칙 통합·보존 · 본체 재직 포함)
 *      · 공공기관(pubcorp): 본사 1(사장 1) + 시·도 지역본부 N곳(본부당 본부장 1) + 본부당 산하 지사·지점 2곳(부장/지사장)
 *            → Lv.4 본부장 = 지역본부 수 hq · Lv.3 부장(지사장) = hq×2 · Lv.2 과장/차장 = hq×4 · Lv.1 사원/대리 = hq×8
 *            → 대형 전국 공기업·준정부(한전 17·LH 16·코레일 17·건보 16·국민연금 15 등) 는 15~17개 지역본부,
 *              중형 10~12, 소형 6~8, 기타 단일 본사 공공기관은 본사 본부 2~4곳(부·팀 4~8) 기준.
 *      · 대기업·금융(corp): 대형(6/20/40/100) · 중견(4/12/24/60) · 중소(2/8/12/30) — 전 직급 유한 고정
 *      · 외교부(diplo 6직급) · 검찰(legal 5직급): 조직 고정 정원(국장·지청장 4 …)
 *  - 전 경로 차단: 승진(성과 지원·인맥 로비·무리한 로비·B275 자동 승진) · 취업(일반 · B275 자동 취업 · B279 공공기관 선택 취업) · B280 특채(추천·비리)
 *      → 정원 마감 시 '정원 마감 (본부장 17/17명)' 사유로 차단(비용·원장·노출도 변동 0).
 *  - 구세이브 자동 정합 reconcileAllLineSeats: 정원 초과 인원을 무단 삭제하지 않고 skill + 충성도 + 임명순 상위를 정원 안에 유지,
 *      초과분은 직전 빈 하위 직급으로 안전 강등 → 빈 자리도 없으면 node.toOverflow=true 표시 + 피드 1줄 요약.
 *  - 모든 기관·기업 현원에는 본체 유저(p.job) 재직분 1명 합산.
 *  - 돈 복사 0: 이 모듈은 어떤 현금도 만들거나 쓰지 않는다(차단 시 Δcash 0 · 정합 강등 Δcash 0).
 */
(function(root){'use strict';
var VERSION='b281-1.0.0';
var DAY_MIN=1440;
var MAXLV_DEFAULT=5;

/* ─────────────────────────── 공용 헬퍼 (기존 모듈과 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function LC(){return root.RW_LINE_CAREER||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function tracks(){var lc=LC();return (lc&&lc.TRACKS)||{};}
function trackOf(id){var ts=tracks();return ts[id]||null;}
/* [B305] 렌더 1회 범위 메모 — 한 패널 렌더 안에서 같은 정원·장악 계산 반복을 1회로 접는다. 렌더 밖에서는 캐시 없음(원본 동작). */
function _pmGet(){try{return root.__RW_PANEL_MEMO__||null;}catch(e){return null;}}
function _koCmpB305(a,b){try{if(typeof Intl!=='undefined'&&Intl.Collator){if(!_koCmpB305._c)_koCmpB305._c=new Intl.Collator('ko');return _koCmpB305._c.compare(String(a),String(b));}}catch(e){}return String(a)<String(b)?-1:(String(a)>String(b)?1:0);}


/* ─────────────────────────── 직급 표기 (TO 배지 · 정원 마감 사유) ─────────────────────────── */
/* B281 직급 명칭 교정: 공공기관(pubcorp) 사다리 = 사원/대리 → 과장/차장 → 부장(지사장) → 본부장(지역본부장) → 사장/기관장
 *   (처장 명칭 제거 · 한국 공공기관 현실 순서) — 나머지 트랙은 기존 표기 유지, 짧은 TO 배지 이름만 별도. */
var RANK_SHORT={
 pubcorp:{5:'사장',4:'본부장',3:'부장',2:'과장/차장',1:'사원/대리'},
 corp:{5:'CEO',4:'임원',3:'팀장',2:'대리/과장',1:'신입'},
 diplo:{6:'장관',5:'1차관',4:'국장',3:'과장',2:'사무관',1:'주무관'},
 legal:{5:'검사장',4:'지청장',3:'부장',2:'팀장',1:'수습'}
};

/* ─────────────────────────── 정원(TO) 산출 — 현실 조직 계층 기반 ─────────────────────────── */
/* 공공기관: 시·도 지역본부(또는 본사 본부) 수 hq.
 *   대형 전국 공기업(한전·LH·코레일·도로공사·수자원·가스공사·수력원자력·한국공항공사 등) = 시·도 지역본부 14~17곳
 *   중형 전국 공기업·준정부 = 10~12곳 · 소형 전국 = 6~8곳 · 기타/단일 본사 공공기관 = 본사 본부 2~4곳. */
var PUB_HQ={
 /* 대형 전국 공기업 — 시·도 지역본부 14~17 */
 kepco:{hq:17,cls:'large'}, lh:{hq:16,cls:'large'}, korail:{hq:17,cls:'large'}, ex:{hq:16,cls:'large'},
 kwater:{hq:15,cls:'large'}, kogas:{hq:15,cls:'large'}, po235:{hq:16,cls:'large'}, po160:{hq:14,cls:'large'},
 /* 중형 전국 공기업 — 지역본부 10~12 */
 knoc:{hq:12,cls:'mid'}, po216:{hq:12,cls:'mid'}, po194:{hq:12,cls:'mid'}, po179:{hq:12,cls:'mid'},
 po180:{hq:12,cls:'mid'}, po190:{hq:12,cls:'mid'}, po230:{hq:12,cls:'mid'}, po283:{hq:12,cls:'mid'},
 po278:{hq:10,cls:'mid'}, po325:{hq:10,cls:'mid'}, po131:{hq:10,cls:'mid'}, po014:{hq:10,cls:'mid'},
 hug:{hq:10,cls:'mid'}, po320:{hq:10,cls:'mid'},
 /* 소형 전국 · 단일 거점 공기업 — 6~8 / 본사 본부 4 */
 po165:{hq:8,cls:'small'}, po319:{hq:8,cls:'small'}, po281:{hq:6,cls:'small'}, po288:{hq:8,cls:'small'},
 iiac:{hq:4,cls:'single'}, po012:{hq:4,cls:'single'}, po064:{hq:4,cls:'single'},
 /* 준정부기관 — 대형 전국(본부 13~16) */
 nhis:{hq:16,cls:'large'}, nps:{hq:15,cls:'large'}, kcomwel:{hq:14,cls:'large'}, po226:{hq:13,cls:'large'},
 po227:{hq:12,cls:'mid'}, po038:{hq:12,cls:'mid'}, po184:{hq:12,cls:'mid'}, po314:{hq:12,cls:'mid'},
 /* 준정부기관 — 전국 중형(본부 10~12) */
 po036:{hq:12,cls:'mid'}, po175:{hq:12,cls:'mid'}, po151:{hq:10,cls:'mid'}, po231:{hq:10,cls:'mid'},
 po247:{hq:10,cls:'mid'}, po262:{hq:10,cls:'mid'}, po275:{hq:12,cls:'mid'}, po276:{hq:10,cls:'mid'},
 po065:{hq:12,cls:'mid'}, po099:{hq:12,cls:'mid'}, po196:{hq:10,cls:'mid'}, po282:{hq:10,cls:'mid'},
 po020:{hq:12,cls:'mid'}, po030:{hq:10,cls:'mid'}, po270:{hq:10,cls:'mid'}, po169:{hq:12,cls:'mid'},
 po189:{hq:12,cls:'mid'}, po241:{hq:10,cls:'mid'}, po306:{hq:10,cls:'mid'}, po092:{hq:12,cls:'mid'},
 po163:{hq:10,cls:'mid'}, po183:{hq:10,cls:'mid'}, po215:{hq:10,cls:'mid'}, po207:{hq:10,cls:'mid'},
 po156:{hq:10,cls:'mid'}, po218:{hq:10,cls:'mid'}, po140:{hq:8,cls:'small'}
};
/* 기업(corp) — 게임 내 실제 기업 35곳의 분야(cat)별 규모 등급 */
var CORP_TIER={chaebol:'large',semicon:'large',auto:'large',chem:'large',bank:'large',sec:'mid',ins:'mid',amc:'small'};
var CORP_CAPS={
 large:{5:1,4:6,3:20,2:40,1:100},
 mid:{5:1,4:4,3:12,2:24,1:60},
 small:{5:1,4:2,3:8,2:12,1:30}
};
var CORP_TIER_LABEL={large:'대기업',mid:'중견기업',small:'중소기업'};
/* 외교부 · 검찰 — 조직 고정 정원 */
var FIXED_TRACK_CAPS={
 diplo:{6:1,5:1,4:4,3:12,2:24,1:48},
 legal:{5:1,4:4,3:8,2:16,1:32}
};
var DEFAULT_CAPS={5:1,4:4,3:12,2:24,1:60};
var PUB_TYPE_LABEL={'공기업':'공기업','준정부기관':'준정부기관','기타공공기관':'기타공공기관'};

/* ─────────────────────────── [B302] 매출 연동 동적 정원(TO) — corp 트랙 전용 ───────────────────────────
 * 기존 고정 정원(CORP_CAPS)은 '기준 정원(base TO)'으로 그대로 두고, 기업의 연매출이 기준 매출 대비 얼마인지에 따라
 * Lv.1~Lv.4 정원을 계단식 배율로 스케일한다. Lv.5(CEO·행장/대표·부행장/대표·사장/기관장)는 항상 1명 고정.
 *   · 상장 기업: financialsOf(s, stockId).revenue — 게임 내 연매출(시총·실적 사이클·CEO·영토 효과로 변동)
 *   · 비상장 기업: 직원수 × 업종 1인당 매출 × 물가 × 경기국면 × 업종 기울기 × 업종 매출 지수(상장 동종사 실질 매출 배율 중위값) — 게임 내 상장사 1인당 매출 분포로 보정한 추정
 *   · 기준 매출 = 그 기업을 처음 관측한 시점의 연매출 — 세이브 s.lc302.base[key] 에 1회 기록(구세이브는 자동 초기화 = ×1.00)
 *   · 배율(ratio) = 실질·국면중립 매출 배율 = (현재÷기준) × (기준÷현재 물가) × (기준÷현재 국면계수) × (기준÷현재 업종기울기)
 *        → 물가·호횣/불황 국면·업종 틸트만으로 정원이 넓리거나 줄지 않는다. 기업·업종의 실제 성장/위축만 반영.
 *   · 배율 구간표 REV_BANDS (하한 ×0.70 ~ 상한 ×2.00) — 밖으로는 안 나감(폭주·0명 방지 · 모든 좌석 최소 1명)
 *   · 매출이 줄어 정원이 줄어도 기존 심복은 해고·강등하지 않는다(정원 초과 표시 + 신규 충원/승진만 차단).
 *   · 이 모듈은 어떤 현금도 만들거나 쓰지 않는다(Δcash 0 · 원장 0). */
var REV_BANDS=[
 {min:3.00,mult:2.00,dir:'up',label:'정원 대폭 확대'},
 {min:2.00,mult:1.50,dir:'up',label:'정원 확대'},
 {min:1.50,mult:1.30,dir:'up',label:'정원 확대'},
 {min:1.20,mult:1.15,dir:'up',label:'정원 확대'},
 {min:0.80,mult:1.00,dir:'same',label:'기준 정원'},
 {min:0.60,mult:0.90,dir:'down',label:'정원 축소'},
 {min:0.40,mult:0.80,dir:'down',label:'정원 축소'},
 {min:0.00,mult:0.70,dir:'down',label:'정원 대폭 축소'}
];
var REV_SCALE_FLOOR=0.70, REV_SCALE_CAP=2.00;
/* 비상장 기업 추정 연매출 1인당 매출(원) — 게임 내 상장사 연매출÷직원수 분포(반도체 0.28~0.48억 · IT 0.56억 · 자동차 0.68억 · 금융지주 0.99~2.10억)에 맞춘 값 */
var REV_PERCAP={
 semi:45000000, it:55000000, auto:65000000, battery:60000000, energy:90000000,
 bank:100000000, ibank:120000000, holding:120000000, securities:90000000, life:130000000, nonlife:110000000, am:150000000
};
var REV_PERCAP_DEFAULT=60000000;
var REV_SECTOR_ALIAS={finance:'금융',semi:'반도체',auto:'자동차',it:'인터넷',energy:'에너지'};
function _revPriceIndex(s){try{var sim=SIM();return (sim&&sim.priceIndexOf)?(sim.priceIndexOf(s)||1):1;}catch(e){return 1;}}
function _revPhaseMult(s){try{var sim=SIM();var ph=(sim&&sim.macroPhaseDef)?sim.macroPhaseDef(s):null;return 1+(((ph&&ph.revMult)||1)-1)*0.9;}catch(e){return 1;}}
function _revSectorFactor(s,co){
 try{
  var key=(co&&REV_SECTOR_ALIAS[co.industryId||''])||null;if(!key)return 1;
  var sim=SIM();var ph=(sim&&sim.macroPhaseDef)?sim.macroPhaseDef(s):null;var id=ph&&ph.id;
  var tilt=((root.RW_LIFE||{}).MACRO_SECTOR_TILT||{})[id];tilt=(tilt&&tilt[key])||0;
  return 1+tilt*90;
 }catch(e){return 1;}
}
function _revPerCap(co){
 if(!co)return REV_PERCAP_DEFAULT;
 var fs=co.finSub||'';if(fs&&REV_PERCAP[fs])return REV_PERCAP[fs];
 if(co.industryId==='finance')return REV_PERCAP.holding;
 var ind=co.industryId||'';if(ind&&REV_PERCAP[ind])return REV_PERCAP[ind];
 return REV_PERCAP_DEFAULT;
}
/* 업종 상장 동종사 id 목록(정적 캐시 — companyIndex 기반) · 업종에 상장사가 없으면 상장 기업 전체로 폴백 */
var _peerMap302=null;
function _corpPeerIds(s,indId){
 try{
  if(!_peerMap302){
   var m={},lc=LC(),sim=SIM();
   if(lc&&lc.CORP_ENTS&&sim&&sim.companyOf&&s){
    for(var i=0;i<lc.CORP_ENTS.length;i++){var pl=lc.CORP_ENTS[i].pool||[];for(var j=0;j<pl.length;j++){var co=null;try{co=sim.companyOf(s,pl[j].id);}catch(e){}if(!co)continue;var ind=String(co.industryId||'');(m[ind]=m[ind]||[]).push(pl[j].id);}}
   }
   _peerMap302=m;
  }
  if(indId&&_peerMap302[indId]&&_peerMap302[indId].length)return _peerMap302[indId];
  var all=[];for(var k in _peerMap302)all=all.concat(_peerMap302[k]);
  return all;
 }catch(e){return [];}
}
/* 업종 매출 지수 — 같은 업종의 상장 기업들의 실질(물가·국면 중립) 매출 배율 중위값 → 비상장 기업 추정 매출에 연동
 *   성능: 같은 상태·같은 시각(clock) 안에서는 업종별 결과를 메모(재계산 0) — 렌더 1회에 수십 번 불려도 반복 연산 0 */
var _peerBusy302=false;
var _peerMemo302=(typeof WeakMap!=='undefined')?new WeakMap():null;
function _peerIdxOf(s,indId){
 if(_peerBusy302)return 1;
 try{
  var sim=SIM();if(!sim||!s)return 1;
  var memo=null;var ck=indId||'*';
  if(_peerMemo302){memo=_peerMemo302.get(s)||null;if(memo&&memo.clock===(s.clock||0)&&memo.by&&memo.by[ck]!=null)return memo.by[ck];}
  _peerBusy302=true;
  var ids=_corpPeerIds(s,indId);if(!ids||!ids.length)return 1;
  var ratioOf=function(id){try{var listed=false;var co=null;try{co=sim.companyOf?sim.companyOf(s,id):null;}catch(eC){}if(co&&co.isListed&&co.stockId)listed=true;else if(s.stocks&&s.stocks[id]&&!s.stocks[id].delisted)listed=true;if(!listed)return null;var p=profileOfIds('corp',id);var rv=revInfoOf(s,p);return (rv&&isFinite(rv.ratio)&&rv.ratio>0)?rv.ratio:null;}catch(e){return null;}};
  var arr=[],i,r;
  for(i=0;i<ids.length;i++){r=ratioOf(ids[i]);if(r!=null)arr.push(r);}
  if(!arr.length){var all=[];for(var k in _peerMap302)all=all.concat(_peerMap302[k]);for(i=0;i<all.length;i++){r=ratioOf(all[i]);if(r!=null)arr.push(r);}}
  if(!arr.length)return 1;
  arr.sort(function(a,b){return a-b;});
  var mid=Math.floor(arr.length/2);var med=(arr.length%2)?arr[mid]:(arr[mid-1]+arr[mid])/2;
  var out=(isFinite(med)&&med>0)?Math.round(med*10000)/10000:1;
  if(_peerMemo302){if(!memo||memo.clock!==(s.clock||0)){memo={clock:(s.clock||0),by:{}};_peerMemo302.set(s,memo);}memo.by[ck]=out;}
  return out;
 }catch(e){return 1;}
 finally{_peerBusy302=false;}
}
/* 기업 연매출(원) — 상장 기업은 게임 재무 수치, 비상장 기업은 추정 */
function corpRevOf(s,prof){
 try{
  if(!s||!prof||prof.track!=='corp')return null;
  var sim=SIM();if(!sim)return null;
  var id=String(prof.id||'');if(!id)return null;
  var co=null;try{if(sim.companyOf)co=sim.companyOf(s,id);}catch(eCo){}
  var stockId=null;
  if(co&&co.isListed&&co.stockId)stockId=String(co.stockId);
  else if(!co&&s.stocks&&s.stocks[id]&&!s.stocks[id].delisted)stockId=id;
  if(stockId&&sim.financialsOf){
   try{var f=sim.financialsOf(s,stockId);if(f&&f.revenue>0)return {rev:+f.revenue,src:'listed',stockId:stockId,sectorFactor:1+(+f.sectorTilt||0)*90,quarter:(f.quarter&&f.quarter.revenue)||Math.round(f.revenue/4)};}catch(eF){}
  }
  var emp=(co&&+co.employees)||0;
  if(emp>0){
   var per=_revPerCap(co);var pi=_revPriceIndex(s);var pr=_revPhaseMult(s);var sf=_revSectorFactor(s,co);
   var peer=_peerIdxOf(s,co.industryId);   /* [B302] 비상장 기업 — 업종 상장사 매출 지수 연동 */
   var rev=Math.max(1,Math.round(emp*per*pi*pr*sf*peer));
   return {rev:rev,src:'est',employees:emp,perCap:per,phaseRev:pr,sectorFactor:sf,peerIdx:peer,quarter:Math.round(rev/4)};
  }
 }catch(e){}
 return null;
}
/* 세이브 상태 — 기준 매출(기업별 1회 기록) · 구세이브 호환 */
function revStateOf(s){
 try{
  if(!s||typeof s!=='object')return null;
  if(!s.lc302||typeof s.lc302!=='object')s.lc302={v:302,base:{}};
  var st=s.lc302;st.v=302;
  if(!st.base||typeof st.base!=='object')st.base={};
  return st;
 }catch(e){return null;}
}
/* 매출 연동 배율 정보 — {ratio(실질 매출 배율), mult(정원 배율), dir, label, text, rev, baseRev, src ...} — corp 전용(그 외 null)
 *   ratio = (현재 연매출 ÷ 기준 연매출) ÷ (현재 물가 ÷ 기준 물가) × (기준 국면계수 ÷ 현재 국면계수) × (기준 업종기울기 ÷ 현재 업종기울기)
 *   → 물가·호횣/불황 국면·업종 틸트만으로 정원이 넓리거나 줄지 않는다(실질·국면중립). 기업·업종의 실제 성장/위축만 반영. */
function revInfoOf0(s,prof){
 try{
  if(!s||!prof||prof.track!=='corp')return null;
  var cur=corpRevOf(s,prof);if(!cur||!(cur.rev>0))return null;
  var pi=_revPriceIndex(s)||1;
  var phase=_revPhaseMult(s)||1;
  var sf=+cur.sectorFactor||1;
  var st=revStateOf(s);
  var b=(st&&st.base)?st.base[prof.key]:null;
  if(!b||!(b.rev>0)||!(b.pi>0)){b={rev:cur.rev,pi:pi,ph:phase,sf:sf,at:(s.clock||0)};if(st)st.base[prof.key]=b;}
  var ratio=((cur.rev/b.rev)*(b.pi/pi)*((b.ph||phase)/phase)*((b.sf||sf)/sf));
  if(!isFinite(ratio)||ratio<=0)ratio=1;
  ratio=Math.round(ratio*100)/100;
  var band=REV_BANDS[REV_BANDS.length-1];
  for(var i=0;i<REV_BANDS.length;i++){if(ratio>=REV_BANDS[i].min-1e-9){band=REV_BANDS[i];break;}}
  var mult=clamp(band.mult,REV_SCALE_FLOOR,REV_SCALE_CAP);
  var dir=band.dir||(mult>1?'up':(mult<1?'down':'same'));
  var ratioTxt=ratio.toFixed(2);
  var label=(dir==='up'?'정원 확대':(dir==='down'?'정원 축소':'기준 정원'));
  var bandLabel=band.label||label;
  var text='매출 기준 ×'+ratioTxt+' · '+bandLabel+' (정원 ×'+mult.toFixed(2)+')';
  return {key:prof.key,rev:cur.rev,src:cur.src,quarter:cur.quarter||0,baseRev:b.rev,basePi:b.pi,phase:phase,basePhase:(b.ph||phase),pi:pi,ratio:ratio,ratioTxt:ratioTxt,mult:mult,dir:dir,label:bandLabel,text:text,bandMin:band.min};
 }catch(e){return null;}
}
function revMultOf(s,prof){var i=revInfoOf(s,prof);return i?i.mult:1;}
/* 동적 정원 — corp Lv.1~Lv.4 만 매출 배율 반영 · Lv.5(최고직급)=항상 기준값(1명) · 좌석 최소 1명 */
function capOf(s,prof,lv){
 var b=+((prof&&prof.caps)||{})[lv]||0;
 if(!b||!prof)return b;
 if(prof.track!=='corp')return b;
 lv=Math.floor(+lv||0);
 if(lv>=5||lv<=0)return b;
 var m=revMultOf(s,prof);
 if(m===1)return b;
 return Math.max(1,Math.round(b*m));
}
function baseCapOf(prof,lv){return +((prof&&prof.caps)||{})[lv]||0;}
function capsOf0(s,prof){
 var out={};var c=(prof&&prof.caps)||{};
 var m=(prof&&prof.track==='corp')?revMultOf(s,prof):1;
 for(var k in c)if(Object.prototype.hasOwnProperty.call(c,k))out[k]=((m!==1)&&+k<5&&+k>=1)?Math.max(1,Math.round((+c[k]||0)*m)):(+c[k]||0);
 return out;
}
function totalCapOf(s,prof){
 var t=0;var c=capsOf(s,prof);
 for(var k in c)if(Object.prototype.hasOwnProperty.call(c,k))t+=c[k];
 return t;
}


function capsFromHq(hq){
 var h=Math.max(1,Math.floor(+hq||1));
 return {5:1,4:h,3:h*2,2:h*4,1:h*8};
}
function isRegionalAgency(org){
 try{
  var nm=String(org.name||'');
  if(/병원$|요양원$|연구원$|연구소$|진흥원$|재단$|평가원$|기획평가원$|장학재단$|정보원$|교육원$|연수원$|박물관$|과학관$|미술관$|도서관$/.test(nm))return false;
  return /(공단|공사|보험공단|연금공단|심사평가원|보증기금|거래소|안전공사|보호복지공단|관리공단)$/.test(nm);
 }catch(e){return false;}
}
function hqOfPubOrg(org){
 var ov=PUB_HQ[org.id];if(ov)return {hq:ov.hq,cls:ov.cls};
 var type=org.type,grade=org.grade||'C';
 if(type==='공기업'){
  if(grade==='S')return {hq:15,cls:'large'};
  if(grade==='A')return {hq:12,cls:'mid'};
  return {hq:8,cls:'small'};
 }
 if(type==='준정부기관'){
  if(isRegionalAgency(org)){
   if(grade==='A')return {hq:10,cls:'mid'};
   return {hq:8,cls:'small'};
  }
  if(grade==='A')return {hq:4,cls:'single'};
  if(grade==='B')return {hq:3,cls:'single'};
  return {hq:3,cls:'single'};
 }
 /* 기타공공기관 — 대부분 단일 본사(본사 본부 2~4곳) */
 if(grade==='S'||grade==='A')return {hq:4,cls:'single'};
 if(grade==='B')return {hq:3,cls:'single'};
 return {hq:2,cls:'single'};
}
function corpCatOfId(id){
 var lc=LC();var ents=(lc&&lc.CORP_ENTS)||[];
 for(var i=0;i<ents.length;i++){
  var pl=ents[i].pool||[];
  for(var j=0;j<pl.length;j++)if(String(pl[j].id)===String(id))return {cat:ents[i].id,name:pl[j].name};
 }
 return null;
}
function pubOrgOfId(id){
 try{
  var P=root.RW_PUBORGS;
  if(P&&P.byId){var o=P.byId(id);if(o)return o;}
  var lc=LC();if(lc&&lc.pubOrgOf){var o2=lc.pubOrgOf(id,true);if(o2)return o2;}
 }catch(e){}
 return null;
}

/* ─────────────────────────── 엔티티 프로필(정원표) ─────────────────────────── */
var _pcache={};
function entityKey(trackId,id){
 if(trackId==='diplo'||trackId==='legal')return trackId;
 return String(trackId)+':'+String(id==null?'':id);
}
function profileOfIds(trackId,id,extra){
 id=(id==null?'':String(id));
 var key=entityKey(trackId,id);
 if(_pcache[key])return _pcache[key];
 var p={key:key,track:trackId,id:id,name:'',kind:null,type:'',grade:'',field:'',cls:'',clsLabel:'',hq:0,basis:'',maxLevel:5,caps:{},total:0,aliases:[id]};
 var t=trackOf(trackId);
 if(t&&t.maxLevel)p.maxLevel=t.maxLevel;else p.maxLevel=MAXLV_DEFAULT;
 if(trackId==='diplo'){
  var c1=FIXED_TRACK_CAPS.diplo;p.caps=copyCaps(c1);p.total=sumCaps(c1);p.name='외교부';p.kind='diplo';p.type='정부부처';p.cls='fixed';p.clsLabel='외교부 조직';p.hq=4;p.basis='외교부 본부 4국 기준';p.maxLevel=6;p.aliases=[''];p.ranks=RANK_SHORT.diplo;
 }else if(trackId==='legal'){
  var c2=FIXED_TRACK_CAPS.legal;p.caps=copyCaps(c2);p.total=sumCaps(c2);p.name='검찰';p.kind='legal';p.type='법조';p.cls='fixed';p.clsLabel='검찰 조직';p.hq=4;p.basis='지청 4곳 기준';p.aliases=[''];p.maxLevel=5;p.ranks=RANK_SHORT.legal;
 }else if(trackId==='pubcorp'){
  var org=pubOrgOfId(id);
  if(org){
   var h=hqOfPubOrg(org);p.name=org.name||(extra&&extra.name)||id;p.kind='org';p.type=org.type||'';p.grade=org.grade||'';p.field=org.field||'';p.cls=h.cls;p.hq=h.hq;
   p.caps=capsFromHq(h.hq);p.total=sumCaps(p.caps);
   p.clsLabel=PUB_TYPE_LABEL[p.type]||p.type||'공공기관';
   p.basis=(h.cls==='single'?('본사 본부 '+h.hq+'곳 기준'):('시·도 지역본부 '+h.hq+'곳 기준'));
   p.aliases=[id];if(org.jobId)p.aliases.push(String(org.jobId));
  }else{
   p.name=(extra&&extra.name)||id||'공공기관';p.kind='org';p.cls='single';p.hq=10;p.caps=capsFromHq(10);p.total=sumCaps(p.caps);p.clsLabel='공공기관';p.basis='지역본부 10곳 기준';p.aliases=[id];
  }
  if(extra&&extra.name&&!p.name)p.name=extra.name;
  p.ranks=RANK_SHORT.pubcorp;
 }else if(trackId==='corp'){
  var hit=corpCatOfId(id);
  var cat=(extra&&extra.cat)||(hit&&hit.cat)||null;
  var tier=CORP_TIER[cat]||'mid';
  if(extra&&extra.cat&&CORP_TIER[extra.cat])tier=CORP_TIER[extra.cat];
  p.kind='company';p.name=(extra&&extra.name)||(hit&&hit.name)||id;p.cls=tier;p.clsLabel=CORP_TIER_LABEL[tier]||'기업';p.hq=p.caps[4]||CORP_CAPS[tier][4];
  p.caps=copyCaps(CORP_CAPS[tier]);p.total=sumCaps(p.caps);p.basis=(CORP_CAPS[tier][4]+'개 본부 기준');p.aliases=[id];
  if(id){try{var co=(SIM()&&SIM.companyOf)?SIM.companyOf(s0State(),id):null;if(co){if(co.companyId&&p.aliases.indexOf(String(co.companyId))<0)p.aliases.push(String(co.companyId));if(co.stockId&&p.aliases.indexOf(String(co.stockId))<0)p.aliases.push(String(co.stockId));if(co.id&&p.aliases.indexOf(String(co.id))<0)p.aliases.push(String(co.id));}}catch(eA){}}
  p.ranks=RANK_SHORT.corp;
 }else{
  p.kind='custom';p.name=(extra&&extra.name)||id||(t?t.name:trackId);p.cls='mid';p.caps=copyCaps(DEFAULT_CAPS);p.total=sumCaps(p.caps);p.clsLabel=(t&&t.name)||trackId;p.basis='기본 4개 본부 기준';p.aliases=[id];
  p.ranks=RANK_SHORT[trackId]||null;
 }
 _pcache[key]=p;
 return p;
}
function s0State(){try{var sim=SIM();return (sim&&sim.state)||null;}catch(e){return null;}}
function copyCaps(c){var o={};for(var k in c)if(Object.prototype.hasOwnProperty.call(c,k))o[k]=+c[k];return o;}
function sumCaps(c){var n=0;for(var k in c)if(Object.prototype.hasOwnProperty.call(c,k))n+=+c[k]||0;return n;}

/* career → 정규화 프로필 (실제 기업·기관 id · B279 카탈로그 포함) */
function refFromCareer(s,c){
 if(!c||!c.track)return null;
 var t=trackOf(c.track);if(!t)return null;
 if(c.track==='diplo'||c.track==='legal')return profileOfIds(c.track,'');
 if(c.track!=='pubcorp'&&c.track!=='corp'){
  var ref0=null;try{ref0=LC().entityRef?LC().entityRef(c):null;}catch(e){}
  return profileOfIds(c.track,(ref0&&ref0.id)||c.corpId||c.entity||'');
 }
 var id=null,name=null,cat=null;
 if(c.ev>=276&&c.corpId){id=String(c.corpId);name=c.corpName||null;cat=c.cat||null;}
 if(!id||!name){
  try{var r=(LC()&&LC().entityRef)?LC().entityRef(c):null;if(r&&r.id){id=String(r.id);name=r.name||name;cat=r.cat||cat;}}catch(e2){}
 }
 if(!id)id=String(c.corpId||c.entity||'');
 return profileOfIds(c.track,id,{name:name||c.corpName||'',cat:cat});
}
function seatCapOf(entityRef,lv){
 try{
  var p=null;
  if(typeof entityRef==='string'){
   if(/^(diplo|legal)$/.test(entityRef))p=profileOfIds(entityRef,'');
   else{var ix=entityRef.indexOf(':');var tr=ix>=0?entityRef.slice(0,ix):entityRef;var id=ix>=0?entityRef.slice(ix+1):'';p=profileOfIds(tr,id);}
  }else if(entityRef&&typeof entityRef==='object'){
   if(entityRef.key&&_pcache[entityRef.key])p=_pcache[entityRef.key];
   else if(entityRef.track)p=profileOfIds(entityRef.track,entityRef.id!=null?entityRef.id:(entityRef.corpId||entityRef.entity||''));
  }
  if(!p)return 0;
  return +p.caps[Math.floor(+lv||0)]||0;
 }catch(e){return 0;}
}
function totalSeatCap(entityRef){
 try{
  var p=null;
  if(typeof entityRef==='string'){
   if(/^(diplo|legal)$/.test(entityRef))p=profileOfIds(entityRef,'');
   else{var ix=entityRef.indexOf(':');var tr=ix>=0?entityRef.slice(0,ix):entityRef;var id=ix>=0?entityRef.slice(ix+1):'';p=profileOfIds(tr,id);}
  }else if(entityRef&&typeof entityRef==='object'){
   if(entityRef.key&&_pcache[entityRef.key])p=_pcache[entityRef.key];
   else if(entityRef.track)p=profileOfIds(entityRef.track,entityRef.id!=null?entityRef.id:(entityRef.corpId||entityRef.entity||''));
  }
  return p?p.total:0;
 }catch(e){return 0;}
}

/* ─────────────────────────── 본체 재직(p.job) → 좌석 ─────────────────────────── */
function levelFromRank(rankIdx,topIdx,maxLv){
 rankIdx=Math.max(0,Math.floor(+rankIdx||0));topIdx=Math.max(0,Math.floor(+topIdx||0));maxLv=Math.max(1,Math.floor(+maxLv||5));
 if(topIdx<=0)return 1;
 if(rankIdx>topIdx)rankIdx=topIdx;
 return clamp(1+Math.round(rankIdx/topIdx*(maxLv-1)),1,maxLv);
}
/* [B286] 공공기관 본체 p.job 직급 → TO 좌석 Lv — 직급명 기준 매핑(7직급 래더 ↔ 5좌석 명칭 정합)
 *   B281 비례 환산(1+round(rankIdx/topIdx*4))은 7직급에서 대리→Lv.2(과장/차장)·차장→Lv.3(부장)·부장(지사장)→Lv.4(본부장)로
 *   좌석 이름과 엇갈렸다. 이제 좌석 이름과 같은 직급명으로 고른다:
 *     Lv.1 사원/대리 = 신입사원·사원·주임·대리 · Lv.2 과장/차장 = 과장·차장 · Lv.3 부장(지사장) = 부장·팀장·지사장
 *     · Lv.4 본부장(지역본부장) = 본부장·상임이사·부사장·부행장 · Lv.5 사장/기관장 = 래더 최고 직급(항상 Lv.max · 1인 자리)
 *   괄호 부가설명(예: '부장 (지사장)')은 떼고 본명으로 판정, 이름을 알 수 없으면 기존 비례 환산으로 폴백. */
var PUB_SEAT_RULES=[
 {lv:4,re:/본부장|상임이사|부사장|부행장|부기관장|임원|전무|상무/},
 {lv:2,re:/과장|차장/},
 {lv:3,re:/부장|팀장|지사장/},
 {lv:1,re:/신입|사원|주임|수습|대리/}
];
function pubSeatLevel(rankIdx,ranks,maxLv){
 maxLv=Math.max(1,Math.floor(+maxLv||5));
 rankIdx=Math.max(0,Math.floor(+rankIdx||0));
 var arr=(ranks&&ranks.length)?ranks:null;
 if(arr){
  if(rankIdx>=arr.length-1)return maxLv;
  var nm=String((arr[rankIdx]&&arr[rankIdx].name)||'').split('(')[0].trim();
  if(nm){for(var i=0;i<PUB_SEAT_RULES.length;i++){if(PUB_SEAT_RULES[i].re.test(nm))return Math.min(maxLv-1,PUB_SEAT_RULES[i].lv);}}
  return levelFromRank(rankIdx,arr.length-1,maxLv);
 }
 return levelFromRank(rankIdx,0,maxLv);
}
function jobRanksOfId(jobId){
 try{
  var L=root.RW_LIFE||null;if(!L||!L.JOB_MAP)return [];
  var j=L.JOB_MAP[jobId];if(!j)return [];
  if(j.ranks&&j.ranks.length)return j.ranks;
  if(j.ladder&&L.PUBLIC_LADDERS&&L.PUBLIC_LADDERS[j.ladder])return (L.PUBLIC_LADDERS[j.ladder].ranks||[]);
 }catch(e){}
 return [];
}
var _ps_cache=null;
function playerSeat0(s){
 try{
  var p=s&&s.player,j=p&&p.job;if(!j)return null;
  var L=root.RW_LIFE||{};
  if(j.companyId){
   var co=null;try{co=(SIM()&&SIM.companyOf)?SIM.companyOf(s,j.companyId):null;}catch(eCo){}
   var rt=null;try{var rts=(L.COMPANY_RANK_TRACKS)||{};rt=rts[j.rankTrackId||(co&&co.rankTrackId)]||rts.standard||null;}catch(eRt){}
   var ranks=(rt&&rt.ranks)||[];
   var topIdx=(co&&co.ceoRankIdx!=null)?co.ceoRankIdx:(ranks.length?ranks.length-1:0);
   var lv=levelFromRank(j.rankIdx||0,topIdx,5);
   var keys=[String(j.companyId)];
   if(co){['id','companyId','stockId'].forEach(function(k){if(co[k]&&keys.indexOf(String(co[k]))<0)keys.push(String(co[k]));});}
   return {track:'corp',id:String(j.companyId),level:lv,keys:keys};
  }
  var org=null;try{var lc=LC();if(lc&&lc.pubOrgOf)org=lc.pubOrgOf(j.id,true)||null;}catch(eOrg){}
  if(org){
   var ranks2=jobRanksOfId(j.id);
   var lv2=pubSeatLevel(j.rankIdx||0,ranks2,5); /* [B286] 직급명 기준 좌석 매핑 */
   var keys2=[String(org.id)];if(org.jobId)keys2.push(String(org.jobId));
   return {track:'pubcorp',id:String(org.id),level:lv2,keys:keys2};
  }
  if(j.id==='prosecution'){
   var r3=jobRanksOfId('prosecution');var lv3=levelFromRank(j.rankIdx||0,r3.length?r3.length-1:0,5);
   return {track:'legal',id:'',level:lv3,keys:['']};
  }
  if(j.id==='civil'&&(j.series==='foreign'||j.seriesId==='foreign')){
   var r4=jobRanksOfId('civil');var lv4=levelFromRank(j.rankIdx||0,r4.length?r4.length-1:0,6);
   return {track:'diplo',id:'',level:lv4,keys:['']};
  }
 }catch(e){}
 return null;
}
function playerSeat(s){var m=_pmGet();if(m){if(Object.prototype.hasOwnProperty.call(m,'hc.ps'))return m['hc.ps'];return m['hc.ps']=playerSeat0(s);}return playerSeat0(s);}

/* ─────────────────────────── 현원(usage) · 정원 마감 판정 ─────────────────────────── */
function careerMatchesProfile(c,prof){
 if(!c||c.track!==prof.track)return false;
 if(prof.track==='diplo'||prof.track==='legal')return true;
 var id=null;
 if(c.ev>=276&&c.corpId)id=String(c.corpId);
 else{try{var r=(LC()&&LC().entityRef)?LC().entityRef(c):null;if(r&&r.id)id=String(r.id);}catch(e){}}
 if(!id)id=String(c.corpId||c.entity||'');
 if(id===prof.id)return true;
 return prof.aliases.indexOf(id)>=0;
}
function usageOf(s,prof,lv,excludeUid,capOverride){
 var out={used:0,self:false,nodes:[],cap:0,baseCap:0,closed:false,over:false,overBy:0};
 if(!prof)return out;
 var cap=(capOverride!=null)?(+capOverride||0):capOf(s,prof,lv);out.cap=cap;out.baseCap=+prof.caps[lv]||0; /* [B302] 동적 정원(매출 연동) */
 var _ix=_hcUsageIdx(s);
 if(_ix){
  /* [B305] 렌더 1회 인덱스 — 노드 897명 × 기관·기업별 정원 조회를 O(1) 로 (기존: 호출마다 전체 노드 스캔) */
  var _ids=(prof.track==='diplo'||prof.track==='legal')?['']:[String(prof.id==null?'':prof.id)];
  var _al=(prof.aliases||[]);
  for(var _ai=0;_ai<_al.length;_ai++){var _av=(prof.track==='diplo'||prof.track==='legal')?'':String(_al[_ai]==null?'':_al[_ai]);if(_ids.indexOf(_av)<0)_ids.push(_av);}
  for(var _i2=0;_i2<_ids.length;_i2++){
   var _arr=_ix.byKey[String(prof.track)+'|'+_ids[_i2]+'|'+lv];
   if(!_arr)continue;
   for(var _j=0;_j<_arr.length;_j++){var _nd=_arr[_j];if(_nd.uid===excludeUid)continue;out.used++;out.nodes.push(_nd);}
  }
  var _ps=_ix.ps;
  if(_ps&&_ps.track===prof.track&&_ps.level===lv){
   var _hit=false;
   if(prof.track==='diplo'||prof.track==='legal')_hit=true;
   else{var _pk=_ps.keys||[_ps.id];for(var _i3=0;_i3<_pk.length;_i3++)if(prof.aliases.indexOf(_pk[_i3])>=0||_pk[_i3]===prof.id){_hit=true;break;}}
   if(_hit){out.self=true;out.used++;}
  }
 }else{
 var pp=s&&s.proxyPol;
 if(pp&&pp.nodes){
  for(var uid in pp.nodes){
   if(uid===excludeUid)continue;
   var n=pp.nodes[uid];if(!n||!n.career)continue;
   var c=n.career;if((c.level||1)!==lv)continue;
   if(!careerMatchesProfile(c,prof))continue;
   out.used++;out.nodes.push({uid:uid,name:n.name||''});
  }
 }
 var ps=playerSeat(s);
 if(ps&&ps.track===prof.track&&ps.level===lv){
  var hit=false;
  if(prof.track==='diplo'||prof.track==='legal')hit=true;
  else{
   var pk=ps.keys||[ps.id];
   for(var i=0;i<pk.length;i++)if(prof.aliases.indexOf(pk[i])>=0||pk[i]===prof.id){hit=true;break;}
  }
  if(hit){out.self=true;out.used++;}
 }
 }
 out.over=cap>0&&out.used>cap;      /* [B302] 매출 감소로 정원이 줄어 기존 인원이 초과 — 강제 해고 없음(표시만) */
 out.overBy=out.over?(out.used-cap):0;
 out.closed=out.used>=cap&&cap>0;
 return out;
}
function _hcUsageIdx(s){
 var m=_pmGet();if(!m)return null;
 if(m['hc.uidx']!==undefined)return m['hc.uidx'];
 var idx={byKey:{}};
 var pp=s&&s.proxyPol;
 if(pp&&pp.nodes){
  for(var uid in pp.nodes){
   var n=pp.nodes[uid];if(!n||!n.career)continue;
   var c=n.career;if(!c.track)continue;
   var lv2=(c.level||1);
   var id=null;
   if(c.ev>=276&&c.corpId)id=String(c.corpId);
   else{try{var r=(LC()&&LC().entityRef)?LC().entityRef(c):null;if(r&&r.id)id=String(r.id);}catch(e){id=null;}}
   if(!id)id=String(c.corpId||c.entity||'');
   if(c.track==='diplo'||c.track==='legal')id='';
   var k=String(c.track)+'|'+id+'|'+lv2;
   (idx.byKey[k]=idx.byKey[k]||[]).push({uid:uid,name:n.name||''});
  }
 }
 idx.ps=playerSeat(s);
 m['hc.uidx']=idx;return idx;
}
function shortName(prof,lv){
 var rk=prof&&prof.ranks;if(rk&&rk[lv])return rk[lv];
 var t=trackOf(prof&&prof.track);if(t&&t.steps)return t.steps[clamp(lv,1,t.maxLevel)-1]||('Lv.'+lv);
 return 'Lv.'+lv;
}
/* 정원 마감 사유 — 예: '정원 마감 (본부장 17/17명)' */
function blockReason(s,c,lv,excludeUid){
 try{
  if(!s||!c||!c.track)return '';
  var t=trackOf(c.track);if(!t)return '';
  lv=Math.floor(+lv||0);if(lv<1||lv>(t.maxLevel||5))return '';
  var prof=refFromCareer(s,c);if(!prof)return '';
  var cap=capOf(s,prof,lv);if(cap<=0)return '';
  var u=usageOf(s,prof,lv,excludeUid);
  if(u.used>cap)return '정원 초과 ('+shortName(prof,lv)+' '+u.used+'/'+cap+'명 · 신규 충원 중단)';
  if(u.used>=cap)return '정원 마감 ('+shortName(prof,lv)+' '+u.used+'/'+cap+'명)';
  return '';
 }catch(e){return '';}
}
function probeForEntity(trackId,entityId,name,cat,jobId){
 var id=(entityId==null?'':String(entityId));
 if(trackId==='pubcorp'){
  var org=pubOrgOfId(id);
  return {track:'pubcorp',entity:id,corpId:id,corpName:(org&&org.name)||name||'',corpKind:'org',jobId:(org&&org.jobId!=null?org.jobId:(jobId!=null?jobId:id)),ev:276};
 }
 if(trackId==='corp'){
  var hit=corpCatOfId(id);
  var cc=(cat||(hit&&hit.cat)||null);
  return {track:'corp',entity:cc,corpId:id,corpName:(hit&&hit.name)||name||'',corpKind:'company',cat:cc,ev:276};
 }
 return {track:trackId,entity:null};
}
function blockReasonFor(s,trackId,entityId,lv,excludeUid){
 return blockReason(s,probeForEntity(trackId,entityId),lv,excludeUid);
}
/* [B302] 구세이브 정합(reconcile)은 기준 정원(base TO)으로만 판정 — 매출 감소로 동적 정원이 줄어도 기존 심복을 강등/해고하지 않는다(초과 표시만) */

/* ─────────────────────────── 상태(구세이브 호환) ─────────────────────────── */
function ensureHC(pp){
 if(!pp||typeof pp!=='object')return null;
 if(!pp.lc281||typeof pp.lc281!=='object')pp.lc281={v:1,stats:{}};
 var st=pp.lc281;st.v=1;
 if(!st.stats||typeof st.stats!=='object')st.stats={};
 var ks=['blocked','reconciled','demoted','overflow','reconcileRuns','specialBlocks','promoBlocks','hireBlocks'];
 for(var i=0;i<ks.length;i++)if(typeof st.stats[ks[i]]!=='number'||!isFinite(st.stats[ks[i]]))st.stats[ks[i]]=0;
 if(typeof st.reconciledAt!=='number'||!isFinite(st.reconciledAt))st.reconciledAt=0;
 return st;
}
function bumpStat(pp,k,n){try{var st=ensureHC(pp);if(st&&st.stats)st.stats[k]=(st.stats[k]||0)+(n||1);}catch(e){}}

/* ─────────────────────────── 구세이브 자동 정합 — 무단 삭제 0 · 안전 강등 ─────────────────────────── */
function reconcileAllLineSeats(s,pp){
 try{
  var out={adjusted:0,demoted:0,overflow:0,excess:0};
  if(!s||!pp||!pp.nodes)return out;
  var st=ensureHC(pp);if(!st)return out;
  var now=s.clock||0;
  var groups={};
  for(var uid in pp.nodes){
   var n=pp.nodes[uid];if(!n||!n.career)continue;
   var c=n.career;var t=trackOf(c.track);if(!t)continue;
   var prof=refFromCareer(s,c);if(!prof)continue;
   var g=groups[prof.key];if(!g){g=groups[prof.key]={prof:prof,byLv:{}};}
   var lv=clamp(Math.floor(c.level||1),1,t.maxLevel||5);
   (g.byLv[lv]=g.byLv[lv]||[]).push({uid:uid,n:n,c:c});
  }
  var ps=playerSeat(s);
  for(var key in groups){
   var gr=groups[key];var prof2=gr.prof;
   var maxLv=prof2.maxLevel||5;
   var pLv=0;
   if(ps&&ps.track===prof2.track){
    if(prof2.track==='diplo'||prof2.track==='legal')pLv=ps.level;
    else{var pk=ps.keys||[ps.id];for(var k=0;k<pk.length;k++)if(prof2.aliases.indexOf(pk[k])>=0||pk[k]===prof2.id){pLv=ps.level;break;}}
   }
   /* 최고직급(Lv.max)은 기존 B277 normalizeTopSeats 가 이미 처리 — 여기선 Lv.4~1 만 정합 */
   for(var lv=maxLv-1;lv>=1;lv--){
    var arr=gr.byLv[lv];if(!arr||!arr.length)continue;
    var cap=baseCapOf(prof2,lv);if(cap<=0)continue;
    var room=cap-(pLv===lv?1:0);if(room<0)room=0;
    if(arr.length<=room)continue;
    arr.sort(function(a,b){
     var sa=(+a.n.skill||0),sb=(+b.n.skill||0);if(sb!==sa)return sb-sa;
     var la=(a.n.depth===1?100:(+a.n.loyalty||0)),lb=(b.n.depth===1?100:(+b.n.loyalty||0));if(lb!==la)return lb-la;
     var ta=(a.c.lastPromotedAt||a.c.hiredAt||0),tb=(b.c.lastPromotedAt||b.c.hiredAt||0);if(ta!==tb)return ta-tb;
     return String(a.uid).localeCompare(String(b.uid));
    });
    var excess=arr.slice(room);
    for(var i=0;i<excess.length;i++){
     var x=excess[i];out.excess++;
     var target=0;
     for(var lv2=lv-1;lv2>=1;lv2--){
      var cap2=baseCapOf(prof2,lv2);if(cap2<=0)continue;
      var used2=(gr.byLv[lv2]?gr.byLv[lv2].length:0)+(pLv===lv2?1:0);
      if(used2<cap2){target=lv2;break;}
     }
     if(target>0){
      x.c.level=target;x.c.seatAdjustedAt=now;
      x.c.seatNote='정원 초과 → '+shortName(prof2,target)+' Lv.'+target+' 조정';
      x.n.toOverflow=false;
      (gr.byLv[target]=gr.byLv[target]||[]).push(x);
      out.demoted++;out.adjusted++;
      st.stats.demoted++;
     }else{
      x.n.toOverflow=true;x.c.toOverflow=true;x.c.toOverflowAt=now;
      out.overflow++;st.stats.overflow++;
     }
    }
   }
  }
  if(out.demoted>0||out.overflow>0){
   st.stats.reconciled++;st.stats.reconcileRuns++;
   st.reconciledAt=now;
   pushFeed(s,'🧮 정원 정합(B281) — 정원 초과 '+out.excess+'명 중 '+out.demoted+'명 하위 직급 안전 조정'+(out.overflow?(' · '+out.overflow+'명 정원 외(toOverflow) 표시'):'')+' · 삭제 0명','warn');
  }
  return out;
 }catch(e){return {adjusted:0,demoted:0,overflow:0,excess:0};}
}

/* ─────────────────────────── UI (360px 좁은 화면 넘침·잘림 0) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('hc281-css'))return;
  var st=document.createElement('style');st.id='hc281-css';
  st.textContent='.px-card .hc-line{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;font-size:10.5px;line-height:1.5;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;white-space:normal;margin:3px 0}'+
   '.px-card .px-chips .hc-line{flex:1 1 100%;order:99;padding:4px 6px;border:1px dashed var(--fill,#2a2f3a);border-radius:8px;background:rgba(255,255,255,.02)}'+
   '.px-card .hc-b{display:inline-block;max-width:100%;white-space:nowrap;font-size:10px;padding:0 4px;border-radius:6px;background:rgba(255,255,255,.05);border:1px solid var(--fill,#2a2f3a);margin:1px 0}'+
   '.px-card .hc-b.hc-full{color:#ff8a8a;border-color:#7a3030;font-weight:800}'+
   '.px-card .hc-b.hc-over{color:#1a1200;background:#fbbf24;border-color:#b8860b;font-weight:800}'+
   '.px-card .hc-rev{display:block;width:100%;max-width:100%;box-sizing:border-box;font-size:10px;line-height:1.4;font-weight:700;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:2px 0 0 0}'+
   '.px-card .hc-rev.hc-rev-up{color:#4ade80}'+
   '.px-card .hc-rev.hc-rev-down{color:#fbbf24}'+
   '.px-card .hc-over-note{display:block;width:100%;max-width:100%;box-sizing:border-box;font-size:10px;line-height:1.4;font-weight:800;color:#fbbf24;overflow-wrap:anywhere;word-break:break-word;margin:2px 0 0 0}'+
   '.pbo-row .hc-b.hc-over{color:#1a1200;background:#fbbf24;border-color:#b8860b;font-weight:800}'+
   '.pbo-row .hc-rev{display:block;font-size:10px;line-height:1.4;font-weight:700;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:2px 0 0 0}'+
   '.pbo-row .hc-over-note{display:block;font-size:10px;line-height:1.4;font-weight:800;color:#fbbf24;overflow-wrap:anywhere;word-break:break-word;margin:2px 0 0 0}'+
   '.px-card .hc-tot{font-weight:800;color:var(--fg,#e5e7eb)}'+
   '.px-card .hc-basis{display:block;font-size:10px;line-height:1.35;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;margin:2px 0 0 0}'+
   '.px-card .hc-sec{display:block;width:100%;max-width:100%;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:5px 7px;margin:5px 0 6px;font-size:11px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .hc-sec>summary{list-style:none;cursor:pointer}'+
   '.px-card .hc-sec>summary::-webkit-details-marker{display:none}'+
   '.px-card .hc-sum{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-weight:800;font-size:11.5px;min-width:0;overflow-wrap:anywhere}'+
   '.px-card .hc-note{font-size:10.5px;line-height:1.4;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:3px 0}'+
   '.px-card .hc-org{border-top:1px dashed var(--fill,#2a2f3a);padding:4px 0 2px;min-width:0}'+
   '.px-card .hc-org-h{font-size:11px;font-weight:800;line-height:1.4;overflow-wrap:anywhere;word-break:break-word;min-width:0}'+
   '.px-card .hc-org-h .tag{font-size:9.5px;padding:0 4px;height:auto;line-height:1.4;white-space:normal;max-width:100%}'+
   '.pbo-row .hc-line{font-size:10.5px;line-height:1.5;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:2px 0;max-width:100%}'+
   '.pbo-row .hc-b{display:inline-block;font-size:10px;padding:0 4px;border-radius:6px;background:rgba(255,255,255,.05);border:1px solid var(--fill,#2a2f3a);margin:1px 0}'+
   '.pbo-row .hc-b.hc-full{color:#ff8a8a;border-color:#7a3030;font-weight:800}'+
   '.pbo-row .hc-tot{font-weight:800;color:var(--fg,#e5e7eb)}';
  document.head.appendChild(st);
 }catch(e){}
}
function revLineOf(rv){
 try{
  if(!rv)return '';
  var icon=(rv.dir==='up'?'📈':(rv.dir==='down'?'📉':'📊'));
  return '<span class="hc-rev hc-rev-'+esc(rv.dir)+'" data-hc-rev="1" data-hc-rev-src="'+esc(rv.src)+'" data-hc-rev-ratio="'+rv.ratioTxt+'" data-hc-rev-mult="'+rv.mult.toFixed(2)+'" data-hc-rev-dir="'+esc(rv.dir)+'">'+icon+' '+esc(rv.text)+'</span>';
 }catch(e){return '';}
}
function revLineHtml(s,prof){
 try{
  if(!prof||prof.track!=='corp')return '';
  return revLineOf(revInfoOf(s,prof));
 }catch(e){return '';}
}
function lineHtml(s,prof,opts){
 opts=opts||{};
 if(!prof)return '';
 var maxLv=prof.maxLevel||5;
 var parts=[],totU=0,totC=0,anyOver=false;
 /* [B302] 매출 배율 1회 계산 후 모든 직급에 재사용(렌더 성능) */
 var rv=(prof.track==='corp')?revInfoOf(s,prof):null;
 var mult=rv?rv.mult:1;
 for(var lv=maxLv;lv>=1;lv--){
  var bcap=+prof.caps[lv]||0;if(bcap<=0)continue;
  var cap=(mult!==1&&lv<5)?Math.max(1,Math.round(bcap*mult)):bcap;
  var u=usageOf(s,prof,lv,opts.excludeUid||null,cap);
  totU+=u.used;totC+=cap;
  var over=u.used>cap;var full=u.used>=cap;
  if(over)anyOver=true;
  parts.push('<span class="hc-b'+(over?' hc-over':(full?' hc-full':''))+'" data-hc-lv="'+lv+'" data-hc-used="'+u.used+'" data-hc-cap="'+cap+'"'+(over?' data-hc-over="1"':'')+(full?(over?' title="정원 초과 — 신규 충원 중단"':' title="정원 마감"'):'')+'>'+esc(shortName(prof,lv))+' '+u.used+'/'+cap+(over?' 초과':'')+'</span>');
 }
 var h='<div class="hc-line" data-hc-line="'+esc(prof.key)+'"'+(opts.attr||'')+'>';
 h+='<span class="hc-tot" data-hc-total="1" data-hc-used="'+totU+'" data-hc-cap="'+totC+'">총원 '+totU+'/'+totC+'명</span> · '+parts.join(' · ');
 if(anyOver)h+='<span class="hc-over-note" data-hc-over-note="1">⚠️ 정원 초과 — 신규 충원 중단 (기존 심복 유지)</span>'; /* [B302] 매출 감소로 정원 축소돼도 해고 없음 */
 if(opts.basis!==false)h+='<span class="hc-basis">'+esc(basisText(prof))+'</span>';
 if(rv)h+=revLineOf(rv); /* [B302] 매출 연동 배율/증감 표시 — 예: 📈 매출 기준 ×1.38 · 정원 확대 (정원 ×1.15) */
 h+='</div>';
 return h;
}
function basisText(prof){
 if(!prof)return '';
 if(prof.track==='pubcorp')return '🏢 '+prof.name+' · '+(prof.clsLabel||'공공기관')+' · '+prof.basis+' — 본사 1 + 본부당 지사·지점 2 + 지사당 과장/차장 2 + 팀당 사원/대리 2';
 if(prof.track==='corp')return '🏢 '+prof.name+' · '+(prof.clsLabel||'기업')+' · 본부 '+prof.hq+'곳 기준';
 if(prof.track==='diplo')return '🌐 외교부 · '+prof.basis;
 if(prof.track==='legal')return '⚖️ 검찰 · '+prof.basis;
 return (prof.clsLabel||prof.track)+' · '+prof.basis;
}
function nodeLineHtml(s,pp,node){
 try{
  var c=node&&node.career;if(!c||!c.track)return '';
  var t=trackOf(c.track);if(!t)return '';
  if(c.track!=='pubcorp'&&c.track!=='corp'&&c.track!=='diplo'&&c.track!=='legal')return '';
  var prof=refFromCareer(s,c);if(!prof)return '';
  injectCss();
  return lineHtml(s,prof,{attr:' data-hc-node="'+esc(node.uid)+'"'});
 }catch(e){return '';}
}
function lineFor(s,careerLike,opts){
 try{
  if(!s||!careerLike)return '';
  var prof=refFromCareer(s,careerLike);if(!prof)return '';
  injectCss();
  return lineHtml(s,prof,opts||{});
 }catch(e){return '';}
}
/* 실기업·주식·공공기관 패널의 역방향 줄(🎭 내 라인 소속) 아래에 붙는 TO 배지 */
function revBadgeHtml(s,kind,id){
 try{
  if(!s||!id)return '';
  var prof=null,cid=String(id);
  if(kind==='org'){
   /* [B286] 실제 카탈로그에 있는 공공기관만 — 모르는 id 유령 배지 0 */
   if(!pubOrgOfId(cid))return '';
   prof=profileOfIds('pubcorp',cid);
  }else if(kind==='company'||kind==='stock'){
   /* [B286] 유령 배지 제거: 실제 기업(CORP_ENTS 35개사) id일 때만. 주식 종목 id면 기업 id로 해석. */
   var hit=corpCatOfId(cid);
   if(!hit){
    try{var coR=(SIM()&&SIM.companyOf)?SIM.companyOf(s0State(),cid):null;if(coR&&coR.companyId){var hR=corpCatOfId(String(coR.companyId));if(hR){cid=String(coR.companyId);hit=hR;}}}catch(eCo286){}
   }
   if(!hit)return '';
   prof=profileOfIds('corp',cid);
  }else return '';
  injectCss();
  return lineHtml(s,prof,{attr:' data-hc-rev="'+esc(kind+':'+id)+'"'});
 }catch(e){return '';}
}
/* 기관·기업별 TO 요약 섹션(#px219-card 상단) — 라인 소속·본체 재직 기관만 */
function collectProfiles0(s){
 var pp=s&&s.proxyPol;var map={},order=[];
 if(pp&&pp.nodes){
  for(var uid in pp.nodes){
   var n=pp.nodes[uid];if(!n||!n.career)continue;
   var c=n.career;var t=trackOf(c.track);if(!t)continue;
   if(c.track!=='pubcorp'&&c.track!=='corp'&&c.track!=='diplo'&&c.track!=='legal')continue;
   var prof=refFromCareer(s,c);if(!prof)continue;
   var g=map[prof.key];if(!g){g=map[prof.key]={prof:prof,members:0,self:false};order.push(prof.key);}
   g.members++;
  }
 }
 var ps=playerSeat(s);
 if(ps){
  var profP=(ps.track==='diplo'||ps.track==='legal')?profileOfIds(ps.track,''):profileOfIds(ps.track,ps.id);
  if(profP){
   var g2=map[profP.key];if(!g2){g2=map[profP.key]={prof:profP,members:0,self:false};order.push(profP.key);}
   g2.self=true;
  }
 }
 var arr=[];for(var i=0;i<order.length;i++)arr.push(map[order[i]]);
 arr.sort(function(a,b){return (b.members-a.members)||_koCmpB305(a.prof.name,b.prof.name);}); /* [B305] 공유 Collator 인스턴스로 정렬 비용 제거(순서 동일) */
 return arr;
}
/* [B305] 렌더 1회 메모 래퍼 — 같은 기관·기업 프로필의 매출배율·정원표·라인 프로필 목록을 반복 계산하지 않는다 */
function revInfoOf(s,prof){var m=_pmGet();if(m&&prof&&prof.key){var k='hc.rv|'+prof.key;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];var r=revInfoOf0(s,prof);m[k]=r;return r;}return revInfoOf0(s,prof);}
function capsOf(s,prof){var m=_pmGet();if(m&&prof&&prof.key){var k='hc.caps|'+prof.key;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];var r=capsOf0(s,prof);m[k]=r;return r;}return capsOf0(s,prof);}
function collectProfiles(s){var m=_pmGet();if(m){if(Object.prototype.hasOwnProperty.call(m,'hc.cp'))return m['hc.cp'];return m['hc.cp']=collectProfiles0(s);}return collectProfiles0(s);}
function panelSectionHtml(s){
 try{
  if(!s||!s.player)return '';
  var pp=s.proxyPol;if(!pp||!pp.nodes)return '';
  var arr=collectProfiles(s);if(!arr.length)return '';
  injectCss();
  var st=ensureHC(pp);
  var h='<details class="hc-sec" id="hc281-sec" data-hc-sec="1" open><summary class="hc-sum"><span>🧮 기관·기업별 직급 정원(TO)</span><span class="tag" data-hc-org-n="'+arr.length+'">'+arr.length+'곳</span><span class="tag" data-hc-stats="1">승진·취업·특채 차단 '+(st.stats.blocked||0)+'</span></summary><div class="hc-body">';
  h+='<div class="hc-note">모든 기업·공공기관은 직급마다 고정 정원(TO)이 있습니다 — 공공기관은 <b>본사 1곳(사장 1)</b> + <b>시·도 지역본부</b>(본부당 본부장 1) + <b>산하 지사·지점</b>(부장/지사장) 구조로 산출. 정원이 차면 승진·취업·특채가 <b>정원 마감</b>으로 차단됩니다(본체 재직자 포함).</div>';
  h+='<div class="hc-note" data-hc-map286="1">🧭 좌석 5단계 ↔ 직급: <b>Lv.1</b> 사원/대리(신입사원·사원·대리) · <b>Lv.2</b> 과장/차장(과장·차장) · <b>Lv.3</b> 부장(지사장) · <b>Lv.4</b> 본부장(지역본부장)·상임이사 · <b>Lv.5</b> 사장(기관장) — 본체 재직 직급도 같은 이름의 좌석으로 집계됩니다.</div>';
  h+='<div class="hc-note" data-hc-rev-note="1">📈 기업(corp) 정원은 <b>기업 연매출</b>에 연동됩니다 — 기준 매출 대비 실질 배율에 따라 Lv.1~Lv.4 가 자동 스케일(×0.70~×2.00) · <b>Lv.5 대표/행장·대표는 항상 1명 고정</b> · 매출이 줄어 정원이 줄어도 기존 심복은 해고하지 않고 <b>초과(신규 충원 중단)</b>으로 표시합니다.</div>';
  if(st.stats.demoted||st.stats.overflow)h+='<div class="hc-note" data-hc-reconcile="1">🧮 구세이브 정원 정합 — 하위 직급 안전 조정 '+st.stats.demoted+'건'+(st.stats.overflow?(' · 정원 외(toOverflow) '+st.stats.overflow+'명'):'')+' · 삭제 0명</div>';
  for(var i=0;i<arr.length;i++){
   var g=arr[i];var prof=g.prof;
   var line=lineHtml(s,prof,{attr:' data-hc-panel="'+esc(prof.key)+'"'});
   var _ctl282='';try{if(root.RW_LINE_CONTROL&&root.RW_LINE_CONTROL.cardHtml)_ctl282=root.RW_LINE_CONTROL.cardHtml(s,prof)||'';}catch(_eCtl282){} /* [B282] 장악률 배지·3줄 게이지·효과/리스크 */
   h+='<div class="hc-org" data-hc-org="'+esc(prof.key)+'"><div class="hc-org-h">'+(prof.track==='diplo'?'🌐':(prof.track==='legal'?'⚖️':'🏢'))+' '+esc(prof.name)+' <span class="tag">'+esc(prof.clsLabel||prof.type||'')+'</span> <span class="tag">'+(prof.track==='pubcorp'?esc(prof.basis):(prof.track==='corp'?('본부 '+prof.hq+'곳'):esc(prof.basis)))+'</span> <span class="tag">라인 '+g.members+'명'+(g.self?' + 본체':'')+'</span></div>'+line+_ctl282+'</div>';
  }
  h+='</div></details>';
  return h;
 }catch(e){return '';}
}
/* 승진 버튼 옆 정원 마감 표시용 — nodeChipsHtml 훅 */
function nodeBlockHtml(s,pp,node,nextLv){
 try{
  var c=node&&node.career;if(!c||!c.track)return '';
  var prof=refFromCareer(s,c);if(!prof)return '';
  var maxLv=prof.maxLevel||5;
  var lv=Math.floor(+nextLv||0);
  /* [B286] 최고직급 위(lv>max)는 cap 0인 좌석이 아니라 '최고직급 도달' 문구 · cap 없는 좌석은 마감 아님 */
  if(lv>maxLv)return '🏁 최고직급 도달 ('+shortName(prof,maxLv)+' Lv.'+maxLv+')';
  if(lv<1)return '';
  var u=usageOf(s,prof,lv,node.uid);
  if(!(u.cap>0)||u.used<u.cap)return '';
  if(u.used>u.cap)return '🚫 정원 초과 ('+shortName(prof,lv)+' '+u.used+'/'+u.cap+'명 · 신규 충원 중단)'; /* [B302] 매출 감소로 정원 축소 */
  return '🚫 정원 마감 ('+shortName(prof,lv)+' '+u.used+'/'+u.cap+'명)';
 }catch(e){return '';}
}

/* ─────────────────────────── B279 전체 공공기관 디렉터리 · 선택 모달에 TO 배지 부착 ─────────────────────────── */
function pubProfilesWithUsage(s){
 var out={};var profs=[];
 try{
  var arr=collectProfiles(s);
  for(var i=0;i<arr.length;i++){
   var p=arr[i].prof;if(p.track!=='pubcorp')continue;
   var tot=0;for(var lv=p.maxLevel;lv>=1;lv--)tot+=usageOf(s,p,lv,null).used;
   if(tot>0)out[p.id]={prof:p,members:arr[i].members};
  }
 }catch(e){}
 return out;
}
function injectRow(s,html,id,prof,isPick){
 var tag='data-pbo-id="'+id+'"';
 var idx=html.indexOf(tag);if(idx<0)return html;
 var next=html.indexOf('class="item pbo-row"',idx+tag.length);if(next<0)next=html.length;
 var chunk=html.slice(idx,next);
 var ri=chunk.indexOf('<div class="r">');
 if(ri<0)return html;
 var badge=lineHtml(s,prof,{attr:' data-hc-dir="'+esc(id)+'"',basis:false});
 var newChunk=chunk.slice(0,ri)+badge+chunk.slice(ri);
 if(isPick){
  var u1=usageOf(s,prof,1,null);
  if(u1.closed){
   var re=/<button[^>]*data-k="lineHire"[^>]*>[\s\S]*?<\/button>/;
   newChunk=newChunk.replace(re,'<button type="button" class="btn" disabled data-hc-full="1" title="'+esc('정원 마감 ('+shortName(prof,1)+' '+u1.used+'/'+u1.cap+'명)')+'">정원 마감 ('+esc(shortName(prof,1))+' '+u1.used+'/'+u1.cap+'명)</button>');
  }
 }
 return html.slice(0,idx)+newChunk+html.slice(next);
}
function injectPubDir(s,html){
 try{
  if(!html||html.indexOf('pbo-row')<0)return html;
  var us=pubProfilesWithUsage(s);if(!us)return html;
  for(var id in us){html=injectRow(s,html,id,us[id].prof,false);}
 }catch(e){}
 return html;
}
function injectPickModal(s,html){
 try{
  if(!html||html.indexOf('pbo-row')<0)return html;
  var us=pubProfilesWithUsage(s);if(!us)return html;
  for(var id in us){html=injectRow(s,html,id,us[id].prof,true);}
 }catch(e){}
 return html;
}
function wrapPubOrgs(){
 try{
  var P=root.RW_PUBORGS;if(!P||P.__hc281)return;
  try{Object.defineProperty(P,'__hc281',{value:true,enumerable:false});}catch(e){P.__hc281=true;}
  if(typeof P.screenHtml==='function'){
   var o1=P.screenHtml;P.screenHtml=function(s,p){var h=o1.apply(this,arguments);try{return injectPubDir(s||STATE(),h);}catch(e){return h;}};
  }
  if(typeof P.modalHtml==='function'){
   var o2=P.modalHtml;P.modalHtml=function(m){var h=o2.apply(this,arguments);try{return injectPickModal(STATE(),h);}catch(e){return h;}};
  }
 }catch(e){}
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,VERSION:VERSION,DAY_MIN:DAY_MIN,
 RANK_SHORT:RANK_SHORT,PUB_HQ:PUB_HQ,CORP_TIER:CORP_TIER,CORP_CAPS:CORP_CAPS,FIXED_TRACK_CAPS:FIXED_TRACK_CAPS,DEFAULT_CAPS:DEFAULT_CAPS,
 entityKey:entityKey,profileOf:function(trackId,id,extra){return profileOfIds(trackId,id,extra);},
 profileOfCareer:function(s,c){if(!c)return null;var m=_pmGet();if(m&&c.uid){var k='hc.pfc|'+c.uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];var r=refFromCareer(s,c);m[k]=r;return r;}return refFromCareer(s,c);},
 seatCapOf:seatCapOf,totalSeatCap:totalSeatCap,shortName:shortName,
 usageOf:usageOf,blockReason:blockReason,blockReasonFor:blockReasonFor,probeForEntity:probeForEntity,playerSeat:playerSeat,
 ensureHC:ensureHC,bumpStat:bumpStat,reconcileAllLineSeats:reconcileAllLineSeats,
 lineHtml:lineHtml,nodeLineHtml:nodeLineHtml,lineFor:lineFor,revBadgeHtml:revBadgeHtml,panelSectionHtml:panelSectionHtml,panelHtml:panelSectionHtml,nodeBlockHtml:nodeBlockHtml,
 injectCss:injectCss,basisText:basisText,collectProfiles:collectProfiles,
 /* [B302] 매출 연동 동적 정원 */
 REV_BANDS:REV_BANDS,REV_PERCAP:REV_PERCAP,REV_SCALE_FLOOR:REV_SCALE_FLOOR,REV_SCALE_CAP:REV_SCALE_CAP,
 corpRevOf:corpRevOf,revInfoOf:revInfoOf,revMultOf:revMultOf,capOf:capOf,baseCapOf:baseCapOf,capsOf:capsOf,totalCapOf:totalCapOf,revStateOf:revStateOf,
 _t:{revPriceIndex:_revPriceIndex,revPhaseMult:_revPhaseMult,revSectorFactor:_revSectorFactor,revPerCap:_revPerCap,revLineHtml:revLineHtml,capsFromHq:capsFromHq,hqOfPubOrg:hqOfPubOrg,isRegionalAgency:isRegionalAgency,levelFromRank:levelFromRank,pubSeatLevel:pubSeatLevel,careerMatchesProfile:careerMatchesProfile,injectPubDir:injectPubDir,injectPickModal:injectPickModal}
};
root.RW_LINE_HEADCOUNT=API;
try{wrapPubOrgs();}catch(eW){}
if(typeof document!=='undefined'){try{injectCss();}catch(eC){}}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
