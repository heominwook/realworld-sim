/* [B314] 🗂️ 내 라인 · 조직도 — 가독성·검색 전면 개편 (독립 모듈 · B310 이후 로드 · engine-*.js 무수정)
 *  - 실제 43세 세이브(897노드)에서 "보기가 너무 힘들고, 원하는 걸 찾기도 너무 힘들다" 지적을 해소:
 *    ① 상단 통합 검색바 #lc314-search — 이름 · 소속 기업/기관명 · 직급/보직 · 차수(1차·2차…) 즉시 부분 일치(대소문자 무시, 여러 단어 AND) + ✕ 지우기(40px)
 *       결과 건수(예: "검색 결과 14 / 897명") 실시간 표시 · 입력 즉시(고정 인덱스 + 목록 innerHTML 패치 → 전체 재렌더 없음)
 *    ② 원탭 필터 칩(전 칩 min-height 36px · 가로 스크롤) — 전체 · 1차 · 👑 임원·대표 · 🏛️ 공직 · ⬆️ 승진 가능 · 🪂 낙하산 · ⚠️ 위기/주의
 *    ③ 3가지 보기 모드 — 🌳 계층 보기(1차 직속부터 · 자식 기본 접힘) / 🏢 기업·기관별(소속별 그룹 · 인원 내림차순) / 👑 핵심 인물(대표·임원·본부장·고위 공직·장악 핵심)
 *    ④ 슬림 리스트 행([차수] 이름 · 소속·직급(보직) · 배지 1개) + 행을 탭했을 때만 기존 상세 패널(승진 지원·특채 초대·보기·퇴사·꼬리 자르기·자리 승계·오너 승인 등) 열림 · 다른 행을 누르면 이전 상세 자동 닫힘(단일 열림)
 *  - 기존 기능·액션 100% 보존: 기존 조직도 카드 안의 현황판(ov285)·자리 승계(ls278)·직급 정원/지배구조(hc281)·공공입찰(lb284)·자동 운영(px275)·최근 자율 사건·안내문은
 *    접힘 <details id="oc314-more"> 안에 원문 그대로 보존(액션 data-a·문구·동작 무수정). 새 UI 액션은 모두 data-a="pxAct" data-k="oc314…" 로 기존 액션 체계를 따른다.
 *  - 성능: 상호작용(검색·칩·모드·행 열기·가지 펼침·더 보기)은 전부 클라이언트 DOM 패치(전체 renderScreen 없음) → longtask 0 · 검색 반응 ≤ 30ms.
 *  - B290 「🎭 내 라인 양방향 빠른 이동」(jumpToLine) 호환: LC.uiState 를 우리 상태(ST) 프록시로 연결 + 각 행에 data-lc-tn=uid 유지.
 */
