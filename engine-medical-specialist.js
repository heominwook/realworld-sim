/* [MS-1] 리얼월드 의사 전문의 26개 과 풀 커리어 + 대학병원(수련병원) 시스템 (dry-run 독립 모듈)
 * - 근거: 보건복지부령 「전문의의 수련 및 자격 인정 등에 관한 규정」 시행규칙 제4조 (26개 전문과목)
 *   · 3년제(36개월): 내과(2017)·외과(2019)·소아청소년과(2021)·결핵과·예방의학과 + 가정의학과(법령상 인턴 없이 3년, 게임에서는 공통 인턴 12개월 후 36개월)
 *   · 그 외 20개 과: 레지던트 4년(48개월) — 피부과·정신건강의학과·신경과·응급의학과·직업환경의학과 포함
 * - 파이프라인: 의예·의학과(6년) → doctor_lic(일반의 GP) → 인턴 12개월(수련병원 선택) → 레지던트 36/48개월(과·병원 선택·경쟁률)
 *   → 전문의 시험(응시료·재수 1년) → 전문의 → ① 봉직의(페이닥터) ② 전임의(펠로우 12/24개월) → 대학병원 교수(임상조교수→조교수→부교수→교수→진료과장→병원장) ③ 개원의(과별 clinicYield/clinicCost)
 * - 대학병원: HOSPITALS 17곳 (S 빅5급 상급종합 5 · A 주요 사립·거점 국립 4 · B 지역 대학병원 4 · C 수련 종합병원 4) — 의대 schoolTier 와 1:1 매칭 + 자교(모교) 우대
 * - 상태: p.med = { intern:{hospitalId,startClock,done,eval}, residency:{deptId,hospitalId,startClock,done,eval}, specialist:{deptId,name,boardAt,hospitalId},
 *                  fellow:{hospitalId,deptId,startClock,done,research,papers}, faculty:{hospitalId,deptId,rankIdx,since,research,papers}, ui:{group,hospTier,hospital,dept} }
 * - 연동(engine-sim.js·app.js 패치):
 *     p.flags.medClinicalDone=true (인턴 수료 → milMedTrained=true → 군의관·공보의 대위 임관 자동 연동)
 *     adjustedSalary(payBase) · rankInfo(monthsNeedFor) · promoteJob(blockAutoPromote) · applyJob(startRankFor)
 *     bizCost(clinicCostMult) · bizBaseRev(clinicYieldMult) · proOwnerSettle(clinicYieldMult) · doctorLoanStatus(loanTier 1억/2억/5억) · checkJobReq(univ_prof facultyEligible)
 *     onNewDay(dailyTick) · careerEdu(cardHtml #med-spec-card 기본 접힘) · handleAction(act — 접두 medSpec)
 * - 로드: data-life.js 다음(engine-sim.js 앞)에 <script src="engine-medical-specialist.js"></script>
 */
