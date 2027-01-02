/* [B315] 💼 직속 심복 카드 소속·직업·보직 실시간 1줄 (RW_SUB_AFFIL_B315)
 *  - 사용자 요청: 직속 심복 카드에 "어디 소속돼 있거나 뭔가를 하고 있으면" 그 소속·직업·보직을 반영.
 *  - 우선순위: ① 현직 공직(node.office 임기 유효) → ② 기업/공공기관/부처 재직(node.career · B309 직급/보직 분리) → ③ 미취업 대기.
 *  - 실시간: 상태를 캐시하지 않고 호출 시점의 s.proxyPol.nodes[sub.uid].office / .career 를 그대로 읽는다.
 *    (승진·이직·특채·자리 승계·자녀 승계 후 다음 렌더에 즉시 반영 · 별도 메모 없음)
 *  - app.js 훅 2곳: famB308Row(슬림 요약 행 2번째 줄) · famSubord(상세 카드 헤더 아래 1줄). */
(function(root){'use strict';
var VERSION='b315-1.0.0';
function LC(){return root.RW_LINE_CAREER||null;}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function nodeOf(s,sub){
 try{
  if(sub&&sub.uid&&s&&s.proxyPol&&s.proxyPol.nodes)return s.proxyPol.nodes[sub.uid]||null;
  if(sub&&sub.depth)return sub;
 }catch(e){}
 return null;
}
function careerOf(node){
 var lc=LC();
 try{if(lc&&lc.careerOf)return lc.careerOf(node);}catch(e){}
 var c=node&&node.career;return (c&&c.track)?c:null;
}
/* 소속·직업·보직 한 줄 계산 — 순수 함수(상태 캐시 0). */
function affilOfNode(s,node,sub){
 if(!node)return {kind:'none',icon:'⏳',text:'⏳ 미취업 · 대기 중',org:'',rank:'',post:'',level:0,parachute:false};
 var now=(s&&s.clock)||0;
 /* ① 현직 공직 — 임기 유효(until > now)할 때만 우선 표시 */
 if(node.office&&now<(node.office.until||0)){
  var o=node.office,oIcon=o.icon||'🏛️';
  var oLbl=(o.regionName?o.regionName+' ':'')+(o.label||'공직');
  return {kind:'office',icon:oIcon,text:oIcon+' '+oLbl,org:o.regionName||'',rank:o.label||'',post:'',level:0,parachute:false,until:o.until||0};
 }
 /* ② 기업/공공기관/부처 재직 — B309 직급(rankNameOf) · 보직(postOf) 분리 표기 그대로 */
 var c=careerOf(node);
 if(c&&c.track){
  var lc=LC(),rank='',post='',org='',icon='🏢';
  try{if(lc&&lc.rankNameOf)rank=lc.rankNameOf(c)||'';}catch(e1){}
  try{post=(lc&&lc.postOf)?(lc.postOf(c)||''):(c.post||'');}catch(e2){post=c.post||'';}
  if(c.track==='diplo'){icon='🌐';org='외교부';}
  else if(c.track==='legal'){icon='⚖️';org='검찰청';}
  else{
   icon=(c.track==='pubcorp')?'🏛️':'🏢';
   try{if(lc&&lc.careerView){var v=lc.careerView(s,node);if(v&&v.entityName)org=v.entityName;}}catch(e3){}
   if(!org){try{var r=(lc&&lc.entityRef)?lc.entityRef(c):null;if(r&&r.name)org=r.name;}catch(e4){}}
   if(!org)org=c.corpName||'';
  }
  var txt=icon+' '+(org?org+' · ':'')+rank+(post?' ('+post+')':'');
  var para=!!(c.hireKind==='parachute'); /* 🪂 비리 특채(낙하산) */
  if(para)txt+=' 🪂';
  return {kind:'career',icon:icon,text:txt,org:org,rank:rank,post:post,track:c.track,level:+c.level||0,parachute:para};
 }
 /* ③ 둘 다 없음 — 기존 대표이사 역할만 별도 표기, 그 외 미취업 대기 */
 if(sub&&sub.companyRole){
  return {kind:'ceo',icon:'🏢',text:'🏢 내 회사 대표이사',org:'내 회사',rank:'대표이사',post:'',level:0,parachute:false};
 }
 return {kind:'none',icon:'⏳',text:'⏳ 미취업 · 대기 중',org:'',rank:'',post:'',level:0,parachute:false};
}
function affilOf(s,sub){return affilOfNode(s,nodeOf(s,sub),sub);}
function attrsOf(a){
 return ' data-b315-kind="'+esc(a.kind)+'"'+(a.track?' data-b315-track="'+esc(a.track)+'"':'')+' data-b315-level="'+(a.level||0)+'"'+(a.post?' data-b315-post="'+esc(a.post)+'"':'');
}
/* 슬림 요약 행(famB308Row) 2번째 줄 — 한 줄 말줄임 */
function lineHtml(s,sub){
 try{
  var a=affilOf(s,sub);
  return '<span class="s308-job"'+attrsOf(a)+' title="'+esc(a.text)+'">'+esc(a.text)+'</span>';
 }catch(e){return '';}
}
/* 상세 카드(famSubord) 1줄 */
function cardHtml(s,sub){
 try{
  var a=affilOf(s,sub);
  return '<div class="sub-job-b315" data-b315-card-job="1"'+attrsOf(a)+'>'+esc(a.text)+'</div>';
 }catch(e){return '';}
}
var API={v:VERSION,affilOf:affilOf,affilOfNode:affilOfNode,lineHtml:lineHtml,cardHtml:cardHtml,_t:{nodeOf:nodeOf,careerOf:careerOf}};
root.RW_SUB_AFFIL_B315=API;
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