(function(root){'use strict';
var VERSION='b314-1.0.0';
var LS_N=40, LS_STEP=40;      /* 결과 목록 첫 표시 수 · 더 보기 단위 */
var GRP_N=20, GRP_STEP=20;    /* 기업·기관별 그룹 첫 표시 수 · 더 보기 단위 */
var DAY_MIN=1440;

/* UI 상태(세션) — 세이브에는 저장하지 않는다(전면 개편 전 기본값: 계층 보기 · 전체 · 검색어 없음 · 자식 접힘) */
var ST={mode:'tree',chip:'all',q:'',expand:{},open:null,grpOpen:{},grpN:{},showN:LS_N,moreOpen:false,toolOpen:{}};

function CORE(){return root.RW_PROXY_POL||null;}
function LC(){return root.RW_LINE_CAREER||null;}
function HC(){return root.RW_LINE_HEADCOUNT||null;}
function CTL(){return root.RW_LINE_CONTROL||null;}
function SIM(){return root.RW_SIM||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function clamp(n,a,b){n=+n||0;return Math.max(a,Math.min(b,n));}
var _coll=null;
function koCmp(a,b){try{if(typeof Intl!=='undefined'&&Intl.Collator){if(!_coll)_coll=new Intl.Collator('ko');return _coll.compare(String(a),String(b));}}catch(e){}a=String(a);b=String(b);return a<b?-1:(a>b?1:0);}

var CHIP_LABEL={all:'전체',d1:'1차',exec:'👑 임원·대표',pub:'🏛️ 공직',promo:'⬆️ 승진 가능',para:'🪂 낙하산',warn:'⚠️ 위기/주의'};
var CHIP_ORDER=['all','d1','exec','pub','promo','para','warn'];
var MODES=[['tree','🌳 계층 보기'],['org','🏢 기업·기관별'],['core','👑 핵심 인물']];

/* ═══════════════════════════ CSS ═══════════════════════════ */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('oc314-css'))return;
  var css=''+
   '.px-card .oc314-top{margin:8px 0 0;min-width:0}'+
   '.px-card .oc314-search{display:flex;align-items:center;gap:4px;background:var(--fill);border-radius:14px;padding:3px 3px 3px 10px;min-height:46px;min-width:0}'+
   '.px-card .oc314-si{flex:0 0 auto;font-size:13px;line-height:1}'+
   '.px-card .oc314-input{flex:1 1 auto;min-width:0;height:40px;border:0;background:transparent;color:var(--text);font-family:inherit;font-size:13.5px;font-weight:700;outline:none;padding:0 2px}'+
   '.px-card .oc314-input::placeholder{color:var(--quiet);font-weight:600;font-size:12px;opacity:1}'+
   '.px-card .oc314-clr{flex:0 0 auto;min-width:40px;min-height:40px;border:0;border-radius:12px;background:var(--fill2);color:var(--text);font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;padding:0}'+
   '.px-card .oc314-count{margin:6px 2px 0;font-size:11.5px;font-weight:700;color:var(--quiet);line-height:1.35}'+
   '.px-card .oc314-count b{color:var(--text);font-weight:800}'+
   '.px-card .oc314-chips{display:flex;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;touch-action:pan-x;overscroll-behavior-x:contain;padding:6px 0 2px;min-width:0;scrollbar-width:none}'+
   '.px-card .oc314-chips::-webkit-scrollbar{display:none}'+
   '.px-card .oc314-chip{flex:0 0 auto;min-height:36px;padding:0 12px;border:0;border-radius:99px;background:var(--fill);color:var(--quiet);font-family:inherit;font-weight:800;font-size:12px;white-space:nowrap;cursor:pointer}'+
   '.px-card .oc314-chip.on{background:var(--key);color:var(--on-key)}'+
   '.px-card .oc314-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0 0}'+
   '.px-card .oc314-mode{min-height:40px;padding:3px 4px;border:0;border-radius:12px;background:var(--fill);color:var(--quiet);font-family:inherit;font-weight:800;font-size:11.5px;line-height:1.25;cursor:pointer}'+
   '.px-card .oc314-mode.on{background:var(--key);color:var(--on-key)}'+
   '.px-card .oc314-list{margin-top:8px;min-width:0}'+
   '.px-card .oc314-item{min-width:0}'+
   '.px-card .oc314-line{display:flex;align-items:stretch;margin:5px 0 0;min-width:0}'+
   '.px-card .oc314-caret{flex:0 0 36px;width:36px;min-height:50px;border:0;border-radius:12px 0 0 12px;background:var(--fill2);color:var(--text);font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;padding:0;line-height:1}'+
   '.px-card .oc314-caret-off{display:flex;align-items:center;justify-content:center;flex:0 0 36px;width:36px;min-height:50px;color:var(--quiet);font-size:10px}'+
   '.px-card .oc314-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;align-items:stretch;gap:1px;border:0;border-radius:12px;background:var(--fill);color:var(--text);padding:7px 10px;min-height:50px;text-align:left;cursor:pointer;font-family:inherit}'+
   '.px-card .oc314-caret + .oc314-main{border-radius:0 12px 12px 0}'+
   '.px-card .oc314-main[aria-expanded="true"]{box-shadow:inset 0 0 0 2px #82A8FF}'+
   '.px-card .oc314-l1{display:flex;align-items:center;gap:6px;min-width:0}'+
   '.px-card .oc314-dp{flex:0 0 auto;font-size:10px;font-weight:800;padding:2px 6px;border-radius:7px;background:var(--fill2);color:var(--quiet);line-height:1.3}'+
   '.px-card .oc314-nm{flex:0 1 auto;min-width:0;font-size:14px;font-weight:800;line-height:1.3;overflow-wrap:anywhere}'+
   '.px-card .oc314-bd{flex:0 0 auto;margin-left:auto;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:99px;background:var(--fill2);color:var(--text);white-space:nowrap;line-height:1.3}'+
   '.px-card .oc314-bd.good{color:var(--green)}'+
   '.px-card .oc314-bd.warn{color:var(--amber)}'+
   '.px-card .oc314-l2{font-size:11.5px;font-weight:600;color:var(--quiet);line-height:1.35;overflow-wrap:anywhere;word-break:keep-all}'+
   '.px-card .oc314-detail{margin:6px 0 2px 8px;padding:8px 8px 6px;border-left:3px solid var(--fill2);border-radius:0 12px 12px 0;background:rgba(255,255,255,.03);min-width:0}'+
   '.px-card .oc314-detail > .px-node{border:0;padding:0;margin:0;border-radius:0}'+
   '.px-card .oc314-kids{margin:0 0 2px 10px;padding-left:8px;border-left:2px solid var(--fill2);min-width:0}'+
   '.px-card .oc314-grp{min-width:0}'+
   '.px-card .oc314-gh{display:flex;align-items:center;gap:6px;width:100%;min-height:50px;border:0;border-radius:12px;background:var(--fill);color:var(--text);padding:7px 10px;text-align:left;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;margin:5px 0 0}'+
   '.px-card .oc314-gk{flex:0 0 auto;width:12px;text-align:center;font-size:11px;color:var(--quiet)}'+
   '.px-card .oc314-gn{flex:1 1 auto;min-width:0;line-height:1.3;overflow-wrap:anywhere}'+
   '.px-card .oc314-gn .tag{font-size:10px;padding:1px 6px}'+
   '.px-card .oc314-gc{flex:0 0 auto;font-size:11.5px;font-weight:800;color:var(--quiet)}'+
   '.px-card .oc314-gkids{margin:2px 0 2px 10px;padding-left:8px;border-left:2px solid var(--fill2);min-width:0}'+
   '.px-card .oc314-more{margin:12px 0 2px;border-radius:14px;background:var(--fill);min-width:0}'+
   '.px-card .oc314-more > summary{list-style:none;min-height:46px;display:flex;align-items:center;gap:6px;padding:8px 10px;cursor:pointer;font-size:12.5px;font-weight:800;color:var(--text);line-height:1.35;flex-wrap:wrap}'+
   '.px-card .oc314-more > summary::-webkit-details-marker{display:none}'+
   '.px-card .oc314-more > summary::before{content:"▸";flex:0 0 auto;font-size:10px;color:var(--quiet)}'+
   '.px-card .oc314-more[open] > summary::before{content:"▾"}'+
   '.px-card .oc314-more > summary .tag{font-size:10.5px;font-weight:700}'+
   '.px-card .oc314-morebody{padding:2px 8px 8px;min-width:0}'+
   '.px-card .oc314-empty{padding:14px 8px;text-align:center;font-size:12.5px;color:var(--quiet)}'+
   '.px-card .oc314-morebtn{display:block;width:100%;min-height:44px;margin:6px 0 0;border:0;border-radius:12px;background:var(--fill);color:var(--text);font-family:inherit;font-weight:800;font-size:12.5px;cursor:pointer}';
  var st=document.createElement('style');st.id='oc314-css';st.textContent=css;document.head.appendChild(st);
 }catch(e){}
}

