/* [B232] 💼 심복 취업(외교부 1차관 · 검사장) · 관료/재계 라인 육성 · 1차 심복 무조건 절대 충성 · 2차→1차 하극상 교체
 * 독립 모듈(engine-line-career.js, 74/80 슬롯) — engine-sim.js 5MiB 한도 보호용 분리. engine-proxy-pol.js 코어에는 최소 훅만.
 *  - 상태: node.career = { track:'diplo'|'legal'|'pubcorp'|'corp', entity, level(1..max), hiredAt, lastSupportAt, lastLobbyAt, ... }
 *          pp.lc232 = { seq, stats:{hires,hiresFail,fires,promotions,lobbies,scandals,usurps,autoUsurps} }
 *  - 취업 4대 트랙(항상 Lv.1 맨 밑 입사 고정 · priceOf(s, …) 물가연동 ×π · 능력+준비금 합격률 · 쿨다운):
 *      diplo   : 주무관(1) → 사무관(2) → 과장(3) → 국장(4) → 1차관(5) → 장관(6)   · Lv.5+ hasDiploAuthority===true (외교·통상 개방)
 *      legal   : 수습(1) → 팀장(2) → 부장(3) → 지청장(4) → 검사장(5)               · Lv.5+ 노출도 자연 감쇠 ×2 · 221 수사 법무비 −40%
 *      pubcorp : 사원/대리(1) → 과장/차장(2) → 부장/지사장(3) → 본부장/지역본부장(4) → 사장/기관장(5) — 공공기관 354곳 · 발주/경영 우호 보너스(상한 캡 +12%) · [B281] 현실 직급 순서 교정(사원·대리→과장·차장→부장·지사장→본부장·지역본부장→사장·기관장)
 *      corp    : 신입(1) → 대리/과장(2) → 팀장(3) → 임원(4) → 대표이사/CEO(5) — 대기업·금융 8종 · 신용/투자정보 보너스(상한 캡)
 *                [B302] 업종별 직함 — 일반 기업(IT·플랫폼·제조·유통·대기업)=대표이사/CEO · 은행=행장/대표 · 금융지주·증권·보험·자산운용=부행장/대표
 *                      (부행장은 금융권 전용 — 비금융 기업 Lv.5 에서 부행장 완전 제거 · 공공기관 사장/기관장 유지)
 *  - 승진: [성과 지원](물가연동 비용·14일 쿨다운) · [인맥 로비](비용↑·확률↑·21일 쿨다운) · [무리한 로비](적발 위험↑ → 부정청탁 적발 시 파면 + 본체 노출도 ↑ + 30일 재취업 금지)
 *  - 1차(depth===1) 심복: 누가 1차 자리에 올라가든 충성도 100% 고정 · 배신/거부 면역 (engine-proxy-pol.js 훅)
 *  - 2차→1차 하극상(usurpRoot): 2차가 능력·세력·야심으로 기존 1차를 제압하면(수동 [⚔️ 하극상 도전] 또는 일일 자동 경쟁 틱)
 *      2차 → depth 1 승격(충성 100 고정) · 기존 1차는 2차로 좌천 · 공직·하위 가지·영향 구역 승계 · 피드/뉴스 기록. 3~5차 밑단은 기존 야심·배신·견제 그대로.
 *  - [사용자 확정 232-2] 전 계층 직속 하위 정원 통일: 본체(subordinateCap 8~15) · 1차~4차(childCapOf 8~15, 기본 8 — 노드 성장·공직·영향 구역·자금) · MAX_NODES 2,000
 *  - [B232-4] 하부 가상 규모: depth 1~4 노드별 이름 없는 말단 추정치 virtualSubs(숫자 1개) · 총합 상한 80만 — 표기·위세 전용(돈복사 0·노드 폭주 0)
 *  - [B232-3] #px219-card 2모드 UI: 🌳 조직도(기본 1차만, 탭한 노드의 직속 depth+1만 펼침 · 부모 접으면 하위 펼침 초기화 · expandMap) / 📋 차수별 표(1~5차 필터 · 20명 페이징)
 *  - [사용자 확정 232-2] 점조직 시야 비대칭(visibleInfo): 본체는 1~5차 전부 열람 · 노드는 직속 상위 1명·직속 하위만 알고 그 위 조상(본체 포함)·옆 라인·타 지부는 🔒 미상(비공개)
 *  - 돈복사 차단: 모든 취업·지원·로비 Δcash ≤ 0 · lifetime.earned 증감 0 (현금 증가 코드 0).
 *  - [B275] 💼 커리어 자동 성장: 노드 자체 자금(n.funds) 자동 취업 · 월간 성과 축적 · 성과 기반 안전 자동 승진(무리한 로비·파면 없음 · p.cash 불변 · pp.auto ON/OFF 존중).
 *  - [B276] 실기업명 표기·실기업 연결: 공기업·공단 15곳(실제 jobId) + 대기업·금융 8분야 → 게임에 실제 존재하는 상장사·계열사·금융회사 결정적 배정(zHash) · 구세이브 자동 마이그레이션
 *          노드 상세 [🏢 {실제기업명} 보기] 버튼(data-a=lcOpenEntity) · 실제 기업/주식/기관 화면에 「🎭 내 라인 소속 N명」 역방향 줄 · 기관·기업 직접 선택 피커
 *          [B276-버그1] 동일 엔티티 최고직급(Lv.max) 1인 자리 제한(본체 재직 포함 · 구세이브 중복 자동 정리) · [B276-버그2] 🚪 퇴사(lineCareerResign)
 *          [B276-HOOK] window.RW_PUBORGS(B277 공공기관 카탈로그)가 있으면 공기업·공단 풀에 자동 편입 */
(function(root){'use strict';
var VERSION='b232-1.0.0';
var DAY_MIN=1440;
var CORE=root.RW_PROXY_POL||null;
var B221=root.RW_PROXY_POL_B221||null;
var MAX_LEVEL_DEFAULT=5;
var SUPPORT_CD_DAYS=14;
var LOBBY_CD_DAYS=21;
var REHIRE_CD_DAYS=30;
var USURP_FAIL_CD_DAYS=14;
var USURP_SUCCESS_CD_DAYS=60;
var AUTO_USURP_CHANCE=0.25;      /* 일일 자동 하극상 확률(2차 전투력 ≥ 1차 ×1.15 일 때) */
var AUTO_USURP_RATIO=1.15;       /* 자동 하극상 발동 전투력 배율 */
var PUB_BONUS_PER=0.03, PUB_BONUS_CAP=0.12;   /* 공기업 사장/임원 1명 +3%p · 상한 +12%p */
var CORP_CREDIT_PER=15, CORP_CREDIT_CAP=45;   /* 대기업·금융 CEO 1명 신용 +15 · 상한 +45 */
var CORP_INFO_PER=0.02, CORP_INFO_CAP=0.08;   /* 금융·투자 정보 +2%p · 상한 +8%p */
var DEPTH_COST=[1.00,1.35,1.75,2.20,2.80];
/* [B275] 💼 커리어 자동 성장 — 자체 자금 자동 취업 · 월간 성과 · 성과 기반 안전 자동 승진 (p.cash 0 · 무리한 로비/파면 없음) */
var AG275_C={MONTH_DAYS:30,HIRE_FUNDS_BASE:12,HIRE_FUNDS_PER_DEPTH:4,HIRE_FAIL_CD_DAYS:20,DAILY_HIRE_CAP:1,
 PERF_BASE:1,DAILY_PROMO_CAP:3,PERF_NEED_BASE:4,PERF_NEED_PER_LV:2,
 PROMO_CHANCE_BASE:0.35,PROMO_CHANCE_SKILL:0.004,PROMO_CHANCE_OVER:0.05,PROMO_CHANCE_MIN:0.20,PROMO_CHANCE_MAX:0.90};

/* [B276] 실제 게임 내 기관·기업 매핑 — 공기업·공단은 게임에 실제 직업(jobId)으로 존재하는 15곳(아이디 = jobId),
 *        대기업·금융 8개 분야는 게임에 실제로 존재하는 상장사(주식 종목)·그룹 계열사·금융회사(co_*) 풀에서 결정적으로 배정한다. */
var PUB16=[
 {id:'ex',name:'한국도로공사',kind:'공기업',field:'SOC·교통',jobId:'ex'},
 {id:'lh',name:'한국토지주택공사',kind:'공기업',field:'SOC·교통',jobId:'lh'},
 {id:'korail',name:'한국철도공사',kind:'공기업',field:'SOC·교통',jobId:'korail'},
 {id:'iiac',name:'인천국제공항공사',kind:'공기업',field:'SOC·교통',jobId:'iiac'},
 {id:'kepco',name:'한국전력공사',kind:'공기업',field:'에너지·자원',jobId:'kepco'},
 {id:'kwater',name:'한국수자원공사',kind:'공기업',field:'에너지·자원',jobId:'kwater'},
 {id:'kogas',name:'한국가스공사',kind:'공기업',field:'에너지·자원',jobId:'kogas'},
 {id:'knoc',name:'한국석유공사',kind:'공기업',field:'에너지·자원',jobId:'knoc'},
 {id:'kdic',name:'예금보험공사',kind:'공기업',field:'금융·보증',jobId:'kdic'},
 {id:'kamco',name:'한국자산관리공사',kind:'공기업',field:'금융·보증',jobId:'kamco'},
 {id:'hug',name:'주택도시보증공사',kind:'공기업',field:'금융·보증',jobId:'hug'},
 {id:'kdb',name:'한국산업은행',kind:'공기업',field:'금융·보증',jobId:'kdb'},
 {id:'nhis',name:'국민건강보험공단',kind:'공단',field:'복지·고용·보험',jobId:'nhis'},
 {id:'nps',name:'국민연금공단',kind:'공단',field:'복지·고용·보험',jobId:'nps'},
 {id:'kcomwel',name:'근로복지공단',kind:'공단',field:'복지·고용·보험',jobId:'kcomwel'}
];
var PUB_ORGS=PUB16;
var CORP_ENTS=[
 {id:'chaebol',name:'대기업 그룹',icon:'🏢',pool:[
  {id:'005930',name:'한빛전자'},{id:'034730',name:'한울지주'},{id:'316140',name:'한강금융지주'},{id:'035420',name:'네오포털'},{id:'co_cr_hold',name:'청람홀딩스'}]},
 {id:'semicon',name:'반도체·전자 대기업',icon:'💾',pool:[
  {id:'000660',name:'한빛반도체'},{id:'co_hb_display',name:'한빛디스플레이'},{id:'co_cr_elec',name:'청람전자'},{id:'co_gn_display',name:'가온디스플레이'}]},
 {id:'auto',name:'자동차 대기업',icon:'🚗',pool:[
  {id:'005380',name:'미래모터스'},{id:'co_mr_mobility',name:'미래모빌리티'},{id:'co_mr_parts',name:'미래모터스부품'},{id:'240897',name:'로마루모빌'}]},
 {id:'chem',name:'화학·에너지 대기업',icon:'⚗️',pool:[
  {id:'co_hl_chem',name:'한울케미칼'},{id:'co_hl_energy',name:'한울에너지'},{id:'co_hl_oil',name:'한울오일'},{id:'co_hb_energy',name:'한빛에너지솔루션'},{id:'co_cr_chem',name:'청람화학'}]},
 {id:'bank',name:'시중은행',icon:'🏦',pool:[
  {id:'co_hg_bank',name:'한강은행'},{id:'co_fin_bk1',name:'가람은행'},{id:'co_fin_bk2',name:'새벽은행'},{id:'co_fin_ib1',name:'이음뱅크'},{id:'105560',name:'한빛금융'}]},
 {id:'sec',name:'증권사',icon:'📈',pool:[
  {id:'co_hg_sec',name:'한강증권'},{id:'co_fin_sc1',name:'다온증권'},{id:'co_fin_sc2',name:'청솔투자증권'},{id:'co_fin_sc3',name:'누리증권'}]},
 {id:'ins',name:'보험사',icon:'🛡️',pool:[
  {id:'co_hg_life',name:'한강생명'},{id:'co_hb_life',name:'한빛생명'},{id:'co_fin_li1',name:'다솜생명보험'},{id:'co_fin_ni1',name:'다솜손해보험'},{id:'co_fin_ni2',name:'가온화재해상보험'}]},
 {id:'amc',name:'자산운용사',icon:'💼',pool:[
  {id:'co_hg_am',name:'한강자산운용'},{id:'co_fin_am1',name:'바른자산운용'},{id:'co_fin_am2',name:'새솔투자파트너스'}]}
];
var TRACKS={
 diplo:{id:'diplo',name:'외교·행정부',icon:'🌐',org:'외교부',prefix:'외교부 ',maxLevel:8,
   steps:['서기관','참사관','공사참사관','공사','대사','2차관','1차관','장관'],
   hireBase:8000000,supportBase:12000000,lobbyBase:20000000,
   desc:'[B309] 외교부 현실 직급 8단 — 서기관(외무공무원 3~6등급) → 참사관(7~8등급) → 공사참사관(9등급) → 공사(10~11등급) → 대사(12~14등급) → 2차관 → 1차관 → 장관 · 출처: 외교부와 그 소속기관 직제·대한민국재외공관 공무원 정원표(2026.3.24) · 보직(국장·실장·본부장·재외공관장) 별도'},
 legal:{id:'legal',name:'법조·사정',icon:'⚖️',org:'검찰',prefix:'',maxLevel:7,
   steps:['평검사','부부장검사','부장검사','차장검사','검사장','고검장','검찰총장'],
   hireBase:8000000,supportBase:12000000,lobbyBase:20000000,
   desc:'[B309] 검찰 현실 직급 7단 — 평검사 → 부부장검사 → 부장검사 → 차장검사 → 지방검찰청 검사장 → 고등검찰청 검사장(고검장) → 검찰총장 · 출처: 검찰청법(고등검찰청 6곳·지방검찰청 18곳·지청 42곳)·검사정원법 시행령 별표 · 보직(지청장) 별도'},
 pubcorp:{id:'pubcorp',name:'공기업·공단',icon:'🏢',org:'공기업·공단',prefix:'',maxLevel:8,kind:'org',
   steps:['사원','대리','과장','차장','부장','상임이사','부사장','사장/기관장'],entities:PUB16,
   hireBase:5000000,supportBase:8000000,lobbyBase:14000000,
   desc:'[B309] 직급 8단 — 사원(1) → 대리(2) → 과장(3) → 차장(4) → 부장(5) → 상임이사(6) → 부사장(7) → 사장/기관장(8) × 공공기관 354곳(실제 기관명·기관 화면 연결) · 발주/경영 우호 보너스(상한 캡) · 직급별 정원(TO) + 보직(지역본부장·사업부장·실장·지사장·지점장) 별도 TO'},
 corp:{id:'corp',name:'대기업·금융',icon:'🏢',org:'재계',prefix:'',maxLevel:9,kind:'company',
   steps:['사원','대리','과장','차장','부장','상무','전무','부사장','대표이사/CEO'],entities:CORP_ENTS,
   hireBase:5000000,supportBase:8000000,lobbyBase:14000000,
   desc:'[B309] 직급 9단 — 사원(1) → 대리(2) → 과장(3) → 차장(4) → 부장(5) → 상무(6) → 전무(7) → 부사장(8) → 대표이사/CEO(9) × 대기업·금융 8개 분야 → 게임에 실제 존재하는 기업 배정 · 신용/투자정보 보너스(상한 캡) · 은행은 행원→…→부행장→행장/대표 · 직급별 TO + 보직(지역본부장·사업부장·실장·지사장·지점장·팀장) 별도 TO'}
};
var TRACK_ORDER=['diplo','legal','pubcorp','corp'];
/* [B309] 직급(Rank) 사다리 — 임원 직급 세분화(상무 → 전무 → 부사장 → 사장) · 보직(Post)은 career.post 로 분리
 *   · general : 사원→대리→과장→차장→부장→상무→전무→부사장→대표이사/CEO  (Lv.1~9)
 *   · bank    : 행원→대리→과장→차장→부장→상무→전무→부행장→행장/대표      (Lv.1~9)
 *   · finance : 사원→대리→과장→차장→부장→상무→전무→부사장→부행장/대표    (Lv.1~9) — [B302] 업종별 최고 직함 교정 유지
 *   · pubcorp : 사원→대리→과장→차장→부장→상임이사→부사장→사장/기관장    (Lv.1~8) — '본부장(지역본부장)' 은 직급이 아닌 보직
 *   · '본부장·지사장·지점장·사업부장·실장·팀장' 은 직급 사다리에 넣지 않는다 — 보직(engine-line-headcount POST TO) 전용 */
var CORP_RANK_TABLES={
 general:{1:'사원',2:'대리',3:'과장',4:'차장',5:'부장',6:'상무',7:'전무',8:'부사장',9:'대표이사/CEO'},
 bank:{1:'행원',2:'대리',3:'과장',4:'차장',5:'부장',6:'상무',7:'전무',8:'부행장',9:'행장/대표'},
 finance:{1:'사원',2:'대리',3:'과장',4:'차장',5:'부장',6:'상무',7:'전무',8:'부사장',9:'부행장/대표'}
};
var PUB_RANK_TABLE={1:'사원',2:'대리',3:'과장',4:'차장',5:'부장',6:'상임이사',7:'부사장',8:'사장/기관장'};
var CORP_FIN_SUB_GROUP={bank:'bank',ibank:'bank',holding:'finance',securities:'finance',life:'finance',nonlife:'finance',am:'finance'};
var CORP_CAT_GROUP={bank:'bank',sec:'finance',ins:'finance',amc:'finance'};
/* 기업 id → 업종 그룹('general'|'bank'|'finance') — 게임 상태의 실제 기업 정보(industryId·finSub) 우선, 없으면 CORP_ENTS 분류(cat) 폴백 */
function corpGroupOfId0(id){
 var co=null;try{var sim=SIM();var s=sim&&sim.state;if(sim&&sim.companyOf&&s&&id!=null&&id!=='')co=sim.companyOf(s,String(id));}catch(e){}
 if(co){
  if(co.finSub&&CORP_FIN_SUB_GROUP[co.finSub])return CORP_FIN_SUB_GROUP[co.finSub];
  if(co.industryId==='finance')return 'finance';
  return 'general';
 }
 var hit=null;try{hit=corpCompanyOf(id);}catch(e2){}
 if(hit&&CORP_CAT_GROUP[hit.cat])return CORP_CAT_GROUP[hit.cat];
 return 'general';
}
function corpGroupOfId(id){var m=_pmGet();if(m&&id!=null){var k='lc.cg|'+String(id);if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=corpGroupOfId0(id);}return corpGroupOfId0(id);}
function corpRankTable(id){var g=corpGroupOfId(id);return CORP_RANK_TABLES[g]||CORP_RANK_TABLES.general;}
/* 트랙·기업·직급 → 직급명(Rank) (corp 업종별 분기 · pubcorp 8단계 표 · 나머지 트랙은 기존 steps 그대로) */
function rankNameFor(trackId,entityId,level){
 var t=TRACKS[trackId];if(!t)return '';
 var lv=clamp(level,1,t.maxLevel);
 if(trackId==='corp'){var tb=corpRankTable(entityId);return tb[lv]||t.steps[lv-1]||'';}
 if(trackId==='pubcorp')return PUB_RANK_TABLE[lv]||t.steps[lv-1]||'';
 return t.steps[lv-1]||'';
}
/* [B309] 직급(Rank) vs 보직(Post) — 보직은 career.post(문자열 겸직 태그 · 1인 1보직)로만 저장하고 직급명에는 절대 섞지 않는다.
 *   표시: 직급만 '전무' · 보직이 있으면 '전무 · 서울본부장' (titleOf). 보직 TO·배정은 engine-line-headcount 단일 소스. */
function postOf(career){return (career&&career.post)?String(career.post):'';}
function titleOf(career){var rk=rankNameOf(career);var p=postOf(career);return p?(rk+' · '+p):rk;}

/* ─────────────────────────── 공용 헬퍼 (프록시 폴리티크 코어와 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function r2(v){return Math.round((+v||0)*100)/100;}
function priceOf(s,v){var sim=SIM();try{return (sim&&sim.priceOf)?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):String(Math.round(v||0));}catch(e){return String(Math.round(v||0));}}
function zHash(str){var sim=SIM();var f=(sim&&sim.zHash32)||INT().zHash;if(!f)return 2166136261;var h=0;try{h=f(String(str))>>>0;}catch(e){h=2166136261;}return h;}
function h01(str){return (zHash(str)%100000)/100000;}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function ledgerAdd(s,kind,label,amt,detail){var i=INT();try{if(i.ledgerAdd)i.ledgerAdd(s,kind,label,amt,false,detail);else if(SIM().ledgerAdd)SIM().ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}
function pushNews(s,o){var sim=SIM();try{if(sim&&sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
/* [B305] 렌더 1회 범위 메모 헬퍼 — 패널Html 진입에서 root.__RW_PANEL_MEMO__ 를 새로 열고 복귀 시 되돌린다. 렌더 밖에서는 캐시 없음. */
function _pmGet(){try{return root.__RW_PANEL_MEMO__||null;}catch(e){return null;}}
function _koCmpB305(a,b){try{if(typeof Intl!=='undefined'&&Intl.Collator){if(!_koCmpB305._c)_koCmpB305._c=new Intl.Collator('ko');return _koCmpB305._c.compare(String(a),String(b));}}catch(e){}return String(a)<String(b)?-1:(String(a)>String(b)?1:0);}

/* [B281] 직급별 고정 정원(TO) 훅 — engine-line-headcount.js 단일 소스(없으면 무동작) */
function hcReason(s,c,lv,excludeUid){try{var HC=root.RW_LINE_HEADCOUNT;return (HC&&HC.blockReason)?(HC.blockReason(s,c,lv,excludeUid)||''):'';}catch(e){return '';}}
function hcReasonFor(s,trackId,entId,lv,excludeUid){try{var HC=root.RW_LINE_HEADCOUNT;return (HC&&HC.blockReasonFor)?(HC.blockReasonFor(s,trackId,entId,lv,excludeUid)||''):'';}catch(e){return '';}}
function hcBlocks(s,who,kind){try{var HC=root.RW_LINE_HEADCOUNT;if(HC&&HC.bumpStat){HC.bumpStat(s&&s.proxyPol,kind==='hire'?'hireBlocks':'promoBlocks',1);HC.bumpStat(s&&s.proxyPol,'blocked',1);}}catch(eB){}}
function hcBlock(s,c,lv,excludeUid,kind){var r=hcReason(s,c,lv,excludeUid);if(r)hcBlocks(s,excludeUid,kind);return r;}
function hcBlockFor(s,trackId,entId,lv,excludeUid,kind){var r=hcReasonFor(s,trackId,entId,lv,excludeUid);if(r)hcBlocks(s,excludeUid,kind);return r;}
function hcReconcile(s,pp){try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.reconcileAllLineSeats)root.RW_LINE_HEADCOUNT.reconcileAllLineSeats(s,pp);}catch(eHc){}}
function hcReconcilePosts(s,pp){try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.reconcilePosts)root.RW_LINE_HEADCOUNT.reconcilePosts(s,pp);}catch(eHcP){}} /* [B309] 보직(Post) TO 배정 — 직급 TO 와 분리 */
function barHtml(pct,cls){return '<div class="bar '+(cls||'')+'"><i style="width:'+clamp(pct,0,100)+'%"></i></div>';}

