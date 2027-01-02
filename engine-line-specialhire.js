/* [B280] 🤝 심복 하위 특채 초대 — 추천 특채(합법) · 비리 특채(낙하산)
 * 사용자 지시: "취업도 내 하위 심복을 취업에 초대시킬 수 있는 방법이 없나? 특채, 비리 특채?"
 *  - 독립 모듈(engine-line-specialhire.js) — engine-line-career.js 훅 3곳(배지·칩·패널) + index.html 스크립트 1줄만. engine-proxy-pol·B274·B277·B278 무수정.
 *  - 후원자(초대권자): 해당 기업·기관에 Lv.3 이상(부장·과장급↑)으로 재직 중인 같은 라인 상급 심복 또는 본체 유저(p.job).
 *      · Lv.4~5(사장·임원)일수록 성공률↑ · 비용 효율↑ (sponsorCostMult · chance)
 *      · 본체 p.job: 회사(companyId·rankTrackId) · 공기업·공단(실제 jobId) · 검찰(prosecution) · 외교부(외교직렬 공무원)
 *  - 후보: 후원자의 같은 라인 미취업 하위 심복(2~5차 우선 · 이미 재직·타 라인·본인·재취업 금지 기간 제외)
 *  - 🤝 추천 특채(합법): 소액 인사·추천비(물가연동) · 노출도 변화 0 · 상급자 Lv + 후보 능력(skill) 합격 확률(실패 가능) · 14일 쿨다운
 *      → 합격 시 Lv.1 신입 입사 (career.hireKind='referral' · career.sponsoredBy)
 *  - 🕵️ 비리 특채(낙하산): 공작비↑(물가연동) · 스펙 컷 우회 높은 성공률 · Lv.1 신입 또는 Lv.2 경력직 특채(후원자 직급 미만 조건) · Lv.5 절대 불가
 *      → 발동 즉시 pp.exposure 상승 + 적발 판정(노출도·경력직 비례)
 *      → 적발: 부정채용 파면(career=null) + 30일 재취업 금지 + 노출도 추가 상승 + pp.lc232.stats.scandals++ + 피드/뉴스 경고
 *      → 미적발 합격: career.hireKind='parachute' · 🪂 낙하산 배지
 *  - 돈 복사 0: 모든 비용은 p.cash 에서 차감(부족 시 실행 차단 — 차단 시 노출도·원장 변동 0) · 입사 보너스 없음.
 *  - 기존 pp.exposure · B221 비선 수사 시스템(노출도 100 도달 시 수사) 재사용 · B274 상납·B277 역방향 줄·B278 승계 그대로 동작.
 */