(function(root){
'use strict';
var VERSION='ms-1-dryrun-20270101';
var DAY=1440, MONTH=30.44*1440, YEAR=365.2425*1440;
var INTERN_MONTHS=12;
var ESSENTIAL_GRANT=300000;      /* 필수의료 수련보조금 월 30만원(정책 가산) */
var BOARD_FEE=300000;            /* 전문의 자격시험 응시료 */
var NIGHT_DUTY_PAY=150000;       /* 당직비 */
var GP_CLINIC_YIELD=0.55, GP_CLINIC_COST=0.85; /* 일반의(GP) 개원 매출·비용 배수 — 전문의 대비 낮은 수익 한도 */
var TIER_RANK={S:4,A:3,B:2,C:1};
var TIER_NAMES={S:'S · 빅5급 상급종합',A:'A · 주요 대학·거점 국립',B:'B · 지역 대학병원',C:'C · 수련 종합병원'};
var GROUPS={all:'전체',internal:'내과계',surgical:'외과계',support:'지원계',essential:'필수의료'};

/* ───────────────────────── 26개 전문과목 (보건복지부령 시행규칙) ───────────────────────── */
var DEPTS=[
{id:"internal",name:"내과",icon:"🩺",group:"internal",residencyMonths:36,popularity:4,essential:false,reqKnowledge:76,reqScore:74,traineePay:4000000,staffSalary:18000000,seniorSalary:24300000,clinicYield:0.98,clinicCost:1.5,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:19880095,clinicMargin:23.1,fellowMonths:24,boardPass:0.62,yearsNote:"3년제 · 2017년 시행",clinicName:"내과의원",desc:"급여 중심 1차 진료 + 만성질환·내시경·초음파. 개원비 중간(4.5억)이지만 환자 유입이 안정적이고 36개월 상환도 무난하다."},
{id:"pediatrics",name:"소아청소년과",icon:"🧸",group:"internal",residencyMonths:36,popularity:1,essential:true,reqKnowledge:64,reqScore:62,traineePay:3900000,staffSalary:10000000,seniorSalary:13500000,clinicYield:0.7,clinicCost:0.77,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:11259834,clinicMargin:18.3,fellowMonths:24,boardPass:0.7,yearsNote:"3년제 · 2021년 시행",clinicName:"소아청소년과의원",desc:"영유아·소아 급여 진료 중심. 개원비가 가장 낮지만(2.3억) 저수가·저출산으로 수익성은 최하 — 대신 적은 자본으로 개원 가능한 것이 강점."},
{id:"neurology",name:"신경과",icon:"⚡",group:"internal",residencyMonths:48,popularity:3,essential:false,reqKnowledge:74,reqScore:72,traineePay:4000000,staffSalary:15000000,seniorSalary:20300000,clinicYield:0.88,clinicCost:1,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:16801430,clinicMargin:21.7,fellowMonths:24,boardPass:0.6,yearsNote:"4년제",clinicName:"신경과의원",desc:"두통·어지럼·뇌졸중 외래 중심 급여과. 중간 비용(3.0억)·중간 수익의 안정형."},
{id:"psychiatry",name:"정신건강의학과",icon:"💭",group:"internal",residencyMonths:48,popularity:4,essential:false,reqKnowledge:75,reqScore:74,traineePay:3900000,staffSalary:16000000,seniorSalary:21600000,clinicYield:0.93,clinicCost:0.8,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:18340763,clinicMargin:22.4,fellowMonths:24,boardPass:0.62,yearsNote:"4년제",clinicName:"정신건강의학과의원",desc:"비급여 상담·심리검사 중심. 장비가 적어 개원비가 낮고(2.4억) 수익은 중상 — 자본 대비 회수율이 좋다."},
{id:"dermatology",name:"피부과",icon:"✨",group:"internal",residencyMonths:48,popularity:5,essential:false,reqKnowledge:82,reqScore:85,traineePay:4000000,staffSalary:20000000,seniorSalary:27000000,clinicYield:1.41,clinicCost:2,clinicViable:true,recommendedPath:"clinic_big_capital",marketType:"high_income",altTrack:null,clinicNet:33118355,clinicMargin:26.7,fellowMonths:12,boardPass:0.58,yearsNote:"4년제",clinicName:"피부과의원",desc:"레이저·시술 비급여 고수익. 장비·인테리어로 개원비 최상위권(6.0억), 대신 월 순이익도 최상위 — 5억 닥터론만으로는 표준 개원이 어렵다."},
{id:"surgery",name:"외과",icon:"🩹",group:"surgical",residencyMonths:36,popularity:2,essential:true,reqKnowledge:66,reqScore:64,traineePay:4300000,staffSalary:14000000,seniorSalary:18900000,clinicYield:0.82,clinicCost:1.3,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:14954231,clinicMargin:20.7,fellowMonths:24,boardPass:0.65,yearsNote:"3년제 · 2019년 시행",clinicName:"외과의원",desc:"외래·소수술·내시경 중심. 필수의료지만 개원 수익은 중하위, 개원비는 중간(3.9억)."},
{id:"thoracic",name:"심장혈관흉부외과",icon:"🫀",group:"surgical",residencyMonths:48,popularity:1,essential:true,reqKnowledge:66,reqScore:64,traineePay:4500000,staffSalary:21000000,seniorSalary:28400000,clinicYield:0.22,clinicCost:2,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"대학병원·종합병원 심장혈관센터 봉직 → 심장혈관센터장·심장외과 과장",clinicNet:-3517759,clinicMargin:-18.2,fellowMonths:24,boardPass:0.72,yearsNote:"4년제",clinicName:"심장혈관흉부외과의원",desc:"대형병원 심장·대혈관 수술 전용. 동네 의원 개원은 환자 기반이 없어 적자 고착 — 병원 봉직·심장혈관센터 트랙이 현실이다."},
{id:"neurosurgery",name:"신경외과",icon:"🧠",group:"surgical",residencyMonths:48,popularity:4,essential:false,reqKnowledge:79,reqScore:80,traineePay:4500000,staffSalary:22000000,seniorSalary:29700000,clinicYield:1.18,clinicCost:2,clinicViable:true,recommendedPath:"clinic_big_capital",marketType:"essential_general",altTrack:null,clinicNet:26037426,clinicMargin:25.1,fellowMonths:24,boardPass:0.62,yearsNote:"4년제",clinicName:"신경외과의원",desc:"척추·뇌혈관 외래·시술 중심. 고가 장비로 개원비 6.0억이지만 매출·순익 모두 상위."},
{id:"orthopedics",name:"정형외과",icon:"🦴",group:"surgical",residencyMonths:48,popularity:5,essential:false,reqKnowledge:82,reqScore:84,traineePay:4300000,staffSalary:24000000,seniorSalary:32400000,clinicYield:1.28,clinicCost:2.3,clinicViable:true,recommendedPath:"clinic_big_capital",marketType:"high_income",altTrack:null,clinicNet:29116091,clinicMargin:25.9,fellowMonths:24,boardPass:0.6,yearsNote:"4년제",clinicName:"정형외과의원",desc:"도수·물리치료·영상장비(면적 124평)로 개원비가 가장 높다(6.9억). 매출·순익도 최상위권."},
{id:"plastic",name:"성형외과",icon:"💎",group:"surgical",residencyMonths:48,popularity:5,essential:false,reqKnowledge:80,reqScore:82,traineePay:4200000,staffSalary:19000000,seniorSalary:25700000,clinicYield:1.57,clinicCost:2.2,clinicViable:true,recommendedPath:"clinic_big_capital",marketType:"high_income",altTrack:null,clinicNet:38044219,clinicMargin:27.5,fellowMonths:24,boardPass:0.55,yearsNote:"4년제",clinicName:"성형외과의원",desc:"수술·시술 비급여 최고 수익군. 인테리어·장비·마케팅 비용도 최고(6.6억)이고 경쟁·의료사고 리스크가 크다."},
{id:"obgyn",name:"산부인과",icon:"🤰",group:"surgical",residencyMonths:48,popularity:1,essential:true,reqKnowledge:64,reqScore:62,traineePay:4300000,staffSalary:15000000,seniorSalary:20300000,clinicYield:0.87,clinicCost:1.6,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:16493564,clinicMargin:21.6,fellowMonths:24,boardPass:0.66,yearsNote:"4년제",clinicName:"산부인과의원",desc:"외래·검진 중심. 분만 축소로 필수의료 지원 대상 — 개원비 중상(4.8억), 수익은 중위."},
{id:"ophthalmology",name:"안과",icon:"👁️",group:"surgical",residencyMonths:48,popularity:5,essential:false,reqKnowledge:84,reqScore:86,traineePay:4100000,staffSalary:26000000,seniorSalary:35100000,clinicYield:1.37,clinicCost:2.1,clinicViable:true,recommendedPath:"clinic_big_capital",marketType:"high_income",altTrack:null,clinicNet:31886889,clinicMargin:26.5,fellowMonths:12,boardPass:0.6,yearsNote:"4년제",clinicName:"안과의원",desc:"백내장·라식·드림렌즈 등 비급여 고수익. 장비 의존도가 높아 개원비 6.3억."},
{id:"ent",name:"이비인후과",icon:"👂",group:"surgical",residencyMonths:48,popularity:4,essential:false,reqKnowledge:78,reqScore:78,traineePay:4100000,staffSalary:20000000,seniorSalary:27000000,clinicYield:1.06,clinicCost:1.27,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:22343027,clinicMargin:24,fellowMonths:12,boardPass:0.64,yearsNote:"4년제",clinicName:"이비인후과의원",desc:"알레르기·비염·수면·귀 시술 비급여 혼합. 중간 비용(3.8억)·중상 수익."},
{id:"urology",name:"비뇨의학과",icon:"💧",group:"surgical",residencyMonths:48,popularity:4,essential:false,reqKnowledge:77,reqScore:76,traineePay:4100000,staffSalary:17000000,seniorSalary:23000000,clinicYield:0.95,clinicCost:1.2,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:18956496,clinicMargin:22.7,fellowMonths:12,boardPass:0.63,yearsNote:"4년제",clinicName:"비뇨의학과의원",desc:"비뇨기 시술·검진 비급여 혼합. 중간 비용(3.6억)·중위 수익."},
{id:"rehab",name:"재활의학과",icon:"🦾",group:"internal",residencyMonths:48,popularity:5,essential:false,reqKnowledge:79,reqScore:80,traineePay:4000000,staffSalary:21000000,seniorSalary:28400000,clinicYield:1.11,clinicCost:1.5,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:23882360,clinicMargin:24.5,fellowMonths:12,boardPass:0.66,yearsNote:"4년제",clinicName:"재활의학과의원",desc:"도수·운동치료 중심 외래 재활. 개원비 4.5억, 수익 상위."},
{id:"anesthesia",name:"마취통증의학과",icon:"😴",group:"surgical",residencyMonths:48,popularity:5,essential:false,reqKnowledge:81,reqScore:82,traineePay:4400000,staffSalary:21000000,seniorSalary:28400000,clinicYield:1.1,clinicCost:1.2,clinicViable:true,recommendedPath:"clinic",marketType:"high_income",altTrack:null,clinicNet:23574493,clinicMargin:24.4,fellowMonths:12,boardPass:0.62,yearsNote:"4년제",clinicName:"마취통증의학과의원",desc:"통증클리닉(신경차단·시술) 중심 개원. 중간 비용(3.6억)·상위 수익이고 병원 마취 봉직 연봉도 높다."},
{id:"radiology",name:"영상의학과",icon:"🩻",group:"support",residencyMonths:48,popularity:5,essential:false,reqKnowledge:83,reqScore:84,traineePay:4100000,staffSalary:22000000,seniorSalary:29700000,clinicYield:1.24,clinicCost:3,clinicViable:true,recommendedPath:"clinic_big_capital",marketType:"hospital",altTrack:"대형병원 영상의학과 봉직(판독·중재시술) → 영상의학과 과장",clinicNet:27884625,clinicMargin:25.6,fellowMonths:12,boardPass:0.6,yearsNote:"4년제",clinicName:"영상의학과의원",desc:"MRI·CT·초음파 영상의원은 고자본(9.0억)·고매출. 5억 닥터론만으로는 개원 자금이 크게 부족해 병원 봉직이 일반적."},
{id:"rad_onc",name:"방사선종양학과",icon:"☢️",group:"support",residencyMonths:48,popularity:2,essential:false,reqKnowledge:70,reqScore:68,traineePay:4000000,staffSalary:18000000,seniorSalary:24300000,clinicYield:0.14,clinicCost:5,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"대학병원·종합병원 방사선종양학과 봉직 → 방사선종양센터장",clinicNet:-5980691,clinicMargin:-48.6,fellowMonths:12,boardPass:0.65,yearsNote:"4년제",clinicName:"방사선종양학과의원",desc:"리니어액 등 15억원대 장비가 필수 — 동네 의원 개원은 현실적으로 불가능. 대학병원·종합병원 봉직·센터장 트랙."},
{id:"lab_med",name:"진단검사의학과",icon:"🧪",group:"support",residencyMonths:48,popularity:2,essential:false,reqKnowledge:68,reqScore:66,traineePay:3900000,staffSalary:16000000,seniorSalary:21600000,clinicYield:0.22,clinicCost:2,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"병원 진단검사의학과 봉직 → 진단검사센터장(수탁검사)",clinicNet:-3517759,clinicMargin:-18.2,fellowMonths:12,boardPass:0.68,yearsNote:"4년제",clinicName:"진단검사의학과의원",desc:"병원 검사실·수탁검사 센터 전용 — 동네 의원 개원은 비현실적. 병원·검사센터 봉직 트랙."},
{id:"pathology",name:"병리과",icon:"🔬",group:"support",residencyMonths:48,popularity:2,essential:false,reqKnowledge:66,reqScore:64,traineePay:3900000,staffSalary:15000000,seniorSalary:20300000,clinicYield:0.18,clinicCost:1.33,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"종합병원·대학병원 병리과 봉직(조직병리·분자병리 판독) → 병리과 과장",clinicNet:-4749225,clinicMargin:-30,fellowMonths:12,boardPass:0.7,yearsNote:"4년제",clinicName:"병리과의원",desc:"병원 진단병리·판독 전용 — 개원 비현실적. 병원 병리과 봉직 트랙."},
{id:"nuclear_med",name:"핵의학과",icon:"⚛️",group:"support",residencyMonths:48,popularity:2,essential:false,reqKnowledge:68,reqScore:66,traineePay:3900000,staffSalary:16000000,seniorSalary:21600000,clinicYield:0.16,clinicCost:4,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"대학병원·종합병원 핵의학과 봉직 → 핵의학(PET-CT·SPECT) 센터장",clinicNet:-5364959,clinicMargin:-38.1,fellowMonths:12,boardPass:0.68,yearsNote:"4년제",clinicName:"핵의학과의원",desc:"PET-CT·SPECT 등 12억원대 장비 — 핵의학과 의원은 비현실적. 병원 봉직·센터 트랙."},
{id:"occ_med",name:"직업환경의학과",icon:"🏭",group:"internal",residencyMonths:48,popularity:2,essential:false,reqKnowledge:62,reqScore:60,traineePay:3800000,staffSalary:12000000,seniorSalary:16200000,clinicYield:0.58,clinicCost:0.67,clinicViable:true,recommendedPath:"center",marketType:"hospital",altTrack:"기업 건강관리·산업보건센터·근로자건강진단기관",clinicNet:7565436,clinicMargin:14.8,fellowMonths:12,boardPass:0.74,yearsNote:"4년제",clinicName:"직업환경의학과의원",desc:"산업보건·근로자 건강진단·기업 건강관리. 소형 의원 개원이 가능하고 개원비도 낮지만(2.0억) 수익은 낮다."},
{id:"prev_med",name:"예방의학과",icon:"🛡️",group:"internal",residencyMonths:36,popularity:1,essential:false,reqKnowledge:60,reqScore:58,traineePay:3800000,staffSalary:10000000,seniorSalary:13500000,clinicYield:0.26,clinicCost:0.6,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"보건소·공공기관·검진사업·역학조사(공직/공공 봉직)",clinicNet:-2286293,clinicMargin:-10,fellowMonths:12,boardPass:0.76,yearsNote:"3년제",clinicName:"예방의학과의원",desc:"보건소·공공기관·검진사업 전용 — 개원 비주류. 공공·검진 트랙."},
{id:"family",name:"가정의학과",icon:"🏠",group:"internal",residencyMonths:36,popularity:3,essential:false,reqKnowledge:68,reqScore:66,traineePay:3900000,staffSalary:11000000,seniorSalary:14900000,clinicYield:0.74,clinicCost:0.83,clinicViable:true,recommendedPath:"clinic",marketType:"essential_general",altTrack:null,clinicNet:12491299,clinicMargin:19.2,fellowMonths:12,boardPass:0.72,yearsNote:"3년제 · 법령상 인턴 없이 3년(게임은 공통 인턴 후 36개월)",clinicName:"가정의학과의원",desc:"1차 진료·검진·만성질환. 낮은 개원비(2.5억)로 진입 장벽이 낮고 수익은 중하위 — 법령상 인턴 없이 레지던트 3년(게임에서는 공통 인턴 12개월 후 36개월)."},
{id:"emergency",name:"응급의학과",icon:"🚑",group:"internal",residencyMonths:48,popularity:1,essential:true,reqKnowledge:62,reqScore:60,traineePay:4400000,staffSalary:15000000,seniorSalary:20300000,clinicYield:0.2,clinicCost:1.33,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"권역·지역응급의료센터 봉직 → 응급의료센터장",clinicNet:-4133492,clinicMargin:-23.5,fellowMonths:12,boardPass:0.68,yearsNote:"4년제",clinicName:"응급의학과의원",desc:"응급의료센터·병원 응급실 전용 — 개원 비현실적. 병원 응급의료센터 봉직·센터장 트랙."},
{id:"tb",name:"결핵과",icon:"🫁",group:"internal",residencyMonths:36,popularity:1,essential:false,reqKnowledge:58,reqScore:56,traineePay:3800000,staffSalary:11000000,seniorSalary:14900000,clinicYield:0.25,clinicCost:0.73,clinicViable:false,recommendedPath:"hospital",marketType:"hospital",altTrack:"국립결핵병원·보건소 결핵관리·호흡기 전문병원 봉직",clinicNet:-2594160,clinicMargin:-11.8,fellowMonths:12,boardPass:0.78,yearsNote:"3년제",clinicName:"결핵과의원",desc:"국가결핵관리·보건소·전문병원 전용 — 개원 비주류. 공공·전문병원 트랙."}
];
var DEPT_MAP={}; DEPTS.forEach(function(d){DEPT_MAP[d.id]=d;});

/* ───────────────────────── 대학병원(수련병원) 17곳 — 의대 schoolTier 1:1 매칭 ───────────────────────── */
var HOSPITALS=[
/* S — 빅5급 상급종합병원 (서울) */
{id:'seoyeon',name:'서연대학교병원',tier:'S',schoolName:'서연대학교',universityId:'seoyeon_univ',region:'서울',beds:2450,nightDuty:5,payMult:1.08,internCut:96,resCut:14,researchMult:1.50,regionSubsidy:0,facultySlots:60,hospitalId:'hosp_seoyeon',desc:'빅5급 상급종합 · 최상위 연구·임상 인프라 · 인기과 정원 확보 · 전임의→교수 직행'},
{id:'cheongo',name:'청오대학교병원',tier:'S',schoolName:'청오대학교',universityId:'cheongo_univ',region:'서울',beds:2300,nightDuty:5,payMult:1.06,internCut:94,resCut:13,researchMult:1.45,regionSubsidy:0,facultySlots:55,hospitalId:'hosp_cheongo',desc:'빅5급 상급종합 · 의생명 연구 중심 · 인기과 경쟁 최상위'},
{id:'hangang',name:'한강제일대학교병원',tier:'S',schoolName:'한강제일대학교',universityId:'hangang_univ',region:'서울',beds:2250,nightDuty:4.5,payMult:1.05,internCut:92,resCut:12,researchMult:1.40,regionSubsidy:0,facultySlots:50,hospitalId:'hosp_hangang',desc:'빅5급 상급종합 · 중증·필수의료 거점 · 높은 당직 강도'},
{id:'mirae',name:'미래제일대학교병원',tier:'S',schoolName:'미래제일대학교',universityId:'miraejeil_univ',region:'서울',beds:2050,nightDuty:4.5,payMult:1.04,internCut:90,resCut:11,researchMult:1.35,regionSubsidy:0,facultySlots:45,hospitalId:'hosp_mirae',desc:'빅5급 상급종합 · 로봇수술·중환자 중심'},
{id:'saesol',name:'새솔대학교병원',tier:'S',schoolName:'새솔대학교',universityId:'saesol_univ',region:'서울',beds:2000,nightDuty:4.5,payMult:1.03,internCut:88,resCut:10,researchMult:1.30,regionSubsidy:0,facultySlots:40,hospitalId:'hosp_saesol',desc:'빅5급 상급종합 · 바이오 신약·임상시험 특화'},
/* A — 주요 사립·거점 국립대병원 */
{id:'gaon',name:'가온대학교병원',tier:'A',schoolName:'가온대학교',universityId:'gaon_univ',region:'서울',beds:1500,nightDuty:4,payMult:1.02,internCut:84,resCut:7,researchMult:1.20,regionSubsidy:0,facultySlots:35,hospitalId:'hosp_gaon',desc:'주요 사립 대학병원 · 탄탄한 수련 환경'},
{id:'dodam',name:'도담대학교병원',tier:'A',schoolName:'도담대학교',universityId:'dodam_univ',region:'서울',beds:1420,nightDuty:4,payMult:1.01,internCut:82,resCut:6,researchMult:1.15,regionSubsidy:0,facultySlots:32,hospitalId:'hosp_dodam',desc:'주요 사립 대학병원 · 권역 중증·필수의료 중심'},
{id:'saebyeok',name:'새벽국립대학교병원',tier:'A',schoolName:'새벽국립대학교',universityId:'saebyeok_univ',region:'대전',beds:1650,nightDuty:3.5,payMult:1.00,internCut:80,resCut:5,researchMult:1.15,regionSubsidy:100000,facultySlots:30,hospitalId:'hosp_saebyeok',desc:'거점 국립대병원 · 충청권 중증·필수의료 · 지역 수련수당'},
{id:'cheongsol',name:'청솔대학교병원',tier:'A',schoolName:'청솔대학교',universityId:'cheongsol_univ',region:'대구',beds:1480,nightDuty:3.5,payMult:1.00,internCut:78,resCut:4,researchMult:1.10,regionSubsidy:100000,facultySlots:28,hospitalId:'hosp_cheongsol',desc:'거점 사립대병원 · 영남권 권역 병원 · 지역 수련수당'},
/* B — 지역 대학병원 */
{id:'hanbit',name:'한빛대학교병원',tier:'B',schoolName:'한빛대학교',universityId:'hanbit_univ',region:'서울',beds:1100,nightDuty:3.5,payMult:0.98,internCut:68,resCut:0,researchMult:1.00,regionSubsidy:0,facultySlots:22,hospitalId:'hosp_hanbit',desc:'인서울 중위권 대학병원 · 수련 환경 안정'},
{id:'dasom',name:'다솜대학교병원',tier:'B',schoolName:'다솜대학교',universityId:'dasom_univ',region:'인천',beds:1050,nightDuty:3,payMult:0.97,internCut:66,resCut:-1,researchMult:1.00,regionSubsidy:150000,facultySlots:20,hospitalId:'hosp_dasom',desc:'수도권 지역 대학병원 · 경쟁률 낮음·지역 수당'},
{id:'neoul',name:'너울대학교병원',tier:'B',schoolName:'너울대학교',universityId:'neoul_univ',region:'부산',beds:1150,nightDuty:3,payMult:0.97,internCut:65,resCut:-2,researchMult:1.00,regionSubsidy:200000,facultySlots:20,hospitalId:'hosp_neoul',desc:'영남권 지역 대학병원 · 필수의료 중심 · 지역 수당'},
{id:'onsaemi',name:'온새미대학교병원',tier:'B',schoolName:'온새미대학교',universityId:'onsaemi_univ',region:'경북',beds:1020,nightDuty:3,payMult:0.96,internCut:63,resCut:-2,researchMult:0.95,regionSubsidy:200000,facultySlots:18,hospitalId:'hosp_onsaemi',desc:'경북권 지역 대학병원 · 경쟁률 낮음·지역 수당'},
/* C — 지역 대학병원·수련 종합병원 */
{id:'nuri',name:'누리대학교병원',tier:'C',schoolName:'누리대학교',universityId:'nuri_univ',region:'광주',beds:850,nightDuty:2.5,payMult:0.94,internCut:56,resCut:-6,researchMult:0.90,regionSubsidy:300000,facultySlots:14,hospitalId:'hosp_nuri',desc:'호남권 수련 종합병원 · 경쟁률 최저·지역 수당'},
{id:'songbaek',name:'송백대학교병원',tier:'C',schoolName:'송백대학교',universityId:'songbaek_univ',region:'강원',beds:820,nightDuty:2.5,payMult:0.93,internCut:54,resCut:-6,researchMult:0.85,regionSubsidy:300000,facultySlots:12,hospitalId:'hosp_songbaek',desc:'강원권 수련 종합병원 · 필수의료 보조금·지역 수당'},
{id:'daon',name:'다온대학교병원',tier:'C',schoolName:'다온대학교',universityId:'daon_univ',region:'전북',beds:780,nightDuty:2.5,payMult:0.92,internCut:53,resCut:-7,researchMult:0.85,regionSubsidy:300000,facultySlots:12,hospitalId:'hosp_daon',desc:'전북권 수련 종합병원 · 낮은 경쟁률·지역 수당'},
{id:'mireu',name:'미르대학교병원',tier:'C',schoolName:'미르대학교',universityId:'mireu_univ',region:'제주',beds:700,nightDuty:2,payMult:0.92,internCut:50,resCut:-8,researchMult:0.80,regionSubsidy:350000,facultySlots:10,hospitalId:'hosp_mireu',desc:'제주권 수련 종합병원 · 최저 경쟁률·최대 지역 수당'}
];
var HOSPITAL_MAP={}; HOSPITALS.forEach(function(h){HOSPITAL_MAP[h.id]=h;});

/* 대학병원 교수·보직 파이프라인 (전임의 수료 후) — 직급별 연봉·연구실적·승진 요건 */
var FACULTY_RANKS=[
{id:'clinical_asst',name:'임상조교수',icon:'👨‍⚕️',salary:8500000,monthsNeed:24,researchNeed:20,desc:'임상 진료 + 교육 · 첫 교수 임용'},
{id:'asst',name:'조교수',icon:'🧑‍⚕️',salary:10000000,monthsNeed:36,researchNeed:45,desc:'독립 진료·강의 · 연구실적 축적'},
{id:'assoc',name:'부교수',icon:'👨‍🏫',salary:11500000,monthsNeed:48,researchNeed:70,desc:'진료과 핵심 · 임상연구·학회 활동'},
{id:'prof',name:'교수',icon:'🎓',salary:14500000,monthsNeed:48,researchNeed:100,desc:'정년트랙 교수 · 연구비·학회 영향력'},
{id:'chief',name:'진료과장',icon:'🏥',salary:17500000,monthsNeed:60,researchNeed:140,desc:'진료과 운영 총괄 · 과 원장'},
{id:'director',name:'병원장',icon:'🏛️',salary:24000000,monthsNeed:null,researchNeed:0,desc:'대학병원 최고 보직 · 병원 경영'}
];

/* ───────────────────────── 공통 헬퍼 ───────────────────────── */
function Lref(){return (root&&root.RW_LIFE)||null;}
function SIM(){return (root&&root.RW_SIM)||null;}
function state(){var S=SIM();return S&&S.state?S.state:null;}
function clamp(v,a,b){v=+v;if(!isFinite(v))v=a;return v<a?a:(v>b?b:v);}
function r1(x){return Math.round(x*1000)/1000;}
function num(x){x=+x;return isFinite(x)?x:0;}
function hasDocLic(p){return !!(p&&p.certs&&p.certs.doctor_lic);}
/* [B273] 군 복무 중 수련·근무 일시 정지 공통 가드 — 군 복무(serving) 중에는 수련·당직·시험·전환·개원 액션이 모두 차단되고 수련 개월수가 동결된다 */
var MIL_PAUSE_MSG='🪖 군 복무 중 — 수련·근무 일시 정지 (전역 후 재개)';
function isMilServing(p){return !!(p&&p.military&&p.military.status==='serving');}
function milBlock(what){return {ok:false,msg:'🪖 군 복무 중에는 '+what+' 수 없습니다 — 전역 후 재개'};}
function deptOf(id){return DEPT_MAP[id]||null;}
function hospitalOf(id){return HOSPITAL_MAP[id]||null;}
function deptName(id){var d=deptOf(id);return d?d.name:(id||'-');}
function hospName(id){var h=hospitalOf(id);return h?h.name:(id||'-');}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function pct(x){return Math.round(num(x)*100);}
function fmtMan(won){var a0=Math.round(num(won));var neg=a0<0;var a=Math.abs(a0);var out;if(a>=100000000){var e=Math.floor(a/100000000),m=Math.round((a-e*100000000)/10000);out=e+'억'+(m>0?' '+m.toLocaleString('ko-KR')+'만':'');}else if(a>=10000){out=Math.round(a/10000).toLocaleString('ko-KR')+'만';}else{out=a.toLocaleString('ko-KR')+'원';}return (neg?'-':'')+out;}
function stars(n){n=clamp(Math.round(num(n)),0,5);var s='';for(var i=0;i<5;i++)s+=(i<n?'★':'☆');return s;}
function feed(s,text,kind){try{if(!s.feed)s.feed=[];s.feed.unshift({clock:s.clock,text:text,kind:kind||'info'});if(s.feed.length>90)s.feed.length=90;}catch(eF){}}
function fee(s,amount){var S=SIM();var p=s.player;var amt=Math.round(num(amount));if(amt<=0)return 0;if(num(p.cash)<amt)return -1;try{if(S&&S.cashDelta){S.cashDelta(p,-amt);}else{p.cash-=amt;}}catch(eC){}return amt;}
function advance(s,mins){var S=SIM();try{if(S&&S.advanceMinutes)S.advanceMinutes(mins);else s.clock+=mins;}catch(eA){s.clock+=mins;}}

function listDepts(filter){
  if(!filter||filter==='all')return DEPTS.slice();
  if(filter==='essential')return DEPTS.filter(function(d){return d.essential;});
  return DEPTS.filter(function(d){return d.group===filter;});
}
function listHospitals(tier){
  if(!tier||tier==='all')return HOSPITALS.slice();
  return HOSPITALS.filter(function(h){return h.tier===tier;});
}

/* 모교(의과대학) 판정 — 졸업 학위 기록의 schoolName/tier 우선, 없으면 현재 학적·schoolTier 보정 */
function homeSchool(s,p){
  var e=(p&&p.edu)||{};
  var degs=Array.isArray(e.degrees)?e.degrees:[];
  for(var i=degs.length-1;i>=0;i--){
    var d=degs[i];
    if(d&&(d.majorId==='medical'||d.major==='medical'))return {name:d.schoolName||'',tier:(d.tierId||d.schoolTier||d.tier||'')};
  }
  if(e.major==='medical'&&(e.stage==='univ'||e.stage==='grad_m'||e.stage==='grad_p')){
    var nm='';try{var S=SIM();if(S&&S.schoolNameOf)nm=S.schoolNameOf(s,e.schoolTier||'A',0);}catch(e0){}
    return {name:nm,tier:e.schoolTier||'A'};
  }
  if(hasDocLic(p)&&e.schoolTier)return {name:'',tier:e.schoolTier};
  return null;
}
/* 자교(모교) 우대 보너스 — 같은 대학병원 +0.34 · 같은 티어 타교 +0.10 · 하향 지원 +0.06 */
function schoolBonus(s,p,h){
  if(!h)return 0;
  var home=homeSchool(s,p); if(!home||!home.tier)return 0;
  if(home.name&&h.schoolName&&home.name===h.schoolName)return 0.34;
  if(home.tier===h.tier)return 0.10;
  if((TIER_RANK[h.tier]||0)<(TIER_RANK[home.tier]||0))return 0.06;
  return 0;
}
function schoolTag(s,p,h){
  var home=homeSchool(s,p); if(!home||!h)return '';
  if(home.name&&h.schoolName&&home.name===h.schoolName)return '자교';
  if(home.tier&&home.tier===h.tier)return '동일 티어';
  if((TIER_RANK[h.tier]||0)<(TIER_RANK[home.tier]||0))return '하향 지원';
  return '타교';
}
function homeHospital(s,p){
  var home=homeSchool(s,p);
  if(home&&home.name){for(var i=0;i<HOSPITALS.length;i++)if(HOSPITALS[i].schoolName===home.name)return HOSPITALS[i].id;}
  if(home&&home.tier){for(var j=0;j<HOSPITALS.length;j++)if(HOSPITALS[j].tier===home.tier)return HOSPITALS[j].id;}
  return 'gaon';
}

/* ───────────────────────── 상태 초기화·구세이브 호환 ───────────────────────── */
function ensureMed(s,p){
  if(!p)return null;
  if(!p.med||typeof p.med!=='object')p.med={};
  var m=p.med;
  if(!m.ui||typeof m.ui!=='object')m.ui={group:'all',hospTier:'all',hospital:null,dept:null};
  if(!m.ui.group)m.ui.group='all';
  if(!m.ui.hospTier)m.ui.hospTier='all';
  if(hasDocLic(p))syncLegacy(s,p);
  return m;
}
/* 기존 의사 직업 사다리(applyJob·구세이브)와 모듈 상태를 잇는 브리지 */
function syncLegacy(s,p){
  if(!p)return;
  if(!p.med||typeof p.med!=='object')p.med={};
  var m=p.med;
  if(!m.ui||typeof m.ui!=='object')m.ui={group:'all',hospTier:'all',hospital:null,dept:null};
  var j=p.job;
  if(!j||j.id!=='doctor')return;
  var idx=j.rankIdx||0;
  var since=(typeof j.since==='number'&&isFinite(j.since))?j.since:s.clock;
  if(idx>=2){
    if(!m.specialist){
      var depId=(m.specialist&&m.specialist.deptId)||(m.residency&&m.residency.deptId)||(m.ui&&m.ui.dept)||'internal';
      var dep=deptOf(depId)||DEPTS[0];
      m.specialist={deptId:dep.id,name:dep.name,boardAt:since,hospitalId:(m.residency&&m.residency.hospitalId)||homeHospital(s,p),legacy:true};
    }
    if(idx>=4)m.ownerSince=m.ownerSince||since;
  }else if(idx===1){
    if(!m.intern||!m.intern.done){m.intern={hospitalId:(m.intern&&m.intern.hospitalId)||homeHospital(s,p),startClock:(m.intern&&m.intern.startClock)||since,done:true,doneAt:since,eval:(m.intern&&m.intern.eval)||40};p.flags.medClinicalDone=true;}
    if(!m.residency)m.residency={deptId:(m.ui&&m.ui.dept)||'internal',hospitalId:m.intern.hospitalId,startClock:since,done:false,eval:m.intern.eval||40,nightShifts:0};
  }else if(idx===0){
    if(!m.intern)m.intern={hospitalId:(m.ui&&m.ui.hospital)||homeHospital(s,p),startClock:since,done:false,eval:0,nightShifts:0};
  }
}

/* ───────────────────────── 진행 상태 ───────────────────────── */
function monthsSince(s,startClock){return Math.max(0,Math.floor((num(s&&s.clock)-num(startClock))/MONTH));}
function statusOf(s,p){
  var m=(p&&p.med)||{};
  var out={code:'gp',label:'일반의 (GP)',deptId:null,hospitalId:null,months:0,need:0,progress:0};
  if(m.faculty){
    var fr=FACULTY_RANKS[m.faculty.rankIdx]||FACULTY_RANKS[0];
    out.code='faculty';out.rankIdx=m.faculty.rankIdx||0;out.deptId=m.faculty.deptId;out.hospitalId=m.faculty.hospitalId;
    out.label=fr.name+' — '+deptName(m.faculty.deptId)+' · '+hospName(m.faculty.hospitalId);
    out.months=monthsSince(s,m.faculty.since);
    var nf=FACULTY_RANKS[(m.faculty.rankIdx||0)+1];
    out.need=nf?nf.monthsNeed:null;out.research=Math.round(m.faculty.research||0);out.papers=m.faculty.papers||0;
    out.progress=(nf&&nf.monthsNeed)?clamp(out.months/nf.monthsNeed*100,0,100):100;
    return out;
  }
  if(m.fellow){
    var fd=deptOf(m.fellow.deptId)||DEPTS[0];
    out.deptId=m.fellow.deptId;out.hospitalId=m.fellow.hospitalId;
    out.months=monthsSince(s,m.fellow.startClock);out.need=fd.fellowMonths;out.research=Math.round(m.fellow.research||0);
    out.progress=clamp(out.months/Math.max(1,fd.fellowMonths)*100,0,100);
    if(!m.fellow.done){
      out.code='fellow';out.label='전임의(펠로우) — '+fd.name+' · '+hospName(m.fellow.hospitalId);
      return out;
    }
    /* 전임의 수료 후: 교수 임용 대기(fellowDone) — 교수직 사임·봉직의·개원의 전환 후에는 아래 전문의 분기로 */
    if(!(m.leftFaculty||(p&&p.job&&p.job.id==='doctor'&&(p.job.rankIdx||0)>=4))){
      out.code='fellowDone';out.label='전임의 수료 — '+fd.name+' · '+hospName(m.fellow.hospitalId)+' · 교수 임용 지원 가능';out.progress=100;
      return out;
    }
  }
  if(m.specialist){
    var j=p&&p.job&&p.job.id==='doctor'?(p.job.rankIdx||0):0;
    var spd=deptOf(m.specialist.deptId)||DEPTS[0];
    out.deptId=m.specialist.deptId;out.hospitalId=m.specialist.hospitalId;
    if(j>=4){out.code='owner';out.label=spd.name+' 개원의 (원장)';}
    else if(j>=3){out.code='staff';out.label=spd.name+' 봉직의·과장';}
    else{out.code='specialist';out.label=spd.name+' 전문의 (페이닥터)';}
    out.boardAt=m.specialist.boardAt;out.progress=100;
    return out;
  }
  if(m.residency){
    var rd=deptOf(m.residency.deptId)||DEPTS[0];
    out.deptId=m.residency.deptId;out.hospitalId=m.residency.hospitalId;
    out.months=monthsSince(s,m.residency.startClock);out.need=rd.residencyMonths;
    out.progress=clamp(out.months/Math.max(1,rd.residencyMonths)*100,0,100);
    if(m.residency.done){out.code='resDone';out.label='레지던트 수료 — '+rd.name+' ('+rd.residencyMonths+'개월) · 전문의 시험 대기';out.progress=100;}
    else{out.code='resident';out.label='레지던트 — '+rd.name+' · '+hospName(m.residency.hospitalId);}
    return out;
  }
  if(m.intern){
    var hh=hospitalOf(m.intern.hospitalId);
    out.hospitalId=m.intern.hospitalId;out.months=monthsSince(s,m.intern.startClock);out.need=INTERN_MONTHS;
    out.progress=clamp(out.months/INTERN_MONTHS*100,0,100);
    if(m.intern.done){out.code='internDone';out.label='인턴 수료 — '+hospName(m.intern.hospitalId)+' · 레지던트 지원 대기';out.progress=100;}
    else{out.code='intern';out.label='인턴 '+out.months+'/'+INTERN_MONTHS+'개월 — '+hospName(m.intern.hospitalId);}
    return out;
  }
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
function internChance(s,p,hospitalId){
  var h=hospitalOf(hospitalId); if(!h)return 0;
  var m=ensureMed(s,p);
  var score=num(p.stats.knowledge)+num(p.stats.health)*0.25+num(p.stats.charm)*0.15;
  var cut=num(h.internCut)||60;
  return r1(clamp(0.5+(score-cut)/70+schoolBonus(s,p,h),0.05,0.95));
}
function resChance(s,p,deptId,hospitalId){
  var dep=deptOf(deptId),h=hospitalOf(hospitalId); if(!dep||!h)return 0;
  var m=ensureMed(s,p);
  var evalN=(m.intern&&m.intern.eval)?m.intern.eval:30;
  var score=num(p.stats.knowledge)+evalN*0.35+num(p.stats.health)*0.15+num(p.stats.charm)*0.10;
  var cut=dep.reqScore+(num(h.resCut)||0);
  var bonus=schoolBonus(s,p,h)+((m.intern&&m.intern.hospitalId===h.id)?0.18:0)+(dep.essential?0.15:0);
  return r1(clamp(0.5+(score-cut)/70+bonus,0.05,0.95));
}
function boardChance(s,p){
  var m=ensureMed(s,p); if(!m.residency||!m.residency.done)return 0;
  var dep=deptOf(m.residency.deptId)||DEPTS[0];
  var ev=(m.residency.eval!=null?m.residency.eval:40);
  var prep=num(m.boardPrep);
  return r1(clamp(dep.boardPass+(num(p.stats.knowledge)-60)*0.004+(ev-50)*0.002+prep*0.006,0.15,0.95));
}
function fellowChance(s,p,hospitalId){
  var h=hospitalOf(hospitalId); if(!h)return 0;
  var m=ensureMed(s,p);
  var sameH=(m.residency&&m.residency.hospitalId===h.id)?0.10:0;
  return r1(clamp(0.55+(num(p.stats.knowledge)-60)*0.004+(num(h.researchMult)-1)*0.15+sameH,0.2,0.95));
}
function facultyChance(s,p){
  var m=ensureMed(s,p); if(!m.fellow)return 0;
  var h=hospitalOf(m.fellow.hospitalId)||HOSPITALS[0];
  var dep=deptOf(m.fellow.deptId)||DEPTS[0];
  return r1(clamp(0.50+num(m.fellow.research)*0.004+(num(p.stats.knowledge)-60)*0.004+(num(h.researchMult)-1)*0.20+(dep.popularity-3)*0.02,0.15,0.95));
}

/* ───────────────────────── 인턴 (12개월) ───────────────────────── */
function applyIntern(s,p,hospitalId){
  var m=ensureMed(s,p); var h=hospitalOf(hospitalId);
  if(!hasDocLic(p))return {ok:false,msg:'의사 면허(doctor_lic)가 필요합니다'};
  if(!h)return {ok:false,msg:'수련병원을 선택하세요'};
  if(m.specialist)return {ok:false,msg:'이미 전문의 — 인턴 지원 대상이 아닙니다'};
  if(m.intern&&!m.intern.done)return {ok:false,msg:'이미 인턴 수련 중입니다 ('+monthsSince(s,m.intern.startClock)+'/'+INTERN_MONTHS+'개월)'};
  if(m.intern&&m.intern.done)return {ok:false,msg:'이미 인턴을 수료했습니다 — 레지던트 지원을 이용하세요'};
  if(isMilServing(p))return milBlock('인턴 지원을 할');
  if(p.job&&p.job.id!=='doctor')return {ok:false,msg:'재직 중에는 인턴 지원을 할 수 없습니다 — 먼저 퇴사하세요'};
  if(p.prisonUntil&&p.prisonUntil>s.clock)return {ok:false,msg:'수감 중에는 지원할 수 없습니다'};
  if(p.edu&&p.edu.stage==='univ'&&!(p.edu.leave&&p.edu.leave.active))return {ok:false,msg:'재학 중에는 인턴 지원을 할 수 없습니다 (졸업 후)'};
  var ch=internChance(s,p,h.id);
  if(!rollChance(ch)){m.internFails=(m.internFails||0)+1;var fm='❌ 인턴 불합격 — '+h.name+' (합격 확률 '+pct(ch)+'% · 지식·건강·매력을 올려 재도전)';feed(s,fm,'warn');return {ok:false,msg:fm};}
  if(!p.job)p.job={id:'doctor',rankIdx:0,months:0,perf:0,dept:null,since:s.clock};
  else{p.job.rankIdx=0;p.job.months=0;p.job.perf=0;}
  m.intern={hospitalId:h.id,startClock:s.clock,done:false,eval:0,nightShifts:0};
  m.ui.hospital=h.id;
  var msg='✅ 인턴 합격 — '+h.name+' ('+TIER_NAMES[h.tier]+' · '+schoolTag(s,p,h)+' · 12개월 수련 시작 · 인턴 월급 약 '+fmtMan(estInternPay(s,p,h))+'원)';
  feed(s,'🏥 '+msg,'good');
  return {ok:true,msg:msg,chance:ch};
}

/* ───────────────────────── 레지던트 (36/48개월) ───────────────────────── */
function applyResidency(s,p,deptId,hospitalId){
  var m=ensureMed(s,p); var dep=deptOf(deptId); var h=hospitalOf(hospitalId||m.intern&&m.intern.hospitalId||m.ui.hospital);
  if(!hasDocLic(p))return {ok:false,msg:'의사 면허(doctor_lic)가 필요합니다'};
  if(m.specialist)return {ok:false,msg:'이미 전문의 — 레지던트 지원 대상이 아닙니다'};
  if(!(m.intern&&m.intern.done))return {ok:false,msg:'인턴 12개월을 수료한 뒤 레지던트에 지원할 수 있습니다'};
  if(m.residency&&!m.residency.done)return {ok:false,msg:'이미 레지던트 수련 중입니다 ('+deptName(m.residency.deptId)+' '+monthsSince(s,m.residency.startClock)+'/'+((deptOf(m.residency.deptId)||DEPTS[0]).residencyMonths)+'개월)'};
  if(m.residency&&m.residency.done)return {ok:false,msg:'이미 레지던트를 수료했습니다 — 전문의 자격시험에 응시하세요'};
  if(!dep)return {ok:false,msg:'전문과목을 선택하세요'};
  if(!h)return {ok:false,msg:'수련병원을 선택하세요'};
  if(isMilServing(p))return milBlock('레지던트 지원을 할');
  if(p.job&&p.job.id!=='doctor')return {ok:false,msg:'재직 중에는 레지던트 지원을 할 수 없습니다 — 먼저 퇴사하세요'};
  if(num(p.stats.knowledge)<dep.reqKnowledge)return {ok:false,msg:'지식 요건 미달 — '+dep.name+' 최소 지식 '+dep.reqKnowledge+' (현재 '+Math.floor(num(p.stats.knowledge))+')'};
  var ch=resChance(s,p,dep.id,h.id);
  if(!rollChance(ch)){m.resFails=(m.resFails||0)+1;var rr='❌ '+dep.name+' 레지던트 불합격 — '+h.name+' (합격 확률 '+pct(ch)+'% · 인기과 경쟁·지식 컷 확인)';feed(s,rr,'warn');return {ok:false,msg:rr};}
  if(!p.job)p.job={id:'doctor',rankIdx:1,months:0,perf:0,dept:null,since:s.clock};
  else{p.job.rankIdx=1;p.job.months=0;p.job.perf=0;}
  m.residency={deptId:dep.id,hospitalId:h.id,startClock:s.clock,done:false,eval:(m.intern.eval||0),nightShifts:0};
  m.boardPrep=num(m.boardPrep);
  m.ui.dept=dep.id;m.ui.hospital=h.id;
  var msg='🎓 레지던트 합격 — '+dep.name+' · '+h.name+' ('+dep.residencyMonths+'개월 · '+dep.yearsNote+' · 경쟁도 '+stars(dep.popularity)+(dep.essential?' · 필수의료 보조금 월 '+fmtMan(ESSENTIAL_GRANT)+'원':'')+' · 자격 '+schoolTag(s,p,h)+(m.intern.hospitalId===h.id?'·자병원':'')+')';
  feed(s,'🏥 '+msg,'good');
  return {ok:true,msg:msg,chance:ch};
}

/* ───────────────────────── 전문의 자격시험 (응시료·재수 1년) ───────────────────────── */
function boardExam(s,p){
  var m=ensureMed(s,p);
  if(isMilServing(p))return milBlock('전문의 시험에 응시할');
  if(!m.residency||!m.residency.done)return {ok:false,msg:'레지던트 수련을 수료한 뒤 전문의 시험에 응시할 수 있습니다'};
  if(m.specialist)return {ok:false,msg:'이미 전문의 자격을 취득했습니다'};
  if(m.boardFailUntil&&s.clock<m.boardFailUntil){
    var left=Math.max(0,Math.ceil((m.boardFailUntil-s.clock)/DAY));
    return {ok:false,msg:'전문의 시험 불합격 — 내년 재응시 가능 (D-'+left+'일 남음)'};
  }
  var dep=deptOf(m.residency.deptId)||DEPTS[0];
  var paid=fee(s,BOARD_FEE);
  if(paid<0)return {ok:false,msg:'응시료 '+fmtMan(BOARD_FEE)+'원이 부족합니다 (현금 부족)'};
  p.lifetime&&(p.lifetime.spent=(p.lifetime.spent||0)+BOARD_FEE);
  var ch=boardChance(s,p);
  if(!rollChance(ch)){
    m.boardFails=(m.boardFails||0)+1;
    m.boardFailUntil=s.clock+YEAR;
    var fm='❌ '+dep.name+' 전문의 시험 불합격 — 내년 재응시 (합격 예상 '+pct(ch)+'% · 수련·당직으로 준비도·지식을 올리세요 · 응시료 '+fmtMan(BOARD_FEE)+'원)';
    feed(s,fm,'warn');
    return {ok:false,msg:fm,chance:ch};
  }
  m.specialist={deptId:dep.id,name:dep.name,boardAt:s.clock,hospitalId:m.residency.hospitalId,score:pct(ch)};
  m.boardFailUntil=0;m.boardPrep=0;
  if(p.job&&p.job.id==='doctor'){p.job.rankIdx=2;p.job.months=0;p.job.perf=0;}
  try{var S=SIM();if(S&&S.addStat){S.addStat(p,'knowledge',2);}}catch(eK){}
  var msg='🏅 전문의 자격 취득 — '+dep.name+' 전문의 (보건복지부 인정 26개 전문과목) · 페이닥터·봉직의 '+fmtMan(dep.staffSalary)+'원 · 개원 수익 ×'+dep.clinicYield+' · 닥터론 한도 2억 개방';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}

/* ───────────────────────── 수련 중 활동: 당직·수련 집중 ───────────────────────── */
function nightDuty(s,p){
  var m=ensureMed(s,p);var st=statusOf(s,p);
  if(isMilServing(p))return milBlock('당직을 설');
  if(st.code!=='intern'&&st.code!=='resident')return {ok:false,msg:'인턴·레지던트 수련 중에만 당직을 설 수 있습니다'};
  if(m.lastNightDutyAt&&s.clock-m.lastNightDutyAt<12*60)return {ok:false,msg:'당직은 12시간에 한 번만 설 수 있습니다'};
  advance(s,480);
  m.lastNightDutyAt=s.clock;
  var h=hospitalOf(st.hospitalId)||HOSPITALS[0];
  var gain=(st.code==='resident'?4:3);
  if(st.code==='resident'&&m.residency){m.residency.eval=clamp(num(m.residency.eval)+gain,0,100);m.residency.nightShifts=(m.residency.nightShifts||0)+1;}
  else if(m.intern){m.intern.eval=clamp(num(m.intern.eval)+gain,0,100);m.intern.nightShifts=(m.intern.nightShifts||0)+1;}
  try{p.needs.stress=clamp(num(p.needs.stress)+8,0,100);}catch(eS){}
  try{var S=SIM();if(S&&S.addStat){S.addStat(p,'knowledge',0.03);}}catch(eK){}
  try{var S2=SIM();if(S2&&S2.cashDelta){S2.cashDelta(p,NIGHT_DUTY_PAY);p.lifetime&&(p.lifetime.earned=(p.lifetime.earned||0)+NIGHT_DUTY_PAY);}}catch(eC){}
  var msg='🌙 당직 근무 — '+h.name+' ('+hospName(st.hospitalId)+' · 당직 강도 '+stars(h.nightDuty)+') · 당직비 '+fmtMan(NIGHT_DUTY_PAY)+'원 · 스트레스 +8 · 수련 평가 +'+gain;
  feed(s,msg,'info');
  return {ok:true,msg:msg};
}
function trainStudy(s,p){
  var m=ensureMed(s,p);var st=statusOf(s,p);
  if(isMilServing(p))return milBlock('수련 집중을 할');
  if(!canTrainStudy(st))return {ok:false,msg:'수련·전문의 시험 준비 단계에서만 수련 집중이 가능합니다'};
  if(m.lastTrainAt&&s.clock-m.lastTrainAt<6*60)return {ok:false,msg:'수련 집중은 6시간에 한 번만 가능합니다'};
  advance(s,240);
  m.lastTrainAt=s.clock;
  try{p.needs.stress=clamp(num(p.needs.stress)+4,0,100);}catch(eS){}
  try{var S=SIM();if(S&&S.addStat){S.addStat(p,'knowledge',0.12);}}catch(eK){}
  if(m.residency&&!m.residency.done)m.residency.eval=clamp(num(m.residency.eval)+1,0,100);
  m.boardPrep=clamp(num(m.boardPrep)+5,0,100);
  var msg='📚 수련 집중 4시간 — 지식 +0.12 · 전문의 시험 준비도 '+Math.round(num(m.boardPrep))+'% · 스트레스 +4';
  feed(s,msg,'info');
  return {ok:true,msg:msg};
}

/* ───────────────────────── 전문의 이후 ① 봉직의·개원의 / ② 전임의→교수 ───────────────────────── */
function toStaff(s,p){
  var m=ensureMed(s,p);var st=statusOf(s,p);
  if(isMilServing(p))return milBlock('봉직의로 전환할');
  if(!m.specialist)return {ok:false,msg:'전문의 자격 취득 후 봉직의로 전환할 수 있습니다'};
  if(m.faculty)return {ok:false,msg:'교수직 재직 중입니다 — 교수직 사임 후 봉직의로 전환하세요'};
  if(m.fellow&&!m.fellow.done)return {ok:false,msg:'전임의(펠로우) 수련 중에는 봉직의로 전환할 수 없습니다'};
  if(!p.job||p.job.id!=='doctor')return {ok:false,msg:'의사로 재직 중일 때 전환할 수 있습니다'};
  if(p.job.rankIdx===3)return {ok:false,msg:'이미 봉직의·과장입니다'};
  if(p.job.rankIdx>=4)return {ok:false,msg:'이미 개원의입니다'};
  p.job.rankIdx=3;p.job.months=0;p.job.perf=0;
  var dep=deptOf(m.specialist.deptId)||DEPTS[0];
  var msg='🩺 봉직의·과장 전환 — '+dep.name+' 봉직의 (기본 월 '+fmtMan(dep.staffSalary*1.15)+'원 · 병원 봉직)';
  feed(s,msg,'good');
  return {ok:true,msg:msg};
}
function openClinic(s,p){
  var m=ensureMed(s,p);var st=statusOf(s,p);
  if(isMilServing(p))return milBlock('개원의로 전환할');
  if(!m.specialist)return {ok:false,msg:'전문의 자격 취득 후 개원의로 전환할 수 있습니다 (일반의는 별도 개원)'};
  if(m.fellow&&!m.fellow.done)return {ok:false,msg:'전임의 수련 중에는 개원할 수 없습니다 — 수료 후 선택하세요'};
  if(p.job&&p.job.id!=='doctor')return {ok:false,msg:'의사로 재직 중일 때 전환할 수 있습니다'};
  if(m.faculty){m.leftFaculty={hospitalId:m.faculty.hospitalId,deptId:m.faculty.deptId,rankIdx:m.faculty.rankIdx,at:s.clock};m.faculty=null;}
  if(!p.job)p.job={id:'doctor',rankIdx:4,months:0,perf:0,dept:null,since:s.clock};
  else{p.job.rankIdx=4;p.job.months=0;p.job.perf=0;}
  m.ownerSince=s.clock;
  var dep=deptOf(m.specialist.deptId)||DEPTS[0];
  var msg='🏥 개원의 전환 — '+dep.name+' '+dep.clinicName+' (개원 수익 ×'+dep.clinicYield+' · 개원 비용/장비 ×'+dep.clinicCost+' · 개원 예상 월 순익 '+(dep.clinicNet>=0?'+':'-')+fmtMan(Math.abs(dep.clinicNet))+'원 · 닥터론 한도 최대 5억 개방 · [사업/금융 → 새 사업 → 의료]에서 의원 개업)';
  if(dep.clinicViable===false){msg='⚠️ 병원 봉직 권장 과목 — '+dep.name+' 동네 의원은 적자 구조입니다 (표준 예상 월 '+fmtMan(dep.clinicNet)+'원 · 마진 '+dep.clinicMargin+'%) · 권장: '+(dep.altTrack||'대학병원·종합병원 봉직')+' · '+msg;feed(s,msg,'warn');return {ok:true,msg:msg,warn:true};}
  feed(s,msg,'good');
  return {ok:true,msg:msg};
}
function applyFellow(s,p,hospitalId){
  var m=ensureMed(s,p);var st=statusOf(s,p);var h=hospitalOf(hospitalId);
  if(isMilServing(p))return milBlock('전임의(펠로우)에 지원할');
  if(!m.specialist)return {ok:false,msg:'전문의 자격 취득 후 전임의(펠로우)에 지원할 수 있습니다'};
  if(m.faculty)return {ok:false,msg:'이미 교수로 재직 중입니다'};
  if(m.fellow&&!m.fellow.done)return {ok:false,msg:'이미 전임의 수련 중입니다'};
  if(m.fellow&&m.fellow.done)return {ok:false,msg:'전임의를 수료했습니다 — 대학병원 교수 임용에 지원하세요'};
  if(!p.job||p.job.id!=='doctor'||p.job.rankIdx<2||p.job.rankIdx>=4)return {ok:false,msg:'전문의(페이닥터·봉직의)로 재직 중일 때 전임의에 지원할 수 있습니다'};
  if(!h)return {ok:false,msg:'전임의 수련병원을 선택하세요'};
  var dep=deptOf(m.specialist.deptId)||DEPTS[0];
  var ch=fellowChance(s,p,h.id);
  if(!rollChance(ch)){var ff='❌ 전임의 불합격 — '+h.name+' '+dep.name+' (합격 확률 '+pct(ch)+'% · 지식·연구 인프라 확인)';feed(s,ff,'warn');return {ok:false,msg:ff};}
  m.fellow={hospitalId:h.id,deptId:dep.id,startClock:s.clock,done:false,research:0,papers:0,nightShifts:0};
  m.ui.hospital=h.id;
  var msg='🔬 전임의(펠로우) 합격 — '+h.name+' '+dep.name+' ('+dep.fellowMonths+'개월 · 세부전문의 수련 · 월급 약 '+fmtMan(Math.round(dep.staffSalary*0.40*h.payMult))+'원 · 논문·임상연구로 교수 임용 가점)';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}
function applyFaculty(s,p){
  var m=ensureMed(s,p);var st=statusOf(s,p);
  if(isMilServing(p))return milBlock('대학병원 교수 임용에 지원할');
  if(m.faculty)return {ok:false,msg:'이미 교수로 재직 중입니다'};
  if(!m.specialist)return {ok:false,msg:'전문의 자격이 필요합니다'};
  if(!m.fellow||!m.fellow.done)return {ok:false,msg:'전임의(펠로우) 수료 후 대학병원 교수 임용에 지원할 수 있습니다'};
  if(!p.job||p.job.id!=='doctor')return {ok:false,msg:'의사로 재직 중일 때 지원할 수 있습니다'};
  var h=hospitalOf(m.fellow.hospitalId)||HOSPITALS[0];
  var dep=deptOf(m.fellow.deptId)||DEPTS[0];
  var ch=facultyChance(s,p);
  if(!rollChance(ch)){m.facultyFails=(m.facultyFails||0)+1;var ff='❌ 대학병원 교수 임용 불합격 — '+h.name+' '+dep.name+' (합격 확률 '+pct(ch)+'% · 논문·연구실적을 늘려 재지원)';feed(s,ff,'warn');return {ok:false,msg:ff,chance:ch};}
  m.faculty={hospitalId:h.id,deptId:dep.id,rankIdx:0,since:s.clock,research:num(m.fellow.research),papers:num(m.fellow.papers)};
  var fr=FACULTY_RANKS[0];
  var msg='👨‍🏫 대학병원 교수 임용 — '+h.name+' '+dep.name+' '+fr.name+' (연봉 '+fmtMan(Math.round(fr.salary*h.payMult))+'원 · 논문·임상연구로 조교수→부교수→교수→진료과장→병원장 승진)';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}
function research(s,p){
  var m=ensureMed(s,p);
  if(isMilServing(p))return milBlock('논문·임상연구를 진행할');
  var holder=null;
  if(m.faculty)holder=m.faculty; else if(m.fellow&&!m.fellow.done)holder=m.fellow;
  if(!holder)return {ok:false,msg:'전임의·교수 재직 중에만 논문·임상연구를 진행할 수 있습니다'};
  if(m.lastResearchAt&&s.clock-m.lastResearchAt<12*60)return {ok:false,msg:'논문·임상연구는 12시간에 한 번만 진행할 수 있습니다'};
  advance(s,240);
  m.lastResearchAt=s.clock;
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
function promoteFaculty(s,p){
  var m=ensureMed(s,p);
  if(isMilServing(p))return milBlock('교수 승진 심사를 받을');
  if(!m.faculty)return {ok:false,msg:'대학병원 교수로 재직 중일 때 승진 심사를 받을 수 있습니다'};
  var r=m.faculty.rankIdx||0;
  if(r>=FACULTY_RANKS.length-1)return {ok:false,msg:'이미 병원장 — 최고 보직입니다'};
  if(m.facPromoteFailUntil&&s.clock<m.facPromoteFailUntil){return {ok:false,msg:'승진 심사 재신청 대기 (D-'+Math.max(0,Math.ceil((m.facPromoteFailUntil-s.clock)/DAY))+'일)'};}
  var nx=FACULTY_RANKS[r+1];
  var months=monthsSince(s,m.faculty.since);
  if(months<nx.monthsNeed)return {ok:false,msg:nx.name+' 승진 심사 — 재직 기간 부족 ('+months+'/'+nx.monthsNeed+'개월)'};
  if(num(m.faculty.research)<nx.researchNeed)return {ok:false,msg:nx.name+' 승진 심사 — 연구실적 부족 ('+Math.round(num(m.faculty.research))+'/'+nx.researchNeed+' · 논문·임상연구 필요)'};
  var h=hospitalOf(m.faculty.hospitalId)||HOSPITALS[0];
  var ch=r1(clamp(0.55+(num(m.faculty.research)-nx.researchNeed)*0.005+(num(p.stats.knowledge)-60)*0.003+(num(h.researchMult)-1)*0.15,0.2,0.95));
  if(!rollChance(ch)){m.facPromoteFailUntil=s.clock+6*MONTH;var fm='❌ '+nx.name+' 승진 심사 불합격 (합격 확률 '+pct(ch)+'%) — 6개월 후 재신청 · 연구실적 보강';feed(s,fm,'warn');return {ok:false,msg:fm};}
  m.faculty.rankIdx=r+1;m.faculty.since=s.clock;m.facPromoteFailUntil=0;
  var msg='🎉 '+nx.name+' 승진 — '+h.name+' '+deptName(m.faculty.deptId)+' (연봉 '+fmtMan(Math.round(nx.salary*h.payMult))+'원 · '+nx.desc+')';
  feed(s,msg,'good');
  return {ok:true,msg:msg,chance:ch};
}
function leaveFaculty(s,p){
  var m=ensureMed(s,p);
  if(isMilServing(p))return milBlock('교수직 사임을 할');
  if(!m.faculty)return {ok:false,msg:'대학병원 교수로 재직 중이 아닙니다'};
  m.leftFaculty={hospitalId:m.faculty.hospitalId,deptId:m.faculty.deptId,rankIdx:m.faculty.rankIdx,at:s.clock};
  m.faculty=null;
  var msg='🚪 교수직 사임 — 봉직의·개원의 자유 진로 선택 가능 (전문의 자격 유지)';
  feed(s,msg,'info');
  return {ok:true,msg:msg};
}

/* [B273] 군 복무(군 휴직) 중 수련 개월수 동결 — 복무 기간만큼 진행 시각(startClock·since)을 뒤로 밀어 개월수·승진 재직기간을 멈춘다 */
function milHasActiveTrain(m){return !!((m.intern&&!m.intern.done)||(m.residency&&!m.residency.done)||(m.fellow&&!m.fellow.done)||m.faculty);}
function milShiftActive(m,ms){
  if(!m||!(ms>0))return;
  if(m.intern&&!m.intern.done&&typeof m.intern.startClock==='number')m.intern.startClock+=ms;
  if(m.residency&&!m.residency.done&&typeof m.residency.startClock==='number')m.residency.startClock+=ms;
  if(m.fellow&&!m.fellow.done&&typeof m.fellow.startClock==='number')m.fellow.startClock+=ms;
  if(m.faculty&&typeof m.faculty.since==='number')m.faculty.since+=ms;
}
/* ───────────────────────── 일일 틱 (수료 판정·전공의 스트레스·당직) ───────────────────────── */
function dailyTick(s,d){
  var p=s&&s.player;if(!p)return;
  if(!hasDocLic(p))return;
  var m=p.med;if(!m||typeof m!=='object')return;
  syncLegacy(s,p);
  /* [B273] 군 복무 중에는 수련·근무 일시 정지(군 휴직) — 개월수·재직기간 동결, 수료 판정·스트레스·야간 당직 알림 스킵. 전역 후 이어서 재개 */
  if(isMilServing(p)){
    if(!milHasActiveTrain(m))return;
    if(!m.milPause){m.milPause={last:s.clock};var milStart=(p.military&&typeof p.military.startClock==='number')?p.military.startClock:s.clock;var milD0=Math.max(0,num(s.clock)-num(milStart));if(milD0>0)milShiftActive(m,milD0);}
    else{var milD1=Math.max(0,num(s.clock)-num(m.milPause.last));m.milPause.last=s.clock;if(milD1>0)milShiftActive(m,milD1);}
    return;
  }
  if(m.milPause){
    var milD2=Math.max(0,num(s.clock)-num(m.milPause.last));delete m.milPause;
    if(milD2>0)milShiftActive(m,milD2);
    feed(s,'🪖 군 복무 종료 — 군 휴직 해제, 수련·근무 재개 (복무 기간만큼 수련 개월수를 일시 정지하고 이어서 진행합니다)','good');
  }
  /* 인턴 12개월 수료 → medClinicalDone (군의관·공보의 대위 자동 연동) */
  if(m.intern&&!m.intern.done&&(s.clock-m.intern.startClock)>=INTERN_MONTHS*MONTH){
    m.intern.done=true;m.intern.doneAt=s.clock;p.flags.medClinicalDone=true;
    feed(s,'🎖️ 인턴 수료 — '+hospName(m.intern.hospitalId)+' 12개월 임상수련 완료 · 군의관·공보의 대위 임관 자격(medClinicalDone) 충족 · 레지던트 지원 가능','good');
  }
  /* 레지던트 36/48개월 수료 */
  if(m.residency&&!m.residency.done){
    var rd=deptOf(m.residency.deptId)||DEPTS[0];
    if((s.clock-m.residency.startClock)>=rd.residencyMonths*MONTH){
      m.residency.done=true;m.residency.doneAt=s.clock;
      feed(s,'🎓 레지던트 수료 — '+rd.name+' '+rd.residencyMonths+'개월 수련 완료 · 전문의 자격시험 응시 가능 (응시료 '+fmtMan(BOARD_FEE)+'원)','good');
    }
  }
  /* 전임의 12/24개월 수료 */
  if(m.fellow&&!m.fellow.done){
    var fd=deptOf(m.fellow.deptId)||DEPTS[0];
    if((s.clock-m.fellow.startClock)>=fd.fellowMonths*MONTH){
      m.fellow.done=true;m.fellow.doneAt=s.clock;p.flags.medFellowDone=true;
      m.fellow.research=num(m.fellow.research)+10;
      feed(s,'🔬 전임의(펠로우) 수료 — '+fd.name+' 세부전문의 · 연구실적 +10 · 대학병원 교수 임용 지원 가능','good');
    }
  }
  /* 수련 중 스트레스·당직 부담 (일할 누적) */
  var monthly=0;
  if(m.intern&&!m.intern.done){var hi=hospitalOf(m.intern.hospitalId)||HOSPITALS[0];monthly=2.8+num(hi.nightDuty)*0.8;}
  else if(m.residency&&!m.residency.done){var hr=hospitalOf(m.residency.hospitalId)||HOSPITALS[0];var rdep=deptOf(m.residency.deptId)||DEPTS[0];monthly=(2.8+num(hr.nightDuty)*0.8)*(rdep.essential?1.15:1);}
  else if(m.fellow&&!m.fellow.done){monthly=3.2;}
  if(monthly>0){
    try{p.needs.stress=clamp(num(p.needs.stress)+monthly/30.44,0,100);}catch(eSt){}
    /* 당직 알림(하루 3% 내외) */
    if(Math.random()<0.03){
      var hn=(m.intern&&hospitalOf(m.intern.hospitalId))||(m.residency&&hospitalOf(m.residency.hospitalId))||null;
      feed(s,'🌙 야간 당직 — '+(hn?hn.name:'수련병원')+' 응급·병동 호출 (스트레스 누적 · 당직 서기로 수련 평가를 올릴 수 있습니다)','warn');
    }
  }
}

/* ───────────────────────── 경제 연동 훅 ───────────────────────── */
function estInternPay(s,p,h){h=h||HOSPITALS[0];return Math.round(3400000*num(h.payMult)+num(h.regionSubsidy||0));}
function payBase(s,rk){
  var p=s&&s.player;if(!p||!p.job||p.job.id!=='doctor')return null;
  /* [B273] 군 복무 중에는 의사 직업이 군 휴직(무급) — 민간 월급(인턴·레지던트·전임의·교수·봉직·개원 정산) 0원, 군인(군의관·공보의) 월급은 engine-sim serving 블록에서만 1회 지급 */
  if(isMilServing(p))return 0;
  var m=ensureMed(s,p);if(!m)return null;
  var idx=p.job.rankIdx||0;
  if(m.faculty){
    var fr=FACULTY_RANKS[m.faculty.rankIdx]||FACULTY_RANKS[0];
    var fh=hospitalOf(m.faculty.hospitalId)||HOSPITALS[0];
    return Math.round(fr.salary*num(fh.payMult)+num(fh.regionSubsidy||0));
  }
  if(m.fellow&&!m.fellow.done){
    var fd=deptOf(m.fellow.deptId)||DEPTS[0];var fh2=hospitalOf(m.fellow.hospitalId)||HOSPITALS[0];
    return Math.round(fd.staffSalary*0.40*num(fh2.payMult)+num(fh2.regionSubsidy||0));
  }
  if(idx>=2&&m.specialist){
    var sd=deptOf(m.specialist.deptId)||DEPTS[0];
    var sh=hospitalOf(m.specialist.hospitalId)||HOSPITALS[0];
    var mult=(idx>=4?1.20:(idx>=3?1.15:1.00));
    return Math.round(sd.staffSalary*mult+num(sh.regionSubsidy||0));
  }
  if(idx===1&&m.residency){
    var rd=deptOf(m.residency.deptId)||DEPTS[0];var rh=hospitalOf(m.residency.hospitalId)||HOSPITALS[0];
    var base=Math.round(rd.traineePay*num(rh.payMult))+num(rh.regionSubsidy||0)+(rd.essential?ESSENTIAL_GRANT:0);
    return Math.max(3200000,base);
  }
  if(idx===0){
    var h=m.intern&&hospitalOf(m.intern.hospitalId)||hospitalOf(m.ui&&m.ui.hospital)||homeHospital(s,p);
    var hh=typeof h==='string'?hospitalOf(h):h;hh=hh||HOSPITALS[0];
    return Math.round(3400000*num(hh.payMult)+num(hh.regionSubsidy||0));
  }
  return null;
}
function monthsNeedFor(s,job){
  var p=s&&s.player;if(!p||!job||job.id!=='doctor')return undefined;
  if(!hasDocLic(p))return undefined;
  var m=ensureMed(s,p);var idx=job.rankIdx||0;
  if(idx===0)return (m.intern&&m.intern.done)?null:INTERN_MONTHS;
  if(idx===1){if(!m.residency)return null;if(m.residency.done)return null;return (deptOf(m.residency.deptId)||DEPTS[0]).residencyMonths;}
  return null; /* 전문의 이후는 모듈 버튼으로 전환(자동 승진 차단) */
}
function blockAutoPromote(s){var p=s&&s.player;return !!(p&&p.job&&p.job.id==='doctor'&&p.med);}
function startRankFor(p){
  var m=p&&p.med;if(!m)return null;
  if(m.faculty)return 2;
  if(m.fellow&&!m.fellow.done)return 2;
  if(m.specialist)return 2;
  if(m.residency)return 1;
  if(m.intern)return 0;
  return null;
}
function facultyEligible(s){
  var p=s&&s.player;var m=p&&p.med;
  return !!(m&&m.specialist&&m.fellow&&m.fellow.done);
}
function clinicYieldMult(s){
  var p=s&&s.player;if(!hasDocLic(p))return 1;
  var m=p.med||{};
  if(m.specialist){var d=deptOf(m.specialist.deptId);return d?d.clinicYield:1;}
  return GP_CLINIC_YIELD;
}
function clinicCostMult(s){
  var p=s&&s.player;if(!hasDocLic(p))return 1;
  var m=p.med||{};
  if(m.specialist){var d=deptOf(m.specialist.deptId);return d?d.clinicCost:1;}
  return GP_CLINIC_COST;
}
function hasClinicBiz(p){
  var arr=(p&&p.businesses)||[];
  for(var i=0;i<arr.length;i++){var b=arr[i];if(b&&!b.seized&&(b.typeId==='clinic'||b.typeId==='hospital'))return true;}
  return false;
}
/* 닥터론 한도: 일반의·전공의 1억 → 전문의 2억 → 개원의 최대 5억 (본과 1~4학년 기존 한도는 doctorLoanStatus 원본 유지) */
function loanTier(s){
  var p=s&&s.player;if(!hasDocLic(p))return null;
  var m=p.med||{};
  var isOwner=(p.job&&p.job.id==='doctor'&&(p.job.rankIdx||0)>=4)||hasClinicBiz(p);
  if(isOwner&&m.specialist)return {tier:'owner',max:500000000,label:'개원의 최대 5억'};
  if(m.specialist)return {tier:'specialist',max:200000000,label:'전문의 최대 2억'};
  return {tier:'gp',max:100000000,label:'일반의·전공의 최대 1억'};
}

/* ───────────────────────── UI (#med-spec-card 내부) ───────────────────────── */
function selectedHospital(s,p){
  var m=ensureMed(s,p);
  if(m.ui.hospital&&hospitalOf(m.ui.hospital))return m.ui.hospital;
  if(m.intern&&m.intern.hospitalId&&hospitalOf(m.intern.hospitalId))return m.intern.hospitalId;
  if(m.residency&&m.residency.hospitalId&&hospitalOf(m.residency.hospitalId))return m.residency.hospitalId;
  return homeHospital(s,p);
}
function cardSummary(s,p){
  var _t=cardSummaryBase(s,p);
  return (_t&&isMilServing(p))?('🪖 군 복무 중 · '+_t):_t;
}
function cardSummaryBase(s,p){
  if(!hasDocLic(p))return '';
  var s0=s||state();
  if(!s0)return '';
  var st=statusOf(s0,p);
  if(st.code==='gp'){var home=homeSchool(s0,p);return '일반의(GP)'+(home&&home.name?' · 자교 '+home.name:'');}
  if(st.code==='intern')return '인턴 '+st.months+'/'+st.need+'개월 · '+hospName(st.hospitalId);
  if(st.code==='internDone')return '인턴 수료 · 레지던트 지원 대기';
  if(st.code==='resident')return '레지던트 '+deptName(st.deptId)+' '+st.months+'/'+st.need+'개월';
  if(st.code==='resDone')return '레지던트 수료 · '+deptName(st.deptId)+' · 시험 대기';
  if(st.code==='fellow')return '전임의 '+deptName(st.deptId)+' '+st.months+'/'+st.need+'개월';
  if(st.code==='faculty')return (FACULTY_RANKS[st.rankIdx]||FACULTY_RANKS[0]).name+' · '+deptName(st.deptId);
  return st.label||'전문의';
}
function statusCardHtml(s,p,st,m){
  var milNow=isMilServing(p);var mdis=milNow?' disabled':'';
  var h='<div class="card tight" id="med-spec-status"><h3>🩺 내 전문의 커리어 <span class="muted">26개 전문과목 · 수련병원</span></h3>';
  if(milNow)h+='<div class="note warn" id="med-spec-mil-badge">'+MIL_PAUSE_MSG+'</div>';
  h+='<div class="kv"><span class="k">현재 상태</span><span class="v" id="med-spec-status-label">'+esc(st.label)+(milNow?' <span class="tag warn" id="med-spec-mil-tag">🪖 군 복무 중</span>':'')+'</span></div>';
  if(st.progress>0&&st.need!=null&&(st.code==='intern'||st.code==='resident'||st.code==='fellow'||st.code==='faculty')){h+='<div class="muted" style="font-size:11px">진행 '+st.months+' / '+(st.need==null?'-':st.need)+'개월</div><div class="bar blue"><i style="width:'+Math.round(clamp(st.progress,0,100))+'%"></i></div>';}
  var stress=Math.round(num(p.needs&&p.needs.stress));
  if(st.code==='intern'||st.code==='resident'||st.code==='fellow'){
    var hh=hospitalOf(st.hospitalId);
    h+='<div class="kv"><span class="k">근무 병원</span><span class="v">'+esc(hh?hh.name:'-')+' <span class="tag">'+(hh?hh.tier:'-')+'티어</span> · 당직 '+stars(hh?hh.nightDuty:0)+'</span></div>';
    if(m.intern&&m.intern.eval!=null&&st.code!=='resident')h+='<div class="kv"><span class="k">수련 평가</span><span class="v">'+Math.round(num(m.intern.eval))+'/100</span></div>';
    if(m.residency&&!m.residency.done)h+='<div class="kv"><span class="k">수련 평가 · 당직</span><span class="v">'+Math.round(num(m.residency.eval))+'/100 · '+(m.residency.nightShifts||0)+'회</span></div>';
    if(st.code==='fellow')h+='<div class="kv"><span class="k">연구실적 · 논문</span><span class="v">'+Math.round(num(m.fellow.research))+'점 · '+(m.fellow.papers||0)+'편</span></div>';
    h+='<div class="kv"><span class="k">스트레스</span><span class="v">'+stress+'/100</span></div>';
  }
  if(st.code==='resDone'){
    var ch=boardChance(s,p);
    h+='<div class="kv"><span class="k">전문의 시험 준비도</span><span class="v">'+Math.round(num(m.boardPrep))+'% · 합격 예상 '+pct(ch)+'% · 응시료 '+fmtMan(BOARD_FEE)+'원</span></div>';
    if(m.boardFailUntil&&s.clock<m.boardFailUntil){h+='<div class="note warn">불합격 — 내년 재응시 가능 (D-'+Math.max(0,Math.ceil((m.boardFailUntil-s.clock)/DAY))+'일 남음)</div>';}
  }
  if(st.code==='faculty'){
    var fr=FACULTY_RANKS[m.faculty.rankIdx]||FACULTY_RANKS[0];
    var nf=FACULTY_RANKS[(m.faculty.rankIdx||0)+1];
    h+='<div class="kv"><span class="k">보직</span><span class="v">'+esc(fr.icon+' '+fr.name)+' · '+esc((hospitalOf(m.faculty.hospitalId)||{}).name||'')+'</span></div>';
    h+='<div class="kv"><span class="k">연구실적 · 논문</span><span class="v">'+Math.round(num(m.faculty.research))+'점 · '+(m.faculty.papers||0)+'편</span></div>';
    if(nf)h+='<div class="kv"><span class="k">다음 승진</span><span class="v">'+esc(nf.name)+' — 재직 '+st.months+'/'+nf.monthsNeed+'개월 · 연구실적 '+Math.round(num(m.faculty.research))+'/'+nf.researchNeed+'</span></div>';
    else h+='<div class="note">🏛️ 병원장 — 대학병원 최고 보직 달성</div>';
  }
  if(st.code==='specialist'||st.code==='staff'||st.code==='owner'||st.code==='fellowDone'){
    var dep=deptOf(st.deptId)||DEPTS[0];var lt=loanTier(s);
    h+='<div class="kv"><span class="k">전문과목</span><span class="v">'+esc(dep.icon+' '+dep.name)+' <span class="tag good">전문의</span></span></div>';
    h+='<div class="kv"><span class="k">봉직의 연봉</span><span class="v">'+fmtMan(dep.staffSalary)+'원 · 개원 수익 ×'+dep.clinicYield+' · 개원 비용 ×'+dep.clinicCost+'</span></div>';
    if(dep.clinicViable===false)h+='<div class="note warn">🏥 병원 봉직 권장 과목 — 동네 의원 개원 시 적자 구조 (표준 개원 예상 월 '+fmtMan(dep.clinicNet)+'원 · 마진 '+dep.clinicMargin+'%) · 권장: '+esc(dep.altTrack||'대학병원·종합병원 봉직')+'</div>';
    else h+='<div class="kv"><span class="k">개원 예상 월 순익</span><span class="v">'+(dep.clinicNet>=0?'+':'-')+fmtMan(Math.abs(dep.clinicNet))+'원 (표준 티어1 · 마진 '+(dep.clinicMargin>=0?'+':'')+dep.clinicMargin+'%)</span></div>';
    if(lt)h+='<div class="kv"><span class="k">닥터론 한도</span><span class="v">'+fmtMan(lt.max)+'원 ('+esc(lt.label)+')</span></div>';
  }
  /* 단계별 버튼 ([B273] 군 복무 중에는 모든 수련·근무·시험·전환 버튼 비활성) */
  var b='';
  if(st.code==='intern'||st.code==='resident'||st.code==='fellow'){
    b+='<button type="button" class="btn sm" data-a="medSpecNightDuty"'+mdis+'>🌙 당직 서기</button>';
    b+='<button type="button" class="btn sm" data-a="medSpecTrain"'+mdis+'>📚 수련 집중 4시간</button>';
    if(st.code==='fellow')b+='<button type="button" class="btn sm" data-a="medSpecResearch"'+mdis+'>🔬 논문·임상연구 4시간</button>';
  }else if(st.code==='resDone'){
    var dis=((m.boardFailUntil&&s.clock<m.boardFailUntil)||milNow)?' disabled':'';
    b+='<button type="button" class="btn sm primary" data-a="medSpecBoardExam"'+dis+'>📝 전문의 시험 응시 (응시료 '+fmtMan(BOARD_FEE)+'원 · 합격 예상 '+pct(boardChance(s,p))+'%)</button>';
    b+='<button type="button" class="btn sm" data-a="medSpecTrain"'+mdis+'>📚 수련 집중 4시간</button>';
  }else if(st.code==='internDone'){
    b+='<div class="note">✅ 인턴 수료 — 군의관·공보의 <b>대위 임관 자격</b> 충족. 아래 <b>수련병원</b>을 고르고 <b>26개 과</b>에서 [레지던트 지원]하세요.</div>';
  }else if(st.code==='gp'){
    b+='<div class="note">🩺 일반의(GP) — 아래 <b>수련병원</b>에서 [인턴 지원]을 시작하세요. 인턴 12개월 → 레지던트 36/48개월 → 전문의 시험.</div>';
  }else if(st.code==='specialist'||st.code==='staff'){
    b+='<button type="button" class="btn sm" data-a="medSpecStaff"'+mdis+'>🩺 봉직의·과장 전환</button>';
    b+='<button type="button" class="btn sm" data-a="medSpecFellow"'+mdis+'>🔬 전임의(펠로우) 지원 (선택 병원 · 합격 예상 '+pct(fellowChance(s,p,selectedHospital(s,p)))+'%)</button>';
    b+='<button type="button" class="btn sm primary" data-a="medSpecOpenClinic"'+mdis+'>🏥 개원의 전환</button>';
  }else if(st.code==='fellowDone'){
    b+='<button type="button" class="btn sm primary" data-a="medSpecFaculty"'+mdis+'>👨‍🏫 대학병원 교수 임용 지원 (합격 예상 '+pct(facultyChance(s,p))+'%)</button>';
    if(!p.job||p.job.id!=='doctor'||(p.job.rankIdx||0)<3)b+='<button type="button" class="btn sm" data-a="medSpecStaff"'+mdis+'>🩺 봉직의 전환</button>';
    b+='<button type="button" class="btn sm" data-a="medSpecOpenClinic"'+mdis+'>🏥 개원의 전환</button>';
  }else if(st.code==='faculty'){
    b+='<button type="button" class="btn sm" data-a="medSpecResearch"'+mdis+'>🔬 논문·임상연구 4시간</button>';
    if((m.faculty.rankIdx||0)<FACULTY_RANKS.length-1)b+='<button type="button" class="btn sm primary" data-a="medSpecFacPromote"'+mdis+'>📈 '+(FACULTY_RANKS[(m.faculty.rankIdx||0)+1]).name+' 승진 심사</button>';
    b+='<button type="button" class="btn sm" data-a="medSpecLeaveFaculty"'+mdis+'>🚪 교수직 사임</button>';
    b+='<button type="button" class="btn sm" data-a="medSpecOpenClinic"'+mdis+'>🏥 개원의 전환</button>';
  }else if(st.code==='owner'){
    b+='<div class="note">🏥 개원의 — 과별 개원 수익·비용 배수(clinicYield/clinicCost)와 닥터론 최대 5억이 적용됩니다. [사업/금융 → 새 사업 → 의료]에서 의원을 열어 진료 매출을 내세요.</div>';
  }
  if(b)h+='<div class="btn-row" style="margin-top:8px;flex-wrap:wrap">'+b+'</div>';
  return h+'</div>';
}
function hospitalListHtml(s,p,st,m){
  var tierF=m.ui.hospTier||'all';var mdis=isMilServing(p)?' disabled':'';
  var sel=selectedHospital(s,p);
  var home=homeSchool(s,p);
  var h='<div class="card tight" id="med-spec-hospitals"><h3>🏥 수련병원 선택 <span class="muted">'+HOSPITALS.length+'곳 · 의대 티어 1:1 매칭</span></h3>';
  h+='<div class="note">'+(home&&home.name?('🎓 모교 <b>'+esc(home.name)+'</b> ('+esc(home.tier)+'티어) — 자교 병원 지원 시 합격률 <b>+34%p</b> 우대 · 같은 티어 +10%p · 하향 지원 +6%p'):'🎓 모교 정보 없음 — 졸업 의대 기록을 확인하세요')+'</div>';
  h+='<div class="chip-row">';
  ['all','S','A','B','C'].forEach(function(t){h+='<button type="button" class="chip sm'+(tierF===t?' on':'')+'" data-a="medSpecHospTier" data-t="'+t+'">'+(t==='all'?'전체 티어':(t+'티어'))+'</button>';});
  h+='</div><div class="list">';
  listHospitals(tierF).forEach(function(hs){
    var tag=schoolTag(s,p,hs);
    var isSel=(sel===hs.id);
    var ic=internChance(s,p,hs.id);
    var fc=fellowChance(s,p,hs.id);
    h+='<div class="item" data-hosp="'+esc(hs.id)+'"><div class="l"><div class="t">'+esc(hs.name)+' <span class="tag">'+esc(hs.tier)+'티어</span>'+(tag==='자교'?' <span class="tag good">🏫 자교</span>':(tag?' <span class="tag">'+esc(tag)+'</span>':''))+(isSel?' <span class="tag good">✅ 선택</span>':'')+'</div>';
    h+='<div class="d">병상 '+hs.beds.toLocaleString('ko-KR')+' · '+esc(hs.region)+' · 당직 '+stars(hs.nightDuty)+' · 인턴 월급 약 '+fmtMan(estInternPay(s,p,hs))+'원'+(hs.regionSubsidy?' (지역수당 '+fmtMan(hs.regionSubsidy)+'원)':'')+' · 연구 인프라 ×'+hs.researchMult+'</div>';
    h+='<div class="d">'+esc(hs.desc)+'</div></div><div class="r" style="display:flex;flex-direction:column;gap:4px">';
    if(st.code==='gp')h+='<button type="button" class="btn sm primary" data-a="medSpecApplyIntern" data-h="'+esc(hs.id)+'"'+mdis+'>인턴 지원 ('+pct(ic)+'%)</button>';
    if(st.code==='internDone')h+='<button type="button" class="btn sm'+(isSel?' primary':'')+'" data-a="medSpecPickHospital" data-h="'+esc(hs.id)+'">'+(isSel?'✅ 선택됨':'이 병원 선택')+'</button>';
    if((st.code==='specialist'||st.code==='staff')&&!m.fellow)h+='<button type="button" class="btn sm" data-a="medSpecPickHospital" data-h="'+esc(hs.id)+'">'+(isSel?'✅ 선택됨':'전임의 병원 선택')+'</button>';
    if(isSel&&st.code==='gp')h+='<span class="muted" style="font-size:10px">합격 예상 '+pct(ic)+'%</span>';
    h+='</div></div>';
  });
  h+='</div>';
  h+='<div class="note">S 빅5급 상급종합(서연·청오·한강제일·미래제일·새솔)은 인기과 정원·전임의→교수 직행·높은 급여·명성, 대신 높은 경쟁률. B·C 지역 대학병원은 경쟁률이 낮고 필수의료 수련보조금·지역 근무 수당이 추가됩니다.</div>';
  return h+'</div>';
}
function deptListHtml(s,p,st,m){
  var gf=m.ui.group||'all';var milNow=isMilServing(p);
  var selH=selectedHospital(s,p);
  var h='<div class="card tight" id="med-spec-depts"><h3>🎓 26개 전문과목 <span class="muted">보건복지부 인정 전문과목 전부</span></h3>';
  h+='<div class="chip-row" id="med-spec-group-chips">';
  ['all','internal','surgical','support','essential'].forEach(function(g){h+='<button type="button" class="chip sm'+(gf===g?' on':'')+'" data-a="medSpecFilter" data-g="'+g+'">'+esc(GROUPS[g])+'</button>';});
  h+='</div>';
  var list=listDepts(gf);
  h+='<div class="list" id="med-spec-dept-list">';
  list.forEach(function(d){
    var isCur=(m.residency&&m.residency.deptId===d.id&&!m.residency.done)||(m.specialist&&m.specialist.deptId===d.id)||(m.fellow&&m.fellow.deptId===d.id)||(m.faculty&&m.faculty.deptId===d.id);
    var pathBadge=!d.clinicViable?' <span class="tag warn">🏥 병원 봉직 권장</span>':(d.recommendedPath==='clinic_big_capital'?' <span class="tag">🏥 대형 자본 개원</span>':(d.recommendedPath==='center'?' <span class="tag">🏢 산업보건센터</span>':''));
    h+='<div class="item" data-dept="'+esc(d.id)+'"><div class="l"><div class="t">'+esc(d.icon+' '+d.name)+' <span class="tag">'+esc(GROUPS[d.group])+'</span>'+(d.essential?' <span class="tag warn">필수의료</span>':'')+pathBadge+(isCur?' <span class="tag good">현재</span>':'')+'</div>';
    h+='<div class="d">'+d.residencyMonths+'개월('+esc(d.yearsNote)+') · 경쟁도 '+stars(d.popularity)+' · 전공의 월 '+fmtMan(d.traineePay)+'원 · 봉직의 '+fmtMan(d.staffSalary)+'원</div>';
    var clinicTxt='개원 예상 월 순익 '+(d.clinicNet>=0?'+':'-')+fmtMan(Math.abs(d.clinicNet))+'원 '+((d.clinicViable===false)?'(개원 적자 구조)':'('+(d.clinicMargin>=0?'+':'')+d.clinicMargin+'%)');
    h+='<div class="d">개원 수익 ×'+d.clinicYield+' · 개원 비용/장비 ×'+d.clinicCost+' · '+clinicTxt+'</div>';
    h+='<div class="d">'+esc(d.desc)+(d.clinicViable===false&&d.altTrack?' · 권장: '+esc(d.altTrack):'')+'</div></div><div class="r" style="display:flex;flex-direction:column;gap:4px">';
    if(canEnterResidency(s,p,st)&&!(m.residency&&m.residency.done)){
      var ch=resChance(s,p,d.id,selH);
      var okK=num(p.stats.knowledge)>=d.reqKnowledge;
      var resBtnOn=okK&&!milNow;
      h+='<button type="button" class="btn sm'+(resBtnOn?' primary':'')+'" data-a="medSpecApplyRes" data-d="'+esc(d.id)+'"'+(resBtnOn?'':' disabled')+'>'+(resBtnOn?('레지던트 지원 ('+pct(ch)+'%)'):(okK?'🪖 군 복무 중':('지식 '+d.reqKnowledge+' 필요')))+'</button>';
    }else if(st.code==='gp'||st.code==='intern'){
      h+='<span class="muted" style="font-size:10px">인턴 수료 후 지원</span>';
    }else if(m.residency&&!m.residency.done&&m.residency.deptId===d.id){
      h+='<span class="muted" style="font-size:10px">'+monthsSince(s,m.residency.startClock)+'/'+d.residencyMonths+'개월 수련 중</span>';
    }else if(m.residency&&m.residency.done&&m.residency.deptId===d.id&&!m.specialist){
      h+='<span class="muted" style="font-size:10px">수련 수료</span>';
    }else if(m.specialist&&m.specialist.deptId===d.id){
      h+='<span class="muted" style="font-size:10px">전문의</span>';
    }
    h+='</div></div>';
  });
  h+='</div>';
  h+='<div class="note">근거: 보건복지부령 「전문의의 수련 및 자격 인정 등에 관한 규정」 시행규칙 제4조 — 3년제(36개월) 내과·외과·소아청소년과·결핵과·예방의학과 + 가정의학과(법령상 인턴 없이 3년, 게임은 공통 인턴 후 36개월). 그 외 20개 과는 4년(48개월).</div>';
  return h+'</div>';
}
function cardInner(s,p){
  if(!hasDocLic(p))return '';
  var m=ensureMed(s,p);
  var st=statusOf(s,p);
  return statusCardHtml(s,p,st,m)+hospitalListHtml(s,p,st,m)+deptListHtml(s,p,st,m);
}
function cardHtml(s,p){
  if(!hasDocLic(p))return '';
  var open=false;
  return '<section class="sec'+(open?' open':'')+'" id="med-spec-card" data-sec="med-spec"><button type="button" class="sec-h" data-a="toggleSec" data-sec="med-spec" aria-expanded="false"><span class="sec-ico" aria-hidden="true">▶</span><span class="sec-t">🩺 의사 전문의 커리어 (26개 과)</span><span class="sec-s">'+esc(cardSummary(s,p))+'</span></button><div class="sec-body">'+cardInner(s,p)+'</div></section>';
}

/* ───────────────────────── 액션 디스패치 (접두 medSpec) ───────────────────────── */
function act(a,el){
  var s=state(); if(!s||!s.player)return {ok:false,msg:'게임 상태가 없습니다'};
  var p=s.player; var m=ensureMed(s,p); var d=(el&&el.dataset)||{};
  if(!hasDocLic(p))return {ok:false,msg:'의사 면허(doctor_lic) 보유자만 이용할 수 있습니다'};
  switch(a){
    case 'medSpecFilter': m.ui.group=d.g||'all'; return {ok:true,msg:''};
    case 'medSpecHospTier': m.ui.hospTier=d.t||'all'; return {ok:true,msg:''};
    case 'medSpecPickHospital': if(hospitalOf(d.h))m.ui.hospital=d.h; return {ok:true,msg:''};
    case 'medSpecPickDept': if(deptOf(d.d))m.ui.dept=d.d; return {ok:true,msg:''};
    case 'medSpecApplyIntern': return applyIntern(s,p,d.h);
    case 'medSpecApplyRes': return applyResidency(s,p,d.d||m.ui.dept,selectedHospital(s,p));
    case 'medSpecNightDuty': return nightDuty(s,p);
    case 'medSpecTrain': return trainStudy(s,p);
    case 'medSpecBoardExam': return boardExam(s,p);
    case 'medSpecFellow': return applyFellow(s,p,d.h||selectedHospital(s,p));
    case 'medSpecFaculty': return applyFaculty(s,p);
    case 'medSpecResearch': return research(s,p);
    case 'medSpecFacPromote': return promoteFaculty(s,p);
    case 'medSpecLeaveFaculty': return leaveFaculty(s,p);
    case 'medSpecStaff': return toStaff(s,p);
    case 'medSpecOpenClinic': return openClinic(s,p);
    default: return {ok:false,msg:'알 수 없는 요청입니다'};
  }
}

function stats(){
  var g={internal:0,surgical:0,support:0,essential:0},m={36:0,48:0},t={S:0,A:0,B:0,C:0};
  DEPTS.forEach(function(d){g[d.group]++;if(d.essential)g.essential++;m[d.residencyMonths]++;});
  HOSPITALS.forEach(function(h){t[h.tier]++;});
  return {version:VERSION,depts:DEPTS.length,hospitals:HOSPITALS.length,facultyRanks:FACULTY_RANKS.length,groups:g,months:m,tiers:t};
}

var API={
  VERSION:VERSION, DEPTS:DEPTS, DEPT_MAP:DEPT_MAP, HOSPITALS:HOSPITALS, HOSPITAL_MAP:HOSPITAL_MAP,
  FACULTY_RANKS:FACULTY_RANKS, GROUPS:GROUPS, TIER_NAMES:TIER_NAMES,
  INTERN_MONTHS:INTERN_MONTHS, ESSENTIAL_GRANT:ESSENTIAL_GRANT, BOARD_FEE:BOARD_FEE, NIGHT_DUTY_PAY:NIGHT_DUTY_PAY,
  deptOf:deptOf, hospitalOf:hospitalOf, listDepts:listDepts, listHospitals:listHospitals,
  ensureMed:ensureMed, homeSchool:homeSchool, schoolBonus:schoolBonus, schoolTag:schoolTag, homeHospital:homeHospital,
  statusOf:statusOf, cardSummary:cardSummary, cardInner:cardInner, cardHtml:cardHtml,
  internChance:internChance, resChance:resChance, boardChance:boardChance, fellowChance:fellowChance, facultyChance:facultyChance,
  applyIntern:applyIntern, applyResidency:applyResidency, boardExam:boardExam, nightDuty:nightDuty, trainStudy:trainStudy,
  toStaff:toStaff, openClinic:openClinic, applyFellow:applyFellow, applyFaculty:applyFaculty, research:research,
  promoteFaculty:promoteFaculty, leaveFaculty:leaveFaculty, dailyTick:dailyTick,
  payBase:payBase, monthsNeedFor:monthsNeedFor, blockAutoPromote:blockAutoPromote, startRankFor:startRankFor,
  facultyEligible:facultyEligible, clinicYieldMult:clinicYieldMult, clinicCostMult:clinicCostMult, loanTier:loanTier,
  clinicViableOf:function(id){var d=deptOf(id);return d?!!d.clinicViable:false;}, recommendedPathOf:function(id){var d=deptOf(id);return d?d.recommendedPath:null;},
  act:act, stats:stats, isMilServing:isMilServing, MIL_PAUSE_MSG:MIL_PAUSE_MSG
};
var L=Lref();
if(L){L.MED_DEPTS=DEPTS;L.MED_DEPT_MAP=DEPT_MAP;L.MED_HOSPITALS=HOSPITALS;L.MED_HOSPITAL_MAP=HOSPITAL_MAP;L.MED_FACULTY_RANKS=FACULTY_RANKS;}
if(root){root.RW_MED_SPEC=API;}
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
