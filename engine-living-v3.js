/* [LIVING-V3→B298→B301] 살아 숨 쉬는 세상 v3 — 시간대·계절·날씨 연동 동네 소식·분위기 미니 레이어(독립 모듈·읽기 전용·자체 타이머 0)
   [B301] 맵 정리 — #ow-lv3-news 티커·#ow-lv3-card 제거(wire() 미호출) · 소식·분위기·추천 계산 API는 RW NEWS 전체 뉴스 시트에서 계속 사용.
   [B298] (1) 터치 타깃 32px: 티커 #ow-lv3-news min-height:32px(padding 7px 10px) · 카드 .f(접기)/.tg(생동감) min-height:32px.
   (2) 생동감 OFF 시 카드가 사라지므로, 카드 [🌆 생동감 ON] 탭으로 끌 때 앱 토스트로 복구 경로(가문/심복 › 설정 › 버전 설정)를 안내한다.
   [LIVING-V3] v2 engine-living.js·app.js·share-card.js·engine-line-headcount.js 무수정 / RW_LIVING 공개 함수 래핑 + #ow-env-badge 앵커 + MutationObserver / 생동감 ON·OFF 완전 연동(OFF 시 DOM 제거·옵저버 해제) */
(function(root){
'use strict';
if(!root||root.RW_LIVING_V3)return;
var D=root.document||null,LW=root.RW_LIVING||null,MAP=root.RW_MAP||null;
var SLOT=['출근길','점심시간','퇴근길','한낮','저녁','심야','주말 아침','주말 나들이','주말 저녁','주말 밤','이른 아침'];
var SEA={spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'};
var WTK={clear:'맑음',rain:'비',snow:'눈',heatwave:'폭염',coldwave:'한파',yellowdust:'황사',flu:'독감 유행'};
var DOW=['일','월','화','수','목','금','토'];
var TAB={world:'오픈월드',map:'구역',estate:'부동산',life:'생활',career:'커리어',biz:'사업/금융',family:'가문/심복'};
/* 음력 설·추석 표(v2 와 동일·2026~2092) + 법정 공휴일/연말·크리스마스 */
var HD0=2026,HDY='2818170806272415140503242213110130201909082826171506042523141203022121101029281817080627251613040323221212013019190908282618150604252314130301212010092928191608062625161405032222121101302018090728261716060424231313030222201009292819170806262515140404232111100129201810';
var SOLH={'1-1':'새해','3-1':'삼일절','5-5':'어린이날','6-6':'현충일','8-15':'광복절','10-3':'개천절','10-9':'한글날'};
function holi(y,m,dd){
 var o={hd:'',hn:''};
 if(y>=HD0&&y<=2092){var k=(y-HD0)*4,doy=Math.round((Date.UTC(y,m-1,dd)-Date.UTC(y,0,1))/864e5)+1,sd=(+HDY.substr(k,2))+20,cd=(+HDY.substr(k+2,2))+250;
  if(Math.abs(doy-sd)<=1){o.hd='seollal';o.hn='설날';return o;}
  if(Math.abs(doy-cd)<=1){o.hd='chuseok';o.hn='추석';return o;}}
 if(m===12&&dd>=24&&dd<=26){o.hd='xmas';o.hn='크리스마스';return o;}
 if((m===12&&dd>=20)||(m===1&&dd<=2)){o.hd='yearend';o.hn='연말';return o;}
 var md=m+'-'+dd;if(SOLH[md]){o.hd='sol';o.hn=SOLH[md];}
 return o;
}
function seasonOfMonth(m){return(m>=3&&m<=5)?'spring':(m>=6&&m<=8)?'summer':(m>=9&&m<=11)?'autumn':'winter';}
/* v2 리듬 인덱스와 동일: 0출근 1점심 2퇴근 3한낮 4저녁 5심야 6주말아침 7주말나들이 8주말저녁 9주말밤 10이른아침 */
function rix(h,wk){var m=h*60;
 if(m>=1380||m<300)return wk?9:5;
 if(wk){if(m<600)return 6;if(m<1080)return 7;return 8;}
 if(m<450)return 10;if(m<570)return 0;if(m<690)return 3;if(m<810)return 1;if(m<1050)return 3;if(m<1170)return 2;return 4;
}
function hashStr(s){var h=2166136261,i;for(i=0;i<s.length;i++){h^=s.charCodeAt(i);h=(h*16777619)>>>0;}return h>>>0;}
function pick(a,seed){return a[hashStr(seed)%a.length];}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function nowP(){try{return(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();}catch(e){return Date.now();}}
function ge(id){try{return D?D.getElementById(id):null;}catch(e){return null;}}
/* [B298] 생동감 OFF 안내 — 앱 토스트(#toast) 그대로 사용(숨김 타이머는 app.js toast가 처리). 이 파일은 자체 타이머 0 유지(타이머 생성 코드 없음). */
function appToast(msg){if(!msg)return false;try{var A=root.RW_APP;if(A&&typeof A.toast==='function'){A.toast(msg);return true;}}catch(e){}try{var el=ge('toast');if(!el)return false;el.textContent=msg;el.classList.remove('reward','bad');el.classList.add('show');return true;}catch(e2){}return false;}

/* 코퍼스 80종: HERO(명절·특수 맥락 최우선) · WXN(날씨) · SS(4계절×11시간대) · GEN */
var HERO={
 seollal:['🧧 설날 연휴 — 귀성길 정체, 도심 한산','🧧 설날 — 동네 상가 휴무, 집 앞만 북적'],
 chuseok:['🌕 추석 연휴 — 귀성길 정체, 도심 한산','🌕 추석 보름달 — 공원 산책 인파'],
 xmas:['🎄 크리스마스 — 카페·상가 예약 만석, 전구 불빛','🎄 크리스마스 밤 — 상가 늦은 영업, 귀가 인파'],
 yearend:['🎄 연말 — 상가 늦은 영업, 약속 잡힌 거리','🎆 연말 밤 — 카운트다운 준비로 광장 인파'],
 sol:['🇰🇷 {hn} — 공휴일 나들이 인파','🇰🇷 {hn} 공휴일 — 동네 카페·공원 북적'],
 rain_night:['☔ 비 오는 밤 — 편의점 우산 할인, 골목은 한산','🌧️ 비 오는 밤 — 우산 할인 행사, 국물집만 북적'],
 snow_night:['❄️ 눈 오는 밤 — 가로등 아래 눈송이, 골목은 적적','❄️ 눈 오는 밤 — 제설차 소리, 따뜻한 어묵 인기'],
 friday_night:['🍻 금요일 밤 — 강남 야간 상권 활기, 호프집 예약','🎉 금요일 밤 — 강남 야간 상권 북적, 약속 인파'],
 dawn:['🌙 새벽 — 편의점 폐기 시간, 24시 카페만 불 켜짐','🌙 새벽 — 택배차·청소차만 오가는 골목']
};
var WXN={
 rain:{spring:['☔ 봄비 — 편의점 우산 할인, 카페 창가 인기','☔ 봄비 — 빗길 미끄럼 주의, 우산 챙기세요'],
  summer:['⛈️ 장마 소나기 — 편의점 우산 할인, 배달 급증','⛈️ 소나기 — 빗길 미끄럼 주의, 지하철 인파'],
  autumn:['☔ 가을비 — 우산 할인 행사, 낙엽 빗길 조심','☔ 가을비 — 쌀쌀한 바람, 국물집 인기'],
  other:['🌧️ 겨울비 — 우산 챙기고 빙판길 조심']},
 snow:['❄️ 폭설 — 제설차 지나간 골목, 미끄럼 조심','❄️ 눈 — 버스 지연, 동네 마트에 사람 몰려'],
 heatwave:['🥵 폭염 — 그늘 산책로 인파, 아이스음료 인기','🥵 폭염경보 — 낮 외출 자제, 실내 상가로 피서'],
 coldwave:['🥶 한파 — 수도 동파 주의, 장갑 필수','🥶 한파 — 길가 입김, 어묵 국물 인기'],
 yellowdust:['😷 황사 — 마스크 필수, 야외 활동 자제','😷 황사 주의보 — 창문 닫고 실내 대피'],
 flu:['🤧 독감 유행 — 약국·병원 문전성시','🤧 독감 주의보 — 손 씻기·환기 생활화']
};
var SS={
 spring:['🌸 봄 출근길 — 벚꽃 가로수 아래 커피 한 잔','🌸 봄 점심 — 벚꽃 구경 나온 직장인 인파','🌸 봄 퇴근길 — 벚꽃 야경 산책 인파','🌸 봄 한낮 — 벚꽃 축제 인파, 공원 북적','🌸 봄 저녁 — 벚꽃길 야간 산책 인기','🌸 봄 심야 — 꽃샘추위, 겉옷 챙기세요','🌸 봄 주말 아침 — 벚꽃길 이른 산책객','🌸 봄 주말 나들이 — 벚꽃 축제 인파 절정','🌸 봄 주말 저녁 — 벚꽃 아래 피크닉 마무리','🌸 봄 주말 밤 — 꽃잎 날리는 한적한 골목','🌸 봄 이른 아침 — 꽃샘바람, 출근 준비'],
 summer:['🌤️ 여름 출근길 — 벌써 후끈, 아이스커피 인기','🍉 여름 점심 — 냉면·콩국수 식당 웨이팅','🌇 여름 퇴근길 — 해 질 녘 공원 산책 인파','🍧 여름 한낮 — 매미 우는 골목, 그늘로 피서','🍺 여름 저녁 — 치맥·야시장 골목 북적','🌃 여름 심야 — 야식 배달 급증, 편의점 북적','🌤️ 여름 주말 아침 — 이른 물놀이·계곡 인파','🏖️ 여름 주말 나들이 — 해수욕장·공원 인파','🍢 여름 주말 저녁 — 야시장·포장마차 북적','🌙 여름 주말 밤 — 열대야, 편의점만 불 켜짐','🌄 여름 이른 아침 — 선선한 바람, 운동 나온 주민'],
 autumn:['🍂 가을 출근길 — 쌀쌀한 공기, 긴팔 등장','🍁 가을 점심 — 단풍 구경 나온 점심 인파','🍁 가을 퇴근길 — 노을 산책로 인파','🍁 가을 한낮 — 단풍 명소 인파, 공원 북적','🍂 가을 저녁 — 선선한 바람, 산책하기 좋아요','🍂 가을 심야 — 일교차 주의, 따뜻한 차 인기','🍂 가을 주말 아침 — 단풍 산책 이른 인파','🍁 가을 주말 나들이 — 단풍 축제 인파 절정','🍁 가을 주말 저녁 — 노을 맛집 웨이팅','🍂 가을 주말 밤 — 쌀쌀한 골목, 호떡 인기','🍂 가을 이른 아침 — 서늘한 바람, 겉옷 필수'],
 winter:['☃️ 겨울 출근길 — 서리 내린 골목, 두꺼운 외투','🍲 겨울 점심 — 국밥·칼국수 식당 웨이팅','🌆 겨울 퇴근길 — 어둠 빨리 오는 거리, 상가 불빛','☀️ 겨울 한낮 — 햇볕 쬐는 공원 벤치 인기','🌆 겨울 저녁 — 찬바람 속 상가 불빛','🌙 겨울 심야 — 영하권, 편의점 호빵 인기','☃️ 겨울 주말 아침 — 눈 내린 골목, 아이들 웃음','⛄ 겨울 주말 나들이 — 스키장·공원 눈사람 인파','🌆 겨울 주말 저녁 — 따뜻한 국물집 웨이팅','🌙 겨울 주말 밤 — 한적한 골목, 가로등 아래 눈송이','🌄 겨울 이른 아침 — 첫차 기다리는 출근길, 입김']
};
var GEN='🏙️ 동네 한 바퀴 산책하기 좋은 날';

function norm(c){
 if(!c)return null;
 var o={di:c.di|0,hr:(c.hr!=null?+c.hr:0),dow:(c.dow!=null?c.dow:1),m:c.m||1,d:c.d||1,se:c.se||seasonOfMonth(c.m||1),wt:c.wt||'clear',hd:c.hd||'',hn:c.hn||'',zone:c.zone||'home'};
 o.wk=(c.wk!=null)?!!c.wk:(o.dow===0||o.dow===6||!!o.hd);
 o.ri=(c.ri!=null)?c.ri:rix(o.hr,o.wk);
 return o;
}
function isNight(c){return c.hr>=20||c.hr<5;}
/* 소식 선택: 날짜·시간대·계절·날씨 해시로 결정적. HERO → WXN → SS → GEN */
function newsOf(raw){
 var c=norm(raw);if(!c)return '';
 var seed='lv3|'+c.di+'|'+c.ri+'|'+c.se+'|'+c.wt+'|'+c.hd,hn=c.hn||SOLH[c.m+'-'+c.d]||'공휴일';
 function hero(arr){var a=[],i;for(i=0;i<arr.length;i++)a.push(arr[i].replace(/\{hn\}/g,hn));return pick(a,seed+'|h');}
 if(c.hd&&HERO[c.hd])return hero(HERO[c.hd]);
 if(c.wt==='rain'&&isNight(c))return hero(HERO.rain_night);
 if(c.wt==='snow'&&isNight(c))return hero(HERO.snow_night);
 if(c.dow===5&&(c.ri===2||c.ri===4||(c.ri===5&&c.hr>=20)))return hero(HERO.friday_night);
 if(c.hr>=1&&c.hr<5)return hero(HERO.dawn);
 if(c.wt&&c.wt!=='clear'){var w=WXN[c.wt];if(w){var key=(c.wt==='rain')?(w[c.se]||w.other):w;if(key&&key.length)return pick(key,seed+'|w');}}
 var ss=SS[c.se];if(ss&&ss[c.ri]!=null)return ss[c.ri];
 return GEN;
}
/* 오늘 동네 분위기 3지표(읽기 전용) */
function crowdOf(raw){
 var c=norm(raw),b=[4,4,4,3,3,1,2,4,3,1,2][c.ri];
 if(c.wk){if(c.zone==='office')b-=2;else if(c.zone==='leisure')b+=1;else if(c.zone==='rural')b-=1;else if(c.zone==='home'&&c.ri===7)b-=1;}
 else{if(c.zone==='shop'&&c.ri===1)b+=1;else if(c.zone==='office'&&c.ri===0)b+=1;else if(c.zone==='rural')b-=1;}
 if(c.wt==='rain')b-=1;else if(c.wt==='snow')b-=2;else if(c.wt==='heatwave'||c.wt==='coldwave'||c.wt==='yellowdust'||c.wt==='flu')b-=1;
 if(b>5)b=5;if(b<1)b=1;
 return {k:'유동인구',v:b>=4?'붐빔':b===3?'보통':'한산',s:b,cls:b>=4?'hot':b===3?'mid':'low',d:b>=4?'사람들로 북적여요':b===3?'적당히 오가는 거리':'한적해서 걷기 좋아요'};
}
function bizOf(raw){
 var c=norm(raw),kinds=['shop','cafe','gym','mart','dept_store','bank','edu'],sum=0,i,f=(LW&&typeof LW.openLvl==='function')?LW.openLvl:function(){return 0;};
 for(i=0;i<kinds.length;i++){try{sum+=(+f(kinds[i],c.hr))||0;}catch(e){}}
 var score=Math.round(sum/kinds.length*100);
 return {k:'상권 활성도',v:score>=60?'활발':score>=30?'보통':'한산',s:score,cls:score>=60?'hot':score>=30?'mid':'low',d:score>=60?'카페·상가 대부분 영업 중':score>=30?'일부 상가만 영업 중':'대부분 문 닫은 시간'};
}
function comfortOf(raw){
 var c=norm(raw),wt=c.wt,se=c.se,hr=c.hr,s,lv,d;
 if(wt==='rain'){s=40;lv='주의';d='우산 챙기세요';}
 else if(wt==='snow'){s=30;lv='조심';d='미끄럼 조심하세요';}
 else if(wt==='heatwave'){s=30;lv='조심';d='그늘로 피하세요';}
 else if(wt==='coldwave'){s=30;lv='조심';d='장갑·목도리 필수';}
 else if(wt==='yellowdust'){s=25;lv='조심';d='마스크 챙기세요';}
 else if(wt==='flu'){s=55;lv='보통';d='감기 조심하세요';}
 else if(se==='spring'){s=90;lv='쾌적';d='산책하기 좋은 날씨';}
 else if(se==='autumn'){s=92;lv='쾌적';d='선선한 산책 날씨';}
 else if(se==='summer'){s=(hr>=11&&hr<17)?60:(hr>=20||hr<6)?78:72;lv='보통';d=s>=70?'해 질 녘 산책 좋아요':'한낮 더위 주의';}
 else if(se==='winter'){s=(hr>=11&&hr<17)?62:45;lv=s>=55?'보통':'주의';d=s>=55?'햇볕 아래 산책 좋아요':'찬바람, 단단히 입으세요';}
 else{s=70;lv='보통';d='무난한 날씨';}
 return {k:'이동 쾌적도',v:lv,s:s,cls:lv==='쾌적'?'hot':lv==='보통'?'mid':'low',d:d};
}
function moodOf(raw){return {crowd:crowdOf(raw),biz:bizOf(raw),comfort:comfortOf(raw)};}
/* 오늘 어울리는 소소한 추천 활동 1개 — 기존 탭으로만 안내(밸런스 무훼손) */
function recoOf(raw){
 var c=norm(raw),se=c.se,ri=c.ri,wt=c.wt,t,tab;
 if(c.hd==='seollal'||c.hd==='chuseok'){t='🧧 가족에게 안부 전화 한 통 — 가문/심복 탭';tab='family';}
 else if(wt==='rain'||wt==='snow'){t='☕ 날씨 피해 카페에서 한잔 — 생활 탭';tab='life';}
 else if(wt==='heatwave'||wt==='coldwave'||wt==='yellowdust'||wt==='flu'){t='🏠 집에서 푹 쉬며 컨디션 회복 — 생활 탭';tab='life';}
 else if(ri===0){t='☕ 출근길 커피 한 잔 — 생활 탭';tab='life';}
 else if(ri===1){t='🍱 동네 점심 메뉴 골라보기 — 생활 탭';tab='life';}
 else if(ri===2){if(c.dow===5){t='🍻 금요일 밤 동네 상권 구경 — 구역 탭';tab='map';}else{t='🚗 퇴근길, 동네 저녁거리 구경 — 구역 탭';tab='map';}}
 else if(ri===3){t=(se==='spring'||se==='autumn')?'🚶 동네 한 바퀴 산책 — 오픈월드 탭':'🚶 그늘 산책로 한 바퀴 — 오픈월드 탭';tab='world';}
 else if(ri===4||ri===8){t='🌆 저녁 산책 한 바퀴 — 오픈월드 탭';tab='world';}
 else if(ri===5||ri===9){t='🌙 편의점 간식 하나 — 생활 탭';tab='life';}
 else if(ri===6){t='🥐 주말 아침 브런치 카페 — 생활 탭';tab='life';}
 else if(ri===7){
  if(se==='spring'){t='🌸 벚꽃 명소 산책 — 오픈월드 탭';tab='world';}
  else if(se==='autumn'){t='🍁 단풍 명소 산책 — 오픈월드 탭';tab='world';}
  else if(se==='summer'){t='🏖️ 가까운 공원·물가 구경 — 구역 탭';tab='map';}
  else{t='⛄ 실내 전시·카페 구경 — 생활 탭';tab='life';}
 }
 else if(ri===10){t='🌄 아침 산책으로 하루 시작 — 오픈월드 탭';tab='world';}
 else{t='🏠 우리 집 살펴보기 — 생활 탭';tab='life';}
 return {text:t,tab:tab,btn:TAB[tab]+' 탭 열기 →'};
}
/* 게임 상태 → 문맥 */
function ST(){try{return root.RW_SIM&&root.RW_SIM.state;}catch(e){return null;}}
function ctxOf(st){
 var SIM=root.RW_SIM;if(!st||!SIM||!SIM.dt)return null;
 var d;try{d=SIM.dt(st.clock);}catch(e){return null;}
 var wx=null;try{wx=SIM.weatherOf?SIM.weatherOf(st):null;}catch(e){}
 var hr=d.h+d.mi/60,h=holi(d.y,d.m,d.d),wk=(d.dow===0||d.dow===6||!!h.hd),zone='home';
 try{if(LW&&LW._S&&LW._S.zone)zone=LW._S.zone;}catch(e){}
 return {di:Math.floor((st.clock||0)/1440),y:d.y,m:d.m,d:d.d,dow:d.dow,hr:hr,se:(wx&&wx.season)||seasonOfMonth(d.m),wt:(wx&&wx.type)||'clear',hd:h.hd,hn:h.hn,wk:wk,ri:rix(hr,wk),zone:zone};
}
function ctxFromS(S){
 var d=S&&S.day;if(!d)return null;
 var hr=(S.hour!=null)?S.hour:0,hd=S.hd||'',hn=d.hn||S.hn||'';
 if(hd==='sol'&&!hn)hn=SOLH[d.m+'-'+d.d]||'';
 var wk=(d.dow===0||d.dow===6||!!hd);
 return {di:d.di,y:d.y,m:d.m,d:d.d,dow:d.dow,hr:hr,se:S.season||seasonOfMonth(d.m),wt:S.weather||'clear',hd:hd,hn:hn,wk:wk,ri:(S.rh!=null?S.rh:rix(hr,wk)),zone:S.zone||'home'};
}
function keyOf(c){return c?(c.di+'|'+Math.floor(c.hr)+'|'+c.ri+'|'+c.se+'|'+c.wt+'|'+c.hd+'|'+(c.hn||'')+'|'+(c.zone||'')):'';}

/* ── DOM 레이어 ── */
var RT={wired:false,el:null,card:null,ctx:null,key:'',news:'',mood:null,reco:null,obs:null,lastWake:0,paints:0,updates:0};
var V={exp:false};
var CSS='#ow-lv3-news{pointer-events:auto;cursor:pointer;font:inherit;font-size:11px;font-weight:700;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--text,#E5EAF0);background:rgba(16,28,46,.8);border:1px solid rgba(255,255,255,.13);border-radius:10px;min-height:32px;padding:7px 10px;backdrop-filter:blur(6px);max-width:calc(100vw - 16px);text-align:left}'
+'#ow-lv3-news:active{transform:scale(.985)}#ow-lv3-news i{font-style:normal;margin-left:5px;opacity:.85;font-size:9.5px}'
+'#ow-lv3-card{pointer-events:auto;box-sizing:border-box;width:min(336px,calc(100vw - 16px));margin-top:1px;padding:10px 11px 9px;border-radius:14px;background:rgba(14,24,40,.93);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(10px);color:var(--text,#E5EAF0);font-size:11.5px;line-height:1.42;text-align:left}'
+'#ow-lv3-card .h{display:flex;align-items:center;justify-content:space-between;gap:8px}#ow-lv3-card .h b{font-size:12.5px}'
+'#ow-lv3-card button{font:inherit;font-weight:800;color:var(--text,#E5EAF0);cursor:pointer;border:1px solid rgba(255,255,255,.17);background:rgba(255,255,255,.07);border-radius:8px;font-size:10.5px}'
+'#ow-lv3-card .f{min-height:32px;padding:0 10px}'
+'#ow-lv3-card .d{font-size:10.5px;opacity:.74;margin:2px 0 6px}'
+'#ow-lv3-card .n{font-size:12px;font-weight:800;line-height:1.4;margin-bottom:5px;overflow-wrap:anywhere}'
+'#ow-lv3-card .r{display:flex;align-items:baseline;gap:6px;padding:4px 0;border-top:1px solid rgba(255,255,255,.08)}'
+'#ow-lv3-card .k{flex:0 0 62px;font-size:10.5px;opacity:.74;font-weight:700}'
+'#ow-lv3-card .t{flex:0 0 auto;font-size:10.5px;padding:1px 7px;border-radius:99px;background:rgba(127,211,255,.15);border:1px solid rgba(127,211,255,.35);color:#BFE3FF}'
+'#ow-lv3-card .t.hot{background:rgba(110,231,183,.15);border-color:rgba(110,231,183,.4);color:#A7F3D0}'
+'#ow-lv3-card .t.mid{background:rgba(253,224,71,.12);border-color:rgba(253,224,71,.36);color:#FDE68A}'
+'#ow-lv3-card .t.low{background:rgba(248,113,113,.12);border-color:rgba(248,113,113,.36);color:#FECACA}'
+'#ow-lv3-card .v{flex:1 1 auto;min-width:0;font-size:10.5px;opacity:.88;overflow-wrap:anywhere}'
+'#ow-lv3-card .rc{margin-top:7px;padding:8px 9px;border-radius:11px;background:rgba(246,185,64,.12);border:1px solid rgba(246,185,64,.34)}'
+'#ow-lv3-card .rk{font-size:10.5px;font-weight:800;color:#FBD68A}'
+'#ow-lv3-card .rt{font-size:11.5px;font-weight:700;margin:2px 0 6px;overflow-wrap:anywhere}'
+'#ow-lv3-card .go{min-height:32px;padding:0 10px;border-color:rgba(246,185,64,.55);background:rgba(246,185,64,.2);font-size:11px}'
+'#ow-lv3-card .ft{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px}'
+'#ow-lv3-card .tg{min-height:32px;padding:0 10px;border-radius:99px}'
+'#ow-lv3-card .nt{font-size:10px;opacity:.62}';
function injectCss(){
 if(!D||!D.createElement)return;
 try{if(ge('lv3-style'))return;var st=D.createElement('style');st.id='lv3-style';st.textContent=CSS;(D.head||D.documentElement).appendChild(st);}catch(e){}
}
function worldMounted(){var cv=MAP&&MAP.canvas;if(!cv||!cv.closest)return false;try{return !!cv.closest('#ow-root');}catch(e){return false;}}
function interiorNow(){var st=ST(),pp=st&&st.playerPos;return !!(pp&&pp.insidePlace);}
function cardHtml(c,news,mood,reco){
 var arr=[mood.crowd,mood.biz,mood.comfort],rows='',i,m;
 for(i=0;i<3;i++){m=arr[i];rows+='<div class="r"><span class="k">'+esc(m.k)+'</span><span class="t '+m.cls+'">'+esc(m.v)+'</span><span class="v">'+esc(m.d)+'</span></div>';}
 var dt=(c.m||1)+'월 '+(c.d||1)+'일 ('+DOW[c.dow||0]+') · '+(SEA[c.se]||'')+' · '+(WTK[c.wt]||'')+' · '+(SLOT[c.ri]||'');
 return '<div class="h"><b>📰 오늘의 동네 소식</b><button type="button" class="f" data-lv3-fold="1" aria-label="소식 접기">접기 ▴</button></div>'
 +'<div class="d">'+esc(dt)+'</div><div class="n">'+esc(news)+'</div>'+rows
 +'<div class="rc"><div class="rk">💡 오늘 어울리는 소소한 활동</div><div class="rt">'+esc(reco.text)+'</div><button type="button" class="go" data-lv3-go="'+esc(reco.tab)+'">'+esc(reco.btn)+'</button></div>'
 +'<div class="ft"><button type="button" class="tg" data-lv3-tg="1" aria-pressed="true" title="생동감 끄기(설정에서 다시 켜기)">🌆 생동감 ON</button><span class="nt">분위기 안내만 — 자산·능력치 변화 없음</span></div>';
}
function paint(ctx,key){
 RT.ctx=ctx;RT.key=key;RT.paints=(RT.paints||0)+1;
 var c=norm(ctx),news=newsOf(c),mood=moodOf(c),reco=recoOf(c);
 RT.news=news;RT.mood=mood;RT.reco=reco;
 if(!D)return;
 var host=D.querySelector&&D.querySelector('#ow-ui .ow-top-l');if(!host)return;
 var badge=ge('ow-env-badge');if(!badge||!badge.isConnected||badge.parentNode!==host)return;
 var re=ge('ow-root');
 if(V.exp&&re&&/(?:^|\s)(?:card-open|tasks-open)(?:\s|$)/.test(re.className||''))V.exp=false;
 var el=RT.el;
 if(!el||!el.isConnected||el.parentNode!==host||el.previousSibling!==badge){
  el=ge('ow-lv3-news');
  if(!el){el=D.createElement('button');el.type='button';el.id='ow-lv3-news';el.className='ow-hint lv3-tkr';el.setAttribute('aria-controls','ow-lv3-card');el.setAttribute('aria-label','동네 소식 — 누르면 자세히 보기');}
  host.insertBefore(el,badge.nextSibling);el._s='';
 }
 RT.el=el;
 var sig='📰 '+news+'|'+(V.exp?'u':'d');
 if(el._s!==sig){el.innerHTML='<span>'+esc('📰 '+news)+'</span><i aria-hidden="true">'+(V.exp?'▴':'▾')+'</i>';el._s=sig;}
 el.setAttribute('aria-expanded',V.exp?'true':'false');
 var card=RT.card;
 if(V.exp){
  if(!card||!card.isConnected||card.parentNode!==host){
   card=ge('ow-lv3-card');
   if(!card){card=D.createElement('div');card.id='ow-lv3-card';card.setAttribute('role','region');card.setAttribute('aria-label','오늘 동네 분위기와 추천 활동');}
   host.insertBefore(card,el.nextSibling);card._h='';
  }
  var html=cardHtml(c,news,mood,reco);
  if(card._h!==html){card.innerHTML=html;card._h=html;}
  RT.card=card;
 }else{
  if(card&&card.parentNode)card.parentNode.removeChild(card);
  var old=ge('ow-lv3-card');if(old&&old.parentNode)old.parentNode.removeChild(old);
  RT.card=null;
 }
 RT.updates=(RT.updates||0)+1;
}
function hideAll(){
 try{var e=ge('ow-lv3-news');if(e&&e.parentNode)e.parentNode.removeChild(e);}catch(x){}
 try{var c=ge('ow-lv3-card');if(c&&c.parentNode)c.parentNode.removeChild(c);}catch(x){}
 RT.el=null;RT.card=null;RT.news='';RT.key='';RT.ctx=null;RT.mood=null;RT.reco=null;
}
/* 프레임 훅(v2 drawMap/drawRpg 직후) — 키 동일 시 문자열 비교 1회로 종료 */
function v3Frame(){
 if(!LW||!LW.isOn()){if(RT.el||RT.card)hideAll();return;}
 var S=LW._S;if(!S||!S.day)return;
 var ctx=ctxFromS(S);if(!ctx)return;
 var k=keyOf(ctx),el=RT.el,badge=D&&ge('ow-env-badge');
 if(k===RT.key&&el&&el.isConnected&&badge&&el.previousSibling===badge&&(!V.exp||(RT.card&&RT.card.isConnected)))return;
 paint(ctx,k);
}
function v3StaleFast(){
 if(!LW||!LW.isOn())return false;
 if(!MAP||MAP.mode!=='map')return false;
 if(!worldMounted()||interiorNow())return false;
 var S=LW._S;if(!S||!S.day)return false;
 if(!D.querySelector('#ow-ui .ow-top-l'))return false;
 if(keyOf(ctxFromS(S))!==RT.key)return true;
 var el=RT.el,badge=ge('ow-env-badge');
 if(el&&el.isConnected&&badge&&el.previousSibling===badge)return false;
 return !!badge;
}
function v3StaleIdle(){
 if(!LW||!LW.isOn())return false;
 if(!MAP||MAP.mode!=='map')return false;
 if(!worldMounted()||interiorNow())return false;
 var st=ST();if(!st||!st.player)return false;
 if(!D.querySelector('#ow-ui .ow-top-l'))return false;
 var ctx=ctxOf(st);if(!ctx)return false;
 if(keyOf(ctx)!==RT.key)return true;
 var el=RT.el,badge=ge('ow-env-badge');
 if(el&&el.isConnected&&badge&&el.previousSibling===badge)return false;
 return !!badge;
}
function wakeThrottled(){
 try{
  if(!MAP||!MAP._active||!MAP.wake)return;
  if(!worldMounted()||interiorNow())return;
  var t=nowP();if(t-RT.lastWake<300)return;RT.lastWake=t;
  MAP.wake();
 }catch(e){}
}
/* 오버레이 재렌더 대응 — 노드가 빠지면 캐시로 재부착, 배지까지 없으면 1프레임 깨움 */
function onMut(){
 try{
  if(!LW||!LW.isOn())return;
  if(!worldMounted()||interiorNow())return;
  var el=ge('ow-lv3-news');
  if(el&&el.isConnected){
   RT.el=el;
   var badge=ge('ow-env-badge');
   if(RT.ctx&&((badge&&badge.isConnected&&el.previousSibling!==badge)||(V.exp&&!ge('ow-lv3-card'))))paint(RT.ctx,RT.key);
   return;
  }
  var b2=ge('ow-env-badge');
  if(RT.ctx&&b2&&b2.isConnected)paint(RT.ctx,RT.key);
  else wakeThrottled();
 }catch(e){}
}
function ensureObs(){
 if(RT.obs||!D||typeof MutationObserver!=='function')return;
 try{var host=ge('screen')||D.body;if(!host)return;RT.obs=new MutationObserver(onMut);RT.obs.observe(host,{childList:true,subtree:true});}catch(e){RT.obs=null;}
}
function killObs(){if(RT.obs){try{RT.obs.disconnect();}catch(e){}RT.obs=null;}}
function onChange(){
 if(!LW)return;
 if(LW.isOn()){
  injectCss();ensureObs();
  if(!D)return;
  if(worldMounted()&&!interiorNow()&&ST()){
   var ctx=ctxOf(ST());
   if(ctx){var k=keyOf(ctx);if(k!==RT.key||!RT.el||!RT.el.isConnected)paint(ctx,k);}
   wakeThrottled();
  }
 }else{hideAll();killObs();}
}
function onVis(){
 try{
  if(!LW||!LW.isOn()||!D||D.hidden)return;
  if(!worldMounted()||interiorNow())return;
  if(!ge('ow-lv3-news'))wakeThrottled();
 }catch(e){}
}
/* 클릭 위임 — 소식 탭=펼침/접힘 · 접기 · 추천 활동(기존 탭 이동) · 생동감 토글 */
function onClick(e){
 var t=e.target;if(!t||!t.closest)return;
 if(t.closest('#ow-lv3-news')){e.preventDefault();e.stopPropagation();V.exp=!V.exp;if(RT.ctx)paint(RT.ctx,RT.key);return;}
 if(t.closest('[data-lv3-fold]')){e.preventDefault();e.stopPropagation();V.exp=false;if(RT.ctx)paint(RT.ctx,RT.key);return;}
 var tg=t.closest('[data-lv3-tg]');
 if(tg){e.preventDefault();e.stopPropagation();var onNow=true;try{if(LW&&LW.toggle)onNow=LW.toggle();}catch(x){}if(onNow===false)appToast('생동감 OFF — 가문/심복 › 설정 › 버전 설정에서 다시 켤 수 있어요');return;}
 var go=t.closest('[data-lv3-go]');
 if(go){e.preventDefault();e.stopPropagation();var tab=go.getAttribute('data-lv3-go');V.exp=false;try{var b=D.querySelector('#tabs .tab[data-tab="'+tab+'"]');if(b)b.click();}catch(x){}}
}
/* v2 RW_LIVING 런타임 래핑(원본 무수정·반환값 그대로) */
function wire(){
 if(RT.wired||!LW)return;RT.wired=true;
 injectCss();
 var oMap=LW.drawMap,oRpg=LW.drawRpg,oLive=LW.liveMap,oWant=LW.wantWake,oTog=LW.toggle,oSet=LW.setOn;
 if(typeof oMap==='function')LW.drawMap=function(){var r=oMap.apply(this,arguments);try{v3Frame();}catch(e){}return r;};
 if(typeof oRpg==='function')LW.drawRpg=function(){var r=oRpg.apply(this,arguments);try{v3Frame();}catch(e){}return r;};
 if(typeof oLive==='function')LW.liveMap=function(){var r=oLive.apply(this,arguments);if(r)return r;try{return v3StaleFast();}catch(e){return false;}};
 if(typeof oWant==='function')LW.wantWake=function(){var r=oWant.apply(this,arguments);if(r)return r;try{return v3StaleIdle();}catch(e){return false;}};
 if(typeof oTog==='function')LW.toggle=function(){var r=oTog.apply(this,arguments);try{onChange();}catch(e){}return r;};
 if(typeof oSet==='function')LW.setOn=function(){var r=oSet.apply(this,arguments);try{onChange();}catch(e){}return r;};
 if(D&&D.addEventListener){
  D.addEventListener('click',onClick,false);D.addEventListener('visibilitychange',onVis,false);
  if(D.readyState==='loading'){try{D.addEventListener('DOMContentLoaded',function(){try{onChange();}catch(e){}},{once:true});}catch(e){}}
 }
 try{onChange();}catch(e){}
}
var V3={
 version:'living-v3',
 newsOf:newsOf,moodOf:moodOf,recoOf:recoOf,ctxOf:ctxOf,ctxFromS:ctxFromS,keyOf:keyOf,holi:holi,rix:rix,SLOT:SLOT,
 isOn:function(){return !!(LW&&LW.isOn());},
 isExpanded:function(){return !!V.exp;},
 setExpanded:function(v){V.exp=!!v;if(LW&&LW.isOn()&&RT.ctx)paint(RT.ctx,RT.key);return V.exp;},
 toggleExpanded:function(){return V3.setExpanded(!V.exp);},
 refresh:function(){try{onChange();}catch(e){}},
 corpus:function(){
  var seen={},out=[],k,i,a,q;
  function add(x){for(q=0;q<x.length;q++){if(!seen[x[q]]){seen[x[q]]=1;out.push(x[q]);}}}
  for(k in HERO)add(HERO[k]);
  for(k in WXN){a=WXN[k];if(Object.prototype.toString.call(a)==='[object Array]')add(a);else for(i in a)add(a[i]);}
  for(k in SS)add(SS[k]);add([GEN]);
  return out;
 },
 state:function(){
  var el=RT.el,card=RT.card,badge=D?ge('ow-env-badge'):null;
  return {version:'living-v3',on:!!(LW&&LW.isOn()),expanded:!!V.exp,attached:!!(el&&el.isConnected),cardOpen:!!(card&&card.isConnected),
   badgeLinked:!!(el&&el.isConnected&&el.previousSibling===badge),badgeText:badge?badge.textContent:'',news:RT.news,key:RT.key,
   ctx:RT.ctx?{se:RT.ctx.se,wt:RT.ctx.wt,ri:RT.ctx.ri,hd:RT.ctx.hd,hr:Math.round((RT.ctx.hr||0)*100)/100,zone:RT.ctx.zone,dow:RT.ctx.dow}:null,
   mood:RT.mood,reco:RT.reco,obs:!!RT.obs,paints:RT.paints||0,updates:RT.updates||0,timers:0,wired:RT.wired,tickerText:el?(el.textContent||''):''};
 }
};
root.RW_LIVING_V3=V3;
/* [B301] 오픈월드 맵의 동네 소식 티커(#ow-lv3-news)·카드(#ow-lv3-card) 제거 — wire()를 호출하지 않아 DOM 레이어를 비활성화한다.
   공개 API(newsOf·moodOf·recoOf·ctxOf·ctxFromS·SLOT·corpus)는 그대로 남아 RW NEWS 전체 뉴스 시트(b301LivingInfo)에서 사용. */
})(typeof window!=='undefined'?window:this);