/* ─────────────────────────── 상태 ─────────────────────────── */
function careerPP(pp){
 if(!pp)return {seq:0,stats:{hires:0,hiresFail:0,fires:0,promotions:0,lobbies:0,scandals:0,usurps:0,autoUsurps:0}};
 if(!pp.lc232||typeof pp.lc232!=='object')pp.lc232={seq:0,stats:{hires:0,hiresFail:0,fires:0,promotions:0,lobbies:0,scandals:0,usurps:0,autoUsurps:0}};
 var c=pp.lc232;
 if(typeof c.seq!=='number'||!isFinite(c.seq))c.seq=0;
 if(!c.stats||typeof c.stats!=='object')c.stats={};
 var keys=['hires','hiresFail','fires','promotions','lobbies','scandals','usurps','autoUsurps','resigns','seatBlocks'];
 for(var i=0;i<keys.length;i++)if(typeof c.stats[keys[i]]!=='number'||!isFinite(c.stats[keys[i]]))c.stats[keys[i]]=0;
 return c;
}
function ensure(s){var pp=null;try{if(CORE&&CORE.ensure)pp=CORE.ensure(s);}catch(e){pp=null;}if(!pp)pp=s&&s.proxyPol;if(pp){careerPP(pp);try{if(pp.nodes)for(var uid in pp.nodes){var n=pp.nodes[uid];if(n&&n.career)careerOf(n);}try{normalizeTopSeats(s,pp);}catch(eS){}hcReconcile(s,pp);hcReconcilePosts(s,pp);}catch(e2){}}return pp;}
function subByUid(s,uid){var subs=(s&&s.player&&s.player.subordinates)||[];for(var i=0;i<subs.length;i++){if(subs[i]&&subs[i].uid===uid)return subs[i];}return null;}
function collectSubtree0(pp,uid){
 var out=[];
 (function walk(u){var n=pp.nodes[u];if(!n)return;out.push(u);var ch=(n.children||[]).slice();for(var i=0;i<ch.length;i++)walk(ch[i]);})(uid);
 return out;
}
function collectSubtree(pp,uid){var m=_pmGet();if(m&&uid){var k='lc.sub|'+uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=collectSubtree0(pp,uid);}return collectSubtree0(pp,uid);}
function multOfDepth(d){return DEPTH_COST[clamp(d||1,1,5)-1];}

/* ─────────────────────────── 트랙·직위 ─────────────────────────── */
function trackOf(id){return TRACKS[id]||null;}
function entityOf(track,id){var es=track&&track.entities;if(!es)return null;for(var i=0;i<es.length;i++)if(es[i].id===id)return es[i];/* [B279] 전체 공공기관 카탈로그(entity id) 폴백 */if(track&&track.id==='pubcorp'&&id&&root.RW_PUBORGS&&root.RW_PUBORGS.byId){var po=root.RW_PUBORGS.byId(id);if(po)return {id:po.id,name:po.name};}return null;}
/* [B276] 공공기관 카탈로그(window.RW_PUBORGS — B277)가 있으면 공기업·공단 풀에 자동 편입 (얇은 확장 훅).
 *   RW_PUBORGS: 배열 | {list|orgs|items|all|data:[...]} | {byId:{...}} · 각 항목 {id|orgId|jobId, name|orgName, kind|type, field|category, jobId} */
var _pubCatC=null,_pubPoolC={};
function pubOrgsCatalog0(){
 var rp=root.RW_PUBORGS;if(!rp)return [];
 if(_pubCatC&&_pubCatC.rp===rp)return _pubCatC.arr; /* [B316] 정적 카탈로그 1회 생성 캐시 — dailyBus 틱마다 354곳 재구성 제거(결과 동일) */
 var arr=null;
 if(Object.prototype.toString.call(rp)==='[object Array]')arr=rp;
 else if(rp&&typeof rp==='object'){
  var ks=['list','orgs','items','all','data'];
  for(var i=0;i<ks.length;i++){var _v=rp[ks[i]];if(typeof _v==='function'){try{_v=_v.call(rp);}catch(eV){_v=null;}}if(_v&&Object.prototype.toString.call(_v)==='[object Array]'){arr=_v;break;}}
  if(!arr&&rp.byId&&typeof rp.byId==='object'){arr=[];for(var k in rp.byId)if(rp.byId[k])arr.push(rp.byId[k]);}
 }
 if(!arr||!arr.length){_pubCatC={rp:rp,arr:[]};return _pubCatC.arr;}
 var baseName={},baseId={};for(var b=0;b<PUB16.length;b++){baseName[PUB16[b].name]=1;baseId[PUB16[b].id]=1;}
 var out=[],seen={};
 for(var j=0;j<arr.length;j++){
  var o=arr[j];if(!o)continue;
  var oid=String(o.id!=null?o.id:(o.orgId!=null?o.orgId:(o.jobId!=null?o.jobId:'')));
  var onm=String(o.name||o.orgName||'');
  if(!oid||!onm)continue;
  if(baseId[oid]||baseName[onm]||seen[oid])continue;
  seen[oid]=1;
  out.push({id:oid,name:onm,kind:String(o.kind||o.type||'공공기관'),field:String(o.field||o.category||o.sector||''),jobId:(o.jobId!=null&&o.jobId!==''?String(o.jobId):null),ext:1});
 }
 _pubCatC={rp:rp,arr:out};
 return out;
}
function pubOrgPool0(includeCatalog){
 var ic=(includeCatalog!==false);
 var rp=root.RW_PUBORGS||null;
 var _c=_pubPoolC[ic?'1':'0'];
 if(_c&&_c.rp===rp&&(!ic||rp))return _c.arr; /* [B316] 풀 캐시 — 원소 불변(정적 카탈로그) */
 var out=PUB16.slice();
 if(ic){try{var cat=pubOrgsCatalog();for(var i=0;i<cat.length;i++)out.push(cat[i]);}catch(e){}}
 _pubPoolC[ic?'1':'0']={rp:rp,arr:out};
 return out;
}
var _pubOfMapC=null;
function pubOrgOf0(id,includeCatalog){
 if(!id)return null;
 var pool=pubOrgPool(includeCatalog);
 if(typeof id==='string'){ /* [B316] O(1) 조회 맵 — 최초 1회 구축, pool 순서 그대로 첫 일치 */
  if(!_pubOfMapC||_pubOfMapC.pool!==pool){var _mp=Object.create(null);for(var i0=0;i0<pool.length;i0++){var _o=pool[i0];if(!_o)continue;if(_mp[_o.id]===undefined)_mp[_o.id]=_o;if(_o.jobId&&_mp[_o.jobId]===undefined)_mp[_o.jobId]=_o;}_pubOfMapC={pool:pool,map:_mp};}
  var _hit=_pubOfMapC.map[id];if(_hit!==undefined)return _hit;return null;
 }
 for(var i=0;i<pool.length;i++)if(pool[i].id===id||(pool[i].jobId&&pool[i].jobId===id))return pool[i];
 return null;
}
/* [B305] 렌더 1회 메모 — 공공기관 카탈로그·풀·조회를 패널 렌더마다 반복 생성하지 않는다 */
function pubOrgsCatalog(){var m=_pmGet();if(m){if(Object.prototype.hasOwnProperty.call(m,'lc.cat'))return m['lc.cat'];return m['lc.cat']=pubOrgsCatalog0();}return pubOrgsCatalog0();}
function pubOrgPool(includeCatalog){var m=_pmGet();if(m){var k='lc.pool|'+(includeCatalog!==false?'1':'0');if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=pubOrgPool0(includeCatalog);}return pubOrgPool0(includeCatalog);}
function pubOrgOf(id,includeCatalog){var m=_pmGet();if(m){var k='lc.po|'+String(id)+'|'+(includeCatalog!==false?'1':'0');if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=pubOrgOf0(id,includeCatalog);}return pubOrgOf0(id,includeCatalog);}
function corpCatOf(id){for(var i=0;i<CORP_ENTS.length;i++)if(CORP_ENTS[i].id===id)return CORP_ENTS[i];return null;}
function corpPoolOf(catId){var c=corpCatOf(catId);return (c&&c.pool)?c.pool:[];}
function corpCompanyOf(id){for(var i=0;i<CORP_ENTS.length;i++){var pl=CORP_ENTS[i].pool||[];for(var j=0;j<pl.length;j++)if(pl[j].id===id)return {cat:CORP_ENTS[i].id,co:pl[j]};}return null;}
function corpCount(){var n=0;for(var i=0;i<CORP_ENTS.length;i++)n+=(CORP_ENTS[i].pool||[]).length;return n;}
function pickCorpByHash(node,catId){
 var pl=corpPoolOf(catId);if(!pl.length)return null;
 var uid=(node&&node.uid)||'';
 return pl[zHash('b276|corp|'+uid+'|'+catId)%pl.length];
}
function defaultEntity(node,track){
 if(!track||!track.entities)return null;
 if(track.id==='corp'){
  var cat=track.entities[zHash('b232|ent|'+(node&&node.uid||'')+'|corp')%track.entities.length];
  var co=pickCorpByHash(node,cat.id);
  return co?{cat:cat.id,id:co.id,name:co.name,kind:'company'}:null;
 }
 if(track.id==='pubcorp'){
  /* [B279] 실제 공공기관 354곳(기존 15 + 카탈로그 339) 풀에서 결정적 배정 — 카탈로그가 없으면 기존 PUB16 그대로 */
  var _pool=[];try{_pool=pubOrgPool(true);}catch(ePool){}
  if(_pool&&_pool.length)return _pool[zHash('b232|ent|'+(node&&node.uid||'')+'|pubcorp')%_pool.length];
  return PUB16[zHash('b232|ent|'+(node&&node.uid||'')+'|pubcorp')%PUB16.length];
 }
 return track.entities[zHash('b232|ent|'+(node&&node.uid||'')+'|'+track.id)%track.entities.length];
}
/* [B276] 구세이브(대기업 그룹·보험사·주요 공기업 등 추상 명칭) → 실제 게임 기업·기관 자동 마이그레이션 (결정적 zHash) */
function ensureCareerEntity(c,node){
 if(!c||!c.track)return null;
 var t=TRACKS[c.track];if(!t||!t.entities)return null;
 if(node&&node.uid&&!c.uid)c.uid=node.uid;
 if(c.ev>=276&&c.corpId&&c.corpName&&c.corpKind)return {kind:c.corpKind,id:c.corpId,name:c.corpName,cat:c.cat||null,jobId:c.jobId||null};
 var hk=c.uid||('h'+(c.hiredAt||0));
 if(t.id==='corp'){
  var hit=c.entity?corpCompanyOf(c.entity):null;
  var catId=hit?hit.cat:(corpCatOf(c.entity)?c.entity:null);
  if(!catId&&c.entity&&c.entity!=='corp'){var _h=corpCompanyOf(c.entity);if(_h)catId=_h.cat;}
  if(!catId)catId=t.entities[zHash('b232|ent|'+hk+'|corp')%t.entities.length].id;
  var co=(hit&&hit.cat===catId)?hit.co:pickCorpByHash({uid:hk},catId);
  if(!co)return null;
  c.cat=catId;c.corpId=co.id;c.corpName=co.name;c.corpKind='company';c.ev=276;
  return {kind:'company',id:co.id,name:co.name,cat:catId,jobId:null};
 }
 if(t.id==='pubcorp'){
  var org=c.entity?pubOrgOf(c.entity,true):null;
  if(!org)org=PUB16[zHash('b276|org|'+hk)%PUB16.length];
  c.corpId=org.id;c.corpName=org.name;c.corpKind='org';c.cat=null;c.jobId=org.jobId||(org.ext?null:org.id);c.ev=276;
  if(!c.entity||!pubOrgOf(c.entity,true))c.entity=org.id;
  return {kind:'org',id:org.id,name:org.name,cat:null,jobId:c.jobId||null};
 }
 return null;
}
function entityRefOf(c){if(!c)return null;try{return ensureCareerEntity(c,null);}catch(e){return null;}}
function rankNameOf(career){var t=TRACKS[career.track];if(!t)return '';var lv=clamp(career.level,1,t.maxLevel);if(career.track==='corp'){var cid=career.corpId||null;if(!cid){try{var r0=entityRefOf(career);if(r0&&r0.id)cid=r0.id;}catch(e0){}}return rankNameFor('corp',cid||career.entity,lv);}if(career.track==='pubcorp')return rankNameFor('pubcorp',null,lv);return t.steps[lv-1]||'';}
/* [B278] 자리 승계 스냅샷 — 승진·파면·퇴사 직전 자리의 실제 기업·기관(실기업명 포함)을 기록 · [B309] 보직(post) 포함 */
function lsPrevSnap(c){var r=null;try{r=entityRefOf(c);}catch(e){}return {track:c.track,entity:c.entity||null,entityId:r?r.id:null,entityName:r?r.name:null,cat:r?r.cat:null,kind:r?r.kind:null,jobId:(r&&r.jobId!=null?r.jobId:null),level:c.level,rankName:rankNameOf(c),post:c.post||null,title:titleOf(c)};}
function careerLabel0(career){
 if(!career)return '';
 var t=TRACKS[career.track];if(!t)return '';
 var rk=titleOf(career); /* [B309] 직급 + 보직(있으면 ' · 서울본부장') — 보직 없으면 직급만 */
 if(t.id==='diplo')return t.icon+' 외교부 '+rk+' Lv.'+career.level;
 if(t.id==='legal')return t.icon+' '+rk+' Lv.'+career.level;
 var ref=entityRefOf(career);
 if(ref&&ref.name)return t.icon+' '+ref.name+' '+rk+' Lv.'+career.level;
 var e=entityOf(t,career.entity);var en=e?e.name:(career.entity||t.name);
 return t.icon+' '+en+' '+rk+' Lv.'+career.level;
}
/* [B305] 렌더 1회 메모 — 같은 경력의 직위 라벨을 트리·카드·후보가 반복 계산하지 않는다 ([B309] 보직 포함 키) */
function careerLabel(career){var m=_pmGet();if(m&&career&&career.track){var k='lc.cl|'+career.track+'|'+career.level+'|'+(career.corpId||career.entity||'')+'|'+(career.corpName||'')+'|'+(career.cat||'')+'|'+(career.post||'');if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=careerLabel0(career);}return careerLabel0(career);}
/* [B309] 구세이브 직급 자동 안전 마이그레이션 — 5단계 직급 → 새 직급 사다리(corp 9단계 · pubcorp 8단계), 데이터 무손실
 *   corp    : 1 신입→사원(1) · 2 대리/과장→대리(2) · 3 팀장→과장(3)+보직 팀장 · 4 임원→상무(6) · 5 대표이사/CEO·행장→최고직급(9)
 *   pubcorp : 1 사원/대리→사원(1) · 2 과장/차장→과장(3) · 3 부장(지사장)→부장(5)+보직 지사장 · 4 본부장(지역본부장)→상임이사(6)+보직 지역본부장 · 5 사장/기관장→사장/기관장(8)
 *   · c.v309===309 면 이미 마이그레이션 완료(멱등) · 보직은 새 사다리 기준으로 engine-line-headcount 가 재배정한다. */
