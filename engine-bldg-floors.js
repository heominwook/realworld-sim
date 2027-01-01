/* [BF-DRY] 🏢 복합 건물(층별 입점) 경량 엔진 — 한 건물 안에 층별(B1·1F·2F·3F…) 매장·시설을 둔다.
 * 독립 모듈(engine-bldg-floors.js 1개): 백화점(dept_store) · 복합 스포츠센터(sports_complex) · 근린 상가(neighborhood_plaza)
 *  - 원칙: 새 경제·새 액션을 만들지 않는다. 기존 생활 탭·명품 모듈(RW_LUXURY)·매장(storeBuyClothes/storeBuyDaily)·
 *    병원·카페(rpgAct)·식사(eat)·자기계발(selfdev)·웰니스(wellness)·스포츠(exercise) 의 "같은 액션"과 렌더러를 그대로 재사용한다.
 *  - 그래서 이 층에서 누른 것과 생활 탭에서 누른 것은 같은 상태(s)를 바꾼다. 기존 액션은 삭제하지 않는다.
 *  - 진입: 맵(오픈월드 RPG 마을)에서 건물 문 앞 → [🚪 들어가기] → 이 모듈의 층별 선택 카드가 열린다.
 *  - app.js 훅(최소 침습 · [BF-DRY] 마커로 검색):
 *      ① interiorOverlayHtml 1줄(RW_BLDG_FLOORS.isComplex → overlayHtml)
 *      ② handleAction 액션 체인 1줄(bldgFloorsAct)
 *      ③ attach 1블록(앱 내부 렌더러 7개를 H로 전달 — storeClothesCard·storeDailyOpt·storeDailyBar·shopList·wellnessRoutineRow·selfdevRoutineRow·sportSlim)
 *      ④ 생활 탭 [🗺️ 맵에서 방문하기] 링크 3곳(lifeLinksHtml)
 *  - 클린 빌드 규칙 준수: 새 유해 요소를 추가하지 않는다(기존 깨끗한 시설만 층별로 배치).
 */
