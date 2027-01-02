/* [B277] 🏛️ 현실 공공기관 300+곳 전수 카탈로그 — 본체 커리어(p.job) + 내 라인(engine-line-career) 양방향
 * - 데이터: 기획재정부 「공공기관 지정현황」 공개 목록(2026) 기반 실제 대한민국 공공기관 354곳
 *   (공기업 30 · 준정부기관 61 · 기타공공기관 263 — 기존 심화 16곳 포함·연결, 누락된 실제 기관만 신규 등록)
 * - 신규 기관은 공통 경량 7직급 래더(신입사원(NCS 공채) → 대리 → 과장 → 차장 → 부장(지사장) → 본부장(지역본부장) → 사장(기관장))
 *   로 L.JOB_MAP 에만 경량 등록(기존 직업 디렉터리 L.JOBS 미삽입 → 스크롤·렌더 폭주 0)
 * - UI: 커리어 → 취업·기업 → 🏛️ 공공기관 탭의 「🏛️ 전체 공공기관 디렉터리 (N곳)」 접힘 카드
 *   (분야 칩·유형 칩·기관명 검색·입사 지원·전보·내 라인 소속 표시)
 * - 내 라인: window.RW_PUBORGS 노출 · nodesAtPubOrg(s, orgId) 역조회 · 라인 노드 공공기관 선택 취업 모달
 */
