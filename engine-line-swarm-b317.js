/* [B317] 🏛️ 813,615명 하이브리드 세력 엔진 (O(1) · 지연 0) — RW_LINE_SWARM_B317 b317-1.0.0
 * 사용자 지시: "한도가 원래 그 그 80만 명이 넘지 않나? 그 앞, 전에 계산했던 그 15 곱하기 15? 그거?"
 *             "어, 그렇게 하자. 근데? 지금처럼 막 1년씩 돌릴 때 막 그거 하면 안 돼. 이렇게 오래 걸리면 안 돼."
 *
 *  - 하이브리드 2계층:
 *      ① 핵심 실노드 계층 = 기존 pp.nodes (최대 2,000명 · 이름·직급·보직·자녀 B311·지분 B310·승계 B278·특채 B280 그대로)
 *      ② 말단 집계 풀 계층 = pp.swarm (신규 · 차수 3/4/5 × 계열 5종 = 15버킷 · 인원/충성/역량/자금/월 상납만 숫자로 저장)
 *  - 이론 상한 = 15¹+15²+15³+15⁴+15⁵ = 15+225+3,375+50,625+759,375 = 813,615명
 *      · 차수별 잔여 정원 = 15^d − 실노드(d) · 1·2차 잔여 정원은 말단 풀 최상단(3차 버킷)에 합산
 *      · 말단 조직 = 813,615 − 핵심 실노드 수 (항상 총 세력 ≤ 813,615 불변식)
 *      · 실노드가 성장/영입되어도(MAX_NODES 2,000 도달 이후에도) 남은 정원 안에서 말단이 자연 확충
 *  - 일일 틱 O(1): 버킷 15개에 닫힌 수식(기하 급수)만 — 개별 81만 루프 절대 금지
 *      · 충성·역량은 목표값으로 기하 수렴 (Math.pow 1회/틱 공용)
 *      · 말단 인원은 로지스틱 닫힌 수식으로 천장까지 자연 성장 (천장 도달 시 exp 호출 0)
 *      · 30일 주기 월 정산: 버킷별 회비 수입 → 10% 상납(d5→d4→d3→본체) · 자금 풀 20% 운영비 소각
 *  - 돈 복사 0: 상납은 보낸 버킷의 수입(90% 잔류분)에서 먼저 차감된 금액만큼만 본체(p.cash)로 입금(보존 법칙).
 *      init/ensure 는 p.cash 불변. 같은 날(같은 정산 주기) 재호출은 멱등(중복 지급 0).
 *  - 세이브 호환: pp.swarm 없으면 자동 멱등 초기화(기존 pp.nodes 삭제·변형 0). 세이브 증가 ≈ 1KB (≤ 5KB).
 *  - UI: 내 라인 · 조직도(#px219-card) 상단에 「🏛️ 총 세력 813,615명 (핵심 실노드 897 · 말단 조직 812,718)」 배지
 *        + 접힘 가능한 「📊 차수·계열별 말단 집계표」(터치 타깃 ≥ 32px) · 기존 80만 가상 말단 배너를 813,615 천장으로 교체.
 *  - 독립 모듈 — index.html 스크립트 1줄. 기존 engine-*.js·app.js 0줄 수정(패널 HTML 래핑만).
 */
