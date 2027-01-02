/* [B319] 🏛️ 공공기관 보기 수정 · 비상장↔상장(IPO/공개매수 자진 상폐) · 임원 이상 심복 「회사 업무 명령」 — RW_CORP_ACTIONS_B319 b319-1.0.0
 * 사용자 지시(2027-01-02):
 *   1) "여기서 한국전력공사 보기 하면 뭐 이상한 데로 넘어가. 이거 한번 확인해 봐."  → 심화 16곳 포함 전 공공기관 354곳 '보기' 경로 수정 + 기관 상세 카드
 *   2) "상장도 할 수 있게 하고. 그리고 상장된 회사를 비상장으로도 바꾸게 … 조건이 시장에 있는 주식을 다 끌어와야 되는 거고."
 *      → 비상장 → 상장(IPO: 대표이사/CEO 또는 실질·완전 장악) · 상장 → 유통주식 공개매수 → 자진 상폐(비상장 전환 · 지배권 100%)
 *   3) "임원 이상의 자리에 차고 있을 경우의 심복이 그 회사 일에 대해서 명령을 할 수 있는 그런 구조" → [📋 회사 업무 명령] 5종
 *
 * ── 구성 (독립 모듈 · 기존 모듈 0줄 수정 · app.js 훅 2곳 + index.html 스크립트 1줄) ─────────────────────────────
 *  A. 공공기관 보기(B319-1) — app.js lcOpenEntityAct(kind org|puborg) → RW_CORP_ACTIONS_B319.openPubOrg(s,id)
 *      · 기존: `_pboO.deep`(심화 16곳) 제외 + RW_PUBORGS.open() 이 비공공기관 재직자를 false 로 거절 → 일반 채용(job) 디렉터리로 튕김
 *      · 수정: ① RW_PUBORGS.open(id) 성공 시 그대로 ② 고용 중(비공공기관)이면 탐색 모드로 커리어 → 🏛️ 공공기관 서브탭 열고
 *              UI.openSections('career:puborgs|b319orgcard' · 'career:puborgs|pbodir') 열기 + 기관명 검색 고정 + 기관 상세 카드
 *      · RW_PUBORGS.screenHtml 래핑 — 검색어가 기관명과 정확히 같으면(보기 클릭 포함) 맨 위에 「기관 상세 카드」: 유형·분야·소관부처·본사·등급·초봉·채용방식 ·
 *        직급 사다리(심화 16곳은 실제 직급표 · 나머지는 공통 7직급) · 내 라인 소속 명단 · 장악 단계 · [입사 지원]/[전보] (기존 pboAct 재사용)
 *  B. 회사 업무 명령(B319-3) — RW_PROXY_POL.nodeDetailHtml 래핑(조직도 .oc314-detail · 직속 심복 상세 · 내 라인 상세 공통)
 *      · 대상: career.track 이 corp(기업 상무 Lv.6~ · 대표이사/CEO) 또는 pubcorp(공공기관 상임이사 Lv.6~ · 사장/기관장) 인 심복만 — 임원 미만은 블록 자체 0
 *      · 5종: 💰 배당 확대·자사주 매입(corp)/요금·수익 확대(pubcorp) · 📈 신사업 투자 집행 · ✂️ 구조조정·비용 절감 · 🤝 입찰·특채·감사 방어 지원 · 📊 상장(IPO)/자진 상폐
 *      · 직급 범위: 소규모(strut) 명령(구조조정·감사 방어)은 임원 이상 전원 · 중대 안건(배당·투자·상장/상폐)은 대표이사/CEO(공공: 사장/기관장)만
 *        + 오너가 기업(B310)은 잠금 유효 시 「오너가 신임도 70+ & 등기이사 과반(이사회 결의)」 통과 시에만 · 소유·경영 분리 기업은 등기이사 과반
 *      · 명령별 회사 단위 쿨다운(180/120/120/90일) · 모든 효과는 실제 상태(주식 메타 payoutRatio·treasuryShares·price·fin.quality·fin.opMargin·earningsMult·
 *        s.pce215 요금·경영평가·감사·노동·부채 · 라인 충성 · 노출도 · B310 오너가 신임도)만 변경 — p.cash (+) 0원(돈 복사 0)
 *  C. 상장(IPO) · 공개매수 · 자진 상폐(B319-2)
 *      · 상장: 비상장 기업에서 ① 플레이어가 대표이사/CEO ② 그 회사 심복이 대표이사/CEO(Lv.9 · 공공 제외) ③ 실질·완전 장악(substantial/full) 중 하나 +
 *              오너가 기업(B310)은 신임도 70+ & 이사회 과반 → 기업가치(실질 상태 반영: valueMult·주가)로 공모가 산정 → 신주 20% 유통 풀 생성
 *              (기존 지분율 보존: 오너가·심복 우호지분·기관 지분을 (1−20%) 로 비례 희석 · 심복 지분 n.stakes 도 같은 비율 희석) → s.customStocks + s.stocks 종목 등록
 *              (공모대금은 회사 현금 extraCash 로만 유입 · 플레이어는 주관·심사 수수료 2.5%(최소 3,000만×물가)만 지출 · 원장 기록) → 피드·뉴스·공시 이벤트
 *      · 공개매수: 상장기업 — 기관·소액주주 유통주식(+오너가 잠금 해제 시 오너가 지분) 전량을 현재가 ×1.20 프리미엄으로 공개매수(p.cash 정확 차감·원장)
 *              부족하면 부족 지분 %·필요 자금·보유 현금 정확 표시
 *      · 자진 상폐: 공개매수 후 내 지분 + 심복 우호지분 ≥ 95% → isListed=false · 거래정지·상장폐지 · 지배권 100%(companyStates.privateOwnerPct=1 ·
 *              cg310 playerOwnPct=1 · ownerPct 0 · unlocked) · 비상장 전환 피드·뉴스·공시 이벤트
 *  - 돈 복사 0: 플레이어 현금 변동은 IPO 수수료·공개매수 대금 (음수) 뿐. 수입 코드 0.
 *  - 로드 순서: engine-orgchart-ux-b314.js 다음 · app.js 앞 (index.html 스크립트 1줄).
 */
