/* [PROXY-B219] 🎭 내 라인 · 비선 정계 — 5단계 재귀 점조직(depth 1..5) + 대리 출마 + 막후 지시 + 꼬리 자르기
 * 독립 모듈(engine-proxy-pol.js, 72/80 슬롯): engine-sim.js 무수정.
 *  - 상태: s.proxyPol = { v:219, nodes:{uid:node}, officials:[], seq, exposure, cd:{}, log:[], stats }
 *          node = { uid, depth(1..5), parentUid, rootSubUid, name, gender, loyalty, ambition, skill, exposure, office, children[], ... }
 *          1차 노드 uid = 직속 심복 uid(sub.uid) · 1차 노드의 children 은 sub.subAgents(uid 배열)와 동기화.
 *  - 액션: data-a="pxAct" data-k="recruit|run|directive|reward|cut" data-uid · data-office · data-kind · data-scope
 *  - UI: RW_PROXY_POL.panelHtml(s,p) — app.js famSubord() 끝에서 호출(🎭 내 라인 · 비선 정계 카드 #px219-card)
 *  - 밸런스(사용자 확정):
 *      노출(추적) 위험 계수 [1.00, 0.45, 0.18, 0.07, 0.03]  (depth 5 = 0.03×)
 *      중간 배신·누락 기준   [0.10, 0.20, 0.33, 0.48, 0.62]
 *      지시 전달률           [1.00, 1.00, 1.00, 1.00, 1.00]  (1~5단계 전부 100% — 감소·누락·왜곡 없음)
 *      유지·공작비 배수      [1.00, 1.35, 1.75, 2.20, 2.80]  (priceOf(s, …) 물가연동 ×π)
 *  - 돈복사 금지: 이 모듈은 p.cash 를 늘리지 않는다(모든 액션 지출 −만 존재, Δ ≤ 0 · lifetime.earned 증감 0).
 */
/* [LINE-B220] 🏴 내 라인 자율 세력 확장 · 1인 1공직 심복 공천 · 광역 승격 · 상위 견제(rivalCheck) · 몰락 · 개입
 * 219 모듈(engine-proxy-pol.js) 단일 파일 내부 확장 — engine-sim.js 0 B · app.js/index.html 무수정(219 훅 그대로).
 *  - 새 상태: pp.areas{gid→{gid,sidoId,name,ownerUid,officeUid,since,control,source}}, pp.autoLog[], pp.rivalCd{}, pp.rivalSeq, pp.autoDay
 *  - 새 노드 필드: funds(활동 자금), lossStreak, challenge, rival, boostUntil, suppressedUntil, reinforced
 *  - 새 액션(data-k): expand | promote | aid | side | suppress | recall
 *  - 현금 증가 0: 확장은 노드 활동 자금(node.funds)만 사용(Δcash 0) · 개입(지원·억제)은 p.cash 지출(−)만 · Δearned 0.
 *  [B275] 🌱 자동 육성 — autoTickB220 확장: 노드 자체 자금(n.funds)으로 직속 하위 자동 영입 · 자동 훈련 · 자체 활동 수익 축적
 *          + engine-line-career.js 자동 취업·월간 성과·성과 기반 자동 승진 (pp.auto ON/OFF 존중 · p.cash 불변 · MAX_NODES/childCap 방어).
 */