(function(root){'use strict';
var VERSION='b317-1.0.0';
var VNUM=317;
var DAY_MIN=1440;
var BRANCH=15;                        /* childCapOf 최대 15 */
var DEPTH_MAX=5;
var DEPTH_CAP=[0,15,225,3375,50625,759375]; /* 15^1 .. 15^5 */
var CAP=813615;                       /* 15+225+3375+50625+759375 */
var DEPTHS=[3,4,5];
var TRACKS=['corp','pubcorp','diplo','legal','free'];
var TMETA={
 corp:{name:'기업',icon:'🏢',due:5000,w:18,loy:62,skl:58},
 pubcorp:{name:'공공기관',icon:'🏛️',due:4000,w:16,loy:68,skl:56},
 diplo:{name:'외교',icon:'🌐',due:6000,w:11,loy:66,skl:62},
 legal:{name:'검찰',icon:'⚖️',due:6000,w:9,loy:64,skl:60},
 free:{name:'무직·기타',icon:'🌿',due:2000,w:46,loy:55,skl:45}
};
var NB=15;                /* 3차수 × 5계열 */
var CYCLE_DAYS=30;        /* 월 정산 주기 */
var RATE=0.10;            /* 월 상납 10% (B274 규약 동일) */
var UPKEEP=0.30;          /* 월 조직 운영비 소각 30% — 자금 풀 폭주 방지(화폐 소각) */
var FILL_R=0.018;         /* 일일 로지스틱 성장 계수 */
var LOY_K=0.006;          /* 일일 충성 수렴 계수 */
var SKL_K=0.004;          /* 일일 역량 수렴 계수 */
var SEED_PER_CORE=30;     /* 새 라인: 실노드 1명당 초기 말단 씨앗 */
var MATURE_CORE=100;      /* 구세이브 성숙 기준 — 핵심 실노드 100명 이상이면 말단 조직이 이미 천장까지 차 있다 */
var CORE_SYNC_DAYS=30;    /* 실노드 수 재집계 주기(월 정산마다 1회 — O(1) 유지) */
var INFLUENCE_MAX=1000;   /* 조직 영향력 0~1,000 */
var _RECV4=[0,0,0,0,0],_RECV3=[0,0,0,0,0]; /* 정산 스크래치(할당 0) */

/* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function num(v){return typeof v==='number'&&isFinite(v);}
function clamp(v,a,b){v=+v||0;return v<a?a:(v>b?b:v);}
function clamp01(v){v=+v;if(!isFinite(v))return 0;return v<0?0:(v>1?1:v);}
function r1(v){return Math.round((+v||0)*10)/10;}
function r2(v){return Math.round((+v||0)*100)/100;}
function newArr(v){var a=[];for(var i=0;i<NB;i++)a.push(v);return a;}
function dayOf(s){return Math.floor(((s&&s.clock)||0)/DAY_MIN);}
function fmtInt(v){var n=Math.round(+v||0);return n.toLocaleString('ko-KR');}
function fmtWon(v){var sim=SIM();try{if(sim&&sim.fmtWonX)return sim.fmtWonX(Math.round(+v||0));}catch(e){}return fmtInt(v)+'원';}
/* 틱 경로 전용 — toLocaleString(Intl) 미사용 저비용 포맷(닫힌 틱 비용 보호) */
function fmtWonTick(v){v=Math.round(+v||0);var a=Math.abs(v);if(a>=100000000)return Math.round(v/10000000)/10+'억원';if(a>=10000)return Math.round(v/10000)+'만원';return v+'원';}
/* 세자리 구분 — Intl 없는 저비용(틱 경로 전용) */
function sep(v){var s=String(Math.round(+v||0));var neg=s.charAt(0)==='-';if(neg)s=s.slice(1);var o='';for(var i=0;i<s.length;i++){if(i>0&&(s.length-i)%3===0)o+=',';o+=s.charAt(i);}return (neg?'-':'')+o;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pushFeed(s,t,k){var sim=SIM();var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(sim&&sim.pushFeed)sim.pushFeed(s,t,k);}catch(e){}}
function cashDelta(p,d){var sim=SIM();try{if(sim&&sim.cashDelta)return sim.cashDelta(p,d);}catch(e){}p.cash=(+p.cash||0)+d;return d;}
function priceIdx(s){try{var sim=SIM();if(sim&&sim.priceIndexOf){var v=sim.priceIndexOf(s);if(num(v)&&v>0)return v;}}catch(e){}return 1;}

/* ─────────────────────────── 버킷 메타 ─────────────────────────── */
function loyTarget(i){var t=i%5,d=(i/5)|0;return Math.max(20,TMETA[TRACKS[t]].loy-4*d);}
function sklTarget(i){var t=i%5,d=(i/5)|0;return Math.max(15,TMETA[TRACKS[t]].skl-3*d);}
function qOf(l,sk){return 0.55+0.003*clamp(l,0,100)+0.0015*clamp(sk,0,100);} /* 0.55 .. 1.00 */

/* ─────────────────────────── 핵심 실노드 집계(O(n), 월 1회·렌더 시만) ─────────────────────────── */
function countCore(pp){
 var c={core:0,d1:0,d2:0,d3:0,d4:0,d5:0};
 if(!pp||!pp.nodes)return c;
 var nodes=pp.nodes;
 for(var uid in nodes){
  var n=nodes[uid];if(!n)continue;
  c.core++;
  var d=+n.depth||1;
  if(d<=1)c.d1++;else if(d===2)c.d2++;else if(d===3)c.d3++;else if(d===4)c.d4++;else c.d5++;
 }
 return c;
}
function capacityOf(c){
 var p3=Math.max(0,DEPTH_CAP[3]-c.d3)+Math.max(0,DEPTH_CAP[1]-c.d1)+Math.max(0,DEPTH_CAP[2]-c.d2);
 var p4=Math.max(0,DEPTH_CAP[4]-c.d4);
 var p5=Math.max(0,DEPTH_CAP[5]-c.d5);
 return {p3:p3,p4:p4,p5:p5,total:p3+p4+p5};
}
/* 버킷 인원 배분 — 닫힌 수식: 풀(d) × fill × 계열 가중치, 나머지는 free 버킷에 흡수해 합계 정확 */
function assignCounts(cnt,c,fill){
 var pools=[c.p3,c.p4,c.p5];
 for(var di=0;di<3;di++){
  var target=fill>=1?pools[di]:Math.floor(pools[di]*fill);
  if(!(target>0))target=0;
  var used=0;
  for(var ti=0;ti<5;ti++){var v=Math.floor(target*TMETA[TRACKS[ti]].w/100);cnt[di*5+ti]=v;used+=v;}
  cnt[di*5+4]+=target-used;
 }
 return cnt;
}
function sumCnt(cnt){var s=0;for(var i=0;i<NB;i++)s+=cnt[i]||0;return s;}
var _CPOOL={p3:0,p4:0,p5:0}; /* 정산 스크래치(할당 0) */

/* ─────────────────────────── 상태 초기화(멱등 · 구세이브 호환) ─────────────────────────── */
function validSwarm(sw){
 if(!sw||sw.v!==VNUM)return false;
 if(!Array.isArray(sw.cnt)||sw.cnt.length!==NB||!Array.isArray(sw.loy)||sw.loy.length!==NB||!Array.isArray(sw.skl)||sw.skl.length!==NB||!Array.isArray(sw.fund)||sw.fund.length!==NB||!Array.isArray(sw.trib)||sw.trib.length!==NB)return false;
 if(!Array.isArray(sw.cp)||sw.cp.length!==3)return false;
 if(!num(sw.fill)||!num(sw.core)||!num(sw.cap)||!num(sw.day)||!num(sw.sd)||!num(sw.cd))return false;
 for(var i=0;i<NB;i++){if(!num(sw.cnt[i])||!num(sw.loy[i])||!num(sw.skl[i])||!num(sw.fund[i])||!num(sw.trib[i]))return false;}
 return true;
}
function ensure(s){
 if(!s||typeof s!=='object')return null;
 var pp=s.proxyPol;if(!pp||typeof pp!=='object')return null;
 if(!pp.nodes||typeof pp.nodes!=='object')return null;
 var sw=pp.swarm;
 if(validSwarm(sw))return sw;
 var c=countCore(pp);var cp=capacityOf(c);
 var day=dayOf(s);
 var fill=c.core>=MATURE_CORE?1:(c.core>0?Math.min(1,(c.core*SEED_PER_CORE)/Math.max(1,cp.total)):0); /* 실노드 100명 이상 구세이브 = 성숙한 말단 조직 / 새 라인 = 씨앗부터 로지스틱 성장 */
 var out={v:VNUM,day:day,sd:day,core:c.core,cap:cp.total,cp:[cp.p3,cp.p4,cp.p5],cd:day,fill:fill,cnt:newArr(0),loy:newArr(0),skl:newArr(0),fund:newArr(0),trib:newArr(0),paid:0,paidTotal:0};
 assignCounts(out.cnt,cp,fill);
 for(var i=0;i<NB;i++){out.loy[i]=r1(loyTarget(i)-6);out.skl[i]=r1(sklTarget(i)-8);}
 if(fill>0){ /* 구세이브 말단 조직의 기존 축적 자금(1개월 잔류분) — 유저 현금·원장 무변동 */
  var _price=priceIdx(s);
  for(var j=0;j<NB;j++){
   var _n=out.cnt[j]||0;if(_n<=0)continue;
   var _due=TMETA[TRACKS[j%5]].due;
   var _own=Math.round(_n*_due*qOf(out.loy[j],out.skl[j])*_price);
   out.fund[j]=Math.round(_own*(1-RATE));
  }
 }
 pp.swarm=out;
 return out;
}

/* 실노드 수·차수별 잔여 정원 재집계(90일 주기 닫힌 동기화 · 새 노드 영입/숙청 반영) */
function syncCore(pp,sw,day,force){
 if(!force&&Array.isArray(sw.cp)&&sw.cp.length===3&&num(sw.cd)&&day-sw.cd<CORE_SYNC_DAYS)return;
 var c=countCore(pp);var cp=capacityOf(c);
 sw.core=c.core;sw.cap=cp.total;sw.cp=[cp.p3,cp.p4,cp.p5];sw.cd=day;
 if(c.core<=0)sw.fill=0;
}

/* ─────────────────────────── 월 정산(30일 주기 · 버킷 15개 닫힌 수식) ─────────────────────────── */
function settleCycle(s,pp,sw,day,force){
 syncCore(pp,sw,num(day)?day:0,!!force);
 if(sw.core<=0)sw.fill=0;
 var fill=clamp01(sw.fill);
 _CPOOL.p3=sw.cp[0];_CPOOL.p4=sw.cp[1];_CPOOL.p5=sw.cp[2];
 assignCounts(sw.cnt,_CPOOL,fill);
 var p=s&&s.player;
 var price=priceIdx(s);
 var recv4=_RECV4,recv3=_RECV3; /* 바로 아래 차수가 보낸 상납(계열 동일) — 재사용 스크래치 */
 for(var z=0;z<5;z++){recv4[z]=0;recv3[z]=0;}
 var toPlayer=0;
 for(var di=2;di>=0;di--){                    /* 5차 → 4차 → 3차 (아래에서 위로) */
  for(var ti=0;ti<5;ti++){
   var i=di*5+ti;var n=sw.cnt[i]||0;var td=TMETA[TRACKS[ti]];
   var f0=+sw.fund[i]||0;
   var f=f0-Math.floor(f0*UPKEEP);            /* 월 운영비 소각(화폐 싱크) */
   if(n>0){
    var own=Math.round(n*td.due*qOf(sw.loy[i],sw.skl[i])*price);
    var paid=Math.floor(own*RATE);
    sw.trib[i]=paid;
    f+=own-paid;                              /* 90% 잔류분만 풀에 적립(보존) */
    if(di===2)recv4[ti]+=paid;else if(di===1)recv3[ti]+=paid;else toPlayer+=paid;
   }else{sw.trib[i]=0;}
   if(di===1)f+=recv4[ti];else if(di===0)f+=recv3[ti];
   sw.fund[i]=Math.max(0,Math.round(f));
  }
 }
 sw.paid=toPlayer;
 if(toPlayer>0&&p){
  sw.paidTotal=(+sw.paidTotal||0)+toPlayer;
  cashDelta(p,toPlayer);
  try{if(p.lifetime)p.lifetime.earned=(+p.lifetime.earned||0)+toPlayer;}catch(eLt){}
  pushFeed(s,'💸 말단 조직 월 상납 +'+fmtWonTick(toPlayer)+' — 3차 말단 '+sep(sw.cnt[0]+sw.cnt[1]+sw.cnt[2]+sw.cnt[3]+sw.cnt[4])+'명 · 말단 조직 '+sep(sumCnt(sw.cnt))+'명 (월 회비 10%)','money');
 }
 return toPlayer;
}
/* 테스트·수동 정산용: 30일 주기 1회분을 즉시 정산한다(사이클 마커를 30일 전진 → dailyTick 과 중복 정산 0) */
function settleNow(s){
 s=s||STATE();if(!s||!s.player)return 0;
 var pp=s.proxyPol;if(!pp||!pp.nodes)return 0;
 var sw=ensure(s);if(!sw)return 0;
 sw.sd=(+sw.sd||dayOf(s))+CYCLE_DAYS;
 return settleCycle(s,pp,sw,dayOf(s),true);
}

/* ─────────────────────────── 일일 틱(O(1) · 닫힌 수식) ─────────────────────────── */
function dailyTick(s,d){
 if(!s||!s.player)return null;
 var pp=s.proxyPol;if(!pp||!pp.nodes)return null;
 var sw=pp.swarm;if(!sw||sw.v!==VNUM)sw=ensure(s);
 if(!sw)return null;
 var day=dayOf(s);
 if(!isFinite(day))return null;
 if(day<=sw.day)return null;                 /* 같은 날 재호출 멱등 */
 var dt=day-sw.day;if(!(dt>0))return null;if(dt>36500)dt=36500;
 sw.day=day;
 /* 1) 충성·역량 — 목표값으로 기하 수렴(버킷 15개) */
 var pl=dt===1?(1-LOY_K):Math.pow(1-LOY_K,dt),ps=dt===1?(1-SKL_K):Math.pow(1-SKL_K,dt);
 for(var i=0;i<NB;i++){
  var lt=loyTarget(i),st=sklTarget(i);
  var l=+sw.loy[i],k=+sw.skl[i];
  if(!num(l))l=lt-6;if(!num(k))k=st-8;
  if(l!==lt)sw.loy[i]=r2(lt+(l-lt)*pl);
  if(k!==st)sw.skl[i]=r2(st+(k-st)*ps);
 }
 /* 2) 말단 자연 성장 — 로지스틱 닫힌 수식(천장 도달 시 exp 호출 0) */
 if(sw.core<=0&&sw.fill<=0){                 /* 새 라인: 첫 실노드가 생기면 씨앗 투입 */
  var c0=countCore(pp);
  if(c0.core>0){var cp0=capacityOf(c0);sw.core=c0.core;sw.cap=cp0.total;sw.cp=[cp0.p3,cp0.p4,cp0.p5];sw.cd=day;}
 }
 if(sw.fill<1&&sw.core>0&&sw.cap>0){
  if(sw.fill<=0){sw.fill=Math.min(1,(sw.core*SEED_PER_CORE)/sw.cap);}
  else{var f0=clamp01(sw.fill);var e=dt===1?Math.exp(-FILL_R):Math.exp(-FILL_R*dt);var nf=1/(1+((1-f0)/f0)*e);if(nf>0.9995)nf=1;sw.fill=nf;}
 }
 /* 3) 월 정산 — 30일 주기 */
 var guard=0;
 while(day-sw.sd>=CYCLE_DAYS&&guard++<240){sw.sd+=CYCLE_DAYS;settleCycle(s,pp,sw,sw.sd,false);}
 void d;
 return null;
}

/* ─────────────────────────── 요약(읽기 전용 · O(n)+O(15)) ─────────────────────────── */
function summary(s){
 var out={ok:false,cap:CAP,core:0,swarm:0,total:0,fill:0,capTerm:0,buckets:[],funds:0,monthly:0,playerMonthly:0,estPlayer:0,estMonthly:0,influence:0,paidTotal:0,avgLoy:0,avgSkl:0,depthCore:null};
 try{
  s=s||STATE();if(!s||!s.player)return out;
  var pp=s.proxyPol;if(!pp||!pp.nodes)return out;
  var sw=ensure(s);if(!sw)return out;
  var c=countCore(pp);var cp=capacityOf(c);
  var fill=clamp01(sw.fill);
  var cnt=newArr(0);assignCounts(cnt,cp,fill);
  out.core=c.core;out.capTerm=cp.total;out.depthCore={d1:c.d1,d2:c.d2,d3:c.d3,d4:c.d4,d5:c.d5};
  var price=priceIdx(s);
  var sum=0,lw=0,swk=0,estM=0,estP=0;
  for(var i=0;i<NB;i++){
   var ti=i%5,di=(i/5)|0;var td=TMETA[TRACKS[ti]];
   var n=cnt[i]||0;var l=+sw.loy[i]||0,sk=+sw.skl[i]||0;
   var est=n>0?Math.floor(Math.round(n*td.due*qOf(l,sk)*price)*RATE):0;
   var fund=Math.max(0,Math.round(+sw.fund[i]||0));
   var trib=Math.max(0,Math.round(+sw.trib[i]||0));
   out.buckets.push({i:i,depth:DEPTHS[di],track:TRACKS[ti],name:td.name,icon:td.icon,cnt:n,loy:l,skl:sk,fund:fund,trib:trib,est:est});
   sum+=n;lw+=n*l;swk+=n*sk;out.funds+=fund;out.monthly+=trib;estM+=est;
   if(di===0){out.playerMonthly+=trib;estP+=est;}
  }
  out.swarm=sum;out.total=c.core+sum;out.fill=fill;
  out.avgLoy=sum>0?lw/sum:0;out.avgSkl=sum>0?swk/sum:0;
  out.estMonthly=estM;out.estPlayer=estP;
  out.influence=Math.round(INFLUENCE_MAX*(sum/CAP)*(out.avgLoy/100)*(out.avgSkl/100));
  out.paidTotal=Math.max(0,Math.round(+sw.paidTotal||0));
  out.ok=true;
 }catch(e){}
 return out;
}

/* ─────────────────────────── UI (360px · 터치 타깃 ≥ 32px) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('sw317-css'))return;
  var st=document.createElement('style');st.id='sw317-css';
  st.textContent=
   '.sw317-badge{margin:5px 0 6px;padding:8px 10px;border:1px solid rgba(147,197,253,.35);border-radius:10px;background:rgba(29,78,216,.10);min-width:0;box-sizing:border-box}'+
   '.sw317-badge .sw317-top{display:flex;align-items:baseline;gap:5px;flex-wrap:wrap;min-width:0}'+
   '.sw317-badge .sw317-tt{font-size:12.5px;font-weight:800;color:var(--text,#F2F6FB)}'+
   '.sw317-badge .sw317-tot{font-size:16px;font-weight:900;color:var(--text,#F2F6FB);letter-spacing:-.01em}'+
   '.sw317-badge .sw317-ln{font-size:12px;font-weight:700;color:var(--text,#F2F6FB);margin-top:2px;line-height:1.35;overflow-wrap:anywhere}'+
   '.sw317-badge .sw317-ln b{font-weight:900}'+
   '.sw317-badge .sw317-ln2{font-size:10.5px;font-weight:600;color:var(--quiet,#B8C8DA);margin-top:3px;line-height:1.4;overflow-wrap:anywhere}'+
   '.sw317-tbl{margin:4px 0 6px;border:1px solid var(--fill,rgba(255,255,255,.08));border-radius:10px;background:var(--fill2,rgba(255,255,255,.06));min-width:0;box-sizing:border-box}'+
   '.sw317-tbl>summary.sw317-sum{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:38px;padding:8px 10px;cursor:pointer;list-style:none;min-width:0;box-sizing:border-box}'+
   '.sw317-tbl>summary.sw317-sum::-webkit-details-marker{display:none}'+
   '.sw317-tbl>summary.sw317-sum .sw317-sumt{flex:1 1 auto;min-width:0;font-size:12px;font-weight:800;color:var(--text,#F2F6FB);line-height:1.3;white-space:normal}'+
   '.sw317-tbl>summary.sw317-sum .sw317-sumn{flex:0 0 auto;font-size:10.5px;font-weight:700;color:var(--quiet,#B8C8DA);white-space:nowrap}'+
   '.sw317-tbl .sw317-body{padding:0 10px 8px;min-width:0;box-sizing:border-box}'+
   '.sw317-tbl .sw317-r{padding:6px 0;border-top:1px dashed var(--fill,rgba(255,255,255,.08));min-width:0}'+
   '.sw317-tbl .sw317-r1{display:flex;align-items:baseline;justify-content:space-between;gap:6px;min-width:0}'+
   '.sw317-tbl .sw317-k{flex:1 1 auto;min-width:0;font-size:11.5px;font-weight:800;color:var(--text,#F2F6FB);line-height:1.3;overflow-wrap:anywhere}'+
   '.sw317-tbl .sw317-n{flex:0 0 auto;font-size:11.5px;font-weight:800;color:var(--text,#F2F6FB);white-space:nowrap}'+
   '.sw317-tbl .sw317-r2{font-size:10.5px;font-weight:600;color:var(--quiet,#B8C8DA);line-height:1.4;margin-top:1px;overflow-wrap:anywhere}'+
   '.sw317-tbl .sw317-ftr{padding-top:6px;border-top:1px solid var(--fill,rgba(255,255,255,.08));font-size:10.5px;font-weight:700;color:var(--quiet,#B8C8DA);line-height:1.45;overflow-wrap:anywhere}';
  document.head.appendChild(st);
 }catch(e){}
}
function payTxt(m){return m.playerMonthly>0?fmtWon(m.playerMonthly):(fmtWon(m.estPlayer)+' 예상');}
function badgeHtml(s,m){
 if(!m)m=summary(s);if(!m.ok)return '';
 injectCss();
 var h='<div class="card sw317-badge" id="swarm317-badge" data-b317-badge="1" data-b317-total="'+m.total+'" data-b317-core="'+m.core+'" data-b317-swarm="'+m.swarm+'">';
 h+='<div class="sw317-top"><span class="sw317-ic">🏛️</span><span class="sw317-tt">총 세력</span><span class="sw317-tot" data-b317-total-txt="1">'+fmtInt(m.total)+'명</span></div>';
 h+='<div class="sw317-ln" data-b317-split="1">핵심 실노드 <b>'+fmtInt(m.core)+'명</b> · 말단 조직 <b>'+fmtInt(m.swarm)+'명</b></div>';
 h+='<div class="sw317-ln2">천장 '+fmtInt(CAP)+'명 = 15¹+15²+15³+15⁴+15⁵ · 조직 영향력 <b>'+fmtInt(m.influence)+'</b>/1,000 · 말단 월 상납 <b>'+esc(payTxt(m))+'</b></div>';
 h+='</div>';
 return h;
}
function tableHtml(s,m){
 if(!m)m=summary(s);if(!m.ok)return '';
 injectCss();
 var h='<details class="sw317-tbl" id="swarm317-table" data-b317-table="1"><summary class="sw317-sum" data-b317-sum="1"><span class="sw317-sumt">📊 차수·계열별 말단 집계표</span><span class="sw317-sumn">'+NB+'버킷 · '+fmtInt(m.swarm)+'명</span></summary><div class="sw317-body">';
 for(var i=0;i<NB;i++){
  var b=m.buckets[i];
  h+='<div class="sw317-r" data-b317-b="'+i+'" data-b317-d="'+b.depth+'" data-b317-t="'+b.track+'">';
  h+='<div class="sw317-r1"><span class="sw317-k">'+b.depth+'차 · '+b.icon+' '+esc(b.name)+'</span><span class="sw317-n">'+fmtInt(b.cnt)+'명</span></div>';
  h+='<div class="sw317-r2">충성 '+Math.round(b.loy)+'% · 역량 '+Math.round(b.skl)+' · 자금 '+esc(fmtWon(b.fund))+' · 월 상납 '+esc(fmtWon(b.trib>0?b.trib:b.est))+'</div>';
  h+='</div>';
 }
 h+='<div class="sw317-ftr" data-b317-ftr="1">합계 '+fmtInt(m.swarm)+'명 · 자금 '+esc(fmtWon(m.funds))+' · 월 상납 '+esc(fmtWon(m.monthly>0?m.monthly:m.estMonthly))+' (→ 나 '+esc(payTxt(m))+') · 누적 상납 '+esc(fmtWon(m.paidTotal))+'</div>';
 h+='</div></details>';
 return h;
}
function bannerText(s,m){
 if(!m)m=summary(s);if(!m.ok)return '';
 return '🏛️ 하이브리드 세력 — 총 '+fmtInt(m.total)+'명 (핵심 실노드 '+fmtInt(m.core)+'명 + 말단 조직 '+fmtInt(m.swarm)+'명 · 이론 상한 15⁵ '+fmtInt(CAP)+') · 말단 월 상납 '+payTxt(m)+' · 조직 영향력 '+fmtInt(m.influence)+'/1,000';
}
function bannerHtml(s,m){var t=bannerText(s,m);return t?('<div class="lc-banner-i" data-lc-virtual="1" data-b317-banner="1">'+esc(t)+'</div>'):'';}

/* ─────────────────────────── 패널 래핑 — #px219-card 상단에 배지·집계표 주입 ─────────────────────────── */
function wrapPanel(){
 try{
  var P=root.RW_PROXY_POL;if(!P||typeof P.panelHtml!=='function')return false;
  if(P.__b317)return true;
  var orig=P.panelHtml;
  P.panelHtml=function(s,p){
   var html='';try{html=orig.apply(this,arguments)||'';}catch(e){return '';}
   try{
    if(typeof html==='string'&&html.indexOf('id="px219-card"')>=0&&s&&s.player){
     var hi=html.indexOf('</h3>');
     var _m=summary(s); /* 렌더 1회 요약 공유(배지·집계표·배너) */
     if(hi>=0){html=html.slice(0,hi+5)+badgeHtml(s,_m)+tableHtml(s,_m)+html.slice(hi+5);}
     html=html.replace(/<div class="lc-banner-i" data-lc-virtual="1">[\s\S]*?<\/div>/,bannerHtml(s,_m));
    }
   }catch(e2){}
   return html;
  };
  try{Object.defineProperty(P,'__b317',{value:true});}catch(eD){P.__b317=true;}
  return true;
 }catch(e){return false;}
}
try{wrapPanel();}catch(eW){}

/* ─────────────────────────── API · dailyBus 등록 ─────────────────────────── */
var API={
 v:VERSION,
 BRANCH:BRANCH,DEPTH_MAX:DEPTH_MAX,DEPTH_CAP:DEPTH_CAP,CAP:CAP,DEPTHS:DEPTHS,TRACKS:TRACKS,TMETA:TMETA,N_BUCKET:NB,
 CYCLE_DAYS:CYCLE_DAYS,RATE:RATE,UPKEEP:UPKEEP,FILL_R:FILL_R,LOY_K:LOY_K,SKL_K:SKL_K,SEED_PER_CORE:SEED_PER_CORE,INFLUENCE_MAX:INFLUENCE_MAX,
 ensure:ensure,dailyTick:dailyTick,settleNow:settleNow,summary:summary,
 capOf:function(){return CAP;},
 buckets:function(s){var m=summary(s);return m.buckets;},
 influenceOf:function(s){var m=summary(s);return m.influence;},
 badgeHtml:badgeHtml,tableHtml:tableHtml,bannerText:bannerText,bannerHtml:bannerHtml,wrapPanel:wrapPanel,
 _t:{countCore:countCore,capacityOf:capacityOf,assignCounts:assignCounts,qOf:qOf,loyTarget:loyTarget,sklTarget:sklTarget,settleCycle:settleCycle,dayOf:dayOf}
};
root.RW_LINE_SWARM_B317=API;
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('lineSwarmB317',65,function(s,d){try{return dailyTick(s,d);}catch(e){return null;}});}catch(eReg){}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
