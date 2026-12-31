/* ===== [B239-DRY] engine-bldg-owners.js — 전 건물 소유주·운영사 귀속 모듈 (주인 없는 건물 0동) =====
 * - 리얼월드 전 지역(한국 3,560 + 전 세계)의 모든 맵 건물(placeId)에 결정적 해시로 건물주(소유)와 운영사(임차·운영)를 즉시 계산 배정.
 * - 세이브 용량 폭증 0: 기본 배정은 (지역ID+건물ID) 해시로 즉시 계산 → 저장 안 함. 변한 것(회사 분점·상장·적자·부도, 플레이어 매입)만 s.bldgOwners 경량 delta.
 * - 기존 살아 있는 기업 시스템 재사용: SIM.companyIndex()/SIM.companyOf() 실제 기업(상장·폐업·인수 상태), L.FIN_INSTITUTIONS, SIM.civicOfficeFor.
 * - 월 1회 경량 틱: SIM.dailyBus 등록 → 매월 회사 몇 곳만 순환 시뮬레이션(분점 확장·상장·적자→부도→새 운영사 입점).
 * - UI: 문 앞 칩·건물 카드·실내 상단에 `소유: ○○ (대표 △△ · 비상장/상장 · 분점 n개) · 운영: ○○` + 누르면 회사 상세/매입·인수 제안/임대 문의 모달.
 */
(function(root){
'use strict';
var sim=root.RW_SIM, L=root.RW_LIFE, W=root.RW_WORLD;
if(!sim||!L||!W) return;
var VERSION='B239-DRY-1.0.0';
if(sim.bldgOwners&&sim.bldgOwners.__v===VERSION) return;
var DAY=1440;
var TICK_EVERY='dailyBus';

/* ---------- utils ---------- */
function h32(str){var h=2166136261>>>0;str=String(str);for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function h01(str){return (h32(str)%10000)/10000;}
function hs(str,n){return h32(str)%n;}
function pick(str,arr){return arr[h32(str)%arr.length];}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];});}
function won(n){n=Math.round(+n||0);return n.toLocaleString('ko-KR')+'원';}
function wonBig(n){n=Math.round(+n||0);var a=Math.abs(n);if(a>=100000000){var eok=n/100000000;return (Math.abs(eok)>=100?Math.round(eok).toLocaleString('ko-KR'):(Math.round(eok*10)/10))+'억원';}if(a>=10000){return Math.round(n/10000).toLocaleString('ko-KR')+'만원';}return won(n);}

/* ---------- place classification ---------- */
var PLACE_CAT={
 home:'self', gov:'gov', edu:'edu', port_terminal:'port', naval_base:'navy', neighborhood_plaza:'plaza',
 bank:'private', hospital:'private', shop:'private', industrial:'private', clothes_shop:'private', outlet:'private', dept_store:'private',
 furniture_shop:'private', living_hall:'private', lifestyle_store:'private', mart:'private', car_domestic:'private', car_import:'private',
 car_used:'private', car_moto:'private', cafe:'private', realestate:'private', gym:'private', sports_complex:'private'
};
var PLACE_LABEL={home:'내 집',edu:'학교·학원',bank:'은행·증권',hospital:'병원',shop:'편의점·상가',gov:'관공서',industrial:'공단·물류',clothes_shop:'의류 매장',outlet:'아울렛',dept_store:'백화점',furniture_shop:'가구점',living_hall:'리빙관',lifestyle_store:'생활용품점',mart:'대형마트',car_domestic:'국산차 전시장',car_import:'수입차 전시장',car_used:'중고차 매매단지',car_moto:'바이크샵',cafe:'카페',realestate:'부동산',gym:'헬스장',sports_complex:'스포츠센터',neighborhood_plaza:'근린 광장',port_terminal:'항구 터미널',naval_base:'해군 기지'};
/* 해시 순환·검증용 전체 placeId 집합(신규 해안 건물 포함 예약) */
var ALL_PIDS=['edu','bank','hospital','shop','gov','industrial','clothes_shop','outlet','dept_store','furniture_shop','living_hall','lifestyle_store','mart','car_domestic','car_import','car_used','car_moto','cafe','realestate','gym','sports_complex','neighborhood_plaza','port_terminal','naval_base'];
var COMM_PIDS=['dept_store','outlet','mart','shop','clothes_shop','furniture_shop','living_hall','lifestyle_store','cafe','gym','sports_complex','realestate','hospital','bank','car_domestic','car_import','car_used','car_moto','industrial'];

var TRAITS=['공격적 확장주의','현장 우직형','재무 절약형','협상 전문가','브랜드 지향','승부사 기질','안정 추구형','고객 중심'];
var TITLES=['대표이사','대표이사','대표이사','사장','CEO'];

/* ---------- KR 생성 기업 풀(실제 시뮬 회사로 존재하지 않는 업종 보충) ---------- */
var KR_GEN={
 sports:['한빛스포츠클럽','새솔피트니스','다온스포츠','네오짐','청람레저','가온체육관','미래스포츠','한강레저','온누리스포츠','다솜헬스','태백스포츠','누리피트니스'],
 clinic:['한빛메디컬센터','새솔의료재단','다온메디컬','네오헬스케어','청람병원','가온메디컬','미래의료재단','한강헬스','온누리병원','다솜메디컬'],
 cafe:['카페모아','브루온커피','달빛커피','한잔커피','모닝온'],
 furniture:['목수네가구','한결가구','다온퍼니처'],
 living:['모던하우스온','리빙온','살림집'],
 clothes:['코디네','스타일온','옷장온'],
 edu:['한빛학원','새솔학원','다온교육재단','청람학원','가온교육재단','미래학원','한강교육재단','누리학원']
};

