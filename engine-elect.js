(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var INT=sim._int||{};var VERSION='TERRITORY-ELECT-B73';var DAY_MIN=1440;var YEAR_MIN=365.2425*DAY_MIN;var TERM_YEARS=4;var TERM_MIN=TERM_YEARS*YEAR_MIN;var CAMPAIGN_DAYS=14;var FIRST_ELECT_DAYS=7;var BY_ELECT_DAYS=7;var AUDIT_COST=5000000;var SNAP_COST=5000000;var PRESS_COST=20000000;var AUDIT_CD=30*DAY_MIN;var WARN_CD=30*DAY_MIN;var FUND_CAP=100000000;var FUND_STEPS=[10000000,30000000,50000000];function W(){return INT.W||root.RW_WORLD||{};}
function L(){return INT.L||root.RW_LIFE||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function r1(v){return Math.round(v*10)/10;}
function r2(v){return Math.round(v*100)/100;}
function zHash(str){try{return sim.zHash32?sim.zHash32(String(str)):0;}catch(e){return 0;}}
function rand01(str){return zHash(str)/4294967296;}
function pushFeed(s,text,kind){try{if(sim.pushFeed)sim.pushFeed(s,text,kind);}catch(e){}}
function pushNews(s,o){try{if(sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function ledgerAdd(s,kind,label,amt,detail){try{if(sim.ledgerAdd)sim.ledgerAdd(s,kind,label,amt,false,detail);else if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,false,detail);}catch(e){}}
function dtOf(clock){try{return sim.dt(clock);}catch(e){return{y:1970,m:1,d:1,dayKey:''};}}
function pad2(n){return n<10?'0'+n:''+n;}
function dateTxt(clock){var d=dtOf(clock);return d.y+'.'+pad2(d.m)+'.'+pad2(d.d);}
function ymOf(clock){var d=dtOf(clock);return d.y+'-'+pad2(d.m);}
function dayIndexOf(clock){return Math.floor(clock/DAY_MIN);}
function dayStart(clock){return Math.floor(clock/DAY_MIN)*DAY_MIN;}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return{ok:false,msg:msg};}
function randomName(g){try{var L0=L();if(L0&&typeof L0.randomName==='function')return L0.randomName(g);}catch(e){}
return g==='f'?'김서연':'이민준';}
function isAdultOn(s){if(root.RW_PUBLIC_SAFE_MODE===true)return false;var st=s&&s.settings;if(!st)return false;var key=['adult','Mode'].join('');return!!st[key];}
var POSTS=[{id:'pm',order:1,scope:'country',icon:'👑',name:'수상',defaultMode:'appointed',weight:0.35,partyFactor:0.55,desc:'국가 총괄 수장 — 플레이어 본인 또는 임명한 심복'},{id:'sido',order:2,scope:'sido',icon:'🏛️',name:'시·도지사',defaultMode:'elected',weight:0.45,partyFactor:0.45,desc:'광역자치단체장 — 시·도 단위'},{id:'group',order:3,scope:'group',icon:'🏙️',name:'시장·군수·구청장',defaultMode:'elected',weight:0.70,partyFactor:0.35,desc:'기초자치단체장 — 시·군·구 단위'},{id:'dong',order:4,scope:'dong',icon:'🏘️',name:'동장·읍·면장',defaultMode:'elected',weight:1.00,partyFactor:0.28,desc:'하위 구역장 — 내 영토 구역별'},{id:'council',order:5,scope:'group',icon:'🗳️',name:'기초의원',defaultMode:'elected',weight:0.30,partyFactor:0.22,desc:'시·군·구의회 의원 — 예산·조례 견제'},{id:'metro',order:6,scope:'sido',icon:'🏛️',name:'광역의원',defaultMode:'elected',weight:0.30,partyFactor:0.26,desc:'시·도의회 의원 — 광역 행정 견제'}];var POST_MAP={};POSTS.forEach(function(p){POST_MAP[p.id]=p;});var PLEDGES=[{id:'economy',name:'경제 활성화',icon:'💼',desc:'세수·일자리 — 세수 보정↑ · 지지율 소폭↑',inc:0.0075,price:0.0012,sup:0.30,stab:0.55,ful:3.4},{id:'welfare',name:'복지 확대',icon:'🤝',desc:'지지율↑ · 재정 부담(세수 소폭↓)',inc:-0.0030,price:0.0004,sup:0.90,stab:0.60,ful:3.0},{id:'security',name:'치안 강화',icon:'🛡️',desc:'안정성↑(반란 위험 완화) · 세수 소폭↓',inc:-0.0020,price:0.0004,sup:0.30,stab:2.20,ful:3.2},{id:'development',name:'개발·재개발',icon:'🏗️',desc:'지가↑ · 세수↑ · 주민 피로(지지율 소폭↓)',inc:0.0025,price:0.0040,sup:-0.55,stab:-0.25,ful:3.6},{id:'taxcut',name:'감세·규제완화',icon:'✂️',desc:'지지율·지가↑ · 세수↓',inc:-0.0055,price:0.0010,sup:0.65,stab:0.45,ful:2.8},{id:'transit',name:'교통·인프라',icon:'🚇',desc:'지가·세수·지지율 고른 상승',inc:0.0020,price:0.0025,sup:0.35,stab:0.60,ful:4.0}];var PLEDGE_MAP={};PLEDGES.forEach(function(p){PLEDGE_MAP[p.id]=p;});var DIRECTIVES=[{id:'pledge',name:'공약 이행 우선',icon:'📜',desc:'공약 이행도↑',inc:1.00,price:1.00,sup:1.00,stab:1.00,ful:1.35},{id:'tax',name:'세수 우선',icon:'💰',desc:'세수 보정↑ · 지지율 소폭↓',inc:1.45,price:0.90,sup:0.85,stab:1.00,ful:0.90},{id:'stability',name:'치안·안정 우선',icon:'🛡️',desc:'안정성↑ · 반란 위험↓',inc:0.95,price:0.95,sup:0.95,stab:1.55,ful:0.95},{id:'growth',name:'개발·성장 우선',icon:'🏗️',desc:'지가 보정↑ · 세수↑',inc:1.15,price:1.45,sup:0.90,stab:0.90,ful:0.95},{id:'welfare',name:'복지·민심 우선',icon:'🤝',desc:'지지율↑ · 세수 소폭↓',inc:0.90,price:0.95,sup:1.40,stab:1.10,ful:1.00}];var DIRECTIVE_MAP={};DIRECTIVES.forEach(function(d){DIRECTIVE_MAP[d.id]=d;});var NOM_MODES=[{id:'single',name:'단수공천',icon:'🎖️',desc:'경선 없이 확정 — 후보 역량↑ · 당내 불만(소폭)'},{id:'primary',name:'경선',icon:'🗳️',desc:'당원투표+여론조사 — 역량 표준 · 진영 결속↑'},{id:'strategic',name:'전략공천',icon:'🎯',desc:'심복·유력자 투입 — 후보 역량↑↑ · 충성도 낮음'}];var NOM_MAP={};NOM_MODES.forEach(function(n){NOM_MAP[n.id]=n;});var MODE_LABEL={elected:'선거제',appointed:'임명제'};var KIND_LABEL={self:'플레이어 직할',sub:'심복',bureaucrat:'임명 관료',elected:'선출',appointed:'임명 전환(직위 유지)'};var SIDE_LABEL={my:'내 정당·친정',ai:'AI 정당',ind:'무소속',self:'본인',sub:'심복',bureaucrat:'관료'};var ELECTION_KIND_LABEL={regular:'정기선거',by:'재보궐선거',snap:'조기선거'};function ensureExt(s){try{if(sim.ensureExt)return sim.ensureExt(s);}catch(e){}
if(!s.ext)s.ext={};return s.ext;}
function freshElect(s){return{v:1,version:VERSION,generation:s.generation||1,units:{},regions:{},lastDay:null,seq:0,createdAt:s.clock,records:{elections:0,byElections:0,audits:0,dismissals:0,appointments:0,switches:0}};}
function ensureEl(s,create){if(!s||!s.player)return null;var e=ensureExt(s);if(!e)return null;var el=e.elect;if(!el||typeof el!=='object'){if(!create)return null;el=e.elect=freshElect(s);}
if(typeof el.v!=='number')el.v=1;if(!el.units||typeof el.units!=='object')el.units={};if(!el.regions||typeof el.regions!=='object')el.regions={};if(!el.records||typeof el.records!=='object')el.records={elections:0,byElections:0,audits:0,dismissals:0,appointments:0,switches:0};['elections','byElections','audits','dismissals','appointments','switches'].forEach(function(k){if(typeof el.records[k]!=='number'||!isFinite(el.records[k]))el.records[k]=0;});if(el.lastDay==null)el.lastDay=dayIndexOf(s.clock);if(typeof el.generation!=='number')el.generation=s.generation||1;el.version=VERSION;return el;}
function ensureRegionEl(el,rid){var er=el.regions[rid];if(!er||typeof er!=='object'){er=el.regions[rid]={stability:50,unrest:30,lastMonth:'',months:0};}
if(typeof er.stability!=='number'||!isFinite(er.stability))er.stability=50;if(typeof er.unrest!=='number'||!isFinite(er.unrest))er.unrest=30;er.stability=clamp(er.stability,0,100);er.unrest=clamp(er.unrest,0,100);if(typeof er.months!=='number'||!isFinite(er.months))er.months=0;return er;}
function findSub(s,uid){if(!s||!s.player||!Array.isArray(s.player.subordinates))return null;for(var i=0;i<s.player.subordinates.length;i++)if(s.player.subordinates[i]&&s.player.subordinates[i].uid===uid)return s.player.subordinates[i];return null;}
function myPartyInfo(s){var p=s.player;var e=ensureExt(s);var pt=(p.pol&&p.pol.partyId&&e.parties)?e.parties[p.pol.partyId]:null;return{partyId:pt?pt.id:null,name:pt?pt.name:'친정 무소속',support:pt?(+pt.support||0):0};}
function dongPostLabel(reg){if(!reg)return'동장';if(reg.countryId!=='kr')return'구역장';var n=String(reg.name||'');if(/읍$/.test(n))return'읍장';if(/면$/.test(n))return'면장';if(/동$/.test(n))return'동장';return'구역장';}
function postLabelOf(unit){var pm=POST_MAP[unit.post]||{name:unit.post};if(unit.post==='dong'){var reg=W().REGIONS?W().REGIONS[unit.scopeId]:null;return reg?dongPostLabel(reg):'동장';}
return pm.name;}
function scopeNameOf(unit){var w=W();var id=unit.scopeId;if(unit.post==='pm'){var c=w.COUNTRY_MAP&&w.COUNTRY_MAP[id];return c?c.name:String(id);}
if(unit.post==='sido'||unit.post==='metro'){var sd=w.SIDO_MAP&&w.SIDO_MAP[id];return sd?sd.name:String(id);}
if(unit.post==='group'||unit.post==='council'){var g=w.GROUPS&&w.GROUPS[id];return g?(g.name||g.fullName):String(id);}
if(unit.post==='dong'){var r=w.REGIONS&&w.REGIONS[id];return r?(r.fullName||r.name):String(id);}
return String(id);}
function unitKeysFromRegions(regs){var seen={};var list=[];function add(post,scopeType,scopeId){var k=post+':'+scopeId;if(seen[k])return;seen[k]=1;list.push({key:k,post:post,scopeType:scopeType,scopeId:String(scopeId)});}
for(var i=0;i<regs.length;i++){var reg=regs[i];if(!reg)continue;if(reg.countryId)add('pm','country',reg.countryId);if(reg.sidoId){add('sido','sido',reg.sidoId);add('metro','sido',reg.sidoId);}
if(reg.groupId){add('group','group',reg.groupId);add('council','group',reg.groupId);}
add('dong','dong',reg.id);}
list.sort(function(a,b){var pa=POST_MAP[a.post]?POST_MAP[a.post].order:99;var pb=POST_MAP[b.post]?POST_MAP[b.post].order:99;if(pa!==pb)return pa-pb;return a.key<b.key?-1:a.key>b.key?1:0;});return list;}
function unitKeysForRegion(reg){if(!reg)return[];var out=[];if(reg.countryId)out.push('pm:'+reg.countryId);if(reg.sidoId){out.push('sido:'+reg.sidoId);}
if(reg.groupId)out.push('group:'+reg.groupId);out.push('dong:'+reg.id);if(reg.groupId)out.push('council:'+reg.groupId);if(reg.sidoId)out.push('metro:'+reg.sidoId);return out;}
function ownedRegionsInScope(s,unit,ownedOpt){var owned=ownedOpt||(sim.ownedRegions?sim.ownedRegions(s):[]);var out=[];for(var i=0;i<owned.length;i++){var reg=owned[i];if(!reg)continue;var hit=false;if(unit.post==='pm')hit=reg.countryId===unit.scopeId;else if(unit.post==='sido'||unit.post==='metro')hit=reg.sidoId===unit.scopeId;else if(unit.post==='group'||unit.post==='council')hit=reg.groupId===unit.scopeId;else if(unit.post==='dong')hit=reg.id===unit.scopeId;if(hit)out.push(reg);}
return out;}
function activeUnits(s,el){var out=[];for(var k in el.units){var u=el.units[k];if(u&&u.active)out.push(u);}
out.sort(function(a,b){var pa=POST_MAP[a.post]?POST_MAP[a.post].order:99;var pb=POST_MAP[b.post]?POST_MAP[b.post].order:99;if(pa!==pb)return pa-pb;var na=scopeNameOf(a),nb=scopeNameOf(b);return na<nb?-1:na>nb?1:0;});return out;}
function baseMetrics(s,u,official,share){return{fulfillment:official&&official.kind==='self'?30:20,approval:clamp(Math.round(46+(share||0.35)*34+((official&&official.skill||55)-50)*0.15),18,90),loyalty:official&&official.kind==='self'?100:clamp(Math.round(official&&official.loyaltyBase!=null?official.loyaltyBase:55),8,100),security:u.mode==='elected'?55:50,unrest:30,support:0,monthsInOffice:0};}
function selfOfficial(s,u){var p=s.player;var mpi=myPartyInfo(s);return{name:p.name,kind:'self',side:'self',partyId:mpi.partyId,partyName:mpi.partyId?mpi.name:'무소속',pledgeId:u.myPledge||'economy',skill:clamp(Math.round(58+(p.stats.politics||0)*0.3+(p.stats.charm||0)*0.15),40,95),loyaltyBase:100,since:s.clock,termEnd:0,share:1};}
function newUnit(s,def){var pm=POST_MAP[def.post]||POSTS[0];var u={key:def.key,post:def.post,scopeType:def.scopeType,scopeId:def.scopeId,mode:pm.defaultMode,active:true,since:s.clock,modeChangedAt:0,official:null,election:null,directive:'pledge',myPledge:def.post==='pm'?'economy':'economy',nomMode:'primary',metrics:{fulfillment:0,approval:0,loyalty:0,security:50,unrest:30,support:0,monthsInOffice:0},cycle:0,byCount:0,auditCount:0,warnCount:0,auditAt:0,warnAt:0,auditFinding:null,lastMonth:'',monthCount:0,history:[],nextElectionAt:s.clock+FIRST_ELECT_DAYS*DAY_MIN,lastSettleClock:0,darkRisk:0};return u;}
function activateUnit(s,el,u){u.active=true;if(!u.official&&u.mode==='appointed'&&u.post==='pm'){u.official=selfOfficial(s,u);u.metrics=baseMetrics(s,u,u.official,0.5);}
if(u.mode==='elected'&&!u.official&&!u.election){u.nextElectionAt=dayStart(s.clock+(FIRST_ELECT_DAYS+(zHash('fe|'+u.key)%15))*DAY_MIN);scheduleElection(s,el,u,'regular',u.nextElectionAt,s.clock);}
ensureRegionEl(el,u.scopeId);}
function deactivateUnit(s,el,u){if(!u.active)return;u.active=false;if(u.election)u.election=null;if(u.official){recHistory(u,{at:s.clock,kind:'deactivate',action:'영토 이탈',winner:u.official.name,party:u.official.partyName||'',share:u.official.share||0,note:'보유 구역 소실로 자치단위 비활성'});u.official=null;}
u.metrics.approval=0;u.metrics.loyalty=0;u.metrics.fulfillment=0;}
function recHistory(u,rec){if(!Array.isArray(u.history))u.history=[];u.history.unshift(rec);if(u.history.length>12)u.history.length=12;}
function syncUnits(s,el){var owned=sim.ownedRegions?sim.ownedRegions(s):[];var defs=unitKeysFromRegions(owned);var seen={};defs.forEach(function(d){seen[d.key]=d;});Object.keys(el.units).forEach(function(k){var u=el.units[k];if(!u)return;if(!seen[k]&&u.active)deactivateUnit(s,el,u);else if(!seen[k]&&!u.active){}});defs.forEach(function(d){var u=el.units[d.key];var isNew=false;if(!u){u=el.units[d.key]=newUnit(s,d);isNew=true;}
u.post=d.post;u.scopeType=d.scopeType;u.scopeId=d.scopeId;if(isNew||!u.active)activateUnit(s,el,u);if(u.official&&u.official.kind==='sub'&&u.official.subUid){var sub=findSub(s,u.official.subUid);if(!sub){u.official=null;if(u.post==='pm'&&u.mode==='appointed'){u.official=selfOfficial(s,u);u.metrics=baseMetrics(s,u,u.official,0.5);}
else if(u.mode==='elected'&&!u.election&&!u.official)u.nextElectionAt=s.clock+FIRST_ELECT_DAYS*DAY_MIN;}}});}
function handleGeneration(s,el){var gen=s.generation||1;if(el.generation===gen)return;var prev=el.generation||1;el.generation=gen;var active=activeUnits(s,el);var n=0,mpi=myPartyInfo(s);active.forEach(function(u){if(!u.official)return;if(u.official.kind==='self'){u.official.name=s.player.name;u.official.partyId=mpi.partyId;u.official.partyName=mpi.partyId?mpi.name:'무소속';u.metrics.loyalty=100;}else if(u.official.kind==='sub'){var sub=findSub(s,u.official.subUid);if(sub){u.official.name=sub.name;u.metrics.loyalty=clamp(Math.round(sub.loyalty),0,100);}}else{u.metrics.loyalty=clamp(r2(u.metrics.loyalty-8),5,100);if(u.official.kind==='bureaucrat'){u.official.name=u.official.name||randomName('m');}}
n++;});pushFeed(s,'🏛️ '+prev+'→'+gen+'대 승계 — 영토 자치단위 '+active.length+'곳의 단위장·임기·진행 중 선거가 그대로 이어집니다 (비-심복 단체장 충성도 −8 조정)','info');void n;}
function tierPartyFactor(unit){var pm=POST_MAP[unit.post];return pm?pm.partyFactor:0.3;}
function avgSupport(s,regs){var sum=0,n=0;for(var i=0;i<regs.length;i++){var rs=s.regions&&s.regions[regs[i].id];if(!rs)continue;sum+=(+rs.support||0);n++;}
return n?sum/n:40;}
function nominateSpec(s,el,unit,mode,cycleNo,curName){var seed='elc|'+unit.key+'|'+cycleNo;var h=zHash(seed+'#my');var tierBoost=unit.post==='pm'?4:unit.post==='sido'?3:unit.post==='group'?2:0;var out={nomMode:mode,loyaltyBase:76,name:null,subUid:null,skill:55};if(mode==='strategic'){var sub=pickStrategicSub(s,el,unit);if(sub){out.name=sub.name;out.subUid=sub.uid;out.skill=clamp(58+(sub.level||1)*6+tierBoost,50,92);out.loyaltyBase=60;}else{out.name=curName||randomName(h%2?'m':'f');out.skill=clamp(52+(h%18)+tierBoost,45,88);out.loyaltyBase=58;}}else if(mode==='single'){out.name=curName||randomName(h%2?'m':'f');out.skill=clamp(52+(h%16)+tierBoost,45,88);out.loyaltyBase=73;}else{out.name=curName||randomName(h%2?'m':'f');out.skill=clamp(46+(h%16)+tierBoost,40,84);out.loyaltyBase=77;}
return out;}
function subBusyUnit(s,el,sub,ownKey){if(!sub)return null;for(var k in el.units){var u=el.units[k];if(!u||!u.active||k===ownKey)continue;if(u.official&&u.official.kind==='sub'&&u.official.subUid===sub.uid)return k;}
if(sub.regionId)return'dong:'+sub.regionId;if(sub.scopeType&&sub.scopeId!=null&&sub.scopeId!==''){var st0=String(sub.scopeType);var post0=st0==='country'?'pm':(st0==='sido'||st0==='zone')?'sido':st0==='group'?'group':st0==='dong'?'dong':st0;return post0+':'+sub.scopeId;}
if(sub.groupId)return'group:'+sub.groupId;return null;}
function pickStrategicSub(s,el,unit){var subs=(s.player&&s.player.subordinates)||[];var best=null;for(var i=0;i<subs.length;i++){var sb=subs[i];if(!sb)continue;if(subBusyUnit(s,el,sb,unit.key))continue;if(!best){best=sb;continue;}
var sc=(sb.type==='politics'?10:sb.type==='econ'?4:0)+(sb.level||1);var bc=(best.type==='politics'?10:best.type==='econ'?4:0)+(best.level||1);if(sc>bc)best=sb;}
return best;}
function genCandidates(s,el,unit,cycleNo,nomMode){var e=ensureExt(s);var mpi=myPartyInfo(s);var count=(unit.post==='dong'||unit.post==='council'||unit.post==='metro')?3:4;var seed='elc|'+unit.key+'|'+cycleNo;var cands=[];var spec=nominateSpec(s,el,unit,nomMode,cycleNo,null);cands.push({id:'c0',side:'my',name:spec.name,subUid:spec.subUid||null,partyId:mpi.partyId,partyName:mpi.partyId?mpi.name:'무소속',pledgeId:unit.myPledge||'economy',skill:spec.skill,loyaltyBase:spec.loyaltyBase,nomMode:spec.nomMode,baseBonus:r2((rand01(seed+'#b0')-0.5)*3.0)});var ais=[];if(e.parties){ais=Object.keys(e.parties).filter(function(k){return e.parties[k]&&e.parties[k].isAI&&k!==mpi.partyId;})
.sort(function(a,b){return(e.parties[b].support||0)-(e.parties[a].support||0);});}
var pledgePool=['welfare','development','taxcut','security','transit','economy'];var aiN=count>=4?2:1;for(var i=0;i<aiN;i++){var pk=ais.length?ais[i%ais.length]:null;var pt=pk?e.parties[pk]:null;var h=zHash(seed+'#a'+i);var pg=pt?pledgePool[((pt.ideology||'').indexOf('보수')>=0||(pt.ideology||'').indexOf('시장')>=0||(pt.ideology||'').indexOf('감세')>=0)?(i===0?'taxcut':'development'):(i===0?'welfare':'transit')]:pledgePool[h%pledgePool.length];cands.push({id:'c'+(i+1),side:'ai',name:randomName(h%2?'m':'f'),partyId:pt?pt.id:null,partyName:pt?pt.name:'무소속',pledgeId:pg,skill:clamp(44+(h%22)+(unit.post==='pm'?3:0),38,82),loyaltyBase:42,nomMode:null,baseBonus:r2((rand01(seed+'#b'+(i+1))-0.5)*3.0)});}
var hi=zHash(seed+'#ind');cands.push({id:'c'+(aiN+1),side:'ind',name:randomName(hi%2?'m':'f'),partyId:null,partyName:'무소속',pledgeId:pledgePool[hi%pledgePool.length],skill:clamp(42+(hi%20),36,78),loyaltyBase:48,nomMode:null,baseBonus:r2((rand01(seed+'#bi')-0.5)*3.0)});return cands.slice(0,count);}
function candidateScore(s,el,unit,cand,election){var e=ensureExt(s);var p=s.player;var score=(cand.skill||50)*0.36+(cand.baseBonus||0);var pt=cand.partyId&&e.parties?e.parties[cand.partyId]:null;if(pt)score+=(+pt.support||0)*tierPartyFactor(unit)*(cand.side==='my'?1.0:1.0);else score+=cand.side==='my'?4.0:2.5;var regs=ownedRegionsInScope(s,unit);var supAvg=avgSupport(s,regs);score+=(supAvg-50)*0.12;if(cand.side==='my'){var nm=election?election.nomMode:unit.nomMode;score+=nm==='single'?2.0:nm==='primary'?3.6:4.8;score+=(sim.studentCouncilBonusOf?sim.studentCouncilBonusOf(s)*0.4:0);score+=Math.min(12,((election&&election.fund)||0)/3000000*1.2);score+=Math.min(8,(p.stats.politics||0)*0.06+(p.stats.charm||0)*0.04);if(election&&election.pressUsed)score+=4;if(election&&election.offbookUsed)score+=8;if(unit.official&&unit.official.kind==='elected'&&unit.official.side==='my')score+=((unit.metrics.approval||50)-50)*0.12;}else{score+=1.0;if(pt&&p.pol&&p.pol.partyId&&p.pol.partyId===pt.id)score+=2;}
if(cand.side==='my'&&nmOf(election,unit)==='single')score*=0.985;return Math.max(1,score);}
function nmOf(election,unit){return election?(election.nomMode||'primary'):(unit.nomMode||'primary');}
function previewShares(s,el,unit,election){var cands=election?election.candidates:[];var scores=cands.map(function(c){return candidateScore(s,el,unit,c,election);});var total=0;scores.forEach(function(v){total+=v;});if(!(total>0))total=1;return cands.map(function(c,i){return{cand:c,score:r2(scores[i]),share:Math.round(scores[i]/total*1000)/10};});}
function scheduleElection(s,el,unit,kind,atClock,nowClock){var cycleNo=(unit.cycle||0)+1;var mode=unit.nomMode||'primary';var cands=genCandidates(s,el,unit,cycleNo,mode);unit.election={kind:kind||'regular',at:dayStart(atClock),startedAt:nowClock!=null?nowClock:s.clock,cycle:cycleNo,candidates:cands,nomMode:mode,fund:Math.min(FUND_CAP,+unit.fund||0),pressUsed:false,offbookUsed:false,darkRisk:0};unit.fund=0;return unit.election;}
function resolveElection(s,el,unit,nowClock){var e=ensureExt(s);var p=s.player;var elc=unit.election;if(!elc)return null;var shares=previewShares(s,el,unit,elc);if(!shares.length){unit.election=null;return null;}
var caught=false;if(elc.offbookUsed){var risk=clamp(elc.darkRisk||0.25,0.05,0.9);caught=rand01('elcAudit|'+unit.key+'|'+elc.cycle)<risk;}
var winner=shares[0];for(var i=1;i<shares.length;i++){if(shares[i].score>winner.score)winner=shares[i];}
if(caught){var alt=null;shares.forEach(function(x){if(x.cand.side!=='my'&&(!alt||x.score>alt.score))alt=x;});if(alt)winner=alt;p.corruptionRisk=clamp((p.corruptionRisk||0)+15,0,100);if(typeof p.lifetime.crimes==='number')p.lifetime.crimes++;pushFeed(s,'🚨 '+unitLabel(s,unit)+' 선거 — 비공식 후원 적발! 내 후보 당선 무효·득표 급감 (비리지수 +15)','bad');}
var c=winner.cand;var share=winner.share/100;var since=dayStart(nowClock!=null?nowClock:s.clock);var termEnd=dayStart(since+TERM_MIN)+60;var side=c.side;var loyaltyBase=c.loyaltyBase!=null?c.loyaltyBase:55;if(side==='my'){loyaltyBase=clamp(loyaltyBase+clamp((p.stats.charm||0)*0.05+(p.stats.politics||0)*0.05,0,8),8,95);}
var official={name:c.name,kind:'elected',side:side,partyId:c.partyId||null,partyName:c.partyName||'무소속',pledgeId:c.pledgeId||'economy',skill:c.skill||55,loyaltyBase:loyaltyBase,subUid:c.subUid||null,since:since,termEnd:termEnd,share:share,electionKind:elc.kind};var prev=unit.official;unit.official=official;unit.metrics=baseMetrics(s,unit,official,share);unit.metrics.security=unit.mode==='elected'?58:50;unit.cycle=elc.cycle||((unit.cycle||0)+1);unit.nextElectionAt=termEnd;unit.darkRisk=0;el.records.elections++;if(elc.kind==='by')el.records.byElections++;recHistory(unit,{at:since,kind:elc.kind,action:'당선',winner:c.name,party:c.partyName||'무소속',share:r2(share),note:(ELECTION_KIND_LABEL[elc.kind]||'선거')+(prev?' · 전임 '+prev.name:'')});unit.election=null;var label=unitLabel(s,unit);pushFeed(s,'🗳️ '+(ELECTION_KIND_LABEL[elc.kind]||'선거')+' — '+label+' '+c.name+' ('+(c.partyName||'무소속')+') 당선 · 득표율 '+r1(share*100)+'% · 임기 4년',side==='my'?'good':'info');pushNews(s,{tag:'[지방선거]',cat:'politics',headline:'🗳️ '+label+' '+(ELECTION_KIND_LABEL[elc.kind]||'선거')+' — '+c.name+' ('+(c.partyName||'무소속')+') 당선, 득표율 '+r1(share*100)+'%',body:label+' 단체장 선거에서 '+c.name+' 후보가 '+r1(share*100)+'%를 얻어 당선됐다. 임기는 '+dateTxt(termEnd)+'까지 4년이다.',kind:side==='my'?'good':'info'});return{winner:c,share:share,caught:caught,shares:shares};}
function advanceElectDays(s,targetDay){var el=ensureEl(s,true);if(!el)return null;if(el.lastDay==null)el.lastDay=targetDay;if(targetDay<=el.lastDay)return el;var from=el.lastDay+1;if(targetDay-el.lastDay>4000)from=targetDay-4000;for(var day=from;day<=targetDay;day++){try{processElectDay(s,el,day);}catch(eDay){}}
el.lastDay=targetDay;return el;}
function processElectDay(s,el,day){var dayClock=day*DAY_MIN+60;var d=dtOf(dayClock);var units=activeUnits(s,el);for(var i=0;i<units.length;i++){var u=units[i];if(u.mode==='elected'){if(!u.election&&u.official&&u.official.kind==='elected'&&dayClock>=u.official.termEnd){scheduleElection(s,el,u,'regular',dayClock,dayClock);resolveElection(s,el,u,dayClock);}else if(u.election&&dayClock>=u.election.at){resolveElection(s,el,u,dayClock);}else if(!u.election){var electAt=(u.official&&u.official.kind==='elected')?u.official.termEnd:(u.nextElectionAt||0);if(!electAt){electAt=dayClock+FIRST_ELECT_DAYS*DAY_MIN;u.nextElectionAt=electAt;}
if(electAt-dayClock<=CAMPAIGN_DAYS*DAY_MIN)scheduleElection(s,el,u,'regular',electAt,dayClock);}}else if(u.mode==='appointed'){if(u.election)u.election=null;}}
if(d.d===1){var ym=d.y+'-'+pad2(d.m);for(var j=0;j<units.length;j++){try{settleUnitMonth(s,el,units[j],dayClock,ym);}catch(eMon){}}}}
function settleUnitMonth(s,el,u,dayClock,ym){if(u.lastMonth===ym)return;u.lastMonth=ym;var regs=ownedRegionsInScope(s,u);if(!regs.length)return;var off=u.official;var pl=PLEDGE_MAP[(off&&off.pledgeId)||'economy']||PLEDGE_MAP.economy;var dir=DIRECTIVE_MAP[u.directive]||DIRECTIVE_MAP.pledge;var pm=POST_MAP[u.post]||POSTS[0];var w=pm.weight;var eff=off?clamp((off.skill||50)/100,0.3,1)*clamp(0.5+nz(u.metrics.loyalty,50)/200,0.4,1):0.22;var isElected=u.mode==='elected';for(var i=0;i<regs.length;i++){var reg=regs[i];var rs=s.regions&&s.regions[reg.id];if(!rs||rs.owner!=='me')continue;var er=ensureRegionEl(el,reg.id);var dInc=0,dPrice=0,dSup=0,dStab=0;if(off){dInc=pl.inc*dir.inc*eff*w;dPrice=pl.price*dir.price*eff*w;dSup=pl.sup*dir.sup*eff*w+(isElected?0.15:-0.45)*w;dStab=pl.stab*dir.stab*eff*w+(isElected?0.35:-0.35)*w;if(!isElected)dInc+=0.006*eff*w;if(u.post==='council'||u.post==='metro'){dInc+=0.0020*eff;dStab+=0.25*eff;}
if(u.post==='pm'){dInc+=0.0015*eff;}}else{dSup=-0.45*w;dStab=-0.35*w;}
if(dInc)rs.incomeMult=clamp((rs.incomeMult||1)*(1+dInc),0.5,4);if(dPrice)rs.priceMult=clamp((rs.priceMult||1)*(1+dPrice),0.5,4);rs.support=clamp(r2((rs.support||0)+dSup),0,100);er.stability=clamp(r2(er.stability+dStab),0,100);er.unrest=clamp(r2(er.unrest+(50-er.stability)*0.08+(48-rs.support)*0.04),0,100);er.months=(er.months||0)+1;}
if(off){var supAvg=avgSupport(s,regs);var dFul=(pl.ful!=null?pl.ful:3)*eff*dir.ful;u.metrics.fulfillment=clamp(r2((u.metrics.fulfillment||0)+dFul),0,100);var targetApp=clamp(34+u.metrics.fulfillment*0.42+((off.skill||50)-50)*0.3+(supAvg-50)*0.25-(isElected?0:6),5,95);var curApp=nz(u.metrics.approval,50);u.metrics.approval=clamp(r2(curApp+(targetApp-curApp)*0.22),0,100);var p=s.player;if(off.kind==='self'){u.metrics.loyalty=100;}else if(off.kind==='sub'){var sub=findSub(s,off.subUid);if(sub)u.metrics.loyalty=clamp(Math.round(sub.loyalty),0,100);}else{var targetLoy;if(off.side==='my'){targetLoy=72+(off.skill-50)*0.2+(u.metrics.fulfillment-50)*0.15+(dir.id==='pledge'?4:0)+(p.stats.charm||0)*0.05;}else{targetLoy=36+(supAvg-50)*0.2+(p.stats.charm||0)*0.05+(dir.id==='welfare'?2:0)-(u.auditFinding==='corrupt'?6:0);}
var curLoy=nz(u.metrics.loyalty,50);u.metrics.loyalty=clamp(r2(curLoy+(clamp(targetLoy,5,95)-curLoy)*0.14),0,100);}
if(off.kind==='elected'&&off.side!=='my'&&u.metrics.loyalty<=10&&u.metrics.approval<=18&&!u.election){recHistory(u,{at:dayClock,kind:'resign',action:'자진사퇴',winner:off.name,party:off.partyName||'',share:r2((off.share||0)),note:'충성도·지지율 바닥 — 자진사퇴'});u.official=null;u.metrics.fulfillment=0;u.metrics.approval=0;u.metrics.loyalty=0;u.byCount=(u.byCount||0)+1;scheduleElection(s,el,u,'by',dayClock+BY_ELECT_DAYS*DAY_MIN,dayClock);pushFeed(s,'🏳️ '+unitLabel(s,u)+' '+off.name+' 자진사퇴 — 재보궐선거 발동 (D-7)','warn');}}else{u.metrics.fulfillment=clamp(r2((u.metrics.fulfillment||0)*0.85),0,100);u.metrics.approval=clamp(r2((u.metrics.approval||0)*0.85),0,100);}
u.metrics.support=r1(avgSupport(s,regs));u.metrics.unrest=r1(avgUnrest(el,regs));u.metrics.security=r1(avgStability(el,regs));u.monthCount=(u.monthCount||0)+1;u.lastSettleClock=dayClock;}
function avgStability(el,regs){var sum=0,n=0;for(var i=0;i<regs.length;i++){var er=el.regions[regs[i].id];if(!er)continue;sum+=er.stability;n++;}return n?sum/n:50;}
function avgUnrest(el,regs){var sum=0,n=0;for(var i=0;i<regs.length;i++){var er=el.regions[regs[i].id];if(!er)continue;sum+=er.unrest;n++;}return n?sum/n:30;}
function unitLabel(s,u){return postLabelOf(u)+' '+scopeNameOf(u);}
function controlOf(u){var off=u.official;if(u.mode==='appointed')return clamp(Math.round(68+((off&&off.skill)||50)*0.2+(off&&off.kind==='self'?8:0)),0,100);return clamp(Math.round(36+(nz(u.metrics.approval,50)*0.3)+(off&&off.side==='my'?12:0)),0,100);}
function rebellionRiskOf(u,el){var regs=ownedRegionsInScope(sim.state,u);var stab=avgStability(el,regs),sup=avgSupport(sim.state,regs);var loy=u.official?(u.metrics.loyalty||0):25;return clamp(Math.round(100-stab*0.65-sup*0.35-loy*0.15),0,100);}
function applyScopeSupport(s,u,delta){var regs=ownedRegionsInScope(s,u);for(var i=0;i<regs.length;i++){var rs=s.regions[regs[i].id];if(rs)rs.support=clamp(r2((rs.support||0)+delta),0,100);}}
function applyScopeStability(s,el,u,delta){var regs=ownedRegionsInScope(s,u);for(var i=0;i<regs.length;i++){var er=ensureRegionEl(el,regs[i].id);er.stability=clamp(r2(er.stability+delta),0,100);}}
function setUnitMode(s,el,u,newMode,nowClock,opts){opts=opts||{};if(newMode!=='elected'&&newMode!=='appointed')return fail('자치 방식 오류');if(u.mode===newMode)return fail('이미 '+MODE_LABEL[newMode]+'입니다');var prev=u.mode;u.mode=newMode;u.modeChangedAt=nowClock;el.records.switches++;if(newMode==='appointed'){if(u.election)u.election=null;if(u.official&&u.official.kind==='elected'){u.official.kind='appointed';u.metrics.loyalty=clamp(r2(nz(u.metrics.loyalty,50)-15),0,100);u.metrics.approval=clamp(r2(nz(u.metrics.approval,50)-4),0,100);if(!opts.noSupport)applyScopeSupport(s,u,-2);if(!opts.noSupport)applyScopeStability(s,el,u,-1.0);recHistory(u,{at:nowClock,kind:'mode',action:'임명제 전환',winner:u.official.name,party:u.official.partyName||'',share:0,note:'선거제→임명제 강제 전환 · 충성도 −15 · 지지율 −2'});if(!opts.silent)pushFeed(s,'🏛️ '+unitLabel(s,u)+' — 선거제→임명제 전환 ('+u.official.name+' 직위 유지·임명직 편입) · 통제력↑ · 민심·지지율 페널티','warn');}else{if(!opts.noSupport)applyScopeSupport(s,u,-1.2);if(!opts.silent)pushFeed(s,'🏛️ '+unitLabel(s,u)+' — 임명제 전환 · 통제력↑ · 지지율 페널티','info');}
u.nextElectionAt=0;}else{if(!opts.noSupport)applyScopeSupport(s,u,+1.0);if(!opts.noSupport)applyScopeStability(s,el,u,+1.5);if(!(u.official&&u.official.kind==='elected')&&!u.election){u.nextElectionAt=dayStart(nowClock+FIRST_ELECT_DAYS*DAY_MIN);scheduleElection(s,el,u,'regular',u.nextElectionAt,nowClock);}
recHistory(u,{at:nowClock,kind:'mode',action:'선거제 전환',winner:u.official?u.official.name:'',party:u.official?(u.official.partyName||''):'',share:0,note:'임명제→선거제 전환 · 지지율 +1 · 안정성 +1.5 · 선거 예정'});if(!opts.silent)pushFeed(s,'🗳️ '+unitLabel(s,u)+' — 선거제 전환 · 지지율 +1 · 안정성 +1.5 · 다음 선거 '+dateTxt(u.nextElectionAt),'good');}
void prev;return ok({key:u.key,mode:u.mode,control:controlOf(u)});}
function appointUnit(s,el,u,target,nowClock){if(u.mode!=='appointed')return fail('선거제 구역입니다 — 임명제로 전환한 뒤 임명할 수 있습니다');var p=s.player;var mpi=myPartyInfo(s);var official=null;var note='';if(target==='self'){if(u.post!=='pm')return fail('플레이어 본인은 수상(국가 총괄)만 직접 맡을 수 있습니다');official=selfOfficial(s,u);note='플레이어 본인 직할(수장 겸직)';}else if(target&&String(target).indexOf('sub:')===0){var uid=String(target).slice(4);var sub=findSub(s,uid);if(!sub)return fail('심복을 찾을 수 없습니다');var busy=subBusyUnit(s,el,sub,u.key);if(busy&&busy!==u.key)return fail('이미 다른 자리에 위임·임명된 심복입니다 ('+busy+') — 먼저 해제하세요');if(u.post==='pm'||u.post==='sido'||u.post==='group'||u.post==='dong'){var level=u.post==='pm'?'country':u.post;var scopeKey=u.scopeId;try{var asg=sim.actions&&sim.actions.assignSubHierarchy?sim.actions.assignSubHierarchy(sub.uid,level,scopeKey):null;if(asg&&asg.ok===false)return fail(asg.msg||'심복 위임 실패');}catch(eAsg){return fail('심복 위임 처리 중 오류: '+String(eAsg&&eAsg.message||eAsg).slice(0,60));}}
var typeBonus=sub.type==='politics'?8:sub.type==='econ'?4:2;official={name:sub.name,kind:'sub',side:'sub',subUid:sub.uid,partyId:mpi.partyId,partyName:mpi.partyId?mpi.name:'무소속',pledgeId:u.myPledge||'economy',skill:clamp(45+(sub.level||1)*8+typeBonus,40,95),loyaltyBase:clamp(Math.round(sub.loyalty),0,100),since:nowClock,termEnd:0,share:1};note='심복 '+sub.name+' (Lv.'+(sub.level||1)+' · 충성 '+Math.round(sub.loyalty)+'%) 임명';}else if(target==='bureaucrat'){var h=zHash('byr|'+u.key+'|'+(el.records.appointments+1)+'|'+nowClock);var g=h%2?'m':'f';official={name:randomName(g),kind:'bureaucrat',side:'bureaucrat',partyId:null,partyName:'무소속',pledgeId:u.myPledge||'economy',skill:clamp(40+(h%38),36,86),loyaltyBase:clamp(56+(h%16),40,82),since:nowClock,termEnd:0,share:1};note='일반 관료 '+official.name+' 임명';}else{return fail('임명 대상 오류 (self · sub:<uid> · bureaucrat)');}
var prev=u.official;if(prev&&prev.kind==='sub'&&prev.subUid&&prev.subUid!==(official.subUid||null)&&(u.post==='pm'||u.post==='sido'||u.post==='group'||u.post==='dong')){try{releaseSubMirror(s,prev.subUid);}catch(eRel){}}
u.official=official;var base=baseMetrics(s,u,{skill:official.skill,kind:official.kind,loyaltyBase:official.loyaltyBase},0.45);if(u.metrics&&u.metrics.monthsInOffice)base.monthsInOffice=u.metrics.monthsInOffice;u.metrics=base;u.auditFinding=null;el.records.appointments++;recHistory(u,{at:nowClock,kind:'appoint',action:'임명',winner:official.name,party:official.partyName||'',share:0,note:note+(prev?' · 전임 '+prev.name:'')});pushFeed(s,'👑 '+unitLabel(s,u)+' — '+note,'good');return ok({key:u.key,official:official.name,kind:official.kind});}
function releaseSubMirror(s,subUid){var sub=findSub(s,subUid);if(!sub)return;try{if(sub.regionId){if(sim.actions&&sim.actions.unassignSubordinate)sim.actions.unassignSubordinate(sub.uid);}
else if(sub.scopeType||sub.groupId){if(sim.actions&&sim.actions.unassignSubordinateScope)sim.actions.unassignSubordinateScope(sub.uid);}}catch(e){}}
function dismissUnit(s,el,u,nowClock){var off=u.official;if(!off)return fail('해임할 단체장이 없습니다');var corrupt=u.auditFinding==='corrupt';if(off.kind==='sub'&&off.subUid){releaseSubMirror(s,off.subUid);var sub=findSub(s,off.subUid);if(sub)sub.loyalty=clamp(r2((sub.loyalty||50)-10),0,100);}
recHistory(u,{at:nowClock,kind:'dismiss',action:'해임',winner:off.name,party:off.partyName||'',share:r2(off.share||0),note:(corrupt?'감사 적발 후 해임':'해임')});u.official=null;u.metrics.fulfillment=0;u.metrics.approval=0;u.metrics.loyalty=0;u.auditFinding=null;el.records.dismissals++;if(u.post==='pm'){u.official=selfOfficial(s,u);u.metrics=baseMetrics(s,u,u.official,0.5);pushFeed(s,'👑 수상 해임 — 플레이어 직할(수장 겸직)로 복귀','info');return ok({key:u.key,mode:u.mode,byElection:false});}
if(u.mode==='elected'){if(u.election)u.election=null;u.byCount=(u.byCount||0)+1;applyScopeSupport(s,u,corrupt?1.5:-2);scheduleElection(s,el,u,'by',nowClock+BY_ELECT_DAYS*DAY_MIN,nowClock);pushFeed(s,'🚫 해임 — '+unitLabel(s,u)+' '+off.name+(corrupt?' (감사 적발)':'')+' · 지지율 '+(corrupt?'+1.5':'−2')+' · 재보궐선거 발동 (D-7)',corrupt?'good':'warn');pushNews(s,{tag:'[지방선거]',cat:'politics',headline:'🚫 '+unitLabel(s,u)+' '+off.name+' 해임 — 재보궐선거 발동',body:unitLabel(s,u)+' 단체장 '+off.name+'이(가) 해임됐다. 7일 뒤 재보궐선거로 후임을 선출한다.',kind:corrupt?'good':'warn'});return ok({key:u.key,mode:u.mode,byElection:true,at:u.election.at});}
pushFeed(s,'🚫 해임 — '+unitLabel(s,u)+' '+off.name+' · 후임 임명 대기','info');return ok({key:u.key,mode:u.mode,byElection:false});}
function auditUnit(s,el,u,nowClock){var off=u.official;if(!off)return fail('감사할 단체장이 없습니다');if(u.auditAt&&nowClock<u.auditAt+AUDIT_CD)return fail('감사 쿨다운 '+Math.ceil((u.auditAt+AUDIT_CD-nowClock)/DAY_MIN)+'일');if(s.player.cash<AUDIT_COST)return fail('감사 비용 부족 ('+sim.fmtWonX(AUDIT_COST)+')');s.player.cash-=AUDIT_COST;s.player.lifetime.spent+=AUDIT_COST;ledgerAdd(s,'정치','지방 자치단체장 감사 비용 — '+unitLabel(s,u),-AUDIT_COST,[{k:'정치',t:'회계·비리 감사단 운영비 ('+unitLabel(s,u)+')',a:-AUDIT_COST}]);u.auditAt=nowClock;u.auditCount=(u.auditCount||0)+1;el.records.audits++;var prob=0.18+(nz(u.metrics.loyalty,50)<45?0.28:0)+(nz(u.metrics.approval,50)<42?0.20:0)+(u.mode==='appointed'?0.08:0)-(off.side==='my'?0.10:0);prob=clamp(prob,0.05,0.85);var r=rand01('audit|'+u.key+'|'+(u.auditCount-1));if(r<prob){u.auditFinding='corrupt';u.metrics.approval=clamp(r2(nz(u.metrics.approval,50)-10),0,100);u.metrics.loyalty=clamp(r2(nz(u.metrics.loyalty,50)-8),0,100);u.metrics.fulfillment=clamp(r2((u.metrics.fulfillment||0)-6),0,100);recHistory(u,{at:nowClock,kind:'audit',action:'감사 적발',winner:off.name,party:off.partyName||'',share:0,note:'부정·비리 적발 — 지지율 −10 · 해임 시 지지율 +1.5'});pushFeed(s,'🔍 감사 — '+unitLabel(s,u)+' '+off.name+' 부정·비리 적발! 지지율·충성도·공약 이행도 하락 · 해임 시 명분','warn');return ok({key:u.key,finding:'corrupt',approval:u.metrics.approval,loyalty:u.metrics.loyalty});}
u.auditFinding='clean';u.metrics.approval=clamp(r2(nz(u.metrics.approval,50)+2),0,100);u.metrics.loyalty=clamp(r2(nz(u.metrics.loyalty,50)+3),0,100);recHistory(u,{at:nowClock,kind:'audit',action:'감사 이상 없음',winner:off.name,party:off.partyName||'',share:0,note:'회계·집행 투명 — 지지율 +2 · 충성도 +3'});pushFeed(s,'🔍 감사 — '+unitLabel(s,u)+' '+off.name+' 이상 없음 (투명 집행 확인 · 지지율 +2 · 충성도 +3)','good');return ok({key:u.key,finding:'clean',approval:u.metrics.approval,loyalty:u.metrics.loyalty});}
function warnUnit(s,el,u,nowClock){var off=u.official;if(!off)return fail('경고할 단체장이 없습니다');if(u.warnAt&&nowClock<u.warnAt+WARN_CD)return fail('경고 쿨다운 '+Math.ceil((u.warnAt+WARN_CD-nowClock)/DAY_MIN)+'일');u.warnAt=nowClock;u.warnCount=(u.warnCount||0)+1;var gain=u.mode==='appointed'?8:5;if(off.kind==='sub'&&off.subUid){var sub=findSub(s,off.subUid);if(sub)sub.loyalty=clamp(r2((sub.loyalty||50)+6),0,100);u.metrics.loyalty=clamp(r2(nz(u.metrics.loyalty,50)+gain),0,100);}
else if(off.kind!=='self')u.metrics.loyalty=clamp(r2(nz(u.metrics.loyalty,50)+gain),0,100);u.metrics.approval=clamp(r2(nz(u.metrics.approval,50)-3),0,100);recHistory(u,{at:nowClock,kind:'warn',action:'경고',winner:off.name,party:off.partyName||'',share:0,note:'권고·경고 — 충성도 +'+gain+' · 지지율 −3'});pushFeed(s,'⚠️ 경고 — '+unitLabel(s,u)+' '+off.name+' · 충성도 +'+gain+' · 지지율 −3','info');return ok({key:u.key,loyalty:u.metrics.loyalty,approval:u.metrics.approval});}
function electAct(kind,key,val){var s=sim.state;if(!s||!s.player||!s.player.alive)return fail('진행 중인 생명이 없습니다');var el=electSync(s);if(!el)return fail('자치선거 상태를 초기화할 수 없습니다');var nowClock=s.clock;if(kind==='bulkMode'){var nm=String(val||'');if(nm!=='elected'&&nm!=='appointed')return fail('자치 방식 오류');var active=activeUnits(s,el);var changed=0;var touched={};active.forEach(function(u){if(u.post==='pm')return;if(u.mode===nm)return;var res=setUnitMode(s,el,u,nm,nowClock,{noSupport:true,silent:true});if(res&&res.ok){changed++;ownedRegionsInScope(s,u).forEach(function(r){touched[r.id]=1;});}});Object.keys(touched).forEach(function(rid){var rs=s.regions[rid];if(!rs)return;rs.support=clamp(r2((rs.support||0)+(nm==='elected'?1.0:-2.0)),0,100);var er=ensureRegionEl(el,rid);er.stability=clamp(r2(er.stability+(nm==='elected'?1.5:-1.0)),0,100);});pushFeed(s,(nm==='elected'?'🗳️':'🏛️')+' 일괄 전환 — '+changed+'개 자치단위를 '+MODE_LABEL[nm]+'로 바꿨습니다'+(nm==='appointed'?' (통제력↑ · 민심·지지율 페널티)':' (지지율·안정성 보너스 · 선거 예정)'),changed?'good':'info');return ok({changed:changed,mode:nm});}
if(kind==='bulkNow'){var done=0,active2=activeUnits(s,el);active2.forEach(function(u){if(u.mode==='elected'&&u.election){var r0=resolveElection(s,el,u,nowClock);if(r0)done++;}});return ok({resolved:done,msg:done?'🗳️ 예정 선거 '+done+'건 일괄 개표 완료':'예정된 선거가 없습니다'});}
var u=el.units[key];if(!u||!u.active)return fail('자치단위를 찾을 수 없습니다 — 보유 영토가 있는 구역만 관리할 수 있습니다');if(kind==='setMode')return setUnitMode(s,el,u,String(val||''),nowClock,{});if(kind==='nominate'){var nmode=String(val||'');if(!NOM_MAP[nmode])return fail('공천 방식 오류 (single·primary·strategic)');u.nomMode=nmode;if(u.election){var mine=null;u.election.candidates.forEach(function(c){if(c.side==='my')mine=c;});if(mine){var spec=nominateSpec(s,el,u,nmode,u.election.cycle,mine.name);if(nmode==='strategic'&&spec.subUid){mine.name=spec.name;mine.subUid=spec.subUid;}
else if(mine.subUid&&!spec.subUid){mine.subUid=null;}
mine.skill=spec.skill;mine.loyaltyBase=spec.loyaltyBase;mine.nomMode=nmode;}
u.election.nomMode=nmode;}
pushFeed(s,'🎯 '+unitLabel(s,u)+' 공천 방식 — '+NOM_MAP[nmode].name+' ('+NOM_MAP[nmode].desc+')','info');return ok({key:u.key,nomMode:nmode,msg:NOM_MAP[nmode].name+' 확정'});}
if(kind==='pledge'){var pid=String(val||'');if(!PLEDGE_MAP[pid])return fail('공약 오류');u.myPledge=pid;if(u.election){u.election.candidates.forEach(function(c){if(c.side==='my')c.pledgeId=pid;});}
else if(u.official&&u.official.side==='my'){u.official.pledgeId=pid;u.metrics.fulfillment=Math.max(0,r2((u.metrics.fulfillment||0)-25));pushFeed(s,'📜 '+unitLabel(s,u)+' 공약 변경 — '+PLEDGE_MAP[pid].name+' (이행도 재산정 '+Math.round(u.metrics.fulfillment)+'%)','info');}else pushFeed(s,'📜 '+unitLabel(s,u)+' 내 후보 공약 — '+PLEDGE_MAP[pid].name,'info');return ok({key:u.key,pledge:pid,msg:'공약 — '+PLEDGE_MAP[pid].name});}
if(kind==='directive'){var did=String(val||'');if(!DIRECTIVE_MAP[did])return fail('정책 지침 오류');u.directive=did;pushFeed(s,'🧭 '+unitLabel(s,u)+' 정책 지침 — '+DIRECTIVE_MAP[did].name+' ('+DIRECTIVE_MAP[did].desc+')','info');return ok({key:u.key,directive:did,msg:'정책 지침 — '+DIRECTIVE_MAP[did].name});}
if(kind==='fund'){var amt=Math.round(+val||0);if(FUND_STEPS.indexOf(amt)<0)return fail('지원금은 '+FUND_STEPS.map(function(x){return sim.fmtWonX(x);}).join(' / ')+' 중 선택');             if(u.mode!=='elected'||!u.election)return fail('진행 중인 선거가 없습니다');if(u.election.fund>=FUND_CAP)return fail('지원금 상한('+sim.fmtWonX(FUND_CAP)+')에 도달했습니다');             if(s.player.cash<amt)return fail('현금 부족 ('+sim.fmtWonX(amt)+' 필요)');var add=Math.min(amt,FUND_CAP-(u.election.fund||0));s.player.cash-=add;s.player.lifetime.spent+=add;u.election.fund=(u.election.fund||0)+add;ledgerAdd(s,'정치','지방선거 지원금 — '+unitLabel(s,u)+' (선거비)',-add,[{k:'정치',t:unitLabel(s,u)+' 후보 선거사무소·홍보 지원금',a:-add}]);pushFeed(s,'💵 '+unitLabel(s,u)+' 선거 지원금 '+sim.fmtWonX(add)+' 투입 (누적 '+sim.fmtWonX(u.election.fund)+')','money');return ok({key:u.key,fund:u.election.fund,msg:'지원금 '+sim.fmtWonX(add)+' 투입'});}
if(kind==='audit')return auditUnit(s,el,u,nowClock);if(kind==='warn')return warnUnit(s,el,u,nowClock);if(kind==='dismiss')return dismissUnit(s,el,u,nowClock);if(kind==='appoint')return appointUnit(s,el,u,String(val||''),nowClock);if(kind==='snap'){if(u.mode!=='elected')return fail('임명제 구역입니다 — 선거제로 전환한 뒤 선거를 치를 수 있습니다');if(u.election){var r1x=resolveElection(s,el,u,nowClock);if(!r1x)return fail('개표할 선거가 없습니다');return ok({key:u.key,winner:r1x.winner.name,share:r1x.share,msg:'🗳️ 개표 완료 — '+r1x.winner.name+' ('+(r1x.winner.partyName||'무소속')+') 당선 '+r1(r1x.share*100)+'%'});}
if(s.player.cash<SNAP_COST)return fail('선거 관리 비용 부족 ('+sim.fmtWonX(SNAP_COST)+')');s.player.cash-=SNAP_COST;s.player.lifetime.spent+=SNAP_COST;ledgerAdd(s,'정치','조기 지방선거 실시 비용 — '+unitLabel(s,u),-SNAP_COST,[{k:'정치',t:unitLabel(s,u)+' 조기선거 투표관리·개표 운영비',a:-SNAP_COST}]);scheduleElection(s,el,u,'snap',nowClock,nowClock);var r1y=resolveElection(s,el,u,nowClock);if(!r1y)return fail('선거 개최 실패');return ok({key:u.key,winner:r1y.winner.name,share:r1y.share,msg:'🗳️ 조기선거 — '+r1y.winner.name+' ('+(r1y.winner.partyName||'무소속')+') 당선 '+r1(r1y.share*100)+'%'});}
if(kind==='press'){if(!isAdultOn(s))return fail('지금은 사용할 수 없는 선택입니다');if(u.mode!=='elected'||!u.election)return fail('진행 중인 선거가 없습니다');if(u.election.pressUsed)return fail('이번 선거 여론전은 이미 사용했습니다');if(s.player.cash<PRESS_COST)return fail('여론전 비용 부족 ('+sim.fmtWonX(PRESS_COST)+')');s.player.cash-=PRESS_COST;s.player.lifetime.spent+=PRESS_COST;ledgerAdd(s,'정치','선거 여론전·광고 — '+unitLabel(s,u),-PRESS_COST,[{k:'정치',t:unitLabel(s,u)+' 방송·온라인 여론전 집행',a:-PRESS_COST}]);u.election.pressUsed=true;pushFeed(s,'📣 '+unitLabel(s,u)+' 여론전 집행 — 내 후보 지지율↑ ('+sim.fmtWonX(PRESS_COST)+')','money');return ok({key:u.key,msg:'📣 여론전 집행 완료'});}
if(kind==='offbook'){if(!isAdultOn(s))return fail('지금은 사용할 수 없는 선택입니다');if(u.mode!=='elected'||!u.election)return fail('진행 중인 선거가 없습니다');if(u.election.offbookUsed)return fail('이번 선거 비공식 후원은 이미 사용했습니다');u.election.offbookUsed=true;u.election.darkRisk=clamp((u.election.darkRisk||0)+0.25,0.1,0.9);u.darkRisk=clamp((u.darkRisk||0)+0.25,0,0.95);pushFeed(s,'💰 '+unitLabel(s,u)+' 비공식 후원 — 내 후보 지지율↑ · 적발 시 당선 무효 리스크 ('+Math.round(u.election.darkRisk*100)+'%)','warn');return ok({key:u.key,risk:u.election.darkRisk,msg:'💰 비공식 후원 투입 (적발 리스크 '+Math.round(u.election.darkRisk*100)+'%)'});}
return fail('알 수 없는 자치선거 액션: '+kind);}
function unitRegionStats(s,el,u){var regs=ownedRegionsInScope(s,u);var stab=avgStability(el,regs),sup=avgSupport(s,regs),unr=avgUnrest(el,regs);var loy=u.official?(u.metrics.loyalty||0):25;return{regionCount:regs.length,regionNames:regs.slice(0,3).map(function(r){return r.name;}),support:r1(sup),stability:r1(stab),unrest:r1(unr),rebellionRisk:Math.round(clamp(100-stab*0.65-sup*0.35-loy*0.15,0,100))};}
function unitView(s,el,u,ownedOpt){var pm=POST_MAP[u.post]||POSTS[0];var regs=ownedRegionsInScope(s,u,ownedOpt);var st=unitRegionStats(s,el,u);var off=u.official;var view={key:u.key,post:u.post,postLabel:postLabelOf(u),postIcon:pm.icon,scopeName:scopeNameOf(u),label:unitLabel(s,u),mode:u.mode,modeLabel:MODE_LABEL[u.mode]||u.mode,active:!!u.active,directive:u.directive,directiveLabel:(DIRECTIVE_MAP[u.directive]||DIRECTIVE_MAP.pledge).name,myPledge:u.myPledge||'economy',pledgeLabel:(PLEDGE_MAP[u.myPledge||'economy']||PLEDGE_MAP.economy).name,nomMode:u.nomMode||'primary',nomModeLabel:(NOM_MAP[u.nomMode||'primary']||NOM_MAP.primary).name,control:controlOf(u),byCount:u.byCount||0,auditCount:u.auditCount||0,warnCount:u.warnCount||0,auditFinding:u.auditFinding||null,monthCount:u.monthCount||0,cycle:u.cycle||0,history:(u.history||[]).slice(0,4).map(function(h){return{at:h.at,date:dateTxt(h.at),action:h.action,winner:h.winner,party:h.party,share:h.share,note:h.note};}),official:null,election:null,nextElectionAt:0,dday:null,regionCount:st.regionCount,regionNames:st.regionNames,support:st.support,stability:st.stability,unrest:st.unrest,rebellionRisk:st.rebellionRisk,approval:Math.round(u.metrics.approval||0),loyalty:Math.round(u.metrics.loyalty||0),fulfillment:Math.round(u.metrics.fulfillment||0),auditCost:AUDIT_COST,snapCost:SNAP_COST,pressCost:PRESS_COST,availableSubs:[],adultActions:isAdultOn(s)};if(off){view.official={name:off.name,kind:off.kind,kindLabel:KIND_LABEL[off.kind]||off.kind,side:off.side,sideLabel:SIDE_LABEL[off.side]||off.side,partyName:off.partyName||'무소속',partyId:off.partyId||null,pledgeId:off.pledgeId||'economy',pledgeName:(PLEDGE_MAP[off.pledgeId||'economy']||PLEDGE_MAP.economy).name,skill:off.skill||50,since:off.since||0,sinceTxt:dateTxt(off.since||s.clock),termEnd:off.termEnd||0,share:off.share||0,subUid:off.subUid||null};}
if(u.election){var shares=previewShares(s,el,u,u.election);view.election={kind:u.election.kind,kindLabel:ELECTION_KIND_LABEL[u.election.kind]||u.election.kind,at:u.election.at,atTxt:dateTxt(u.election.at),dday:Math.max(0,Math.ceil((u.election.at-s.clock)/DAY_MIN)),cycle:u.election.cycle,fund:u.election.fund||0,pressUsed:!!u.election.pressUsed,offbookUsed:!!u.election.offbookUsed,darkRisk:u.election.darkRisk||0,nomMode:u.election.nomMode||'primary',candidates:shares.map(function(x){return{name:x.cand.name,side:x.cand.side,sideLabel:SIDE_LABEL[x.cand.side]||x.cand.side,partyName:x.cand.partyName||'무소속',pledgeId:x.cand.pledgeId,pledgeName:(PLEDGE_MAP[x.cand.pledgeId]||PLEDGE_MAP.economy).name,skill:x.cand.skill,share:x.share,isMy:x.cand.side==='my'};})};view.nextElectionAt=u.election.at;}else if(off&&off.kind==='elected'&&off.termEnd){view.nextElectionAt=off.termEnd;}else if(u.mode==='elected'){view.nextElectionAt=u.nextElectionAt||0;}
view.nextElectionTxt=view.nextElectionAt?dateTxt(view.nextElectionAt):null;view.dday=view.nextElectionAt?Math.max(0,Math.ceil((view.nextElectionAt-s.clock)/DAY_MIN)):null;if(u.mode==='appointed'){var subs=(s.player&&s.player.subordinates)||[];view.availableSubs=subs.map(function(sb){var busy=subBusyUnit(s,el,sb,u.key);return{uid:sb.uid,name:sb.name,level:sb.level||1,loyalty:Math.round(sb.loyalty||0),type:sb.type,busy:!!busy,busyKey:busy||null};});}
return view;}
function electSync(s){if(!s||!s.player)return null;var el=ensureEl(s,true);if(!el)return null;syncUnits(s,el);handleGeneration(s,el);advanceElectDays(s,dayIndexOf(s.clock));return el;}
function electSummary(s){var el=electSync(s);if(!el)return null;var ownedAllB268=sim.ownedRegions?sim.ownedRegions(s):[];var units=activeUnits(s,el).map(function(u){return unitView(s,el,u,ownedAllB268);});var elected=0,appointed=0,inProg=0,vacant=0,fulSum=0,appSum=0,n=0;units.forEach(function(v){if(v.mode==='elected')elected++;else appointed++;if(v.election)inProg++;if(!v.official)vacant++;if(v.official){fulSum+=v.fulfillment;appSum+=v.approval;n++;}});var owned=ownedAllB268;var pmView=null;for(var i=0;i<units.length;i++)if(units[i].post==='pm'){pmView=units[i];break;}
return{version:VERSION,ownedCount:owned.length,unitCount:units.length,electedCount:elected,appointedCount:appointed,inProgress:inProg,vacant:vacant,avgFulfillment:n?Math.round(fulSum/n):0,avgApproval:n?Math.round(appSum/n):0,pmKey:pmView?pmView.key:null,pmName:pmView&&pmView.official?pmView.official.name:null,units:units,adultActions:isAdultOn(s)};}
function electUnitView(s,key){var el=electSync(s);if(!el)return null;var u=el.units[key];if(!u||!u.active)return null;return unitView(s,el,u);}
function electPreview(s,key){var el=electSync(s);if(!el)return null;var u=el.units[key];if(!u||!u.election)return null;return previewShares(s,el,u,u.election).map(function(x){return{name:x.cand.name,side:x.cand.side,partyName:x.cand.partyName||'무소속',share:x.share,score:x.score};});}
function electRegionKeys(s,rid){var reg=W().REGIONS?W().REGIONS[rid]:null;if(!reg)return[];return unitKeysForRegion(reg);}
function electRegionCard(s,rid){var el=electSync(s);if(!el)return null;var reg=W().REGIONS?W().REGIONS[rid]:null;if(!reg)return null;var rs=s.regions&&s.regions[rid];if(!rs||rs.owner!=='me')return null;var keys=unitKeysForRegion(reg);var views=[];keys.forEach(function(k){var u=el.units[k];if(u&&u.active)views.push(unitView(s,el,u));});var er=ensureRegionEl(el,rid);var top=views.filter(function(v){return v.post==='dong';})[0]||null;var off=top&&top.official?top.official.name:null;var loy=0,cnt=0;views.forEach(function(v){if(v.official){loy+=v.loyalty;cnt++;}});var stab=er.stability,sup=rs.support;return{rid:rid,regionName:reg.fullName||reg.name,units:views,officialName:off,stability:r1(stab),unrest:r1(er.unrest),support:r1(sup),rebellionRisk:Math.round(clamp(100-stab*0.65-sup*0.35-(cnt?(loy/cnt)*0.15:0),0,100)),avgLoyalty:cnt?Math.round(loy/cnt):0,inProgress:views.filter(function(v){return!!v.election;}).length,adultActions:isAdultOn(s)};}
sim.electEnsure=function(s){return ensureEl(s,true);};sim.electSync=electSync;sim.electSummary=electSummary;sim.electUnitView=electUnitView;sim.electPreview=electPreview;sim.electRegionKeys=electRegionKeys;sim.electRegionCard=electRegionCard;sim.electAct=electAct;var electDailyBaseB73=function(s,d){if(!s||!s.player)return;if(!s.ext||!s.ext.elect){var el0=ensureEl(s,true);if(!el0)return;syncUnits(s,el0);handleGeneration(s,el0);advanceElectDays(s,dayIndexOf(s.clock));return;}
var el=ensureEl(s,true);if(!el)return;syncUnits(s,el);handleGeneration(s,el);advanceElectDays(s,dayIndexOf(s.clock));void d;};if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('elect',10,electDailyBaseB73,null);else sim.electDailyTick=electDailyBaseB73;try{if(sim.actions)sim.actions.electAct=electAct;}catch(eAct){}
sim.ELECT_CONST={version:VERSION,POSTS:POSTS,PLEDGES:PLEDGES,DIRECTIVES:DIRECTIVES,NOM_MODES:NOM_MODES,MODE_LABEL:MODE_LABEL,TERM_YEARS:TERM_YEARS,CAMPAIGN_DAYS:CAMPAIGN_DAYS,FIRST_ELECT_DAYS:FIRST_ELECT_DAYS,BY_ELECT_DAYS:BY_ELECT_DAYS,FUND_STEPS:FUND_STEPS,FUND_CAP:FUND_CAP,AUDIT_COST:AUDIT_COST,SNAP_COST:SNAP_COST,PRESS_COST:PRESS_COST};var API={version:VERSION,POSTS:POSTS,PLEDGES:PLEDGES,DIRECTIVES:DIRECTIVES,NOM_MODES:NOM_MODES,ensure:sim.electEnsure,sync:electSync,summary:electSummary,unitView:electUnitView,preview:electPreview,regionCard:electRegionCard,act:electAct,dailyTick:sim.electDailyTick};root.RW_ELECT=API;if(typeof module!=='undefined'&&module.exports)module.exports=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var INT=sim._int||{};var VERSION='BOND-CREDIT-B78';function W(){return INT.W||root.RW_WORLD||{};}
function L(){return INT.L||root.RW_LIFE||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function nz(v,d){if(typeof v==='number'&&isFinite(v))return v;if(typeof v==='string'&&v.trim()!==''&&isFinite(+v))return+v;return d;}
function r2(v){return Math.round((+v||0)*100)/100;}
function r1(v){return Math.round((+v||0)*10)/10;}
function r5(v){return Math.round((+v||0)*100000)/100000;}
function pad2(n){return n<10?'0'+n:''+n;}
function hasOwn(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function zHash(str){try{return sim.zHash32?sim.zHash32(String(str))>>>0:0;}catch(e){return 0;}}
function rand01(str){return zHash(str)/4294967296;}
function pushFeed(s,text,kind){try{if(sim.pushFeed)sim.pushFeed(s,text,kind);else if(INT.pushFeed)INT.pushFeed(s,text,kind);}catch(e){}}
function ledgerAdd(s,kind,label,amt,allowZero,detail){try{if(sim.ledgerAdd)sim.ledgerAdd(s,kind,label,amt,!!allowZero,detail);else if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,!!allowZero,detail);}catch(e){}}
function dtOf(clock){try{return sim.dt(clock);}catch(e){return{y:1970,m:1,d:1,dayKey:'1970-01-01'};}}
function ymOf(clock){var d=dtOf(clock);return d.y+'-'+pad2(d.m);}
function ok(x){var o={ok:true};if(x){for(var k in x)if(hasOwn(x,k))o[k]=x[k];}return o;}
function fail(msg,code){var o={ok:false,msg:msg};if(code)o.code=code;return o;}
function fmtWon(v){v=Math.round((+v||0)/((sim.currencyScaleNow)?sim.currencyScaleNow():1));var a=Math.abs(v);if(a>=1e12)return(v/1e12).toFixed(1)+'조';if(a>=1e8)return(v/1e8).toFixed(1)+'억';if(a>=1e4)return Math.round(v/1e4).toLocaleString('ko-KR')+'만원';return v.toLocaleString('ko-KR')+'원';}
function simName(id){try{var i=sim.finInst?sim.finInst(id):null;return i?(sim.finName?sim.finName(i):(i.publicName||id)):String(id||'');}catch(e){return String(id||'');}}
function ownedRegionsOf(s){try{return sim.ownedRegions?sim.ownedRegions(s):[];}catch(e){return[];}}
var DAY_MIN=1440,MONTH_MIN=Math.round(30.44*DAY_MIN),YEAR_MIN=365.2425*DAY_MIN;var MATURITIES=[3,6,12,24,36,48,60];var GRADES=['AAA','AA','A','BBB','BB','B','CCC','D'];var GRADE_IDX={AAA:0,AA:1,A:2,BBB:3,BB:4,B:5,CCC:6,D:7};var THRESH=[900,850,780,680,580,480,380];var SPREADS={AAA:0.5,AA:0.8,A:1.3,BBB:2.2,BB:4.0,B:6.8,CCC:11.0,D:0};var TERM_PREM={3:-0.30,6:-0.15,12:0,24:0.18,36:0.32,48:0.44,60:0.55};var SLOPE_BY_PHASE={boom:1.0,recovery:1.35,overheat:-0.6,recession:-0.9};var PHASE_KO={boom:'호황기',recovery:'회복기',overheat:'과열·인플레이션',recession:'불황·침체'};var ISSUE_PREMIUM=0.3;var ISSUE_FEE=0.01;var EARLY_FEE=0.015;var GRACE_FEE=0.01;var REFI_FEE=0.01;var REPRICE_REFI_FEE=0.003;var MISS_FEE=0.02;var STEP_UP_ONE=0.5,STEP_UP_TWO=1.0,STEP_UP_THREE=1.5;var REPRICE_ONE=0.4,REPRICE_TWO=0.7,REPRICE_THREE=1.0;var STEP_CAP_UP=3.0,STEP_CAP_DOWN=-2.0;var RATE_MIN_PCT=0.1,RATE_MAX_PCT=30;var MIN_ISSUE=1000000,MAX_AMOUNT=1e12;var MIN_BOND=1000000;var MAX_AMOUNT_HARD=1000000000000;var PERSONAL_LIMIT_MUL={AAA:1.3,AA:1.2,A:1.1,BBB:1.0,BB:0.85,B:0.7,CCC:0.5,D:0.2};var GRADE_LIMIT_MUL={AAA:2.0,AA:1.7,A:1.4,BBB:1.0,BB:0.7,B:0.45,CCC:0.25,D:0};var MAJOR_COUNTRIES=['kr','us','cn','jp','de','gb','fr','vn','in','br','sg','au','ca','tw','hk'];var HY_GRADES=['BB','B','CCC'];var HY_PROB={BB:0.02,B:0.05,CCC:0.12};var HY_NEXT={BB:'B',B:'CCC'};try{var Lc=L();if(Lc){Lc.FIN2_BOND_MAT=MATURITIES.slice();if(!Lc.FIN2_BOND_SPREADS||typeof Lc.FIN2_BOND_SPREADS!=='object')Lc.FIN2_BOND_SPREADS={};for(var gk in SPREADS)if(hasOwn(SPREADS,gk))Lc.FIN2_BOND_SPREADS[gk]=SPREADS[gk];}
if(sim.FIN2_BOND_SPREADS&&sim.FIN2_BOND_SPREADS!==(Lc&&Lc.FIN2_BOND_SPREADS)){for(var gk2 in SPREADS)if(hasOwn(SPREADS,gk2))sim.FIN2_BOND_SPREADS[gk2]=SPREADS[gk2];}
if(sim.FIN2_BOND_SPREADS){for(var gk3 in SPREADS)if(hasOwn(SPREADS,gk3))sim.FIN2_BOND_SPREADS[gk3]=SPREADS[gk3];}}catch(eBoost){}
function freshB(s){return{v:1,version:VERSION,gen:s.generation||1,lastMonthYm:'',lastDayKey:'',seq:0,ui:{mat:12},ratings:{personal:{},biz:{},faction:{},region:{},country:{}},issued:[],dunning:[],repricing:[],events:[],defaults:[],locks:{personalUntil:0},cooldowns:{corp:{},faction:{},region:{}},missCount:{},lastOfferYm:'',_genJustChanged:false};}
function ensureB(s){if(!s||!s.player)return null;try{if(sim.ensureFin)sim.ensureFin(s);}catch(eFin){}
if(!s.fin||typeof s.fin!=='object')s.fin={};var B=s.fin.b78;if(!B||typeof B!=='object')B=s.fin.b78=freshB(s);B.v=1;B.version=VERSION;if(typeof B.seq!=='number'||!isFinite(B.seq))B.seq=0;if(!B.ui||typeof B.ui!=='object')B.ui={mat:12};if(MATURITIES.indexOf(B.ui.mat)<0)B.ui.mat=12;if(!B.ratings||typeof B.ratings!=='object')B.ratings={};['personal','biz','faction','region','country'].forEach(function(k){if(!B.ratings[k]||typeof B.ratings[k]!=='object')B.ratings[k]={};});['issued','dunning','repricing','events','defaults'].forEach(function(k){if(!Array.isArray(B[k]))B[k]=[];});if(!B.locks||typeof B.locks!=='object')B.locks={personalUntil:0};if(!B.cooldowns||typeof B.cooldowns!=='object')B.cooldowns={};['corp','faction','region'].forEach(function(k){if(!B.cooldowns[k]||typeof B.cooldowns[k]!=='object')B.cooldowns[k]={};});if(!B.missCount||typeof B.missCount!=='object')B.missCount={};if(typeof B.lastMonthYm!=='string')B.lastMonthYm='';if(typeof B.lastDayKey!=='string')B.lastDayKey='';if(typeof B.lastOfferYm!=='string')B.lastOfferYm='';if(typeof B.gen!=='number'||!isFinite(B.gen)||B.gen<=0)B.gen=s.generation||1;B.issued.forEach(function(b){if(!b||typeof b!=='object')return;b.principal=Math.max(0,Math.round(nz(b.principal,nz(b.amount,0))));if(typeof b.outstanding!=='number'||!isFinite(b.outstanding)||b.outstanding<0)b.outstanding=Math.max(0,b.principal-Math.max(0,Math.round(nz(b.repaidPrincipal,0))));b.coupon=clamp(nz(b.coupon,1),0,RATE_MAX_PCT);if(typeof b.baseCoupon!=='number'||!isFinite(b.baseCoupon))b.baseCoupon=b.coupon;if(typeof b.stepPct!=='number'||!isFinite(b.stepPct))b.stepPct=0;b.stepPct=clamp(b.stepPct,STEP_CAP_DOWN,STEP_CAP_UP);b.matMonths=MATURITIES.indexOf(b.matMonths)>=0?b.matMonths:36;});return B;}
function nextId(B,prefix){B.seq=(nz(B.seq,0)+1);return prefix+':'+B.seq;}
function gradeFromScore(sc){sc=clamp(Math.round(nz(sc,0)),0,1000);for(var i=0;i<THRESH.length;i++)if(sc>=THRESH[i])return GRADES[i];return'D';}
function gradeIdx(g){var i=GRADE_IDX[String(g||'D')];return i==null?7:i;}
function isSubIG(g){return gradeIdx(g)>=4;}
function outlookFrom(prevScore,score){var d=score-prevScore;if(d>=20)return'긍정적';if(d<=-20)return'부정적';return'안정적';}
function scopeKo(sc){return sc==='personal'?'개인':(sc==='biz'||sc==='corp')?'기업':sc==='faction'?'세력':sc==='region'?'동네':'국가';}
function spreadOf(rating){var v=SPREADS[String(rating||'A')];return v==null?SPREADS.A:v;}
function phaseOf(s){return(s&&s.living&&s.living.macro&&s.living.macro.phase)||'boom';}
function slopeOf(s){var v=SLOPE_BY_PHASE[phaseOf(s)];return v==null?1.0:v;}
function baseRateOf(s){try{var by=sim.fin2P2&&sim.fin2P2.bondYield?sim.fin2P2.bondYield(s):null;if(typeof by==='number'&&isFinite(by))return clamp(by,0,20);}catch(e){}
var m=s&&s.living&&s.living.macro;return clamp(nz(m&&m.baseRate,3.5),0,20);}
function govYield(s,mat){mat=+mat;if(TERM_PREM[mat]==null)mat=12;return r2(clamp(baseRateOf(s)+TERM_PREM[mat]*slopeOf(s),0,30));}
function yieldFor(s,mat,rating){return r2(clamp(govYield(s,mat)+(rating==='D'?0:spreadOf(rating)),0,30));}
function issueCoupon(s,mat,grade){return r2(clamp(govYield(s,mat)+spreadOf(grade)+ISSUE_PREMIUM,RATE_MIN_PCT,RATE_MAX_PCT));}
function bondYieldCurve(s){var base=baseRateOf(s),ph=phaseOf(s),sl=slopeOf(s);var pts=MATURITIES.map(function(m){return{mat:m,yield:r2(clamp(base+TERM_PREM[m]*sl,0,30)),term:r2(TERM_PREM[m]*sl),label:m+'M'};});var y3=govYield(s,3),y12=govYield(s,12),y60=govYield(s,60);var sp63=r2(y60-y3),sp123=r2(y12-y3);var inv=(sp63<0)||(sp123<0);return{base:r2(base),phase:ph,phaseName:PHASE_KO[ph]||ph,slope:sl,points:pts,y3:y3,y12:y12,y60:y60,spread60_3:sp63,spread12_3:sp123,inverted:inv,alert:inv?('⚠️ 장단기 금리 역전 — 60M−3M '+(sp63>=0?'+':'')+sp63.toFixed(2)+'%p · 12M−3M '+(sp123>=0?'+':'')+sp123.toFixed(2)+'%p · 경기 침체 신호'):'',normalText:'정상 곡선 — 60M−3M '+(sp63>=0?'+':'')+sp63.toFixed(2)+'%p · 12M−3M '+(sp123>=0?'+':'')+sp123.toFixed(2)+'%p'};}
function personalCreditRating(s){var p=s.player;var score=clamp(Math.round(nz(p.creditScore,820)),0,1000);var grade=gradeFromScore(score),tier=null,tierName='';try{var ci=sim.creditInfo?sim.creditInfo(s):null;if(ci){tier=ci.tier;tierName=ci.name||'';}}catch(e){}
return{scope:'personal',targetId:'me',name:'개인',grade:grade,score:score,tier:tier,tierName:tierName};}
function findBiz(s,bizId){var list=(s.player.businesses||[]);for(var i=0;i<list.length;i++){var b=list[i];if(b&&(b.uid===bizId||String(b.uid)===String(bizId)))return b;}
return null;}
function bizCreditRating(s,bizId){var b=(bizId&&typeof bizId==='object')?bizId:findBiz(s,bizId);if(!b)return{scope:'biz',targetId:String(bizId||''),name:'',grade:'D',score:0,exists:false,note:'사업체 없음'};if(b.seized)return{scope:'biz',targetId:String(b.uid||''),name:b.name||'',grade:'D',score:0,exists:false,seized:true,note:'압류'};var bt=(L().BIZ_MAP||{})[b.typeId]||{};var rev=Math.max(0,nz(b.lastRev,0));var profit=nz(b.lastProfit,0);var annRev=rev*12;var margin=rev>0?profit/rev:(profit>0?0.1:(profit<0?-0.1:0));var assets=Math.max(0,(sim.bizAssetValueOf?nz(sim.bizAssetValueOf(b),0):nz(b.assetValue,nz(bt.cost,0)*(sim.bizTierDef?nz(sim.bizTierDef(bt,b.tier==null?1:b.tier).costMult,1):1))));var debt=Math.max(0,nz(b.debt,0)+nz(b.bizDebt,0)+nz(b.loanBalance,0));var debtRatio=debt/Math.max(1,assets||1);var score=620;score+=clamp((Math.log10(Math.max(1,annRev))-8)*40,-120,120);var profitAdj=clamp(margin*350,-180,150);if(profit<0)profitAdj-=50;score+=profitAdj;score+=clamp((Math.log10(Math.max(1,assets))-7)*26,-40,130);score-=clamp(debtRatio*110,0,220);var bizTaxDue=Math.max(0,nz(b.taxArrears,0)+nz(b.taxDue,0));if(bizTaxDue>0)score-=120;if(nz(b.localTaxArrears,0)>0)score-=60;if(b.bld&&b.bld.violated)score-=140;if(b.listed)score+=80;if(b.regType==='법인')score+=20;score+=Math.min(3,Math.max(0,nz(b.tier,0)))*15;score=clamp(Math.round(score),0,1000);return{scope:'biz',targetId:String(b.uid||''),name:b.name||'사업체',grade:gradeFromScore(score),score:score,exists:true,inputs:{annRev:Math.round(annRev),margin:r2(margin*100),debtRatio:r2(debtRatio*100),assets:Math.round(assets),debt:Math.round(debt),violated:!!(b.bld&&b.bld.violated),listed:!!b.listed,taxDue:bizTaxDue>0}};}
function factionCreditRating(s,fid){fid=String(fid||'me');var isMe=(fid==='me');var f=isMe?null:((s.factions||{})[fid]||null);if(!isMe&&!f)return{scope:'faction',targetId:fid,name:'',grade:'D',score:0,exists:false,note:'세력 없음'};var regs=[];try{regs=sim.ownedRegionsBy?sim.ownedRegionsBy(s,fid):[];}catch(e){regs=[];}
var n=regs.length;var cash=isMe?Math.max(0,nz(s.player.cash,0)+walletsTotal(s)):Math.max(0,nz(f.cash,0));var taxM=0,stabSum=0,supSum=0,cnt=0;var el=s.ext&&s.ext.elect?s.ext.elect:null;for(var i=0;i<regs.length;i++){var r=regs[i];var rs=(s.regions||{})[r.id];if(!rs)continue;taxM+=nz(r.income,0)*nz(rs.incomeMult,1)*0.5;var stab=55;try{if(el&&el.regions&&el.regions[r.id]&&typeof el.regions[r.id].stability==='number'&&isFinite(el.regions[r.id].stability))stab=el.regions[r.id].stability;}catch(e2){}
stabSum+=stab;supSum+=clamp(nz(rs.support,0),0,100);cnt++;}
var avgStab=cnt?stabSum/cnt:50,avgSup=cnt?supSum/cnt:0;var allies=0;try{allies=isMe?((s.ext&&s.ext.diplo&&s.ext.diplo.alliances)||[]).length:0;}catch(e3){}
var subs=isMe&&s.player.subordinates?s.player.subordinates.length:0;var power=f?nz(f.power,10):0,aggr=f?nz(f.aggression,0.5):0.3;var score=540;score+=Math.min(n,40)*6.5;score+=clamp((Math.log10(Math.max(1,cash))-7)*38,-80,130);if(taxM>0)score+=clamp((Math.log10(Math.max(1,taxM))-6)*30,-60,90);score+=clamp((avgStab-50)*2.0,-100,100);score+=clamp((avgSup-50)*1.2,-60,60);score+=Math.min(allies,4)*22+Math.min(subs,4)*6;if(f){score+=clamp((power-10)*5,-40,120);score-=clamp((aggr-0.5)*80,-20,60);}
score=clamp(Math.round(score),0,1000);var nm=f?(f.name||((f.org&&f.org.name)||fid)):'내 세력';return{scope:'faction',targetId:fid,name:nm,grade:gradeFromScore(score),score:score,exists:true,regions:n,cash:Math.round(cash),monthlyTax:Math.round(taxM),avgStability:r1(avgStab),avgSupport:r1(avgSup),allies:allies,subordinates:subs,power:power,aggression:aggr};}
function walletsTotal(s){var t=0;try{((s.player.fin&&s.player.fin.accounts)||[]).forEach(function(a){if(a&&a.status!=='closed'&&a.wallet&&nz(a.wallet.balance,0)>0)t+=a.wallet.balance;});}catch(e){}
return Math.round(t);}
function regionCreditRating(s,rid){rid=String(rid||'');var Wd=W();var reg=Wd.REGIONS?Wd.REGIONS[rid]:null;var rs=s.regions?s.regions[rid]:null;if(!reg||!rs)return{scope:'region',targetId:rid,name:'',grade:'D',score:0,exists:false,note:'구역 없음'};var income=Math.max(0,nz(reg.income,0)*nz(rs.incomeMult,1));var support=clamp(nz(rs.support,0),0,100);var dev=Math.max(0,nz(rs.dev,nz(reg.dev,0)));var recon=rs.recon||{};var reconStage=nz(recon.stage,0);var el=s.ext&&s.ext.elect?s.ext.elect:null;var stab=50,unrest=30,ful=null,app=null;if(el){if(el.regions&&el.regions[rid]){stab=clamp(nz(el.regions[rid].stability,50),0,100);unrest=clamp(nz(el.regions[rid].unrest,30),0,100);}
var fSum=0,aSum=0,ec=0;if(el.units){for(var k in el.units){var u=el.units[k];if(!u||!u.active||!u.metrics)continue;var hit=false;if(u.post==='dong'&&u.scopeId===rid)hit=true;else if((u.post==='group'||u.post==='council')&&reg.groupId&&u.scopeId===reg.groupId)hit=true;else if((u.post==='sido'||u.post==='metro')&&reg.sidoId&&u.scopeId===reg.sidoId)hit=true;if(hit){fSum+=nz(u.metrics.fulfillment,0);aSum+=nz(u.metrics.approval,0);ec++;}}}
if(ec>0){ful=fSum/ec;app=aSum/ec;}}
var score=560;score+=clamp((Math.log10(Math.max(1,income))-7)*42,-70,120);score+=clamp((support-50)*1.6,-80,80);score+=clamp((stab-50)*2.0,-100,100);score+=clamp(dev*8+reconStage*24+(recon.landmark?30:0),0,140);if(ful!=null)score+=clamp((ful-50)*1.6,-80,80);if(app!=null)score+=clamp((app-50)*1.0,-50,50);score-=clamp(unrest*0.5,0,50);if(rs.owner!=='me')score-=40;score=clamp(Math.round(score),0,1000);return{scope:'region',targetId:rid,name:reg.fullName||reg.name||rid,grade:gradeFromScore(score),score:score,exists:true,owner:rs.owner,support:r1(support),stability:r1(stab),unrest:r1(unrest),dev:dev,fulfillment:ful==null?null:Math.round(ful),approval:app==null?null:Math.round(app)};}
function countryCreditRating(s,cid){cid=String(cid||'kr');var Wd=W();var c=Wd.COUNTRY_MAP?Wd.COUNTRY_MAP[cid]:null;if(!c)return{scope:'country',targetId:cid,name:'',grade:'D',score:0,exists:false};var score,phase='';if(cid==='kr'){var m=(s.living&&s.living.macro)||{};var sentiment=50;try{sentiment=sim.macroSentiment?sim.macroSentiment(s):50;}catch(e){}
phase=m.phase||'boom';var growthAdj=phase==='boom'?45:(phase==='recovery'?15:(phase==='overheat'?-10:-70));var rateAdj=-clamp((nz(m.baseRate,3.5)-3.5),-2,6)*20;var inflAdj=-clamp((nz(m.inflation,2.4)-2.4),0,5)*14;var diplo=0;try{var dp=(s.ext&&s.ext.diplo)||{};diplo+=((dp.alliances||[]).length)*15;diplo-=((dp.sanctions||[]).length)*20;var cw=dp.countryWars||{};for(var k in cw)if(cw[k])diplo-=35;}catch(e2){}
score=700+(sentiment-50)*3.0+growthAdj+rateAdj+inflAdj+diplo;}else{var pop=Math.max(0.1,nz(c.pop,1));var base=560+clamp((Math.log10(Math.max(1,pop))-2)*22,0,110)+(zHash('b78c:'+cid)%90);var rel=2;try{rel=sim.diploRel?sim.diploRel(s,cid):2;}catch(e3){rel=2;}
var dp2=0;try{var dp3=(s.ext&&s.ext.diplo)||{};if(dp3.alliances&&dp3.alliances.indexOf(cid)>=0)dp2+=30;if(dp3.sanctions&&dp3.sanctions.indexOf(cid)>=0)dp2-=40;if(dp3.countryWars&&dp3.countryWars[cid])dp2-=120;dp2+=(nz(rel,2)-2)*18;}catch(e4){}
score=base+dp2;}
score=clamp(Math.round(score),0,1000);return{scope:'country',targetId:cid,name:c.name||cid,grade:gradeFromScore(score),score:score,exists:true,phase:phase};}
function outlookOfStored(s,scope,targetId,curScore){try{var B=s.fin&&s.fin.b78;var map=B&&B.ratings&&B.ratings[scope];var rec=map&&map[targetId];if(rec&&typeof rec.score==='number')return outlookFrom(rec.score,curScore);}catch(e){}
return'안정적';}
function ratingFor(s,scope,targetId){if(scope==='personal')return personalCreditRating(s);if(scope==='biz'||scope==='corp')return bizCreditRating(s,targetId);if(scope==='faction')return factionCreditRating(s,targetId);if(scope==='region')return regionCreditRating(s,targetId);return countryCreditRating(s,targetId);}
function withOutlook(s,r){r.outlook=outlookOfStored(s,r.scope,r.targetId,r.score);return r;}
function issuedList(s,kind,targetId){var B=s.fin&&s.fin.b78;if(!B)return[];return B.issued.filter(function(b){return b&&b.status==='active'&&b.kind===kind&&String(b.targetId)===String(targetId);});}
function issuedOutstanding(s,kind,targetId){return issuedList(s,kind,targetId).reduce(function(a,b){return a+Math.max(0,nz(b.outstanding,0));},0);}
function personalOutstanding(s){var p=s.player;var total=0;var parts=[];(p.loans||[]).forEach(function(l){if(!l||typeof l!=='object')return;if(l.productId&&(l.status==='closed'||l.status==='bankrupt'))return;var v=Math.max(0,Math.round(nz(l.principal,0)));if(v>0){total+=v;parts.push({kind:'loan',ref:l,principal:v});}});var F=p.fin||{};(F.capLoans||[]).forEach(function(l){if(!l||l.status!=='active')return;var left=Math.max(0,nz(l.left,0)),tot=Math.max(1,nz(l.total,nz(l.termMonths,1)));var pr=Math.round(nz(l.principal,0)*left/tot);if(pr>0){total+=pr;parts.push({kind:'cap',ref:l,principal:pr});}});(F.cardLoans||[]).forEach(function(l){if(!l||l.status!=='active')return;var left=Math.max(0,nz(l.left,0)),tot=Math.max(1,nz(l.total,nz(l.termMonths,1)));var pr=Math.round(nz(l.principal,0)*left/tot);if(pr>0){total+=pr;parts.push({kind:'cardloan',ref:l,principal:pr});}});return{total:Math.round(total),parts:parts};}
function scopeOutstanding(s,scope,targetId){if(scope==='personal')return personalOutstanding(s);var list=issuedList(s,scope,targetId);var total=list.reduce(function(a,b){return a+Math.max(0,nz(b.outstanding,0));},0);return{total:Math.round(total),parts:list.map(function(b){return{kind:'issued',ref:b,principal:Math.max(0,nz(b.outstanding,0))};})};}
function baseLimit(s,kind,targetId){if(kind==='corp'){var b=findBiz(s,targetId);if(!b)return 0;var bt=(L().BIZ_MAP||{})[b.typeId]||{};var annRev=Math.max(0,nz(b.lastRev,0))*12;var assets=Math.max(0,(sim.bizAssetValueOf?nz(sim.bizAssetValueOf(b),0):nz(b.assetValue,nz(bt.cost,0)*(sim.bizTierDef?nz(sim.bizTierDef(bt,b.tier==null?1:b.tier).costMult,1):1))));if(annRev<=0)annRev=assets*0.8;return Math.max(10000000,Math.round(annRev*0.6+assets*0.5));}
if(kind==='faction'){var regs=ownedRegionsOf(s);var taxM=0;for(var i=0;i<regs.length;i++){var rs=s.regions&&s.regions[regs[i].id];if(rs)taxM+=nz(regs[i].income,0)*nz(rs.incomeMult,1)*0.5;}
var cash=Math.max(0,nz(s.player.cash,0)+walletsTotal(s));return Math.max(20000000,Math.round(taxM*12*6+cash*0.25));}
if(kind==='region'){var Wd=W();var reg=Wd.REGIONS?Wd.REGIONS[targetId]:null;var rs2=s.regions?s.regions[targetId]:null;if(!reg||!rs2)return 0;return Math.max(10000000,Math.round(nz(reg.income,0)*12*8+nz(rs2.dev,0)*1e8));}
return 0;}
function issueLimit(s,kind,targetId){var B=ensureB(s);reconcile(s);var rating=ratingFor(s,kind,targetId);var pr=personalCreditRating(s);var mul=GRADE_LIMIT_MUL[rating.grade];if(mul==null)mul=0;var pmul=PERSONAL_LIMIT_MUL[pr.grade];if(pmul==null)pmul=0.5;var base=baseLimit(s,kind,targetId);var clock=s.clock||0;var lockUntil=nz(B.locks.personalUntil,0);var cooldownUntil=nz((B.cooldowns[kind]||{})[targetId],0);var blocked=(lockUntil>clock)||(cooldownUntil>clock)||rating.grade==='D'||!rating.exists;var eodActive=B.dunning.some(function(d){return d&&d.scope===kind&&String(d.targetId)===String(targetId)&&d.severity==='eod'&&(d.status==='open'||d.status==='partial'||d.status==='grace');});var factor=blocked?0:(eodActive?0.5:1);var limit=Math.floor(clamp(base*mul*pmul*factor,0,MAX_AMOUNT));var used=issuedOutstanding(s,kind,targetId);return{limit:limit,used:used,avail:Math.max(0,limit-used),base:Math.round(base),mul:mul,pmul:pmul,rating:rating,personalRating:pr,blocked:blocked,lockUntil:blocked?Math.max(lockUntil,cooldownUntil):0,eodActive:eodActive,blockReason:rating.grade==='D'?'신용등급 D — 발행 불가':!rating.exists?'발행 대상 없음':(lockUntil>clock?'신용 하락·연체/디폴트로 신규 발행 차단':(cooldownUntil>clock?'해당 발행처 디폴트 쿨다운':''))};}
function parseAmount(v){if(typeof v==='string'){var sv=v.trim();if(!/^-?\d+$/.test(sv))return null;v=Number(sv);}
if(typeof v!=='number'||!isFinite(v))return null;if(Math.floor(v)!==v)return null;if(v<=0||v>MAX_AMOUNT_HARD)return null;return v;}
function validMat(m){if(m==null)return 36;var n=+m;if(!isFinite(n)||Math.floor(n)!==n)return null;return MATURITIES.indexOf(n)>=0?n:null;}
function issuerNameOf(s,kind,targetId){if(kind==='corp'){var b=findBiz(s,targetId);return b?(b.name||'사업체'):'사업체';}
if(kind==='faction'){var fr=factionCreditRating(s,'me');return fr.name||'내 세력';}
if(kind==='region'){var r=(W().REGIONS||{})[targetId];return r?(r.fullName||r.name||targetId):String(targetId);}
return String(targetId||'');}
function kindLabel(kind){return kind==='corp'?'회사채':kind==='faction'?'세력채':kind==='region'?'지방채':'채권';}
function scopeTargetValid(s,kind,targetId){if(kind==='corp'){var b=findBiz(s,targetId);return!!(b&&!b.seized);}
if(kind==='faction'){return ownedRegionsOf(s).length>0;}
if(kind==='region'){var rs=s.regions&&s.regions[targetId];return!!(rs&&rs.owner==='me');}
return false;}
function accruedOf(s,b){var out=Math.max(0,nz(b.outstanding,0));if(!(out>0))return 0;var since=nz(b.lastCouponAt,nz(b.issuedAt,s.clock||0));var months=clamp(((s.clock||0)-since)/MONTH_MIN,0,1);return Math.round(out*nz(b.coupon,0)/100/12*months);}
function issueBond(s,kind,targetId,amount,matMonths){if(!s||!s.player)return fail('상태 없음');var B=ensureB(s);reconcile(s);kind=String(kind||'');if(kind==='company')kind='corp';if(kind==='local')kind='region';if(kind!=='corp'&&kind!=='faction'&&kind!=='region')return fail('발행 종류는 회사채(corp)·세력채(faction)·지방채(region)만 가능합니다');targetId=String(targetId==null?'':targetId);if(kind==='faction'&&!targetId)targetId='me';var amt=parseAmount(amount);if(amt==null)return fail('발행 금액 오류 — 0 초과 정수(원)만 입력하세요 (소수점·NaN·Infinity 불가)');if(amt<MIN_ISSUE)return fail('최소 발행금액은 100만원입니다');if(amt>MAX_AMOUNT)return fail('1건 최대 발행금액은 1조원입니다');var mat=validMat(matMonths);if(mat==null)return fail('만기는 3·6·12·24·36·48·60개월 중 하나만 가능합니다');if(kind==='corp'){var bz=findBiz(s,targetId);if(!bz)return fail('사업체를 찾을 수 없습니다');if(bz.seized)return fail('압류된 사업체는 채권을 발행할 수 없습니다');}
if(kind==='faction'&&ownedRegionsOf(s).length<=0)return fail('보유 영토가 없어 세력채를 발행할 수 없습니다');if(kind==='region'){var rs0=s.regions&&s.regions[targetId];if(!rs0)return fail('구역을 찾을 수 없습니다');if(rs0.owner!=='me')return fail('내가 보유한 동네만 지방채를 발행할 수 있습니다');}
var lim=issueLimit(s,kind,targetId);if(lim.blocked)return fail('발행 차단 — '+(lim.blockReason||'신용 제한')+(lim.lockUntil>(s.clock||0)?' (D-'+Math.max(0,Math.ceil((lim.lockUntil-(s.clock||0))/DAY_MIN))+')':''));if(amt>lim.avail)return fail('발행 한도 초과 — '+scopeKo(kind==='corp'?'biz':kind)+' '+lim.rating.grade+' 가용 한도 '+fmtWon(lim.avail)+' (등급 배율 ×'+lim.mul+' · 개인 신용 배율 ×'+lim.pmul+' · 사용 '+fmtWon(lim.used)+')');var grade=lim.rating.grade;var coupon=issueCoupon(s,mat,grade);var fee=Math.round(amt*ISSUE_FEE);var proceeds=amt-fee;var clock=s.clock||0;var nm=issuerNameOf(s,kind,targetId)+' '+kindLabel(kind)+' '+mat+'개월';var b={id:nextId(B,'ib'),kind:kind,targetId:targetId,name:nm,principal:amt,outstanding:amt,repaidPrincipal:0,coupon:coupon,baseCoupon:coupon,stepPct:0,gradeAtIssue:grade,rating:grade,matMonths:mat,issuedAt:clock,matureAt:clock+Math.round(mat*MONTH_MIN),status:'active',lastCouponYm:'',issuedYm:ymOf(clock),lastCouponAt:clock,fee:fee,accruedUnpaid:0,couponPaid:0,missedCoupons:0,refinancedFrom:null,yieldAtIssue:govYield(s,mat),spreadAtIssue:spreadOf(grade),issuePremium:ISSUE_PREMIUM};B.issued.push(b);s.player.cash+=proceeds;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+fee;}catch(e){}
ledgerAdd(s,'금융',kindLabel(kind)+' 발행 — '+nm+' · '+fmtWon(amt)+' (수수료 '+fmtWon(fee)+' · 연 '+coupon.toFixed(2)+'%)',proceeds,false,[{k:'금융',t:nm+' 발행 원금 '+fmtWon(amt)+' 입금 · 등급 '+grade+' ('+r2(lim.rating.score)+'점) · 국채 '+govYield(s,mat).toFixed(2)+'% + 스프레드 '+spreadOf(grade).toFixed(1)+'%p + 발행가산 '+ISSUE_PREMIUM.toFixed(1)+'%p = 쿠폰 연 '+coupon.toFixed(2)+'%',a:amt},{k:'금융',t:'채권 발행 수수료 1.0% (증권 인수·등록 대행)',a:-fee}]);pushFeed(s,'📜 [채권 발행] '+nm+' — '+fmtWon(amt)+' · 등급 '+grade+' · 쿠폰 연 '+coupon.toFixed(2)+'% · 만기 '+mat+'개월','money');return ok({msg:nm+' 발행 — '+fmtWon(amt)+' (입금 '+fmtWon(proceeds)+' · 연 '+coupon.toFixed(2)+'% · '+mat+'개월)',id:b.id,amount:amt,fee:fee,proceeds:proceeds,coupon:coupon,matMonths:mat,grade:grade,matureAt:b.matureAt});}
function settleDunningIfNoDebt(s,scope,targetId){var B=ensureB(s);if(!B)return;if(scopeOutstanding(s,scope,targetId).total>0)return;B.dunning.forEach(function(d){if(!d||d.scope!==scope||String(d.targetId)!==String(targetId))return;if(d.status==='open'||d.status==='partial'||d.status==='grace'){d.status='resolved';d.resolvedClock=s.clock||0;d.note='부채 전액 정리';}});}
function redeemIssued(s,id){if(!s||!s.player)return fail('상태 없음');var B=ensureB(s);reconcile(s);var b=null;for(var i=0;i<B.issued.length;i++)if(B.issued[i]&&B.issued[i].id===id){b=B.issued[i];break;}
if(!b)return fail('발행 채권을 찾을 수 없습니다');if(b.status!=='active')return fail('이미 종결된 발행 채권입니다 ('+b.status+')');var out=Math.max(0,Math.round(nz(b.outstanding,0)));if(!(out>0)){b.status='repaid';b.outstanding=0;return fail('이미 전액 상환된 채권입니다');}
var accrued=accruedOf(s,b);var fee=Math.max(1,Math.ceil(out*EARLY_FEE));var cost=out+accrued+fee;if(nz(s.player.cash,0)<cost)return fail('현금 부족 — 조기상환 필요금액 '+fmtWon(cost)+' (원금 '+fmtWon(out)+' + 경과이자 '+fmtWon(accrued)+' + 페널티 '+fmtWon(fee)+')');s.player.cash-=cost;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+accrued+fee;}catch(e){}
b.repaidPrincipal=Math.round(nz(b.repaidPrincipal,0)+out);b.outstanding=0;b.status='repaid';b.closedAt=s.clock||0;b.repayKind='early';b.earlyFee=fee;b.accruedPaid=accrued;ledgerAdd(s,'금융',kindLabel(b.kind)+' 조기상환 — '+b.name+' · 원금 '+fmtWon(out)+(accrued>0?' + 경과이자 '+fmtWon(accrued):'')+' + 수수료 '+fmtWon(fee),-cost,false,[{k:'금융',t:b.name+' 조기상환 원금 '+fmtWon(out),a:-out},accrued>0?{k:'금융',t:'마지막 쿠폰 이후 경과이자 정산',a:-accrued}:null,{k:'금융',t:'조기상환 페널티 1.5%',a:-fee}].filter(Boolean));pushFeed(s,'📜 [채권 상환] '+b.name+' 조기상환 완료 — '+fmtWon(cost)+' 출금','money');settleDunningIfNoDebt(s,b.kind,b.targetId);return ok({msg:b.name+' 조기상환 — '+fmtWon(cost)+' (원금 '+fmtWon(out)+' + 이자 '+fmtWon(accrued)+' + 수수료 '+fmtWon(fee)+')',cost:cost,principal:out,accrued:accrued,fee:fee});}
function applyPersonalRateAdj(s,deltaPct){var p=s.player,F=p.fin||{};var applied=0;(p.loans||[]).forEach(function(l){if(!l||typeof l!=='object')return;if(l.productId&&(l.status==='closed'||l.status==='bankrupt'))return;if(!(nz(l.principal,0)>0))return;if(typeof l.b78BaseRate!=='number'||!isFinite(l.b78BaseRate))l.b78BaseRate=nz(l.rate,0.05);if(typeof l.b78StepPct!=='number'||!isFinite(l.b78StepPct))l.b78StepPct=0;var base=nz(l.b78BaseRate,0.05);var ns=clamp(l.b78StepPct+deltaPct,STEP_CAP_DOWN,STEP_CAP_UP);l.b78StepPct=ns;l.rate=r5(clamp(base+ns/100,0.005,Math.max(0.30,base)));applied++;});function adjPctLoan(l){if(!l||l.status!=='active')return;if(typeof l.b78BaseRate!=='number'||!isFinite(l.b78BaseRate))l.b78BaseRate=nz(l.rate,10);if(typeof l.b78StepPct!=='number'||!isFinite(l.b78StepPct))l.b78StepPct=0;var base=nz(l.b78BaseRate,10);var ns=clamp(l.b78StepPct+deltaPct,STEP_CAP_DOWN,STEP_CAP_UP);l.b78StepPct=ns;l.rate=r2(clamp(base+ns,0.5,Math.max(RATE_MAX_PCT,base)));applied++;}
(F.capLoans||[]).forEach(adjPctLoan);(F.cardLoans||[]).forEach(adjPctLoan);return applied;}
function applyIssuedRateAdj(s,scope,targetId,deltaPct){var list=issuedList(s,scope,targetId);var applied=0;list.forEach(function(b){if(typeof b.baseCoupon!=='number'||!isFinite(b.baseCoupon))b.baseCoupon=nz(b.coupon,1);if(typeof b.stepPct!=='number'||!isFinite(b.stepPct))b.stepPct=0;var ns=clamp(b.stepPct+deltaPct,STEP_CAP_DOWN,STEP_CAP_UP);b.stepPct=r2(ns);b.coupon=r2(clamp(b.baseCoupon+b.stepPct,RATE_MIN_PCT,Math.max(RATE_MAX_PCT,b.baseCoupon)));applied++;});return applied;}
function applyRateAdj(s,scope,targetId,deltaPct){if(scope==='personal'){var n=applyPersonalRateAdj(s,deltaPct);return{applied:n,text:(n?(deltaPct>=0?'+':'')+deltaPct.toFixed(2)+'%p · '+n+'건':'조정 가능한 부채 없음')};}
var m=applyIssuedRateAdj(s,scope,targetId,deltaPct);return{applied:m,text:(m?(deltaPct>=0?'+':'')+deltaPct.toFixed(2)+'%p · 발행채 '+m+'건':'발행채 없음')};}
function checkGeneration(s,B){if(!B)return false;var gen=s.generation||1;if(B.gen===gen)return false;var prevGen=B.gen;B.gen=gen;B.ratings.personal={};B.dunning.forEach(function(d){if(d&&d.scope==='personal'&&(d.status==='open'||d.status==='partial'||d.status==='grace')){d.status='void';d.resolvedClock=s.clock||0;d.note='세대 승계 — 전 세대 개인 채무 독촉 종료';}});B.repricing.forEach(function(o){if(o&&o.scope==='personal'&&o.status==='offered'){o.status='expired';o.resolvedClock=s.clock||0;o.note='세대 승계';}});B.locks.personalUntil=0;B.missCount={};B._genJustChanged=true;pushFeed(s,'🏷️ [신용평가] '+gen+'대 승계 — 개인 신용등급 재산정(신용점수 리셋 → 기준선 갱신) · 기업·세력·동네·국가 등급은 연속 유지','info');void prevGen;return true;}
function defaultIssued(s,B,b,reason){if(!b||b.status!=='active')return;var out=Math.max(0,Math.round(nz(b.outstanding,0)));b.status='defaulted';b.defaultAt=s.clock||0;b.defaultReason=reason||'상환 불이행';b.outstanding=out;B.defaults.push({id:nextId(B,'df'),at:s.clock||0,ym:ymOf(s.clock||0),kind:b.kind,targetId:b.targetId,bondId:b.id,amount:out,reason:b.defaultReason});if(B.defaults.length>80)B.defaults.splice(0,B.defaults.length-80);try{s.player.creditScore=clamp(nz(s.player.creditScore,820)-50,0,1000);}catch(e){}
var clock=s.clock||0;if(!B.cooldowns[b.kind])B.cooldowns[b.kind]={};B.cooldowns[b.kind][b.targetId]=Math.max(nz(B.cooldowns[b.kind][b.targetId],0),clock+180*DAY_MIN);B.locks.personalUntil=Math.max(nz(B.locks.personalUntil,0),clock+90*DAY_MIN);pushFeed(s,'🚨 [신용하락·디폴트] '+b.name+' — '+(reason||'상환 불이행')+' · 미상환 '+fmtWon(out)+' · 개인 신용점수 −50 · 180일 발행 쿨다운 · 90일 신규 발행 차단','bad');B.dunning.forEach(function(d){if(d&&d.scope===b.kind&&String(d.targetId)===String(b.targetId)&&(d.status==='open'||d.status==='partial'||d.status==='grace')){d.status='void';d.resolvedClock=clock;d.note='발행사 디폴트';}});settleDunningIfNoDebt(s,b.kind,b.targetId);}
function reconcile(s){var B=ensureB(s);if(!B)return;checkGeneration(s,B);var clock=s.clock||0;var genJust=!!B._genJustChanged;var wiped=genJust&&(s.player.businesses||[]).length===0&&ownedRegionsOf(s).length===0&&(s.player.fin&&(s.player.fin.bonds||[]).length===0)&&nz(s.player.cash,0)<=0;B.issued.forEach(function(b){if(!b||b.status!=='active')return;if(scopeTargetValid(s,b.kind,b.targetId))return;var out=Math.max(0,Math.round(nz(b.outstanding,0)));if(wiped){b.status='void_succession';b.outstanding=0;b.closedAt=clock;b.note='상속포기·한정승인 — 승계 재산 0으로 채무 소멸';pushFeed(s,'⚖️ [신용평가] '+b.name+' — 상속포기·한정승인으로 발행사 소멸 · 채무 '+fmtWon(out)+' 승계 소멸 (후계자 신용 불이익 없음)','info');return;}
var pay=Math.min(Math.max(0,Math.floor(nz(s.player.cash,0))),out);if(pay>0){s.player.cash-=pay;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+pay;}catch(e0){}
b.outstanding=out-pay;b.repaidPrincipal=Math.round(nz(b.repaidPrincipal,0)+pay);ledgerAdd(s,'금융','발행사 소멸 정산 — '+b.name+' 원리금 우선 회수 '+fmtWon(pay),-pay,false,[{k:'금융',t:'사업체 폐업·매각/영토 상실/세력 소멸 — 발행 채권 잔액에서 가용 현금 우선 정산',a:-pay}]);}
if(b.outstanding>0){defaultIssued(s,B,b,'발행사 소멸(폐업·매각·압류·영토 상실·세력 소멸) 미상환');}
else{b.status='settled';b.closedAt=clock;b.note='발행사 소멸 — 잔액 전액 정산';settleDunningIfNoDebt(s,b.kind,b.targetId);pushFeed(s,'📜 [채권 정산] '+b.name+' — 발행사 소멸, 잔액 전액 정산 완료','info');}});B.dunning.forEach(function(d){if(!d||(d.status!=='open'&&d.status!=='partial'&&d.status!=='grace'))return;if(d.scope==='personal')return;if(!scopeTargetValid(s,d.scope,d.targetId)){d.status='void';d.resolvedClock=clock;d.note='발행사 소멸';}});B.repricing.forEach(function(o){if(o&&o.status==='offered'&&o.scope!=='personal'&&!scopeTargetValid(s,o.scope,o.targetId)){o.status='expired';o.resolvedClock=clock;o.note='발행사 소멸';}});var o=B.ratings.biz;Object.keys(o).forEach(function(k){var b=findBiz(s,k);if(!b||b.seized)delete o[k];});var ro=B.ratings.region;Object.keys(ro).forEach(function(k){var rs=s.regions&&s.regions[k];if(!rs||rs.owner!=='me')delete ro[k];});var fo=B.ratings.faction;Object.keys(fo).forEach(function(k){if(k!=='me'&&!(s.factions&&s.factions[k]))delete fo[k];});B._genJustChanged=false;}
function processIssuedCouponsMonthly(s,d,ym){var B=ensureB(s);if(!B)return 0;var paid=0;B.issued.forEach(function(b){if(!b||b.status!=='active')return;if(b.lastCouponYm===ym)return;if(b.issuedYm===ym){b.lastCouponYm=ym;return;}
b.lastCouponYm=ym;var out=Math.max(0,nz(b.outstanding,0));if(!(out>0))return;var gross=Math.round(out*nz(b.coupon,0)/100/12);if(b.accruedUnpaid>0){gross+=Math.round(nz(b.accruedUnpaid,0));}
if(!(gross>0))return;var avail=Math.max(0,Math.floor(nz(s.player.cash,0)));var pay=Math.min(avail,gross);if(pay>0){s.player.cash-=pay;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+pay;}catch(e0){}
b.couponPaid=Math.round(nz(b.couponPaid,0)+pay);b.lastCouponAt=s.clock||0;ledgerAdd(s,'금융',kindLabel(b.kind)+' 쿠폰 지급 — '+b.name+' · '+fmtWon(pay)+' (연 '+nz(b.coupon,0).toFixed(2)+'%)',-pay,false,[{k:'금융',t:b.name+' 월 쿠폰 '+fmtWon(gross)+' = 잔액 '+fmtWon(out)+' × 연 '+nz(b.coupon,0).toFixed(2)+'% ÷ 12 (채권자 지급)',a:-pay}]);paid++;}
var unpaid=gross-pay;if(unpaid>0){b.accruedUnpaid=Math.round(nz(b.accruedUnpaid,0)+unpaid);b.missedCoupons=nz(b.missedCoupons,0)+1;try{s.player.creditScore=clamp(nz(s.player.creditScore,820)-10,0,1000);}catch(e1){}
pushFeed(s,'⚠️ [채무불이행] '+b.name+' 쿠폰 미납 '+fmtWon(unpaid)+' (연체 '+b.missedCoupons+'회 · 누적 '+fmtWon(b.accruedUnpaid)+') · 신용점수 −10','warn');if(b.missedCoupons>=2)defaultIssued(s,B,b,'쿠폰 2회 연체');}});return paid;}
function processIssuedMaturityDaily(s){var B=ensureB(s);if(!B)return;var clock=s.clock||0;B.issued.forEach(function(b){if(!b||b.status!=='active')return;if(!(b.matureAt&&clock>=b.matureAt))return;var out=Math.max(0,Math.round(nz(b.outstanding,0)));var avail=Math.max(0,Math.floor(nz(s.player.cash,0)));var pay=Math.min(avail,out);if(pay>0){s.player.cash-=pay;b.repaidPrincipal=Math.round(nz(b.repaidPrincipal,0)+pay);b.outstanding=out-pay;ledgerAdd(s,'금융',kindLabel(b.kind)+' 만기상환 — '+b.name+' · '+fmtWon(pay),-pay,false,[{k:'금융',t:b.name+' 만기 원금 상환 (잔액 '+fmtWon(out)+')',a:-pay}]);}
if(b.outstanding>0){defaultIssued(s,B,b,'만기 원금 상환 부족');return;}
b.status='matured';b.closedAt=clock;b.maturedAt=clock;pushFeed(s,'📜 [채권 만기] '+b.name+' 만기상환 완료 — '+fmtWon(out),'money');settleDunningIfNoDebt(s,b.kind,b.targetId);});}
function processDunningDueDaily(s){var B=ensureB(s);if(!B)return;var clock=s.clock||0;B.dunning.forEach(function(d){if(!d||(d.status!=='open'&&d.status!=='partial'&&d.status!=='grace'))return;if(!(d.dueAt&&clock>=d.dueAt))return;if(d.severity==='warn'){d.status='expired';d.resolvedClock=clock;d.note='경고 유예기간 만료';return;}
var outst=scopeOutstanding(s,d.scope,d.targetId).total;var fee=Math.min(Math.max(0,Math.floor(nz(s.player.cash,0))),Math.max(1,Math.ceil(outst*MISS_FEE)));if(fee>0){s.player.cash-=fee;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+fee;}catch(e0){}}
var key=d.scope+':'+d.targetId;B.missCount[key]=nz(B.missCount[key],0)+1;var pen=B.missCount[key]>=2?50:30;try{s.player.creditScore=clamp(nz(s.player.creditScore,820)-pen,0,1000);}catch(e1){}
var lockDays=B.missCount[key]>=2?180:90;B.locks.personalUntil=Math.max(nz(B.locks.personalUntil,0),clock+lockDays*DAY_MIN);if(d.scope!=='personal'){if(!B.cooldowns[d.scope])B.cooldowns[d.scope]={};B.cooldowns[d.scope][d.targetId]=Math.max(nz(B.cooldowns[d.scope][d.targetId],0),clock+lockDays*DAY_MIN);}
d.misses=nz(d.misses,0)+1;d.status='missed';d.resolvedClock=clock;ledgerAdd(s,'금융','독촉 미이행 연체료 — '+d.scope+' · '+fmtWon(fee),-fee,false,[{k:'금융',t:'기한이익상실 독촉 미이행 — 연체료 2% · 신용점수 −'+pen+' · '+lockDays+'일 신규 발행 차단',a:-fee}]);pushFeed(s,'🚨 [신용하락·연체] '+scopeKo(d.scope)+' 독촉 미이행 — 연체료 '+fmtWon(fee)+' · 신용점수 −'+pen+' · '+lockDays+'일 신규 발행 차단 (누적 미이행 '+B.missCount[key]+'회)','bad');});}
function hasEventYm(B,ym,scope,targetId){return B.events.some(function(e){return e&&e.ym===ym&&e.scope===scope&&String(e.targetId)===String(targetId);});}
function snapOne(s,B,scope,targetId,cur,ym,initial){var map=B.ratings[scope]||(B.ratings[scope]={});var key=String(targetId);var prev=map[key]||null;var outlook=prev?outlookFrom(prev.score,cur.score):'안정적';var rec={grade:cur.grade,score:cur.score,prevGrade:prev?prev.grade:cur.grade,prevScore:prev?prev.score:cur.score,outlook:outlook,ym:ym,name:cur.name||'',updatedAt:s.clock||0,history:((prev&&prev.history)?prev.history:[]).concat([{ym:ym,grade:cur.grade,score:cur.score}]).slice(-12)};map[key]=rec;if(!prev||initial)return rec;if(prev.grade!==cur.grade&&!hasEventYm(B,ym,scope,targetId)){onGradeChange(s,B,scope,targetId,prev,cur,ym);}else if(prev.outlook&&prev.outlook!==outlook){pushFeed(s,'🏷️ [신용평가·전망] '+scopeKo(scope)+' '+(cur.name||targetId)+' — 전망 '+prev.outlook+' → '+outlook+' ('+cur.grade+' '+cur.score+'점)','info');}
return rec;}
function onGradeChange(s,B,scope,targetId,prev,cur,ym){var from=prev.grade,to=cur.grade;var notches=gradeIdx(to)-gradeIdx(from);if(notches===0)return;var dir=notches>0?'down':'up';var absN=Math.abs(notches);var label=scopeKo(scope)+' '+(cur.name||targetId);var dscope=(scope==='biz')?'corp':scope;var exposed=(dscope==='personal')||(dscope==='corp')||(dscope==='faction'&&(String(targetId)==='me'))||(dscope==='region'&&(s.regions&&s.regions[targetId]&&s.regions[targetId].owner==='me'));var ev={id:nextId(B,'ev'),ym:ym,at:s.clock||0,scope:scope,targetId:String(targetId),name:cur.name||'',from:from,to:to,dir:dir,notches:absN,special:false,actions:[]};B.events.push(ev);if(B.events.length>200)B.events.splice(0,B.events.length-200);if(dir==='down'){var special=(absN>=2)||isSubIG(to);ev.special=special;var stepPct=absN>=3?STEP_UP_THREE:(absN===2?STEP_UP_TWO:STEP_UP_ONE);if(exposed){var st=applyRateAdj(s,dscope,targetId,stepPct);ev.stepUp={pct:stepPct,applied:st.applied,text:st.text};pushFeed(s,'📉 [신용하락·독촉] '+label+' '+from+' → '+to+' ('+absN+'노치 하락'+(isSubIG(to)?' · 투기등급 진입':'')+') — 부채 금리 +'+stepPct.toFixed(2)+'%p 스텝업('+st.text+') · 신규 발행 한도 축소','warn');var debtInfo=scopeOutstanding(s,dscope,targetId);var debtTotal=debtInfo.total;var hasOpen=B.dunning.some(function(d){return d&&d.scope===dscope&&String(d.targetId)===String(targetId)&&(d.status==='open'||d.status==='partial'||d.status==='grace')&&(special?d.severity==='eod':true);});if(!hasOpen&&debtTotal>0){if(special){B.dunning.forEach(function(d0){if(d0&&d0.scope===dscope&&String(d0.targetId)===String(targetId)&&d0.severity==='warn'&&(d0.status==='open'||d0.status==='partial'||d0.status==='grace')){d0.status='superseded';d0.resolvedClock=s.clock||0;d0.note='등급 추가 하락 — 기한이익상실 예고로 대체';}});var ratio=clamp((absN>=3||to==='CCC'||to==='D')?0.30:0.20,0.15,0.30);var demand=Math.min(debtTotal,Math.max(10000,Math.ceil(debtTotal*ratio/10000)*10000));var dun={id:nextId(B,'dn'),ym:ym,scope:dscope,targetId:String(targetId),fromGrade:from,toGrade:to,notches:absN,severity:'eod',totalOutstanding:debtTotal,demand:demand,paid:0,remaining:demand,dueAt:(s.clock||0)+30*DAY_MIN,status:'open',createdAt:s.clock||0,graceUsed:false,misses:0,actionsLog:[]};B.dunning.push(dun);ev.dunningId=dun.id;pushFeed(s,'⚠️ [기한이익상실 예고] '+label+' — 부채 '+fmtWon(debtTotal)+' 중 '+fmtWon(demand)+' ('+Math.round(ratio*100)+'%) 30일 내 조기상환 요구 · 대응: 부분/전액 상환 · 유예 협의 · 차환 (미이행 시 연체료·신용 하락·신규 발행 차단)','bad');}else{var warn={id:nextId(B,'dn'),ym:ym,scope:dscope,targetId:String(targetId),fromGrade:from,toGrade:to,notches:absN,severity:'warn',totalOutstanding:debtTotal,demand:0,paid:0,remaining:0,dueAt:(s.clock||0)+30*DAY_MIN,status:'open',createdAt:s.clock||0,graceUsed:false,misses:0,actionsLog:[]};B.dunning.push(warn);ev.dunningId=warn.id;pushFeed(s,'⏳ [신용하락·독촉] '+label+' — 1노치 하락 경고 · 30일 상환 유예 통지 (기한 내 신용 회복 시 자동 정리)','warn');}}else if(!hasOpen&&!(debtTotal>0)){pushFeed(s,'⏳ [신용하락·독촉] '+label+' — 부채 잔액 없음 · 신규 발행 한도만 축소','warn');}}else{pushFeed(s,'📉 [신용평가] '+label+' 등급 하향 '+from+' → '+to+' ('+absN+'노치) — 시장 경계 · 조달 비용 상승','warn');}}else{pushFeed(s,'📈 [신용상승] '+label+' '+from+' → '+to+' ('+absN+'노치 상향) — 우대 금리·한도 확대'+(exposed?' · 금리 인하 재산정 제안':''),'good');if(exposed){var deltaPct=absN>=3?REPRICE_THREE:(absN===2?REPRICE_TWO:REPRICE_ONE);var hasOffer=B.repricing.some(function(o){return o&&o.scope===dscope&&String(o.targetId)===String(targetId)&&o.status==='offered';});if(!hasOffer){var offer={id:nextId(B,'rp'),ym:ym,scope:dscope,targetId:String(targetId),fromGrade:from,toGrade:to,notches:absN,deltaPct:deltaPct,status:'offered',createdAt:s.clock||0,kind:'repricing'};B.repricing.push(offer);ev.repricingId=offer.id;pushFeed(s,'💡 [금리 재산정 제안] '+label+' — 기존 부채 금리 −'+deltaPct.toFixed(2)+'%p 리프라이싱 또는 저금리 차환(수수료 0.3%) 선택 가능','good');}}}}
function snapshotAll(s,ym,initial){var B=ensureB(s);if(!B)return;snapOne(s,B,'personal','me',personalCreditRating(s),ym,initial);var activeBiz={};(s.player.businesses||[]).forEach(function(b){if(!b||b.seized)return;activeBiz[String(b.uid)]=1;snapOne(s,B,'biz',b.uid,bizCreditRating(s,b),ym,initial);});Object.keys(B.ratings.biz).forEach(function(k){if(!activeBiz[k])delete B.ratings.biz[k];});snapOne(s,B,'faction','me',factionCreditRating(s,'me'),ym,initial);Object.keys(s.factions||{}).forEach(function(fid){if(fid==='me')return;var f=s.factions[fid];if(!f||f.playerSpin)return;snapOne(s,B,'faction',fid,factionCreditRating(s,fid),ym,initial);});var owned=ownedRegionsOf(s);var regIds={};owned.slice(0,50).forEach(function(r){regIds[r.id]=1;});if(owned.length<3){if(s.player.regionId)regIds[s.player.regionId]=1;var top=((W().REGION_LIST||[]).filter(function(r){return r.countryId==='kr';}).sort(function(a,b){return(b.income||0)-(a.income||0);}).slice(0,2));top.forEach(function(r){regIds[r.id]=1;});}
Object.keys(regIds).forEach(function(rid){snapOne(s,B,'region',rid,regionCreditRating(s,rid),ym,initial);});Object.keys(B.ratings.region).forEach(function(k){if(!regIds[k])delete B.ratings.region[k];});var cids=['kr'];MAJOR_COUNTRIES.forEach(function(c){if(c!=='kr'&&W().COUNTRY_MAP&&W().COUNTRY_MAP[c])cids.push(c);});cids.forEach(function(cid){snapOne(s,B,'country',cid,countryCreditRating(s,cid),ym,initial);});}
function applyRepayToScope(s,scope,targetId,pay){pay=Math.max(0,Math.round(pay));var applied=0;if(scope==='personal'){var p=s.player;(p.loans||[]).forEach(function(l){if(pay<=0||!l)return;if(l.productId&&(l.status==='closed'||l.status==='bankrupt'))return;var pr=Math.max(0,Math.round(nz(l.principal,0)));if(!(pr>0))return;var take=Math.min(pr,pay);l.principal=pr-take;pay-=take;applied+=take;if(l.principal<=0){if(l.productId)l.status='closed';else l._b78Repaid=true;}});if(applied>0)p.loans=(p.loans||[]).filter(function(l){return l&&!l._b78Repaid&&!(nz(l.principal,0)<=0&&!l.productId);});var F=p.fin||{};(F.capLoans||[]).concat(F.cardLoans||[]).forEach(function(l){if(pay<=0||!l||l.status!=='active')return;var left=Math.max(0,nz(l.left,0)),tot=Math.max(1,nz(l.total,nz(l.termMonths,1)));var pr=Math.round(nz(l.principal,0)*left/tot);if(!(pr>0))return;var take=Math.min(pr,pay);pay-=take;applied+=take;if(left>0){l.left=Math.max(0,l.left-take/Math.max(1,nz(l.monthlyPay,1)));if(l.left<=0.05){l.left=0;l.status='closed';}}
l.principal=Math.max(0,nz(l.principal,0)-take);});return applied;}
var list=issuedList(s,scope,targetId).slice().sort(function(a,b){return nz(a.issuedAt,0)-nz(b.issuedAt,0);});list.forEach(function(b){if(pay<=0)return;var out=Math.max(0,Math.round(nz(b.outstanding,0)));if(!(out>0))return;var take=Math.min(out,pay);pay-=take;applied+=take;b.outstanding=out-take;b.repaidPrincipal=Math.round(nz(b.repaidPrincipal,0)+take);if(b.outstanding<=0){b.outstanding=0;b.status='repaid';b.closedAt=s.clock||0;b.repayKind='dunning';}});return applied;}
function dunningActionList(d){if(!d)return[];if(d.severity==='eod')return['partial','full','grace','refi'];return['full','grace'];}
function dunningAct(s,id,action){if(!s||!s.player)return fail('상태 없음');var B=ensureB(s);reconcile(s);var d=null;for(var i=0;i<B.dunning.length;i++)if(B.dunning[i]&&B.dunning[i].id===id){d=B.dunning[i];break;}
if(!d)return fail('독촉 건을 찾을 수 없습니다');if(d.status!=='open'&&d.status!=='partial'&&d.status!=='grace')return fail('이미 종결된 독촉입니다 ('+d.status+')');if(dunningActionList(d).indexOf(action)<0)return fail('지원하지 않는 대응 방식입니다');if(d.seenActions&&d.seenActions[action])return fail('이미 처리한 대응입니다');d.seenActions=d.seenActions||{};d.actionsLog=d.actionsLog||[];var clock=s.clock||0;if(action==='partial'){var need0=Math.max(0,Math.round(nz(d.remaining,0)));var outNow=scopeOutstanding(s,d.scope,d.targetId).total;var need=Math.min(need0,outNow);if(!(need>0)){d.remaining=0;d.status='resolved';d.resolvedClock=clock;return ok({msg:'상환할 부채가 없습니다 — 독촉 정리',paid:0,status:'resolved'});}
if(nz(s.player.cash,0)<need)return fail('현금 부족 — 부분 상환 요구액 '+fmtWon(need)+' (보유 '+fmtWon(s.player.cash)+')');s.player.cash-=need;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+need;}catch(e0){}
var applied=applyRepayToScope(s,d.scope,d.targetId,need);if(applied<need){s.player.cash+=(need-applied);try{s.player.lifetime.spent=Math.max(0,(s.player.lifetime.spent||0)-(need-applied));}catch(eR){}}
d.paid=Math.round(nz(d.paid,0)+applied);d.remaining=Math.max(0,need0-applied);d.seenActions.partial=clock;d.actionsLog.push({action:'partial',at:clock,amount:need});ledgerAdd(s,'금융','상환 독촉 부분 상환 — '+scopeKo(d.scope)+' '+fmtWon(need),-need,false,[{k:'금융',t:'기한이익상실 예고 대응 — 부분 상환 '+fmtWon(need)+' (채권자·은행 지급)',a:-need}]);if(d.remaining<=0){d.status='resolved';d.resolvedClock=clock;pushFeed(s,'✅ [독촉 해소] '+scopeKo(d.scope)+' 부분 상환 완료 — 독촉 요구액 '+fmtWon(need)+' 전액 이행','good');}
else{d.status='partial';pushFeed(s,'⚠️ [독촉 진행] '+scopeKo(d.scope)+' 부분 상환 '+fmtWon(need)+' — 잔여 요구 '+fmtWon(d.remaining),'warn');}
return ok({msg:'부분 상환 완료 — '+fmtWon(need)+(d.remaining>0?' · 잔여 요구 '+fmtWon(d.remaining):' · 독촉 해소'),paid:need,remaining:d.remaining,status:d.status});}
if(action==='full'){var info=scopeOutstanding(s,d.scope,d.targetId);var total=info.total;if(d.scope!=='personal'){info.parts.forEach(function(pt){total+=accruedOf(s,pt.ref);});}
if(!(total>0)){d.status='resolved';d.resolvedClock=clock;return ok({msg:'상환할 부채가 없습니다 — 독촉 정리',paid:0,status:'resolved'});}
if(nz(s.player.cash,0)<total)return fail('현금 부족 — 전액 상환 필요금액 '+fmtWon(total)+' (보유 '+fmtWon(s.player.cash)+')');s.player.cash-=total;var extra=0;if(d.scope!=='personal')info.parts.forEach(function(pt){var ac=accruedOf(s,pt.ref);extra+=ac;pt.ref.accruedPaid=ac;pt.ref.lastCouponAt=clock;});try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+total;}catch(e1){}
var appliedF=applyRepayToScope(s,d.scope,d.targetId,total-extra);d.paid=Math.round(nz(d.paid,0)+total);d.remaining=0;d.status='resolved';d.resolvedClock=clock;d.seenActions.full=clock;d.actionsLog.push({action:'full',at:clock,amount:total});ledgerAdd(s,'금융','상환 독촉 전액 상환 — '+scopeKo(d.scope)+' '+fmtWon(total),-total,false,[{k:'금융',t:'기한이익상실 독촉 전액 상환 '+fmtWon(total)+(extra>0?' (원금 '+fmtWon(appliedF)+' + 경과이자 '+fmtWon(extra)+')':'')+' (채권자·은행 지급)',a:-total}]);pushFeed(s,'✅ [독촉 해소] '+scopeKo(d.scope)+' 전액 상환 — '+fmtWon(total)+' · 부채 정리 완료','good');return ok({msg:'전액 상환 완료 — '+fmtWon(total)+' · 독촉 해소',paid:total,status:'resolved'});}
if(action==='grace'){if(d.graceUsed)return fail('이미 유예·재조정 협의를 사용했습니다');var outForFee=d.severity==='eod'?Math.max(scopeOutstanding(s,d.scope,d.targetId).total,nz(d.remaining,0)):Math.max(1,scopeOutstanding(s,d.scope,d.targetId).total);var gFee=Math.max(10000,Math.ceil(outForFee*GRACE_FEE));if(nz(s.player.cash,0)<gFee)return fail('현금 부족 — 유예 협의 수수료 '+fmtWon(gFee));s.player.cash-=gFee;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+gFee;}catch(e2){}
d.graceUsed=true;d.graceUntil=clock+90*DAY_MIN;d.dueAt=d.graceUntil;d.status='grace';d.seenActions.grace=clock;d.actionsLog.push({action:'grace',at:clock,fee:gFee,until:d.graceUntil});ledgerAdd(s,'금융','채권단 유예·재조정 협의 — '+scopeKo(d.scope)+' 수수료 '+fmtWon(gFee),-gFee,false,[{k:'금융',t:'채권단 유예·재조정 협의 수수료 1% · 상환 기한 90일 연장',a:-gFee}]);pushFeed(s,'🤝 [유예 협의] '+scopeKo(d.scope)+' — 상환 기한 90일 연장 · 수수료 '+fmtWon(gFee)+' (D-'+Math.max(0,Math.ceil((d.graceUntil-clock)/DAY_MIN))+')','info');return ok({msg:'유예·재조정 협의 — 90일 연장 (수수료 '+fmtWon(gFee)+')',status:'grace',graceUntil:d.graceUntil});}
if(action==='refi'){var res=refinanceScope(s,B,d.scope,d.targetId,{mode:'dunning'});if(res&&res.ok===false)return res;d.status='refinanced';d.resolvedClock=clock;d.seenActions.refi=clock;d.actionsLog.push({action:'refi',at:clock,fee:res.fee,amount:res.principal});pushFeed(s,'🔄 [차환] '+scopeKo(d.scope)+' — 기존 부채 '+fmtWon(res.principal)+' 재조달 · 수수료 '+fmtWon(res.fee)+' · 새 금리 연 '+res.coupon.toFixed(2)+'%','info');return ok({msg:'차환 완료 — '+fmtWon(res.principal)+' · 수수료 '+fmtWon(res.fee)+' · 새 금리 연 '+res.coupon.toFixed(2)+'%',status:'refinanced',fee:res.fee,principal:res.principal,coupon:res.coupon});}
return fail('알 수 없는 대응 방식입니다');}
function refinanceScope(s,B,scope,targetId,opts){opts=opts||{};var clock=s.clock||0;if(scope==='personal'){var info=personalOutstanding(s);if(!(info.total>0))return fail('차환할 부채가 없습니다');var fee=Math.max(1,Math.ceil(info.total*(opts.mode==='upgrade'?REPRICE_REFI_FEE:REFI_FEE)));if(nz(s.player.cash,0)<fee)return fail('현금 부족 — 차환 수수료 '+fmtWon(fee));s.player.cash-=fee;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+fee;}catch(e0){}
var pr=personalCreditRating(s);var curRate=0.04;try{curRate=nz(sim.creditInfo(s).rate,0.04);}catch(e1){}
(s.player.loans||[]).forEach(function(l){if(!l||!(nz(l.principal,0)>0))return;if(l.productId&&(l.status==='closed'||l.status==='bankrupt'))return;l.b78BaseRate=clamp(curRate+0.005,0.005,0.30);l.b78StepPct=0;l.rate=r5(l.b78BaseRate);});ledgerAdd(s,'금융','개인 부채 차환(리파이낸싱) — 수수료 '+fmtWon(fee),-fee,false,[{k:'금융',t:'기존 대출 원금 승계(증액 0) · 현재 신용 기준 금리 '+(curRate*100).toFixed(2)+'% 로 재조달 · 수수료 1%',a:-fee}]);return ok({principal:info.total,fee:fee,coupon:r2(curRate*100)});}
var list=issuedList(s,scope,targetId);if(!list.length)return fail('차환할 발행 채권이 없습니다');var totalOut=list.reduce(function(a,b){return a+Math.max(0,nz(b.outstanding,0));},0);if(!(totalOut>0))return fail('차환할 잔액이 없습니다');var grade=ratingFor(s,scope,targetId).grade;if(grade==='D')return fail('신용등급 D — 차환 불가');var mat=36;var newCoupon;if(opts.mode==='upgrade'){var avgOld=0;list.forEach(function(b){avgOld+=nz(b.coupon,0)*nz(b.outstanding,0);});avgOld=avgOld/totalOut;newCoupon=r2(clamp(avgOld-nz(opts.deltaPct,0.4),RATE_MIN_PCT,RATE_MAX_PCT));}else{newCoupon=issueCoupon(s,mat,grade);}
var fee2=Math.max(1,Math.ceil(totalOut*(opts.mode==='upgrade'?REPRICE_REFI_FEE:REFI_FEE)));if(nz(s.player.cash,0)<fee2)return fail('현금 부족 — 차환 수수료 '+fmtWon(fee2));s.player.cash-=fee2;try{s.player.lifetime.spent=(s.player.lifetime.spent||0)+fee2;}catch(e2){}
var oldIds=list.map(function(b){return b.id;});list.forEach(function(b){b.status='refinanced';b.closedAt=clock;b.refinancedTo=null;b.outstanding=0;});var nb={id:nextId(B,'ib'),kind:scope,targetId:String(targetId),name:issuerNameOf(s,scope,targetId)+' '+kindLabel(scope)+' 차환 '+mat+'개월',principal:Math.round(totalOut),outstanding:Math.round(totalOut),repaidPrincipal:0,coupon:newCoupon,baseCoupon:newCoupon,stepPct:0,gradeAtIssue:grade,rating:grade,matMonths:mat,issuedAt:clock,matureAt:clock+Math.round(mat*MONTH_MIN),status:'active',lastCouponYm:'',issuedYm:ymOf(clock),lastCouponAt:clock,fee:fee2,accruedUnpaid:0,couponPaid:0,missedCoupons:0,refinancedFrom:oldIds,yieldAtIssue:govYield(s,mat),spreadAtIssue:spreadOf(grade),issuePremium:ISSUE_PREMIUM};B.issued.push(nb);oldIds.forEach(function(oid){var ob=B.issued.find(function(x){return x&&x.id===oid;});if(ob)ob.refinancedTo=nb.id;});ledgerAdd(s,'금융',kindLabel(scope)+' 차환(리파이낸싱) — 기존 '+oldIds.length+'건 → 1건 · 원금 '+fmtWon(totalOut)+' · 쿠폰 연 '+newCoupon.toFixed(2)+'% · 수수료 '+fmtWon(fee2),-fee2,false,[{k:'금융',t:'기존 발행채 '+fmtWon(totalOut)+' 전액 소멸 → 동일 원금으로 차환 (신규 현금 유입 0 · 이중 원금 0) · 수수료 '+(opts.mode==='upgrade'?'0.3%':'1.0%'),a:-fee2}]);return ok({principal:Math.round(totalOut),fee:fee2,coupon:newCoupon,newId:nb.id,oldIds:oldIds});}
function repricingAct(s,id,action){if(!s||!s.player)return fail('상태 없음');var B=ensureB(s);reconcile(s);var o=null;for(var i=0;i<B.repricing.length;i++)if(B.repricing[i]&&B.repricing[i].id===id){o=B.repricing[i];break;}
if(!o)return fail('금리 재산정 제안을 찾을 수 없습니다');if(o.status!=='offered')return fail('이미 처리된 제안입니다 ('+o.status+')');var clock=s.clock||0;if(action==='decline'){o.status='declined';o.resolvedClock=clock;pushFeed(s,'🏷️ [금리 재산정] '+scopeKo(o.scope)+' — 제안 거절','info');return ok({msg:'금리 재산정 제안을 거절했습니다',status:'declined'});}
if(action==='accept'){var adj=applyRateAdj(s,o.scope,o.targetId,-nz(o.deltaPct,0.4));o.status='accepted';o.resolvedClock=clock;o.acceptedAt=clock;ledgerAdd(s,'금융','신용상승 금리 인하(리프라이싱) — '+scopeKo(o.scope)+' −'+nz(o.deltaPct,0.4).toFixed(2)+'%p',0,true,[{k:'금융',t:scopeKo(o.scope)+' 기존 부채 금리 −'+nz(o.deltaPct,0.4).toFixed(2)+'%p 재산정 ('+adj.text+') · '+o.fromGrade+' → '+o.toGrade,a:0}]);pushFeed(s,'📉 [금리 인하] '+scopeKo(o.scope)+' '+o.fromGrade+' → '+o.toGrade+' — 기존 부채 금리 −'+nz(o.deltaPct,0.4).toFixed(2)+'%p 적용 ('+adj.text+')','good');return ok({msg:'금리 인하 적용 — −'+nz(o.deltaPct,0.4).toFixed(2)+'%p ('+adj.text+')',applied:adj.applied,status:'accepted'});}
if(action==='refi'){var res=refinanceScope(s,B,o.scope,o.targetId,{mode:'upgrade',deltaPct:nz(o.deltaPct,0.4)});if(res&&res.ok===false)return res;o.status='accepted';o.refiUsed=true;o.resolvedClock=clock;o.acceptedAt=clock;pushFeed(s,'🔄 [저금리 차환] '+scopeKo(o.scope)+' — 기존 부채 '+fmtWon(res.principal)+' · 새 금리 연 '+res.coupon.toFixed(2)+'% · 수수료 '+fmtWon(res.fee),'good');return ok({msg:'저금리 차환 완료 — 새 금리 연 '+res.coupon.toFixed(2)+'% · 수수료 '+fmtWon(res.fee),fee:res.fee,coupon:res.coupon,principal:res.principal,status:'accepted'});}
return fail('지원하지 않는 처리입니다');}
function buyBondB78(s,bondKind,mat,rating,amount){if(!s||!s.player)return fail('상태 없음');var B=ensureB(s);var amt=parseAmount(amount);if(amt==null)return fail('금액 오류 — 0 초과 정수(원)만 입력하세요 (소수점·NaN·Infinity 불가)');if(amt<MIN_BOND)return fail('채권 최소 매수금은 100만원입니다');if(amt>MAX_AMOUNT)return fail('1건 최대 매수금은 1조원입니다');var m=validMat(mat);if(m==null)return fail('만기는 3·6·12·24·36·48·60개월 중 하나만 가능합니다');bondKind=bondKind==='corp'?'corp':'gov';rating=String(rating||(bondKind==='corp'?'BBB':'AAA')).toUpperCase();if(bondKind==='corp'){if(GRADES.indexOf(rating)<0||rating==='D')return fail('회사채 등급은 AAA~CCC만 매수 가능합니다 (D는 디폴트)');}
else rating='AAA';if(!s.player.fin||!Array.isArray(s.player.fin.accounts)){try{sim.ensureFin(s);}catch(e0){}}
var acct=null;(s.player.fin.accounts||[]).forEach(function(a){if(!acct&&a&&a.kind==='sec'&&a.status!=='closed')acct=a;});if(!acct)return fail('증권 계좌를 먼저 개설하세요');var coupon=bondKind==='corp'?r2(clamp(govYield(s,m)+spreadOf(rating),0,30)):govYield(s,m);var nm=(bondKind==='corp'?'회사채('+rating+')':'국고채')+' '+m+'개월';var spec={instId:acct.instId,kind:bondKind,coupon:coupon,creditSpread:bondKind==='corp'?spreadOf(rating):0,issuerRating:rating,maturityMonths:m,name:nm};var res=sim.fin2P2.bondBuy(s,spec,amt);if(res&&res.ok){var b=(s.player.fin.bonds||[]).filter(function(x){return x&&x.id===res.id;})[0];if(b){b.b78yieldAtIssue=govYield(s,m);b.b78term=r2(TERM_PREM[m]*slopeOf(s));}
res.msg=nm+' 매수 — '+fmtWon(b?b.cost:amt)+' (쿠폰 연 '+coupon.toFixed(2)+'% · 수익률곡선 '+m+'M '+govYield(s,m).toFixed(2)+'%)';}
void B;return res;}
function heldBondEvent(s,b,kind,ym){if(!b||b.status!=='active')return false;var code=String(b.id||'');if(kind==='downgrade'){var cur=String(b.issuerRating||'BB');var next=HY_NEXT[cur];if(!next)return false;b.issuerRating=next;b.creditSpread=SPREADS[next];b.lastHyYm=ym;b.lastDowngradeYm=ym;pushFeed(s,'🏷️ [신용평가] 하이일드 등급 하향 — '+(b.name||code)+' '+cur+' → '+next+' · 스프레드 +'+(SPREADS[next]-SPREADS[cur]).toFixed(1)+'%p · 시장가 하락','warn');return true;}
if(kind==='workout'){if(b.workoutCount>=2)kind='default';else{b.workoutCount=nz(b.workoutCount,0)+1;b.lastHyYm=ym;b.lastWorkoutYm=ym;b.coupon=r2(clamp(nz(b.coupon,5)*0.5,0.1,30));b.matureAt=nz(b.matureAt,s.clock||0)+12*MONTH_MIN;pushFeed(s,'🏷️ [신용평가·회생] '+(b.name||code)+' — 회생절차 개시 · 쿠폰 50% 감액(연 '+b.coupon.toFixed(2)+'%) · 만기 12개월 연장','warn');return true;}}
if(kind==='default'){var payout=Math.round((b.face||10000)*nz(b.qty,0)*0.30);var acct=null;try{acct=(s.player.fin.accounts||[]).filter(function(a){return a&&a.id===b.acctId;})[0]||null;}catch(e){}
if(acct&&acct.status!=='closed'&&acct.wallet)acct.wallet.balance=Math.round(nz(acct.wallet.balance,0)+payout);else s.player.cash+=payout;b.status='defaulted';b.issuerRating='D';b.creditSpread=0;b.lastHyYm=ym;b.defaultYm=ym;b.defaultedAt=s.clock||0;b.recoveryRate=0.30;b.recoveryPaid=payout;ledgerAdd(s,'금융','하이일드 채권 디폴트 — '+(b.name||code)+' · 회수 '+fmtWon(payout)+' (원금의 30%)',payout,false,[{k:'금융',t:'디폴트 회수율 30% — 액면 '+fmtWon((b.face||10000)*nz(b.qty,0))+' 중 '+fmtWon(payout)+' 회수 (나머지 손실)',a:payout}]);pushFeed(s,'🚨 [신용평가·디폴트] '+(b.name||code)+' — 원금의 30% ('+fmtWon(payout)+') 회수 · 나머지 손실 확정','bad');return true;}
return false;}
function processHeldBondEvents(s,B,ym){var F=s.player.fin;if(!F||!Array.isArray(F.bonds))return 0;var seed=(s.fin&&s.fin.seed)||2026;var n=0;F.bonds.forEach(function(b){if(!b||b.status!=='active'||b.kind!=='corp')return;var rating=String(b.issuerRating||'BBB');if(HY_GRADES.indexOf(rating)<0)return;if(b.lastHyYm===ym)return;var prob=HY_PROB[rating]||0;var h=rand01('b78hy:'+seed+':'+b.id+':'+ym);if(h>=prob)return;var kind='downgrade';if(rating==='CCC')kind=((zHash('b78rec:'+b.id+':'+ym)%2)===0)?'default':'workout';if(heldBondEvent(s,b,kind,ym))n++;});return n;}
function forceHeldEvent(s,bondId,kind){var B=ensureB(s);var F=s.player.fin;var b=((F&&F.bonds)||[]).filter(function(x){return x&&x.id===bondId;})[0];if(!b)return fail('보유 채권 없음');if(b.status!=='active')return fail('이미 종결된 채권입니다');var ym=ymOf(s.clock||0);if(b.lastHyYm===ym)return fail('이미 이번 달 하이일드 이벤트가 처리됐습니다');var done=heldBondEvent(s,b,kind,ym);return done?ok({msg:'이벤트 적용 — '+kind,id:b.id,status:b.status,rating:b.issuerRating}):fail('이벤트 적용 불가');}
function ensureB78Offers(s,ym){var B=ensureB(s);if(!B||!s.fin||!Array.isArray(s.fin.offers))return;if(s.fin.offers.some(function(o){return o&&o.id&&String(o.id).indexOf('of:b78:')===0&&o.ym===ym;})){B.lastOfferYm=ym;return;}
B.lastOfferYm=ym;var clock=s.clock||0;var acct=null;(s.player.fin.accounts||[]).forEach(function(a){if(!acct&&a&&a.kind==='sec'&&a.status!=='closed')acct=a;});var instId=acct?acct.instId:'mirae';var fresh=[];MATURITIES.forEach(function(m){var y=govYield(s,m);var dur=r2((m/12)*(nz(L().FIN2_BOND_DUR,0.85)));fresh.push({id:'of:b78:'+instId+':'+ym+':gov'+m,instId:instId,kind:'bond',ym:ym,slot:'b78g'+m,bondKind:'gov',issuerRating:'AAA',creditSpread:0,name:'국고채 '+m+'개월',headline:'쿠폰 연 '+y.toFixed(2)+'% · 만기 '+m+'개월 · 듀레이션 '+dur,rate:y,termMonths:m,min:MIN_BOND,max:null,quota:null,opensAt:clock,closesAt:clock+21*DAY_MIN,status:'open',promo:0,tags:['국채','수익률곡선'],conditions:['액면 10,000원 · 매월 쿠폰 15.4% 원천징수','수익률 곡선 '+m+'M '+y.toFixed(2)+'% · 만기 액면 상환','예금자보호 대상 아님']});});['AAA','BBB','BB','B','CCC'].forEach(function(g){var m=36;var y=yieldFor(s,m,g);var dur=r2((m/12)*(nz(L().FIN2_BOND_DUR,0.85)));fresh.push({id:'of:b78:'+instId+':'+ym+':corp'+g,instId:instId,kind:'bond',ym:ym,slot:'b78c'+g,bondKind:'corp',issuerRating:g,creditSpread:spreadOf(g),name:'회사채('+g+') 36개월',headline:'쿠폰 연 '+y.toFixed(2)+'% · 만기 36개월 · 스프레드 +'+spreadOf(g).toFixed(1)+'%p'+(isSubIG(g)?' · 하이일드':''),rate:y,termMonths:m,min:MIN_BOND,max:null,quota:null,opensAt:clock,closesAt:clock+21*DAY_MIN,status:'open',promo:0,tags:[isSubIG(g)?'하이일드':'회사채'],conditions:['액면 10,000원 · 매월 쿠폰 15.4% 원천징수',isSubIG(g)?'⚠️ 투기등급 — 월간 등급 하향·디폴트/회생 가능 · 원금손실 위험':'만기 액면 상환 · 예금자보호 대상 아님']});});fresh.forEach(function(o){s.fin.offers.push(o);});}
function monthlyTick(s,d,opts){if(!s||!s.player)return;opts=opts||{};var B=ensureB(s);if(!B)return;var dd=d||dtOf(s.clock||0);var ym=dd.y+'-'+pad2(dd.m);var initial=(B.lastMonthYm==='')||!!opts.initial;reconcile(s);processDunningDueDaily(s);processIssuedCouponsMonthly(s,dd,ym);processHeldBondEvents(s,B,ym);snapshotAll(s,ym,initial);processDunningDueDaily(s);ensureB78Offers(s,ym);B.lastMonthYm=ym;}
function dailyTick(s,d){if(!s||!s.player||!s.fin||!s.fin.b78){if(!s||!s.player)return;var B0=ensureB(s);if(!B0)return;var dd0=d||dtOf(s.clock||0);if(B0.lastMonthYm===''){monthlyTick(s,dd0,{initial:true});return;}}
var B=ensureB(s);if(!B)return;var dd=d||dtOf(s.clock||0);var ym=dd.y+'-'+pad2(dd.m);var dayKey=dd.dayKey||(dd.y+'-'+pad2(dd.m)+'-'+pad2(dd.d));if(B.lastMonthYm!==ym){monthlyTick(s,dd,{initial:false});B.lastDayKey=dayKey;reconcile(s);processIssuedMaturityDaily(s);return;}
if(B.lastDayKey===dayKey)return;B.lastDayKey=dayKey;reconcile(s);processIssuedMaturityDaily(s);processDunningDueDaily(s);}
function dashboard(s){if(!s||!s.player)return{ok:false};var B=ensureB(s);reconcile(s);try{ensureB78Offers(s,ymOf(s.clock||0));}catch(eOf){}
var selMat=MATURITIES.indexOf(B.ui.mat)>=0?B.ui.mat:12;var cv=bondYieldCurve(s);var quotes={gov:govYield(s,selMat),corp:{}};['AAA','AA','A','BBB','BB','B','CCC'].forEach(function(g){quotes.corp[g]=yieldFor(s,selMat,g);});var pr=withOutlook(s,personalCreditRating(s));var pLim=PERSONAL_LIMIT_MUL[pr.grade]==null?0.5:PERSONAL_LIMIT_MUL[pr.grade];var bizOut=[];(s.player.businesses||[]).forEach(function(b){if(!b||b.seized)return;var r=withOutlook(s,bizCreditRating(s,b));if(!r.exists)return;var lim=issueLimit(s,'corp',b.uid);bizOut.push({uid:b.uid,name:b.name||'사업체',grade:r.grade,score:r.score,outlook:r.outlook,limit:lim.avail,used:lim.used,avail:lim.avail,issueCoupon:r.grade==='D'?0:issueCoupon(s,selMat,r.grade)});});var fm=withOutlook(s,factionCreditRating(s,'me'));var aiOut=[];Object.keys(s.factions||{}).forEach(function(fid){if(fid==='me')return;var f=s.factions[fid];if(!f||f.playerSpin)return;var r=withOutlook(s,factionCreditRating(s,fid));if(!r.exists)return;aiOut.push({id:fid,name:r.name,grade:r.grade,score:r.score,outlook:r.outlook});});var regOut=[];var owned=ownedRegionsOf(s);owned.slice(0,4).forEach(function(r){var rr=withOutlook(s,regionCreditRating(s,r.id));regOut.push({rid:r.id,name:rr.name,grade:rr.grade,score:rr.score,outlook:rr.outlook,support:rr.support,dev:rr.dev,elect:rr.fulfillment});});if(!regOut.length){var rr0=withOutlook(s,regionCreditRating(s,s.player.regionId));if(rr0.exists)regOut.push({rid:s.player.regionId,name:rr0.name,grade:rr0.grade,score:rr0.score,outlook:rr0.outlook,support:rr0.support,dev:rr0.dev,elect:rr0.fulfillment});}
var kc=withOutlook(s,countryCreditRating(s,'kr'));var majors=[];MAJOR_COUNTRIES.forEach(function(cid){if(cid==='kr')return;if(!(W().COUNTRY_MAP&&W().COUNTRY_MAP[cid]))return;var r=withOutlook(s,countryCreditRating(s,cid));majors.push({id:cid,name:r.name,grade:r.grade,score:r.score,outlook:r.outlook});});var fLim=issueLimit(s,'faction','me');var regIssues=[];owned.slice(0,4).forEach(function(r){var lim=issueLimit(s,'region',r.id);regIssues.push({rid:r.id,name:issuerNameOf(s,'region',r.id),grade:lim.rating.grade,coupon:lim.rating.grade==='D'?0:issueCoupon(s,selMat,lim.rating.grade),avail:lim.avail,used:lim.used,blocked:lim.blocked});});var issuedOut=B.issued.filter(function(b){return b&&b.status==='active';}).slice().sort(function(a,b){return nz(a.issuedAt,0)-nz(b.issuedAt,0);}).map(function(b){var curR=ratingFor(s,b.kind,b.targetId);return{id:b.id,kind:b.kind,kindLabel:kindLabel(b.kind),name:b.name,grade:curR.grade,outstanding:Math.max(0,Math.round(nz(b.outstanding,0))),coupon:nz(b.coupon,0),baseCoupon:nz(b.baseCoupon,b.coupon),stepPct:nz(b.stepPct,0),matMonths:b.matMonths,dday:Math.max(0,Math.ceil((nz(b.matureAt,0)-(s.clock||0))/DAY_MIN))};});var totalOut=issuedOut.reduce(function(a,b){return a+b.outstanding;},0);var duns=B.dunning.filter(function(d){return d&&(d.status==='open'||d.status==='partial'||d.status==='grace');}).map(function(d){return{id:d.id,scope:d.scope,targetId:d.targetId,fromGrade:d.fromGrade,toGrade:d.toGrade,notches:d.notches,severity:d.severity,label:scopeKo(d.scope)+' '+(d.scope==='personal'?'신용':issuerNameOf(s,d.scope,d.targetId)),totalOutstanding:nz(d.totalOutstanding,0),demand:nz(d.demand,0),paid:nz(d.paid,0),remaining:nz(d.remaining,0),dueAt:d.dueAt,dday:Math.max(0,Math.ceil((nz(d.dueAt,0)-(s.clock||0))/DAY_MIN)),status:d.status,graceUsed:!!d.graceUsed,misses:nz(d.misses,0)};});var offers=B.repricing.filter(function(o){return o&&o.status==='offered';}).map(function(o){return{id:o.id,scope:o.scope,targetId:o.targetId,fromGrade:o.fromGrade,toGrade:o.toGrade,deltaPct:nz(o.deltaPct,0.4),label:scopeKo(o.scope)+' '+(o.scope==='personal'?'신용':issuerNameOf(s,o.scope,o.targetId))};});var lockUntil=nz(B.locks.personalUntil,0);return{ok:true,version:VERSION,selectedMat:selMat,curve:cv,quotes:quotes,ratings:{personal:{grade:pr.grade,score:pr.score,outlook:pr.outlook,tierName:pr.tierName,limitMul:pLim},biz:bizOut.slice(0,5),faction:{me:{grade:fm.grade,score:fm.score,outlook:fm.outlook,regions:fm.regions||0},ai:aiOut.slice(0,8)},region:regOut,country:{kr:{grade:kc.grade,score:kc.score,outlook:kc.outlook},majors:majors.slice(0,8)}},issued:issuedOut,totalOutstanding:totalOut,issue:{faction:{grade:fLim.rating.grade,coupon:fLim.rating.grade==='D'?0:issueCoupon(s,selMat,fLim.rating.grade),avail:fLim.avail,used:fLim.used,blocked:fLim.blocked},regions:regIssues},dunning:duns,offers:offers,locks:{blocked:lockUntil>(s.clock||0),blockedDays:Math.max(0,Math.ceil((lockUntil-(s.clock||0))/DAY_MIN)),personalUntil:lockUntil},gradeNotches:{fromIdx:gradeIdx(pr.grade)}};}
var B78_FIN_KINDS={b78Mat:1,b78BuyGov:1,b78BuyCorp:1,b78Issue:1,b78Redeem:1,b78DunAct:1,b78RepriceAct:1};function b78Act(s,kind,arg,arg2,num){if(!s||!s.player)return fail('상태 없음');if(kind==='b78Mat'){var B=ensureB(s);var m=+arg;if(MATURITIES.indexOf(m)<0)return fail('만기 선택 오류');B.ui.mat=m;return ok({selectedMat:m});}
if(kind==='b78BuyGov'){var Bg=ensureB(s);var mg=(arg!=null&&arg!==''&&arg!=='0')?+arg:Bg.ui.mat;return buyBondB78(s,'gov',mg,'AAA',num);}
if(kind==='b78BuyCorp'){var Bc=ensureB(s);var mc=(arg2!=null&&arg2!==''&&arg2!=='0')?+arg2:Bc.ui.mat;return buyBondB78(s,'corp',mc,String(arg||'BBB'),num);}
if(kind==='b78Issue'){var parts=String(arg||'').split(':');var k=parts.shift();var tid=parts.join(':');var Bi=ensureB(s);return issueBond(s,k,tid,num,Bi.ui.mat);}
if(kind==='b78Redeem')return redeemIssued(s,String(arg||''));if(kind==='b78DunAct')return dunningAct(s,String(arg||''),String(arg2||''));if(kind==='b78RepriceAct')return repricingAct(s,String(arg||''),String(arg2||''));return null;}
function wrapFinAct(){if(typeof sim.finAct==='function'&&!sim.finAct._b78Wrapped){var orig=sim.finAct;var wrapped=function(s,kind,arg,arg2,num){if(B78_FIN_KINDS[kind]){try{var r=b78Act(s,kind,arg,arg2,num);if(r)return r;}catch(e){return fail('채권·신용 처리 오류: '+(e&&e.message?e.message:e));}}
return orig.apply(this,arguments);};wrapped._b78Wrapped=true;sim.finAct=wrapped;}
if(sim.actions&&typeof sim.actions.finAct==='function'&&!sim.actions.finAct._b78Wrapped){var origA=sim.actions.finAct;var wrappedA=function(kind,arg,arg2,num){if(B78_FIN_KINDS[kind]){try{var s=sim.state;var r=b78Act(s,kind,arg,arg2,num);if(r)return r;}catch(e){return fail('채권·신용 처리 오류: '+(e&&e.message?e.message:e));}}
return origA.apply(this,arguments);};wrappedA._b78Wrapped=true;sim.actions.finAct=wrappedA;}}
function wrapBondOffer(){if(sim.fin2P2&&typeof sim.fin2P2.bondOffer==='function'&&!sim.fin2P2.bondOffer._b78Wrapped){var orig=sim.fin2P2.bondOffer;var wrapped=function(instId,ym,h,openedAt,by,d,pi){var o=orig.apply(this,arguments);try{if(!o||typeof o!=='object')return o;var isGov=((h>>>2)%100)<45;var mat=MATURITIES[(h>>>5)%MATURITIES.length];var rating='AAA',spread=0,nm;if(isGov){nm='국고채 '+mat+'개월';}
else{rating=['AAA','AA','A','BBB','BB','B','CCC'][(h>>>7)%7];spread=spreadOf(rating);nm='회사채('+rating+') '+mat+'개월';}
var byV=nz(by,3.5);var coupon=r2(clamp(byV+TERM_PREM[mat]*1.0+spread,0,30));var dur=r2((mat/12)*nz(L().FIN2_BOND_DUR,0.85));o.bondKind=isGov?'gov':'corp';o.issuerRating=rating;o.creditSpread=spread;o.name=nm;o.rate=coupon;o.termMonths=mat;o.headline='쿠폰 연 '+coupon.toFixed(2)+'% · 만기 '+mat+'개월 · 듀레이션 '+dur;o.tags=[isGov?'국채':(isSubIG(rating)?'하이일드':'회사채')];}catch(e){}
return o;};wrapped._b78Wrapped=true;sim.fin2P2.bondOffer=wrapped;}}
function wrapDailyTick(){if(sim.dailyBus&&sim.dailyBus.register){sim.dailyBus.register('bond78',30,dailyTick,'_b78Wrapped');return;}
if(typeof sim.electDailyTick==='function'&&!sim.electDailyTick._b78Wrapped){var orig=sim.electDailyTick;var wrapped=function(s,d){if(orig){try{orig.apply(this,arguments);}catch(e0){}}
try{dailyTick(s,d);}catch(e){}};wrapped._b78Wrapped=true;sim.electDailyTick=wrapped;}}
wrapFinAct();wrapBondOffer();wrapDailyTick();var API={version:VERSION,MATURITIES:MATURITIES.slice(),GRADES:GRADES.slice(),SPREADS:SPREADS,TERM_PREM:TERM_PREM,ensure:function(s){return ensureB(s);},reconcile:reconcile,bondYieldCurve:bondYieldCurve,govYield:govYield,yieldFor:yieldFor,issueCoupon:issueCoupon,personalCreditRating:personalCreditRating,bizCreditRating:bizCreditRating,factionCreditRating:factionCreditRating,regionCreditRating:regionCreditRating,countryCreditRating:countryCreditRating,ratingFor:ratingFor,issueLimit:issueLimit,scopeOutstanding:scopeOutstanding,personalOutstanding:personalOutstanding,issueBond:issueBond,redeemIssued:redeemIssued,buyBond:buyBondB78,dunningAct:dunningAct,repricingAct:repricingAct,refinanceScope:refinanceScope,monthlyTick:monthlyTick,dailyTick:dailyTick,snapshotAll:snapshotAll,processHeldBondEvents:processHeldBondEvents,forceHeldEvent:forceHeldEvent,ensureB78Offers:ensureB78Offers,dashboard:dashboard,act:b78Act,_checkGeneration:checkGeneration};sim.bondB78=API;sim.BOND_B78=API;root.RW_BOND_CREDIT=API;sim.BOND_B78_CONST={VERSION:VERSION,MATURITIES:MATURITIES,GRADES:GRADES,SPREADS:SPREADS,ISSUE_PREMIUM:ISSUE_PREMIUM,ISSUE_FEE:ISSUE_FEE,EARLY_FEE:EARLY_FEE,GRACE_FEE:GRACE_FEE,REFI_FEE:REFI_FEE,REPRICE_REFI_FEE:REPRICE_REFI_FEE,MISS_FEE:MISS_FEE,STEP_CAP_UP:STEP_CAP_UP,STEP_CAP_DOWN:STEP_CAP_DOWN};})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var INT=sim._int||{};var VERSION='SHIPYARD-B81';var DAY_MIN=1440;var MONTH_MIN=30.44*DAY_MIN;var YEAR_MIN=365.2425*DAY_MIN;var GRACE_MIN=30*DAY_MIN;var RETRO_DAYS=45;var TERMINATE_PENALTY=0.30;function L0(){return root.RW_LIFE||INT.L||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function round1(v){return Math.round(v*10)/10;}
function round2(v){return Math.round(v*100)/100;}
function zHash(str){try{return sim.zHash32?sim.zHash32(String(str))>>>0:0;}catch(e){return 0;}}
function pushFeed(s,text,kind){try{if(INT.pushFeed)INT.pushFeed(s,text,kind);else if(typeof sim.pushFeed==='function')sim.pushFeed(s,text,kind);}catch(e){}}
function ledgerAdd(s,kind,label,amt){try{if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,false);else if(typeof sim.ledgerAdd==='function')sim.ledgerAdd(s,kind,label,amt,false);}catch(e){}}
function priceOf(s,v){try{return sim.priceOf?sim.priceOf(s,v):Math.round(v);}catch(e){return Math.round(v);}}
function x3HasB(s,id){try{return INT.x3HasB?!!INT.x3HasB(s,id):false;}catch(e){return false;}}
function hasCert(p,id){try{return sim.hasCert?!!sim.hasCert(p,id):!!(p.certs&&p.certs[id]);}catch(e){return false;}}
function newUid(s){try{if(INT.newUid)return INT.newUid(s);}catch(e){}
s.nextUid=(s.nextUid||1)+1;return'u'+s.nextUid;}
function dtOf(clock){try{return sim.dt(clock);}catch(e){return{y:1970,m:1,d:1,dayKey:''};}}
function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function wonBigE135(v){const a=Math.abs(v),sg=v<0?'-':'';const g=Math.round(a/1e16);if(g>=1e4){const h=Math.floor(g/1e4),r=g%1e4;return sg+h.toLocaleString('ko-KR')+'해'+(r?' '+r.toLocaleString('ko-KR')+'경':'')+'원';}const x=a/1e16;return sg+(x>=100?g:Math.round(x*10)/10).toLocaleString('ko-KR')+'경원';}
function won(n){n=Math.round((+n||0)/((sim.currencyScaleNow)?sim.currencyScaleNow():1));var a=Math.abs(n),sg=n<0?'−':'';             if(a>=1e16)return sg+wonBigE135(a);if(a>=1e12)return sg+(Math.round(a/1e11)/10)+'조원';if(a>=1e8)return sg+(Math.round(a/1e7)/10)+'억원';if(a>=1e4)return sg+Math.round(a/1e4).toLocaleString('en-US')+'만원';return sg+a.toLocaleString('en-US')+'원';}
function pct(v){return Math.round((+v||0)*100)+'%';}
function ok(x){var o={ok:true};if(x)for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];return o;}
function fail(msg,extra){var o={ok:false,msg:msg};if(extra)for(var k in extra)if(Object.prototype.hasOwnProperty.call(extra,k))o[k]=extra[k];return o;}
function coverage(s){try{if(INT.ensureX3)INT.ensureX3(s);else if(sim.actions&&sim.actions.ensureX3)sim.actions.ensureX3(s);}catch(e){}if(!s.x3)s.x3={};if(!s.x3.sea)s.x3.sea={};return s.x3.sea;}
var YARDS=[{id:'taebaek',name:'태백중공업',tag:'LNG·컨테이너 특화',grade:'A',slots:3,spec:['gas','container','cruise'],priceSpec:1.06,priceOther:1.15,monthsSpec:0.90,monthsOther:1.08,delaySpec:0.04,delayOther:0.09,warranty:'품질 A · 연비 +3% 보증 · 2년 하자보수',warrantyOther:'품질 B+ · 표준 연비 보증 · 1년 하자보수'},{id:'cheongram',name:'청람중공업',tag:'벌크·탱커 가성비',grade:'B+',slots:5,spec:['bulk','tanker','chem'],priceSpec:0.90,priceOther:1.02,monthsSpec:1.02,monthsOther:1.12,delaySpec:0.09,delayOther:0.14,warranty:'품질 B+ · 연비 보증 · 1년 하자보수',warrantyOther:'품질 B · 기본 보증 · 1년 하자보수'},{id:'hanwool',name:'한울머린',tag:'납기 단축형 · 해외 거점',grade:'B',slots:2,spec:['container','bulk','tanker','pcc'],priceSpec:1.16,priceOther:1.24,monthsSpec:0.66,monthsOther:0.74,delaySpec:0.06,delayOther:0.10,warranty:'품질 B · 표준 연비 보증 · 1년 하자보수',warrantyOther:'품질 B− · 기본 보증 · 1년 하자보수'},{id:'own',name:'내 조선소',tag:'−30% · 우선 슬롯',grade:'B',slots:8,own:true,spec:[],priceSpec:0.70,priceOther:0.70,monthsSpec:0.85,monthsOther:0.85,delaySpec:0.03,delayOther:0.03,warranty:'자체 도크 우선 슬롯 · 품질 B · 하자보수 2년',warrantyOther:'자체 도크 우선 슬롯 · 품질 B · 하자보수 2년'}];var FAM_LABEL={bulk:'벌크선',container:'컨테이너선',tanker:'유조선',gas:'가스선',pcc:'자동차운반선',chem:'화학제품선',cruise:'크루즈·여객선',special:'특수선'};var FAM_ORDER=['bulk','container','tanker','gas','pcc','chem','cruise','special'];var DEFECTS_VIS=['기관실 배관 부식','선체 외판 도장 손상','크레인 유압 누유','발전기 출력 저하','항해 레이더 노후','밸러스트 펌프 마모','갑판 윈치 고장'];var DEFECTS_HID=['주기관 실린더 균열','선저 외판 은폐 부식','배전반 절연 불량','프로펠러 축 정렬 불량','화재 감지기 미작동','비상 발전기 시동 불량'];var INS_IDS=['marine','cargo','yacht'];var INS_COVER={marine:'선체·기름유출 배상',cargo:'해상 화물 손상',yacht:'요트 전복·충돌·화재'};function ensure(s){var sea=(s&&s.x3&&s.x3.sea)?s.x3.sea:null;if(!sea){if(!s.x3)s.x3={};if(!s.x3.sea)s.x3.sea={};sea=s.x3.sea;}
var sy=sea.shipyard;if(!sy||typeof sy!=='object')sy=sea.shipyard={};if(!Array.isArray(sy.contracts))sy.contracts=[];if(!sy.sold||typeof sy.sold!=='object')sy.sold={};if(!sy.insp||typeof sy.insp!=='object')sy.insp={};if(!sy.nego||typeof sy.nego!=='object')sy.nego={};if(!sy.ui||typeof sy.ui!=='object')sy.ui={};if(!sy.ui.tab)sy.ui.tab='quote';if(!sy.ui.fam)sy.ui.fam='bulk';if(typeof sy.seq!=='number')sy.seq=0;if(typeof sy.nameSeq!=='number')sy.nameSeq=0;return sy;}
function classById(id){var cls=(L0().SEA&&L0().SEA.shipClasses)||[];for(var i=0;i<cls.length;i++)if(cls[i].id===id)return cls[i];return null;}
function yardDefById(id){for(var i=0;i<YARDS.length;i++)if(YARDS[i].id===id)return YARDS[i];return null;}
function hasOwnYard(s){return x3HasB(s,'shipbuilding');}
function yardDefs(s){var own=hasOwnYard(s);return YARDS.filter(function(y){return!y.own||own;});}
function findShip(s,uid){var sea=s.x3&&s.x3.sea;if(!sea)return null;var arr=sea.ships||[];for(var i=0;i<arr.length;i++)if(arr[i]&&arr[i].uid===uid)return arr[i];return null;}
function removeShip(s,sh){var sea=s.x3.sea;var arr=sea.ships||[];var i=arr.indexOf(sh);if(i>=0)arr.splice(i,1);if(sea.flagship===sh.uid)sea.flagship=null;}
function findContract(s,cid){var sy=ensure(s);for(var i=0;i<sy.contracts.length;i++)if(sy.contracts[i]&&sy.contracts[i].id===cid)return sy.contracts[i];return null;}
function activeContracts(s){var sy=ensure(s);return sy.contracts.filter(function(c){return c&&(c.status==='active'||c.status==='overdue');});}
function reqBlock(s,def){var req=def.req||null;var p=s.player||{};var sea=s.x3.sea;if(req==='maritime_or_shipping'&&!(hasCert(p,'maritime_lic')||x3HasB(s,'shipping')||x3HasB(s,'shipbuilding')))return def.name+' — 해기사 자격 또는 해운·조선소 사업체가 필요합니다';if(req==='shipping_terminal'&&!(x3HasB(s,'shipping')&&(x3HasB(s,'terminal')||sea.portTermUntil>s.clock)))return def.name+' — 해운 사업체 + 컨테이너 터미널(또는 운영권)이 필요합니다';if(req==='marina_or_terminal'&&!(x3HasB(s,'marina')||x3HasB(s,'terminal')))return def.name+' — 요트 마리나 또는 터미널 사업체가 필요합니다';if((req==='terminal_overseas'||req==='overseas')&&sim.dlcOverseasLocked&&sim.dlcOverseasLocked(s))return'해외 지역 패키지 해금 후 발주할 수 있습니다';if(req==='terminal_overseas'&&!x3HasB(s,'terminal'))return def.name+' — 컨테이너 터미널 사업체가 필요합니다';if(req==='seabed'&&!(x3HasB(s,'seabed_mine')||(sea.seabed||[]).length>0))return def.name+' — 해저 석유·가스 시추 사업체(해저 광구)가 필요합니다';return null;}
function yardSlots(s,y){var act=activeContracts(s).filter(function(c){return c.yardId===y.id;});var used=act.length;var free=Math.max(0,y.slots-used);var wait=0;if(used>=y.slots){var rel=act.map(function(c){return c.dueAt;}).sort(function(a,b){return a-b;});var idx=used-y.slots;var t=(rel[idx]!=null)?rel[idx]:(rel[rel.length-1]+MONTH_MIN);wait=Math.ceil(Math.max(0,(t-s.clock)/MONTH_MIN)*10)/10;}
return{total:y.slots,used:used,free:free,waitMonths:wait};}
function quoteFor(s,def,y){var isOwn=!!y.own;var spec=isOwn||(y.spec||[]).indexOf(def.family)>=0;var priceMult,monthsMult,delayRisk,grade,warranty;if(isOwn){priceMult=(def.id==='tank_vlcc'?0.75:0.70);monthsMult=0.85;delayRisk=y.delaySpec;grade=y.grade;warranty=y.warranty;}else if(spec){priceMult=y.priceSpec;monthsMult=y.monthsSpec;delayRisk=y.delaySpec;grade=y.grade;warranty=y.warranty;}else{priceMult=y.priceOther;monthsMult=y.monthsOther;delayRisk=y.delayOther;grade='B';warranty=y.warrantyOther;}
var total=Math.round(priceOf(s,def.cost)*priceMult);var buildMonths=Math.max(1,round1((+def.buildMonths||6)*monthsMult));var sl=yardSlots(s,y);var st={yardId:y.id,name:y.name,tag:y.tag,grade:grade,spec:spec,own:isOwn,slotsTotal:sl.total,slotsUsed:sl.used,slotsFree:sl.free,waitMonths:sl.waitMonths,buildMonths:buildMonths,totalMonths:round1(sl.waitMonths+buildMonths),total:total,delayRisk:delayRisk,warranty:warranty,discountPct:Math.round((1-priceMult)*100)};var ps=paymentSplit(total,0);st.adv=ps.adv;st.interim=ps.interim;st.final=ps.final;return st;}
function paymentSplit(total,credit){total=Math.max(0,Math.round(+total||0));credit=Math.max(0,Math.min(total,Math.round(+credit||0)));var net=total-credit;var adv=Math.round(net*0.20),interim=Math.round(net*0.40),fin=net-adv-interim;return{total:total,credit:credit,net:net,adv:adv,interim:interim,final:fin};}
function progressOf(s,c){if(!c)return 0;if(s.clock<c.startAt)return 0;var dur=c.buildDue-c.startAt;if(dur<=0)return 1;return clamp((s.clock-c.startAt)/dur,0,1);}
function lateFee(s,c,base){if(!c||!c.overdueAt)return 0;var days=Math.max(0,Math.ceil((s.clock-c.overdueAt)/DAY_MIN));var periods=Math.ceil(days/30);if(periods<=0)return 0;return Math.min(Math.round(base*0.10),Math.round(base*0.02*periods));}
function saleQuote(s,sh){var fair=0;try{fair=sim.shipFairValue?sim.shipFairValue(s,sh):0;}catch(e){fair=0;}
var penalty=0;if(sh&&sh.contract&&sh.contract.endAt>s.clock){var leftMo=Math.max(0,Math.ceil((sh.contract.endAt-s.clock)/MONTH_MIN));penalty=Math.round((sh.contract.monthRate||0)*0.15*leftMo);}
return{fair:fair,penalty:penalty,proceeds:Math.max(0,fair-penalty)};}
function sync(s){if(!s||!s.player)return;var sea=(s.x3&&s.x3.sea)?s.x3.sea:null;if(!sea)return;var sy=sea.shipyard;if(!sy||!Array.isArray(sy.contracts)||!sy.contracts.length)return;var p=s.player;var now=s.clock;for(var i=0;i<sy.contracts.length;i++){var c=sy.contracts[i];if(!c)continue;if(c.status!=='active'&&c.status!=='overdue')continue;var prog=progressOf(s,c);if(c.status==='overdue'){var base0=c.overdueKind==='final'?c.final:c.interim;var fee0=lateFee(s,c,base0);if(p.cash>=base0+fee0){payOverdue(s,c);}else if(now-c.overdueAt>=GRACE_MIN){terminateContract(s,c);continue;}else{continue;}}
if(c.status==='active'){if(!c.interimDone&&prog>=0.5){if(p.cash>=c.interim){p.cash-=c.interim;p.lifetime.spent+=c.interim;c.paid+=c.interim;c.paidInterim=c.interim;c.interimDone=true;ledgerAdd(s,'사업','[조선] 신조 중도금 40% — '+c.name,-c.interim);pushFeed(s,'🏗️ '+c.name+' 공정 50% 도달 — 중도금 40% '+won(c.interim)+' 자동 납부 ('+c.yardName+')','info');}else{c.status='overdue';c.overdueAt=now;c.overdueKind='interim';pushFeed(s,'⚠️ '+c.name+' 중도금 '+won(c.interim)+' 미납 — 연체 유예 30일 (지연이자 월 2% · 기한 내 미납 시 계약 해지·위약금 30%)','warn');}}
if(c.status==='active'&&c.interimDone&&!c.finalDone&&now>=c.dueAt){if(p.cash>=c.final){p.cash-=c.final;p.lifetime.spent+=c.final;c.paid+=c.final;c.paidFinal=c.final;c.finalDone=true;ledgerAdd(s,'사업','[조선] 신조 인도 잔금 40% — '+c.name,-c.final);deliverContract(s,c);}else{c.status='overdue';c.overdueAt=now;c.overdueKind='final';pushFeed(s,'⚠️ '+c.name+' 인도 준비 완료 — 잔금 '+won(c.final)+' 미납 · 유예 30일 (지연이자 월 2% · 미납 시 계약 해지·위약금 30%)','warn');}}}}}
function payOverdue(s,c){var p=s.player;var kind=c.overdueKind;var base=kind==='final'?c.final:c.interim;var fee=lateFee(s,c,base);var need=base+fee;p.cash-=need;p.lifetime.spent+=need;c.paid+=base;if(kind==='final'){ledgerAdd(s,'사업','[조선] 신조 인도 잔금 40% — '+c.name,-base);if(fee>0)ledgerAdd(s,'사업','[조선] 신조 잔금 연체 지연이자 — '+c.name,-fee);c.paidFinal=base;c.finalDone=true;c.status='active';c.overdueAt=0;c.overdueKind=null;deliverContract(s,c);}else{ledgerAdd(s,'사업','[조선] 신조 중도금 40% — '+c.name,-base);if(fee>0)ledgerAdd(s,'사업','[조선] 신조 중도금 연체 지연이자 — '+c.name,-fee);c.paidInterim=base;c.interimDone=true;c.status='active';c.overdueAt=0;c.overdueKind=null;pushFeed(s,'💳 '+c.name+' 중도금 40% '+won(base)+' 납부 완료'+(fee>0?' (연체 지연이자 '+won(fee)+')':''),'info');}}
function deliverContract(s,c){var sea=s.x3.sea;var uid=newUid(s);var sh={uid:uid,type:c.classId,name:c.name,cost:c.total,at:s.clock,owner:'me',flag:null,buildDue:0,builtAt:s.clock,status:'spot',contract:null,condition:100,age:0,lifeEquip:0,inspectDue:s.clock+YEAR_MIN,refit:{},shipyard:c.yardId,qualityGrade:c.grade,warranty:c.warranty};if(!Array.isArray(sea.ships))sea.ships=[];sea.ships.push(sh);c.status='delivered';c.deliveredAt=s.clock;c.deliveredUid=uid;c.closedAt=s.clock;pushFeed(s,'🚢 '+c.name+' 인도 완료 — '+c.yardName+' 출고 · 잔금 '+won(c.final)+' 납부 · 품질 '+c.grade+' · 스팟 운항 준비 완료','good');}
function terminateContract(s,c){var p=s.player;var penalty=Math.round(c.total*TERMINATE_PENALTY);var refund=Math.max(0,c.paid-penalty);c.penalty=penalty;c.refund=refund;c.status='terminated';c.closedAt=s.clock;if(refund>0){p.cash+=refund;p.lifetime.earned+=refund;ledgerAdd(s,'사업','[조선] 신조 계약 해지 환급 — '+c.name,refund);}
pushFeed(s,'❌ '+c.name+' 신조 계약 해지 — 연체 유예 만료 · 위약금 30% '+won(penalty)+' 차감 → 환급 '+won(refund)+' ('+c.yardName+')','bad');}
function usedClassList(){var cls=(L0().SEA&&L0().SEA.shipClasses)||[];return cls.filter(function(c){return['terminal_overseas','overseas','seabed'].indexOf(c.req)<0;});}
function inspFee(ask){return Math.max(2000000,Math.round(ask*0.004));}
function usedRaw(s){var sy=ensure(s);var d=dtOf(s.clock);var mk=d.y*100+d.m;var cls=usedClassList();if(!cls.length)return[];var n=3+(zHash('sy:uc:'+mk)%3);var out=[];for(var i=0;i<n;i++){var id='u'+mk+'-'+i;var h=zHash('sy:u:'+mk+':'+i);var def=cls[h%cls.length];var h2=zHash('sy:ua:'+mk+':'+i);var ageMo=36+(h2%145);var cond=35+((h>>>3)%61);var ageF=Math.max(0.30,1-0.035*(ageMo/12));var fam=def.family||'special';var idx=(fam==='cruise'||fam==='special')?1000:(sim.shipIndexOf?sim.shipIndexOf(s,fam):1000);var idxF=0.85+0.30*(clamp(idx,300,4000)/1000);var base=priceOf(s,def.cost);var spread=1.04+((h>>>7)%9)/100;var condF=0.86+0.24*(cond/100);var factor=ageF*idxF;var ask=Math.round(base*factor*spread*condF);var imputed=(factor>=1)?ask:Math.floor(ask/factor);var fairAfter=(factor>=1)?ask:Math.min(imputed,Math.round(imputed*factor));var defect=null;if(((h>>>11)%100)<38){var di=(h>>>13)%DEFECTS_VIS.length;defect={id:'d'+di,name:DEFECTS_VIS[di],cost:Math.round(base*(0.008+((h>>>16)%3)*0.006))};}
var hd=zHash('sy:uh:'+mk+':'+i);var hidden=null;if((hd%100)<30){var hi=(hd>>>5)%DEFECTS_HID.length;hidden={id:'h'+hi,name:DEFECTS_HID[hi],cost:Math.round(base*(0.02+((hd>>>9)%3)*0.01))};}
var insp=!!sy.insp[id];var nego=insp?Math.round(+sy.nego[id]||0):0;out.push({id:id,mk:mk,index:i,def:def,classId:def.id,family:fam,ageMo:ageMo,cond:cond,ask:ask,defect:defect,hidden:hidden,insp:insp,nego:nego,price:Math.max(0,ask-nego),fee:inspFee(ask),imputed:imputed,fairEst:fairAfter,savePct:Math.round((1-ask/base)*100)});}
return out;}
function usedListings(s){var sy=ensure(s);return usedRaw(s).filter(function(x){return!sy.sold[x.id];});}
function listingById(s,id){var all=usedListings(s);for(var i=0;i<all.length;i++)if(all[i].id===id)return all[i];return null;}
function scrapQuote(s,sh){var def=classById(sh.type)||{};var baseCost=(sh.cost!=null&&sh.cost>0)?sh.cost:priceOf(s,def.cost||0);var sale=saleQuote(s,sh);var ageMo=+sh.age||0;var cond=sh.condition==null?100:sh.condition;var rate=0.06+0.02*(1-cond/100)+(ageMo>=180?0.02:0)+(cond<=40?0.02:0);var raw=Math.round(baseCost*rate);var cap=Math.max(0,sale.proceeds);var proceeds=Math.max(0,Math.min(cap,raw-sale.penalty));var note='고철 스크랩률 '+Math.round(rate*100)+'%'+(sale.penalty?' · 계약 위약금 차감':'');if(proceeds<raw-sale.penalty)note+=' · 중고 매각 실현가 상한';return{fair:sale.fair,penalty:sale.penalty,saleProceeds:sale.proceeds,raw:raw,proceeds:proceeds,note:note};}
function retrofitQuote(s,sh){var def=classById(sh.type)||{cost:0};var baseCost=(sh.cost!=null&&sh.cost>0)?sh.cost:priceOf(s,def.cost||0);var hasMro=x3HasB(s,'marine_mro');var hasYard=x3HasB(s,'shipbuilding');var cost=Math.round(priceOf(s,baseCost*0.12)*(hasMro?0.8:1));var block=null;if(sh.status==='building')block='건조 중 선박은 대폐선할 수 없습니다';else if(sh.status==='drydock')block='이미 도크 정비·대폐선 중입니다';else if(sh.contract)block='용선 계약 중에는 대폐선할 수 없습니다 (만기 후)';else if(!hasYard&&!hasMro)block='조선소 또는 수리조선소(MRO) 사업체가 필요합니다';return{baseCost:baseCost,cost:cost,block:block,ageAfter:Math.floor((+sh.age||0)/2)};}
function actUi(s,key,val){var sy=ensure(s);var ui=sy.ui;if(key==='tab'){ui.tab=(['quote','used','refit','ins'].indexOf(val)>=0)?val:'quote';}
else if(key==='fam'){ui.fam=val||'bulk';ui.cls=null;ui.doc=null;}
else if(key==='cls'){ui.cls=(ui.cls===val)?null:(val||null);ui.doc=null;}
else if(key==='doc'){ui.doc=(ui.doc===val)?null:(val||null);}
else if(key==='trade'){ui.trade=(ui.trade===val)?null:(val||null);if(ui.trade){var tsh=findShip(s,ui.trade);if(!tsh||tsh.status==='building'||tsh.owner==='lease')ui.trade=null;else ui.tab='quote';}}
return ok({});}
function actOrder(s,clsId,yardId){sync(s);var sy=ensure(s);var p=s.player;var sea=s.x3.sea;var def=classById(clsId);if(!def)return fail('선종을 선택하세요');var y=yardDefById(yardId);if(!y)return fail('조선소를 선택하세요');if(y.own&&!hasOwnYard(s))return fail('내 조선소는 조선소(shipbuilding) 사업체 보유 시 이용할 수 있습니다');var blk=reqBlock(s,def);if(blk)return fail(blk);var q=quoteFor(s,def,y);var tradeUid=sy.ui&&sy.ui.trade?sy.ui.trade:null;var tradeShip=null,tradeCredit=0;if(tradeUid){tradeShip=findShip(s,tradeUid);if(!tradeShip||tradeShip.owner==='lease'||tradeShip.status==='building')tradeShip=null;else{var tsq=saleQuote(s,tradeShip);tradeCredit=Math.max(0,tsq.proceeds);}}
var ps=paymentSplit(q.total,tradeCredit);if(p.cash<ps.adv)return fail('선금 부족 — 선금 20% '+won(ps.adv)+' 필요 (보유 '+won(p.cash)+')');if(ps.adv>0){p.cash-=ps.adv;p.lifetime.spent+=ps.adv;ledgerAdd(s,'사업','[조선] 신조 선금 20% — '+def.name+' ('+y.name+')',-ps.adv);}
if(tradeShip&&ps.credit>0)removeShip(s,tradeShip);var cid='sc'+(sy.seq=(sy.seq||0)+1);var roll=(zHash('sy:dly:'+cid+':'+s.clock)%10000)/10000;var delayMonths=(roll<q.delayRisk)?(1+(zHash('sy:dlym:'+cid)%3)):0;var startAt=s.clock+Math.round(q.waitMonths*MONTH_MIN);var buildDur=Math.round(q.buildMonths*MONTH_MIN);var c={id:cid,yardId:y.id,yardName:y.name,classId:def.id,name:def.name+' '+((sy.nameSeq=(sy.nameSeq||0)+1))+'호',listTotal:q.total,credit:ps.credit,tradeName:tradeShip?tradeShip.name:null,total:ps.net,adv:ps.adv,interim:ps.interim,final:ps.final,paid:ps.adv,paidInterim:0,paidFinal:0,interimDone:false,finalDone:false,orderedAt:s.clock,startAt:startAt,buildDue:startAt+buildDur,dueAt:startAt+buildDur+delayMonths*MONTH_MIN,buildMonths:q.buildMonths,waitMonths:q.waitMonths,delayMonths:delayMonths,delayRisk:q.delayRisk,grade:q.grade,warranty:q.warranty,status:'active',overdueAt:0,overdueKind:null,deliveredAt:0,deliveredUid:null,refund:0,penalty:0};sy.contracts.push(c);sy.ui.trade=null;var totalMonths=round1(q.waitMonths+q.buildMonths+delayMonths);pushFeed(s,'🏗️ '+y.name+' 신조 발주 — '+def.name+' · 총 '+won(ps.net)+(ps.credit>0?' (보상판매 '+tradeShip.name+' 평가 −'+won(ps.credit)+')':'')+' · 선금 20% '+won(ps.adv)+' 결제 · 총 납기 '+totalMonths+'개월 (도크 대기 '+q.waitMonths+' · 건조 '+q.buildMonths+(delayMonths?' · 지연 +'+delayMonths:'')+'개월)','good');return ok({msg:'🏗️ '+y.name+' 발주 계약 — '+def.name+' · 선금 '+won(ps.adv)+' · 총 납기 '+totalMonths+'개월'});}
function actPay(s,cid){var p=s.player;var c=findContract(s,cid);if(!c)return fail('계약을 찾을 수 없습니다');if(c.status==='delivered'||c.status==='cancelled'||c.status==='terminated')return fail('이미 종료된 계약입니다');var wasOd=c.status==='overdue';var kind0=c.overdueKind;sync(s);if(!wasOd)return fail('지금 납부할 금액이 없습니다 — 중도금(공정 50%)·잔금(인도 시)은 자동 납부됩니다');if(c.status==='delivered')return ok({msg:'💳 '+c.name+' '+(kind0==='final'?'인도 잔금':'중도금')+' 납부 완료 — 🚢 인도 완료'});if(c.status!=='overdue')return ok({msg:'💳 '+c.name+' '+(kind0==='final'?'인도 잔금':'중도금')+' 연체분 납부 완료'});var base=c.overdueKind==='final'?c.final:c.interim;var fee=lateFee(s,c,base);var need=base+fee;if(p.cash<need)return fail((c.overdueKind==='final'?'인도 잔금':'중도금')+' 부족 — '+won(need)+' 필요 (보유 '+won(p.cash)+')');payOverdue(s,c);sync(s);var done=c.status==='delivered';return ok({msg:'💳 '+c.name+' '+(c.overdueKind==='final'||(done&&kind0==='final')?'인도 잔금':'중도금')+' '+won(need)+(fee>0?' (지연이자 '+won(fee)+' 포함)':'')+' 납부 — '+(done?'🚢 인도 완료':'납부 완료')});}
function actCancel(s,cid){sync(s);var p=s.player;var c=findContract(s,cid);if(!c)return fail('계약을 찾을 수 없습니다');if(c.status!=='active'&&c.status!=='overdue')return fail('이미 종료된 계약입니다');var prog=progressOf(s,c);var rate=prog<0.10?0.05:prog<0.50?0.15:prog<0.90?0.30:0.50;var penalty=Math.round(c.total*rate);var refund=Math.max(0,c.paid-penalty);c.penalty=penalty;c.refund=refund;c.status='cancelled';c.closedAt=s.clock;if(refund>0){p.cash+=refund;p.lifetime.earned+=refund;ledgerAdd(s,'사업','[조선] 신조 계약 취소 환급 — '+c.name,refund);}
pushFeed(s,'↩️ '+c.name+' 신조 계약 취소 — 공정 '+Math.round(prog*100)+'% · 위약금 '+won(penalty)+' 차감 → 환급 '+won(refund)+' ('+c.yardName+')','warn');return ok({msg:'↩️ 계약 취소 — 위약금 '+won(penalty)+' · 환급 '+won(refund)});}
function addUsedShip(s,L1,price){var sea=s.x3.sea;var uid=newUid(s);var cond=L1.cond;var hiddenNote=null;if(L1.hidden&&!L1.insp){cond=Math.max(15,cond-18);hiddenNote=L1.hidden.name;}
var sh={uid:uid,type:L1.classId,name:L1.def.name,cost:(L1.imputed||price),at:s.clock,owner:'me',flag:null,buildDue:0,builtAt:0,status:'spot',contract:null,condition:Math.round(cond),age:L1.ageMo,lifeEquip:0,inspectDue:s.clock+YEAR_MIN,refit:{},used:true,usedId:L1.id,paidPrice:price};if(L1.defect)sh.defect=L1.defect.name;if(hiddenNote){sh.defect=hiddenNote;pushFeed(s,'⚠️ '+L1.def.name+' 숨은 결함 발견 — '+hiddenNote+' (내구도 −18 · 도크 정비 필요)','warn');}
if(!Array.isArray(sea.ships))sea.ships=[];sea.ships.push(sh);return sh;}
function actBuyUsed(s,listingId){var sy=ensure(s);var p=s.player;var L1=listingById(s,listingId);if(!L1)return fail('매물을 찾을 수 없습니다 — 이번 달 판매 완료 또는 기간 만료');var price=L1.price;if(p.cash<price)return fail('매입 자금 부족 — '+won(price)+' 필요 (보유 '+won(p.cash)+')');if(price>0){p.cash-=price;p.lifetime.spent+=price;ledgerAdd(s,'사업','[중고선] 매입 — '+L1.def.name,-price);}
sy.sold[L1.id]=1;var sh=addUsedShip(s,L1,price);pushFeed(s,'🛒 중고선 매입 — '+L1.def.name+' (선령 '+Math.floor(L1.ageMo/12)+'년 '+(L1.ageMo%12)+'개월 · 내구도 '+Math.round(sh.condition)+'%) · '+won(price)+' · 즉시 인도','money');return ok({msg:'🛒 '+L1.def.name+' 매입 완료 — '+won(price)+' · 즉시 인도'});}
function actInspect(s,listingId){var sy=ensure(s);var p=s.player;var L1=listingById(s,listingId);if(!L1)return fail('매물을 찾을 수 없습니다');if(L1.insp)return fail('이미 상태 점검을 마친 매물입니다');var fee=L1.fee;if(p.cash<fee)return fail('점검 비용 부족 — '+won(fee)+' (보유 '+won(p.cash)+')');p.cash-=fee;p.lifetime.spent+=fee;ledgerAdd(s,'사업','[중고선] 상태 점검 수수료 — '+L1.def.name,-fee);sy.insp[L1.id]=1;var msg;if(L1.hidden){var disc=Math.round(L1.hidden.cost*0.5);sy.nego[L1.id]=disc;msg='🔍 상태 점검 — 숨은 결함 「'+L1.hidden.name+'」 발견 (예상 수리비 '+won(L1.hidden.cost)+') → 매물가 '+won(disc)+' 인하 협상';}else{sy.nego[L1.id]=0;msg='🔍 상태 점검 — 숨은 결함 없음 (정상 매물 확인)';}
pushFeed(s,msg+' · 점검료 '+won(fee),'info');return ok({msg:msg});}
function actReplace(s,oldUid,listingId){var sy=ensure(s);var p=s.player;var old=findShip(s,oldUid);if(!old)return fail('교체할 보유 선박을 찾을 수 없습니다');if(old.owner==='lease')return fail('리스 선박은 교체할 수 없습니다');if(old.status==='building')return fail('건조 중 선박은 교체할 수 없습니다');var L1=listingById(s,listingId);if(!L1)return fail('매물을 찾을 수 없습니다');var oldDef=classById(old.type)||{};if((oldDef.family||'')!==L1.family)return fail('동급(같은 선종군) 매물만 교체할 수 있습니다 — '+(oldDef.name||'보유선')+' ↔ '+L1.def.name);var price=L1.price;var sq=saleQuote(s,old);var credit=Math.max(0,Math.min(price,sq.proceeds));var pay=Math.max(0,price-credit);if(p.cash<pay)return fail('교체 차액 부족 — '+won(pay)+' 필요 (구선 평가 차감 '+won(credit)+' · 보유 '+won(p.cash)+')');if(pay>0){p.cash-=pay;p.lifetime.spent+=pay;ledgerAdd(s,'사업','[중고선] 동급 교체 차액 — '+old.name+' → '+L1.def.name,-pay);}
var oldName=old.name;removeShip(s,old);sy.sold[L1.id]=1;var sh=addUsedShip(s,L1,price);pushFeed(s,'🔄 동급 중고 교체 — '+oldName+' → '+L1.def.name+' (선령 '+Math.floor(L1.ageMo/12)+'년 · 내구도 '+Math.round(sh.condition)+'%) · 구선 평가 차감 '+won(credit)+(pay>0?' · 차액 '+won(pay)+' 결제':' · 추가 결제 0'),'good');return ok({msg:'🔄 동급 교체 완료 — '+L1.def.name+' (차액 '+won(pay)+')'});}
function actRetrofit(s,uid){sync(s);var p=s.player;var sh=findShip(s,uid);if(!sh)return fail('선박을 찾을 수 없습니다');var rq=retrofitQuote(s,sh);if(rq.block)return fail(rq.block);if(p.cash<rq.cost)return fail('대폐선 자금 부족 — '+won(rq.cost)+' 필요 (보유 '+won(p.cash)+')');p.cash-=rq.cost;p.lifetime.spent+=rq.cost;ledgerAdd(s,'사업','[조선] 대폐선·리트로핏 — '+sh.name,-rq.cost);var oldAge=+sh.age||0;var oldFair=0;try{oldFair=sim.shipFairValue?sim.shipFairValue(s,sh):0;}catch(eF){oldFair=0;}
sh.age=rq.ageAfter;sh.condition=100;sh.lifeEquip=Math.max(+sh.lifeEquip||0,2);if(oldFair>0){var dR=classById(sh.type)||{};var famR=dR.family||'special';var idxR=(famR==='cruise'||famR==='special')?1000:(sim.shipIndexOf?sim.shipIndexOf(s,famR):1000);var idxFR=0.85+0.30*(clamp(idxR,300,4000)/1000);var ageFR=Math.max(0.30,1-0.035*(rq.ageAfter/12));var facR=ageFR*idxFR;sh.cost=Math.max(1,Math.floor(oldFair/facR));}else{sh.cost=rq.baseCost+rq.cost;}
sh.status='drydock';sh.dockDue=s.clock+Math.round(RETRO_DAYS*DAY_MIN);sh.retrofitAt=s.clock;sh.retrofitN=(+sh.retrofitN||0)+1;pushFeed(s,'🔧 '+sh.name+' 대폐선(리트로핏) 착수 — '+won(rq.cost)+' · 선령 '+Math.floor(oldAge/12)+'년 → '+Math.floor(rq.ageAfter/12)+'년 · 내구도 100% · 구명장비 적합 · 도크 45일 후 출항','good');return ok({msg:'🔧 '+sh.name+' 대폐선 착수 — '+won(rq.cost)+' · 45일 후 출항'});}
function actScrap(s,uid){sync(s);var p=s.player;var sh=findShip(s,uid);if(!sh)return fail('선박을 찾을 수 없습니다');if(sh.owner==='lease')return fail('리스 선박은 해체할 수 없습니다');if(sh.status==='building')return fail('건조 중 선박은 해체할 수 없습니다');var sc=scrapQuote(s,sh);var name=sh.name;removeShip(s,sh);if(sc.proceeds>0){p.cash+=sc.proceeds;p.lifetime.earned+=sc.proceeds;ledgerAdd(s,'사업','[조선] 중고선 해체 매각(스크랩) — '+name,sc.proceeds);}
pushFeed(s,'♻️ '+name+' 해체 매각(스크랩) — 고철 스크랩가 '+won(sc.proceeds)+' 회수'+(sc.penalty?' · 계약 위약금 −'+won(sc.penalty):'')+' · 중고 매각 실현 '+won(sc.saleProceeds)+' 대비 '+won(sc.proceeds-sc.saleProceeds),'money');return ok({msg:'♻️ '+name+' 해체 매각 — '+won(sc.proceeds)+' 회수'});}
function insPolDef(pid){var PD=(L0().INS&&L0().INS.policies)||[];for(var i=0;i<PD.length;i++)if(PD[i].id===pid)return PD[i];return null;}
function actInsBuy(s,pid){if(INS_IDS.indexOf(pid)<0)return fail('선박 관련 보험(선박·적하·요트)만 가입할 수 있습니다');var insAct=sim.actions&&sim.actions.insAct;if(typeof insAct!=='function')return fail('보험 엔진을 불러오지 못했습니다');var pol=insPolDef(pid);var r=insAct('buyPolicy',pid,null);if(r&&r.ok===false)return r;return ok({msg:'🛡️ '+(pol?pol.name:pid)+' 가입 — 연 '+won(Math.round(priceOf(s,pol?pol.premium:0)))});}
function actInsCancel(s,pid){if(INS_IDS.indexOf(pid)<0)return fail('선박 관련 보험만 해지할 수 있습니다');var e=s.x3;var ins=e&&e.ins;var pol=insPolDef(pid);if(!ins||!ins.policies||!ins.policies[pid]||ins.policies[pid].until<=s.clock)return fail('유효한 보험 계약이 없습니다');delete ins.policies[pid];pushFeed(s,'🛡️ '+(pol?pol.name:pid)+' 해지 — 잔여 보험료 환급 없음 (보장 종료)','info');return ok({msg:'🛡️ '+(pol?pol.name:pid)+' 해지 완료 — 환급 없음'});}
var CSS_BODY=''+'#shipyard-card .syx-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0 8px}'+'#shipyard-card .syx-stat{background:rgba(255,255,255,.06);border-radius:10px;padding:6px 4px;text-align:center;min-width:0}'+'#shipyard-card .syx-stat b{display:block;font-size:15px;line-height:1.2;color:var(--text)}'+'#shipyard-card .syx-stat span{display:block;font-size:10.5px;color:var(--quiet);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+'#shipyard-card .syx-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:0 0 8px}'+'#shipyard-card .syx-tab{display:flex;align-items:center;justify-content:center;min-height:42px;min-width:0;border-radius:11px;padding:4px 6px;font-size:12.5px;font-weight:700;color:var(--quiet);background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);cursor:pointer;line-height:1.2;text-align:center}'+'#shipyard-card .syx-tab.on{background:var(--key);border-color:var(--key);color:var(--on-key)}'+'.syx-sec{display:flex;flex-direction:column;gap:7px;min-width:0}'+'.syx-lbl{font-size:11.5px;font-weight:800;color:var(--quiet);letter-spacing:.01em;margin:3px 0 0;line-height:1.3}'+'.syx-chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}'+'.syx-chip{min-height:36px;min-width:0;border-radius:9px;padding:0 2px;font-size:11px;font-weight:700;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08);color:var(--quiet);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+'.syx-chip.on{background:var(--key);border-color:var(--key);color:var(--on-key)}'+'.syx-cls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}'+'.syx-clsbtn{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:50px;min-width:0;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);color:var(--text);font-size:12px;font-weight:800;text-align:left;line-height:1.25;cursor:pointer}'+'.syx-clsbtn small{font-size:10.5px;font-weight:500;color:var(--quiet);line-height:1.25;overflow-wrap:anywhere}'+'.syx-clsbtn.on{background:var(--key);border-color:var(--key);color:var(--on-key)}'+'.syx-yard{display:flex;flex-direction:column;gap:6px;padding:9px 10px;border-radius:12px;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.07);min-width:0}'+'.syx-yard.own{border-color:rgba(74,222,128,.4);background:rgba(74,222,128,.07)}'+'.syx-yard.warn{border-color:rgba(251,191,36,.5);background:rgba(251,191,36,.06)}'+'.syx-ownlock{border-style:dashed}'+'.syx-yard-h{display:flex;flex-wrap:wrap;align-items:center;gap:5px;min-width:0}'+'.syx-yard-h b{font-size:13.5px;font-weight:800;line-height:1.3;overflow-wrap:anywhere;color:var(--text)}'+'.syx-tag{display:inline-flex;align-items:center;padding:1px 6px;border-radius:99px;background:rgba(130,168,255,.16);border:1px solid rgba(130,168,255,.4);color:#BFD2FF;font-size:10.5px;font-weight:700;white-space:nowrap;line-height:1.45}'+'.syx-tag.g-a{background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.45);color:#86EFAC}'+'.syx-tag.g-b{background:rgba(251,191,36,.14);border-color:rgba(251,191,36,.4);color:#FDE68A}'+'.syx-tag.warn{background:rgba(251,113,133,.14);border-color:rgba(251,113,133,.4);color:#FDA4AF}'+'.syx-spec2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 6px;min-width:0}'+'.syx-spec2>div{display:flex;flex-direction:column;gap:1px;min-width:0;padding:5px 7px;border-radius:8px;background:rgba(0,0,0,.18)}'+'.syx-spec2 span{font-size:10px;color:var(--quiet);line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+'.syx-spec2 b{font-size:12.5px;font-weight:800;line-height:1.25;color:var(--text);overflow-wrap:anywhere}'+'.syx-spec2 b.hi{color:#93C5FD}.syx-spec2 b.good{color:#86EFAC}.syx-spec2 b.warn{color:#FDE68A}'+'.syx-btns2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;min-width:0}'+'.syx-btns2 .btn{min-height:46px;min-width:0;padding:5px 6px;border-radius:10px;font-size:12px;font-weight:700;line-height:1.22;white-space:normal;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;text-align:center}'+'.syx-btns2 .btn small{display:block;font-size:10.5px;font-weight:500;color:rgba(255,255,255,.74);line-height:1.15;margin:0;white-space:normal;overflow-wrap:anywhere}'+'.syx-btns1{display:grid;grid-template-columns:minmax(0,1fr);gap:6px}'+'.syx-btns1 .btn{min-height:42px;min-width:0;padding:5px 8px;border-radius:10px;font-size:12px;font-weight:700;line-height:1.25;white-space:normal;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}'+'.syx-btns1 .btn small{display:block;font-size:10.5px;font-weight:500;color:rgba(255,255,255,.74);line-height:1.15;margin:0}'+'.syx-note{font-size:11px;color:var(--quiet);line-height:1.45;overflow-wrap:anywhere}'+'.syx-note.warn{color:#FDE68A}'+'.syx-line{font-size:11.5px;color:var(--quiet);line-height:1.4;overflow-wrap:anywhere}'+'.syx-line b{color:var(--text)}'+'.syx-line.warn{color:#FDE68A}.syx-line.good{color:#86EFAC}'+'.syx-bar{position:relative;height:8px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden}'+'.syx-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:linear-gradient(90deg,#60A5FA,#34D399);display:block}'+'.syx-trade{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:10px;background:rgba(96,165,250,.12);border:1px solid rgba(96,165,250,.35);font-size:11.5px;color:#DBEAFE;line-height:1.35;min-width:0}'+'.syx-trade span{min-width:0;overflow-wrap:anywhere}'+'.syx-mini{flex:0 0 auto;min-height:34px;padding:0 10px;border-radius:9px;font-size:11px;font-weight:700;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);color:#DBEAFE;cursor:pointer}'+'.syx-trchips{display:flex;flex-wrap:wrap;gap:5px}'+'.syx-trchip{min-height:34px;max-width:100%;padding:2px 8px;border-radius:9px;font-size:11px;font-weight:700;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);color:var(--quiet);cursor:pointer;line-height:1.25;text-align:left;overflow-wrap:anywhere}'+'.syx-doc{display:flex;flex-direction:column;gap:3px;padding:7px 8px;border-radius:9px;background:rgba(0,0,0,.2)}'+'.syx-doc-l{font-size:10.5px;color:var(--quiet);line-height:1.45;overflow-wrap:anywhere}'+'.syx-rename{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:stretch;min-width:0}'+'.syx-rename input{min-width:0;width:100%;min-height:42px;height:42px;font-size:13px;padding:0 10px;border-radius:10px}'+'.syx-rename .btn{min-height:42px;padding:0 12px;border-radius:10px;font-size:12px;white-space:nowrap}'+'.syx-detail{display:flex;flex-direction:column;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.12);min-width:0}'+'.syx-d-t{font-size:12px;font-weight:800;color:#DBEAFE;margin-top:4px;line-height:1.3}'+'.syx-insrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.06);min-width:0}'+'.syx-insl{display:flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;font-size:12px;font-weight:800;color:var(--text);line-height:1.3}'+'.syx-insn{overflow-wrap:anywhere}'+'.syx-insp{font-size:10.5px;font-weight:600;color:var(--quiet);white-space:nowrap}'+'.syx-insb{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}'+'.syx-insb .btn{min-height:38px;min-width:56px;padding:0 6px;font-size:11px;border-radius:9px;white-space:nowrap}'+'.syx-swap{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.05);min-width:0}'+'.syx-swap-l{min-width:0;font-size:11.5px;font-weight:700;color:var(--text);line-height:1.35;overflow-wrap:anywhere}'+'.syx-swap .btn{min-height:40px;min-width:70px;padding:0 8px;border-radius:9px;font-size:11.5px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}'+'.syx-swap .btn small{display:block;font-size:10px;font-weight:500;color:rgba(255,255,255,.74)}'+'.syx-hist{display:flex;flex-wrap:wrap;align-items:center;gap:5px;font-size:11px;color:var(--quiet);line-height:1.4;min-width:0}'+'';function ensureCss(){try{if(typeof document==='undefined'||!document.head)return;if(document.getElementById('syx-b81-css'))return;var st=document.createElement('style');st.id='syx-b81-css';st.textContent=CSS_BODY;document.head.appendChild(st);}catch(eCss){}}
function btn(kind,label,sub,arg,arg2,dis){return'<button type="button" class="btn syx-b"'+(dis?' disabled':'')+' data-a="x3sea" data-kind="'+esc(kind)+'"'+(arg!=null?' data-arg="'+esc(String(arg))+'"':'')+(arg2!=null?' data-arg2="'+esc(String(arg2))+'"':'')+'>'+'<span>'+esc(label)+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</button>';}
function cell(label,value,cls){return'<div><span>'+esc(label)+'</span><b'+(cls?' class="'+cls+'"':'')+'>'+esc(value)+'</b></div>';}
function gradeCls(g){return(g==='A')?'g-a':(g==='B+'?'g-b':'');}
function yardCardHtml(s,def,y,tradeProceeds,ui,reqMsg){var q=quoteFor(s,def,y);var ps=paymentSplit(q.total,tradeProceeds);var dis=!!reqMsg;var docOpen=ui.doc===y.id;var h='<div class="syx-yard'+(y.own?' own':'')+'" data-yard="'+esc(y.id)+'">';h+='<div class="syx-yard-h"><b>'+esc(y.name)+'</b><span class="syx-tag '+gradeCls(q.grade)+'">등급 '+esc(q.grade)+'</span><span class="syx-tag">'+esc(y.tag)+'</span>'+((q.spec&&!y.own)?'<span class="syx-tag">특화</span>':'')+'</div>';h+='<div class="syx-spec2">'+cell('도크 잔여 슬롯',q.slotsFree+' / '+q.slotsTotal+'척',q.slotsFree>0?'good':'warn')+cell('건조 대기',q.waitMonths>0?(q.waitMonths+'개월'):'즉시',q.waitMonths>0?'warn':'')+cell('건조 기간',q.buildMonths+'개월','')+cell('총 납기',q.totalMonths+'개월','hi')+cell('총 건조가',won(q.total),'hi')+cell('결제 조건','20 / 40 / 40','')+'</div>';h+='<div class="syx-line">선금 20% <b>'+won(ps.adv)+'</b> · 중도금 40% <b>'+won(ps.interim)+'</b> · 인도 잔금 40% <b>'+won(ps.final)+'</b></div>';if(ps.credit>0)h+='<div class="syx-line">보상판매 차감 <b>−'+won(ps.credit)+'</b> → 실결제 <b>'+won(ps.net)+'</b></div>';h+='<div class="syx-note">'+esc(q.grade)+'등급 · '+esc(q.warranty)+' · 지연 리스크 '+pct(q.delayRisk)+(q.discountPct>0?' · 조선소 할인 −'+q.discountPct+'%':'')+'</div>';if(reqMsg)h+='<div class="syx-note warn">'+esc(reqMsg)+'</div>';h+='<div class="syx-btns2">'+btn('syOrder','발주 계약','선금 '+won(ps.adv),def.id,y.id,dis)+btn('syUi',docOpen?'조건 접기':'조건 상세','결제·취소 규정','doc',y.id,false)+'</div>';if(docOpen){h+='<div class="syx-doc">'+'<div class="syx-doc-l">· 선금 20% '+won(ps.adv)+' (발주 즉시) → 중도금 40% '+won(ps.interim)+' (공정 50% 자동 납부) → 인도 잔금 40% '+won(ps.final)+' (인도 시)</div>'+'<div class="syx-doc-l">· 지연 리스크 '+pct(q.delayRisk)+' — 발생 시 납기 +1~3개월 자동 연장</div>'+'<div class="syx-doc-l">· 취소 위약금: 공정 10% 미만 5% · 50% 미만 15% · 90% 미만 30% · 90% 이상 50% (납부금에서 차감 후 환급)</div>'+'<div class="syx-doc-l">· 중도금·잔금 미납: 30일 유예 · 지연이자 월 2%(최대 10%) · 유예 만료 시 계약 해지·위약금 30%</div>'+'<div class="syx-doc-l">· 품질·연비 보증: '+esc(q.warranty)+'</div>'+'<div class="syx-doc-l">· 도크 슬롯: '+q.slotsTotal+'개 중 '+q.slotsUsed+'개 사용 중 (인도·해지 시 반환)</div>'+'</div>';}
h+='</div>';return h;}
function contractCardHtml(s,c){var prog=progressOf(s,c);var pv=Math.round(prog*100);var od=c.status==='overdue';var odKind=c.overdueKind;var odBase=odKind==='final'?c.final:c.interim;var odFee=od?lateFee(s,c,odBase):0;var leftD=Math.max(0,Math.ceil((c.dueAt-s.clock)/DAY_MIN));var dd=dtOf(c.dueAt);var h='<div class="syx-yard'+(od?' warn':'')+'" data-contract="'+esc(c.id)+'">';h+='<div class="syx-yard-h"><b>'+esc(c.name)+'</b>'+(od?'<span class="syx-tag warn">'+(odKind==='final'?'인도 잔금 연체':'중도금 연체')+'</span>':'<span class="syx-tag g-b">신조 중</span>')+'<span class="syx-tag">'+esc(c.yardName)+'</span></div>';h+='<div class="syx-bar"><i style="width:'+pv+'%"></i></div>';h+='<div class="syx-spec2">'+cell('공정률',pv+'%',prog>=1?'good':'hi')+cell('인도 예정',(leftD>0?'D-'+leftD:'인도 준비')+' · '+dd.m+'/'+dd.d,'')+cell('총 계약가',won(c.total),'')+cell('납부 누계',won(c.paid),'')+cell('중도금 40%',c.interimDone?'납부완료':won(c.interim),c.interimDone?'good':(od&&odKind==='interim'?'warn':''))+cell('인도 잔금 40%',c.finalDone?'납부완료':won(c.final),c.finalDone?'good':(od&&odKind==='final'?'warn':''))+'</div>';if(c.delayMonths>0)h+='<div class="syx-note">지연 리스크 발생 — 납기 +'+c.delayMonths+'개월 반영됨</div>';if(od){var leftG=Math.max(0,Math.ceil((c.overdueAt+GRACE_MIN-s.clock)/DAY_MIN));h+='<div class="syx-note warn">연체 유예 D-'+leftG+' · 미납액 '+won(odBase+odFee)+(odFee?' (지연이자 '+won(odFee)+' 포함)':'')+' · 유예 만료 시 해지·위약금 30%</div>';}
var rate=prog<0.10?0.05:prog<0.50?0.15:prog<0.90?0.30:0.50;var penalty=Math.round(c.total*rate),refund=Math.max(0,c.paid-penalty);h+='<div class="syx-note">지금 해지 시 위약금 '+won(penalty)+' · 예상 환급 '+won(refund)+'</div>';h+='<div class="syx-btns2">'+btn('syPay',od?(odKind==='final'?'잔금 납부':'중도금 납부'):'납부 대기',od?won(odBase+odFee):'기한 도래 시 자동',c.id,null,!od)+btn('syCancel','계약 해지','위약금 '+won(penalty),c.id,null,false)+'</div>';h+='</div>';return h;}
function closedListHtml(sy){var closed=sy.contracts.filter(function(c){return c&&(c.status==='delivered'||c.status==='cancelled'||c.status==='terminated');}).slice(-3).reverse();if(!closed.length)return'';var h='<div class="syx-lbl">최근 종료 계약</div>';closed.forEach(function(c){var tag=c.status==='delivered'?'인도 완료':(c.status==='cancelled'?'계약 취소':'연체 해지');h+='<div class="syx-hist"><span class="syx-tag '+(c.status==='delivered'?'g-a':'warn')+'">'+tag+'</span><span>'+esc(c.name)+' · '+esc(c.yardName)+(c.refund?' · 환급 '+won(c.refund):'')+(c.penalty?' · 위약금 '+won(c.penalty):'')+'</span></div>';});return h;}
function quotePanelHtml(s,p,sy,ovL){var ui=sy.ui;var h='<div class="syx-sec" id="sy-quote-panel">';var act=activeContracts(s);if(act.length){h+='<div class="syx-lbl">📋 진행 중인 신조 계약 ('+act.length+'건)</div>';act.forEach(function(c){h+=contractCardHtml(s,c);});}
var fam=ui.fam||'bulk';h+='<div class="syx-lbl">① 선종군 선택 (8종)</div>';h+='<div class="syx-chips">'+FAM_ORDER.map(function(f){return'<button type="button" class="syx-chip'+(fam===f?' on':'')+'" data-a="x3sea" data-kind="syUi" data-arg="fam" data-arg2="'+f+'">'+esc(FAM_LABEL[f])+'</button>';}).join('')+'</div>';var all=(L0().SEA&&L0().SEA.shipClasses)||[];var list=all.filter(function(c){return c.family===fam&&!(ovL&&(c.req==='terminal_overseas'||c.req==='overseas'));});h+='<div class="syx-cls">'+list.map(function(c){var on=ui.cls===c.id;return'<button type="button" class="syx-clsbtn'+(on?' on':'')+'" data-a="x3sea" data-kind="syUi" data-arg="cls" data-arg2="'+esc(c.id)+'"><span>'+esc(c.name)+'</span><small>'+esc(c.spec)+' · '+won(priceOf(s,c.cost))+' · '+c.buildMonths+'개월</small></button>';}).join('')+'</div>';var def=ui.cls?classById(ui.cls):null;if(!def){h+='<div class="syx-note">선종을 고르면 조선소 4곳의 도크 잔여 슬롯 · 건조 대기 · 건조 기간 · 총 건조가 · 결제 조건 · 품질 등급 · 지연 리스크를 한눈에 비교합니다.</div>';h+=closedListHtml(sy);return h+'</div>';}
var ships=(s.x3.sea.ships||[]).filter(function(sh){return sh&&sh.owner!=='lease';});var tradeShip=ui.trade?findShip(s,ui.trade):null;if(tradeShip&&(tradeShip.status==='building'||tradeShip.owner==='lease'))tradeShip=null;var tradeProceeds=0;if(tradeShip)tradeProceeds=saleQuote(s,tradeShip).proceeds;var ownN=hasOwnYard(s)?4:3;h+='<div class="syx-lbl">② '+esc(def.name)+' — 조선소 견적·납기 비교 ('+ownN+'곳'+(hasOwnYard(s)?' · 내 조선소 포함':'')+')</div>';if(tradeShip){h+='<div class="syx-trade"><span>🔄 보상판매 <b>'+esc(tradeShip.name)+'</b> · 평가 <b>'+won(tradeProceeds)+'</b> 차감</span>'+'<button type="button" class="syx-mini" data-a="x3sea" data-kind="syUi" data-arg="trade" data-arg2="'+esc(tradeShip.uid)+'">해제</button></div>';}else if(ships.length){var cands=ships.filter(function(sh){return sh.status!=='building';}).slice(0,4);if(cands.length){h+='<div class="syx-trade"><span>🔄 보상판매(트레이드인) 대상 선택</span></div><div class="syx-trchips">'+cands.map(function(sh){var sq=saleQuote(s,sh);return'<button type="button" class="syx-trchip" data-a="x3sea" data-kind="syUi" data-arg="trade" data-arg2="'+esc(sh.uid)+'">'+esc(sh.name)+' · '+won(sq.proceeds)+'</button>';}).join('')+'</div>';}}
var blk=reqBlock(s,def);yardDefs(s).forEach(function(y){h+=yardCardHtml(s,def,y,tradeProceeds,ui,blk);});if(!hasOwnYard(s)){h+='<div class="syx-yard syx-ownlock"><div class="syx-yard-h"><b>내 조선소</b><span class="syx-tag">−30% · 우선 슬롯</span></div><div class="syx-note">조선소(shipbuilding) 사업체를 보유하면 내 조선소에서 건조 −30% · 기간 −15% · 우선 도크 슬롯(8개)으로 발주할 수 있습니다.</div></div>';}
h+=closedListHtml(sy);return h+'</div>';}
function listingCardHtml(s,p,L1){var def=L1.def;var cond=L1.cond;var price=L1.price;var spot=0;try{spot=sim.shipSpotMonth?sim.shipSpotMonth(s,{type:L1.classId,uid:L1.id,flag:null,owner:'me',condition:cond,age:L1.ageMo}):0;}catch(e2){spot=0;}
var h='<div class="syx-yard" data-listing="'+esc(L1.id)+'">';h+='<div class="syx-yard-h"><b>'+esc(def.name)+'</b><span class="syx-tag">선령 '+Math.floor(L1.ageMo/12)+'년 '+(L1.ageMo%12)+'개월</span><span class="syx-tag'+(cond<50?' warn':'')+'">내구도 '+Math.round(cond)+'%</span></div>';h+='<div class="syx-spec2">'+cell('인도','즉시 (대기 0)','good')+cell('매물가',won(price),'hi')+cell('시장 평가가',won(L1.fairEst||price),'')+cell('신조 대비',(L1.savePct>=0?'−'+L1.savePct+'%':'+'+(-L1.savePct)+'%'),L1.savePct>=20?'good':'')+cell('월 스팟 기대',won(spot),'')+cell('상태 점검료',L1.insp?'점검 완료':won(L1.fee),L1.insp?'good':'')+'</div>';if(L1.defect)h+='<div class="syx-line warn">⚠️ 설비 결함: '+esc(L1.defect.name)+' · 예상 수리비 '+won(L1.defect.cost)+'</div>';if(L1.insp){if(L1.hidden)h+='<div class="syx-line good">🔍 점검 완료 — 숨은 결함 「'+esc(L1.hidden.name)+'」 발견 (수리비 '+won(L1.hidden.cost)+') → 매물가 '+won(L1.nego)+' 인하 협상</div>';else h+='<div class="syx-line good">🔍 점검 완료 — 숨은 결함 없음 (정상 매물)</div>';}else{h+='<div class="syx-note">숨은 결함 가능성 있음 — 상태 점검('+won(L1.fee)+')으로 사전 확인·가격 협상</div>';}
h+='<div class="syx-btns2">'+btn('syBuyUsed','매입',won(price),L1.id,null,p.cash<price)+btn('syInspect',L1.insp?'점검 완료':'상태 점검',L1.insp?'확인됨':won(L1.fee),L1.id,null,L1.insp)+'</div></div>';return h;}
function usedPanelHtml(s,p,sy,listings){var h='<div class="syx-sec" id="sy-used-panel">';h+='<div class="syx-note">이번 달 중고 매물 <b>'+listings.length+'척</b> · 매월 3~5척 신규 · <b>즉시 인도</b>(건조 대기 0) · 상태 점검으로 숨은 결함을 미리 확인하세요.</div>';if(!listings.length)return h+'<div class="syx-note">이번 달 매물을 모두 매입했습니다. 다음 달에 새 매물이 들어옵니다.</div></div>';listings.forEach(function(L1){h+=listingCardHtml(s,p,L1);});return h+'</div>';}
function refitCardHtml(s,p,sy,sh){var sale=saleQuote(s,sh);var sc=scrapQuote(s,sh);var rq=retrofitQuote(s,sh);var cond=Math.round(sh.condition==null?100:sh.condition);var ageMo=+sh.age||0;var picked=sy.ui&&sy.ui.trade===sh.uid;var h='<div class="syx-yard'+(picked?' own':'')+'" data-ship="'+esc(sh.uid)+'">';h+='<div class="syx-yard-h"><b>'+esc(sh.name)+'</b><span class="syx-tag">선령 '+Math.floor(ageMo/12)+'년 '+(ageMo%12)+'개월</span><span class="syx-tag'+(cond<50?' warn':'')+'">내구도 '+cond+'%</span>'+(sh.status==='drydock'?'<span class="syx-tag warn">도크 정비중</span>':'')+'</div>';h+='<div class="syx-spec2">'+cell('중고 매각 실현',won(sale.proceeds),'')+cell('해체 스크랩가',won(sc.proceeds),'hi')+cell('대폐선 비용',won(rq.cost),'hi')+cell('대폐선 후','선령 '+Math.floor(Math.floor(ageMo/2)/12)+'년 · 내구 100%','good')+'</div>';h+='<div class="syx-note">매각 대비 해체 손익 '+won(sc.proceeds-sale.proceeds)+' · '+esc(sc.note)+'</div>';if(rq.block)h+='<div class="syx-note warn">'+esc(rq.block)+'</div>';else if(p.cash<rq.cost)h+='<div class="syx-note warn">대폐선 자금 부족 — '+won(rq.cost)+' 필요 (보유 '+won(p.cash)+')</div>';h+='<div class="syx-btns2">'+btn('syRetrofit','대폐선 리트로핏',won(rq.cost)+' · 45일',sh.uid,null,!!rq.block||p.cash<rq.cost)+btn('syScrap','해체 매각',won(sc.proceeds),sh.uid,null,false)+'</div>';h+='<div class="syx-btns1">'+btn('syUi',picked?'✓ 보상판매 대상 선택됨 (해제)':'보상판매 대상으로 선택','신조 발주 시 평가 '+won(sale.proceeds)+' 차감','trade',sh.uid,false)+'</div>';h+='</div>';return h;}
function refitPanelHtml(s,p,sy,sea){var h='<div class="syx-sec" id="sy-refit-panel">';h+='<div class="syx-note">대폐선(리트로핏)은 선령 절반 · 내구도 100% · 구명장비 적합으로 되살립니다(도크 45일). 해체 매각은 고철 스크랩가를 즉시 회수하고, 보상판매는 신조 발주 시 노후선 평가가를 차감합니다.</div>';var ships=(sea.ships||[]).filter(function(sh){return sh&&sh.owner!=='lease'&&sh.status!=='building';});if(!ships.length)return h+'<div class="syx-note">보유 선박이 없습니다 — [중고선 시장]에서 매입하거나 [신조 견적]으로 발주하세요.</div></div>';ships.forEach(function(sh){h+=refitCardHtml(s,p,sy,sh);});return h+'</div>';}
function insRowHtml(s,p,pid,compact){var pol=insPolDef(pid)||{id:pid,name:pid,premium:0,desc:''};var ins=(s.x3&&s.x3.ins)||{};var po=(ins.policies||{})[pid];var on=!!(po&&po.until>s.clock);var days=on?Math.max(0,Math.ceil((po.until-s.clock)/DAY_MIN)):0;var prem=Math.round(priceOf(s,pol.premium||0));if(compact){return'<div class="syx-insrow" data-ins="'+pid+'"><div class="syx-insl"><span class="syx-insn">'+esc(pol.name)+'</span>'+(on?'<span class="syx-tag g-a">가입중 D-'+days+'</span>':'<span class="syx-tag warn">미가입</span>')+'<span class="syx-insp">'+won(prem)+'/년</span></div>'+'<div class="syx-insb">'+btn('syInsBuy',on?'가입중':'가입',null,pid,null,on||p.cash<prem)+btn('syInsCancel','해지',null,pid,null,!on)+'</div></div>';}
return'<div class="syx-yard" data-ins="'+pid+'">'+'<div class="syx-yard-h"><b>'+esc(pol.name)+'</b>'+(on?'<span class="syx-tag g-a">가입중 D-'+days+'</span>':'<span class="syx-tag warn">미가입</span>')+'</div>'+'<div class="syx-note">'+esc(pol.desc||'')+'</div>'+'<div class="syx-spec2">'+cell('연 보험료',won(prem),'hi')+cell('보장',INS_COVER[pid]||'표준','')+'</div>'+'<div class="syx-btns2">'+btn('syInsBuy',on?'가입중':'보험 가입','연 '+won(prem),pid,null,on||p.cash<prem)+btn('syInsCancel','보험 해지','환급 없음',pid,null,!on)+'</div></div>';}
function insPanelHtml(s,p,sy,sea){var h='<div class="syx-sec" id="sy-ins-panel">';h+='<div class="syx-lbl">🛡️ 선박보험 — 인라인 가입 · 해지</div>';INS_IDS.forEach(function(pid){h+=insRowHtml(s,p,pid,false);});h+='<div class="syx-lbl">✏️ 선명 변경</div>';var ships=(sea.ships||[]).filter(function(sh){return sh&&sh.owner!=='lease';});if(!ships.length)h+='<div class="syx-note">보유 선박이 없습니다.</div>';ships.forEach(function(sh){h+='<div class="syx-yard" data-rename="'+esc(sh.uid)+'">'+'<div class="syx-yard-h"><b>'+esc(sh.name)+'</b><span class="syx-tag">'+esc((classById(sh.type)||{}).name||sh.type)+'</span></div>'+'<div class="syx-rename"><input class="txt" data-sf="syRenameText" type="text" maxlength="12" value="'+esc(sh.name)+'" aria-label="새 선박 이름"><button type="button" class="btn" data-a="syRenameB81" data-arg="'+esc(sh.uid)+'">✏️ 변경</button></div>'+'<div class="syx-btns1"><button type="button" class="btn" data-a="shipDetailOpen" data-arg="'+esc(sh.uid)+'">📋 선박 상세 열기</button></div>'+'</div>';});h+='<div class="syx-note">선박 이름은 12자 이내 · 선박 상세 시트에서도 보험 가입·해지와 선명 변경을 바로 실행할 수 있습니다.</div>';return h+'</div>';}
var TAB_DEFS=[['quote','📐 신조 견적'],['used','🛒 중고선 시장'],['refit','🔧 대폐선·해체'],['ins','🛡️ 보험·선명']];function html(s,p,sea,ovL){if(!s||!p||!s.x3||!s.x3.sea)return'';try{if(root.RW_APP&&typeof root.RW_APP.seaShipAccess==='function'){var ac=root.RW_APP.seaShipAccess(s);if(!ac||ac.tier!=='full_manage')return'';}}catch(e0){}
sync(s);ensureCss();var sy=ensure(s);var ui=sy.ui;var tab=ui.tab||'quote';var seaNow=s.x3.sea;var act=activeContracts(s);var delivered=sy.contracts.filter(function(c){return c&&c.status==='delivered';}).length;var listings=usedListings(s);var h='<div class="card" id="shipyard-card">';h+='<h3>🏗️ 조선소 신조 · 중고선 · 대폐선·해체</h3>';h+='<span class="biz-sub" hidden></span>';h+='<div class="syx-stats">'+'<div class="syx-stat"><b>'+act.length+'</b><span>진행 발주</span></div>'+'<div class="syx-stat"><b>'+delivered+'</b><span>인도 완료</span></div>'+'<div class="syx-stat"><b>'+listings.length+'</b><span>이번 달 매물</span></div></div>';h+='<div class="syx-tabs" role="tablist">'+TAB_DEFS.map(function(t){return'<button type="button" role="tab" class="syx-tab'+(tab===t[0]?' on':'')+'" aria-selected="'+(tab===t[0]?'true':'false')+'" data-a="x3sea" data-kind="syUi" data-arg="tab" data-arg2="'+t[0]+'">'+esc(t[1])+'</button>';}).join('')+'</div>';if(tab==='quote')h+=quotePanelHtml(s,p,sy,ovL);else if(tab==='used')h+=usedPanelHtml(s,p,sy,listings);else if(tab==='refit')h+=refitPanelHtml(s,p,sy,seaNow);else h+=insPanelHtml(s,p,sy,seaNow);h+='</div>';return h;}
function detailHtml(s,sh){if(!s||!sh)return'';sync(s);ensureCss();var sy=ensure(s);var p=s.player;var h='<div class="syx-detail" id="sy-detail-b81">';h+='<div class="syx-d-t">🛡️ 선박보험 — 인라인 가입 · 해지</div>';INS_IDS.forEach(function(pid){h+=insRowHtml(s,p,pid,true);});h+='<div class="syx-d-t">✏️ 선명 변경</div>';h+='<div class="syx-rename"><input class="txt" data-sf="syRenameText" type="text" maxlength="12" value="'+esc(sh.name)+'" aria-label="새 선박 이름"><button type="button" class="btn" data-a="syRenameB81" data-arg="'+esc(sh.uid)+'">✏️ 변경</button></div>';if(sh.used&&sh.paidPrice!=null)h+='<div class="syx-note">중고 매입가 <b>'+won(sh.paidPrice)+'</b> · 감가 기준원가 '+won(sh.cost||0)+'</div>';var sale=saleQuote(s,sh);var sc=scrapQuote(s,sh);var rq=retrofitQuote(s,sh);h+='<div class="syx-d-t">🔧 대폐선·리트로핏 · ♻️ 해체 매각</div>';h+='<div class="syx-spec2">'+cell('중고 매각 실현',won(sale.proceeds),'')+cell('해체 스크랩가',won(sc.proceeds),'hi')+cell('대폐선 비용',won(rq.cost),'hi')+cell('대폐선 후','선령 절반 · 내구 100%','good')+'</div>';h+='<div class="syx-note">'+esc(sc.note)+(rq.block?' · '+esc(rq.block):(p.cash<rq.cost?' · 대폐선 자금 부족':''))+'</div>';h+='<div class="syx-btns2">'+btn('syRetrofit','대폐선 리트로핏',won(rq.cost)+' · 45일',sh.uid,null,!!rq.block||p.cash<rq.cost)+btn('syScrap','해체 매각',won(sc.proceeds),sh.uid,null,sh.status==='building')+'</div>';h+='<div class="syx-d-t">🔄 보상판매(트레이드인)</div>';h+='<div class="syx-btns1">'+btn('syUi',(sy.ui.trade===sh.uid)?'✓ 보상판매 대상 선택됨 (해제)':'보상판매 대상으로 선택','신조 발주 시 평가 '+won(sale.proceeds)+' 차감','trade',sh.uid,sh.status==='building')+'</div>';var def0=classById(sh.type)||{};var cands=usedListings(s).filter(function(L1){return L1.family===(def0.family||'')&&sh.status!=='building';});h+='<div class="syx-d-t">♻️ 동급 중고 교체 후보 ('+cands.length+'척)</div>';if(!cands.length)h+='<div class="syx-note">이번 달 동급(같은 선종군) 중고 매물이 없습니다.</div>';cands.forEach(function(L1){var credit=Math.max(0,Math.min(L1.price,sale.proceeds));var pay=Math.max(0,L1.price-credit);h+='<div class="syx-swap"><div class="syx-swap-l"><b>'+esc(L1.def.name)+'</b> · 선령 '+Math.floor(L1.ageMo/12)+'년 · 내구 '+Math.round(L1.cond)+'%'+'<div class="syx-note">'+won(L1.price)+' − 구선 평가 '+won(credit)+' = 차액 <b>'+won(pay)+'</b> · 잔액 환급 없음</div></div>'+btn('syReplace','교체','차액 '+won(pay),sh.uid,L1.id,p.cash<pay)+'</div>';});h+='</div>';return h;}
var SY_KINDS={syUi:actUi,syOrder:actOrder,syPay:actPay,syCancel:actCancel,syBuyUsed:actBuyUsed,syInspect:actInspect,syReplace:actReplace,syRetrofit:actRetrofit,syScrap:actScrap,syInsBuy:actInsBuy,syInsCancel:actInsCancel};function shipyardAct(kind,arg,arg2){var fn=SY_KINDS[kind];if(!fn)return null;var s=sim.state;if(!s||!s.player)return fail('게임 상태를 불러올 수 없습니다');var p=s.player;if(p.prisonUntil>s.clock)return fail('수감 중에는 해운·조선 활동을 할 수 없습니다');try{coverage(s);}catch(eC){}
try{if(root.RW_APP&&typeof root.RW_APP.canAccessSeaShipping==='function'&&!root.RW_APP.canAccessSeaShipping(s))return fail('해운·선박 관리 권한이 없습니다');}catch(eG){}
try{return fn(s,arg,arg2);}catch(err){return fail('조선소 처리 중 오류: '+String(err&&err.message||err).slice(0,80));}}
try{if(sim.actions&&typeof sim.actions.seaAct==='function'&&!sim.actions.seaAct._shipyardB81){var origSea=sim.actions.seaAct;var wrappedSea=function(kind,arg,arg2){var r=shipyardAct(kind,arg,arg2);if(r)return r;return origSea(kind,arg,arg2);};wrappedSea._shipyardB81=true;wrappedSea._orig=origSea;sim.actions.seaAct=wrappedSea;}}catch(eSea){}
try{if(sim.dailyBus&&sim.dailyBus.register){sim.dailyBus.register('shipyard81',40,function(s,d){return sync(s);},'_shipyardB81');}else{var prevElectDaily=sim.electDailyTick;if(typeof prevElectDaily==='function'&&!prevElectDaily._shipyardB81){var electDailyWrapped=function(s,d){try{prevElectDaily(s,d);}catch(e1){}try{sync(s);}catch(e2){}};electDailyWrapped._shipyardB81=true;sim.electDailyTick=electDailyWrapped;}}}catch(eEl){}
var API={version:VERSION,YARDS:YARDS,ensure:ensure,sync:sync,quote:function(s,clsId,yardId){var def=classById(clsId);var y=yardDefById(yardId);return(def&&y)?quoteFor(s,def,y):null;},quotes:function(s,clsId){var def=classById(clsId);if(!def)return[];return yardDefs(s).map(function(y){return quoteFor(s,def,y);});},usedListings:usedListings,contracts:function(s){return ensure(s).contracts.slice();},activeContracts:activeContracts,saleQuote:saleQuote,scrapQuote:scrapQuote,retrofitQuote:retrofitQuote,paymentSplit:paymentSplit,progressOf:progressOf,lateFee:lateFee,reqBlock:reqBlock,html:html,detailHtml:detailHtml,act:shipyardAct};root.RW_SHIPYARD=API;sim.SHIPYARD_B81=API;sim.shipyardB81=API;if(typeof module!=='undefined'&&module.exports)module.exports=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var INT=sim._int||{};var VERSION='COST-MARGIN-B87';var STATE_KEY='bizCostMarginB87';var DAY_MIN=1440;function L(){return INT.L||root.RW_LIFE||{};}
function W(){return INT.W||root.RW_WORLD||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function nz(v,d){if(typeof v==='number'&&isFinite(v))return v;if(typeof v==='string'&&v.trim()!==''&&isFinite(+v))return+v;return d;}
function r2(v){return Math.round((+v||0)*100)/100;}
function r1(v){return Math.round((+v||0)*10)/10;}
function pad2(n){return n<10?'0'+n:''+n;}
function hasOwn(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function zHash(str){try{return sim.zHash32?(sim.zHash32(String(str))>>>0):0;}catch(e){return 0;}}
function rand01(str){return zHash(str)/4294967296;}
function pushFeed(s,text,kind){try{if(sim.pushFeed)sim.pushFeed(s,text,kind);else if(INT.pushFeed)INT.pushFeed(s,text,kind);}catch(e){}}
function ledgerAdd(s,kind,label,amt,allowZero,detail){try{if(sim.ledgerAdd)sim.ledgerAdd(s,kind,label,amt,!!allowZero,detail);else if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,!!allowZero,detail);}catch(e){}}
function dtOf(clock){try{return sim.dt(clock);}catch(e){return{y:1970,m:1,d:1,dayKey:'1970-01-01'};}}
function ymOf(clock){var d=dtOf(clock);return d.y+'-'+pad2(d.m);}
function ok(x){var o={ok:true};if(x){for(var k in x)if(hasOwn(x,k))o[k]=x[k];}return o;}
function fail(msg){return{ok:false,msg:msg};}
function wonBigE135(v){const a=Math.abs(v),sg=v<0?'-':'';const g=Math.round(a/1e16);if(g>=1e4){const h=Math.floor(g/1e4),r=g%1e4;return sg+h.toLocaleString('ko-KR')+'해'+(r?' '+r.toLocaleString('ko-KR')+'경':'')+'원';}const x=a/1e16;return sg+(x>=100?g:Math.round(x*10)/10).toLocaleString('ko-KR')+'경원';}
function fmtWon(v){v=Math.round((+v||0)/((sim.currencyScaleNow)?sim.currencyScaleNow():1));var a=Math.abs(v);if(a>=1e16)return(v<0?'-':'')+wonBigE135(a);if(a>=1e12)return(v/1e12).toFixed(1)+'조원';if(a>=1e8)return(Math.round(v/1e8*10)/10)+'억원';if(a>=1e4)return Math.round(v/1e4).toLocaleString('ko-KR')+'만원';return v.toLocaleString('ko-KR')+'원';}
function priceIdx(s){try{return(sim.priceIndexOf?sim.priceIndexOf(s):1)||1;}catch(e){return 1;}}
function macroCost(s){try{return(sim.macroCostMult?sim.macroCostMult(s):1)||1;}catch(e){return 1;}}
function priceOf(s,v){try{return sim.priceOf?sim.priceOf(s,v):v;}catch(e){return v;}}
function bizByUid(s,uid){var p=s&&s.player;if(!p||!Array.isArray(p.businesses))return null;for(var i=0;i<p.businesses.length;i++){var b=p.businesses[i];if(b&&b.uid===uid)return b;}
return null;}
var UNLOCK_STAT=60;var DEG_MAJORS={business:1,economics:1,accounting:1,finance:1,intl_trade:1};var DEG_NAMES={business:'경영학',economics:'경제학',accounting:'회계·세무학',finance:'금융·보험학',intl_trade:'통상·무역학'};var UNLOCK_CERTS=['cpa_lic','tax_acc','mgmt_lic','cfa'];var CERT_NAMES={cpa_lic:'공인회계사',tax_acc:'세무사',mgmt_lic:'경영지도사',cfa:'CFA'};var PRICE_PCT=[0,0.03,0.05];var ELAST={food:0.7,retail:0.9,edu:0.5,service:0.6,estate:0.7,tech:0.8,factory:0.7,media:0.7,ent:0.8,lab:0.5,finance_bank:0.7,finance_sec:0.8,finance_am:0.7,finance_ins:0.7,finance_cap:0.7,finance_loan_dark:0.6,mp_day:0.8,mp_dispatch:0.7,mp_service:0.7,mp_head:0.6,mp_foreign:0.8,mp_dark:0.7,reit:0.6,bunsang:0.9,phone:0.8,telecom:0.6,rail:0.6,bus:0.6,taxi:0.8,sea:0.6,energy:0.5,ecom:0.9,interior:0.7,tour:0.7,farm:0.5,train:0.6,auto:0.8,design:0.6,supervision:0.6,si:0.6,construction:0.6,airline:0.7,security:0.6,pmc:0.6,night_lounge:0.8,night_hunt:0.8,night_club:0.9,night_noraebang:0.8,night_danran:0.8,night_gayao:0.9,night_vip:0.8};var RENEG_STEP=0.03,RENEG_MAX=2;var EFF_STEP=0.04,EFF_MAX=2;var MKT_STEP=0.15,MKT_MAX=1;var DELTA_CAP=0.08;var CD_DAYS={price:30,reneg:30,eff:60,mkt:45};var CD_KEY={price:'priceAt',reneg:'renegAt',eff:'effAt',mkt:'mktAt'};var RENEG_FEE=500000;var EFF_FEE=2000000;var DEP_MONTHS=60;function newRec(){return{last:null,cumMkt:0,lastApplyYm:'',adj:{price:0,reneg:0,eff:0,mkt:0,priceAt:0,renegAt:0,effAt:0,mktAt:0}};}
function stateOf(s){var st=s&&s[STATE_KEY];if(!st||typeof st!=='object')st=s[STATE_KEY]={v:1,biz:{}};if(st.v!==1)st.v=1;if(!st.biz||typeof st.biz!=='object')st.biz={};return st;}
function recOf(s,uid){var st=stateOf(s);var r=st.biz[uid];if(!r||typeof r!=='object')r=st.biz[uid]=newRec();if(!r.adj||typeof r.adj!=='object')r.adj=newRec().adj;['price','reneg','eff','mkt'].forEach(function(k){if(!(r.adj[k]>=0))r.adj[k]=0;});['priceAt','renegAt','effAt','mktAt'].forEach(function(k){if(!(r.adj[k]>=0))r.adj[k]=0;});if(!(r.cumMkt>=0))r.cumMkt=0;if(typeof r.lastApplyYm!=='string')r.lastApplyYm='';return r;}
function ensure(s){return stateOf(s);}
function unlockInfo(s){var p=s&&s.player;var conds=[];if(!p)return{unlocked:false,conds:[],hitCount:0};var stat=nz(p.stats&&p.stats.business,0);conds.push({key:'stat',ok:stat>=UNLOCK_STAT,name:'경영·비즈니스 감각',need:'경영 스탯 '+UNLOCK_STAT+'+',cur:'경영 스탯 '+Math.round(stat)+' / '+UNLOCK_STAT});var degs=(p.edu&&Array.isArray(p.edu.degrees))?p.edu.degrees:[];var degHit=null;for(var i=0;i<degs.length;i++){var d=degs[i];if(d&&DEG_MAJORS[d.majorId]){degHit=(DEG_NAMES[d.majorId]||d.majorName||d.majorId);break;}}
var mba=false;try{var rr=p.selfdev&&p.selfdev.routines&&p.selfdev.routines.mbaAmp;mba=!!(rr&&(rr.status==='done'||nz(rr.totalSessions,0)>=12));}catch(eMba){}
conds.push({key:'degree',ok:!!degHit||mba,name:'경영·경제·회계·MBA 학위',need:'경영·경제·회계·금융·무역 학과 졸업 또는 MBA·AMP 수료',cur:degHit?(degHit+' 학위 보유'):(mba?'MBA·AMP 수료':'해당 학위 없음')});var certHit=null;for(var ci=0;ci<UNLOCK_CERTS.length;ci++){var cid=UNLOCK_CERTS[ci];if(p.certs&&p.certs[cid]){certHit=CERT_NAMES[cid]||cid;break;}}
conds.push({key:'cert',ok:!!certHit,name:'회계·세무·경영 자격증',need:'CPA · 세무사 · 경영지도사 · CFA',cur:certHit?(certHit+' 보유'):'보유 자격증 없음'});var jobOk=!!(p.job&&(((p.job.id==='office'&&p.job.corpSize==='large'&&nz(p.job.rankIdx,0)>=6))||p.job.ownerCeo));var ctrlOk=false;try{var sk=s.stocks?Object.keys(s.stocks):[];for(var ki=0;ki<sk.length;ki++){var mm=s.stocks[sk[ki]];if(mm&&mm.controlledBy==='me'){ctrlOk=true;break;}}}catch(eSt){}
var listedOk=(p.businesses||[]).some(function(b){return!!(b&&b.listed);});var careerCur=jobOk?(p.job&&p.job.ownerCeo?'대표이사 재직':'대기업 임원 재직'):(listedOk?'상장사 대표(IPO)':(ctrlOk?'상장사 경영권 보유':'임원·대표 경력 없음'));conds.push({key:'career',ok:jobOk||ctrlOk||listedOk,name:'대기업 임원·대표 · 상장사 경영진',need:'대기업 임원 · 대표이사 · 상장사 경영권',cur:careerCur});var subHit=null;(p.subordinates||[]).forEach(function(sb){if(!subHit&&sb&&sb.type==='econ')subHit=(sb.name||'경제형 심복')+' Lv.'+(sb.level||1);});var secHit=!!(p.secOffice&&p.secOffice.chief);conds.push({key:'cfo',ok:!!subHit||secHit,name:'재무담당 심복(CFO) 고용',need:'경제형 심복 또는 그룹 비서실장',cur:subHit?('심복 '+subHit):(secHit?'그룹 비서실장 재직':'재무담당 심복 없음')});var hitCount=0;conds.forEach(function(c){if(c.ok)hitCount++;});return{unlocked:hitCount>0,conds:conds,hitCount:hitCount};}
function elastOf(bt,ops){var k=ops&&ops.kind;return(ELAST[k]==null)?0.65:ELAST[k];}
function opsOf(b){try{return sim.ensureBizOps?sim.ensureBizOps(b):(b.ops||(b.ops={}));}catch(e){return b.ops||{};}}
function kindOf(b,bt){try{return opsOf(b).kind||(sim.bizKind?sim.bizKind(b.typeId):'');}catch(e){return'';}}
function premiseOf(s,b){try{var arr=(s.player&&s.player.premises)||[];for(var i=0;i<arr.length;i++){if(arr[i]&&arr[i].uid===b.premise&&!arr[i].endedAt)return arr[i];}}catch(e){}
return null;}
var UTIL_RATE={'외식':0.028,'유통':0.014,'교육':0.014,'체육':0.02,'의료':0.016,'법률':0.01,'전문직':0.01,'서비스':0.014,'숙박':0.03,'관광':0.022,'인테리어':0.015,'제조':0.03,'산업':0.025,'미디어·엔터':0.012,'금융':0.005,'보험':0.005,'맨파워':0.01,'건설':0.012,'항공':0.02,'해양·해운':0.03,'해양·에너지':0.03,'해양·수산':0.025,'에너지':0.04,'운송':0.03,'교통':0.025,'분양·통신':0.015,'보안':0.012,'스포츠':0.02};var LOGI_RATE={'유통':0.022,'외식':0.008,'제조':0.018,'산업':0.018,'인테리어':0.02,'건설':0.015,'미디어·엔터':0.006,'해양·해운':0.02,'해양·수산':0.015,'에너지':0.02,'운송':0.025,'교통':0.015,'항공':0.02,'숙박':0.008,'관광':0.01,'의료':0.008,'교육':0.005,'서비스':0.006,'법률':0.003,'전문직':0.003};function kindOfType(bt){try{return(bt&&sim.bizKind)?(sim.bizKind(bt.id)||''):'';}catch(e){return'';}}
function utilRateOf(bt){var k=kindOfType(bt);if(/^finance_/.test(k))return 0.004;if(k.indexOf('night_')===0)return 0.022;var cat=(bt&&bt.cat)||'';if(UTIL_RATE[cat]!=null)return UTIL_RATE[cat];if(k==='factory')return 0.03;if(k==='retail')return 0.014;if(k==='food')return 0.028;return 0.012;}
function logiRateOf(bt){var k=kindOfType(bt);if(/^finance_/.test(k))return 0.001;if(k.indexOf('night_')===0)return 0.006;var cat=(bt&&bt.cat)||'';if(LOGI_RATE[cat]!=null)return LOGI_RATE[cat];if(k==='retail')return 0.022;if(k==='factory')return 0.018;if(k==='ecom')return 0.03;return 0.006;}
function utilityOf(s,b,bt,rev){var pi=priceIdx(s),mc=macroCost(s);var pr=premiseOf(s,b);if(pr&&nz(pr.areaPyeong,0)>0){var amt=Math.round(pr.areaPyeong*12000*pi*mc);return{amt:Math.max(0,amt),src:'상가 '+Math.round(pr.areaPyeong)+'평 × 평당 1.2만원 · 물가연동 (추정)',est:true};}
if(!(rev>0))return{amt:0,src:'매출·면적 데이터 없음',est:true};var r=utilRateOf(bt);return{amt:Math.max(30000,Math.round(rev*r*mc)),src:'업종 원단위 '+(r*100).toFixed(1)+'% × 물가연동 (추정)',est:true};}
function logisticsOf(s,b,bt,rev){var mc=macroCost(s);var r=logiRateOf(bt);var base=rev>0?Math.round(rev*r*mc):0;var extra=0;try{var EX=sim.exportTradeB86;if(EX&&typeof EX.listContracts==='function'){var list=EX.listContracts(s,b.uid)||[];for(var i=0;i<list.length;i++){var c=list[i];if(!c||!c.costs)continue;if(nz(c.startedAt,0)>=(s.clock||0)-30*DAY_MIN)extra+=nz(c.costs.freight,0)+nz(c.costs.inland,0);}}}catch(eEx){}
return{amt:Math.max(0,base+Math.round(extra)),src:'업종 운송 원단위 '+(r*100).toFixed(1)+'% × 물가연동 (추정)'+(extra>0?' + 수출 운임·내륙운송 실적('+fmtWon(extra)+')':''),est:true,expExtra:Math.round(extra)};}
function qualityBase(kind){return kind==='edu'?12000000:kind==='food'?6000000:kind==='retail'?8000000:kind==='service'?15000000:kind==='estate'?8000000:0;}
function depreciationOf(s,b,bt){var ops=opsOf(b);var invested=0,parts=[];var pr=premiseOf(s,b);if(pr&&pr.interior&&nz(pr.interior.spent,0)>0){invested+=pr.interior.spent;parts.push('인테리어 '+fmtWon(pr.interior.spent));}
var rm=nz(ops.remodel,0);if(rm>0){var v=0;for(var i=1;i<=rm;i++)v+=15000000*i;v=Math.round(priceOf(s,v));invested+=v;parts.push('리모델링 '+rm+'단');}
var q=nz(ops.quality,0),qb=qualityBase(ops.kind);if(q>0&&qb>0){var vq=0;for(var j=1;j<=q;j++)vq+=qb*j;vq=Math.round(priceOf(s,vq));invested+=vq;parts.push('품질·메뉴 투자 '+q+'단');}
var rn=nz(ops.rnd,0);if(rn>0){var vr=0;for(var k=1;k<=rn;k++)vr+=25000000*k;vr=Math.round(priceOf(s,vr));invested+=vr;parts.push('R&D '+rn+'단');}
var monthly=Math.round(invested/DEP_MONTHS);return{amt:monthly,invested:invested,src:parts.length?('투자자산 '+fmtWon(invested)+' ÷ '+DEP_MONTHS+'개월 ('+parts.join(' · ')+')'):'감가상각 대상 자산 없음',est:true};}
function interestOf(s,b){var amt=0,n=0,detail=[];try{var B=(sim.bondB78&&sim.bondB78.ensure)?sim.bondB78.ensure(s):(s.fin&&s.fin.b78);if(B&&Array.isArray(B.issued)){B.issued.forEach(function(x){if(!x||x.status!=='active'||x.kind!=='corp'||String(x.targetId)!==String(b.uid))return;var out=Math.max(0,nz(x.outstanding,0));var m=Math.round(out*nz(x.coupon,0)/100/12);if(m>0){amt+=m;n++;detail.push(fmtWon(out)+' × '+r2(x.coupon)+'% ÷ 12');}});}}catch(eBd){}
return{amt:amt,n:n,src:n?('78배치 회사채 쿠폰 '+n+'건 · '+detail.slice(0,2).join(' · ')):'발행 회사채 없음',est:false};}
function mktCostCum(s,uid){var amt=0;try{var st=s.bizMktB79;if(st&&Array.isArray(st.camps)){for(var i=0;i<st.camps.length;i++){var c=st.camps[i];if(!c||c.bizUid!==uid)continue;var budget=nz(c.budget,0);amt+=nz(c.spent,0)+nz(c.fee,0)*(budget>0?Math.min(1,nz(c.spent,0)/budget):0);}}}catch(eMk){}
return Math.round(amt);}
function renegChance(s,b){var score=500;try{if(sim.bondB78&&sim.bondB78.bizCreditRating){var cr=sim.bondB78.bizCreditRating(s,b.uid);if(cr&&typeof cr.score==='number')score=cr.score;}}catch(eCr){}
var st=nz(s.player&&s.player.stats&&s.player.stats.business,0);return clamp(0.35+(score/1000)*0.35+st/500,0.3,0.9);}
function makeSnap(s,b,rec,ym){var rev=Math.round(nz(b.lastRev,0)),net=Math.round(nz(b.lastProfit,0)),tax=Math.round(nz(b.lastTax,0));var raw=Math.round(nz(b.lastRawCost,0)),cogs=Math.round(nz(b.lastCogs,0)),rent=Math.round(nz(b.lastRent,0)),ins=Math.round(nz(b.lastEmployerIns,0));var lf=!!b.listedFinance;var salaryRaw=lf?0:(rev-tax-ins-raw-cogs-rent-net);var salary=salaryRaw>1000?salaryRaw:0;var cum=mktCostCum(s,b.uid);var mkt=Math.max(0,cum-nz(rec.cumMkt,0));rec.cumMkt=cum;return{ym:ym,at:s.clock||0,rev:rev,net:net,tax:tax,raw:raw,cogs:cogs,rent:rent,ins:ins,salary:salary,mkt:mkt,cumMkt:cum,adjDelta:0,lf:lf?1:0};}
function liveSnap(s,b,rec){if(!(nz(b.lastRev,0)>0))return null;var tmp={cumMkt:rec&&rec.cumMkt?rec.cumMkt:mktCostCum(s,b.uid)};var sn=makeSnap(s,b,tmp,ymOf(s.clock||0));sn.live=1;return sn;}
function calcLines(s,b,bt,snap,adj){var ops=opsOf(b);var e=elastOf(bt,ops);var pLv=clamp(Math.round(nz(adj.price,0)),0,2);var pPct=PRICE_PCT[pLv]||0;var fv=1-e*pPct;var fr=(1+pPct)*fv;var renegLv=clamp(Math.round(nz(adj.reneg,0)),0,RENEG_MAX);var effLv=clamp(Math.round(nz(adj.eff,0)),0,EFF_MAX);var mktLv=clamp(Math.round(nz(adj.mkt,0)),0,MKT_MAX);var rev=Math.max(0,nz(snap.rev,0));var revEff=Math.round(rev*fr);var raw=Math.max(0,nz(snap.raw,0)),cogsBase=Math.max(0,nz(snap.cogs,0));var cogsEff=Math.round(raw+cogsBase*fv*(1-renegLv*RENEG_STEP));var laborBase=Math.max(0,nz(snap.salary,0)+nz(snap.ins,0));var laborEff=Math.round(laborBase*(1-effLv*EFF_STEP));var rent=Math.max(0,nz(snap.rent,0));var mktBase=Math.max(0,nz(snap.mkt,0));var mktEff=Math.round(mktBase*(1-mktLv*MKT_STEP));var u=utilityOf(s,b,bt,rev),lg=logisticsOf(s,b,bt,rev),dp=depreciationOf(s,b,bt),it=interestOf(s,b);var util=Math.max(0,u.amt),logi=Math.max(0,lg.amt),dep=Math.max(0,dp.amt),interest=Math.max(0,it.amt);var tax=Math.max(0,nz(snap.tax,0));var uVar=Math.round(util*0.6),uFix=util-uVar;var varTotal=cogsEff+logi+mktEff+uVar;var fixTotal=laborEff+rent+dep+interest+uFix;var total8=cogsEff+laborEff+rent+util+logi+mktEff+interest+dep;var opex=total8-interest;var ebit=revEff-opex;var ebitda=ebit+dep;var net=ebit-interest-tax;return{e:e,pLv:pLv,pPct:pPct,fv:fv,fr:fr,renegLv:renegLv,effLv:effLv,mktLv:mktLv,rev:rev,revEff:revEff,cogs:cogsEff,cogsBase:cogsBase,raw:raw,labor:laborEff,laborBase:laborBase,rent:rent,util:util,logi:logi,mkt:mktEff,mktBase:mktBase,interest:interest,dep:dep,tax:tax,uVar:uVar,uFix:uFix,varTotal:varTotal,fixTotal:fixTotal,total8:total8,opex:opex,ebit:ebit,ebitda:ebitda,net:net,uSrc:u.src,lgSrc:lg.src,dpSrc:dp.src,dpInvested:dp.invested,itSrc:it.src,itN:it.n};}
function linkedStockOf(s,b){try{if(b.listed&&s.stocks&&s.stocks[b.listed])return b.listed;if(b.listedFinance&&b.listedFinance.stockId&&s.stocks&&s.stocks[b.listedFinance.stockId])return b.listedFinance.stockId;var cs=s.customStocks||[];for(var i=0;i<cs.length;i++){if(cs[i]&&cs[i].bizUid===b.uid)return cs[i].id||null;}}catch(eLs){}
return null;}
function analyze(s,b,bt,adjOverride){if(!b||!bt)return null;var rec=recOf(s,b.uid);var snap=rec.last||liveSnap(s,b,rec);if(!snap)return null;var adj=adjOverride||rec.adj;var cl=calcLines(s,b,bt,snap,adj);var rev=cl.revEff;var gpm=rev>0?(rev-cl.cogs)/rev:null;var opm=rev>0?cl.ebit/rev:null;var npm=rev>0?cl.net/rev:null;var ebitdaMargin=rev>0?cl.ebitda/rev:null;var cmRatio=rev>0?(rev-cl.varTotal)/rev:null;var bep=(cmRatio!=null&&cmRatio>0.01)?Math.round(cl.fixTotal/cmRatio):null;var mos=(bep!=null&&rev>0)?(rev-bep)/rev:null;var items=[{key:'cogs',name:'원재료비',amt:cl.cogs,cls:'var',tag:'변동',src:'월 정산 실적'+(cl.renegLv?' · 재협상 −'+(cl.renegLv*3)+'%':'')+(cl.pPct?' · 판매량 −'+(Math.round((1-cl.fv)*1000)/10)+'%':'')},{key:'labor',name:'노무비',amt:cl.labor,cls:'fix',tag:'고정',src:'급여·사업주 4대보험 정산 실적'+(cl.effLv?' · 효율화 −'+(cl.effLv*4)+'%':'')},{key:'rent',name:'임차료',amt:cl.rent,cls:'fix',tag:'고정',src:'임대료·관리비 정산 실적'},{key:'util',name:'유틸리티·에너지',amt:cl.util,cls:'mix',tag:'준변동',src:cl.uSrc},{key:'logi',name:'물류·운임',amt:cl.logi,cls:'var',tag:'변동',src:cl.lgSrc},{key:'mkt',name:'광고·마케팅',amt:cl.mkt,cls:'var',tag:'변동',src:'79배치 실제 집행'+(cl.mktLv?' · 효율점검 −15%':'')+(cl.mktBase>0?' ('+fmtWon(cl.mktBase)+')':' — 집행 이력 없음')},{key:'interest',name:'금융비용·이자',amt:cl.interest,cls:'fix',tag:'고정',src:cl.itSrc},{key:'dep',name:'감가상각비',amt:cl.dep,cls:'fix',tag:'고정',src:cl.dpSrc}];var stockId=linkedStockOf(s,b);var fin=null;if(stockId&&sim.financialsOf){try{fin=sim.financialsOf(s,stockId);}catch(eFin){fin=null;}}
var invest;if(fin){invest={listed:true,stockId:stockId,eps:fin.epsKrw,bps:fin.bpsKrw,roe:fin.roePct,ebitda:fin.ebitda,ebitdaMargin:fin.ebitdaMarginPct,evEbitda:fin.evEbitda,ev:fin.ev,per:fin.per,pbr:fin.pbr,price:fin.priceLocal,shares:fin.shares,mcap:fin.mcapKrw,src:'상장사 재무제표 (financialsOf 실측)'};}else{var tierCostMult=1;try{if(sim.bizTierDef)tierCostMult=nz(sim.bizTierDef(bt,b.tier==null?1:b.tier).costMult,1);}catch(eTd){tierCostMult=1;}
var baseInv=Math.round((sim.bizCost?sim.bizCost(s,bt):0)*tierCostMult);var equity=Math.max(1,baseInv+Math.max(0,nz(b.totalProfit,0)));var roeU=(cl.net*12)/equity*100;invest={listed:false,ocf:cl.net+cl.dep,roe:roeU,dep:cl.dep,ebitda:cl.ebitda,ebitdaMargin:ebitdaMargin==null?null:ebitdaMargin*100,equity:equity,baseInv:baseInv,src:'비상장 — 영업현금흐름·자기자본이익률·감가상각 (상장사 EPS·BPS·EV/EBITDA는 IPO 후)'};}
var adjDelta=nz(snap.adjDelta,0);var extras=cl.util+cl.logi+cl.mkt+cl.dep+cl.interest;return{ok:true,uid:b.uid,ym:snap.ym,at:snap.at,live:!!snap.live,rev:cl.rev,revEff:cl.revEff,cogs:cl.cogs,labor:cl.labor,laborBase:cl.laborBase,rent:cl.rent,util:cl.util,logi:cl.logi,mkt:cl.mkt,mktBase:cl.mktBase,interest:cl.interest,dep:cl.dep,tax:cl.tax,opex:cl.opex,ebit:cl.ebit,ebitda:cl.ebitda,net:cl.net,total8:cl.total8,varTotal:cl.varTotal,fixTotal:cl.fixTotal,uVar:cl.uVar,uFix:cl.uFix,gpm:gpm,opm:opm,npm:npm,ebitdaMargin:ebitdaMargin,cmRatio:cmRatio,bep:bep,mos:mos,items:items,invest:invest,adj:{price:cl.pLv,reneg:cl.renegLv,eff:cl.effLv,mkt:cl.mktLv,pPct:cl.pPct,e:cl.e},bridge:{engineNet:nz(snap.net,0),adjDelta:adjDelta,extras:extras,mgmtNet:cl.net},listed:!!fin};}
function computeAdjDelta(s,b,bt,snap,adj){var cl=calcLines(s,b,bt,snap,adj);var baseRev=Math.max(0,nz(snap.rev,0));var dRev=cl.revEff-baseRev;var dCogs=cl.cogs-(cl.raw+cl.cogsBase);var dLabor=cl.labor-cl.laborBase;var dMkt=cl.mkt-cl.mktBase;var delta=Math.round(dRev-dCogs-dLabor-dMkt);var cap=Math.round(baseRev*DELTA_CAP);if(delta>cap)delta=cap;if(delta<0)delta=0;var detail=[];if(dRev)detail.push({k:'사업',t:'단가 인상 매출 효과 (+'+Math.round(cl.pPct*100)+'% · 수요 탄력 '+cl.e+' 반영)',a:dRev});if(dCogs<0)detail.push({k:'사업',t:'원재료비 절감'+(cl.renegLv?' (재협상 −'+(cl.renegLv*3)+'%)':'')+(cl.pPct?' · 판매량 감소분':''),a:-dCogs});if(dLabor<0)detail.push({k:'사업',t:'인력·공정 효율화 절감 (−'+(cl.effLv*4)+'%)',a:-dLabor});if(dMkt<0)detail.push({k:'사업',t:'광고·마케팅 효율 점검 절감 (−15%)',a:-dMkt});return{delta:delta,dRev:dRev,dCogs:dCogs,dLabor:dLabor,dMkt:dMkt,cap:cap,detail:detail,cl:cl};}
function applyMonthlyAdj(s,b,rec,ym){if(!rec||!rec.last)return;if(rec.lastApplyYm===ym)return;rec.lastApplyYm=ym;var adj=rec.adj||{};if(!(adj.price||adj.reneg||adj.eff||adj.mkt))return;var bt=(L().BIZ_MAP||{})[b.typeId];if(!bt)return;var d=computeAdjDelta(s,b,bt,rec.last,adj);if(!(d.delta>0))return;var p=s.player;p.cash=Math.round(nz(p.cash,0)+d.delta);try{p.lifetime.earned=Math.round(nz(p.lifetime.earned,0)+d.delta);}catch(eLt){}
b.lastProfit=Math.round(nz(b.lastProfit,0)+d.delta);b.totalProfit=Math.round(nz(b.totalProfit,0)+d.delta);rec.last.adjDelta=d.delta;ledgerAdd(s,'사업','원가·마진 개선 효과 — '+b.name,d.delta,false,d.detail);pushFeed(s,'📊 '+b.name+' 원가·마진 개선 정산 +'+fmtWon(d.delta)+' (단가·원가·효율 조정 반영)','good');}
function captureAll(s,dd){var ym=ymOf(s.clock||0);var list=(s.player&&s.player.businesses)||[];for(var i=0;i<list.length;i++){var b=list[i];if(!b||!b.uid||b.seized)continue;var rec=recOf(s,b.uid);if(rec.last&&rec.last.ym===ym)continue;rec.last=makeSnap(s,b,rec,ym);try{applyMonthlyAdj(s,b,rec,ym);}catch(eAp){}}}
function dailyTick(s,d){if(!s||!s.player)return;var dd=d||dtOf(s.clock||0);if(dd&&dd.d===5){try{captureAll(s,dd);}catch(eCap){}}}
function kindKeyOf(kind){return kind==='b87Price'?'price':kind==='b87Reneg'?'reneg':kind==='b87Eff'?'eff':kind==='b87Mkt'?'mkt':'';}
function slimOf(a){return{gpm:a.gpm,opm:a.opm,npm:a.npm,bep:a.bep,mos:a.mos,net:a.net,ebit:a.ebit,ebitda:a.ebitda,revEff:a.revEff};}
function previewAction(s,b,bt,kind,val){if(!b||!bt)return fail('사업체 정보를 찾을 수 없습니다');var kk=kindKeyOf(kind);if(!kk)return fail('알 수 없는 액션입니다');var rec=recOf(s,b.uid);var adj=rec.adj;var now=s.clock||0;var base=analyze(s,b,bt);if(!base)return fail('정산 데이터가 없습니다 — 월 정산(매월 5일) 후 집계됩니다');var next={price:adj.price,reneg:adj.reneg,eff:adj.eff,mkt:adj.mkt};var allowed=true,reason='',prob=null,fee=0;var cdLeft=Math.max(0,Math.ceil((nz(adj[CD_KEY[kk]],0)+CD_DAYS[kk]*DAY_MIN-now)/DAY_MIN));if(cdLeft>0){allowed=false;reason='쿨다운 '+cdLeft+'일';}
if(kk==='price'){var lv=clamp(Math.round(+val||1),1,2);if(lv<=adj.price){allowed=false;reason=(adj.price>=2)?'최대 단계 (+5%)':'이미 적용된 단계';}
if(lv>adj.price)next.price=lv;}else if(kk==='reneg'){if(adj.reneg>=RENEG_MAX){allowed=false;reason='최대 단계 (누적 −'+(RENEG_MAX*3)+'%)';}
next.reneg=Math.min(RENEG_MAX,adj.reneg+1);prob=renegChance(s,b);fee=Math.round(priceOf(s,RENEG_FEE));if(allowed&&nz(s.player.cash,0)<fee){allowed=false;reason='현금 부족 (수수료 '+fmtWon(fee)+')';}}else if(kk==='eff'){if(adj.eff>=EFF_MAX){allowed=false;reason='최대 단계 (누적 −'+(EFF_MAX*4)+'%)';}
next.eff=Math.min(EFF_MAX,adj.eff+1);fee=Math.round(priceOf(s,EFF_FEE));if(allowed&&!(base.laborBase>0)){allowed=false;reason='노무비 없음 — 직원·대리대표 고용 후 적용 가능';}
else if(allowed&&nz(s.player.cash,0)<fee){allowed=false;reason='현금 부족 (컨설팅비 '+fmtWon(fee)+')';}}else if(kk==='mkt'){if(adj.mkt>=MKT_MAX){allowed=false;reason='이미 점검 완료';}
next.mkt=Math.min(MKT_MAX,adj.mkt+1);if(!sim.bizMktB79){allowed=false;reason='광고·마케팅(79배치) 모듈 없음';}
else if(!(base.mktBase>0)){allowed=false;reason='최근 월 광고 집행 실적 없음 — 79배치 광고 캠페인 먼저 집행';}}
var after=analyze(s,b,bt,next);return ok({kind:kind,kindKey:kk,allowed:allowed,reason:reason,cdLeftDays:cdLeft,prob:prob,fee:fee,nextLv:next[kk],curLv:adj[kk],before:slimOf(base),after:slimOf(after),deltaNet:Math.round(after.net-base.net)});}
function act(s,kind,uid,arg){var p=s&&s.player;if(!p)return fail('게임 상태를 불러올 수 없습니다');var ui=unlockInfo(s);if(!ui.unlocked)return fail('🔒 심화 원가·마진 분석 미해금 — 해금 조건 5가지 중 1개를 충족하세요');var b=bizByUid(s,uid);if(!b)return fail('사업체를 찾을 수 없습니다');if(b.seized)return fail('폐쇄·압류된 사업체는 처리할 수 없습니다');var bt=(L().BIZ_MAP||{})[b.typeId];if(!bt)return fail('업종 정보를 찾을 수 없습니다');var pv=previewAction(s,b,bt,kind,arg);if(!pv.ok)return fail(pv.msg||'처리할 수 없습니다');if(!pv.allowed)return fail(pv.reason||'지금은 처리할 수 없습니다');var rec=recOf(s,b.uid);var adj=rec.adj;var now=s.clock||0;var kk=pv.kindKey;if(kk==='reneg'||kk==='eff'){var fee=Math.round(pv.fee||0);if(fee>0){if(nz(p.cash,0)<fee)return fail('현금 부족 (필요 '+fmtWon(fee)+')');p.cash=Math.round(nz(p.cash,0)-fee);try{p.lifetime.spent=Math.round(nz(p.lifetime.spent,0)+fee);}catch(eSp){}
ledgerAdd(s,'사업',(kk==='reneg'?'원재료 재협상 대행 수수료 — ':'인력·공정 효율화 컨설팅비 — ')+b.name,-fee,false,[{k:'사업',t:(kk==='reneg'?'거래처 단가 협상 대행 수수료 (컨설팅사 지급)':'공정·인력 효율화 컨설팅·교육비 (컨설팅사 지급)'),a:-fee}]);}}
adj[CD_KEY[kk]]=now;if(kk==='reneg'){var prob=(pv.prob==null)?renegChance(s,b):pv.prob;var roll=rand01(b.uid+'|reneg|'+(adj.reneg+1)+'|'+Math.floor(now/DAY_MIN));if(roll<prob){adj.reneg=Math.min(RENEG_MAX,adj.reneg+1);pushFeed(s,'📊 '+b.name+' 원재료 재협상 성공 — 매입원가 −3% (누적 −'+(adj.reneg*3)+'%)','good');return ok({success:true,lv:adj.reneg,prob:prob,msg:'✅ 원재료 재협상 성공 — 매입원가 −3% (누적 −'+(adj.reneg*3)+'%) · 다음 정산(5일)부터 반영'});}
pushFeed(s,'📊 '+b.name+' 원재료 재협상 실패 — 거래처 거부 (성공확률 '+Math.round(prob*100)+'%)','warn');return ok({success:false,prob:prob,lv:adj.reneg,msg:'❌ 재협상 실패 — 거래처가 납품 단가 인하를 거부했습니다 (성공확률 '+Math.round(prob*100)+'%) · 쿨다운 '+CD_DAYS.reneg+'일'});}
if(kk==='price'){adj.price=Math.max(adj.price,clamp(Math.round(+arg||1),1,2));var el=elastOf(bt,opsOf(b));pushFeed(s,'📊 '+b.name+' 단가 인상 — +'+Math.round(PRICE_PCT[adj.price]*100)+'% (수요 탄력 '+el+') · 다음 정산부터 반영','info');return ok({lv:adj.price,msg:'📈 단가 +'+Math.round(PRICE_PCT[adj.price]*100)+'% 적용 — 판매량 −'+(Math.round(el*PRICE_PCT[adj.price]*1000)/10)+'% (탄력성 '+el+') · 다음 정산(5일)부터 반영'});}
if(kk==='eff'){adj.eff=Math.min(EFF_MAX,adj.eff+1);pushFeed(s,'📊 '+b.name+' 인력·공정 효율화 — 인건비 −4% (누적 −'+(adj.eff*4)+'%)','good');return ok({lv:adj.eff,msg:'⚙️ 인력·공정 효율화 적용 — 인건비 −4% (누적 −'+(adj.eff*4)+'%) · 다음 정산(5일)부터 반영'});}
if(kk==='mkt'){adj.mkt=1;pushFeed(s,'📊 '+b.name+' 마케팅 효율 점검 — 광고비 −15% (79배치 집행 실적 연동)','good');return ok({lv:1,msg:'📣 마케팅 효율 점검 완료 — 광고·마케팅비 −15% · 다음 정산(5일)부터 반영'});}
return fail('처리할 수 없습니다');}
try{if(!sim.__costMarginB87Hook){if(sim.dailyBus&&sim.dailyBus.register){sim.dailyBus.register('costmargin87',60,dailyTick,'__b87wrap');sim.__costMarginB87Hook=true;}
else{var prevDesc=Object.getOwnPropertyDescriptor(sim,'electDailyTick');var snap87=function(fn){var sn=function(s,d){if(typeof fn==='function'){try{fn(s,d);}catch(e1){}}
try{dailyTick(s,d);}catch(e2){}};sn.__b87wrap=true;try{if(fn&&fn.__b79wrap)sn.__b79wrap=true;if(fn&&fn.__b86wrap)sn.__b86wrap=true;if(fn&&fn._b78Wrapped)sn._b78Wrapped=true;if(fn&&fn._shipyardB81)sn._shipyardB81=true;}catch(eF){}
return sn;};if(prevDesc&&typeof prevDesc.get==='function'&&typeof prevDesc.set==='function'){var prevGet=prevDesc.get,prevSet=prevDesc.set;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap87(prevGet.call(sim));},set:function(f){prevSet.call(sim,f);}});}else{var base87=sim.electDailyTick;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap87(base87);},set:function(f){base87=f;}});}
sim.__costMarginB87Hook=true;}}}catch(eHook87){}
var API={version:VERSION,ensure:ensure,unlockInfo:unlockInfo,analyze:analyze,previewAction:previewAction,act:act,snapshotOf:function(s,uid){var r=recOf(s,uid);return r.last?JSON.parse(JSON.stringify(r.last)):null;},adjustOf:function(s,uid){return recOf(s,uid).adj;},captureAll:captureAll,dailyTick:dailyTick,recOf:function(s,uid){return recOf(s,uid);},_const:{UNLOCK_STAT:UNLOCK_STAT,PRICE_PCT:PRICE_PCT,RENEG_STEP:RENEG_STEP,RENEG_MAX:RENEG_MAX,EFF_STEP:EFF_STEP,EFF_MAX:EFF_MAX,MKT_STEP:MKT_STEP,MKT_MAX:MKT_MAX,DELTA_CAP:DELTA_CAP,CD_DAYS:CD_DAYS,RENEG_FEE:RENEG_FEE,EFF_FEE:EFF_FEE,DEP_MONTHS:DEP_MONTHS,DEG_MAJORS:DEG_MAJORS,UNLOCK_CERTS:UNLOCK_CERTS},_calcLines:calcLines,_computeAdjDelta:computeAdjDelta};sim.bizCostMarginB87=API;sim.COST_MARGIN_B87=API;root.RW_COST_MARGIN_B87=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var CM=sim.bizCostMarginB87;if(!CM||typeof CM.analyze!=='function')return;var VERSION='COST-LEDGER-B89';if(sim.bizCostLedgerB89&&sim.bizCostLedgerB89.version===VERSION)return;var INT=sim._int||{};var STATE_KEY='bizCostMarginB87';var LEDGER_ROWS_PER_BIZ=12;var LEDGER_ROWS_MAX=36;var KPI_FIELDS=['util','logi','dep','cash','profit'];function LIFE(){return INT.L||root.RW_LIFE||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function nz(v,d){if(typeof v==='number'&&isFinite(v))return v;if(typeof v==='string'&&v.trim()!==''&&isFinite(+v))return+v;return d;}
function hasOwn(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function pad2(n){return n<10?'0'+n:''+n;}
function dtOf(clock){try{return sim.dt(clock);}catch(e){return{y:1970,m:1,d:1,dayKey:'1970-01-01'};}}
function ymOf(clock){var d=dtOf(clock);return d.y+'-'+pad2(d.m);}
function wonBigE135(v){const a=Math.abs(v),sg=v<0?'-':'';const g=Math.round(a/1e16);if(g>=1e4){const h=Math.floor(g/1e4),r=g%1e4;return sg+h.toLocaleString('ko-KR')+'해'+(r?' '+r.toLocaleString('ko-KR')+'경':'')+'원';}const x=a/1e16;return sg+(x>=100?g:Math.round(x*10)/10).toLocaleString('ko-KR')+'경원';}
function fmtWon(v){v=Math.round((+v||0)/((sim.currencyScaleNow)?sim.currencyScaleNow():1));var a=Math.abs(v);if(a>=1e16)return(v<0?'-':'')+wonBigE135(a);if(a>=1e12)return(v/1e12).toFixed(1)+'조원';if(a>=1e8)return(Math.round(v/1e8*10)/10)+'억원';if(a>=1e4)return Math.round(v/1e4).toLocaleString('ko-KR')+'만원';return v.toLocaleString('ko-KR')+'원';}
function ledgerAdd(s,kind,label,amt,allowZero,detail){try{if(sim.ledgerAdd)return sim.ledgerAdd(s,kind,label,amt,!!allowZero,detail);if(INT.ledgerAdd)return INT.ledgerAdd(s,kind,label,amt,!!allowZero,detail);}catch(e){}
return null;}
function pushFeed(s,text,kind){try{if(sim.pushFeed)sim.pushFeed(s,text,kind);else if(INT.pushFeed)INT.pushFeed(s,text,kind);}catch(e){}}
function bizByUid(s,uid){var p=s&&s.player;if(!p||!Array.isArray(p.businesses))return null;for(var i=0;i<p.businesses.length;i++){var b=p.businesses[i];if(b&&b.uid===uid)return b;}
return null;}
function stripEst(src){return String(src==null?'':src).replace(/\s*\(추정\)\s*/g,' ').replace(/\s+/g,' ').trim();}
function ledgerOf(s){if(!s||typeof s!=='object')return null;var st=s[STATE_KEY];if(!st||typeof st!=='object')st=s[STATE_KEY]={v:1,biz:{}};if(!st.biz||typeof st.biz!=='object')st.biz={};var L=st.ledger;if(!L||typeof L!=='object')L=st.ledger={v:1,rows:[],byBiz:{},postedYm:{},kpi:{rows:0,util:0,logi:0,dep:0,cash:0,profit:0,lastYm:''}};L.v=1;if(!Array.isArray(L.rows))L.rows=[];if(!L.byBiz||typeof L.byBiz!=='object')L.byBiz={};if(!L.postedYm||typeof L.postedYm!=='object')L.postedYm={};if(!L.kpi||typeof L.kpi!=='object')L.kpi={rows:0,util:0,logi:0,dep:0,cash:0,profit:0,lastYm:''};for(var i=0;i<KPI_FIELDS.length;i++){var k=KPI_FIELDS[i];if(typeof L.kpi[k]!=='number'||!isFinite(L.kpi[k]))L.kpi[k]=0;}
if(typeof L.kpi.rows!=='number'||!isFinite(L.kpi.rows))L.kpi.rows=0;if(typeof L.kpi.lastYm!=='string')L.kpi.lastYm='';return L;}
function rowOf(s,uid,ym){var L=ledgerOf(s);if(!L)return null;for(var i=L.rows.length-1;i>=0;i--){var r=L.rows[i];if(r&&r.uid===uid&&(!ym||r.ym===ym))return r;}
return null;}
function rowsOf(s,uid){var L=ledgerOf(s);if(!L)return[];var out=[];for(var i=0;i<L.rows.length;i++)if(L.rows[i]&&L.rows[i].uid===uid)out.push(L.rows[i]);return out;}
function rollLedger(L){if(!L||!Array.isArray(L.rows))return 0;var cut=0;var by={},order=[];for(var i=0;i<L.rows.length;i++){var r=L.rows[i];if(!r||!r.uid)continue;if(!by[r.uid]){by[r.uid]=[];order.push(r.uid);}
by[r.uid].push(r);}
var changed=false;for(var j=0;j<order.length;j++){var arr=by[order[j]];if(arr.length>LEDGER_ROWS_PER_BIZ){by[order[j]]=arr.slice(arr.length-LEDGER_ROWS_PER_BIZ);changed=true;}
cut+=arr.length-by[order[j]].length;}
if(changed){var merged=[];for(var k=0;k<L.rows.length;k++){var rr=L.rows[k];if(rr&&rr.uid&&by[rr.uid]&&by[rr.uid].indexOf(rr)>=0)merged.push(rr);}
L.rows=merged;}
if(L.rows.length>LEDGER_ROWS_MAX){cut+=L.rows.length-LEDGER_ROWS_MAX;L.rows=L.rows.slice(L.rows.length-LEDGER_ROWS_MAX);}
return cut;}
function postMonthly(s){if(!s||!s.player)return{posted:0,rows:[]};var p=s.player,L=ledgerOf(s);if(!L)return{posted:0,rows:[]};var list=(p.businesses||[]);var out={posted:0,rows:[]};for(var i=0;i<list.length;i++){var b=list[i];if(!b||!b.uid||b.seized)continue;if(b.listedFinance)continue;var rec=null;try{rec=CM.recOf(s,b.uid);}catch(eR){rec=null;}
var snap=rec&&rec.last;if(!snap||!snap.ym)continue;if(L.postedYm[b.uid]===snap.ym)continue;var bt=(LIFE().BIZ_MAP||{})[b.typeId];if(!bt)continue;var A=null;try{A=CM.analyze(s,b,bt);}catch(eA){A=null;}
if(!A||!A.ok)continue;var util=Math.max(0,Math.round(nz(A.util,0)));var logi=Math.max(0,Math.round(nz(A.logi,0)));var dep=Math.max(0,Math.round(nz(A.dep,0)));var uVar=Math.max(0,Math.round(nz(A.uVar,0))),uFix=Math.max(0,util-uVar);var cashOut=util+logi,profitHit=util+logi+dep;if(cashOut>0){p.cash=Math.round(nz(p.cash,0)-cashOut);try{p.lifetime.spent=Math.round(nz(p.lifetime.spent,0)+cashOut);}catch(eSp){}}
if(profitHit>0){b.lastProfit=Math.round(nz(b.lastProfit,0)-profitHit);b.totalProfit=Math.round(nz(b.totalProfit,0)-profitHit);}
var bU='';var bL='';var bD='';for(var ii=0;ii<(A.items||[]).length;ii++){var it=A.items[ii];if(!it)continue;if(it.key==='util')bU=stripEst(it.src);else if(it.key==='logi')bL=stripEst(it.src);else if(it.key==='dep')bD=stripEst(it.src);}
var lno=[];if(util>0){var e1=ledgerAdd(s,'사업','유틸리티·에너지 요금 — '+b.name+' ('+snap.ym+' 확정)',-util,false,[{k:'사업',t:'전기·가스·수도·냉난방 사용료 월 정산 — '+(bU||'업종·면적 원단위')+' · 변동 '+fmtWon(uVar)+' / 고정 '+fmtWon(uFix),a:-util}]);if(e1)lno.push('util');}
if(logi>0){var e2=ledgerAdd(s,'사업','물류·운임 — '+b.name+' ('+snap.ym+' 확정)',-logi,false,[{k:'사업',t:'업종 운송 원단위 확정 운임 정산 — '+(bL||'업종 운송 원단위'),a:-logi}]);if(e2)lno.push('logi');}
if(dep>0){var e3=ledgerAdd(s,'사업','감가상각비 — '+b.name+' ('+snap.ym+' 확정 · 비현금)',0,true,[{k:'사업',t:'유형자산 정액 감가상각 60개월 — '+(bD||'투자자산'),a:0}]);if(e3)lno.push('dep');}
var row={no:(L.kpi.rows=nz(L.kpi.rows,0)+1),ym:snap.ym,at:s.clock||0,uid:b.uid,name:b.name,typeId:b.typeId,util:util,logi:logi,dep:dep,uVar:uVar,uFix:uFix,cash:cashOut,profit:profitHit,rev:Math.round(nz(A.revEff,0)),tax:Math.round(nz(A.tax,0)),total8:Math.round(nz(A.total8,0)),varTotal:Math.round(nz(A.varTotal,0)),fixTotal:Math.round(nz(A.fixTotal,0)),net:Math.round(nz(A.net,0)),mkt:Math.round(nz(A.mkt,0)),interest:Math.round(nz(A.interest,0)),engineNet:Math.round(nz(snap.net,0)),adjDelta:Math.round(nz(snap.adjDelta,0)),by:bU+' | '+bL+' | '+bD,src:'ledger'};L.rows.push(row);out.posted++;out.rows.push(row);L.postedYm[b.uid]=snap.ym;L.kpi.util+=util;L.kpi.logi+=logi;L.kpi.dep+=dep;L.kpi.cash+=cashOut;L.kpi.profit+=profitHit;L.kpi.lastYm=snap.ym;var bb=L.byBiz[b.uid]||(L.byBiz[b.uid]={months:0,util:0,logi:0,dep:0,cash:0,profit:0,lastYm:''});bb.months++;bb.util+=util;bb.logi+=logi;bb.dep+=dep;bb.cash+=cashOut;bb.profit+=profitHit;bb.lastYm=snap.ym;pushFeed(s,'🧾 '+b.name+' '+snap.ym+' 원가 정산 확정 — 유틸 '+fmtWon(util)+' · 물류 '+fmtWon(logi)+' · 감가 '+fmtWon(dep)+' ('+(profitHit>0?'현금 −'+fmtWon(cashOut)+' · 비용 −'+fmtWon(profitHit):'0원')+')','info');rollLedger(L);}
return out;}
var origAnalyze=CM.analyze;function decorate(s,b,A){if(!A||!A.ok||!b)return A;var L=ledgerOf(s);if(!L)return A;var ym=A.ym||'';var row=rowOf(s,b.uid,ym);var bb=L.byBiz[b.uid]||null;var posted=!!row;var live=!!A.live;function srcOf(it,label){var basis=stripEst(it&&it.src);if(b.listedFinance)return'🧾 '+label+' — 상장사 재무모델(listedFinance) 연동 · 별도 실원장 제외';if(posted)return'🧾 실원장 확정 '+ym+' — '+basis+' · 원장 #'+row.no+' 기록 · 현금 '+(it.key==='dep'?'0원(비현금)':'−'+fmtWon(it.amt));if(live)return'🧾 실원장 — '+basis+' · 다음 정산(매월 5일)에 확정 기록';return'🧾 실원장 — '+basis+' · 정산 기록 대기';}
var srcMap={};(A.items||[]).forEach(function(it){if(!it)return;if(it.key==='util'||it.key==='logi'||it.key==='dep'){var label=it.key==='util'?'유틸리티·에너지':it.key==='logi'?'물류·운임':'감가상각비';it.src=srcOf(it,label);it.est=false;it.ledger=posted;srcMap[it.key]=it.src;}});A.ledger={posted:posted,ym:ym,rowNo:row?row.no:0,at:row?row.at:0,row:row?{ym:row.ym,util:row.util,logi:row.logi,dep:row.dep,uVar:row.uVar,uFix:row.uFix,cash:row.cash,profit:row.profit,no:row.no,at:row.at}:null,byBiz:bb?{months:bb.months,util:bb.util,logi:bb.logi,dep:bb.dep,lastYm:bb.lastYm}:null,kpi:{rows:L.kpi.rows,util:L.kpi.util,logi:L.kpi.logi,dep:L.kpi.dep,lastYm:L.kpi.lastYm},src:srcMap};A.uSrc=srcMap.util||A.uSrc;A.lgSrc=srcMap.logi||A.lgSrc;A.dpSrc=srcMap.dep||A.dpSrc;if(row){A.ledgerBridge={revEff:row.rev,total8:row.total8,tax:row.tax,net:row.net,identity:(row.rev-row.total8-row.tax===row.net)&&(row.total8===row.varTotal+row.fixTotal),settledProfit:Math.round(row.engineNet+row.adjDelta-row.profit),note:'실정산 순이익 = 엔진 정산 순이익 + 조정 델타 − (유틸+물류+감가)'};}
return A;}
CM.analyze=function(s,b,bt,adjOverride){var A=origAnalyze.apply(this,arguments);try{return decorate(s,b,A);}catch(eDec){return A;}};function dailyTick(s,d){if(!s||!s.player)return;var dd=d||dtOf(s.clock||0);if(dd&&dd.d===5){try{postMonthly(s);}catch(ePost){}}}
try{if(!sim.__costLedgerB89Hook){var prevDesc=Object.getOwnPropertyDescriptor(sim,'electDailyTick');var snap89=function(fn){var sn=function(s,d){if(typeof fn==='function'){try{fn(s,d);}catch(e1){}}
try{dailyTick(s,d);}catch(e2){}};sn.__b89wrap=true;try{if(fn&&fn.__b87wrap)sn.__b87wrap=true;if(fn&&fn.__b79wrap)sn.__b79wrap=true;if(fn&&fn.__b86wrap)sn.__b86wrap=true;if(fn&&fn._b78Wrapped)sn._b78Wrapped=true;if(fn&&fn._shipyardB81)sn._shipyardB81=true;}catch(eF){}
return sn;};if(prevDesc&&typeof prevDesc.get==='function'&&typeof prevDesc.set==='function'){var prevGet=prevDesc.get,prevSet=prevDesc.set;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap89(prevGet.call(sim));},set:function(f){prevSet.call(sim,f);}});}else{var base89=sim.electDailyTick;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap89(base89);},set:function(f){base89=f;}});}
sim.__costLedgerB89Hook=true;}}catch(eHook89){}
var API={version:VERSION,ledgerOf:ledgerOf,rowOf:rowOf,rowsOf:rowsOf,postMonthly:postMonthly,dailyTick:dailyTick,rollLedger:rollLedger,stripEst:stripEst,kpiOf:function(s){var L=ledgerOf(s);return L?JSON.parse(JSON.stringify(L.kpi)):null;},ledgers:function(s){return ledgerOf(s)?ledgerOf(s).rows.slice():[];},_const:{LEDGER_ROWS_PER_BIZ:LEDGER_ROWS_PER_BIZ,LEDGER_ROWS_MAX:LEDGER_ROWS_MAX}};sim.bizCostLedgerB89=API;sim.COST_LEDGER_B89=API;root.RW_COST_LEDGER_B89=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var VERSION='SAVE-COMPACT-B89';if(sim.saveCompactB89&&sim.saveCompactB89.version===VERSION)return;var INT=sim._int||{};var STATE_KEY='saveCompactB89';var DAY=1440;var LIM={ledger:60,news:30,feed:30,finFeed:30,offersClosed:12,b78Events:10,b78Defaults:8,b78Repricing:4,b78Issued:6,b78DunningClosed:6,campsEnded:6,campsKeepDays:90,absClosed:4,b86Contracts:3,b86Claims:3,b86Req:20,b81Contracts:3,b81Sold:12,b81Insp:12,b84Log:3,cmRowsPerBiz:12,cmRowsMax:36,dynasty:12,lifeAlertsClosed:6,yearRecaps:8,x4Log:20};var BIG_KEEP_MAX=12,BIG_KEEP_MIN_ABS=100000000,BIG_KEEP_PCT=0.05;var CAMP_OPT_FIELDS=['abId','arm','auto','preset','orphan','reqId','internalAgency','lastRefund'];function nz(v,d){if(typeof v==='number'&&isFinite(v))return v;if(typeof v==='string'&&v.trim()!==''&&isFinite(+v))return+v;return d;}
function isOn(v){return v===true||v===false?v:!!v;}
function ensure(s){if(!s||typeof s!=='object')return null;var c=s[STATE_KEY];if(!c||typeof c!=='object')c=s[STATE_KEY]={v:1,at:0,lastDayKey:'',runs:0,trimmed:{},kpi:{}};c.v=1;if(typeof c.at!=='number')c.at=0;if(typeof c.lastDayKey!=='string')c.lastDayKey='';if(typeof c.runs!=='number')c.runs=0;if(!c.trimmed||typeof c.trimmed!=='object')c.trimmed={};if(!c.kpi||typeof c.kpi!=='object')c.kpi={};return c;}
function bump(c,key,n){if(n>0){c.trimmed[key]=nz(c.trimmed[key],0)+n;c._run=(c._run||0)+n;}}
function keepNewest(arr,n){return arr.slice(arr.length-n);}
function keepFirst(arr,n){return arr.slice(0,n);}
function compact(s,opts){if(!s||!s.player)return{total:0};var c=ensure(s);c._run=0;var now=nz(s.clock,0);if(Array.isArray(s.ledger)&&s.ledger.length>LIM.ledger){var cut=s.ledger.length-LIM.ledger;var dropped=s.ledger.slice(0,cut);s.ledger=s.ledger.slice(cut);var kl=c.kpi.ledger||(c.kpi.ledger={trimmed:0,byKind:{}});if(!Array.isArray(kl.big))kl.big=[];var cashRefBig=nz(s.player&&s.player.cash,0);var bigTh=Math.max(BIG_KEEP_MIN_ABS,cashRefBig*BIG_KEEP_PCT);for(var i=0;i<dropped.length;i++){var e=dropped[i];if(!e)continue;var kk=e.k||'기타';var b=kl.byKind[kk]||(kl.byKind[kk]={n:0,a:0});b.n++;b.a=Math.round(nz(b.a,0)+nz(e.a,0));kl.trimmed=nz(kl.trimmed,0)+1;var eaBig=Math.abs(nz(e.a,0));if(eaBig>0&&eaBig>=bigTh){var dupBig=false;for(var bi=0;bi<kl.big.length;bi++){var bg=kl.big[bi];if(bg&&bg.c===nz(e.c,0)&&bg.a===nz(e.a,0)&&bg.t===String(e.t||'').slice(0,60)){dupBig=true;break;}}
if(!dupBig)kl.big.push({c:nz(e.c,0),d:String(e.d||''),k:e.k||'기타',t:String(e.t||'').slice(0,60),a:nz(e.a,0)});}}
if(kl.big.length>BIG_KEEP_MAX){kl.big.sort(function(x1,x2){return Math.abs(nz(x2.a,0))-Math.abs(nz(x1.a,0));});kl.big=kl.big.slice(0,BIG_KEEP_MAX);}
bump(c,'ledger',cut);}
if(s.news&&Array.isArray(s.news.items)&&s.news.items.length>LIM.news){var cn=s.news.items.length-LIM.news;s.news.items=keepFirst(s.news.items,LIM.news);c.kpi.newsTrimmed=nz(c.kpi.newsTrimmed,0)+cn;bump(c,'news',cn);}
if(Array.isArray(s.feed)&&s.feed.length>LIM.feed){var cf=s.feed.length-LIM.feed;s.feed=keepFirst(s.feed,LIM.feed);c.kpi.feedTrimmed=nz(c.kpi.feedTrimmed,0)+cf;bump(c,'feed',cf);}
var fin=s.fin;if(fin&&typeof fin==='object'){if(Array.isArray(fin.feed)&&fin.feed.length>LIM.finFeed){var cff=fin.feed.length-LIM.finFeed;fin.feed=keepFirst(fin.feed,LIM.finFeed);bump(c,'finFeed',cff);}
if(Array.isArray(fin.offers)&&fin.offers.length>0){var open=[],closed=[],seen={},dup=0;for(var oi=0;oi<fin.offers.length;oi++){var o=fin.offers[oi];if(!o)continue;if(o.id&&seen[o.id]){dup++;continue;}
if(o.id)seen[o.id]=1;if(o.status==='open')open.push(o);else closed.push(o);}
closed.sort(function(a,b2){return nz(b2.closesAt,0)-nz(a.closesAt,0);});var keepClosed=closed.slice(0,LIM.offersClosed);var droppedOff=closed.length-keepClosed.length;if(droppedOff>0||dup>0){fin.offers=open.concat(keepClosed);c.kpi.offersTrimmed=nz(c.kpi.offersTrimmed,0)+droppedOff;if(dup>0)c.kpi.offersDup=nz(c.kpi.offersDup,0)+dup;bump(c,'offers',droppedOff+dup);}}
var B=fin.b78;if(B&&typeof B==='object'){if(Array.isArray(B.events)&&B.events.length>LIM.b78Events){var ce=B.events.length-LIM.b78Events;B.events=keepNewest(B.events,LIM.b78Events);bump(c,'b78Events',ce);c.kpi.b78Events=nz(c.kpi.b78Events,0)+ce;}
if(Array.isArray(B.defaults)&&B.defaults.length>LIM.b78Defaults){var cd=B.defaults.length-LIM.b78Defaults;B.defaults=keepNewest(B.defaults,LIM.b78Defaults);bump(c,'b78Defaults',cd);c.kpi.b78Defaults=nz(c.kpi.b78Defaults,0)+cd;}
if(Array.isArray(B.repricing)){var rpOn=[],rpOff=[];for(var ri=0;ri<B.repricing.length;ri++){var rp=B.repricing[ri];if(!rp)continue;if(rp.status==='offered')rpOn.push(rp);else rpOff.push(rp);}
rpOff.sort(function(a,b3){return nz(b3.resolvedClock,nz(b3.at,0))-nz(a.resolvedClock,nz(a.at,0));});var rpKeep=rpOff.slice(0,LIM.b78Repricing);var crp=rpOff.length-rpKeep.length;if(crp>0){B.repricing=rpOn.concat(rpKeep);bump(c,'b78Repricing',crp);c.kpi.b78Repricing=nz(c.kpi.b78Repricing,0)+crp;}}
if(Array.isArray(B.dunning)){var dnOn=[],dnOff=[];for(var di=0;di<B.dunning.length;di++){var dn=B.dunning[di];if(!dn)continue;var st0=dn.status;if(st0==='open'||st0==='partial'||st0==='grace')dnOn.push(dn);else dnOff.push(dn);}
dnOff.sort(function(a,b4){return nz(b4.resolvedClock,nz(b4.at,0))-nz(a.resolvedClock,nz(a.at,0));});var dnKeep=dnOff.slice(0,LIM.b78DunningClosed);var cdn=dnOff.length-dnKeep.length;if(cdn>0){B.dunning=dnOn.concat(dnKeep);bump(c,'b78Dunning',cdn);c.kpi.b78Dunning=nz(c.kpi.b78Dunning,0)+cdn;}}
if(Array.isArray(B.issued)){var isOn=[],isOff=[];for(var ii=0;ii<B.issued.length;ii++){var x=B.issued[ii];if(!x)continue;if(x.status==='active')isOn.push(x);else isOff.push(x);}
isOff.sort(function(a,b5){return nz(b5.endedAt,nz(b5.at,0))-nz(a.endedAt,nz(a.at,0));});var isKeep=isOff.slice(0,LIM.b78Issued);var cis=isOff.length-isKeep.length;if(cis>0){B.issued=isOn.concat(isKeep);bump(c,'b78Issued',cis);c.kpi.b78Issued=nz(c.kpi.b78Issued,0)+cis;}}}}
var m79=s.bizMktB79;if(m79&&typeof m79==='object'){if(Array.isArray(m79.camps)&&m79.camps.length){var onC=[],oldC=[],endC=[];for(var ci=0;ci<m79.camps.length;ci++){var cp=m79.camps[ci];if(!cp)continue;if(cp.status==='active'||cp.status==='paused'){onC.push(cp);continue;}
var ended=nz(cp.endedAt,0);if(ended>0&&now-ended<=LIM.campsKeepDays*DAY)endC.push(cp);else oldC.push(cp);}
endC.sort(function(a,b6){return nz(b6.endedAt,0)-nz(a.endedAt,0);});var endKeep=endC.slice(0,LIM.campsEnded);var dropC=oldC.concat(endC.slice(LIM.campsEnded));if(dropC.length>0){var kc=c.kpi.camps||(c.kpi.camps={trimmed:0,spent:0,revBoost:0});for(var di2=0;di2<dropC.length;di2++){var dc=dropC[di2];kc.trimmed++;kc.spent=Math.round(nz(kc.spent,0)+nz(dc.spent,0));kc.revBoost=Math.round(nz(kc.revBoost,0)+nz(dc.revBoost,0));}
m79.camps=onC.concat(endKeep).concat(endC.slice(0,0));bump(c,'camps',dropC.length);}
var optRemoved=0;for(var cj=0;cj<m79.camps.length;cj++){var cc=m79.camps[cj];if(!cc)continue;for(var fi=0;fi<CAMP_OPT_FIELDS.length;fi++){var fk=CAMP_OPT_FIELDS[fi];if(fk in cc&&(cc[fk]===null||cc[fk]===false||cc[fk]===0||cc[fk]==='')){delete cc[fk];optRemoved++;}}}
if(optRemoved>0)bump(c,'campFields',optRemoved);}
if(Array.isArray(m79.abs)&&m79.abs.length){var abOn=[],abOff=[];for(var ai=0;ai<m79.abs.length;ai++){var ab=m79.abs[ai];if(!ab)continue;if(ab.status==='running')abOn.push(ab);else abOff.push(ab);}
var abKeep=keepNewest(abOff,LIM.absClosed);var cab=abOff.length-abKeep.length;if(cab>0){m79.abs=abOn.concat(abKeep);bump(c,'abs',cab);}}}
var ex=s.exportB86;if(ex&&typeof ex==='object'){if(Array.isArray(ex.contracts)&&ex.contracts.length){var exOn=[],exOff=[];for(var ei=0;ei<ex.contracts.length;ei++){var c0=ex.contracts[ei];if(!c0)continue;if(c0.status==='active')exOn.push(c0);else exOff.push(c0);}
exOff.sort(function(a,b7){return nz(b7.startAt,0)-nz(a.startAt,0);});var exKeep=exOff.slice(0,LIM.b86Contracts);var cex=exOff.length-exKeep.length;if(cex>0){ex.contracts=exOn.concat(exKeep);var kex=c.kpi.export||(c.kpi.export={trimmed:0,usd:0});for(var xi=0;xi<exOff.length-exKeep.length;xi++){kex.trimmed++;kex.usd=Math.round(nz(kex.usd,0)+nz(exOff[LIM.b86Contracts+xi].usd,0));}
bump(c,'exportContracts',cex);}}
if(Array.isArray(ex.claims)&&ex.claims.length){var clOn=[],clOff=[];for(var ki=0;ki<ex.claims.length;ki++){var cl0=ex.claims[ki];if(!cl0)continue;if(cl0.status==='open')clOn.push(cl0);else clOff.push(cl0);}
var clKeep=keepNewest(clOff,LIM.b86Claims);var ccl=clOff.length-clKeep.length;if(ccl>0){ex.claims=clOn.concat(clKeep);bump(c,'exportClaims',ccl);}}
if(ex.req&&typeof ex.req==='object'){var rk=Object.keys(ex.req);if(rk.length>LIM.b86Req){var drop=rk.slice(0,rk.length-LIM.b86Req);for(var ri2=0;ri2<drop.length;ri2++)delete ex.req[drop[ri2]];bump(c,'exportReq',drop.length);}}
if(Array.isArray(ex.reqOrder)&&ex.reqOrder.length>LIM.b86Req){var cro=ex.reqOrder.length-LIM.b86Req;ex.reqOrder=keepNewest(ex.reqOrder,LIM.b86Req);bump(c,'exportReqOrder',cro);}}
var sy=s.x3&&s.x3.sea&&s.x3.sea.shipyard;if(sy&&typeof sy==='object'){if(Array.isArray(sy.contracts)&&sy.contracts.length){var syOn=[],syOff=[];for(var si=0;si<sy.contracts.length;si++){var sc=sy.contracts[si];if(!sc)continue;if(sc.status==='active'||sc.status==='building')syOn.push(sc);else syOff.push(sc);}
syOff.sort(function(a,b8){return nz(b8.deliveredAt,nz(b8.orderedAt,0))-nz(a.deliveredAt,nz(a.orderedAt,0));});var syKeep=syOff.slice(0,LIM.b81Contracts);var csy=syOff.length-syKeep.length;if(csy>0){sy.contracts=syOn.concat(syKeep);bump(c,'shipyardContracts',csy);}}
['sold','insp'].forEach(function(mk){if(sy[mk]&&typeof sy[mk]==='object'){var ks=Object.keys(sy[mk]);if(ks.length>LIM.b81Sold){var dr=ks.slice(0,ks.length-LIM.b81Sold);for(var di3=0;di3<dr.length;di3++)delete sy[mk][dr[di3]];bump(c,'shipyard_'+mk,dr.length);}}});}
var b84=s.brand9B84;if(b84&&b84.brands&&typeof b84.brands==='object'){var uids=Object.keys(b84.brands);for(var ui=0;ui<uids.length;ui++){var br=b84.brands[uids[ui]];if(!br)continue;if(Array.isArray(br.dropLog)&&br.dropLog.length>LIM.b84Log){var cd2=br.dropLog.length-LIM.b84Log;br.dropLog=keepNewest(br.dropLog,LIM.b84Log);bump(c,'brandDropLog',cd2);}
if(Array.isArray(br.crisisLog)&&br.crisisLog.length>LIM.b84Log){var cc2=br.crisisLog.length-LIM.b84Log;br.crisisLog=keepNewest(br.crisisLog,LIM.b84Log);bump(c,'brandCrisisLog',cc2);}}}
var cm=s.bizCostMarginB87&&s.bizCostMarginB87.ledger;if(cm&&Array.isArray(cm.rows)){var before=cm.rows.length;var cled=sim.bizCostLedgerB89;if(cled&&typeof cled.rollLedger==='function')cled.rollLedger(cm);else if(cm.rows.length>LIM.cmRowsMax)cm.rows=cm.rows.slice(cm.rows.length-LIM.cmRowsMax);if(before-cm.rows.length>0)bump(c,'cmLedgerRows',before-cm.rows.length);}
if(Array.isArray(s.dynastyChronicle)&&s.dynastyChronicle.length>LIM.dynasty){var cdyn=s.dynastyChronicle.length-LIM.dynasty;s.dynastyChronicle=keepNewest(s.dynastyChronicle,LIM.dynasty);bump(c,'dynasty',cdyn);}
if(Array.isArray(s.lifeAlerts)&&s.lifeAlerts.length>0){var laOn=[],laOff=[];for(var li=0;li<s.lifeAlerts.length;li++){var la=s.lifeAlerts[li];if(!la)continue;if(la.status==='open'&&nz(la.expiresAt,0)>now)laOn.push(la);else laOff.push(la);}
var laKeep=keepNewest(laOff,LIM.lifeAlertsClosed);var cla=laOff.length-laKeep.length;if(cla>0){s.lifeAlerts=laOn.concat(laKeep);bump(c,'lifeAlerts',cla);}}
if(Array.isArray(s.yearRecaps)&&s.yearRecaps.length>LIM.yearRecaps){var cyr=s.yearRecaps.length-LIM.yearRecaps;s.yearRecaps=keepNewest(s.yearRecaps,LIM.yearRecaps);bump(c,'yearRecaps',cyr);}
if(s.x4&&s.x4.stock&&Array.isArray(s.x4.stock.log)&&s.x4.stock.log.length>LIM.x4Log){var cxl=s.x4.stock.log.length-LIM.x4Log;s.x4.stock.log=keepNewest(s.x4.stock.log,LIM.x4Log);bump(c,'x4Log',cxl);}
var run=c._run||0;delete c._run;if(run>0){c.at=now;c.runs=nz(c.runs,0)+1;}
return{total:run,trimmed:c.trimmed,kpi:c.kpi};}
var origSave=sim.save;if(typeof origSave==='function'&&!origSave.__b89c){var wrappedSave=function(){try{compact(sim.state,{src:'save'});}catch(eS){}return origSave.apply(sim,arguments);};wrappedSave.__b89c=true;wrappedSave.__orig=origSave;sim.save=wrappedSave;}
var origLoad=sim.load;if(typeof origLoad==='function'&&!origLoad.__b89c){var wrappedLoad=function(){var r=origLoad.apply(sim,arguments);if(r){try{compact(sim.state,{src:'load'});}catch(eL){}}
return r;};wrappedLoad.__b89c=true;wrappedLoad.__orig=origLoad;sim.load=wrappedLoad;}
function dailyTick(s,d){if(!s||!s.player)return;var c=ensure(s);if(!c)return;var dd=d||{dayKey:''};if(dd&&dd.dayKey&&c.lastDayKey===dd.dayKey)return;if(dd&&dd.dayKey)c.lastDayKey=dd.dayKey;try{compact(s,{src:'day'});}catch(eD){}}
try{if(!sim.__saveCompactB89Hook){var prevDesc=Object.getOwnPropertyDescriptor(sim,'electDailyTick');var snap89c=function(fn){var sn=function(s,d){if(typeof fn==='function'){try{fn(s,d);}catch(e1){}}
try{dailyTick(s,d);}catch(e2){}};sn.__b89cwrap=true;try{if(fn&&fn.__b89wrap)sn.__b89wrap=true;if(fn&&fn.__b87wrap)sn.__b87wrap=true;if(fn&&fn.__b79wrap)sn.__b79wrap=true;if(fn&&fn.__b86wrap)sn.__b86wrap=true;if(fn&&fn._b78Wrapped)sn._b78Wrapped=true;if(fn&&fn._shipyardB81)sn._shipyardB81=true;}catch(eF){}
return sn;};if(prevDesc&&typeof prevDesc.get==='function'&&typeof prevDesc.set==='function'){var prevGet=prevDesc.get,prevSet=prevDesc.set;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap89c(prevGet.call(sim));},set:function(f){prevSet.call(sim,f);}});}else{var base89c=sim.electDailyTick;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap89c(base89c);},set:function(f){base89c=f;}});}
sim.__saveCompactB89Hook=true;}}catch(eHook){}
var API={version:VERSION,compact:compact,ensure:ensure,dailyTick:dailyTick,stateOf:function(s){return s?(s[STATE_KEY]||null):null;},kpiOf:function(s){var c=ensure(s);return c?{trimmed:c.trimmed,kpi:c.kpi,runs:c.runs,at:c.at}:null;},_lim:LIM};sim.saveCompactB89=API;sim.SAVE_COMPACT_B89=API;root.RW_SAVE_COMPACT_B89=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var VERSION='CANDLES-COMPACT-B93';if(sim.candlesCompactB93&&sim.candlesCompactB93.version===VERSION)return;var TAG='__b93c';var TF=['m','d','mo','y'];var SCALES=[100,1000,10000,1000000];var EXP_BY_SCALE={100:2,1000:3,10000:4,1000000:6};var MAX_ULP=4096;var MAX_N=1000000000000;var B64C='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';function bytesToB64(bytes){var n=bytes.length,out='',CH=32256;for(var i=0;i<n;i+=CH){var end=Math.min(n,i+CH),chunk=new Array(end-i);for(var j=i;j<end;j++)chunk[j-i]=bytes[j];out+=(typeof btoa==='function'?btoa(String.fromCharCode.apply(null,chunk)):(typeof Buffer!=='undefined'?Buffer.from(chunk).toString('base64'):''));}
return out;}
var B64LUT=(function(){var t=new Int16Array(128).fill(-1);for(var i=0;i<64;i++)t[B64C.charCodeAt(i)]=i;return t;})();function b64ToBytes(str){str=String(str||'');var n=str.length;while(n>0&&str.charCodeAt(n-1)===61)n--;var out=new Uint8Array((n*3)>>2),p=0;for(var i=0;i<n;i+=4){var a=B64LUT[str.charCodeAt(i)],b=B64LUT[str.charCodeAt(i+1)];var c=i+2<n?B64LUT[str.charCodeAt(i+2)]:-1,d=i+3<n?B64LUT[str.charCodeAt(i+3)]:-1;out[p++]=(a<<2)|(b>>4);if(c>=0)out[p++]=((b&15)<<4)|(c>>2);if(d>=0)out[p++]=((c&3)<<6)|d;}
return out.subarray(0,p);}
function strToBytes(s){if(typeof TextEncoder!=='undefined'){try{return new TextEncoder().encode(s);}catch(e){}}
if(typeof Buffer!=='undefined')return Uint8Array.from(Buffer.from(s,'utf8'));var out=[];for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);if(c<128)out.push(c);else if(c<2048)out.push(192|(c>>6),128|(c&63));else out.push(224|(c>>12),128|((c>>6)&63),128|(c&63));}return Uint8Array.from(out);}
function bytesToStr(u){if(typeof TextDecoder!=='undefined'){try{return new TextDecoder().decode(u);}catch(e){}}
if(typeof Buffer!=='undefined')return Buffer.from(u).toString('utf8');var s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return s;}
function W(){this.a=new Uint8Array(1<<16);this.n=0;}
W.prototype.need=function(k){if(this.n+k>this.a.length){var L=this.a.length;while(L<this.n+k)L*=2;var b=new Uint8Array(L);b.set(this.a.subarray(0,this.n));this.a=b;}};W.prototype.byte=function(b){this.need(1);this.a[this.n++]=b&255;};W.prototype.varint=function(v){if(!isFinite(v)||v<0)v=0;while(v>=128){this.byte((v%128)+128);v=Math.floor(v/128);}this.byte(v);};W.prototype.bytes=function(u){this.need(u.length);this.a.set(u,this.n);this.n+=u.length;};W.prototype.str=function(s){var u=strToBytes(String(s));this.varint(u.length);this.bytes(u);};W.prototype.done=function(){return this.a.subarray(0,this.n);};function R(bytes){this.b=bytes;this.p=0;}
R.prototype.byte=function(){return this.b[this.p++];};R.prototype.varint=function(){var v=0,m=1;for(;;){var c=this.b[this.p++];v+=(c&127)*m;if(c<128)return v;m*=128;}};R.prototype.str=function(){var n=this.varint();var s=bytesToStr(this.b.subarray(this.p,this.p+n));this.p+=n;return s;};function BW(){this.out=[];this.acc=0;this.nb=0;}
BW.prototype.write=function(val,bits){for(var i=0;i<bits;i++){this.acc|=((val>>>i)&1)<<this.nb;if(++this.nb===8){this.out.push(this.acc&255);this.acc=0;this.nb=0;}}};BW.prototype.flush=function(){if(this.nb>0){this.out.push(this.acc&255);this.acc=0;this.nb=0;}return this.out;};function BR(arr,start){this.a=arr;this.p=start;this.bit=0;}
BR.prototype.read=function(bits){var v=0;for(var i=0;i<bits;i++){var byte=this.a[this.p];var b=(byte>>>this.bit)&1;if(b)v+=Math.pow(2,i);if(++this.bit===8){this.bit=0;this.p++;}}return v;};BR.prototype.endPos=function(){return this.p+(this.bit>0?1:0);};var _fp;function fp(){if(_fp!==undefined)return _fp;try{if(typeof BigInt64Array==='undefined'){_fp=null;return _fp;}
var f=new Float64Array(1),i=new BigInt64Array(f.buffer);f[0]=1.5;i[0]=i[0]+1n;var ok=f[0]!==1.5;f[0]=0;i[0]=0n;_fp=ok?{f:f,i:i}:null;}catch(e){_fp=null;}
return _fp;}
function ulpShift(base,u){var t=fp();if(!t)return NaN;t.f[0]=base;t.i[0]=t.i[0]+BigInt(u);return t.f[0];}
function ulpDelta(v,base){if(v===base)return 0;if(!(v>0)||!(base>0))return null;var t=fp();if(!t)return null;t.f[0]=v;var bv=t.i[0];t.f[0]=base;var d=bv-t.i[0];if(d>BigInt(MAX_ULP)||d<BigInt(-MAX_ULP))return null;return Number(d);}
function repAt(v,sc){if(typeof v!=='number'||!isFinite(v))return null;var n=Math.round(v*sc);if(!isFinite(n)||Math.abs(n)>MAX_N)return null;if(n/sc===v)return{n:n,u:0};if(n<0)return null;var u=ulpDelta(v,n/sc);if(u===null)return null;if(ulpShift(n/sc,u)!==v)return null;return{n:n,u:u};}
function phOf(v,sc){if(typeof v!=='number'||!isFinite(v))return 0;var n=Math.round(v*sc);if(!isFinite(n))n=0;if(n>MAX_N)n=MAX_N;if(n<-MAX_N)n=-MAX_N;return n;}
function zz(n){return n>=0?n*2:(-n)*2-1;}
function unzz(u){return(u%2===0)?u/2:-(u+1)/2;}
function encode(candles){var keys=Object.keys(candles);var tsList=[],tsIdx={},keyMeta=[];var ki,ti,i,j,tf,arr,c;for(ki=0;ki<keys.length;ki++){c=candles[keys[ki]];var meta=[];for(ti=0;ti<4;ti++){tf=TF[ti];arr=(c&&c!==null)?c[tf]:null;if(!Array.isArray(arr)){meta.push(null);continue;}
var sig,first=arr.length?arr[0][0]:0,runs=[];if(arr.length){var prevD=null,cnt=0;for(i=1;i<arr.length;i++){var dlt=arr[i][0]-arr[i-1][0];if(dlt===prevD)cnt++;else{if(prevD!==null)runs.push([prevD,cnt]);prevD=dlt;cnt=1;}}
if(prevD!==null)runs.push([prevD,cnt]);}
sig=arr.length+'|'+first+'|'+runs.join(';');var idx=tsIdx[sig];if(idx===undefined){idx=tsIdx[sig]=tsList.length;tsList.push({n:arr.length,first:first,runs:runs});}
meta.push({n:arr.length,ts:idx});}
keyMeta.push(meta);}
var w=new W();var st={ts:tsList.length,keys:keys.length,bars:0,ulp:0,str:0,scales:{},bytes:0};w.varint(tsList.length);for(i=0;i<tsList.length;i++){var t=tsList[i];w.varint(t.n);if(t.n){w.varint(t.first);w.varint(t.runs.length);for(j=0;j<t.runs.length;j++){w.varint(t.runs[j][0]);w.varint(t.runs[j][1]);}}}
w.varint(keys.length);for(ki=0;ki<keys.length;ki++){c=candles[keys[ki]];var km=keyMeta[ki];for(ti=0;ti<4;ti++){var m0=km[ti];if(!m0){w.byte(0);continue;}
w.byte(1);w.varint(m0.n);w.varint(m0.ts);if(!m0.n)continue;arr=c[TF[ti]];var sc=100,scBest=100,scBestFail=Infinity,si;for(si=0;si<SCALES.length;si++){var cand=SCALES[si],fail=0;for(i=0;i<arr.length&&fail===0;i++){var b0=arr[i];if(!repAt(b0[1],cand)||!repAt(b0[2],cand)||!repAt(b0[3],cand)||!repAt(b0[4],cand))fail++;}
if(fail===0){scBest=cand;scBestFail=0;break;}
if(fail<scBestFail){scBestFail=fail;scBest=cand;}}
sc=scBest;w.byte(EXP_BY_SCALE[sc]);st.scales[EXP_BY_SCALE[sc]]=(st.scales[EXP_BY_SCALE[sc]]||0)+1;var ovUlp=[],ovStr=[];var prevCN=0,prevC=0;var vVals=new Array(arr.length),vMax=0;for(i=0;i<arr.length;i++){var b=arr[i];var o=b[1],h=b[2],l=b[3],cl=b[4],v=b[5];var rC=repAt(cl,sc),rH=repAt(h,sc),rL=repAt(l,sc);var cPh=rC?rC.n:phOf(cl,sc),hPh=rH?rH.n:phOf(h,sc),lPh=rL?rL.n:phOf(l,sc);var isStd=(i>0&&o===prevC);var oPh;if(i===0||!isStd){var rO=repAt(o,sc);oPh=rO?rO.n:phOf(o,sc);if(!rO)ovStr.push([i,1,String(o)]);else if(rO.u!==0)ovUlp.push([i,1,rO.u]);}else oPh=prevCN;if(!rC)ovStr.push([i,4,String(cl)]);else if(rC.u!==0)ovUlp.push([i,4,rC.u]);if(!rH)ovStr.push([i,2,String(h)]);else if(rH.u!==0)ovUlp.push([i,2,rH.u]);if(!rL)ovStr.push([i,3,String(l)]);else if(rL.u!==0)ovUlp.push([i,3,rL.u]);var hi=hPh-Math.max(oPh,cPh),lo=Math.min(oPh,cPh)-lPh;if(i===0){w.varint(oPh);w.varint(cPh);w.varint(zz(hi));w.varint(zz(lo));}else if(isStd){w.varint(zz(cPh-prevCN)+1);w.varint(zz(hi));w.varint(zz(lo));}else{w.varint(0);w.varint(oPh);w.varint(cPh);w.varint(zz(hi));w.varint(zz(lo));}
var vOk=(typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<4294967296);if(vOk){vVals[i]=v;if(v>vMax)vMax=v;}
else{vVals[i]=0;ovStr.push([i,5,String(v)]);}
prevCN=cPh;prevC=cl;st.bars++;}
w.varint(ovUlp.length);for(j=0;j<ovUlp.length;j++){w.varint(ovUlp[j][0]*8+ovUlp[j][1]);w.varint(zz(ovUlp[j][2]));}
st.ulp+=ovUlp.length;w.varint(ovStr.length);for(j=0;j<ovStr.length;j++){w.varint(ovStr[j][0]*8+ovStr[j][1]);w.str(ovStr[j][2]);}
st.str+=ovStr.length;var vBits=vMax>0?(32-Math.clz32(vMax)):0;w.byte(vBits);if(vBits>0){var bw=new BW();for(i=0;i<arr.length;i++)bw.write(vVals[i]>>>0,vBits);var packed=bw.flush();w.bytes(packed);}}}
var bin=w.done();st.bytes=bin.length;return{packed:{__b93c:1,k:keys,z:bytesToB64(bin),n:bin.length},stat:st,bin:bin};}
function decode(p){if(!p||typeof p!=='object'||p[TAG]!==1||typeof p.z!=='string'||!Array.isArray(p.k))throw new Error('not packed candles');var keys=p.k,bytes=b64ToBytes(p.z);if(typeof p.n==='number'&&p.n>=0&&p.n<=bytes.length)bytes=bytes.subarray(0,p.n);var r=new R(bytes),out={},ki,ti,i,j,tf;var nTs=r.varint(),tsList=[];for(i=0;i<nTs;i++){var n=r.varint(),anchors;if(n){var first=r.varint(),nRuns=r.varint();anchors=[first];var cur=first;for(j=0;j<nRuns;j++){var d=r.varint(),cnt=r.varint();for(var q=0;q<cnt;q++){cur+=d;anchors.push(cur);}}}else anchors=[];tsList.push(anchors);}
var nK=r.varint();for(ki=0;ki<nK;ki++){var key=keys[ki],co={};out[key]=co;for(ti=0;ti<4;ti++){tf=TF[ti];var present=r.byte();if(!present)continue;var cnt2=r.varint(),tsId=r.varint(),tsArr=tsList[tsId];if(!cnt2){co[tf]=[];continue;}
var exp=r.byte(),sc=1;for(i=0;i<exp;i++)sc*=10;var arr=new Array(cnt2),std=new Uint8Array(cnt2),prevCN=0;for(i=0;i<cnt2;i++){var oPh,cPh,hi,lo;if(i===0){oPh=r.varint();cPh=r.varint();hi=unzz(r.varint());lo=unzz(r.varint());}
else{var u=r.varint();if(u===0){oPh=r.varint();cPh=r.varint();hi=unzz(r.varint());lo=unzz(r.varint());}
else{cPh=prevCN+unzz(u-1);oPh=prevCN;std[i]=1;hi=unzz(r.varint());lo=unzz(r.varint());}}
var hPh=Math.max(oPh,cPh)+hi,lPh=Math.min(oPh,cPh)-lo;arr[i]=[tsArr[i],oPh/sc,hPh/sc,lPh/sc,cPh/sc,0];prevCN=cPh;}
var nUlp=r.varint();for(j=0;j<nUlp;j++){var code=r.varint(),uval=unzz(r.varint());var bi=Math.floor(code/8),fi=code%8;arr[bi][fi]=ulpShift(arr[bi][fi],uval);}
var nStr=r.varint();for(j=0;j<nStr;j++){var code2=r.varint(),s=r.str();var bi2=Math.floor(code2/8),fi2=code2%8;arr[bi2][fi2]=Number(s);}
var vBits=r.byte();if(vBits>0){var br=new BR(bytes,r.p);for(i=0;i<cnt2;i++)arr[i][5]=br.read(vBits);r.p=br.endPos();}
for(i=1;i<cnt2;i++){if(std[i])arr[i][1]=arr[i-1][4];}
co[tf]=arr;}}
return out;}
var stats={packs:0,unpacks:0,errors:0,lastError:'',lastPackChars:0,lastBytes:0,lastBars:0};var last=null;function packState(s){var c=s&&s.candles;if(!c||typeof c!=='object'||c[TAG]===1)return null;var keys=Object.keys(c);if(!keys.length)return null;var t0=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();var res=encode(c);s.candles=res.packed;stats.packs++;stats.lastPackChars=res.packed.z.length;stats.lastBytes=res.stat.bytes;stats.lastBars=res.stat.bars;last=res.stat;last.ms=(typeof performance!=='undefined'&&performance.now?performance.now():Date.now())-t0;return c;}
function unpackState(s){var c=s&&s.candles;if(c&&typeof c==='object'&&c[TAG]===1){try{s.candles=decode(c);stats.unpacks++;}
catch(e){stats.errors++;stats.lastError=String(e&&e.message||e).slice(0,200);}}}
var prevSave=sim.save;if(typeof prevSave==='function'&&!prevSave.__b93c){var wrappedSave=function(){var s=sim.state,saved=null;try{saved=packState(s);}catch(e){stats.errors++;stats.lastError='pack:'+String(e&&e.message||e).slice(0,160);saved=null;}
try{return prevSave.apply(sim,arguments);}
finally{if(saved){try{s.candles=saved;}catch(e1){}}}};wrappedSave.__b93c=true;wrappedSave.__orig=prevSave;sim.save=wrappedSave;}
var prevAuto=sim.autoSave;if(typeof prevAuto==='function'&&!prevAuto.__b93c){var wrappedAuto=function(){var s=sim.state;if(!s||!s.player)return prevAuto.apply(sim,arguments);var n=0;try{n=sim.getActiveSlot?sim.getActiveSlot():0;}catch(e0){n=0;}
if(n>=1&&n<=5&&sim._rev===sim._lastSavedRev&&sim._lastSavedSlot===n)return prevAuto.apply(sim,arguments);var saved=null;try{saved=packState(s);}catch(e){stats.errors++;stats.lastError='pack:'+String(e&&e.message||e).slice(0,160);saved=null;}
try{return prevAuto.apply(sim,arguments);}
finally{if(saved){try{s.candles=saved;}catch(e1){}}}};wrappedAuto.__b93c=true;wrappedAuto.__orig=prevAuto;sim.autoSave=wrappedAuto;}
var prevLoad=sim.load;if(typeof prevLoad==='function'&&!prevLoad.__b93c){var wrappedLoad=function(){var r=prevLoad.apply(sim,arguments);if(r){try{unpackState(sim.state);}catch(e){}}
return r;};wrappedLoad.__b93c=true;wrappedLoad.__orig=prevLoad;sim.load=wrappedLoad;}
var API={version:VERSION,pack:function(candles){return encode(candles);},unpack:function(packed){return decode(packed);},packState:packState,unpackState:unpackState,stats:function(){var o={};for(var k in stats)o[k]=stats[k];return o;},get last(){return last;},_tags:{tag:TAG,tf:TF,scales:SCALES}};sim.candlesCompactB93=API;sim.CANDLES_COMPACT_B93=API;root.RW_CANDLES_COMPACT_B93=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var INT=sim._int||{};var VERSION='DEPREC-DEEP-B99';if(sim.deprecDeepB99&&sim.deprecDeepB99.version===VERSION)return;var STATE_KEY='deprecDeepB99';var DAY=1440,YEAR=365.2425*DAY,MONTH=YEAR/12;function L(){return INT.L||root.RW_LIFE||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function nz(v,d){if(typeof v==='number'&&isFinite(v))return v;if(typeof v==='string'&&v.trim()!==''&&isFinite(+v))return+v;return d;}
function r2(v){return Math.round((+v||0)*100)/100;}
function pad2(n){return n<10?'0'+n:''+n;}
function hasOwn(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function zHash(str){try{return sim.zHash32?(sim.zHash32(String(str))>>>0):0;}catch(e){return 0;}}
function rand01(str){return zHash(str)/4294967296;}
function pushFeed(s,text,kind){try{if(sim.pushFeed)sim.pushFeed(s,text,kind);else if(INT.pushFeed)INT.pushFeed(s,text,kind);}catch(e){}}
function ledgerAdd(s,kind,label,amt,allowZero,detail){try{if(sim.ledgerAdd)return sim.ledgerAdd(s,kind,label,amt,!!allowZero,detail);if(INT.ledgerAdd)return INT.ledgerAdd(s,kind,label,amt,!!allowZero,detail);}catch(e){}
return null;}
function dtOf(clock){try{return sim.dt(clock);}catch(e){return{y:1970,m:1,d:1,dayKey:'1970-01-01'};}}
function ymOf(clock){var d=dtOf(clock);return d.y+'-'+pad2(d.m);}
function ok(x){var o={ok:true};if(x){for(var k in x)if(hasOwn(x,k))o[k]=x[k];}return o;}
function fail(msg){return{ok:false,msg:msg};}
function wonBigE135(v){const a=Math.abs(v),sg=v<0?'-':'';const g=Math.round(a/1e16);if(g>=1e4){const h=Math.floor(g/1e4),r=g%1e4;return sg+h.toLocaleString('ko-KR')+'해'+(r?' '+r.toLocaleString('ko-KR')+'경':'')+'원';}const x=a/1e16;return sg+(x>=100?g:Math.round(x*10)/10).toLocaleString('ko-KR')+'경원';}
function fmtWon(v){v=Math.round((+v||0)/((sim.currencyScaleNow)?sim.currencyScaleNow():1));var a=Math.abs(v);if(a>=1e16)return(v<0?'-':'')+wonBigE135(a);if(a>=1e12)return(v/1e12).toFixed(1)+'조원';if(a>=1e8)return(Math.round(v/1e8*10)/10)+'억원';if(a>=1e4)return Math.round(v/1e4).toLocaleString('ko-KR')+'만원';return v.toLocaleString('ko-KR')+'원';}
function priceIndexOf(s){try{var v=sim.priceIndexOf?sim.priceIndexOf(s):(s&&s.econ&&s.econ.priceIndex);if(typeof v==='number'&&isFinite(v)&&v>0)return Math.max(0.5,v);}catch(e){}
return 1;}
function macroCost(s){try{return(sim.macroCostMult?sim.macroCostMult(s):1)||1;}catch(e){return 1;}}
function econPriceMult(s){try{var e=sim.econOf?sim.econOf(s):(s&&s.econ);return nz(e&&e.priceMult,1)||1;}catch(e){return 1;}}
function priceOf(s,v){try{return sim.priceOf?sim.priceOf(s,v):Math.round(v*priceIndexOf(s));}catch(e){return Math.round(v*priceIndexOf(s));}}
function opsOf(b){try{return sim.ensureBizOps?sim.ensureBizOps(b):(b.ops||(b.ops={}));}catch(e){return b.ops||{};}}
function premiseOf(s,b){try{var arr=(s.player&&s.player.premises)||[];for(var i=0;i<arr.length;i++){if(arr[i]&&arr[i].uid===b.premise&&!arr[i].endedAt)return arr[i];}}catch(e){}
return null;}
function bizByUid(s,uid){var p=s&&s.player;if(!p||!Array.isArray(p.businesses))return null;for(var i=0;i<p.businesses.length;i++){var b=p.businesses[i];if(b&&b.uid===uid)return b;}
return null;}
function piAtClock(s,clock){var cur=priceIndexOf(s);var e=s&&s.econ;if(!e)return cur;var list=e.yearly||[];var y=dtOf(clock).y;for(var i=0;i<list.length;i++){var r=list[i];if(r&&r.y===y&&nz(r.priceIndex,0)>0)return Math.min(Math.max(0.5,nz(r.priceIndex,cur)),Math.max(cur,3.0));}
if(e.startClock!=null&&s.clock>e.startClock&&cur>1.0001){var frac=clamp((clock-e.startClock)/(s.clock-e.startClock),0,1);return clamp(1+(cur-1)*frac,0.5,Math.max(cur,3.0));}
return cur;}
var GROUPS={bldg:{key:'bldg',name:'건물·인테리어',icon:'🏢',life:60,salvage:0.10,uop:false,desc:'인테리어 5년 · 건물 25~40년 · 잔존 10~20%'},it:{key:'it',name:'IT·전자장비',icon:'💻',life:42,salvage:0.05,uop:true,desc:'3~4년 · 잔존 5%'},mach:{key:'mach',name:'기계·설비·제조라인',icon:'⚙️',life:108,salvage:0.10,uop:true,desc:'8~10년 · 잔존 10%'},veh:{key:'veh',name:'차량·운송장비',icon:'🚗',life:60,salvage:0.20,uop:true,desc:'5년 · 잔존 15~20%'},ship:{key:'ship',name:'선박·항공기',icon:'🚢',life:216,salvage:0.15,uop:true,desc:'15~20년 · 잔존 15%'},brand:{key:'brand',name:'브랜드·콘텐츠',icon:'✨',life:48,salvage:0.05,uop:false,desc:'메뉴·커리큘럼·브랜드 4년 · 잔존 5%'},life:{key:'life',name:'생활·명품·소품',icon:'👜',life:60,salvage:0.15,uop:false,desc:'카테고리별 노후화 · 보존 · 희소성 프리미엄'},land:{key:'land',name:'토지',icon:'🌍',life:0,salvage:0,uop:false,desc:'비상각 (0%)'}};var GROUP_ORDER=['bldg','it','mach','veh','ship','brand','life','land'];var METHOD_NAMES={sl:'정액법',db:'정률법',uop:'가동률법'};var METHOD_KEYS=['sl','db','uop'];var CD_DAYS={method:30,maint:90,reval:180};var MAINT_COST_RATE=0.015;var MAINT_CUT=0.20;var REVAL_MIN_RISE=0.05;var BASE_LIFE=60;function stateOf(s){if(!s||typeof s!=='object')return{v:1,biz:{},personal:{seen:{}},meta:{posts:0,lastYm:'',cumDelta:0,cumDep:0,cumShield:0,err:''}};var st=s[STATE_KEY];if(!st||typeof st!=='object')st=s[STATE_KEY]={v:1,biz:{},personal:{seen:{}},meta:{posts:0,lastYm:'',cumDelta:0,cumDep:0,cumShield:0,err:''}};if(st.v!==1)st.v=1;if(!st.biz||typeof st.biz!=='object')st.biz={};if(!st.personal||typeof st.personal!=='object')st.personal={seen:{}};if(!st.personal.seen||typeof st.personal.seen!=='object')st.personal.seen={};if(!st.meta||typeof st.meta!=='object')st.meta={posts:0,lastYm:'',cumDelta:0,cumDep:0,cumShield:0,err:''};if(!(st.meta.posts>=0))st.meta.posts=0;if(!(st.meta.cumDelta>=0))st.meta.cumDelta=0;if(!(st.meta.cumDep>=0))st.meta.cumDep=0;if(!(st.meta.cumShield>=0))st.meta.cumShield=0;if(typeof st.meta.lastYm!=='string')st.meta.lastYm='';if(typeof st.meta.err!=='string')st.meta.err='';return st;}
function newGroupRec(){return{method:'sl',methodAt:0,lots:[],revalAt:0,maintCut:0,maintAt:0,maintCount:0,replaceAt:0,replaceCount:0,bank:0,cumDelta:0,cumDep:0,lastPost:null};}
function groupState(st,uid,g){var rec=st.biz[uid];if(!rec||typeof rec!=='object')rec=st.biz[uid]={groups:{},lastPostYm:'',lastPost:null};if(!rec.groups||typeof rec.groups!=='object')rec.groups={};if(typeof rec.lastPostYm!=='string')rec.lastPostYm='';var gr=rec.groups[g];if(!gr||typeof gr!=='object')gr=rec.groups[g]=newGroupRec();if(gr.method!=='sl'&&gr.method!=='db'&&gr.method!=='uop')gr.method='sl';if(!Array.isArray(gr.lots))gr.lots=[];if(!(gr.methodAt>=0))gr.methodAt=0;if(!(gr.revalAt>=0))gr.revalAt=0;if(!(gr.maintCut>=0))gr.maintCut=0;if(gr.maintCut>0.6)gr.maintCut=0.6;if(!(gr.maintAt>=0))gr.maintAt=0;if(!(gr.maintCount>=0))gr.maintCount=0;if(!(gr.replaceAt>=0))gr.replaceAt=0;if(!(gr.replaceCount>=0))gr.replaceCount=0;if(!(gr.bank>=0))gr.bank=0;if(!(gr.cumDelta>=0))gr.cumDelta=0;if(!(gr.cumDep>=0))gr.cumDep=0;if(gr.lastPost===undefined)gr.lastPost=null;return gr;}
function ensure(s){return stateOf(s);}
function unlockInfo(s){try{var CM=sim.bizCostMarginB87;if(CM&&typeof CM.unlockInfo==='function')return CM.unlockInfo(s);}catch(e){}
return{unlocked:false,conds:[],hitCount:0};}
function bizParts(s,b,bt,now){var out=[];var pr=premiseOf(s,b);var ops=opsOf(b);var kind=String(ops.kind||'');if(pr&&pr.interior&&nz(pr.interior.spent,0)>0){var rAt=nz(pr.interior.readyAt,0);var atI=rAt>0?Math.min(now,rAt):now;out.push({key:'interior',g:'bldg',name:'상가 인테리어',nominal:Math.round(nz(pr.interior.spent,0)),cost:Math.round(nz(pr.interior.spent,0)),at:atI,life:60,salvage:0.10,scarcity:0,b87:true});}
var rm=Math.floor(clamp(nz(ops.remodel,0),0,10));for(var i=1;i<=rm;i++)out.push({key:'remodel'+i,g:'bldg',name:'리모델링 '+i+'단',nominal:15000000*i,cost:Math.round(priceOf(s,15000000*i)),at:now,life:60,salvage:0.10,scarcity:0,b87:true});var q=Math.floor(clamp(nz(ops.quality,0),0,10));var qBase=kind==='edu'?12000000:kind==='food'?6000000:kind==='retail'?8000000:kind==='service'?15000000:kind==='estate'?8000000:8000000;var qG=(kind==='food'||kind==='edu')?'brand':(kind==='retail'?'it':'bldg');var qName=kind==='food'?'메뉴 개발':kind==='edu'?'커리큘럼 개선':'품질·설비 개선';for(var j=1;j<=q;j++)out.push({key:'quality'+j,g:qG,name:qName+' '+j+'단',nominal:qBase*j,cost:Math.round(priceOf(s,qBase*j)),at:now,life:qG==='brand'?48:(qG==='it'?42:60),salvage:qG==='brand'?0.05:(qG==='it'?0.05:0.10),scarcity:0,b87:true});var rn=Math.floor(clamp(nz(ops.rnd,0),0,10));for(var k=1;k<=rn;k++)out.push({key:'rnd'+k,g:'it',name:'R&D·기술투자 '+k+'단',nominal:25000000*k,cost:Math.round(priceOf(s,25000000*k)),at:now,life:42,salvage:0.05,scarcity:0,b87:true});var ti=Math.round(nz(b.tierInvest,0));if(ti>0){var tg=(kind==='factory'||kind==='tech')?'mach':'bldg';out.push({key:'tierInvest',g:tg,name:'사업 확장·설비 투자',nominal:ti,cost:ti,at:now,life:tg==='mach'?108:120,salvage:0.10,scarcity:0,b87:false});}
return out;}
function syncBiz(s,b,bt,st){var now=s.clock||0;var pi=priceIndexOf(s);var rec=st.biz[b.uid];if(!rec||typeof rec!=='object')rec=st.biz[b.uid]={groups:{},lastPostYm:'',lastPost:null};if(!rec.groups||typeof rec.groups!=='object')rec.groups={};if(typeof rec.lastPostYm!=='string')rec.lastPostYm='';var parts=bizParts(s,b,bt,now);for(var i=0;i<parts.length;i++){var pt=parts[i];var gr=groupState(st,b.uid,pt.g);var found=null;for(var j=0;j<gr.lots.length;j++){var l=gr.lots[j];if(l&&l.key===pt.key){found=l;break;}}
if(!found){gr.lots.push({key:pt.key,name:pt.name,cost:pt.cost,cumCost:pt.cost,nominal:pt.nominal,piAt:pi,at:pt.at,life:pt.life,salvage:pt.salvage,scarcity:pt.scarcity||0,revalMult:1,retired:false,b87:!!pt.b87});}else{var prevN=nz(found.nominal,nz(found.cumCost,found.cost));if(pt.nominal>prevN+1){found.key=pt.key+'~'+Math.round(prevN);gr.lots.push({key:pt.key,name:pt.name+' (추가 투자)',cost:Math.max(1,pt.cost-nz(found.cost,0)),cumCost:pt.cost,nominal:pt.nominal,piAt:pi,at:pt.at,life:pt.life,salvage:pt.salvage,scarcity:pt.scarcity||0,revalMult:1,retired:false,b87:!!pt.b87});}}}
return rec;}
function depUnder(basis,salvageR,life,ageM,method,rate){var salvageV=Math.round(basis*salvageR);var dep=Math.max(0,basis-salvageV);var a=Math.max(0,ageM);if(!(life>0))return{book:basis,cumDep:0,depMonth:0,salvageV:salvageV,depreciable:0};if(method==='db'){var lifeY=Math.max(0.5,life/12);var mr=Math.min(1/12,(2/lifeY)/12);var b0=Math.max(salvageV,basis*Math.pow(1-mr,a));var b1=Math.max(salvageV,basis*Math.pow(1-mr,a+1));var bb0=Math.round(b0);return{book:bb0,cumDep:Math.max(0,basis-bb0),depMonth:Math.max(0,Math.round(b0-b1)),salvageV:salvageV,depreciable:dep};}
if(method==='uop'){var rr=clamp(rate==null?1:rate,0.2,1.6);var f0=Math.min(1,(a/life)*rr);var f1=Math.min(1,((a+1)/life)*rr);var cd=Math.round(dep*f0);return{book:basis-cd,cumDep:cd,depMonth:Math.max(0,Math.round(dep*(f1-f0))),salvageV:salvageV,depreciable:dep};}
var f=Math.min(1,a/life);var c2=Math.round(dep*f);return{book:basis-c2,cumDep:c2,depMonth:(a<life)?Math.round(dep/life):0,salvageV:salvageV,depreciable:dep};}
function lotMetric(s,lot,method,gr,now,util){var pi=priceIndexOf(s);var cost=Math.max(0,nz(lot.cost,0));var ageM=Math.max(0,(now-nz(lot.at,now))/MONTH);var life=Math.max(0,nz(lot.life,60));var salvageR=clamp(nz(lot.salvage,0.1),0,1);var piAt=Math.max(0.01,nz(lot.piAt,pi));var piRatio=pi/piAt;var scarcityF=Math.pow(1+clamp(nz(lot.scarcity,0),0,0.1),ageM/12);var replCost=Math.round(cost*piRatio*scarcityF);var revalMult=Math.max(1,nz(lot.revalMult,1));var basis=Math.round(cost*revalMult);var cut=clamp(nz(gr&&gr.maintCut,0),0,0.6);var wear=life>0?Math.max(0,ageM/life-cut):0;var effAge=wear*life;var aged=life>0&&wear>=0.8;var upkeepMult=1+(wear>0.8?Math.min(0.5,(wear-0.8)*1.5):0);var out={ageM:ageM,life:life,salvageR:salvageR,cost:cost,piAt:piAt,piRatio:piRatio,scarcityF:scarcityF,replCost:replCost,basis:basis,wear:wear,effAge:effAge,aged:aged,upkeepMult:upkeepMult,cut:cut};if(life<=0){out.book=basis;out.cumDep=0;out.depMonth=0;out.salvageV=basis;out.depreciable=0;out.retired=!!lot.retired;return out;}
if(lot.retired){out.book=0;out.cumDep=basis;out.depMonth=0;out.salvageV=Math.round(basis*salvageR);out.depreciable=Math.max(0,basis-out.salvageV);out.wear=1;out.aged=true;out.retired=true;return out;}
var hasRev=nz(lot.revalAtAge,-1)>=0&&revalMult>1.0001;if(hasRev){var revAge=Math.max(0,nz(lot.revalAtAge,0));var dt=Math.max(0,effAge-revAge);var rem=Math.max(1,life-Math.min(life-1,revAge));var d2=depUnder(basis,salvageR,rem,dt,method,util);var prevCum=Math.max(0,nz(lot.revalPrevCum,0));out.book=Math.max(Math.round(basis*salvageR),d2.book);out.cumDep=prevCum+Math.max(0,basis-d2.book);out.depMonth=d2.depMonth;out.salvageV=d2.salvageV;out.depreciable=d2.depreciable;}else{var d0=depUnder(basis,salvageR,life,effAge,method,util);out.book=d0.book;out.cumDep=d0.cumDep;out.depMonth=d0.depMonth;out.salvageV=d0.salvageV;out.depreciable=d0.depreciable;}
out.book=clamp(out.book,0,basis);out.revalSurplus=Math.max(0,round0(nz(lot.revalSurplus,0)));if(out.revalSurplus===0&&revalMult>1.0001)out.revalSurplus=Math.max(0,basis-cost);return out;}
function round0(v){return Math.round(+v||0);}
function bizResaleFactor(wear){return clamp(0.75-Math.max(0,wear-0.3)*0.5,0.15,0.75);}
function utilizationOf(s,b,bt,A){var base=0;try{base=sim.bizBaseRev?sim.bizBaseRev(s,bt):0;}catch(e){base=0;}
var rev=A?nz(A.revEff!=null?A.revEff:A.rev,0):nz(b.lastRev,0);var ratio=base>0?rev/base:0.9;var q=nz(opsOf(b).quality,0)/5;var u=0.55+0.35*clamp(ratio,0,1.6)+0.15*clamp(q,0,1);return Math.round(clamp(u,0.5,1.5)*100)/100;}
function taxRateOf(s,b,bt){try{if(b&&b.corpJuris){if(b.corpJuris.kind==='haven'||b.corpJuris.kind==='freezone')return 0;if(b.corpJuris.kind==='us'&&typeof b.corpJuris.taxRate==='number')return clamp(b.corpJuris.taxRate/100*1.1,0,0.4);}}catch(e){}
return(b&&b.regType==='법인')?0.10:0.15;}
function taxRateName(b){return(b&&b.regType==='법인')?'법인세':'종소세';}
function computeBizDetail(s,b,bt,st,opts){if(!s||!b||!bt)return{ok:false};opts=opts||{};var now=s.clock||0;var pi=priceIndexOf(s);syncBiz(s,b,bt,st);var rec=st.biz[b.uid]||{groups:{}};var CM=sim.bizCostMarginB87;var A=null;try{if(CM&&CM.analyze)A=CM.analyze(s,b,bt);}catch(e){A=null;}
var util=utilizationOf(s,b,bt,A);var parts=bizParts(s,b,bt,now);var origInvTotal=0;var origInvBy={};for(var i=0;i<parts.length;i++){if(!parts[i].b87)continue;var iv=Math.round(parts[i].cost*pi/Math.max(0.01,pi));origInvTotal+=iv;origInvBy[parts[i].g]=(origInvBy[parts[i].g]||0)+iv;}
var snapYm=(A&&A.ym)?A.ym:ymOf(now);var L89=sim.bizCostLedgerB89;var row=null;try{if(L89&&L89.rowOf)row=L89.rowOf(s,b.uid,snapYm);}catch(e){row=null;}
var baseDep=row?Math.max(0,Math.round(nz(row.dep,0))):(A?Math.max(0,Math.round(nz(A.dep,0))):0);var snap=null;try{var cmRec=CM&&CM.recOf?CM.recOf(s,b.uid):null;snap=cmRec&&cmRec.last;}catch(e2){snap=null;}
var effTax=taxRateOf(s,b,bt);var effTaxLabel=taxRateName(b);var groups=[];var sumHist=0,sumBasis=0,sumBook=0,sumRepl=0,sumMonthDep=0,sumDelta=0,sumRevalSurplus=0,wearW=0,sumGap=0,sumProceeds=0,sumGain=0;for(var gi=0;gi<GROUP_ORDER.length;gi++){var gk=GROUP_ORDER[gi];var gr=rec.groups&&rec.groups[gk];if(!gr||!Array.isArray(gr.lots))continue;var active=[];for(var li=0;li<gr.lots.length;li++){if(gr.lots[li]&&!gr.lots[li].retired)active.push(gr.lots[li]);}
if(!active.length)continue;var gm=GROUPS[gk];var gHist=0,gBasis=0,gBook=0,gRepl=0,gMonthDep=0,gWearW=0,gReval=0,gProceeds=0,gGain=0,gLifeW=0,gSalvW=0;var lotsOut=[];var weightedLife=0;for(var ai=0;ai<active.length;ai++){var lot=active[ai];var lm=lotMetric(s,lot,gr.method,gr,now,util);var proceeds=gk==='land'?Math.round(lm.replCost*0.95):Math.round(lm.book*bizResaleFactor(lm.wear));var gain=proceeds-lm.book;gHist+=lm.cost;gBasis+=lm.basis;gBook+=lm.book;gRepl+=lm.replCost;gMonthDep+=lm.depMonth;gWearW+=lm.wear*lm.cost;gReval+=lm.revalSurplus;gProceeds+=proceeds;gGain+=gain;weightedLife+=lm.life*lm.cost;gSalvW+=lm.salvageR*lm.cost;lotsOut.push({key:lot.key,name:lot.name,histCost:lm.cost,basis:lm.basis,book:lm.book,replCost:lm.replCost,ageMonths:Math.round(lm.ageM),life:lm.life,salvageRate:lm.salvageR,wear:Math.round(lm.wear*1000)/10,wearPct:Math.round(lm.wear*100),aged:lm.aged,depMonth:lm.depMonth,cumDep:lm.cumDep,revalSurplus:lm.revalSurplus,retired:false,proceeds:proceeds,gain:gain,upkeepMult:Math.round(lm.upkeepMult*100)/100});}
var share=origInvTotal>0?(origInvBy[gk]||0)/origInvTotal:0;var gBase=Math.round(baseDep*share);var gDeltaPrev=Math.max(0,Math.round(gMonthDep-gBase));var wear=gHist>0?gWearW/gHist:0;var gap=gRepl-gBook;var agedAny=lotsOut.some(function(x){return x.aged;});var upkeepMultMax=1;lotsOut.forEach(function(x){if(x.upkeepMult>upkeepMultMax)upkeepMultMax=x.upkeepMult;});var upkeepExtra=Math.round(gRepl*MAINT_COST_RATE*(upkeepMultMax-1));var lifeAvg=gHist>0?weightedLife/gHist:gm.life;var salvAvg=gHist>0?gSalvW/gHist:gm.salvage;var cdM=Math.max(0,Math.ceil((nz(gr.methodAt,0)+CD_DAYS.method*DAY-now)/DAY));var cdMt=Math.max(0,Math.ceil((nz(gr.maintAt,0)+CD_DAYS.maint*DAY-now)/DAY));var cdRv=Math.max(0,Math.ceil((nz(gr.revalAt,0)+CD_DAYS.reval*DAY-now)/DAY));var maintCost=Math.max(100000,Math.round(gRepl*MAINT_COST_RATE));var methods={};for(var mi=0;mi<METHOD_KEYS.length;mi++){var mk=METHOD_KEYS[mi];var allowedM=true,reasonM='';if(!gm.uop&&mk==='uop'){allowedM=false;reasonM='이 자산군은 가동률법 대상이 아닙니다';}
if(mk===gr.method){allowedM=false;reasonM='이미 적용 중';}
else if(cdM>0){allowedM=false;reasonM='쿨다운 '+cdM+'일';}
methods[mk]={key:mk,name:METHOD_NAMES[mk],allowed:allowedM,reason:reasonM};}
var canMaint=true,maintReason='';if(gk==='land'){canMaint=false;maintReason='토지는 비상각 — 유지 대상 아님';}
else if(gr.maintCut>=0.6-1e-9){canMaint=false;maintReason='유지 한도 도달 (내용연수 60% 회복)';}
else if(wear<0.5){canMaint=false;maintReason='노후도 50% 미만 — 유지 대상 아님';}
else if(cdMt>0){canMaint=false;maintReason='쿨다운 '+cdMt+'일';}
else if(nz(s.player.cash,0)<maintCost){canMaint=false;maintReason='현금 부족 ('+fmtWon(maintCost)+')';}
var canReplace=true,replaceReason='';if(gk==='land'){canReplace=false;replaceReason='토지는 비상각 — 교체 대상 아님';}
else if(wear<0.8){canReplace=false;replaceReason='노후도 80% 미만 — 교체 대상 아님';}
else if(nz(s.player.cash,0)<gRepl){canReplace=false;replaceReason='현금 부족 ('+fmtWon(gRepl)+')';}
var revalRise=gHist>0?(gRepl/gBasis):1;var canReval=true,revalReason='';if(gk==='land'){canReval=false;revalReason='토지는 비평가 대상(원가 유지)';}
else if(revalRise<1+REVAL_MIN_RISE-1e-9){canReval=false;revalReason='대체원가 상승 5% 미만 — 재평가 불필요';}
else if(cdRv>0){canReval=false;revalReason='쿨다운 '+cdRv+'일';}
var revalSurplusIf=canReval?Math.round(gRepl-gBasis):Math.round(gRepl-gBasis);var deltaApplied=(rec.lastPost&&rec.lastPost.groups&&rec.lastPost.groups[gk])?nz(rec.lastPost.groups[gk].delta,0):null;groups.push({key:gk,name:gm.name,icon:gm.icon,desc:gm.desc,uop:gm.uop,method:gr.method,methodName:METHOD_NAMES[gr.method],methodCdDays:cdM,methods:methods,histCost:gHist,basis:gBasis,book:gBook,revalSurplus:gReval,replCost:gRepl,gap:gap,replFactor:gHist>0?Math.round(gRepl/gHist*1000)/1000:1,monthDep:gMonthDep,baseDep:gBase,deltaPreview:gDeltaPrev,deltaApplied:deltaApplied,life:Math.round(lifeAvg),lifeFix:lifeAvg,salvage:Math.round(salvAvg*1000)/1000,wear:wear,wearPct:Math.round(wear*100),aged:agedAny,upkeepMult:upkeepMultMax,upkeepExtra:upkeepExtra,util:gm.uop?util:null,maintCost:maintCost,maintCut:nz(gr.maintCut,0),maintCount:nz(gr.maintCount,0),maintAt:nz(gr.maintAt,0),maintCdDays:cdMt,canMaint:canMaint,maintReason:maintReason,replaceCost:gRepl,replaceAt:nz(gr.replaceAt,0),replaceCount:nz(gr.replaceCount,0),canReplace:canReplace,replaceReason:replaceReason,revalAt:nz(gr.revalAt,0),revalCdDays:cdRv,canReval:canReval,revalReason:revalReason,revalRise:revalRise,revalSurplusIf:revalSurplusIf,cumDelta:nz(gr.cumDelta,0),bank:nz(gr.bank,0),cumDep:nz(gr.cumDep,0),proceeds:gProceeds,gain:gGain,lots:lotsOut});sumHist+=gHist;sumBasis+=gBasis;sumBook+=gBook;sumRepl+=gRepl;sumMonthDep+=gMonthDep;sumDelta+=gDeltaPrev;sumRevalSurplus+=gReval;wearW+=gWearW;sumGap+=gap;sumProceeds+=gProceeds;sumGain+=gGain;}
var wearAvg=sumHist>0?wearW/sumHist:0;var deltaMonth=0;if(rec.lastPost&&rec.lastPost.ym===snapYm)deltaMonth=nz(rec.lastPost.delta,0);else deltaMonth=sumDelta;var depTotal=Math.max(0,baseDep+Math.max(0,deltaMonth));var taxShield=Math.round(depTotal*effTax);var net=A?nz(A.net,0):0;var realNet=Math.round(net/Math.max(0.01,pi));var realROA=(sumBook>0)?Math.round((net*12/Math.max(0.01,pi))/sumBook*1000)/10:null;var equity=(A&&A.invest&&A.invest.equity)?nz(A.invest.equity,0):0;var realROE=equity>0?Math.round((net*12/Math.max(0.01,pi))/equity*1000)/10:null;var ocf=Math.round(net+depTotal);var summary={ok:true,uid:b.uid,name:b.name,ym:snapYm,at:now,pi:Math.round(pi*1000)/1000,util:util,baseDep:baseDep,deltaMonth:deltaMonth,depTotal:depTotal,monthDep:sumMonthDep,effTax:Math.round(effTax*1000)/10,effTaxName:effTaxLabel,taxShield:taxShield,ocf:ocf,realNet:realNet,realROA:realROA,realROE:realROE,histCost:sumHist,basis:sumBasis,book:sumBook,replCost:sumRepl,revalSurplus:sumRevalSurplus,gap:sumGap,wear:wearAvg,wearPct:Math.round(wearAvg*100),proceeds:sumProceeds,gain:sumGain,posted:!!(row&&rec.lastPostYm===snapYm),lastPost:rec.lastPost||null,groups:groups,cumNet:nz(rec.cumNet,0),cumApplied:nz(rec.cumApplied,0),cumCredit:nz(rec.cumCredit,0)};return summary;}
function touchSeen(st,id,defAt,now){var seen=st.personal.seen[id];if(!seen||typeof seen!=='object')seen=st.personal.seen[id]={at:(defAt!=null?defAt:now)};else{if(typeof seen.at!=='number'||!isFinite(seen.at))seen.at=(defAt!=null?defAt:now);}
return seen;}
function personalAssets(s,st){var p=s&&s.player;if(!p)return[];var L0=L();var out=[];var now=s.clock||0;var pi=priceIndexOf(s);var pm=econPriceMult(s);try{var owned=(p.vehicles&&p.vehicles.owned)||[];for(var i=0;i<owned.length;i++){var vid=owned[i];if(!vid||vid==='none')continue;var vd=(L0.VEHICLE_MAP||{})[vid];if(!vd||!(vd.price>0))continue;var acq=(p.vehicles.acquired&&p.vehicles.acquired[vid])||null;var seenV=touchSeen(st,'veh:'+vid,acq!=null?acq:now,now);var atV=acq!=null?acq:seenV.at;var piV=piAtClock(s,atV);var isCarV=!!vd.isCar;out.push({id:'veh:'+vid,group:'veh',name:vd.name||vd.model||vid,icon:'🚗',histCost:Math.round(vd.price*pm*piV),at:atV,piAt:piV,life:isCarV?60:48,salvage:isCarV?0.20:0.15,scarcity:0,kind:'vehicle',ref:vd});}}catch(e1){}
try{var sea=s.x3&&s.x3.sea;(sea&&sea.ships||[]).forEach(function(sh){if(!sh||sh.owner==='lease'||sh.status==='building')return;var def=null;try{def=sim.shipClassOf?sim.shipClassOf(sh):null;}catch(eS){def=null;}
var cost=nz(sh.cost,def?priceOf(s,def.cost):0);if(!(cost>0))return;var at=nz(sh.at,now-Math.max(0,nz(sh.age,0))*30.44*DAY);touchSeen(st,'ship:'+(sh.uid||sh.name||'k'),at,now);var piS=piAtClock(s,at);out.push({id:'ship:'+(sh.uid||sh.name||'k'),group:'ship',name:sh.name||'선박',icon:'🚢',histCost:Math.round(cost),at:at,piAt:piS,life:216,salvage:0.15,scarcity:0,kind:'ship',ref:sh});});}catch(e2){}
try{var a=s.x3&&s.x3.air;if(a&&a.vipJet){var jd=((L0.AIR&&L0.AIR.vipJets)||[]).filter(function(x){return x.id===a.vipJet;})[0];if(jd){var atJ=nz(a.vipJetAt,now);var piJ=piAtClock(s,atJ);out.push({id:'jet:'+jd.id,group:'ship',name:jd.name,icon:'🛩️',histCost:Math.round(jd.cost*pm*piJ),at:atJ,piAt:piJ,life:240,salvage:0.15,scarcity:0,kind:'jet',ref:jd});}}}catch(e3){}
try{var f=s.x3&&s.x3.farm;if(f){(f.plots||[]).forEach(function(pl){if(!pl||!pl.fac||!(pl.fac.cost>0))return;var fd=null;try{fd=sim.farmFacOf?sim.farmFacOf(pl.fac.id):null;}catch(eF){fd=null;}
var at=nz(pl.fac.at,now);var piF=piAtClock(s,at);out.push({id:'fac:'+(pl.uid||pl.fac.id),group:'bldg',name:(fd&&fd.name)||pl.fac.id||'농업 시설',icon:'🏗️',histCost:Math.round(pl.fac.cost),at:at,piAt:piF,life:300,salvage:0.15,scarcity:0,kind:'fac',ref:fd});});(f.machines||[]).forEach(function(mc,idx){var md=null;try{md=sim.farmMachineOf?sim.farmMachineOf(mc&&mc.id):null;}catch(eM){md=null;}
if(!md)return;var at=nz(mc.at,now);var piM=piAtClock(s,at);touchSeen(st,'fm:'+(mc.uid||mc.id||idx),at,now);out.push({id:'fm:'+(mc.uid||mc.id||idx),group:'mach',name:md.name||'농기계',icon:'🚜',histCost:Math.round((md.cost||0)*pm*piM),at:at,piAt:piM,life:96,salvage:0.10,scarcity:0,kind:'fmachine',ref:md});});(f.vessels||[]).forEach(function(v,idx){var it=null;try{it=sim.farmItemOf?sim.farmItemOf(v&&v.itemId):null;}catch(eV){it=null;}
var vu=it&&it.vessel;if(!vu)return;var at=nz(v.at,now);var piV2=piAtClock(s,at);out.push({id:'fv:'+idx,group:'ship',name:(it.name||'어선'),icon:'🎣',histCost:Math.round((vu.equipCost||0)*pm*piV2),at:at,piAt:piV2,life:180,salvage:0.15,scarcity:0,kind:'fvessel',ref:{vu:vu,it:it}});});}}catch(e4){}
try{(p.homes||[]).forEach(function(h){if(!h||h.mode!=='owned'||h.owner!=='me')return;var price=nz(h.purchasePrice,0);if(!(price>0))price=nz(h.costBasis,0);if(!(price>0))return;var atH=nz(h.acquiredAt,now);var piH=piAtClock(s,atH);var yNow=dtOf(now).y;var builtY=nz(h.builtYear,0);var ageY=builtY>1900?Math.max(0,yNow-builtY):Math.max(0,(now-atH)/YEAR);var atB=Math.max(0,now-ageY*YEAR);var costB=Math.round(price*0.45);var costL=price-costB;if(costB>0)out.push({id:'homeB:'+h.uid,group:'bldg',name:(h.name||'주택')+' 건물분',icon:'🏠',histCost:costB,at:atB,piAt:piAtClock(s,atB),life:360,salvage:0.20,scarcity:0,kind:'homeB'});if(costL>0)out.push({id:'homeL:'+h.uid,group:'land',name:(h.name||'주택')+' 토지분',icon:'🏞️',histCost:costL,at:atH,piAt:piH,life:0,salvage:0,scarcity:0,kind:'land'});});var myReg=Object.keys((s.zones&&s.zones.myRegions)||{});for(var ri=0;ri<myReg.length;ri++){var rid=myReg[ri];var rs=s.regions&&s.regions[rid];if(!rs||!rs.plots)continue;for(var pid in rs.plots){if(!hasOwn(rs.plots,pid))continue;var st0=rs.plots[pid];if(!st0||st0.owner!=='me')continue;var bCost=nz(st0.buildCost,0)+nz(st0.qualitySpent,0);var lCost=nz(st0.buyPrice,0);if(bCost>0)out.push({id:'plotB:'+rid+':'+pid,group:'bldg',name:'부지 건물 '+pid,icon:'🏗️',histCost:Math.round(bCost),at:nz(st0.builtAt,now),piAt:piAtClock(s,nz(st0.builtAt,now)),life:360,salvage:0.20,scarcity:0,kind:'plotB'});if(lCost>0)out.push({id:'plotL:'+rid+':'+pid,group:'land',name:'부지 토지 '+pid,icon:'🌍',histCost:Math.round(lCost),at:now,piAt:pi,life:0,salvage:0,scarcity:0,kind:'land'});}}
(p.properties||[]).forEach(function(pr,idx){var v=nz(pr.paid,0)||nz(pr.value,0)||nz(pr.appraised,0);if(!(v>0))return;out.push({id:'prop:'+(pr.uid||idx),group:'land',name:'경매 낙찰 '+(pr.name||'부동산'),icon:'🌍',histCost:Math.round(v),at:nz(pr.at,now),piAt:piAtClock(s,nz(pr.at,now)),life:0,salvage:0,scarcity:0,kind:'land'});});}catch(e5){}
try{(p.clothes&&p.clothes.owned||[]).forEach(function(cid){var cl=(L0.CLOTHES_MAP||{})[cid];if(!cl)return;var seen=touchSeen(st,'cl:'+cid,now,now);var grade=nz(cl.grade,0);var cfg=grade<=1?{life:24,salvage:0.05,scarcity:0}:grade===2?{life:36,salvage:0.10,scarcity:0}:grade===3?{life:48,salvage:0.15,scarcity:0}:grade===4?{life:72,salvage:0.30,scarcity:0.02}:{life:96,salvage:0.40,scarcity:0.04};out.push({id:'cl:'+cid,group:'life',name:cl.name,icon:'👔',histCost:Math.round(cl.price),at:seen.at,piAt:piNowForSeen(s,seen),life:cfg.life,salvage:cfg.salvage,scarcity:cfg.scarcity,kind:'clothes',grade:grade});});}catch(e6){}
try{var hi=p.houseInterior;var counts={};if(hi&&Array.isArray(hi.items))hi.items.forEach(function(it){if(it&&it.id)counts[it.id]=(counts[it.id]||0)+1;});if(hi&&hi.storage)Object.keys(hi.storage).forEach(function(id){var n=nz(hi.storage[id],0);if(n>0)counts[id]=(counts[id]||0)+Math.floor(n);});if(!Object.keys(counts).length&&p.housing&&Array.isArray(p.housing.furniture))p.housing.furniture.forEach(function(id){counts[id]=(counts[id]||0)+1;});Object.keys(counts).forEach(function(fid){var def=(L0.HOUSE_FURN_MAP||{})[fid]||((L0.FURNITURE||[]).filter(function(x){return x.id===fid;})[0]);if(!def||!(def.price>0))return;var isElec=['tv','pc','console','aircon','sound','coffee','fridge','washer','gaming_desk'].indexOf(fid)>=0;var seen=touchSeen(st,'fur:'+fid,now,now);for(var k=0;k<counts[fid];k++)out.push({id:'fur:'+fid+(counts[fid]>1?'#'+k:''),group:isElec?'it':'life',name:def.name,icon:def.icon||'🪑',histCost:Math.round(def.price),at:seen.at,piAt:piNowForSeen(s,seen),life:isElec?48:84,salvage:isElec?0.05:0.20,scarcity:0,kind:'furniture'});});}catch(e7){}
return out;}
function piNowForSeen(s,seen){return piAtClock(s,seen&&seen.at!=null?seen.at:(s.clock||0));}
function personalProceeds(s,a,m){try{if(a.kind==='vehicle'&&a.ref){if(a.ref.isCar&&sim.vehicleResaleValue)return Math.round(nz(sim.vehicleResaleValue(s,a.ref).proceeds,m.book));return Math.round(a.ref.price*0.4);}
if(a.kind==='ship'&&a.ref&&sim.shipFairValue)return Math.max(0,Math.round(sim.shipFairValue(s,a.ref)));if(a.kind==='jet'&&a.ref)return Math.round(a.ref.cost*Math.max(0.35,1-0.05*(m.ageM/12)));if(a.kind==='fac')return Math.round(a.histCost*Math.max(0.2,1-0.08*(m.ageM/12)));if(a.kind==='fmachine'&&a.ref)return Math.round(priceOf(s,a.ref.cost||0)*Math.max(0.15,1-0.12*(m.ageM/12)));if(a.kind==='fvessel'&&a.ref&&a.ref.vu)return Math.round(priceOf(s,a.ref.vu.equipCost||0)*Math.max(0.2,1-0.10*(m.ageM/12)));if(a.kind==='land')return Math.round(m.replCost*0.95);if(a.kind==='homeB'||a.kind==='plotB')return Math.round(m.book*0.85);if(a.scarcity>0)return Math.round(m.replCost*clamp(0.45+0.35*(1-Math.min(1,m.wear)),0.3,0.85));return Math.round(m.book*clamp(0.7-Math.max(0,m.wear-0.3)*0.5,0.15,0.7));}catch(e){return 0;}}
function personalDetail(s){var st=stateOf(s);var now=s.clock||0;var list=personalAssets(s,st);var items=[];var sum={histCost:0,basis:0,book:0,replCost:0,monthDep:0,wearW:0,gap:0,proceeds:0,gain:0};for(var i=0;i<list.length;i++){var a=list[i];var gr={maintCut:0};var lotIn={cost:a.histCost,at:a.at,piAt:a.piAt,life:a.life,salvage:a.salvage,scarcity:a.scarcity,retired:false};var m=lotMetric(s,lotIn,'sl',gr,now,1);var proceeds=personalProceeds(s,a,m);var gain=proceeds-m.book;items.push({id:a.id,group:a.group,groupName:GROUPS[a.group].name,icon:a.icon,name:a.name,kind:a.kind,histCost:m.cost,basis:m.basis,book:m.book,replCost:m.replCost,ageMonths:Math.round(m.ageM),life:m.life,salvageRate:m.salvageR,wearPct:Math.round(m.wear*100),wear:Math.round(m.wear*1000)/10,aged:m.aged,depMonth:m.depMonth,cumDep:m.cumDep,gap:m.replCost-m.book,proceeds:proceeds,gain:gain,scarcity:nz(a.scarcity,0),method:'sl',methodName:METHOD_NAMES.sl});sum.histCost+=m.cost;sum.basis+=m.basis;sum.book+=m.book;sum.replCost+=m.replCost;sum.monthDep+=m.depMonth;sum.wearW+=m.wear*m.cost;sum.gap+=(m.replCost-m.book);sum.proceeds+=proceeds;sum.gain+=gain;}
var groups=[];for(var gi=0;gi<GROUP_ORDER.length;gi++){var gk=GROUP_ORDER[gi];var its=items.filter(function(x){return x.group===gk;});if(!its.length)continue;groups.push({key:gk,name:GROUPS[gk].name,icon:GROUPS[gk].icon,assets:its});}
return{ok:true,count:items.length,items:items,groups:groups,kpi:{histCost:sum.histCost,basis:sum.basis,book:sum.book,replCost:sum.replCost,monthDep:sum.monthDep,wear:sum.histCost>0?sum.wearW/sum.histCost:0,wearPct:sum.histCost>0?Math.round(sum.wearW/sum.histCost*100):0,gap:sum.gap,proceeds:sum.proceeds,gain:sum.gain}};}
function bizDetail(s,uid){if(!s||!s.player)return{ok:false};var b=bizByUid(s,uid);if(!b)return{ok:false};var bt=(L().BIZ_MAP||{})[b.typeId];if(!bt)return{ok:false};var st=stateOf(s);var D=computeBizDetail(s,b,bt,st);var list=(s.player.businesses||[]).filter(function(x){return x&&!x.seized;});D.isFirstBiz=!!(list[0]&&list[0].uid===uid);return D;}
function isFirstBiz(s,uid){var list=(s.player&&s.player.businesses||[]).filter(function(x){return x&&!x.seized;});return!!(list[0]&&list[0].uid===uid);}
function overview(s){if(!s||!s.player)return{ok:false};var st=stateOf(s);var p=s.player;var list=(p.businesses||[]).filter(function(x){return x&&!x.seized&&!x.listedFinance;});var bizRows=[];var tot={histCost:0,book:0,replCost:0,monthDep:0,baseDep:0,delta:0,taxShield:0,wearW:0,gap:0,gain:0};for(var i=0;i<list.length;i++){var b=list[i];var bt=(L().BIZ_MAP||{})[b.typeId];if(!bt)continue;var D=computeBizDetail(s,b,bt,st);if(!D.ok)continue;bizRows.push({uid:b.uid,name:b.name,histCost:D.histCost,book:D.book,replCost:D.replCost,monthDep:D.monthDep,baseDep:D.baseDep,deltaMonth:D.deltaMonth,taxShield:D.taxShield,wearPct:D.wearPct,gap:D.gap,gain:D.gain});tot.histCost+=D.histCost;tot.book+=D.book;tot.replCost+=D.replCost;tot.monthDep+=D.monthDep;tot.baseDep+=D.baseDep;tot.delta+=D.deltaMonth;tot.taxShield+=D.taxShield;tot.wearW+=D.wear*D.histCost;tot.gap+=D.gap;tot.gain+=D.gain;}
var P=personalDetail(s);tot.histCost+=P.kpi.histCost;tot.book+=P.kpi.book;tot.replCost+=P.kpi.replCost;tot.monthDep+=P.kpi.monthDep;tot.wearW+=P.kpi.wear*P.kpi.histCost;tot.gap+=P.kpi.gap;tot.gain+=P.kpi.gain;return{ok:true,pi:Math.round(priceIndexOf(s)*1000)/1000,biz:bizRows,personal:P,totals:{histCost:tot.histCost,book:tot.book,replCost:tot.replCost,monthDep:tot.monthDep,baseDep:tot.baseDep,delta:tot.delta,taxShield:tot.taxShield,wearPct:tot.histCost>0?Math.round(tot.wearW/tot.histCost*100):0,gap:tot.gap,gain:tot.gain}};}
function previewAction(s,kind,uid,g,arg){if(!s||!s.player)return fail('게임 상태를 불러올 수 없습니다');var ui=unlockInfo(s);if(!ui.unlocked)return fail('🔒 심화 원가·마진 분석 미해금 — 해금 조건 5가지 중 1개를 충족하세요');var b=bizByUid(s,uid);if(!b)return fail('사업체를 찾을 수 없습니다');if(b.seized)return fail('폐쇄·압류된 사업체는 처리할 수 없습니다');var bt=(L().BIZ_MAP||{})[b.typeId];if(!bt)return fail('업종 정보를 찾을 수 없습니다');var D=computeBizDetail(s,b,bt,stateOf(s));if(!D.ok)return fail('감가상각 정보를 계산할 수 없습니다');var G=null;for(var i=0;i<D.groups.length;i++){if(D.groups[i].key===g){G=D.groups[i];break;}}
if(!G)return fail('자산군을 찾을 수 없습니다');var now=s.clock||0;if(kind==='b99Method'){var mk=String(arg||'');if(METHOD_KEYS.indexOf(mk)<0)return fail('알 수 없는 상각 방법입니다');var mm=G.methods[mk]||{allowed:false,reason:'적용할 수 없습니다'};return ok({kind:kind,group:g,arg:mk,allowed:!!mm.allowed,reason:mm.reason||'',cost:0,curMethod:G.method,nextMethod:mk,cdDays:G.methodCdDays});}
if(kind==='b99Maint'){return ok({kind:kind,group:g,allowed:!!G.canMaint,reason:G.maintReason||'',cost:G.maintCost,cdDays:G.maintCdDays,wearPct:G.wearPct,cutAfter:Math.min(0.6,G.maintCut+MAINT_CUT)});}
if(kind==='b99Replace'){return ok({kind:kind,group:g,allowed:!!G.canReplace,reason:G.replaceReason||'',cost:G.replaceCost,wearPct:G.wearPct});}
if(kind==='b99Reval'){return ok({kind:kind,group:g,allowed:!!G.canReval,reason:G.revalReason||'',cost:0,cdDays:G.revalCdDays,surplusIf:G.revalSurplusIf,risePct:Math.round((G.revalRise-1)*1000)/10});}
return fail('알 수 없는 액션입니다');}
function act(s,kind,uid,g,arg){var pv=previewAction(s,kind,uid,g,arg);if(!pv.ok)return fail(pv.msg||'처리할 수 없습니다');if(!pv.allowed)return fail(pv.reason||'지금은 처리할 수 없습니다');var p=s.player;var b=bizByUid(s,uid);var bt=(L().BIZ_MAP||{})[b.typeId];var st=stateOf(s);var now=s.clock||0;var pi=priceIndexOf(s);syncBiz(s,b,bt,st);var rec=st.biz[b.uid]||{groups:{}};var gr=groupState(st,b.uid,g);var gm=GROUPS[g]||{name:g};if(kind==='b99Method'){var mk=String(arg||'');gr.method=mk;gr.methodAt=now;pushFeed(s,'📉 '+b.name+' · '+gm.name+' 상각 방법 → '+METHOD_NAMES[mk]+' (차액만 다음 정산(5일)부터 반영)','info');return ok({lv:mk,msg:'📉 '+gm.name+' 상각 방법을 '+METHOD_NAMES[mk]+'(으)로 전환 — 방법 변경 차액만 다음 달 5일 정산에 반영됩니다'});}
if(kind==='b99Maint'){var costM=Math.max(0,Math.round(pv.cost||0));if(nz(p.cash,0)<costM)return fail('현금 부족 (필요 '+fmtWon(costM)+')');p.cash=Math.round(nz(p.cash,0)-costM);try{p.lifetime.spent=Math.round(nz(p.lifetime.spent,0)+costM);}catch(eSp){}
ledgerAdd(s,'사업','감가상각 자산 유지·정비 — '+b.name+' · '+gm.name+' ('+Math.round(nz(gr.maintCut,0)*100+MAINT_CUT*100)+'% 회복)',-costM,false,[{k:'사업',t:gm.name+' 수리·정비 (노후도 '+pv.wearPct+'% · 유지비 = 대체원가 '+fmtWon(GREPL_OF(s,b,bt,g))+'의 1.5%) — 정비·부품사 지급',a:-costM}]);gr.maintCut=Math.min(0.6,nz(gr.maintCut,0)+MAINT_CUT);gr.maintAt=now;gr.maintCount=nz(gr.maintCount,0)+1;pushFeed(s,'🔧 '+b.name+' · '+gm.name+' 유지·정비 — 내용연수 '+Math.round(MAINT_CUT*100)+'% 회복 (노후도 '+pv.wearPct+'% → '+Math.round(Math.max(0,pv.wearPct-MAINT_CUT*100))+'% · −'+fmtWon(costM)+')','info');return ok({cut:gr.maintCut,cost:costM,msg:'🔧 '+gm.name+' 유지·정비 완료 — 내용연수 '+Math.round(MAINT_CUT*100)+'% 회복 · −'+fmtWon(costM)});}
if(kind==='b99Replace'){var costR=Math.max(0,Math.round(pv.cost||0));if(nz(p.cash,0)<costR)return fail('현금 부족 (필요 '+fmtWon(costR)+')');p.cash=Math.round(nz(p.cash,0)-costR);try{p.lifetime.spent=Math.round(nz(p.lifetime.spent,0)+costR);}catch(eSp2){}
ledgerAdd(s,'사업','감가상각 자산 대체투자(CAPEX) — '+b.name+' · '+gm.name+' 교체',-costR,false,[{k:'사업',t:gm.name+' 노후 자산 교체 — 대체원가(물가 ×'+(Math.round(pi*100)/100)+' 연동) '+fmtWon(costR)+' (설비·시공사 지급)',a:-costR}]);var retiredN=0;for(var i=0;i<gr.lots.length;i++){if(gr.lots[i]&&!gr.lots[i].retired){gr.lots[i].retired=true;retiredN++;}}
gr.replaceCount=nz(gr.replaceCount,0)+1;gr.lots.push({key:'repl:'+gr.replaceCount,name:gm.name+' 교체 '+gr.replaceCount+'차',cost:costR,cumCost:costR,piAt:pi,at:now,life:nz(pv.lifeAfter,DEFAULT_REPL_LIFE(g)),salvage:nz(pv.salvageAfter,DEFAULT_REPL_SALVAGE(g)),scarcity:0,revalMult:1,retired:false,b87:false});gr.replaceAt=now;gr.bank=0;gr.maintCut=0;gr.maintAt=0;pushFeed(s,'🏗️ '+b.name+' · '+gm.name+' 대체투자 — 노후 자산 교체 완료 (신규 장부가 '+fmtWon(costR)+' · 노후도 리셋 · −'+fmtWon(costR)+')','good');return ok({cost:costR,replaceCount:gr.replaceCount,retired:retiredN,msg:'🏗️ '+gm.name+' 교체 완료 — 대체원가 '+fmtWon(costR)+' 지출 · 노후도 0% 리셋 · 다음 정산부터 신규 상각 반영'});}
if(kind==='b99Reval'){var D0=computeBizDetail(s,b,bt,st);var G0=null;for(var gi=0;gi<D0.groups.length;gi++){if(D0.groups[gi].key===g){G0=D0.groups[gi];break;}}
if(!G0)return fail('자산군을 찾을 수 없습니다');var now2=s.clock||0;var surplusAdd=0;for(var li=0;li<gr.lots.length;li++){var lot=gr.lots[li];if(!lot||lot.retired)continue;var lm=lotMetric(s,lot,gr.method,gr,now2,D0.util);var newMult=lm.basis>0?Math.round((lm.replCost/Math.max(1,lm.cost))*1000)/1000:1;if(!(newMult>nz(lot.revalMult,1)*(1+REVAL_MIN_RISE-1e-9)))continue;lot.revalAtAge=Math.round(lm.effAge*100)/100;lot.revalPrevBook=lm.book;lot.revalPrevCum=lm.cumDep;lot.revalMult=newMult;lot.revalSurplus=Math.round(lm.replCost-lm.book);surplusAdd+=lot.revalSurplus;}
gr.revalAt=now2;pushFeed(s,'📈 '+b.name+' · '+gm.name+' 장부가 재평가 — 대체원가 연동 재평가 잉여금 +'+fmtWon(surplusAdd)+' (현금 변동 0 · 향후 상각 증가)','info');return ok({surplus:surplusAdd,msg:'📈 '+gm.name+' 재평가 완료 — 재평가 잉여금 +'+fmtWon(surplusAdd)+' · 현금 변동 0 · 향후 감가상각에 전진 반영'});}
return fail('처리할 수 없습니다');}
function GREPL_OF(s,b,bt,g){try{var D=computeBizDetail(s,b,bt,stateOf(s));for(var i=0;i<D.groups.length;i++)if(D.groups[i].key===g)return D.groups[i].replCost;}catch(e){}
return 0;}
function DEFAULT_REPL_LIFE(g){return g==='mach'?108:g==='ship'?216:g==='veh'?60:g==='it'?42:g==='brand'?48:g==='bldg'?60:60;}
function DEFAULT_REPL_SALVAGE(g){return(GROUPS[g]&&GROUPS[g].salvage)!=null?GROUPS[g].salvage:0.10;}
function monthlyPost(s){if(!s||!s.player)return{posted:0,delta:0,credit:0,rows:[]};var st=stateOf(s);var p=s.player;var ym=ymOf(s.clock||0);var now=s.clock||0;var L89=sim.bizCostLedgerB89;var out={posted:0,delta:0,credit:0,rows:[]};var list=p.businesses||[];for(var i=0;i<list.length;i++){var b=list[i];if(!b||!b.uid||b.seized)continue;if(b.listedFinance)continue;var bt=(L().BIZ_MAP||{})[b.typeId];if(!bt)continue;syncBiz(s,b,bt,st);var rec=st.biz[b.uid];if(!rec)continue;if(rec.lastPostYm===ym)continue;var row=null;try{if(L89&&L89.rowOf)row=L89.rowOf(s,b.uid,ym);}catch(e){row=null;}
if(!row)continue;var D=computeBizDetail(s,b,bt,st);if(!D||!D.ok)continue;var baseCharged=Math.max(0,Math.round(nz(row.dep,0)));var totalApply=0,totalCredit=0;var gLog={};for(var gi=0;gi<D.groups.length;gi++){var G=D.groups[gi];var gr=groupState(st,b.uid,G.key);var gBase=G.baseDep;var gRaw=Math.round(G.monthDep-gBase);var gDelta=0,gCre=0;if(gRaw>0){gr.bank=Math.max(0,nz(gr.bank,0))+gRaw;gr.cumDelta=Math.max(0,nz(gr.cumDelta,0))+gRaw;gDelta=gRaw;totalApply+=gRaw;}else if(gRaw<0){var cr=Math.min(Math.max(0,nz(gr.bank,0)),-gRaw);if(cr>0){gr.bank-=cr;gr.cumDelta=Math.max(0,nz(gr.cumDelta,0)-cr);gCre=-cr;totalCredit+=cr;}}
gr.cumDep=Math.max(0,nz(gr.cumDep,0)+Math.max(0,G.monthDep));gr.lastPost={ym:ym,base:gBase,dep:G.monthDep,delta:gDelta+gCre,bank:gr.bank,at:now};gLog[G.key]={base:gBase,dep:G.monthDep,delta:gDelta+gCre,bank:gr.bank};}
var net=totalApply-totalCredit;if(net!==0){b.lastProfit=Math.round(nz(b.lastProfit,0)-net);b.totalProfit=Math.round(nz(b.totalProfit,0)-net);var lbl=net>=0?'감가상각 방법·재평가 차액 — '+b.name+' ('+ym+' · 비현금)':'감가상각 차액 상계(환입) — '+b.name+' ('+ym+' · 비현금)';ledgerAdd(s,'사업',lbl,0,true,[{k:'사업',t:'99배치 감가상각 심화 델타 — 89 실원장 기본 60개월 정액('+fmtWon(baseCharged)+') 위에 방법·재평가 차액만 '+(net>=0?'+':'')+fmtWon(net)+' 반영 (현금 유출 0)',a:0}]);pushFeed(s,'📉 '+b.name+' '+ym+' 감가상각 차액 '+(net>=0?'+':'')+fmtWon(net)+' 반영 — 기본 60개월 정액 '+fmtWon(baseCharged)+' 유지 · 방법·재평가 델타만 반영(비현금)','info');}
rec.lastPostYm=ym;rec.lastPost={ym:ym,base:baseCharged,dep:D.monthDep,delta:net,applied:totalApply,credit:totalCredit,at:now,groups:gLog};rec.cumNet=Math.round(nz(rec.cumNet,0)+net);rec.cumApplied=Math.max(0,nz(rec.cumApplied,0)+totalApply);rec.cumCredit=Math.max(0,nz(rec.cumCredit,0)+totalCredit);st.meta.posts=nz(st.meta.posts,0)+1;st.meta.cumDelta=Math.max(0,nz(st.meta.cumDelta,0)+(net>0?net:0));st.meta.cumDep=Math.max(0,nz(st.meta.cumDep,0)+Math.max(0,D.depTotal));st.meta.cumShield=Math.max(0,nz(st.meta.cumShield,0)+Math.max(0,D.taxShield));st.meta.lastYm=ym;out.posted++;out.delta+=net;out.credit+=totalCredit;out.rows.push({uid:b.uid,name:b.name,ym:ym,base:baseCharged,dep:D.monthDep,delta:net,applied:totalApply,credit:totalCredit});}
return out;}
function dailyTick(s,d){if(!s||!s.player)return;var dd=d||dtOf(s.clock||0);if(dd&&dd.d===5){try{monthlyPost(s);}catch(e){try{stateOf(s).meta.err=String(e&&e.message||e).slice(0,160);}catch(e2){}}}}
try{if(!sim.__deprecDeepB99Hook){var prevDesc=Object.getOwnPropertyDescriptor(sim,'electDailyTick');var snap99=function(fn){var sn=function(s,d){if(typeof fn==='function'){try{fn(s,d);}catch(e1){}}
try{dailyTick(s,d);}catch(e2){}};sn.__b99wrap=true;try{if(fn&&fn.__b89wrap)sn.__b89wrap=true;if(fn&&fn.__b87wrap)sn.__b87wrap=true;if(fn&&fn._b78Wrapped)sn._b78Wrapped=true;if(fn&&fn._shipyardB81)sn._shipyardB81=true;}catch(eF){}
return sn;};if(prevDesc&&typeof prevDesc.get==='function'&&typeof prevDesc.set==='function'){var prevGet=prevDesc.get,prevSet=prevDesc.set;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap99(prevGet.call(sim));},set:function(f){prevSet.call(sim,f);}});}else{var base99=sim.electDailyTick;Object.defineProperty(sim,'electDailyTick',{configurable:true,enumerable:true,get:function(){return snap99(base99);},set:function(f){base99=f;}});}
sim.__deprecDeepB99Hook=true;}}catch(eHook){}
var API={version:VERSION,ensure:ensure,stateOf:stateOf,unlockInfo:unlockInfo,bizDetail:bizDetail,personalDetail:personalDetail,overview:overview,isFirstBiz:isFirstBiz,listAssets:function(s){var st=stateOf(s);return personalAssets(s,st);},previewAction:previewAction,act:act,monthlyPost:monthlyPost,dailyTick:dailyTick,disposalOf:function(s,assetId){var P=personalDetail(s);for(var i=0;i<P.items.length;i++)if(P.items[i].id===assetId)return P.items[i];return null;},_metric:lotMetric,_depUnder:depUnder,_util:utilizationOf,_const:{GROUPS:GROUPS,GROUP_ORDER:GROUP_ORDER,METHOD_NAMES:METHOD_NAMES,METHOD_KEYS:METHOD_KEYS,CD_DAYS:CD_DAYS,MAINT_COST_RATE:MAINT_COST_RATE,MAINT_CUT:MAINT_CUT,REVAL_MIN_RISE:REVAL_MIN_RISE,BASE_LIFE:BASE_LIFE,DAY:DAY,YEAR:YEAR}};sim.deprecDeepB99=API;sim.DEPREC_DEEP_B99=API;root.RW_DEPREC_DEEP_B99=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var INT=sim._int||{};var V=117;function nzv(v,d){var x=(typeof v==='number')?v:(typeof v==='string'&&v.trim()!==''?+v:NaN);return isFinite(x)?x:d;}
function cl(v,a,b){v=nzv(v,a);return v<a?a:(v>b?b:v);}
function r0(v){return Math.round(nzv(v,0));}
function r1(v){return Math.round(nzv(v,0)*10)/10;}
function r2(v){return Math.round(nzv(v,0)*100)/100;}
function Lc(){return INT.L||root.RW_LIFE||{};}
function macroOf(s){try{return sim.macroOf(s)||{};}catch(e){return{};}}
function fmtWonX(v){try{return INT.fmtWonX?INT.fmtWonX(v):(Math.round(v/1e8)+'억원');}catch(e){return String(v);}}
function feed(s,text,kind){try{if(INT.pushFeed)INT.pushFeed(s,text,kind);}catch(e){}}
function led(s,kind,label,amt,allowZero,detail){try{if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,!!allowZero,detail);}catch(e){}}
function dtOf(clock){try{return sim.dt(clock);}catch(e){return{y:2026,m:1,d:1};}}
function ymOf(clock){var d=dtOf(clock);return d.y+'.'+(d.m<10?'0':'')+d.m;}
function ok(x){var o={ok:true};if(x)for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];return o;}
function fail(msg){return{ok:false,msg:msg||'실행할 수 없습니다'};}
var PH_PD={boom:0.90,overheat:1.05,recession:2.2,recovery:1.4};var PH_DEP={boom:1.04,overheat:1.0,recession:0.93,recovery:0.99};var PH_RUNOFF={boom:1.0,overheat:1.0,recession:1.8,recovery:1.25};var PH_NIM={boom:0.0,overheat:0.1,recession:-0.35,recovery:-0.15};var PH_KO={boom:'호황기',overheat:'과열기',recession:'침체기',recovery:'회복기'};var SPREADS={AAA:0.5,AA:0.8,A:1.3,BBB:2.2,BB:4.0,B:6.8,CCC:11.0,D:11.0};var BK={kind:'bank',unit:'bank',keys:['home','corp','gov','cbond','pf','cash'],names:{home:'가계대출',corp:'기업대출',gov:'국채',cbond:'회사채',pf:'부동산 PF',cash:'지준·현금'},colors:{home:'#4f8cff',corp:'#3fb27f',gov:'#8fa7c9',cbond:'#b58cff',pf:'#ff9f43',cash:'#6c7a89'},rw:{home:0.35,corp:0.90,gov:0.0,cbond:0.30,pf:1.20,cash:0.0},ys:{home:1.2,corp:1.1,gov:-1.1,cbond:1.0,pf:3.6},pd:{home:0.6,corp:1.0,gov:0,cbond:0.8,pf:2.6},stress:{home:1.2,corp:1.15,gov:1,cbond:1.2,pf:2.4},hqla:{home:0,corp:0,gov:0.98,cbond:0.85,pf:0,cash:1.0},shares:{demand:0.22,time:0.60,cd:0.18},depLv:[-0.8,-0.3,0.2],depLvNames:['저금리','표준','고금리'],levBase:14,feeRate:0.20,opexRate:0.30,retain:0.30,util0:75,depElas:0.35,runOff:{demand:0.25,time:0.20,cd:0.50},loanRates:[3,5,8],presets:{stable:{home:42,corp:20,gov:20,cbond:8,pf:3,cash:7},balanced:{home:30,corp:25,gov:15,cbond:10,pf:10,cash:10},aggressive:{home:15,corp:30,gov:5,cbond:15,pf:30,cash:5}},presetNames:{stable:'안정',balanced:'균형',aggressive:'공격'}};var CP={kind:'cap',unit:'cap',keys:['auto','personal','corp','pf','cash'],names:{auto:'자동차 할부·리스',personal:'개인신용',corp:'기업·장비여신',pf:'부동산 PF',cash:'유동성 현금'},colors:{auto:'#4f8cff',personal:'#ff6b6b',corp:'#3fb27f',pf:'#ff9f43',cash:'#6c7a89'},ys:{auto:5.0,personal:11.5,corp:5.5,pf:7.0},pd:{auto:1.4,personal:6.0,corp:2.4,pf:5.0,cash:0},stress:{auto:1.4,personal:2.0,corp:1.6,pf:3.2,cash:1},lev:[3.4,4.2,4.8],feeRate:0.25,opexRate:0.40,retain:0.30,util0:80,presets:{stable:{auto:45,personal:10,corp:30,pf:5,cash:10},balanced:{auto:35,personal:20,corp:25,pf:10,cash:10},aggressive:{auto:20,personal:35,corp:15,pf:25,cash:5}},presetNames:{stable:'안정',balanced:'균형',aggressive:'공격'}};var DK={kind:'dark',unit:'cap',keys:['short','mid','secured','cash'],names:{short:'일수 단기',mid:'주수 중기',secured:'담보 대출',cash:'운영 현금'},colors:{short:'#ff5b5b',mid:'#ff9f43',secured:'#4f8cff',cash:'#6c7a89'},ys:{short:120,mid:50,secured:20},pd:{short:38,mid:22,secured:8,cash:0},stress:{short:1.4,mid:1.6,secured:1.8,cash:1},lev:[2.5,2.5,2.5],fundSpread:14,feeRate:0,opexRate:1.5,retain:0,util0:80,presets:{stable:{short:30,mid:25,secured:35,cash:10},balanced:{short:40,mid:30,secured:20,cash:10},aggressive:{short:60,mid:25,secured:10,cash:5}},presetNames:{stable:'안정',balanced:'균형',aggressive:'공격'}};var CFG={finance_bank:BK,finance_cap:CP,finance_loan_dark:DK};function kindKeyOf(ops){return ops&&CFG[ops.kind]?ops.kind:null;}
function cfgOfKind(kind){return CFG[kind]||null;}
function findBiz(s,uid){if(!s||!s.player||!Array.isArray(s.player.businesses))return null;for(var i=0;i<s.player.businesses.length;i++){var b=s.player.businesses[i];if(b&&(b.uid===uid||String(b.uid)===String(uid)))return b;}
return null;}
function btOf(b){var L=Lc();var M=(L&&L.BIZ_MAP)||{};return(b&&M[b.typeId])||null;}
function opsOf(b){try{return sim.ensureBizOps?sim.ensureBizOps(b):(b.ops||(b.ops={}));}catch(e){return b.ops||(b.ops={});}}
function tierOf(b){return cl(Math.round(nzv(b&&b.tier,1)),0,2);}
function tierCost(s,b,bt){try{var td=sim.bizTierDef?sim.bizTierDef(bt,tierOf(b)):null;var base=sim.bizCost?sim.bizCost(s,bt):(bt.cost||0);var cm=td&&isFinite(td.costMult)?td.costMult:1;var v=Math.round(base*cm);return Math.max(1,isFinite(v)?v:Math.round(bt.cost||1));}catch(e){return Math.max(1,Math.round((bt&&bt.cost)||1));}}
function copyAlloc(cfg,src){var out={};var keys=cfg.keys;var sum=0,i,k;for(i=0;i<keys.length;i++){k=keys[i];var v=Math.max(0,Math.round(nzv(src&&src[k],0)));out[k]=v;sum+=v;}
if(sum!==100){var def=cfg.presets.balanced;out={};for(i=0;i<keys.length;i++){k=keys[i];out[k]=def[k];}return out;}
return out;}
function allocSum(alloc,keys){var t=0;for(var i=0;i<keys.length;i++)t+=Math.max(0,Math.round(nzv(alloc[keys[i]],0)));return t;}
function defaultF(s,b,bt,ops){var kind=ops.kind,cfg=CFG[kind];var cap=tierCost(s,b,bt);var f={v:V,kind:kind,eq:cap,eqAnchor:cap,utilPct:cfg.util0,preset:'balanced',alloc:copyAlloc(cfg,cfg.presets.balanced),dep:0,bis:0,lcr:0,nim:0,ldr:0,npl:0,roe:0,lev:0,spread:0,fundRate:0,grade:'',depLv:1,loanRate:5,rwa:0,hqla:0,outflow:0,pool:0,warnAt:0,runAt:0,runMonths:0,capSeen:0,last:null,hist:[]};if(cfg.unit==='bank')f.dep=Math.round(cap*BK.levBase);else f.debt=Math.round(cap*cfg.lev[tierOf(b)]);return f;}
function ensureF(s,b,bt,ops){bt=bt||btOf(b);ops=ops||opsOf(b);var kind=kindKeyOf(ops);if(!kind)return null;var cfg=CFG[kind];var f=ops.finOps117;if(!f||typeof f!=='object'||f.v!==V||f.kind!==kind){f=ops.finOps117=defaultF(s,b,bt,ops);}
f.eq=Math.max(1,nzv(f.eq,f.eqAnchor||1));f.eqAnchor=Math.max(f.eq,nzv(f.eqAnchor,f.eq));finRepairB166(s,b,bt,f,kind);f.utilPct=cl(Math.round(nzv(f.utilPct,cfg.util0)/5)*5,10,90);f.alloc=copyAlloc(cfg,f.alloc);if(f.preset!=='custom'&&!cfg.presets[f.preset])f.preset='balanced';if(cfg.unit==='bank'){f.dep=Math.max(0,nzv(f.dep,tierCost(s,b,bt)*BK.levBase));f.depLv=cl(Math.round(nzv(f.depLv,1)),0,2);var lr=nzv(f.loanRate,nzv(ops.loanRate,5));f.loanRate=(lr===3||lr===5||lr===8)?lr:5;}else{f.debt=Math.max(0,nzv(f.debt,f.eq*cfg.lev[tierOf(b)]));}
if(!Array.isArray(f.hist))f.hist=[];return f;}
function finRepairB166(s,b,bt,f,kind){
try{
  if(!f||typeof f!=='object')return false;
  if(b&&b.seized){if(f.last||(Array.isArray(f.hist)&&f.hist.length)||nzv(f.roe,0)!==0||nzv(f.warnAt,0)!==0||nzv(f.runAt,0)!==0||nzv(f.runMonths,0)!==0){f.last=null;f.hist=[];f.roe=0;f.warnAt=0;f.runAt=0;f.runMonths=0;}return false;}
  if(kind!=='finance_bank'&&kind!=='finance_cap'&&kind!=='finance_loan_dark')return false;
  var minCap=0;try{minCap=tierCost(s,b,bt);}catch(eT){minCap=0;}
  if(!(minCap>0)||!isFinite(minCap))return false;
  var anchor=nzv(f.eqAnchor,0),eq=nzv(f.eq,1);
  var broken=false;
  if(anchor<minCap*0.5){broken=true;anchor=minCap;}
  if(eq<Math.ceil(anchor*0.5)){broken=true;}
  if(!broken)return false;
  var floorB=Math.max(1,Math.ceil(anchor*0.5));
  f.eqAnchor=anchor;
  if(eq<floorB)f.eq=floorB;
  f.b166RepairAt=Math.round(nzv(s.clock,0));
  f.b166RepairEq=nzv(f.eq,floorB);
  f.b166RepairAnchor=f.eqAnchor;
  if(kind==='finance_bank'){var lim=Math.round(nzv(f.eq,floorB)*14*1.6);if(nzv(f.dep,0)>lim)f.dep=lim;}
  try{if(sim._int&&sim._int.pushFeed)sim._int.pushFeed(s,'🏦 '+(b&&b.name||'금융사')+' 자기자본·앵커 자동 복구 — 자기자본 '+fmtWonX(nzv(f.eq,floorB))+' (기준 자본 '+fmtWonX(minCap)+'의 50% 하한)','warn');}catch(eF){}
  return true;
}catch(e){return false;}
}
function extAvgOf(s,f){var now=nzv(s.clock,0);var w=nzv(f.extW,0),acc=nzv(f.extAcc,0);var dt=now-nzv(f.extSeenAt,now);if(dt<0)dt=0;var d=w+dt;if(!(d>0))return Math.max(0,nzv(f.extDep,0));var a=(acc+nzv(f.extDep,0)*dt)/d;return Math.max(0,Math.round(a));}
function compute(s,b,bt,ops,f,ctx){ctx=ctx||{};var kind=ops.kind,cfg=CFG[kind];if(!cfg)return null;var apply=!!ctx.apply;var m=macroOf(s);var B=cl(nzv(m.baseRate,3.5),0.25,15);var ph=PH_PD[m.phase]?m.phase:'boom';var util=cl(Math.round(nzv(f.utilPct,cfg.util0)/5)*5,10,90);var alloc=f.alloc||cfg.presets.balanced;var eq=Math.max(1,nzv(f.eq,1));var anchor=Math.max(eq,nzv(f.eqAnchor,eq));var sal=r0(ctx.salary||0),eins=r0(ctx.employerIns||0);var effTax=ctx.taxRate!=null?cl(ctx.taxRate,0,0.9):0.12;var ret=cl(nzv(ctx.retain,cfg.retain),0,1);var noRetain=!!ctx.noRetain;var pool,active,reserve,aInt=0,aProv=0,aFee=0,aFund=0,aOther=0;var loans=0,rwa=0,hqla=0,outflow=0,lcr=999,nim=0,ldr=0,npl=0,lev=0,spread=0;var borrowRate=0,grade='',depNew=0,depRate=0,demandRate=0.1,cdRate=0,ls=0,loanRate=5,depLv=1;var bis=0,eqNew=eq,R=0,running=false,lcrPen=false,extNow=0,extUse=0,totDep=0;if(cfg.unit==='bank'){depNew=Math.max(0,nzv(f.dep,0));depLv=cl(Math.round(nzv(f.depLv,1)),0,2);loanRate=nzv(f.loanRate,nzv(ops.loanRate,5));if(loanRate!==3&&loanRate!==5&&loanRate!==8)loanRate=5;ls=loanRate-5;depRate=Math.max(0.1,B+BK.depLv[depLv]);cdRate=B+0.35;var bisPrev=nzv(f.bis,0)>0?f.bis:99,lcrPrev=nzv(f.lcr,0)>0?f.lcr:999;lcrPen=lcrPrev<80;running=bisPrev<6;var attr=cl((1+(depRate-B)*BK.depElas)*PH_DEP[ph]*cl(1-ls*0.04,0.7,1.1),0.55,1.6);var dTarget=anchor*BK.levBase*attr;if(bisPrev<8)dTarget*=0.80;if(lcrPen)dTarget*=0.85;depNew=Math.max(0,depNew+(dTarget-depNew)*0.25);if(running)depNew*=0.82;extNow=Math.max(0,nzv(f.extDep,0));extUse=(ctx&&ctx.settle)?extAvgOf(s,f):extNow;var extRawB163=extUse,extCapB163=Math.max(0,eq)*BK.levBase*2;if(extUse>extCapB163)extUse=extCapB163;                                                         totDep=depNew+extUse;pool=eq+totDep;active=pool*util/100;reserve=pool-active;var ks=BK.keys;for(var i=0;i<ks.length;i++){var k=ks[i];var A=active*nzv(alloc[k],0)/100;if(k==='cash'){aInt+=A*(B*0.5)/100;hqla+=A*BK.hqla.cash;continue;}
var y=B+BK.ys[k]+(k==='pf'?ls*0.3:((k==='gov'||k==='cbond')?0:ls*0.85))+PH_NIM[ph]*((k==='gov'||k==='cbond')?0.2:1);aInt+=A*y/100;var pdA=BK.pd[k]*PH_PD[ph];if(ph==='recession')pdA*=BK.stress[k];pdA*=Math.max(0.55,1+ls*0.45);aProv+=A*pdA/100;rwa+=A*BK.rw[k];hqla+=A*BK.hqla[k];if(k!=='gov'&&k!=='cbond')loans+=A;}
aInt+=reserve*(B*0.5)/100;hqla+=reserve;if(ph==='recession')rwa*=1.15;aFund=depNew*(BK.shares.demand*demandRate+BK.shares.time*depRate+BK.shares.cd*cdRate)/100; /* B166: 외부(대표 본인) 예치 extUse의 예금이자는 b125 reconcile이 자기자본에서 직접 지급하므로 P&L 조달비용(aFund)에서는 제외 — 이중 계상 제거 */if(lcrPen)aFund+=totDep*0.008;var outRate=BK.shares.demand*BK.runOff.demand+BK.shares.time*BK.runOff.time+BK.shares.cd*BK.runOff.cd;outflow=totDep*outRate*PH_RUNOFF[ph]*(bisPrev<8?1.4:1)*(lcrPen?1.25:1);lcr=outflow>0?hqla/outflow*100:999;aFee=totDep*BK.feeRate/100;aOther=pool*BK.opexRate/100;nim=pool>0?(aInt-aFund)/pool*100:0;ldr=totDep>0?loans/totDep*100:0;npl=active>0?aProv/active*100:0;lev=pool/eq;}else{var levT=cfg.lev[tierOf(b)];var debt=Math.round(anchor*levT);depNew=debt;pool=eq+debt;active=pool*util/100;reserve=pool-active;grade='A';try{var cr=sim.bondB78&&sim.bondB78.bizCreditRating?sim.bondB78.bizCreditRating(s,b.uid):null;if(cr&&cr.grade&&SPREADS[cr.grade]!=null)grade=cr.grade;}catch(eCr){}
var sp=SPREADS[grade]!=null?SPREADS[grade]:2.2;borrowRate=cfg.kind==='dark'?(B+cfg.fundSpread):(B+Math.min(3.0,sp*0.5)+0.25);var ks2=cfg.keys;for(var j=0;j<ks2.length;j++){var k2=ks2[j];var A2=active*nzv(alloc[k2],0)/100;if(k2==='cash'){aInt+=A2*(B*0.5)/100;continue;}
var y2=cfg.kind==='dark'?cfg.ys[k2]:(B+cfg.ys[k2]);aInt+=A2*y2/100;var pd2=cfg.pd[k2]*PH_PD[ph];if(ph==='recession')pd2*=(cfg.stress[k2]||1);aProv+=A2*pd2/100;if(k2!=='secured')loans+=A2;else loans+=A2;}
aInt+=reserve*(B*0.5)/100;aFund=debt*borrowRate/100;aFee=pool*cfg.feeRate/100;aOther=pool*cfg.opexRate/100;nim=pool>0?(aInt-aFund)/pool*100:0;npl=active>0?aProv/active*100:0;lev=pool/eq;spread=active>0?(aInt/active*100)-borrowRate:0;ldr=0;lcr=0;rwa=0;hqla=0;outflow=0;}
var mInt=r0(aInt/12),mFee=r0(aFee/12),mFund=r0(aFund/12),mProv=r0(aProv/12),mOther=r0(aOther/12);var pre=mInt+mFee-mFund-mProv-mOther-sal-eins;var tax=r0(Math.max(0,pre)*effTax);var net=pre-tax;
                                                                                 
var floorB165=Math.max(1,Math.ceil(Math.max(eq,anchor)*0.5));var flooredB165=false;
if(net>0&&!noRetain&&ret>0){R=r0(net*ret);eqNew=eq+R;}
else if(net<0){eqNew=Math.max(1,eq+net);if(cfg.unit==='bank'&&eqNew<floorB165){eqNew=floorB165;flooredB165=true;}}
if(cfg.unit==='bank'){bis=eqNew/Math.max(1,rwa)*100;}
var eqDenB165=(cfg.unit==='bank')?Math.max(eq,floorB165):eq;
var roe=eqDenB165>0?net*12/eqDenB165*100:0;var ym=ymOf(s.clock);var warn=[];if(cfg.unit==='bank'){if(bis<6)warn.push('BIS 6% 미만 — 뱅크런 위험');else if(bis<8)warn.push('BIS 8% 미만 — 적기시정조치 경고');if(lcr<80)warn.push('LCR 80% 미만 — 유동성 페널티(긴급조달 비용↑)');if(flooredB165)warn.push('자기자본 하한 유지 — 자본잠식 방지');}else{if(lev>8)warn.push('레버리지 8배 초과 — 과다 차입');if(npl>15)warn.push('연체율 급등 — 대손 위험');if(eq<anchor*0.5)warn.push('자본 잠식 50% 초과');}
var out={kind:cfg.kind,unit:cfg.unit,ym:ym,phase:ph,phaseKo:PH_KO[ph]||ph,baseRate:r2(B),eq:eqNew,eqStart:eq,dep:(cfg.unit==='bank'?totDep:depNew),depBase:depNew,extDep:(cfg.unit==='bank'?extUse:0),extDepNow:(cfg.unit==='bank'?extNow:0),pool:pool,active:active,reserve:reserve,utilPct:util,alloc:alloc,rwa:rwa,hqla:hqla,outflow:outflow,loans:loans,intInc:mInt,fee:mFee,fundCost:mFund,prov:mProv,opexOther:mOther,salary:sal,employerIns:eins,pre:pre,tax:tax,net:net,retained:R,ownerCash:net-R,nim:r1(nim),bis:r1(bis),lcr:r1(lcr),ldr:r1(ldr),npl:r1(npl),roe:r1(roe),lev:r2(lev),spread:r1(spread),loanRate:loanRate,depRate:r2(depRate),cdRate:r2(cdRate),demandRate:0.1,shares:BK.shares,borrowRate:r2(borrowRate),grade:grade,depLv:depLv,warn:warn,running:running};if(!apply)return out;f.eq=eqNew;f.eqAnchor=Math.max(anchor,eqNew);f.utilPct=util;f.pool=pool;f.rwa=rwa;f.hqla=hqla;f.outflow=outflow;if(cfg.unit==='bank'){f.dep=depNew;f.bis=bis;f.lcr=lcr;f.nim=nim;f.ldr=ldr;f.npl=npl;f.loanRate=loanRate;f.depLv=depLv;f.extUsed=extUse;f.totDep=totDep;f.extCappedB163=extRawB163>extUse?1:0;f.extCapB163=extCapB163;f.extRawB163=extRawB163;}
else{f.debt=depNew;f.npl=npl;f.lev=lev;f.spread=spread;f.nim=nim;f.fundRate=borrowRate;f.grade=grade;}
f.roe=roe;if(cfg.unit==='bank'){f.b165Floor=flooredB165?1:0;if(flooredB165)f.b165FloorAt=Math.round(nzv(s.clock,0));}f.last=out;f.hist.unshift({ym:ym,net:net,nim:r1(nim),bis:r1(bis),lcr:r1(lcr),npl:r1(npl),roe:r1(roe)});if(f.hist.length>6)f.hist.length=6;if(cfg.unit==='bank'){ops.bis=cl(Math.max(8.05,bis),0,30);ops.deposits=Math.round(totDep/1e8);ops.loans=Math.round(loans/1e8);}else{ops.loans=Math.round(loans/1e8);}
if(R>0){try{s.player.cash-=R;}catch(eR){}
led(s,'사업',b.name+' 사내유보 적립 (자기자본 유보 '+Math.round(ret*100)+'%)',-R,false,[{k:'사업',t:'순이익 중 자기자본 유보 — '+b.name+' (배당 '+(100-Math.round(ret*100))+'% · 유보 '+Math.round(ret*100)+'%)',a:-R}]);}
var divPol=!!(b.regType==='법인'&&b.payoutRatio!=null);if(!divPol){var mix=[];mix.push({k:'사업',t:b.name+' 이자수익·운용수익 (+)',a:mInt});if(mFee)mix.push({k:'사업',t:'비이자수수료 (+)',a:mFee});if(mFund)mix.push({k:'사업',t:cfg.unit==='bank'?'예금·CD 조달이자 (−)':'회사채·차입금 조달이자 (−)',a:-mFund});if(mProv)mix.push({k:'사업',t:'대손충당금 (−)',a:-mProv});if(sal+eins)mix.push({k:'사업',t:'직원·대리대표 인건비·4대보험 (−)',a:-(sal+eins)});if(mOther)mix.push({k:'사업',t:'판관비·영업점·전산 운영 (−)',a:-mOther});if(tax)mix.push({k:'세금',t:'법인세·지방소득세 (−)',a:-tax});if(cfg.kind==='dark'&&net>0)mix.push({k:'사업',t:'금고(비과세 현금) 유보 (−)',a:-net});mix=mix.filter(function(x){return x.a;});var sumM=0;for(var mi=0;mi<mix.length;mi++)sumM+=mix[mi].a;var want=(cfg.kind==='dark'&&net>0)?0:net;if(sumM!==want&&mix.length)mix[mix.length-1].a+=(want-sumM);b._f117Mix=mix;}
var ch=nzv(s.clock,0),DAY=1440;if(cfg.unit==='bank'){if(bis<8&&bis>=6&&ch-nzv(f.warnAt,0)>60*DAY){f.warnAt=ch;feed(s,b.name+' BIS '+r1(bis)+'% — 금융위 적기시정조치 경고! (자본 확충·위험자산 축소 필요)','warn');}
if(bis<6){f.runMonths=nzv(f.runMonths,0)+1;if(ch-nzv(f.runAt,0)>45*DAY){f.runAt=ch;feed(s,b.name+' 🚨 뱅크런 발생 — BIS '+r1(bis)+'% · 예금 대량 인출(예수금 −18%) · LCR '+r1(lcr)+'%','bad');}}else f.runMonths=0;if(lcr<80&&ch-nzv(f.lcrWarnAt,0)>60*DAY){f.lcrWarnAt=ch;feed(s,b.name+' LCR '+r1(lcr)+'% — 80% 미만 유동성 페널티 (긴급조달 비용↑·예금 이탈)','warn');}}else{if(net<0&&ch-nzv(f.warnAt,0)>60*DAY){f.warnAt=ch;feed(s,b.name+' 자금운용 적자 '+fmtWonX(Math.abs(net))+' — 자기자본 '+fmtWonX(eqNew)+' (레버리지 '+r2(lev)+'배)','warn');}}
return{on:true,rev:mInt+mFee,tax:tax,salary:sal,employerIns:eins,rawCost:0,cogs:mFund+mProv,rent:mOther,net:net};}
function monthHook(s,b,bt,ops,ctx){if(!ops||!CFG[ops.kind])return null;bt=bt||btOf(b);var f=ensureF(s,b,bt,ops);if(!f)return null;if(CFG[ops.kind].unit==='bank'){try{if(sim.bizFin125Sync)sim.bizFin125Sync(s);}catch(eB148sy){}}ctx=ctx||{};var origRev=nzv(ctx.rev,0),origTax=nzv(ctx.tax,0);var effTax=origRev>0?cl(origTax/origRev,0,0.9):cl((bt&&bt.taxRate)||0.12,0,0.9);if(!(bt&&bt.illegal)&&s&&s.player&&s.player.tax&&s.player.tax.evade)effTax=0;var divPol=!!(b.regType==='법인'&&b.payoutRatio!=null);var r=compute(s,b,bt,ops,f,{apply:true,settle:true,salary:ctx.salary||0,employerIns:ctx.employerIns||0,taxRate:effTax,noRetain:divPol});if(CFG[ops.kind].unit==='bank'){f.extAcc=0;f.extW=0;f.extSeenAt=nzv(s.clock,0);}return r;}
function guessSalary(b,bt){var sal=0;if(b.manager&&isFinite(b.manager.salary))sal+=b.manager.salary;try{var defs=sim.bizStaffDefs?(sim.bizStaffDefs(bt)||[]):[];var st=b.staff||[];for(var i=0;i<defs.length&&i<3;i++){var sb=st[i]||{};if(sb.mode==='hired'&&isFinite(sb.salary))sal+=sb.salary;}}catch(e){}
return sal;}
var _infoMemoB268=(typeof WeakMap==='function')?new WeakMap():null;function infoSigB268(s,b,bt,f,ops,ctx){try{var m=macroOf(s)||{};return [nzv(s.clock,0),sim._rev||0,ops.kind||'',b.seized?1:0,b.regType||'',b.payoutRatio==null?'':b.payoutRatio,b.tier==null?'':b.tier,b.uid||'',(bt&&bt.id)||'',(bt&&bt.illegal)?1:0,(bt&&bt.taxRate)||0,(s.player&&s.player.tax&&s.player.tax.evade)?1:0,f.utilPct||0,f.preset||'',JSON.stringify(f.alloc||0),f.eq||0,f.eqAnchor||0,f.dep||0,f.depLv||0,f.loanRate||0,f.bis||0,f.lcr||0,f.extDep||0,f.extUsed||0,(ctx&&ctx.salary)||0,(ctx&&ctx.employerIns)||0,(ctx&&ctx.taxRate)||0,(ctx&&ctx.noRetain)?1:0,(f.last&&f.last.net)||0,(f.last&&f.last.ym)||'',nzv(m.baseRate,0),m.phase||''].join('|');}catch(e){return'';}}
function info(s,b,bt){try{if(!s||!b)return{ok:false};bt=bt||btOf(b);var ops=opsOf(b);var cfg=CFG[ops.kind];if(!cfg)return{ok:false};var f=ensureF(s,b,bt,ops);if(!f)return{ok:false};var evade=!!(s.player&&s.player.tax&&s.player.tax.evade);var effTax=(bt&&bt.illegal)?0:((bt&&bt.taxRate)||0.12);if(evade)effTax=0;/* [B266] 허브 연 ROE·월손익 미리보기 급여 — guessSalary(지배인+직원 3명) 대신 직전 정산 실측(f.last.salary/employerIns) 우선 */var lastB166=(f.last&&typeof f.last==='object'&&isFinite(f.last.salary)&&(f.last.salary>0||nzv(f.last.employerIns,0)>0))?f.last:null;var ctxB268={apply:false,salary:lastB166?Math.round(lastB166.salary):guessSalary(b,bt),employerIns:lastB166?Math.round(nzv(lastB166.employerIns,0)):0,taxRate:effTax,noRetain:!!(b.regType==='법인'&&b.payoutRatio!=null)};/* [B268] 상태·시간 키 메모 — 같은 틱·같은 입력이면 compute() 재계산 생략(렌더 중 허브+b148Line 중복 호출) */var skB268=_infoMemoB268?infoSigB268(s,b,bt,f,ops,ctxB268):'';if(skB268){var mvB268=_infoMemoB268.get(f);if(mvB268&&mvB268.k===skB268)return mvB268.v;}var out=compute(s,b,bt,ops,f,ctxB268);var resB268={ok:true,kind:cfg.kind,unit:cfg.unit,uid:b.uid,cfg:{keys:cfg.keys,names:cfg.names,colors:cfg.colors,presets:cfg.presets,presetNames:cfg.presetNames,util0:cfg.util0},f:{eq:f.eq,utilPct:f.utilPct,preset:f.preset,alloc:f.alloc,depLv:f.depLv,loanRate:f.loanRate,bis:f.bis,lcr:f.lcr},out:out,last:f.last||null,hist:f.hist||[]};if(skB268){try{_infoMemoB268.set(f,{k:skB268,v:resB268});}catch(eM268){}}return resB268;}catch(e){return{ok:false,err:String(e&&e.message||e)};}}
function bizCtxFor(s,uid){var b=findBiz(s,uid);if(!b)return null;var bt=btOf(b);var ops=opsOf(b);var cfg=CFG[ops.kind];if(!cfg)return null;var f=ensureF(s,b,bt,ops);if(!f)return null;return{b:b,bt:bt,ops:ops,cfg:cfg,f:f};}
function setPreset(s,uid,name){var c=bizCtxFor(s,uid);if(!c)return fail('금융 사업체가 없습니다');if(!c.cfg.presets[name])return fail('알 수 없는 프리셋');c.f.alloc=copyAlloc(c.cfg,c.cfg.presets[name]);c.f.preset=name;feed(s,c.b.name+' 자금운용 배분 → '+c.cfg.presetNames[name]+'형 ('+c.cfg.keys.map(function(k){return c.cfg.names[k]+' '+c.f.alloc[k]+'%';}).join(' · ')+')','info');return ok({preset:name,alloc:c.f.alloc});}
function adjust(s,uid,key,delta){var c=bizCtxFor(s,uid);if(!c)return fail('금융 사업체가 없습니다');var keys=c.cfg.keys;if(keys.indexOf(key)<0)return fail('알 수 없는 자산군');var d=Math.round(nzv(delta,0));if(!d)return fail('변경량 없음');var cur=c.f.alloc;var v=cl(nzv(cur[key],0)+d,0,100);var others=100-nzv(cur[key],0);var newOthers=100-v;if(others<=0||newOthers<0)return fail('다른 자산 비중이 없어 조정할 수 없습니다');var raw={},floor={},rem=[],i,k;var acc=0;for(i=0;i<keys.length;i++){k=keys[i];if(k===key)continue;var x=nzv(cur[k],0)*newOthers/others;raw[k]=x;floor[k]=Math.floor(x+1e-9);acc+=floor[k];rem.push({k:k,f:x-floor[k]});}
var left=newOthers-acc;rem.sort(function(a,b){return b.f-a.f||(a.k<b.k?-1:1);});for(i=0;i<rem.length&&left>0;i++){floor[rem[i].k]++;left--;}
for(i=0;i<rem.length&&left<0;i++){if(floor[rem[rem.length-1-i].k]>0){floor[rem[rem.length-1-i].k]--;left++;}}
var nxt={};acc=0;for(i=0;i<keys.length;i++){k=keys[i];nxt[k]=(k===key)?v:floor[k];acc+=nxt[k];}
if(acc!==100){var maxK=null,maxV=-1;for(i=0;i<keys.length;i++){k=keys[i];if(nxt[k]>maxV){maxV=nxt[k];maxK=k;}}nxt[maxK]+=(100-acc);}
c.f.alloc=nxt;c.f.preset='custom';return ok({alloc:nxt});}
function setUtil(s,uid,val){var c=bizCtxFor(s,uid);if(!c)return fail('금융 사업체가 없습니다');var v=Math.round(nzv(val,c.f.utilPct)/5)*5;v=cl(v,10,90);c.f.utilPct=v;return ok({utilPct:v});}
function setRate(s,uid,which,lv){var c=bizCtxFor(s,uid);if(!c)return fail('금융 사업체가 없습니다');if(which==='dep'){if(c.cfg.unit!=='bank')return fail('수신금리 설정은 은행 전용입니다');var dl=cl(Math.round(nzv(lv,1)),0,2);c.f.depLv=dl;feed(s,c.b.name+' 수신금리 '+BK.depLvNames[dl]+' — 기준금리 '+r2(macroOf(s).baseRate||3.5)+'% '+(BK.depLv[dl]>=0?'+':'')+BK.depLv[dl]+'%p (예금 유입·조달원가 변동)','info');return ok({depLv:dl});}
if(c.cfg.unit!=='bank')return fail('여신금리 설정은 은행 전용입니다');var l2=cl(Math.round(nzv(lv,1)),0,2);var rate=BK.loanRates[l2];c.f.loanRate=rate;c.ops.loanRate=rate;feed(s,c.b.name+' 여신금리 연 '+rate+'% ('+(rate===8?'고금리 — 수익↑·연체↑':rate===3?'저금리 — 수익↓·연체↓':'표준')+')','info');return ok({loanRate:rate});}
function inject(s,uid,pct){var c=bizCtxFor(s,uid);if(!c)return fail('금융 사업체가 없습니다');pct=cl(Math.round(nzv(pct,10)),5,50);var cost=Math.round(c.f.eq*pct/100);if(cost<1)return fail('금액 오류');var p=s.player;if(nzv(p.cash,0)<cost)return fail('현금 부족 — 유상증자 '+fmtWonX(cost)+' 필요');p.cash-=cost;p.lifetime.spent=nzv(p.lifetime.spent,0)+cost;c.f.eq+=cost;c.f.eqAnchor=Math.max(c.f.eqAnchor,c.f.eq);c.f.eqAnchor=Math.max(c.f.eqAnchor,c.f.eq);if(c.cfg.unit==='bank'&&nzv(c.f.rwa,0)>0)c.f.bis=c.f.eq/c.f.rwa*100;led(s,'사업',c.b.name+' 유상증자 (자기자본 확충)',-cost,false,[{k:'사업',t:'주주 유상증자 납입 — '+c.b.name+' (자기자본 +'+Math.round(pct)+'%, '+fmtWonX(cost)+')',a:-cost}]);feed(s,c.b.name+' 유상증자 '+fmtWonX(cost)+' — 자기자본 '+fmtWonX(c.f.eq)+(c.cfg.unit==='bank'?' · BIS '+r1(c.f.bis)+'%':''),'good');return ok({cost:cost,eq:c.f.eq});}
try{var _origBankSetRate=(sim.actions&&typeof sim.actions.bankSetRate==='function')?sim.actions.bankSetRate:null;if(_origBankSetRate&&!_origBankSetRate.__fin117w){var _wrapBSR=function(uid,lv){var r=_origBankSetRate(uid,lv);try{var s0=sim.state;var b0=findBiz(s0,uid);if(b0&&b0.ops&&b0.ops.kind==='finance_bank'){var f0=ensureF(s0,b0,btOf(b0),b0.ops);if(f0)f0.loanRate=BK.loanRates[cl(Math.round(nzv(lv,1)),0,2)];}}catch(eBS1){}
return r;};_wrapBSR.__fin117w=true;sim.actions.bankSetRate=_wrapBSR;if(typeof sim.bankSetRate==='function')sim.bankSetRate=_wrapBSR;}}catch(eBSR){}
var API={v:V,version:'FINOPS-BANK-CAP-B117',ensureF:ensureF,info:info,month:monthHook,setPreset:setPreset,adjust:adjust,setUtil:setUtil,setRate:setRate,inject:inject,compute:compute,_cfg:CFG,_const:{PH_PD:PH_PD,PH_DEP:PH_DEP,PH_RUNOFF:PH_RUNOFF,PH_NIM:PH_NIM,BK:BK,CP:CP,DK:DK,SPREADS:SPREADS}};sim.finOps117=API;sim.FINOPS117=API;root.RW_FINOPS117=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;if(sim.bizFin125&&sim.bizFin125.v===125)return;var INT=sim._int||{};var V=125,PREFIX='b125:',DAY=nz(INT.DAY_MIN,1440);function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function r2(v){return Math.round((+v||0)*100)/100;}
function cl(v,a,b){return Math.max(a,Math.min(b,v));}
function Lc(){return INT.L||root.RW_LIFE||{};}
function dtOf(clock){try{return sim.dt(clock||0);}catch(e){return{y:2026,m:1,d:1};}}
function ymOf(s){var d=dtOf(s&&s.clock);return d.y+'-'+(d.m<10?'0':'')+d.m;}
function baseRateOf(s){try{return(s&&s.living&&s.living.macro&&typeof s.living.macro.baseRate==='number')?s.living.macro.baseRate:3.5;}catch(e){return 3.5;}}
function feed(s,t,k){try{if(INT.pushFeed)INT.pushFeed(s,t,k);}catch(e){}}
function led(s,kind,label,amt,allowZero,det){try{if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,!!allowZero,det);}catch(e){}}
function fmt(v){try{return INT.fmtWonX?INT.fmtWonX(v):(Math.round(v/1e8)+'억원');}catch(e){return String(Math.round(v));}}
var TYPES={bank_biz:{label:'내 은행',icon:'🏦',sub:'bank',sec:['locbank','bank','bank'],tb:0.05,fxd:0.45,rating:['A+','AA+','AAA']},securities_biz:{label:'내 증권사',icon:'📈',sub:'securities',sec:['sec','sec','sec'],tb:0.00,fxd:0.40,rating:['A','AA','AA+']},insurance_biz:{label:'내 보험사',icon:'🛡️',sub:'nonlife',sec:['nonlife','nonlife','nonlife'],tb:0.00,fxd:0.30,rating:['A','AA','AA+']},asset_mgmt:{label:'내 자산운용사',icon:'📊',sub:'am',sec:['am','am','am'],tb:0.00,fxd:0.30,rating:['A-','A+','AA']},capital_biz:{label:'내 캐피탈',icon:'🚗',sub:'capital',sec:['capital','capital','capital'],tb:3.3,fxd:0.30,rating:['BBB+','A','AA-']}};function ensureState(s){var p=s&&s.player;if(!p)return null;var st=p.bizFin125;if(!st||typeof st!=='object')st=p.bizFin125={v:V};st.v=V;['regs','seen','chg','loan','demandDue','own','bal'].forEach(function(k){if(!st[k]||typeof st[k]!=='object')st[k]={};});return st;}
function findBiz(s,uid){var p=s&&s.player;if(!p||!Array.isArray(p.businesses))return null;for(var i=0;i<p.businesses.length;i++){var b=p.businesses[i];if(b&&String(b.uid)===String(uid))return b;}
return null;}
function isClosedBiz(s,b){if(!b)return true;if(b.seized||b.closed||b.closedAt||b.closedClock||b.bankrupt||b.voluntaryClosed)return true;var ck=String(b.closureKind||b.status||b.state||'');if(/폐쇄|폐업|압류|파산|closed|bankrupt/.test(ck))return true;var clk=s.clock||0;if(b.closureUntil&&b.closureUntil>clk)return true;if(b.ops&&b.ops.suspendedUntil&&b.ops.suspendedUntil>clk)return true;return false;}
function buildInst(s,reg,active){var tm=TYPES[reg.typeId]||{label:'내 금융사',sub:reg.sub,tb:0,fxd:0.4};var nm=reg.name||tm.label;var sub=reg.sub;var prods=[];if(active){if(sub==='bank')prods=['deposit','savings','youth','irp','pension','isa'];else if(sub==='securities')prods=['isa','pension','irp'];}
return{id:reg.id,_b125:true,_mine:!!active,_ghost:!active,_uid:reg.uid,_sub:sub,_typeId:reg.typeId,sector:active?reg.sector:'closed',publicName:active?('⭐ '+nm):(nm+' (폐업)'),short:nm,tier:reg.tier,rating:reg.rating||'A',bis:sub==='bank'?(reg.tier===2?17:15):(sub==='securities'?11:0),aumEok:0,employees:100,branches:1,groupKey:reg.id,protectKey:reg.id,groupName:nm,strategy:active?'b125':'conservative',demandBias:0.0,termBias:tm.tb,fxDiscount:tm.fxd,fxRateBias:0,feePolicy:{stockComm:sub==='securities'?0.00012:0.00015,ipoCap:300000000,marginFactor:0.9,marginSpread:1.05,trade:0.0005,annualFeeMul:1.0},products:prods,focus:tm.label,kics:sub==='nonlife'?170:0,security:0};}
function instOf(id){return(sim._b125Map&&sim._b125Map[id])||null;}
sim._b125Inst=function(id){return instOf(id);};function hasOpen(m,instId,kind){return(m.offers||[]).some(function(o){return o&&o.instId===instId&&o.status==='open'&&o.kind===kind&&o.ym===m.ym;});}
function pushO(m,o){m.offers.push(o);if(m.offers.length>520)m.offers=m.offers.slice(m.offers.length-520);return o;}
function priceIdx(s){try{return nz(sim.priceIndexOf?sim.priceIndexOf(s):1,1)||1;}catch(e){return 1;}}
function ensureBankOffers(s,inst,m){var br=baseRateOf(s),clk=s.clock||0,ym=m.ym,pi=priceIdx(s),close=clk+25*DAY,id=inst.id;if(!hasOpen(m,id,'deposit')){var rd=r2(Math.max(1.0,br+0.20));pushO(m,{id:'of:'+id+':'+ym+':b125_dep',instId:id,kind:'deposit',ym:ym,slot:'b125_dep',name:'든든 정기예금',headline:'연 '+rd.toFixed(2)+'% · 12개월',rate:rd,termMonths:12,min:1000000,max:Math.min(Math.round(2000000000*pi),5000000000),quota:{total:80,left:80},sellRate:0.03,tags:['내 은행'],opensAt:clk,closesAt:close,status:'open',promo:0,conditions:['만기일시지급식 단리','중도해지 시 약정이율의 50% 재계산'],baseRate:rd,taxType:'general'});}
if(!hasOpen(m,id,'savings')){var rs=r2(Math.max(1.2,br+0.35));pushO(m,{id:'of:'+id+':'+ym+':b125_sav',instId:id,kind:'savings',ym:ym,slot:'b125_sav',name:'차곡차곡 정기적금',headline:'연 '+rs.toFixed(2)+'% (우대 포함) · 월 최대 50만 · 24개월',rate:rs,baseRate:rs,termMonths:24,min:10000,max:500000,maxMonthly:500000,quota:{total:120,left:120},sellRate:0.03,tags:['내 은행','한정'],opensAt:clk,closesAt:close,status:'open',promo:0,conditions:['우대금리 조건: 급여이체 · 자동이체 · 첫 거래 · 카드 이용','만기 전 중도해지 시 기본이율의 50% 재계산'],taxType:'general'});}
if(!hasOpen(m,id,'youth')){var ry=r2(Math.max(1.5,br+0.45));pushO(m,{id:'of:'+id+':'+ym+':b125_youth',instId:id,kind:'youth',ym:ym,slot:'b125_youth',name:'청년도약계좌',headline:'연 '+ry.toFixed(2)+'% (우대 포함) · 월 최대 70만 · 60개월',rate:ry,baseRate:ry,termMonths:60,min:10000,max:700000,maxMonthly:700000,quota:{total:60,left:60},sellRate:0.02,tags:['내 은행','청년'],opensAt:clk,closesAt:close,status:'open',promo:0,conditions:['만 19~34세 · 연소득 7,500만원 이하','정부기여금 월 최대 3.3만원'],taxType:'youth'});}
if(!hasOpen(m,id,'irp'))pushO(m,{id:'of:'+id+':'+ym+':b125_irp',instId:id,kind:'irp',ym:ym,slot:'b125_irp',name:'IRP 첫 납입 우대',headline:'IRP 납입 세액공제 16.5% · 캐시백 없음',rate:0,termMonths:0,min:10000,max:9000000,quota:{total:60,left:60},sellRate:0.02,tags:['절세'],opensAt:clk,closesAt:close,status:'open',promo:0,cashback:0,bonusPct:0,conditions:['연금저축 600만 + IRP 합산 900만 세액공제','55세 이후 연금소득세 5.5% · 중도해지 16.5%']});if(!hasOpen(m,id,'pension'))pushO(m,{id:'of:'+id+':'+ym+':b125_pen',instId:id,kind:'pension',ym:ym,slot:'b125_pen',name:'연금저축 신규 가입',headline:'연금저축 납입 세액공제 16.5%',rate:0,termMonths:0,min:10000,max:9000000,quota:{total:60,left:60},sellRate:0.02,tags:['절세'],opensAt:clk,closesAt:close,status:'open',promo:0,cashback:0,bonusPct:0.02,conditions:['연금저축 연 600만 세액공제','55세 이후 연금 수령']});if(!hasOpen(m,id,'isa'))pushO(m,{id:'of:'+id+':'+ym+':b125_isa',instId:id,kind:'isa',ym:ym,slot:'b125_isa',name:'ISA 계좌 개설 이벤트',headline:'판매보수 0% · 비과세 200만(서민형 400만) · 3년 의무',rate:0,termMonths:0,min:100000,max:20000000,quota:{total:50,left:50},sellRate:0.02,tags:['절세'],opensAt:clk,closesAt:close,status:'open',promo:0,conditions:['연 2,000만 · 총 1억 납입한도','의무유지 3년 미만 해지 시 세제혜택 회수']});if(!hasOpen(m,id,'fx')){var fxDef=(Lc().FIN2_FX&&Lc().FIN2_FX.USD)||{off:-0.5};var bias=cl(((inst.fxDiscount||0.45)-0.5)*0.4,-0.3,0.3);var rfx=r2(Math.max(0.05,br+nz(fxDef.off,-0.5)+bias));pushO(m,{id:'of:'+id+':'+ym+':b125_fx',instId:id,kind:'fx',ym:ym,slot:'b125_fx',cur:'USD',termMonths:0,fxDiscountPct:40,name:'USD 외화예금 우대',headline:'USD 연 '+rfx.toFixed(2)+'% · 환전우대 40% · 자유입출',rate:rfx,min:100000,max:null,quota:{total:80,left:80},sellRate:0.03,opensAt:clk,closesAt:close,status:'open',promo:0,tags:['내 은행','환전우대'],conditions:['적용 스프레드 = 1% × (1 − 우대율 40%)','예금자보호(원화환산 합산)']});}}
function ensureCardOffers(s,inst,m){var d=dtOf(s.clock);var qk=d.y+'Q'+(Math.floor((d.m-1)/3)+1);if(!Array.isArray(m.cardOffers))m.cardOffers=[];if(m.cardOffers.some(function(c){return c&&c.instId===inst.id&&c.id.indexOf(':'+qk+':')>0&&c.status==='open';}))return;var all=(Lc().FIN2_CARD_TEMPLATES||[]).slice();if(!all.length)return;var checks=all.filter(function(t){return t.kind==='check';});var creds=all.filter(function(t){return t.kind!=='check';});var h=0;try{h=INT.zHash(inst.id+':'+qk)>>>0;}catch(e){h=7;}
var picks=[];if(checks.length)picks.push(checks[h%checks.length]);if(creds.length)picks.push(creds[(h>>>5)%creds.length]);picks.forEach(function(t,i){var cid='co:'+inst.id+':'+qk+':'+t.id;if(m.cardOffers.some(function(c){return c&&c.id===cid;}))return;var isAljit=(t.tier==='알짜');m.cardOffers.push({id:cid,instId:inst.id,templateId:t.id,name:t.name,kind:t.kind,tier:t.tier,annualFee:t.annualFee,prevSpend:t.prevSpend,cats:Object.assign({},t.cats||{}),cap:t.cap||0,miles:t.miles||0,benefit:t.benefit,openAt:s.clock||0,closeAt:isAljit?((s.clock||0)+150*DAY):0,status:'open',closeNotified:false});m.feed.unshift({at:s.clock||0,ym:m.ym,kind:'open',instId:inst.id,offerId:cid,text:'💳 '+inst.publicName+' 「'+t.name+'」 신규 카드 출시 — '+t.benefit});});if(m.feed.length>60)m.feed.length=60;}
function ensureSecOffers(s,inst,m){var br=baseRateOf(s),clk=s.clock||0,ym=m.ym,close=clk+25*DAY,id=inst.id;if(hasOpen(m,id,'els')||hasOpen(m,id,'dls'))return;var coupon=r2(cl(br+4.2,5,15)),ki=58,term=24,obs=[6,12,18,24];pushO(m,{id:'of:'+id+':'+ym+':b125_els',instId:id,kind:'els',ym:ym,slot:'b125_els',elsKind:'els',name:'ELS 24M',headline:'최대 연 '+coupon.toFixed(2)+'% · KI '+ki+'% · 24개월 · 관측 '+obs.join('/')+'M',rate:coupon,coupon:coupon,termMonths:term,ki:ki,kiType:'one-star',underlying:['kospi'],obsMonths:obs,strike:100,min:1000000,max:null,quota:{total:60,left:60},sellRate:0.04,opensAt:clk,closesAt:close,status:'open',promo:0,tags:['ELS','원금손실가능'],conditions:['기초자산 KOSPI200(전시장 지수) · KI '+ki+'% 이탈 시 만기 최대 −100% 손실','관측일 6·12·18·24개월 — 기준가 이상이면 조기상환(쿠폰 지급)','예금자보호 대상 아님 · 투자상품 · 원금손실 가능 · 최소 청약 100만원']});}
function ensureAmTemplates(inst){var L=Lc();var funds=L.FIN2_FUND_TEMPLATES,etfs=L.FIN2_ETF_TEMPLATES;if(!Array.isArray(funds)||!Array.isArray(etfs))return null;var uid=inst._uid,nm=inst.short||inst.publicName;var defs=[['b125f_'+uid+'_bond','fund',{id:'b125f_'+uid+'_bond',amId:inst.id,instId:inst.id,name:nm+' 국내채권형',kind:'fund',subtype:'bond',risk:'low',bench:'bond',weight:0.15,fee:0.32,perfFee:0,lockMonths:0,minInvest:100000,divYield:0,desc:'국고채·우량 회사채 중심 · 금리 하락 시 자본차익'}],['b125f_'+uid+'_eq','fund',{id:'b125f_'+uid+'_eq',amId:inst.id,instId:inst.id,name:nm+' 국내주식형',kind:'fund',subtype:'equity',risk:'high',bench:'bi',weight:1.0,fee:1.15,perfFee:0,lockMonths:0,minInvest:100000,divYield:0,desc:'전시장 시총지수(BI) 추종 국내주식형 · 고위험'}],['b125f_'+uid+'_tdf','fund',{id:'b125f_'+uid+'_tdf',amId:inst.id,instId:inst.id,name:nm+' TDF 2045',kind:'tdf',subtype:'tdf',risk:'mid',bench:'tdf',tdfTarget:2045,weight:0.6,fee:0.45,perfFee:0,lockMonths:0,minInvest:100000,divYield:0,desc:'은퇴 시점 2045 — 주식 비중 자동 글라이드패스'}],['b125e_'+uid+'_k200','etf',{id:'b125e_'+uid+'_k200',instId:inst.id,amId:inst.id,name:nm+' K200 ETF',kind:'etf',bench:'kospi',ter:0.16,lever:1,inverse:false,divYield:1.4,risk:'mid',minInvest:100000,desc:'KOSPI200 지수 추종 · 국내 대표 ETF'}]];var out=[];defs.forEach(function(x){var arr=(x[1]==='etf')?etfs:funds;var ex=arr.find(function(t){return t&&t.id===x[0];});if(!ex){arr.push(x[2]);ex=x[2];}
out.push(ex);});return out;}
function ensureAmOffers(s,inst,m){var tpls=ensureAmTemplates(inst);if(!tpls)return;var clk=s.clock||0,ym=m.ym,close=clk+25*DAY,id=inst.id;tpls.forEach(function(t,i){var isEtf=(t.kind==='etf');var kind=isEtf?'etf':(t.kind==='tdf'?'tdf':'fund');if(hasOpen(m,id,kind))return;var head=(isEtf?'ETF 총보수 연 '+(t.ter||0).toFixed(2)+'%':(kind==='tdf'?'TDF 운용보수 연 '+(t.fee||0).toFixed(2)+'%':'펀드 총보수 연 '+(t.fee||0).toFixed(2)+'%'));pushO(m,{id:'of:'+id+':'+ym+':b125_fd'+i,instId:id,kind:kind,ym:ym,slot:'b125_fd'+i,fundId:t.id,templateId:t.id,name:t.name+' 신규 가입',headline:head+' · '+(isEtf?'KOSPI 추종':(kind==='tdf'?'TDF 글라이드패스':'시장 지수 추종')),rate:0,termMonths:0,min:t.minInvest||100000,max:null,quota:{total:80,left:80},sellRate:0.02,opensAt:clk,closesAt:close,status:'open',promo:0,tags:[isEtf?'ETF':(kind==='tdf'?'TDF':'공모펀드'),t.risk==='high'?'고위험':(t.risk==='low'?'저위험':'중위험')],conditions:['기준가 1,000 · 총보수는 매일 NAV에서 차감',isEtf?'ETF 매수·매도 수수료 0.015% · 분배금 연 1회':'환매차익 15.4% 과세','예금자보호 대상 아님 · 투자상품 · 원금손실 가능']});});}
function ensureInsOffers(s,inst,m){if((m.offers||[]).some(function(o){return o&&o.instId===inst.id&&o.status==='open'&&o.ym===m.ym&&String(o.id).indexOf(':b125_ins')>0;}))return;var clk=s.clock||0,ym=m.ym,pi=priceIdx(s),id=inst.id,close=clk+25*DAY;var prods=(Lc().FIN2_INS_PRODUCTS||[]).filter(function(p){return p&&p.kind==='protect'&&p.sector==='nonlife';});prods.slice(0,3).forEach(function(pd,i){pushO(m,{id:'of:'+id+':'+ym+':b125_ins'+i,instId:id,kind:'ins',ym:ym,slot:'b125_ins'+i,productId:pd.id,name:pd.name+' 특판',headline:'월 '+fmt(Math.round(pd.monthly*pi))+' · 보장금 '+fmt(Math.round(pd.cover*pi))+(pd.disease?' · 3개월 면책':' · 즉시 보장'),rate:0,termMonths:12,monthly:Math.round(pd.monthly*pi),cover:Math.round(pd.cover*pi),min:0,max:0,quota:{total:80,left:80},sellRate:0.03,opensAt:clk,closesAt:close,status:'open',promo:0,tags:['보장성','내 보험사'],conditions:['월 자동납입 · 연 1회 보험금 청구',pd.desc]});});}
function ensureCapOffers(s,inst,m){if((m.offers||[]).some(function(o){return o&&o.instId===inst.id&&o.status==='open'&&o.ym===m.ym&&String(o.id).indexOf(':b125_cap')>0;}))return;var br=baseRateOf(s),clk=s.clock||0,ym=m.ym,id=inst.id,d=dtOf(clk),close=clk+25*DAY;var cps=Lc().FIN2_CAP_PRODUCTS||{};var kinds=['auto','lease','credit'];var lk=kinds[(d.m+(inst.tier||0))%3];var cp=cps[lk]||cps.auto;if(!cp)return;var promo=0.2;var rate=br+nz(inst.termBias,3.3)+(cp.add||0)-promo;if(lk==='credit'){var sc=(s.player&&s.player.creditScore)||820;rate+=(sc>=900?0:(sc>=800?0.5:(sc>=700?1.0:2.0)));}
rate=r2(Math.max(3.0,rate));pushO(m,{id:'of:'+id+':'+ym+':b125_cap0',instId:id,kind:'capital',ym:ym,slot:'b125_cap0',loanKind:lk,name:cp.name+' 특판',headline:'연 '+rate.toFixed(2)+'% · 최대 '+cp.months[cp.months.length-1]+'개월 · 금리 −'+promo.toFixed(2)+'%p',rate:rate,promo:promo,termMonths:cp.def,min:cp.min,max:cp.max,quota:null,opensAt:clk,closesAt:close,status:'open',tags:['특판','캐피탈','내 캐피탈'],conditions:['기존 대출센터(오토할부·리스·설비리스)와 같은 금리 체계 · 캐피탈 계좌 필요','월 원리금 균등상환 · 연체 시 신용점수 하락']});}
function ensureMineOffers(s,activeInsts){var m=s.fin;if(!m||typeof m!=='object'||!Array.isArray(m.offers))return;if(m.ym!==ymOf(s))return;activeInsts.forEach(function(inst){var sub=inst._sub;if(sub==='bank'){ensureBankOffers(s,inst,m);ensureCardOffers(s,inst,m);}
else if(sub==='securities')ensureSecOffers(s,inst,m);else if(sub==='am')ensureAmOffers(s,inst,m);else if(sub==='nonlife')ensureInsOffers(s,inst,m);else if(sub==='capital')ensureCapOffers(s,inst,m);});}
function sync(s){if(!s||!s.player)return null;var st=ensureState(s);if(!st)return null;var p=s.player;var L=Lc();var roster=L.FIN2_ROSTER||sim.FIN2_ROSTER||null;if(!Array.isArray(roster))return null;var map=sim._b125Map||(sim._b125Map={});var regs=st.regs,bizList=Array.isArray(p.businesses)?p.businesses:[];var activeUid={},seenUid={};bizList.forEach(function(b){if(!b||!TYPES[b.typeId])return;var uid=String(b.uid);seenUid[uid]=1;var tm=TYPES[b.typeId];var tier=cl(Math.round(+b.tier||0),0,2);var reg=regs[uid];if(!reg)reg=regs[uid]={uid:uid,id:PREFIX+uid,typeId:b.typeId,name:b.name||tm.label,sector:tm.sec[tier],sub:tm.sub,tier:tier,rating:tm.rating[tier],openedAt:s.clock||0,closedAt:0};reg.typeId=b.typeId;reg.sub=tm.sub;reg.tier=tier;reg.sector=tm.sec[tier];reg.rating=tm.rating[tier];reg.name=b.name||reg.name;if(isClosedBiz(s,b)){if(!reg.closedAt)reg.closedAt=s.clock||1;}else{reg.closedAt=0;activeUid[uid]=1;}});Object.keys(regs).forEach(function(uid){if(!seenUid[uid]&&!regs[uid].closedAt)regs[uid].closedAt=s.clock||1;});var active=[];Object.keys(map).forEach(function(k){delete map[k];});Object.keys(regs).forEach(function(uid){var reg=regs[uid];var act=!!activeUid[uid];var inst=buildInst(s,reg,act);map[reg.id]=inst;if(act)active.push(inst);});for(var i=roster.length-1;i>=0;i--)if(roster[i]&&roster[i]._b125)roster.splice(i,1);for(var j=active.length-1;j>=0;j--)roster.unshift(active[j]);if(s.fin&&typeof s.fin==='object'){if(!s.fin.health||typeof s.fin.health!=='object')s.fin.health={};var ym=ymOf(s);Object.keys(map).forEach(function(id){var it=map[id];var h=s.fin.health[id];if(!h)h=s.fin.health[id]={soundness:72,bis:it.bis||13,state:'normal',since:s.clock||0,note:''};if(it._mine){h.soundness=72;h.state='normal';h.lastYm=ym;h.note='';if(it.bis)h.bis=it.bis;}
else{h.soundness=0;h.state='normal';h.lastYm=ym;h.note='폐업·영업종료 — 기존 예금·적금은 만기까지 안전 정산(신규 가입 불가)';}});var closedIds={};Object.keys(regs).forEach(function(uid){if(regs[uid].closedAt)closedIds[regs[uid].id]=1;});(s.fin.offers||[]).forEach(function(o){if(o&&o.status==='open'&&closedIds[o.instId])o.status='closed';});(s.fin.cardOffers||[]).forEach(function(c){if(c&&c.status==='open'&&closedIds[c.instId])c.status='closed';});}
var fim=L.FIN_INST_MAP;if(fim){Object.keys(map).forEach(function(id){if(fim[id])return;var it=map[id];fim[id]={id:id,name:it.publicName,finSub:it._sub,industryId:'finance',corpType:'sme',tierOverride:'sme',pay:4200,preset:'sme_basic',wlb:3,ot:3,rankTrackId:'standard',hq:'서울',foundedYear:2026,employees:200,promoMult:1,retireAge:60,preferOverride:{},screenOverride:{},welfareAdd:null,events:[],internalVenture:false,esop:false,note:'내가 설립한 금융사',finMeta:{assetsEok:0,rating:it.rating,branches:1,online:true,loanDesk:true,__adltOff:false,hidden:false}};});}
try{mirrorDeposits(s,st);}catch(eMd){}
if(active.length){try{ensureMineOffers(s,active);}catch(eOf){}}
return active;}
function mirrorDeposits(s,st){var p=s.player,F=p.fin;if(!F)return;Object.keys(st.regs).forEach(function(uid){var reg=st.regs[uid];if(reg.sub!=='bank')return;var b=findBiz(s,uid);if(!b)return;var ext=0;(F.accounts||[]).forEach(function(a){if(a&&a.status!=='closed'&&a.instId===reg.id&&a.kind==='bank'&&a.wallet)ext+=Math.max(0,nz(a.wallet.balance,0));});(F.deposits||[]).forEach(function(d){if(d&&d.status==='active'&&d.instId===reg.id)ext+=Math.max(0,nz(d.principal,0));});(F.savings||[]).forEach(function(sv){if(sv&&sv.status==='active'&&sv.instId===reg.id)ext+=Math.max(0,nz(sv.paidTotal,0));});(F.cma||[]).forEach(function(c){if(c&&c.status==='active'&&c.instId===reg.id)ext+=Math.max(0,nz(c.balance,0));});var ops=b.ops||(b.ops={});var f=ops.finOps117;if(reg.closedAt||isClosedBiz(s,b)){if(f&&typeof f==='object'){f.extDep=0;f.extNow=0;f.extAcc=0;f.extW=0;f.extSeenAt=nz(s.clock,0);}ops.deposits=Math.round((f&&typeof f==='object'?nz(f.dep,0):0)/1e8);return;}if(f&&typeof f==='object'){var _b148now=nz(s.clock,0);if(typeof f.extSeenAt!=='number'||!isFinite(f.extSeenAt)){f.extSeenAt=_b148now;f.extAcc=0;f.extW=0;f.extDep=ext;}else{var _b148dt=_b148now-nz(f.extSeenAt,0);if(_b148dt>0){f.extAcc=nz(f.extAcc,0)+nz(f.extDep,0)*_b148dt;f.extW=nz(f.extW,0)+_b148dt;f.extSeenAt=_b148now;}f.extDep=ext;}f.extNow=ext;ops.deposits=Math.round((nz(f.dep,0)+Math.min(ext,Math.max(0,nz(f.eq,0))*28))/1e8);}
else{ops.deposits=Math.round(ext/1e8);}});}
function eqRef(s,uid){var st=ensureState(s);var reg=st&&st.regs[uid];if(!reg)return null;var b=findBiz(s,uid);if(!b)return null;var bt=(Lc().BIZ_MAP||{})[b.typeId];if(reg.sub==='bank'||reg.sub==='capital'){var a117=sim.finOps117;if(!a117||!bt)return null;var ops=b.ops||(b.ops={});var f=null;try{f=a117.ensureF(s,b,bt,ops);}catch(e0){f=ops.finOps117;}
if(!f)return null;return{get:function(){return nz(f.eq,0);},add:function(d){f.eq=Math.max(1,Math.round(nz(f.eq,0)+d));f.eqB125Adj=Math.round(nz(f.eqB125Adj,0)+d);},anchor:function(){return Math.max(nz(f.eq,0),nz(f.eqAnchor,nz(f.eq,0)));}};}
if(reg.sub==='securities'||reg.sub==='am'){var a118=sim.finOps118;if(!a118)return null;var fo=null;try{fo=a118.ensure(s,b);}catch(e1){fo=b.ops&&b.ops.finOps118;}
if(!fo)return null;return{get:function(){return nz(fo.equity,0);},add:function(d){fo.equity=Math.max(1,Math.round(nz(fo.equity,0)+d));fo.eqB125Adj=Math.round(nz(fo.eqB125Adj,0)+d);}};}
if(reg.sub==='nonlife'){var a119=sim.finOps119;if(!a119)return null;var s19=null;try{s19=a119.ensure(s,b);}catch(e2){s19=b.ops&&b.ops.finOps119;}
if(!s19)return null;return{get:function(){return nz(s19.cumNet,0);},add:function(d){s19.cumNet=Math.round(nz(s19.cumNet,0)+d);}};}
return null;}
sim._b125LoanInsts=function(s,opts){opts=opts||{};if(!s||!s.player)return[];try{sync(s);}catch(e0){}
var st=ensureState(s);var out=[];var subs=Lc().FIN_SUB_MAP||{};if(!st)return out;Object.keys(st.regs).forEach(function(uid){var reg=st.regs[uid];if(reg.closedAt||reg.sub==='am')return;var sd=subs[reg.sub]||{};if(!sd.lending)return;if(opts.tier&&opts.tier!=='all'&&opts.tier!=='mine'&&String(sd.tier)!==String(opts.tier))return;if(opts.finSub&&opts.finSub!==reg.sub)return;var q=String(opts.q||'').trim().toLowerCase();if(q&&String(reg.name).toLowerCase().indexOf(q)<0)return;out.push({id:reg.id,companyId:reg.id,name:'⭐ '+reg.name,finSub:reg.sub,finSubName:sd.name||reg.sub,finTier:sd.tier||'1',finIcon:sd.icon||'🏦',rating:reg.rating,branches:0,online:true,loanDesk:true,source:'mine',tier:null,payEntry:0});});return out;};sim.bizFin125LoanCheck=function(s,finId,amount){if(!finId||String(finId).indexOf(PREFIX)!==0)return null;var st=ensureState(s);var uid=String(finId).slice(PREFIX.length);var reg=st&&st.regs[uid];if(!reg)return{ok:false,msg:'내 금융사 정보를 찾을 수 없습니다'};if(reg.closedAt)return{ok:false,msg:'폐업한 금융사입니다 — 대출을 실행할 수 없습니다'};var b=findBiz(s,uid);if(!b||isClosedBiz(s,b))return{ok:false,msg:'영업 중이 아닌 금융사입니다'};var ref=eqRef(s,uid);if(!ref)return{ok:false,msg:'자금운용 상태를 찾을 수 없습니다'};var eq=ref.get();var out=0;(s.player.loans||[]).forEach(function(l){if(l&&l.finId===reg.id)out+=Math.max(0,nz(l.principal,0));});var capPct=reg.sub==='bank'?0.10:(reg.sub==='securities'?0.15:0.20);var room=Math.floor(eq*capPct)-out;amount=Math.max(0,Math.round(+amount||0));if(amount>room)return{ok:false,msg:'금산분리·자기대출 한도 초과 — '+reg.name+' 자기자본의 '+Math.round(capPct*100)+'% 이내(잔여 '+fmt(Math.max(0,room))+')만 대출할 수 있습니다'};return{ok:true,room:Math.max(0,room)};};sim.bizFin125LoanTaken=function(s,l){if(!l||!l.finId||String(l.finId).indexOf(PREFIX)!==0)return;var st=ensureState(s);var uid=String(l.finId).slice(PREFIX.length);var ref=eqRef(s,uid);if(!ref||!st)return;var isOd=(l.kind==='overdraft');var amt=isOd?0:Math.round(nz(l.principal,0));if(amt>0)ref.add(-amt);st.loan[l.uid]={finId:l.finId,rem:amt,pc:nz(l.paidCount,0)};var reg=st.regs[uid];if(reg&&amt>0)led(s,'금융',(l.productName||'대출')+' '+fmt(amt)+' 실행 — '+reg.name+' 자기자본에서 지급',0,true,[{k:'금융',t:reg.name+' 대출금 지급 — 자기자본 차감 '+fmt(amt)+' · 매 상환 원리금은 은행 자기자본으로 회수(화폐 창조 0)',a:0}]);};function uidOfId(instId){return(typeof instId==='string'&&instId.indexOf(PREFIX)===0)?instId.slice(PREFIX.length):null;}
function reconcile(s,d){var p=s.player,F=p.fin,st=ensureState(s);if(!F||!st)return;d=d||dtOf(s.clock);var chg=st.chg,seen=st.seen;function charge(instId,amt,label){amt=Math.round(+amt||0);if(!(amt>0))return 0;var uid=uidOfId(instId);if(!uid)return 0;var ref=eqRef(s,uid);if(!ref)return 0;                                                                                   var nm165=(st.regs[uid]?st.regs[uid].name:'내 금융사');var eqNow165=Math.max(0,Math.round(nz(ref.get(),0)));var anchNow165=(typeof ref.anchor==='function')?nz(ref.anchor(),eqNow165):eqNow165;var minRes165=Math.max(1,Math.ceil(Math.max(eqNow165,anchNow165)*0.5));var avail165=Math.max(0,eqNow165-minRes165);var pay165=Math.min(amt,avail165);var short165=amt-pay165;st.own[uid]=st.own[uid]||{paid:0,recv:0};if(pay165>0){ref.add(-pay165);st.own[uid].paid=Math.round(nz(st.own[uid].paid,0)+pay165);led(s,'금융',nm165+' '+label+' — 자기자본에서 지급',-pay165,false,[{k:'금융',t:label+' · '+nm165+' 자기자본 차감 '+fmt(pay165)+' (화폐 창조 0)',a:-pay165}]);try{s._ledgerRec=Math.round(nz(s._ledgerRec,0))+pay165;}catch(eLR165){}}if(short165>0){st.own[uid].short=Math.round(nz(st.own[uid].short,0)+short165);var fb165=findBiz(s,uid);var ff165=fb165&&fb165.ops&&fb165.ops.finOps117;if(ff165&&typeof ff165==='object'){ff165.b165Short=Math.round(nz(ff165.b165Short,0)+short165);ff165.b165ShortAt=nz(s.clock,0);}led(s,'금융',nm165+' '+label+' — 자기자본 부족 미지급 '+fmt(short165),0,true,[{k:'금융',t:label+' · '+nm165+' 자기자본 유보(최소 유보 '+fmt(minRes165)+')로 '+fmt(short165)+' 미지급 — 지급 가능액 '+fmt(avail165)+' 한도',a:0}]);try{if(ff165&&nz(s.clock,0)-nz(ff165.b165ShortFeedAt,0)>25*1440){ff165.b165ShortFeedAt=nz(s.clock,0);if(sim._int&&sim._int.pushFeed)sim._int.pushFeed(s,'⚠ '+nm165+' 자기자본 부족 — '+label+' '+fmt(short165)+' 미지급 (자기자본 유보 한도)','warn');}}catch(eFd165){}}return pay165;}
function credit(instId,amt,label){amt=Math.round(+amt||0);if(!(amt>0))return 0;var uid=uidOfId(instId);if(!uid)return 0;var ref=eqRef(s,uid);if(!ref)return 0;ref.add(amt);st.own[uid]=st.own[uid]||{paid:0,recv:0};st.own[uid].recv=Math.round(nz(st.own[uid].recv,0)+amt);return amt;}
(F.accounts||[]).forEach(function(a){if(!a||a.status==='closed'||a.migrated)return;if(uidOfId(a.instId)==null)return;if(a.kind!=='bank')return;var cur=Math.max(0,nz(a.wallet&&a.wallet.balance,0));var prev=st.bal[a.id];
                                                                                               
var r165=(st.b165int&&st.b165int[a.id])||null;
if(r165&&nz(s.clock,0)>=nz(r165.at,0)){if(nz(r165.net,0)>0)charge(a.instId,Math.round(r165.net),'입출금 예금 이자 지급');delete st.b165int[a.id];}
st.bal[a.id]=cur;});(F.deposits||[]).forEach(function(dep){if(!dep||uidOfId(dep.instId)==null)return;if(dep.status==='active'||chg['dep:'+dep.id])return;chg['dep:'+dep.id]=1;var int=nz(dep.payout,0)-nz(dep.principal,0);if(int>0)charge(dep.instId,int,'정기예금 이자 지급');});(F.savings||[]).forEach(function(sv){if(!sv||uidOfId(sv.instId)==null)return;if(sv.status==='active'||chg['sav:'+sv.id])return;chg['sav:'+sv.id]=1;var gov=(sv.kind==='youth')?nz(sv.govAdd,0):0;var int=nz(sv.payout,0)-nz(sv.paidTotal,0)-gov;if(int>0)charge(sv.instId,int,'적금 이자 지급');});(F.cma||[]).forEach(function(c){if(!c||uidOfId(c.instId)==null)return;if(c.status==='active'){var k4='cma:'+c.id;var prev=nz(seen[k4],0);var cur=nz(c.accrued,0);if(cur>prev)charge(c.instId,cur-prev,'단기금융 이자 적립');seen[k4]=cur;return;}
if(chg['cmac:'+c.id])return;chg['cmac:'+c.id]=1;var bal=nz(c.balance,0);var int4=nz(c.payout,0)-bal;if(int4>0)charge(c.instId,int4,'단기금융 이자 지급');});var pn=F.pension||{};['sav','irp'].forEach(function(k){var q=pn[k];if(!q||uidOfId(q.instId)==null)return;var kk='pen:'+k;var prev=nz(seen[kk],0);var cur=nz(q.accrued,0);if(cur>prev)charge(q.instId,cur-prev,'연금 운용수익 지급');seen[kk]=cur;});(F.ins||[]).forEach(function(ins){if(!ins||uidOfId(ins.instId)==null)return;var kp='insp:'+ins.id;var prevP=nz(seen[kp],0);var curP=nz(ins.paidTotal,0);if(curP>prevP)credit(ins.instId,curP-prevP,'보험료 수입');seen[kp]=curP;var kc='insc:'+ins.id;var prevC=nz(seen[kc],0);var curC=nz(ins.claimPaid,0);if(curC>prevC)charge(ins.instId,curC-prevC,'보험금 지급');seen[kc]=curC;if(ins.status!=='active'&&!chg['insx:'+ins.id]){chg['insx:'+ins.id]=1;if(nz(ins.payout,0)>0)charge(ins.instId,ins.payout,'만기·해약환급금 지급');}});(F.capLoans||[]).forEach(function(l){if(!l||uidOfId(l.instId)==null)return;var k='cap:'+l.id;if(!seen[k]){seen[k]={paid:0,out:nz(l.principal,0)};charge(l.instId,l.principal,'캐피탈 대출금 지급');}
var meta=seen[k];var paid=nz(l.paidTotal,0);if(paid>nz(meta.paid,0))credit(l.instId,paid-meta.paid,'캐피탈 대출 원리금 회수');meta.paid=paid;});(F.cardLoans||[]).forEach(function(l){if(!l||uidOfId(l.instId)==null)return;var k='crl:'+l.id;if(!seen[k]){seen[k]={paid:0,out:nz(l.principal,0)};charge(l.instId,l.principal,'카드대출금 지급');}
var meta=seen[k];var paid=nz(l.paidTotal,0);if(paid>nz(meta.paid,0))credit(l.instId,paid-meta.paid,'카드대출 원리금 회수');meta.paid=paid;});var loanNow={};(p.loans||[]).forEach(function(l){if(l&&l.uid)loanNow[l.uid]=l;});Object.keys(st.loan||{}).forEach(function(uid){var meta=st.loan[uid];var l=loanNow[uid];if(!l){if(!meta.done){meta.done=1;if(meta.rem>0){credit(meta.finId,meta.rem,'대출 원금 회수');meta.rem=0;}}return;}
var cur=Math.max(0,Math.round(nz(l.principal,0)));var diff=cur-nz(meta.rem,0);if(diff>0)charge(meta.finId,diff,'대출 한도 사용');else if(diff<0)credit(meta.finId,-diff,'대출 원금 회수');meta.rem=cur;if(nz(l.paidCount,0)>nz(meta.pc,0)){var ip=Math.min(nz(l.lastPaid,0),nz(l.lastInterest,0));if(ip>0)credit(meta.finId,ip,'대출 이자 수익');meta.pc=nz(l.paidCount,0);}});(F.els||[]).forEach(function(e){if(!e||uidOfId(e.instId)==null)return;var k='els:'+e.id;var prev=nz(seen[k],0);var cur=nz(e.paid,0);if(cur>prev)charge(e.instId,cur-prev,'ELS 쿠폰·상환 지급');seen[k]=cur;});(F.funds||[]).forEach(function(f){if(!f||uidOfId(f.instId)==null||f.status!=='sold')return;var k='fpf:'+f.id;var prev=nz(seen[k],0);var cur=nz(f.perfPaid,0);if(cur>prev)credit(f.instId,cur-prev,'펀드 성과보수 수입');seen[k]=cur;});}
function tick(s,d){if(!s||!s.player)return;try{sync(s);}catch(e1){}
try{reconcile(s,d);}catch(e2){}}
var API={v:V,version:'BIZFIN-MINE-B125',TYPES:TYPES,PREFIX:PREFIX,sync:sync,tick:tick,reconcile:reconcile,eqRef:eqRef,ensureState:ensureState,isClosedBiz:isClosedBiz,activeInsts:function(s){try{sync(s);}catch(e){}var st=s&&s.player&&s.player.bizFin125;if(!st)return[];return Object.keys(st.regs).filter(function(u){return!st.regs[u].closedAt;}).map(function(u){return instOf(st.regs[u].id);}).filter(Boolean);},regs:function(s){var st=s&&s.player&&s.player.bizFin125;return st?st.regs:{};}};sim.bizFin125=API;sim.bizFin125Sync=sync;root.RW_BIZFIN_B125=API;try{var L=Lc();if(L&&L.FIN2_STRATEGY&&!L.FIN2_STRATEGY.b125)L.FIN2_STRATEGY.b125={activity:100,promo:0.6,label:'내 금융사',desc:'내가 설립한 금융사 자체 상품'};}catch(eS){}
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('bizfin125',76,tick);else{var prev=sim.electDailyTick;sim.electDailyTick=function(s,d){try{if(typeof prev==='function')prev(s,d);}catch(e0){}tick(s,d);};}}catch(eReg){}})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var INT=sim._int||{};var VERSION='COMMODITY-B126';var DAY_MIN=1440;var SPREAD_HALF=0.002;var FEE_SPOT=0.0025;var STORE_DAILY=0.0001;var FEE_FUT=0.0006;var ROLL_FEE=0.0012;var MAINT=0.5;var WARN=0.75;var DEV_CAP=0.30;var COST_CAP_PP=0.06;var MACRO_DRIFT={precious:{boom:-0.0001,overheat:0.0004,recession:0.0010,recovery:0.0001},energy:{boom:0.0006,overheat:0.0010,recession:-0.0014,recovery:0.0002},industrial:{boom:0.0007,overheat:0.0003,recession:-0.0012,recovery:0.0003},agri:{boom:0.0002,overheat:0.0007,recession:-0.0005,recovery:0.0001}};var MACRO_TILT={precious:{boom:-0.02,overheat:0.04,recession:0.10,recovery:0.00},energy:{boom:0.05,overheat:0.10,recession:-0.12,recovery:0.00},industrial:{boom:0.06,overheat:0.02,recession:-0.10,recovery:0.00},agri:{boom:0.00,overheat:0.05,recession:-0.04,recovery:0.00}};var PH_NAME={boom:'호황',overheat:'과열',recession:'침체',recovery:'회복'};function L(){return INT.L||root.RW_LIFE||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:(d||0);}
function r2(v){return Math.round(v*100)/100;}
function zHash(str){try{return(sim.zHash32?sim.zHash32(String(str)):0)>>>0;}catch(e){return 0;}}
function h01(str){return zHash(str)/4294967296;}
function rn4(str){return(h01(str+'|a')+h01(str+'|b')+h01(str+'|c')+h01(str+'|d')-2)/0.82;}
function fail(msg){return{ok:false,msg:msg};}
function ok(o){var r=o||{};r.ok=true;return r;}
function feed(s,txt,kind){try{if(INT.pushFeed)INT.pushFeed(s,txt,kind||'info');else if(sim.pushFeed)sim.pushFeed(s,txt,kind||'info');}catch(e){}}
function led(s,label,amt,items){try{if(INT.ledgerAdd)INT.ledgerAdd(s,'투자',label,amt,false,items);}catch(e){}}
function fw(n){try{return sim.fmtWonX?sim.fmtWonX(Math.round(n)):(Math.round((+n||0)/10000)+'만원');}catch(e){return String(Math.round(+n||0));}}
function dayIdxOf(s){return Math.floor((s.clock||0)/DAY_MIN);}
function catalog(){var l=L();return(l&&Array.isArray(l.COMMODITY_CATALOG))?l.COMMODITY_CATALOG:[];}
function cats(){var l=L();return(l&&Array.isArray(l.COMMODITY_CATS))?l.COMMODITY_CATS:[];}
function byId(id){var a=catalog();for(var i=0;i<a.length;i++){if(a[i]&&a[i].id===id)return a[i];}return null;}
function byFutId(fid){var a=catalog();for(var i=0;i<a.length;i++){if(a[i]&&a[i].futId===fid)return a[i];}return null;}
function catDef(cid){var cs=cats();for(var i=0;i<cs.length;i++){if(cs[i]&&cs[i].id===cid)return cs[i];}return{id:cid,name:cid,icon:''};}
function catNameOf(cid){return catDef(cid).name;}
function catIconOf(cid){return catDef(cid).icon;}
function linkMap(){var l=L();return(l&&l.COMMODITY_COST_LINK)||{};}
function legacyFutIds(){var o={};((L().FUTURES)||[]).forEach(function(f){if(f&&f.id)o[f.id]=1;});return o;}
function seedHist(e,price){var n=30;var path=[0];var acc=0;var i;for(i=0;i<n-1;i++){acc+=rn4('cmhs|'+e.id+'|'+i)*(e.vol||0.015)*0.9;path.push(acc);}
var last=path[n-1];var out=[];for(i=0;i<n;i++)out.push(r2(Math.max((e.px||1)*0.25,price*Math.exp(path[i]-last))));out[n-1]=r2(price);return out;}
function ensure(s){if(!s||!s.player)return null;var c=s.cmdty;if(!c||typeof c!=='object')c=s.cmdty={};if(typeof c.v!=='number')c.v=1;if(!c.spot||typeof c.spot!=='object')c.spot={};if(!Array.isArray(c.fut))c.fut=[];if(!c.hist||typeof c.hist!=='object')c.hist={};if(!c.press||typeof c.press!=='object')c.press={};if(!c.idx||typeof c.idx!=='object')c.idx={};if(!Array.isArray(c.idx.hist))c.idx.hist=[];if(typeof c.lastTick!=='number')c.lastTick=-1;if(typeof c.seq!=='number')c.seq=1;if(typeof c.spotDebt!=='number')c.spotDebt=0;if(!c.stats||typeof c.stats!=='object')c.stats={};var st=c.stats;['liq','rolls','spotBuy','spotSell','futOpen','futClose','fees','realized'].forEach(function(k){if(typeof st[k]!=='number')st[k]=0;});if(!s.futures||typeof s.futures!=='object')s.futures={};var list=catalog();var changed=false;for(var i=0;i<list.length;i++){var e=list[i];if(!e||!e.id||!e.futId)continue;var m=s.futures[e.futId];if(!m||typeof m!=='object'||!(m.price>0)){s.futures[e.futId]={price:e.px,prev:e.px};m=s.futures[e.futId];changed=true;}
else if(!(m.prev>0))m.prev=m.price;if(!Array.isArray(c.hist[e.id])||!c.hist[e.id].length){c.hist[e.id]=seedHist(e,m.price);}
if(!c.spot[e.id])c.spot[e.id]={q:0,c:0};}
if(changed||typeof c.idx.v!=='number'||!(c.idx.v>0)){var v=idxValue(s);c.idx.v=v;if(!(c.idx.prev>0))c.idx.prev=v;if(!c.idx.hist.length)c.idx.hist=[v];}
return c;}
function idxValue(s){var list=catalog();var sum=0,wsum=0;for(var i=0;i<list.length;i++){var e=list[i];if(!e||!e.futId)continue;var w=(e.iw==null?1:+e.iw||0);if(w<=0)continue;sum+=(pxOf(s,e)/(e.px||1))*w;wsum+=w;}
return wsum>0?Math.round(sum/wsum*10000)/100:100;}
function pxOf(s,e){var m=s&&s.futures&&s.futures[e.futId];return(m&&m.price>0)?m.price:(e.px||1);}
function prevOf(s,e){var m=s&&s.futures&&s.futures[e.futId];return(m&&m.prev>0)?m.prev:pxOf(s,e);}
function fxRate(s){try{return sim.fxRateSafe?sim.fxRateSafe(s,'USD'):1400;}catch(e){return 1400;}}
function lotKrw(s,e){return Math.round(pxOf(s,e)*(e.mult||1)*fxRate(s));}
function seasonMul(e,m){var sa=e.season;if(Array.isArray(sa)&&sa.length===12){var v=+sa[m-1];if(v>0)return v;}return 1;}
function phaseOf(s){var ph=s&&s.living&&s.living.macro&&s.living.macro.phase;return(ph==='boom'||ph==='overheat'||ph==='recession'||ph==='recovery')?ph:'boom';}
function macroDriftOf(e,phase){var t=MACRO_DRIFT[e.cat]||MACRO_DRIFT.industrial;var v=t[phase];if(v==null)v=0;return v*(e.beta==null?1:e.beta);}
function macroTiltOf(e,phase){var t=MACRO_TILT[e.cat]||MACRO_TILT.industrial;var v=t[phase];if(v==null)v=0;return v*(e.beta==null?1:e.beta);}
function fairOf(e,month,phase){return(e.px||1)*seasonMul(e,month)*(1+macroTiltOf(e,phase));}
function dailyTick(s,d){if(!s||!s.player)return null;var c=ensure(s);var dayIdx=dayIdxOf(s);if(c.lastTick===dayIdx)return{skipped:true};c.lastTick=dayIdx;var dd=d||(sim.dt?sim.dt(s.clock):null)||{m:1};var month=dd.m||1;var phase=phaseOf(s);var list=catalog();var leg=legacyFutIds();var i;for(i=0;i<list.length;i++){var e=list[i];if(!e||!e.futId)continue;var m=s.futures[e.futId];if(!m){s.futures[e.futId]={price:e.px,prev:e.px};m=s.futures[e.futId];}
if(leg[e.futId])continue;m.prev=m.price;var cur=m.price;var fair=fairOf(e,month,phase);var pull=clamp((fair/cur-1)*0.015,-0.006,0.006);var drift=0.00005+pull+macroDriftOf(e,phase);if(c.press[e.id]>0){drift-=0.0015;c.press[e.id]=c.press[e.id]-1;}
var shock=rn4('cm|'+e.id+'|'+dayIdx)*(e.vol||0.015);var np=r2(cur*(1+shock+drift));if(!(np>0)||!isFinite(np))np=cur;m.price=r2(Math.max((e.px||1)*0.25,np));}
for(i=0;i<list.length;i++){e=list[i];if(!e||!e.id)continue;var h=c.hist[e.id];if(!Array.isArray(h))h=c.hist[e.id]=[];h.push(pxOf(s,e));while(h.length>30)h.shift();}
var idxV=idxValue(s);c.idx.prev=c.idx.v;c.idx.v=idxV;c.idx.hist.push(idxV);while(c.idx.hist.length>30)c.idx.hist.shift();spotFees(s);processFutures(s);return{idx:idxV};}
function spotFees(s){var c=s.cmdty,p=s.player,fxr=fxRate(s),list=catalog();for(var i=0;i<list.length;i++){var e=list[i];var h=e&&c.spot[e.id];if(!h||!(h.q>0))continue;var val=h.q*pxOf(s,e)*(e.mult||1)*fxr;var fee=Math.round(val*STORE_DAILY);if(fee<=0)continue;var need=fee+c.spotDebt;if(p.cash>=need){p.cash-=need;c.spotDebt=0;c.stats.fees+=fee;}
else{var paid=Math.max(0,Math.floor(p.cash));p.cash-=paid;c.spotDebt=need-paid;c.stats.fees+=paid;}}}
function futPnl(s,pos){var e=byId(pos.cid);if(!e)return 0;var per=(e.mult||1)*fxRate(s)*pos.qty;return(pxOf(s,e)-pos.entry)*pos.dir*per;}
function futNotional(s,pos,price){var e=byId(pos.cid);if(!e)return 0;return(price==null?pxOf(s,e):price)*(e.mult||1)*fxRate(s)*pos.qty;}
function futLiqPrice(s,pos){var e=byId(pos.cid);if(!e)return 0;var per=pos.qty*(e.mult||1)*fxRate(s);var adverse=(pos.margin*MAINT)/Math.max(1e-9,per);return pos.dir>0?pos.entry-adverse:pos.entry+adverse;}
function addFutProfit(p,pnl){try{p.lifetime.futProfit=nz(p.lifetime.futProfit,0)+Math.round(pnl);}catch(e){}}
function processFutures(s){var c=s.cmdty,p=s.player;var keep=[];for(var i=0;i<c.fut.length;i++){var pos=c.fut[i];var e=byId(pos.cid);if(!e)continue;var pnl=futPnl(s,pos);var equity=pos.margin+pnl;if(equity<=pos.margin*MAINT){var back=Math.max(0,Math.round(equity));p.cash+=back;c.stats.liq+=1;c.stats.realized+=Math.round(pnl);addFutProfit(p,pnl);feed(s,'🛢️ 원자재 선물 강제청산 — '+e.name+' '+(pos.dir>0?'롱':'숏')+' ×'+pos.lev+' · 증거금 '+fw(pos.margin)+' 중 '+fw(back)+' 회수 (유지증거금 50% 소진)','bad');continue;}
if(equity<pos.margin*WARN&&!pos.warned){pos.warned=true;feed(s,'⚠️ 원자재 선물 마진콜 경고 — '+e.name+' '+(pos.dir>0?'롱':'숏')+' ×'+pos.lev+' 평가손익 '+fw(Math.round(pnl)),'warn');}
if(pos.expiryAt&&s.clock>=pos.expiryAt){if(pos.autoRoll){var settled=Math.max(0,Math.round(pos.margin+pnl));p.cash+=settled;c.stats.realized+=Math.round(pnl);addFutProfit(p,pnl);var price=pxOf(s,e);var notional=price*(e.mult||1)*fxRate(s)*pos.qty;var newMargin=Math.max(1,Math.round(notional/pos.lev));var rfee=Math.max(1,Math.round(notional*ROLL_FEE));if(p.cash>=newMargin+rfee){p.cash-=(newMargin+rfee);c.stats.fees+=rfee;c.stats.rolls+=1;pos.entry=price;pos.margin=newMargin;pos.openedAt=s.clock;pos.expiryAt=s.clock+(e.expDays||30)*DAY_MIN;pos.warned=false;pos.rolls=nz(pos.rolls,0)+1;feed(s,'🔄 원자재 선물 자동 롤오버 — '+e.name+' '+(pos.dir>0?'롱':'숏')+' '+pos.qty+'계약 ×'+pos.lev+' · 새 만기 '+(e.expDays||30)+'일 · 롤오버 수수료 '+fw(rfee),'info');keep.push(pos);}else{feed(s,'🛢️ 원자재 선물 만기 — '+e.name+' 롤오버 증거금 부족으로 자동 결제 ('+(pnl>=0?'+':'')+fw(Math.round(pnl))+')','warn');}
continue;}
var back2=Math.max(0,Math.round(pos.margin+pnl));p.cash+=back2;c.stats.realized+=Math.round(pnl);addFutProfit(p,pnl);feed(s,'🛢️ 원자재 선물 만기 결제 — '+e.name+' '+(pos.dir>0?'롱':'숏')+' ×'+pos.lev+' '+pos.qty+'계약 ('+(pnl>=0?'+':'')+fw(Math.round(pnl))+')',pnl>=0?'money':'warn');continue;}
keep.push(pos);}
c.fut=keep;}
function stockpileShock(s){var c=ensure(s);if(!c)return null;var dayIdx=dayIdxOf(s);var out={};var txt=[];['COPPER','NICKEL'].forEach(function(id){var e=byId(id);if(!e)return;var m=s.futures[e.futId];if(!m)return;var drop=(id==='COPPER'?0.945:0.950)+h01('cms|'+id+'|'+dayIdx)*0.02;m.price=r2(Math.max((e.px||1)*0.25,m.price*drop));c.press[id]=14;var pct=Math.round((drop-1)*1000)/10;out[id]=pct;txt.push(e.name+' '+pct+'%');});if(txt.length)feed(s,'📦 조달청 원자재 비축 방출 — '+txt.join(' · ')+' (실물 공급 확대 · 14일 하락 압력)','warn');return out;}
function costDevOf(s,btId){var link=linkMap()[btId];if(!link||!link.w)return null;var sum=0,wsum=0;for(var cid in link.w){if(!Object.prototype.hasOwnProperty.call(link.w,cid))continue;var e=byId(cid);if(!e)continue;var w=+link.w[cid]||0;if(w<=0)continue;sum+=w*(pxOf(s,e)/(e.px||1));wsum+=w;}
if(!(wsum>0))return null;return clamp(sum/wsum-1,-DEV_CAP,DEV_CAP);}
function linkEffect(s,btId){var link=linkMap()[btId];if(!link||!link.w)return null;var dev=costDevOf(s,btId);if(dev==null)return null;var bt=((L().BIZ_MAP)||{})[btId]||{name:btId};var pp,mult=null;if(link.mode==='raw'){var cm=(sim.bizCostModelOf?sim.bizCostModelOf(bt):null)||{};var base=(cm.raw==null?0.18:cm.raw);if(!(base>0))return null;var cap=COST_CAP_PP/base;var adj=clamp(dev,-cap,cap);pp=adj*base;mult=1+adj;}else{pp=clamp(dev,-COST_CAP_PP,COST_CAP_PP);}
return{id:btId,name:bt.name||btId,mode:link.mode,dev:Math.round(dev*1000)/10,pp:Math.round(pp*1000)/10,mult:mult==null?null:Math.round(mult*1000)/1000,parts:Object.keys(link.w)};}
function costInfo(s){var lm=linkMap();var out=[];Object.keys(lm).forEach(function(btId){var le=linkEffect(s,btId);if(le)out.push(le);});out.sort(function(a,b){return Math.abs(b.pp)-Math.abs(a.pp)||(a.id<b.id?-1:1);});return out;}
function rawMultHook(s,b,bt){try{if(!s||!bt)return 1;var le=linkEffect(s,bt.id);return(le&&le.mult!=null)?le.mult:1;}catch(e){return 1;}}
function cogsAddHook(s,b,bt,rev){try{if(!s||!bt||!(rev>0))return 0;var le=linkEffect(s,bt.id);return(le&&le.mult==null)?Math.round(rev*(le.pp/100)):0;}catch(e){return 0;}}
function driftHook(s,futId){try{var e=byFutId(futId);if(!e)return 0;var phase=phaseOf(s);var dd=sim.dt?sim.dt(s.clock):null;var month=dd?dd.m:1;var cur=pxOf(s,e);var fair=fairOf(e,month,phase);var pull=clamp((fair/cur-1)*0.006,-0.003,0.003);return macroDriftOf(e,phase)+pull;}catch(err){return 0;}}
function usdGuard(s){try{if(sim.dlcGuardCurrency){var g=sim.dlcGuardCurrency(s,'USD');if(g)return g;}}catch(e){}return null;}
function buySpot(s,id,qty){if(!s||!s.player)return fail('게임 상태를 불러올 수 없습니다');var c=ensure(s),p=s.player;var e=byId(id);if(!e)return fail('원자재 종목을 찾을 수 없습니다');var g=usdGuard(s);if(g)return fail(g);qty=Math.floor(+qty||0);if(!(qty>=1)||qty>9999)return fail('수량은 1~9999단위');var fxr=fxRate(s);var px=pxOf(s,e);var unitKrw=px*(1+SPREAD_HALF)*(e.mult||1)*fxr;var gross=Math.round(unitKrw*qty);var fee=Math.round(gross*FEE_SPOT);var total=gross+fee;if(p.cash<total)return fail('현금 부족 — 필요 '+fw(total)+' (수수료 포함)');p.cash-=total;try{p.lifetime.spent=nz(p.lifetime.spent,0)+total;}catch(e0){}
var h=c.spot[e.id]||(c.spot[e.id]={q:0,c:0});h.q=nz(h.q,0)+qty;h.c=Math.round(nz(h.c,0)+total);c.stats.spotBuy+=1;c.stats.fees+=fee;led(s,'원자재 현물 매수 — '+e.name+' '+qty+'단위',-total,[{k:'투자',t:'원자재 현물 매입 — '+e.name+' '+qty+'단위 @ '+fw(Math.round(unitKrw))+' (단위당)',a:-gross},fee?{k:'투자',t:'원자재 거래 수수료 0.25% ('+e.name+')',a:-fee}:null].filter(Boolean));feed(s,'🛢️ 원자재 현물 매수 — '+e.name+' '+qty+'단위 @ '+fw(Math.round(unitKrw))+' (수수료 '+fw(fee)+')','info');return ok({total:total,fee:fee,qty:qty,unitKrw:Math.round(unitKrw),msg:'🛢️ 현물 매수 — '+e.name+' '+qty+'단위 ('+fw(total)+')'});}
function sellSpot(s,id,qty){if(!s||!s.player)return fail('게임 상태를 불러올 수 없습니다');var c=ensure(s),p=s.player;var e=byId(id);if(!e)return fail('원자재 종목을 찾을 수 없습니다');qty=Math.floor(+qty||0);if(!(qty>=1))return fail('수량은 1단위 이상');var h=c.spot[e.id]||(c.spot[e.id]={q:0,c:0});if(nz(h.q,0)<qty)return fail('보유 현물이 부족합니다 (보유 '+nz(h.q,0)+'단위)');var fxr=fxRate(s);var px=pxOf(s,e);var unitKrw=px*(1-SPREAD_HALF)*(e.mult||1)*fxr;var gross=Math.round(unitKrw*qty);var fee=Math.round(gross*FEE_SPOT);var net=Math.max(0,gross-fee);var debt=Math.min(c.spotDebt||0,net);c.spotDebt=Math.max(0,(c.spotDebt||0)-debt);net-=debt;var costPart=h.q>0?Math.round(nz(h.c,0)*qty/h.q):0;var pnl=net-costPart;h.q=nz(h.q,0)-qty;h.c=Math.max(0,nz(h.c,0)-costPart);if(h.q<=0){h.q=0;h.c=0;}
p.cash+=net;c.stats.spotSell+=1;c.stats.fees+=fee;c.stats.realized+=pnl;try{if(pnl>0)p.lifetime.earned=nz(p.lifetime.earned,0)+pnl;else p.lifetime.spent=nz(p.lifetime.spent,0)+(-pnl);}catch(e0){}
led(s,'원자재 현물 매도 — '+e.name+' '+qty+'단위',net,[{k:'투자',t:'원자재 현물 매각 — '+e.name+' '+qty+'단위 @ '+fw(Math.round(unitKrw)),a:gross},fee?{k:'투자',t:'원자재 거래 수수료 0.25% ('+e.name+')',a:-fee}:null,debt>0?{k:'투자',t:'현물 보관료 미납분 정산 ('+e.name+')',a:-debt}:null].filter(Boolean));feed(s,'🛢️ 원자재 현물 매도 — '+e.name+' '+qty+'단위 @ '+fw(Math.round(unitKrw))+' · 손익 '+(pnl>=0?'+':'')+fw(pnl),pnl>=0?'money':'warn');return ok({net:net,fee:fee,pnl:pnl,qty:qty,msg:'🛢️ 현물 매도 — '+e.name+' '+qty+'단위 · 손익 '+(pnl>=0?'+':'')+fw(pnl)});}
function futOpen(s,id,dir,qty,lev,autoRoll){if(!s||!s.player)return fail('게임 상태를 불러올 수 없습니다');var c=ensure(s),p=s.player;var e=byId(id);if(!e)return fail('원자재 종목을 찾을 수 없습니다');try{if(sim.ageOf&&sim.ageOf(s)<19)return fail('미성년자는 선물·옵션 등 파생상품(레버리지) 거래를 할 수 없습니다 (성인)');}catch(eA){}
var g=usdGuard(s);if(g)return fail(g);dir=+dir>=0?1:-1;lev=+lev;var LV=(L().FUT_LEVERAGES||[2,5,10,20]);if(LV.indexOf(lev)<0)return fail('레버리지는 2x·5x·10x·20x 중 선택');qty=Math.floor(+qty||0);if(qty<1||qty>100)return fail('계약 수는 1~100');var fxr=fxRate(s);var px=pxOf(s,e);var notional=px*(e.mult||1)*fxr*qty;var margin=Math.max(1,Math.round(notional/lev));var fee=Math.max(1,Math.round(notional*FEE_FUT));if(p.cash<margin+fee)return fail('증거금·수수료 부족 — 필요 '+fw(margin+fee));p.cash-=(margin+fee);c.stats.fees+=fee;c.stats.futOpen+=1;var pos={uid:'cm'+(c.seq++),cid:e.id,futId:e.futId,dir:dir,qty:qty,lev:lev,entry:px,margin:margin,openedAt:s.clock,expiryAt:(s.clock||0)+(e.expDays||30)*DAY_MIN,autoRoll:!!autoRoll,warned:false,rolls:0};c.fut.push(pos);led(s,'원자재 선물 증거금 — '+e.name+' '+(dir>0?'롱':'숏')+' '+qty+'계약 ×'+lev,-(margin+fee),[{k:'투자',t:e.name+' 선물 '+(dir>0?'롱':'숏')+' '+qty+'계약 ×'+lev+' 증거금 (원자재 거래소 예치 · 진입가 '+px+')',a:-margin},{k:'투자',t:e.name+' 선물 진입 수수료 0.06%',a:-fee}]);feed(s,'🛢️ 원자재 선물 진입 — '+e.name+' '+(dir>0?'롱':'숏')+' '+qty+'계약 ×'+lev+' · 증거금 '+fw(margin)+' · 만기 '+(e.expDays||30)+'일'+(autoRoll?' · 자동 롤오버':''),'info');return ok({pos:pos,margin:margin,fee:fee,msg:'🛢️ 선물 진입 — '+e.name+' '+(dir>0?'롱':'숏')+' '+qty+'계약 ×'+lev+' · 증거금 '+fw(margin)});}
function futClose(s,uid){if(!s||!s.player)return fail('게임 상태를 불러올 수 없습니다');var c=ensure(s),p=s.player;var i=-1;for(var k=0;k<c.fut.length;k++){if(c.fut[k].uid===uid){i=k;break;}}
if(i<0)return fail('보유 원자재 선물 포지션이 없습니다');var pos=c.fut[i];var e=byId(pos.cid)||{name:pos.cid,mult:1};var pnl=Math.round(futPnl(s,pos));var fee=Math.max(0,Math.round(futNotional(s,pos)*FEE_FUT));var back=Math.max(0,Math.round(pos.margin+pnl-fee));p.cash+=back;c.stats.futClose+=1;c.stats.fees+=fee;c.stats.realized+=pnl;addFutProfit(p,pnl);c.fut.splice(i,1);led(s,'원자재 선물 청산 — '+e.name+' '+(pos.dir>0?'롱':'숏')+' ×'+pos.lev,back,[{k:'투자',t:e.name+' 선물 청산 — 증거금 반환',a:Math.max(0,Math.round(pos.margin))},pnl?{k:'투자',t:e.name+' 선물 평가손익 ('+(pos.dir>0?'롱':'숏')+' ×'+pos.lev+')',a:pnl}:null,fee?{k:'투자',t:e.name+' 선물 청산 수수료 0.06%',a:-fee}:null].filter(Boolean));feed(s,'🛢️ 원자재 선물 청산 — '+e.name+' '+(pos.dir>0?'롱':'숏')+' ×'+pos.lev+' · '+(pnl>=0?'이익 +':'손실 ')+fw(Math.abs(pnl))+' (수수료 '+fw(fee)+')',pnl>=0?'money':'warn');return ok({pnl:pnl,back:back,fee:fee,msg:'🛢️ 선물 청산 — '+e.name+' · '+(pnl>=0?'이익 +':'손실 ')+fw(Math.abs(pnl))});}
function setAutoRoll(s,uid,on){var c=ensure(s);if(!c)return fail('게임 상태를 불러올 수 없습니다');for(var k=0;k<c.fut.length;k++){if(c.fut[k].uid===uid){c.fut[k].autoRoll=(on==null)?!c.fut[k].autoRoll:!!on;return ok({autoRoll:c.fut[k].autoRoll});}}
return fail('보유 원자재 선물 포지션이 없습니다');}
function snapshot(s){var c=ensure(s);if(!c)return null;var fxr=fxRate(s);var dd=sim.dt?sim.dt(s.clock):{m:1};var month=dd.m||1;var phase=phaseOf(s);var list=catalog();var entries=[];var spotVal=0,spotCost=0,futPnlSum=0,futMarginSum=0;for(var i=0;i<list.length;i++){var e=list[i];if(!e||!e.id)continue;var price=pxOf(s,e),prev=prevOf(s,e);var chgPct=prev>0?(price/prev-1)*100:0;var lot=Math.round(price*(e.mult||1)*fxr);var h=c.spot[e.id]||{q:0,c:0};var evalK=Math.round(nz(h.q,0)*lot);var pnlK=evalK-nz(h.c,0);if(h.q>0){spotVal+=evalK;spotCost+=nz(h.c,0);}
entries.push({id:e.id,name:e.name,code:e.code||e.id,cat:e.cat,catName:catNameOf(e.cat),catIcon:catIconOf(e.cat),unit:e.unit||'',mult:e.mult||1,px:price,prev:prev,chgPct:chgPct,lotKrw:lot,askKrw:Math.round(price*(1+SPREAD_HALF)*(e.mult||1)*fxr),bidKrw:Math.round(price*(1-SPREAD_HALF)*(e.mult||1)*fxr),season:seasonMul(e,month),beta:e.beta==null?1:e.beta,expDays:e.expDays||30,desc:e.desc||'',hold:nz(h.q,0),holdCost:nz(h.c,0),holdEval:evalK,holdPnl:pnlK,hist:(c.hist[e.id]||[]).slice(-30),linked:[]});}
var lm=linkMap();Object.keys(lm).forEach(function(bid){var lk=lm[bid];if(!lk||!lk.w)return;Object.keys(lk.w).forEach(function(cid){for(var j=0;j<entries.length;j++){if(entries[j].id===cid){if(entries[j].linked.indexOf(bid)<0)entries[j].linked.push(bid);break;}}});});var positions=c.fut.map(function(pos){var e=byId(pos.cid)||{name:pos.cid,mult:1,unit:''};var pnl=Math.round(futPnl(s,pos));futPnlSum+=pnl;futMarginSum+=pos.margin;var daysLeft=pos.expiryAt?Math.max(0,Math.ceil((pos.expiryAt-s.clock)/DAY_MIN)):null;return{uid:pos.uid,cid:pos.cid,name:e.name,dir:pos.dir,qty:pos.qty,lev:pos.lev,entry:pos.entry,margin:pos.margin,price:pxOf(s,e),pnl:pnl,liqPrice:Math.round(futLiqPrice(s,pos)*100)/100,expiryAt:pos.expiryAt,daysLeft:daysLeft,autoRoll:!!pos.autoRoll};});return{entries:entries,cats:cats(),phase:phase,phaseName:PH_NAME[phase]||phase,fx:fxr,month:month,idx:{v:c.idx.v,prev:c.idx.prev,hist:(c.idx.hist||[]).slice(-30)},spotVal:spotVal,spotCost:spotCost,spotPnl:spotVal-spotCost,futPnl:futPnlSum,futMargin:futMarginSum,positions:positions,cost:costInfo(s),spotDebt:c.spotDebt||0,stats:c.stats,press:c.press};}
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('cmdty126',25,dailyTick,'__b126wrap');}catch(eReg){}
try{if(sim.actions&&typeof sim.actions.procStockpile==='function'&&!sim.actions.procStockpile.__b126w){var _origPS=sim.actions.procStockpile;var _wrapPS=function(){var r=_origPS.apply(this,arguments);try{if(r&&r.ok)stockpileShock(sim.state);}catch(eSp){}return r;};_wrapPS.__b126w=true;sim.actions.procStockpile=_wrapPS;}}catch(eWp){}
var API={v:VERSION,version:VERSION,ensure:ensure,catalog:catalog,cats:cats,byId:byId,byFutId:byFutId,linkMap:linkMap,pxOf:pxOf,prevOf:prevOf,fxRate:fxRate,lotKrw:lotKrw,snapshot:snapshot,costInfo:costInfo,costDevOf:costDevOf,linkEffect:linkEffect,idxValue:idxValue,buy:function(id,qty){return buySpot(sim.state,id,qty);},sell:function(id,qty){return sellSpot(sim.state,id,qty);},futOpen:function(id,dir,qty,lev,autoRoll){return futOpen(sim.state,id,dir,qty,lev,autoRoll);},futClose:function(uid){return futClose(sim.state,uid);},setAutoRoll:function(uid,on){return setAutoRoll(sim.state,uid,on);},buySpot:buySpot,sellSpot:sellSpot,futOpenRaw:futOpen,futCloseRaw:futClose,futPnl:futPnl,futNotional:futNotional,futLiqPrice:futLiqPrice,dailyTick:dailyTick,stockpileShock:stockpileShock,spotFees:spotFees,processFutures:processFutures,_hooks:{drift:driftHook,rawMult:rawMultHook,cogsAdd:cogsAddHook},_const:{SPREAD_HALF:SPREAD_HALF,FEE_SPOT:FEE_SPOT,STORE_DAILY:STORE_DAILY,FEE_FUT:FEE_FUT,ROLL_FEE:ROLL_FEE,MAINT:MAINT,WARN:WARN,DEV_CAP:DEV_CAP,COST_CAP_PP:COST_CAP_PP,MACRO_DRIFT:MACRO_DRIFT,MACRO_TILT:MACRO_TILT}};sim.cmdtyB126=API;root.RW_CMDTY126=API;sim.cmdtyB126Drift=driftHook;sim.cmdtyB126RawMult=rawMultHook;sim.cmdtyB126CogsAdd=cogsAddHook;sim.cmdtyB126Tick=dailyTick;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var VERSION='TAX-BURN-B128';var B={share:0.90,unit:1e8,k:0.45,decay:0.985,maxDefl:6.0,deflMin:-3.0,pxFloor:0.5,pressMax:1e7};var OLD_W={inheritance:0.50,gift:0.50,jongbuse:0.50,property:0.40,capital_gains:0.35,dividend:0.35,corporate:0.30,income:0.35,vat:0.35,auto:0.30,wealth:0.45,customs:0.30,annuity:0.30,other:0.30};var META={inheritance:{name:'상속세',payer:'국세청'},gift:{name:'증여세',payer:'국세청'},jongbuse:{name:'종합부동산세',payer:'국세청'},property:{name:'재산세',payer:'지자체(위택스)'},capital_gains:{name:'양도소득세·증권거래세',payer:'국세청'},dividend:{name:'배당소득세',payer:'국세청(원천징수)'},corporate:{name:'법인세',payer:'국세청'},income:{name:'소득세·종합소득세',payer:'국세청'},vat:{name:'부가가치세',payer:'국세청'},auto:{name:'취득세·자동차세·개소세',payer:'국세청·지자체'},wealth:{name:'금융자산 보유세·유보금 부담금',payer:'국세청'},customs:{name:'관세',payer:'관세청'},annuity:{name:'특허 연차료',payer:'특허청'},other:{name:'기타 세금·공과금',payer:'국세청·지자체'}};function nz(v,d){v=+v;return isFinite(v)?v:d;}
function cl(v,a,b){return v<a?a:(v>b?b:v);}
function r2(v){return Math.round(v*100)/100;}
function ensureF(s){try{return sim.ensureFisc?sim.ensureFisc(s):(s.fisc||(s.fisc={}));}catch(e){return s&&(s.fisc=s.fisc||{});}}
function shareOf(f){return cl(nz(f&&f.burnShare,B.share),0,1);}
function yearOf(s){try{return sim.dt(s.clock).y;}catch(e){return 0;}}
function scaleNow(){try{var v=sim.currencyScaleNow?sim.currencyScaleNow():1;return(v>0&&isFinite(v))?v:1;}catch(e){return 1;}}
function wonBigE135(a){const g=Math.round(a/1e16);if(g>=1e4){const h=Math.floor(g/1e4),r=g%1e4;return h.toLocaleString('ko-KR')+'해'+(r?' '+r.toLocaleString('ko-KR')+'경':'')+'원';}const v=a/1e16;return(v>=100?g:Math.round(v*10)/10).toLocaleString('ko-KR')+'경원';}
function fw(n){if(n==null||!isFinite(n))return'-';n=n/scaleNow();var neg=n<0,a=Math.abs(Math.round(n)),out;if(a<10000)out=a.toLocaleString('ko-KR')+'원';else if(a<1e8){var m=a/1e4;out=(m>=100?Math.round(m):Math.round(m*10)/10).toLocaleString('ko-KR')+'만원';}
else if(a<1e12){var e2=a/1e8;out=(e2>=100?Math.round(e2):Math.round(e2*10)/10).toLocaleString('ko-KR')+'억원';}
else if(a>=1e16)out=wonBigE135(a);else out=(Math.round(a/1e11)/10).toLocaleString('ko-KR')+'조원';return(neg?'-':'')+out;}
function hook(s,kind,amt){if(!s||!(amt>0))return;var f=ensureF(s);if(!f)return;if(typeof f.burned!=='number'||!isFinite(f.burned)||f.burned<0)f.burned=0;if(typeof f.burnPress!=='number'||!isFinite(f.burnPress)||f.burnPress<0)f.burnPress=0;if(typeof f.burnShare!=='number'||!isFinite(f.burnShare))f.burnShare=B.share;var share=shareOf(f);var burned=Math.round(amt*share);if(burned<0)burned=0;if(burned>amt)burned=amt;var welNew=amt-burned;var oldW=Math.round(amt*(OLD_W[kind]!=null?OLD_W[kind]:OLD_W.other));f.welfare=Math.max(0,Math.round(nz(f.welfare,0)+welNew-oldW));f.burned+=burned;f.absorbed=f.burned;var y=yearOf(s);if(f.burnYear!==y){f.burnYear=y;f.yearBurned=0;f.yearBurnByType={};}
f.yearBurned=nz(f.yearBurned,0)+burned;if(!f.burnByType||typeof f.burnByType!=='object')f.burnByType={};if(!f.yearBurnByType||typeof f.yearBurnByType!=='object')f.yearBurnByType={};f.burnByType[kind]=(f.burnByType[kind]||0)+burned;f.yearBurnByType[kind]=(f.yearBurnByType[kind]||0)+burned;var px=1;try{px=sim.priceIndexOf?sim.priceIndexOf(s):1;}catch(e0){px=1;}
if(!(px>0)||!isFinite(px))px=1;f.burnPress=cl(f.burnPress+burned/(B.unit*px),0,B.pressMax);f.pressure=cl(f.burnPress/10,0,1);f.lastBurnKind=kind;f.lastBurnAmt=burned;f.lastBurnAt=s.clock;}
function daily(s,m,R){if(!s||!m)return;var f=ensureF(s);var e=s.econ;var press=nz(f.burnPress,0);if(press<0)press=0;var defl=Math.min(B.maxDefl,press*B.k);var infMax=(R&&typeof R.inflMax==='number'&&isFinite(R.inflMax))?R.inflMax:5.0;var inf=nz(m.inflation,2.4);if(defl>1e-9){inf=r2(cl(inf-defl,B.deflMin,infMax));press*=B.decay;if(press<1e-6)press=0;}
if(!isFinite(inf))inf=2.4;m.inflation=inf;f.burnPress=press;f.deflNow=r2(defl);f.pressure=cl(defl/B.maxDefl,0,1);if(inf<0)f.deflDays=nz(f.deflDays,0)+1;if(e){var cr=e.currencyReform;var base=(cr&&typeof cr.basePriceIndex==='number'&&isFinite(cr.basePriceIndex)&&cr.basePriceIndex>1)?cr.basePriceIndex:1;var floor=B.pxFloor*base;if(typeof e.priceIndex!=='number'||!isFinite(e.priceIndex)||e.priceIndex<=0)e.priceIndex=base;if(e.priceIndex<floor)e.priceIndex=floor;}}
function setShare(s,share){var f=ensureF(s);if(!f)return{ok:false,msg:'상태 없음'};var v=+share;if(!isFinite(v))return{ok:false,msg:'잘못된 값'};if(v>1)v=v/100;v=cl(v,0,1);f.burnShare=Math.round(v*100)/100;return{ok:true,share:f.burnShare,msg:'세수 소각 집중도 '+Math.round(f.burnShare*100)+'% — 복지·재분배 '+Math.round((1-f.burnShare)*100)+'%'};}
function summary(s){var f=ensureF(s)||{};var share=shareOf(f);var burnBy=(f.burnByType&&typeof f.burnByType==='object')?f.burnByType:{};var rows=Object.keys(f.byType||{}).map(function(k){var mm=META[k]||META.other;var amt=nz(f.byType[k],0);var b=nz(burnBy[k],Math.round(amt*share));return{kind:k,name:mm.name,payer:mm.payer,amount:amt,burn:b,welfare:Math.max(0,amt-b)};}).filter(function(x){return x.amount>0;}).sort(function(a,b){return b.amount-a.amount;});var macro=(s&&s.living&&s.living.macro)||{};var infl=nz(macro.inflation,0),defl=nz(f.deflNow,0);var treasury=nz(f.treasury,0),totalTax=nz(f.totalTax,0),welfare=nz(f.welfare,0),burned=nz(f.burned,0);return{treasury:treasury,totalTax:totalTax,welfare:welfare,absorbed:burned,burned:burned,burnShare:share,year:(f.year==null?null:f.year),yearTotal:nz(f.yearTotal,0),yearByType:f.yearByType||{},yearBurned:nz(f.yearBurned,0),pressure:nz(f.pressure,0),burnPressure:nz(f.burnPress,0),deflationNow:defl,deflationEffect:defl,deflDays:nz(f.deflDays,0),redistributionRate:treasury>0?welfare/treasury:0,burnRate:totalTax>0?burned/totalTax:share,rows:rows,inflation:infl,inflationDampPct:Math.round(defl*10)/10,netInflation:infl,deflation:infl<0,inflationFloor:!!(s&&s.econ&&s.econ.pxFloorHit),inflationFloorRaw:(s&&s.econ&&typeof s.econ.pxFloorRaw==='number')?s.econ.pxFloorRaw:null};}
function cardHtml(s){var sm;try{sm=summary(s);}catch(e0){return'';}
var pct=Math.round(sm.burnShare*100);var infl=sm.inflation,defl=sm.deflationNow,isDefl=infl<0,isFloor=!!sm.inflationFloor;var inflTxt=infl.toFixed(isFloor?2:1)+'%';var sumTxt='올해 세수 '+fw(sm.yearTotal)+' · 소각 '+fw(sm.yearBurned)+' · 누적 소각 '+fw(sm.burned)+' · 물가 '+inflTxt+(isFloor?' (하한 도달)':(isDefl?' (디플레)':''));var h='<div class="card" id="fiscal-card" data-sec-key="taxburn-b128" data-sec-sum="'+sumTxt.replace(/"/g,'')+'">'+'<div class="tb128" data-biz-sub="1">'+'<h3>💰 세수 소각 · 물가 억제</h3>'+'<div class="kv"><span class="k">올해 걷은 세수 · 소각</span><span class="v">'+fw(sm.yearTotal)+' 중 '+fw(sm.yearBurned)+' 소각 ('+pct+'%)</span></div>'+'<div class="kv"><span class="k">누적 세수 · 통화 소각</span><span class="v">'+fw(sm.totalTax)+' 중 '+fw(sm.burned)+' 소각 ('+Math.round(sm.burnRate*100)+'%)</span></div>'+'<div class="kv"><span class="k">물가 압력 · 디플레 효과</span><span class="v">오늘 '+(defl>0?'−'+defl.toFixed(2):'0.00')+'%p · 물가 '+inflTxt+(isFloor?' <span class="tag warn">물가 하한 도달</span> (실제 변화 0.00% · 억제분 −'+(sm.inflationFloorRaw!=null?Math.abs(sm.inflationFloorRaw).toFixed(2):defl.toFixed(2))+'%p 미반영)':(isDefl?' <span class="tag bad">디플레이션</span>':(defl>0?' <span class="tag good">소각 억제 중</span>':'')))+'</span></div>'+'<div class="kv"><span class="k">소각 압력 잔량 · 디플레 일수</span><span class="v">'+(Math.round(sm.burnPressure*10)/10)+' · '+sm.deflDays+'일</span></div>'+'<div class="kv"><span class="k">복지·재분배 (최소선)</span><span class="v">'+fw(sm.welfare)+' ('+Math.round(sm.redistributionRate*100)+'%)</span></div>'+(sm.rows.length?'<div class="muted" style="font-weight:700;margin:6px 0 4px">세목별 소각 내역</div><div class="list">'+sm.rows.slice(0,8).map(function(r){return'<div class="item"><div class="l"><div class="t">'+r.name+'</div><div class="d">세수 '+fw(r.amount)+' → 소각 '+fw(r.burn)+' · 복지 '+fw(Math.max(0,r.amount-r.burn))+'</div></div></div>';}).join('')+'</div>':'<div class="muted">아직 걷힌 세금이 없습니다 — 세금을 낼 때마다 즉시 통화 소각됩니다.</div>')+'<div class="muted" style="font-weight:700;margin:6px 0 4px">소각 집중 비중 (정책)</div><div class="chip-row">'+[70,80,90,100].map(function(p){return'<button type="button" class="chip sm'+(pct===p?' on':'')+'" data-a="taxBurnSet" data-val="'+p+'">'+p+'%'+(p===90?' 기본':'')+'</button>';}).join('')+'</div>'+(isFloor?'<div class="note warn" id="taxburn-floor-note">📉 물가 하한 도달 — 누적 물가가 하한(개혁 기준 ×0.50)에 닿아 추가 하락이 정지되어 실제 변화율 0.00%로 보고됩니다'+(sm.inflationFloorRaw!=null?' (억제 전 '+Number(sm.inflationFloorRaw).toFixed(2)+'%p)':'')+'.</div>':'')+'<div class="note">세금으로 걷은 돈은 국고에 쌓이지 않고 즉시 태워 사라집니다(통화 소각). 시중 화폐가 줄면 물가 상승이 눌리고, 소각 압력(1억원 = 1.0)이 인플레이션을 넘어서면 물가상승률이 실제로 마이너스(디플레이션 · 하한 −3% · 누적 물가 하한 ×0.5)가 됩니다. 복지·재분배는 최소선(기본 10%)만 남기며, 소각 비중은 위에서 조절할 수 있습니다.</div>'+'</div></div>';return h;}
function floorI(){return B.deflMin;}
var API={v:VERSION,version:VERSION,B:B,hook:hook,daily:daily,summary:summary,cardHtml:cardHtml,setShare:setShare};sim.taxBurnB128Hook=hook;sim.taxBurnB128Daily=daily;sim.taxBurnB128Summary=summary;sim.taxBurnB128FloorI=floorI;sim.taxBurnB128CardHtml=cardHtml;sim.taxBurnB128SetShare=setShare;sim.taxBurnB128=API;try{sim.fiscalSummary=summary;}catch(e1){}
root.RW_TAXBURN_B128=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var VERSION='SAVE-SLIM-B134';if(sim.saveSlimB134&&sim.saveSlimB134.version===VERSION)return;var W=root.RW_WORLD||{};var L=root.RW_LIFE||{};var PREFIX='RWLZ134:';var RTAG='__b134r';var SAVE_KEY='rwsim.save.v1';var SLOT_COUNT=sim.SLOT_COUNT||5;var TFS=['m','d','mo','y'];var stats={saves:0,loads:0,fallbacks:0,trimKeys:0,trimDropped:0,lastJson:0,lastBytes:0,lastB64:0,regionsOut:0};function utf8Encode(str){if(typeof TextEncoder!=='undefined'){try{return new TextEncoder().encode(str);}catch(e0){}}
if(typeof Buffer!=='undefined')return Uint8Array.from(Buffer.from(str,'utf8'));var out=[];for(var i=0;i<str.length;i++){var c=str.charCodeAt(i);if(c<128)out.push(c);else if(c<2048)out.push(192|(c>>6),128|(c&63));else out.push(224|(c>>12),128|((c>>6)&63),128|(c&63));}return Uint8Array.from(out);}
function utf8Decode(u){if(typeof TextDecoder!=='undefined'){try{return new TextDecoder().decode(u);}catch(e0){}}
if(typeof Buffer!=='undefined')return Buffer.from(u).toString('utf8');var s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);return s;}
var B64C='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';function bytesToB64(bytes){var n=bytes.length,out='',CH=32256;for(var i=0;i<n;i+=CH){var end=Math.min(n,i+CH),chunk=new Array(end-i);for(var j=i;j<end;j++)chunk[j-i]=bytes[j];out+=(typeof btoa==='function'?btoa(String.fromCharCode.apply(null,chunk)):Buffer.from(chunk).toString('base64'));}
return out;}
var B64LUT=(function(){var t=new Int16Array(128).fill(-1);for(var i=0;i<64;i++)t[B64C.charCodeAt(i)]=i;return t;})();function b64ToBytes(str){str=String(str||'');var n=str.length;while(n>0&&str.charCodeAt(n-1)===61)n--;var out=new Uint8Array((n*3)>>2),p=0;for(var i=0;i<n;i+=4){var a=B64LUT[str.charCodeAt(i)],b=B64LUT[str.charCodeAt(i+1)];var c=i+2<n?B64LUT[str.charCodeAt(i+2)]:-1,d=i+3<n?B64LUT[str.charCodeAt(i+3)]:-1;out[p++]=(a<<2)|(b>>4);if(c>=0)out[p++]=((b&15)<<4)|(c>>2);if(d>=0)out[p++]=((c&3)<<6)|d;}
return out.subarray(0,p);}
var LEN_BASE=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];var LEN_EXTRA=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];var DIST_BASE=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];var DIST_EXTRA=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];var CL_ORDER=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];var LEN_CODE=new Uint8Array(259);(function(){for(var c=0;c<29;c++){var b=LEN_BASE[c],n=c<28?LEN_BASE[c+1]:259;for(var l=b;l<n&&l<=258;l++)LEN_CODE[l]=c;}LEN_CODE[258]=28;})();var DIST_CODE=new Uint8Array(32769);(function(){for(var d=1;d<=32768;d++){var c=0;while(c<29&&DIST_BASE[c+1]<=d)c++;DIST_CODE[d]=c;}})();function BitWriter(cap){this.a=new Uint8Array(cap||65536);this.n=0;this.acc=0;this.nb=0;}
BitWriter.prototype.ensure=function(k){if(this.n+k<=this.a.length)return;var Ln=this.a.length;while(Ln<this.n+k)Ln*=2;var b=new Uint8Array(Ln);b.set(this.a.subarray(0,this.n));this.a=b;};BitWriter.prototype.bits=function(val,n){if(!n)return;this.acc|=(val&((1<<n)-1))<<this.nb;this.nb+=n;while(this.nb>=8){this.ensure(1);this.a[this.n++]=this.acc&255;this.acc>>>=8;this.nb-=8;}};BitWriter.prototype.code=function(c,len){for(var i=len-1;i>=0;i--){this.acc|=((c>>>i)&1)<<this.nb;if(++this.nb===8){this.ensure(1);this.a[this.n++]=this.acc&255;this.acc=0;this.nb=0;}}};BitWriter.prototype.align=function(){if(this.nb>0){this.ensure(1);this.a[this.n++]=this.acc&255;this.acc=0;this.nb=0;}};BitWriter.prototype.done=function(){this.align();return this.a.subarray(0,this.n);};function huffLengths(freq,maxBits){var n=freq.length,i,j;var syms=[];for(i=0;i<n;i++)if(freq[i]>0)syms.push(i);var out=new Uint8Array(n);if(syms.length===0)return out;if(syms.length===1){out[syms[0]]=1;return out;}
var leaves=[];for(i=0;i<syms.length;i++){var s=syms[i];leaves.push({w:freq[s],s:[s]});}
leaves.sort(function(a,b){return a.w-b.w||a.s[0]-b.s[0];});var list=leaves;for(var lvl=1;lvl<maxBits;lvl++){var pk=[];for(i=0;i+1<list.length;i+=2)pk.push({w:list[i].w+list[i+1].w,s:list[i].s.concat(list[i+1].s)});var merged=[],a=0,b=0;while(a<leaves.length&&b<pk.length){if(leaves[a].w<=pk[b].w)merged.push(leaves[a++]);else merged.push(pk[b++]);}
while(a<leaves.length)merged.push(leaves[a++]);while(b<pk.length)merged.push(pk[b++]);list=merged;}
var take=2*syms.length-2;for(i=0;i<take&&i<list.length;i++){var ss=list[i].s;for(j=0;j<ss.length;j++)out[ss[j]]++;}
return out;}
function canonCodes(lens,n){var blCount=new Int32Array(16),i,len;for(i=0;i<n;i++)blCount[lens[i]||0]++;blCount[0]=0;var nextCode=new Int32Array(16),code=0;for(len=1;len<=15;len++){code=(code+blCount[len-1])<<1;nextCode[len]=code;}
var codes=new Int32Array(n);for(i=0;i<n;i++){len=lens[i]||0;if(len)codes[i]=nextCode[len]++;}
return codes;}
function lz77(src,opts){opts=opts||{};var n=src.length,WIN=32768,HSIZE=32768,HMASK=HSIZE-1,MINM=3,MAXM=258;var maxChain=opts.maxChain||48;var head=new Int32Array(HSIZE).fill(-1),prev=new Int32Array(WIN);var syms=new Int32Array(65536),lens=new Int32Array(65536),dists=new Int32Array(65536),cnt=0;var i=0;function h3(p){return((src[p]<<10)^(src[p+1]<<5)^src[p+2])&HMASK;}
function insert(p,h){if(p+2<n){var hh=h==null?h3(p):h;var prv=head[hh];prev[p&(WIN-1)]=prv;head[hh]=p;return prv;}return-1;}
function scan(p,startCur,prevBest){if(p+2>=n)return null;var cur=startCur,steps=0,best=prevBest||0,bestCur=-1;var maxL=n-p;if(maxL>MAXM)maxL=MAXM;while(cur>=0&&steps<maxChain){if(p-cur>WIN)break;if(src[cur]===src[p]&&src[cur+1]===src[p+1]&&src[cur+2]===src[p+2]){var l=3;while(l<maxL&&src[cur+l]===src[p+l])l++;if(l>best){best=l;bestCur=cur;if(l===maxL)break;}}
cur=prev[cur&(WIN-1)];steps++;}
return(best>=MINM&&bestCur>=0)?{len:best,cur:bestCur}:null;}
function push(sym,len,dist){if(cnt>=syms.length){var g=syms.length*2;var a=new Int32Array(g);a.set(syms);syms=a;var b=new Int32Array(g);b.set(lens);lens=b;var c=new Int32Array(g);c.set(dists);dists=c;}
syms[cnt]=sym;lens[cnt]=len;dists[cnt]=dist;cnt++;}
while(i<n){var h=(i+2<n)?h3(i):-1;var prv=h>=0?insert(i,h):-1;var m=h>=0?scan(i,prv,0):null;if(m&&m.len>=MINM){if(m.len<MAXM&&i+3<n){var h2=h3(i+1);var m2=scan(i+1,head[h2],m.len);if(m2&&m2.len>m.len){push(src[i],0,0);i++;continue;}}
var len=m.len,dist=i-m.cur,lc=LEN_CODE[len];push(257+lc,len,dist);for(var k2=1;k2<len;k2++)insert(i+k2,null);i+=len;continue;}
push(src[i],0,0);i++;}
return{syms:syms,lens:lens,dists:dists,cnt:cnt};}
function writeBlockTokens(bw,tok,s,e,finalBlock){var i;var litFreq=new Int32Array(286),distFreq=new Int32Array(30);for(i=s;i<e;i++){var sy=tok.syms[i];litFreq[sy]++;if(sy>=257)distFreq[DIST_CODE[tok.dists[i]]]++;}
litFreq[256]=1;if(distFreq[0]===0)distFreq[0]=1;var litLens=huffLengths(litFreq,15),distLens=huffLengths(distFreq,15);var litCodes=canonCodes(litLens,286),distCodes=canonCodes(distLens,30);var hlit=286;while(hlit>257&&!litLens[hlit-1])hlit--;var hdist=30;while(hdist>1&&!distLens[hdist-1])hdist--;var seqLen=hlit+hdist,seq=new Uint8Array(seqLen);for(i=0;i<hlit;i++)seq[i]=litLens[i];for(i=0;i<hdist;i++)seq[hlit+i]=distLens[i];var rSym=[],rExt=[],clFreq=new Int32Array(19);function emitCL(sym,ext){rSym.push(sym);rExt.push(ext);clFreq[sym]++;}
i=0;while(i<seqLen){var v=seq[i],run=1;while(i+run<seqLen&&seq[i+run]===v)run++;if(v===0){var r=run;while(r>0){if(r>=11){var k=Math.min(138,r);emitCL(18,k-11);r-=k;}else if(r>=3){var k2=Math.min(10,r);emitCL(17,k2-3);r-=k2;}else{emitCL(0,0);r--;}}}else{emitCL(v,0);var r2=run-1;while(r2>0){if(r2>=3){var k3=Math.min(6,r2);emitCL(16,k3-3);r2-=k3;}else{emitCL(v,0);r2--;}}}
i+=run;}
var clLens=huffLengths(clFreq,7),clCodes=canonCodes(clLens,19);var hclen=19;while(hclen>4&&!clLens[CL_ORDER[hclen-1]])hclen--;bw.bits(finalBlock?1:0,1);bw.bits(2,2);bw.bits(hlit-257,5);bw.bits(hdist-1,5);bw.bits(hclen-4,4);for(i=0;i<hclen;i++)bw.bits(clLens[CL_ORDER[i]],3);for(i=0;i<rSym.length;i++){var ss=rSym[i],ee=rExt[i];bw.code(clCodes[ss],clLens[ss]);if(ss===16)bw.bits(ee,2);else if(ss===17)bw.bits(ee,3);else if(ss===18)bw.bits(ee,7);}
for(i=s;i<e;i++){var sym=tok.syms[i];bw.code(litCodes[sym],litLens[sym]);if(sym>=257){var li=sym-257;if(LEN_EXTRA[li])bw.bits(tok.lens[i]-LEN_BASE[li],LEN_EXTRA[li]);var d=tok.dists[i],dc=DIST_CODE[d];bw.code(distCodes[dc],distLens[dc]);if(DIST_EXTRA[dc])bw.bits(d-DIST_BASE[dc],DIST_EXTRA[dc]);}}
bw.code(litCodes[256],litLens[256]);}
function writeStored(bw,src){var n=src.length,p=0;if(n===0){bw.bits(1,1);bw.bits(0,2);bw.align();bw.bits(0,16);bw.bits(65535,16);return;}
do{var len=Math.min(65535,n-p),last=(p+len>=n);bw.bits(last?1:0,1);bw.bits(0,2);bw.align();bw.bits(len,16);bw.bits((~len)&65535,16);bw.ensure(len);bw.a.set(src.subarray(p,p+len),bw.n);bw.n+=len;p+=len;}while(p<n);}
function deflateRaw(src,opts){opts=opts||{};if(!src||!src.length){var w0=new BitWriter(16);writeStored(w0,src||new Uint8Array(0));return w0.done();}
var tok=lz77(src,opts),blockTok=opts.blockTokens||4096;var bw=new BitWriter(Math.max(1024,src.length>>1));try{var s=0;while(s<tok.cnt){var e=Math.min(tok.cnt,s+blockTok);writeBlockTokens(bw,tok,s,e,e>=tok.cnt);s=e;}}catch(e1){var w2=new BitWriter(src.length+16);writeStored(w2,src);return w2.done();}
var dyn=bw.done();var storedSize=Math.ceil(src.length/65535)*5+src.length;if(dyn.length<=storedSize||src.length<64)return dyn;var ws=new BitWriter(storedSize+16);writeStored(ws,src);return ws.done();}
function buildHuff(lens,n){var count=new Int32Array(16),offs=new Int32Array(16),i;for(i=0;i<n;i++)count[lens[i]||0]++;count[0]=0;var total=0;for(i=1;i<=15;i++){offs[i]=total;total+=count[i];}
var symbols=new Int32Array(total);for(i=0;i<n;i++){var l=lens[i]||0;if(l)symbols[offs[l]++]=i;}
return{count:count,symbols:symbols};}
var FIXED_LIT=null,FIXED_DIST=null;function fixedTables(){if(FIXED_LIT)return;var ll=new Uint8Array(288),dl=new Uint8Array(32),i;for(i=0;i<144;i++)ll[i]=8;for(i=144;i<256;i++)ll[i]=9;for(i=256;i<280;i++)ll[i]=7;for(i=280;i<288;i++)ll[i]=8;for(i=0;i<32;i++)dl[i]=5;FIXED_LIT=buildHuff(ll,288);FIXED_DIST=buildHuff(dl,32);}
function inflateRaw(src){var pos=0,bitbuf=0,bitcnt=0,n=src.length;var out=new Uint8Array(Math.max(1024,n*3)),outN=0;function grow(k){if(outN+k<=out.length)return;var Ln=out.length;while(Ln<outN+k)Ln*=2;var nb=new Uint8Array(Ln);nb.set(out.subarray(0,outN));out=nb;}
function bits(need){while(bitcnt<need){var b=pos<n?src[pos++]:0;bitbuf|=b<<bitcnt;bitcnt+=8;}var v=bitbuf&((1<<need)-1);bitbuf>>>=need;bitcnt-=need;return v;}
function decodeSym(h){var code=0,first=0,index=0;for(var len=1;len<=15;len++){code|=bits(1);var cnt=h.count[len];if(code-cnt<first)return h.symbols[index+(code-first)];index+=cnt;first+=cnt;first<<=1;code<<=1;}
throw new Error('b134 inflate: bad huffman code');}
function inflateBlock(litH,distH){for(;;){var sym=decodeSym(litH);if(sym<256){grow(1);out[outN++]=sym;}
else if(sym===256)break;else{sym-=257;if(sym>=29)throw new Error('b134 inflate: bad length sym');var len=LEN_BASE[sym]+(LEN_EXTRA[sym]?bits(LEN_EXTRA[sym]):0);var ds=decodeSym(distH);if(ds>=30)throw new Error('b134 inflate: bad dist sym');var dist=DIST_BASE[ds]+(DIST_EXTRA[ds]?bits(DIST_EXTRA[ds]):0);if(dist>outN||dist<=0)throw new Error('b134 inflate: bad distance');grow(len);for(var i=0;i<len;i++){out[outN]=out[outN-dist];outN++;}}}}
var last=0;while(!last){last=bits(1);var type=bits(2);if(type===0){bitbuf=0;bitcnt=0;var len2=src[pos]|(src[pos+1]<<8),nlen=src[pos+2]|(src[pos+3]<<8);pos+=4;if((len2^65535)!==nlen)throw new Error('b134 inflate: bad stored len');grow(len2);out.set(src.subarray(pos,pos+len2),outN);outN+=len2;pos+=len2;}else if(type===1){fixedTables();inflateBlock(FIXED_LIT,FIXED_DIST);}
else if(type===2){var hlit=bits(5)+257,hdist=bits(5)+1,hclen=bits(4)+4;var clLens=new Uint8Array(19),i2;for(i2=0;i2<hclen;i2++)clLens[CL_ORDER[i2]]=bits(3);var clH=buildHuff(clLens,19);var all=new Uint8Array(hlit+hdist),k=0;while(k<all.length){var s=decodeSym(clH);if(s<16)all[k++]=s;else if(s===16){if(k===0)throw new Error('b134 inflate: cl16 at 0');var pr=all[k-1],rep=3+bits(2);while(rep-->0&&k<all.length)all[k++]=pr;}
else if(s===17){var rep2=3+bits(3);while(rep2-->0&&k<all.length)all[k++]=0;}
else{var rep3=11+bits(7);while(rep3-->0&&k<all.length)all[k++]=0;}}
inflateBlock(buildHuff(all.subarray(0,hlit),hlit),buildHuff(all.subarray(hlit),hdist));}else throw new Error('b134 inflate: bad block type '+type);}
return out.subarray(0,outN);}
var regDefCache=null,regListCache=null;function valEq(a,b){if(a===b)return true;if(a===null||b===null||typeof a!=='object'||typeof b!=='object')return false;if(Array.isArray(a)!==Array.isArray(b))return false;var ka=Object.keys(a),kb=Object.keys(b);if(ka.length!==kb.length)return false;for(var i=0;i<ka.length;i++){var k=ka[i];if(!Object.prototype.hasOwnProperty.call(b,k))return false;if(!valEq(a[k],b[k]))return false;}
return true;}
function defaultRegions(){if(regDefCache)return regDefCache;var list=W.REGION_LIST||[],map={};for(var i=0;i<list.length;i++){var reg=list[i];var owner=(W.INITIAL_OWNERS_RESOLVED&&W.INITIAL_OWNERS_RESOLVED[reg.key])||(W.INITIAL_OWNERS&&W.INITIAL_OWNERS[reg.key])||'neutral';map[reg.id]={owner:owner,troops:owner==='neutral'?reg.guard:Math.round(reg.guard*1.4),support:0,dev:reg.dev,biz:[],pop:reg.pop,ruin:false,recon:{stage:0,type:null,landmark:false,doneAt:0},awaitDispose:false,tributeUntil:0,tribute:0,priceMult:1,incomeMult:1};}
regDefCache=map;regListCache=list;return map;}
function cloneDef(d){var o={};for(var k in d){var v=d[k];o[k]=(v!==null&&typeof v==='object')?(Array.isArray(v)?[]:{stage:v.stage,type:v.type,landmark:v.landmark,doneAt:v.doneAt}):v;}
return o;}
function packRegions(s){var rg=s&&s.regions;if(!rg||typeof rg!=='object'||rg[RTAG]===1)return null;var defs=defaultRegions();var d={},n=0,missing=null;var ids=Object.keys(rg);for(var i=0;i<ids.length;i++){var id=ids[i],r=rg[id];if(!r||typeof r!=='object'||Array.isArray(r)){d[id]=r;n++;continue;}
var def=defs[id];if(!def){d[id]=r;n++;continue;}
var dd=null;for(var k in r){if(!Object.prototype.hasOwnProperty.call(r,k))continue;if(Object.prototype.hasOwnProperty.call(def,k)&&valEq(r[k],def[k]))continue;if(!dd)dd={};dd[k]=r[k];}
if(dd){d[id]=dd;n++;}}
var list=regListCache||[];for(var j=0;j<list.length;j++){if(!Object.prototype.hasOwnProperty.call(rg,list[j].id)){if(!missing)missing=[];missing.push(list[j].id);}}
stats.regionsOut=n;var out={__b134r:1,d:d};if(missing)out.x=missing;return out;}
function unpackRegions(p){if(!p||typeof p!=='object'||p[RTAG]!==1)return p;var d=p.d||{},defs=defaultRegions(),list=W.REGION_LIST||[],out={};var skip=null;if(Array.isArray(p.x)&&p.x.length){skip={};for(var q=0;q<p.x.length;q++)skip[p.x[q]]=1;}
for(var i=0;i<list.length;i++){var id=list[i].id;if(skip&&skip[id])continue;var base=cloneDef(defs[id]);var dd=d[id];if(dd&&typeof dd==='object'){for(var k in dd){if(Object.prototype.hasOwnProperty.call(dd,k))base[k]=dd[k];}}
out[id]=base;}
for(var id2 in d){if(!Object.prototype.hasOwnProperty.call(out,id2))out[id2]=d[id2];}
return out;}
var HELD_LIM={m:180,d:260,mo:60,y:15};var WATCH_LIM={m:60,d:120,mo:36,y:10};var WATCH_MAX=12;var ST_LIM={m:24,d:60,mo:12,y:5};var COIN_LIM={m:24,d:60,mo:12,y:5};var FU_LIM={m:60,d:120,mo:36,y:10};var FX_LIM={m:60,d:120,mo:36,y:10};                                                                                   function heldKeys(s){var h={};try{var ps=(s.player&&s.player.stocks)||{};for(var id in ps)if(ps[id]&&ps[id].qty>0)h['st:'+id]=1;}catch(e1){}
try{var stx=(s.x4&&s.x4.stock)||{};var mg=stx.margin;if(mg&&mg.positions)for(var id2 in mg.positions)if(mg.positions[id2]&&mg.positions[id2].qty>0)h['st:'+id2]=1;if(stx.pshort)for(var id3 in stx.pshort)if(stx.pshort[id3]&&stx.pshort[id3].qty>0)h['st:'+id3]=1;}catch(e2){}
try{var u=s.universe;if(u&&u.pin)h['st:'+u.pin]=1;}catch(e3){}
try{var jo=s.player&&s.player.job&&s.player.job.options;if(jo&&jo.stockId&&jo.qty>0)h['st:'+jo.stockId]=1;}catch(e4){}
try{var stm=s.stocks||{};for(var id4 in stm){var m=stm[id4];if(m&&!m._uni&&m.controlledBy==='me')h['st:'+id4]=1;}}catch(e5){}
try{var pc=(s.player&&s.player.coins)||{};for(var cid in pc)if(pc[cid]&&pc[cid].qty>0)h['coin:'+cid]=1;}catch(e6){}
try{var pf=(s.player&&s.player.fx)||{};for(var cur in pf)if(typeof pf[cur]==='number'&&pf[cur]>0)h['fx:'+cur]=1;}catch(e7){}
try{var fl=s.fut||[];for(var fi=0;fi<fl.length;fi++)if(fl[fi]&&fl[fi].futId)h['fu:'+fl[fi].futId]=1;}catch(e8){}
try{var cf=(s.cmdty&&s.cmdty.fut)||[],cat=L.COMMODITY_CATALOG||[];for(var ci=0;ci<cf.length;ci++){if(!cf[ci]||!cf[ci].cid)continue;for(var cj=0;cj<cat.length;cj++)if(cat[cj]&&cat[cj].id===cf[ci].cid&&cat[cj].futId)h['fu:'+cat[cj].futId]=1;}}catch(e9){}
return h;}
function watchKeys(s){var h={};try{var u=s&&s.universe;if(u&&Array.isArray(u.viewed)){var vl=u.viewed.length;var v0=vl>WATCH_MAX?vl-WATCH_MAX:0;for(var vi=v0;vi<vl;vi++){var vid=u.viewed[vi];if(vid)h['st:'+vid]=1;}}}catch(e1){}
return h;}
function limForCandle(kind,held,watch){if(held)return HELD_LIM;if(watch)return WATCH_LIM;if(kind==='st')return ST_LIM;if(kind==='coin')return COIN_LIM;if(kind==='fu')return FU_LIM;if(kind==='fx')return FX_LIM;return ST_LIM;}
function trimCandles(s){var c=s&&s.candles;if(!c||typeof c!=='object'||c.__b93c===1)return null;var held=heldKeys(s),watch=watchKeys(s),out={},dropped=0,keys=0,pruned=0;var stm=(s&&s.stocks)||{},stmN=0;for(var sk in stm){stmN++;break;}
var coinMap=null;try{var cl=(s&&s.x4&&s.x4.stock&&s.x4.stock.coins)||[];if(cl.length){coinMap={};for(var ci=0;ci<cl.length;ci++){var cn=cl[ci];if(cn&&cn.id)coinMap[cn.id]=cn;}}}catch(eC){coinMap=null;}
for(var key in c){keys++;var src=c[key];if(!src||typeof src!=='object'||Array.isArray(src)){out[key]=src;continue;}
var cidx=key.indexOf(':');var kind=cidx>0?key.slice(0,cidx):'';var id=key.slice(cidx+1);var isHeld=!!held[key];
if(!isHeld){if(kind==='coin'&&coinMap&&(!coinMap[id]||!coinMap[id].listed)){pruned++;continue;}if(kind==='st'&&stmN>0&&(!stm[id]||stm[id].delisted===true)){pruned++;continue;}}
var lim=limForCandle(kind,isHeld,!!watch[key]);var co={},any=false,extra=false,tf,ti;for(ti=0;ti<4;ti++){tf=TFS[ti];if(!(tf in src))continue;var arr=src[tf];if(!Array.isArray(arr)){co[tf]=src[tf];continue;}var cap=lim[tf];if(arr.length>cap){co[tf]=arr.slice(arr.length-cap);dropped+=arr.length-cap;any=true;}else co[tf]=arr;}
for(var k2 in src){if(TFS.indexOf(k2)<0){extra=true;break;}}
if(extra){for(var k3 in src)co[k3]=src[k3];}
out[key]=any?co:src;}
stats.trimKeys=keys;stats.trimDropped=dropped;stats.trimPruned=pruned;return(dropped>0||pruned>0)?out:null;}
function hasStorage(){try{return typeof localStorage!=='undefined'&&!!localStorage;}catch(e){return false;}}
function isSeasonState(s){return!!(s&&s.season&&s.season.v===1&&s.season.id);}
function slotDataKey(n){return'rwsim.save.slot.'+n;}
function slotMetaKey(n){return'rwsim.save.slot.'+n+'.meta';}
function quickSaveValid(s){if(!s||typeof s!=='object'||!s.player||typeof s.player!=='object')return false;if(typeof s.clock!=='number'||!isFinite(s.clock))return false;if(typeof s.player.name!=='string'||!s.player.name)return false;if(typeof s.player.cash!=='number'||!isFinite(s.player.cash))return false;return true;}
function decodeState(raw){if(typeof raw==='string'&&raw.indexOf(PREFIX)===0){var bytes=b64ToBytes(raw.slice(PREFIX.length));var jsonBytes=inflateRaw(bytes);return JSON.parse(utf8Decode(jsonBytes));}
return origDecodeSaveState(raw);}
function encodeState(s){var restore=null,prePackCandles=null,packedSwapped=false;try{try{if(s.regions&&typeof s.regions==='object'&&s.regions[RTAG]!==1){var pr=packRegions(s);if(pr){restore=restore||[];restore.push(['regions',s.regions]);s.regions=pr;}}}catch(eR){}
try{var tr=trimCandles(s);if(tr){restore=restore||[];restore.push(['candles',s.candles]);s.candles=tr;}}catch(eC){}
if(s.candles&&typeof s.candles==='object'&&s.candles.__b93c!==1&&sim.candlesCompactB93&&typeof sim.candlesCompactB93.pack==='function'){prePackCandles=s.candles;s.candles=sim.candlesCompactB93.pack(prePackCandles).packed;packedSwapped=true;}
var json=JSON.stringify(sim.serializeForSave(s));var def=deflateRaw(utf8Encode(json));stats.lastJson=json.length;stats.lastBytes=def.length;stats.lastB64=Math.ceil(def.length/3)*4+PREFIX.length;return PREFIX+bytesToB64(def);}finally{if(packedSwapped){try{s.candles=prePackCandles;}catch(ePk){}}
if(restore){for(var i=restore.length-1;i>=0;i--)s[restore[i][0]]=restore[i][1];}}}
function writeSlimSlot(n,s){var dk=slotDataKey(n),mk=slotMetaKey(n);var prevData=null,hadData=false;try{var pv=localStorage.getItem(dk);hadData=(pv!==null&&pv!==undefined);prevData=hadData?pv:null;}catch(e0){}
var dataWritten=false;try{var out=null;try{out=encodeState(s);}catch(eEnc){stats.fallbacks++;out=null;}
if(!out)out=sim._encodeSaveState(s);localStorage.setItem(dk,out);dataWritten=true;var mt=sim.slotMetaOf(s);var mm=sim.getSlotMemo?sim.getSlotMemo(n):null;if(mm)mt.memo=mm;localStorage.setItem(mk,JSON.stringify(mt));return true;}catch(e){sim.saveError=true;if(dataWritten){try{if(hadData)localStorage.setItem(dk,prevData);else localStorage.removeItem(dk);}catch(e1){}}
return false;}}
function b134Save(slot){var s=sim.state;if(!s)return false;saveSeqB266++;try{if(isSeasonState(s)&&root.RW_SEASON&&typeof root.RW_SEASON.pruneOld==='function')root.RW_SEASON.pruneOld(Date.now());}catch(ePr){}
if(isSeasonState(s)){if(slot!==undefined&&slot!==null)return false;return prevSave.apply(sim,arguments);}
try{if(sim.saveCompactB89&&typeof sim.saveCompactB89.compact==='function')sim.saveCompactB89.compact(s,{src:'save'});}catch(eB89){}
var prevSavedAt=s.savedAt,prevSlot=s.slot;try{if(!hasStorage()){sim.saveError=true;return false;}
var n=(slot===undefined||slot===null)?sim.getActiveSlot():parseInt(slot,10);if(!(n>=1&&n<=SLOT_COUNT))return false;s.savedAt=Date.now();s.slot=n;var okW=writeSlimSlot(n,s);if(!okW){s.savedAt=prevSavedAt;s.slot=prevSlot;sim.saveError=true;return false;}
if(slot!==undefined&&slot!==null)sim.setActiveSlot(n);try{if(localStorage.getItem(SAVE_KEY))localStorage.removeItem(SAVE_KEY);}catch(eL){}
sim.saveError=false;try{var C=root.RW_CLOUD;if(C&&typeof C.noteLocalSave==='function'){var now=Date.now();if(slot!==undefined&&slot!==null){C.noteLocalSave(n,s.savedAt);sim._cloudNoteAt=now;}
else if(!sim._cloudNoteAt||(now-sim._cloudNoteAt)>=60000){C.noteLocalSave(n,s.savedAt);sim._cloudNoteAt=now;}}}catch(eCloud){}
sim._lastSavedRev=sim._rev;sim._lastSavedSlot=n;stats.saves++;return true;}catch(e){s.savedAt=prevSavedAt;s.slot=prevSlot;sim.saveError=true;return false;}}
function b134AutoSave(){var s=sim.state;if(!s)return false;var n=sim.getActiveSlot();if(n>=1&&n<=SLOT_COUNT&&sim._rev===sim._lastSavedRev&&sim._lastSavedSlot===n)return true;return b134Save();}
/* [B266] autosave 롱태스크 완화 — ① 가속 중 주기 완화(30s→60s, app.js) ② requestIdleCallback 유예(app.js) ③ 직렬화를 4단계(스냅샷 → JSON → UTF-8 → 압축)로 나눠 사이마다 macrotask 양보 + deflate 는 네이티브 CompressionStream('deflate-raw') 비동기 압축.
   → autosave 1회가 한 태스크로 몰리지 않는다(최대 연속 메인스레드 점유 175~500ms → 약 20~30ms).
   안전장치: saveSeqB266 세대 비교 — 진행 중 더 새로운 저장(b134Save·b134Load·다른 async)이 완료되면 낡은 스냅샷은 쓰지 않는다. 실패 시 기존 동기 b134AutoSave 로 폴백. 비가시화/언로드/수동저장은 기존 동기 SIM.save() 그대로. */
var saveSeqB266=0,asyncBusyB266=false,asyncPendB266=false;
function yieldMacroB266(){return new Promise(function(z){try{setTimeout(z,0);}catch(e){z();}});}
function snapForJsonB266(s){var restore=null,prePackCandles=null,packedSwapped=false;try{try{if(s.regions&&typeof s.regions==='object'&&s.regions[RTAG]!==1){var pr=packRegions(s);if(pr){restore=restore||[];restore.push(['regions',s.regions]);s.regions=pr;}}}catch(eR){}try{var tr=trimCandles(s);if(tr){restore=restore||[];restore.push(['candles',s.candles]);s.candles=tr;}}catch(eC){}if(s.candles&&typeof s.candles==='object'&&s.candles.__b93c!==1&&sim.candlesCompactB93&&typeof sim.candlesCompactB93.pack==='function'){prePackCandles=s.candles;s.candles=sim.candlesCompactB93.pack(prePackCandles).packed;packedSwapped=true;}return sim.serializeForSave(s);}finally{if(packedSwapped){try{s.candles=prePackCandles;}catch(ePk){}}if(restore){for(var i=restore.length-1;i>=0;i--)s[restore[i][0]]=restore[i][1];}}}
function deflateRawAsyncB266(u8){return new Promise(function(resolve,reject){try{var cs=new CompressionStream('deflate-raw');var wri=cs.writable.getWriter();var pr=new Response(cs.readable).arrayBuffer();wri.write(u8).then(function(){return wri.close();}).catch(function(eW){});pr.then(function(ab){resolve(new Uint8Array(ab));},reject);}catch(e){reject(e);}});}
function b134AutoSaveAsync(){var s=sim.state;if(!s)return false;
try{if(typeof CompressionStream!=='function'||typeof Response!=='function'||typeof Promise!=='function')return b134AutoSave();}catch(eChk){return b134AutoSave();}
if(isSeasonState(s))return b134AutoSave();var n=sim.getActiveSlot();if(!(n>=1&&n<=SLOT_COUNT))return b134AutoSave();if(sim._rev===sim._lastSavedRev&&sim._lastSavedSlot===n)return true;
if(asyncBusyB266){asyncPendB266=true;return false;}
asyncBusyB266=true;var seq=++saveSeqB266;var prevSavedAt=s.savedAt,prevSlot=s.slot;var snap=null,mtAt=null;
try{try{if(sim.saveCompactB89&&typeof sim.saveCompactB89.compact==='function')sim.saveCompactB89.compact(s,{src:'save'});}catch(eB89){}
s.savedAt=Date.now();s.slot=n;snap=snapForJsonB266(s);try{mtAt=sim.slotMetaOf(s);var mm=sim.getSlotMemo?sim.getSlotMemo(n):null;if(mm)mtAt.memo=mm;}catch(eMt){mtAt=null;}}
catch(ePrep){asyncBusyB266=false;s.savedAt=prevSavedAt;s.slot=prevSlot;return b134AutoSave();}
var revAt=sim._rev,jsonLenB266=0;
return yieldMacroB266().then(function(){var jsonB266=JSON.stringify(snap);snap=null;jsonLenB266=jsonB266.length;return jsonB266;}).then(function(jsonB266){var u8B266=utf8Encode(jsonB266);jsonB266=null;return yieldMacroB266().then(function(){return u8B266;});}).then(function(u8B266){return yieldMacroB266().then(function(){return deflateRawAsyncB266(u8B266);});}).then(function(def){asyncBusyB266=false;if(saveSeqB266!==seq)return false;stats.lastJson=jsonLenB266;stats.lastBytes=def.length;stats.lastB64=Math.ceil(def.length/3)*4+PREFIX.length;var out=PREFIX+bytesToB64(def);var dk=slotDataKey(n),mk=slotMetaKey(n);var prevData=null,hadData=false;try{var pv=localStorage.getItem(dk);hadData=(pv!==null&&pv!==undefined);prevData=hadData?pv:null;}catch(e0){}var dataWritten=false;try{localStorage.setItem(dk,out);dataWritten=true;if(mtAt)localStorage.setItem(mk,JSON.stringify(mtAt));}catch(e){sim.saveError=true;if(dataWritten){try{if(hadData)localStorage.setItem(dk,prevData);else localStorage.removeItem(dk);}catch(e1){}}return false;}sim.saveError=false;try{var C=root.RW_CLOUD;if(C&&typeof C.noteLocalSave==='function'){var now=Date.now();if(!sim._cloudNoteAt||(now-sim._cloudNoteAt)>=60000){C.noteLocalSave(n,s.savedAt);sim._cloudNoteAt=now;}}}catch(eCloud){}sim._lastSavedRev=revAt;sim._lastSavedSlot=n;stats.saves++;return true;},function(err){asyncBusyB266=false;stats.fallbacks++;try{return b134AutoSave();}catch(eFb){return false;}}).then(function(resB266){if(asyncPendB266){asyncPendB266=false;try{if(sim.state&&sim.state.player&&sim.state.player.alive!==false)b134AutoSaveAsync();}catch(ePend){}}return resB266;});}

function b134Load(slot){saveSeqB266++;try{if(!hasStorage())return false;var n=(slot===undefined||slot===null)?sim.getActiveSlot():parseInt(slot,10);if(!(n>=1&&n<=SLOT_COUNT))n=1;var raw=localStorage.getItem(slotDataKey(n));var fromLegacy=false;if(!raw&&n===1){raw=localStorage.getItem(SAVE_KEY);fromLegacy=!!raw;}
if(!raw)return false;if(raw.indexOf(PREFIX)!==0)return prevLoad.apply(sim,arguments);var s=decodeState(raw);if(!quickSaveValid(s)||s.ver!==1)return false;try{if(s.regions&&s.regions[RTAG]===1)s.regions=unpackRegions(s.regions);}catch(eReg){return false;}
try{if(s.candles&&s.candles.__b93c===1&&sim.candlesCompactB93&&typeof sim.candlesCompactB93.unpackState==='function')sim.candlesCompactB93.unpackState(s);}catch(eCnd){}
sim.state=s;sim.state=sim.normalizeState(s);try{if(typeof sim.sanitizeStateNumbers==='function')sim.sanitizeStateNumbers(sim.state,true);}catch(eSn){}
if(!sim.state.settings)sim.state.settings={};if(!sim.state.time)sim.state.time={speed:1,secAccum:0};if(!sim.state._rw_q_0)sim.state._rw_q_0=null;if(!sim.state.nts)sim.state.nts={auditAt:0,seizeAt:0};if(!sim.state.flips)sim.state.flips=[];sim.state.slot=n;try{if(!isSeasonState(sim.state))sim.setRng((typeof sim.state.rng==='number'&&isFinite(sim.state.rng))?(sim.state.rng>>>0):0);}catch(eRng){}                                        
sim.setActiveSlot(n);var _splitMigrated=!!sim.state._splitMigrated;delete sim.state._splitMigrated;if(_splitMigrated){try{if(!sim.state.savedAt)sim.state.savedAt=Date.now();writeSlimSlot(n,sim.state);}catch(eMig){}}
if(fromLegacy){try{if(!sim.state.savedAt)sim.state.savedAt=Date.now();writeSlimSlot(n,sim.state);localStorage.removeItem(SAVE_KEY);}catch(e2){}}
try{var mk=slotMetaKey(n);var needMeta=!localStorage.getItem(mk);if(!needMeta){try{var m0=JSON.parse(localStorage.getItem(mk));if(m0&&m0.legacy)needMeta=true;}catch(e4){needMeta=true;}}
if(needMeta)localStorage.setItem(mk,JSON.stringify(sim.slotMetaOf(sim.state)));}catch(e3){}
try{if(sim.saveCompactB89&&typeof sim.saveCompactB89.compact==='function')sim.saveCompactB89.compact(sim.state,{src:'load'});}catch(eB89L){}
sim._rev=(sim._rev||0)+1;sim._lastSavedRev=sim._rev;sim._lastSavedSlot=n;stats.loads++;return true;}catch(e){return false;}}
var prevSave=sim.save,prevLoad=sim.load;var origDecodeSaveState=sim._decodeSaveState;b134Save.__b134=1;b134Load.__b134=1;b134AutoSave.__b134=1;b134AutoSaveAsync.__b134=1;sim.save=b134Save;sim.autoSave=b134AutoSave;sim.autoSaveAsync=b134AutoSaveAsync;sim.load=b134Load;sim._decodeSaveState=function(raw){if(typeof raw==='string'&&raw.indexOf(PREFIX)===0)return decodeState(raw);return origDecodeSaveState(raw);};var API={version:VERSION,prefix:PREFIX,encodeState:encodeState,decodeState:decodeState,packRegions:packRegions,unpackRegions:unpackRegions,trimCandles:trimCandles,watchKeys:watchKeys,heldKeys:heldKeys,deflateRaw:deflateRaw,inflateRaw:inflateRaw,stats:function(){var o={};for(var k in stats)o[k]=stats[k];return o;},limits:{held:HELD_LIM,watch:WATCH_LIM,st:ST_LIM,coin:COIN_LIM,fu:FU_LIM,fx:FX_LIM}};sim.saveSlimB134=API;sim.SAVE_SLIM_B134=API;root.RW_SAVE_SLIM_B134=API;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var VERSION='FUT-UNIFY-B137';var DAY_MIN=1440;var FEE=0.0006;var ROLL_FEE=0.0012;var EXP_DAYS=30;function INT(){return sim._int||{};}
function L(){return INT().L||root.RW_LIFE||{};}
function feed(s,txt,kind){try{if(INT().pushFeed)INT().pushFeed(s,txt,kind||'info');else if(sim.pushFeed)sim.pushFeed(s,txt,kind||'info');}catch(e){}}
function led(s,label,amt,items){try{if(INT().ledgerAdd)INT().ledgerAdd(s,'투자',label,amt,false,items);}catch(e){}}
function fw(n){try{return sim.fmtWonX?sim.fmtWonX(Math.round(n)):(Math.round(+n||0).toLocaleString('ko-KR')+'원');}catch(e){return String(Math.round(+n||0));}}
function futDefOf(futId){var a=L().FUTURES||[];for(var i=0;i<a.length;i++){if(a[i]&&a[i].id===futId)return a[i];}return null;}
function catByFutId(futId){var M=sim.cmdtyB126;if(!M||!M.byFutId)return null;try{return M.byFutId(futId);}catch(e){return null;}}
function multKrw(s,f){return f.cur==='USD'?f.mult*(sim.fxRateSafe?sim.fxRateSafe(s,'USD'):1):f.mult;}
function legacyPnl(s,pos){try{return sim.futPnl?sim.futPnl(s,pos):0;}catch(e){return 0;}}
function routeOpen(s,futId,dir,qty,lev,autoRoll){var e=catByFutId(futId);if(!e)return null;var M=sim.cmdtyB126;if(!M||!M.futOpenRaw)return null;return M.futOpenRaw(s,e.id,dir,qty,lev,autoRoll);}
function routeClose(s,uid){var M=sim.cmdtyB126;if(!M||!M.futCloseRaw||!s||!s.cmdty||!Array.isArray(s.cmdty.fut))return null;for(var i=0;i<s.cmdty.fut.length;i++){if(s.cmdty.fut[i]&&s.cmdty.fut[i].uid===uid)return M.futCloseRaw(s,uid);}
return null;}
function legacyTick(s){if(!s||!s.player||!Array.isArray(s.fut)||!s.fut.length)return null;var p=s.player;var keep=[];var changed=false;for(var i=0;i<s.fut.length;i++){var pos=s.fut[i];if(!pos)continue;if(!pos.expiryAt||s.clock<pos.expiryAt){keep.push(pos);continue;}
var f=futDefOf(pos.futId);if(!f||!s.futures||!s.futures[pos.futId]){keep.push(pos);continue;}
var pnl=Math.round(legacyPnl(s,pos));var price=s.futures[pos.futId].price;var notional=price*multKrw(s,f)*pos.qty;if(pos.autoRoll){var settled=Math.max(0,Math.round(pos.margin+pnl));p.cash+=settled;p.lifetime.futProfit=(p.lifetime.futProfit||0)+pnl;if(pnl>0)p.lifetime.earned=(p.lifetime.earned||0)+pnl;else p.lifetime.spent=(p.lifetime.spent||0)+(-pnl);var newMargin=Math.max(1,Math.round(notional/pos.lev));var rfee=Math.max(1,Math.round(notional*ROLL_FEE));if(p.cash>=newMargin+rfee){p.cash-=(newMargin+rfee);pos.entry=price;pos.margin=newMargin;pos.openedAt=s.clock;pos.expiryAt=s.clock+EXP_DAYS*DAY_MIN;pos.rolls=(pos.rolls||0)+1;pos.warned=false;feed(s,'🔄 선물 자동 롤오버 — '+f.name+' '+(pos.dir>0?'롱':'숏')+' '+pos.qty+'계약 ×'+pos.lev+' · 새 만기 '+EXP_DAYS+'일 · 롤오버 수수료 '+fw(rfee),'info');keep.push(pos);}else{feed(s,'📉 선물 만기 — '+f.name+' 롤오버 증거금 부족으로 자동 결제 ('+(pnl>=0?'+':'')+fw(pnl)+')','warn');}
changed=true;continue;}
var back=Math.max(0,Math.round(pos.margin+pnl));p.cash+=back;p.lifetime.futProfit=(p.lifetime.futProfit||0)+pnl;if(pnl>0)p.lifetime.earned=(p.lifetime.earned||0)+pnl;else p.lifetime.spent=(p.lifetime.spent||0)+(-pnl);led(s,'선물 만기 결제 — '+f.name+' '+(pos.dir>0?'롱':'숏')+' ×'+pos.lev,back,[{k:'투자',t:f.name+' 선물 만기 — 증거금 반환',a:Math.max(0,Math.round(pos.margin))},pnl?{k:'투자',t:f.name+' 선물 평가손익 ('+(pos.dir>0?'롱':'숏')+' ×'+pos.lev+')',a:pnl}:null].filter(Boolean));feed(s,'📅 선물 만기 결제 — '+f.name+' '+(pos.dir>0?'롱':'숏')+' ×'+pos.lev+' '+pos.qty+'계약 ('+(pnl>=0?'+':'')+fw(pnl)+')',pnl>=0?'money':'warn');changed=true;}
if(changed)s.fut=keep;return null;}
function listAll(s){var out=[];try{var a=Array.isArray(s.fut)?s.fut:[];for(var i=0;i<a.length;i++){var pos=a[i];var f=futDefOf(pos.futId);if(!f)continue;var pnl=Math.round(legacyPnl(s,pos));var info=null;try{info=sim.futLiquidationInfo?sim.futLiquidationInfo(s,pos):null;}catch(e0){info=null;}
var px=(s.futures&&s.futures[pos.futId])?s.futures[pos.futId].price:pos.entry;out.push({src:'legacy',uid:pos.uid,name:f.name,dir:pos.dir,qty:pos.qty,lev:pos.lev,entry:pos.entry,price:px,margin:pos.margin,pnl:pnl,liqPrice:info?info.liqPrice:null,expiryAt:pos.expiryAt||null,daysLeft:pos.expiryAt?Math.max(0,Math.ceil((pos.expiryAt-s.clock)/DAY_MIN)):null,autoRoll:!!pos.autoRoll,rule:pos.rule||'legacy'});}
var M=sim.cmdtyB126;var snap=(M&&M.snapshot)?M.snapshot(s):null;if(snap&&snap.positions)snap.positions.forEach(function(q){out.push({src:'cmdty',uid:q.uid,cid:q.cid,name:q.name,dir:q.dir,qty:q.qty,lev:q.lev,entry:q.entry,price:q.price,margin:q.margin,pnl:q.pnl,liqPrice:q.liqPrice,expiryAt:q.expiryAt||null,daysLeft:q.daysLeft==null?null:q.daysLeft,autoRoll:!!q.autoRoll,rule:'B137'});});}catch(err){}
return out;}
sim.futB137RouteOpen=routeOpen;sim.futB137RouteClose=routeClose;sim.futB137LegacyTick=legacyTick;sim.futB137ListAll=listAll;sim.futB137={v:VERSION,FEE:FEE,ROLL_FEE:ROLL_FEE,EXP_DAYS:EXP_DAYS,routeOpen:routeOpen,routeClose:routeClose,legacyTick:legacyTick,listAll:listAll};root.RW_FUT_B137=sim.futB137;})(typeof window!=='undefined'?window:globalThis);(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;var VERSION='PXFLOOR-B137';var FLOOR_K=0.5;function r2(v){return Math.round(v*100)/100;}
function post(s,m,e,pxBefore,cb){try{if(!s||!m||!e)return;var base=(typeof cb==='number'&&isFinite(cb)&&cb>1)?cb:1;var floor=FLOOR_K*base;var before=+pxBefore,after=+e.priceIndex;if(!(before>0)||!(after>0))return;var infl=+m.inflation;if(!isFinite(infl))return;var clamped=false;if(infl<0&&after<=floor+1e-9){var g=Math.pow(1+infl/100,1/365.2425);var C=sim.CR_B113||{};if(before>=(C.softPx||4)*base)g=1+(g-1)*(C.softDrag==null?0.6:C.softDrag);if(before*g<floor-1e-12)clamped=true;}
if(clamped){var eff=(Math.pow(after/before,365.2425)-1)*100;if(!isFinite(eff))eff=0;var effR=r2(eff);if(effR===0)effR=0;e.pxFloorHit=true;e.pxFloorRaw=r2(infl);e.pxFloorDays=(typeof e.pxFloorDays==='number'&&e.pxFloorDays>=0?e.pxFloorDays:0)+1;e.pxFloorAt=s.clock;m.inflation=effR;}else if(after>floor+1e-9||infl>=0){if(e.pxFloorHit)e.pxFloorHit=false;e.pxFloorDays=0;}}catch(err){}}
function summary(s){try{var e=s&&s.econ;if(!e)return{hit:false,raw:null,days:0,floorRel:FLOOR_K};return{hit:!!e.pxFloorHit,raw:(typeof e.pxFloorRaw==='number')?e.pxFloorRaw:null,days:(e.pxFloorDays||0),floorRel:FLOOR_K};}catch(e0){return{hit:false,raw:null,days:0,floorRel:FLOOR_K};}}
sim.taxBurnB137Post=post;sim.pxFloorB137={v:VERSION,FLOOR_K:FLOOR_K,post:post,summary:summary};root.RW_PXFLOOR_B137=sim.pxFloorB137;})(typeof window!=='undefined'?window:globalThis);
                                                                                                                              
(function(root){
'use strict';
var sim=root.RW_SIM;if(!sim)return;
var L=root.RW_LIFE,W=root.RW_WORLD;if(!L)return;
var DAY_MIN=1440,SEM_DAYS=Math.round(6*30.44*DAY_MIN);
var VERSION='UNIV-B145';
var UI_TAB='acad';

                                                                            
function clamp(v,a,b){v=+v;if(!isFinite(v))v=a;return v<a?a:(v>b?b:v);}
function r2(v){return Math.round(v*100)/100;}
function rh(x){x=String(x==null?'':x);var h=2166136261;for(var i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}
function esc(x){return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function won(n){try{if(sim.fmtWonX)return sim.fmtWonX(n);}catch(e0){}return Math.round(n||0).toLocaleString('ko-KR')+'원';}
function ok(o){var r=o&&typeof o==='object'?o:{};r.ok=true;return r;}
function fail(m){return{ok:false,msg:m};}
function nowDt(s){try{return sim.dt(s.clock);}catch(e0){return{y:2000,m:1,d:1};}}
function feed(s,text,kind){try{if(sim.pushFeed)sim.pushFeed(s,text,kind||'info');else if(s&&s.feed)s.feed.unshift({clock:s.clock,text:text,kind:kind||'info'});}catch(e0){}}
function ledger(s,kind,label,amt,detailTxt){
  try{
    if(sim.ledgerAdd)sim.ledgerAdd(s,kind,label,amt,false,[{k:kind,t:detailTxt||label,a:amt}]);
    else if(s&&s.player){s.player.cash=Math.round((s.player.cash||0)+Math.round(amt||0));}
  }catch(e0){}
}
function addStat(p,k,v){
  try{if(sim.addStat){sim.addStat(p,k,v);return;}}catch(e0){}
  if(p&&p.stats){p.stats[k]=clamp((p.stats[k]||0)+v,0,999);}
}
function hasBach(p){var e=p&&p.edu;if(!e)return false;if(e.degree==='univ'||e.degree==='master'||e.degree==='phd')return true;return !!(e.degrees||[]).some(function(d){return d&&(d.degree==='bachelor'||d.degree==='master'||d.degree==='phd');});}
function hasAssoc(p){var e=p&&p.edu;return !!(e&&(e.degrees||[]).some(function(d){return d&&d.degree==='associate';}));}
function isUnivStage(p){return p&&p.edu&&p.edu.stage==='univ';}
function isGradStage(p){return p&&p.edu&&(p.edu.stage==='grad_m'||p.edu.stage==='grad_p');}
function isUnivStudent(p){return p&&p.edu&&p.edu.stage==='univ';}

                                                                            
var LOAD_CREDITS={relaxed:15,standard:18,heavy:21};
var LOAD_LABEL={relaxed:'여유 (15학점)',standard:'표준 (18학점)',heavy:'빡셈 (21학점)'};
var LOAD_NOTE={relaxed:'스트레스 -3 · 평점 +0.10',standard:'기본',heavy:'스트레스 +4 · 평점 -0.15'};

var CLUB_DEFS=[
 {id:'academic',icon:'🔬',name:'학술동아리 (전공학회)',desc:'전공 학회·학술 세미나 · 지식↑ 포트폴리오',stats:{knowledge:0.45},network:1},
 {id:'career',icon:'💼',name:'취업준비 동아리',desc:'취업 스터디·모의면접 · 경영/지식↑',stats:{business:0.3,knowledge:0.2},network:1},
 {id:'sports',icon:'🏅',name:'체육 동아리',desc:'교내 리그·체력 단련 · 건강/무력↑',stats:{health:0.5,martial:0.15},network:1},
 {id:'volunteer',icon:'🤝',name:'봉사동아리',desc:'지역 봉사·멘토링 · 매력/정치↑',stats:{charm:0.4,politics:0.15},network:1},
 {id:'culture',icon:'🎨',name:'문화·예술 동아리',desc:'밴드·연극·전시 · 매력↑',stats:{charm:0.5},network:1},
 {id:'startup',icon:'🚀',name:'창업동아리',desc:'아이디어 해커톤·창업 경진 · 경영↑ 인맥↑',stats:{business:0.45,charm:0.15},network:2},
 {id:'press',icon:'🎙️',name:'교내 언론·방송',desc:'학보·방송국 · 매력/지식↑',stats:{charm:0.25,knowledge:0.25},network:1}
];
var CLUB_MAP={};CLUB_DEFS.forEach(function(c){CLUB_MAP[c.id]=c;});

var CONTEST_DEFS=[
 {id:'academic',icon:'📚',name:'전국 대학생 학술논문 공모전',stat:'knowledge',club:'academic'},
 {id:'startup',icon:'🚀',name:'전국 대학생 창업 경진대회',stat:'business',club:'startup'},
 {id:'content',icon:'🎬',name:'전국 대학생 콘텐츠·영상 공모전',stat:'charm',club:'culture'},
 {id:'data',icon:'🤖',name:'전국 대학생 데이터·AI 경진대회',stat:'knowledge',club:'career'},
 {id:'social',icon:'🌱',name:'전국 대학생 사회공헌 아이디어 공모전',stat:'politics',club:'volunteer'}
];
var CONTEST_MAP={};CONTEST_DEFS.forEach(function(c){CONTEST_MAP[c.id]=c;});
var CONTEST_AWARDS=[{a:'대상',min:0.75,prize:5000000},{a:'최우수',min:0.5,prize:3000000},{a:'우수',min:0.25,prize:1000000},{a:'입상',min:0,prize:300000}];

var EXCH_DEFS=[
 {id:'us',toeic:800,opicName:'IM2',opicIdx:3,mlang:55,cost:5500000},
 {id:'gb',toeic:800,opicName:'IM2',opicIdx:3,mlang:55,cost:5200000},
 {id:'au',toeic:750,opicName:'IM1',opicIdx:2,mlang:50,cost:4600000},
 {id:'ca',toeic:750,opicName:'IM1',opicIdx:2,mlang:50,cost:4300000},
 {id:'jp',toeic:650,opicName:'IL',opicIdx:1,mlang:40,cost:3400000},
 {id:'de',toeic:700,opicName:'IM1',opicIdx:2,mlang:45,cost:4000000},
 {id:'fr',toeic:700,opicName:'IM1',opicIdx:2,mlang:45,cost:4000000},
 {id:'sg',toeic:750,opicName:'IM1',opicIdx:2,mlang:50,cost:4200000},
 {id:'cn',toeic:600,opicName:'IL',opicIdx:1,mlang:35,cost:2800000},
 {id:'nz',toeic:700,opicName:'IM1',opicIdx:2,mlang:45,cost:4400000}
];
function exchInfo(def){
  var c=(W&&W.COUNTRY_MAP&&W.COUNTRY_MAP[def.id])||null;
  var cname=c?c.name:(def.id.toUpperCase());
  var city=c?((c.cities&&c.cities[0]&&(c.cities[0].name||c.capitalName))||c.capitalName||cname):cname;
  var uni=city+' 국립국제대학교';
  return{id:def.id,countryId:def.id,countryName:cname,cityName:city,uniName:uni,uni:uni,toeic:def.toeic,opicName:def.opicName,opicIdx:def.opicIdx,mlang:def.mlang,cost:def.cost};
}
function exchDest(id){for(var i=0;i<EXCH_DEFS.length;i++)if(EXCH_DEFS[i].id===id)return exchInfo(EXCH_DEFS[i]);return null;}

var INTERN_KIND={
 intern:{label:'산학 인턴십',icon:'🏢',months:3,payRatio:0.60,credits:0},
 field:{label:'현장실습',icon:'🧰',months:2,payRatio:0.15,credits:3},
 capstone:{label:'캡스톤 디자인',icon:'🛠️',months:4,payRatio:0,credits:0}
};

                                                                            
function blank(){
 return{
  v:1,init:true,everUniv:false,degreeKey:'',semKey:'',
  reqCredits:130,majorReq:72,genReq:36,
  credits:{total:0,major:0,gen:0,elect:0,seasonal:0,retake:0},
  gpa45:0,gpaSum:0,gpaCrSum:0,
  loadMode:'standard',
  semesters:[],pendingSem:null,
  warn:{count:0,streak:0,lastAt:0,expelled:false},
  retakes:[],
  seasonal:{count:0,lastYear:0,yearCount:0},
  earlyGrad:false,
  duals:[],
  exchange:{status:'none',destId:null,semesters:0,startedAt:0,endAt:0,count:0,langBonus:false,uni:'',countryName:'',cityName:''},
  clubs:[],contacts:0,clubActs:0,
  council:{voteKey:'',voteAt:0,voteChoice:-1,budgetPool:30000000,budgetSpent:0,budgetKey:'',budgets:[],transparency:50,lastAuditAt:0},
  contests:[],contestAt:0,
  internships:[],activeIntern:null,
  dorm:{status:'none',appliedAt:0,fee:250000,savings:300000,score:null,reason:'',months:0,arrears:0},
  lab:{active:false,profId:null,name:'',labName:'',field:'',role:'',joinedAt:0,monthlyPay:0},
  papers:[],paperAt:0,paperSeq:0,
  portfolio:[],
  lastSeenDegrees:0
 };
}
function reqCreditsFor(p){
 var e=p&&p.edu;if(!e)return 130;var mj=e.major&&L.MAJOR_MAP?L.MAJOR_MAP[e.major]:null;
 if(!mj)return 130;
 if(mj.college==='college')return mj.degreeAward==='bachelor'?130:80;
 if((mj.years||4)>=6)return 160;
 if(mj.years===2)return 80;
 return 130;
}
function targetMonthsFor(p){
 var e=p&&p.edu;if(!e)return 0;var mj=e.major&&L.MAJOR_MAP?L.MAJOR_MAP[e.major]:null;if(!mj)return 0;
 if(e.mode==='advanced')return((e.advancedBaseMonths||(mj.years*12))||24)+(((e.advancedYears||2))*12);
 return(mj.years||4)*12;
}
function reqSemestersFor(p){var t=targetMonthsFor(p);return t?Math.ceil(t/6):8;}
function fromGpa100(g){g=+g||0;if(g>=95)return 4.5;if(g>=90)return 4.0;if(g>=85)return 3.5;if(g>=80)return 3.0;if(g>=75)return 2.5;if(g>=70)return 2.0;if(g>=65)return 1.5;if(g>=60)return 1.0;if(g>=55)return 0.5;return 0;}
function avgToGpa45(avg){avg=+avg||0;if(avg>=95)return 4.5;if(avg>=90)return 4.0;if(avg>=85)return 3.5;if(avg>=80)return 3.0;if(avg>=75)return 2.5;if(avg>=70)return 2.0;if(avg>=65)return 1.5;if(avg>=60)return 1.0;if(avg>=55)return 0.5;return 0;}
function gpaLetter(g){g=+g||0;if(g>=4.25)return 'A+';if(g>=3.75)return 'A0';if(g>=3.25)return 'B+';if(g>=2.75)return 'B0';if(g>=2.25)return 'C+';if(g>=1.75)return 'C0';if(g>=1.25)return 'D+';if(g>=1.0)return 'D0';return 'F';}

function ensure(s,p){
 p=p||(s&&s.player);
 if(!p||!p.edu)return null;
 var e=p.edu,u=e.univB145;
 if(!u||typeof u!=='object'||!u.init){
   u=blank();e.univB145=u;
   if(e.stage==='univ'&&e.major){u.everUniv=true;}
   else if(isGradStage(p)||hasBach(p)||hasAssoc(p)){u.everUniv=true;u.lastSeenDegrees=(e.degrees||[]).length;if(e.gpa)u.gpa45=fromGpa100(e.gpa);}
 } else {
   if(!u.credits)u.credits=blank().credits;
   if(!u.warn)u.warn=blank().warn;
   if(!u.exchange)u.exchange=blank().exchange;
   if(!u.council)u.council=blank().council;
   if(!u.dorm)u.dorm=blank().dorm;
   if(!u.lab)u.lab=blank().lab;
   if(!u.seasonal)u.seasonal=blank().seasonal;
   if(!Array.isArray(u.duals))u.duals=[];
   if(!Array.isArray(u.clubs))u.clubs=[];
   if(!Array.isArray(u.contests))u.contests=[];
   if(!Array.isArray(u.internships))u.internships=[];
   if(!Array.isArray(u.papers))u.papers=[];
   if(!Array.isArray(u.portfolio))u.portfolio=[];
   if(!Array.isArray(u.semesters))u.semesters=[];
 }
 u.reqCredits=reqCreditsFor(p);
 u.majorReq=Math.round(u.reqCredits*0.55);
 u.genReq=Math.round(u.reqCredits*0.30);
 syncScope(s,p,u);
 return u;
}
function resetDegree(u){
 var keepEx=u.exchange?u.exchange.count:0;
 u.credits={total:0,major:0,gen:0,elect:0,seasonal:0,retake:0};
 u.gpa45=0;u.gpaSum=0;u.gpaCrSum=0;
 u.semesters=[];u.pendingSem=null;u.semKey='';
 u.warn={count:0,streak:0,lastAt:0,expelled:false};
 u.retakes=[];u.seasonal={count:0,lastYear:0,yearCount:0};u.earlyGrad=false;
 u.duals=[];
 u.exchange={status:'none',destId:null,semesters:0,startedAt:0,endAt:0,count:keepEx,langBonus:u.exchange?!!u.exchange.langBonus:false,uni:'',countryName:'',cityName:''};
 u.clubs=[];u.contacts=0;u.clubActs=0;
 u.council=blank().council;
 u.internships=(u.internships||[]).filter(function(x){return x&&x.status==='done';});
 u.activeIntern=null;
 u.dorm=blank().dorm;
 u.lab=blank().lab;
 u.papers=[];u.paperAt=0;u.paperSeq=0;
 u.portfolio=[];
}
function backfillCredits(u,e){
 var semDone=Math.floor((e.univMonths||0)/6);
 if(semDone<=0)return;
 var g=e.gpa?fromGpa100(e.gpa):0;
 var cr=semDone*18;
 for(var i=0;i<semDone;i++){
   u.semesters.push({y:0,term:(i%2)+1,credits:18,avg:null,gpa:g,mode:'standard',synthetic:true,retakeable:false,retaken:false});
 }
 u.credits.total=cr;u.credits.major=Math.round(cr*0.6);u.credits.gen=Math.round(cr*0.3);
 u.credits.elect=cr-u.credits.major-u.credits.gen;
 u.gpa45=g;u.gpaSum=g*cr;u.gpaCrSum=cr;
}
function syncScope(s,p,u){
 var e=p&&p.edu;if(!e)return;
 if(e.stage==='univ'&&e.major){
   var key=(e.entryAt||0)+':'+e.major;
   if(u.degreeKey!==key){
     if(u.degreeKey)resetDegree(u);
     u.degreeKey=key;u.everUniv=true;u.lastSeenDegrees=(e.degrees||[]).length;
     backfillCredits(u,e);
   }
 }else if(e.stage==='grad_m'||e.stage==='grad_p'){
   u.everUniv=true;u.lastSeenDegrees=(e.degrees||[]).length;
 }
}
function addCredits(u,cr,exchange){
 var maj=exchange?0:Math.round(cr*0.6),gen=exchange?0:Math.round(cr*0.3),el=cr-maj-gen;
 u.credits.total+=cr;u.credits.major+=maj;u.credits.gen+=gen;u.credits.elect+=el;
}
function recomputeGpa(u){
 var sum=0,cr=0;
 (u.semesters||[]).forEach(function(x){sum+=(x.gpa||0)*x.credits;cr+=x.credits;});
 u.gpaSum=sum;u.gpaCrSum=cr;u.gpa45=cr?r2(sum/cr):0;
}
function realSemCount(u){
 return(u.semesters||[]).length;
}
function expel(s,p,u,reason){
 var e=p.edu;
 try{if(sim.studentCouncilPastRecord)sim.studentCouncilPastRecord(s,p,'제적');}catch(ePast){}
 e.stage='grad';e.leave=null;e.univMonths=0;e.schoolTier=null;e.college=null;e.mode=null;e.entryGrade=null;e.freeMajor=null;e.special=null;e.academy=null;
 u.pendingSem=null;u.degreeKey='';u.warn.expelled=true;
 feed(s,'⛔ 학사경고 3회 연속 — 제적 처리 ('+(reason||'학업성적 불량')+') · 재입학(신입/편입)으로 다시 도전할 수 있습니다','bad');
}

                                                                            
function ensureSemesterActive(s,p,u,dd){
 var e=p.edu;
 if(e.stage!=='univ'||!e.major||e.academy)return;
 var term=null;
 if(dd.m>=3&&dd.m<=6)term=1;else if(dd.m>=9&&dd.m<=12)term=2;else return;
 var key=dd.y+':'+term;
 if(u.semKey===key)return;
 if(e.leave&&e.leave.active)return;
 u.semKey=key;
 if(u.exchange.status==='away'){
   u.pendingSem={y:dd.y,term:term,mode:'exchange',credits:15,startedAt:s.clock,exchange:true};return;
 }
 var mode=u.loadMode;if(mode!=='relaxed'&&mode!=='heavy')mode='standard';
 u.pendingSem={y:dd.y,term:term,mode:mode,credits:LOAD_CREDITS[mode],startedAt:s.clock,exchange:false};
 if(dd.m===3||dd.m===9){
   feed(s,'📚 '+dd.y+'년 '+(term===1?'1':'2')+'학기 수강신청 완료 — '+LOAD_LABEL[mode]+' · '+LOAD_NOTE[mode],'info');
   if(mode==='heavy')p.needs.stress=clamp(p.needs.stress+4,0,100);
 }
}
function finalizeSemester(s,p,u,dd){
 var e=p.edu;
 var sem=u.pendingSem;
 if(!sem)return;
 if(e.stage!=='univ'){u.pendingSem=null;return;}
 if(sem.y!==dd.y)return;
 var term=dd.m===7?1:2;
 if(sem.term!==term)return;
 u.pendingSem=null;
 var credits=sem.credits,avg=null,g=0,exch=!!sem.exchange||sem.mode==='exchange'||(u.exchange.status==='away');
 if(exch){g=3.5;}
 else{
   var exs=e.exams||[],last=null;
   for(var i=exs.length-1;i>=0;i--){var x=exs[i];if(x&&x.y===dd.y&&x.m===dd.m&&x.d===dd.d){last=x;break;}}
   avg=last?last.avg:55;
   g=avgToGpa45(avg);
   if(sem.mode==='heavy')g=Math.max(0,r2(g-0.15));
   if(sem.mode==='relaxed')g=Math.min(4.5,r2(g+0.10));
 }
 g=r2(g);
 var rec={y:sem.y,term:sem.term,credits:credits,avg:avg,gpa:g,mode:exch?'exchange':sem.mode,retakeable:(!exch&&avg!=null&&avg<60),retaken:false};
 u.semesters.push(rec);
 addCredits(u,credits,exch);
                     
 (u.duals||[]).forEach(function(d){
   if(!d||d.status!=='enrolled')return;
   var dc=Math.floor(credits*(d.type==='double'?0.4:0.25));
   d.credits=Math.min(d.req,(d.credits||0)+dc);
   if(d.credits>=d.req){d.status='completed';d.completedAt=s.clock;
     var nm=(L.MAJOR_MAP[d.majorId]||{}).name||d.majorId;
     feed(s,'🎓 '+(d.type==='double'?'복수전공':'부전공')+' 이수 완료 — '+nm+' ('+d.req+'학점) · '+(d.type==='double'?'전공 요건 동등 인정':'취업·자격 가산'),'good');
     u.portfolio.push({kind:'dual',title:(d.type==='double'?'복수전공 ':'부전공 ')+nm,at:s.clock});
     if(u.portfolio.length>40)u.portfolio.shift();
   }
 });
 u.gpaSum=(u.gpaSum||0)+g*credits;u.gpaCrSum=(u.gpaCrSum||0)+credits;
 u.gpa45=u.gpaCrSum?r2(u.gpaSum/u.gpaCrSum):0;
 var warn=false;
 if(exch){                  }
 else if(g<1.0){warn=true;}
 if(warn){
   u.warn.count=u.warn.count+1;u.warn.streak=u.warn.streak+1;u.warn.lastAt=s.clock;
   feed(s,'⚠️ 학사경고 '+u.warn.count+'회 (연속 '+u.warn.streak+'회) — '+sem.y+'년 '+sem.term+'학기 평점 '+g.toFixed(2)+'/4.5 (평균 '+avg+'점) · 재수강으로 GPA를 회복할 수 있습니다','warn');
   if(u.warn.streak>=3){expel(s,p,u,'학사경고 3회 연속');return;}
 }else if(g>=1.5){u.warn.streak=0;}
 feed(s,'📘 '+sem.y+'년 '+sem.term+'학기 종강 — '+(exch?'교환학생 학점 인정 15학점 · 평점 3.50':('평균 '+avg+'점 · 평점 '+g.toFixed(2)+'/4.5'))+' · 이수 '+credits+'학점 (누적 '+u.credits.total+'/'+u.reqCredits+')',g>=3?'good':'info');
}

function monthTick(s,p,u,dd){
 var e=p.edu;
             
 if(u.dorm.status==='active'){
   if(e.stage!=='univ'){u.dorm.status='left';feed(s,'🏠 대학 기숙사 퇴사 — 재학생이 아니어서 자동 퇴사 처리되었습니다','info');}
   else{
     var fee=u.dorm.fee||250000;
     if((p.cash||0)>=fee){
       p.cash-=fee;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+fee;
       ledger(s,'생활','대학 기숙사비 (월)',-fee,'대학 기숙사비 — '+won(fee)+'/월 (자취 월세 55만원 대비 월 '+won((u.dorm.savings||300000))+' 절감)');
       u.dorm.months=(u.dorm.months||0)+1;u.dorm.arrears=0;
     }else{
       u.dorm.arrears=(u.dorm.arrears||0)+1;
       feed(s,'⚠️ 기숙사비 미납 ('+u.dorm.arrears+'회) — 잔액 부족','warn');
       if(u.dorm.arrears>=2){u.dorm.status='left';feed(s,'🏠 기숙사비 2회 미납 — 기숙사 퇴사 처리','bad');}
     }
   }
 }
                
 var activeClubs=(u.clubs||[]).filter(function(c){return c&&!c.leftAt;});
                                                                     
 if(activeClubs.length&&!(e.stage==='univ'||isGradStage(p))){activeClubs.forEach(function(c){c.leftAt=s.clock;});feed(s,'🎓 학업 과정 종료 — 동아리 활동 종료('+activeClubs.length+'개) · 월 회비·스펙 가산 제외','info');activeClubs=[];}
 activeClubs.forEach(function(c){
   var def=CLUB_MAP[c.id];if(!def)return;
   c.months=(c.months||0)+1;
   var fee=10000;
   if((p.cash||0)>=fee){p.cash-=fee;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+fee;ledger(s,'생활',def.name+' 월 회비',-fee,def.name+' 회비 — 동아리 지출');}
   Object.keys(def.stats||{}).forEach(function(k){addStat(p,k,def.stats[k]*0.35);});
   u.contacts=(u.contacts||0)+(def.network||1);
   if(c.months%3===0){
     u.portfolio.push({kind:'club',title:def.name+' 활동 ('+c.months+'개월)',at:s.clock});
     if(u.portfolio.length>40)u.portfolio.shift();
   }
 });
                
 if(u.exchange.status==='away'){
   addStat(p,'knowledge',0.25);addStat(p,'charm',0.2);
   if(e.mastery){e.mastery.eng=clamp((e.mastery.eng||0)+1.2,0,100);e.mastery.lang=clamp((e.mastery.lang||0)+2.0,0,100);}
   if(s.clock>=u.exchange.endAt){finishExchange(s,p,u);}
 }
                   
 var ai=u.activeIntern;
 if(ai&&ai.status==='active'){
   if(s.clock>=ai.endAt){finishIntern(s,p,u,ai);}
   else if(ai.payMonthly>0){
     var pay=Math.round(ai.payMonthly);
     p.cash=(p.cash||0)+pay;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+pay;
     ledger(s,'급여',(ai.kind==='field'?'현장실습 지원금':'산학 인턴십 급여')+' ('+ai.companyName+')',pay,(ai.kind==='field'?'현장실습 지원금':'산학 인턴십 급여')+' — '+ai.companyName+' 지급');
     ai.perf=(ai.perf||0)+10;
     addStat(p,'knowledge',0.3);addStat(p,'business',0.3);
   } else {ai.perf=(ai.perf||0)+8;}
 }
             
 if(u.lab&&u.lab.active){
   if(e.stage!=='univ'&&!isGradStage(p)){                                                              if(u.lab.active){u.lab.active=false;u.lab.endedAt=s.clock;feed(s,'🔬 '+u.lab.labName+' 랩실 배정 종료 — 학업 과정 종료로 학부연구생 인건비·스펙 가산 종료','info');}}
   else{
     addStat(p,'knowledge',u.lab.role==='ra'?0.45:0.3);
     if((u.lab.monthlyPay||0)>0){
       var rp=Math.round(u.lab.monthlyPay);
       p.cash=(p.cash||0)+rp;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+rp;
       ledger(s,'급여',(u.lab.role==='ra'?'연구조교(RA) 인건비':'학부연구생 인건비')+' ('+u.lab.labName+')',rp,(u.lab.role==='ra'?'연구조교(RA)':'학부연구생')+' 인건비 — 대학교 지급');
     }
   }
 }
            
 tickPapers(s,p,u,dd);
}
function finishExchange(s,p,u){
 var ex=u.exchange;
 ex.status='done';ex.count=(ex.count||0)+1;ex.langBonus=true;ex.doneAt=s.clock;
 var e=p.edu;if(e.mastery){e.mastery.eng=clamp((e.mastery.eng||0)+12,0,100);e.mastery.lang=clamp((e.mastery.lang||0)+12,0,100);}
 try{if(sim.ensureLang){var ln=sim.ensureLang(p);if(ln)ln.prep=clamp((ln.prep||0)+10,0,100);}}catch(eL){}
 addStat(p,'charm',2.5);addStat(p,'knowledge',1.5);
 u.portfolio.push({kind:'exchange',title:'교환학생 — '+ex.countryName+' '+ex.uni+' '+ex.semesters+'학기',at:s.clock});
 if(u.portfolio.length>40)u.portfolio.shift();
 feed(s,'✈️ 교환학생 파견 종료 — '+ex.countryName+' '+ex.uni+' '+ex.semesters+'학기 수료 · 귀국! 어학·매력 상승 (외국계·대기업 서류 가산)','good');
}
function finishIntern(s,p,u,ai){
 ai.status='done';ai.doneAt=s.clock;
 var perf=ai.perf||0;
 ai.rating=perf>=28?'A':perf>=14?'B':'C';
 ai.conversionEligible=(ai.kind==='intern'&&ai.rating!=='C');
 if(u.activeIntern===ai)u.activeIntern=null;
 if(ai.kind==='field'){u.credits.total+=3;u.credits.major+=2;u.credits.elect+=1;}
 if(ai.kind==='capstone'){addStat(p,'knowledge',2);addStat(p,'business',1);}
 u.portfolio.push({kind:ai.kind,title:ai.title+' ('+ai.companyName+') · 평가 '+ai.rating,at:s.clock});
 if(u.portfolio.length>40)u.portfolio.shift();
 feed(s,'✅ '+ai.title+' 종료 — '+ai.companyName+' · 평가 '+ai.rating+(ai.kind==='field'?' · 학점 +3':(ai.kind==='capstone'?' · 지식·경영 상승':''))+(ai.conversionEligible?' · 채용연계 전환 자격 획득 (졸업·휴학 후 지원)':''),'good');
}
function tickPapers(s,p,u,dd){
 (u.papers||[]).forEach(function(pp){
   if(!pp||pp.status!=='review'||pp.decidedAt>s.clock)return;
   var q=pp.quality||0,res,tier='';
   if(q>=85){res='게재';tier='SCI급 국제학술지';}
   else if(q>=72){res='게재';tier='KCI 등재지';}
   else if(q>=58){res='게재';tier='학술대회 발표';}
   else{res='거절';}
   pp.status=res==='게재'?'published':'rejected';pp.result=res;pp.tier=tier;pp.decidedAt=s.clock;
   if(res==='게재'){
     addStat(p,'knowledge',q>=85?3:2);
     u.portfolio.push({kind:'paper',title:'논문 게재 — '+pp.title+' ('+tier+')',at:s.clock});
     if(u.portfolio.length>40)u.portfolio.shift();
     feed(s,'📜 논문 게재 확정 — 「'+pp.title+'」 '+tier+' (심사 품질 '+Math.round(q)+') · 박사·교수·연구원 취업 우대','good');
   }else{
     feed(s,'📝 논문 심사 거절 — 「'+pp.title+'」 (품질 '+Math.round(q)+') · 14일 후 수정 재투고 가능','warn');
   }
 });
}

function onGraduated(s,p,u,rec){
 try{
   rec.univB145={
     v:1,reqCredits:u.reqCredits,credits:u.credits.total,gpa45:u.gpa45,
     duals:(u.duals||[]).filter(function(d){return d&&d.status==='completed';}).map(function(d){return{majorId:d.majorId,type:d.type};}),
     exchange:(u.exchange&&u.exchange.count)||0,
     papers:(u.papers||[]).filter(function(x){return x&&x.status==='published';}).length,
     contests:(u.contests||[]).filter(function(x){return x&&x.prize>0;}).length,
     internships:(u.internships||[]).filter(function(x){return x&&x.status==='done';}).length
   };
 }catch(e0){}
 feed(s,'🎓 대학 심화 기록 — 이수 '+u.credits.total+'/'+u.reqCredits+'학점 · 평점 '+u.gpa45.toFixed(2)+'/4.5'+(u.duals&&u.duals.length?' · 복수·부전공 '+(u.duals.filter(function(d){return d.status==='completed';}).length)+'건':'')+(u.exchange&&u.exchange.count?' · 교환학생 '+u.exchange.count+'회':'')+(u.papers&&u.papers.some(function(x){return x.status==='published';})?' · 논문 게재':'') ,'good');
}

function daily(s,d){
 var p=s&&s.player;if(!p||!p.alive)return;
 var e=p.edu;if(!e)return;
 var u=ensure(s,p);if(!u)return;
 var dd=d||nowDt(s);
 var degs=e.degrees||[];
 if(degs.length>u.lastSeenDegrees){
   for(var i=u.lastSeenDegrees;i<degs.length;i++)onGraduated(s,p,u,degs[i]);
   u.lastSeenDegrees=degs.length;
 }
 if(e.stage==='univ'){
   ensureSemesterActive(s,p,u,dd);
   if(dd.d===10&&(dd.m===7||dd.m===12))finalizeSemester(s,p,u,dd);
 }
 if(dd.d===1)monthTick(s,p,u,dd);
 if(u.activeIntern&&u.activeIntern.status==='active'&&s.clock>=u.activeIntern.endAt)finishIntern(s,p,u,u.activeIntern);
 if(u.exchange.status==='away'&&s.clock>=u.exchange.endAt)finishExchange(s,p,u);
}

                                                                           
function screenBonus(s,ctx){
 var p=s&&s.player;if(!p||!p.edu)return null;
 var u=p.edu.univB145;if(!u||!u.init)return null;
 ctx=ctx||{};
 var items=[],total=0;
 function add(label,v){v=r2(v);if(v>0){items.push(label+' +'+v);total+=v;}}
 var minors=(u.duals||[]).filter(function(d){return d&&d.status==='completed'&&d.type==='minor';});
 if(minors.length){
   var prefer=[];
   if(ctx.kind==='company'&&ctx.company){prefer=((ctx.company.prefer&&ctx.company.prefer.majors)||[]).slice();var tr=ctx.track;if(tr&&tr.majors)prefer=prefer.concat(tr.majors);}
   else if(ctx.kind==='corp'&&ctx.track&&ctx.track.majors){prefer=ctx.track.majors.slice();}
   else if(ctx.kind==='job'){var jb=L.JOB_MAP[ctx.jobId]||{};prefer=(jb.majors||[]).slice();if(jb.req){if(jb.req.major)prefer.push(jb.req.major);if(jb.req.any)(jb.req.any||[]).forEach(function(c){if(c&&c.major)prefer.push(c.major);});}}
   else if(ctx.kind==='civil'&&ctx.series){prefer=predSeries(ctx.series,prefer)||prefer;}
   var mb=0;minors.forEach(function(d){mb+=(prefer.indexOf(d.majorId)>=0?2:0.8);});
   add('부전공',Math.min(3,mb));
 }
 var ex=u.exchange||{};
 if(ex.count>0){
   var v=1.2;
   if(ctx.kind==='company'&&ctx.company){var ct=ctx.company.corpType;v=ct==='foreign'?4:(ct==='chaebol'?2.5:1.2);}
   else if(ctx.kind==='corp')v=1.2;
   else if(ctx.kind==='job')v=(ctx.family==='finance'||ctx.family==='service'||ctx.family==='media')?2:1.5;
   else if(ctx.kind==='civil')v=1;
   add('교환학생',v);
 }
 /* [B263] 학생회 직책별 차등 가산점 — 총학생회장 6 · 단과대학 회장 3 · 총학생회 보직 2 · 과대 1.5 (%p) · 졸업 후 역대 경력 유지 */
 var scb=(sim.studentCouncilBonusOf?sim.studentCouncilBonusOf(s):0);
 if(scb>0)add('학생회',scb);
 var clubs=(u.clubs||[]).filter(function(c){return c&&!c.leftAt&&(p.edu.stage==='univ'||isGradStage(p));});                                   
 if(clubs.length){
   var clb=0;clubs.forEach(function(c){clb+=0.3+Math.min(0.5,(c.months||0)*0.05);});
   add('동아리',Math.min(1.2,clb));
 }
 var cwin=(u.contests||[]).filter(function(x){return x&&x.prize>0;});
 if(cwin.length){
   var cwb=0;cwin.forEach(function(x){cwb+=(x.award==='대상'?2.2:x.award==='최우수'?1.8:x.award==='우수'?1.1:0.5);});
   add('공모전',Math.min(2.5,cwb));
 }
 var ins=(u.internships||[]).filter(function(x){return x&&x.status==='done';});
 if(ins.length){
   var ib=0;ins.forEach(function(x){if(x.kind==='intern')ib+=2.2;else if(x.kind==='field')ib+=1.5;else if(x.kind==='capstone')ib+=0.9;if(x.rating==='A'&&x.kind!=='capstone')ib+=0.8;if(x.conversionEligible)ib+=0.5;});
   add('인턴·실습',Math.min(4.5,ib));
 }
 if(u.lab&&u.lab.active&&(p.edu.stage==='univ'||isGradStage(p)))add('랩실',u.lab.role==='ra'?1.5:0.8);                                  
 var pubs=(u.papers||[]).filter(function(x){return x&&x.status==='published';});
 if(pubs.length){
   var pb=0;
   pubs.forEach(function(x){
     var w=x.quality>=85?1:0.7,base=0.5;
     if(ctx.kind==='job'&&ctx.jobId==='univ_prof')base=4;
     else if(ctx.kind==='job'&&ctx.jobId==='researcher')base=3;
     else if(ctx.kind==='job')base=1;
     else if(ctx.kind==='company'||ctx.kind==='civil')base=0.6;
     pb+=base*w;
   });
   var pcap=(ctx.kind==='job'&&(ctx.jobId==='univ_prof'||ctx.jobId==='researcher'))?10:3;
   add('논문',Math.min(pcap,pb));
 }
 var cap=ctx.kind==='civil'?6:((ctx.kind==='company'||ctx.kind==='corp')?8:7);
 if(total>cap)total=cap;
 if(total<=0)return null;
 return{total:Math.round(total*10)/10,detail:items.join(' · '),items:items};
}
function predSeries(ser,prefer){
 prefer=prefer||[];
 if(!ser)return prefer;
 if(ser.majors)prefer=prefer.concat(ser.majors);
 if(ser.requireMajorOrCert&&ser.requireMajorOrCert.majors)prefer=prefer.concat(ser.requireMajorOrCert.majors);
 return prefer;
}
function certBonus(p,c){
 var u=p&&p.edu&&p.edu.univB145;if(!u||!u.init)return 0;
 var b=0;
 var minors=(u.duals||[]).filter(function(d){return d&&d.status==='completed'&&d.type==='minor';});
 if(minors.length&&c){
   var req=c.req||{},ids=[];
   if(req.major)ids.push(req.major);
   if(req.altMajors)ids=ids.concat(req.altMajors);
   if(req.majors)ids=ids.concat(req.majors);
   if(c.majors)ids=ids.concat(c.majors);
   var hit=minors.some(function(d){return ids.indexOf(d.majorId)>=0;});
   b+=hit?0.04:0.01;
 }
 if(u.exchange&&u.exchange.count>0)b+=0.02;
 return b;
}
function hasMajorB145(p,majorId){
 var u=p&&p.edu&&p.edu.univB145;if(!u||!u.init)return false;
 return(u.duals||[]).some(function(d){return d&&d.status==='completed'&&d.type==='double'&&d.majorId===majorId;});
}

                                                                           
function dualCandidates(s,p,u){
 var e=p.edu,mj=e.major?L.MAJOR_MAP[e.major]:null;
 var own=mj?mj.id:null;
 var list=[];
 (L.UNIV_MAJORS||[]).forEach(function(m){
   if(!m||m.id===own)return;
   if(m.college==='college'||m.college==='free'||m.free)return;
   if((m.years||4)<4)return;
   if(e.schoolTier&&e.schoolTier!=='TECH'&&!((m.tiers||{})[e.schoolTier]))return;
   var sc=0;
   if(mj){
     if(m.college===mj.college)sc+=3;
     if((mj.fields||[]).some(function(f){return(m.fields||[]).indexOf(f)>=0;}))sc+=2;
     if((mj.jobs||[]).some(function(j){return(m.jobs||[]).indexOf(j)>=0;}))sc+=2;
     if((mj.certs||[]).some(function(c){return(m.certs||[]).indexOf(c)>=0;}))sc+=1;
     if((mj.biz||[]).some(function(b){return(m.biz||[]).indexOf(b)>=0;}))sc+=1;
   }
   sc+=((rh(m.id+':'+(own||''))%100)/100);
   list.push({m:m,score:sc});
 });
 list.sort(function(a,b){return b.score-a.score;});
 return list.slice(0,6).map(function(x){return x.m;});
}
function clubActive(u,id){return (u.clubs||[]).some(function(c){return c&&c.id===id&&!c.leftAt;});}
function internCandidates(s,p,u){
 var e=p.edu;if(!e||!e.major)return[];
 var h=rh((e.major||'x')+':'+(u.degreeKey||''));
 var pools={chaebol:[],foreign:[],startup:[]};
 (L.COMPANIES||[]).forEach(function(c){if(c&&pools[c.corpType])pools[c.corpType].push(c);});
 var out=[];
 ['chaebol','foreign','startup'].forEach(function(t,ix){
   var arr=pools[t];if(!arr.length)return;
   var c=arr[(h+(ix+1)*37)%arr.length];
   var v=null;try{v=sim.companyOf?sim.companyOf(s,c.id):null;}catch(e0){}
   out.push({cid:c.id,name:c.name,corpType:t,corpTypeName:(v&&v.corpTypeName)||t,industryName:(v&&v.industryName)||'',entryAnnual:(v&&v.pay&&v.pay.entryAnnual)||c.pay||4000});
 });
 return out;
}
function professorsFor(s,p,u){
 var e=p.edu;if(!e||!e.major)return[];
 var mj=L.MAJOR_MAP[e.major]||{name:'전공'};
 var h=rh((e.major||'x')+':prof');
 var surnames=['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','류','홍'];
 var given=['서준','지훈','도현','예린','수빈','민재','현우','지윤','태호','나연','성민','하은'];
 var fields=(mj.fields&&mj.fields.length)?mj.fields:[(mj.name||'전공')];
 var out=[];
 for(var i=0;i<3;i++){
   var sn=surnames[(h+i*7)%surnames.length],gn=given[(h+i*11+3)%given.length];
   var fld=fields[(h+i)%fields.length];
   var title=i===0?'교수 · 학과장':(i===1?'부교수':'조교수');
   out.push({id:'pf'+(i+1),name:sn+gn,title:title,field:fld,labName:sn+gn+' '+fld+' 연구실',papers:3+((h+i*5)%15),rank:i});
 }
 return out;
}
function dormScore(s,p,u){
 var g=u.gpa45||0;var score=g/4.5*50;
 var reg=null;try{reg=W.REGIONS[p.regionId];}catch(e0){}
 var sido=reg?reg.sidoId:'';
 score+=(sido!=='11'?20:5);
 var t=p.tierId;
 if(t==='orphan')score+=25;else if(t==='dirt')score+=20;else if(t==='middle')score+=10;
 score+=(rh((p.name||'')+':'+(u.degreeKey||'')+':dorm')%11);
 return Math.round(score*10)/10;
}
function dormThreshold(){return 52;}

function contestCandidates(s,p,u){
 return CONTEST_DEFS;
}

                                                                           
function act(a,d){
 var s=sim.state;if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
 var p=s.player;if(!p.alive)return fail('생명이 없습니다');
 var e=p.edu;if(!e)return fail('학적 정보가 없습니다');
 var u=ensure(s,p);if(!u)return fail('대학 심화 정보를 초기화할 수 없습니다');
 d=d||{};
 var id=d.id!=null?String(d.id):'';
 var dd=nowDt(s);
 switch(a){
 case'b145Tab':UI_TAB=(id==='dual'||id==='global'||id==='activity'||id==='intern'||id==='lab')?id:'acad';return ok();
 case'b145Load':{
   if(e.stage!=='univ')return fail('대학 재학 중에만 수강신청 밸런스를 설정할 수 있습니다');
   if(id!=='relaxed'&&id!=='standard'&&id!=='heavy')return fail('수강 밸런스 오류');
   u.loadMode=id;
   var note=id==='relaxed'?'다음 학기부터 여유(15학점)로 신청합니다 · 스트레스 -3·평점 +0.10 보정':id==='heavy'?'다음 학기부터 빡셈(21학점)으로 신청합니다 · 스트레스 +4·평점 -0.15 보정':'다음 학기부터 표준(18학점)으로 신청합니다';
   return ok({msg:'📚 수강신청 밸런스 — '+LOAD_LABEL[id]+' · '+note});
 }
 case'b145Retake':{
   if(e.stage!=='univ')return fail('대학 재학 중에만 재수강할 수 있습니다');
   var idx=parseInt(id,10);if(!(idx>=0&&idx<u.semesters.length))return fail('재수강할 학기를 찾을 수 없습니다');
   var rec=u.semesters[idx];if(!rec||rec.synthetic)return fail('구세이브 이수 학기는 재수강 대상이 아닙니다');
   if(rec.retaken)return fail('이미 재수강한 학기입니다');
   if(!rec.retakeable)return fail('재수강 대상이 아닙니다 (평균 60점 미만 F 학점만 재수강 가능)');
   var cost=150000;
   if((p.cash||0)<cost)return fail('재수강 수강료 부족 ('+won(cost)+')');
   p.cash-=cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
   ledger(s,'교육','재수강 수강료 ('+rec.y+'년 '+rec.term+'학기)',-cost,'재수강 수강료 — 대학교·학사지원팀 지급');
   rec.retaken=true;rec.retakeable=false;
   rec.gpa=Math.max(2.5,r2((rec.gpa||0)+1.0));rec.avg=Math.max(rec.avg||0,75);
   u.credits.retake=(u.credits.retake||0)+3;
   u.retakes.push({y:rec.y,term:rec.term,at:s.clock});
   recomputeGpa(u);
   if(u.warn.streak>0){u.warn.streak=Math.max(0,u.warn.streak-1);}
   p.needs.stress=clamp((p.needs.stress||0)+3,0,100);
   return ok({msg:'♻️ 재수강 완료 — '+rec.y+'년 '+rec.term+'학기 평점 '+rec.gpa.toFixed(2)+'/4.5 회복 · 누적 평점 '+u.gpa45.toFixed(2)});
 }
 case'b145Seasonal':{
   if(e.stage!=='univ'||!e.major)return fail('대학 재학 중에만 계절학기를 수강할 수 있습니다');
   if(e.academy)return fail('사관학교·경찰대학은 계절학기가 없습니다');
   if(e.leave&&e.leave.active)return fail('휴학 중에는 계절학기를 수강할 수 없습니다');
   if(!(dd.m===1||dd.m===2||dd.m===7||dd.m===8))return fail('계절학기는 방학 기간(1~2월·7~8월)에만 수강할 수 있습니다');
   var cr=id==='c6'?6:3;
   var keyYear=dd.m<=2?dd.y-1:dd.y;
   if(u.seasonal.lastYear!==keyYear){u.seasonal.lastYear=keyYear;u.seasonal.yearCount=0;}
   if(u.seasonal.yearCount>=2)return fail('한 학년도 계절학기는 최대 2과목까지 수강할 수 있습니다');
   var cc=cr*60000;
   if((p.cash||0)<cc)return fail('계절학기 등록금 부족 ('+won(cc)+')');
   p.cash-=cc;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cc;
   ledger(s,'교육','계절학기 등록금 ('+cr+'학점)',-cc,'계절학기 등록금 — 대학교·학사지원팀 지급 ('+cr+'학점 × 6만원)');
   u.credits.total+=cr;u.credits.elect+=cr;u.credits.seasonal+=cr;
   u.seasonal.count++;u.seasonal.yearCount++;
   p.needs.stress=clamp((p.needs.stress||0)+2,0,100);
   var msg='☀️ 계절학기 '+cr+'학점 이수 완료 — 학점 +'+cr+' (누적 '+u.credits.total+'/'+u.reqCredits+') · 등록금 '+won(cc);
   if(u.credits.total>=u.reqCredits&&realSemCount(u)>=reqSemestersFor(p)-1&&!u.earlyGrad)msg+=' · 조기졸업 요건 충족!';
   return ok({msg:msg});
 }
 case'b145EarlyGrad':{
   if(e.stage!=='univ'||!e.major)return fail('대학 재학 중에만 조기졸업을 신청할 수 있습니다');
   if(e.leave&&e.leave.active)return fail('휴학 중에는 조기졸업을 신청할 수 없습니다');
   if(u.earlyGrad)return fail('이미 조기졸업을 신청했습니다');
   if(u.credits.total<u.reqCredits)return fail('조기졸업 요건 미달 — 이수학점 '+u.credits.total+'/'+u.reqCredits);
   var needSem=reqSemestersFor(p)-1;
   if(realSemCount(u)<needSem)return fail('조기졸업 요건 미달 — 이수 학기 '+realSemCount(u)+'/'+needSem+'학기 (계절학기·재수강으로 학점을 보충하세요)');
   var target=targetMonthsFor(p);if(!target)return fail('졸업 개월 정보를 찾을 수 없습니다');
   u.earlyGrad=true;
   e.univMonths=Math.max(e.univMonths||0,target-1);
   feed(s,'🎓 조기졸업 신청 — 학점·학기 요건 충족 (누적 '+u.credits.total+'/'+u.reqCredits+'학점 · '+realSemCount(u)+'학기) · 다음 달 졸업 처리','good');
   return ok({msg:'🎓 조기졸업 신청 완료 — 다음 달 졸업 처리됩니다'});
 }
 case'b145DualApply':{
   if(e.stage!=='univ'||!e.major)return fail('대학 재학 중에만 복수전공·부전공을 신청할 수 있습니다');
   if(e.academy)return fail('사관학교·경찰대학은 복수전공·부전공이 없습니다');
   var type=d.kind==='minor'?'minor':'double';
   var tm=L.MAJOR_MAP[id];if(!tm||tm.college==='college'||tm.college==='free')return fail('복수전공·부전공으로 신청할 수 없는 학과입니다');
   if(id===e.major)return fail('주전공과 같은 학과입니다');
   if((tm.years||4)<4)return fail('4년제 학과만 복수전공·부전공 대상입니다');
   if(e.schoolTier&&e.schoolTier!=='TECH'&&!((tm.tiers||{})[e.schoolTier]))return fail(tm.name+'은(는) 이 대학 티어('+(e.schoolTier||'-')+')에 개설되지 않았습니다');
   if((u.duals||[]).some(function(x){return x&&x.majorId===id&&x.status!=='dropped';}))return fail('이미 신청·이수한 학과입니다');
   var maxD=2;if((u.duals||[]).filter(function(x){return x&&x.status!=='dropped';}).length>=maxD)return fail('복수·부전공은 최대 2개까지 신청할 수 있습니다');
   if((u.credits.total||0)<30)return fail('1학년 이수(30학점) 이상부터 신청할 수 있습니다 (현재 '+u.credits.total+'학점)');
   var minG=type==='double'?3.0:2.5;
   if((u.gpa45||0)<minG)return fail((type==='double'?'복수전공':'부전공')+' 신청 평점 '+minG.toFixed(1)+' 이상 필요 (현재 '+u.gpa45.toFixed(2)+'/4.5)');
   var req=type==='double'?36:21;
   u.duals.push({majorId:id,type:type,status:'enrolled',credits:0,req:req,appliedAt:s.clock,completedAt:0});
   return ok({msg:'📋 '+(type==='double'?'복수전공':'부전공')+' 신청 완료 — '+tm.name+' ('+req+'학점 · 매 학기 학점의 '+(type==='double'?'40%':'25%')+' 자동 누적)'});
 }
 case'b145DualDrop':{
   var found=false;
   (u.duals||[]).forEach(function(x){if(x&&x.majorId===id&&x.status==='enrolled'){x.status='dropped';x.droppedAt=s.clock;found=true;}});
   if(!found)return fail('중도 포기할 복수·부전공이 없습니다');
   return ok({msg:'복수·부전공 신청을 중도 포기했습니다'});
 }
 case'b145ExchangeApply':{
   if(e.stage!=='univ'||!e.major)return fail('대학 재학 중에만 교환학생에 지원할 수 있습니다');
   if(e.leave&&e.leave.active)return fail('휴학 중에는 교환학생에 지원할 수 없습니다');
   if(u.exchange.status==='away')return fail('이미 파견 중입니다');
   if(u.exchange.status==='done')return fail('이미 교환학생 파견을 완료했습니다 (학사 과정 중 1회)');
   var ex=exchDest(id);if(!ex)return fail('교환 대상 대학 오류');
   var sem=parseInt(d.sem,10)===2?2:1;
   if((u.gpa45||0)<3.0)return fail('교환학생 평점 요건 미달 — 평점 3.0/4.5 이상 필요 (현재 '+u.gpa45.toFixed(2)+')');
   var ls=sim.langStatusOf(s);
   var langOk=(ls.toeic.valid&&ls.toeic.score>=ex.toeic)||(ls.opic.valid&&ls.opic.idx>=ex.opicIdx)||(((e.mastery||{}).lang||0)>=ex.mlang);
   if(!langOk)return fail('어학 요건 미달 — 토익 '+ex.toeic+'+ 또는 오픽 '+ex.opicName+'+ 또는 제2외국어 숙련도 '+ex.mlang+'% 필요');
   var totalCost=ex.cost*sem;
   if((p.cash||0)<totalCost)return fail('교환학생 프로그램 비용 부족 ('+won(totalCost)+' = '+sem+'학기)');
   p.cash-=totalCost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+totalCost;
   ledger(s,'교육','해외 교환학생 프로그램비·체재비 ('+ex.countryName+' '+sem+'학기)',-totalCost,'교환학생 프로그램비·체재비 — '+ex.uniName+'·대학교 국제교류처 지급');
   u.exchange={status:'away',destId:ex.id,semesters:sem,startedAt:s.clock,endAt:s.clock+sem*SEM_DAYS,count:u.exchange.count||0,langBonus:!!u.exchange.langBonus,uni:ex.uniName,countryName:ex.countryName,cityName:ex.cityName};
   if(e.stage==='univ'&&(u.loadMode==='standard'||u.loadMode==='relaxed'||u.loadMode==='heavy')){
                                             
     if(u.pendingSem&&u.pendingSem.y===dd.y&&((dd.m<=6&&u.pendingSem.term===1)||(dd.m>=9&&u.pendingSem.term===2))){
       u.pendingSem.exchange=true;u.pendingSem.mode='exchange';u.pendingSem.credits=15;
     }
   }
   addStat(p,'charm',1);
   return ok({msg:'✈️ 교환학생 합격 — '+ex.countryName+' '+ex.cityName+' · '+ex.uniName+' '+sem+'학기 파견 ('+won(totalCost)+' 납부 · 귀국 D-'+Math.max(0,Math.round((u.exchange.endAt-s.clock)/DAY_MIN))+'일)'});
 }
 case'b145ClubJoin':{
   if(e.stage!=='univ'&&!isGradStage(p))return fail('대학(원) 재학 중에만 중앙동아리에 가입할 수 있습니다');
   var cd=CLUB_MAP[id];if(!cd)return fail('동아리 오류');
   if(clubActive(u,id))return fail('이미 가입한 동아리입니다');
   var curActive=(u.clubs||[]).filter(function(c){return c&&!c.leftAt;}).length;
   if(curActive>=2)return fail('동아리는 최대 2개까지 가입할 수 있습니다');
   u.clubs.push({id:id,joinedAt:s.clock,months:0,leftAt:0,actAt:0});
   return ok({msg:cd.icon+' '+cd.name+' 가입 — 월 회비 1만원 · '+cd.desc});
 }
 case'b145ClubLeave':{
   var hit=false;(u.clubs||[]).forEach(function(c){if(c&&c.id===id&&!c.leftAt){c.leftAt=s.clock;hit=true;}});
   if(!hit)return fail('가입한 동아리가 아닙니다');
   return ok({msg:(CLUB_MAP[id]?CLUB_MAP[id].name:'동아리')+' 활동을 종료했습니다'});
 }
 case'b145ClubAct':{
   var cd2=CLUB_MAP[id];if(!cd2)return fail('동아리 오류');
   var cl=(u.clubs||[]).find(function(c){return c&&c.id===id&&!c.leftAt;});
   if(!cl)return fail('먼저 동아리에 가입하세요');
   var left=Math.ceil(((cl.actAt||0)-s.clock)/DAY_MIN);
   if(left>0)return fail('동아리 활동 쿨다운 '+left+'일 남음');
   cl.actAt=s.clock+25*DAY_MIN;
   Object.keys(cd2.stats||{}).forEach(function(k){addStat(p,k,cd2.stats[k]*0.8);});
   u.contacts=(u.contacts||0)+(cd2.network||1);u.clubActs++;
   u.portfolio.push({kind:'club',title:cd2.name+' 활동·행사 참여',at:s.clock});
   if(u.portfolio.length>40)u.portfolio.shift();
   p.needs.stress=clamp((p.needs.stress||0)+2,0,100);
   addStat(p,'charm',0.2);
   return ok({msg:cd2.icon+' '+cd2.name+' 활동 참여 — 스탯 상승 · 인맥 +'+(cd2.network||1)+' · 포트폴리오 누적'});
 }
 case'b145Vote':{
   if(e.stage!=='univ')return fail('대학 재학 중에만 학생회 선거에 투표할 수 있습니다');
   var vkey=dd.y+':'+(dd.m<=6?'1':'2');
   if(u.council.voteKey===vkey)return fail('이 학기 투표는 이미 완료했습니다');
   var ci=parseInt(id,10);if(!(ci>=0&&ci<3))ci=0;
   var cands=councilCandidates(s,p,u);
   var win=rh((e.schoolTier||'A')+':council:'+vkey)%3;
   u.council.voteKey=vkey;u.council.voteAt=s.clock;u.council.voteChoice=ci;
   addStat(p,'politics',0.3);addStat(p,'charm',0.2);
   return ok({msg:'🗳️ 학생회 선거 투표 완료 — '+cands[ci].name+' · 개표 결과 '+(cands[win].name)+' 당선 ('+cands[win].pledge+')'});
 }
 case'b145CouncilBudget':{
   if(!(p.school&&p.school.univLevel==='council'))return fail('총학생회장·부총학생회장만 학생회비 예산을 집행할 수 있습니다');
   var bkey=dd.y+':'+(dd.m<=6?'1':'2');
   if(u.council.budgetKey!==bkey){u.council.budgetKey=bkey;u.council.budgetSpent=0;u.council.budgetPool=30000000;}
   var amt=5000000;
   if(u.council.budgetSpent+amt>u.council.budgetPool)return fail('학생회비 예산 소진 (학기 3,000만원 · 남은 '+won(u.council.budgetPool-u.council.budgetSpent)+')');
   var cat=id;var catName={welfare:'복지사업 (셔틀·학식·기숙사)',festival:'축제·행사',scholarship:'학생 장학금',club_support:'동아리 지원'}[cat];
   if(!catName)return fail('예산 집행 항목 오류');
   u.council.budgetSpent+=amt;u.council.transparency=clamp((u.council.transparency||50)+4,0,100);
   u.council.budgets.push({key:bkey,cat:cat,amount:amt,at:s.clock});
   if(u.council.budgets.length>30)u.council.budgets.shift();
   if(cat==='welfare'){addStat(p,'charm',0.6);addStat(p,'politics',0.3);p.needs.stress=clamp((p.needs.stress||0)-4,0,100);}
   else if(cat==='festival'){addStat(p,'charm',0.7);addStat(p,'knowledge',0.2);}
   else if(cat==='scholarship'){addStat(p,'politics',0.5);addStat(p,'charm',0.3);}
   else if(cat==='club_support'){addStat(p,'charm',0.3);addStat(p,'politics',0.3);u.contacts=(u.contacts||0)+2;}
   u.portfolio.push({kind:'council',title:'총학생회 예산 집행 — '+catName+' ('+won(amt)+')',at:s.clock});
   if(u.portfolio.length>40)u.portfolio.shift();
   return ok({msg:'🏛️ 학생회비 예산 집행 — '+catName+' '+won(amt)+' (남은 예산 '+won(u.council.budgetPool-u.council.budgetSpent)+' · 투명성 '+(u.council.transparency)+')'});
 }
 case'b145CouncilAudit':{
   var lft=Math.ceil(((u.council.lastAuditAt||0)-s.clock)/DAY_MIN);
   if(lft>0)return fail('회계 공개 쿨다운 '+lft+'일');
   u.council.lastAuditAt=s.clock+60*DAY_MIN;
   u.council.transparency=clamp((u.council.transparency||50)+12,0,100);
   var emb=p.school&&p.school.embezzled||0;
   var risk=Math.round(clamp(0.12+emb/60000000,0.05,0.8)*100);
   addStat(p,'politics',0.3);
   return ok({msg:emb>0?('🧾 회계 장부 공개 — 투명성 '+(u.council.transparency)+' · ⚠️ 학생회비 횡령 '+won(emb)+' 적발 리스크 '+risk+'%'):'🧾 회계 장부 공개 — 학생회 투명성 '+(u.council.transparency)+' · 감사 리스크 없음'});
 }
 case'b145Contest':{
   if(e.stage!=='univ'&&!isGradStage(p)&&!(u.everUniv))return fail('대학(원) 재학생·졸업생만 공모전에 참가할 수 있습니다');
   var cd3=CONTEST_MAP[id];if(!cd3)return fail('공모전 오류');
   var clft=Math.ceil(((u.contestAt||0)-s.clock)/DAY_MIN);
   if(clft>0)return fail('공모전 참가 쿨다운 '+clft+'일 남음');
   u.contestAt=s.clock+60*DAY_MIN;
   var statVal=(p.stats&&p.stats[cd3.stat])||0;
   var ch=0.22+statVal/300+((u.gpa45||0)*0.02);
   if(clubActive(u,cd3.club))ch+=0.08;
   ch+=Math.min(0.08,(u.portfolio||[]).length*0.01);
   ch=clamp(ch,0.05,0.92);
   var roll=Math.random();
   var entry={id:cd3.id,name:cd3.name,year:dd.y,at:s.clock,award:'탈락',prize:0};
   if(roll<ch){
     var rel=(ch-roll)/ch;var aw=CONTEST_AWARDS[CONTEST_AWARDS.length-1];
     for(var ai2=0;ai2<CONTEST_AWARDS.length;ai2++){if(rel>=CONTEST_AWARDS[ai2].min){aw=CONTEST_AWARDS[ai2];break;}}
     entry.award=aw.a;entry.prize=aw.prize;
     p.cash=(p.cash||0)+aw.prize;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+aw.prize;
     ledger(s,'기타','전국 공모전 상금 ('+cd3.name+' '+aw.a+')',aw.prize,'공모전 상금 — 주최기관 지급 ('+cd3.name+' · '+aw.a+')');
     addStat(p,cd3.stat,1.5);p.needs.stress=clamp((p.needs.stress||0)-6,0,100);
     u.contests.push(entry);
     if(u.contests.length>20)u.contests.shift();
     u.portfolio.push({kind:'contest',title:cd3.name+' '+aw.a,at:s.clock});
     if(u.portfolio.length>40)u.portfolio.shift();
     feed(s,'🏆 전국 공모전 '+aw.a+' — '+cd3.name+' · 상금 '+won(aw.prize)+' · 취업 스펙 가산','good');
     return ok({msg:'🏆 '+cd3.name+' '+aw.a+' 수상! 상금 '+won(aw.prize)+' · 스펙 가산'});
   }
   u.contests.push(entry);
   if(u.contests.length>20)u.contests.shift();
   p.needs.stress=clamp((p.needs.stress||0)+3,0,100);
   feed(s,'전국 공모전 탈락 — '+cd3.name+' (참가작 포트폴리오)','info');
   return ok({msg:'전국 공모전 탈락 — '+cd3.name+' · 60일 후 재도전 가능'});
 }
 case'b145InternStart':{
   var kind=d.id==='field'?'field':(d.id==='capstone'?'capstone':'intern');
   var kd=INTERN_KIND[kind];
   if(e.stage!=='univ'||!e.major)return fail('대학 재학 중에만 신청할 수 있습니다');
   if(e.leave&&e.leave.active)return fail('휴학 중에는 신청할 수 없습니다');
   if(e.academy)return fail('사관학교·경찰대학은 산학 프로그램이 없습니다');
   if(u.exchange&&u.exchange.status==='away')return fail('교환학생 파견 중에는 신청할 수 없습니다');
   if(u.activeIntern)return fail('이미 진행 중인 프로그램이 있습니다 ('+u.activeIntern.title+' D-'+Math.max(0,Math.ceil((u.activeIntern.endAt-s.clock)/DAY_MIN))+'일)');
                                                               
   if(kind!=='capstone'&&d.cid!=null&&String(d.cid)!==''){var _cid189=String(d.cid),_lastEnd189=0,_lastNm189='';(u.internships||[]).forEach(function(x){if(x&&x.kind!=='capstone'&&String(x.cid)===_cid189&&x.status==='done'){var _t189=(typeof x.doneAt==='number'?x.doneAt:(typeof x.endAt==='number'?x.endAt:0));if(_t189>_lastEnd189){_lastEnd189=_t189;_lastNm189=x.companyName||'';}}});var _cdLeft189=_lastEnd189?Math.ceil((_lastEnd189+365*DAY_MIN-s.clock)/DAY_MIN):0;if(_cdLeft189>0)return fail('같은 회사 재참여 쿨다운 '+_cdLeft189+'일 남음 ('+_lastNm189+' · 재참여까지 12개월)');}
   var mj=L.MAJOR_MAP[e.major]||{};
   var grade=Math.min(mj.years||4,Math.floor((e.univMonths||0)/12)+1);
   var needGrade=mj.college==='college'?2:3;
   if(grade<needGrade)return fail('3~4학년(전문대 2학년) 이상만 신청할 수 있습니다 (현재 '+grade+'학년)');
   if((u.gpa45||0)<2.5)return fail('평점 2.5/4.5 이상 필요 (현재 '+u.gpa45.toFixed(2)+')');
   var rec=null;
   if(kind==='capstone'){
     rec={id:'in'+(u.internships.length+1),kind:'capstone',cid:null,companyName:mj.name+' 학과',title:'캡스톤 디자인 — '+mj.name,months:kd.months,payMonthly:0,startAt:s.clock,endAt:s.clock+kd.months*30.44*DAY_MIN,status:'active',perf:0,rating:null,conversionEligible:false,converted:false,credits:0};
   }else{
     var cid=d.cid!=null?String(d.cid):'';
     var cand=internCandidates(s,p,u).filter(function(x){return x.cid===cid;})[0];
     if(!cand)return fail('산학 협력 기업을 찾을 수 없습니다');
     var payM=Math.round(cand.entryAnnual*10000*kd.payRatio/12);
     if(kind==='field'&&payM<400000)payM=400000;
     rec={id:'in'+(u.internships.length+1),kind:kind,cid:cid,companyName:cand.name,title:kd.label+' — '+cand.name,months:kd.months,payMonthly:payM,startAt:s.clock,endAt:s.clock+kd.months*30.44*DAY_MIN,status:'active',perf:0,rating:null,conversionEligible:false,converted:false,credits:kd.credits};
   }
   u.internships.push(rec);u.activeIntern=rec;
   return ok({msg:kd.icon+' '+kd.label+' 시작 — '+rec.companyName+' · '+rec.months+'개월'+(rec.payMonthly>0?' · 월 '+won(rec.payMonthly):'')+(kind==='field'?' · 학점 +3 인정':kind==='capstone'?' · 포트폴리오·지식 상승':rec.conversionEligible?'':' · 우수 평가 시 채용연계 전환 가능')});
 }
 case'b145InternConvert':{
   if(p.job)return fail('이미 재직 중입니다');
   if(e.stage==='univ'&&!(e.leave&&e.leave.active))return fail('졸업 또는 휴학 후 채용연계 전환을 신청할 수 있습니다');
   var conv=(u.internships||[]).filter(function(x){return x&&x.status==='done'&&x.kind==='intern'&&x.conversionEligible&&!x.converted;})[0];
   if(!conv)return fail('채용연계 전환 자격이 있는 인턴십이 없습니다 (산학 인턴십 평가 B 이상)');
   var co=null;try{co=sim.companyOf?sim.companyOf(s,conv.cid):null;}catch(e0){co=null;}
   if(!co)return fail('회사 정보를 찾을 수 없습니다');
   try{
     if(sim.buildCompanyJob){
       p.job=sim.buildCompanyJob(s,co,{route:'susi',track:co.primaryTrack,screen:{result:'hired',score:100,docCut:0,interviewCut:0}});
       try{if(sim.resetJobPowers)sim.resetJobPowers(s);}catch(e2){}
                                                                                                                               
       try{if(sim.corpB159&&sim.corpB159.onHire)sim.corpB159.onHire(s,{route:'susi'});}catch(eB189c1){}
     }else return fail('채용 엔진을 불러오지 못했습니다');
   }catch(e3){return fail('채용연계 전환 처리 중 오류가 발생했습니다');}
   conv.converted=true;
   feed(s,'🏢 산학 인턴십 채용연계 전환 합격 — '+co.name+' 입사! (인턴 평가 '+conv.rating+')','good');
   return ok({msg:'🏢 채용연계 전환 합격 — '+co.name+' 입사'});
 }
 case'b145DormApply':{
   if(e.stage!=='univ')return fail('대학 재학 중에만 기숙사에 신청할 수 있습니다');
   if(e.academy)return fail('사관학교·경찰대학은 전원 기숙사 생활입니다');
   if(e.leave&&e.leave.active)return fail('휴학 중에는 기숙사에 신청할 수 없습니다');
   if(u.dorm.status==='active')return fail('이미 기숙사에 거주 중입니다');
   if(u.dorm.appliedAt&&s.clock-u.dorm.appliedAt<150*DAY_MIN)return fail('기숙사 재신청은 다음 학기부터 가능합니다 (D-'+Math.ceil((150*DAY_MIN-(s.clock-u.dorm.appliedAt))/DAY_MIN)+'일)');
   var sc=dormScore(s,p,u);u.dorm.appliedAt=s.clock;u.dorm.score=sc;
   var notes=[];var reg=null;try{reg=W.REGIONS[p.regionId];}catch(e4){}
   notes.push('성적 '+((u.gpa45||0)/4.5*50).toFixed(1)+'점');
   notes.push('거리 '+((reg&&reg.sidoId!=='11')?'지방 +20':'서울 +5'));
   notes.push('소득분위 '+({orphan:'+25',dirt:'+20',middle:'+10'}[p.tierId]||'+0'));
   if(sc>=dormThreshold()){
     u.dorm.status='active';u.dorm.months=0;u.dorm.arrears=0;
     feed(s,'🏠 기숙사 합격 — 선발점수 '+sc+' ('+notes.join(' · ')+') · 월 '+won(u.dorm.fee)+' (원룸 월세 55만원 대비 월 '+won(u.dorm.savings)+' 절감)','good');
     return ok({msg:'🏠 기숙사 합격 — 선발점수 '+sc+' · 월 '+won(u.dorm.fee)+' (월 '+won(u.dorm.savings)+' 절감)'});
   }
   u.dorm.status='rejected';u.dorm.reason='선발점수 '+sc+' < 기준 '+dormThreshold();
   feed(s,'🏠 기숙사 선발 탈락 — 선발점수 '+sc+' (기준 '+dormThreshold()+' · '+notes.join(' · ')+') · 다음 학기 재신청 가능','warn');
   return ok({msg:'기숙사 선발 탈락 — 선발점수 '+sc+' (기준 '+dormThreshold()+') · '+notes.join(' · '),warn:true});
 }
 case'b145DormLeave':{
   if(u.dorm.status!=='active')return fail('기숙사에 거주 중이 아닙니다');
   u.dorm.status='left';
   return ok({msg:'🏠 기숙사 퇴사 완료'});
 }
 case'b145LabJoin':{
   var profs=professorsFor(s,p,u);
   var pf=profs.filter(function(x){return x.id===id;})[0];
   if(!pf)return fail('지도교수·랩실 정보를 찾을 수 없습니다');
   if(u.lab&&u.lab.active)return fail('이미 배정된 랩실이 있습니다 ('+u.lab.labName+')');
   var role='',pay=0;
   if(isGradStage(p)){
     role='ra';
     pay=(e.gradFunding==='tara')?0:1500000;
   }else if(e.stage==='univ'){
     var mj2=L.MAJOR_MAP[e.major]||{};
     var gr2=Math.min(mj2.years||4,Math.floor((e.univMonths||0)/12)+1);
     if(gr2<3)return fail('학부연구생은 3학년 이상부터 지원할 수 있습니다 (현재 '+gr2+'학년)');
     if((u.gpa45||0)<3.2)return fail('학부연구생 평점 요건 미달 — 3.2/4.5 이상 (현재 '+u.gpa45.toFixed(2)+')');
     role='undergrad';pay=400000;
   }else return fail('대학(원) 재학 중에만 랩실에 배정될 수 있습니다');
   u.lab={active:true,profId:pf.id,name:pf.name,title:pf.title,labName:pf.labName,field:pf.field,role:role,joinedAt:s.clock,monthlyPay:pay};
   addStat(p,'knowledge',0.3);
   return ok({msg:'🔬 지도교수·랩실 배정 — '+pf.name+' '+pf.title+' · '+pf.labName+' ('+(role==='ra'?'대학원 RA':'학부연구생')+(pay>0?' · 월 인건비 '+won(pay):(role==='ra'?' · 교내 TA·RA 조교 수당으로 지급':''))+') · 논문 투고 가능'});
 }
 case'b145LabLeave':{
   if(!(u.lab&&u.lab.active))return fail('배정된 랩실이 없습니다');
   u.lab.active=false;
   return ok({msg:'🔬 '+u.lab.labName+' 랩실 배정을 종료했습니다'});
 }
 case'b145PaperSubmit':{
   if(!(u.lab&&u.lab.active))return fail('먼저 지도교수·랩실에 배정되어야 논문을 투고할 수 있습니다');
   var plft=Math.ceil(((u.paperAt||0)-s.clock)/DAY_MIN);
   if(plft>0)return fail('논문 투고 쿨다운 '+plft+'일 남음');
   var fee=100000;
   if((p.cash||0)<fee)return fail('논문 투고료 부족 ('+won(fee)+')');
   p.cash-=fee;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+fee;
   ledger(s,'교육','학술지 논문 투고료',-fee,'학술지 논문 투고료 — 학술지·학회 지급');
   var mj3=L.MAJOR_MAP[e.major]||{name:u.lab.field||'전공'};
   var know=(p.stats&&p.stats.knowledge)||0;
   var q=35+know*0.25+(u.gpa45||0)*4+(u.lab.role==='ra'?12:6)+Math.random()*22+Math.min(8,(u.papers||[]).filter(function(x){return x.status==='published';}).length*2);
   if((u.gpa45||0)>=4)q+=4;
   q=Math.round(clamp(q,0,100));
   var seq=(u.paperSeq||0)+1;u.paperSeq=seq;u.paperAt=s.clock+30*DAY_MIN;                                            
   var title=(u.lab.field||mj3.name)+' 분야 연구논문 #'+seq+' — '+mj3.name+' 전공 심화';
   var days=28+Math.floor(Math.random()*15);
   u.papers.push({id:'pp'+seq,title:title,field:u.lab.field,majorName:mj3.name,quality:q,submittedAt:s.clock,decidedAt:s.clock+days*DAY_MIN,status:'review',result:null,tier:'',attempts:1});
   if(u.papers.length>20)u.papers.shift();
   feed(s,'📄 학술지 논문 투고 — 「'+title+'」 (심사 품질 '+q+' · 결과 D-'+days+'일)','info');
   return ok({msg:'📄 논문 투고 완료 — 「'+title+'」 · 심사 결과 D-'+days+'일 (품질 '+q+')'});
 }
 case'b145PaperRevise':{
   var pp=(u.papers||[]).filter(function(x){return x&&x.id===id;})[0];
   if(!pp)return fail('논문을 찾을 수 없습니다');
   if(pp.status!=='rejected')return fail('게재 거절된 논문만 수정 재투고할 수 있습니다');
   if(s.clock-(pp.decidedAt||0)<14*DAY_MIN)return fail('수정 재투고는 거절 후 14일 뒤부터 가능합니다');
   var fee2=50000;
   if((p.cash||0)<fee2)return fail('재투고료 부족 ('+won(fee2)+')');
   p.cash-=fee2;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+fee2;
   ledger(s,'교육','논문 수정 재투고료',-fee2,'논문 수정 재투고료 — 학술지·학회 지급');
   pp.quality=Math.round(clamp((pp.quality||0)+8,0,100));pp.attempts=(pp.attempts||1)+1;
   pp.status='review';pp.result=null;pp.decidedAt=s.clock+30*DAY_MIN;
   feed(s,'📄 논문 수정 재투고 — 「'+pp.title+'」 (품질 '+pp.quality+' · 결과 D-30일)','info');
   return ok({msg:'📄 논문 수정 재투고 완료 — 품질 '+pp.quality+' · 결과 D-30일'});
 }
 default:return null;
 }
}

                                                                           
function summary(s,p){
 p=p||(s&&s.player);if(!p||!p.edu)return null;
 var u=p.edu.univB145;if(!u||!u.init)return null;
 var e=p.edu;
 var dual=(u.duals||[]).filter(function(d){return d&&d.status==='completed'||d&&d.status==='enrolled';});
 var dbl=dual.filter(function(d){return d.type==='double';})[0];
 var mnr=dual.filter(function(d){return d.type==='minor';})[0];
 var dualTxt='';
 if(dbl)dualTxt+='복전 '+(L.MAJOR_MAP[dbl.majorId]||{name:dbl.majorId}).name.replace(/학과$|학부$/,'');
 if(mnr)dualTxt+=(dualTxt?'·':'')+'부전 '+(L.MAJOR_MAP[mnr.majorId]||{name:mnr.majorId}).name.replace(/학과$|학부$/,'');
 var ex=(u.exchange&&u.exchange.status==='away')?('교환 D-'+Math.max(0,Math.ceil((u.exchange.endAt-s.clock)/DAY_MIN))):((u.exchange&&u.exchange.count>0)?'교환 '+u.exchange.count:'교환 -');
 var doneI=(u.internships||[]).filter(function(x){return x&&x.status==='done';}).length;
 var activeI=u.activeIntern?'인턴 진행중':('인턴 '+doneI);
 var pub=(u.papers||[]).filter(function(x){return x&&x.status==='published';}).length;
 var labTxt=(u.lab&&u.lab.active)?('랩실'+(pub?'·논문'+pub:'')):(pub?'논문 '+pub:'랩실 -');
 var parts=['이수 '+u.credits.total+'/'+u.reqCredits,'평점 '+((u.gpa45||0).toFixed(2))];
 parts.push(dualTxt||'복전 -');
 parts.push(ex);parts.push(activeI);
 parts.push((u.dorm&&u.dorm.status==='active')?'기숙사':'기숙사 -');
 parts.push(labTxt);
 var txt=parts.join('·');
 return{credits:u.credits.total,req:u.reqCredits,gpa45:u.gpa45,duals:u.duals,exchange:u.exchange,internships:u.internships,dorm:u.dorm,lab:u.lab,papers:u.papers,text:txt};
}

                                                                           
function chip(a,id,label,cls,attrs,extra){
 return '<button type="button" class="chip sm '+(cls||'')+'" data-a="'+a+'" data-id="'+esc(id)+'" '+(extra||'')+' '+(attrs||'')+'>'+esc(label)+'</button>';
}
function bar(v,cls){return '<div class="bar '+(cls||'')+'"><i style="width:'+clamp(v,0,100)+'%"></i></div>';}
function kv(k,v){return '<div class="kv"><span class="k">'+esc(k)+'</span><span class="v">'+v+'</span></div>';}
function wrapChips(inner){return '<div class="chip-row" style="flex-wrap:wrap;overflow-x:visible">'+inner+'</div>';}

function uiAcad(s,p,u){
 var e=p.edu;var req=u.reqCredits,cr=u.credits;
 var real=realSemCount(u),reqSem=reqSemestersFor(p);
 var prog=req?clamp(cr.total/req*100,0,100):0;
 var h='';
 h+=kv('이수학점','<span>'+cr.total+' / '+req+'학점</span> <small class="muted">전공 '+cr.major+'/'+u.majorReq+' · 교양 '+cr.gen+'/'+u.genReq+' · 계절 '+cr.seasonal+'</small>');
 h+=bar(prog,'blue');
 h+=kv('평점',(u.gpa45?u.gpa45.toFixed(2):'-')+' / 4.5'+(u.gpa45?' <small class="muted">'+gpaLetter(u.gpa45)+'</small>':''));
 h+=kv('이수 학기',real+' / '+reqSem+'학기'+(u.pendingSem?(' · 이번 학기 '+u.pendingSem.credits+'학점 ('+(u.pendingSem.exchange?'교환 학점 인정':LOAD_LABEL[u.pendingSem.mode]||u.pendingSem.mode)+')'):' · 학기 시작 대기'));
 h+=kv('학사경고',u.warn.count+'회'+(u.warn.streak?' · 연속 '+u.warn.streak+'회 (3회 제적)':''));
 if(u.warn.streak>=2)h+='<div class="note">⚠️ 학사경고 연속 '+u.warn.streak+'회 — 다음 학기 평점 1.5 미만 시 제적됩니다. 재수강으로 GPA를 회복하세요.</div>';
 h+='<div class="divider-lite"></div>';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">수강신청 밸런스 (다음 3·9월 1일 학기부터 적용)</div>';
 h+=wrapChips(['relaxed','standard','heavy'].map(function(k){return chip('b145Load',k,LOAD_LABEL[k]+' · '+LOAD_NOTE[k],u.loadMode===k?'on':'');}).join(''));
 h+='<div class="divider-lite"></div>';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">최근 학기 (재수강)</div>';
 var last=(u.semesters||[]).slice(-4).reverse();
 if(!last.length)h+='<div class="muted" style="font-size:12px">아직 이수한 학기가 없습니다.</div>';
 else{
   h+='<div class="list">';
   last.forEach(function(rec){
     var idx=u.semesters.indexOf(rec);
     var t=(rec.synthetic?'이전 이수 ':rec.y+'년 ')+rec.term+'학기 · '+rec.credits+'학점';
     var dtype=rec.mode==='exchange'?'교환 학점':(LOAD_LABEL[rec.mode]||rec.mode);
     var d=rec.synthetic?'구세이브 이수 기록 · 평점 '+rec.gpa.toFixed(2):(rec.avg!=null?'평균 '+rec.avg+'점 · ':'')+'평점 '+rec.gpa.toFixed(2)+'/4.5 · '+dtype+(rec.retaken?' · 재수강 완료':'');
     var btn='';
     if(rec.retakeable&&!rec.retaken&&!rec.synthetic)btn='<div style="margin-top:4px">'+chip('b145Retake',String(idx),'♻️ 재수강 신청 ('+won(150000)+')','')+'</div>';
     h+='<div class="item"><div class="l"><div class="t">'+esc(t)+(rec.retakeable&&!rec.retaken?' <span class="tag warn">F</span>':'')+'</div><div class="d">'+esc(d)+'</div>'+btn+'</div></div>';
   });
   h+='</div>';
 }
 h+='<div class="divider-lite"></div>';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">계절학기 · 조기졸업 ('+(ddMon(s))+')</div>';
 var vac=(function(){var d=nowDt(s).m;return d===1||d===2||d===7||d===8;})();
 var earlyOk=(cr.total>=req&&real>=reqSem-1&&!u.earlyGrad);
 h+=wrapChips(
   chip('b145Seasonal','c3','계절학기 3학점 ('+won(180000)+')','',vac?'':'disabled')+
   chip('b145Seasonal','c6','계절학기 6학점 ('+won(360000)+')','',vac?'':'disabled')+
   chip('b145EarlyGrad','1',u.earlyGrad?'조기졸업 신청됨':'🎓 조기졸업 신청 ('+cr.total+'/'+req+')',earlyOk?'on':'',earlyOk?'':'disabled')
 );
 h+='<div class="note">계절학기: 방학(1~2월·7~8월) 중 학점당 6만원으로 학점 보충 → 학점 충족 시 1학기 조기졸업 신청 가능. 재수강: F(평균 60점 미만) 학기 재수강 수강료 15만원·평점 회복.</div>';
 return h;
}
function ddMon(s){var d=nowDt(s);return d.y+'.'+d.m+'.'+d.d;}

function uiDual(s,p,u){
 var e=p.edu;var h='';
 h+='<div class="muted" style="font-size:12px;line-height:1.4">1학년 이수(30학점) 이상 · 평점 3.0↑ → 복수전공(36학점) · 2.5↑ → 부전공(21학점). 복수전공은 졸업 후 취업·자격증·창업 요구 학과에서 주전공과 동등 인정 · 부전공은 가산점/우대.</div>';
 var cur=(u.duals||[]).filter(function(d){return d&&d.status!=='dropped';});
 if(cur.length){
   h+='<div class="list" style="margin-top:8px">';
   cur.forEach(function(d){
     var m=(L.MAJOR_MAP[d.majorId]||{name:d.majorId});
     var lbl=(d.type==='double'?'복수전공':'부전공')+' · '+m.name;
     var stt=d.status==='completed'?'이수 완료':'이수 중 '+d.credits+'/'+d.req+'학점';
     h+='<div class="item"><div class="l"><div class="t">'+esc(lbl)+' <span class="tag '+(d.status==='completed'?'good':'')+'">'+esc(stt)+'</span></div>'+bar(d.req?d.credits/d.req*100:0,d.status==='completed'?'green':'')+(d.status==='enrolled'?'<div style="margin-top:4px">'+chip('b145DualDrop',d.majorId,'중도 포기','')+'</div>':'')+'</div></div>';
   });
   h+='</div>';
 }
 var cands=dualCandidates(s,p,u);
 if(!cands.length){h+='<div class="muted" style="margin-top:8px;font-size:12px">신청 가능한 학과가 없습니다.</div>';return h;}
 var dblBtns=cands.map(function(m){var on=(u.duals||[]).some(function(x){return x&&x.majorId===m.id&&x.status!=='dropped';});return chip('b145DualApply',m.id,m.name+(on?' (신청됨)':''),on?'on':'','data-kind="double"'+(on?' disabled':''));}).join('');
 var mnrBtns=cands.map(function(m){var on=(u.duals||[]).some(function(x){return x&&x.majorId===m.id&&x.status!=='dropped';});return chip('b145DualApply',m.id,m.name+(on?' (신청됨)':''),on?'on':'','data-kind="minor"'+(on?' disabled':''));}).join('');
 h+='<div class="divider-lite"></div><div class="muted" style="font-weight:700;margin-bottom:4px">복수전공 신청 (36학점)</div>'+wrapChips(dblBtns);
 h+='<div class="muted" style="font-weight:700;margin:8px 0 4px">부전공 신청 (21학점)</div>'+wrapChips(mnrBtns);
 return h;
}

function uiGlobal(s,p,u){
 var e=p.edu;var ex=u.exchange||{};var h='';
 var ls=sim.langStatusOf(s);
 var langTxt='토익 '+(ls.toeic.valid?ls.toeic.score+'점':'미응시/만료')+' · 오픽 '+(ls.opic.valid?ls.opic.grade:'미응시/만료')+' · 제2외국어 '+Math.round((e.mastery||{}).lang||0)+'%';
 h+=kv('내 어학',esc(langTxt));
 h+=kv('평점',(u.gpa45||0).toFixed(2)+' / 4.5 <small class="muted">(기준 3.0)</small>');
 if(ex.status==='away'){
   var left=Math.max(0,Math.ceil((ex.endAt-s.clock)/DAY_MIN));
   h+='<div class="note ok">✈️ 파견 중 — '+esc(ex.countryName+' · '+ex.cityName+' · '+ex.uni)+' ('+ex.semesters+'학기) · 귀국 D-'+left+'일 · 어학·매력 상승, 학기 학점 15학점 인정</div>';
   return h;
 }
 if(ex.count>0){
   h+='<div class="note ok">✈️ 교환학생 파견 완료 ('+ex.count+'회) — '+esc(ex.countryName||'')+' '+esc(ex.uni||'')+'</div>';
   h+='<div class="muted" style="font-size:12px;margin-top:6px">이미 학사 과정 중 교환학생을 1회 완료했습니다 (재파견 불가).</div>';
   return h;
 }
 h+='<div class="divider-lite"></div>';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">해외 자매대학 파견 (교환학생 · 1~2학기)</div>';
 var list=EXCH_DEFS.slice(0,6).map(function(def){return exchInfo(def);});
 h+='<div class="list">';
 list.forEach(function(x){
   var gpaOk=(u.gpa45||0)>=3.0;
   var lOk=(ls.toeic.valid&&ls.toeic.score>=x.toeic)||(ls.opic.valid&&ls.opic.idx>=x.opicIdx)||(((e.mastery||{}).lang||0)>=x.mlang);
   var cOk=(p.cash||0)>=x.cost;
   var ok1=gpaOk&&lOk&&cOk;
   var cond='토익 '+x.toeic+'+ / 오픽 '+x.opicName+'+ / 제2외국어 '+x.mlang+'% · 평점 3.0 · 1학기 '+won(x.cost)+' · 2학기 '+won(x.cost*2);
   var btns='<div style="display:flex;flex-direction:column;gap:4px">'+chip('b145ExchangeApply',x.id,'1학기','',ok1?'':' disabled','data-sem="1"')+chip('b145ExchangeApply',x.id,'2학기','',ok1?'':' disabled','data-sem="2"')+'</div>';
   h+='<div class="item"><div class="l"><div class="t">🌍 '+esc(x.countryName)+' · '+esc(x.cityName)+'</div><div class="d">'+esc(x.uniName)+' · '+esc(cond)+(ok1?'':' · <span class="bad">요건 미달</span>')+'</div></div><div class="r">'+btns+'</div></div>';
 });
 h+='</div>';
 h+='<div class="note">파견 시 등록금·체재비를 납부하고 6개월간 어학·매력이 상승합니다. 귀국 후 외국계 기업(협력사 지사) 서류 +4 · 대기업 +2.5 · 일반 +1.2 가산 및 어학·매력 보너스가 적용됩니다.</div>';
 return h;
}

function councilCandidates(s,p,u){
 var e=p.edu;var h=rh((e.schoolTier||'A')+'|'+(e.entryAt||0)+'|cand');
 var surnames=['고','송','한','문','장','탄','심','남','황','유'];
 var given=['도윤','가린','시온','다현','준서','하린'];
 var pls=(L.SCHOOL_PLEDGES&&L.SCHOOL_PLEDGES.length)?L.SCHOOL_PLEDGES:['축제 예산 증액','복지 확대','소통 강화'];
 var out=[];
 for(var i=0;i<3;i++){
   out.push({id:i,name:surnames[(h+i*7)%surnames.length]+given[(h+i*11+2)%given.length],pledge:pls[(h+i*3)%pls.length]});
 }
 return out;
}

/* [B263] 학생회 직책 표기 — 같은 직책은 1번만, 다른 보직을 맡았을 때만 ' · '로 이어 붙임 */
function b263CouncilLabel(s,p){
 var sc=(p&&p.school)||{};var lvl=sc.univLevel;var post=sc.univPost||'';
 var lvlLbl=lvl==='council'?'총학생회장':lvl==='college'?'단과대학 학생회장':lvl==='dept'?'학과 대표(과대)':'';
 var txt;
 if(!post)txt=lvlLbl?('없음 (선거 단계: '+lvlLbl+')'):'없음';
 else if(!lvlLbl||post===lvlLbl)txt=post;
 else txt=lvlLbl+' · '+post;
 var sp=sim.studentCouncilSpecOf?sim.studentCouncilSpecOf(s):null;
 if(sp&&sp.bonus>0)txt+=' · 가산점 +'+sp.bonus+'%p';
 return esc(txt);
}
function uiActivity(s,p,u){
 var e=p.edu;var h='';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">중앙동아리 (최대 2개 · 월 회비 1만원)</div>';
 h+='<div class="list">';
 CLUB_DEFS.forEach(function(c){
   var cl=(u.clubs||[]).filter(function(x){return x&&x.id===c.id&&!x.leftAt;})[0];
   if(cl){
     h+='<div class="item"><div class="l"><div class="t">'+c.icon+' '+esc(c.name)+' <span class="tag good">'+cl.months+'개월</span></div><div class="d">'+esc(c.desc)+'</div></div><div class="r"><div style="display:flex;flex-direction:column;gap:4px">'+chip('b145ClubAct',c.id,'활동','')+chip('b145ClubLeave',c.id,'탈퇴','')+'</div></div></div>';
   }else{
     h+='<div class="item"><div class="l"><div class="t">'+c.icon+' '+esc(c.name)+'</div><div class="d">'+esc(c.desc)+'</div></div><div class="r">'+chip('b145ClubJoin',c.id,'가입','')+'</div></div>';
   }
 });
 h+='</div>';
 h+=kv('인맥 (동아리·학생회)', (u.contacts||0)+'명');
 h+='<div class="divider-lite"></div>';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">학생회 선거 · 예산 · 감사</div>';
 var lvl=p.school&&p.school.univLevel;
 h+=kv('내 학생회 직책',b263CouncilLabel(s,p));
 h+=wrapChips(
   ['dept','college','council'].map(function(k){var lb=k==='dept'?'학과 대표 출마':(k==='college'?'단과대학 회장 출마':'총학생회장 출마');var blk=sim.studentCouncilElectionBlocked?sim.studentCouncilElectionBlocked(s,k):false;return '<button type="button" class="chip sm" data-a="studentElection" data-kind="'+k+'"'+(blk?' disabled':'')+'>'+lb+'</button>';}).join('')+
   (L.UNIV_COUNCIL_POSTS||[]).slice(0,5).map(function(x){var on=!!(p.school&&p.school.univPost===x.name);var blk=!!(p.school&&p.school.univPost);return '<button type="button" class="chip sm'+(on?' on':'')+'" data-a="studentPost" data-id="'+esc(x.id)+'"'+(blk?' disabled':'')+'>'+esc(x.name)+'</button>';}).join('')+
   ((p.school&&p.school.univPost)?'<button type="button" class="chip sm" data-a="studentPostResign">보직 사퇴</button>':'')+
   '<button type="button" class="chip sm" data-a="univCouncilAct" data-kind="sponsor">축제 기업 협찬</button>'
 );
 var _b263Blk=sim.studentCouncilPostBlockedReason?sim.studentCouncilPostBlockedReason(s):'';
 if(_b263Blk)h+='<div class="note" id="univ-council-post-note">'+esc(_b263Blk)+'</div>';
 var vkey=nowDt(s).y+':'+(nowDt(s).m<=6?'1':'2');
 var cands=councilCandidates(s,p,u);
 if(u.council.voteKey===vkey){
   h+='<div class="note">🗳️ 이번 학기 학생회 선거 투표 완료 — 내 선택: '+esc(cands[u.council.voteChoice>=0?u.council.voteChoice:0].name)+'</div>';
 }else{
   h+='<div class="muted" style="margin:8px 0 4px;font-size:12px">학생회 선거 투표 (학기 1회)</div>'+'<div class="list">';
   cands.forEach(function(c){
     h+='<div class="item"><div class="l"><div class="t">'+esc(c.name)+'</div><div class="d">공약: '+esc(c.pledge)+'</div></div><div class="r">'+chip('b145Vote',String(c.id),'투표','')+'</div></div>';
   });
   h+='</div>';
 }
 var bkey=nowDt(s).y+':'+(nowDt(s).m<=6?'1':'2');
 if(u.council.budgetKey!==bkey){         }
 var remain=u.council.budgetPool-(u.council.budgetKey===bkey?u.council.budgetSpent:0);
 h+=kv('학생회비 예산 (학기)',won(remain)+' / '+won(u.council.budgetPool)+' · 투명성 '+(u.council.transparency||50));
 if(lvl==='council'){
   h+=wrapChips(['welfare','festival','scholarship','club_support'].map(function(k){var lb={welfare:'복지사업 500만',festival:'축제 500만',scholarship:'장학 500만',club_support:'동아리지원 500만'}[k];return chip('b145CouncilBudget',k,lb,'');}).join('')+chip('b145CouncilAudit','1','🧾 회계 공개·감사 대비',''));
 }else{
   h+='<div class="muted" style="font-size:12px">예산 집행은 총학생회장·부총학생회장만 가능합니다.</div>';
 }
 var emb=(p.school&&p.school.embezzled)||0;
 var risk=Math.round(clamp(0.12+emb/60000000,0.05,0.8)*100);
 h+='<div class="note">감사 리스크: '+(emb>0?('학생회비 횡령 '+won(emb)+' → 적발 확률 '+risk+'% · 적발 시 탄핵·직 상실'):'없음 (예산 집행 시 투명성 상승)')+'</div>';
 h+='<div class="divider-lite"></div>';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">전국 공모전 (수상 시 상금 + 취업 스펙)</div>';
 var left=Math.max(0,Math.ceil(((u.contestAt||0)-s.clock)/DAY_MIN));
 h+=wrapChips(CONTEST_DEFS.map(function(c){return chip('b145Contest',c.id,c.icon+' '+c.name,left>0?'':'',' '+(left>0?'disabled':''));}).join(''));
 h+='<div class="note">'+(left>0?('다음 참가까지 '+left+'일 남음 · '):'')+'수상 시 대상 500만·최우수 300만·우수 100만·입상 30만원 상금과 취업 스펙 가산(대상 +2.2점).</div>';
 var cs=(u.contests||[]).slice(-3).reverse();
 if(cs.length){
   h+='<div class="list" style="margin-top:6px">';
   cs.forEach(function(x){h+='<div class="item"><div class="l"><div class="t">'+esc(x.name)+' <span class="tag '+(x.prize>0?'good':'')+'">'+esc(x.award)+'</span></div><div class="d">'+x.year+'년'+(x.prize>0?' · 상금 '+won(x.prize):'')+'</div></div></div>';});
   h+='</div>';
 }
 return h;
}

function uiIntern(s,p,u){
 var e=p.edu;var h='';
 var ai=u.activeIntern;
 if(ai&&ai.status==='active'){
   var left=Math.max(0,Math.ceil((ai.endAt-s.clock)/DAY_MIN));
   h+='<div class="note ok">'+esc((INTERN_KIND[ai.kind]||{}).icon+' '+ai.title+' — '+ai.companyName)+' · 진행 중 (D-'+left+'일 · '+ai.months+'개월)'+(ai.payMonthly>0?' · 월 '+won(ai.payMonthly):'')+'</div>';
 }else{
   var mj=e.major?L.MAJOR_MAP[e.major]:null;
   var grade=mj?Math.min(mj.years||4,Math.floor((e.univMonths||0)/12)+1):1;
   h+=kv('신청 자격','3~4학년(전문대 2학년) · 평점 2.5↑ <small class="muted">(현재 '+grade+'학년 · 평점 '+(u.gpa45||0).toFixed(2)+')</small>');
   h+='<div class="divider-lite"></div><div class="muted" style="font-weight:700;margin-bottom:4px">산학 인턴십 (3개월·급여) · 현장실습 (2개월·학점 3)</div><div class="list">';
   internCandidates(s,p,u).forEach(function(x){
     var pI=Math.round(x.entryAnnual*10000*0.60/12);
     var pF=Math.max(400000,Math.round(x.entryAnnual*10000*0.15/12));
     var btns='<div style="display:flex;flex-direction:column;gap:4px">'+chip('b145InternStart','intern','인턴','','','data-cid="'+esc(x.cid)+'"')+chip('b145InternStart','field','실습','','','data-cid="'+esc(x.cid)+'"')+'</div>';
     h+='<div class="item"><div class="l"><div class="t">'+esc(x.corpTypeName)+' · '+esc(x.name)+'</div><div class="d">'+esc(x.industryName)+' · 인턴 월 '+won(pI)+' (3개월·평가 B↑ 전환) · 현장실습 월 '+won(pF)+' (2개월·학점+3)</div></div><div class="r">'+btns+'</div></div>';
   });
   h+='</div>';
   h+='<div class="muted" style="font-weight:700;margin:8px 0 4px">캡스톤 디자인 (4개월·팀 프로젝트)</div>'+wrapChips(chip('b145InternStart','capstone','🛠️ 캡스톤 디자인 시작',''));
 }
 h+='<div class="divider-lite"></div><div class="muted" style="font-weight:700;margin-bottom:4px">완료 이력 · 채용연계 전환</div>';
 var done=(u.internships||[]).filter(function(x){return x&&x.status==='done';}).slice(-4).reverse();
 if(!done.length)h+='<div class="muted" style="font-size:12px">아직 완료한 프로그램이 없습니다.</div>';
 else{
   h+='<div class="list">';
   done.forEach(function(x){
     var btns='';
     if(x.kind==='intern'&&x.conversionEligible&&!x.converted)btns=chip('b145InternConvert',x.id,'🎯 채용연계 전환 신청','on');
     h+='<div class="item"><div class="l"><div class="t">'+esc(x.title)+' <span class="tag '+(x.rating==='A'?'good':'')+'">평가 '+x.rating+'</span></div><div class="d">'+x.months+'개월'+(x.converted?' · 전환 완료':'')+(x.kind==='intern'?(x.conversionEligible?' · 전환 자격':' · 전환 대상 아님'):(x.kind==='field'?' · 학점 +3':' · 포트폴리오'))+'</div></div>'+(btns?'<div class="r">'+chip('b145InternConvert',x.id,'전환 신청','on')+'</div>':'')+'</div>';
   });
   h+='</div>';
 }
 h+='<div class="note">인턴십·현장실습·캡스톤 완료 시 취업 서류·면접 점수에 가산(인턴 +2.2 · 현장실습 +1.5 · 캡스톤 +0.9, 평가 A +0.8)됩니다. 채용연계 전환은 졸업 또는 휴학 후 신청 가능합니다.</div>';
 return h;
}

function uiLab(s,p,u){
 var e=p.edu;var h='';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">기숙사 (성적·거리·소득분위 선발 · 월 25만원)</div>';
 if(u.dorm.status==='active'){
   h+=kv('기숙사','거주 중 · '+u.dorm.months+'개월 · 월 '+won(u.dorm.fee)+' (자취 대비 월 '+won(u.dorm.savings)+' 절감)');
   h+=wrapChips(chip('b145DormLeave','1','기숙사 퇴사',''));
 }else if(u.dorm.status==='rejected'){
   h+=kv('기숙사','선발 탈락 — '+(u.dorm.reason||''));
   h+=wrapChips(chip('b145DormApply','1','다음 학기 재신청','',''));
 }else{
   h+=kv('기숙사',u.dorm.status==='left'?'퇴사 상태':'미신청');
   h+=wrapChips(chip('b145DormApply','1','🏠 기숙사 신청','on'));
 }
 h+='<div class="note">선발점수 = 평점(50점 만점) + 거리(지방 +20/서울 +5) + 소득분위(보육원 +25·흙수저 +20·중산층 +10) + 추첨(0~10). 합격 시 월 25만원(원룸 월세 55만원 대비 월 30만원 절감).</div>';
 h+='<div class="divider-lite"></div>';
 h+='<div class="muted" style="font-weight:700;margin-bottom:4px">지도교수 · 랩실 · 논문 심사</div>';
 if(u.lab&&u.lab.active){
   h+=kv('내 랩실',esc(u.lab.name+' '+u.lab.title+' · '+u.lab.labName));
   h+=kv('역할 · 인건비',(u.lab.role==='ra'?'대학원 RA':'학부연구생')+(u.lab.monthlyPay>0?(' · 월 '+won(u.lab.monthlyPay)):' · TA·RA 조교 수당으로 지급'));
   h+=wrapChips(chip('b145PaperSubmit','1','📄 논문 투고 ('+won(100000)+')','on')+chip('b145LabLeave','1','랩실 종료',''));
 }else{
   h+=kv('내 랩실','없음 <small class="muted">(학부연구생: 3학년↑·평점 3.2↑ / 대학원 RA)</small>');
   h+='<div class="list">';
   professorsFor(s,p,u).forEach(function(pf){
     h+='<div class="item"><div class="l"><div class="t">👨‍🏫 '+esc(pf.name)+' <small class="muted">'+esc(pf.title)+'</small></div><div class="d">'+esc(pf.labName)+' · 논문 '+pf.papers+'편</div></div><div class="r">'+chip('b145LabJoin',pf.id,'배정 신청','')+'</div></div>';
   });
   h+='</div>';
 }
 var pubs=(u.papers||[]).filter(function(x){return x&&x.status==='published';}).length;
 h+=kv('논문 실적',pubs+'편 게재 · 심사중 '+((u.papers||[]).filter(function(x){return x&&x.status==='review';}).length)+'편');
 var pp=(u.papers||[]).slice(-3).reverse();
 if(pp.length){
   h+='<div class="list" style="margin-top:6px">';
   pp.forEach(function(x){
     var left=Math.max(0,Math.ceil((x.decidedAt-s.clock)/DAY_MIN));
     var stt=x.status==='review'?('심사중 D-'+left):(x.status==='published'?('게재 · '+x.tier):('거절'));
     var btn=(x.status==='rejected'&&s.clock-(x.decidedAt||0)>=14*DAY_MIN)?('<div class="r">'+chip('b145PaperRevise',x.id,'수정 재투고','')+'</div>'):'';
     h+='<div class="item"><div class="l"><div class="t">'+esc(x.title)+' <span class="tag '+(x.status==='published'?'good':(x.status==='rejected'?'warn':''))+'">'+esc(stt)+'</span></div><div class="d">품질 '+x.quality+' · 투고 '+x.attempts+'회</div></div>'+btn+'</div>';
   });
   h+='</div>';
 }
 h+='<div class="note">랩실 배정 후 논문을 투고하면 28~42일 뒤 심사 결과(SCI급 85+ · KCI 72+ · 학술대회 58+ · 거절)가 나옵니다. 게재 논문은 대학교수(+4)·연구원(+3) 취업 우대와 박사·교수 진로 스펙에 반영됩니다.</div>';
 return h;
}

function uiCard(s,p){
 if(!s||!p||!p.edu)return'';
 var e=p.edu;
                                                                                                                                 
 if(!(e.stage==='univ'||isGradStage(p)))return'';
 var u=e.univB145;
 if(!u||!u.init){
   if(!(e.stage==='univ'||isGradStage(p)||hasBach(p)||hasAssoc(p)))return'';
   u=ensure(s,p);if(!u)return'';
 }
 if(!(e.stage==='univ'||isGradStage(p)||u.everUniv))return'';
 var sm=summary(s,p);
 var sum=sm?sm.text:'대학 심화';
 var tabs=[['acad','학사·수강'],['dual','복전·부전'],['global','교환·어학'],['activity','동아리·학생회'],['intern','인턴·실습'],['lab','기숙사·랩실']];
 var tabHtml=tabs.map(function(t){return chip('b145Tab',t[0],t[1],UI_TAB===t[0]?'on':'');}).join('');
 var panel='';
 if(UI_TAB==='dual')panel=uiDual(s,p,u);
 else if(UI_TAB==='global')panel=uiGlobal(s,p,u);
 else if(UI_TAB==='activity')panel=uiActivity(s,p,u);
 else if(UI_TAB==='intern')panel=uiIntern(s,p,u);
 else if(UI_TAB==='lab')panel=uiLab(s,p,u);
 else panel=uiAcad(s,p,u);
 var h='<style>section.sec[data-sec="career:edu|univb145"]>.sec-h{flex-wrap:wrap;row-gap:1px}section.sec[data-sec="career:edu|univb145"]>.sec-h .sec-t{flex:0 1 auto}section.sec[data-sec="career:edu|univb145"]>.sec-h .sec-s{flex:1 1 100%;max-width:100%;text-align:left;white-space:normal;overflow:visible;text-overflow:clip;line-height:1.3;padding-left:2px;font-size:11px;letter-spacing:-0.02em}</style>';
 h+='<div class="card" id="univ-b145-card" data-sec-key="univ-b145" data-sec-sum="'+esc(sum)+'">';
 h+='<h3>🎓 대학 심화</h3>';
 h+='<div class="muted" id="univ-b145-kpi" style="font-size:11px;line-height:1.35;margin:2px 0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(sum)+'</div>';
 h+='<div class="chip-row" style="flex-wrap:wrap;overflow-x:visible">'+tabHtml+'</div>';
 h+='<div class="divider-lite"></div>';
 h+=panel;
 h+='</div>';
 return h;
}

                                                                           
var API={
 v:VERSION,
 ensure:ensure,
 act:act,
 uiCard:uiCard,
 summary:summary,
 screenBonus:screenBonus,
 certBonus:certBonus,
 hasMajor:hasMajorB145,
 reqCredits:reqCreditsFor,
 daily:daily,
 _test:{blank:blank,finalizeSemester:finalizeSemester,ensureSemesterActive:ensureSemesterActive,monthTick:monthTick,finishExchange:finishExchange,finishIntern:finishIntern,tickPapers:tickPapers,screenBonus:screenBonus,certBonus:certBonus,hasMajor:hasMajorB145,reqCreditsFor:reqCreditsFor,targetMonthsFor:targetMonthsFor,reqSemestersFor:reqSemestersFor,avgToGpa45:avgToGpa45,fromGpa100:fromGpa100,dormScore:dormScore,professorsFor:professorsFor,internCandidates:internCandidates,dualCandidates:dualCandidates,exchDest:exchDest,exchDefs:EXCH_DEFS,clubDefs:CLUB_DEFS,contestDefs:CONTEST_DEFS,loadCredits:LOAD_CREDITS,summary:summary,gpaLetter:gpaLetter}
};
sim.univB145=API;
sim.univB145HasMajor=hasMajorB145;
sim.univB145Screen=screenBonus;
sim.univB145CertBonus=certBonus;
root.RW_UNIV_B145=API;
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('univB145',55,daily);}catch(eReg){}
})(typeof window!=='undefined'?window:globalThis);
                                 


                                                                                             
                                                                                
                                                                                                                
                                                                                                    
                                                                                       
                                                                                     
                                                                                              
                                                                                                 
                                                                                   
                                                                                                             
                                                                                   
                                                                                                  
                                                                                   
(function(root){'use strict';
var sim=root.RW_SIM;if(!sim)return;
var INT=sim._int||{};
var VERSION='HOTEL-B144';
var DAY=1440;
var OTA_COMM=0.17;                                       
var MKT_RATE=0.06;                                     
var MAXLV=12;                        
var RENO_REFUND=70;                         

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function r2(v){return Math.round(v*100)/100;}
function r1(v){return Math.round(v*10)/10;}
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function L(){return INT.L||root.RW_LIFE||sim.L||{};}
function feed(s,text,kind){try{if(INT.pushFeed)INT.pushFeed(s,text,kind||'info');}catch(e){}}
function led(s,label,amt,items){try{if(INT.ledgerAdd)INT.ledgerAdd(s,'사업',label,amt,false,items||null);}catch(e){}}
function dtOf(clock){try{var d=sim.dt(clock);if(d&&d.y)return d;}catch(e){}return{y:2000,m:1,d:1,dow:0};}
function dimOf(y,m){try{return new Date(Date.UTC(y,m,0)).getUTCDate();}catch(e){return 30;}}
function dowOf(y,m,day){try{return new Date(Date.UTC(y,m-1,day)).getUTCDay();}catch(e){return 0;}}
function weekendNights(y,m){var dim=dimOf(y,m),n=0;for(var d=1;d<=dim;d++){var w=dowOf(y,m,d);if(w===5||w===6)n++;}return n;}
function fail(msg){return{ok:false,msg:msg};}
function ok(o){o=o||{};o.ok=true;return o;}
function priceOf(s,v){try{return sim.priceOf?sim.priceOf(s,v):Math.round(+v||0);}catch(e176){return Math.round(+v||0);}}                         

                                                                  
var TPL={
  motel:{cls:'hotel',label:'모텔',icon:'🏨',rooms:[20,26,43],oc:0.56,adr:[51000,54000,61000],baseAnc:0,fac:{},mix:{std:65,dlx:25,suite:8,villa:2},expand:9000000,step:10,reno:1200000,maxRooms:120,cogsRate:[0,0,0]},
  bridge_hotel:{cls:'hotel',label:'비즈니스 호텔',icon:'🏢',rooms:[45,80,150],oc:0.62,adr:[84000,96000,129000],baseAnc:0,fac:{breakfast:1},mix:{std:60,dlx:26,suite:11,villa:3},expand:28000000,step:10,reno:3000000,maxRooms:320,cogsRate:[0.358,0.383,0.399]},
  hotel:{cls:'hotel',label:'호텔',icon:'🏨',rooms:[125,170,300],oc:0.68,adr:[170000,174000,183000],baseAnc:0,fac:{breakfast:1,restaurant:1},mix:{std:55,dlx:27,suite:14,villa:4},expand:55000000,step:10,reno:4500000,maxRooms:520,cogsRate:[0.423,0.421,0.429]},
  bridge_resort:{cls:'resort',label:'리조트 콘도·펜션',icon:'🏖️',rooms:[45,70,140],oc:0.64,adr:[135000,177000,224000],baseAnc:0,fac:{breakfast:1,pool:1},mix:{std:30,dlx:30,suite:25,villa:15},expand:45000000,step:10,reno:3500000,maxRooms:300,cogsRate:[0.350,0.364,0.378]},
  resort:{cls:'resort',label:'복합리조트',icon:'🎡',rooms:[850,1100,1800],oc:0.68,adr:[398000,440000,519000],baseAnc:100000,fac:{breakfast:1,restaurant:1,banquet:1,pool:1},mix:{std:25,dlx:30,suite:30,villa:15},expand:180000000,step:25,reno:7000000,maxRooms:2400,cogsRate:[0.621,0.620,0.618]}
};
var ROOM_TYPES=[
  {key:'std',name:'스탠다드',mult:1.0,area:22,ico:'🛏️'},
  {key:'dlx',name:'디럭스',mult:1.4,area:32,ico:'🛌'},
  {key:'suite',name:'스위트',mult:2.3,area:56,ico:'👑'},
  {key:'villa',name:'풀빌라',mult:3.2,area:90,ico:'🏝️'}
];
var RT_MAP={};ROOM_TYPES.forEach(function(r){RT_MAP[r.key]=r;});
var FAC=[
  {key:'breakfast',name:'조식·뷔페',ico:'🍳',max:3,unitCost:300000,anc:4000,occ:0.010},
  {key:'restaurant',name:'레스토랑',ico:'🍽️',max:3,unitCost:600000,anc:9000,occ:0.010},
  {key:'rooftop',name:'루프탑 바',ico:'🍸',max:2,unitCost:550000,anc:7000,occ:0.006},
  {key:'banquet',name:'웨딩·연회장',ico:'💒',max:3,unitCost:800000,anc:8000,occ:0.006},
  {key:'spa',name:'스파·사우나',ico:'♨️',max:3,unitCost:700000,anc:8000,occ:0.020},
  {key:'pool',name:'인피니티풀',ico:'🏊',max:3,unitCost:900000,anc:3000,occ:0.020},
  {key:'waterpark',name:'워터파크',ico:'🌊',max:2,unitCost:1500000,anc:5000,occ:0.030},
  {key:'kids',name:'키즈존',ico:'🧸',max:2,unitCost:350000,anc:3000,occ:0.010}
];
var FAC_MAP={};FAC.forEach(function(f){FAC_MAP[f.key]=f;});
var STAFF=[
  {key:'front',name:'프런트',ico:'🛎️',salary:2400000,per:60},
  {key:'house',name:'하우스키핑',ico:'🧹',salary:1600000,per:30},
  {key:'fnb',name:'F&B',ico:'🍴',salary:2200000,per:80},
  {key:'concierge',name:'컨시어지',ico:'🎩',salary:3000000,per:120},
  {key:'sales',name:'세일즈',ico:'📣',salary:2800000,per:150}
];
var STAFF_MAP={};STAFF.forEach(function(s){STAFF_MAP[s.key]=s;});

                        
var STAR=[null,
  {n:1,rooms:10,fac:{},wear:100,review:1.0,area:10,suite:0,fee:0},
  {n:2,rooms:20,fac:{breakfast:1},wear:70,review:2.6,area:16,suite:0,fee:3000000},
  {n:3,rooms:50,fac:{breakfast:1,restaurant:1},wear:60,review:3.0,area:20,suite:0,fee:8000000},
  {n:4,rooms:120,fac:{breakfast:1,restaurant:1,banquet:1,pool:1,spa:1},wear:50,review:3.4,area:24,suite:5,fee:20000000},
  {n:5,rooms:220,fac:{breakfast:2,restaurant:2,banquet:2,pool:2,spa:2,rooftop:1},wear:40,review:3.8,area:28,suite:15,fee:50000000}
];
var STAR_OCC=[0,1.00,1.05,1.10,1.16,1.22];
var STAR_ADR=[0,1.00,1.10,1.25,1.45,1.70];
var PRICE=[{key:'value',name:'가성비',adr:0.86,occ:1.09},{key:'bal',name:'균형',adr:1.00,occ:1.00},{key:'prem',name:'프리미엄',adr:1.16,occ:0.90}];
var MODE=[{name:'안정',occ:1.00,va:0.05,mkt:0.95,risk:0.7,revAdj:0.00},{name:'공격',occ:1.04,va:0.14,mkt:1.15,risk:1.5,revAdj:-0.04}];
var CH_PRESETS={
  ota:{label:'OTA 중심',ota:60,direct:25,mice:15},
  bal:{label:'균형',ota:45,direct:35,mice:20},
  direct:{label:'직판 중심',ota:25,direct:60,mice:15},
  mice:{label:'MICE 중심',ota:30,direct:30,mice:40}
};
var SEASON_OCC=[0,0.82,0.80,0.86,0.93,1.10,1.00,1.22,1.26,0.94,1.12,0.86,1.04];
var SEASON_ADR=[0,0.92,0.90,0.93,0.97,1.06,1.02,1.14,1.16,0.97,1.08,0.92,1.03];
var SEASON_KEYS={1:'비수기',2:'비수기',3:'비수기',4:'준성수기',5:'성수기',6:'준성수기',7:'성수기',8:'성수기',9:'준성수기',10:'성수기',11:'비수기',12:'준성수기'};

function isH(bt){return !!(bt&&bt.id&&TPL[bt.id]);}
function legacyCogsOf(bt){try{var cm=(L().BIZ_COST_MODEL||{});var m=cm[bt.id]||cm[bt.cat]||{};return nz(m.cogs,0);}catch(e){return 0;}}
function cogsRateOf(bt,H){var t=TPL[bt.id];var tier=H?clamp(H.tier|0,0,2):1;var a=t.cogsRate;var v=(a&&typeof a==='object')?a[tier]:a;if(typeof v==='number'&&v>=0)return v;return Math.max(0,legacyCogsOf(bt)-0.15);}
function btOf(b){if(!b)return null;var l=L();return (l.BIZ_MAP&&l.BIZ_MAP[b.typeId])||null;}

                                                                              
function mixAdrOf(H){var a=0;ROOM_TYPES.forEach(function(r){a+=((H.mix[r.key]||0)/100)*r.mult;});return a;}
function avgAreaOf(H){var a=0;ROOM_TYPES.forEach(function(r){a+=((H.mix[r.key]||0)/100)*r.area;});return a;}
function facLevels(H){var n=0;FAC.forEach(function(f){n+=(H.fac[f.key]||0);});return n;}
function staffNeedFor(rooms,star,fac){
  var fnbOn=((fac.breakfast||0)+(fac.restaurant||0)+(fac.rooftop||0)+(fac.banquet||0))>0;
  return {
    front:Math.max(1,Math.ceil(rooms/60)),
    house:Math.max(1,Math.ceil(rooms/30)),
    fnb:fnbOn?Math.max(1,Math.ceil(rooms/80)):0,
    concierge:star>=3?Math.max(1,Math.ceil(rooms/120)):0,
    sales:rooms>=150?Math.max(1,Math.ceil(rooms/150)):0
  };
}
function staffQuality(H){
  var need=staffNeedFor(H.rooms,H.star||1,H.fac);
  var w={front:0.30,house:0.30,fnb:0.20,concierge:0.20};
  var sum=0,ws=0;
  ['front','house','fnb','concierge'].forEach(function(k){
    if(need[k]>0){sum+=Math.min(1.15,(H.staff[k]||0)/need[k])*w[k];ws+=w[k];}
  });
  return ws>0?r2(sum/ws):1;
}
function staffCostBase(H){var c=0;STAFF.forEach(function(s){c+=(H.staff[s.key]||0)*s.salary;});return c;}
function sizeOf(cls,rooms){
  if(cls==='resort'){
    if(rooms<=60)return{key:'small',label:'소형 리조트',name:'펜션·풀빌라·부티크'};
    if(rooms<=180)return{key:'mid',label:'중형 리조트',name:'콘도·온천·스키·해변'};
    return{key:'large',label:'대형 리조트',name:'복합·메가 테마 리조트'};
  }
  if(rooms<=60)return{key:'small',label:'소형',name:'20~60실'};
  if(rooms<=180)return{key:'mid',label:'중형',name:'60~180실'};
  return{key:'large',label:'대형·특급',name:'180~500실+'};
}
function stageOf(id,H){
  var t=TPL[id];var rooms=H?H.rooms:t.rooms[clamp((H&&H.tier)||1,0,2)];
  return sizeOf(t.cls,rooms);
}

                                                                
function synergyOf(s,id,H,cls){
  var out={golf:false,_rw_q_0:false,airline:0,dutyfree:false,travel:false,occ:0,adr:0,anc:0,flat:0,names:[]};
  try{
    var p=s&&s.player;if(!p)return out;
    var list=(p.businesses||[]).filter(function(x){return x&&!x.seized&&!x.voluntaryClosed&&!x.auctionSold;});
    var has=function(t){for(var i=0;i<list.length;i++){if(list[i].typeId===t)return true;}return false;};
    out.golf=has('golf_course');
    
    out.dutyfree=has('dutyfree_shop');
    out.travel=has('travelagency');
    out.airline=has('airline_mega')?3:(has('airline_fsc')?2:(has('airline_lcc')?1:0));
    if(H&&H.pkg===false)return out;
    if(out.golf){out.occ+=(cls==='resort'?0.05:0.04);out.adr+=0.03;out.names.push('골프장');}
    if(out._rw_q_0){out.anc+=0.15;out.adr+=0.04;out.occ+=0.02;}
    if(out.airline===1){out.occ+=0.03;out.adr+=0.01;out.names.push('항공(LCC)');}
    else if(out.airline===2){out.occ+=0.045;out.adr+=0.02;out.names.push('항공(FSC)');}
    else if(out.airline===3){out.occ+=0.06;out.adr+=0.03;out.names.push('항공(메가)');}
    if(out.dutyfree){out.anc+=0.06;out.adr+=0.02;out.names.push('면세점');}
    if(out.travel){out.occ+=0.04;out.flat=0.15;out.names.push('여행사');}
    out.occ=Math.min(0.15,out.occ);out.adr=Math.min(0.12,out.adr);out.anc=Math.min(0.30,out.anc);
  }catch(e){}
  return out;
}

                                                                     
function ensure(s,b,bt){
  if(!b)return null;
  bt=bt||btOf(b);if(!isH(bt))return null;
  var t=TPL[bt.id],tier=clamp(b.tier==null?1:(b.tier|0),0,2);
  var H=b.hotelB144;
  if(H&&H.v===144){var _oldTier189=clamp(H.tier==null?tier:(H.tier|0),0,2);                                                                                            if(tier>_oldTier189){var _addR189=Math.max(0,(t.rooms[tier]||0)-(t.rooms[_oldTier189]||0));var _newR189=Math.max(t.rooms[tier]||0,(+H.rooms||0)+_addR189);if(t.maxRooms&&_newR189>t.maxRooms)_newR189=Math.max(+H.rooms||0,t.maxRooms);H.rooms=_newR189;}H.tier=tier;if(!H.mix)H.mix=Object.assign({},t.mix);if(!H.fac)H.fac=Object.assign({},t.fac);if(!H.channel)H.channel={ota:45,direct:35,mice:20};if(!H.staff)H.staff={front:0,house:0,fnb:0,concierge:0,sales:0};if(!Array.isArray(H.hist))H.hist=[];if(!H.cum)H.cum={rev:0,nights:0};if(typeof H.pkg!=='boolean')H.pkg=true;                                                                     if(tier>_oldTier189&&H.staff){var _need189=staffNeedFor(H.rooms,H.star||1,H.fac||{});Object.keys(_need189).forEach(function(k){if((H.staff[k]||0)<_need189[k])H.staff[k]=_need189[k];});}return H;}
  var rooms=t.rooms[tier];
  var fac=Object.assign({},t.fac);
  var need=staffNeedFor(rooms,1,fac);
  H={v:144,id:bt.id,cls:t.cls,tier:tier,rooms:rooms,mix:Object.assign({},t.mix),fac:fac,
    star:1,starWarn:null,starFail:0,
    channel:{ota:45,direct:35,mice:20},price:1,mode:0,
    staff:{front:need.front,house:need.house,fnb:need.fnb,concierge:0,sales:need.sales},
    wear:18,review:3.6,reviewN:0,pkg:true,
    lastKey:'',lastSettleAt:0,lastInspectAt:(s&&s.clock)||0,inspectDue:((s&&s.clock)||0)+180*DAY,
    lastRenoAt:0,renoCount:0,inspOverdue:false,
    occ:t.oc,adr:0,revpar:0,trevpar:0,roomRev:0,ancRev:0,lastGross:0,lastCostRate:0,
    hist:[],cum:{rev:0,nights:0},openAt:(s&&s.clock)||0};
  b.hotelB144=H;
  return H;
}

                                                                       
function preview(s,b,bt){
  bt=bt||btOf(b);if(!isH(bt))return null;
  var H=ensure(s,b,bt);if(!H)return null;
  var t=TPL[bt.id];
  var d=dtOf(s.clock),m=clamp(d.m||1,1,12),y=d.y||2000;
  var dim=dimOf(y,m),wk=weekendNights(y,m),wkShare=dim?wk/dim:(2/7);
  var seasonO=SEASON_OCC[m],seasonA=SEASON_ADR[m];
  var syn=synergyOf(s,bt.id,H,t.cls);
  var pr=PRICE[clamp(H.price|0,0,2)]||PRICE[1];
  var md=MODE[clamp(H.mode|0,0,1)]||MODE[0];
  var st=clamp(H.star|0,1,5);
  var starO=STAR_OCC[st],starA=STAR_ADR[st];
  var mixAdr=mixAdrOf(H)/(t.mixRef||mixAdrOf({mix:t.mix}));
  var mixOcc=clamp(1-(mixAdr-1)*0.14,0.75,1.12);
  var w=clamp(nz(H.wear,0),0,100);
  var wearO=1-w*0.0020,wearA=1-w*0.0010;
  var rv=clamp(nz(H.review,3.5),1,5);
  var revO=1+(rv-3.5)*0.07,revA=1+(rv-3.5)*0.03;
  var sq=staffQuality(H);
  var staffO=0.86+0.14*sq;
  var facOcc=1,ancPer=nz(t.baseAnc,0);
  FAC.forEach(function(f){var lv=H.fac[f.key]||0;if(lv>0){ancPer+=lv*f.anc;facOcc+=lv*f.occ;}});
  facOcc=clamp(facOcc,0.8,1.5);
  var ch=H.channel||{};var ota=(ch.ota||0)/100,dir=(ch.direct||0)/100,mice=(ch.mice||0)/100;
  var salesLv=Math.min(4,H.staff.sales||0);
  var chOcc=1+0.30*(ota-0.45)+0.10*(dir-0.35)*salesLv+0.08*(mice-0.20)*(1+0.4*salesLv);
  var flat=Math.min(0.6,0.25*mice+syn.flat);
  var seasonOccEff=1+(seasonO-1)*(1-flat);
  var seasonAdrEff=1+(seasonA-1)*(1-flat);
  var prOcc=pr.occ*(1+(1-seasonOccEff)*1.6*(1-pr.adr));
  var occ=t.oc*seasonOccEff*prOcc*md.occ*starO*mixOcc*wearO*revO*staffO*facOcc*chOcc*(1+syn.occ)*(1+0.10*wkShare);
  occ=clamp(occ,0.06,0.985);
  var adr=t.adr[clamp(H.tier|0,0,2)]*seasonAdrEff*pr.adr*starA*mixAdr*revA*wearA*(1+0.20*wkShare)*(1-0.10*mice)*(1+syn.adr);
  adr=Math.max(10000,adr);
  adr=priceOf(s,adr);                                                     
  var revpar=occ*adr;
  var roomRev=revpar*H.rooms*dim;
  var ancRev=priceOf(s,ancPer*(1+syn.anc)*H.rooms*dim);                             
  var gross=roomRev+ancRev;
  var commission=roomRev*ota*OTA_COMM;
  var marketing=roomRev*dir*MKT_RATE*md.mkt;
  var wIdx=1;try{wIdx=(sim.wageIndexOf?sim.wageIndexOf(s):1)||1;}catch(e1){}
  var staffCost=staffCostBase(H)*wIdx;
  var hotelCost=commission+marketing+staffCost;
  var boost=1;
  try{var p=s.player||{};
    var mediaN=(p.businesses||[]).filter(function(x){return x&&!x.seized&&sim.bizKind(x.typeId)==='media';}).length;
    if(mediaN>0)boost*=1+0.10+0.05*Math.min(1,mediaN-1);
    if(p.mediaBoost&&p.mediaBoost.until>s.clock)boost*=(p.mediaBoost.mult||1.15);
    if(b.boostUntil&&b.boostUntil>s.clock)boost*=(b.boostMult||1.5);
  }catch(e2){}
  if(boost!==1){gross*=boost;roomRev*=boost;ancRev*=boost;commission*=boost;marketing*=boost;}
  return {month:m,year:y,dim:dim,weekendNights:wk,wkShare:wkShare,seasonKey:SEASON_KEYS[m],seasonOcc:seasonO,seasonAdr:seasonA,
    star:st,starOcc:starO,starAdr:starA,mixAdr:mixAdr,mixOcc:mixOcc,prOcc:prOcc,priceKey:pr.key,modeKey:md.name,staffQuality:sq,staffO:staffO,
    facOcc:facOcc,ancPer:ancPer,chOcc:chOcc,wear:w,review:rv,wearO:wearO,revO:revO,revA:revA,seasonOccEff:seasonOccEff,seasonAdrEff:seasonAdrEff,
    flat:flat,syn:syn,boost:boost,variance:md.va,varianceRisk:md.risk,
    occ:occ,adr:adr,revpar:revpar,trevpar:revpar+(H.rooms*dim>0?ancRev/(H.rooms*dim):0),
    roomRev:roomRev,ancRev:ancRev,gross:gross,commission:commission,marketing:marketing,staffCost:staffCost,hotelCost:hotelCost,
    costRate:gross>0?hotelCost/gross:0,cogsRate:cogsRateOf(bt,H),legacyCogs:legacyCogsOf(bt),rooms:H.rooms};
}

                                                                       
function monthRev(s,b,bt,ops,sum){
  var pv=preview(s,b,bt);if(!pv)return null;
  var H=b.hotelB144;
  var hidden=!!(ops&&(ops.hiddenUntil||0)>s.clock);
  var n=1+(Math.random()-0.5)*2*pv.variance;
  var rev=Math.max(0,Math.round(pv.gross*n));
  H._costRate=hidden?0:(pv.gross>0?(pv.hotelCost/pv.gross+pv.cogsRate-pv.legacyCogs):0);
  monthlyAfter(s,b,bt,H,pv,rev);
  return rev;
}
                                                                             
function addCost(s,b,bt,rev){
  var H=b&&b.hotelB144;if(!H)return 0;
  var rate=H._costRate;if(typeof rate!=='number'||!isFinite(rate))return 0;
  return Math.round((+rev||0)*rate);
}

function reviewTarget(H,bt){
  var sq=staffQuality(H);
  var facQ=Math.min(1,facLevels(H)/8);
  var prAdj=[0.10,0,-0.12][clamp(H.price|0,0,2)]||0;
  var md=MODE[clamp(H.mode|0,0,1)]||MODE[0];
  var star=clamp(H.star|0,1,5);
  var t=1.9+star*0.30+sq*0.85+facQ*0.55+(1-clamp(H.wear,0,100)/100)*0.50+prAdj+md.revAdj+(H.inspOverdue?-0.30:0);
  return clamp(t,1,5);
}

function monthlyAfter(s,b,bt,H,pv,rev){
  var d=dtOf(s.clock);var key=(d.y||0)*100+(d.m||1);
  if(H._lastKey===key)return;
  H._lastKey=key;
  H.lastSettleAt=s.clock;
  H.occ=r2(pv.occ);H.adr=Math.round(pv.adr);H.revpar=Math.round(pv.revpar);H.trevpar=Math.round(pv.trevpar);
  H.roomRev=Math.round(pv.roomRev);H.ancRev=Math.round(pv.ancRev);H.lastGross=Math.round(pv.gross);
  H.lastComm=Math.round(pv.commission);H.lastMkt=Math.round(pv.marketing);H.lastStaff=Math.round(pv.staffCost);
  H.lastCostRate=r1(pv.costRate*10000)/10000;
  H.hist.push({k:key,occ:r2(pv.occ),adr:Math.round(pv.adr),revpar:Math.round(pv.revpar)});
  if(H.hist.length>12)H.hist.shift();
  H.cum.rev=Math.round((H.cum.rev||0)+pv.gross);
  H.cum.nights=Math.round((H.cum.nights||0)+H.rooms*pv.dim*pv.occ);
                          
  H.wear=clamp(nz(H.wear,0)+0.55+pv.occ*0.55+(clamp(H.star|0,1,5)>=4?0.10:0),0,100);
                         
  var tgt=reviewTarget(H,bt);
  H.review=clamp(r2((nz(H.review,3.6))+(tgt-nz(H.review,3.6))*0.30+(Math.random()-0.5)*0.04),1,5);
  H.reviewN=(H.reviewN||0)+Math.max(1,Math.round(H.rooms*pv.dim*pv.occ*0.02));
                   
  var star=clamp(H.star|0,1,5);
  if(star>1){
    var chk=starCheck(s,b,bt,H,star);
    if(!chk.ok){
      H.starFail=(H.starFail||0)+1;
      if(!H.starWarn){H.starWarn={since:key,left:3-H.starFail,reason:chk.missing.join(', ')};feed(s,'⚠ '+b.name+' ★'+star+'성급 유지 요건 미달 ('+chk.missing.slice(0,2).join(', ')+') — 3개월 지속 시 강등 경고','warn');}
      else H.starWarn.left=Math.max(0,3-H.starFail);
      if(H.starFail>=3){H.star=star-1;H.starFail=0;H.starWarn=null;feed(s,'▼ '+b.name+' 성급 강등 ★'+star+' → ★'+(star-1)+' (유지 요건 3개월 미달)','bad');}
    }else{H.starFail=0;H.starWarn=null;}
  }
                  
  H.inspOverdue=!!(H.inspectDue&&s.clock>H.inspectDue);
  var md=MODE[clamp(H.mode|0,0,1)]||MODE[0];
  var risk=clamp((0.03+H.wear*0.0006+(H.inspOverdue?0.20:0))*md.risk,0,0.6);
  if(Math.random()<risk){
    var fine=priceOf(s,1000000+H.rooms*20000);                               
    var p=s.player;
    if(p){p.cash-=fine;p.lifetime&&(p.lifetime.spent=(p.lifetime.spent||0)+fine);}
    H.cum.fines=(H.cum.fines||0)+fine;
    led(s,b.name+' 위생·소방 정기점검 지적 — 과태료',-fine,[{k:'사업',t:b.name+' 위생·소방 점검 지적 과태료 (지자체·소방서, −)',a:-fine}]);
    H.review=clamp(r2(H.review-0.15),1,5);
    feed(s,'🚨 '+b.name+' 위생·소방 점검 지적 — 과태료 '+sim.fmtWonX(fine)+' · 평점 하락'+(H.inspOverdue?' (정기점검 기한 초과)':''),'warn');
  }
}

                                                                              
function starCheck(s,b,bt,H,N){
  N=clamp(N|0,1,5);var req=STAR[N];var items=[];var area=avgAreaOf(H);var suite=(H.mix.suite||0)+(H.mix.villa||0);
  items.push({key:'rooms',label:'객실 수',cur:H.rooms,need:req.rooms,unit:'실',met:H.rooms>=req.rooms});
  items.push({key:'area',label:'평균 객실 면적',cur:Math.round(area),need:req.area,unit:'㎡',met:area>=req.area});
  if(req.suite>0)items.push({key:'suite',label:'스위트·풀빌라 비중',cur:suite,need:req.suite,unit:'%',met:suite>=req.suite});
  Object.keys(req.fac||{}).forEach(function(k){var f=FAC_MAP[k];if(!f)return;items.push({key:'fac_'+k,label:f.name+' '+req.fac[k]+'단계',cur:H.fac[k]||0,need:req.fac[k],unit:'단계',met:(H.fac[k]||0)>=req.fac[k]});});
  var need=staffNeedFor(H.rooms,N,H.fac);
  ['front','house','fnb','concierge'].forEach(function(k){
    if(need[k]>0&&!(k==='concierge'&&N<3))items.push({key:'staff_'+k,label:STAFF_MAP[k].name+' 인력',cur:H.staff[k]||0,need:need[k],unit:'명',met:(H.staff[k]||0)>=need[k]});
  });
  items.push({key:'wear',label:'노후도',cur:Math.round(H.wear),need:req.wear,unit:'% 이하',inv:true,met:H.wear<=req.wear});
  items.push({key:'review',label:'투숙객 평점',cur:r2(H.review),need:req.review,unit:'점 이상',met:H.review>=req.review});
  var missing=items.filter(function(it){return !it.met;}).map(function(it){return it.label+' '+it.cur+(it.inv?'/'+it.need:'→'+it.need);});
  return {star:N,ok:missing.length===0,items:items,missing:missing};
}

                                                                 
function bizOf(s,uid){var p=s&&s.player;if(!p)return null;for(var i=0;i<(p.businesses||[]).length;i++){var b=p.businesses[i];if(b&&b.uid===uid){if(b.seized||b.voluntaryClosed)return null;                                            return b;}}return null;}
function HOf(s,uid){var b=bizOf(s,uid);if(!b)return null;var bt=btOf(b);var H=ensure(s,b,bt);if(!H)return null;return {b:b,bt:bt,H:H};}
function pay(s,p,cost,label,detail){p.cash-=cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;led(s,label,-cost,[{k:'사업',t:detail,a:-cost}]);}

function audit(s,uid){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var b=o.b,bt=o.bt,H=o.H,p=s.player;
  if(H.star>=5)return fail('이미 ★5 최고 성급입니다');
  var N=H.star+1;var chk=starCheck(s,b,bt,H,N);
  if(!chk.ok)return {ok:false,msg:'★'+N+' 심사 요건 미달 ('+chk.missing.length+'건): '+chk.missing.slice(0,2).join(', '),missing:chk.missing};
  var fee=priceOf(s,STAR[N].fee||0);                            
  if(p.cash<fee)return fail('심사 수수료 부족 ('+fee.toLocaleString()+'원)');
  if(fee>0)pay(s,p,fee,b.name+' ★'+N+'성급 심사 수수료',b.name+' 성급 심사 수수료 (한국호텔업협회·심사기관, −)');
  H.star=N;H.starFail=0;H.starWarn=null;
  feed(s,'★ '+b.name+' ★'+N+'성급 승급 심사 통과! (객실 '+H.rooms+'실 · 평점 '+r2(H.review)+')','good');
  return ok({star:N,msg:'★'+N+'성급 승급 완료'});
}
function facUp(s,uid,key){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var b=o.b,H=o.H,p=s.player;
  var f=FAC_MAP[key];if(!f)return fail('없는 부대시설');
  var lv=H.fac[key]||0;if(lv>=f.max)return fail(f.name+' 최고 단계입니다');
  var cost=priceOf(s,f.unitCost*H.rooms*(lv+1));                                 
  if(p.cash<cost)return fail('자금 부족 ('+sim.fmtWonX(cost)+')');
  pay(s,p,cost,b.name+' '+f.name+' '+(lv+1)+'단계 증설',b.name+' '+f.name+' '+(lv+1)+'단계 CAPEX (설비·인테리어·인허가, −)');
  H.fac[key]=lv+1;
  feed(s,'🏗 '+b.name+' '+f.name+' '+(lv+1)+'단계 준공 — TRevPAR 상승','good');
  return ok({fac:key,level:lv+1,cost:cost,msg:f.name+' '+(lv+1)+'단계 완료'});
}
function expand(s,uid,n){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var b=o.b,bt=o.bt,H=o.H,p=s.player;
  var t=TPL[bt.id];var stp=t.step||10;n=clamp(Math.round((+n||stp)/stp)*stp,stp,stp*10);
  if(H.rooms+n>t.maxRooms)return fail('최대 객실 수('+t.maxRooms+'실) 초과');
  var cost=priceOf(s,t.expand*n);                                 
  if(p.cash<cost)return fail('자금 부족 ('+sim.fmtWonX(cost)+')');
  pay(s,p,cost,b.name+' 객실 '+n+'실 증설',b.name+' 객실 '+n+'실 증설 공사 (건설사·설비, −)');
  H.rooms+=n;
  var sz=sizeOf(t.cls,H.rooms);
  feed(s,'🛏 '+b.name+' 객실 '+n+'실 증설 완료 — 총 '+H.rooms+'실 ('+sz.label+')','good');
  return ok({rooms:H.rooms,cost:cost,msg:'객실 '+n+'실 증설 → '+H.rooms+'실'});
}
function setMix(s,uid,key,step){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var H=o.H;
  if(!RT_MAP[key])return fail('없는 객실 유형');
  step=clamp(Math.round(+step||5),1,20);
  if((H.mix[key]||0)+step>100)return fail('비중 한도');
  var from=null,mx=-1;
  ROOM_TYPES.forEach(function(r){if(r.key!==key&&(H.mix[r.key]||0)>mx){mx=H.mix[r.key]||0;from=r.key;}});
  if(!from||mx<step)return fail('다른 객실 유형의 비중이 부족합니다');
  H.mix[from]-=step;H.mix[key]=(H.mix[key]||0)+step;
  return ok({mix:H.mix,msg:RT_MAP[key].name+' 비중 +'+step+'%p ('+RT_MAP[from].name+' −'+step+'%p)'});
}
function setChannel(s,uid,preset){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var H=o.H;
  var c=CH_PRESETS[preset];if(!c)return fail('없는 채널 전략');
  H.channel={ota:c.ota,direct:c.direct,mice:c.mice};
  return ok({channel:H.channel,msg:'판매 채널 → '+c.label+' (OTA '+c.ota+' / 직판 '+c.direct+' / MICE '+c.mice+')'});
}
function setPrice(s,uid,lv){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var H=o.H;
  lv=clamp(Math.round(+lv||0),0,2);H.price=lv;
  return ok({price:lv,msg:'다이내믹 프라이싱 → '+PRICE[lv].name});
}
function setMode(s,uid,m){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var H=o.H;
  H.mode=clamp(Math.round(+m||0),0,1);
  return ok({mode:H.mode,msg:'운영 모드 → '+MODE[H.mode].name});
}
function setStaff(s,uid,role,delta){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var H=o.H;
  if(!STAFF_MAP[role])return fail('없는 인력 슬롯');
  var cur=H.staff[role]||0;var nx=clamp(cur+Math.round(+delta||0),0,MAXLV);
  if(nx===cur)return fail(delta>0?'최대 인원입니다':'최소 인원입니다');
  H.staff[role]=nx;
  return ok({staff:H.staff,msg:STAFF_MAP[role].name+' '+(delta>0?'채용':'감원')+' → '+nx+'명'});
}
function renovate(s,uid){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var b=o.b,bt=o.bt,H=o.H,p=s.player;
  if(H.wear<12)return fail('노후도 '+Math.round(H.wear)+'% — 리모델링이 필요하지 않습니다');
  var cost=priceOf(s,TPL[bt.id].reno*H.rooms*(0.5+H.wear/100));                                
  if(p.cash<cost)return fail('자금 부족 ('+sim.fmtWonX(cost)+')');
  pay(s,p,cost,b.name+' 리모델링',b.name+' 객실·공용부 리모델링 (시공사, −)');
  H.wear=Math.max(0,H.wear-RENO_REFUND);H.lastRenoAt=s.clock;H.renoCount=(H.renoCount||0)+1;
  H.review=clamp(r2(H.review+0.1),1,5);
  feed(s,'🔧 '+b.name+' 리모델링 완료 — 노후도 '+Math.round(H.wear)+'% · 평점 상승','good');
  return ok({wear:H.wear,cost:cost,msg:'리모델링 완료 — 노후도 '+Math.round(H.wear)+'%'});
}
function doInspect(s,uid){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var b=o.b,H=o.H,p=s.player;
  if(!H.inspOverdue&&H.inspectDue-s.clock>150*DAY)return fail('정기점검 기한이 아직 남았습니다');
  var fee=priceOf(s,1000000+H.rooms*20000);                              
  if(p.cash<fee)return fail('자금 부족 ('+sim.fmtWonX(fee)+')');
  pay(s,p,fee,b.name+' 위생·소방 정기점검',b.name+' 정기점검 수수료 (점검기관, −)');
  H.lastInspectAt=s.clock;H.inspectDue=s.clock+180*DAY;H.inspOverdue=false;
  H.review=clamp(r2(H.review+0.05),1,5);
  feed(s,'🧯 '+b.name+' 위생·소방 정기점검 통과 — 다음 점검 D-180','good');
  return ok({inspectDue:H.inspectDue,msg:'정기점검 완료'});
}
function togglePkg(s,uid){
  var o=HOf(s,uid);if(!o)return fail('숙박 사업체가 아닙니다');var H=o.H;
  H.pkg=!H.pkg;
  return ok({pkg:H.pkg,msg:H.pkg?'패키지 연동 ON':'패키지 연동 OFF'});
}

                                                                            
function summary(s,b,bt){
  bt=bt||btOf(b);if(!isH(bt))return null;
  var H=ensure(s,b,bt);if(!H)return null;
  var pv=preview(s,b,bt);
  var need=staffNeedFor(H.rooms,H.star||1,H.fac);
  var next=H.star<5?starCheck(s,b,bt,H,(H.star||1)+1):null;
  return {id:bt.id,cls:H.cls,tier:H.tier,rooms:H.rooms,size:sizeOf(H.cls,H.rooms),star:H.star,review:r2(H.review),reviewN:H.reviewN,wear:Math.round(H.wear),
    occ:r2(pv.occ),adr:Math.round(pv.adr),revpar:Math.round(pv.revpar),trevpar:Math.round(pv.trevpar),rev:pv.gross,roomRev:pv.roomRev,ancRev:pv.ancRev,
    commission:pv.commission,marketing:pv.marketing,staffCost:pv.staffCost,hotelCost:pv.hotelCost,seasonKey:pv.seasonKey,weekendNights:pv.weekendNights,
    syn:pv.syn,price:H.price,mode:H.mode,channel:H.channel,fac:H.fac,staff:H.staff,need:need,pkg:H.pkg,starWarn:H.starWarn,inspOverdue:H.inspOverdue,
    inspectDue:H.inspectDue,next:next,hist:H.hist,mix:H.mix,avgArea:Math.round(avgAreaOf(H)),mixAdr:mixAdrOf(H),facLevels:facLevels(H),pv:pv};
}

                                                                                  
var API={
  v:VERSION,OTA_COMM:OTA_COMM,MKT_RATE:MKT_RATE,TPL:TPL,ROOM_TYPES:ROOM_TYPES,FAC:FAC,STAFF:STAFF,STAR:STAR,PRICE:PRICE,MODE:MODE,CH_PRESETS:CH_PRESETS,
  SEASON_OCC:SEASON_OCC,SEASON_ADR:SEASON_ADR,STAR_OCC:STAR_OCC,STAR_ADR:STAR_ADR,
  isH:isH,ensure:ensure,preview:preview,summary:summary,starCheck:starCheck,sizeOf:sizeOf,staffNeedFor:staffNeedFor,
  synergyOf:synergyOf,mixAdrOf:mixAdrOf,avgAreaOf:avgAreaOf,staffQuality:staffQuality,staffCostBase:staffCostBase,
  monthRev:monthRev,addCost:addCost,
  audit:function(uid){return audit(sim.state,uid);},
  facUp:function(uid,key){return facUp(sim.state,uid,key);},
  expand:function(uid,n){return expand(sim.state,uid,n);},
  setMix:function(uid,key,step){return setMix(sim.state,uid,key,step);},
  setChannel:function(uid,preset){return setChannel(sim.state,uid,preset);},
  setPrice:function(uid,lv){return setPrice(sim.state,uid,lv);},
  setMode:function(uid,m){return setMode(sim.state,uid,m);},
  setStaff:function(uid,role,delta){return setStaff(sim.state,uid,role,delta);},
  renovate:function(uid){return renovate(sim.state,uid);},
  inspect:function(uid){return doInspect(sim.state,uid);},
  togglePkg:function(uid){return togglePkg(sim.state,uid);}
};
                                          
Object.keys(TPL).forEach(function(id){var t=TPL[id];var a=0;ROOM_TYPES.forEach(function(r){a+=((t.mix[r.key]||0)/100)*r.mult;});t.mixRef=a;});
sim.hotelB144=API;root.RW_HOTEL_B144=API;
                                              
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('hotelB144',60,function(s,d){
  var p=s&&s.player;if(!p||!Array.isArray(p.businesses))return;var l=L();
  for(var i=0;i<p.businesses.length;i++){var b=p.businesses[i];if(!b)continue;if(b.seized||b.voluntaryClosed)continue;                                      var bt=l.BIZ_MAP&&l.BIZ_MAP[b.typeId];if(isH(bt))ensure(s,b,bt);}
});}catch(eReg){}
})(typeof window!=='undefined'?window:globalThis);
                                                                        
(function(root){'use strict';var sim=root.RW_SIM;if(!sim)return;if(root.RW_B148_UI&&root.RW_B148_UI.v===148)return;root.RW_B148_UI={v:148,wired:false};
function b148fmt(v){v=Math.round(+v||0);try{if(typeof root.fmtWon==='function')return root.fmtWon(v);}catch(e0){}try{var a=Math.abs(v);if(a<1e4)return a.toLocaleString('ko-KR')+'원';if(a<1e8){var m=a/1e4;return (m>=100?Math.round(m):Math.round(m*10)/10).toLocaleString('ko-KR')+'만원';}if(a<1e12){var e=a/1e8;return (e>=100?Math.round(e):Math.round(e*10)/10).toLocaleString('ko-KR')+'억원';}return (Math.round(a/1e11)/10).toLocaleString('ko-KR')+'조원';}catch(e1){}try{var I=sim._int||{};if(typeof I.fmtWonX==='function')return I.fmtWonX(v);}catch(e2){}return Math.round(v/1e8).toLocaleString('ko-KR')+'억원';}
function b148Biz(s,uid){try{var bs=(s&&s.player&&s.player.businesses)||[];for(var i=0;i<bs.length;i++){if(bs[i]&&String(bs[i].uid)===String(uid))return bs[i];}}catch(e){}return null;}
function b148Line(s,uid){try{var b=b148Biz(s,uid);if(!b)return null;var ops=b.ops||{};if(ops.kind!=='finance_bank')return null;var f=ops.finOps117;if(!f||typeof f!=='object')return null;var ext=Math.max(0,+f.extDep||0);var dep=Math.max(0,+f.dep||0);var tot=dep+ext;try{if(sim.finOps117&&sim.finOps117.info){var L=(sim._int&&sim._int.L)||root.RW_LIFE||{};var bt=(L.BIZ_MAP||{})[b.typeId];var inf=bt?sim.finOps117.info(s,b,bt):null;if(inf&&inf.ok&&inf.out&&isFinite(inf.out.dep)){tot=Math.max(0,+inf.out.dep);if(isFinite(inf.out.extDep))ext=Math.max(0,+inf.out.extDep);}}}catch(eI){}var avg=Math.max(0,+f.extUsed||0);var sig=Math.round(tot)+'|'+Math.round(ext)+'|'+Math.round(avg);var sub='내 계좌 유입 '+b148fmt(ext)+' 포함';if(f.extCappedB163||(+f.extDep||0)>Math.max(0,+f.eq||0)*28){sub='내 계좌 유입 상한 반영 '+b148fmt(ext)+' (계좌 잔액 '+b148fmt(Math.max(0,+f.extDep||0))+' — ⚠ 비정상 대형 예치)';}if(avg>0&&Math.abs(avg-ext)>Math.max(1000000,ext*0.02))sub+=' · 정산 평잔 '+b148fmt(avg);return {sig:sig,html:'<div class="b148-ext" data-b148="1" data-sig="'+sig+'" style="background:var(--fill);border-radius:12px;padding:8px 10px;margin:0 0 8px;min-width:0;font-size:11.5px;line-height:1.5;color:var(--text);overflow-wrap:anywhere"><span style="font-weight:800">총 수신 '+b148fmt(tot)+'</span> <span style="color:var(--quiet)">('+sub+')</span></div>'};}catch(e){return null;}}
function b148Scan(){try{if(typeof document==='undefined'||!document.querySelectorAll)return;var s=sim.state;if(!s||!s.player)return;var hubs=document.querySelectorAll('#screen .b117[id^="b117-hub-"]');if(!hubs.length)return;try{if(sim.bizFin125Sync)sim.bizFin125Sync(s);}catch(eS){}var pre='b117-hub-';for(var i=0;i<hubs.length;i++){var hub=hubs[i];var uid=String(hub.id||'').slice(pre.length);var ln=b148Line(s,uid);if(!ln)continue;var cur=null,k,kids=hub.children;for(k=0;k<kids.length;k++){if(kids[k]&&kids[k].className==='b148-ext'){cur=kids[k];break;}}if(cur){if(cur.getAttribute('data-sig')===ln.sig)continue;cur.parentNode.removeChild(cur);}var top=null;for(k=0;k<hub.children.length;k++){var ch=hub.children[k];if(ch&&ch.className&&String(ch.className).indexOf('b117-top')>=0){top=ch;break;}}var tpl=document.createElement('div');tpl.innerHTML=ln.html;var node=tpl.firstChild;if(!node)continue;if(top&&top.parentNode===hub){if(top.nextSibling)hub.insertBefore(node,top.nextSibling);else hub.appendChild(node);}else hub.insertBefore(node,hub.firstChild);}}catch(e){}}
function b148Hook(){try{if(typeof MutationObserver==='undefined'||typeof document==='undefined')return;var target=document.getElementById('screen')||document.body;if(!target)return;if(root.RW_B148_UI.obsNode===target)return;var pend=false;var obs=new MutationObserver(function(){if(root.__RW_UX_SYNC_B312)return;if(pend)return;pend=true;try{var run=function(){pend=false;b148Scan();};if(typeof requestAnimationFrame==='function')requestAnimationFrame(run);else setTimeout(run,0);}catch(e){pend=false;}});obs.observe(target,{childList:true,subtree:true});root.RW_B148_UI.obsNode=target;root.RW_B148_UI.wired=true;b148Scan();}catch(e){}}
function b148WrapFinAct(obj){try{if(!obj||typeof obj.finAct!=='function'||obj.finAct.__b148w)return;var o=obj.finAct;var w=function(){var r=o.apply(this,arguments);try{if(sim.state&&sim.bizFin125Sync)sim.bizFin125Sync(sim.state);}catch(eW){}return r;};w.__b148w=true;obj.finAct=w;}catch(e){}}
try{b148WrapFinAct(sim.actions);b148WrapFinAct(sim);}catch(e){}
try{if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',b148Hook);else b148Hook();}}catch(e){}
try{if(typeof MutationObserver!=='undefined'&&!root.RW_B148_UI.wired){var n148=0;var iv148=setInterval(function(){b148Hook();if(root.RW_B148_UI.wired||++n148>40)clearInterval(iv148);},250);}}catch(e){}
root.RW_B148_UI.scan=b148Scan;root.RW_B148_UI.line=b148Line;root.RW_B148_UI.fmt=b148fmt;
})(typeof window!=='undefined'?window:globalThis);
                            

                                                                                 
(function(root){
'use strict';
var sim=root.RW_SIM; if(!sim) return;
if(sim.fleetB151 && sim.fleetB151.v===151){ if(root&&!root.RW_FLEET_B151) root.RW_FLEET_B151=sim.fleetB151; return; }
var INT=sim._int||{};
var VERSION='FLEET-B151';
var DAY=1440, YEAR=365.2425*DAY;
var TAX_RATE=0.07;                                                   
var RESALE_MAX=0.75, RESALE_MIN=0.30, RESALE_STEP=0.08, SCRAP_RATE=0.08;

function L(){return INT.L||root.RW_LIFE||{};}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function r0(v){return Math.round(v||0);}
function has(p,id){try{return !!(p&&p.certs&&p.certs[id]);}catch(e){return false;}}
function pushFeed(s,text,kind){try{if(INT.pushFeed)INT.pushFeed(s,text,kind);}catch(e){}}
function ledger(s,kind,label,amt,nonCash,items){try{if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,!!nonCash,items);}catch(e){}}
function fmtW(n){
  try{if(INT.fmtWonX)return INT.fmtWonX(n);}catch(e){}
  var a=Math.abs(r0(n));var sign=n<0?'-':'';
  if(a>=1e8)return sign+(Math.round(a/1e7)/10)+'억원';
  if(a>=1e4)return sign+Math.round(a/1e4).toLocaleString('ko-KR')+'만원';
  return sign+a.toLocaleString('ko-KR')+'원';
}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];});}

                                                                      
var CATS={
  passenger:{id:'passenger',name:'승용',icon:'🚗',reqText:'1·2종 보통 운전면허'},
  taxi:{id:'taxi',name:'택시',icon:'🚕',reqText:'1·2종 보통 운전면허 + 택시운전자격증'},
  bus:{id:'bus',name:'버스',icon:'🚌',reqText:'1종 대형 운전면허 + 버스운전자격증'},
  truck:{id:'truck',name:'트럭·화물',icon:'🚛',reqText:'1종 보통·대형 운전면허 + 화물운송종사자격'}
};

                                                                  
var CATALOG=[
  {id:'truck_1t',   cat:'truck', brand:'태강모터스', name:'태강 로드온 1톤',      short:'1톤 소형 트럭',   ton:1,  fuel:'디젤', price:42000000,  cap:26000000,  upkeep:520000,  desc:'1톤 소형 화물차 — 도심 택배·근거리 용달'},
  {id:'truck_5t',   cat:'truck', brand:'태강모터스', name:'태강 5톤 트럭',        short:'5톤 중형 트럭',   ton:5,  fuel:'디젤', price:95000000,  cap:68000000,  upkeep:1200000, desc:'5톤 중형 화물차 — 지방 간선·물류 허브 셔틀'},
  {id:'truck_11t',  cat:'truck', brand:'태강모터스', name:'태강 11톤 트럭',       short:'11톤 대형 트럭',  ton:11, fuel:'디젤', price:178000000, cap:132000000, upkeep:2200000, desc:'11톤 대형 화물차 — 장거리 간선 운송'},
  {id:'truck_trail',cat:'truck', brand:'태강모터스', name:'태강 트레일러 25톤',   short:'25톤 트레일러',   ton:25, fuel:'디젤', price:310000000, cap:235000000, upkeep:3900000, desc:'25톤 세미트레일러 — 컨테이너·벌크 대량 운송'},
  {id:'bus_village',cat:'bus',   brand:'코스모버스', name:'코스모 마을버스 25인승',short:'마을버스',       seats:25, fuel:'디젤', price:88000000,  cap:36000000,  upkeep:1100000, desc:'25인승 마을버스 — 지선·등하교 노선'},
  {id:'bus_city',   cat:'bus',   brand:'코스모버스', name:'코스모 시내버스 45인승',short:'시내버스',       seats:45, fuel:'CNG',  price:165000000, cap:78000000,  upkeep:2050000, desc:'45인승 시내버스 — 간선 노선·준공영제'},
  {id:'bus_ex',     cat:'bus',   brand:'코스모버스', name:'코스모 우등고속버스 28인승',short:'우등고속버스',seats:28, fuel:'디젤', price:255000000, cap:128000000, upkeep:3200000, desc:'28인승 우등 고속버스 — 시외·고속 노선'},
  {id:'taxi_mid',   cat:'taxi',  brand:'한빛모터스', name:'한빛 중형택시 LPG',     short:'중형택시',       seats:5, fuel:'LPG',  price:32000000,  cap:10000000,  upkeep:400000,  desc:'중형 LPG 세단 택시 — 법인택시 주력'},
  {id:'taxi_large', cat:'taxi',  brand:'한빛모터스', name:'한빛 대형 모범택시',   short:'모범택시',       seats:5, fuel:'LPG',  price:56000000,  cap:17000000,  upkeep:680000,  desc:'대형 모범택시 — 고급 호출·장거리'},
  {id:'taxi_ev',    cat:'taxi',  brand:'한빛모터스', name:'한빛 전기택시 EV',      short:'전기택시',       seats:5, fuel:'전기', price:48000000,  cap:13500000,  upkeep:310000,  desc:'전기 택시 — 충전비·정비비 절감'}
];
var CAT_MAP={}; CATALOG.forEach(function(c){CAT_MAP[c.id]=c;});

                                                                      
var LINK={
  logistics:{cat:'truck', legacy:'truck_trail', label:'물류 회사'},
  bridge_3pl:{cat:'truck', legacy:'truck_trail', label:'중견 3PL 물류기업'},
  tanklorry:{cat:'truck', legacy:'truck_11t', label:'탱크로리 위험물 운송'},
  moving:{cat:'truck', legacy:'truck_1t', label:'이사·청소 용역'},
  bus_co:{cat:'bus', legacy:'bus_ex', label:'버스 운수사'},
  taxi_co:{cat:'taxi', legacy:'taxi_large', label:'법인택시·모빌리티'}
};
                                                   

function keyOf(bt){ if(!bt) return ''; if(typeof bt==='string') return bt; return bt.id||bt.typeId||''; }
function isLinked(bt){ return !!LINK[keyOf(bt)]; }
function linkOf(bt){ return LINK[keyOf(bt)]||null; }

                                                                    
function registerCerts(){
  var l=L(); if(!l.CERTS||!l.CERT_MAP) return;
  if(l.CERT_MAP.taxi_cert&&l.CERT_MAP.bus_cert) return;
  var add=[
    {id:'taxi_cert',name:'택시운전자격증',field:'driver',org:'kotsa',grade:'국가자격',fee:15000,pass:0.65,allowance:0,promo:2,stat:'knowledge',req:{minAge:18,certsAny:['driver1','driver2'],certMonths:{driver1:12,driver2:12}},unlock:'택시 운행 · 택시 차량 구매 자격',desc:'사업용 택시 운전 자격 — 만 18세 이상, 1·2종 보통면허 취득 후 1년 경과(또는 사업용 운전경력 1년·버스운전자 양성기관 교육) 후 응시 — 택시 구매에 필요.'},
    {id:'bus_cert',name:'버스운전자격증',field:'driver',org:'kotsa',grade:'국가자격',fee:20000,pass:0.60,allowance:0,promo:3,stat:'knowledge',req:{minAge:18,certsAny:['driver_large'],certMonths:{driver_large:12}},unlock:'버스 운행 · 버스 운수사 취업 우대',desc:'사업용 버스 운전 자격 — 만 18세 이상, 1종 대형면허 취득 후 1년 경과(또는 사업용 운전경력 1년·버스운전자 양성기관 교육) 후 응시 — 버스 구매에 필요.'}
  ];
  add.forEach(function(c){ if(!l.CERT_MAP[c.id]){ l.CERTS.push(c); l.CERT_MAP[c.id]=c; } });
}

function licOf(p){
  return {d1:has(p,'driver1'),d2:has(p,'driver2'),large:has(p,'driver_large'),freight:has(p,'freight_cert'),taxi:has(p,'taxi_cert'),bus:has(p,'bus_cert')};
}
                                                                
function reqCheck(s,p,key){
  var cat=(CAT_MAP[key]&&CAT_MAP[key].cat)?CAT_MAP[key].cat:key;
  var h=licOf(p);var miss=[];
  if(cat==='passenger'){
    if(!(h.d1||h.d2))miss.push({id:'driver2',label:'1·2종 보통 운전면허'});
  }else if(cat==='taxi'){
    if(!(h.d1||h.d2))miss.push({id:'driver2',label:'1·2종 보통 운전면허'});
    if(!h.taxi)miss.push({id:'taxi_cert',label:'택시운전자격증'});
  }else if(cat==='bus'){
    if(!h.large)miss.push({id:'driver_large',label:'1종 대형 운전면허'});
    if(!h.bus)miss.push({id:'bus_cert',label:'버스운전자격증'});
  }else if(cat==='truck'){
    if(!(h.d1||h.large))miss.push({id:'driver1',label:'1종 보통·대형 운전면허'});
    if(!h.freight)miss.push({id:'freight_cert',label:'화물운송종사자격'});
  }
  return {ok:miss.length===0,cat:cat,missing:miss,needLabel:miss.map(function(m){return m.label;}).join(' + '),reqLabel:(CATS[cat]||{}).reqText||''};
}

                                                               
function wrapCerts(){
  if(sim.__fleetB151CertW){return;} sim.__fleetB151CertW=true;
  registerCerts();
  var origReq=sim.certReqCheck;
  if(typeof origReq==='function'){
    sim.certReqCheck=function(s,c){
      var r=origReq.apply(this,arguments);
      try{
        if(c&&(c.id==='taxi_cert'||c.id==='bus_cert')){
          var p=s&&s.player;
          if(p){
            if(c.id==='taxi_cert'&&!(has(p,'driver1')||has(p,'driver2')))r=(r||[]).concat(['1·2종 보통 운전면허 보유']);
            if(c.id==='bus_cert'&&!has(p,'driver_large'))r=(r||[]).concat(['1종 대형 운전면허 보유']);
          }
        }
      }catch(e){}
      return r;
    };
  }
  try{
    if(sim.actions&&typeof sim.actions.takeCertExam==='function'){
      var origT=sim.actions.takeCertExam;
      sim.actions.takeCertExam=function(id){
        try{
          if(id==='taxi_cert'||id==='bus_cert'){
            var s=sim.state,p=s&&s.player;
            if(p){
              var miss=(id==='taxi_cert')?(!(has(p,'driver1')||has(p,'driver2'))?'1·2종 보통 운전면허':''):(!has(p,'driver_large')?'1종 대형 운전면허':'');
              if(miss)return {ok:false,msg:'응시 자격 미달: '+miss+' 보유'};
            }
          }
        }catch(e){}
        return origT.apply(this,arguments);
      };
    }
  }catch(eT){}
}
                                                                      
function wrapBuyVehicle(){
  if(sim.__fleetB151BuyW||!sim.actions)return; sim.__fleetB151BuyW=true;
  var orig=sim.actions.buyVehicle;
  if(typeof orig!=='function')return;
  sim.actions.buyVehicle=function(id,opts){
    try{
      var s=sim.state,p=s&&s.player;
      var v=(L().VEHICLE_MAP||{})[id];
      if(p&&v&&v.isCar){
        var rc=reqCheck(s,p,'passenger');
        if(!rc.ok)return {ok:false,licenseBlock:true,msg:'🔒 '+rc.needLabel+' 필요 — 승용차 구매 전 [커리어 → 국가자격증]에서 운전면허를 취득하세요'};
      }
    }catch(e){}
    return orig.apply(this,arguments);
  };
}

                                                                 
function initLegacy(s,b,bt){
  var lk=linkOf(bt)||{}; var vid=lk.legacy||'truck_1t'; var c=CAT_MAP[vid];
  return {v:151,legacy:true,seq:1,created:nz(s&&s.clock,0),
    vehicles:[{uid:'lg1',vid:vid,boughtAt:nz(s&&s.clock,0),priceBase:c.price,paid:c.price,src:'legacy'}]};
}
function boot(s){
  if(!s)return;
  if(s.fleetB151&&s.fleetB151.v===151)return;
  s.fleetB151={v:151,epoch:nz(s.clock,0)};
  var p=s.player; if(!p)return;
  var bm=L().BIZ_MAP||{};
  (p.businesses||[]).forEach(function(b){
    if(!b||b.seized)return;
    var bt=bm[b.typeId]; if(!isLinked(bt))return;
    if(b.fleetB151&&b.fleetB151.v===151)return;
    b.fleetB151=initLegacy(s,b,bt);
  });
}
function ensure(s,b,bt){
  boot(s);
  if(b.fleetB151&&b.fleetB151.v===151)return b.fleetB151;
  b.fleetB151={v:151,legacy:false,seq:0,created:nz(s&&s.clock,0),vehicles:[]};
  return b.fleetB151;
}
                                                       
function onNewBiz(s,b,bt){
  if(!b)return;
                                                                                                                    
  if(isLinked(bt)&&!(b.fleetB151&&b.fleetB151.v===151)){b.fleetB151={v:151,legacy:false,seq:0,created:nz(s&&s.clock,0),vehicles:[]};}
  boot(s);
}

function priceTotal(vid){var c=CAT_MAP[vid];return c?Math.round(c.price*(1+TAX_RATE)):0;}
function resaleRate(s,vh){
  var yrs=Math.max(0,Math.floor((nz(s&&s.clock,0)-nz(vh.boughtAt,0))/YEAR));
  return Math.max(RESALE_MIN,RESALE_MAX-yrs*RESALE_STEP);
}
function findBiz(p,uid){
  var out=null;(p.businesses||[]).forEach(function(b){if(b&&String(b.uid)===String(uid))out=b;});return out;
}
function isBizClosed(b){return !!(b&&(b.seized||b.voluntaryClosed||b.closedAt));}

function fleetStats(s,b,bt){
  var f=ensure(s,b,bt);var lk=linkOf(bt)||{cat:'truck'};
  var cap=0,upk=0,ton=0,seats=0,n=f.vehicles.length;
  f.vehicles.forEach(function(v){var c=CAT_MAP[v.vid];if(!c)return;cap+=c.cap;upk+=c.upkeep;ton+=(c.ton||0);seats+=(c.seats||0);});
  var base=0,revMult=1;
  try{base=sim.bizBaseRev?sim.bizBaseRev(s,bt):(bt.rev||0);}catch(e){base=bt.rev||0;}
  try{revMult=sim.bizOpsSummary?sim.bizOpsSummary(s,b,bt).revMult:1;}catch(e2){}
  var demand=Math.round(base*revMult);
  var last=(f.last&&f.last.v===151)?f.last:null;
  var util=(last&&typeof last.util==='number')?last.util:(cap>0?(demand>0?Math.min(1,demand/Math.max(1,cap)):0):0);
  var cover=cap>0?(demand>0?clamp(cap/demand,0,1):1):0;
  return {n:n,cat:lk.cat,cap:Math.round(cap),upkeep:Math.round(upk),ton:ton,seats:seats,demand:demand,util:clamp(util,0,1),cover:cover,legacy:!!f.legacy};
}

                                                                            
function revMult(s,b,bt,ops,rev){
  if(!b||!isLinked(bt))return 1;
  if(!(rev>0))return 1;
  var f=ensure(s,b,bt);
  var cap=0;f.vehicles.forEach(function(v){var c=CAT_MAP[v.vid];if(c)cap+=c.cap;});
  f.last={v:151,cap:Math.round(cap),demand:Math.round(rev),util:cap>0?clamp(rev/cap,0,1):0,at:nz(s&&s.clock,0)};
  if(cap<=0)return 0;
  if(cap>=rev)return 1;
  return cap/rev;
}
                                                                      
function monthCost(s,b,bt,ops){
  if(!b||!isLinked(bt))return 0;
  var f=ensure(s,b,bt);var up=0;
  f.vehicles.forEach(function(v){var c=CAT_MAP[v.vid];if(c)up+=c.upkeep;});
  f.lastUpkeep=Math.round(up);
  return Math.round(up);
}

                                                                         
function buyForBiz(s,bizUid,vid){
  var p=s&&s.player;if(!p)return {ok:false,msg:'플레이어 없음'};
  var b=findBiz(p,bizUid);if(!b)return {ok:false,msg:'사업체를 찾을 수 없습니다'};
  var bt=(L().BIZ_MAP||{})[b.typeId];var lk=linkOf(bt);
  if(!lk)return {ok:false,msg:'운수 사업체(물류·버스·택시)만 법인 차량을 구매할 수 있습니다'};
  if(isBizClosed(b))return {ok:false,msg:'폐쇄·압류된 사업체에는 구매할 수 없습니다'};
  var c=CAT_MAP[vid];if(!c)return {ok:false,msg:'차량 정보 없음'};
  if(c.cat!==lk.cat)return {ok:false,msg:'이 사업체 업종에는 '+CATS[lk.cat].name+' 차량만 구매할 수 있습니다 — '+c.name+' 구매 불가'};
                                                                                                       
  var rcB=reqCheck(s,p,c.cat);
  if(!rcB.ok)return {ok:false,reason:'license',licenseBlock:true,missing:rcB.missing,needLabel:rcB.needLabel,msg:'🔒 '+rcB.needLabel+' 필요 — 법인 차량 구매 전 [커리어 → 국가자격증]에서 취득하세요 (법인 구매도 대표자 면허·자격 필요)'};
  var total=priceTotal(vid);
  var ret=Math.max(0,r0(b.retainedEarnings||0));
  var useRet=Math.min(ret,total),useCash=total-useRet;
  if((p.cash||0)<useCash)return {ok:false,msg:'자금 부족 — 총 '+fmtW(total)+' (사내유보금 '+fmtW(useRet)+' · 현금 부족 '+fmtW(useCash-(p.cash||0))+')'};
  var f=ensure(s,b,bt);
  if(useCash>0){p.cash-=useCash;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+useCash;}
  if(useRet>0)b.retainedEarnings=ret-useRet;
  f.seq=(f.seq||0)+1;
  var vh={uid:'fl'+f.seq,vid:vid,boughtAt:nz(s.clock,0),priceBase:c.price,paid:total,src:'biz'};
  f.vehicles.push(vh);
  var tax=total-c.price;
  var items=[{k:'사업',t:'법인 차량 대금 — '+c.name+' ('+c.brand+' 딜러 지급)',a:-c.price},{k:'세금',t:'자동차 취득세 7% · 등록 (지자체)',a:-tax}];
  if(useRet>0)items.push({k:'사업',t:'사내유보금 '+fmtW(useRet)+' 차량 구매 충당 (법인 유보 → 차량, 개인 현금 변동 0)',a:useRet});
  ledger(s,'사업',b.name+' 법인 차량 구매 — '+c.name,-useCash,useCash===0,items);
  pushFeed(s,'🚚 '+b.name+' 법인 차량 증차 — '+c.name+' (총 '+fmtW(total)+' · 유보금 '+fmtW(useRet)+' + 현금 '+fmtW(useCash)+') · 월 한도 +'+fmtW(c.cap),'good');
  return {ok:true,uid:vh.uid,total:total,useRet:useRet,useCash:useCash,msg:'🚚 '+c.name+' 증차 완료 — '+b.name+' (총 '+fmtW(total)+(useRet>0?' · 유보금 '+fmtW(useRet):'')+' · 현금 '+fmtW(useCash)+')'};
}

function sellFromBiz(s,bizUid,vehUid,mode){
  var p=s&&s.player;if(!p)return {ok:false,msg:'플레이어 없음'};
  var b=findBiz(p,bizUid);if(!b)return {ok:false,msg:'사업체를 찾을 수 없습니다'};
  var bt=(L().BIZ_MAP||{})[b.typeId];if(!isLinked(bt))return {ok:false,msg:'운수 사업체가 아닙니다'};
  var f=ensure(s,b,bt);
  var idx=-1;for(var i=0;i<f.vehicles.length;i++){if(f.vehicles[i]&&f.vehicles[i].uid===vehUid){idx=i;break;}}
  if(idx<0)return {ok:false,msg:'보유 차량이 아닙니다'};
  var vh=f.vehicles[idx];var c=CAT_MAP[vh.vid];if(!c)return {ok:false,msg:'차량 정보 없음'};
  var rate=(mode==='scrap')?SCRAP_RATE:resaleRate(s,vh);
  var proceeds=Math.round(c.price*rate);
  f.vehicles.splice(idx,1);
  p.cash+=proceeds;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+proceeds;
  var lbl=(mode==='scrap')?'폐차 (고철 처분 8%)':('매각 (잔존가치 '+Math.round(rate*100)+'%)');
  ledger(s,'사업',b.name+' 법인 차량 '+lbl+' — '+c.name,proceeds,false,[{k:'사업',t:c.name+' '+lbl+' 대금 — 중고차 매입상·폐차장 지급',a:proceeds}]);
  pushFeed(s,'🚚 '+b.name+' 법인 차량 '+lbl+' — '+c.name+' · '+fmtW(proceeds)+' 회수'+(f.vehicles.length===0?' (차량 0대 — 다음 정산부터 매출 0원)':''),'money');
  return {ok:true,proceeds:proceeds,rate:rate,left:f.vehicles.length,msg:'🚚 '+c.name+' '+lbl+' — '+fmtW(proceeds)+' 회수'+(f.vehicles.length===0?' · 보유 차량 0대 (매출 0원 주의)':'')};
}

                                                              
function peekPersonal(p){ return (p&&p.fleetB151&&p.fleetB151.v===151&&Array.isArray(p.fleetB151.personal))?p.fleetB151:null; }
function personal(s,p){
  if(!p.fleetB151||p.fleetB151.v!==151||!Array.isArray(p.fleetB151.personal))p.fleetB151={v:151,seq:0,personal:[]};
  return p.fleetB151;
}
function buyPersonal(s,vid){
  var p=s&&s.player;if(!p)return {ok:false,msg:'플레이어 없음'};
  var c=CAT_MAP[vid];if(!c)return {ok:false,msg:'차량 정보 없음'};
  var rc=reqCheck(s,p,c.cat);
  if(!rc.ok)return {ok:false,reason:'license',missing:rc.missing,needLabel:rc.needLabel,msg:'🔒 '+rc.needLabel+' 필요 — [커리어 → 국가자격증]에서 취득하세요'};
  var total=priceTotal(vid);
  if((p.cash||0)<total)return {ok:false,msg:'현금 부족 — 필요 '+fmtW(total)};
  var pf=personal(s,p);
  p.cash-=total;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+total;
  pf.seq=(pf.seq||0)+1;
  var vh={uid:'fp'+pf.seq,vid:vid,boughtAt:nz(s.clock,0),priceBase:c.price,paid:total};
  pf.personal.push(vh);
  var tax=total-c.price;
  ledger(s,'생활',c.name+' 개인 구매 (상용차 · 면허 확인)',-total,false,[{k:'생활',t:c.name+' 차량 대금 — '+c.brand+' 딜러 지급',a:-c.price},{k:'세금',t:'자동차 취득세 7% · 등록 (지자체)',a:-tax}]);
  pushFeed(s,'🚚 '+c.name+' 개인 구매 — '+fmtW(total)+' (면허·자격 확인 완료)','good');
  return {ok:true,uid:vh.uid,total:total,msg:'🚚 '+c.name+' 개인 구매 완료 — 총 '+fmtW(total)+' (취득세 7% 포함)'};
}
function sellPersonal(s,uid){
  var p=s&&s.player;if(!p)return {ok:false,msg:'플레이어 없음'};
  var pf=peekPersonal(p);if(!pf)return {ok:false,msg:'보유 상용차가 없습니다'};
  var idx=-1;for(var i=0;i<pf.personal.length;i++){if(pf.personal[i].uid===uid){idx=i;break;}}
  if(idx<0)return {ok:false,msg:'보유 차량이 아닙니다'};
  var vh=pf.personal[idx];var c=CAT_MAP[vh.vid];if(!c)return {ok:false,msg:'차량 정보 없음'};
  var rate=resaleRate(s,vh);var proceeds=Math.round(c.price*rate);
  pf.personal.splice(idx,1);
  p.cash+=proceeds;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+proceeds;
  ledger(s,'생활',c.name+' 개인 매각 (잔존가치 '+Math.round(rate*100)+'%)',proceeds,false,[{k:'생활',t:c.name+' 매각 대금 — 중고차 매입상 지급',a:proceeds}]);
  pushFeed(s,'🚚 '+c.name+' 매각 — '+fmtW(proceeds)+' 회수','money');
  return {ok:true,proceeds:proceeds,rate:rate,msg:'🚚 '+c.name+' 매각 — '+fmtW(proceeds)+' 회수'};
}
function deployPersonal(s,uid,bizUid){
  var p=s&&s.player;if(!p)return {ok:false,msg:'플레이어 없음'};
  var pf=peekPersonal(p);if(!pf)return {ok:false,msg:'보유 상용차가 없습니다'};
  var idx=-1;for(var i=0;i<pf.personal.length;i++){if(pf.personal[i].uid===uid){idx=i;break;}}
  if(idx<0)return {ok:false,msg:'보유 차량이 아닙니다'};
  var vh=pf.personal[idx];var c=CAT_MAP[vh.vid];if(!c)return {ok:false,msg:'차량 정보 없음'};
                                                                                        
  var rcD189=reqCheck(s,p,c.cat);
  if(!rcD189.ok)return {ok:false,reason:'license',licenseBlock:true,missing:rcD189.missing,needLabel:rcD189.needLabel,msg:'🔒 '+rcD189.needLabel+' 필요 — 개인 상용차를 사업체에 투입하려면 대표자 면허·운송자격이 필요합니다'};
  var b=findBiz(p,bizUid);if(!b)return {ok:false,msg:'사업체를 찾을 수 없습니다'};
  var bt=(L().BIZ_MAP||{})[b.typeId];var lk=linkOf(bt);
  if(!lk||isBizClosed(b))return {ok:false,msg:'운수 사업체(운영 중)에만 투입할 수 있습니다'};
  if(lk.cat!==c.cat)return {ok:false,msg:'이 사업체 업종에는 '+CATS[lk.cat].name+' 차량만 투입할 수 있습니다'};
  var f=ensure(s,b,bt);
  pf.personal.splice(idx,1);
  f.seq=(f.seq||0)+1;
  f.vehicles.push({uid:'fl'+f.seq,vid:vh.vid,boughtAt:vh.boughtAt,priceBase:c.price,paid:vh.paid||0,src:'personal'});
  pushFeed(s,'🚚 '+c.name+' → '+b.name+' 사업체 투입 (개인 상용차 → 법인 차량)','good');
  return {ok:true,msg:'🚚 '+c.name+' → '+b.name+' 투입 완료'};
}

                                                                                 
var A=null;                        
function attach(deps){
  A=deps||{};
  try{
    if(typeof document!=='undefined'&&document.head&&!document.getElementById('b151-css')){
      var st=document.createElement('style');st.id='b151-css';
      st.textContent=[
        '.b151-tabs{flex-wrap:wrap!important;overflow-x:visible!important;touch-action:pan-y!important;}',
        '.b151-chipwrap{flex-wrap:wrap!important;overflow-x:visible!important;overflow-y:visible!important;touch-action:pan-y!important;row-gap:4px!important;max-width:100%!important;}',
        '.b151-chipwrap>.chip{flex:0 0 auto!important;}',
        '.b151-tabs>.chip{flex:0 0 auto;min-height:44px;}',
        '.b151-grid{grid-template-columns:1fr!important;}',
        '.b151-card{min-width:0;}',
        '.b151-badge{font-size:11px;font-weight:800;line-height:1.35;overflow-wrap:anywhere;}',
        '.b151-badge.ok{color:#9EE0B8;}',
        '.b151-badge.lock{color:#FCD34D;}',
        '.b151-btns{display:flex;flex-wrap:wrap;gap:4px;margin-top:auto;}',
        '.b151-btns .btn{flex:1 1 120px;min-height:44px;font-size:12px;}',
        '.b151-licbox{background:var(--fill,rgba(255,255,255,.06));border-radius:12px;padding:8px 10px;margin:0 0 8px;font-size:11.5px;line-height:1.5;overflow-wrap:anywhere;min-width:0;}',
        '.b151-lbl{font-size:11.5px;font-weight:800;color:var(--text);margin:2px 0 4px;display:flex;flex-wrap:wrap;gap:4px;align-items:baseline;min-width:0;}',
        '.b151-lbl small{font-weight:600;color:var(--quiet,#9FB2C4);font-size:10.5px;}',
        '.b151-lchip{display:inline-block;margin:0 6px 2px 0;font-size:11px;font-weight:700;white-space:normal;}',
        '.b151-lchip.on{color:#9EE0B8;}.b151-lchip.off{color:#FCA5A5;}',
        '.b151-bizpick{margin:0 0 6px;min-width:0;}',
        '.b151-row{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 6px;padding:6px 0;border-top:1px solid rgba(255,255,255,.08);min-width:0;}',
        '.b151-row .b151-nm{flex:1 1 140px;min-width:0;font-weight:800;font-size:12.5px;overflow-wrap:anywhere;}',
        '.b151-row .b151-meta{flex:1 1 100%;font-size:11px;color:var(--quiet,#9FB2C4);overflow-wrap:anywhere;}',
        '.b151-row .b151-act{flex:0 0 auto;display:flex;gap:4px;flex-wrap:wrap;min-width:0;}',
        '.b151-row .btn{min-height:44px;min-width:44px;font-size:11.5px;padding:0 10px;}',
        '.b151-panel{min-width:0;}',
        '.b151-mycom{margin-top:8px;min-width:0;}',
        '.b151-kvline{font-size:11.5px;line-height:1.5;overflow-wrap:anywhere;}'
      ].join('\n');
      document.head.appendChild(st);
    }
  }catch(eCss){}
}

var _ui={storeTab:'',bizUid:'',cat:'all'};
function uiGet(){return _ui;}

function fmtS(n){ try{ if(A&&A.fmtWon)return A.fmtWon(n);}catch(e){} return fmtW(n); }
function escH(s){ try{ if(A&&A.esc)return A.esc(s);}catch(e){} return esc(s); }

function licBoxHtml(s,p){
  var h=licOf(p);
  var items=[['1종 보통',h.d1],['2종 보통',h.d2],['1종 대형',h.large],['화물운송종사자격',h.freight],['택시운전자격증',h.taxi],['버스운전자격증',h.bus]];
  var out='<div class="b151-licbox" id="b151-licbox"><div class="b151-lbl">🪪 내 면허·자격</div><div>';
  out+=items.map(function(it){return '<span class="b151-lchip '+(it[1]?'on':'off')+'">'+(it[1]?'✅ ':'❌ ')+escH(it[0])+'</span>';}).join('');
  out+='</div><div class="muted" style="margin-top:3px">면허·자격은 [커리어 → 국가자격증]에서 취득 · 법인 구매도 대표자 면허·자격이 필요합니다 (업종 적합성은 추가 조건)</div></div>';
  return out;
}
function eligibleBiz(s,p,cat){
  var out=[];var l=L();
  (p.businesses||[]).forEach(function(b){
    if(!b||isBizClosed(b))return;
    var bt=(l.BIZ_MAP||{})[b.typeId];var lk=linkOf(bt);if(!lk)return;
    if(cat&&lk.cat!==cat)return;
    out.push({b:b,bt:bt,link:lk});
  });
  return out;
}
function targetBiz(s,p,cat){
  var el=eligibleBiz(s,p,cat);if(!el.length)return null;
  var pref=uiGet().bizUid;
  for(var i=0;i<el.length;i++)if(el[i].b.uid===pref)return el[i];
  return el[0];
}

function comCardHtml(s,p,v){
  var total=priceTotal(v.id),tax=total-v.price;
  var rc=reqCheck(s,p,v.cat);
  var pBadge=rc.ok?'<div class="st-d b151-badge ok">✅ 구매 가능</div>':'<div class="st-d b151-badge lock">🔒 '+escH(rc.needLabel)+' 필요</div>';
  var tb=targetBiz(s,p,v.cat);
  var bBadge,bBtn;
  if(tb){
    if(rc.ok){                                        
      bBadge='<div class="st-d b151-badge ok">🏢 법인 구매 가능 — '+escH(tb.b.name)+'</div>';
      bBtn='<button type="button" class="btn" data-a="fleetBuyBiz" data-id="'+escH(v.id)+'" data-biz="'+escH(tb.b.uid)+'" data-src="store">법인 구매</button>';
    }else{
      bBadge='<div class="st-d b151-badge lock">🔒 법인 구매도 '+escH(rc.needLabel)+' 필요 — '+escH(tb.b.name)+'</div>';
      bBtn='<button type="button" class="btn" data-a="fleetBizLicBlock" data-req="'+escH(rc.needLabel)+'">🔒 '+escH(rc.needLabel)+' 필요</button>';
    }
  }else{
    bBadge='<div class="st-d b151-badge lock">🔒 '+escH(CATS[v.cat].name)+' 운수 사업체 필요</div>';
    bBtn='<button type="button" class="btn" data-a="fleetBizBlock" data-cat="'+escH(v.cat)+'">법인 구매</button>';
  }
  var perBtn=rc.ok?'<button type="button" class="btn" data-a="fleetBuyPersonal" data-id="'+escH(v.id)+'" data-src="store">개인 구매</button>':'<button type="button" class="btn" data-a="fleetLicBlock" data-req="'+escH(rc.needLabel)+'">🔒 면허 필요</button>';
  var spec=(v.cat==='truck'?(v.ton+'톤 적재'):(v.seats+'인승'))+' · '+v.fuel;
  return '<div class="st-card b151-card" data-com="'+escH(v.id)+'">'
    +'<div class="st-n">'+CATS[v.cat].icon+' '+escH(v.name)+'</div>'
    +'<div class="st-d">'+escH(CATS[v.cat].name)+' · '+escH(spec)+' · '+escH(v.brand)+'</div>'
    +'<div class="st-d">월 매출 한도 <b>'+fmtS(v.cap)+'</b> · 월 고정비 <b>'+fmtS(v.upkeep)+'</b></div>'
    +'<div class="st-d">필요: '+escH(CATS[v.cat].reqText)+'</div>'
    +'<div class="st-p">'+fmtS(total)+' <span class="st-d">차량가 '+fmtS(v.price)+' + 취득세 '+fmtS(tax)+'</span></div>'
    +pBadge+bBadge
    +'<div class="st-a b151-btns">'+perBtn+bBtn+'</div>'
    +'</div>';
}
function commercialHtml(s,p){
  var u=uiGet();var cat=u.cat||'all';var h='';
  h+=licBoxHtml(s,p);
  var all=eligibleBiz(s,p,null);
  if(all.length){
    var pref=u.bizUid||all[0].b.uid;
    h+='<div class="b151-bizpick"><div class="b151-lbl">🏢 법인 구매 대상 사업체 <small>(해당 업종 차량만 구매 가능)</small></div><div class="chip-row sb-cat-row b151-chipwrap" role="group" aria-label="법인 구매 대상 사업체">';
    all.forEach(function(x){
      h+='<button type="button" class="chip sm'+(x.b.uid===pref?' on':'')+'" data-a="fleetPickBiz" data-uid="'+escH(x.b.uid)+'" data-src="store">'+escH(x.b.name)+' · '+escH(CATS[x.link.cat].name)+'</button>';
    });
    h+='</div></div>';
  }else{
    h+='<div class="note">🏢 상용차는 운수 사업체(물류·버스·택시) 명의로만 구매할 수 있습니다 — 아직 운수 사업체가 없습니다. [사업/금융 → 새 사업]에서 물류 회사·버스 운수사·법인택시 등을 설립하세요. 법인 구매도 대표자 운전면허·운송자격(화물운송종사자격·1종 대형 등)이 필요합니다.</div>';
  }
  h+='<div class="chip-row sb-cat-row b151-chipwrap" role="group" aria-label="상용차 종류">';
  [['all','전체'],['truck','🚛 트럭'],['bus','🚌 버스'],['taxi','🚕 택시']].forEach(function(c){
    h+='<button type="button" class="chip sm'+(cat===c[0]?' on':'')+'" data-a="fleetCat" data-arg="'+c[0]+'" data-src="store">'+c[1]+'</button>';
  });
  h+='</div>';
  var list=CATALOG.filter(function(v){return cat==='all'||v.cat===cat;});
  h+='<div class="st-grid b151-grid" id="veh-list">'+list.map(function(v){return comCardHtml(s,p,v);}).join('')+'</div>';
  var pf=peekPersonal(p);
  if(pf&&pf.personal.length){
    h+='<div class="b151-mycom"><div class="b151-lbl">🪪 내 상용차 (개인 보유 '+pf.personal.length+'대)</div>';
    pf.personal.forEach(function(vh){
      var c=CAT_MAP[vh.vid];if(!c)return;
      var elig=eligibleBiz(s,p,c.cat);
      var btns='';
      if(elig.length)btns+='<button type="button" class="btn" data-a="fleetDeploy" data-uid="'+escH(vh.uid)+'" data-biz="'+escH(elig[0].b.uid)+'" data-src="store">사업체 투입</button>';
      btns+='<button type="button" class="btn" data-a="fleetSellPersonal" data-uid="'+escH(vh.uid)+'" data-src="store">매각 '+fmtS(Math.round(c.price*resaleRate(s,vh)))+'</button>';
      h+='<div class="b151-row"><div class="b151-nm">'+CATS[c.cat].icon+' '+escH(c.name)+'</div><div class="b151-act">'+btns+'</div></div>';
    });
    h+='</div>';
  }
  return h;
}
                                      
function decorateList(html,s,p){
  if(!html||html.indexOf('st-card')<0)return html;
  var rc=reqCheck(s,p,'passenger');
  var badge=rc.ok?'<div class="st-d b151-badge ok">✅ 구매 가능</div>':'<div class="st-d b151-badge lock">🔒 '+escH(rc.needLabel)+' 필요</div>';
  var parts=String(html).split('<div class="st-card');
  for(var i=1;i<parts.length;i++){
    var m=parts[i].match(/data-veh="([^"]+)"/);
    if(!m)continue;
    var v=(L().VEHICLE_MAP||{})[m[1]];
    if(!v||!v.isCar)continue;
    if(parts[i].indexOf('<div class="st-a">')>=0)parts[i]=parts[i].replace('<div class="st-a">',badge+'<div class="st-a">');
  }
  return parts.join('<div class="st-card');
}
                                                                   
function overlayBody(s,p,sd,all,barFn,listFn){
  if(!sd||sd.kind!=='vehicle'||sd.scope==='moto')return null;
  if(typeof listFn!=='function')return null;
  var canCom=(sd.scope==='domestic'||sd.scope==='import');
  if(!canCom)return barFn(sd,all)+'<div id="veh-list">'+decorateList(listFn(s,p,sd),s,p)+'</div>';
  var tab=(uiGet().storeTab==='commercial')?'commercial':'';
  var tabs='<div class="chip-row sb-tabs b151-tabs" role="tablist" aria-label="차량 구분">'
    +'<button type="button" class="chip sm'+(tab===''?' on':'')+'" role="tab" aria-selected="'+(tab===''?'true':'false')+'" data-a="fleetTab" data-arg="" data-src="store">🚗 '+(sd.scope==='import'?'수입·승용':'승용·신차')+' '+all.length+'</button>'
    +'<button type="button" class="chip sm'+(tab==='commercial'?' on':'')+'" role="tab" aria-selected="'+(tab==='commercial'?'true':'false')+'" data-a="fleetTab" data-arg="commercial" data-src="store">🚚 상용차 '+CATALOG.length+'</button>'
    +'</div>';
  if(tab==='commercial')return tabs+commercialHtml(s,p);
  return tabs+barFn(sd,all)+'<div id="veh-list">'+decorateList(listFn(s,p,sd),s,p)+'</div>';
}

                                    
function panelHtml(s,b,bt){
  try{
    if(!A||typeof A.bizSubSec!=='function')return '';
    if(!b||b.seized||b.voluntaryClosed||b.closedAt)return '';
    if(!isLinked(bt))return '';
    var lk=linkOf(bt);var cat=lk.cat;
    var rcP=reqCheck(s,s.player,cat);                                 
    var st=fleetStats(s,b,bt);var f=ensure(s,b,bt);
    var summary=st.n+'대 · 가동률 '+Math.round(st.util*100)+'% · 월 한도 '+fmtS(st.cap);
    var inner='<div class="b151-panel">';
    inner+='<div class="kv"><span class="k">보유 차량</span><span class="v">'+st.n+'대'+(cat==='truck'?' · 총 적재 '+st.ton+'톤':(cat==='bus'?' · 총 '+st.seats+'석':''))+'</span></div>';
    inner+='<div class="kv"><span class="k">월 매출 한도</span><span class="v">'+fmtS(st.cap)+' <small class="muted">(회사 잠재 매출 '+fmtS(st.demand)+'의 '+Math.round(st.cover*100)+'%)</small></span></div>';
    inner+='<div class="kv"><span class="k">배차 가동률</span><span class="v">'+Math.round(st.util*100)+'%'+(st.util>=0.999?' (풀가동)':(st.util<0.6?' (유휴 차량 발생)':''))+'</span></div>';
    inner+='<div class="kv"><span class="k">월 고정비 (감가·보험·정비)</span><span class="v">'+fmtS(st.upkeep)+'</span></div>';
    if(st.n===0)inner+='<div class="note warn">⚠️ 차량이 없어 운행 매출이 0원입니다 — 아래 [증차] 또는 자동차 매장 [🚚 상용차] 탭에서 구매하세요.</div>';
    if(f.vehicles.length){
      inner+='<div class="b151-lbl" style="margin-top:6px">보유 차량 '+f.vehicles.length+'대</div>';
      f.vehicles.forEach(function(vh){
        var c=CAT_MAP[vh.vid];if(!c)return;
        var rr=resaleRate(s,vh);
        inner+='<div class="b151-row"><div class="b151-nm">'+CATS[c.cat].icon+' '+escH(c.name)+' <small class="muted">'+(c.cat==='truck'?c.ton+'톤':c.seats+'인승')+' · '+escH(c.fuel)+'</small></div>'
          +'<div class="b151-meta">월 한도 '+fmtS(c.cap)+' · 고정비 '+fmtS(c.upkeep)+' · '+(vh.src==='legacy'?'기존 운행 차량(구세이브 지급)':(vh.src==='personal'?'개인 차량 투입':'취득'))+'</div>'
          +'<div class="b151-act"><button type="button" class="btn" data-a="fleetSellBiz" data-biz="'+escH(b.uid)+'" data-uid="'+escH(vh.uid)+'">매각 '+fmtS(Math.round(c.price*rr))+'</button>'
          +'<button type="button" class="btn" data-a="fleetScrapBiz" data-biz="'+escH(b.uid)+'" data-uid="'+escH(vh.uid)+'">폐차 '+fmtS(Math.round(c.price*SCRAP_RATE))+'</button></div></div>';
      });
    }
    inner+='<div class="b151-lbl" style="margin-top:6px">증차 — '+CATS[cat].name+' 차량 구매 <small>(사내유보금 우선 → 부족분 현금)</small></div>';
    inner+='<div class="muted b151-kvline" style="margin-bottom:4px">'+(rcP.ok?'✅ 대표자 면허·자격 충족 — 법인 차량 증차 가능':'🔒 대표자 면허·자격 미충족 — 법인 증차에도 필요')+' · 필요 면허: '+escH(CATS[cat].reqText)+'</div>';
    CATALOG.filter(function(v){return v.cat===cat;}).forEach(function(v){
      inner+='<div class="b151-row"><div class="b151-nm">'+escH(v.name)+' <small class="muted">'+(v.cat==='truck'?v.ton+'톤':v.seats+'인승')+'</small></div>'
        +'<div class="b151-meta">총 '+fmtS(priceTotal(v.id))+' (차량가 '+fmtS(v.price)+' + 취득세) · 월 한도 +'+fmtS(v.cap)+' · 고정비 +'+fmtS(v.upkeep)+'</div>'
        +'<div class="b151-act">'+(rcP.ok?'<button type="button" class="btn primary" data-a="fleetBuyBiz" data-biz="'+escH(b.uid)+'" data-id="'+escH(v.id)+'">증차</button>':'<button type="button" class="btn" data-a="fleetBizLicBlock" data-req="'+escH(rcP.needLabel)+'">🔒 '+escH(rcP.needLabel)+' 필요</button>')+'</div></div>';
    });
    inner+='</div>';
    return A.bizSubSec(b.uid+'|fleet','🚚 법인 차량 · 배차 관리',summary,inner);
  }catch(eP){return '';}
}

function refreshWorld(){
  try{A.UI._rpgKey='';}catch(e0){}
  try{A.updateWorldOverlay();}catch(e1){}
  try{if(A.updateHUD)A.updateHUD();}catch(e2){}
}
function refreshAfter(d){
  if(d&&d.src==='store'){refreshWorld();return;}
  try{A.afterAction();}catch(e){}
}

function act(a,d){
  if(!A)return false;
  var s=null,p=null;try{s=A.S();p=s&&s.player;}catch(e0){}
  if(!p&&a!=='fleetTab'&&a!=='fleetCat'&&a!=='fleetPickBiz')return false;
  d=d||{};
  if(a==='fleetTab'){uiGet().storeTab=(d.arg==='commercial')?'commercial':'';refreshWorld();return true;}
  if(a==='fleetPickBiz'){if(d.uid)uiGet().bizUid=d.uid;refreshWorld();return true;}
  if(a==='fleetCat'){uiGet().cat=d.arg||'all';refreshWorld();return true;}
  if(a==='fleetLicBlock'){try{A.toast('🔒 '+String(d.req||'필요 면허/자격')+' 필요 — [커리어 → 국가자격증]에서 취득하세요');}catch(eT0){}return true;}
  if(a==='fleetBizBlock'){try{A.toast('🔒 이 차종을 구매할 '+(CATS[d.cat||'truck']||{name:'운수'}).name+' 운수 사업체가 없습니다 — [사업/금융]에서 운수 사업체를 설립하세요');}catch(eT1){}return true;}
  if(a==='fleetBizLicBlock'){try{A.toast('🔒 법인 차량 구매에도 '+String(d.req||'필요 면허/자격')+' 필요 — [커리어 → 국가자격증]에서 취득하세요');}catch(eT1b){}return true;}
  if(a==='fleetBuyPersonal'){var r1=buyPersonal(s,d.id);try{A.toast(r1.msg||'');}catch(eT2){}if(r1.ok)refreshAfter(d);return true;}
  if(a==='fleetBuyBiz'){var r2=buyForBiz(s,d.biz,d.id);try{A.toast(r2.msg||'');}catch(eT3){}if(r2.ok)refreshAfter(d);return true;}
  if(a==='fleetSellBiz'){var r3=sellFromBiz(s,d.biz,d.uid);try{A.toast(r3.msg||'');}catch(eT4){}if(r3.ok)refreshAfter(d);return true;}
  if(a==='fleetScrapBiz'){var r4=sellFromBiz(s,d.biz,d.uid,'scrap');try{A.toast(r4.msg||'');}catch(eT5){}if(r4.ok)refreshAfter(d);return true;}
  if(a==='fleetSellPersonal'){var r5=sellPersonal(s,d.uid);try{A.toast(r5.msg||'');}catch(eT6){}if(r5.ok)refreshAfter(d);return true;}
  if(a==='fleetDeploy'){var r6=deployPersonal(s,d.uid,d.biz);try{A.toast(r6.msg||'');}catch(eT7){}if(r6.ok)refreshAfter(d);return true;}
  if(a==='storeBuyVehicle'||a==='storeBuyUsed'){
    var v=(L().VEHICLE_MAP||{})[d.id];
    if(v&&v.isCar){var rc=reqCheck(s,p,'passenger');if(!rc.ok){try{A.toast('🔒 '+rc.needLabel+' 필요 — 승용차 구매 전 [커리어 → 국가자격증]에서 운전면허를 취득하세요');}catch(eT8){}return true;}}
    return false;
  }
  return false;
}

                                                                         
wrapCerts();
wrapBuyVehicle();

var API={
  v:151,VERSION:VERSION,CATS:CATS,CATALOG:CATALOG,CAT_MAP:CAT_MAP,LINK:LINK,
  TAX_RATE:TAX_RATE,SCRAP_RATE:SCRAP_RATE,RESALE_MAX:RESALE_MAX,RESALE_MIN:RESALE_MIN,RESALE_STEP:RESALE_STEP,
  keyOf:keyOf,isLinked:isLinked,linkOf:linkOf,
  licOf:licOf,reqCheck:reqCheck,
  priceTotal:priceTotal,resaleRate:resaleRate,
  boot:boot,ensure:ensure,onNewBiz:onNewBiz,initLegacy:initLegacy,fleetStats:fleetStats,
  revMult:revMult,monthCost:monthCost,
  buyForBiz:buyForBiz,sellFromBiz:sellFromBiz,
  buyPersonal:buyPersonal,sellPersonal:sellPersonal,deployPersonal:deployPersonal,peekPersonal:peekPersonal,
  attach:attach,overlayBody:overlayBody,panelHtml:panelHtml,act:act,uiGet:uiGet,decorateList:decorateList,eligibleBiz:eligibleBiz
};
sim.fleetB151=API; root.RW_FLEET_B151=API;
})(typeof window!=='undefined'?window:globalThis);
                                  

                                                                              
(function(root){
'use strict';
var sim=root.RW_SIM; if(!sim) return;
if(sim.natB154 && sim.natB154.v===154){ if(root && !root.RW_NAT_B154) root.RW_NAT_B154=sim.natB154; return; }
var INT=sim._int||{};
var VERSION='NAT-B154';
var DAY=1440, YEAR=365.2425*DAY;

                                                              
function W(){ return INT.W || root.RW_WORLD || {}; }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function r2(v){ return Math.round(v*100)/100; }
function nz(v,d){ return (typeof v==='number'&&isFinite(v))?v:d; }
function hashInt(str){ var h=2166136261; str=String(str==null?'':str); for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=(h*16777619)>>>0; } return h>>>0; }
function dayIdxOf(clock){ return Math.floor((clock||0)/DAY); }
function fmtN(n){
  n=Math.round((+n||0)/((sim.currencyScaleNow)?sim.currencyScaleNow():1)); var neg=n<0; var a=Math.abs(n); var out;             
  if(a<10000) out=a.toLocaleString('ko-KR')+'원';
  else if(a<1e8){ var m=a/1e4; out=(m>=100?Math.round(m):Math.round(m*10)/10).toLocaleString('ko-KR')+'만원'; }
  else if(a<1e12){ var e=a/1e8; out=(e>=100?Math.round(e):Math.round(e*10)/10).toLocaleString('ko-KR')+'억원'; }
  else out=(Math.round(a/1e11)/10).toLocaleString('ko-KR')+'조원';
  return (neg?'-':'')+out;
}
function escH(t){ return String(t==null?'':t).replace(/[&<>"']/g,function(c){return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];}); }
function pushFeed(s,text,kind){ try{ if(INT.pushFeed)INT.pushFeed(s,text,kind||'info'); else if(sim.pushFeed)sim.pushFeed(s,text,kind||'info'); }catch(e){} }
function pushNews(s,o){ try{ if(sim.pushNews)sim.pushNews(s,o); }catch(e){} }
function ledger(s,kind,label,amt,detail){ try{ if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,false,detail); else if(sim.actions&&sim.actions.ledgerAdd)sim.actions.ledgerAdd(s,kind,label,amt,false,detail); }catch(e){} }
function priceOf(s,v){ try{ if(sim.priceOf)return sim.priceOf(s,v); if(INT.priceOf)return INT.priceOf(s,v); }catch(e){} return v; }
function ownedOf(s){ try{ if(sim.actions&&sim.actions.ownedRegions)return sim.actions.ownedRegions(s)||[]; if(sim.ownedRegions)return sim.ownedRegions(s)||[]; if(sim._ownedRegions)return sim._ownedRegions(s)||[]; }catch(e){} return []; }
function REGIONS(){ return W().REGIONS||{}; }
function GROUPS(){ return W().GROUPS||{}; }
function CNAMES(){ return W().COUNTRY_MAP||{}; }
function cname(cid){ var c=CNAMES()[cid]; return c?c.name:String(cid||''); }
function diploRelOf(s,cid){ try{ if(sim.diploRel)return sim.diploRel(s,cid); }catch(e){} return 2; }
function diploNameOf(s,cid){ try{ if(sim.diploLevel){var lv=sim.diploLevel(s,cid); if(lv&&lv.name)return lv.name;} }catch(e){} return '중립'; }
function isRuler(s,cid){ try{ if(sim.isRulerOfCountry)return !!sim.isRulerOfCountry(s,cid); }catch(e){} return false; }
                                                                       
function hasCommandAuthority(s){
  try{
    var p=s.player; if(!p)return false;
    if(p.pol&&p.pol.office&&p.pol.office.type==='presidential'&&(!p.pol.office.until||s.clock<=p.pol.office.until))return true;
    if(p.job&&p.job.id==='executive'){
      var lab=''; try{ if(sim.diploAuthorityLabel)lab=sim.diploAuthorityLabel(s)||''; }catch(e){}
      if(lab==='대통령'||lab==='국무총리'||lab==='국가 총독 (한국 위임)'||lab==='국가 총책 (한국 위임)'||lab==='국가 군정총독 (한국 점령)')return true;             
    }
    try{ if(sim.scopeDelegateOf&&sim.scopeDelegateOf(s,'country','kr'))return true; }catch(e){}
  }catch(e){}
  return false;
}

                                                       
var TEMPLATES={
  kr:{id:'kr',guardName:'시·도 방위군(향토사단)',regularName:'국군(육·해·공)',guardShort:'향토사단',regularShort:'국군'},
  us:{id:'us',guardName:'주방위군',regularName:'연방 미군',guardShort:'주방위군',regularShort:'연방 미군'},
  jp:{id:'jp',guardName:'지역 방위대',regularName:'자위대',guardShort:'지역 방위대',regularShort:'자위대'},
  cn:{id:'cn',guardName:'무경·지방군',regularName:'인민해방군',guardShort:'무경·지방군',regularShort:'인민해방군'},
  def:{id:'def',guardName:'지역 방위군',regularName:'국가 정규군',guardShort:'지역 방위군',regularShort:'국가 정규군'}
};
function templateOf(cid){ return TEMPLATES[cid]||TEMPLATES.def; }
function familyPower(s){ var t=+(((s.player||{}).troops)||0); return Math.max(100,Math.floor(t)); }
function guardPower(s){ return familyPower(s)*4; }
function regularPower(s){ return familyPower(s)*16; }

function groupRegionList(gid){
  var g=GROUPS()[gid]; if(!g||!Array.isArray(g.regionIds))return [];
  var R=REGIONS(), out=[];
  for(var i=0;i<g.regionIds.length;i++){ var r=R[g.regionIds[i]]; if(r&&!r.aliasOnly) out.push(r); }
  return out;
}
function groupUnified(s,gid){
  if(!s||!s.regions)return false;
  var rs=groupRegionList(gid); if(!rs.length)return false;
  for(var i=0;i<rs.length;i++){ var st=s.regions[rs[i].id]; if(!st||st.owner!=='me')return false; }
  return true;
}
function guardName(gid){
  var g=GROUPS()[gid]; if(!g)return String(gid||'');
  var cid=g.countryId||g.country||'kr'; var t=templateOf(cid);
  if(cid==='kr'){
    var sd=g.sidoName||((W().SIDO_MAP&&W().SIDO_MAP[g.sidoId])?W().SIDO_MAP[g.sidoId].name:'');
    return (sd?sd+' ':'')+g.name+' '+(t.guardShort||'방위군');
  }
  return g.name+' '+(t.guardShort||'지역 방위군');
}
function syncGuards(s,force){
  var n=ensure(s); if(!n)return null;
  var owned=ownedOf(s);
  var sig=owned.length+'|'+(((s.stats&&s.stats.flips)||0));
  if(!force && n.ownedSig===sig) return n;
  n.ownedSig=sig;
  var gl=W().GROUP_LIST||[]; var newly=0;
  for(var i=0;i<gl.length;i++){
    var g=gl[i]; if(!g||!g.id||!Array.isArray(g.regionIds)||!g.regionIds.length)continue;
    var uni=groupUnified(s,g.id);
    var rec=n.guard[g.id];
    if(uni){
      if(!rec){ n.guard[g.id]={gid:g.id,countryId:g.countryId||g.country||'kr',since:s.clock||0,unified:true,unlocked:true,confiscated:false}; newly++; }
      else { rec.unified=true; if(!rec.unlocked&&!rec.confiscated){ rec.unlocked=true; rec.since=s.clock||0; newly++; } }
    } else if(rec){ rec.unified=false; }
  }
  if(newly>0){
    n.stats.guardsUnlocked=(n.stats.guardsUnlocked||0)+newly;
    pushFeed(s,'🛡️ 시·도(구) 통일 — 방위군 지휘권 '+newly+'개 획득 (가문 사병 1 : 방위군 4 : 정규군 16)','good');
  }
  return n;
}
function guardList(s){
  var n=ensure(s); var out=[];
  Object.keys(n.guard).forEach(function(gid){
    var g=n.guard[gid]; if(g&&g.unlocked&&g.unified&&!g.confiscated) out.push({gid:gid,countryId:g.countryId||'kr',name:guardName(gid),since:g.since||0,power:guardPower(s)});
  });
  out.sort(function(a,b){ return a.name<b.name?-1:(a.name>b.name?1:0); });
  return out;
}
function forceStructure(s,cid){
  var n=ensure(s); cid=cid||n.homeCountry; var t=templateOf(cid);
  var gl=guardList(s).filter(function(g){return g.countryId===cid;});
  return {cid:cid,name:cname(cid),template:t,guardName:t.guardName,regularName:t.regularName,
    tiers:{family:familyPower(s),guard:guardPower(s),regular:regularPower(s)},ratio:'1 : 4 : 16',
    guards:gl, guardCount:gl.length, sidoUnifiedCount:countSidoUnified(s,cid)};
}
function countSidoUnified(s,cid){
  try{
    if(cid!=='kr')return 0;
    var Wd=W(), n=0;
    (Wd.SIDOS||[]).forEach(function(sd){ var list=sd.regionIds||[]; if(!list.length)return; var all=true; for(var i=0;i<list.length;i++){ var st=s.regions[list[i]]; if(!st||st.owner!=='me'){ all=false; break; } } if(all)n++; });
    return n;
  }catch(e){ return 0; }
}

                                                    
function initState(s){
  var p=s.player||{};
  var n={ v:154, homeCountry:(p.homeCountryId||p.countryId||'kr') };
  n.guard={}; n.alert={}; n.gates={}; n.wars={}; n.justify={};
  var seed=(s.universe&&s.universe.seed)||2026;
  n.crisis={active:null,nextAt:(typeof s.clock==='number'?s.clock:0)+(75+(hashInt('crisis|'+seed)%90))*DAY,seq:0,history:[]};
  n.stance={autonomy:40,globalist:25,local:20,exile:0,actions:0,approval:50,trust:0,lastChangeAt:0,lastMonthDay:-1,history:[]};
  n.mobilization=0; n.lastConscriptAt=0;
  n.ownedSig=''; n.lastGroupCounts={}; n.lastAttacks=null; n.lastFlips=null; n.lastCrisisDay=-1;
  n.stats={guardsUnlocked:0,guardDeploys:0,guardUnauthorized:0,warnings:0,sanctionHits:0,interventions:0,interventionWins:0,interventionLosses:0,infiltrations:0,exposures:0,warsDeclared:0,illegalIncursions:0,conscriptions:0,gate1:0,gate2:0,justify:0,scandalSeq:0,shadowOps:0,crises:0,overInterventions:0,overReliefs:0,abandonedRegions:0,stateSuppressed:0};
  n.log=[];
  n.legacyOwned={}; n.knownOwned={}; n.overIntervention={active:false,since:0};
  try{ ownedOf(s).forEach(function(r){ n.legacyOwned[r.id]=1; n.knownOwned[r.id]=1; }); }catch(e){}
  s.natB154=n;
  return n;
}
function ensure(s){
  if(!s||typeof s!=='object')return null;
  var n=s.natB154;
  if(n && n.v===154 && n.guard && n.alert && n.gates && n.wars && n.stance && n.crisis && n.justify && n.stats && typeof n.mobilization==='number') return n;
  return initState(s);
}
function logLine(s,text,kind){ try{ var n=ensure(s); n.log.unshift({at:s.clock||0,text:String(text||''),kind:kind||'info'}); if(n.log.length>24)n.log.length=24; }catch(e){} }

                                                         
function alertOf(s,cid){
  var n=ensure(s); cid=cid||n.homeCountry;
  var a=n.alert[cid];
  if(!a||typeof a!=='object'){ a=n.alert[cid]={value:0,level:'calm',sanctionUntil:0,intervention:null,lastAt:0,lastReason:'',lastDelta:0,flags:{warn40:false,sanction70:false,intervention100:false}}; }
  if(!a.flags)a.flags={warn40:false,sanction70:false,intervention100:false};
  if(typeof a.value!=='number'||!isFinite(a.value))a.value=0;
  return a;
}
function levelOf(v){ return v>=100?'intervention':(v>=70?'sanction':(v>=40?'warn':'calm')); }
function levelLabel(l){ return l==='intervention'?'정규군 투입':(l==='sanction'?'제재·조사':(l==='warn'?'경고':'안정')); }
function justificationOf(s,cid){
  var n=ensure(s); cid=cid||n.homeCountry;
  var j=n.justify[cid]||(n.justify[cid]={politics:0,council:0,opinion:0,lobby:0});
  var parts={politics:clamp(nz(j.politics,0),0,25),council:clamp(nz(j.council,0),0,25),opinion:clamp(nz(j.opinion,0),0,25),lobby:clamp(nz(j.lobby,0),0,25)};
  var total=clamp(parts.politics+parts.council+parts.opinion+parts.lobby,0,100);
  return {total:Math.round(total),parts:parts};
}
function alertGainMult(s,cid){
  var j=justificationOf(s,cid).total;
  var m=1-0.7*(j/100);
  var n=s.natB154;
  if(n&&n.stance&&(n.stance.actions||0)>0){ m*=stanceMods(s).alertGainMult; }
  if(cid===(n?n.homeCountry:'kr')){ var o=overextension(s); if(o.count>0) m*=o.alertMult; }
  return clamp(m,0.25,5);
}
function addAlert(s,cid,amount,reason){
  var n=ensure(s); if(!n)return null; cid=cid||n.homeCountry;
  var a=alertOf(s,cid);
  if(a.intervention&&!a.intervention.resolved){ a.value=100; a.level='intervention'; return a; }
  var eff=r2((+amount||0)*alertGainMult(s,cid));
  a.value=clamp(r2(a.value+eff),0,100);
  a.lastAt=s.clock||0; a.lastReason=reason||''; a.lastDelta=eff;
  checkAlert(s,cid,reason);
  return a;
}
function checkAlert(s,cid,reason){
  var n=ensure(s); var a=alertOf(s,cid); var c=cname(cid);
  a.level=levelOf(a.value);
  if(a.value>=40 && !a.flags.warn40){
    a.flags.warn40=true; n.stats.warnings=(n.stats.warnings||0)+1;
    pushFeed(s,'⚠️ [경계도 40] 중앙 정부 경고 — '+c+' 중앙 경계도 '+Math.round(a.value)+' ('+(reason||'방위군 월권')+')','warn');
    pushNews(s,{tag:'[경계]',cat:'politics',headline:'⚠️ '+c+' 중앙 경계도 40 — 방위군 월권 경고',body:'중앙 정부가 지방 방위군의 월권을 경고했다. 70 도달 시 세무조사·동원령 제한, 100 도달 시 국가 정규군(육·해·공)이 투입된다.',kind:'warn'});
    logLine(s,'경계도 40 경고 발동 — '+c,'warn');
  }
  if(a.value>=70 && !a.flags.sanction70){
    a.flags.sanction70=true; a.sanctionUntil=(s.clock||0)+90*DAY;
    n.stats.sanctionHits=(n.stats.sanctionHits||0)+1;
    pushFeed(s,'🚨 [경계도 70] 제재·조사 발동 — '+c+' 세무조사·동원령 제한 90일 (사업체 매출 -10%)','bad');
    pushNews(s,{tag:'[제재]',cat:'politics',headline:'🚨 '+c+' 정부, 지방 방위군 제재·세무조사 착수',body:'경계도 70 돌파 — 세무조사·동원령 제한(90일). 해당 국가 사업체 매출 -10%, 방위군 출동·징발·징집 제한.',kind:'bad'});
    logLine(s,'경계도 70 제재·조사 발동 — '+c,'bad');
  }
  if(a.value>=100 && !a.flags.intervention100){
    a.flags.intervention100=true;
    a.intervention={at:s.clock||0,resolved:false,result:null};
    n.stats.interventions=(n.stats.interventions||0)+1;
    pushFeed(s,'🪖 [경계도 100] 국가 정규군(육·해·공) 투입 — '+c+' 방위군 무단 행동 진압','bad');
    pushNews(s,{tag:'[긴급]',cat:'war',headline:'🪖 '+c+' 국가 정규군(육·해·공) 투입 — 방위군 진압 작전',body:'경계도 100 돌파. 정규군이 투입됐다. [결전] 승리·[정치 장악] 시 완화, 패배 시 방위군 지휘권 회수·벌금·명성 하락.',kind:'bad'});
    logLine(s,'경계도 100 국가 정규군 투입 — '+c,'bad');
  }
  return a;
}
function isSanctioned(s,cid){ var n=s.natB154; if(!n||!n.alert)return false; var a=n.alert[cid]; return !!(a && a.sanctionUntil && a.sanctionUntil>(s.clock||0)); }
function addScandal(s,name,penalty,days){
  var n=ensure(s); var f=null;
  try{ f=sim.ensureFamily?sim.ensureFamily(s):(s.family=s.family||{}); }catch(e){ f=s.family||(s.family={}); }
  if(!Array.isArray(f.scandals))f.scandals=[];
  n.stats.scandalSeq=(n.stats.scandalSeq||0)+1;
  f.scandals.push({id:'sc_nat154_'+n.stats.scandalSeq, kind:'nat154', name:name, at:s.clock||0, until:(s.clock||0)+days*DAY, penalty:penalty||6, status:'open'});
  if(f.scandals.length>12)f.scandals=f.scandals.slice(-12);
}
var INTERVENTION_MODES={fight:1,yield:1,politics:1};
function resolveIntervention(s,cid,mode){
  var n=ensure(s); if(!n)return fail('상태 없음');
  cid=cid||n.homeCountry; var a=alertOf(s,cid);
  if(!a.intervention||a.intervention.resolved)return fail('진행 중인 국가 정규군 투입이 없습니다');
  if(!INTERVENTION_MODES[mode])return fail('대응 방식 오류 (fight·yield·politics)');
  var p=s.player, c=cname(cid), t=templateOf(cid);
  if(mode==='politics'){
    if(!isRuler(s,cid)&&!isRuler(s,n.homeCountry))return fail('정치 장악(국가 원수·군 통수권) 상태에서만 가능합니다');
    a.value=20; a.level=levelOf(20); a.intervention.resolved=true; a.intervention.result='political'; a.intervention.resolvedAt=s.clock||0;
    a.flags.intervention100=false;
    if(n.overIntervention&&a.intervention.over){ n.overIntervention.active=false; n.overIntervention.exempt=true; }
    stanceAction(s,'interventionPolitics');
    pushFeed(s,'🕊️ '+c+' 정규군 투입 — 정치적 해결(통수권·정치 장악) · 경계도 20으로 완화','good');
    logLine(s,'정규군 투입 정치적 해결 — '+c,'good');
    return ok({result:'political',value:a.value,msg:'정치적 해결 — 경계도 20으로 완화'});
  }
  var overFight=!!a.intervention.over;
  if(mode==='yield'){
    if(overFight){
                                                                   
      var sr=_surrenderToState(s,'surrender');
      stanceAction(s,'interventionYield');
      return ok({result:'surrender',value:alertOf(s,cid).value,released:sr.released,troopsDisbanded:sr.troopsDisbanded,fine:sr.fine,msg:'항복·무장해제 — 무력 점령지 '+sr.released.length+'구역 무주지 회수 · 병력 '+sr.troopsDisbanded+'명 해산 · 벌금 '+fmtN(sr.fine)});
    }
    var fineY=Math.min(Math.round(Math.max(0,p.cash)*0.02),2000000000);
    if(fineY>0){ p.cash-=fineY; p.lifetime.spent+=fineY; ledger(s,'제재','[국가관] 정규군 투입 굴복 — 벌금',-fineY,[{k:'제재',t:c+' 정부 벌금·합의금 (굴복 조건)',a:-fineY}]); }
    a.value=55; a.level=levelOf(55); a.intervention.resolved=true; a.intervention.result='yield'; a.intervention.resolvedAt=s.clock||0;
    a.sanctionUntil=(s.clock||0)+60*DAY; a.flags.intervention100=false;
    stanceAction(s,'interventionYield');
    pushFeed(s,'🏳️ '+c+' 정규군 투입 — 굴복·벌금 '+fmtN(fineY)+' · 방위군 지휘권 유지 (제재 60일)','warn');
    logLine(s,'정규군 투입 굴복 — '+c+' 벌금 '+fmtN(fineY),'warn');
    return ok({result:'yield',value:a.value,fine:fineY,msg:'굴복 — 벌금 '+fmtN(fineY)+' · 제재 60일'});
  }
             
  var gs=guardList(s).filter(function(g){return g.countryId===cid;});
  var playerPower=familyPower(s)+gs.length*guardPower(s);
  var reg=overFight?regularPower(s)*8:regularPower(s);                                                               
  stanceAction(s,'interventionFight');
  if(playerPower>=reg){
    n.stats.interventionWins=(n.stats.interventionWins||0)+1;
    if(overFight){
      var sup=_suppressState(s);                                                 
      return ok({result:'win',suppressed:true,value:alertOf(s,cid).value,playerPower:playerPower,regularPower:reg,msg:'국가 제압 — 국가 진압군 격파! 점령지 유지·추가 확장 자유'});
    }
    a.value=45; a.level=levelOf(45); a.intervention.resolved=true; a.intervention.result='win'; a.intervention.resolvedAt=s.clock||0;
    a.flags.intervention100=false;
    pushFeed(s,'⚔️ '+c+' 국가 정규군 격파 — 방위군 지휘권 사수! 경계도 45로 완화','good');
    pushNews(s,{tag:'[전승]',cat:'war',headline:'⚔️ '+c+' 정규군 투입 격퇴 — 지방 방위군 승리',body:'방위군 지휘권을 사수하고 중앙 경계도가 45로 완화됐다.',kind:'good'});
    logLine(s,'정규군 투입 격퇴 — '+c,'good');
    return ok({result:'win',value:a.value,playerPower:playerPower,regularPower:reg,msg:'승리 — 경계도 45로 완화'});
  }
  if(overFight){
    var lost=_surrenderToState(s,'lose');
    return ok({result:'lose',value:alertOf(s,cid).value,playerPower:playerPower,regularPower:reg,released:lost.released,troopsDisbanded:lost.troopsDisbanded,fine:lost.fine,msg:'국가 진압전 패배 — 무력 점령지 '+lost.released.length+'구역 무주지 회수 · 병력 '+lost.troopsDisbanded+'명 해산 · 벌금 '+fmtN(lost.fine)+' · 경계도 초기화'});
  }
  a.value=55; a.level=levelOf(55); a.intervention.resolved=true; a.intervention.result='lose'; a.intervention.resolvedAt=s.clock||0;
  a.flags.intervention100=false;
  n.stats.interventionLosses=(n.stats.interventionLosses||0)+1;
  var removed=0;
  Object.keys(n.guard).forEach(function(gid){ var g=n.guard[gid]; if(g&&g.countryId===cid&&g.unlocked){ g.unlocked=false; g.confiscated=true; g.confiscatedAt=s.clock||0; removed++; } });
  var fine=Math.min(Math.round(Math.max(0,p.cash)*0.05),5000000000);
  if(fine>0){ p.cash-=fine; p.lifetime.spent+=fine; ledger(s,'제재','[국가관] 정규군 투입 패배 — 벌금',-fine,[{k:'제재',t:c+' 정부 벌금·피해 배상 (정규군 투입 패배)',a:-fine}]); }
  addScandal(s,c+' 정규군 투입 패배',6,180);
  pushFeed(s,'💥 '+c+' 국가 정규군에 패배 — 방위군 지휘권 '+removed+'개 회수 · 벌금 '+fmtN(fine)+' · 가문 명성 하락','bad');
  pushNews(s,{tag:'[패배]',cat:'war',headline:'💥 '+c+' 정규군 진압 성공 — 지방 방위군 지휘권 회수',body:'방위군 '+removed+'개가 무장해제되고 벌금 '+fmtN(fine)+'·가문 명성 하락(6)이 부과됐다.',kind:'bad'});
  logLine(s,'정규군 투입 패배 — '+c+' 지휘권 '+removed+'개 회수','bad');
  return ok({result:'lose',value:a.value,playerPower:playerPower,regularPower:reg,removed:removed,fine:fine,msg:'패배 — 방위군 지휘권 '+removed+'개 회수 · 벌금 '+fmtN(fine)});
}

                                                              
function gateOf(s,cid){
  var n=ensure(s); cid=String(cid||'');
  var g=n.gates[cid];
  if(!g||typeof g!=='object'){ g=n.gates[cid]={legal:{entered:false,enteredAt:0,visa:false,corp:false,localTroops:0},shadow:{invested:0,influence:0,exposure:0,exposed:false,exposedAt:0,frozenAmount:0,entryBanUntil:0,ops:0},war:{declaredAt:0,illegalAt:0,declared:false}}; }
  if(!g.legal)g.legal={entered:false,enteredAt:0,visa:false,corp:false,localTroops:0};
  if(!g.shadow)g.shadow={invested:0,influence:0,exposure:0,exposed:false,exposedAt:0,frozenAmount:0,entryBanUntil:0,ops:0};
  if(!g.war)g.war={declaredAt:0,illegalAt:0,declared:false};
  return g;
}
var REL_BARRIER={
  0:{cls:'적대',cost:3.2,risk:32},
  1:{cls:'적대',cost:2.6,risk:26},
  2:{cls:'중립',cost:1.0,risk:15},
  3:{cls:'우호',cost:0.7,risk:10},
  4:{cls:'우호',cost:0.5,risk:6}
};
function gateProfile(s,cid){
  var rel=diploRelOf(s,cid); var rb=REL_BARRIER[rel]||REL_BARRIER[2];
  var costMult=rb.cost; var n=s.natB154;
  if(n&&n.stance&&(n.stance.actions||0)>0){ costMult*=stanceMods(s).gateCostMult; }
  costMult=Math.round(costMult*100)/100;
  return {cid:cid,name:cname(cid),rel:rel,relName:diploNameOf(s,cid),relationClass:rb.cls,costMult:costMult,riskPerInvest:rb.risk,
    gate1Cost:Math.round(priceOf(s,20000000)*costMult),
    gate2Cost:Math.round(priceOf(s,30000000)*costMult),
    localRecruitCost:Math.round(priceOf(s,10000000)*costMult)};
}
function gate1(s,cid){
  var n=ensure(s), p=s.player; cid=String(cid||'');
  if(!CNAMES()[cid])return fail('국가를 선택하세요');
  if(cid===n.homeCountry)return fail('자국입니다 — 국경 3문은 외국에만 적용됩니다');
  var g=gateOf(s,cid);
  if(g.legal.entered)return fail('이미 합법 진입했습니다 ('+cname(cid)+' 현지 법인)');
  if(g.shadow.entryBanUntil>(s.clock||0))return fail('입국 금지 기간입니다 ('+Math.ceil((g.shadow.entryBanUntil-s.clock)/DAY)+'일 남음)');
  var prof=gateProfile(s,cid); var cost=prof.gate1Cost;
  if(p.cash<cost)return fail('자금 부족 (필요 '+fmtN(cost)+')');
  p.cash-=cost; p.lifetime.spent+=cost;
  ledger(s,'국가관','[국경 문①] '+cname(cid)+' 합법 진입 — 비자·현지 법인 설립',-cost,[{k:'국가관',t:cname(cid)+' 비자·영주권·현지 법인 설립 ('+prof.relationClass+' 장벽 ×'+prof.costMult+')',a:-cost}]);
  g.legal.entered=true; g.legal.enteredAt=s.clock||0; g.legal.visa=true; g.legal.corp=true; g.legal.localTroops=0;
  n.stats.gate1=(n.stats.gate1||0)+1;
  stanceAction(s,'gate1');
  pushFeed(s,'🛂 [국경 문①] '+cname(cid)+' 합법 진입 — 비자·현지 법인 설립 (본국 병력·방위군 반출 불가 · 현지에서 새로 육성)','good');
  logLine(s,'문① 합법 진입 — '+cname(cid),'good');
  return ok({cost:cost,cid:cid,msg:'문① 합법 진입 완료 — '+cname(cid)+' 현지 법인 설립 ('+fmtN(cost)+')'});
}
function localRecruit(s,cid){
  var n=ensure(s), p=s.player; cid=String(cid||'');
  var g=gateOf(s,cid);
  if(!g.legal.entered)return fail('문① 합법 진입(현지 법인) 후에만 현지 병력을 모집할 수 있습니다');
  if(g.legal.localTroops>=500)return fail('현지 병력 상한(500명) 도달');
  var prof=gateProfile(s,cid); var cost=prof.localRecruitCost;
  if(p.cash<cost)return fail('자금 부족 (필요 '+fmtN(cost)+')');
  p.cash-=cost; p.lifetime.spent+=cost;
  ledger(s,'국가관','[국경 문①] '+cname(cid)+' 현지 병력 모집 +20명',-cost,[{k:'국가관',t:cname(cid)+' 현지 모병·훈련 (현지 가문 육성)',a:-cost}]);
  g.legal.localTroops=clamp(g.legal.localTroops+20,0,500);
  stanceAction(s,'localRecruit');
  pushFeed(s,'🛂 '+cname(cid)+' 현지 병력 +20명 (보유 '+g.legal.localTroops+'명) — 본국 병력·방위군은 반출 불가','info');
  return ok({localTroops:g.legal.localTroops,cost:cost,msg:'현지 병력 +20명 (보유 '+g.legal.localTroops+'명)'});
}
function gate2(s,cid){
  var n=ensure(s), p=s.player; cid=String(cid||'');
  if(!CNAMES()[cid])return fail('국가를 선택하세요');
  if(cid===n.homeCountry)return fail('자국입니다 — 국경 3문은 외국에만 적용됩니다');
  var g=gateOf(s,cid);
  if(g.shadow.exposed)return fail('그림자 침투가 발각됐습니다 — 추방·입국 금지 상태 ('+cname(cid)+')');
  if(g.shadow.entryBanUntil>(s.clock||0))return fail('입국 금지 기간입니다 ('+Math.ceil((g.shadow.entryBanUntil-s.clock)/DAY)+'일 남음)');
  var prof=gateProfile(s,cid); var cost=prof.gate2Cost;
  if(p.cash<cost)return fail('자금 부족 (필요 '+fmtN(cost)+')');
  p.cash-=cost; p.lifetime.spent+=cost;
  ledger(s,'국가관','[국경 문②] '+cname(cid)+' 그림자 투자 — 로비·PMC·지분 인수',-cost,[{k:'국가관',t:cname(cid)+' 그림자 자금 (로비·PMC 계약·지분 인수 · '+prof.relationClass+' 리스크)',a:-cost}]);
  g.shadow.invested=Math.round((g.shadow.invested||0)+cost);
  var infGain=Math.max(4,Math.round(16-prof.rel*2));
  g.shadow.influence=clamp((g.shadow.influence||0)+infGain,0,100);
  var expGain=prof.riskPerInvest;
  if(n.stance&&(n.stance.actions||0)>0){ expGain=Math.round(expGain*stanceMods(s).exposeMult); }
  g.shadow.exposure=clamp((g.shadow.exposure||0)+expGain,0,200);
  g.shadow.ops=(g.shadow.ops||0)+1;
  n.stats.gate2=(n.stats.gate2||0)+1;
  stanceAction(s,'gate2');
  var exposed=false;
  if(g.shadow.exposure>=100 && !g.shadow.exposed){ expose(s,cid,'infiltration'); exposed=true; }
  pushFeed(s,'🕶️ [국경 문②] '+cname(cid)+' 그림자 침투 — 영향력 '+g.shadow.influence+' · 노출 '+g.shadow.exposure+'%'+(exposed?' → 🚨 발각!':''),exposed?'bad':'warn');
  logLine(s,'문② 그림자 침투 — '+cname(cid)+' (노출 '+g.shadow.exposure+'%)',exposed?'bad':'warn');
  return ok({cost:cost,exposed:exposed,influence:g.shadow.influence,exposure:g.shadow.exposure,cid:cid,
    msg:(exposed?'🚨 발각! 추방·현지 자산 동결·입국 금지 1년':'문② 그림자 침투 — 영향력 '+g.shadow.influence+' · 노출 '+g.shadow.exposure+'%')});
}
function expose(s,cid,why){
  var n=ensure(s), g=gateOf(s,cid);
  if(g.shadow.exposed)return;
  g.shadow.exposed=true; g.shadow.exposedAt=s.clock||0; g.shadow.exposure=100;
  var frozen=Math.round(g.shadow.invested||0);
  g.shadow.frozenAmount=(g.shadow.frozenAmount||0)+frozen;
  g.shadow.invested=0; g.shadow.influence=0;
  g.legal.entered=false; g.legal.visa=false; g.legal.corp=false; g.legal.localTroops=0;
  g.shadow.entryBanUntil=(s.clock||0)+365*DAY;
  var rel=diploRelOf(s,cid);
  try{ if(sim.diploSetRel)sim.diploSetRel(s,cid,Math.max(0,rel-1)); }catch(e){}
  n.stats.exposures=(n.stats.exposures||0)+1;
  stanceAction(s,'expose');
  pushFeed(s,'🚨 '+cname(cid)+' 그림자 침투 발각 — 추방 · 현지 자산 '+fmtN(frozen)+' 동결 · 입국 금지 1년 · 외교 악화','bad');
  pushNews(s,{tag:'[추방]',cat:'diplomacy',headline:'🚨 '+cname(cid)+', 그림자 침투 적발 — 추방·자산 동결·입국 금지',body:'로비·PMC·지분 인수망이 노출됐다. 현지 자산 '+fmtN(frozen)+' 동결, 입국 금지 365일, 외교 관계 악화.',kind:'bad'});
  logLine(s,'문② 발각 — '+cname(cid)+' 자산 '+fmtN(frozen)+' 동결','bad');
}
function gate3(s,cid){
  var n=ensure(s), p=s.player; cid=String(cid||'');
  if(!CNAMES()[cid])return fail('국가를 선택하세요');
  if(cid===n.homeCountry)return fail('자국입니다 — 국경 3문은 외국에만 적용됩니다');
  if(activeWarFor(s,cid))return fail('이미 '+cname(cid)+'와 전시 상태입니다');
  var g=gateOf(s,cid); var prof=gateProfile(s,cid);
  var ruler=isRuler(s,n.homeCountry);
  var prepCost=Math.round(priceOf(s,50000000)*prof.costMult);
  if(p.cash<prepCost)return fail('전쟁 준비 자금 부족 (필요 '+fmtN(prepCost)+')');
  p.cash-=prepCost; p.lifetime.spent+=prepCost;
  ledger(s,'국가관',(ruler?'[국경 문③] '+cname(cid)+' 전면전 선포 준비':'[국경 문③] '+cname(cid)+' 무력 국경 침범'),-prepCost,[{k:'국가관',t:cname(cid)+' '+(ruler?'전쟁 선포 동원·물자':'무력 국경 침범 강행군 준비')+' ('+prof.relationClass+' 장벽 ×'+prof.costMult+')',a:-prepCost}]);
  if(ruler){
    g.war.declared=true; g.war.declaredAt=s.clock||0;
    n.wars[cid]={cid:cid,startedAt:s.clock||0,until:(s.clock||0)+365*DAY,illegal:false,declared:true,intensity:1.0,lastTickDay:-1,tickDays:0};
    try{ if(sim.declareCountryWar)sim.declareCountryWar(s,cid); }catch(e){}
    applyWarShock(s,cid,false);
    stanceAction(s,'gate3declared');
    n.stats.warsDeclared=(n.stats.warsDeclared||0)+1;
    pushFeed(s,'⚔️ [국경 문③] '+cname(cid)+' 국가 단위 전면전 선포 — 중앙 정권·군 통수권 행사 · 전시경제 돌입','bad');
    pushNews(s,{tag:'[선전포고]',cat:'war',headline:'⚔️ '+cname(n.homeCountry)+' → '+cname(cid)+' 전면전 선포',body:'중앙 정권·군 통수권을 행사해 국가 단위 전면전을 선포했다. 교역 중단·외교 단절·전시경제 돌입.',kind:'bad'});
    logLine(s,'문③ 전면전 선포 — '+cname(cid),'bad');
    return ok({declared:true,illegal:false,cost:prepCost,cid:cid,msg:'전면전 선포 — '+cname(cid)+' ('+fmtN(prepCost)+')'});
  }
                                                      
  g.war.declaredAt=s.clock||0; g.war.illegalAt=s.clock||0; g.war.declared=false;
  n.wars[cid]={cid:cid,startedAt:s.clock||0,until:(s.clock||0)+365*DAY,illegal:true,declared:false,intensity:1.4,lastTickDay:-1,tickDays:0};
  try{ if(sim.declareCountryWar)sim.declareCountryWar(s,cid); }catch(e){}
  var ah=alertOf(s,n.homeCountry); ah.value=100; ah.level='intervention'; ah.flags.intervention100=true; ah.lastReason='무력 국경 침범'; ah.intervention={at:s.clock||0,resolved:true,result:'lose',both:true,resolvedAt:s.clock||0};
  var at=alertOf(s,cid); at.value=100; at.level='intervention'; at.flags.intervention100=true; at.lastReason='무력 국경 침범'; at.intervention={at:s.clock||0,resolved:true,result:'win',both:true,resolvedAt:s.clock||0};
  n.stats.interventions=(n.stats.interventions||0)+1;
  n.stats.illegalIncursions=(n.stats.illegalIncursions||0)+1;
  var removed=0;
  Object.keys(n.guard).forEach(function(gid){ var gg=n.guard[gid]; if(gg&&gg.countryId===n.homeCountry&&gg.unlocked){ gg.unlocked=false; gg.confiscated=true; gg.confiscatedAt=s.clock||0; removed++; } });
  var fine=Math.min(Math.round(Math.max(0,p.cash)*0.08),8000000000);
  if(fine>0){ p.cash-=fine; p.lifetime.spent+=fine; ledger(s,'제재','[국가관] 무력 국경 침범 — 양국 정규군 개입 벌금',-fine,[{k:'제재',t:cname(cid)+'·'+cname(n.homeCountry)+' 정규군 개입 피해 배상',a:-fine}]); }
  addScandal(s,'무력 국경 침범',6,180);
  stanceAction(s,'gate3illegal');
  applyWarShock(s,cid,true);
  pushFeed(s,'🚨 [국경 문③] 무력 국경 침범 — 양국 정규군 동시 개입 · 제재 · 전시경제 쇼크 (방위군 '+removed+'개 회수 · 벌금 '+fmtN(fine)+')','bad');
  pushNews(s,{tag:'[긴급]',cat:'war',headline:'🚨 무력 국경 침범 — '+cname(cid)+'·'+cname(n.homeCountry)+' 정규군 동시 개입',body:'중앙 정권·군 통수권 없이 국경을 무력 침범했다. 양국 정규군이 동시 개입해 지방 방위군을 무장해제하고 제재·전시경제 쇼크를 일으켰다.',kind:'bad'});
  logLine(s,'문③ 무력 국경 침범 → 양국 정규군 개입·제재·전시경제 쇼크','bad');
  return ok({declared:false,illegal:true,cost:prepCost,removed:removed,fine:fine,cid:cid,msg:'무력 국경 침범 — 양국 정규군 동시 개입·제재·전시경제 쇼크 (방위군 '+removed+'개 회수 · 벌금 '+fmtN(fine)+')'});
}
                                
function attackGuard(s,regionId,troops){
  var n=ensure(s); if(!n)return null;
  var reg=REGIONS()[regionId]; if(!reg)return null;
  if(reg.countryId===n.homeCountry)return null;
  var cid=reg.countryId;
  if(activeWarFor(s,cid))return null;                                           
  var g=gateOf(s,cid);
  var c=cname(cid);
  if(g.shadow.exposed)return '국경 3문 — '+c+' 그림자 침투 발각·추방·입국 금지 상태입니다';
  if(g.shadow.influence>=30 && !(g.shadow.entryBanUntil>(s.clock||0))){
                               
    g.shadow.exposure=clamp((g.shadow.exposure||0)+12,0,200);
    n.stats.shadowOps=(n.stats.shadowOps||0)+1;
    if(g.shadow.exposure>=100) expose(s,cid,'pmc');
    return null;
  }
  if(g.legal.entered)return '국경 3문 — 합법 진입(문①)으로는 본국 병력·시·도 방위군을 반출할 수 없습니다. 현지에서 새로 육성한 현지 병력만 사용할 수 있습니다';
  return '국경 3문 — 본국 병력·시·도 방위군은 국경을 넘을 수 없습니다. 문① 합법·현지 시작, 문② 그림자 침투(PMC), 또는 통수권 확보 후 문③ 전면전을 이용하세요';
}
function buyCostMult(s,reg){
  if(!reg)return 1;
  var n=s.natB154; if(!n||n.v!==154)return 1;
  if(reg.countryId===n.homeCountry)return 1;
  var g=n.gates[reg.countryId], w=n.wars[reg.countryId];
  if(!g&&!w)return 1;                                                       
  var rel=diploRelOf(s,reg.countryId);
  var m=rel<=1?1.25:(rel===2?1.05:(rel===3?0.95:0.9));
  if(g&&g.legal&&g.legal.entered)m*=0.9;
  if(g&&g.shadow&&g.shadow.exposed)m*=1.3;
  if(w&&(w.until||0)>(s.clock||0))m*=1.5;
  return Math.round(m*1000)/1000;
}

                                                        
function activeWarFor(s,cid){ var n=s.natB154; if(!n||!n.wars)return null; var w=n.wars[cid]; if(!w)return null; if((w.until||0)<=(s.clock||0))return null; return w; }
function activeWars(s){ var n=s.natB154; var out=[]; if(!n||!n.wars)return out; var now=s.clock||0; Object.keys(n.wars).forEach(function(cid){ var w=n.wars[cid]; if(w&&(w.until||0)>now)out.push(w); }); return out; }
function bizRevMult(s,b,bt,ops){
  var n=s.natB154; if(!n||n.v!==154)return 1;
  var m=1;
  var reg=REGIONS()[b&&b.regionId];
  var cid=reg?reg.countryId:n.homeCountry;
  if((n.mobilization||0)>0) m*=(1-0.15*clamp(n.mobilization,0,1));                                             
  var maxI=0; var ws=activeWars(s);
  if(ws.length){ for(var wi=0;wi<ws.length;wi++){ maxI=Math.max(maxI,clamp(ws[wi].intensity||1,0,2)); } }
  else { var wl=activeWarFor(s,cid); if(wl) maxI=clamp(wl.intensity||1,0,2); }
  if(maxI>0) m*=(1-0.08*maxI);                                                                              
  if(isSanctioned(s,cid)) m*=(0.90+((n.stance&&(n.stance.actions||0)>0)?stanceMods(s).sanctionResist:0));                     
  if(n.stance&&(n.stance.actions||0)>0){ var sm=stanceMods(s); m*=(cid===n.homeCountry?sm.bizHome:sm.bizForeign); }              
  var oe=overextension(s);
  if(oe.intlSanction) m*=0.88;                                                                              
  return m===1?1:clamp(Math.round(m*10000)/10000,0.4,1.3);
}
function regionIncMult(s,reg){
  var n=s.natB154; if(!n||n.v!==154)return 1;
  var m=1;
  if(n.stance&&(n.stance.actions||0)>0 && reg && reg.countryId===n.homeCountry) m*=stanceMods(s).regionInc;
  if(reg && reg.countryId===n.homeCountry && reg.sidoId){
    var o=overextension(s);
    if(o.count>0){
      for(var i=0;i<o.sidos.length;i++){ if(String(o.sidos[i].code)===String(reg.sidoId)){ m*=(1-o.taxLossPct); break; } }
    }
  }
  return m===1?1:clamp(Math.round(m*10000)/10000,0.05,1.3);
}
function applyWarShock(s,cid,illegal){
  var n=ensure(s); var mult=illegal?1.5:1.0; var hc=n.homeCountry;
  try{ if(s.fx&&s.fx.USD) s.fx.USD.rate=Math.round(s.fx.USD.rate*(1+0.03*mult)*100)/100; }catch(e){}
  try{ if(s.econ){ s.econ.bondPrice=clamp(r2((+s.econ.bondPrice||100)*(1-0.03*mult)),50,250); s.econ.bondYield=clamp(r2((+s.econ.bondYield||3.5)+0.6*mult),0.2,15); } }catch(e){}
  try{ if(s.futures){ if(s.futures.gold)s.futures.gold.price=Math.max(0.01,r2(s.futures.gold.price*(1+0.04*mult))); if(s.futures.oil)s.futures.oil.price=Math.max(0.01,r2(s.futures.oil.price*(1+0.05*mult))); } }catch(e){}
                                         
  try{
    var list=sim.stockTradeList?sim.stockTradeList(s,{allMarkets:true}):[];
    for(var i=0;i<list.length;i++){
      var st=list[i], mk=s.stocks&&s.stocks[st.id]; if(!mk||mk.halted||mk.delisted)continue;
      var sec=st.sector||''; var pct=0;
      if(sec==='건설·조선·방산'||sec==='건설'||sec==='금속')pct=0.02*mult;
      else if(sec==='금융·은행·보험'||sec==='금융')pct=-0.022*mult;
      else if(sec==='반도체'||sec==='자동차·모빌리티'||sec==='화학·철강·소재')pct=-0.02*mult;
      else pct=-0.01*mult;
      mk.price=Math.max(0.01,r2(mk.price*(1+pct)));
    }
  }catch(e){}
                                
  try{
    ownedOf(s).forEach(function(reg){ if(reg.countryId!==hc)return; var rs=s.regions[reg.id]; if(!rs)return; rs.priceMult=clamp(Math.round((rs.priceMult||1)*(1-0.015*mult)*1000)/1000,0.5,4); });
  }catch(e){}
}
function warDaily(s){
  var n=ensure(s); var now=s.clock||0; var di=dayIdxOf(now); var hc=n.homeCountry;
  Object.keys(n.wars).forEach(function(cid){
    var w=n.wars[cid]; if(!w)return;
    if((w.until||0)<=now){ endWar(s,cid,'timeout'); return; }
    if(w.lastTickDay===di)return; w.lastTickDay=di; w.tickDays=(w.tickDays||0)+1;
    var inten=clamp(nz(w.intensity,1),0,2);
    try{ if(s.fx&&s.fx.USD) s.fx.USD.rate=Math.round(s.fx.USD.rate*(1+0.0008*inten)*100)/100; }catch(e){}
    try{ if(s.econ){ s.econ.bondPrice=clamp(r2(s.econ.bondPrice*(1-0.0008*inten)),50,250); s.econ.bondYield=clamp(r2((+s.econ.bondYield||3.5)+0.02*inten),0.2,15); } }catch(e){}
    try{ if(s.futures){ if(s.futures.gold)s.futures.gold.price=Math.max(0.01,r2(s.futures.gold.price*(1+0.001*inten))); if(s.futures.oil)s.futures.oil.price=Math.max(0.01,r2(s.futures.oil.price*(1+0.0012*inten))); } }catch(e){}
    try{
      ownedOf(s).forEach(function(reg){ if(reg.countryId!==hc)return; var rs=s.regions[reg.id]; if(!rs)return; rs.priceMult=clamp(r2((rs.priceMult||1)*(1-0.0015*inten)),0.5,4); });
    }catch(e){}
    if(w.tickDays>1 && w.tickDays%14===0){
      pushNews(s,{tag:'[전시]',cat:'war',headline:'💥 '+cname(hc)+'↔'+cname(cid)+' 전선 교착 — 방산·조선 강세, 금융·수출주 약세',body:'전쟁 장기화로 국채 금리·환율이 오르고 방산주로 자금이 몰린다.',effects:{sector:{name:'건설·조선·방산',pct:0.012}},kind:'warn'});
    }
  });
}
function endWar(s,cid,reason){
  var n=ensure(s); cid=String(cid||'');
  var w=n.wars[cid]; if(!w)return fail('진행 중인 전시가 없습니다');
  delete n.wars[cid];
  if(!activeWars(s).length){ n.mobilization=0; n.lastConscriptAt=0; }
  try{
    var e=sim.ensureExt?sim.ensureExt(s):null;
    if(e&&e.diplo&&e.diplo.countryWars&&e.diplo.countryWars[cid]){
      delete e.diplo.countryWars[cid];
      var r=sim.extradRecord?sim.extradRecord(s,cid):null;
      if(r){ r.warAt=0; r.ultimatumAt=0; r.refusals=0; r.peaceAt=s.clock||0; r.relation=30; }
      if(sim.diploSetRel)sim.diploSetRel(s,cid,1);
      if(s.player&&s.player.flags&&s.player.flags.countryWar===cid)s.player.flags.countryWar=null;
    }
  }catch(e){}
  var why=reason==='truce'?'휴전 협정':(reason==='timeout'?'전쟁 종료':'전쟁 종료');
  pushFeed(s,'🕊️ '+cname(cid)+' '+why+(w.illegal?' (무력 침범 종결)':'')+' — 전시경제 정상화 · 총동원 해제','info');
  logLine(s,why+' — '+cname(cid),'info');
  return ok({cid:cid,reason:reason,msg:why+' — '+cname(cid)+' · 전시경제 정상화'});
}
function conscript(s){
  var n=ensure(s), p=s.player;
  if(!activeWars(s).length)return fail('전시(전면전·무력 침범) 상태에서만 징집·예비군 소집이 가능합니다');
  var a=alertOf(s,n.homeCountry);
  if(a.sanctionUntil>(s.clock||0))return fail('경계도 70 제재 — 동원령 제한 중입니다 ('+Math.ceil((a.sanctionUntil-s.clock)/DAY)+'일)');
  if(n.mobilization>=1)return fail('이미 전시 총동원 상태입니다');
  var cdLeft=Math.ceil(((n.lastConscriptAt||0)+30*DAY-(s.clock||0))/DAY);
  if(cdLeft>0)return fail('동원령 쿨다운 '+cdLeft+'일');
  p.troops=(p.troops||0)+100;
  n.mobilization=clamp(r2((n.mobilization||0)+0.25),0,1);
  n.lastConscriptAt=s.clock||0;
  n.stats.conscriptions=(n.stats.conscriptions||0)+1;
  stanceAction(s,'conscript');
  var lossPct=Math.round(15*n.mobilization);
  pushFeed(s,'🪖 동원령 — 예비군·징집 +100명 · 사업장 인력 이탈 (가동률 -'+lossPct+'%) · 총동원 '+Math.round(n.mobilization*100)+'%','warn');
  logLine(s,'동원령 발동 — 총동원 '+Math.round(n.mobilization*100)+'%','warn');
  return ok({troops:100,mobilization:n.mobilization,revMult:Math.round((1-0.15*n.mobilization)*1000)/1000,msg:'동원령 — 병력 +100 · 사업장 가동률 -'+lossPct+'%'});
}
var CRISIS_KINDS={
  territorial:{label:'영토 분쟁',fx:0.012,oil:0.03,gold:0.025,sector:{name:'건설·조선·방산',pct:0.015}},
  resource:{label:'자원·공급망 위기',fx:0.010,oil:0.045,gold:0.02,sector:{name:'화학·철강·소재',pct:-0.015}},
  diplomatic:{label:'외교 대립',fx:0.008,oil:0.015,gold:0.02,sector:{name:'금융·은행·보험',pct:-0.015}}
};
function crisisDaily(s,d){
  var n=ensure(s); var now=s.clock||0; var c=n.crisis;
  if(c.active){
    if(now>=c.active.until){
      var was=c.active; c.active=null;
      pushFeed(s,'🌐 지정학 위기 진정 — '+cname(was.a)+'↔'+cname(was.b)+' ('+((CRISIS_KINDS[was.kind]||{}).label||was.kind)+') 종료 · 시장 안정','info');
      logLine(s,'지정학 위기 종료 — '+cname(was.a)+'↔'+cname(was.b),'info');
    }
    return;
  }
  if(now<c.nextAt)return;
  if(activeWars(s).length)return;
  var pool=['us','cn','jp','de','gb','fr','in','br','ru','tr','sa','ir','au','ca','vn'];
  var avail=pool.filter(function(x){return !!CNAMES()[x];});
  if(avail.length<2){ c.nextAt=now+120*DAY; return; }
  var seed=(s.universe&&s.universe.seed)||2026;
  c.seq=(c.seq||0)+1;
  var h=hashInt('natcrisis|'+seed+'|'+c.seq+'|'+dayIdxOf(now));
  var a=avail[h%avail.length], b=avail[(h>>>3)%avail.length];
  if(a===b)b=avail[(avail.indexOf(a)+1)%avail.length];
  var kinds=['territorial','resource','diplomatic']; var kind=kinds[(h>>>6)%3];
  var dur=18+((h>>>9)%22);
  c.active={id:'cr'+c.seq,a:a,b:b,kind:kind,startedAt:now,until:now+dur*DAY,homeInvolved:(a===n.homeCountry||b===n.homeCountry),label:(CRISIS_KINDS[kind]||{}).label||kind};
  c.history.unshift({id:c.active.id,a:a,b:b,kind:kind,at:now,until:c.active.until}); if(c.history.length>12)c.history.length=12;
  n.stats.crises=(n.stats.crises||0)+1;
  c.nextAt=now+(120+((h>>>12)%120))*DAY;
  var kd=CRISIS_KINDS[kind]||CRISIS_KINDS.diplomatic;
  try{ if(s.fx&&s.fx.USD)s.fx.USD.rate=Math.round(s.fx.USD.rate*(1+kd.fx)*100)/100; }catch(e){}
  try{ if(s.futures){ if(s.futures.gold)s.futures.gold.price=Math.max(0.01,r2(s.futures.gold.price*(1+kd.gold))); if(s.futures.oil)s.futures.oil.price=Math.max(0.01,r2(s.futures.oil.price*(1+kd.oil))); } }catch(e){}
  try{ if(s.econ){ s.econ.bondPrice=clamp(r2(s.econ.bondPrice*0.99),50,250); s.econ.bondYield=clamp(r2((+s.econ.bondYield||3.5)+0.15),0.2,15); } }catch(e){}
  pushNews(s,{tag:'[지정학]',cat:'diplomacy',headline:'🌍 '+cname(a)+'↔'+cname(b)+' '+kd.label+' — 시장 긴장 고조',body:'지역 분쟁·외교 대립이 '+dur+'일간 이어질 전망이다. 환율·금·원유 상승, 위험자산 약세.',effects:{sector:kd.sector},kind:'warn'});
  logLine(s,'지정학 위기 발발 — '+cname(a)+'↔'+cname(b)+' '+kd.label,'warn');
  try{
    var gs=sim.ensureGeoState?sim.ensureGeoState(s):null;
    if(gs&&Array.isArray(gs.geoLog)){ gs.geoLog.unshift({at:now,kind:'crisis',cid:a,text:'지정학 위기 — '+cname(a)+'↔'+cname(b)+' '+kd.label}); if(gs.geoLog.length>30)gs.geoLog.length=30; }
  }catch(e){}
}

                                                                            
function friendlyMayor(s,code,elPre){
  var codeS=String(code||'');
  try{
    var el=(elPre!==undefined)?elPre:(sim.electSync?sim.electSync(s):null);                                                          
    var u=el&&el.units?el.units['sido:'+codeS]:null;
    var o=u&&u.official;
    if(o && (o.side==='my'||o.kind==='sub'||o.kind==='self')) return {name:o.name||s.player.name,kind:o.kind||'elected',side:o.side||'my',subUid:o.subUid||null,via:'elect'};
  }catch(e){}
  try{
    var p=s.player, off=p&&p.pol&&p.pol.office;
    if(off && off.type==='local' && (!off.until || s.clock<=off.until)){
      var rg=off.regionId&&REGIONS()[off.regionId];
      if(rg && String(rg.sidoId)===codeS) return {name:p.name,kind:'office-local',side:'my',via:'office'};
    }
  }catch(e){}
  return null;
}
                                                                              
function syncMilOcc(s){
  var n=ensure(s); if(!n)return n;
  var owned=ownedOf(s); var known=n.knownOwned||(n.knownOwned={}); var legacy=n.legacyOwned||(n.legacyOwned={});
  var seen={};
  for(var i=0;i<owned.length;i++){
    var id=owned[i].id; seen[id]=1;
    if(known[id])continue;
    known[id]=1;
    var rs=s.regions&&s.regions[id]; if(!rs)continue;
    var legal=(typeof rs.basis==='number'&&isFinite(rs.basis)&&rs.basis>0);
    if(legal)continue;                                                                      
    if(legacy[id])continue;                                                       
    rs.milOcc154={at:s.clock||0};                                                            
  }
  Object.keys(known).forEach(function(k){
    if(seen[k])return;
    delete known[k];
    if(legacy[k])delete legacy[k];
    var rs2=s.regions&&s.regions[k]; if(rs2&&rs2.milOcc154)delete rs2.milOcc154;
  });
  return n;
}
function sidoOwnedStats(s){
  syncMilOcc(s);
  var out=[]; var SID=(W().SIDOS||[]); var R=REGIONS();
                                                                                                        
  var elS=null, elSDone=false;
  for(var i=0;i<SID.length;i++){
    var sd=SID[i]; var ids=sd.regionIds||[]; var owned=0, total=0, mil=0;
    for(var j=0;j<ids.length;j++){
      var r=R[ids[j]]; if(!r||r.aliasOnly)continue; total++;
      var st=s.regions&&s.regions[ids[j]];
      if(st&&st.owner==='me'){ owned++; if(st.milOcc154)mil++; }
    }
    if(owned>0){ if(!elSDone){elSDone=true;try{elS=sim.electSync?sim.electSync(s):null;}catch(eSel161){elS=null;}} out.push({code:String(sd.code),name:sd.name,short:sd.shortName||sd.name,owned:owned,milOcc:mil,total:total,mayor:friendlyMayor(s,sd.code,elS)}); }
  }
  return out;
}
var OVER_TABLE={
  0:{upkeep:1,taxLoss:0,alertMult:1},
  1:{upkeep:1.0,taxLoss:0.10,alertMult:1.0},
  2:{upkeep:2.2,taxLoss:0.25,alertMult:2.0},
  3:{upkeep:4.0,taxLoss:0.50,alertMult:3.5},
  4:{upkeep:6.5,taxLoss:0.75,alertMult:5.0}
};
var _inOver=0;
function overextension(s){
  var n=ensure(s);
  var rows=sidoOwnedStats(s);
                                                                 
  var unlegit=rows.filter(function(r){return r.milOcc>0 && !r.mayor;});
  var legit=rows.filter(function(r){return !!r.mayor;});
  var legalOnly=rows.filter(function(r){return r.milOcc===0 && !r.mayor;});
  var count=unlegit.length;
  var tier=count>=4?4:count;
  var t=OVER_TABLE[tier]||OVER_TABLE[0];
  var upkeepMult=tier>=4?Math.round((6.5+(count-4)*1.5)*100)/100:t.upkeep;
  var unrest=count>=4?'collapse':(count===3?'wave':(count===2?'intervention':(count===1?'protest':'none')));
  var halfCount=0;
  for(var hi=0;hi<unlegit.length;hi++){ if(unlegit[hi].total>0 && (unlegit[hi].milOcc/unlegit[hi].total)>=0.5) halfCount++; }
                                                                   
  var needIntervene=(count>=2 && halfCount>=2);
  var val={count:count,tier:tier,halfCount:halfCount,needIntervention:needIntervene,
    sidos:unlegit.map(function(r){return {code:r.code,name:r.name,short:r.short,owned:r.owned,milOcc:r.milOcc,total:r.total,rate:r.total>0?Math.round(r.milOcc/r.total*1000)/1000:0};}),
    legitSidos:legit.map(function(r){return {code:r.code,name:r.name,short:r.short,owned:r.owned,mayorName:(r.mayor&&r.mayor.name)||''};}),
    legalOnlySidos:legalOnly.map(function(r){return {code:r.code,name:r.name,short:r.short,owned:r.owned};}),
    upkeepMult:upkeepMult,taxLossPct:t.taxLoss,alertMult:t.alertMult,unrest:unrest,
    intlSanction:count>=4,capitalFlight:count>=4,earlyIntervention:needIntervene,immediateIntervention:needIntervene,
    monthlyAlertBase:count>0?6:0,
    overIntervention:!!(n.overIntervention&&n.overIntervention.active),stateSuppressed:!!n.stateSuppressed};
  if(!_inOver && n.overIntervention && (!!n.overIntervention.active)!==needIntervene){
    _inOver++; try{ syncOverIntervention(s,count,needIntervene); }catch(e){} _inOver--;
    val.overIntervention=!!(n.overIntervention&&n.overIntervention.active);
  }
  return val;
}
function syncOverIntervention(s,count,need){
  var n=ensure(s); var hc=n.homeCountry; var a=alertOf(s,hc);
  if(!n.overIntervention)n.overIntervention={active:false,since:0};
  if(need && !n.overIntervention.active){
    if(n.stateSuppressed)return false;                                             
    if(hasCommandAuthority(s))return false;                                             
    if(n.overIntervention.cooldownUntil && n.overIntervention.cooldownUntil>(s.clock||0))return false;
    n.overIntervention={active:true,since:s.clock||0,count:count};
    n.stats.overInterventions=(n.stats.overInterventions||0)+1;
    a.flags.intervention100=false;
    a.value=100; a.lastReason='국가 진압전 — 무력 점령 '+count+'개 시·도 (2곳+ 50% 돌파 · 괘씸죄)';
    checkAlert(s,hc,a.lastReason);
    if(a.intervention){ a.intervention.over=true; a.intervention.kind='suppression'; }
    pushFeed(s,'🚨 [국가 진압전] 군정 과부하 '+count+'개 시·도(2곳+ 무력 점령률 50%↑) — 괘씸죄(체제 도전)로 국가가 전면 진압전 선포! 압도적 국군 전력('+Math.round(regularPower(s)*8)+') 출동 — 패배·[항복/무장해제] 시 무력 점령지 전체 무주지 회수·병력 해산·경계도 초기화 / 승리 시 국가 제압','bad');
    pushNews(s,{tag:'[국가 진압전]',cat:'war',headline:'🚨 국가 진압전 선포 — 무력 점령 '+count+'개 시·도 (괘씸죄·체제 도전)',body:'시·도지사 없이 무력으로 점령한 시·도가 '+count+'곳이고 그중 2곳 이상의 점령률이 50%를 넘었다. 국가는 체제 도전으로 규정하고 전면 진압전을 선포, 정규군(육·해·공)을 투입했다. 패배·항복 시 무력 점령지 전체를 무주지로 회수한다. 합법 매입 땅은 보호된다.',kind:'bad'});
    logLine(s,'국가 진압전 선포 — 무력 점령 '+count+'개 시·도 (괘씸죄)','bad');
    return true;
  }
  if(!need && n.overIntervention.active){
    n.overIntervention.active=false; n.overIntervention.clearedAt=s.clock||0; n.stats.overReliefs=(n.stats.overReliefs||0)+1;
    if(a.intervention && !a.intervention.resolved){ a.intervention.resolved=true; a.intervention.result='relief'; a.intervention.resolvedAt=s.clock||0; }
    if(a.value>35){ a.value=35; a.level=levelOf(35); }
    a.flags.intervention100=false;
    pushFeed(s,'🕊️ 군정 과부하 해소('+count+'개 시·도) — 국가 정규군 개입 철회 · 중앙 경계도 35로 완화','good');
    pushNews(s,{tag:'[해제]',cat:'politics',headline:'🕊️ 군정 과부하 해소 — 국가 정규군 개입 철회',body:'무력 점령 시·도가 '+count+'곳으로 줄어 정부가 정규군 개입을 철회했다.',kind:'good'});
    logLine(s,'군정 과부하 해소 — 개입 철회 ('+count+'개)','good');
    return true;
  }
  return false;
}
function overRegularPower(s){ var n=s.natB154; var m=(n&&n.overIntervention&&n.overIntervention.active)?8:1; return regularPower(s)*m; }
                                                                                                          
function _releaseMilOccSido(s,sidoCode,list){
  var n=ensure(s); var sd=(W().SIDO_MAP||{})[sidoCode]; if(!sd)return 0;
  var cnt=0;
  (sd.regionIds||[]).forEach(function(id){
    var st=s.regions[id]; if(!st||st.owner!=='me'||!st.milOcc154)return;                          
    var reg=REGIONS()[id];
    st.owner='neutral'; st.support=0; st.troops=Math.round((reg&&reg.guard)||20); st.awaitDispose=false; st.prevOwner=null; st.basis=0;
    delete st.milOcc154;
    if(n.knownOwned)delete n.knownOwned[id];
    cnt++; if(list)list.push(id);
  });
  return cnt;
}
function _clearExcessMilOcc(s){
  var rows=sidoOwnedStats(s);
  var unlegit=rows.filter(function(r){return r.milOcc>0 && !r.mayor;});
  unlegit.sort(function(a,b){ return ((b.milOcc/b.total)-(a.milOcc/a.total))||(b.milOcc-a.milOcc); });
  var released=[], names=[];
  for(var i=1;i<unlegit.length;i++){ var c=_releaseMilOccSido(s,unlegit[i].code,released); if(c>0)names.push(unlegit[i].name); }
  if(released.length){ var n=ensure(s); n.stats.abandonedRegions=(n.stats.abandonedRegions||0)+released.length; }
  return {released:released,names:names,count:Math.max(0,unlegit.length-1)};
}
function _clearAllMilOcc(s){
  var n=ensure(s); var rel=[]; var keys=Object.keys(s.regions||{});
  for(var i=0;i<keys.length;i++){
    var st=s.regions[keys[i]]; if(!st||st.owner!=='me'||!st.milOcc154)continue;                           
    var reg=REGIONS()[keys[i]];
    st.owner='neutral'; st.support=0; st.troops=Math.round((reg&&reg.guard)||20); st.awaitDispose=false; st.prevOwner=null; st.basis=0;
    delete st.milOcc154; if(n.knownOwned)delete n.knownOwned[keys[i]];
    rel.push(keys[i]);
  }
  return rel;
}
function _confiscateAllOwned(s){
                                                                                                               
  var n=ensure(s); var hc=n.homeCountry; var rel=[]; var keys=Object.keys(s.regions||{});
  for(var i=0;i<keys.length;i++){
    var st=s.regions[keys[i]]; if(!st||st.owner!=='me')continue;
    var reg=REGIONS()[keys[i]]; var cid=reg?reg.countryId:hc; if(cid!==hc)continue;
    st.owner='neutral'; st.support=0; st.troops=Math.round((reg&&reg.guard)||20); st.awaitDispose=false; st.prevOwner=null; st.basis=0;
    delete st.milOcc154; if(n.knownOwned)delete n.knownOwned[keys[i]]; if(n.legacyOwned)delete n.legacyOwned[keys[i]];
    rel.push(keys[i]);
  }
  return rel;
}
function _surrenderToState(s,why){
  var n=ensure(s); var p=s.player; var hc=n.homeCountry; var a=alertOf(s,hc);
  var rel=_confiscateAllOwned(s);
  var troopsDisbanded=Math.max(0,Math.floor(p.troops||0)); p.troops=0;
  var fine=Math.min(Math.round(Math.max(0,p.cash)*(why==='surrender'?0.08:0.05)),8000000000);
  if(fine>0){ p.cash-=fine; p.lifetime.spent+=fine; ledger(s,'제재','[국가 진압전] 패배·항복 — 벌금',-fine,[{k:'제재',t:'국가 진압전 벌금·피해 배상 (무력 점령지 회수·병력 해산)',a:-fine}]); }
  addScandal(s,'국가 진압전 패배',6,180);
  n.stats.interventionLosses=(n.stats.interventionLosses||0)+1;
  var removed=0;
  Object.keys(n.guard).forEach(function(gid){ var g=n.guard[gid]; if(g&&g.countryId===hc&&g.unlocked){ g.unlocked=false; g.confiscated=true; g.confiscatedAt=s.clock||0; removed++; } });
  if(n.overIntervention){ n.overIntervention.active=false; n.overIntervention.endedAt=s.clock||0; n.overIntervention.endKind=(why==='surrender'?'surrender':'lose'); n.overIntervention.cooldownUntil=(s.clock||0)+365*DAY; }                                                         
  a.value=0; a.level='calm'; a.flags={warn40:false,sanction70:false,intervention100:false}; a.sanctionUntil=0;
  if(a.intervention){ a.intervention.resolved=true; a.intervention.result=(why==='surrender'?'surrender':'lose'); a.intervention.resolvedAt=s.clock||0; }
  var whyTxt=(why==='surrender'?'항복·무장해제':'패배');
  pushFeed(s,'💥 [국가 진압전] '+whyTxt+' — 해당 국가 내 내 소유 영토 '+rel.length+'구역 전체(무력 점령지+경매·공매·매입지 포함) 무주지 회수 · 병력 '+troopsDisbanded+'명 해산 · 방위군 지휘권 '+removed+'개 회수 · 벌금 '+fmtN(fine)+' · 명성 하락 · 중앙 경계도 초기화','bad');
  pushNews(s,{tag:'[진압 완료]',cat:'war',headline:'💥 국가 진압전 종전 — 내 소유 영토 '+rel.length+'구역 일괄 무주지 회수',body:'국가가 체제 도전 세력을 진압했다. 무력 점령지는 물론 경매·공매·일반 매입으로 취득한 땅까지 해당 국가 내 내 소유 영토 '+rel.length+'구역 전체가 무주지로 회수되고 병력이 해산됐으며 벌금·명성 하락·중앙 경계도 초기화가 적용됐다. (보호 예외 없음)',kind:'bad'});
  logLine(s,'국가 진압전 '+whyTxt+' — 소유 영토 '+rel.length+'구역 전체 무주지 회수','bad');
  return {released:rel,troopsDisbanded:troopsDisbanded,fine:fine,guardsRemoved:removed};
}
function _suppressState(s){
  var n=ensure(s); var p=s.player; var hc=n.homeCountry; var a=alertOf(s,hc);
  n.stateSuppressed={at:s.clock||0,country:hc};
  if(n.overIntervention){ n.overIntervention.active=false; n.overIntervention.defeated=true; n.overIntervention.suppressedAt=s.clock||0; n.overIntervention.cooldownUntil=(s.clock||0)+365*DAY; }                                
  n.stats.stateSuppressed=(n.stats.stateSuppressed||0)+1;
  a.value=20; a.level=levelOf(20); a.flags.intervention100=false;
  if(a.intervention){ a.intervention.resolved=true; a.intervention.result='win'; a.intervention.resolvedAt=s.clock||0; }
  try{ p.flags=p.flags||{}; p.flags.natB154StateSuppressed=true; }catch(e){}
  pushFeed(s,'👑 [국가 제압] 국가 진압군(육·해·공) 격파 — 무력 점령지 유지 · 추가 확장 계속 가능 · 다음 선거/통수권 루트로!','good');
  pushNews(s,{tag:'[국가 제압]',cat:'war',headline:'👑 국가 제압 — 국가 진압군 격파! 무력 점령지 유지·추가 확장',body:'시·도지사 없이 무력 점령한 영토를 지켜냈다. 국가 진압군을 짓누르고 “국가 제압” 상태에 들어갔다. 추가 확장이 계속 가능하며 다음 선거·통수권 루트로 이어진다.',kind:'good'});
  logLine(s,'국가 제압 — 정규군 격파 · 추가 확장 자유','good');
  return true;
}
function abandonOver(s){
  var n=ensure(s); var o=overextension(s);
  if(n.overIntervention && n.overIntervention.active){
                                                 
    var r=_surrenderToState(s,'surrender');
    pushFeed(s,'🏳️ [항복/무장해제] 무력 점령지 '+r.released.length+'구역 전체 무주지 회수 — 국가 진압전 개입 해제','warn');
    return ok({abandoned:r.released,count:overextension(s).count,surrender:true,troopsDisbanded:r.troopsDisbanded,fine:r.fine,msg:'항복·무장해제 — 무력 점령지 '+r.released.length+'구역 무주지 회수 · 병력 '+r.troopsDisbanded+'명 해산 · 경계도 초기화'});
  }
  if(o.count<=1)return fail('초과 점령지가 없습니다 (무력 점령 시·도 '+o.count+'곳)');
  var clr=_clearExcessMilOcc(s);
  var after=overextension(s);
  pushFeed(s,'🏳️ [초과 점령지 포기/국가 반환] '+clr.released.length+'개 구역 무주지 회수 ('+clr.names.join(', ')+') — 무력 점령 '+after.count+'개 시·도','good');
  logLine(s,'초과 점령지 포기/국가 반환 — '+clr.released.length+'구역 무주지 · 과부하 '+after.count+'개','good');
  return ok({abandoned:clr.released,count:after.count,names:clr.names,surrender:false,msg:'초과 점령지 '+clr.released.length+'구역 무주지 회수 — 군정 과부하 '+after.count+'개 시·도'});
}
function overextensionMonthly(s,d){
  var n=ensure(s); var o=overextension(s); if(o.count<=0)return null;
  var now=s.clock||0; var di=dayIdxOf(now);
  var hc=n.homeCountry;
  var ownedList=[];
  for(var i=0;i<o.sidos.length;i++){
    var sd=(W().SIDO_MAP||{})[o.sidos[i].code]; if(!sd)continue;
    (sd.regionIds||[]).forEach(function(id){ var st=s.regions[id]; if(st&&st.owner==='me')ownedList.push(id); });
  }
                     
  var baseUpkeep=Math.round(priceOf(s,2000000)*ownedList.length);
  var upkeep=Math.round(baseUpkeep*o.upkeepMult);
  if(upkeep>0){
    var pay=Math.min(Math.max(0,s.player.cash),upkeep);
    s.player.cash-=pay; s.player.lifetime.spent+=pay;
    if(pay>0) ledger(s,'국가관','[군정 과부하] 군정 유지비 ('+o.count+'개 시·도 · ×'+o.upkeepMult+')',-pay,[{k:'국가관',t:'군정 유지비 — 시·도지사 미획득 '+o.count+'개 시·도 · '+ownedList.length+'구역 × 배수 '+o.upkeepMult,a:-pay}]);
  }
                                                  
  if(o.monthlyAlertBase>0) addAlert(s,hc,o.monthlyAlertBase,'군정 과부하 — 시·도지사 미획득 '+o.count+'개 시·도');
                   
  var rebelNames=[];
  if(o.count>=2){
    ownedList.forEach(function(id){ var st=s.regions[id]; if(st) st.support=clamp(r2((st.support||0)-(o.count>=3?6:3)),0,100); });
    for(var k=0;k<o.sidos.length;k++){
      var x=o.sidos[k]; var h=hashInt('rebel|'+o.count+'|'+di+'|'+x.code);
      var th=(o.count>=4?55:(o.count===3?28:10));
      if((h%100)<th){
        var sd2=(W().SIDO_MAP||{})[x.code]; var cand=null, cs=999;
        (sd2?sd2.regionIds:[]).forEach(function(id){ var st=s.regions[id]; if(st&&st.owner==='me'&&(st.support||0)<cs){cs=st.support||0; cand=id;} });
        if(cand){ s.regions[cand].owner='neutral'; s.regions[cand].support=clamp((s.regions[cand].support||30)-10,0,100); delete s.regions[cand].milOcc154; if(n.knownOwned)delete n.knownOwned[cand]; rebelNames.push(x.short||x.name); }
      }
    }
  }
                                     
  if(o.intlSanction){
    ownedList.forEach(function(id){ var st=s.regions[id]; if(st) st.priceMult=clamp(r2((st.priceMult||1)*0.97),0.5,4); });
    pushNews(s,{tag:'[제재]',cat:'diplomacy',headline:'🚨 군정 과부하 '+o.count+'개 시·도 — 국제 제재·자본 이탈·정규군 조기 투입 경고',body:'시·도지사 없이 무력으로 점령한 시·도가 '+o.count+'곳이다. 국제사회 제재·자본 이탈(부동산·매출 타격)이 걸렸다.',kind:'bad'});
  }
  pushFeed(s,'⚖️ [군정 과부하] 지사 미획득 '+o.count+'개 시·도 — 유지비 '+fmtN(upkeep)+'(×'+o.upkeepMult+') · 세수 -'+Math.round(o.taxLossPct*100)+'% · 경계도 상승 ×'+o.alertMult+(rebelNames.length?' · 반란 '+rebelNames.join(','):'')+(o.intlSanction?' · 국제 제재·자본 이탈':''),o.count>=3?'bad':'warn');
  logLine(s,'군정 과부하 '+o.count+'개 시·도 — 유지비 '+fmtN(upkeep)+' · 세수 -'+Math.round(o.taxLossPct*100)+'%','warn');
  return {upkeep:upkeep,count:o.count,rebellions:rebelNames};
}

                                                            
var STANCE_KEYS=['autonomy','globalist','local','exile'];
var STANCE_LABEL={autonomy:'자주·국익',globalist:'글로벌·실리',local:'현지 동화',exile:'망명'};
var STANCE_DELTA={
  gate1:{local:8,globalist:2},
  localRecruit:{local:3},
  gate2:{globalist:6,autonomy:-2},
  gate3declared:{autonomy:10,globalist:-4},
  gate3illegal:{autonomy:4,globalist:-3,local:-2,exile:6},
  guardInner:{autonomy:3},
  guardOuter:{autonomy:4,globalist:-3,exile:2},
  requisition:{autonomy:3,local:-2},
  justify:{autonomy:1},
  conscript:{autonomy:4,local:-2},
  interventionFight:{autonomy:5},
  interventionYield:{exile:4,autonomy:-4},
  interventionPolitics:{globalist:3},
  expose:{exile:2,globalist:-1},
  warEnd:{globalist:2}
};
function repOf(st){
  var rep='autonomy', v=-1;
  for(var i=0;i<STANCE_KEYS.length;i++){ var k=STANCE_KEYS[i]; var x=+st[k]||0; if(x>v){ v=x; rep=k; } }
  return rep;
}
function stanceOf(s){
  var n=ensure(s); var st=n.stance;
  var rep=repOf(st);
  return {axes:{autonomy:+st.autonomy||0,globalist:+st.globalist||0,local:+st.local||0,exile:+st.exile||0},rep:rep,repLabel:STANCE_LABEL[rep],active:(st.actions||0)>0,actions:st.actions||0,approval:nz(st.approval,50),trust:nz(st.trust,0)};
}
function stanceMods(s){
  var n=ensure(s); var st=n.stance;
  var m={active:false,rep:repOf(st),bizHome:1,bizForeign:1,regionInc:1,supportDomesticPerDay:0,diploTrustPerMonth:0,approvalPerMonth:0,gateCostMult:1,alertGainMult:1,exposeMult:1,sanctionResist:0};
  if(!(st.actions>0))return m;
  m.active=true;
  if(m.rep==='autonomy'){ m.bizHome=1.02; m.regionInc=1.03; m.supportDomesticPerDay=0.15; m.diploTrustPerMonth=-1; m.approvalPerMonth=0.2; m.gateCostMult=1.1; m.alertGainMult=0.85; m.sanctionResist=0.05; }
  else if(m.rep==='globalist'){ m.bizForeign=1.04; m.regionInc=0.99; m.supportDomesticPerDay=-0.05; m.diploTrustPerMonth=1; m.approvalPerMonth=-0.05; m.gateCostMult=0.85; }
  else if(m.rep==='local'){ m.bizForeign=1.03; m.regionInc=0.98; m.supportDomesticPerDay=-0.1; m.diploTrustPerMonth=0; m.approvalPerMonth=-0.1; m.gateCostMult=0.9; m.exposeMult=0.75; }
  else if(m.rep==='exile'){ m.bizForeign=1.02; m.regionInc=0.90; m.supportDomesticPerDay=-0.2; m.diploTrustPerMonth=-1; m.approvalPerMonth=-0.25; m.gateCostMult=0.8; m.alertGainMult=0.7; m.exposeMult=0.9; }
  return m;
}
function stanceAction(s,kind){
  var n=ensure(s); var d=STANCE_DELTA[kind]||{};
  var st=n.stance; st.actions=(st.actions||0)+1; st.lastChangeAt=s.clock||0;
  Object.keys(d).forEach(function(k){ st[k]=clamp((+st[k]||0)+d[k],0,100); });
  if(!Array.isArray(st.history))st.history=[];
  st.history.unshift({at:s.clock||0,kind:kind,rep:repOf(st)}); if(st.history.length>20)st.history.length=20;
  return st;
}
function bestPartner(s){
  var n=ensure(s); var list=Object.keys(n.gates||{}).concat(['us','jp','cn','de','gb','vn','ae']);
  var seen={}, out=null, best=-1;
  for(var i=0;i<list.length;i++){
    var cid=list[i]; if(!cid||cid===n.homeCountry||seen[cid]||!CNAMES()[cid])continue; seen[cid]=1;
    var r=diploRelOf(s,cid); if(r>best){ best=r; out=cid; }
  }
  return out;
}
function stanceDaily(s,d){
  var n=ensure(s); if(!n.stance||(n.stance.actions||0)<=0)return;
  var mods=stanceMods(s); var hc=n.homeCountry;
  if(mods.supportDomesticPerDay){
    try{ ownedOf(s).forEach(function(reg){ if(reg.countryId!==hc)return; var rs=s.regions[reg.id]; if(rs&&rs.owner==='me') rs.support=clamp(r2((rs.support||0)+mods.supportDomesticPerDay),0,100); }); }catch(e){}
  }
  var di=dayIdxOf(s.clock||0);
  if(d && d.d===1 && n.stance.lastMonthDay!==di){
    n.stance.lastMonthDay=di;
    n.stance.approval=clamp(r2(nz(n.stance.approval,50)+mods.approvalPerMonth),0,100);
    try{ var e=sim.ensureExt?sim.ensureExt(s):null; var pid=s.player&&s.player.pol&&s.player.pol.partyId; if(e&&pid&&e.parties&&e.parties[pid]){ e.parties[pid].support=clamp(r2((e.parties[pid].support||0)+mods.approvalPerMonth),0,100); } }catch(e){}
    try{
      if(sim.electSync){ var el=sim.electSync(s); if(el&&el.units){ Object.keys(el.units).forEach(function(k){ var u=el.units[k]; if(u&&u.official&&(u.official.side==='my'||u.official.kind==='self')&&u.metrics){ u.metrics.approval=clamp(r2((u.metrics.approval||0)+mods.approvalPerMonth),0,100); } }); } }
    }catch(e){}
    n.stance.trust=Math.round(((nz(n.stance.trust,0))+mods.diploTrustPerMonth)*100)/100;
    if(Math.abs(n.stance.trust)>=2){
      var partner=bestPartner(s);
      if(partner){
        var rel=diploRelOf(s,partner); var nr=clamp(rel+(n.stance.trust>0?1:-1),0,4);
        try{ if(sim.diploSetRel)sim.diploSetRel(s,partner,nr); }catch(e){}
        if(nr!==rel){ pushFeed(s,'🌐 국가관 외교 신뢰 '+(n.stance.trust>0?'상승':'하락')+' — '+cname(partner)+' 관계 '+rel+' → '+nr,'info'); }
      }
      n.stance.trust=0;
    }
  }
}

                                                     
function guardDeploy(s,gid,mode){
  var n=ensure(s); var g=n.guard[gid];
  if(!g||!g.unlocked||!g.unified||g.confiscated)return fail('방위군 지휘권이 없습니다');
  var cid=g.countryId; var a=alertOf(s,cid);
  if(a.sanctionUntil>(s.clock||0))return fail('경계도 70 제재 — 방위군 출동·동원령 제한 중 ('+Math.ceil((a.sanctionUntil-s.clock)/DAY)+'일)');
  if(a.intervention&&!a.intervention.resolved)return fail('국가 정규군 투입 중 — 방위군 출동 불가');
  if(mode==='outer'){
    n.stats.guardUnauthorized=(n.stats.guardUnauthorized||0)+1;
    stanceAction(s,'guardOuter');
    addAlert(s,cid,18,'관할 밖 시·도 방위군 무단 출동');
    try{ ownedOf(s).slice(0,80).forEach(function(reg){ if(reg.countryId!==cid)return; var rs=s.regions[reg.id]; if(rs&&rs.owner==='me') rs.support=clamp(r2((rs.support||0)-2),0,100); }); }catch(e){}
    pushFeed(s,'🛡️ '+guardName(gid)+' 관할 밖 무단 출동 — 중앙 경계도 상승(명분 반영)','warn');
    logLine(s,'방위군 관할 밖 무단 출동 — '+guardName(gid),'warn');
    return ok({mode:'outer',gid:gid,msg:'관할 밖 무단 출동 — 중앙 경계도 상승'});
  }
  try{ groupRegionList(gid).forEach(function(reg){ var rs=s.regions[reg.id]; if(rs&&rs.owner==='me') rs.support=clamp(r2((rs.support||0)+1.5),0,100); }); }catch(e){}
  n.stats.guardDeploys=(n.stats.guardDeploys||0)+1;
  stanceAction(s,'guardInner');
  addAlert(s,cid,2,'관내 방위군 출동');
  pushFeed(s,'🛡️ '+guardName(gid)+' 관내 출동 — 관할 구역 지지율 +1.5 · 경계도 +2','info');
  return ok({mode:'inner',gid:gid,msg:'관내 출동 — 관할 지지율 +1.5 · 경계도 +2'});
}
function requisition(s,gid){
  var n=ensure(s), p=s.player; var g=n.guard[gid];
  if(!g||!g.unlocked||!g.unified||g.confiscated)return fail('방위군 지휘권이 있는 통일 구역만 징발할 수 있습니다');
  var cid=g.countryId; var a=alertOf(s,cid);
  if(a.sanctionUntil>(s.clock||0))return fail('경계도 70 제재·조사 중 — 징발 제한');
  var cd=Math.ceil(((g.lastRequisitionAt||0)+60*DAY-(s.clock||0))/DAY);
  if(cd>0)return fail('징발 쿨다운 '+cd+'일');
  var grp=GROUPS()[gid]||{};
  var amt=Math.min(priceOf(s,500000000),priceOf(s,Math.round((+grp.pop||1)*1000000)));                              
  p.cash+=amt; p.lifetime.earned+=amt;
  ledger(s,'국가관','[징발] '+guardName(gid)+' 재산 징발',amt,[{k:'국가관',t:guardName(gid)+' 관내 재산 징발 (경계도 상승 · 주민 지지율 하락)',a:amt}]);
  g.lastRequisitionAt=s.clock||0; g.requisitions=(g.requisitions||0)+1;
  try{ groupRegionList(gid).forEach(function(reg){ var rs=s.regions[reg.id]; if(rs&&rs.owner==='me') rs.support=clamp(r2((rs.support||0)-4),0,100); }); }catch(e){}
  stanceAction(s,'requisition');
  addAlert(s,cid,12,'방위군 징발·납세 거부');
  pushFeed(s,'💰 '+guardName(gid)+' 강제 징발 +'+fmtN(amt)+' — 주민 지지율 -4 · 중앙 경계도 상승','warn');
  logLine(s,'방위군 징발 +'+fmtN(amt)+' — '+guardName(gid),'warn');
  return ok({amount:amt,gid:gid,msg:'징발 +'+fmtN(amt)+' — 주민 지지율 -4 · 경계도 상승'});
}
var JUSTIFY_DEF={lobby:{name:'로비',base:10000000,gain:8,cd:30},opinion:{name:'여론',base:5000000,gain:8,cd:20},council:{name:'지방의회',base:3000000,gain:8,cd:20},politics:{name:'정치',base:2000000,gain:8,cd:20}};
function justify(s,cid,kind){
  var n=ensure(s), p=s.player; cid=cid||n.homeCountry;
  var def=JUSTIFY_DEF[kind]; if(!def)return fail('명분 유형 오류 (lobby·opinion·council·politics)');
  if(!n.justify[cid])n.justify[cid]={politics:0,council:0,opinion:0,lobby:0};
  var j=n.justify[cid]; if(!j.cdAt)j.cdAt={};
  var left=Math.ceil(((j.cdAt[kind]||0)+def.cd*DAY-(s.clock||0))/DAY);
  if(left>0)return fail(def.name+' 명분 쿨다운 '+left+'일');
  if(j[kind]>=25)return fail(def.name+' 명분은 이미 최대(25)입니다');
  var cost=Math.round(priceOf(s,def.base)); if(p.cash<cost)return fail('자금 부족 (필요 '+fmtN(cost)+')');
  p.cash-=cost; p.lifetime.spent+=cost;
  ledger(s,'국가관','[명분] '+cname(cid)+' '+def.name+' 명분 쌓기',-cost,[{k:'국가관',t:cname(cid)+' '+def.name+' 명분 ('+def.name+' 지지·합법성 구축)',a:-cost}]);
  j[kind]=clamp((+j[kind]||0)+def.gain,0,25); j.cdAt[kind]=s.clock||0;
  n.stats.justify=(n.stats.justify||0)+1;
  stanceAction(s,'justify');
  var jt=justificationOf(s,cid);
  pushFeed(s,'⚖️ '+cname(cid)+' '+def.name+' 명분 +'+def.gain+' → 합법 명분 '+jt.total+'/100 (경계도 상승폭 완화)','info');
  return ok({kind:kind,gain:def.gain,total:jt.total,cost:cost,msg:def.name+' 명분 +'+def.gain+' (총 '+jt.total+'/100)'});
}
function detectUnauthorized(s){
  var n=ensure(s); var now=s.clock||0;
  var atk=+(((s.stats&&s.stats.attacks)||0)), flips=+(((s.stats&&s.stats.flips)||0));
  var counts={};
  try{ ownedOf(s).forEach(function(r){ if(!r||!r.groupId)return; counts[r.groupId]=(counts[r.groupId]||0)+1; }); }catch(e){}
  if(n.lastAttacks==null){ n.lastAttacks=atk; n.lastFlips=flips; n.lastGroupCounts=counts; return; }
  var dAtk=atk-(n.lastAttacks||0), dFlip=flips-(n.lastFlips||0);
  if(dAtk>0 && dFlip>0){
    var prev=n.lastGroupCounts||{}; var gained=[];
    Object.keys(counts).forEach(function(gid){ if(counts[gid]>(prev[gid]||0))gained.push(gid); });
    if(gained.length){
      var hit=0;
      for(var i=0;i<gained.length && hit<2;i++){
        var gid2=gained[i]; var gg=n.guard[gid2];
        var guardOk=!!(gg&&gg.unlocked&&gg.unified);
        var gmeta=GROUPS()[gid2]||{}; var cid=gmeta.countryId||gmeta.country||n.homeCountry;
        if(cid===n.homeCountry && !guardOk){ addAlert(s,n.homeCountry,15,'관할 밖 시·도 무력 점령 ('+(gmeta.name||gid2)+')'); hit++; }
      }
    }
  }
  n.lastAttacks=atk; n.lastFlips=flips; n.lastGroupCounts=counts;
}
function daily(s,d){
  var n=ensure(s); if(!n||!s.player||!s.player.alive)return null;
  var dNow=d||(sim.dt?sim.dt(s.clock||0):null);
  syncGuards(s,false);
                                    
  Object.keys(n.alert).forEach(function(cid){
    var a=n.alert[cid]; if(!a||typeof a!=='object')return;
    if(!a.flags)a.flags={warn40:false,sanction70:false,intervention100:false};
    if(a.value>0){
      var jt=justificationOf(s,cid).total;
      a.value=clamp(r2(a.value-(0.10+jt*0.004)),0,100);
      a.level=levelOf(a.value);
    }
    if(a.sanctionUntil && (s.clock||0)>=a.sanctionUntil){ a.sanctionUntil=0; pushFeed(s,'✅ '+cname(cid)+' 제재·세무조사 해제 — 중앙 경계도 완화','info'); }
    if(a.intervention && !a.intervention.resolved && !a.intervention.both && ((s.clock||0)-a.intervention.at)>=30*DAY){
      resolveIntervention(s,cid,'yield');
    }
    if(a.value<35)a.flags.warn40=false;
    if(a.value<65)a.flags.sanction70=false;
    if(a.value<95)a.flags.intervention100=false;
  });
  detectUnauthorized(s);
  warDaily(s);
  crisisDaily(s,dNow);
  stanceDaily(s,dNow);
  if(dNow && dNow.d===1 && n.overMonthDay!==dayIdxOf(s.clock||0)){ n.overMonthDay=dayIdxOf(s.clock||0); overextensionMonthly(s,dNow); }
  return n;
}

function fail(msg){ return {ok:false,msg:String(msg||'')}; }
function ok(o){ var r={ok:true}; if(o)for(var k in o)if(Object.prototype.hasOwnProperty.call(o,k))r[k]=o[k]; return r; }

                                                               
function summary(s){
  var n=ensure(s); var hc=n.homeCountry; var a=alertOf(s,hc); var st=stanceOf(s);
  var gl=guardList(s); var ws=activeWars(s);
  return {home:hc,alert:{value:a.value,level:a.level,label:levelLabel(a.level),sanctionUntil:a.sanctionUntil,intervention:a.intervention?{resolved:!!a.intervention.resolved,result:a.intervention.result||null}:null},
    justification:justificationOf(s,hc).total,alertGainMult:alertGainMult(s,hc),
    template:templateOf(hc),tiers:{family:familyPower(s),guard:guardPower(s),regular:regularPower(s)},ratio:'1 : 4 : 16',
    guards:gl.map(function(g){return {gid:g.gid,name:g.name,countryId:g.countryId};}),
    stance:st,mods:stanceMods(s),mobilization:n.mobilization,
    overextension:overextension(s),stateSuppressed:!!n.stateSuppressed,
    wars:ws.map(function(w){return {cid:w.cid,illegal:!!w.illegal,declared:!!w.declared,until:w.until,intensity:w.intensity};}),
    crisis:n.crisis.active?{a:n.crisis.active.a,b:n.crisis.active.b,kind:n.crisis.active.kind,label:n.crisis.active.label,until:n.crisis.active.until}:null,
    nextCrisisAt:n.crisis.nextAt,stats:n.stats};
}
var UI_COUNTRIES=['us','jp','cn','de','gb','fr','in','vn','ae'];
var uiCid='us';
var attached=null;
function attach(A){ attached=A||null; return true; }
function gaugeHtml(pct,color){
  pct=clamp(Math.round(+pct||0),0,100);
  return '<div style="height:8px;border-radius:4px;background:var(--fill,#2a2d33);overflow:hidden;margin:4px 0 6px"><div style="height:100%;width:'+pct+'%;background:'+(color||'#3b82f6')+';border-radius:4px"></div></div>';
}
function btn(label,action,extra,cls){
  return '<button type="button" class="btn'+(cls?' '+cls:'')+'" data-a="'+action+'" '+extra+'>'+label+'</button>';
}
function uiHtml(s){
  try{
    if(!s||!s.player)return '';
    var n=ensure(s); var hc=n.homeCountry; var a=alertOf(s,hc); var jt=justificationOf(s,hc);
    var st=stanceOf(s); var mods=stanceMods(s); var gl=guardList(s); var ws=activeWars(s);
    var t=templateOf(hc);
    if(!CNAMES()[uiCid]||uiCid===hc)uiCid=UI_COUNTRIES.filter(function(c){return c!==hc&&CNAMES()[c];})[0]||'us';
    var cid=uiCid; var gp=gateProfile(s,cid); var g=gateOf(s,cid); var cnameS=cname(cid);
    var oe=overextension(s);
    var sum='경계도 '+Math.round(a.value)+' · 방위군 '+gl.length+(oe.count>0?' · 군정과부하 '+oe.count:'')+' · '+st.repLabel;
    if(sum.length>62)sum=sum.slice(0,61)+'…';
    var h='';
    h+='<div class="card" data-sec-key="natB154" data-sec-sum="'+escH(sum)+'" style="min-width:0;overflow-wrap:anywhere">';
    h+='<h3>🛡️ 국가관 · 방위군 · 국경 3문 · 전시경제</h3>';
    h+='<p class="sub">국가별 2계층 편제(지방 방위군 vs 국가 정규군), 시·도 통일로 얻는 방위군 지휘권, 중앙 경계도(0~100), 외국 국경 3문, 전시경제, 국가관 스탠스.</p>';

                   
    var acol=a.value>=100?'#ef4444':(a.value>=70?'#f59e0b':(a.value>=40?'#eab308':'#22c55e'));
    h+='<div class="muted" style="font-weight:800;margin-top:6px">🏛️ 중앙 경계도 — '+escH(cname(hc))+'</div>';
    h+='<div class="kv"><span class="k">경계도</span><span class="v">'+Math.round(a.value)+'/100 · '+levelLabel(a.level)+'</span></div>';
    h+=gaugeHtml(a.value,acol);
    h+='<div class="kv"><span class="k">합법 명분</span><span class="v">'+jt.total+'/100 · 상승폭 ×'+alertGainMult(s,hc).toFixed(2)+'</span></div>';
    h+='<div class="muted" style="font-size:11px;line-height:1.45">임계 — 40 경고 · 70 제재·세무조사(매출-10%·동원령 제한) · 100 국가 정규군(육·해·공) 투입</div>';
    if(a.sanctionUntil>(s.clock||0)){ h+='<div class="note warn">🚨 제재·세무조사 진행 — 해당 국가 사업체 매출 -10% · 동원령 제한 (D-'+Math.max(1,Math.ceil((a.sanctionUntil-s.clock)/DAY))+'일)</div>'; }
    if(a.intervention && !a.intervention.resolved){
      var pw=familyPower(s)+gl.filter(function(x){return x.countryId===hc;}).length*guardPower(s);
      var regEff=(a.intervention&&a.intervention.over)?overRegularPower(s):regularPower(s);
      h+='<div class="note bad">🪖 '+(a.intervention&&a.intervention.over?'국가 진압전 — 국가 정규군(육·해·공)':'국가 정규군 투입')+' — 내 전력 '+pw+' vs 정규군 '+regEff+' (1:'+(pw>=regEff?'승산 있음':'열세')+')</div>';
      h+='<div class="btn-row">'+btn('⚔️ 결전','natB154Intervention','data-cid="'+escH(hc)+'" data-mode="fight"','col')
        +btn((a.intervention&&a.intervention.over?'🏳️ 항복/무장해제':'🏳️ 굴복'),'natB154Intervention','data-cid="'+escH(hc)+'" data-mode="yield"','col')
        +btn('🏛️ 정치 장악','natB154Intervention','data-cid="'+escH(hc)+'" data-mode="politics"','col')+'</div>';
    }else{
      var jp=jt.parts;
      h+='<div class="chip-row" role="group" aria-label="합법 명분 쌓기">'
        +btn('로비 '+fmtN(priceOf(s,10000000))+' ('+jp.lobby+'/25)','natB154Justify','data-cid="'+escH(hc)+'" data-kind="lobby"')
        +btn('여론 '+fmtN(priceOf(s,5000000))+' ('+jp.opinion+'/25)','natB154Justify','data-cid="'+escH(hc)+'" data-kind="opinion"')
        +btn('지방의회 '+fmtN(priceOf(s,3000000))+' ('+jp.council+'/25)','natB154Justify','data-cid="'+escH(hc)+'" data-kind="council"')
        +btn('정치 '+fmtN(priceOf(s,2000000))+' ('+jp.politics+'/25)','natB154Justify','data-cid="'+escH(hc)+'" data-kind="politics"')
        +'</div>';
    }

                                                                                          
    var oeCol=oe.count>=4?'#ef4444':(oe.count===3?'#f59e0b':(oe.count===2?'#eab308':'#22c55e'));
    h+='<div class="muted" style="font-weight:800;margin-top:8px">⚖️ 군정 과부하 — 무력 점령 · 시·도지사 미획득</div>';
    h+='<div class="kv"><span class="k">군정 과부하</span><span class="v">'+oe.count+'개 시·도'+(oe.count>0?' · 유지비 ×'+oe.upkeepMult+'<br>세수 -'+Math.round(oe.taxLossPct*100)+'% · 경계도 ×'+oe.alertMult:'')+'</span></div>';
    h+=gaugeHtml(Math.min(100,oe.count*25),oeCol);
    if(oe.stateSuppressed){ h+='<div class="note ok">👑 국가 제압 상태 — 국가 진압군 격파 · 무력 점령지 유지 · 추가 확장 자유 (다음 선거/통수권 루트)</div>'; }
    if(oe.overIntervention){
      h+='<div class="note bad">🚨 국가 진압전(괘씸죄·체제 도전) 선포! 국군 진압 전력 '+Math.round(overRegularPower(s))+' — [결전] 승리 시 국가 제압·점령지 유지, 패배·[항복/무장해제] 시 해당 국가 내 내 소유 영토 전체(경매·매입 포함) 무주지 회수</div>';
    } else if(oe.count>0){
      h+='<div class="note '+(oe.count>=3?'bad':'warn')+'">⚠️ 무력 점령 시·도 '+oe.count+'곳 · 무력 점령률 50%↑ '+oe.halfCount+'곳 — 2곳 이상이 50%↑ 시 국가 정규군 즉시 개입'+(oe.count===1?' (1곳은 다음 정기 선거까지 버팀)':'')+'</div>';
    }else{
      h+='<div class="muted" style="font-size:11px">과부하 0 — 무력 점령 없음(경매·공매·일반 매입은 절대 카운트 안 함) · 모든 보유 시·도에 지사(정기 선거·심복 당선·공직 지방선거)</div>';
    }
    if(oe.sidos.length){ h+='<div class="muted" style="font-size:11px">무력 점령 시·도: '+oe.sidos.map(function(x){return escH(x.short||x.name)+' '+x.milOcc+'/'+x.total+'('+Math.round(x.rate*100)+'%)';}).join(' · ')+'</div>'; }
    if(oe.legalOnlySidos&&oe.legalOnlySidos.length){ h+='<div class="muted" style="font-size:11px">합법 보유(카운트 제외): '+oe.legalOnlySidos.map(function(x){return escH(x.short||x.name)+'('+x.owned+'구역)';}).join(' · ')+'</div>'; }
    if(oe.legitSidos.length){ h+='<div class="muted" style="font-size:11px">✅ 지사 보유: '+oe.legitSidos.map(function(x){return escH(x.short||x.name);}).join(' · ')+'</div>'; }
    h+='<div class="muted" style="font-size:11px">진출·점령은 차단하지 않습니다 — 시·도지사를 하나씩 획득하면 카운트가 즉시 줄어 패널티가 풀립니다.</div>';

                    
    h+='<div class="muted" style="font-weight:800;margin-top:8px">🛡️ '+escH(t.guardName)+' · '+escH(t.regularName)+' (3단 전력)</div>';
    h+='<div class="kv"><span class="k">가문 : 방위군 : 정규군</span><span class="v">1 : 4 : 16</span></div>';
    h+='<div class="kv"><span class="k">전력 환산</span><span class="v">가문 '+familyPower(s)+' · 방위군 '+guardPower(s)+' · 정규군 '+regularPower(s)+'</span></div>';
    if(gl.length){
      gl.slice(0,4).forEach(function(x){
        h+='<div class="note ok" style="margin-top:4px">🛡️ '+escH(x.name)+' — '+btn('관내 출동','natB154GuardDeploy','data-gid="'+escH(x.gid)+'" data-mode="inner"')
          +' '+btn('관할 밖','natB154GuardDeploy','data-gid="'+escH(x.gid)+'" data-mode="outer"')
          +' '+btn('징발','natB154Requisition','data-gid="'+escH(x.gid)+'"')+'</div>';
      });
      if(gl.length>4){ h+='<div class="muted" style="font-size:11px">외 방위군 '+(gl.length-4)+'개 지휘권 보유</div>'; }
    }else{
      h+='<div class="muted" style="font-size:11.5px">아직 통일한 시·도(구)가 없습니다 — 한 시·도(구)의 전 구역을 통일하면 방위군 지휘권을 획득합니다.</div>';
    }
    h+='<div class="muted" style="font-size:11px">관할 밖 출동·징발은 중앙 경계도를 올립니다 (명분이 쌓이면 상승폭↓).</div>';

                  
    h+='<div class="muted" style="font-weight:800;margin-top:8px">🌐 국경 3문 — 사람·돈은 조건부 통과, 병력·방위군은 못 넘어감</div>';
    h+='<div class="chip-row" role="tablist" aria-label="국경 대상국">';
    UI_COUNTRIES.forEach(function(k){ if(!CNAMES()[k]||k===hc)return; h+='<button type="button" class="chip'+(k===cid?' on':'')+'" data-a="natB154Pick" data-cid="'+k+'">'+escH(cname(k))+'</button>'; });
    h+='</div>';
    h+='<div class="kv"><span class="k">'+escH(cnameS)+' 외교</span><span class="v">'+escH(gp.relationClass)+' · '+escH(gp.relName)+' · 장벽 ×'+gp.costMult+'</span></div>';
    if(g.shadow.entryBanUntil>(s.clock||0)){ h+='<div class="note bad">🚫 입국 금지 D-'+Math.ceil((g.shadow.entryBanUntil-s.clock)/DAY)+' (그림자 침투 발각)</div>'; }
    h+='<div class="btn-row">'+btn((g.legal.entered?'✅ 문① 합법 진입 완료':'① 합법·현지 시작 '+fmtN(gp.gate1Cost)),'natB154Gate1','data-cid="'+escH(cid)+'"','col')+'</div>';
    if(g.legal.entered){
      h+='<div class="muted" style="font-size:11px">현지 법인 설립 · 현지 병력 '+g.legal.localTroops+'명 (본국 병력·방위군 반출 불가)</div>';
      h+='<div class="btn-row">'+btn('현지 병력 +20명 '+fmtN(gp.localRecruitCost),'natB154LocalRecruit','data-cid="'+escH(cid)+'"','col')+'</div>';
    }
    h+='<div class="btn-row">'+btn((g.shadow.exposed?'🚫 문② 발각·추방':'② 그림자·침투 '+fmtN(gp.gate2Cost)),'natB154Gate2','data-cid="'+escH(cid)+'"','col')+'</div>';
    if(g.shadow.invested>0||g.shadow.exposure>0||g.shadow.exposed){
      h+='<div class="kv"><span class="k">그림자 영향력·노출</span><span class="v">'+g.shadow.influence+' · '+g.shadow.exposure+'%</span></div>';
      h+=gaugeHtml(g.shadow.exposure,g.shadow.exposure>=70?'#ef4444':'#a855f7');
      h+='<div class="muted" style="font-size:11px">발각(100%) 시 추방·현지 자산 '+fmtN(g.shadow.frozenAmount)+' 동결·입국 금지 1년·외교 악화</div>';
    }
    var rulerHere=isRuler(s,hc);
    h+='<div class="btn-row">'+btn((rulerHere?'③ 전면전 선포 '+fmtN(Math.round(priceOf(s,50000000)*gp.costMult)):'③ 전면전·무력 침범 '+fmtN(Math.round(priceOf(s,50000000)*gp.costMult))),'natB154Gate3','data-cid="'+escH(cid)+'"','col')+'</div>';
    if(rulerHere){ h+='<div class="note ok">✓ 중앙 정권·군 통수권 보유 — 국가 단위 전면전 선포 가능</div>'; }
    else { h+='<div class="note bad">⚠️ 고위험 — 통수권 없이 무력 국경 침범 시 양국 정규군 동시 개입·제재·전시경제 쇼크 (방위군 지휘권 회수·벌금·명성 하락)</div>'; }
    var gw=activeWarFor(s,cid);
    if(gw){
      h+='<div class="note warn">⚔️ '+escH(cnameS)+' '+(gw.illegal?'무력 침범':'전면전')+' 진행 중 · D-'+Math.max(1,Math.ceil((gw.until-s.clock)/DAY))+' · 강도 ×'+gw.intensity+'</div>';
      h+='<div class="btn-row">'+btn('🕊️ 휴전 협상','natB154WarEnd','data-cid="'+escH(cid)+'"','col')+'</div>';
    }

                 
    h+='<div class="muted" style="font-weight:800;margin-top:8px">💥 전시경제 · 지정학 위기</div>';
    if(ws.length){
      ws.forEach(function(w){
        h+='<div class="kv"><span class="k">'+escH(cname(w.cid))+'</span><span class="v">'+(w.illegal?'무력 침범':'전면전')+' · D-'+Math.max(1,Math.ceil((w.until-s.clock)/DAY))+' · 강도 ×'+w.intensity+'</span></div>';
      });
    }else{
      h+='<div class="muted" style="font-size:11.5px">평시 — 전시경제 영향 0 (전시·위기 발동 시에만 적용)</div>';
    }
    var mobPctB266=Math.round((n.mobilization||0)*100);var mobLossB266=Math.round(15*(n.mobilization||0));h+='<div class="kv"><span class="k">총동원 (징집·예비군)</span><span class="v">'+mobPctB266+'%'+(mobLossB266>0?' · 사업장 가동률 -'+mobLossB266+'%':'')+'</span></div>';
    h+=gaugeHtml((n.mobilization||0)*100,'#f59e0b');
    h+='<div class="btn-row">'+btn('🪖 징집·예비군 소집 (+100명)','natB154Conscript','','col')+'</div>';
    h+='<div class="muted" style="font-size:11px">전시 시 환율↑·국채 금리↑·주식↓·부동산↓·내 사업체 매출↓ + 금·원유·방산 동시 연동.</div>';
    if(n.crisis.active){
      h+='<div class="note warn">🌍 지정학 위기 — '+escH(cname(n.crisis.active.a))+'↔'+escH(cname(n.crisis.active.b))+' · '+escH(n.crisis.active.label||'')+' · D-'+Math.max(1,Math.ceil((n.crisis.active.until-s.clock)/DAY))+'</div>';
    }else{
      h+='<div class="muted" style="font-size:11px">다음 지정학 위기 D-'+Math.max(0,Math.ceil((n.crisis.nextAt-s.clock)/DAY))+' (자연 발발 확률 이벤트)</div>';
    }

                    
    h+='<div class="muted" style="font-weight:800;margin-top:8px">🪪 국가관 스탠스 — 대표: '+escH(st.repLabel)+'</div>';
    var axcol={autonomy:'#3b82f6',globalist:'#10b981',local:'#f59e0b',exile:'#ef4444'};
    STANCE_KEYS.forEach(function(k){
      h+='<div class="kv"><span class="k">'+STANCE_LABEL[k]+'</span><span class="v">'+Math.round(st.axes[k])+'</span></div>'+gaugeHtml(st.axes[k],axcol[k]);
    });
    if(mods.active){
      h+='<div class="note">효과 — 국내 사업체 ×'+mods.bizHome+' · 해외 사업체 ×'+mods.bizForeign+' · 국내 세수 ×'+mods.regionInc
        +' · 국내 여론 '+(mods.supportDomesticPerDay>=0?'+':'')+mods.supportDomesticPerDay+'/일 · 정치 지지율 '+(mods.approvalPerMonth>=0?'+':'')+mods.approvalPerMonth+'/월 · 외교 신뢰 '+(mods.diploTrustPerMonth>=0?'+':'')+mods.diploTrustPerMonth+'/월 · 경계도 상승폭 ×'+mods.alertGainMult+'</div>';
    }else{
      h+='<div class="muted" style="font-size:11px">아직 행동 이력 없음 — 국경 3문 선택·방위군 사용·해외 법인·외교에 따라 4축이 변동하고 국내 여론·세제·외교 신뢰·정치 지지율에 보너스/페널티가 적용됩니다.</div>';
    }
    h+='<div class="kv"><span class="k">정치 지지율</span><span class="v">'+Math.round(nz(st.approval,50))+'/100 · 외교 신뢰 '+nz(st.trust,0)+'</span></div>';
    if(n.log&&n.log.length){
      h+='<div class="muted" style="font-size:11px;line-height:1.5">'+n.log.slice(0,3).map(function(x){return '· '+escH(x.text);}).join('<br>')+'</div>';
    }
    h+='</div>';
    return h;
  }catch(e){ return ''; }
}

                                                           
var ACT={
  Pick:function(s,d){ uiCid=String(d.cid||'us'); return {ok:true,msg:''}; },
  Gate1:function(s,d){ return gate1(s,d.cid); },
  LocalRecruit:function(s,d){ return localRecruit(s,d.cid); },
  Gate2:function(s,d){ return gate2(s,d.cid); },
  Gate3:function(s,d){ return gate3(s,d.cid); },
  GuardDeploy:function(s,d){ return guardDeploy(s,d.gid,d.mode||'inner'); },
  Requisition:function(s,d){ return requisition(s,d.gid); },
  Justify:function(s,d){ return justify(s,d.cid||s.natB154.homeCountry,d.kind); },
  Conscript:function(s){ return conscript(s); },
  Intervention:function(s,d){ return resolveIntervention(s,d.cid||s.natB154.homeCountry,d.mode); },
  Abandon:function(s){ return abandonOver(s); },
  WarEnd:function(s,d){ return endWar(s,d.cid,'truce'); }
};
function act(a,d){
  if(!a||String(a).indexOf('natB154')!==0)return false;
  var s=sim.state; if(!s||!s.player)return false;
  var fn=ACT[String(a).slice(7)];
  var res;
  try{ res=fn?fn(s,d||{}):fail('알 수 없는 국가관 액션'); }catch(e){ res=fail('처리 오류: '+String(e&&e.message||e).slice(0,80)); }
  try{ if(res&&res.msg&&attached&&attached.toast)attached.toast(res.msg); }catch(e0){}
  try{ if(attached&&attached.afterAction)attached.afterAction(); }catch(e1){}
  return true;
}

var API={
  v:154,VERSION:VERSION,
  ensure:ensure,summary:summary,
  templateOf:templateOf,forceStructure:forceStructure,
  familyPower:familyPower,guardPower:guardPower,regularPower:regularPower,
  groupUnified:groupUnified,syncGuards:syncGuards,guardList:guardList,guardName:guardName,
  alertOf:alertOf,justificationOf:justificationOf,alertGainMult:alertGainMult,addAlert:addAlert,resolveIntervention:resolveIntervention,levelOf:levelOf,levelLabel:levelLabel,
  friendlyMayor:friendlyMayor,sidoOwnedStats:sidoOwnedStats,overextension:overextension,overextensionMonthly:overextensionMonthly,syncMilOcc:syncMilOcc,abandonOver:abandonOver,overRegularPower:overRegularPower,
  gateOf:gateOf,gateProfile:gateProfile,gate1:gate1,gate2:gate2,gate3:gate3,localRecruit:localRecruit,expose:expose,
  attackGuard:attackGuard,buyCostMult:buyCostMult,bizRevMult:bizRevMult,regionIncMult:regionIncMult,
  daily:daily,conscript:conscript,requisition:requisition,guardDeploy:guardDeploy,justify:justify,
  endWar:endWar,activeWars:activeWars,activeWarFor:activeWarFor,
  stanceOf:stanceOf,stanceMods:stanceMods,stanceAction:stanceAction,
  uiHtml:uiHtml,act:act,attach:attach,
  get uiCid(){return uiCid;},setUiCid:function(c){uiCid=String(c||'us');},
  K:{TEMPLATES:TEMPLATES,STANCE_LABEL:STANCE_LABEL,JUSTIFY_DEF:JUSTIFY_DEF,REL_BARRIER:REL_BARRIER,CRISIS_KINDS:CRISIS_KINDS}
};
sim.natB154=API; root.RW_NAT_B154=API;
try{ if(sim.dailyBus&&sim.dailyBus.register) sim.dailyBus.register('natB154',85,function(s,d){ try{ return daily(s,d); }catch(e){ return null; } }); }catch(e){}
})(typeof window!=='undefined'?window:globalThis);
                                
                                   
                                                             
                                                               
                                                
                                                                                               
                                                                                       
                                                                                       
                                                                                                                    
   
(function(root){
'use strict';
var sim=root.RW_SIM;if(!sim)return;
var INT=sim._int||{};
function L(){return (INT.L||root.RW_LIFE||{});}
var DAY_MIN=INT.DAY_MIN||1440;
var YEAR_MIN=365.2425*DAY_MIN;
var MONTH=YEAR_MIN/12;
var VERSION='CORP-B159';
var CUT=70;

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function num(v,d){return (typeof v==='number'&&isFinite(v))?v:d;}
function r1(v){return Math.round(v*10)/10;}
function r2(v){return Math.round(v*100)/100;}
function S(){return sim.state;}
function ok(o){o=o||{};o.ok=true;return o;}
function fail(m){return{ok:false,msg:m};}
function pushFeed(s,t,k){try{if(INT.pushFeed)INT.pushFeed(s,t,k);else if(sim.pushFeed)sim.pushFeed(s,t,k);}catch(e){}}
function pushNews(s,o){try{if(sim.pushNews)sim.pushNews(s,o);}catch(e){}}
function dtOf(c){try{return sim.dt(c);}catch(e){return{y:1970,m:1,d:1};}}
function zhash(str){try{return sim.zHash32?sim.zHash32(String(str)):0;}catch(e){return 0;}}

                                                          
                                                         
                                                                                 
                                                              
                                                                          
   
var TRACK_JOBS={office:1,bank:1,securities:1,insurance:1,capital:1,asset_mgmt:1,sales:1,retail_md:1,corp_audit:1,public_corp:1,port_corp:1,nps:1,nhis:1,kcomwel:1};
var JOB_DEF={
 office:{culture:'legacy',owner:'owner',coreGate:5},
 bank:{culture:'legacy',owner:'dispersed',coreGate:5},
 securities:{culture:'legacy',owner:'owner',coreGate:2},
 insurance:{culture:'legacy',owner:'owner',coreGate:3},
 capital:{culture:'legacy',owner:'owner',coreGate:3},
 asset_mgmt:{culture:'merit',owner:'owner',coreGate:2},
 sales:{culture:'legacy',owner:'owner',coreGate:4},
 retail_md:{culture:'legacy',owner:'owner',coreGate:3},
 corp_audit:{culture:'legacy',owner:'owner',coreGate:1},
 public_corp:{culture:'legacy',owner:'dispersed',coreGate:3},
 port_corp:{culture:'legacy',owner:'dispersed',coreGate:3},
 nps:{culture:'legacy',owner:'dispersed',coreGate:3},
 nhis:{culture:'legacy',owner:'dispersed',coreGate:3},
 kcomwel:{culture:'legacy',owner:'dispersed',coreGate:3}
};
var MERIT_INDUSTRIES={it:1,game:1,bio:1,media:1};
var OWNER_TIER_FROM={exec:10,standard:9};                                                 
var CORE_POSTS=['기획','재무','전략'];

function cultureOfCompany(co){
 if(!co)return null;
 if(co.corpType==='startup'||co.corpType==='sme'||co.corpType==='foreign')return 'merit';
 if(MERIT_INDUSTRIES[co.industryId])return 'merit';
 if(co.finSub==='fintech')return 'merit';
 return 'legacy';
}
function ownerOfCompany(co){
 if(!co)return null;
 if(co.corpType==='public'||co.corpType==='foreign')return 'dispersed';
 if(co.finSub==='bank'||co.finSub==='ibank'||co.finSub==='foreign_bank'||co.finSub==='holding')return 'dispersed';
 return 'owner';
}

                                                                        
                                                  
                                              
                                                                    
                                                                 
   
function initTracks(){
 var T=L().COMPANY_RANK_TRACKS;if(!T||T.__b159)return;
 var ex=T.exec;
 if(ex&&ex.ranks&&ex.ranks.length===11){
  ex.ranks[10].months=36;
  ex.ranks.push({name:'회장(총수)',salary:32000000,months:null,exec:true});
  ex.ownerTierFrom=10;
 }
 var st=T.standard;
 if(st&&st.ranks&&st.ranks.length===9){
  st.ranks[8].months=36;
  st.ranks.push({name:'부회장',salary:27000000,months:36,exec:true});
  st.ranks.push({name:'회장(총수)',salary:32000000,months:null,exec:true});
  st.ownerTierFrom=9;
 }
 try{T.__b159=true;}catch(e){}
}
initTracks();

                                                                   
function companyOfPlayer(s){
 var p=s&&s.player;if(!p||!p.job||!p.job.companyId)return null;
 try{return sim.companyOf?sim.companyOf(s,p.job.companyId):null;}catch(e){return null;}
}
function keyOf(p){return p.job.id+(p.job.companyId?(':'+p.job.companyId):'');}
function ensureTrack(s){
 var p=s&&s.player;if(!p||!p.job)return null;
 var jobId=p.job.id;if(!TRACK_JOBS[jobId])return null;
 var jd=JOB_DEF[jobId];var co=companyOfPlayer(s);
 var culture=co?cultureOfCompany(co):jd.culture;
 var ownerType=co?ownerOfCompany(co):jd.owner;
 var key=keyOf(p);
 var ct=p.corpTrack;
 if(ct&&ct.v===159&&ct.key===key){
  ct.culture=culture;ct.ownerType=ownerType;
  if(typeof ct.corePostDone!=='boolean')ct.corePostDone=false;
  if(ct.cohortMate===undefined)ct.cohortMate=null;
  if(ct.entry!=='open'&&ct.entry!=='rolling'&&ct.entry!=='neutral')ct.entry='neutral';
                                                                                          
  if(ct.entry==='neutral'){var _entry189=(p.job.corpEntry==='open'||p.job.corpEntry==='rolling')?p.job.corpEntry:(p.job.corpRoute?(p.job.corpRoute==='gongchae'?'open':'rolling'):null);if(_entry189){ct.entry=_entry189;p.job.corpEntry=_entry189;}}
  if(!ct.lastMonth){var dd0=dtOf(s.clock);ct.lastMonth=dd0.y*12+dd0.m;}
  return ct;
 }
 var d=dtOf(s.clock);
 var entry='neutral';                                 
 if(p.job.corpEntry==='open'||p.job.corpEntry==='rolling')entry=p.job.corpEntry;
 else if(p.job.corpRoute){                                                                           entry=(p.job.corpRoute==='gongchae'?'open':'rolling');p.job.corpEntry=entry; }
 ct={v:159,key:key,jobId:jobId,companyId:p.job.companyId||null,entry:entry,culture:culture,ownerType:ownerType,
  corePostDone:false,corePost:null,corePostBy:null,corePostAt:0,
  cohortMate:null,cohortBuffUntil:0,cohortRecAt:0,
  joinedAt:s.clock,hireYear:d.y,cyclic:false,
  sStreak:0,specialPromo:false,lastMonth:d.y*12+d.m,lastGateYm:0,
  ceoSince:0,nextCeoReviewAt:0,ceoReviews:0,ceoFired:0,
  chairAt:0,chairRank:null,chairBy:null,ownerChair:false,inheritOwner:false};
 p.corpTrack=ct;
 return ct;
}

                                                            
function onHire(s,opts){
 opts=opts||{};var p=s&&s.player;if(!p||!p.job)return null;
 var jobId=p.job.id;
 if(!TRACK_JOBS[jobId]){try{p.corpTrack=null;}catch(e){}return null;}
 var co=companyOfPlayer(s);var jd=JOB_DEF[jobId];
 var culture=co?cultureOfCompany(co):jd.culture;
 var ownerType=co?ownerOfCompany(co):jd.owner;
 var route=opts.route||p.job.corpRoute||null;
 var entry=(opts.entry==='open'||opts.entry==='rolling')?opts.entry:(route==='gongchae'?'open':'rolling');
 p.job.corpEntry=entry;
 var d=dtOf(s.clock);
 var ct={v:159,key:keyOf(p),jobId:jobId,companyId:p.job.companyId||null,entry:entry,culture:culture,ownerType:ownerType,
  corePostDone:false,corePost:null,corePostBy:null,corePostAt:0,
  cohortMate:null,cohortBuffUntil:0,cohortRecAt:0,
  joinedAt:s.clock,hireYear:d.y,cyclic:(culture==='legacy'&&entry==='open'),
  sStreak:0,specialPromo:false,lastMonth:d.y*12+d.m,lastGateYm:0,
  ceoSince:0,nextCeoReviewAt:0,ceoReviews:0,ceoFired:0,
  chairAt:0,chairRank:null,chairBy:null,ownerChair:false,inheritOwner:false};
                                       
 if(culture==='legacy'&&entry==='open'){
  var nm='';
  try{nm=(L().randomName?L().randomName(p.gender==='m'?'f':'m'):'');}catch(e){nm='';}
  if(!nm)nm='입사동기';
  ct.cohortMate={name:nm,rankIdx:(p.job.rankIdx||0),favor:50,since:s.clock,lastAdvance:s.clock};
 }
                                                              
 if(culture==='legacy'&&entry==='rolling'){
  p.job.salaryBoost=clamp(r2((p.job.salaryBoost||1)*1.07),1,2.2);
 }
                                                              
 if(p.job._b159Exec&&culture==='legacy'&&entry==='rolling'){
  ct.corePostDone=true;ct.corePost='타사 임원 헤드헌트 이직';ct.corePostBy='헤드헌트';
 }
 p.corpTrack=ct;
 return ct;
}

                                                            
function ranksOf(s,ri){
 var p=s&&s.player;
 if(ri&&ri.ranks&&ri.ranks.length)return ri.ranks;
 var co=companyOfPlayer(s);
 if(co&&co.ranks&&co.ranks.length)return co.ranks;
 var job=(L().JOB_MAP&&p&&p.job)?L().JOB_MAP[p.job.id]:null;
 return (job&&job.ranks)||[];
}
function rankTrackIdOf(s){
 var p=s&&s.player;if(!p||!p.job)return null;
 var co=companyOfPlayer(s);
 if(co)return co.rankTrackId||p.job.rankTrackId||'standard';
 return null;
}
function coreGateIdx(s,ri){
 var p=s&&s.player;if(!p||!p.job)return 99;
 if(p.job.companyId){
  var co=companyOfPlayer(s);
  var rt=(co&&co.rankTrackId)||p.job.rankTrackId||'standard';
  var T=L().COMPANY_RANK_TRACKS||{};var tr=T[rt]||T.standard||{};
  var es=tr.execStartIdx!=null?tr.execStartIdx:6;
  return Math.max(0,es-1);
 }
 var jd=JOB_DEF[p.job.id];
 return jd?jd.coreGate:99;
}
function ceoIdxOf(s,ri){
 var p=s&&s.player;
 if(ri&&ri.ceoRankIdx!=null)return ri.ceoRankIdx;
 var co=companyOfPlayer(s);
 if(co&&co.ceoRankIdx!=null)return co.ceoRankIdx;
 return 7;
}
function ownerOnlyNext(s,ct,ranks,nextIdx){
 if(!ct||ct.ownerType!=='owner')return false;
 var p=s&&s.player;if(!p||!p.job||!p.job.companyId)return false;
 var rt=rankTrackIdOf(s);var from=OWNER_TIER_FROM[rt];
 return from!=null&&nextIdx>=from&&nextIdx<ranks.length;
}
function boardGateNext(s,ct,ri,ranks,nextIdx){
 if(!ct||ct.ownerType!=='dispersed')return false;
 var p=s&&s.player;if(!p||!p.job)return false;
 if(nextIdx>=ranks.length)return false;
 if(p.job.companyId){
  var rt=rankTrackIdOf(s);var from=OWNER_TIER_FROM[rt];
  return from!=null&&nextIdx>=from;
 }
                                          
 if(p.job.id==='bank'&&nextIdx===ranks.length-1&&/행장/.test(String(ranks[nextIdx].name||'')))return true;
 return false;
}

                                                                   
function weightsFor(ct){
 if(!ct)return null;
 if(ct.culture==='merit')return {perf:0.60,skill:0.30,tenure:0.10};                            
 if(ct.entry==='open')return {tenure:0.40,politics:0.35,perf:0.25};
 if(ct.entry==='rolling'||ct.entry==='neutral')return {perf:0.55,skill:0.30,tenure:0.15};                                              
 return null;
}
function components(s,ri,ct){
 var p=s&&s.player;if(!p||!p.job)return {tenure:0,perf:0,skill:0,politics:0,cohortFavor:0,cohortBuff:0,activeBuff:0};
 var monthsNeed=(ri&&ri.monthsNeed)?ri.monthsNeed:1;
 var months=num(p.job.months,0);
 var tenure=clamp(100*months/Math.max(1,monthsNeed),0,100);
 var perf=clamp(num(p.job.perf,0),0,100);
 var st=p.stats||{};
 var certPts=0;try{certPts=sim.certPromoPoints?sim.certPromoPoints(s):0;}catch(e){}
 var skill=clamp(num(st.knowledge,0)*0.8+Math.min(20,num(certPts,0)*0.5),0,100);
 var cm=ct&&ct.cohortMate?ct.cohortMate:null;
 var cohortFavor=cm?clamp(num(cm.favor,0),0,100):0;
 var cohortBuff=(cm&&(cm.rankIdx||0)>(p.job.rankIdx||0))?10:0;                             
 var activeBuff=(ct&&ct.cohortBuffUntil&&s.clock<ct.cohortBuffUntil)?8:0;                    
 var politics=clamp(num(st.politics,0)*0.7+num(st.charm,0)*0.2+cohortFavor*0.2+cohortBuff+activeBuff,0,100);
 return {tenure:r1(tenure),perf:r1(perf),skill:r1(skill),politics:r1(politics),cohortFavor:r1(cohortFavor),cohortBuff:cohortBuff,activeBuff:activeBuff};
}
function scoreOf(ct,comp){
 var w=weightsFor(ct);if(!w||!comp||!ct)return null;
 var sc=0;for(var k in w)if(Object.prototype.hasOwnProperty.call(w,k))sc+=w[k]*(comp[k]||0);
 return Math.round(sc*10)/10;
}

                                                           
function ownerEligible(s,ct){
 var p=s.player;var co=companyOfPlayer(s);
 var shareOk=false,sharePct=0,shareDetail='지분 없음(비상장/미보유)';
 if(co&&co.isListed&&co.stockId){
  try{if(sim.ensureStockMeta)sim.ensureStockMeta(s,co.stockId);}catch(e){}
  try{
   var cc=sim.controlCheck(s,co.stockId);
   sharePct=num(cc.pct,0);
   shareOk=!!(cc.hasMajority||cc.solo);                                                                       
   shareDetail='지분 '+Math.round(sharePct*1000)/10+'%'+(cc.friendly?' + 우호 '+Math.round(cc.friendly*1000)/10+'%':'');
  }catch(e){}
 }
 var famOk=!!(p.spouse&&p.spouse.house&&p.spouse.house.kind==='chaebol');
 if(!famOk&&ct&&ct.inheritOwner)famOk=true;
 return {ok:(shareOk||famOk),shareOk:shareOk,famOk:famOk,sharePct:sharePct,shareDetail:shareDetail,listed:!!(co&&co.isListed&&co.stockId)};
}
                                                                   
function enforceOwnerChair(s,stockId){
 var p=s&&s.player;if(!p||!p.job||!p.job.companyId)return null;
 if(stockId&&p.job.companyId!==stockId)return null;
 var ct=ensureTrack(s);if(!ct||!ct.ownerChair)return null;
 if(ct.chairBy==='이사회 선임'||ct.chairBy==='가문')return null;
 var oe=ownerEligible(s,ct);if(oe.ok)return null;
 ct.ownerChair=false;ct.chairRevokedAt=s.clock;ct.chairRevokeReason='최대주주 지분 변동 — 경영권 유지선 미달';
 var ri=null;try{ri=sim.rankInfo(s);}catch(e){}
 var rt=rankTrackIdOf(s);var from=OWNER_TIER_FROM[rt];
 var prevRankNm=(ri&&ri.name)||ct.chairRank||'회장';
 if(from!=null&&(p.job.rankIdx||0)>=from){p.job.rankIdx=from-1;p.job.months=0;p.job.perf=0;}
 ct.ceoSince=0;ct.nextCeoReviewAt=0;
 var co=companyOfPlayer(s);var cname=co?co.name:'회사';
 try{pushFeed(s,'👑 '+cname+' '+prevRankNm+'직 상실 — 지분 '+oe.shareDetail+' (최대주주 지위 상실) · 전문경영인(CEO) 체제로 전환','bad');}catch(e179a){}
 try{pushNews(s,{tag:'[인사]',cat:'org',headline:'㈜'+cname+' '+p.name+' '+prevRankNm+' 사퇴 — 최대주주 지위 상실',body:'지분율이 경영권 유지선 아래로 낮아지며 '+p.name+'이(가) 최대주주 지위를 잃어 '+prevRankNm+'직에서 물러났다.',kind:'warn'});}catch(e179b){}
 return {revoked:true,sharePct:oe.sharePct};
}

                                                                
                                                               
   
function evaluate(s,ri,ct,comp,sc,opts){
 opts=opts||{};
 var p=s.player;var ranks=ranksOf(s,ri);var idx=p.job.rankIdx||0;var nextIdx=idx+1;
 var out={score:sc,cut:CUT,pass:false,passPre:false,exam:!!(ri&&ri.job&&ri.job.publicExam),
  coreOk:true,corePending:false,ownerBlocked:false,boardBlocked:false,ownerEligible:false,ownerTier:false,boardTier:false,
  nextIdx:nextIdx,nextName:(nextIdx<ranks.length?ranks[nextIdx].name:null),reasons:[]};
 var cg=coreGateIdx(s,ri);
 if(ct.culture==='legacy'){
  if(ct.entry==='open'){
   if(idx>=cg&&!ct.corePostDone){ct.corePostDone=true;ct.corePost='순환보직(기획·재무·전략)';ct.corePostBy='순환보직';}
  }else if(ct.entry==='rolling'||ct.entry==='neutral'){
   if(idx===cg&&!ct.corePostDone){out.coreOk=false;out.corePending=true;}
  }
 }
 if(nextIdx<ranks.length){
  if(ownerOnlyNext(s,ct,ranks,nextIdx)){
   out.ownerTier=true;
   var oe=ownerEligible(s,ct);out.ownerEligible=oe.ok;out.ownerBlocked=true;                                       
  }
  if(boardGateNext(s,ct,ri,ranks,nextIdx)){out.boardTier=true;out.boardBlocked=true;}
 }
 var scOk=(sc!=null&&sc>=CUT);
 if(!scOk)out.reasons.push('평가 점수 '+(sc==null?'-':sc)+' < 기준 '+CUT);
 if(out.corePending)out.reasons.push('핵심 보직(기획·재무·전략) 미충족');
 if(out.ownerTier)out.reasons.push(out.ownerEligible?'👑 오너 전용 — [👑 취임] 버튼으로 주주총회·이사회 취임':'👑 부회장·회장은 최대주주·오너 일가 전용');
 if(out.boardBlocked)out.reasons.push('🏛️ 이사회 선임 필요');
 out.passPre=scOk&&out.coreOk&&!out.ownerTier;
 out.pass=out.passPre&&!out.boardTier;
 return out;
}

                                                        
                                                              
                                                                       
   
function promoGate(s,ri,needPerf){
 var p=s&&s.player;if(!p||!p.job||!ri)return {handled:false};
 var ct=ensureTrack(s);if(!ct)return {handled:false};
                                                                                           
 if(ri.monthsNeed===null||ri.idx>=ri.max)return {handled:false};
 var exam=!!(ri.job&&ri.job.publicExam);
 if(num(p.job.months,0)<ri.monthsNeed)return {handled:true,examJob:exam,pass:false,waiting:true};
 var comp=components(s,ri,ct);var sc=scoreOf(ct,comp);
 var ev=evaluate(s,ri,ct,comp,sc);
 var pass=ev.pass;
 if(exam&&num(p.job.perf,0)<60){pass=false;if(ev.reasons.indexOf('실적 60 미만(시험 응시 하한)')<0)ev.reasons.push('실적 60 미만(시험 응시 하한)');}
 var d=dtOf(s.clock);var ym=d.y*12+d.m;
 if(!pass&&ct.lastGateYm!==ym){
  ct.lastGateYm=ym;
  pushFeed(s,'📊 승진 심사 대기 — '+ev.reasons.join(' · '),'warn');
 }
 return {handled:true,examJob:exam,pass:pass,score:sc,comp:comp,ev:ev};
}
                                                    
function promoBlock(s,ri){
 var p=s&&s.player;if(!p||!p.job||!ri)return null;
 var ct=ensureTrack(s);if(!ct)return null;                                                    
 var ranks=ranksOf(s,ri);var idx=p.job.rankIdx||0;var nextIdx=idx+1;
 if(nextIdx>=ranks.length)return null;
 if(ownerOnlyNext(s,ct,ranks,nextIdx)&&!ownerEligible(s,ct).ok)return 'owner-only';
 if(boardGateNext(s,ct,ri,ranks,nextIdx))return 'board';
 if(ct.culture==='legacy'){
  var cg=coreGateIdx(s,ri);
  if(idx===cg&&ct.entry!=='open'&&!ct.corePostDone)return 'core';
 }
 return null;
}
                                              
function examBlock(s,ri){
 var p=s&&s.player;if(!p||!p.job||!ri)return null;
 var ct=ensureTrack(s);if(!ct)return null;                                        
 if(!ri.job.publicExam)return null;
 var comp=components(s,ri,ct);var sc=scoreOf(ct,comp);
 var ev=evaluate(s,ri,ct,comp,sc);
 if(ev.corePending)return '🎯 핵심 보직(기획·재무·전략) 미경험 — 사내 공모·S등급 연속·타사 임원 헤드헌트 중 1개로 충족하세요';
 if(ev.ownerTier)return ev.ownerEligible?'👑 오너 전용 직위 — [👑 취임] 버튼으로 주주총회·이사회 취임하세요':'👑 부회장·회장은 최대주주·오너 일가 전용입니다';
 if(ev.boardBlocked)return '🏛️ 이사회 선임이 필요합니다';
 if(sc==null||sc<CUT)return '📊 승진 평가 점수 부족 ('+(sc==null?'-':sc)+'/'+CUT+') — 평가 공식('+formulaShort(ct)+')에 따라 실적·스킬·근속을 쌓으세요';
 return null;
}
function examChance(s,ri){
 var p=s&&s.player;if(!p||!p.job||!ri)return null;
 var ct=ensureTrack(s);if(!ct)return null;                                             
 var sc=scoreOf(ct,components(s,ri,ct));if(sc==null)return null;
 return clamp(0.5+(sc-CUT)/60,0.15,0.95);
}

                                                          
function monthlyTick(s){
 var p=s&&s.player;if(!p||!p.job)return null;
 var ct=ensureTrack(s);if(!ct)return null;
 var d=dtOf(s.clock);var ym=d.y*12+d.m;
 if(ct.lastMonth===ym)return ct;
 ct.lastMonth=ym;
 var ri=null;try{ri=sim.rankInfo(s);}catch(e){}
 if(!ri)return ct;
 var cg=coreGateIdx(s,ri);
 if(ct.culture==='legacy'&&ct.entry==='open'&&!ct.corePostDone&&(p.job.rankIdx||0)>=cg){
  ct.corePostDone=true;ct.corePost='순환보직(기획·재무·전략)';ct.corePostBy='순환보직';
  pushFeed(s,'🏢 순환보직 누적 — 핵심 보직(기획·재무·전략) 경험 자동 충족 (공채 트랙)','good');
 }
 var g=null;try{g=sim.perfGradeOf?sim.perfGradeOf(Math.floor(num(p.job.perf,0))):null;}catch(e){}
 if(g&&g.id==='S')ct.sStreak=num(ct.sStreak,0)+1;else ct.sStreak=0;
 if(ct.culture==='legacy'&&(ct.entry==='rolling'||ct.entry==='neutral')){                                                 
  if(ct.sStreak>=2&&!ct.corePostDone){
   ct.corePostDone=true;ct.corePost='실적 S등급 연속(대형 프로젝트 성공)';ct.corePostBy='S연속';
   pushFeed(s,'🚀 실적 S등급 '+ct.sStreak+'개월 연속 — 대형 프로젝트 성공 인정 · 핵심 보직 미션 충족','good');
  }
  if(ct.sStreak>=2&&ct.entry==='rolling')ct.specialPromo=true;
 }
 if(ct.cohortMate){
  var cm=ct.cohortMate;cm.favor=clamp(num(cm.favor,50)+0.5,0,100);
  var ranks=ranksOf(s,ri);var maxIdx=Math.max(0,ranks.length-1);
  var advAt=num(cm.lastAdvance,ct.joinedAt||s.clock);
  if(s.clock-advAt>=18*MONTH&&(cm.rankIdx||0)<maxIdx){
   cm.rankIdx=(cm.rankIdx||0)+1;cm.lastAdvance=s.clock;
   pushFeed(s,'🤝 동기 '+cm.name+' 승진 — '+ranks[cm.rankIdx].name+' (동기 라인 강화 · 추천 버프)','info');
  }
 }
 try{enforceOwnerChair(s);}catch(eOc179){}
 ceoReview(s,ct);
 return ct;
}
                                                   
function ceoReview(s,ct){
 var p=s&&s.player;if(!p||!p.job||!p.job.companyId)return null;
 ct=ct||ensureTrack(s);if(!ct)return null;
 if(ct.ownerChair&&ct.chairBy!=='이사회 선임')return null;                                                              
 var ri=null;try{ri=sim.rankInfo(s);}catch(e){}
 if(!ri)return null;
 var ceoIdx=ceoIdxOf(s,ri);
 if((p.job.rankIdx||0)<ceoIdx)return null;
 if(!ct.ceoSince){ct.ceoSince=s.clock;ct.nextCeoReviewAt=s.clock+12*MONTH;return {scheduled:true};}
 if(s.clock<(ct.nextCeoReviewAt||0))return null;
 ct.nextCeoReviewAt=s.clock+12*MONTH;
 ct.ceoReviews=num(ct.ceoReviews,0)+1;
 var perf=num(p.job.perf,0);
 if(perf<50){                            
  var fromName=ri.name;
  p.job.rankIdx=Math.max(0,ceoIdx-1);p.job.months=0;p.job.perf=0;
  ct.ceoFired=num(ct.ceoFired,0)+1;ct.ownerChair=false;
  var co=companyOfPlayer(s);
  pushFeed(s,'⚠️ 이사회 연임 심사 부적격 — '+fromName+' 해임·교체 (실적 '+Math.floor(perf)+'/50 미달) · 전임 임원으로 강등','bad');
  if(co){try{pushNews(s,{tag:'[인사]',cat:'org',headline:'㈜'+co.name+' 이사회, '+p.name+' '+fromName+' 해임 의결',body:'실적 부진을 이유로 이사회가 대표이사 교체를 의결했다.',kind:'warn'});}catch(e){}
   if(co.isListed&&co.stockId){var m=s.stocks&&s.stocks[co.stockId];if(m){m.ceo=null;}}}
  return {fired:true,perf:perf,reason:'실적 미달',rankIdx:p.job.rankIdx};
 }
 if(perf<70){
  var h=(zhash(String(s.clock)+':ceo:'+ct.ceoReviews)>>>0)/4294967296;
  if(h<0.4){
   var fromName2=ri.name;
   p.job.rankIdx=Math.max(0,ceoIdx-1);p.job.months=0;p.job.perf=0;
   ct.ceoFired=num(ct.ceoFired,0)+1;ct.ownerChair=false;
   pushFeed(s,'⚠️ 이사회 연임 심사 부적격 — '+fromName2+' 해임·교체 (실적 '+Math.floor(perf)+'/70 미달 · 교체 확률 40%)','bad');
   return {fired:true,perf:perf,reason:'실적 부족(확률적 교체)',rankIdx:p.job.rankIdx};
  }
  pushFeed(s,'⚖️ 이사회 연임 심사 — '+ri.name+' 연임 가결 (실적 '+Math.floor(perf)+'/70 · 교체 리스크 회피)','warn');
  return {fired:false,perf:perf,retained:true};
 }
 pushFeed(s,'⚖️ 이사회 연임 심사 통과 — '+ri.name+' 연임 ('+Math.floor(perf)+'/70)','good');
 return {fired:false,perf:perf,retained:true};
}
function layoffProbMul(s){
 var p=s&&s.player;if(!p||!p.job)return null;
 var ct=ensureTrack(s);if(!ct)return null;
 if(ct.entry==='neutral')return null;
 if(ct.culture==='legacy'&&ct.entry==='open')return 0.55;                       
 return 1;
}
function headhuntN(s,n){
 var ct=ensureTrack(s);if(!ct||ct.entry==='neutral')return n;
 if(ct.culture==='legacy'&&ct.entry==='rolling')return clamp(n+1,1,4);                         
 if(ct.culture==='merit')return clamp(n+1,1,4);
 return n;
}
                                                            
function prepHeadhunt(s){
 var p=s&&s.player;if(!p||!p.job)return null;
 var ct=ensureTrack(s);if(!ct)return null;
 return {ct:ct,rankIdx:(p.job.rankIdx||0),jobId:p.job.id,companyId:p.job.companyId||null};
}
function coreGateFromPrev(s,prev){
 if(!prev)return 99;
 if(prev.companyId){
  var co=null;try{co=sim.companyOf?sim.companyOf(s,prev.companyId):null;}catch(e){}
  var rt=(co&&co.rankTrackId)||'standard';
  var T=L().COMPANY_RANK_TRACKS||{};var tr=T[rt]||T.standard||{};
  var es=tr.execStartIdx!=null?tr.execStartIdx:6;
  return Math.max(0,es-1);
 }
 var jd=JOB_DEF[prev.jobId];
 return jd?jd.coreGate:99;
}
function onExecHeadhunt(s,js,prev){
 var p=s&&s.player;if(!p||!js)return;
 if(!prev)return;
 var ct=prev.ct;if(!ct)return;
 if(ct.culture!=='legacy'||ct.entry!=='rolling')return;
 var cg=coreGateFromPrev(s,prev);
 if((prev.rankIdx||0)!==cg)return;
 var co=null;try{co=js.companyId&&sim.companyOf?sim.companyOf(s,js.companyId):null;}catch(e){}
 if(!co)return;
 var T=L().COMPANY_RANK_TRACKS||{};var tr=T[co.rankTrackId]||T.standard||{};
 var ex=tr.execStartIdx!=null?tr.execStartIdx:6;
 js.rankIdx=Math.max(js.rankIdx||0,ex);
 js._b159Exec=true;
}

                                                                      
function applyHire(s,jobId,entry,opts){
 opts=opts||{};
 if(!TRACK_JOBS[jobId])return fail('기업 트랙 대상 직업이 아닙니다');
 var jd=JOB_DEF[jobId];
 if(entry==='open'&&jd.culture==='legacy'){
  var d=dtOf(s.clock);
  if(d.m!==3&&d.m!==9)return fail('공채 시즌이 아닙니다 (3월·9월) — 수시로 지원하세요');
 }
 var o={};for(var k in opts)if(Object.prototype.hasOwnProperty.call(opts,k))o[k]=opts[k];
 o.corpEntry=entry;
 if(!sim.actions||!sim.actions.applyJob)return fail('지원 기능을 사용할 수 없습니다');
 return sim.actions.applyJob(jobId,o);
}
function corePostApply(){
 var s=S(),p=s&&s.player;if(!s||!p||!p.job)return fail('직업 없음');
 var ct=ensureTrack(s);if(!ct)return fail('기업 트랙 대상 직업이 아닙니다');
                                                          
 if(ct.culture!=='legacy')return fail('성과형 기업은 핵심 보직 미션이 없습니다 (실적·스킬로 평가)');
 if(ct.corePostDone)return fail('이미 핵심 보직 경험을 충족했습니다'+(ct.corePost?' ('+ct.corePost+')':''));
 if(ct.entry==='open')return fail('공채 트랙은 순환보직으로 자동 충족됩니다');
 if(num(p.job.perf,0)<60)return fail('사내 공모 자격 — 실적 60 이상 필요 (현재 '+Math.floor(num(p.job.perf,0))+')');
 if(ct.corePostAt&&s.clock-ct.corePostAt<180*DAY_MIN)return fail('사내 공모 쿨다운 중 ('+Math.ceil((180*DAY_MIN-(s.clock-ct.corePostAt))/DAY_MIN)+'일)');
 var d=dtOf(s.clock);
 var pick=CORE_POSTS[Math.floor((zhash('core:'+(ct.hireYear||0)+':'+(p.job.rankIdx||0)+':'+d.y))%3)]||'기획';
 ct.corePostDone=true;ct.corePost=pick;ct.corePostBy='사내 공모';ct.corePostAt=s.clock;
 pushFeed(s,'📋 사내 공모 합격 — 핵심 부서('+pick+') 1년 파견·이동 경험 충족 (부장→임원 문턱 통과)','good');
 return ok({corePost:pick});
}
function bigProject(){
 var s=S(),p=s&&s.player;if(!s||!p||!p.job)return fail('직업 없음');
 var ct=ensureTrack(s);if(!ct)return fail('기업 트랙 대상 직업이 아닙니다');
                                                          
 if(ct.culture!=='legacy')return fail('성과형 기업은 핵심 보직 미션이 없습니다');
 if(ct.corePostDone)return fail('이미 핵심 보직 경험을 충족했습니다');
 if(ct.entry==='open')return fail('공채 트랙은 순환보직으로 자동 충족됩니다');
 if(num(p.job.perf,0)<90)return fail('대형 프로젝트 성공 조건 — 실적 S등급(90 이상) 필요 (현재 '+Math.floor(num(p.job.perf,0))+')');
 ct.corePostDone=true;ct.corePost='대형 프로젝트 성공';ct.corePostBy='프로젝트';ct.corePostAt=s.clock;
 pushFeed(s,'🚀 대형 프로젝트 성공 — 핵심 보직 미션 면제 충족 (수시 트랙 돌파구)','good');
 return ok({corePost:ct.corePost});
}
function cohortRecommend(){
 var s=S(),p=s&&s.player;if(!s||!p||!p.job)return fail('직업 없음');
 var ct=ensureTrack(s);if(!ct||!ct.cohortMate)return fail('공채 동기가 없습니다 (공채·전통형 입사자만)');
 var cm=ct.cohortMate;
 if((cm.rankIdx||0)<=(p.job.rankIdx||0))return fail('동기 '+cm.name+'가 아직 상위 직급이 아닙니다 — 동기 진급 후 추천 버프');
 if(num(cm.favor,0)<40)return fail('동기 호감도 40 이상 필요 (현재 '+Math.round(num(cm.favor,0))+')');
 if(ct.cohortRecAt&&s.clock-ct.cohortRecAt<360*DAY_MIN)return fail('동기 추천 쿨다운 중 ('+Math.ceil((360*DAY_MIN-(s.clock-ct.cohortRecAt))/DAY_MIN)+'일)');
 cm.favor=clamp(num(cm.favor,50)+10,0,100);ct.cohortRecAt=s.clock;ct.cohortBuffUntil=s.clock+180*DAY_MIN;
 pushFeed(s,'🙋 동기 '+cm.name+' 추천 — 정치·인맥 버프 +8 (6개월) · 동기 호감도 '+Math.round(cm.favor),'good');
 return ok({favor:cm.favor,buffUntil:ct.cohortBuffUntil});
}
function specialPromo(){
 var s=S(),p=s&&s.player;if(!s||!p||!p.job)return fail('직업 없음');
 var ct=ensureTrack(s);if(!ct)return fail('기업 트랙 대상 직업이 아닙니다');
 if(ct.entry==='neutral')return fail('구세이브(트랙 미지정)');
 if(!(ct.culture==='legacy'&&ct.entry==='rolling'))return fail('특진은 전통형 수시 트랙 전용입니다 (실적 S등급 연속)');
 if(!ct.specialPromo)return fail('특진 기회 — 실적 S등급(90+) 2개월 연속 달성 필요 (현재 연속 '+num(ct.sStreak,0)+'개월)');
 var ri=null;try{ri=sim.rankInfo(s);}catch(e){}
 if(!ri||ri.monthsNeed===null||ri.idx>=ri.max)return fail('이미 최고 직급입니다');
                                                                                                            
 if(ri.job&&ri.job.publicExam){
  if(num(p.job.months,0)<ri.monthsNeed)return fail('공채 직위는 승진 시험·근속으로만 승급할 수 있습니다 — 특진 불가 (근속 '+num(p.job.months,0)+'/'+ri.monthsNeed+'개월)');
  return fail('공채 직위는 승진 시험으로만 승급할 수 있습니다 — 특진 불가');
 }
 var pb=promoBlock(s,ri);
 if(pb==='owner-only')return fail('👑 부회장·회장은 최대주주·오너 일가 전용입니다');
 if(pb==='board')return fail('🏛️ 이사회 선임이 필요한 직위입니다');
 if(pb==='core')return fail('🎯 핵심 보직(기획·재무·전략) 미충족');
 var before=ri.name;
 var okP=sim.promoteJob?sim.promoteJob(s,false):false;
 if(!okP)return fail('특진 승격에 실패했습니다');
 ct.specialPromo=false;ct.sStreak=0;
 pushFeed(s,'⚡ 특진 승인 — 실적 S등급 연속 달성 · '+before+' → '+((sim.rankInfo(s)||{}).name||''),'good');
 return ok({promoted:true});
}
function chairInvest(){
 var s=S(),p=s&&s.player;if(!s||!p||!p.job)return fail('직업 없음');
 var ct=ensureTrack(s);if(!ct)return fail('기업 트랙 대상 직업이 아닙니다');
                                                          
 var ri=null;try{ri=sim.rankInfo(s);}catch(e){}
 if(!ri)return fail('직업 없음');
 var ranks=ranksOf(s,ri);var idx=p.job.rankIdx||0;var nextIdx=idx+1;
 if(nextIdx>=ranks.length)return fail('이미 최고 직급입니다');
 if(!ownerOnlyNext(s,ct,ranks,nextIdx))return fail('다음 직급('+(ranks[nextIdx]?ranks[nextIdx].name:'')+')은 오너 전용 직위가 아닙니다');
 var oe=ownerEligible(s,ct);
 if(!oe.ok)return fail('👑 '+ranks[nextIdx].name+'은 최대주주(단독 최대주주 15%+ 또는 우호지분 포함 과반) 또는 오너 일가 혼인·상속만 가능합니다');
 var co=companyOfPlayer(s);
 p.job.rankIdx=nextIdx;p.job.months=0;p.job.perf=0;
 ct.ownerChair=true;ct.chairAt=s.clock;ct.chairRank=ranks[nextIdx].name;ct.chairBy=(oe.shareOk?'지분':'가문');
 if(co&&co.isListed&&co.stockId){try{var m=s.stocks&&s.stocks[co.stockId];if(m)m.ceo=p.name;}catch(e){}}
 var cname=co?co.name:'회사';
 pushFeed(s,'👑 '+cname+' '+ranks[nextIdx].name+' 취임 — '+p.name+' ('+(oe.shareOk?'최대주주 지분 '+oe.shareDetail:'오너 일가 혼인·상속')+' · 주주총회·이사회 선임)','good');
 try{pushNews(s,{tag:'[인사]',cat:'org',headline:'㈜'+cname+' '+p.name+' 신임 '+ranks[nextIdx].name+' 취임',body:p.name+'이(가) '+(oe.shareOk?'최대주주 지위(지분 '+oe.shareDetail+')':'오너 일가')+'를 바탕으로 '+ranks[nextIdx].name+'에 취임했다.',kind:'good'});}catch(e){}
 return ok({rankIdx:nextIdx,rankName:ranks[nextIdx].name});
}
function boardAppoint(){
 var s=S(),p=s&&s.player;if(!s||!p||!p.job)return fail('직업 없음');
 var ct=ensureTrack(s);if(!ct)return fail('기업 트랙 대상 직업이 아닙니다');
                                                          
 var ri=null;try{ri=sim.rankInfo(s);}catch(e){}
 if(!ri)return fail('직업 없음');
 var ranks=ranksOf(s,ri);var idx=p.job.rankIdx||0;var nextIdx=idx+1;
 if(nextIdx>=ranks.length)return fail('이미 최고 직급입니다');
 if(!boardGateNext(s,ct,ri,ranks,nextIdx))return fail('이사회 선임 대상 직위가 아닙니다');
 if(ri.monthsNeed===null||num(p.job.months,0)<ri.monthsNeed)return fail('근속 기간 부족 ('+num(p.job.months,0)+'/'+ri.monthsNeed+'개월)');
 if(num(p.job.perf,0)<60)return fail('실적 부족 ('+Math.floor(num(p.job.perf,0))+'/60)');
 var comp=components(s,ri,ct);var sc=scoreOf(ct,comp);
 var ev=evaluate(s,ri,ct,comp,sc,{ignoreBoard:true});
 if(!ev.passPre)return fail('이사회 선임 요건 미달 — '+ev.reasons.filter(function(x){return x.indexOf('이사회')<0;}).join(' · '));
                             
 p.job.rankIdx=nextIdx;p.job.months=0;p.job.perf=0;
 ct.ownerChair=false;ct.chairAt=s.clock;ct.chairRank=ranks[nextIdx].name;ct.chairBy='이사회 선임';                                                                          
 var co=companyOfPlayer(s);var cname=co?co.name:(ri.job.name||'기관');
 pushFeed(s,'🏛️ 이사회 선임 — '+cname+' '+ranks[nextIdx].name+' 취임 ('+p.name+' · 소유분산 기업·전문경영인)','good');
 try{pushNews(s,{tag:'[인사]',cat:'org',headline:cname+' 이사회, '+p.name+' '+ranks[nextIdx].name+' 선임',body:'이사회가 '+p.name+'을(를) '+ranks[nextIdx].name+'으로 선임했다.',kind:'good'});}catch(e){}
 return ok({rankIdx:nextIdx,rankName:ranks[nextIdx].name});
}
function execHeadhunt(){
 var s=S(),p=s&&s.player;if(!s||!p||!p.job)return fail('직업 없음');
 var ct=ensureTrack(s);if(!ct)return fail('기업 트랙 대상 직업이 아닙니다');
 if(ct.entry==='neutral')return fail('구세이브(트랙 미지정)');
 if(!(ct.culture==='legacy'&&ct.entry==='rolling'))return fail('타사 임원 헤드헌트 이직은 전통형 수시 트랙(부장) 돌파구입니다');
 var ri=null;try{ri=sim.rankInfo(s);}catch(e){}
 if(!ri)return fail('직업 없음');
 if((p.job.rankIdx||0)!==coreGateIdx(s,ri))return fail('부장(임원 직전) 단계에서만 타사 임원 헤드헌트 이직이 가능합니다');
 if(ct.corePostDone)return fail('이미 핵심 보직 경험을 충족했습니다');
 var offers=Array.isArray(p.headhuntOffers)?p.headhuntOffers:[];
 if(offers.length){
  var r=sim.actions.acceptHeadhunt(0);
  return r;
 }
 var r2=sim.actions.requestHeadhunt();
 if(r2&&r2.ok===false)return r2;
 pushFeed(s,'🎯 헤드헌터 프로필 등록 완료 — 제안 도착 후 [타사 임원 헤드헌트 이직]을 다시 눌러 수락하세요','info');
 return ok({offers:(p.headhuntOffers||[]).length});
}

                                                                      
var A=null;
function attach(h){A=h||A||{};return API;}
function esc(s){if(A&&A.esc)return A.esc(String(s));return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function tag(label,tone){
 var st=tone==='open'?'color:#9FE3B0;background:rgba(74,222,128,.14);border:1px solid rgba(74,222,128,.38)'
  :tone==='rolling'?'color:#BFD7FF;background:rgba(120,170,255,.14);border:1px solid rgba(120,170,255,.36)'
  :tone==='legacy'?'color:#F2D9A6;background:rgba(214,158,70,.14);border:1px solid rgba(214,158,70,.38)'
  :tone==='merit'?'color:#9BE7E0;background:rgba(56,189,180,.14);border:1px solid rgba(56,189,180,.38)'
  :tone==='owner'?'color:#FFD27A;background:rgba(245,185,66,.16);border:1px solid rgba(245,185,66,.42)'
  :tone==='dispersed'?'color:#C9D6E8;background:rgba(159,178,196,.14);border:1px solid rgba(159,178,196,.30)'
  :'color:#C3D3E2;background:rgba(159,178,196,.14);border:1px solid rgba(159,178,196,.30)';
 return '<span class="tag b159-badge" style="'+st+';font-size:10.5px;padding:1px 7px;white-space:nowrap">'+label+'</span>';
}
function entryLabel(ct){return ct.entry==='open'?'📋 공채':(ct.entry==='rolling'?'🍃 수시':'기존 세이브');}
function cultureLabel(ct){return ct.culture==='legacy'?'🏛️ 전통형':'⚡ 성과형';}
function ownerLabel(ct){return ct.ownerType==='owner'?'👑 오너형':'🏛️ 소유분산';}
function formulaShort(ct){
 if(ct.culture==='merit')return '실적 60% + 스킬 30% + 근속 10%';
 if(ct.entry==='open')return '근속 40% + 정치·인맥 35% + 실적 25%';
 if(ct.entry==='rolling'||ct.entry==='neutral')return '실적 55% + 직무 스킬 30% + 근속 15%';                                  
 return '기존 규칙';
}

function badgesHtml(s,p,ri){
 var ct=ensureTrack(s);if(!ct)return '';
 var ranks=ranksOf(s,ri);
 var chips=[];
 chips.push('<span class="tag b159-badge" id="b159-entry-chip" data-entry="'+ct.entry+'" style="font-size:10.5px;padding:1px 7px;white-space:nowrap;'+(ct.entry==='open'?'color:#9FE3B0;background:rgba(74,222,128,.14);border:1px solid rgba(74,222,128,.38)':(ct.entry==='rolling'?'color:#BFD7FF;background:rgba(120,170,255,.14);border:1px solid rgba(120,170,255,.36)':'color:#C3D3E2;background:rgba(159,178,196,.14);border:1px solid rgba(159,178,196,.30)'))+'">'+entryLabel(ct)+'</span>');
 chips.push('<span class="tag b159-badge" id="b159-culture-chip" data-culture="'+ct.culture+'" style="font-size:10.5px;padding:1px 7px;white-space:nowrap;'+(ct.culture==='legacy'?'color:#F2D9A6;background:rgba(214,158,70,.14);border:1px solid rgba(214,158,70,.38)':'color:#9BE7E0;background:rgba(56,189,180,.14);border:1px solid rgba(56,189,180,.38)')+'">'+cultureLabel(ct)+'</span>');
 chips.push('<span class="tag b159-badge" id="b159-owner-chip" data-owner="'+ct.ownerType+'" style="font-size:10.5px;padding:1px 7px;white-space:nowrap;'+(ct.ownerType==='owner'?'color:#FFD27A;background:rgba(245,185,66,.16);border:1px solid rgba(245,185,66,.42)':'color:#C9D6E8;background:rgba(159,178,196,.14);border:1px solid rgba(159,178,196,.30)')+'">'+ownerLabel(ct)+'</span>');
 if(ct.cohortMate){
  var cm=ct.cohortMate;var rk=ranks[Math.min(ranks.length-1,(cm.rankIdx||0))];
  chips.push('<span class="tag b159-badge" id="b159-cohort-chip" style="font-size:10.5px;padding:1px 7px;white-space:nowrap;color:#D9C8FF;background:rgba(160,130,255,.14);border:1px solid rgba(160,130,255,.36)">🤝 동기 '+esc(cm.name)+(rk?' · '+esc(rk.name):'')+'</span>');
 }
 return '<div class="spec-chips" id="my-job-corp-badges" style="margin-top:4px">'+chips.join('')+'</div>';
}

function formulaHtml(s,p,ri){
 var ct=ensureTrack(s);if(!ct)return '';
 var comp=components(s,ri,ct);var sc=scoreOf(ct,comp);
 try{evaluate(s,ri,ct,comp,sc);}catch(eEvUi){}                       
 var wTxt=formulaShort(ct)+(ct.entry==='neutral'?' · 트랙 미지정(수시형 기준)':'');                  
 var scTxt=(sc!=null)?(' · 현재 평가점수 <b>'+sc+'</b> / 기준 '+CUT):'';
 var html='<div class="note" id="my-job-corp-formula" style="margin-top:6px"><b>📊 승진 평가 공식</b> — '+wTxt+scTxt;
 if(ct.culture==='legacy'){
  var coreTxt;
  if(ct.entry==='open')coreTxt=(ct.corePostDone?'✅ 순환보직 자동 충족':'순환보직 — 부장 도달 시 자동 충족');
  else if(ct.entry==='neutral')coreTxt=(ct.corePostDone?'✅ 충족':'기존 세이브 — 핵심 보직 미션(사내 공모·S등급 연속) 필요');                  
  else coreTxt=(ct.corePostDone?'✅ 충족'+(ct.corePost?' ('+esc(ct.corePost)+')':''):'❌ 미충족 — 사내 공모 · S등급 연속 · 타사 임원 헤드헌트 중 1개');
  html+='<br><b>🎯 핵심 보직(기획·재무·전략)</b>: '+coreTxt;
 }
 html+='</div>';
 var ranks=ranksOf(s,ri);var ceoIdx=ceoIdxOf(s,ri);
 if(ct.ownerType==='owner'&&(OWNER_TIER_FROM[rankTrackIdOf(s)]!=null)){
  var ceoName=ranks[ceoIdx]?ranks[ceoIdx].name:'사장';
  html+='<div class="note" id="my-job-owner-cap" style="margin-top:4px">👑 부회장·회장은 <b>최대주주·오너 일가 전용</b> — 전문경영인 상한: '+esc(ceoName)+' (연임 심사 대상)</div>';
 }else if(ct.ownerType==='dispersed'&&ranks.length){
  var top=ranks[ranks.length-1];
  html+='<div class="note" id="my-job-owner-cap" style="margin-top:4px">🏛️ 소유분산 — 오너 없음 · 이사회 선임으로 '+esc(top?top.name:'최고직')+'까지 도달 가능</div>';
 }
 return html;
}

function ladderBadge(s,p,ri,i,r){
 var ct=ensureTrack(s);if(!ct)return '';
 var ranks=ranksOf(s,ri);
 if(!p.job.companyId){
  if(ct.ownerType==='dispersed'&&i===ranks.length-1&&p.job.id==='bank'&&/행장/.test(String(r.name||''))){
   return ' <span class="tag b159-board-badge" data-b159-tier="board" style="color:#C9D6E8;background:rgba(159,178,196,.14);border:1px solid rgba(159,178,196,.34);font-size:10px;padding:1px 6px;white-space:nowrap">🏛️ 이사회 선임</span>';
  }
  return '';
 }
 var rt=rankTrackIdOf(s);var from=OWNER_TIER_FROM[rt];
 if(from==null||i<from)return '';
 if(ct.ownerType==='owner'){
  return ' <span class="tag b159-owner-badge" data-b159-tier="owner" style="color:#FFD27A;background:rgba(245,185,66,.16);border:1px solid rgba(245,185,66,.42);font-size:10px;padding:1px 6px;white-space:nowrap">👑 최대주주·오너 전용</span>';
 }
 return ' <span class="tag b159-board-badge" data-b159-tier="board" style="color:#C9D6E8;background:rgba(159,178,196,.14);border:1px solid rgba(159,178,196,.34);font-size:10px;padding:1px 6px;white-space:nowrap">🏛️ 이사회 선임</span>';
}

function btnHtml(id,label,enabled,title,action){
 return '<button type="button" class="btn'+(enabled?' primary':'')+' b159-act" id="'+id+'" data-a="'+action+'" '+(enabled?'':'disabled')+(title?' title="'+esc(title)+'"':'')+'>'+label+'</button>';
}
function actionsHtml(s,p,ri){
 var ct=ensureTrack(s);if(!ct)return '';
                                                                             
 var ranks=ranksOf(s,ri);var idx=p.job.rankIdx||0;var nextIdx=idx+1;
 var cg=coreGateIdx(s,ri);
 var btns=[];
 var perf=num(p.job.perf,0);
               
 if(ct.cohortMate){
  var cm=ct.cohortMate;
  var up=(cm.rankIdx||0)>idx;
  var cd=ct.cohortRecAt&&(s.clock-ct.cohortRecAt)<360*DAY_MIN;
  var en=up&&num(cm.favor,0)>=40&&!cd;
  var ttl=up?(cd?'쿨다운 중':'동기 호감도 '+Math.round(num(cm.favor,0))):'동기 '+cm.name+' 진급 후 추천 버프';
  btns.push(btnHtml('b159-cohort-btn','🙋 동기 추천 요청',en,ttl,'corpB159CohortRecommend'));
 }
                                                                     
 if(ct.culture==='legacy'&&(ct.entry==='rolling'||ct.entry==='neutral')&&!ct.corePostDone){
  btns.push(btnHtml('b159-corepost-btn','📋 사내 공모 — 핵심 부서(기획·재무·전략) 이동',perf>=60,perf>=60?'핵심 부서 1년 파견·이동 경험 충족':'실적 60 이상 필요 (현재 '+Math.floor(perf)+')','corpB159CorePostApply'));
  if(perf>=90)btns.push(btnHtml('b159-bigproject-btn','🚀 대형 프로젝트 성공',true,'실적 S등급(90+) — 핵심 보직 미션 면제','corpB159BigProject'));
  if(idx===cg&&ct.entry==='rolling')btns.push(btnHtml('b159-headhunt-btn','🎯 타사 임원 헤드헌트 이직',true,'부장 → 타사 임원(상무·이사) 헤드헌트 이직 — 핵심 보직 면제','corpB159ExecHeadhunt'));                                         
 }
 if(ct.specialPromo&&ct.culture==='legacy'&&ct.entry==='rolling'){
  btns.push(btnHtml('b159-special-btn','⚡ 특진 지원 (실적 S 연속)',true,'실적 S등급 연속 — 다음 급을 건너뛰지 않고 바로 승진','corpB159SpecialPromo'));
 }
                                         
 if(nextIdx<ranks.length&&ownerOnlyNext(s,ct,ranks,nextIdx)){
  var oe=ownerEligible(s,ct);
  var nm=ranks[nextIdx].name;
  btns.push(btnHtml('b159-chair-btn','👑 '+esc(nm)+' 취임',oe.ok,oe.ok?('최대주주 지분/오너 일가 자격 충족 — '+oe.shareDetail):'최대주주(단독 15%+ 또는 우호지분 포함 과반) 또는 오너 일가 혼인·상속 필요','corpB159ChairInvest'));
 }
                        
 if(nextIdx<ranks.length&&boardGateNext(s,ct,ri,ranks,nextIdx)){
  var comp=components(s,ri,ct);var sc=scoreOf(ct,comp);
  var ev=evaluate(s,ri,ct,comp,sc,{ignoreBoard:true});
  var okM=(ri.monthsNeed!==null&&num(p.job.months,0)>=ri.monthsNeed);
  var okP=perf>=60;
  var en=okM&&okP&&ev.passPre;
  var nm2=ranks[nextIdx].name;
  btns.push(btnHtml('b159-board-btn','🏛️ 이사회 선임 ('+esc(nm2)+')',en,en?'이사회 선임 요건 충족 — 소유분산 기업 전문경영인':'요건: 근속 '+ri.monthsNeed+'개월 · 실적 60+ · 평가점수 '+CUT+'+ & 핵심 보직','corpB159BoardAppoint'));
 }
 if(!btns.length)return '';
 return '<div class="btn-row b159-actions" id="my-job-corp-actions" style="flex-wrap:wrap;gap:6px;margin-top:8px">'+btns.join('')+'</div>';
}

                                         
function applyButtons(s,p,jd,chk){
 if(!jd||!TRACK_JOBS[jd.id])return '';
 var okA=!!(chk&&chk.ok&&!p.job);
 var d=dtOf(s.clock);var season=(d.m===3||d.m===9);
 var culture=JOB_DEF[jd.id].culture;
 if(culture==='merit'){
  return '<button type="button" class="btn'+(okA?' primary':'')+'" data-a="corpB159Apply" data-id="'+jd.id+'" data-entry="rolling" '+(okA?'':'disabled')+' title="성과형 — 실적·스킬 중심 (공채·수시 차별 없음)">지원</button>';
 }
 var t1=okA?(season?'공채 시즌 (3·9월)':'공채 시즌이 아닙니다 (3월·9월) — 수시로 지원하세요'):'조건 미달';
 var t2=okA?'수시 — 상시 지원 · 초봉 협상 +7%':'조건 미달';
 return '<button type="button" class="btn'+(okA&&season?' primary':'')+'" data-a="corpB159Apply" data-id="'+jd.id+'" data-entry="open" '+(okA&&season?'':'disabled')+' title="'+esc(t1)+'">공채</button>'+
        '<button type="button" class="btn" data-a="corpB159Apply" data-id="'+jd.id+'" data-entry="rolling" '+(okA?'':'disabled')+' title="'+esc(t2)+'">수시</button>';
}

                                                                      
var ACT={
 Apply:function(s,d){return applyHire(s,d.id,d.entry||'rolling',{});},
 CorePostApply:function(){return corePostApply();},
 BigProject:function(){return bigProject();},
 CohortRecommend:function(){return cohortRecommend();},
 SpecialPromo:function(){return specialPromo();},
 ChairInvest:function(){return chairInvest();},
 BoardAppoint:function(){return boardAppoint();},
 ExecHeadhunt:function(){return execHeadhunt();}
};
function act(a,d){
 if(!a||String(a).indexOf('corpB159')!==0)return false;
 var s=S();if(!s||!s.player)return false;
 var fn=ACT[String(a).slice(8)];
 var res;
 try{res=fn?fn(s,d||{}):fail('알 수 없는 기업 트랙 액션');}catch(e){res=fail('처리 오류: '+String(e&&e.message||e).slice(0,80));}
 try{if(res&&res.msg&&A&&A.toast)A.toast(res.msg);}catch(e0){}
 try{if(A&&A.afterAction)A.afterAction();}catch(e1){}
 return true;
}

                                                                      
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('corpB159',60,function(s,d){try{return monthlyTick(s);}catch(e){return null;}});}catch(e){}

var API={v:159,VERSION:VERSION,
 TRACK_JOBS:TRACK_JOBS,JOB_DEF:JOB_DEF,OWNER_TIER_FROM:OWNER_TIER_FROM,CUT:CUT,CORE_POSTS:CORE_POSTS,
 cultureOfCompany:cultureOfCompany,ownerOfCompany:ownerOfCompany,
 ensure:ensureTrack,profile:ensureTrack,onHire:onHire,
 ranksOf:ranksOf,rankTrackIdOf:rankTrackIdOf,coreGateIdx:coreGateIdx,ceoIdxOf:ceoIdxOf,
 ownerOnlyNext:ownerOnlyNext,boardGateNext:boardGateNext,
 weightsFor:weightsFor,components:components,scoreOf:scoreOf,evaluate:evaluate,formulaShort:formulaShort,
 promoGate:promoGate,promoBlock:promoBlock,examBlock:examBlock,examChance:examChance,
 tickMonthly:monthlyTick,ceoReview:ceoReview,layoffProbMul:layoffProbMul,headhuntN:headhuntN,onExecHeadhunt:onExecHeadhunt,prepHeadhunt:prepHeadhunt,coreGateFromPrev:coreGateFromPrev,
 ownerEligible:ownerEligible,enforceOwnerChair:enforceOwnerChair,applyHire:applyHire,applyButtons:applyButtons,
 corePostApply:corePostApply,bigProject:bigProject,cohortRecommend:cohortRecommend,specialPromo:specialPromo,chairInvest:chairInvest,boardAppoint:boardAppoint,execHeadhunt:execHeadhunt,
 badgesHtml:badgesHtml,formulaHtml:formulaHtml,ladderBadge:ladderBadge,actionsHtml:actionsHtml,
 act:act,attach:attach
};
sim.corpB159=API;root.RW_CORP_B159=API;
})(typeof window!=='undefined'?window:globalThis);
                                 
                                   
                                                                 
                                                       
                                                                                                       
                                                                             
                                                                                    
                                                                                                            
                                                                                            
                                                                                                    
                                                                                                      
                                                                                                     
   
(function(root){
'use strict';
var sim=root.RW_SIM;if(!sim)return;
var INT=sim._int||{};
function L(){return (INT.L||root.RW_LIFE||{});}
var B159=root.RW_CORP_B159||(sim&&sim.corpB159)||null;
var VERSION='CORP-B164';
var A=null;
function attach(h){A=h||A||{};return API;}
var OLD_APPLY_BUTTONS=(B159&&typeof B159.applyButtons==='function')?B159.applyButtons:null;

function S(){return sim.state;}
function dtOf(c){try{return sim.dt(c);}catch(e){return{y:1970,m:1,d:1};}}
function esc(s){if(A&&A.esc)return A.esc(String(s));return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function ui(){if(A&&A.UI)return A.UI;try{if(typeof UI!=='undefined')return UI;}catch(e){}return null;}
function jp(){var u=ui();return (u&&u.jobPick)?u.jobPick:null;}
function entryMap(){var j=jp();if(!j)return {};if(!j.corpEntryFor||typeof j.corpEntryFor!=='object'){try{j.corpEntryFor={};}catch(e){return {};}}return j.corpEntryFor;}

function isSeason(s){var d=dtOf(s&&s.clock);return d.m===3||d.m===9;}
function defaultEntry(s){return isSeason(s)?'open':'rolling';}
function entryOf(s,jobId){var m=entryMap();var v=m[jobId];if(v==='open'||v==='rolling')return v;return defaultEntry(s);}
function setEntry(jobId,entry){if(entry!=='open'&&entry!=='rolling')return false;var m=entryMap();m[jobId]=entry;return true;}
function defOf(jobId){try{return (B159&&B159.JOB_DEF)?B159.JOB_DEF[jobId]:null;}catch(e){return null;}}
function trackOk(jobId){try{return !!(B159&&B159.TRACK_JOBS&&B159.TRACK_JOBS[jobId]);}catch(e){return false;}}
function cultureOf(jobId){var d=defOf(jobId);return d?d.culture:'legacy';}

                                      
function guideText(jobId,entry){
 var c=cultureOf(jobId);
 if(c==='merit')return '성과형 — 승진 평가: 실적 60% + 스킬 30% + 근속 10% · 공채·수시 차별 없음(동기 라인·초봉 협상·순환보직 없음)';
 if(entry==='open')return '공채(open) — 승진 평가: 근속 40% + 정치·인맥 35% + 실적 25% · 입사 동기 라인 자동 생성 · 부장→임원 순환보직 자동 충족 · 공채 시즌(3·9월)만 지원 · 구조조정 방어↑';
 return '수시(rolling) — 승진 평가: 실적 55% + 직무 스킬 30% + 근속 15% · 초봉·성과급 협상 +7% · 동기 라인 없음 · 상시 지원 · 부장→임원 핵심 보직은 사내 공모·대형 프로젝트·타사 임원 헤드헌트로 돌파';
}
function entryName(entry){return entry==='open'?'공채':'수시';}

                                    
function pickGroupHtml(s,jobId,entry,disabled){
 var onO=entry==='open',onR=entry==='rolling';
 var dis=disabled?' disabled':'';
 var dTxt='전형 토글 — 선택만 바뀌고 입사되지 않습니다. 아래 [지원하기]로 제출하세요';
 return '<div class="b164-pick-group" id="b164-pick-'+esc(jobId)+'" data-job="'+esc(jobId)+'" data-entry="'+esc(entry)+'" role="group" aria-label="전형 선택 (공채/수시)" style="display:flex;flex-direction:column;align-items:flex-end;gap:3px">'+
  '<div class="b164-pick-label" style="font-size:9.5px;line-height:1.1;color:var(--quiet);white-space:nowrap">전형 선택</div>'+
  '<div class="b164-pick-chips" style="display:flex;gap:4px;flex-wrap:nowrap">'+
   '<button type="button" class="chip sm b164-pick-btn'+(onO?' on':'')+'" data-a="corpB164Pick" data-id="'+esc(jobId)+'" data-entry="open" aria-pressed="'+(onO?'true':'false')+'"'+dis+' title="공채 선택 — '+esc(dTxt)+' (3·9월 시즌 · 동기 라인 · 근속 40% + 정치·인맥 35% + 실적 25%)">공채</button>'+
   '<button type="button" class="chip sm b164-pick-btn'+(onR?' on':'')+'" data-a="corpB164Pick" data-id="'+esc(jobId)+'" data-entry="rolling" aria-pressed="'+(onR?'true':'false')+'"'+dis+' title="수시 선택 — '+esc(dTxt)+' (상시 지원 · 초봉 협상 +7% · 실적 55% + 직무 스킬 30% + 근속 15%)">수시</button>'+
  '</div></div>';
}

                                                                              
function applyBtnHtml(s,p,jd,chk,entry){
 var okA=!!(chk&&chk.ok&&!p.job);
 var c=cultureOf(jd.id);
 var can=okA;var why='';
 if(!okA){why=(chk&&chk.reasons&&chk.reasons.length)?('지원 조건 미달: '+chk.reasons.join(', ')):'지원 조건 미달';}
 else if(c==='legacy'&&entry==='open'&&!isSeason(s)){can=false;why='지금은 공채 시즌이 아닙니다(3·9월) — 수시를 선택하거나 3·9월에 지원하세요';}
 var lbl=(c==='legacy')?('지원하기 · '+entryName(entry)):'지원하기';
 return '<button type="button" class="btn'+(can?' primary':'')+' b164-apply-btn" id="b164-apply-'+esc(jd.id)+'" data-a="applyJob" data-id="'+esc(jd.id)+'" data-corp-entry="'+esc(c==='legacy'?entry:'rolling')+'"'+(can?'':' disabled')+(why?' title="'+esc(why)+'"':'')+'>'+lbl+'</button>';
}

                                                                  
function applyButtonsB164(s,p,jd,chk){
 if(!jd||!trackOk(jd.id))return OLD_APPLY_BUTTONS?OLD_APPLY_BUTTONS(s,p,jd,chk):'';
 var c=cultureOf(jd.id);
 var entry=entryOf(s,jd.id);
 if(c==='merit'){
                                                              
  return applyBtnHtml(s,p,jd,chk,'rolling');
 }
 var dis=!!p.job;                                
 var g=pickGroupHtml(s,jd.id,entry,dis);
 var om=jp()&&jp().officeMode?jp().officeMode:'tier';
 if(jd.id==='office'&&om==='tier'){
                                                                              
  return g;
 }
 return g+'<div style="margin-top:4px;display:flex;justify-content:flex-end">'+applyBtnHtml(s,p,jd,chk,entry)+'</div>';
}

                                                               
function officeTierApplyHtml(s,p,jd,chk){
 if(!jd||jd.id!=='office')return '';
 var LC=L();
 var entry=entryOf(s,'office');
 var j=(jp()||{});
 var trs=(LC.CORP_TRACKS||[]);var tr=null;for(var i=0;i<trs.length;i++)if(trs[i].id===j.track){tr=trs[i];break;}if(!tr)tr=trs[0]||null;
 var cs=(LC.CORP_SIZES||{})[j.corpSize]||(LC.CORP_SIZES||{}).mid||null;
 var okA=!!(chk&&chk.ok&&!p.job);
 var season=isSeason(s);
 var can=okA&&!(entry==='open'&&!season);
 var why='';
 if(!okA)why=(chk&&chk.reasons&&chk.reasons.length)?('지원 조건 미달: '+chk.reasons.join(', ')):'지원 조건 미달';
 else if(entry==='open'&&!season)why='지금은 공채 시즌이 아닙니다(3·9월) — 수시를 선택하거나 3·9월에 지원하세요';
 var lbl='지원하기 · '+entryName(entry);
 var h='<div class="note b164-entry-summary" id="b164-entry-summary" data-entry="'+esc(entry)+'" data-job="office" style="margin-top:8px">'+
  '<b>📋 현재 선택한 전형: '+entryName(entry)+'</b> <span class="muted" style="font-size:11px">(상단 우측 [공채] [수시] 는 전형 선택 토글 — 눌러도 입사되지 않고 이 [지원하기]로 제출됩니다)</span>'+
  '<br><span class="muted">직무: '+esc(tr?tr.name:'-')+' · 기업 규모: '+esc(cs?cs.name:'-')+'</span>'+
  '<br><span class="b164-guide">'+esc(guideText('office',entry))+'</span>'+
  (why?'<div class="bad b164-apply-why" id="b164-apply-why" style="margin-top:3px">'+esc(why)+'</div>':'')+
  '</div>'+
  '<div style="height:6px"></div>'+
  '<button type="button" class="btn'+(can?' primary':'')+' full b164-apply-btn" id="b164-office-apply-btn" data-a="applyJob" data-id="office" data-corp-entry="'+esc(entry)+'"'+(can?'':' disabled')+(why?' title="'+esc(why)+'"':'')+'>'+lbl+'</button>';
 return h;
}

                                                               
function actB164(a,d){
 if(!a||String(a).indexOf('corpB164')!==0)return false;
 var s=S();if(!s||!s.player)return false;
 if(a==='corpB164Pick'){
  var id=d&&d.id,entry=d&&d.entry;
  if(!id||!trackOk(id))return true;
  if(s.player.job){try{if(A&&A.toast)A.toast('재직 중에는 전형을 바꿀 수 없습니다');}catch(e0){}return true;}
  if(!setEntry(id,entry))return true;
  try{if(A&&A.afterAction)A.afterAction();}catch(e1){}
  return true;
 }
 return false;
}

var API={v:164,VERSION:VERSION,
 entryOf:entryOf,defaultEntry:defaultEntry,setEntry:setEntry,isSeason:isSeason,
 guideText:guideText,cultureOf:cultureOf,trackOk:trackOk,
 pickGroupHtml:pickGroupHtml,applyBtnHtml:applyBtnHtml,officeTierApplyHtml:officeTierApplyHtml,applyButtons:applyButtonsB164,
 act:actB164,attach:attach,
 oldApplyButtons:OLD_APPLY_BUTTONS
};
try{sim.corpB164=API;root.RW_CORP_B164=API;}catch(e0){}
try{ if(B159){B159.applyButtons=applyButtonsB164; if(sim.corpB159&&sim.corpB159!==B159)sim.corpB159.applyButtons=applyButtonsB164;} }catch(e1){}
})(typeof window!=='undefined'?window:globalThis);
                                 

                                                                          
(function(root){
'use strict';
var sim=root.RW_SIM;if(!sim)return;
if(sim.bankSettleB163&&sim.bankSettleB163.v===163){try{root.RW_B163=sim.bankSettleB163;}catch(e0){}return;}
var V=163,PREFIX='b125:',DAY=1440,MONTH=Math.round(30.44*DAY);
var INT=sim._int||{};
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function r0(v){return Math.round(+v||0);}
function cl(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function Lc(){return root.RW_LIFE||INT.L||{};}
function fwx(v){try{return sim.fmtWonX?sim.fmtWonX(v):(String(Math.round(v||0))+'원');}catch(e){return String(Math.round(v||0))+'원';}}
function pushFeed(s,text,kind){try{if(INT.pushFeed)INT.pushFeed(s,text,kind);else if(sim.pushFeed)sim.pushFeed(s,text,kind);}catch(e){}}
function ledgerAdd(s,kind,label,amt,allowZero,detail){try{if(INT.ledgerAdd)INT.ledgerAdd(s,kind,label,amt,!!allowZero,detail);else if(sim.ledgerAdd)sim.ledgerAdd(s,kind,label,amt,!!allowZero,detail);}catch(e){}}
function instOf(id){try{return sim.finInst?sim.finInst(id):null;}catch(e){return null;}}
function instName(id){try{var i=instOf(id);return(i&&sim.finName)?sim.finName(i):String(id||'은행');}catch(e){return String(id||'은행');}}
function dtOf(s){try{return sim.dt(s.clock||0);}catch(e){return{y:0,m:1,d:1,dayKey:''};}}
function taxOf(s,gross,kind,opts){try{var t=sim.finIncomeTax(s,gross,kind,opts);return t||{gross:gross,withheld:0,net:gross};}catch(e){return{gross:gross,withheld:0,net:gross};}}
function healthOf(s,instId){try{return sim.finHealthOf?sim.finHealthOf(s,instId):null;}catch(e){return null;}}
function findBiz(s,uid){var bl=(s&&s.player&&s.player.businesses)||[];for(var i=0;i<bl.length;i++){if(bl[i]&&String(bl[i].uid)===String(uid))return bl[i];}return null;}

                                                                                           
                                                                                             
function permClosed(b){
  if(!b)return false;
  if(b.seized||b.auctionSold||b.bankrupt||b.closed||b.closedAt||b.closedClock)return true;
  if(b.voluntaryClosed&&(b.seized||b.closedAt))return true;
  var ck=String(b.closureKind||b.status||b.state||'');
  if(/폐업|압류|파산|청산|closed|bankrupt/.test(ck))return true;
  return false;
}
                                                         
                                                       
function isForced(b){
  if(!b)return false;
  if(b.voluntaryClosed)return false;
  if(b.auctionSold||b.taxLien)return true;
  var t=String(b.closureKind||'')+' '+String(b.seizedReason||'');
  return /압류|공매|파산|강제|몰수/.test(t);
}
function isClosedOwnInst(s,st,instId){
  if(String(instId).indexOf(PREFIX)!==0)return false;
  var u=String(instId).slice(PREFIX.length);
  var b=findBiz(s,u);
  if(b)return permClosed(b);
  var r=st&&st.regs&&st.regs[u];return !!(r&&r.closedAt);
}
function findActiveAcct(s,F,st,closedInstId,kind,extOnly){
  var list=[],A=F.accounts||[],pid=(kind==='sec')?F.primarySecId:F.primaryBankId;
  for(var i=0;i<A.length;i++){var a=A[i];if(!a||a.status!=='active'||a.kind!==kind||a.instId===closedInstId)continue;if(extOnly&&String(a.instId||'').indexOf(PREFIX)===0)continue;if(isClosedOwnInst(s,st,a.instId))continue;var h=healthOf(s,a.instId);if(h&&(h.state==='suspend'||h.state==='closed'))continue;list.push(a);}
  for(var j=0;j<list.length;j++){if(list[j].instId===pid)return list[j];}
  return list.length?list[0]:null;
}
                                                                           
function pickDest(s,F,st,closedInstId){
  var a=findActiveAcct(s,F,st,closedInstId,'bank',true);
  return a?{acct:a}:null;
}
function hasExposure(s,F,st,instId){
  var i,A=F.accounts||[];for(i=0;i<A.length;i++){if(A[i]&&A[i].status!=='closed'&&A[i].instId===instId)return true;}
  var D=F.deposits||[];for(i=0;i<D.length;i++){if(D[i]&&D[i].status==='active'&&D[i].instId===instId)return true;}
  var S=F.savings||[];for(i=0;i<S.length;i++){if(S[i]&&S[i].status==='active'&&S[i].instId===instId)return true;}
  var C=F.cma||[];for(i=0;i<C.length;i++){if(C[i]&&C[i].status==='active'&&C[i].instId===instId)return true;}
  var X=F.fxDeposits||[];for(i=0;i<X.length;i++){if(X[i]&&X[i].status==='active'&&X[i].instId===instId)return true;}
  var K=F.cards||[];for(i=0;i<K.length;i++){if(K[i]&&K[i].status==='active'&&K[i].instId===instId)return true;}
  var pn=F.pension||{};
  if(pn.sav&&pn.sav.instId===instId)return true;
  if(pn.irp&&pn.irp.instId===instId)return true;
  if(F.isa&&F.isa.status==='active'&&F.isa.instId===instId)return true;
  var L=(s.player&&s.player.loans)||[];for(i=0;i<L.length;i++){if(L[i]&&L[i].finId===instId&&L[i].status!=='closed'&&L[i].status!=='bankrupt'&&!L[i].claimTransferredAt)return true;}
  var CL=F.cardLoans||[];for(i=0;i<CL.length;i++){if(CL[i]&&CL[i].instId===instId&&CL[i].status==='active'&&!CL[i].claimTransferredAt)return true;}
  var PL=F.capLoans||[];for(i=0;i<PL.length;i++){if(PL[i]&&PL[i].instId===instId&&PL[i].status==='active'&&!PL[i].claimTransferredAt)return true;}
  return false;
}

function settleOne(s,p,F,st,b,reg,uid){
  var now=nz(s.clock,0);
  var instId=reg.id;
  var name=reg.name||instName(instId);
  var forced=isForced(b);
  var f=(b.ops&&b.ops.finOps117)||null;
  var inst0=instOf(instId);
  var pkey=(inst0&&inst0.protectKey)||instId;

                   
  var accts=[],deps=[],savs=[],cmas=[],fxs=[],cards=[];
  (F.accounts||[]).forEach(function(a){if(a&&a.status!=='closed'&&a.instId===instId)accts.push(a);});
  (F.deposits||[]).forEach(function(d){if(d&&d.status==='active'&&d.instId===instId)deps.push(d);});
  (F.savings||[]).forEach(function(v){if(v&&v.status==='active'&&v.instId===instId)savs.push(v);});
  (F.cma||[]).forEach(function(c){if(c&&c.status==='active'&&c.instId===instId)cmas.push(c);});
  (F.fxDeposits||[]).forEach(function(x){if(x&&x.status==='active'&&x.instId===instId)fxs.push(x);});
  (F.cards||[]).forEach(function(c){if(c&&c.status==='active'&&c.instId===instId)cards.push(c);});

                                     
  var covered=0,limit=0;
  if(forced){try{covered=nz(sim.finProtectionUsed(s,pkey),0);}catch(e){covered=0;}limit=(Lc().FIN2_TAX&&Lc().FIN2_TAX.protectionLimit)||50000000;}

                                     
  var claims=[],lostInvest=0;
  deps.forEach(function(d){
    var principal=Math.max(0,r0(nz(d.principal,0)));
    var months=nz(d.months,12);
    var fullGross=r0(principal*nz(d.rate,0)/100*months/12);
    var openAt=nz(d.openedAt,now),mat=nz(d.matureAt,0);
    var term=mat>openAt?(mat-openAt):Math.max(1,months*30.44*DAY);
    var ratio=cl((now-openAt)/term,0,1);
    var gross=r0(fullGross*ratio);
    var tx=taxOf(s,gross,(d.taxType==='mutual')?'mutual':'interest',{balance:principal});
    claims.push({t:'dep',obj:d,principal:principal,gross:gross,net:Math.max(0,r0(tx.net||0)),gov:0});
  });
  savs.forEach(function(v){
    var n=Math.max(0,r0(nz(v.paidCount,0))),M=nz(v.monthly,0),rt=nz(v.rate,0);
    var gross=r0(M*rt/100/12*(n*(n+1)/2));
    var isY=(v.kind==='youth');
    var tx=isY?{net:gross,withheld:0}:taxOf(s,gross,(v.taxType==='mutual')?'mutual':'interest',{balance:nz(v.paidTotal,0)});
    var gov=isY?Math.max(0,r0(nz(v.govAdd,0))):0;
    claims.push({t:'sav',obj:v,principal:Math.max(0,r0(nz(v.paidTotal,0))),gross:gross,net:Math.max(0,r0(tx.net||0)),gov:gov});
  });
  cmas.forEach(function(c){
    var bal=Math.max(0,r0(nz(c.balance,0)));
    if(c.kind!=='cd')lostInvest+=bal;
    var days=Math.max(0,(now-nz(c.lastAccrualAt,nz(c.openedAt,now)))/DAY);
    var gross=r0(bal*nz(c.rate,0)/100*days/365);
    var tx=taxOf(s,gross,'interest');
    claims.push({t:'cma',obj:c,principal:bal,gross:gross,net:Math.max(0,r0(tx.net||0)),gov:0});
  });
  var fxRows=[];
  fxs.forEach(function(x){
    var fxr=0;try{fxr=nz(sim.fxRateSafe(s,x.cur),0);}catch(e){fxr=0;}
    var baseAmt=nz(x.amount,0);
    var grossKrw=0,netKrw=0;
    if(fxr>0){
      var dd=0;
      if(nz(x.termMonths,0)===0){dd=Math.max(0,(now-nz(x.lastAccrualAt,nz(x.openedAt,now)))/DAY);}
      else{dd=Math.max(1,(now-nz(x.openedAt,now))/DAY);}
      grossKrw=r0(baseAmt*nz(x.rate,0)/100*dd/365*fxr);
      if(grossKrw>0){var txF=taxOf(s,grossKrw,'interest');netKrw=Math.max(0,r0(txF.net||0));}
    }
    fxRows.push({x:x,fxr:fxr,baseAmt:baseAmt,grossKrw:grossKrw,netKrw:netKrw,spreadPct:nz(x.spreadPct,0)/100,amt:baseAmt,krwOut:r0(nz(x.costKrw,0)),cost:r0(nz(x.costKrw,0))});
  });

                                                   
                                                                    
  var shortfall=0,fxNetKrw=0;
  if(!forced){
    var netSum=0;claims.forEach(function(c){netSum+=c.net;});
    var fxNetSum=0;fxRows.forEach(function(r){fxNetSum+=r.netKrw;});
    var totNet=netSum+fxNetSum;
    if(totNet>0){
      var eqAvail=Infinity;
      if(f&&isFinite(f.eq))eqAvail=Math.max(0,r0(f.eq)-1);
      if(totNet>eqAvail){
        var sc=eqAvail/totNet;
        claims.forEach(function(c){c.net=Math.max(0,Math.floor(c.net*sc));});
        fxRows.forEach(function(r){r.netKrw=Math.max(0,Math.floor(r.netKrw*sc));});
        var after=0;claims.forEach(function(c){after+=c.net;});fxRows.forEach(function(r){after+=r.netKrw;});
        shortfall=totNet-after;
      }
    }
  }
  fxRows.forEach(function(r){
    if(forced){r.krwOut=0;return;}
    if(r.fxr>0){r.amt=Math.round((r.baseAmt+r.netKrw/r.fxr)*100)/100;r.krwOut=r0(r.amt*r.fxr*(1-r.spreadPct));fxNetKrw+=r.netKrw;}
    else{r.krwOut=r0(nz(r.x.costKrw,0));}
  });

  var dest=forced?null:pickDest(s,F,st,instId);
  var items=[];
  var out={uid:String(uid),name:name,mode:(forced?'forced':'voluntary'),accountsClosed:0,walletRefunded:0,deposits:0,depositPayout:0,savings:0,savingsPayout:0,cma:0,cmaPayout:0,fx:0,fxPayout:0,
    interestGross:0,interestNet:0,fxNetKrw:fxNetKrw,fxEqCharged:0,interestShortfall:shortfall,cardsClosed:0,revolvingTransferred:0,loansTransferred:0,covered:covered,insurancePaid:0,lostOver:0,lostInvest:lostInvest,
    totalPaid:0,cashDelta:0,dest:(dest&&dest.acct)?dest.acct.id:'cash'};

                    
  var closedIds={};
  accts.forEach(function(a){
    closedIds[a.id]=1;
    var bal=Math.max(0,r0(nz(a.wallet&&a.wallet.balance,0)));
    if(a.wallet)a.wallet.balance=0;
    a.status='closed';a.closedAt=now;a.b163=1;a.b163Kind=out.mode;
    a.closeNote=forced?'은행 강제청산 — 예금자보호 정산 (잔액 0)':('은행 폐업 청산 — 잔액 '+fwx(bal)+' 전액 환급');
    (F.openLog||(F.openLog=[])).push({instId:instId,kind:a.kind,at:0,channel:'settled',closedAt:now,closedByB163:1});
    out.accountsClosed++;out.walletRefunded+=bal;
    if(bal>0){
      if(forced)items.push({k:'금융',t:'입출금 잔액 강제청산 — '+a.label+' '+fwx(bal)+' (예금자보호 정산)',a:0});
      else items.push({k:'금융',t:'입출금 잔액 전액 환급 — '+a.label+' '+fwx(bal),a:bal});
    }
  });

                         
  claims.forEach(function(c){
    var o=c.obj;o.closedAt=now;o.b163=1;
    if(c.t==='dep'){
      o.interestGross=c.gross;
      if(forced){o.status='closed';o.payout=0;o.interestNet=0;o.closeNote='은행 강제청산 — 예금자보호 정산';out.deposits++;items.push({k:'금융',t:'정기예금 「'+(o.name||'정기예금')+'」 강제청산 — 원금 '+fwx(c.principal)+' 예금자보호 정산',a:0});}
      else{var payD=r0(c.principal+c.net);o.status='closed';o.payout=payD;o.interestNet=c.net;o.closeNote='은행 폐업 청산 — 원금+경과이자 지급';out.deposits++;out.depositPayout+=payD;out.interestGross+=c.gross;out.interestNet+=c.net;
        items.push({k:'금융',t:'정기예금 「'+(o.name||'정기예금')+'」 중도청산 — 원금 '+fwx(c.principal)+' + 경과이자 세후 '+fwx(c.net)+(o.taxType==='mutual'?'':' (세전 '+fwx(c.gross)+')'),a:payD});}
    }else if(c.t==='sav'){
      o.interestGross=c.gross;
      if(forced){o.status='broken';o.brokenAt=now;o.payout=0;o.interestNet=0;o.closeNote='은행 강제청산 — 예금자보호 정산';out.savings++;items.push({k:'금융',t:'적금 「'+(o.name||'적금')+'」 강제청산 — 납입 '+fwx(c.principal)+' 예금자보호 정산',a:0});}
      else{var payS=r0(c.principal+c.gov+c.net);o.status='closed';o.payout=payS;o.interestNet=c.net;o.closeNote='은행 폐업 청산 — 납입원금+경과이자 지급';out.savings++;out.savingsPayout+=payS;out.interestGross+=c.gross;out.interestNet+=c.net;
        items.push({k:'금융',t:'적금 「'+(o.name||'적금')+'」 중도청산 — 납입 '+fwx(c.principal)+(c.gov>0?' + 정부기여금 '+fwx(c.gov):'')+' + 경과이자 세후 '+fwx(c.net),a:payS});}
    }else{
      o.interestGross=c.gross;
      if(forced){o.status='closed';o.balance=0;o.payout=0;o.closeNote='은행 강제청산 — 예금자보호 정산';out.cma++;items.push({k:'금융',t:'「'+(o.name||'CMA')+'」 강제청산 — '+(o.kind==='cd'?'예금자보호 정산 ':'예보 밖 손실 ')+fwx(c.principal),a:0});}
      else{var payC=r0(c.principal+c.net);o.status='closed';o.payout=payC;o.closeNote='은행 폐업 청산 — 경과이자 지급';out.cma++;out.cmaPayout+=payC;out.interestGross+=c.gross;out.interestNet+=c.net;
        items.push({k:'금융',t:'「'+(o.name||'CMA')+'」 중도청산 — '+fwx(c.principal)+' + 경과이자 세후 '+fwx(c.net),a:payC});}
    }
  });

                  
  fxRows.forEach(function(r){
    var x=r.x;x.closedAt=now;x.b163=1;
    if(forced){x.status='closed';x.krwOut=0;x.pnl=-r.cost;x.closeNote='은행 강제청산 — 예금자보호 정산(원화환산 한도 합산)';out.fx++;items.push({k:'금융',t:x.cur+' 외화예금 강제청산 — 원화환산 '+fwx(r.cost)+' 예금자보호 정산',a:0});}
    else{x.status='closed';x.krwOut=r.krwOut;x.pnl=r.krwOut-r.cost;x.closeNote='은행 폐업 청산 — 원화 환전 지급';out.fx++;out.fxPayout+=r.krwOut;
      items.push({k:'금융',t:x.cur+' 외화예금 청산 — '+Number(r.amt).toFixed(2)+' '+x.cur+' → 원화 '+fwx(r.krwOut)+' (환차'+(r.krwOut-r.cost>=0?'익':'손')+' '+fwx(Math.abs(r.krwOut-r.cost))+')',a:r.krwOut});}
  });

                                                             
  cards.forEach(function(c){
    var rev=c.revolving;
    if(rev){
      var rb=Math.max(0,r0(nz(rev.balance,0)+nz(rev.accrued,0)));
      if(rb>0){
        (F.cardLoans||(F.cardLoans=[])).push({id:'crd:b163:'+c.id,cardId:c.id,instId:instId,kind:'long',name:'리볼빙 청산 이관',principal:rb,rate:nz(rev.rate,16.5),termMonths:1,total:1,monthlyPay:rb,left:1,paidTotal:0,startedAt:now,nextDueAt:now+MONTH,status:'active',overdue:0,fromB163:1});
        rev.balance=0;rev.accrued=0;rev.on=false;out.revolvingTransferred+=rb;
        items.push({k:'금융',t:'카드 리볼빙 잔액 '+fwx(rb)+' — 청산 채권 이관 (상환 의무 유지)',a:0});
      }
    }
    c.status='closed';c.closedAt=now;c.b163=1;
    c.closeNote=(forced?'은행 강제청산':'은행 폐업')+' — 카드 해지 (할부·카드대출금은 청산 채권으로 상환 지속)';
    out.cardsClosed++;
  });

                                                            
  (p.loans||[]).forEach(function(l){if(l&&l.finId===instId&&l.status!=='closed'&&l.status!=='bankrupt'&&!l.claimTransferredAt){l.claimTransferredAt=now;l.b163Claim='청산 채권 이관 — 상환 의무 유지';out.loansTransferred++;}});
  (F.cardLoans||[]).forEach(function(l){if(l&&l.instId===instId&&l.status==='active'&&!l.claimTransferredAt){l.claimTransferredAt=now;l.b163Claim='청산 채권 이관 — 상환 의무 유지';out.loansTransferred++;}});
  (F.capLoans||[]).forEach(function(l){if(l&&l.instId===instId&&l.status==='active'&&!l.claimTransferredAt){l.claimTransferredAt=now;l.b163Claim='청산 채권 이관 — 상환 의무 유지';out.loansTransferred++;}});
  if(out.loansTransferred>0)items.push({k:'금융',t:'대출·카드대출·할부 '+out.loansTransferred+'건 — 청산 채권 이관 (채무 유지·상환 지속)',a:0});

                                      
  var pn=F.pension||{};
  ['sav','irp'].forEach(function(k){
    var q=pn[k];if(!q||q.instId!==instId)return;
    var nb=(q.kindInst==='sec')?findActiveAcct(s,F,st,instId,'sec'):findActiveAcct(s,F,st,instId,'bank');
    var newId=nb?nb.instId:(q.kindInst==='sec'?'mirae':'kb');
    if(newId&&newId!==instId){q.instId=newId;q.b163TransferAt=now;items.push({k:'금융',t:(k==='irp'?'IRP':'연금저축')+' 수탁기관 이관 — '+instName(newId)+' (잔액 '+fwx(nz(q.balance,0))+' 유지)',a:0});}
  });

                                         
  var isa=F.isa;
  if(isa&&isa.status==='active'&&(isa.instId===instId||(isa.acctId&&closedIds[isa.acctId]))){
    var tgt=null;
    if(isa.type==='broker')tgt=findActiveAcct(s,F,st,instId,'sec');
    if(!tgt)tgt=findActiveAcct(s,F,st,instId,'bank');
    if(tgt){isa.instId=tgt.instId;isa.acctId=tgt.id;items.push({k:'금융',t:'ISA 계좌 이관 — '+instName(tgt.instId)+' (잔액 '+fwx(nz(isa.balance,0))+' 유지)',a:0});}
    else{isa.instId='kb';isa.acctId=null;}
    isa.b163=1;isa.b163TransferAt=now;
  }

                                                                 
  var rep=(dest&&dest.acct)?dest.acct.id:null;
  ['bonds','funds','els'].forEach(function(k){(F[k]||[]).forEach(function(it){if(it&&it.acctId&&closedIds[it.acctId]){it.acctId=rep;it.b163AcctAt=now;}});});

                   
  if(!forced){
    var grand=out.walletRefunded+out.depositPayout+out.savingsPayout+out.cmaPayout+out.fxPayout;
    out.totalPaid=grand;
                                                                                                   
    var eqNowB163=(f&&isFinite(f.eq))?Math.max(0,r0(f.eq)):0;
    var saneCeilB163=Math.max(1000000000000,eqNowB163*14*2);
    out.saneCeil=saneCeilB163;out.anomaly=(grand>saneCeilB163)?1:0;
    if(out.anomaly){items.push({k:'금융',t:'⚠ 비정상 대형 예치 '+fwx(grand)+' (은행 자기자본 '+fwx(eqNowB163)+' 대비 정상 상한 '+fwx(saneCeilB163)+' 초과) — 계좌 원장 잔액 기준 전액, 현금 대신 타행 주거래 계좌로 이체',a:0});}
    if(grand>0){
      if(dest&&dest.acct){dest.acct.wallet=dest.acct.wallet||{balance:0};dest.acct.wallet.balance=r0(nz(dest.acct.wallet.balance,0)+grand);out.dest=dest.acct.id;out.cashDelta=0;}
      else{p.cash=r0(nz(p.cash,0)+grand);out.dest='cash';out.cashDelta=grand;}
    }
    var earnAll=out.interestNet+fxNetKrw;
    if(earnAll>0)p.lifetime.earned=nz(p.lifetime.earned,0)+earnAll;
    if(fxNetKrw>0&&f&&isFinite(f.eq)){
      var b43=r0(f.eq);f.eq=Math.max(1,b43-fxNetKrw);out.fxEqCharged=b43-f.eq;
      if(out.fxEqCharged>0)items.push({k:'금융',t:'외화예금 경과이자 자기자본 차감 '+fwx(out.fxEqCharged),a:0});
    }
    if(F.primaryBankId===instId){F.primaryBankId=(dest&&dest.acct)?dest.acct.instId:'kb';}
    if(grand>0||items.length){
      var destTxt=(dest&&dest.acct)?('주거래 계좌 '+(dest.acct.label||instName(dest.acct.instId))):'현금';
      ledgerAdd(s,'금융','🏦 폐업 은행 청산·환급 — '+name+' '+fwx(grand),out.cashDelta,true,items);
      pushFeed(s,'🏦 폐업 은행 청산 완료 — '+name+' · 내 계좌·예금·적금·CMA·외화예금 '+fwx(grand)+' → '+destTxt+' 환급 (계좌 '+out.accountsClosed+'개 폐쇄'+
        (out.deposits?' · 정기예금 '+out.deposits+'건':'')+(out.savings?' · 적금 '+out.savings+'건':'')+(out.cma?' · CMA '+out.cma+'건':'')+(out.fx?' · 외화 '+out.fx+'건':'')+
        (earnAll>0?' · 경과이자 세후 '+fwx(earnAll):'')+(shortfall>0?' · 자기자본 부족 이자 미지급 '+fwx(shortfall):'')+
        (out.loansTransferred?' · 청산 채권 이관 '+out.loansTransferred+'건':'')+(out.anomaly?' · ⚠ 비정상 대형 예치(원장 기준 전액·타행 계좌 이체)':'')+')','money');
    }
  }else{
    var paid=Math.min(covered,limit);
    out.insurancePaid=paid;out.lostOver=Math.max(0,covered-paid);out.totalPaid=paid;out.cashDelta=paid;
    if(paid>0){p.cash=r0(nz(p.cash,0)+paid);p.lifetime.earned=nz(p.lifetime.earned,0)+paid;}
    items.unshift({k:'금융',t:'예금보험공사 예금자보호 지급 — 보호대상 '+fwx(covered)+' 중 한도 '+fwx(limit)+' 지급',a:paid});
    if(out.lostOver>0)items.push({k:'금융',t:'예금자보호 한도 초과 손실 '+fwx(out.lostOver)+' (미회수)',a:0});
    if(out.lostInvest>0)items.push({k:'금융',t:'예보 밖 단기금융·투자 손실 '+fwx(out.lostInvest)+' (미회수)',a:0});
    ledgerAdd(s,'금융','💥 강제청산·예금자보호 정산 — '+name+' '+fwx(paid),paid,true,items);
    pushFeed(s,'💥 '+name+' 강제청산 — 예금보험공사 '+fwx(paid)+' 지급'+(out.lostOver>0?' · 한도 초과 손실 '+fwx(out.lostOver):'')+(out.lostInvest>0?' · 예보 밖 손실 '+fwx(out.lostInvest):'')+' · 계좌 '+out.accountsClosed+'개 청산','bad');
    if(F.primaryBankId===instId){var nbk=findActiveAcct(s,F,st,instId,'bank');F.primaryBankId=nbk?nbk.instId:'kb';}
  }

                                                           
  if(f&&typeof f==='object'){f.extDep=0;f.extNow=0;f.extAcc=0;f.extW=0;f.extSeenAt=now;f.extUsed=0;f.totDep=nz(f.dep,0);}
  if(b.ops)b.ops.deposits=r0((f?nz(f.dep,0):0)/1e8);
  reg.b163SettledAt=now;reg.b163Mode=out.mode;

                                                     
  try{if(sim.bizFin125&&typeof sim.bizFin125.tick==='function')sim.bizFin125.tick(s,dtOf(s));}catch(eT){}
  out.eqAfter=(f&&isFinite(f.eq))?r0(f.eq):null;
  return out;
}

var _busy=false;
function sweep(s,trigger){
  if(!s||!s.player)return [];
  if(_busy)return [];
  var p=s.player,F=p.fin,st=p.bizFin125;
  if(!F||!st||!st.regs)return [];
  _busy=true;
  var out=[];
  try{
    Object.keys(st.regs).forEach(function(uid){
      try{
        var reg=st.regs[uid];
        if(!reg||reg.sub!=='bank')return;
        if(reg.b163SettledAt&&!hasExposure(s,F,st,reg.id))return;
        var b=findBiz(s,uid);
        if(!b||!permClosed(b))return;
        if(!hasExposure(s,F,st,reg.id))return;
        var res=settleOne(s,p,F,st,b,reg,uid);
        if(res){res.trigger=trigger||'';out.push(res);}
      }catch(eOne){try{if(root.console&&root.console.warn)root.console.warn('[B163] settle failed',uid,eOne&&eOne.message);}catch(eC){}}
    });
  }finally{_busy=false;}
  return out;
}

                                                                 
var origSync=null;
try{
  origSync=sim.bizFin125Sync;
  if(typeof origSync==='function'&&!origSync.__b163w){
    var wSync=function(s){
      s=s||sim.state;
      var r;try{r=origSync.apply(this,arguments);}catch(e0){}
      try{if(s&&s.player)sweep(s,'sync');}catch(e1){}
      return r;
    };
    wSync.__b163w=true;
    sim.bizFin125Sync=wSync;
  }
}catch(eS){}
try{
  var origClose=sim.closeBiz;
  if(typeof origClose==='function'&&!origClose.__b163w){
    var wClose=function(uid){
      var r=origClose.apply(this,arguments);
      try{
        if(r&&r.ok!==false){
          var s=sim.state;
          if(s&&s.player){
            try{if(typeof origSync==='function')origSync.call(sim,s);else if(sim.bizFin125Sync)sim.bizFin125Sync(s);}catch(e2){}
            var list=sweep(s,'closeBiz');
            var hit=null;for(var i=0;i<list.length;i++){if(String(list[i].uid)===String(uid)){hit=list[i];break;}}
            if(hit){r.bankLiquidation=hit;r.b163Refund=hit.totalPaid||0;}
          }
        }
      }catch(e3){}
      return r;
    };
    wClose.__b163w=true;
    sim.closeBiz=wClose;
    if(sim.actions&&typeof sim.actions.closeBiz==='function'&&!sim.actions.closeBiz.__b163w)sim.actions.closeBiz=wClose;
  }
}catch(eCb){}
try{
  var origLoad=sim.load;
  if(typeof origLoad==='function'&&!origLoad.__b163w){
    var wLoad=function(){
      var ok=origLoad.apply(this,arguments);
      try{if(ok&&sim.state&&sim.state.player){if(sim.bizFin125Sync)sim.bizFin125Sync(sim.state);else sweep(sim.state,'load');}}catch(e4){}
      return ok;
    };
    wLoad.__b163w=true;
    sim.load=wLoad;
  }
}catch(eLd){}
try{
  if(sim.actions&&!sim.actions.bankLiquidationSweep){
    sim.actions.bankLiquidationSweep=function(uid){
      var s=sim.state;if(!s||!s.player)return{ok:false,msg:'상태 없음'};
      if(sim.bizFin125Sync){try{sim.bizFin125Sync(s);}catch(e5){}}
      var list=sweep(s,'manual');
      return{ok:true,count:list.length,items:list,msg:list.length?('폐업 은행 청산·환급 '+list.length+'건 완료'):'청산할 폐업 은행 계좌가 없습니다'};
    };
  }
}catch(eAc){}

var API={v:V,version:'BANK-CLOSE-SETTLE-B163',sweep:sweep,settleOne:settleOne,permClosed:permClosed,isForced:isForced,pickDest:pickDest,hasExposure:hasExposure};
sim.bankSettleB163=API;root.RW_B163=API;
})(typeof window!=='undefined'?window:globalThis);
                            

                                                                                                       
                                                                                
                                                                                                                               
                                                                                                      
                                                                                                                              
                                                                                                                    
                                                                                                
                                                                                                                         
                                                                                 
                                                                                                
                                                                                      
                                                                                                
                                                                                        
                                                                                                       
                                                                                                                                               
                                                                                   
(function(root){'use strict';
var sim=root.RW_SIM;if(!sim)return;
var INT=sim._int||{};
var VERSION='OILCHEM-B168';
var DAY=1440;
var MONTH=30.44*DAY;
var TA_CYCLE=36;                                         
var TA_MIN_GAP=6;                             
var BASIS=82;                                   
var UNIT_WON=100000000;                                                   
var BBL_PER_UNIT=7300;                                     
var ETS_REF=0.018,ETS_CHEM=0.015;                               
var INS_REF=0.006,INS_CHEM=0.005;                             
var UP_COST=[300000000000,700000000000,1200000000000];                                         
var UP_EFF=0.33;                                                                     
var UP_REFINE=0.068;                                                           
var REV_CAP_SYN=0.40;                         
var FEED_CAP=0.10;                                
var NAPH_CAP=0.12;                                

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function r2(v){return Math.round(v*100)/100;}
function r3(v){return Math.round(v*1000)/1000;}
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function L(){return INT.L||root.RW_LIFE||sim.L||{};}
function feed(s,t,k){try{if(INT.pushFeed)INT.pushFeed(s,t,k||'info');}catch(e){}}
function led(s,label,amt,items){try{if(INT.ledgerAdd)INT.ledgerAdd(s,'사업',label,amt,false,items||null);}catch(e){}}
function fmtW(v){try{if(INT.fmtWonX)return INT.fmtWonX(v);}catch(e){}return Math.round(v).toLocaleString('ko-KR')+'원';}
function dtOf(clock){try{var d=sim.dt(clock);if(d&&d.y)return d;}catch(e){}return{y:2026,m:1,d:1};}
function priceOf(s,v){try{return sim.priceOf(s,v);}catch(e){return Math.round(v);}}
function btOf(b){if(!b)return null;var l=L();return(l.BIZ_MAP&&l.BIZ_MAP[b.typeId])||null;}
function X(s){try{return INT.ensureX3?INT.ensureX3(s):((s&&s.x3)||{});}catch(e){return(s&&s.x3)||{};}}
function hasB(s,id){try{return !!(INT.x3HasB&&INT.x3HasB(s,id));}catch(e){return false;}}
function hasOp(s,id){var a=opBiz(s);for(var i=0;i<a.length;i++){if(a[i].typeId===id)return true;}return false;}
function opBiz(s){var p=s&&s.player;if(!p)return [];return(p.businesses||[]).filter(function(x){return x&&!x.seized&&!x.voluntaryClosed&&!x.auctionSold;});}
function countB(s,ids){var n=0;opBiz(s).forEach(function(x){if(ids.indexOf(x.typeId)>=0)n++;});return n;}
function fail(msg){return{ok:false,msg:msg};}
function ok(o){o=o||{};o.ok=true;return o;}

                                                                             
var TPL={
 refinery:{ico:'🛢',title:'🛢 정유 경영',short:'정유',
  tiers:[
   {key:'t1',label:'1단 기본 정유소',name:'기본 정유소',bpd:200000,capMult:1,upCost:0,opex:0.072,taCost:50000000000,desc:'소형 정제·윤활유·블렌딩 · 20만 b/d (기본 5조)'},
   {key:'t2',label:'2단 대형 정유소',name:'대형 정유소',bpd:400000,capMult:3.5,upCost:15000000000000,opex:0.060,taCost:120000000000,desc:'대형 정유소 · 40만 b/d (증설 +15조 · 누적 20조급)'},
   {key:'t3',label:'3단 초대형 정유·고도화 콤플렉스',name:'초대형 정유·고도화 콤플렉스',bpd:800000,capMult:7.6,upCost:30000000000000,opex:0.048,taCost:300000000000,desc:'SK·GS·S-Oil급 초대형 콤플렉스 · 80만 b/d (증설 +30조 · 누적 50조급)'}
  ]},
 fac_chem:{ico:'🧪',title:'🧪 석유화학 경영',short:'석유화학',
  tiers:[
   {key:'c1',label:'1단 중소 석화 공장',name:'중소 석화 공장',bpd:0,capMult:1,upCost:0,opex:0.075,taCost:120000000000,desc:'정밀화학·석화 공장 · 기본 3조 / 월 8,000억'},
   {key:'c2',label:'2단 중견 석화 플랜트',name:'중견 석화 플랜트',bpd:0,capMult:2.9,upCost:7000000000000,opex:0.065,taCost:350000000000,desc:'중견 석화 플랜트 (증설 +7조 · 누적 10조급)'},
   {key:'c3',label:'3단 대형 NCC 석유화학 단지',name:'대형 NCC 석유화학 단지',bpd:0,capMult:6.4,upCost:15000000000000,opex:0.055,taCost:800000000000,desc:'여수·울산·대산급 대형 NCC 단지 (증설 +15조 · 누적 25조급)'}
  ]}
};

                               
var PROD=[
 {key:'gasoline',name:'휘발유',ico:'⛽',prem:12,seas:'g'},
 {key:'diesel',name:'경유',ico:'🚛',prem:13,seas:'d'},
 {key:'jet',name:'항공유(Jet A-1)',ico:'✈️',prem:14,seas:'j'},
 {key:'naphtha',name:'나프타',ico:'🧪',prem:4,seas:'n'},
 {key:'bunker',name:'벙커C유(중질유)',ico:'🚢',prem:-3,seas:'b'}
];
                                                        
var YIELD=[
 {g:0.26,d:0.32,j:0.09,n:0.11,b:0.22},
 {g:0.29,d:0.34,j:0.10,n:0.11,b:0.16},
 {g:0.32,d:0.36,j:0.11,n:0.11,b:0.10},
 {g:0.35,d:0.38,j:0.12,n:0.11,b:0.04}
];
                                                                    
var SEAS={
 g:[0.90,0.92,0.97,1.02,1.07,1.11,1.13,1.10,1.03,0.98,0.92,0.90],
 d:[1.10,1.06,1.00,0.94,0.92,0.92,0.93,0.94,0.97,1.01,1.06,1.08],
 j:[0.92,0.93,0.97,1.01,1.05,1.08,1.12,1.10,1.02,0.98,0.92,0.90],
 n:[1.00,1.00,1.01,1.00,0.99,0.99,1.00,1.00,1.01,1.01,1.00,0.99],
 b:[1.02,1.02,1.01,1.00,0.99,0.98,0.98,0.99,1.00,1.00,1.00,1.01]
};

                                                               
var DOWN=[
 {key:'pepp',name:'PE/PP',label:'범용 플라스틱',ico:'🧴',w:0.95,cls:'commodity',clsLabel:'범용',cyc:{boom:1.22,base:1.00,over:0.74}},
 {key:'pvc',name:'PVC',label:'건자재',ico:'🧱',w:0.90,cls:'commodity',clsLabel:'범용',cyc:{boom:1.20,base:1.00,over:0.72}},
 {key:'abs',name:'ABS',label:'가전·자동차',ico:'🧊',w:1.00,cls:'semi',clsLabel:'준특화',cyc:{boom:1.10,base:1.00,over:0.86}},
 {key:'sbr',name:'SBR',label:'합성고무·타이어',ico:'⚫',w:0.97,cls:'semi',clsLabel:'준특화',cyc:{boom:1.08,base:1.00,over:0.88}},
 {key:'evmat',name:'EV_MAT',label:'2차전지 전해액·분리막',ico:'🔋',w:1.08,cls:'specialty',clsLabel:'스페셜티',cyc:{boom:1.00,base:1.00,over:1.02}},
 {key:'cfspec',name:'CF_SPEC',label:'탄소섬유·스페셜티',ico:'🪶',w:1.10,cls:'specialty',clsLabel:'스페셜티',cyc:{boom:1.00,base:1.00,over:1.04}}
];
var DOWN_MAP={};DOWN.forEach(function(d){DOWN_MAP[d.key]=d;});
var CYC=[{key:'boom',label:'호황',ico:'📈',note:'수요 회복 · 중국 증설 소화'},{key:'base',label:'균형',ico:'➖',note:'수급 균형'},{key:'over',label:'공급과잉',ico:'📉',note:'중국 증설 공습 · 범용 타격'}];
var CONTRACTS=[
 {key:'gas_station',name:'주유소 직영 공급',ico:'⛽',need:['gas_station'],desc:'휘발유·경유 직영 브랜드 직납',rev:0.06,who:'refinery'},
 {key:'airline',name:'항공사 Jet A-1 직납',ico:'✈️',need:['airline_lcc','airline_fsc','airline_mega'],desc:'항공유(Jet A-1) 직납',rev:0.05,who:'refinery'},
 {key:'shipping',name:'해운 벙커유 직납',ico:'🚢',need:['shipping'],desc:'벙커C유(중질유) 직납',rev:0.04,who:'refinery'},
 {key:'battery',name:'2차전지 소재 직납',ico:'🔋',need:['battery'],desc:'EV_MAT(전해액·분리막) 직납',rev:0.06,who:'fac_chem'},
 {key:'automaker',name:'완성차 ABS·고무 직납',ico:'🚗',need:['automaker'],desc:'ABS·SBR(합성고무) 직납',rev:0.05,who:'fac_chem'}
];
var CONTRACT_MAP={};CONTRACTS.forEach(function(c){CONTRACT_MAP[c.key]=c;});

function isOC(bt){return !!(bt&&bt.id&&TPL[bt.id]);}

                                                                        
function vAt(P,up,month,jetDem,bunkDem){
 var y=YIELD[clamp(up|0,0,3)],mi=clamp((month|0)-1,0,11);
 var pg=(P+12)*SEAS.g[mi],pd=(P+13)*SEAS.d[mi],pj=(P+14)*SEAS.j[mi]*jetDem,pn=(P+4)*SEAS.n[mi],pb=(P-3)*SEAS.b[mi]*bunkDem;
 return y.g*pg+y.d*pd+y.j*pj+y.n*pn+y.b*pb;
}
var V0=(function(){var sum=0;for(var m=1;m<=12;m++)sum+=vAt(BASIS,0,m,1,1);return sum/12;})();
var PORT_AVG=(function(){                                       
 var s=0,keys=['boom','base','over'];
 for(var c=0;c<3;c++){var tot=0;DOWN.forEach(function(d){tot+=d.w*d.cyc[keys[c]];});s+=tot/DOWN.length;}
 return s/3;
})();

function cycleOf(s){
 var d=dtOf(s&&s.clock);
 var mi=(d.y-2026)*12+(d.m-1);
 var blk=Math.floor(mi/10);var idx=((blk%3)+3)%3;
 var c=CYC[idx];
 return {idx:idx,key:c.key,label:c.label,ico:c.ico,note:c.note,monthIn:(mi-10*blk),left:9-(mi-10*blk)};
}
function marketOf(s,up,month,opt){
 opt=opt||{};
 var e=X(s),oil=e.oil||{},air=e.air||{},sea=e.sea||{};
 var P=(opt.P!=null)?opt.P:clamp(nz(oil.price,BASIS),20,300);
 var airlines=countB(s,['airline_lcc','airline_fsc','airline_mega']);
 var routes=(air.routes||[]).length;
 var jetDem=(opt.jetDem!=null)?opt.jetDem:(1+0.02*Math.min(6,routes)+0.01*airlines);
 var bunkDem=(opt.bunkDem!=null)?opt.bunkDem:clamp(0.85+0.15*(nz(sea.bdi,1000)/1000),0.85,1.30);
 var mi=clamp((month|0)-1,0,11);
 var y=YIELD[clamp(up|0,0,3)];
 var pg=(P+12)*SEAS.g[mi],pd=(P+13)*SEAS.d[mi],pj=(P+14)*SEAS.j[mi]*jetDem,pn=(P+4)*SEAS.n[mi],pb=(P-3)*SEAS.b[mi]*bunkDem;
 var V=y.g*pg+y.d*pd+y.j*pj+y.n*pn+y.b*pb;
 var vals=[pg,pd,pj,pn,pb];var ys=[y.g,y.d,y.j,y.n,y.b];
 var prod=PROD.map(function(p,i){return {key:p.key,name:p.name,ico:p.ico,y:ys[i],price:vals[i],revShare:V>0?(ys[i]*vals[i]/V):0,crack:vals[i]-P};});
 return {P:P,month:mi+1,V:V,margin:V-P,jetDem:jetDem,bunkDem:bunkDem,routes:routes,airlines:airlines,prod:prod};
}
function portMultOf(H,cycKey){
 var act=[];DOWN.forEach(function(d){if(H.down&&H.down[d.key])act.push(d);});
 if(!act.length)act=[DOWN_MAP.pepp];
 var tot=0;var detail=DOWN.map(function(d){
   var on=!!(H.down&&H.down[d.key]);var mult=d.w*d.cyc[cycKey];
   if(on)tot+=mult;
   return {key:d.key,name:d.name,label:d.label,ico:d.ico,cls:d.cls,clsLabel:d.clsLabel,on:on,w:d.w,cyc:d.cyc[cycKey],val:mult};
 });
 var mult=(tot/act.length)/PORT_AVG;
 return {mult:mult,active:act.map(function(d){return d.key;}),n:act.length,detail:detail,cycKey:cycKey};
}

                                                                  
function ensure(s,b,bt){
 if(!b)return null;
 bt=bt||btOf(b);if(!isOC(bt))return null;
 var t=TPL[bt.id];var now=(s&&s.clock)||0;
 var H=b.oilchemB168;
 if(H&&H.v===168){
   if(typeof H.tier!=='number'||!(H.tier>=0)||H.tier>2)H.tier=0;
   if(typeof H.util!=='number'||!isFinite(H.util))H.util=80;
   H.util=clamp(Math.round(H.util),50,110);
   if(typeof H.wear!=='number'||!isFinite(H.wear))H.wear=0;
   H.wear=clamp(H.wear,0,100);
   if(typeof H.lastTAAt!=='number')H.lastTAAt=now;
   if(typeof H.taCount!=='number')H.taCount=0;
   if(typeof H.taCut!=='boolean')H.taCut=false;
   if(typeof H.insurance!=='boolean')H.insurance=false;
   if(!H.contracts||typeof H.contracts!=='object')H.contracts={};
   CONTRACTS.forEach(function(c){if(typeof H.contracts[c.key]!=='boolean')H.contracts[c.key]=false;});
   if(!H.down||typeof H.down!=='object')H.down={};
   DOWN.forEach(function(d){if(typeof H.down[d.key]!=='boolean')H.down[d.key]=true;});
   if(typeof H.naphthaSelf!=='boolean')H.naphthaSelf=true;
   if(typeof H.refinedMonthKey!=='string')H.refinedMonthKey='';
   if(typeof H.refinedUnits!=='number')H.refinedUnits=0;
   if(!H.pending||typeof H.pending!=='object')H.pending={units:0,value:0};
   if(!Array.isArray(H.hist))H.hist=[];
   if(!H.cum||typeof H.cum!=='object')H.cum={rev:0,refined:0,incidents:0,ta:0};
   if(typeof H.lastSettleAt!=='number')H.lastSettleAt=0;
   if(typeof H.lastMonthKey!=='string')H.lastMonthKey='';
   if(typeof H.openedAt!=='number')H.openedAt=now;
   if(typeof H._lossRate!=='number')H._lossRate=0;
   return H;
 }
 H={v:168,id:bt.id,tier:Math.max(0,Math.min(2,(b.tier|0)-1)),util:80,wear:0,                                                                                    
   lastTAAt:now,taCount:0,taCut:false,insurance:false,
   contracts:{gas_station:false,airline:false,battery:false,shipping:false,automaker:false},
   down:{pepp:true,pvc:true,abs:true,sbr:true,evmat:true,cfspec:true},
   naphthaSelf:true,refinedMonthKey:'',refinedUnits:0,pending:{units:0,value:0},
   hist:[],cum:{rev:0,refined:0,incidents:0,ta:0},
   lastSettleAt:0,lastMonthKey:'',openedAt:now,_lossRate:0};
 b.oilchemB168=H;
 return H;
}
function bizOf(s,uid){var p=s&&s.player;if(!p)return null;for(var i=0;i<(p.businesses||[]).length;i++){var b=p.businesses[i];if(b&&b.uid===uid)return b;}return null;}
function OCof(s,uid){var b=bizOf(s,uid);if(!b)return null;var bt=btOf(b);if(!isOC(bt))return null;var H=ensure(s,b,bt);if(!H)return null;return {b:b,bt:bt,H:H};}
function firstBiz(s,typeId){var arr=opBiz(s).filter(function(x){return x.typeId===typeId;});return arr[0]||null;}
function monthKey(s){var d=dtOf(s&&s.clock);return d.y+'-'+d.m;}
function taAgeOf(s,H){var age=Math.floor(((s&&s.clock)||0)-nz(H.lastTAAt,0))/MONTH;return Math.max(0,Math.floor(age));}

                                                                      
function riskOf(s,b,bt,H){
 var taAge=taAgeOf(s,H),overdue=Math.max(0,taAge-TA_CYCLE);
 var util=clamp(nz(H.util,80),50,110),over=util>100,wear=clamp(nz(H.wear,0),0,100);
 var low=util<80?(80-util):0;
 var pBreak=clamp(0.004+overdue*0.004+wear/100*0.015+(over?0.012:0)-low*0.00006,0.0005,0.5);
 var pFire=clamp(0.0015+wear/100*0.010+(over?0.025:0)-low*0.00002,0.0003,0.5);
 return {taAge:taAge,overdue:overdue,over:over,wear:wear,pBreak:pBreak,pFire:pFire,util:util};
}

                                                                          
function synergyOf(s,b,bt,H){
 var e=X(s),gs=e.gas||{},o=e.oil||{},sea=e.sea||{};
 var ref=bt.id==='refinery';
 var ownRef=hasOp(s,'refinery');
 var gsFields=(gs.fields||[]).length>0,seabed=(sea.seabed||[]).length>0,gasFields=(gs.gasFields||[]).length>0;
 var vlcc=(nz(o.vlcc,0)>0),depot=hasOp(s,'oil_depot'),pipeline=!!o.pipeline;
 var ncc=!!gs.ncc,lng=(nz(gs.lngImport,0)>0||!!gs.lngTerminal);
 var c=H.contracts||{};
 var list=[];var rev=0,feedDisc=0;
 function add(key,label,ico,on,amt,desc,kind,locked){list.push({key:key,label:label,ico:ico,on:!!on,amt:amt,desc:desc,kind:kind,locked:!!locked});if(on)rev+=amt;}
 if(ref){
   add('fields','육상 유전','🛢',gsFields,(gsFields?0.06:0),'자체 원유 조달 · 매출 +6%'+(gsFields?'':''),'up');
   add('seabed','해저 광구','🌊',seabed,0.04,'해저 원유 조달 · 매출 +4%','up');
   add('gasFields','가스전','🔥',gasFields,0.03,'NGL·가스전 연계 · 매출 +3%','up');
   add('vlcc','VLCC 유조선','🚢',vlcc,0.04,'자체 해상 수송 · 매출 +4%','up');
   add('depot','저유소','🏭',depot,0.04,'저장·블렌딩 여유 · 매출 +4%','up');
   add('pipeline','지하 송유관','🛤️',pipeline,0.05,'내륙 수송 효율 · 매출 +5%','up');
   add('ncc','NCC 나프타 직결','🧪',ncc,0.15,'나프타 직공급 확대 · 매출 +15%','mid');
 }else{
   add('refinery','자체 정유 부산물 나프타','🛢',ownRef,0.05,'나프타 직공급 안정 · 매출 +5%','mid');
   add('ncc','NCC 직결','🧪',ncc,0.15,'NCC 나프타 크래커 직결 · 매출 +15%','mid');
   add('lng','LNG 직수입·인수기지','🔥',lng,0.12,'LNG 연계 전기·스팀 저가 조달 · 매출 +12%','mid');
 }
 CONTRACTS.forEach(function(cd){
   if(cd.who!==bt.id)return;
   var owned=false;for(var i=0;i<cd.need.length;i++){if(hasOp(s,cd.need[i])){owned=true;break;}}
   var on=!!(c[cd.key])&&owned;
   add('con_'+cd.key,cd.name,cd.ico,on,cd.rev,(on?('직납 계약 가동 · 매출 +'+Math.round(cd.rev*100)+'%'):(owned?('체결 가능 · 매출 +'+Math.round(cd.rev*100)+'%'):'🔒 상대 사업체 보유 필요')),'down',!owned);
 });
                               
 if(ref){
   if(gsFields)feedDisc+=0.04;if(seabed)feedDisc+=0.02;if(gasFields)feedDisc+=0.01;if(vlcc)feedDisc+=0.02;if(depot)feedDisc+=0.01;
   feedDisc=Math.min(FEED_CAP,feedDisc);
 }else{
   if(ownRef&&H.naphthaSelf)feedDisc+=0.08;
   if(ncc)feedDisc+=0.04;
   feedDisc=Math.min(NAPH_CAP,feedDisc);
 }
 var capped=Math.min(REV_CAP_SYN,rev);
 return {revMult:1+capped,revRaw:rev,revCapped:capped,feedDisc:feedDisc,list:list,cap:REV_CAP_SYN};
}

                                                                          
function costRatesOf(s,b,bt,H,syn,up,gs){
 var t=TPL[bt.id],ti=clamp(H.tier|0,0,2),tt=t.tiers[ti];
 var ref=bt.id==='refinery';
 var ccus=nz((gs||{}).ccus,0);
 var etsF=ref?clamp(1-0.12*clamp(up|0,0,3)-(ccus>=1?0.30:0)-(ccus>=3?0.25:0),0.10,1):clamp(1-(ccus>=1?0.30:0)-(ccus>=3?0.25:0),0.10,1);
 var feed=(ref?0.72:0.51)*(1-syn.feedDisc);
 var opex=tt.opex;
 var ets=(ref?ETS_REF:ETS_CHEM)*etsF;
 var ins=H.insurance?(ref?INS_REF:INS_CHEM):0;
 var repl=feed+opex+ets+ins;
 var raw=0;try{if(sim.bizKind&&sim.bizKind(bt.id)==='factory'){var _cm174=sim.bizCostModelOf?sim.bizCostModelOf(bt):{};raw=(_cm174&&_cm174.raw!=null)?+_cm174.raw:0.18;}}catch(eRaw174){}                                                                                           
 var total=repl+raw;
 return {feed:feed,opex:opex,ets:ets,ins:ins,raw:raw,repl:repl,total:total,etsF:etsF,ccus:ccus};
}

                                                                       
function preview(s,b,bt){
 bt=bt||btOf(b);if(!isOC(bt))return null;
 var H=ensure(s,b,bt);if(!H)return null;
 var t=TPL[bt.id],ti=clamp(H.tier|0,0,2),tt=t.tiers[ti];
 var e=X(s),o=e.oil||{},gs=e.gas||{};
 var d=dtOf(s.clock),month=clamp(d.m||1,1,12);
 var ref=(bt.id==='refinery');
 var up=clamp(o.refineryUpgrade|0,0,3);
 var util=clamp(nz(H.util,80),50,110),utilF=util/80;
 var cyc=cycleOf(s);
 var mk=marketOf(s,up,month);
 var syn=synergyOf(s,b,bt,H);
 var cr=costRatesOf(s,b,bt,H,syn,up,gs);
 var wear=clamp(nz(H.wear,0),0,100),wearF=1-0.002*wear;
 var taF=H.taCut?0.5:1;
 var pw=e.power||{};
 var tariff=clamp(1-((pw.tariff&&nz(pw.tariff.industry,1))-1),0.86,1.12);
 var reg=(INT.W&&INT.W.REGIONS)?INT.W.REGIONS[b.regionId]:null;
 var overseas=!!(reg&&reg.countryId!=='kr');
 var overseasF=1;try{if(overseas&&sim.x3OverseasMult)overseasF=sim.x3OverseasMult(s);}catch(eOS){}
 var crackF=1,upF=1,port=null,cartelF=1;
 if(ref){crackF=mk.V/V0;upF=1+UP_EFF*up;if(o.cartel)cartelF=1.18;}
 else{port=portMultOf(H,cyc.key);}
 var revMult=tt.capMult*utilF*(ref?crackF*upF:port.mult)*wearF*taF*syn.revMult*(ref?cartelF:1)*tariff*overseasF;
 var sum=null;try{sum=sim.bizOpsSummary(s,b,bt);}catch(eSum){}
 var base=sim.bizBaseRev(s,bt)*(sum&&nz(sum.revMult,1)||1);
 var rev=Math.round(base*revMult);
 var risk=riskOf(s,b,bt,H);
 var refineCap=ref?Math.floor(tt.bpd*30/BBL_PER_UNIT):0;
 return {id:bt.id,kind:ref?'refinery':'chem',tier:ti,tt:tt,tiers:t.tiers,util:util,utilF:utilF,up:up,
   market:mk,cyc:cyc,port:port,syn:syn,cr:cr,risk:risk,
   crackF:crackF,upF:upF,wearF:wearF,taF:taF,cartelF:cartelF,tariff:tariff,overseasF:overseasF,
   revMult:revMult,base:base,rev:rev,refineCap:refineCap,
   taAge:risk.taAge,taOverdue:risk.overdue,wear:wear};
}

                                                                         
function rollEvents(s,b,bt,H,pv){
 var out={revMul:1,lossRate:0,kind:null};
 var rk=pv.risk;
 var r1=Math.random();
 if(r1<rk.pBreak){
   out.revMul*=0.85;out.lossRate+=0.05;out.kind='break';
   H.wear=clamp(H.wear+10,0,100);H.cum.incidents=(H.cum.incidents||0)+1;
   feed(s,'⚠ '+b.name+' 설비 고장·셧다운 — 가동 3일 중단 · 긴급 수리비 (노후 '+Math.round(rk.wear)+'% · TA '+rk.taAge+'개월)','bad');
 }else if(r1<rk.pBreak+rk.pFire){
   out.revMul*=0.55;
   if(H.insurance){out.lossRate+=0.06;feed(s,'🔥 '+b.name+' 화재·폭발 사고 — 가동 중단 · 화재보험 보상(자기부담 6%)','warn');}
   else{out.lossRate+=0.35;feed(s,'🔥 '+b.name+' 화재·폭발 사고 — 가동 중단 · 안전보험 미가입(손실 전액 자기부담)','bad');}
   out.kind='fire';
   H.wear=clamp(H.wear+20,0,100);H.cum.incidents=(H.cum.incidents||0)+1;
 }
 return out;
}
function monthRev(s,b,bt,ops,sum){
 if(!isOC(bt))return null;
 var H=ensure(s,b,bt);if(!H)return null;
 var pv=preview(s,b,bt);
 var mkey=monthKey(s);
 if(H.refinedMonthKey!==mkey){H.refinedMonthKey=mkey;H.refinedUnits=0;}
 var ev=rollEvents(s,b,bt,H,pv);
 var variance=(sum&&typeof sum.variance==='number')?sum.variance:0.10;
 var noise=1+(Math.random()-0.5)*2*variance;
 var rev=Math.max(0,Math.round(pv.rev*ev.revMul*noise));
 H._lossRate=ev.lossRate;
 if(H.taCut)H.taCut=false;                     
 var util=pv.util,over=util>100,overdue=pv.taOverdue>0;
 var dw=(0.30+0.50*(util/80)+(over?0.35:0))*(overdue?1.4:1);
 H.wear=clamp((H.wear||0)+dw,0,100);
 H.cum.rev=(H.cum.rev||0)+rev;
 H.hist.push({at:s.clock,key:mkey,rev:rev,util:util,wear:Math.round(H.wear),crack:Math.round(pv.market.margin*100)/100,evt:ev.kind||''});
 if(H.hist.length>12)H.hist.shift();
 H.lastSettleAt=s.clock;H.lastMonthKey=mkey;
                            
 if(H.pending&&H.pending.value>0){
   var v=Math.round(H.pending.value);
   if(v>0){var p=s.player;p.cash+=v;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+v;
     led(s,'[정유] 정제 유종 판매대금 — '+b.name,v,null);
     feed(s,'🛢 정제 가동 정산 — 원유 '+H.pending.units+'유닛 → 5대 유종 판매 '+fmtW(v)+' 입금 ('+b.name+')','money');}
   H.pending={units:0,value:0};
 }
 return rev;
}
                                                               
function addCost(s,b,bt,rev){
 if(!isOC(bt))return 0;
 var H=ensure(s,b,bt);if(!H)return 0;
 var pv=preview(s,b,bt);if(!pv)return 0;
 var cm={};try{cm=sim.bizCostModelOf(bt)||{};}catch(eCM){}
 var macro=1,farm=1;
 try{if(sim.macroCostMult)macro=nz(sim.macroCostMult(s),1);}catch(eMC){}
 try{if(sim.farmSupplyCogsMult)farm=nz(sim.farmSupplyCogsMult(s,b,bt),1);}catch(eFS){}
 var legacyLine=(rev*(cm.cogs||0))*macro*farm;
 var target=rev*pv.cr.repl*macro;                                                                                           
 var loss=Math.round(rev*nz(H._lossRate,0));
 H._lossRate=0;
 return Math.round(target+loss-legacyLine);
}
                                                     
function bizMult(s,b,bt){return 1;}

                                                                               
function pay(s,p,cost,label,detail,items){
 p.cash-=cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 led(s,label,-cost,items||[{k:'사업',t:detail||label,a:-cost}]);
}
function upgradeTier(s,uid){
 var r=OCof(s,uid);if(!r)return fail('정유·석유화학 사업체가 아닙니다');
 var b=r.b,bt=r.bt,H=r.H,p=s.player;
 var ti=clamp(H.tier|0,0,2);
 if(ti>=2)return fail('이미 최고 단계('+TPL[bt.id].tiers[2].label+')입니다');
 var nt=TPL[bt.id].tiers[ti+1];
 var cost=priceOf(s,nt.upCost);
 if(p.cash<cost)return fail('증설 자금 부족 (필요 '+fmtW(cost)+')');
 pay(s,p,cost,'['+TPL[bt.id].short+'] '+nt.label+' 증설 — '+b.name,nt.label+' 증설 — '+b.name,[ {k:'사업',t:nt.label+' 증설 — '+b.name+' ('+nt.desc+')',a:-cost} ]);
 b.tierInvest=Math.round(Math.max(0,+b.tierInvest||0)+cost);                                                                                                   
 if(b.registry){try{var _cap174=Math.round(cost*0.5);b.registry.capital=Math.round(+b.registry.capital||0)+_cap174;if(Array.isArray(b.registry.history)){var _dd174=dtOf(s.clock);b.registry.history.unshift({at:s.clock,date:_dd174.y+'.'+(_dd174.m<10?'0':'')+_dd174.m+'.'+(_dd174.d<10?'0':'')+_dd174.d,item:'사업 확장·증설 등기 — '+nt.label+' '+nt.name+' (자본금 +'+fmtW(_cap174)+')'});if(b.registry.history.length>30)b.registry.history.length=30;}}catch(eReg174){}}
 H.tier=ti+1;
 feed(s,'🏗️ '+b.name+' → '+nt.label+' 증설 완료 — '+nt.desc+' (매출 배율 ×'+nt.capMult+(nt.bpd?' · 처리량 '+(nt.bpd/10000)+'만 b/d':'')+')','good');
 return ok({tier:H.tier,cost:cost});
}
function setUtil(s,uid,v){
 var r=OCof(s,uid);if(!r)return fail('정유·석유화학 사업체가 아닙니다');
 var H=r.H;var nv=clamp(Math.round(+v||80),50,110);
 if(nv===H.util)return fail('이미 가동률 '+nv+'%입니다');
 H.util=nv;
 feed(s,'⚙️ '+r.b.name+' 가동률 '+nv+'%'+(nv>100?' — 과가동(설비 마모·사고 확률↑)':(nv<=60?' — 감산(마모·사고 확률↓)':''))+(r.bt.id==='refinery'?' · 월 정제 한도 '+Math.floor(TPL.refinery.tiers[H.tier].bpd*30/BBL_PER_UNIT)+'유닛':''),'info');
 return ok({util:nv});
}
function doTA(s,uid){
 var r=OCof(s,uid);if(!r)return fail('정유·석유화학 사업체가 아닙니다');
 var b=r.b,bt=r.bt,H=r.H,p=s.player,t=TPL[bt.id],tt=t.tiers[clamp(H.tier|0,0,2)];
 var age=taAgeOf(s,H);
 if(age<TA_MIN_GAP && nz(H.wear,0)<15)return fail('최근 정기보수 완료 — '+TA_MIN_GAP+'개월 후 재실시 가능 (경과 '+age+'개월)');
 var cost=priceOf(s,tt.taCost);
 if(p.cash<cost)return fail('정기보수(TA) 자금 부족 (필요 '+fmtW(cost)+')');
 pay(s,p,cost,'['+t.short+'] 정기보수(TA) — '+b.name,'정기보수(TA) '+tt.label+' — '+b.name);
 H.lastTAAt=s.clock;H.wear=0;H.taCut=true;H.taCount=(H.taCount||0)+1;H.cum.ta=(H.cum.ta||0)+1;
 feed(s,'🛠️ '+b.name+' 정기보수(TA) 실시 — '+fmtW(cost)+' · 설비 노후 0% 초기화 · 다음 달 50% 감산 후 효율 회복 (권장 주기 '+TA_CYCLE+'개월)','good');
 return ok({cost:cost,taCount:H.taCount});
}
function toggleInsurance(s,uid){
 var r=OCof(s,uid);if(!r)return fail('정유·석유화학 사업체가 아닙니다');
 var H=r.H;H.insurance=!H.insurance;
 var rate=(r.bt.id==='refinery'?INS_REF:INS_CHEM);
 feed(s,(H.insurance?'🧯 '+r.b.name+' 화재·폭발 안전보험 가입 — 월 보험료 매출의 '+(rate*100).toFixed(1)+'% · 사고 시 자기부담 35%→6%':'🧯 '+r.b.name+' 화재·폭발 안전보험 해지'),H.insurance?'good':'warn');
 return ok({insurance:H.insurance});
}
function contractOwned(s,cd){for(var i=0;i<cd.need.length;i++){if(hasOp(s,cd.need[i]))return true;}return false;}
function toggleContract(s,uid,key){
 var r=OCof(s,uid);if(!r)return fail('정유·석유화학 사업체가 아닙니다');
 var cd=CONTRACT_MAP[key];if(!cd)return fail('계약 종류 오류');
 if(cd.who!==r.bt.id)return fail('이 사업체의 계약이 아닙니다 ('+(cd.who==='refinery'?'정유':'석유화학')+' 전용)');
 if(!contractOwned(s,cd))return fail('상대 사업체 보유 필요 — '+cd.name);
 var H=r.H;H.contracts[key]=!H.contracts[key];
 feed(s,(H.contracts[key]?'🤝 ':'🤝 해지 — ')+cd.name+(H.contracts[key]?' 체결 · ':' · ')+cd.desc+' (매출 +'+Math.round(cd.rev*100)+'%)','info');
 return ok({key:key,on:H.contracts[key]});
}
function toggleDown(s,uid,key){
 var r=OCof(s,uid);if(!r)return fail('정유·석유화학 사업체가 아닙니다');
 if(r.bt.id!=='fac_chem')return fail('석유화학 사업체 전용입니다');
 var d=DOWN_MAP[key];if(!d)return fail('다운스트림 제품 오류');
 var H=r.H;
 if(H.down[key]){
   var n=0;DOWN.forEach(function(x){if(H.down[x.key])n++;});
   if(n<=1)return fail('최소 1개 다운스트림 라인은 가동해야 합니다');
   H.down[key]=false;
 }else H.down[key]=true;
 feed(s,'🧪 '+r.b.name+' 다운스트림 '+d.name+'('+d.label+') '+(H.down[key]?'가동':'중단'),'info');
 return ok({key:key,on:H.down[key]});
}
function toggleNaphtha(s,uid){
 var r=OCof(s,uid);if(!r)return fail('정유·석유화학 사업체가 아닙니다');
 if(r.bt.id!=='fac_chem')return fail('석유화학 사업체 전용입니다');
 var H=r.H;H.naphthaSelf=!H.naphthaSelf;
 var ownRef=hasOp(s,'refinery');
 feed(s,'🧪 '+r.b.name+' 나프타 원료 — '+(H.naphthaSelf?'자체 정유 부산물 직공급'+(ownRef?' (원가 -8%)':' (⚠ 정유사 미보유 — 효과 없음)'):'외부 매입'),'info');
 return ok({naphthaSelf:H.naphthaSelf});
}
                                                              
function refineNow(s,uid,unitsArg){
 var r=OCof(s,uid);if(!r)return fail('정유 사업체가 아닙니다');
 if(r.bt.id!=='refinery')return fail('정유 회사(refinery) 전용입니다');
 var b=r.b,H=r.H,p=s.player,e=X(s),o=e.oil||{};
 if(nz(o.crudeStock,0)<=0)return fail('정제할 원유가 없습니다 — 먼저 원유를 도입하세요');
 var t=TPL.refinery,tt=t.tiers[clamp(H.tier|0,0,2)];
 var cap=Math.floor(tt.bpd*30/BBL_PER_UNIT);
 var mk=monthKey(s);
 if(H.refinedMonthKey!==mk){H.refinedMonthKey=mk;H.refinedUnits=0;}
 var left=cap-(H.refinedUnits||0);
 if(left<=0)return fail('이번 달 정제 한도 소진 ('+cap+'유닛) — 증설 또는 다음 달까지 대기');
 var units=Math.min(Math.floor(nz(o.crudeStock,0)),left,unitsArg!=null&&unitsArg>0?Math.floor(unitsArg):left);
 if(units<=0)return fail('정제 가능 수량이 없습니다');
 var st=refineStatement(s,b,r.bt,units);
 o.crudeStock=Math.floor(nz(o.crudeStock,0))-units;
 H.refinedUnits=(H.refinedUnits||0)+units;
 H.pending.units=(H.pending.units||0)+units;
 H.pending.value=nz(H.pending.value,0)+st.total;
 H.cum.refined=(H.cum.refined||0)+units;
 feed(s,'🛢 '+b.name+' 정제 가동 — 원유 '+units+'유닛 → 휘발유·경유·항공유·나프타·벙커C유 판매대금 '+fmtW(st.total)+' (정제마진 $'+r2(st.margin)+'/bbl · 다음 월 정산 입금)','money');
 st.pending=mk;st.capLeft=cap-H.refinedUnits;
 st.msg='정제 가동 '+units+'유닛 — 5대 유종 판매대금 '+fmtW(st.total)+' (다음 월 정산 입금)';
 return ok(st);
}
function refineStatement(s,b,bt,units){
 var o=X(s).oil||{},up=clamp(o.refineryUpgrade|0,0,3);
 var d=dtOf(s.clock);
 var mk=marketOf(s,up,clamp(d.m||1,1,12));
 var upF=1+UP_REFINE*up;
 var total=Math.round(units*priceOf(s,UNIT_WON)*(mk.V/BASIS)*upF);                                             
 var prod=mk.prod.map(function(p){return {key:p.key,name:p.name,ico:p.ico,yPct:r3(p.y*100),price:r2(p.price),crack:r2(p.crack),sharePct:r3(p.revShare*100),rev:Math.round(total*p.revShare)};});
 return {units:units,total:total,V:mk.V,margin:mk.margin,P:mk.P,up:up,upF:upF,prod:prod};
}

                                                                            
function oilAct(s,kind,arg,arg2){
 if(kind==='refine'){
   var b=firstBiz(s,'refinery');
   if(!b)return fail('정유 회사 사업체가 필요합니다');
   return refineNow(s,b.uid,(arg!=null&&+arg>0)?Math.floor(+arg):null);
 }
 if(kind==='upgrade'){
   if(!hasB(s,'refinery'))return fail('정유공장 사업체가 필요합니다');
   var e=X(s),o=e.oil||{},p=s.player;
   var up=clamp(o.refineryUpgrade|0,0,3);
   if(up>=3)return fail('고도화 설비 최고 단계입니다');
   var cost=priceOf(s,UP_COST[up]);
   if(p.cash<cost)return fail('투자 자금 부족 ('+fmtW(cost)+')');
   pay(s,p,cost,'[원유] 고도화 설비 투자 ('+(up+1)+'단)','고도화 설비 '+(up+1)+'단 — 중질유→경질유 수율 전환');
   o.refineryUpgrade=up+1;
   feed(s,'정유공장 고도화 설비 '+(up+1)+'단 투자 — 중질유→경질유 수율 전환 · 정제마진↑ · ETS 감면 ('+fmtW(cost)+')','good');
   return ok({up:o.refineryUpgrade,cost:cost});
 }
 return null;
}

                                                                                
function summary(s,b,bt){
 bt=bt||btOf(b);if(!isOC(bt))return null;
 var H=ensure(s,b,bt);if(!H)return null;
 var pv=preview(s,b,bt);if(!pv)return null;
 return {id:bt.id,ico:TPL[bt.id].ico,title:TPL[bt.id].title,short:TPL[bt.id].short,
   tier:pv.tier,tt:pv.tt,tiers:pv.tiers,util:pv.util,utilF:pv.utilF,up:pv.up,wear:pv.wear,
   taAge:pv.taAge,taOverdue:pv.taOverdue,taDueIn:Math.max(0,TA_CYCLE-pv.taAge),taCycle:TA_CYCLE,
   insurance:H.insurance,contracts:H.contracts,down:H.down,naphthaSelf:H.naphthaSelf,
   market:pv.market,cyc:pv.cyc,port:pv.port,syn:pv.syn,cr:pv.cr,risk:pv.risk,
   crackF:pv.crackF,upF:pv.upF,wearF:pv.wearF,taF:pv.taF,cartelF:pv.cartelF,tariff:pv.tariff,
   revMult:pv.revMult,base:pv.base,rev:pv.rev,refineCap:pv.refineCap,
   refinedUnits:H.refinedUnits||0,pendingUnits:H.pending&&H.pending.units||0,pendingValue:H.pending&&H.pending.value||0,
   hist:H.hist||[],cum:H.cum||{},upCostNext:(pv.tier<2?priceOf(s,TPL[bt.id].tiers[pv.tier+1].upCost):0)};                                                                      
}
function upCostNext(s,b){var r=OCof(s,b.uid);if(!r||r.H.tier>=2)return 0;return priceOf(s,TPL[r.bt.id].tiers[r.H.tier+1].upCost);}
function tierUpCost(s,b){var r=OCof(s,b.uid);if(!r||r.H.tier>=2)return 0;return priceOf(s,TPL[r.bt.id].tiers[r.H.tier+1].upCost);}
function taCostOf(s,b){var r=OCof(s,b.uid);if(!r)return 0;return priceOf(s,TPL[r.bt.id].tiers[r.H.tier|0].taCost);}

                                                                               
var API={
 v:VERSION,TA_CYCLE:TA_CYCLE,BASIS:BASIS,BBL_PER_UNIT:BBL_PER_UNIT,V0:V0,PORT_AVG:PORT_AVG,
 TPL:TPL,PROD:PROD,YIELD:YIELD,SEAS:SEAS,DOWN:DOWN,CYC:CYC,CONTRACTS:CONTRACTS,UP_COST:UP_COST,
 isOC:isOC,ensure:ensure,preview:preview,summary:summary,market:marketOf,cycleOf:cycleOf,synergyOf:synergyOf,
 riskOf:riskOf,portMult:portMultOf,costRates:costRatesOf,vAt:vAt,taAgeOf:taAgeOf,
 monthRev:monthRev,addCost:addCost,bizMult:bizMult,oilAct:oilAct,
 tierUpCost:function(uid){var b=bizOf(sim.state,uid);return b?tierUpCost(sim.state,b):0;},
 taCost:function(uid){var b=bizOf(sim.state,uid);return b?taCostOf(sim.state,b):0;},
 upgradeTier:function(uid){return upgradeTier(sim.state,uid);},
 setUtil:function(uid,v){return setUtil(sim.state,uid,v);},
 doTA:function(uid){return doTA(sim.state,uid);},
 toggleInsurance:function(uid){return toggleInsurance(sim.state,uid);},
 toggleContract:function(uid,key){return toggleContract(sim.state,uid,key);},
 toggleDown:function(uid,key){return toggleDown(sim.state,uid,key);},
 toggleNaphtha:function(uid){return toggleNaphtha(sim.state,uid);},
 refine:function(uid,units){return refineNow(sim.state,uid,units);},
 statement:function(uid,units){var r=OCof(sim.state,uid);if(!r)return null;return refineStatement(sim.state,r.b,r.bt,units||1);}
};
sim.oilchemB168=API;root.RW_OILCHEM_B168=API;
                                                                       
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('oilchemB168',61,function(s,d){
  var p=s&&s.player;if(!p||!Array.isArray(p.businesses))return;var l=L();
  for(var i=0;i<p.businesses.length;i++){var b=p.businesses[i];if(!b)continue;var bt=l.BIZ_MAP&&l.BIZ_MAP[b.typeId];if(isOC(bt))ensure(s,b,bt);}
});}catch(eReg){}
})(typeof window!=='undefined'?window:globalThis);
                                    

                                                          

                                         
                                                                         
                                                                                            
  
       
                                                                                     
                                                      
                                 
                                                                                    
                                                                                     
                                                              
                                                                             
                                                                            
                                                                                           
                                                                            
                                                                                
                                                                                     
  
                                               
                                                                                      
                                                   
                                                 
                                                     
                                           
                                                                                                             
                                                                                             
   
(function(root){
'use strict';
var sim=root.RW_SIM; if(!sim) return;
var VERSION='MKT-IMPACT-B172';
var TH=0.005;                                                   
var K=0.06;                              
var PERM_SHARE=0.25;                         
var PERM_CAP=0.02;                              
var HALF_SPREAD=0.0005;                       
var TEMP_DECAY=0.5;                          
var MAX_IMPACT=0.90;                                                              
var PRICE_FLOOR=1;                               
var DAY_MIN=1440, EPOCH=Date.UTC(2000,0,1);

function isNum(v){return typeof v==='number'&&isFinite(v);}
function r2(v){return Math.round(v*100)/100;}
function clampN(v,a,b){return v<a?a:(v>b?b:v);}
function dayIndexOf(s){return Math.floor(((s&&s.clock)||0)/DAY_MIN);}

function storeOf(s,create){
  if(!s) return null;
  if(!s.x4){ if(!create) return null; s.x4={}; }
  if(!s.x4.stock){ if(!create) return null; s.x4.stock={}; }
  var stk=s.x4.stock;
  if(!stk.impact||typeof stk.impact!=='object'){ if(!create) return null; stk.impact={}; }
  return stk.impact;
}
function marketOf(st){return (st&&st.market)||'KR';}
function capOf(st){return MAX_IMPACT;}

function advOf(s,st,m){
  var adv=0;
  try{ var qm=sim.stockQuickMetrics?sim.stockQuickMetrics(s,st):null; if(qm&&isNum(qm.tradeKrw)&&qm.tradeKrw>0) adv=qm.tradeKrw; }catch(eA){}
  if(!(adv>0)){
    var fx=(st&&st.cur&&st.cur!=='KRW')?(sim.fxRateSafe?sim.fxRateSafe(s,st.cur):1):1;
    var sh=(m&&m.shares)?m.shares:((st&&st.shares)||1);
    var turn=(st&&st.turnover!=null)?st.turnover:0.02;
    var px=(m&&m.price)||(st&&st.price)||1;
    adv=Math.max(1,sh*turn*px*fx);
  }
  return adv;
}

function freeFloatOf(s,st,m){
  var sh=Math.max(0,Math.round((m&&m.shares)||(st&&st.shares)||0));
  var hd=(m&&m.holders)||{};
  var playerFounded=!!(st&&(st.custom||st.ipo));
  var founderQty=playerFounded?0:Math.round(sh*(+hd.founder||0));
  var instQty=Math.round(sh*(+hd.inst||0));
  var treasury=Math.max(0,(m&&m.treasuryShares)||0);
  return Math.max(0,sh-founderQty-instQty-treasury);
}

                                                                                            
function dayRefOf(s,st,m){
  var i=(st&&st._i!=null)?st._i:-1;
  if(i>=0&&s&&s.universe&&s.universe.prev&&s.universe.prev[i]>0) return s.universe.prev[i];
  var rec=s&&s.x4&&s.x4.stock&&s.x4.stock.st&&st?s.x4.stock.st[st.id]:null;
  if(rec&&rec.prevClose>0) return rec.prevClose;
  if(m&&m.prev>0) return m.prev;
  return (m&&m.price>0)?m.price:0;
}

                                                   
function levelOf(ratio,signSrc,cap){
  if(!(ratio>TH)) return 0;
  var v=K*Math.sqrt(ratio-TH);
  if(!isNum(v)) return 0;
  if(v>cap) v=cap;
  return signSrc<0?-v:v;
}

                                           
function quote(s,st,qty,side){
  if(!s||!st||!st.id||!s.stocks) return null;
  var id=st.id; var m=s.stocks[id]; if(!m) return null;
  var P=+m.price; if(!(P>0)||!isNum(P)) return null;
  qty=Math.floor(+qty||0); if(!(qty>=1)) return null;
  var dir=(side==='sell')?-1:1;
  var cur=st.cur||'KRW';
  var fx=(cur==='KRW')?1:((sim.fxRateSafe?sim.fxRateSafe(s,cur):1)||1);
  if(!(fx>0)) fx=1;
  var V=P*fx*qty;                                    
  var adv=advOf(s,st,m);
  var ratio=V/Math.max(1,adv);
  var capTr=capOf(st);
  var map=storeOf(s,false);
  var e=(map&&map[id])||null;
  var day=dayIndexOf(s);
  var sameDay=!!(e&&e.day===day);
  var cum0=sameDay?(+e.cum||0):0;
  var temp0=(e&&isNum(e.temp))?e.temp:0;
  var perm0=(e&&isNum(e.perm))?e.perm:0;
  var S0=temp0+perm0;
  if(!isNum(S0)||!(1+S0>0.05)){ temp0=0; perm0=0; S0=0; }
  var Lold=levelOf(Math.abs(cum0)/adv,cum0,capTr);
  var cumNew=cum0+dir*V;
  var Lnew=levelOf(Math.abs(cumNew)/adv,cumNew,capTr);
  var dSRaw=Lnew-Lold;
  var SRaw=S0+dSRaw;
  var priceRaw=P*(1+SRaw)/(1+S0);
                                                                            
  var priceNew=priceRaw;
  if(!isNum(priceNew)) priceNew=P;
  var pMax=P*(1+capTr);
  if(priceNew>pMax) priceNew=pMax;
  if(dir<0){ var pMin=P*(1-capTr); if(priceNew<pMin) priceNew=pMin; }
  if(!(priceNew>=PRICE_FLOOR)) priceNew=PRICE_FLOOR;
  priceNew=r2(priceNew);
  if(!isNum(priceNew)||priceNew<PRICE_FLOOR) priceNew=Math.max(PRICE_FLOOR,r2(P));
                         
  var impFrac=dir>0?(priceNew/P-1):(1-priceNew/P);
  if(!isNum(impFrac)||!(impFrac>0)) impFrac=0;
  var clipped=(Math.abs(priceRaw-priceNew)>1e-9);
                                                     
  var SnewEff=priceNew*(1+S0)/P-1;
  var dSActual=isNum(SnewEff)?(SnewEff-S0):0;
  var tempNew=temp0+(1-PERM_SHARE)*dSActual;
  var permNew=clampN(perm0+PERM_SHARE*dSActual,-PERM_CAP,PERM_CAP);
  if(!isNum(tempNew)) tempNew=temp0;
  if(!isNum(permNew)) permNew=perm0;
                                                               
  var permImpact=dir>0?(permNew-perm0)/(1+S0):(perm0-permNew)/(1+S0);
  if(!isNum(permImpact)||!(permImpact>0)) permImpact=0;
  if(permImpact>impFrac) permImpact=impFrac;
  var slip=impFrac+HALF_SPREAD;
  if(slip<permImpact+HALF_SPREAD) slip=permImpact+HALF_SPREAD;
  var execLocal=dir>0?P*(1+slip):P*(1-slip);
  if(!isNum(execLocal)||!(execLocal>0)) execLocal=P;
  var execKrw=execLocal*fx;
  var ff=freeFloatOf(s,st,m);
  var nm=st.name||id;
  var pctTxt=(Math.round(impFrac*1000)/10).toFixed(1);
  var exTxt=(execLocal>=100)?Math.round(execLocal).toLocaleString('ko-KR'):(Math.round(execLocal*100)/100).toLocaleString('ko-KR');
  var feedText=(dir>0?'📊 대규모 매수 충격 +':'📉 대규모 매도 충격 −')+pctTxt+'% (체결가 '+exTxt+(cur==='KRW'?'원':' '+cur)+') — '+nm;
  return {
    id:id, side:(dir>0?'buy':'sell'), qty:qty,
    midBefore:P, priceNew:priceNew, execLocal:execLocal, execKrw:execKrw,
    notionalKrw:execKrw*qty,
    impactPct:impFrac, slipPct:slip, permanentImpactPct:permImpact,
    tempAfter:tempNew, permAfter:permNew, cumAfter:cumNew, day:day,
    tempBefore:temp0, permBefore:perm0, shiftBefore:S0,
    freeFloat:ff, adv:adv, ratio:ratio, clipped:clipped,
    feedText:feedText
  };
}

function applyPrice(s,id,newPrice){
  var m=s.stocks&&s.stocks[id]; if(!m) return false;
  if(!isNum(newPrice)||!(newPrice>0)) return false;
  m.price=newPrice;                                         
  try{
    var def=sim.universeOf?sim.universeOf(id):null;
    var i=(def&&def._i!=null)?def._i:-1;
    if(i>=0&&s.universe&&s.universe.price&&s.universe.price[i]>0){
      if(s.universe.price[i]!==newPrice) s.universe.price[i]=newPrice;
      if(s.universe.chg){ var pr=s.universe.prev[i]||newPrice; s.universe.chg[i]=Math.round((newPrice/pr-1)*10000)/100; }
      if(sim._refreshUniverseMetrics){ try{ sim._refreshUniverseMetrics(s); }catch(eR){} }
    }
  }catch(eU){}
  return true;
}

                                                              
function updateCandles(s,id,price,qty){
  try{
    var key='st:'+id;
    var c=s.candles&&s.candles[key];
    if(!c){ try{ if(sim.candleSeries) sim.candleSeries(s,'st',id,'d'); }catch(eC0){} c=s.candles&&s.candles[key]; }
    if(!c) return false;
    var clock=s.clock||0;
    var d=sim.dt?sim.dt(clock):null; if(!d) return false;
    var moStart=Math.round((Date.UTC(d.y,d.m-1,1)-EPOCH)/60000);
    var yStart=Math.round((Date.UTC(d.y,0,1)-EPOCH)/60000);
    var tfs=[['m',Math.floor(clock/60)*60,180],['d',Math.floor(clock/DAY_MIN)*DAY_MIN,260],['mo',moStart,60],['y',yStart,15]];
    for(var k=0;k<tfs.length;k++){
      var tf=tfs[k][0], t=tfs[k][1], cap=tfs[k][2];
      var arr=c[tf]; if(!Array.isArray(arr)||!arr.length) continue;
      var last=arr[arr.length-1];
      if(!Array.isArray(last)||last.length<6) continue;
      if(last[0]===t){
        if(price>last[2]) last[2]=price;
        if(price<last[3]) last[3]=price;
        last[4]=price; last[5]=(+last[5]||0)+qty;
      }else{
        var prevClose=last[4];
        arr.push([t,prevClose,Math.max(prevClose,price),Math.min(prevClose,price),price,qty]);
        if(arr.length>cap){ var ex=arr.length-cap; if(ex===1) arr.shift(); else arr.splice(0,ex); }
      }
    }
    return true;
  }catch(eC){ return false; }
}

                                        
function commit(s,st,qty,side){
  var q=quote(s,st,qty,side);
  if(!q) return null;
  var id=st.id;
  var map=storeOf(s,true);
  var e=map[id]||{};
  e.perm=q.permAfter; e.temp=q.tempAfter; e.cum=q.cumAfter; e.day=q.day; e.at=(s.clock||0);
  e.freeFloat=q.freeFloat; e.last=q.impactPct; e.lastSide=q.side;
  map[id]=e;
  applyPrice(s,id,q.priceNew);
  updateCandles(s,id,q.priceNew,q.qty);
  if(q.impactPct>=0.001&&sim.pushFeed){
    try{ sim.pushFeed(s,q.feedText,q.side==='sell'?'warn':'good'); }catch(eF){}
  }
  return q;
}

                                                                    
function dailyDecay(s){
  var map=storeOf(s,false); if(!map) return 0;
  var ids=Object.keys(map); if(!ids.length) return 0;
  var day=dayIndexOf(s); var n=0;
  for(var i=0;i<ids.length;i++){
    var id=ids[i]; var e=map[id];
    if(!e||typeof e!=='object'){ delete map[id]; continue; }
    var temp=isNum(e.temp)?e.temp:0, perm=isNum(e.perm)?e.perm:0;
    var t2=temp*TEMP_DECAY; if(Math.abs(t2)<1e-6) t2=0;
    var S0=temp+perm, S1=t2+perm;
    var ratio=(1+S1)/(1+S0);
    if(isNum(ratio)&&ratio>0.05&&ratio<20&&Math.abs(ratio-1)>1e-9){
      var m=s.stocks&&s.stocks[id];
      if(m&&m.price>0){
        var newP=Math.max(0.01,r2(m.price*ratio));
        if(applyPrice(s,id,newP)){
          var rec=s.x4&&s.x4.stock&&s.x4.stock.st&&s.x4.stock.st[id];
          if(rec){ if(rec.prevClose>0) rec.prevClose=r2(rec.prevClose*ratio); if(rec.open>0) rec.open=r2(rec.open*ratio); }
          n++;
        }
      }
    }
    e.temp=t2; e.cum=0; e.day=day;
    if(!t2&&!perm){ delete map[id]; }
  }
  return n;
}

var API={
  v:VERSION, version:VERSION,
  TH:TH, K:K, PERM_SHARE:PERM_SHARE, PERM_CAP:PERM_CAP, HALF_SPREAD:HALF_SPREAD,
  TEMP_DECAY:TEMP_DECAY, MAX_IMPACT:MAX_IMPACT, PRICE_FLOOR:PRICE_FLOOR,
  params:{TH:TH,K:K,PERM_SHARE:PERM_SHARE,PERM_CAP:PERM_CAP,HALF_SPREAD:HALF_SPREAD,TEMP_DECAY:TEMP_DECAY,MAX_IMPACT:MAX_IMPACT,PRICE_FLOOR:PRICE_FLOOR},
  quote:quote, commit:commit, apply:commit,
  preview:function(s,id,qty){
    var st=sim.stockByIdIn?sim.stockByIdIn(s,id):null; if(!st) return null;
    var qb=quote(s,st,qty,'buy'), qs=quote(s,st,qty,'sell');
    return {
      buyImpactPct:qb?qb.impactPct:0, sellImpactPct:qs?qs.impactPct:0,
      buyExecKrw:qb?qb.execKrw:0, sellExecKrw:qs?qs.execKrw:0,
      buyMidAfter:qb?qb.priceNew:0, sellMidAfter:qs?qs.priceNew:0
    };
  },
  impactState:function(s){ return storeOf(s,false)||{}; },
  stateOf:function(s,id){ var m=storeOf(s,false); return (m&&m[id])||null; },
  ensureState:function(s,id){
    var map=storeOf(s,true); if(!map) return null;
    if(!map[id]) map[id]={perm:0,temp:0,freeFloat:0,cum:0,day:dayIndexOf(s),at:(s.clock||0)};
    return map[id];
  },
  freeFloatOf:freeFloatOf, advOf:advOf, dayRefOf:dayRefOf, level:levelOf, dailyDecay:dailyDecay,
  shiftOf:function(s,id){ var e=storeOf(s,false)&&storeOf(s,false)[id]; return e?((+e.temp||0)+(+e.perm||0)):0; }
};
sim.mktImpactB172=API; root.RW_MKT_IMPACT_B172=API;
try{ if(sim.dailyBus&&sim.dailyBus.register) sim.dailyBus.register('mktImpactB172',88,function(s,d){ try{ return dailyDecay(s); }catch(eD172){ return 0; } }); }catch(eReg172){}
})(typeof window!=='undefined'?window:globalThis);
                                       

                                                                                                                                            
                                                                                
                                                                                    
                                                                                                          
                                                                                          
                                                             
                                                                                                  
                                                                                                      
                                                                                          
                                                                                                                 
                                                                              
                                                                                                        
                                                                                  
                                                                                           
                                                                                                                                                                
                                                                                                                                
                                                                                   
(function(root){'use strict';
var sim=root.RW_SIM;if(!sim)return;
var VERSION='ORDERFLOW-B173';
var DAY=1440;
var P={
  MIN_PART:0.005, MAX_IMP:0.25, K_IMP:0.35, PERM_SHARE:0.5, HS:0.001,
  FLOAT_REF:0.55, FLOAT_MULT_MIN:0.8, FLOAT_MULT_MAX:2.2,
  TEMP_DECAY:0.15,
  TRIGGER_IMP:0.015, RETRACE_CAP:0.5, GUARD:0.004, FOMO_ALPHA:0.35, TTL_DAYS:5,
  OWNER_GAP:-0.20, INST_BUY_GAP:-0.15, INST_SELL_GAP:0.20, SHORT_GAP:0.35,
  PANIC_GAP:-0.12, OVERHEAT_GAP:0.25, FOMO_MOM:0.05,
  COVER_TRIGGER_GAP:0.02, COVER_CEIL_GAP:0.02,
  OWNER_BUDGET_MCAP:0.0015, OWNER_DAILY_FRAC:0.34,
  FLOW_DAY_ADV:0.01, INST_DAY_ADV:0.001, RETAIL_DAY_ADV:0.0015, SHORT_DAY_ADV:0.001,
  SHORT_PENDING_DAY_ADV:0.003, COVER_DAY_ADV:0.002, FLOW_MAX_IMP:0.06,
  SHORT_BOOK_FLOAT_FRAC:0.005
};

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function r2(v){return Math.round(v*100)/100;}
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function hash32(str){var h=2166136261>>>0;str=String(str==null?'':str);for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}return h>>>0;}
function feed(s,text,kind){try{if(sim.pushFeed)sim.pushFeed(s,text,kind||'info');}catch(e){}}
function pxIndex(s){try{if(sim.priceIndexOf)return sim.priceIndexOf(s);}catch(e){}var v=s&&s.econ&&s.econ.priceIndex;return(typeof v==='number'&&isFinite(v)&&v>0)?v:1;}
function dayOf(s){return Math.floor((s.clock||0)/DAY);}
function wonTxt(v){v=Math.round(+v||0);var a=Math.abs(v),sg=v<0?'-':'';if(a>=1e12)return sg+(Math.round(a/1e11)/10)+'조';if(a>=1e8)return sg+(Math.round(a/1e8*10)/10)+'억';if(a>=1e4)return sg+Math.round(a/1e4).toLocaleString('ko-KR')+'만';return sg+a.toLocaleString('ko-KR');}

                                                                             
function ensureSt(s){var o=s.orderflowB173;if(!o||typeof o!=='object')o=s.orderflowB173={v:1,day:-1,stocks:{}};if(!o.stocks||typeof o.stocks!=='object')o.stocks={};if(typeof o.v!=='number')o.v=1;return o;}
function stOf(s,id){var o=ensureSt(s);return o.stocks[id]||null;}

                                                                     
function lockOf(id){
  var h=hash32('of173|'+id)>>>0;var kind=h%100;var h2=((h>>>8)%1000)/1000;
  if(kind<30)return 0.35+h2*0.25;                       
  if(kind<65)return 0.20+h2*0.15;                      
  return 0.05+h2*0.10;                               
}
function playerFounded(st,m){try{return !!(st&&(st.custom||st.ipo))||!!(m&&m.founder&&m.founder.factionId==='me')||!!(m&&m.controlledBy==='me');}catch(e){return false;}}
function lockInfo(s,st,m){
  if(!m)return{lockPct:0,freeFloat:1};
  if(playerFounded(st,m)){var f=clamp(nz(m.holders&&m.holders.founder,0),0,1);return{lockPct:f,freeFloat:Math.max(0.05,1-f)};}
  var lock=clamp(lockOf(st&&st.id),0,0.9);
  return{lockPct:lock,freeFloat:Math.max(0.05,1-lock)};
}
function freeFloatOf(s,id){var m=s&&s.stocks&&s.stocks[id];var st=sim.stockByIdIn?sim.stockByIdIn(s,id):null;var li=lockInfo(s,st,m);return{ownerLockPct:li.lockPct,freeFloat:li.freeFloat,ownerLockShares:m?Math.round((m.shares||0)*li.lockPct):0,freeFloatShares:m?Math.round((m.shares||0)*li.freeFloat):0};}
function floatMult(of){var ff=Math.max(0.05,of&&of.freeFloat||0.5);return clamp(Math.sqrt(P.FLOAT_REF/ff),P.FLOAT_MULT_MIN,P.FLOAT_MULT_MAX);}

function initOF(s,st,m){
  var o=ensureSt(s);var id=st&&st.id;var of=o.stocks[id];
  if(of&&of.v===1){if(of.freeFloat==null){var li0=lockInfo(s,st,m);of.lockPct=li0.lockPct;of.freeFloat=li0.freeFloat;}return of;}
  var li=lockInfo(s,st,m);
  var mcapLocal=Math.max(1,(m.price||1)*(m.shares||1));
  of={v:1,id:id,lockPct:li.lockPct,freeFloat:li.freeFloat,
    perm:0,temp:0,
    defenseInit:r2(Math.max(10000,mcapLocal*P.OWNER_BUDGET_MCAP)),defenseBudget:0,defenseSpent:0,defenseDay:-1,
    pending:[],shortBook:{qty:0,avg:0,day:-1},kin:0,sellEp:null,buyEp:null,hotDay:-1,
    hist:[],lastDay:-1,lastGap:0,lastAct:'watch',act:'watch',
    flows:{},stats:{ownerDefBuy:0,instBuy:0,instSell:0,fomoBuy:0,fomoSell:0,panicSell:0,shortOpen:0,shortCover:0,ownerSell:0}};
  of.defenseBudget=of.defenseInit;
                                                                      
  if(!playerFounded(st,m)&&m.holders){
    var f0=Math.round(li.lockPct*10000)/10000;
    var inst=clamp(nz(m.holders.inst,0.22),0,1);var fr=clamp(nz(m.friendly,0),0,1);var tr=clamp((m.treasuryShares||0)/Math.max(1,m.shares||1),0,1);
    var retail=Math.max(0.02,1-f0-inst-fr-tr);
    m.holders.founder=f0;m.holders.inst=inst;m.holders.retail=Math.round(retail*10000)/10000;
  }
  o.stocks[id]=of;return of;
}

                                                                               
function advSharesOf(s,st,m){
  var u=s.universe;var idx=(st&&st._i!=null)?st._i:-1;
  if(st&&st.uni&&u&&u.vola&&idx>=0&&u.vola[idx]>0)return u.vola[idx];
  return Math.max(1000,Math.round((m.shares||1000000)*(nz(st&&st.turnover,0.02)||0.02)));
}
function fairOf(s,m,st){var base=m.basePrice||(st&&st.price)||m.price||1;return Math.max(0.01,base*pxIndex(s));}
function syncUni(s,st,m){try{if(st&&st.uni&&s.universe&&st._i!=null&&s.universe.price&&s.universe.price[st._i]!==m.price)s.universe.price[st._i]=m.price;}catch(e){}}
function safePrice(v){if(typeof v!=='number'||!isFinite(v)||!(v>0.01))return 0.01;return r2(v);}
function touchCandle(s,id,px){try{var arr=sim.candleSeries?sim.candleSeries(s,'st',id,'d'):null;if(arr&&arr.length){var last=arr[arr.length-1];if(last&&last[0]===Math.floor(s.clock/DAY)*DAY){if(px>last[2])last[2]=px;if(px<last[3])last[3]=px;last[4]=px;}}}catch(e){}}

                                                               
function preOrder(s,st,side,qty){
  try{
    if(!s||!st||!s.stocks)return null;
    var m=s.stocks[st.id];if(!m||m._uni||m.halted||m.delisted)return null;
    qty=Math.floor(+qty||0);if(!(qty>=1))return null;
    var of=initOF(s,st,m);
    var px=m.price;if(!(px>0))return null;
    var pxK=(sim.stockKrw)?sim.stockKrw(s,st):px;
    var advS=advSharesOf(s,st,m);var advV=Math.max(1,advS*px);
    var part=(px*qty)/advV;
    var imp=0;
    if(part>=P.MIN_PART){var fm=floatMult(of);imp=P.K_IMP*Math.sqrt(part)*fm;if(imp>P.MAX_IMP)imp=P.MAX_IMP;}
                                                                  
    var target=side==='buy'?px*(1+imp):px*(1-imp);
    if(typeof target!=='number'||!isFinite(target)||!(target>0.01))target=0.01;
    if(!isFinite(imp)||imp<0)imp=0;
    var slip=imp>=P.MIN_PART?imp+P.HS:0;
    var execLocal=side==='buy'?px*(1+slip):px*(1-slip);
    if(typeof execLocal!=='number'||!isFinite(execLocal)||!(execLocal>0.005))execLocal=0.01;
    var execKrw=side==='buy'?pxK*(1+slip):pxK*(1-slip);
    if(typeof execKrw!=='number'||!isFinite(execKrw)||!(execKrw>0))execKrw=0.01;
    return{id:st.id,side:side,qty:qty,px:px,pxK:pxK,imp:imp,slip:slip,part:part,advS:advS,target:target,execLocal:execLocal,execKrw:execKrw,fair:fairOf(s,m,st),day:dayOf(s),lockPct:of.lockPct,freeFloat:of.freeFloat};
  }catch(e){return null;}
}

                                                                   
function scheduleReactions(s,st,side,qty,px0,imp,execLocal,fair,day,advS){
  var m=s.stocks[st.id];var of=initOF(s,st,m);
  var post=m.price;
  var gapNow=fair>0?post/fair-1:0;
  var msg=[];
  if(side==='sell'){
                                                         
    var cap=Math.min(post+P.RETRACE_CAP*(px0-post),px0*(1-P.GUARD));
    if(!isFinite(cap)||cap<post)cap=post;
    of.sellEp={cap:cap,day:day,expiry:day+P.TTL_DAYS,px0:px0,imp:imp};of.hotDay=day;
    if(gapNow<=P.OWNER_GAP&&of.defenseBudget>0){
      addPending(of,{grp:'owner',side:'buy',reason:'ownerDefense',capPrice:cap,floorPrice:0,notBeforeDay:day+1,expiresDay:day+P.TTL_DAYS,qtyLeft:-1});
      msg.push('오너 방어');
    }
    if(gapNow<=P.INST_BUY_GAP){
      addPending(of,{grp:'inst',side:'buy',reason:'instBargain',capPrice:cap,floorPrice:0,notBeforeDay:day+1,expiresDay:day+P.TTL_DAYS,qtyLeft:-1});
      msg.push('기관 저가 매수');
    }
    if(gapNow<=P.PANIC_GAP){
      var pq=Math.max(1,Math.floor((advS||advSharesOf(s,st,m))*P.RETAIL_DAY_ADV*2));
      addPending(of,{grp:'retail',side:'sell',reason:'panicSell',capPrice:0,floorPrice:Math.max(0.01,Math.min(post*(1-0.01),fair*0.55)),notBeforeDay:day+1,expiresDay:day+2,qtyLeft:pq});
      msg.push('개인 투매 대기');
    }
    if(msg.length)feed(s,'🏛️ '+st.name+' 대량 매도 −'+Math.round(imp*1000)/10+'% 충격 · gap '+(gapNow>=0?'+':'')+Math.round(gapNow*1000)/10+'% — '+msg.join('·')+' 반응 예약 (D+1, 오너 잠금 '+Math.round(of.lockPct*100)+'%·유통 '+Math.round(of.freeFloat*100)+'%)','warn');
  }else{
                                                                  
    var fq=Math.max(1,Math.floor(qty*P.FOMO_ALPHA));
    if(fq>=qty)fq=qty-1;if(fq<1)fq=0;
    var fcap=Math.min(execLocal*(1-P.GUARD),post);
    if(!isFinite(fcap)||fcap<=0)fcap=post;
    of.buyEp={cap:fcap,day:day,expiry:day+P.TTL_DAYS+5,px0:px0,imp:imp};of.hotDay=day;
    if(fq>0){
      addPending(of,{grp:'retail',side:'buy',reason:'fomoChase',capPrice:fcap,floorPrice:0,notBeforeDay:day+1,expiresDay:day+P.TTL_DAYS+5,qtyLeft:fq});
      msg.push('개인 FOMO 추종');
    }
    if(gapNow>=P.INST_SELL_GAP){
      var floor1=Math.max(fair*(1+P.INST_SELL_GAP*0.25),post-P.RETRACE_CAP*(post-px0));
      addPending(of,{grp:'inst',side:'sell',reason:'instTakeProfit',capPrice:0,floorPrice:Math.min(post,floor1),notBeforeDay:day+1,expiresDay:day+P.TTL_DAYS,qtyLeft:-1});
      msg.push('기관 차익실현');
    }
    if(gapNow>=P.SHORT_GAP){
      addPending(of,{grp:'hedge',side:'sell',reason:'shortOpen',capPrice:0,floorPrice:Math.max(fair*1.05,post-P.RETRACE_CAP*(post-px0)),notBeforeDay:day+1,expiresDay:day+P.TTL_DAYS,qtyLeft:-1});
      msg.push('헤지펀드 공매도');
    }
    if(msg.length)feed(s,'📈 '+st.name+' 대량 매수 +'+Math.round(imp*1000)/10+'% 충격 · gap '+(gapNow>=0?'+':'')+Math.round(gapNow*1000)/10+'% — '+msg.join('·')+' 예약 (D+1)','warn');
  }
  of.lastDay=day;
  return msg.length;
}

function postOrder(s,st,side,qty,pre){
  try{
    if(!pre||!s||!st)return null;
    var m=s.stocks[st.id];if(!m||m._uni)return null;
    var of=initOF(s,st,m);
    var day=pre.day!=null?pre.day:dayOf(s);
    var px0=pre.px,imp=pre.imp||0,sign=side==='buy'?1:-1;
    if(imp>0){
      var tgt=pre.target;
      if(typeof tgt!=='number'||!isFinite(tgt)||!(tgt>0.01))tgt=0.01;
      var effImp=side==='buy'?Math.max(0,tgt/px0-1):Math.max(0,1-tgt/px0);
      if(!isFinite(effImp))effImp=0;
      m.price=safePrice(tgt);
      syncUni(s,st,m);
      if(effImp>0){of.perm+=sign*effImp*P.PERM_SHARE;of.temp+=sign*effImp*(1-P.PERM_SHARE);}
      imp=effImp;
      touchCandle(s,st.id,m.price);
    }
    if(imp>=P.TRIGGER_IMP)scheduleReactions(s,st,side,qty,px0,imp,pre.execLocal,pre.fair||fairOf(s,m,st),day,pre.advS);
    else of.lastDay=day;
    return{price:m.price,imp:imp,gap:pre.fair>0?m.price/pre.fair-1:0};
  }catch(e){return null;}
}

                                                                              
function postOrderAfter172(s,st,side,qty){
  try{
    if(!s||!st||!sim.mktImpactB172)return null;
    var m=s.stocks[st.id];if(!m||m._uni)return null;
    var of=initOF(s,st,m);
    var e=(sim.mktImpactB172.stateOf?sim.mktImpactB172.stateOf(s,st.id):null);
    var imp=(e&&typeof e.last==='number'&&isFinite(e.last))?Math.abs(e.last):0;
    if(!(imp>0))return null;
    var day=dayOf(s);
    var pxNow=m.price;
    var px0=side==='buy'?pxNow/(1+imp):pxNow/(1-imp);
    if(!(px0>0)||!isFinite(px0))return null;
    var hs=(sim.mktImpactB172.HALF_SPREAD!=null)?sim.mktImpactB172.HALF_SPREAD:0.0005;
    var execLocal=side==='buy'?px0*(1+imp+hs):px0*(1-imp-hs);
    var fair=fairOf(s,m,st);
    if(imp>=P.TRIGGER_IMP)scheduleReactions(s,st,side,qty,px0,imp,execLocal,fair,day,null);
    else of.lastDay=day;
    return{price:pxNow,imp:imp,gap:fair>0?pxNow/fair-1:0,via:'B172'};
  }catch(e){return null;}
}

function addPending(of,pd){
  if(!of.pending)of.pending=[];
  for(var i=0;i<of.pending.length;i++){
    var p=of.pending[i];
    if(p.grp===pd.grp&&p.side===pd.side&&p.reason===pd.reason&&p.expiresDay>=pd.notBeforeDay){
      if(pd.side==='buy'){p.capPrice=p.capPrice>0&&pd.capPrice>0?Math.min(p.capPrice,pd.capPrice):Math.max(p.capPrice,pd.capPrice);}
      else{p.floorPrice=p.floorPrice>0&&pd.floorPrice>0?Math.max(p.floorPrice,pd.floorPrice):Math.max(p.floorPrice,pd.floorPrice);}
      if(p.qtyLeft>0&&pd.qtyLeft>0)p.qtyLeft+=pd.qtyLeft;else if(pd.qtyLeft>0)p.qtyLeft=pd.qtyLeft;
      p.expiresDay=Math.max(p.expiresDay,pd.expiresDay);
      return p;
    }
  }
  of.pending.push(pd);return pd;
}

                                                                    
function roomQty(px,cap,floor,advS,fm,dir,qtyMax){
  if(!(px>0))return 0;
  if(dir>0){
    if(!(cap>0))return qtyMax;
    var room=cap/px-1;if(room<=0)return 0;
    var q=advS*Math.pow(Math.min(room,P.FLOW_MAX_IMP)/(P.K_IMP*fm),2);
    return Math.min(qtyMax,q);
  }else{
    if(!(floor>0))return qtyMax;
    var room2=1-floor/px;if(room2<=0)return 0;
    var q2=advS*Math.pow(Math.min(room2,P.FLOW_MAX_IMP)/(P.K_IMP*fm),2);
    return Math.min(qtyMax,q2);
  }
}
function applyFlow(s,st,m,of,grp,dir,qty,capPrice,floorPrice){
  qty=Math.floor(qty);if(!(qty>=1))return 0;
  var advS=advSharesOf(s,st,m);var fm=floatMult(of);
  var px=m.price;if(!(px>0))return 0;
  var imp=P.K_IMP*Math.sqrt(qty/Math.max(1,advS))*fm;if(imp>P.FLOW_MAX_IMP)imp=P.FLOW_MAX_IMP;
  var target=dir>0?px*(1+imp):px*(1-imp);
  if(dir>0&&capPrice>0&&target>capPrice){target=capPrice;imp=Math.max(0,target/px-1);}
  if(dir<0&&floorPrice>0&&target<floorPrice){target=floorPrice;imp=Math.max(0,1-target/px);}
  if(typeof target!=='number'||!isFinite(target)||!(target>0.01))target=0.01;
  imp=dir>0?Math.max(0,target/px-1):Math.max(0,1-target/px);
  if(!isFinite(imp)||!(imp>0))return 0;
  var qEff=Math.min(qty,Math.floor(advS*Math.pow(imp/(P.K_IMP*fm),2)));
  if(!isFinite(qEff)||qEff<1)return 0;
  m.price=safePrice(target);syncUni(s,st,m);
  of.perm+=dir*imp;
  of.flows[grp]=(of.flows[grp]||0)+dir*qEff;
  return qEff;
}

function decayTemp(s,st,m,of){
  var t0=of.temp||0;if(Math.abs(t0)<1e-5){of.temp=0;return;}
  var t1=t0*(1-P.TEMP_DECAY);
  var px=m.price*(1+t1)/(1+t0);
  m.price=safePrice(px);syncUni(s,st,m);of.temp=t1;
}

                                                                       
function execPending(s,st,m,of,pd,day){
  var advS=advSharesOf(s,st,m);var fm=floatMult(of);
  var px=m.price;if(!(px>0))return 0;
  var advV=advS*px;
  var qty=0;
  if(pd.grp==='owner'){
    var rem=nz(of.defenseBudget,0);if(!(rem>0)||rem<px){of.defenseBudget=0;pd.qtyLeft=0;pd.expiresDay=day-1;return 0;}
    var dayBudget=Math.min(rem*P.OWNER_DAILY_FRAC,advV*P.FLOW_DAY_ADV);
    qty=Math.floor(dayBudget/px);
    if(qty<1)qty=1;                                               
    qty=Math.floor(roomQty(px,pd.capPrice,0,advS,fm,+1,qty));
    if(qty<1)return 0;
    var e1=applyFlow(s,st,m,of,'owner',+1,qty,pd.capPrice,0);
    if(e1<1)return 0;
    var spent=Math.round(e1*px);
    of.defenseBudget=Math.max(0,rem-spent);of.defenseSpent=(of.defenseSpent||0)+spent;of.defenseDay=day;
    of.stats.ownerDefBuy+=e1;
    if(!pd.fired){pd.fired=true;feed(s,'🏛️ '+st.name+' — 오너·최대주주 장내 방어 매수 개시 '+e1.toLocaleString('ko-KR')+'주 ('+wonTxt(spent)+' · 방어 예산 잔여 '+wonTxt(of.defenseBudget)+' / 한도 '+wonTxt(of.defenseInit)+' · 잠금 지분 '+Math.round(of.lockPct*100)+'% 매도 0)','good');}
    return e1;
  }
  if(pd.grp==='inst'&&pd.side==='buy'){
    qty=Math.floor(advV*P.FLOW_DAY_ADV/px);
    qty=Math.floor(roomQty(px,pd.capPrice,0,advS,fm,+1,qty));
    if(qty<1)return 0;
    var e2=applyFlow(s,st,m,of,'inst',+1,qty,pd.capPrice,0);
    if(e2<1)return 0;
    of.stats.instBuy+=e2;
    if(!pd.fired){pd.fired=true;feed(s,'🏦 '+st.name+' — 기관·연기금·가치투자 분할 저가 매수 유입 '+e2.toLocaleString('ko-KR')+'주 (분할 매수 · 반등 상한 '+wonTxt(pd.capPrice)+')','info');}
    return e2;
  }
  if(pd.grp==='inst'&&pd.side==='sell'){
    qty=Math.floor(advV*P.FLOW_DAY_ADV/px);
    qty=Math.floor(roomQty(px,0,pd.floorPrice,advS,fm,-1,qty));
    if(qty<1)return 0;
    var e3=applyFlow(s,st,m,of,'inst',-1,qty,0,pd.floorPrice);
    if(e3<1)return 0;
    of.stats.instSell+=e3;
    if(!pd.fired){pd.fired=true;feed(s,'🏦 '+st.name+' — 기관 차익실현 매도 출회 '+e3.toLocaleString('ko-KR')+'주 (과열 진정)','info');}
    return e3;
  }
  if(pd.grp==='hedge'&&pd.side==='sell'){
    var maxBook=Math.floor((m.shares||0)*of.freeFloat*P.SHORT_BOOK_FLOAT_FRAC);
    var roomBook=Math.max(0,maxBook-Math.floor(nz(of.shortBook.qty,0)));
    qty=Math.min(Math.floor(advV*P.SHORT_PENDING_DAY_ADV/px),roomBook);
    qty=Math.floor(roomQty(px,0,pd.floorPrice,advS,fm,-1,qty));
    if(qty<1)return 0;
    var e4=applyFlow(s,st,m,of,'hedge',-1,qty,0,pd.floorPrice);
    if(e4<1)return 0;
    var sb=of.shortBook;sb.qty=nz(sb.qty,0)+e4;sb.avg=Math.round((nz(sb.avg,0)*nz(sb.qty,0)+px*e4)/Math.max(1,sb.qty));sb.day=day;
    of.stats.shortOpen+=e4;
    if(!pd.fired){pd.fired=true;feed(s,'🩳 '+st.name+' — 헤지펀드 공매도 출회 '+e4.toLocaleString('ko-KR')+'주 (펀더멘털 없는 폭등 경계 · 대차잔고↑)','warn');}
    return e4;
  }
  if(pd.grp==='retail'&&pd.side==='buy'){
    var left=Math.floor(nz(pd.qtyLeft,0));if(left<1)return 0;
    qty=Math.min(left,Math.floor(advV*P.FLOW_DAY_ADV/px));
    qty=Math.floor(roomQty(px,pd.capPrice,0,advS,fm,+1,qty));
    if(qty<1)return 0;
    var e5=applyFlow(s,st,m,of,'retail',+1,qty,pd.capPrice,0);
    if(e5<1)return 0;
    pd.qtyLeft=left-e5;of.stats.fomoBuy+=e5;
    if(!pd.fired){pd.fired=true;feed(s,'🔥 '+st.name+' — 개인 FOMO 추종 매수 '+e5.toLocaleString('ko-KR')+'주 유입 (상한 '+wonTxt(pd.capPrice)+' · 유저 매수 체결가 초과 금지)','info');}
    return e5;
  }
  if(pd.grp==='retail'&&pd.side==='sell'){
    var left2=Math.floor(nz(pd.qtyLeft,0));if(left2<1)return 0;
    qty=Math.min(left2,Math.floor(advV*P.FLOW_DAY_ADV/px));
    qty=Math.floor(roomQty(px,0,pd.floorPrice,advS,fm,-1,qty));
    if(qty<1)return 0;
    var e6=applyFlow(s,st,m,of,'retail',-1,qty,0,pd.floorPrice);
    if(e6<1)return 0;
    pd.qtyLeft=left2-e6;of.stats.panicSell+=e6;
    return e6;
  }
  return 0;
}

                                                                              
function actLabel(act){
  return act==='ownerDefense'?'오너 방어':act==='instBuy'?'기관 저가 매수':act==='instSell'?'차익실현':act==='shortWatch'?'공매도 경계':act==='fomo'?'FOMO 추종':act==='panic'?'개인 투매':'관망';
}
function stepStock(s,st,m,day){
  var of=initOF(s,st,m);
  if(of.lastDay===day)return false;
  of.flows={};
  decayTemp(s,st,m,of);
  var fair=fairOf(s,m,st);
  var px=m.price;
  if(!of.hist)of.hist=[];
  of.hist.push(px);if(of.hist.length>6)of.hist.shift();
  var ret5=of.hist.length>=2?(px/Math.max(0.01,of.hist[0])-1):0;
  var ret1=(m.prev>0)?(px/m.prev-1):0;
  var gap=fair>0?px/fair-1:0;
  var advS=advSharesOf(s,st,m);var fm=floatMult(of);

                                          
  var epSell=(of.sellEp&&day<=of.sellEp.expiry&&of.sellEp.cap>0)?of.sellEp.cap:0;
  var epBuy=(of.buyEp&&day<=of.buyEp.expiry&&of.buyEp.cap>0)?of.buyEp.cap:0;
  if(of.sellEp&&day>of.sellEp.expiry)of.sellEp=null;
  if(of.buyEp&&day>of.buyEp.expiry)of.buyEp=null;
  function upCap(c0){var c=c0||0;if(epSell>0)c=c>0?Math.min(c,epSell):epSell;if(epBuy>0)c=c>0?Math.min(c,epBuy):epBuy;return c;}

                                             
  if(of.pending&&of.pending.length){
    var keep=[];
    for(var k=0;k<of.pending.length;k++){
      var pd=of.pending[k];
      if(day<pd.notBeforeDay){keep.push(pd);continue;}
      if(day>pd.expiresDay)continue;
      var before=m.price;
      var e=0;
      if(pd.side==='buy'){var uc=upCap(pd.capPrice||0);if(uc>0&&m.price>=uc*0.9999){if(day<pd.expiresDay)keep.push(pd);continue;}if(uc>0&&(pd.capPrice<=0||uc<pd.capPrice))pd.capPrice=uc;}
      try{e=execPending(s,st,m,of,pd,day);}catch(eP){e=0;}
      if(e>=1&&pd.side==='buy')px=m.price;
      if(pd.qtyLeft>0&&day<pd.expiresDay)keep.push(pd);
      else if(pd.qtyLeft<0&&day<pd.expiresDay&&pd.grp==='owner'&&nz(of.defenseBudget,0)>0&&m.price<Math.min(pd.capPrice||1e18,1e18)*0.9999)keep.push(pd);
      else if(pd.qtyLeft<0&&day<pd.expiresDay&&(pd.grp==='inst'||pd.grp==='hedge'))keep.push(pd);
      void before;
    }
    of.pending=keep;
    px=m.price;
    gap=fair>0?px/fair-1:0;
  }

                                 
                                    
  if(gap<=P.OWNER_GAP&&nz(of.defenseBudget,0)>0){
    if(of.defenseBudget<m.price){of.defenseBudget=0;}
    var capO=upCap(fair*(1+P.OWNER_GAP));
    if(m.price<capO&&of.defenseBudget>=m.price){
      var rem=of.defenseBudget;
      var db=Math.min(rem*P.OWNER_DAILY_FRAC,advS*m.price*P.INST_DAY_ADV);
      var qtO=Math.floor(db/Math.max(0.01,m.price));if(qtO<1)qtO=1;
      var qO=Math.floor(roomQty(m.price,capO,0,advS,fm,+1,qtO));
      if(qO>=1){
        var b4=m.price;
        var eO=applyFlow(s,st,m,of,'owner',+1,qO,capO,0);
        if(eO>=1){var spO=Math.round(eO*b4);of.defenseBudget=Math.max(0,rem-spO);of.defenseSpent=(of.defenseSpent||0)+spO;of.defenseDay=day;of.stats.ownerDefBuy+=eO;}
      }
    }
  }
  gap=fair>0?m.price/fair-1:0;
                         
  if(gap<=P.INST_BUY_GAP){
    var capI=upCap(fair*(1+P.INST_BUY_GAP));
    if(m.price<capI){
      var qI=Math.floor(roomQty(m.price,capI,0,advS,fm,+1,Math.max(1,Math.floor(advS*P.INST_DAY_ADV))));
      if(qI>=1){var eI=applyFlow(s,st,m,of,'inst',+1,qI,capI,0);if(eI>=1)of.stats.instBuy+=eI;}
    }
  }else if(gap>=P.INST_SELL_GAP){
    var floorI=fair*(1+P.INST_SELL_GAP);
    if(m.price>floorI){
      var qI2=Math.floor(roomQty(m.price,0,floorI,advS,fm,-1,Math.max(1,Math.floor(advS*P.INST_DAY_ADV))));
      if(qI2>=1){var eI2=applyFlow(s,st,m,of,'inst',-1,qI2,0,floorI);if(eI2>=1)of.stats.instSell+=eI2;}
    }
  }
  gap=fair>0?m.price/fair-1:0;
                
  var qR=Math.max(1,Math.floor(advS*P.RETAIL_DAY_ADV));
  if(gap>=P.OVERHEAT_GAP||ret5>=0.25){
    var eR=applyFlow(s,st,m,of,'retail',-1,qR,0,Math.max(0.01,fair*(1+P.INST_SELL_GAP)));if(eR>=1)of.stats.fomoSell+=eR;
  }else if(gap<=P.PANIC_GAP||ret1<=-0.06){
    var eR2=applyFlow(s,st,m,of,'retail',-1,qR,0,Math.max(0.01,fair*0.55));if(eR2>=1)of.stats.panicSell+=eR2;
  }else if(ret5>=P.FOMO_MOM&&gap<P.OVERHEAT_GAP&&gap>-0.10){
    var fcapR=upCap(0);
    if(!(fcapR>0&&m.price>=fcapR*0.9999)){var eR3=applyFlow(s,st,m,of,'retail',+1,qR,fcapR,0);if(eR3>=1)of.stats.fomoBuy+=eR3;}
  }
  gap=fair>0?m.price/fair-1:0;
                         
  if(gap>=P.SHORT_GAP){
    var maxBook=Math.floor((m.shares||0)*of.freeFloat*P.SHORT_BOOK_FLOAT_FRAC);
    var roomB=Math.max(0,maxBook-Math.floor(nz(of.shortBook.qty,0)));
    var qS=Math.min(Math.max(1,Math.floor(advS*P.SHORT_DAY_ADV)),roomB);
    if(qS>=1){
      var eS=applyFlow(s,st,m,of,'hedge',-1,qS,0,Math.max(fair*1.05,m.price*0.9));
      if(eS>=1){var sb0=of.shortBook;var q0=nz(sb0.qty,0);sb0.qty=q0+eS;sb0.avg=Math.round((nz(sb0.avg,0)*q0+m.price*eS)/Math.max(1,sb0.qty));sb0.day=day;of.stats.shortOpen+=eS;}
    }
  }else if(gap<=P.COVER_TRIGGER_GAP&&nz(of.shortBook.qty,0)>=1){
    var sb=of.shortBook;
    var ceilC=Math.min(fair*(1+P.COVER_CEIL_GAP),nz(sb.avg,0)*0.97);
    if(ceilC>m.price){
      var qC=Math.min(Math.floor(sb.qty),Math.max(1,Math.floor(advS*P.COVER_DAY_ADV)));
      var ceilC2=upCap(ceilC);
      qC=Math.floor(roomQty(m.price,ceilC2,0,advS,fm,+1,qC));
      if(qC>=1){
        var pxB=m.price;
        var eC=applyFlow(s,st,m,of,'hedge',+1,qC,ceilC2,0);
        if(eC>=1){sb.qty=Math.max(0,sb.qty-eC);sb.avg=(sb.qty>0)?Math.round((nz(sb.avg,0)*sb.qty)/Math.max(1,sb.qty)):0;of.stats.shortCover+=eC;void pxB;}
      }
    }
  }
  gap=fair>0?m.price/fair-1:0;

                      
  var hasOwnerPend=false,hasFomoPend=false;
  for(var z=0;z<of.pending.length;z++){var pz=of.pending[z];if(pz.grp==='owner')hasOwnerPend=true;if(pz.reason==='fomoChase')hasFomoPend=true;}
  var act='watch';
  if(gap<=P.OWNER_GAP||hasOwnerPend||of.flows.owner>0)act='ownerDefense';
  else if(gap>=P.SHORT_GAP||nz(of.shortBook.qty,0)>0)act='shortWatch';
  else if(gap>=P.INST_SELL_GAP||of.flows.inst<0||of.flows.retail<0)act='instSell';
  else if(gap<=P.INST_BUY_GAP||of.flows.inst>0)act='instBuy';
  else if(hasFomoPend||of.flows.retail>0)act='fomo';
  var hot=(of.hotDay>=0&&day-of.hotDay<=14)||!!(s.player&&s.player.stocks&&s.player.stocks[st.id]&&s.player.stocks[st.id].qty>0);
  if(act!==of.lastAct&&act!=='watch'&&hot){
    feed(s,'🔄 '+st.name+' 수급 — '+(actLabel(act))+' (gap '+(gap>=0?'+':'')+Math.round(gap*1000)/10+'% · 오너 잠금 '+Math.round(of.lockPct*100)+'% · 유통 '+Math.round(of.freeFloat*100)+'%)',act==='instBuy'?'good':(act==='shortWatch'?'warn':'info'));
  }
  if(nz(of.defenseBudget,0)>0&&of.defenseBudget<m.price)of.defenseBudget=0;
  of.lastAct=act;of.act=act;of.lastGap=gap;of.lastDay=day;
  return true;
}

function orderflowDaily(s,dd){
  try{
    if(!s||!s.player||!s.stocks)return null;
    var day=dayOf(s);var o=ensureSt(s);
    if(o.day===day)return{day:day,already:true,n:0};
    /* [B316] s.stocks 5,041개 중 유니버스(_uni) 5,000개를 매일 건너뛰던 스캔 제거 —
     *  sim._stockArrOf(s).fKeys 는 Object.keys(s.stocks) 순서 그대로의 비(_uni) 종목 목록(동일 집합·순서). */
    var _saOF=sim._stockArrOf?sim._stockArrOf(s):null;
    var ids=(_saOF&&_saOF.fKeys)?_saOF.fKeys:Object.keys(s.stocks);var n=0;
    for(var i=0;i<ids.length;i++){
      var id=ids[i];var m=s.stocks[id];if(!m||m._uni)continue;
      if(m.halted||m.delisted)continue;
      var st=sim.stockByIdIn?sim.stockByIdIn(s,id):null;if(!st)continue;
      try{if(stepStock(s,st,m,day))n++;}catch(eS){}
    }
    o.day=day;
    return{day:day,n:n};
  }catch(e){return null;}
}

                                                                               
function summary(s,id){
  try{
    var st=sim.stockByIdIn?sim.stockByIdIn(s,id):null;var m=s.stocks&&s.stocks[id];if(!st||!m||m._uni)return null;
    var of=initOF(s,st,m);var fair=fairOf(s,m,st);var gap=fair>0?m.price/fair-1:0;
    var stt={};for(var kk in of.stats)stt[kk]=of.stats[kk];
    var flw={};for(var kf in of.flows)flw[kf]=of.flows[kf];
    return{id:id,name:st.name,lockPct:of.lockPct,freeFloat:of.freeFloat,ownerLockShares:Math.round((m.shares||0)*of.lockPct),
      gap:gap,perm:of.perm,temp:of.temp,defenseBudget:of.defenseBudget,defenseInit:of.defenseInit,defenseSpent:of.defenseSpent,
      shortQty:nz(of.shortBook.qty,0),pending:(of.pending||[]).map(function(p){return{grp:p.grp,side:p.side,reason:p.reason,capPrice:p.capPrice,floorPrice:p.floorPrice,notBeforeDay:p.notBeforeDay,expiresDay:p.expiresDay,qtyLeft:p.qtyLeft,fired:!!p.fired};}),
      stats:stt,act:of.act,label:actLabel(of.act),flow:flw,lastDay:of.lastDay};
  }catch(e){return null;}
}
function uiBadge(s,id){
  try{
    if(!s||!s.stocks||!s.stocks[id])return '';
    var m=s.stocks[id];if(m._uni)return '';
    var of=stOf(s,id);
    var stB184=sim.stockByIdIn?sim.stockByIdIn(s,id):null;
    var li=of?{lockPct:of.lockPct,freeFloat:of.freeFloat}:lockInfo(s,stB184,m);
    var lockPct=Math.round(li.lockPct*100),ffPct=Math.round(li.freeFloat*100);
                                                                                               
    try{
      var totB184=Math.max(0,Math.round((m&&m.shares)||0));
      if(totB184>0){
        var pfB184=!!(stB184&&(stB184.custom||stB184.ipo));
        var fqB184=pfB184?0:Math.round(totB184*((m.holders&&m.holders.founder)||0));
        var iqB184=Math.round(totB184*clamp((m.holders&&m.holders.inst)||0,0,1));
        var tqB184=Math.max(0,m.treasuryShares||0);
        var ffqB184=Math.max(0,totB184-fqB184-iqB184-tqB184);
        lockPct=Math.round(fqB184/totB184*100);
        ffPct=Math.round(ffqB184/totB184*1000)/10;
      }
    }catch(eFf184){}
    var act=of?of.act:'watch';
    if(!of||of.lastDay!==dayOf(s)){
      var fair=fairOf(s,m,stB184);var gap=fair>0?m.price/fair-1:0;
      act=gap<=P.OWNER_GAP?'ownerDefense':gap>=P.SHORT_GAP?'shortWatch':gap>=P.INST_SELL_GAP?'instSell':gap<=P.INST_BUY_GAP?'instBuy':'watch';
    }
    var txt='오너 잠금 '+lockPct+'% · 유통주식수 '+ffPct+'% · ['+actLabel(act)+']';
    var safe=String(txt).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    return '<div class="of-b173-badge" data-of-b173="1" data-lock-pct="'+lockPct+'" data-ff-pct="'+ffPct+'" style="margin:2px 0 6px;padding:5px 9px;border-radius:9px;background:var(--fill2);font-size:11.5px;font-weight:700;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="수급 생태계 4그룹 · 오너 잠금 = 최대주주(창업주) 지분 · 유통주식수 = 총발행 − 최대주주·기관·자사주 (종목 상세와 동일 정의)">🔄 '+safe+'</div>';
  }catch(e){return '';}
}

                                                                                 
var API={
  v:VERSION,P:P,
  lockOf:lockOf,lockInfo:lockInfo,freeFloatOf:freeFloatOf,
  ensure:function(s,id){try{var st=sim.stockByIdIn?sim.stockByIdIn(s,id):null;var m=s.stocks&&s.stocks[id];if(!st||!m||m._uni)return null;return initOF(s,st,m);}catch(e){return null;}},
  stateOf:function(s,id){return stOf(s,id);},
  summary:summary,uiBadge:uiBadge,
  previewOrder:function(s,id,side,qty){try{var st=sim.stockByIdIn?sim.stockByIdIn(s,id):null;if(!st)return null;var m=s.stocks[id];if(!m||m._uni)return null;var of=initOF(s,st,m);var px=m.price;var pxK=sim.stockKrw(s,st);var advS=advSharesOf(s,st,m);var part=(px*qty)/Math.max(1,advS*px);var imp=part>=P.MIN_PART?Math.min(P.MAX_IMP,P.K_IMP*Math.sqrt(part)*floatMult(of)):0;var slip=imp>=P.MIN_PART?imp+P.HS:0;return{imp:imp,slip:slip,execKrw:side==='buy'?pxK*(1+slip):pxK*(1-slip),part:part};}catch(e){return null;}},
  preOrder:preOrder,postOrder:postOrder,postOrderAfter172:postOrderAfter172,daily:orderflowDaily,
  _stepStock:stepStock,_execPending:execPending,_applyFlow:applyFlow,_advSharesOf:advSharesOf,_fairOf:fairOf,_initOF:initOF
};
sim.orderflowB173=API;root.RW_ORDERFLOW_B173=API;
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('orderflowB173',62,function(s,d){return orderflowDaily(s,d);});}catch(eReg){}
})(typeof window!=='undefined'?window:globalThis);
                                      

                                                                                                                  
                                                                                
                                                                               
                                                                    
                                                                                            
                                                                                                             
                                                                                                  
                                                                                         
                                                                                                           
                                                                                                    
                                                                                           
                                                                                    
                                                                       
                                                                                                
                                                                                                                                    
                                                                                                  
                                                                                                                      
                                                                               
                                                                                   
(function(root){'use strict';
var sim=root.RW_SIM;if(!sim)return;
var INT=sim._int||{};
var VERSION='AUTOBATT-B201';
var YEAR=365.2425*1440;
var MONTH=30.44*1440;
var RAW_BASE=0.5568;                                                                                                     
var PART_BASE=0.62;                                                                   
var COMM_CAP=0.25;                                  
var YIELD_STEP=0.012;                          
var YIELD_COST=[300000000000,800000000000,2000000000000];                                             
var CHEM_SWITCH_COST=200000000000;                                                      
var SYN_REV_CAP=0.30;                            
var SYN_COST_CAP=0.15;                      
var SYN_COST_CAP_BAT=0.10;                  

function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function r2(v){return Math.round(v*100)/100;}
function r3(v){return Math.round(v*1000)/1000;}
function nz(v,d){return(typeof v==='number'&&isFinite(v))?v:d;}
function L(){return INT.L||root.RW_LIFE||sim.L||{};}
function feed(s,t,k){try{if(INT.pushFeed)INT.pushFeed(s,t,k||'info');}catch(e){}}
function led(s,label,amt,items){try{if(INT.ledgerAdd)INT.ledgerAdd(s,'사업',label,amt,false,items||null);}catch(e){}}
function fmtW(v){try{if(INT.fmtWonX)return INT.fmtWonX(v);}catch(e){}return Math.round(v).toLocaleString('ko-KR')+'원';}
function dtOf(clock){try{var d=sim.dt(clock);if(d&&d.y)return d;}catch(e){}return{y:2026,m:1,d:1};}
function priceOf(s,v){try{return sim.priceOf(s,v);}catch(e){return Math.round(v);}}
function btOf(b){if(!b)return null;var l=L();return(l.BIZ_MAP&&l.BIZ_MAP[b.typeId])||null;}
function X(s){try{return INT.ensureX3?INT.ensureX3(s):((s&&s.x3)||{});}catch(e){return(s&&s.x3)||{};}}
function autoOf(s){try{var e=X(s);return(sim.ensureAuto?sim.ensureAuto(e):(e&&e.auto))||{};}catch(e){return{};}}
function hasOp(s,id){var a=opBiz(s);for(var i=0;i<a.length;i++){if(a[i].typeId===id)return true;}return false;}
function opBiz(s){var p=s&&s.player;if(!p)return [];return(p.businesses||[]).filter(function(x){return x&&!x.seized&&!x.voluntaryClosed&&!x.auctionSold;});}
function fail(msg){return{ok:false,msg:msg};}
function ok(o){o=o||{};o.ok=true;return o;}

                                                                             
var TPL={
 automaker:{ico:'🚗',title:'🚗 완성차 경영',short:'완성차',
  tiers:[
   {key:'a1',label:'1단 완성차 메이커',name:'기본 완성차 메이커',capMult:1,upCost:0,opex:0.18,desc:'기본 50조 · 월 매출 5조 — 대중·프리미엄 라인업'},
   {key:'a2',label:'2단 대형 완성차 그룹',name:'대형 완성차 그룹',capMult:2.5,upCost:75000000000000,opex:0.16,desc:'증설 +75조 (누적 125조급) · 매출 ×2.5 · 다공장·글로벌 판매망'},
   {key:'a3',label:'3단 글로벌 메가 팩토리',name:'글로벌 메가 팩토리',capMult:5.5,upCost:125000000000000,opex:0.14,desc:'증설 +125조 (누적 250조급) · 매출 ×5.5 · 글로벌 메가 팩토리'}
  ]},
 battery:{ico:'🔋',title:'🔋 2차전지 경영',short:'2차전지',
  tiers:[
   {key:'b1',label:'1단 2차전지 셀 공장',name:'기본 2차전지 셀 공장',capMult:1,upCost:0,opex:0.20,desc:'기본 20조 · 월 매출 2조 — 셀·팩 공장'},
   {key:'b2',label:'2단 기가 플랜트',name:'기가 플랜트',capMult:2.4,upCost:30000000000000,opex:0.18,desc:'증설 +30조 (누적 50조급) · 매출 ×2.4 · 자동화 라인'},
   {key:'b3',label:'3단 기가팩토리',name:'기가팩토리',capMult:5.2,upCost:50000000000000,opex:0.16,desc:'증설 +50조 (누적 100조급) · 매출 ×5.2 · 기가팩토리'}
  ]}
};

                                              
var CHEM=[
 {key:'ncm',name:'NCM 하이니켈',ico:'🔋',revMult:1.00,rawMult:1.00,yieldBase:0.96,recall:0.0022,w:{LITHIUM:0.35,NICKEL:0.45,ALU:0.20},
  desc:'하이니켈 — 단가 100% · 리튬·니켈 비중 큼 · 리콜 리스크 보통'},
 {key:'lfp',name:'LFP (리튬인산철)',ico:'🟢',revMult:0.65,rawMult:0.95,yieldBase:0.985,recall:0.0006,w:{LITHIUM:0.55,NICKEL:0.0,ALU:0.20},
  desc:'저가·안전 대량형 — 단가 65% · 니켈 불필요 · 리콜 낮음'},
 {key:'assb',name:'전고체 (ASSB)',ico:'💎',revMult:1.45,rawMult:1.02,yieldBase:0.94,recall:0.0002,w:{LITHIUM:0.45,NICKEL:0.25,ALU:0.30},unlock:true,
  desc:'프리미엄 단가 145% · 화재 최소 · 수율 투자 필요 · R&D 3단/2단 해금'}
];
var CHEM_MAP={};CHEM.forEach(function(c){CHEM_MAP[c.key]=c;});
var COMM_IDS=['LITHIUM','NICKEL','ALU'];

                                                                
var MIX=[
 {key:'ice',name:'내연기관 (ICE)',ico:'⛽',w:0.25,base:1.00,slope:-0.040,desc:'내연 — 매년 수요 감소 · 저가 물량'},
 {key:'hev',name:'하이브리드 (HEV)',ico:'🔄',w:0.25,base:1.00,slope:0.010,desc:'HEV — 전환기 주력 · 안정 수요'},
 {key:'ev',name:'전동화 (EV)',ico:'⚡',w:0.30,base:1.00,slope:0.035,desc:'EV — 고성장 · 배터리 원가 민감'},
 {key:'sdv',name:'SDV (소프트웨어 정의 차량)',ico:'🖥️',w:0.20,base:1.00,slope:0.050,desc:'SDV — 플랫폼·OTA 구독 축 · R&D 연구소 또는 SDV 센터 1단 필요',sdvLock:true}
];
var MIX_MAP={};MIX.forEach(function(m){MIX_MAP[m.key]=m;});

                                          
var CONTRACTS=[
 {key:'ess',name:'ESS 장기공급',ico:'🔌',need:['power_plant','grid_equipment'],rev:0.06,desc:'발전소·전력기기(ESS) 장기공급 — 매출 +6% · 변동성 −40%(매출 안정화)'},
 {key:'oem',name:'글로벌 완성차 장기공급',ico:'🚗',need:['automaker'],rev:0.08,desc:'글로벌 완성차 장기공급(수주) — 매출 +8% · 변동성 −40%(매출 안정화)'}
];
var CONTRACT_MAP={};CONTRACTS.forEach(function(c){CONTRACT_MAP[c.key]=c;});

function isAB(bt){return !!(bt&&(bt.id==='automaker'||bt.id==='battery'));}

                                                               
function ensure(s,b,bt){
 if(!b)return null;
 bt=bt||btOf(b);if(!isAB(bt))return null;
 var now=(s&&s.clock)||0;
 var H=b.autobattB201;
 if(H&&H.v===201){
   if(typeof H.tier!=='number'||!(H.tier>=0)||H.tier>2)H.tier=0;
   H.tier=Math.round(H.tier);
   if(H.id!=='automaker'&&H.id!=='battery')H.id=bt.id;
   if(!CHEM_MAP[H.chem])H.chem='ncm';
   if(typeof H.yieldLv!=='number'||!isFinite(H.yieldLv))H.yieldLv=0;
   H.yieldLv=clamp(Math.round(H.yieldLv),0,3);
   if(!H.contracts||typeof H.contracts!=='object')H.contracts={};
   CONTRACTS.forEach(function(c){if(typeof H.contracts[c.key]!=='boolean')H.contracts[c.key]=false;});
   if(!H.mix||typeof H.mix!=='object')H.mix={};
   MIX.forEach(function(m){if(typeof H.mix[m.key]!=='boolean')H.mix[m.key]=(m.key!=='sdv');});
   if(typeof H.ota!=='boolean')H.ota=false;
   if(!Array.isArray(H.hist))H.hist=[];
   if(!H.cum||typeof H.cum!=='object')H.cum={rev:0,recalls:0,strikes:0,ota:0};
   if(typeof H.cum.rev!=='number')H.cum.rev=0;
   if(typeof H.cum.recalls!=='number')H.cum.recalls=0;
   if(typeof H.cum.strikes!=='number')H.cum.strikes=0;
   if(typeof H.lastSettleAt!=='number')H.lastSettleAt=0;
   if(typeof H.lastMonthKey!=='string')H.lastMonthKey='';
   if(typeof H.openedAt!=='number')H.openedAt=now;
   if(typeof H._lossRate!=='number'||!isFinite(H._lossRate))H._lossRate=0;
   return H;
 }
 H={v:201,id:bt.id,tier:0,chem:'ncm',yieldLv:0,
   contracts:{ess:false,oem:false},
   mix:{ice:true,hev:true,ev:true,sdv:false},ota:false,
   hist:[],cum:{rev:0,recalls:0,strikes:0,ota:0},
   lastSettleAt:0,lastMonthKey:'',openedAt:now,_lossRate:0};
 b.autobattB201=H;
 return H;
}
function bizOf(s,uid){var p=s&&s.player;if(!p)return null;for(var i=0;i<(p.businesses||[]).length;i++){var b=p.businesses[i];if(b&&b.uid===uid)return b;}return null;}
function ABof(s,uid){var b=bizOf(s,uid);if(!b)return null;var bt=btOf(b);if(!isAB(bt))return null;var H=ensure(s,b,bt);if(!H)return null;return {b:b,bt:bt,H:H};}
function monthKey(s){var d=dtOf(s&&s.clock);return d.y+'-'+d.m;}
function tierRevMultOf(bt,tierIdx){try{var td=sim.bizTierDef(bt,tierIdx==null?1:tierIdx);if(td&&typeof td.revMult==='number'&&td.revMult>0)return td.revMult;}catch(e){}return 1;}

                                                                          
function chemDef(key){return CHEM_MAP[key]||CHEM[0];}
function yieldOf(H){var c=chemDef(H&&H.chem);return Math.min(1,c.yieldBase+YIELD_STEP*clamp(H&&H.yieldLv|0,0,3));}
function chemUnlocked(s,bt,H,key){
 if(key!=='assb')return true;
 if((H&&H.tier|0)>=1)return true;                           
 try{var au=autoOf(s);if(au&&((au.centers&&au.centers.battery)>=3||au.solidState))return true;}catch(e){}
 return false;
}
                                                     
function commodityDev(s,chem){
 var C=sim.cmdtyB126;
 var w=(chem&&chem.w)||{},sum=0,wsum=0,parts=[];
 COMM_IDS.forEach(function(id){
  var wt=+w[id]||0;if(!(wt>0))return;
  var e=null,px=0,base=0;
  try{if(C&&C.byId)e=C.byId(id);if(C&&C.pxOf&&e)px=+C.pxOf(s,e)||0;}catch(eP){}
  if(!e||!(px>0))return;
  base=+e.px||px;
  var chg=base>0?(px/base-1):0;
  sum+=wt*chg;wsum+=wt;
  parts.push({id:id,name:e.name||id,px:r2(px),base:base,chg:r2(chg*1000)/10,wt:wt});
 });
 var dev=wsum>0?sum/wsum:0;dev=clamp(dev,-COMM_CAP,COMM_CAP);
 if(!parts.length)dev=0;
 return {dev:dev,mult:1+dev,parts:parts,cap:COMM_CAP};
}

                                                                           
function yearsOf(b,H,s){
 var t0=(b&&typeof b.openedClock==='number')?b.openedClock:nz(H&&H.openedAt,0);
 return Math.max(0,((s&&s.clock)||0)-t0)/YEAR;
}
function mixOf(s,b,H){
 var yrs=yearsOf(b,H,s),sum=0,wsum=0,list=[];
 MIX.forEach(function(m){
  var idx=clamp(m.base+m.slope*yrs,0.40,2.00);
  var on=!!(H&&H.mix&&H.mix[m.key]);
  list.push({key:m.key,name:m.name,ico:m.ico,w:m.w,idx:idx,on:on,share:0});
  if(on){sum+=m.w*idx;wsum+=m.w;}
 });
 var factor=wsum>0?sum/wsum:1;
 list.forEach(function(x){if(x.on&&sum>0)x.share=(x.w*x.idx)/sum;});
 var n=list.filter(function(x){return x.on;}).length;
 return {list:list,factor:factor,n:n,wsum:wsum,yrs:yrs};
}
function sdvUnlocked(s,bt,H){
 try{var au=autoOf(s);if(hasOp(s,'auto_rnd'))return true;if(au&&au.centers&&(au.centers.sdv||0)>=1)return true;}catch(e){}
 return false;
}

                                                                                
function otaInfo(s,b,H){
 var au=autoOf(s);
 var sdvOn=!!(H&&H.mix&&H.mix.sdv);
 var ownedRnd=hasOp(s,'auto_rnd');
 var sdvC=nz(au&&au.centers&&au.centers.sdv,0);
 var models=nz(au&&au.models&&au.models.length,0);
 var eligible=sdvOn&&(ownedRnd||sdvC>=2);
 var bonus=0;
 if(eligible&&H&&H.ota)bonus=Math.min(0.10,0.04+Math.min(0.04,0.01*models)+(ownedRnd?0.02:0));
 return {on:!!(H&&H.ota&&eligible),eligible:eligible,sdvOn:sdvOn,ownedRnd:ownedRnd,sdvC:sdvC,models:models,bonus:bonus,cap:0.10};
}

                                                                         
function synergyOf(s,b,bt,H){
 var list=[];var revAdd=0,costDisc=0;
 function add(key,label,ico,on,amt,kind,desc,locked){
  list.push({key:key,label:label,ico:ico,on:!!on,amt:amt,kind:kind,desc:desc,locked:!!locked});
  if(on){if(kind==='rev')revAdd+=amt;else costDisc+=amt;}
 }
 if(bt.id==='battery'){
  var ownChem=hasOp(s,'fac_chem');
  add('fac_chem','석유화학 소재 직납','🧪',ownChem,0.06,'cost','양극재·전해액·분리막(석화) 직납 — 원가 −6%','');
  var ownAuto=hasOp(s,'automaker');
  add('automaker','완성차 내재화 물량','🚗',ownAuto,0.04,'rev','자체 완성차 라인 배터리 탑재 — 매출 +4%','');
  CONTRACTS.forEach(function(cd){
   var owned=false;for(var i=0;i<cd.need.length;i++){if(hasOp(s,cd.need[i])){owned=true;break;}}
   var toggled=!!(H.contracts&&H.contracts[cd.key]);
   var on=owned&&toggled;
   add('con_'+cd.key,cd.name,cd.ico,on,cd.rev,'rev',(on?cd.desc:(owned?('체결 가능 — '+cd.desc):('🔒 상대 사업체 보유 필요 ('+cd.need.join(' / ')+')'))),!owned);
  });
  var rc=Math.min(SYN_REV_CAP,revAdd),dc=Math.min(SYN_COST_CAP_BAT,costDisc);
  return {revAdd:revAdd,revCapped:rc,costDisc:costDisc,discCapped:dc,list:list,revCap:SYN_REV_CAP,costCap:SYN_COST_CAP_BAT};
 }
 var facAuto=hasOp(s,'fac_auto'),bat=hasOp(s,'battery'),stl=hasOp(s,'steel'),rnd=hasOp(s,'auto_rnd'),spec=hasOp(s,'specialty_auto'),semi=hasOp(s,'fac_semi');
 add('fac_auto','자동차 부품 공장 (부품 내재화)','🔩',facAuto,0.08,'cost','자체 부품 조달 — 부품 원가 −8%','');
 add('battery','2차전지 배터리 (배터리 내재화)','🔋',bat,0.05,'cost','자체 배터리 조달 — 원가 −5%','');
 add('steel','철강 회사 (강판 내재화)','🏭',stl,0.02,'cost','자체 강판 조달 — 원가 −2%','');
 add('auto_rnd','자동차 R&D 연구소 (기술·브랜드)','🧪',rnd,0.05,'rev','5대 R&D 센터·브랜드 시너지 — 매출 +5% · OTA 구독 가속','');
 add('specialty_auto','상용·특장차 공장','🚒',spec,0.03,'rev','전기버스·소방·전술차량 라인업 — 매출 +3%','');
 add('fac_semi','차량용 반도체 공장','💾',semi,0.02,'rev','차량용 반도체 수직계열화 — 매출 +2%','');
 var rc2=Math.min(SYN_REV_CAP,revAdd),dc2=Math.min(SYN_COST_CAP,costDisc);
 return {revAdd:revAdd,revCapped:rc2,costDisc:costDisc,discCapped:dc2,list:list,revCap:SYN_REV_CAP,costCap:SYN_COST_CAP};
}

                                                                       
function costRatesOf(s,b,bt,H,chem,yld,cm,syn,tt){
 if(bt.id==='battery'){
  var raw=RAW_BASE*chem.rawMult*cm.mult/yld;
  var opex=tt.opex;
  var total=raw*(1-syn.discCapped)+opex;
  return {raw:raw,opex:opex,disc:syn.discCapped,total:total,part:0};
 }
 var parts=PART_BASE*(1-syn.discCapped);
 var opex2=tt.opex;
 return {raw:0,part:parts,opex:opex2,disc:syn.discCapped,total:parts+opex2};
}

                                                                        
function riskOf(s,b,bt,H,chem,yld){
 if(bt.id==='battery'){
  var pRecall=clamp(chem.recall*(1+(1-yld)*12)*(H.tier>=2?0.9:1),0.0002,0.5);
  return {pRecall:pRecall,pStrike:0};
 }
 var au=autoOf(s);
 var heat=clamp(nz(au.defectHeat,0),0,100);
 var pRecall2=clamp(0.0015+heat/100*0.012+(au.hiddenDefect?0.03:0)+(au.dieselGate?0.05:0),0.0005,0.5);
 var sb=0.010;
 if(au.automation)sb*=0.35;
 if(au.humanoid)sb*=0.3;
 return {pRecall:pRecall2,pStrike:clamp(sb,0.0005,0.3),defectHeat:heat,automation:!!au.automation,humanoid:!!au.humanoid};
}

                                                                     
function macroFactors(s,b,bt){
 var e=X(s),pw=e.power||{},gs=e.gas||{};
 var tariff=clamp(1-((pw.tariff&&nz(pw.tariff.industry,1))-1),0.86,1.12);
 var reOk=false;try{reOk=!!(pw.re100||(sim.x5Renewable&&sim.x5Renewable(s)));}catch(eRE){}
 var powerF=1;if(!reOk)powerF*=0.9;if(gs.ncc)powerF*=1.08;
 var reg=null;try{reg=(INT.W&&INT.W.REGIONS)?INT.W.REGIONS[b.regionId]:null;}catch(eReg){}
 var overseas=!!(reg&&reg.countryId!=='kr');
 var overseasF=1;
 if(overseas){try{overseasF=sim.x3OverseasMult?sim.x3OverseasMult(s):1;}catch(eOS){}
   if((e.oil&&e.oil.cartel)||(e.train&&(e.train.allied||[]).length))overseasF*=1.03;}
 var total=tariff*powerF*overseasF;
 return {tariff:tariff,powerF:powerF,overseasF:overseasF,overseas:overseas,reOk:reOk,ncc:!!gs.ncc,total:total};
}

                                                                       
function preview(s,b,bt){
 bt=bt||btOf(b);if(!isAB(bt))return null;
 var H=ensure(s,b,bt);if(!H)return null;
 var t=TPL[bt.id],ti=clamp(H.tier|0,0,2),tt=t.tiers[ti];
 var sum=null;try{sum=sim.bizOpsSummary(s,b,bt);}catch(eSum){}
 var tierRev=tierRevMultOf(bt,b.tier==null?1:b.tier);
 var opsMult=(sum&&nz(sum.revMult,1))||1;
 if(tierRev>0)opsMult=opsMult/tierRev;
 var base=sim.bizBaseRev(s,bt)*opsMult;
 var mf=macroFactors(s,b,bt);
 var chem=chemDef(H.chem),yld=yieldOf(H),cm=commodityDev(s,chem);
 var syn=synergyOf(s,b,bt,H);
 var cr=costRatesOf(s,b,bt,H,chem,yld,cm,syn,tt);
 var mix=null,ota=null,revMult=tt.capMult,risk=null;
 if(bt.id==='automaker'){
  mix=mixOf(s,b,H);ota=otaInfo(s,b,H);
  revMult=tt.capMult*mix.factor*(1+syn.revCapped)*(1+ota.bonus);
  risk=riskOf(s,b,bt,H,chem,yld);
 }else{
  revMult=tt.capMult*chem.revMult*(1+syn.revCapped);
  risk=riskOf(s,b,bt,H,chem,yld);
 }
 var rev=Math.round(base*revMult*mf.total);
 return {id:bt.id,tier:ti,tt:tt,tiers:t.tiers,chem:chem,chemKey:chem.key,yld:yld,yieldLv:clamp(H.yieldLv|0,0,3),
  cm:cm,syn:syn,cr:cr,mix:mix,ota:ota,risk:risk,mf:mf,tierRev:tierRev,opsMult:opsMult,
  base:base,revMult:revMult,rev:rev};
}

                                                                         
function rollEvents(s,b,bt,H,pv){
 var out={revMul:1,lossRate:0,kind:null};
 var r=Math.random();
 if(bt.id==='battery'){
  if(r<pv.risk.pRecall){
   out.kind='recall';out.revMul*=0.88;out.lossRate+=0.12;
   H.cum.recalls=(H.cum.recalls||0)+1;
   feed(s,'🔥 '+b.name+' 배터리 열폭주 리콜 — '+pv.chem.name+' 화학계 · 가동 차질·교체 비용 (수율 '+Math.round(pv.yld*1000)/10+'% · 월 매출 −12% · 손실 12%)','bad');
  }
  return out;
 }
 if(r<pv.risk.pStrike){
  out.kind='strike';out.revMul*=0.65;
  H.cum.strikes=(H.cum.strikes||0)+1;
  feed(s,'✊ '+b.name+' 노조 파업 — 생산 차질 (월 매출 −35%'+(pv.risk.automation||pv.risk.humanoid?' · 자동화·로봇 라인 부분 가동':'')+')','warn');
 }else if(r<pv.risk.pStrike+pv.risk.pRecall){
  out.kind='recall';out.revMul*=0.85;out.lossRate+=0.15;
  H.cum.recalls=(H.cum.recalls||0)+1;
  feed(s,'🛠️ '+b.name+' 리콜 — 결함 차량 회수·무상수리 (월 매출 −15% · 손실 15%'+(pv.risk.defectHeat>0?' · 결함 은폐 heat '+Math.round(pv.risk.defectHeat)+'':'')+')','bad');
 }
 return out;
}
function monthRev(s,b,bt,ops,sum){
 if(!isAB(bt))return null;
 var H=ensure(s,b,bt);if(!H)return null;
 var pv=preview(s,b,bt);if(!pv)return null;
 var mkey=monthKey(s);
 var ev=rollEvents(s,b,bt,H,pv);
 var variance=(sum&&typeof sum.variance==='number')?sum.variance:0.10;
 if(bt.id==='battery'){
  if(H.contracts.ess&&pv.syn&&pv.syn.list.some(function(x){return x.key==='con_ess'&&x.on;}))variance*=0.6;
  if(H.contracts.oem&&pv.syn&&pv.syn.list.some(function(x){return x.key==='con_oem'&&x.on;}))variance*=0.6;
 }
 var noise=1+(Math.random()-0.5)*2*variance;
 var rev=Math.max(0,Math.round(pv.rev*ev.revMul*noise));
 H._lossRate=ev.lossRate;
 H.cum.rev=(H.cum.rev||0)+rev;
 if(pv.ota&&pv.ota.on)H.cum.ota=(H.cum.ota||0)+1;
 H.hist.push({at:s.clock,key:mkey,rev:rev,chem:pv.chem.key,tier:pv.tier,evt:ev.kind||''});
 if(H.hist.length>12)H.hist.shift();
 H.lastSettleAt=s.clock;H.lastMonthKey=mkey;
 return rev;
}
                                                                    
function addCost(s,b,bt,rev){
 if(!isAB(bt))return 0;
 var H=ensure(s,b,bt);if(!H)return 0;
 var pv=preview(s,b,bt);if(!pv)return 0;
 var cm={};try{cm=sim.bizCostModelOf(bt)||{};}catch(eCM){}
 var macro=1,farm=1,rawHook=1;
 try{if(sim.macroCostMult)macro=nz(sim.macroCostMult(s),1);}catch(eMC){}
 try{if(sim.farmSupplyCogsMult)farm=nz(sim.farmSupplyCogsMult(s,b,bt),1);}catch(eFS){}
 try{if(sim.cmdtyB126RawMult)rawHook=nz(sim.cmdtyB126RawMult(s,b,bt),1);}catch(eRH){}
 var kind='';try{kind=sim.bizKind?sim.bizKind(bt.id):'';}catch(eBK){}
 var rawLegacy=(kind==='factory')?Math.round(rev*(cm.raw==null?0.18:cm.raw)*macro*rawHook):0;                                      
 var cogsLegacy=Math.round(rev*(cm.cogs||0)*macro*farm);                                                                         
 var target=Math.round(rev*pv.cr.total*macro)+Math.round(rev*nz(H._lossRate,0));
 H._lossRate=0;
 return target-rawLegacy-cogsLegacy;
}
                                                                    
function bizMult(s,b,bt){return 1;}

                                                                               
function pay(s,p,cost,label,detail,items){
 p.cash-=cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
 led(s,label,-cost,items||[{k:'사업',t:detail||label,a:-cost}]);
}
function upgradeTier(s,uid){
 var r=ABof(s,uid);if(!r)return fail('완성차·2차전지 사업체가 아닙니다');
 var b=r.b,bt=r.bt,H=r.H,p=s.player;
 var ti=clamp(H.tier|0,0,2);
 if(ti>=2)return fail('이미 최고 단계('+TPL[bt.id].tiers[2].label+')입니다');
 var nt=TPL[bt.id].tiers[ti+1];
 var cost=priceOf(s,nt.upCost);
 if(p.cash<cost)return fail('증설 자금 부족 (필요 '+fmtW(cost)+')');
 pay(s,p,cost,'['+TPL[bt.id].short+'] '+nt.label+' 증설 — '+b.name,nt.label+' 증설 — '+b.name,[{k:'사업',t:nt.label+' 증설 — '+b.name+' ('+nt.desc+')',a:-cost}]);
 b.tierInvest=Math.round(Math.max(0,+b.tierInvest||0)+cost);                                                                           
 if(b.registry){try{var _cap=Math.round(cost*0.5);b.registry.capital=Math.round(+b.registry.capital||0)+_cap;if(Array.isArray(b.registry.history)){var _dd=dtOf(s.clock);b.registry.history.unshift({at:s.clock,date:_dd.y+'.'+(_dd.m<10?'0':'')+_dd.m+'.'+(_dd.d<10?'0':'')+_dd.d,item:'사업 확장·증설 등기 — '+nt.label+' '+nt.name+' (자본금 +'+fmtW(_cap)+')'});if(b.registry.history.length>30)b.registry.history.length=30;}}catch(eReg){}}
 H.tier=ti+1;
 feed(s,'🏗️ '+b.name+' → '+nt.label+' 증설 완료 — '+nt.desc+' (매출 배율 ×'+nt.capMult+' · 누적 투자 '+fmtW(Math.max(0,+b.tierInvest||0))+')','good');
 return ok({tier:H.tier,cost:cost});
}
function setChem(s,uid,key){
 var r=ABof(s,uid);if(!r)return fail('완성차·2차전지 사업체가 아닙니다');
 if(r.bt.id!=='battery')return fail('2차전지 배터리 사업체 전용입니다');
 var cd=CHEM_MAP[key];if(!cd)return fail('화학계 종류 오류');
 var H=r.H,p=s.player;
 if(H.chem===key)return fail('이미 '+cd.name+' 생산 중입니다');
 if(!chemUnlocked(s,r.bt,H,key))return fail('전고체(ASSB)는 R&D 배터리·전고체 센터 3단 또는 2단 이상 증설 후 해금됩니다');
 var cost=priceOf(s,CHEM_SWITCH_COST);
 if(p.cash<cost)return fail('화학계 전환 자금 부족 (필요 '+fmtW(cost)+')');
 var prev=H.chem;
 pay(s,p,cost,'['+TPL.battery.short+'] 화학계 전환 '+prev+'→'+key+' — '+r.b.name,'화학계 전환('+cd.name+') 라인 리툴링 — '+r.b.name);
 H.chem=key;
 feed(s,'🔋 '+r.b.name+' 화학계 전환 — '+cd.name+' ('+cd.desc+') · 단가 ×'+cd.revMult+' · 전환비 '+fmtW(cost),'good');
 return ok({chem:H.chem,cost:cost});
}
function yieldUp(s,uid){
 var r=ABof(s,uid);if(!r)return fail('완성차·2차전지 사업체가 아닙니다');
 if(r.bt.id!=='battery')return fail('2차전지 배터리 사업체 전용입니다');
 var H=r.H,p=s.player;
 if((H.yieldLv|0)>=3)return fail('수율 투자 최고 단계(3단)입니다');
 var cost=priceOf(s,YIELD_COST[H.yieldLv|0]);
 if(p.cash<cost)return fail('수율 투자 자금 부족 (필요 '+fmtW(cost)+')');
 pay(s,p,cost,'['+TPL.battery.short+'] 수율 투자 '+(H.yieldLv+1)+'단 — '+r.b.name,'수율 투자 '+(H.yieldLv+1)+'단 — '+r.b.name+' (검사·공정 개선)');
 H.yieldLv=(H.yieldLv|0)+1;
 feed(s,'🧪 '+r.b.name+' 수율 투자 '+(H.yieldLv)+'단 — 수율 '+Math.round(yieldOf(H)*1000)/10+'% · 열폭주 리콜 확률↓ ('+fmtW(cost)+')','good');
 return ok({yieldLv:H.yieldLv,yld:yieldOf(H),cost:cost});
}
function toggleContract(s,uid,key){
 var r=ABof(s,uid);if(!r)return fail('완성차·2차전지 사업체가 아닙니다');
 if(r.bt.id!=='battery')return fail('2차전지 배터리 사업체 전용입니다');
 var cd=CONTRACT_MAP[key];if(!cd)return fail('계약 종류 오류');
 var owned=false;for(var i=0;i<cd.need.length;i++){if(hasOp(s,cd.need[i])){owned=true;break;}}
 if(!owned)return fail('상대 사업체 보유 필요 — '+cd.name);
 var H=r.H;H.contracts[key]=!H.contracts[key];
 feed(s,(H.contracts[key]?'🤝 ':'🤝 해지 — ')+cd.name+(H.contracts[key]?' 체결 · ':' · ')+cd.desc,'info');
 return ok({key:key,on:H.contracts[key]});
}
function toggleMix(s,uid,key){
 var r=ABof(s,uid);if(!r)return fail('완성차·2차전지 사업체가 아닙니다');
 if(r.bt.id!=='automaker')return fail('완성차 메이커 전용입니다');
 var m=MIX_MAP[key];if(!m)return fail('파워트레인 종류 오류');
 var H=r.H;
 if(H.mix[key]){
  var n=0;MIX.forEach(function(x){if(H.mix[x.key])n++;});
  if(n<=1)return fail('최소 1개 파워트레인은 유지해야 합니다');
  H.mix[key]=false;
 }else{
  if(m.sdvLock&&!sdvUnlocked(s,r.bt,H))return fail('SDV 해금 필요 — 자동차 R&D 연구소 보유 또는 자율주행·SDV 센터 1단 이상');
  H.mix[key]=true;
 }
 feed(s,'🚗 '+r.b.name+' 파워트레인 '+m.name+' '+(H.mix[key]?'가동':'중단'),'info');
 return ok({key:key,on:H.mix[key]});
}
function toggleOta(s,uid){
 var r=ABof(s,uid);if(!r)return fail('완성차·2차전지 사업체가 아닙니다');
 if(r.bt.id!=='automaker')return fail('완성차 메이커 전용입니다');
 var H=r.H;
 if(!H.mix.sdv)return fail('SDV(소프트웨어 정의 차량) 파워트레인을 먼저 켜세요');
 if(!sdvUnlocked(s,r.bt,H))return fail('SDV OTA 구독은 자동차 R&D 연구소 또는 자율주행·SDV 센터 1단 이상에서 운영할 수 있습니다');
 H.ota=!H.ota;
 feed(s,'🖥️ '+r.b.name+' SDV OTA 유료 구독 '+(H.ota?'활성화 — 매출 가산(구독 축)':'해제'),'info');
 return ok({ota:H.ota});
}

                                                                                
function summary(s,b,bt){
 bt=bt||btOf(b);if(!isAB(bt))return null;
 var H=ensure(s,b,bt);if(!H)return null;
 var pv=preview(s,b,bt);if(!pv)return null;
 return {id:bt.id,ico:TPL[bt.id].ico,title:TPL[bt.id].title,short:TPL[bt.id].short,
  tier:pv.tier,tt:pv.tt,tiers:pv.tiers,chem:pv.chem,chemKey:pv.chemKey,yld:pv.yld,yieldLv:pv.yieldLv,cm:pv.cm,cr:pv.cr,
  syn:pv.syn,mix:pv.mix,ota:pv.ota,risk:pv.risk,mf:pv.mf,revMult:pv.revMult,base:pv.base,rev:pv.rev,
  contracts:H.contracts,tierInvest:Math.round(Math.max(0,+b.tierInvest||0)),hist:H.hist||[],cum:H.cum||{},
  sdvUnlocked:sdvUnlocked(s,bt,H),assbUnlocked:chemUnlocked(s,bt,H,'assb'),
  tierUpCostNext:(pv.tier<2?priceOf(s,pv.tiers[pv.tier+1].upCost):0),
  nextTier:(pv.tier<2?pv.tiers[pv.tier+1]:null),
  yieldCostNext:(bt.id==='battery'&&pv.yieldLv<3?priceOf(s,YIELD_COST[pv.yieldLv]):0),
  chemSwitchCost:priceOf(s,CHEM_SWITCH_COST)};
}
function tierUpCost(s,b){var r=ABof(s,b.uid);if(!r||r.H.tier>=2)return 0;return priceOf(s,TPL[r.bt.id].tiers[r.H.tier+1].upCost);}
function yieldCostOf(s,b){var r=ABof(s,b.uid);if(!r||r.bt.id!=='battery'||r.H.yieldLv>=3)return 0;return priceOf(s,YIELD_COST[r.H.yieldLv|0]);}

                                                                               
var API={
 v:VERSION,TPL:TPL,CHEM:CHEM,MIX:MIX,CONTRACTS:CONTRACTS,
 RAW_BASE:RAW_BASE,PART_BASE:PART_BASE,COMM_CAP:COMM_CAP,YIELD_STEP:YIELD_STEP,YIELD_COST:YIELD_COST,SWITCH_COST:CHEM_SWITCH_COST,
 SYN_REV_CAP:SYN_REV_CAP,SYN_COST_CAP:SYN_COST_CAP,SYN_COST_CAP_BAT:SYN_COST_CAP_BAT,
 isAB:isAB,ensure:ensure,preview:preview,summary:summary,chemDef:chemDef,yieldOf:yieldOf,chemUnlocked:chemUnlocked,
 commodityDev:commodityDev,mixOf:mixOf,otaInfo:otaInfo,synergyOf:synergyOf,costRatesOf:costRatesOf,riskOf:riskOf,macroFactors:macroFactors,
 monthRev:monthRev,addCost:addCost,bizMult:bizMult,tierRevMultOf:tierRevMultOf,
 tierUpCost:function(uid){var b=bizOf(sim.state,uid);return b?tierUpCost(sim.state,b):0;},
 yieldCost:function(uid){var b=bizOf(sim.state,uid);return b?yieldCostOf(sim.state,b):0;},
 upgradeTier:function(uid){return upgradeTier(sim.state,uid);},
 setChem:function(uid,key){return setChem(sim.state,uid,key);},
 yieldUp:function(uid){return yieldUp(sim.state,uid);},
 toggleContract:function(uid,key){return toggleContract(sim.state,uid,key);},
 toggleMix:function(uid,key){return toggleMix(sim.state,uid,key);},
 toggleOta:function(uid){return toggleOta(sim.state,uid);}
};
sim.autobattB201=API;root.RW_AUTOBATT_B201=API;
                                                                        
try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('autobattB201',62,function(s,d){
  var p=s&&s.player;if(!p||!Array.isArray(p.businesses))return;var l=L();
  for(var i=0;i<p.businesses.length;i++){var b=p.businesses[i];if(!b)continue;var bt=l.BIZ_MAP&&l.BIZ_MAP[b.typeId];if(isAB(bt))ensure(s,b,bt);}
});}catch(eReg){}
})(typeof window!=='undefined'?window:globalThis);
                                     
