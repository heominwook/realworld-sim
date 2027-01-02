/* [B274] 💸 심복 총소득 10% 상납 — 직속 심복(p.subordinates) + 내 라인 1~5차 점조직
 * 사용자 지시: "심복이 버는 돈에 10%는 그 위로 상납하게(총 버는 돈, 어떤 심복이든)"
 *  - 직속 심복(p.subordinates): 월급 + 사업체 대표이사 보수 + 영지 위임 대행 수당(세금 보너스) = 총소득의 10% → 유저(p.cash)
 *      · 기존 영지 세수 상납(titheRate)과 분리 — 대행 수당은 tithe 기준액에서 제외해 이중 상납 0
 *      · 상납은 보내는 쪽(월급 지급분·회사 보수·영지 금고)에서 차감된 만큼만 유저에게 입금(보존 법칙)
 *  - 내 라인 1~5차(engine-proxy-pol · b221 · line-career): 공직 보수 + 취업 트랙 급여 + 영향 구역 활동 수익 = 본인 수익의 10% → 바로 위 부모 노드
 *      · 1차 노드의 부모 = 유저(p.cash) · 중간 노드는 "본인 수익의 10%"만 상납(하위 상납금 재상납 없음 → 폭주 0)
 *      · 30일 주기 노드별 1회 정산 · 구세이브는 필드 없으면 0으로 초기화
 *  - 돈 복사 0: 상납액 = floor(총수익 × 10%)를 보내는 쪽에서 먼저 차감한 뒤 같은 금액만 수령자에게 입금.
 *  - 독립 모듈(engine-sub-tribute-b274.js, 75/80 슬롯): engine-sim.js 는 월급/영지 정산 지점에 훅 3개만 추가.
 */
(function(root){'use strict';
var VERSION='b274-1.0.0';
var DAY_MIN=1440;
var CYCLE_DAYS=30;
var RATE=0.10;
var RATE_PCT=10;
/* 공직 월 보수(원 · 물가연동 ×priceOf) — 대통령/국회의원/시·도지사/시·군·구청장 */
var OFFICE_PAY={presidential:20000000,general:12500000,sido:11500000,group:9000000};
/* 취업 트랙 월 급여(원 · Lv.1→최고직) — diplo 8단계 / legal 7단계 / [B309] pubcorp 8단계 / corp 9단계(engine-line-career TRACKS 와 동일 순서)
 * [B311] diplo 6단계→8단계(2차관 14.0M→1차관 18.0M→장관 24.0M) · legal 5단계→7단계(검사장 11.0M→고검장 14.0M→검찰총장 19.0M) — B309 현실 직급 사다리와 정합(상위 직급이 이전 최고직 급여로 포화되던 버그) */
var CAREER_PAY={
 diplo:[2600000,3200000,4200000,5800000,9000000,14000000,18000000,24000000],
 legal:[2800000,3600000,4800000,6500000,11000000,14000000,19000000],
 pubcorp:[2500000,3300000,4300000,5200000,6000000,8500000,10500000,15000000],
 corp:[2500000,3300000,4300000,5200000,6500000,9500000,12000000,15000000,22000000]
};
var AREA_ACTIVITY_PAY=250000;      /* 영향 구역 1곳당 월 활동 수익(지역 후원·활동비) */
var AREA_ACTIVITY_CAP=20;          /* 활동 수익 인정 구역 상한 */
var COMPANY_PAY_MIN=3000000;       /* 대표이사 월 보수 하한 */
var COMPANY_PAY_MAX=30000000;      /* 대표이사 월 보수 상한 */
var COMPANY_PAY_PROFIT_RATE=0.02;  /* 회사 월 순이익의 2% */

function SIM(){return root.RW_SIM||null;}
function priceOf(s,v){var sim=SIM();try{return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):String(Math.round(v||0));}catch(e){return String(Math.round(v||0));}}
function fmtInt(v){return Math.round(+v||0).toLocaleString('ko-KR');}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pushFeed(s,t,k){var sim=SIM();var i=(sim&&sim._int)||{};try{if(i.pushFeed)i.pushFeed(s,t,k);else if(sim&&sim.pushFeed)sim.pushFeed(s,t,k);}catch(e){}}
function ledgerAdd(s,kind,label,amt,items){var sim=SIM();var i=(sim&&sim._int)||{};try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,items);else if(sim&&sim.ledgerAdd)sim.ledgerAdd(s,kind,label,amt,false,items);}catch(e){}}
function ledgerFit(items,target){var sim=SIM();try{if(sim&&sim.ledgerFitItems)return sim.ledgerFitItems(items,target);}catch(e){}var out=[];for(var i=0;i<items.length;i++){var x=items[i];if(x&&Math.round(+x.a||0)!==0)out.push({k:x.k||'기타',t:String(x.t||'').slice(0,70),a:Math.round(+x.a||0),n:1});}var sum=0;for(var j=0;j<out.length;j++)sum+=out[j].a;var rem=Math.round(target)-sum;if(rem&&out.length)out.push({k:out[out.length-1].k,t:'기타 조정 (반올림·잔차)',a:rem,n:1});return out;}
function cashDelta(p,d){var sim=SIM();try{if(sim&&sim.cashDelta)sim.cashDelta(p,d);else p.cash=(p.cash||0)+d;}catch(e){p.cash=(p.cash||0)+d;}}

