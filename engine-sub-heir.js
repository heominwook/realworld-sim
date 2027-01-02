/* [B311] 👨‍👦 심복 자녀 출산·성장·세대 승계 — engine-sub-heir.js (RW_SUB_HEIR · b311-1.0.0)
 * 사용자 지시: "내 세대 승계는 내 거, 승계는 다 유지가 돼야지. 그리고 심복의 자녀는 그 심복 거를 다 물려받는 시스템이 돼야지."
 *  - 각 심복 노드(1~5차)에 현실적 세대·가족 필드(기존 세이브 자동 멱등 보정, 결정적 해시 기반):
 *      age · ageAt · lifeSpan(65~78세) · married · heir{name,gender,age,skill,loyalty,ambition,bornAt} · gen(1대 시작) · lineage[{gen,prevName,prevAge,at,inheritedFunds,inheritedAreas,inheritedChildren}](최대 30건)
 *      1차 직속 심복은 sub(기존 심복)의 family(자녀)와 age·generation·lineage 를 연동한다.
 *  - 일일 틱: 나이 증가(생일 기준) · 자녀 성장 · 결혼/자녀 출산(결정적 확률 · 이미 자녀가 있으면 스킵) · 수명 임계 도달 시 자동 세대 승계.
 *  - 세대 승계(succeedNode): 자녀(미성년이면 후견 성장 처리 후 성년 19 나이로 계승)가 부모 심복의 것을 전부 물려받는다.
 *      같은 uid·같은 노드 객체 유지 → depth·parentUid·rootSubUid·children[](하위 가지)·funds·office·officials·areas(영향 구역)·
 *      career/post/ownerApproved(직책·보직) · stakes(B310 우호 지분) · 장악률(B282)·오너가 신임도(B309/B310) 100% 보존.
 *      1차 직속 심복이면 s.player.subordinates 의 sub(이름·성별·나이·generation·lineage·family) 도 함께 동기화(sub.uid·sub.subAgents 무유실).
 *  - 수동 [👨‍👦 자녀에게 승계] 버튼(data-a="pxAct" data-k="heirSucc") · 배지 `1대 · 자녀 ○○(N세)` / `N대 · 전임 ○○○`.
 *  - 성능: 897노드 백필은 최초 1회(heirInit 마커) · 렌더 경로는 노드당 boolean 검사만(무거운 DOM 도배 0).
 *  - 돈 복사 0: 이 모듈은 p.cash 를 늘리지 않는다(자금은 노드 자체 자금 승계만).
 */
