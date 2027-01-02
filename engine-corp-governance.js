/* [B310] 🏛️ 기업 지배구조 — 오너가 잠금 · 등기이사(사내이사) · 4단계 단계적 잠금 해제(0→1→2→3) · 오너가 신임도 · 심복 지분 확보
 * 사용자 지시(2027-01-02):
 *   1) "기업들 같은 경우는 분명 오너가가 있잖아 … 핵심 직급이나 보직을 어떻게 그걸 뺏는 거야? 걔네가 지분도 더 많을 텐데? 현실적으로 할 수 있는 방법이 없나?"
 *   2) "지분 같은 경우는 심복들도 사 모을 수 있게, 아니면 심복들이 지분을 확보할 수 있게 하는 방법이 있을까?"
 *   3) "그럼 등기이사 개념 넣고. 그리고 저 잠그는 거를 단계적으로 잠그고 풀고 할 수 있게."
 *   4) "오너가의 신임도에 따라서도 보직이 열리고 안 열리고 하게 해 봐."
 *   5) "정확히는 임원/2단계 이상은 무조건 오너의 허락이 있어야 가능하게 하는 거지."
 *   6) "물려줄 자리일 경우에는 오너한테 어차피 추천을 할 수가 있잖아. 그건 확률을 오너 신임도에 따라서 … 높은 신임도에서는 100% 물려주는 것도 가능하게."
 *
 * ── 설계 요약 (단일 모듈 · 기존 파일 최소 수정: index.html 스크립트 1줄만) ──────────────────────────
 *  A. 지배구조 2분류 (실기업 35개사 기준 · 게임 내 7개 그룹 계열 = 오너가 기업 24곳 / 독립 금융 11곳 = 소유·경영 분리)
 *      · 오너가 기업(owner) : 그룹 창업주 일가가 지분 20~37.5% 보유 — 핵심 자리·등기이사·임원 승진이 오너가 잠금/승인 대상
 *      · 소유·경영 분리(dispersed) : 오너가 없음(ownerPct 0) — 기존처럼 이사회·수뇌부 장악으로 대표이사/CEO 진입
 *      · 공공기관(354곳)·외교부·검찰 : 대상 아님(기존 B281/B282/B309 그대로)
 *  B. 등기이사(사내이사) — 법적 지위 분리
 *      · 상무·전무·부사장 = 미등기 임원(이사회 표결권 0) · 등기이사(regDir) = 이사회 1표 · 대표이사/CEO = 등기이사 중 대표권
 *      · 등기이사 정원: 대기업 9석 · 중견 5석 · 중소 3석 (오너가 기업은 오너측 3/2/1석 점유 → 나머지가 내 라인 개방 좌석)
 *      · 등기이사 과반(need = floor(cap/2)+1) = 2단계 이사회 장악
 *  C. 오너가 기업 3단계 잠금 해제(누적 · 순차 0→1→2→3)
 *      · 0단계 미등기 임원 : 상무·전무·부사장(미등기) 승진·특채 열림 (오너 승인 필요)
 *      · 1단계 등기이사 개방 : 합산 지분율 ≥ 5%(대량보유 공시) → 주총 추천으로 등기이사 1석~ 진입 (5% 공시 = 경영권 분쟁 표시·신임도 −25)
 *      · 2단계 이사회 과반    : 내 사람(본체+심복) 등기이사 > 50% → 핵심 보직·경영진 인사권 + 대표이사 해임안 상정 개방
 *      · 3단계 오너가 잠금 해제: 합산 지분 > 오너가 지분 (또는 검찰·국세청 사법·세무 리스크로 오너 퇴진) + 주총 표 대결 승리 → 오너 교체·CEO 취임
 *  D. 오너가 신임도(ownerTrust 0~100 · 기본 50)
 *      · 상승: 정상 승진(+2/단계)·실적 기여·합법 우호지분/백기사(+3)·오너가 리스크 방어(+6)·정략혼(+12)
 *      · 하락: 적대적 지분 매집 5% 공시(−25)·주총 분쟁 선언(−30)·차명 적발(−30)·비리 특채 적발(−15)·사법/세무 압박 시도(−20)
 *      · 구간: 낮음(<40) 한직(보직 전부 회수)·오너 추천 등기이사 불가 / 보통(40~69) 일반 보직만 / 높음(70~84) 핵심 보직(오너 승인) / 85+ 오너 추천 등기이사 1석
 *  E. 오너 승인 게이트(ownerApproved) — 오너가 잠금이 유효한 동안 임원 승진(Lv.6~8)·핵심 보직·등기이사(오너 추천)는 신임도 충족 + [오너 승인 요청] 통과 필수
 *      · 자동 승진(B275)·비리 특채(B280)·자동 자리 승계(B278)로 우회 불가 — 전부 engine-line-headcount blockReason 단일 관문을 통과
 *      · 주총 승리/사법·세무 퇴진으로 오너가 잠금이 해제되면 게이트도 함께 해제
 *  F. B278 자리 물려주기 — 오너가 기업 임원 자리(Lv.6~8)는 차단 대신 [👑 오너에게 승계 추천] 확률 판정
 *      · <40 10~15% · 40~69 35~60% · 70~84 75~85% · 85~89 92~96% · 90+ 100% 확정 (거절 시 신임도 −2·쿨다운)
 *  G. 심복 지분 확보 4루트(돈 복사 0)
 *      · 플레이어 직접 매입 = 기존 보유 주식(s.player.stocks[id]/m.shares) 실시간 연동
 *      · 심복 스톡옵션·우리사주: 상무(Lv.6)~사장(Lv.9) 재직 매년 자동 취득 (n.stakes[corpId].esop · 0.05%~0.20%/년)
 *      · 심복 자체 자금 매입: n.funds 로 소량 매입 (p.cash 무변동 · 90일 주기 · 8 funds)
 *      · 백기사 자금 지원: 플레이어 현금 정확 차감 — ① 합법 공동보유(5% 공시 → 경영권 분쟁) ② 차명 매입(노출↑ · 적발 시 몰수+벌금)
 *  H. 합산 지분율 = 내 지분 + 심복 우호지분(스톡옵션+자체매입+백기사 공동보유) [+차명]
 *      · 주총 표 대결 = 합산 지분 + 수뇌부 장악 보너스(🔑+5%p · 👑+10%p · 등기이사 과반 +5%p)
 *  - 돈 복사 0: 모든 현금 변동은 p.cash·lifetime.spent·원장 정확 대칭. 수입 코드 0(벌금·비용만 차감).
 *  - 구세이브 무손실: 신규 필드 없으면 자동 초기화 · 기존 재직자/보직은 강등·회수하지 않음(기득권 유예).
 *  - 로드 순서: engine-corp-ux290.js 다음 · app.js 앞 (index.html 스크립트 1줄)
 */