/* ---------- 주요국 실명 기관·항만·교육·군 매핑 (나머지 국가는 결정적 생성 규칙) ---------- */
var MAJ={
 us:{nm:'미국',
  govOwner:function(reg){return /워싱턴/.test(reg.name)?'미국 연방정부':reg.name+'시 정부';},
  govOp:function(reg){return /워싱턴/.test(reg.name)?'워싱턴 D.C. 연방청사':reg.name+' 시청';},
  eduOwner:function(reg){return reg.name+' 교육국(Department of Education)';},
  eduOp:function(reg){return reg.name+' 공립학교·공공도서관';},
  portOwner:'미국 연방정부(교통부 해상운송국 MARAD)',
  portAuth:function(reg){var n=reg.name||'';if(/뉴욕|뉴저지/.test(n))return '포트 오소리티 오브 뉴욕 앤드 뉴저지(PANYNJ)';if(/로스앤젤레스|롱비치/.test(n))return '포트 오브 로스앤젤레스(Port of LA)';if(/시애틀/.test(n))return '포트 오브 시애틀(Port of Seattle)';if(/휴스턴/.test(n))return '포트 오브 휴스턴(Port of Houston)';if(/사바나/.test(n))return '조지아 항만청(GPA)';if(/뉴올리언스/.test(n))return '포트 오브 뉴올리언스';if(/마이애미/.test(n))return '포트마이애미';return n+' 항만청(Port Authority)';},
  navyOwner:'미국 정부(국방부)', navyOp:'미국 해군(US Navy)',
  co:{retail:['Liberty Mart','Hudson Retail Group','American Basket Co.','StarMart USA','Eastline Foods','Pacific Grocers'],
   food:['Liberty Diner Group','Hudson Coffee Co.','StarMart Foods'],auto:['Continental Motors','Summit Auto Group','Apex Mobility','Liberty Drive'],bio:['Lakeview Medical Group','Novacare Clinics','Clearwater Health'],finance:['Manhattan Capital','Liberty Trust','Empire REIT','Northstar Asset Mgmt'],logistics:['Pacific Freight Lines','Liberty Logistics','East Coast Shipping','Heartland Haulers'],sports:['Iron Peak Fitness','Vitality Sports Clubs','Apex Athletics'],realty:['Empire Property Trust','Skyline REIT','Hudson Development'],industrial:['Continental Manufacturing','Liberty Steel Works','Summit Industrial'],furniture:['HomeHaven Furnishings','Maple & Oak Interiors'],clothes:['Threadline Apparel','Nova Fashion Group']},
  people:{sur:['스미스','존슨','윌리엄스','브라운','존스','가르시아','밀러','데이비스','로드리게스','마르티네즈','윌슨','앤더슨','테일러','무어','잭슨','마틴','리','톰슨','화이트','해리스'],giv:['제임스','마이클','로버트','존','데이비드','윌리엄','리처드','토머스','찰스','다니엘','매슈','앤서니','마크','스티븐','앤드루','케빈','브라이언','에밀리','사라','레베카']}},
 jp:{nm:'일본',
  govOwner:function(reg){return reg.name;},
  govOp:function(reg){return reg.name+'청';},
  eduOwner:function(reg){return reg.name+' 교육위원회';},
  eduOp:function(reg){return reg.name+' 공립학교·도서관';},
  portOwner:'일본 정부(국토교통성)',
  portAuth:function(reg){var n=reg.name||'';if(/도쿄/.test(n))return '도쿄도 항만국(東京都港湾局)';if(/오사카/.test(n))return '오사카항만국(大阪港湾局)';if(/요코하마/.test(n))return '요코하마시 항만국';if(/고베/.test(n))return '고베시 항만국';if(/나고야/.test(n))return '나고야항만국';if(/후쿠오카/.test(n))return '후쿠오카시 항만국';if(/히로시마/.test(n))return '히로시마현 항만국';if(/삿포로/.test(n))return '홋카이도 항만국';return n+' 항만국';},
  navyOwner:'일본 정부(방위성)', navyOp:'해상자위대',
  co:{retail:['도쿄백화점그룹','한큐리테일','니혼마트','사쿠라상사'],food:['스시온','도쿄커피','한큐푸드'],auto:['니혼모터스','도요하라자동차','오사카오토'],bio:['사쿠라메디컬','니혼헬스케어','도쿄클리닉'],finance:['도쿄파이낸스','사쿠라신탁','니혼리츠'],logistics:['도쿄물류','한큐해운','니혼로지스'],sports:['도쿄스포츠클럽','사쿠라피트니스'],realty:['니혼부동산','도쿄리츠','사쿠라개발'],industrial:['도쿄중공업','니혼제강','사쿠라정밀'],furniture:['도쿄퍼니처','한큐가구'],clothes:['도쿄어패럴','사쿠라패션']},
  people:{sur:['다나카','사토','스즈키','다카하시','와타나베','이토','야마모토','나카무라','고바야시','가토','요시다','야마다','사사키','야마구치','마쓰모토','이노우에','기무라','하야시','시미즈','모리'],giv:['겐지','히로시','다카시','유키','사쿠라','하루카','야마토','마코토','아키라','유미','다이스케','리사']}},
 cn:{nm:'중국',
  govOwner:function(reg){return reg.name+' 인민정부';},
  govOp:function(reg){return reg.name+' 정부청사';},
  eduOwner:function(reg){return reg.name+' 교육위원회';},
  eduOp:function(reg){return reg.name+' 공립학교·도서관';},
  portOwner:'중화인민공화국 정부(교통운수부)',
  portAuth:function(reg){var n=reg.name||'';if(/상하이/.test(n))return '상하이국제항무그룹(SIPG)';if(/선전/.test(n))return '선전항그룹';if(/광저우/.test(n))return '광저우항그룹';if(/칭다오|청도/.test(n))return '산둥항만그룹';if(/톈진|천진/.test(n))return '톈진항그룹';if(/닝보|영파/.test(n))return '닝보저우산항그룹';return n+' 항만그룹';},
  navyOwner:'중화인민공화국 정부(국방부)', navyOp:'중국 인민해방군 해군',
  co:{retail:['중화백화점','상하이상사','선전리테일','중국마트'],food:['북경커피','중화푸드'],auto:['중화모터스','비야디오토','상하이오토'],bio:['중화메디컬','베이징헬스'],finance:['중화은행','상하이신탁','선전리츠'],logistics:['중화해운','상하이물류','선전로지스'],sports:['중화스포츠','북경피트니스'],realty:['중화부동산','베이징리츠'],industrial:['중화중공업','상하이제강','중화정밀'],furniture:['중화퍼니처'],clothes:['중화어패럴']},
  people:{sur:['왕','리','장','류','천','양','황','자오','주','린','허','궈','마','뤄','딩','량'],giv:['웨이','팡','리','나','레이','하오','제','민','화','쥔','신','위']}},
 gb:{nm:'영국',
  govOwner:function(reg){return /런던/.test(reg.name)?'그레이터런던 당국(GLA)':reg.name+' 시 정부';},
  govOp:function(reg){return reg.name+' 시청';},
  eduOwner:function(reg){return reg.name+' 교육청(Education Authority)';},
  eduOp:function(reg){return reg.name+' 공립학교·도서관';},
  portOwner:'영국 정부(교통부)',
  portAuth:function(reg){var n=reg.name||'';if(/런던/.test(n))return '런던 항만청(Port of London Authority)';if(/사우샘프턴/.test(n))return '사우샘프턴 항만청(ABP)';if(/리버풀/.test(n))return '리버풀 항만청(Peel Ports)';if(/브리스틀/.test(n))return '브리스틀 항만청';return n+' 항만청(Associated British Ports)';},
  navyOwner:'영국 정부(국방부)', navyOp:'영국 왕립해군(Royal Navy)',
  co:{retail:['Crown Retail Group','Thames Mart','Albion Stores','British Grocers'],food:['Thames Coffee Co.','Crown Foods'],auto:['Albion Motors','Thames Auto Group'],bio:['Royal Health Trust','Thames Medical'],finance:['Thames Capital','Crown REIT','Albion Asset Mgmt'],logistics:['Thames Logistics','Crown Freight'],sports:['Albion Fitness','Crown Sports Clubs'],realty:['Crown Estates','Thames Property Trust'],industrial:['Albion Steel','Thames Manufacturing'],furniture:['Crown Interiors'],clothes:['Albion Apparel']},
  people:{sur:['스미스','존스','테일러','브라운','윌리엄스','윌슨','존슨','데이비스','로빈슨','라이트','톰슨','에번스','워커','화이트','로버츠','그린','홀','우드','클라크','해리스'],giv:['올리버','조지','해리','잭','노아','레오','오스카','아서','에밀리','올리비아','아멜리아','아이비']}},
 fr:{nm:'프랑스',
  govOwner:function(reg){return /파리/.test(reg.name)?'파리시(Ville de Paris)':reg.name+' 시 정부';},
  govOp:function(reg){return reg.name+' 시청(Hôtel de Ville)';},
  eduOwner:function(reg){return '프랑스 국민교육부(Académie de '+reg.name+')';},
  eduOp:function(reg){return reg.name+' 공립학교·도서관';},
  portOwner:'프랑스 정부(생태전환부)',
  portAuth:function(reg){var n=reg.name||'';if(/파리/.test(n))return '파리항만청(HAROPA)';if(/마르세유/.test(n))return '마르세유 대항만청(GPMM)';if(/르아브르|르 하브르/.test(n))return '르아브르 대항만청';if(/낭트/.test(n))return '낭트생나제르 대항만청';return n+' 대항만청(Grand Port Maritime)';},
  navyOwner:'프랑스 정부(군무부)', navyOp:'프랑스 해군(Marine nationale)',
  co:{retail:['Maison Lumière','Groupe Seine','Au Bon Marché Français','Hexagone Retail'],food:['Café de la Seine','Maison Gourmande'],auto:['Seine Motors','Hexagone Auto'],bio:['Clinique Lumière','Santé France'],finance:['Banque de Seine','Seine REIT','Lumière Asset Mgmt'],logistics:['Seine Logistique','Hexagone Fret'],sports:['Seine Fitness','Hexagone Sports'],realty:['Seine Immobilier','Lumière REIT'],industrial:['Hexagone Industrie','Seine Acier'],furniture:['Maison Meuble'],clothes:['Seine Mode']},
  people:{sur:['마르탱','베르나르','뒤부아','토마','로베르','리샤르','프티','뒤랑','레루','모로','시몽','로랑','르페브르','미셸','가르시아','다비드','베르트랑'],giv:['장','피에르','폴','자크','앙리','샤를','뤼크','마리','소피','카미유','레아','위고']}},
 de:{nm:'독일',
  govOwner:function(reg){return reg.name+' 주 정부';},
  govOp:function(reg){return reg.name+' 시청(Rathaus)';},
  eduOwner:function(reg){return reg.name+' 교육부(Senatsverwaltung für Bildung)';},
  eduOp:function(reg){return reg.name+' 공립학교·도서관';},
  portOwner:'독일 연방정부(연방교통디지털부)',
  portAuth:function(reg){var n=reg.name||'';if(/함부르크/.test(n))return '함부르크 항만청(HPA)';if(/브레멘/.test(n))return '브레멘 항만공사(bremenports)';if(/킬/.test(n))return '킬 항만공사(Seehafen Kiel)';return n+' 항만청(Hafenamt)';},
  navyOwner:'독일 연방정부(국방부)', navyOp:'독일 연방해군(Deutsche Marine)',
  co:{retail:['Rhein Handel','Berlin Markt','Hanse Retail','Bavaria Waren'],food:['Café Berlin','Rhein Foods'],auto:['Rhein Motoren','Berlin Auto'],bio:['Rhein Kliniken','Berlin Medizin'],finance:['Rhein Kapital','Hanse REIT','Berlin Asset'],logistics:['Rhein Logistik','Hanse Fracht'],sports:['Rhein Fitness','Berlin Sportclub'],realty:['Rhein Immobilien','Hanse REIT'],industrial:['Rhein Industrie','Hanse Stahl'],furniture:['Berlin Möbel'],clothes:['Rhein Mode']},
  people:{sur:['뮐러','슈미트','슈나이더','피셔','베버','마이어','바그너','베커','슐츠','호프만','쾨니히','볼프','리히터','클라인'],giv:['한스','페터','클라우스','위르겐','미하엘','볼프강','슈테판','토마스','안나','마리아','레나','율리아']}},
 sg:{nm:'싱가포르',
  govOwner:function(reg){return '싱가포르 정부';},
  govOp:function(reg){return '싱가포르 공공서비스국(PSD)';},
  eduOwner:function(reg){return '싱가포르 교육부(MOE)';},
  eduOp:function(reg){return '싱가포르 공립학교·국립도서관';},
  portOwner:'싱가포르 정부(교통부)',
  portAuth:function(reg){return '싱가포르 해양항만청(MPA)';},
  navyOwner:'싱가포르 정부(국방부)', navyOp:'싱가포르 해군(RSN)',
  co:{retail:['Merlion Retail','Lion City Mart','Straits Trading House','Orchard Stores'],food:['Kopi Straits','Merlion Foods'],auto:['Lion Auto Group','Straits Motors'],bio:['Merlion Health','Straits Medical'],finance:['Straits Bank','Merlion Capital','Lion City REIT'],logistics:['PSA Logistics','Straits Freight','Merlion Shipping'],sports:['Lion City Fitness','Merlion Sports'],realty:['Straits Land','Merlion REIT'],industrial:['Straits Industries','Merlion Marine'],furniture:['Orchard Interiors'],clothes:['Lion City Apparel']},
  people:{sur:['탄','림','리','응','첸','가네산','라자','나이르','이스마일','압둘라'],giv:['웨이밍','지아후이','하산','아흐마드','프리야','라제시','수산','메이링']}}
};
var IND_LABEL={retail:'유통·소매',food:'식음료·F&B',auto:'자동차·모빌리티',bio:'의료·헬스케어',finance:'금융',logistics:'물류·해운',sports:'스포츠·레저',realty:'부동산·리츠',industrial:'제조·산업',furniture:'가구·리빙',clothes:'패션·의류'};
var OTHER_WORD={retail:'리테일',food:'푸드',auto:'모터스',bio:'메디컬',finance:'파이낸스',logistics:'로지스틱스',sports:'스포츠',realty:'리얼티',industrial:'인더스트리',furniture:'퍼니처',clothes:'어패럴'};
var OTHER_SUF=['그룹','홀딩스','컴퍼니'];
var INTL_PEOPLE={sur:['가르시아','실바','무함마드','카림','벤 알리','로시','두포','오카다','첸','화이트','페레즈','노박','요한손','킴','산토스','아데바요'],giv:['알렉스','마리아','레오','소피아','카림','엘레나','미겔','아미라','존','사라','루카','니나','하산','프리야','안나','파블로']};

