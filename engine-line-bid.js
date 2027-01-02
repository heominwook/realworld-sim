/* [B284] 📋 공공입찰 · 수의계약 · 외부 압박 대응 — RW_LINE_BID v b284-1.0.0
 * 사용자 기획: B282 `RW_LINE_CONTROL.contractBonus(s)` 훅에 직결되는 실전 공공입찰·수의계약 보드 & `완전 장악` 외부 압박(국정감사·검찰·공정위) 대응 시스템.
 *  1) 월간 공공입찰·기업 발주 보드 (30일 주기 · 4건 순환: 소형 수의계약 2 · 중형 일반입찰 1 · 대형 SOC·인프라 1)
 *      · 실제 RW_PUBORGS(354곳) + B277 실기업(35개사) 발주처 · 내 라인 장악 기관·기업 우선 발주
 *      · 입찰 성공률에 B282 장악 단계 실시간 반영:
 *          미장악/영향력 = 기본 경쟁률
 *          🔑 실질 장악 = 수주 우대 +5~10%p · 경쟁 정보 선확인 · 보증금 ×0.75
 *          👑 완전 장악 = 수의계약/핵심 우대 +15~25%p · 심사위원 우호 +3%p(중형·대형) · 보증금 ×0.5
 *      · 현실 리스크: 완전 장악 수의계약(소형) 낙찰 시 노출도 +3 · 공정위 조사/국정감사 표적 판정
 *  2) 외부 압박 대응 카드 — B282 외부 압박(lastHit/externalHits) · B221 비선 수사(inv) · 수의계약 표적 시 활성
 *      · ① 성실 소명(합법): 소액 비용 · 노출 −2 · 평판 −1 · 잔여 위험 25%(완만)
 *      · ② 변호인단·로비 방어: 비용↑ · 과징금 80% 감면(20%만) · 노출 −4 · 평판 −1 · 잔여 위험 5%
 *      · ③ 꼬리 자르기(B221 연계): 핵심 심복 1명 책임 전가 퇴직·충성 −50 → 본체 노출 −15 (B221 수사 진행 중이면 B221 cut으로 수사 종결)
 *      · 무대응 14일 경과 → 과징금·징계(물가연동) + 노출 +8 + 평판 −2
 *  3) UI (360×780 dark): `내 라인 · 조직도` 의 RW_LINE_CONTROL 아래 접힘 카드 `📋 공공입찰 · 발주 보드` + 외부 압박 활성 시에만 상단 경고 대응 카드
 *  - 돈 복사 0: 입찰 보증금(차감→전액 반환) · 수주 이익 · 과징금 모두 p.cash 와 정확히 대칭 정산(+원장·lifetime).
 *  - 독립 모듈(engine-line-bid.js) — engine-line-career.js 패널 훅 · engine-line-control.js lastHit 1줄 · index.html 스크립트 1줄.
 */