var MIG_CORP_B309={1:1,2:2,3:3,4:6,5:9};
var MIG_PUB_B309={1:1,2:3,3:5,4:6,5:8};
/* [B309] 해·검법·외교부 자동 마이그레이션 — 구 5~6단계 → 현실 직급 사다리(외교부 8단계 · 검찰 7단계) */
var MIG_DIPLO_B309={1:1,2:2,3:3,4:4,5:7,6:8};
var MIG_LEGAL_B309={1:1,2:2,3:3,4:4,5:5}; /* 구 검찰 4단계 지청장 → 차장검사(4) + 보직 지청장 */
function migrateCareerB309(c,node){
 if(!c||!c.track)return c;
 if(c.v309===309)return c;
 var old=Math.floor(+c.level||1);
 if(c.track==='corp'){
  if(MIG_CORP_B309[old])c.level=MIG_CORP_B309[old];
  if(old===3)c.post='팀장';else c.post=''; /* 구 팀장 → 과장 + 보직 팀장 · 구 임원 → 상무 + 보직은 자동 배정 */
 }else if(c.track==='pubcorp'){
  if(MIG_PUB_B309[old])c.level=MIG_PUB_B309[old];
  c.post=''; /* 구 부장(지사장)·본부장(지역본부장) → 부장·상임이사 + 보직(지사장·지점장 / 지역본부장) 자동 배정 */
 }else if(c.track==='diplo'){
  if(MIG_DIPLO_B309[old])c.level=MIG_DIPLO_B309[old]; /* 구 1차관(5)→1차관(7) · 구 장관(6)→장관(8) */
 }else if(c.track==='legal'){
  if(MIG_LEGAL_B309[old])c.level=MIG_LEGAL_B309[old];
  if(old===4)c.post='지청장'; /* 구 지청장(4) → 차장검사(4) + 보직 지청장 */
 }
 c.legacyLevelB309=old;
 c.v309=309;
 try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.ensureCareerPost)root.RW_LINE_HEADCOUNT.ensureCareerPost(STATE(),node,c);}catch(eP){}
 return c;
}

/* active career: node.career 가 살아있는지(파면·퇴사 시 null 로 비움) — [B309] 구세이브 직급 자동 마이그레이션 훅 */
function careerOf0(node){var c=node&&node.career;if(!c||!c.track||!TRACKS[c.track])return null;try{migrateCareerB309(c,node);}catch(eM){}try{ensureCareerEntity(c,node);}catch(e){}return c;}
function careerOf(node){var m=_pmGet();if(m&&node&&node.uid){var k='lc.co|'+node.uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=careerOf0(node);}return careerOf0(node);}

/* ─────────────────────────── 권한·보너스 (engine-sim / b221 훅이 호출) ─────────────────────────── */
function hasDiploAuthority(s){
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return false;
  for(var uid in pp.nodes){var n=pp.nodes[uid];var c=careerOf(n);if(c&&c.track==='diplo'&&c.level>=7)return true; /* [B309] 1차관(7) 이상 — 외교·통상 개방 */}
 }catch(e){}
 return false;
}
function diploAuthorityLabel(s){
 try{
  var pp=s&&s.proxyPol;if(pp&&pp.nodes){
   for(var uid in pp.nodes){var n=pp.nodes[uid];var c=careerOf(n);if(c&&c.track==='diplo'&&c.level>=7){return '내 라인 외교부 '+(c.level>=8?'장관':'1차관')+' — '+n.name;}}
  }
 }catch(e){}
 return '';
}
function hasProsecutorGeneral(s){
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return false;
  for(var uid in pp.nodes){var n=pp.nodes[uid];var c=careerOf(n);if(c&&c.track==='legal'&&c.level>=7)return true; /* [B309] 검찰총장(7) */}
 }catch(e){}
 return false;
}
function prosecutorLabel(s){
 try{
  var pp=s&&s.proxyPol;if(pp&&pp.nodes){
   for(var uid in pp.nodes){var n=pp.nodes[uid];var c=careerOf(n);if(c&&c.track==='legal'&&c.level>=7)return '검찰총장 — '+n.name;}
  }
 }catch(e){}
 return '';
}
function legalCostMult(s){return hasProsecutorGeneral(s)?0.6:1;}       /* 221 수사 법무비 −40% */
function exposureDecayMult(s){return hasProsecutorGeneral(s)?2:1;}     /* 노출도 자연 감쇠 2배 */
function pubcorpExecCount(s){
 var n=0;try{var pp=s&&s.proxyPol;if(pp&&pp.nodes)for(var uid in pp.nodes){var c=careerOf(pp.nodes[uid]);if(c&&c.track==='pubcorp'&&c.level>=TRACKS.pubcorp.maxLevel)n++;}}catch(e){}
 return n;
}
function corpCeoCount(s){
 var n=0;try{var pp=s&&s.proxyPol;if(pp&&pp.nodes)for(var uid in pp.nodes){var c=careerOf(pp.nodes[uid]);if(c&&c.track==='corp'&&c.level>=TRACKS.corp.maxLevel)n++;}}catch(e){}
 return n;
}
/* [B309] 직급 계산 보정 — corp(9단계)·pubcorp(8단계) 만 1~5 등가 스케일로 환산(비용·확률·가상규모 기존 밸런스 유지) · diplo·legal 은 기존 그대로 */
function lvForCalc(c){
 if(!c)return 1;
 var lv=+c.level||1;var t=TRACKS[c.track];
 if(!t||(c.track!=='corp'&&c.track!=='pubcorp'))return lv;
 return Math.round((1+(clamp(lv,1,t.maxLevel)-1)/(t.maxLevel-1)*4)*100)/100;
}
function controlContractBonus(s){try{var RC=root.RW_LINE_CONTROL;if(RC&&RC.contractBonus)return RC.contractBonus(s);}catch(eCb282){}return null;} /* [B282] 장악 기관·기업 우대 */
function pubcorpFavorBonus(s){var _cb282=controlContractBonus(s);return Math.min(PUB_BONUS_CAP, r2(pubcorpExecCount(s)*PUB_BONUS_PER+((_cb282&&_cb282.favor)||0)));}   /* 발주/경영 우호 보너스 (상한 캡) — [B282] 장악 기관 우대 가산 */
function corpCreditBonus(s){var _cb282=controlContractBonus(s);return Math.min(CORP_CREDIT_CAP, corpCeoCount(s)*CORP_CREDIT_PER+((_cb282&&_cb282.credit)||0));}        /* 신용 보너스 (상한 캡) — [B282] 장악 기업 우대 가산 */
function corpInfoBonus(s){return Math.min(CORP_INFO_CAP, r2(corpCeoCount(s)*CORP_INFO_PER));}          /* 금융/투자 정보 보너스 (상한 캡) */

/* ─────────────────────────── 비용·확률 ─────────────────────────── */
function prepMultOf(prep){return [1,1.5,2][clamp(prep==null?1:Math.floor(prep),0,2)];}
function prepBonusOf(prep){return [0,0.10,0.20][clamp(prep==null?1:Math.floor(prep),0,2)];}
function hireCost(s,trackId,nodeDepth,prep){
 var t=TRACKS[trackId];if(!t)return 0;
 return priceOf(s,Math.round(t.hireBase*multOfDepth(nodeDepth)*prepMultOf(prep)));
}
function hireChance(s,node,trackId,prep){
 var t=TRACKS[trackId];if(!t)return 0;
 var skill=clamp((node&&node.skill)||40,0,100);
 return clamp(0.20+skill*0.006+prepBonusOf(prep),0.05,0.98);
}
function supportCost(s,node){
 var c=careerOf(node);if(!c)return 0;var t=TRACKS[c.track];
 return priceOf(s,Math.round(t.supportBase*multOfDepth(node.depth)*lvForCalc(c)));
}
function supportChance(s,node){
 var c=careerOf(node);if(!c)return 0;
 var skill=clamp(node.skill||40,0,100);
 return clamp(0.25+skill*0.006+0.10-0.05*(lvForCalc(c)-1),0.05,0.95);
}
function lobbyCost(s,node,risky){
 var c=careerOf(node);if(!c)return 0;var t=TRACKS[c.track];
 return priceOf(s,Math.round(t.lobbyBase*(risky?1.5:1)*multOfDepth(node.depth)*lvForCalc(c)));
}
function lobbyChance(s,node,risky){
 var base=supportChance(s,node);
 return clamp(base+(risky?0.18:0.12),0.05,0.97);
}
function lobbyRisk(s,node,risky){
 var c=careerOf(node);
 if(!c)return risky?0.30:0.10;
 var base;
 if(risky)base=clamp(0.30+0.10*(c.riskyCount||0),0.05,0.80);   /* 무리한 로비 반복 시 적발 위험 누적(+10%p씩) */
 else base=clamp(0.10+0.03*(c.lobbyCount||0),0.05,0.50);       /* 일반 인맥 로비는 완만하게 누적 */
 try{var RC282=root.RW_LINE_CONTROL;if(RC282&&RC282.careerMods){var m282=RC282.careerMods(s,c);if(m282&&m282.lobbyRiskMult&&m282.lobbyRiskMult!==1)base=clamp(base*m282.lobbyRiskMult,0.05,0.80);}}catch(eLr282){} /* [B282] 완전 장악 — 내부 감사·징계 방어력↑(적발 위험 ×0.5) */
 return base;
}