(function(root){'use strict';
var VERSION='b311-1.0.0';
var DAY_MIN=1440;
var YEAR_MIN=365.2425*DAY_MIN;
var HEIR_ADULT=19;        /* 계승 성년 나이(문구에는 숫자로만 표기) */
var LIFE_MIN=65, LIFE_SPAN=14; /* 결정적 수명 65~78세 */
var MARRY_MIN_AGE=23, MARRY_MAX_AGE=46;
var BIRTH_MIN_AGE=24, BIRTH_MAX_AGE=52;
var HEIR_AGE_MAX=35;
var LINEAGE_MAX=30;
var SUR_FALLBACK=['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','류','전','홍','고','문','양','손','배','백','허','유','남'];
var MALE_FALLBACK=['민준','서준','도윤','예준','시우','하준','주원','지호','지후','준서','건우','현우','우진','선우','서진','연우','유준','정우','승우','지훈'];
var FEMALE_FALLBACK=['서연','지우','하은','하윤','민서','지유','윤서','채원','지민','수아','다은','예린','소윤','지아','예은','수빈','유나','가은','서아','하린'];

/* ─────────────────────────── 공용 헬퍼 ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function L(){return root.RW_LIFE||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function r1(v){return Math.round((+v||0)*10)/10;}
function pad2(n){n=+n||0;return (n<10?'0':'')+n;}
function zHash(str){var sim=SIM();var f=(sim&&sim.zHash32)||(sim&&sim._int&&sim._int.zHash);if(!f)return 2166136261;var h=0;try{h=f(String(str))>>>0;}catch(e){h=2166136261;}return h;}
function h01(str){return (zHash(str)%100000)/100000;}
function pushFeed(s,t,k){var i=(SIM()&&SIM()._int)||{};try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM()&&SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
function fmtWon(v){var sim=SIM();try{return (sim&&sim.fmtWonX)?sim.fmtWonX(v):(Math.round(+v||0).toLocaleString('ko-KR')+'원');}catch(e){return String(Math.round(+v||0));}}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function subByUid(s,uid){var subs=(s&&s.player&&s.player.subordinates)||[];for(var i=0;i<subs.length;i++){if(subs[i]&&subs[i].uid===uid)return subs[i];}return null;}
function collectSubtree(pp,uid){
 var out=[];(function walk(u){var n=pp.nodes[u];if(!n)return;out.push(u);var ch=(n.children||[]).slice();for(var i=0;i<ch.length;i++)walk(ch[i]);})(uid);return out;
}
function detName(seed,gender){
 var nm=null;try{var l=L();nm=l&&l.NAMES;}catch(e){}
 var sur=SUR_FALLBACK,pool=(gender==='f')?FEMALE_FALLBACK:MALE_FALLBACK;
 try{
  if(nm&&nm.surnames&&nm.surnames.length)sur=nm.surnames;
  var p=nm&&((gender==='f')?nm.female:nm.male);if(p&&p.length)pool=p;
 }catch(e2){}
 var si=Math.floor(h01('sh311|sur|'+seed)*sur.length)%sur.length;
 var gi=Math.floor(h01('sh311|giv|'+seed)*pool.length)%pool.length;
 return String(sur[si])+String(pool[gi]);
}
function copyLineage(arr){
 var out=[];if(!Array.isArray(arr))return out;
 for(var i=0;i<arr.length;i++){var r=arr[i]||{};out.push({gen:r.gen,prevName:r.prevName,prevAge:r.prevAge,at:r.at,inheritedFunds:r.inheritedFunds,inheritedAreas:r.inheritedAreas,inheritedChildren:r.inheritedChildren});}
 return out;
}

/* ─────────────────────────── 결정적 확률 ─────────────────────────── */
function marryChance(age){if(!(age>=MARRY_MIN_AGE)||age>MARRY_MAX_AGE)return 0;if(age<27)return 0.35;if(age<33)return 0.45;return 0.28;}
function childChance(age){if(!(age>=BIRTH_MIN_AGE)||age>BIRTH_MAX_AGE)return 0;if(age<30)return 0.42;if(age<42)return 0.5;return 0.3;}

/* ─────────────────────────── 자녀(heir) 생성 ─────────────────────────── */
function makeHeir(parent,name,gender,age,now){
 var a=clamp(Math.round(+age||0),0,60);
 var key=String(parent&&parent.uid)+'|'+String(name)+'|'+a;
 var hs=h01('b311|sk|'+key),hl=h01('b311|ly|'+key),ha=h01('b311|am|'+key);
 var psk=clamp(parent&&parent.skill!=null?parent.skill:50,10,100);
 var ply=(parent&&(parent.depth||1)===1)?88:clamp(parent&&parent.loyalty!=null?parent.loyalty:50,0,100);
 var pam=clamp(parent&&parent.ambition!=null?parent.ambition:40,0,100);
 return {
  name:String(name||detName(key,gender)),
  gender:(gender==='f'?'f':'m'),
  age:a,
  skill:clamp(Math.round(psk*0.86+4+hs*10),20,95),
  loyalty:clamp(Math.round(ply*0.7+24+hl*10),40,100), /* 부모 충성도 유지 보정 */
  ambition:clamp(Math.round(pam*0.72+6+ha*16),5,95),
  bornAt:(now||0)-Math.round(a*YEAR_MIN)
 };
}
function makeNextHeir(s,node,now,parentAge){
 var seed=String(node.uid)+'|'+String(node.gen);
 var g=(h01('b311|ng|'+seed)<0.5)?'m':'f';
 var nm=detName(seed+'|'+g,g);
 var maxA=clamp(Math.round((parentAge||HEIR_ADULT)-HEIR_ADULT),0,12);
 var age=maxA>0?Math.floor(h01('b311|nca|'+seed)*(maxA+1)):0;
 return makeHeir(node,nm,g,age,now);
}

/* ─────────────────────────── 서브(1차 직속 심복) 동기화 ─────────────────────────── */
function syncSubOf(s,node){
 if(!node||(node.depth||1)!==1)return;
 var sub=subByUid(s,node.subUid||node.uid);if(!sub)return;
 sub.age=clamp(Math.round(node.age||0),0,120);
 sub.generation=(typeof node.gen==='number'&&node.gen>=1)?node.gen:1;
 sub.lineage=copyLineage(node.lineage);
 if(node.name)sub.name=node.name;
 if(node.gender)sub.gender=node.gender;
 if(sub.loyalty==null||node.loyalty==null){/* noop */}
 if(node.heir&&node.heir.name){
  var h=node.heir;
  if(!sub.family||typeof sub.family!=='object'){
   sub.family={childName:h.name,childGender:h.gender,childAge:h.age,tuitionPaidAt:0,care:0,lastCareAt:0,married:!!node.married};
  }else{
   var f=sub.family;
   if(f.childName!==h.name){ /* 새 세대의 자녀 — 학비·챙김 기록은 새 자녀로 리셋 */
    f.childName=h.name;f.childGender=h.gender;f.childAge=h.age;f.tuitionPaidAt=0;f.care=0;f.lastCareAt=0;
   }else{
    f.childGender=h.gender;f.childAge=h.age;
   }
   f.married=!!node.married;
  }
 }else if(sub.family&&typeof sub.family==='object'){sub.family.married=!!node.married;}
}

/* ─────────────────────────── 노드 멱등 백필(결정적 해시) ─────────────────────────── */
function initNode(s,pp,node,now){
 if(!node)return node;
 now=+now||0;
 if(typeof node.gen!=='number'||!isFinite(node.gen)||node.gen<1)node.gen=1;
 if(!Array.isArray(node.lineage))node.lineage=[];
 var sub=(node.depth===1&&node.subUid)?subByUid(s,node.subUid):null;
 if(typeof node.age!=='number'||!isFinite(node.age)||node.age<=0){
  if(sub&&typeof sub.age==='number'&&isFinite(sub.age)&&sub.age>0){
   node.age=clamp(Math.round(sub.age),18,90);node.ageAt=now;
  }else{
   var ca=(typeof node.createdAt==='number'&&node.createdAt>0)?node.createdAt:((typeof node.since==='number'&&node.since>0)?node.since:now);
   var seedAge=(node.depth===1)?(29+Math.floor(h01('b311|age|'+node.uid)*18)):(24+Math.floor(h01('b311|age|'+node.uid)*21));
   var yrs=Math.max(0,Math.floor((now-ca)/YEAR_MIN+1e-6));
   node.age=clamp(seedAge+yrs,18,88);
   node.ageAt=ca+yrs*YEAR_MIN;
  }
 }
 if(typeof node.ageAt!=='number'||!isFinite(node.ageAt))node.ageAt=now;
 if(typeof node.lifeSpan!=='number'||!isFinite(node.lifeSpan)||node.lifeSpan<=0)node.lifeSpan=LIFE_MIN+Math.floor(h01('b311|life|'+node.uid)*LIFE_SPAN);
 if(typeof node.married!=='boolean')node.married=false;
 if(!Object.prototype.hasOwnProperty.call(node,'heir')){
  var fam=(sub&&sub.family&&typeof sub.family==='object')?sub.family:null;
  if(fam&&fam.childName){
   node.married=true;
   var cg=(fam.childGender==='f')?'f':'m';
   var cage=clamp(Math.round(fam.childAge==null?10:fam.childAge),0,40);
   node.heir=makeHeir(node,fam.childName,cg,cage,now);
  }else{
   /* 기존 세이브 자동 멱등 보정 — 결정적 해시 기반 결혼·자녀 */
   if(!node.married&&node.age>=MARRY_MIN_AGE&&h01('b311|mar0|'+node.uid)<(0.55+marryChance(node.age)*0.5))node.married=true;
   if(node.married&&node.age>=BIRTH_MIN_AGE&&h01('b311|ch0|'+node.uid)<(0.5+childChance(node.age)*0.7)){
    var gg=(h01('b311|cg|'+node.uid)<0.5)?'m':'f';
    var maxA=clamp(node.age-MARRY_MIN_AGE,0,HEIR_AGE_MAX);
    var cage2=Math.floor(h01('b311|ca|'+node.uid)*(maxA+1));
    node.heir=makeHeir(node,detName(node.uid+'|ch0',gg),gg,cage2,now);
   }else node.heir=null;
  }
 }
 if(node.heir===undefined)node.heir=null;
 node.heirInit=1;
 syncSubOf(s,node);
 return node;
}
function ensure(s,pp){
 if(!s||!pp||!pp.nodes)return pp;
 var need=false;for(var uid in pp.nodes){var n=pp.nodes[uid];if(n&&!n.heirInit){need=true;break;}}
 if(!need)return pp;
 var now=s.clock||0;
 for(var u2 in pp.nodes){var n2=pp.nodes[u2];if(n2&&!n2.heirInit)initNode(s,pp,n2,now);}
 return pp;
}
/* [B316] ensureLine0 가 이미 전 노드를 1회 순회하며 모아 둔 미초기화 노드만 초기화 — ensure() 와 동일 결과(같은 순서·같은 initNode) */
function ensureNodes(s,pp,list){
 if(!s||!pp||!list||!list.length)return pp;
 var now=s.clock||0;
 for(var i=0;i<list.length;i++){var n=list[i];if(n&&!n.heirInit)initNode(s,pp,n,now);}
 return pp;
}

/* ─────────────────────────── 세대 승계 ─────────────────────────── */
function areaCountOf(pp,uid){
 var set={};var list=collectSubtree(pp,uid);for(var i=0;i<list.length;i++)set[list[i]]=1;
 var cnt=0;for(var g in (pp.areas||{})){var a=pp.areas[g];if(a&&(set[a.ownerUid]||set[a.officeUid]))cnt++;}
 return cnt;
}
function succeedNode(s,uid,opts){
 opts=opts||{};
 if(!s||!s.player||!s.proxyPol||!s.proxyPol.nodes)return fail('내 라인 상태가 없습니다');
 var pp=s.proxyPol;var node=pp.nodes[uid];
 if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var now=s.clock||0;
 if(!node.heirInit)initNode(s,pp,node,now);
 if(!node.heir||!node.heir.name)return fail('자녀가 아직 없습니다 — 결혼·출산 후 승계할 수 있습니다');
 var h=node.heir;
 var prevGen=(typeof node.gen==='number'&&node.gen>=1)?node.gen:1;
 var newGen=prevGen+1;
 var newAge=Math.max(HEIR_ADULT,Math.round(+h.age||HEIR_ADULT));
 var prevName=node.name, prevAge=Math.round(node.age||0);
 var rec={gen:newGen,prevName:prevName,prevAge:prevAge,at:now,inheritedFunds:Math.round(node.funds||0),inheritedAreas:areaCountOf(pp,node.uid),inheritedChildren:(node.children||[]).length};
 /* ── 같은 uid·같은 노드 객체 유지: depth·parentUid·rootSubUid·children·office·officials·areas·funds·career/post·stakes 전부 보존 ── */
 node.name=h.name;
 node.gender=(h.gender==='f')?'f':'m';
 node.age=newAge;node.ageAt=now;
 node.skill=clamp(Math.round(h.skill==null?node.skill:h.skill),10,100);
 if((node.depth||1)===1)node.loyalty=100;else node.loyalty=clamp(Math.round(h.loyalty==null?node.loyalty:h.loyalty),0,100);
 node.ambition=clamp(Math.round(h.ambition==null?node.ambition:h.ambition),0,100);
 node.gen=newGen;
 node.lineage=copyLineage(node.lineage).concat([rec]);if(node.lineage.length>LINEAGE_MAX)node.lineage=node.lineage.slice(-LINEAGE_MAX);
 var nh=makeNextHeir(s,node,now,newAge);
 node.heir=nh;node.married=!!nh;
 node.defiance=0;node.refusedAt=0;node.refusedDay=null;node.challenge=null;node.rival=null;
 syncSubOf(s,node);
 pp.log.unshift({at:now,kind:'heirSucc',uid:node.uid,depth:node.depth||1,gen:newGen,prevName:prevName,name:node.name});
 if(pp.log.length>30)pp.log.length=30;
 if(pp.stats)pp.stats.heirSucc=(pp.stats.heirSucc||0)+1;
 var dp=(node.depth||1);
 var msg='👨‍👦 세대 승계 — '+dp+'차 '+prevName+'('+prevAge+'세) → '+node.name+'('+newAge+'세) · '+newGen+'대 · 자금 '+fmtWon(node.funds||0)+' · 영향 구역 '+rec.inheritedAreas+'곳 · 하위 '+rec.inheritedChildren+'명 그대로 계승';
 pushFeed(s,'👨‍👦 '+(opts.auto?'은퇴·사망':'수동')+' 세대 승계 — '+dp+'차 '+prevName+' → '+node.name+' ('+newGen+'대 · 자금 '+fmtWon(node.funds||0)+' · 구역 '+rec.inheritedAreas+'곳 · 하위 '+rec.inheritedChildren+'명 · 직책·공직·지분 100% 승계)','info');
 return ok({msg:msg,uid:node.uid,gen:newGen,prevName:prevName,name:node.name,age:newAge,inherited:rec,heir:node.heir?{name:node.heir.name,age:node.heir.age}:null,auto:!!opts.auto});
}

/* ─────────────────────────── 일일 틱: 나이·결혼·출산·성장·수명 승계 ─────────────────────────── */
function dailyTick(s,d){
 if(!s||!s.player||!s.proxyPol||!s.proxyPol.nodes)return null;
 var pp=s.proxyPol,now=s.clock||0;
 var out={aged:0,married:0,born:0,successions:0,ensured:0};
 var _yearIdx311=Math.floor(now/YEAR_MIN);
 var uids=Object.keys(pp.nodes);
 for(var i=0;i<uids.length;i++){
  var uid=uids[i],n=pp.nodes[uid];if(!n)continue;
  if(!n.heirInit){initNode(s,pp,n,now);out.ensured++;continue;}
  if(!(n.ageAt>0)||n.ageAt>now)n.ageAt=now;
  var years=Math.floor((now-n.ageAt)/YEAR_MIN+1e-6);
  if(years>0){n.age=clamp((n.age||0)+years,18,120);n.ageAt=n.ageAt+years*YEAR_MIN;out.aged++;}
  if(n.heir&&n.heir.bornAt!=null){
   var ha=Math.floor((now-n.heir.bornAt)/YEAR_MIN+1e-6);
   if(ha>n.heir.age&&ha>=0)n.heir.age=ha;
  }
  var ykey=null; /* [B316] 조건을 통과할 때만 연도 키 문자열 생성(897노드×365일 문자열 할당 제거 · 동일 값) */
  if(!n.married&&n.age>=MARRY_MIN_AGE&&n.age<=MARRY_MAX_AGE){ykey=(n.gen||1)+'|'+_yearIdx311;if(h01('b311|marry|'+uid+'|'+ykey)<marryChance(n.age)){n.married=true;out.married++;}}
  if(n.married&&!n.heir&&n.age>=BIRTH_MIN_AGE&&n.age<=BIRTH_MAX_AGE){if(ykey===null)ykey=(n.gen||1)+'|'+_yearIdx311;
   if(h01('b311|birth|'+uid+'|'+ykey)<childChance(n.age)){
   var g=(h01('b311|bg|'+uid+'|'+ykey)<0.5)?'m':'f';
   n.heir=makeHeir(n,detName(uid+'|'+ykey+'|'+g,g),g,0,now);n.heir.bornAt=now;out.born++;
   if((n.depth||1)===1)pushFeed(s,'👶 심복 '+n.name+' 자녀 '+n.heir.name+' 출생 — 대를 이을 후계자','good');
  }}
  if((n.depth||1)===1)syncSubOf(s,n);
  if(n.age>=(n.lifeSpan||70)){
   if(!n.heir){ /* 자녀 없이 수명 임계 도달 — 후견 계승자(성년) */
    var wg=(h01('b311|ward|'+uid+'|'+(n.gen||1))<0.5)?'m':'f';
    n.heir=makeHeir(n,detName(uid+'|ward|'+(n.gen||1)+'|'+wg,wg),wg,HEIR_ADULT,now);
    n.heir.bornAt=now-HEIR_ADULT*YEAR_MIN;n.married=true;
   }
   var r=succeedNode(s,uid,{auto:true});
   if(r&&r.ok)out.successions++;
  }
 }
 return out;
}

/* ─────────────────────────── [B311] 본체 세대 승계 시 1차 심복 uid 연결 보정(플레이어 사망 흐름) ─────────────────────────── */
/* engine-sim.js 사망 승계는 새 플레이어 subordinates 에 故심복의 자녀(2세대 전속 심복, 새 uid·parentName=부모 이름)를 넣는다.
 * 이때 옛 1차 노드(uid=옛 심복)가 고아가 되어 ensureLine 의 alive 검사로 삭제되지 않도록,
 * 자녀 sub 에게 옛 1차 노드의 uid 를 넘겨준다(하위 가지·공직·영향 구역·자금·지분·직책 전부 그대로). */
function rekeyUid(s,pp,node,newUid){
 var old=node.uid;if(!old||old===newUid||pp.nodes[newUid])return false;
 var subtree=collectSubtree(pp,old);
 delete pp.nodes[old];
 node.uid=newUid;if((node.depth||1)===1)node.subUid=newUid;
 pp.nodes[newUid]=node;
 var ch=node.children||[];for(var i=0;i<ch.length;i++){var c=pp.nodes[ch[i]];if(c)c.parentUid=newUid;}
 for(var k=0;k<subtree.length;k++){
  if(subtree[k]===old)continue;var n2=pp.nodes[subtree[k]];if(!n2)continue;
  if(n2.rootSubUid===old)n2.rootSubUid=newUid;
 }
 if(node.career&&node.career.uid===old)node.career.uid=newUid;
 var offs=pp.officials||[];for(var o=0;o<offs.length;o++){if(offs[o].nodeUid===old)offs[o].nodeUid=newUid;if(offs[o].rootSubUid===old)offs[o].rootSubUid=newUid;}
 for(var g in (pp.areas||{})){var a=pp.areas[g];if(!a)continue;if(a.ownerUid===old)a.ownerUid=newUid;if(a.officeUid===old)a.officeUid=newUid;}
 try{var ppc=pp.lc232;if(ppc&&ppc.ui){if(ppc.ui.expand&&ppc.ui.expand[old]){ppc.ui.expand[newUid]=ppc.ui.expand[old];delete ppc.ui.expand[old];}if(ppc.ui.rowOpen===old)ppc.ui.rowOpen=newUid;}}catch(eUi){}
 var lg=pp.log||[];for(var li=0;li<lg.length;li++){if(lg[li]&&lg[li].uid===old)lg[li].uid=newUid;}
 return true;
}
function bridgePlayerDeath(s){
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return 0;
  var subs=(s&&s.player&&s.player.subordinates)||[];if(!subs.length)return 0;
  var alive={};for(var i=0;i<subs.length;i++){var sb=subs[i];if(sb&&sb.uid)alive[sb.uid]=1;}
  var orphans=[];for(var uid in pp.nodes){var n=pp.nodes[uid];if(n&&(n.depth||1)===1&&!alive[uid])orphans.push(n);}
  if(!orphans.length)return 0;
  var used={},moved=0,now=s.clock||0;
  for(var j=0;j<subs.length;j++){
   var sub=subs[j];if(!sub||!sub.uid||pp.nodes[sub.uid])continue;
   var cand=null;
   for(var k=0;k<orphans.length;k++){
    var o=orphans[k];if(used[o.uid])continue;
    if((sub.parentName&&sub.parentName===o.name)||(o.heir&&o.heir.name===sub.name)){cand=o;break;}
   }
   if(!cand)continue;
   used[cand.uid]=1;
   if(!cand.heirInit)initNode(s,pp,cand,now);
   var prevName=cand.name,prevAge=Math.round(cand.age||0),newGen=(cand.gen||1)+1;
   var hname=sub.name||(cand.heir&&cand.heir.name)||cand.name;
   var hgender=(sub.gender==='f'||sub.gender==='m')?sub.gender:((cand.heir&&cand.heir.gender)||cand.gender||'m');
   var hage=Math.max(HEIR_ADULT,Math.round((cand.heir&&cand.heir.name===hname&&cand.heir.age!=null)?cand.heir.age:(HEIR_ADULT+Math.floor(h01('b311|pdage|'+sub.uid)*8))));
   var hbase=(cand.heir&&cand.heir.name===hname)?cand.heir:makeHeir(cand,hname,hgender,hage,now);
   var rec={gen:newGen,prevName:prevName,prevAge:prevAge,at:now,inheritedFunds:Math.round(cand.funds||0),inheritedAreas:areaCountOf(pp,cand.uid),inheritedChildren:(cand.children||[]).length};
   rekeyUid(s,pp,cand,sub.uid);
   cand.name=hname;cand.gender=(hgender==='f')?'f':'m';cand.age=hage;cand.ageAt=now;
   cand.skill=clamp(Math.round(hbase.skill==null?cand.skill:hbase.skill),10,100);
   cand.loyalty=((cand.depth||1)===1)?100:clamp(Math.round(hbase.loyalty==null?cand.loyalty:hbase.loyalty),0,100);
   cand.ambition=clamp(Math.round(hbase.ambition==null?cand.ambition:hbase.ambition),0,100);
   cand.gen=newGen;
   cand.lineage=copyLineage(cand.lineage).concat([rec]);if(cand.lineage.length>LINEAGE_MAX)cand.lineage=cand.lineage.slice(-LINEAGE_MAX);
   var fam=(sub.family&&typeof sub.family==='object'&&sub.family.childName)?sub.family:null;
   if(fam){cand.married=true;cand.heir=makeHeir(cand,fam.childName,(fam.childGender==='f')?'f':'m',clamp(Math.round(fam.childAge==null?3:fam.childAge),0,40),now);}
   else{cand.heir=makeNextHeir(s,cand,now,hage);cand.married=!!cand.heir;}
   cand.heirInit=1;
   cand.defiance=0;cand.refusedAt=0;cand.refusedDay=null;cand.challenge=null;cand.rival=null;
   syncSubOf(s,cand);
   moved++;
  }
  if(moved&&pp.stats)pp.stats.heirSucc=(pp.stats.heirSucc||0)+moved;
  return moved;
 }catch(e){return 0;}
}

/* ─────────────────────────── UI (경량 · 32px+ 터치) ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('sh311-css'))return;
  var st=document.createElement('style');st.id='sh311-css';
  st.textContent='.sh311-badge{display:inline-block;font-size:10.5px;line-height:1.25;padding:2px 6px;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:var(--fill2,#20242c);white-space:normal;overflow-wrap:anywhere;max-width:100%;vertical-align:middle}'+
   '.sh311-badge b{font-weight:800}'+
   '.sh311-sub-badge{display:inline-block;margin-left:4px;font-size:10.5px;padding:2px 6px;border-radius:8px;border:1px solid var(--fill,#2a2f3a);background:var(--fill2,#20242c);font-weight:800;vertical-align:middle;white-space:normal;overflow-wrap:anywhere;max-width:100%}'+
   '.px-card .sh311-act,.sh311-act{min-height:32px;height:auto;line-height:1.25;padding:5px 8px;font-size:11.5px}'+
   '.px-card .lc-sb.sh311-tree-badge{height:auto;min-height:20px;white-space:normal}';
  document.head.appendChild(st);
 }catch(e){}
}
function labelOf(node){
 if(!node)return '';
 var gen=(typeof node.gen==='number'&&node.gen>=1)?node.gen:1;
 if(gen>=2&&Array.isArray(node.lineage)&&node.lineage.length){
  var last=node.lineage[node.lineage.length-1]||{};
  return gen+'대 · 전임 '+(last.prevName||'—');
 }
 var h=node.heir;
 if(h&&h.name)return gen+'대 · 자녀 '+h.name+'('+Math.round(h.age||0)+'세)';
 return gen+'대 · 자녀 없음';
}
function badgeHtml(s,node){
 if(!node)return '';
 injectCss();
 var gen=(typeof node.gen==='number'&&node.gen>=1)?node.gen:1;
 return ' <span class="tag'+(gen>=2?' good':'')+' sh311-badge" data-sh311-badge="1" data-sh311-gen="'+gen+'">👨‍👦 '+esc(labelOf(node))+'</span>';
}
function treeBadgeHtml(s,node){
 if(!node||(node.depth||1)!==1)return '';
 return badgeHtml(s,node).replace('class="tag','class="lc-sb sh311-tree-badge tag');
}
function chipsHtml(s,pp,node){
 if(!node)return '';
 injectCss();
 var uid=esc(node.uid);
 var hasH=!!(node.heir&&node.heir.name);
 var title=hasH?((node.heir.name)+'('+(node.heir.age||0)+'세)에게 '+(node.gen||1)+'대의 자리·자금·영향 구역·공직·직책·지분 전부 승계'):'자녀가 아직 없습니다 — 결혼·출산 후 승계할 수 있습니다';
 return '<button type="button" class="chip sm sh311-act" data-a="pxAct" data-k="heirSucc" data-uid="'+uid+'" data-sh311-succ="1" title="'+esc(title)+'">'+(hasH?'👨‍👦 자녀에게 승계':'👨‍👦 자녀 없음')+'</button>';
}
function subBadgeHtml(s,sub){
 try{
  if(!sub)return '';
  var pp=s&&s.proxyPol;var node=pp&&pp.nodes&&pp.nodes[sub.uid];if(!node)return '';
  injectCss();
  var gen=(typeof node.gen==='number'&&node.gen>=1)?node.gen:1;
  return '<span class="sh311-sub-badge" data-sh311-sub-badge="1" data-sh311-gen="'+gen+'">👨‍👦 '+esc(labelOf(node))+'</span>';
 }catch(e){return '';}
}
function subBtnHtml(s,sub){
 try{
  var pp=s&&s.proxyPol;var node=pp&&pp.nodes&&pp.nodes[sub.uid];if(!node)return '';
  var hasH=!!(node.heir&&node.heir.name);
  return '<button type="button" class="btn sh311-act" data-a="pxAct" data-k="heirSucc" data-uid="'+esc(sub.uid)+'" data-sh311-succ="1">👨‍👦 '+(hasH?'자녀에게 승계':'자녀 없음')+'</button>';
 }catch(e){return '';}
}

/* ─────────────────────────── dailyBus 등록 · API ─────────────────────────── */
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('subHeirB311',64,dailyTick);}catch(eReg){}