/* ---------- 회사 풀 ---------- */
var _pools={}, _branch=null, _rows=null;
function companyRows(){ if(_rows) return _rows; try{var ix=sim.companyIndex(); _rows=(ix&&ix.rows)?ix.rows:[];}catch(e){_rows=[];} return _rows; }
function genKeys(scope,ind){ var src=(scope==='kr')?KR_GEN[ind]:(MAJ[scope]&&MAJ[scope].co?(MAJ[scope].co[ind]||MAJ[scope].co.retail):null); var n=src?src.length:3; var out=[]; for(var i=0;i<n;i++)out.push('g:'+scope+':'+ind+':'+i); return out; }
function catalogKr(ind){
 var k='kr:'+ind; if(_pools[k]) return _pools[k];
 var rows=companyRows(), out=[];
 for(var i=0;i<rows.length;i++){var r=rows[i]; if(r.industryId!==ind) continue;
  if(r.source==='catalog'||r.corpType==='chaebol'||r.corpType==='sme'||r.corpType==='startup'||r.corpType==='professional'||(h32(r.id)%5===0)) out.push('co:'+r.id); }
 if(!out.length) out=['co:co_dn_retail'];
 _pools[k]=out; return out;
}
function finPool(subs){
 var k='fin:'+subs.join(','); if(_pools[k]) return _pools[k];
 var out=[], arr=L.FIN_INSTITUTIONS||[];
 for(var i=0;i<arr.length;i++){var f=arr[i]; if(f.finMeta&&f.finMeta.hidden) continue; if(subs.indexOf(f.finSub)>=0) out.push('co:'+f.id); }
 if(!out.length) out=['co:co_fin_bk1'];
 _pools[k]=out; return out;
}
function realtyKr(){
 if(_pools['kr:realty']) return _pools['kr:realty'];
 var rows=companyRows(), out=[], seen={};
 function add(id){ if(seen[id]) return; seen[id]=1; out.push(id); }
 for(var i=0;i<rows.length;i++){var r=rows[i];
  if(r.industryId==='finance'&&/reit|am/.test(r.finSub||'')) add('co:'+r.id);
  else if((r.industryId==='heavy'||r.industryId==='steel')&&/건설|개발|부동산|리츠|종합건설/.test(r.name||'')) add('co:'+r.id);
 }
 ['co_ss_reit','co_hg_am','co_hg_life','co_hb_life','co_fin_am1','co_fin_am2','co_fin_cp1','co_fin_cp2'].forEach(function(id){add('co:'+id);});
 _pools['kr:realty']=out; return out;
}
function portOpPool(iso){
 var k=iso+":portop"; if(_pools[k]) return _pools[k];
 var base=opPoolForKey(iso,iso==="kr"?"logistics":"logistics");
 var out=[];
 for(var i=0;i<base.length;i++){ var key=base[i]; var nm=""; if(key.indexOf("co:")===0){ try{ var v=sim.companyOf(sim.state||{},key.slice(3)); nm=v&&v.name?v.name:""; }catch(e){} } if(iso!=="kr"||!nm||!/항공|철도|공항/.test(nm)) out.push(key); }
 if(!out.length) out=base;
 _pools[k]=out; return out;
}
function krPool(ind){
 switch(ind){
  case 'retail': case 'food': return catalogKr('retail');
  case 'clothes': return catalogKr('beauty').concat(genKeys('kr','clothes'));
  case 'furniture': return genKeys('kr','furniture');
  case 'living': return genKeys('kr','living');
  case 'sports': return genKeys('kr','sports');
  case 'bio': return genKeys('kr','clinic').concat(catalogKr('bio').slice(0,40));
  case 'cafe': return catalogKr('retail').slice(0,60).concat(genKeys('kr','cafe'));
  case 'auto': return catalogKr('auto');
  case 'finance': return finPool(['bank','ibank','securities','am','capital','savings','mutual']);
  case 'bank': return finPool(['bank','ibank']);
  case 'securities': return finPool(['securities','am','capital','savings']);
  case 'realty': return realtyKr();
  case 'heavy': return catalogKr('heavy');
  case 'steel': return catalogKr('steel');
  case 'battery': return catalogKr('battery');
  case 'energy': return catalogKr('energy');
  case 'logistics': return catalogKr('logistics');
  case 'semi': return catalogKr('semi');
  case 'it': return catalogKr('it');
  case 'game': return catalogKr('game');
  case 'media': return catalogKr('media');
  default: return catalogKr('retail');
 }
}
function ovPool(iso,ind){
 var k=iso+':'+ind; if(_pools[k]) return _pools[k];
 var arr=genKeys(iso,ind); _pools[k]=arr; return arr;
}
function regionIndCands(reg){
 var ind=reg&&reg.industry||''; var n=reg&&reg.name||'';
 if(/해양|항|수산/.test(ind)) return ['logistics','heavy','retail'];
 if(ind==='산업'||ind==='제조') return ['heavy','steel','battery','energy','semi'];
 if(ind==='농업') return ['retail','logistics','energy'];
 if(ind==='IT') return ['it','semi','game','media'];
 if(ind==='금융') return ['finance','it','steel'];
 if(ind==='관광') return ['media','retail','logistics'];
 if(ind==='교육'||ind==='행정'||ind==='법률') return ['heavy','steel','energy','retail'];
 return ['heavy','steel','battery','energy','logistics','semi','retail'];
}
function placeInd(reg,iso,pid,h){
 if(iso==='kr'){
  switch(pid){
   case 'bank': return (h%100<68)?'bank':'securities';
   case 'realestate': return 'realty';
   case 'hospital': return 'bio';
   case 'gym': case 'sports_complex': return 'sports';
   case 'cafe': return 'cafe';
   case 'clothes_shop': return 'clothes';
   case 'furniture_shop': return 'furniture';
   case 'living_hall': return 'living';
   case 'car_domestic': case 'car_import': case 'car_used': case 'car_moto': return 'auto';
   case 'industrial': { var c=regionIndCands(reg); return c[(h>>>3)%c.length]; }
   default: return 'retail';
  }
 }
 switch(pid){
  case 'bank': case 'realestate': return 'finance';
  case 'hospital': return 'bio';
  case 'gym': case 'sports_complex': return 'sports';
  case 'cafe': return 'food';
  case 'clothes_shop': return 'clothes';
  case 'furniture_shop': case 'living_hall': return 'furniture';
  case 'car_domestic': case 'car_import': case 'car_used': case 'car_moto': return 'auto';
  case 'industrial': return 'industrial';
  default: return 'retail';
 }
}
function opPoolForKey(scope,ind){ return scope==='kr'?krPool(ind):ovPool(scope,ind); }
function baseOpKey(reg,iso,pid,h){
 var ind=placeInd(reg,iso,pid,h);
 var pool=opPoolForKey(iso,ind);
 return pool[(h>>>5)%pool.length];
}
function baseOwnKey(reg,iso,pid,h,op){
 var hw=h32((reg.id||'')+'|'+pid+'|own');
 if(hw%100<38) return op;
 var rp=(iso==='kr')?krPool('realty'):ovPool(iso,'realty');
 var k=rp[(hw>>>4)%rp.length];
 if(k===op) k=rp[(hw+1)%rp.length];
 return k;
}
function baseAssign(rid,pid){
 var reg=W.REGIONS[rid]; if(!reg) return null;
 var cat=PLACE_CAT[pid]||'private';
 if(cat!=='private') return null;
 var iso=reg.countryId||'kr';
 var h=h32(rid+'|'+pid+'|op');
 var op=baseOpKey(reg,iso,pid,h);
 var own=baseOwnKey(reg,iso,pid,h,op);
 return {o:own,p:op};
}
/* 전 지역 분점 수 인덱스(세션 한 번만 계산, 세이브 저장 안 함) */
function branchIndex(){
 if(_branch) return _branch;
 var own={}, op={};
 var rl=W.REGION_LIST||[];
 for(var i=0;i<rl.length;i++){
  var reg=rl[i]; if(!reg) continue; var rid=reg.id, iso=reg.countryId||'kr';
  for(var j=0;j<ALL_PIDS.length;j++){
   var pid=ALL_PIDS[j]; var cat=PLACE_CAT[pid]||'private'; if(cat!=='private') continue;
   var h=h32(rid+'|'+pid+'|op');
   var ok=baseOpKey(reg,iso,pid,h);
   op[ok]=(op[ok]||0)+1;
   if(h32(rid+'|'+pid+'|own')%100<38){ own[ok]=(own[ok]||0)+1; }
   else { var wk=baseOwnKey(reg,iso,pid,h,ok); own[wk]=(own[wk]||0)+1; }
  }
 }
 _branch={own:own,op:op};
 return _branch;
}
function branchBase(key){ var b=branchIndex(); var n=(b.op[key]||0); if(!n) n=(b.own[key]||0); return n||1; }

