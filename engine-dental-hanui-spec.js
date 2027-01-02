/* [DH-1] 리얼월드 치과의사 11개 과 · 한의사 8개 과 전문의 풀 커리어 + 수련치과병원/수련한방병원 (dry-run 독립 모듈)
 * - 근거(법령):
 *   · 치과의사: 대통령령 「치과의사전문의의 수련 및 자격 인정 등에 관한 규정」(시행 2025-10-10, 대통령령 제35814호) 제3조 11개 전문과목
 *     — 구강악안면외과·치과보철과·치과교정과·소아치과·치주과·치과보존과·구강내과·영상치의학과·구강병리과·예방치과·통합치의학과
 *     제5조 수련기간: 인턴 1년(통합치의학과 제외)·레지던트 3년. 제4조② 수련기관(치과대학) 수련은 예방치과 한정.
 *   · 한의사: 대통령령 「한의사전문의의 수련 및 자격 인정 등에 관한 규정」(시행 2024-01-16, 대통령령 제34146호) 제3조 8개 전문과목
 *     — 한방내과·한방부인과·한방소아과·한방안·이비인후·피부과·한방신경정신과·침구과·한방재활의학과·사상체질과
 *     제5조 수련기간: 일반수련의(인턴) 1년·전문수련의(레지던트) 3년.
 * - 파이프라인: 치의예·치의학과(6년)/한의예·한의학과(6년) → dentist_lic/hanui_lic(일반) → 인턴 12개월(수련병원 선택)
 *   → 레지던트 36개월(과·병원 선택·경쟁률) → 전문의 시험(응시료·불합격 시 1년 재응시 대기) → 전문의(페이닥터)
 *   → ① 봉직의·과장 ② 전임의(펠로우 12/24개월) → 교수(임상조교수→조교수→부교수→교수→진료과장→병원장) ③ 개원의(치과의원/한의원·한방병원)
 * - 연동(통합 패치 대상 — dry-run에서는 모듈 단독):
 *     p.flags.medClinicalDone=true(인턴 수료 → milMedTrained → 군의관·공보의 대위 임관), p.flags.dhClinicalDone='dental'|'hanui'
 *     payBase · monthsNeedFor · blockAutoPromote · startRankFor · facultyEligible · clinicYieldMult · clinicCostMult · loanTier(1억→2억→5억) · dailyTick · act(dhSpec*)
 * - 상태: p.dh = { ui:{track,hospTier,hospital}, dental:{intern,residency,specialist,fellow,faculty,boardPrep,boardFailUntil,group,...},
 *                  hanui:{...} }  — 의사 모듈(p.med)과 분리 저장
 * - 로드: data-life.js 다음(engine-sim.js 앞)에 <script src="engine-dental-hanui-spec.js"></script>
 */