(function(root){'use strict';
var VERSION='b280-1.0.0'; /* [B282] 장악률 훅 연결(버전 문자열은 B280 회귀 보존) */
var DAY_MIN=1440;
var SPONSOR_MIN_LEVEL=3;        /* 후원자 최소 직급 — Lv.3 이상(부장·과장급↑) */
var MAX_SPEC_LEVEL=2;           /* 비리 특채 최대 Lv.2 경력직 특채 */
var ABSOLUTE_TOP_LEVEL=5;       /* Lv.5 최고직급 특채 절대 불가 */
var REF_CD_DAYS=14;             /* 추천 특채 쿨다운 14일 */
var REHIRE_BAN_DAYS=30;         /* 적발 시 30일 재취업 금지 */
var REF_BASE=2500000;           /* 추천 특채 인사·추천비 기본 (물가연동) */
var PARA_BASE=8000000;          /* 비리 특채 공작비 기본 (물가연동) */
var PARA_LV2_MULT=1.6;          /* Lv.2 경력직 특채 공작비 배수 */
var EXP_PARA_BASE=6;            /* 비리 특채 Lv.1 발동 즉시 노출도 상승 */
var EXP_PARA_PER_LEVEL=4;       /* Lv.2 경력직 추가 노출도 */
var EXP_DETECT_ADD=10;          /* 적발 시 추가 노출도 */
var DETECT_BASE=0.20;           /* 기본 적발률 */
var MAX_UI_CAND=6;              /* 접힘 섹션에 표시할 후보 최대 수 */
var DEPTH_COST=[1.00,1.35,1.75,2.20,2.80];

/* ─────────────────────────── 공용 헬퍼 (기존 모듈과 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function LC(){return root.RW_LINE_CAREER||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function priceOf(s,v){var sim=SIM();try{return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):String(Math.round(v||0));}catch(e){return String(Math.round(v||0));}}
function zHash(str){var sim=SIM();var f=(sim&&sim.zHash32)||INT().zHash;if(!f)return 2166136261;var h=0;try{h=f(String(str))>>>0;}catch(e){h=2166136261;}return h;}
function h01(str){return (zHash(str)%100000)/100000;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
/* [B305] 렌더 1회 범위 메모 헬퍼 */
function _pmGet(){try{return root.__RW_PANEL_MEMO__||null;}catch(e){return null;}}
function _koCmpB305(a,b){try{if(typeof Intl!=='undefined'&&Intl.Collator){if(!_koCmpB305._c)_koCmpB305._c=new Intl.Collator('ko');return _koCmpB305._c.compare(String(a),String(b));}}catch(e){}return String(a)<String(b)?-1:(String(a)>String(b)?1:0);}

function ledgerAdd(s,kind,label,amt,detail){var i=INT();try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail);else if(SIM().ledgerAdd)SIM().ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}

/* ─────────────────────────── 상태 (구세이브 호환) ─────────────────────────── */
function ensureSpc(pp){
 if(!pp||typeof pp!=='object')return null;
 if(!pp.lc280||typeof pp.lc280!=='object')pp.lc280={v:1,seq:0,stats:{}};
 var st=pp.lc280;
 if(typeof st.seq!=='number'||!isFinite(st.seq))st.seq=0;
 if(!st.stats||typeof st.stats!=='object')st.stats={};
 var ks=['referral','referralOk','referralFail','parachute','parachuteOk','parachuteFail','detected'];
 for(var i=0;i<ks.length;i++)if(typeof st.stats[ks[i]]!=='number'||!isFinite(st.stats[ks[i]]))st.stats[ks[i]]=0;
 return st;
}
function careerPP(pp){try{var lc=LC();return (lc&&lc._t&&lc._t.careerPP)?lc._t.careerPP(pp):null;}catch(e){return null;}}
function bumpHires(pp){var cc=careerPP(pp);if(cc&&cc.stats&&typeof cc.stats.hires==='number')cc.stats.hires++;}
function tracks(){var lc=LC();return (lc&&lc.TRACKS)||{};}
function depthOf(node){return (node&&node.depth)||1;}
function multOfDepth(d){return DEPTH_COST[clamp(d||1,1,5)-1];}
function rankNameAt(t,lv,entityId){if(!t||!t.steps)return '';/* [B302] corp 트랙은 업종별 직함(대표이사/CEO · 행장/대표 · 부행장/대표) */try{var lc=LC();if(lc&&lc.rankNameFor)return lc.rankNameFor(t.id,entityId,lv)||'';}catch(e){}return t.steps[clamp(lv,1,t.maxLevel||t.steps.length)-1]||'';}
function collectSubtree(pp,uid){try{var lc=LC();if(lc&&lc._t&&lc._t.collectSubtree)return lc._t.collectSubtree(pp,uid);}catch(e){}return [];}
function careerLabelOf(c){try{var lc=LC();if(lc&&lc.careerLabel)return lc.careerLabel(c)||'';}catch(e){}return '';}
function careerOf(node){try{var lc=LC();if(lc&&lc.careerOf)return lc.careerOf(node);}catch(e){}return null;}
/* [B281] 대상 기업·기관 정원(TO) 훅 — engine-line-headcount.js 단일 소스(없으면 무동작) */
function hcProbe(sp){sp=sp||{};var c={track:sp.track,entity:sp.entityId||null,level:1,hiredAt:0};
 if(sp.track==='corp'){c.corpId=sp.entityId||null;c.corpName=sp.entityName||null;c.corpKind='company';c.cat=sp.cat||null;c.ev=276;}
 else if(sp.track==='pubcorp'){c.corpId=sp.entityId||null;c.corpName=sp.entityName||null;c.corpKind='org';c.jobId=(sp.jobId!=null?sp.jobId:(sp.entityId||null));c.ev=276;}
 return c;}
function hcBlock(s,sp,level,uid){try{var HC=root.RW_LINE_HEADCOUNT;if(HC&&HC.blockReason)return HC.blockReason(s,hcProbe(sp),level,uid)||'';}catch(e){}return '';}
function hcLineHtml(s,sp){try{var HC=root.RW_LINE_HEADCOUNT;if(HC&&HC.lineFor)return HC.lineFor(s,hcProbe(sp),{});}catch(e){}return '';}
/* [B282] 장악률 보정 훅 — engine-line-control.js(없으면 보정 없음) · 실질 장악: 추천비 ×0.75·성공률 +15%p / 완전 장악: ×0.50·+30%p·비리 특채 적발 ×0.55 */
function ctrlMod(s,sp){try{var RC=root.RW_LINE_CONTROL;if(RC&&RC.referralMod){var m=RC.referralMod(s,sp&&sp.track,sp&&sp.entityId,(sp&&sp.cat)?{cat:sp.cat}:null);if(m)return m;}}catch(e){}return {stage:'none',costMult:1,chanceAdd:0,detectMult:1};}
function ctrlNoteHtml(s,sp){try{var RC=root.RW_LINE_CONTROL;if(RC&&RC.specialNoteHtml)return RC.specialNoteHtml(s,sp&&sp.track,sp&&sp.entityId,(sp&&sp.cat)?{cat:sp.cat}:null)||'';}catch(e){}return '';}

/* ─────────────────────────── 직급·비용·확률 ─────────────────────────── */
/* [B309] 후원자 직급 등급(0~2) — 구 5단계 Lv.3→0 · Lv.4→1 · Lv.5→2 를 새 사다리(기업 9 · 공공기관 8)에 비례 환산 */
function seniorityOf(sp){
 var lv=+((sp&&sp.level)||3);var t=tracks()[sp&&sp.track];
 if(t&&(t.id==='corp'||t.id==='pubcorp'))return clamp((lv-3)/((t.maxLevel||5)-3)*2,0,2);
 return Math.max(0,Math.min(3,lv-3));
}
/* Lv.4~5(사장·임원)일수록 비용 효율↑ — Lv.3 1.00 · Lv.4 0.85 · Lv.5 0.70 (새 사다리는 등급으로 환산) */
function sponsorCostMult(level){var d=clamp(Math.floor(+level||3)-3,0,2);return [1.00,0.85,0.70][d];}
function sponsorCostMultSp(sp){var d=clamp(seniorityOf(sp),0,2);return 1.00-0.15*d;}
function referralCost(s,sp,node){return priceOf(s,Math.round(REF_BASE*multOfDepth(depthOf(node))*sponsorCostMultSp(sp)*ctrlMod(s,sp).costMult));} /* [B282] 장악률 보정 — 실질 ×0.75 · 완전 ×0.50 */
function parachuteCost(s,sp,node,level){return priceOf(s,Math.round(PARA_BASE*multOfDepth(depthOf(node))*(level>=2?PARA_LV2_MULT:1)*sponsorCostMultSp(sp)));}
/* 합격 확률: 상급자 Lv + 후보 능력(skill) 반영 — 실패 가능 */
function referralChance(s,sp,node){
 var skill=clamp(+node.skill||0,0,100);
 var _cadd=ctrlMod(s,sp).chanceAdd;
 return clamp(0.40+0.12*seniorityOf(sp)+skill*0.004+_cadd,0.10,_cadd>0?0.98:0.95); /* [B282] 실질 +15%p · 완전 +30%p (장악 보정 없으면 기존 상한 0.95 그대로) */
}
/* 비리 특채: 스펙 컷 우회 높은 성공률 (경력직 Lv.2 는 조금 낮음) */
function parachuteChance(s,sp,node,level){
 var skill=clamp(+node.skill||0,0,100);
 return clamp(0.72+0.07*seniorityOf(sp)-(level>=2?0.12:0)+skill*0.001,0.30,0.97);
}
/* 적발률: 발동 직후 노출도가 높을수록 ↑ · 경력직 Lv.2 +5%p */
function detectChance(s,pp,sp,level){
 var e=clamp((pp&&pp.exposure)||0,0,100);
 return clamp((DETECT_BASE+e/400+(level>=2?0.05:0))*ctrlMod(s,sp).detectMult,0.05,0.85); /* [B282] 완전 장악 내부 결재라인 장악 — 적발률 ×0.55 */
}
/* 비리 특채 발동 즉시 노출도 상승분 — Lv.1 +6 · Lv.2 +10 · 후원자 Lv.4~5 +1~2 */
function paraExposureAdd(sp,level){
 return EXP_PARA_BASE+((level>=2)?EXP_PARA_PER_LEVEL:0)+Math.max(0,Math.min(2,seniorityOf(sp)));
}
/* 직급 인덱스 → 라인 커리어 Lv(1..maxLv) 비례 환산 (상단=최고직급 기준) */
function levelFromRank(rankIdx,topIdx,maxLv){
 rankIdx=Math.max(0,Math.floor(+rankIdx||0));topIdx=Math.max(0,Math.floor(+topIdx||0));
 maxLv=Math.max(1,Math.floor(+maxLv||5));
 if(topIdx<=0)return 1;
 if(rankIdx>topIdx)rankIdx=topIdx;
 return clamp(1+Math.round(rankIdx/topIdx*(maxLv-1)),1,maxLv);
}
function jobRanksOf(jobId){
 try{
  var L=root.RW_LIFE||null;if(!L||!L.JOB_MAP)return [];
  var j=L.JOB_MAP[jobId];if(!j)return [];
  if(j.ranks&&j.ranks.length)return j.ranks;
  if(j.ladder&&L.PUBLIC_LADDERS&&L.PUBLIC_LADDERS[j.ladder])return L.PUBLIC_LADDERS[j.ladder].ranks||[];
 }catch(e){}
 return [];
}

/* ─────────────────────────── 후원자(초대권자) 자격 ─────────────────────────── */
/* 같은 라인 상급 심복 — 해당 기업·기관에 Lv.3 이상 재직 중 */
function nodeSponsor(s,pp,uid){
 try{
  if(!pp||!pp.nodes)return {ok:false,reason:'내 라인이 없습니다'};
  var n=pp.nodes[uid];if(!n)return {ok:false,reason:'라인 노드를 찾을 수 없습니다'};
  var c=careerOf(n);
  if(!c)return {ok:false,reason:n.name+'은(는) 미취업 — 후원자는 해당 기업·기관에 재직 중인 상급 심복만 가능'};
  var ts=tracks();var t=ts[c.track];if(!t)return {ok:false,reason:'알 수 없는 취업 트랙입니다'};
  var lv=Math.floor(+c.level||1);
  if(lv<SPONSOR_MIN_LEVEL)return {ok:false,reason:n.name+' '+careerLabelOf(c)+' — 후원자는 Lv.'+SPONSOR_MIN_LEVEL+' 이상(부장·과장급↑)만 가능'};
  var ref=null;try{var lc=LC();if(lc&&lc.entityRef)ref=lc.entityRef(c)||null;}catch(eR){}
  var entName=(ref&&ref.name)?ref.name:(t.org||t.name);
  var lab=careerLabelOf(c);
  return {ok:true,kind:'node',uid:n.uid,name:n.name,depth:depthOf(n),level:lv,track:t.id,entityId:ref?ref.id:null,entityName:entName,cat:ref?ref.cat:null,kindOf:ref?ref.kind:null,jobId:(ref&&ref.jobId!=null)?ref.jobId:null,
   key:'n:'+n.uid,rankName:rankNameAt(t,lv,(ref&&ref.id)||null),label:lab||((t.icon||'')+' '+entName+' Lv.'+lv)};
 }catch(e){return {ok:false,reason:'후원자 확인 오류'};}
}
/* 본체 유저(p.job) — 해당 기업·기관에 Lv.3 이상 상당 직급 재직 중 */
function playerSponsor(s){
 try{
  var p=s&&s.player;if(!p)return {ok:false,reason:'진행 중인 생명이 없습니다'};
  var j=p.job;if(!j)return {ok:false,reason:'본체가 재직 중이 아닙니다 — 본체가 해당 기업·기관에 Lv.3 이상으로 재직 중이어야 합니다'};
  var ts=tracks();
  if(j.companyId){
   var co=null;try{co=(SIM()&&SIM().companyOf)?SIM().companyOf(s,j.companyId):null;}catch(eCo){}
   if(!co)return {ok:false,reason:'본체 재직 기업 정보를 찾을 수 없습니다'};
   var rt=null;try{var L0=root.RW_LIFE;var rts=(L0&&L0.COMPANY_RANK_TRACKS)||{};rt=rts[j.rankTrackId||co.rankTrackId]||rts.standard||null;}catch(eRt){}
   var ranks=(rt&&rt.ranks)||[];
   var topIdx=(co.ceoRankIdx!=null?co.ceoRankIdx:(ranks.length?ranks.length-1:0));
   var lv=levelFromRank(j.rankIdx||0,topIdx,(ts.corp&&ts.corp.maxLevel)||9);
   try{var _hcT0=root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT._t;if(_hcT0&&_hcT0.corpSeatLevel&&ranks.length){var _cl=_hcT0.corpSeatLevel(j.rankIdx||0,ranks,(ts.corp&&ts.corp.maxLevel)||9);if(_cl)lv=_cl;}}catch(eHcLvC){} /* [B309] 본체 기업 직급명 → 9단계 좌석 매핑(상무·전무·부사장·사장) */
   if(lv<SPONSOR_MIN_LEVEL)return {ok:false,reason:'본체 직급이 Lv.'+lv+' — 후원자는 Lv.'+SPONSOR_MIN_LEVEL+' 이상(부장·과장급↑)만 가능'};
   var cat=null;try{var lc=LC();var cats=(lc&&lc.CORP_ENTS)||[];for(var i=0;i<cats.length&&!cat;i++){var pl=cats[i].pool||[];for(var k=0;k<pl.length;k++)if(pl[k].id===co.id){cat=cats[i].id;break;}}}catch(eCat){}
   var rk=(ranks[j.rankIdx]&&ranks[j.rankIdx].name)||('Lv.'+lv);
   return {ok:true,kind:'player',uid:'me',name:(p.name||'본체'),depth:0,level:lv,track:'corp',entityId:co.id,entityName:co.name,cat:cat,kindOf:'company',jobId:null,key:'p',rankName:rk,
    label:'🏢 '+co.name+' '+rk+' Lv.'+lv};
  }
  var org=null;try{var lc2=LC();if(lc2&&lc2.pubOrgOf)org=lc2.pubOrgOf(j.id,true)||null;}catch(eOrg){}
  if(org){
   var ranks2=jobRanksOf(j.id);
   var lv2=null;/* [B286] 공공기관 본체 직급 → TO 좌석과 같은 명칭 기준 매핑(HC.pubSeatLevel) — 후원자 Lv가 TO 좌석과 일치 */
   try{var _hcT=root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT._t;if(_hcT&&_hcT.pubSeatLevel&&ranks2.length)lv2=_hcT.pubSeatLevel(j.rankIdx||0,ranks2,(ts.pubcorp&&ts.pubcorp.maxLevel)||8);}catch(eHcLv286){}
   if(lv2==null)lv2=levelFromRank(j.rankIdx||0,ranks2.length?ranks2.length-1:0,(ts.pubcorp&&ts.pubcorp.maxLevel)||8);
   if(lv2<SPONSOR_MIN_LEVEL)return {ok:false,reason:'본체 직급이 Lv.'+lv2+' — 후원자는 Lv.'+SPONSOR_MIN_LEVEL+' 이상(부장·과장급↑)만 가능'};
   var jid=(org.jobId!=null?org.jobId:(org.ext?null:org.id));
   var rk2=(ranks2[j.rankIdx]&&ranks2[j.rankIdx].name)||('Lv.'+lv2);
   return {ok:true,kind:'player',uid:'me',name:(p.name||'본체'),depth:0,level:lv2,track:'pubcorp',entityId:org.id,entityName:org.name,cat:null,kindOf:'org',jobId:jid,key:'p',rankName:rk2,
    label:'🏢 '+org.name+' '+rk2+' Lv.'+lv2};
  }
  if(j.id==='prosecution'){
   var ranks3=jobRanksOf('prosecution');
   var lv3=levelFromRank(j.rankIdx||0,ranks3.length?ranks3.length-1:0,(ts.legal&&ts.legal.maxLevel)||7);
   if(lv3<SPONSOR_MIN_LEVEL)return {ok:false,reason:'본체 직급이 Lv.'+lv3+' — 후원자는 Lv.'+SPONSOR_MIN_LEVEL+' 이상만 가능'};
   var rk3=(ranks3[j.rankIdx]&&ranks3[j.rankIdx].name)||('Lv.'+lv3);
   return {ok:true,kind:'player',uid:'me',name:(p.name||'본체'),depth:0,level:lv3,track:'legal',entityId:null,entityName:'검찰',cat:null,kindOf:null,jobId:null,key:'p',rankName:rk3,
    label:'⚖️ '+rk3+' Lv.'+lv3};
  }
  if(j.id==='civil'&&(j.series==='foreign'||j.seriesId==='foreign')){
   var ranks4=jobRanksOf('civil');
   var lv4=levelFromRank(j.rankIdx||0,ranks4.length?ranks4.length-1:0,(ts.diplo&&ts.diplo.maxLevel)||8);
   if(lv4<SPONSOR_MIN_LEVEL)return {ok:false,reason:'본체 직급이 Lv.'+lv4+' — 후원자는 Lv.'+SPONSOR_MIN_LEVEL+' 이상만 가능'};
   var rk4=(ranks4[j.rankIdx]&&ranks4[j.rankIdx].name)||('Lv.'+lv4);
   return {ok:true,kind:'player',uid:'me',name:(p.name||'본체'),depth:0,level:lv4,track:'diplo',entityId:null,entityName:'외교부',cat:null,kindOf:null,jobId:null,key:'p',rankName:rk4,
    label:'🌐 외교부 '+rk4+' Lv.'+lv4};
  }
  return {ok:false,reason:'본체 직업이 특채 후원 대상 기업·기관(Lv.'+SPONSOR_MIN_LEVEL+'↑)과 연결되지 않습니다'};
 }catch(e){return {ok:false,reason:'본체 후원 자격 확인 오류'};}
}

/* ─────────────────────────── 후보 자격 ─────────────────────────── */
function refCooldownDays(node,now){return Math.max(0,Math.ceil(((node&&node.lspRefCd)||0)-(now||0))/DAY_MIN);}
/* kind: 'referral' | 'parachute' | null(목록용 — 쿨다운만 제외) */
function candBlockReason(s,pp,sp,node,kind){
 var now=(s&&s.clock)||0;
 if(!node)return '라인 노드를 찾을 수 없습니다';
 if(sp.kind==='node'&&node.uid===sp.uid)return '후원자 본인은 초대 대상이 아닙니다';
 var c=careerOf(node);
 if(c)return node.name+'은(는) 이미 재직 중 ('+careerLabelOf(c)+' Lv.'+(c.level||1)+')';
 if(sp.kind==='node'){
  var submap=_lspSubtreeMap(pp,sp.uid);
  if(!submap[node.uid])return '같은 라인 하위 심복만 초대할 수 있습니다 (후원자 '+sp.name+'의 하위가 아님)';
  if(depthOf(node)<2)return '하위 심복(2차~5차)만 초대할 수 있습니다';
 }
 if(node.careerRehireAt&&now<(node.careerRehireAt||0))return '재취업 금지 기간 D-'+Math.max(0,Math.ceil(((node.careerRehireAt||0)-now)/DAY_MIN))+'일 — 부정채용·부정청탁 파면 후 '+REHIRE_BAN_DAYS+'일';
 if(kind==='referral'&&(node.lspRefCd||0)>now)return '추천 특채 쿨다운 D-'+refCooldownDays(node,now)+'일';
 return '';
}
function _lspSubtree(pp,uid){
 var m=_pmGet();if(m&&uid){var k='lsp.sub|'+uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=collectSubtree(pp,uid);}
 return collectSubtree(pp,uid);
}
function _lspSubtreeMap(pp,uid){
 var m=_pmGet();if(m&&uid){var k='lsp.submap|'+uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];var a=collectSubtree(pp,uid),o={};for(var i=0;i<a.length;i++)o[a[i]]=1;return m[k]=o;}
 var a0=collectSubtree(pp,uid),o0={};for(var j=0;j<a0.length;j++)o0[a0[j]]=1;return o0;
}
function listCandidates0(s,pp,sp,kind){
 var out=[];if(!pp||!pp.nodes||!sp||!sp.ok)return out;
 for(var uid in pp.nodes){
  var n=pp.nodes[uid];if(!n)continue;
  if(n.career)continue; /* [B305] 재직 중 노드는 어차피 차단 — 후보 문자열(직위 라벨) 생성 없이 즉시 제외 */
  if(candBlockReason(s,pp,sp,n,kind||null))continue;
  out.push(n);
 }
 out.sort(function(a,b){
  var da=depthOf(a),db=depthOf(b);
  var pa=(da>=2?0:1),pb=(db>=2?0:1);   /* 2~5차 우선(1차는 뒤로) */
  return (pa-pb)||(da-db)||((+b.skill||0)-(+a.skill||0))||_koCmpB305(a.name,b.name)||_koCmpB305(a.uid,b.uid);
 });
 return out;
}

