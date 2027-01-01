/* [MC-1] 리얼월드 대학·사관학교 전 학과 맞춤 전공 과목 커리큘럼 (dry-run 모듈)
 * - 대상: L.UNIV_MAJORS 106학과 + L.ACADEMIES 6곳(육사·해사·공사·간호사관·3사관·경찰대) = 112개 과정
 * - 과목: {id, name, stat, yearHint, desc} · 과정별 4~6과목(전문대 4~5과목)
 * - 상태: p.edu.majorMastery[courseId] (0~100) — 고교 p.edu.mastery(kor/eng/math/soc/sci/electives)와 분리
 * - 연동(engine-sim.js·app.js 패치):
 *     enrolledSubjects(univ) → 전공 과목 id · school/study/exam/afterSchool 숙련도 라우팅
 *     전공 공부 1h = 숙련도 +1.0(전 과목 +0.4) · 해당 stat +0.05 · 연계 자격증·국시 준비도 +0.02
 *     전공 핵심과목 학점 = 과목당 3학점(숙련도 60% 이상 이수) · 전 과목 이수 + GPA 4.0/4.5 이상 → 우등 졸업(지식 +3)
 *     시험(중간·기말) 점수는 기존 파이프라인으로 대학 심화(engine-elect.js) 학기 평점·이수 학점에 그대로 반영
 * - 로드: data-life.js 다음(engine-sim.js 앞)에 <script src="engine-major-courses.js"></script>
 */