(function(root){
'use strict';
var VERSION='b319-1.0.0';
var DAY=1440, YEAR=365.2425*DAY;
var EXEC_MIN_LEVEL=6;                  /* 임원 이상 — corp 상무(6)·전무(7)·부사장(8)·대표이사(9) / pubcorp 상임이사(6)·부사장(7)·사장/기관장(8) */
var PUB_CEO_LEVEL=8;                   /* 공공기관 최고 직급 — 사장/기관장 */
var TRUST_MAJOR_MIN=70;                /* 오너가 기업 중대 안건 — 오너가 신임도 70+ (높음) */
var TRUST_DELIST_MIN=85;               /* 오너가 잠금 유효 시 자진 상폐 — 신임도 85+ */
var DELIST_THRESHOLD=0.95;             /* 자진 상폐 — 내 지분 + 우호지분 95% 이상 */
var TENDER_PREMIUM=0.20;               /* 공개매수 프리미엄 +20% */
var IPO_FLOAT_PCT=0.20;                /* 공모 신주 비율(상장 후 총주식의 20%) */
var IPO_FEE_PCT=0.025;                 /* 주관·심사 수수료 — 공모금액의 2.5% */
var IPO_FEE_MIN_BASE=30000000;         /* 최소 수수료 3,000만원 × 물가 */
var IPO_FEE_CD_DAYS=0;
var DIV_STEP=0.06, INVEST_MULT=1.05, CUT_MARGIN=0.015, SHIELD_EXP=2, SHIELD_DAYS=180;

/* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function GOV(){return root.RW_CORP_GOV310||null;}
function LC(){return root.RW_LINE_CAREER||null;}
function CTL(){return root.RW_LINE_CONTROL||null;}
function PBO(){return root.RW_PUBORGS||null;}
function PCE(){return root.RW_PCE215||null;}
function CORE(){return root.RW_PROXY_POL||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function APP(){return root.RW_APP||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function r2(v){return Math.round((+v||0)*100)/100;}
function r3(v){return Math.round((+v||0)*1000)/1000;}
function r4(v){return Math.round((+v||0)*10000)/10000;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k||'info');else if(SIM().pushFeed)SIM().pushFeed(s,t,k||'info');}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function recordCorpEvent(s,id,o){var sim=SIM();try{if(sim&&sim.recordCorpEvent)sim.recordCorpEvent(s,id,o);}catch(e){}}
function ledgerAdd(s,kind,label,amt,detail){var i=INT();try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail||[{k:kind,t:label,a:amt}]);else if(SIM().ledgerAdd)SIM().ledgerAdd(s,kind,label,amt,false,detail||[{k:kind,t:label,a:amt}]);}catch(e){}}
function fmtWon(v){var sim=SIM();try{if(sim&&sim.fmtWonX)return sim.fmtWonX(v);}catch(e){}return Math.round(+v||0).toLocaleString('ko-KR')+'원';}
function won(v){return Math.round(+v||0).toLocaleString('ko-KR')+'원';}
function priceIndexOf(s){var sim=SIM();try{if(sim&&sim.priceIndexOf)return +sim.priceIndexOf(s)||1;}catch(e){}return 1;}
function priceOf(s,v){var sim=SIM();try{if(sim&&sim.priceOf)return sim.priceOf(s,v);}catch(e){}return Math.round(v*priceIndexOf(s));}
function pct1(x){return (Math.round((+x||0)*1000)/10).toFixed(1)+'%';}
function pct2(x){return (Math.round((+x||0)*10000)/100).toFixed(2)+'%';}
function nowOf(s){return (s&&s.clock)||0;}
function playerCash(s){return (s&&s.player&&s.player.cash)||0;}
function payCash(s,amt,kind,label,detail){
  amt=Math.round(+amt||0); if(!(amt>0))return 0;
  var p=s.player; if(!p)return -1; if((p.cash||0)<amt)return -1;
  p.cash=(p.cash||0)-amt; if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+amt;
  ledgerAdd(s,kind||'투자',label||'',-amt,detail||[{k:kind||'투자',t:label||'',a:-amt}]);
  return amt;
}
function addExposure(s,add){
  try{var pp=s&&s.proxyPol;if(pp){pp.exposure=clamp(r1((pp.exposure||0)+(+add||0)),0,100);return pp.exposure;}}catch(e){}
  return 0;
}
function exposureOf(s){try{return +((s&&s.proxyPol&&s.proxyPol.exposure)||0);}catch(e){return 0;}}
function toast(msg){try{var a=APP();if(a&&a.toast){a.toast(msg);return;}}catch(e){}try{var i=INT();if(i.toast)i.toast(msg);}catch(e2){}}

/* ─────────────────────────── 상태 (s.b319 · 구세이브 자동 초기화) ─────────────────────────── */
function ensureState(s){
  if(!s)return null;
  if(!s.b319||typeof s.b319!=='object')s.b319={v:1};
  var st=s.b319; st.v=1;
  if(!st.cd||typeof st.cd!=='object')st.cd={};
  if(!st.corps||typeof st.corps!=='object')st.corps={};
  if(!st.org||typeof st.org!=='object')st.org={};
  if(!st.stats||typeof st.stats!=='object')st.stats={};
  var ks=['cmdDiv','cmdInvest','cmdCut','cmdShield','cmdBlocked','ipo','tender','delist'];
  for(var i=0;i<ks.length;i++)if(typeof st.stats[ks[i]]!=='number'||!isFinite(st.stats[ks[i]]))st.stats[ks[i]]=0;
  return st;
}
function corpSt(s,id){var st=ensureState(s);if(!st)return null;var k=String(id);if(!st.corps[k]||typeof st.corps[k]!=='object')st.corps[k]={};return st.corps[k];}
function orgSt(s,id){var st=ensureState(s);if(!st)return null;var k=String(id);if(!st.org[k]||typeof st.org[k]!=='object')st.org[k]={};return st.org[k];}
function cdMap(s,id){var st=ensureState(s);var k=String(id);if(!st.cd[k]||typeof st.cd[k]!=='object')st.cd[k]={};return st.cd[k];}
function cdLeftOf(s,id,cmdId){var c=cdMap(s,id);var until=+c[cmdId]||0;return Math.max(0,Math.ceil((until-nowOf(s))/DAY));}

/* ═══════════════════════════ A. 공공기관 보기 (B319-1) ═══════════════════════════ */
var FOCUS={id:null, at:-1};
function normQ(q){return String(q==null?'':q).replace(/\s+/g,'').toLowerCase();}
function pubOrgByExactName(q){
  var P=PBO(); if(!P||typeof P.list!=='function')return null;
  var qq=normQ(q); if(!qq)return null;
  var arr=null; try{arr=P.list();}catch(e){arr=null;} if(!arr)return null;
  for(var i=0;i<arr.length;i++){if(arr[i]&&normQ(arr[i].name)===qq)return arr[i];}
  return null;
}
function pubOrgLadder(org){
  var L=root.RW_LIFE||null; var out=[]; if(!L||!org)return out;
  var jd=null; try{jd=L.JOB_MAP&&L.JOB_MAP[org.jobId||org.id];}catch(e){jd=null;}
  var ranks=null;
  try{
    if(jd&&jd.ladder&&L.PUBLIC_LADDERS&&L.PUBLIC_LADDERS[jd.ladder]&&L.PUBLIC_LADDERS[jd.ladder].ranks)ranks=L.PUBLIC_LADDERS[jd.ladder].ranks;
    else if(jd&&jd.ranks&&jd.ranks.length)ranks=jd.ranks;
  }catch(e2){ranks=null;}
  if(!ranks||!ranks.length)return out;
  for(var i=0;i<ranks.length;i++){var r=ranks[i]||{};out.push({name:r.name||('Lv.'+(i+1)),salary:+r.salary||0});}
  return out;
}
function pubOrgCardHtml(s,p,org){
  try{
    if(!org)return '';
    var P=PBO(); var nm=esc(org.name);
    var ladd=pubOrgLadder(org);
    var line=[]; try{if(P&&P.nodesAtPubOrg)line=P.nodesAtPubOrg(s,org.id)||[];}catch(e){line=[];}
    var stg='none',stgLabel='미장악',stgBadge='미장악'; try{var CT=CTL();if(CT&&CT.controlAt){var ct=CT.controlAt(s,'pubcorp',org.id,null);if(ct&&ct.stage){stg=ct.stage;stgLabel=(ct.label||ct.name||stg);stgBadge=(CT.STAGES&&CT.STAGES[stg]&&CT.STAGES[stg].badge)||stgBadge;}}}catch(eC){}
    var emp=!!(p&&p.job);
    var same=emp&&p.job.id===org.jobId;
    var pubEmp=emp&&P&&P.isPubOrgJob?!!P.isPubOrgJob(p.job.id):false;
    var btn='';
    if(same){btn='<span class="tag good">재직 중</span>';}
    else if(emp){
      if(pubEmp)btn='<button type="button" class="btn" data-a="pboAct" data-k="transfer" data-org="'+esc(org.id)+'">전보</button>';
      else btn='<button type="button" class="btn" disabled>재직 중</button>';
    }else{
      var chk={ok:false,reasons:['확인 불가']}; try{if(SIM().checkJobReq)chk=SIM().checkJobReq(org.jobId)||chk;}catch(eQ){}
      btn='<button type="button" class="btn'+(chk.ok?' primary':'')+'" data-a="pboAct" data-k="apply" data-org="'+esc(org.id)+'" '+(chk.ok?'':'disabled title="'+esc((chk.reasons||[]).join(', ')||'조건 미달')+'"')+'>'+(chk.ok?'입사 지원':'조건 미달')+'</button>'+(chk.ok?'':'<div class="b319-org-why">미달: '+esc((chk.reasons||[]).slice(0,3).join(', '))+'</div>');
    }
    var h='<div class="card b319-org" id="b319-org-card" data-sec-key="b319-org-card" data-b319-org="'+esc(org.id)+'" data-sec-title="🏛️ '+nm+' 기관 정보" data-sec-sum="'+esc(org.type+' · '+org.field+' · '+org.ministry+' · 본사 '+org.hq)+'">';
    h+='<div class="b319-org-h"><span class="b319-org-t">🏛️ '+nm+'</span><span class="pbo-tag">'+esc(org.type)+'</span><span class="pbo-tag">'+esc(org.field)+'</span>'+(org.deep?'<span class="pbo-tag" style="color:#86efac">심화 직군</span>':'')+'<span class="pbo-tag">'+(org.ncs?'NCS 공채':'자체 채용')+'</span></div>';
    h+='<div class="b319-org-kv">소관부처 <b>'+esc(org.ministry)+'</b> · 본사 <b>'+esc(org.hq)+'</b> · <b>'+esc(org.grade)+'등급</b> · 월 초봉 <b>'+fmtWon(org.entry)+'</b> (연 '+fmtWon((+org.entry||0)*12)+')</div>';
    if(ladd.length){
      h+='<div class="b319-org-kv"><b>직급 사다리</b> ('+ladd.length+'단계) <span class="b319-org-lad">';
      for(var i=0;i<ladd.length;i++){
        h+='<span class="b319-org-rk">'+esc(ladd[i].name)+(ladd[i].salary>0?' <i>'+fmtWon(ladd[i].salary)+'</i>':'')+'</span>';
        if(i<ladd.length-1)h+='<span class="b319-org-ar">→</span>';
      }
      h+='</span></div>';
    }
    h+='<div class="b319-org-kv">👥 내 라인 소속 <b>'+line.length+'명</b>'+(line.length?' — '+esc(line.slice(0,5).map(function(x){return x.name+'(Lv.'+x.level+')';}).join(', '))+(line.length>5?' 외 '+(line.length-5)+'명':'') : '')+' · 장악 <b>'+esc(stgBadge)+'</b></div>';
    h+='<div class="b319-org-act">'+btn+'<button type="button" class="btn" data-a="pboAct" data-k="linePick" data-uid="__none__" style="display:none">내 라인 취업</button></div>';
    h+='</div>';
    return h;
  }catch(e){return '';}
}
/* 커리어 → 🏛️ 공공기관 서브탭에서 해당 기관(심화 16곳 포함 354곳)을 정확히 연다 — 고용 상태 무관 */
function openPubOrg(s,id){
  var sim=SIM(); s=s||(sim&&sim.state);
  var P=PBO(); if(!P||typeof P.byId!=='function')return false;
  id=String(id==null?'':id);
  var org=null; try{org=P.byId(id);}catch(e){org=null;}
  if(!org)return false;
  FOCUS.id=org.id; FOCUS.at=nowOf(s);
  /* 1) 기존 B279 open() — 재직 중이 아니거나 공공기관 재직자면 그대로 성공(접힘·검색·스크롤 포함) */
  var opened=false; try{opened=!!P.open(id);}catch(e1){opened=false;}
  if(opened)return true;
  /* 2) 일반 기업 등에 재직 중 → 탐색 모드로 공공기관 서브탭 열기 (기존 open() 은 이 경우 false 를 돌려줘 일반 채용으로 튕겼다) */
  var A=APP(); if(!A||!A.UI)return false;
  try{if(P.act){P.act('pboAct',{dataset:{k:'setType',val:'all'}});P.act('pboAct',{dataset:{k:'setField',val:'all'}});}}catch(e2){}
  try{if(P.onInput)P.onInput({dataset:{sf:'pboQ'},value:org.name});}catch(e3){}
  var u=A.UI; u.tab='career'; u.sub=u.sub||{}; u.sub.career='puborgs';
  try{u.careerExploreB156=true;}catch(e4){}
  try{
    if(!(u.openSections instanceof Map))u.openSections=new Map();
    u.openSections.set('career:puborgs|b319orgcard',true);
    u.openSections.set('career:puborgs|pbodir',true);
  }catch(e5){}
  try{A.renderScreen();}catch(e6){}
  try{if(A.updateHUD)A.updateHUD();}catch(e7){}
  try{setTimeout(function(){try{var el=document.getElementById('b319-org-card')||document.getElementById('pbo-dir');if(el&&el.scrollIntoView)el.scrollIntoView({block:'start'});}catch(e8){}},60);}catch(e9){}
  return true;
}
function wrapPubOrgScreen(){
  var P=PBO(); if(!P||P.__b319s||typeof P.screenHtml!=='function')return;
  try{Object.defineProperty(P,'__b319s',{value:true,enumerable:false});}catch(e){P.__b319s=true;}
  var orig=P.screenHtml;
  P.screenHtml=function(s,p){
    var h=''; try{h=orig.apply(P,arguments)||'';}catch(e){h='';}
    try{
      var st=null; try{st=P.uiState?P.uiState():null;}catch(e0){st=null;}
      var q=st&&st.q!=null?st.q:'';
      var org=null;
      if(FOCUS.id){var fo=P.byId?P.byId(FOCUS.id):null;if(fo&&normQ(fo.name)===normQ(q))org=fo;}
      if(!org&&q)org=pubOrgByExactName(q);
      if(org){var card=pubOrgCardHtml(s,p,org);if(card)h=card+h;}
    }catch(e2){}
    return h;
  };
}

/* ═══════════════════════════ B. 심복 「회사 업무 명령」 (B319-3) ═══════════════════════════ */
var ST={open:{}};
function govClass(id){var G=GOV();try{return G&&G.classOf?G.classOf(String(id)):null;}catch(e){return null;}}
function companyOf(s,id){var sim=SIM();try{return sim&&sim.companyOf?sim.companyOf(s,String(id)):null;}catch(e){return null;}}
function corpIdFromCareer(c){
  try{var G=GOV();if(G&&G.corpIdOfCareer){var id=G.corpIdOfCareer(c);if(id)return String(id);}}catch(e){}
  var v=c&&(c.corpId||c.entity); return v?String(v):'';
}
function execInfo(s,node){
  if(!s||!node||!node.career)return null;
  var c=node.career; var track=c.track;
  if(track!=='corp'&&track!=='pubcorp')return null;
  var lv=Math.floor(+c.level||0);
  if(lv<EXEC_MIN_LEVEL)return null;
  var rk=''; try{var LCm=LC();rk=(LCm&&LCm.rankNameOf)?(LCm.rankNameOf(c)||''):'';}catch(e){rk='';}
  if(track==='corp'){
    var id=corpIdFromCareer(c); if(!id)return null;
    var co=companyOf(s,id);
    var ceoLv=(co&&co.ceoRankIdx)?+co.ceoRankIdx:9;
    var nm2=(co&&co.name)||c.corpName||(govClass(id)&&govClass(id).name)||id;
    return {uid:node.uid,name:nm2,track:'corp',companyId:id,icon:'🏢',level:lv,rank:rk,ceoLevel:ceoLv,isCeo:lv>=ceoLv,majorLevel:ceoLv};
  }
  var oid=String(c.corpId||c.entity||''); if(!oid)return null;
  var org=null; try{org=PBO()&&PBO().byId?PBO().byId(oid):null;}catch(e2){org=null;}
  var nm=(org&&org.name)||c.corpName||oid;
  return {uid:node.uid,name:nm,track:'pubcorp',companyId:oid,icon:'🏛️',level:lv,rank:rk,ceoLevel:PUB_CEO_LEVEL,isCeo:lv>=PUB_CEO_LEVEL,majorLevel:PUB_CEO_LEVEL};
}
function cmdDefs(track){
  var pub=track==='pubcorp';
  return [
    {id:'div',stat:'cmdDiv',major:true,cd:180,label:pub?'💰 요금 · 수익 확대':'💰 배당 확대 · 자사주 매입',desc:pub?'요금지수 +0.02 · 경영평가 +1 · 노출도 +1.5':'배당성향 +6%p · 자사주 1% 취득 · 주가 +2% · 오너가 신임도 +2'},
    {id:'invest',stat:'cmdInvest',major:true,cd:120,label:'📈 신사업 투자 집행',desc:pub?'신사업 투자 지수 ↑ · 경영평가 +1':'매출 ×1.05 · 이익 ×1.03 · 기업가치↑ · 오너가 신임도 +2'},
    {id:'cut',stat:'cmdCut',major:false,cd:120,label:'✂️ 구조조정 · 비용 절감',desc:pub?'인력·부채 축소 · 경영평가 +1 · 직원 충성 −2 · 노출도 +1':'영업이익률 +1.5%p · 직원 충성 −2 · 노출도 +0.5'},
    {id:'shield',stat:'cmdShield',major:false,cd:90,label:pub?'🤝 입찰 · 감사 방어 지원':'🤝 입찰 · 특채 · 감사 방어 지원',desc:pub?'감사 지적 −1 · 노출도 −2 · 직원 충성 +1':'노출도 −2 · 관리종목 방어 · 직원 충성 +1'},
    {id:'listing',stat:'ipo',major:true,cd:0,label:'📊 상장(IPO) · 자진 상폐(공개매수) 추진',desc:'비상장 → 상장(공모) / 상장 → 유통주식 공개매수 → 자진 상폐'}
  ];
}
function cmdDefOf(track,cmdId){var a=cmdDefs(track);for(var i=0;i<a.length;i++)if(a[i].id===cmdId)return a[i];return null;}
/* 오너가 신임도 · 이사회 표결 게이트 (B310 연동) */
function gateFor(s,info){
  if(info.track!=='corp')return {ok:false,why:'사장/기관장(Lv.'+PUB_CEO_LEVEL+')만 지시할 수 있습니다'};
  var id=info.companyId; var G=GOV(); var cls=govClass(id);
  if(!G||!cls)return {ok:true};
  var isOwner=cls.type==='owner';
  var bd=null; try{bd=G.boardOf(s,id);}catch(e){bd=null;}
  var gated=false; try{gated=!!G.gateActive(s,id);}catch(e2){gated=false;}
  if(gated){
    var tr=Math.round(G.trustOf(s,id));
    var okT=(tr>=TRUST_MAJOR_MIN)&&!!(bd&&bd.majority);
    return {ok:okT,gated:true,trust:tr,board:bd,why:'오너가 신임도 '+tr+'/'+TRUST_MAJOR_MIN+' · 이사회 과반(등기이사 '+(bd?bd.myDirCount:0)+'/'+(bd?bd.need:0)+'석) 필요'};
  }
  if(!isOwner){
    var okD=!!(bd&&bd.majority);
    return {ok:okD,gated:false,board:bd,why:'이사회 과반 필요 — 등기이사 '+(bd?bd.myDirCount:0)+'/'+(bd?bd.need:0)+'석'};
  }
  return {ok:true,gated:false,board:bd};
}
function cmdState(s,node,cmdId,gatePre,infoPre){
  var info=infoPre||execInfo(s,node); if(!info)return {ok:false,why:'임원 이상 심복만 회사 업무를 명령할 수 있습니다'};
  if(cmdId==='listing'){
    if(info.track!=='corp')return {ok:false,why:'공공기관 — 상장·상폐 대상이 아닙니다'};
    return {ok:true};
  }
  var def=cmdDefOf(info.track,cmdId); if(!def)return {ok:false,why:'알 수 없는 명령입니다'};
  if(def.major&&!info.isCeo){var g=gatePre||gateFor(s,info);if(!g.ok)return {ok:false,why:g.why,gate:g};}
  var cd=cdLeftOf(s,info.companyId,cmdId);
  if(cd>0)return {ok:false,why:'쿨다운 D-'+cd+'일',cd:cd};
  return {ok:true};
}
function corpNodesAt(s,id){
  var out=[]; try{var pp=s.proxyPol;if(pp&&pp.nodes){for(var uid in pp.nodes){var n=pp.nodes[uid];if(!n||!n.career)continue;if(n.career.track!==('corp'))continue;if(corpIdFromCareer(n.career)!==String(id))continue;out.push(n);}}}catch(e){}
  return out;
}
function pubNodesAt(s,id){
  var out=[]; try{var P=PBO();if(P&&P.nodesAtPubOrg){var a=P.nodesAtPubOrg(s,id)||[];for(var i=0;i<a.length;i++){var n=s.proxyPol.nodes[a[i].uid];if(n)out.push(n);}}}catch(e){}
  return out;
}
function bumpLoyalty(s,list,delta){
  var n=0; for(var i=0;i<list.length;i++){var nd=list[i];if(!nd)continue;var b=+nd.loyalty||0;nd.loyalty=clamp(b+delta,0,100);if(nd.loyalty!==b)n++;}
  return n;
}
function pceState(s){var P=PCE();if(!P)return null;try{if(P.ensure)return P.ensure(s);}catch(e){}try{return s.pce215||null;}catch(e2){}return null;}
function pceOrgOf(s,id){
  var oid=String(id||'');
  if(['kepco','kwater','kogas','knoc'].indexOf(oid)<0)return null;
  var st=pceState(s); if(!st||!st[oid])return null; return st[oid];
}
/* ─── 명령 실행 ─── */
function runCmd(s,uid,cmdId){
  var pp=s&&s.proxyPol; var node=pp&&pp.nodes&&pp.nodes[uid];
  var info=execInfo(s,node); if(!info)return fail('🔒 임원 이상 심복만 회사 업무를 명령할 수 있습니다');
  var cs=cmdState(s,node,cmdId); if(!cs.ok)return fail('🔒 '+(cs.why||'명령할 수 없습니다'));
  var out=null;
  try{
    if(cmdId==='div')out=(info.track==='pubcorp')?cmdPubDiv(s,info):cmdCorpDiv(s,info);
    else if(cmdId==='invest')out=(info.track==='pubcorp')?cmdPubInvest(s,info):cmdCorpInvest(s,info);
    else if(cmdId==='cut')out=(info.track==='pubcorp')?cmdPubCut(s,info):cmdCorpCut(s,info);
    else if(cmdId==='shield')out=(info.track==='pubcorp')?cmdPubShield(s,info):cmdCorpShield(s,info);
    else return fail('알 수 없는 명령입니다');
  }catch(e){return fail('명령 처리 오류: '+((e&&e.message)||e));}
  if(!out||out.ok===false)return out||fail('명령을 실행할 수 없습니다');
  var def=cmdDefOf(info.track,cmdId); var st=ensureState(s);
  if(def&&def.cd>0){var c=cdMap(s,info.companyId);c[cmdId]=nowOf(s)+def.cd*DAY;}
  if(def&&st.stats[def.stat]!=null)st.stats[def.stat]++;
  pushFeed(s,out.feed||out.msg,'good');
  return ok({msg:out.msg,cmd:cmdId,companyId:info.companyId,effect:out.effect||null});
}
function cmdCorpDiv(s,info){
  var id=info.companyId; var co=companyOf(s,id); if(!co)return fail('기업 정보를 찾을 수 없습니다');
  if(!co.isListed||!co.stockId)return fail('비상장 기업 — 배당·자사주는 상장 후 가능합니다 (먼저 📊 상장(IPO) 추진)');
  var S=co.stockId; var m=s.stocks&&s.stocks[S]; if(!m||m.delisted)return fail('상장 종목을 찾을 수 없습니다');
  var before=Math.round((+m.payoutRatio||0)*100);
  m.payoutRatio=Math.min(0.8,r3((+m.payoutRatio||0)+DIV_STEP)); m.payoutTouched=true;
  try{var sim=SIM();var fq=sim.normDivFreq(m.dividendFreq||(m.fin&&m.fin.freq));if(m.payoutRatio>0&&(!fq||fq==='none'))fq='annual';m.dividendFreq=fq;if(m.dividendFreq==='none')m.dividendFreq='annual';if(m.payoutRatio>0&&!(m.nextDivAt>0))m.nextDivAt=sim.nextDivPayClock(nowOf(s),m.dividendFreq);}catch(e){}
  var after=Math.round((+m.payoutRatio||0)*100);
  var addT=0; var capT=Math.round((m.shares||0)*0.05);
  if((m.treasuryShares||0)<capT){addT=Math.min(Math.round((m.shares||0)*0.01),capT-(m.treasuryShares||0));m.treasuryShares=(m.treasuryShares||0)+addT;m.lastTreasuryBuyAt=nowOf(s);}
  m.price=r2((+m.price||0)*1.02);
  var trUp=0; try{if(govClass(id)&&govClass(id).type==='owner')trUp=GOV().addTrust(s,id,2,'배당 확대·자사주 매입')||0;}catch(e2){}
  var st=corpSt(s,id); st.divN=(st.divN||0)+1; st.lastDivAt=nowOf(s);
  var msg='💰 [회사 명령] '+co.name+' 배당 확대·자사주 매입 — 배당성향 '+before+'%→'+after+'% · 자사주 +'+addT.toLocaleString('ko-KR')+'주('+pct1(addT/Math.max(1,m.shares||1))+') · 주가 +2%'+(trUp?' · 오너가 신임도 +'+trUp:'');
  return ok({msg:msg,feed:msg,effect:{payout:after,treasuryAdd:addT,trust:trUp}});
}
function cmdCorpInvest(s,info){
  var id=info.companyId; var co=companyOf(s,id); if(!co)return fail('기업 정보를 찾을 수 없습니다');
  var st=corpSt(s,id); st.investN=(st.investN||0)+1; st.lastInvestAt=nowOf(s);
  var mult=INVEST_MULT; var note=[];
  if(co.isListed&&co.stockId&&s.stocks&&s.stocks[co.stockId]){
    var m=s.stocks[co.stockId];
    if(m.fin){m.fin.quality=clamp(r3((+m.fin.quality||1)*mult),0.5,2.0);}
    m.earningsMult=clamp(r3((+m.earningsMult||1)*1.03),0.3,2.5);
    note.push('매출 ×'+mult+' · 이익 ×1.03');
  }else{
    note.push('기업가치 ×'+(st.valueMult=(st.valueMult||1)*mult).toFixed(2));
  }
  var trUp=0; try{if(govClass(id)&&govClass(id).type==='owner')trUp=GOV().addTrust(s,id,2,'신사업 투자 집행')||0;}catch(e2){}
  if(trUp)note.push('오너가 신임도 +'+trUp);
  var msg='📈 [회사 명령] '+co.name+' 신사업 투자 집행 — '+note.join(' · ');
  return ok({msg:msg,feed:msg,effect:{valueMult:st.valueMult||1,trust:trUp}});
}
function cmdCorpCut(s,info){
  var id=info.companyId; var co=companyOf(s,id); if(!co)return fail('기업 정보를 찾을 수 없습니다');
  var st=corpSt(s,id); st.cutN=(st.cutN||0)+1; st.lastCutAt=nowOf(s);
  var note=[];
  if(co.isListed&&co.stockId&&s.stocks&&s.stocks[co.stockId]){
    var m=s.stocks[co.stockId];
    if(m.fin){m.fin.opMargin=clamp(r3((+m.fin.opMargin||0.1)+CUT_MARGIN),0.02,0.45);}
    note.push('영업이익률 +'+(CUT_MARGIN*100).toFixed(1)+'%p');
  }else{
    st.marginMult=r3((st.marginMult||1)*1.04); note.push('영업이익률 ×'+st.marginMult);
  }
  var cutN=bumpLoyalty(s,corpNodesAt(s,id),-2);
  addExposure(s,0.5);
  var trUp=0; try{if(govClass(id)&&govClass(id).type==='owner')trUp=GOV().addTrust(s,id,1,'구조조정·비용 절감')||0;}catch(e2){}
  note.push('직원 충성 −2('+cutN+'명) · 노출도 +0.5'+(trUp?' · 오너가 신임도 +'+trUp:''));
  var msg='✂️ [회사 명령] '+co.name+' 구조조정·비용 절감 — '+note.join(' · ');
  return ok({msg:msg,feed:msg,effect:{loyaltyHit:cutN,exposure:exposureOf(s)}});
}
function cmdCorpShield(s,info){
  var id=info.companyId; var co=companyOf(s,id); if(!co)return fail('기업 정보를 찾을 수 없습니다');
  var st=corpSt(s,id); st.shieldN=(st.shieldN||0)+1; st.shieldUntil=nowOf(s)+SHIELD_DAYS*DAY;
  addExposure(s,-SHIELD_EXP);
  var note=['노출도 −'+SHIELD_EXP+' ('+exposureOf(s)+')'];
  if(co.isListed&&co.stockId&&s.stocks&&s.stocks[co.stockId]&&s.stocks[co.stockId].govWatch){s.stocks[co.stockId].govWatch=null;note.push('관리종목 지정 방어');}
  var up=bumpLoyalty(s,corpNodesAt(s,id),1); if(up)note.push('직원 충성 +1');
  var trUp=0; try{if(govClass(id)&&govClass(id).type==='owner')trUp=GOV().addTrust(s,id,2,'입찰·특채·감사 방어 지원')||0;}catch(e2){}
  if(trUp)note.push('오너가 신임도 +'+trUp);
  var msg='🤝 [회사 명령] '+co.name+' 입찰·특채·감사 방어 지원 — '+note.join(' · ');
  return ok({msg:msg,feed:msg,effect:{exposure:exposureOf(s)}});
}
/* 공공기관 — 요금·수익 / 투자 / 구조조정 / 감사 방어 (s.pce215 실연동 · 그 외 기관은 s.b319.org 지수) */
function cmdPubDiv(s,info){
  var id=info.companyId; var o=pceOrgOf(s,id); var note=[];
  var st=orgSt(s,id); st.tariffN=(st.tariffN||0)+1;
  if(o&&typeof o.tariff==='number'){
    var lim={'kepco':[0.85,1.35],'kwater':[0.80,1.35],'kogas':[0.80,1.35],'knoc':[0.80,1.35]}[id]||[0.80,1.35];
    var b=o.tariff; o.tariff=clamp(r2(o.tariff+0.02),lim[0],lim[1]);
    o.score=clamp(r1((+o.score||60)+1),0,100);
    note.push('요금지수 '+b.toFixed(2)+'→'+o.tariff.toFixed(2)+' · 경영평가 점수 +1');
  }else{st.fund=(st.fund||0)+1;note.push('기관 수입 기반 +1');}
  addExposure(s,1.5);
  note.push('노출도 +1.5 ('+exposureOf(s)+')');
  var msg='💰 [회사 명령] '+info.name+' 요금·수익 확대 — '+note.join(' · ');
  return ok({msg:msg,feed:msg,effect:{exposure:exposureOf(s)}});
}
function cmdPubInvest(s,info){
  var id=info.companyId; var o=pceOrgOf(s,id); var note=[];
  var st=orgSt(s,id); st.investN=(st.investN||0)+1;
  if(o){
    if(id==='kepco'&&typeof o.renew==='number'){o.renew=clamp(r1(o.renew+3),0,60);note.push('신재생에너지 투자 +3 ('+o.renew+')');}
    else if(id==='kwater'&&typeof o.hydro==='number'){o.hydro=clamp(r1(o.hydro+2),0,40);note.push('수력·수자원 투자 +2 ('+o.hydro+')');}
    else if(id==='kogas'&&typeof o.lngDays==='number'){o.lngDays=clamp(r1(o.lngDays+1),0,40);note.push('LNG 비축 +1일 ('+o.lngDays+'일)');}
    else if(id==='knoc'&&typeof o.explore==='number'){o.explore=clamp(r1(o.explore+3),0,100);note.push('유전 탐사 지수 +3 ('+o.explore+')');}
    o.score=clamp(r1((+o.score||60)+1),0,100); note.push('경영평가 점수 +1');
  }else{st.invest=(st.invest||0)+1;note.push('신사업 투자 지수 +1');}
  var msg='📈 [회사 명령] '+info.name+' 신사업 투자 집행 — '+note.join(' · ');
  return ok({msg:msg,feed:msg,effect:null});
}
function cmdPubCut(s,info){
  var id=info.companyId; var o=pceOrgOf(s,id); var note=[];
  var st=orgSt(s,id); st.cutN=(st.cutN||0)+1;
  if(o){
    if(typeof o.labor==='number'){o.labor=clamp(r1(o.labor-2),0,100);note.push('노동 지수 −2 ('+o.labor+')');}
    if(typeof o.debt==='number'){o.debt=clamp(r1(o.debt-0.15),0,30);note.push('부채 −0.15조 ('+o.debt+'조)');}
    o.score=clamp(r1((+o.score||60)+1),0,100); note.push('경영평가 점수 +1');
  }else{st.cut=(st.cut||0)+1;note.push('비용 절감 지수 +1');}
  var hit=bumpLoyalty(s,pubNodesAt(s,id),-2);
  addExposure(s,1);
  note.push('직원 충성 −2('+hit+'명) · 노출도 +1 ('+exposureOf(s)+')');
  var msg='✂️ [회사 명령] '+info.name+' 구조조정·비용 절감 — '+note.join(' · ');
  return ok({msg:msg,feed:msg,effect:{loyaltyHit:hit,exposure:exposureOf(s)}});
}
function cmdPubShield(s,info){
  var id=info.companyId; var o=pceOrgOf(s,id); var note=[];
  var st=orgSt(s,id); st.shieldN=(st.shieldN||0)+1; st.shieldUntil=nowOf(s)+SHIELD_DAYS*DAY;
  if(o&&typeof o.audit==='number'){var b=o.audit;o.audit=clamp(r1(o.audit-1),0,100);note.push('감사 지적 '+b+'→'+o.audit);}
  else{st.shield=(st.shield||0)+1;note.push('감사 방어 지수 +1');}
  addExposure(s,-SHIELD_EXP);
  var up=bumpLoyalty(s,pubNodesAt(s,id),1);
  note.push('노출도 −'+SHIELD_EXP+' ('+exposureOf(s)+')'+(up?' · 직원 충성 +1':''));
  var msg='🤝 [회사 명령] '+info.name+' 입찰·감사 방어 지원 — '+note.join(' · ');
  return ok({msg:msg,feed:msg,effect:{exposure:exposureOf(s)}});
}

function cmdPanelHtml(s,info){
  var node=s.proxyPol.nodes[info.uid]; if(!node)return '';
  var defs=cmdDefs(info.track);
  var gatePre=null; try{if(!info.isCeo)gatePre=gateFor(s,info);}catch(eG){gatePre=null;}
  var h='<div class="b319-panel">';
  h+='<div class="b319-ph">📋 회사 업무 명령 — '+esc(info.name)+' · '+esc(info.rank||'')+' Lv.'+info.level+(info.isCeo?' <span class="tag good">대표권 · 전면 명령</span>':' <span class="tag">임원 · 범위 제한</span>')+'</div>';
  h+='<div class="b319-pn">임원 이상 심복만 회사 업무를 지시할 수 있습니다 · 중대 안건은 '+(info.track==='corp'?'대표이사/CEO 또는 오너가 신임도 '+TRUST_MAJOR_MIN+'+·이사회 과반':'사장/기관장')+' · 명령별 회사 쿨다운</div>';
  for(var i=0;i<defs.length;i++){
    var def=defs[i];
    if(def.id==='listing')continue;
    var cs=cmdState(s,node,def.id,gatePre,info);
    h+='<div class="b319-row'+(cs.ok?'':' off')+'" data-b319-row="'+def.id+'">';
    h+='<button type="button" class="chip sm b319-cmd-btn" data-a="pxAct" data-k="b319Exec" data-uid="'+esc(info.uid)+'" data-cmd="'+def.id+'" '+(cs.ok?'':'disabled')+' title="'+esc(def.desc)+'">'+def.label+'</button>';
    h+='<span class="b319-s">'+(cs.ok?esc(def.desc):esc(cs.why||'조건 미달'))+'</span></div>';
  }
  h+=listingBlockHtml(s,info);
  h+='</div>';
  return h;
}

/* ═══════════════════════════ C. 상장(IPO) · 공개매수 · 자진 상폐 (B319-2) ═══════════════════════════ */
var SECTOR_BY_IND={semi:'반도체',it:'AI·SW',game:'AI·SW',auto:'자동차·모빌리티',heavy:'건설·조선·방산',battery:'2차전지·에너지',steel:'화학·철강·소재',retail:'유통·소비재',beauty:'유통·소비재',bio:'바이오·헬스케어',finance:'금융·은행·보험',media:'통신·미디어·엔터',logistics:'물류·항공·해운',energy:'2차전지·에너지',professional:'AI·SW',public_org:'유통·소비재',startup:'AI·SW'};
function sectorOf(co){try{return SECTOR_BY_IND[co&&co.industryId]||'유통·소비재';}catch(e){return '유통·소비재';}}
function holdersB319(s,S){
  var m=s.stocks&&s.stocks[S]; if(!m)return null;
  var sim=SIM(); var st=null; try{st=sim.stockByIdIn?sim.stockByIdIn(s,S):null;}catch(e){st=null;}
  var total=Math.max(1,Math.round(m.shares||0)); var p=s.player;
  var myQty=Math.max(0,Math.min(total,(p.stocks&&p.stocks[S]&&p.stocks[S].qty)||0));
  var playerFounded=!!((st&&(st.custom||st.ipo))||(m.founder&&m.founder.factionId==='me'));
  var founderQty=playerFounded?0:Math.max(0,Math.round(total*((m.holders&&m.holders.founder)||0)));
  var instQty=Math.max(0,Math.round(total*((m.holders&&m.holders.inst)||0)));
  var friendlyQty=Math.max(0,Math.min(total,Math.round(total*(+m.friendly||0))));
  var treasuryQty=Math.max(0,Math.min(total,Math.round(m.treasuryShares||0)));
  var retailQty=Math.max(0,total-founderQty-instQty-friendlyQty-treasuryQty-myQty);
  return {total:total,myQty:myQty,founderQty:founderQty,instQty:instQty,friendlyQty:friendlyQty,treasuryQty:treasuryQty,retailQty:retailQty,founderName:(m.founder&&m.founder.name)||((st&&st.name)||String(S))+' 창업주 일가'};
}
function ipoPreview(s,id,opt){
  opt=opt||{};
  var co=companyOf(s,id); if(!co)return {ok:false,why:'기업 정보를 찾을 수 없습니다'};
  var nm=co.name||String(id);
  if(co.isListed)return {ok:false,why:'이미 상장된 기업입니다',listed:true,name:nm,stockId:co.stockId||null};
  var stt=s.companyStates&&s.companyStates[id];
  if(stt&&stt.delistedAt)return {ok:false,why:'상장폐지 이력 — 재상장할 수 없습니다 (비상장 기업으로 전환 완료)',delisted:true,name:nm};
  var p=s.player; var G=GOV(); var cls=govClass(id);
  var playerCeo=!!(p&&p.job&&p.job.companyId===id&&(p.job.ownerCeo||(+p.job.rankIdx||0)>=(+co.ceoRankIdx||9)));
  var ctl='none'; try{var CT=CTL();if(CT&&CT.controlAt){var r=CT.controlAt(s,'corp',id,null);ctl=r?r.stage:'none';}}catch(e){ctl='none';}
  var ctrlOk=(ctl==='substantial'||ctl==='full');
  var subCeo=!!opt.subCeo;
  var gateOk=true,gateWhy='';
  var gated=false; try{gated=!!(G&&G.gateActive&&G.gateActive(s,id));}catch(e2){gated=false;}
  var trust=100,bd=null;
  if(gated){
    try{trust=Math.round(G.trustOf(s,id));}catch(e3){trust=0;}
    try{bd=G.boardOf(s,id);}catch(e4){bd=null;}
    gateOk=(trust>=TRUST_MAJOR_MIN)&&!!(bd&&bd.majority);
    if(!gateOk)gateWhy='오너가 기업 — 오너가 신임도 '+trust+'/'+TRUST_MAJOR_MIN+' · 등기이사 과반 '+(bd?bd.myDirCount:0)+'/'+(bd?bd.need:0)+'석 필요 (이사회 결의)';
  }
  var eligOk=(playerCeo||ctrlOk||subCeo)&&gateOk;
  var eligWhy='';
  if(!(playerCeo||ctrlOk||subCeo))eligWhy='대표이사/CEO 또는 실질 장악(🔑)·완전 장악(👑) 상태에서만 추진 가능 (현재 장악: '+(ctl==='none'?'미장악':ctl)+')';
  else if(!gateOk)eligWhy=gateWhy;
  /* ---- 공모 구조 ---- */
  var pi=priceIndexOf(s);
  var baseV=0; try{if(G&&G.valuationOf)baseV=G.valuationOf(s,id);}catch(e5){baseV=0;}
  if(!(baseV>0))baseV=Math.max(1,Math.round(((co.equity||co.mcap0||1e11)*pi)));
  var st=corpSt(s,id);
  var vm=+st.valueMult||1;
  var V=Math.round(baseV*vm);
  var P0=Math.max(100,Math.round(10000*pi/100)*100);
  var oldShares=Math.max(1000000,Math.round(V/P0));
  var f=IPO_FLOAT_PCT;
  var newShares=Math.round(oldShares*f/(1-f));
  var T=oldShares+newShares;
  var P=Math.max(100,Math.round(V/T/10)*10);
  var proceeds=P*newShares;
  var fee=Math.max(Math.round(IPO_FEE_MIN_BASE*pi),Math.round(proceeds*IPO_FEE_PCT));
  var cash=playerCash(s);
  var shortfall=Math.max(0,fee-cash);
  /* 기존 지분율 보존 — (1−f) 비례 희석 */
  var isOwner=!!(cls&&cls.type==='owner');
  var ownOld=0; try{if(G&&G.corpState){var c0=G.corpState(s,id);if(c0)ownOld=+c0.ownerPct||0;}}catch(e6){ownOld=0;}
  var stk=null; try{stk=(G&&G.stakeOf)?G.stakeOf(s,id):null;}catch(e7){stk=null;}
  var friendlyOld=stk?(+stk.friendlyAllPct||0):0;
  var keeper=1-f;
  var ownerAfter=isOwner?r4(ownOld*keeper):0;
  var friendlyAfter=r4(friendlyOld*keeper);
  var instAfter=r4((isOwner?0.05:0.30)*keeper);
  var retailAfter=r4(Math.max(0,1-ownerAfter-friendlyAfter-instAfter));
  var founderName=isOwner?((cls.groupName?cls.groupName+' ':'')+'창업주 일가'):'기관·연기금';
  return {ok:true,name:nm,eligible:eligOk,why:eligWhy,playerCeo:playerCeo,subCeo:subCeo,ctl:ctl,ctrlOk:ctrlOk,gated:gated,trust:trust,board:bd,
    valuation:V,baseValuation:baseV,valueMult:vm,price0:P0,oldShares:oldShares,newShares:newShares,totalShares:T,ipoPrice:P,proceeds:proceeds,fee:fee,cash:cash,shortfall:shortfall,
    floatPct:f,ownerOld:ownOld,ownerAfter:ownerAfter,friendlyOld:friendlyOld,friendlyAfter:friendlyAfter,instAfter:instAfter,retailAfter:retailAfter,founderName:founderName,isOwner:isOwner,sector:sectorOf(co)};
}
function ipoExecute(s,uid,id){
  id=String(id||'');
  var opt={subCeo:false};
  if(uid){var n=s.proxyPol&&s.proxyPol.nodes&&s.proxyPol.nodes[uid];var info=execInfo(s,n);
    if(!info||info.track!=='corp'||String(info.companyId)!==id)return fail('🔒 이 기업의 임원 이상 심복만 상장을 지시할 수 있습니다');
    opt.subCeo=!!info.isCeo;}
  var pv=ipoPreview(s,id,opt);
  if(!pv.ok)return fail('🔒 '+(pv.why||'상장을 추진할 수 없습니다'));
  if(!pv.eligible)return fail('🔒 '+pv.why);
  var cash=playerCash(s);
  if(cash<pv.fee)return fail('자금 부족 — IPO 주관·심사 수수료 '+fmtWon(pv.fee)+' · 보유 '+fmtWon(cash)+' · 부족 '+fmtWon(pv.fee-cash));
  var paid=payCash(s,pv.fee,'투자','[IPO] '+pv.name+' 상장 주관·심사 수수료',[{k:'투자',t:'[IPO] '+pv.name+' 상장 — 주관사·심사 수수료 (공모금액 '+fmtWon(pv.proceeds)+' × '+Math.round(IPO_FEE_PCT*100)+'%)',a:-Math.round(pv.fee)}]);
  if(paid<0)return fail('자금 부족 — IPO 비용 '+fmtWon(pv.fee));
  var sim=SIM(); var co=companyOf(s,id); var now=nowOf(s);
  /* ── 종목 등록 (s.customStocks + s.stocks) ── */
  var P=pv.ipoPrice, T=pv.totalShares;
  var stk={id:id,name:co.name||pv.name,market:'KR',cur:'KRW',sector:pv.sector,price:P,vol:0.032,custom:false,ipo:false,bizUid:null,reitType:null};
  s.customStocks=s.customStocks||[]; s.customStocks.push(stk);
  var fin=null; try{fin=sim.stockFinParams(stk,null);}catch(e){fin=null;}
  var m={
    price:P,prev:P,shares:T,totalShares:T,treasuryShares:0,basePrice:P,splitCount:0,splitHistory:[],
    parValue:(fin&&fin.parValue)||100,listedAt:now,
    founder:{name:pv.founderName,factionId:null,factionName:''},
    business:'',creditRating:'BBB',fin:fin||{},payoutRatio:(fin&&fin.payoutRatio)||0.15,dividendFreq:'annual',
    nextDivAt:0,lastDivAmount:0,divPaidCount:0,
    holders:{founder:pv.ownerAfter,inst:pv.instAfter,retail:pv.retailAfter},
    friendly:pv.friendlyAfter,friendlyBy:'subord',controlledBy:null,ceo:null,ceoSubUid:null,
    controlledAt:0,lastProxyFailAt:0,controlThreat:null,
    controlDefense:{whiteKnightUntil:0,poisonPillUntil:0,whiteKnightAt:0,poisonPillAt:0},
    dividendPolicy:0,lastDividendAt:0,lastDivFreqChangeAt:0,lastPayoutBeforeNone:0,lastCapitalEventAt:0,lastTreasuryBuyAt:0,lastTreasuryCancelAt:0,
    halted:false,capitalEventCount:0,ipo:false,ipoPrice:P,ipoAt:now,ipoShares:pv.newShares,extraCash:pv.proceeds,earningsMult:1.0,b319:1
  };
  try{m.business=sim.stockBizDesc(stk)||'';}catch(e2){}
  try{var fq=sim.normDivFreq(m.dividendFreq);if(!fq||fq==='none')fq='annual';m.dividendFreq=fq;if(m.payoutRatio>0)m.nextDivAt=sim.nextDivPayClock(now,fq);}catch(e3){}
  s.stocks[id]=m;
  try{if(sim._stockArrDirty)sim._stockArrDirty(s);}catch(e4){}
  /* ── 기존 지분 희석 반영: 심복 지분 n.stakes × (1−f) · B310 오너가 지분 × (1−f) ── */
  try{
    var pp=s.proxyPol; var keeper=1-IPO_FLOAT_PCT;
    if(pp&&pp.nodes){for(var u in pp.nodes){var nd=pp.nodes[u];if(!nd||!nd.stakes)continue;var sk=nd.stakes[id];if(!sk)continue;sk.esop=r4((+sk.esop||0)*keeper);sk.own=r4((+sk.own||0)*keeper);sk.white=r4((+sk.white||0)*keeper);sk.nominee=r4((+sk.nominee||0)*keeper);}}
    if(pv.isOwner&&GOV()&&GOV().corpState){var c=GOV().corpState(s,id);if(c){c.ownerPct=pv.ownerAfter;c.ipoAt=now;}}
  }catch(e5){}
  /* ── companyStates · 공시 ── */
  try{s.companyStates=(s.companyStates&&typeof s.companyStates==='object')?s.companyStates:{};var cst=s.companyStates[id]||(s.companyStates[id]={});cst.listedStockId=id;cst.wentPublicStockId=id;cst.ipoAt=now;cst.ipoPrice=P;cst.ipoShares=pv.newShares;cst.ipoProceeds=pv.proceeds;cst.b319=1;}catch(e6){}
  var cs2=corpSt(s,id); cs2.listed=true; cs2.ipoAt=now; cs2.ipoPrice=P; cs2.ipoShares=pv.newShares; cs2.ipoProceeds=pv.proceeds; cs2.ipoFee=paid; cs2.oldShares=pv.oldShares; cs2.totalShares=T; cs2.floatPct=IPO_FLOAT_PCT; cs2.valueMult=pv.valueMult; cs2.dealership=1;
  var stats=ensureState(s).stats; stats.ipo++;
  try{recordCorpEvent(s,id,{kind:'ipo',kindLabel:'신규상장 공시',title:'㈜'+pv.name+' KR시장 신규 상장(IPO)',summary:'공모가 '+won(P)+' · 발행주식 '+T.toLocaleString('ko-KR')+'주 · 시가총액 '+fmtWon(P*T),keyMatters:['업종: '+pv.sector,'공모가: '+won(P),'유통 신주 '+pv.newShares.toLocaleString('ko-KR')+'주 ('+Math.round(IPO_FLOAT_PCT*100)+'%)']});}catch(e7){}
  try{pushNews(s,{tag:'[IPO]',cat:'market',headline:'㈜'+pv.name+' KR시장 신규 상장(IPO) — 공모가 '+won(P)+' · 시총 '+fmtWon(P*T),body:pv.name+'이(가) 상장 심사를 통과해 신규 상장했다. 공모가 '+won(P)+', 발행주식 '+T.toLocaleString('ko-KR')+'주, 공모금액 '+fmtWon(pv.proceeds)+'(신주 '+Math.round(IPO_FLOAT_PCT*100)+'%).',kind:'good'});}catch(e8){}
  var msg='📈 [회사 명령] '+pv.name+' 상장(IPO) 완료 — 공모가 '+won(P)+' · 시총 '+fmtWon(P*T)+' · 신주 '+pv.newShares.toLocaleString('ko-KR')+'주 유통('+Math.round(IPO_FLOAT_PCT*100)+'%) · 주관·심사 수수료 '+fmtWon(paid);
  pushFeed(s,msg,'good');
  return ok({msg:msg,ticker:id,ipoPrice:P,valuation:P*T,shares:T,newShares:pv.newShares,fee:paid,cash:s.player.cash});
}
function tenderPreview(s,id,stkPre){
  var co=companyOf(s,id); if(!co)return {ok:false,why:'기업 정보를 찾을 수 없습니다'};
  if(!co.isListed||!co.stockId)return {ok:false,why:'비상장 기업입니다',listed:false,name:co.name||String(id)};
  var S=co.stockId; var m=s.stocks&&s.stocks[S];
  if(!m||m.delisted)return {ok:false,why:'상장 종목이 없습니다'};
  var h=holdersB319(s,S); if(!h)return {ok:false,why:'주주 정보를 찾을 수 없습니다'};
  var G=GOV(); var gate=false; try{gate=!!(G&&G.gateActive&&G.gateActive(s,id));}catch(e){gate=false;}
  var founderAvail=(h.founderQty>0)&&!gate;
  var buyQty=h.instQty+h.retailQty+(founderAvail?h.founderQty:0);
  var rate=1; try{if(SIM().fxRateSafe)rate=+SIM().fxRateSafe(s,S)||1;}catch(e2){rate=1;}
  var px=+m.price||0; var unit=px*rate;
  var cost=Math.round(unit*buyQty*(1+TENDER_PREMIUM));
  var cash=playerCash(s);
  var combined=h.myQty/h.total; var frPct=0;
  try{if(G&&G.stakeOf){var stk=stkPre||G.stakeOf(s,id);frPct=+stk.friendlyAllPct||0;combined=(+stk.myPct||combined)+(+stk.friendlyAllPct||0);}}catch(e3){frPct=(+m.friendly||0);combined+=frPct;}
  var afterCombined=combined+buyQty/h.total;
  var canAfter=afterCombined>=DELIST_THRESHOLD-1e-9;
  var canDelistNow=combined>=DELIST_THRESHOLD-1e-9;
  var trust=100; try{if(G&&G.trustOf)trust=Math.round(G.trustOf(s,id));}catch(e4){}
  var shortPct=Math.max(0,DELIST_THRESHOLD-afterCombined);
  return {ok:true,listed:true,name:co.name||String(id),stockId:S,price:px,unit:unit,premium:TENDER_PREMIUM,total:h.total,myQty:h.myQty,instQty:h.instQty,retailQty:h.retailQty,founderQty:h.founderQty,friendlyQty:h.friendlyQty,treasuryQty:h.treasuryQty,founderName:h.founderName,founderAvail:founderAvail,gate:gate,buyQty:buyQty,cost:cost,cash:cash,shortfall:Math.max(0,cost-cash),combined:combined,afterCombined:afterCombined,canAfter:canAfter,canDelistNow:canDelistNow,shortPct:shortPct,trust:trust,threshold:DELIST_THRESHOLD};
}
function tenderExecute(s,uid,id){
  id=String(id||'');
  if(uid){var n=s.proxyPol&&s.proxyPol.nodes&&s.proxyPol.nodes[uid];var info=execInfo(s,n);
    if(!info||info.track!=='corp'||String(info.companyId)!==id)return fail('🔒 이 기업의 임원 이상 심복만 지시할 수 있습니다');}
  var pv=tenderPreview(s,id); if(!pv.ok)return fail('🔒 '+(pv.why||'공개매수를 진행할 수 없습니다'));
  if(pv.buyQty<=0)return fail('공개매수 대상 유통주식이 없습니다');
  if(playerCash(s)<pv.cost)return fail('자금 부족 — 공개매수 '+pv.buyQty.toLocaleString('ko-KR')+'주 × '+won(Math.round(pv.unit))+' × 1.20 = '+fmtWon(pv.cost)+' · 보유 '+fmtWon(playerCash(s))+' · 부족 '+fmtWon(pv.cost-playerCash(s)));
  var S=pv.stockId; var p=s.player; var m=s.stocks[S]; var now=nowOf(s);
  var paid=payCash(s,pv.cost,'투자','[공개매수] '+pv.name+' 유통주식 공개매수',[{k:'투자',t:'[공개매수] '+pv.name+' 유통주식 '+pv.buyQty.toLocaleString('ko-KR')+'주 × '+won(Math.round(pv.unit))+' × 1.20 프리미엄 (기관·소액주주'+(pv.founderAvail?'·오너가':'')+')',a:-Math.round(pv.cost)}]);
  if(paid<0)return fail('자금 부족 — 필요 '+fmtWon(pv.cost));
  var h0=p.stocks[S]||{qty:0,avgKrw:0};
  var nq=(+h0.qty||0)+pv.buyQty;
  h0.avgKrw=Math.round((((+h0.avgKrw||0)*(+h0.qty||0))+pv.unit*pv.buyQty*(1+TENDER_PREMIUM))/Math.max(1,nq));
  h0.qty=nq; p.stocks[S]=h0;
  /* 잔여 지분 재계산 — 기관 0 · 창업주(응모 대상이면) 0 · 소액주주 = 잔여 */
  var holders=m.holders||(m.holders={founder:0,inst:0,retail:1});
  holders.inst=0;
  if(pv.founderAvail)holders.founder=0;
  var fQ=Math.round(pv.total*(+holders.founder||0));
  var frQ=Math.round(pv.total*(+m.friendly||0));
  var tQ=Math.max(0,Math.round(m.treasuryShares||0));
  var rest=Math.max(0,pv.total-fQ-frQ-tQ-nq);
  holders.retail=r4(rest/pv.total);
  var cst=corpSt(s,id); cst.tenderAt=now; cst.tenderCost=(cst.tenderCost||0)+paid; cst.tenderQty=(cst.tenderQty||0)+pv.buyQty;
  ensureState(s).stats.tender++;
  var stkNow=null; try{stkNow=GOV()&&GOV().stakeOf?GOV().stakeOf(s,id):null;}catch(e2){}
  var combNow=stkNow?stkNow.combinedAllPct:(nq/pv.total);
  var msg='🤝 [회사 명령] '+pv.name+' 공개매수 — 유통주식 '+pv.buyQty.toLocaleString('ko-KR')+'주 × '+won(Math.round(pv.unit))+' × 1.20 = '+fmtWon(paid)+' · 합산 지분 '+pct2(pv.combined)+' → '+pct2(combNow);
  pushFeed(s,msg,'good');
  return ok({msg:msg,buyQty:pv.buyQty,cost:paid,combined:pv.combined,afterCombined:combNow,canDelist:combNow>=DELIST_THRESHOLD-1e-9,shortPct:Math.max(0,DELIST_THRESHOLD-combNow)});
}
function delistPreview(s,id,stkPre){
  var co=companyOf(s,id); if(!co)return {ok:false,why:'기업 정보를 찾을 수 없습니다'};
  if(!co.isListed||!co.stockId)return {ok:false,why:'비상장 기업입니다 — 이미 비상장',listed:false,name:co.name||String(id)};
  var S=co.stockId; var m=s.stocks&&s.stocks[S]; if(!m||m.delisted)return {ok:false,why:'상장 종목이 없습니다'};
  var G=GOV(); var stk=stkPre||null; if(!stk){try{stk=G&&G.stakeOf?G.stakeOf(s,id):null;}catch(e){stk=null;}}
  var combined=stk?+stk.combinedAllPct||0:(+m.friendly||0)+(((s.player.stocks&&s.player.stocks[S]&&s.player.stocks[S].qty)||0)/Math.max(1,m.shares||1));
  var gate=false; try{gate=!!(G&&G.gateActive&&G.gateActive(s,id));}catch(e2){gate=false;}
  var trust=100,bd=null; if(gate){try{trust=Math.round(G.trustOf(s,id));bd=G.boardOf(s,id);}catch(e3){}}
  var gateOk=true; if(gate)gateOk=(trust>=TRUST_DELIST_MIN)&&!!(bd&&bd.majority);
  var okPct=combined>=DELIST_THRESHOLD-1e-9;
  var why='';
  if(!okPct)why='합산 지분 '+pct2(combined)+' < '+Math.round(DELIST_THRESHOLD*100)+'% — 유통주식 공개매수로 '+pct1(DELIST_THRESHOLD-combined)+' 더 확보 필요';
  else if(!gateOk)why='오너가 잠금 유효 — 이사회 결의(신임도 '+trust+'/'+TRUST_DELIST_MIN+' · 등기이사 과반 '+(bd?bd.myDirCount:0)+'/'+(bd?bd.need:0)+'석) 필요';
  return {ok:okPct&&gateOk,ready:okPct&&gateOk,why:why,listed:true,name:co.name||String(id),stockId:S,combined:combined,threshold:DELIST_THRESHOLD,gate:gate,trust:trust};
}
function delistExecute(s,uid,id){
  id=String(id||'');
  if(uid){var n=s.proxyPol&&s.proxyPol.nodes&&s.proxyPol.nodes[uid];var info=execInfo(s,n);
    if(!info||info.track!=='corp'||String(info.companyId)!==id)return fail('🔒 이 기업의 임원 이상 심복만 지시할 수 있습니다');}
  var pv=delistPreview(s,id); if(!pv.ok)return fail('🔒 '+(pv.why||'자진 상폐 조건 미충족'));
  var S=pv.stockId; var p=s.player; var m=s.stocks[S]; var now=nowOf(s); var sim=SIM(); var G=GOV();
  var comb=pv.combined;
  m.halted=true; m.delisted=true; m.delistedAt=now; m.delistKind='goPrivate';
  m.delistReason='자진 상장폐지 — 공개매수로 유통주식 전량 확보 (합산 지분 '+pct2(comb)+')';
  m.controlThreat=null;
  try{if(p.stocks&&p.stocks[S])delete p.stocks[S];}catch(e){}
  try{if(sim.onCompanyStockDelisted)sim.onCompanyStockDelisted(s,S,'goPrivate',{byPlayer:true,reason:m.delistReason});}catch(e2){}
  try{var cst2=s.companyStates[id]||(s.companyStates[id]={});cst2.privateOwnerPct=1;cst2.wentPrivateAt=now;cst2.delistedAt=now;cst2.delistKind='goPrivate';cst2.delistReason=m.delistReason;cst2.b319=1;}catch(e3){}
  /* 지배권 100% — 오너가 지분 0 · 잠금 해제 · 심복 지분은 매수 완료로 정리 */
  var bought=0;
  try{
    var pp=s.proxyPol;
    if(pp&&pp.nodes){for(var u in pp.nodes){var nd=pp.nodes[u];if(!nd||!nd.stakes)continue;var sk=nd.stakes[id];if(!sk)continue;bought+=r4((+sk.esop||0)+(+sk.own||0)+(+sk.white||0)+(+sk.nominee||0));sk.esop=0;sk.own=0;sk.white=0;sk.nominee=0;}}
    if(G&&G.corpState){var c=G.corpState(s,id);if(c){c.ownerPct=0;c.unlocked=true;c.stage=3;c.unlockedAt=now;c.unlockReason='buyout';c.ownerOusted=true;c.ownerOustedUntil=now+10*YEAR;c.playerOwnPct=1;c.trust=100;c.boughtOutAt=now;}}
  }catch(e4){}
  var cst=corpSt(s,id); cst.listed=false; cst.privateAt=now; cst.privatePct=1; cst.ownedPct=1; cst.boughtStakes=bought; cst.delistKind='goPrivate';
  ensureState(s).stats.delist++;
  try{recordCorpEvent(s,id,{kind:'delist',kindLabel:'자진 상장폐지 결정',title:'㈜'+pv.name+' 자진 상장폐지(Go Private) — 유통주식 공개매수 완료',summary:'합산 지분 '+pct2(comb)+' · 비상장 전환 · 지배권 100% 확보',keyMatters:['공개매수 프리미엄 +'+Math.round(TENDER_PREMIUM*100)+'%','합산 지분 '+pct2(comb),'비상장 전환 · 지배권 100%']});}catch(e5){}
  try{pushNews(s,{tag:'[증시]',cat:'market',headline:'㈜'+pv.name+' 자진 상장폐지(Go Private) — 유통주식 공개매수 완료 · 비상장 전환',body:'합산 지분 '+pct2(comb)+'로 유통주식을 전량 공개매수해 상장을 자진 폐지했다. '+pv.name+'은(는) 100% 비상장 기업으로 전환됐다.',kind:'good'});}catch(e6){}
  var msg='🏛️ [회사 명령] '+pv.name+' 자진 상장폐지 완료 — 비상장 전환 · 지배권 100% 확보 (합산 지분 '+pct2(comb)+')';
  pushFeed(s,msg,'good');
  return ok({msg:msg,delisted:true,combined:comb,privatePct:1});
}
function listingBlockHtml(s,info){
  var id=info.companyId;
  var h='<div class="b319-lst" data-b319-listing="1">';
  if(info.track!=='corp'){h+='<div class="b319-lh">📊 공공기관 — 상장·상폐 대상이 아닙니다</div><div class="b319-s">공공기관은 증시 상장·자진 상폐 대상이 아닙니다 · 기관 업무는 위 4종 명령으로 지시합니다</div></div>';return h;}
  var co=companyOf(s,id);
  if(!co){h+='<div class="b319-s">📊 상장 여부를 확인할 수 없습니다</div></div>';return h;}
  if(co.isListed){
    var stkPre=null; try{var GG=GOV(); if(GG&&GG.stakeOf)stkPre=GG.stakeOf(s,id);}catch(eSP){stkPre=null;}
    var tp=tenderPreview(s,id,stkPre); var dp=delistPreview(s,id,stkPre);
    h+='<div class="b319-lh">📊 상장기업 — 종목 <b>'+esc(co.stockId||id)+'</b> · 현재가 '+won(Math.round(tp.ok?tp.price:0))+' · 시총 '+fmtWon(Math.round((tp.ok?tp.price:0)*((s.stocks&&s.stocks[co.stockId]&&s.stocks[co.stockId].shares)||0)))+'</div>';
    if(tp.ok){
      h+='<div class="b319-s">합산 지분 <b>'+pct2(tp.combined)+'</b> (내 지분 + 심복 우호지분) → 자진 상폐 조건 <b>≥ '+Math.round(tp.threshold*100)+'%</b>'
        +' · 유통주식 기관 '+tp.instQty.toLocaleString('ko-KR')+'주 · 소액주주 '+tp.retailQty.toLocaleString('ko-KR')+'주'+(tp.founderQty>0?(' · '+(tp.founderAvail?'오너가(공개매수 가능) ':'오너가(응모 대상 아님) ')+tp.founderQty.toLocaleString('ko-KR')+'주'):'')
        +'</div>';
      h+='<div class="b319-s">공개매수 프리미엄 <b>+'+Math.round(tp.premium*100)+'%</b> · 대상 <b>'+tp.buyQty.toLocaleString('ko-KR')+'주</b> × '+won(Math.round(tp.unit))+' × '+(1+tp.premium).toFixed(2)+' = <b>'+fmtWon(tp.cost)+'</b>'
        +(tp.buyQty>0?(' · 보유 '+fmtWon(tp.cash)+(tp.shortfall>0?' · <span class="bad">부족 '+fmtWon(tp.shortfall)+'</span>':'')):'')
        +' → 공개매수 후 합산 <b>'+pct2(tp.afterCombined)+'</b>'+(tp.canAfter?' ✅ 자진 상폐 가능':(' ⚠️ '+pct1(tp.shortPct)+' 부족'+(tp.gate&&tp.founderQty>0?' · 오너가 지분은 오너가 잠금 해제(B310 주총·압박) 후 공개매수 대상':'')))+'</div>';
      h+='<div class="b319-row"><button type="button" class="chip sm b319-cmd-btn" data-a="pxAct" data-k="b319Tender" data-uid="'+esc(info.uid)+'" data-id="'+esc(id)+'" '+(tp.buyQty>0?'':'disabled')+' title="유통주식 전량 공개매수 — 현재가 ×1.20 프리미엄">🤝 유통주식 공개매수 ('+fmtWon(tp.cost)+')</button>'
        +'<button type="button" class="chip sm b319-cmd-btn'+(dp.ready?' on':'')+'" data-a="pxAct" data-k="b319Delist" data-uid="'+esc(info.uid)+'" data-id="'+esc(id)+'" '+(dp.ready?'':'disabled')+' title="'+esc(dp.why||'자진 상폐 추진')+'">🏛️ 자진 상폐 추진'+(dp.ready?'':' — '+(esc(dp.why.length>46?dp.why.slice(0,46)+'…':dp.why)))+'</button></div>';
    }
  }else{
    var ip=ipoPreview(s,id,{subCeo:!!info.isCeo});
    if(ip.delisted){
      h+='<div class="b319-lh">📊 비상장 — 상장폐지 이력 (재상장 불가)</div>';
      h+='<div class="b319-s">자진 상폐 완료 · 지배권 100% · 오너가 지분 0%</div>';
    }else{
      h+='<div class="b319-lh">📊 비상장기업 — 상장(IPO) 추진</div>';
      h+='<div class="b319-s">기업가치 <b>'+fmtWon(ip.valuation)+'</b> ×'+(+ip.valueMult||1).toFixed(2)+' · 공모 신주 '+Math.round(ip.floatPct*100)+'% ('+ip.newShares.toLocaleString('ko-KR')+'주) · 공모가 <b>'+won(ip.ipoPrice)+'</b> · 공모금액 '+fmtWon(ip.proceeds)+'</div>';
      h+='<div class="b319-s">주관·심사 수수료 <b>'+fmtWon(ip.fee)+'</b> (공모금액 '+Math.round(IPO_FEE_PCT*100)+'% · 최소 3,000만) · 보유 '+fmtWon(ip.cash)+(ip.shortfall>0?' · <span class="bad">부족 '+fmtWon(ip.shortfall)+'</span>':'')
        +' · 상장 후 지분: 오너가 '+pct1(ip.ownerAfter)+' · 기관 '+pct1(ip.instAfter)+' · 심복 우호 '+pct1(ip.friendlyAfter)+' · 유통 '+pct1(ip.retailAfter)+'</div>';
      h+='<div class="b319-row"><button type="button" class="chip sm b319-cmd-btn'+(ip.eligible?' on':'')+'" data-a="pxAct" data-k="b319Ipo" data-uid="'+esc(info.uid)+'" data-id="'+esc(id)+'" '+(ip.eligible?'':'disabled')+' title="'+esc(ip.eligible?'상장(IPO) 심사·공모 추진':ip.why)+'">📈 상장(IPO) 추진 — 공모가 '+won(ip.ipoPrice)+'</button></div>';
      h+='<div class="b319-s">'+(ip.eligible?'✅ 자격 충족 — '+(ip.playerCeo?'플레이어 대표이사/CEO':ip.subCeo?'심복 대표이사/CEO(Lv.'+info.level+')':(ip.ctrlOk?'실질·완전 장악('+esc(ip.ctl)+')':'') )+(ip.gated?' · 오너가 신임도 '+ip.trust+'/'+TRUST_MAJOR_MIN+' · 이사회 결의 통과':''):'🔒 '+esc(ip.why))+'</div>';
    }
  }
  h+='</div>';
  return h;
}

/* ─── 노드 상세에 붙는 「회사 업무 명령」 블록 ─── */
function nodeCmdHtml(s,uid){
  try{
    if(!s||!uid)return '';
    var pp=s.proxyPol; var node=pp&&pp.nodes&&pp.nodes[uid]; if(!node)return '';
    var info=execInfo(s,node); if(!info)return '';
    var open=!!ST.open[uid];
    var h='<div class="b319-cmd" data-b319-cmd="'+esc(uid)+'" data-b319-track="'+esc(info.track)+'" data-b319-lvl="'+info.level+'" data-b319-co="'+esc(info.companyId)+'">';
    h+='<div class="b319-head"><button type="button" class="chip sm b319-tog'+(open?' on':'')+'" data-a="pxAct" data-k="b319Toggle" data-uid="'+esc(uid)+'" aria-expanded="'+(open?'true':'false')+'">📋 회사 업무 명령</button>'
      +'<span class="b319-who">'+esc(info.icon)+' '+esc(info.name)+' · '+esc(info.rank||'')+' Lv.'+info.level+(info.isCeo?' · 대표권':'')+'</span></div>';
    if(open)h+=cmdPanelHtml(s,info);
    h+='</div>';
    return h;
  }catch(e){return '';}
}
function actB319(k,d){
  var s=STATE(); if(!s||!s.player)return {ok:false,msg:'상태가 없습니다'};
  var uid=(d&&d.uid)||'';
  if(k==='b319Toggle'){ST.open[uid]=!ST.open[uid];return {ok:true,render:true};}
  if(k==='b319Exec'){return runCmd(s,uid,(d&&d.cmd)||'');}
  if(k==='b319Ipo'){return ipoExecute(s,uid,(d&&d.id)||'');}
  if(k==='b319Tender'){return tenderExecute(s,uid,(d&&d.id)||'');}
  if(k==='b319Delist'){return delistExecute(s,uid,(d&&d.id)||'');}
  return undefined;
}

/* ═══════════════════════════ CSS ═══════════════════════════ */
function injectCss(){
  try{
    if(typeof document==='undefined'||!document.head)return;
    if(document.getElementById('b319-css'))return;
    var st=document.createElement('style'); st.id='b319-css';
    st.textContent=
      '.b319-cmd{margin:6px 0 2px;padding:6px 7px;border:1px solid var(--fill,#2a2f3a);border-radius:10px;background:rgba(255,255,255,.02);min-width:0;box-sizing:border-box;overflow-wrap:anywhere}'+
      '.b319-head{display:flex;flex-wrap:wrap;gap:5px;align-items:center;min-width:0}'+
      '.b319-head .b319-tog{min-height:34px;min-width:34px;font-weight:800;height:auto;line-height:1.2}'+
      '.b319-head .b319-tog.on{border-color:#38BDF8;color:#93C5FD}'+
      '.b319-who{font-size:11px;font-weight:700;color:var(--quiet,#9aa3b2);min-width:0;overflow-wrap:anywhere}'+
      '.b319-panel{margin-top:6px;padding-top:6px;border-top:1px dashed var(--fill,#2a2f3a);min-width:0}'+
      '.b319-ph{font-size:12px;font-weight:800;line-height:1.3;margin-bottom:2px}'+
      '.b319-pn{font-size:10.8px;line-height:1.35;color:var(--quiet,#9aa3b2);margin-bottom:5px}'+
      '.b319-row{display:flex;flex-wrap:wrap;gap:5px;align-items:flex-start;margin:4px 0;min-width:0}'+
      '.b319-cmd-btn{min-height:34px;min-width:34px;height:auto;white-space:normal;text-align:left;line-height:1.25;padding:5px 8px;font-size:11.5px;max-width:100%;word-break:keep-all}'+
      '.b319-cmd-btn.on{border-color:#38BDF8;color:#93C5FD}'+
      '.b319-row .b319-s,.b319-lst .b319-s{flex:1 1 100%;font-size:10.8px;line-height:1.35;color:var(--quiet,#9aa3b2);min-width:0;overflow-wrap:anywhere}'+
      '.b319-row.off{opacity:.82}'+
      '.b319-lst{margin-top:6px;padding:5px 6px;border:1px solid var(--fill,#2a2f3a);border-radius:8px;min-width:0}'+
      '.b319-lh{font-size:11.5px;font-weight:800;line-height:1.3;margin-bottom:2px}'+
      '.b319-org{margin-bottom:6px}'+
      '.b319-org-h{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-width:0}'+
      '.b319-org-t{font-size:14px;font-weight:800;margin-right:2px}'+
      '.b319-org-kv{font-size:11.5px;line-height:1.45;color:var(--quiet,#9aa3b2);margin-top:3px;overflow-wrap:anywhere}'+
      '.b319-org-kv b{color:inherit}'+
      '.b319-org-lad{display:inline}'+
      '.b319-org-rk{display:inline-block;font-size:10.8px;line-height:1.3;padding:1px 4px;border-radius:6px;background:rgba(255,255,255,.05);margin:1px 0}'+
      '.b319-org-rk i{font-style:normal;opacity:.75}'+
      '.b319-org-ar{font-size:10px;opacity:.6;margin:0 2px}'+
      '.b319-org-act{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-top:5px;min-width:0}'+
      '.b319-org-act .btn{min-height:34px;min-width:34px}'+
      '.b319-org-why{font-size:10.8px;color:var(--quiet,#9aa3b2)}'+
      '.pbo-chips .chip.pbo-typec,.pbo-chips .chip.pbo-fieldc,.pbo-chips .chip.pbo-pickf{min-height:32px;height:auto;padding:5px 8px;line-height:1.2}'+
      '#pbo-embed .btn,#pbo-dir .btn{min-height:34px}';
    document.head.appendChild(st);
  }catch(e){}
}

/* ═══════════════════════════ 래퍼 ═══════════════════════════ */
function wrapDetail(){
  var C=CORE(); if(!C||C.__b319d||typeof C.nodeDetailHtml!=='function')return;
  try{Object.defineProperty(C,'__b319d',{value:true,enumerable:false});}catch(e){C.__b319d=true;}
  var orig=C.nodeDetailHtml;
  C.nodeDetailHtml=function(uid,s0){
    var h=''; try{h=orig.apply(C,arguments)||'';}catch(e){return '';}
    try{if(h){var s=s0||STATE();var add=nodeCmdHtml(s,uid);if(add)h+=add;}}catch(e2){}
    return h;
  };
}
function wrapAct(){
  var C=CORE(); if(!C||C.__b319a||typeof C.act!=='function')return;
  try{Object.defineProperty(C,'__b319a',{value:true,enumerable:false});}catch(e){C.__b319a=true;}
  var orig=C.act;
  C.act=function(a,el){
    if(a==='pxAct'&&el&&el.dataset){
      var k=el.dataset.k||'';
      if(k==='b319Toggle'||k==='b319Exec'||k==='b319Ipo'||k==='b319Tender'||k==='b319Delist'){
        try{var r=actB319(k,el.dataset);if(r)return r;}catch(e){return {ok:false,msg:'회사 업무 명령 처리 오류: '+((e&&e.message)||e)};}
      }
    }
    return orig.apply(C,arguments);
  };
}

/* ═══════════════════════════ API ═══════════════════════════ */
var API={
  v:VERSION, VERSION:VERSION,
  EXEC_MIN_LEVEL:EXEC_MIN_LEVEL, PUB_CEO_LEVEL:PUB_CEO_LEVEL, TRUST_MAJOR_MIN:TRUST_MAJOR_MIN, DELIST_THRESHOLD:DELIST_THRESHOLD,
  TENDER_PREMIUM:TENDER_PREMIUM, IPO_FLOAT_PCT:IPO_FLOAT_PCT, IPO_FEE_PCT:IPO_FEE_PCT,
  ensure:ensureState, stateOf:function(s){return ensureState(s);},
  /* B319-1 */
  openPubOrg:openPubOrg, pubOrgCardHtml:pubOrgCardHtml, pubOrgLadder:pubOrgLadder, pubOrgByExactName:pubOrgByExactName,
  /* B319-3 */
  execInfo:execInfo, cmdDefs:cmdDefs, cmdState:cmdState, gateFor:gateFor, runCmd:runCmd, nodeCmdHtml:nodeCmdHtml, cmdPanelHtml:cmdPanelHtml,
  cdLeftOf:cdLeftOf, ST:ST, actB319:actB319,
  /* B319-2 */
  ipoPreview:ipoPreview, ipoExecute:ipoExecute, tenderPreview:tenderPreview, tenderExecute:tenderExecute,
  delistPreview:delistPreview, delistExecute:delistExecute, listingBlockHtml:listingBlockHtml, holdersB319:holdersB319
};
root.RW_CORP_ACTIONS_B319=API;
try{injectCss();}catch(e1){}
try{wrapPubOrgScreen();}catch(e2){}
try{wrapDetail();}catch(e3){}
try{wrapAct();}catch(e4){}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