/* ═══════════════════════════ 인덱스(검색·필터·모드 공용) ═══════════════════════════ */
var IDX=null;
function ctlStageOf(s,c){
 try{var C=CTL();if(C&&C.controlForCareer&&c){var ct=C.controlForCareer(s,c);return ct||null;}}catch(e){}
 return null;
}
function buildIndex(s){
 var pp=s&&s.proxyPol;var nodes=pp&&pp.nodes;if(!nodes)return null;
 var L=LC();if(!L||!L.TRACKS)return null;
 var now=(s&&s.clock)||0;
 var memoPrev=root.__RW_PANEL_MEMO__;var memoOwn=false;
 if(!memoPrev){try{root.__RW_PANEL_MEMO__={};memoOwn=true;}catch(e0){}}
 try{
  var uids=Object.keys(nodes);
  var list=[],byId={},entTop={},entCtl={},entName={};
  for(var i=0;i<uids.length;i++){
   var uid=uids[i],node=nodes[uid];if(!node)continue;
   var d=clamp(node.depth||1,1,5);
   var kids=[];try{var ch=node.children||[];for(var ki=0;ki<ch.length;ki++)if(nodes[ch[ki]])kids.push(ch[ki]);}catch(eK){}
   var c=null,T=null,lv=0,rank='',post='',label='',ref=null;
   if(node.career&&L.TRACKS[node.career.track]){
    try{c=L.careerOf(node);}catch(eC){c=node.career;}
    if(c&&c.track)T=L.TRACKS[c.track];
    if(!T){c=null;}
    else{
     lv=clamp(Math.floor(+c.level||1),1,T.maxLevel);
     try{rank=L.rankNameOf(c)||'';}catch(eR){}
     try{post=(L.postOf?L.postOf(c):(c.post||''))||'';}catch(eP){}
     try{label=L.careerLabel(c)||'';}catch(eL){}
     try{ref=L.entityRef?L.entityRef(c):null;}catch(eE){}
    }
   }
   var entKey='none',entN='미취업',entI='💼',entTr='',entId='';
   if(c&&T){
    if(c.track==='diplo'){entN='외교부';entI='🌐';entTr='diplo';entKey='diplo';entId='diplo';}
    else if(c.track==='legal'){entN='검찰';entI='⚖️';entTr='legal';entKey='legal';entId='legal';}
    else{
     entTr=c.track;entId=(ref&&ref.id!=null?String(ref.id):String(c.corpId||c.entity||''));
     entN=(ref&&ref.name)||(T.name||entN);entI=(c.track==='pubcorp'?'🏛️':'🏢');
     entKey=c.track+'|'+entId;
    }
   }
   var off=(node.office&&now<(node.office.until||0))?node.office:null;
   var isTop=!!(c&&T&&((c.track==='corp'&&lv>=9)||(c.track==='pubcorp'&&lv>=8)||(c.track==='diplo'&&lv>=8)||(c.track==='legal'&&lv>=7)));
   var isExec=!!(c&&T&&((c.track==='corp'&&lv>=6)||(c.track==='pubcorp'&&lv>=6)));
   var isPub=!!(c&&(c.track==='diplo'||c.track==='legal'))||!!off;
   var isSenior=!!(c&&((c.track==='diplo'&&lv>=5)||(c.track==='legal'&&lv>=5)))||!!off;
   var postHead=/본부장/.test(post);
   var para=!!(c&&c.hireKind==='parachute');
   var loy=d===1?100:clamp(node.loyalty==null?0:node.loyalty,0,100);
   var loss=node.lossStreak||0;
   var exp=+node.exposure||0;
   var crisis=(loss>=2)||(loss>=1&&(loy<30||(node.funds||0)<10));
   var rivalOn=!!(node.rival&&node.rival.upperUid&&node.rival.until&&now<node.rival.until);
   var warn=!!(crisis||rivalOn||loy<40||loss>=1); /* ⚠️ 위기/주의 — 몰락 위기·상위 격제·지시 거부 임박(충성 40 미만)·연패 */
   var e={uid:uid,name:String(node.name||''),depth:d,parent:node.parentUid||'',kids:kids,kidsN:kids.length,loy:Math.round(loy),
    hasC:!!(c&&T),track:(c&&T)?c.track:'',lv:lv,max:T?T.maxLevel:0,label:label,rank:rank,post:post,
    entKey:entKey,entName:entN,entIcon:entI,entTrack:entTr,entId:entId,
    top:isTop,exec:isExec,pub:isPub,senior:isSenior,postHead:postHead,para:para,warn:warn,crisis:crisis,rivalOn:rivalOn,exp:exp,
    promo:false,core:false,coreTier:99,ctlCore:false,ctlStage:'',officeLabel:off?((off.icon||'🎩')+' '+off.label):''};
   /* ⬆️ 승진 가능 — 최고직급 미도달 + 최고자리 선점 없음 + 직급 TO 여유 */
   if(c&&T&&lv<T.maxLevel){
    var blocked=false;
    try{if(lv+1>=T.maxLevel&&L.topSeatHolders){var hold=L.topSeatHolders(s,c,uid);if(hold&&hold.length)blocked=true;}}catch(eS){}
    if(!blocked){try{var H=HC();if(H&&H.blockReason){if(H.blockReason(s,c,lv+1,uid))blocked=true;}}catch(eT){}}
    e.promo=!blocked;
   }
   /* 장악률(기관·기업별 1회 계산) + 그 기관·기업 최고직급(장악 핵심 후보) */
   if(c&&T){
    if(!entCtl[entKey]){entCtl[entKey]=ctlStageOf(s,c)||{stage:'none'};entName[entKey]=entN;}
    var ct=entCtl[entKey];e.ctlStage=(ct&&ct.stage)||'none';
    var best=entTop[entKey];
    if(!best||lv>best.lv||(lv===best.lv&&d<best.depth))entTop[entKey]={uid:uid,lv:lv,depth:d};
   }
   list.push(e);byId[uid]=e;
  }
  /* 장악 핵심 — 실질/완전 장악 기관·기업의 최고직급자 */
  for(var ek in entTop){
   var stg=entCtl[ek]&&entCtl[ek].stage;
   if(stg==='substantial'||stg==='full'){
    var te=byId[entTop[ek].uid];if(te){te.ctlCore=true;}
   }
  }
  var counts={all:list.length,d1:0,exec:0,pub:0,promo:0,para:0,warn:0,core:0};
  for(var n=0;n<list.length;n++){
   var en=list[n];
   en.core=!!(en.top||en.exec||en.senior||en.postHead||en.ctlCore);
   if(en.core)en.coreTier=en.top?0:(en.exec?1:(en.senior?2:(en.postHead?3:4)));
   if(en.depth===1)counts.d1++;
   if(en.exec)counts.exec++;
   if(en.pub)counts.pub++;
   if(en.promo)counts.promo++;
   if(en.para)counts.para++;
   if(en.warn)counts.warn++;
   if(en.core)counts.core++;
   /* 배지 1개 */
   var bd;
   if(en.warn)bd={t:(en.crisis?'⚠️ 위기':'⚠️ 주의'),c:'warn'};
   else if(en.depth===1)bd={t:'👑 충성 100%',c:'good'};
   else if(en.para)bd={t:'🪂 낙하산',c:'warn'};
   else if(en.top)bd={t:'👑 '+(en.track==='corp'?'대표':(en.track==='pubcorp'?'기관장':(en.track==='diplo'?'장관':'검찰총장'))),c:'good'};
   else if(en.exec)bd={t:'⭐ 임원',c:'good'};
   else if(en.senior)bd={t:'🏛️ 고위 공직',c:'good'};
   else if(en.ctlCore)bd={t:'🔑 장악 핵심',c:'good'};
   else if(en.postHead)bd={t:'📌 본부장',c:'good'};
   else if(en.officeLabel)bd={t:'🎩 공직',c:'good'};
   else bd={t:'충성 '+en.loy+'%',c:''};
   en.bd=bd;
   /* 검색어(소문자 부분 일치) */
   var trName=(en.hasC&&L.TRACKS[en.track])?L.TRACKS[en.track].name:'';
   var parts=[en.name,en.label,en.rank,en.post,en.depth+'차',en.entName,trName,en.officeLabel];
   if(en.track==='legal')parts.push('검찰 법조 사정 검사');
   if(en.track==='diplo')parts.push('외교부 외교 행정부');
   if(en.hasC)parts.push(en.track==='pubcorp'?'공기업 공단 공공기관':(en.track==='corp'?'대기업 금융 기업 회사':''));
   if(en.top)parts.push('대표 대표이사 ceo 수장 기관장 장관 검찰총장');
   if(en.exec)parts.push('임원');
   if(en.pub)parts.push('공직 공무원');
   if(en.senior)parts.push('고위 공직');
   if(en.postHead)parts.push('본부장');
   if(en.para)parts.push('낙하산');
   if(en.promo)parts.push('승진 승진가능');
   if(en.warn)parts.push('위기 주의');
   if(en.ctlCore)parts.push('장악 핵심');
   if(!en.hasC)parts.push('미취업 무직');
   en.hay=parts.join(' ').toLowerCase().replace(/\s+/g,' ');
  }
  var core=list.filter(function(x){return x.core;});
  var groups=buildGroups(list);
  return {s:s,n:list.length,list:list,byId:byId,counts:counts,core:core,groups:groups,entCtl:entCtl};
 }catch(eB){
  try{if(root.console&&console.warn)console.warn('B314 index',eB);}catch(e0){}
  return null;
 }finally{if(memoOwn){try{root.__RW_PANEL_MEMO__=null;}catch(eR){}}}
}
function buildGroups(list){
 var g={},order=[];
 for(var i=0;i<list.length;i++){
  var e=list[i];var k=e.hasC?e.entKey:'none';
  if(!g[k]){g[k]={key:k,name:e.hasC?e.entName:'미취업',icon:e.hasC?e.entIcon:'💼',track:e.entTrack,id:e.entId,members:[],stage:''};order.push(k);}
  g[k].members.push(e);
  if(e.ctlStage&&e.ctlStage!=='none')g[k].stage=e.ctlStage;
 }
 var arr=[];for(var j=0;j<order.length;j++)arr.push(g[order[j]]);
 for(var a=0;a<arr.length;a++){arr[a].members.sort(function(x,y){return (y.lv-x.lv)||(x.depth-y.depth)||koCmp(x.name,y.name)||koCmp(x.uid,y.uid);});}
 arr.sort(function(x,y){if(x.key==='none')return 1;if(y.key==='none')return -1;return (y.members.length-x.members.length)||koCmp(x.name,y.name);});
 return arr;
}
function ensureIdx(s0){
 var s=s0||STATE();if(!s||!s.proxyPol)return null;
 var n=0;try{n=Object.keys(s.proxyPol.nodes||{}).length;}catch(e){n=0;}
 if(IDX&&IDX.s===s&&IDX.n===n)return IDX;
 IDX=buildIndex(s);
 return IDX;
}

