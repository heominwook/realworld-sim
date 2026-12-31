/* [PUBCORP-B216] 금융·정책 공공기관 4종 심화 — 예금보험공사(KDIC) · 한국자산관리공사(KAMCO) · 주택도시보증공사(HUG) · 한국산업은행(KDB)
 * 독립 모듈: 직업 등록(L.JOBS/JOB_MAP) · 기관 상태(s.pubfin) · 고유 직무 액션(쿨다운/승인/실적) · 게임 연동(은행 건전성·온비드 공매·전세/분양보증·정책자금/업종 주가)
 * UI: RW_PUBCORP_FIN.panelHtml(s,p,ri) — app.js jobSpecialPanel 끝에서 호출
 * 액션: handleAction 의 data-a="pcfAct" + data-id → RW_PUBCORP_FIN.act(a, el)
 * 돈복사 금지: 이 모듈은 p.cash 를 늘리지 않는다(지출 −만 존재, Δ ≤ 0). [B226] 단, 연 1회 기재부 경영평가 성과급(월급여 ×0.5 × 등급배율 × π연동 급여)만 예외 — SOC·에너지 공공기관과 동일.
 */
(function(root){'use strict';
var VERSION='b216-1.0.0';
var JOB_IDS=['kdic','kamco','hug','kdb'];
var KDB_SECTORS=['반도체','자동차·모빌리티','2차전지·에너지','기계·로봇·전력기기'];
var KDB_SECTOR_LABEL={'반도체':'반도체','자동차·모빌리티':'완성차','2차전지·에너지':'2차전지','기계·로봇·전력기기':'제조'};

function SIM(){return root.RW_SIM||null;}
function LIFE(){return root.RW_LIFE||null;}
function INT(){var s=SIM();return (s&&s._int)||{};}
function CLAMP(v,a,b){return Math.max(a,Math.min(b,v));}
function R2(v){return Math.round(v*100)/100;}
function DAY(){return 1440;}
function WON(v){var s=SIM();return (s&&s.fmtWonX)?s.fmtWonX(v):String(v);}
function ESC(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function FEED(s,t,k){var i=INT();if(i.pushFeed){try{i.pushFeed(s,t,k);}catch(e){}}}
function LEDGER(s,kind,label,amount,detail){var i=INT();if(i.ledgerAdd){try{i.ledgerAdd(s,kind,label,amount,false,detail);}catch(e){}}}
function PRICE(s,v){var sim=SIM();return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}
function DT(s){var sim=SIM();try{return sim.dt(s.clock);}catch(e){return {y:0,m:0,d:0};}}
function YM(s){var d=DT(s);return d.y+'-'+(d.m<10?'0':'')+d.m;}
function ZH(s,p,salt){var i=INT();var h=0;try{h=Math.abs(i.zHash(String((p&&p.name)||'')+':pcf216:'+salt+':'+Math.floor((s.clock||0)/DAY())));}catch(e){h=0;}return (h%10000)/10000;}

/* ─────────────────────────── 기관 정의 (직급 사다리) ─────────────────────────── */
var INST={
kdic:{
 id:'kdic',name:'예금보험공사',short:'예보',icon:'🏦',ministry:'금융위원회',
 jobName:'예금보험공사 (예보료·부실정리)',
 desc:'예금보험료율 심사 · 부실금융기관 지정·정리 · 파산배당 회수 · 예금자보호 한도 점검',
 req:{minAge:19,edu:'high',stats:{knowledge:56}},
 ranks:[
  {name:'신입사원 (예금보험 심사역)',salary:3400000,months:24,perk:'예금자보호 한도 점검'},
  {name:'대리 (예금보험료·자금운용)',salary:4200000,months:36,perk:'스트레스 테스트'},
  {name:'과장 (예금보험료율 심사)',salary:5400000,months:42,perk:'예보료율 인상·인하 심사 · 파산배당 회수 · 승인 요청'},
  {name:'팀장·부부장 (부실금융기관 정리)',salary:6800000,months:48,perk:'부실금융기관 지정·정리(P&A)'},
  {name:'본부장 (예금자보호·정리계획)',salary:8800000,months:54,perk:'예금자보호·정리계획 총괄'},
  {name:'부사장',salary:10500000,months:60,perk:'기관장 임명 심사 도전'},
  {name:'사장 (기관장)',salary:14000000,months:null,perk:'예금보험기금 운용 총괄'}
 ]
},
kamco:{
 id:'kamco',name:'한국자산관리공사',short:'캠코',icon:'🏢',ministry:'금융위원회',
 jobName:'한국자산관리공사 (NPL·온비드)',
 desc:'부실채권(NPL) 매입·회수 · 국유재산 관리·대부 · 온비드 공매 운영 · 기업 구조조정 지원',
 req:{minAge:19,edu:'high',stats:{knowledge:55}},
 ranks:[
  {name:'신입사원 (자산관리·NPL)',salary:3400000,months:24,perk:'온비드 공매 운영'},
  {name:'대리 (부실채권)',salary:4200000,months:36,perk:'부실채권(NPL) 매입'},
  {name:'과장 (NPL 매입·회수)',salary:5400000,months:42,perk:'NPL 회수·배당 · 승인 요청'},
  {name:'팀장·부부장 (국유재산·온비드)',salary:6800000,months:48,perk:'국유재산 관리·대부'},
  {name:'본부장 (구조조정)',salary:8800000,months:54,perk:'기업 구조조정 지원'},
  {name:'부사장',salary:10500000,months:60,perk:'기관장 임명 심사 도전'},
  {name:'사장 (기관장)',salary:14000000,months:null,perk:'자산관리공사 총괄'}
 ]
},
hug:{
 id:'hug',name:'주택도시보증공사',short:'HUG',icon:'🏘️',ministry:'국토교통부',
 jobName:'주택도시보증공사 (전세·분양보증)',
 desc:'전세보증금 반환보증 심사 · 아파트 분양보증 · 악성임대인 블랙리스트 관리 · 도시재생기금 운용',
 req:{minAge:19,edu:'high',stats:{knowledge:52}},
 ranks:[
  {name:'신입사원 (전세보증 심사역)',salary:3300000,months:24,perk:'전세보증금 반환보증 심사·발급'},
  {name:'대리 (보증심사)',salary:4100000,months:36,perk:'악성임대인 블랙리스트 · 전세사고 예방 점검'},
  {name:'과장 (전세·분양보증)',salary:5200000,months:42,perk:'아파트 분양보증 심사·발급 · 승인 요청'},
  {name:'팀장·부부장 (보증·블랙리스트)',salary:6600000,months:48,perk:'보증 심사 총괄'},
  {name:'본부장 (도시재생기금)',salary:8500000,months:54,perk:'도시재생기금 운용'},
  {name:'부사장',salary:10200000,months:60,perk:'기관장 임명 심사 도전'},
  {name:'사장 (기관장)',salary:13500000,months:null,perk:'주택도시보증공사 총괄'}
 ]
},
kdb:{
 id:'kdb',name:'한국산업은행',short:'산은',icon:'🏭',ministry:'산업통상자원부·금융위원회',
 jobName:'한국산업은행 (정책자금·구조조정)',
 desc:'기간산업 정책자금 대출 · 부실 대기업 구조조정/출자전환 · 첨단/벤처 투자 · 산금채 발행 관리',
 req:{minAge:19,edu:'high',stats:{knowledge:58,business:55}},
 ranks:[
  {name:'신입사원 (정책금융 심사역)',salary:3600000,months:24,perk:'기업 신용·리스크 점검'},
  {name:'대리 (기업금융)',salary:4400000,months:36,perk:'기간산업 정책자금 공급'},
  {name:'과장 (정책자금·산금채)',salary:5800000,months:42,perk:'산금채 발행 관리 · 첨단·벤처 투자 · 승인 요청'},
  {name:'팀장·부부장 (구조조정·출자전환)',salary:7200000,months:48,perk:'부실 대기업 구조조정·출자전환'},
  {name:'본부장 (첨단·벤처투자)',salary:9200000,months:54,perk:'정책금융 총괄'},
  {name:'부행장',salary:11000000,months:60,perk:'기관장 임명 심사 도전'},
  {name:'회장·행장 (기관장)',salary:15000000,months:null,perk:'한국산업은행 총괄'}
 ]
}
};

/* ─────────────────────────── 상태 ─────────────────────────── */
function ensure(s){
 if(!s)return null;
 if(!s.pubfin||typeof s.pubfin!=='object')s.pubfin={v:216};
 var st=s.pubfin;
 if(!st.kdic||typeof st.kdic!=='object')st.kdic={};
 if(!st.kamco||typeof st.kamco!=='object')st.kamco={};
 if(!st.hug||typeof st.hug!=='object')st.hug={};
 if(!st.kdb||typeof st.kdb!=='object')st.kdb={};
 var k=st.kdic;
 if(typeof k.rate!=='number'||!isFinite(k.rate))k.rate=0.08;
 if(typeof k.fund!=='number'||!isFinite(k.fund))k.fund=PRICE(s,5.8e12);
 ['resolved','recovered','pendingRecover','rateUpN','rateDownN','actScore'].forEach(function(x){if(typeof k[x]!=='number'||!isFinite(k[x]))k[x]=0;});
 var m=st.kamco;
 ['npl','bought','recovered','onbidOps','stateRent','stateProps','restructure','restructureFund','actScore'].forEach(function(x){if(typeof m[x]!=='number'||!isFinite(m[x]))m[x]=0;});
 var g=st.hug;
 ['guarantee','issued','saleGuarantee','urbanFund','inspect','accidentsPrevented','actScore'].forEach(function(x){if(typeof g[x]!=='number'||!isFinite(g[x]))g[x]=0;});
 if(!Array.isArray(g.blacklist))g.blacklist=[];
 var b=st.kdb;
 ['policyFund','restructured','equity','venture','bondIssued','monitor','loans','actScore'].forEach(function(x){if(typeof b[x]!=='number'||!isFinite(b[x]))b[x]=0;});
 if(!b.sectorFund||typeof b.sectorFund!=='object')b.sectorFund={};
 if(!st.cd||typeof st.cd!=='object')st.cd={};
 if(!st.appr||typeof st.appr!=='object')st.appr={};
 if(!st.lobby||typeof st.lobby!=='object')st.lobby={};
 var l=st.lobby;
 ['risk','spent','caught','count','bonus'].forEach(function(x){if(typeof l[x]!=='number'||!isFinite(l[x]))l[x]=0;});
 return st;
}
function ensureFin(s){var sim=SIM();try{if(sim&&sim.ensureFin)sim.ensureFin(s);}catch(e){}}

/* ─────────────────────────── 공통 헬퍼 ─────────────────────────── */
function healthState(sc){return sc<8?'closed':(sc<20?'suspend':(sc<35?'watch':'normal'));}
function bankInsts(sim,withSavings){
 return (sim.FIN2_ROSTER||[]).filter(function(it){
   if(!it||!it.sector)return false;
   if(['bank','ibank','locbank'].indexOf(it.sector)>=0)return true;
   return !!(withSavings&&['savings','mutual'].indexOf(it.sector)>=0);
 });
}
function finHealth(instId){var sim=SIM();try{return sim.finHealthOf(SIM().state,instId);}catch(e){return null;}}
function bankHealthOf(s){
 var sim=SIM();ensureFin(s);
 var list=bankInsts(sim,false);var sum=0,n=0,weak=0,worst=null;
 list.forEach(function(it){
  var h=null;try{h=sim.finHealthOf(s,it.id);}catch(e){h=null;}
  if(!h)return;n++;sum+=(h.soundness||0);
  if(h.state==='watch'||h.state==='suspend'||(h.soundness||0)<35)weak++;
  if(!worst||(h.soundness||0)<(worst.soundness||0))worst={id:it.id,name:sim.finName(it.id),soundness:h.soundness||0,state:h.state};
 });
 var avg=n?Math.round(sum/n*10)/10:0;
 return {total:n,avg:avg,weak:weak,worst:worst,index:Math.round(CLAMP(100-avg+weak*8,0,100))};
}
function nudgeBanks(s,delta){
 var sim=SIM();var list=bankInsts(sim,false);var n=0;
 list.forEach(function(it){
  try{var h=sim.finHealthOf(s,it.id);if(!h)return;
   var ns=CLAMP((h.soundness||50)+delta,10,100);
   h.soundness=Math.round(ns*10)/10;
   var stt=healthState(ns);
   if(h.state!==stt&&stt!=='closed'){h.state=stt;h.since=s.clock||0;}
   n++;}catch(e){}
 });
 return n;
}
function addOnbidListing(s,tag){
 if(!Array.isArray(s.auctions))s.auctions=[];
 var i=INT();var W=i.W;if(!W||!W.REGION_LIST||!s.regions)return null;
 var fids=Object.keys(s.factions||{}).filter(function(f){return f!=='me'&&f!=='neutral';});
 if(!fids.length)return null;
 var pool=[];
 W.REGION_LIST.forEach(function(r){
  if(!r||!r.id)return;var rs=s.regions[r.id];if(!rs)return;
  if(!rs.owner||rs.owner==='me'||rs.owner==='neutral'||fids.indexOf(rs.owner)<0)return;
  if(s.auctions.some(function(a){return a&&a.regionId===r.id;}))return;
  pool.push(r);
 });
 if(!pool.length)return null;
 var idx=Math.abs(Math.floor((s.clock||0)/DAY()))%pool.length;
 var r=pool[idx];var rs=s.regions[r.id];
 if(typeof s.nextUid!=='number'||!isFinite(s.nextUid))s.nextUid=1;
 var value=Math.round(PRICE(s,(r.priceEok||10)*1e8)*0.9);
 var h=Math.abs((s.clock||0)%17)/100;
 var a={id:'pcf'+(s.nextUid++),regionId:r.id,factionId:rs.owner,value:value,minBid:Math.round(value*(0.45+h)),until:(s.clock||0)+60*DAY(),createdAt:s.clock||0,src:tag||'kamco'};
 s.auctions.push(a);
 return a;
}
function cdKey(id,sec){return sec?(id+'|'+sec):id;}
function actScore(st,inst){return (st[inst]&&st[inst].actScore)||0;}
function bump(st,inst,n){var o=st[inst];if(o)o.actScore=Math.min(60,(o.actScore||0)+n);}

function evalOf(s,p){
 var st=ensure(s);
 var id=(p&&p.job&&p.job.id)||null;
 if(JOB_IDS.indexOf(id)<0)return {score:0,grade:'-',label:'-',perf:0,act:0,lobby:0};
 var perf=CLAMP(p.job.perf||0,0,100);
 var sc=CLAMP(actScore(st,id),0,35);
 var lobby=st.lobby.risk||0;var bonus=st.lobby.bonus||0;
 var score=Math.round(CLAMP(30+perf*0.35+sc-lobby*0.5+bonus,0,100));
 var grade=score>=90?'S':score>=80?'A':score>=70?'B':score>=50?'C':score>=30?'D':'E';
 var lbl={S:'최우수',A:'우수',B:'양호',C:'보통',D:'미흡',E:'매우 미흡'}[grade];
 return {score:score,grade:grade,label:lbl,perf:Math.round(perf),act:Math.round(sc),lobby:Math.round(lobby)};
}

/* ─────────────────────────── [B226] #13 경영평가 성과급 · 감사 이벤트 · 로비 감쇠 일일 틱 ─────────────────────────── */
var DAY_MS=1440, YEAR_MS=365.2425*1440;
function num(v,d){var n=Number(v);return isFinite(n)?n:(d||0);}
var FIN_GRADES=[{id:'S',label:'탁월',min:90,mult:1.6},{id:'A',label:'우수',min:80,mult:1.3},{id:'B',label:'양호',min:70,mult:1.0},{id:'C',label:'보통',min:50,mult:0.7},{id:'D',label:'미흡',min:30,mult:0.4},{id:'E',label:'매우 미흡',min:0,mult:0.0}];
function finIdOf(s){var p=s&&s.player;return (p&&p.job&&JOB_IDS.indexOf(p.job.id)>=0)?p.job.id:null;}
function finGradeOf(score){var sc=Math.round(num(score,0));for(var i=0;i<FIN_GRADES.length;i++)if(sc>=FIN_GRADES[i].min)return FIN_GRADES[i];return FIN_GRADES[FIN_GRADES.length-1];}
function ensureSched(s,id){
 var st=ensure(s);var rec=st[id];if(!rec)return null;var clk=num(s.clock,0);
 if(typeof rec.evalAt!=='number'||!isFinite(rec.evalAt))rec.evalAt=clk;
 if(typeof rec.nextEvalAt!=='number'||!isFinite(rec.nextEvalAt))rec.nextEvalAt=rec.evalAt+YEAR_MS;
 if(typeof rec.nextAuditAt!=='number'||!isFinite(rec.nextAuditAt))rec.nextAuditAt=rec.evalAt+YEAR_MS/2;
 if(!Array.isArray(rec.evals))rec.evals=[];
 if(typeof rec.auditCount!=='number'||!isFinite(rec.auditCount))rec.auditCount=0;
 if(typeof rec.evalBonus!=='number'||!isFinite(rec.evalBonus))rec.evalBonus=0;
 return rec;
}
/* 연 1회 경영평가 — 등급 확정 · 성과급(월급여 ×0.5 × 등급배율 × 재직 개월 비례 · π 연동 급여) · evalOf 등급과 동일 기준 */
function evaluate(s,id){
 id=id||finIdOf(s);if(!id||JOB_IDS.indexOf(id)<0)return null;
 var p=s&&s.player;if(!p||!p.job||p.job.id!==id)return null;
 var inst=INST[id];var rec=ensureSched(s,id);var ev=evalOf(s,p);var g=finGradeOf(ev.score);
 var ri=null;try{ri=SIM().rankInfo(s);}catch(e0){}
 var salary=Math.max(0,num(ri&&ri.salary,0));
 var months=CLAMP((num(s.clock,0)-num(rec.evalAt,0))/(YEAR_MS/12),0,24);
 var pror=CLAMP(months/12,0,1);
 var paid=Math.round(salary*0.5*g.mult*pror);
 if(paid>0){
  p.cash=num(p.cash,0)+paid;if(p.lifetime)p.lifetime.earned=num(p.lifetime.earned,0)+paid;
  LEDGER(s,'급여','경영평가 성과급 ('+inst.name+' '+g.id+'등급)',paid,[{k:'급여',t:'금융 공공기관 경영평가 '+g.id+'등급('+ev.score+'점) 성과급 — 월급여의 '+Math.round(50*g.mult*pror)+'%',a:paid}]);
 }
 var out={at:num(s.clock,0),inst:id,score:ev.score,grade:g.id,label:g.label,mult:g.mult,bonus:paid,pror:R2(pror),salary:salary};
 rec.evalAt=num(rec.nextEvalAt,0);var guard=0;while(rec.nextEvalAt<=num(s.clock,0)&&guard++<50)rec.nextEvalAt+=YEAR_MS;if(rec.nextEvalAt<=num(s.clock,0))rec.nextEvalAt=num(s.clock,0)+YEAR_MS;
 rec.lastEval=out;rec.evals.unshift({at:out.at,grade:g.id,score:ev.score,bonus:paid});if(rec.evals.length>6)rec.evals.length=6;
 FEED(s,'🎖️ '+inst.name+' 경영평가 '+g.id+'등급('+g.label+') '+ev.score+'점 — '+(paid>0?('성과급 '+WON(paid)+' 지급 (월급여의 '+Math.round(50*g.mult*pror)+'% · π연동)'):('성과급 없음 (배율 ×'+g.mult.toFixed(1)+')')),paid>0?'good':'warn');
 return out;
}
/* 반년 주기 국정감사·감사원 감사 — lobby.risk(청탁·감사 열기)·청렴도·비리 리스크 → 지적/환수(징계) */
function audit(s,id){
 id=id||finIdOf(s);if(!id||JOB_IDS.indexOf(id)<0)return null;
 var p=s&&s.player;if(!p||!p.job||p.job.id!==id)return null;
 var st=ensure(s);var inst=INST[id];var rec=ensureSched(s,id);
 var integ=(p.integrity==null?60:CLAMP(num(p.integrity,60),0,100));
 var corr=CLAMP(num(p.corruptionRisk,0),0,100);
 var heat=CLAMP(num(st.lobby.risk,0),0,100);
 var risk=Math.round(heat*0.6+(100-integ)*0.30+corr*0.40);
 var out={at:num(s.clock,0),inst:id,risk:risk,riskBefore:R2(heat),result:'none',label:'',fine:0,perfDelta:0};
 if(risk<15){
  out.result='none';out.label='지적 사항 없음 (모범)';out.perfDelta=4;
  st.lobby.risk=CLAMP(num(st.lobby.risk,0)-5,0,100);
  if(p.job)p.job.perf=CLAMP(num(p.job.perf,0)+4,0,999);
  FEED(s,'🛡️ 국정감사·감사원 감사 — '+inst.name+' 지적 사항 없음(모범) · 실적 +4 · 청탁·감사 열기 −5','good');
 }else if(risk<45){
  out.result='minor';out.label='지적 사항 — 시정 요구';out.perfDelta=-4;
  st.lobby.risk=R2(Math.max(0,num(st.lobby.risk,0)*0.6));
  if(p.job)p.job.perf=CLAMP(num(p.job.perf,0)-4,0,999);
  FEED(s,'📋 국정감사·감사원 감사 — '+inst.name+' 지적 사항(시정 요구) · 실적 −4 · 청탁·감사 열기 '+st.lobby.risk+'%로 완화','warn');
 }else{
  out.result='audit';out.label='감사원 감사 착수 — 징계·환수';
  var fine=Math.round(Math.min(Math.max(PRICE(s,1000000),num(p.cash,0)*0.03),PRICE(s,30000000)));
  fine=Math.max(0,Math.min(fine,Math.floor(Math.max(0,num(p.cash,0)))));
  out.fine=fine;out.perfDelta=-8;
  if(fine>0){
   p.cash=num(p.cash,0)-fine;if(p.lifetime)p.lifetime.spent=num(p.lifetime.spent,0)+fine;
   LEDGER(s,'기타','감사원 환수·징계 ('+inst.name+')',-fine,[{k:'기타',t:'감사원 감사 결과 환수·징계금 — '+inst.name,a:-fine}]);
  }
  p.integrity=CLAMP((p.integrity==null?60:num(p.integrity,60))-8,0,100);
  p.corruptionRisk=CLAMP(num(p.corruptionRisk,0)-4,0,100);
  st.lobby.risk=R2(Math.max(0,num(st.lobby.risk,0)*0.4));
  if(p.job)p.job.perf=CLAMP(num(p.job.perf,0)-8,0,999);
  FEED(s,'🚨 감사원 감사 착수 — '+inst.name+' · 환수·징계 '+WON(fine)+' · 실적 −8 · 청렴도 −8 · 청탁·감사 열기 '+st.lobby.risk+'%로 완화','bad');
 }
 rec.auditCount=num(rec.auditCount,0)+1;rec.lastAudit=out;
 rec.nextAuditAt=num(rec.nextAuditAt,0)+YEAR_MS/2;var guard=0;while(rec.nextAuditAt<=num(s.clock,0)&&guard++<60)rec.nextAuditAt+=YEAR_MS/2;if(rec.nextAuditAt<=num(s.clock,0))rec.nextAuditAt=num(s.clock,0)+YEAR_MS/2;
 return out;
}
/* dailyBus 일일 틱 — 로비(청탁) 리스크 월 감쇠(30일마다 −2) · 평가일/감사일 도래 시 자동 시행 */
function tick(s,d){
 if(!s||!s.player)return null;
 var st=ensure(s);var clk=num(s.clock,0);var out={eval:null,audit:null,decayed:0};
 var lr=num(st.lobby.risk,0);
 if(typeof st.lobby.lastDecayAt!=='number'||!isFinite(st.lobby.lastDecayAt)||!st.lobby.lastDecayAt)st.lobby.lastDecayAt=clk;
 if(lr>0&&clk>num(st.lobby.lastDecayAt,0)){
  var steps=Math.floor((clk-num(st.lobby.lastDecayAt,0))/(30*DAY_MS));
  if(steps>0){st.lobby.risk=CLAMP(lr-steps*2,0,100);st.lobby.lastDecayAt=num(st.lobby.lastDecayAt,0)+steps*30*DAY_MS;out.decayed=R2(lr-st.lobby.risk);}
 }
 var id=finIdOf(s);if(!id)return out;
 var rec=ensureSched(s,id);
 if(clk>=num(rec.nextEvalAt,0)){try{out.eval=evaluate(s,id);}catch(e1){}}
 if(clk>=num(rec.nextAuditAt,0)){try{out.audit=audit(s,id);}catch(e2){}}
 void d;
 return out;
}

/* ─────────────────────────── 액션 정의 ─────────────────────────── */
var ACTIONS={
/* ══ KDIC 예금보험공사 ══ */
pcfKdicInspect:{inst:'kdic',label:'🔍 예금자보호 한도 점검',minRank:0,cd:14,mins:90,perf:6,score:4,
 run:function(s,p,st){
  var sim=SIM();var l=LIFE();
  var limit=PRICE(s,(l&&l.FIN2_TAX&&l.FIN2_TAX.protectionLimit)||50000000);
  var rows=[];try{rows=sim.finProtectionSummary(s)||[];}catch(e){rows=[];}
  var covered=0,over=0;
  rows.forEach(function(r){covered+=Math.max(0,r.covered||0);if((r.over||0)>0)over++;});
  st.kdic.inspect={at:s.clock,limit:limit,rows:rows.length,over:over,covered:covered};
  return {ok:true,msg:'예금자보호 한도 점검 — 보호대상 예금 '+WON(covered)+' · 1인 한도 '+WON(limit)+' · 초과 '+over+'곳'};
 }},
pcfKdicRateUp:{inst:'kdic',label:'📊 예보료율 인상 심사',minRank:2,cd:90,mins:180,perf:8,score:5,
 run:function(s,p,st){
  if(st.kdic.rate>=0.199)return {ok:false,msg:'예보료율이 상한(0.20%)입니다'};
  var old=st.kdic.rate;st.kdic.rate=R2(old+0.01);
  var add=PRICE(s,4e11);st.kdic.fund=(st.kdic.fund||0)+add;st.kdic.rateUpN=(st.kdic.rateUpN||0)+1;
  var n=nudgeBanks(s,-1.5);
  FEED(s,'예금보험료율 '+old+'% → '+st.kdic.rate+'% 인상 — 예금보험기금 +'+WON(add)+' · 은행 '+n+'곳 건전성 −1.5','info');
  return {ok:true,msg:'예보료율 '+old+'% → '+st.kdic.rate+'% 인상 심사 — 예금보험기금 +'+WON(add)+' · 은행 '+n+'곳 건전성 −1.5'};
 }},
pcfKdicRateDown:{inst:'kdic',label:'📉 예보료율 인하 심사',minRank:2,cd:90,mins:180,perf:8,score:5,
 run:function(s,p,st){
  if(st.kdic.rate<=0.041)return {ok:false,msg:'예보료율이 하한(0.04%)입니다'};
  var old=st.kdic.rate;st.kdic.rate=R2(old-0.01);
  var cut=PRICE(s,4e11);st.kdic.fund=Math.max(0,(st.kdic.fund||0)-cut);st.kdic.rateDownN=(st.kdic.rateDownN||0)+1;
  var n=nudgeBanks(s,1.5);
  FEED(s,'예금보험료율 '+old+'% → '+st.kdic.rate+'% 인하 — 은행 '+n+'곳 건전성 +1.5','info');
  return {ok:true,msg:'예보료율 '+old+'% → '+st.kdic.rate+'% 인하 심사 — 은행 '+n+'곳 건전성 +1.5 · 기금 −'+WON(cut)};
 }},
pcfKdicStress:{inst:'kdic',label:'🧪 스트레스 테스트',minRank:1,cd:60,mins:150,perf:8,score:5,
 run:function(s,p,st){
  var sim=SIM();var list=bankInsts(sim,false);if(!list.length)return {ok:false,msg:'대상 금융회사가 없습니다'};
  var worst=null,wa=null;
  list.forEach(function(it){var h=null;try{h=sim.finHealthOf(s,it.id);}catch(e){}if(h&&(!wa||(h.soundness||0)<(wa.soundness||0))){wa=h;worst=it;}});
  if(!worst||!wa)return {ok:false,msg:'건전성 자료를 찾을 수 없습니다'};
  st.kdic.stress={at:s.clock,instId:worst.id,name:sim.finName(worst.id),soundness:wa.soundness,state:wa.state};
  var flag=(wa.soundness||0)<45;
  return {ok:true,msg:'스트레스 테스트 완료 — 최약체 '+sim.finName(worst.id)+' 건전성 '+Math.round(wa.soundness||0)+' · '+wa.state+(flag?' · ⚠️ 위험 신호':' · 이상 없음')};
 }},
pcfKdicResolve:{inst:'kdic',label:'🏛️ 부실금융기관 지정·정리',minRank:3,cd:120,mins:240,perf:18,score:8,approve:true,
 run:function(s,p,st){
  var sim=SIM();var list=bankInsts(sim,true);var cands=[];
  list.forEach(function(it){var h=null;try{h=sim.finHealthOf(s,it.id);}catch(e){}if(h&&(h.state==='watch'||h.state==='suspend'||(h.soundness||0)<35))cands.push({it:it,h:h});});
  if(!cands.length)return {ok:false,msg:'정리 대상 부실금융기관이 없습니다 — 전 금융회사 건전성 양호'};
  cands.sort(function(a,b){return (a.h.soundness||0)-(b.h.soundness||0);});
  var c=cands[0];var before=Math.round(c.h.soundness||0);
  c.h.soundness=Math.max(62,Math.min(100,Math.round((c.h.soundness||0)+45)));
  c.h.state=healthState(c.h.soundness);c.h.since=s.clock||0;c.h.note='KDIC 정리 — 자산이관·계약이전(P&A)';c.h.lastYm='';
  var nm=sim.finName(c.it.id);
  var cost=PRICE(s,1.2e12);st.kdic.fund=Math.max(0,(st.kdic.fund||0)-cost);
  st.kdic.resolved=(st.kdic.resolved||0)+1;st.kdic.pendingRecover=(st.kdic.pendingRecover||0)+PRICE(s,3.6e11);
  st.kdic.lastResolved={instId:c.it.id,name:nm,at:s.clock,before:before,after:c.h.soundness};
  try{sim.pushNews(s,{tag:'[금융]',cat:'macro',headline:'예금보험공사, '+nm+' 부실금융기관 지정·정리 — 자산이관(P&A)',body:'건전성 '+before+'→'+c.h.soundness+' · 예금보험기금 '+WON(cost)+' 투입해 예금자 보호 계약이전을 집행했다.',kind:'info'});}catch(e){}
  FEED(s,'🏛️ 부실금융기관 정리 — '+nm+' P&A · 건전성 '+before+'→'+c.h.soundness+' · 예보기금 −'+WON(cost),'good');
  return {ok:true,msg:'부실금융기관 지정·정리 — '+nm+' P&A · 건전성 '+before+'→'+c.h.soundness+' · 예보기금 −'+WON(cost)};
 }},
pcfKdicDividend:{inst:'kdic',label:'💰 파산배당 회수',minRank:2,cd:90,mins:150,perf:10,score:6,
 run:function(s,p,st){
  var pend=st.kdic.pendingRecover||0;
  if(pend<=0)return {ok:false,msg:'회수할 파산배당이 없습니다 — [🏛️ 부실금융기관 지정·정리] 후 배당을 회수합니다'};
  st.kdic.pendingRecover=0;st.kdic.fund=(st.kdic.fund||0)+pend;st.kdic.recovered=(st.kdic.recovered||0)+pend;
  return {ok:true,msg:'파산배당 회수 — 예금보험기금 +'+WON(pend)+' (누적 회수 '+WON(st.kdic.recovered)+')'};
 }},
pcfKdicApprove:{inst:'kdic',label:'📑 금융위 승인 요청',minRank:2,cd:14,mins:90,perf:3,score:2,
 run:function(s,p,st){st.appr.kdic=(s.clock||0)+60*DAY();return {ok:true,msg:'금융위원회 승인 완료 — 60일 내 [🏛️ 부실금융기관 지정·정리] 실행 가능'};}},

/* ══ KAMCO 한국자산관리공사 ══ */
pcfKamcoOnbid:{inst:'kamco',label:'🔨 온비드 공매 운영',minRank:0,cd:30,mins:90,perf:8,score:4,
 run:function(s,p,st){
  if(!Array.isArray(s.auctions))s.auctions=[];
  st.kamco.onbidOps=(st.kamco.onbidOps||0)+1;
  if(s.auctions.length){
   s.auctions.forEach(function(a){if(!a)return;a.until=(a.until||s.clock||0)+10*DAY();if(a.minBid)a.minBid=Math.max(1000,Math.round(a.minBid*0.97));});
   return {ok:true,msg:'온비드 공매 운영 — 진행 '+s.auctions.length+'건 기한 +10일 연장 · 최저입찰가 −3%'};
  }
  var n=0;for(var i=0;i<2;i++){if(addOnbidListing(s,'kamco'))n++;}
  return {ok:true,msg:n?('온비드 공매 운영 — 체납 매물 '+n+'건 공매 등록'):'온비드 공매 운영 — 등록할 체납 매물이 없습니다 (공매 물건 0건)'};
 }},
pcfKamcoNplBuy:{inst:'kamco',label:'🏦 부실채권(NPL) 매입',minRank:1,cd:60,mins:150,perf:10,score:6,
 run:function(s,p,st){
  var amt=PRICE(s,1.5e11);st.kamco.npl=(st.kamco.npl||0)+amt;st.kamco.bought=(st.kamco.bought||0)+amt;
  var n=0;for(var i=0;i<2;i++){if(addOnbidListing(s,'kamco'))n++;}
  return {ok:true,msg:'부실채권(NPL) 매입 '+WON(amt)+' · 온비드 공매 물건 '+n+'건 등록 (보유 NPL '+WON(st.kamco.npl)+')'};
 }},
pcfKamcoRecover:{inst:'kamco',label:'💰 NPL 회수·배당',minRank:2,cd:90,mins:150,perf:12,score:6,
 run:function(s,p,st){
  if((st.kamco.npl||0)<=0)return {ok:false,msg:'보유 NPL이 없습니다 — [🏦 부실채권(NPL) 매입] 후 회수하세요'};
  var amt=Math.round(st.kamco.npl*0.08);st.kamco.npl-=amt;st.kamco.recovered=(st.kamco.recovered||0)+amt;
  return {ok:true,msg:'NPL 회수·배당 — '+WON(amt)+' 회수 (보유 NPL '+WON(st.kamco.npl)+' · 누적 회수 '+WON(st.kamco.recovered)+')'};
 }},
pcfKamcoStateProp:{inst:'kamco',label:'🏢 국유재산 관리·대부',minRank:3,cd:120,mins:180,perf:12,score:7,
 run:function(s,p,st){
  var rent=PRICE(s,2.4e10);st.kamco.stateRent=(st.kamco.stateRent||0)+rent;st.kamco.stateProps=(st.kamco.stateProps||0)+1;
  return {ok:true,msg:'국유재산 관리·대부 — 연 대부료 '+WON(rent)+' · 대부 계약 '+st.kamco.stateProps+'건 (누적 '+WON(st.kamco.stateRent)+')'};
 }},
pcfKamcoRestructure:{inst:'kamco',label:'🏗️ 기업 구조조정 지원',minRank:4,cd:150,mins:240,perf:15,score:8,approve:true,
 run:function(s,p,st){
  var sim=SIM();var support=PRICE(s,2e11);
  st.kamco.restructure=(st.kamco.restructure||0)+1;st.kamco.restructureFund=(st.kamco.restructureFund||0)+support;
  try{sim.pushNews(s,{tag:'[산업]',cat:'macro',headline:'캠코, 한계기업 구조조정 지원 — 워크아웃·사업재편 MOU',body:'구조조정 지원자금 '+WON(support)+' · 채권단 협의로 만기연장·출자전환을 추진한다.',kind:'info'});}catch(e){}
  return {ok:true,msg:'기업 구조조정 지원 — 워크아웃 MOU · 지원자금 '+WON(support)+' (누적 '+st.kamco.restructure+'건)'};
 }},
pcfKamcoApprove:{inst:'kamco',label:'📑 금융위 승인 요청',minRank:2,cd:14,mins:90,perf:3,score:2,
 run:function(s,p,st){st.appr.kamco=(s.clock||0)+60*DAY();return {ok:true,msg:'금융위원회 승인 완료 — 60일 내 [🏗️ 기업 구조조정 지원] 실행 가능'};}},

/* ══ HUG 주택도시보증공사 ══ */
pcfHugJeonseIssue:{inst:'hug',label:'🛡️ 전세보증금 반환보증 심사',minRank:0,cd:30,mins:120,perf:10,score:6,
 run:function(s,p,st){
  var sim=SIM();
  var homes=(p.homes||[]).filter(function(h){return h&&h.lease&&h.lease.role==='tenant'&&h.lease.kind==='jeonse'&&!h.lease.guarantee&&!h.lease.vacatedAt;});
  if(!homes.length){
   var anyT=(p.homes||[]).some(function(h){return h&&h.lease&&h.lease.role==='tenant'&&!h.lease.vacatedAt;});
   return {ok:true,msg:anyT?'전세보증 심사 — 전세(반환보증 대상) 계약 없음 · 보증심사 실적만 반영':'전세보증 심사 — 임차 중인 전세 계약이 없습니다 (보증심사 실적 반영)'};
  }
  var done=0,feeTotal=0,depTotal=0,blocked=0,poor=0;
  homes.forEach(function(h){
   var mkt=0;try{mkt=sim.homeMarketPrice(s,h)||0;}catch(e){mkt=0;}
   var dep=Math.round(h.lease.deposit||0);
   var ratio=mkt>0?dep/mkt:1;
   if(ratio>0.9){blocked++;return;}
   var fee=Math.round(dep*0.0018*2);
   if((p.cash||0)<fee){poor++;return;}
   p.cash-=fee;p.lifetime.spent=(p.lifetime.spent||0)+fee;
   LEDGER(s,'주거','전세보증금 반환보증 보증료 (HUG) — '+h.name,-fee,[{k:'주거',t:h.name+' 전세보증금 반환보증 보증료 (주택도시보증공사 HUG)',a:-fee}]);
   h.lease.guarantee='hug';h.lease.guaranteeFee=fee;
   var r0=(h.lease.landlordRisk!=null?h.lease.landlordRisk:0.2);
   h.lease.landlordRisk=Math.round(r0*0.6*1000)/1000;
   st.hug.guarantee=(st.hug.guarantee||0)+dep;st.hug.issued=(st.hug.issued||0)+1;
   FEED(s,'🛡️ 전세보증금 반환보증 발급(HUG) — '+h.name+' · 보증금 '+WON(dep)+' · 보증료 '+WON(fee),'good');
   done++;feeTotal+=fee;depTotal+=dep;
  });
  if(!done){
   if(blocked)return {ok:false,msg:'전세보증 발급 불가 — 보증금이 시세(매매가)의 90%를 넘습니다 (깡통전세)'};
   return {ok:false,msg:'보증료 부족 — 필요 '+(poor?WON(poor):'보증료')};
  }
  return {ok:true,msg:'전세보증금 반환보증 발급(HUG) — '+done+'건 · 보증금 '+WON(depTotal)+' · 보증료 '+WON(feeTotal)+(blocked?' · 부적격 '+blocked+'건':'')};
 }},
pcfHugSaleGuarantee:{inst:'hug',label:'🏗️ 아파트 분양보증 심사·발급',minRank:2,cd:60,mins:180,perf:12,score:7,approve:true,
 run:function(s,p,st){
  var sim=SIM();var offers=[];try{offers=sim.presaleOffers(s)||[];}catch(e){offers=[];}
  var n=0;
  offers.forEach(function(o){if(!o||o.kind!=='pre_sub')return;if(o.hugGuarantee)return;
   o.cancelRisk=Math.round((o.cancelRisk||0)*0.5*1000)/1000;o.delayMonths=Math.max(0,(o.delayMonths||0)-3);o.hugGuarantee=true;n++;});
  if(!n)return {ok:false,msg:'분양보증 심사 대상 사전청약 사업이 없습니다'};
  var g=PRICE(s,3e11);st.hug.saleGuarantee=(st.hug.saleGuarantee||0)+g;st.hug.saleGuaranteeN=(st.hug.saleGuaranteeN||0)+n;
  return {ok:true,msg:'아파트 분양보증 심사·발급 — 사전청약 '+n+'건 사업취소 위험 50%↓ · 보증한도 '+WON(g)};
 }},
pcfHugBlacklist:{inst:'hug',label:'🚨 악성임대인 블랙리스트',minRank:1,cd:45,mins:120,perf:8,score:5,
 run:function(s,p,st){
  var homes=(p.homes||[]).filter(function(h){return h&&h.lease&&h.lease.role==='tenant'&&!h.lease.vacatedAt;});
  var flagged=0;
  homes.forEach(function(h){
   var r=(h.lease.landlordRisk!=null?h.lease.landlordRisk:0.2);
   if(r>=0.45){
    if(!st.hug.blacklist.some(function(x){return x&&x.uid===h.uid;}))st.hug.blacklist.push({uid:h.uid,name:h.name,risk:R2(r),at:s.clock});
    h.lease.landlordRisk=Math.round(r*0.75*1000)/1000;flagged++;
   }
  });
  return {ok:true,msg:'악성임대인 블랙리스트 점검 — 신규 등재 '+flagged+'건 · 누적 '+st.hug.blacklist.length+'명 (임대인 리스크 −25%)'};
 }},
pcfHugInspect:{inst:'hug',label:'🔎 전세사고 예방 점검',minRank:1,cd:60,mins:120,perf:9,score:5,
 run:function(s,p,st){
  var sim=SIM();
  var homes=(p.homes||[]).filter(function(h){return h&&h.lease&&h.lease.role==='tenant'&&!h.lease.vacatedAt;});
  var risky=0;
  homes.forEach(function(h){
   var ja=null;try{ja=sim.jeonseAccident(s,h);}catch(e){}
   if(!ja)return;
   var mkt0=0;try{mkt0=sim.homeMarketPrice(s,h)||0;}catch(e){mkt0=0;}
   var dep0=Math.round((h.lease&&h.lease.deposit)||0);
   var ratio0=mkt0>0?dep0/mkt0:1;
   if(ratio0>0.9||ja.risk>=0.5){
    risky++;
    var r=(h.lease.landlordRisk!=null?h.lease.landlordRisk:0.2);
    h.lease.landlordRisk=Math.round(r*0.85*1000)/1000;
    if(h.lease.guarantee)st.hug.accidentsPrevented=(st.hug.accidentsPrevented||0)+1;
   }
  });
  st.hug.inspect=(st.hug.inspect||0)+1;
  return {ok:true,msg:'전세사고 예방 점검 — 임차 '+homes.length+'건 중 위험 '+risky+'건 시정 (임대인 리스크 −15%)'};
 }},
pcfHugUrbanFund:{inst:'hug',label:'🏙️ 도시재생기금 운용',minRank:3,cd:180,mins:180,perf:10,score:8,
 run:function(s,p,st){
  var add=PRICE(s,4e11);st.hug.urbanFund=(st.hug.urbanFund||0)+add;
  return {ok:true,msg:'도시재생기금 운용 — '+WON(add)+' 출자 (누적 '+WON(st.hug.urbanFund)+')'};
 }},
pcfHugApprove:{inst:'hug',label:'📑 국토부 승인 요청',minRank:2,cd:14,mins:90,perf:3,score:2,
 run:function(s,p,st){st.appr.hug=(s.clock||0)+60*DAY();return {ok:true,msg:'국토교통부 승인 완료 — 60일 내 [🏗️ 아파트 분양보증 심사·발급] 실행 가능'};}},

/* ══ KDB 한국산업은행 ══ */
pcfKdbMonitor:{inst:'kdb',label:'📊 기업 신용·리스크 점검',minRank:0,cd:30,mins:90,perf:7,score:4,
 run:function(s,p,st){
  var sim=SIM();var h=null;try{h=sim.finHealthOf(s,'kdb');}catch(e){}
  st.kdb.monitor=(st.kdb.monitor||0)+1;
  return {ok:true,msg:'기업 신용·리스크 점검 — 산업은행 건전성 '+(h?Math.round(h.soundness||0):'-')+' · 정책자금 잔액 '+WON(st.kdb.policyFund||0)};
 }},
pcfKdbPolicyLoan:{inst:'kdb',label:'🏭 기간산업 정책자금 공급',minRank:1,cd:90,mins:180,perf:14,score:7,approve:true,sectors:KDB_SECTORS,
 run:function(s,p,st,sec){
  var sim=SIM();
  if(KDB_SECTORS.indexOf(sec)<0)return {ok:false,msg:'지원 대상 업종이 아닙니다'};
  var amt=PRICE(s,5e11);
  st.kdb.policyFund=(st.kdb.policyFund||0)+amt;st.kdb.sectorFund=st.kdb.sectorFund||{};
  st.kdb.sectorFund[sec]=(st.kdb.sectorFund[sec]||0)+amt;st.kdb.loans=(st.kdb.loans||0)+1;
  try{
   sim.pushNews(s,{tag:'[정책금융]',cat:'market',headline:'산업은행, '+sec+' 기간산업 정책자금 '+WON(amt)+' 공급 — 시설·R&D 자금',body:sec+' 업종 설비투자·기술개발 자금 조달을 지원한다 (한국산업은행 정책자금).',effects:{sector:{name:sec,pct:0.006}},kind:'good'});
   try{sim.applyNewsShocks(s);}catch(e){}
  }catch(e){}
  FEED(s,'🏭 정책자금 공급 — '+sec+' '+WON(amt)+' · 업종 주가 +0.6%','money');
  return {ok:true,msg:'기간산업 정책자금 공급 — '+sec+' '+WON(amt)+' · 업종 +0.6% (누적 '+st.kdb.loans+'건)'};
 }},
pcfKdbRestructure:{inst:'kdb',label:'🏗️ 부실 대기업 구조조정·출자전환',minRank:3,cd:150,mins:240,perf:16,score:8,approve:true,
 run:function(s,p,st){
  var sim=SIM();var amt=PRICE(s,2e11);
  st.kdb.restructured=(st.kdb.restructured||0)+1;st.kdb.equity=(st.kdb.equity||0)+amt;
  try{
   sim.pushNews(s,{tag:'[구조조정]',cat:'market',headline:'산업은행, 부실 대기업 출자전환 '+WON(amt)+' — 재무구조 개선 MOU',body:'채무를 지분으로 전환해 재무구조를 개선하고 정상화를 지원한다.',effects:{sector:{name:'화학·철강·소재',pct:0.004}},kind:'info'});
   try{sim.applyNewsShocks(s);}catch(e){}
  }catch(e){}
  return {ok:true,msg:'부실 대기업 구조조정·출자전환 — '+WON(amt)+' · 누적 '+st.kdb.restructured+'건'};
 }},
pcfKdbVenture:{inst:'kdb',label:'🚀 첨단·벤처 투자',minRank:2,cd:120,mins:180,perf:12,score:7,
 run:function(s,p,st){
  var sim=SIM();var amt=PRICE(s,1e11);
  st.kdb.venture=(st.kdb.venture||0)+amt;
  try{
   sim.pushNews(s,{tag:'[벤처]',cat:'market',headline:'산업은행, 첨단·벤처 펀드 '+WON(amt)+' 출자 — AI·딥테크',body:'첨단전략산업 벤처·스타트업에 성장자금을 공급한다.',effects:{sector:{name:'AI·SW',pct:0.005}},kind:'good'});
   try{sim.applyNewsShocks(s);}catch(e){}
  }catch(e){}
  return {ok:true,msg:'첨단·벤처 투자 — '+WON(amt)+' 출자 (누적 '+WON(st.kdb.venture)+') · AI·SW 업종 +0.5%'};
 }},
pcfKdbBondIssue:{inst:'kdb',label:'💵 산금채 발행 관리',minRank:2,cd:60,mins:150,perf:10,score:6,
 run:function(s,p,st){
  var sim=SIM();ensureFin(s);
  try{if(sim.finOffersEnsure)sim.finOffersEnsure(s);}catch(e){}
  if(!s.fin||!Array.isArray(s.fin.offers))return {ok:false,msg:'금융 시장 정보를 불러올 수 없습니다'};
  var ym=YM(s);
  var base=3.5;try{base=(s.living&&s.living.macro&&typeof s.living.macro.baseRate==='number')?s.living.macro.baseRate:3.5;}catch(e){}
  var coupon=R2(base+0.35);
  var id='of:kdb:'+ym+':san216:'+Math.floor((s.clock||0)/60);
  if(!s.fin.offers.some(function(o){return o&&o.id===id;})){
   s.fin.offers.push({id:id,instId:'kdb',kind:'bond',ym:ym,slot:'bd0',bondKind:'gov',issuerRating:'AAA',creditSpread:0,name:'산금채(정부보증) 36개월',
    headline:'쿠폰 연 '+coupon.toFixed(2)+'% · 만기 36개월 · 정부보증 · 산업은행',rate:coupon,termMonths:36,min:1000000,max:null,quota:null,
    opensAt:s.clock||0,closesAt:(s.clock||0)+30*DAY(),status:'open',promo:0,tags:['산금채','정부보증'],
    conditions:['액면 10,000원 · 매월 쿠폰 지급(15.4% 원천징수)','만기 액면 상환 · 정부보증채(산금채)','예금자보호 대상 아님']});
  }
  var amt=PRICE(s,3e11);st.kdb.bondIssued=(st.kdb.bondIssued||0)+amt;
  var hs=0;try{var h=sim.finHealthOf(s,'kdb');if(h){h.soundness=Math.min(100,Math.round(((h.soundness||50)+1.5)*10)/10);h.state=healthState(h.soundness);hs=1;}}catch(e){}
  var okq=false;try{var q=sim.finQuoteOffer(s,id);okq=!!(q&&q.ok!==false);}catch(e){}
  return {ok:true,msg:'산금채 발행 — '+WON(amt)+' (연 '+coupon.toFixed(2)+'% · 36개월) · 금융 상품 등록'+(okq?' · 청약 가능':'')+(hs?' · 산은 건전성 +1.5':'')};
 }},
pcfKdbApprove:{inst:'kdb',label:'📑 산업부·금융위 승인 요청',minRank:2,cd:14,mins:90,perf:3,score:2,
 run:function(s,p,st){st.appr.kdb=(s.clock||0)+60*DAY();return {ok:true,msg:'산업통상자원부·금융위원회 승인 완료 — 60일 내 정책자금·구조조정 업무 실행 가능'};}},

/* ══ 공통: 기관장 임명 심사 · 불법 청탁 ══ */
pcfAppoint:{inst:'*',label:'🏛️ 기관장 임명 심사',minRank:5,cd:180,mins:180,perf:0,score:0,
 run:function(s,p,st){
  var sim=SIM();var id=p.job.id;var d=INST[id];var max=d.ranks.length-1;
  if((p.job.rankIdx||0)!==max-1)return {ok:false,msg:'부사장(부행장) 직급에서만 기관장 임명 심사에 도전할 수 있습니다'};
  if((p.job.perf||0)<80)return {ok:false,msg:'실적 부족 ('+Math.floor(p.job.perf||0)+'/80)'};
  if((p.job.months||0)<12)return {ok:false,msg:'현 직급 근속 부족 ('+Math.floor(p.job.months||0)+'/12개월)'};
  var ev=evalOf(s,p);var lobby=st.lobby.risk||0;
  var ch=CLAMP(0.25+(p.stats.politics||0)/300+(p.job.perf||0)/400+(ev.score-50)/250-lobby/250,0.08,0.9);
  if(ZH(s,p,'appoint')<ch){
   p.job.rankIdx=max;p.job.perf=0;p.job.months=0;
   var nm=d.ranks[max].name;
   FEED(s,'🏛️ '+d.name+' '+nm+' 임명 — 기관장 취임 (월 '+WON(d.ranks[max].salary)+')','good');
   try{sim.pushNews(s,{tag:'[인사]',cat:'org',headline:'[인사] '+d.name+' '+nm+' 임명 — '+(p.name||'')+' 기관장 취임',body:'정부 임명 절차를 거쳐 신임 기관장으로 취임했다.',kind:'good'});}catch(e){}
   return {ok:true,msg:'기관장 임명 — '+nm+' 취임! (합격 확률 '+Math.round(ch*100)+'%)'};
  }
  p.job.perf=Math.max(0,(p.job.perf||0)-10);
  return {ok:false,msg:'기관장 임명 심사 탈락 — 180일 후 재도전 (합격 확률 '+Math.round(ch*100)+'%)',cdFail:true,cdFailDays:180};
 }},
pcfBribe:{inst:'*',label:'🤝 불법 청탁·알선',minRank:1,cd:60,mins:60,perf:6,score:0,illegal:true,
 run:function(s,p,st){
  var sim=SIM();var cost=PRICE(s,2500000);
  if((p.cash||0)<cost)return {ok:false,msg:'청탁·알선비 부족 — 필요 '+WON(cost)};
  p.cash-=cost;p.lifetime.spent=(p.lifetime.spent||0)+cost;
  LEDGER(s,'기타','불법 청탁·알선 접대비 (공공기관)',-cost,[{k:'기타',t:'청탁·알선 접대비 — 되돌릴 수 없는 지출 (사적 이득 없음)',a:-cost}]);
  st.lobby.risk=CLAMP((st.lobby.risk||0)+15,0,100);
  st.lobby.spent=(st.lobby.spent||0)+cost;st.lobby.lastAt=s.clock;st.lobby.count=(st.lobby.count||0)+1;
  st.lobby.bonus=Math.min(6,(st.lobby.bonus||0)+3);
  var caught=false,fine=0;
  var ch=CLAMP((st.lobby.risk/100)*0.45,0,0.5);
  if(ZH(s,p,'audit')<ch){
   caught=true;fine=Math.min(Math.max(0,(p.cash||0)),cost*2);
   p.cash=Math.max(0,(p.cash||0)-fine);p.lifetime.spent=(p.lifetime.spent||0)+fine;
   p.corruptionRisk=CLAMP((p.corruptionRisk||0)+15,0,100);
   st.lobby.risk=0;st.lobby.caught=(st.lobby.caught||0)+1;st.lobby.bonus=0;
   LEDGER(s,'기타','감사원·국정감사 청탁 적발 과징금',-fine,[{k:'기타',t:'공공기관 청탁·알선 적발 — 과징금 (국가)',a:-fine}]);
   FEED(s,'⚠️ 감사원·국정감사에서 청탁·알선 적발 — 과징금 '+WON(fine)+' · 청탁 리스크 초기화','bad');
   try{sim.pushNews(s,{tag:'[사정]',cat:'justice',headline:'감사원·국정감사, '+INST[p.job.id].name+' 직원 청탁·알선 적발 — 과징금 '+WON(fine),body:'특혜성 업무 처리 대가로 금품·접대를 받은 혐의가 확인돼 과징금과 인사 조치가 예고됐다.',kind:'bad'});}catch(e){}
  }
  return {ok:true,msg:'청탁·알선비 '+WON(cost)+' 지출 — 실적 +6 · 청탁 리스크 +15'+(caught?' · ⚠️ 감사 적발 과징금 '+WON(fine):' (불법 행위 · 순이득 없음)')};
 }}
};

Object.keys(ACTIONS).forEach(function(k){ACTIONS[k].id=k;});

/* ─────────────────────────── 액션 실행 ─────────────────────────── */
function runAction(s,p,id,sec){
 var a=ACTIONS[id];if(!a)return {ok:false,msg:'알 수 없는 기관 업무입니다'};
 var st=ensure(s);
 if(!p.job||JOB_IDS.indexOf(p.job.id)<0)return {ok:false,msg:'공공기관 재직자만 사용할 수 있습니다'};
 if(a.inst!=='*'&&p.job.id!==a.inst)return {ok:false,msg:'현재 재직 중인 기관('+INST[p.job.id].short+')의 업무가 아닙니다'};
 if(a.inst==='pcfAppoint'||a.inst==='*'){}
 var key=cdKey(id,sec);
 var cdUntil=st.cd[key]||0;
 if(cdUntil>(s.clock||0))return {ok:false,msg:'쿨다운 중 — '+Math.ceil((cdUntil-(s.clock||0))/DAY())+'일 후 가능'};
 if((p.job.rankIdx||0)<a.minRank)return {ok:false,msg:INST[p.job.id].ranks[a.minRank].name+' 이상 직급이 필요합니다'};
 if(a.approve&&!((st.appr[a.inst]||0)>(s.clock||0)))return {ok:false,msg:'상급 승인 필요 — [📑 승인 요청] 후 60일 내 실행하세요'};
 if(a.sectors&&a.sectors.indexOf(sec)<0)return {ok:false,msg:'지원 대상 업종을 선택하세요'};
 var res=null;
 try{res=a.run(s,p,st,sec);}catch(e){return {ok:false,msg:'업무 처리 중 오류: '+((e&&e.message)||e)};}
 if(!res)res={ok:false,msg:'실행할 수 없습니다'};
 if(res.ok===false){
  if(res.cdFail)st.cd[key]=(s.clock||0)+(res.cdFailDays||180)*DAY();
  return res;
 }
 st.cd[key]=(s.clock||0)+(a.cd||30)*DAY();
 if(a.approve&&a.inst!=='*')st.appr[a.inst]=0;
 if(a.perf)p.job.perf=CLAMP((p.job.perf||0)+a.perf,0,999);
 if(a.inst!=='*'){bump(st,a.inst,a.score||4);}
 if(!a.illegal&&(st.lobby.risk||0)>0)st.lobby.risk=Math.max(0,st.lobby.risk-1);
 if(!root.__PCF216_NOADV){var sim=SIM();try{if(sim&&sim.advanceMinutes)sim.advanceMinutes(a.mins||90);}catch(e){}}
 return res;
}

function careerHire(jobId){
 var sim=SIM();var s=sim&&sim.state;if(!s||!s.player)return {ok:false,msg:'상태가 없습니다'};
 var p=s.player;
 if(JOB_IDS.indexOf(jobId)<0)return {ok:false,msg:'경력채용 대상 기관이 아닙니다'};
 if(p.job)return {ok:false,msg:'이미 재직 중입니다. 먼저 퇴사하세요.'};
 var chk=null;try{chk=sim.checkJobReq(jobId);}catch(e){chk=null;}
 if(!chk||!chk.ok)return {ok:false,msg:'자격 미달: '+((chk&&chk.reasons)||[]).join(', ')};
 var wm=0;try{wm=sim.workMonthsOf(s,p)||0;}catch(e){wm=0;}
 if(wm<36)return {ok:false,msg:'경력채용은 실무 경력 36개월 이상 필요 (현재 '+wm+'개월)'};
 var d=INST[jobId];var req=d.req.stats||{};var ko={knowledge:'지식',business:'경영',politics:'정치',charm:'매력',health:'건강',martial:'무력'};
 var miss=[];Object.keys(req).forEach(function(k){if((p.stats[k]||0)<req[k]+5)miss.push((ko[k]||k)+' '+(req[k]+5));});
 if(miss.length)return {ok:false,msg:'경력채용 스펙 미달 — '+miss.join(' · ')+' 이상'};
 p.job={id:jobId,rankIdx:1,months:0,perf:0,since:s.clock||0};
 try{if(sim.resetJobPowers)sim.resetJobPowers(s);}catch(e){}
 FEED(s,'🏛️ '+d.name+' 경력채용 입사 — '+d.ranks[1].name+' (실무 경력 '+Math.floor(wm/12)+'년 인정)','good');
 if(!root.__PCF216_NOADV){try{if(sim.advanceMinutes)sim.advanceMinutes(120);}catch(e){}}
 return {ok:true,msg:d.name+' 경력채용 합격 — '+d.ranks[1].name+' 입사 (경력 '+Math.floor(wm/12)+'년 인정)'};
}

function actEntry(a,el){
 var s=SIM()&&SIM().state;if(!s||!s.player)return {ok:false,msg:'상태가 없습니다'};
 var d=(el&&el.dataset)||{};
 var id=d.id||'';
 if(id==='pcfCareerHire')return careerHire(d.jid||d.job||'');
 if(!ACTIONS[id])return {ok:false,msg:'알 수 없는 기관 업무입니다'};
 return runAction(s,s.player,id,d.sec||'');
}

/* ─────────────────────────── 패널 UI ─────────────────────────── */
function row(k,v){return '<div class="kv"><span class="k">'+ESC(k)+'</span><span class="v">'+v+'</span></div>';}
function barHtml(v,cls){return '<div class="bar '+(cls||'')+'"><i style="width:'+Math.round(CLAMP(v,0,100))+'%"></i></div>';}
function instRows(s,p,st,id){
 var sim=SIM();var out='';
 if(id==='kdic'){
  var bh=bankHealthOf(s);
  out+=row('예금보험기금',ESC(WON(st.kdic.fund||0)));
  out+=row('예보료율',ESC((st.kdic.rate||0).toFixed(2)+'%')+' <span class="muted">심사 '+((st.kdic.rateUpN||0)+(st.kdic.rateDownN||0))+'회</span>');
  out+=row('금융권 건전성',ESC('평균 '+bh.avg+'점 · 요주의 '+bh.weak+'곳'));
  out+=row('금융 리스크 지수',ESC(bh.index+' / 100'));
  out+=barHtml(bh.index,bh.index>=60?'red':(bh.index>=35?'amber':'green'));
  out+=row('부실 정리·배당 회수',ESC((st.kdic.resolved||0)+'건 · '+WON(st.kdic.recovered||0)));
  if(bh.worst)out+=row('최약체 금융회사',ESC(bh.worst.name+' '+Math.round(bh.worst.soundness)+'점 ('+bh.worst.state+')'));
  if(st.kdic.stress)out+='<div class="note">🧪 최근 스트레스 테스트 — '+ESC(st.kdic.stress.name+' '+Math.round(st.kdic.stress.soundness||0)+'점 · '+st.kdic.stress.state)+'</div>';
 }else if(id==='kamco'){
  out+=row('보유 NPL',ESC(WON(st.kamco.npl||0)));
  out+=row('누적 회수',ESC(WON(st.kamco.recovered||0)));
  out+=row('온비드 공매 진행',ESC(((s.auctions||[]).length)+'건'));
  out+=row('국유재산 대부료',ESC(WON(st.kamco.stateRent||0))+' <span class="muted">'+(st.kamco.stateProps||0)+'건</span>');
  out+=row('구조조정 지원',ESC((st.kamco.restructure||0)+'건 · '+WON(st.kamco.restructureFund||0)));
 }else if(id==='hug'){
  var g=st.hug;var bl=Array.isArray(g.blacklist)?g.blacklist.length:0;
  out+=row('보증 잔액',ESC(WON(g.guarantee||0))+' <span class="muted">'+(g.issued||0)+'건</span>');
  out+=row('아파트 분양보증',ESC(WON(g.saleGuarantee||0)));
  out+=row('악성임대인 블랙리스트',ESC(bl+'명'));
  out+=row('도시재생기금',ESC(WON(g.urbanFund||0)));
  out+=row('전세사고 예방 점검',ESC((g.inspect||0)+'회 · 보증 사고 방어 '+(g.accidentsPrevented||0)+'건'));
 }else if(id==='kdb'){
  out+=row('기간산업 정책자금',ESC(WON(st.kdb.policyFund||0))+' <span class="muted">'+(st.kdb.loans||0)+'건</span>');
  out+=row('출자전환',ESC(WON(st.kdb.equity||0))+' <span class="muted">'+(st.kdb.restructured||0)+'건</span>');
  out+=row('첨단·벤처 투자',ESC(WON(st.kdb.venture||0)));
  out+=row('산금채 발행',ESC(WON(st.kdb.bondIssued||0)));
  var sf=st.kdb.sectorFund||{};var parts=[];
  KDB_SECTORS.forEach(function(k){if(sf[k])parts.push(KDB_SECTOR_LABEL[k]+' '+WON(sf[k]));});
  if(parts.length)out+='<div class="note">🏭 업종별 공급 — '+ESC(parts.join(' · '))+'</div>';
 }
 return out;
}
function btnHtml(s,p,st,inst,a,sec){
 var key=cdKey(a.id,sec);
 var cdLeft=Math.max(0,Math.ceil(((st.cd[key]||0)-(s.clock||0))/DAY()));
 var rankOk=(p.job.rankIdx||0)>=a.minRank;
 var apprOk=!a.approve||((st.appr[inst]||0)>(s.clock||0));
 var dis=cdLeft>0||!rankOk||!apprOk;
 var small='';
 if(cdLeft>0)small='쿨다운 D-'+cdLeft;
 else if(!rankOk)small=INST[inst].ranks[a.minRank].name+' 이상';
 else if(!apprOk)small='승인 필요 · 승인 요청 먼저';
 else small='실적 +'+a.perf+' · '+(a.cd||30)+'일'+(a.approve?' · 승인 소모':'');
 if(a.illegal)small=(cdLeft>0?('쿨다운 D-'+cdLeft):('접대비 '+WON(PRICE(s,2500000))+' · 리스크 +15'));
 var lbl=a.label+(sec?' — '+KDB_SECTOR_LABEL[sec]:'');
 var cls='btn col'+(a.illegal?' danger':'');
 return '<button type="button" class="'+cls+'" data-a="pcfAct" data-id="'+a.id+'"'+(sec?' data-sec="'+ESC(sec)+'"':'')+(dis?' disabled':'')+'>'+ESC(lbl)+'<small>'+ESC(small)+'</small></button>';
}
function panelHtml(s,p,ri){
 if(!s||!p||!p.job||JOB_IDS.indexOf(p.job.id)<0)return '';
 var st=ensure(s);
 var id=p.job.id;var d=INST[id];
 var idx=Math.max(0,Math.min(d.ranks.length-1,p.job.rankIdx||0));
 var cur=d.ranks[idx];
 var ev=evalOf(s,p);
 var h='';
 h+='<div class="card pcf-card" id="pcf216-card" data-inst="'+id+'">';
 h+='<h3>'+d.icon+' '+ESC(d.name)+' <small class="muted">'+ESC(d.ministry)+' 산하 · 공공기관</small></h3>';
 h+='<p class="sub">'+ESC(d.desc)+'</p>';
 h+=row('현재 직급',ESC(cur.name)+' · '+(idx+1)+'/'+d.ranks.length+'단계');
 h+=row('경영평가 (S~E)','<span class="tag '+(ev.grade==='S'||ev.grade==='A'?'good':(ev.grade==='D'||ev.grade==='E'?'bad':''))+'">'+ev.grade+'등급</span> '+ev.score+'점 · '+ESC(ev.label));
 h+=barHtml(ev.score,ev.score>=80?'green':(ev.score>=50?'blue':'amber'));
 h+=row('국정감사·감사원 감사 열기',ESC(Math.round(st.lobby.risk||0)+'%'+(st.lobby.caught?' · 적발 '+(st.lobby.caught||0)+'회':'')));
 /* [B226] #13 경영평가·감사 자동 일정 */
 var _rec=ensureSched(s,id);
 h+=row('경영평가·감사 일정',ESC('경영평가 D-'+Math.max(0,Math.ceil((num(_rec.nextEvalAt,0)-num(s.clock,0))/DAY_MS))+'일'+(_rec.lastEval?(' (최근 '+_rec.lastEval.grade+'등급 '+WON(_rec.lastEval.bonus||0)+')'):'')+' · 감사 D-'+Math.max(0,Math.ceil((num(_rec.nextAuditAt,0)-num(s.clock,0))/DAY_MS))+'일'+(_rec.lastAudit?(' (최근 '+_rec.lastAudit.label+')'):'')));
 h+=instRows(s,p,st,id);
 h+='<div class="muted" style="margin:10px 0 4px;font-weight:700">기관 업무 (쿨다운 · 승인 · 실적)</div>';
 h+='<div class="btn-grid pcf-acts" id="pcf216-acts">';
 Object.keys(ACTIONS).forEach(function(id2){
  var a=ACTIONS[id2];
  if(a.inst!==id)return;
  if(a.sectors){
   a.sectors.forEach(function(sec){h+=btnHtml(s,p,st,id,a,sec);});
  }else{
   h+=btnHtml(s,p,st,id,a,'');
  }
 });
 h+='</div>';
 // 공통: 기관장 임명(부사장/부행장 도전 가능 시 또는 안내) + 불법 청탁
 h+='<div class="muted" style="margin:10px 0 4px;font-weight:700">공통</div>';
 h+='<div class="btn-grid pcf-acts" id="pcf216-common">';
 if(idx===d.ranks.length-2){
  h+=btnHtml(s,p,st,id,ACTIONS.pcfAppoint,'');
 }else{
  h+='<button type="button" class="btn col" disabled>🏛️ 기관장 임명 심사<small>'+ESC(d.ranks[d.ranks.length-2].name)+' 직급에서 도전</small></button>';
 }
 h+=btnHtml(s,p,st,id,ACTIONS.pcfBribe,'');
 h+='</div>';
 h+='<div class="note">💰 경영평가(S~E)는 연 1회 자동 시행 — 등급 배율(월급여의 최대 80% × π)로 성과급이 지급되고, 국정감사·감사원 감사는 반년 주기로 자동 시행됩니다. 승진은 기존 승진 시험(실적 60+·근속 충족, 부사장은 기관장 임명 심사)을 따릅니다. 불법 청탁·감사 열기는 30일마다 −2 자연 감쇠하며, 적발·감사 착수 시 과징금과 리스크 초기화가 따릅니다. [B226]</div>';
 h+='</div>';
 return h;
}

/* ─────────────────────────── 직업 등록 ─────────────────────────── */
function registerJobs(){
 var l=LIFE();if(!l||!Array.isArray(l.JOBS))return false;
 JOB_IDS.forEach(function(id){
  if(l.JOB_MAP&&l.JOB_MAP[id])return;
  var d=INST[id];
  var job={id:id,name:d.jobName,cat:'공공기관',publicExam:true,kcalPerHour:20,req:d.req,events:[],ranks:d.ranks,desc:d.desc};
  l.JOBS.push(job);if(l.JOB_MAP)l.JOB_MAP[id]=job;
 });
 return true;
}
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('pcf216-css'))return;
  var st=document.createElement('style');st.id='pcf216-css';
  st.textContent='.pcf-card .btn.col small{white-space:normal;overflow-wrap:anywhere;line-height:1.22;font-weight:600}'+
   '.pcf-card .btn.col{min-width:0}'+
   '.pcf-card .kv .v{min-width:0;overflow-wrap:anywhere}'+
   '.pcf-card .pcf-acts .btn{min-height:52px}';
  document.head.appendChild(st);
 }catch(e){}
}

registerJobs();
try{injectCss();}catch(e){}
/* [B226] #13 금융 공공기관 4종 dailyBus 틱 등록 — SOC(64)·에너지(63)와 동일하게 자동 작동 */
try{var _scf=SIM();if(_scf&&_scf.dailyBus&&_scf.dailyBus.register)_scf.dailyBus.register('pubfinB216',63,function(s,d){try{return tick(s,d);}catch(eT){return null;}});}catch(eReg){}
root.RW_PUBCORP_FIN={v:VERSION,INST:INST,JOB_IDS:JOB_IDS,KDB_SECTORS:KDB_SECTORS,ACTIONS:ACTIONS,act:actEntry,panelHtml:panelHtml,evalOf:evalOf,ensure:ensure,evaluate:evaluate,audit:audit,tick:tick,finGradeOf:finGradeOf,ensureSched:ensureSched, /* [B226] #13 */
 _t:{bankHealthOf:bankHealthOf,runAction:runAction,addOnbidListing:addOnbidListing,healthState:healthState,cdKey:cdKey,careerHire:careerHire}};
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION,INST:INST,JOB_IDS:JOB_IDS,ACTIONS:ACTIONS,registerJobs:registerJobs};
})(typeof window!=='undefined'?window:globalThis);
