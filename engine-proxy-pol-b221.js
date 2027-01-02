/* [B221] ⚖️ 내 라인 221 훅 — ① 본체 노출도 100 수사→기소 페널티 ② 라인 노드 상한 120 + 360px 페이징 ③ 199 국회 표결 시너지
 * 독립 경량 훅 모듈(engine-proxy-pol-b221.js, 73/80 슬롯): 220배치와의 충돌 최소화.
 *  - engine-proxy-pol.js 코어(219)는 상수 1개만 최소 수정(MAX_NODES=30 → 120 · [B221]),
 *  - engine-sim.js 는 voteBill 가결확률에 2줄만 추가([B221]),
 *  - app.js 는 무수정 — 코어 API(RW_PROXY_POL.act · panelHtml · recruitLineNode)를 이 훅이 래핑한다.
 *  - 코어(engine-proxy-pol.js) 미로드(구세이브/공개 빌드) 시에도 전 API 무오류 폴백(보너스 0 · 노드 0).
 *
 * ① 노출도 100 페널티: proxyPol.exposure >= 100 → (60일 쿨다운 · 중복 발동 차단)
 *     검찰·언론 비선 수사 개시(뉴스+피드) → 카드 선택지:
 *       cut   꼬리 자르기 — 가장 노출 높은 막후 공직자 1~2명 사퇴·직무정지 · 법무비용 priceOf(15,000,000) · 지지율−2%p · 평판−3 → 노출 45
 *       fight 법무비용 지불 — 공직 유지 · 벌금 priceOf(45,000,000) · 지지율−4%p · 평판−6 → 노출 52
 *     미대응 14일 경과 → 자동 기소(indict): 벌금 priceOf(30,000,000) · 최고 노출 공직자 1명 사퇴 · 지지율−4%p · 평판−6 → 노출 55
 *     모든 비용은 priceOf(s, …) 물가연동(×π) · 현금 증가 코드 0(Δcash ≤ 0).
 * ② 노드 상한: MAX_LINE_NODES = 120 (1차 포함 — recruit 시 120명 도달 시 차단+안내) · 20명 초과 시 기본 20명 접힘 + '더 보기' 페이징.
 * ③ 199 국회 표결: voteBonus(s) — 내 라인 당선 국회의원 1명당 +3%p (상한 +24%p) · 당선 대통령 1명 이상이면 +8%p (voteBill 가결확률에 가산).
 */