(function(root){'use strict';
var VERSION='b310-1.0.0';
var DAY_MIN=1440;
var YEAR_MIN=365.2425*DAY_MIN;

/* ─────────────────────────── 상수 ─────────────────────────── */
var DIR_CAP={large:9,mid:5,small:3};             /* 등기이사 정원 — 대기업 9 · 중견 5 · 중소 3 */
var OWNER_DIR_SEATS={large:3,mid:2,small:1};     /* 오너측(일가·오너 추천) 점유 등기이사 석 */
var STAGE1_PCT=0.05;                             /* 1단계 등기이사 개방 — 합산 지분율 5%(대량보유 공시) */
var TRUST_DEFAULT=50;
var TRUST_LOW=40, TRUST_HIGH=70, TRUST_DIRECTOR=85, TRUST_FULL=90;
var APPROVE_TRUST={exec:70,core:70,director:85};
var APPROVAL_DAYS=180;
var CORE_POSTS={ '지역본부장':1, '사업부장':1, '실장':1 };  /* 핵심 보직 */
var GEN_POSTS={ '지사장':1, '지점장':1, '팀장':1 };         /* 일반 보직 */
var APPROVE_LABEL={exec:'임원 승진',core:'핵심 보직',director:'등기이사(오너 추천)'};
/* 스톡옵션·우리사주 — 임원 재직 연간 자동 취득률 (지분율 기준) */
var ESOP_RATE={6:0.0005, 7:0.0008, 8:0.0012, 9:0.0020};     /* 상무 0.05% · 전무 0.08% · 부사장 0.12% · CEO 0.20% / 년 */
var OWN_COST_FUNDS=8, OWN_CD_DAYS=90;
var OWN_STEP={large:0.0001, mid:0.0002, small:0.0005};      /* 자체 자금 1회 매입 — 0.01% / 0.02% / 0.05% */
var WHITE_STEP={large:0.0005, mid:0.0010, small:0.0025};    /* 백기사 1회 매입 — 0.05% / 0.10% / 0.25% */
var WHITE_PREMIUM=1.10;                                     /* 경영권 프리미엄 +10% */
var VALUATION_BY_CAT={chaebol:3.0e12,semicon:2.4e12,auto:2.2e12,chem:1.8e12,bank:3.0e12,sec:8.0e11,ins:1.2e12,amc:3.0e11};
var FRIENDLY_CAP=0.40;                                      /* 심복 우호지분 상한 40% */
var RESIDUAL_FLOAT=0.05;                                    /* 합산 지분 상한 = 1 − 오너가 − 5% 유통 */
var NOMINEE_EXPOSURE=3;                                     /* 차명 1회당 노출도 */
var NOMINEE_FINE_RATE=0.25;                                 /* 차명 적발 벌금 = 지분가치 25% */
var TRUST_PROMOTE=2, TRUST_WHITE=3, TRUST_DEFEND=6, TRUST_MARRY=12;
var TRUST_DISCLOSE=-25, TRUST_AGM=-30, TRUST_NOMINEE=-30, TRUST_SPEC=-15, TRUST_PRESSURE=-20, TRUST_SUCC_REJECT=-2;
var AGM_COST_BASE=50000000, AGM_CD_DAYS=90, AGM_LOSS_OWNER_ADD=0.01, AGM_LOSS_EXPOSURE=3;
var PRESS_COST_BASE=20000000, PRESS_CD_DAYS=180, PRESS_TRUST_OWNER_DROP=0.40, PRESS_TEMP_UNLOCK_DAYS=180, PRESS_EXPOSURE_OK=4, PRESS_EXPOSURE_FAIL=8;
var DEFEND_COST_BASE=5000000, DEFEND_CD_DAYS=90;
var MARRY_COST_BASE=100000000;
var SUCC_CD_DAYS=14;
var RUN_PASS_DAYS=30;

/* ─────────────────────────── 지배구조 분류 (실기업 35개사) ───────────────────────────
 * 게임 내 7개 그룹(창업주 일가 = 오너가) 계열 24곳 = 오너가 기업(ownerPct 20.1~37.5%)
 * 그룹 없는 독립 금융사 11곳(은행·증권·보험·자산운용) = 소유·경영 분리(dispersed · ownerPct 0)
 * ※ 지분율은 실제 한국 대표 기업의 오너가·특수관계인+계열 우호지분 수준(20~40%)을 반영한 게임 기준값. */
var GROUP_B310={
 hanbit:{name:'한빛그룹', ownerLabel:'한빛 창업주 일가'},
 hanul:{name:'한울그룹', ownerLabel:'한울 창업주 일가'},
 mirae:{name:'미래그룹', ownerLabel:'미래 창업주 일가'},
 hangang:{name:'한강금융그룹', ownerLabel:'한강 창업주 일가'},
 neo:{name:'네오그룹', ownerLabel:'네오 창업주 일가'},
 cheongram:{name:'청람그룹', ownerLabel:'청람 창업주 일가'},
 gaon:{name:'가온그룹', ownerLabel:'가온 창업주 일가'}
};
var OWNER_DEFS=[
 ['005930','hanbit',0.215,'한빛전자'], ['000660','hanbit',0.204,'한빛반도체'], ['105560','hanbit',0.309,'한빛금융'],
 ['co_hb_display','hanbit',0.338,'한빛디스플레이'], ['co_hb_energy','hanbit',0.246,'한빛에너지솔루션'], ['co_hb_life','hanbit',0.227,'한빛생명'],
 ['034730','hanul',0.270,'한울지주'], ['co_hl_energy','hanul',0.335,'한울에너지'], ['co_hl_oil','hanul',0.282,'한울오일'], ['co_hl_chem','hanul',0.298,'한울케미칼'],
 ['005380','mirae',0.243,'미래모터스'], ['240897','mirae',0.268,'로마루모빌'], ['co_mr_mobility','mirae',0.216,'미래모빌리티'], ['co_mr_parts','mirae',0.239,'미래모터스부품'],
 ['316140','hangang',0.208,'한강금융지주'], ['co_hg_bank','hangang',0.224,'한강은행'], ['co_hg_sec','hangang',0.253,'한강증권'], ['co_hg_am','hangang',0.300,'한강자산운용'], ['co_hg_life','hangang',0.232,'한강생명'],
 ['035420','neo',0.201,'네오포털'],
 ['co_cr_hold','cheongram',0.314,'청람홀딩스'], ['co_cr_chem','cheongram',0.336,'청람화학'], ['co_cr_elec','cheongram',0.329,'청람전자'],
 ['co_gn_display','gaon',0.375,'가온디스플레이']
];
var DISPERSED_DEFS=[
 ['co_fin_bk1','가람은행'], ['co_fin_bk2','새벽은행'], ['co_fin_ib1','이음뱅크'],
 ['co_fin_sc1','다온증권'], ['co_fin_sc2','청솔투자증권'], ['co_fin_sc3','누리증권'],
 ['co_fin_li1','다솜생명보험'], ['co_fin_ni1','다솜손해보험'], ['co_fin_ni2','가온화재해상보험'],
 ['co_fin_am1','바른자산운용'], ['co_fin_am2','새솔투자파트너스']
];
var CAT_TIER={chaebol:'large',semicon:'large',auto:'large',chem:'large',bank:'large',sec:'mid',ins:'mid',amc:'small'};
var GOV_CLASS={};
(function(){
 var i; for(i=0;i<OWNER_DEFS.length;i++){ var d=OWNER_DEFS[i]; var g=GROUP_B310[d[1]];
  GOV_CLASS[d[0]]={id:d[0],name:d[3],type:'owner',group:d[1],groupName:g.name,ownerLabel:g.ownerLabel,pct:d[2],cat:null,tier:'mid'}; }
 for(i=0;i<DISPERSED_DEFS.length;i++){ var e=DISPERSED_DEFS[i];
  GOV_CLASS[e[0]]={id:e[0],name:e[1],type:'dispersed',group:null,groupName:'',ownerLabel:'',pct:0,cat:null,tier:'mid'}; }
})();
var GOV_IDS=Object.keys(GOV_CLASS);
var _catTierDone=false;
function ensureClassMeta(){
 if(_catTierDone)return; _catTierDone=true;
 try{
  var lc=LC(); var ents=(lc&&lc.CORP_ENTS)||[];
  for(var i=0;i<ents.length;i++){ var pl=ents[i].pool||[];
   for(var j=0;j<pl.length;j++){ var co=pl[j]; var c=GOV_CLASS[String(co.id)];
    if(c){ c.cat=ents[i].id; c.tier=CAT_TIER[ents[i].id]||'mid'; if(!c.name)c.name=co.name; }
   }
  }
 }catch(e){}
}

/* ─────────────────────────── 공용 헬퍼 (기존 모듈 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function LC(){return root.RW_LINE_CAREER||null;}
function HC(){return root.RW_LINE_HEADCOUNT||null;}
function RC(){return root.RW_LINE_CONTROL||null;}
function SUCC(){return root.RW_LINE_SUCCESSION||null;}
function SP(){return root.RW_LINE_SPECIALHIRE||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function r2(v){return Math.round((+v||0)*1000)/1000;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function ledgerAdd(s,kind,label,amt,detail){var i=INT();try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail);else if(SIM().ledgerAdd)SIM().ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}
function priceOf(s,v){var sim=SIM();try{return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):String(Math.round(v||0));}catch(e){return String(Math.round(v||0));}}
function zHash(str){var sim=SIM();var f=(sim&&sim.zHash32)||INT().zHash;if(!f)return 2166136261;var h=0;try{h=f(String(str))>>>0;}catch(e){h=2166136261;}return h;}
function h01(str){return (zHash(str)%100000)/100000;}
function _pmGet(){try{return root.__RW_PANEL_MEMO__||null;}catch(e){return null;}}
function pct1(x){return (Math.round((+x||0)*1000)/10).toFixed(1)+'%';}
function pct2(x){return (Math.round((+x||0)*10000)/100).toFixed(2)+'%';}
function pctNum(x){return Math.round((+x||0)*100000)/1000;} /* 21.5 (소수 3자리 % 숫자) */
function nowOf(s){return (s&&s.clock)||0;}
function playerCash(s){return (s&&s.player&&s.player.cash)||0;}
function payCash(s,amt){
 amt=Math.round(+amt||0); if(!(amt>0))return 0;
 var p=s.player; if((p.cash||0)<amt)return -1;
 p.cash=(p.cash||0)-amt; if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+amt;
 return amt;
}
function addExposure(s,add){try{var pp=s.proxyPol;if(pp){pp.exposure=clamp(r1((pp.exposure||0)+add),0,100);return pp.exposure;}}catch(e){}return 0;}
function exposureOf(s){try{return +((s.proxyPol&&s.proxyPol.exposure)||0);}catch(e){return 0;}}

/* ─────────────────────────── 엔티티 해석 ─────────────────────────── */
function classOf(id){ensureClassMeta();var k=String(id==null?'':id);return GOV_CLASS[k]||null;}
function isOwnerCorp(id){var c=classOf(id);return !!(c&&c.type==='owner');}
function corpNameOf(id){var c=classOf(id);if(c&&c.name)return c.name;try{var hc=HC();if(hc&&hc.profileOf){var p=hc.profileOf('corp',String(id));if(p&&p.name)return p.name;}}catch(e){}return String(id||'');}
function tierOf(id){var c=classOf(id);return (c&&c.tier)||'mid';}
function catOf(id){var c=classOf(id);return c?c.cat:null;}
function corpIdOfCareer(c){
 if(!c||c.track!=='corp')return '';
 if(c.corpId)return String(c.corpId);
 try{var lc=LC();if(lc&&lc.entityRef){var r=lc.entityRef(c);if(r&&r.id)return String(r.id);}}catch(e){}
 return String(c.entity||'');
}
function corpIdOfNode(n){return n&&n.career?corpIdOfCareer(n.career):'';}

/* ─────────────────────────── 상태 (구세이브 호환 · 신규 필드 자동 초기화) ─────────────────────────── */
function ensureGov(s){
 var pp=s&&s.proxyPol; if(!pp||typeof pp!=='object')return null;
 var g=pp.cg310;
 if(!g||typeof g!=='object'){
  g=pp.cg310={v:1,corps:{},stats:{},lastPassAt:0,_seen:{},migrated:0};
 }
 g.v=1;
 if(!g.corps||typeof g.corps!=='object')g.corps={};
 if(!g.stats||typeof g.stats!=='object')g.stats={};
 var sk=['esopGrants','ownBuys','whiteBuys','whiteJoint','nomineeBuys','nomineeCaught','agmTries','agmWins','agmLosses','pressureTries','pressureWins','approvals','disclosures','succTries','succWins','succLoss','postsRevoked','trustUp','trustDown','directorsAppointed','directorBlocks','stakeBlocks','defendUses','marriages'];
 for(var i=0;i<sk.length;i++)if(typeof g.stats[sk[i]]!=='number'||!isFinite(g.stats[sk[i]]))g.stats[sk[i]]=0;
 if(typeof g.lastPassAt!=='number'||!isFinite(g.lastPassAt)||g.lastPassAt<0)g.lastPassAt=0;
 if(!g._seen||typeof g._seen!=='object')g._seen={};
 if(!g.migrated){ g.migrated=1; try{migrateGov(s,g);}catch(eM){} }
 return g;
}
function ensureCorp(g,id){
 var cls=GOV_CLASS[id]; if(!cls)return null;
 var c=g.corps[id];
 if(!c||typeof c!=='object'){
  c=g.corps[id]={type:cls.type,ownerPct:cls.type==='owner'?cls.pct:0,stage:cls.type==='owner'?0:3,unlocked:cls.type!=='owner',
   trust:cls.type==='owner'?TRUST_DEFAULT:100,stageAt:0,unlockedAt:0,unlockReason:'',disclosedAt:0,contest:false,
   ownerOusted:false,ownerOustedUntil:0,pressureTries:0,pressureCdUntil:0,agmTries:0,agmCdUntil:0,
   approvals:{},succTries:0,succCdUntil:0,defendAt:0,marriageAt:0,playerRegDir:false,playerRegDirVia:'',ceoUid:null};
 }
 if(c.type!==cls.type)c.type=cls.type;
 if(typeof c.ownerPct!=='number'||!isFinite(c.ownerPct))c.ownerPct=cls.type==='owner'?cls.pct:0;
 if(cls.type!=='owner'){ c.ownerPct=0; if(!c.unlocked){c.unlocked=true;} if(!(c.stage>=3))c.stage=3; }
 if(typeof c.stage!=='number'||!isFinite(c.stage))c.stage=cls.type==='owner'?0:3;
 c.stage=clamp(Math.floor(c.stage),0,3);
 if(typeof c.trust!=='number'||!isFinite(c.trust))c.trust=cls.type==='owner'?TRUST_DEFAULT:100;
 c.trust=clamp(c.trust,0,100);
 if(typeof c.unlocked!=='boolean')c.unlocked=cls.type!=='owner';
 if(typeof c.unlockReason!=='string')c.unlockReason='';
 var nk=['stageAt','unlockedAt','disclosedAt','ownerOustedUntil','pressureTries','pressureCdUntil','agmTries','agmCdUntil','succTries','succCdUntil','defendAt','marriageAt'];
 for(var k=0;k<nk.length;k++)if(typeof c[nk[k]]!=='number'||!isFinite(c[nk[k]]))c[nk[k]]=0;
 if(typeof c.contest!=='boolean')c.contest=!!c.disclosedAt;
 if(typeof c.ownerOusted!=='boolean')c.ownerOusted=false;
 if(!c.approvals||typeof c.approvals!=='object')c.approvals={};
 if(typeof c.playerRegDir!=='boolean')c.playerRegDir=false;
 if(typeof c.playerRegDirVia!=='string')c.playerRegDirVia='';
 return c;
}
function corpState(s,id){
 var g=ensureGov(s); if(!g)return null;
 id=String(id==null?'':id);
 if(!GOV_CLASS[id])return null;
 var c=g.corps[id];
 if(!c)c=ensureCorp(g,id);
 return c;
}
/* 구세이브 마이그레이션 — 무손실 · 강등 0
 *  · 오너가 기업 상태 초기화(지분율·신임도 50·단계 0) · 기존 대표이사(Lv.9)는 등기이사 마커만 부여(유지)
 *  · 기존 재직 임원(Lv.6+)은 스톡옵션 적립 시작점만 기록(소급 지급 0 — 지시: "재직 기간에 따라 누적"은 마이그레이션 이후부터)
 *  · 기존 보직·직급은 그대로(기득권 유예 — trust 강하 이벤트가 있을 때만 회수) */
function migrateGov(s,g){
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return;
 var now=nowOf(s);
 if(!g.legacySeed||typeof g.legacySeed!=='object')g.legacySeed={};
 for(var id in GOV_CLASS)ensureCorp(g,id);
 for(var uid in pp.nodes){
  var n=pp.nodes[uid]; var c=n&&n.career; if(!c||!c.track)continue;
  if(c.track!=='corp')continue;
  g.legacySeed[uid]=1; /* 구세이브 기존 재직자 — 첫 보직 배정은 기득권 유예(강등·회수 0) */
  var id=corpIdOfCareer(c); if(!id||!GOV_CLASS[id])continue;
  var lv=Math.floor(+c.level||1);
  if(lv>=9 && !c.regDir){ c.regDir=true; c.regDirVia=c.regDirVia||'legacy'; c.regDirAt=c.regDirAt||0; }
  if(lv>=6){ if(!n.stakes||typeof n.stakes!=='object')n.stakes={}; if(!n.stakes[id])n.stakes[id]={esop:0,own:0,white:0,nominee:0,lastEsopAt:now,lastOwnAt:0}; else if(!n.stakes[id].lastEsopAt)n.stakes[id].lastEsopAt=now; }
  g._seen[uid]={c:id,lv:lv};
 }
}

/* ─────────────────────────── 노드 지분 레코드 ─────────────────────────── */
function nodeStake(n,id){
 if(!n||!n.stakes||typeof n.stakes!=='object')return null;
 var st=n.stakes[id]; if(!st||typeof st!=='object')return null;
 return st;
}
function ensureNodeStake(n,id,now){
 if(!n.stakes||typeof n.stakes!=='object')n.stakes={};
 var st=n.stakes[id];
 if(!st||typeof st!=='object'){ st=n.stakes[id]={esop:0,own:0,white:0,nominee:0,lastEsopAt:now||0,lastOwnAt:0}; }
 var ks=['esop','own','white','nominee'];
 for(var i=0;i<ks.length;i++)if(typeof st[ks[i]]!=='number'||!isFinite(st[ks[i]])||st[ks[i]]<0)st[ks[i]]=0;
 if(typeof st.lastEsopAt!=='number'||!isFinite(st.lastEsopAt))st.lastEsopAt=now||0;
 if(typeof st.lastOwnAt!=='number'||!isFinite(st.lastOwnAt))st.lastOwnAt=0;
 return st;
}
function stakeTotalOf(st){return st?((+st.esop||0)+(+st.own||0)+(+st.white||0)):0;}
function stakeAllOf(st){return st?((+st.esop||0)+(+st.own||0)+(+st.white||0)+(+st.nominee||0)):0;}

/* ─────────────────────────── 합산 지분율 ─────────────────────────── */
function stakeOf(s,id){
 id=String(id==null?'':id);
 var out={id:id,myPct:0,esopPct:0,ownPct:0,whitePct:0,nomineePct:0,friendlyPct:0,friendlyAllPct:0,combinedPct:0,combinedAllPct:0,ownerPct:0,maxCombinedAll:0.95,holders:0};
 try{
  if(s&&s.player&&s.player.stocks&&s.stocks){
   var m=s.stocks[id]; var h=s.player.stocks[id];
   if(m&&m.shares>0&&h&&h.qty>0)out.myPct=clamp(h.qty/m.shares,0,1);
  }
  var pp=s&&s.proxyPol;
  if(pp&&pp.nodes){
   for(var uid in pp.nodes){
    var n=pp.nodes[uid]; if(!n||!n.stakes)continue;
    var st=n.stakes[id]; if(!st)continue;
    out.esopPct+=(+st.esop||0); out.ownPct+=(+st.own||0); out.whitePct+=(+st.white||0); out.nomineePct+=(+st.nominee||0); out.holders++;
   }
  }
  out.friendlyPct=out.esopPct+out.ownPct+out.whitePct;
  out.friendlyAllPct=out.friendlyPct+out.nomineePct;
  out.combinedPct=out.myPct+out.friendlyPct;
  out.combinedAllPct=out.combinedPct+out.nomineePct;
  var c=corpState(s,id);
  out.ownerPct=(c&&isOwnerCorp(id))?c.ownerPct:0;
  out.maxCombinedAll=Math.max(0,1-out.ownerPct-RESIDUAL_FLOAT);
  out.trust=c?c.trust:(isOwnerCorp(id)?TRUST_DEFAULT:100);
  out.stage=c?(isOwnerCorp(id)?(c.unlocked?3:clamp(Math.floor(c.stage||0),0,2)):3):0;
 }catch(e){}
 return out;
}
/* 지분 추가 가능 여부 — 상한(유통 5% 잔여 · 우호지분 40% · 합산 100%) */
function canAddFriendly(s,id,delta,kind){
 var st=stakeOf(s,id);
 var curFriendly=st.friendlyAllPct;
 if(kind!=='nominee' && (curFriendly+(+delta||0))>FRIENDLY_CAP+1e-12)return {ok:false,msg:'심복 우호지분 상한('+pct2(FRIENDLY_CAP)+') 도달'};
 if((st.combinedAllPct+(+delta||0))>st.maxCombinedAll+1e-12)return {ok:false,msg:'합산 지분 상한 도달 (오너가 '+pct1(st.ownerPct)+' · 유통 잔여 '+pct2(RESIDUAL_FLOAT)+')'};
 return {ok:true};
}

/* ─────────────────────────── 등기이사(사내이사) ─────────────────────────── */
function isRegisteredDirector(node){
 try{
  var c=node&&node.career; if(!c||c.track!=='corp')return false;
  if(c.regDir===true)return true;
  return (Math.floor(+c.level||0)>=9); /* 대표이사/CEO 는 등기이사 */
 }catch(e){return false;}
}
function regDirVia(node){var c=node&&node.career;return (c&&c.regDirVia)||'';}
function boardOf(s,id){
 id=String(id==null?'':id);
 var cls=classOf(id); var tier=tierOf(id);
 var cap=DIR_CAP[tier]||5;
 var ownerSeats=(cls&&cls.type==='owner')?(OWNER_DIR_SEATS[tier]||2):0;
 var dirs=[],unreg=0;
 try{
  var pp=s&&s.proxyPol;
  if(pp&&pp.nodes){
   for(var uid in pp.nodes){
    var n=pp.nodes[uid]; var c=n&&n.career; if(!c||c.track!=='corp')continue;
    if(corpIdOfCareer(c)!==id)continue;
    var lv=Math.floor(+c.level||0);
    if(isRegisteredDirector(n))dirs.push({uid:uid,name:n.name||'',level:lv,via:regDirVia(n)||'stake'});
    else if(lv>=6)unreg++;
   }
  }
  var cst=corpState(s,id);
  if(cst&&cst.playerRegDir){ var ps=null;try{ps=HC()&&HC().playerSeat?HC().playerSeat(s):null;}catch(e2){}
   dirs.push({uid:'me',name:(s.player&&s.player.name)||'본체',level:ps?ps.level:9,via:cst.playerRegDirVia||'stake'}); }
 }catch(e){}
 var myDirCount=dirs.length;
 var need=Math.floor(cap/2)+1;
 var majority=myDirCount>=need;
 var lineSeatsMax=Math.max(0,cap-ownerSeats);
 var openSeats=Math.max(0,cap-ownerSeats-myDirCount);
 var ownerRecUsed=0; for(var i=0;i<dirs.length;i++)if(dirs[i].via==='owner')ownerRecUsed++;
 return {id:id,cap:cap,ownerSeats:ownerSeats,lineSeatsMax:lineSeatsMax,myDirCount:myDirCount,need:need,majority:majority,openSeats:openSeats,dirs:dirs,ownerRecUsed:ownerRecUsed,unregExecs:unreg};
}

/* ─────────────────────────── 오너가 신임도 ─────────────────────────── */
function trustOf(s,id){var c=corpState(s,id);if(!c)return isOwnerCorp(id)?TRUST_DEFAULT:100;return isOwnerCorp(id)?c.trust:100;}
function trustBand(t){t=+t||0;if(t<TRUST_LOW)return 'low';if(t<TRUST_HIGH)return 'mid';if(t<TRUST_DIRECTOR)return 'high';return 'vhigh';}
function trustBandLabel(t){var b=trustBand(t);return b==='low'?'낮음':(b==='mid'?'보통':(b==='high'?'높음':'매우 높음'));}
function addTrust(s,id,delta,reason){
 var c=corpState(s,id); if(!c||!isOwnerCorp(id))return 0;
 if(!(delta))return 0;
 var g=ensureGov(s); var before=c.trust;
 var after=clamp(before+(+delta),0,100);
 c.trust=after; c.trustAt=nowOf(s);
 if(delta>0)g.stats.trustUp++; else g.stats.trustDown++;
 if(after<before){ try{enforceAfterTrustDrop(s,id,before,after,reason||'');}catch(e){} }
 return after-before;
}
/* 신임도 하락 시 — 구간 이탈 보직 회수·오너 추천 등기이사 철회 */
function enforceAfterTrustDrop(s,id,before,after,reason){
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return {posts:0,dirs:0};
 var g=ensureGov(s); var revoked=0,dirsRev=0;
 if(after<TRUST_HIGH || after<TRUST_LOW){
  for(var uid in pp.nodes){
   var n=pp.nodes[uid]; var c=n&&n.career; if(!c||c.track!=='corp')continue;
   if(corpIdOfCareer(c)!==id)continue;
   var cur=String(c.post||''); if(!cur)continue;
   var ty=postTypeOfLabel(cur);
   var core=!!CORE_POSTS[ty], gen=!!GEN_POSTS[ty];
   var allowed = after>=TRUST_LOW && (core? (after>=TRUST_HIGH) : gen);
   if(!allowed){
    c.post=''; revoked++;
    /* 보통 구간이면 일반 보직으로 재배치 시도 */
    if(after>=TRUST_LOW && core){ var alt=fallbackGeneralPost(s,n,c); if(alt)c.post=alt; }
   }
  }
  if(revoked){ g.stats.postsRevoked+=revoked; pushFeed(s,'📉 오너가 신임도 하락('+Math.round(after)+'/100) — '+corpNameOf(id)+' 핵심 보직 '+revoked+'건 회수(한직)'+(after<TRUST_LOW?' · 일반 보직도 잠금':''),'warn'); }
 }
 if(after<TRUST_DIRECTOR){
  for(var uid2 in pp.nodes){
   var n2=pp.nodes[uid2]; var c2=n2&&n2.career; if(!c2||c2.track!=='corp'||!c2.regDir)continue;
   if(corpIdOfCareer(c2)!==id)continue;
   if((c2.regDirVia||'')==='owner'){ c2.regDir=false; c2.regDirVia=''; dirsRev++; }
  }
  if(dirsRev){ g.stats.postsRevoked+=dirsRev; pushFeed(s,'📉 오너가 신임도 하락('+Math.round(after)+'/100) — 오너 추천 등기이사 '+dirsRev+'명 철회 ('+corpNameOf(id)+')','warn'); }
 }
 return {posts:revoked,dirs:dirsRev};
}
function postTypeOfLabel(label){
 var s=String(label==null?'':label); if(!s)return '';
 if(CORE_POSTS[s]||GEN_POSTS[s])return s;
 if(/본부장$/.test(s))return '지역본부장';
 return '';
}
function postIsCoreLabel(label){var t=postTypeOfLabel(label);return !!CORE_POSTS[t];}
function postIsGeneralLabel(label){var t=postTypeOfLabel(label);return !!GEN_POSTS[t];}
function postLabelAvailable(s,prof,label,excludeUid){
 try{var hc=HC();if(!hc||!hc.postLabelUsed)return false;return (+hc.postLabelUsed(s,prof,label,excludeUid)||0)<1;}catch(e){return false;}
}
/* 현재 직급 자격 안에서 일반 보직(지사장·지점장·팀장) 1개를 빈 TO 안에서 결정적으로 고른다 */
function fallbackGeneralPost(s,node,c){
 try{
  var hc=HC(); if(!hc||!hc.profileOfCareer||!hc.postPlanOf)return '';
  var prof=hc.profileOfCareer(s,c); if(!prof)return '';
  var plan=hc.postPlanOf(prof); if(!plan)return '';
  var lv=Math.floor(+c.level||1);
  var pref=plan.elig[lv]||[];
  for(var i=0;i<pref.length;i++){
   var ty=pref[i]; if(!GEN_POSTS[ty])continue;
   var def=plan.byType[ty]; if(!def||def.cap<=0)continue;
   if(def.labels.length>1){ for(var j=0;j<def.labels.length;j++){ var lb=def.labels[j]; if(postLabelAvailable(s,prof,lb,node?node.uid:null))return lb; } }
   else { var lb2=def.labels[0]; if(postLabelAvailable(s,prof,lb2,node?node.uid:null))return lb2; }
  }
 }catch(e){}
 return '';
}

/* ─────────────────────────── 오너 승인 게이트 ─────────────────────────── */
function tempUnlocked(s,id){
 var c=corpState(s,id); if(!c)return false;
 return !!(isOwnerCorp(id) && !c.unlocked && c.ownerOusted && nowOf(s)<(c.ownerOustedUntil||0));
}
function gateActive(s,id){
 var cls=classOf(id); if(!cls||cls.type!=='owner')return false;
 var c=corpState(s,id); if(!c)return false;
 if(c.unlocked)return false;
 if(tempUnlocked(s,id))return false;         /* 사법·세무 리스크로 오너 퇴진 → 잠금·게이트 함께 해제(일시) */
 return true;
}
function approvalThreshold(kind){return APPROVE_TRUST[kind]||TRUST_HIGH;}
function approvalActive(s,id,kind){
 var c=corpState(s,id); if(!c||!c.approvals)return false;
 var a=c.approvals[kind]; if(!a)return false;
 return nowOf(s) < (+a.until||0);
}
function isOwnerApproved(s,id,kind){
 if(!gateActive(s,id))return true;
 return approvalActive(s,id,kind);
}
function requestOwnerApproval(s,id,kind){
 kind=String(kind||'exec'); if(!APPROVE_TRUST[kind])kind='exec';
 var cls=classOf(id); if(!cls)return fail('기업을 찾을 수 없습니다');
 if(cls.type!=='owner')return fail('소유·경영 분리 기업 — 오너 승인이 필요 없습니다');
 if(!gateActive(s,id))return fail('오너가 잠금이 해제된 상태 — 오너 승인 게이트가 이미 해제되어 있습니다');
 var c=corpState(s,id); var t=Math.round(c.trust); var thr=approvalThreshold(kind);
 if(t<thr)return fail('🔒 오너 승인 필요 (신임도 '+t+'/'+thr+')');
 var now=nowOf(s);
 if(kind==='director'){
  var bd=boardOf(s,id);
  if(bd.ownerRecUsed>=1)return fail('오너 추천 등기이사 1석은 이미 사용 중입니다');
  if(bd.openSeats<=0)return fail('등기이사 정원 초과 — 빈 좌석이 없습니다 ('+bd.cap+'석 · 오너측 '+bd.ownerSeats+'석)');
 }
 c.approvals[kind]={at:now,until:now+APPROVAL_DAYS*DAY_MIN};
 var g=ensureGov(s); g.stats.approvals++;
 var msg='🤝 오너 승인 — '+corpNameOf(id)+' '+APPROVE_LABEL[kind]+' (신임도 '+t+'/'+thr+' · 유효 '+APPROVAL_DAYS+'일)';
 pushFeed(s,msg,'good');
 return ok({kind:kind,trust:t,threshold:thr,until:c.approvals[kind].until,msg:msg});
}

/* ─────────────────────────── 4단계 단계적 잠금 해제 ─────────────────────────── */
function stageOf(s,id){
 var cls=classOf(id); if(!cls)return 3;
 if(cls.type!=='owner')return 3;
 var c=corpState(s,id); if(!c)return 0;
 if(c.unlocked)return 3;
 try{recomputeStage(s,id);}catch(e){}
 return clamp(Math.floor(c.stage||0),0,2);
}
function recomputeStage(s,id){
 var cls=classOf(id); if(!cls||cls.type!=='owner')return 3;
 var c=corpState(s,id); if(!c)return 0;
 if(c.unlocked){c.stage=3;return 3;}
 var cur=clamp(Math.floor(c.stage||0),0,2); var ns=cur; var now=nowOf(s); var g=ensureGov(s);
 if(ns<1){
  var st=stakeOf(s,id);
  if(st.combinedPct>=STAGE1_PCT-1e-12)ns=1;
 }
 if(ns<2 && ns>=1){ var bd=boardOf(s,id); if(bd.majority)ns=2; }
 if(ns>cur){
  c.stage=ns; c.stageAt=now;
  if(ns>=1 && !c.disclosedAt){
   c.disclosedAt=now; c.contest=true; g.stats.disclosures++;
   pushFeed(s,'📢 대량보유상황보고(5% 공시) — '+corpNameOf(id)+' 합산 지분 '+pct2(stakeOf(s,id).combinedPct)+' · 경영권 분쟁 표시 · 오너가 경계(신임도 −25)','warn');
   pushNews(s,{tag:'[공시]',cat:'market',headline:corpNameOf(id)+' 5% 대량보유 공시 — 경영권 분쟁 신호',body:'내 라인이 '+corpNameOf(id)+' 합산 지분 5%를 넘어서며 대량보유상황보고 의무가 발생했다. 오너가 일가가 경계 태세에 들어갔다.',kind:'warn'});
   addTrust(s,id,TRUST_DISCLOSE,'5% 공시');
  }
  if(ns>=2){
   pushFeed(s,'🏛️ '+corpNameOf(id)+' 2단계 — 등기이사 과반 장악! 핵심 보직·경영진 인사권 및 대표이사 해임안 상정 개방','good');
  } else if(ns>=1){
   pushFeed(s,'🎖 '+corpNameOf(id)+' 1단계 — 등기이사(사내이사) 개방! 주총 추천으로 등기이사 1석~ 진입 가능 (현재 '+pct2(stakeOf(s,id).combinedPct)+')','good');
  }
  /* 단계 상승 후 현재 재직 임원 자동 보직 재평가(오너 승인·신임도 충족자) 시도 */
  try{enforcePostsForCorp(s,id);}catch(eE){}
 }
 return ns;
}
/* 오너 신임도·오너 승인 기준으로 보직 적격성 재평가(신규 배정은 ensureCareerPost 래퍼가 관장) */
function enforcePostsForCorp(s,id){
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return;
 var gated=gateActive(s,id);
 if(!gated)return;
 var c=corpState(s,id); var t=c?c.trust:TRUST_DEFAULT;
 for(var uid in pp.nodes){
  var n=pp.nodes[uid]; var c2=n&&n.career; if(!c2||c2.track!=='corp')continue;
  if(corpIdOfCareer(c2)!==id)continue;
  var cur=String(c2.post||''); if(!cur)continue;
  var ty=postTypeOfLabel(cur);
  var allowed = t>=TRUST_LOW && (CORE_POSTS[ty]? (t>=TRUST_HIGH && approvalActive(s,id,'core')) : true);
  if(!allowed){ c2.post=''; if(t>=TRUST_LOW && CORE_POSTS[ty]){ var alt=fallbackGeneralPost(s,n,c2); if(alt)c2.post=alt; } }
 }
}

/* ─────────────────────────── 기업가치 · 매입 비용 ─────────────────────────── */
function valuationOf(s,id){
 id=String(id==null?'':id);
 try{
  var m=s&&s.stocks&&s.stocks[id];
  if(m&&m.shares>0&&m.price>0)return Math.round(m.price*m.shares);
 }catch(e){}
 var cat=catOf(id); var v=VALUATION_BY_CAT[cat]||1.0e12;
 /* 물가연동(설정가 반영) — 심한 변동 없이 게임 물가에 맞춘다 */
 try{var pt=priceOf(s,1);if(pt>0&&Math.abs(pt-1)>0.01)v=Math.round(v*pt);}catch(e2){}
 return Math.round(v);
}
function ownStepOf(id){var t=tierOf(id);return OWN_STEP[t]||OWN_STEP.mid;}
function whiteStepOf(id){var t=tierOf(id);return WHITE_STEP[t]||WHITE_STEP.mid;}
function whiteCostOf(s,id){return Math.round(valuationOf(s,id)*whiteStepOf(id)*WHITE_PREMIUM);}
/* 백기사 매입 상대 — 해당 기업 재직 임원(Lv6+) 우선(최고 직급→충성→능력), 없으면 1차 심복 중 최고 충성 */
function pickWhiteReceiver(s,id){
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return null;
 var best=null,bs=-1;
 for(var uid in pp.nodes){
  var n=pp.nodes[uid]; var c=n&&n.career; if(!c||c.track!=='corp')continue;
  if(corpIdOfCareer(c)!==id)continue;
  var lv=Math.floor(+c.level||0); if(lv<6)continue;
  var sc=lv*1000+clamp(+n.loyalty||0,0,100)*5+(+n.skill||0);
  if(sc>bs){bs=sc;best={uid:uid,name:n.name||'',level:lv};}
 }
 if(best)return best;
 for(var uid2 in pp.nodes){ var n2=pp.nodes[uid2]; if(!n2||(n2.depth||1)!==1)continue; var sc2=clamp(+n2.loyalty||0,0,100); if(sc2>bs){bs=sc2;best={uid:uid2,name:n2.name||'',level:0,fallback:true};} }
 return best;
}

/* ─────────────────────────── 백기사 자금 지원 매입 ─────────────────────────── */
function whiteKnight(s,id,mode,uid){
 id=String(id==null?'':id); mode=(mode==='nominee')?'nominee':'joint';
 var cls=classOf(id); if(!cls)return fail('기업을 찾을 수 없습니다');
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return fail('라인 상태가 없습니다');
 var now=nowOf(s); var g=ensureGov(s);
 var recv=uid?{uid:uid,name:(pp.nodes[uid]&&pp.nodes[uid].name)||'',level:((pp.nodes[uid]&&pp.nodes[uid].career&&pp.nodes[uid].career.level)||0)}:pickWhiteReceiver(s,id);
 if(!recv||!pp.nodes[recv.uid])return fail('백기사 지분을 명의할 심복이 없습니다 — 내 라인에 심복이 필요합니다');
 if(mode==='nominee' && gateActive(s,id)===false && cls.type==='owner' && false){/* noop */}
 var step=whiteStepOf(id); var cost=whiteCostOf(s,id);
 var chk=canAddFriendly(s,id,step,mode); if(!chk.ok)return fail('🚫 '+chk.msg);
 if(playerCash(s)<cost)return fail('자금 부족 — 백기사 매입 '+fmtWon(cost)+' 필요 (보유 '+fmtWon(playerCash(s))+')');
 var paid=payCash(s,cost); if(paid<0)return fail('자금 부족 — '+fmtWon(cost));
 var node=pp.nodes[recv.uid]; var st=ensureNodeStake(node,id,now);
 if(mode==='joint'){
  st.white=+(st.white+step).toFixed(6); st.whiteJointAt=now; g.stats.whiteBuys++; g.stats.whiteJoint++;
  ledgerAdd(s,'정치','[지배구조] 백기사 공동보유 매입 — '+corpNameOf(id)+' '+pct2(step)+' ('+recv.name+' 공동보유)',-paid,[{k:'정치',t:'백기사 자금 지원 · '+recv.name+' → '+corpNameOf(id)+' '+pct2(step)+' (합법 공동보유 · 5% 공시)',a:-paid}]);
  addTrust(s,id,TRUST_WHITE,'합법 백기사 지원');
  pushFeed(s,'🤝 백기사 공동보유 매입 — '+corpNameOf(id)+' '+pct2(step)+' ('+fmtWon(paid)+' · '+recv.name+' 명의) · 합산 지분 '+pct2(stakeOf(s,id).combinedPct),'money');
  var stage=recomputeStage(s,id);
  return ok({mode:mode,uid:recv.uid,name:recv.name,step:step,cost:paid,cash:s.player.cash,combinedPct:stakeOf(s,id).combinedPct,stage:stage,contest:!!corpState(s,id).contest,msg:'🤝 백기사 공동보유 '+pct2(step)+' 매입 — '+corpNameOf(id)+' 합산 지분 '+pct2(stakeOf(s,id).combinedPct)});
 }
 /* 차명(명의신탁) 매입 — 공시 없음 · 노출도↑ · 적발 시 몰수+벌금 */
 st.nominee=+(st.nominee+step).toFixed(6); st.nomineeAt=now; g.stats.whiteBuys++; g.stats.nomineeBuys++;
 addExposure(s,NOMINEE_EXPOSURE);
 ledgerAdd(s,'정치','[지배구조] 차명 매입 — '+corpNameOf(id)+' '+pct2(step)+' ('+recv.name+' 명의)',-paid,[{k:'정치',t:'차명(명의신탁) 매입 · '+recv.name+' → '+corpNameOf(id)+' '+pct2(step)+' · 노출도 +'+NOMINEE_EXPOSURE,a:-paid}]);
 pushFeed(s,'🕵️ 차명 매입 — '+corpNameOf(id)+' '+pct2(step)+' ('+fmtWon(paid)+' · '+recv.name+' 명의) · 공시 없음 · 노출도 +'+NOMINEE_EXPOSURE+' → '+exposureOf(s),'warn');
 return ok({mode:mode,uid:recv.uid,name:recv.name,step:step,cost:paid,cash:s.player.cash,combinedAllPct:stakeOf(s,id).combinedAllPct,exposure:exposureOf(s),msg:'🕵️ 차명 매입 '+pct2(step)+' — '+corpNameOf(id)+' (노출도 +'+NOMINEE_EXPOSURE+')'});
}
function nomineeDetectChance(s,id){
 var st=stakeOf(s,id);
 if(st.nomineePct<=0)return 0;
 var ex=exposureOf(s);
 return clamp(0.04+st.nomineePct*4+ex/300,0.04,0.70);
}
/* 차명 적발 처리 — 몰수(지분 0)·벌금(가치의 25%)·노출+10·신임도−30 */
function catchNominee(s,id,roll,chance){
 var pp=s&&s.proxyPol; var g=ensureGov(s); var now=nowOf(s);
 var forfeited=0,holders=0;
 if(pp&&pp.nodes){
  for(var uid in pp.nodes){ var n=pp.nodes[uid]; var st=n&&n.stakes&&n.stakes[id]; if(!st||!(st.nominee>0))continue;
   forfeited+=st.nominee; st.nominee=0; holders++; }
 }
 var val=valuationOf(s,id); var fine=Math.max(0,Math.round(val*forfeited*NOMINEE_FINE_RATE));
 var p=s.player; var paid=Math.min(Math.max(0,p.cash||0),fine);
 if(paid>0){ p.cash=(p.cash||0)-paid; if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+paid; ledgerAdd(s,'벌금','[지배구조] 차명 매입 적발 — 몰수·벌금 ('+corpNameOf(id)+')',-paid,[{k:'벌금',t:'차명(명의신탁) 적발 · '+corpNameOf(id)+' 지분 '+pct2(forfeited)+' 몰수 + 벌금(가치 25%)',a:-paid}]); }
 addExposure(s,10);
 addTrust(s,id,TRUST_NOMINEE,'차명 적발');
 g.stats.nomineeCaught++;
 var msg='🚨 차명 매입 적발 — '+corpNameOf(id)+' 지분 '+pct2(forfeited)+' 몰수 · 벌금 '+fmtWon(paid)+' · 노출도 +10 → '+exposureOf(s)+' · 신임도 −'+Math.abs(TRUST_NOMINEE);
 pushFeed(s,msg,'bad');
 pushNews(s,{tag:'[속보]',cat:'politics',headline:'차명(명의신탁) 주식 적발 — '+corpNameOf(id)+' 지분 몰수',body:corpNameOf(id)+'의 차명 보유 지분 '+pct2(forfeited)+'가 검찰·국세청 합동 조사에서 적발돼 전량 몰수되고 벌금이 부과됐다.',kind:'bad'});
 return {caught:true,id:id,forfeited:forfeited,holders:holders,fine:paid,exposure:exposureOf(s),roll:roll,chance:chance};
}

/* ─────────────────────────── 등기이사 선임 ─────────────────────────── */
function bestDirectorCandidate(s,id){
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return null;
 var best=null,bs=-1;
 for(var uid in pp.nodes){
  var n=pp.nodes[uid]; var c=n&&n.career; if(!c||c.track!=='corp')continue;
  if(corpIdOfCareer(c)!==id)continue;
  var lv=Math.floor(+c.level||0); if(lv<6||lv>8)continue;
  if(isRegisteredDirector(n))continue;
  var sc=lv*1000+clamp(+n.loyalty||0,0,100)*4+(+n.skill||0);
  if(sc>bs){bs=sc;best={uid:uid,name:n.name||'',level:lv};}
 }
 return best;
}
function directorBlockReason(s,id,uid){
 var cls=classOf(id); if(!cls)return '기업을 찾을 수 없습니다';
 var pp=s&&s.proxyPol; if(!pp)return '라인 상태가 없습니다';
 var node=null,who='';
 if(uid==='me'){ who='본체'; } else { node=pp.nodes[uid]; if(!node)return '라인 노드를 찾을 수 없습니다'; who=node.name||uid; }
 if(uid!=='me'){
  var c=node.career; if(!c||c.track!=='corp'||corpIdOfCareer(c)!==id)return who+'은(는) 이 기업 재직자가 아닙니다';
  var lv=Math.floor(+c.level||0);
  if(lv<6)return '등기이사는 임원(상무 Lv.6) 이상만 — '+who+' 현재 Lv.'+lv+' (미등기·직원)';
  if(lv>=9)return who+'은(는) 이미 대표이사/CEO(등기이사)입니다';
  if(isRegisteredDirector(node))return who+'은(는) 이미 등기이사입니다';
 } else {
  if(corpState(s,id).playerRegDir)return '본체는 이미 등기이사입니다';
  var ps=null;try{ps=HC()&&HC().playerSeat?HC().playerSeat(s):null;}catch(e){}
  if(!ps||ps.track!=='corp'||!((ps.keys||[ps.id]).some(function(k){return String(k)===id;}))||(ps.level||0)<6)return '본체가 이 기업 임원(Lv.6+)으로 재직 중일 때만 등기이사가 될 수 있습니다';
 }
 var bd=boardOf(s,id);
 if(bd.openSeats<=0)return '🎖 등기이사 정원 초과 ('+bd.cap+'석 — 오너측 '+bd.ownerSeats+'석 · 내 사람 '+bd.myDirCount+'석)';
 if(gateActive(s,id)){
  var stage=stageOf(s,id);
  var stakePath = stage>=1;
  var ownerPath = (Math.round(corpState(s,id).trust)>=TRUST_DIRECTOR) && approvalActive(s,id,'director') && bd.ownerRecUsed<1;
  if(!stakePath && !ownerPath){
   var st=stakeOf(s,id); var t=Math.round(corpState(s,id).trust);
   return '🔒 등기이사 잠금 — 합산 지분율 '+pct2(st.combinedPct)+' (5% 미달) · 오너 추천은 신임도 '+t+'/'+TRUST_DIRECTOR+' + [오너 승인 요청] 필요';
  }
 }
 return '';
}
function appointDirector(s,id,uid){
 id=String(id==null?'':id);
 var pp=s&&s.proxyPol; if(!pp)return fail('라인 상태가 없습니다');
 if(!classOf(id))return fail('기업을 찾을 수 없습니다');
 var g=ensureGov(s); var now=nowOf(s);
 if(!uid){ var cand=bestDirectorCandidate(s,id); if(!cand)return fail('등기이사 후보가 없습니다 — 이 기업 재직 임원(상무~부사장, 미등기) 필요'); uid=cand.uid; }
 var why=directorBlockReason(s,id,uid);
 if(why){ g.stats.directorBlocks++; return fail('🚫 '+why); }
 var bd=boardOf(s,id);
 var via='stake';
 if(gateActive(s,id)){
  var stage=stageOf(s,id);
  if(stage>=1)via='stake';
  else via='owner';
 }
 var name='';
 if(uid==='me'){ var cst=corpState(s,id); cst.playerRegDir=true; cst.playerRegDirVia=via; name=(s.player&&s.player.name)||'본체'; }
 else { var node=pp.nodes[uid]; node.career.regDir=true; node.career.regDirVia=via; node.career.regDirAt=now; name=node.name||uid; }
 g.stats.directorsAppointed++;
 pushFeed(s,'🎖 등기이사(사내이사) 선임 — '+name+' → '+corpNameOf(id)+(via==='owner'?' (오너 추천 1석)':' (주총 추천)')+' · 이사회 1표 · 내 사람 '+bd.myDirCount+'→'+(bd.myDirCount+1)+'/'+bd.cap+'석','good');
 var stg=recomputeStage(s,id);
 return ok({uid:uid,name:name,via:via,myDirCount:bd.myDirCount+1,cap:bd.cap,need:bd.need,majority:(bd.myDirCount+1)>=bd.need,stage:stg,msg:'🎖 등기이사 선임 — '+name+' ('+corpNameOf(id)+' · 내 사람 '+(bd.myDirCount+1)+'/'+bd.cap+'석)'});
}

/* ─────────────────────────── 주총 표 대결 · 오너가 해임 ─────────────────────────── */
function controlStageOf(s,id){
 try{var rc=RC();if(rc&&rc.controlAt){var c=rc.controlAt(s,'corp',id,null);if(c)return c.stage;}}catch(e){}
 return 'none';
}
function votePctOf(s,id){
 var st=stakeOf(s,id); var ctl=controlStageOf(s,id);
 var bonus=ctl==='full'?0.10:(ctl==='substantial'?0.05:0);
 var bd=boardOf(s,id); if(bd.majority)bonus+=0.05;
 return {vote:st.combinedAllPct+bonus,stake:st.combinedAllPct,bonus:bonus,controlStage:ctl,boardMajority:bd.majority};
}
function agmCostOf(s){return priceOf(s,AGM_COST_BASE);}
function agmChanceOf(s,id){
 var vp=votePctOf(s,id); var c=corpState(s,id); if(!c)return 0;
 var margin=vp.vote-c.ownerPct;
 var ch=0.60+margin*2.0+(vp.vote>=0.5?0.15:0)+(tempUnlocked(s,id)?0.15:0);
 return clamp(ch,0.55,0.98);
}
function agmPreview(s,id){
 id=String(id==null?'':id);
 var cls=classOf(id); if(!cls)return {owner:false,ready:false,reason:'기업을 찾을 수 없습니다'};
 if(cls.type!=='owner')return {owner:false,ready:false,reason:'소유·경영 분리 기업 — 오너가 없음 (기존 이사회·수뇌부 장악으로 대표이사 진입)'};
 var c=corpState(s,id); if(!c)return {owner:true,ready:false,reason:'상태 없음'};
 if(c.unlocked)return {owner:true,ready:false,reason:'이미 오너가 잠금 해제 완료 (3/3단계)',stage:3};
 var stage=stageOf(s,id); var vp=votePctOf(s,id); var bd=boardOf(s,id);
 var now=nowOf(s);
 var ousted=tempUnlocked(s,id);
 var qualified=(vp.vote>c.ownerPct+1e-9)||(vp.vote>=0.5)||ousted;
 var cdDays=Math.max(0,Math.ceil(((c.agmCdUntil||0)-now)/DAY_MIN));
 var cost=agmCostOf(s);
 var reason='';
 if(stage<2)reason='2단계 이사회 과반 장악 선행 필요 (현재 '+stage+'/3단계 · 등기이사 '+bd.myDirCount+'/'+bd.need+'석)';
 else if(cdDays>0)reason='재도전 쿨다운 D-'+cdDays+'일';
 else if(!qualified)reason='합산 지분(표 대결 '+pct2(vp.vote)+') ≤ 오너가 지분 '+pct1(c.ownerPct)+' — 지분 확대 또는 사법·세무 리스크 퇴진 필요';
 else if(playerCash(s)<cost)reason='주총 캠페인 비용 부족 — '+fmtWon(cost);
 var ready=(stage>=2)&&qualified&&cdDays<=0&&playerCash(s)>=cost;
 return {owner:true,ready:ready,qualified:qualified,stage:stage,vote:vp.vote,stake:vp.stake,bonus:vp.bonus,ownerPct:c.ownerPct,ousted:ousted,chance:agmChanceOf(s,id),cost:cost,cdDays:cdDays,reason:reason,board:bd};
}
function installCeoAfterAgm(s,id){
 /* 최고 직급(Lv.9) 자리 — 비어 있으면 내 라인 임원(Lv.6~8) 중 최고를 대표이사/CEO 로 선임 */
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return null;
 var top=null;
 for(var uid in pp.nodes){ var n=pp.nodes[uid]; var c=n&&n.career; if(c&&c.track==='corp'&&corpIdOfCareer(c)===id&&(Math.floor(+c.level||0)>=9)){ top={uid:uid,name:n.name||'',existing:true}; break; } }
 if(top){ var cst=corpState(s,id); cst.ceoUid=top.uid; return top; }
 var best=null,bs=-1;
 for(var u2 in pp.nodes){ var n2=pp.nodes[u2]; var c2=n2&&n2.career; if(!c2||c2.track!=='corp')continue; if(corpIdOfCareer(c2)!==id)continue;
  var lv=Math.floor(+c2.level||0); if(lv<6||lv>=9)continue;
  var sc=lv*1000+(isRegisteredDirector(n2)?500:0)+clamp(+n2.loyalty||0,0,100)*4+(+n2.skill||0);
  if(sc>bs){bs=sc;best={uid:u2,node:n2,lv:lv};}
 }
 if(!best)return null;
 var c3=best.node.career;
 c3.level=9; c3.lastPromotedAt=nowOf(s); c3.post=''; c3.regDir=true; c3.regDirVia='agm'; c3.regDirAt=nowOf(s);
 try{var hc=HC(); if(hc&&hc.ensureCareerPost)hc.ensureCareerPost(s,best.node,c3);}catch(eP){}
 corpState(s,id).ceoUid=best.uid;
 return {uid:best.uid,name:best.node.name||'',promoted:true,level:9};
}
function agm(s,id){
 id=String(id==null?'':id);
 var preview=agmPreview(s,id);
 if(!preview||!preview.owner)return fail('🚫 '+(preview&&preview.reason||'기업을 찾을 수 없습니다'));
 if(!preview.ready)return fail('🔒 주총 표 대결 불가 — '+preview.reason);
 var c=corpState(s,id); var g=ensureGov(s); var now=nowOf(s); var p=s.player;
 var paid=payCash(s,preview.cost); if(paid<0)return fail('자금 부족 — 주총 캠페인 비용 '+fmtWon(preview.cost));
 ledgerAdd(s,'정치','[지배구조] 주총 표 대결 캠페인 — '+corpNameOf(id),-paid,[{k:'정치',t:'주총 표 대결 · 오너가 해임안 상정 캠페인 ('+corpNameOf(id)+' · 표 대결 '+pct2(preview.vote)+' vs 오너가 '+pct1(preview.ownerPct)+')',a:-paid}]);
 c.agmTries=(c.agmTries||0)+1; g.stats.agmTries++;
 var chance=preview.chance; var roll=h01('b310|agm|'+id+'|'+c.agmTries+'|'+Math.round(preview.vote*1000)+'|'+Math.round(c.ownerPct*1000)+'|'+Math.floor(now/DAY_MIN));
 /* 주총 분쟁 선언 — 오너가 신임도 급락(−30) → 핵심 보직 회수 가능 */
 addTrust(s,id,TRUST_AGM,'주총 분쟁 선언');
 if(roll<chance){
  c.unlocked=true; c.stage=3; c.unlockedAt=now; c.unlockReason=preview.ousted?'risk':'agm'; c.contest=true; g.stats.agmWins++;
  var ceo=null; try{ceo=installCeoAfterAgm(s,id);}catch(eC){}
  var msg='⚖️ 주총 표 대결 승리 — '+corpNameOf(id)+' 오너가 해임·경영권 접수! (표 대결 '+pct2(preview.vote)+' vs 오너가 '+pct1(preview.ownerPct)+' · 성공률 '+Math.round(chance*100)+'%)'+(ceo?(' · 대표이사/CEO '+(ceo.promoted?'선임: ':'기존 유지: ')+ceo.name):'');
  pushFeed(s,msg,'good');
  pushNews(s,{tag:'[속보]',cat:'market',headline:corpNameOf(id)+' 주총 표 대결 — 오너가 해임·경영권 교체',body:'내 라인이 '+corpNameOf(id)+' 주주총회 표 대결에서 승리해 오너가 일가를 해임하고 경영권을 접수했다.',kind:'good'});
  return ok({won:true,id:id,chance:chance,roll:roll,unlocked:true,stage:3,vote:preview.vote,ownerPct:preview.ownerPct,ceo:ceo,cost:paid,cash:p.cash,msg:msg});
 }
 g.stats.agmLosses++; c.agmCdUntil=now+AGM_CD_DAYS*DAY_MIN;
 c.ownerPct=Math.min(0.60,r2(c.ownerPct+AGM_LOSS_OWNER_ADD));
 addExposure(s,AGM_LOSS_EXPOSURE);
 var msgL='⚖️ 주총 표 대결 패배 — '+corpNameOf(id)+' 오너가 방어 (성공률 '+Math.round(chance*100)+'% · 오너가 지분 '+pct1(c.ownerPct)+' · 캠페인 '+fmtWon(paid)+' 소진 · 노출도 +'+AGM_LOSS_EXPOSURE+' · '+AGM_CD_DAYS+'일 쿨다운)';
 pushFeed(s,msgL,'bad');
 return ok({won:false,id:id,chance:chance,roll:roll,unlocked:false,stage:preview.stage,vote:preview.vote,ownerPct:c.ownerPct,cost:paid,cash:p.cash,cooldownUntil:c.agmCdUntil,msg:msgL});
}

/* ─────────────────────────── 사법·세무 리스크 압박 ─────────────────────────── */
function hasProsecutionLine(s){
 try{
  if(s&&s.gov&&s.gov.appointees&&s.gov.appointees.pros)return {ok:true,label:'검찰총장 심복 임명'};
  var pp=s&&s.proxyPol;
  if(pp&&pp.nodes){
   for(var uid in pp.nodes){ var n=pp.nodes[uid]; var c=n&&n.career; if(c&&c.track==='legal'&&Math.floor(+c.level||0)>=5){ return {ok:true,label:'검찰 라인 — '+n.name+' '+(((LC()&&LC().rankNameOf)?LC().rankNameOf(c):'')||('Lv.'+c.level))}; } }
  }
 }catch(e){}
 return {ok:false};
}
function hasTaxLine(s){
 try{
  if(s&&s.gov&&s.gov.appointees&&s.gov.appointees.nts)return {ok:true,label:'국세청장 심복 임명'};
  var p=s&&s.player;
  if(p&&p.certs&&(p.certs.tax_acc||p.certs.cpa_lic))return {ok:true,label:(p.certs.tax_acc?'세무사 자격':'회계사 자격')};
 }catch(e){}
 return {ok:false};
}
function pressurePreview(s,id){
 id=String(id==null?'':id);
 var cls=classOf(id); if(!cls)return {owner:false,ready:false,reason:'기업을 찾을 수 없습니다'};
 if(cls.type!=='owner')return {owner:false,ready:false,reason:'소유·경영 분리 기업 — 오너가 없음'};
 var c=corpState(s,id); if(!c)return {owner:true,ready:false,reason:'상태 없음'};
 if(c.unlocked)return {owner:true,ready:false,reason:'이미 오너가 잠금 해제 완료'};
 var pros=hasProsecutionLine(s),tax=hasTaxLine(s);
 if(!pros.ok&&!tax.ok)return {owner:true,ready:false,reason:'🔒 검찰·국세청 라인 필요 — 검사장(Lv.5+) 이상 심복 또는 검찰총장·국세청장 심복·세무/회계사 자격'};
 var now=nowOf(s); var cdDays=Math.max(0,Math.ceil(((c.pressureCdUntil||0)-now)/DAY_MIN));
 var cost=priceOf(s,PRESS_COST_BASE);
 var chance=clamp(0.30+(pros.ok?0.20:0)+(tax.ok?0.20:0)+(c.trust<TRUST_LOW?0.10:0),0.15,0.90);
 var reason='';
 if(cdDays>0)reason='압박 쿨다운 D-'+cdDays+'일';
 else if(playerCash(s)<cost)reason='자금 부족 — '+fmtWon(cost)+' 필요';
 var ready=cdDays<=0&&playerCash(s)>=cost;
 return {owner:true,ready:ready,reason:reason,cost:cost,chance:chance,pros:pros,tax:tax,cdDays:cdDays,ownerPct:c.ownerPct};
}
function pressure(s,id){
 id=String(id==null?'':id);
 var pv=pressurePreview(s,id);
 if(!pv||!pv.owner)return fail('🚫 '+(pv&&pv.reason||'오너가 기업이 아닙니다'));
 if(!pv.ready)return fail('🔒 사법·세무 리스크 압박 불가 — '+pv.reason);
 var c=corpState(s,id); var g=ensureGov(s); var now=nowOf(s); var p=s.player;
 var paid=payCash(s,pv.cost); if(paid<0)return fail('자금 부족 — '+fmtWon(pv.cost));
 ledgerAdd(s,'정치','[지배구조] 사법·세무 리스크 압박 — '+corpNameOf(id),-paid,[{k:'정치',t:'오너가 횡령·배임·상속세 위기 공작 ('+corpNameOf(id)+' · '+(pv.pros.ok?pv.pros.label:'')+(pv.tax.ok?' / '+pv.tax.label:'')+')',a:-paid}]);
 c.pressureTries=(c.pressureTries||0)+1; g.stats.pressureTries++;
 var roll=h01('b310|press|'+id+'|'+c.pressureTries+'|'+Math.round(c.trust*10)+'|'+Math.round(c.ownerPct*1000)+'|'+Math.floor(now/DAY_MIN));
 /* 압박 시도 자체로 오너가 신임도 −20 */
 addTrust(s,id,TRUST_PRESSURE,'사법·세무 압박 시도');
 if(roll<pv.chance){
  var before=c.ownerPct;
  c.ownerPct=Math.max(0.05,r2(c.ownerPct*(1-PRESS_TRUST_OWNER_DROP)));
  c.ownerOusted=true; c.ownerOustedUntil=now+PRESS_TEMP_UNLOCK_DAYS*DAY_MIN;
  c.pressureCdUntil=now+PRESS_CD_DAYS*DAY_MIN;
  g.stats.pressureWins++;
  addExposure(s,PRESS_EXPOSURE_OK);
  var msg='⚖️ 사법·세무 리스크 적중 — '+corpNameOf(id)+' 오너가 횡령·배임/상속세 위기! 오너가 지분 '+pct1(before)+'→'+pct1(c.ownerPct)+' · '+PRESS_TEMP_UNLOCK_DAYS+'일 임시 잠금 해제 (오너 퇴진) · 노출도 +'+PRESS_EXPOSURE_OK+' → '+exposureOf(s);
  pushFeed(s,msg,'good');
  pushNews(s,{tag:'[속보]',cat:'politics',headline:corpNameOf(id)+' 오너가 횡령·배임 의혹 — 지분 매각·경영 공백',body:corpNameOf(id)+' 오너가 일가가 횡령·배임 및 상속세 체납 의혹으로 수사에 들어가며 지분 '+pct1(c.ownerPct)+'를 처분하고 경영 일선에서 물러섰다. '+PRESS_TEMP_UNLOCK_DAYS+'일간 오너가 잠금이 임시 해제된다.',kind:'warn'});
  try{recomputeStage(s,id);}catch(eR){}
  return ok({success:true,id:id,chance:pv.chance,roll:roll,ownerPctBefore:before,ownerPct:c.ownerPct,ownerOusted:true,ownerOustedUntil:c.ownerOustedUntil,exposure:exposureOf(s),cost:paid,cash:p.cash,msg:msg});
 }
 c.pressureCdUntil=now+PRESS_CD_DAYS*DAY_MIN;
 addExposure(s,PRESS_EXPOSURE_FAIL);
 var msgF='⚖️ 사법·세무 압박 실패 — '+corpNameOf(id)+' 오너가 역공 (성공률 '+Math.round(pv.chance*100)+'% · 노출도 +'+PRESS_EXPOSURE_FAIL+' → '+exposureOf(s)+' · '+PRESS_CD_DAYS+'일 쿨다운)';
 pushFeed(s,msgF,'bad');
 return ok({success:false,id:id,chance:pv.chance,roll:roll,ownerPct:c.ownerPct,exposure:exposureOf(s),cost:paid,cash:p.cash,cooldownUntil:c.pressureCdUntil,msg:msgF});
}

/* ─────────────────────────── 신임도 상승 액션 ─────────────────────────── */
function defendOwner(s,id){
 id=String(id==null?'':id);
 var cls=classOf(id); if(!cls||cls.type!=='owner')return fail('오너가 기업이 아닙니다');
 if(!gateActive(s,id))return fail('오너가 잠금이 해제된 상태 — 방어할 오너가 없습니다');
 var c=corpState(s,id); var now=nowOf(s);
 var cd=Math.max(0,Math.ceil(((c.defendAt||0)+DEFEND_CD_DAYS*DAY_MIN-now)/DAY_MIN));
 if(cd>0)return fail('오너가 리스크 방어 쿨다운 D-'+cd+'일');
 var cost=priceOf(s,DEFEND_COST_BASE);
 var paid=payCash(s,cost); if(paid<0)return fail('자금 부족 — '+fmtWon(cost));
 var g=ensureGov(s); g.stats.defendUses++; c.defendAt=now;
 ledgerAdd(s,'정치','[지배구조] 오너가 리스크 방어 — '+corpNameOf(id),-paid,[{k:'정치',t:'오너가 법무·세무·언론 리스크 방어 지원 ('+corpNameOf(id)+')',a:-paid}]);
 var after=addTrust(s,id,TRUST_DEFEND,'오너가 리스크 방어');
 var msg='🛡 오너가 리스크 방어 — '+corpNameOf(id)+' ('+fmtWon(paid)+' · 신임도 +'+TRUST_DEFEND+' → '+Math.round(after)+'/100)';
 pushFeed(s,msg,'good');
 return ok({trust:after,delta:TRUST_DEFEND,cost:paid,cash:s.player.cash,msg:msg});
}
function marriageAlliance(s,id){
 id=String(id==null?'':id);
 var cls=classOf(id); if(!cls||cls.type!=='owner')return fail('오너가 기업이 아닙니다');
 if(!gateActive(s,id))return fail('오너가 잠금이 해제된 상태 — 정략혼 대상이 아닙니다');
 var p=s.player; var hasFam=!!(p&&(p.spouse||(p.children&&p.children.length)));
 if(!hasFam)return fail('정략혼 상대가 없습니다 — 배우자 또는 자녀가 필요합니다');
 var c=corpState(s,id); var now=nowOf(s);
 if(c.marriageAt)return fail('이미 '+corpNameOf(id)+' 오너가와 혼맥을 맺었습니다');
 var cost=priceOf(s,MARRY_COST_BASE);
 var paid=payCash(s,cost); if(paid<0)return fail('자금 부족 — 혼수·예단 '+fmtWon(cost));
 var g=ensureGov(s); g.stats.marriages++; c.marriageAt=now;
 ledgerAdd(s,'가족','[지배구조] 정략혼 — '+corpNameOf(id)+' 오너가 혼맥',-paid,[{k:'가족',t:'오너가 일가와 정략혼 (혼수·예단 · '+corpNameOf(id)+')',a:-paid}]);
 var after=addTrust(s,id,TRUST_MARRY,'정략혼');
 var msg='💍 정략혼 — '+corpNameOf(id)+' 오너가 일가와 혼맥 ('+fmtWon(paid)+' · 신임도 +'+TRUST_MARRY+' → '+Math.round(after)+'/100)';
 pushFeed(s,msg,'good');
 return ok({trust:after,delta:TRUST_MARRY,cost:paid,cash:s.player.cash,msg:msg});
}
function addContribTrust(s,id,delta,reason){
 /* 실적 기여 등 소규모 신임도 상승 훅(외부 연동용) */
 return addTrust(s,id,delta,reason);
}

/* ─────────────────────────── B278 자리 물려주기 — 오너에게 승계 추천 ─────────────────────────── */
function ownerSuccChance(trust){
 trust=clamp(Math.floor(+trust||0),0,100);
 if(trust<TRUST_LOW)return 0.10+(trust/39)*0.05;                 /* 0→10% · 39→15% */
 if(trust<TRUST_HIGH)return 0.35+((trust-40)/29)*0.25;           /* 40→35% · 69→60% */
 if(trust<TRUST_DIRECTOR)return 0.75+((trust-70)/14)*0.10;       /* 70→75% · 84→85% */
 if(trust<TRUST_FULL)return 0.92+((trust-85)/4)*0.04;            /* 85→92% · 89→96% */
 return 1.0;                                                     /* 90+ → 100% 확정 */
}
function ownerSuccChancePct(trust){var c=ownerSuccChance(trust);return (c>=1)?'확정 100%':(Math.round(c*100)+'%');}
/* 승계 자리가 오너가 게이트 대상인지 — corp · 오너가 기업 · 게이트 유효 · Lv.6~8 자리 */
function ownerGatedSeatInfo(s,seat){
 try{
  if(!seat||seat.track!=='corp')return null;
  var id=String(seat.entityId||''); if(!id||!isOwnerCorp(id))return null;
  if(!gateActive(s,id))return null;
  var lv=Math.floor(+seat.level||0); if(lv<6||lv>8)return null;
  return {id:id,level:lv,isCore:postIsCoreLabel(seat.post||'')};
 }catch(e){return null;}
}
function ownerSuccPreview(s,uid,seatId){
 var pp=s&&s.proxyPol; if(!pp)return {gated:false,reason:'상태 없음'};
 var succ=SUCC(); if(!succ||!succ._t)return {gated:false,reason:'승계 모듈 없음'};
 var seat=succ._t.findSeat(pp,seatId); if(!seat)return {gated:false,reason:'빈 자리를 찾을 수 없습니다'};
 var info=ownerGatedSeatInfo(s,seat); if(!info)return {gated:false,seat:seat};
 var c=corpState(s,info.id); var trust=Math.round(c.trust);
 var now=nowOf(s); var cd=Math.max(0,Math.ceil(((c.succCdUntil||0)-now)/DAY_MIN));
 var cands=succ._t.candidatesFor(s,pp,seat);
 var okCand=false, candName='';
 for(var i=0;i<cands.length;i++){ if(cands[i].uid===uid){ okCand=true; candName=cands[i].name; break; } }
 var topBlocked=(Math.floor(+seat.level||0)>=9);
 var reason='';
 if(topBlocked)reason='대표이사/CEO 자리 — 오너가 잠금 해제(3/3단계) 전에는 승계 불가';
 else if(!okCand)reason='후보 자격 없음 — 같은 계통 하위 심복·동일 트랙·더 낮은 직급만';
 else if(cd>0)reason='다음 추천 쿨다운 D-'+cd+'일';
 return {gated:true,id:info.id,seatId:seatId,uid:uid,name:candName,trust:trust,chance:ownerSuccChance(trust),chanceTxt:ownerSuccChancePct(trust),cdDays:cd,ready:okCand&&cd<=0&&!topBlocked,reason:reason,isCore:info.isCore,level:info.level};
}
/* [👑 오너에게 승계 추천] — 신임도 확률 판정. 승인 시 정상 승계 + 오너 승인 마커 / 거절 시 신임도 −2 + 쿨다운 */
function ownerSuccRecommend(s,uid,seatId){
 var pv=ownerSuccPreview(s,uid,seatId);
 if(!pv.gated)return null; /* 게이트 대상 아님 — 호출측이 일반 승계 경로로 보냄 */
 if(!pv.ready)return fail('👑 오너에게 승계 추천 불가 — '+(pv.reason||'조건 미달'));
 var pp=s.proxyPol; var c=corpState(s,pv.id); var g=ensureGov(s); var now=nowOf(s); var succ=SUCC();
 var seat=succ._t.findSeat(pp,seatId);
 var node=pp.nodes[uid]; if(!node)return fail('라인 노드를 찾을 수 없습니다');
 c.succTries=(c.succTries||0)+1; g.stats.succTries++;
 var roll=h01('b310|osucc|'+pv.id+'|'+seatId+'|'+uid+'|'+c.succTries+'|'+Math.round(chance*1000)+'|'+Math.floor(now/DAY_MIN));
 var chance=pv.chance; var win=(chance>=1)||(roll<chance);
 if(!win){
  g.stats.succLoss++; c.succCdUntil=now+SUCC_CD_DAYS*DAY_MIN;
  if(node.career)node.career.succRecRejectedAt=now;
  addTrust(s,pv.id,TRUST_SUCC_REJECT,'승계 추천 거절');
  pushFeed(s,'👑 오너에게 승계 추천 — 거절 ('+node.name+' → '+corpNameOf(pv.id)+' Lv.'+pv.level+' · 확률 '+Math.round(chance*100)+'% · 신임도 −'+Math.abs(TRUST_SUCC_REJECT)+' → '+Math.round(corpState(s,pv.id).trust)+' · 쿨다운 '+SUCC_CD_DAYS+'일) — 오너가 자체 인사를 검토합니다','warn');
  return ok({approved:false,rolled:false,id:pv.id,uid:uid,name:node.name,chance:chance,roll:roll,trust:corpState(s,pv.id).trust,cooldownUntil:c.succCdUntil,msg:'👑 승계 추천 거절 — 확률 '+Math.round(chance*100)+'% · 신임도 −'+Math.abs(TRUST_SUCC_REJECT)+' · 쿨다운 '+SUCC_CD_DAYS+'일 (확률 '+Math.round(ownerSuccChance(corpState(s,pv.id).trust)*100)+'%)'});
 }
 /* 승인 → 오너 승인 마커 + 승계 실행 */
 c.approvals=c.approvals||{};
 c.approvals.exec={at:now,until:now+APPROVAL_DAYS*DAY_MIN};
 if(pv.isCore || pv.level>=6)c.approvals.core={at:now,until:now+APPROVAL_DAYS*DAY_MIN};
 var res=null;
 try{res=succ.giveSeat(s,uid,seatId,{mode:'manual'});}catch(eG){res=fail('승계 처리 오류: '+((eG&&eG.message)||eG));}
 if(!res||!res.ok){
  /* 승계 자체가 다른 사유로 막힘 — 승인 마커는 남기지 않는다 */
  if(res&&res.msg)pushFeed(s,'👑 오너에게 승계 추천 — 승인됐지만 승계 불가: '+res.msg,'warn');
  return res||fail('승계 실패');
 }
 g.stats.succWins++;
 var c2=node.career; if(c2){ c2.ownerApproved=true; c2.ownerApprovedAt=now; c2.ownerApprovedVia='succession'; c2.ownerApprovedTrust=Math.round(c.trust); }
 pushFeed(s,'👑 오너에게 승계 추천 — 승인! '+node.name+' → '+corpNameOf(pv.id)+' Lv.'+pv.level+' (확률 '+Math.round(chance*100)+'% · 신임도 '+Math.round(c.trust)+' · 오너 승인 마커 부여)','good');
 return ok({approved:true,rolled:true,given:true,id:pv.id,uid:uid,name:node.name,chance:chance,roll:roll,trust:c.trust,careerLabel:(res&&res.careerLabel)||'',msg:'👑 오너 승인 승계 — '+node.name+' → '+((res&&res.careerLabel)||'')+' (확률 '+Math.round(chance*100)+'%)'});
}

/* ─────────────────────────── 차단 사유 (승진·특채·자동승진·자리승계 단일 관문) ─────────────────────────── */
function lockMsg(s,id,stage){
 var c=corpState(s,id); var cls=classOf(id); var st=stakeOf(s,id);
 var nm=corpNameOf(id);
 if(stage>=3)return '';
 if(stage>=2){
  var vp=votePctOf(s,id);
  return '🔒 오너가 잠금 (2/3단계) — '+nm+' 대표이사/CEO 는 합산 지분 > 오너가 지분('+pct1(c.ownerPct)+') 또는 사법·세무 리스크 퇴진 + 주총 표 대결 승리 필요 (현재 표 대결 '+pct2(vp.vote)+')';
 }
 if(stage>=1){
  var bd=boardOf(s,id);
  return '🔒 오너가 잠금 (1/3단계) — 다음 해제: 등기이사 과반 '+bd.need+'석 확보 (현재 내 사람 '+bd.myDirCount+'/'+bd.cap+'석)';
 }
 return '🔒 오너가 잠금 (0/3단계) — '+nm+' 대표이사/CEO 는 '+((cls&&cls.ownerLabel)||'오너가')+' 점유 (지분 '+pct1(c.ownerPct)+') · 다음 해제: 합산 지분율 5% 달성 (현재 '+pct2(st.combinedPct)+') → 1단계 등기이사';
}
function govBlockReason(s,c,lv,excludeUid){
 try{
  if(!s||!c||c.track!=='corp')return '';
  lv=Math.floor(+lv||0); if(lv<6)return '';
  var id=corpIdOfCareer(c); if(!id)return '';
  var cls=classOf(id); if(!cls||cls.type!=='owner')return '';
  var cst=corpState(s,id); if(!cst)return '';
  if(cst.unlocked)return '';
  var stage=stageOf(s,id);
  if(lv>=9){
   if(stage>=3)return '';
   if(stage>=2 && tempUnlocked(s,id))return '';    /* 오너 퇴진 기간 — 임시 잠금 해제(취임 시 3단계 확정) */
   return lockMsg(s,id,stage);
  }
  /* Lv.6~8 — 임원(미등기) 진입·승진: 오너 승인 게이트(오너가 잠금 유효 시) */
  if(gateActive(s,id)){
   if(!approvalActive(s,id,'exec')){
    var t=Math.round(cst.trust); var thr=approvalThreshold('exec');
    return '🔒 오너 승인 필요 (신임도 '+t+'/'+thr+')'+(t>=thr?' — [오너 승인 요청] 통과 후 승진 가능':'');
   }
  }
  return '';
 }catch(e){return '';}
}

/* ─────────────────────────── 심복 지분 자동 적립 패스 (월간) ─────────────────────────── */
function esopRateFor(lv){lv=Math.floor(+lv||0);return ESOP_RATE[lv]||0;}
function grantEsop(s,node,c,st,now,g){
 if(!st||!c)return 0;
 var lv=Math.floor(+c.level||0); var rate=esopRateFor(lv); if(!(rate>0))return 0;
 if(!st.lastEsopAt)st.lastEsopAt=now;
 var years=Math.floor((now-(st.lastEsopAt||now))/YEAR_MIN);
 if(years<=0)return 0;
 var id=corpIdOfCareer(c); var delta=rate*years;
 var chk=canAddFriendly(s,id,delta,'esop'); if(!chk.ok){ st.lastEsopAt=now; return 0; }
 st.esop=+(st.esop+delta).toFixed(6);
 st.lastEsopAt=(st.lastEsopAt||now)+years*YEAR_MIN;
 if(g)g.stats.esopGrants++;
 return delta;
}
function ownFundsBuy(s,node,c,st,now,g){
 if(!st||!c)return 0;
 var lv=Math.floor(+c.level||0); if(lv<6)return 0;
 if(now-(st.lastOwnAt||0) < OWN_CD_DAYS*DAY_MIN)return 0;
 if((node.funds||0)<OWN_COST_FUNDS)return 0;
 var id=corpIdOfCareer(c); var delta=ownStepOf(id);
 var chk=canAddFriendly(s,id,delta,'own'); if(!chk.ok)return 0;
 node.funds=Math.max(0,Math.round(((node.funds||0)-OWN_COST_FUNDS)*10)/10);
 st.own=+(st.own+delta).toFixed(6); st.lastOwnAt=now;
 if(g)g.stats.ownBuys++;
 return delta;
}
function onCareerLevelUp(s,node,beforeLv,afterLv){
 try{
  var c=node&&node.career; if(!c||c.track!=='corp')return null;
  var id=corpIdOfCareer(c); if(!id||!classOf(id))return null;
  var g=ensureGov(s); var now=nowOf(s); var cst=corpState(s,id);
  var out={id:id,trust:0,unlocked:false};
  if(afterLv>beforeLv && beforeLv>=5 && isOwnerCorp(id)){
   out.trust=addTrust(s,id,TRUST_PROMOTE*(afterLv-beforeLv),'정상 승진');
  }
  if(afterLv>=9 && beforeLv<9){
   c.regDir=true; c.regDirVia=c.regDirVia||'ceo'; c.regDirAt=c.regDirAt||now;
   if(isOwnerCorp(id) && !cst.unlocked){
    cst.unlocked=true; cst.stage=3; cst.unlockedAt=now; cst.unlockReason=tempUnlocked(s,id)?'ousted':'promotion'; cst.contest=true;
    out.unlocked=true;
    pushFeed(s,'🔓 오너가 잠금 해제 — '+corpNameOf(id)+' 대표이사/CEO 취임 ('+node.name+') · 오너 승인 게이트 해제','good');
   }
  }
  return out;
 }catch(e){return null;}
}
function runPass(s,g,now){
 var pp=s&&s.proxyPol; if(!pp||!pp.nodes)return {esop:0,own:0,nominee:0};
 var out={esop:0,own:0,nominee:0,caught:0,levelUps:0};
 var corpSet={};
 for(var uid in pp.nodes){
  var n=pp.nodes[uid]; var c=n&&n.career; if(!c||!c.track)continue;
  if(c.track!=='corp'){
   /* 비corp 커리어도 _seen 갱신(이직 대비) */
   g._seen[uid]={c:'#'+c.track,lv:Math.floor(+c.level||1)};
   continue;
  }
  var id=corpIdOfCareer(c); if(!id||!classOf(id))continue;
  var lv=Math.floor(+c.level||1);
  /* 승진 감지(자동 승진 B275 등) — 신임도 상승·CEO 취임 확정 */
  var prev=g._seen[uid];
  if(prev && prev.c===id && lv>prev.lv){ out.levelUps++; var r=onCareerLevelUp(s,n,prev.lv,lv); }
  g._seen[uid]={c:id,lv:lv};
  if(lv>=6){
   var st=ensureNodeStake(n,id,now);
   var de=grantEsop(s,n,c,st,now,g); if(de){out.esop++; var cstS=corpState(s,id); if(cstS&&!cstS.contest){ /* 조용히 누적 */ } }
   var do2=ownFundsBuy(s,n,c,st,now,g); if(do2)out.own++;
  }
  corpSet[id]=1;
 }
 /* 단계 재평가 + 차명 적발 판정 */
 for(var cid in corpSet){
  try{recomputeStage(s,cid);}catch(eR){}
  var stk=stakeOf(s,cid);
  if(stk.nomineePct>0){
   var ch=nomineeDetectChance(s,cid);
   var period=Math.floor(now/(RUN_PASS_DAYS*DAY_MIN));
   var roll=h01('b310|nomdet|'+cid+'|'+period);
   if(roll<ch){ try{catchNominee(s,cid,roll,ch); out.caught++; out.nominee++;}catch(eN){} }
  }
  /* 오너 퇴진 임시 잠금 해제 종료 처리 */
  var cc=corpState(s,cid);
  if(cc && cc.ownerOusted && now>=(cc.ownerOustedUntil||0)){
   cc.ownerOusted=false;
   if(!cc.unlocked)pushFeed(s,'⏳ '+corpNameOf(cid)+' 오너 퇴진 임시 잠금 해제 종료 — 오너가 잠금 복귀 (지분 '+pct1(cc.ownerPct)+')','warn');
  }
 }
 /* 미방문 오너 증시 corp의 nominee·퇴진 만료도 확인(노드 없는 기업) */
 for(var id2 in g.corps){
  var st2=g.corps[id2]; if(!st2)continue;
  if(st2.ownerOusted && now>=(st2.ownerOustedUntil||0)){ st2.ownerOusted=false; }
 }
 return out;
}
function dailyTick(s,d){
 try{
  if(!s||!s.player||!s.proxyPol||!s.proxyPol.nodes)return null;
  var g=ensureGov(s); if(!g)return null;
  var now=nowOf(s);
  if(now<(g.nextPassAt||0))return null;
  g.nextPassAt=now+RUN_PASS_DAYS*DAY_MIN;
  g.lastPassAt=now;
  return runPass(s,g,now);
 }catch(e){return null;}
}

/* ─────────────────────────── UI (360px 좁은 화면 · 넘침 0) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('cg310-css'))return;
  var st=document.createElement('style');st.id='cg310-css';
  st.textContent=
   '.px-card .cg310{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:8px;padding:4px 6px;margin:4px 0 2px;font-size:10.5px;line-height:1.45;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .cg310-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;font-weight:800;font-size:11px}'+
   '.px-card .cg310-badge{display:inline-block;max-width:100%;white-space:normal;font-size:10px;padding:0 5px;border-radius:6px;border:1px solid var(--fill,#2a2f3a);background:rgba(255,255,255,.05);line-height:1.5;font-weight:800}'+
   '.px-card .cg310-badge.cg310-lock{color:#fbbf24;border-color:#7a5a1a}'+
   '.px-card .cg310-badge.cg310-open{color:#4ade80;border-color:#2f5d3a}'+
   '.px-card .cg310-badge.cg310-disp{color:#93c5fd;border-color:#2b4a6f}'+
   '.px-card .cg310-badge.cg310-trust{color:#c4b5fd;border-color:#4c3f7a}'+
   '.px-card .cg310-row{display:block;width:100%;max-width:100%;box-sizing:border-box;font-size:10.5px;line-height:1.45;color:var(--fg,#e5e7eb);overflow-wrap:anywhere;word-break:break-word;margin:1px 0}'+
   '.px-card .cg310-sub{display:block;width:100%;max-width:100%;box-sizing:border-box;font-size:10px;line-height:1.4;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere;word-break:break-word;margin:1px 0}'+
   '.px-card .cg310-sub.cg310-warn{color:#fbbf24}'+
   '.px-card .cg310-sub.cg310-good{color:#4ade80}'+
   '.px-card .cg310-act{display:block;width:100%;min-width:0;margin-top:4px}'+
   '.px-card .cg310-act>summary{list-style:none;cursor:pointer}'+
   '.px-card .cg310-act>summary::-webkit-details-marker{display:none}'+
   '.px-card .cg310-btns{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;width:100%;min-width:0}'+
   '.px-card .cg310-btns .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:5px 8px;font-size:10.5px;text-align:left;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .cg310-btns .chip.px-danger{color:#ff8a8a;border-color:#7a3030}'+
   '.px-card .cg310-node{font-size:10px;line-height:1.4;color:#c4b5fd;overflow-wrap:anywhere;word-break:break-word;margin:2px 0 0}'+
   '.px-card .cg310-os{border-top:1px dashed var(--fill,#2a2f3a);padding:4px 0 2px;margin-top:3px;min-width:0}'+
   '.px-card .cg310-os-t{font-size:11px;line-height:1.35;overflow-wrap:anywhere;font-weight:800}'+
   '.px-card .cg310-os-b{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere}'+
   '.px-card .cg310-os-btns{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;width:100%;min-width:0}'+
   '.px-card .cg310-os-btns .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:4px 7px;font-size:10.5px;text-align:left;overflow-wrap:anywhere;word-break:break-word}';
  document.head.appendChild(st);
 }catch(e){}
}
function nextStageText(s,id,stage){
 var c=corpState(s,id); var st=stakeOf(s,id); var bd=boardOf(s,id);
 if(stage>=3)return '오너가 잠금 해제 완료 — 대표이사/CEO 취임 가능 (오너 승인 게이트 해제)';
 if(stage>=2){
  var vp=votePctOf(s,id);
  return '합산 지분 > 오너가 지분 (표 대결 '+pct2(vp.vote)+' vs 오너가 '+pct1(c.ownerPct)+') 또는 사법·세무 퇴진 + 주총 표 대결 승리 → 3단계 오너가 교체';
 }
 if(stage>=1){
  return '등기이사 과반 '+bd.need+'석 확보 (현재 내 사람 '+bd.myDirCount+'/'+bd.cap+'석) → 2단계 이사회 장악 (인사권·해임안 상정)';
 }
 return '합산 지분율 5% 달성 (현재 '+pct2(st.combinedPct)+') → 1단계 등기이사 개방';
}
function postLockText(s,id){
 var c=corpState(s,id); var t=Math.round(c.trust); var b=trustBand(t);
 if(!gateActive(s,id))return '오너 승인 게이트 해제 — 임원·핵심 보직·등기이사 제한 없음';
 if(b==='low')return '보직 잠금: 핵심 보직(사업부장·본부장·실장)+일반 보직 모두 잠금(한직) · 오너 추천 등기이사 불가 · 다음: 40+ 일반 보직 개방';
 if(b==='mid')return '보직 잠금: 일반 보직(팀장·지점장·지사장) 열림 · 핵심 보직(사업부장·본부장·실장) 잠금 · 다음: 70+ 핵심 보직 개방(오너 승인 필요)';
 if(b==='high')return '보직 잠금: 핵심 보직 개방(오너 승인 시) · 다음: 85+ 오너 추천 등기이사 1석 개방';
 return '보직 잠금: 핵심 보직 열림 · 오너 추천 등기이사 1석 개방(오너 승인 시)';
}
function mkBtn(k,id,label,extra,disabled,cls){
 var at=''; for(var key in (extra||{}))at+=' data-'+key+'="'+esc(extra[key])+'"';
 return '<button type="button" class="chip sm '+(cls||'')+'" data-a="pxAct" data-k="'+esc(k)+'" data-id="'+esc(id)+'"'+at+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
}
function cardHtml(s,prof){
 try{
  if(!s||!s.player||!prof||prof.track!=='corp')return '';
  var id=String(prof.id==null?'':prof.id); var cls=classOf(id); if(!cls)return '';
  injectCss();
  var c=corpState(s,id); if(!c)return '';
  var st=stakeOf(s,id); var bd=boardOf(s,id); var stage=stageOf(s,id); var tr=Math.round(c.trust);
  var isOwner=cls.type==='owner';
  var locked=isOwner && stage<3 && !tempUnlocked(s,id);
  var gated=gateActive(s,id);
  var nm=corpNameOf(id);
  var h='<div class="cg310" data-cg310-card="'+esc(id)+'" data-cg310-type="'+esc(cls.type)+'" data-cg310-stage="'+stage+'" data-cg310-locked="'+(locked?1:0)+'" data-cg310-gated="'+(gated?1:0)+'" data-cg310-owner-pct="'+pctNum(c.ownerPct)+'" data-cg310-my="'+pctNum(st.myPct)+'" data-cg310-friendly="'+pctNum(st.friendlyPct)+'" data-cg310-combined="'+pctNum(st.combinedPct)+'" data-cg310-trust="'+tr+'" data-cg310-dirs="'+bd.myDirCount+'" data-cg310-dircap="'+bd.cap+'">';
  /* 헤더 — 지배구조 유형 + 단계 배지 + 오너가 신임도 배지 */
  h+='<div class="cg310-h"><span>🏛️ 지배구조</span>';
  if(isOwner){
   h+='<span class="cg310-badge '+(locked?'cg310-lock':'cg310-open')+'" data-cg310-stage-badge="1" data-cg310-stage="'+stage+'">'+(locked?('🔒 오너가 잠금 '+stage+'/3단계'):'🔓 오너가 잠금 해제 3/3단계')+'</span>';
   h+='<span class="cg310-badge cg310-trust" data-cg310-trust-badge="1" data-cg310-band="'+trustBand(tr)+'">🤝 오너가 신임도 '+tr+'/100 ('+trustBandLabel(tr)+')</span>';
  }else{
   h+='<span class="cg310-badge cg310-disp" data-cg310-stage-badge="1" data-cg310-stage="3">🏦 소유·경영 분리 (오너가 없음)</span>';
  }
  h+='</div>';
  /* 지분율 · 우호지분 */
  h+='<div class="cg310-row" data-cg310-stake="1">📊 합산 지분 <b>'+pct2(st.combinedPct)+'</b> — 내 지분 '+pct2(st.myPct)+' + 심복 우호지분 '+pct2(st.friendlyPct)+' (스톡옵션 '+pct2(st.esopPct)+' · 자체매입 '+pct2(st.ownPct)+' · 백기사 '+pct2(st.whitePct)+')'+(st.nomineePct>0?(' · 차명 '+pct2(st.nomineePct)):'')+(isOwner?(' · <b>오너가 '+pct1(c.ownerPct)+'</b>'):'')+'</div>';
  /* 단계 · 다음 해제 조건 1줄 */
  if(isOwner){
   if(stage>=3){
    h+='<div class="cg310-row" data-cg310-next="1">🔓 <b>오너가 잠금 해제 3/3단계</b> — '+esc(nextStageText(s,id,stage))+'</div>';
   }else{
    h+='<div class="cg310-row" data-cg310-next="1">'+(locked?'🔒':'🔓')+' <b>오너가 잠금 '+stage+'/3단계</b> — 다음 해제: '+esc(nextStageText(s,id,stage))+'</div>';
   }
   if(tempUnlocked(s,id))h+='<div class="cg310-sub cg310-warn" data-cg310-ousted="1">⚖️ 사법·세무 리스크로 오너 퇴진 — '+Math.max(0,Math.ceil(((c.ownerOustedUntil||0)-nowOf(s))/DAY_MIN))+'일간 임시 잠금 해제 (대표이사 취임·주총 해임안 상정 가능)</div>';
  }else{
   h+='<div class="cg310-row" data-cg310-next="1">🏦 소유·경영 분리 — 오너가 없음 · 기존 이사회·수뇌부 장악으로 대표이사/CEO 진입 (등기이사 정원 '+bd.cap+'석)</div>';
  }
  /* 등기이사 현황 */
  var viaTxt=''; if(bd.myDirCount>0){ var vv={}; bd.dirs.forEach(function(d){ vv[d.via]=(vv[d.via]||0)+1; }); viaTxt=' ('+Object.keys(vv).map(function(k){return (k==='owner'?'오너 추천 ':k==='agm'?'주총 ':k==='ceo'?'대표이사 ':'주총 추천 ')+vv[k];}).join(' · ')+')'; }
  h+='<div class="cg310-row" data-cg310-board="1">🎖 등기이사 '+bd.myDirCount+'/'+bd.cap+'석 (정원 '+bd.cap+' · 오너측 '+bd.ownerSeats+'석 · 내 라인 개방 '+bd.lineSeatsMax+'석) — 과반 '+bd.need+'석 '+(bd.majority?'✅ <b>이사회 과반 장악</b>':'미달 · '+Math.max(0,bd.need-bd.myDirCount)+'석 부족')+' · 미등기 임원 '+bd.unregExecs+'명(이사회 표결권 없음)'+viaTxt+'</div>';
  /* 오너가 신임도 + 보직 잠금 상태 + 두 전략 루트 */
  if(isOwner){
   h+='<div class="cg310-sub" data-cg310-postlock="1">'+esc(postLockText(s,id))+'</div>';
   h+='<div class="cg310-sub" data-cg310-routes="1">🧭 두 루트: ① 충신 — 오너가 신임도↑ → 핵심 보직·오너 추천 등기이사  ② 지분 — 합산 5%→등기이사→과반→주총으로 오너가 밀어내기</div>';
  }
  /* 액션 (접힘) */
  h+='<details class="cg310-act" data-cg310-act="1"><summary class="chip sm">⚙️ 지배구조 액션 — 승인·등기이사·백기사·주총·압박</summary><div class="cg310-btns">';
  if(isOwner && gated){
   var t=Math.round(c.trust);
   h+=mkBtn('cg310Approve',id,'🤝 [오너 승인 요청] 임원 승진 · 신임도 '+t+'/'+APPROVE_TRUST.exec,{kind:'exec'},false);
   if(!approvalActive(s,id,'core'))h+=mkBtn('cg310Approve',id,'🤝 [오너 승인 요청] 핵심 보직 · 신임도 '+t+'/'+APPROVE_TRUST.core,{kind:'core'},false);
   if(bd.ownerRecUsed<1 && bd.openSeats>0)h+=mkBtn('cg310Approve',id,'🤝 [오너 승인 요청] 등기이사 오너 추천 · 신임도 '+t+'/'+APPROVE_TRUST.director,{kind:'director'},false);
  }
  /* 등기이사 선임 버튼 */
  var cand=bestDirectorCandidate(s,id);
  if(bd.openSeats>0){
   if(isOwner && stage<1 && !(Math.round(c.trust)>=TRUST_DIRECTOR && approvalActive(s,id,'director') && bd.ownerRecUsed<1)){
    h+=mkBtn('cg310Director',id,'🎖 등기이사 선임 — 🔒 잠금 (지분 5% 또는 신임도 85+오너 승인 필요)',null,true);
   }else if(cand){
    h+=mkBtn('cg310Director',id,'🎖 등기이사 선임 — '+cand.name+' Lv.'+cand.level+' ('+(stage>=1?'주총 추천':'오너 추천 1석')+')',{uid:cand.uid},false);
   }else{
    h+=mkBtn('cg310Director',id,'🎖 등기이사 선임 — 후보 없음 (이 기업 재직 임원 상무~부사장 필요)',null,true);
   }
  }else{
   h+=mkBtn('cg310Director',id,'🎖 등기이사 정원 초과 ('+bd.myDirCount+'/'+bd.cap+'석)',null,true);
  }
  /* 백기사 자금 지원 매입 */
  var wcost=whiteCostOf(s,id); var wstep=whiteStepOf(id); var wrecv=pickWhiteReceiver(s,id);
  if(wrecv){
   h+=mkBtn('cg310White',id,'🤝 백기사 공동보유 매입 '+pct2(wstep)+' · '+fmtWon(wcost)+' (합법·5% 공시 → 분쟁)',{mode:'joint'},false);
   h+=mkBtn('cg310White',id,'🕵️ 차명 매입 '+pct2(wstep)+' · '+fmtWon(wcost)+' (노출 +'+NOMINEE_EXPOSURE+'·적발 시 몰수·벌금)',{mode:'nominee'},false,'px-danger');
  }
  /* 주총 표 대결 · 오너가 해임 */
  var ap=agmPreview(s,id);
  if(isOwner){
   if(ap.owner && ap.stage<3){
    var albl=ap.ready?('[⚖️ 주총 표 대결 · 오너가 해임] 확률 '+Math.round(ap.chance*100)+'% · 비용 '+fmtWon(ap.cost)):('[⚖️ 주총 표 대결 · 오너가 해임] — '+(ap.reason||'조건 미달'));
    h+=mkBtn('cg310Agm',id,albl,null,!ap.ready,'px-danger');
   }
   /* 사법·세무 리스크 압박 */
   var ppv=pressurePreview(s,id);
   if(ppv.owner && !c.unlocked){
    var plbl=ppv.ready?('⚖️ 사법·세무 리스크 압박 (성공률 '+Math.round(ppv.chance*100)+'% · '+fmtWon(ppv.cost)+' · 오너 지분 ↓·퇴진)') : ('⚖️ 사법·세무 리스크 압박 — '+(ppv.reason||'조건 미달'));
    h+=mkBtn('cg310Pressure',id,plbl,null,!ppv.ready,'px-danger');
   }
  }
  if(isOwner && gated){
   var dcd=Math.max(0,Math.ceil(((c.defendAt||0)+DEFEND_CD_DAYS*DAY_MIN-nowOf(s))/DAY_MIN));
   h+=mkBtn('cg310Defend',id,dcd>0?('🛡 오너가 리스크 방어 — 쿨다운 D-'+dcd+'일'):('🛡 오너가 리스크 방어 · 신임도 +'+TRUST_DEFEND+' ('+fmtWon(priceOf(s,DEFEND_COST_BASE))+')'),null,dcd>0);
   h+=mkBtn('cg310Marry',id,c.marriageAt?'💍 정략혼 완료':'💍 정략혼 · 오너가 혼맥 (신임도 +'+TRUST_MARRY+' · '+fmtWon(priceOf(s,MARRY_COST_BASE))+')',null,!!c.marriageAt);
  }
  h+='</div></details></div>';
  return h;
 }catch(e){return '';}
}
function nodeGovHtml(s,node){
 try{
  if(!s||!node)return '';
  var c=node.career; if(!c||c.track!=='corp')return '';
  var id=corpIdOfCareer(c); if(!id||!classOf(id))return '';
  var st=nodeStake(node,id); var parts=[];
  if(st){
   var tot=stakeAllOf(st);
   if(tot>0)parts.push('🏛 지분 '+pct2(tot)+' (스톡옵션 '+pct2(st.esop||0)+' · 자체매입 '+pct2(st.own||0)+(st.white?(' · 백기사 '+pct2(st.white)):'')+(st.nominee?(' · 차명 '+pct2(st.nominee)):'')+')');
  }
  var lv=Math.floor(+c.level||0);
  if(lv>=6 && lv<=8)parts.push(isRegisteredDirector(node)?'🎖 등기이사 (이사회 1표)':'🧑‍💼 미등기 임원 (이사회 표결권 없음)');
  else if(lv>=9)parts.push('🎖 대표이사/CEO (등기이사)');
  if(!parts.length)return '';
  injectCss();
  return '<div class="cg310-node" data-cg310-node="'+esc(node.uid)+'" data-cg310-regdir="'+(isRegisteredDirector(node)?1:0)+'">'+esc(parts.join(' · '))+'</div>';
 }catch(e){return '';}
}
/* 👑 빈 자리 · 자리 승계 섹션에 [오너에게 승계 추천] 블록 추가 */
function ownerSuccPanelHtml(s){
 try{
  var pp=s&&s.proxyPol; if(!pp||!pp.vacantSeats)return '';
  var succ=SUCC(); if(!succ||!succ._t)return '';
  var now=nowOf(s); var rows=[];
  for(var i=0;i<pp.vacantSeats.length;i++){
   var seat=pp.vacantSeats[i]; if(!seat||seat.status!=='open')continue;
   var info=ownerGatedSeatInfo(s,seat); if(!info)continue;
   if(now-(seat.vacatedAt||0)>90*DAY_MIN)continue;
   var cands=succ._t.candidatesFor(s,pp,seat);
   var c=corpState(s,info.id); var trust=Math.round(c.trust);
   var cd=Math.max(0,Math.ceil(((c.succCdUntil||0)-now)/DAY_MIN));
   var chTxt=ownerSuccChancePct(trust);
   if(!cands.length){
    rows.push('<div class="cg310-os" data-cg310-os-seat="'+esc(seat.id)+'"><div class="cg310-os-t">👑 오너에게 승계 추천 — '+esc(succ.seatLabel?succ.seatLabel(seat):seat.entityName+' Lv.'+seat.level)+'</div><div class="cg310-os-b">후보 없음 — 같은 계통 하위 심복(동일 트랙·더 낮은 직급) 필요</div></div>');
    continue;
   }
   var btns='';
   for(var j=0;j<cands.length&&j<3;j++){
    var cd0=cands[j];
    var dcd=cd>0;
    btns+='<button type="button" class="chip sm" data-a="pxAct" data-k="cg310OwnerSucc" data-uid="'+esc(cd0.uid)+'" data-sid="'+esc(seat.id)+'"'+(dcd?' disabled':'')+' title="'+esc('[👑 오너에게 승계 추천] '+cd0.name+' → '+corpNameOf(info.id)+' Lv.'+seat.level+' · 확률 '+chTxt)+'">[👑 오너에게 승계 추천] '+esc(cd0.name)+(cd0.employed?(' Lv.'+cd0.level):' 미취업')+' · '+esc(chTxt)+(dcd?(' · 쿨다운 D-'+cd+'일'):'')+'</button>';
   }
   rows.push('<div class="cg310-os" data-cg310-os-seat="'+esc(seat.id)+'" data-cg310-os-chance="'+Math.round(ownerSuccChance(trust)*100)+'"><div class="cg310-os-t">👑 오너에게 승계 추천 — '+esc((succ.seatLabel?succ.seatLabel(seat):'')||'')+'</div><div class="cg310-os-b">오너가 신임도 '+trust+'/100 ('+trustBandLabel(trust)+') · 승계 추천 확률 <b>'+esc(chTxt)+'</b>'+(cd>0?(' · 다음 추천 쿨다운 D-'+cd+'일'):' · 추천 가능')+' · 거절 시 신임도 −'+Math.abs(TRUST_SUCC_REJECT)+'</div><div class="cg310-os-btns">'+btns+'</div></div>');
  }
  if(!rows.length)return '';
  injectCss();
  return '<div class="ls-sec" data-cg310-os-sec="1" id="cg310-os-sec"><div class="ls-head"><span>👑 오너에게 승계 추천 — 오너가 기업 임원 자리</span><span class="tag" data-cg310-os-n="'+rows.length+'">'+rows.length+'건</span></div>'+rows.join('')+'</div>';
 }catch(e){return '';}
}