/* ═══════════════════════════ 필터·정렬·뷰 ═══════════════════════════ */
function normQ(q){return String(q==null?'':q).trim().toLowerCase().replace(/\s+/g,' ');}
function chipOk(e,chip){
 switch(chip){
  case 'd1':return e.depth===1;
  case 'exec':return !!e.exec;
  case 'pub':return !!e.pub;
  case 'promo':return !!e.promo;
  case 'para':return !!e.para;
  case 'warn':return !!e.warn;
  default:return true;
 }
}
function qOk(e,q){
 if(!q)return true;
 var t=q.split(' ');
 for(var i=0;i<t.length;i++){if(t[i]&&e.hay.indexOf(t[i])<0)return false;}
 return true;
}
function flatCmp(a,b){return (a.depth-b.depth)||(b.lv-a.lv)||koCmp(a.name,b.name)||koCmp(a.uid,b.uid);}
function coreCmp(a,b){return (a.coreTier-b.coreTier)||(a.depth-b.depth)||(b.lv-a.lv)||koCmp(a.name,b.name);}
function viewOf(ix){
 var q=normQ(ST.q),chip=ST.chip||'all',mode=ST.mode||'tree';
 if(mode==='tree'&&!q&&chip==='all')return {kind:'tree'};
 if(mode==='org'&&!q&&chip==='all')return {kind:'org'};
 var base=(mode==='core')?ix.core:ix.list;
 var res=[];
 for(var i=0;i<base.length;i++){var e=base[i];if(chipOk(e,chip)&&qOk(e,q))res.push(e);}
 res.sort(mode==='core'?coreCmp:flatCmp);
 return {kind:'result',list:res,baseTotal:base.length,q:q,chip:chip,mode:mode};
}
function countHtml(v,ix){
 var tot=ix.list.length;
 if(v.kind==='tree')return '전체 <b>'+tot+'</b>명 · 1차 '+ix.counts.d1+'명';
 if(v.kind==='org')return '기업·기관 <b>'+ix.groups.length+'</b>곳 · 전체 '+tot+'명';
 var n=v.list.length;var q=normQ(ST.q);
 if(q)return '검색 결과 <b>'+n+'</b> / '+v.baseTotal+'명';
 if(v.chip&&v.chip!=='all')return esc(CHIP_LABEL[v.chip]||'')+' <b>'+n+'</b> / '+v.baseTotal+'명';
 if(v.mode==='core')return '👑 핵심 인물 <b>'+n+'</b> / '+v.baseTotal+'명';
 return '전체 <b>'+n+'</b>명';
}