(function(root){
'use strict';
var VERSION='mc-1-dryrun-20270101';
var MAJOR_COURSES={
humanities:[
  {id:'humanities_classics',name:'인문고전읽기',stat:'knowledge',yearHint:1,desc:'플라톤·공자부터 근대 사상까지 원전을 읽고 토론한다.'},
  {id:'humanities_literature_arts',name:'문학과 예술의 이해',stat:'charm',yearHint:1,desc:'문학·미술·음악의 주요 작품과 비평을 살펴본다.'},
  {id:'humanities_civilization',name:'역사와 문명',stat:'knowledge',yearHint:2,desc:'동서양 문명의 형성과 교류, 근대화 과정을 다룬다.'},
  {id:'humanities_logic',name:'논리와 비판적 사고',stat:'knowledge',yearHint:2,desc:'형식논리와 오류 분석, 비판적 글읽기로 사고력을 기른다.'},
  {id:'humanities_writing',name:'글쓰기와 커뮤니케이션',stat:'charm',yearHint:1,desc:'논증적 글쓰기와 발표·토론으로 표현력을 키운다.'}
],
korean:[
  {id:'korean_linguistics',name:'국어학개론',stat:'knowledge',yearHint:1,desc:'음운·형태·통사·의미론으로 한국어의 구조를 분석한다.'},
  {id:'korean_modern_lit',name:'현대문학사',stat:'knowledge',yearHint:2,desc:'개화기부터 현대까지 시·소설·희곡의 흐름을 읽는다.'},
  {id:'korean_classic_lit',name:'고전문학사',stat:'knowledge',yearHint:2,desc:'향가·시조·가사·고전소설의 양식과 세계관을 살핀다.'},
  {id:'korean_korean_edu',name:'한국어교육학',stat:'charm',yearHint:3,desc:'외국인 학습자를 위한 한국어 교수법과 교재를 연구한다.'},
  {id:'korean_writing_practice',name:'문학창작실습',stat:'charm',yearHint:4,desc:'시·소설·수필을 직접 쓰고 합평하며 작품을 완성한다.'}
],
english:[
  {id:'english_linguistics',name:'영어학개론',stat:'knowledge',yearHint:1,desc:'영어 음운·통사·의미 구조와 언어학 이론을 배운다.'},
  {id:'english_lit_history',name:'영문학사',stat:'knowledge',yearHint:2,desc:'셰익스피어부터 현대영미문학까지 주요 작품을 읽는다.'},
  {id:'english_conversation',name:'영어회화·발표',stat:'charm',yearHint:1,desc:'원어민 교수와 토론·발표하며 실전 회화를 익힌다.'},
  {id:'english_translation',name:'통번역실습',stat:'charm',yearHint:3,desc:'영한·한영 번역과 순차통역을 실습한다.'},
  {id:'english_culture_media',name:'영미문화와 미디어',stat:'knowledge',yearHint:4,desc:'영미권 대중문화와 미디어 담론을 비평적으로 읽는다.'}
],
history:[
  {id:'history_korean_history',name:'한국사개론',stat:'knowledge',yearHint:1,desc:'선사부터 현대까지 한국사의 흐름을 사료와 함께 정리한다.'},
  {id:'history_east_history',name:'동양사개론',stat:'knowledge',yearHint:2,desc:'중국·일본·동남아의 왕조와 근대 변혁을 다룬다.'},
  {id:'history_west_history',name:'서양사개론',stat:'knowledge',yearHint:2,desc:'고대 그리스·로마에서 현대 유럽까지의 역사를 읽는다.'},
  {id:'history_methodology',name:'사료와 역사방법론',stat:'knowledge',yearHint:3,desc:'사료 비판·고증과 역사 서술의 방법을 훈련한다.'},
  {id:'history_museum_practice',name:'박물관·학예실습',stat:'charm',yearHint:4,desc:'유물 정리·전시 기획·학예사 실무를 현장에서 익힌다.'}
],
philosophy:[
  {id:'philosophy_intro',name:'철학입문',stat:'knowledge',yearHint:1,desc:'존재·인식·윤리·가치의 기본 문제를 다룬다.'},
  {id:'philosophy_western',name:'서양철학사',stat:'knowledge',yearHint:2,desc:'플라톤·칸트·헤겔 등 서양 철학의 계보를 읽는다.'},
  {id:'philosophy_eastern',name:'동양철학과 윤리',stat:'knowledge',yearHint:2,desc:'유학·불교·도가의 사상과 윤리관을 살핀다.'},
  {id:'philosophy_logic',name:'논리학',stat:'knowledge',yearHint:2,desc:'명제·술어논리와 형식 추론을 익힌다.'},
  {id:'philosophy_discourse',name:'철학토론·철학상담',stat:'charm',yearHint:4,desc:'철학적 대화와 상담 기법으로 실천력을 기른다.'}
],
polisci:[
  {id:'polisci_intro',name:'정치학개론',stat:'politics',yearHint:1,desc:'권력·국가·민주주의의 기본 개념과 이론을 배운다.'},
  {id:'polisci_comparative',name:'비교정치론',stat:'politics',yearHint:2,desc:'각국 정부 형태와 선거제도를 비교 분석한다.'},
  {id:'polisci_ir',name:'국제정치론',stat:'politics',yearHint:2,desc:'국제질서·동맹·외교 이론으로 세계정치를 읽는다.'},
  {id:'polisci_policy',name:'정책분석론',stat:'knowledge',yearHint:3,desc:'정책 문제 정의와 비용·편익 분석 방법을 익힌다.'},
  {id:'polisci_negotiation',name:'외교협상실습',stat:'charm',yearHint:4,desc:'모의 외교협상과 조약문 작성 실습을 한다.'}
],
sociology:[
  {id:'sociology_intro',name:'사회학개론',stat:'knowledge',yearHint:1,desc:'사회구조·제도·문화를 설명하는 기본 개념을 배운다.'},
  {id:'sociology_survey',name:'사회조사방법론',stat:'knowledge',yearHint:2,desc:'설문 설계·표본추출·인터뷰 기법을 익힌다.'},
  {id:'sociology_stats',name:'사회통계 분석',stat:'knowledge',yearHint:3,desc:'통계 패키지로 사회 데이터를 분석하고 해석한다.'},
  {id:'sociology_inequality',name:'사회계층과 불평등',stat:'politics',yearHint:3,desc:'계급·젠더·지역 격차의 구조와 정책을 논한다.'},
  {id:'sociology_fieldwork',name:'질적연구·현장조사',stat:'charm',yearHint:4,desc:'참여관찰과 생애사 면접으로 현장을 연구한다.'}
],
psychology:[
  {id:'psychology_intro',name:'심리학개론',stat:'knowledge',yearHint:1,desc:'인간의 지각·학습·기억·동기·성격을 개괄한다.'},
  {id:'psychology_cognitive',name:'인지심리학',stat:'knowledge',yearHint:2,desc:'주의·기억·언어·의사결정의 정보처리 과정을 배운다.'},
  {id:'psychology_developmental',name:'발달심리학',stat:'knowledge',yearHint:2,desc:'영아기부터 노년기까지의 발달 특성을 다룬다.'},
  {id:'psychology_counseling',name:'상담심리학',stat:'charm',yearHint:3,desc:'상담 이론과 면담·경청 기술을 실습한다.'},
  {id:'psychology_assessment',name:'심리검사·통계실습',stat:'knowledge',yearHint:4,desc:'지능·성격검사 실시와 통계 분석을 실습한다.'}
],
comm:[
  {id:'comm_theory',name:'미디어이론',stat:'knowledge',yearHint:1,desc:'매체 효과·의제설정·수용자 이론을 살펴본다.'},
  {id:'comm_journalism',name:'저널리즘과 취재보도',stat:'knowledge',yearHint:2,desc:'취재·팩트체크·기사 작성의 원칙을 익힌다.'},
  {id:'comm_production',name:'방송제작실습',stat:'charm',yearHint:3,desc:'기획·촬영·편집·송출 교실에서 영상을 만든다.'},
  {id:'comm_digital',name:'디지털콘텐츠기획',stat:'business',yearHint:3,desc:'플랫폼·숏폼·OTT 콘텐츠의 기획과 유통을 배운다.'},
  {id:'comm_adpr',name:'광고PR캠페인실습',stat:'charm',yearHint:4,desc:'브랜드 캠페인을 기획하고 결과를 발표한다.'}
],
advertising:[
  {id:'advertising_ad_intro',name:'광고학개론',stat:'business',yearHint:1,desc:'광고의 역사·기능과 크리에이티브 전략을 배운다.'},
  {id:'advertising_consumer',name:'소비자심리',stat:'knowledge',yearHint:2,desc:'소비 동기와 브랜드 태도, 구매의사결정을 분석한다.'},
  {id:'advertising_copy',name:'카피·크리에이티브실습',stat:'charm',yearHint:3,desc:'카피라이팅과 아이디어 발상법을 실습한다.'},
  {id:'advertising_brand_pr',name:'브랜드PR전략',stat:'business',yearHint:3,desc:'브랜드 이미지와 위기관리 PR 전략을 세운다.'},
  {id:'advertising_media_plan',name:'미디어플래닝',stat:'business',yearHint:4,desc:'매체별 광고비 배분과 캠페인 효과를 측정한다.'}
],
socialwelfare:[
  {id:'socialwelfare_intro',name:'사회복지개론',stat:'knowledge',yearHint:1,desc:'복지의 개념과 사회복지 제도의 틀을 배운다.'},
  {id:'socialwelfare_policy',name:'사회복지정책론',stat:'politics',yearHint:2,desc:'연금·의료·복지 급여의 형성과 평가를 다룬다.'},
  {id:'socialwelfare_practice',name:'사회복지실천론',stat:'charm',yearHint:2,desc:'개입 모델과 면담·관계 형성 기술을 익힌다.'},
  {id:'socialwelfare_research',name:'사회복지조사론',stat:'knowledge',yearHint:3,desc:'복지 욕구 조사와 프로그램 평가 방법을 배운다.'},
  {id:'socialwelfare_field',name:'복지현장실습',stat:'charm',yearHint:4,desc:'복지관·병원·시설에서 사례관리를 실습한다.'}
],
geography:[
  {id:'geography_intro',name:'인문지리학개론',stat:'knowledge',yearHint:1,desc:'인구·도시·경제·문화 지리의 관점을 배운다.'},
  {id:'geography_urban',name:'도시·경제지리',stat:'knowledge',yearHint:2,desc:'도시 성장과 산업 입지, 지역 격차를 분석한다.'},
  {id:'geography_gis',name:'GIS·공간정보분석',stat:'knowledge',yearHint:3,desc:'GIS 도구로 지도를 만들고 공간 데이터를 분석한다.'},
  {id:'geography_cartography',name:'지도학·원격탐사',stat:'knowledge',yearHint:3,desc:'지도 투영과 위성영상 판독 기법을 익힌다.'},
  {id:'geography_fieldwork',name:'지역답사·공간계획',stat:'knowledge',yearHint:4,desc:'지역 답사와 공간 계획 프로젝트를 수행한다.'}
],
business:[
  {id:'business_accounting',name:'회계원리',stat:'business',yearHint:1,desc:'재무제표의 구조와 회계 순환 과정을 배운다.'},
  {id:'business_marketing',name:'마케팅',stat:'business',yearHint:2,desc:'시장분석·STP·4P 전략으로 마케팅을 설계한다.'},
  {id:'business_finance',name:'재무관리',stat:'business',yearHint:2,desc:'투자·자금조달·배당과 기업가치 평가를 다룬다.'},
  {id:'business_ob',name:'조직행동론',stat:'charm',yearHint:3,desc:'동기부여·리더십·조직문화와 팀워크를 다룬다.'},
  {id:'business_strategy',name:'전략경영',stat:'business',yearHint:4,desc:'경쟁우위와 사업 포트폴리오, 인수합병을 분석한다.'}
],
economics:[
  {id:'economics_micro',name:'미시경제학',stat:'knowledge',yearHint:1,desc:'소비자·기업 이론과 시장 균형, 후생을 배운다.'},
  {id:'economics_macro',name:'거시경제학',stat:'knowledge',yearHint:2,desc:'국민소득·물가·성장·경기변동 모형을 다룬다.'},
  {id:'economics_econometrics',name:'계량경제학',stat:'knowledge',yearHint:3,desc:'회귀분석으로 경제 데이터를 추정·검정한다.'},
  {id:'economics_public',name:'재정학·금융경제',stat:'business',yearHint:3,desc:'조세·재정지출과 금융시장의 작동을 배운다.'},
  {id:'economics_policy_seminar',name:'경제정책세미나',stat:'politics',yearHint:4,desc:'최신 경제 이슈를 정책 관점에서 토론한다.'}
],
accounting:[
  {id:'accounting_accounting',name:'회계원리',stat:'business',yearHint:1,desc:'회계 기록과 재무제표 작성을 처음부터 익힌다.'},
  {id:'accounting_intermediate',name:'중급회계',stat:'business',yearHint:2,desc:'자산·부채·자본과 수익인식 기준을 다룬다.'},
  {id:'accounting_tax_law',name:'세법개론',stat:'politics',yearHint:2,desc:'법인세·소득세·부가가치세의 구조를 배운다.'},
  {id:'accounting_cost',name:'원가관리회계',stat:'business',yearHint:3,desc:'원가 계산과 예산·성과평가 기법을 익힌다.'},
  {id:'accounting_audit',name:'회계감사·세무실무',stat:'business',yearHint:4,desc:'감사 절차와 세무조정 실무를 다룬다.'}
],
finance:[
  {id:'finance_intro',name:'금융학개론',stat:'business',yearHint:1,desc:'금융시장·금융기관·금융상품의 기초를 배운다.'},
  {id:'finance_investment',name:'투자론',stat:'business',yearHint:2,desc:'포트폴리오 이론과 자산가격결정모형을 다룬다.'},
  {id:'finance_corp_fin',name:'기업재무·파생상품',stat:'business',yearHint:3,desc:'자본구조와 선물·옵션 가치평가를 배운다.'},
  {id:'finance_insurance',name:'보험·계리학',stat:'knowledge',yearHint:3,desc:'보험 원리와 생명·손해보험 계리 기초를 다룬다.'},
  {id:'finance_risk',name:'금융리스크관리',stat:'business',yearHint:4,desc:'리스크 측정과 스트레스 테스트를 실습한다.'}
],
statistics:[
  {id:'statistics_prob_stats',name:'확률과 통계',stat:'knowledge',yearHint:1,desc:'확률분포·추정·가설검정의 기초를 배운다.'},
  {id:'statistics_math_stats',name:'수리통계학',stat:'knowledge',yearHint:2,desc:'추정량의 성질과 최대우도·베이즈 추정을 다룬다.'},
  {id:'statistics_regression',name:'회귀분석·통계모델링',stat:'knowledge',yearHint:2,desc:'선형·일반화 회귀모형을 데이터에 적용한다.'},
  {id:'statistics_ml',name:'머신러닝·데이터마이닝',stat:'knowledge',yearHint:3,desc:'분류·군집·앙상블 모델을 실습한다.'},
  {id:'statistics_viz',name:'데이터시각화·통계컨설팅',stat:'charm',yearHint:4,desc:'분석 결과를 시각화하고 의뢰자에게 설명한다.'}
],
intl_trade:[
  {id:'intl_trade_trade_theory',name:'국제무역론',stat:'knowledge',yearHint:1,desc:'비교우위·무역정책·환율 이론을 배운다.'},
  {id:'intl_trade_practice',name:'무역실무·인코텀즈',stat:'business',yearHint:2,desc:'신용장·선적·통관 실무와 인코텀즈를 익힌다.'},
  {id:'intl_trade_trade_law',name:'국제통상법·관세법',stat:'politics',yearHint:3,desc:'WTO 협정과 관세·통상 분쟁 사례를 다룬다.'},
  {id:'intl_trade_trade_eng',name:'무역영어·비즈니스협상',stat:'charm',yearHint:2,desc:'무역 서신과 영문 계약, 협상 화법을 익힌다.'},
  {id:'intl_trade_scm',name:'글로벌공급망·물류',stat:'business',yearHint:4,desc:'국제물류·보세·공급망 리스크를 분석한다.'}
],
law:[
  {id:'law_constitution',name:'헌법',stat:'politics',yearHint:1,desc:'기본권과 국가조직, 헌법재판의 구조를 배운다.'},
  {id:'law_civil',name:'민법총칙·채권법',stat:'knowledge',yearHint:1,desc:'법률행위·계약·불법행위의 원리를 다룬다.'},
  {id:'law_criminal',name:'형법',stat:'politics',yearHint:2,desc:'범죄 성립요건과 형벌, 주요 범죄를 배운다.'},
  {id:'law_commercial',name:'상법',stat:'business',yearHint:3,desc:'상행위·회사법·어음·보험법을 다룬다.'},
  {id:'law_admin',name:'행정법',stat:'politics',yearHint:3,desc:'행정행위·행정구제와 공법 원칙을 배운다.'}
],
public_admin:[
  {id:'public_admin_intro',name:'행정학개론',stat:'politics',yearHint:1,desc:'공공조직과 행정 기능의 기본 이론을 배운다.'},
  {id:'public_admin_policy',name:'정책학·정책분석',stat:'politics',yearHint:2,desc:'정책의제·집행·평가와 분석 기법을 배운다.'},
  {id:'public_admin_org_hr',name:'조직·인사행정',stat:'politics',yearHint:2,desc:'조직 구조와 공직 인사제도를 다룬다.'},
  {id:'public_admin_finance',name:'재무행정·예산',stat:'business',yearHint:3,desc:'예산 편성·집행과 재정 성과를 배운다.'},
  {id:'public_admin_local',name:'지방행정·공공관리',stat:'politics',yearHint:4,desc:'지방자치와 도시행정, 갈등관리를 배운다.'}
],
math:[
  {id:'math_analysis',name:'미적분·해석학',stat:'knowledge',yearHint:1,desc:'극한·연속·미분·적분을 엄밀하게 다룬다.'},
  {id:'math_linear',name:'선형대수학',stat:'knowledge',yearHint:1,desc:'행렬·벡터공간·선형변환을 배운다.'},
  {id:'math_algebra',name:'정수론·현대대수학',stat:'knowledge',yearHint:2,desc:'군·환·체와 수론의 구조를 탐구한다.'},
  {id:'math_complex',name:'복소함수론',stat:'knowledge',yearHint:3,desc:'복소해석함수와 유수·등각사상을 다룬다.'},
  {id:'math_probability',name:'확률론·수치해석',stat:'knowledge',yearHint:3,desc:'확률과정과 수치 알고리즘을 배운다.'}
],
physics:[
  {id:'physics_general',name:'일반물리학',stat:'knowledge',yearHint:1,desc:'역학·전자기·열·파동의 기초를 실험과 함께 배운다.'},
  {id:'physics_mechanics_em',name:'역학·전자기학',stat:'knowledge',yearHint:2,desc:'뉴턴역학과 맥스웰 방정식을 다룬다.'},
  {id:'physics_quantum',name:'양자역학',stat:'knowledge',yearHint:3,desc:'파동함수·슈뢰딩거 방정식·각운동량을 배운다.'},
  {id:'physics_stat_thermal',name:'열통계물리',stat:'knowledge',yearHint:3,desc:'통계역학으로 열현상과 상전이를 설명한다.'},
  {id:'physics_astro_lab',name:'천체관측·현대물리실험',stat:'knowledge',yearHint:4,desc:'망원경 관측과 현대물리 실험을 수행한다.'}
],
chemistry:[
  {id:'chemistry_general',name:'일반화학',stat:'knowledge',yearHint:1,desc:'원자구조·화학결합·반응의 기본을 배운다.'},
  {id:'chemistry_organic',name:'유기화학',stat:'knowledge',yearHint:2,desc:'탄소 화합물의 반응 메커니즘과 합성을 다룬다.'},
  {id:'chemistry_physical',name:'물리화학',stat:'knowledge',yearHint:2,desc:'화학열역학·양자화학·반응속도를 배운다.'},
  {id:'chemistry_analytical',name:'분석화학·기기분석',stat:'knowledge',yearHint:3,desc:'정량분석과 크로마토그래피·분광법을 익힌다.'},
  {id:'chemistry_inorganic_lab',name:'무기화학·화학실험',stat:'knowledge',yearHint:3,desc:'배위화합물과 합성·분석 실험을 한다.'}
],
biology:[
  {id:'biology_general',name:'일반생물학',stat:'knowledge',yearHint:1,desc:'세포·유전·생태 등 생명현상의 기초를 배운다.'},
  {id:'biology_cell_mol',name:'세포·분자생물학',stat:'knowledge',yearHint:2,desc:'세포 소기관과 유전자 발현 조절을 다룬다.'},
  {id:'biology_genetics',name:'유전학',stat:'knowledge',yearHint:2,desc:'멘델 유전과 유전자 변이·발생을 배운다.'},
  {id:'biology_biochem_micro',name:'생화학·미생물학',stat:'knowledge',yearHint:3,desc:'대사 경로와 병원성 미생물을 다룬다.'},
  {id:'biology_lab_research',name:'생물실험·연구실습',stat:'knowledge',yearHint:4,desc:'분자생물학 실험과 논문 세미나를 수행한다.'}
],
earth:[
  {id:'earth_geology',name:'지질학개론',stat:'knowledge',yearHint:1,desc:'지구 내부 구조와 암석·지층의 형성을 배운다.'},
  {id:'earth_atmospheric',name:'대기과학·기상학',stat:'knowledge',yearHint:2,desc:'대기순환과 기상 예측, 기후변화를 다룬다.'},
  {id:'earth_ocean',name:'해양학',stat:'knowledge',yearHint:2,desc:'해양 순환과 해양생태, 해저지형을 배운다.'},
  {id:'earth_geochem',name:'환경화학·지구화학',stat:'knowledge',yearHint:3,desc:'오염물질의 이동과 지구화학 순환을 분석한다.'},
  {id:'earth_geophysics',name:'지구물리탐사·야외실습',stat:'health',yearHint:4,desc:'지진·중력 탐사와 야외 지질답사를 한다.'}
],
ee:[
  {id:'ee_circuits',name:'회로이론',stat:'knowledge',yearHint:1,desc:'회로 해석과 교류·과도응답을 배운다.'},
  {id:'ee_em',name:'전자기학',stat:'knowledge',yearHint:2,desc:'전기장·자기장과 맥스웰 방정식을 다룬다.'},
  {id:'ee_power',name:'전기기기·전력공학',stat:'knowledge',yearHint:2,desc:'발전·송전·배전과 전동기 원리를 배운다.'},
  {id:'ee_signals',name:'신호와 시스템·제어',stat:'knowledge',yearHint:3,desc:'푸리에·라플라스 변환과 제어계를 다룬다.'},
  {id:'ee_circuit_lab',name:'전자회로설계·실험',stat:'knowledge',yearHint:3,desc:'다이오드·트랜지스터 회로를 설계·측정한다.'}
],
mech:[
  {id:'mech_statics_dynamics',name:'정역학·동역학',stat:'knowledge',yearHint:1,desc:'힘의 평형과 운동방정식을 다룬다.'},
  {id:'mech_materials_mech',name:'재료역학',stat:'knowledge',yearHint:2,desc:'응력·변형률과 보·축의 강도를 해석한다.'},
  {id:'mech_thermo_fluid',name:'열역학·유체역학',stat:'knowledge',yearHint:2,desc:'에너지 변환과 유동·손실을 배운다.'},
  {id:'mech_design_cad',name:'기계설계·CAD',stat:'knowledge',yearHint:3,desc:'도면 작성과 기계요소 설계를 실습한다.'},
  {id:'mech_lab_practice',name:'생산·자동차공학실습',stat:'health',yearHint:4,desc:'가공·측정·자동차 실험을 현장에서 한다.'}
],
engineering:[
  {id:'engineering_ds',name:'자료구조',stat:'knowledge',yearHint:2,desc:'배열·트리·그래프와 해시의 구현과 응용을 배운다.'},
  {id:'engineering_algo',name:'알고리즘',stat:'knowledge',yearHint:2,desc:'정렬·탐색·동적계획법·그래프 알고리즘을 분석한다.'},
  {id:'engineering_os',name:'운영체제',stat:'knowledge',yearHint:3,desc:'프로세스·스케줄링·메모리·파일시스템을 다룬다.'},
  {id:'engineering_db',name:'데이터베이스',stat:'knowledge',yearHint:3,desc:'SQL·정규화·트랜잭션과 DB 설계를 실습한다.'},
  {id:'engineering_network',name:'컴퓨터네트워크',stat:'knowledge',yearHint:3,desc:'TCP/IP·라우팅·HTTP와 네트워크 프로그래밍을 배운다.'}
],
ai:[
  {id:'ai_ml_basic',name:'머신러닝 기초',stat:'knowledge',yearHint:2,desc:'지도·비지도 학습과 모델 평가를 배운다.'},
  {id:'ai_deep_learning',name:'딥러닝',stat:'knowledge',yearHint:3,desc:'신경망·역전파·CNN·RNN 구조를 실습한다.'},
  {id:'ai_cv_nlp',name:'컴퓨터비전·자연어처리',stat:'knowledge',yearHint:3,desc:'이미지 인식과 언어모델 응용을 다룬다.'},
  {id:'ai_gen_rl',name:'생성형 AI·강화학습',stat:'knowledge',yearHint:4,desc:'생성모델과 강화학습 알고리즘을 구현한다.'},
  {id:'ai_capstone',name:'AI 캡스톤 프로젝트',stat:'business',yearHint:4,desc:'팀 프로젝트로 AI 서비스를 기획·구현·발표한다.'}
],
datascience:[
  {id:'datascience_programming',name:'데이터 프로그래밍',stat:'knowledge',yearHint:1,desc:'파이썬으로 데이터 수집·정제를 익힌다.'},
  {id:'datascience_sql_db',name:'데이터베이스·SQL',stat:'knowledge',yearHint:2,desc:'관계형 DB 설계와 SQL 분석 쿼리를 다룬다.'},
  {id:'datascience_stat_model',name:'통계모델링·회귀분석',stat:'knowledge',yearHint:2,desc:'회귀·분류 모형과 가설검정을 적용한다.'},
  {id:'datascience_bigdata',name:'빅데이터·분산처리',stat:'knowledge',yearHint:3,desc:'분산처리와 클라우드로 대용량 데이터를 다룬다.'},
  {id:'datascience_viz_capstone',name:'데이터시각화·캡스톤',stat:'business',yearHint:4,desc:'대시보드와 분석 보고서로 인사이트를 전달한다.'}
],
semiconductor:[
  {id:'semiconductor_device_physics',name:'반도체물리',stat:'knowledge',yearHint:2,desc:'에너지밴드·캐리어 통계·PN접합을 배운다.'},
  {id:'semiconductor_devices',name:'반도체소자',stat:'knowledge',yearHint:2,desc:'MOSFET·BJT·메모리 소자의 동작을 다룬다.'},
  {id:'semiconductor_process',name:'공정공학·박막공정',stat:'knowledge',yearHint:3,desc:'포토·식각·증착·CMP 공정을 배운다.'},
  {id:'semiconductor_ic_design',name:'회로설계·디지털IC',stat:'knowledge',yearHint:3,desc:'CMOS 회로와 Verilog 설계를 실습한다.'},
  {id:'semiconductor_fab_lab',name:'반도체계측·클린룸실습',stat:'knowledge',yearHint:4,desc:'클린룸에서 소자 제작과 계측을 한다.'}
],
chemical_eng:[
  {id:'chemical_eng_thermo_reaction',name:'화공열역학·반응공학',stat:'knowledge',yearHint:2,desc:'상평형과 반응속도·반응기 설계를 다룬다.'},
  {id:'chemical_eng_transport',name:'유체역학·전달현상',stat:'knowledge',yearHint:2,desc:'열·물질·운동량 전달을 배운다.'},
  {id:'chemical_eng_process_design',name:'공정설계·공정제어',stat:'knowledge',yearHint:3,desc:'공정 흐름도와 제어계를 설계한다.'},
  {id:'chemical_eng_catalyst_polymer',name:'촉매·고분자공학',stat:'knowledge',yearHint:3,desc:'촉매 반응과 고분자 합성·가공을 배운다.'},
  {id:'chemical_eng_plant_lab',name:'화공플랜트 실습',stat:'health',yearHint:4,desc:'플랜트 장비 운전과 안전 실습을 한다.'}
],
materials:[
  {id:'materials_intro',name:'재료과학개론',stat:'knowledge',yearHint:1,desc:'결정구조·결함·상평형의 기초를 배운다.'},
  {id:'materials_metal_ceramic',name:'금속·세라믹재료',stat:'knowledge',yearHint:2,desc:'합금과 세라믹의 미세조직과 물성을 다룬다.'},
  {id:'materials_polymer_nano',name:'고분자·나노소재',stat:'knowledge',yearHint:3,desc:'고분자 합성과 나노입자 제조를 배운다.'},
  {id:'materials_semicon_battery',name:'반도체·배터리 소재',stat:'knowledge',yearHint:3,desc:'웨이퍼 소재와 전극·전해질 소재를 배운다.'},
  {id:'materials_analysis_lab',name:'재료분석·실험실습',stat:'knowledge',yearHint:4,desc:'XRD·SEM으로 미세조직과 물성을 분석한다.'}
],
industrial:[
  {id:'industrial_or',name:'경영과학·OR',stat:'knowledge',yearHint:2,desc:'선형계획·대기행렬·시뮬레이션으로 의사결정을 최적화한다.'},
  {id:'industrial_production',name:'생산시스템·품질관리',stat:'business',yearHint:2,desc:'생산계획과 공정 품질을 관리한다.'},
  {id:'industrial_stats_quality',name:'실험계획·통계품질',stat:'knowledge',yearHint:3,desc:'실험계획법과 통계적 품질개선을 다룬다.'},
  {id:'industrial_scm',name:'물류·공급망관리',stat:'business',yearHint:3,desc:'수요예측·재고·수송 네트워크를 설계한다.'},
  {id:'industrial_capstone',name:'산업공학 캡스톤',stat:'business',yearHint:4,desc:'기업·공장의 문제를 팀 컨설팅으로 해결한다.'}
],
nuclear:[
  {id:'nuclear_intro',name:'원자력공학개론',stat:'knowledge',yearHint:2,desc:'핵분열·방사선·원자력 발전의 기초를 배운다.'},
  {id:'nuclear_reactor',name:'원자로물리·열수력',stat:'knowledge',yearHint:3,desc:'중성자 확산과 노심 열전달을 해석한다.'},
  {id:'nuclear_fuel_radiation',name:'핵연료·방사선공학',stat:'knowledge',yearHint:3,desc:'핵연료 주기와 방사선 차폐·계측을 다룬다.'},
  {id:'nuclear_energy_sys',name:'에너지시스템·신재생',stat:'knowledge',yearHint:3,desc:'원전·태양광·풍력·ESS를 비교 분석한다.'},
  {id:'nuclear_safety_lab',name:'원전안전·방사선실습',stat:'health',yearHint:4,desc:'안전해석과 방사선 계측 실습을 한다.'}
],
aerospace:[
  {id:'aerospace_aerodynamics',name:'공기역학',stat:'knowledge',yearHint:2,desc:'익형 이론과 압축성·점성 유동을 다룬다.'},
  {id:'aerospace_flight_dynamics',name:'비행역학',stat:'knowledge',yearHint:3,desc:'항공기 운동방정식과 안정성·조종성을 해석한다.'},
  {id:'aerospace_propulsion',name:'추진공학',stat:'knowledge',yearHint:3,desc:'제트엔진·로켓 추진과 연소 이론을 배운다.'},
  {id:'aerospace_orbit',name:'우주궤도역학',stat:'knowledge',yearHint:3,desc:'케플러 궤도와 위성 자세제어를 계산한다.'},
  {id:'aerospace_avionics',name:'항공전자·비행제어',stat:'knowledge',yearHint:4,desc:'비행제어·항법·자동조종 시스템을 설계한다.'}
],
bio_eng:[
  {id:'bio_eng_biochem_mol',name:'생명화학·분자생물학',stat:'knowledge',yearHint:2,desc:'생체분자와 유전정보의 흐름을 배운다.'},
  {id:'bio_eng_genetic_cell',name:'유전공학·세포배양',stat:'knowledge',yearHint:2,desc:'유전자 재조합과 동물세포 배양을 실습한다.'},
  {id:'bio_eng_bioprocess',name:'바이오공정·발효공학',stat:'knowledge',yearHint:3,desc:'배양기 스케일업과 정제 공정을 설계한다.'},
  {id:'bio_eng_pharma_bio',name:'의약바이오·바이오소재',stat:'knowledge',yearHint:3,desc:'항체의약품과 바이오소재 개발을 다룬다.'},
  {id:'bio_eng_lab_qc',name:'바이오실험·품질관리실습',stat:'health',yearHint:4,desc:'GMP 품질관리와 분석 실습을 한다.'}
],
robotics:[
  {id:'robotics_intro',name:'로봇공학개론',stat:'knowledge',yearHint:1,desc:'로봇의 구성요소와 자율주행·매니퓰레이션을 개괄한다.'},
  {id:'robotics_kinematics',name:'기구학·동역학',stat:'knowledge',yearHint:2,desc:'정·역기구학과 관절 토크를 해석한다.'},
  {id:'robotics_control_sensor',name:'제어공학·센서',stat:'knowledge',yearHint:3,desc:'PID·상태공간 제어와 센서 융합을 배운다.'},
  {id:'robotics_embedded_vision',name:'임베디드·로봇비전',stat:'knowledge',yearHint:3,desc:'ROS와 영상 처리로 로봇을 구동한다.'},
  {id:'robotics_mechatronics_lab',name:'자율로봇·메카트로닉스실습',stat:'knowledge',yearHint:4,desc:'자율주행 로봇을 팀으로 제작한다.'}
],
architecture:[
  {id:'architecture_drawing',name:'건축제도·표현기법',stat:'knowledge',yearHint:1,desc:'제도 도면과 스케치·모형 표현을 익힌다.'},
  {id:'architecture_studio1',name:'건축설계 스튜디오 1',stat:'knowledge',yearHint:2,desc:'소규모 주거 공간을 설계하고 크릿한다.'},
  {id:'architecture_history_theory',name:'건축사·건축이론',stat:'knowledge',yearHint:3,desc:'동서양 건축사와 현대 건축이론을 배운다.'},
  {id:'architecture_structure_env',name:'건축구조·환경설비',stat:'knowledge',yearHint:4,desc:'구조 시스템과 설비·빛·소리를 설계에 반영한다.'},
  {id:'architecture_urban_studio',name:'도시설계 스튜디오',stat:'charm',yearHint:5,desc:'도시 블록과 공공공간을 팀으로 설계한다.'},
  {id:'architecture_thesis_practice',name:'졸업설계·실무실습',stat:'knowledge',yearHint:6,desc:'실무사무소 인턴과 졸업설계로 건축사 수련을 쌓는다.'}
],
arch_eng:[
  {id:'arch_eng_mechanics',name:'공업역학·구조역학',stat:'knowledge',yearHint:1,desc:'힘·모멘트와 구조물의 반력을 계산한다.'},
  {id:'arch_eng_rc_steel',name:'철근콘크리트·강구조',stat:'knowledge',yearHint:2,desc:'철콘·철골 부재의 설계와 접합을 배운다.'},
  {id:'arch_eng_construction',name:'건축시공·건설관리',stat:'business',yearHint:3,desc:'공정·원가·품질·안전 관리를 익힌다.'},
  {id:'arch_eng_env_equip',name:'건축환경설비',stat:'knowledge',yearHint:3,desc:'냉난방·환기·소방 설비를 설계한다.'},
  {id:'arch_eng_capstone_lab',name:'건축공학 설계·실험실습',stat:'knowledge',yearHint:4,desc:'구조 실험과 종합설계 프로젝트를 한다.'}
],
civil:[
  {id:'civil_mechanics',name:'토목역학·재료',stat:'knowledge',yearHint:1,desc:'재료의 역학적 성질과 구조 해석을 배운다.'},
  {id:'civil_structure',name:'구조해석·설계',stat:'knowledge',yearHint:2,desc:'교량·빌딩의 구조 모델링과 설계를 다룬다.'},
  {id:'civil_hydraulics',name:'수리·수문학',stat:'knowledge',yearHint:3,desc:'개수로 유동과 홍수·유출 해석을 배운다.'},
  {id:'civil_survey_road',name:'측량학·도로공학',stat:'knowledge',yearHint:2,desc:'GPS 측량과 도로 선형·포장 설계를 배운다.'},
  {id:'civil_cm_lab',name:'건설관리·토목설계실습',stat:'business',yearHint:4,desc:'건설 프로젝트 관리와 종합설계를 수행한다.'}
],
urban:[
  {id:'urban_planning_intro',name:'도시계획개론',stat:'politics',yearHint:1,desc:'도시의 형성과 계획 제도의 기초를 배운다.'},
  {id:'urban_space_land',name:'도시공간·토지이용',stat:'knowledge',yearHint:2,desc:'용도지역과 도시공간 구조를 분석한다.'},
  {id:'urban_transport',name:'교통계획·교통공학',stat:'knowledge',yearHint:3,desc:'교통수요 예측과 대중교통 계획을 세운다.'},
  {id:'urban_realestate',name:'부동산개발·도시경제',stat:'business',yearHint:3,desc:'개발 사업성과 도시경제 지표를 평가한다.'},
  {id:'urban_regen_studio',name:'도시재생·계획실습',stat:'politics',yearHint:4,desc:'노후지역 재생 프로젝트와 계획안을 만든다.'}
],
environment:[
  {id:'environment_chem_micro',name:'환경화학·환경미생물',stat:'knowledge',yearHint:1,desc:'오염물질 화학과 수처리 미생물을 배운다.'},
  {id:'environment_water',name:'수질공학',stat:'knowledge',yearHint:2,desc:'먹는물·하수 처리 공정을 설계한다.'},
  {id:'environment_air',name:'대기오염제어',stat:'knowledge',yearHint:3,desc:'집진·탈황·탈질 설비와 대기 관리 기준을 다룬다.'},
  {id:'environment_waste_energy',name:'폐기물·에너지자원',stat:'knowledge',yearHint:3,desc:'폐기물 처리와 자원·에너지 회수를 배운다.'},
  {id:'environment_eia_lab',name:'환경영향평가·실험실습',stat:'health',yearHint:4,desc:'수질·대기 시료 분석과 영향평가서를 작성한다.'}
],
safety_major:[
  {id:'safety_major_intro',name:'산업안전개론',stat:'health',yearHint:1,desc:'재해 발생 원리와 안전 법규·제도를 배운다.'},
  {id:'safety_major_hygiene',name:'산업위생·인간공학',stat:'health',yearHint:2,desc:'작업환경 측정과 인간공학적 개선을 다룬다.'},
  {id:'safety_major_risk',name:'안전관리계획·위험성평가',stat:'business',yearHint:3,desc:'위험성평가와 안전보건경영체계를 수립한다.'},
  {id:'safety_major_fire_hazmat',name:'소방·위험물공학',stat:'health',yearHint:3,desc:'화재 역학과 위험물 저장·취급을 배운다.'},
  {id:'safety_major_drill',name:'재난안전·비상대응실습',stat:'health',yearHint:4,desc:'화재·붕괴 대피와 응급대응 훈련을 한다.'}
],
medical:[
  {id:'medical_anatomy',name:'해부학',stat:'knowledge',yearHint:3,desc:'인체 장기와 신경·혈관의 구조를 해부 실습으로 익힌다.'},
  {id:'medical_physiology',name:'생리학',stat:'knowledge',yearHint:3,desc:'세포·장기계의 정상 기능과 항상성을 배운다.'},
  {id:'medical_pathology',name:'병리학',stat:'knowledge',yearHint:4,desc:'질병의 원인과 조직·세포 병변을 관찰한다.'},
  {id:'medical_pharmacology',name:'약리학',stat:'knowledge',yearHint:4,desc:'약물의 작용기전과 부작용·상호작용을 다룬다.'},
  {id:'medical_internal_med',name:'내과학',stat:'knowledge',yearHint:5,desc:'순환기·소화기·호흡기 질환의 진단과 치료를 배운다.'},
  {id:'medical_clinical_clerk',name:'임상실습',stat:'health',yearHint:6,desc:'병원에서 병동·외래 진료를 실습한다.'}
],
dental:[
  {id:'dental_oral_anatomy',name:'구강해부학',stat:'knowledge',yearHint:3,desc:'치아·악골·구강조직의 해부를 익힌다.'},
  {id:'dental_dental_materials',name:'치과재료학',stat:'knowledge',yearHint:3,desc:'인상재·보철재·레진의 성질과 조작을 배운다.'},
  {id:'dental_prosthodontics',name:'보철학',stat:'knowledge',yearHint:4,desc:'크라운·브릿지·틀니의 설계와 제작을 다룬다.'},
  {id:'dental_periodontics',name:'치주학',stat:'knowledge',yearHint:4,desc:'치주질환 진단과 스케일링·치주수술을 배운다.'},
  {id:'dental_omfs',name:'구강악안면외과학',stat:'health',yearHint:5,desc:'발치·임플란트·악안면 수술을 다룬다.'},
  {id:'dental_clinical_practice',name:'치과임상실습',stat:'health',yearHint:6,desc:'치과병원에서 환자 진료를 실습한다.'}
],
oriental:[
  {id:'oriental_classics',name:'한의학원론·동의보감',stat:'knowledge',yearHint:3,desc:'음양오행과 한의학 고전의 이론 체계를 배운다.'},
  {id:'oriental_meridian_acupuncture',name:'경락·침구학',stat:'health',yearHint:4,desc:'경혈 위치와 침·뜸·부항 시술을 익힌다.'},
  {id:'oriental_herbology',name:'본초학·방제학',stat:'knowledge',yearHint:4,desc:'한약재의 효능과 처방 구성 원리를 배운다.'},
  {id:'oriental_diagnostics',name:'진단학·한방내과학',stat:'knowledge',yearHint:5,desc:'사진·맥진과 내과 질환 변증을 다룬다.'},
  {id:'oriental_obgyn_peds',name:'한방부인·소아과학',stat:'knowledge',yearHint:5,desc:'부인과·소아 질환의 한방 치료를 배운다.'},
  {id:'oriental_clinic_practice',name:'한방병원 임상실습',stat:'health',yearHint:6,desc:'한방병원에서 진료·침구 실습을 한다.'}
],
pharmacy:[
  {id:'pharmacy_pharmacognosy',name:'약학개론·생약학',stat:'knowledge',yearHint:3,desc:'생약 성분과 천연물 의약품을 배운다.'},
  {id:'pharmacy_medicinal_analysis',name:'약품분석·의약화학',stat:'knowledge',yearHint:3,desc:'의약품 정량법과 신약 분자설계를 다룬다.'},
  {id:'pharmacy_pharmacology',name:'약리학·병태생리',stat:'knowledge',yearHint:4,desc:'약물 작용과 질병의 생리적 변화를 배운다.'},
  {id:'pharmacy_pharmaceutics',name:'제약학·약제학',stat:'knowledge',yearHint:4,desc:'제제 설계와 생체이용률, GMP를 배운다.'},
  {id:'pharmacy_clinical_pharm',name:'임상약학·복약지도',stat:'charm',yearHint:5,desc:'처방 검토와 환자 복약상담을 실습한다.'},
  {id:'pharmacy_pharmacy_practice',name:'병원·약국 실무실습',stat:'health',yearHint:6,desc:'병원 약제부와 약국에서 현장 실습을 한다.'}
],
vet:[
  {id:'vet_vet_anatomy',name:'수의해부학',stat:'knowledge',yearHint:3,desc:'개·소·말 등 가축의 장기와 골격을 해부한다.'},
  {id:'vet_vet_physio',name:'수의생리학·약리학',stat:'knowledge',yearHint:3,desc:'동물의 생리 기능과 동물용 약물을 배운다.'},
  {id:'vet_vet_patho',name:'수의병리·미생물학',stat:'knowledge',yearHint:4,desc:'동물 질병의 병변과 병원체를 진단한다.'},
  {id:'vet_vet_clinic',name:'수의내과학·외과학',stat:'knowledge',yearHint:4,desc:'반려동물·산업동물의 진료와 수술을 배운다.'},
  {id:'vet_vet_epidemiology',name:'수의전염병·공중보건',stat:'politics',yearHint:5,desc:'가축 방역과 인수공통전염병 관리를 다룬다.'},
  {id:'vet_animal_hospital',name:'동물병원 임상실습',stat:'health',yearHint:6,desc:'동물병원에서 진료·수술·검사를 실습한다.'}
],
nursing:[
  {id:'nursing_foundations',name:'기초간호학·해부생리',stat:'knowledge',yearHint:1,desc:'인체 구조와 간호학의 기본 개념을 배운다.'},
  {id:'nursing_skills',name:'기본간호학·간호술기',stat:'health',yearHint:2,desc:'활력징후·투약·상처간호 술기를 실습한다.'},
  {id:'nursing_adult',name:'성인간호학',stat:'knowledge',yearHint:3,desc:'호흡·순환·내분비 질환 간호를 다룬다.'},
  {id:'nursing_maternal_child',name:'모성·아동간호학',stat:'charm',yearHint:3,desc:'임부·신생아·아동의 간호과정을 배운다.'},
  {id:'nursing_community_psych',name:'지역사회·정신간호학',stat:'charm',yearHint:4,desc:'보건소·재택 간호와 정신질환 간호를 다룬다.'},
  {id:'nursing_clinical_practicum',name:'임상실습',stat:'health',yearHint:4,desc:'병동·중환자실·외래에서 간호를 실습한다.'}
],
physical_therapy:[
  {id:'physical_therapy_anatomy_physio',name:'해부생리학',stat:'knowledge',yearHint:1,desc:'근육·관절·신경계의 구조와 기능을 배운다.'},
  {id:'physical_therapy_kinesiology',name:'운동학·기능해부',stat:'knowledge',yearHint:2,desc:'관절 운동과 보행, 자세 분석을 익힌다.'},
  {id:'physical_therapy_assessment',name:'물리치료평가·진단',stat:'health',yearHint:2,desc:'관절가동범위·근력·통증 평가를 실습한다.'},
  {id:'physical_therapy_musculoskeletal',name:'근골격계 물리치료',stat:'health',yearHint:3,desc:'도수치료·운동치료로 근골격 질환을 다룬다.'},
  {id:'physical_therapy_neuro_peds',name:'신경계·소아 물리치료',stat:'health',yearHint:3,desc:'뇌졸중·발달장애 환자의 재활을 배운다.'},
  {id:'physical_therapy_clinical_practicum',name:'임상실습',stat:'health',yearHint:4,desc:'병원·재활센터에서 환자 치료를 실습한다.'}
],
clinical_pathology:[
  {id:'clinical_pathology_anat_physio',name:'생리학·해부학',stat:'knowledge',yearHint:1,desc:'인체 장기의 정상 구조와 기능을 배운다.'},
  {id:'clinical_pathology_clinical_chem',name:'임상화학·진단검사',stat:'knowledge',yearHint:2,desc:'혈액·소변의 생화학 검사와 판독을 배운다.'},
  {id:'clinical_pathology_microbiology',name:'임상미생물학',stat:'knowledge',yearHint:3,desc:'병원체 배양·동정과 항생제 감수성을 검사한다.'},
  {id:'clinical_pathology_hematology',name:'혈액학·면역혈청학',stat:'knowledge',yearHint:3,desc:'혈구 형태와 혈액형·면역 검사를 다룬다.'},
  {id:'clinical_pathology_histo_molecular',name:'조직검사·분자진단',stat:'knowledge',yearHint:4,desc:'조직 염색과 분자진단 검사를 실습한다.'},
  {id:'clinical_pathology_clinical_practicum',name:'임상병리 실습',stat:'health',yearHint:4,desc:'병원 진단검사의학과에서 검사 실습을 한다.'}
],
radiology:[
  {id:'radiology_physics_terms',name:'방사선물리·의학용어',stat:'knowledge',yearHint:1,desc:'방사선 발생 원리와 의학 용어를 배운다.'},
  {id:'radiology_biology_imaging',name:'방사선생물학·기초영상',stat:'knowledge',yearHint:2,desc:'방사선의 생체 영향과 영상 형성을 다룬다.'},
  {id:'radiology_radiographic',name:'영상의학검사기술',stat:'health',yearHint:3,desc:'촬영 자세와 노출 조건, 영상 품질을 익힌다.'},
  {id:'radiology_ct_mri',name:'CT·MRI 영상검사',stat:'knowledge',yearHint:3,desc:'단층촬영 원리와 단면 해부를 판독한다.'},
  {id:'radiology_nuclear_therapy',name:'핵의학·방사선치료',stat:'knowledge',yearHint:3,desc:'핵의학 검사와 방사선 치료 계획을 배운다.'},
  {id:'radiology_clinical_practicum',name:'임상방사선 실습',stat:'health',yearHint:4,desc:'병원 영상의학과에서 촬영 실습을 한다.'}
],
dental_hygiene:[
  {id:'dental_hygiene_oral_anatomy',name:'구강해부·구강조직학',stat:'knowledge',yearHint:1,desc:'치아 형태와 구강 점막·치주 조직을 배운다.'},
  {id:'dental_hygiene_preventive',name:'예방치학·스케일링',stat:'health',yearHint:2,desc:'치면세균막 관리와 스케일링 술기를 익힌다.'},
  {id:'dental_hygiene_restorative_prosth',name:'치과보존·보철보조',stat:'health',yearHint:3,desc:'충전·인상·임시보철 보조를 실습한다.'},
  {id:'dental_hygiene_hygiene_mgmt',name:'치위생관리·구강보건',stat:'charm',yearHint:3,desc:'환자 구강보건교육과 관리계획을 세운다.'},
  {id:'dental_hygiene_clinical_practicum',name:'치과임상실습',stat:'health',yearHint:4,desc:'치과의원·병원에서 예방처치를 실습한다.'}
],
occupational_therapy:[
  {id:'occupational_therapy_intro',name:'작업치료개론·해부생리',stat:'knowledge',yearHint:1,desc:'작업치료의 개념과 인체 구조를 배운다.'},
  {id:'occupational_therapy_activity_analysis',name:'작업분석·활동치료',stat:'knowledge',yearHint:2,desc:'일상활동 분석과 치료 활동을 설계한다.'},
  {id:'occupational_therapy_pediatric_sensory',name:'아동발달·감각통합치료',stat:'health',yearHint:3,desc:'발달지연 아동의 감각통합 치료를 배운다.'},
  {id:'occupational_therapy_geriatric_cognitive',name:'노인·인지재활 작업치료',stat:'health',yearHint:3,desc:'치매·뇌손상 환자의 인지재활을 다룬다.'},
  {id:'occupational_therapy_clinical_practicum',name:'작업치료 임상실습',stat:'health',yearHint:4,desc:'병원·복지관에서 작업치료를 실습한다.'}
],
health_admin:[
  {id:'health_admin_public_health',name:'보건학개론',stat:'knowledge',yearHint:1,desc:'건강 결정요인과 보건의료체계를 배운다.'},
  {id:'health_admin_policy_admin',name:'보건정책·보건행정',stat:'politics',yearHint:2,desc:'보건의료 정책 형성과 행정 조직을 다룬다.'},
  {id:'health_admin_records_info',name:'의무기록관리·의료정보',stat:'knowledge',yearHint:3,desc:'의무기록과 의료정보시스템을 관리한다.'},
  {id:'health_admin_hospital_mgmt',name:'병원경영·의료재무',stat:'business',yearHint:3,desc:'병원 수익·원가·인사 관리를 배운다.'},
  {id:'health_admin_insurance_stats',name:'건강보험론·보건통계',stat:'knowledge',yearHint:4,desc:'건강보험 제도와 보건 통계 분석을 다룬다.'}
],
education:[
  {id:'education_intro',name:'교육학개론',stat:'knowledge',yearHint:1,desc:'교육의 목적·제도·역사와 기본 개념을 배운다.'},
  {id:'education_psych',name:'교육심리학',stat:'knowledge',yearHint:2,desc:'학습·발달·동기와 교육평가를 다룬다.'},
  {id:'education_curriculum',name:'교육과정·교육평가',stat:'knowledge',yearHint:2,desc:'교육과정 설계와 평가 도구를 개발한다.'},
  {id:'education_admin_socio',name:'교육행정·교육사회',stat:'politics',yearHint:3,desc:'학교 조직과 교육 불평등을 분석한다.'},
  {id:'education_lifelong',name:'평생교육·교수설계실습',stat:'charm',yearHint:4,desc:'성인학습자 교수설계와 교육 프로그램을 운영한다.'}
],
early_child:[
  {id:'early_child_development',name:'유아발달론',stat:'knowledge',yearHint:1,desc:'영유아의 신체·인지·정서 발달 단계를 배운다.'},
  {id:'early_child_curriculum_play',name:'유아교육과정·놀이지도',stat:'charm',yearHint:2,desc:'놀이 중심 교육과정과 교사의 상호작용을 익힌다.'},
  {id:'early_child_arts',name:'아동문학·음악·미술지도',stat:'charm',yearHint:2,desc:'동화·동요·미술 활동을 지도하는 법을 배운다.'},
  {id:'early_child_health_care',name:'유아건강·영유아보육',stat:'health',yearHint:3,desc:'영유아 건강·안전과 보육 실무를 다룬다.'},
  {id:'early_child_practicum',name:'유치원 현장실습',stat:'charm',yearHint:4,desc:'유치원·어린이집에서 수업 실습을 한다.'}
],
special_edu:[
  {id:'special_edu_intro',name:'특수교육개론',stat:'knowledge',yearHint:1,desc:'장애 유형과 특수교육의 역사·이념을 배운다.'},
  {id:'special_edu_by_disability',name:'장애영역별 교육론',stat:'knowledge',yearHint:2,desc:'시각·청각·지적·지체장애 교육을 다룬다.'},
  {id:'special_edu_material_at',name:'특수교육공학·보조공학',stat:'knowledge',yearHint:3,desc:'교재교구와 보조공학 기기를 활용한다.'},
  {id:'special_edu_behavior_counsel',name:'행동지원·심리상담',stat:'charm',yearHint:3,desc:'긍정적 행동지원과 부모 상담을 배운다.'},
  {id:'special_edu_practicum',name:'특수학교 현장실습',stat:'charm',yearHint:4,desc:'특수학교·치료센터에서 수업을 실습한다.'}
],
pe_edu:[
  {id:'pe_edu_pedagogy',name:'스포츠교육학·체육교재론',stat:'knowledge',yearHint:1,desc:'체육 교육과정과 교수·평가 이론을 배운다.'},
  {id:'pe_edu_science',name:'운동역학·운동생리학',stat:'knowledge',yearHint:2,desc:'인체 운동의 역학과 에너지 대사를 배운다.'},
  {id:'pe_edu_practical',name:'육상·구기·무용실기',stat:'health',yearHint:2,desc:'육상·축구·농구·무용 실기를 익힌다.'},
  {id:'pe_edu_teaching',name:'체육교과지도·교수법',stat:'charm',yearHint:3,desc:'수업 지도안 작성과 교수 행동을 연습한다.'},
  {id:'pe_edu_practicum',name:'체육수업·교생실습',stat:'health',yearHint:4,desc:'중·고등학교 체육수업을 참관·실습한다.'}
],
math_edu:[
  {id:'math_edu_theory_history',name:'수학교육론·수학사',stat:'knowledge',yearHint:1,desc:'수학 교육의 원리와 수학사 흐름을 배운다.'},
  {id:'math_edu_analysis_linear',name:'해석학·선형대수',stat:'knowledge',yearHint:2,desc:'미적분·해석과 행렬 이론을 엄밀하게 배운다.'},
  {id:'math_edu_number_geometry',name:'정수론·기하학',stat:'knowledge',yearHint:2,desc:'정수론과 유클리드·비유클리드 기하를 다룬다.'},
  {id:'math_edu_material_method',name:'수학교재연구·지도법',stat:'knowledge',yearHint:3,desc:'교과서 분석과 수업 모델·평가문항을 만든다.'},
  {id:'math_edu_practicum_coding',name:'수학교육 실습·코딩수업',stat:'charm',yearHint:4,desc:'교생실습과 소프트웨어 활용 수업을 한다.'}
],
food_nutrition:[
  {id:'food_nutrition_food_intro',name:'식품학개론',stat:'knowledge',yearHint:1,desc:'식품의 성분과 가공·저장 특성을 배운다.'},
  {id:'food_nutrition_nutrition',name:'영양학·영양생리',stat:'health',yearHint:2,desc:'탄수화물·단백질·지방 대사와 생애주기 영양을 다룬다.'},
  {id:'food_nutrition_chem_hygiene',name:'식품화학·식품위생',stat:'knowledge',yearHint:2,desc:'식품 반응과 식중독·위생관리를 배운다.'},
  {id:'food_nutrition_foodservice',name:'급식경영·단체급식',stat:'business',yearHint:3,desc:'급식 시설 운영과 식단·원가 관리를 익힌다.'},
  {id:'food_nutrition_clinical_edu',name:'임상영양·영양교육실습',stat:'charm',yearHint:4,desc:'질환별 영양치료와 영양 상담을 실습한다.'}
],
culinary:[
  {id:'culinary_science',name:'조리과학·식품학',stat:'knowledge',yearHint:1,desc:'조리 과정의 물리·화학 변화와 식품 특성을 배운다.'},
  {id:'culinary_practice_kr_west',name:'한식·양식·일식 조리실습',stat:'health',yearHint:2,desc:'칼질·조리법·플레이팅 기초를 실습한다.'},
  {id:'culinary_bakery_beverage',name:'제과제빵·식음료실습',stat:'charm',yearHint:2,desc:'제과제빵과 커피·음료 실습을 한다.'},
  {id:'culinary_management',name:'외식경영·메뉴개발',stat:'business',yearHint:3,desc:'외식 원가와 메뉴 기획·마케팅을 배운다.'},
  {id:'culinary_startup_practicum',name:'레스토랑 창업·현장실습',stat:'business',yearHint:4,desc:'레스토랑 운영 전반과 창업 계획을 실습한다.'}
],
fashion:[
  {id:'fashion_design_basic',name:'패션디자인기초·색채',stat:'charm',yearHint:1,desc:'패션 조형 원리와 색채·드로잉을 배운다.'},
  {id:'fashion_material_illust',name:'의류소재·패션일러스트',stat:'knowledge',yearHint:2,desc:'섬유 소재의 특성과 일러스트 표현을 익힌다.'},
  {id:'fashion_pattern_sewing',name:'패턴·의상제작',stat:'charm',yearHint:2,desc:'원형 패턴과 재봉·봉제로 옷을 만든다.'},
  {id:'fashion_marketing_md',name:'패션마케팅·패션MD',stat:'business',yearHint:3,desc:'트렌드 분석과 머천다이징 전략을 배운다.'},
  {id:'fashion_collection',name:'패션쇼·컬렉션실습',stat:'charm',yearHint:4,desc:'졸업 컬렉션을 기획·제작하고 런웨이에 올린다.'}
],
child_family:[
  {id:'child_family_child_dev',name:'아동발달론',stat:'knowledge',yearHint:1,desc:'영·유아기 인지·정서·사회성 발달을 배운다.'},
  {id:'child_family_family_rel',name:'가족관계·가족복지',stat:'knowledge',yearHint:2,desc:'가족 이론과 가족 상담·복지 정책을 다룬다.'},
  {id:'child_family_play_therapy',name:'아동상담·놀이치료',stat:'charm',yearHint:3,desc:'놀이치료 기법과 아동 상담 과정을 실습한다.'},
  {id:'child_family_child_welfare',name:'보육과정·아동복지실천',stat:'charm',yearHint:3,desc:'보육 프로그램과 아동복지 사례관리를 익힌다.'},
  {id:'child_family_practicum',name:'아동·가족 현장실습',stat:'charm',yearHint:4,desc:'어린이집·상담센터에서 현장 실습을 한다.'}
],
agri:[
  {id:'agri_crop_soil',name:'작물학·토양학',stat:'knowledge',yearHint:1,desc:'주요 작물의 생육과 토양 비옥도를 배운다.'},
  {id:'agri_horticulture',name:'원예학·재배학',stat:'knowledge',yearHint:2,desc:'채소·과수·화훼 재배 기술을 익힌다.'},
  {id:'agri_physiology_pest',name:'식물생리·병해충관리',stat:'knowledge',yearHint:3,desc:'식물 생리와 병해충 방제를 다룬다.'},
  {id:'agri_smart_farm',name:'스마트팜·농업경영',stat:'business',yearHint:3,desc:'환경제어 온실과 농산물 유통·경영을 배운다.'},
  {id:'agri_practicum',name:'농생명 실험·현장실습',stat:'health',yearHint:4,desc:'포장 실습과 조직배양·품질 분석을 한다.'}
],
animal:[
  {id:'animal_physio_nutrition',name:'동물생리학·동물영양',stat:'knowledge',yearHint:1,desc:'동물 장기 기능과 사료 영양을 배운다.'},
  {id:'animal_companion_behavior',name:'반려동물학·동물행동',stat:'charm',yearHint:2,desc:'반려동물 품종·행동·복지를 다룬다.'},
  {id:'animal_livestock_feed',name:'축산학·사료학',stat:'knowledge',yearHint:2,desc:'가축 사육과 사료 배합·급여 설계를 배운다.'},
  {id:'animal_disease_quarantine',name:'동물질병·방역위생',stat:'health',yearHint:3,desc:'가축 전염병과 방역·위생 관리를 배운다.'},
  {id:'animal_training_practicum',name:'반려동물 훈련·현장실습',stat:'charm',yearHint:4,desc:'훈련·미용 실습과 목장·펫산업 현장 체험을 한다.'}
],
design:[
  {id:'design_foundation',name:'디자인기초·조형실습',stat:'charm',yearHint:1,desc:'점·선·면과 색채, 발상 기법을 실습한다.'},
  {id:'design_visual_type',name:'시각디자인·타이포그래피',stat:'charm',yearHint:2,desc:'포스터·편집디자인과 한글 타이포그래피를 배운다.'},
  {id:'design_industrial_model',name:'산업디자인·제품모델링',stat:'knowledge',yearHint:2,desc:'제품 구조와 3D 모델링·목업을 실습한다.'},
  {id:'design_ux_branding',name:'UX·브랜드디자인',stat:'business',yearHint:3,desc:'사용자 경험과 브랜드 아이덴티티를 설계한다.'},
  {id:'design_portfolio',name:'졸업전·포트폴리오',stat:'charm',yearHint:4,desc:'포스터·제품 작품으로 졸업전시를 꾸린다.'}
],
music:[
  {id:'music_theory_harmony',name:'음악이론·화성학',stat:'knowledge',yearHint:1,desc:'화음 진행과 대위·형식 이론을 배운다.'},
  {id:'music_sight_ear',name:'시창·청음·악기실기',stat:'charm',yearHint:1,desc:'악보를 읽고 듣고 노래하며 전공 악기를 연습한다.'},
  {id:'music_history_composition',name:'음악사·작곡법',stat:'knowledge',yearHint:2,desc:'서양·한국 음악사와 작곡·편곡을 배운다.'},
  {id:'music_ensemble_production',name:'합주·음악제작실습',stat:'charm',yearHint:3,desc:'앙상블 합주와 음향·녹음 제작을 실습한다.'},
  {id:'music_recital_edu',name:'졸업연주·음악교육',stat:'charm',yearHint:4,desc:'졸업연주회를 준비하고 음악 교수법을 익힌다.'}
],
film:[
  {id:'film_intro',name:'연극·영화개론',stat:'knowledge',yearHint:1,desc:'연극·영화의 역사와 주요 이론을 배운다.'},
  {id:'film_script_directing',name:'시나리오·연출실습',stat:'charm',yearHint:2,desc:'시나리오 집필과 연출안을 실습한다.'},
  {id:'film_acting_stage',name:'연기·무대제작실습',stat:'charm',yearHint:2,desc:'연기 훈련과 무대미술·조명 제작을 익힌다.'},
  {id:'film_production_edit',name:'영화제작·촬영편집',stat:'charm',yearHint:3,desc:'촬영·편집·사운드로 단편영화를 만든다.'},
  {id:'film_graduation_work',name:'졸업작품·무대공연',stat:'charm',yearHint:4,desc:'단편영화와 연극 공연을 졸업작품으로 올린다.'}
],
fine_arts:[
  {id:'fine_arts_drawing',name:'드로잉·조형기초',stat:'charm',yearHint:1,desc:'소묘와 평면·입체 조형의 기초를 다진다.'},
  {id:'fine_arts_painting_sculpture',name:'회화·조소실기',stat:'charm',yearHint:2,desc:'전공별 표현 매체로 개인 작업을 진행한다.'},
  {id:'fine_arts_print_mixed',name:'판화·혼합매체',stat:'charm',yearHint:3,desc:'동판·목판화와 설치·매체 실험을 시도한다.'},
  {id:'fine_arts_art_history',name:'미술사·현대미술론',stat:'knowledge',yearHint:2,desc:'동서양 미술사와 현대미술 담론을 배운다.'},
  {id:'fine_arts_exhibition',name:'졸업작품·전시실습',stat:'charm',yearHint:4,desc:'개인전·단체전을 기획하고 작품을 전시한다.'}
],
dance:[
  {id:'dance_ballet_basic',name:'무용기초·발레테크닉',stat:'health',yearHint:1,desc:'몸의 정렬과 발레 기본 동작을 익힌다.'},
  {id:'dance_korean_modern',name:'한국무용·현대무용',stat:'health',yearHint:2,desc:'한국무용 호흡법과 현대무용 기법을 배운다.'},
  {id:'dance_music_improvisation',name:'무용음악·즉흥표현',stat:'charm',yearHint:2,desc:'무용 음악의 이해와 즉흥 몸짓 표현을 실습한다.'},
  {id:'dance_choreography',name:'안무법·무대창작',stat:'charm',yearHint:3,desc:'안무 구성과 무대 연출·조명을 배운다.'},
  {id:'dance_performance',name:'정기공연·졸업무대',stat:'charm',yearHint:4,desc:'정기공연과 졸업무대 작품을 완성한다.'}
],
sports:[
  {id:'sports_science_intro',name:'스포츠과학개론',stat:'knowledge',yearHint:1,desc:'스포츠생리·운동역학·영양의 기초를 배운다.'},
  {id:'sports_training',name:'트레이닝론·운동처방',stat:'health',yearHint:2,desc:'근력·지구력 훈련과 운동 처방을 설계한다.'},
  {id:'sports_psych_teaching',name:'스포츠심리·지도법',stat:'charm',yearHint:3,desc:'선수 동기부여와 운동 지도법을 배운다.'},
  {id:'sports_management',name:'스포츠경영·마케팅',stat:'business',yearHint:3,desc:'스포츠 구단·이벤트 운영과 스폰서십을 다룬다.'},
  {id:'sports_practicum',name:'현장지도·구단인턴십',stat:'health',yearHint:4,desc:'현장 지도 실습과 구단·체육시설 인턴십을 한다.'}
],
college_tech:[
  {id:'college_tech_circuits',name:'전기회로·전기설비',stat:'knowledge',yearHint:1,desc:'회로 해석과 전기 설비 도면을 읽는다.'},
  {id:'college_tech_electronics_plc',name:'전자회로·PLC제어',stat:'knowledge',yearHint:2,desc:'전자 부품과 시퀀스·PLC 제어를 실습한다.'},
  {id:'college_tech_machines',name:'전기기기·시퀀스제어',stat:'knowledge',yearHint:2,desc:'변압기·전동기와 자동제어 회로를 다룬다.'},
  {id:'college_tech_field_practice',name:'산업안전·현장실습',stat:'health',yearHint:2,desc:'전기 설비 시공·유지보수 현장을 실습한다.'}
],
college_biz:[
  {id:'college_biz_accounting',name:'회계원리·전산회계',stat:'business',yearHint:1,desc:'회계 순환과 전산회계 프로그램을 익힌다.'},
  {id:'college_biz_tax_practice',name:'세무실무·부가가치세',stat:'business',yearHint:2,desc:'신고서 작성과 부가가치세·소득세 실무를 배운다.'},
  {id:'college_biz_office',name:'사무관리·컴퓨터활용',stat:'knowledge',yearHint:1,desc:'문서·스프레드시트와 사무 자동화를 실습한다.'},
  {id:'college_biz_distribution',name:'유통·판매관리실무',stat:'business',yearHint:2,desc:'상품 관리와 판매·고객 응대 실무를 배운다.'}
],
college_care:[
  {id:'college_care_nurse_aide_basic',name:'간호조무기초·해부생리',stat:'knowledge',yearHint:1,desc:'인체 구조와 간호조무 업무 범위를 배운다.'},
  {id:'college_care_elder_care',name:'요양보호·노인케어실습',stat:'health',yearHint:2,desc:'일상생활 지원과 노인 돌봄 술기를 실습한다.'},
  {id:'college_care_first_aid',name:'응급처치·감염관리',stat:'health',yearHint:2,desc:'심폐소생술과 감염 예방 수칙을 익힌다.'},
  {id:'college_care_welfare_practice',name:'사회복지현장실습',stat:'charm',yearHint:2,desc:'복지시설·요양원에서 돌봄 실습을 한다.'}
],
college_semi:[
  {id:'college_semi_process_basic',name:'반도체공정기초',stat:'knowledge',yearHint:1,desc:'포토·식각·증착 공정의 순서를 배운다.'},
  {id:'college_semi_equipment_vacuum',name:'장비유지보수·진공기술',stat:'knowledge',yearHint:2,desc:'진공 펌프·배관과 장비 예방정비를 실습한다.'},
  {id:'college_semi_measure_control',name:'전기전자측정·제어',stat:'knowledge',yearHint:2,desc:'계측기 사용과 센서·제어 회로를 다룬다.'},
  {id:'college_semi_cleanroom_safety',name:'클린룸·설비안전실습',stat:'health',yearHint:3,desc:'클린룸 예절과 안전 점검을 현장에서 익힌다.'}
],
college_it:[
  {id:'college_it_programming',name:'프로그래밍기초·파이썬',stat:'knowledge',yearHint:1,desc:'파이썬 문법과 기초 알고리즘을 실습한다.'},
  {id:'college_it_web_app',name:'웹·앱개발실습',stat:'knowledge',yearHint:2,desc:'웹과 모바일 앱 화면을 직접 만든다.'},
  {id:'college_it_db_server',name:'데이터베이스·서버운영',stat:'knowledge',yearHint:2,desc:'SQL과 리눅스 서버 운영을 배운다.'},
  {id:'college_it_ai_project',name:'AI활용·프로젝트실습',stat:'business',yearHint:2,desc:'AI 도구로 팀 프로젝트를 완성해 발표한다.'}
],
college_culinary:[
  {id:'college_culinary_basic_hygiene',name:'조리기초·식품위생',stat:'health',yearHint:1,desc:'칼질·계량과 위생·안전 관리를 배운다.'},
  {id:'college_culinary_kr_west_practice',name:'한식·양식조리실습',stat:'health',yearHint:2,desc:'기본 한식과 양식 조리법을 실습한다.'},
  {id:'college_culinary_bakery',name:'제과제빵실습',stat:'charm',yearHint:2,desc:'빵·과자·케이크 반죽과 오븐 관리를 익힌다.'},
  {id:'college_culinary_startup_menu',name:'외식창업·메뉴관리',stat:'business',yearHint:2,desc:'메뉴 원가와 외식 창업 절차를 배운다.'}
],
college_beauty:[
  {id:'college_beauty_hair_cut',name:'헤어커트·펌실습',stat:'charm',yearHint:1,desc:'커트·펌·염색의 기본 술기를 실습한다.'},
  {id:'college_beauty_nail_skin',name:'네일·피부미용실습',stat:'charm',yearHint:1,desc:'네일아트와 피부 관리 기법을 익힌다.'},
  {id:'college_beauty_makeup_styling',name:'메이크업·스타일링',stat:'charm',yearHint:2,desc:'메이크업과 의상·헤어 스타일링을 연출한다.'},
  {id:'college_beauty_salon_biz',name:'미용경영·살롱실무',stat:'business',yearHint:2,desc:'미용실 운영과 고객·위생 관리를 배운다.'}
],
college_early:[
  {id:'college_early_child_dev',name:'유아발달·보육학개론',stat:'knowledge',yearHint:1,desc:'유아 발달 특성과 보육 제도를 배운다.'},
  {id:'college_early_play_curriculum',name:'보육과정·놀이지도',stat:'charm',yearHint:2,desc:'표준보육과정과 놀이 활동을 계획한다.'},
  {id:'college_early_arts_motion',name:'아동음악·미술·동작',stat:'charm',yearHint:2,desc:'동요·미술·신체활동 지도법을 익힌다.'},
  {id:'college_early_practicum',name:'어린이집 보육실습',stat:'charm',yearHint:3,desc:'어린이집에서 보육 실습을 한다.'}
],
college_dental_hygiene:[
  {id:'college_dental_hygiene_oral_anatomy',name:'구강해부·치아형태학',stat:'knowledge',yearHint:1,desc:'치아와 구강 구조, 치아 형태를 배운다.'},
  {id:'college_dental_hygiene_prevention_scaling',name:'예방치과·스케일링실습',stat:'health',yearHint:2,desc:'치면세균막 검사와 스케일링을 실습한다.'},
  {id:'college_dental_hygiene_prosth_conserv',name:'치과보철·보존보조',stat:'health',yearHint:2,desc:'인상 채득과 보철·충전 보조를 익힌다.'},
  {id:'college_dental_hygiene_oral_health_edu',name:'구강보건교육·임상실습',stat:'charm',yearHint:3,desc:'구강보건교육과 치과 임상실습을 한다.'}
],
college_physical_therapy:[
  {id:'college_physical_therapy_anatomy_kinesio',name:'해부생리·운동학',stat:'knowledge',yearHint:1,desc:'근골격계 구조와 관절 운동을 배운다.'},
  {id:'college_physical_therapy_pt_basic',name:'물리치료기초·평가',stat:'health',yearHint:2,desc:'관절가동범위·근력 평가와 물리치료를 실습한다.'},
  {id:'college_physical_therapy_ms_neuro',name:'근골격·신경계물리치료',stat:'health',yearHint:2,desc:'도수치료와 신경재활 기법을 다룬다.'},
  {id:'college_physical_therapy_clinical_practicum',name:'임상실습·재활현장',stat:'health',yearHint:3,desc:'병원·재활센터에서 환자 치료를 실습한다.'}
],
college_clinical_pathology:[
  {id:'college_clinical_pathology_terms_physio',name:'의학용어·생리학',stat:'knowledge',yearHint:1,desc:'의학 용어와 인체 생리를 배운다.'},
  {id:'college_clinical_pathology_chem_hema',name:'임상화학·혈액학',stat:'knowledge',yearHint:2,desc:'혈액·체액 검사와 혈구 형태 판독을 익힌다.'},
  {id:'college_clinical_pathology_micro_immune',name:'임상미생물·면역학',stat:'knowledge',yearHint:2,desc:'균 배양·동정과 항원·항체 검사를 배운다.'},
  {id:'college_clinical_pathology_histo_practice',name:'조직검사·현장실습',stat:'health',yearHint:3,desc:'조직 염색 실습과 병원 검사실 실습을 한다.'}
],
college_radiology:[
  {id:'college_radiology_physics_basic',name:'방사선물리·촬영기초',stat:'knowledge',yearHint:1,desc:'방사선 발생과 X선 촬영 원리를 배운다.'},
  {id:'college_radiology_imaging_ct_mri',name:'영상의학·CT/MRI',stat:'knowledge',yearHint:2,desc:'촬영 자세와 단층영상 해부를 익힌다.'},
  {id:'college_radiology_therapy_nuclear',name:'방사선치료·핵의학',stat:'knowledge',yearHint:2,desc:'치료 계획과 핵의학 검사 실무를 배운다.'},
  {id:'college_radiology_clinical_practicum',name:'임상방사선실습',stat:'health',yearHint:3,desc:'병원 영상의학과에서 촬영 실습을 한다.'}
],
college_emt:[
  {id:'college_emt_emergency_med',name:'응급의학·해부생리',stat:'knowledge',yearHint:1,desc:'응급 질환과 인체 구조를 배운다.'},
  {id:'college_emt_cpr_first_aid',name:'응급처치·심폐소생술',stat:'health',yearHint:2,desc:'심폐소생술과 외상·질식 처치를 실습한다.'},
  {id:'college_emt_equipment_transport',name:'구급장비·이송실습',stat:'health',yearHint:2,desc:'구급차 장비와 환자 이송·고정을 익힌다.'},
  {id:'college_emt_disaster_practicum',name:'119구급·재난대응실습',stat:'health',yearHint:3,desc:'구급대·응급실 현장 실습을 한다.'}
],
college_occupational_therapy:[
  {id:'college_occupational_therapy_basic_anatomy',name:'작업치료기초·해부학',stat:'knowledge',yearHint:1,desc:'작업치료 개념과 인체 구조를 배운다.'},
  {id:'college_occupational_therapy_adl_analysis',name:'활동분석·일상생활훈련',stat:'knowledge',yearHint:2,desc:'일상생활동작 분석과 훈련 프로그램을 설계한다.'},
  {id:'college_occupational_therapy_child_elder',name:'아동·노인작업치료',stat:'health',yearHint:2,desc:'발달재활과 노인 인지·운동치료를 배운다.'},
  {id:'college_occupational_therapy_clinical_practicum',name:'임상실습·재활현장',stat:'health',yearHint:3,desc:'재활병원·복지관에서 작업치료를 실습한다.'}
],
college_optometry:[
  {id:'college_optometry_ophthalmology',name:'안과학·시기능학',stat:'knowledge',yearHint:1,desc:'눈의 구조와 굴절·조절 기능을 배운다.'},
  {id:'college_optometry_refraction',name:'검안·시력측정실습',stat:'health',yearHint:2,desc:'자동검안기와 시력·시야 검사를 실습한다.'},
  {id:'college_optometry_lens_fabrication',name:'안경렌즈·조제가공',stat:'knowledge',yearHint:2,desc:'렌즈 설계와 연마·가공·안경 조제를 익힌다.'},
  {id:'college_optometry_contact_practice',name:'콘택트렌즈·안경원실습',stat:'charm',yearHint:3,desc:'콘택트렌즈 피팅과 안경원 고객 응대를 실습한다.'}
],
college_nursing:[
  {id:'college_nursing_fundamentals_basic',name:'해부생리·기초간호',stat:'knowledge',yearHint:1,desc:'인체 구조와 간호학 기초 개념을 배운다.'},
  {id:'college_nursing_nursing_skills',name:'기본간호·간호술기',stat:'health',yearHint:2,desc:'활력징후·투약·상처간호 술기를 실습한다.'},
  {id:'college_nursing_adult_nursing',name:'성인간호학',stat:'knowledge',yearHint:3,desc:'내과·외과 질환 간호과정을 다룬다.'},
  {id:'college_nursing_maternal_child',name:'모성·아동간호학',stat:'charm',yearHint:3,desc:'임부·신생아·아동 간호를 배운다.'},
  {id:'college_nursing_community_practicum',name:'지역사회간호·임상실습',stat:'health',yearHint:4,desc:'보건소·병동에서 간호 실습을 한다.'}
],
college_aviation_service:[
  {id:'college_aviation_service_service_safety',name:'항공서비스론·기내안전',stat:'knowledge',yearHint:1,desc:'객실 서비스와 비상·보안 절차를 배운다.'},
  {id:'college_aviation_service_cabin_interview',name:'객실서비스·면접실기',stat:'charm',yearHint:2,desc:'기내 서비스 실습과 승무원 면접을 준비한다.'},
  {id:'college_aviation_service_aviation_english',name:'항공영어·토익·오픽',stat:'knowledge',yearHint:2,desc:'기내 영어 회화와 어학 시험을 대비한다.'},
  {id:'college_aviation_service_ground_ops',name:'지상직·공항실무',stat:'business',yearHint:2,desc:'탑승수속·수하물·공항 운영 실무를 배운다.'},
  {id:'college_aviation_service_field_practicum',name:'승무원·공항현장실습',stat:'charm',yearHint:2,desc:'항공사·공항 현장 실습과 모의면접을 한다.'}
],
college_hotel_resort:[
  {id:'college_hotel_resort_intro',name:'호텔·관광학개론',stat:'knowledge',yearHint:1,desc:'호텔·리조트·관광산업의 구조를 배운다.'},
  {id:'college_hotel_resort_front_room',name:'객실관리·프론트실무',stat:'charm',yearHint:2,desc:'예약·체크인과 객실 정비·하우스키핑을 실습한다.'},
  {id:'college_hotel_resort_fnb_banquet',name:'식음료·연회서비스',stat:'charm',yearHint:2,desc:'레스토랑 서비스와 연회·웨딩 운영을 익힌다.'},
  {id:'college_hotel_resort_tourism_english',name:'관광통역·서비스영어',stat:'knowledge',yearHint:2,desc:'관광 안내 영어와 의사소통을 연습한다.'},
  {id:'college_hotel_resort_hotel_practicum',name:'호텔현장실습',stat:'business',yearHint:2,desc:'호텔·리조트에서 부서별 현장 실습을 한다.'}
],
college_pet:[
  {id:'college_pet_pet_science',name:'반려동물학·동물보건',stat:'knowledge',yearHint:1,desc:'반려동물 해부·생리와 복지 기초를 배운다.'},
  {id:'college_pet_grooming',name:'애견미용·트리밍실습',stat:'charm',yearHint:2,desc:'견종별 미용 스타일과 목욕·트리밍을 실습한다.'},
  {id:'college_pet_training',name:'반려동물 훈련·행동교정',stat:'charm',yearHint:2,desc:'기초 복종 훈련과 문제행동 교정을 익힌다.'},
  {id:'college_pet_nutrition_disease',name:'반려동물 영양·질병관리',stat:'health',yearHint:2,desc:'사료 영양과 흔한 질병·응급처치를 배운다.'},
  {id:'college_pet_pet_field',name:'펫샵·애견미용실 현장실습',stat:'business',yearHint:2,desc:'애견미용실·동물병원에서 현장 실습을 한다.'}
],
college_police_admin:[
  {id:'college_police_admin_police_intro',name:'경찰학개론',stat:'knowledge',yearHint:1,desc:'경찰의 조직·사무와 경찰 윤리를 배운다.'},
  {id:'college_police_admin_criminal_law',name:'형법·형사소송법',stat:'politics',yearHint:2,desc:'범죄 구성요건과 수사·공판 절차를 익힌다.'},
  {id:'college_police_admin_admin_crim',name:'경찰행정·범죄학',stat:'knowledge',yearHint:2,desc:'범죄 원인과 예방·지역경찰 활동을 다룬다.'},
  {id:'college_police_admin_fitness_martial',name:'체력단련·무도',stat:'martial',yearHint:'전학년',desc:'순환 체력 훈련과 유도·태권도 호신술을 익힌다.'},
  {id:'college_police_admin_security_practice',name:'경비지도·경호실무',stat:'martial',yearHint:2,desc:'경비·경호 계획과 현장 실습을 한다.'}
],
college_fire_safety:[
  {id:'college_fire_safety_fire_intro',name:'소방학개론',stat:'knowledge',yearHint:1,desc:'화재·재난 이론과 소방 조직을 배운다.'},
  {id:'college_fire_safety_equipment_engineering',name:'소방설비·화재공학',stat:'knowledge',yearHint:2,desc:'소화·경보·피난 설비와 화재 역학을 다룬다.'},
  {id:'college_fire_safety_hazmat_firstaid',name:'위험물안전·응급처치',stat:'health',yearHint:2,desc:'위험물 취급과 응급처치·심폐소생술을 실습한다.'},
  {id:'college_fire_safety_drill_fitness',name:'재난현장실습·체력훈련',stat:'martial',yearHint:'전학년',desc:'화재 진압·구조 훈련과 체력 단련을 한다.'}
],
college_nco:[
  {id:'college_nco_military_intro',name:'군사학개론',stat:'knowledge',yearHint:1,desc:'군 조직·병역 제도와 지휘의 기초를 배운다.'},
  {id:'college_nco_leadership',name:'부대관리·리더십',stat:'charm',yearHint:2,desc:'분대·소대 관리와 부하 지도법을 익힌다.'},
  {id:'college_nco_combat_fitness',name:'전투체력·유격훈련',stat:'martial',yearHint:'전학년',desc:'전투체력 측정과 유격·장애물 훈련을 한다.'},
  {id:'college_nco_weapons',name:'병기·화기실습',stat:'martial',yearHint:2,desc:'화기 분해·결합과 사격·병기 운용을 실습한다.'},
  {id:'college_nco_field_tactics',name:'야외전술·현장실습',stat:'martial',yearHint:2,desc:'야외 전술 행군과 현장 실습을 한다.'}
],
college_social_welfare:[
  {id:'college_social_welfare_intro',name:'사회복지개론',stat:'knowledge',yearHint:1,desc:'사회복지의 개념과 제도·현장을 배운다.'},
  {id:'college_social_welfare_practice_counsel',name:'사회복지실천·상담',stat:'charm',yearHint:2,desc:'면담 기술과 사례관리 과정을 실습한다.'},
  {id:'college_social_welfare_admin_security',name:'복지행정·사회보장',stat:'politics',yearHint:2,desc:'국민연금·기초생활보장 등 제도를 다룬다.'},
  {id:'college_social_welfare_care_practicum',name:'요양보호·복지현장실습',stat:'health',yearHint:2,desc:'요양원·복지관에서 돌봄 실습을 한다.'}
],
college_mecha:[
  {id:'college_mecha_drawing_cad',name:'기계제도·CAD',stat:'knowledge',yearHint:1,desc:'도면 규칙과 2D·3D CAD를 익힌다.'},
  {id:'college_mecha_auto_ev',name:'자동차정비·전기차실습',stat:'health',yearHint:2,desc:'엔진·전기차 배터리와 고장 진단을 실습한다.'},
  {id:'college_mecha_welding_equip',name:'용접·생산설비실습',stat:'health',yearHint:2,desc:'아크·가스 용접과 생산 설비를 다룬다.'},
  {id:'college_mecha_dealer_practicum',name:'정비·딜러 현장실습',stat:'business',yearHint:2,desc:'정비소·자동차 딜러 현장 실습을 한다.'}
],
college_drone:[
  {id:'college_drone_flight_theory',name:'드론조종·비행이론',stat:'knowledge',yearHint:1,desc:'무인기 비행 원리와 항공 법규를 배운다.'},
  {id:'college_drone_aerial_repair',name:'항공촬영·드론정비',stat:'health',yearHint:2,desc:'드론 촬영 운용과 기체 정비·수리를 실습한다.'},
  {id:'college_drone_logistics_agri',name:'드론물류·방제운용',stat:'knowledge',yearHint:2,desc:'물류 배송과 농업 방제 비행 계획을 세운다.'},
  {id:'college_drone_license_practicum',name:'초경량비행장치 실습',stat:'health',yearHint:2,desc:'조종자 자격 대비 비행과 현장 실습을 한다.'}
],
college_interior:[
  {id:'college_interior_cad_drawing',name:'실내건축제도·CAD',stat:'knowledge',yearHint:1,desc:'도면 작성과 실내 건축 제도 규칙을 배운다.'},
  {id:'college_interior_design_modeling',name:'실내설계·모델링',stat:'charm',yearHint:2,desc:'주거·상업 공간 설계와 3D 모델링을 실습한다.'},
  {id:'college_interior_construction_finish',name:'인테리어시공·마감',stat:'health',yearHint:2,desc:'마감재와 시공·현장 관리를 익힌다.'},
  {id:'college_interior_remodel_practicum',name:'리모델링·현장실습',stat:'business',yearHint:2,desc:'리모델링 견적과 현장 실습을 한다.'}
],
college_electric:[
  {id:'college_electric_theory_circuit',name:'전기이론·회로',stat:'knowledge',yearHint:1,desc:'직류·교류 회로와 전자기 기초를 배운다.'},
  {id:'college_electric_wiring_practice',name:'내선공사·전기설비실습',stat:'health',yearHint:2,desc:'배선·배관과 분전반·조명공사를 실습한다.'},
  {id:'college_electric_machines_solar',name:'전기기기·태양광시공',stat:'knowledge',yearHint:2,desc:'변압기·전동기와 태양광 발전 시공을 다룬다.'},
  {id:'college_electric_safety_practicum',name:'전기안전·현장실습',stat:'health',yearHint:2,desc:'안전 수칙과 전기 설비 현장 실습을 한다.'}
],
college_chem_bio:[
  {id:'college_chem_bio_chem_basic',name:'일반화학·유기화학',stat:'knowledge',yearHint:1,desc:'화학 결합과 유기 화합물의 기초를 배운다.'},
  {id:'college_chem_bio_bio_process',name:'바이오공정·배양실습',stat:'knowledge',yearHint:2,desc:'미생물 배양과 발효 공정 실습을 한다.'},
  {id:'college_chem_bio_qc_instrument',name:'품질관리·기기분석',stat:'knowledge',yearHint:2,desc:'크로마토그래피 분석과 품질관리 문서를 익힌다.'},
  {id:'college_chem_bio_hazmat_safety',name:'위험물·안전관리실습',stat:'health',yearHint:2,desc:'위험물 저장·취급과 안전 점검을 실습한다.'}
],
college_webtoon:[
  {id:'college_webtoon_webtoon_drawing',name:'웹툰작화·스토리보드',stat:'charm',yearHint:1,desc:'컷 분할·스토리보드와 웹툰 작화를 실습한다.'},
  {id:'college_webtoon_digital_drawing',name:'디지털드로잉·스케치',stat:'charm',yearHint:1,desc:'태블릿 드로잉과 그래픽 도구를 익힌다.'},
  {id:'college_webtoon_game_graphic',name:'게임그래픽·2D애니메이션',stat:'knowledge',yearHint:2,desc:'캐릭터·배경 그래픽과 모션을 제작한다.'},
  {id:'college_webtoon_content_planning',name:'콘텐츠기획·포트폴리오',stat:'business',yearHint:2,desc:'연재·출시 기획과 포트폴리오를 완성한다.'}
],
college_broadcast:[
  {id:'college_broadcast_acting_voice',name:'방송연기·발성·화술',stat:'charm',yearHint:1,desc:'카메라 연기와 발성·대사 표현을 훈련한다.'},
  {id:'college_broadcast_music_band',name:'실용음악·보컬밴드',stat:'charm',yearHint:1,desc:'보컬·기타·밴드 합주와 작곡을 실습한다.'},
  {id:'college_broadcast_video_production',name:'영상제작·촬영편집',stat:'knowledge',yearHint:2,desc:'촬영·조명·편집으로 영상을 완성한다.'},
  {id:'college_broadcast_dance_stage',name:'방송댄스·무대실습',stat:'health',yearHint:2,desc:'방송댄스와 무대·오디션 실습을 한다.'}
],
college_fashion:[
  {id:'college_fashion_design_color',name:'패션디자인·색채',stat:'charm',yearHint:1,desc:'패션 발상과 색채·소재 기획을 배운다.'},
  {id:'college_fashion_pattern_sewing',name:'패턴제작·의상봉제',stat:'charm',yearHint:2,desc:'원형 패턴과 봉제로 의상을 제작한다.'},
  {id:'college_fashion_material_production',name:'패션소재·의류생산',stat:'knowledge',yearHint:2,desc:'섬유 소재와 의류 생산·품질 관리를 다룬다.'},
  {id:'college_fashion_marketing_md',name:'패션마케팅·MD실무',stat:'business',yearHint:2,desc:'패션 유통과 머천다이징 실무를 익힌다.'}
],
college_sports_rehab:[
  {id:'college_sports_rehab_sports_anatomy',name:'운동해부·생리학',stat:'knowledge',yearHint:1,desc:'근골격계 해부와 운동 생리를 배운다.'},
  {id:'college_sports_rehab_rehab_taping',name:'스포츠재활·테이핑실습',stat:'health',yearHint:2,desc:'재활 운동과 테이핑·보조 처치를 실습한다.'},
  {id:'college_sports_rehab_exercise_prescription',name:'운동처방·필라테스지도',stat:'health',yearHint:2,desc:'체력 평가와 운동 처방·필라테스 지도를 익힌다.'},
  {id:'college_sports_rehab_rehab_practicum',name:'재활센터·피트니스현장실습',stat:'charm',yearHint:2,desc:'재활센터·헬스장에서 지도 실습을 한다.'}
],
liberal_studies:[
  {id:'liberal_studies_seminar_humanities',name:'인문사회 탐구세미나',stat:'knowledge',yearHint:1,desc:'문학·철학·사회과학의 핵심 질문을 토론한다.'},
  {id:'liberal_studies_data_literacy',name:'자연과학·데이터 리터러시',stat:'knowledge',yearHint:1,desc:'과학적 사고와 데이터 해석의 기초를 다진다.'},
  {id:'liberal_studies_convergence_project',name:'융합 문제해결 프로젝트',stat:'knowledge',yearHint:2,desc:'전공 경계를 넘는 팀 프로젝트로 문제를 해결한다.'},
  {id:'liberal_studies_major_exploration',name:'전공탐색·진로설계',stat:'charm',yearHint:2,desc:'학과 탐방과 적성 검사로 전공을 탐색한다.'},
  {id:'liberal_studies_capstone',name:'학제간 캡스톤',stat:'business',yearHint:4,desc:'전공 배정 후 융합 주제로 졸업 프로젝트를 한다.'}
],
kma:[
  {id:'kma_military_intro',name:'군사학개론',stat:'knowledge',yearHint:1,desc:'군사사상·전쟁론과 군 조직의 기본을 배운다.'},
  {id:'kma_military_history',name:'군사사·전쟁사',stat:'knowledge',yearHint:2,desc:'고대부터 현대까지 주요 전쟁과 전략을 분석한다.'},
  {id:'kma_tactics',name:'전술학',stat:'knowledge',yearHint:3,desc:'분대·중대 전술과 전투 계획 작성을 훈련한다.'},
  {id:'kma_leadership',name:'리더십·부대지휘',stat:'charm',yearHint:3,desc:'생도 간부 활동과 부대 지휘·병영 관리법을 익힌다.'},
  {id:'kma_combat_fitness',name:'전투체력·유격훈련',stat:'martial',yearHint:'전학년',desc:'전투체력 단련과 유격·장애물 극복 훈련을 한다.'}
],
kna:[
  {id:'kna_navigation',name:'항해학',stat:'knowledge',yearHint:2,desc:'천측·전자항해와 함정 위치 결정을 배운다.'},
  {id:'kna_marine_engineering',name:'함정기관학',stat:'knowledge',yearHint:2,desc:'추진기관·보일러·전기계통의 구조와 운용을 배운다.'},
  {id:'kna_naval_tactics',name:'해양전술',stat:'knowledge',yearHint:3,desc:'함대 기동과 대함·대잠 전술을 분석한다.'},
  {id:'kna_law_of_sea',name:'해양법·국제해양법',stat:'politics',yearHint:3,desc:'해양 경계와 통항권, 국제해양법 규범을 배운다.'},
  {id:'kna_damage_control',name:'손상통제·함정생존',stat:'health',yearHint:2,desc:'침수·화재 통제와 함정 생존 훈련을 익힌다.'}
],
afa:[
  {id:'afa_aerodynamics',name:'항공역학',stat:'knowledge',yearHint:2,desc:'항공기 양력·항력과 비행 성능을 배운다.'},
  {id:'afa_flight_principle',name:'비행원리·비행훈련',stat:'health',yearHint:2,desc:'비행 계기와 조종 원리를 익히고 비행 훈련을 한다.'},
  {id:'afa_air_tactics',name:'공중전술',stat:'knowledge',yearHint:3,desc:'공중전 기동과 편대 전술을 분석한다.'},
  {id:'afa_air_traffic',name:'항공관제·항공교통',stat:'knowledge',yearHint:3,desc:'관제 절차와 항공교통 관리 체계를 배운다.'},
  {id:'afa_air_defense',name:'방공시스템·레이더',stat:'knowledge',yearHint:3,desc:'레이더 탐지와 방공작전 체계를 배운다.'}
],
kona:[
  {id:'kona_nursing_foundations',name:'해부생리·기초간호',stat:'knowledge',yearHint:1,desc:'인체 구조와 간호학 기초를 배운다.'},
  {id:'kona_nursing_skills',name:'기본간호·간호술기',stat:'health',yearHint:2,desc:'활력징후·투약·상처간호 술기를 실습한다.'},
  {id:'kona_adult_emergency',name:'성인·응급간호학',stat:'knowledge',yearHint:3,desc:'성인 질환과 응급환자 간호를 다룬다.'},
  {id:'kona_military_nursing',name:'군진간호·전장처치',stat:'health',yearHint:3,desc:'전장 부상자 분류와 전투 응급처치를 익힌다.'},
  {id:'kona_officer_practicum',name:'간호장교 리더십·임상실습',stat:'charm',yearHint:4,desc:'병원 임상실습과 간호장교 지휘를 익힌다.'}
],
kaoc:[
  {id:'kaoc_military_intro',name:'군사학개론',stat:'knowledge',yearHint:1,desc:'군 조직·병역 제도와 지휘의 기초를 배운다.'},
  {id:'kaoc_tactics_weapons',name:'전술학·병기학',stat:'knowledge',yearHint:2,desc:'소부대 전술과 화기·병기 운용을 배운다.'},
  {id:'kaoc_leadership',name:'부대지휘·리더십',stat:'charm',yearHint:1,desc:'분대 지휘와 부하 관리·병영 생활을 익힌다.'},
  {id:'kaoc_combat_fitness',name:'전투체력·유격훈련',stat:'martial',yearHint:1,desc:'전투체력 단련과 유격·장애물 훈련을 한다.'},
  {id:'kaoc_field_tactics',name:'야외전술훈련',stat:'martial',yearHint:'전학년',desc:'야외 전술 행군과 종합 전투훈련을 수행한다.'}
],
kpu:[
  {id:'kpu_criminal_law',name:'형법',stat:'politics',yearHint:1,desc:'범죄 성립요건과 형벌, 주요 범죄를 배운다.'},
  {id:'kpu_criminal_procedure',name:'형사소송법',stat:'politics',yearHint:2,desc:'수사·기소·공판 절차와 증거법을 익힌다.'},
  {id:'kpu_police_admin',name:'경찰행정학',stat:'politics',yearHint:2,desc:'경찰 조직·인사와 치안 행정을 다룬다.'},
  {id:'kpu_criminology',name:'범죄학·수사학',stat:'knowledge',yearHint:3,desc:'범죄 원인론과 과학수사·수사 실무를 배운다.'},
  {id:'kpu_martial_arts',name:'무도·체포술',stat:'martial',yearHint:'전학년',desc:'유도·태권도와 체포·호신 술기를 익힌다.'},
  {id:'kpu_marksmanship',name:'사격·전술훈련',stat:'martial',yearHint:2,desc:'권총 사격술과 전술 기동·체력 훈련을 한다.'}
]
};

var COURSE_MAP={};
var TARGET_LIST=[];
Object.keys(MAJOR_COURSES).forEach(function(tid){
  var arr=MAJOR_COURSES[tid];
  TARGET_LIST.push(tid);
  arr.forEach(function(c){
    COURSE_MAP[c.id]={id:c.id,name:c.name,stat:c.stat,yearHint:c.yearHint,desc:c.desc,majorId:tid};
  });
});

var CREDITS_PER_COURSE=3, PASS_MASTERY=60, HONORS_GPA=4.0;
var STAT_RATE=0.05, PREP_RATE=0.02;
/* 자격증·국시 연계: 학과별 major.certs(게임 데이터) 중 실재 자격증만 + 사관학교는 자연 연계 2곳 */
var ACADEMY_CERTS={afa:['air_pilot_lic'],kna:['maritime_lic']};
var _certLinks=null;

function Lref(){return (root&&root.RW_LIFE)||null;}
function nameOf(tid){
  var L=Lref();
  if(L){var m=L.MAJOR_MAP&&L.MAJOR_MAP[tid];if(m)return m.name;var a=L.ACADEMY_MAP&&L.ACADEMY_MAP[tid];if(a)return a.name;}
  return tid;
}
function isAcademyTarget(tid){var L=Lref();return !!(L&&L.ACADEMY_MAP&&L.ACADEMY_MAP[tid]);}
function buildCertLinks(){
  var L=Lref(), out={}, CM=(L&&L.CERT_MAP)||{};
  Object.keys(MAJOR_COURSES).forEach(function(tid){
    var mj=(L&&L.MAJOR_MAP&&L.MAJOR_MAP[tid])||null;
    var own=(mj&&mj.certs&&mj.certs.length)?mj.certs:(ACADEMY_CERTS[tid]||[]);
    var arr=[];
    own.forEach(function(cid){if(CM[cid]&&arr.indexOf(cid)<0)arr.push(cid);});
    out[tid]=arr;
  });
  return out;
}
function certsFor(tid){
  var L=Lref(); if(!L)return [];
  if(!_certLinks)_certLinks=buildCertLinks();
  return _certLinks[tid]||[];
}
function courseOf(id){return (id&&COURSE_MAP[id])||null;}
function isCourse(id){return !!(id&&COURSE_MAP[id]);}
function listOf(tid){return MAJOR_COURSES[tid]||null;}
function idsOf(tid){var a=MAJOR_COURSES[tid];return a?a.map(function(c){return c.id;}):[];}
/* 현재 univ 재학 중인 플레이어의 전공/사관학교 과정 */
function targetOf(p){
  if(!p||!p.edu)return null;
  var e=p.edu;
  if(e.stage!=='univ')return null;
  if(e.academy&&MAJOR_COURSES[e.academy])return {id:e.academy,kind:'academy',name:nameOf(e.academy)};
  if(e.major&&MAJOR_COURSES[e.major])return {id:e.major,kind:'major',name:nameOf(e.major)};
  return null;
}
function idsForPlayer(p){var t=targetOf(p);return t?idsOf(t.id):[];}
function majorMasteryMap(p){
  if(!p||!p.edu)return null;
  var m=p.edu.majorMastery;
  if(!m||typeof m!=='object'||Array.isArray(m)){m={};p.edu.majorMastery=m;}
  return m;
}
function masteryOf(p,id){
  if(isCourse(id)){var m=p&&p.edu&&p.edu.majorMastery;return (m&&+m[id])||0;}
  return (p&&p.edu&&p.edu.mastery&&+p.edu.mastery[id])||0;
}
function addMastery(p,id,delta){
  delta=+delta||0; if(!p||!p.edu||!id)return 0;
  if(isCourse(id)){var m=majorMasteryMap(p);m[id]=Math.max(0,Math.min(100,(+m[id]||0)+delta));return m[id];}
  if(!p.edu.mastery||typeof p.edu.mastery!=='object')p.edu.mastery={};
  p.edu.mastery[id]=Math.max(0,Math.min(100,(+p.edu.mastery[id]||0)+delta));
  return p.edu.mastery[id];
}
/* 4.5 만점 학점 환산: 95+ 4.5 · 90+ 4.0 · 85+ 3.5 · 80+ 3.0 · 75+ 2.5 · 70+ 2.0 · 65+ 1.5 · 60+ 1.0 · 미만 0 */
function gradePointOf(m){m=+m||0;return m>=95?4.5:m>=90?4.0:m>=85?3.5:m>=80?3.0:m>=75?2.5:m>=70?2.0:m>=65?1.5:m>=60?1.0:0;}
function summary(p,tid){
  var t=tid||(targetOf(p)&&targetOf(p).id);
  if(!t||!MAJOR_COURSES[t])return null;
  var list=MAJOR_COURSES[t], mm=(p&&p.edu&&p.edu.majorMastery)||{};
  var sum=0, gpSum=0, earned=0, passed=0;
  list.forEach(function(c){
    var m=Math.max(0,Math.min(100,+mm[c.id]||0));
    sum+=m; gpSum+=gradePointOf(m);
    if(m>=PASS_MASTERY){passed++;earned+=CREDITS_PER_COURSE;}
  });
  var n=list.length||1;
  var avg=sum/n, gpa=gpSum/n;
  return {
    targetId:t, name:nameOf(t), kind:isAcademyTarget(t)?'academy':'major',
    count:list.length, avg:Math.round(avg*10)/10, gpa:Math.round(gpa*100)/100,
    creditsEarned:earned, creditsTotal:list.length*CREDITS_PER_COURSE, passed:passed,
    honors:(earned===list.length*CREDITS_PER_COURSE && gpa>=HONORS_GPA)
  };
}
/* 졸업 보너스(지식): 우등 졸업 +3 · 전공 평균 50% 이상 +1 */
function honorsBonus(sum){
  if(!sum)return 0;
  if(sum.honors)return 3;
  if(sum.avg>=50)return 1;
  return 0;
}
/* 연계 자격증·국시 준비도(p.certPrep) 상승 — 이미 취득한 자격증은 제외, 1.0 상한 */
function addCertPrep(p,tid,hours,focus,rate){
  var out={}; if(!p)return out;
  var arr=certsFor(tid); if(!arr.length)return out;
  var gain=PREP_RATE*(+hours||0)*(focus===undefined?1:(+focus||1))*(rate===undefined?1:(+rate||0));
  if(gain<=0)return out;
  if(!p.certPrep||typeof p.certPrep!=='object')p.certPrep={};
  arr.forEach(function(cid){
    if(p.certs&&p.certs[cid])return;
    var b=+p.certPrep[cid]||0;
    if(b>=1)return;
    p.certPrep[cid]=Math.min(1,b+gain);
    out[cid]=Math.round((p.certPrep[cid]-b)*1000)/1000;
  });
  return out;
}
/* 전공 과목 1과목의 해당 스탯 상승분 */
function courseStat(courseId,hours,focus,rate){
  var c=courseOf(courseId); if(!c||!c.stat)return null;
  var g=STAT_RATE*(+hours||0)*(focus===undefined?1:(+focus||1))*(rate===undefined?1:(+rate||0));
  if(g<=0)return null;
  return {stat:c.stat,gain:g};
}
function stats(){
  var total=0,maxPer=0,minPer=99,byCollege={};
  Object.keys(MAJOR_COURSES).forEach(function(k){
    var n=MAJOR_COURSES[k].length; total+=n; if(n>maxPer)maxPer=n; if(n<minPer)minPer=n;
  });
  return {version:VERSION,targets:Object.keys(MAJOR_COURSES).length,courses:total,minPerTarget:minPer,maxPerTarget:maxPer};
}

var API={
  VERSION:VERSION, COURSES:MAJOR_COURSES, COURSE_MAP:COURSE_MAP, TARGETS:TARGET_LIST,
  CREDITS_PER_COURSE:CREDITS_PER_COURSE, PASS_MASTERY:PASS_MASTERY, HONORS_GPA:HONORS_GPA,
  STAT_RATE:STAT_RATE, PREP_RATE:PREP_RATE, ACADEMY_CERTS:ACADEMY_CERTS,
  courseOf:courseOf, isCourse:isCourse, listOf:listOf, idsOf:idsOf, nameOf:nameOf,
  targetOf:targetOf, idsForPlayer:idsForPlayer,
  masteryOf:masteryOf, addMastery:addMastery, majorMasteryMap:majorMasteryMap,
  certsFor:certsFor, addCertPrep:addCertPrep, courseStat:courseStat,
  gradePointOf:gradePointOf, summary:summary, honorsBonus:honorsBonus, stats:stats
};
var L=Lref();
if(L){L.MAJOR_COURSES=MAJOR_COURSES;L.MAJOR_COURSE_MAP=COURSE_MAP;}
if(root){root.RW_MAJOR_COURSES=API;}
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