/* ---------- CEO NPC 생성 ---------- */
function krName(seed){
 var N=L.NAMES||{surnames:['김','이','박'],male:['민준'],female:['서연']};
 var h=h32(seed); var sur=N.surnames[h%N.surnames.length]; var pool=(h>>>8)%2?N.male:N.female; return sur+pool[(h>>>12)%pool.length];
}
function genCeo(scope,seed){
 var h=h32(seed);
 if(scope==='kr') return krName('bo:ceo:'+seed);
 var ppl=MAJ[scope]?MAJ[scope].people:INTL_PEOPLE;
 var g=ppl.giv[(h>>>4)%ppl.giv.length], s=ppl.sur[(h>>>14)%ppl.sur.length];
 return scope==='us'||scope==='gb'||scope==='fr'||scope==='de'? (g+' '+s) : (s+' '+g);
}
function coCeo(id){ return krName('bo:ceo:'+id); }

/* ---------- state & delta ---------- */
function readState(s){ var st=s&&s.bldgOwners; return (st&&typeof st==='object')?st:null; }
function ensureState(s){ if(!s.bldgOwners||typeof s.bldgOwners!=='object') s.bldgOwners={v:1}; var st=s.bldgOwners; if(st.v!==1)st.v=1; if(!st.co)st.co={}; if(!st.b)st.b={}; return st; }

/* ---------- company view ---------- */
function genNameAndMeta(key){
 var p=key.split(':'); var scope=p[1], ind=p[2], i=+p[3]||0;
 if(scope==='kr'){ var arr=KR_GEN[ind]||KR_GEN.sports; return {name:arr[i%arr.length], scope:scope, ind:ind, hq:'대한민국'}; }
 if(MAJ[scope]){ var a=MAJ[scope].co[ind]||MAJ[scope].co.retail; return {name:a[i%a.length], scope:scope, ind:ind, hq:MAJ[scope].nm}; }
 var cn=(W.COUNTRY_MAP[scope]||{}).name||scope;
 var w=OTHER_WORD[ind]||'그룹';
 return {name:cn+' '+w+' '+OTHER_SUF[i%OTHER_SUF.length], scope:scope, ind:ind, hq:cn};
}
function findGenKey(scope,ind,name){ var keys=genKeys(scope,ind); for(var i=0;i<keys.length;i++){ if(genNameAndMeta(keys[i]).name===name) return keys[i]; } return keys[0]; }
function companyView(s,key){
 if(!key) return null;
 var st=readState(s); var dco=(st&&st.co&&st.co[key])||null;
 if(key.indexOf('co:')===0){
  var id=key.slice(3); var v=null; try{ v=sim.companyOf(s,id); }catch(e){}
  if(!v) return null;
  var listed=!!v.isListed;
  var lsTxt=listed?'상장':((!v.lifeStage||v.lifeStage==='private')?'비상장':(v.lifeStage==='acquired'?'피인수 비상장':(v.lifeStage==='lbo'?'LBO 비상장':(v.lifeStage==='delisted_distress'?'상장폐지':'비상장'))));
  var statusCode='active', status='정상 영업', tone='ok';
  if(v.lifeStage==='delisted_distress'){statusCode='bankrupt';status='부도·폐업(상장폐지)';tone='bad';}
  else if(v.lifeStage==='acquired'){statusCode='acquired';status='인수 합병됨';tone='warn';}
  else if(dco&&dco.br>0){statusCode='growing';status='확장 · 분점 확대';tone='ok';}
  else if(listed){statusCode='listed';status='정상 영업';tone='ok';}
  var br=branchBase(key)+((dco&&dco.br)||0);
  return {key:key,kind:'co',id:id,name:v.name||id,ceo:{name:coCeo(id),title:pick('bo:ttl:'+id,TITLES)},trait:pick('bo:tr:'+id,TRAITS),listed:listed,listedText:lsTxt,branches:br,status:status,statusCode:statusCode,tone:tone,
   sector:v.industryName||v.industryId||'',hq:v.hq||'',founded:v.foundedYear||0,employees:v.employees||0,corpType:v.corpTypeName||v.corpType||'',canBuy:true,desc:v.note||''};
 }
 if(key.indexOf('g:')===0){
  var m=genNameAndMeta(key); var h=h32('bo:g:'+key);
  var lst=!!(dco&&dco.ls); var stt=(dco&&dco.st)||''; var brG=branchBase(key)+((dco&&dco.br)||0);
  var sc='active', stx='정상 영업', tn='ok';
  if(stt==='bankrupt'){sc='bankrupt';stx='부도·폐업';tn='bad';}
  else if(stt==='distress'){sc='distress';stx='적자·구조조정';tn='warn';}
  else if(dco&&dco.br>0){sc='growing';stx='확장 · 분점 확대';tn='ok';}
  else if(lst){sc='listed';stx='정상 영업';tn='ok';}
  var founded=(m.scope==='kr')?(1985+(h%38)):(1900+(h%120));
  var emp=(m.ind==='realty'||m.ind==='finance')?(25+(h%1400)):(15+(h%3500));
  return {key:key,kind:'gen',id:key,name:m.name,ceo:{name:genCeo(m.scope,h),title:pick('bo:ttl:'+key,TITLES)},trait:pick('bo:tr:'+key,TRAITS),listed:lst,listedText:lst?'상장':'비상장',branches:brG,status:stx,statusCode:sc,tone:tn,
   sector:IND_LABEL[m.ind]||'',hq:m.hq,founded:founded,employees:emp,corpType:m.scope==='kr'?'중소·중견기업':'민간 법인',canBuy:true,desc:''};
 }
 return null;
}
function replaceOpKey(s,opKey,bkey){
 if(opKey.indexOf('g:')!==0) return null;
 var p=opKey.split(':'); var scope=p[1], ind=p[2], i=+p[3]||0;
 var keys=genKeys(scope,ind); if(keys.length<2) return null;
 var h=h32('bo:rep:'+bkey+':'+opKey);
 var j=(i+1+(h%(keys.length-1)))%keys.length;
 return keys[j];
}