/* ─────────────────────────── 1) 취업 (항상 Lv.1 맨 밑 입사) ─────────────────────────── */
function hire(s,uid,trackId,entityId,opts){
 opts=opts||{};
 var pp=ensure(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[uid];
 if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var t=TRACKS[trackId];if(!t)return fail('알 수 없는 취업 트랙입니다 (diplo·legal·pubcorp·corp)');
 if(careerOf(node))return fail(node.name+'은(는) 이미 '+careerLabel(node.career)+' — [승진 지원]·[로비]로 올리세요');
 var now=s.clock||0;
 if(node.careerRehireAt&&now<(node.careerRehireAt||0))return fail('파면 후 재취업 금지 기간 D-'+Math.max(0,Math.ceil(((node.careerRehireAt||0)-now)/DAY_MIN))+'일');
 var prep=clamp(opts.prep==null?1:Math.floor(opts.prep),0,2);
 var ent=null;
 if(t.entities){
  if(entityId){
   /* [B276] entityId — corp: 분야(chaebol·semicon·…) 또는 실제 기업 id / pubcorp: 실제 기관 id(jobId) */
   if(t.id==='corp'){
    var _cat=corpCatOf(entityId),_hit=corpCompanyOf(entityId);
    if(_cat){var _co=pickCorpByHash(node,_cat.id);ent=_co?{cat:_cat.id,id:_co.id,name:_co.name,kind:'company'}:null;}
    else if(_hit){ent={cat:_hit.cat,id:_hit.co.id,name:_hit.co.name,kind:'company'};}
   }else if(t.id==='pubcorp'){
    var _org=pubOrgOf(entityId,true);if(_org)ent={id:_org.id,name:_org.name,kind:'org',jobId:_org.jobId||(_org.ext?null:_org.id)};
   }else ent=entityOf(t,entityId);
   if(!ent)return fail(t.name+'에 없는 기관입니다: '+entityId);
  }else ent=defaultEntity(node,t);
 }
 var _hcH=hcBlockFor(s,t.id,(ent?ent.id:null),1,uid,'hire'); /* [B281] Lv.1 신규 입사 정원(TO) 체크 */
 if(_hcH){careerPP(pp).stats.seatBlocks++;return fail('🚫 '+_hcH);}
 var cost=hireCost(s,t.id,node.depth,prep);
 if((p.cash||0)<cost)return fail('준비금 부족 — 필요 '+fmtWon(cost));
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 ledgerAdd(s,'정치','심복 취업 준비금 — '+node.name+' ('+t.name+' '+t.steps[0]+')',-cost,[{k:'정치',t:'취업 준비금 · '+node.depth+'차 '+node.name+' → '+t.name+' '+t.steps[0]+' (준비금 '+(prep+1)+'단계)',a:-cost}]);
 var cc=careerPP(pp);cc.seq++;
 var chance=hireChance(s,node,t.id,prep);
 var roll=h01('b232|hire|'+uid+'|'+t.id+'|'+(ent?ent.id:'')+'|'+prep+'|'+cc.seq);
 node.lastHireTryAt=now;
 if(roll>=chance){
  cc.stats.hiresFail++;
  pushFeed(s,'📄 심복 취업 탈락 — '+node.depth+'차 '+node.name+' · '+t.name+' (합격률 '+Math.round(chance*100)+'% · 준비금 '+fmtWon(cost)+' 소진)','warn');
  return ok({hired:false,cost:cost,chance:chance,roll:roll,prep:prep,track:t.id,level:0,cash:p.cash,msg:'📄 '+node.name+' '+t.name+' 취업 탈락 — 합격률 '+Math.round(chance*100)+'% · 준비금 '+fmtWon(cost)+' 소진 (재도전 가능)'});
 }
 /* 항상 Lv.1(맨 밑)으로 입사 — 고위직 직행 불가(opts.level 등은 읽지 않음) */
 node.career={track:t.id,entity:(t.id==='corp'?(ent&&ent.cat?ent.cat:(ent?ent.id:null)):(ent?ent.id:null)),level:1,hiredAt:now,since:now,lastSupportAt:0,lastLobbyAt:0,lobbyCount:0,riskyCount:0,scandals:0,attempts:0,uid:uid,post:'',v309:309};
 if(ent){node.career.corpId=ent.id;node.career.corpName=ent.name;node.career.corpKind=(t.id==='corp'?'company':'org');if(t.id==='corp')node.career.cat=ent.cat||null;if(t.id==='pubcorp')node.career.jobId=ent.jobId||(ent.ext?null:ent.id);node.career.ev=276;}
 else if(t.entities){ensureCareerEntity(node.career,node);}
 node.careerFiredAt=0;node.careerRehireAt=0;
 var lab=careerLabel(node.career);
 var _refH=entityRefOf(node.career);
 cc.stats.hires++;
 pushFeed(s,'💼 심복 취업 — '+node.depth+'차 '+node.name+' → '+lab+' (준비금 '+fmtWon(cost)+' · 합격률 '+Math.round(chance*100)+'% · 맨 밑 Lv.1 입사)','good');
 return ok({hired:true,cost:cost,chance:chance,roll:roll,prep:prep,track:t.id,entity:node.career.entity,corpId:_refH?_refH.id:null,corpName:_refH?_refH.name:null,entityKind:_refH?_refH.kind:null,level:1,careerLabel:lab,career:careerView(s,node),cash:p.cash,msg:'💼 '+node.name+' 취업 성공 — '+lab+' (준비금 '+fmtWon(cost)+' · 합격률 '+Math.round(chance*100)+'%)'});
}

/* ────────────── [B276-버그1] 동일 기관·기업 최고직급(단일 자리) 1인 제한 ────────────── */
function jobRanksOfId(jobId){
 var L=root.RW_LIFE||null;if(!L){try{if(CORE&&CORE._l)L=CORE._l;}catch(eL){}}
 if(!L||!L.JOB_MAP)return null;
 var j=L.JOB_MAP[jobId];if(!j)return null;
 if(j.ranks&&j.ranks.length)return j.ranks;
 if(j.ladder&&L.PUBLIC_LADDERS&&L.PUBLIC_LADDERS[j.ladder])return L.PUBLIC_LADDERS[j.ladder].ranks||null;
 return null;
}
function seatKeyOf(c,ref){
 var t=TRACKS[c.track];if(!t)return '';
 if(t.id==='diplo'||t.id==='legal')return t.id;   /* 외교부 장관·검사장은 트랙 전체 1자리 */
 return c.track+':'+(ref?ref.id:(c.corpId||c.entity||''));
}
function playerHoldsTopSeat(s,c,ref){
 try{
  var p=s&&s.player,j=p&&p.job;if(!j)return false;
  if(c.track==='pubcorp'&&ref){
   var jid=ref.jobId||ref.id;var ranks=jobRanksOfId(jid);
   if(j.id===jid&&ranks&&ranks.length&&(j.rankIdx||0)>=ranks.length-1)return true;
   return false;
  }
  if(c.track==='corp'&&ref){
   if(j.companyId&&j.companyId===ref.id){
    var co=(SIM()&&SIM().companyOf)?SIM().companyOf(s,ref.id):null;
    var top=(co&&typeof co.ceoRankIdx==='number')?co.ceoRankIdx:99;
    return (j.rankIdx||0)>=top;
   }
   return false;
  }
 }catch(e){}
 return false;
}
/* 같은 최고 자리(엔티티·트랙의 최고직급=t.maxLevel)에 이미 다른 노드 또는 본체 유저가 앉아 있는지 */
function topSeatHolders(s,c,excludeUid,ref){
 var out=[];try{
  var t=TRACKS[c.track];if(!t)return out;
  var rf=ref||entityRefOf(c);var key=seatKeyOf(c,rf);
  var pp=s&&s.proxyPol;
  if(pp&&pp.nodes){
   for(var uid in pp.nodes){
    if(uid===excludeUid)continue;
    var n=pp.nodes[uid];if(!n)continue;var oc=careerOf(n);if(!oc||oc.track!==c.track)continue;
    if((oc.level||1)<t.maxLevel)continue;
    if(seatKeyOf(oc,entityRefOf(oc))!==key)continue;
    out.push({uid:uid,name:n.name,depth:n.depth||1,level:oc.level,self:false});
   }
  }
  if(playerHoldsTopSeat(s,c,rf)){out.push({uid:'me',name:(s.player&&s.player.name)||'나',depth:0,level:t.maxLevel,self:true});}
 }catch(e){}
 return out;
}
function isTopSeatTaken(s,c,excludeUid){var h=topSeatHolders(s,c,excludeUid);return h.length?h[0]:null;}
function topSeatBlockMsg(s,c,holders){
 var t=TRACKS[c.track];var ref=entityRefOf(c);var seat=t?(rankNameFor(t.id,(ref&&ref.id)||c.entity,t.maxLevel)||t.steps[t.maxLevel-1]):'최고직급';
 var h=holders&&holders.length?holders[0]:null;
 var who=h?(h.self?('본체 '+(h.name||'나')):(h.depth+'차 '+h.name)):'';
 return '이미 '+(ref?ref.name+' ':'')+'최고직급('+seat+')에 '+(who?who+' 재직 중':'재직자가 있습니다')+' — 전보 또는 하위 임원(Lv.'+(t.maxLevel-1)+') 대기';
}
/* 구세이브에 이미 최고직급 중복이 있으면 → 먼저 승진한 노드 유지, 후발 노드를 Lv.max-1 로 안전 조정(결정적) */
function normalizeTopSeats(s,pp){
 if(!s||!pp||!pp.nodes)return 0;
 var fixed=0,groups={};
 for(var uid in pp.nodes){
  var n=pp.nodes[uid];if(!n)continue;var c=careerOf(n);if(!c)continue;
  var t=TRACKS[c.track];if(!t||(c.level||1)<t.maxLevel)continue;
  var key=seatKeyOf(c,entityRefOf(c));
  (groups[key]=groups[key]||[]).push({uid:uid,n:n,c:c});
 }
 for(var k in groups){
  var arr=groups[k];if(arr.length<2)continue;
  arr.sort(function(a,b){return ((a.c.lastPromotedAt||0)-(b.c.lastPromotedAt||0))||((a.n.depth||1)-(b.n.depth||1))||String(a.uid).localeCompare(String(b.uid));});
  var playerTop=playerHoldsTopSeat(s,arr[0].c,entityRefOf(arr[0].c));
  for(var i=0;i<arr.length;i++){
   if(!playerTop&&i===0)continue;
   var x=arr[i];var tt=TRACKS[x.c.track];
   x.c.level=Math.max(1,tt.maxLevel-1);x.c.seatAdjustedAt=s.clock||0;
   if(!x.c.seatNote)x.c.seatNote='최고직급 중복 → Lv.'+x.c.level+' 조정';
   fixed++;
  }
 }
 return fixed;
}

/* ─────────────────────────── 2) 승진 지원 · 인맥 로비 ─────────────────────────── */
function applyPromotion(s,pp,node,nextLevel,how){
 var cc=careerPP(pp);var c=node.career;var t=TRACKS[c.track];
 var _lsPrev=lsPrevSnap(c); /* [B278] 승진 전 자리 스냅샷 */
 if(t&&nextLevel>=t.maxLevel){var _hdA=topSeatHolders(s,c,node.uid);if(_hdA.length){cc.stats.seatBlocks++;return null;}}
 var _hcA=hcBlock(s,c,nextLevel,node.uid,'promo');if(_hcA){cc.stats.seatBlocks++;return null;} /* [B281] 목표 직급 정원(TO) 마감 차단 */
 c.level=nextLevel;c.lastPromotedAt=s.clock||0;
 try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.ensureCareerPost)root.RW_LINE_HEADCOUNT.ensureCareerPost(s,node,c);}catch(ePostP){} /* [B309] 새 직급에 맞는 보직(Post) 재배정 — 직급 TO 와 별도 */
 cc.stats.promotions++;
 var lab=careerLabel(c);
 var extra='';
 if(t.id==='diplo'&&c.level===7)extra=' · 🌐 외교·통상 권한 개방 (1차관)!';
 if(t.id==='diplo'&&c.level===8)extra=' · 🌐 외교부 장관 등극!';
 if(t.id==='legal'&&c.level===7)extra=' · ⚖️ 검찰총장 — 노출 감쇠 ×2 · 221 법무비 −40%!';
 if(t.id==='pubcorp'&&c.level===t.maxLevel)extra=' · 🏭 사장/기관장 — 발주/경영 우호 보너스(상한 캡)';
 if(t.id==='corp'&&c.level===t.maxLevel)extra=' · 🏢 '+rankNameOf(c)+' — 신용/투자정보 보너스(상한 캡)'; /* [B309] 최고직급(9단) 업종별 직함 */
 pushFeed(s,'📈 심복 승진('+how+') — '+node.depth+'차 '+node.name+' → '+lab+extra,'good');
 try{if(root.RW_LINE_SUCCESSION&&root.RW_LINE_SUCCESSION.onPromoted)root.RW_LINE_SUCCESSION.onPromoted(s,pp,node,_lsPrev,how);}catch(_eLs278){} /* [B278] 빈 자리 기록·자동 자리 승계 */
 return lab;
}
function promoteSupport(s,uid,opts){
 opts=opts||{};
 var pp=ensure(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[uid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var c=careerOf(node);if(!c)return fail(node.name+'은(는) 취업 중이 아닙니다 — 먼저 [💼 취업]');
 var t=TRACKS[c.track];if(c.level>=t.maxLevel)return fail(node.name+'은(는) 이미 최고 직위('+careerLabel(c)+')입니다');
 if(c.level+1>=t.maxLevel){var _hdS=topSeatHolders(s,c,uid);if(_hdS.length){careerPP(pp).stats.seatBlocks++;return fail(topSeatBlockMsg(s,c,_hdS));}}
 var _hcS=hcBlock(s,c,c.level+1,uid,'promo');if(_hcS){careerPP(pp).stats.seatBlocks++;return fail('🚫 '+_hcS);} /* [B281] 정원(TO) 마감 — 비용 차감 전 차단 */
 var now=s.clock||0;
 var cdUntil=(c.lastSupportAt||0)+SUPPORT_CD_DAYS*DAY_MIN;
 if(now<cdUntil)return fail('성과 지원 쿨다운 D-'+Math.ceil((cdUntil-now)/DAY_MIN)+'일');
 var cost=supportCost(s,node);
 if((p.cash||0)<cost)return fail('지원 자금 부족 — 필요 '+fmtWon(cost));
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 ledgerAdd(s,'정치','심복 승진 성과 지원 — '+node.name+' ('+c.level+'→'+(c.level+1)+'단계)',-cost,[{k:'정치',t:'성과 지원 · '+node.depth+'차 '+node.name+' '+careerLabel(c),a:-cost}]);
 var cc=careerPP(pp);cc.seq++;c.lastSupportAt=now;c.attempts=(c.attempts||0)+1;
 var chance=supportChance(s,node);
 var roll=h01('b232|sup|'+uid+'|'+c.track+'|'+c.level+'|'+cc.seq);
 if(roll>=chance){
  pushFeed(s,'📉 성과 지원 실패 — '+node.depth+'차 '+node.name+' '+careerLabel(c)+' 승진 불발 (성공률 '+Math.round(chance*100)+'% · 지원금 '+fmtWon(cost)+')','warn');
  return ok({promoted:false,cost:cost,chance:chance,roll:roll,level:c.level,career:careerView(s,node),cash:p.cash,msg:'📉 '+node.name+' 승진 불발 — '+careerLabel(c)+' (성공률 '+Math.round(chance*100)+'% · '+fmtWon(cost)+' 소진 · '+SUPPORT_CD_DAYS+'일 쿨다운)'});
 }
 var before=careerLabel(c);
 var lab=applyPromotion(s,pp,node,c.level+1,'성과 지원');
 if(!lab){return fail(hcReason(s,c,c.level+1,uid)||topSeatBlockMsg(s,c,topSeatHolders(s,c,uid)));}
 return ok({promoted:true,cost:cost,chance:chance,roll:roll,before:before,level:c.level,careerLabel:lab,career:careerView(s,node),cash:p.cash,msg:'📈 '+node.name+' 승진 — '+lab+' (지원금 '+fmtWon(cost)+' · 성공률 '+Math.round(chance*100)+'%)'});
}
function promoteLobby(s,uid,opts){
 opts=opts||{};
 var pp=ensure(s);if(!pp)return fail('세이브 상태가 없습니다');
 var p=s.player;var node=pp.nodes[uid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var c=careerOf(node);if(!c)return fail(node.name+'은(는) 취업 중이 아닙니다 — 먼저 [💼 취업]');
 var t=TRACKS[c.track];if(c.level>=t.maxLevel)return fail(node.name+'은(는) 이미 최고 직위('+careerLabel(c)+')입니다');
 if(c.level+1>=t.maxLevel){var _hdL=topSeatHolders(s,c,uid);if(_hdL.length){careerPP(pp).stats.seatBlocks++;return fail(topSeatBlockMsg(s,c,_hdL));}}
 var _hcL=hcBlock(s,c,c.level+1,uid,'promo');if(_hcL){careerPP(pp).stats.seatBlocks++;return fail('🚫 '+_hcL);} /* [B281] 정원(TO) 마감 — 비용 차감 전 차단 */
 var now=s.clock||0;
 var cdUntil=(c.lastLobbyAt||0)+LOBBY_CD_DAYS*DAY_MIN;
 if(now<cdUntil)return fail('인맥 로비 쿨다운 D-'+Math.ceil((cdUntil-now)/DAY_MIN)+'일');
 var risky=!!opts.risky;
 var cost=lobbyCost(s,node,risky);
 if((p.cash||0)<cost)return fail('로비 자금 부족 — 필요 '+fmtWon(cost));
 p.cash=(p.cash||0)-cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 var cc=careerPP(pp);cc.seq++;c.lastLobbyAt=now;c.lobbyCount=(c.lobbyCount||0)+1;if(risky)c.riskyCount=(c.riskyCount||0)+1;c.attempts=(c.attempts||0)+1;
 var riskyTxt=risky?'무리한 로비':'인맥 로비';
 ledgerAdd(s,'정치','심복 승진 '+riskyTxt+' — '+node.name+' ('+c.level+'→'+(c.level+1)+'단계)',-cost,[{k:'정치',t:riskyTxt+' · '+node.depth+'차 '+node.name+' '+careerLabel(c),a:-cost}]);
 cc.stats.lobbies++;
 var risk=lobbyRisk(s,node,risky);
 var sroll=h01('b232|lobby|'+uid+'|'+c.track+'|'+c.level+'|'+cc.seq);
 if(sroll<risk){
  /* 부정청탁 적발 → 파면 + 본체 노출도 ↑ + 재취업 금지 30일 */
  var prevLab=careerLabel(c);
  var expAdd=clamp(10+2*lvForCalc(c)+(risky?2:0),0,30);
  var _lsPrevF=lsPrevSnap(c); /* [B278] 파면 전 자리 스냅샷 */
  node.career=null;node.careerFiredAt=now;node.careerRehireAt=now+REHIRE_CD_DAYS*DAY_MIN;
  pp.exposure=clamp(r1((pp.exposure||0)+expAdd),0,100);
  cc.stats.scandals++;cc.stats.fires++;
  pushFeed(s,'🚨 부정청탁 적발 — '+node.depth+'차 '+node.name+' 파면! ('+prevLab+' · '+riskyTxt+' 적발률 '+Math.round(risk*100)+'%) · 본체 노출도 +'+expAdd+' → '+pp.exposure+' · '+REHIRE_CD_DAYS+'일 재취업 금지','bad');
  pushNews(s,{tag:'[속보]',cat:'politics',headline:'부정청탁 적발 — 내 라인 '+node.name+' 파면',body:node.name+'이(가) '+riskyTxt+'를 통해 승진 청탁을 하다 적발돼 파면됐다. 비선 라인 노출도가 '+pp.exposure+'까지 올랐다.',kind:'bad'});
  try{if(root.RW_LINE_SUCCESSION&&root.RW_LINE_SUCCESSION.onFired)root.RW_LINE_SUCCESSION.onFired(s,pp,node,_lsPrevF);}catch(_eLsF278){} /* [B278] 파면 빈 자리 기록 */
  return ok({fired:true,scandal:true,risky:risky,cost:cost,risk:risk,sroll:sroll,exposureAdded:expAdd,exposureTotal:pp.exposure,rehireAt:node.careerRehireAt,cash:p.cash,msg:'🚨 부정청탁 적발 — '+node.name+' 파면! 본체 노출도 +'+expAdd+' → '+pp.exposure+' · '+REHIRE_CD_DAYS+'일 재취업 금지'});
 }
 var chance=lobbyChance(s,node,risky);
 var roll=h01('b232|lobp|'+uid+'|'+c.track+'|'+c.level+'|'+cc.seq);
 if(roll>=chance){
  pushFeed(s,'📉 '+riskyTxt+' 실패 — '+node.depth+'차 '+node.name+' '+careerLabel(c)+' 승진 불발 (적발은 면함 · 성공률 '+Math.round(chance*100)+'%)','warn');
  return ok({promoted:false,fired:false,risky:risky,cost:cost,chance:chance,roll:roll,level:c.level,career:careerView(s,node),cash:p.cash,msg:'📉 '+node.name+' '+riskyTxt+' 승진 불발 (적발 면함 · 성공률 '+Math.round(chance*100)+'% · '+fmtWon(cost)+' 소진)'});
 }
 var before=careerLabel(c);
 var lab=applyPromotion(s,pp,node,c.level+1,riskyTxt);
 if(!lab){return fail(hcReason(s,c,c.level+1,uid)||topSeatBlockMsg(s,c,topSeatHolders(s,c,uid)));}
 return ok({promoted:true,fired:false,risky:risky,cost:cost,chance:chance,roll:roll,before:before,level:c.level,careerLabel:lab,career:careerView(s,node),cash:p.cash,msg:'📈 '+node.name+' '+riskyTxt+' 승진 — '+lab+' (성공률 '+Math.round(chance*100)+'%)'});
}

/* ─────────────────────────── 2-b) [B276] 퇴사(사직) — 직장만 그만두고 라인은 유지 ─────────────────────────── */
function lineCareerResign(s,uid){
 var pp=ensure(s);if(!pp)return fail('세이브 상태가 없습니다');
 var node=pp.nodes[uid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var c=careerOf(node);if(!c)return fail(node.name+'은(는) 취업 중이 아닙니다');
 var cc=careerPP(pp);
 var lab=careerLabel(c);var ref=entityRefOf(c);
 var _lsPrevR=lsPrevSnap(c); /* [B278] 퇴사 전 자리 스냅샷 */
 node.career=null;node.careerResignedAt=s.clock||0;
 cc.stats.resigns=(cc.stats.resigns||0)+1;
 pushFeed(s,'🚪 심복 퇴사 — '+node.depth+'차 '+node.name+' · '+lab+' 사직 (라인 유지 · 최고직급 자리 공석)','info');
 try{if(root.RW_LINE_SUCCESSION&&root.RW_LINE_SUCCESSION.onResigned)root.RW_LINE_SUCCESSION.onResigned(s,pp,node,_lsPrevR);}catch(_eLsR278){} /* [B278] 퇴사 빈 자리 기록 */
 return ok({resigned:true,uid:uid,label:lab,entityId:ref?ref.id:null,entityName:ref?ref.name:null,cash:s.player?s.player.cash:0,msg:'🚪 '+node.name+' 퇴사 — '+lab+' 사직 (라인 소속·충성·하위 조직은 그대로 유지)'});
}

/* ─────────────────────────── 3) 2차 → 1차 하극상(usurpRoot) ─────────────────────────── */
function nodePower(pp,node,now){
 if(!node)return 0;
 var sub=0;try{sub=collectSubtree(pp,node.uid).length-1;}catch(e){}
 var off=(node.office&&now<(node.office.until||0))?12:0;
 var v=(node.skill||0)*1.0+(node.ambition||0)*0.5+(node.level||1)*2+sub*5+(node.funds||0)*0.08+off;
 return Math.round(v*10)/10;
}
function usurpChance(s,challenger,incumbent){
 var pp=ensure(s);var now=s.clock||0;
 var a=nodePower(pp,incumbent,now),b=nodePower(pp,challenger,now);
 return clamp(0.20+(b-a)/120,0.05,0.92);
}
function doUsurp(s,pp,A,B,via){
 var p=s.player,now=s.clock||0;var cc=careerPP(pp);
 var Achildren=(A.children||[]).filter(function(c){return c!==B.uid&&pp.nodes[c];});
 var Bchildren=(B.children||[]).filter(function(c){return pp.nodes[c];});
 var office=(A.office&&now<(A.office.until||0))?A.office:null;
 /* 1) B 와 B 의 하위 가지를 한 단계씩 승격 (깊이 −1) */
 var sub=collectSubtree(pp,B.uid);
 for(var i=0;i<sub.length;i++){var sn=pp.nodes[sub[i]];if(!sn)continue;sn.depth=Math.max(1,(sn.depth||2)-1);}
 /* 2) B = 새 1차 (충성 100 고정 · 무조건 절대 충성) */
 B.depth=1;B.parentUid=null;B.rootSubUid=B.uid;B.subUid=B.uid;B.isSub=true;B.loyalty=100;B.defiance=0;B.refusedAt=0;B.refusedDay=null;B.since=now;B.challenge=null;B.rival=null;B.suppressedUntil=0;
 /* 3) 기존 1차 A 는 2차로 좌천 · A 의 나머지 하위 가지는 B 직속으로 승계 */
 A.depth=2;A.parentUid=B.uid;A.subUid=null;A.isSub=false;A.office=null;A.challenge=null;A.rival=null;A.since=now;A.defiance=0;A.refusedAt=0;A.refusedDay=null;A.loyalty=clamp(A.loyalty==null?100:A.loyalty,0,100);
 A.children=[];
 var merged=Bchildren.slice();
 for(var j=0;j<Achildren.length;j++){var cn=pp.nodes[Achildren[j]];if(!cn)continue;cn.parentUid=B.uid;merged.push(cn.uid);}
 merged.push(A.uid);
 B.children=merged;
 /* 4) 공직 승계 */
 if(office){
  B.office=office;
  var offs=pp.officials||[];
  for(var k=0;k<offs.length;k++){var o=offs[k];if(o&&o.nodeUid===A.uid){o.nodeUid=B.uid;o.name=B.name;o.depth=1;}}
 }
 /* 5) 영향 구역 승계 */
 var areasMoved=0;
 for(var g in (pp.areas||{})){var ar=pp.areas[g];if(!ar)continue;if(ar.ownerUid===A.uid){ar.ownerUid=B.uid;areasMoved++;}if(ar.officeUid===A.uid){ar.officeUid=B.uid;areasMoved++;}}
 /* 6) 직속 심복 명부 교체 — A sub 제거 · B sub 등록(충성 100) */
 var oldSub=null;
 if(Array.isArray(p.subordinates)){
  for(var m=p.subordinates.length-1;m>=0;m--){var sb=p.subordinates[m];if(sb&&(sb.uid===A.uid||sb.uid===B.uid)){if(sb.uid===A.uid)oldSub=sb;p.subordinates.splice(m,1);}}
  var newSub={uid:B.uid,name:B.name,type:B.type||'econ',level:B.level||1,loyalty:100,salary:(oldSub&&oldSub.salary)||2000000,signing:(oldSub&&oldSub.signing)||0,months:0,regionId:null,note:''};
  p.subordinates.push(newSub);
  if(oldSub&&oldSub.subAgents)oldSub.subAgents.length=0;
 }
 var nb=subByUid(s,B.uid);if(nb){nb.loyalty=100;nb.subAgents=(B.children||[]).slice();}
 /* 7) 재역전 방지 쿨다운 */
 pp.cd['u:'+A.uid+'|'+B.uid]=now+USURP_SUCCESS_CD_DAYS*DAY_MIN;
 pp.cd['u:'+B.uid+'|'+A.uid]=now+USURP_SUCCESS_CD_DAYS*DAY_MIN;
 /* 8) 통계·로그·피드·뉴스 */
 pp.stats.usurps=(pp.stats.usurps||0)+1;
 cc.stats.usurps++;if(via==='auto')cc.stats.autoUsurps++;
 pp.log.unshift({at:now,kind:'usurp',uid:B.uid,oldUid:A.uid,depth:1,via:via||'manual'});
 if(pp.log.length>30)pp.log.length=30;
 var utext='👑 하극상'+(via==='auto'?'(자동)':'')+' — 2차 '+B.name+'이(가) 1차 '+A.name+'을(를) 제압하고 1차 승계 · 충성 100% 고정'+(office?' · 공직 '+(office.label||'')+' 승계':'')+' · 하위 가지 '+(merged.length)+'명 인수';
 if(!Array.isArray(pp.autoLog))pp.autoLog=[];
 pp.autoLog.unshift({at:now,kind:'usurp',uid:B.uid,text:utext});
 if(pp.autoLog.length>30)pp.autoLog.length=30;
 pushFeed(s,utext,'warn');
 pushNews(s,{tag:'[정치]',cat:'politics',headline:'막후 라인 권력 교체 — '+B.name+' 1차 심복 등극',body:'2차 심복 '+B.name+'이(가) 능력·세력·야심으로 기존 1차 '+A.name+'을(를) 제압했다. '+B.name+'은(는) 기존 자리와 하위 가지를 그대로 승계했다.',kind:'warn'});
 return ok({usurped:true,via:via||'manual',newRoot:{uid:B.uid,name:B.name,depth:1,loyalty:100},oldRoot:{uid:A.uid,name:A.name,depth:2},inherited:{office:office?office.label:null,children:merged.length,areas:areasMoved},msg:utext});
}
function usurpRoot(s,uid,opts){
 opts=opts||{};
 var pp=ensure(s);if(!pp)return fail('세이브 상태가 없습니다');
 var now=s.clock||0;
 var B=pp.nodes[uid];if(!B)return fail('라인 노드를 찾을 수 없습니다');
 if((B.depth||1)!==2)return fail('하극상은 2차 심복만 1차 자리에 도전할 수 있습니다 (현재 '+(B.depth||1)+'차)');
 var A=pp.nodes[B.parentUid];if(!A||A.depth!==1)return fail('상위 1차 심복을 찾을 수 없습니다');
 var cdKey='u:'+uid+'|'+A.uid;
 if(!opts.auto&&(pp.cd[cdKey]||0)>now)return fail('하극상 도전 쿨다운 D-'+Math.ceil(((pp.cd[cdKey]||0)-now)/DAY_MIN)+'일');
 var chance=usurpChance(s,B,A);
 var cc=careerPP(pp);cc.seq++;
 var roll=h01('b232|usurp|'+uid+'|'+A.uid+'|'+cc.seq);
 if(roll>=chance){
  pp.cd[cdKey]=now+USURP_FAIL_CD_DAYS*DAY_MIN;
  B.funds=Math.max(0,Math.round(((B.funds||0)-8)*10)/10);B.ambition=clamp((B.ambition||40)+4,5,95);
  pushFeed(s,'⚔️ 하극상 도전 실패 — 2차 '+B.name+' → 1차 '+A.name+' (성공률 '+Math.round(chance*100)+'% · 활동 자금 −8 · '+USURP_FAIL_CD_DAYS+'일 쿨다운)','warn');
  return ok({usurped:false,chance:chance,roll:roll,challenger:{uid:B.uid,name:B.name},incumbent:{uid:A.uid,name:A.name},cooldownUntil:pp.cd[cdKey],msg:'⚔️ 하극상 도전 실패 — 2차 '+B.name+'이(가) 1차 '+A.name+'에게 밀렸습니다 (성공률 '+Math.round(chance*100)+'% · '+USURP_FAIL_CD_DAYS+'일 쿨다운)'});
 }
 var r=doUsurp(s,pp,A,B,'manual');r.chance=chance;r.roll=roll;return r;
}
function autoUsurpTick(s){
 var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return 0;
 var now=s.clock||0;var day=Math.floor(now/DAY_MIN);
 var roots=[];for(var uid in pp.nodes){var n=pp.nodes[uid];if(n&&n.depth===1)roots.push(n);}
 for(var i=0;i<roots.length;i++){
  var A=pp.nodes[roots[i].uid];if(!A||A.depth!==1)continue;
  var ap=nodePower(pp,A,now);
  var kids=(A.children||[]).slice();
  for(var j=0;j<kids.length;j++){
   var B=pp.nodes[kids[j]];if(!B||B.depth!==2||B.parentUid!==A.uid)continue;
   var bp=nodePower(pp,B,now);
   if(bp<ap*AUTO_USURP_RATIO)continue;                         /* 능력·세력·야심으로 1차를 확실히 제압할 때만 */
   if((pp.cd['u:'+B.uid+'|'+A.uid]||0)>now)continue;
   var roll=h01('b232|autousurp|'+B.uid+'|'+A.uid+'|'+day);
   if(roll<AUTO_USURP_CHANCE){doUsurp(s,pp,A,B,'auto');return 1;}
  }
 }
 return 0;
}

/* ─────────────────────────── [B232-2] 점조직 시야 비대칭 (Information Asymmetry) ─────────────────────────── */
/* 본체(나) 시점: 1~5차 전부 열람(패널 전체) · 심복(노드) 시점: 직속 상위 1명(parentUid)과 직속 하위(children)만 인지.
 * 그 위 조상(본체 포함) · 옆 라인(형제/타 지부)은 🔒 미상 (비공개) — 반환 객체에 이름·uid 를 절대 담지 않는다. */
function visibleInfo0(s,uid){
 s=s||STATE();var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return null;
 var node=pp.nodes[uid];if(!node)return null;
 var p=s.player||{};var depth=node.depth||1;
 var parent=null;
 if(depth===1){parent={kind:'player',uid:'me',name:p.name||'나',depth:0,relation:'본체(나)'};}
 else{var pn=pp.nodes[node.parentUid];parent=pn?{kind:'node',uid:pn.uid,name:pn.name,depth:pn.depth,relation:'직속 상위'}:null;}
 var kids=(node.children||[]).filter(function(c){return !!pp.nodes[c];}).map(function(c){var k=pp.nodes[c];return {uid:k.uid,name:k.name,depth:k.depth,career:careerView(s,k)};});
 /* 숨겨진 조상 수: 직속 상위를 뺀 그 위 조상 + 본체(depth>=2) */
 var anc=0;var cur=node;var guard=0;while(cur&&cur.parentUid&&pp.nodes[cur.parentUid]&&guard++<10){cur=pp.nodes[cur.parentUid];anc++;}
 var hiddenAnc=(depth>=2)?Math.max(0,anc-1)+1:0;
 var hiddenSib=0;
 if(depth>=2){var par=node.parentUid?pp.nodes[node.parentUid]:null;if(par&&Array.isArray(par.children))hiddenSib=Math.max(0,par.children.filter(function(c){return c!==uid&&!!pp.nodes[c];}).length);}
 else{for(var ru in pp.nodes){var rn=pp.nodes[ru];if(rn&&(rn.depth||1)===1&&ru!==uid)hiddenSib++;}}
 var total=0;for(var t in pp.nodes)if(pp.nodes[t])total++;
 var subN=collectSubtree(pp,uid).length;   /* 자기 + 직속 하위 이하 */
 var visibleCount=subN+(depth>=2&&parent?1:0);
 var hiddenTotal=Math.max(0,total-visibleCount);
 var hiddenOther=Math.max(0,hiddenTotal-hiddenAnc-hiddenSib);
 return {
  uid:node.uid,name:node.name,depth:depth,self:{uid:node.uid,name:node.name,depth:depth,career:careerView(s,node)},
  parent:parent,children:kids,
  sees:{parent:true,children:true,ancestors:false,siblings:false,otherBranches:false},
  hidden:{ancestors:hiddenAnc,siblings:hiddenSib,otherBranches:hiddenOther,total:hiddenTotal},
  redacted:'🔒 미상 (비공개)',
  visibleCount:visibleCount,totalNodes:total
 };
}
/* [B305] 렌더 1회 메모 — 같은 노드의 시야 정보를 칩·트리·상세가 반복 계산하지 않는다 */
function visibleInfo(s,uid){var m=_pmGet();if(m&&uid){var k='lc.vi|'+uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=visibleInfo0(s,uid);}return visibleInfo0(s,uid);}
function visLineText(s,uid){
 var v=visibleInfo(s,uid);if(!v)return '';
 var pt=v.parent?(v.parent.relation+' '+v.parent.name+' ('+(v.parent.depth===0?'본체':'')+(v.parent.depth?(' '+v.parent.depth+'차'):'')+')'):'없음';
 var h=[];
 if(v.hidden.ancestors)h.push('그 위 조상 '+v.hidden.ancestors+'명(본체 포함)');
 if(v.hidden.siblings)h.push('옆 라인 '+v.hidden.siblings+'명');
 if(v.hidden.otherBranches)h.push('타 지부 '+v.hidden.otherBranches+'명');
 return '⬆️ 직속 상위: '+pt+' · ⬇️ 직속 하위 '+v.children.length+'명'+(h.length?(' · 🔒 '+h.join(' · ')+' — 미상 (비공개)'):' · 🔒 숨김 없음')+((v.depth<=4)?(' · 🏢 말단 추정 '+fmtCnt(virtualOf(s,s.proxyPol.nodes[uid]))):'');
}

/* ─────────────────────────── [B232-2] 전 계층 직속 하위 정원 8~15 (본체 subordinateCap 과 동일 철학) ─────────────────────────── */
var CHILD_CAP_MIN=8, CHILD_CAP_MAX=15;
function childCapInfo(s,node){
 var base=CHILD_CAP_MIN,g=0,why=[],areas=0;
 if(node){
  var lv=clamp(node.level||1,1,5);
  if(lv>=2){g++;why.push('노드 Lv2+');}
  if(lv>=4){g++;why.push('노드 Lv4+');}
  if(node.office&&(s&&s.clock||0)<(node.office.until||0)){g++;why.push('현직 공직');}
  try{var pp=s&&s.proxyPol;if(pp&&pp.areas){for(var gid in pp.areas){var a=pp.areas[gid];if(a&&(a.ownerUid===node.uid||a.officeUid===node.uid))areas++;}}}catch(e){}
  if(areas>=3){g++;why.push('영향 구역 3+');}
  if(areas>=8){g++;why.push('영향 구역 8+');}
  if((node.funds||0)>=60){g++;why.push('활동 자금 60+');}
  if((node.funds||0)>=90){g++;why.push('활동 자금 90+');}
 }
 return {cap:Math.max(CHILD_CAP_MIN,Math.min(CHILD_CAP_MAX,base+g)),base:base,growth:g,why:why,areas:areas};
}
function childCapOf(s,node){return childCapInfo(s,node).cap;}
/* (s,node) · (uid,s) · (node) 어느 순서로 불려도 동작 (engine-proxy-pol 훅은 (s,parent) 로 호출) */
function _capArgs(a,b){
 var aIsState=!!(a&&typeof a==='object'&&(a.player||a.proxyPol||typeof a.clock==='number'));
 if(aIsState)return {s:a,n:(typeof b==='string'?((a.proxyPol&&a.proxyPol.nodes&&a.proxyPol.nodes[b])||null):b)};
 var s=b||STATE();
 var n=typeof a==='string'?((s&&s.proxyPol&&s.proxyPol.nodes&&s.proxyPol.nodes[a])||null):a;
 return {s:s,n:n};
}
function bossCapInfo(s){ /* 본체(나) 직속 1차 정원 — engine-sim subordinateCap 과 동일 공식(8~15, 기본 8) */
 try{if(SIM()&&SIM().subordinateCapInfo)return SIM().subordinateCapInfo(s);}catch(e){}
 return {cap:8,base:8,tierName:'평민'};
}

/* ═══════════════════════ [B275] 💼 커리어 자동 성장 — 자체 자금 자동 취업 · 월간 성과 · 성과 기반 안전 자동 승진 ═══════════════════════ */
/* engine-proxy-pol dailyTick → line-career dailyTick 안에서 호출. pp.auto===false 면 전부 정지.
 *  - 자동 취업: 무직 노드가 n.funds(12+4×depth)로 자체 응시 — 성공 시 Lv.1 맨 밑 입사(수동 hire 와 동일 규칙), 실패 시 20일 쿨다운
 *  - 성과 축적: 취업 노드가 30일마다 성과 +2~3 (능력 60 미만 +1 · 60~84 +2 · 85+ +3)
 *  - 자동 승진 평가: 성과 ≥ (4+2×Lv) 이면 평가(성공률 35% + 능력×0.4%p + 초과 성과×5%p · 20~90%) → 통과 시 임계치만큼 성과 차감 후 승진
 *    · 무리한 로비·부정청탁·파면 없음 · p.cash 절대 불변 */
function agCState275(pp,day){
 if(!pp.ag275||typeof pp.ag275!=='object')pp.ag275={day:-1,r:0,g:0,h:0,p:0};
 var st=pp.ag275;
 if(typeof st.day!=='number'||!isFinite(st.day))st.day=-1;
 if(st.day!==day){st.day=day;st.r=0;st.g=0;st.h=0;st.p=0;}
 return st;
}
function agCStats275(pp){
 if(!pp.stats||typeof pp.stats!=='object')pp.stats={};
 var ks=['agRecruit','agGrow','agHire','agPromo'];
 for(var i=0;i<ks.length;i++)if(typeof pp.stats[ks[i]]!=='number'||!isFinite(pp.stats[ks[i]]))pp.stats[ks[i]]=0;
 return pp.stats;
}
function agCHireFunds275(depth){return AG275_C.HIRE_FUNDS_BASE+AG275_C.HIRE_FUNDS_PER_DEPTH*clamp(depth||1,1,5);}
function agCLog275(pp,now,kind,uid,text){
 if(!Array.isArray(pp.autoLog))pp.autoLog=[];
 pp.autoLog.unshift({at:now,kind:kind,uid:uid,text:String(text||'')});
 if(pp.autoLog.length>30)pp.autoLog.length=30;
}
function agAutoHire275(s,pp,node,now,day){
 if(careerOf(node))return null;
 if(node.careerRehireAt&&now<(node.careerRehireAt||0))return null;
 if((pp.cd['ag:h:'+node.uid]||0)>now)return null;
 var cost=agCHireFunds275(node.depth);
 if((node.funds||0)<cost)return null;
 var t=TRACKS[TRACK_ORDER[zHash('b275|trk|'+node.uid)%TRACK_ORDER.length]];
 if(!t)return null;
 var ent=t.entities?defaultEntity(node,t):null;
 var _hcAH=hcBlockFor(s,t.id,(ent?ent.id:null),1,node.uid,'hire'); /* [B281] 자동 취업 Lv.1 정원(TO) 마감 */
 if(_hcAH){agCLog275(pp,now,'agHireBlocked',node.uid,'🚫 자동 취업 정원 마감 — '+(node.depth||1)+'차 '+node.name+' · '+t.name+' · '+_hcAH);return null;}
 var cc=careerPP(pp);cc.seq++;
 var chance=clamp(hireChance(s,node,t.id,1),0.05,0.95);
 var roll=h01('b275|hire|'+node.uid+'|'+t.id+'|'+cc.seq);
 node.funds=Math.max(0,(node.funds||0)-cost);
 node.lastHireTryAt=now;
 var stt=agCStats275(pp);
 if(roll>=chance){
  pp.cd['ag:h:'+node.uid]=now+AG275_C.HIRE_FAIL_CD_DAYS*DAY_MIN;
  agCLog275(pp,now,'agHireFail',node.uid,'📄 자동 취업 탈락 — '+(node.depth||1)+'차 '+node.name+' · '+t.name+' (합격률 '+Math.round(chance*100)+'% · 자체 자금 −'+cost+')');
  return {hired:false};
 }
 node.career={track:t.id,entity:ent?ent.id:null,level:1,hiredAt:now,since:now,lastSupportAt:0,lastLobbyAt:0,lobbyCount:0,riskyCount:0,scandals:0,attempts:0,perf:0,post:'',v309:309};
 node.careerFiredAt=0;node.careerRehireAt=0;
 node.agCareerMonth=Math.floor(day/AG275_C.MONTH_DAYS);
 stt.agHire++;
 var lab=careerLabel(node.career);
 var msg='💼 자동 취업 — '+(node.depth||1)+'차 '+node.name+' → '+lab+' (자체 자금 −'+cost+' · 합격률 '+Math.round(chance*100)+'% · 맨 밑 Lv.1 입사)';
 agCLog275(pp,now,'agHire',node.uid,msg);
 pushFeed(s,msg,'good');
 return {hired:true,track:t.id,entity:node.career.entity,label:lab,cost:cost};
}
function agCareerMonth275(s,pp,node,now,day,st){
 var c=careerOf(node);if(!c)return null;
 var m=Math.floor(day/AG275_C.MONTH_DAYS);
 if(node.agCareerMonth===undefined||node.agCareerMonth===null){node.agCareerMonth=m;return null;}
 if(node.agCareerMonth===m)return null;
 node.agCareerMonth=m;
 var t=TRACKS[c.track];if(!t)return null;
 if(c.perf==null||!isFinite(c.perf))c.perf=0;
 var gain=AG275_C.PERF_BASE+((clamp(node.skill||40,0,100)>=60)?1:0)+((clamp(node.skill||40,0,100)>=85)?1:0);
 c.perf=Math.round((c.perf+gain)*100)/100;
 c.perfMonth=m;
 if(c.level>=t.maxLevel)return {perf:c.perf,gain:gain,promoted:false};
 var need=AG275_C.PERF_NEED_BASE+AG275_C.PERF_NEED_PER_LV*lvForCalc(c);
 if(c.perf<need)return {perf:c.perf,gain:gain,promoted:false};
 if(st.p>=AG275_C.DAILY_PROMO_CAP)return {perf:c.perf,gain:gain,promoted:false};
 var _hcAP=hcBlock(s,c,c.level+1,node.uid,'promo');if(_hcAP){agCLog275(pp,now,'agPromoBlocked',node.uid,'🚫 자동 승진 정원 마감 — '+(node.depth||1)+'차 '+node.name+' '+careerLabel(c)+' · '+_hcAP);return {perf:c.perf,gain:gain,promoted:false,seatBlocked:true,toBlocked:true};} /* [B281] 자동 승진 정원(TO) 마감 보류 */
 var chance=clamp(AG275_C.PROMO_CHANCE_BASE+clamp(node.skill||40,0,100)*AG275_C.PROMO_CHANCE_SKILL+(c.perf-need)*AG275_C.PROMO_CHANCE_OVER,AG275_C.PROMO_CHANCE_MIN,AG275_C.PROMO_CHANCE_MAX);
 var cc=careerPP(pp);cc.seq++;
 var roll=h01('b275|promo|'+node.uid+'|'+c.track+'|'+c.level+'|'+cc.seq);
 if(roll>=chance){
  agCLog275(pp,now,'agPromoFail',node.uid,'📉 자동 승진 평가 미통과 — '+(node.depth||1)+'차 '+node.name+' '+careerLabel(c)+' (성과 '+c.perf+'/'+need+' · 평가 성공률 '+Math.round(chance*100)+'% · 다음 달 재평가)');
  return {perf:c.perf,gain:gain,promoted:false,chance:chance,roll:roll};
 }
 var before=careerLabel(c);
 c.perf=Math.max(0,Math.round((c.perf-need)*100)/100);
 var lab=applyPromotion(s,pp,node,c.level+1,'자동 성과');
 if(!lab){try{careerPP(pp).stats.seatBlocks++;}catch(eSb){}agCLog275(pp,now,'agPromoFail',node.uid,'🚫 자동 승진 보류 — '+(node.depth||1)+'차 '+node.name+' '+before+' · '+(hcReason(s,c,c.level+1,node.uid)||topSeatBlockMsg(s,c,topSeatHolders(s,c,node.uid))));return {perf:c.perf,gain:gain,promoted:false,seatBlocked:true};}
 st.p++;agCStats275(pp).agPromo++;
 var msg='📈 자동 승진 — '+(node.depth||1)+'차 '+node.name+' '+before+' → '+lab+' (성과 평가 통과 · 성공률 '+Math.round(chance*100)+'% · 잔여 성과 '+c.perf+')';
 agCLog275(pp,now,'agPromo',node.uid,msg);
 return {perf:c.perf,gain:gain,promoted:true,level:c.level,label:lab,chance:chance,roll:roll};
}
function autoCareerB275(s){
 var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return null;
 if(pp.auto===false)return null;
 var now=s.clock||0;var day=Math.floor(now/DAY_MIN);
 var st=agCState275(pp,day);
 agCStats275(pp);
 var uids=(function(){var b1=[],b2=[],b3=[],b4=[],b5=[],bx=[];for(var u in pp.nodes){if(!pp.nodes[u])continue;var dp=pp.nodes[u].depth||1;if(dp<=1)b1.push(u);else if(dp===2)b2.push(u);else if(dp===3)b3.push(u);else if(dp===4)b4.push(u);else if(dp===5)b5.push(u);else bx.push(u);}b1.sort();b2.sort();b3.sort();b4.sort();b5.sort();bx.sort();return b1.concat(b2,b3,b4,b5,bx);})(); /* [B316] 동일 정렬 순서 — 비교 함수 비용 제거 */
 var out={hires:0,promos:0};
 for(var i=0;i<uids.length;i++){
  var n=pp.nodes[uids[i]];if(!n)continue;
  if(!careerOf(n)){
   if(st.h<AG275_C.DAILY_HIRE_CAP){
    var hr=agAutoHire275(s,pp,n,now,day);
    if(hr&&hr.hired){st.h++;out.hires++;}
   }
  }else{
   var pr=agCareerMonth275(s,pp,n,now,day,st);
   if(pr&&pr.promoted)out.promos++;
  }
 }
 return out;
}

/* ─────────────────────────── 일일 틱 (engine-proxy-pol dailyTick 훅) ─────────────────────────── */
function dailyTick(s){
 if(!s||!s.player||!s.proxyPol)return null;
 var pp=s.proxyPol;if(!pp.nodes)return null;
 /* 1차 심복 절대 충성 동기화 (엔진 자체 심복 충성도 변화가 있어도 항상 100) */
 for(var uid in pp.nodes){
  var n=pp.nodes[uid];if(!n||n.depth!==1)continue;
  n.loyalty=100;
  if(n.subUid){var sb=subByUid(s,n.subUid);if(sb)sb.loyalty=100;}
 }
 try{autoUsurpTick(s);}catch(e){}
 try{autoCareerB275(s);}catch(e){} /* [B275] 자체 자금 자동 취업·월간 성과·성과 기반 자동 승진 */
 return null;
}

/* ─────────────────────────── 조회·뷰 ─────────────────────────── */
function careerView(s,node){
 var c=careerOf(node);if(!c)return null;
 var t=TRACKS[c.track];var e=c.entity?entityOf(t,c.entity):null;var now=s.clock||0;
 var ref=entityRefOf(c);
 return {track:c.track,trackName:t.name,entity:c.entity||null,entityName:(ref&&ref.name)?ref.name:(e?e.name:null),entityId:(ref&&ref.id)||null,entityKind:(ref&&ref.kind)||null,cat:c.cat||null,entityCategory:(e?e.name:null),level:c.level,maxLevel:t.maxLevel,rank:rankNameOf(c),post:postOf(c),title:titleOf(c),label:careerLabel(c),hiredAt:c.hiredAt||0,maxed:c.level>=t.maxLevel,seatAdjusted:c.seatNote||null,
  supportCdDays:Math.max(0,Math.ceil((((c.lastSupportAt||0)+SUPPORT_CD_DAYS*DAY_MIN)-now)/DAY_MIN)),
  lobbyCdDays:Math.max(0,Math.ceil((((c.lastLobbyAt||0)+LOBBY_CD_DAYS*DAY_MIN)-now)/DAY_MIN)),
  diploAuthority:!!(c.track==='diplo'&&c.level>=7), prosecutor:!!(c.track==='legal'&&c.level>=7)};
}
function powers0(s){
 return {diploAuthority:hasDiploAuthority(s),diploLabel:diploAuthorityLabel(s),prosecutor:hasProsecutorGeneral(s),prosecutorLabel:prosecutorLabel(s),
  legalCostMult:legalCostMult(s),exposureDecayMult:exposureDecayMult(s),
  pubcorpExecs:pubcorpExecCount(s),pubcorpFavorBonus:pubcorpFavorBonus(s),pubcorpFavorCap:PUB_BONUS_CAP,
  corpCeos:corpCeoCount(s),corpCreditBonus:corpCreditBonus(s),corpCreditCap:CORP_CREDIT_CAP,corpInfoBonus:corpInfoBonus(s),corpInfoCap:CORP_INFO_CAP,
  controlBonus:controlContractBonus(s)||{favor:0,credit:0,substantial:0,full:0,list:[]}}; /* [B282] 장악 기관·기업 우대 */
}
function powers(s){var m=_pmGet();if(m){if(Object.prototype.hasOwnProperty.call(m,'lc.pw'))return m['lc.pw'];return m['lc.pw']=powers0(s);}return powers0(s);}

/* ─────────────────────────── UI ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('lc232-css'))return;
  var st=document.createElement('style');st.id='lc232-css';
  st.textContent='.px-card .lc-banner{border:1px solid #2f5d3a;border-radius:10px;padding:6px 8px;margin:5px 0 6px;min-width:0;box-sizing:border-box;overflow-wrap:anywhere;font-size:11px;line-height:1.4}'+
   '.px-card .lc-banner-h{font-weight:800;font-size:12px;margin-bottom:2px}'+
   '.px-card .lc-banner-i{font-size:11px;line-height:1.4;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere}'+
   '.px-card .lc-chip-badge{font-size:10.5px;max-width:100%;white-space:normal;line-height:1.2;height:auto;padding:1px 6px}'+
   '.px-card .lc-hire{display:inline-block;max-width:100%;vertical-align:top}'+
   '.px-card .lc-hire>summary{list-style:none;cursor:pointer}'+
   '.px-card .lc-hire>summary::-webkit-details-marker{display:none}'+
   '.px-card .lc-hire[open]{width:100%}'+
   '.px-card .lc-hire-opts{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;width:100%;min-width:0}'+
   '.px-card .lc-hire-opts .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:5px 8px;font-size:11.5px}'+
   '.px-card .lc-vis{display:inline-block;max-width:100%;vertical-align:top}'+
   '.px-card .lc-vis>summary{list-style:none;cursor:pointer}'+
   '.px-card .lc-vis>summary::-webkit-details-marker{display:none}'+
   '.px-card .lc-vis[open]{width:100%}'+
   '.px-card .lc-vis-body{display:block;width:100%;min-width:0;margin-top:3px;padding:4px 6px;border:1px dashed var(--fill,#2a2f3a);border-radius:8px;box-sizing:border-box;overflow-wrap:anywhere}'+
   '.px-card .lc-vis-i{font-size:11px;line-height:1.4;color:var(--quiet,#9aa3b2)}'+
   '.px-card .lc-modes{display:flex;gap:6px;margin:6px 0 4px;flex-wrap:wrap;min-width:0}'+
   '.px-card .lc-on{outline:2px solid #4ade80;font-weight:800}'+
   '.px-card .lc-tree{min-width:0}'+
   '.px-card .lc-tn{margin:3px 0 0 0;min-width:0}'+
   '.px-card .lc-tbtn{display:flex;flex-wrap:wrap;align-items:center;gap:4px;width:100%;max-width:100%;box-sizing:border-box;text-align:left;background:var(--fill,#2a2f3a);border:1px solid var(--fill,#2a2f3a);border-radius:9px;padding:6px 8px;font-size:12px;line-height:1.3;color:inherit;overflow-wrap:anywhere}'+
   '.px-card .lc-tw{font-size:11px}'+
   '.px-card .lc-td{font-weight:800;font-size:11px}'+
   '.px-card .lc-tc{font-size:10.5px;color:var(--quiet,#9aa3b2)}'+
   '.px-card .lc-sb{display:inline-block;font-size:10px;padding:1px 5px;border-radius:7px;background:rgba(255,255,255,.06);border:1px solid var(--fill,#2a2f3a);overflow-wrap:anywhere;max-width:100%}'+
   '.px-card .lc-sb-abs{color:#4ade80}'+
   '.px-card .lc-sb-vis{color:#fbbf24}'+
   '.px-card .lc-tbody{margin-left:6px;padding-left:5px;border-left:2px solid var(--fill,#2a2f3a);min-width:0}'+
   '.px-card .lc-visline{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);margin:3px 0;overflow-wrap:anywhere}'+
   '.px-card .lc-tkids{margin-left:4px;min-width:0}'+
   '.px-card .lc-detail{min-width:0}'+
   '.px-card .lc-tierchips{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}'+
   '.px-card .lc-tbl{min-width:0}'+
   '.px-card .lc-trow{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,0.95fr) minmax(0,1.3fr) 34px 30px 26px;gap:3px;align-items:start;padding:4px 2px;border-top:1px dashed var(--fill,#2a2f3a);font-size:10.5px;line-height:1.25;min-width:0}'+
   '.px-card .lc-thead{font-weight:800;color:var(--quiet,#9aa3b2);font-size:10px;border-top:0}'+
   '.px-card .lc-trow>span{min-width:0;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .lc-rowbtn{padding:2px 5px;font-size:11px;min-width:0;align-self:start;justify-self:center}'+
   '.px-card .lc-rowbody{margin:2px 0 6px 4px;padding-left:4px;border-left:2px solid var(--fill,#2a2f3a);min-width:0}'+
   '.px-card .lc-pager{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 2px;min-width:0}'+
   '.px-card .lc-pginfo{font-size:10.5px;color:var(--quiet,#9aa3b2)}'+
   '.px-card .lc-tempty{font-size:11px;padding:4px 2px}'+
   '.px-card .lc-pick{display:block;width:100%;min-width:0;margin-top:4px}'+
   '.px-card .lc-pick>summary{list-style:none;cursor:pointer}'+
   '.px-card .lc-pick>summary::-webkit-details-marker{display:none}'+
   '.px-card .lc-pick-body{width:100%;min-width:0;margin-top:4px;padding:5px 6px;border:1px dashed var(--fill,#2a2f3a);border-radius:8px;box-sizing:border-box;overflow-wrap:anywhere}'+
   '.px-card .lc-pick-h{font-size:11px;font-weight:800;margin:4px 0 3px}'+
   '.px-card .lc-pick-cat{min-width:0;margin:2px 0 3px}'+
   '.px-card .lc-pick-cat-n{display:block;font-size:10.5px;color:var(--quiet,#9aa3b2);margin:2px 0}'+
   '.px-card .lc-pick-chips{display:flex;flex-wrap:wrap;gap:4px;min-width:0}'+
   '.px-card .lc-pick-chips .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:4px 7px;font-size:11px}'+
   '.px-card .lc-pick-note{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);margin:4px 0 2px}'+
   '.px-card .lc-goto{font-weight:700}'+
   '.px-card .lc-resign{font-weight:700}';
  document.head.appendChild(st);
 }catch(e){}
}
function nodeBadgeHtml(s,node){
 var h='';
 try{
  if(!node)return '';
  if(node.depth===1)h+=' <span class="tag good lc-abs" data-lc-abs="1">👑 절대충성 100%</span>';
  h+=' <span class="tag lc-chip-badge" data-lc-visbadge="1">'+(node.depth===1?'👁️ 시야: 직속 하위만 · 옆 라인 미상':'🔒 그 위 조상·옆 라인 미상')+'</span>';
  var c=careerOf(node);
  if(c){
   h+=' <span class="tag good lc-chip-badge" data-lc-badge="1">'+esc(careerLabel(c))+'</span>';
   if(c.track==='diplo'&&c.level>=7)h+=' <span class="tag good lc-chip-badge" data-lc-power="diplo">🌐 외교 개방</span>';
   if(c.track==='legal'&&c.level>=7)h+=' <span class="tag good lc-chip-badge" data-lc-power="legal">⚖️ 감쇠×2·법무−40%</span>';
   try{if(root.RW_LINE_SUCCESSION&&root.RW_LINE_SUCCESSION.badgeHtml)h+=root.RW_LINE_SUCCESSION.badgeHtml(s,node);}catch(_eLsB278){} /* [B278] 👑 승계(전임 ○○○) 배지 */
   try{if(root.RW_LINE_SPECIALHIRE&&root.RW_LINE_SPECIALHIRE.badgeHtml)h+=root.RW_LINE_SPECIALHIRE.badgeHtml(s,node);}catch(_eLspB280){} /* [B280] 🪂 낙하산 배지 */
  }
 }catch(e){}
 return h;
}
/* [B276] 기관·기업 직접 선택 피커 — 접힘 기본 · 공기업·공단 15곳 + 대기업·금융 실제 기업 풀 */
function lcPickHtml(s,node){
 var uid=esc(node.uid);var h='';var catN=0;try{catN=pubOrgsCatalog().length;}catch(e){}
 var _costPub=fmtWon(hireCost(s,'pubcorp',node.depth,1)),_costCorp=fmtWon(hireCost(s,'corp',node.depth,1)); /* [B305] 기관·기업 수백 개 버튼마다 같은 준비금 재계산 제거 */
 h+='<details class="lc-pick" data-lc-pick="1"><summary class="chip sm">🏢 기관·기업 직접 선택</summary><div class="lc-pick-body">';
 h+='<div class="lc-pick-h">🏢 공기업·공단 — 공공기관 '+PUB16.length+'곳</div><div class="lc-pick-chips">';
 for(var i=0;i<PUB16.length;i++){var o=PUB16[i];h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lcHire" data-uid="'+uid+'" data-track="pubcorp" data-entity="'+esc(o.id)+'" title="'+esc(o.name+' · '+o.kind+' · '+o.field+' · 준비금 '+_costPub)+'">'+esc(o.name)+'</button>';}
 h+='</div>';
 if(catN)h+='<div class="lc-pick-note">🏛️ 그 외 공공기관 '+catN+'곳은 커리어 탭 「전체 공공기관 디렉터리」에서 이 심복을 골라 취업시킬 수 있습니다.</div>';
 h+='<div class="lc-pick-h">🏢 대기업·금융 — 실제 기업 '+corpCount()+'곳</div>';
 for(var ci=0;ci<CORP_ENTS.length;ci++){
  var cat=CORP_ENTS[ci];h+='<div class="lc-pick-cat"><span class="lc-pick-cat-n">'+cat.icon+' '+esc(cat.name)+'</span><div class="lc-pick-chips">';
  for(var j=0;j<cat.pool.length;j++){var co=cat.pool[j];h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lcHire" data-uid="'+uid+'" data-track="corp" data-entity="'+esc(co.id)+'" title="'+esc(co.name+' · '+cat.name+' · 준비금 '+_costCorp)+'">'+esc(co.name)+'</button>';}
  h+='</div></div>';
 }
 h+='<div class="lc-pick-note">고르지 않고 위 트랙 버튼만 누르면 결정적 해시로 자동 배정 됩니다 — 어느 기업·기관인지는 취업 후 직위에 표시됩니다.</div>';
 h+='</div></details>';
 return h;
}
function nodeChipsHtml(s,pp,node){
 var h='';try{
  if(!node||!pp)return '';
  var uid=esc(node.uid);var c=careerOf(node);
  var _v=visibleInfo(s,node.uid);
  if(_v){
   h+='<details class="lc-vis" data-lc-vis="1" data-lc-vis-uid="'+uid+'"><summary class="chip sm">👁️ 시야</summary><div class="lc-vis-body">';
   h+='<div class="lc-vis-i">'+esc(visLineText(s,node.uid))+'</div>';
   h+='<div class="lc-vis-i">✅ 직속 상위 '+( _v.parent?esc(_v.parent.name):'-')+' · ✅ 직속 하위 '+_v.children.length+'명 · ❌ 그 위 조상(본체 포함)·옆 라인·타 지부 '+_v.hidden.total+'명 — '+esc(_v.redacted)+'</div>';
   h+='</div></details>';
  }
  if(!c){
   h+='<details class="lc-hire" data-lc-hire="1"><summary class="chip sm">💼 취업</summary><div class="lc-hire-opts">';
   for(var i=0;i<TRACK_ORDER.length;i++){
    var t=TRACKS[TRACK_ORDER[i]];
    h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lcHire" data-uid="'+uid+'" data-track="'+t.id+'" title="'+esc(t.desc)+' · 준비금 '+fmtWon(hireCost(s,t.id,node.depth,1))+'">'+t.icon+' '+esc(t.name)+'</button>';
   }
   if(root.RW_PUBORGS&&root.RW_PUBORGS.count){h+='<button type="button" class="chip sm" data-a="pboAct" data-k="linePick" data-uid="'+uid+'" title="실제 공공기관 '+root.RW_PUBORGS.count()+'곳 중 선택해 심복을 취업시킵니다 (공공기관 Lv.1 사원 입사 · 준비금 '+fmtWon(hireCost(s,'pubcorp',node.depth,1))+')">🏛️ 공공기관 전체 선택 ('+root.RW_PUBORGS.count()+')</button>';}
   h+='</div>'+lcPickHtml(s,node)+'</details>';
  }else{
   var tr=TRACKS[c.track];
   var _ref=entityRefOf(c);
   if(c.level<tr.maxLevel){
    var _seat=null;try{if(c.level+1>=tr.maxLevel)_seat=topSeatHolders(s,c,node.uid);}catch(eSeat){}
    var _toBlk='';try{if(!(_seat&&_seat.length))_toBlk=hcReason(s,c,c.level+1,node.uid);}catch(eToB){}
    if(_seat&&_seat.length){
     h+='<button type="button" class="chip sm" disabled data-lc-seatblock="1" title="'+esc(topSeatBlockMsg(s,c,_seat))+'">🚫 최고직급 자리 재직 — 승진 대기</button>';
    }else if(_toBlk){
     h+='<button type="button" class="chip sm" disabled data-lc-toblock="1" title="'+esc(_toBlk+' — 정원이 차면 승진할 수 없습니다')+'">🚫 '+esc(_toBlk)+'</button>'; /* [B281] 정원 마감 시 승진 버튼 비활성화 */
    }else{
     h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lcSupport" data-uid="'+uid+'" title="성과 지원 '+fmtWon(supportCost(s,node))+' · 성공률 '+Math.round(supportChance(s,node)*100)+'% · '+SUPPORT_CD_DAYS+'일 쿨다운">📈 승진 지원</button>';
     h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lcLobby" data-uid="'+uid+'" title="인맥 로비 '+fmtWon(lobbyCost(s,node,false))+' · 적발률 '+Math.round(lobbyRisk(s,node,false)*100)+'% · '+LOBBY_CD_DAYS+'일 쿨다운">🤝 인맥 로비</button>';
     h+='<button type="button" class="chip sm px-danger" data-a="pxAct" data-k="lcLobby" data-uid="'+uid+'" data-risky="1" title="무리한 로비 '+fmtWon(lobbyCost(s,node,true))+' · 성공률↑ · 적발률 '+Math.round(lobbyRisk(s,node,true)*100)+'% → 적발 시 파면+노출↑">🔥 무리한 로비</button>';
    }
   }else{
    h+='<span class="tag good lc-chip-badge" data-lc-max="1">✅ 최고 직위 도달</span>';
   }
   if(c.seatNote)h+=' <span class="tag warn lc-chip-badge" data-lc-seatnote="1">⚠️ '+esc(c.seatNote)+'</span>';
   if(_ref)h+='<button type="button" class="chip sm lc-goto" data-a="lcOpenEntity" data-track="'+c.track+'" data-kind="'+_ref.kind+'" data-id="'+esc(_ref.id)+'" title="'+esc(_ref.name)+' — 실제 '+(c.track==='pubcorp'?'기관':'기업')+' 화면 열기">🏢 '+esc(_ref.name)+' 보기</button>';
   h+='<button type="button" class="chip sm lc-resign" data-a="pxAct" data-k="lcResign" data-uid="'+uid+'" title="직장만 그만둡니다 — 라인 소속·충성·하위 조직은 그대로 유지 · 최고직급 자리 공석">🚪 퇴사</button>';
  }
  if(node.depth===2){
   var par=pp.nodes[node.parentUid];
   if(par&&par.depth===1){
    h+='<button type="button" class="chip sm px-danger" data-a="pxAct" data-k="lcUsurp" data-uid="'+uid+'" title="2차→1차 하극상 도전 · 성공 시 1차 승격·충성 100% 고정·기존 1차 좌천 · 성공률 '+Math.round(usurpChance(s,node,par)*100)+'%">⚔️ 하극상 도전</button>';
   }
  }
  try{if(root.RW_LINE_SUCCESSION&&root.RW_LINE_SUCCESSION.nodeChipsHtml)h+=root.RW_LINE_SUCCESSION.nodeChipsHtml(s,pp,node);}catch(_eLsC278){} /* [B278] 👑 자리 물려주기 후보 칩 */
  try{if(root.RW_LINE_SPECIALHIRE&&root.RW_LINE_SPECIALHIRE.nodeChipsHtml)h+=root.RW_LINE_SPECIALHIRE.nodeChipsHtml(s,pp,node);}catch(_eLspC280){} /* [B280] 🤝 하위 특채 초대 */
  try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.nodeLineHtml)h+=root.RW_LINE_HEADCOUNT.nodeLineHtml(s,pp,node);}catch(_eHcN281){} /* [B281] 이 기관·기업 직급별 정원(TO) 배지 한 줄 */
 }catch(e){}
 return h;
}
function summaryHtml(s){
 try{
  var pw=powers(s);
  var h='<div class="lc-banner" data-lc-banner="1">';
  h+='<div class="lc-banner-h">💼 심복 취업 · 관료/재계 라인 <span class="tag good">1차 절대충성 100% 고정</span></div>';
  h+='<div class="lc-banner-i">'+(pw.diploAuthority?('🌐 외교·통상 개방 — '+esc(pw.diploLabel)):'🌐 외교·통상 권한: 외교부 1차관(Lv.7) 미보유')+' · '+(pw.prosecutor?('⚖️ '+esc(pw.prosecutorLabel)+' — 노출 감쇠 ×2 · 221 법무비 −40%'):'⚖️ 검찰총장(Lv.7) 미보유')+'</div>';
  h+='<div class="lc-banner-i">🏭 공공기관 사장/기관장 '+pw.pubcorpExecs+'명 — 발주·경영 우호 +'+Math.round(pw.pubcorpFavorBonus*100)+'%p (상한 +'+Math.round(pw.pubcorpFavorCap*100)+'%p) · 🏢 대기업·금융 CEO '+pw.corpCeos+'명 — 신용 +'+pw.corpCreditBonus+' (상한 +'+pw.corpCreditCap+') · 금융·투자정보 +'+Math.round(pw.corpInfoBonus*100)+'%p (상한 +'+Math.round(pw.corpInfoCap*100)+'%p)</div>';
  var _ctl282='';try{if(root.RW_LINE_CONTROL&&root.RW_LINE_CONTROL.bannerSummaryHtml)_ctl282=root.RW_LINE_CONTROL.bannerSummaryHtml(s)||'';}catch(_eCtlB282){} /* [B282] 장악 기관·기업 요약 */
  if(_ctl282)h+='<div class="lc-banner-i" data-lc282-banner="1">'+esc(_ctl282)+'</div>';
  h+='<div class="lc-banner-i">⬆️ 2차가 1차를 이기면 하극상으로 1차 교체(승계·절대충성 고정) · 3~5차는 기존 야심·배신·견제 유지</div>';
  h+='<div class="lc-banner-i">👥 직속 하위 정원 — 본체·1차~4차 모두 기본 8명 → 최대 15명(등급·성장·공직·영토·자금) · 내 라인 상한 2,000명 · 🕶️ 시야: 본체는 전부 열람, 심복은 직속 상·하만 알고 그 위 조상(본체 포함)·옆 라인은 🔒 미상(비공개)</div>';
  var _vc=virtualSubCount(s);
  h+='<div class="lc-banner-i" data-lc-virtual="1">🏢 가상 말단 포함 조직 규모 — 핵심 간부 '+_vc.core+'명 + 말단 추정 '+fmtCnt(_vc.raw)+' ≈ '+fmtCnt(_vc.total)+' 규모'+( _vc.overflow?(' (표기 상한 '+fmtCnt(_vc.cap)+')'):'')+'</div>';
  h+='</div>';
  return h;
 }catch(e){return '';}
}

/* ─────────────────────────── [B232-4] 하부 가상 규모 집계 (virtualSubCount) ─────────────────────────── */
/* 핵심 간부(실제 노드, 최대 2,000명) 밖의 이름 없는 말단 조직원 추정치 — 노드당 숫자 1개(node.virtualSubs)만 저장.
 * 순수 표기·위세 지표: 돈복사 0 · 노드 배열 폭주 0 (depth 5 말단은 직속 하위를 둘 수 없어 0). 총합 상한 80만 명. */
var VIRTUAL_BASE=2000, VIRTUAL_TOTAL_CAP=800000;
function virtualOf(s,node){
 if(!node||(node.depth||1)>=5)return 0;
 var d=node.depth||1;
 var tier=[0,1.6,1.0,0.6,0.4][d]||0.4;
 var lv=clamp(node.level||1,1,5);
 var c=careerOf(node);var cl=c?lvForCalc(c):0;
 var off=(node.office&&(s.clock||0)<(node.office.until||0))?1.6:1;
 var areas=0;try{var pp=s&&s.proxyPol;if(pp&&pp.areas){for(var gid in pp.areas){var a=pp.areas[gid];if(a&&(a.ownerUid===node.uid||a.officeUid===node.uid))areas++;}}}catch(e){}
 var v=VIRTUAL_BASE*tier*(1+0.35*(lv-1))*(1+0.5*cl)*off*(1+0.15*Math.min(areas,10))*(1+clamp(node.skill||40,0,100)/200);
 return Math.max(0,Math.floor(v));
}
function virtualSubCount(s){
 s=s||STATE();var pp=s&&s.proxyPol;
 var out={total:0,raw:0,overflow:false,core:0,cap:VIRTUAL_TOTAL_CAP};
 if(!pp||!pp.nodes)return out;
 for(var uid in pp.nodes){
  var nd=pp.nodes[uid];if(!nd)continue;out.core++;
  if((nd.depth||1)<=4){var v=virtualOf(s,nd);nd.virtualSubs=v;out.raw+=v;}else nd.virtualSubs=0;
 }
 out.total=Math.min(VIRTUAL_TOTAL_CAP,out.raw);out.overflow=out.raw>VIRTUAL_TOTAL_CAP;
 return out;
}
function fmtCnt(n){n=Math.max(0,Math.round(+n||0));if(n>=10000)return (Math.round(n/1000)/10)+'만 명';return n.toLocaleString('ko-KR')+'명';}

/* ─────────────────────────── [B232-3] #px219-card UI 개편: 🌳 조직도(아코디언) / 📋 차수별 표 ─────────────────────────── */
var LC_PAGE_SIZE=20;
function uiState(pp){
 var cc=careerPP(pp);if(!cc.ui||typeof cc.ui!=='object')cc.ui={};
 var ui=cc.ui;
 if(ui.mode!=='tree'&&ui.mode!=='table')ui.mode='tree';
 if(!ui.expand||typeof ui.expand!=='object'||Array.isArray(ui.expand))ui.expand={};
 if(typeof ui.depth!=='number'||!(ui.depth>=1&&ui.depth<=5))ui.depth=1;
 if(typeof ui.page!=='number'||!(ui.page>=0))ui.page=0;
 if(ui.rowOpen===undefined)ui.rowOpen=null;
 return ui;
}
function nodeLoyOf(s,node){try{return CORE&&CORE.nodeView?CORE.nodeView(s,node).loyalty:((node.depth===1)?100:Math.round(node.loyalty||0));}catch(e){return (node.depth===1)?100:Math.round(node.loyalty||0);}}
function postTextOf(s,node){
 var parts=[];var c=careerOf(node);if(c)parts.push(careerLabel(c));
 var now=s.clock||0;if(node.office&&now<(node.office.until||0))parts.push((node.office.icon||'🎩')+' '+node.office.label);
 return parts.length?parts.join(' · '):'—';
}
function detailHtmlOf(s,uid){
 try{var h=(CORE&&CORE.nodeDetailHtml)?CORE.nodeDetailHtml(uid,s):'';return h?('<div class="lc-detail">'+h+'</div>'):'';}catch(e){return '';}
}
function treeNodeHtml(s,pp,ui,node,level){
 var d=node.depth||1;var open=!!ui.expand[node.uid];
 var kids=(node.children||[]).filter(function(c){return !!pp.nodes[c];});
 var h='<div class="lc-tn lc-tn-d'+d+'" data-lc-tn="'+esc(node.uid)+'" data-lc-d="'+d+'">';
 h+='<button type="button" class="lc-tbtn'+(open?' lc-open':'')+'" data-a="pxAct" data-k="lcToggle" data-uid="'+esc(node.uid)+'" aria-expanded="'+(open?'true':'false')+'">';
 h+='<span class="lc-tw">'+(open?'▾':'▸')+'</span><span class="lc-td">'+d+'차</span><b class="lc-tn-n">'+esc(node.name)+'</b>';
 h+='<span class="lc-tc">'+(kids.length?((d+1)+'차 '+kids.length+'명'):'하위 0')+'</span>';
 if(d===1)h+='<span class="lc-sb lc-sb-abs">👑 절대충성 100%</span>';
 var c=careerOf(node);if(c)h+='<span class="lc-sb">'+esc(careerLabel(c))+'</span>';
 try{if(root.RW_SUB_HEIR&&root.RW_SUB_HEIR.treeBadgeHtml)h+=root.RW_SUB_HEIR.treeBadgeHtml(s,node);}catch(_eSh311t){} /* [B311] 👨‍👦 세대·자녀 요약 배지 */
 if(d>=2)h+='<span class="lc-sb lc-sb-vis">🔒 위·옆 미상</span>';
 h+='</button>';
 if(open){
  h+='<div class="lc-tbody">';
  h+='<div class="lc-visline" data-lc-visline="1">👁️ '+esc(visLineText(s,node.uid))+'</div>';
  h+=detailHtmlOf(s,node.uid);
  if(kids.length){h+='<div class="lc-tkids">';for(var i=0;i<kids.length;i++)h+=treeNodeHtml(s,pp,ui,pp.nodes[kids[i]],level+1);h+='</div>';}
  h+='</div>';
 }
 h+='</div>';
 return h;
}
function treeHtml(s,pp,ui){
 var roots=(s.player.subordinates||[]).map(function(sb){return pp.nodes[sb&&sb.uid];}).filter(function(n){return n&&n.depth===1;});
 if(!roots.length)return '<div class="note">먼저 [심복 모집]으로 1차 직속 심복을 영입하면 내 라인이 시작됩니다.</div>';
 var h='';for(var i=0;i<roots.length;i++)h+=treeNodeHtml(s,pp,ui,roots[i],0);
 return h;
}
function tableHtml(s,pp,ui){
 var counts={1:0,2:0,3:0,4:0,5:0},all=[];
 for(var uid in pp.nodes){var n=pp.nodes[uid];if(!n)continue;var d=clamp(n.depth||1,1,5);counts[d]++;all.push(n);}
 var d=ui.depth;
 var list=all.filter(function(n){return (n.depth||1)===d;}).sort(function(a,b){return _koCmpB305(a.name,b.name)||_koCmpB305(a.uid,b.uid);});
 var pages=Math.max(1,Math.ceil(list.length/LC_PAGE_SIZE));if(ui.page>pages-1)ui.page=pages-1;if(ui.page<0)ui.page=0;
 var h='<div class="lc-tierchips" data-lc-tiers="1">';
 for(var t=1;t<=5;t++)h+='<button type="button" class="chip sm lc-tier'+(t===d?' lc-on':'')+'" data-a="pxAct" data-k="lcTier" data-d="'+t+'" aria-pressed="'+(t===d?'true':'false')+'">'+t+'차 '+counts[t]+'</button>';
 h+='</div>';
 h+='<div class="lc-tbl" data-lc-tbl="1" data-lc-depth="'+d+'">';
 h+='<div class="lc-trow lc-thead"><span>이름</span><span>직속 상위</span><span>직위/공직</span><span>충성</span><span>하위</span><span></span></div>';
 var start=ui.page*LC_PAGE_SIZE;var slice=list.slice(start,start+LC_PAGE_SIZE);
 if(!slice.length)h+='<div class="lc-tempty muted">'+d+'차 심복이 없습니다.</div>';
 for(var i=0;i<slice.length;i++){
  var nd=slice[i];var parTxt='본체(나)';
  if(d>=2){var pn=pp.nodes[nd.parentUid];parTxt=(pn?((pn.depth||d-1)+'차 '+pn.name):'—');}
  var kidsN=(nd.children||[]).filter(function(c){return !!pp.nodes[c];}).length;
  var loy=Math.round(nodeLoyOf(s,nd));
  h+='<div class="lc-trow" data-lc-r="'+esc(nd.uid)+'">';
  h+='<span class="lc-tc1"><b>'+esc(nd.name)+'</b></span>';
  h+='<span class="lc-tc2">'+esc(parTxt)+'</span>';
  h+='<span class="lc-tc3">'+esc(postTextOf(s,nd))+'</span>';
  h+='<span class="lc-tc4">'+loy+'%</span>';
  h+='<span class="lc-tc5">'+kidsN+'명</span>';
  h+='<span class="lc-tc6"><button type="button" class="chip sm lc-rowbtn" data-a="pxAct" data-k="lcRow" data-uid="'+esc(nd.uid)+'" aria-label="'+esc(nd.name)+' 상세" aria-expanded="'+(ui.rowOpen===nd.uid?'true':'false')+'">'+(ui.rowOpen===nd.uid?'▴':'▾')+'</button></span>';
  h+='</div>';
  if(ui.rowOpen===nd.uid){
   h+='<div class="lc-rowbody" data-lc-rb="'+esc(nd.uid)+'"><div class="lc-visline">👁️ '+esc(visLineText(s,nd.uid))+'</div>'+detailHtmlOf(s,nd.uid)+'</div>';
  }
 }
 h+='</div>';
 h+='<div class="lc-pager" data-lc-pager="1">';
 if(ui.page>0)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lcPage" data-dir="prev">◀ 이전 '+LC_PAGE_SIZE+'명</button>';
 h+='<span class="lc-pginfo">'+(list.length?((start+1)+'–'+Math.min(start+LC_PAGE_SIZE,list.length)):'0')+' / '+list.length+'명 · '+(ui.page+1)+'/'+pages+'쪽</span>';
 if(ui.page<pages-1)h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lcPage" data-dir="next">다음 '+LC_PAGE_SIZE+'명 ▶</button>';
 h+='</div>';
 return h;
}
function modesHtml(ui){
 return '<div class="lc-modes" data-lc-modes="1">'+
  '<button type="button" class="chip sm lc-mode'+(ui.mode==='tree'?' lc-on':'')+'" data-a="pxAct" data-k="lcMode" data-mode="tree" aria-pressed="'+(ui.mode==='tree'?'true':'false')+'">🌳 조직도</button>'+
  '<button type="button" class="chip sm lc-mode'+(ui.mode==='table'?' lc-on':'')+'" data-a="pxAct" data-k="lcMode" data-mode="table" aria-pressed="'+(ui.mode==='table'?'true':'false')+'">📋 차수별 표</button>'+
 '</div>';
}
/* engine-proxy-pol 원본 패널의 <div class="px-tree">…</div> 를 2모드 UI 로 교체 (나머지 카드 내용·안내문은 그대로) */
function replaceTreeHtml(s,html){
 try{
  if(!html||typeof html!=='string')return html;
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return html;
  var start=html.indexOf('<div class="px-tree">');if(start<0)return html;
  var re=/<\/?div\b[^>]*>/g;re.lastIndex=start;var depth=0,end=-1,m;
  while((m=re.exec(html))){if(m[0].indexOf('</div')===0){depth--;if(depth===0){end=re.lastIndex;break;}}else depth++;}
  if(end<0)return html;
  var ui=uiState(pp);
  var inner=(ui.mode==='table')?tableHtml(s,pp,ui):treeHtml(s,pp,ui);
  var out=html.slice(0,start)+modesHtml(ui)+'<div class="px-tree lc-tree" data-lc-mode="'+ui.mode+'">'+inner+'</div>'+html.slice(end);
  /* b221 구 페이징 버튼(이제 우리 UI 가 자체 페이징) 잔재 제거 */
  out=out.replace(/<button[^>]*id="px221-(?:more|less)"[^>]*>[\s\S]*?<\/button>/g,'');
  out=out.replace(/<div class="px-meta" data-px221-pager="1">[\s\S]*?<\/div>/g,'');
  return out;
 }catch(e){return html;}
}

function uiAction(s,k,d){
 var pp=ensure(s);if(!pp)return fail('세이브 상태가 없습니다');
 var ui=uiState(pp);
 if(k==='lcMode'){ui.mode=(d.mode==='table')?'table':'tree';return ok({uiMode:ui.mode});}
 if(k==='lcToggle'){if(d.uid){if(ui.expand[d.uid]){delete ui.expand[d.uid];try{var _sub=(CORE&&CORE._t&&CORE._t.collectSubtree)?CORE._t.collectSubtree(pp,d.uid):[];for(var _i=0;_i<_sub.length;_i++)if(_sub[_i]!==d.uid)delete ui.expand[_sub[_i]];}catch(e232t){}}else ui.expand[d.uid]=1;}return ok({expandKeys:Object.keys(ui.expand).length});}
 if(k==='lcTier'){var t=clamp(Math.floor(+d.d||1),1,5);ui.depth=t;ui.page=0;ui.rowOpen=null;return ok({depth:ui.depth});}
 if(k==='lcPage'){var dir=d.dir==='prev'?-1:1;ui.page=Math.max(0,ui.page+dir);return ok({page:ui.page});}
 if(k==='lcRow'){ui.rowOpen=(ui.rowOpen===d.uid)?null:(d.uid||null);return ok({rowOpen:ui.rowOpen});}
 return fail('알 수 없는 UI 명령');
}

/* ─────────────────────────── [B276] 역방향 연결: 실제 기업·기관 화면에 「내 라인 소속 N명」 ─────────────────────────── */
function lineMembersAt(s,kind,id){
 var out=[];try{
  if(!s||!s.proxyPol||!s.proxyPol.nodes||!id)return out;
  var pp=s.proxyPol;var want=String(id);
  for(var uid in pp.nodes){
   var n=pp.nodes[uid];if(!n)continue;var c=careerOf(n);if(!c)continue;var ref=entityRefOf(c);if(!ref)continue;
   var hit=false;
   if(kind==='org'){hit=(c.track==='pubcorp'&&ref.id===want);}
   else{hit=(c.track==='corp'&&(ref.id===want||c.corpId===want));}
   if(hit)out.push({uid:uid,name:n.name,depth:n.depth||1,track:c.track,level:c.level,rank:rankNameOf(c),label:careerLabel(c),entityId:ref.id,entityName:ref.name});
  }
  out.sort(function(a,b){return (a.depth-b.depth)||_koCmpB305(a.uid,b.uid);});
 }catch(e){}
 return out;
}
function revLineHtml(s,kind,id){
 var ms=lineMembersAt(s,kind,id);if(!ms.length)return '';
 var show=ms.slice(0,4).map(function(m){return m.depth+'차 '+m.name+' · '+m.rank+' Lv.'+m.level;});
 var txt=show.join(', ')+(ms.length>4?(' 외 '+(ms.length-4)+'명'):'');
 var _lr='<div class="lc-rev" data-lc-rev="'+esc(kind)+':'+esc(id)+'" data-lc-rev-n="'+ms.length+'" style="margin:4px 0;padding:4px 7px;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:var(--fill2,#20242c);font-size:11.5px;line-height:1.4;overflow-wrap:anywhere">🎭 <b>내 라인 소속 '+ms.length+'명</b> — '+esc(txt)+'</div>';
 try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.revBadgeHtml)_lr+=root.RW_LINE_HEADCOUNT.revBadgeHtml(s,kind,id);}catch(_eHcR281){} /* [B281] 이 기관·기업 직급별 정원(TO) 배지 */
 return _lr;
}
function lineAtStockHtml(s,stockId){
 if(!s||!stockId)return '';
 var ids=[String(stockId)];
 try{var co=SIM()&&SIM().companyOf?SIM().companyOf(s,stockId):null;if(co&&co.companyId&&ids.indexOf(String(co.companyId))<0)ids.push(String(co.companyId));}catch(e){}
 for(var i=0;i<ids.length;i++){var h=revLineHtml(s,'company',ids[i]);if(h)return h;}
 return '';
}
function lineAtCompanyHtml(s,companyId){
 if(!s||!companyId)return '';
 var ids=[String(companyId)];
 try{var co=SIM()&&SIM().companyOf?SIM().companyOf(s,companyId):null;if(co&&co.stockId&&ids.indexOf(String(co.stockId))<0)ids.push(String(co.stockId));}catch(e){}
 for(var i=0;i<ids.length;i++){var h=revLineHtml(s,'company',ids[i]);if(h)return h;}
 return '';
}
function lineAtOrgHtml(s,orgId){if(!s||!orgId)return '';return revLineHtml(s,'org',String(orgId));}
/* 공기업·공단 패널(에너지 cardHtml · SOC panelHtml · 금융 panelHtml)에 역방향 줄을 자동 부착 — engine-pubcorp-* 무수정 */
function attachOrgLineHooks(){
 function wrapObj(obj,fn){
  if(!obj||typeof obj[fn]!=='function')return;
  var flag='__lc276_'+fn;if(obj[flag])return;
  var orig=obj[fn];
  obj[fn]=function(){
   var html=orig.apply(this,arguments);
   try{if(typeof html==='string'&&html){var m=/data-(?:inst|org)="([^"]+)"/.exec(html);if(m){var ln=lineAtOrgHtml(STATE(),m[1]);if(ln)html+=ln;}}}catch(e){}
   return html;
  };
  try{Object.defineProperty(obj,flag,{value:true,enumerable:false});}catch(e){obj[flag]=true;}
 }
 wrapObj(root.RW_PCE215,'cardHtml');wrapObj(root.RW_PUBCORP_FIN,'panelHtml');wrapObj(root.RW_PUBCORP_SOC,'panelHtml');
}