(function(root){
'use strict';
var VERSION='dh-2-20270101';
var DAY=1440, MONTH=30.44*1440, YEAR=365.2425*1440;
var INTERN_MONTHS=12, RESIDENCY_MONTHS=36;
var BOARD_FEE=300000;            /* 전문의 자격시험 응시료(치과·한의 공통 정책값) */
var NIGHT_DUTY_PAY=150000;       /* 당직비 */
var INTERN_PAY={dental:3800000,hanui:4200000}; /* 인턴 월급 기준(기존 직업 사다리: 치과 인턴 380만·한의 수련의 420만) */
var TRACK_JOB={dental:'dentist',hanui:'hanui'};
var TRACK_NAMES={dental:'치과의사',hanui:'한의사'};
var TRACK_LIC={dental:'dentist_lic',hanui:'hanui_lic'};
var TRACK_EMOJI={dental:'🦷',hanui:'🌿'};
var TIER_RANK={S:4,A:3,B:2,C:1};
var TIER_NAMES={S:'S · 최상위 수련치과·한방병원',A:'A · 주요 대학 부속',B:'B · 지역 대학·거점',C:'C · 지역 수련병원'};

/* ── 개원 경제 상수 (실측 산식 — B265 engine-sim/data-life 기준, REPORT §3.3) ──
 * 치과의원 = BIZ_MAP.clinic(rev 5,000만·cost 3억·원가 45%·임대 8%·세 12% → 기여율 0.35, 고정비 10,290,822원)
 *            × 원장·유급2명 인원 배수 1.072×1.08×1.05×1.10 × 입지 1.15 × 인구 1.04 = 1.5993065088
 *            × B265 면허 보너스 1.10 (bizOpsSummary: dentist_lic && clinic → +10%, doctor_lic과 동일 라인)
 *            = 5,000만 × 1.5993065088 × 1.10 = 87,961,857.984
 * 한의원  = BIZ_MAP.hanui_clinic(rev 4,000만·cost 2억·원가 50%·임대 8%·세 11% → 기여율 0.31, 고정비 14,163,712원)
 *            × 같은 인원·입지·인구 배수 1.5993065088 = 63,972,260.352 (한의원 면허 보너스 없음 — 기존 그대로)
 */
var DENTAL_CLINIC={baseRev:50000000,baseCost:300000000,contribution:0.35,fixedMonthly:10290822,revPerYield:87961857.984,setupBase:300000000};
var HANUI_CLINIC={baseRev:40000000,baseCost:200000000,contribution:0.31,fixedMonthly:14163712,revPerYield:63972260.352,setupBase:200000000};
var TRACK_CLINIC={dental:DENTAL_CLINIC,hanui:HANUI_CLINIC};
/* 비전문의(일반 치과의사·한의사) 개원 배수 — 전문의 대비 낮은 수익 한도 */
var GP_CLINIC={dental:{yield:0.62,cost:0.85},hanui:{yield:0.66,cost:0.85}};

/* ───────────────────────── 치과의사 11개 전문과목 (치과의사전문의 수련규정 제3조) ───────────────────────── */
var DENTAL_DEPTS=[
{id:"oral_surgery",track:"dental",name:"구강악안면외과",icon:"🗡️",group:"surgery",residencyMonths:36,popularity:4,essential:false,reqKnowledge:78,reqScore:79,traineePay:4200000,staffSalary:21000000,seniorSalary:28350000,clinicYield:1.45,clinicCost:1.8,clinicViable:true,recommendedPath:"clinic_big_capital",marketType:"high_income",altTrack:null,clinicNet:34349821,clinicMargin:26.9,clinicMonthly:127544694,clinicSetup:540000000,fellowMonths:24,boardPass:0.6,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"구강악안면외과 치과의원",desc:"임플란트·악교정수술·턱관절·구강암. 비급여 임플란트·수술 고수익이지만 수술실·CBCT·마취 장비로 개원비가 가장 높다(5.4억)."},
{id:"prosthodontics",track:"dental",name:"치과보철과",icon:"👑",group:"restorative",residencyMonths:36,popularity:4,essential:false,reqKnowledge:76,reqScore:77,traineePay:4100000,staffSalary:20000000,seniorSalary:27000000,clinicYield:1.3,clinicCost:1.35,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:29731823,clinicMargin:26,clinicMonthly:114350415,clinicSetup:405000000,fellowMonths:12,boardPass:0.62,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"치과보철과 치과의원",desc:"크라운·틀니·임플란트 보철 비급여 고수익. 개원비 중상(4.05억)·안정적 고수익군."},
{id:"orthodontics",track:"dental",name:"치과교정과",icon:"😁",group:"ortho",residencyMonths:36,popularity:5,essential:false,reqKnowledge:80,reqScore:82,traineePay:4200000,staffSalary:22000000,seniorSalary:29700000,clinicYield:1.38,clinicCost:1.5,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:32194755,clinicMargin:26.5,clinicMonthly:121387364,clinicSetup:450000000,fellowMonths:12,boardPass:0.58,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"치과교정과 치과의원",desc:"투명교정·설측교정 비급여 최고 인기과. 개원비 4.5억·월 순익 최상위권, 경쟁과 환자 모집 리스크가 크다."},
{id:"pediatric_dent",track:"dental",name:"소아치과",icon:"🧒",group:"ortho",residencyMonths:36,popularity:3,essential:false,reqKnowledge:70,reqScore:68,traineePay:3900000,staffSalary:16000000,seniorSalary:21600000,clinicYield:0.95,clinicCost:0.95,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:18956496,clinicMargin:22.7,clinicMonthly:83563765,clinicSetup:285000000,fellowMonths:12,boardPass:0.72,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"소아치과 치과의원",desc:"소아 충치·예방·수면진정 치료. 저출산으로 성장은 제한적이지만 개원비가 낮고(2.85억) 소아 환자 유입이 안정적이다."},
{id:"periodontics",track:"dental",name:"치주과",icon:"🌱",group:"surgery",residencyMonths:36,popularity:4,essential:false,reqKnowledge:75,reqScore:76,traineePay:4000000,staffSalary:18000000,seniorSalary:24300000,clinicYield:1.32,clinicCost:1.5,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:30347556,clinicMargin:26.1,clinicMonthly:116109653,clinicSetup:450000000,fellowMonths:12,boardPass:0.64,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"치주과 치과의원",desc:"임플란트·잇몸성형·치주수술 비급여. 개원비 4.5억·월 순익 상위."},
{id:"conservative_dent",track:"dental",name:"치과보존과",icon:"🦷",group:"restorative",residencyMonths:36,popularity:3,essential:false,reqKnowledge:72,reqScore:70,traineePay:3900000,staffSalary:16000000,seniorSalary:21600000,clinicYield:1.05,clinicCost:1.1,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:22035161,clinicMargin:23.9,clinicMonthly:92359951,clinicSetup:330000000,fellowMonths:12,boardPass:0.7,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"치과보존과 치과의원",desc:"충치·근관치료·심미레진·미백. 급여 중심이지만 난이도 높은 근관치료 환자 유입으로 안정적 중위 수익."},
{id:"oral_med",track:"dental",name:"구강내과",icon:"👄",group:"diagnostic",residencyMonths:36,popularity:2,essential:false,reqKnowledge:68,reqScore:66,traineePay:3800000,staffSalary:13000000,seniorSalary:17550000,clinicYield:0.72,clinicCost:0.7,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:11875566,clinicMargin:18.8,clinicMonthly:63332538,clinicSetup:210000000,fellowMonths:12,boardPass:0.76,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"구강내과 치과의원",desc:"구강점막질환·구강건조·안면통증·구강진단. 소규모 구강내과의원 개원은 가능하지만 수익은 하위권."},
{id:"oral_radiology",track:"dental",name:"영상치의학과",icon:"🩻",group:"diagnostic",residencyMonths:36,popularity:2,essential:false,reqKnowledge:70,reqScore:68,traineePay:3900000,staffSalary:15000000,seniorSalary:20250000,clinicYield:0.2,clinicCost:3,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"치과대학병원·치과병원 영상치의학과 봉직(CBCT·MRI·초음파 판독) → 영상치의학과장",clinicNet:-4133492,clinicMargin:-23.5,clinicMonthly:17592372,clinicSetup:900000000,fellowMonths:12,boardPass:0.72,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"영상치의학과의원",desc:"CBCT·MRI·악안면 영상 판독 전용 — 동네 치과의원 개원은 비현실적. 치과대학병원·치과병원 봉직 트랙."},
{id:"oral_pathology",track:"dental",name:"구강병리과",icon:"🔬",group:"diagnostic",residencyMonths:36,popularity:2,essential:false,reqKnowledge:66,reqScore:64,traineePay:3800000,staffSalary:13000000,seniorSalary:17550000,clinicYield:0.18,clinicCost:1.33,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"치과대학·치과병원 구강병리과 봉직(조직·세포병리 판독, 구강암 감별) → 구강병리과장",clinicNet:-4749225,clinicMargin:-30,clinicMonthly:15833134,clinicSetup:399000000,fellowMonths:12,boardPass:0.75,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년",clinicName:"구강병리과의원",desc:"구강 조직·세포병리 판독 전용 — 개원 비현실적. 치과대학·치과병원 구강병리과 봉직 트랙."},
{id:"preventive_dent",track:"dental",name:"예방치과",icon:"🪥",group:"diagnostic",residencyMonths:36,popularity:1,essential:false,reqKnowledge:62,reqScore:60,traineePay:3800000,staffSalary:11000000,seniorSalary:14850000,clinicYield:0.3,clinicCost:0.6,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"치과대학 예방치학 수련기관·보건소 공중구강보건·학교구강보건·구강보건정책",clinicNet:-1054827,clinicMargin:-4,clinicMonthly:26388557,clinicSetup:180000000,fellowMonths:12,boardPass:0.78,yearsNote:"3년제 · 인턴 1년 + 레지던트 3년 · 수련기관(치과대학) 수련 가능",clinicName:"예방치과의원",desc:"예방·불소도포·학교구강보건·공중구강보건 전용 — 급여 저수가로 개원 부적합. 치과대학 수련기관·보건소·공공 트랙(법령상 예방치과 레지던트는 치과대학에서도 수련 가능)."},
{id:"integrated_dent",track:"dental",name:"통합치의학과",icon:"🧩",group:"restorative",residencyMonths:36,popularity:4,essential:false,reqKnowledge:70,reqScore:68,traineePay:3900000,staffSalary:15000000,seniorSalary:20250000,clinicYield:0.92,clinicCost:0.9,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:18032896,clinicMargin:22.3,clinicMonthly:80924909,clinicSetup:270000000,fellowMonths:12,boardPass:0.74,yearsNote:"3년제 · 법령상 인턴 없이 레지던트 3년(게임은 공통 인턴 후 36개월)",clinicName:"통합치의학과 치과의원",desc:"일반 치과 포괄 진료(임플란트·보철·예방 혼합). 2019년 신설 — 가장 넓은 진료 범위로 개원 접근성이 좋다."}
];

/* ───────────────────────── 한의사 8개 전문과목 (한의사전문의 수련규정 제3조) ───────────────────────── */
var HANUI_DEPTS=[
{id:"hanui_internal",track:"hanui",name:"한방내과",icon:"🌿",group:"internal",residencyMonths:36,popularity:3,essential:false,reqKnowledge:68,reqScore:66,traineePay:3900000,staffSalary:14000000,seniorSalary:18900000,clinicYield:1.45,clinicCost:1.0,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:14591819,clinicMargin:15.7,clinicMonthly:92759778,clinicSetup:200000000,fellowMonths:12,boardPass:0.7,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"한방내과 한의원",desc:"소화기·호흡기·순환기·중풍 후유증. 급여·보험 중심 안정형, 개원비 2.0억(최저)·수익 중위."},
{id:"hanui_gyn",track:"hanui",name:"한방부인과",icon:"🤰",group:"internal",residencyMonths:36,popularity:3,essential:false,reqKnowledge:69,reqScore:67,traineePay:3900000,staffSalary:14000000,seniorSalary:18900000,clinicYield:1.55,clinicCost:1.1,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:16574959,clinicMargin:16.7,clinicMonthly:99157004,clinicSetup:220000000,fellowMonths:12,boardPass:0.68,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"한방부인과 한의원",desc:"생리통·난임·갱년기·다낭성 한약. 안정형 개원, 개원비 2.2억·수익 중위."},
{id:"hanui_pedo",track:"hanui",name:"한방소아과",icon:"🧒",group:"internal",residencyMonths:36,popularity:4,essential:false,reqKnowledge:71,reqScore:69,traineePay:4000000,staffSalary:15000000,seniorSalary:20250000,clinicYield:1.9,clinicCost:1.2,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:23515949,clinicMargin:19.3,clinicMonthly:121547295,clinicSetup:240000000,fellowMonths:12,boardPass:0.66,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"한방소아과 한의원",desc:"성장클리닉(성장탕·비만·성조숙)·소아 비염·식욕부진 비급여. 개원비 2.4억·수익 중상."},
{id:"hanui_ent_derm",track:"hanui",name:"한방안·이비인후·피부과",icon:"✨",group:"specialty",residencyMonths:36,popularity:5,essential:false,reqKnowledge:76,reqScore:78,traineePay:4200000,staffSalary:18000000,seniorSalary:24300000,clinicYield:2.35,clinicCost:1.6,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:32440080,clinicMargin:21.6,clinicMonthly:150334812,clinicSetup:320000000,fellowMonths:12,boardPass:0.6,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"한방안이비인후피부과 한의원",desc:"아토피·비염·다이어트·미용 한약 비급여 강세. 한의원 개원 수익 최상위권, 개원비 3.2억."},
{id:"hanui_neuro",track:"hanui",name:"한방신경정신과",icon:"💭",group:"internal",residencyMonths:36,popularity:2,essential:false,reqKnowledge:66,reqScore:64,traineePay:3800000,staffSalary:13000000,seniorSalary:17550000,clinicYield:1.35,clinicCost:0.95,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:12608679,clinicMargin:14.6,clinicMonthly:86362551,clinicSetup:190000000,fellowMonths:12,boardPass:0.72,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"한방신경정신과 한의원",desc:"우울·불면·공황·화병 상담·한약. 개원비 1.9억·수익 중하위지만 안정형."},
{id:"acupuncture",track:"hanui",name:"침구과",icon:"🪡",group:"acupuncture",residencyMonths:36,popularity:5,essential:false,reqKnowledge:74,reqScore:75,traineePay:4000000,staffSalary:17000000,seniorSalary:22950000,clinicYield:2.0,clinicCost:1.3,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:25499089,clinicMargin:19.9,clinicMonthly:127944521,clinicSetup:260000000,fellowMonths:12,boardPass:0.62,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"침구과 한의원",desc:"침·전침·추나·통증·자보 진료. 개원비 2.6억으로 접근성이 좋고 수익 상위 — 경쟁이 치열하다."},
{id:"hanui_rehab",track:"hanui",name:"한방재활의학과",icon:"🦾",group:"acupuncture",residencyMonths:36,popularity:5,essential:false,reqKnowledge:75,reqScore:76,traineePay:4100000,staffSalary:17000000,seniorSalary:22950000,clinicYield:2.15,clinicCost:1.5,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:28473800,clinicMargin:20.7,clinicMonthly:137540360,clinicSetup:300000000,fellowMonths:12,boardPass:0.62,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"한방재활의학과 한의원",desc:"추나·도수·교통사고 자보·재활 패키지. 개원 강세·수익 상위, 개원비 3.0억."},
{id:"sasang",track:"hanui",name:"사상체질과",icon:"☯️",group:"specialty",residencyMonths:36,popularity:3,essential:false,reqKnowledge:72,reqScore:70,traineePay:3900000,staffSalary:15000000,seniorSalary:20250000,clinicYield:1.75,clinicCost:1.1,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:20541239,clinicMargin:18.3,clinicMonthly:111951456,clinicSetup:220000000,fellowMonths:12,boardPass:0.68,yearsNote:"3년제 · 일반수련의 1년 + 전문수련의 3년",clinicName:"사상체질과 한의원",desc:"체질진단·체질별 맞춤 한약. 개원비 2.2억·안정형."}
];

var DEPTS_BY_TRACK={dental:DENTAL_DEPTS,hanui:HANUI_DEPTS};
var ALL_DEPTS=DENTAL_DEPTS.concat(HANUI_DEPTS);
var DEPT_MAP={}; ALL_DEPTS.forEach(function(d){DEPT_MAP[d.id]=d;});
var GROUPS={
  dental:{all:'전체',surgery:'구강외과계',restorative:'보철·보존계',ortho:'교정·소아계',diagnostic:'진단·공공계'},
  hanui:{all:'전체',internal:'한방내과계',acupuncture:'침구·재활계',specialty:'전문·체질계'}
};

/* ───────────────────────── 수련치과병원 12곳 — 치의대 schoolTier 1:1 매칭(가상 명칭) ───────────────────────── */
var DENTAL_HOSPITALS=[
/* S — 치과대학 부속 최상위 수련치과병원 (서울) */
{id:'seoyeon_dent',track:'dental',name:'서연대학교치과병원',tier:'S',schoolName:'서연대학교',universityId:'seoyeon_univ',region:'서울',chairs:240,beds:120,nightDuty:4.5,payMult:1.06,internCut:90,resCut:12,researchMult:1.45,regionSubsidy:0,facultySlots:24,hospitalId:'hosp_dent_seoyeon',desc:'치과대학 부속 최상위 수련치과병원 · 11개 과 전과목 수련 · 임플란트·교정·구강외과 센터'},
{id:'cheongo_dent',track:'dental',name:'청오대학교치과병원',tier:'S',schoolName:'청오대학교',universityId:'cheongo_univ',region:'서울',chairs:220,beds:100,nightDuty:4.5,payMult:1.05,internCut:88,resCut:11,researchMult:1.40,regionSubsidy:0,facultySlots:20,hospitalId:'hosp_dent_cheongo',desc:'치과대학 부속 최상위 수련치과병원 · 구강악안면·보철 연구 중심'},
{id:'miraejeil_dent',track:'dental',name:'미래제일대학교치과병원',tier:'S',schoolName:'미래제일대학교',universityId:'miraejeil_univ',region:'서울',chairs:150,beds:60,nightDuty:3.5,payMult:1.00,internCut:77,resCut:5,researchMult:1.10,regionSubsidy:0,facultySlots:12,hospitalId:'hosp_dent_miraejeil',desc:'디지털 치의학·임플란트 연구 중심 치과대학 병원'},
/* A — 주요 치과대학 부속·거점 국립 */
{id:'gaon_dent',track:'dental',name:'가온대학교치과병원',tier:'A',schoolName:'가온대학교',universityId:'gaon_univ',region:'서울',chairs:170,beds:70,nightDuty:3.5,payMult:1.02,internCut:82,resCut:7,researchMult:1.20,regionSubsidy:0,facultySlots:14,hospitalId:'hosp_dent_gaon',desc:'주요 치과대학 부속 병원 · 탄탄한 임상수련 환경'},
{id:'dodam_dent',track:'dental',name:'도담대학교치과병원',tier:'A',schoolName:'도담대학교',universityId:'dodam_univ',region:'서울',chairs:160,beds:60,nightDuty:3.5,payMult:1.01,internCut:80,resCut:6,researchMult:1.15,regionSubsidy:0,facultySlots:13,hospitalId:'hosp_dent_dodam',desc:'주요 치과대학 부속 병원 · 교정·소아치과 강점'},
{id:'saebyeok_dent',track:'dental',name:'새벽국립대학교치과병원',tier:'A',schoolName:'새벽국립대학교',universityId:'saebyeok_univ',region:'대전',chairs:180,beds:80,nightDuty:3.5,payMult:1.00,internCut:78,resCut:5,researchMult:1.15,regionSubsidy:100000,facultySlots:12,hospitalId:'hosp_dent_saebyeok',desc:'거점 국립대 치과병원 · 충청권 구강보건 거점 · 지역 수련수당'},
/* B — 지역 대학 치과병원 */
{id:'hanbit_dent',track:'dental',name:'한빛대학교치과병원',tier:'B',schoolName:'한빛대학교',universityId:'hanbit_univ',region:'서울',chairs:120,beds:40,nightDuty:3,payMult:0.98,internCut:68,resCut:0,researchMult:1.00,regionSubsidy:0,facultySlots:9,hospitalId:'hosp_dent_hanbit',desc:'인서울 중위권 치과대학 병원 · 수련 환경 안정'},
{id:'dasom_dent',track:'dental',name:'다솜대학교치과병원',tier:'B',schoolName:'다솜대학교',universityId:'dasom_univ',region:'인천',chairs:115,beds:40,nightDuty:3,payMult:0.97,internCut:66,resCut:-1,researchMult:1.00,regionSubsidy:150000,facultySlots:8,hospitalId:'hosp_dent_dasom',desc:'수도권 지역 치과대학 병원 · 경쟁률 낮음·지역 수당'},
{id:'neoul_dent',track:'dental',name:'너울대학교치과병원',tier:'B',schoolName:'너울대학교',universityId:'neoul_univ',region:'부산',chairs:110,beds:40,nightDuty:3,payMult:0.96,internCut:64,resCut:-2,researchMult:0.95,regionSubsidy:200000,facultySlots:8,hospitalId:'hosp_dent_neoul',desc:'영남권 지역 치과병원 · 경쟁률 낮음·지역 수당'},
/* C — 지역 수련 치과병원 */
{id:'songbaek_dent',track:'dental',name:'송백대학교치과병원',tier:'C',schoolName:'송백대학교',universityId:'songbaek_univ',region:'대구',chairs:120,beds:50,nightDuty:3,payMult:0.97,internCut:65,resCut:-2,researchMult:1.00,regionSubsidy:200000,facultySlots:8,hospitalId:'hosp_dent_songbaek',desc:'영남권 지역 치과대학 병원 · 구강외과·보철 수련'},
{id:'nuri_dent',track:'dental',name:'누리대학교치과병원',tier:'C',schoolName:'누리대학교',universityId:'nuri_univ',region:'광주',chairs:90,beds:30,nightDuty:2.5,payMult:0.94,internCut:56,resCut:-6,researchMult:0.90,regionSubsidy:300000,facultySlots:6,hospitalId:'hosp_dent_nuri',desc:'호남권 수련 치과병원 · 경쟁률 최저·지역 수당'},
{id:'daon_dent',track:'dental',name:'다온대학교치과병원',tier:'C',schoolName:'다온대학교',universityId:'daon_univ',region:'전북',chairs:85,beds:30,nightDuty:2.5,payMult:0.93,internCut:54,resCut:-7,researchMult:0.85,regionSubsidy:300000,facultySlots:5,hospitalId:'hosp_dent_daon',desc:'전북권 수련 치과병원 · 낮은 경쟁률·지역 수당'}
];

/* ───────────────────────── 수련한방병원 10곳 — 한의대 schoolTier 1:1 매칭(가상 명칭) ───────────────────────── */
var HANUI_HOSPITALS=[
/* S — 한의대 부속 최상위 수련한방병원 (서울) */
{id:'seoyeon_hanui',track:'hanui',name:'서연대학교한방병원',tier:'S',schoolName:'서연대학교',universityId:'seoyeon_univ',region:'서울',chairs:0,beds:320,nightDuty:4,payMult:1.05,internCut:86,resCut:10,researchMult:1.40,regionSubsidy:0,facultySlots:16,hospitalId:'hosp_hanui_seoyeon',desc:'한의대 부속 최상위 수련한방병원 · 8개 과 전과목 수련 · 첨약·침구·재활 센터'},
{id:'cheongo_hanui',track:'hanui',name:'청오대학교한방병원',tier:'S',schoolName:'청오대학교',universityId:'cheongo_univ',region:'서울',chairs:0,beds:300,nightDuty:4,payMult:1.04,internCut:84,resCut:9,researchMult:1.35,regionSubsidy:0,facultySlots:15,hospitalId:'hosp_hanui_cheongo',desc:'한의대 부속 최상위 수련한방병원 · 한방재활·침구 임상연구 중심'},
/* A — 주요 한의대 부속·거점 국립 */
{id:'gaon_hanui',track:'hanui',name:'가온대학교한방병원',tier:'A',schoolName:'가온대학교',universityId:'gaon_univ',region:'서울',chairs:0,beds:240,nightDuty:3.5,payMult:1.02,internCut:80,resCut:6,researchMult:1.20,regionSubsidy:0,facultySlots:12,hospitalId:'hosp_hanui_gaon',desc:'주요 한의대 부속 한방병원 · 탄탄한 임상수련 환경'},
{id:'dodam_hanui',track:'hanui',name:'도담대학교한방병원',tier:'A',schoolName:'도담대학교',universityId:'dodam_univ',region:'서울',chairs:0,beds:220,nightDuty:3.5,payMult:1.01,internCut:78,resCut:5,researchMult:1.15,regionSubsidy:0,facultySlots:11,hospitalId:'hosp_hanui_dodam',desc:'주요 한의대 부속 한방병원 · 사상체질·한방내과 강점'},
{id:'saebyeok_hanui',track:'hanui',name:'새벽국립대학교한방병원',tier:'A',schoolName:'새벽국립대학교',universityId:'saebyeok_univ',region:'대전',chairs:0,beds:250,nightDuty:3.5,payMult:1.00,internCut:76,resCut:4,researchMult:1.15,regionSubsidy:100000,facultySlots:10,hospitalId:'hosp_hanui_saebyeok',desc:'거점 국립대 한방병원 · 충청권 한방의료 거점 · 지역 수련수당'},
{id:'cheongsol_hanui',track:'hanui',name:'청솔대학교한방병원',tier:'A',schoolName:'청솔대학교',universityId:'cheongsol_univ',region:'경북',chairs:0,beds:170,nightDuty:3,payMult:0.96,internCut:62,resCut:-2,researchMult:0.95,regionSubsidy:200000,facultySlots:7,hospitalId:'hosp_hanui_cheongsol',desc:'경북권 지역 한방병원 · 한방재활·소아 수련'},
/* B — 지역 한방병원 */
{id:'hanbit_hanui',track:'hanui',name:'한빛대학교한방병원',tier:'B',schoolName:'한빛대학교',universityId:'hanbit_univ',region:'서울',chairs:0,beds:180,nightDuty:3,payMult:0.98,internCut:66,resCut:0,researchMult:1.00,regionSubsidy:0,facultySlots:8,hospitalId:'hosp_hanui_hanbit',desc:'인서울 중위권 한방병원 · 수련 환경 안정'},
{id:'dasom_hanui',track:'hanui',name:'다솜대학교한방병원',tier:'B',schoolName:'다솜대학교',universityId:'dasom_univ',region:'인천',chairs:0,beds:160,nightDuty:3,payMult:0.97,internCut:64,resCut:-1,researchMult:1.00,regionSubsidy:150000,facultySlots:7,hospitalId:'hosp_hanui_dasom',desc:'수도권 지역 한방병원 · 경쟁률 낮음·지역 수당'},
/* C — 지역 수련한방병원 */
{id:'nuri_hanui',track:'hanui',name:'누리대학교한방병원',tier:'C',schoolName:'누리대학교',universityId:'nuri_univ',region:'광주',chairs:0,beds:120,nightDuty:2.5,payMult:0.94,internCut:54,resCut:-6,researchMult:0.90,regionSubsidy:300000,facultySlots:5,hospitalId:'hosp_hanui_nuri',desc:'호남권 수련한방병원 · 경쟁률 최저·지역 수당'},
{id:'daon_hanui',track:'hanui',name:'다온대학교한방병원',tier:'C',schoolName:'다온대학교',universityId:'daon_univ',region:'전북',chairs:0,beds:110,nightDuty:2.5,payMult:0.93,internCut:52,resCut:-7,researchMult:0.85,regionSubsidy:300000,facultySlots:5,hospitalId:'hosp_hanui_daon',desc:'전북권 수련한방병원 · 낮은 경쟁률·지역 수당'}
];

var HOSPITALS_BY_TRACK={dental:DENTAL_HOSPITALS,hanui:HANUI_HOSPITALS};
var ALL_HOSPITALS=DENTAL_HOSPITALS.concat(HANUI_HOSPITALS);
var HOSPITAL_MAP={}; ALL_HOSPITALS.forEach(function(h){HOSPITAL_MAP[h.id]=h;});

/* 대학병원 교수·보직 파이프라인 (전임의 수료 후) — 의사 모듈과 동일 6직급 */
var FACULTY_RANKS=[
{id:'clinical_asst',name:'임상조교수',icon:'👨‍⚕️',salary:8500000,monthsNeed:24,researchNeed:20,desc:'임상 진료 + 교육 · 첫 교수 임용'},
{id:'asst',name:'조교수',icon:'🧑‍⚕️',salary:10000000,monthsNeed:36,researchNeed:45,desc:'독립 진료·강의 · 연구실적 축적'},
{id:'assoc',name:'부교수',icon:'👨‍🏫',salary:11500000,monthsNeed:48,researchNeed:70,desc:'진료과 핵심 · 임상연구·학회 활동'},
{id:'prof',name:'교수',icon:'🎓',salary:14500000,monthsNeed:48,researchNeed:100,desc:'정년트랙 교수 · 연구비·학회 영향력'},
{id:'chief',name:'진료과장',icon:'🏥',salary:17500000,monthsNeed:60,researchNeed:140,desc:'진료과 운영 총괄 · 과 원장'},
{id:'director',name:'병원장',icon:'🏛️',salary:24000000,monthsNeed:null,researchNeed:0,desc:'치과·한방병원 최고 보직 · 병원 경영'}
];

/* ───────────────────────── 공통 헬퍼 ───────────────────────── */
function Lref(){return (root&&root.RW_LIFE)||null;}
function SIM(){return (root&&root.RW_SIM)||null;}
function state(){var S=SIM();return S&&S.state?S.state:null;}
function clamp(v,a,b){v=+v;if(!isFinite(v))v=a;return v<a?a:(v>b?b:v);}
function r1(x){return Math.round(x*1000)/1000;}
function num(x){x=+x;return isFinite(x)?x:0;}
function hasLic(p,track){return !!(p&&p.certs&&p.certs[TRACK_LIC[track]]);}
function hasAnyLic(p){return hasLic(p,'dental')||hasLic(p,'hanui');}
/* [B273] 군 복무 중 수련·근무 일시 정지 공통 가드 — 군 복무(serving) 중에는 치과·한의 전 트랙의 수련·당직·시험·전환·개원 액션이 모두 차단되고 수련 개월수가 동결된다 */
var MIL_PAUSE_MSG='🪖 군 복무 중 — 수련·근무 일시 정지 (전역 후 재개)';
function isMilServing(p){return !!(p&&p.military&&p.military.status==='serving');}
function milBlock(what){return {ok:false,msg:'🪖 군 복무 중에는 '+what+' 수 없습니다 — 전역 후 재개'};}
function deptOf(id){return DEPT_MAP[id]||null;}
function hospitalOf(id){return HOSPITAL_MAP[id]||null;}
function deptsOf(track){return DEPTS_BY_TRACK[track]||[];}
function hospitalsOf(track){return HOSPITALS_BY_TRACK[track]||[];}
function deptName(id){var d=deptOf(id);return d?d.name:(id||'-');}
function hospName(id){var h=hospitalOf(id);return h?h.name:(id||'-');}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function pct(x){return Math.round(num(x)*100);}
function fmtMan(won){var a0=Math.round(num(won));var neg=a0<0;var a=Math.abs(a0);var out;if(a>=100000000){var e=Math.floor(a/100000000),m=Math.round((a-e*100000000)/10000);out=e+'억'+(m>0?' '+m.toLocaleString('ko-KR')+'만':'');}else if(a>=10000){out=Math.round(a/10000).toLocaleString('ko-KR')+'만';}else{out=a.toLocaleString('ko-KR')+'원';}return (neg?'-':'')+out;}
function stars(n){n=clamp(Math.round(num(n)),0,5);var s='';for(var i=0;i<5;i++)s+=(i<n?'★':'☆');return s;}
function feed(s,text,kind){try{if(!s.feed)s.feed=[];s.feed.unshift({clock:s.clock,text:text,kind:kind||'info'});if(s.feed.length>90)s.feed.length=90;}catch(eF){}}
function fee(s,amount){var S=SIM();var p=s.player;var amt=Math.round(num(amount));if(amt<=0)return 0;if(num(p.cash)<amt)return -1;try{if(S&&S.cashDelta){S.cashDelta(p,-amt);}else{p.cash-=amt;}}catch(eC){}return amt;}
function advance(s,mins){var S=SIM();try{if(S&&S.advanceMinutes)S.advanceMinutes(mins);else s.clock+=mins;}catch(eA){s.clock+=mins;}}

function trackOf(p){
  if(!p)return null;
  var jid=p.job&&p.job.id;
  if(jid==='dentist'&&hasLic(p,'dental'))return 'dental';
  if(jid==='hanui'&&hasLic(p,'hanui'))return 'hanui';
  if(p.dh&&p.dh.ui&&p.dh.ui.track&&hasLic(p,p.dh.ui.track))return p.dh.ui.track;
  if(hasLic(p,'dental'))return 'dental';
  if(hasLic(p,'hanui'))return 'hanui';
  return null;
}

function listDepts(track,filter){
  var all=deptsOf(track);
  if(!filter||filter==='all')return all.slice();
  if(filter==='hospital')return all.filter(function(d){return d.clinicViable===false;});
  if(filter==='clinic')return all.filter(function(d){return d.clinicViable!==false;});
  return all.filter(function(d){return d.group===filter;});
}
function listHospitals(track,tier){
  var all=hospitalsOf(track);
  if(!tier||tier==='all')return all.slice();
  return all.filter(function(h){return h.tier===tier;});
}

/* 모교(치과대학/한의과대학) 판정 — 졸업 학위 기록의 majorId('dental'/'oriental') 우선 */
var TRACK_MAJOR={dental:'dental',hanui:'oriental'};
function homeSchool(s,p,track){
  var e=(p&&p.edu)||{};
  var major=TRACK_MAJOR[track]||track;
  var degs=Array.isArray(e.degrees)?e.degrees:[];
  for(var i=degs.length-1;i>=0;i--){
    var d=degs[i];
    if(d&&(d.majorId===major||d.major===major))return {name:d.schoolName||'',tier:(d.tierId||d.schoolTier||d.tier||'')};
  }
  if(e.major===major&&(e.stage==='univ'||e.stage==='grad_m'||e.stage==='grad_p')){
    var nm='';try{var S=SIM();if(S&&S.schoolNameOf)nm=S.schoolNameOf(s,e.schoolTier||'A',0);}catch(e0){}
    return {name:nm,tier:e.schoolTier||'A'};
  }
  if(hasLic(p,track)&&e.schoolTier)return {name:'',tier:e.schoolTier};
  return null;
}
/* 자교 우대: 같은 수련병원 +0.34 · 같은 티어 타교 +0.10 · 하향 지원 +0.06 */
function schoolBonus(s,p,h){
  if(!h)return 0;
  var home=homeSchool(s,p,h.track); if(!home||!home.tier)return 0;
  if(home.name&&h.schoolName&&home.name===h.schoolName)return 0.34;
  if(home.tier===h.tier)return 0.10;
  if((TIER_RANK[h.tier]||0)<(TIER_RANK[home.tier]||0))return 0.06;
  return 0;
}
function schoolTag(s,p,h){
  var home=homeSchool(s,p,h.track); if(!home||!h)return '';
  if(home.name&&h.schoolName&&home.name===h.schoolName)return '자교';
  if(home.tier&&home.tier===h.tier)return '동일 티어';
  if((TIER_RANK[h.tier]||0)<(TIER_RANK[home.tier]||0))return '하향 지원';
  return '타교';
}
function homeHospital(s,p,track){
  var home=homeSchool(s,p,track);
  var arr=hospitalsOf(track);
  if(home&&home.name){for(var i=0;i<arr.length;i++)if(arr[i].schoolName===home.name)return arr[i].id;}
  if(home&&home.tier){for(var j=0;j<arr.length;j++)if(arr[j].tier===home.tier)return arr[j].id;}
  return arr[0]?arr[0].id:null;
}

/* ───────────────────────── 상태 초기화·구세이브 호환 ───────────────────────── */
function newBucket(){return {group:'all'};}
function ensureDh(s,p){
  if(!p)return null;
  if(!p.dh||typeof p.dh!=='object')p.dh={};
  var m=p.dh;
  if(!m.ui||typeof m.ui!=='object')m.ui={track:null,hospTier:'all',hospital:null};
  if(!m.ui.hospTier)m.ui.hospTier='all';
  if(!m.dental||typeof m.dental!=='object')m.dental=newBucket();
  if(!m.hanui||typeof m.hanui!=='object')m.hanui=newBucket();
  if(!m.dental.group)m.dental.group='all';
  if(!m.hanui.group)m.hanui.group='all';
  if(!m.ui.track&&hasAnyLic(p))m.ui.track=trackOf(p);
  syncLegacy(s,p,'dental');syncLegacy(s,p,'hanui');
  return m;
}
function bucketOf(s,p,track){
  var m=ensureDh(s,p); if(!m)return null;
  if(!m[track]||typeof m[track]!=='object')m[track]=newBucket();
  return m[track];
}
/* 기존 직업 사다리(치과의사 5랭크 / 한의사 구 4랭크)와 모듈 상태를 잇는 브리지 — 버킷이 비어 있을 때만 추론 */
function syncLegacy(s,p,track){
  if(!p||!hasLic(p,track))return;
  var m=p.dh; if(!m||!m[track])return;
  var b=m[track];
  /* 모듈 상태가 이미 있으면(모듈 파이프라인 진행 중) 기존 사다리 추론을 하지 않는다 */
  if(b.intern||b.residency||b.specialist||b.fellow||b.faculty)return;
  var jid=TRACK_JOB[track];
  if(!p.job||p.job.id!==jid)return;
  var idx=p.job.rankIdx||0;
  var since=(typeof p.job.since==='number'&&isFinite(p.job.since))?p.job.since:s.clock;
  var deptDefault=track==='dental'?'integrated_dent':'hanui_internal';
  if(track==='dental'){
    if(idx>=2){
      if(!b.specialist){var dp=deptOf((b.residency&&b.residency.deptId)||m.ui.dept||deptDefault)||DEPTS_BY_TRACK[track][0];b.specialist={deptId:dp.id,name:dp.name,boardAt:since,hospitalId:(b.residency&&b.residency.hospitalId)||homeHospital(s,p,track),legacy:true};}
      if(idx>=4)b.ownerSince=b.ownerSince||since;
    }else if(idx===1){
      if(!b.intern||!b.intern.done){b.intern={hospitalId:(b.intern&&b.intern.hospitalId)||homeHospital(s,p,track),startClock:(b.intern&&b.intern.startClock)||since,done:true,doneAt:since,eval:(b.intern&&b.intern.eval)||40};p.flags.medClinicalDone=true;p.flags.dhClinicalDone=track;}
      if(!b.residency)b.residency={deptId:(m.ui&&m.ui.dept)||deptDefault,hospitalId:b.intern.hospitalId,startClock:since,done:false,eval:b.intern.eval||40,nightShifts:0};
    }else if(idx===0){
      if(!b.intern)b.intern={hospitalId:(m.ui&&m.ui.hospital)||homeHospital(s,p,track),startClock:since,done:false,eval:0,nightShifts:0};
    }
  }else{
    /* 한의사 구 4랭크 사다리(B265 이전 세이브 전용): 0 수련의(한방인턴) → 1 전문의 → 2 한의원 원장 → 3 한방병원장
     * B265에서 한의사 직업 랭크를 치과의사와 같은 5랭크(0 인턴·1 레지던트·2 전문의·3 봉직의·4 개원의)로 정비했다.
     * 새 5랭크 파이프라인은 모듈 함수(applyIntern/applyResidency/boardExam…)가 b를 채우므로 이 지점에는 오지 않는다. */
    if(idx>=1){
      if(!b.intern||!b.intern.done){b.intern={hospitalId:(b.intern&&b.intern.hospitalId)||homeHospital(s,p,track),startClock:(b.intern&&b.intern.startClock)||since,done:true,doneAt:since,eval:(b.intern&&b.intern.eval)||40};p.flags.medClinicalDone=true;p.flags.dhClinicalDone=track;}
      if(!b.residency)b.residency={deptId:(m.ui&&m.ui.dept)||deptDefault,hospitalId:b.intern.hospitalId,startClock:since,done:true,doneAt:since,eval:b.intern.eval||40,nightShifts:0};
      if(!b.specialist){var dp2=deptOf((b.residency&&b.residency.deptId)||deptDefault)||DEPTS_BY_TRACK[track][0];b.specialist={deptId:dp2.id,name:dp2.name,boardAt:since,hospitalId:b.residency.hospitalId,legacy:true};}
      if(idx>=2)b.ownerSince=b.ownerSince||since;
    }else if(idx===0){
      if(!b.intern)b.intern={hospitalId:(m.ui&&m.ui.hospital)||homeHospital(s,p,track),startClock:since,done:false,eval:0,nightShifts:0};
    }
  }
}

/* ───────────────────────── 진행 상태 ───────────────────────── */
function monthsSince(s,startClock){return Math.max(0,Math.floor((num(s&&s.clock)-num(startClock))/MONTH));}
function gpLabel(track){return TRACK_NAMES[track]+' (일반)';}
function statusOf(s,p,track){
  track=track||trackOf(p);
  var out={track:track,code:'gp',label:gpLabel(track||'dental'),deptId:null,hospitalId:null,months:0,need:0,progress:0};
  if(!track||!hasLic(p,track))return out;
  var m=ensureDh(s,p), b=m[track];
  var jid=TRACK_JOB[track];
  if(b.faculty){
    var fr=FACULTY_RANKS[b.faculty.rankIdx]||FACULTY_RANKS[0];
    out.code='faculty';out.rankIdx=b.faculty.rankIdx||0;out.deptId=b.faculty.deptId;out.hospitalId=b.faculty.hospitalId;
    out.label=fr.name+' — '+deptName(b.faculty.deptId)+' · '+hospName(b.faculty.hospitalId);
    out.months=monthsSince(s,b.faculty.since);
    var nf=FACULTY_RANKS[(b.faculty.rankIdx||0)+1];
    out.need=nf?nf.monthsNeed:null;out.research=Math.round(b.faculty.research||0);out.papers=b.faculty.papers||0;
    out.progress=(nf&&nf.monthsNeed)?clamp(out.months/nf.monthsNeed*100,0,100):100;
    return out;
  }
  if(b.fellow){
    var fd=deptOf(b.fellow.deptId)||deptsOf(track)[0];
    out.deptId=b.fellow.deptId;out.hospitalId=b.fellow.hospitalId;
    out.months=monthsSince(s,b.fellow.startClock);out.need=fd.fellowMonths;out.research=Math.round(b.fellow.research||0);
    out.progress=clamp(out.months/Math.max(1,fd.fellowMonths)*100,0,100);
    if(!b.fellow.done){out.code='fellow';out.label='전임의(펠로우) — '+fd.name+' · '+hospName(b.fellow.hospitalId);return out;}
    if(!(b.leftFaculty||(p&&p.job&&p.job.id===jid&&(p.job.rankIdx||0)>=4))){
      out.code='fellowDone';out.label='전임의 수료 — '+fd.name+' · '+hospName(b.fellow.hospitalId)+' · 교수 임용 지원 가능';out.progress=100;return out;
    }
  }
  if(b.specialist){
    var j=p&&p.job&&p.job.id===jid?(p.job.rankIdx||0):0;
    var spd=deptOf(b.specialist.deptId)||deptsOf(track)[0];
    out.deptId=b.specialist.deptId;out.hospitalId=b.specialist.hospitalId;
    if(j>=4){out.code='owner';out.label=spd.name+' 개원의 (원장)';}
    else if(j>=3){out.code='staff';out.label=spd.name+' 봉직의·과장';}
    else{out.code='specialist';out.label=spd.name+' 전문의 ('+(track==='dental'?'페이닥터':'페이 한의사')+')';}
    out.boardAt=b.specialist.boardAt;out.progress=100;
    return out;
  }
  if(b.residency){
    var rd=deptOf(b.residency.deptId)||deptsOf(track)[0];
    out.deptId=b.residency.deptId;out.hospitalId=b.residency.hospitalId;
    out.months=monthsSince(s,b.residency.startClock);out.need=rd.residencyMonths;
    out.progress=clamp(out.months/Math.max(1,rd.residencyMonths)*100,0,100);
    if(b.residency.done){out.code='resDone';out.label='레지던트 수료 — '+rd.name+' ('+rd.residencyMonths+'개월) · 전문의 시험 대기';out.progress=100;}
    else{out.code='resident';out.label='레지던트 — '+rd.name+' · '+hospName(b.residency.hospitalId);}
    return out;
  }
  if(b.intern){
    out.hospitalId=b.intern.hospitalId;out.months=monthsSince(s,b.intern.startClock);out.need=INTERN_MONTHS;
    out.progress=clamp(out.months/INTERN_MONTHS*100,0,100);
    if(b.intern.done){out.code='internDone';out.label='인턴 수료 — '+hospName(b.intern.hospitalId)+' · 레지던트 지원 대기';out.progress=100;}
    else{out.code='intern';out.label='인턴 '+out.months+'/'+INTERN_MONTHS+'개월 — '+hospName(b.intern.hospitalId);}
    return out;
  }
  out.label=(track==='dental'?'치과의사':'한의사')+' (일반 — 전문의 미취득)';
  return out;
}
function stageIsTrain(st){return st.code==='intern'||st.code==='resident'||st.code==='fellow';}
function canEnterResidency(s,p,st){return st.code==='internDone';}
function canTrainStudy(st){return st.code==='intern'||st.code==='resident'||st.code==='resDone'||st.code==='fellow';}
function canBoard(st){return st.code==='resDone';}
function canFellow(st){return st.code==='specialist'||st.code==='staff';}
function canFacultyApply(st){return st.code==='fellowDone';}

/* ───────────────────────── 합격 확률 (결정적 경계: ≥0.95 자동합격 · ≤0.05 자동불합격) ───────────────────────── */
function rollChance(ch){if(ch>=0.95)return true;if(ch<=0.05)return false;return Math.random()<ch;}
function internChance(s,p,track,hospitalId){
  var h=hospitalOf(hospitalId); if(!h||h.track!==track)return 0;
  ensureDh(s,p);
  var score=num(p.stats.knowledge)+num(p.stats.health)*0.25+num(p.stats.charm)*0.15;
  var cut=num(h.internCut)||60;
  return r1(clamp(0.5+(score-cut)/70+schoolBonus(s,p,h),0.05,0.95));
}
function resChance(s,p,track,deptId,hospitalId){
  var dep=deptOf(deptId),h=hospitalOf(hospitalId);
  if(!dep||dep.track!==track||!h||h.track!==track)return 0;
  var m=ensureDh(s,p), b=m[track];
  var evalN=(b.intern&&b.intern.eval)?b.intern.eval:30;
  var score=num(p.stats.knowledge)+evalN*0.35+num(p.stats.health)*0.15+num(p.stats.charm)*0.10;
  var cut=dep.reqScore+(num(h.resCut)||0);
  var bonus=schoolBonus(s,p,h)+((b.intern&&b.intern.hospitalId===h.id)?0.18:0);
  return r1(clamp(0.5+(score-cut)/70+bonus,0.05,0.95));
}
function boardChance(s,p,track){
  track=track||trackOf(p);
  var b=bucketOf(s,p,track); if(!b||!b.residency||!b.residency.done)return 0;
  var dep=deptOf(b.residency.deptId)||deptsOf(track)[0];
  var ev=(b.residency.eval!=null?b.residency.eval:40);
  var prep=num(b.boardPrep);
  return r1(clamp(dep.boardPass+(num(p.stats.knowledge)-60)*0.004+(ev-50)*0.002+prep*0.006,0.15,0.95));
}
function fellowChance(s,p,track,hospitalId){
  var h=hospitalOf(hospitalId); if(!h||h.track!==track)return 0;
  var b=bucketOf(s,p,track);
  var sameH=(b.residency&&b.residency.hospitalId===h.id)?0.10:0;
  return r1(clamp(0.55+(num(p.stats.knowledge)-60)*0.004+(num(h.researchMult)-1)*0.15+sameH,0.2,0.95));
}
function facultyChance(s,p,track){
  var b=bucketOf(s,p,track); if(!b||!b.fellow)return 0;
  var h=hospitalOf(b.fellow.hospitalId)||hospitalsOf(track)[0];
  var dep=deptOf(b.fellow.deptId)||deptsOf(track)[0];
  return r1(clamp(0.50+num(b.fellow.research)*0.004+(num(p.stats.knowledge)-60)*0.004+(num(h.researchMult)-1)*0.20+(dep.popularity-3)*0.02,0.15,0.95));
}

/* ───────────────────────── 인턴 (12개월) ───────────────────────── */
function applyIntern(s,p,track,hospitalId){
  track=track||trackOf(p);
  if(!track||!hasLic(p,track))return {ok:false,msg:TRACK_NAMES[track||'dental']+' 면허('+TRACK_LIC[track||'dental']+')가 필요합니다'};
  var m=ensureDh(s,p), b=m[track], h=hospitalOf(hospitalId);
  if(!h||h.track!==track)return {ok:false,msg:track==='dental'?'수련치과병원을 선택하세요':'수련한방병원을 선택하세요'};
  if(b.specialist)return {ok:false,msg:'이미 전문의 — 인턴 지원 대상이 아닙니다'};
  if(b.intern&&!b.intern.done)return {ok:false,msg:'이미 인턴 수련 중입니다 ('+monthsSince(s,b.intern.startClock)+'/'+INTERN_MONTHS+'개월)'};
  if(b.intern&&b.intern.done)return {ok:false,msg:'이미 인턴을 수료했습니다 — 레지던트 지원을 이용하세요'};
  if(isMilServing(p))return milBlock('인턴 지원을 할');
  if(p.job&&p.job.id!==TRACK_JOB[track])return {ok:false,msg:'재직 중에는 인턴 지원을 할 수 없습니다 — 먼저 퇴사하세요'};
  if(p.prisonUntil&&p.prisonUntil>s.clock)return {ok:false,msg:'수감 중에는 지원할 수 없습니다'};
  if(p.edu&&p.edu.stage==='univ'&&!(p.edu.leave&&p.edu.leave.active))return {ok:false,msg:'재학 중에는 인턴 지원을 할 수 없습니다 (졸업 후)'};
  var ch=internChance(s,p,track,h.id);
  if(!rollChance(ch)){b.internFails=(b.internFails||0)+1;var fm='❌ 인턴 불합격 — '+h.name+' (합격 확률 '+pct(ch)+'% · 지식·건강·매력을 올려 재도전)';feed(s,fm,'warn');return {ok:false,msg:fm};}
  if(!p.job||p.job.id!==TRACK_JOB[track]){p.job={id:TRACK_JOB[track],rankIdx:0,months:0,perf:0,dept:null,since:s.clock};}
  else{p.job.rankIdx=0;p.job.months=0;p.job.perf=0;}
  b.intern={hospitalId:h.id,startClock:s.clock,done:false,eval:0,nightShifts:0};
  m.ui.track=track;m.ui.hospital=h.id;
  var msg='✅ 인턴 합격 — '+h.name+' ('+TIER_NAMES[h.tier]+' · '+schoolTag(s,p,h)+' · 12개월 수련 시작 · 인턴 월급 약 '+fmtMan(estInternPay(s,p,track,h))+'원)';
  feed(s,(track==='dental'?'🦷 ':'🌿 ')+msg,'good');
  return {ok:true,msg:msg,chance:ch};
}

/* ───────────────────────── 레지던트 (36개월) ───────────────────────── */
function applyResidency(s,p,track,deptId,hospitalId){
  track=track||trackOf(p);
  if(!track||!hasLic(p,track))return {ok:false,msg:TRACK_NAMES[track||'dental']+' 면허('+TRACK_LIC[track||'dental']+')가 필요합니다'};
  var m=ensureDh(s,p), b=m[track];
  if(b.specialist)return {ok:false,msg:'이미 전문의 — 레지던트 지원 대상이 아닙니다'};
  if(!(b.intern&&b.intern.done))return {ok:false,msg:'인턴 12개월을 수료한 뒤 레지던트에 지원할 수 있습니다'};
  if(b.residency&&!b.residency.done)return {ok:false,msg:'이미 레지던트 수련 중입니다 ('+deptName(b.residency.deptId)+' '+monthsSince(s,b.residency.startClock)+'/'+((deptOf(b.residency.deptId)||deptsOf(track)[0]).residencyMonths)+'개월)'};
  if(b.residency&&b.residency.done)return {ok:false,msg:'이미 레지던트를 수료했습니다 — 전문의 자격시험에 응시하세요'};
  var dep=deptOf(deptId);
  if(!dep||dep.track!==track)return {ok:false,msg:'전문과목을 선택하세요'};
  var h=hospitalOf(hospitalId||(b.intern&&b.intern.hospitalId)||m.ui.hospital);
  if(!h||h.track!==track)return {ok:false,msg:track==='dental'?'수련치과병원을 선택하세요':'수련한방병원을 선택하세요'};
  if(isMilServing(p))return milBlock('레지던트 지원을 할');
  if(p.job&&p.job.id!==TRACK_JOB[track])return {ok:false,msg:'재직 중에는 레지던트 지원을 할 수 없습니다 — 먼저 퇴사하세요'};
  if(num(p.stats.knowledge)<dep.reqKnowledge)return {ok:false,msg:'지식 요건 미달 — '+dep.name+' 최소 지식 '+dep.reqKnowledge+' (현재 '+Math.floor(num(p.stats.knowledge))+')'};
  var ch=resChance(s,p,track,dep.id,h.id);
  if(!rollChance(ch)){b.resFails=(b.resFails||0)+1;var rr='❌ '+dep.name+' 레지던트 불합격 — '+h.name+' (합격 확률 '+pct(ch)+'% · 인기과 경쟁·지식 컷 확인)';feed(s,rr,'warn');return {ok:false,msg:rr};}
  if(!p.job||p.job.id!==TRACK_JOB[track]){p.job={id:TRACK_JOB[track],rankIdx:1,months:0,perf:0,dept:null,since:s.clock};}
  else{p.job.rankIdx=1;p.job.months=0;p.job.perf=0;}
  b.residency={deptId:dep.id,hospitalId:h.id,startClock:s.clock,done:false,eval:(b.intern.eval||0),nightShifts:0};
  b.boardPrep=num(b.boardPrep);
  m.ui.track=track;m.ui.dept=dep.id;m.ui.hospital=h.id;
  var msg='🎓 레지던트 합격 — '+dep.name+' · '+h.name+' ('+dep.residencyMonths+'개월 · '+dep.yearsNote+' · 경쟁도 '+stars(dep.popularity)+' · 자격 '+schoolTag(s,p,h)+(b.intern.hospitalId===h.id?'·자병원':'')+')';
  feed(s,(track==='dental'?'🦷 ':'🌿 ')+msg,'good');
  return {ok:true,msg:msg,chance:ch};
}

/* ───────────────────────── 전문의 자격시험 (응시료·재수 1년) ───────────────────────── */
function boardExam(s,p,track){
  track=track||trackOf(p);
  if(!track||!hasLic(p,track))return {ok:false,msg:'면허가 필요합니다'};
  var m=ensureDh(s,p), b=m[track];
  if(isMilServing(p))return milBlock('전문의 시험에 응시할');
  if(!b.residency||!b.residency.done)return {ok:false,msg:'레지던트 수련을 수료한 뒤 전문의 시험에 응시할 수 있습니다'};
  if(b.specialist)return {ok:false,msg:'이미 전문의 자격을 취득했습니다'};
  if(b.boardFailUntil&&s.clock<b.boardFailUntil){
    var left=Math.max(0,Math.ceil((b.boardFailUntil-s.clock)/DAY));
    return {ok:false,msg:'전문의 시험 불합격 — 내년 재응시 가능 (D-'+left+'일 남음)'};
  }
  var dep=deptOf(b.residency.deptId)||deptsOf(track)[0];
  var paid=fee(s,BOARD_FEE);
  if(paid<0)return {ok:false,msg:'응시료 '+fmtMan(BOARD_FEE)+'원이 부족합니다 (현금 부족)'};
  p.lifetime&&(p.lifetime.spent=(p.lifetime.spent||0)+BOARD_FEE);
  var ch=boardChance(s,p,track);
  if(!rollChance(ch)){
    b.boardFails=(b.boardFails||0)+1;
    b.boardFailUntil=s.clock+YEAR;
    var fm='❌ '+dep.name+' 전문의 시험 불합격 — 내년 재응시 (합격 예상 '+pct(ch)+'% · 수련·당직으로 준비도·지식을 올리세요 · 응시료 '+fmtMan(BOARD_FEE)+'원)';
    feed(s,fm,'warn');
    return {ok:false,msg:fm,chance:ch};
  }
  b.specialist={deptId:dep.id,name:dep.name,boardAt:s.clock,hospitalId:b.residency.hospitalId,score:pct(ch)};
  b.boardFailUntil=0;b.boardPrep=0;
  if(p.job&&p.job.id===TRACK_JOB[track]){p.job.rankIdx=2;p.job.months=0;p.job.perf=0;}
  try{var S=SIM();if(S&&S.addStat){S.addStat(p,'knowledge',2);}}catch(eK){}
  var msg='🏅 '+(track==='dental'?'치과의사':'한의사')+' 전문의 자격 취득 — '+dep.name+' 전문의 (보건복지부 인정 '+(track==='dental'?'11':'8')+'개 전문과목) · 봉직의 '+fmtMan(dep.staffSalary)+'원 · 개원 수익 ×'+dep.clinicYield+' · 닥터론 한도 2억 개방';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}

/* ───────────────────────── 수련 중 활동: 당직·수련 집중 ───────────────────────── */
function nightDuty(s,p,track){
  track=track||trackOf(p);
  var m=ensureDh(s,p), st=statusOf(s,p,track), b=m[track];
  if(isMilServing(p))return milBlock('당직을 설');
  if(st.code!=='intern'&&st.code!=='resident')return {ok:false,msg:'인턴·레지던트 수련 중에만 당직을 설 수 있습니다'};
  if(b.lastNightDutyAt&&s.clock-b.lastNightDutyAt<12*60)return {ok:false,msg:'당직은 12시간에 한 번만 설 수 있습니다'};
  advance(s,480);
  b.lastNightDutyAt=s.clock;
  var h=hospitalOf(st.hospitalId)||hospitalsOf(track)[0];
  var gain=(st.code==='resident'?4:3);
  if(st.code==='resident'&&b.residency){b.residency.eval=clamp(num(b.residency.eval)+gain,0,100);b.residency.nightShifts=(b.residency.nightShifts||0)+1;}
  else if(b.intern){b.intern.eval=clamp(num(b.intern.eval)+gain,0,100);b.intern.nightShifts=(b.intern.nightShifts||0)+1;}
  try{p.needs.stress=clamp(num(p.needs.stress)+8,0,100);}catch(eS){}
  try{var S=SIM();if(S&&S.addStat){S.addStat(p,'knowledge',0.03);}}catch(eK){}
  try{var S2=SIM();if(S2&&S2.cashDelta){S2.cashDelta(p,NIGHT_DUTY_PAY);p.lifetime&&(p.lifetime.earned=(p.lifetime.earned||0)+NIGHT_DUTY_PAY);}}catch(eC){}
  var msg='🌙 당직 근무 — '+h.name+' ('+hospName(st.hospitalId)+' · 당직 강도 '+stars(h.nightDuty)+') · 당직비 '+fmtMan(NIGHT_DUTY_PAY)+'원 · 스트레스 +8 · 수련 평가 +'+gain;
  feed(s,msg,'info');
  return {ok:true,msg:msg};
}
function trainStudy(s,p,track){
  track=track||trackOf(p);
  var m=ensureDh(s,p), st=statusOf(s,p,track), b=m[track];
  if(isMilServing(p))return milBlock('수련 집중을 할');
  if(!canTrainStudy(st))return {ok:false,msg:'수련·전문의 시험 준비 단계에서만 수련 집중이 가능합니다'};
  if(b.lastTrainAt&&s.clock-b.lastTrainAt<6*60)return {ok:false,msg:'수련 집중은 6시간에 한 번만 가능합니다'};
  advance(s,240);
  b.lastTrainAt=s.clock;
  try{p.needs.stress=clamp(num(p.needs.stress)+4,0,100);}catch(eS){}
  try{var S=SIM();if(S&&S.addStat){S.addStat(p,'knowledge',0.12);}}catch(eK){}
  if(b.residency&&!b.residency.done)b.residency.eval=clamp(num(b.residency.eval)+1,0,100);
  b.boardPrep=clamp(num(b.boardPrep)+5,0,100);
  var msg='📚 수련 집중 4시간 — 지식 +0.12 · 전문의 시험 준비도 '+Math.round(num(b.boardPrep))+'% · 스트레스 +4';
  feed(s,msg,'info');
  return {ok:true,msg:msg};
}

/* ───────────────────────── 전문의 이후 ① 봉직의·개원의 / ② 전임의→교수 ───────────────────────── */
function toStaff(s,p,track){
  track=track||trackOf(p);
  var m=ensureDh(s,p), st=statusOf(s,p,track), b=m[track];
  if(isMilServing(p))return milBlock('봉직의로 전환할');
  if(!b.specialist)return {ok:false,msg:'전문의 자격 취득 후 봉직의로 전환할 수 있습니다'};
  if(b.faculty)return {ok:false,msg:'교수직 재직 중입니다 — 교수직 사임 후 봉직의로 전환하세요'};
  if(b.fellow&&!b.fellow.done)return {ok:false,msg:'전임의(펠로우) 수련 중에는 봉직의로 전환할 수 없습니다'};
  if(!p.job||p.job.id!==TRACK_JOB[track])return {ok:false,msg:(track==='dental'?'치과의사':'한의사')+'로 재직 중일 때 전환할 수 있습니다'};
  if(p.job.rankIdx===3)return {ok:false,msg:'이미 봉직의·과장입니다'};
  if(p.job.rankIdx>=4)return {ok:false,msg:'이미 개원의입니다'};
  p.job.rankIdx=3;p.job.months=0;p.job.perf=0;
  var dep=deptOf(b.specialist.deptId)||deptsOf(track)[0];
  var msg='🩺 봉직의·과장 전환 — '+dep.name+' 봉직의 (기본 월 '+fmtMan(dep.staffSalary*1.15)+'원 · '+(track==='dental'?'치과병원':'한방병원')+' 봉직)';
  feed(s,msg,'good');
  return {ok:true,msg:msg};
}
function openClinic(s,p,track){
  track=track||trackOf(p);
  var m=ensureDh(s,p), st=statusOf(s,p,track), b=m[track];
  if(isMilServing(p))return milBlock('개원의로 전환할');
  if(!b.specialist)return {ok:false,msg:'전문의 자격 취득 후 개원의로 전환할 수 있습니다 (일반은 별도 개원)'};
  if(b.fellow&&!b.fellow.done)return {ok:false,msg:'전임의 수련 중에는 개원할 수 없습니다 — 수료 후 선택하세요'};
  if(p.job&&p.job.id!==TRACK_JOB[track])return {ok:false,msg:(track==='dental'?'치과의사':'한의사')+'로 재직 중일 때 전환할 수 있습니다'};
  if(b.faculty){b.leftFaculty={hospitalId:b.faculty.hospitalId,deptId:b.faculty.deptId,rankIdx:b.faculty.rankIdx,at:s.clock};b.faculty=null;}
  if(!p.job)p.job={id:TRACK_JOB[track],rankIdx:4,months:0,perf:0,dept:null,since:s.clock};
  else{p.job.rankIdx=4;p.job.months=0;p.job.perf=0;}
  b.ownerSince=s.clock;
  var dep=deptOf(b.specialist.deptId)||deptsOf(track)[0];
  var bizLabel=track==='dental'?'치과의원':'한의원';
  var msg='🏥 개원의 전환 — '+dep.name+' '+dep.clinicName+' (개원 수익 ×'+dep.clinicYield+' · 개원 비용 ×'+dep.clinicCost+' · 개원비 '+fmtMan(dep.clinicSetup)+' · 개원 예상 월 순익 '+(dep.clinicNet>=0?'+':'-')+fmtMan(Math.abs(dep.clinicNet))+'원 · 닥터론 한도 최대 5억 개방 · [사업/금융 → 새 사업 → 의료]에서 '+bizLabel+' 개업)';
  if(dep.clinicViable===false){msg='⚠️ 병원 봉직 권장 과목 — '+dep.name+' 동네 '+bizLabel+'은 적자 구조입니다 (표준 예상 월 '+fmtMan(dep.clinicNet)+'원 · 마진 '+dep.clinicMargin+'%) · 권장: '+(dep.altTrack||'대학·병원 봉직')+' · '+msg;feed(s,msg,'warn');return {ok:true,msg:msg,warn:true};}
  feed(s,msg,'good');
  return {ok:true,msg:msg};
}
function applyFellow(s,p,track,hospitalId){
  track=track||trackOf(p);
  var m=ensureDh(s,p), st=statusOf(s,p,track), b=m[track], h=hospitalOf(hospitalId);
  if(isMilServing(p))return milBlock('전임의(펠로우)에 지원할');
  if(!b.specialist)return {ok:false,msg:'전문의 자격 취득 후 전임의(펠로우)에 지원할 수 있습니다'};
  if(b.faculty)return {ok:false,msg:'이미 교수로 재직 중입니다'};
  if(b.fellow&&!b.fellow.done)return {ok:false,msg:'이미 전임의 수련 중입니다'};
  if(b.fellow&&b.fellow.done)return {ok:false,msg:'전임의를 수료했습니다 — 교수 임용에 지원하세요'};
  if(!p.job||p.job.id!==TRACK_JOB[track]||p.job.rankIdx<2||p.job.rankIdx>=4)return {ok:false,msg:'전문의(페이닥터·봉직의)로 재직 중일 때 전임의에 지원할 수 있습니다'};
  if(!h||h.track!==track)return {ok:false,msg:'전임의 수련병원을 선택하세요'};
  var dep=deptOf(b.specialist.deptId)||deptsOf(track)[0];
  var ch=fellowChance(s,p,track,h.id);
  if(!rollChance(ch)){var ff='❌ 전임의 불합격 — '+h.name+' '+dep.name+' (합격 확률 '+pct(ch)+'% · 지식·연구 인프라 확인)';feed(s,ff,'warn');return {ok:false,msg:ff};}
  b.fellow={hospitalId:h.id,deptId:dep.id,startClock:s.clock,done:false,research:0,papers:0,nightShifts:0};
  m.ui.hospital=h.id;
  var msg='🔬 전임의(펠로우) 합격 — '+h.name+' '+dep.name+' ('+dep.fellowMonths+'개월 · 세부전문 수련 · 월급 약 '+fmtMan(Math.round(dep.staffSalary*0.40*h.payMult))+'원 · 논문·임상연구로 교수 임용 가점)';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}
function applyFaculty(s,p,track){
  track=track||trackOf(p);
  var m=ensureDh(s,p), b=m[track];
  if(isMilServing(p))return milBlock('대학 교수 임용에 지원할');
  if(b.faculty)return {ok:false,msg:'이미 교수로 재직 중입니다'};
  if(!b.specialist)return {ok:false,msg:'전문의 자격이 필요합니다'};
  if(!b.fellow||!b.fellow.done)return {ok:false,msg:'전임의(펠로우) 수료 후 교수 임용에 지원할 수 있습니다'};
  if(!p.job||p.job.id!==TRACK_JOB[track])return {ok:false,msg:(track==='dental'?'치과의사':'한의사')+'로 재직 중일 때 지원할 수 있습니다'};
  var h=hospitalOf(b.fellow.hospitalId)||hospitalsOf(track)[0];
  var dep=deptOf(b.fellow.deptId)||deptsOf(track)[0];
  var ch=facultyChance(s,p,track);
  if(!rollChance(ch)){b.facultyFails=(b.facultyFails||0)+1;var ff='❌ 대학 교수 임용 불합격 — '+h.name+' '+dep.name+' (합격 확률 '+pct(ch)+'% · 논문·연구실적을 늘려 재지원)';feed(s,ff,'warn');return {ok:false,msg:ff,chance:ch};}
  b.faculty={hospitalId:h.id,deptId:dep.id,rankIdx:0,since:s.clock,research:num(b.fellow.research),papers:num(b.fellow.papers)};
  var fr=FACULTY_RANKS[0];
  var msg='👨‍🏫 대학 교수 임용 — '+h.name+' '+dep.name+' '+fr.name+' (연봉 '+fmtMan(Math.round(fr.salary*h.payMult))+'원 · 논문·임상연구로 조교수→부교수→교수→진료과장→병원장 승진)';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}
function research(s,p,track){
  track=track||trackOf(p);
  var b=bucketOf(s,p,track);
  if(isMilServing(p))return milBlock('논문·임상연구를 진행할');
  var holder=null;
  if(b.faculty)holder=b.faculty; else if(b.fellow&&!b.fellow.done)holder=b.fellow;
  if(!holder)return {ok:false,msg:'전임의·교수 재직 중에만 논문·임상연구를 진행할 수 있습니다'};
  if(b.lastResearchAt&&s.clock-b.lastResearchAt<12*60)return {ok:false,msg:'논문·임상연구는 12시간에 한 번만 진행할 수 있습니다'};
  advance(s,240);
  b.lastResearchAt=s.clock;
  try{p.needs.stress=clamp(num(p.needs.stress)+5,0,100);}catch(eS){}
  try{var S=SIM();if(S&&S.addStat){S.addStat(p,'knowledge',0.08);}}catch(eK){}
  var gain=6+Math.round(num(p.stats.knowledge)*0.04);
  holder.research=clamp(num(holder.research)+gain,0,999);
  holder.researchCount=(holder.researchCount||0)+1;
  var msg='🔬 논문·임상연구 4시간 — 연구실적 +'+gain+' (누적 '+Math.round(holder.research)+') · 지식 +0.08 · 스트레스 +5';
  if(holder.researchCount%4===0){holder.papers=(holder.papers||0)+1;msg+=' · 📄 SCI 논문 게재 ('+(holder.papers)+'편)';}
  feed(s,msg,'info');
  return {ok:true,msg:msg};
}
function promoteFaculty(s,p,track){
  track=track||trackOf(p);
  var b=bucketOf(s,p,track);
  if(isMilServing(p))return milBlock('교수 승진 심사를 받을');
  if(!b.faculty)return {ok:false,msg:'대학 교수로 재직 중일 때 승진 심사를 받을 수 있습니다'};
  var r=b.faculty.rankIdx||0;
  if(r>=FACULTY_RANKS.length-1)return {ok:false,msg:'이미 병원장 — 최고 보직입니다'};
  if(b.facPromoteFailUntil&&s.clock<b.facPromoteFailUntil){return {ok:false,msg:'승진 심사 재신청 대기 (D-'+Math.max(0,Math.ceil((b.facPromoteFailUntil-s.clock)/DAY))+'일)'};}
  var nx=FACULTY_RANKS[r+1];
  var months=monthsSince(s,b.faculty.since);
  if(months<nx.monthsNeed)return {ok:false,msg:nx.name+' 승진 심사 — 재직 기간 부족 ('+months+'/'+nx.monthsNeed+'개월)'};
  if(num(b.faculty.research)<nx.researchNeed)return {ok:false,msg:nx.name+' 승진 심사 — 연구실적 부족 ('+Math.round(num(b.faculty.research))+'/'+nx.researchNeed+' · 논문·임상연구 필요)'};
  var h=hospitalOf(b.faculty.hospitalId)||hospitalsOf(track)[0];
  var ch=r1(clamp(0.55+(num(b.faculty.research)-nx.researchNeed)*0.005+(num(p.stats.knowledge)-60)*0.003+(num(h.researchMult)-1)*0.15,0.2,0.95));
  if(!rollChance(ch)){b.facPromoteFailUntil=s.clock+6*MONTH;var fm='❌ '+nx.name+' 승진 심사 불합격 (합격 확률 '+pct(ch)+'%) — 6개월 후 재신청 · 연구실적 보강';feed(s,fm,'warn');return {ok:false,msg:fm};}
  b.faculty.rankIdx=r+1;b.faculty.since=s.clock;b.facPromoteFailUntil=0;
  var msg='🎉 '+nx.name+' 승진 — '+h.name+' '+deptName(b.faculty.deptId)+' (연봉 '+fmtMan(Math.round(nx.salary*h.payMult))+'원 · '+nx.desc+')';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}
function leaveFaculty(s,p,track){
  track=track||trackOf(p);
  var b=bucketOf(s,p,track);
  if(isMilServing(p))return milBlock('교수직 사임을 할');
  if(!b.faculty)return {ok:false,msg:'대학 교수로 재직 중이 아닙니다'};
  b.leftFaculty={hospitalId:b.faculty.hospitalId,deptId:b.faculty.deptId,rankIdx:b.faculty.rankIdx,at:s.clock};
  b.faculty=null;
  var msg='🚪 교수직 사임 — 봉직의·개원의 자유 진로 선택 가능 (전문의 자격 유지)';
  feed(s,msg,'info');
  return {ok:true,msg:msg};
}

/* [B273] 군 복무(군 휴직) 중 수련 개월수 동결 — 복무 기간만큼 진행 시각(startClock·since)을 뒤로 밀어 개월수·승진 재직기간을 멈춘다 */
function milHasActiveTrain(b){return !!((b.intern&&!b.intern.done)||(b.residency&&!b.residency.done)||(b.fellow&&!b.fellow.done)||b.faculty);}
function milShiftActive(b,ms){
  if(!b||!(ms>0))return;
  if(b.intern&&!b.intern.done&&typeof b.intern.startClock==='number')b.intern.startClock+=ms;
  if(b.residency&&!b.residency.done&&typeof b.residency.startClock==='number')b.residency.startClock+=ms;
  if(b.fellow&&!b.fellow.done&&typeof b.fellow.startClock==='number')b.fellow.startClock+=ms;
  if(b.faculty&&typeof b.faculty.since==='number')b.faculty.since+=ms;
}
/* ───────────────────────── 일일 틱 (수료 판정·전공의 스트레스·당직) ───────────────────────── */
function dailyTick(s,d){
  var p=s&&s.player;if(!p)return;
  if(!hasAnyLic(p))return;
  if(!p.flags)p.flags={};
  var m=ensureDh(s,p);
  var milNow=isMilServing(p);
  ['dental','hanui'].forEach(function(track){
    if(!hasLic(p,track))return;
    var b=m[track]; if(!b)return;
    /* [B273] 군 복무 중에는 수련·근무 일시 정지(군 휴직) — 개월수·재직기간 동결, 수료 판정·스트레스·야간 당직 알림 스킵. 전역 후 이어서 재개 */
    if(milNow){
      if(!milHasActiveTrain(b))return;
      if(!b.milPause){b.milPause={last:s.clock};var milStart=(p.military&&typeof p.military.startClock==='number')?p.military.startClock:s.clock;var milD0=Math.max(0,num(s.clock)-num(milStart));if(milD0>0)milShiftActive(b,milD0);}
      else{var milD1=Math.max(0,num(s.clock)-num(b.milPause.last));b.milPause.last=s.clock;if(milD1>0)milShiftActive(b,milD1);}
      return;
    }
    if(b.milPause){
      var milD2=Math.max(0,num(s.clock)-num(b.milPause.last));delete b.milPause;
      if(milD2>0)milShiftActive(b,milD2);
      feed(s,'🪖 '+(track==='dental'?'치과의사':'한의사')+' 군 복무 종료 — 군 휴직 해제, 수련·근무 재개 (복무 기간만큼 수련 개월수를 일시 정지하고 이어서 진행합니다)','good');
    }
    /* 인턴 12개월 수료 → medClinicalDone(군의관·공보의 대위) + dhClinicalDone */
    if(b.intern&&!b.intern.done&&(s.clock-b.intern.startClock)>=INTERN_MONTHS*MONTH){
      b.intern.done=true;b.intern.doneAt=s.clock;p.flags.medClinicalDone=true;p.flags.dhClinicalDone=track;
      feed(s,'🎖️ 인턴 수료 — '+hospName(b.intern.hospitalId)+' 12개월 임상수련 완료 · 군의관·공보의 대위 임관 자격(medClinicalDone) 충족 · 레지던트 지원 가능','good');
    }
    /* 레지던트 36개월 수료 */
    if(b.residency&&!b.residency.done){
      var rd=deptOf(b.residency.deptId)||deptsOf(track)[0];
      if((s.clock-b.residency.startClock)>=rd.residencyMonths*MONTH){
        b.residency.done=true;b.residency.doneAt=s.clock;
        feed(s,'🎓 레지던트 수료 — '+rd.name+' '+rd.residencyMonths+'개월 수련 완료 · 전문의 자격시험 응시 가능 (응시료 '+fmtMan(BOARD_FEE)+'원)','good');
      }
    }
    /* 전임의 12/24개월 수료 */
    if(b.fellow&&!b.fellow.done){
      var fd=deptOf(b.fellow.deptId)||deptsOf(track)[0];
      if((s.clock-b.fellow.startClock)>=fd.fellowMonths*MONTH){
        b.fellow.done=true;b.fellow.doneAt=s.clock;p.flags.dhFellowDone=track;
        b.fellow.research=num(b.fellow.research)+10;
        feed(s,'🔬 전임의(펠로우) 수료 — '+fd.name+' 세부전문 수련 · 연구실적 +10 · 대학 교수 임용 지원 가능','good');
      }
    }
    /* 수련 중 스트레스·당직 부담 */
    var monthly=0;
    if(b.intern&&!b.intern.done){var hi=hospitalOf(b.intern.hospitalId)||hospitalsOf(track)[0];monthly=2.8+num(hi.nightDuty)*0.8;}
    else if(b.residency&&!b.residency.done){var hr=hospitalOf(b.residency.hospitalId)||hospitalsOf(track)[0];monthly=2.8+num(hr.nightDuty)*0.8;}
    else if(b.fellow&&!b.fellow.done){monthly=3.2;}
    if(monthly>0){
      try{p.needs.stress=clamp(num(p.needs.stress)+monthly/30.44,0,100);}catch(eSt){}
      if(Math.random()<0.03){
        var hn=(b.intern&&hospitalOf(b.intern.hospitalId))||(b.residency&&hospitalOf(b.residency.hospitalId))||null;
        feed(s,'🌙 야간 당직 — '+(hn?hn.name:'수련병원')+' 응급·병동 호출 (스트레스 누적 · 당직 서기로 수련 평가를 올릴 수 있습니다)','warn');
      }
    }
  });
}

/* ───────────────────────── 경제 연동 훅 ───────────────────────── */
function estInternPay(s,p,track,h){h=h||hospitalsOf(track)[0];if(!h)return 0;return Math.round(num(INTERN_PAY[track]||3800000)*num(h.payMult)+num(h.regionSubsidy||0));}
function jobTrack(p){
  var jid=p&&p.job&&p.job.id;
  if(jid==='dentist'&&hasLic(p,'dental'))return 'dental';
  if(jid==='hanui'&&hasLic(p,'hanui'))return 'hanui';
  return null;
}
function payBase(s,rk){
  var p=s&&s.player;if(!p)return null;
  var track=jobTrack(p);
  if(!track)return null;
  /* [B273] 군 복무 중에는 치과의사·한의사 직업이 군 휴직(무급) — 민간 월급(인턴·레지던트·전임의·교수·봉직·개원 정산) 0원, 군인(군의관·공보의) 월급은 engine-sim serving 블록에서만 1회 지급 */
  if(isMilServing(p))return 0;
  var m=ensureDh(s,p), b=m[track];
  if(!b)return null;
  var idx=p.job.rankIdx||0;
  if(b.faculty){
    var fr=FACULTY_RANKS[b.faculty.rankIdx]||FACULTY_RANKS[0];
    var fh=hospitalOf(b.faculty.hospitalId)||hospitalsOf(track)[0];
    return Math.round(fr.salary*num(fh.payMult)+num(fh.regionSubsidy||0));
  }
  if(b.fellow&&!b.fellow.done){
    var fd=deptOf(b.fellow.deptId)||deptsOf(track)[0];var fh2=hospitalOf(b.fellow.hospitalId)||hospitalsOf(track)[0];
    return Math.round(fd.staffSalary*0.40*num(fh2.payMult)+num(fh2.regionSubsidy||0));
  }
  if(idx>=2&&b.specialist){
    var sd=deptOf(b.specialist.deptId)||deptsOf(track)[0];
    var sh=hospitalOf(b.specialist.hospitalId)||hospitalsOf(track)[0];
    var mult=(idx>=4?1.20:(idx>=3?1.15:1.00));
    return Math.round(sd.staffSalary*mult+num(sh.regionSubsidy||0));
  }
  if(idx===1&&b.residency){
    var rd=deptOf(b.residency.deptId)||deptsOf(track)[0];var rh=hospitalOf(b.residency.hospitalId)||hospitalsOf(track)[0];
    var base=Math.round(rd.traineePay*num(rh.payMult))+num(rh.regionSubsidy||0);
    return Math.max(3200000,base);
  }
  if(idx===0){
    var h=b.intern&&hospitalOf(b.intern.hospitalId)||hospitalOf(m.ui&&m.ui.hospital)||hospitalsOf(track)[0];
    if(!h)return null;
    return Math.round(num(INTERN_PAY[track]||3800000)*num(h.payMult)+num(h.regionSubsidy||0));
  }
  return null;
}
function monthsNeedFor(s,job){
  var p=s&&s.player;if(!p||!job)return undefined;
  var track=job.id==='dentist'?'dental':(job.id==='hanui'?'hanui':null);
  if(!track||!hasLic(p,track))return undefined;
  var m=ensureDh(s,p);var b=m[track];var idx=job.rankIdx||0;
  if(idx===0)return (b.intern&&b.intern.done)?null:INTERN_MONTHS;
  if(idx===1){if(!b.residency)return null;if(b.residency.done)return null;return (deptOf(b.residency.deptId)||deptsOf(track)[0]).residencyMonths;}
  return null;
}
function blockAutoPromote(s){var p=s&&s.player;return !!(p&&p.job&&(p.job.id==='dentist'||p.job.id==='hanui')&&p.dh);}
function startRankFor(p){
  var m=p&&p.dh;if(!m)return null;
  var track=jobTrack(p);if(!track)return null;
  var b=m[track]||{};
  if(b.faculty)return 2;
  if(b.fellow&&!b.fellow.done)return 2;
  if(b.specialist)return 2;
  if(b.residency)return 1;
  if(b.intern)return 0;
  return null;
}
function facultyEligible(s){
  var p=s&&s.player;var m=p&&p.dh;if(!m)return false;
  var track=jobTrack(p);if(!track)return false;
  var b=m[track]||{};
  return !!(b.specialist&&b.fellow&&b.fellow.done);
}
function clinicYieldMult(s){
  var p=s&&s.player;if(!p||!hasAnyLic(p))return 1;
  var track=(p.job&&p.job.id==='dentist'&&hasLic(p,'dental'))?'dental':((p.job&&p.job.id==='hanui'&&hasLic(p,'hanui'))?'hanui':trackOf(p));
  if(!track)return 1;
  var b=bucketOf(s,p,track);
  if(b&&b.specialist){var d=deptOf(b.specialist.deptId);if(d)return d.clinicYield;}
  return GP_CLINIC[track].yield;
}
function clinicCostMult(s){
  var p=s&&s.player;if(!p||!hasAnyLic(p))return 1;
  var track=(p.job&&p.job.id==='dentist'&&hasLic(p,'dental'))?'dental':((p.job&&p.job.id==='hanui'&&hasLic(p,'hanui'))?'hanui':trackOf(p));
  if(!track)return 1;
  var b=bucketOf(s,p,track);
  if(b&&b.specialist){var d=deptOf(b.specialist.deptId);if(d)return d.clinicCost;}
  return GP_CLINIC[track].cost;
}
function hasClinicBiz(p){
  var arr=(p&&p.businesses)||[];
  for(var i=0;i<arr.length;i++){var b=arr[i];if(b&&!b.seized&&(b.typeId==='clinic'||b.typeId==='hanui_clinic'||b.typeId==='hanui_hosp'))return true;}
  return false;
}
/* 닥터론 한도: 일반·전공의 1억 → 전문의 2억 → 개원의 최대 5억 */
function loanTier(s){
  var p=s&&s.player;if(!p||!hasAnyLic(p))return null;
  var track=jobTrack(p)||trackOf(p);
  var b=bucketOf(s,p,track);
  var j=p.job&&p.job.id===TRACK_JOB[track]?(p.job.rankIdx||0):0;
  var isOwner=(p.job&&p.job.id===TRACK_JOB[track]&&j>=4)||hasClinicBiz(p);
  var isSpec=!!(b&&b.specialist);
  if(isOwner&&isSpec)return {tier:'owner',max:500000000,label:'개원의 최대 5억',track:track};
  if(isSpec)return {tier:'specialist',max:200000000,label:'전문의 최대 2억',track:track};
  return {tier:'gp',max:100000000,label:(track==='dental'?'일반 치과의사·전공의 최대 1억':'일반 한의사·전공의 최대 1억'),track:track};
}

/* ───────────────────────── UI (#dh-spec-card 내부) ───────────────────────── */
function selectedHospital(s,p,track){
  var m=ensureDh(s,p);
  if(m.ui.hospital&&hospitalOf(m.ui.hospital)&&hospitalOf(m.ui.hospital).track===track)return m.ui.hospital;
  var b=m[track]||{};
  if(b.intern&&b.intern.hospitalId&&hospitalOf(b.intern.hospitalId))return b.intern.hospitalId;
  if(b.residency&&b.residency.hospitalId&&hospitalOf(b.residency.hospitalId))return b.residency.hospitalId;
  return homeHospital(s,p,track);
}
function cardSummary(s,p){
  var _t=cardSummaryBase(s,p);
  return (_t&&isMilServing(p))?('🪖 군 복무 중 · '+_t):_t;
}
function cardSummaryBase(s,p){
  if(!hasAnyLic(p))return '';
  var s0=s||state();
  if(!s0)return '';
  var track=trackOf(p);
  var st=statusOf(s0,p,track);
  if(st.code==='gp'){var home=homeSchool(s0,p,track);return gpLabel(track)+(home&&home.name?' · 자교 '+home.name:'');}
  if(st.code==='intern')return '인턴 '+st.months+'/'+st.need+'개월 · '+hospName(st.hospitalId);
  if(st.code==='internDone')return '인턴 수료 · 레지던트 지원 대기';
  if(st.code==='resident')return '레지던트 '+deptName(st.deptId)+' '+st.months+'/'+st.need+'개월';
  if(st.code==='resDone')return '레지던트 수료 · '+deptName(st.deptId)+' · 시험 대기';
  if(st.code==='fellow')return '전임의 '+deptName(st.deptId)+' '+st.months+'/'+st.need+'개월';
  if(st.code==='faculty')return (FACULTY_RANKS[st.rankIdx]||FACULTY_RANKS[0]).name+' · '+deptName(st.deptId);
  return st.label||TRACK_NAMES[track];
}
function statusCardHtml(s,p,track,st,m){
  var b=m[track];var milNow=isMilServing(p);var mdis=milNow?' disabled':'';
  var h='<div class="card tight" id="dh-spec-status"><h3>'+(track==='dental'?'🦷 치과의사':'🌿 한의사')+' 전문의 커리어 <span class="muted">'+(track==='dental'?'11개 전문과목 · 수련치과병원 12곳':'8개 전문과목 · 수련한방병원 10곳')+'</span></h3>';
  if(milNow)h+='<div class="note warn" id="dh-spec-mil-badge">'+MIL_PAUSE_MSG+'</div>';
  h+='<div class="kv"><span class="k">현재 상태</span><span class="v" id="dh-spec-status-label">'+esc(st.label)+(milNow?' <span class="tag warn" id="dh-spec-mil-tag">🪖 군 복무 중</span>':'')+'</span></div>';
  if(st.progress>0&&st.need!=null&&(st.code==='intern'||st.code==='resident'||st.code==='fellow'||st.code==='faculty')){h+='<div class="muted" style="font-size:11px">진행 '+st.months+' / '+(st.need==null?'-':st.need)+'개월</div><div class="bar blue"><i style="width:'+Math.round(clamp(st.progress,0,100))+'%"></i></div>';}
  var stress=Math.round(num(p.needs&&p.needs.stress));
  if(st.code==='intern'||st.code==='resident'||st.code==='fellow'){
    var hh=hospitalOf(st.hospitalId);
    h+='<div class="kv"><span class="k">근무 병원</span><span class="v">'+esc(hh?hh.name:'-')+' <span class="tag">'+(hh?hh.tier:'-')+'티어</span> · 당직 '+stars(hh?hh.nightDuty:0)+'</span></div>';
    if(b.intern&&b.intern.eval!=null&&st.code!=='resident')h+='<div class="kv"><span class="k">수련 평가</span><span class="v">'+Math.round(num(b.intern.eval))+'/100</span></div>';
    if(b.residency&&!b.residency.done)h+='<div class="kv"><span class="k">수련 평가 · 당직</span><span class="v">'+Math.round(num(b.residency.eval))+'/100 · '+(b.residency.nightShifts||0)+'회</span></div>';
    if(st.code==='fellow')h+='<div class="kv"><span class="k">연구실적 · 논문</span><span class="v">'+Math.round(num(b.fellow.research))+'점 · '+(b.fellow.papers||0)+'편</span></div>';
    h+='<div class="kv"><span class="k">스트레스</span><span class="v">'+stress+'/100</span></div>';
  }
  if(st.code==='resDone'){
    var ch=boardChance(s,p,track);
    h+='<div class="kv"><span class="k">전문의 시험 준비도</span><span class="v">'+Math.round(num(b.boardPrep))+'% · 합격 예상 '+pct(ch)+'% · 응시료 '+fmtMan(BOARD_FEE)+'원</span></div>';
    if(b.boardFailUntil&&s.clock<b.boardFailUntil){h+='<div class="note warn">불합격 — 내년 재응시 가능 (D-'+Math.max(0,Math.ceil((b.boardFailUntil-s.clock)/DAY))+'일 남음)</div>';}
  }
  if(st.code==='faculty'){
    var fr=FACULTY_RANKS[b.faculty.rankIdx]||FACULTY_RANKS[0];
    var nf=FACULTY_RANKS[(b.faculty.rankIdx||0)+1];
    h+='<div class="kv"><span class="k">보직</span><span class="v">'+esc(fr.icon+' '+fr.name)+' · '+esc((hospitalOf(b.faculty.hospitalId)||{}).name||'')+'</span></div>';
    h+='<div class="kv"><span class="k">연구실적 · 논문</span><span class="v">'+Math.round(num(b.faculty.research))+'점 · '+(b.faculty.papers||0)+'편</span></div>';
    if(nf)h+='<div class="kv"><span class="k">다음 승진</span><span class="v">'+esc(nf.name)+' — 재직 '+st.months+'/'+nf.monthsNeed+'개월 · 연구실적 '+Math.round(num(b.faculty.research))+'/'+nf.researchNeed+'</span></div>';
    else h+='<div class="note">🏛️ 병원장 — 최고 보직 달성</div>';
  }
  if(st.code==='specialist'||st.code==='staff'||st.code==='owner'||st.code==='fellowDone'){
    var dep=deptOf(st.deptId)||deptsOf(track)[0];var lt=loanTier(s);
    h+='<div class="kv"><span class="k">전문과목</span><span class="v">'+esc(dep.icon+' '+dep.name)+' <span class="tag good">전문의</span></span></div>';
    h+='<div class="kv"><span class="k">봉직의 연봉</span><span class="v">'+fmtMan(dep.staffSalary)+'원 · 개원 수익 ×'+dep.clinicYield+' · 개원 비용 ×'+dep.clinicCost+' · 개원비 '+fmtMan(dep.clinicSetup)+'</span></div>';
    if(dep.clinicViable===false)h+='<div class="note warn">🏥 병원 봉직 권장 과목 — 동네 '+(track==='dental'?'치과의원':'한의원')+' 개원 시 적자 구조 (표준 개원 예상 월 '+fmtMan(dep.clinicNet)+'원 · 마진 '+dep.clinicMargin+'%) · 권장: '+esc(dep.altTrack||'대학·병원 봉직')+'</div>';
    else h+='<div class="kv"><span class="k">개원 예상 월 순익</span><span class="v">'+(dep.clinicNet>=0?'+':'-')+fmtMan(Math.abs(dep.clinicNet))+'원 (표준 · 마진 '+(dep.clinicMargin>=0?'+':'')+dep.clinicMargin+'%)</span></div>';
    if(lt)h+='<div class="kv"><span class="k">닥터론 한도</span><span class="v">'+fmtMan(lt.max)+'원 ('+esc(lt.label)+')</span></div>';
  }
  var bt='';
  /* [B273] 군 복무 중에는 모든 수련·근무·시험·전환 버튼 비활성 */
  if(st.code==='intern'||st.code==='resident'||st.code==='fellow'){
    bt+='<button type="button" class="btn sm" data-a="dhSpecNightDuty"'+mdis+'>🌙 당직 서기</button>';
    bt+='<button type="button" class="btn sm" data-a="dhSpecTrain"'+mdis+'>📚 수련 집중 4시간</button>';
    if(st.code==='fellow')bt+='<button type="button" class="btn sm" data-a="dhSpecResearch"'+mdis+'>🔬 논문·임상연구 4시간</button>';
  }else if(st.code==='resDone'){
    var dis=((b.boardFailUntil&&s.clock<b.boardFailUntil)||milNow)?' disabled':'';
    bt+='<button type="button" class="btn sm primary" data-a="dhSpecBoardExam"'+dis+'>📝 전문의 시험 응시 (응시료 '+fmtMan(BOARD_FEE)+'원 · 합격 예상 '+pct(boardChance(s,p,track))+'%)</button>';
    bt+='<button type="button" class="btn sm" data-a="dhSpecTrain"'+mdis+'>📚 수련 집중 4시간</button>';
  }else if(st.code==='internDone'){
    bt+='<div class="note">✅ 인턴 수료 — 군의관·공보의 <b>대위 임관 자격</b> 충족. 아래 <b>수련병원</b>을 고르고 <b>'+(track==='dental'?'11개 과':'8개 과')+'</b>에서 [레지던트 지원]하세요.</div>';
  }else if(st.code==='gp'){
    bt+='<div class="note">'+(track==='dental'?'🦷':'🌿')+' '+(track==='dental'?'치과의사':'한의사')+' (일반 — 전문의 미취득) — 아래 <b>수련병원</b>에서 [인턴 지원]을 시작하세요. 인턴 12개월 → 레지던트 36개월 → 전문의 시험.</div>';
  }else if(st.code==='specialist'||st.code==='staff'){
    bt+='<button type="button" class="btn sm" data-a="dhSpecStaff"'+mdis+'>🩺 봉직의·과장 전환</button>';
    bt+='<button type="button" class="btn sm" data-a="dhSpecFellow"'+mdis+'>🔬 전임의(펠로우) 지원 (선택 병원 · 합격 예상 '+pct(fellowChance(s,p,track,selectedHospital(s,p,track)))+'%)</button>';
    bt+='<button type="button" class="btn sm primary" data-a="dhSpecOpenClinic"'+mdis+'>🏥 개원의 전환</button>';
  }else if(st.code==='fellowDone'){
    bt+='<button type="button" class="btn sm primary" data-a="dhSpecFaculty"'+mdis+'>👨‍🏫 대학 교수 임용 지원 (합격 예상 '+pct(facultyChance(s,p,track))+'%)</button>';
    if(!p.job||p.job.id!==TRACK_JOB[track]||(p.job.rankIdx||0)<3)bt+='<button type="button" class="btn sm" data-a="dhSpecStaff"'+mdis+'>🩺 봉직의 전환</button>';
    bt+='<button type="button" class="btn sm" data-a="dhSpecOpenClinic"'+mdis+'>🏥 개원의 전환</button>';
  }else if(st.code==='faculty'){
    bt+='<button type="button" class="btn sm" data-a="dhSpecResearch"'+mdis+'>🔬 논문·임상연구 4시간</button>';
    if((b.faculty.rankIdx||0)<FACULTY_RANKS.length-1)bt+='<button type="button" class="btn sm primary" data-a="dhSpecFacPromote"'+mdis+'>📈 '+(FACULTY_RANKS[(b.faculty.rankIdx||0)+1]).name+' 승진 심사</button>';
    bt+='<button type="button" class="btn sm" data-a="dhSpecLeaveFaculty"'+mdis+'>🚪 교수직 사임</button>';
    bt+='<button type="button" class="btn sm" data-a="dhSpecOpenClinic"'+mdis+'>🏥 개원의 전환</button>';
  }else if(st.code==='owner'){
    bt+='<div class="note">🏥 개원의 — 과별 개원 수익·비용 배수(clinicYield/clinicCost)와 닥터론 최대 5억이 적용됩니다. [사업/금융 → 새 사업 → 의료]에서 '+(track==='dental'?'치과의원':'한의원')+'을 열어 진료 매출을 내세요.</div>';
  }
  if(bt)h+='<div class="btn-row" style="margin-top:8px;flex-wrap:wrap">'+bt+'</div>';
  return h+'</div>';
}
function hospitalListHtml(s,p,track,st,m){
  var tierF=m.ui.hospTier||'all';var mdis=isMilServing(p)?' disabled':'';
  var sel=selectedHospital(s,p,track);
  var home=homeSchool(s,p,track);
  var arr=hospitalsOf(track);
  var h='<div class="card tight" id="dh-spec-hospitals"><h3>'+(track==='dental'?'🏥 수련치과병원':'🏥 수련한방병원')+' 선택 <span class="muted">'+arr.length+'곳 · '+(track==='dental'?'치의대':'한의대')+' 티어 1:1 매칭</span></h3>';
  h+='<div class="note">'+(home&&home.name?('🎓 모교 <b>'+esc(home.name)+'</b> ('+esc(home.tier)+'티어) — 자교 병원 지원 시 합격률 <b>+34%p</b> 우대 · 같은 티어 +10%p · 하향 지원 +6%p'):'🎓 모교 정보 없음 — 졸업 '+(track==='dental'?'치과대학':'한의과대학')+' 기록을 확인하세요')+'</div>';
  h+='<div class="chip-row">';
  ['all','S','A','B','C'].forEach(function(t){h+='<button type="button" class="chip sm'+(tierF===t?' on':'')+'" data-a="dhSpecHospTier" data-t="'+t+'">'+(t==='all'?'전체 티어':(t+'티어'))+'</button>';});
  h+='</div><div class="list">';
  listHospitals(track,tierF).forEach(function(hs){
    var tag=schoolTag(s,p,hs);
    var isSel=(sel===hs.id);
    var ic=internChance(s,p,track,hs.id);
    h+='<div class="item" data-hosp="'+esc(hs.id)+'"><div class="l"><div class="t">'+esc(hs.name)+' <span class="tag">'+esc(hs.tier)+'티어</span>'+(tag==='자교'?' <span class="tag good">🏫 자교</span>':(tag?' <span class="tag">'+esc(tag)+'</span>':''))+(isSel?' <span class="tag good">✅ 선택</span>':'')+'</div>';
    h+='<div class="d">'+(track==='dental'?('진료체어 '+hs.chairs+' · 병상 '+hs.beds+' · '):('병상 '+hs.beds+' · '))+esc(hs.region)+' · 당직 '+stars(hs.nightDuty)+' · 인턴 월급 약 '+fmtMan(estInternPay(s,p,track,hs))+'원'+(hs.regionSubsidy?' (지역수당 '+fmtMan(hs.regionSubsidy)+'원)':'')+' · 연구 인프라 ×'+hs.researchMult+'</div>';
    h+='<div class="d">'+esc(hs.desc)+'</div></div><div class="r" style="display:flex;flex-direction:column;gap:4px">';
    if(st.code==='gp')h+='<button type="button" class="btn sm primary" data-a="dhSpecApplyIntern" data-h="'+esc(hs.id)+'"'+mdis+'>인턴 지원 ('+pct(ic)+'%)</button>';
    if(st.code==='internDone')h+='<button type="button" class="btn sm'+(isSel?' primary':'')+'" data-a="dhSpecPickHospital" data-h="'+esc(hs.id)+'">'+(isSel?'✅ 선택됨':'이 병원 선택')+'</button>';
    if((st.code==='specialist'||st.code==='staff')&&!m[track].fellow)h+='<button type="button" class="btn sm" data-a="dhSpecPickHospital" data-h="'+esc(hs.id)+'">'+(isSel?'✅ 선택됨':'전임의 병원 선택')+'</button>';
    if(isSel&&st.code==='gp')h+='<span class="muted" style="font-size:10px">합격 예상 '+pct(ic)+'%</span>';
    h+='</div></div>';
  });
  h+='</div>';
  h+='<div class="note">'+(track==='dental'?'S 최상위 치과대학 부속 병원은 전 과목 수련·전임의→교수 직행·높은 급여, 대신 높은 경쟁률. B·C 지역 치과병원은 경쟁률이 낮고 지역 근무 수당이 추가됩니다.':'S 최상위 한의대 부속 한방병원은 8개 과 전과목 수련·전임의→교수 직행·높은 급여, 대신 높은 경쟁률. B·C 지역 한방병원은 경쟁률이 낮고 지역 근무 수당이 추가됩니다.')+'</div>';
  return h+'</div>';
}
function deptListHtml(s,p,track,st,m){
  var b=m[track];var milNow=isMilServing(p);
  var gf=b.group||'all';
  var gs=GROUPS[track];
  var selH=selectedHospital(s,p,track);
  var arr=deptsOf(track);
  var h='<div class="card tight" id="dh-spec-depts"><h3>'+(track==='dental'?'🦷 치과의사 11개 전문과목':'🌿 한의사 8개 전문과목')+' <span class="muted">'+(track==='dental'?'치과의사전문의 수련규정 제3조 전부':'한의사전문의 수련규정 제3조 전부')+'</span></h3>';
  h+='<div class="chip-row" id="dh-spec-group-chips">';
  Object.keys(gs).forEach(function(g){h+='<button type="button" class="chip sm'+(gf===g?' on':'')+'" data-a="dhSpecFilter" data-g="'+g+'">'+esc(gs[g])+'</button>';});
  if(track==='dental')h+='<button type="button" class="chip sm'+(gf==='hospital'?' on':'')+'" data-a="dhSpecFilter" data-g="hospital">🏥 병원 봉직 권장</button>';
  h+='</div>';
  var list=listDepts(track,gf);
  h+='<div class="list" id="dh-spec-dept-list">';
  list.forEach(function(d){
    var isCur=(b.residency&&b.residency.deptId===d.id&&!b.residency.done)||(b.specialist&&b.specialist.deptId===d.id)||(b.fellow&&b.fellow.deptId===d.id)||(b.faculty&&b.faculty.deptId===d.id);
    var pathBadge=!d.clinicViable?' <span class="tag warn">🏥 병원 봉직 권장</span>':(d.recommendedPath==='clinic_big_capital'?' <span class="tag">🏥 대형 자본 개원</span>':(d.marketType==='high_income'?' <span class="tag">💎 비급여 고수익</span>':''));
    h+='<div class="item" data-dept="'+esc(d.id)+'"><div class="l"><div class="t">'+esc(d.icon+' '+d.name)+' <span class="tag">'+esc(gs[d.group])+'</span>'+pathBadge+(isCur?' <span class="tag good">현재</span>':'')+'</div>';
    h+='<div class="d">'+d.residencyMonths+'개월('+esc(d.yearsNote)+') · 경쟁도 '+stars(d.popularity)+' · 전공의 월 '+fmtMan(d.traineePay)+'원 · 봉직의 '+fmtMan(d.staffSalary)+'원</div>';
    var clinicTxt='개원 예상 월 순익 '+(d.clinicNet>=0?'+':'-')+fmtMan(Math.abs(d.clinicNet))+'원 '+((d.clinicViable===false)?'(개원 적자 구조)':'('+(d.clinicMargin>=0?'+':'')+d.clinicMargin+'%)');
    h+='<div class="d">개원 수익 ×'+d.clinicYield+' · 개원 비용/장비 ×'+d.clinicCost+' · 개원비 '+fmtMan(d.clinicSetup)+' · '+clinicTxt+'</div>';
    h+='<div class="d">'+esc(d.desc)+(d.clinicViable===false&&d.altTrack?' · 권장: '+esc(d.altTrack):'')+'</div></div><div class="r" style="display:flex;flex-direction:column;gap:4px">';
    if(canEnterResidency(s,p,st)&&!(b.residency&&b.residency.done)){
      var ch=resChance(s,p,track,d.id,selH);
      var okK=num(p.stats.knowledge)>=d.reqKnowledge;
      var resBtnOn=okK&&!milNow;
      h+='<button type="button" class="btn sm'+(resBtnOn?' primary':'')+'" data-a="dhSpecApplyRes" data-d="'+esc(d.id)+'"'+(resBtnOn?'':' disabled')+'>'+(resBtnOn?('레지던트 지원 ('+pct(ch)+'%)'):(okK?'🪖 군 복무 중':('지식 '+d.reqKnowledge+' 필요')))+'</button>';
    }else if(st.code==='gp'||st.code==='intern'){
      h+='<span class="muted" style="font-size:10px">인턴 수료 후 지원</span>';
    }else if(b.residency&&!b.residency.done&&b.residency.deptId===d.id){
      h+='<span class="muted" style="font-size:10px">'+monthsSince(s,b.residency.startClock)+'/'+d.residencyMonths+'개월 수련 중</span>';
    }else if(b.residency&&b.residency.done&&b.residency.deptId===d.id&&!b.specialist){
      h+='<span class="muted" style="font-size:10px">수련 수료</span>';
    }else if(b.specialist&&b.specialist.deptId===d.id){
      h+='<span class="muted" style="font-size:10px">전문의</span>';
    }
    h+='</div></div>';
  });
  h+='</div>';
  h+='<div class="note">'+(track==='dental'
    ?'근거: 대통령령 「치과의사전문의의 수련 및 자격 인정 등에 관한 규정」(시행 2025-10-10, 제35814호) 제3조 11개 전문과목 · 제5조 인턴 1년(통합치의학과 제외)·레지던트 3년 · 제4조② 예방치과는 치과대학(수련기관) 수련 가능.'
    :'근거: 대통령령 「한의사전문의의 수련 및 자격 인정 등에 관한 규정」(시행 2024-01-16, 제34146호) 제3조 8개 전문과목 · 제5조 일반수련의(인턴) 1년·전문수련의(레지던트) 3년.')+'</div>';
  return h+'</div>';
}
function cardInner(s,p){
  if(!hasAnyLic(p))return '';
  var m=ensureDh(s,p);
  var track=(m.ui.track&&hasLic(p,m.ui.track))?m.ui.track:((p.job&&jobTrack(p))||trackOf(p)); /* [B267-QA] 이중 면허: 선택한 트랙(m.ui.track)을 카드에도 반영 — act()와 동일 기준 */
  var st=statusOf(s,p,track);
  var h='';
  if(hasLic(p,'dental')&&hasLic(p,'hanui')){
    h+='<div class="chip-row">';
    h+='<button type="button" class="chip sm'+(track==='dental'?' on':'')+'" data-a="dhSpecTrack" data-t="dental">🦷 치과의사 (11과)</button>';
    h+='<button type="button" class="chip sm'+(track==='hanui'?' on':'')+'" data-a="dhSpecTrack" data-t="hanui">🌿 한의사 (8과)</button>';
    h+='</div>';
  }
  return h+statusCardHtml(s,p,track,st,m)+hospitalListHtml(s,p,track,st,m)+deptListHtml(s,p,track,st,m);
}
function cardHtml(s,p){
  if(!hasAnyLic(p))return '';
  var open=false;
  return '<section class="sec'+(open?' open':'')+'" id="dh-spec-card" data-sec="dh-spec"><button type="button" class="sec-h" data-a="toggleSec" data-sec="dh-spec" aria-expanded="false"><span class="sec-ico" aria-hidden="true">▶</span><span class="sec-t">🦷 치과의사 · 🌿 한의사 전문의 커리어 (11과 · 8과)</span><span class="sec-s">'+esc(cardSummary(s,p))+'</span></button><div class="sec-body">'+cardInner(s,p)+'</div></section>';
}

/* ───────────────────────── 액션 디스패치 (접두 dhSpec) ───────────────────────── */
function act(a,el){
  var s=state(); if(!s||!s.player)return {ok:false,msg:'게임 상태가 없습니다'};
  var p=s.player; var m=ensureDh(s,p); var d=(el&&el.dataset)||{};
  if(!hasAnyLic(p))return {ok:false,msg:'치과의사(dentist_lic) 또는 한의사(hanui_lic) 면허 보유자만 이용할 수 있습니다'};
  var track=m.ui.track||trackOf(p);
  switch(a){
    case 'dhSpecTrack': if(d.t==='dental'||d.t==='hanui'){if(hasLic(p,d.t)){m.ui.track=d.t;return {ok:true,msg:''};}return {ok:false,msg:TRACK_NAMES[d.t]+' 면허가 없습니다'};} return {ok:false,msg:'트랙을 선택하세요'};
    case 'dhSpecFilter': if(m[track])m[track].group=d.g||'all'; return {ok:true,msg:''};
    case 'dhSpecHospTier': m.ui.hospTier=d.t||'all'; return {ok:true,msg:''};
    case 'dhSpecPickHospital': if(hospitalOf(d.h)&&hospitalOf(d.h).track===track)m.ui.hospital=d.h; return {ok:true,msg:''};
    case 'dhSpecPickDept': if(deptOf(d.d))m.ui.dept=d.d; return {ok:true,msg:''};
    case 'dhSpecApplyIntern': return applyIntern(s,p,track,d.h);
    case 'dhSpecApplyRes': return applyResidency(s,p,track,d.d||m.ui.dept,selectedHospital(s,p,track));
    case 'dhSpecNightDuty': return nightDuty(s,p,track);
    case 'dhSpecTrain': return trainStudy(s,p,track);
    case 'dhSpecBoardExam': return boardExam(s,p,track);
    case 'dhSpecFellow': return applyFellow(s,p,track,d.h||selectedHospital(s,p,track));
    case 'dhSpecFaculty': return applyFaculty(s,p,track);
    case 'dhSpecResearch': return research(s,p,track);
    case 'dhSpecFacPromote': return promoteFaculty(s,p,track);
    case 'dhSpecLeaveFaculty': return leaveFaculty(s,p,track);
    case 'dhSpecStaff': return toStaff(s,p,track);
    case 'dhSpecOpenClinic': return openClinic(s,p,track);
    default: return {ok:false,msg:'알 수 없는 요청입니다'};
  }
}

function stats(){
  var gd={},gh={},td={S:0,A:0,B:0,C:0},th={S:0,A:0,B:0,C:0},mon={};
  DENTAL_DEPTS.forEach(function(d){gd[d.group]=(gd[d.group]||0)+1;mon[d.residencyMonths]=(mon[d.residencyMonths]||0)+1;});
  HANUI_DEPTS.forEach(function(d){gh[d.group]=(gh[d.group]||0)+1;mon[d.residencyMonths]=(mon[d.residencyMonths]||0)+1;});
  DENTAL_HOSPITALS.forEach(function(h){td[h.tier]++;});
  HANUI_HOSPITALS.forEach(function(h){th[h.tier]++;});
  return {version:VERSION,dentalDepts:DENTAL_DEPTS.length,hanuiDepts:HANUI_DEPTS.length,depts:ALL_DEPTS.length,
    dentalHospitals:DENTAL_HOSPITALS.length,hanuiHospitals:HANUI_HOSPITALS.length,hospitals:ALL_HOSPITALS.length,
    facultyRanks:FACULTY_RANKS.length,dentalGroups:gd,hanuiGroups:gh,months:mon,dentalTiers:td,hanuiTiers:th};
}

var API={
  VERSION:VERSION,
  DENTAL_DEPTS:DENTAL_DEPTS,HANUI_DEPTS:HANUI_DEPTS,ALL_DEPTS:ALL_DEPTS,DEPT_MAP:DEPT_MAP,
  DENTAL_HOSPITALS:DENTAL_HOSPITALS,HANUI_HOSPITALS:HANUI_HOSPITALS,ALL_HOSPITALS:ALL_HOSPITALS,HOSPITAL_MAP:HOSPITAL_MAP,
  FACULTY_RANKS:FACULTY_RANKS,GROUPS:GROUPS,TIER_NAMES:TIER_NAMES,TRACK_NAMES:TRACK_NAMES,TRACK_LIC:TRACK_LIC,TRACK_JOB:TRACK_JOB,
  INTERN_MONTHS:INTERN_MONTHS,RESIDENCY_MONTHS:RESIDENCY_MONTHS,BOARD_FEE:BOARD_FEE,NIGHT_DUTY_PAY:NIGHT_DUTY_PAY,INTERN_PAY:INTERN_PAY,
  DENTAL_CLINIC:DENTAL_CLINIC,HANUI_CLINIC:HANUI_CLINIC,TRACK_CLINIC:TRACK_CLINIC,GP_CLINIC:GP_CLINIC,
  deptOf:deptOf,hospitalOf:hospitalOf,deptsOf:deptsOf,hospitalsOf:hospitalsOf,
  listDepts:listDepts,listHospitals:listHospitals,hasLic:hasLic,hasAnyLic:hasAnyLic,trackOf:trackOf,
  ensureDh:ensureDh,bucketOf:bucketOf,homeSchool:homeSchool,schoolBonus:schoolBonus,schoolTag:schoolTag,homeHospital:homeHospital,
  statusOf:statusOf,cardSummary:cardSummary,cardInner:cardInner,cardHtml:cardHtml,
  internChance:internChance,resChance:resChance,boardChance:boardChance,fellowChance:fellowChance,facultyChance:facultyChance,
  applyIntern:applyIntern,applyResidency:applyResidency,boardExam:boardExam,nightDuty:nightDuty,trainStudy:trainStudy,
  toStaff:toStaff,openClinic:openClinic,applyFellow:applyFellow,applyFaculty:applyFaculty,research:research,
  promoteFaculty:promoteFaculty,leaveFaculty:leaveFaculty,dailyTick:dailyTick,
  estInternPay:estInternPay,payBase:payBase,monthsNeedFor:monthsNeedFor,blockAutoPromote:blockAutoPromote,startRankFor:startRankFor,
  facultyEligible:facultyEligible,clinicYieldMult:clinicYieldMult,clinicCostMult:clinicCostMult,loanTier:loanTier,
  clinicViableOf:function(id){var d=deptOf(id);return d?!!d.clinicViable:false;},
  recommendedPathOf:function(id){var d=deptOf(id);return d?d.recommendedPath:null;},
  act:act,stats:stats,isMilServing:isMilServing,MIL_PAUSE_MSG:MIL_PAUSE_MSG
};
var L=Lref();
if(L){L.DH_DENTAL_DEPTS=DENTAL_DEPTS;L.DH_HANUI_DEPTS=HANUI_DEPTS;L.DH_DEPT_MAP=DEPT_MAP;L.DH_DENTAL_HOSPITALS=DENTAL_HOSPITALS;L.DH_HANUI_HOSPITALS=HANUI_HOSPITALS;L.DH_HOSPITAL_MAP=HOSPITAL_MAP;L.DH_FACULTY_RANKS=FACULTY_RANKS;}
if(root){root.RW_DENTAL_HANUI_SPEC=API;if(!root.RW_DH_SPEC)root.RW_DH_SPEC=API;}
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
