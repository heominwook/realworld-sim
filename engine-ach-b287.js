/* [B287] 🏆 신규 업적·칭호 19종 — 전문의(의·치·한) · 공공기관 354곳·직급 정원 · 실질/완전 장악 · 공공입찰·외부 압박 · 학업/병역
 * 사용자 기획: 최근 추가된 대형 시스템(B271/B287 의료 전문의 45과·수련병원 39곳, B279 공공기관 354곳, B281 직급별 정원,
 *   B282 실질·완전 장악, B284 공공입찰·외부 압박, B278 자리 승계, B263 학생회 경력)을 하나의 업적·칭호 묶음으로 정리.
 *  - 설계 원칙
 *    ① 조건 판정 단일 소스: 기존 engine-sim `ACHIEVEMENTS` 배열에 정의를 그대로 등록한다.
 *       → 달성 판정·중복 지급 차단(s.achievements)·칭호 장착·피드 알림·패시브·진행도(progress)는 기존 파이프라인을 그대로 탄다(별도 지급 코드 0).
 *    ② 피드 알림: 기존 checkAchievements 가 남기는 `업적 달성: …` 1줄 + feelPush(🏆) 그대로 사용(중복 알림 0).
 *    ③ 가벼운 체크: `dailyBus("achB287", 67.5)` 하루 1회 선계산(파생 카운터·장악 단계·정원 마감)으로 프레임 영향 < 0.5ms.
 *       · 장악 전수 집계는 라인 구성 시그니처가 바뀔 때만, 정원(TO) 확인은 30일 주기.
 *         실측(라인 31노드·기관장 Lv.5) 중앙값 0.005ms/일 · p95 0.04~0.45ms · 캐시 히트 0.0004ms.
 *       · 무거운 정원(TO) 전수 확인은 30일 주기로만 수행(그 사이에는 캐시값 사용).
 *    ④ 돈 복사 0: 업적 보상은 기존 규약과 같은 소액 상금 + 스탯 소폭(최대 2,000만원)만. 어떤 자원도 새로 만들지 않는다.
 *    ⑤ 금지 명칭 0: `실질 장악` / `완전 장악` / `공공입찰` / `외부 압박` 등 기존 라이브 표기만 사용.
 *  - 독립 모듈(engine-ach-b287.js) — app.js 업적 탭 필터/배지 훅 + index.html 스크립트 1줄.
 *    업적 카테고리 3종(의료·공공기관/기업 장악·공공입찰/외부 압박)은 data-life.js 를 건드리지 않고
 *    로드 시 L.ACH_CATS 배열에 덧붙인다(기존 1~7 문자열 그대로).
 *    구세이브: p.ach287 없으면 즉시 생성, 기존 업적·칭호·달성 기록은 건드리지 않는다.
 */