/* ─────────────────────────── 상태 초기화 (구세이브 호환) ─────────────────────────── */
var SUB_NUM=['lastGross','lastPaid','totalGross','totalPaid','hand','lastAt'];
var SUB_SRC=['salary','ceo','deleg'];
function ensureSubTribute(sub){
 if(!sub||typeof sub!=='object')return null;
 var t=sub.trib;
 if(!t||typeof t!=='object')t=sub.trib={};
 for(var i=0;i<SUB_NUM.length;i++){var k=SUB_NUM[i];if(typeof t[k]!=='number'||!isFinite(t[k]))t[k]=0;}
 if(!t.src||typeof t.src!=='object')t.src={};
 for(var j=0;j<SUB_SRC.length;j++){var q=SUB_SRC[j];if(typeof t.src[q]!=='number'||!isFinite(t.src[q]))t.src[q]=0;}
 return t;
}
var NODE_NUM=['lastAt','lastGross','lastPaid','totalGross','totalPaid','hand','received','lastReceived','lastOffice','lastCareer','lastActivity','lastPaidOffice','lastPaidCareer','lastPaidActivity'];
function ensureNodeTrib(s,node){
 if(!node||typeof node!=='object')return null;
 var t=node.trib;
 if(!t||typeof t!=='object')t=node.trib={};
 /* [B316] 이미 정규화된 노드(일일 틱 897명 × 365일)는 배열 인덱스 루프 대신 직결 검사로 즉시 반환 — 같은 보정 결과 */
 else if(t.inited&&typeof t.lastAt==='number'&&isFinite(t.lastAt)&&typeof t.lastGross==='number'&&isFinite(t.lastGross)&&typeof t.lastPaid==='number'&&isFinite(t.lastPaid)&&typeof t.totalGross==='number'&&isFinite(t.totalGross)&&typeof t.totalPaid==='number'&&isFinite(t.totalPaid)&&typeof t.hand==='number'&&isFinite(t.hand)&&typeof t.received==='number'&&isFinite(t.received)&&typeof t.lastReceived==='number'&&isFinite(t.lastReceived)&&typeof t.lastOffice==='number'&&isFinite(t.lastOffice)&&typeof t.lastCareer==='number'&&isFinite(t.lastCareer)&&typeof t.lastActivity==='number'&&isFinite(t.lastActivity)&&typeof t.lastPaidOffice==='number'&&isFinite(t.lastPaidOffice)&&typeof t.lastPaidCareer==='number'&&isFinite(t.lastPaidCareer)&&typeof t.lastPaidActivity==='number'&&isFinite(t.lastPaidActivity))return t;
 for(var i=0;i<NODE_NUM.length;i++){var k=NODE_NUM[i];if(typeof t[k]!=='number'||!isFinite(t[k]))t[k]=0;}
 if(!t.inited){t.inited=1;t.lastAt=(s&&typeof s.clock==='number')?s.clock:0;} /* 구세이브: 지금부터 적립(과거분 몰아주기 없음) */
 return t;
}