(function(root){'use strict';
var VERSION='b221-1.0.0';
var DAY_MIN=1440;
var CORE=root.RW_PROXY_POL||null;
var MAX_LINE_NODES=2000; /* [B232] 120 → 500 → [B232-4] 2,000 (본체·1~4차 직속 하위 8~15 × 5단계 · 성능 보호 상한, UI 20명 페이징 유지) */
var UI_PAGE=20;
var EXP_TRIGGER=100;
var INV_CD_DAYS=60;
var INV_DEADLINE_DAYS=14;
var MP_BONUS_PER=0.03, MP_BONUS_CAP=0.24, PRES_BONUS=0.08;
var INVEST_CHOICES={
 cut:{id:'cut',label:'꼬리 자르기 — 공직자 사퇴·직무정지',icon:'✂️',costBase:15000000,supportPenalty:2,famePenalty:3,reset:45,resign:2},
 fight:{id:'fight',label:'법무비용 지불 — 정면 대응',icon:'⚖️',costBase:45000000,supportPenalty:4,famePenalty:6,reset:52,resign:0},
 indict:{id:'indict',label:'무대응 → 검찰 기소',icon:'⏳',costBase:30000000,supportPenalty:4,famePenalty:6,reset:55,resign:1}
};

/* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function r2(v){return Math.round((+v||0)*100)/100;}
function priceOf(s,v){var sim=SIM();try{return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):String(Math.round(v||0));}catch(e){return String(Math.round(v||0));}}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function ledgerAdd(s,kind,label,amt,detail){var i=INT();try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail);else if(SIM().ledgerAdd)SIM().ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function barHtml(pct,cls){return '<div class="bar '+(cls||'')+'"><i style="width:'+clamp(pct,0,100)+'%"></i></div>';}
function ownedRegions(s){var sim=SIM();try{return (sim&&sim.ownedRegions)?(sim.ownedRegions(s)||[]):[];}catch(e){return [];}}

/* ─────────────────────────── 상태 정규화 ─────────────────────────── */
function ensurePP(s){
 if(!s||!s.player)return null;
 var pp=null;
 if(CORE&&CORE.ensure){try{pp=CORE.ensure(s);}catch(e){pp=null;}}
 if(!pp||typeof pp!=='object'){
  pp=s.proxyPol;
  if(!pp||typeof pp!=='object')pp=s.proxyPol={v:219,nodes:{},officials:[],seq:0,exposure:0,cd:{},log:[],lastDay:null,stats:{recruited:0,runs:0,wins:0,directives:0,rewards:0,cut:0,betray:0}};
  if(!pp.nodes||typeof pp.nodes!=='object')pp.nodes={};
  if(!Array.isArray(pp.officials))pp.officials=[];
  if(!pp.cd||typeof pp.cd!=='object')pp.cd={};
  if(!Array.isArray(pp.log))pp.log=[];
  if(!pp.stats||typeof pp.stats!=='object')pp.stats={recruited:0,runs:0,wins:0,directives:0,rewards:0,cut:0,betray:0};
 }
 if(typeof pp.exposure!=='number'||!isFinite(pp.exposure))pp.exposure=0;
 if(typeof pp.invCd!=='number'||!isFinite(pp.invCd))pp.invCd=0;
 if(!Array.isArray(pp.invLog))pp.invLog=[];
 if(typeof pp.invSeq!=='number'||!isFinite(pp.invSeq))pp.invSeq=0;
 if(typeof pp.uiLimit!=='number'||!isFinite(pp.uiLimit)||pp.uiLimit<UI_PAGE)pp.uiLimit=UI_PAGE;
 if(pp.inv===undefined)pp.inv=null;
 return pp;
}
function nodeCount(pp){var n=0;for(var k in pp.nodes)if(pp.nodes[k])n++;return n;}
function nodeLoyalty(s,node){
 if(!node)return 0;
 if(node.depth===1&&node.subUid){var subs=(s&&s.player&&s.player.subordinates)||[];for(var i=0;i<subs.length;i++){var sb=subs[i];if(sb&&sb.uid===node.subUid)return clamp(sb.loyalty==null?node.loyalty:sb.loyalty,0,100);}}
 return clamp(node.loyalty==null?0:node.loyalty,0,100);
}
function nodeViewLite(s,node){
 if(CORE&&CORE.nodeView){try{var v=CORE.nodeView(s,node);if(v&&v.uid===node.uid)return v;}catch(e){}}
 var loy=nodeLoyalty(s,node);
 return {uid:node.uid,depth:node.depth,name:node.name,skill:node.skill,loyalty:loy,ambition:node.ambition,exposure:node.exposure,rate:1,office:node.office||null,children:(node.children||[]).slice(),refused:loy<30};
}
function activeOffice(s,node){return !!(node&&node.office&&(s.clock||0)<(node.office.until||0));}
function topOfficials(s,pp,max){
 var list=[];
 for(var uid in pp.nodes){var n=pp.nodes[uid];if(!n)continue;if(activeOffice(s,n))list.push(n);}
 list.sort(function(a,b){return ((b.exposure||0)-(a.exposure||0))||((a.depth||1)-(b.depth||1))||((a.since||0)-(b.since||0))||(a.uid<b.uid?-1:a.uid>b.uid?1:0);});
 return list.slice(0,max||2);
}

/* ─────────────────────────── ① 노출도 100 수사 → 기소 ─────────────────────────── */
function triggerInvestigation(s,ppPre){
 s=s||STATE();
 if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
 var pp=ppPre||ensurePP(s);if(!pp)return fail('세이브 상태가 없습니다'); /* [B316] 바로 앞에서 정규화한 pp 재사용(같은 호출 흐름) — 중복 ensureLine 제거 */
 var now=s.clock||0;
 if((pp.exposure||0)<EXP_TRIGGER)return ok({triggered:false,skipped:'below',exposure:pp.exposure||0,msg:'본체 노출도 '+r1(pp.exposure||0)+' < 100 — 수사 발동 조건 미충족'});
 if(pp.inv)return ok({triggered:false,skipped:'active',invId:pp.inv.id,msg:'이미 비선 수사가 진행 중입니다 ('+pp.inv.id+')'});
 if(now<(pp.invCd||0))return ok({triggered:false,skipped:'cooldown',cooldownDays:Math.ceil(((pp.invCd||0)-now)/DAY_MIN),msg:'수사 쿨다운 D-'+Math.ceil(((pp.invCd||0)-now)/DAY_MIN)+'일'});
 var targets=topOfficials(s,pp,2);
 pp.invSeq=(pp.invSeq||0)+1;
 var inv={id:'inv'+pp.invSeq,at:now,stage:'investigation',deadline:now+INV_DEADLINE_DAYS*DAY_MIN,exposureAt:pp.exposure,
  targets:targets.map(function(n){return n.uid;}),
  targetOffices:targets.map(function(n){return {uid:n.uid,name:n.name,depth:n.depth,office:n.office.type,label:n.office.label,regionName:n.office.regionName,exposure:n.exposure};})};
 pp.inv=inv;
 pp.invCd=now+INV_CD_DAYS*DAY_MIN;
 pp.log.unshift({at:now,kind:'investigation',id:inv.id,targets:inv.targets.slice()});
 if(pp.log.length>30)pp.log.length=30;
 pp.stats.exposureCrises=(pp.stats.exposureCrises||0)+1;
 var tgtTxt=targets.length?targets.map(function(n){return n.name+'('+n.office.label+' '+n.office.regionName+')';}).join(', '):'현직 막후 공직자 없음';
 pushFeed(s,'🚨 비선 수사 개시 — 본체 노출도 100 도달 · 검찰·언론 내사 착수 · 표적: '+tgtTxt+' · 14일 내 대응(꼬리 자르기/법무비용) 없으면 기소','bad');
 pushNews(s,{tag:'[속보]',cat:'politics',headline:'검찰, 비선 정계 라인 내사 착수 — 막후 공직자 '+(targets.length?'줄소환':'없음'),body:'노출도 100에 도달한 비선 점조직 라인에 검찰·언론 수사가 시작됐다. 14일 안에 꼬리 자르기(공직자 사퇴·직무정지)나 법무비용 지불을 택해야 하며, 버티면 자동 기소된다.',kind:'bad'});
 return ok({triggered:true,inv:inv,exposure:pp.exposure,cooldownUntil:pp.invCd,cooldownDays:INV_CD_DAYS,deadline:inv.deadline,targets:inv.targets.slice(),msg:'🚨 본체 노출도 100 — 검찰·언론 비선 수사 개시! 14일 내 꼬리 자르기·법무비용 대응 필요'});
}
function resolveInvestigation(s,choiceId){
 s=s||STATE();
 if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
 var pp=ensurePP(s);if(!pp)return fail('세이브 상태가 없습니다');
 var inv=pp.inv;if(!inv)return fail('진행 중인 비선 수사가 없습니다');
 choiceId=String(choiceId||'');
 if(choiceId==='auto')choiceId='indict';
 var ch=INVEST_CHOICES[choiceId];if(!ch)return fail('수사 대응 방식 오류 (cut·fight·indict)');
 var p=s.player,now=s.clock||0;
 var _lm232=(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.legalCostMult)?(+root.RW_LINE_CAREER.legalCostMult(s)||1):1;var cost=priceOf(s,Math.round(ch.costBase*_lm232)); /* [B232] 검사장 221 수사 법무비 −40% */
 if(choiceId!=='indict'&&(p.cash||0)<cost)return fail('법무비용 부족 — 필요 '+fmtWon(cost));
 /* 표적: 막후 공직자 중 노출도 높은 순 → 사퇴·직무정지 인원(resign)만큼 공직 상실 */
 var targetUids=(inv.targets||[]).filter(function(uid){var n=pp.nodes[uid];return !!(n&&n.office&&now<(n.office.until||0));});
 if(!targetUids.length){try{var extra=topOfficials(s,pp,ch.resign).map(function(n){return n.uid;});if(extra.length)targetUids=extra;}catch(e){}}
 var resignUids=targetUids.slice(0,ch.resign||0);
 var resigned=[];
 for(var i=0;i<resignUids.length;i++){
  var n=pp.nodes[resignUids[i]];if(!n||!n.office)continue;
  resigned.push({uid:n.uid,name:n.name,depth:n.depth,office:n.office.type,officeLabel:n.office.label,regionName:n.office.regionName});
  n.office=null;n.resignedAt=now;n.resignReason='검찰 수사 — 사퇴·직무정지';
  pp.officials=(pp.officials||[]).filter(function(o){return o&&o.nodeUid!==n.uid;});
 }
 /* 벌금·법무비용 — priceOf(s, …) 물가연동 ×π · 현금 증가 없음(Δcash ≤ 0) */
 var paid=Math.min(Math.max(0,p.cash||0),cost);
 if(paid>0){
  p.cash=(p.cash||0)-paid;
  if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+paid;
  ledgerAdd(s,'정치','비선 수사 수습 — '+(ch.icon||'')+' '+ch.label,-paid,[{k:'정치',t:'비선 수사 '+(choiceId==='cut'?'꼬리 자르기 수습 법무비용':(choiceId==='fight'?'벌금·법무비용':'기소 벌금')),a:-paid}]);
 }
 /* 지지율·평판 페널티 */
 var regs=ownedRegions(s),regN=0;
 for(var r=0;r<regs.length;r++){var reg=regs[r];var rs=reg&&s.regions?s.regions[reg.id]:null;if(!rs)continue;rs.support=clamp(r1((rs.support==null?0:rs.support)-ch.supportPenalty),0,100);regN++;}
 var fameBefore=(typeof p.fame==='number')?p.fame:0;
 p.fame=clamp(r1(fameBefore-ch.famePenalty),0,100);
 /* 노출도 45~55 리셋 (무한 루프 방지) */
 var expBefore=pp.exposure;
 pp.exposure=ch.reset;
 pp.inv=null;
 pp.invLog.unshift({id:inv.id,at:inv.at,resolvedAt:now,choice:choiceId,auto:choiceId==='indict',costDue:cost,costPaid:paid,resigned:resigned,supportPenalty:ch.supportPenalty,regions:regN,famePenalty:ch.famePenalty,exposureBefore:expBefore,exposureAfter:pp.exposure,cooldownUntil:pp.invCd});
 if(pp.invLog.length>20)pp.invLog.length=20;
 pp.stats.investigations=(pp.stats.investigations||0)+1;
 pp.log.unshift({at:now,kind:'investigation-resolve',choice:choiceId,id:inv.id});
 if(pp.log.length>30)pp.log.length=30;
 var lab=choiceId==='cut'?'꼬리 자르기 수용':(choiceId==='fight'?'법무비용 지불·정면 대응':'검찰 기소');
 pushFeed(s,'⚖️ 비선 수사 처리('+lab+') — '+(resigned.length?'공직자 '+resigned.length+'명 사퇴·직무정지('+resigned.map(function(x){return x.name;}).join(', ')+') · ':'')+'법무비용 '+fmtWon(paid)+' · 지지율 −'+ch.supportPenalty+'%p('+regN+'개 구역) · 평판 −'+ch.famePenalty+' · 노출도 '+expBefore+' → '+pp.exposure,choiceId==='cut'?'warn':'bad');
 pushNews(s,{tag:choiceId==='indict'?'[속보]':'[정치]',cat:'politics',
  headline:choiceId==='cut'?('검찰 수사 — 막후 공직자 '+resigned.length+'명 사퇴·직무정지'):(choiceId==='fight'?'비선 라인 수사 — 벌금·법무비용 납부로 수습':'검찰, 비선 라인 핵심 공직자 기소…'),
  body:(resigned.length?resigned.map(function(x){return x.name+'('+x.officeLabel+' '+x.regionName+')';}).join(', ')+'가 사퇴·직무정지됐다. ':'')+'라인 노출도는 '+pp.exposure+'로 낮아졌다.',kind:choiceId==='cut'?'warn':'bad'});
 return ok({resolved:true,choice:choiceId,label:lab,cost:cost,paid:paid,resigned:resigned,resignedCount:resigned.length,supportPenalty:ch.supportPenalty,regions:regN,fameBefore:fameBefore,fameAfter:p.fame,exposureBefore:expBefore,exposureAfter:pp.exposure,cooldownUntil:pp.invCd,cash:p.cash,
  msg:'⚖️ 비선 수사 처리('+lab+') — '+(resigned.length?'공직자 '+resigned.length+'명 사퇴 · ':'')+'법무비용 '+fmtWon(paid)+' · 노출도 '+expBefore+' → '+pp.exposure});
}
function dailyTickB221(s,d){
 if(!s||!s.player)return null;
 var pp=ensurePP(s);if(!pp)return null;
 var now=s.clock||0;
 if(pp.inv&&now>=(pp.inv.deadline||0)){try{resolveInvestigation(s,'indict');}catch(e){}}
 var r=triggerInvestigation(s,pp); /* [B316] dailyTickB221 이 방금 ensurePP 한 pp 전달 */
 if(r&&r.triggered)return r;
 void d;return null;
}

/* ─────────────────────────── ③ 199 국회 표결 시너지 ─────────────────────────── */
function voteBonus(s){
 s=s||STATE();
 var out={mp:0,pres:0,total:0,mpCount:0,presCount:0,mpRaw:0,cap:MP_BONUS_CAP,perMp:MP_BONUS_PER,presBonus:PRES_BONUS,src:'b221'};
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return out;
  var now=(s&&s.clock)||0,mp=0,pres=0;
  for(var uid in pp.nodes){var n=pp.nodes[uid];if(!n||!n.office)continue;if(now>=(n.office.until||0))continue;if(n.office.type==='general')mp++;else if(n.office.type==='presidential')pres++;}
  out.mpCount=mp;out.presCount=pres;
  out.mpRaw=Math.round(mp*MP_BONUS_PER*1000)/1000;
  out.mp=Math.round(Math.min(MP_BONUS_CAP,mp*MP_BONUS_PER)*100)/100;
  out.pres=pres>0?PRES_BONUS:0;
  out.total=Math.round((out.mp+out.pres)*100)/100;
 }catch(e){}
 return out;
}

/* ─────────────────────────── ② 상한 120 + 360px 페이징 UI ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('px219-css')){
   if(document.getElementById('px221-css'))return;
  }
  if(document.getElementById('px221-css'))return;
  var st=document.createElement('style');st.id='px221-css';
  st.textContent='.px-card{overflow-wrap:anywhere}'+
   '.px-card .px-node{border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:6px 8px;margin:6px 0;min-width:0;box-sizing:border-box}'+
   '.px-card .px-head{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-weight:800;font-size:13px}'+
   '.px-card .px-badge{display:inline-block;padding:1px 6px;border-radius:8px;background:var(--fill,#2a2f3a);font-size:11px;font-weight:800}'+
   '.px-card .px-meta{font-size:11px;line-height:1.4;color:var(--quiet,#9aa3b2);margin:2px 0 3px}'+
   '.px-card .px-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}'+
   '.px-card .px-chips .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:5px 8px;font-size:11.5px}'+
   '.px-card .px-chips .chip.px-danger{color:#ff8a8a;border-color:#7a3030}'+
   '.px-card .px-off{font-size:12px;line-height:1.45;padding:2px 0}'+
   '.px-card .px-tree{min-width:0}'+
   '.px-card .px-inv{border:1px solid #7a3030;border-radius:10px;padding:7px 9px;margin:6px 0;background:rgba(255,90,90,.06);min-width:0;box-sizing:border-box}'+
   '.px-card .px-inv-h{font-weight:800;font-size:13px;color:#ff8a8a;margin-bottom:2px}';
  document.head.appendChild(st);
 }catch(e){}
}
function invBannerHtml(s,pp){
 if(!pp.inv)return '';
 var inv=pp.inv,now=s.clock||0;
 var dl=Math.max(0,Math.ceil(((inv.deadline||0)-now)/DAY_MIN));
 var tg=(inv.targetOffices||[]).map(function(t){return t.name+'('+t.label+' '+t.regionName+' · 노출 '+r1(t.exposure)+'%)';});
 var tgTxt=tg.length?tg.join(', '):'현직 막후 공직자 없음';
 var _lm232b=(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.legalCostMult)?(+root.RW_LINE_CAREER.legalCostMult(s)||1):1; /* [B232] 검사장 법무비 −40% 표시 */
 var cCut=fmtWon(priceOf(s,Math.round(INVEST_CHOICES.cut.costBase*_lm232b))),cFight=fmtWon(priceOf(s,Math.round(INVEST_CHOICES.fight.costBase*_lm232b))),cInd=fmtWon(priceOf(s,Math.round(INVEST_CHOICES.indict.costBase*_lm232b)));
 var h='';
 h+='<div class="px-inv" id="px221-inv" data-inv-id="'+esc(inv.id)+'">';
 h+='<div class="px-inv-h">🚨 검찰·언론 비선 수사 개시 — D-'+dl+'일</div>';
 h+='<div class="px-meta">표적: '+esc(tgTxt)+' · 14일 내 대응하지 않으면 자동 <b>기소</b>(벌금 '+cInd+' · 최고 노출 공직자 1명 사퇴 · 노출 55)됩니다.</div>';
 h+='<div class="px-chips">';
 h+='<button type="button" class="chip sm" data-a="pxAct" data-k="invResolve" data-choice="cut" title="법무비용 '+cCut+'">✂️ 꼬리 자르기 · 사퇴('+cCut+')</button>';
 h+='<button type="button" class="chip sm px-danger" data-a="pxAct" data-k="invResolve" data-choice="fight" title="법무비용 '+cFight+'">⚖️ 법무비용 지불('+cFight+')</button>';
 h+='</div></div>';
 return h;
}
var DEPTH_LABEL=['1차','2차','3차','4차','5차'];
function nodeHtmlPaged(s,pp,node,level,budget){
 if(budget.n<=0)return '';
 budget.n--;
 var v=nodeViewLite(s,node);
 var loy=v.loyalty,d=node.depth||1,uid=esc(node.uid);
 var office=activeOffice(s,node)?node.office:null;
 var costMult=[1,1.35,1.75,2.2,2.8][clamp(d,1,5)-1];
 var h='';
 h+='<div class="px-node px-d'+d+'" data-px-uid="'+uid+'" data-px-depth="'+d+'" style="margin-left:'+(level===0?0:2)+'px">';
 h+='<div class="px-head"><span class="px-badge">'+DEPTH_LABEL[d-1]+'</span> '+esc(node.name)+
   (office?' <span class="tag good">'+esc((office.icon||'')+' '+office.label)+'</span>':' <span class="tag">미출마</span>')+
   (loy<30?' <span class="tag warn">⚠️ 지시 거부 위험</span>':'')+'</div>';
 h+='<div class="px-meta">충성 '+Math.round(loy)+'% · 능력 '+Math.round(node.skill||0)+' · 야심 '+Math.round(node.ambition||0)+' · 노출 '+r1(node.exposure||0)+'% · 지시 전달률 100%</div>';
 h+=barHtml(loy,loy<30?'red':'green');
 if(office){
  var dleft=Math.max(0,Math.ceil((office.until-(s.clock||0))/DAY_MIN));
  h+='<div class="px-meta">🎩 '+esc(office.label)+' · '+esc(office.regionName)+' · 득표 '+office.share+'% · 임기 D-'+dleft+'</div>';
 }else{
  h+='<div class="px-meta">출마비 배수 ×'+costMult+'</div>';
 }
 h+='<div class="px-chips">';
 if(d<5)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="recruit" data-uid="'+uid+'">＋ '+(DEPTH_LABEL[d]||'')+' 영입</button>';
 if(!office){
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="general">🗳️ 국회의원</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="group">🏙️ 구청장</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="sido">🏛️ 시·도지사</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="presidential">👑 대통령</button>';
 }else{
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="directive" data-uid="'+uid+'" data-kind="budget">💰 예산</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="directive" data-uid="'+uid+'" data-kind="dereg">📜 규제 완화</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="directive" data-uid="'+uid+'" data-kind="network">🤝 인맥·여론</button>';
 }
 h+='<button type="button" class="chip sm" data-a="pxAct" data-k="reward" data-uid="'+uid+'">🎁 포상</button>';
 h+='<button type="button" class="chip sm px-danger" data-a="pxAct" data-k="cut" data-uid="'+uid+'">✂️ 꼬리 자르기</button>';
 h+='</div>';
 var kids=(node.children||[]).map(function(c){return pp.nodes[c];}).filter(Boolean);
 for(var i=0;i<kids.length;i++){ if(budget.n<=0)break; h+=nodeHtmlPaged(s,pp,kids[i],level+1,budget); }
 h+='</div>';
 return h;
}
function pagedPanelHtml(s,p,pp){
 var all=[];for(var k in pp.nodes)if(pp.nodes[k])all.push(pp.nodes[k]);
 var total=all.length;
 var maxDepth=0;for(var i=0;i<total;i++)if((all[i].depth||1)>maxDepth)maxDepth=all[i].depth;
 var officialNodes=all.filter(function(n){return activeOffice(s,n);}).sort(function(a,b){return ((a.depth||1)-(b.depth||1))||String(a.name).localeCompare(String(b.name));});
 var limit=clamp(Math.round(pp.uiLimit||UI_PAGE),UI_PAGE,total||UI_PAGE);
 var budget={n:limit};
 var roots=(p.subordinates||[]).map(function(sb){return pp.nodes[sb.uid];}).filter(function(n){return n&&n.depth===1;});
 var tree='';
 for(var r=0;r<roots.length;r++){if(budget.n<=0)break;tree+=nodeHtmlPaged(s,pp,roots[r],0,budget);}
 var shown=limit-budget.n;
 var h='';
 h+='<div class="card px-card" id="px219-card" data-sec-key="px219-line" data-sec-title="🎭 내 라인 · 조직도 (1~5차 · 전체 명단)" data-px221-paged="1">';
 h+='<h3>🎭 내 라인 · 조직도 (1~5차&nbsp;·&nbsp;전체&nbsp;명단) <span class="tag">'+total+'명 · 최대 '+maxDepth+'단계</span></h3>';
 h+=invBannerHtml(s,pp);
 h+='<div class="kv"><span class="k">내 라인 규모</span><span class="v">'+total+'명 / 상한 '+MAX_LINE_NODES+'명 · 최대 '+maxDepth+'단계</span></div>';
 h+='<div class="kv"><span class="k">본체 노출도</span><span class="v">'+r1(pp.exposure||0)+' / 100'+(pp.invCd>((s.clock)||0)?' <span class="tag">수사 쿨다운 D-'+Math.ceil((pp.invCd-(s.clock||0))/DAY_MIN)+'</span>':'')+'</span></div>';
 h+=barHtml(pp.exposure||0,(pp.exposure||0)>=60?'red':'');
 h+='<div class="kv"><span class="k">막후 공직자</span><span class="v">'+officialNodes.length+'명</span></div>';
 if(officialNodes.length){
  for(var o=0;o<officialNodes.length&&o<12;o++){
   var on=officialNodes[o];var dl=Math.max(0,Math.ceil((on.office.until-(s.clock||0))/DAY_MIN));
   h+='<div class="px-off">🎩 <b>'+esc(on.name)+'</b> · '+on.depth+'차 · '+esc((on.office.icon||'')+' '+on.office.label)+' '+esc(on.office.regionName)+' <span class="tag">D-'+dl+'</span></div>';
  }
  if(officialNodes.length>12)h+='<div class="muted">… 외 '+(officialNodes.length-12)+'명</div>';
 }else{
  h+='<div class="muted">아직 막후 공직자가 없습니다.</div>';
 }
 if(!roots.length){
  h+='<div class="note">먼저 [심복 모집]으로 1차 직속 심복을 영입하면 내 라인이 시작됩니다.</div>';
 }else{
  h+='<div class="px-tree">'+tree+'</div>';
  if(total>UI_PAGE){
   h+='<div class="px-chips" style="margin-top:6px">';
   if(shown<total)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="moreNodes" id="px221-more">▼ 더 보기 (+'+Math.min(UI_PAGE,total-shown)+'명 · 남은 '+(total-shown)+'명 / 전체 '+total+'명)</button>';
   if(limit>UI_PAGE)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lessNodes" id="px221-less">▲ 접기 (20명만)</button>';
   h+='</div>';
   h+='<div class="px-meta">장기 세이브 성능 보호 — 20명 단위 페이징으로 표시 중 ('+shown+' / '+total+'명 표시)</div>';
  }
 }
 h+='<div class="note">💡 상한 '+MAX_LINE_NODES+'명(1차 포함) · 직속 하위 정원 기본 8→최대 15명(본체·1~4차 전 계층) · 노출도 100 도달 시 검찰 수사(60일 쿨다운) → 꼬리 자르기·법무비용·기소 중 처리, 처리 후 노출도 45~55로 리셋. 내 라인 당선 국회의원 1명당 국회 법안 가결 확률 +3%p(상한 +24%p) · 당선 대통령 +8%p.</div>';
 h+='</div>';
 return h;
}
function collapseCoreHtml(s, pp, html, total, limit){
 if(typeof document==='undefined')return html;
 var tmp=document.createElement('div');
 tmp.innerHTML=html;
 var card=tmp.querySelector('#px219-card')||tmp.firstElementChild;
 if(!card)return html;
 var nodes=card.querySelectorAll('.px-node');
 var shown=Math.min(limit,nodes.length);
 for(var i=shown;i<nodes.length;i++){var el=nodes[i];if(el&&el.parentNode)el.parentNode.removeChild(el);}
 var tree=card.querySelector('.px-tree');
 if(tree&&tree.parentNode){
  var wrap=document.createElement('div');
  wrap.className='px-chips';wrap.style.marginTop='6px';
  var btnMore='',btnLess='';
  if(shown<total)btnMore='<button type="button" class="chip sm" data-a="pxAct" data-k="moreNodes" id="px221-more">▼ 더 보기 (+'+Math.min(UI_PAGE,total-shown)+'명 · 남은 '+(total-shown)+'명 / 전체 '+total+'명)</button>';
  if(limit>UI_PAGE)btnLess='<button type="button" class="chip sm" data-a="pxAct" data-k="lessNodes" id="px221-less">▲ 접기 (20명만)</button>';
  wrap.innerHTML=btnMore+btnLess;
  tree.parentNode.insertBefore(wrap,tree.nextSibling);
  var meta=document.createElement('div');
  meta.className='px-meta';meta.setAttribute('data-px221-pager','1');
  meta.textContent='장기 세이브 성능 보호 — 20명 단위 페이징으로 표시 중 ('+shown+' / '+total+'명 표시)';
  wrap.parentNode.insertBefore(meta,wrap.nextSibling);
 }
 card.setAttribute('data-px221-collapsed','1');
 card.setAttribute('data-px221-limit',String(limit));
 return tmp.innerHTML;
}
function panelHtml(s,p){
 if(!s||!s.player)return '';
 var pp=ensurePP(s);if(!pp)return '';
 injectCss();
 var total=nodeCount(pp);
 if(CORE&&typeof CORE.__b221_inner==='function'){
  var html='';
  try{html=CORE.__b221_inner(s,p)||'';}catch(e){html='';}
  if(html){
   var banner=invBannerHtml(s,pp);
   if(banner){var idx=html.indexOf('</h3>');if(idx>=0)html=html.slice(0,idx+5)+banner+html.slice(idx+5);else html=banner+html;}
   if(total>UI_PAGE){
    var limit=clamp(Math.round(pp.uiLimit||UI_PAGE),UI_PAGE,total);
    try{var col=collapseCoreHtml(s,pp,html,total,limit);if(col)html=col;}catch(e){}
   }
   var tip='<div class="px-meta" data-px221-note="1">상한 '+MAX_LINE_NODES+'명 · 직속 하위 정원 기본 8→최대 15명(본체·1~4차 전 계층) · 노출 100 시 수사(60일 쿨다운) · 내 라인 국회의원 1명당 법안 +3%p(상한 +24%p) · 대통령 +8%p</div>';
   var endIdx=html.lastIndexOf('</div>');
   if(endIdx>=0)html=html.slice(0,endIdx)+tip+html.slice(endIdx);
   return html;
  }
 }
 return pagedPanelHtml(s,p,pp);
}

