/* [B263] 대학원(석사 grad_m · 박사 grad_p) 전공 과목 라우팅
 * - 학부 B260 모듈(engine-major-courses.js · 112과정·545과목)은 무수정 유지.
 * - 로드 직후: 대학원 심화 공통 3과목(연구방법론·전공 세미나·학위논문연구)을 COURSE_MAP에 등록하고
 *   targetOf/idsForPlayer/summary를 감싸 대학원 재학 중에는 「본인 전공(학부 학과) 맞춤 과목 + 대학원 심화 과목」을 수강 과목으로 쓴다.
 * - 전공 판정: p.edu.major → 없으면 p.edu.degrees 최신 학위(사관학교 제외)의 majorId.
 * - 고교 이하(elem·mid·high)·학부(univ)·사관학교/경찰대는 기존 동작 그대로. */
(function(root){
'use strict';
var MC=root.RW_MAJOR_COURSES;
if(!MC||!MC.COURSE_MAP||!MC.idsOf||!MC.targetOf)return;
var VERSION='grad-mc-b263-20270101';
function Lref(){return root.RW_LIFE||null;}
function majorName(mid){var L=Lref();var m=L&&L.MAJOR_MAP&&L.MAJOR_MAP[mid];return m?m.name:(mid||'');}
var GRAD_CORE=[
 {id:'grad_research_method',name:'연구방법론',stat:'knowledge',yearHint:'대학원',desc:'연구 설계·표본·통계·질적 방법론으로 학위논문의 연구 방법을 설계한다.'},
 {id:'grad_seminar',name:'전공 세미나',stat:'charm',yearHint:'대학원',desc:'전공 최신 연구를 읽고 발표·토론하며 연구 문제를 다듬는다.'},
 {id:'grad_thesis_research',name:'학위논문연구',stat:'knowledge',yearHint:'대학원',desc:'지도교수 지도로 학위논문을 작성·심사받아 학술적 기여를 완성한다.'}
];
GRAD_CORE.forEach(function(c){
 if(!MC.COURSE_MAP[c.id])MC.COURSE_MAP[c.id]={id:c.id,name:c.name,stat:c.stat,yearHint:c.yearHint,desc:c.desc,majorId:'grad_core'};
});
var GRAD_CORE_IDS=GRAD_CORE.map(function(c){return c.id;});
function isGrad(p){return !!(p&&p.edu&&(p.edu.stage==='grad_m'||p.edu.stage==='grad_p'));}
function gradMajorOf(p){
 if(!isGrad(p))return null;
 var e=p.edu;
 if(e.major&&MC.COURSE_MAP&&MC.idsOf(e.major)&&MC.idsOf(e.major).length)return e.major;
 var dgs=Array.isArray(e.degrees)?e.degrees:[];
 for(var i=dgs.length-1;i>=0;i--){var d=dgs[i];if(d&&d.majorId&&d.mode!=='academy'&&MC.idsOf(d.majorId).length)return d.majorId;}
 return null;
}
function gradIdsOf(mid){var ids=MC.idsOf(mid).slice();GRAD_CORE_IDS.forEach(function(id){if(ids.indexOf(id)<0)ids.push(id);});return ids;}
var origTargetOf=MC.targetOf,origIdsFor=MC.idsForPlayer,origSummary=MC.summary;
function gradTargetOf(p){var mid=gradMajorOf(p);return mid?{id:mid,kind:'grad',name:majorName(mid)+' 대학원',grad:true}:null;}
MC.targetOf=function(p){var g=gradTargetOf(p);return g||origTargetOf(p);};
MC.idsForPlayer=function(p){if(isGrad(p)){var g=gradTargetOf(p);return g?gradIdsOf(g.id):GRAD_CORE_IDS.slice();}return origIdsFor(p);};
function gradSummary(p,g){
 var list=gradIdsOf(g.id).map(function(id){return MC.COURSE_MAP[id];}).filter(Boolean);
 var mm=(p&&p.edu&&p.edu.majorMastery)||{};
 var sum=0,gpSum=0,earned=0,passed=0;
 list.forEach(function(c){var m=Math.max(0,Math.min(100,+mm[c.id]||0));sum+=m;gpSum+=MC.gradePointOf(m);if(m>=MC.PASS_MASTERY){passed++;earned+=MC.CREDITS_PER_COURSE;}});
 var n=list.length||1;var avg=sum/n,gpa=gpSum/n;
 return{targetId:'grad_'+g.id,name:g.name,kind:'grad',count:list.length,avg:Math.round(avg*10)/10,gpa:Math.round(gpa*100)/100,creditsEarned:earned,creditsTotal:list.length*MC.CREDITS_PER_COURSE,passed:passed,honors:(earned===list.length*MC.CREDITS_PER_COURSE&&gpa>=MC.HONORS_GPA)};
}
MC.summary=function(p,tid){
 var g=gradTargetOf(p);
 if(g&&(!tid||tid===g.id||tid==='grad_'+g.id))return gradSummary(p,g);
 return origSummary(p,tid);
};
root.RW_GRAD_COURSES={VERSION:VERSION,GRAD_CORE:GRAD_CORE,GRAD_CORE_IDS:GRAD_CORE_IDS.slice(),gradMajorOf:gradMajorOf,targetOf:gradTargetOf,has:function(p){return !!gradMajorOf(p);}};
})(typeof window!=='undefined'?window:globalThis);