/* ─────────────────────────── 훅 (얇은 래핑 — 기존 파일 수정 0) ─────────────────────────── */
var _origBlock=null,_origBlockFor=null,_origEnsurePost=null,_origReconcilePosts=null,_origNodeLine=null;
/* 보직 배정 후 오너가 게이트 적용 — 핵심 보직(오너 승인+신임도 70)·일반 보직(신임도 40+)·한직(<40) */
function gatePostAfterAssign(s,node,c,r){
 try{
  if(!s||!c||c.track!=='corp')return r;
  var cur=String(c.post||''); if(!cur)return r;
  var id=corpIdOfCareer(c); if(!id||!classOf(id)||!isOwnerCorp(id))return r;
  var g=ensureGov(s); var now=nowOf(s);
  /* 구세이브 이관 첫 배정(기존 재직자)은 기득권 유예 — 기존 보직 보존 */
  if(g.legacySeed && g.legacySeed[node&&node.uid] && !c.legacyPostResolved){ c.legacyPostResolved=1; c.postGrantAt=now; return cur; }
  if(!gateActive(s,id)){ c.postGrantAt=now; return cur; }
  var cst=corpState(s,id); var t=Math.round(cst.trust);
  var ty=postTypeOfLabel(cur); var core=!!CORE_POSTS[ty], gen=!!GEN_POSTS[ty];
  var allowed = t>=TRUST_LOW && (core ? (t>=TRUST_HIGH && approvalActive(s,id,'core')) : gen);
  if(allowed){ c.postGrantAt=now; return cur; }
  /* 불허 → 일반 보직 폴백(신임도 40+) 아니면 한직(보직 없음) */
  var alt='';
  if(t>=TRUST_LOW && core){ c.post=''; alt=fallbackGeneralPost(s,node,c); }
  c.post=alt||'';
  return c.post;
 }catch(e){return (c&&c.post)||r;}
}
function wrapHeadcount(){
 var hc=HC(); if(!hc||hc.__b310)return;
 try{Object.defineProperty(hc,'__b310',{value:true,enumerable:false});}catch(e){hc.__b310=true;}
 if(typeof hc.blockReason==='function'){
  _origBlock=hc.blockReason;
  hc.blockReason=function(s,c,lv,excludeUid){ var lr=govBlockReason(s,c,lv,excludeUid); if(lr)return lr; return _origBlock.apply(hc,arguments); };
 }
 if(typeof hc.blockReasonFor==='function'){
  _origBlockFor=hc.blockReasonFor;
  hc.blockReasonFor=function(s,trackId,entityId,lv,excludeUid){
   try{ if(trackId==='corp'&&entityId){ var pr=govBlockReason(s,{track:'corp',corpId:String(entityId),level:1},lv,excludeUid); if(pr)return pr; } }catch(e){}
   return _origBlockFor.apply(hc,arguments);
  };
 }
 if(typeof hc.ensureCareerPost==='function'){
  _origEnsurePost=hc.ensureCareerPost;
  hc.ensureCareerPost=function(s,node,c){ var r=_origEnsurePost.apply(hc,arguments); return gatePostAfterAssign(s,node,c,r); };
 }
 if(typeof hc.reconcilePosts==='function'){
  _origReconcilePosts=hc.reconcilePosts;
  hc.reconcilePosts=function(s,pp){ return _origReconcilePosts.apply(hc,arguments); };
 }
 if(typeof hc.nodeLineHtml==='function'){
  _origNodeLine=hc.nodeLineHtml;
  hc.nodeLineHtml=function(s,pp,node){ var h=_origNodeLine.apply(hc,arguments)||''; try{ h+=nodeGovHtml(s,node); }catch(e){ } return h; };
 }
}
function wrapControlCard(){
 var rc=RC(); if(!rc||typeof rc.cardHtml!=='function'||rc.__b310)return;
 try{Object.defineProperty(rc,'__b310',{value:true,enumerable:false});}catch(e){rc.__b310=true;}
 var oc=rc.cardHtml;
 rc.cardHtml=function(s,prof,opts){ var h=oc.apply(rc,arguments)||''; try{ if(prof&&prof.track==='corp')h+=cardHtml(s,prof); }catch(e){} return h; };
}
function wrapSuccessionPanel(){
 var sc=SUCC(); if(!sc||typeof sc.panelHtml!=='function'||sc.__b310)return;
 try{Object.defineProperty(sc,'__b310',{value:true,enumerable:false});}catch(e){sc.__b310=true;}
 var op=sc.panelHtml;
 sc.panelHtml=function(s){ var h=op.apply(sc,arguments)||''; try{ h+=ownerSuccPanelHtml(s); }catch(e){} return h; };
}
function wrapCoreEnsure(){
 var CORE=root.RW_PROXY_POL; if(!CORE||CORE.__b310e||typeof CORE.ensure!=='function')return;
 try{Object.defineProperty(CORE,'__b310e',{value:true,enumerable:false});}catch(e){CORE.__b310e=true;}
 var oe=CORE.ensure;
 CORE.ensure=function(s){
  try{ if(s&&s.proxyPol&&!s.proxyPol.cg310)ensureGov(s); }catch(e){}
  var pp=oe.apply(CORE,arguments);
  try{ ensureGov(s); }catch(e2){}
  return pp;
 };
}
/* 승진·특채 결과 후처리 — 정상 승진 신임도 + CEO 취임 확정 */
function afterCareerAct(s,d,k,beforeLv,r){
 try{
  if(!r)return;
  if(k==='lcHire'){ if(r.hired&&d.uid&&s.proxyPol.nodes[d.uid]){ var g=ensureGov(s); var id=corpIdOfNode(s.proxyPol.nodes[d.uid]); if(id&&classOf(id))g._seen[d.uid]={c:id,lv:1}; } return; }
  var n=s.proxyPol.nodes[d.uid]; if(!n||!n.career)return;
  if(r.promoted && n.career.track==='corp'){
   var lv=Math.floor(+n.career.level||0);
   if(lv>beforeLv){ onCareerLevelUp(s,n,beforeLv,lv); var g2=ensureGov(s); g2._seen[d.uid]={c:corpIdOfCareer(n.career),lv:lv}; }
  }
 }catch(e){}
}
function afterSuccessionResult(s,d,r){
 try{
  if(!r||!r.ok||!r.given||!d.uid)return;
  var n=s.proxyPol.nodes[d.uid]; if(!n||!n.career)return;
  var g=ensureGov(s); var id=corpIdOfCareer(n.career); if(id&&classOf(id))g._seen[d.uid]={c:id,lv:Math.floor(+n.career.level||1)};
  if(Math.floor(+n.career.level||0)>=9)onCareerLevelUp(s,n,Math.min(8,Math.floor(+n.career.level||1)-1),Math.floor(+n.career.level||0));
 }catch(e){}
}
function act310(s,d){
 var k=d.k||'';
 if(k==='cg310Approve')return requestOwnerApproval(s,d.id,d.kind);
 if(k==='cg310Director')return appointDirector(s,d.id,d.uid||'');
 if(k==='cg310White')return whiteKnight(s,d.id,d.mode,d.uid||'');
 if(k==='cg310Agm')return agm(s,d.id);
 if(k==='cg310Pressure')return pressure(s,d.id);
 if(k==='cg310Defend')return defendOwner(s,d.id);
 if(k==='cg310Marry')return marriageAlliance(s,d.id);
 if(k==='cg310OwnerSucc')return ownerSuccRecommend(s,d.uid,d.sid);
 return fail('알 수 없는 지배구조 명령');
}
function wrapAct(){
 var CORE=root.RW_PROXY_POL; if(!CORE||CORE.__b310a||typeof CORE.act!=='function')return;
 try{Object.defineProperty(CORE,'__b310a',{value:true,enumerable:false});}catch(e){CORE.__b310a=true;}
 var origAct=CORE.act;
 CORE.act=function(a,el){
  if(a==='pxAct'&&el){
   var d=(el&&el.dataset)||{}; var k=d.k||'';
   var s=STATE();
   if(s&&s.player){
    if(k.indexOf('cg310')===0){ try{ var r=act310(s,d); return r||fail('지배구조 처리 오류'); }catch(e){ return fail('지배구조 처리 오류: '+((e&&e.message)||e)); } }
    if(k==='lsGive'){
     try{ var pv=ownerSuccPreview(s,d.uid||'',d.sid||''); if(pv&&pv.gated){ var rr=ownerSuccRecommend(s,d.uid||'',d.sid||''); if(rr)return rr; } }catch(eS){}
     var r2=origAct.apply(CORE,arguments);
     afterSuccessionResult(s,d,r2);
     return r2;
    }
    if(k==='lcSupport'||k==='lcLobby'){
     var beforeLv=0; try{ var n0=s.proxyPol.nodes[d.uid]; beforeLv=Math.floor(+((n0&&n0.career&&n0.career.level)||0)); }catch(eL){}
     var r3=origAct.apply(CORE,arguments);
     afterCareerAct(s,d,k,beforeLv,r3);
     return r3;
    }
    if(k==='lspHire'){
     var spInfo=null; try{ var spm=SP(); if(spm){ spInfo=(d.suid&&d.sponsor!=='player')?spm.sponsorOf(d.suid,s):spm.playerSponsor(s); } }catch(eSp){}
     var r4=origAct.apply(CORE,arguments);
     try{ if(r4&&r4.detected&&r4.fired&&spInfo&&spInfo.track==='corp'&&spInfo.entityId&&isOwnerCorp(spInfo.entityId)){ addTrust(s,spInfo.entityId,TRUST_SPEC,'비리 특채 적발'); pushFeed(s,'📉 비리 특채 적발 — '+corpNameOf(spInfo.entityId)+' 오너가 신임도 −'+Math.abs(TRUST_SPEC),'warn'); } }catch(eD){}
     return r4;
    }
   }
  }
  return origAct.apply(CORE,arguments);
 };
}