/* [B305] 렌더 1회 메모 — 같은 후원자의 특채 후보 목록을 노드마다 다시 만들지 않는다 */
function listCandidates(s,pp,sp,kind){var m=_pmGet();if(m&&sp){var k='lsp.lc|'+(sp.kind||'')+'|'+(sp.uid||'')+'|'+(sp.track||'')+'|'+(sp.entity||'')+'|'+(kind||'');if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=listCandidates0(s,pp,sp,kind);}return listCandidates0(s,pp,sp,kind);}

/* ─────────────────────────── 입사 처리 ─────────────────────────── */
function mkCareer(sp,node,level,now,hireKind){
 var ts=tracks();var t=ts[sp.track];
 var c={track:sp.track,entity:null,level:level,hiredAt:now,since:now,lastSupportAt:0,lastLobbyAt:0,lobbyCount:0,riskyCount:0,scandals:0,attempts:0,perf:0,uid:node.uid,hireKind:hireKind,post:'',v309:309,
  sponsoredBy:{kind:sp.kind,uid:sp.uid,name:sp.name,level:sp.level},sponsoredAt:now};
 if(t&&t.entities){
  if(t.id==='corp'){
   c.entity=(sp.cat||sp.entityId||null);c.cat=sp.cat||null;
   c.corpId=sp.entityId||null;c.corpName=sp.entityName||null;c.corpKind='company';c.jobId=null;c.ev=276;
  }else if(t.id==='pubcorp'){
   c.entity=sp.entityId||null;c.cat=null;
   c.corpId=sp.entityId||null;c.corpName=sp.entityName||null;c.corpKind='org';
   c.jobId=(sp.jobId!=null?sp.jobId:(sp.entityId||null));c.ev=276;
  }else{
   c.entity=sp.entityId||null;
  }
 }
 return c;
}