/* ─────────────────────────── 코어 래핑(act · recruitLineNode · panelHtml) ─────────────────────────── */
function wrapCore(){
 if(!CORE||CORE.__b221){return;}
 try{Object.defineProperty(CORE,'__b221',{value:true,enumerable:false});}catch(e){CORE.__b221=true;}
 var origRecruit=CORE.recruitLineNode;
 if(typeof origRecruit==='function'){
  CORE.recruitLineNode=function(uid,s0){
   var s=s0||STATE();
   try{
    var pp=ensurePP(s);
    if(pp&&nodeCount(pp)>=MAX_LINE_NODES)return fail('내 라인 규모 상한('+MAX_LINE_NODES+'명)에 도달했습니다 — 추가 영입 불가 (1차 포함 · 장기 세이브 성능 보호)');
   }catch(e){}
   return origRecruit.apply(CORE,arguments);
  };
 }
 var origAct=CORE.act;
 if(typeof origAct==='function'){
  CORE.act=function(a,el){
   if(a!=='pxAct'||!el)return origAct.apply(CORE,arguments);
   var d=(el&&el.dataset)||{};var k=d.k;
   var s=STATE();
   if(k==='invResolve'){
    try{return resolveInvestigation(s,d.choice||'cut');}catch(e){return fail('수사 처리 오류: '+((e&&e.message)||e));}
   }
   if(k==='moreNodes'||k==='lessNodes'){
    try{
     var pp=ensurePP(s);if(!pp)return fail('세이브 상태가 없습니다');
     var total=nodeCount(pp);
     if(k==='moreNodes')pp.uiLimit=Math.min(total,clamp(pp.uiLimit||UI_PAGE,UI_PAGE,total)+UI_PAGE);
     else pp.uiLimit=UI_PAGE;
     return ok({msg:'',uiLimit:pp.uiLimit,total:total});
    }catch(e){return fail('페이징 처리 오류: '+((e&&e.message)||e));}
   }
   var r=origAct.apply(CORE,arguments);
   try{
    if(s&&s.player){var t=triggerInvestigation(s);if(t&&t.triggered){if(r&&typeof r==='object'){r.investigation=t.inv;if(r.ok)r.msg=(r.msg||'')+'\n'+t.msg;}}}
   }catch(e){}
   return r;
  };
 }
 var origPanel=CORE.panelHtml;
 if(typeof origPanel==='function'){
  /* 무한 재귀 방지: 코어 원본은 __b221_inner 로 접근 */
  try{Object.defineProperty(CORE,'__b221_inner',{value:origPanel,enumerable:false});}catch(e){CORE.__b221_inner=origPanel;}
  CORE.panelHtml=function(s,p){return panelHtml(s,p);};
 }
}

