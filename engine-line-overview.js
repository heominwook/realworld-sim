/* [B285→B289] 🗺️ 내 세력 현황판 — 세력 요약 스트립 · 장악 필터 칩 · 지금 바로 할 수 있는 액션 요약 — RW_LINE_OVERVIEW b289-1.0.0
 *  [B289] UX 폴리시 4종:
 *      1) 접힌 섹션 헤더 요약(secSum) — 기본 접힘 상태에서도 「👑2 🔑1 📋4 🪑1」(+ 외부 압박 활성 시 앞에 「🚨 외부 압박」 · 헤더 강조 클래스 ov285-alert)이 한눈에 보인다.
 *      2) 숫자 4칸이 <button> — 👑 완전→필터 full+이동 · 🔑 실질→필터 substantial+이동 · 📋 진행 입찰→#lb284-sec · 🪑 빈 자리(승계)→#ls278-sec.
 *      3) 필터 칩 「🚫 정원 마감」→「🚫 마감 직급」(한 직급이라도 마감된 기관 매칭과 라벨 일치) · 높이 22px→min-height 32px · gap 6px.
 *      (4) 장악률 70% 반올림 표시·강조 수정은 engine-line-control.js(B289).
 *  - 내 라인 · 조직도(#px219-card) 상단에 붙는 한눈에 보는 세력 대시보드(#ov285-card).
 *      1) 숫자 4칸: 👑 완전 장악 N · 🔑 실질 장악 N · 📋 진행 입찰 N · 🪑 빈 자리(승계) N (+ 외부 압박 활성 시 빨간 배지)
 *      2) 클릭 필터 칩 5종: 전체 / 👑 완전 / 🔑 실질 / 🟡 영향력 / 🚫 마감 직급 [B289 명칭 교정]
 *           → #hc281-sec 안의 .hc-org 카드 즉시 필터링(클라이언트 DOM, 전체 재렌더 0)
 *           → DOM 이 새로 그려져도(curFilter 메모리 유지 + setTimeout 재적용) 선택 상태 유지 · 기본 전체
 *      3) 지금 바로 할 수 있는 액션 최대 3줄 — 탭하면 해당 섹션으로 스크롤/펼침
 *           · B282 장악 직전(수뇌부 N석만 더 채우면 실질 장악! / 중간간부 N석만 더 채우면 완전 장악!) → #hc281-sec (해당 장악률 카드로 바로 이동)
 *           · B278 빈 자리 승계 가능(👑 자리 물려주기 대기 N건) → #ls278-sec
 *           · B281 여유 정원 있는 승진 가능 노드 N명 → #hc281-sec
 *           · (앞 3줄이 비면) B284 진행 입찰 N건 → #lb284-sec
 *  - 집계는 전부 기존 모듈의 읽기 전용 API 만 사용: RW_LINE_HEADCOUNT.collectProfiles/usageOf/profileOfCareer ·
 *      RW_LINE_CONTROL.controlOfProf · RW_LINE_BID.boardOf · RW_LINE_SUCCESSION.open.
 *  - 돈 복사 0: 이 모듈은 p.cash · p.lifetime · 원장 · 상태를 전혀 바꾸지 않는다(순수 집계·UI).
 *  - 데이터 구조 추가 0(세이브 필드 없음 · curFilter 는 메모리 변수만) — B273~B284 완벽 호환.
 *  - 독립 모듈(engine-line-overview.js) — engine-line-career.js 패널 훅(_ov285) + B289 헤더 요약 훅(_ovSum → data-sec-sum) · index.html 스크립트 1줄.
 */