/* 특채 실행 — opts { sponsor:'node'|'player', sponsorUid, uid, kind:'referral'|'parachute', level:1|2 } */
function specialHire(s,opts){
 opts=opts||{};
 var pp=null;try{pp=(root.RW_PROXY_POL&&root.RW_PROXY_POL.ensure)?root.RW_PROXY_POL.ensure(s):(s&&s.proxyPol);}catch(eP){pp=s&&s.proxyPol;}
 if(!pp||!pp.nodes)return fail('세이브 상태가 없습니다');
 var p=s&&s.player;if(!p)return fail('진행 중인 생명이 없습니다');
 var st=ensureSpc(pp);
 var kind=(opts.kind==='parachute')?'parachute':'referral';
 var sp=null;
 if(opts.sponsor==='player'||(opts.sponsorUid&&opts.sponsorUid==='me'))sp=playerSponsor(s);
 else if(opts.sponsorUid)sp=nodeSponsor(s,pp,opts.sponsorUid);
 else sp=playerSponsor(s);
 if(!sp||!sp.ok)return fail((sp&&sp.reason)||'후원자 자격이 없습니다');
 var node=pp.nodes[opts.uid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var ts=tracks();var t=ts[sp.track];if(!t)return fail('알 수 없는 취업 트랙입니다');
 var level=1;
 if(kind==='parachute'){
  level=Math.floor(+opts.level||1);if(level<1)level=1;
  if(level>MAX_SPEC_LEVEL)return fail('비리 특채는 Lv.1 신입·Lv.'+MAX_SPEC_LEVEL+' 경력직까지만 — 최고직급 특채는 불가합니다');
  if(level>=((t.maxLevel||5)))return fail('최고직급 자리는 특채로 채울 수 없습니다'); /* [B309] 최고직급 = 트랙 maxLevel(기업 9 · 공공기관 8) */
  if(level>=(sp.level||1))return fail('비리 특채 Lv.'+level+'은(는) 후원자 직급(Lv.'+sp.level+') 미만일 때만 가능합니다');
 }
 var block=candBlockReason(s,pp,sp,node,kind);
 if(block)return fail('🚫 '+block);
 var _hc=hcBlock(s,sp,level,node.uid); /* [B281] 목표 직급 정원(TO) 마감 — 비용 차감 전 차단(추천·비리 공통) */
 if(_hc){try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.bumpStat){root.RW_LINE_HEADCOUNT.bumpStat(pp,'specialBlocks',1);root.RW_LINE_HEADCOUNT.bumpStat(pp,'blocked',1);}}catch(eHb){}return fail('🚫 '+_hc);}
 var now=s.clock||0;
 var cost=(kind==='referral')?referralCost(s,sp,node):parachuteCost(s,sp,node,level);
 var _cm=ctrlMod(s,sp); /* [B282] 장악률 단계 — 메시지·반환에 반영 */
 var _ctlTag=(_cm.stage==='full')?' · 👑 완전 장악 — 추천비 −50%·성공률 +30%p':((_cm.stage==='substantial')?' · 🔑 실질 장악 — 추천비 −25%·성공률 +15%p':'');
 if((p.cash||0)<cost)return fail('자금 부족 — 필요 '+fmtWon(cost)+' (보유 '+fmtWon(p.cash||0)+')');
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 var tName=t.name;
 if(kind==='referral'){
  ledgerAdd(s,'정치','심복 추천 특채 — '+node.name+' ('+tName+' '+t.steps[0]+')',-cost,[{k:'정치',t:'추천 특채 인사·추천비 · '+depthOf(node)+'차 '+node.name+' → '+sp.entityName+' '+t.steps[0]+' Lv.1 (후원 '+sp.name+' Lv.'+sp.level+')',a:-cost}]);
 }else{
  ledgerAdd(s,'정치','심복 비리 특채 — '+node.name+' ('+tName+' '+t.steps[Math.min(level,t.steps.length)-1]+' Lv.'+level+')',-cost,[{k:'정치',t:'비리 특채 공작비 · '+depthOf(node)+'차 '+node.name+' → '+sp.entityName+' Lv.'+level+' (후원 '+sp.name+' Lv.'+sp.level+')',a:-cost}]);
 }
 st.seq++;
 var base=sp.key+'|'+node.uid+'|'+level+'|'+st.seq;

 if(kind==='referral'){
  var chance=referralChance(s,sp,node);
  var roll=h01('b280|ref|'+base);
  node.lastLspTryAt=now;node.lspRefCd=now+REF_CD_DAYS*DAY_MIN;
  if(roll>=chance){
   st.stats.referral++;st.stats.referralFail++;
   var msgR='📄 추천 특채 불합격 — '+depthOf(node)+'차 '+node.name+' · '+sp.entityName+' (합격률 '+Math.round(chance*100)+'% · 추천비 '+fmtWon(cost)+' 소진 · 노출도 변화 0 · '+REF_CD_DAYS+'일 쿨다운)'+_ctlTag;
   pushFeed(s,msgR,'warn');
   return ok({hired:false,kind:'referral',cost:cost,chance:chance,roll:roll,level:1,exposureAdded:0,exposure:pp.exposure||0,cash:p.cash,cooldownUntil:node.lspRefCd,controlStage:_cm.stage,costMult:_cm.costMult,chanceAdd:_cm.chanceAdd,msg:msgR});
  }
  var c1=mkCareer(sp,node,1,now,'referral');
  node.career=c1;node.careerFiredAt=0;node.careerRehireAt=0;node.careerResignedAt=0;
  bumpHires(pp);
  st.stats.referral++;st.stats.referralOk++;
  var lab1=careerLabelOf(c1);
  var msgS1='🤝 추천 특채 합격 — '+depthOf(node)+'차 '+node.name+' → '+lab1+' (추천비 '+fmtWon(cost)+' · 합격률 '+Math.round(chance*100)+'% · 노출도 변화 0 · 후원 '+sp.label+')'+_ctlTag;
  pushFeed(s,msgS1,'good');
  return ok({hired:true,kind:'referral',hireKind:'referral',cost:cost,chance:chance,roll:roll,level:1,track:sp.track,entityId:sp.entityId,entityName:sp.entityName,careerLabel:lab1,career:(LC()&&LC().careerView)?LC().careerView(s,node):null,exposureAdded:0,exposure:pp.exposure||0,cash:p.cash,sponsor:{kind:sp.kind,uid:sp.uid,name:sp.name,level:sp.level},controlStage:_cm.stage,costMult:_cm.costMult,chanceAdd:_cm.chanceAdd,msg:msgS1});
 }

 /* 🕵️ 비리 특채(낙하산) — 발동 즉시 노출도 상승 + 적발 판정 */
 var expAdd=paraExposureAdd(sp,level);
 var expBefore=pp.exposure||0;
 pp.exposure=clamp(r1(expBefore+expAdd),0,100);
 var dChance=detectChance(s,pp,sp,level);
 var sChance=parachuteChance(s,sp,node,level);
 var dRoll=h01('b280|det|'+base);
 var sRoll=h01('b280|par|'+base);
 node.lastLspTryAt=now;
 st.stats.parachute++;
 if(dRoll<dChance){
  var expMore=EXP_DETECT_ADD;
  pp.exposure=clamp(r1((pp.exposure||0)+expMore),0,100);
  var cc=careerPP(pp);if(cc&&cc.stats&&typeof cc.stats.scandals==='number')cc.stats.scandals++;
  node.career=null;node.careerFiredAt=now;node.careerRehireAt=now+REHIRE_BAN_DAYS*DAY_MIN;node.lspDetectedAt=now;
  st.stats.detected++;
  var msgD='🚨 비리 특채(낙하산) 적발 — '+depthOf(node)+'차 '+node.name+' 부정채용 파면! ('+sp.entityName+' '+(level>=2?'Lv.2 경력직':'Lv.1 신입')+' · 적발률 '+Math.round(dChance*100)+'%) · 노출도 +'+(expAdd+expMore)+' → '+pp.exposure+' · '+REHIRE_BAN_DAYS+'일 재취업 금지';
  pushFeed(s,msgD,'bad');
  pushNews(s,{tag:'[속보]',cat:'politics',headline:'부정채용(낙하산) 적발 — 내 라인 '+node.name+' 파면',body:node.name+'이(가) '+sp.entityName+'에 '+(level>=2?'Lv.2 경력직':'Lv.1 신입')+' 비리 특채(낙하산)로 들어가려다 적발돼 파면됐다. 비선 라인 노출도가 '+pp.exposure+'까지 올랐다.',kind:'bad'});
  return ok({hired:false,detected:true,fired:true,kind:'parachute',hireKind:'parachute',level:level,cost:cost,chance:sChance,roll:sRoll,detectChance:dChance,detectRoll:dRoll,exposureAdded:(expAdd+expMore),exposure:pp.exposure,cash:p.cash,rehireAt:node.careerRehireAt,scandals:(cc&&cc.stats)?cc.stats.scandals:null,controlStage:_cm.stage,detectMult:_cm.detectMult,msg:msgD});
 }
 if(sRoll>=sChance){
  st.stats.parachuteFail++;
  var msgF='📉 비리 특채(낙하산) 무산 — '+depthOf(node)+'차 '+node.name+' → '+sp.entityName+' (성공률 '+Math.round(sChance*100)+'% · 적발은 면함 · 공작비 '+fmtWon(cost)+' 소진 · 노출도 +'+expAdd+' → '+pp.exposure+')';
  pushFeed(s,msgF,'warn');
  return ok({hired:false,detected:false,kind:'parachute',level:level,cost:cost,chance:sChance,roll:sRoll,detectChance:dChance,detectRoll:dRoll,exposureAdded:expAdd,exposure:pp.exposure,cash:p.cash,controlStage:_cm.stage,detectMult:_cm.detectMult,msg:msgF});
 }
 var c2=mkCareer(sp,node,level,now,'parachute');
 node.career=c2;node.careerFiredAt=0;node.careerRehireAt=0;node.careerResignedAt=0;
 bumpHires(pp);
 st.stats.parachuteOk++;
 var lab2=careerLabelOf(c2);
 var msgS2='🪂 비리 특채(낙하산) 성공 — '+depthOf(node)+'차 '+node.name+' → '+lab2+' (공작비 '+fmtWon(cost)+' · 성공률 '+Math.round(sChance*100)+'% · 적발 면함 · 노출도 +'+expAdd+' → '+pp.exposure+')'+((_cm.stage==='full')?' · 👑 완전 장악 — 적발률 ×0.55':'');
 pushFeed(s,msgS2,'good');
 return ok({hired:true,detected:false,kind:'parachute',hireKind:'parachute',level:level,cost:cost,chance:sChance,roll:sRoll,detectChance:dChance,detectRoll:dRoll,exposureAdded:expAdd,exposure:pp.exposure,track:sp.track,entityId:sp.entityId,entityName:sp.entityName,careerLabel:lab2,career:(LC()&&LC().careerView)?LC().careerView(s,node):null,cash:p.cash,sponsor:{kind:sp.kind,uid:sp.uid,name:sp.name,level:sp.level},controlStage:_cm.stage,detectMult:_cm.detectMult,msg:msgS2});
}