/* ═══════════════════════════ HTML 조각 ═══════════════════════════ */
function caretHtml(e,expanded){
 if(!e.kidsN)return '<span class="oc314-caret-off" aria-hidden="true">·</span>';
 return '<button type="button" class="oc314-caret'+(expanded?' open':'')+'" data-a="pxAct" data-k="oc314Fold" data-uid="'+esc(e.uid)+'" aria-expanded="'+(expanded?'true':'false')+'" aria-label="'+esc(e.name+' 하위 '+e.kidsN+'명 '+(expanded?'접기':'펼치기'))+'">'+(expanded?'▾':'▸')+'</button>';
}
function mainHtml(e,tree,openDetail){
 var l2=e.hasC?e.label:'미취업';
 if(e.officeLabel)l2+=' · '+e.officeLabel;
 if(tree&&e.kidsN>0)l2+=' · 하위 '+e.kidsN+'명';
 return '<button type="button" class="oc314-main" data-a="pxAct" data-k="oc314Open" data-uid="'+esc(e.uid)+'" aria-expanded="'+(openDetail?'true':'false')+'">'+
  '<span class="oc314-l1"><span class="oc314-dp">'+e.depth+'차</span><span class="oc314-nm">'+esc(e.name)+'</span><span class="oc314-bd'+(e.bd.c?' '+e.bd.c:'')+'">'+esc(e.bd.t)+'</span></span>'+
  '<span class="oc314-l2">'+esc(l2)+'</span></button>';
}
function detailHtmlFor(uid){
 try{
  var s=STATE(),C=CORE();if(!C||!C.nodeDetailHtml)return '';
  /* 렌더 세대 메모(IDX.mem)를 재사용해 ensureLine·직위 라벨 등 반복 계산을 건너뛴다 — 같은 렌더 세대 안에서만 유효 */
  var prev=root.__RW_PANEL_MEMO__;var use=(IDX&&IDX.s===s&&IDX.mem)?IDX.mem:null;
  if(use)root.__RW_PANEL_MEMO__=use;
  var h='';
  try{h=C.nodeDetailHtml(uid,s)||'';}finally{if(use)root.__RW_PANEL_MEMO__=prev;}
  if(!h)return '';
  return '<div class="oc314-detail" data-oc-detail="'+esc(uid)+'">'+h+'</div>';
 }catch(e){return '';}
}
function itemTreeHtml(ix,e){
 var openDetail=(ST.open===e.uid);
 var expanded=!!ST.expand[e.uid]&&e.kidsN>0;
 var h='<div class="oc314-item" data-oc-item="'+esc(e.uid)+'" data-lc-tn="'+esc(e.uid)+'" data-oc-d="'+e.depth+'">';
 h+='<div class="oc314-line">'+caretHtml(e,expanded)+mainHtml(e,true,openDetail)+'</div>';
 if(openDetail)h+=detailHtmlFor(e.uid);
 if(expanded)h+='<div class="oc314-kids">'+kidsHtml(ix,e)+'</div>';
 h+='</div>';
 return h;
}
function kidsHtml(ix,e){
 var h='';
 for(var i=0;i<e.kids.length;i++){var k=ix.byId[e.kids[i]];if(k)h+=itemTreeHtml(ix,k);}
 return h;
}
function itemFlatHtml(ix,e){
 var openDetail=(ST.open===e.uid);
 var h='<div class="oc314-item" data-oc-item="'+esc(e.uid)+'" data-lc-tn="'+esc(e.uid)+'" data-oc-d="'+e.depth+'">';
 h+='<div class="oc314-line">'+mainHtml(e,false,openDetail)+'</div>';
 if(openDetail)h+=detailHtmlFor(e.uid);
 h+='</div>';
 return h;
}
function treeInner(ix){
 var s=ix.s;var roots=[];
 try{(s.player.subordinates||[]).forEach(function(sb){var u=sb&&sb.uid;var e=ix.byId[u];if(e&&e.depth===1&&roots.indexOf(u)<0)roots.push(u);});}catch(eR){}
 if(!roots.length){for(var i=0;i<ix.list.length;i++){var e=ix.list[i];if(e.depth===1&&!e.parent)roots.push(e.uid);}}
 if(!roots.length)return '<div class="oc314-empty">먼저 [심복 모집]으로 1차 직속 심복을 영입하면 내 라인이 시작됩니다.</div>';
 var h='';for(var r=0;r<roots.length;r++){var re=ix.byId[roots[r]];if(re)h+=itemTreeHtml(ix,re);}
 return h;
}
function orgInner(ix){
 var h='';
 for(var gi=0;gi<ix.groups.length;gi++){
  var g=ix.groups[gi];var open=!!ST.grpOpen[g.key];
  var lim=Math.max(GRP_N,ST.grpN[g.key]||GRP_N);
  var stg=(g.stage==='full')?'👑 완전 장악':((g.stage==='substantial')?'🔑 실질 장악':'');
  h+='<div class="oc314-grp" data-oc-grp="'+esc(g.key)+'">';
  h+='<button type="button" class="oc314-gh" data-a="pxAct" data-k="oc314Grp" data-g="'+esc(g.key)+'" aria-expanded="'+(open?'true':'false')+'">'+
     '<span class="oc314-gk">'+(open?'▾':'▸')+'</span>'+
     '<span class="oc314-gn">'+g.icon+' '+esc(g.name)+(stg?' <span class="tag good">'+stg+'</span>':'')+'</span>'+
     '<span class="oc314-gc">'+g.members.length+'명</span></button>';
  if(open){
   var show=Math.min(g.members.length,lim);
   h+='<div class="oc314-gkids">';
   for(var mi=0;mi<show;mi++)h+=itemFlatHtml(ix,g.members[mi]);
   if(g.members.length>show)h+='<button type="button" class="oc314-morebtn" data-a="pxAct" data-k="oc314GrpMore" data-g="'+esc(g.key)+'">＋ 더 보기 ('+show+' / '+g.members.length+'명)</button>';
   h+='</div>';
  }
  h+='</div>';
 }
 if(!ix.groups.length)h='<div class="oc314-empty">아직 내 라인 소속 심복이 없습니다.</div>';
 return h;
}
function flatInner(ix,list){
 if(!list.length)return '<div class="oc314-empty">조건에 맞는 사람이 없습니다 — 검색어나 필터를 바꿔 보세요.</div>';
 var lim=Math.min(list.length,ST.showN||LS_N);
 var h='';
 for(var i=0;i<lim;i++)h+=itemFlatHtml(ix,list[i]);
 if(list.length>lim)h+='<button type="button" class="oc314-morebtn" data-a="pxAct" data-k="oc314More">＋ 더 보기 ('+lim+' / '+list.length+'명)</button>';
 return h;
}
function listInner(ix,v){
 if(!ix)return '';
 if(v.kind==='tree')return treeInner(ix);
 if(v.kind==='org')return orgInner(ix);
 return flatInner(ix,v.list);
}
function topHtml(ix,v){
 var c=ix.counts;
 var h='<div class="oc314-top" id="oc314-top" data-oc314-top="1">';
 h+='<div class="oc314-search"><span class="oc314-si" aria-hidden="true">🔎</span>'+
    '<input id="lc314-search" class="oc314-input" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="이름 · 기업/기관 · 직급/보직 · 차수 검색" value="'+esc(ST.q)+'" aria-label="내 라인 검색">'+
    '<button type="button" class="oc314-clr" data-a="pxAct" data-k="oc314Clear" aria-label="검색어 지우기" title="검색어 지우기">✕</button></div>';
 h+='<div class="oc314-count" id="lc314-count" role="status" aria-live="polite">'+countHtml(v,ix)+'</div>';
 h+='<div class="oc314-chips" role="group" aria-label="원탭 필터" data-oc314-chips="1">';
 for(var i=0;i<CHIP_ORDER.length;i++){
  var id=CHIP_ORDER[i];var on=(ST.chip===id);
  var lab=CHIP_LABEL[id];var n=(id==='all')?c.all:(id==='d1'?c.d1:(id==='exec'?c.exec:(id==='pub'?c.pub:(id==='promo'?c.promo:(id==='para'?c.para:c.warn)))));
  h+='<button type="button" class="oc314-chip'+(on?' on':'')+'" data-a="pxAct" data-k="oc314Chip" data-chip="'+id+'" aria-pressed="'+(on?'true':'false')+'">'+lab+' '+n+'</button>';
 }
 h+='</div>';
 h+='<div class="oc314-modes" role="group" aria-label="보기 방식" data-oc314-modes="1">';
 for(var mi=0;mi<MODES.length;mi++){
  var mo=MODES[mi];var mOn=(ST.mode===mo[0]);
  h+='<button type="button" class="oc314-mode'+(mOn?' on':'')+'" data-a="pxAct" data-k="oc314Mode" data-mode="'+mo[0]+'" aria-pressed="'+(mOn?'true':'false')+'">'+mo[1]+'</button>';
 }
 h+='</div></div>';
 return h;
}
function moreHtml(tools){
 var has=!!tools;
 if(!has)return '';
 return '<details class="oc314-more" id="oc314-more" data-oc-more="1"'+(ST.moreOpen?' open':'')+'><summary class="oc314-more-sum"><span>📚 조직 관리 도구 · 상세</span><span class="tag">현황판 · 자리 승계 · 정원(TO) · 지배구조 · 입찰 · 자동 운영</span></summary><div class="oc314-morebody" data-oc-morebody="1">'+tools+'</div></details>';
}

