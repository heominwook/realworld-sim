/* [B239] 해안 전용 기능 건물 — 항구 터미널(⚓) · 해군 기지(🚢)
 * - 바다에 접한 해안·섬·항구 지역에만 노출한다(내륙 미노출). 판별: RW_INTL_GEO 해안 플래그 + 기존 해안 테마 목록.
 * - 실제 소유·운영 구조: 항구 터미널 = 대한민국 정부(해양수산부) · 항만공사(BPA/IPA/YGPA/UPA)/제주특별자치도/지방해양수산청,
 *   해군 기지 = 대한민국 정부(국방부) · 대한민국 해군. 해외는 해당국 정부·해군 / 항만청(표기 없으면 폴백 규칙).
 * - 모든 버튼은 기존 시스템(알바·농사·해운·해군·여행)의 실제 액션만 호출한다(장식 건물 없음).
 */
(function(root){
'use strict';
if(root.RW_COASTAL) return;
var W=root.RW_WORLD||{}, L=root.RW_LIFE||{}, SIM=root.RW_SIM||null;
if(!W.REGION_LIST||!SIM) return;
var IG=root.RW_INTL_GEO||{k:{},x:{},c:{}};
var DAY_MIN=1440;

/* ───────────── 1. 해안 판별 데이터(기존 시즌 테마·해안 상수와 동일 소스) ───────────── */
var ISLAND_SIDO={"제주특별자치도":1};
var ISLAND_GROUPS={"울릉군":1,"옹진군":1,"신안군":1,"완도군":1,"진도군":1,"남해군":1,"영종구":1};
var ISLAND_SPOTS={"여수시|삼산면":1,"안산시 단원구|대부동":1,"군산시|옥도면":1};
var PORT_KEYS={"부산광역시|중구":1,"부산광역시|동구":1,"부산광역시|서구":1,"부산광역시|영도구":1,"부산광역시|사하구":1,"부산광역시|남구":1,"부산광역시|강서구":1,"인천광역시|제물포구":1,"인천광역시|미추홀구":1,"인천광역시|남동구":1,"인천광역시|서해구":1,"울산광역시|동구":1,"경상남도|통영시":1,"경상북도|포항시 북구":1,"전라남도|목포시":1,"전라남도|여수시":1,"전라남도|광양시":1,"전북특별자치도|군산시":1,"강원특별자치도|속초시":1,"강원특별자치도|동해시":1};
var PORT_SPOTS={"평택시|포승읍":1,"평택시|안중읍":1,"평택시|청북읍":1,"평택시|현덕면":1,"평택시|오성면":1};
var COASTAL_G={"부산광역시":["해운대구","수영구","영도구","사하구","중구","동구","서구","남구","기장군"],"인천광역시":["연수구","제물포구","옹진군"],"강원특별자치도":["강릉시","속초시","양양군","동해시","삼척시","고성군"],"경상남도":["거제시","통영시","남해군"],"전라남도":["여수시","목포시","신안군","완도군","진도군","해남군","고흥군"],"경상북도":["포항시 북구","포항시 남구","울진군"],"충청남도":["보령시","태안군"],"전북특별자치도":["부안군","군산시"],"경기도":["화성시 만세구","화성시 병점구","화성시 동탄구","화성시 효행구","시흥시","안산시 단원구"]};
var IEUP_KEEP={"부산광역시|기장군|기장읍":1,"부산광역시|기장군|일광읍":1,"경상남도|통영시|광도면":1};
var TRIM={"강원특별자치도|강릉시|강남동":5.72,"강원특별자치도|강릉시|강동면":6.14,"강원특별자치도|강릉시|교1동":5.47,"강원특별자치도|강릉시|내곡동":7.96,"강원특별자치도|강릉시|사천면":8.6,"강원특별자치도|강릉시|옥계면":8.43,"강원특별자치도|강릉시|주문진읍":6.22,"강원특별자치도|강릉시|중앙동":5.61,"강원특별자치도|강릉시|홍제동":7.28,"강원특별자치도|동해시|북삼동":5.34,"강원특별자치도|동해시|삼화동":11.37,"강원특별자치도|삼척시|성내동":6.11,"강원특별자치도|삼척시|원덕읍":7.07,"강원특별자치도|속초시|대포동":9.93,"강원특별자치도|양양군|강현면":6.37,"강원특별자치도|양양군|서면":15.86,"강원특별자치도|양양군|양양읍":5.66,"강원특별자치도|양양군|현북면":10.49,"경기도|화성시 동탄구|동탄1동":18.44,"경기도|화성시 동탄구|동탄2동":18.23,"경기도|화성시 동탄구|동탄3동":16.9,"경기도|화성시 동탄구|동탄4동":21.5,"경기도|화성시 동탄구|동탄5동":22.73,"경기도|화성시 동탄구|동탄6동":19.35,"경기도|화성시 동탄구|동탄7동":20.57,"경기도|화성시 동탄구|동탄8동":18.88,"경기도|화성시 동탄구|동탄9동":22.72,"경기도|화성시 만세구|양감면":6.25,"경기도|화성시 병점구|반월동":17.41,"경기도|화성시 병점구|병점1동":14.92,"경기도|화성시 병점구|병점2동":16.02,"경기도|화성시 병점구|진안동":15.63,"경기도|화성시 병점구|화산동":12.46,"경기도|화성시 효행구|기배동":11.51,"경기도|화성시 효행구|봉담읍":6.84,"경기도|화성시 효행구|정남면":10.33,"경상남도|통영시|한산면":5.88,"경상북도|울진군|근남면":5.42,"경상북도|울진군|매화면":7.33,"경상북도|울진군|울진읍":6.18,"경상북도|포항시 북구|기계면":18.67,"경상북도|포항시 북구|기북면":18.57,"경상북도|포항시 북구|송라면":5.4,"경상북도|포항시 북구|신광면":12.52,"경상북도|포항시 북구|죽장면":21.6,"경상북도|포항시 북구|청하면":5.33,"경상북도|포항시 북구|흥해읍":6.46,"부산광역시|강서구|가락동":7.02,"부산광역시|강서구|강동동":5.99,"부산광역시|강서구|대저1동":8.19,"부산광역시|기장군|정관읍":8.45,"부산광역시|기장군|철마면":8.82,"부산광역시|해운대구|반송제1동":7.39,"부산광역시|해운대구|반송제2동":7.81,"부산광역시|해운대구|반여제1동":6.21,"부산광역시|해운대구|반여제3동":5.41,"부산광역시|해운대구|반여제4동":6.48,"인천광역시|남동구|간석1동":6.64,"인천광역시|남동구|간석2동":7.22,"인천광역시|남동구|간석3동":7.13,"인천광역시|남동구|간석4동":5.8,"인천광역시|남동구|구월1동":6.72,"인천광역시|남동구|구월2동":7.83,"인천광역시|남동구|구월3동":6.5,"인천광역시|남동구|구월4동":7.15,"인천광역시|남동구|만수1동":7.57,"인천광역시|남동구|만수2동":8.98,"인천광역시|남동구|만수3동":8.2,"인천광역시|남동구|만수4동":8.28,"인천광역시|남동구|만수5동":8.03,"인천광역시|남동구|만수6동":6.73,"인천광역시|남동구|서창2동":5.47,"인천광역시|남동구|장수서창동":8.37,"인천광역시|미추홀구|관교동":5.84,"인천광역시|미추홀구|주안1동":5.08,"인천광역시|미추홀구|주안4동":5.98,"인천광역시|미추홀구|주안6동":5.8,"인천광역시|미추홀구|주안8동":5.46,"인천광역시|서해구|연희동":5.92,"전라남도|광양시|다압면":15.09,"전라남도|광양시|봉강면":11.58,"전라남도|광양시|옥룡면":11.89,"전라남도|광양시|진상면":7.74,"전라남도|여수시|둔덕동":5.41,"전라남도|해남군|삼산면":5.79,"전라남도|해남군|옥천면":8.03,"전라남도|해남군|현산면":6.3,"전북특별자치도|군산시|옥도면":13.71,"전북특별자치도|군산시|옥산면":5.39,"전북특별자치도|군산시|임피면":6.89,"전북특별자치도|부안군|백산면":6.49,"전북특별자치도|부안군|부안읍":6.61,"전북특별자치도|부안군|상서면":6.62,"전북특별자치도|부안군|주산면":9.07,"전북특별자치도|부안군|행안면":7.6,"충청남도|보령시|미산면":10.31,"충청남도|보령시|성주면":7.48,"충청남도|보령시|청라면":8.5};
var SEA_ONLY={'완도군/금일읍':1,'완도군/노화읍':1,'완도군/보길면':1,'완도군/생일면':1,'완도군/소안면':1,'완도군/청산면':1,'완도군/금당면':1,'신안군/비금면':1,'신안군/도초면':1,'신안군/하의면':1,'신안군/신의면':1,'신안군/장산면':1,'진도군/조도면':1,'고흥군/봉래면':1,'고흥군/동일면':1,'여수시/화정면':1,'여수시/남면':1,'통영시/한산면':1,'통영시/사량면':1,'옹진군/북도면':1,'강화군/서도면':1,'보령시/오천면':1,'군산시/옥도면':1,'제주시/우도면':1,'옹진군/백령면':1,'옹진군/대청면':1,'옹진군/덕적면':1,'옹진군/자월면':1};
var EXTRA_COAST={'창원시 진해구':1,'창원시 마산합포구':1};
var EXTRA_SPOTS={'영암군|삼호읍':1};
var FARM_COASTAL=(L.FARM_COASTAL||[]).slice();
var TRIM_CUT=5;

function farmCoastal(reg){
  if(reg.industry==='수산') return true;
  var nm=String(reg.name||''), full=String(reg.fullName||'');
  for(var i=0;i<FARM_COASTAL.length;i++){var c=FARM_COASTAL[i];if(!c)continue;if(nm===c||full===c||nm.indexOf(c)>=0||full.indexOf(c)>=0)return true;}
  return false;
}
function krCoastalKind(reg){
  var sido=reg.sidoName||'', g=reg.groupName||'', nm=reg.name||'';
  if(ISLAND_SIDO[sido]||ISLAND_GROUPS[g]||ISLAND_SPOTS[g+'|'+nm]||SEA_ONLY[g+'/'+nm]) return 'island';
  var kf=!!(IG.k&&IG.k[reg.id]===1);
  if(!kf) return null;
  if(PORT_KEYS[sido+'|'+g]||PORT_SPOTS[g+'|'+nm]||EXTRA_SPOTS[g+'|'+nm]) return 'port';
  if(IEUP_KEEP[sido+'|'+g+'|'+nm]) return 'coast';
  var trim=TRIM[sido+'|'+g+'|'+nm]||0;
  if(trim>TRIM_CUT) return null;
  if((COASTAL_G[sido]||[]).indexOf(g)>=0) return 'coast';
  if(EXTRA_COAST[g]) return 'coast';
  if(farmCoastal(reg)) return 'coast';
  return null;
}
function coastalKind(regOrId){
  var reg=(typeof regOrId==='string')?W.REGIONS[regOrId]:regOrId;
  if(!reg) return null;
  if((reg.countryId||'kr')!=='kr'){var e=IG.x&&IG.x[reg.id];return (e&&e[1]===1)?'coast':null;}
  return krCoastalKind(reg);
}
function isCoastal(id){return !!coastalKind(id);}

/* ───────────── 2. 소유·운영 구조 데이터 ───────────── */
var KR_NAVAL={
  jinhae:{name:'해군 진해기지',units:'진해기지사령부 · 해군사관학교 · 잠수함사령부 · 해군교육사령부 · 해군군수사령부'},
  busan:{name:'해군 부산기지',units:'해군작전사령부(신선대 부두) · 부산기지방호전대'},
  busan_yeongdo:{name:'해군 부산기지(영도)',units:'부산항만방어전대 · 해군 영도 계류지'},
  donghae:{name:'해군 동해기지',units:'제1함대사령부 · 제1기지방호전대 · 제1군수전대'},
  pyeongtaek:{name:'해군 평택기지',units:'제2함대사령부 · 제2기지방호전대 · 제2군수전대'},
  incheon:{name:'해군 인천기지',units:'인천해역방어사령부 · 제27고속정전대'},
  jeju:{name:'해군 제주기지',units:'기동함대사령부 · 제주기지전대 · 제93잠수함전대'},
  pohang:{name:'해군 포항기지',units:'해군항공사령부 · 포항항만방어대대'},
  mokpo:{name:'해군 목포기지',units:'제3함대사령부(목포항 용당부두) · 제3기지방호전대'},
  yangyang:{name:'해군 양양기지',units:'제108조기경보전대'},
  ulleung:{name:'해군 울릉기지',units:'제118조기경보전대'},
  baengnyeong:{name:'해군·해병대 백령도 거점',units:'서북도서 방어 거점(백령도)'}
};
function krNavalKey(reg){
  var sido=reg.sidoName||'', g=reg.groupName||'', nm=reg.name||'';
  if(g==='창원시 진해구') return 'jinhae';
  if(sido==='부산광역시'&&g==='남구') return 'busan';
  if(sido==='부산광역시'&&g==='영도구') return 'busan_yeongdo';
  if(g==='동해시') return 'donghae';
  if(g==='평택시'&&nm==='포승읍') return 'pyeongtaek';
  if(sido==='인천광역시'&&g==='제물포구') return 'incheon';
  if(g==='서귀포시'&&nm==='대천동') return 'jeju';
  if(g==='포항시 남구') return 'pohang';
  if(sido==='전라남도'&&(g==='목포시'||(g==='영암군'&&nm==='삼호읍'))) return 'mokpo';
  if(g==='양양군') return 'yangyang';
  if(g==='울릉군') return 'ulleung';
  if(g==='옹진군'&&nm==='백령면') return 'baengnyeong';
  return null;
}
function krPortOp(reg){
  var sido=reg.sidoName||'', g=reg.groupName||'';
  if(sido==='부산광역시') return '부산항만공사(BPA)';
  if(sido==='인천광역시') return '인천항만공사(IPA)';
  if(sido==='울산광역시') return '울산항만공사(UPA)';
  if(g==='여수시'||g==='광양시') return '여수광양항만공사(YGPA)';
  if(sido==='제주특별자치도') return '제주특별자치도(지자체)';
  if(sido==='경기도') return (g==='평택시'||g==='화성시'||g.indexOf('화성시 ')===0)?'평택지방해양수산청':'인천지방해양수산청';
  if(sido==='충청남도') return g==='당진시'?'평택지방해양수산청':'대산지방해양수산청';
  if(sido==='강원특별자치도') return '동해지방해양수산청';
  if(sido==='경상북도') return '포항지방해양수산청';
  if(sido==='경상남도') return '마산지방해양수산청';
  if(sido==='전라남도') return '목포지방해양수산청';
  if(sido==='전북특별자치도') return '군산지방해양수산청';
  return '지방해양수산청';
}
/* 해외 항만 운영 주체(주요 항만) — 없으면 폴백: {국가명} 해양항만부 · {도시명} 항만청 */
var WORLD_PORT={
  'us-15':'Port of San Francisco (샌프란시스코 항만청)','us-02':'Port Authority of New York and New Jersey (뉴욕·뉴저지 항만공사)','us-04':'Port Houston (휴스턴 항만청)','us-07':'Port of San Diego (샌디에고 항만청)','us-11':'JAXPORT (잭슨빌 항만청)',
  'jp-01':'도쿄도 항만국(東京都港湾局)','jp-02':'요코하마시 항만국(横浜市港湾局)','jp-03':'오사카시 항만국(大阪港湾局)','jp-04':'나고야항 관리조합(名古屋港管理組合)','jp-05':'홋카이도 항만(이시카리항)','jp-06':'후쿠오카시 항만국(福岡市港湾局)','jp-07':'가와사키시 항만국(川崎市港湾局)','jp-08':'고베시 항만국(神戸市港湾局)','jp-11':'히로시마현 항만과(広島県)','jp-12':'미야기현 센다이염가항(仙台塩釜港)','jp-13':'지바현 항만과(千葉県)','jp-14':'기타큐슈항(北九州港)','jp-15':'사카이시 항만(堺泉北港)',
  'cn-03':'상하이국제항무그룹(SIPG)','cn-05':'광저우항무그룹(广州港集团)','cn-06':'선전항 그룹(深圳港集团)','cn-07':'톈진항 그룹(天津港集团)',
  'gb-01':'Port of London Authority (런던 항만청)','gb-03':'Peel Ports Clydeport (글래스고 항만)','gb-06':'Peel Ports Group (리버풀·머지 항만)','gb-07':'Forth Ports (포스 항만공사)','gb-08':'Bristol Port Company (브리스톨 항만회사)','gb-09':'Associated British Ports (카디프 항만)','gb-12':'Belfast Harbour (벨파스트 항만공사)','gb-13':'Port of Tyne (타인 항만청)',
  'fr-02':'Grand Port Maritime de Marseille (마르세유 대항만공사)','fr-12':'HAROPA PORT (루아브르·루앙·파리 항만공사)',
  'nl-01':'Port of Amsterdam (암스테르담 항만공사)','nl-02':'Port of Rotterdam Authority (로테르담 항만공사)',
  'de-02':'Hamburg Port Authority (함부르크 항만공사)','de-10':'bremenports (브레멘 항만공사)',
  'sg-01':'PSA Singapore · 싱가포르 해양항만청(MPA)',
  'au-02':'Port Authority of New South Wales (NSW 항만공사)','au-03':'Port of Melbourne (멜버른 항만공사)','au-04':'Port of Brisbane (브리즈번 항만공사)','au-05':'Fremantle Ports (프리맨틀 항만공사)','au-06':'Flinders Ports (플린더스 항만)','au-10':'TasPorts (태즈메이니아 항만공사)','au-12':'Port of Townsville (타운즈빌 항만공사)','au-13':'Port of Newcastle (뉴캐슬 항만공사)','au-14':'Ports North (포트 노스)','au-15':'Darwin Port (다윈 항만공사)',
  'ca-08':'Vancouver Fraser Port Authority (밴쿠버 프레이저 항만청)',
  'es-02':'Autoridad Portuaria de Barcelona (바르셀로나 항만청)','es-04':'Autoridad Portuaria de Málaga (말라가 항만청)','es-05':'Autoritat Portuària de Balears (발레아레스 항만청)','es-06':'Autoridad Portuaria de Alicante (알리칸테 항만청)','es-07':'Autoridad Portuaria de Las Palmas (라스팔마스 항만청)',
  'it-03':'Autorità di Sistema Portuale del Mar Tirreno Centrale (나폴리 항만청)','it-05':'Autorità Portuale della Sicilia Occidentale (팔레르모)','it-06':'Autorità di Sistema Portuale del Mar Ligure Occidentale (제노바 항만청)','it-08':'Autorità Portuale della Sicilia Orientale (카타니아)','it-10':'Autorità di Sistema Portuale del Mare Adriatico Settentrionale (베네치아 항만청)','it-15':'Autorità Portuale di Trieste (트리에스테 항만청)',
  'ru-02':'상트페테르부르크 항만공사(빅포트)','in-03':'Mumbai Port Authority (뭄바이 항만청)','in-07':'Chennai Port Authority (첸나이 항만청)','in-10':'Gujarat Maritime Board (구자라트 해양위원회)','in-12':'Syama Prasad Mookerjee Port Authority (콜카타 항만청)',
  'br-03':'PortosRio (리우데자네이루 항만공사)','br-04':'CODEBA (바이아 항만공사)','br-08':'Portos de Pernambuco (페르남부쿠 항만공사)','br-12':'Companhia Docas do Pará (파라 항만공사)','br-15':'EMAP (마라냥 항만공사)',
  'ae-01':'AD Ports Group (아부다비 항만그룹)','ae-02':'DP World · Dubai Maritime City Authority (두바이)','ae-03':'Sharjah Ports Authority (샤르자 항만청)','ae-06':'RAK Ports (라스알카이마 항만공사)',
  'za-03':'Transnet National Ports Authority (케이프타운 항)','za-05':'Transnet National Ports Authority (더반 항)'
};
/* 해외 해군 기지 도시(실제 기지가 있는 도시만) */
var WORLD_NAVAL={
  'us-07':'해군 샌디에고 기지 (Naval Base San Diego)','us-11':'해군 잭슨빌 기지 (NAS Jacksonville · Naval Station Mayport)',
  'jp-01':'방위성 본부(이치가야) · 해상자위대 간부학교','jp-02':'해상자위대 요코스카 기지(가나가와현 요코스카)','jp-11':'해상자위대 구레 기지(히로시마현 구레)',
  'cn-03':'해군 동해함대 상하이 수경구(상하이 기지)',
  'gb-01':'Royal Navy 해군본부(화이트홀)','gb-03':'HMNB Clyde(패슬레인) — 잠수함 기지','gb-07':'HMNB 로사이스(포스만) — 해군 조선소·기지',
  'fr-02':'지중해 함대 툴롱 기지(마르세유 권역)','it-03':'나폴리 해군기지(스타비아)','es-07':'라스팔마스 해군기지(아르세날)',
  'ru-02':'발트함대 크론시타트 기지','in-03':'서부해군사령부 뭄바이 해군기지',
  'br-03':'리우데자네이루 해군기지(1해군지구)','br-04':'사우바도르 해군기지(2해군지구)',
  'au-02':'HMAS 쿠타불(시드니 가든아일랜드)','au-05':'HMAS 스털링(가든섬) — 잠수함·서부함대','au-14':'HMAS 케언스','au-15':'HMAS 쿠나와라(다윈)',
  'ca-08':'CFB 에스콰이멀(빅토리아·밴쿠버 권역)','sg-01':'싱가포르 해군 기지(참기·셈바왕)',
  'tr-02':'이스탄불 해군기지(남부해역사령부)','za-03':'케이프타운 해군기지(SAS 유니콘)','za-05':'더반 해군기지(SAS 올리반트)',
  'vn-06':'하이퐁 해군기지','id-02':'수라바야 해군기지(동부함대)','pk-02':'카라치 해군기지(PNS 바하두르)','eg-02':'알렉산드리아 해군기지','il-03':'하이파 해군기지','gr-04':'살라미스 해군기지(피레아스)',
  'no-02':'베르겐 해군기지(하콘스베른)','pl-06':'그단스크 해군기지(그디니아)','ua-03':'오데사 해군기지','ro-04':'콘스탄차 해군기지',
  'cl-05':'비냐델마르 해군기지','pe-05':'카야오 해군기지','co-05':'카르타헤나 해군기지','ar-01':'푸에르토 벨그라노 해군기지','mx-02':'베라크루스 해군기지','ng-02':'라고스 해군기지(아파파)','ke-02':'몸바사 해군기지',
  'kp-03':'조선인민군 해군 청진 기지','kp-05':'조선인민군 해군 서해함대 남포 기지','kp-06':'조선인민군 해군 동해함대 원산 기지',
  'sa-02':'지다 해군기지(서부함대)','uy-01':'몬테비데오 해군기지','ph-01':'마닐라 해군기지','th-01':'사타힙 해군기지(방콕 권역)'
};
/* 주요국 해군 명칭 [소유, 운영] — 없으면 폴백: {국가명} 정부 / {국가명} 해군 */
var COUNTRY_NAVY={
  us:['U.S. Department of Defense','U.S. Navy'],jp:['防衛省(일본 방위성)','海上自衛隊(JMSDF)'],cn:['중화인민공화국 국방부','중국인민해방군 해군(PLAN)'],
  gb:['UK Ministry of Defence','Royal Navy'],fr:['Ministère des Armées','Marine nationale'],de:['독일 연방국방부(BMVg)','도이체 마리네(Deutsche Marine)'],
  it:['이탈리아 국방부','이탈리아 해군(Marina Militare)'],es:['스페인 국방부','스페인 해군(Armada Española)'],nl:['네덜란드 국방부','네덜란드 왕립해군'],
  au:['호주 국방부(Department of Defence)','호주 왕립해군(RAN)'],ca:['캐나다 국방부(Department of National Defence)','캐나다 왕립해군(RCN)'],in:['인도 국방부','인도 해군(Indian Navy)'],
  br:['브라질 국방부','브라질 해군(Marinha do Brasil)'],sg:['싱가포르 국방부(MINDEF)','싱가포르 해군(RSN)'],ae:['아랍에미리트 국방부','UAE 해군'],
  ru:['러시아 연방 국방부','러시아 해군'],tr:['튀르키예 국방부','튀르키예 해군'],vn:['베트남 국방부','베트남 인민해군'],ph:['필리핀 국방부','필리핀 해군'],th:['태국 국방부','태국 왕립해군'],
  id:['인도네시아 국방부','인도네시아 해군(TNI-AL)'],my:['말레이시아 국방부','말레이시아 왕립해군'],pk:['파키스탄 국방부','파키스탄 해군'],eg:['이집트 국방부','이집트 해군'],il:['이스라엘 국방부','이스라엘 해군'],
  gr:['그리스 국방부','그리스 해군'],no:['노르웨이 국방부','노르웨이 왕립해군'],se:['스웨덴 국방부','스웨덴 해군'],dk:['덴마크 국방부','덴마크 왕립해군'],fi:['핀란드 국방부','핀란드 해군'],
  pl:['폴란드 국방부','폴란드 해군'],ua:['우크라이나 국방부','우크라이나 해군'],ro:['루마니아 국방부','루마니아 해군'],cl:['칠레 국방부','칠레 해군'],pe:['페루 국방부','페루 해군'],
  co:['콜롬비아 국방부','콜롬비아 해군'],ar:['아르헨티나 국방부','아르헨티나 해군'],mx:['멕시코 국방부','멕시코 해군(SEMAR)'],ng:['나이지리아 국방부','나이지리아 해군'],ke:['케냐 국방부','케냐 해군'],
  za:['남아프리카공화국 국방부','남아프리카 해군(SANDF)'],lk:['스리랑카 국방부','스리랑카 해군'],bd:['방글라데시 국방부','방글라데시 해군'],mm:['미얀마 국방부','미얀마 해군'],
  kp:['조선민주주의인민공화국 국방성','조선인민군 해군'],sa:['사우디아라비아 국방부','사우디 왕립해군'],om:['오만 국방부','오만 왕립해군'],kw:['쿠웨이트 국방부','쿠웨이트 해군'],
  qa:['카타르 국방부','카타르 해군'],bh:['바레인 국방부','바레인 왕립해군'],uy:['우루과이 국방부','우루과이 해군'],ve:['베네수엘라 국방부','베네수엘라 해군']
};
/* 해군·상비군이 없는 나라 — naval_base 미노출(항구 터미널은 노출) */
var NO_NAVY={is:1,cr:1,pa:1,nr:1,tv:1,pw:1,fm:1,mh:1,ki:1,ws:1,dm:1,gd:1,lc:1,vc:1,sb:1,vu:1,mv:1,mu:1,sc:1,st:1,km:1,cv:1};

/* ───────────── 3. 건물 정의 ───────────── */
var BLD={
  port_terminal:{id:'port_terminal',icon:'⚓',name:'항구 터미널',full:'항구 터미널 · 부두'},
  naval_base:{id:'naval_base',icon:'🚢',name:'해군 기지',full:'해군 기지'}
};
function navalBaseOf(reg){
  if(!reg) return null;
  if((reg.countryId||'kr')==='kr'){
    var k=krNavalKey(reg); if(!k) return null;
    var d=KR_NAVAL[k];
    return {id:'naval_base',name:d.name,units:d.units,owner:'대한민국 정부(국방부)',op:'대한민국 해군',intl:false,country:'대한민국'};
  }
  var nm=WORLD_NAVAL[reg.id]; if(!nm) return null;
  if(NO_NAVY[reg.countryId]) return null;
  var ctry=(W.COUNTRY_MAP&&W.COUNTRY_MAP[reg.countryId])||{name:reg.countryId||''};
  var cn=COUNTRY_NAVY[reg.countryId];
  var cname=ctry.name||reg.countryId||'';
  return {id:'naval_base',name:nm,units:'',owner:(cn?cn[0]:(cname+' 정부')),op:(cn?cn[1]:(cname+' 해군')),intl:true,country:cname};
}
function portInfoOf(reg){
  if((reg.countryId||'kr')==='kr') return {owner:'대한민국 정부(해양수산부)',op:krPortOp(reg),intl:false};
  var ctry=(W.COUNTRY_MAP&&W.COUNTRY_MAP[reg.countryId])||{name:reg.countryId||''};
  var cname=ctry.name||reg.countryId||'';
  var op=WORLD_PORT[reg.id]||(cname+' 해양항만부 · '+String(reg.name||'')+' 항만청');
  return {owner:cname+' 정부',op:op,intl:true};
}
function buildingsAt(rid){
  var reg=W.REGIONS[rid]; if(!reg) return [];
  if(!coastalKind(reg)) return [];
  var out=['port_terminal'];
  if(navalBaseOf(reg)) out.push('naval_base');
  return out;
}

/* ───────────── 4. 유틸 ───────────── */
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function won(n){n=Math.round(+n||0);var a=Math.abs(n);if(a<10000)return n.toLocaleString('ko-KR')+'원';if(a<1e8)return Math.round(n/1e4).toLocaleString('ko-KR')+'만원';if(a<1e12)return (Math.round(n/1e8*10)/10).toLocaleString('ko-KR')+'억원';return (Math.round(n/1e12*10)/10).toLocaleString('ko-KR')+'조원';}
function appObj(){return root.RW_APP||null;}
function curState(){var a=appObj();return (a&&a.S)?a.S():null;}
function pad2(n){return n<10?'0'+n:''+n;}

var CRANE_ID='port_crane';
var CRANE_DEF={id:CRANE_ID,name:'항만 크레인 하역',minAge:18,hourly:18500,kcalPerHour:480,stats:{martial:0.04,health:0.02},desc:'부두 크레인·야드 하역 — 고소득 · 체력 소모 큼'};
function ensureCraneDef(){
  try{ if(L.PARTTIME_MAP && !L.PARTTIME_MAP[CRANE_ID]) L.PARTTIME_MAP[CRANE_ID]=CRANE_DEF; }catch(e){}
  return CRANE_DEF;
}
ensureCraneDef();

/* ───────────── 5. 여객선·국제선 출항 목록 ───────────── */
var _ferryCache=null;
function ferryDests(s,fromId,limit){
  var from=W.REGIONS[fromId]; if(!from||from.lat==null) return [];
  var ck=fromId+'@'+Math.floor((s.clock||0)/60);
  if(_ferryCache&&_ferryCache.k===ck) return _ferryCache.list;
  var RL=W.REGION_LIST, cand=[];
  for(var i=0;i<RL.length;i++){
    var r=RL[i]; if(r.id===fromId||r.aliasOnly||r.lat==null||r.lng==null) continue;
    if(!coastalKind(r)) continue;
    var rk=null; try{rk=SIM.travelRouteKind?SIM.travelRouteKind(from,r):null;}catch(eRk){rk=null;}
    if(rk!=='sea'&&rk!=='intl') continue;
    var d=W.distMeters(from.lat,from.lng,r.lat,r.lng)/1000;
    if(d<0.3||d>6000) continue;
    cand.push({r:r,d:d});
  }
  cand.sort(function(a,b){return a.d-b.d;});
  var out=[], tried=0;
  for(var k=0;k<cand.length&&tried<16&&out.length<limit;k++){
    var rr=cand[k].r; tried++;
    var res=null; try{res=SIM.travelOptionsFor(s,rr.id);}catch(e){res=null;}
    if(!res||!res.ok||!res.options) continue;
    var opt=null, avail=null;
    for(var j=0;j<res.options.length;j++){var o=res.options[j]; if(o.id!=='ferry') continue; if(!opt) opt=o; if(o.available){avail=o;break;} }
    if(!opt) continue;
    var use=avail||opt;
    out.push({id:rr.id,name:rr.name,full:rr.fullName||rr.name,icon:use.icon||'⛴️',dur:use.durationText||'',cost:use.costText||'',available:!!avail,reason:(avail?'':(use.reason||''))});
  }
  _ferryCache={k:ck,list:out};
  return out;
}

/* ───────────── 6. 카드 HTML ───────────── */
function chipsHtml(s, cur){
  var list=buildingsAt(s.player.regionId);
  if(!list.length) return '';
  var b=BLD;
  return '<div class="chip-row" id="coast-bldg-chips">'+list.map(function(id){
    return '<button type="button" class="chip'+(cur===id?' on':'')+'" data-a="coastAct" data-kind="sel" data-arg="'+id+'" aria-pressed="'+(cur===id?'true':'false')+'">'+b[id].icon+' '+esc(b[id].name)+'</button>';
  }).join('')+'</div>';
}
function portDetailHtml(s){
  var p=s.player, rid=p.regionId, reg=W.REGIONS[rid]||{};
  var pi=portInfoOf(reg), kind=coastalKind(reg);
  var kindText=kind==='island'?'섬·도서':(kind==='port'?'항구도시':'해안지역');
  var h='';
  h+='<div class="kv"><span class="k">소유</span><span class="v">'+esc(pi.owner)+'</span></div>';
  h+='<div class="kv"><span class="k">관리·운영</span><span class="v">'+esc(pi.op)+'</span></div>';
  h+='<div class="kv"><span class="k">여객·하역 터미널</span><span class="v">민간 해운·물류기업 위탁·임대 운영<small class="muted"> ('+esc(pi.op)+' 계약)</small></span></div>';
  /* [B240-INT] 하역·물류 운영사는 전 건물 소유주 모듈(RW_BLDG_OWNERS)이 배정한 실제 기업 — 소유·관리 명칭은 이 모듈(portInfoOf)과 동일 문자열을 공유한다. */
  var _boP=null; try{ _boP=(root.RW_BLDG_OWNERS&&root.RW_BLDG_OWNERS.resolve)?root.RW_BLDG_OWNERS.resolve(s,rid,'port_terminal'):null; }catch(eBoP){ _boP=null; }
  if(_boP&&_boP.op&&_boP.op.name){
    var _opTxt=_boP.op.name+((_boP.op.ceo&&_boP.op.ceo.name)?' (대표 '+_boP.op.ceo.name+(_boP.op.listedText?' · '+_boP.op.listedText:'')+')':'');
    h+='<div class="kv"><span class="k">운영사(하역·물류)</span><span class="v">'+esc(_opTxt)+'</span></div>';
    h+='<div class="btn-grid"><button type="button" class="btn col" data-a="bldgOwnOpen" data-rid="'+esc(rid)+'" data-pid="port_terminal">🏢 건물주·운영사 정보<small>소유·관리·운영사 상세</small></button></div>';
  }
  h+='<div class="kv"><span class="k">입지</span><span class="v">'+esc(reg.fullName||reg.name||'')+' · '+kindText+'</span></div>';

  /* ⛴️ 여객선 · 국제선 출항 */
  h+='<div class="grp-title">⛴️ 여객선 · 국제선 출항</div>';
  var deps=ferryDests(s,rid,5);
  if(!deps.length) h+='<div class="muted">이 항구에서 바로 뱃길로 닿는 항로가 없습니다.</div>';
  else h+='<div class="btn-grid">'+deps.map(function(x){
    return '<button type="button" class="btn col" data-a="coastAct" data-kind="depart" data-arg="'+esc(x.id)+'">'+x.icon+' '+esc(x.name)+'<small>'+esc(x.dur)+' · '+esc(x.cost)+(x.available?'':' · '+esc(x.reason||'이용 불가'))+'</small></button>';
  }).join('')+'</div>';

  /* 🏗️ 항만 크레인 하역 */
  var pt=ensureCraneDef(); var age=(SIM.ageOf?SIM.ageOf(s):99); var jailed=(p.prisonUntil||0)>s.clock;
  var dis=(age<pt.minAge||jailed);
  h+='<div class="grp-title">🏗️ 항만 크레인 하역 (부두 일용직)</div>';
  h+='<div class="note">4시간 하역 — 시급 '+won(pt.hourly)+' · 체력(활력) 소모 큼 · 3.3% 원천징수 · 작업 완료 시 임금 자동 입금</div>';
  h+='<div class="btn-grid"><button type="button" class="btn col" data-a="coastAct" data-kind="crane"'+(dis?' disabled':'')+'>🏗️ 크레인 하역 4시간<small>'+(jailed?'수감 중 이용 불가':(age<pt.minAge?'만 '+pt.minAge+'세 이상':('예상 '+won(pt.hourly*4)+' · '+pt.desc)))+'</small></button></div>';

  /* 🎣 어업 · 조업 */
  h+='<div class="grp-title">🎣 어업 · 조업</div>';
  var f=(s.x3&&s.x3.farm)||null; var lic=(f&&f.lic&&f.lic.sea)||null;
  var fishOk=false; try{fishOk=!!(SIM.farmIsCoastal&&SIM.farmIsCoastal(s,rid));}catch(eF){fishOk=false;}
  h+='<div class="kv"><span class="k">어업허가</span><span class="v">'+(lic?(lic==='offshore'?'근해 어업허가':'연안 어업허가'):'없음')+'</span></div>';
  h+='<div class="btn-grid">'+((lic!=='coastal'&&lic!=='offshore')?('<button type="button" class="btn col" data-a="farmAct" data-kind="license" data-arg="coastal"'+(fishOk?'':' disabled')+'>🎣 연안 어업허가<small>'+(fishOk?'무료 · 해안 거주':'해안 지역만 신청 가능')+'</small></button>'):'')+'<button type="button" class="btn col" data-a="coastAct" data-kind="goto" data-arg="farm">🐟 어업·양식 화면<small>어선·어구·면허 관리</small></button></div>';

  /* 📦 수출입 물류 */
  var sea=(s.x3&&s.x3.sea)||{};
  var bdi=Math.round(+sea.bdi||1000), scfi=Math.round(+sea.scfi||1000), bdti=Math.round(+sea.bdti||1000);
  var ptOn=(+sea.portTermUntil||0)>s.clock;
  h+='<div class="grp-title">📦 수출입 물류 · 항만</div>';
  h+='<div class="kv"><span class="k">해운 운임 지수</span><span class="v">BDI '+bdi.toLocaleString('ko-KR')+' · SCFI '+scfi.toLocaleString('ko-KR')+' · BDTI '+bdti.toLocaleString('ko-KR')+'</span></div>';
  h+='<div class="kv"><span class="k">컨테이너 터미널 운영권</span><span class="v">'+(ptOn?esc(sea.portTermName||'터미널 운영권')+' · D-'+Math.max(1,Math.ceil((sea.portTermUntil-s.clock)/DAY_MIN)):'없음')+'</span></div>';
  h+='<div class="btn-grid"><button type="button" class="btn col" data-a="coastAct" data-kind="goto" data-arg="sea">🚢 해운·항만 화면<small>선박·운임·터미널 운영권 입찰</small></button></div>';

  /* 🛥️ 요트 · 선박 계류 */
  var ys=(sea.yachts||[]).filter(function(y){return y&&y.owner!=='lease';});
  var shr=(sea.ships||[]).length;
  h+='<div class="grp-title">🛥️ 요트 · 선박 보유 · 계류</div>';
  if(!ys.length) h+='<div class="muted">보유 요트·보트 없음'+(shr?' · 해운 선박 '+shr+'척 운용 중':'')+'</div>';
  else h+='<div class="btn-grid">'+ys.map(function(y){
    var cur=(y.slipRegionId===rid);
    var slipTxt=y.slipRegionId?('계류: '+(((W.REGIONS[y.slipRegionId]||{}).name)||y.slipRegionId)):'미계류';
    return '<button type="button" class="btn col" data-a="x3sea" data-kind="yachtSlip" data-arg="'+esc(y.uid)+'" data-arg2="'+esc(rid)+'"'+(cur?' disabled':'')+'>🛥️ '+esc(y.name||y.cls)+'<small>'+esc(slipTxt)+(cur?' · 이 항구 계류 중':' → 이 항구 공용 계류장 배정')+'</small></button>';
  }).join('')+'</div>'+(shr?'<div class="muted">해운 선박 '+shr+'척 운용 중</div>':'');
  return h;
}
function navalDetailHtml(s, nb){
  var p=s.player;
  var h='';
  h+='<div class="kv"><span class="k">소유</span><span class="v">'+esc(nb.owner)+'</span></div>';
  h+='<div class="kv"><span class="k">운영</span><span class="v">'+esc(nb.op)+'</span></div>';
  h+='<div class="kv"><span class="k">기지</span><span class="v">'+esc(nb.name)+'</span></div>';
  if(nb.units) h+='<div class="kv"><span class="k">주둔 부대</span><span class="v">'+esc(nb.units)+'</span></div>';
  var st=null; try{st=SIM.navalStatus?SIM.navalStatus(s):null;}catch(eN){st=null;}
  var navy=!!(st&&st.navy);
  if(nb.intl){
    h+='<div class="note">'+esc(nb.country)+' 해군 거점 — 해외 기지는 대한민국 해군 신분(군종 해군·해군사관학교)으로만 작전·훈련이 연동됩니다.</div>';
  }
  if(navy){
    h+='<div class="kv"><span class="k">내 해군 신분</span><span class="v">해군 · '+esc(st.rankName||('계급 '+st.rankIdx))+' · '+esc(st.billetName||'-')+'</span></div>';
    h+='<div class="kv"><span class="k">함정 · 작전</span><span class="v">현역 '+(st.activeShips||0)+'척 · 건조 '+(st.building||0)+' · 진행 작전 '+(st.ops||0)+' · 경력 '+Math.round(st.score||0)+'점</span></div>';
  }else{
    h+='<div class="note">현재 해군 신분이 아닙니다 — 장교는 해군사관학교·장교 임관 루트(학군·학사·간부사관·전문사관), 부사관·병은 군인 지원(군종 「해군」)으로 시작합니다.</div>';
  }
  h+='<div class="grp-title">⚓ 해군 복무·보직</div>';
  h+='<div class="btn-grid">';
  h+='<button type="button" class="btn col" data-a="navalAct" data-kind="duty"'+(navy?'':' disabled')+'>⚓ 보직 일일 임무<small>'+(navy?'하루 1회 · 실적·해군 경력↑':'해군 신분 필요')+'</small></button>';
  var ready=null; try{ready=SIM.navalOpReady?SIM.navalOpReady(s,'patrol'):null;}catch(eO){ready=null;}
  var opOk=!!(ready&&ready.ok);
  h+='<button type="button" class="btn col" data-a="navalAct" data-kind="op" data-arg="patrol" data-arg3="'+esc(p.regionId)+'"'+(opOk?'':' disabled')+'>🚨 해상 경비 작전<small>'+(opOk?'초계 작전 개시 · 국방예산·함정 필요':esc((ready&&ready.why)||'해군 신분 필요'))+'</small></button>';
  h+='</div>';
  h+='<div class="grp-title">🎓 임관 루트 · 승조 훈련</div>';
  h+='<div class="btn-grid">';
  h+='<button type="button" class="btn col" data-a="coastAct" data-kind="goto" data-arg="naval">🚢 해군 화면<small>함정 건조·작전·함대 지휘</small></button>';
  h+='<button type="button" class="btn col" data-a="coastAct" data-kind="goto" data-arg="academy">🎓 해군사관학교 진학 루트<small>사관학교·장교 임관(학군·학사·간부사관·전문사관)</small></button>';
  h+='<button type="button" class="btn col" data-a="coastAct" data-kind="goto" data-arg="job">🛡️ 부사관·군인 지원<small>군종 「해군」 선택 · 부사관 지원</small></button>';
  h+='</div>';
  return h;
}
function buildingDetailHtml(s, id){
  var p=s.player, rid=p.regionId, reg=W.REGIONS[rid]||{};
  if(!coastalKind(reg)) return '';
  if(id==='port_terminal') return portDetailHtml(s);
  if(id==='naval_base'){var nb=navalBaseOf(reg);return nb?navalDetailHtml(s,nb):'';}
  return '';
}
function curSel(s){
  var a=appObj(); var UI=a&&a.UI;
  var list=buildingsAt(s.player.regionId); if(!list.length) return null;
  if(UI&&UI.coastSel&&list.indexOf(UI.coastSel)>=0) return UI.coastSel;
  return list[0];
}
/* 지도(구역) 탭 하단 카드 */
function uiHtml(s){
  if(!s||!s.player) return '';
  var reg=W.REGIONS[s.player.regionId]; if(!reg) return '';
  var list=buildingsAt(s.player.regionId); if(!list.length) return '';
  var sel=curSel(s);
  var nb=navalBaseOf(reg);
  var sub=reg.fullName||reg.name||'';
  if(nb) sub+=' · '+nb.name;
  else if(list.indexOf('naval_base')<0) sub+=' · 해안 기능 건물';
  var h='<div class="card" id="coast-bldg-card">';
  h+='<h3>⚓ 해안 기능 건물</h3>';
  h+='<p class="sub">바다에 접한 해안·섬·항구 지역에만 있는 기능 건물입니다 — '+esc(sub)+'</p>';
  h+=chipsHtml(s,sel);
  h+='<div id="coast-bldg-detail" data-bldg="'+esc(sel||'')+'">'+buildingDetailHtml(s,sel)+'</div>';
  h+='</div>';
  return h;
}
/* 오픈월드 '동네 장소' 칩 */
function placeChipsHtml(s){
  if(!s||!s.player) return '';
  var list=buildingsAt(s.player.regionId); if(!list.length) return '';
  return list.map(function(id){return '<button type="button" class="chip sm" data-a="coastAct" data-kind="place" data-arg="'+id+'">'+BLD[id].icon+' '+esc(BLD[id].name)+'</button>';}).join('');
}
/* 오픈월드 장소 카드(placeCardHtml) */
function placeCardHtml(s,placeId){
  if(placeId!=='port_terminal'&&placeId!=='naval_base') return null;
  if(!s||!s.player) return null;
  var rid=s.player.regionId; if(!coastalKind(rid)) return null;
  if(placeId==='naval_base'&&!navalBaseOf(W.REGIONS[rid])) return null;
  var b=BLD[placeId], reg=W.REGIONS[rid]||{};
  var h='<div class="ow-card" id="ow-place-card" data-bldg="'+placeId+'">';
  h+='<div class="ow-card-head"><div class="l" style="min-width:0"><div class="ow-card-t">'+b.icon+' '+esc(b.full)+'</div><div class="ow-card-s">'+esc(reg.fullName||reg.name||'')+'</div></div><button type="button" class="x-btn ow-x" data-a="owCloseCard" aria-label="닫기">✕</button></div>';
  h+='<div id="coast-bldg-detail" data-bldg="'+placeId+'">'+buildingDetailHtml(s,placeId)+'</div>';
  h+='</div>';
  return h;
}

/* ───────────── 7. 액션 ───────────── */
function goto(kind){
  var a=appObj(); if(!a) return {ok:false,msg:'앱 준비 중'};
  var UI=a.UI;
  var map={farm:['biz','farm'],sea:['biz','x3sea'],naval:['career','naval'],academy:['career','edu'],job:['career','job']};
  var t=map[kind]; if(!t) return {ok:false,msg:'이동 대상 없음'};
  try{UI.owPlace=null;UI.owManage=false;UI.owTasks=false;}catch(e0){}
  UI.hudOpen=false;
  UI.tab=t[0]; UI.sub[t[0]]=t[1]; UI.dirty=true;
  try{a.renderScreen();a.updateHUD();}catch(e1){}
  return {render:false};
}
function act(a,el){
  var d=(el&&el.dataset)||{};
  var kind=String(d.kind||''), arg=String(d.arg||'');
  var app=appObj(); var s=(app&&app.S)?app.S():null; var p=s&&s.player;
  if(!s||!p) return {ok:false,msg:'상태 없음'};
  var UI=app.UI;
  if(kind==='sel'){UI.coastSel=(UI.coastSel===arg)?null:arg;UI.dirty=true;return {render:true};}
  if(kind==='place'){
    var lb=buildingsAt(p.regionId); if(lb.indexOf(arg)<0) return {ok:false,msg:'이 동네에 없는 건물입니다'};
    UI.owManage=false;UI.owNote=null;UI.owSearch=false;UI.owTasks=false;UI.owPlace=arg;UI.dirty=true;
    return {render:true};
  }
  if(kind==='depart'){
    if(!W.REGIONS[arg]) return {ok:false,msg:'목적지를 찾을 수 없습니다'};
    if(arg===p.regionId) return {ok:false,msg:'이미 현재 구역입니다'};
    try{app.openModal({type:'travelMode',destId:arg});}catch(e1){return {ok:false,msg:'출항 창을 열 수 없습니다'};}
    return {render:false};
  }
  if(kind==='crane'){
    ensureCraneDef();
    var reg=W.REGIONS[p.regionId];
    if(!coastalKind(reg)) return {ok:false,msg:'항구 터미널은 해안 지역에만 있습니다'};
    var r=null; try{r=(SIM.actions&&SIM.actions.workParttime)?SIM.actions.workParttime(CRANE_ID,4):SIM.workParttime(CRANE_ID,4);}catch(e2){return {ok:false,msg:'하역 작업 오류: '+((e2&&e2.message)||e2)};}
    if(r&&r.ok===false) return {ok:false,msg:r.msg||'하역 작업을 시작할 수 없습니다'};
    return {msg:'🏗️ 항만 크레인 하역 4시간 완료 — 임금 입금',render:true};
  }
  if(kind==='goto') return goto(arg);
  return {ok:false,msg:'알 수 없는 동작입니다'};
}

/* ───────────── 8. 2배 맵(4800×3600) 좌표 규칙 ─────────────
 * 타운(오픈월드 RPG) 기본 월드 = 2400×1800, 2배 맵 = 4800×3600 (모든 블록·문 좌표 ×2).
 * 새 건물은 1배 격자(열 x0 0/424/864/1264/1688/2088, 행 y0 0/344/664/944/1288/1568, w≈336 h≈256)의 빈 칸에
 * rect=[x0,y0,x1,y1] 로 두고, 2배 좌표는 [x0*2,y0*2,x1*2,y1*2]. 문(door)은 남향이면 (cx*2, y1*2+18).
 */
var MAP2X={
  scale:2, base:[2400,1800], size:[4800,3600],
  slots:{
    port_terminal:{block:'AJ', rect:[2528,0,3200,512], dir:'S', base1x:[1264,0,1600,256]},
    naval_base:{block:'AK', rect:[1728,0,2352,512], dir:'S', base1x:[864,0,1176,256]}
  },
  door:function(id){var sl=MAP2X.slots[id];if(!sl)return null;var r=sl.rect;var cx=(r[0]+r[2])/2;return {x:cx,y:sl.dir==='N'?r[1]-18:r[3]+18};}
};

/* ───────────── 9. 공개 API ───────────── */
var API={
  version:'b239-coastal-1',
  isCoastal:isCoastal, coastalKind:coastalKind, buildingsAt:buildingsAt, navalBaseOf:navalBaseOf, portInfoOf:portInfoOf,
  uiHtml:uiHtml, placeChipsHtml:placeChipsHtml, placeCardHtml:placeCardHtml, act:act, ferryDests:ferryDests,
  MAP2X:MAP2X, BLD:BLD, CRANE_DEF:CRANE_DEF
};
root.RW_COASTAL=API;
})(typeof window!=='undefined'?window:globalThis);