/* ---------- public helpers ---------- */
function krPortAuth(reg){
 var reg1=reg||{}; var nm=(reg1.fullName||'')+' '+(reg1.name||'')+' '+(reg1.groupName||''); var sido=reg1.sidoName||reg1.metro||'';
 if(/부산/.test(sido)) return '부산항만공사(BPA)';
 if(/인천/.test(sido)) return '인천항만공사(IPA)';
 if(/울산/.test(sido)) return '울산항만공사(UPA)';
 if(/제주/.test(sido)) return '제주특별자치도';
 if(/전라남도|광주/.test(sido)) return /여수|광양/.test(nm)?'여수광양항만공사(YGPA)':'목포지방해양수산청';
 if(/경상남도/.test(sido)) return '마산지방해양수산청';
 if(/경상북도/.test(sido)) return '포항지방해양수산청';
 if(/강원/.test(sido)) return '동해지방해양수산청';
 if(/전북/.test(sido)) return '군산지방해양수산청';
 if(/충청남도|세종|대전/.test(sido)) return '대산지방해양수산청';
 if(/경기/.test(sido)) return '평택지방해양수산청';
 return '지방해양수산청';
}
function govParts(rid,reg,iso,mj,cname){
 var cv=null; try{ cv=(sim.civicOfficeFor?sim.civicOfficeFor(rid):null)||{}; }catch(e){ cv={}; }
 if(iso==='kr'){
  var up=cv.upperName;
  if(up) return {owner:((reg.sidoName?reg.sidoName+' ':'')+up.replace(/청$/,'')).trim(), op:cv.full||up};
  return {owner:((reg.sidoName?reg.sidoName+' ':'')+(reg.groupName||reg.name||'')).trim(), op:cv.full||((reg.name||'')+(cv.unit||'주민센터'))};
 }
 if(mj&&mj.govOwner) return {owner:mj.govOwner(reg), op:mj.govOp(reg,cv)};
 return {owner:cname+' 정부', op:cv.full||((reg.name||'')+' 시청')};
}

/* ---------- resolve ---------- */
function placeName(s,rid,pid){
 try{ var app=root.RW_APP; var defs=app&&app.MAP&&app.MAP.placeDefsFor?app.MAP.placeDefsFor(s,rid):null; if(defs){ for(var i=0;i<defs.length;i++) if(defs[i].id===pid) return defs[i].name; } }catch(e){}
 return PLACE_LABEL[pid]||pid;
}
var MIL_OP={army:'대한민국 육군',navy:'대한민국 해군',marine:'대한민국 해병대',air:'대한민국 공군',mo:'대한민국 육군'};
function resolve(s,rid,pid){
 if(!s||!W.REGIONS[rid]) rid=(s&&s.player&&s.player.regionId)||rid;
 var reg=W.REGIONS[rid]||{}; var iso=reg.countryId||'kr'; var mj=MAJ[iso]||null;
 var cname=(mj&&mj.nm)||(W.COUNTRY_MAP[iso]||{}).name||(reg.metro||iso);
 var name=PLACE_LABEL[pid]||pid;
 var res={rid:rid,pid:pid,name:name,regName:reg.fullName||reg.name||'',iso:iso,mode:'private',own:null,op:null,mgr:null,line:''};
 /* 영내(군부대) */
 var mil=null; try{ mil=(root.RW_APP&&root.RW_APP.MAP&&root.RW_APP.MAP.milBaseInfo)?root.RW_APP.MAP.milBaseInfo(s):null; }catch(e){}
 if(mil&&rid===s.player.regionId){
  res.mode='military'; res.own={kind:'gov',name:'대한민국 정부(국방부)'}; res.op={kind:'gov',name:MIL_OP[mil.key]||'대한민국 국군'};
  res.line='소유: '+res.own.name+' · 운영: '+res.op.name; return res;
 }
 var cat=PLACE_CAT[pid]||'private';
 if(cat==='self'){ res.mode='self'; res.own={kind:'self',name:(s.player&&s.player.name?s.player.name+' (본인)':'본인')}; res.line='소유: '+res.own.name+' · 개인 자택'; return res; }
 if(cat==='gov'||cat==='plaza'){
  var g=govParts(rid,reg,iso,mj,cname);
  res.mode='public'; res.sub=cat; res.own={kind:'gov',name:g.owner};
  res.op={kind:'gov',name:cat==='plaza'?(reg.name||'')+' 주민광장 관리사무소':g.op};
  if(cat==='plaza') res.op={kind:'gov',name:(reg.name||'')+' 주민자치회'};
  res.line='소유: '+res.own.name+' · 운영: '+res.op.name; return res;
 }
 if(cat==='edu'){
  var h=h32(rid+'|edu|own');
  if(iso==='kr'&&h%100>=62){ /* 사립학교법인 */
   var k=genKeys('kr','edu')[(h>>>5)%KR_GEN.edu.length]; var cv=companyView(s,k);
   res.mode='private'; res.sub='edu'; res.own=cv; res.op=cv;
   res.line=privateLine(cv,cv); return res;
  }
  res.mode='public'; res.sub='edu';
  if(iso==='kr'){ res.own={kind:'gov',name:(reg.sidoName||'서울특별시')+'교육청'}; res.op={kind:'gov',name:(reg.name||'')+' 공립학교·도서관'}; }
  else if(mj&&mj.eduOwner){ res.own={kind:'gov',name:mj.eduOwner(reg)}; res.op={kind:'gov',name:mj.eduOp(reg)}; }
  else { res.own={kind:'gov',name:cname+' 정부(교육부)'}; res.op={kind:'gov',name:(reg.name||'')+' 교육청'}; }
  res.line='소유: '+res.own.name+' · 운영: '+res.op.name; return res;
 }
 if(cat==='port'){
  /* [B240-INT] 해안 모듈이 단일 소스: 항구 터미널이 없는 지역(내륙)은 건물 없음, 소유·관리 명칭도 해안 모듈과 동일 문자열. */
  var _cb=null; try{ _cb=(root.RW_COASTAL&&root.RW_COASTAL.buildingsAt)?root.RW_COASTAL.buildingsAt(rid):null; }catch(eCb){}
  if(_cb&&_cb.indexOf('port_terminal')<0){ res.mode='none'; res.line=''; return res; }
  var _ci=null; try{ if(root.RW_COASTAL&&root.RW_COASTAL.portInfoOf) _ci=root.RW_COASTAL.portInfoOf(reg); }catch(eCi){}
  var pOwn,pAuth;
  if(_ci){ pOwn=_ci.owner; pAuth=_ci.op; }
  else if(iso==='kr'){ pOwn='대한민국 정부(해양수산부)'; pAuth=krPortAuth(reg); }
  else if(mj){ pOwn=mj.portOwner; pAuth=mj.portAuth(reg); }
  else { pOwn=cname+' 정부(해양수산부)'; pAuth=(reg.name||'')+' 항만청'; }
  var hP=h32(rid+'|port|op'); var pPool=portOpPool(iso); var pOp=companyView(s,pPool[(hP>>>4)%pPool.length]);
  res.mode='port'; res.own={kind:'gov',name:pOwn}; res.mgr={name:pAuth}; res.op=pOp;
  res.line='소유: '+pOwn+' · 관리·운영: '+pAuth+' · 운영(민간 위탁): '+(pOp?pOp.name:'-'); return res;
 }
 if(cat==='navy'){
  /* [B240-INT] 해군 기지도 해안 모듈 판정·명칭을 단일 소스로 사용(내륙은 'none'). */
  var _cnb=null; try{ _cnb=(root.RW_COASTAL&&root.RW_COASTAL.buildingsAt)?root.RW_COASTAL.buildingsAt(rid):null; }catch(eCnb){}
  if(_cnb&&_cnb.indexOf('naval_base')<0){ res.mode='none'; res.line=''; return res; }
  var _nb=null; try{ if(root.RW_COASTAL&&root.RW_COASTAL.navalBaseOf) _nb=root.RW_COASTAL.navalBaseOf(reg); }catch(eNb){}
  var nOwn,nOp;
  if(_nb){ nOwn=_nb.owner; nOp=_nb.op; }
  else if(iso==='kr'){ nOwn='대한민국 정부(국방부)'; nOp='대한민국 해군'; }
  else if(mj){ nOwn=mj.navyOwner; nOp=mj.navyOp; }
  else { nOwn=cname+' 정부(국방부)'; nOp=cname+' 해군'; }
  res.mode='military'; res.own={kind:'gov',name:nOwn}; res.op={kind:'gov',name:nOp};
  res.line='소유: '+nOwn+' · 운영: '+nOp; return res;
 }
 /* private */
 var st=readState(s); var bkey=rid+'|'+pid; var ov=(st&&st.b&&st.b[bkey])||null;
 var ba=baseAssign(rid,pid); if(!ba){ res.mode='public'; res.own={kind:'gov',name:cname+' 정부'}; res.op={kind:'gov',name:name}; res.line='소유: '+res.own.name+' · 운영: '+res.op.name; return res; }
 var ownKey=ba.o, opKey=ba.p;
 if(ov&&ov.o) ownKey=ov.o; if(ov&&ov.p) opKey=ov.p;
 var own=companyView(s,ownKey), op=companyView(s,opKey);
 if(ov&&ov.o==='me'){ own={kind:'self',name:(s.player&&s.player.name?s.player.name:'플레이어')+' (내 소유)',ceo:null,listedText:'',branches:1,status:'내 소유',statusCode:'mine',tone:'ok',canBuy:false,boughtAt:ov.at||0}; }
 if(op&&op.statusCode==='bankrupt'){
  var rep=replaceOpKey(s,opKey,bkey);
  if(rep){ var rv=companyView(s,rep); if(rv){ rv.replacedFrom=op.name; rv.formerStatus=op.status; op=rv; } }
 }
 res.mode='private'; res.own=own; res.op=op; res.ov=ov;
 res.line=privateLine(own,op);
 return res;
}
function metaOf(c){
 if(!c||(c.kind!=='co'&&c.kind!=='gen')) return '';
 var s='(대표 '+c.ceo.name+' · '+c.listedText+' · 분점 '+c.branches+'개';
 if(c.statusCode==='distress'||c.statusCode==='bankrupt'||c.statusCode==='acquired') s+=' · '+c.status;
 if(c.replacedFrom) s+=' · 전 운영사 '+c.replacedFrom+' 부도';
 s+=')';
 return s;
}
function privateLine(own,op){
 if(!own) return '';
 if(own.kind==='self') return '소유: '+own.name+' · 운영: '+(op?op.name:'-');
 if(op&&own.name===op.name&&own.key===op.key) return '소유·운영: '+own.name+' '+metaOf(own);
 var a='소유: '+own.name+(own.kind==='co'||own.kind==='gen'?' '+metaOf(own):'');
 var b=op?(' · 운영: '+op.name+(op.replacedFrom?' (새 운영사 · 전 '+op.replacedFrom+' 부도)':(op.statusCode==='distress'||op.statusCode==='bankrupt'?' ('+op.status+')':''))):'';
 return a+b;
}