/* [B224] 222 감사 P0·P1 — ① 막후 지시 배수 전역 상한 일치(지가 5·세수 4) ② 단일 선출직 좌석 유일성(1석 1명) ③ 세대 승계 onSuccession ④ 꼬리 자르기 확인 모달용 cutPreview ⑤ 지시 거부 쿨다운 순서(같은 날 3연타 차단) */
(function(root){'use strict';
var VERSION='b226-1.0.0'; /* [B226] 222감사 P2 6건(#8·#9·#10·#12·#13·#15) */
var DAY_MIN=1440;
var YEAR_MIN=365.2425*1440;
var DEPTH_MAX=5;
var DEPTH_EXPOSURE=[1.00,0.45,0.18,0.07,0.03];
var DEPTH_BETRAY=[0.10,0.20,0.33,0.48,0.62];
var DEPTH_RATE=[1.00,1.00,1.00,1.00,1.00];
var DEPTH_COST=[1.00,1.35,1.75,2.20,2.80];
/* [LINE-B220] 자율 확장·승격·견제·몰락·개입 상수 */
var SIDO_PROMOTE_THRESHOLD=3;      /* 같은 광역(시·도) 내 구청장 장악 임계치(예: 3개 구) — 시도 구 수가 적으면 과반으로 축소 */
var EXPAND_FUNDS=10;               /* 인접 확장 시도 1회당 노드 활동 자금 소모 */
var FAIL_FUNDS=8;                  /* 확장 실패 시 추가 자금 손실 */
var FAIL_LOYALTY=6;                /* 확장 실패 시 충성도 하락 */
var LOSS_COLLAPSE=3;               /* 연속 확장 실패 임계 — 도달 시 몰락·해임(가지 정리) */
var DEF_NEUTRAL=30;                /* 무주지 수비 기준(30 + hash*12) */
var DEF_OTHER=42;                  /* 타 세력 수비 기준(42 + hash*16) */
var AUTO_EXPAND_CHANCE=0.5;        /* 자율 확장 일일 확률(결정론적 해시 롤) */
var AUTO_CD_DAYS=4;                /* 노드별 자율 확장 쿨다운(일) */
var AUTO_MAX_PER_DAY=1;            /* 하루 자율 확장 시도 상한 */
/* [B275] 🌱 내 라인 자동 육성 — 자동 영입·자동 훈련·자체 활동 수익 (노드 자체 자금 전용 · p.cash 불변) */
var AG275={
 RECRUIT_FUNDS_BASE:20, RECRUIT_FUNDS_PER_DEPTH:6,  /* 자체 영입 비용(노드 자금) = 20 + 6×새 차수 (2차 32 · 3차 38 · 4차 44 · 5차 50) */
 RECRUIT_CD_DAYS:30, RECRUIT_CHANCE:0.35,           /* 노드별 자동 영입 쿨다운(일) · 일일 확률 */
 DAILY_RECRUIT_CAP:1,                               /* 하루 전체 자동 영입 상한 */
 SEED_FUNDS_BASE:12, SEED_FUNDS_RAND:10,            /* 자동 영입된 하위 시작 자금 12~21 */
 GROW_COST:6, GROW_CD_DAYS:7, GROW_CHANCE:0.5,      /* 자동 훈련 1회 비용 · 노드별 쿨다운(일) · 일일 확률 */
 GROW_SKILL_CAP:95, DAILY_GROW_CAP:2,               /* 능력 상한 · 하루 전체 자동 훈련 상한 */
 INCOME_DAYS:30, INCOME_BASE:2, INCOME_CAREER_PER_LV:1, INCOME_OFFICE:3, /* 월간 자체 활동 수익 — 기본 2 + 커리어 Lv + 현직 공직 3 */
 FUNDS_CAP:200                                      /* 자동 수익으로 쌓이는 노드 자금 상한 */
};
var RIVAL_CD_DAYS=15;              /* 같은 상위→대상 견제 쿨다운(일) */
var RIVAL_TACTICS=['budget_cut','audit','public_war','purge'];
var RIVAL_TACTIC_LABEL={budget_cut:'예산 삭감',audit:'감사',public_war:'여론전',purge:'숙청 시도'};
var AID_BASE=3000000;              /* 개입: 지원·한쪽 편들기 공작비 기본(×DEPTH_COST×π) */
var SUPPRESS_BASE=2000000;         /* 개입: 억제 공작비 기본(×DEPTH_COST×π) */
var RECRUIT_BASE=5000000;
var REWARD_BASE=2000000;
var DIRECTIVE_BASE={budget:3000000,dereg:2500000,network:2000000};
var DIRECTIVE_CD_DAYS=30;
var REWARD_CD_DAYS=3;
var RUN_EXPOSURE={presidential:12,general:8,sido:9,group:7};
var DIRECTIVE_EXPOSURE=1.2;
var REFUSE_LOYALTY=30;
var BETRAY_LOYALTY=10;
var BETRAY_DEFIANCE=3;
/* [B224] 222 감사 P0·P1 상수 */
var REFUSE_CD_DAYS=1;              /* 지시 거부에도 1일 쿨다운 — 같은 날 연타로 defiance 누적·즉시 독립 차단 */
var MULT_FLOOR=0.5;                /* 지가·세수 배수 전역 하한 (engine-elect.js settle · engine-sim.js 37747/37751) */
var MULT_CAP_PRICE=5;              /* 지가 배수 전역 상한 (engine-sim.js 26214 · 33365 clamp(...,5)) */
var MULT_CAP_INCOME=4;             /* 세수 배수 전역 상한 (engine-elect.js settle · engine-sim.js 37747 clamp(...,4)) */
var MAX_NODES=2000; /* [B221] 내 라인 노드 상한 120 → [B232] 500 → [B232-4] 2,000 (전 계층 직속 하위 8~15 × 5단계 · 성능 보호 상한 · UI 20명 페이징 유지) */
var MAX_CHILDREN=8; /* [B232] 직속 하위 정원 기본 8명 (동적 childCapOf 8~15 — 이전 3명 제한 해제) */
var MAX_CHILDREN_MAX=15; /* [B232] 최대 15명 — 본체 subordinateCap 8~15 와 동일 철학(성장·공직·영토·자금) */
/* [B226] #9 대리 출마 경쟁 기준선 — 공직 등급별 현실화(구청장·국회의원 48~58 · 시·도지사 54~64 · 대통령 60~70) */
var RIVAL_RANGE={group:[48,58],general:[48,58],sido:[54,64],presidential:[60,70]};
var RIVAL_FUNDS_K=0.04;   /* [B226] 선거 자금(노드 활동 자금) 보너스 계수 — 최대 +4.8 */
var RIVAL_ORG_K=0.8;      /* [B226] 조직(직속 하위 심복 1명당) 보너스 계수 — 최대 +2.4 */
var OFFICES={
 presidential:{id:'presidential',label:'대통령',icon:'👑',cost:400000000,term:5,desc:'국가 원수 — 국정 방향·인사·예산을 막후에서 좌우'},
 general:{id:'general',label:'국회의원',icon:'🗳️',cost:30000000,term:4,desc:'지역구 국회의원 — 입법·예산·청문회'},
 sido:{id:'sido',label:'시·도지사',icon:'🏛️',cost:40000000,term:4,desc:'광역자치단체장 — 광역 예산·개발·규제'},
 group:{id:'group',label:'시·군·구청장',icon:'🏙️',cost:30000000,term:4,desc:'기초자치단체장 — 인허가·재개발·지방세'}
};
var DIRECTIVES={
 budget:{id:'budget',label:'지역 예산·개발',icon:'💰',desc:'관할 구역 지지율·지가 호재'},
 dereg:{id:'dereg',label:'규제 완화',icon:'📜',desc:'관할 구역 사업 여건·소득 배수 개선'},
 network:{id:'network',label:'인맥·여론',icon:'🤝',desc:'지지율·정치 자본 보강'}
};

/* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function W(){return root.RW_WORLD||{};}
function L(){return root.RW_LIFE||{};}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function _koCmpB305(a,b){try{if(typeof Intl!=='undefined'&&Intl.Collator){if(!_koCmpB305._c)_koCmpB305._c=new Intl.Collator('ko');return _koCmpB305._c.compare(String(a),String(b));}}catch(e){}return String(a)<String(b)?-1:(String(a)>String(b)?1:0);}

function r1(v){return Math.round((+v||0)*10)/10;}
function r2(v){return Math.round((+v||0)*100)/100;}
function r3(v){return Math.round((+v||0)*1000)/1000;}
function priceOf(s,v){var sim=SIM();try{return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):String(Math.round(v||0));}catch(e){return String(Math.round(v||0));}}
function zHash(str){var sim=SIM();var f=(sim&&sim.zHash32)||INT().zHash;if(!f)return 2166136261;var h=0;try{h=f(String(str))>>>0;}catch(e){h=2166136261;}return h;}
function h01(str){return (zHash(str)%100000)/100000;}
function dayIdx(s){return Math.floor(((s&&s.clock)||0)/DAY_MIN);}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function ledgerAdd(s,kind,label,amt,detail){var i=INT();try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail);else if(SIM().ledgerAdd)SIM().ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function randomName(g){var l=L();try{if(l&&typeof l.randomName==='function')return l.randomName(g);}catch(e){}return '라인'+Math.floor(Math.random()*900+100);}
function barHtml(pct,cls){return '<div class="bar '+(cls||'')+'"><i style="width:'+clamp(pct,0,100)+'%"></i></div>';}

/* ─────────────────────────── 상태·구조 ─────────────────────────── */
function freshLine(){return {v:220,nodes:{},officials:[],seq:0,exposure:0,cd:{},log:[],lastDay:null,areas:{},autoLog:[],rivalCd:{},rivalSeq:0,autoDay:null,lastDayAuto:null,stats:{recruited:0,runs:0,wins:0,directives:0,rewards:0,cut:0,betray:0,expanded:0,appointed:0,challenges:0,rival:0,collapse:0,promotions:0,autoExpansions:0,reinforced:0,aided:0,sided:0,suppressed:0,recalled:0,agRecruit:0,agGrow:0,agHire:0,agPromo:0}};}
function subByUid(s,uid){var subs=(s&&s.player&&s.player.subordinates)||[];for(var i=0;i<subs.length;i++){if(subs[i]&&subs[i].uid===uid)return subs[i];}return null;}
function subSkill(sub){return clamp(Math.round(40+((sub&&sub.level)||1)*8+(sub&&sub.type==='politics'?6:(sub&&sub.type==='force'?0:3))),30,95);}
function subAmbition(sub){return r2(clamp(25+(100-clamp((sub&&sub.loyalty)||50,0,100))*0.35+(sub&&sub.type==='force'?10:0),5,95));}
function ensureLine(s){
 /* [B305] 렌더 1회 메모 — 패널 진입과 코어 렌더가 같은 정규화를 두 번 돌지 않는다 */
 if(typeof root!=='undefined'&&root.__RW_PANEL_MEMO__){var _m=root.__RW_PANEL_MEMO__;if(Object.prototype.hasOwnProperty.call(_m,'pp.ensure'))return _m['pp.ensure'];var _r=ensureLine0(s);_m['pp.ensure']=_r;return _r;}
 return ensureLine0(s);
}
function ensureLine0(s){
 if(!s||!s.player)return null;
 var pp=s.proxyPol;
 if(!pp||typeof pp!=='object')pp=s.proxyPol=freshLine();
 if(!pp.nodes||typeof pp.nodes!=='object')pp.nodes={};
 if(!Array.isArray(pp.officials))pp.officials=[];
 if(!pp.cd||typeof pp.cd!=='object')pp.cd={};
 if(!Array.isArray(pp.log))pp.log=[];
 if(!pp.stats||typeof pp.stats!=='object')pp.stats={recruited:0,runs:0,wins:0,directives:0,rewards:0,cut:0,betray:0};
 /* [LINE-B220] 상태 기본값 */
 if(!pp.areas||typeof pp.areas!=='object'||Array.isArray(pp.areas))pp.areas={};
 if(!Array.isArray(pp.autoLog))pp.autoLog=[];
 if(!pp.rivalCd||typeof pp.rivalCd!=='object')pp.rivalCd={};
 if(typeof pp.rivalSeq!=='number'||!isFinite(pp.rivalSeq))pp.rivalSeq=0;
 if(!pp.ag275||typeof pp.ag275!=='object')pp.ag275={day:-1,r:0,g:0,h:0,p:0}; /* [B275] 자동 육성 일일 카운터 */
 if(!pp.stats.expanded&&pp.stats.expanded!==0)pp.stats.expanded=0;
 ['expanded','appointed','challenges','rival','collapse','promotions','autoExpansions','reinforced','aided','sided','suppressed','recalled','agRecruit','agGrow','agHire','agPromo'].forEach(function(kk){if(typeof pp.stats[kk]!=='number'||!isFinite(pp.stats[kk]))pp.stats[kk]=0;});
 if(typeof pp.seq!=='number'||!isFinite(pp.seq))pp.seq=0;
 if(typeof pp.exposure!=='number'||!isFinite(pp.exposure))pp.exposure=0;
 if(typeof pp.v!=='number')pp.v=219;
 var subs=(s.player.subordinates||[]);
 var alive={};
 for(var i=0;i<subs.length;i++){
  var sub=subs[i];if(!sub||!sub.uid)continue;alive[sub.uid]=1;
  if(!Array.isArray(sub.subAgents))sub.subAgents=(Array.isArray(sub.proxies)?sub.proxies.slice():[]);
  var n=pp.nodes[sub.uid];
  if(!n||n.depth!==1){
   n=pp.nodes[sub.uid]={uid:sub.uid,depth:1,parentUid:null,rootSubUid:sub.uid,subUid:sub.uid,name:sub.name||'심복',gender:sub.gender||'m',loyalty:clamp(sub.loyalty==null?50:sub.loyalty,0,100),ambition:subAmbition(sub),skill:subSkill(sub),exposure:100,level:sub.level||1,type:sub.type||'econ',office:null,children:[],since:s.clock||0,createdAt:s.clock||0,defiance:0,refusedAt:0,isSub:true};
  }else{
   n.loyalty=clamp(sub.loyalty==null?n.loyalty:sub.loyalty,0,100);
   n.name=sub.name||n.name;
   var _sk275=subSkill(sub);n.skill=(typeof n.skill==='number'&&isFinite(n.skill)&&n.skill>_sk275)?n.skill:_sk275; /* [B275] 자동 훈련으로 오른 1차 능력 유지(심복 기본 능력이 더 높으면 그 값) */
   n.level=sub.level||1;n.type=sub.type||'econ';
   if(!Array.isArray(n.children))n.children=[];
  }
  sub.subAgents.length=0;for(var c=0;c<n.children.length;c++)sub.subAgents.push(n.children[c]);
 }
 /* [B232] 1차 심복 절대 충성 — 1차 노드·직속 심복 충성도 항상 100 고정 */
 for(var _l232=0;_l232<subs.length;_l232++){var _s232=subs[_l232];if(!_s232||!_s232.uid)continue;var _n232=pp.nodes[_s232.uid];if(_n232&&_n232.depth===1){_n232.loyalty=100;_s232.loyalty=100;}}
 /* [B316] 기존 3회 전 노드 순회(① 죽은 1차 제거 ② initNodeB220·children 정리 ③ 만료 공직 정리)를 1회 순회로 통합.
  *  for..in 도중 삭제(removeSubtree)는 원래 ①이 먼저 지운 뒤 ②가 남은 노드만 보던 것과 같은 집합·같은 순서를 만든다.
  *  동시에 (a) 미초기화(heirInit 없음) 노드 목록 (b) 만료 전 공직 보유 노드 uid 를 모아 아래 dedupeSeats·subHeir.ensure 에 넘긴다. */
 var _newHeir311=null;var _offUids=null;var _now0=(s.clock||0);
 for(var uid in pp.nodes){
  var nd=pp.nodes[uid];if(!nd)continue;
  if(nd.depth===1&&!alive[uid]){removeSubtree(s,pp,uid);continue;}
  initNodeB220(nd);
  if(!Array.isArray(nd.children))nd.children=[];
  else{var _ch2=nd.children;for(var _ci2=0;_ci2<_ch2.length;_ci2++){if(!pp.nodes[_ch2[_ci2]]){nd.children=_ch2.filter(function(c){return !!pp.nodes[c];});break;}}}
  if(nd.depth===1&&nd.subUid){
   var sb=subByUid(s,nd.subUid);
   if(sb){if(!Array.isArray(sb.subAgents))sb.subAgents=[];sb.subAgents.length=0;for(var c2=0;c2<nd.children.length;c2++)sb.subAgents.push(nd.children[c2]);}
  }
  if(nd.office&&(_now0>=(nd.office.until||0)))nd.office=null;
  if(nd.office){if(!_offUids)_offUids=[];_offUids.push(uid);}
  if(!nd.heirInit){if(!_newHeir311)_newHeir311=[];_newHeir311.push(nd);}
 }
 pp.officials=pp.officials.filter(function(o){var n4=o&&pp.nodes[o.nodeUid];return !!(n4&&n4.office&&n4.office.since===o.since);});
 dedupeSeats(s,pp,_offUids||[]); /* [B224-SEAT] 1석 1명 — 구세이브에 남은 중복 좌석 정리 ([B316] 이미 모은 현직 공직 후보를 재사용 · 없으면 빈 배열로 즉시 반환) */
 /* [LINE-B220] 사라진 노드가 쥐던 영향 구역 정리·만료 공직의 영역은 officeUid 기준으로 유지 */
 for(var _g in pp.areas){var _a=pp.areas[_g];if(!_a||(!pp.nodes[_a.ownerUid]&&!pp.nodes[_a.officeUid])){delete pp.areas[_g];}}
 try{if(root.RW_SUB_HEIR&&typeof root.RW_SUB_HEIR.ensure==='function'){if(root.RW_SUB_HEIR.ensureNodes){if(_newHeir311)root.RW_SUB_HEIR.ensureNodes(s,pp,_newHeir311);}else root.RW_SUB_HEIR.ensure(s,pp);}}catch(_eSh311e){} /* [B311] 👨‍👦 심복 세대·가족 필드 멱등 보정 ([B316] 위 전 노드 순회에서 이미 미초기화 노드만 골라냈으므로 없으면 전수 스캔 생략) */
 return pp;
}
function nodeLoyalty(s,node){
 if(!node)return 0;
 if(node.depth===1)return 100; /* [B232] 1차 심복 무조건 절대 충성 — 100% 고정 */
 if(node.depth===1&&node.subUid){var sb=subByUid(s,node.subUid);if(sb)return clamp(sb.loyalty==null?node.loyalty:sb.loyalty,0,100);}
 return clamp(node.loyalty==null?0:node.loyalty,0,100);
}
function setNodeLoyalty(s,node,v){
 v=clamp(Math.round(v),0,100);
 if(node.depth===1)v=100; /* [B232] 1차 심복 절대 충성 고정 */
 node.loyalty=v;
 if(node.depth===1&&node.subUid){var sb=subByUid(s,node.subUid);if(sb)sb.loyalty=v;}
}
function collectSubtree(pp,uid){
 var out=[];
 (function walk(u){var n=pp.nodes[u];if(!n)return;out.push(u);var ch=(n.children||[]).slice();for(var i=0;i<ch.length;i++)walk(ch[i]);})(uid);
 return out;
}
function removeSubtree(s,pp,uid){
 var list=collectSubtree(pp,uid);
 try{if(root.RW_LINE_SUCCESSION&&root.RW_LINE_SUCCESSION.onRemoved){for(var _lsI278=0;_lsI278<list.length;_lsI278++){var _lsN278=pp.nodes[list[_lsI278]];if(_lsN278&&_lsN278.career)root.RW_LINE_SUCCESSION.onRemoved(s,pp,_lsN278);}}}catch(_eLsR278){} /* [B278] 라인 이탈 노드의 빈 자리 기록 */
 var n=pp.nodes[uid];
 if(n&&n.parentUid){
  var par=pp.nodes[n.parentUid];
  if(par&&Array.isArray(par.children))par.children=par.children.filter(function(c){return c!==uid;});
  if(par&&par.depth===1&&par.subUid){var sb=subByUid(s,par.subUid);if(sb&&Array.isArray(sb.subAgents))sb.subAgents=sb.subAgents.filter(function(c){return c!==uid;});}
 }
 if(n&&n.depth===1&&n.subUid){var sb2=subByUid(s,n.subUid);if(sb2&&Array.isArray(sb2.subAgents))sb2.subAgents=[];}
 for(var i=0;i<list.length;i++)delete pp.nodes[list[i]];
 pp.officials=(pp.officials||[]).filter(function(o){return list.indexOf(o.nodeUid)<0;});
 /* [LINE-B220] 제거된 가지가 쥐던 영향 구역도 회수 */
 for(var _g in (pp.areas||{})){var _a=pp.areas[_g];if(_a&&(list.indexOf(_a.ownerUid)>=0||list.indexOf(_a.officeUid)>=0))delete pp.areas[_g];}
 return list;
}
function rootNodeOf(pp,node){var cur=node,guard=0;while(cur&&cur.parentUid&&pp.nodes[cur.parentUid]&&guard++<10)cur=pp.nodes[cur.parentUid];return cur;}
function nodeView(s,node){
 var loy=nodeLoyalty(s,node);
 var _ag=[];try{var _pp=s&&s.proxyPol;if(_pp)_ag=Object.keys(subtreeGroups(s,_pp,node.uid));}catch(_eAg){}
 return {uid:node.uid,depth:node.depth,parentUid:node.parentUid||null,rootSubUid:node.rootSubUid||node.uid,name:node.name,skill:node.skill,loyalty:loy,ambition:node.ambition,exposure:node.exposure,rate:DEPTH_RATE[(node.depth||1)-1],funds:node.funds||0,lossStreak:node.lossStreak||0,crisis:isCrisisNode(s,node),challenge:node.challenge||null,rival:node.rival||null,areaCount:_ag.length,areas:_ag,office:node.office?{type:node.office.type,label:node.office.label,icon:node.office.icon,regionName:node.office.regionName,scopeKind:node.office.scopeKind,scopeId:node.office.scopeId,groupId:node.office.groupId,sidoId:node.office.sidoId,since:node.office.since,until:node.office.until,termYears:node.office.termYears,share:node.office.share,score:node.office.score}:null,children:(node.children||[]).slice(),refused:loy<REFUSE_LOYALTY};
}

/* ─────────────────────────── 비용·위험 계수 ─────────────────────────── */
function recruitCost(s,newDepth){return priceOf(s,Math.round(RECRUIT_BASE*DEPTH_COST[clamp(newDepth,1,DEPTH_MAX)-1]));}
function rewardCost(s,depth){return priceOf(s,Math.round(REWARD_BASE*DEPTH_COST[clamp(depth,1,DEPTH_MAX)-1]));}
function directiveCost(s,kind,depth){return priceOf(s,Math.round((DIRECTIVE_BASE[kind]||3000000)*DEPTH_COST[clamp(depth,1,DEPTH_MAX)-1]));}
function runCost(s,officeId,depth){var o=OFFICES[officeId];if(!o)return 0;return priceOf(s,Math.round(o.cost*DEPTH_COST[clamp(depth,1,DEPTH_MAX)-1]));}
function runExposure(officeId,depth){return r2((RUN_EXPOSURE[officeId]||8)*DEPTH_EXPOSURE[clamp(depth,1,DEPTH_MAX)-1]);}
function nodeExposureOf(depth){return r1(100*DEPTH_EXPOSURE[clamp(depth,1,DEPTH_MAX)-1]);}
function rateOf(depth){return DEPTH_RATE[clamp(depth,1,DEPTH_MAX)-1];}
function costMultOf(depth){return DEPTH_COST[clamp(depth,1,DEPTH_MAX)-1];}

/* ─────────────────────────── 1) 하위 라인 영입 ─────────────────────────── */
function recruitLineNode(s,parentUid){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;
 var parent=pp.nodes[parentUid];
 if(!parent)return fail('상위 라인 노드를 찾을 수 없습니다');
 var pd=parent.depth||1;
 var newDepth=pd+1;
 if(newDepth>DEPTH_MAX)return fail('최대 5단계 점조직까지 확장 가능 — '+pd+'차 노드 아래로는 더 영입할 수 없습니다');
 if(!Array.isArray(parent.children))parent.children=[];
 var _cap232=(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.childCapOf)?root.RW_LINE_CAREER.childCapOf(s,parent):MAX_CHILDREN; /* [B232] 전 계층 직속 하위 정원 8~15(기본 8) */
 if(parent.children.length>=_cap232)return fail('이 노드의 직속 하위 정원('+_cap232+'명)에 도달했습니다 — 본체·1차~4차 모두 기본 8명 → 최대 15명(등급·성장·공직·영토·자금), 다른 노드에 영입하세요');
 if(Object.keys(pp.nodes).length>=MAX_NODES)return fail('내 라인 규모 한도('+MAX_NODES+'명)에 도달했습니다');
 var cost=recruitCost(s,newDepth);
 if((p.cash||0)<cost)return fail('공작비 부족 — 필요 '+fmtWon(cost));
 pp.seq=(pp.seq||0)+1;var seq=pp.seq;
 var gender=(h01('b219|g|'+parent.uid+'|'+seq)<0.5)?'m':'f';
 var name=randomName(gender);
 var uid='pl'+seq+'_d'+newDepth;
 var guard=0;while(pp.nodes[uid]&&guard++<50){pp.seq=(pp.seq||0)+1;uid='pl'+pp.seq+'_d'+newDepth;}
 var hs=h01('b219|sk|'+parent.uid+'|'+seq),hl=h01('b219|ly|'+parent.uid+'|'+seq),ha=h01('b219|am|'+parent.uid+'|'+seq);
 var pLoy=nodeLoyalty(s,parent),pSkill=clamp(parent.skill||50,20,95);
 var skill=clamp(Math.round(pSkill*0.88+4+hs*10),25,95);
 var loyalty=clamp(Math.round(35+(pLoy-50)*0.5+hl*25),15,90);
 var ambition=clamp(Math.round(35+(100-loyalty)*0.3+newDepth*4+ha*20),5,95);
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 ledgerAdd(s,'정치','내 라인 영입 ('+newDepth+'차 '+name+')',-cost,[{k:'정치',t:'비선 점조직 '+newDepth+'차 영입 · 상위 '+pd+'차 '+parent.name,a:-cost}]);
 var node={uid:uid,depth:newDepth,parentUid:parent.uid,rootSubUid:parent.rootSubUid||parent.uid,rootLevel:parent.rootLevel||parent.level||1,rootType:parent.rootType||parent.type||'econ',name:name,gender:gender,loyalty:loyalty,ambition:ambition,skill:skill,exposure:nodeExposureOf(newDepth),office:null,children:[],since:s.clock||0,createdAt:s.clock||0,defiance:0,refusedAt:0,funds:35+Math.floor(ha*20),lossStreak:0,challenge:null,rival:null,boostUntil:0,suppressedUntil:0,appointedAt:0};
 pp.nodes[uid]=node;
 parent.children.push(uid);
 if(parent.depth===1&&parent.subUid){var sb=subByUid(s,parent.subUid);if(sb){if(!Array.isArray(sb.subAgents))sb.subAgents=[];if(sb.subAgents.indexOf(uid)<0)sb.subAgents.push(uid);}}
 pp.stats.recruited=(pp.stats.recruited||0)+1;
 pp.log.unshift({at:s.clock,kind:'recruit',uid:uid,depth:newDepth,name:name});
 if(pp.log.length>30)pp.log.length=30;
 pushFeed(s,'🕸️ 내 라인 '+newDepth+'차 '+name+' 영입 — 상위 '+pd+'차 '+parent.name+' · 공작비 '+fmtWon(cost)+' · 충성 '+loyalty+'% · 능력 '+skill,'good');
 return ok({msg:'내 라인 '+newDepth+'차 '+name+' 영입 (공작비 '+fmtWon(cost)+' · 충성 '+loyalty+'%)',node:nodeView(s,node),cost:cost,depth:newDepth,costMult:costMultOf(newDepth),cash:p.cash});
}

/* ─────────────────────────── 2) 대리 출마 ─────────────────────────── */
function resolveScope(s,officeId,arg){
 var w=W(),p=s.player;
 if(officeId==='presidential')return {kind:'country',id:'kr',sidoId:null,groupId:null,regionId:null,name:'대한민국'};
 var regs=w.REGIONS||{};
 var defReg=null;
 if(p&&p.regionId&&regs[p.regionId])defReg=regs[p.regionId];
 if(!defReg){
  try{var sim=SIM();var ow=(sim&&sim.ownedRegions)?sim.ownedRegions(s):[];for(var i=0;i<ow.length;i++){if(regs[ow[i].id]){defReg=regs[ow[i].id];break;}}}catch(e){}
 }
 if(officeId==='sido'){
  var sid=arg?String(arg):(defReg?String(defReg.sidoId):null);
  var sd=(sid&&w.SIDO_MAP)?w.SIDO_MAP[sid]:null;
  if(!sd)return null;
  return {kind:'sido',id:sid,sidoId:sid,groupId:null,regionId:null,name:sd.name||sd.shortName||sid};
 }
 if(officeId!=='general'&&officeId!=='group')return null;
 var gid=null,reg=null;
 if(arg){
  if(regs[arg]){reg=regs[arg];gid=reg.groupId;}
  else if(w.GROUPS&&w.GROUPS[arg]){gid=String(arg);var g0=w.GROUPS[arg];if(g0&&g0.regionIds&&g0.regionIds.length)reg=regs[g0.regionIds[0]]||null;}
 }
 if(!gid&&defReg){gid=defReg.groupId;reg=defReg;}
 if(!gid)return null;
 var g=w.GROUPS?w.GROUPS[gid]:null;
 if(!reg&&g&&g.regionIds&&g.regionIds.length)reg=regs[g.regionIds[0]]||null;
 var sidoName=reg?reg.sidoName:(g?g.sidoName:null);
 var gname=g?g.name:String(gid);
 return {kind:(officeId==='general'?'region':'group'),id:String(gid),sidoId:reg?reg.sidoId:(g?g.sidoId:null),groupId:String(gid),regionId:reg?reg.id:null,name:(sidoName?sidoName+' ':'')+gname};
}
/* 기본 출마지(UI 버튼용): 플레이어가 소유 구역이 있는 그룹/시도 우선 */
function defaultScopeArg(s,officeId){
 var w=W(),p=s.player;
 if(officeId==='presidential')return 'kr';
 var ow=[];
 try{var sim=SIM();ow=(sim&&sim.ownedRegions)?sim.ownedRegions(s):[];}catch(e){ow=[];}
 var preg=(p&&p.regionId&&w.REGIONS)?w.REGIONS[p.regionId]:null;
 if(officeId==='sido'){
  if(preg&&ow.some(function(r){return String(r.sidoId)===String(preg.sidoId);}))return String(preg.sidoId);
  if(ow.length&&ow[0].sidoId)return String(ow[0].sidoId);
  return preg?String(preg.sidoId):null;
 }
 if(preg&&ow.some(function(r){return String(r.groupId)===String(preg.groupId);}))return String(preg.groupId);
 if(ow.length&&ow[0].groupId)return String(ow[0].groupId);
 return preg?String(preg.groupId):null;
}
function coversScope(sub,scope){
 if(!sub||!scope)return false;
 var st=sub.scopeType,sid=(sub.scopeId!=null?String(sub.scopeId):null);
 if(scope.kind==='country')return st==='country'&&sid===scope.id;
 if(scope.kind==='sido'){
  if(st==='sido'&&sid===String(scope.sidoId))return true;
  if(st==='zone'&&sid&&scope.sidoId){try{var sim=SIM();var z=(sim&&sim.zoneOfSido)?sim.zoneOfSido(scope.sidoId):null;if(z&&String(z)===sid)return true;}catch(e){}}
  return false;
 }
 if(st==='group'&&sid===String(scope.groupId))return true;
 if(st==='sido'&&sid&&scope.sidoId&&sid===String(scope.sidoId))return true;
 if(st==='zone'&&sid&&scope.sidoId){try{var sim2=SIM();var z2=(sim2&&sim2.zoneOfSido)?sim2.zoneOfSido(scope.sidoId):null;if(z2&&String(z2)===sid)return true;}catch(e){}}
 if(st==='country'&&sid==='kr')return true;
 if(scope.regionId&&sub.regionId&&String(sub.regionId)===String(scope.regionId))return true;
 if(sub.groupId&&scope.groupId&&String(sub.groupId)===String(scope.groupId))return true;
 return false;
}
function chiefBonusOf(s,rootNode,scope){
 var subs=(s.player&&s.player.subordinates)||[];
 var best=0;
 for(var i=0;i<subs.length;i++){
  var sb=subs[i];if(!sb)continue;
  if(coversScope(sb,scope)){var b=(rootNode&&sb.uid===rootNode.uid)?8:4;if(b>best)best=b;}
 }
 return best;
}
function electionPower(s,node,scope){
 var pp=ensureLine(s);
 var root=rootNodeOf(pp,node);
 var loy=nodeLoyalty(s,node);
 var rootLevel=node.rootLevel||node.level||1;
 var rootType=node.rootType||node.type||'econ';
 var score=(node.skill||50)*0.55;
 score+=rootLevel*3.0;
 score+=(rootType==='politics')?5:(rootType==='force'?2:1);
 var chief=chiefBonusOf(s,root,scope);
 score+=chief;
 score+=2.0;
 score+=(loy-50)*0.05;
 /* [B226] #9 자금·조직이 승패를 가른다 — 노드 활동 자금(최대 +4.8) + 직속 하위 조직(최대 +2.4) */
 var funds=clamp(node.funds==null?0:node.funds,0,120);
 var fundsBonus=r1(funds*RIVAL_FUNDS_K);
 var orgBonus=r1(Math.min(3,(node.children||[]).length)*RIVAL_ORG_K); /* [B232] 선거 조직 보너스 상한은 B226 그대로 3명(+2.4) 유지 */
 score+=fundsBonus+orgBonus;
 return {score:r1(score),chief:chief,rootLevel:rootLevel,rootType:rootType,loyalty:loy,fundsBonus:fundsBonus,orgBonus:orgBonus};
}
function rivalScore(s,officeId,scope){
 var yr=Math.floor(((s.clock||0))/YEAR_MIN);
 var h=h01('b219|rival|'+officeId+'|'+scope.id+'|'+yr);
 var rg=RIVAL_RANGE[officeId]||RIVAL_RANGE.group; /* [B226] #9 등급별 현실 기준선 */
 return r1(rg[0]+h*(rg[1]-rg[0]));
}
/* [B224-SEAT] 단일 선출직 좌석 유일성 — 같은 공직+지역(1석)에는 1명만 (대통령·시도지사·구청장·국회의원 지역구) */
function seatKeyOf(officeId,scope){
 if(!officeId||!scope)return null;
 if(officeId==='presidential')return 'presidential|kr';
 if(officeId==='sido')return 'sido|'+String(scope.sidoId||scope.id||'');
 if(officeId==='general')return 'general|'+String(scope.groupId||scope.id||'');
 if(officeId==='group')return 'group|'+String(scope.groupId||scope.id||'');
 return null;
}
function seatKeyOfOffice(off){
 if(!off||!off.type)return null;
 if(off.type==='presidential')return 'presidential|kr';
 if(off.type==='sido')return 'sido|'+String(off.sidoId!=null?off.sidoId:(off.scopeId!=null?off.scopeId:''));
 if(off.type==='general'||off.type==='group')return off.type+'|'+String(off.groupId!=null?off.groupId:(off.scopeId!=null?off.scopeId:(off.regionName||'')));
 return null;
}
function seatHolderNode(s,pp,officeId,scope,excludeUid){
 var now=s.clock||0;var key=seatKeyOf(officeId,scope);if(!key)return null;
 for(var u in pp.nodes){
  if(excludeUid&&u===excludeUid)continue;
  var n=pp.nodes[u];if(!n||!n.office)continue;
  if(now>=(n.office.until||0))continue;
  if(seatKeyOfOffice(n.office)===key)return n;
 }
 return null;
}
function playerSeatConflict(s,officeId,scope){
 var p=s&&s.player;var off=p&&p.pol&&p.pol.office;
 if(!off)return null;
 if(off.until!=null&&(s.clock||0)>off.until)return null;
 var w=W();var reg=(off.regionId&&w.REGIONS)?w.REGIONS[off.regionId]:null;
 if(officeId==='presidential'&&off.type==='presidential')return {type:'presidential',name:off.name||'대통령',until:off.until};
 if(officeId==='general'&&(off.type==='general'||off.type==='by')){
  if(reg&&scope&&scope.groupId&&String(reg.groupId)===String(scope.groupId))return {type:off.type,name:off.name||'국회의원',until:off.until};
 }
 return null;
}
function dedupeSeats(s,pp,preUids){
 var seen={};var dropped=[];var now=s.clock||0;
 /* [B316] 현직 공직(만료 전) 노드만 후보 — 0~1명이면 충돌 자체가 없어 정렬·전수 스캔 생략(기존과 동일 결과).
  *  기존: 전체 897키 Object.keys + 정렬 후 office 보유 노드만 비교. 후보 2명 이상일 때만 같은 기준으로 정렬.
  *  preUids: ensureLine0 가 전 노드 순회 중 모아 넘긴 현직 공직 uid 목록(같은 기준) — 있으면 재스캔 생략. */
 var uids;
 if(preUids){if(preUids.length<2)return dropped;uids=preUids.slice();}
 else{uids=[];for(var u0 in pp.nodes){var n0=pp.nodes[u0];if(n0&&n0.office&&now<(n0.office.until||0))uids.push(u0);}if(uids.length<2)return dropped;}
 uids.sort(function(a,b){
  var na=pp.nodes[a],nb=pp.nodes[b];
  var sa=(na&&na.office&&na.office.since)||0,sb=(nb&&nb.office&&nb.office.since)||0;
  return (sa-sb)||(a<b?-1:a>b?1:0);
 });
 for(var i=0;i<uids.length;i++){
  var uid=uids[i];var n=pp.nodes[uid];if(!n||!n.office)continue;
  if(now>=(n.office.until||0))continue;
  var key=seatKeyOfOffice(n.office);if(!key)continue;
  if(seen[key]){
   var d={uid:uid,name:n.name,label:n.office.label,regionName:n.office.regionName,kept:seen[key]};
   n.office=null;
   pp.officials=(pp.officials||[]).filter(function(o){return o.nodeUid!==uid;});
   dropped.push(d);
  }else seen[key]=uid;
 }
 if(dropped.length){
  try{pushFeed(s,'🧹 내 라인 중복 좌석 정리 — '+dropped.map(function(x){return x.name+'('+x.label+' '+x.regionName+')';}).join(', ')+' · 1석당 1명 규칙으로 해임','warn');}catch(e){}
  if(pp.log){pp.log.unshift({at:s.clock,kind:'seatDedupe',count:dropped.length});if(pp.log.length>30)pp.log.length=30;}
 }
 return dropped;
}
function proxyRunElection(s,nodeUid,officeId,scopeArg){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[nodeUid];
 if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var office=OFFICES[officeId];
 if(!office)return fail('선출직 종류 오류 (presidential·general·sido·group)');
 if(node.office&&(s.clock||0)<node.office.until)return fail(node.name+'은(는) 이미 '+node.office.label+' 임기 중입니다 (D-'+Math.ceil((node.office.until-(s.clock||0))/DAY_MIN)+'일)');
 var scope=resolveScope(s,officeId,scopeArg);
 if(!scope)return fail('출마 지역을 찾을 수 없습니다 ('+officeId+' · '+(scopeArg||'기본 지역')+')');
 /* [B224-SEAT] 좌석 유일성 — 같은 공직+지역에 현직 내 라인 노드 또는 플레이어 본인이 있으면 차단(1석 1명) */
 if(seatKeyOf(officeId,scope)){
  var _holder=seatHolderNode(s,pp,officeId,scope,node.uid);
  if(_holder)return fail('🚫 '+office.label+' ('+scope.name+') 좌석은 이미 내 라인 '+(_holder.depth||1)+'차 '+_holder.name+'이(가) 현직입니다 (D-'+Math.max(1,Math.ceil(((typeof _holder.office.until==='number'?_holder.office.until:0)-(s.clock||0))/DAY_MIN))+'일) — 1석당 1명만 유지됩니다');
  var _pconf=playerSeatConflict(s,officeId,scope);
  if(_pconf)return fail('🚫 '+office.label+' ('+scope.name+') 좌석은 이미 플레이어 본인('+_pconf.name+')이(가) 재직 중입니다 — 1석당 1명만 유지됩니다');
 }
 var cost=runCost(s,officeId,node.depth);
 if((p.cash||0)<cost)return fail('대리 출마 자금 부족 — 필요 '+fmtWon(cost));
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 ledgerAdd(s,'정치',office.label+' 대리 출마 — '+node.name+' ('+scope.name+')',-cost,[{k:'정치',t:node.depth+'차 '+node.name+' '+office.label+' 대리 출마 자금 ('+scope.name+')',a:-cost}]);
 var pw=electionPower(s,node,scope);
 var rival=rivalScore(s,officeId,scope);
 var win=pw.score>=rival;
 var h=h01('b219|share|'+officeId+'|'+scope.id+'|'+node.uid+'|'+dayIdx(s));
 var share=win?r1(clamp(38+(pw.score-rival)*1.5+h*8,40,82)):r1(clamp(30+(pw.score-rival)*1.1+h*6,12,49));
 var exp=runExposure(officeId,node.depth);
 pp.exposure=clamp(r1((pp.exposure||0)+exp),0,100);
 pp.stats.runs=(pp.stats.runs||0)+1;
 var res={nodeUid:node.uid,name:node.name,depth:node.depth,office:officeId,officeLabel:office.label,scope:scope,score:pw.score,rival:rival,chiefBonus:pw.chief,fundsBonus:pw.fundsBonus,orgBonus:pw.orgBonus,share:share,win:win,cost:cost,costMult:costMultOf(node.depth),exposureAdded:exp,exposureTotal:pp.exposure}; /* [B226] #9 자금·조직 보너스 노출 */
 if(win){
  var termMin=office.term*YEAR_MIN;
  node.office={type:officeId,label:office.label,icon:office.icon,regionName:scope.name,scopeKind:scope.kind,scopeId:scope.id,groupId:scope.groupId||null,sidoId:scope.sidoId||null,regionId:scope.regionId||null,since:s.clock||0,until:(s.clock||0)+termMin,termYears:office.term,share:share,score:pw.score};
  node.officeWins=(node.officeWins||0)+1;
  pp.officials.push({nodeUid:node.uid,name:node.name,depth:node.depth,rootSubUid:node.rootSubUid||node.uid,office:officeId,officeLabel:office.label,regionName:scope.name,since:node.office.since,until:node.office.until,share:share});
  pp.stats.wins=(pp.stats.wins||0)+1;
  pushFeed(s,'🎭 막후 당선 — '+node.depth+'차 '+node.name+' · '+office.label+' ('+scope.name+') · 득표율 '+share+'% · 노출 +'+exp,'good');
  pushNews(s,{tag:'[선거]',cat:'politics',headline:'RW NEWS '+office.label+' '+scope.name+' — '+node.name+' 당선 확정 (득표율 '+share+'%)',body:'개표 결과 '+node.name+' 후보가 '+share+'%로 당선됐다. 지역 기반 조직의 조용한 지원이 승부를 갈랐다는 분석이 나온다.',kind:'good'});
  res.msg='🎭 '+node.name+' '+office.label+' ('+scope.name+') 당선! 득표율 '+share+'% · 노출 +'+exp;
 }else{
  pushFeed(s,'🎭 막후 낙선 — '+node.depth+'차 '+node.name+' · '+office.label+' ('+scope.name+') · 득표율 '+share+'% (점수 '+pw.score+' < 기준 '+rival+') · 노출 +'+exp,'warn');
  res.msg='🎭 '+node.name+' '+office.label+' ('+scope.name+') 낙선 — 득표율 '+share+'% (점수 '+pw.score+' / 기준 '+rival+')';
 }
 pp.log.unshift({at:s.clock,kind:'run',uid:node.uid,office:officeId,win:win,share:share});
 if(pp.log.length>30)pp.log.length=30;
 /* [LINE-B220] 구·시도 공직 취득 시 광역 장악 임계·상위 견제 자동 재평가 */
 if(win&&(officeId==='group'||officeId==='general'||officeId==='sido')){try{evaluatePromotions(s);}catch(_eEv){}}
 return ok(res);
}

/* ─────────────────────────── 3) 막후 지시 ─────────────────────────── */
function scopeRegionsOf(s,office){
 var sim=SIM();var out=[];var ow=[];
 try{ow=(sim&&sim.ownedRegions)?sim.ownedRegions(s):[];}catch(e){ow=[];}
 for(var i=0;i<ow.length;i++){
  var r=ow[i];if(!r)continue;
  if(office.type==='presidential'){out.push(r.id);continue;}
  if(office.type==='sido'){if(String(r.sidoId)===String(office.sidoId))out.push(r.id);continue;}
  if(office.type==='general'||office.type==='group'){if(String(r.groupId)===String(office.groupId))out.push(r.id);continue;}
 }
 return out;
}
function proxyDirective(s,nodeUid,kind){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[nodeUid];
 if(!node)return fail('라인 노드를 찾을 수 없습니다');
 if(!node.office||(s.clock||0)>=(node.office.until||0))return fail(node.name+'은(는) 현직 막후 공직자가 아닙니다 (대리 출마·당선 필요)');
 var dd=DIRECTIVES[kind];if(!dd)return fail('지시 종류 오류 (budget·dereg·network)');
 /* [B226] #8 관할 보유 구역 0개면 비용·노출·충성 차감 전 거부 (budget·dereg) */
 var ids=scopeRegionsOf(s,node.office);
 if((kind==='budget'||kind==='dereg')&&!ids.length)return fail('⛔ '+node.office.label+' '+node.office.regionName+' — 관할 보유 구역이 0개라 '+dd.label+' 지시 효과가 없습니다 (비용·노출·충성 차감 없음)');
 /* [B224-CD] 쿨다운 체크를 충성<30% 거부보다 앞으로 — 거부에도 1일 쿨다운을 걸어 같은 날 3연타로 defiance 3→즉시 독립하는 악용·오조작 차단 */
 var cd=pp.cd['d:'+nodeUid]||0;
 if((s.clock||0)<cd)return fail('막후 지시 쿨다운 D-'+Math.ceil((cd-(s.clock||0))/DAY_MIN)+'일');
 var loy=nodeLoyalty(s,node);
 if(loy<REFUSE_LOYALTY){
  var _refDay=dayIdx(s);
  node.refusedAt=s.clock||0;
  if(node.refusedDay!==_refDay){node.refusedDay=_refDay;node.defiance=(node.defiance||0)+1;}
  pp.cd['d:'+nodeUid]=(s.clock||0)+REFUSE_CD_DAYS*DAY_MIN;
  pushFeed(s,'🙅 막후 지시 거부 — '+node.depth+'차 '+node.name+' (충성도 '+loy+'% < '+REFUSE_LOYALTY+'%) — 포상·자금 지원으로 관리 필요 (거부 '+node.defiance+'/'+BETRAY_DEFIANCE+' · '+REFUSE_CD_DAYS+'일 쿨다운)','warn');
  return fail('⛔ '+node.name+'이(가) 지시를 거부했습니다 (충성도 '+loy+'% · '+BETRAY_DEFIANCE+'회 거부 시 독립 선언 · 누적 '+node.defiance+'/'+BETRAY_DEFIANCE+' · '+REFUSE_CD_DAYS+'일 쿨다운)');
 }
 var cost=directiveCost(s,kind,node.depth);
 if((p.cash||0)<cost)return fail('공작비 부족 — 필요 '+fmtWon(cost));
 var rate=DEPTH_RATE[node.depth-1];
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 ledgerAdd(s,'정치',node.office.label+' 막후 지시('+dd.label+') — '+node.name,-cost,[{k:'정치',t:'막후 지시 공작비 · '+node.depth+'차 '+node.name+' ('+dd.label+')',a:-cost}]);
 node.lastDirectiveAt=s.clock;node.lastDirectiveKind=kind;
 pp.cd['d:'+nodeUid]=(s.clock||0)+DIRECTIVE_CD_DAYS*DAY_MIN;
 pp.stats.directives=(pp.stats.directives||0)+1;
 var ids=scopeRegionsOf(s,node.office);
 var dSup=0,regN=0,appliedN=0;
 for(var i=0;i<ids.length;i++){
  var rs=s.regions&&s.regions[ids[i]];if(!rs)continue;regN++;appliedN++;
  if(kind==='budget'){
   var s0=rs.support||0;rs.support=clamp(r1(s0+1.2*rate),0,100);dSup+=rs.support-s0;
   var pm=rs.priceMult||1;rs.priceMult=r3(clamp(pm*(1+0.004*rate),MULT_FLOOR,MULT_CAP_PRICE)); /* [B224] 지가 배수 전역 상한 5 일치 */
   try{var er=(s.ext&&s.ext.elect&&s.ext.elect.regions)?s.ext.elect.regions[ids[i]]:null;if(er)er.stability=clamp(r1((er.stability||50)+0.8*rate),0,100);}catch(e){}
  }else if(kind==='dereg'){
   var im=rs.incomeMult||1;rs.incomeMult=r3(clamp(im*(1+0.01*rate),MULT_FLOOR,MULT_CAP_INCOME)); /* [B224] 세수 배수 전역 상한 4 일치 */
   var s1=rs.support||0;rs.support=clamp(r1(s1+0.4*rate),0,100);dSup+=rs.support-s1;
  }else{
   var s2=rs.support||0;rs.support=clamp(r1(s2+0.8*rate),0,100);dSup+=rs.support-s2;
  }
 }
 var pmRatio=(kind==='budget'&&appliedN>0)?r3(1+0.004*rate):1;
 var imRatio=(kind==='dereg'&&appliedN>0)?r3(1+0.01*rate):1;
 if(kind==='network'){
  if(p.pol)p.pol.favor=clamp(r1((p.pol.favor||0)+2*rate),0,100);
  pushNews(s,{tag:'[정치]',cat:'politics',headline:'여론전 — '+node.name+' 측 인맥·여론 지원',body:'지역 여론·인맥 네트워크가 '+node.office.regionName+' 일대에 우호적 메시지를 확산했다.',kind:'info'});
 }
 var expAdd=r2(DIRECTIVE_EXPOSURE*DEPTH_EXPOSURE[node.depth-1]);
 pp.exposure=clamp(r1((pp.exposure||0)+expAdd),0,100);
 setNodeLoyalty(s,node,loy-1.5);
 pp.log.unshift({at:s.clock,kind:'directive',uid:nodeUid,dk:kind});
 if(pp.log.length>30)pp.log.length=30;
 return ok({msg:'🎭 막후 지시 — '+dd.label+' · '+node.office.label+' '+node.office.regionName+' ('+regN+'개 구역 · 공작비 '+fmtWon(cost)+')',kind:kind,depth:node.depth,transmission:rate,eff:rate,cost:cost,costMult:costMultOf(node.depth),regions:regN,dSup:r1(dSup),dPriceMult:pmRatio,dIncomeMult:imRatio,exposureAdded:expAdd,exposureTotal:pp.exposure,loyalty:nodeLoyalty(s,node)});
}
function proxyReward(s,nodeUid){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[nodeUid];
 if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var cd=pp.cd['r:'+nodeUid]||0;
 if((s.clock||0)<cd)return fail('포상 쿨다운 D-'+Math.ceil((cd-(s.clock||0))/DAY_MIN)+'일');
 var cost=rewardCost(s,node.depth);
 if((p.cash||0)<cost)return fail('포상 자금 부족 — 필요 '+fmtWon(cost));
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 ledgerAdd(s,'정치','내 라인 포상 — '+node.name+' ('+node.depth+'차)',-cost,[{k:'정치',t:'포상·자금 지원 ('+node.depth+'차 '+node.name+')',a:-cost}]);
 var before=nodeLoyalty(s,node);
 setNodeLoyalty(s,node,before+12);
 node.defiance=0;node.refusedDay=null; /* [B224] 거부 누적·일자 초기화 */
 pp.cd['r:'+nodeUid]=(s.clock||0)+REWARD_CD_DAYS*DAY_MIN;
 pp.stats.rewards=(pp.stats.rewards||0)+1;
 pushFeed(s,'🎁 내 라인 포상 — '+node.depth+'차 '+node.name+' 충성도 '+before+'% → '+nodeLoyalty(s,node)+'% (공작비 '+fmtWon(cost)+')','good');
 return ok({msg:'🎁 '+node.name+' 포상 — 충성도 '+before+'% → '+nodeLoyalty(s,node)+'% (공작비 '+fmtWon(cost)+')',cost:cost,loyalty:nodeLoyalty(s,node)});
}

/* ─────────────────────────── 4) 배신·독립 / 꼬리 자르기 ─────────────────────────── */
function betrayNode(s,node,reason){
 var pp=ensureLine(s);
 var uids=collectSubtree(pp,node.uid);
 var officesLost=[];
 for(var i=0;i<uids.length;i++){var n=pp.nodes[uids[i]];if(n&&n.office)officesLost.push({name:n.name,office:n.office.label,regionName:n.office.regionName});}
 var depth=node.depth||2;
 var expAdd=r1(clamp(12*DEPTH_BETRAY[clamp(depth,1,DEPTH_MAX)-1]+4*uids.length,0,40));
 pp.exposure=clamp(r1((pp.exposure||0)+expAdd),0,100);
 removeSubtree(s,pp,node.uid);
 pp.stats.betray=(pp.stats.betray||0)+1;
 pp.log.unshift({at:s.clock,kind:'betray',uid:node.uid,depth:depth});
 if(pp.log.length>30)pp.log.length=30;
 pushFeed(s,'🩸 내 라인 배신·독립 — '+depth+'차 '+node.name+' (사유: '+reason+') · 하위 '+Math.max(0,uids.length-1)+'명 가지째 이탈'+(officesLost.length?' · 공직 '+officesLost.length+'석 상실':'')+' · 노출 +'+expAdd,'bad');
 pushNews(s,{tag:'[속보]',cat:'politics',headline:'내 라인 이탈 — '+node.name+' 독립 선언',body:node.name+'이(가) 상부 라인과 결별을 선언하고 하위 조직을 이끌고 이탈했다.'+(officesLost.length?' 공직 '+officesLost.length+'석도 함께 이탈했다.':''),kind:'bad'});
 return ok({msg:'🩸 '+node.name+' 배신·독립 — 하위 '+Math.max(0,uids.length-1)+'명 가지째 이탈',betray:true,removed:uids,officesLost:officesLost,exposureAdded:expAdd,exposureTotal:pp.exposure,reason:reason});
}
function checkBetrayals(s){
 s=s||STATE();var pp=ensureLine(s);if(!pp)return ok({betrayed:[],count:0});
 var day=dayIdx(s);
 var uids=nodeUidsByDepthStable(pp); /* [B316] 깊이 안정 정렬 — 기존 정렬과 동일 순서 */
 var list=[];
 for(var i=0;i<uids.length;i++){
  var n=pp.nodes[uids[i]];if(!n||n.depth<2)continue;
  var loy=nodeLoyalty(s,n);
  var reason=null;
  if(loy<=BETRAY_LOYALTY)reason='충성도 '+loy+'% 바닥';
  else if(loy<REFUSE_LOYALTY){
   if((n.defiance||0)>=BETRAY_DEFIANCE)reason='반복 지시 거부 '+n.defiance+'회';
   else{
    var risk=DEPTH_BETRAY[n.depth-1]*(1-loy/100)*(0.6+(n.ambition||40)/250);
    var roll=h01('b219|betray|'+n.uid+'|'+day);
    if(roll<risk*0.35)reason='야심·불만 누적 (배신 위험 '+Math.round(risk*100)+'%)';
   }
  }
  if(reason){var r=betrayNode(s,n,reason);list.push({uid:n.uid,name:n.name,depth:n.depth,reason:reason,removed:r.removed,officesLost:r.officesLost});}
 }
 return ok({betrayed:list,count:list.length});
}
function cutLineBranch(s,nodeUid){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[nodeUid];
 if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var uids=collectSubtree(pp,node.uid);
 var officesLost=[];
 for(var i=0;i<uids.length;i++){var n=pp.nodes[uids[i]];if(n&&n.office)officesLost.push({name:n.name,office:n.office.label,regionName:n.office.regionName});}
 var expBefore=pp.exposure||0;
 var reduce=r1(Math.min(expBefore,25+(node.office?10:0)+8*uids.length));
 var depth=node.depth||1;
 removeSubtree(s,pp,node.uid);
 if(depth===1&&p&&Array.isArray(p.subordinates)){
  p.subordinates=p.subordinates.filter(function(sb){return sb&&sb.uid!==node.uid;});
 }
 pp.exposure=clamp(r1(expBefore-reduce),0,100);
 pp.stats.cut=(pp.stats.cut||0)+1;
 pp.log.unshift({at:s.clock,kind:'cut',uid:node.uid,depth:depth});
 if(pp.log.length>30)pp.log.length=30;
 pushFeed(s,'✂️ 꼬리 자르기 — '+depth+'차 '+node.name+' 이하 '+uids.length+'명 라인 영구 제거'+(officesLost.length?' · 공직 '+officesLost.length+'석 이탈':'')+' · 본체 노출도 '+expBefore+' → '+pp.exposure,'warn');
 return ok({msg:'✂️ 꼬리 자르기 — '+node.name+' 이하 '+uids.length+'명 제거 · 노출도 '+expBefore+' → '+pp.exposure+' · 되돌릴 수 없음',cut:true,removed:uids,removedCount:uids.length,officesLost:officesLost,exposureBefore:expBefore,exposureAfter:pp.exposure,exposureReduced:reduce});
}

/* [B224-CUT] 꼬리 자르기 확인 모달용 미리보기 — 1탭 즉시 삭제 방지 (취소/꼬리 자르기 2단계 확인은 app.js pxAct 훅) */
function cutPreview(s,nodeUid){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var node=pp.nodes[nodeUid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var uids=collectSubtree(pp,node.uid);
 var now=s.clock||0;var offs=0;
 for(var i=0;i<uids.length;i++){var n=pp.nodes[uids[i]];if(n&&n.office&&now<(n.office.until||0))offs++;}
 var subs=Math.max(0,uids.length-1);
 var text='✂️ 꼬리 자르기 — '+node.name+'과 하위 '+subs+'명(공직 '+offs+'석)이 영구 제거됩니다. 되돌릴 수 없습니다.';
 return ok({msg:text,text:text,uid:node.uid,name:node.name,depth:node.depth||1,subCount:subs,removedCount:uids.length,officeCount:offs});
}

/* [B311] 세대 승계 — 내 라인 전면 유지(1~5차 노드·직속 하위 연결·공직·직책/보직·영향 구역·자금·우호 지분·신임도·장악률 100% 보존 · 삭제 0명)
   노출도 절반 완화 · 만료 공직 정리 · 임시 challenge/rival·쿨다운 초기화만 수행한다. */
function onSuccession(s){
 if(!s||!s.player||!s.proxyPol)return null;
 var now=s.clock||0;
 /* [B311] ensureLine 이 만료 공직을 먼저 null 처리하므로, 만료된 공직 목록은 정규화 전에 미리 잡아 둔다. */
 var expiredOffices=[];
 try{var _p0=s.proxyPol;if(_p0&&_p0.nodes){for(var _eu in _p0.nodes){var _en=_p0.nodes[_eu];if(_en&&_en.office&&now>=(_en.office.until||0))expiredOffices.push({uid:_en.uid,name:_en.name,label:_en.office.label,regionName:_en.office.regionName});}}}catch(_ePe){}
 /* [B311] 플레이어 사망 승계 흐름: engine-sim 이 새 플레이어 subordinates 에 故심복의 자녀(새 uid)를 넣으면
    옛 1차 노드를 자녀 sub uid 로 이어준다(하위 가지·공직·영향 구역·자금·지분·직책 무유실). */
 try{if(root.RW_SUB_HEIR&&typeof root.RW_SUB_HEIR.bridgePlayerDeath==='function')root.RW_SUB_HEIR.bridgePlayerDeath(s);}catch(_eBr311){}
 var pp=ensureLine(s);if(!pp)return null;
 var exposureBefore=pp.exposure||0;
 var exposureAfter=r1(clamp(exposureBefore*0.5,0,100));
 pp.exposure=exposureAfter;
 var removed=[];var keptOffices=0,keptAreas=0,keptCareers=0,keptStakes=0,keptFunds=0;
 var uids=Object.keys(pp.nodes);
 uids.sort(function(a,b){return ((pp.nodes[a]&&pp.nodes[a].depth)||1)-((pp.nodes[b]&&pp.nodes[b].depth)||1);});
 for(var i=0;i<uids.length;i++){
  var uid=uids[i];var n=pp.nodes[uid];if(!n)continue;
  if(!Array.isArray(n.children))n.children=[];
  /* 임시 상태만 초기화 — 직책·보직(career/post/ownerApproved)·공직(office)·영향 구역·자금·지분(stakes)은 그대로 유지 */
  n.defiance=0;n.refusedAt=0;n.refusedDay=null;n.challenge=null;n.rival=null;n.suppressedUntil=0;n.boostUntil=0;n.lossStreak=0;
  if(n.office){
   if(now<(n.office.until||0))keptOffices++;
   else{expiredOffices.push({uid:n.uid,name:n.name,label:n.office.label,regionName:n.office.regionName});n.office=null;}
  }
  if(n.career)keptCareers++;
  if(n.stakes){for(var sid in n.stakes){var st=n.stakes[sid];if(st&&((st.esop||0)+(st.own||0)+(st.white||0)+(st.nominee||0))>0)keptStakes++;}}
  if(typeof n.funds==='number'&&isFinite(n.funds))keptFunds+=n.funds;
 }
 pp.officials=(pp.officials||[]).filter(function(o){var n4=o&&pp.nodes[o.nodeUid];return !!(n4&&n4.office&&n4.office.since===o.since&&now<(n4.office.until||0));});
 for(var g in (pp.areas||{})){var a=pp.areas[g];if(!a||(!pp.nodes[a.ownerUid]&&!pp.nodes[a.officeUid]))delete pp.areas[g];else keptAreas++;}
 var roots=[];
 for(var u3 in pp.nodes){
  var n3=pp.nodes[u3];if(!n3)continue;
  n3.children=n3.children.filter(function(c){return !!pp.nodes[c];});
  if((n3.depth||1)===1){roots.push(u3);if(n3.subUid){var sb=subByUid(s,n3.subUid);if(sb){if(!Array.isArray(sb.subAgents))sb.subAgents=[];sb.subAgents.length=0;for(var c3=0;c3<n3.children.length;c3++)sb.subAgents.push(n3.children[c3]);}}}
 }
 pp.cd={};pp.rivalCd={};pp.rivalSeq=0;pp.lastDay=null;pp.autoDay=null;pp.lastDayAuto=null;
 bumpStat(pp,'successions');
 var after=Object.keys(pp.nodes).length;
 pp.log.unshift({at:now,kind:'succession',exposureBefore:exposureBefore,exposureAfter:exposureAfter,removed:0,keptNodes:after,keptOffices:keptOffices,keptAreas:keptAreas,expiredOffices:expiredOffices.length});
 if(pp.log.length>30)pp.log.length=30;
 pushFeed(s,'🎭 가문 승계 — 내 라인 전면 유지: 노출도 '+exposureBefore+' → '+exposureAfter+' (절반) · 1~5차 내 라인 '+after+'명 · 공직 '+keptOffices+'석 · 영향 구역 '+keptAreas+'곳 전원 유지'+(expiredOffices.length?' · 임기 만료 공직 '+expiredOffices.length+'석 정리':'')+' · 쿨다운 초기화','info');
 return ok({exposureBefore:exposureBefore,exposureAfter:exposureAfter,removed:removed,removedCount:0,dismissedOffices:expiredOffices,officesRemoved:expiredOffices.length,officesKept:keptOffices,areasKept:keptAreas,careersKept:keptCareers,stakesKept:keptStakes,fundsKept:keptFunds,roots:roots,nodesBefore:uids.length,nodesAfter:after});
}


/* ═══════════════════════ [LINE-B220] 자율 세력 확장 · 심복 공천 · 광역 승격 · 상위 견제 · 몰락 · 개입 ═══════════════════════ */
/* [B316] 노드 uid 를 depth 오름차순 → uid 사전순으로 정렬한 배열. 기존
 *   Object.keys(pp.nodes).sort(function(a,b){return ((depth a)-(depth b))||(a<b?-1:1);}) 와 100% 같은 순서
 *   (깊이 1~5 버킷 + 기본 문자열 정렬 = UTF-16 코드유닛 비교) 이지만 비교 함수 호출·클로저 비용이 없다. */
function nodeUidsSortedByDepth(pp){
 var b1=[],b2=[],b3=[],b4=[],b5=[],bx=[];
 for(var u in pp.nodes){if(!pp.nodes[u])continue;var d=pp.nodes[u].depth||1;if(d<=1)b1.push(u);else if(d===2)b2.push(u);else if(d===3)b3.push(u);else if(d===4)b4.push(u);else if(d===5)b5.push(u);else bx.push(u);}
 b1.sort();b2.sort();b3.sort();b4.sort();b5.sort();bx.sort();
 return b1.concat(b2,b3,b4,b5,bx);
}
/* 깊이만 안정 정렬(같은 깊이는 Object.keys 삽입 순서 유지) — checkBetrayals 원 비교기와 동일 순서 */
function nodeUidsByDepthStable(pp){
 var b1=[],b2=[],b3=[],b4=[],b5=[],bx=[];
 for(var u in pp.nodes){if(!pp.nodes[u])continue;var d=pp.nodes[u].depth||1;if(d<=1)b1.push(u);else if(d===2)b2.push(u);else if(d===3)b3.push(u);else if(d===4)b4.push(u);else if(d===5)b5.push(u);else bx.push(u);}
 return b1.concat(b2,b3,b4,b5,bx);
}
function activeOfficeOf(s,node){return (node&&node.office&&((s.clock||0)<(node.office.until||0)))?node.office:null;}
function fundsInitOf(n){var h=h01('b220|funds|'+String((n&&n.uid)||'x'));return (((n&&n.depth)||1)===1?60:35)+Math.floor(h*25);}
function initNodeB220(n){
 if(!n)return;
 if(typeof n.funds!=='number'||!isFinite(n.funds))n.funds=fundsInitOf(n);
 if(typeof n.lossStreak!=='number'||!isFinite(n.lossStreak))n.lossStreak=0;
 if(!Array.isArray(n.children))n.children=[];
 if(n.challenge===undefined)n.challenge=null;
 if(n.rival===undefined)n.rival=null;
 if(typeof n.boostUntil!=='number'||!isFinite(n.boostUntil))n.boostUntil=0;
 if(typeof n.suppressedUntil!=='number'||!isFinite(n.suppressedUntil))n.suppressedUntil=0;
 if(typeof n.appointedAt!=='number')n.appointedAt=0;
}
function subtreeSetOf(pp,uid){var o={};var l=collectSubtree(pp,uid);for(var i=0;i<l.length;i++)o[l[i]]=1;return o;}
function subtreeSizeOf(pp,uid){return collectSubtree(pp,uid).length;}
function isCrisisNode(s,node){
 if(!node)return false;
 var ls=node.lossStreak||0;
 if(ls>=LOSS_COLLAPSE-1)return true;
 if(ls>=1&&nodeLoyalty(s,node)<REFUSE_LOYALTY)return true;
 if(ls>=1&&(node.funds||0)<EXPAND_FUNDS)return true;
 return false;
}
/* 라인 영향 구역: 자기+후손이 구청장(구·지역구 국회의원) 공직 또는 pp.areas 로 쥔 '구' 집합 */
function subtreeGroups(s,pp,uid){
 var set=subtreeSetOf(pp,uid);var gm={};
 for(var u in set){
  var n=pp.nodes[u];if(!n)continue;
  var off=activeOfficeOf(s,n);
  if(off&&(off.type==='group'||off.type==='general')&&off.groupId){
   var g0=(W().GROUPS)?W().GROUPS[off.groupId]:null;
   gm[String(off.groupId)]={gid:String(off.groupId),sidoId:off.sidoId||(g0?g0.sidoId:null),name:off.regionName||(g0?g0.name:String(off.groupId)),officeUid:u,source:'office'};
  }
 }
 for(var gid in pp.areas){
  var a=pp.areas[gid];if(!a)continue;
  if(set[a.ownerUid]||set[a.officeUid]){
   if(!gm[gid])gm[gid]={gid:gid,sidoId:a.sidoId,name:a.name,officeUid:a.officeUid||null,ownerUid:a.ownerUid||null,source:'area'};
  }
 }
 return gm;
}
function areaGroupsBySido(s,pp,uid){
 var gm=subtreeGroups(s,pp,uid);var by={};
 for(var g in gm){var x=gm[g];var sd=x.sidoId||'';if(!sd)continue;if(!by[sd])by[sd]=[];by[sd].push(g);}
 return by;
}
function sidoThreshold(sidoId){
 var w=W();var sd=(w.SIDO_MAP&&w.SIDO_MAP[sidoId])||null;
 var n=(sd&&sd.sggIds)?sd.sggIds.length:0;
 if(!n)return SIDO_PROMOTE_THRESHOLD;
 return Math.max(1,Math.min(SIDO_PROMOTE_THRESHOLD,Math.ceil(n/2)));
}
function sidoNameOf(sidoId){var w=W();var sd=(w.SIDO_MAP&&w.SIDO_MAP[sidoId])||null;return sd?(sd.name||sd.shortName||String(sidoId)):String(sidoId);}
function subtreeHoldsSido(s,pp,uid,sidoId){
 var set=subtreeSetOf(pp,uid);
 for(var u in set){var n=pp.nodes[u];if(!n)continue;var off=activeOfficeOf(s,n);if(off&&off.type==='sido'&&String(off.sidoId)===String(sidoId))return n;}
 return null;
}
function sidoHolderInLine(s,pp,sidoId,excludeUid){
 var ex=excludeUid?subtreeSetOf(pp,excludeUid):null;
 for(var u in pp.nodes){
  var n=pp.nodes[u];if(!n)continue;
  if(ex&&ex[u])continue;
  var off=activeOfficeOf(s,n);
  if(off&&off.type==='sido'&&String(off.sidoId)===String(sidoId))return n;
 }
 return null;
}
/* 그룹 지배 세력: 'me' | 'neutral'(무주지) | 타 세력 factionId */
function groupDominance(s,gid){
 var w=W();var g=(w.GROUPS)?w.GROUPS[gid]:null;if(!g)return {dom:'neutral',counts:{},foreign:0,neutral:0,mine:0};
 var c={};var ids=g.regionIds||[];
 for(var i=0;i<ids.length;i++){var rs=s.regions&&s.regions[ids[i]];if(!rs)continue;var o=rs.owner||'neutral';c[o]=(c[o]||0)+1;}
 var me=c.me||0,neu=c.neutral||0,fo=0,fb=null;
 for(var k in c){if(k!=='me'&&k!=='neutral'){fo+=c[k];if(!fb||c[k]>c[fb])fb=k;}}
 var dom;if(me>=Math.max(fo,neu))dom='me';else if(neu>=fo)dom='neutral';else dom=fb||'neutral';
 return {dom:dom,counts:c,foreign:fo,neutral:neu,mine:me};
}
function groupDisplayName(s,gid){
 var w=W();var g=(w.GROUPS)?w.GROUPS[gid]:null;if(!g)return String(gid);
 return ((g.sidoName?g.sidoName+' ':'')+(g.name||gid));
}
/* 인접 구역: 두 구의 어느 동이든 서로 맞닿으면 인접 (행정구역 경계 자체는 절대 바꾸지 않음) */
var _adjCacheB220={};
function adjacentGroupIdsOf(gid){
 if(_adjCacheB220[gid])return _adjCacheB220[gid];
 var w=W();var g=(w.GROUPS)?w.GROUPS[gid]:null;var out={};
 if(g&&g.regionIds){
  for(var i=0;i<g.regionIds.length;i++){
   var r=(w.REGIONS)?w.REGIONS[g.regionIds[i]]:null;if(!r||!r.neighbors)continue;
   for(var j=0;j<r.neighbors.length;j++){
    var rr=w.REGIONS[r.neighbors[j]];if(rr&&rr.groupId&&rr.groupId!==gid)out[rr.groupId]=1;
   }
  }
 }
 var arr=Object.keys(out);_adjCacheB220[gid]=arr;return arr;
}
function nodeBaseGroups(s,pp,node){
 var out={};var off=activeOfficeOf(s,node);
 if(off){
  if((off.type==='group'||off.type==='general')&&off.groupId)out[String(off.groupId)]=1;
  else if(off.type==='sido'&&off.sidoId){
   var w=W();var sd=(w.SIDO_MAP&&w.SIDO_MAP[off.sidoId])||null;
   var own=subtreeGroups(s,pp,node.uid);
   for(var g in own)if(String(own[g].sidoId)===String(off.sidoId))out[String(g)]=1;
   if(sd&&sd.sggIds){for(var i=0;i<sd.sggIds.length;i++)out[String(sd.sggIds[i])]=1;}
  }else if(off.type==='presidential'){
   var own2=subtreeGroups(s,pp,node.uid);for(var g2 in own2)out[String(g2)]=1;
  }
 }
 for(var gid in pp.areas){var a=pp.areas[gid];if(a&&a.ownerUid===node.uid)out[String(gid)]=1;}
 return Object.keys(out);
}
function lineHeldGroups(s,pp){
 var o={};for(var u in pp.nodes){var n=pp.nodes[u];var off=activeOfficeOf(s,n);if(off&&(off.type==='group'||off.type==='general')&&off.groupId)o[String(off.groupId)]=1;}
 for(var g in pp.areas)o[String(g)]=1;return o;
}
function adjacentTargets(s,node){
 var pp=ensureLine(s);if(!pp)return [];
 var bases=nodeBaseGroups(s,pp,node);if(!bases.length)return [];
 var held=lineHeldGroups(s,pp);var seen={};var out=[];
 for(var i=0;i<bases.length;i++){
  var adj=adjacentGroupIdsOf(bases[i]);
  for(var j=0;j<adj.length;j++){
   var gid=adj[j];if(seen[gid]||held[gid])continue;seen[gid]=1;
   var w=W();var g=w.GROUPS&&w.GROUPS[gid];if(!g)continue;
   var d=groupDominance(s,gid);
   if(d.dom==='me')continue; /* 이미 내 세력 우세 — 무주지·타 세력만 확장 대상 */
   var kind=(d.dom==='neutral')?'neutral':'foreign';
   var h=h01('b220|def|'+gid);
   var def=r1((kind==='neutral'?DEF_NEUTRAL:DEF_OTHER)+h*(kind==='neutral'?12:16));
   out.push({gid:gid,sidoId:g.sidoId||null,sidoName:g.sidoName||'',groupName:g.name||gid,name:groupDisplayName(s,gid),kind:kind,dom:d.dom,defense:def,adjacentTo:bases[i]});
  }
 }
 out.sort(function(a,b){return (a.defense-b.defense)||(a.gid<b.gid?-1:a.gid>b.gid?1:0);});
 return out;
}
function expandPowerOf(s,pp,node){
 var sz=subtreeSizeOf(pp,node.uid);var loy=nodeLoyalty(s,node);var now=s.clock||0;
 var boost=(node.boostUntil&&now<node.boostUntil)?10:0;
 var funds=clamp(node.funds==null?0:node.funds,0,120);
 return r1((node.skill||50)*0.55 + sz*4 + loy*0.12 + funds*0.10 + boost + 4);
}
function autoLogAdd(s,pp,o){
 if(!pp.autoLog)pp.autoLog=[];
 var e={at:s.clock||0,kind:o.kind||'event',uid:o.uid||null,text:String(o.text||'')};
 pp.autoLog.unshift(e);
 if(pp.autoLog.length>30)pp.autoLog.length=30;
 return e;
}
function bumpStat(pp,k,n){if(!pp.stats)pp.stats={};pp.stats[k]=(pp.stats[k]||0)+(n==null?1:n);}
function dismissOffice(s,pp,node,reason){
 if(!node||!node.office)return null;
 var lost={name:node.name,office:node.office.label,regionName:node.office.regionName,uid:node.uid};
 node.office=null;
 pp.officials=(pp.officials||[]).filter(function(o){return o.nodeUid!==node.uid;});
 void reason;
 return lost;
}
function dropNewestAreaInSubtree(s,pp,node){
 var set=subtreeSetOf(pp,node.uid);var best=null;
 for(var gid in pp.areas){var a=pp.areas[gid];if(a&&(set[a.ownerUid]||set[a.officeUid])){if(!best||(a.since||0)>=(best.since||0))best=a;}}
 if(!best)return null;
 delete pp.areas[best.gid];
 var oc=best.officeUid?pp.nodes[best.officeUid]:null;
 var dismissed=oc?dismissOffice(s,pp,oc,'영향 구역 상실'):null;
 return {gid:best.gid,name:best.name,officeUid:best.officeUid,dismissed:dismissed};
}
function createAppointedChild(s,pp,parent,tgt,atk){
 /* 이미 공직 보유 노드가 확장 성공 → 1인 1공직(겸임 금지): 자기 아래 +1차 심복을 새로 영입해 그 구청장에 공천 */
 var newDepth=(parent.depth||1)+1;
 if(newDepth>DEPTH_MAX)return null;
 pp.seq=(pp.seq||0)+1;var seq=pp.seq;
 var gender=(h01('b220|g|'+parent.uid+'|'+seq)<0.5)?'m':'f';
 var name=randomName(gender);
 var uid='pl'+seq+'_d'+newDepth;var guard=0;while(pp.nodes[uid]&&guard++<50){pp.seq=(pp.seq||0)+1;uid='pl'+pp.seq+'_d'+newDepth;}
 var hs=h01('b220|sk|'+parent.uid+'|'+seq),hl=h01('b220|ly|'+parent.uid+'|'+seq),ha=h01('b220|am|'+parent.uid+'|'+seq);
 var pLoy=nodeLoyalty(s,parent),pSkill=clamp(parent.skill||50,20,95);
 var skill=clamp(Math.round(pSkill*0.86+4+hs*10),25,95);
 var loyalty=clamp(Math.round(40+(pLoy-50)*0.5+hl*20),15,95);
 var ambition=clamp(Math.round(30+(100-loyalty)*0.25+newDepth*3+ha*20),5,95);
 var now=s.clock||0;
 var termMin=OFFICES.group.term*YEAR_MIN;
 var share=r1(clamp(52+hs*22,52,78));
 var node={uid:uid,depth:newDepth,parentUid:parent.uid,rootSubUid:parent.rootSubUid||parent.uid,rootLevel:parent.rootLevel||parent.level||1,rootType:parent.rootType||parent.type||'econ',name:name,gender:gender,loyalty:loyalty,ambition:ambition,skill:skill,exposure:nodeExposureOf(newDepth),office:null,children:[],since:now,createdAt:now,defiance:0,refusedAt:0,funds:35+Math.floor(ha*20),lossStreak:0,challenge:null,rival:null,boostUntil:0,suppressedUntil:0,appointedAt:now,appointedBy:parent.uid};
 node.office={type:'group',label:OFFICES.group.label,icon:OFFICES.group.icon,regionName:tgt.name,scopeKind:'group',scopeId:tgt.gid,groupId:tgt.gid,sidoId:tgt.sidoId,regionId:null,since:now,until:now+termMin,termYears:OFFICES.group.term,share:share,score:atk,appointed:true,appointedBy:parent.uid};
 pp.nodes[uid]=node;
 if(!Array.isArray(parent.children))parent.children=[];
 parent.children.push(uid);
 if(parent.depth===1&&parent.subUid){var sb=subByUid(s,parent.subUid);if(sb){if(!Array.isArray(sb.subAgents))sb.subAgents=[];if(sb.subAgents.indexOf(uid)<0)sb.subAgents.push(uid);}}
 pp.officials.push({nodeUid:uid,name:name,depth:newDepth,rootSubUid:node.rootSubUid,office:'group',officeLabel:OFFICES.group.label,regionName:tgt.name,since:node.office.since,until:node.office.until,share:share});
 return node;
}
function reinforceNode(s,node){
 /* depth 5 — 확장 대신 본인 세력·지지 기반만 강화(+광역 승격 조건 재평가) */
 var pp=ensureLine(s);var now=s.clock||0;
 var cost=Math.min(node.funds||0,5);node.funds=(node.funds||0)-cost;
 var gm=subtreeGroups(s,pp,node.uid);var gids=Object.keys(gm);var w=W();var dSup=0,touched=0;
 for(var i=0;i<gids.length;i++){
  var g=w.GROUPS&&w.GROUPS[gids[i]];if(!g)continue;
  var ids=g.regionIds||[];
  for(var j=0;j<ids.length;j++){
   var rs=s.regions&&s.regions[ids[j]];if(!rs)continue;
   var s0=(rs.support==null?50:rs.support);if(s0>=100)continue;
   rs.support=clamp(r1(s0+0.6),0,100);dSup+=rs.support-s0;touched++;
  }
 }
 var loy0=nodeLoyalty(s,node);setNodeLoyalty(s,node,loy0+2);
 node.reinforced=(node.reinforced||0)+1;bumpStat(pp,'reinforced');
 var msg='🛡️ '+node.name+' 5차 — 확장 대신 자기 세력 강화 (영향 구역 '+gids.length+'곳 · 지지 기반 +'+r1(dSup)+' · 충성 '+loy0+'%→'+nodeLoyalty(s,node)+'%)';
 autoLogAdd(s,pp,{kind:'reinforce',uid:node.uid,text:msg});
 pushFeed(s,msg,'info');
 try{evaluatePromotions(s);}catch(_eR){}
 void now;void touched;
 return ok({mode:'reinforce',win:true,msg:msg,depth:node.depth,reinforced:node.reinforced,areas:gids.length,dSup:r1(dSup),loyalty:nodeLoyalty(s,node),funds:node.funds});
}
function expandNode(s,nodeUid,targetGid,opts){
 opts=opts||{};
 var pp=ensureLine(s);if(!pp||!s.player)return fail('세이브 상태가 없습니다');
 var node=pp.nodes[nodeUid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var now=s.clock||0;
 var off=activeOfficeOf(s,node);
 if(!off)return fail(node.name+'은(는) 현직 공직자가 아닙니다 — 먼저 대리 출마로 공직에 올라야 인접 확장이 가능합니다');
 if((node.suppressedUntil||0)>now)return fail('🛑 '+node.name+'은(는) 개입 억제 중입니다 (D-'+Math.max(1,Math.ceil((node.suppressedUntil-now)/DAY_MIN))+'일)');
 if((node.depth||1)>=DEPTH_MAX)return reinforceNode(s,node);
 var targets=adjacentTargets(s,node);
 if(!targets.length)return fail('확장 가능한 인접 구역(무주지·타 세력)이 없습니다');
 var tgt=null;
 if(targetGid){
  targetGid=String(targetGid);
  for(var ti=0;ti<targets.length;ti++)if(targets[ti].gid===targetGid){tgt=targets[ti];break;}
  if(!tgt)return fail('인접 확장 불가 — '+targetGid+'은(는) '+node.name+'의 영향 구역과 맞닿은 무주지/타 세력 구역이 아니거나 이미 우리 라인 영향권입니다');
 }else tgt=targets[0];
 var _cap232b=(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.childCapOf)?root.RW_LINE_CAREER.childCapOf(s,node):MAX_CHILDREN; /* [B232] */
 if((node.children||[]).length>=_cap232b)return fail(node.name+'의 직속 하위 정원('+_cap232b+'명)이 가득 차 공천할 수 없습니다 — 성장·공직·영토로 최대 15명까지 확장 또는 꼬리 자르기로 정리');
 if(Object.keys(pp.nodes).length>=MAX_NODES)return fail('내 라인 규모 한도('+MAX_NODES+'명)에 도달했습니다');
 if((node.funds||0)<EXPAND_FUNDS)return fail(node.name+' 활동 자금 부족 — 확장 시도에 '+EXPAND_FUNDS+' 필요 (보유 '+(node.funds||0)+')');
 node.funds=node.funds-EXPAND_FUNDS;
 var atk=expandPowerOf(s,pp,node);
 var def=tgt.defense;
 var win=atk>=def;
 var res={mode:'expand',win:win,uid:node.uid,depth:node.depth,target:{gid:tgt.gid,name:tgt.name,kind:tgt.kind,dom:tgt.dom},atk:atk,def:def,auto:!!opts.auto,cashDelta:0};
 if(win){
  var child=createAppointedChild(s,pp,node,tgt,atk);
  if(!child)return fail('공천할 하위 심복을 만들 수 없습니다');
  pp.areas[tgt.gid]={gid:tgt.gid,sidoId:tgt.sidoId,name:tgt.name,ownerUid:node.uid,officeUid:child.uid,since:now,control:55,source:'expand'};
  node.lossStreak=0;
  bumpStat(pp,'expanded');bumpStat(pp,'appointed');
  var areaHere=Object.keys(subtreeGroups(s,pp,node.uid)).length;
  var kindLabel=(tgt.kind==='neutral')?'무주지':('타 세력('+tgt.dom+')');
  var msg='🏴 '+node.name+' → '+tgt.name+' 확장 성공 ('+kindLabel+' · 공세 '+atk+' ≥ 수비 '+def+') — 겸임 없이 자기 심복 '+child.name+'을(를) '+tgt.groupName+'청장에 공천 · 영향 구역 '+areaHere+'곳';
  autoLogAdd(s,pp,{kind:'expand',uid:node.uid,text:msg});
  pushFeed(s,msg,'good');
  res.child={uid:child.uid,name:child.name,depth:child.depth,office:child.office.label,groupId:child.office.groupId,regionName:child.office.regionName};
  res.area=pp.areas[tgt.gid];res.areaCount=areaHere;res.funds=node.funds;res.msg=msg;
  try{evaluatePromotions(s);}catch(_eE){}
 }else{
  node.lossStreak=(node.lossStreak||0)+1;
  var loy0=nodeLoyalty(s,node);
  setNodeLoyalty(s,node,loy0-FAIL_LOYALTY);
  var f0=node.funds;node.funds=Math.max(0,(node.funds||0)-FAIL_FUNDS);
  var lostArea=dropNewestAreaInSubtree(s,pp,node);
  var msg2='💥 확장 실패 — '+node.depth+'차 '+node.name+' → '+tgt.name+' (공세 '+atk+' < 수비 '+def+') · 충성 '+loy0+'%→'+nodeLoyalty(s,node)+'% · 자금 '+f0+'→'+node.funds+(lostArea?' · 세력 −1 ('+lostArea.name+' 상실)':'')+' · 연패 '+node.lossStreak+'/'+LOSS_COLLAPSE;
  autoLogAdd(s,pp,{kind:'expandFail',uid:node.uid,text:msg2});
  pushFeed(s,msg2,'warn');
  res.lossStreak=node.lossStreak;res.loyalty=nodeLoyalty(s,node);res.funds=node.funds;res.lostArea=lostArea;res.crisis=isCrisisNode(s,node);res.msg=msg2;
  if(node.lossStreak>=LOSS_COLLAPSE){
   var col=collapseNode(s,node,'연속 확장 실패 '+node.lossStreak+'회');
   res.collapsed=true;res.collapse=col;res.msg=msg2+' → 💀 몰락·해임';
  }
 }
 return ok(res);
}
function collapseNode(s,node,reason){
 var pp=ensureLine(s);if(!pp||!node)return null;
 var uids=collectSubtree(pp,node.uid);
 var offices=0;for(var i=0;i<uids.length;i++){var n=pp.nodes[uids[i]];if(n&&n.office)offices++;}
 var areasBefore=0;for(var gid in pp.areas){var a=pp.areas[gid];if(a&&(uids.indexOf(a.ownerUid)>=0||uids.indexOf(a.officeUid)>=0))areasBefore++;}
 var depth=node.depth||1;var name=node.name;var isRoot=(depth===1);
 removeSubtree(s,pp,node.uid);
 if(isRoot&&s.player&&Array.isArray(s.player.subordinates))s.player.subordinates=s.player.subordinates.filter(function(sb){return sb&&sb.uid!==node.uid;});
 bumpStat(pp,'collapse');
 var msg='💀 내 라인 몰락 — '+depth+'차 '+name+' 해임·가지 정리 ('+reason+') · 하위 포함 '+uids.length+'명 제거 · 공직 '+offices+'석·영향 구역 '+areasBefore+'곳 상실';
 autoLogAdd(s,pp,{kind:'collapse',uid:node.uid,text:msg});
 pushFeed(s,msg,'bad');
 pushNews(s,{tag:'[속보]',cat:'politics',headline:'내 라인 몰락 — '+name+' 해임',body:depth+'차 '+name+'이(가) '+reason+' 사유로 스스로 물러나며 하위 조직 '+uids.length+'명이 함께 정리됐다.',kind:'bad'});
 return {uid:node.uid,name:name,depth:depth,reason:reason,removed:uids,removedCount:uids.length,officesLost:offices,areasLost:areasBefore};
}
function rivalScoreOf(s,pp,node){
 var now=s.clock||0;
 var sz=subtreeSizeOf(pp,node.uid);
 var loy=nodeLoyalty(s,node);
 var amb=clamp(node.ambition==null?40:node.ambition,0,100);
 var sk=clamp(node.skill==null?50:node.skill,0,100);
 var boost=(node.boostUntil&&now<node.boostUntil)?12:0;
 var officeBonus=activeOfficeOf(s,node)?6:0;
 var score=sk*0.45+sz*6+loy*0.15+amb*0.15+boost+officeBonus;
 return {score:r2(score),skill:r1(sk),size:sz,loyalty:loy,ambition:r1(amb),boost:boost,officeBonus:officeBonus};
}
function rivalCheck(s,upperUid,targetUid,sidoId,opts){
 opts=opts||{};
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var upper=pp.nodes[upperUid],target=pp.nodes[targetUid];
 if(!upper||!target)return fail('견제 당사자 노드를 찾을 수 없습니다');
 if(upper.uid===target.uid)return fail('자기 자신은 견제할 수 없습니다');
 var now=s.clock||0;var day=dayIdx(s);
 var key=upper.uid+'>'+target.uid+'|'+String(sidoId||'');
 if(!opts.force&&(pp.rivalCd[key]||0)>now)return fail('견제 쿨다운 D-'+Math.ceil(((pp.rivalCd[key]||0)-now)/DAY_MIN)+'일');
 pp.rivalSeq=(pp.rivalSeq||0)+1;var seq=pp.rivalSeq;
 var tactic=(opts.tactic&&RIVAL_TACTIC_LABEL[opts.tactic])?opts.tactic:RIVAL_TACTICS[Math.floor(h01('b220|tac|'+key+'|'+seq)*RIVAL_TACTICS.length)%RIVAL_TACTICS.length];
 var u=rivalScoreOf(s,pp,upper),t=rivalScoreOf(s,pp,target);
 var roll=r1(h01('b220|rc|'+key+'|'+day+'|'+seq)*4);
 var upperScore=r2(u.score+roll),targetScore=r2(t.score);
 var upperWin=upperScore>=targetScore;
 var tacticLabel=RIVAL_TACTIC_LABEL[tactic];
 var until=now+RIVAL_CD_DAYS*DAY_MIN;
 pp.rivalCd[key]=until;
 bumpStat(pp,'rival');
 if(upperWin){
  var loy0=nodeLoyalty(s,target);var effect={};
  if(tactic==='budget_cut'){target.funds=Math.max(0,(target.funds||0)-20);setNodeLoyalty(s,target,loy0-5);effect={funds:-20,loyalty:-5};}
  else if(tactic==='audit'){target.funds=Math.max(0,(target.funds||0)-10);setNodeLoyalty(s,target,loy0-8);var lost=dropNewestAreaInSubtree(s,pp,target);effect={funds:-10,loyalty:-8,lostArea:lost};}
  else if(tactic==='public_war'){setNodeLoyalty(s,target,loy0-10);target.ambition=clamp((target.ambition||40)-6,5,95);effect={loyalty:-10,ambition:-6};}
  else{setNodeLoyalty(s,target,loy0-15);target.funds=Math.max(0,(target.funds||0)-10);effect={funds:-10,loyalty:-15};
   if(upperScore-targetScore>=15){effect.purged=collapseNode(s,target,'상위 '+upper.name+'의 숙청 시도 성공');}
  }
  target.suppressedUntil=Math.max(target.suppressedUntil||0,now+15*DAY_MIN);
  if(target.challenge)target.challenge=null;
  target.rival={upperUid:upper.uid,upperName:upper.name,at:now,until:until,tactic:tactic,outcome:'suppressed',upperScore:upperScore,targetScore:targetScore};
  var msg='⚔️ 상위 견제 발동 — '+(upper.office?upper.office.label+' ':'')+upper.name+'이(가) '+target.depth+'차 '+target.name+'에게 ['+tacticLabel+'] (점수 '+upperScore+' ≥ '+targetScore+') → 제압 성공';
  autoLogAdd(s,pp,{kind:'rival',uid:target.uid,text:msg});
  pushFeed(s,msg,'warn');
  pushNews(s,{tag:'[정치]',cat:'politics',headline:'상위 견제 — '+upper.name+' → '+target.name+' ('+tacticLabel+')',body:'같은 라인 상위 공직자 '+upper.name+'이(가) '+target.name+'의 광역 도전을 견제했다. ('+tacticLabel+' · '+upperScore+' 대 '+targetScore+')',kind:'info'});
  return ok({checked:true,upperUid:upper.uid,targetUid:target.uid,sidoId:sidoId||null,tactic:tactic,tacticLabel:tacticLabel,outcome:'suppressed',upperScore:upperScore,targetScore:targetScore,upper:u,target:t,effect:effect,msg:msg});
 }else{
  var ul0=nodeLoyalty(s,upper);setNodeLoyalty(s,upper,ul0-8);
  var lostOffice=null;var uoff=activeOfficeOf(s,upper);
  if(uoff&&uoff.type==='sido'&&String(uoff.sidoId)===String(sidoId)){lostOffice=dismissOffice(s,pp,upper,'견제 역풍');}
  upper.rival={challengerUid:target.uid,challengerName:target.name,at:now,until:until,tactic:tactic,outcome:'defied',upperScore:upperScore,targetScore:targetScore};
  target.rival={upperUid:upper.uid,upperName:upper.name,at:now,until:until,tactic:tactic,outcome:'defied',upperScore:upperScore,targetScore:targetScore};
  target.challenge={sidoId:sidoId||null,since:now,active:true,groups:Object.keys(subtreeGroups(s,pp,target.uid)).length,contested:true};
  bumpStat(pp,'challenges');
  var smsg='⚔️ 상위 견제 실패(역풍) — '+upper.name+' ['+tacticLabel+'] → '+target.depth+'차 '+target.name+' 반격 성공 (점수 '+upperScore+' < '+targetScore+') · '+upper.name+' 충성 '+ul0+'%→'+nodeLoyalty(s,upper)+'%'+(lostOffice?' · '+lostOffice.office+' 상실':'')+' · '+target.name+' 광역 도전권 획득';
  autoLogAdd(s,pp,{kind:'rival',uid:target.uid,text:smsg});
  pushFeed(s,smsg,'good');
  pushNews(s,{tag:'[정치]',cat:'politics',headline:'상위 견제 역풍 — '+target.name+' 반격 성공',body:upper.name+'의 '+tacticLabel+' 견제가 역풍을 맞았다. '+target.name+'이(가) 광역 도전권을 손에 넣었다.',kind:'info'});
  return ok({checked:true,upperUid:upper.uid,targetUid:target.uid,sidoId:sidoId||null,tactic:tactic,tacticLabel:tacticLabel,outcome:'defied',upperScore:upperScore,targetScore:targetScore,upper:u,target:t,effect:{loyaltyUpper:-8,lostOffice:lostOffice,challengeSet:true},msg:smsg});
 }
}
function evaluatePromotions(s){
 var pp=ensureLine(s);if(!pp)return ok({challenges:[],rivals:[]});
 var now=s.clock||0;var out={challenges:[],rivals:[]};
 /* [B316] 광역 도전권은 '구청장(구·지역구) 공직 또는 pp.areas 를 쥔 노드'를 후손으로 둔 조상 노드만 후보가 될 수 있다.
  *  그런 노드가 하나도 없으면 모든 노드의 areaGroupsBySido 가 {} → 루프 본문이 전부 no-op 이므로 즉시 반환(기존과 동일 결과).
  *  후보가 있으면 기존과 같은 정렬 순서로 후보만 평가한다. */
 var owners=null;
 for(var _ou in pp.nodes){var _on=pp.nodes[_ou];if(!_on)continue;var _ooff=activeOfficeOf(s,_on);if(_ooff&&(_ooff.type==='group'||_ooff.type==='general')&&_ooff.groupId){if(!owners)owners={};owners[_ou]=1;}}
 for(var _ag in pp.areas){var _aa=pp.areas[_ag];if(!_aa)continue;if(_aa.ownerUid){if(!owners)owners={};owners[_aa.ownerUid]=1;}if(_aa.officeUid){if(!owners)owners={};owners[_aa.officeUid]=1;}}
 if(!owners)return ok(out);
 var cand={};
 for(var _ow in owners){var _cur=pp.nodes[_ow];var _gg=0;while(_cur&&_gg++<32){cand[_cur.uid]=1;if(!_cur.parentUid)break;_cur=pp.nodes[_cur.parentUid];}}
 var uids=nodeUidsSortedByDepth(pp);
 for(var i=0;i<uids.length;i++){
  var node=pp.nodes[uids[i]];if(!node)continue;
  if(!cand[node.uid])continue;
  if((node.suppressedUntil||0)>now)continue;
  var by=areaGroupsBySido(s,pp,node.uid);
  for(var sidoId in by){
   var gids=by[sidoId];if(!gids||!gids.length)continue;
   if(node.challenge&&node.challenge.active&&String(node.challenge.sidoId)===String(sidoId)){if(gids.length>(node.challenge.groups||0))node.challenge.groups=gids.length;continue;}
   var thr=sidoThreshold(sidoId);
   if(gids.length<thr)continue;
   if(subtreeHoldsSido(s,pp,node.uid,sidoId))continue; /* 이미 우리 가지가 그 광역 공직 보유 */
   var holder=sidoHolderInLine(s,pp,sidoId,node.uid);
   if(!holder){
    node.challenge={sidoId:sidoId,since:now,active:true,groups:gids.length};
    bumpStat(pp,'challenges');
    var cmsg='⬆️ '+node.depth+'차 '+node.name+' '+sidoNameOf(sidoId)+' '+gids.length+'개 구 장악 — 광역 도전권 획득 (시·도지사 공석/외부 · 직접 출마 또는 심복 공천 가능)';
    autoLogAdd(s,pp,{kind:'challenge',uid:node.uid,text:cmsg});
    pushFeed(s,cmsg,'good');
    out.challenges.push({uid:node.uid,name:node.name,depth:node.depth,sidoId:sidoId,groups:gids.length});
   }else{
    var key=holder.uid+'>'+node.uid+'|'+String(sidoId);
    if((pp.rivalCd[key]||0)<=now){
     var rr=rivalCheck(s,holder.uid,node.uid,sidoId,{});
     if(rr&&rr.ok)out.rivals.push(rr);
    }
   }
  }
 }
 return ok(out);
}
function maxSidoGroups(s,pp,node){var by=areaGroupsBySido(s,pp,node.uid);var m=0;for(var k in by)if(by[k].length>m)m=by[k].length;return m;}
function challengeSido(s,nodeUid,sidoArg){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 var node=pp.nodes[nodeUid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var now=s.clock||0;
 if((node.suppressedUntil||0)>now)return fail('🛑 '+node.name+'은(는) 개입 억제 중입니다');
 if(!node.challenge||!node.challenge.active){
  var ev=evaluatePromotions(s);
  if(ev&&ev.rivals&&ev.rivals.length){var last=ev.rivals[ev.rivals.length-1];return fail('⚔️ 상위 견제 발동 — 광역 승격 시도 중단 ('+(last.msg||'')+')');}
 }
 var ch=node.challenge;
 if(!ch||!ch.active)return fail('광역 승격 조건 미달 — 같은 광역(시·도) 안에서 구청장 3개 구 이상 장악 필요 (현재 '+maxSidoGroups(s,pp,node)+'개)');
 var sidoId=sidoArg?String(sidoArg):String(ch.sidoId);
 if(ch.sidoId&&String(ch.sidoId)!==sidoId)return fail('광역 도전권은 '+sidoNameOf(ch.sidoId)+' 전용입니다');
 var holder=sidoHolderInLine(s,pp,sidoId,node.uid);
 if(holder)return fail('이미 같은 라인 '+holder.name+'이(가) '+sidoNameOf(sidoId)+' 시·도지사 — 상위 견제 대상이라 직접 승격 시도 불가');
 var candidateUid=node.uid;var appointed=false;
 if(activeOfficeOf(s,node)){
  /* 1인 1공직 — 본인은 이미 공직 보유 → 자기 심복 공천 */
  var cand=null;var kids=(node.children||[]);
  for(var i=0;i<kids.length;i++){var k=pp.nodes[kids[i]];if(k&&!activeOfficeOf(s,k)){cand=k;break;}}
  if(!cand){
   if((node.depth||1)>=DEPTH_MAX)return fail('5차 노드는 더 심복을 영입할 수 없습니다');
   var _cap232c=(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.childCapOf)?root.RW_LINE_CAREER.childCapOf(s,node):MAX_CHILDREN; /* [B232] */
   if(kids.length>=_cap232c)return fail('하위 심복 정원('+_cap232c+'명)이 가득 차 공천할 후보가 없습니다 — 기본 8명·최대 15명(성장·공직·영토)');
   var rec=recruitLineNode(s,node.uid);
   if(!rec.ok)return fail(rec.msg);
   cand=pp.nodes[rec.node.uid];appointed=true;
  }
  candidateUid=cand.uid;
 }
 var r=proxyRunElection(s,candidateUid,'sido',sidoId);
 if(r&&r.ok){r.candidateUid=candidateUid;r.appointed=appointed;r.direct=(candidateUid===node.uid);}
 if(r&&r.ok&&r.win){
  node.challenge=null;bumpStat(pp,'promotions');
  var pmsg='⬆️ 광역 승격 성공 — '+node.depth+'차 '+node.name+'의 '+(candidateUid===node.uid?'직접 출마':'심복 '+pp.nodes[candidateUid].name+' 공천')+' → '+sidoNameOf(sidoId)+' 시·도지사 당선 (득표 '+r.share+'%)';
  autoLogAdd(s,pp,{kind:'promote',uid:node.uid,text:pmsg});
  pushFeed(s,pmsg,'good');
  r.msg=(r.msg||'')+' · '+pmsg;
 }else if(r&&r.ok){
  ch.lastTry=now;
  autoLogAdd(s,pp,{kind:'promoteFail',uid:node.uid,text:'⬆️ 광역 승격 실패 — '+node.depth+'차 '+node.name+' '+sidoNameOf(sidoId)+' 시·도지사 도전 낙선 (득표 '+(r.share||0)+'%)'});
 }
 return r;
}
function intervene(s,kind,nodeUid,opts){
 opts=opts||{};
 var pp=ensureLine(s);if(!pp||!s.player)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[nodeUid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var now=s.clock||0;var d=node.depth||1;var mult=costMultOf(d);
 if(kind==='aid'||kind==='side'){
  var cost=priceOf(s,Math.round(AID_BASE*mult));
  if((p.cash||0)<cost)return fail('지원 자금 부족 — 필요 '+fmtWon(cost));
  p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
  ledgerAdd(s,'정치','내 라인 개입·'+(kind==='side'?'한쪽 편들기':'지원')+' — '+node.name+' ('+d+'차)',-cost,[{k:'정치',t:'개입: '+(kind==='side'?'한쪽 편들기':'자금 지원')+' · '+d+'차 '+node.name,a:-cost}]);
  node.funds=(node.funds||0)+(kind==='side'?20:30);
  var loy0=nodeLoyalty(s,node);setNodeLoyalty(s,node,loy0+(kind==='side'?4:6));
  node.boostUntil=now+(kind==='side'?60:30)*DAY_MIN;
  node.suppressedUntil=0;
  bumpStat(pp,kind==='side'?'sided':'aided');
  var msg=(kind==='side'?'🤝 개입: 한쪽 편들기 — ':'💠 개입: 지원 — ')+d+'차 '+node.name+' (공작비 '+fmtWon(cost)+' · 자금 +'+(kind==='side'?20:30)+' · 충성 '+loy0+'%→'+nodeLoyalty(s,node)+'% · '+(kind==='side'?60:30)+'일 후원)';
  autoLogAdd(s,pp,{kind:'aid',uid:node.uid,text:msg});
  pushFeed(s,msg,'good');
  return ok({kind:kind,msg:msg,cost:cost,cash:p.cash,funds:node.funds,loyalty:nodeLoyalty(s,node),boostUntil:node.boostUntil});
 }
 if(kind==='suppress'){
  var cost2=priceOf(s,Math.round(SUPPRESS_BASE*mult));
  if((p.cash||0)<cost2)return fail('억제 자금 부족 — 필요 '+fmtWon(cost2));
  p.cash=(p.cash||0)-cost2;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost2;
  ledgerAdd(s,'정치','내 라인 개입·억제 — '+node.name+' ('+d+'차)',-cost2,[{k:'정치',t:'개입: 억제 · '+d+'차 '+node.name,a:-cost2}]);
  node.suppressedUntil=now+30*DAY_MIN;
  if(node.challenge)node.challenge=null;
  if(node.rival&&node.rival.outcome)node.rival.until=0;
  node.ambition=clamp((node.ambition||40)-6,5,95);
  bumpStat(pp,'suppressed');
  var msg2='🛑 개입: 억제 — '+d+'차 '+node.name+' 광역 도전권 회수·30일 확장 봉쇄 (공작비 '+fmtWon(cost2)+' · 야심 −6)';
  autoLogAdd(s,pp,{kind:'suppress',uid:node.uid,text:msg2});
  pushFeed(s,msg2,'warn');
  return ok({kind:kind,msg:msg2,cost:cost2,cash:p.cash,suppressedUntil:node.suppressedUntil});
 }
 if(kind==='recall'){
  var area=dropNewestAreaInSubtree(s,pp,node);
  if(!area)return fail(node.name+'에게 회수할 영향 구역이 없습니다');
  bumpStat(pp,'recalled');
  var msg3='↩️ 개입: 강제 회수 — '+d+'차 '+node.name+'의 '+area.name+' 영향 구역 회수'+(area.dismissed?' · '+area.dismissed.office+' 해임':'');
  autoLogAdd(s,pp,{kind:'recall',uid:node.uid,text:msg3});
  pushFeed(s,msg3,'warn');
  return ok({kind:kind,msg:msg3,area:area});
 }
 return fail('알 수 없는 개입 종류 (aid·side·suppress·recall)');
}

/* ═══════════════════════ [B275] 🌱 내 라인 자동 육성 — 자동 영입 · 자동 훈련 · 자체 활동 수익 ═══════════════════════ */
/* autoTickB220(pp.auto!==false · autoDay 하루 1회 가드) 안에서만 호출. 모든 비용은 노드 자체 자금(n.funds)에서만 차감 — p.cash·p.lifetime 절대 불변.
 *  - 자동 영입: depth<5 · 직속 정원(childCapOf) 여유 · 노드 수<MAX_NODES · n.funds>=비용(20+6×새 차수) · 노드별 30일 쿨다운 · 일일 확률 35% · 하루 전체 1명
 *  - 자동 훈련: 여유 자금 있는 상급 노드가 직속 하위(없으면 본인) 능력 +1 · 하위는 상급 능력을 넘지 못함 · 상한 95 · 노드별 7일 쿨다운 · 일일 확률 50% · 하루 전체 2회
 *  - 자체 활동 수익: 30일마다 기본 2 + 커리어 Lv ×1 + 현직 공직 3 → 노드 자금 상한 200 */
function ag275State(pp,day){
 if(!pp.ag275||typeof pp.ag275!=='object')pp.ag275={day:-1,r:0,g:0,h:0,p:0};
 var st=pp.ag275;
 if(typeof st.day!=='number'||!isFinite(st.day))st.day=-1;
 if(st.day!==day){st.day=day;st.r=0;st.g=0;st.h=0;st.p=0;}
 return st;
}
function ag275RecruitFunds(newDepth){return AG275.RECRUIT_FUNDS_BASE+AG275.RECRUIT_FUNDS_PER_DEPTH*clamp(newDepth||2,2,DEPTH_MAX);}
/* 현직 공직 노드는 기존 자율 확장(EXPAND_FUNDS) 몫을 남겨두고 그 위의 여유 자금만 자동 육성에 쓴다(기존 확장 밸런스 보존) */
function ag275ReserveOf(s,node){return activeOfficeOf(s,node)?EXPAND_FUNDS:0;}
/* 자체 자금으로 직속 하위 1명 자동 영입 — p.cash 불변(상위 노드 n.funds 에서만 차감) */
function ag275AutoRecruit(s,pp,parent,now,day){
 var pd=parent.depth||1, nd=pd+1;
 if(nd>DEPTH_MAX)return null;
 if(!Array.isArray(parent.children))parent.children=[];
 var cap=(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.childCapOf)?root.RW_LINE_CAREER.childCapOf(s,parent):MAX_CHILDREN;
 if(parent.children.length>=cap)return null;
 if(Object.keys(pp.nodes).length>=MAX_NODES)return null;
 var cost=ag275RecruitFunds(nd);
 if((parent.funds||0)<cost+ag275ReserveOf(s,parent))return null;
 pp.seq=(pp.seq||0)+1;var seq=pp.seq;
 var gender=(h01('b275|g|'+parent.uid+'|'+seq)<0.5)?'m':'f';
 var name=randomName(gender);
 var uid='pl'+seq+'_d'+nd;var guard=0;
 while(pp.nodes[uid]&&guard++<50){pp.seq=(pp.seq||0)+1;uid='pl'+pp.seq+'_d'+nd;}
 var hs=h01('b275|sk|'+parent.uid+'|'+seq),hl=h01('b275|ly|'+parent.uid+'|'+seq),ha=h01('b275|am|'+parent.uid+'|'+seq);
 var pLoy=nodeLoyalty(s,parent),pSkill=clamp(parent.skill||50,20,95);
 var skill=clamp(Math.round(pSkill*0.88+4+hs*10),25,95);
 var loyalty=clamp(Math.round(35+(pLoy-50)*0.5+hl*25),15,90);
 var ambition=clamp(Math.round(35+(100-loyalty)*0.3+nd*4+ha*20),5,95);
 var seed=AG275.SEED_FUNDS_BASE+Math.floor(ha*AG275.SEED_FUNDS_RAND);
 var mIdx=Math.floor(day/AG275.INCOME_DAYS);
 parent.funds=Math.max(0,(parent.funds||0)-cost);
 var node={uid:uid,depth:nd,parentUid:parent.uid,rootSubUid:parent.rootSubUid||parent.uid,rootLevel:parent.rootLevel||parent.level||1,rootType:parent.rootType||parent.type||'econ',name:name,gender:gender,loyalty:loyalty,ambition:ambition,skill:skill,exposure:nodeExposureOf(nd),office:null,children:[],since:now,createdAt:now,defiance:0,refusedAt:0,funds:seed,lossStreak:0,challenge:null,rival:null,boostUntil:0,suppressedUntil:0,appointedAt:0,agMonth:mIdx,agCareerMonth:mIdx};
 pp.nodes[uid]=node;
 parent.children.push(uid);
 if(parent.depth===1&&parent.subUid){var sb=subByUid(s,parent.subUid);if(sb){if(!Array.isArray(sb.subAgents))sb.subAgents=[];if(sb.subAgents.indexOf(uid)<0)sb.subAgents.push(uid);}}
 pp.cd['ag:r:'+parent.uid]=now+AG275.RECRUIT_CD_DAYS*DAY_MIN;
 bumpStat(pp,'agRecruit');
 var msg='🌱 자동 영입 — '+pd+'차 '+parent.name+' → '+nd+'차 '+name+' (자체 자금 −'+cost+' · 충성 '+loyalty+'% · 능력 '+skill+' · 활동 자금 '+seed+')';
 autoLogAdd(s,pp,{kind:'agRecruit',uid:uid,text:msg});
 pushFeed(s,msg,'good');
 return {uid:uid,name:name,depth:nd,cost:cost,funds:parent.funds};
}
/* 자동 훈련 상한 — 1차는 95, 2차 이하는 직속 상위의 현재 능력(하위가 상급을 넘지 못해 하극상 밸런스 보존) */
function ag275SkillCapOf(pp,node){
 if((node.depth||1)<=1)return AG275.GROW_SKILL_CAP;
 var par=pp.nodes[node.parentUid];
 if(!par)return AG275.GROW_SKILL_CAP;
 return Math.min(AG275.GROW_SKILL_CAP,Math.round(clamp(par.skill||0,0,100)));
}
/* 자동 훈련 — 여유 자금 있는 상급 노드가 직속 하위(또는 본인) 능력 +1 · 하위가 상급 능력을 넘지 않게(하극상 밸런스 보존) */
function ag275AutoGrow(s,pp,node,now,day){
 if((node.funds||0)<AG275.GROW_COST+ag275ReserveOf(s,node))return null;
 var selfSkill=Math.round(clamp(node.skill||40,0,100));
 var childCap=Math.min(AG275.GROW_SKILL_CAP,selfSkill);
 var kids=(node.children||[]).map(function(c){return pp.nodes[c];}).filter(Boolean);
 var tgt=null;
 for(var i=0;i<kids.length;i++){
  var k=kids[i];var ks=Math.round(clamp(k.skill||0,0,100));
  if(ks>=childCap)continue;
  if(!tgt||ks<Math.round(clamp(tgt.skill||0,0,100))||(ks===Math.round(clamp(tgt.skill||0,0,100))&&k.uid<tgt.uid))tgt=k;
 }
 var who=tgt?{kind:'child',node:tgt}:{kind:'self',node:node};
 var cap=who.kind==='child'?childCap:ag275SkillCapOf(pp,node);
 var before=Math.round(clamp(who.node.skill||0,0,100));
 if(before>=cap)return null;
 var after=Math.min(cap,before+1);
 if(after<=before)return null;
 who.node.skill=after;
 node.funds=Math.max(0,(node.funds||0)-AG275.GROW_COST);
 pp.cd['ag:g:'+node.uid]=now+AG275.GROW_CD_DAYS*DAY_MIN;
 bumpStat(pp,'agGrow');
 var msg='🌱 자동 훈련 — '+(node.depth||1)+'차 '+node.name+' → '+(who.kind==='child'?((who.node.depth||1)+'차 '+who.node.name):'본인')+' 능력 '+before+'→'+after+' (자체 자금 −'+AG275.GROW_COST+')';
 autoLogAdd(s,pp,{kind:'agGrow',uid:who.node.uid,text:msg});
 return {targetUid:who.node.uid,kind:who.kind,skill:after,cost:AG275.GROW_COST};
}
/* 월간 자체 활동 수익 — 노드 자체 자금(n.funds)에만 적립(상한 FUNDS_CAP) · p.cash 무관 */
function ag275MonthlyIncome(s,pp,node,day){
 var m=Math.floor(day/AG275.INCOME_DAYS);
 if(node.agMonth===undefined||node.agMonth===null){node.agMonth=m;return 0;}
 if(node.agMonth===m)return 0;
 node.agMonth=m;
 var c=node.career||null;
 var lv=(c&&c.level)?c.level:0;
 var off=(node.office&&(s.clock||0)<(node.office.until||0))?AG275.INCOME_OFFICE:0;
 var inc=AG275.INCOME_BASE+lv*AG275.INCOME_CAREER_PER_LV+off;
 var f0=node.funds||0;
 if(f0>=AG275.FUNDS_CAP)return 0;
 var f1=Math.min(AG275.FUNDS_CAP,f0+inc);
 node.funds=f1;
 return f1-f0;
}
function autoGrowB275(s,pp,now,day){
 if(!pp||pp.auto===false)return null;
 var st=ag275State(pp,day);
 var uids=nodeUidsSortedByDepth(pp); /* [B316] 동일 정렬 순서 */
 var out={recruits:0,grows:0,income:0};
 var _nodeCount=0;for(var _nk in pp.nodes)_nodeCount++; /* [B316] 루프 안 Object.keys(pp.nodes).length(897×897/일) 제거 — 영입 성공 시에만 +1 */

 for(var i=0;i<uids.length;i++){
  var n=pp.nodes[uids[i]];if(!n)continue;
  out.income+=ag275MonthlyIncome(s,pp,n,day);
 }
 for(var i2=0;i2<uids.length;i2++){
  var n2=pp.nodes[uids[i2]];if(!n2)continue;
  if(st.g>=AG275.DAILY_GROW_CAP)break;
  if((pp.cd['ag:g:'+n2.uid]||0)>now)continue;
  if((n2.funds||0)<AG275.GROW_COST+ag275ReserveOf(s,n2))continue;
  if(h01('b275|ag|'+n2.uid+'|'+day)>=AG275.GROW_CHANCE)continue;
  var gr=ag275AutoGrow(s,pp,n2,now,day);
  if(gr){st.g++;out.grows++;}
 }
 for(var i3=0;i3<uids.length;i3++){
  if(st.r>=AG275.DAILY_RECRUIT_CAP)break;
  var n3=pp.nodes[uids[i3]];if(!n3)continue;
  if((n3.depth||1)>=DEPTH_MAX)continue;
  if(!Array.isArray(n3.children))n3.children=[];
  var cap3=(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.childCapOf)?root.RW_LINE_CAREER.childCapOf(s,n3):MAX_CHILDREN;
  if(n3.children.length>=cap3)continue;
  if(_nodeCount>=MAX_NODES)break; /* [B316] 호이스팅된 노드 수 — 기존 Object.keys(pp.nodes).length 와 동일 값 */
  if((n3.funds||0)<ag275RecruitFunds((n3.depth||1)+1)+ag275ReserveOf(s,n3))continue;
  if((pp.cd['ag:r:'+n3.uid]||0)>now)continue;
  if(h01('b275|ar|'+n3.uid+'|'+day)>=AG275.RECRUIT_CHANCE)continue;
  var rc=ag275AutoRecruit(s,pp,n3,now,day);
  if(rc){st.r++;out.recruits++;_nodeCount++;}
 }
 return out;
}
function ag275ToggleAuto(s){
 var pp=ensureLine(s);if(!pp)return fail('세이브 상태가 없습니다');
 if(pp.auto===false){pp.auto=true;return ok({auto:true,msg:'🌱 자동 운영 ON — 내 라인이 자체 자금으로 하위를 자동 영입·훈련·승진시킵니다'});}
 pp.auto=false;return ok({auto:false,msg:'⏸️ 자동 운영 OFF — 자동 영입·성장·승진·확장이 모두 멈춥니다'});
}
function ag275SummaryHtml(s,pp){
 var on=(pp.auto!==false);
 var td=dayIdx(s);
 var st=(pp.ag275&&pp.ag275.day===td)?pp.ag275:null;
 var tr=st?(+st.r||0):0,tg=st?((+st.g||0)+(+st.h||0)):0,tp=st?(+st.p||0):0;
 var ss=pp.stats||{};
 var cs=+ss.agRecruit||0,cg=(+ss.agGrow||0)+(+ss.agHire||0),cp=+ss.agPromo||0;
 var brk='자동 성장 = 훈련 '+(+ss.agGrow||0)+'회 + 자체 취업 '+(+ss.agHire||0)+'회';
 var h='';
 h+='<div class="px-ag" id="px275-ag" style="display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:5px 0 4px;min-width:0">';
 h+='<button type="button" class="chip sm px-ag-tg'+(on?' on':'')+'" id="px275-autotoggle" data-a="pxAct" data-k="agAutoToggle" aria-pressed="'+(on?'true':'false')+'" title="자동 운영 '+(on?'ON':'OFF')+' — 내 라인 노드가 자체 자금으로 하위 자동 영입·훈련·자동 취업·성과 승진을 스스로 진행합니다 (유저 현금 차감 없음)">🌱 자동 운영 '+(on?'ON':'OFF')+'</button>';
 h+='<div class="px-ag-sum" id="px275-sum" style="flex:1 1 170px;min-width:0;font-size:11px;line-height:1.4;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere" title="'+esc(brk)+'">';
 h+='<div data-ag-today="1">오늘 자동 영입 '+tr+'명 · 자동 성장 '+tg+'회 · 자동 승진 '+tp+'회</div>';
 h+='<div data-ag-total="1">누적 자동 영입 '+cs+'명 · 자동 성장 '+cg+'회 · 자동 승진 '+cp+'회</div>';
 h+='</div></div>';
 return h;
}
function autoTickB220(s){
 var pp=ensureLine(s);if(!pp||pp.auto===false)return null;
 var now=s.clock||0;var day=dayIdx(s);
 if(pp.autoDay===day)return null;
 pp.autoDay=day;
 var tried=0;var autoRes=[];
 var uids=nodeUidsSortedByDepth(pp); /* [B316] 동일 정렬 순서 — 비교 함수 비용 제거 */
 for(var i=0;i<uids.length;i++){
  if(tried>=AUTO_MAX_PER_DAY)break;
  var u=uids[i];var n=pp.nodes[u];if(!n)continue;
  if((n.depth||1)>=DEPTH_MAX)continue;
  if(!activeOfficeOf(s,n))continue;
  if((n.funds||0)<EXPAND_FUNDS)continue;
  if((pp.cd['e:'+u]||0)>now)continue;
  if((n.suppressedUntil||0)>now)continue;
  if(h01('b220|autoexp|'+u+'|'+day)>=AUTO_EXPAND_CHANCE)continue;
  var tg=adjacentTargets(s,n);if(!tg.length)continue;
  var r=expandNode(s,u,tg[0].gid,{auto:true});
  if(r&&r.ok){tried++;pp.cd['e:'+u]=now+AUTO_CD_DAYS*DAY_MIN;bumpStat(pp,'autoExpansions');autoRes.push({uid:u,win:!!r.win,target:tg[0].gid,mode:r.mode||'expand'});}
 }
 try{autoGrowB275(s,pp,now,day);}catch(_eAg275){} /* [B275] 자동 영입·자동 훈련·자체 활동 수익 */
 try{evaluatePromotions(s);}catch(_eEv){}
 return autoRes;
}

/* ─────────────────────────── 5) 일일 틱 ─────────────────────────── */
function dailyTick(s,d){
 if(!s||!s.player||!s.proxyPol)return null;
 var pp=s.proxyPol;
 var now=s.clock||0;
 var _lc232d=root.RW_LINE_CAREER;var _dec232=(_lc232d&&_lc232d.exposureDecayMult)?(+_lc232d.exposureDecayMult(s)||1):1; /* [B232] 검사장 노출 자연 감쇠 2배 */
 if((pp.exposure||0)>0)pp.exposure=clamp(r1(pp.exposure-0.4*_dec232),0,100);
 for(var uid in pp.nodes){
  var n=pp.nodes[uid];
  if(n&&n.office&&now>=(n.office.until||0)){
   pushFeed(s,'🎭 막후 공직 임기 만료 — '+n.name+' · '+n.office.label+' '+n.office.regionName,'info');
   n.office=null;
  }
 }
 pp.officials=(pp.officials||[]).filter(function(o){var n2=pp.nodes[o.nodeUid];return !!(n2&&n2.office);});
 checkBetrayals(s);
 try{autoTickB220(s);}catch(_eAuto){}
 try{if(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.dailyTick)root.RW_LINE_CAREER.dailyTick(s);}catch(_e232){} /* [B232] 1차 절대충성 동기화·하극상 자동 경쟁 */
 pp.lastDay=dayIdx(s);
 void d;
 return null;
}

/* ─────────────────────────── UI ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('px219-css'))return;
  var st=document.createElement('style');st.id='px219-css';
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
   '.px-card .px-state{font-size:10.5px;padding:1px 5px}'+
   '.px-card .px-autolog{border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:5px 8px;margin:5px 0 6px;min-width:0}'+
   '.px-card .px-autolog-h{font-size:11.5px;font-weight:800;margin:0 0 2px}'+
   '.px-card .px-autolog-i{font-size:11px;line-height:1.35;padding:2px 0;border-top:1px dashed var(--fill,#2a2f3a);overflow-wrap:anywhere}'+
   '.px-card .px-autolog-i:first-of-type{border-top:0}'+
   '.px-card .px-area{font-size:11px}'+
   '.px-card .px-ag{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:5px 0 4px;min-width:0}'+
   '.px-card .px-ag-tg{white-space:nowrap;flex:0 0 auto;height:auto;font-size:11.5px;line-height:1.25;padding:5px 8px}'+
   '.px-card .px-ag-tg.on{outline:2px solid #4ade80;font-weight:800}'+
   '.px-card .px-ag-sum{flex:1 1 170px;min-width:0;font-size:11px;line-height:1.4;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere}';
  document.head.appendChild(st);
 }catch(e){}
}
var DEPTH_LABEL=['1차','2차','3차','4차','5차'];
function nodeBadgesHtml(s,node){
 var now=s.clock||0;var h='';
 if(node.rival&&node.rival.upperUid&&node.rival.until&&now<node.rival.until)h+=' <span class="tag warn px-state px-state-rival">⚔️ 상위 견제 중</span>';
 if(node.challenge&&node.challenge.active)h+=' <span class="tag good px-state px-state-challenge">⬆️ 광역 승격 가능</span>';
 if(isCrisisNode(s,node))h+=' <span class="tag warn px-state px-state-crisis">⚠️ 몰락 위기</span>';
 try{if(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.nodeBadgeHtml)h+=root.RW_LINE_CAREER.nodeBadgeHtml(s,node);}catch(_e232b){} /* [B232] 취업 직위 배지·절대충성 배지 */
 try{if(root.RW_SUB_HEIR&&root.RW_SUB_HEIR.badgeHtml)h+=root.RW_SUB_HEIR.badgeHtml(s,node);}catch(_eSh311b){} /* [B311] 👨‍👦 세대·자녀 배지 */
 return h;
}
function nodeHtml(s,pp,node,level,noKids,budget){ /* [B232] noKids=true → 상세 전용(직속 하위 재귀 생략) · [B305] budget={n} → 표시할 노드 수만큼만 선-order 렌더(장기 세이브 전체 트리 폭주 방지) */
 if(budget){if(budget.n<=0)return '';budget.n--;}
 var loy=nodeLoyalty(s,node);
 var d=node.depth||1;
 var uid=esc(node.uid);
 var office=node.office&&(s.clock||0)<(node.office.until||0)?node.office:null;
 var _sg=subtreeGroups(s,pp,node.uid);var _ag=Object.keys(_sg);
 var _gnames=_ag.slice(0,3).map(function(g){return (W().GROUPS&&W().GROUPS[g]&&W().GROUPS[g].name)?W().GROUPS[g].name:g;}).join('·');
 if(_ag.length>3)_gnames+=' 외 '+(_ag.length-3);
 var h='';
 h+='<div class="px-node px-d'+d+'" data-px-uid="'+uid+'" data-px-depth="'+d+'" style="margin-left:'+(level===0?0:2)+'px">';
 h+='<div class="px-head"><span class="px-badge">'+DEPTH_LABEL[d-1]+'</span> '+esc(node.name)+
   (office?' <span class="tag good">'+esc((office.icon||'')+' '+office.label)+'</span>':' <span class="tag">미출마</span>')+
   (loy<REFUSE_LOYALTY?' <span class="tag warn">⚠️ 지시 거부 위험</span>':'')+nodeBadgesHtml(s,node)+'</div>';
 h+='<div class="px-meta">충성 '+Math.round(loy)+'% · 능력 '+Math.round(node.skill||0)+' · 야심 '+Math.round(node.ambition||0)+' · 노출 '+r1(node.exposure||0)+'% · 지시 전달률 '+Math.round(DEPTH_RATE[d-1]*100)+'%</div>';
 h+=barHtml(loy,loy<REFUSE_LOYALTY?'red':'green');
 h+='<div class="px-meta px-area">🏴 영향 구역 '+_ag.length+'곳'+( _ag.length?(' ('+esc(_gnames)+')'):'')+' · 자금 '+Math.round(node.funds||0)+' · 연패 '+(node.lossStreak||0)+'/'+LOSS_COLLAPSE+'</div>';
 try{if(root.RW_SUB_TRIBUTE_B274&&root.RW_SUB_TRIBUTE_B274.nodeLineHtml)h+=root.RW_SUB_TRIBUTE_B274.nodeLineHtml(s,node);}catch(eTr274){} /* [B274] 상납 10% 한 줄 */
 if(office){
  var dleft=Math.max(0,Math.ceil((office.until-(s.clock||0))/DAY_MIN));
  h+='<div class="px-meta">🎩 '+esc(office.label)+' · '+esc(office.regionName)+' · 득표 '+office.share+'% · 임기 D-'+dleft+'</div>';
 }else{
  var tgt=resolveScope(s,'group',defaultScopeArg(s,'group'));
  h+='<div class="px-meta">출마비 배수 ×'+costMultOf(d)+' · 기본 출마지 '+(tgt?esc(tgt.name):'-')+'</div>';
 }
 h+='<div class="px-chips">';
 if(d<DEPTH_MAX)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="recruit" data-uid="'+uid+'" title="공작비 '+fmtWon(recruitCost(s,d+1))+'">＋ '+DEPTH_LABEL[d]+' 영입</button>';
 if(!office){
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="general" title="출마 자금 '+fmtWon(runCost(s,'general',d))+'">🗳️ 국회의원</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="group" title="출마 자금 '+fmtWon(runCost(s,'group',d))+'">🏙️ 구청장</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="sido" title="출마 자금 '+fmtWon(runCost(s,'sido',d))+'">🏛️ 시·도지사</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="run" data-uid="'+uid+'" data-office="presidential" title="출마 자금 '+fmtWon(runCost(s,'presidential',d))+'">👑 대통령</button>';
 }else{
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="directive" data-uid="'+uid+'" data-kind="budget" title="공작비 '+fmtWon(directiveCost(s,'budget',d))+'">💰 예산</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="directive" data-uid="'+uid+'" data-kind="dereg" title="공작비 '+fmtWon(directiveCost(s,'dereg',d))+'">📜 규제 완화</button>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="directive" data-uid="'+uid+'" data-kind="network" title="공작비 '+fmtWon(directiveCost(s,'network',d))+'">🤝 인맥·여론</button>';
 }
 h+='<button type="button" class="chip sm" data-a="pxAct" data-k="reward" data-uid="'+uid+'" title="포상 자금 '+fmtWon(rewardCost(s,d))+'">🎁 포상</button>';
 h+='<button type="button" class="chip sm" data-a="pxAct" data-k="expand" data-uid="'+uid+'" title="인접 무주지/타 세력 확장 · 활동 자금 '+EXPAND_FUNDS+' 소모 · 성공 시 자기 심복 공천">⚔️ 인접 확장</button>';
 if(node.challenge&&node.challenge.active)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="promote" data-uid="'+uid+'" data-sido="'+esc(node.challenge.sidoId||'')+'" title="'+esc(sidoNameOf(node.challenge.sidoId))+' 광역 승격 도전">⬆️ 광역 승격</button>';
 h+='<button type="button" class="chip sm" data-a="pxAct" data-k="aid" data-uid="'+uid+'" title="개입: 지원 공작비 '+fmtWon(priceOf(s,Math.round(AID_BASE*costMultOf(d))))+' · 자금 +30·충성 +6">💠 개입: 지원</button>';
 h+='<button type="button" class="chip sm" data-a="pxAct" data-k="suppress" data-uid="'+uid+'" title="개입: 억제 공작비 '+fmtWon(priceOf(s,Math.round(SUPPRESS_BASE*costMultOf(d))))+' · 도전권 회수·30일 봉쇄">🛑 개입: 억제</button>';
 if(_ag.length)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="recall" data-uid="'+uid+'" title="영향 구역 1곳 강제 회수">↩️ 강제 회수</button>';
 h+='<button type="button" class="chip sm px-danger" data-a="pxAct" data-k="cut" data-uid="'+uid+'">✂️ 꼬리 자르기</button>';
 try{if(root.RW_SUB_HEIR&&root.RW_SUB_HEIR.chipsHtml)h+=root.RW_SUB_HEIR.chipsHtml(s,pp,node);}catch(_eSh311c){} /* [B311] 👨‍👦 자녀에게 승계 */
 try{if(root.RW_LINE_CAREER&&root.RW_LINE_CAREER.nodeChipsHtml)h+=root.RW_LINE_CAREER.nodeChipsHtml(s,pp,node);}catch(_e232c){} /* [B232] 취업·승진 지원·로비·하극상 도전 칩 */
 h+='</div>';
 var kids=noKids?[]:(node.children||[]).map(function(c){return pp.nodes[c];}).filter(Boolean); /* [B232] */
 for(var i=0;i<kids.length;i++){if(budget&&budget.n<=0)break;h+=nodeHtml(s,pp,kids[i],level+1,false,budget);}
 h+='</div>';
 return h;
}
function panelHtml(s,p){
 if(!s||!s.player)return '';
 var pp=ensureLine(s);if(!pp)return '';
 injectCss();
 var all=[];for(var k in pp.nodes)if(pp.nodes[k])all.push(pp.nodes[k]);
 var maxDepth=0;for(var i=0;i<all.length;i++)if((all[i].depth||1)>maxDepth)maxDepth=all[i].depth;
 var officialNodes=all.filter(function(n){return n.office&&(s.clock||0)<(n.office.until||0);}).sort(function(a,b){return ((a.depth||1)-(b.depth||1))||_koCmpB305(a.name,b.name);});
 var h='';
 h+='<div class="card px-card" id="px219-card" data-sec-key="px219-line" data-sec-title="🎭 내 라인 · 조직도 (1~5차 · 전체 명단)">';
 h+='<h3>🎭 내 라인 · 조직도 (1~5차&nbsp;·&nbsp;전체&nbsp;명단) <span class="tag">'+all.length+'명 · 최대 '+maxDepth+'단계</span></h3>';
 h+=ag275SummaryHtml(s,pp); /* [B275] 자동 운영 ON/OFF + 오늘/누적 자동 육성 요약 */
 h+='<p class="sub">나(흑막) → 1차 직속 심복 → 2차 → 3차 → 4차 → 5차까지 이어지는 재귀 점조직. 깊을수록 본체 노출 위험이 급감(5차 0.03×)하는 대신 중간 배신 기준·공작비(최대 2.8×)가 커집니다. 지시 전달률은 1~5단계 모두 100%입니다.</p>';
 h+='<div class="kv"><span class="k">내 라인 규모</span><span class="v">'+all.length+'명 · 최대 '+maxDepth+'단계</span></div>';
 h+='<div class="kv"><span class="k">본체 노출도</span><span class="v">'+r1(pp.exposure||0)+' / 100</span></div>';
 h+=barHtml(pp.exposure||0,(pp.exposure||0)>=60?'red':'');
 h+='<div class="kv"><span class="k">영향 구역</span><span class="v">'+Object.keys(lineHeldGroups(s,pp)).length+'곳</span></div>';
 h+='<div class="kv"><span class="k">막후 공직자</span><span class="v">'+officialNodes.length+'명</span></div>';
 if(officialNodes.length){
  h+='<div class="px-offs">';
  for(var o=0;o<officialNodes.length;o++){
   var on=officialNodes[o];var dl=Math.max(0,Math.ceil((on.office.until-(s.clock||0))/DAY_MIN));
   h+='<div class="px-off">🎩 <b>'+esc(on.name)+'</b> · '+on.depth+'차 · '+esc((on.office.icon||'')+' '+on.office.label)+' '+esc(on.office.regionName)+' <span class="tag">D-'+dl+'</span></div>';
  }
  h+='</div>';
 }else{
  h+='<div class="muted">아직 막후 공직자가 없습니다 — 아래에서 대리 출마로 첫 공직자를 당선시키세요.</div>';
 }
 var _al=(pp.autoLog||[]).slice(0,5);
 h+='<div class="px-autolog" id="px219-autolog"><div class="px-autolog-h">📜 최근 자율 사건 <span class="tag">'+_al.length+'건 표시 / 전체 '+(pp.autoLog||[]).length+'건</span></div>';
 if(!_al.length)h+='<div class="muted">아직 자율 사건이 없습니다 — [⚔️ 인접 확장]을 지시하거나 날짜가 지나면 라인이 스스로 움직입니다.</div>';
 for(var _ai=0;_ai<_al.length;_ai++)h+='<div class="px-autolog-i">'+esc(_al[_ai].text)+'</div>';
 h+='</div>';
 var roots=(p.subordinates||[]).map(function(sb){return pp.nodes[sb.uid];}).filter(function(n){return n&&n.depth===1;});
 if(!roots.length){
  h+='<div class="note">먼저 [심복 모집]으로 1차 직속 심복을 영입하면 내 라인이 시작됩니다.</div>';
 }else{
  /* [B305] 근본 수정: 라인 커리어 UI(engine-line-career)가 px-tree를 자체 조직도/표(접힘·20명 페이징)로 대체 렌더하므로,
     버려질 전체 노드 HTML(세이브 897명 × 노드별 취업·승계 칩 = 데스크톱 14초)을 선계산하지 않는다. */
  var _lc305=root.RW_LINE_CAREER;
  var _lcOwnsTree=!!(_lc305&&_lc305.ownsPanelTree&&_lc305._ui&&typeof _lc305._ui.replaceTreeHtml==='function');
  h+='<div class="px-tree">';
  if(!_lcOwnsTree){
   /* 폴백(라인 커리어 UI 없을 때)도 표시 상한(기본 20명)만 선-order 로 렌더 — 전체 트리 폭주 방지 */
   var _lim305=Math.max(1,Math.round(pp.uiLimit||20));
   var _budget305={n:_lim305};
   for(var r=0;r<roots.length;r++)h+=nodeHtml(s,pp,roots[r],0,false,_budget305);
  }
  h+='</div>';
 }
 h+='<div class="note">💡 비선 정계는 현금을 늘리지 않습니다 — 영입·출마·지시·포상·개입은 모두 지출(−)이며, 확장은 노드 활동 자금만 씁니다(Δcash 0). 1인 1공직: 현직 공직자가 인접 구(무주지·타 세력)를 확장하면 본인이 겸임하지 않고 자기 아래 +1차 심복을 새로 영입해 그 구청장에 공천합니다(5차는 확장 대신 세력 강화). 같은 광역(시·도) 3개 구 이상 장악 시 시·도지사 공석이면 ⬆️ 광역 승격 가능, 같은 라인 상위가 이미 쥐고 있으면 ⚔️ 상위 견제 발동. 약한 노드가 확장에 3연패하면 💀 몰락·해임(가지 정리).</div>';
 h+='</div>';
 return h;
}

/* ═══════════════════════ [B226] #15 심복 숙청(purgeSubordinate) ↔ 내 라인 연동 ═══════════════════════ */
function onPurgeSubordinate(s,nodeUid){
 var _ex=s&&s.proxyPol;if(!_ex||!_ex.nodes||!_ex.nodes[nodeUid])return null; /* 내 라인에 없는 심복 — 기존 동작 그대로 */
 var pp=ensureLine(s);if(!pp)return null;
 var node=pp.nodes[nodeUid];if(!node)return {removed:[],removedCount:0,offices:0,areas:0,exposureBefore:pp.exposure||0,exposureAfter:pp.exposure||0,msg:''};
 var uids=collectSubtree(pp,node.uid);
 var offices=0;for(var i=0;i<uids.length;i++){var n=pp.nodes[uids[i]];if(n&&n.office)offices++;}
 var uset=subtreeSetOf(pp,node.uid);var areas=0;for(var g in pp.areas){var a=pp.areas[g];if(a&&(uset[a.ownerUid]||uset[a.officeUid]))areas++;}
 var expBefore=pp.exposure||0;
 var reduce=r1(Math.min(expBefore,15+8*uids.length));
 removeSubtree(s,pp,node.uid);
 pp.exposure=clamp(r1(expBefore-reduce),0,100);
 bumpStat(pp,'purged');
 pp.log.unshift({at:s.clock,kind:'purge',uid:node.uid,depth:node.depth||1});
 if(pp.log.length>30)pp.log.length=30;
 var msg='🧹 숙청으로 연결된 내 라인 '+uids.length+'명·공직 '+offices+'석 정리'+(areas?' · 영향 구역 '+areas+'곳 회수':'')+' · 본체 노출도 '+expBefore+' → '+pp.exposure;
 autoLogAdd(s,pp,{kind:'purge',uid:node.uid,text:msg});
 return {removed:uids,removedCount:uids.length,offices:offices,areas:areas,exposureBefore:expBefore,exposureAfter:pp.exposure,exposureReduced:reduce,msg:msg};
}

/* ─────────────────────────── 액션 엔트리 ─────────────────────────── */
function act(a,el){
 if(a!=='pxAct'||!el)return null;
 var s=STATE();if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
 var d=el.dataset||{};
 var k=d.k,uid=d.uid;
 ensureLine(s);
 var r;
 if(k==='recruit')r=recruitLineNode(s,uid);
 else if(k==='run')r=proxyRunElection(s,uid,d.office||'general',d.scope||null);
 else if(k==='directive')r=proxyDirective(s,uid,d.kind||'budget');
 else if(k==='reward')r=proxyReward(s,uid);
 else if(k==='cut')r=cutLineBranch(s,uid);
 else if(k==='expand')r=expandNode(s,uid,d.gid||null);
 else if(k==='promote')r=challengeSido(s,uid,d.sido||null);
 else if(k==='aid')r=intervene(s,'aid',uid);
 else if(k==='side')r=intervene(s,'side',uid);
 else if(k==='suppress')r=intervene(s,'suppress',uid);
 else if(k==='recall')r=intervene(s,'recall',uid);
 else if(k==='agAutoToggle')r=ag275ToggleAuto(s); /* [B275] 자동 운영 ON/OFF */
 else if(k==='heirSucc')r=(root.RW_SUB_HEIR&&typeof root.RW_SUB_HEIR.succeedNode==='function')?root.RW_SUB_HEIR.succeedNode(s,uid):fail('세대 승계 모듈을 찾을 수 없습니다'); /* [B311] 👨‍👦 자녀에게 승계 */
 else r=fail('알 수 없는 비선 정계 명령');
 return r;
}

try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('proxyPolB219',63,dailyTick);}catch(eReg){}

var API={
 v:VERSION,
 DEPTH_MAX:DEPTH_MAX,DEPTH_EXPOSURE:DEPTH_EXPOSURE,DEPTH_BETRAY:DEPTH_BETRAY,DEPTH_RATE:DEPTH_RATE,DEPTH_COST:DEPTH_COST,
 OFFICES:OFFICES,DIRECTIVES:DIRECTIVES,RECRUIT_BASE:RECRUIT_BASE,REWARD_BASE:REWARD_BASE,DIRECTIVE_BASE:DIRECTIVE_BASE,
 RUN_EXPOSURE:RUN_EXPOSURE,DIRECTIVE_EXPOSURE:DIRECTIVE_EXPOSURE,DIRECTIVE_CD_DAYS:DIRECTIVE_CD_DAYS,REWARD_CD_DAYS:REWARD_CD_DAYS,
 REFUSE_LOYALTY:REFUSE_LOYALTY,BETRAY_LOYALTY:BETRAY_LOYALTY,BETRAY_DEFIANCE:BETRAY_DEFIANCE,MAX_NODES:MAX_NODES,MAX_CHILDREN:MAX_CHILDREN,MAX_CHILDREN_MAX:MAX_CHILDREN_MAX, /* [B232] */
 REFUSE_CD_DAYS:REFUSE_CD_DAYS,MULT_FLOOR:MULT_FLOOR,MULT_CAP_PRICE:MULT_CAP_PRICE,MULT_CAP_INCOME:MULT_CAP_INCOME,
 ensure:ensureLine,act:act,panelHtml:panelHtml,nodeView:nodeView,dailyTick:dailyTick,nodeDetailHtml:function(uid,s0){var _s=s0||STATE();var _pp=ensureLine(_s);var _n=_pp&&_pp.nodes[uid];return _n?nodeHtml(_s,_pp,_n,0,true):''}, /* [B232] 조직도·표 상세용 노드 HTML */
 onPurge:function(uid,s0){return onPurgeSubordinate(s0||STATE(),uid);}, /* [B226] #15 심복 숙청 연동 */
 state:function(s){return ensureLine(s||STATE());},
 recruitLineNode:function(uid,s0){return recruitLineNode(s0||STATE(),uid);},
 runElection:function(uid,office,scope,s0){return proxyRunElection(s0||STATE(),uid,office,scope);},
 directive:function(uid,kind,s0){return proxyDirective(s0||STATE(),uid,kind);},
 reward:function(uid,s0){return proxyReward(s0||STATE(),uid);},
 cutLineBranch:function(uid,s0){return cutLineBranch(s0||STATE(),uid);},
 cutPreview:function(uid,s0){return cutPreview(s0||STATE(),uid);},
 onSuccession:function(s0){return onSuccession(s0||STATE());},
 seatKeyOf:seatKeyOf,seatKeyOfOffice:seatKeyOfOffice,
 seatHolderNode:function(officeId,scope,s0){var _s=s0||STATE();return seatHolderNode(_s,ensureLine(_s),officeId,scope,null);},
 dedupeSeats:function(s0){var _s=s0||STATE();return dedupeSeats(_s,ensureLine(_s));},
 checkBetrayals:function(s0){return checkBetrayals(s0||STATE());},
 recruitCost:function(depth,s0){return recruitCost(s0||STATE(),depth);},
 runCost:function(office,depth,s0){return runCost(s0||STATE(),office,depth);},
 directiveCost:function(kind,depth,s0){return directiveCost(s0||STATE(),kind,depth);},
 rewardCost:function(depth,s0){return rewardCost(s0||STATE(),depth);},
 runExposure:runExposure,nodeExposure:nodeExposureOf,rateOf:rateOf,costMult:costMultOf,
 resolveScope:function(office,arg,s0){return resolveScope(s0||STATE(),office,arg);},
 defaultScopeArg:function(office,s0){return defaultScopeArg(s0||STATE(),office);},
 nodes:function(s0){var pp=ensureLine(s0||STATE());var o=[];for(var k in pp.nodes)if(pp.nodes[k])o.push(nodeView(s0||STATE(),pp.nodes[k]));return o;},
 officials:function(s0){var pp=ensureLine(s0||STATE());return (pp.officials||[]).slice();},
 exposure:function(s0){var pp=ensureLine(s0||STATE());return pp.exposure||0;},
 /* [LINE-B220] 자율 확장·공천·광역 승격·상위 견제·몰락·개입 */
 intervene:function(kind,uid,s0){return intervene(s0||STATE(),kind,uid);},
 challengeSido:function(uid,sido,s0){return challengeSido(s0||STATE(),uid,sido);},
 expandNode:function(uid,gid,s0){return expandNode(s0||STATE(),uid,gid,null);},
 evaluatePromotions:function(s0){return evaluatePromotions(s0||STATE());},
 rivalCheck:function(upperUid,targetUid,sidoId,opts,s0){return rivalCheck(s0||STATE(),upperUid,targetUid,sidoId,opts||{});},
 collapseNode:function(uid,reason,s0){var _s=s0||STATE();var _pp=ensureLine(_s);var _n=_pp.nodes[uid];return _n?collapseNode(_s,_n,reason||'테스트'):fail('노드 없음');},
 adjacentTargets:function(uid,s0){var _s=s0||STATE();var _pp=ensureLine(_s);return _pp.nodes[uid]?adjacentTargets(_s,_pp.nodes[uid]):[];},
 groupDominance:function(gid,s0){return groupDominance(s0||STATE(),gid);},
 subtreeGroups:function(uid,s0){var _s=s0||STATE();var _pp=ensureLine(_s);return Object.keys(subtreeGroups(_s,_pp,uid));},
 expandPower:function(uid,s0){var _s=s0||STATE();var _pp=ensureLine(_s);return _pp.nodes[uid]?expandPowerOf(_s,_pp,_pp.nodes[uid]):0;},
 autoTick:function(s0){return autoTickB220(s0||STATE());},
 ag275:AG275,ag275RecruitFunds:ag275RecruitFunds,ag275ToggleAuto:function(s0){return ag275ToggleAuto(s0||STATE());},ag275SummaryHtml:function(s0){var _s=s0||STATE();return ag275SummaryHtml(_s,ensureLine(_s));},ag275AutoTick:function(s0){var _s=s0||STATE();var _pp=ensureLine(_s);return _pp?autoGrowB275(_s,_pp,_s.clock||0,dayIdx(_s)):null;}, /* [B275] */
 SIDO_PROMOTE_THRESHOLD:SIDO_PROMOTE_THRESHOLD,EXPAND_FUNDS:EXPAND_FUNDS,FAIL_FUNDS:FAIL_FUNDS,FAIL_LOYALTY:FAIL_LOYALTY,LOSS_COLLAPSE:LOSS_COLLAPSE,
 DEF_NEUTRAL:DEF_NEUTRAL,DEF_OTHER:DEF_OTHER,AUTO_EXPAND_CHANCE:AUTO_EXPAND_CHANCE,AUTO_CD_DAYS:AUTO_CD_DAYS,AUTO_MAX_PER_DAY:AUTO_MAX_PER_DAY,
 RIVAL_CD_DAYS:RIVAL_CD_DAYS,RIVAL_TACTICS:RIVAL_TACTICS,RIVAL_TACTIC_LABEL:RIVAL_TACTIC_LABEL,AID_BASE:AID_BASE,SUPPRESS_BASE:SUPPRESS_BASE,
 _t:{collectSubtree:collectSubtree,removeSubtree:removeSubtree,chiefBonusOf:chiefBonusOf,scopeRegionsOf:scopeRegionsOf,rootNodeOf:rootNodeOf,subSkill:subSkill,electionPower:electionPower,subByUid:subByUid,activeOfficeOf:activeOfficeOf,subtreeSetOf:subtreeSetOf,subtreeSizeOf:subtreeSizeOf,sidoHolderInLine:sidoHolderInLine,adjacentGroupIdsOf:adjacentGroupIdsOf,sidoThreshold:sidoThreshold,nodeBaseGroups:nodeBaseGroups,playerSeatConflict:playerSeatConflict}
};
root.RW_PROXY_POL=API;
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