try{wrapCore();}catch(eWrap){}

try{
 var _sim=SIM();
 if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('proxyPolB221',62,dailyTickB221);
}catch(eReg){}

var API={
 v:VERSION,
 MAX_LINE_NODES:MAX_LINE_NODES,UI_PAGE:UI_PAGE,EXP_TRIGGER:EXP_TRIGGER,INV_CD_DAYS:INV_CD_DAYS,INV_DEADLINE_DAYS:INV_DEADLINE_DAYS,
 INVEST_CHOICES:INVEST_CHOICES,MP_BONUS_PER:MP_BONUS_PER,MP_BONUS_CAP:MP_BONUS_CAP,PRES_BONUS:PRES_BONUS,
 ensure:ensurePP,nodeCount:nodeCount,topOfficials:function(s0,max){var s1=s0||STATE();var pp=ensurePP(s1);return pp?topOfficials(s1,pp,max||2):[];},
 triggerInvestigation:triggerInvestigation,checkExposure:triggerInvestigation,resolveInvestigation:resolveInvestigation,
 dailyTick:dailyTickB221,voteBonus:voteBonus,panelHtml:panelHtml,
 state:function(s0){return ensurePP(s0||STATE());},
 invOf:function(s0){var pp=ensurePP(s0||STATE());return (pp&&pp.inv)?JSON.parse(JSON.stringify(pp.inv)):null;},
 invLogOf:function(s0){var pp=ensurePP(s0||STATE());return pp?pp.invLog.slice():[];},
 exposure:function(s0){var pp=ensurePP(s0||STATE());return pp?pp.exposure:0;},
 hasCore:function(){return !!CORE;},
 _t:{activeOffice:activeOffice,nodeLoyalty:nodeLoyalty,nodeViewLite:nodeViewLite,invBannerHtml:invBannerHtml,pagedPanelHtml:pagedPanelHtml,collapseCoreHtml:collapseCoreHtml}
};
root.RW_PROXY_POL_B221=API;
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