/* ---------- monthly tick (경량 순환 시뮬) ---------- */
var K_SAMPLE=10;
function applyMonth(s,ym){
 var st=ensureState(s); if(st.t===ym) return st;
 var rl=W.REGION_LIST||[]; var changed=0;
 for(var i=0;i<K_SAMPLE;i++){
  var rid=rl[h32('bo:tk:r:'+ym+':'+i)%rl.length].id;
  var pid=COMM_PIDS[h32('bo:tk:p:'+ym+':'+i)%COMM_PIDS.length];
  var reg=W.REGIONS[rid]; if(!reg) continue;
  var ba=baseAssign(rid,pid); if(!ba) continue;
  var opKey=ba.p; if(opKey.indexOf('g:')!==0) continue; /* 카탈로그 실제 기업은 게임 자체 상장·폐업 시스템이 관리 */
  var d=st.co[opKey]||(st.co[opKey]={});
  var roll=h32('bo:roll:'+ym+':'+opKey)%1000;
  var cur=d.st||'active';
  if(cur==='bankrupt'){ continue; }
  if(cur==='distress'){
   if(roll<250){ d.st='ok'; changed++; }
   else if(roll<520){ d.st='bankrupt'; d.bk=ym; changed++; }
  } else {
   if(roll<12){ d.br=(d.br||0)+1; changed++; }
   else if(roll<22){ if(!d.ls){ d.ls=1; changed++; } }
   else if(roll<32){ d.st='distress'; d.ds=ym; changed++; }
  }
 }
 /* 적자·구조조정 기업은 매월 최대 3곳 순환 심사 → 회생 또는 부도·폐업 → 공실·새 운영사 입점 */
 var dk=null; for(var kk in st.co){ if(st.co[kk]&&st.co[kk].st==="distress"){ (dk=dk||[]).push(kk); } }
 if(dk&&dk.length){ var nRes=Math.min(3,dk.length); for(var q=0;q<nRes;q++){ var keyD=dk[(ym+q)%dk.length]; var dd=st.co[keyD]; var r2=h32("bo:droll:"+ym+":"+keyD)%1000; if(r2<260){ dd.st="ok"; changed++; } else if(r2<520){ dd.st="bankrupt"; dd.bk=ym; changed++; } } }
 if(Object.keys(st.co).length>420){ /* delta 상한(용량 보호): 오래된 확장 기록부터 압축 */
  var keys=Object.keys(st.co); for(var k=0;k<keys.length&&Object.keys(st.co).length>420;k++){ var e=st.co[keys[k]]; if(e&&e.st!=='bankrupt'&&e.st!=='distress'&&!e.ls){ delete st.co[keys[k]]; } }
 }
 st.t=ym; return st;
}
function ymOf(s){ var d=(sim.dt?sim.dt(s.clock||0):null); if(!d) return Math.floor((s.clock||0)/43200); return d.y*12+(d.m-1); }
function tick(s,d){
 try{
  if(!s||!s.player) return null;
  var st=readState(s); var ym=ymOf(s);
  if(!st){ var st2=ensureState(s); st2.t=ym; return null; } /* 첫 실행: 기준 월만 기록(과거 폭주 틱 방지) */
  if(st.t===ym) return null;
  return applyMonth(s,ym);
 }catch(e){ return null; }
}
function simulateMonths(s,n){ var st=ensureState(s); var ym=(st.t!=null)?st.t:ymOf(s); for(var i=1;i<=n;i++){ applyMonth(s,ym+i); } return {ym:ym+n, companies:Object.keys(st.co).length}; }

/* ---------- CSS ---------- */
function injectCss(){
 if(typeof document==='undefined'||document.getElementById('bo-css')) return;
 try{
  var el=document.createElement('style'); el.id='bo-css';
  el.textContent='.bo-line{display:block;width:100%;box-sizing:border-box;pointer-events:auto;text-align:left;font:inherit;font-size:11.5px;line-height:1.4;color:#dbeafe;background:rgba(15,30,54,.86);border:1px solid rgba(96,165,250,.45);border-radius:10px;padding:6px 9px;margin-top:6px;word-break:keep-all;overflow-wrap:anywhere}'+
   '.bo-line:active{background:rgba(30,58,95,.92)}'+
   '.bo-door{width:calc(100vw - 22px);max-width:420px;margin:0}'+
   '.bo-card{margin:4px 0 6px}'+
   '.bo-strip{padding:0 10px 6px;max-width:620px;margin:0 auto}'+
   '.bo-strip .bo-line{margin-top:0}'+
   '.bo-md-line{font-size:12.5px;line-height:1.5;background:rgba(37,99,235,.14);border:1px solid rgba(96,165,250,.38);border-radius:10px;padding:8px 10px;margin:6px 0 10px;color:#e5efff}'+
   '.bo-co{border:1px solid rgba(148,163,184,.28);border-radius:12px;padding:8px 10px;margin:6px 0;background:rgba(15,23,42,.5)}'+
   '.bo-co-h{font-weight:800;font-size:13px;margin-bottom:3px;color:#f8fafc}'+
   '.bo-kv{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;line-height:1.65}'+
   '.bo-kv .k{color:#94a3b8;flex:0 0 auto}.bo-kv .v{color:#e2e8f0;text-align:right}'+
   '.bo-tag{display:inline-block;font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:999px;margin-left:4px}'+
   '.bo-ok{background:rgba(34,197,94,.18);color:#86efac}.bo-warn{background:rgba(251,191,36,.2);color:#fcd34d}.bo-bad{background:rgba(239,68,68,.22);color:#fca5a5}'+
   '.bo-btnrow{display:flex;flex-direction:column;gap:6px;margin-top:8px}';
  document.head.appendChild(el);
 }catch(e){}
}