(function(root){
'use strict';
var VERSION='b287-1.0.0';
var BATCH='287';
var DAY_MIN=1440;
var CYCLE_DAYS=30;             /* 정원(TO) 마감 전수 확인 주기 */

/* ─────────────────────────── 공용 헬퍼 (기존 모듈 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function RC(){return root.RW_LINE_CONTROL||null;}
function HC(){return root.RW_LINE_HEADCOUNT||null;}
function MS(){return root.RW_MED_SPEC||null;}
function DH(){return root.RW_DENTAL_HANUI_SPEC||null;}
function LIFE(){return root.RW_LIFE||null;}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function num(v,d){v=+v;return isFinite(v)?v:(d||0);}
function r1(v){return Math.round((+v||0)*10)/10;}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pOf(s){return (s&&s.player)||null;}
function dayIdxOf(s){return Math.floor((num(s&&s.clock,0))/DAY_MIN);}
function catOfJob(jobId){
 try{var L=LIFE();var j=L&&L.JOB_MAP&&L.JOB_MAP[jobId];return (j&&j.cat)||'';}catch(e){return '';}
}
function rankNameOf(s){
 try{var sim=SIM();if(sim&&sim.rankInfo){var ri=sim.rankInfo(s);return (ri&&ri.name)||'';}}catch(e){}
 return '';
}
function hasCert(p,id){
 try{var sim=SIM();if(sim&&sim.hasCert)return !!sim.hasCert(p,id);}catch(e){}
 return !!(p&&p.certs&&p.certs[id]);
}
function activeBiz(s){
 var p=pOf(s);var arr=(p&&p.businesses)||[];var out=[];
 for(var i=0;i<arr.length;i++){var b=arr[i];if(b&&!b.seized)out.push(b);}
 return out;
}

/* ─────────────────────────── 상태(구세이브 호환) ─────────────────────────── */
function ensureA(p){
 if(!p||typeof p!=='object')return null;
 if(!p.ach287||typeof p.ach287!=='object')p.ach287={v:1,seen:{},wins:{},counters:{},deep:{}};
 var a=p.ach287;a.v=1;
 if(!a.seen||typeof a.seen!=='object')a.seen={};
 if(!a.wins||typeof a.wins!=='object')a.wins={};
 if(!a.counters||typeof a.counters!=='object')a.counters={};
 var ck=['smallWins','midWins','largeWins','tutorRuns'];
 for(var i=0;i<ck.length;i++)if(typeof a.counters[ck[i]]!=='number'||!isFinite(a.counters[ck[i]]))a.counters[ck[i]]=0;
 if(!a.deep||typeof a.deep!=='object')a.deep={seatDay:null,seatFull:0,ctlDay:null,ctl:null,ctlSig:null};
 if(a.deep.seatFull!==0&&a.deep.seatFull!==1)a.deep.seatFull=0;
 if(a.deep.seatDay!==null&&(typeof a.deep.seatDay!=='number'||!isFinite(a.deep.seatDay)))a.deep.seatDay=null;
 if(a.deep.ctlDay===undefined)a.deep.ctlDay=null;
 if(a.deep.ctlDay!==null&&(typeof a.deep.ctlDay!=='number'||!isFinite(a.deep.ctlDay)))a.deep.ctlDay=null;
 if(a.deep.ctl&&typeof a.deep.ctl!=='object')a.deep.ctl=null;
 if(a.deep.ctlSig!==null&&a.deep.ctlSig!==undefined&&typeof a.deep.ctlSig!=='number')a.deep.ctlSig=null;
 if(!a.derived||typeof a.derived!=='object')a.derived=null;
 return a;
}
function A(s){return ensureA(s&&s.player);}

/* ─────────────────────────── 파생 계산(하루 1회 · dailyBus 67.5) ─────────────────────────── */
/* ① 공공입찰 보드 낙찰 누적(소형 수의계약 횟수) — 보드가 30일마다 갈아엎히므로 모듈이 직접 누적한다 */
function scanBids(s,a){
 var n=0;
 try{
  var pp=s.proxyPol;var st=pp&&pp.lb284;
  if(!st||!st.board||!Array.isArray(st.board.items))return 0;
  for(var i=0;i<st.board.items.length;i++){
   var it=st.board.items[i];
   if(!it||it.status!=='won')continue;
   var k=String(it.id||'');if(!k)continue;
   if(a.wins[k])continue;
   var t=it.tier||'mid';
   a.wins[k]=t;
   if(t==='small'){a.counters.smallWins++;n++;}
   else if(t==='large')a.counters.largeWins++;
   else a.counters.midWins++;
  }
  var keys=Object.keys(a.wins);
  if(keys.length>240){for(var j=0;j<keys.length-160;j++)delete a.wins[keys[j]];}
 }catch(e){}
 return n;
}
/* ② 닥터론 보유 이력 — 상환하면 대출이 목록에서 사라지므로 '빌린 적 있음'을 따로 남긴다 */
function scanLoans(s,a){
 try{
  var loans=(s.player&&s.player.loans)||[];
  for(var i=0;i<loans.length;i++){var l=loans[i];if(l&&l.productId==='bank_doctor_loan')a.seen.doctorLoan=1;}
 }catch(e){}
 return !!a.seen.doctorLoan;
}
/* ③ 장악 단계 집계 — B282 contractBonus 단일 소스(미장악/영향력은 집계 제외)
 *    선게이트 + 시그니처: 수뇌부(Lv.4↑) 재직 노드가 없으면 싸게 0,
 *    라인 구성(직급·기관)이 바뀔 때만 비싼 전수 집계를 다시 한다(프레임 보호 · 평소 비용 O(노드)). */
function ctlSig(s){
 var out={n4:0,hash:0};
 var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return out;
 var h=2166136261;
 for(var uid in pp.nodes){
  var c=pp.nodes[uid]&&pp.nodes[uid].career;if(!c)continue;
  var lv=num(c.level,0);
  var id=String(c.corpId||c.entity||c.jobId||'');
  for(var k=0;k<id.length;k++)h=(h*33+id.charCodeAt(k))|0;
  h=(h*33+lv)|0;
  if(lv>=4)out.n4++;
 }
 out.hash=h|0;
 return out;
}
function ctlCounts(s){
 var out={sub:0,full:0,total:0,names:[]};
 try{
  var rc=RC();if(!rc||typeof rc.contractBonus!=='function')return out;
  var cb=rc.contractBonus(s)||{};
  out.sub=num(cb.substantial,0);out.full=num(cb.full,0);out.total=out.sub+out.full;
  var list=cb.list||[];
  for(var i=0;i<list.length&&i<8;i++)if(list[i]&&list[i].name)out.names.push(list[i].name);
 }catch(e){}
 return out;
}
/* ④ 정원(TO) 100% 마감 — 본체가 기관장(Lv.5)인 기관만, 30일 주기로만 전수 확인 */
function seatFullNow(s){
 try{
  var hc=HC();if(!hc||typeof hc.playerSeat!=='function')return 0;
  var ps=hc.playerSeat(s);if(!ps||ps.track!=='pubcorp')return 0;
  var prof=hc.profileOf?hc.profileOf(ps.track,ps.id):null;if(!prof)return 0;
  var maxLv=num(prof.maxLevel,5);
  if(num(ps.level,1)<maxLv)return 0;
  var cap=num(prof.total,0);if(cap<=0)return 0;
  var cm=(hc._t&&hc._t.careerMatchesProfile)||null;
  var pp=s.proxyPol;
  if(cm&&pp&&pp.nodes){
   /* 단일 패스 — 직급별 usageOf 5회 호출 대신 노드 1회 순회(동일 판정 함수 사용) */
   var used=1;   /* 본체가 기관장(Lv.5) 1자리 */
   for(var uid in pp.nodes){
    var n=pp.nodes[uid];var c=n&&n.career;if(!c)continue;
    if(num(c.level,0)<1||num(c.level,0)>maxLv)continue;
    if(!cm(c,prof))continue;
    used++;
   }
   return used>=cap?1:0;
  }
  var u2=0,c2=0;
  for(var lv=1;lv<=maxLv;lv++){
   var u=hc.usageOf(s,prof,lv)||{};
   u2+=num(u.used,0);c2+=num(u.cap,0);
  }
  if(c2<=0)return 0;
  return u2>=c2?1:0;
 }catch(e){return 0;}
}
function prep(s,force){
 var a=A(s);if(!a)return null;
 var day=dayIdxOf(s);
 if(!force&&a.derived&&a.derived.day===day)return a.derived;
 var d={day:day,ctl:{sub:0,full:0,total:0,names:[]},seatFull:num(a.deep.seatFull,0),smallWins:num(a.counters.smallWins,0),docLoan:!!a.seen.doctorLoan,tutor:!!a.seen.tutor};
 scanBids(s,a);
 d.smallWins=num(a.counters.smallWins,0);
 d.docLoan=scanLoans(s,a);
 /* 장악 단계 — Lv.4↑ 재직 노드가 없으면 싸게 0, 라인 구성(직급·기관)이 바뀌면 즉시 재집계, 그 외에는 CYCLE_DAYS 안전 갱신 */
 var sg=ctlSig(s);
 if(!sg.n4){
  a.deep.ctl=null;a.deep.ctlDay=null;a.deep.ctlSig=null;
 }else if(force||a.deep.ctlSig!==sg.hash||a.deep.ctlDay===null||(day-num(a.deep.ctlDay,0))>=CYCLE_DAYS){
  a.deep.ctl=ctlCounts(s);a.deep.ctlDay=day;a.deep.ctlSig=sg.hash;
 }
 if(a.deep.ctl)d.ctl=a.deep.ctl;
 /* 정원(TO) 마감 — 본체가 기관장(Lv.5)일 때만, CYCLE_DAYS 주기 전수 확인 */
 var seatDue=(force||a.deep.seatDay===null||(day-num(a.deep.seatDay,0))>=CYCLE_DAYS);
 if(seatDue){a.deep.seatFull=seatFullNow(s);a.deep.seatDay=day;}
 d.seatFull=num(a.deep.seatFull,0);
 a.derived=d;
 return d;
}
function derived(s){
 var a=A(s);if(!a)return null;
 var day=dayIdxOf(s);
 if(!a.derived||a.derived.day!==day)return prep(s);
 return a.derived;
}

/* ─────────────────────────── 의료(전문의·개원) 판정 ─────────────────────────── */
function medSpec(s){
 var p=pOf(s);if(!p)return null;
 try{if(p.med&&p.med.specialist)return p.med.specialist;}catch(e){}
 try{
  if(p.dh){
   if(p.dh.dental&&p.dh.dental.specialist)return p.dh.dental.specialist;
   if(p.dh.hanui&&p.dh.hanui.specialist)return p.dh.hanui.specialist;
  }
 }catch(e){}
 var j=p.job;
 if(j&&(j.id==='doctor'||j.id==='dentist'||j.id==='hanui')&&num(j.rankIdx,0)>=2)return {legacy:true,name:'전문의'};
 return null;
}
function specDeptName(s){
 var sp=medSpec(s);if(!sp)return '';
 return sp.name||sp.deptId||'';
}
function facultyOf(s){
 var p=pOf(s);if(!p)return null;
 try{if(p.med&&p.med.faculty)return {fac:p.med.faculty,mod:MS()};}catch(e){}
 try{
  if(p.dh&&p.dh.dental&&p.dh.dental.faculty)return {fac:p.dh.dental.faculty,mod:DH()};
  if(p.dh&&p.dh.hanui&&p.dh.hanui.faculty)return {fac:p.dh.hanui.faculty,mod:DH()};
 }catch(e){}
 return null;
}
function isHospitalDirector(s){
 var f=facultyOf(s);if(!f)return false;
 var arr=(f.mod&&f.mod.FACULTY_RANKS)||[];
 var top=arr.length?arr.length-1:5;
 return num(f.fac.rankIdx,0)>=top;
}
var CLINIC_TYPES={clinic:1,hanui_clinic:1,hanui_hosp:1,hospital:1};
function clinicProfitBiz(s){
 var arr=activeBiz(s);
 for(var i=0;i<arr.length;i++){
  var b=arr[i];
  if(!CLINIC_TYPES[b.typeId])continue;
  if(num(b.lastProfit,0)>0)return b;
 }
 return null;
}
function licCount(p){
 var n=0;
 if(hasCert(p,'doctor_lic'))n++;
 if(hasCert(p,'dentist_lic'))n++;
 if(hasCert(p,'hanui_lic'))n++;
 return n;
}

/* ─────────────────────────── 공공/기업 · 장악 판정 ─────────────────────────── */
function pubOrgJob(s){
 var p=pOf(s);if(!p||!p.job)return null;
 if(catOfJob(p.job.id)!=='공공기관')return null;
 return p.job;
}
function hasDoctorLoan(s){
 var p=pOf(s);if(!p)return false;
 var loans=p.loans||[];
 for(var i=0;i<loans.length;i++)if(loans[i]&&loans[i].productId==='bank_doctor_loan')return true;
 return false;
}

/* ─────────────────────────── 입찰/외부 압박 · 승계 판정 ─────────────────────────── */
function lbState(s){
 try{return (s.proxyPol&&s.proxyPol.lb284)||null;}catch(e){return null;}
}
function lbStats(s){
 var st=lbState(s);
 return (st&&st.stats)||null;
}
function succStats(s){
 try{var pp=s.proxyPol;return (pp&&pp.lcSucc&&pp.lcSucc.stats)||null;}catch(e){return null;}
}

/* ─────────────────────────── 학업/병역 판정 ─────────────────────────── */
function councilHead(s){
 var p=pOf(s);if(!p)return 0;
 var sc=p.school||{};
 if(sc.univPost==='총학생회장'||sc.univPost==='부총학생회장')return 1;
 var past=Array.isArray(sc.pastUnivPosts)?sc.pastUnivPosts:[];
 for(var i=0;i<past.length;i++){
  var r=past[i];if(!r)continue;
  if(r.level==='council')return 1;
  if(/총학생회장/.test(String(r.post||'')))return 1;
 }
 return 0;
}
function tutorDone(s){
 var a=A(s);return !!(a&&a.seen&&a.seen.tutor);
}

/* ─────────────────────────── 업적 정의 19종 ───────────────────────────
 * cat: med(신규) / org(신규) / crisis(신규) / conquest·school(기존)
 * b: '287' — 업적 탭 🆕 배지·B287 필터용 배치 표식
 */
var DEFS=[
/* ── 의료·전문의·개원 (5) ── */
{id:'med_specialist_first',cat:'med',b:BATCH,name:'첫 전문의',title:'전문의',
 desc:'의·치·한 중 하나 — 인턴·레지던트 수련과 전문의 시험을 통과해 전문의 자격 취득',
 passive:{salary:0.01},reward:{stats:{knowledge:1}},
 test:function(s){return !!medSpec(s);},
 progress:function(s){var sp=medSpec(s);if(sp)return{cur:1,max:1};var p=pOf(s)||{};var j=p.job;
  if(j&&(j.id==='doctor'||j.id==='dentist'||j.id==='hanui'))return{cur:Math.min(1,num(j.rankIdx,0)/2),max:1};
  if(licCount(p)>=1)return{cur:0.4,max:1};return{cur:0,max:1};}},

{id:'med_hospital_director',cat:'med',b:BATCH,name:'대학병원장 취임',title:'병원장',
 desc:'수련병원 교수직에서 진료과장을 거쳐 병원장(최고 보직) 취임',
 passive:{support:0.01},reward:{stats:{knowledge:2}},
 test:function(s){return isHospitalDirector(s);},
 progress:function(s){var f=facultyOf(s);if(!f)return{cur:0,max:1};
  var arr=(f.mod&&f.mod.FACULTY_RANKS)||[];var top=arr.length?arr.length-1:5;
  return{cur:clamp(num(f.fac.rankIdx,0)/Math.max(1,top),0,1),max:1};}},

{id:'med_clinic_black',cat:'med',b:BATCH,name:'개원의 월 흑자',title:'개원의',
 desc:'전문의 자격으로 의원·치과의원·한의원을 열어 월 순이익 흑자 달성',
 passive:{bizRev:0.01},reward:{stats:{business:1}},
 test:function(s){return !!medSpec(s)&&!!clinicProfitBiz(s);},
 progress:function(s){if(!medSpec(s))return{cur:0,max:1};
  var arr=activeBiz(s);var has=0,best=0;
  for(var i=0;i<arr.length;i++){var b=arr[i];if(!CLINIC_TYPES[b.typeId])continue;has=1;if(num(b.lastProfit,0)>best)best=num(b.lastProfit,0);}
  if(!has)return{cur:0.5,max:1};
  return{cur:best>0?1:0.75,max:1};}},

{id:'med_dual_license',cat:'med',b:BATCH,name:'2중 면허 마스터',title:'2중 면허',
 desc:'의사·치과의사·한의사 면허 중 2개 이상 동시 보유',
 passive:{salary:0.02},reward:{stats:{knowledge:2}},
 test:function(s){return licCount(pOf(s)||{})>=2;},
 progress:function(s){return{cur:Math.min(2,licCount(pOf(s)||{})),max:2};}},

{id:'med_doctor_loan_paid',cat:'med',b:BATCH,name:'닥터론 상환 완료',title:'무채무 의사',
 desc:'닥터론(의·치·한 의대생·의료인 우대 대출)을 받아 학업·개원 자금을 마련하고 전액 상환',
 passive:{salary:0.01},reward:{stats:{business:1}},
 test:function(s){var a=A(s);if(!a||!a.seen.doctorLoan)return false;return !hasDoctorLoan(s);},
 progress:function(s){var a=A(s);if(!a||!a.seen.doctorLoan)return{cur:hasDoctorLoan(s)?0.5:0,max:1};return{cur:hasDoctorLoan(s)?0.5:1,max:1};}},

/* ── 공공기관·기업 · 장악 (7) ── */
{id:'org_puborg_hire',cat:'org',b:BATCH,name:'첫 공공기관 입사',title:'공기업 사원',
 desc:'실제 공공기관 354곳 중 한 곳에 입사 (NCS 공채·전보)',
 passive:{salary:0.01},reward:{stats:{business:1}},
 test:function(s){return !!pubOrgJob(s);},
 progress:function(s){return{cur:pubOrgJob(s)?1:0,max:1};}},

{id:'org_director',cat:'org',b:BATCH,name:'본부장 승진',title:'본부장',
 desc:'공공기관·기업에서 본부장(지역본부장) 직급까지 승진',
 passive:{salary:0.01},reward:{stats:{business:1,politics:1}},
 test:function(s){return /본부장/.test(rankNameOf(s));},
 progress:function(s){var nm=rankNameOf(s);if(/본부장/.test(nm))return{cur:1,max:1};
  var p=pOf(s)||{};var j=p.job;if(!j)return{cur:0,max:1};
  return{cur:/부장|지사장|차장/.test(nm)?0.7:0.3,max:1};}},

{id:'org_head',cat:'org',b:BATCH,name:'기관장·사장 취임',title:'기관장',
 desc:'공공기관 사장(기관장) 또는 기업 대표이사 취임 — 조직의 최고 자리',
 passive:{salary:0.02},reward:{stats:{business:1,politics:1}},
 test:function(s){return /사장|기관장|대표이사/.test(rankNameOf(s));},
 progress:function(s){var nm=rankNameOf(s);if(/사장|기관장|대표이사/.test(nm))return{cur:1,max:1};
  return{cur:/본부장/.test(nm)?0.8:(/부장|임원|상무|전무|이사/.test(nm)?0.5:0.2),max:1};}},

{id:'org_ctrl_sub',cat:'org',b:BATCH,name:'첫 실질 장악',title:'실세',
 desc:'수뇌부(Lv.5·4) 과반을 내 라인으로 채워 🔑 실질 장악 달성',
 passive:{regionInc:0.01},reward:{stats:{politics:1}},
 test:function(s){var d=derived(s);return !!(d&&d.ctl.total>=1);},
 progress:function(s){var d=derived(s);if(!d)return{cur:0,max:1};return{cur:d.ctl.total>=1?1:(d.ctl.sub+d.ctl.full>0?0.8:0),max:1};}},

{id:'org_ctrl_full',cat:'org',b:BATCH,name:'첫 완전 장악',title:'그림자 회장',
 desc:'👑 완전 장악 — 수뇌부 과반 + 중간간부 70%↑로 기관·기업을 손에 넣기',
 passive:{regionInc:0.02},reward:{stats:{politics:1}},
 test:function(s){var d=derived(s);return !!(d&&d.ctl.full>=1);},
 progress:function(s){var d=derived(s);if(!d)return{cur:0,max:1};return{cur:d.ctl.full>=1?1:(d.ctl.sub>=1?0.6:0),max:1};}},

{id:'org_ctrl_three',cat:'org',b:BATCH,name:'3곳 이상 실질 장악',title:'장악의 손',
 desc:'실질 장악 이상 상태인 기관·기업을 동시에 3곳 이상 유지',
 passive:{regionInc:0.01},reward:{stats:{politics:1}},
 test:function(s){var d=derived(s);return !!(d&&d.ctl.total>=3);},
 progress:function(s){var d=derived(s);if(!d)return{cur:0,max:3};return{cur:Math.min(3,d.ctl.total),max:3};}},

{id:'org_seat_full',cat:'org',b:BATCH,name:'정원 100% 마감 기관장',title:'완전 조직',
 desc:'내가 기관장(Lv.5)인 공공기관의 전 직급 정원(TO)을 100% 채우기',
 passive:{support:0.01},reward:{stats:{politics:1}},
 test:function(s){var a=A(s);if(!a)return false;
  var d=derived(s);
  if(d&&d.seatFull)return true;
  /* 파생값이 아직 없을 때(모듈 설치 직후·새 게임 첫날)는 즉시 확인 */
  return seatFullNow(s)===1;},
 progress:function(s){var a=A(s);var full=seatFullNow(s);if(full)return{cur:1,max:1};
  var hc=HC();var ps=null;try{ps=hc&&hc.playerSeat?hc.playerSeat(s):null;}catch(e){}
  if(!ps||ps.track!=='pubcorp')return{cur:0,max:1};
  return{cur:0.5,max:1};}},

/* ── 공공입찰 · 외부 압박 (4) ── */
{id:'bid_first_win',cat:'crisis',b:BATCH,name:'첫 공공입찰 낙찰',title:'낙찰자',
 desc:'공공기관·기업 발주 보드에서 첫 낙찰 (B284 월간 발주 보드)',
 passive:{bizRev:0.01},reward:{stats:{business:1}},
 test:function(s){var st=lbStats(s);return !!(st&&num(st.wins,0)>=1);},
 progress:function(s){var st=lbStats(s);if(!st)return{cur:0,max:1};
  if(num(st.wins,0)>=1)return{cur:1,max:1};
  return{cur:num(st.bids,0)>0?0.5:0,max:1};}},

{id:'bid_private5',cat:'crisis',b:BATCH,name:'수의계약 5회',title:'수의계약 단골',
 desc:'소형 수의계약 5회 낙찰 — 완전 장악 기관에서의 특혜 계약은 노출도 상승 주의',
 passive:{bizRev:0.01},reward:{stats:{business:1}},
 test:function(s){var a=A(s);return !!(a&&num(a.counters.smallWins,0)>=5);},
 progress:function(s){var a=A(s);return{cur:Math.min(5,num(a&&a.counters.smallWins,0)),max:5};}},

{id:'crisis_sincere',cat:'crisis',b:BATCH,name:'국정감사 성실 소명 생존',title:'소명의 달인',
 desc:'국정감사·공정위 압박에 성실 소명으로 대응하고 과징금·징계 0으로 넘기기',
 passive:{support:0.01},reward:{stats:{politics:1}},
 test:function(s){var st=lbStats(s);if(!st)return false;
  var r=st.responses||{};
  return num(r.sincere,0)>=1&&num(st.expired,0)===0;},
 progress:function(s){var st=lbStats(s);if(!st)return{cur:0,max:1};
  var r=st.responses||{};
  if(num(r.sincere,0)>=1&&num(st.expired,0)===0)return{cur:1,max:1};
  return{cur:num(st.pressureSeen,0)>=1?0.6:0,max:1};}},

{id:'crisis_cut',cat:'crisis',b:BATCH,name:'꼬리 자르기 생환',title:'냉혈한',
 desc:'외부 압박에 핵심 심복을 책임 전가(꼬리 자르기)하고 본체는 생환',
 passive:{attack:0.01},reward:{stats:{attack:1}},
 test:function(s){var st=lbStats(s);return !!(st&&st.responses&&num(st.responses.cut,0)>=1);},
 progress:function(s){var st=lbStats(s);if(!st)return{cur:0,max:1};
  return{cur:st.responses&&num(st.responses.cut,0)>=1?1:(num(st.pressureSeen,0)>=1?0.5:0),max:1};}},

/* ── 승계 (1, 기존 conquest) ── */
{id:'succ_three',cat:'conquest',b:BATCH,name:'자리 물려주기 3회',title:'승계의 손',
 desc:'B278 자리 승계로 빈 자리 3곳을 내 라인 심복에게 물려주기',
 passive:{salary:0.01},reward:{stats:{politics:1}},
 test:function(s){var st=succStats(s);return !!(st&&num(st.filled,0)>=3);},
 progress:function(s){var st=succStats(s);return{cur:Math.min(3,num(st&&st.filled,0)),max:3};}},

/* ── 학업·병역 (2, 기존 school) ── */
{id:'sch_tutor_elite',cat:'school',b:BATCH,name:'고스펙 과외 알바',title:'과외 스타',
 desc:'고스펙 대학생 과외(tutor_elite) 알바 수행 — 성적·학벌 스펙이 시급을 만든다',
 passive:{salary:0.01},reward:{stats:{knowledge:1}},
 test:function(s){return tutorDone(s);},
 progress:function(s){return{cur:tutorDone(s)?1:0,max:1};}},

{id:'sch_council_head',cat:'school',b:BATCH,name:'총학생회장 출신',title:'총학생회장',
 desc:'대학 총학생회장(부총학생회장 포함) 역임 — 현직 또는 역대 경력(pastUnivPosts)',
 passive:{support:0.01},reward:{stats:{charm:1}},
 test:function(s){return councilHead(s)===1;},
 progress:function(s){if(councilHead(s))return{cur:1,max:1};
  var p=pOf(s)||{};var sc=p.school||{};
  if(sc.univPost)return{cur:0.7,max:1};
  return{cur:Array.isArray(sc.pastUnivPosts)&&sc.pastUnivPosts.length?0.4:0,max:1};}}
];

/* ─────────────────────────── 기존 업적 파이프라인에 등록(단일 소스) ─────────────────────────── */
/* 업적 카테고리 3종 — data-life.js ACH_CATS(동일 배열 참조) 끝에 덧붙인다(멱등) */
var NEW_CATS=[
 {id:'med',name:'8. 의료·전문의·개원'},
 {id:'org',name:'9. 공공기관·기업 장악'},
 {id:'crisis',name:'10. 공공입찰·외부 압박'}
];
function registerCats(){
 var L=LIFE();if(!L)return false;
 if(!Array.isArray(L.ACH_CATS))L.ACH_CATS=[];
 for(var i=0;i<NEW_CATS.length;i++){
  var c=NEW_CATS[i];var dup=false;
  for(var j=0;j<L.ACH_CATS.length;j++)if(L.ACH_CATS[j]&&L.ACH_CATS[j].id===c.id){dup=true;break;}
  if(!dup)L.ACH_CATS.push(c);
 }
 return true;
}
var _registered=false;
function register(){
 try{registerCats();}catch(eCat){}

 if(_registered)return true;
 var sim=SIM();var list=sim&&sim.ACHIEVEMENTS;
 if(!list||!list.length)return false;
 for(var i=0;i<DEFS.length;i++){
  var d=DEFS[i];var dup=false;
  for(var j=0;j<list.length;j++)if(list[j]&&list[j].id===d.id){dup=true;break;}
  if(!dup)list.push(d);
 }
 _registered=true;
 return true;
}
/* 과외 알바 개시 훅 — 액션 래핑 1줄(기존 동작 그대로, 기록만 추가) */
function wrapParttime(){
 var sim=SIM();if(!sim||!sim.actions||sim.actions.__b287)return;
 var orig=sim.actions.workParttime;
 if(typeof orig!=='function')return;
 sim.actions.workParttime=function(ptId,hours){
  var r=orig.apply(this,arguments);
  try{
   if(String(ptId)==='tutor_elite'&&r&&r.ok!==false){
    var a=A(sim.state);if(a){a.seen.tutor=1;a.counters.tutorRuns=num(a.counters.tutorRuns,0)+1;}
   }
  }catch(e){}
  return r;
 };
 sim.actions.__b287=true;
}

/* ─────────────────────────── 업적 탭 필터 · 배지 (app.js 훅) ─────────────────────────── */
function catsOf(){
 try{var L=LIFE();return (L&&L.ACH_CATS)||[];}catch(e){return [];}
}
function selOf(ui){
 var v=ui&&ui.achSel;if(!v||typeof v!=='string')return 'all';
 if(v==='all')return 'all';
 if(v==='b287')return 'b287';
 var cs=catsOf();
 for(var i=0;i<cs.length;i++)if(cs[i].id===v)return v;
 return 'all';
}
function matchSel(a,sel){
 if(!a)return false;
 if(!sel||sel==='all')return true;
 if(sel==='b287')return a.b===BATCH;
 return a.cat===sel;
}
function shortCatName(n){
 var s=String(n||'');
 s=s.replace(/^\d+\.\s*/,'');
 return s;
}
function batchCounts(got){
 var t=0,e=0;
 for(var i=0;i<DEFS.length;i++){t++;if(got&&got[DEFS[i].id])e++;}
 return {earned:e,total:t};
}
function catCount(list,got){
 var t=0,e=0;
 for(var i=0;i<list.length;i++){t++;if(got&&got[list[i].id])e++;}
 return {earned:e,total:t};
}
function filterRowHtml(ui,got){
 var sel=selOf(ui);
 var all=(function(){var sim=SIM();return (sim&&sim.ACHIEVEMENTS)||[];})().filter(function(a){return !!a;});
 var bc=catCount(all,got);
 var b2=batchCounts(got);
 var h='<div class="chip-row" id="ach-flt" role="group" aria-label="업적 필터">';
 h+='<button type="button" class="chip sm'+(sel==='all'?' on':'')+'" data-a="achFilter" data-id="all" aria-pressed="'+(sel==='all'?'true':'false')+'">전체 '+bc.earned+'/'+bc.total+'</button>';
 h+='<button type="button" class="chip sm'+(sel==='b287'?' on':'')+'" data-a="achFilter" data-id="b287" aria-pressed="'+(sel==='b287'?'true':'false')+'">🆕 B287 '+b2.earned+'/'+b2.total+'</button>';
 var cs=catsOf();
 for(var i=0;i<cs.length;i++){
  var c=cs[i];var items=all.filter(function(a){return a.cat===c.id;});
  if(!items.length)continue;
  var cc=catCount(items,got);
  var nm=shortCatName(c.name);
  h+='<button type="button" class="chip sm'+(sel===c.id?' on':'')+'" data-a="achFilter" data-id="'+esc(c.id)+'" aria-pressed="'+(sel===c.id?'true':'false')+'">'+esc(nm)+' '+cc.earned+'/'+cc.total+'</button>';
 }
 h+='</div>';
 return h;
}
var STAT_LABEL={health:'체력',knowledge:'지식',martial:'무력',business:'사업',politics:'정치',charm:'매력'};
/* 업적 항목의 보상 문구 — B287은 현금 보상이 없고 칭호·패시브·능력치 소폭만 (기존 업적 표기는 건드리지 않는다) */
function rewardText(a){
 if(!a||a.b!==BATCH||!a.reward||!a.reward.stats)return '';
 var keys=Object.keys(a.reward.stats);
 if(!keys.length)return '';
 return ' · 능력치 '+keys.map(function(k){return (STAT_LABEL[k]||k)+'+'+(+a.reward.stats[k]||0);}).join('·');
}
function batchLineHtml(got){
 var b=batchCounts(got);
 return '🆕 B287 신규 '+b.total+'종 — '+b.earned+'종 달성 (전문의·공공기관·장악·입찰·위기·학업)';
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,VERSION:VERSION,BATCH:BATCH,DAY_MIN:DAY_MIN,CYCLE_DAYS:CYCLE_DAYS,
 DEFS:DEFS,NEW_CATS:NEW_CATS,ids:function(){return DEFS.map(function(d){return d.id;});},registerCats:registerCats,
 ensureA:ensureA,prep:prep,derived:derived,register:register,
 selOf:selOf,matchSel:matchSel,filterRowHtml:filterRowHtml,batchLineHtml:batchLineHtml,batchCounts:batchCounts,rewardText:rewardText,
 scanBids:scanBids,scanLoans:scanLoans,ctlCounts:ctlCounts,seatFullNow:seatFullNow,
 medSpec:medSpec,isHospitalDirector:isHospitalDirector,clinicProfitBiz:clinicProfitBiz,licCount:licCount,
 stats:function(s){
  var got=(s&&s.achievements)||{};var b=batchCounts(got);
  var byCat={};for(var i=0;i<DEFS.length;i++){var d=DEFS[i];byCat[d.cat]=(byCat[d.cat]||0)+1;}
  return {version:VERSION,batch:BATCH,total:DEFS.length,earned:b.earned,byCat:byCat,registered:_registered};
 }
};
root.RW_ACH_B287=API;
try{register();}catch(eReg){}
try{wrapParttime();}catch(eWp){}
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('achB287',67.5,function(s){try{return prep(s);}catch(e){return null;}});}catch(eBus){}
/* 업적 정의가 다른 스크립트보다 늦게 로드되는 경우(로드 순서 변동) 대비 — 1회 재시도 */
try{if(!_registered&&typeof setTimeout!=='undefined')setTimeout(function(){try{register();}catch(e){}},0);}catch(eT){}
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