/* ─────────────────────────── UI (360px 넘침·잘림 0) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('lsp280-css'))return;
  var st=document.createElement('style');st.id='lsp280-css';
  st.textContent='.px-card .lsp-pick{display:inline-block;max-width:100%;vertical-align:top}'+
   '.px-card .lsp-pick>summary{list-style:none;cursor:pointer}'+
   '.px-card .lsp-pick>summary::-webkit-details-marker{display:none}'+
   '.px-card .lsp-pick[open]{width:100%}'+
   '.px-card .lsp-body{display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;margin-top:3px;padding:4px 6px;border:1px dashed var(--fill,#2a2f3a);border-radius:8px;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lsp-note{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin-top:2px}'+
   '.px-card .lsp-sub{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lsp-cand{border-top:1px dashed var(--fill,#2a2f3a);margin-top:4px;padding-top:4px;min-width:0}'+
   '.px-card .lsp-t{font-size:11px;font-weight:800;line-height:1.35;overflow-wrap:anywhere}'+
   '.px-card .lsp-opts{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;width:100%;min-width:0}'+
   '.px-card .lsp-opts .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:4px 7px;font-size:11px;text-align:left;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lsp-opts .chip.px-danger{color:#ff8a8a;border-color:#7a3030}'+
   '.px-card .lsp-sec{display:block;width:100%;max-width:100%;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:5px 7px;margin:5px 0 6px;font-size:11px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lsp-sec>summary{list-style:none;cursor:pointer}'+
   '.px-card .lsp-sec>summary::-webkit-details-marker{display:none}'+
   '.px-card .lsp-sum{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-weight:800;font-size:11.5px;min-width:0;overflow-wrap:anywhere}';
  document.head.appendChild(st);
 }catch(e){}
}
function badgeHtml(s,node){
 try{
  var c=node&&node.career;if(!c||c.hireKind!=='parachute')return '';
  return ' <span class="tag warn lc-chip-badge" data-lsp-badge="1">🪂 낙하산</span>';
 }catch(e){return '';}
}
function candRowHtml(s,sp,node,now){
 var uid=esc(node.uid);
 var sup=(sp.kind==='node')?'node':'player';
 var suid=(sp.kind==='node')?esc(sp.uid):'';
 var skill=Math.round(clamp(+node.skill||0,0,100));
 var h='<div class="lsp-cand" data-lsp-cand="'+uid+'">';
 h+='<div class="lsp-t">'+depthOf(node)+'차 '+esc(node.name)+' · 능력 '+skill+' · 미취업</div>';
 h+='<div class="lsp-opts">';
 var rcDays=refCooldownDays(node,now);
 var rcost=referralCost(s,sp,node),rch=referralChance(s,sp,node);
 var hcFull1='',hcFull2='';try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.blockReason){hcFull1=root.RW_LINE_HEADCOUNT.blockReason(s,hcProbe(sp),1,node.uid)||'';hcFull2=root.RW_LINE_HEADCOUNT.blockReason(s,hcProbe(sp),2,node.uid)||'';}}catch(eHcF){}
 if(rcDays>0){
  h+='<button type="button" class="chip sm" disabled data-lsp-cd="1" title="'+esc('추천 특채 쿨다운 D-'+rcDays+'일')+'">🤝 추천 특채 쿨다운 D-'+rcDays+'</button>';
 }else if(hcFull1){
  h+='<button type="button" class="chip sm" disabled data-lsp-full="1" data-lsp-full-lv="1" title="'+esc('정원 마감 — '+hcFull1)+'">🤝 추천 특채 · 🚫 '+esc(hcFull1)+'</button>'; /* [B281] Lv.1 정원 마감 */
 }else{
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lspHire" data-sponsor="'+sup+'" data-suid="'+suid+'" data-uid="'+uid+'" data-kind="referral" data-level="1" title="'+esc('추천 특채(합법) · 추천비 '+fmtWon(rcost)+' · 합격률 '+Math.round(rch*100)+'% · 노출도 변화 0 · 불합격 시 '+REF_CD_DAYS+'일 쿨다운 · 합격 시 Lv.1 신입 입사')+'">🤝 추천 특채 · '+esc(fmtWon(rcost))+' · '+Math.round(rch*100)+'% · 노출 0</button>';
 }
 for(var lv=1;lv<=MAX_SPEC_LEVEL;lv++){
  if(lv>=(sp.level||1)||lv>=ABSOLUTE_TOP_LEVEL)continue;
  var pcost=parachuteCost(s,sp,node,lv),pch=parachuteChance(s,sp,node,lv),pexp=paraExposureAdd(sp,lv);
  var _hf=(lv===1?hcFull1:hcFull2);
  if(_hf){h+='<button type="button" class="chip sm" disabled data-lsp-full="1" data-lsp-full-lv="'+lv+'" title="'+esc('정원 마감 — '+_hf)+'">🕵️ 비리 특채 Lv.'+lv+' · 🚫 '+esc(_hf)+'</button>';continue;} /* [B281] 목표 직급 정원 마감 */
  var lbl='🕵️ 비리 특채 '+(lv>=2?('Lv.'+lv+' 경력직'):('Lv.'+lv+' 신입'))+' · '+fmtWon(pcost)+' · '+Math.round(pch*100)+'% · 노출 +'+pexp;
  h+='<button type="button" class="chip sm px-danger" data-a="pxAct" data-k="lspHire" data-sponsor="'+sup+'" data-suid="'+suid+'" data-uid="'+uid+'" data-kind="parachute" data-level="'+lv+'" title="'+esc('비리 특채(낙하산) · 공작비 '+fmtWon(pcost)+' · 성공률 '+Math.round(pch*100)+'% · 발동 즉시 노출도 +'+pexp+' · 적발 시 파면 + '+REHIRE_BAN_DAYS+'일 재취업 금지 + 노출도 +'+EXP_DETECT_ADD+' 추가 · Lv.'+ABSOLUTE_TOP_LEVEL+' 불가')+'">'+esc(lbl)+'</button>';
 }
 h+='</div>';
 h+='<div class="lsp-sub">비리 특채: 발동 즉시 노출도↑ → 적발 판정(적발 시 파면 + '+REHIRE_BAN_DAYS+'일 재취업 금지 + 노출도 +'+EXP_DETECT_ADD+' 추가) · Lv.'+ABSOLUTE_TOP_LEVEL+' 최고직급 불가</div>';
 h+='</div>';
 return h;
}
/* 상급 심복(재직 Lv.3↑) 노드 상세 카드의 접힘 섹션 — 같은 라인 미취업 하위 심복 후보 */
function nodeChipsHtml(s,pp,node){
 try{
  if(!pp||!node)return '';
  var sp=nodeSponsor(s,pp,node.uid);if(!sp||!sp.ok)return '';
  var cands=listCandidates(s,pp,sp,null);if(!cands.length)return '';
  injectCss();
  var now=(s&&s.clock)||0;
  var h='<details class="lsp-pick" data-lsp-pick="'+esc(node.uid)+'"><summary class="chip sm">🤝 하위 특채 초대 ('+cands.length+')</summary><div class="lsp-body">';
  h+='<div class="lsp-note">'+esc(sp.label)+' — 같은 라인 미취업 하위 심복을 '+esc(sp.entityName)+'에 특채로 초대합니다</div>';
  h+='<div class="lsp-note">🤝 추천 특채(합법): 추천비 소액 · 노출도 0 · 불합격 가능('+REF_CD_DAYS+'일 쿨다운) → Lv.1 신입 · 🕵️ 비리 특채(낙하산): 공작비↑ · 발동 즉시 노출도↑ · 적발 시 파면+'+REHIRE_BAN_DAYS+'일 재취업 금지+노출 +'+EXP_DETECT_ADD+' 추가 · 최대 Lv.'+MAX_SPEC_LEVEL+' 경력직(Lv.'+ABSOLUTE_TOP_LEVEL+' 불가)</div>';
  h+=hcLineHtml(s,sp); /* [B281] 특채 목적지 기관·기업 직급별 정원(TO) */
  h+=ctrlNoteHtml(s,sp); /* [B282] 장악률 할인·보너스 표기 */
  for(var i=0;i<cands.length&&i<MAX_UI_CAND;i++)h+=candRowHtml(s,sp,cands[i],now);
  if(cands.length>MAX_UI_CAND)h+='<div class="lsp-note">외 '+(cands.length-MAX_UI_CAND)+'명 — 차수·능력 순 상위 '+MAX_UI_CAND+'명만 표시</div>';
  h+='</div></details>';
  return h;
 }catch(e){return '';}
}
/* 본체 유저(p.job)가 Lv.3↑ 재직 중일 때 #px219-card 상단 접힘 섹션 */
function panelHtml(s){
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return '';
  var sp=playerSponsor(s);if(!sp||!sp.ok)return '';
  var st=ensureSpc(pp);
  var cands=listCandidates(s,pp,sp,null);
  injectCss();
  var now=(s&&s.clock)||0;
  var h='<details class="lsp-sec" data-lsp-sec="1" id="lsp280-sec"><summary class="lsp-sum"><span>🤝 본체 특채 초대</span><span class="tag good">'+esc(sp.label)+'</span><span class="tag" data-lsp-cand-n="'+cands.length+'">후보 '+cands.length+'</span><span class="tag" data-lsp-stats="1">추천 '+st.stats.referralOk+' · 낙하산 '+st.stats.parachuteOk+' · 적발 '+st.stats.detected+'</span></summary><div class="lsp-body">';
  h+='<div class="lsp-note">본체가 재직 중인 '+esc(sp.entityName)+'에 내 라인 미취업 하위 심복(2~5차 우선)을 특채로 초대합니다 — 🤝 추천 특채(합법 · 노출 0 · '+REF_CD_DAYS+'일 쿨다운) · 🕵️ 비리 특채(낙하산 · 최대 Lv.'+MAX_SPEC_LEVEL+' 경력직 · 발동 즉시 노출도↑ · 적발 시 파면+'+REHIRE_BAN_DAYS+'일 재취업 금지)</div>';
  h+=hcLineHtml(s,sp); /* [B281] 특채 목적지 기관·기업 직급별 정원(TO) */
  h+=ctrlNoteHtml(s,sp); /* [B282] 장악률 할인·보너스 표기 */
  if(!cands.length)h+='<div class="lsp-sub">초대할 미취업 라인 심복이 없습니다 — 하위 심복을 영입하면 목록에 표시됩니다.</div>';
  for(var i=0;i<cands.length&&i<MAX_UI_CAND;i++)h+=candRowHtml(s,sp,cands[i],now);
  if(cands.length>MAX_UI_CAND)h+='<div class="lsp-note">외 '+(cands.length-MAX_UI_CAND)+'명 — 차수·능력 순 상위 '+MAX_UI_CAND+'명만 표시</div>';
  h+='</div></details>';
  return h;
 }catch(e){return '';}
}