/* ---------- HTML builders ---------- */
function doorChipHtml(s,nd){
 try{
  if(!nd||!nd.placeId||!s||!s.player) return '';
  var r=resolve(s,nd.regionId||s.player.regionId,nd.placeId);
  if(r.mode==='self'||r.mode==='none') return '';
  return '<button type="button" class="bo-line bo-door" id="bo-door-chip" data-a="bldgOwnOpen" data-rid="'+esc(r.rid)+'" data-pid="'+esc(r.pid)+'">🔑 '+esc(r.line)+'</button>';
 }catch(e){ return ''; }
}
function placeCardLineHtml(s,placeId){
 try{
  if(!s||!s.player||!placeId) return '';
  var r=resolve(s,s.player.regionId,placeId);
  if(r.mode==='self'||r.mode==='none') return '';
  return '<button type="button" class="bo-line bo-card" id="bo-place-line" data-a="bldgOwnOpen" data-rid="'+esc(r.rid)+'" data-pid="'+esc(r.pid)+'">🔑 '+esc(r.line)+'</button>';
 }catch(e){ return ''; }
}
function injectOwner(s,placeId,html){
 try{
  if(!s||!s.player||!placeId||!html) return html;
  var pp=s.playerPos||{};
  var rid=pp.insideRegion||pp.regionId||s.player.regionId;
  var r=resolve(s,rid,placeId);
  if(r.mode==='self'||r.mode==='none') return html;
  var strip='<div class="bo-strip" id="bo-strip"><button type="button" class="bo-line" id="bo-strip-btn" data-a="bldgOwnOpen" data-rid="'+esc(r.rid)+'" data-pid="'+esc(r.pid)+'">🔑 '+esc(r.line)+'</button></div>';
  var i=html.indexOf('<div class="sb-panel ib-panel" id="sb-panel">');
  if(i<0) i=html.indexOf('<div class="ib-panel bf-panel" id="ib-panel"'); /* [B240-INT] B238 복합건물 층별 오버레이 */
  if(i<0) i=html.indexOf('<div class="ib-panel" id="ib-panel">');
  if(i>=0) return html.slice(0,i)+strip+html.slice(i);
  var j=html.indexOf('</button></div>');
  if(j>=0){ j+=15; return html.slice(0,j)+strip+html.slice(j); }
  return strip+html;
 }catch(e){ return html; }
}
function badge(c){
 if(!c||!c.statusCode) return '';
 var cls=c.tone==='bad'?'bo-bad':(c.tone==='warn'?'bo-warn':'bo-ok');
 return '<span class="bo-tag '+cls+'">'+esc(c.status)+'</span>';
}
function coCardHtml(title,c){
 if(!c) return '';
 var h='<div class="bo-co"><div class="bo-co-h">'+esc(title)+' '+esc(c.name)+(c.kind==='co'||c.kind==='gen'?badge(c):'')+'</div>';
 if(c.kind==='co'||c.kind==='gen'){
  h+='<div class="bo-kv"><span class="k">대표이사</span><span class="v">'+esc(c.ceo.name)+' · '+esc(c.ceo.title)+'</span></div>';
  h+='<div class="bo-kv"><span class="k">성향</span><span class="v">'+esc(c.trait)+'</span></div>';
  h+='<div class="bo-kv"><span class="k">상태</span><span class="v">'+esc(c.status)+' · '+(c.listed?'상장':'비상장')+'</span></div>';
  h+='<div class="bo-kv"><span class="k">분점</span><span class="v">'+c.branches+'개 지점·보유</span></div>';
  h+='<div class="bo-kv"><span class="k">업종</span><span class="v">'+esc(c.sector||'-')+' · '+esc(c.corpType||'')+'</span></div>';
  h+='<div class="bo-kv"><span class="k">본사</span><span class="v">'+esc(c.hq||'-')+(c.founded?' · 설립 '+c.founded+'년':'')+'</span></div>';
  h+='<div class="bo-kv"><span class="k">임직원</span><span class="v">'+(c.employees||0).toLocaleString('ko-KR')+'명</span></div>';
  if(c.replacedFrom) h+='<div class="bo-kv"><span class="k">비고</span><span class="v">전 운영사 '+esc(c.replacedFrom)+' 부도 → 새 운영사 입점</span></div>';
 } else if(c.kind==='self'){
  h+='<div class="bo-kv"><span class="k">구분</span><span class="v">플레이어 개인 소유</span></div>';
  if(c.boughtAt) h+='<div class="bo-kv"><span class="k">취득일</span><span class="v">'+esc(sim.dt?((d)=>{var x=sim.dt(d);return x.y+'-'+pad2(x.m)+'-'+pad2(x.d);})(c.boughtAt):'')+'</span></div>';
 } else {
  h+='<div class="bo-kv"><span class="k">구분</span><span class="v">공공 기관</span></div>';
 }
 h+='</div>'; return h;
}
function pad2(n){return (n<10?'0':'')+n;}
function coDetailCardHtml(title,c){
 if(!c||(c.kind!=='co'&&c.kind!=='gen')) return coCardHtml(title,c);
 var h=coCardHtml(title,c);
 return h;
}
function modalHtml(m){
 try{
  var s=sim.state; if(!s||!m||!m.rid||!m.pid) return '<div class="sheet-head"><h2>건물 정보</h2></div><button type="button" class="btn full" data-m="close">닫기</button>';
  var r=resolve(s,m.rid,m.pid); var view=m.view||'main'; var reg=W.REGIONS[m.rid]||{};
  var nm=m.nm||placeName(s,r.rid,r.pid);
  if(r.mode==='none') return '<div class="sheet-head"><h2>🏢 '+esc(nm)+'</h2><button type="button" class="x-btn" data-m="close" aria-label="닫기">✕</button></div><div class="note">이 지역에는 해당 건물이 없습니다.</div><div class="bo-btnrow"><button type="button" class="btn full" data-m="close">닫기</button></div>';
  var h='<div class="sheet-head"><h2>🏢 '+esc(nm)+'</h2><button type="button" class="x-btn" data-m="close" aria-label="닫기">✕</button></div>';
  h+='<div class="muted" style="font-size:12px;margin:-2px 0 4px">'+esc(reg.fullName||reg.name||'')+' · '+esc(PLACE_LABEL[r.pid]||r.pid)+'</div>';
  h+='<div class="bo-md-line" id="bo-md-line">🔑 '+esc(r.line)+'</div>';
  var attrs=' data-rid="'+esc(r.rid)+'" data-pid="'+esc(r.pid)+'"';
  if(view==='deal'&&r.mode==='private'){
   var val=valuation(s,r.rid,r.pid); var ask=Math.round(val*1.15/10000)*10000;
   h+='<div class="bo-co"><div class="bo-co-h">🤝 매입·인수 제안</div>';
   h+='<div class="bo-kv"><span class="k">건물주</span><span class="v">'+esc(r.own.name)+'</span></div>';
   if(r.op) h+='<div class="bo-kv"><span class="k">운영사</span><span class="v">'+esc(r.op.name)+'</span></div>';
   h+='<div class="bo-kv"><span class="k">감정가</span><span class="v">'+wonBig(val)+'</span></div>';
   h+='<div class="bo-kv"><span class="k">인수 제안가(건물주 프리미엄 15%)</span><span class="v"><b>'+wonBig(ask)+'</b></span></div>';
   h+='<div class="bo-kv"><span class="k">내 현금</span><span class="v">'+wonBig(s.player.cash)+'</span></div>';
   h+='<div class="note" style="margin-top:6px">건물주에게 공개 매수 제안 — 수락 시 즉시 대금 지급 후 내 소유가 됩니다. 운영사는 임차인으로 유지되며, 이후 회사 상태(확장·상장·부도)도 계속 시뮬레이션됩니다.</div></div>';
   h+='<div class="bo-btnrow"><button type="button" class="btn primary full" data-m="bldgOwnDoBuy"'+attrs+'>✅ 인수 제안 실행 — '+esc(wonBig(ask))+'</button><button type="button" class="btn full" data-m="bldgOwnMain"'+attrs+'>← 돌아가기</button><button type="button" class="btn full" data-m="bldgOwnGoEstate"'+attrs+'>📊 부동산 탭에서 보기</button></div>';
   return h;
  }
  if(view==='lease'&&r.mode==='private'){
   var val2=valuation(s,r.rid,r.pid); var dep=Math.round(val2*0.12/10000)*10000; var mon=Math.round(val2*0.006/10000)*10000;
   h+='<div class="bo-co"><div class="bo-co-h">📝 임대 문의</div>';
   h+='<div class="bo-kv"><span class="k">임대인(건물주)</span><span class="v">'+esc(r.own.name)+'</span></div>';
   h+='<div class="bo-kv"><span class="k">보증금</span><span class="v">'+wonBig(dep)+'</span></div>';
   h+='<div class="bo-kv"><span class="k">월 임대료</span><span class="v">'+wonBig(mon)+'</span></div>';
   h+='<div class="bo-kv"><span class="k">임대 기간</span><span class="v">24개월 (2년)</span></div>';
   h+='<div class="note" style="margin-top:6px">임대 문의는 건물주·운영사에 접수됩니다. 실제 부지·건물 계약은 부동산 탭에서 진행할 수 있습니다.</div></div>';
   h+='<div class="bo-btnrow"><button type="button" class="btn primary full" data-m="bldgOwnDoLease"'+attrs+'>📝 임대 문의 접수</button><button type="button" class="btn full" data-m="bldgOwnMain"'+attrs+'>← 돌아가기</button><button type="button" class="btn full" data-m="bldgOwnGoEstate"'+attrs+'>📊 부동산 탭에서 보기</button></div>';
   return h;
  }
  if(view==='company'){
   h+=coDetailCardHtml('건물주',r.own);
   if(r.op&&r.mgr) h+='<div class="bo-co"><div class="bo-co-h">관리 기관 '+esc(r.mgr.name)+'</div></div>';
   if(r.op&&(!r.own||r.own.name!==r.op.name||r.own.key!==r.op.key)) h+=coDetailCardHtml(r.mgr?'운영사(하역·물류)':'운영사',r.op);
   h+='<div class="bo-btnrow"><button type="button" class="btn full" data-m="bldgOwnMain"'+attrs+'>← 돌아가기</button><button type="button" class="btn full" data-m="close">닫기</button></div>';
   return h;
  }
  if(view==='bought'){
   h+='<div class="bo-co"><div class="bo-co-h">✅ 인수 완료</div><div class="note">건물을 취득했습니다. 이제 건물주가 되었습니다 — 운영사는 임차인으로 영업을 이어갑니다.</div></div>';
   h+='<div class="bo-btnrow"><button type="button" class="btn primary full" data-m="close">확인</button></div>';
   return h;
  }
  /* main */
  h+=coCardHtml('건물주',r.own);
  if(r.mgr) h+='<div class="bo-co"><div class="bo-co-h">항만 관리 '+esc(r.mgr.name)+'</div></div>';
  if(r.op&&(!r.own||r.own.name!==r.op.name||(r.own.key&&r.own.key!==r.op.key))) h+=coCardHtml(r.mgr?'운영사(하역·물류)':'운영사',r.op);
  if(r.mode==='public'||r.mode==='military'||r.mode==='port'){
   h+='<div class="note" style="margin-top:6px">'+(r.mode==='port'?'ℹ️ 항만 터미널은 정부 소유·항만공사 관리 공공 시설입니다 — 매입·인수·임대 대상이 아닙니다.':'ℹ️ 공공·군 시설은 매입·인수·임대 대상이 아닙니다.')+'</div>';
   h+='<div class="bo-btnrow"><button type="button" class="btn full" data-m="bldgOwnCompany"'+attrs+'>🏢 회사·기관 정보 보기</button><button type="button" class="btn full" data-m="close">닫기</button></div>';
   return h;
  }
  if(r.mode==='self'){
   h+='<div class="bo-btnrow"><button type="button" class="btn full" data-m="bldgOwnGoEstate"'+attrs+'>📊 부동산 탭에서 보기</button><button type="button" class="btn full" data-m="close">닫기</button></div>';
   return h;
  }
  h+='<div class="bo-btnrow"><button type="button" class="btn full" data-m="bldgOwnCompany"'+attrs+'>🏢 회사 정보 보기</button>';
  if(r.own&&r.own.kind!=='self'){
   h+='<button type="button" class="btn primary full" data-m="bldgOwnDeal"'+attrs+'>🤝 매입·인수 제안</button>';
   h+='<button type="button" class="btn full" data-m="bldgOwnLease"'+attrs+'>📝 임대 문의</button>';
  }
  h+='<button type="button" class="btn full" data-m="bldgOwnGoEstate"'+attrs+'>📊 부동산 탭에서 보기</button><button type="button" class="btn full" data-m="close">닫기</button></div>';
  return h;
 }catch(e){ return '<div class="sheet-head"><h2>건물 정보</h2></div><div class="note">건물 정보를 불러오지 못했습니다.</div><button type="button" class="btn full" data-m="close">닫기</button>'; }
}
function valuation(s,rid,pid){
 var reg=W.REGIONS[rid]||{}; var eok=Math.max(0.5,+reg.priceEok||1);
 var pm={dept_store:0.55,outlet:0.30,mart:0.22,industrial:0.30,hospital:0.14,bank:0.14,realestate:0.06,shop:0.05,cafe:0.04,furniture_shop:0.05,living_hall:0.06,lifestyle_store:0.05,clothes_shop:0.04,car_domestic:0.10,car_import:0.12,car_used:0.10,car_moto:0.04,gym:0.06,sports_complex:0.12};
 var m=(pm[pid]!=null)?pm[pid]:0.05;
 var h=0.78+h01('bo:val:'+rid+'|'+pid)*0.66;
 var px=1; try{ px=(sim.priceIndexOf?sim.priceIndexOf(s):1)||1; }catch(e){}
 var v=eok*1e8*m*h*px; v=Math.max(3000000,Math.round(v/100000)*100000);
 return v;
}