(function(root){
'use strict';
var VERSION='bf-dry-1.0.0';
var MARK='[BF-DRY]';

var H=null;                 /* app.js attach 로 받은 내부 렌더러(앱 IIFE 내부 함수) */
var ST={floor:{},lastLuxView:''};

/* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function LIFE(){return root.RW_LIFE||{};}
function APP(){return root.RW_APP||null;}
function LUX(){return root.RW_LUXURY||null;}
function ESC(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function won(n){try{if(H&&H.fmtWon)return H.fmtWon(n);}catch(e){}try{return Math.round(+n||0).toLocaleString('ko-KR')+'원';}catch(e2){return String(n)+'원';}}
function price(s,base){try{var sim=SIM();if(sim&&sim.priceOf)return Math.max(0,Math.round(sim.priceOf(s,base)));}catch(e){}return Math.max(0,Math.round(+base||0));}
function toast(msg){try{if(H&&H.toast)return H.toast(msg);}catch(e){}try{var app=APP();if(app&&app.toast)app.toast(msg);}catch(e2){}}
function refresh(){try{if(H&&H.afterAction)return H.afterAction();}catch(e){}try{var app=APP();if(app&&app.renderScreen){app.renderScreen();if(app.updateHUD)app.updateHUD();}}catch(e2){}}

function injectCss(){
  try{
    if(typeof document==='undefined'||!document.head)return;
    if(document.getElementById('bf-dry-css'))return;
    var st=document.createElement('style');st.id='bf-dry-css';
    st.textContent=
      '#ow-root.store-b105.bf-bldg #map.ow-canvas{display:block!important;order:1;flex:0 0 auto!important;min-height:0;height:48.8vw!important;width:100%}'+
      '#ib-panel.bf-panel{padding-top:0}'+
      '.bf-pick{position:sticky;top:0;z-index:4;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px 0 7px;margin:0 -2px 2px;background:var(--ground);box-shadow:0 8px 10px -8px rgba(0,0,0,.55)}'+
      '.bf-fl{display:flex;align-items:center;gap:6px;min-height:54px;padding:5px 7px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:var(--fill);color:var(--text);text-align:left;min-width:0;cursor:pointer}'+
      '.bf-fl:active{transform:scale(.98)}'+
      '.bf-fl.wide{grid-column:1 / -1}'+
      '.bf-fl.on{border-color:var(--key);background:var(--key);color:var(--on-key);box-shadow:0 2px 10px rgba(0,0,0,.28)}'+'.bf-fl.on .bf-fl-l small{color:var(--on-key);opacity:.78}'+
      '.bf-fl-c{flex:0 0 auto;min-width:36px;height:32px;padding:0 5px;border-radius:9px;background:var(--fill2);color:var(--key);font-size:14px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;letter-spacing:-.02em}'+
      '.bf-fl.on .bf-fl-c{background:rgb(12 24 38 / .14);color:var(--on-key)}'+
      '.bf-fl-l{display:flex;flex-direction:column;min-width:0;flex:1 1 auto;gap:1px}'+
      '.bf-fl-l b{font-size:12px;font-weight:800;line-height:1.22;white-space:normal;overflow:visible;text-overflow:clip;word-break:keep-all;overflow-wrap:anywhere}'+
      '.bf-fl-l small{font-size:10px;font-weight:700;line-height:1.22;color:var(--quiet);white-space:normal;overflow:visible;text-overflow:clip;word-break:keep-all;overflow-wrap:anywhere}'+
      '.bf-fl-on{flex:0 0 auto;font-size:12px;font-weight:900;color:var(--key)}'+'.bf-fl.on .bf-fl-on{color:var(--on-key)}'+
      '.bf-floor-h{display:flex;align-items:center;gap:8px;padding:6px 2px 3px}'+
      '.bf-floor-code{flex:0 0 auto;min-width:42px;height:34px;padding:0 8px;border-radius:10px;background:var(--fill2);color:var(--key);font-size:15px;font-weight:900;display:inline-flex;align-items:center;justify-content:center}'+
      '.bf-floor-t{display:flex;flex-direction:column;min-width:0}'+
      '.bf-floor-t b{font-size:14px;font-weight:800;line-height:1.3;color:var(--text)}'+
      '.bf-floor-t small{font-size:11px;font-weight:600;color:var(--quiet);line-height:1.3}'+
      '.bf-note{margin:4px 0 6px;font-size:11.5px;line-height:1.5;font-weight:600;color:var(--quiet)}'+
      '.bf-sec{margin:12px 0 5px;font-size:12px;font-weight:800;color:var(--key);letter-spacing:-.01em}'+
      '.bf-stat{margin:4px 0 5px;font-size:11.5px;font-weight:700;color:var(--quiet)}'+
      '.bf-stat b{color:var(--text)}'+
      '.bf-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}'+
      '.bf-grid2 .btn{min-height:52px;padding:5px 6px;font-size:12px;line-height:1.25;white-space:normal;word-break:keep-all;overflow-wrap:anywhere}'+
      '.bf-grid2 .btn small{font-size:10.5px}'+
      '.bf-row .d{line-height:1.4}'+
      '.bf-row .r .btn{min-height:44px}'+
      '.bf-lux .card{margin:0;background:var(--card);border-radius:16px}'+
      '.bf-lux #lux223-card{padding:12px}'+
      '.bf-foot-note{margin:10px 0 2px;font-size:10.5px;line-height:1.5;font-weight:600;color:var(--faint)}'+
      '.bf-life-link{margin-top:8px;padding:8px 10px;border-radius:12px;background:var(--fill)}'+
      '.bf-life-t{font-size:12.5px;font-weight:800;color:var(--key)}'+
      '.bf-life-d{font-size:11px;font-weight:600;color:var(--quiet);margin:2px 0 6px}'+
      '.bf-life-link .btn{width:100%;min-height:44px;font-size:12.5px}'+
      '.bf-empty{padding:12px;border-radius:12px;background:var(--fill);color:var(--quiet);font-size:12px;font-weight:700;text-align:center}';
    document.head.appendChild(st);
  }catch(e){}
}

/* ─────────────────────────── 복합 건물 정의 ─────────────────────────── */
var BUILDINGS={
  dept_store:{
    id:'dept_store',icon:'🏛️',name:'루미에르백화점',full:'백화점 「루미에르백화점」',
    badge:'복합 5층',entry:'1F',
    floors:[
      {id:'B1',icon:'🍜',name:'푸드코트',sum:'비빔밥·파스타·스테이크·델리 카페'},
      {id:'1F',icon:'💎',name:'명품 부티크',sum:'부티크·웨이팅·오픈런 드로우'},
      {id:'2F',icon:'👗',name:'의류·패션',sum:'캐주얼·정장·아우터 등급 0~3'},
      {id:'3F',icon:'✨',name:'하이엔드 패션·뷰티',sum:'명품 의류 4~5 · 뷰티·가전'},
      {id:'4F',icon:'🔎',name:'리셀·감정소',sum:'리셀 매물·정품 감정·매각'}
    ]
  },
  sports_complex:{
    id:'sports_complex',icon:'🏟️',name:'스포츠허브',full:'복합 스포츠센터 「스포츠허브」',
    badge:'복합 3층',entry:'1F',
    floors:[
      {id:'1F',icon:'🏋️',name:'안내·헬스장',sum:'웨이트·유산소·PT·그룹 수업'},
      {id:'2F',icon:'🏊',name:'수영장·복싱·격투기',sum:'수영·복싱·스파링·도장'},
      {id:'3F',icon:'🏅',name:'스포츠 훈련·선수반',sum:'18종목 1~9단·체력검정·사격·양궁'}
    ]
  },
  neighborhood_plaza:{
    id:'neighborhood_plaza',icon:'🏬',name:'다온플라자',full:'근린 상가 「다온플라자」',
    badge:'복합 3층',entry:'1F',
    floors:[
      {id:'1F',icon:'🏪',name:'편의점·카페',sum:'24올데이 편의점 · 카페'},
      {id:'2F',icon:'🏥',name:'병원·약국',sum:'진료·검진·수액·상비약'},
      {id:'3F',icon:'📚',name:'스터디·학원',sum:'자습실·독서·어학·자격증·세미나'}
    ]
  }
};

function isComplex(placeId){return !!(placeId&&BUILDINGS[placeId]);}
function floorOf(b,fid){if(!b)return null;for(var i=0;i<b.floors.length;i++){if(b.floors[i].id===fid)return b.floors[i];}return null;}
function floorNow(b){var cur=b&&ST.floor[b.id];if(cur&&floorOf(b,cur))return cur;return (b&&b.entry)||(b&&b.floors[0]&&b.floors[0].id)||'';}

/* ─────────────────────────── 작은 UI 조각 ─────────────────────────── */
function btn(a,attrs,label,sub,cls){
  var at='',k;
  if(attrs){for(k in attrs){if(!Object.prototype.hasOwnProperty.call(attrs,k))continue;var v=attrs[k];if(v==null)continue;at+=' data-'+k+'="'+ESC(v)+'"';}}
  return '<button type="button" class="btn '+(cls||'col')+'" data-a="'+ESC(a)+'"'+at+'>'+label+(sub?'<small>'+sub+'</small>':'')+'</button>';
}
function sec(t){return '<div class="bf-sec">'+t+'</div>';}
function itemRow(icon,nameHtml,descHtml,rightHtml){
  return '<div class="item bf-row"><div class="l"><div class="t">'+icon+' '+nameHtml+'</div><div class="d">'+descHtml+'</div></div><div class="r">'+rightHtml+'</div></div>';
}
function emptyBox(t){return '<div class="bf-empty">'+t+'</div>';}

/* ─────────────────────────── 층 선택 카드 (공통 껍데기) ─────────────────────────── */
function floorPickerHtml(b,cur){
  var n=b.floors.length;
  var h='<div class="bf-pick" role="tablist" aria-label="'+ESC(b.name)+' 층 선택">';
  b.floors.forEach(function(f,i){
    var on=(f.id===cur);
    var wide=(n%2===1&&i===n-1);
    h+='<button type="button" class="bf-fl'+(on?' on':'')+(wide?' wide':'')+'" role="tab" aria-selected="'+(on?'true':'false')+'" id="bf-fl-'+ESC(f.id)+'" data-a="bldgFloor" data-place="'+ESC(b.id)+'" data-floor="'+ESC(f.id)+'">'
      +'<span class="bf-fl-c">'+ESC(f.id)+'</span>'
      +'<span class="bf-fl-l"><b>'+f.icon+' '+ESC(f.name)+'</b><small>'+ESC(f.sum||'')+'</small></span>'
      +(on?'<span class="bf-fl-on" aria-hidden="true">✓</span>':'')
      +'</button>';
  });
  return h+'</div>';
}

function overlayHtml(s,p,placeId){
  var b=BUILDINGS[placeId];
  if(!b||!s||!p)return '';
  try{injectCss();}catch(e){}
  var fid=floorNow(b), fl=floorOf(b,fid)||b.floors[0];
  var h='';
  h+='<div class="ib-top bf-top" id="bf-top">'
    +'<span class="ib-top-t">'+(fl?fl.icon:b.icon)+' '+ESC(b.name)+'</span>'
    +'<span class="ib-badge">'+ESC(b.badge)+'</span>'
    +'<span class="ib-top-s" aria-hidden="true"></span>'
    +'<button type="button" class="btn ib-exit" data-a="owExitBuilding" aria-label="'+ESC(b.name)+' 밖으로 나가기">🚶 나가기</button>'
    +'</div>';
  h+='<div class="ib-panel bf-panel" id="ib-panel" data-bldg="'+ESC(b.id)+'" data-bldg-floor="'+ESC(fid)+'">';
  h+=floorPickerHtml(b,fid);
  h+='<div class="bf-floor" id="bf-floor" data-floor="'+ESC(fid)+'">';
  h+='<div class="bf-floor-h"><span class="bf-floor-code">'+ESC(fid)+'</span><div class="bf-floor-t"><b>'+(fl.icon)+' '+ESC(fl.name)+'</b><small>'+ESC(fl.sum||'')+'</small></div></div>';
  try{h+=renderFloor(s,p,b,fid);}catch(eR){h+='<div class="bf-empty">이 층을 표시하는 중 문제가 생겼습니다.</div>';}
  h+='</div>';
  h+='<div class="bf-foot-note">🏢 한 건물에 층별로 입점한 복합 시설 — 층을 바꾸면 같은 건물 안에서 다른 매장·시설을 바로 이용합니다.</div>';
  h+='</div>';
  return h;
}

/* ─────────────────────────── 층별 내용 ─────────────────────────── */
function renderFloor(s,p,b,fid){
  if(b.id==='dept_store'){
    if(fid==='B1')return deptFoodCourt(s,p);
    if(fid==='1F')return luxFloor(s,p,b.id,'1F');
    if(fid==='2F')return deptClothes(s,p,2);
    if(fid==='3F')return deptClothes(s,p,3);
    if(fid==='4F')return luxFloor(s,p,b.id,'4F');
  }
  if(b.id==='sports_complex'){
    if(fid==='1F')return sportsGym(s,p);
    if(fid==='2F')return sportsPoolCombat(s,p);
    if(fid==='3F')return sportsTraining(s,p);
  }
  if(b.id==='neighborhood_plaza'){
    if(fid==='1F')return plazaStoreCafe(s,p);
    if(fid==='2F')return plazaHospital(s,p);
    if(fid==='3F')return plazaStudy(s,p);
  }
  return emptyBox('준비 중인 층입니다.');
}

/* 백화점 B1 — 푸드코트 (기존 eat / rpgAct 카페 재사용) */
function deptFoodCourt(s,p){
  var L=LIFE();
  var want=['bibimbap','pasta','salad','chicken','steak','fine'];
  var byId={};(L.FOODS||[]).forEach(function(f){byId[f.id]=f;});
  var h='<div class="bf-note">🍜 테이블에 앉아 바로 식사합니다 · 20분 소요 · 생활 탭 [식사]와 같은 기록에 반영됩니다.</div>';
  h+='<div class="list">';
  want.forEach(function(id){
    var f=byId[id];if(!f)return;
    var px=price(s,f.price||0);
    var d=ESC((f.kcal||0)+'kcal · 허기 +'+(f.hunger||0)+(f.stress?' · 스트레스 '+f.stress:'')+(f.health?' · 건강 +'+f.health:'')+(f.charmToday?' · 매력 +'+f.charmToday:''));
    h+=itemRow('🍽️',ESC(f.name),d,btn('eat',{food:id},'먹기',px?won(px):'무료','col primary'));
  });
  h+='</div>';
  h+=sec('☕ 델리 카페 — 커피·디저트·카공');
  h+='<div class="bf-grid2">'
    +btn('rpgAct',{place:'cafe',act:'coffee'},'☕ 아메리카노','4,500원 · 피로 +12')
    +btn('rpgAct',{place:'cafe',act:'latte'},'🥛 라떼·디저트','6,500원 · 스트레스 -6')
    +btn('rpgAct',{place:'cafe',act:'study'},'📖 카공 2시간','지식·학업 숙련도↑')
    +'</div>';
  h+='<div class="bf-foot-note">표시가는 물가연동 · 결제·효과는 기존 식사·카페 기능 그대로 적용됩니다.</div>';
  return h;
}

/* 백화점 1F·4F — 명품 부티크 / 리셀·감정소 (RW_LUXURY.panelHtml 재사용) */
function defaultLuxTab(fid){return fid==='4F'?'resell':'boutique';}
function ensureLuxTab(placeId,fid){
  var lx=LUX();if(!lx||!lx.UI)return;
  var cur=placeId+'|'+fid;
  if(ST.lastLuxView===cur)return;
  ST.lastLuxView=cur;
  var allow=(fid==='4F')?['resell','collection']:['boutique','draw'];
  if(allow.indexOf(lx.UI.tab)<0)lx.UI.tab=defaultLuxTab(fid);
}
function luxFloor(s,p,placeId,fid){
  var lx=LUX();
  if(!lx||!lx.panelHtml)return emptyBox('명품 모듈을 불러오지 못했습니다.');
  ensureLuxTab(placeId,fid);
  var intro=(fid==='1F')
    ?'💎 1F 명품 부티크 — 브랜드 칩을 고르면 부티크 정가 구매·VIP 웨이팅·오픈런 드로우가 열립니다.'
    :'🔎 4F 리셀·감정소 — 오늘의 리셀 매물·정품 감정·케어·금고·매각. [👑 내 컬렉션] 탭에서 보유품 관리.';
  var html='';
  try{html=lx.panelHtml(s,p)||'';}catch(e){html=emptyBox('명품 패널을 표시하지 못했습니다.');}
  return '<div class="bf-note">'+intro+'</div><div class="bf-lux">'+html+'</div>';
}

/* 백화점 2F(등급 0~3)·3F(등급 4~5 + 백화점 뷰티·하이엔드·가전 카운터) */
function deptClothes(s,p,tier){
  var L=LIFE();
  var sd=(L.STORE_MAP||{}).dept_store||{placeId:'dept_store',kind:'both',clothesChannel:'dept',maxGrade:5,dailyChannel:'dept',dailyPriceMult:1.6,cats:['beauty','baby','luxury','work','tech','outdoor','hobby']};
  var list=(L.CLOTHES||[]).filter(function(cl){return tier===2?(cl.grade<=3):(cl.grade>=4);});
  var cl=p.clothes||{};
  var wearId=cl.wearing||'';
  var wearName=(wearId&&(L.CLOTHES_MAP||{})[wearId])?(L.CLOTHES_MAP[wearId].name||''):'기본복';
  var ownedN=(cl.owned&&cl.owned.length)||0;
  var h='';
  h+='<div class="bf-note">'+(tier===2
      ?'👗 2F 의류·패션 — 캐주얼·정장·아우터(등급 0~3). 구매 즉시 장롱에 들어가고 우리 집 장롱에서 갈아입습니다.'
      :'✨ 3F 하이엔드 패션·뷰티 — 명품 의류(등급 4~5)와 백화점 뷰티·하이엔드·가전 카운터.')+'</div>';
  h+='<div class="bf-stat">👔 보유 <b>'+ownedN+'벌</b> · 착용 중 <b>'+ESC(wearName)+'</b></div>';
  if(!H||!H.storeClothesCard){h+=emptyBox('매장 진열대를 불러오지 못했습니다.');}
  else{
    h+='<div class="st-grid'+(tier===3?' bf-st-light':'')+'">';
    var shown=0;
    list.forEach(function(c2){try{h+=H.storeClothesCard(s,p,sd,c2);shown++;}catch(e){}});
    h+='</div>';
    if(!shown)h+=emptyBox('표시할 의류가 없습니다.');
  }
  if(tier===3){
    h+=sec('🛍️ 백화점 카운터 — 뷰티·하이엔드·가전');
    if(!H||!H.storeDailyBar||!H.shopList||!H.storeDailyOpt){h+=emptyBox('카운터를 불러오지 못했습니다.');}
    else{
      try{
        var o=H.storeDailyOpt(sd);
        h+=H.storeDailyBar(s,sd,o)+'<div id="shop-list">'+H.shopList(s,o)+'</div>';
      }catch(eD){h+=emptyBox('카운터를 표시하지 못했습니다.');}
    }
    h+='<div class="bf-foot-note">카운터 상품도 기존 백화점 매장 구매(storeBuyDaily) 그대로 · 검색·카테고리 칩이 동작합니다.</div>';
  }else{
    h+='<div class="bf-foot-note">착용은 우리 집 장롱에서 — 구매한 옷은 장롱 [갈아입기]로 바로 입습니다.</div>';
  }
  return h;
}

/* 웰니스·자기계발 루틴 리스트(기존 렌더러 재사용) */
function findRoutine(container,id){
  if(!container)return null;
  if(container.ROUTINE_MAP&&container.ROUTINE_MAP[id])return container.ROUTINE_MAP[id];
  var list=container.ROUTINES||[];
  for(var i=0;i<list.length;i++){if(list[i]&&list[i].id===id)return list[i];}
  return null;
}
function wellListHtml(s,ids){
  if(!H||!H.wellnessRoutineRow)return emptyBox('운동 루틴을 불러오지 못했습니다.');
  var W=LIFE().WELLNESS||{};
  var out=[];
  ids.forEach(function(id){var r=findRoutine(W,id);if(r)out.push(r);});
  if(!out.length)return emptyBox('표시할 루틴이 없습니다.');
  return '<div class="list">'+out.map(function(r){try{return H.wellnessRoutineRow(s,r,{stack:true});}catch(e){return '';}}).join('')+'</div>';
}
function selfdevListHtml(s,ids){
  if(!H||!H.selfdevRoutineRow)return emptyBox('자기계발 루틴을 불러오지 못했습니다.');
  var SD=LIFE().SELFDEV||{};
  var out=[];
  ids.forEach(function(id){var r=findRoutine(SD,id);if(r)out.push(r);});
  if(!out.length)return emptyBox('표시할 루틴이 없습니다.');
  return '<div class="list">'+out.map(function(r){try{return H.selfdevRoutineRow(s,r,{stack:true});}catch(e){return '';}}).join('')+'</div>';
}

/* 스포츠센터 1F — 안내·헬스장 */
function sportsGym(s,p){
  var h='<div class="bf-note">🏋️ 안내 데스크·헬스장 — 웨이트·유산소·PT·그룹 수업. 회원권 구독과 오늘 출석은 이 층에서 합니다.</div>';
  h+=wellListHtml(s,['gymLocal','gym24','pt1on1','pilatesYoga','crossfit','runCrew','homeGym']);
  h+='<div class="bf-foot-note">운동은 하루 1회 · 루틴 구독·출석은 생활 탭 [운동·스포츠 훈련]과 같은 기록으로 이어집니다.</div>';
  return h;
}

/* 스포츠센터 2F — 수영장·복싱·격투기 */
function sportsPoolCombat(s,p){
  var h='<div class="bf-note">🏊 2F 수영장·복싱·격투기 — 수영 자유이용·강습, 복싱, 스파링·도장·검도·호신술.</div>';
  h+=sec('🏊 수영장');
  h+=wellListHtml(s,['poolFree','poolClass']);
  h+=sec('🥊 복싱·격투기·무술');
  h+=wellListHtml(s,['boxing']);
  h+=selfdevListHtml(s,['sparring','dojang','kendo','selfDefense']);
  h+='<div class="bf-foot-note">수영·복싱은 웰니스 루틴, 스파링·도장·검도·호신술은 무술 루틴(부상 위험 별도)입니다.</div>';
  return h;
}

/* 스포츠센터 3F — 종목별 스포츠 훈련·선수반 */
function sportsTraining(s,p){
  var h='<div class="bf-note">🏅 3F 스포츠 훈련·선수반 — 18종목 숙련도 1~9단. 주력 종목을 고르고 1·2시간 훈련합니다.</div>';
  if(H&&H.sportSlim){try{h+=H.sportSlim(s,p);}catch(e){h+=emptyBox('스포츠 훈련판을 표시하지 못했습니다.');}}
  else h+=emptyBox('스포츠 훈련판을 불러오지 못했습니다.');
  h+=sec('🎯 선수반·특기 훈련 — 체력검정·사격·양궁');
  h+=selfdevListHtml(s,['fitnessTest','shootingRange','archeryClub']);
  return h;
}

/* 근린 상가 1F — 편의점·카페 */
function plazaStoreCafe(s,p){
  var L=LIFE();
  var h='<div class="bf-note">🏪 24올데이 편의점 — 간편식·에너지음료·상비 소품을 바로 구매합니다.</div>';
  h+='<div class="list">';
  (L.CONVENIENCE_ITEMS||[]).forEach(function(it){
    var base=it.price||0;
    if(it.kind==='food'){var fm=(L.FOOD_MAP||{})[it.foodId];if(fm)base=fm.price||base;}
    var px=price(s,base);
    h+=itemRow(it.icon||'🛒',ESC(it.name),ESC(it.desc||''),btn('rpgStoreBuy',{id:it.id},'구매',won(px),'col primary'));
  });
  h+='</div>';
  h+=sec('☕ 카페 — 커피·디저트·카공');
  h+='<div class="bf-grid2">'
    +btn('rpgAct',{place:'cafe',act:'coffee'},'☕ 아메리카노','4,500원 · 피로 +12')
    +btn('rpgAct',{place:'cafe',act:'latte'},'🥛 라떼·디저트','6,500원 · 스트레스 -6')
    +btn('rpgAct',{place:'cafe',act:'study'},'📖 카공 2시간','지식·학업 숙련도↑')
    +'</div>';
  return h;
}

/* 근린 상가 2F — 병원·약국 */
function plazaHospital(s,p){
  var L=LIFE();
  var h='<div class="bf-note">🏥 2F 병원·약국 — 진료·건강검진·시술·수액은 병원 창구에서, 상비약·영양제는 약국에서.</div>';
  h+=sec('🩺 병원 창구');
  h+='<div class="bf-grid2">'
    +btn('rpgAct',{place:'hospital',act:'treat'},'🩺 진료 받기','건강 +2 · 스트레스 -3 · 5만원(건보)')
    +btn('rpgAct',{place:'hospital',act:'checkup'},'📋 건강검진','건강 +1.5 · 뷰티 +1 · 10만원')
    +btn('rpgAct',{place:'hospital',act:'plastic'},'💉 성형·피부 시술','뷰티 +8 · 매력↑ · 100만원')
    +'</div>';
  h+=sec('💧 수액·회복');
  h+='<div class="list">';
  (L.IV_TREATMENTS||[]).forEach(function(iv){
    var px=price(s,iv.cost||0);
    var sub=(iv.insured?'건보 70% · ':'비급여 · ')+won(px)+(iv.minutes?' · '+iv.minutes+'분':'');
    h+=itemRow(iv.icon||'💧',ESC(iv.short||iv.name),ESC(iv.desc||''),btn('rpgAct',{place:'hospital',act:iv.id},'투여',sub,'col primary'));
  });
  h+='</div>';
  h+=sec('🩺 건강검진 루틴');
  var health=((L.WELLNESS&&L.WELLNESS.ROUTINES)||[]).filter(function(r){return r&&r.cat==='health';}).map(function(r){return r.id;});
  h+=wellListHtml(s,health);
  h+=sec('💊 약국 — 상비약·영양제');
  var meds=((L.DAILY_ITEMS)||[]).filter(function(it){return it&&it.cat==='med';});
  if(!meds.length)h+=emptyBox('표시할 상비약이 없습니다.');
  else{
    h+='<div class="list">';
    meds.forEach(function(it){
      var px=price(s,it.price||0);
      var fx=it.fx&&it.fx.health?('건강 +'+it.fx.health):'';
      var d=(fx?fx+' · ':'')+(it.days>=9999?'영구 보유':'약 '+(it.days||0)+'일분');
      h+=itemRow('💊',ESC(it.name),d,btn('x3day',{kind:'buy',arg:it.id,arg2:'1'},'구매',won(px),'col primary'));
    });
    h+='</div>';
    h+='<div class="bf-foot-note">약국 구매는 생활 탭 [일상 소품]과 같은 처리로 기록됩니다 — 구매 즉시 보유.</div>';
  }
  return h;
}

/* 근린 상가 3F — 스터디·학원 */
function plazaStudy(s,p){
  var L=LIFE();
  var h='<div class="bf-note">📚 3F 스터디·학원 — 자습실·독서클럽·도서관 정기권·어학원·인강·부트캠프·세미나.</div>';
  h+='<div class="bf-grid2">'
    +btn('rpgAct',{place:'edu',act:'study'},'📖 자습실 공부 1시간','지식·학업 숙련도↑')
    +'</div>';
  var study=((L.SELFDEV&&L.SELFDEV.ROUTINES)||[]).filter(function(r){return r&&r.cat==='study';}).map(function(r){return r.id;});
  h+=sec('🎓 학원·스터디 프로그램 ('+study.length+'종)');
  h+=selfdevListHtml(s,study);
  h+='<div class="bf-foot-note">지식 미터가 100이면 취업 서류·승진 시험에 보너스 — 생활 탭 자기계발과 같은 기록입니다.</div>';
  return h;
}

/* ─────────────────────────── 액션: 층 이동 / 맵에서 방문 ─────────────────────────── */
function act(a,el){
  var d=(el&&el.dataset)||{};
  if(a==='bldgFloor'){
    var place=d.place,floor=d.floor,b=BUILDINGS[place];
    if(!b||!floorOf(b,floor))return false;
    ST.floor[place]=floor;
    if(place==='dept_store'){
      try{var lx=LUX();if(lx&&lx.UI)lx.UI.tab=defaultLuxTab(floor);ST.lastLuxView=place+'|'+floor;}catch(e0){}
    }
    var app=APP();if(app&&app.UI)app.UI._rpgKey='';
    refresh();
    return true;
  }
  if(a==='bldgGo'){
    goVisit(d.place,d.floor);
    return true;
  }
  return false;
}

/* 생활 탭 [🗺️ 맵에서 방문하기] — 기존 액션을 지우지 않고 복합 건물로 연결만 한다. */
function goVisit(placeId,floor){
  var app=APP(),sim=SIM(),MAP=root.RW_MAP||null;
  var s=sim&&sim.state,A=sim&&sim.actions;
  if(!s||!s.player||!app||!isComplex(placeId))return false;
  if(floor)ST.floor[placeId]=floor;
  var b=BUILDINGS[placeId];
  if(s.player&&s.player.prisonUntil&&s.player.prisonUntil>s.clock){toast('수감 중에는 이동할 수 없습니다');return false;}
  try{if(s.playerPos&&s.playerPos.insidePlace&&A&&A.exitBuilding)A.exitBuilding();}catch(e0){}
  app.UI.tab='world';app.UI.dirty=true;
  try{if(MAP&&MAP.isRpgTown&&!MAP.isRpgTown()&&MAP.enterRpgTown&&MAP.mode!=='prison')MAP.enterRpgTown(s.player.regionId);}catch(e1){}
  app.UI._rpgKey='';
  try{if(app.renderScreen)app.renderScreen();if(app.updateHUD)app.updateHUD();}catch(e2){}
  try{
    var lay=(MAP&&MAP.rpgLayoutForRegion)?MAP.rpgLayoutForRegion(s.player.regionId,s):null;
    var found=null;
    if(lay&&lay.buildings){lay.buildings.forEach(function(x){if(x.placeId===placeId)found=x;});}
    if(found&&MAP.rpgWalkToPlace){
      MAP.rpgWalkToPlace(placeId,s);
      app.UI._rpgKey='';
      toast('🚶 '+(b?b.name:'건물')+' 문 앞으로 이동 — 🚪 들어가기로 입장하세요');
    }else if(A&&A.enterBuilding){
      var r=A.enterBuilding(placeId,s.player.regionId);
      if(r&&r.ok===false){toast(r.msg||'입장할 수 없습니다');return false;}
      app.UI._rpgKey='';
      try{if(app.renderScreen)app.renderScreen();if(app.updateHUD)app.updateHUD();}catch(e3){}
      toast('🚪 '+(b?b.full:placeId)+' 안으로 들어갔습니다');
    }else{toast('🗺️ 동네 지도에서 건물을 찾아가세요');}
  }catch(e4){try{toast('길 안내를 불러오지 못했습니다');}catch(e5){}}
  try{if(MAP&&MAP.invalidate)MAP.invalidate();}catch(e6){}
  return true;
}

/* 생활 탭에 끼워 넣는 [🗺️ 맵에서 방문하기] 링크 블록 */
var LIFE_LINKS={
  sport:{place:'sports_complex',floor:'1F',title:'🏟️ 복합 스포츠센터 「스포츠허브」',desc:'1F 헬스장 · 2F 수영장·복싱·격투기 · 3F 종목별 훈련·선수반',label:'🗺️ 스포츠허브 가기'},
  lux:{place:'dept_store',floor:'1F',title:'🏛️ 백화점 「루미에르백화점」',desc:'1F 명품 부티크·웨이팅·오픈런 드로우 · 4F 리셀·감정소·내 컬렉션',label:'🗺️ 루미에르백화점 가기'},
  clothes:{place:'dept_store',floor:'2F',title:'🏛️ 백화점 「루미에르백화점」 2~3F',desc:'2F 의류·패션 · 3F 하이엔드 패션·뷰티 카운터',label:'🗺️ 백화점 의류층 가기'}
};
function lifeLinksHtml(s,key){
  var k=LIFE_LINKS[key];if(!k)return '';
  return '<div class="bf-life-link" data-bf-link="'+ESC(key)+'"><div class="bf-life-t">'+k.title+'</div><div class="bf-life-d">'+k.desc+'</div><button type="button" class="btn primary" data-a="bldgGo" data-place="'+k.place+'" data-floor="'+k.floor+'">'+k.label+'</button></div>';
}

function attach(h){if(h&&typeof h==='object'){H=H||{};for(var k in h){if(Object.prototype.hasOwnProperty.call(h,k))H[k]=h[k];}}return !!H;}

try{injectCss();}catch(e0){}

root.RW_BLDG_FLOORS={
  v:VERSION,mark:MARK,
  BUILDINGS:BUILDINGS,isComplex:isComplex,floorNow:floorNow,floorOf:floorOf,
  overlayHtml:overlayHtml,act:act,goVisit:goVisit,lifeLinksHtml:lifeLinksHtml,attach:attach,
  _t:{ST:ST,floorPickerHtml:floorPickerHtml,deptFoodCourt:deptFoodCourt,luxFloor:luxFloor,deptClothes:deptClothes,sportsGym:sportsGym,sportsPoolCombat:sportsPoolCombat,sportsTraining:sportsTraining,plazaStoreCafe:plazaStoreCafe,plazaHospital:plazaHospital,plazaStudy:plazaStudy}
};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RW_BLDG_FLOORS;
})(typeof window!=='undefined'?window:globalThis);