/* ═══════════════════════════ 기존 패널 HTML → 분류·재배치 ═══════════════════════════ */
var VOID={br:1,img:1,input:1,hr:1,meta:1,link:1,wbr:1,source:1,area:1,base:1,col:1,embed:1,param:1,track:1};
function splitBlocks(str){
 var re=/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
 var out=[],depth=0,start=-1,m;
 while((m=re.exec(str))){
  var closing=m[1]==='/';var tag=m[2].toLowerCase();var attr=m[3]||'';
  if(closing){
   if(depth>0){depth--;if(depth===0){out.push(str.slice(start,re.lastIndex));start=-1;}}
  }else{
   var selfc=!!VOID[tag]||/\/\s*$/.test(attr);
   if(depth===0)start=m.index;
   if(!selfc)depth++;
   else if(depth===0){out.push(str.slice(start,re.lastIndex));start=-1;}
  }
 }
 return out;
}
function kindOf(block){
 var e=block.indexOf('>');var head=e>=0?block.slice(0,e+1):block.slice(0,300);
 if(/class="[^"]*\blc-banner\b/.test(head))return 'banner';
 if(/id="ov285-card"/.test(head))return 'ov';
 if(/id="ls278-sec"/.test(head))return 'succ';
 if(/id="lsp280-sec"/.test(head))return 'lsp';
 if(/id="hc281-sec"/.test(head))return 'hc';
 if(/id="lb284-sec"/.test(head))return 'bid';
 if(/id="px275-ag"/.test(head))return 'auto';
 if(/^<p\b[^>]*class="sub"/.test(head))return 'desc';
 if(/id="px219-autolog"/.test(head))return 'autolog';
 if(/class="[^"]*\blc-modes\b/.test(head))return 'oldmodes';
 if(/class="[^"]*\bpx-tree\b/.test(head))return 'oldtree';
 if(/class="[^"]*\bpx-chips\b/.test(head))return 'oldchips';
 if(/data-px221-note="1"/.test(head))return 'pxmeta';
 if(/class="[^"]*\bkv\b/.test(head))return 'kv';
 if(/class="[^"]*\bbar\b/.test(head))return 'bar';
 if(/class="[^"]*\bmuted\b/.test(head))return 'muted';
 if(/class="[^"]*\bnote\b/.test(head))return 'note';
 if(/class="[^"]*\bpx-meta\b/.test(head))return 'pxmeta';
 return 'other';
}
function applyToolOpen(html){
 try{
  var ids=['hc281-sec','lb284-sec','lsp280-sec'];
  for(var i=0;i<ids.length;i++){
   var id=ids[i];
   var has=Object.prototype.hasOwnProperty.call(ST.toolOpen,id);
   var want=has?!!ST.toolOpen[id]:(id==='hc281-sec'?false:null);
   if(want===null)continue;
   var idx=html.indexOf('id="'+id+'"');if(idx<0)continue;
   var openIdx=html.lastIndexOf('<details',idx);if(openIdx<0)continue;
   var tagEnd=html.indexOf('>',idx);if(tagEnd<0)continue;
   var tag=html.slice(openIdx,tagEnd+1);
   var clean=tag.replace(/\s+open(\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/,'');
   if(want)clean=clean.replace(/\s*>$/,' open>');
   html=html.slice(0,openIdx)+clean+html.slice(tagEnd+1);
  }
 }catch(e){}
 return html;
}
function transformPanel(s,html){
 if(!html||typeof html!=='string')return html;
 var idIdx=html.indexOf('id="px219-card"');if(idIdx<0)return html;
 var cardStart=html.lastIndexOf('<',idIdx);if(cardStart<0)return html;
 var openEnd=html.indexOf('>',idIdx);if(openEnd<0)return html;
 /* 카드 끝(짝 맞는 </div>) 찾기 */
 var re=/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;re.lastIndex=cardStart;
 var depth=0,cardEnd=-1,m;
 while((m=re.exec(html))){
  var closing=m[1]==='/';var tag=m[2].toLowerCase();var attr=m[3]||'';
  if(closing){depth--;if(depth===0){cardEnd=re.lastIndex;break;}}
  else{var selfc=!!VOID[tag]||/\/\s*$/.test(attr);if(!selfc)depth++;}
 }
 if(cardEnd<0)return html;
 var inner=html.slice(openEnd+1,cardEnd-6);
 var h3i=inner.indexOf('</h3>');
 var h3End=h3i>=0?h3i+5:0;
 var rest=inner.slice(h3End);
 var blocks=splitBlocks(rest);
 var tools=[],skipped={oldmodes:0,oldtree:0,oldchips:0};
 for(var i=0;i<blocks.length;i++){
  var b=blocks[i];var k=kindOf(b);
  if(k==='oldmodes'||k==='oldtree'||k==='oldchips'){skipped[k]++;continue;}
  if(k==='other'&&!/^\s*<[a-zA-Z]/.test(b))continue; /* 공백 텍스트 */
  tools.push(b);
 }
 var ix=null;
 var memoPrev=root.__RW_PANEL_MEMO__;
 var memoUse=memoPrev||{};
 if(!memoPrev){try{root.__RW_PANEL_MEMO__=memoUse;}catch(eM){} }
 try{
  IDX=null; /* 새 렌더 세대 — 상태가 바뀌었을 수 있으니 인덱스를 반드시 새로 만든다 */
  ix=ensureIdx(s);
  if(ix)ix.mem=memoUse;
 }finally{if(!memoPrev){try{root.__RW_PANEL_MEMO__=null;}catch(eM2){}}}
 var out=html.slice(0,openEnd+1);
 out+=inner.slice(0,h3End);
 if(ix){
  var v=viewOf(ix);
  out+=topHtml(ix,v);
  out+='<div class="oc314-list" id="oc314-list" data-oc314-list="1" data-oc314-view="'+v.kind+'">'+listInner(ix,v)+'</div>';
 }else{
  out+='<div class="oc314-empty">조직도 데이터를 준비하지 못했습니다.</div>';
 }
 out+=moreHtml(applyToolOpen(tools.join('')));
 out+=html.slice(cardEnd-6);
 return out;
}

/* ═══════════════════════════ DOM 상호작용(전체 재렌더 없음) ═══════════════════════════ */
function elById(id){try{return document.getElementById(id);}catch(e){return null;}}
function childByClass(el,cls){
 if(!el)return null;
 for(var i=0;i<el.children.length;i++){var c=el.children[i];if((' '+c.className+' ').indexOf(' '+cls+' ')>=0)return c;}
 return null;
}
function syncTopState(){
 try{
  var chips=document.querySelectorAll('#oc314-top [data-k="oc314Chip"]');
  for(var i=0;i<chips.length;i++){var on=(chips[i].getAttribute('data-chip')===ST.chip);chips[i].className='oc314-chip'+(on?' on':'');chips[i].setAttribute('aria-pressed',on?'true':'false');}
  var modes=document.querySelectorAll('#oc314-top [data-k="oc314Mode"]');
  for(var j=0;j<modes.length;j++){var mo=(modes[j].getAttribute('data-mode')===ST.mode);modes[j].className='oc314-mode'+(mo?' on':'');modes[j].setAttribute('aria-pressed',mo?'true':'false');}
 }catch(e){}
}
function renderListView(){
 try{
  var s=STATE();var ix=ensureIdx(s);if(!ix)return;
  var listEl=elById('oc314-list');if(!listEl)return;
  var v=viewOf(ix);
  listEl.innerHTML=listInner(ix,v);
  listEl.setAttribute('data-oc314-view',v.kind);
  var cnt=elById('lc314-count');if(cnt)cnt.innerHTML=countHtml(v,ix);
  syncTopState();
 }catch(e){try{console.warn('B314 renderList',e);}catch(e0){}}
}
function removeAllDetails(){
 try{
  var olds=document.querySelectorAll('#oc314-list .oc314-detail');
  for(var i=0;i<olds.length;i++){if(olds[i].parentNode)olds[i].parentNode.removeChild(olds[i]);}
  var mains=document.querySelectorAll('#oc314-list .oc314-main');
  for(var j=0;j<mains.length;j++)mains[j].setAttribute('aria-expanded','false');
 }catch(e){}
}
function domOpen(el,uid){
 var item=el.closest?el.closest('.oc314-item'):null;
 removeAllDetails();
 if(ST.open===uid){ST.open=null;return;}
 ST.open=uid;
 var html=detailHtmlFor(uid);if(!html)return;
 var tmp=document.createElement('div');tmp.innerHTML=html;
 var node=tmp.firstElementChild;if(!node)return;
 var line=childByClass(item,'oc314-line')||(item&&item.firstElementChild);
 if(line&&line.parentNode)line.parentNode.insertBefore(node,line.nextSibling);
 el.setAttribute('aria-expanded','true');
}
function domFold(el,uid){
 var item=el.closest?el.closest('.oc314-item'):null;if(!item)return;
 var ix=ensureIdx(STATE());if(!ix)return;
 var e=ix.byId[uid];if(!e||!e.kidsN)return;
 var kidsEl=childByClass(item,'oc314-kids');
 if(ST.expand[uid]){
  delete ST.expand[uid];
  if(kidsEl&&kidsEl.parentNode)kidsEl.parentNode.removeChild(kidsEl);
  el.className='oc314-caret';el.setAttribute('aria-expanded','false');el.textContent='▸';
 }else{
  ST.expand[uid]=1;
  var kd=document.createElement('div');kd.className='oc314-kids';kd.innerHTML=kidsHtml(ix,e);
  var det=childByClass(item,'oc314-detail');
  var line=childByClass(item,'oc314-line');
  var refEl=det||line;
  if(refEl&&refEl.parentNode)refEl.parentNode.insertBefore(kd,refEl.nextSibling);
  el.className='oc314-caret open';el.setAttribute('aria-expanded','true');el.textContent='▾';
 }
}
function uiAct(k,d,el){
 if(k==='oc314Open'){domOpen(el,d.uid);return {ok:true,render:false};}
 if(k==='oc314Fold'){domFold(el,d.uid);return {ok:true,render:false};}
 if(k==='oc314Chip'){ST.chip=d.chip||'all';ST.showN=LS_N;ST.open=null;renderListView();return {ok:true,render:false};}
 if(k==='oc314Mode'){ST.mode=d.mode||'tree';ST.showN=LS_N;ST.open=null;renderListView();return {ok:true,render:false};}
 if(k==='oc314Clear'){ST.q='';ST.showN=LS_N;ST.open=null;var inp=elById('lc314-search');if(inp){try{inp.value='';}catch(e0){}try{inp.focus();}catch(e1){}}renderListView();return {ok:true,render:false};}
 if(k==='oc314More'){ST.showN=(ST.showN||LS_N)+LS_STEP;renderListView();return {ok:true,render:false};}
 if(k==='oc314Grp'){var g=d.g||'';ST.grpOpen[g]=!ST.grpOpen[g];if(ST.grpOpen[g]&&!ST.grpN[g])ST.grpN[g]=GRP_N;renderListView();return {ok:true,render:false};}
 if(k==='oc314GrpMore'){var g2=d.g||'';ST.grpN[g2]=(ST.grpN[g2]||GRP_N)+GRP_STEP;renderListView();return {ok:true,render:false};}
 return null;
}
function onInput(ev){
 try{
  var t=ev&&ev.target;if(!t||t.id!=='lc314-search')return;
  ST.q=String(t.value||'');ST.showN=LS_N;ST.open=null;
  renderListView();
 }catch(e){}
}
function onToggle(ev){
 try{
  var t=ev&&ev.target;if(!t||t.tagName!=='DETAILS')return;
  if(t.id==='oc314-more'){ST.moreOpen=!!t.open;return;}
  if(t.id==='hc281-sec'||t.id==='lb284-sec'||t.id==='lsp280-sec'){ST.toolOpen[t.id]=!!t.open;}
 }catch(e){}
}

/* ═══════════════════════════ 래핑(패널·액션·uiState) ═══════════════════════════ */
function wrapPanel(){
 var C=CORE();if(!C||C.__b314p||typeof C.panelHtml!=='function')return;
 try{Object.defineProperty(C,'__b314p',{value:true,enumerable:false});}catch(e){C.__b314p=true;}
 var oP=C.panelHtml;
 C.panelHtml=function(s,p){
  var html='';try{html=oP.apply(C,arguments)||'';}catch(e){html='';}
  try{if(html&&s&&s.player&&html.indexOf('id="px219-card"')>=0)return transformPanel(s,html);}catch(e2){try{console.warn('B314 transform',e2);}catch(e0){}}
  return html;
 };
}
function wrapAct(){
 var C=CORE();if(!C||C.__b314a||typeof C.act!=='function')return;
 try{Object.defineProperty(C,'__b314a',{value:true,enumerable:false});}catch(e){C.__b314a=true;}
 var oAct=C.act;
 C.act=function(a,el){
  if(a==='pxAct'&&el&&el.dataset){
   var k=el.dataset.k||'';
   if(k==='oc314Open'||k==='oc314Fold'||k==='oc314Chip'||k==='oc314Mode'||k==='oc314Clear'||k==='oc314More'||k==='oc314Grp'||k==='oc314GrpMore'){
    try{var r=uiAct(k,el.dataset,el);if(r)return r;}catch(eU){return {ok:false,msg:'조직도 UI 오류: '+((eU&&eU.message)||eU)};}
   }
  }
  return oAct.apply(C,arguments);
 };
}
/* B290 jumpToLine 호환 — LC.uiState(s) 가 우리 ST 를 그대로 가리키게 한다 (mode='tree' → 검색·칩 해제, expand=ST.expand) */
function hookUiState(){
 var L=LC();if(!L||L.__b314ui||typeof L.uiState!=='function')return;
 try{Object.defineProperty(L,'__b314ui',{value:true,enumerable:false});}catch(e){L.__b314ui=true;}
 var orig=L.uiState;
 L.uiState=function(s0){
  var ui=null;try{ui=orig.apply(L,arguments);}catch(e){ui=null;}
  if(!ui)return ui;
  try{
   Object.defineProperty(ui,'mode',{configurable:true,enumerable:true,get:function(){return ST.mode;},set:function(v){if(v==='tree'||v==='table'){ST.mode='tree';ST.q='';ST.chip='all';ST.showN=LS_N;ST.open=null;}}});
   ui.expand=ST.expand;ui.depth=1;ui.page=0;ui.rowOpen=null;
  }catch(eO){}
  return ui;
 };
}

/* ═══════════════════════════ API ═══════════════════════════ */
var API={
 v:VERSION,VERSION:VERSION,ST:ST,LS_N:LS_N,LS_STEP:LS_STEP,GRP_N:GRP_N,GRP_STEP:GRP_STEP,
 CHIP_LABEL:CHIP_LABEL,CHIP_ORDER:CHIP_ORDER,
 resetUi:function(){ST.mode='tree';ST.chip='all';ST.q='';ST.expand={};ST.open=null;ST.grpOpen={};ST.grpN={};ST.showN=LS_N;ST.moreOpen=false;ST.toolOpen={};},
 ensureIdx:ensureIdx,viewOf:viewOf,countHtml:countHtml,listInner:listInner,topHtml:topHtml,
 transformPanel:transformPanel,uiAct:uiAct,renderListView:renderListView,
 badgeOf:function(e){return e&&e.bd?e.bd:{t:'',c:''};},
 _t:{buildIndex:buildIndex,splitBlocks:splitBlocks,kindOf:kindOf,applyToolOpen:applyToolOpen,normalizeQ:normQ,flatCmp:flatCmp,coreCmp:coreCmp,kidsHtml:kidsHtml,itemTreeHtml:itemTreeHtml,detailHtmlFor:detailHtmlFor}
};
root.RW_ORGCHART314=API;

injectCss();
try{wrapPanel();}catch(e1){}
try{wrapAct();}catch(e2){}
try{hookUiState();}catch(e3){}
if(typeof document!=='undefined'&&document.addEventListener){
 try{document.addEventListener('input',onInput,false);}catch(e4){}
 try{document.addEventListener('toggle',onToggle,true);}catch(e5){}
}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