/* ─────────────────────────── 액션 · 래핑 · 일일 틱 ─────────────────────────── */
function actHandle(s,d){
 var kind=(d.kind==='parachute')?'parachute':'referral';
 return specialHire(s,{sponsor:(d.sponsor==='player'||!d.suid)?'player':'node',sponsorUid:d.suid||'',uid:d.uid||'',kind:kind,level:d.level?+d.level:1});
}
function wrapCore(){
 var CORE=root.RW_PROXY_POL;if(!CORE||CORE.__b280)return;
 try{Object.defineProperty(CORE,'__b280',{value:true,enumerable:false});}catch(e){CORE.__b280=true;}
 var origAct=CORE.act;
 if(typeof origAct==='function'){
  CORE.act=function(a,el){
   if(a==='pxAct'&&el){
    var d=(el&&el.dataset)||{};var k=d.k||'';
    if(k==='lspHire'){
     var s=STATE();if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
     try{return actHandle(s,d);}catch(e){return fail('특채 처리 오류: '+((e&&e.message)||e));}
    }
   }
   return origAct.apply(CORE,arguments);
  };
 }
}
function dailyTick(s){
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return null;
  var st=ensureSpc(pp);
  return {referral:st.stats.referralOk,parachute:st.stats.parachuteOk,detected:st.stats.detected};
 }catch(e){return null;}
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,
 SPONSOR_MIN_LEVEL:SPONSOR_MIN_LEVEL,MAX_SPEC_LEVEL:MAX_SPEC_LEVEL,ABSOLUTE_TOP_LEVEL:ABSOLUTE_TOP_LEVEL,
 REF_CD_DAYS:REF_CD_DAYS,REHIRE_BAN_DAYS:REHIRE_BAN_DAYS,REF_BASE:REF_BASE,PARA_BASE:PARA_BASE,PARA_LV2_MULT:PARA_LV2_MULT,
 EXP_PARA_BASE:EXP_PARA_BASE,EXP_PARA_PER_LEVEL:EXP_PARA_PER_LEVEL,EXP_DETECT_ADD:EXP_DETECT_ADD,DETECT_BASE:DETECT_BASE,MAX_UI_CAND:MAX_UI_CAND,
 ensureSpc:ensureSpc,sponsorCostMult:sponsorCostMult,paraExposureAdd:paraExposureAdd,levelFromRank:levelFromRank,
 referralCost:referralCost,parachuteCost:parachuteCost,referralChance:referralChance,parachuteChance:parachuteChance,detectChance:detectChance,
 nodeSponsor:nodeSponsor,playerSponsor:playerSponsor,candBlockReason:candBlockReason,listCandidates:listCandidates,refCooldownDays:refCooldownDays,
 specialHire:specialHire,
 hire:function(uid,sponsor,kind,opts,s0){opts=opts||{};var o={sponsor:(sponsor==='player'||sponsor==='me'||!sponsor)?'player':'node',sponsorUid:(sponsor&&sponsor!=='player'&&sponsor!=='me')?sponsor:'',uid:uid,kind:kind||'referral',level:opts.level!=null?opts.level:(opts.lv!=null?opts.lv:1)};return specialHire(s0||STATE(),o);},
 candidates:function(sponsorUid,s0,kind){var s=s0||STATE();var pp=s&&s.proxyPol;if(!pp)return [];var sp=(sponsorUid==='player'||sponsorUid==='me'||!sponsorUid)?playerSponsor(s):nodeSponsor(s,pp,sponsorUid);if(!sp||!sp.ok)return [];
  return listCandidates(s,pp,sp,kind||null).map(function(n){return {uid:n.uid,name:n.name,depth:depthOf(n),skill:Math.round(clamp(+n.skill||0,0,100)),refCdDays:refCooldownDays(n,s.clock||0),
   refCost:referralCost(s,sp,n),refChance:referralChance(s,sp,n),paraCost1:parachuteCost(s,sp,n,1),paraChance1:parachuteChance(s,sp,n,1),paraExp1:paraExposureAdd(sp,1),
   paraCost2:parachuteCost(s,sp,n,2),paraChance2:parachuteChance(s,sp,n,2),paraExp2:paraExposureAdd(sp,2),blocked:''};});},
 playerSponsor:function(s0){return playerSponsor(s0||STATE());},
 sponsorOf:function(uid,s0){var s=s0||STATE();return nodeSponsor(s,s&&s.proxyPol,uid);},
 panelHtml:panelHtml,nodeChipsHtml:nodeChipsHtml,badgeHtml:badgeHtml,dailyTick:dailyTick,
 _t:{mkCareer:mkCareer,collectSubtree:collectSubtree,ensureSpc:ensureSpc,careerPP:careerPP,h01:h01}
};
root.RW_LINE_SPECIALHIRE=API;
try{wrapCore();}catch(eWrap){}
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('lineSpecB280',66,function(s,d){try{return dailyTick(s);}catch(e){return null;}});}catch(eReg){}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