/* ─────────────────────────── 패널·액션 래핑 ─────────────────────────── */
function wrapCore(){
 if(!CORE||CORE.__b232)return;
 try{Object.defineProperty(CORE,'__b232',{value:true,enumerable:false});}catch(e){CORE.__b232=true;}
 var origEnsure=CORE.ensure;
 if(typeof origEnsure==='function'){
  CORE.ensure=function(s){
   /* [B305] 렌더 1회 메모 — 렌더 중 반복 호출(usurpChance 등)도 정규화 1회만 수행 */
   var _pm=null;try{_pm=root.__RW_PANEL_MEMO__||null;}catch(ePm){}
   if(_pm){if(Object.prototype.hasOwnProperty.call(_pm,'lc.ensure'))return _pm['lc.ensure'];}
   var pp=origEnsure.apply(CORE,arguments);
   try{if(pp){careerPP(pp);if(pp.nodes)for(var uid in pp.nodes){var n=pp.nodes[uid];if(n&&n.career)careerOf(n);}normalizeTopSeats(s,pp);hcReconcile(s,pp);}}catch(eEn){}
   if(_pm)_pm['lc.ensure']=pp;
   return pp;
  };
 }
 var origPanel=CORE.panelHtml;
 if(typeof origPanel==='function'){
  CORE.panelHtml=function(s,p){
   /* [B305] 렌더 1회 범위 메모 스코프 — 이 패널을 그리는 동안만 정원·장악률·승계 후보 계산을 공유 캐시한다(종료 시 복원). */
   var _pmPrev=root.__RW_PANEL_MEMO__;if(!_pmPrev)root.__RW_PANEL_MEMO__={};
   try{
   var html='';try{html=origPanel.apply(CORE,arguments)||'';}catch(e){html='';}
   try{
    if(html&&typeof s==='object'&&s&&s.player){
     injectCss();
     var b=summaryHtml(s);
     var _ov285='';try{if(root.RW_LINE_OVERVIEW&&root.RW_LINE_OVERVIEW.overviewHtml)_ov285=root.RW_LINE_OVERVIEW.overviewHtml(s)||'';}catch(_eOv285){} /* [B285] 🗺️ 내 세력 현황판 — 세력 요약 스트립·필터 칩·액션 요약 (패널 상단) */
     var _lbPress='';try{if(root.RW_LINE_BID&&root.RW_LINE_BID.pressureHtml)_lbPress=root.RW_LINE_BID.pressureHtml(s)||'';}catch(_eLbP284){} /* [B284] 외부 압박 활성 시에만 상단 경고 대응 카드 */
     var _lsH='';try{if(root.RW_LINE_SUCCESSION&&root.RW_LINE_SUCCESSION.panelHtml)_lsH=root.RW_LINE_SUCCESSION.panelHtml(s)||'';}catch(_eLsP278){} /* [B278] 빈 자리(승계 대기) 섹션 */
     var _lspH='';try{if(root.RW_LINE_SPECIALHIRE&&root.RW_LINE_SPECIALHIRE.panelHtml)_lspH=root.RW_LINE_SPECIALHIRE.panelHtml(s)||'';}catch(_eLspP280){} /* [B280] 본체 추천 특채 섹션 */
     var _hcH2='';try{if(root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.panelHtml)_hcH2=root.RW_LINE_HEADCOUNT.panelHtml(s)||'';}catch(_eHcP281){} /* [B281] 기관·기업별 직급 정원(TO) 섹션 */
     var _lbBoard='';try{if(root.RW_LINE_BID&&root.RW_LINE_BID.boardHtml)_lbBoard=root.RW_LINE_BID.boardHtml(s)||'';}catch(_eLbB284){} /* [B284] 📋 공공입찰 · 발주 보드 (RW_LINE_CONTROL 아래 접힘 카드) */
     var idx=html.indexOf('</h3>');
     if(idx>=0)html=html.slice(0,idx+5)+b+_ov285+_lbPress+_lsH+_lspH+_hcH2+_lbBoard+html.slice(idx+5);
     var _ovSum='';try{if(root.RW_LINE_OVERVIEW&&root.RW_LINE_OVERVIEW.secSum)_ovSum=root.RW_LINE_OVERVIEW.secSum(s)||'';}catch(_eOvSum){} /* [B289] 접힘 섹션 헤더 요약 — 👑N 🔑N 📋N 🪑N (+ 외부 압박) */
     if(_ovSum&&html.indexOf('id="px219-card"')>=0)html=html.replace('id="px219-card"','id="px219-card" data-sec-sum="'+String(_ovSum).replace(/["<>]/g,'')+'"');
     html=replaceTreeHtml(s,html);
    }
   }catch(e2){}
   return html;
   }finally{if(!_pmPrev)root.__RW_PANEL_MEMO__=null;}
  };
 }
 var origAct=CORE.act;
 if(typeof origAct==='function'){
  CORE.act=function(a,el){
   if(a!=='pxAct'||!el)return origAct.apply(CORE,arguments);
   var d=(el&&el.dataset)||{};var k=d.k||'';
   if(k==='lcHire'||k==='lcSupport'||k==='lcLobby'||k==='lcUsurp'||k==='lcResign'||k==='lcMode'||k==='lcToggle'||k==='lcTier'||k==='lcPage'||k==='lcRow'){
    var s=STATE();var r;
    try{
     if(k==='lcHire')r=hire(s,d.uid,d.track||'diplo',d.entity||null,{prep:d.prep!=null?+d.prep:1});
     else if(k==='lcSupport')r=promoteSupport(s,d.uid,{});
     else if(k==='lcLobby')r=promoteLobby(s,d.uid,{risky:d.risky==='1'||d.risky===1});
     else if(k==='lcUsurp')r=usurpRoot(s,d.uid,{});
     else if(k==='lcResign')r=lineCareerResign(s,d.uid);
     else { r=uiAction(s,k,d); }
    }catch(e){r=fail('심복 취업 처리 오류: '+((e&&e.message)||e));}
    return r;
   }
   return origAct.apply(CORE,arguments);
  };
 }
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,
 ownsPanelTree:true, /* [B305] 이 모듈이 px-tree 를 자체 조직도/표로 대체 렌더함을 코어(engine-proxy-pol)에 알림 — 코어의 전체 노드 HTML 선계산 생략 */
 TRACKS:TRACKS,TRACK_ORDER:TRACK_ORDER,PUB16:PUB16,PUB_ORGS:PUB_ORGS,CORP_ENTS:CORP_ENTS,
 SUPPORT_CD_DAYS:SUPPORT_CD_DAYS,LOBBY_CD_DAYS:LOBBY_CD_DAYS,REHIRE_CD_DAYS:REHIRE_CD_DAYS,
 USURP_FAIL_CD_DAYS:USURP_FAIL_CD_DAYS,USURP_SUCCESS_CD_DAYS:USURP_SUCCESS_CD_DAYS,AUTO_USURP_CHANCE:AUTO_USURP_CHANCE,AUTO_USURP_RATIO:AUTO_USURP_RATIO,
 PUB_BONUS_PER:PUB_BONUS_PER,PUB_BONUS_CAP:PUB_BONUS_CAP,CORP_CREDIT_PER:CORP_CREDIT_PER,CORP_CREDIT_CAP:CORP_CREDIT_CAP,CORP_INFO_PER:CORP_INFO_PER,CORP_INFO_CAP:CORP_INFO_CAP,
 hire:function(uid,track,entity,opts,s0){return hire(s0||STATE(),uid,track,entity,opts);},
 hireAtOrg:function(uid,orgId,opts,s0){return hire(s0||STATE(),uid,'pubcorp',orgId,opts||{});},
 hireAtCompany:function(uid,companyId,opts,s0){return hire(s0||STATE(),uid,'corp',companyId,opts||{});},
 resign:function(uid,s0){return lineCareerResign(s0||STATE(),uid);},
 lineCareerResign:lineCareerResign,
 support:function(uid,opts,s0){return promoteSupport(s0||STATE(),uid,opts||{});},
 lobby:function(uid,opts,s0){return promoteLobby(s0||STATE(),uid,opts||{});},
 usurp:function(uid,opts,s0){return usurpRoot(s0||STATE(),uid,opts||{});},
 autoUsurpTick:function(s0){return autoUsurpTick(s0||STATE());},
 AG275:AG275_C,autoCareerB275:autoCareerB275,agHireFunds:function(uid,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return agCHireFunds275(n?n.depth:1);}, /* [B275] */
 dailyTick:dailyTick,
 hireCost:function(track,nodeDepth,prep,s0){return hireCost(s0||STATE(),track,nodeDepth,prep);},
 hireChance:function(nodeOrUid,track,prep,s0){var s=s0||STATE();var n=typeof nodeOrUid==='string'?((s&&s.proxyPol&&s.proxyPol.nodes[nodeOrUid])||null):nodeOrUid;return hireChance(s,n,track,prep);},
 supportCost:function(uid,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return n?supportCost(s,n):0;},
 supportChance:function(uid,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return n?supportChance(s,n):0;},
 lobbyCost:function(uid,risky,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return n?lobbyCost(s,n,!!risky):0;},
 lobbyChance:function(uid,risky,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return n?lobbyChance(s,n,!!risky):0;},
 lobbyRisk:function(uid,risky,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return n?lobbyRisk(s,n,!!risky):0;},
 nodePower:function(uid,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return n?nodePower(s.proxyPol,n,s.clock||0):0;},
 usurpChance:function(uid,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];var p=n&&s.proxyPol.nodes[n.parentUid];return (n&&p)?usurpChance(s,n,p):0;},
 hasDiploAuthority:hasDiploAuthority,diploAuthorityLabel:diploAuthorityLabel,
 hasProsecutorGeneral:hasProsecutorGeneral,prosecutorLabel:prosecutorLabel,
 legalCostMult:legalCostMult,exposureDecayMult:exposureDecayMult,
 pubcorpFavorBonus:pubcorpFavorBonus,corpCreditBonus:corpCreditBonus,corpInfoBonus:corpInfoBonus,
 pubcorpExecCount:pubcorpExecCount,corpCeoCount:corpCeoCount,
 CHILD_CAP_MIN:CHILD_CAP_MIN,CHILD_CAP_MAX:CHILD_CAP_MAX,childCapOf:function(a,b){var _r=_capArgs(a,b);return childCapOf(_r.s,_r.n);},
 childCapInfo:function(a,b){var _r=_capArgs(a,b);return childCapInfo(_r.s,_r.n);},
 bossCapInfo:function(s0){return bossCapInfo(s0||STATE());},
 visibleInfo:visibleInfo,visLineText:visLineText,
 uiState:function(s0){var s=s0||STATE();return s&&s.proxyPol?uiState(s.proxyPol):null;},
 uiAction:uiAction,LC_PAGE_SIZE:LC_PAGE_SIZE,
 virtualOf:function(uid,s0){var s=s0||STATE();var n=s&&s.proxyPol&&s.proxyPol.nodes[uid];return virtualOf(s,n);},
 virtualSubCount:virtualSubCount,VIRTUAL_TOTAL_CAP:VIRTUAL_TOTAL_CAP,VIRTUAL_BASE:VIRTUAL_BASE,
 _ui:{treeHtml:treeHtml,tableHtml:tableHtml,modesHtml:modesHtml,replaceTreeHtml:replaceTreeHtml},
 powers:powers,careerOf:careerOf,careerView:careerView,careerLabel:careerLabel,rankNameOf:rankNameOf,rankNameFor:rankNameFor,corpGroupOfId:corpGroupOfId,corpRankTable:corpRankTable,CORP_RANK_TABLES:CORP_RANK_TABLES,PUB_RANK_TABLE:PUB_RANK_TABLE,postOf:postOf,titleOf:titleOf,lvForCalc:lvForCalc,MIG_CORP_B309:MIG_CORP_B309,MIG_PUB_B309:MIG_PUB_B309,
 nodes:function(s0){var s=s0||STATE();var pp=s&&s.proxyPol;var o=[];if(pp&&pp.nodes)for(var uid in pp.nodes){var n=pp.nodes[uid];if(!n)continue;o.push({uid:n.uid,depth:n.depth,parentUid:n.parentUid||null,name:n.name,loyalty:(n.depth===1?100:n.loyalty),career:careerView(s,n),office:n.office?{label:n.office.label,until:n.office.until}:null});}return o;},
 nodeBadgeHtml:nodeBadgeHtml,nodeChipsHtml:nodeChipsHtml,summaryHtml:summaryHtml,panelHtml:function(s,p){return CORE&&CORE.panelHtml?CORE.panelHtml(s,p):'';},
 /* [B276] 실제 기업·기관 연결 */
 entityRef:function(career){return entityRefOf(career);},
 entityRefById:function(trackId,id){var t=TRACKS[trackId];if(!t||!t.entities)return null;
  if(t.id==='corp'){var hit=corpCompanyOf(id);if(hit)return {kind:'company',id:hit.co.id,name:hit.co.name,cat:hit.cat};return null;}
  if(t.id==='pubcorp'){var org=pubOrgOf(id,true);return org?{kind:'org',id:org.id,name:org.name,jobId:org.jobId||(org.ext?null:org.id)}:null;}
  return null;},
 ensureCareerEntity:ensureCareerEntity,pubOrgs:function(){return pubOrgPool(true);},pubOrgsCatalog:pubOrgsCatalog,pubOrgOf:pubOrgOf,pubOrgPool:pubOrgPool,corpPoolOf:corpPoolOf,corpCount:corpCount,
 lineMembersAt:lineMembersAt,lineAtStockHtml:lineAtStockHtml,lineAtCompanyHtml:lineAtCompanyHtml,lineAtOrgHtml:lineAtOrgHtml,attachOrgLineHooks:attachOrgLineHooks,
 isTopSeatTaken:function(s,career,excludeUid){return isTopSeatTaken(s,career,excludeUid);},topSeatHolders:function(s,career,excludeUid){return topSeatHolders(s,career,excludeUid);},normalizeTopSeats:normalizeTopSeats,seatKeyOf:seatKeyOf,
 _t:{collectSubtree:collectSubtree,careerPP:careerPP,nodePower:nodePower,subByUid:subByUid}
};
root.RW_LINE_CAREER=API;
try{wrapCore();}catch(eWrap){}
try{attachOrgLineHooks();}catch(eHook){}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