/* ─────────────────────────── ① 직속 심복 (p.subordinates) ─────────────────────────── */
function stockNameFor(s,id){
 try{var sim=SIM();if(sim&&sim.stockByIdIn){var st=sim.stockByIdIn(s,id);if(st&&st.name)return st.name;}}catch(e){}
 return String(id||'');
}
function ceoRoleOf(s,sub){
 if(!s||!sub||!sub.companyRole)return null;
 var m=s.stocks&&s.stocks[sub.companyRole];
 if(!m||m.delisted)return null;
 if(m.controlledBy!=='me')return null;
 if(m.ceoSubUid!==sub.uid&&m.ceo!==sub.name)return null;
 return {id:sub.companyRole,m:m};
}
/* 사업체 대표이사 월 보수(원) — 회사(법인) 지급 · 월 순이익 2%(하한 300만·상한 3,000만, 물가연동) */
function ceoMonthlyPay(s,sub){
 var r=ceoRoleOf(s,sub);if(!r)return 0;
 var netQ=0;
 try{var sim=SIM();var fin=(sim&&sim.financialsOf)?sim.financialsOf(s,r.id):null;if(fin&&fin.quarter)netQ=Math.max(0,+fin.quarter.netProfit||0);}catch(e){}
 var pay=Math.round(netQ/3*COMPANY_PAY_PROFIT_RATE);
 var lo=priceOf(s,COMPANY_PAY_MIN),hi=priceOf(s,COMPANY_PAY_MAX);
 if(hi<lo)hi=lo;
 return Math.max(lo,Math.min(hi,pay));
}
/* 심복 소득 입금 + 10% 상납(보내는 쪽에서 이미 차감된 소득을 전달받아 처리) — 보존: 수령자 +due == 심복 손(gross-due) */
function bookSubIncome(s,sub,source,gross){
 var p=s&&s.player;var t=ensureSubTribute(sub);
 gross=Math.max(0,Math.round(+gross||0));
 if(!p||!t||gross<=0)return {gross:0,paid:0};
 var due=Math.floor(gross*RATE);
 t.src[source]=(t.src[source]||0)+gross;
 t.lastGross+=gross;t.totalGross+=gross;
 t.hand+=gross-due;
 t.lastPaid+=due;t.totalPaid+=due;
 if(due>0){cashDelta(p,due);p.lifetime.earned=(p.lifetime.earned||0)+due;}
 return {gross:gross,paid:due};
}
/* 월 1회 직속 심복 정산 — engine-sim monthStart(매월 1일)에서 호출
 *  1) 월급: 유저 → 심복 지급(−salary) 후 10% 상납(+due → 유저)
 *  2) 대표이사 보수: 회사 → 심복 (외부 지급) 후 10% 상납(+due → 유저)
 *  3) 영지 위임 대행 수당: regionIncome(매월 10일) → settleSubFiscal → onDelegationAllowance */