/* ─────────────────────────── API ─────────────────────────── */
function cardHtmlFor(s,id){
 try{ var hc=HC(); if(!hc||!hc.profileOf)return ''; var prof=hc.profileOf('corp',String(id)); return cardHtml(s,prof); }catch(e){return '';}
}
var API={
 v:VERSION, VERSION:VERSION, DAY_MIN:DAY_MIN, YEAR_MIN:YEAR_MIN,
 GOV_CLASS:GOV_CLASS, GOV_IDS:GOV_IDS, OWNER_DEFS:OWNER_DEFS, DISPERSED_DEFS:DISPERSED_DEFS, GROUP_B310:GROUP_B310,
 DIR_CAP:DIR_CAP, OWNER_DIR_SEATS:OWNER_DIR_SEATS, STAGE1_PCT:STAGE1_PCT, TRUST_DEFAULT:TRUST_DEFAULT,
 TRUST_LOW:TRUST_LOW, TRUST_HIGH:TRUST_HIGH, TRUST_DIRECTOR:TRUST_DIRECTOR, TRUST_FULL:TRUST_FULL,
 APPROVE_TRUST:APPROVE_TRUST, APPROVAL_DAYS:APPROVAL_DAYS, APPROVE_LABEL:APPROVE_LABEL, CORE_POSTS:CORE_POSTS, GEN_POSTS:GEN_POSTS,
 ESOP_RATE:ESOP_RATE, OWN_COST_FUNDS:OWN_COST_FUNDS, OWN_CD_DAYS:OWN_CD_DAYS, OWN_STEP:OWN_STEP, WHITE_STEP:WHITE_STEP, WHITE_PREMIUM:WHITE_PREMIUM,
 FRIENDLY_CAP:FRIENDLY_CAP, RESIDUAL_FLOAT:RESIDUAL_FLOAT, NOMINEE_EXPOSURE:NOMINEE_EXPOSURE, NOMINEE_FINE_RATE:NOMINEE_FINE_RATE,
 TRUST_DISCLOSE:TRUST_DISCLOSE, TRUST_AGM:TRUST_AGM, TRUST_NOMINEE:TRUST_NOMINEE, TRUST_SPEC:TRUST_SPEC, TRUST_PRESSURE:TRUST_PRESSURE, TRUST_SUCC_REJECT:TRUST_SUCC_REJECT,
 TRUST_PROMOTE:TRUST_PROMOTE, TRUST_WHITE:TRUST_WHITE, TRUST_DEFEND:TRUST_DEFEND, TRUST_MARRY:TRUST_MARRY,
 AGM_COST_BASE:AGM_COST_BASE, AGM_CD_DAYS:AGM_CD_DAYS, PRESS_COST_BASE:PRESS_COST_BASE, PRESS_CD_DAYS:PRESS_CD_DAYS, PRESS_TEMP_UNLOCK_DAYS:PRESS_TEMP_UNLOCK_DAYS,
 PRESS_TRUST_OWNER_DROP:PRESS_TRUST_OWNER_DROP, DEFEND_COST_BASE:DEFEND_COST_BASE, DEFEND_CD_DAYS:DEFEND_CD_DAYS, MARRY_COST_BASE:MARRY_COST_BASE, SUCC_CD_DAYS:SUCC_CD_DAYS,
 classOf:classOf,isOwnerCorp:isOwnerCorp,corpNameOf:corpNameOf,tierOf:tierOf,catOf:catOf,corpIdOfCareer:corpIdOfCareer,corpIdOfNode:corpIdOfNode,
 ensureGov:ensureGov,corpState:corpState,stakeOf:stakeOf,nodeStake:nodeStake,canAddFriendly:canAddFriendly,
 isRegisteredDirector:isRegisteredDirector,boardOf:boardOf,
 trustOf:trustOf,trustBand:trustBand,trustBandLabel:trustBandLabel,addTrust:addTrust,addContribTrust:addContribTrust,
 gateActive:gateActive,tempUnlocked:tempUnlocked,approvalThreshold:approvalThreshold,approvalActive:approvalActive,isOwnerApproved:isOwnerApproved,requestOwnerApproval:requestOwnerApproval,
 stageOf:stageOf,recomputeStage:recomputeStage,lockMsg:lockMsg,govBlockReason:govBlockReason,
 valuationOf:valuationOf,ownStepOf:ownStepOf,whiteStepOf:whiteStepOf,whiteCostOf:whiteCostOf,pickWhiteReceiver:pickWhiteReceiver,
 whiteKnight:whiteKnight,nomineeDetectChance:nomineeDetectChance,catchNominee:catchNominee,
 bestDirectorCandidate:bestDirectorCandidate,directorBlockReason:directorBlockReason,appointDirector:appointDirector,
 controlStageOf:controlStageOf,votePctOf:votePctOf,agmCostOf:agmCostOf,agmChanceOf:agmChanceOf,agmPreview:agmPreview,agm:agm,installCeoAfterAgm:installCeoAfterAgm,
 hasProsecutionLine:hasProsecutionLine,hasTaxLine:hasTaxLine,pressurePreview:pressurePreview,pressure:pressure,
 defendOwner:defendOwner,marriageAlliance:marriageAlliance,
 ownerSuccChance:ownerSuccChance,ownerSuccChancePct:ownerSuccChancePct,ownerGatedSeatInfo:ownerGatedSeatInfo,ownerSuccPreview:ownerSuccPreview,ownerSuccRecommend:ownerSuccRecommend,
 esopRateFor:esopRateFor,grantEsop:grantEsop,ownFundsBuy:ownFundsBuy,runPass:runPass,dailyTick:dailyTick,
 cardHtml:cardHtml,cardHtmlFor:cardHtmlFor,nodeGovHtml:nodeGovHtml,ownerSuccPanelHtml:ownerSuccPanelHtml,injectCss:injectCss,act310:act310,
 _t:{dirCapOf:function(id){return DIR_CAP[tierOf(id)]||5;},postTypeOfLabel:postTypeOfLabel,fallbackGeneralPost:fallbackGeneralPost,enforceAfterTrustDrop:enforceAfterTrustDrop,enforcePostsForCorp:enforcePostsForCorp,gatePostAfterAssign:gatePostAfterAssign,onCareerLevelUp:onCareerLevelUp,migrateGov:migrateGov}
};
root.RW_CORP_GOV310=API;
try{ensureClassMeta();}catch(eM){}
try{wrapHeadcount();}catch(eW1){}
try{wrapControlCard();}catch(eW2){}
try{wrapSuccessionPanel();}catch(eW3){}
try{wrapCoreEnsure();}catch(eW4){}
try{wrapAct();}catch(eW5){}
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('corpGovB310',69,function(s,d){try{return dailyTick(s,d);}catch(e2){return null;}});}catch(eReg){}
if(typeof document!=='undefined'){try{injectCss();}catch(eC){}}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