(function(root){'use strict';
var VERSION='b289-1.0.0';
var DAY_MIN=1440;
var MAX_ACTIONS=3;
var FLASH_MS=1400;
var FILTERS=[
 {id:'all',label:'전체'},
 {id:'full',label:'👑 완전'},
 {id:'substantial',label:'🔑 실질'},
 {id:'influence',label:'🟡 영향력'},
 {id:'closed',label:'🚫 마감 직급'}
];
var FILTER_IDS={all:1,full:1,substantial:1,influence:1,closed:1};
var MID_PCT_MIN=70;       /* B282 완전 장악 — 중간간부 70%↑ */
var NEAR_MID_MAX=5;       /* 완전 장악 직전 — 중간간부 5석 이내 남았을 때만 */
var NEAR_TOP_MAX=3;       /* 실질 장악 직전 — 수뇌부 3석 이내 남았을 때만 */
var curFilter='all';      /* 선택 상태 — DOM 새로고침(재렌더) 후에도 유지 */
var _applyTimer=null;
var _bound=false;

/* ─────────────────────────── 공용 헬퍼 (기존 모듈과 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function _koCmpB305(a,b){try{if(typeof Intl!=='undefined'&&Intl.Collator){if(!_koCmpB305._c)_koCmpB305._c=new Intl.Collator('ko');return _koCmpB305._c.compare(String(a),String(b));}}catch(e){}return String(a)<String(b)?-1:(String(a)>String(b)?1:0);}
function HC(){return root.RW_LINE_HEADCOUNT||null;}
function RC(){return root.RW_LINE_CONTROL||null;}
function LB(){return root.RW_LINE_BID||null;}
function LS(){return root.RW_LINE_SUCCESSION||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function normFilter(id){id=String(id==null?'':id);return FILTER_IDS[id]?id:'all';}

/* ─────────────────────────── 장악 직전(니어미스) 판정 ─────────────────────────── */
/* B282 decideStage 규칙 그대로: 실질 = 수뇌부 과반(used*2>cap) · 완전 = + 중간간부 70%↑(used*100>=cap*70) */
function nearOf(ctl){
 if(!ctl||!ctl.top||!ctl.mid)return null;
 var stg=ctl.stage;
 if(stg==='substantial'){
  var mcap=+ctl.mid.cap||0;if(mcap<=0)return null;
  var needMid=Math.ceil(mcap*MID_PCT_MIN/100)-(+ctl.mid.used||0);
  if(needMid<1||needMid>NEAR_MID_MAX)return null;
  return {from:'substantial',to:'full',toLabel:'완전 장악',badge:'👑 완전 장악',part:'중간간부',need:needMid,rank:2};
 }
 if(stg==='influence'||stg==='none'){
  var tcap=+ctl.top.cap||0;if(tcap<=0)return null;
  var needTop=Math.floor(tcap/2)+1-(+ctl.top.used||0);
  if(needTop<1||needTop>NEAR_TOP_MAX)return null;
  var mcap2=+ctl.mid.cap||0;
  var mid70=(mcap2>0)&&((+ctl.mid.used||0)*100>=mcap2*MID_PCT_MIN);
  return {from:stg,to:(mid70?'full':'substantial'),toLabel:(mid70?'완전 장악':'실질 장악'),badge:(mid70?'👑 완전 장악':'🔑 실질 장악'),part:'수뇌부',need:needTop,rank:(mid70?2:1)};
 }
 return null;
}
function nearText(nm,others){
 if(!nm)return '';
 var t='🎯 '+nm.toLabel+' 직전 — '+nm.name+' '+nm.part+' '+nm.need+'석만 더 채우면 '+nm.badge+'!';
 if(others>0)t+=' (외 '+others+'곳)';
 return t;
}

/* ─────────────────────────── 빈 자리 승계 가능(후보 1명 이상) ─────────────────────────── */
function seatReady(s,seat){
 try{
  var ls=LS();if(!ls||!s||!seat)return false;
  var pp=s.proxyPol;var t=ls._t;
  if(t&&t.candidatesFor&&t.giveBlockReason){
   var cs=t.candidatesFor(s,pp,seat)||[];
   for(var i=0;i<cs.length;i++){if(!t.giveBlockReason(s,pp,seat,cs[i].node))return true;}
   return false;
  }
  if(ls.candidates){
   var c2=ls.candidates(seat.id,s)||[];
   for(var j=0;j<c2.length;j++)if(!c2[j].blocked)return true;
  }
 }catch(e){}
 return false;
}

/* ─────────────────────────── 집계 (읽기 전용 · 부작용 0) ─────────────────────────── */
function summarize0(s){
 var out={ok:false,total:0,full:0,substantial:0,influence:0,none:0,openBids:0,vacancies:0,vacancyReady:0,promotable:0,
  pressureActive:false,pressureAgency:'',near:null,nearList:0,actions:[],orgs:[]};
 try{
  s=s||STATE();if(!s||!s.player)return out;
  var pp=s.proxyPol;if(!pp||!pp.nodes)return out;
  out.ok=true;
  var hc=HC(),rc=RC(),lb=LB(),ls=LS();
  var arr=[];try{if(hc&&hc.collectProfiles)arr=hc.collectProfiles(s)||[];}catch(e0){arr=[];}
  var nearList=[];
  for(var i=0;i<arr.length;i++){
   var prof=arr[i].prof;if(!prof)continue;
   var ctl=null;try{ctl=(rc&&rc.controlOfProf)?rc.controlOfProf(s,prof):null;}catch(e1){ctl=null;}
   var stage=(ctl&&ctl.stage)||'none';
   out.total++;
   if(stage==='full')out.full++;else if(stage==='substantial')out.substantial++;else if(stage==='influence')out.influence++;else out.none++;
   var closed=false;
   try{
    if(hc&&hc.usageOf){
     var maxLv=prof.maxLevel||5;
     for(var lv=maxLv;lv>=1;lv--){
      var cap=(hc.capOf)?(+hc.capOf(s,prof,lv)||0):(+((prof.caps||{})[lv])||0);if(cap<=0)continue; /* [B302] 매출 연동 동적 정원 */
      var u=hc.usageOf(s,prof,lv,null,cap);
      if((+u.used||0)>=cap){closed=true;break;}
     }
    }
   }catch(e2){}
   out.orgs.push({key:prof.key,name:prof.name||'',track:prof.track,stage:stage,closed:closed});
   if(ctl){var nm=nearOf(ctl);if(nm){nm.key=prof.key;nm.name=prof.name||prof.id||'';nm.track=prof.track;nearList.push(nm);}}
  }
  nearList.sort(function(a,b){return (a.need-b.need)||(b.rank-a.rank)||_koCmpB305(a.name,b.name);});
  if(nearList.length){out.near=nearList[0];out.nearList=nearList.length;}
  /* 빈 자리(승계) — B278 */
  try{
   if(ls&&ls.open){
    var open=ls.open(s)||[];
    out.vacancies=open.length;
    for(var v=0;v<open.length;v++){if(seatReady(s,open[v]))out.vacancyReady++;}
   }
  }catch(e3){}
  /* 여유 정원 있는 승진 가능 노드 — B281 */
  try{
   if(hc&&hc.profileOfCareer&&hc.usageOf){
    for(var uid in pp.nodes){
     var nd=pp.nodes[uid];if(!nd||!nd.career||!nd.career.track)continue;
     if(nd.toOverflow)continue;
     var prof2=null;try{prof2=hc.profileOfCareer(s,nd.career);}catch(e4){prof2=null;}
     if(!prof2)continue;
     var lvNow=Math.floor(+nd.career.level||1);
     var maxLv2=prof2.maxLevel||5;
     if(lvNow>=maxLv2)continue;
     var nextLv=lvNow+1;
     var cap2=(hc.capOf)?(+hc.capOf(s,prof2,nextLv)||0):(+((prof2.caps||{})[nextLv])||0);if(cap2<=0)continue; /* [B302] 매출 연동 동적 정원 */
     var u2=hc.usageOf(s,prof2,nextLv,uid,cap2);
     if((+u2.used||0)<cap2)out.promotable++;
    }
   }
  }catch(e5){}
  /* 진행 입찰 — B284 */
  try{
   if(lb&&lb.boardOf){
    var board=lb.boardOf(s);
    if(board&&board.items){
     for(var b=0;b<board.items.length;b++)if(board.items[b]&&board.items[b].status==='open')out.openBids++;
    }
   }
  }catch(e6){}
  /* 외부 압박 활성 — B284 압박 카드 open 또는 B221 비선 수사 진행 */
  try{
   var pr=pp.lb284&&pp.lb284.pressure;
   if(pr&&pr.status==='open'){out.pressureActive=true;out.pressureAgency=pr.agency||'외부 압박';}
   else if(pp.inv&&pp.inv.id){out.pressureActive=true;out.pressureAgency='검찰 수사';}
  }catch(e7){}
  /* 지금 바로 할 수 있는 액션 — 최대 3줄 (우선순위: 장악 직전 → 빈 자리 승계 → 승진 가능 → 진행 입찰) */
  var acts=[];
  if(out.near){
   acts.push({id:'near',target:'#hc281-sec',focus:'.lc282[data-lc282-card="'+String(out.near.key).replace(/"/g,'\\"')+'"]',
    text:nearText(out.near,out.nearList-1)});
  }
  if(out.vacancyReady>0){
   acts.push({id:'vacancy',target:'#ls278-sec',focus:'',text:'👑 자리 물려주기 대기 '+out.vacancyReady+'건 — 빈 자리를 하위 심복에게 물려주기'});
  }
  if(out.promotable>0){
   acts.push({id:'promote',target:'#hc281-sec',focus:'',text:'📈 승진 가능 노드 '+out.promotable+'명 — 여유 정원 있는 다음 직급'});
  }
  if(out.openBids>0){
   acts.push({id:'bid',target:'#lb284-sec',focus:'',text:'📋 진행 입찰 '+out.openBids+'건 — 장악 우대 입찰 보드 열기'});
  }
  out.actions=acts.slice(0,MAX_ACTIONS);
  out.actionsTotal=acts.length;
 }catch(e){out.ok=false;}
 return out;
}
/* [B305] 렌더 1회 메모 — 현황판 카드와 접힘 섹션 요약이 같은 집계를 두 번 계산하지 않는다 */
function summarize(s){var m=null;try{m=root.__RW_PANEL_MEMO__||null;}catch(e){}if(m){if(Object.prototype.hasOwnProperty.call(m,'ov.sum'))return m['ov.sum'];return m['ov.sum']=summarize0(s);}return summarize0(s);}

/* ─────────────────────────── UI (360px 좁은 화면 넘침·잘림 0) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('ov285-css'))return;
  var st=document.createElement('style');st.id='ov285-css';
  st.textContent='.px-card .ov285{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:6px 8px;margin:5px 0 6px;font-size:11px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word;background:rgba(255,255,255,.02)}'+
   '.px-card .ov285-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;font-weight:800;font-size:11.5px;line-height:1.4}'+
   '.px-card .ov285-t{font-weight:800}'+
   '.px-card .ov285-sub{font-size:10px;font-weight:600;color:var(--quiet,#9aa3b2)}'+
   '.px-card .ov285-press{display:inline-block;max-width:100%;height:auto;min-height:0;white-space:normal;text-align:left;font-size:10px;font-weight:800;line-height:1.35;padding:2px 6px;border-radius:6px;border:1px solid #7a3030;background:rgba(255,90,90,.12);color:#ff8a8a;cursor:pointer;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .ov285-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin:5px 0 4px;min-width:0}'+
   '.px-card .ov285-stat{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;min-height:40px;margin:0;padding:3px 2px;border:1px solid var(--fill,#2a2f3a);border-radius:8px;background:rgba(255,255,255,.04);color:inherit;font:inherit;text-align:center;overflow-wrap:anywhere;word-break:break-word;cursor:pointer;-webkit-appearance:none;appearance:none}'+
   '.px-card .ov285-stat:active{transform:scale(.97)}'+
   '.px-card .ov285-stat[data-ov-zero="1"]{opacity:.75}'+
   '.px-card .ov285-n{display:block;font-size:14px;font-weight:800;line-height:1.15;color:var(--fg,#e5e7eb)}'+
   '.px-card .ov285-stat[data-ov-stat="full"] .ov285-n{color:#fbbf24}'+
   '.px-card .ov285-stat[data-ov-stat="substantial"] .ov285-n{color:#4ade80}'+
   '.px-card .ov285-stat[data-ov-stat="bids"] .ov285-n{color:#93c5fd}'+
   '.px-card .ov285-stat[data-ov-stat="vacancy"] .ov285-n{color:#c4b5fd}'+
   '.px-card .ov285-l{display:block;max-width:100%;font-size:9px;line-height:1.2;font-weight:700;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .ov285-chips{display:flex;flex-wrap:wrap;gap:6px;min-width:0;margin:2px 0 4px}'+
   '.px-card .ov285-chip{display:inline-flex;align-items:center;justify-content:center;max-width:100%;height:auto;min-height:32px;min-width:0;box-sizing:border-box;margin:0;padding:6px 10px;font-size:10.5px;font-weight:700;line-height:1.3;border-radius:99px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);color:var(--fg,#e5e7eb);white-space:nowrap;cursor:pointer;-webkit-appearance:none;appearance:none}'+
   '.px-card .ov285-chip.on{background:var(--key,#eaf2fa);color:var(--on-key,#0b1420);border-color:transparent}'+
   '.px-card .ov285-acts{display:flex;flex-direction:column;gap:3px;min-width:0}'+
   '.px-card .ov285-act{display:block;width:100%;max-width:100%;box-sizing:border-box;height:auto;min-height:0;text-align:left;white-space:normal;line-height:1.35;padding:5px 7px;font-size:10.5px;font-weight:700;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);color:var(--fg,#e5e7eb);overflow-wrap:anywhere;word-break:break-word;cursor:pointer}'+
   '.px-card .ov285-act[data-ov-act="near"]{border-color:#7a5a1a}'+
   '.px-card .ov285-empty{font-size:10px;line-height:1.35;color:var(--quiet,#9aa3b2);margin:2px 0}'+
   '.px-card .ov285-nofit{font-size:10px;line-height:1.35;color:#fbbf24;margin:3px 0 0}'+
   '.px-card .ov285-nofit[hidden]{display:none}'+
   '.px-card .ov285-flash{outline:2px solid #60a5fa;outline-offset:2px;border-radius:8px}'+
   /* [B289] 외부 압박 활성 — 접힌 섹션 헤더(요약줄)를 붉게 강조 */
   'section.sec.ov285-alert:not(.open)>.sec-h .sec-s{color:#ff8a8a;font-weight:800}'+
   'section.sec.ov285-alert:not(.open)>.sec-h{box-shadow:inset 0 0 0 1px #7a3030}';
  document.head.appendChild(st);
 }catch(e){}
}
/* [B289] 숫자 4칸 = <button> — 탭하면 필터/섹션 이동. data-ov-stat·data-ov-n 순서는 B285 규약 그대로
 *  (필터 칩 셀렉터 [data-ov-filter] 와 섞이지 않게 숫자 칸은 data-ov-stat 으로만 필터를 유도한다) */
function statHtml(id,label,n,jump,hint){
 n=Math.max(0,Math.floor(+n||0));
 var aria=label+' '+n+(hint?' — '+hint:'');
 return '<button type="button" class="ov285-stat" data-ov-stat="'+esc(id)+'" data-ov-n="'+n+'"'+(n===0?' data-ov-zero="1"':'')+' data-ov-jump="'+esc(jump||'')+'" title="'+esc(aria)+'" aria-label="'+esc(aria)+'"><b class="ov285-n" data-ov-num="'+esc(id)+'">'+n+'</b><span class="ov285-l">'+esc(label)+'</span></button>';
}
/* [B289] 접힌 섹션 헤더 요약 — 👑N 🔑N 📋N 🪑N (외부 압박 활성 시 「🚨 외부 압박 · 」 앞에) */
function secSum(s){
 try{
  s=s||STATE();
  var sm=summarize(s);
  if(!sm.ok)return '';
  var t=(sm.pressureActive?'🚨 외부 압박 · ':'')+'👑'+sm.full+' 🔑'+sm.substantial+' 📋'+sm.openBids+' 🪑'+sm.vacancies;
  return t.replace(/["<>]/g,'');
 }catch(e){return '';}
}
function overviewHtml(s){
 try{
  s=s||STATE();
  if(!s||!s.player)return '';
  var pp=s.proxyPol;if(!pp||!pp.nodes)return '';
  var sm=summarize(s);
  injectCss();
  var f=normFilter(curFilter);
  var h='<div class="ov285" id="ov285-card" data-ov285-card="1" data-ov285-filter="'+esc(f)+'">';
  h+='<div class="ov285-h"><span class="ov285-t">🗺️ 내 세력 현황</span><span class="ov285-sub" data-ov285-match="1">기관·기업 '+sm.total+'곳</span>';
  if(sm.pressureActive)h+='<button type="button" class="ov285-press" data-ov285-press="1" data-ov-jump="#lb284-sec" data-ov-focus=".lb284-press[data-lb284-press=&quot;1&quot;]">🚨 외부 압박 활성 — '+esc(sm.pressureAgency||'대응')+' 대응 필요</button>';
  h+='</div>';
  h+='<div class="ov285-stats">';
  h+=statHtml('full','👑 완전 장악',sm.full,'#hc281-sec','탭하면 완전 장악 기관·기업만 필터');
  h+=statHtml('substantial','🔑 실질 장악',sm.substantial,'#hc281-sec','탭하면 실질 장악 기관·기업만 필터');
  h+=statHtml('bids','📋 진행 입찰',sm.openBids,'#lb284-sec','탭하면 공공입찰 보드 열기');
  h+=statHtml('vacancy','🪑 빈 자리(승계)',sm.vacancies,'#ls278-sec','탭하면 빈 자리 승계 열기');
  h+='</div>';
  h+='<div class="ov285-chips" role="group" aria-label="기관·기업 장악 필터">';
  for(var i=0;i<FILTERS.length;i++){
   var c=FILTERS[i];var on=(c.id===f);
   h+='<button type="button" class="ov285-chip'+(on?' on':'')+'" data-ov-filter="'+esc(c.id)+'" aria-pressed="'+(on?'true':'false')+'">'+esc(c.label)+'</button>';
  }
  h+='</div>';
  if(sm.actions.length){
   h+='<div class="ov285-acts">';
   for(var j=0;j<sm.actions.length;j++){
    var a=sm.actions[j];
    h+='<button type="button" class="ov285-act" data-ov-act="'+esc(a.id)+'" data-ov-jump="'+esc(a.target)+'"'+(a.focus?(' data-ov-focus="'+esc(a.focus)+'"'):'')+' title="탭하면 해당 섹션으로 이동합니다">'+esc(a.text)+'</button>';
   }
   h+='</div>';
  }else{
   h+='<div class="ov285-empty" data-ov285-noact="1">지금 바로 할 수 있는 액션이 없습니다 — 라인을 키우거나 입찰·승진을 준비하세요.</div>';
  }
  h+='<div class="ov285-nofit" data-ov285-nofit="1" hidden>선택한 필터에 맞는 기관·기업이 없습니다 — [전체]를 눌러 모두 보세요.</div>';
  h+='</div>';
  scheduleApply();
  return h;
 }catch(e){return '';}
}

/* ─────────────────────────── 필터 · 점프 (클라이언트 DOM 즉시 반영) ─────────────────────────── */
function getFilter(){return normFilter(curFilter);}
function setFilter(id){curFilter=normFilter(id);return curFilter;}
function chipOnAttr(id){return normFilter(curFilter)===id;}
function applyFilter(){
 try{
  if(typeof document==='undefined'||!document.getElementById)return null;
  var card=document.getElementById('ov285-card');if(!card)return null;
  markAlert(card);
  var f=normFilter(curFilter);
  var sec=document.getElementById('hc281-sec');
  var orgs=sec?sec.querySelectorAll('.hc-org'):[];
  var total=orgs.length,shown=0;
  for(var i=0;i<orgs.length;i++){
   var o=orgs[i];var match=false;
   if(f==='all')match=true;
   else if(f==='closed')match=!!o.querySelector('.hc-b.hc-full');
   else{
    var lc=o.querySelector('.lc282[data-lc282-stage]');
    var stg=lc?(lc.getAttribute('data-lc282-stage')||'none'):'none';
    match=(stg===f);
   }
   if(o.style)o.style.display=match?'':'none';
   o.setAttribute('data-ov285-match',match?'1':'0');
   if(match){shown++;if(o.hasAttribute('data-ov285-hid'))o.removeAttribute('data-ov285-hid');}else{o.setAttribute('data-ov285-hid','1');}
  }
  var chips=card.querySelectorAll('[data-ov-filter]');
  for(var c=0;c<chips.length;c++){
   var on=(chips[c].getAttribute('data-ov-filter')===f);
   if(on)chips[c].classList.add('on');else chips[c].classList.remove('on');
   chips[c].setAttribute('aria-pressed',on?'true':'false');
  }
  card.setAttribute('data-ov285-filter',f);
  card.setAttribute('data-ov285-shown',String(shown));
  card.setAttribute('data-ov285-total',String(total));
  var mEl=card.querySelector('[data-ov285-match]');
  if(mEl)mEl.textContent=(f==='all')?('기관·기업 '+total+'곳'):('표시 '+shown+' / '+total+'곳');
  var nf=card.querySelector('[data-ov285-nofit]');
  if(nf){
   if(f!=='all'&&shown===0){nf.removeAttribute('hidden');if(nf.style)nf.style.display='';}
   else{nf.setAttribute('hidden','');if(nf.style)nf.style.display='none';}
  }
  return {filter:f,total:total,shown:shown};
 }catch(e){return null;}
}
/* [B289] 외부 압박 활성 → 접힌 섹션 헤더에 ov285-alert 클래스(붉은 요약줄) */
function markAlert(card){
 try{
  card=card||document.getElementById('ov285-card');
  if(!card||!card.closest)return;
  var sec=card.closest('section.sec');if(!sec||!sec.classList)return;
  var on=!!card.querySelector('[data-ov285-press="1"]');
  if(on)sec.classList.add('ov285-alert');else sec.classList.remove('ov285-alert');
 }catch(e){}
}
function scheduleApply(){
 try{
  if(typeof document==='undefined'||!document.getElementById)return;
  if(_applyTimer!=null)return;
  _applyTimer=setTimeout(function(){_applyTimer=null;try{applyFilter();}catch(e){}},0);
 }catch(e){}
}
function jumpTo(sel,focusSel){
 try{
  if(typeof document==='undefined'||!document.querySelector)return false;
  sel=String(sel||'');if(!sel)return false;
  var el=null;try{el=document.querySelector(sel);}catch(e0){el=null;}
  if(!el)return false;
  /* 대상과 그의 상위 <details> 모두 펼침(app 의 toggle 기록으로 재렌더에도 유지) */
  var cur=el,g=0;
  while(cur&&cur.nodeType===1&&g++<24){
   if(cur.tagName==='DETAILS'&&!cur.open){try{cur.open=true;}catch(e1){}}
   cur=cur.parentElement;
  }
  var f=null;
  if(focusSel){
   try{f=document.querySelector(focusSel);}catch(e2){f=null;}
   if(f&&f.getClientRects&&f.getClientRects().length===0){
    setFilter('all');applyFilter();
    try{f=document.querySelector(focusSel);}catch(e3){f=null;}
   }
  }
  var tgt=f||el;
  try{if(tgt.scrollIntoView)tgt.scrollIntoView({block:'center',inline:'nearest'});}catch(e4){try{tgt.scrollIntoView();}catch(e5){}}
  try{
   if(tgt.classList){
    tgt.classList.add('ov285-flash');
    setTimeout(function(){try{tgt.classList.remove('ov285-flash');}catch(e6){}},FLASH_MS);
   }
  }catch(e7){}
  return true;
 }catch(e){return false;}
}
function onClick(ev){
 try{
  var t=ev&&ev.target;
  var el=(t&&t.closest)?t.closest('[data-ov-filter],[data-ov-jump],[data-ov-stat]'):null;
  if(!el)return;
  var f=el.getAttribute('data-ov-filter');
  var st=el.getAttribute('data-ov-stat');
  var j=el.getAttribute('data-ov-jump');
  if(f==null&&(st==='full'||st==='substantial'))f=st; /* [B289] 숫자 칸 👑 완전/🔑 실질 = 같은 이름의 필터 */
  if(f!=null){
   if(ev.preventDefault)ev.preventDefault();
   setFilter(f);applyFilter();
   if(!j)return; /* [B289] 숫자 칸처럼 필터+이동을 함께 가진 버튼은 아래 jump 도 실행 */
  }
  if(j){
   if(ev.preventDefault)ev.preventDefault();
   var done=jumpTo(j,el.getAttribute('data-ov-focus')||'');
   if(!done){try{if(root.RW_APP&&root.RW_APP.toast)root.RW_APP.toast('이동할 섹션이 아직 없습니다');}catch(eT){}}
  }
 }catch(e){}
}
function bind(){
 if(_bound)return;
 if(typeof document==='undefined'||!document.addEventListener)return;
 _bound=true;
 document.addEventListener('click',onClick,false);
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,VERSION:VERSION,DAY_MIN:DAY_MIN,MAX_ACTIONS:MAX_ACTIONS,FLASH_MS:FLASH_MS,
 FILTERS:FILTERS,MID_PCT_MIN:MID_PCT_MIN,NEAR_MID_MAX:NEAR_MID_MAX,NEAR_TOP_MAX:NEAR_TOP_MAX,
 nearOf:nearOf,nearText:nearText,seatReady:seatReady,summarize:summarize,
 overviewHtml:overviewHtml,panelHtml:overviewHtml,
 secSum:secSum,markAlert:markAlert,
 getFilter:getFilter,setFilter:setFilter,chipOnAttr:chipOnAttr,applyFilter:applyFilter,scheduleApply:scheduleApply,jumpTo:jumpTo,
 injectCss:injectCss,bind:bind
};
root.RW_LINE_OVERVIEW=API;
if(typeof document!=='undefined'){
 try{injectCss();}catch(eC){}
 try{bind();}catch(eB){}
 try{document.addEventListener('DOMContentLoaded',function(){try{bind();applyFilter();}catch(eD){}},{once:true});}catch(eD2){}
}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