function directMonthly(s){
 var p=s&&s.player;if(!p||!s)return null;
 var subs=Array.isArray(p.subordinates)?p.subordinates:[];
 if(!subs.length)return null;
 var out={count:subs.length,salary:0,ceo:0,tributeSalary:0,tributeCeo:0,per:[]};
 var salaryItems=[],tributeItems=[];
 for(var i=0;i<subs.length;i++){
  var sub=subs[i];if(!sub)continue;
  var t=ensureSubTribute(sub);if(!t)continue;
  /* 월간 누적 초기화(월급=1일 · 대행 수당=10일 정산) */
  t.lastGross=0;t.lastPaid=0;t.src={salary:0,ceo:0,deleg:0};t.lastAt=s.clock||0;
  /* 1) 월급 */
  var sal=Math.max(0,Math.round(+sub.salary||0));
  if(sal>0){
   cashDelta(p,-sal);p.lifetime.spent=(p.lifetime.spent||0)+sal;
   out.salary+=sal;
   salaryItems.push({k:'인사',t:'심복 '+sub.name+' 월 급여 (직원 지급)',a:-sal});
   var r1=bookSubIncome(s,sub,'salary',sal);
   out.tributeSalary+=r1.paid;
   if(r1.paid>0)tributeItems.push({k:'인사',t:'심복 '+sub.name+' 상납 10% (월급 '+fmtWon(sal)+' × 10%)',a:r1.paid});
  }
  /* 2) 대표이사 보수 */
  var ceo=ceoMonthlyPay(s,sub);
  if(ceo>0){
   out.ceo+=ceo;
   var r2=bookSubIncome(s,sub,'ceo',ceo);
   out.tributeCeo+=r2.paid;
   if(r2.paid>0)tributeItems.push({k:'인사',t:'심복 '+sub.name+' 상납 10% ('+stockNameFor(s,sub.companyRole)+' 대표이사 보수)',a:r2.paid});
  }
  out.per.push({uid:sub.uid,name:sub.name,lastGross:t.lastGross,lastPaid:t.lastPaid});
 }
 if(out.salary>0)ledgerAdd(s,'인사','심복 급여 ('+subs.length+'명)',-out.salary,ledgerFit(salaryItems,-out.salary));
 var ts=out.tributeSalary+out.tributeCeo;
 if(ts>0)ledgerAdd(s,'인사','심복 상납 10% (총소득)',ts,ledgerFit(tributeItems,ts));
 if(out.salary>0||ts>0)pushFeed(s,'💸 심복 총소득 10% 상납 +'+fmtWon(ts)+' — 월급 '+fmtWon(out.salary)+(out.ceo>0?' · 대표이사 보수 '+fmtWon(out.ceo):'')+' 의 10%','money');
 return out;
}
/* 영지 위임 대행 수당(세금 보너스) 10% 상납 — settleSubFiscal 에서 호출(반란 중 호출 안 함)
 *  보내는 쪽 = 심복 영지 금고(sub.treasury) · 금고 잔액 한도 내에서만 차감 후 같은 금액만 유저 입금 */
function onDelegationAllowance(s,sub,gross){
 var p=s&&s.player;var t=ensureSubTribute(sub);
 gross=Math.max(0,Math.round(+gross||0));
 if(!p||!t||gross<=0)return {gross:0,paid:0,due:0};
 var due=Math.floor(gross*RATE);
 var avail=Math.max(0,Math.floor(+sub.treasury||0));
 var pay=Math.min(due,avail);
 t.src.deleg=(t.src.deleg||0)+gross;
 t.lastGross+=gross;t.totalGross+=gross;
 t.lastPaid+=pay;t.totalPaid+=pay;
 t.hand+=gross-pay;
 if(pay>0){
  sub.treasury=avail-pay;
  cashDelta(p,pay);p.lifetime.earned=(p.lifetime.earned||0)+pay;
  ledgerAdd(s,'영토',sub.name+' 심복 상납 10% (영지 위임 대행 수당)',pay,ledgerFit([{k:'영토',t:'심복 '+sub.name+' 상납 10% — 영지 대행 수당 '+fmtWon(gross)+' × 10%',a:pay}],pay));
  pushFeed(s,'💸 심복 '+sub.name+' 총소득 10% 상납 +'+fmtWon(pay)+' — 영지 위임 대행 수당 '+fmtWon(gross)+'의 10% (영지 금고 차감)','money');
 }
 return {gross:gross,paid:pay,due:due};
}
function subMonthlyEstimate(s,sub){
 var est=Math.floor(Math.max(0,Math.round(+((sub&&sub.salary)||0)))*RATE);
 est+=Math.floor(ceoMonthlyPay(s,sub)*RATE);
 return est;
}