var API={
 v:VERSION,
 HEIR_ADULT:HEIR_ADULT,LIFE_MIN:LIFE_MIN,LIFE_SPAN:LIFE_SPAN,MARRY_MIN_AGE:MARRY_MIN_AGE,MARRY_MAX_AGE:MARRY_MAX_AGE,BIRTH_MIN_AGE:BIRTH_MIN_AGE,BIRTH_MAX_AGE:BIRTH_MAX_AGE,LINEAGE_MAX:LINEAGE_MAX,
 ensure:ensure,ensureNodes:ensureNodes,initNode:initNode,dailyTick:dailyTick,succeedNode:succeedNode,
 bridgePlayerDeath:bridgePlayerDeath,rekeyUid:rekeyUid,
 labelOf:labelOf,badgeHtml:badgeHtml,treeBadgeHtml:treeBadgeHtml,chipsHtml:chipsHtml,subBadgeHtml:subBadgeHtml,subBtnHtml:subBtnHtml,injectCss:injectCss,
 heirOf:function(node){return node&&node.heir?node.heir:null;},
 genOf:function(node){return node&&node.gen?node.gen:1;},
 lineageOf:function(node){return node?copyLineage(node.lineage):[];},
 _t:{h01:h01,makeHeir:makeHeir,makeNextHeir:makeNextHeir,areaCountOf:areaCountOf,syncSubOf:syncSubOf,detName:detName,marryChance:marryChance,childChance:childChance,collectSubtree:collectSubtree}
};
root.RW_SUB_HEIR=API;
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