/* ---------- action / modal action ---------- */
function openModalObj(obj){ try{ if(root.RW_APP&&root.RW_APP.openModal) root.RW_APP.openModal(obj); }catch(e){} }
function closeModalObj(){ try{ if(root.RW_APP&&root.RW_APP.closeModal) root.RW_APP.closeModal(); }catch(e){} }
function toastMsg(msg){ try{ if(root.RW_APP&&root.RW_APP.toast) root.RW_APP.toast(msg); }catch(e){} }
function act(a,el,s){
 var d=(el&&el.dataset)||{};
 if(a==='bldgOwnOpen'){
  if(!s) s=sim.state; if(!s) return {render:false};
  var rid=d.rid||(s.player&&s.player.regionId), pid=d.pid;
  if(!rid||!pid) return {render:false};
  openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'main'});
  return {render:false};
 }
 return {render:false};
}
function modalAct(m,d){
 var s=sim.state; if(!s||!s.player) return;
 var rid=d.rid, pid=d.pid; if(!rid||!pid) return;
 if(m==='bldgOwnMain'){ openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'main'}); return; }
 if(m==='bldgOwnDeal'){ var rr=resolve(s,rid,pid); if(rr.mode!=='private'||!rr.own||rr.own.kind==='self'){ toastMsg('매입·인수 대상이 아닙니다'); return; } openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'deal'}); return; }
 if(m==='bldgOwnLease'){ openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'lease'}); return; }
 if(m==='bldgOwnCompany'){ openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'company'}); return; }
 if(m==='bldgOwnGoEstate'){ closeModalObj(); try{ root.RW_APP.handleAction('rpgGoto',{dataset:{tab:'estate',sub:''}}); }catch(e){ try{ root.RW_APP.UI.tab='estate'; root.RW_APP.renderScreen(); root.RW_APP.updateHUD(); }catch(e2){} } return; }
 if(m==='bldgOwnDoLease'){ toastMsg('📝 임대 문의를 접수했습니다 — 건물주·운영사 담당자가 회신합니다.'); openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'main'}); return; }
 if(m==='bldgOwnDoBuy'){
  var r=resolve(s,rid,pid); if(r.mode!=='private'||!r.own||r.own.kind==='self'){ toastMsg('매입·인수 대상이 아닙니다'); return; }
  var val=valuation(s,rid,pid); var ask=Math.round(val*1.15/10000)*10000; var p=s.player;
  if((p.cash||0)<ask){ toastMsg('현금 부족 — 필요 '+wonBig(ask)+' (보유 '+wonBig(p.cash||0)+')'); openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'deal'}); return; }
  try{ sim.cashDelta(p,-ask); }catch(e){ p.cash-=ask; }
  try{ p.lifetime.spent=(p.lifetime.spent||0)+ask; }catch(e){}
  try{ sim.ledgerAdd(s,'부동산','건물 매입 — '+(r.regName||'')+' '+r.name,-ask,false,[{k:'부동산',t:'건물 매입 대금 — '+r.name,a:-ask}]); }catch(e){}
  var st=ensureState(s); st.b[rid+'|'+pid]={o:'me',at:s.clock||0,pays:ask};
  try{ sim.pushFeed(s,'🏢 건물 매입 — '+(r.regName||'')+' '+r.name+' 취득 ('+wonBig(ask)+')','good'); }catch(e){}
  toastMsg('🏢 '+r.name+' 인수 완료 — 내 소유가 되었습니다');
  openModalObj({type:'bldgOwn',rid:rid,pid:pid,view:'bought'});
  try{ root.RW_APP.updateHUD(); root.RW_APP.renderScreen(); }catch(e){}
  try{ if(root.RW_APP.MAP&&root.RW_APP.MAP.invalidate) root.RW_APP.MAP.invalidate(); }catch(e){}
  return;
 }
}

/* ---------- init ---------- */
var API={__v:VERSION,VERSION:VERSION,resolve:resolve,line:function(s,rid,pid){return resolve(s,rid,pid).line;},companyView:companyView,valuation:valuation,
 doorChipHtml:doorChipHtml,placeCardLineHtml:placeCardLineHtml,injectOwner:injectOwner,modalHtml:modalHtml,act:act,modalAct:modalAct,
 tick:tick,applyMonth:applyMonth,simulateMonths:simulateMonths,ensureState:ensureState,branchBase:branchBase,
 _t:{h32:h32,branchIndex:branchIndex,baseAssign:baseAssign,genKeys:genKeys,genNameAndMeta:genNameAndMeta,krPortAuth:krPortAuth,PLACE_CAT:PLACE_CAT,ALL_PIDS:ALL_PIDS,COMM_PIDS:COMM_PIDS,MAJ:MAJ}};
injectCss();
try{ if(sim.dailyBus&&typeof sim.dailyBus.register==='function') sim.dailyBus.register('bldgOwners',74,tick,'__bldgOwners'); }catch(e){}
root.RW_BLDG_OWNERS=API; sim.bldgOwners=API;
})(typeof window!=='undefined'?window:globalThis);