/* ─────────────────────────── ② 내 라인 점조직 1~5차 노드 ─────────────────────────── */
function nodeAreaCount(s,node){
 var n=0;
 try{var pp=s&&s.proxyPol;if(pp&&pp.areas&&node){for(var g in pp.areas){var a=pp.areas[g];if(a&&(a.ownerUid===node.uid||a.officeUid===node.uid))n++;}}}catch(e){}
 return n;
}
/* 노드 월 총수입 = 공직 보수 + 취업 트랙 급여 + 영향 구역 활동 수익 (각각 priceOf 물가연동) */
function lineNodeMonthlyIncome(s,node){
 var now=(s&&s.clock)||0;
 var office=0,career=0,activity=0,areas=0;
 if(node&&node.office&&now<(node.office.until||0)){
  var ob=OFFICE_PAY[node.office.type]||0;
  if(ob>0)office=priceOf(s,ob);
 }
 var c=node&&node.career;
 if(c&&c.track&&CAREER_PAY[c.track]){
  var arr=CAREER_PAY[c.track];
  var lv=Math.max(1,Math.min(arr.length,Math.round(+c.level||1)));
  if(lv>=1)career=priceOf(s,arr[lv-1]);
 }
 areas=nodeAreaCount(s,node);
 var capAreas=Math.min(areas,AREA_ACTIVITY_CAP);
 if(capAreas>0)activity=priceOf(s,AREA_ACTIVITY_PAY*capAreas);
 return {office:office,career:career,activity:activity,total:office+career+activity,areas:areas};
}
function parentNodeOf(s,node){
 if(!node||(node.depth||1)<=1)return null;
 var pp=s&&s.proxyPol;
 if(!pp||!pp.nodes||!node.parentUid)return null;
 return pp.nodes[node.parentUid]||null;
}
/* 노드 1회 정산 — 총수입의 10%를 바로 위 부모 노드(1차는 유저)로 상납. 하위 상납 수령분은 재상납하지 않는다. */
function settleNodeMonthly(s,node){
 var p=s&&s.player;if(!p||!node)return null;
 var t=ensureNodeTrib(s,node);
 var inc=lineNodeMonthlyIncome(s,node);
 var now=s.clock||0;
 var dueO=Math.floor(inc.office*RATE),dueC=Math.floor(inc.career*RATE),dueA=Math.floor(inc.activity*RATE);
 var due=dueO+dueC+dueA;
 t.lastAt=now;
 t.lastOffice=inc.office;t.lastCareer=inc.career;t.lastActivity=inc.activity;
 t.lastPaidOffice=dueO;t.lastPaidCareer=dueC;t.lastPaidActivity=dueA;
 t.lastGross=inc.total;t.lastPaid=due;t.lastReceived=0;
 t.totalGross+=inc.total;t.totalPaid+=due;
 t.hand+=inc.total-due;
 var out={uid:node.uid,name:node.name,depth:node.depth||1,gross:inc.total,paid:due,toPlayer:false,parentUid:null,parentName:null};
 if(due<=0)return out;
 var par=parentNodeOf(s,node);
 if(par){
  var pt=ensureNodeTrib(s,par);
  pt.received+=due;pt.lastReceived+=due;pt.hand+=due;
  out.parentUid=par.uid;out.parentName=par.name;
 }else{
  out.toPlayer=true;
  cashDelta(p,due);p.lifetime.earned=(p.lifetime.earned||0)+due;
  ledgerAdd(s,'정치','내 라인 '+(node.depth||1)+'차 '+node.name+' 상납 10%',due,ledgerFit([{k:'정치',t:'내 라인 '+(node.depth||1)+'차 '+node.name+' 총수입 '+fmtWon(inc.total)+' × 10% 상납 (→ 나)',a:due}],due));
 }
 return out;
}
/* 일일 틱 — 노드별 30일 주기 1회 정산(장기 미접속이어도 1회만 정산 → 폭주·복사 0) */
function lineDailyTick(s){
 if(!s||!s.player)return null;
 var pp=s.proxyPol;if(!pp||!pp.nodes)return null;
 var now=s.clock||0;
 var uids=Object.keys(pp.nodes);
 var settled=0,totalGross=0,totalPaid=0,toPlayer=0;
 for(var i=0;i<uids.length;i++){
  var node=pp.nodes[uids[i]];if(!node)continue;
  var t=ensureNodeTrib(s,node);if(!t)continue;
  if(now-t.lastAt<CYCLE_DAYS*DAY_MIN)continue;
  var r=settleNodeMonthly(s,node);
  if(r){settled++;totalGross+=r.gross;totalPaid+=r.paid;if(r.toPlayer)toPlayer+=r.paid;}
 }
 if(settled>0&&totalPaid>0)pushFeed(s,'💸 내 라인 월 정산 — '+settled+'명 총수입 10% 상납 '+fmtWon(totalPaid)+' (1차→나 '+fmtWon(toPlayer)+' · 중간 노드는 바로 위 상급자)','money');
 return {settled:settled,totalGross:totalGross,totalPaid:totalPaid,toPlayer:toPlayer};
}
function nodeMonthlyEstimate(s,node){
 var inc=lineNodeMonthlyIncome(s,node);
 return Math.floor(inc.office*RATE)+Math.floor(inc.career*RATE)+Math.floor(inc.activity*RATE);
}