(function(root){'use strict';
var VERSION='b284-1.0.0';
var DAY_MIN=1440;
var CYCLE_DAYS=30;
var TIER_ORDER=['small','mid','small','large'];
var TIERS={
 small:{id:'small',label:'소형 수의계약',method:'수의계약',baseChance:0.62,baseValue:50000000,margin:0.20,depositRate:0.05,baseComp:4},
 mid:{id:'mid',label:'중형 일반입찰',method:'일반입찰',baseChance:0.46,baseValue:180000000,margin:0.14,depositRate:0.08,baseComp:7},
 large:{id:'large',label:'대형 SOC·인프라',method:'SOC·인프라',baseChance:0.30,baseValue:800000000,margin:0.10,depositRate:0.10,baseComp:11}
};
/* B282 장악 단계별 입찰 보정 — 단일 소스 */
var CTRL={
 none:{winBonus:{small:0,mid:0,large:0},depositMult:1,jury:false,info:false,compMult:1},
 influence:{winBonus:{small:0,mid:0,large:0},depositMult:1,jury:false,info:false,compMult:1},
 substantial:{winBonus:{small:0.10,mid:0.07,large:0.05},depositMult:0.75,jury:false,info:true,compMult:0.6},
 full:{winBonus:{small:0.25,mid:0.20,large:0.15},depositMult:0.50,jury:true,info:true,compMult:0.3}
};
var JURY_FAVOR=0.03;
var CHANCE_MIN=0.05, CHANCE_MAX=0.95;
var PRIVATE_EXP_ADD=3;              /* 완전 장악 수의계약 낙찰 — 노출도 상승 */
var PRIVATE_TARGET_CHANCE=0.30;     /* 수의계약 표적 판정 확률 */
var PRIVATE_TARGET_AGENCIES=['공정위 조사','국정감사'];
var PRESSURE_DAYS=14;               /* 외부 압박 대응 기한 */
var PENALTY_BASE=60000000;          /* 무대응 과징금·징계 기본(물가연동) */
var AUTO_EXP_ADD=8, AUTO_FAME_DROP=2;
var SINCERE_BASE=3000000, SINCERE_EXP_DROP=2, SINCERE_FAME_DROP=1, SINCERE_RISK=0.25;
var DEFEND_BASE=18000000, DEFEND_FINE_RATE=0.20, DEFEND_EXP_DROP=4, DEFEND_FAME_DROP=1, DEFEND_RISK=0.05;
var CUT_EXP_DROP=15, CUT_LOYALTY_DROP=50, CUT_FAME_DROP=2;
var FOLLOWUP_DAYS=30;               /* 성실 소명·방어 후 잔여 위험 재판정 주기 */
var CORP_SRC_SHARE=0.35;            /* 발주처 공공기관/기업 비율 */

/* ─────────────────────────── 공용 헬퍼 (기존 모듈과 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function RC(){return root.RW_LINE_CONTROL||null;}
function HC(){return root.RW_LINE_HEADCOUNT||null;}
function LC(){return root.RW_LINE_CAREER||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function priceOf(s,v){var sim=SIM();try{return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):String(Math.round(v||0));}catch(e){return String(Math.round(v||0));}}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function ledgerAdd(s,kind,label,amt,detail){var i=INT();try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail);else if(SIM().ledgerAdd)SIM().ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}
function zHash(str){var sim=SIM();var f=(sim&&sim.zHash32)||INT().zHash;if(!f)return 2166136261;var h=0;try{h=f(String(str))>>>0;}catch(e){h=2166136261;}return h;}
function h01(str){return (zHash(str)%100000)/100000;}
function careerLabelOf(c){try{var lc=LC();if(lc&&lc.careerLabel)return lc.careerLabel(c)||'';}catch(e){}return '';}
function entityRefOf(c){try{var lc=LC();if(lc&&lc.entityRef)return lc.entityRef(c)||null;}catch(e){}return null;}

/* ─────────────────────────── 상태(구세이브 호환) ─────────────────────────── */
function ensureLb(pp){
 if(!pp||typeof pp!=='object')return null;
 if(!pp.lb284||typeof pp.lb284!=='object')pp.lb284={v:1,seq:0,bidSeq:0,cycle:null,board:null,history:[],pressure:null,followUp:null,stats:{},seenHits:null,seenInv:null};
 var st=pp.lb284;st.v=1;
 if(typeof st.seq!=='number'||!isFinite(st.seq)||st.seq<0)st.seq=0;
 if(typeof st.bidSeq!=='number'||!isFinite(st.bidSeq)||st.bidSeq<0)st.bidSeq=0;
 if(st.cycle===undefined)st.cycle=null;
 if(st.cycle!==null&&(typeof st.cycle!=='number'||!isFinite(st.cycle)))st.cycle=null;
 if(!st.board||typeof st.board!=='object'||!Array.isArray(st.board.items))st.board=null;
 if(!Array.isArray(st.history))st.history=[];
 if(st.pressure===undefined)st.pressure=null;
 if(st.pressure&&typeof st.pressure!=='object')st.pressure=null;
 if(st.followUp===undefined)st.followUp=null;
 if(st.followUp&&typeof st.followUp!=='object')st.followUp=null;
 if(!st.stats||typeof st.stats!=='object')st.stats={};
 var sk=['cycles','boards','bids','wins','losses','profit','penalties','exposureFromBids','pressureSeen','followUps','expired','ignoreHits'];
 for(var i=0;i<sk.length;i++)if(typeof st.stats[sk[i]]!=='number'||!isFinite(st.stats[sk[i]]))st.stats[sk[i]]=0;
 if(!st.stats.responses||typeof st.stats.responses!=='object')st.stats.responses={sincere:0,defend:0,cut:0};
 var rk=['sincere','defend','cut'];
 for(var j=0;j<rk.length;j++)if(typeof st.stats.responses[rk[j]]!=='number'||!isFinite(st.stats.responses[rk[j]]))st.stats.responses[rk[j]]=0;
 if(st.seenHits===undefined)st.seenHits=null;
 if(st.seenInv===undefined)st.seenInv=null;
 return st;
}
function cycleOf(s){try{var day=Math.floor(((s&&s.clock)||0)/DAY_MIN);return Math.floor(day/CYCLE_DAYS);}catch(e){return 0;}}

/* ─────────────────────────── 발주처 풀 (RW_PUBORGS 354곳 · B277 실기업 35개사) ─────────────────────────── */
var _pools=null;
function corpCatOfId(id){
 try{
  var lc=LC();var ents=(lc&&lc.CORP_ENTS)||[];
  for(var i=0;i<ents.length;i++){
   var pl=ents[i].pool||[];
   for(var j=0;j<pl.length;j++)if(String(pl[j].id)===String(id))return {cat:ents[i].id,name:pl[j].name};
  }
 }catch(e){}
 return null;
}
function pools(){
 if(_pools)return _pools;
 var pub={small:[],mid:[],large:[]};
 try{
  var P=root.RW_PUBORGS;
  if(P&&typeof P.list==='function'){
   var l=P.list()||[];
   for(var i=0;i<l.length;i++){
    var o=l[i];if(!o||!o.id||!o.name)continue;
    var tier=(o.type==='공기업')?'large':(o.type==='준정부기관'?'mid':'small');
    pub[tier].push({track:'pubcorp',id:String(o.id),name:o.name,cat:null,jobId:(o.jobId!=null?String(o.jobId):String(o.id)),field:o.field||'',type:o.type||''});
   }
  }
 }catch(e){}
 var corp={small:[],mid:[],large:[]};
 try{
  var lc=LC();var ents=(lc&&lc.CORP_ENTS)||[];
  var TIER={chaebol:'large',semicon:'large',auto:'large',chem:'large',bank:'large',sec:'mid',ins:'mid',amc:'small'};
  for(var a=0;a<ents.length;a++){
   var e=ents[a];var tr=TIER[e.id]||'mid';var pl=e.pool||[];
   for(var b=0;b<pl.length;b++)corp[tr].push({track:'corp',id:String(pl[b].id),name:pl[b].name,cat:e.id,jobId:null,field:''});
  }
 }catch(e2){}
 _pools={pub:pub,corp:corp};
 return _pools;
}
function tierOfProfile(prof){
 if(!prof)return null;
 if(prof.track==='pubcorp'){if(prof.type==='공기업')return 'large';if(prof.type==='준정부기관')return 'mid';return 'small';}
 if(prof.track==='corp'){if(prof.cls==='large')return 'large';if(prof.cls==='mid')return 'mid';return 'small';}
 return null;
}
function issuerOfProfile(prof){
 var cat=null;
 if(prof.track==='corp'){var hit=corpCatOfId(prof.id);cat=hit?hit.cat:(prof.cat||null);}
 return {track:prof.track,id:String(prof.id),name:prof.name,cat:cat,jobId:(prof.track==='pubcorp'?String(prof.id):null),field:prof.field||'',type:prof.type||''};
}
function lineActivesByTier(s){
 var out={small:[],mid:[],large:[]};
 try{
  var hc=HC(),rc=RC();if(!hc||!rc||!hc.collectProfiles||!rc.controlOfProf)return out;
  var _pm=null;try{_pm=root.__RW_PANEL_MEMO__||null;}catch(ePm){}
  var _own=false;if(!_pm){try{root.__RW_PANEL_MEMO__={};}catch(ePm2){}_own=true;} /* [B316] 전수 조회 1회 메모 스코프(결과 동일) */
  try{
   var arr=hc.collectProfiles(s)||[];
   for(var i=0;i<arr.length;i++){
    var prof=arr[i].prof;var tier=tierOfProfile(prof);if(!tier)continue;
    var ctl=rc.controlOfProf(s,prof);if(!ctl||!ctl.active)continue;
    out[tier].push({prof:prof,tier:tier,stage:ctl.stage,key:prof.key,issuer:issuerOfProfile(prof)});
   }
  }finally{if(_own){try{root.__RW_PANEL_MEMO__=null;}catch(ePm3){}}}
  for(var t in out){out[t].sort(function(a,b){var sa=(a.stage==='full'?0:1)- (b.stage==='full'?0:1);return sa||String(a.issuer.name).localeCompare(String(b.issuer.name))||(a.key<b.key?-1:1);});}
 }catch(e){}
 return out;
}

/* ─────────────────────────── 공고 제목 ─────────────────────────── */
var NOUNS_PUB={
 'SOC·교통':['고속도로 포장 보수공사','철도 역사 설비 개량공사','교량 안전 보강공사','도로 유지관리 용역'],
 '에너지·자원':['송배전 설비 교체공사','배관 정밀안전진단 용역','발전설비 정비공사','에너지 관리시스템 구축'],
 '금융·보증':['전산시스템 유지보수','업무시스템 고도화 사업','보증 심사시스템 구축'],
 '복지·고용·보험':['복지시설 리모델링 공사','건강검진 정보시스템 구축','고용지원 플랫폼 구축'],
 '산업·무역·중기':['산업단지 기반시설 조성공사','수출지원 플랫폼 구축','기술사업화 지원 용역'],
 '환경·농림·수산':['하수처리시설 개량공사','농촌용수 정비공사','환경 모니터링 시스템 구축'],
 '교육·연구·의료':['연구장비 도입 사업','병원 정보화 사업','교육시설 개선공사'],
 '문화·관광·체육':['문화시설 리모델링 공사','관광 인프라 조성사업','체육시설 정비공사'],
 '안전·행정·기타':['안전시스템 구축 사업','청사 시설 개선공사','통합 데이터센터 구축']
};
var NOUNS_CORP={
 chaebol:['그룹 통합 IT 인프라 구축','신사업 거점 부지 조성','스마트 오피스 구축'],
 semicon:['반도체 라인 증설 설비','클린룸 설비 교체공사','패키징 라인 자동화'],
 auto:['전기차 부품 라인 구축','생산설비 자동화 개선','시험 주행장 정비공사'],
 chem:['플랜트 안전설비 교체','정제설비 개량공사','환경설비 증설공사'],
 bank:['차세대 뱅킹 시스템 구축','전산센터 이전 사업','보안 인프라 고도화'],
 sec:['트레이딩 시스템 고도화','전산 인프라 증설','리서치 플랫폼 구축'],
 ins:['보험 코어 시스템 개편','계약관리 시스템 고도화','데이터 분석 플랫폼 구축'],
 amc:['운용 시스템 구축','리스크 관리시스템 고도화','데이터센터 이전']
};
function titleOf(issuer,tier,cycle,slot){
 var arr=null;
 if(issuer.track==='corp')arr=NOUNS_CORP[issuer.cat]||NOUNS_CORP.chaebol;
 else arr=NOUNS_PUB[issuer.field]||NOUNS_PUB['안전·행정·기타'];
 var n=arr[Math.floor(h01('b284|noun|'+cycle+'|'+slot+'|'+issuer.track+':'+issuer.id)*arr.length)%arr.length];
 return issuer.name+' '+n;
}

/* ─────────────────────────── 보드 생성 ─────────────────────────── */
function makeItem(s,cycle,slot,tier,issuer){
 var t=TIERS[tier];
 var val=Math.round(priceOf(s,t.baseValue)/100000)*100000;if(!(val>0))val=t.baseValue;
 var deposit=Math.round(val*t.depositRate);
 var profit=Math.round(val*t.margin);
 return {id:'lb'+cycle+'-'+slot+'-'+tier+'-'+issuer.track+'-'+issuer.id,cycle:cycle,slot:slot,tier:tier,tierLabel:t.label,method:t.method,
  issuer:{track:issuer.track,id:issuer.id,name:issuer.name,cat:issuer.cat||null,jobId:issuer.jobId==null?null:issuer.jobId,field:issuer.field||'',type:issuer.type||''},
  title:titleOf(issuer,tier,cycle,slot),value:val,deposit:deposit,depositRate:t.depositRate,profit:profit,
  status:'open',controlStage:null,chance:null,roll:null,depositPaid:0,resultAt:null,privateContract:false,targeted:null};
}
function buildBoard(s,cycle){
 var items=[],used={};
 var line=lineActivesByTier(s);
 var pl=pools();
 for(var idx=0;idx<TIER_ORDER.length;idx++){
  var tier=TIER_ORDER[idx];var issuer=null;
  var lp=(line[tier]||[]).filter(function(x){return !used[x.issuer.track+':'+x.issuer.id];});
  if(lp.length){
   var pick=lp[Math.floor(h01('b284|lp|'+cycle+'|'+idx)*lp.length)%lp.length];
   issuer=pick.issuer;
  }
  if(!issuer){
   var useCorp=h01('b284|src|'+cycle+'|'+idx+'|'+tier)<CORP_SRC_SHARE;
   var pool=useCorp?pl.corp[tier]:pl.pub[tier];
   if(!pool||!pool.length)pool=useCorp?pl.pub[tier]:pl.corp[tier];
   if(pool&&pool.length){
    var base=Math.floor(h01('b284|iss|'+cycle+'|'+idx+'|'+tier)*pool.length);
    for(var k=0;k<pool.length;k++){var cand=pool[(base+k)%pool.length];if(!used[cand.track+':'+cand.id]){issuer=cand;break;}}
   }
  }
  if(!issuer)continue;
  used[issuer.track+':'+issuer.id]=1;
  items.push(makeItem(s,cycle,idx,tier,issuer));
 }
 return {cycle:cycle,items:items};
}
function ensureBoard(s,st){
 st=st||ensureLb(s&&s.proxyPol);if(!st)return null;
 var cyc=cycleOf(s);
 if(st.cycle===null||typeof st.cycle!=='number'||!isFinite(st.cycle))st.cycle=cyc;
 if(!st.board||!st.board.items||st.board.cycle!==st.cycle){st.board=buildBoard(s,st.cycle);st.stats.boards++;}
 return st.board;
}
function boardOf(s){var st=ensureLb(s&&s.proxyPol);if(!st)return null;return ensureBoard(s,st);}
function findItem(board,itemId){
 if(!board||!board.items)return null;
 for(var i=0;i<board.items.length;i++)if(board.items[i].id===itemId)return board.items[i];
 return null;
}
function rollBoard(s,st,cyc){
 var old=st.board;
 if(old&&old.items){
  var won=0,lost=0,open=0,profit=0;
  for(var i=0;i<old.items.length;i++){
   var it=old.items[i];
   if(it.status==='won'){won++;profit+=+it.profit||0;}
   else if(it.status==='lost')lost++;
   else open++;
  }
  st.history.unshift({cycle:old.cycle,won:won,lost:lost,open:open,profit:profit});
  if(st.history.length>6)st.history.length=6;
 }
 st.cycle=cyc;
 st.board=buildBoard(s,cyc);
 st.stats.cycles++;st.stats.boards++;
 var b=st.board,parts=[];
 for(var j=0;j<b.items.length;j++)parts.push(b.items[j].tierLabel+' · '+b.items[j].issuer.name);
 pushFeed(s,'📋 공공입찰 보드 갱신 — '+b.items.length+'건 ('+parts.join(' / ')+')','info');
 return st.board;
}

/* ─────────────────────────── 입찰 확률 · B282 장악 단계 실시간 반영 ─────────────────────────── */
function chanceFor(s,trackId,entityId,cat,tier){
 var t=TIERS[tier]||TIERS.mid;
 var ctl=null;
 try{var rc=RC();if(rc&&rc.controlAt)ctl=rc.controlAt(s,trackId,entityId,(trackId==='corp'&&cat)?{cat:cat}:null);}catch(e){}
 var stage=(ctl&&ctl.stage)||'none';
 var e=CTRL[stage]||CTRL.none;
 var bonus=+(e.winBonus[tier]||0);
 var jury=(e.jury&&tier!=='small')?JURY_FAVOR:0;
 var chance=clamp(t.baseChance+bonus+jury,CHANCE_MIN,CHANCE_MAX);
 var stg=(RC()&&RC().STAGES&&RC().STAGES[stage])||{label:stage,badge:stage};
 return {stage:stage,stageLabel:stg.label,badge:stg.badge,baseChance:t.baseChance,bonus:bonus,jury:jury,chance:chance,
  depositMult:e.depositMult,infoKnown:!!e.info,compMult:e.compMult,name:(ctl&&ctl.name)||((entityId==null)?'':String(entityId))};
}
function bidInfo(s,item){
 if(!item||!item.issuer)return null;
 var is=item.issuer;var t=TIERS[item.tier]||TIERS.mid;
 var ci=chanceFor(s,is.track,is.id,is.cat||null,item.tier);
 var depositBase=+item.deposit||Math.round((+item.value||0)*t.depositRate);
 var depositDue=Math.round(depositBase*ci.depositMult);
 var comp=Math.max(1,Math.round((t.baseComp||4)*ci.compMult));
 return {stage:ci.stage,stageLabel:ci.stageLabel,badge:ci.badge,baseChance:ci.baseChance,bonus:ci.bonus,jury:ci.jury,chance:ci.chance,
  depositMult:ci.depositMult,depositBase:depositBase,depositDue:depositDue,infoKnown:ci.infoKnown,competitorCount:comp,
  privateContract:(item.tier==='small'&&ci.stage==='full'),name:ci.name};
}

/* ─────────────────────────── 입찰 실행 — 보증금·수주 이익 대칭 정산 ─────────────────────────── */
function placeBid(s,itemId){
 s=s||STATE();
 try{
  if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
  var pp=s.proxyPol;if(!pp||!pp.nodes)return fail('세이브 상태가 없습니다');
  var p=s.player;
  var st=ensureLb(pp);var board=ensureBoard(s,st);
  var item=findItem(board,itemId);
  if(!item)return fail('입찰 공고를 찾을 수 없습니다');
  if(item.status!=='open')return fail('이미 마감된 입찰입니다 ('+(item.status==='won'?'낙찰':'탈락')+')');
  var info=bidInfo(s,item);if(!info)return fail('입찰 정보를 계산할 수 없습니다');
  var dep=info.depositDue;
  if((p.cash||0)<dep)return fail('입찰 보증금 부족 — 필요 '+fmtWon(dep));
  st.bidSeq++;st.stats.bids++;
  var roll=h01('b284|bid|'+item.id+'|'+st.bidSeq);
  var won=roll<info.chance;
  var now=s.clock||0;
  var stageTag=info.stage==='full'?'👑 완전 장악':(info.stage==='substantial'?'🔑 실질 장악':(info.stage==='influence'?'🟡 영향력':'미장악'));
  /* ① 보증금 차감 */
  p.cash=(p.cash||0)-dep;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+dep;
  ledgerAdd(s,'사업','입찰 보증금 — '+item.title,-dep,[{k:'사업',t:'입찰 보증금 · '+item.tierLabel+' · '+stageTag+' ('+item.issuer.name+')',a:-dep}]);
  /* ② 보증금 전액 반환(낙찰·탈락 모두) */
  p.cash=(p.cash||0)+dep;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)-dep;
  ledgerAdd(s,'사업','입찰 보증금 반환 — '+item.title,dep,[{k:'사업',t:'입찰 보증금 반환 ('+(won?'낙찰':'탈락')+')',a:dep}]);
  item.controlStage=info.stage;item.chance=info.chance;item.roll=roll;item.depositPaid=dep;item.resultAt=now;
  if(won){
   var profit=+item.profit||0;
   p.cash=(p.cash||0)+profit;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+profit;
   ledgerAdd(s,'사업','공공입찰 낙찰 이익 — '+item.title,profit,[{k:'사업',t:'낙찰 이익 · '+item.tierLabel+' · '+item.title+' ('+item.issuer.name+')',a:profit}]);
   item.status='won';st.stats.wins++;st.stats.profit=r1((st.stats.profit||0)+profit);
   var privNote='';
   if(item.tier==='small'&&info.stage==='full'){
    item.privateContract=true;
    var expB0=pp.exposure||0;pp.exposure=clamp(r1(expB0+PRIVATE_EXP_ADD),0,100);
    st.stats.exposureFromBids=r1((st.stats.exposureFromBids||0)+PRIVATE_EXP_ADD);
    privNote=' · ⚠️ 완전 장악 수의계약 노출 +'+PRIVATE_EXP_ADD+' → '+pp.exposure;
    pushFeed(s,'⚠️ 완전 장악 수의계약 낙찰 — '+item.issuer.name+' '+item.title+' · 특혜 의혹 노출도 +'+PRIVATE_EXP_ADD+' → '+pp.exposure,'warn');
    var tRoll=h01('b284|target|'+item.id);
    if(tRoll<PRIVATE_TARGET_CHANCE){
     var ag=PRIVATE_TARGET_AGENCIES[Math.min(PRIVATE_TARGET_AGENCIES.length-1,Math.floor(h01('b284|targetag|'+item.id)*PRIVATE_TARGET_AGENCIES.length))];
     var prc=createPressure(s,st,{source:'bid',agency:ag,targetKey:item.issuer.track+':'+item.issuer.id,targetName:item.issuer.name});
     item.targeted=prc?prc.id:null;
    }
   }
   pushFeed(s,'📋 입찰 낙찰 — '+item.title+' ('+item.tierLabel+' · '+stageTag+' · 낙찰률 '+Math.round(info.chance*100)+'% · 수주 이익 '+fmtWon(profit)+privNote+')','good');
   return ok({won:true,itemId:item.id,tier:item.tier,tierLabel:item.tierLabel,stage:info.stage,chance:info.chance,roll:roll,baseChance:info.baseChance,bonus:info.bonus,jury:info.jury,
    depositBase:info.depositBase,depositDue:dep,depositReturned:dep,profit:profit,privateContract:!!item.privateContract,exposure:pp.exposure||0,
    pressure:(st.pressure&&st.pressure.status==='open')?st.pressure.id:null,cash:p.cash,
    msg:'📋 낙찰 — '+item.title+' · 수주 이익 '+fmtWon(profit)+' · 낙찰률 '+Math.round(info.chance*100)+'%'+privNote});
  }
  item.status='lost';st.stats.losses++;
  pushFeed(s,'📋 입찰 탈락 — '+item.title+' ('+item.tierLabel+' · '+stageTag+' · 낙찰률 '+Math.round(info.chance*100)+'% · 보증금 '+fmtWon(dep)+' 반환)','info');
  return ok({won:false,itemId:item.id,tier:item.tier,tierLabel:item.tierLabel,stage:info.stage,chance:info.chance,roll:roll,baseChance:info.baseChance,bonus:info.bonus,jury:info.jury,
   depositBase:info.depositBase,depositDue:dep,depositReturned:dep,profit:0,exposure:pp.exposure||0,cash:p.cash,
   msg:'📋 탈락 — '+item.title+' (낙찰률 '+Math.round(info.chance*100)+'% · 보증금 '+fmtWon(dep)+' 반환)'});
 }catch(e){return fail('입찰 처리 오류: '+((e&&e.message)||e));}
}

/* ─────────────────────────── 외부 압박 (B282 · B221 inv · 수의계약 표적) ─────────────────────────── */
function targetNameOfInv(s,pp){
 try{
  var inv=pp&&pp.inv;if(!inv)return '비선 라인';
  if(inv.targetOffices&&inv.targetOffices.length)return inv.targetOffices.map(function(t){return t.name;}).join(', ');
  if(inv.targets&&inv.targets.length){
   var nm=[];for(var i=0;i<inv.targets.length;i++){var n=pp.nodes[inv.targets[i]];if(n&&n.name)nm.push(n.name);}
   if(nm.length)return nm.join(', ');
  }
 }catch(e){}
 return '비선 라인';
}
function createPressure(s,st,o){
 if(!s||!st)return null;
 var pp=s.proxyPol,now=s.clock||0;
 if(st.pressure&&st.pressure.status==='open'){st.stats.ignoreHits++;return null;}
 st.seq++;
 var src=o.source||'b282';
 var agency=o.agency||'국정감사';
 if(src==='b221'||(src==='b282'&&pp.inv))agency='검찰 수사';
 var pr={id:'lbp'+st.seq,agency:agency,source:src,targetKey:o.targetKey||'',targetName:o.targetName||'완전 장악 라인',
  issuedAt:now,deadline:now+PRESSURE_DAYS*DAY_MIN,status:'open',choice:null,resolvedAt:null,riskLeft:1,invId:(pp.inv&&pp.inv.id)||null};
 st.pressure=pr;st.stats.pressureSeen++;
 pushFeed(s,'🚨 외부 압박 — '+pr.agency+' 착수 · 표적: '+pr.targetName+' · D-'+PRESSURE_DAYS+'일 내 대응 필요 (① 성실 소명 ② 변호인단·로비 방어 ③ 꼬리 자르기)','bad');
 return pr;
}
function syncPressure(s){
 var out={created:null,closed:null,expired:null,followUp:null};
 try{
  var pp=s&&s.proxyPol;if(!s||!s.player||!pp||!pp.nodes)return out;
  var st=ensureLb(pp);if(!st)return out;
  var now=s.clock||0,p=s.player;
  var lc=pp.lc282||null;
  var hits=(lc&&lc.stats&&typeof lc.stats.externalHits==='number')?lc.stats.externalHits:0;
  if(st.seenHits===null||st.seenHits===undefined)st.seenHits=hits;
  /* B221 수사가 다른 경로로 종결되면 우리 압박 카드도 닫음 */
  if(st.pressure&&st.pressure.status==='open'&&st.pressure.source==='b221'&&!pp.inv){
   st.pressure.status='resolved';st.pressure.choice='b221_done';st.pressure.resolvedAt=now;st.pressure.riskLeft=0;out.closed=st.pressure;
  }
  /* B282 외부 압박 적발(externalHits 증가) 감지 */
  if(hits>st.seenHits){
   var delta=hits-st.seenHits;st.seenHits=hits;
   if(!st.pressure||st.pressure.status!=='open'){
    var lh=lc.lastHit||null;
    var pr=createPressure(s,st,{source:'b282',agency:(lh&&lh.agency)||'국정감사',targetKey:(lh&&lh.key)||'',targetName:(lh&&lh.name)||'완전 장악 라인'});
    if(pr)out.created=pr;
   }else{st.stats.ignoreHits+=delta;}
  }
  /* B221 비선 수사(inv) 감지 */
  if(pp.inv&&pp.inv.id&&st.seenInv!==pp.inv.id){
   st.seenInv=pp.inv.id;
   if(!st.pressure||st.pressure.status!=='open'){
    var pr2=createPressure(s,st,{source:'b221',agency:'검찰 수사',targetKey:'',targetName:targetNameOfInv(s,pp)});
    if(pr2)out.created=pr2;
   }
  }
  if(!pp.inv)st.seenInv=null;
  /* 기한 만료 — 무대응 과징금·징계 (B221 수사는 B221 자체 기소가 처리) */
  var cur=st.pressure;
  if(cur&&cur.status==='open'&&now>=(cur.deadline||0)){
   if(cur.source==='b221'){
    cur.status='resolved';cur.choice='b221_expired';cur.resolvedAt=now;cur.riskLeft=0;out.closed=cur;
   }else{
    var pen=priceOf(s,PENALTY_BASE);
    var paid=Math.min(Math.max(0,p.cash||0),pen);
    if(paid>0){
     p.cash=(p.cash||0)-paid;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+paid;
     ledgerAdd(s,'정치','외부 압박 무대응 — 과징금·징계 ('+cur.agency+')',-paid,[{k:'정치',t:'과징금·징계 · '+cur.agency+' 무대응 ('+cur.targetName+')',a:-paid}]);
    }
    pp.exposure=clamp(r1((pp.exposure||0)+AUTO_EXP_ADD),0,100);
    p.fame=clamp(r1(((typeof p.fame==='number')?p.fame:0)-AUTO_FAME_DROP),0,100);
    cur.status='expired';cur.choice='expired';cur.resolvedAt=now;cur.riskLeft=0;
    st.stats.expired++;st.stats.penalties=r1((st.stats.penalties||0)+paid);
    pushFeed(s,'⚖️ 외부 압박 무대응 — '+cur.agency+' 과징금·징계 '+fmtWon(paid)+' · 노출도 +'+AUTO_EXP_ADD+' → '+pp.exposure+' · 평판 −'+AUTO_FAME_DROP,'bad');
    pushNews(s,{tag:'[속보]',cat:'politics',headline:cur.agency+' — '+cur.targetName+' 과징금·징계 처분',body:'외부 압박에 대응하지 않아 과징금·징계 처분이 내려졌다. 라인 노출도가 '+pp.exposure+'까지 올랐다.',kind:'bad'});
    out.expired=cur;
   }
  }
  /* 성실 소명·방어 잔여 위험 재판정 */
  if((!st.pressure||st.pressure.status!=='open')&&st.followUp&&now>=(st.followUp.at||0)){
   var fu=st.followUp;st.followUp=null;
   var roll=h01('b284|follow|'+fu.fromId);
   if(roll<(+fu.chance||0)){
    var pr3=createPressure(s,st,{source:'follow',agency:fu.agency||'국정감사',targetKey:fu.targetKey||'',targetName:fu.targetName||'완전 장악 라인'});
    st.stats.followUps++;
    if(pr3){pr3.source='follow';out.followUp=pr3;}
   }else{
    pushFeed(s,'✅ 외부 압박 종결 — '+fu.agency+' 재조사 없음 (잔여 위험 '+Math.round((+fu.chance||0)*100)+'% 미적발)','info');
    out.followUp={cleared:true,chance:fu.chance};
   }
  }
 }catch(e){}
 return out;
}
/* 렌더링용 — 상태 생성만(현금 변동·만료 처리 없음). B221 inv 가 새로 생겼으면 카드용 압박을 만들어 둔다. */
function pressureOf(s){
 try{
  var pp=s&&s.proxyPol;if(!s||!s.player||!pp||!pp.nodes)return null;
  var st=ensureLb(pp);if(!st)return null;
  if(st.pressure&&st.pressure.status==='open')return st.pressure;
  if(pp.inv&&pp.inv.id&&st.seenInv!==pp.inv.id){st.seenInv=pp.inv.id;return createPressure(s,st,{source:'b221',agency:'검찰 수사',targetKey:'',targetName:targetNameOfInv(s,pp)});}
  return null;
 }catch(e){return null;}
}
function pickScapegoat(s,pr){
 try{
  var pp=s.proxyPol;if(!pp||!pp.nodes)return null;
  var cands=[];
  for(var uid in pp.nodes){
   var n=pp.nodes[uid];if(!n)continue;var c=n.career;if(!c||!c.track)continue;
   var ref=entityRefOf(c);var match=0;
   if(pr&&pr.targetKey&&ref&&(pr.targetKey===c.track+':'+ref.id))match=1;
   else if(pr&&pr.targetName&&ref&&ref.name===pr.targetName)match=1;
   cands.push({uid:uid,name:n.name||'',depth:n.depth||1,level:+c.level||1,skill:+n.skill||0,match:match,label:careerLabelOf(c)});
  }
  if(!cands.length)return null;
  cands.sort(function(a,b){return (b.match-a.match)||(b.level-a.level)||(a.depth-b.depth)||(b.skill-a.skill)||(a.uid<b.uid?-1:a.uid>b.uid?1:0);});
  return cands[0];
 }catch(e){return null;}
}
function respond(s,choice){
 s=s||STATE();
 try{
  if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
  var pp=s.proxyPol;if(!pp||!pp.nodes)return fail('세이브 상태가 없습니다');
  var st=ensureLb(pp);
  syncPressure(s);
  var pr=st.pressure;
  if(!pr||pr.status!=='open')return fail('진행 중인 외부 압박이 없습니다');
  choice=String(choice||'');
  if(choice==='sincere')return doSincere(s,st,pr);
  if(choice==='defend')return doDefend(s,st,pr);
  if(choice==='cut')return doCut(s,st,pr);
  return fail('대응 방식 오류 (sincere·defend·cut)');
 }catch(e){return fail('외부 압박 대응 오류: '+((e&&e.message)||e));}
}
function doSincere(s,st,pr){
 var p=s.player,pp=s.proxyPol,now=s.clock||0;
 var cost=priceOf(s,SINCERE_BASE);
 if((p.cash||0)<cost)return fail('성실 소명 비용 부족 — 필요 '+fmtWon(cost));
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 ledgerAdd(s,'정치','외부 압박 성실 소명 — '+pr.agency+' ('+pr.targetName+')',-cost,[{k:'정치',t:'성실 소명 자료·자문비 · '+pr.agency,a:-cost}]);
 var expB=pp.exposure||0;pp.exposure=clamp(r1(expB-SINCERE_EXP_DROP),0,100);
 var fameB=(typeof p.fame==='number')?p.fame:0;p.fame=clamp(r1(fameB-SINCERE_FAME_DROP),0,100);
 pr.status='resolved';pr.choice='sincere';pr.resolvedAt=now;pr.riskLeft=SINCERE_RISK;
 st.followUp={fromId:pr.id,at:now+FOLLOWUP_DAYS*DAY_MIN,chance:SINCERE_RISK,agency:pr.agency,targetKey:pr.targetKey,targetName:pr.targetName};
 st.stats.responses.sincere++;
 pushFeed(s,'🟢 성실 소명(합법) — '+pr.agency+' · 비용 '+fmtWon(cost)+' · 노출도 '+expB+' → '+pp.exposure+' · 평판 −'+SINCERE_FAME_DROP+' · 잔여 위험 '+Math.round(SINCERE_RISK*100)+'% (완만)','warn');
 return ok({resolved:true,choice:'sincere',cost:cost,paid:cost,exposureBefore:expB,exposureAfter:pp.exposure||0,fameBefore:fameB,fameAfter:p.fame,
  riskLeft:SINCERE_RISK,followUpAt:st.followUp.at,cash:p.cash,msg:'🟢 성실 소명 완료 — '+fmtWon(cost)+' · 노출도 '+expB+' → '+(pp.exposure||0)+' · 평판 −'+SINCERE_FAME_DROP+' · 잔여 위험 '+Math.round(SINCERE_RISK*100)+'%'});
}
function doDefend(s,st,pr){
 var p=s.player,pp=s.proxyPol,now=s.clock||0;
 var fee=priceOf(s,DEFEND_BASE);
 var fineBase=priceOf(s,PENALTY_BASE);
 var fine=Math.round(fineBase*DEFEND_FINE_RATE);
 var need=fee+fine;
 if((p.cash||0)<need)return fail('변호인단·과징금 부족 — 필요 '+fmtWon(need));
 p.cash=(p.cash||0)-need;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+need;
 ledgerAdd(s,'정치','외부 압박 변호인단·로비 방어 — '+pr.agency+' ('+pr.targetName+')',-fee,[{k:'정치',t:'변호인단·로비 방어비 · '+pr.agency+' (과징금 80% 감면)',a:-fee}]);
 ledgerAdd(s,'정치','외부 압박 과징금 감면분(20%) — '+pr.agency,fine===0?0:-fine,[{k:'정치',t:'과징금 감면분 20% · '+pr.agency+' (기본 '+fmtWon(fineBase)+'의 80% 감면)',a:-fine}]);
 var expB=pp.exposure||0;pp.exposure=clamp(r1(expB-DEFEND_EXP_DROP),0,100);
 var fameB=(typeof p.fame==='number')?p.fame:0;p.fame=clamp(r1(fameB-DEFEND_FAME_DROP),0,100);
 pr.status='resolved';pr.choice='defend';pr.resolvedAt=now;pr.riskLeft=DEFEND_RISK;
 st.followUp={fromId:pr.id,at:now+FOLLOWUP_DAYS*DAY_MIN,chance:DEFEND_RISK,agency:pr.agency,targetKey:pr.targetKey,targetName:pr.targetName};
 st.stats.responses.defend++;st.stats.penalties=r1((st.stats.penalties||0)+fine);
 pushFeed(s,'⚖️ 변호인단·로비 방어 — '+pr.agency+' · 비용 '+fmtWon(need)+' (변호인단 '+fmtWon(fee)+' + 과징금 20% '+fmtWon(fine)+' · 80% 감면) · 노출도 '+expB+' → '+pp.exposure+' · 잔여 위험 '+Math.round(DEFEND_RISK*100)+'%','warn');
 return ok({resolved:true,choice:'defend',fee:fee,fine:fine,fineBase:fineBase,cost:need,paid:need,exposureBefore:expB,exposureAfter:pp.exposure||0,fameBefore:fameB,fameAfter:p.fame,
  riskLeft:DEFEND_RISK,followUpAt:st.followUp.at,cash:p.cash,msg:'⚖️ 변호인단·로비 방어 완료 — 총 '+fmtWon(need)+' (과징금 80% 감면) · 노출도 '+expB+' → '+(pp.exposure||0)});
}
function doCut(s,st,pr){
 var p=s.player,pp=s.proxyPol,now=s.clock||0;
 var sg=pickScapegoat(s,pr);
 if(!sg)return fail('책임 전가할 핵심 심복(재직자)이 없습니다 — ① 성실 소명 · ② 변호인단 방어를 선택하세요');
 var invActive=!!(pp.inv);
 var invCost=0;
 if(invActive){
  var B221=root.RW_PROXY_POL_B221;
  if(!B221||typeof B221.resolveInvestigation!=='function')return fail('B221 비선 수사 모듈을 찾을 수 없습니다');
  var rr=B221.resolveInvestigation(s,'cut');
  if(!rr||rr.ok===false)return fail((rr&&rr.msg)||'B221 비선 수사 종결 실패');
  invCost=+rr.paid||0;
 }
 var node=pp.nodes[sg.uid];if(!node)return fail('책임 전가 대상 심복을 찾을 수 없습니다');
 var lab=careerLabelOf(node.career);
 try{
  var lc=LC();
  if(lc&&typeof lc.lineCareerResign==='function')lc.lineCareerResign(s,sg.uid);
  else{node.career=null;node.careerResignedAt=now;}
 }catch(e){node.career=null;node.careerResignedAt=now;}
 var loyB=clamp(node.loyalty==null?50:node.loyalty,0,100);
 node.loyalty=clamp(r1(loyB-CUT_LOYALTY_DROP),0,100);
 node.scapegoatAt=now;node.scapegoatReason='외부 압박 책임 전가 — '+pr.agency;
 var expB=pp.exposure||0;pp.exposure=clamp(r1(expB-CUT_EXP_DROP),0,100);
 var fameB=(typeof p.fame==='number')?p.fame:0;p.fame=clamp(r1(fameB-CUT_FAME_DROP),0,100);
 pr.status='resolved';pr.choice='cut';pr.resolvedAt=now;pr.riskLeft=0;st.followUp=null;
 st.stats.responses.cut++;
 pushFeed(s,'✂️ 꼬리 자르기 — '+(node.depth||1)+'차 '+sg.name+' 책임 전가 퇴직 ('+lab+') · 충성도 '+loyB+'% → '+node.loyalty+'% · 본체 노출도 '+expB+' → '+pp.exposure+(invActive?' · B221 비선 수사 종결':''),'warn');
 pushNews(s,{tag:'[속보]',cat:'politics',headline:'외부 압박 — '+sg.name+' 책임 전가 퇴직',body:pr.agency+' 압박에 내 라인 핵심 심복 '+sg.name+'이(가) 책임을 지고 물러났다. 라인 노출도가 '+pp.exposure+'까지 내려갔다.',kind:'warn'});
 return ok({resolved:true,choice:'cut',uid:sg.uid,name:sg.name,depth:sg.depth,label:lab,loyaltyBefore:loyB,loyaltyAfter:node.loyalty,resigned:true,
  invResolved:invActive,invCost:invCost,cost:invCost,paid:invCost,exposureBefore:expB,exposureAfter:pp.exposure||0,fameBefore:fameB,fameAfter:p.fame,cash:p.cash,
  msg:'✂️ 꼬리 자르기 — '+sg.name+' 책임 전가 퇴직 · 충성 −'+CUT_LOYALTY_DROP+' · 노출도 '+expB+' → '+(pp.exposure||0)+(invActive?' · B221 비선 수사 종결':'')});
}

/* ─────────────────────────── 일일 틱 (dailyBus lineBidB284, priority 68) ─────────────────────────── */
function dailyTick(s,d){
 try{
  var pp=s&&s.proxyPol;if(!s||!s.player||!pp||!pp.nodes)return null;
  var st=ensureLb(pp);if(!st)return null;
  ensureBoard(s,st);
  var cyc=cycleOf(s);var rolled=false;
  if(cyc>st.cycle){rollBoard(s,st,cyc);rolled=true;}
  var sy=syncPressure(s);
  return {cycle:st.cycle,rolled:rolled,items:(st.board&&st.board.items)?st.board.items.length:0,sync:sy};
 }catch(e){return null;}
}

/* ─────────────────────────── UI (360px 좁은 화면 넘침·잘림 0) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('lb284-css'))return;
  var st=document.createElement('style');st.id='lb284-css';
  st.textContent='.px-card .lb284-sec{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:5px 7px;margin:5px 0 6px;font-size:11px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lb284-sec>summary{list-style:none;cursor:pointer}'+
   '.px-card .lb284-sec>summary::-webkit-details-marker{display:none}'+
   '.px-card .lb284-sum{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;font-weight:800;font-size:11.5px;overflow-wrap:anywhere}'+
   '.px-card .lb284-sum .tag{font-size:9.5px;padding:0 4px;height:auto;line-height:1.45;white-space:normal;max-width:100%}'+
   '.px-card .lb284-title{font-weight:800}'+
   '.px-card .lb284-body{display:block;min-width:0;margin-top:4px}'+
   '.px-card .lb284-note{display:block;font-size:10px;line-height:1.4;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:2px 0 4px}'+
   '.px-card .lb284-item{border-top:1px dashed var(--fill,#2a2f3a);padding:4px 0 5px;min-width:0;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lb284-it-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;font-size:11px;line-height:1.4}'+
   '.px-card .lb284-tier{display:inline-block;max-width:100%;font-size:9.5px;font-weight:800;padding:0 5px;border-radius:6px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);line-height:1.5;white-space:normal}'+
   '.px-card .lb284-tier.lb284-t-large{color:#fbbf24;border-color:#7a5a1a}'+
   '.px-card .lb284-tier.lb284-t-mid{color:#93c5fd;border-color:#2b4a6b}'+
   '.px-card .lb284-it-t{font-weight:800;overflow-wrap:anywhere;word-break:break-word;min-width:0}'+
   '.px-card .lb284-it-m,.px-card .lb284-it-c{display:block;font-size:10.5px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word;margin:2px 0}'+
   '.px-card .lb284-it-m{color:var(--fg,#e5e7eb)}'+
   '.px-card .lb284-it-c{color:var(--quiet,#9aa3b2)}'+
   '.px-card .lb284-btn{display:block;width:100%;max-width:100%;box-sizing:border-box;text-align:left;white-space:normal;height:auto;min-height:0;line-height:1.35;padding:5px 8px;margin:3px 0 0;font-size:11px;font-weight:700;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);color:var(--fg,#e5e7eb);overflow-wrap:anywhere;word-break:break-word;cursor:pointer}'+
   '.px-card .lb284-btn.danger{color:#ff8a8a;border-color:#7a3030}'+
   '.px-card .lb284-btn[disabled]{opacity:.55;cursor:default}'+
   '.px-card .lb284-res{display:block;font-size:10.5px;line-height:1.4;font-weight:700;margin:3px 0 0;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lb284-res.lb284-won{color:#4ade80}'+
   '.px-card .lb284-res.lb284-lost{color:var(--quiet,#9aa3b2)}'+
   '.px-card .lb284-press{border:1px solid #7a3030;border-radius:10px;padding:6px 8px;margin:5px 0 6px;background:rgba(255,90,90,.06);min-width:0;box-sizing:border-box;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lb284-press-h{font-weight:800;font-size:12px;line-height:1.4;color:#ff8a8a;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lb284-press-m{font-size:10.5px;line-height:1.4;color:var(--fg,#e5e7eb);margin:2px 0 3px;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lb284-opts{display:flex;flex-direction:column;gap:3px;min-width:0}';
  document.head.appendChild(st);
 }catch(e){}
}
function itemHtml(s,it,info){
 var t=TIERS[it.tier]||TIERS.mid;
 var is=it.issuer||{};
 var unit=(is.track==='corp')?'회사 장악률':'기관 장악률';
 var stageBadge=info.badge||info.stage;
 var h='<div class="lb284-item" data-lb284-item="'+esc(it.id)+'" data-lb284-tier="'+esc(it.tier)+'" data-lb284-stage="'+esc(info.stage)+'" data-lb284-status="'+esc(it.status)+'">';
 h+='<div class="lb284-it-h"><span class="lb284-tier lb284-t-'+esc(it.tier)+'">'+esc(t.label)+'</span> <b class="lb284-it-t">'+esc(it.title)+'</b></div>';
 h+='<div class="lb284-it-m">'+(is.track==='corp'?'🏢':'🏛️')+' '+esc(is.name||'')+' · '+esc(unit)+' '+esc(stageBadge)+' · 계약 '+esc(fmtWon(it.value))+' · 수주 이익 '+esc(fmtWon(it.profit))+'</div>';
 var ch=Math.round(info.chance*100);
 var detail='';
 var bonusPct=Math.round((+info.bonus||0)*100);
 var juryPct=Math.round((+info.jury||0)*100);
 if(info.stage==='substantial'||info.stage==='full'){
  var parts=['기본 '+Math.round(info.baseChance*100)+'%'];
  parts.push((info.stage==='full'?'완전 장악':'실질 장악')+(it.tier==='small'?' 수의계약 우대 ':' 우대 ')+'+'+bonusPct+'%p');
  if(juryPct>0)parts.push('심사위원 우호 +'+juryPct+'%p');
  detail='('+parts.join(' + ')+') · 보증금 '+fmtWon(info.depositDue)+(info.depositMult!==1?(' (부담 완화 ×'+info.depositMult+')'):'')+' · 경쟁 정보 선확인 — 경쟁 '+info.competitorCount+'곳';
 }else{
  detail='(기본 '+Math.round(info.baseChance*100)+'%'+(info.stage==='influence'?' · 영향력 보정 없음':'')+') · 보증금 '+fmtWon(info.depositDue)+' · 경쟁 정보 미확인 (🔑 실질 장악 시 선확인)';
 }
 h+='<div class="lb284-it-c" data-lb284-chance="'+(Math.round(info.chance*1000)/1000)+'">'+esc('낙찰률 '+ch+'% '+detail)+'</div>';
 if(it.status==='open'){
  var lbl='📨 입찰 참가 · 보증금 '+fmtWon(info.depositDue)+' · 낙찰률 '+ch+'%'+(info.privateContract?' · 수의계약':'');
  h+='<button type="button" class="lb284-btn" data-a="pxAct" data-k="lbBid" data-item="'+esc(it.id)+'" title="'+esc(it.title+' · 보증금 '+fmtWon(info.depositDue)+' (낙찰·탈락 모두 반환) · 낙찰 시 수주 이익 '+fmtWon(it.profit))+'">'+esc(lbl)+'</button>';
 }else if(it.status==='won'){
  h+='<div class="lb284-res lb284-won" data-lb284-result="won">✅ 낙찰 — 수주 이익 '+esc(fmtWon(it.profit))+' · 보증금 '+esc(fmtWon(it.depositPaid==null?info.depositDue:it.depositPaid))+' 반환'+(it.privateContract?' · ⚠️ 완전 장악 수의계약 노출 +'+PRIVATE_EXP_ADD:'')+'</div>';
 }else{
  h+='<div class="lb284-res lb284-lost" data-lb284-result="lost">❌ 탈락 — 낙찰률 '+Math.round(((it.chance!=null?it.chance:info.chance))*100)+'% · 보증금 '+esc(fmtWon(it.depositPaid==null?info.depositDue:it.depositPaid))+' 반환</div>';
 }
 h+='</div>';
 return h;
}
function boardSummaryText(s,st,board){
 var items=(board&&board.items)||[];var openN=0,subN=0,fullN=0;
 for(var i=0;i<items.length;i++){
  var it=items[i];var info=bidInfo(s,it);
  if(it.status==='open')openN++;
  if(info&&info.stage==='full')fullN++;else if(info&&info.stage==='substantial')subN++;
 }
 return {openN:openN,subN:subN,fullN:fullN,stats:'낙찰 '+(st.stats.wins||0)+' · 수주 이익 '+fmtWon(st.stats.profit||0),favor:(subN||fullN)?('🔑 실질 '+subN+' · 👑 완전 '+fullN+' 장악 우대'):'장악 우대 없음'};
}
function boardHtml(s){
 try{
  var pp=s&&s.proxyPol;if(!s||!s.player||!pp||!pp.nodes)return '';
  var st=ensureLb(pp);if(!st)return '';
  var board=ensureBoard(s,st);if(!board)return '';
  injectCss();
  var items=board.items||[];
  var sm=boardSummaryText(s,st,board);
  var pr=(st.pressure&&st.pressure.status==='open')?st.pressure:null;
  var h='<details class="lb284-sec" id="lb284-sec" data-lb284-sec="1" data-acc="lb284-board" data-lb284-cycle="'+esc(String(board.cycle))+'" data-lb284-open="'+sm.openN+'">';
  h+='<summary class="lb284-sum"><span class="lb284-title">📋 공공입찰 · 발주 보드</span>';
  h+='<span class="tag" data-lb284-count="1">진행 '+sm.openN+'건</span>';
  h+='<span class="tag'+((sm.subN||sm.fullN)?' good':'')+'" data-lb284-favor="1" data-lb284-sub="'+sm.subN+'" data-lb284-full="'+sm.fullN+'">'+esc(sm.favor)+'</span>';
  h+='<span class="tag" data-lb284-stats="1">'+esc(sm.stats)+'</span>';
  if(pr)h+='<span class="tag warn" data-lb284-presstag="1">🚨 외부 압박 대응</span>';
  h+='</summary><div class="lb284-body">';
  h+='<div class="lb284-note">월간(30일) 순환 '+items.length+'건 — 소형 수의계약 · 중형 일반입찰 · 대형 SOC·인프라. 입찰 보증금은 낙찰·탈락 모두 전액 반환. 🔑 실질 장악: 수주 우대·경쟁 정보 선확인·보증금 완화 · 👑 완전 장악: 수의계약·핵심 우대·심사위원 우호·보증금 ×0.5 (⚠️ 수의계약 낙찰 시 노출도 +'+PRIVATE_EXP_ADD+')</div>';
  for(var j=0;j<items.length;j++){
   var it=items[j];var info=bidInfo(s,it);if(!info)continue;
   h+=itemHtml(s,it,info);
  }
  h+='</div></details>';
  return h;
 }catch(e){return '';}
}
function pressureHtml(s){
 try{
  var pp=s&&s.proxyPol;if(!s||!s.player||!pp||!pp.nodes)return '';
  var pr=pressureOf(s);if(!pr||pr.status!=='open')return '';
  injectCss();
  var now=s.clock||0;var dl=Math.max(0,Math.ceil(((pr.deadline||0)-now)/DAY_MIN));
  var costS=priceOf(s,SINCERE_BASE),feeD=priceOf(s,DEFEND_BASE),pen=priceOf(s,PENALTY_BASE),fine=Math.round(pen*DEFEND_FINE_RATE);
  var sg=pickScapegoat(s,pr);
  var h='<div class="lb284-press" data-lb284-press="1" data-lb284-agency="'+esc(pr.agency)+'" data-lb284-source="'+esc(pr.source)+'" data-lb284-pid="'+esc(pr.id)+'">';
  h+='<div class="lb284-press-h">🚨 외부 압박 — '+esc(pr.agency)+' · D-'+dl+'일</div>';
  h+='<div class="lb284-press-m">표적: '+esc(pr.targetName)+' · 무대응 시 과징금·징계 '+esc(fmtWon(pen))+' + 노출도 +'+AUTO_EXP_ADD+' + 평판 −'+AUTO_FAME_DROP+'</div>';
  h+='<div class="lb284-opts">';
  h+='<button type="button" class="lb284-btn" data-a="pxAct" data-k="lbRespond" data-choice="sincere">🟢 성실 소명 (합법) · '+esc(fmtWon(costS))+' · 노출 −'+SINCERE_EXP_DROP+' · 평판 −'+SINCERE_FAME_DROP+' · 잔여 위험 '+Math.round(SINCERE_RISK*100)+'%</button>';
  h+='<button type="button" class="lb284-btn" data-a="pxAct" data-k="lbRespond" data-choice="defend">⚖️ 변호인단·로비 방어 · '+esc(fmtWon(feeD))+' + 과징금 20%('+esc(fmtWon(fine))+') · 노출 −'+DEFEND_EXP_DROP+' · 과징금 80% 감면</button>';
  if(sg)h+='<button type="button" class="lb284-btn danger" data-a="pxAct" data-k="lbRespond" data-choice="cut">✂️ 꼬리 자르기 — '+esc(sg.name)+' 책임 전가 퇴직 · 노출 −'+CUT_EXP_DROP+' · 충성 −'+CUT_LOYALTY_DROP+(pp.inv?' · B221 수사 종결':'')+'</button>';
  else h+='<button type="button" class="lb284-btn" disabled>✂️ 꼬리 자르기 — 책임 전가할 재직 심복 없음</button>';
  h+='</div></div>';
  return h;
 }catch(e){return '';}
}

/* ─────────────────────────── 액션 래핑 (pxAct · lbBid / lbRespond) ─────────────────────────── */
function wrapCore(){
 var CORE=root.RW_PROXY_POL;if(!CORE||CORE.__b284)return;
 try{Object.defineProperty(CORE,'__b284',{value:true,enumerable:false});}catch(e){CORE.__b284=true;}
 var origAct=CORE.act;
 if(typeof origAct==='function'){
  CORE.act=function(a,el){
   if(a==='pxAct'&&el){
    var d=(el&&el.dataset)||{};var k=d.k||'';
    if(k==='lbBid'){
     var s=STATE();if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
     try{return placeBid(s,d.item||'');}catch(e){return fail('입찰 처리 오류: '+((e&&e.message)||e));}
    }
    if(k==='lbRespond'){
     var s2=STATE();if(!s2||!s2.player)return fail('진행 중인 생명이 없습니다');
     try{return respond(s2,d.choice||'');}catch(e2){return fail('외부 압박 대응 오류: '+((e2&&e2.message)||e2));}
    }
   }
   return origAct.apply(CORE,arguments);
  };
 }
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,VERSION:VERSION,DAY_MIN:DAY_MIN,CYCLE_DAYS:CYCLE_DAYS,TIER_ORDER:TIER_ORDER,TIERS:TIERS,CTRL:CTRL,JURY_FAVOR:JURY_FAVOR,
 PRIVATE_EXP_ADD:PRIVATE_EXP_ADD,PRIVATE_TARGET_CHANCE:PRIVATE_TARGET_CHANCE,PRIVATE_TARGET_AGENCIES:PRIVATE_TARGET_AGENCIES,
 PRESSURE_DAYS:PRESSURE_DAYS,PENALTY_BASE:PENALTY_BASE,AUTO_EXP_ADD:AUTO_EXP_ADD,AUTO_FAME_DROP:AUTO_FAME_DROP,
 SINCERE_BASE:SINCERE_BASE,SINCERE_EXP_DROP:SINCERE_EXP_DROP,SINCERE_FAME_DROP:SINCERE_FAME_DROP,SINCERE_RISK:SINCERE_RISK,
 DEFEND_BASE:DEFEND_BASE,DEFEND_FINE_RATE:DEFEND_FINE_RATE,DEFEND_EXP_DROP:DEFEND_EXP_DROP,DEFEND_FAME_DROP:DEFEND_FAME_DROP,DEFEND_RISK:DEFEND_RISK,
 CUT_EXP_DROP:CUT_EXP_DROP,CUT_LOYALTY_DROP:CUT_LOYALTY_DROP,CUT_FAME_DROP:CUT_FAME_DROP,FOLLOWUP_DAYS:FOLLOWUP_DAYS,CHANCE_MIN:CHANCE_MIN,CHANCE_MAX:CHANCE_MAX,
 ensureLb:ensureLb,cycleOf:cycleOf,ensureBoard:ensureBoard,boardOf:boardOf,buildBoard:buildBoard,findItem:findItem,
 tierOfProfile:tierOfProfile,chanceFor:chanceFor,chanceOf:function(s,item){return bidInfo(s,item);},bidInfo:bidInfo,
 placeBid:placeBid,bid:placeBid,
 syncPressure:syncPressure,pressureOf:pressureOf,respond:respond,resolvePressure:respond,pickScapegoat:pickScapegoat,
 boardHtml:boardHtml,pressureHtml:pressureHtml,boardSummaryText:function(s){var st=ensureLb(s&&s.proxyPol);if(!st)return null;return boardSummaryText(s,st,ensureBoard(s,st));},
 dailyTick:dailyTick,injectCss:injectCss,h01:h01,
 _t:{pools:pools,lineActivesByTier:lineActivesByTier,titleOf:titleOf,targetNameOfInv:targetNameOfInv,corpCatOfId:corpCatOfId}
};
root.RW_LINE_BID=API;
try{wrapCore();}catch(eWrap){}
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('lineBidB284',68,function(s,d){try{return dailyTick(s,d);}catch(e2){return null;}});}catch(eReg){}
if(typeof document!=='undefined'){try{injectCss();}catch(eC){}}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