(function (root) {
  'use strict';
  var VERSION = 'b277-1.0.0';
  var sim = root.RW_SIM, L = root.RW_LIFE;
  if (!sim || !L) return;
  if (root.RW_PUBORGS && root.RW_PUBORGS.v === 277) return;

  /* ─────────────────────────── 정적 정의 ─────────────────────────── */
  var TYPES = ['공기업', '준정부기관', '기타공공기관'];
  var FIELDS = ['SOC·교통', '에너지·자원', '금융·보증', '복지·고용·보험', '산업·무역·중기', '환경·농림·수산', '교육·연구·의료', '문화·관광·체육', '안전·행정·기타'];
  var DEEP = { ex: 'ex', lh: 'lh', korail: 'korail', iiac: 'iiac', kepco: 'kepco', kwater: 'kwater', kogas: 'kogas', knoc: 'knoc', kdic: 'kdic', kamco: 'kamco', hug: 'hug', kdb: 'kdb', nps: 'nps', nhis: 'nhis', kcomwel: 'kcomwel', port_corp: 'port_corp' };
  var PAY = { S: 3850000, A: 3600000, B: 3350000, C: 3150000, D: 2950000 };
  var KNOW = { S: 52, A: 48, B: 45, C: 42, D: 40 };
  var RANK_NAMES = ['신입사원(NCS 공채)', '대리', '과장', '차장', '부장(지사장)', '본부장(지역본부장)', '사장(기관장)'];
  var RANK_MULT = [1, 1.22, 1.55, 1.80, 2.10, 2.65, 3.70];
  var RANK_MONTHS = [24, 36, 42, 48, 54, 60, null];
  var FIELD_MAJORS = {
    'SOC·교통': ['civil', 'arch_eng', 'architecture', 'urban', 'business', 'economics', 'public_admin', 'industrial', 'mech', 'ee'],
    '에너지·자원': ['ee', 'mech', 'nuclear', 'chemical_eng', 'earth', 'environment', 'business', 'economics', 'industrial'],
    '금융·보증': ['business', 'economics', 'finance', 'accounting', 'statistics', 'law', 'public_admin'],
    '복지·고용·보험': ['socialwelfare', 'public_admin', 'business', 'economics', 'psychology', 'sociology', 'accounting'],
    '산업·무역·중기': ['business', 'economics', 'intl_trade', 'industrial', 'mech', 'ee', 'chemical_eng', 'materials', 'engineering'],
    '환경·농림·수산': ['environment', 'earth', 'civil', 'biology', 'chemistry', 'bio_eng', 'business', 'economics', 'urban'],
    '교육·연구·의료': ['korean', 'english', 'math', 'physics', 'chemistry', 'biology', 'history', 'philosophy', 'business', 'economics', 'public_admin', 'medical'],
    '문화·관광·체육': ['comm', 'advertising', 'business', 'economics', 'korean', 'english', 'history', 'philosophy'],
    '안전·행정·기타': ['public_admin', 'law', 'business', 'economics', 'civil', 'safety_major', 'industrial']
  };
  function round10(v) { return Math.round(v / 10000) * 10000; }
  var RANKS = {};
  ['S', 'A', 'B', 'C', 'D'].forEach(function (g) {
    RANKS[g] = RANK_NAMES.map(function (nm, i) { return { name: nm, salary: round10(PAY[g] * RANK_MULT[i]), months: RANK_MONTHS[i] }; });
  });

  /* 압축 카탈로그 행: id|name|typeIdx|fieldIdx|ministry|hq|grade|ncs */
  var ROWS = ["iiac|인천국제공항공사|1|1|국토교통부|인천|A|1", "po129|제주국제자유도시개발센터|1|1|국토교통부|제주|A|1", "po131|주식회사 에스알|1|1|국토교통부|서울|A|1", "po160|한국공항공사|1|1|국토교통부|서울|A|1", "ex|한국도로공사|1|1|국토교통부|경북|A|1", "po216|한국부동산원|1|1|국토교통부|대구|A|1", "korail|한국철도공사|1|1|국토교통부|대전|A|1", "lh|한국토지주택공사|1|1|국토교통부|경남|A|1", "po014|(주)한국가스기술공사|1|2|산업통상부|대전|A|1", "kogas|한국가스공사|1|2|산업통상부|대구|A|1", "po165|한국광해광업공단|1|2|산업통상부|강원|A|1", "po179|한국남동발전(주)|1|2|기후에너지환경부|경남|S|1", "po180|한국남부발전(주)|1|2|기후에너지환경부|부산|S|1", "po190|한국동서발전(주)|1|2|기후에너지환경부|울산|S|1", "po230|한국서부발전(주)|1|2|기후에너지환경부|충남|S|1", "knoc|한국석유공사|1|2|산업통상부|울산|A|1", "po235|한국수력원자력(주)|1|2|기후에너지환경부|경북|S|1", "kwater|한국수자원공사|1|2|기후에너지환경부|대전|A|1", "kepco|한국전력공사|1|2|기후에너지환경부|전남|A|1", "po278|한국전력기술주식회사|1|2|기후에너지환경부|경북|A|1", "po283|한국중부발전(주)|1|2|기후에너지환경부|충남|S|1", "po288|한국지역난방공사|1|2|기후에너지환경부|경기|S|1", "po319|한전KDN|1|2|기후에너지환경부|전남|A|1", "po320|한전KPS(주)|1|2|기후에너지환경부|전남|A|1", "hug|주택도시보증공사|1|3|국토교통부|부산|B|1", "po281|한국조폐공사|1|5|재정경제부|대전|A|1", "po194|한국마사회|1|6|농림축산식품부|경기|A|1", "po325|해양환경공단|1|6|해양수산부|서울|A|1", "po012|(주)강원랜드|1|8|산업통상부|강원|A|1", "po064|그랜드코리아레저(주)|1|8|문화체육관광부|서울|A|1", "po036|국가철도공단|2|1|국토교통부|대전|A|1", "po175|한국국토정보공사|2|1|국토교통부|전북|A|1", "po151|한국가스안전공사|2|2|산업통상부|충북|A|1", "po231|한국석유관리원|2|2|산업통상부|경기|A|1", "po247|한국에너지공단|2|2|기후에너지환경부|울산|A|1", "po262|한국원자력환경공단|2|2|기후에너지환경부|경북|A|1", "po275|한국전기안전공사|2|2|기후에너지환경부|전북|A|1", "po276|한국전력거래소|2|2|기후에너지환경부|전남|A|1", "po065|기술보증기금|2|3|중소벤처기업부|부산|A|1", "po099|신용보증기금|2|3|금융위원회|대구|A|1", "kdic|예금보험공사|2|3|금융위원회|서울|B|1", "po196|한국무역보험공사|2|3|산업통상부|서울|A|1", "kamco|한국자산관리공사|2|3|금융위원회|부산|B|1", "po282|한국주택금융공사|2|3|금융위원회|부산|A|1", "po020|건강보험심사평가원|2|4|보건복지부|강원|A|1", "po030|공무원연금공단|2|4|인사혁신처|제주|B|1", "nhis|국민건강보험공단|2|4|보건복지부|강원|C|1", "po336|국민건강보험공단 일산병원|2|4|보건복지부|경기|B|1", "nps|국민연금공단|2|4|보건복지부|전북|C|1", "kcomwel|근로복지공단|2|4|고용노동부|울산|C|1", "po337|서울요양원|2|4|보건복지부|서울|B|1", "po156|한국고용정보원|2|4|고용노동부|충북|A|1", "po207|한국법무보호복지공단|2|4|법무부|경북|A|1", "po215|한국보훈복지의료공단|2|4|국가보훈부|강원|A|1", "po218|한국사회보장정보원|2|4|보건복지부|서울|A|1", "po226|한국산업안전보건공단|2|4|고용노동부|울산|A|1", "po227|한국산업인력공단|2|4|고용노동부|울산|A|1", "po270|한국장애인고용공단|2|4|고용노동부|경기|A|1", "po003|(재)우체국금융개발원|2|5|과학기술정보통신부|서울|B|1", "po004|(재)우체국물류지원단|2|5|과학기술정보통신부|서울|B|1", "po073|대한무역투자진흥공사|2|5|산업통상부|서울|A|1", "po094|소상공인시장진흥공단|2|5|중소벤처기업부|대전|A|1", "po136|중소벤처기업진흥공단|2|5|중소벤처기업부|경남|A|1", "po206|한국방송통신전파진흥원|2|5|과학기술정보통신부|전남|B|1", "po222|한국산업기술기획평가원|2|5|산업통상부|대구|A|1", "po224|한국산업기술진흥원|2|5|산업통상부|서울|A|1", "po225|한국산업단지공단|2|5|산업통상부|대구|A|1", "po266|한국인터넷진흥원|2|5|과학기술정보통신부|전남|A|1", "po285|한국지능정보사회진흥원|2|5|과학기술정보통신부|대구|A|1", "po038|국립공원공단|2|6|기후에너지환경부|강원|A|1", "po045|국립생태원|2|6|기후에너지환경부|충남|A|1", "po140|축산물품질평가원|2|6|농림축산식품부|세종|B|1", "po183|한국농수산식품유통공사|2|6|농림축산식품부|전남|A|1", "po184|한국농어촌공사|2|6|농림축산식품부|전남|A|1", "po221|한국산림복지진흥원|2|6|산림청|대전|A|1", "po236|한국수목원정원관리원|2|6|산림청|세종|A|1", "po314|한국환경공단|2|6|기후에너지환경부|인천|A|1", "po316|한국환경산업기술원|2|6|기후에너지환경부|서울|A|1", "po328|정보통신기획평가원|2|7|과학기술정보통신부|대전|A|1", "po253|한국연구재단|2|7|과학기술정보통신부|대전|A|1", "po271|한국장학재단|2|7|교육부|대구|A|1", "po092|서울올림픽기념국민체육진흥공단|2|8|문화체육관광부|서울|A|1", "po163|한국관광공사|2|8|문화체육관광부|강원|A|1", "po062|국토안전관리원|2|9|국토교통부|경남|B|1", "po169|한국교통안전공단|2|9|국토교통부|경북|A|1", "po174|한국국제협력단|2|9|외교부|경기|A|1", "po189|한국도로교통공단|2|9|경찰청|강원|A|1", "po234|한국소비자원|2|9|공정거래위원회|충북|A|1", "po241|한국승강기안전공단|2|9|행정안전부|경남|A|1", "po272|한국재정정보원|2|9|기획예산처|서울|A|1", "po306|한국해양교통안전공단|2|9|해양수산부|세종|A|1", "po016|가덕도신공항건설공단|3|1|국토교통부|부산|C|1", "po028|공간정보산업진흥원|3|1|국토교통부|경기|C|1", "po029|공간정보품질관리원|3|1|국토교통부|서울|C|1", "port_corp|부산항만공사|3|1|해양수산부|부산|A|1", "po088|새만금개발공사|3|1|국토교통부|전북|C|1", "po104|여수광양항만공사|3|1|해양수산부|전남|C|1", "po110|울산항만공사|3|1|해양수산부|울산|C|1", "po112|인천항만공사|3|1|해양수산부|인천|C|1", "po132|주택관리공단(주)|3|1|국토교통부|경남|C|1", "po144|코레일네트웍스(주)|3|1|국토교통부|서울|C|1", "po145|코레일로지스(주)|3|1|국토교통부|서울|C|1", "po147|코레일테크(주)|3|1|국토교통부|대전|C|1", "po188|한국도로공사서비스(주)|3|1|국토교통부|경기|C|1", "po311|한국해외인프라도시개발지원공사|3|1|국토교통부|서울|C|1", "po075|대한석탄공사|3|2|산업통상부|강원|C|1", "po103|에너지경제연구원|3|2|국무조정실|울산|B|0", "po118|재단법인 한국에너지재단|3|2|기후에너지환경부|서울|C|1", "po248|한국에너지기술평가원|3|2|기후에너지환경부|서울|C|1", "po249|한국에너지정보문화재단|3|2|기후에너지환경부|서울|C|1", "po321|한전MCS(주)|3|2|기후에너지환경부|전남|B|1", "po322|한전원자력연료주식회사|3|2|기후에너지환경부|대전|B|1", "po089|서민금융진흥원|3|3|금융위원회|서울|C|1", "po100|신용보증재단중앙회|3|3|중소벤처기업부|세종|C|1", "po134|중소기업은행|3|3|금융위원회|서울|S|1", "po209|한국벤처투자|3|3|중소벤처기업부|서울|C|1", "kdb|한국산업은행|3|3|금융위원회|서울|A|1", "po239|한국수출입은행|3|3|재정경제부|서울|S|1", "po298|한국투자공사|3|3|재정경제부|서울|S|1", "po310|한국해양진흥공사|3|3|해양수산부|부산|C|1", "po021|건설근로자공제회|3|4|고용노동부|서울|C|1", "po034|국가아동권리보장원|3|4|보건복지부|서울|C|1", "po057|국방전직교육원|3|4|국방부|경기|C|1", "po067|노사발전재단|3|4|고용노동부|서울|C|1", "po077|대한적십자사|3|4|보건복지부|강원|B|1", "po085|북한이탈주민지원재단|3|4|통일부|서울|C|1", "po086|사립학교교직원연금공단|3|4|교육부|전남|C|1", "po102|양육비이행관리원|3|4|성평등가족부|서울|C|1", "po117|재단법인 한국공공조직은행|3|4|보건복지부|서울|C|1", "po119|재단법인 한국자활복지개발원|3|4|보건복지부|서울|C|1", "po120|재단법인 한국장기조직기증원|3|4|보건복지부|서울|C|1", "po122|전국재해구호협회|3|4|행정안전부|서울|D|1", "po137|중앙사회서비스원|3|4|보건복지부|서울|C|1", "po153|한국건강가정진흥원|3|4|성평등가족부|서울|C|1", "po154|한국건강증진개발원|3|4|보건복지부|서울|C|1", "po155|한국고용노동교육원|3|4|고용노동부|경기|C|1", "po182|한국노인인력개발원|3|4|보건복지부|경기|C|1", "po195|한국마약퇴치운동본부|3|4|식품의약품안전처|서울|C|1", "po210|한국보건복지인재원|3|4|보건복지부|충북|C|1", "po219|한국사회복지협의회|3|4|보건복지부|서울|C|1", "po220|한국사회적기업진흥원|3|4|고용노동부|경기|C|1", "po229|한국생명존중희망재단|3|4|보건복지부|서울|C|1", "po244|한국양성평등교육진흥원|3|4|성평등가족부|서울|C|1", "po251|한국여성인권진흥원|3|4|성평등가족부|서울|C|1", "po264|한국의료분쟁조정중재원|3|4|보건복지부|서울|C|1", "po268|한국잡월드|3|4|고용노동부|경기|C|1", "po269|한국장애인개발원|3|4|보건복지부|서울|C|1", "po290|한국청소년상담복지개발원|3|4|성평등가족부|부산|C|1", "po292|한국청소년활동진흥원|3|4|성평등가족부|서울|C|1", "po005|(재)우체국시설관리단|3|5|과학기술정보통신부|서울|C|1", "po009|(재)한국우편사업진흥원|3|5|과학기술정보통신부|서울|C|1", "po013|(주)공영홈쇼핑|3|5|중소벤처기업부|서울|C|1", "po031|과학기술사업화진흥원|3|5|과학기술정보통신부|서울|C|1", "po081|무역안보관리원|3|5|산업통상부|서울|C|1", "po087|산업연구원|3|5|국무조정실|세종|B|0", "po105|연구개발특구진흥재단|3|5|과학기술정보통신부|대전|C|1", "po116|재단법인 장애인기업종합지원센터|3|5|중소벤처기업부|서울|D|1", "po133|중소기업기술정보진흥원|3|5|중소벤처기업부|세종|C|1", "po135|중소벤처기업연구원|3|5|중소벤처기업부|서울|C|0", "po139|창업진흥원|3|5|중소벤처기업부|세종|C|1", "po146|코레일유통(주)|3|5|국토교통부|서울|C|1", "po164|한국관세정보원|3|5|관세청|대전|C|1", "po192|한국디자인진흥원|3|5|산업통상부|경기|C|1", "po193|한국로봇산업진흥원|3|5|산업통상부|대구|C|1", "po204|한국발명진흥회|3|5|지식재산처|서울|C|1", "po223|한국산업기술시험원|3|5|산업통상부|경남|B|1", "po232|한국세라믹기술원|3|5|산업통상부|경남|B|1", "po257|한국원산지정보원|3|5|관세청|경기|C|1", "po279|한국제품안전관리원|3|5|산업통상부|서울|C|1", "po284|한국중소벤처기업유통원|3|5|중소벤처기업부|서울|C|1", "po286|한국지식재산보호원|3|5|지식재산처|서울|B|1", "po287|한국지식재산연구원|3|5|지식재산처|서울|C|0", "po297|한국탄소산업진흥원|3|5|산업통상부|전북|C|1", "po299|한국특허기술진흥원|3|5|지식재산처|대전|C|1", "po300|한국특허전략개발원|3|5|지식재산처|대전|B|1", "po301|한국특허정보원|3|5|지식재산처|대전|B|1", "po007|(재)축산환경관리원|3|6|농림축산식품부|세종|C|1", "po017|가축위생방역지원본부|3|6|농림축산식품부|세종|C|1", "po040|국립낙동강생물자원관|3|6|기후에너지환경부|경북|C|1", "po054|국립호남권생물자원관|3|6|기후에너지환경부|전남|C|1", "po060|국제식물검역인증원|3|6|농림축산식품부|부산|C|1", "po330|극지연구소|3|6|해양수산부|인천|D|0", "po068|농림수산식품교육문화정보원|3|6|농림축산식품부|세종|C|1", "po069|농림식품기술기획평가원|3|6|농림축산식품부|전남|C|1", "po070|농업정책보험금융원|3|6|농림축산식품부|서울|C|1", "po095|수도권매립지관리공사|3|6|기후에너지환경부|인천|C|1", "po101|아시아·태평양경제협력체 기후센터|3|6|기상청|부산|D|1", "po138|차세대수치예보모델개발사업단|3|6|기상청|서울|D|1", "po176|한국기상산업기술원|3|6|기상청|대전|C|1", "po185|한국농업기술진흥원|3|6|농촌진흥청|전북|C|1", "po186|한국농촌경제연구원|3|6|국무조정실|전남|B|0", "po191|한국등산·트레킹지원센터|3|6|산림청|대전|D|1", "po203|한국물기술인증원|3|6|기후에너지환경부|대구|C|1", "po228|한국상하수도협회|3|6|기후에너지환경부|서울|D|1", "po237|한국수산자원공단|3|6|해양수산부|부산|C|1", "po238|한국수자원조사기술원|3|6|기후에너지환경부|경기|C|1", "po242|한국식품산업클러스터진흥원|3|6|농림축산식품부|전북|C|1", "po245|한국어촌어항공단|3|6|해양수산부|서울|C|1", "po267|한국임업진흥원|3|6|산림청|서울|C|1", "po304|한국항로표지기술원|3|6|해양수산부|세종|B|1", "po305|한국해양과학기술원|3|6|해양수산부|부산|B|1", "po307|한국해양수산개발원|3|6|국무조정실|부산|B|1", "po308|한국해양수산연수원|3|6|해양수산부|부산|B|1", "po309|한국해양조사협회|3|6|해양수산부|서울|B|1", "po315|한국환경보전원|3|6|기후에너지환경부|서울|C|1", "po317|한국환경연구원|3|6|국무조정실|세종|B|0", "po318|한식진흥원|3|6|농림축산식품부|서울|C|1", "po324|해양수산과학기술진흥원|3|6|해양수산부|서울|B|1", "po008|(재)한국보건의료정보원|3|7|보건복지부|서울|C|1", "po333|KDI국제정책대학원|3|7|국무조정실|세종|B|0", "po018|강원대학교병원|3|7|교육부|강원|B|0", "po019|강원대학교치과병원|3|7|교육부|강원|B|0", "po022|건축공간연구원|3|7|국무조정실|세종|B|0", "po024|경북대학교병원|3|7|교육부|대구|B|0", "po025|경북대학교치과병원|3|7|교육부|대구|B|0", "po026|경상국립대학교병원|3|7|교육부|경남|B|0", "po027|경제인문사회연구회|3|7|국무조정실|세종|C|1", "po032|과학기술정책연구원|3|7|국무조정실|세종|B|0", "po332|국가과학기술인력개발원|3|7|과학기술정보통신부|충북|C|1", "po033|국가생명윤리정책원|3|7|보건복지부|서울|C|1", "po326|국가수리과학연구소|3|7|과학기술정보통신부|대전|D|0", "po037|국가평생교육진흥원|3|7|교육부|서울|C|1", "po039|국립광주과학관|3|7|과학기술정보통신부|광주|D|0", "po042|국립대구과학관|3|7|과학기술정보통신부|대구|D|0", "po044|국립부산과학관|3|7|과학기술정보통신부|부산|D|0", "po047|국립암센터|3|7|보건복지부|경기|B|1", "po048|국립울진해양과학관|3|7|해양수산부|경북|D|0", "po050|국립중앙의료원|3|7|보건복지부|서울|B|1", "po053|국립해양생물자원관|3|7|해양수산부|충남|B|1", "po055|국방과학연구소|3|7|방위사업청|대전|B|0", "po329|국방기술진흥연구소|3|7|방위사업청|경남|D|0", "po056|국방기술품질원|3|7|방위사업청|경남|B|1", "po061|국토교통과학기술진흥원|3|7|국토교통부|경기|C|1", "po063|국토연구원|3|7|국무조정실|세종|B|0", "po066|기초과학연구원|3|7|과학기술정보통신부|대전|B|0", "po071|대구경북첨단의료산업진흥재단|3|7|보건복지부|대구|C|1", "po072|대외경제정책연구원|3|7|국무조정실|세종|B|0", "po334|동남권원자력의학원|3|7|과학기술정보통신부|부산|B|1", "po080|동북아역사재단|3|7|교육부|서울|B|1", "po083|부산대학교병원|3|7|교육부|부산|B|0", "po084|부산대학교치과병원|3|7|교육부|경남|B|0", "po335|분당서울대학교병원|3|7|교육부|경기|B|0", "po090|서울대학교병원|3|7|교육부|서울|B|0", "po091|서울대학교치과병원|3|7|교육부|서울|B|0", "po331|선박해양플랜트연구소|3|7|해양수산부|대전|D|0", "po327|소프트웨어정책연구소|3|7|과학기술정보통신부|경기|D|0", "po098|식품안전정보원|3|7|식품의약품안전처|서울|C|1", "po109|오송첨단의료산업진흥재단|3|7|보건복지부|충북|C|1", "po338|육아정책연구소|3|7|국무조정실|서울|D|0", "po111|의료기관평가인증원|3|7|보건복지부|서울|C|1", "po114|재단법인 건설기술교육원|3|7|국토교통부|인천|C|1", "po123|전남대학교병원|3|7|교육부|광주|B|0", "po124|전북대학교병원|3|7|교육부|전북|B|0", "po126|정보통신산업진흥원|3|7|과학기술정보통신부|충북|C|1", "po127|정보통신정책연구원|3|7|국무조정실|충북|B|0", "po130|제주대학교병원|3|7|교육부|제주|B|0", "po141|충남대학교병원|3|7|교육부|대전|B|0", "po142|충북대학교병원|3|7|교육부|충북|B|0", "po149|통일연구원|3|7|국무조정실|서울|B|0", "po150|학교법인한국폴리텍|3|7|고용노동부|인천|B|1", "po152|한국개발연구원|3|7|국무조정실|세종|B|0", "po157|한국고전번역원|3|7|교육부|서울|B|1", "po161|한국과학기술기획평가원|3|7|과학기술정보통신부|충북|B|1", "po162|한국과학창의재단|3|7|과학기술정보통신부|서울|B|1", "po166|한국교육개발원|3|7|국무조정실|충북|B|1", "po167|한국교육과정평가원|3|7|국무조정실|충북|B|1", "po168|한국교육학술정보원|3|7|교육부|대구|B|1", "po170|한국교통연구원|3|7|국무조정실|세종|B|0", "po171|한국국방연구원|3|7|국방부|서울|B|0", "po173|한국국제보건의료재단|3|7|보건복지부|서울|C|1", "po177|한국기술교육대학교|3|7|고용노동부|충남|B|0", "po178|한국나노기술원|3|7|과학기술정보통신부|경기|C|1", "po181|한국노동연구원|3|7|국무조정실|세종|B|0", "po187|한국데이터산업진흥원|3|7|과학기술정보통신부|서울|B|1", "po208|한국법제연구원|3|7|국무조정실|세종|B|0", "po211|한국보건사회연구원|3|7|국무조정실|세종|B|0", "po212|한국보건산업진흥원|3|7|보건복지부|충북|B|1", "po213|한국보건의료연구원|3|7|보건복지부|서울|B|0", "po214|한국보건의료인국가시험원|3|7|보건복지부|서울|B|1", "po217|한국사학진흥재단|3|7|교육부|대구|B|1", "po243|한국식품안전관리인증원|3|7|식품의약품안전처|충북|B|1", "po250|한국여성과학기술인육성재단|3|7|과학기술정보통신부|서울|C|1", "po252|한국여성정책연구원|3|7|국무조정실|서울|B|0", "po255|한국영유아보육·교육진흥원|3|7|교육부|서울|C|1", "po260|한국원자력의학원|3|7|과학기술정보통신부|서울|B|1", "po263|한국의료기기안전정보원|3|7|식품의약품안전처|서울|C|1", "po265|한국의약품안전관리원|3|7|식품의약품안전처|경기|C|1", "po277|한국전력국제원자력대학원대학교|3|7|기후에너지환경부|울산|B|0", "po280|한국조세재정연구원|3|7|국무조정실|세종|B|0", "po289|한국직업능력연구원|3|7|국무조정실|세종|B|0", "po291|한국청소년정책연구원|3|7|국무조정실|세종|B|0", "po302|한국학중앙연구원|3|7|교육부|경기|B|0", "po303|한국한의약진흥원|3|7|보건복지부|경북|C|1", "po312|한국행정연구원|3|7|국무조정실|서울|B|0", "po313|한국형사·법무정책연구원|3|7|국무조정실|서울|B|0", "po002|(재)예술경영지원센터|3|8|문화체육관광부|서울|D|1", "po015|88관광개발(주)|3|8|국가보훈부|경기|C|1", "po023|게임물관리위원회|3|8|문화체육관광부|부산|C|1", "po035|국가유산진흥원|3|8|국가유산청|서울|C|1", "po041|국립농업박물관|3|8|농림축산식품부|경기|D|0", "po043|국립박물관문화재단|3|8|문화체육관광부|서울|D|0", "po046|국립아시아문화전당재단|3|8|문화체육관광부|광주|C|1", "po049|국립인천해양박물관|3|8|해양수산부|인천|D|0", "po051|국립항공박물관|3|8|국토교통부|서울|D|0", "po052|국립해양박물관|3|8|해양수산부|부산|D|0", "po058|국악방송|3|8|문화체육관광부|서울|C|1", "po059|국제방송교류재단|3|8|문화체육관광부|서울|C|1", "po076|대한장애인체육회|3|8|문화체육관광부|서울|C|1", "po078|대한체육회|3|8|문화체육관광부|서울|C|1", "po079|독립기념관|3|8|국가보훈부|충남|D|0", "po082|민주화운동기념사업회|3|8|행정안전부|경기|D|1", "po093|세종학당재단|3|8|문화체육관광부|서울|C|1", "po096|스포츠윤리센터|3|8|문화체육관광부|서울|D|1", "po097|시청자미디어재단|3|8|방송미디어통신위원회|서울|C|1", "po106|영상물등급위원회|3|8|문화체육관광부|부산|C|1", "po107|영화진흥위원회|3|8|문화체육관광부|부산|C|1", "po108|예술의전당|3|8|문화체육관광부|서울|C|1", "po125|전쟁기념사업회|3|8|국방부|서울|D|1", "po143|코레일관광개발(주)|3|8|국토교통부|서울|C|1", "po148|태권도진흥재단|3|8|문화체육관광부|전북|C|1", "po158|한국공예디자인문화진흥원|3|8|문화체육관광부|서울|C|1", "po197|한국문학번역원|3|8|문화체육관광부|서울|C|1", "po198|한국문화관광연구원|3|8|문화체육관광부|서울|C|0", "po199|한국문화예술교육진흥원|3|8|문화체육관광부|서울|C|1", "po200|한국문화예술위원회|3|8|문화체육관광부|전남|B|1", "po201|한국문화정보원|3|8|문화체육관광부|서울|C|1", "po202|한국문화진흥주식회사|3|8|문화체육관광부|경기|C|1", "po205|한국방송광고진흥공사|3|8|방송미디어통신위원회|서울|B|1", "po240|한국스포츠레저(주)|3|8|문화체육관광부|서울|C|1", "po246|한국언론진흥재단|3|8|문화체육관광부|서울|B|1", "po254|한국영상자료원|3|8|문화체육관광부|서울|C|1", "po256|한국예술인복지재단|3|8|문화체육관광부|서울|C|1", "po273|한국저작권보호원|3|8|문화체육관광부|서울|C|1", "po274|한국저작권위원회|3|8|문화체육관광부|경남|C|1", "po293|한국체육산업개발(주)|3|8|문화체육관광부|서울|C|1", "po294|한국출판문화산업진흥원|3|8|문화체육관광부|전북|C|1", "po296|한국콘텐츠진흥원|3|8|문화체육관광부|전남|B|1", "po001|(사)남북교류협력지원협회|3|9|통일부|서울|D|1", "po006|(재)일제강제동원피해자지원재단|3|9|행정안전부|서울|C|1", "po010|(재)한국통계정보원|3|9|국가데이터처|대전|C|1", "po011|(재)한국통계진흥원|3|9|국가데이터처|서울|C|1", "po074|대한법률구조공단|3|9|법무부|경북|B|1", "po113|자동차손해배상진흥원|3|9|국토교통부|서울|C|1", "po115|재단법인 대한건설기계안전관리원|3|9|국토교통부|서울|C|1", "po121|재외동포협력센터|3|9|재외동포청|서울|B|1", "po128|정부법무공단|3|9|법무부|서울|B|1", "po159|한국공정거래조정원|3|9|공정거래위원회|서울|C|1", "po172|한국국제교류재단|3|9|외교부|제주|B|1", "po233|한국소방산업기술원|3|9|소방청|경기|B|1", "po258|한국원자력안전기술원|3|9|원자력안전위원회|대전|B|1", "po259|한국원자력안전재단|3|9|원자력안전위원회|경기|B|1", "po261|한국원자력통제기술원|3|9|원자력안전위원회|대전|B|1", "po295|한국치산기술협회|3|9|산림청|충북|B|1", "po323|항공안전기술원|3|9|국토교통부|인천|B|1"];

  /* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d || 0); }
  function escH(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function fmtWon(n) {
    n = Math.round(num(n, 0));
    var a = Math.abs(n);
    if (a >= 1e8) return (Math.round(n / 1e7) / 10) + '억원';
    if (a >= 1e4) { var man = Math.round(n / 1e4); return String(man).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '만원'; }
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  }
  function pushFeed(s, msg, kind) { try { if (sim._int && sim._int.pushFeed) sim._int.pushFeed(s, msg, kind || 'info'); } catch (e) {} }
  function normQ(q) { return String(q == null ? '' : q).replace(/\s+/g, '').toLowerCase().slice(0, 30); }

  /* ─────────────────────────── 카탈로그 구축 ─────────────────────────── */
  var ORGS = [], BY_ID = {}, BY_JOB = {}, FIELD_COUNTS = {}, TYPE_COUNTS = {}, REGISTERED = 0;
  (function buildCatalog() {
    FIELDS.forEach(function (f) { FIELD_COUNTS[f] = 0; });
    TYPES.forEach(function (t) { TYPE_COUNTS[t] = 0; });
    for (var i = 0; i < ROWS.length; i++) {
      var p = String(ROWS[i]).split('|');
      if (p.length < 8) continue;
      var id = p[0], name = p[1], type = TYPES[parseInt(p[2], 10) - 1] || TYPES[2], field = FIELDS[parseInt(p[3], 10) - 1] || FIELDS[8];
      var ministry = p[4], hq = p[5], grade = p[6] || 'C', ncs = p[7] === '1';
      var deep = DEEP[id] || '';
      var jobId = deep || id;
      var o = {
        id: id, name: name, type: type, field: field, ministry: ministry, hq: hq, grade: grade,
        ncs: ncs, deep: deep, jobId: jobId, entry: PAY[grade] || PAY.C,
        _meta: normQ(name + ' ' + ministry + ' ' + hq + ' ' + field + ' ' + type + ' ' + id),
        _nameQ: normQ(name)
      };
      ORGS.push(o);
      BY_ID[id] = o; BY_JOB[jobId] = o;
      FIELD_COUNTS[field]++; TYPE_COUNTS[type]++;
      if (!deep) {
        var jd = {
          id: jobId, name: name, cat: '공공기관', pbo: true, pboId: id, kcalPerHour: 20,
          req: { minAge: 19, edu: 'high', stats: { knowledge: KNOW[grade] || 42 } },
          majors: FIELD_MAJORS[field] || [], events: [], ranks: RANKS[grade] || RANKS.C,
          desc: type + ' · ' + field + ' · ' + ministry + ' · 본사 ' + hq + ' · 대표 초봉 ' + grade + '등급 · ' + (ncs ? 'NCS 공채' : '자체 채용') + ' · 공통 7직급 래더'
        };
        if (!L.JOB_MAP[jobId]) { L.JOB_MAP[jobId] = jd; REGISTERED++; }
      }
    }
    /* 심화 16곳 초봉 실측(기존 직급표 기준) */
    ORGS.forEach(function (o) {
      if (!o.deep) return;
      var dj = L.JOB_MAP[o.deep];
      if (!dj) return;
      try {
        if (dj.ladder && L.PUBLIC_LADDERS && L.PUBLIC_LADDERS[dj.ladder] && L.PUBLIC_LADDERS[dj.ladder].ranks && L.PUBLIC_LADDERS[dj.ladder].ranks[0]) o.entry = L.PUBLIC_LADDERS[dj.ladder].ranks[0].salary;
        else if (dj.ranks && dj.ranks[0]) o.entry = dj.ranks[0].salary;
      } catch (e) {}
    });
  })();

  function byId(id) { return BY_ID[String(id == null ? '' : id)] || null; }
  function byJobId(jobId) { return BY_JOB[String(jobId == null ? '' : jobId)] || null; }
  function isPubOrgJob(jobId) { var jd = L.JOB_MAP[jobId]; return !!(jd && jd.cat === '공공기관'); }
  function list() { return ORGS.slice(); }
  function count() { return ORGS.length; }
  function search(q, opt) {
    opt = opt || {};
    var qq = normQ(q), tf = opt.field || 'all', tt = opt.type || 'all';
    return ORGS.filter(function (o) {
      if (tt !== 'all' && o.type !== tt) return false;
      if (tf !== 'all' && o.field !== tf) return false;
      if (qq && o._meta.indexOf(qq) < 0) return false;
      return true;
    });
  }

  /* ─────────────────────────── 내 라인 양방향 ─────────────────────────── */
  function nodesAtPubOrg(s, orgId) {
    var out = [];
    try {
      var pp = s && s.proxyPol; if (!pp || !pp.nodes) return out;
      var want = String(orgId == null ? '' : orgId);
      var org = BY_ID[want]; var jobId = org ? org.jobId : want;
      for (var uid in pp.nodes) {
        var n = pp.nodes[uid]; if (!n || !n.career) continue;
        if (n.career.track !== 'pubcorp') continue;
        var ent = String(n.career.entity == null ? '' : n.career.entity);
        if (ent === want || (jobId && ent === String(jobId))) {
          out.push({ uid: uid, name: n.name || '', depth: n.depth || 1, level: n.career.level || 1 });
        }
      }
    } catch (e) {}
    return out;
  }
  function nodesAtPubOrgCount(s, orgId) { return nodesAtPubOrg(s, orgId).length; }
  function hireLineNode(s, uid, orgId, opts) {
    var LC = root.RW_LINE_CAREER;
    if (!LC || typeof LC.hire !== 'function') return { ok: false, msg: '내 라인 취업 모듈을 찾을 수 없습니다' };
    var org = byId(orgId);
    if (!org) return { ok: false, msg: '공공기관을 찾을 수 없습니다' };
    return LC.hire(uid, 'pubcorp', org.id, opts || { prep: 1 }, s);
  }

  /* ─────────────────────────── UI 상태 ─────────────────────────── */
  var PAGE = 60, PICK_PAGE = 40;
  var UI_ST = { type: 'all', field: 'all', q: '', shown: PAGE };
  var PICK = { uid: null, field: 'all', q: '', shown: PICK_PAGE };
  var CTX = {};

  function attach(ctx) {
    CTX = ctx || {};
    injectCss();
  }
  function injectCss() {
    try {
      if (typeof document === 'undefined' || !document.head) return;
      if (document.getElementById('pbo277-css')) return;
      var st = document.createElement('style'); st.id = 'pbo277-css';
      st.textContent = '.pbo-dir{padding-bottom:8px}' +
        '.pbo-note{font-size:11.5px;line-height:1.4;color:var(--quiet,#9aa3b2);margin:2px 0 6px;overflow-wrap:anywhere}' +
        '.pbo-chips{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0;min-width:0}' +
        '.pbo-chips .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:4px 7px;font-size:11px;min-width:0}' +
        '.pbo-q{width:100%;box-sizing:border-box;min-height:38px;margin:5px 0 4px;font-size:13px}' +
        '.pbo-count{font-size:11px;color:var(--quiet,#9aa3b2);margin:2px 0 5px}' +
        '.pbo-list{min-width:0}' +
        '.pbo-row{display:flex;gap:6px;align-items:flex-start;min-width:0;max-width:100%;box-sizing:border-box}' +
        '.pbo-row .l{flex:1 1 auto;min-width:0}' +
        '.pbo-row .t{overflow-wrap:anywhere;word-break:keep-all;line-height:1.3;font-size:12.5px}' +
        '.pbo-row .d{overflow-wrap:anywhere;word-break:break-word;font-size:11px;line-height:1.35;color:var(--quiet,#9aa3b2);margin-top:1px}' +
        '.pbo-row .r{flex:0 0 auto;display:flex;flex-direction:column;gap:3px;max-width:104px;min-width:64px;align-items:stretch}' +
        '.pbo-row .r .btn{padding:5px 6px;min-height:34px;font-size:11.5px;line-height:1.15;white-space:normal;word-break:keep-all}' +
        '.pbo-row .r .tag{text-align:center;font-size:10.5px;white-space:normal;line-height:1.2}' +
        '.pbo-tag{display:inline-block;font-size:10px;line-height:1.2;padding:1px 4px;border-radius:6px;background:rgba(255,255,255,.06);border:1px solid var(--fill,#2a2f3a);margin-right:3px;overflow-wrap:anywhere;max-width:100%}' +
        '.pbo-line{color:#86efac}' +
        '.pbo-pick-list{max-height:56vh;overflow-y:auto;overflow-x:hidden;min-width:0;width:100%;box-sizing:border-box}' +
        '.pbo-pick-list .pbo-row{padding:5px 2px;border-top:1px dashed var(--fill,#2a2f3a)}';
      document.head.appendChild(st);
    } catch (e) {}
  }

  function fieldChipsHtml(isPick) {
    var cur = isPick ? PICK.field : UI_ST.field;
    var cls = isPick ? 'pbo-pickf' : 'pbo-fieldc';
    var attr = isPick ? 'data-k="pickField"' : 'data-k="setField"';
    var h = '<button type="button" class="chip sm ' + cls + (cur === 'all' ? ' on' : '') + '" data-a="pboAct" ' + attr + ' data-val="all">전체 ' + ORGS.length + '</button>';
    FIELDS.forEach(function (f) {
      h += '<button type="button" class="chip sm ' + cls + (cur === f ? ' on' : '') + '" data-a="pboAct" ' + attr + ' data-val="' + escH(f) + '">' + escH(f) + ' ' + FIELD_COUNTS[f] + '</button>';
    });
    return h;
  }
  function typeChipsHtml() {
    var cur = UI_ST.type;
    var h = '<button type="button" class="chip sm pbo-typec' + (cur === 'all' ? ' on' : '') + '" data-a="pboAct" data-k="setType" data-val="all">전체 ' + ORGS.length + '</button>';
    TYPES.forEach(function (t) {
      h += '<button type="button" class="chip sm pbo-typec' + (cur === t ? ' on' : '') + '" data-a="pboAct" data-k="setType" data-val="' + escH(t) + '">' + escH(t) + ' ' + TYPE_COUNTS[t] + '</button>';
    });
    return h;
  }

  function clickCheck(s, org) {
    var chk = { ok: false, reasons: ['확인 불가'] };
    try { if (sim.checkJobReq) chk = sim.checkJobReq(org.jobId) || chk; } catch (e) {}
    return chk || { ok: false, reasons: [] };
  }
  function rowHtml(s, p, org, isPick, node) {
    var employed = !!(p && p.job);
    var same = employed && p.job.id === org.jobId;
    var pubEmp = employed && isPubOrgJob(p.job.id);
    var chk = null, btn = '';
    if (isPick) {
      var nodeD = node || {};
      var LC = root.RW_LINE_CAREER;
      var cost = 0; try { cost = LC && LC.hireCost ? LC.hireCost('pubcorp', nodeD.depth || 1, 1, s) : 0; } catch (e) {}
      var canPay = (s && s.player ? num(s.player.cash, 0) : 0) >= cost;
      btn = '<button type="button" class="btn' + (canPay ? ' primary' : '') + '" data-a="pboAct" data-k="lineHire" data-uid="' + escH(PICK.uid || '') + '" data-org="' + escH(org.id) + '" ' + (canPay ? '' : 'disabled') + '>입사</button>';
    } else if (same) {
      btn = '<span class="tag good">재직 중</span>';
    } else if (employed) {
      if (pubEmp) btn = '<button type="button" class="btn" data-a="pboAct" data-k="transfer" data-org="' + escH(org.id) + '">전보</button>';
      else btn = '<button type="button" class="btn" disabled>재직 중</button>';
    } else {
      chk = clickCheck(s, org);
      var ok = !!(chk && chk.ok);
      btn = '<button type="button" class="btn' + (ok ? ' primary' : '') + '" data-a="pboAct" data-k="apply" data-org="' + escH(org.id) + '" ' + (ok ? '' : 'disabled title="' + escH((chk && chk.reasons ? chk.reasons.join(', ') : '조건 미달')) + '"') + '>' + (ok ? '입사 지원' : '조건 미달') + '</button>';
    }
    var lineN = 0, lineTxt = '';
    if (!isPick) {
      var nn = nodesAtPubOrg(s, org.id);
      lineN = nn.length;
      if (lineN) lineTxt = '<div class="d pbo-line">👥 내 라인 ' + lineN + '명 — ' + escH(nn.slice(0, 3).map(function (x) { return x.name + '(' + x.level + 'Lv)'; }).join(', ')) + (lineN > 3 ? ' 외' : '') + '</div>';
    }
    var tagHtml = '<span class="pbo-tag">' + escH(org.type) + '</span><span class="pbo-tag">' + escH(org.field) + '</span>' + (org.deep ? '<span class="pbo-tag" style="color:#86efac">심화 직군</span>' : '') + (org.ncs ? '<span class="pbo-tag">NCS</span>' : '<span class="pbo-tag">자체채용</span>');
    var d = '';
    if (!isPick) {
      var failTxt = (chk && !chk.ok && chk.reasons && chk.reasons.length) ? ' · <span class="bad">미달: ' + escH(chk.reasons.slice(0, 2).join(', ')) + '</span>' : '';
      d = '<div class="d">' + escH(org.ministry) + ' · ' + escH(org.hq) + ' · 초봉 ' + escH(org.grade) + '등급(월 ' + fmtWon(org.entry) + ')' + failTxt + '</div>' + lineTxt;
    } else {
      d = '<div class="d">' + escH(org.ministry) + ' · ' + escH(org.hq) + ' · ' + escH(org.grade) + '등급(월 ' + fmtWon(org.entry) + ')</div>';
    }
    return '<div class="item pbo-row" data-pbo-id="' + escH(org.id) + '" data-type="' + escH(org.type) + '" data-field="' + escH(org.field) + '" data-meta="' + escH(org._meta) + '">' +
      '<div class="l"><div class="t">🏛️ ' + escH(org.name) + ' ' + tagHtml + '</div>' + d + '</div>' +
      '<div class="r">' + btn + '</div></div>';
  }

  function matchOrg(o, type, field, q) {
    if (type !== 'all' && o.type !== type) return false;
    if (field !== 'all' && o.field !== field) return false;
    if (q && o._meta.indexOf(q) < 0) return false;
    return true;
  }

  function dirBodyHtml(s, p) {
    var type = UI_ST.type, field = UI_ST.field, q = normQ(UI_ST.q), lim = UI_ST.shown;
    var matches = 0, shown = 0, rows = '';
    for (var i = 0; i < ORGS.length; i++) {
      var o = ORGS[i];
      var m = matchOrg(o, type, field, q);
      var vis = false;
      if (m) { matches++; if (shown < lim) { vis = true; shown++; } }
      rows += rowHtml(s, p, o, false, null).replace('class="item pbo-row"', 'class="item pbo-row"' + (vis ? '' : ' style="display:none"'));
    }
    var more = matches > shown ? '<button type="button" class="btn full" id="pbo-more" data-a="pboAct" data-k="more">더 보기 (+' + PAGE + '곳)</button>' : '<button type="button" class="btn full" id="pbo-more" data-a="pboAct" data-k="more" style="display:none">더 보기</button>';
    var h = '';
    h += '<div class="card pbo-dir" id="pbo-dir" data-sec-key="pbo-dir" data-sec-title="🏛️ 전체 공공기관 디렉터리 (' + ORGS.length + '곳)" data-sec-sum="공기업·준정부·기타 · 분야·검색·입사 지원">';
    h += '<div class="pbo-note">실제 기획재정부 공공기관 지정 현황(2026) 기반 <b>' + ORGS.length + '곳</b> — 공기업 ' + TYPE_COUNTS['공기업'] + ' · 준정부기관 ' + TYPE_COUNTS['준정부기관'] + ' · 기타공공기관 ' + TYPE_COUNTS['기타공공기관'] + '. 기존 심화 16곳은 해당 직군으로 연결되고, 신규 기관은 공통 7직급 래더(신입사원(NCS 공채) → 대리 → 과장 → 차장 → 부장(지사장) → 본부장(지역본부장) → 사장(기관장))로 입사·승진·월급·퇴직·전보할 수 있습니다. TO 좌석 5단계는 같은 이름으로 묶입니다 — Lv.1 사원/대리(신입사원·대리) · Lv.2 과장/차장(과장·차장) · Lv.3 부장(지사장) · Lv.4 본부장(지역본부장) · Lv.5 사장(기관장).</div>';
    h += '<div class="pbo-chips" role="group" aria-label="기관 유형 필터">' + typeChipsHtml() + '</div>';
    h += '<div class="pbo-chips" role="group" aria-label="분야 필터">' + fieldChipsHtml(false) + '</div>';
    h += '<input type="text" id="pbo-q" class="sel pbo-q" data-sf="pboQ" placeholder="🔎 기관명·부처·지역·분야 검색" value="' + escH(UI_ST.q) + '" autocomplete="off" inputmode="search">';
    h += '<div class="pbo-count" id="pbo-count">표시 ' + shown + ' / ' + matches + '곳 (전체 ' + ORGS.length + '곳)</div>';
    h += '<div class="list pbo-list" id="pbo-list">' + rows + '</div>';
    h += more;
    h += '</div>';
    return h;
  }

  function screenHtml(s, p) { return dirBodyHtml(s, p); }

  function embedHtml(s, p) {
    var h = '<div class="card pbo-dir" id="pbo-embed" data-sec-key="pbo-embed" data-sec-title="🏛️ 전체 공공기관 디렉터리 (' + ORGS.length + '곳)" data-sec-sum="공기업·준정부·기타 · 분야·검색·입사 지원">';
    h += '<div class="pbo-note">기획재정부 공공기관 지정 현황(2026) 기반 실제 공공기관 <b>' + ORGS.length + '곳</b> — 공기업 ' + TYPE_COUNTS['공기업'] + ' · 준정부기관 ' + TYPE_COUNTS['준정부기관'] + ' · 기타공공기관 ' + TYPE_COUNTS['기타공공기관'] + '. 분야 칩·기관명 검색·입사 지원·전보는 <b>🏛️ 공공기관</b> 탭에서 엽니다.</div>';
    h += '<button type="button" class="btn primary full" data-a="subtab" data-kind="career" data-val="puborgs">🏛️ 전체 공공기관 디렉터리 (' + ORGS.length + '곳) 열기</button>';
    h += '</div>';
    return h;
  }

  /* ─────────────────────────── DOM 필터(재렌더 없이 즉시) ─────────────────────────── */
  function applyFilterDom() {
    try {
      if (typeof document === 'undefined') return;
      var box = document.getElementById('pbo-list'); if (!box) return;
      var rows = box.querySelectorAll('.pbo-row');
      var type = UI_ST.type, field = UI_ST.field, q = normQ(UI_ST.q), lim = UI_ST.shown;
      var matches = 0, shown = 0;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var ok = true;
        if (type !== 'all' && r.getAttribute('data-type') !== type) ok = false;
        if (ok && field !== 'all' && r.getAttribute('data-field') !== field) ok = false;
        if (ok && q && String(r.getAttribute('data-meta') || '').indexOf(q) < 0) ok = false;
        if (ok) { matches++; if (shown < lim) { r.style.display = ''; shown++; } else r.style.display = 'none'; }
        else r.style.display = 'none';
      }
      var cnt = document.getElementById('pbo-count');
      if (cnt) cnt.textContent = '표시 ' + shown + ' / ' + matches + '곳 (전체 ' + ORGS.length + '곳)';
      var more = document.getElementById('pbo-more');
      if (more) {
        if (matches > shown) { more.style.display = ''; more.textContent = '더 보기 (+' + PAGE + '곳 · 남은 ' + (matches - shown) + '곳)'; }
        else more.style.display = 'none';
      }
      var tcs = document.querySelectorAll('.pbo-typec');
      for (var a = 0; a < tcs.length; a++) { var tv = tcs[a].getAttribute('data-val'); if (String(tv) === String(type)) tcs[a].classList.add('on'); else tcs[a].classList.remove('on'); }
      var fcs = document.querySelectorAll('.pbo-fieldc');
      for (var b = 0; b < fcs.length; b++) { var fv = fcs[b].getAttribute('data-val'); if (String(fv) === String(field)) fcs[b].classList.add('on'); else fcs[b].classList.remove('on'); }
    } catch (e) {}
  }

  /* ─────────────────────────── 내 라인 취업 선택 모달 ─────────────────────────── */
  function pickMatches() {
    var q = normQ(PICK.q), field = PICK.field;
    return ORGS.filter(function (o) { return matchOrg(o, 'all', field, q); });
  }
  function pickListHtml(s, node) {
    var arr = pickMatches(); var lim = PICK.shown;
    var slice = arr.slice(0, lim); var h = '';
    for (var i = 0; i < slice.length; i++) h += rowHtml(s, s && s.player, slice[i], true, node);
    if (!slice.length) h = '<div class="muted" style="padding:8px 2px">검색 결과가 없습니다.</div>';
    if (arr.length > slice.length) h += '<button type="button" class="btn full" data-a="pboAct" data-k="pickMore">더 보기 (+' + PICK_PAGE + '곳 · 남은 ' + (arr.length - slice.length) + '곳)</button>';
    return h;
  }
  function pickCountHtml(s, node) {
    var arr = pickMatches(); var shown = Math.min(arr.length, PICK.shown);
    return '표시 ' + shown + ' / ' + arr.length + '곳 (전체 ' + ORGS.length + '곳)';
  }
  function modalHtml(m) {
    var s = sim.state; var uid = (m && m.uid) || PICK.uid;
    var pp = s && s.proxyPol; var node = pp && pp.nodes ? pp.nodes[uid] : null;
    if (!node) return '<div class="sheet-head"><h2>🏛️ 공공기관 취업</h2><button type="button" class="x-btn" data-m="close" aria-label="닫기">✕</button></div><div class="note">라인 노드를 찾을 수 없습니다.</div><div style="height:8px"></div><button type="button" class="btn full" data-m="close">닫기</button>';
    var LC = root.RW_LINE_CAREER; var cost = 0;
    try { cost = LC && LC.hireCost ? LC.hireCost('pubcorp', node.depth || 1, 1, s) : 0; } catch (e) {}
    var h = '<div class="sheet-head"><h2>🏛️ 공공기관 취업 — ' + escH(node.name || '') + '</h2><button type="button" class="x-btn" data-m="close" aria-label="닫기">✕</button></div>';
    h += '<div class="muted" style="font-size:11.5px;margin:-2px 0 5px;line-height:1.35">' + (node.depth || 1) + '차 ' + escH(node.name || '') + ' · 공공기관 트랙 Lv.1(사원) 입사 · 준비금 ' + fmtWon(cost) + ' · 보유 현금 ' + fmtWon(s && s.player ? s.player.cash : 0) + '</div>';
    h += '<div class="pbo-chips" id="pbo-pick-fields">' + fieldChipsHtml(true) + '</div>';
    h += '<input type="text" id="pbo-pick-q" class="sel pbo-q" data-sf="pboPickQ" placeholder="🔎 기관명·부처·지역·분야 검색" value="' + escH(PICK.q) + '" autocomplete="off" inputmode="search">';
    h += '<div class="pbo-count" id="pbo-pick-count">' + escH(pickCountHtml(s, node)) + '</div>';
    h += '<div class="list pbo-pick-list" id="pbo-pick-list">' + pickListHtml(s, node) + '</div>';
    h += '<div style="height:8px"></div><button type="button" class="btn full" data-m="close">닫기</button>';
    return h;
  }
  function refreshPickDom() {
    try {
      if (typeof document === 'undefined') return;
      var s = sim.state; var pp = s && s.proxyPol; var node = pp && pp.nodes ? pp.nodes[PICK.uid] : null;
      var listEl = document.getElementById('pbo-pick-list'); if (listEl && node) { listEl.innerHTML = pickListHtml(s, node); try { var _hc286 = root.RW_LINE_HEADCOUNT; if (_hc286 && _hc286._t && _hc286._t.injectPickModal) listEl.innerHTML = _hc286._t.injectPickModal(s, listEl.innerHTML); } catch (eHc286) {} }
      var cntEl = document.getElementById('pbo-pick-count'); if (cntEl && node) cntEl.textContent = pickCountHtml(s, node);
      var fcs = document.querySelectorAll('#pbo-pick-fields .pbo-pickf');
      for (var i = 0; i < fcs.length; i++) { var fv = fcs[i].getAttribute('data-val'); if (String(fv) === String(PICK.field)) fcs[i].classList.add('on'); else fcs[i].classList.remove('on'); }
    } catch (e) {}
  }
  function refreshModal() {
    try {
      if (CTX.UI && CTX.UI.modal && CTX.UI.modal.type === 'puborgPick') {
        CTX.UI.modal.__k = (CTX.UI.modal.__k || 0) + 1;
        if (CTX.renderOverlay) CTX.renderOverlay();
      }
    } catch (e) {}
  }

  /* ─────────────────────────── 액션 ─────────────────────────── */
  function doApply(s, org) {
    var p = s && s.player; if (!p) return { ok: false, msg: '상태가 없습니다' };
    if (p.job) return { ok: false, msg: '이미 재직 중입니다. 먼저 퇴사하세요.' };
    var res = null;
    try { var _aj = (sim.actions && sim.actions.applyJob) || sim.applyJob; if (typeof _aj !== 'function') return { ok: false, msg: '지원 기능을 찾을 수 없습니다' }; res = _aj.call(sim.actions || sim, org.jobId, {}); } catch (e) { return { ok: false, msg: '지원 처리 오류: ' + ((e && e.message) || e) }; }
    if (res && res.ok === false) return { ok: false, msg: res.msg || '지원할 수 없습니다' };
    var ri = null; try { ri = sim.rankInfo(s); } catch (e2) {}
    return { ok: true, msg: '🏛️ ' + org.name + ' 입사 지원 완료 — ' + (ri ? ri.name + ' (월 ' + fmtWon(ri.salary) + ')' : '') };
  }
  function doTransfer(s, org) {
    var p = s && s.player; if (!p || !p.job) return { ok: false, msg: '재직 중인 직업이 없습니다' };
    var cur = L.JOB_MAP[p.job.id];
    if (!cur || cur.cat !== '공공기관') return { ok: false, msg: '공공기관 재직자만 전보할 수 있습니다' };
    var target = L.JOB_MAP[org.jobId];
    if (!target) return { ok: false, msg: '전보 대상 직업이 없습니다' };
    if (p.job.id === org.jobId) return { ok: false, msg: '이미 그 기관에 재직 중입니다' };
    var oldName = cur.name; var oldRi = null; try { oldRi = sim.rankInfo(s); } catch (e0) {}
    var maxIdx = 0;
    try {
      if (target.ranks) maxIdx = target.ranks.length - 1;
      else if (target.ladder && L.PUBLIC_LADDERS && L.PUBLIC_LADDERS[target.ladder]) maxIdx = L.PUBLIC_LADDERS[target.ladder].ranks.length - 1;
    } catch (e1) {}
    p.job.id = org.jobId;
    if (num(p.job.rankIdx, 0) > maxIdx) p.job.rankIdx = maxIdx;
    try { if (sim.resetJobPowers) sim.resetJobPowers(s); } catch (e2) {}
    var ri = null; try { ri = sim.rankInfo(s); } catch (e3) {}
    pushFeed(s, '🔁 공공기관 전보 — ' + oldName + (oldRi ? ' ' + oldRi.name : '') + ' → ' + org.name + ' ' + (ri ? ri.name : '') + (ri ? ' (월 ' + fmtWon(ri.salary) + ')' : ''), 'good');
    return { ok: true, msg: '🔁 전보 완료 — ' + org.name + ' ' + (ri ? ri.name : '') };
  }
  function openLinePick(s, uid) {
    var pp = s && s.proxyPol; var node = pp && pp.nodes ? pp.nodes[uid] : null;
    if (!node) return { ok: false, msg: '라인 노드를 찾을 수 없습니다' };
    if (node.career) return { ok: false, msg: '이미 취업 중인 노드입니다 — [승진 지원]·[로비]로 올리세요' };
    PICK.uid = uid; PICK.q = ''; PICK.field = 'all'; PICK.shown = PICK_PAGE;
    if (CTX.openModal) CTX.openModal({ type: 'puborgPick', uid: uid });
    return { ok: true, render: false };
  }
  function doLineHire(s, uid, org) {
    var LC = root.RW_LINE_CAREER;
    if (!LC || typeof LC.hire !== 'function') return { ok: false, msg: '내 라인 취업 모듈을 찾을 수 없습니다' };
    var res = null;
    try { res = LC.hire(uid, 'pubcorp', org.id, { prep: 1 }, s); } catch (e) { return { ok: false, msg: '라인 취업 처리 오류: ' + ((e && e.message) || e) }; }
    if (res && res.ok === false) return { ok: false, msg: res.msg || '취업할 수 없습니다' };
    if (res && res.hired === false) return { ok: true, msg: res.msg || '취업 탈락 — 재도전 가능' };
    try { if (CTX.closeModal) CTX.closeModal(); } catch (e2) {}
    return { ok: true, msg: (res && res.msg) || ('💼 ' + org.name + ' 취업 성공') };
  }

  function act(a, el) {
    var s = sim.state, p = s && s.player;
    var d = (el && el.dataset) || {};
    var k = d.k || '';
    try {
      if (k === 'setType') { UI_ST.type = d.val || 'all'; UI_ST.shown = PAGE; applyFilterDom(); return { ok: true, render: false }; }
      if (k === 'setField') { UI_ST.field = d.val || 'all'; UI_ST.shown = PAGE; applyFilterDom(); return { ok: true, render: false }; }
      if (k === 'more') { UI_ST.shown += PAGE; applyFilterDom(); return { ok: true, render: false }; }
      if (k === 'apply') { var o1 = byId(d.org); if (!o1) return { ok: false, msg: '공공기관을 찾을 수 없습니다' }; return doApply(s, o1); }
      if (k === 'transfer') { var o2 = byId(d.org); if (!o2) return { ok: false, msg: '공공기관을 찾을 수 없습니다' }; return doTransfer(s, o2); }
      if (k === 'linePick') { return openLinePick(s, d.uid || ''); }
      if (k === 'pickField') { PICK.field = d.val || 'all'; PICK.shown = PICK_PAGE; refreshPickDom(); return { ok: true, render: false }; }
      if (k === 'pickMore') { PICK.shown += PICK_PAGE; refreshPickDom(); return { ok: true, render: false }; }
      if (k === 'lineHire') {
        var o3 = byId(d.org); if (!o3) return { ok: false, msg: '공공기관을 찾을 수 없습니다' };
        return doLineHire(s, d.uid || PICK.uid, o3);
      }
      return { ok: false, msg: '알 수 없는 공공기관 명령입니다' };
    } catch (e) {
      return { ok: false, msg: '공공기관 처리 오류: ' + ((e && e.message) || e) };
    }
  }

  function onInput(t) {
    try {
      var sf = t && t.dataset ? t.dataset.sf : '';
      if (sf === 'pboQ') { UI_ST.q = String(t.value || '').slice(0, 30); UI_ST.shown = PAGE; applyFilterDom(); return true; }
      if (sf === 'pboPickQ') { PICK.q = String(t.value || '').slice(0, 30); PICK.shown = PICK_PAGE; refreshPickDom(); return true; }
      return false;
    } catch (e) { return false; }
  }

  /* [B279] 내 라인 '🏢 {기관명} 보기' → 공공기관 디렉터리에서 해당 기관으로 바로 열기(검색 필터 + 접힘 펼침) */
  function open(id) {
    var org = byId(id); if (!org) return false;
    try {
      var s = sim.state, p = s && s.player;
      var emp = !!(p && p.job);
      if (emp && !isPubOrgJob(p.job.id)) return false;   /* 공공기관 직업이 아니면 커리어 탭에 공공기관 서브탭이 열리지 않음 */
      UI_ST.type = 'all'; UI_ST.field = 'all'; UI_ST.q = org.name; UI_ST.shown = PAGE;
      var u = (CTX && CTX.UI) || root.UI || null;
      if (u) { u.tab = 'career'; u.sub = u.sub || {}; u.sub.career = 'puborgs'; }
      try { var _so = (CTX && CTX.secOpenState) || root.secOpenState; if (typeof _so === 'function') _so().set('career:puborgs', true); } catch (eS) {}
      try { var _rs = (CTX && CTX.renderScreen) || root.renderScreen; if (typeof _rs === 'function') _rs(); } catch (eR) {}
      try { var _uh = (CTX && CTX.updateHUD) || root.updateHUD; if (typeof _uh === 'function') _uh(); } catch (eU) {}
      try { setTimeout(function () { try { var el = document.getElementById('pbo-dir'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); } catch (eD) {} }, 60); } catch (eT) {}
      return true;
    } catch (e) { return false; }
  }

  /* ─────────────────────────── API 노출 ─────────────────────────── */
  var API = {
    v: 277, VERSION: VERSION, ORGS: ORGS, FIELDS: FIELDS, TYPES: TYPES, PAY: PAY, KNOW: KNOW,
    RANK_NAMES: RANK_NAMES, RANKS: RANKS, DEEP: DEEP, FIELD_MAJORS: FIELD_MAJORS,
    list: list, count: count, byId: byId, byJobId: byJobId, search: search,
    isPubOrgJob: isPubOrgJob, fieldCounts: function () { var o = {}; FIELDS.forEach(function (f) { o[f] = FIELD_COUNTS[f]; }); return o; },
    typeCounts: function () { var o = {}; TYPES.forEach(function (t) { o[t] = TYPE_COUNTS[t]; }); return o; },
    nodesAtPubOrg: nodesAtPubOrg, nodesAtPubOrgCount: nodesAtPubOrgCount, hireLineNode: hireLineNode,
    screenHtml: screenHtml, embedHtml: embedHtml, modalHtml: modalHtml, refreshModal: refreshModal,
    act: act, onInput: onInput, attach: attach, open: open, uiState: function () { return { type: UI_ST.type, field: UI_ST.field, q: UI_ST.q, shown: UI_ST.shown, pick: { uid: PICK.uid, field: PICK.field, q: PICK.q, shown: PICK.shown } }; },
    _internal: { fieldChipsHtml: fieldChipsHtml, rowHtml: rowHtml, dirBodyHtml: dirBodyHtml, pickListHtml: pickListHtml, applyFilterDom: applyFilterDom, refreshPickDom: refreshPickDom },
    registeredJobs: function () { return REGISTERED; }
  };
  sim.pubOrgs = API;
  root.RW_PUBORGS = API;
  try { if (root.RW_LINE_CAREER && !root.RW_LINE_CAREER.nodesAtPubOrg) root.RW_LINE_CAREER.nodesAtPubOrg = nodesAtPubOrg; } catch (eLC) {}
  try { if (typeof document !== 'undefined') injectCss(); } catch (eCss) {}
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION, count: ORGS.length };
})(typeof window !== 'undefined' ? window : globalThis);