/* ─────────────────────────── UI (360px 넘침·잘림 0) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('st274-css'))return;
  var st=document.createElement('style');st.id='st274-css';
  st.textContent='.st274-row{display:block;width:100%;max-width:100%;box-sizing:border-box;margin:4px 0;padding:5px 7px;border:1px dashed var(--fill,#2a2f3a);border-radius:8px;font-size:11px;line-height:1.4;color:var(--quiet,#9aa3b2);white-space:normal;overflow-wrap:anywhere;word-break:break-word}'+
   '.st274-row .st274-sub{display:block;font-size:10.5px;line-height:1.35;opacity:.92;overflow-wrap:anywhere;word-break:break-word}'+
   '.st274-row .st274-v{color:#8EF0C8;font-weight:800}';
  document.head.appendChild(st);
 }catch(e){}
}
function subCardHtml(s,sub){
 if(!s||!sub)return '';
 injectCss();
 var t=ensureSubTribute(sub);
 var paid=t.lastPaid>0?t.lastPaid:0;
 var est=paid>0?paid:subMonthlyEstimate(s,sub);
 var parts=[];
 if(t.lastGross>0){
  if(t.src.salary>0)parts.push('월급 '+fmtWon(t.src.salary));
  if(t.src.ceo>0)parts.push('대표이사 보수 '+fmtWon(t.src.ceo));
  if(t.src.deleg>0)parts.push('영지 대행 수당 '+fmtWon(t.src.deleg));
 }
 var h='<div class="st274-row" data-st274-sub="'+esc(sub.uid)+'">';
 h+='💸 상납 10% — 월 '+fmtWon(est)+(paid>0?'':' (예상)')+' → 나 · 누적 '+fmtWon(t.totalPaid);
 h+='<span class="st274-sub">기준 = 심복 총소득(월급·대표이사 보수·영지 위임 대행 수당)의 10%'+(parts.length?' · 지난 정산 총소득 '+fmtWon(t.lastGross)+' = '+esc(parts.join(' + ')):'')+'</span>';
 h+='</div>';
 return h;
}
function parentLabelOf(s,node){
 if(!node||(node.depth||1)<=1)return '나';
 var par=parentNodeOf(s,node);
 return par?('상급 '+(par.depth||'')+'차 '+par.name):'나';
}
function nodeLineHtml(s,node){
 if(!s||!node)return '';
 injectCss();
 var t=ensureNodeTrib(s,node);
 var inc=lineNodeMonthlyIncome(s,node);
 var est=Math.floor(inc.office*RATE)+Math.floor(inc.career*RATE)+Math.floor(inc.activity*RATE);
 var show=t.lastPaid>0?t.lastPaid:est;
 var br=[];
 var o=t.lastGross>0?t.lastOffice:inc.office,c=t.lastGross>0?t.lastCareer:inc.career,a=t.lastGross>0?t.lastActivity:inc.activity,g=t.lastGross>0?t.lastGross:inc.total;
 if(o>0)br.push('공직 '+fmtWon(o));
 if(c>0)br.push('취업 '+fmtWon(c));
 if(a>0)br.push('활동 '+fmtWon(a));
 var h='<div class="px-meta st274-row" data-st274-node="'+esc(node.uid)+'">';
 h+='💸 상납 10% — 월 '+fmtWon(show)+(t.lastPaid>0?'':' (예상)')+' → '+esc(parentLabelOf(s,node))+' · 누적 '+fmtWon(t.totalPaid);
 h+='<span class="st274-sub">기준 = 본인 수익의 10% (하위 상납금 재상납 없음)'+(g>0?' · 총수입 '+fmtWon(g)+(br.length?(' = '+esc(br.join(' + '))):''):' · 수입원 없음(공직·취업·영향 구역 활동 시 발생)')+(t.received>0?' · 하위 상납 수령 누적 '+fmtWon(t.received):'')+'</span>';
 h+='</div>';
 return h;
}

/* ─────────────────────────── API · 일일 버스 등록 ─────────────────────────── */
var API={
 v:VERSION,
 RATE:RATE,RATE_PCT:RATE_PCT,CYCLE_DAYS:CYCLE_DAYS,
 OFFICE_PAY:OFFICE_PAY,CAREER_PAY:CAREER_PAY,
 AREA_ACTIVITY_PAY:AREA_ACTIVITY_PAY,AREA_ACTIVITY_CAP:AREA_ACTIVITY_CAP,
 COMPANY_PAY_MIN:COMPANY_PAY_MIN,COMPANY_PAY_MAX:COMPANY_PAY_MAX,COMPANY_PAY_PROFIT_RATE:COMPANY_PAY_PROFIT_RATE,
 ensureSubTribute:ensureSubTribute,ensureNodeTrib:ensureNodeTrib,
 ceoRoleOf:ceoRoleOf,ceoMonthlyPay:ceoMonthlyPay,bookSubIncome:bookSubIncome,
 directMonthly:directMonthly,onDelegationAllowance:onDelegationAllowance,subMonthlyEstimate:subMonthlyEstimate,
 lineNodeMonthlyIncome:lineNodeMonthlyIncome,settleNodeMonthly:settleNodeMonthly,lineDailyTick:lineDailyTick,nodeMonthlyEstimate:nodeMonthlyEstimate,
 subCardHtml:subCardHtml,nodeLineHtml:nodeLineHtml,
 state:function(s){return (s&&s.player&&s.player.subordinates)||[];},
 _t:{parentNodeOf:parentNodeOf,nodeAreaCount:nodeAreaCount,stockNameFor:stockNameFor,parentLabelOf:parentLabelOf}
};
root.RW_SUB_TRIBUTE_B274=API;
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('subTributeB274',64,function(s,d){try{return lineDailyTick(s);}catch(e){return null;}});}catch(eReg){}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
