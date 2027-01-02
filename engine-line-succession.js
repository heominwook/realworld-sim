/* [B278] 👑 자리 승계 — 상위 심복이 승진·파면·퇴사·라인 이탈로 비운 자리를 같은 라인 하위 심복에게 물려주기
 * 사용자 지시: "밑에 2차 심복, 3차 심복 이런 애들이 위에까지 올라오면 그 자리로 물려줄 수 있게 해줘. 어떤 자리든.
 *   사원이 대리로, 대리가 과장으로 올라갈 때 그 사원한테 대리 자리 물려주고, 과장이 부장으로 올라갈 때 대리한테 과장 자리 물려주고.
 *   모든 기업에 적용해. 모든 심복한테."
 *  - 독립 모듈(engine-line-succession.js, 76/80 슬롯) — engine-line-career.js · engine-proxy-pol.js 변경은 훅 최소(1줄씩)만.
 *  - [B277 통합] 실기업·기관 단위 자리: corp(대기업·금융)은 실제 기업(corpId·corpName·분야 cat), pubcorp(공기업·공단)은 실제 기관(jobId) 단위로
 *      자리를 기록·표기하고, 최고직급(Lv.max) 1인 자리 차단은 engine-line-career 의 실제 기업 단위 함수(topSeatHolders · 본체 재직 포함)를 그대로 존중한다.
 *      🚪 퇴사(lineCareerResign · B277)도 빈 자리로 기록한다(reason:'resigned').
 *  - 빈 자리(공석): 노드가 승진(Lv.k→k+1) · 파면 · 퇴사 · 라인 이탈(숙청·꼬리 자르기·몰락) 하면 직전 자리
 *      {track, entityId(실제 기업·기관), entityName, cat, kind, jobId, level:k, rankName, vacatedByUid, vacatedByName, vacatedAt, reason, rootUid}
 *    를 pp.vacantSeats[] 에 최신순 최대 20건 보관 (유효기간 90일 · 중복/유령 정리).
 *  - 후보: 전임 노드의 직속/하위 서브트리 우선 → 없으면 같은 1차 계통(같은 1차 심복 가지)의 하위 심복(1~5차 전부).
 *      · 미취업 노드는 어느 자리든 후보 · 재직자는 같은 트랙 + 현재 Lv < 빈 자리 Lv 인 경우만(강등·동급·타트랙 금지)
 *      · Lv.5+ 최고직급 자리는 1인만 — B277 실제 기업·기관 단위 최고직급 재직자(본체 포함)가 있으면 승계 불가
 *  - 승계: [👑 자리 물려주기] 수동(노드 상세 칩 + #px219-card 빈 자리 섹션) · 자동 자리 승계 ON/OFF(기본 ON: pp.auto!==false && pp.autoSucc!==false)
 *      · 승계 기록 node.career.inheritedFrom → '👑 승계(전임 ○○○)' 배지
 *      · 전 기업·전 트랙(외교·법조·공기업·대기업) 동일 동작 — track/실제 entityId 범용
 *  - 돈 복사 0: 승계 자체로 p.cash · p.lifetime · 원장 변동 없음(상납은 승계 후 새 (track, entity, level) 기준으로 B274 가 계산).
 */
(function(root){'use strict';
var VERSION='b278-1.0.0';
var DAY_MIN=1440;
var TTL_DAYS=90;          /* 빈 자리 유효기간 */
var MAX_SEATS=20;         /* 최근 20건 보관 */
var TOP_SEAT_LEVEL=5;     /* Lv.5+ 최고직급 1인 자리 */
var MAX_CAND_BTN=4;       /* 빈 자리 섹션에 바로 표시할 후보 버튼 수 */

/* ─────────────────────────── 공용 헬퍼 (기존 모듈과 동일 규약) ─────────────────────────── */
function SIM(){return root.RW_SIM||null;}
function LC(){return root.RW_LINE_CAREER||null;}
function STATE(){var sim=SIM();return (sim&&sim.state)||null;}
function INT(){var sim=SIM();return (sim&&sim._int)||{};}
function TRACKS(){var lc=LC();return (lc&&lc.TRACKS)||{};}
function clamp(v,a,b){v=+v||0;return Math.max(a,Math.min(b,v));}
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ok(x){var o={ok:true};if(x){for(var k in x)if(Object.prototype.hasOwnProperty.call(x,k))o[k]=x[k];}return o;}
function fail(msg){return {ok:false,msg:msg};}
function pushFeed(s,t,k){var i=INT();try{if(i.pushFeed)i.pushFeed(s,t,k);else if(SIM().pushFeed)SIM().pushFeed(s,t,k);}catch(e){}}
/* [B305] 렌더 1회 범위 메모 헬퍼 */
function _pmGet(){try{return root.__RW_PANEL_MEMO__||null;}catch(e){return null;}}
function _koCmpB305(a,b){try{if(typeof Intl!=='undefined'&&Intl.Collator){if(!_koCmpB305._c)_koCmpB305._c=new Intl.Collator('ko');return _koCmpB305._c.compare(String(a),String(b));}}catch(e){}return String(a)<String(b)?-1:(String(a)>String(b)?1:0);}


/* ─────────────────────────── 상태 (구세이브 호환) ─────────────────────────── */
function ensureSucc(pp){
 if(!pp||typeof pp!=='object')return null;
 if(!Array.isArray(pp.vacantSeats))pp.vacantSeats=[];
 if(!pp.lcSucc||typeof pp.lcSucc!=='object')pp.lcSucc={seq:0,stats:{vacancies:0,filled:0,auto:0,manual:0,blockedTop:0,blockedDemote:0,expired:0}};
 var c=pp.lcSucc;
 if(typeof c.seq!=='number'||!isFinite(c.seq))c.seq=0;
 if(!c.stats||typeof c.stats!=='object')c.stats={};
 var ks=['vacancies','filled','auto','manual','blockedTop','blockedDemote','expired'];
 for(var i=0;i<ks.length;i++)if(typeof c.stats[ks[i]]!=='number'||!isFinite(c.stats[ks[i]]))c.stats[ks[i]]=0;
 try{migrateSeatsB309(null,pp);}catch(eMs0){} /* [B309] 빈 자리도 새 직급 사다리로 자동 마이그레이션(멱등) */
 return c;
}
function ensure(s){
 var pp=(s&&s.proxyPol)||null;
 if(pp)ensureSucc(pp);
 return pp;
}
/* 자동 자리 승계: 기본 ON — B275 자동 운영(pp.auto) OFF 또는 자체 토글(pp.autoSucc) OFF 면 정지 */
function autoEnabled(pp){
 if(!pp)return false;
 if(pp.auto===false)return false;
 if(pp.autoSucc===false)return false;
 return true;
}

/* ─────────────────────────── 트랙·기업·직위 라벨 ([B277] 실제 기업·기관 단위) ─────────────────────────── */
function trackOf(id){var ts=TRACKS();return ts[id]||null;}
function entityOfTrack(t,id){var es=t&&t.entities;if(!es||!id)return null;for(var i=0;i<es.length;i++)if(es[i].id===id)return es[i];return null;}
function rankNameAt(trackId,level,entityId){var t=trackOf(trackId);if(!t)return '';/* [B302] corp 트랙은 업종별 직함(대표이사/CEO · 행장/대표 · 부행장/대표) */try{var lc=LC();if(lc&&lc.rankNameFor)return lc.rankNameFor(trackId,entityId==null?null:entityId,level)||'';}catch(e){}return t.steps[clamp(level,1,t.maxLevel)-1]||'';}
function entityRefOfCareer(c){
 try{var lc=LC();if(lc&&lc.entityRef&&c)return lc.entityRef(c)||null;}catch(e){}
 return null;
}
function entityNameOf(seat){
 var t=trackOf(seat&&seat.track);if(!t)return '';
 if(!t.entities)return seat.entityName||t.org||t.name;
 if(seat.entityName)return seat.entityName;
 var ref=null;try{var lc=LC();if(lc&&lc.entityRefById&&seat.entityId)ref=lc.entityRefById(t.id,seat.entityId)||null;}catch(e){}
 if(ref&&ref.name)return ref.name;
 var e=entityOfTrack(t,seat.entityId);return e?(e.name||seat.entityId):(seat.entityId||t.org||t.name);
}
function seatLabel(seat){
 var t=trackOf(seat&&seat.track);if(!t)return '';
 var rk=seat.rankName||rankNameAt(seat.track,seat.level,seat.entityId);
 /* [B302] corp — 기업 id 가 있으면 저장된 구 직함(부행장/CEO)보다 업종별 직함을 우선 · [B309] 보직(post) 있으면 '직급 · 보직' */
 if(t.id==='corp'&&seat.entityId){rk=rankNameAt(seat.track,seat.level,seat.entityId)||rk;}
 var pst=(seat&&seat.post)?(' · '+seat.post):'';
 if(t.id==='diplo')return t.icon+' 외교부 '+rk+' Lv.'+seat.level;
 if(t.id==='legal')return t.icon+' '+rk+' Lv.'+seat.level;
 return t.icon+' '+entityNameOf(seat)+' '+rk+pst+' Lv.'+seat.level;
}
function careerLabelOf(node){
 try{var lc=LC();if(lc&&lc.careerLabel&&node&&node.career)return lc.careerLabel(node.career)||'';}catch(e){}
 return '';
}
function seatReasonLabel(r){
 return r==='promotion'?'승진':(r==='fired'?'파면':(r==='resigned'?'퇴사':(r==='removed'?'라인 이탈':(r==='succession'?'연쇄 승계':'공석'))));
}
/* [B282] 장악률 빈 자리 우선순위 훅 — 🔑 실질 장악 1(우선 노출) · 👑 완전 장악 2(최우선 승계·유효기간 2배·같은 기업 재직자 우선). engine-line-control.js 없으면 0 */
function ctrlTtlDays(s,seat){return TTL_DAYS*(ctrlPrio(s,seat)>=2?2:1);}
/* 자리 식별 키 — B277 실제 기업·기관 단위(외교·법조는 트랙 전체 1자리) */
function seatKeyOfSeat(seat){var t=trackOf(seat&&seat.track);if(!t)return '';return t.entities?(t.id+':'+(seat.entityId||'')):t.id;}
function careerSeatKey(c){
 var t=trackOf(c&&c.track);if(!t)return '';
 if(!t.entities)return t.id;
 var ref=entityRefOfCareer(c);
 var eid=(ref&&ref.id)||c.corpId||c.entity||'';
 return t.id+':'+eid;
}
/* career → 자리 스냅샷 {track, entityId(실제 기업·기관 id), entityName, cat, kind, jobId, level, rankName} */
function seatOfCareer(c){
 if(!c||!c.track)return null;
 var t=trackOf(c.track);if(!t)return null;
 var lvl=Math.floor(+c.level||0);
 var rk='';
 var o={track:t.id,level:c.level,rankName:'',entity:c.entity||null,entityId:null,entityName:null,cat:c.cat||null,kind:c.corpKind||null,jobId:(c.jobId!=null?c.jobId:null)};
 if(t.entities){
  var ref=entityRefOfCareer(c);
  if(ref&&ref.id){o.entityId=ref.id;o.entityName=ref.name||null;o.cat=ref.cat||o.cat;o.kind=ref.kind||o.kind;if(ref.jobId!=null)o.jobId=ref.jobId;}
  else{o.entityId=c.corpId||c.entity||null;o.entityName=c.corpName||null;}
 }
 rk=(lvl>=1&&lvl<=t.maxLevel)?rankNameAt(t.id,lvl,o.entityId||null):'';
 if(!rk&&lvl>=1&&lvl<=t.maxLevel)rk=t.steps[lvl-1]||'';
 o.rankName=rk;o.post=(c.post||null);
 return o;
}
/* 훅으로 들어온 스냅샷(신·구 형식 모두) 정규화 */
function prevSeat(prev){
 if(!prev||!prev.track)return null;
 var t=trackOf(prev.track);if(!t)return null;
 var lvl=Math.floor(+prev.level||0);if(lvl<1||lvl>t.maxLevel)return null;
 var out={track:t.id,level:lvl,rankName:'',entityId:null,entityName:null,cat:prev.cat||null,kind:prev.kind||null,jobId:(prev.jobId!=null?prev.jobId:null),entity:prev.entity||null};
 if(t.entities){
  var eid=prev.entityId||prev.corpId||prev.entity||null;
  out.entityId=eid;
  var en=prev.entityName||prev.corpName||null;
  if(!en&&eid){var ref=null;try{var lc=LC();if(lc&&lc.entityRefById)ref=lc.entityRefById(t.id,eid)||null;}catch(e){}if(ref&&ref.name)en=ref.name;}
  if(!en&&eid){var e=entityOfTrack(t,eid);en=e?(e.name||eid):eid;}
  out.entityName=en||t.org||t.name;
 }else{out.entityId=null;out.entityName=null;}
 /* [B302] corp 트랙은 저장된 구 직함(부행장/CEO) 대신 업종별 직함을 다시 계산 — [B309] pubcorp 도 새 8단계 직급명으로 재계산 */
 out.rankName=(t.id==='corp'||t.id==='pubcorp')?(rankNameAt(t.id,lvl,out.entityId||null)||prev.rankName||''):(prev.rankName||rankNameAt(t.id,lvl,out.entityId||null)||'');
 out.post=prev.post||null;
 return out;
}
/* 승계 실행 시 career 에 빈 자리의 실제 기업·기관을 반영 ([B277] corp=분야 cat+실제 기업 corpId / pubcorp=실제 기관 jobId) */
function applySeatToCareer(c,node,seat,now){
 var t=trackOf(seat&&seat.track);if(!t||!c)return;
 c.track=seat.track;c.level=seat.level;c.lastPromotedAt=now;
 c.v309=309;c.post=''; /* [B309] 승계자 — 새 직급 사다리 기준으로 보직 재배정 */
 if(node&&node.uid&&!c.uid)c.uid=node.uid;
 if(!t.entities){c.entity=null;return;}
 if(t.id==='corp'){
  c.entity=seat.cat||null;c.cat=seat.cat||null;
  c.corpId=seat.entityId||null;c.corpName=seat.entityName||null;c.corpKind=seat.kind||'company';
  c.jobId=null;c.ev=276;
 }else if(t.id==='pubcorp'){
  c.entity=seat.entityId||null;c.cat=null;
  c.corpId=seat.entityId||null;c.corpName=seat.entityName||null;c.corpKind=seat.kind||'org';
  c.jobId=(seat.jobId!=null?seat.jobId:null);c.ev=276;
 }else{
  c.entity=seat.entityId||null;
 }
}

/* ─────────────────────────── 라인 구조 헬퍼 ─────────────────────────── */
function collectSubtree0(pp,uid){
 var out=[];
 (function walk(u){var n=pp.nodes[u];if(!n)return;out.push(u);var ch=(n.children||[]).slice();for(var i=0;i<ch.length;i++)walk(ch[i]);})(uid);
 return out;
}
/* [B305] 렌더 1회 메모 — 승계 후보/차단사유가 같은 부분트리를 수백 번 다시 걷지 않는다 */
function collectSubtree(pp,uid){var m=_pmGet();if(m&&uid){var k='ls.sub|'+uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=collectSubtree0(pp,uid);}return collectSubtree0(pp,uid);}
function rootUidOf(pp,node){
 var cur=node,g=0;
 while(cur&&cur.parentUid&&pp.nodes&&pp.nodes[cur.parentUid]&&g++<10)cur=pp.nodes[cur.parentUid];
 return cur?cur.uid:((node&&node.uid)||null);
}
function depthOf(node){return (node&&node.depth)||1;}
function findSeat(pp,seatId){
 if(!pp||!Array.isArray(pp.vacantSeats)||!seatId)return null;
 for(var i=0;i<pp.vacantSeats.length;i++){var v=pp.vacantSeats[i];if(v&&v.id===seatId)return v;}
 return null;
}

/* [B309] 구세이브 빈 자리(5단계 직급) → 새 직급 사다리(corp 9단계 · pubcorp 8단계) 안전 마이그레이션 */
function migrateSeatsB309(s,pp){
 if(!pp||!Array.isArray(pp.vacantSeats))return 0;
 var lc=null;try{lc=LC();}catch(e){}
 var MC=(lc&&lc.MIG_CORP_B309)||{1:1,2:2,3:3,4:6,5:9};
 var MP=(lc&&lc.MIG_PUB_B309)||{1:1,2:3,3:5,4:6,5:8};
 var n=0;
 for(var i=0;i<pp.vacantSeats.length;i++){
  var v=pp.vacantSeats[i];if(!v||typeof v!=='object')continue;
  if(v.v309===309)continue;
  var lvl=Math.floor(+v.level||0);
  if(v.track==='corp'&&MC[lvl]){v.level=MC[lvl];}
  else if(v.track==='pubcorp'&&MP[lvl]){v.level=MP[lvl];}
  if(v.track==='corp'||v.track==='pubcorp'){var rk=rankNameAt(v.track,v.level,v.entityId||null);if(rk)v.rankName=rk;}
  v.legacyLevelB309=lvl;v.v309=309;n++;
 }
 return n;
}
/* ─────────────────────────── 빈 자리 정리 (유효기간 90일 · 중복/유령 방지 · 최근 20건) ─────────────────────────── */
function prune0(s,pp){
 if(!pp||!Array.isArray(pp.vacantSeats))return;
 try{migrateSeatsB309(s,pp);}catch(eMs){} /* [B309] 구세이브 빈 자리 직급 마이그레이션 */
 var now=(s&&s.clock)||0;var ts=TRACKS();var st=ensureSucc(pp);
 var seen={};var out=[];
 /* [B316] 루프 동안만 메모 스코프 — 빈 자리 20석마다 seatPriority→ratesOf 전수 재계산 방지. 루프 안은 직업·라인 불변(빈 자리 배열만 정리)이라 동일 결과 */
 var _pmP=null;try{_pmP=root.__RW_PANEL_MEMO__||null;}catch(ePmp){}
 var _ownP=false;if(!_pmP){try{root.__RW_PANEL_MEMO__={};}catch(ePmp2){}_ownP=true;}
 try{
 for(var i=0;i<pp.vacantSeats.length;i++){
  var v=pp.vacantSeats[i];if(!v||typeof v!=='object')continue;
  var t=ts[v.track];if(!t)continue;                          /* 알 수 없는 트랙 — 유령 */
  if(!(v.level>=1&&v.level<=t.maxLevel))continue;
  if(typeof v.vacatedAt!=='number'||!isFinite(v.vacatedAt))v.vacatedAt=now;
  if(typeof v.rootUid!=='string'&&v.rootUid)v.rootUid=String(v.rootUid);
  if(v.status!=='filled'&&v.status!=='open')continue;
  if(now-v.vacatedAt>ctrlTtlDays(s,v)*DAY_MIN){               /* 90일 만료 — [B282] 완전 장악 자리는 180일 */
   if(v.status==='open')st.stats.expired++;
   continue;
  }
  var hasRoot=!!(pp.nodes&&pp.nodes[v.rootUid]);
  var hasVac=!!(pp.nodes&&pp.nodes[v.vacatedByUid]);
  if(v.status==='open'){
   if(!hasRoot&&!hasVac)continue;                             /* 유령 — 계통·전임 모두 사라진 빈 자리 */
   var dk='o|'+v.track+'|'+(v.entityId||'')+'|'+v.level+'|'+(v.vacatedByUid||'');
   if(seen[dk])continue;                                      /* 중복 — 같은 전임·같은 자리 */
   seen[dk]=1;
  }else{
   var fk='f|'+v.id;
   if(seen[fk])continue;
   seen[fk]=1;
  }
  out.push(v);
  if(out.length>=MAX_SEATS)break;
 }
 }finally{if(_ownP){try{root.__RW_PANEL_MEMO__=null;}catch(ePmp3){}}}
 pp.vacantSeats=out;
}
/* [B305] 렌더 1회 메모 — 빈 자리 정리·목록·후보·차단사유·장악 우선순위를 노드/섹션마다 반복 계산하지 않는다 */
function prune(s,pp){var m=_pmGet();if(m){if(Object.prototype.hasOwnProperty.call(m,'ls.prune'))return m['ls.prune'];prune0(s,pp);m['ls.prune']=1;return;}prune0(s,pp);}
function ctrlPrio(s,seat){var m=_pmGet();if(m&&seat&&seat.track){var k='ls.prio|'+seat.track+'|'+(seat.entityId||'')+'|'+(seat.cat||'');if(Object.prototype.hasOwnProperty.call(m,k))return m[k];var r=0;try{var RC=root.RW_LINE_CONTROL;if(RC&&RC.seatPriority)r=+RC.seatPriority(s||STATE(),seat)||0;}catch(e){}m[k]=r;return r;}var r0=0;try{var RC0=root.RW_LINE_CONTROL;if(RC0&&RC0.seatPriority)r0=+RC0.seatPriority(s||STATE(),seat)||0;}catch(e){}return r0;}

/* ─────────────────────────── 빈 자리 기록 ─────────────────────────── */
function vacate(s,pp,node,prev,reason,extra){
 if(!pp||!prev)return null;
 var ps=prevSeat(prev);if(!ps)return null;
 var t=trackOf(ps.track);if(!t)return null;
 var lvl=ps.level;
 var now=(s&&s.clock)||0;
 var st=ensureSucc(pp);if(!st)return null;
 prune(s,pp);
 var entId=t.entities?(ps.entityId||null):null;
 var ename=t.entities?(ps.entityName||t.org||t.name):(t.org||t.name);
 var vid=(node&&node.uid)||prev.vacatedByUid||null;
 for(var i=0;i<pp.vacantSeats.length;i++){                     /* 중복 방지 — 같은 전임·같은 자리 open 1건 */
  var v0=pp.vacantSeats[i];
  if(v0&&v0.status==='open'&&v0.track===t.id&&(v0.entityId||null)===entId&&v0.level===lvl&&v0.vacatedByUid===vid)return v0;
 }
 st.seq++;
 var seat={id:'vs'+st.seq,track:t.id,entityId:entId,entityName:ename,cat:(t.entities?(ps.cat||null):null),kind:(t.entities?(ps.kind||null):null),jobId:(t.entities&&ps.jobId!=null?ps.jobId:null),
  level:lvl,rankName:(t.id==='corp'||t.id==='pubcorp'?rankNameAt(t.id,lvl,entId||null):(ps.rankName||rankNameAt(t.id,lvl,entId||null))),post:(ps.post||null),v309:309,
  vacatedByUid:vid,vacatedByName:(node&&node.name)||prev.vacatedByName||'전임',
  vacatedAt:now,reason:reason||'promotion',
  rootUid:node?rootUidOf(pp,node):(prev.rootUid||null),
  fromLevel:ps.level,toLevel:(extra&&extra.toLevel!=null)?extra.toLevel:null,how:(extra&&extra.how)||'',
  status:'open',filledByUid:null,filledByName:null,filledAt:0,fillMode:null};
 pp.vacantSeats.unshift(seat);
 if(pp.vacantSeats.length>MAX_SEATS)pp.vacantSeats.length=MAX_SEATS;
 st.stats.vacancies++;
 return seat;
}

/* ─────────────────────────── 승계 자격·후보 ─────────────────────────── */
/* 최고직급 1인 자리 대상인가 — 트랙 최고직급(기업 Lv.9 대표이사·CEO / 공공기관 Lv.8 사장·기관장 / 검찰 Lv.7 검찰총장 / 외교부 Lv.8 장관, 외교부 1차관 Lv.7 포함) */
function isTopSeatLevel(seat){
 var t=trackOf(seat&&seat.track);if(!t)return false;
 if(t.id==='diplo')return seat.level>=7; /* [B309] 외교부 1차관(7)·장관(8) */
 return seat.level>=t.maxLevel;
}
/* [B277] 최고직급 자리 점유자 — 실제 기업·기관 단위. engine-line-career 의 topSeatHolders(본체 재직 포함)를 그대로 존중하고,
 *  같은 자리에 같은 직급(예: 외교부 Lv.5 1차관) 재직자가 있으면 함께 차단한다. */
function pseudoCareerOfSeat(seat,uid){
 var t=trackOf(seat&&seat.track);if(!t)return null;
 var c={track:seat.track,level:seat.level,entity:t.entities?(seat.cat||seat.entityId||null):null,uid:uid||''};
 if(t.entities){
  c.corpId=seat.entityId||null;c.corpName=seat.entityName||null;c.corpKind=seat.kind||(t.id==='pubcorp'?'org':'company');
  if(seat.cat)c.cat=seat.cat;
  if(seat.jobId!=null)c.jobId=seat.jobId;
  c.ev=276;
 }
 return c;
}
function topSeatHolder(s,pp,seat,excludeUid){
 if(!isTopSeatLevel(seat))return null;
 var lc=LC();
 if(lc&&lc.topSeatHolders){
  try{
   var hs=lc.topSeatHolders(s,pseudoCareerOfSeat(seat,excludeUid),excludeUid)||[];
   for(var i=0;i<hs.length;i++){
    var h=hs[i];if(!h)continue;
    if(h.self)return {uid:'me',name:h.name||((s&&s.player&&s.player.name)||'나'),depth:0,level:h.level||seat.level,self:true};
    if((h.level||0)===seat.level)return h;
   }
  }catch(e){}
 }
 var key=seatKeyOfSeat(seat);
 for(var uid in pp.nodes){
  var n=pp.nodes[uid];if(!n||uid===excludeUid)continue;
  var c=n.career;if(!c||!c.track||c.track!==seat.track)continue;
  if((c.level||0)!==seat.level)continue;
  if(careerSeatKey(c)!==key)continue;
  return n;
 }
 return null;
}
/* 전임의 직속 상위(조상)인가 — 상사가 부하의 빈 자리를 물려받는 것은 강등이므로 제외 */
function isStrictAncestor(pp,ancUid,descUid){
 var cur=pp.nodes[descUid],g=0;
 while(cur&&cur.parentUid&&pp.nodes[cur.parentUid]&&g++<10){if(cur.parentUid===ancUid)return true;cur=pp.nodes[cur.parentUid];}
 return false;
}
/* 후보 자격: -1 후보 아님 / 0 전임 직속·하위 서브트리 우선 / 1 같은 1차 계통 다른 가지 */
function lineTier(pp,seat,node){
 var uid=node&&node.uid;if(!uid||uid===seat.vacatedByUid)return -1;
 if(isStrictAncestor(pp,uid,seat.vacatedByUid))return -1;      /* 상사(조상)는 후보 아님 */
 var vac=pp.nodes[seat.vacatedByUid];
 if(vac){var sub=collectSubtree(pp,vac.uid);if(sub.indexOf(uid)>=0)return 0;}
 var root=pp.nodes[seat.rootUid];
 if(root){var rs=collectSubtree(pp,root.uid);if(rs.indexOf(uid)>=0)return 1;}
 return -1;
}
function eligInfo(pp,seat,node,tier){
 var c=node.career;
 if(c&&c.track&&trackOf(c.track)){
  if(c.track!==seat.track)return null;                        /* 타 트랙 재직자 제외(강등·전보 방지) */
  var lvl=c.level||1;
  if(lvl>=seat.level)return null;                             /* 동급·상위 직급 제외(강등 방지) */
  var ref=entityRefOfCareer(c);
  return {uid:node.uid,name:node.name,depth:node.depth||1,skill:Math.round(+node.skill||0),tier:tier,employed:true,level:lvl,entity:(ref&&ref.id)||c.corpId||c.entity||null,node:node};
 }
 return {uid:node.uid,name:node.name,depth:node.depth||1,skill:Math.round(+node.skill||0),tier:tier,employed:false,level:0,entity:null,node:node};
}
function candidatesFor0(s,pp,seat){
 var out=[];
 if(!pp||!pp.nodes||!seat||seat.status!=='open')return out;
 var now=(s&&s.clock)||0;
 if(now-(seat.vacatedAt||0)>ctrlTtlDays(s,seat)*DAY_MIN)return out; /* [B282] 완전 장악 자리 유효기간 2배 */
 var _cp=ctrlPrio(s,seat);
 var vac=pp.nodes[seat.vacatedByUid];
 var subMap={};if(vac){var sub=collectSubtree(pp,vac.uid);for(var i=0;i<sub.length;i++)if(sub[i]!==seat.vacatedByUid)subMap[sub[i]]=1;}
 var root=pp.nodes[seat.rootUid];
 var rootMap={};if(root){var rs=collectSubtree(pp,root.uid);for(var j=0;j<rs.length;j++)if(rs[j]!==seat.vacatedByUid)rootMap[rs[j]]=1;}
 var ancMap={};if(vac){var ac=vac,ag=0;while(ac&&ac.parentUid&&pp.nodes[ac.parentUid]&&ag++<10){ancMap[ac.parentUid]=1;ac=pp.nodes[ac.parentUid];}} /* 상사(조상) 제외 */
 for(var uid in pp.nodes){
  var n=pp.nodes[uid];if(!n||uid===seat.vacatedByUid)continue;
  var tier=ancMap[uid]?-1:(subMap[uid]?0:(rootMap[uid]?1:-1));
  if(tier<0)continue;
  var info=eligInfo(pp,seat,n,tier);if(!info)continue;
  info.ctrlSame=!!(_cp>=2&&info.employed&&info.entity&&seat.entityId&&String(info.entity)===String(seat.entityId)); /* [B282] 완전 장악 최우선권 — 같은 기관·기업 재직자 우선 */
  out.push(info);
 }
 out.sort(function(a,b){
  return (a.tier-b.tier)||((b.ctrlSame?1:0)-(a.ctrlSame?1:0))||(b.skill-a.skill)||((b.employed?1:0)-(a.employed?1:0))||(b.level-a.level)||((a.depth||0)-(b.depth||0))||_koCmpB305(a.name,b.name);
 });
 return out;
}
function candidatesFor(s,pp,seat){var m=_pmGet();if(m&&seat&&seat.id){var k='ls.cand|'+seat.id;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=candidatesFor0(s,pp,seat);}return candidatesFor0(s,pp,seat);}
function giveBlockReason0(s,pp,seat,node){
 var now=(s&&s.clock)||0;
 if(!seat)return '빈 자리를 찾을 수 없습니다';
 if(seat.status!=='open')return '이미 승계된 자리입니다';
 if(now-(seat.vacatedAt||0)>ctrlTtlDays(s,seat)*DAY_MIN)return '빈 자리 유효기간('+ctrlTtlDays(s,seat)+'일)이 지났습니다'; /* [B282] 완전 장악 자리 180일 */
 var t=trackOf(seat.track);if(!t)return '알 수 없는 취업 트랙입니다';
 if(!node)return '라인 노드를 찾을 수 없습니다';
 if(node.uid===seat.vacatedByUid)return '전임자 본인에게는 같은 자리를 되돌릴 수 없습니다';
 if(lineTier(pp,seat,node)<0)return '같은 라인(전임 서브트리·같은 1차 계통) 하위 심복만 승계할 수 있습니다';
 var c=node.career;
 if(c&&c.track&&trackOf(c.track)){
  if(c.track!==seat.track)return '다른 트랙 재직자는 승계할 수 없습니다 — 강등·전보 방지';
  if((c.level||1)>=seat.level)return '현재 직급(Lv.'+(c.level||1)+')이 빈 자리(Lv.'+seat.level+') 이상 — 강등·동급 승계 불가';
 }
 var holder=topSeatHolder(s,pp,seat,node.uid);
 if(holder)return 'Lv.'+seat.level+' 최고직급 자리는 1인만 — 이미 '+holder.name+' 재직 중';
 try{var _HC=root.RW_LINE_HEADCOUNT;if(_HC&&_HC.blockReason){var _hb=_HC.blockReason(s,pseudoCareerOfSeat(seat,node.uid),seat.level,node.uid);if(_hb)return _hb;}}catch(eHc){} /* [B281] 빈 자리 승계도 목표 직급 정원(TO) 안에서만 — 정원 마감 시 차단 */
 return '';
}
function giveBlockReason(s,pp,seat,node){var m=_pmGet();if(m&&seat&&node){var k='ls.gb|'+seat.id+'|'+node.uid;if(Object.prototype.hasOwnProperty.call(m,k))return m[k];return m[k]=giveBlockReason0(s,pp,seat,node);}return giveBlockReason0(s,pp,seat,node);}

/* ─────────────────────────── 승계 실행 ─────────────────────────── */
function giveSeat(s,uid,seatId,opts){
 opts=opts||{};
 var pp=ensure(s);if(!pp||!pp.nodes)return fail('세이브 상태가 없습니다');
 var st=ensureSucc(pp);
 prune(s,pp);
 var seat=findSeat(pp,seatId);if(!seat)return fail('빈 자리를 찾을 수 없습니다 — 이미 정리되었거나 없는 자리입니다');
 var node=pp.nodes[uid];if(!node)return fail('라인 노드를 찾을 수 없습니다');
 var blocked=giveBlockReason(s,pp,seat,node);
 if(blocked){
  if(/강등·동급/.test(blocked))st.stats.blockedDemote++;
  if(/1인만/.test(blocked))st.stats.blockedTop++;
  return fail('👑 승계 불가 — '+blocked);
 }
 var now=(s&&s.clock)||0;
 var mode=(opts.mode==='auto')?'auto':'manual';
 var c=node.career;
 var prevDesc=null,prevLevel=0;
 if(c&&c.track&&c.track===seat.track){
  prevDesc=seatOfCareer(c);prevLevel=prevDesc?prevDesc.level:(c.level||1);
  applySeatToCareer(c,node,seat,now);
  c.inheritedFrom={uid:seat.vacatedByUid,name:seat.vacatedByName,rankName:seat.rankName,level:seat.level,fromLevel:prevLevel,at:now,seatId:seat.id,mode:mode};
  c.inheritedAt=now;
 }else{
  node.career={track:seat.track,entity:null,level:seat.level,hiredAt:now,since:now,lastSupportAt:0,lastLobbyAt:0,lobbyCount:0,riskyCount:0,scandals:0,attempts:0,perf:0,uid:node.uid,
   inheritedFrom:{uid:seat.vacatedByUid,name:seat.vacatedByName,rankName:seat.rankName,level:seat.level,fromLevel:0,at:now,seatId:seat.id,mode:mode},inheritedAt:now};
  applySeatToCareer(node.career,node,seat,now);
  node.careerFiredAt=0;node.careerRehireAt=0;node.careerResignedAt=0;
 }
 seat.status='filled';seat.filledByUid=node.uid;seat.filledByName=node.name;seat.filledAt=now;seat.fillMode=mode;
 st.stats.filled++;if(mode==='auto')st.stats.auto++;else st.stats.manual++;
 try{if(node.career&&root.RW_LINE_HEADCOUNT&&root.RW_LINE_HEADCOUNT.ensureCareerPost)root.RW_LINE_HEADCOUNT.ensureCareerPost(s,node,node.career);}catch(ePost309){} /* [B309] 승계 직급에 맞는 보직 1개 배정 */
 var lab=careerLabelOf(node);
 var msg='👑 자리 승계'+(mode==='auto'?'(자동)':'')+' — '+depthOf(node)+'차 '+node.name+' → '+lab+(prevLevel?(' (Lv.'+prevLevel+' → Lv.'+seat.level+')'):'')+' · 전임 '+seat.vacatedByName+'의 '+(seat.rankName||'')+' 자리';
 pushFeed(s,msg,'good');
 if(mode==='auto'){
  try{if(!Array.isArray(pp.autoLog))pp.autoLog=[];pp.autoLog.unshift({at:now,kind:'succession',uid:node.uid,text:msg});if(pp.autoLog.length>30)pp.autoLog.length=30;}catch(e){}
 }
 /* 승계자가 올라가며 비운 이전 자리도 빈 자리로 기록 — 연쇄 승계의 발판(자동 연쇄는 하지 않음) */
 if(prevDesc&&prevLevel>0&&prevLevel<seat.level){
  vacate(s,pp,node,prevDesc,'succession',{toLevel:seat.level});
 }
 return ok({given:true,mode:mode,uid:node.uid,name:node.name,depth:depthOf(node),track:seat.track,entity:seat.entityId||null,entityName:seat.entityName||null,level:seat.level,prevLevel:prevLevel,seatId:seat.id,vacatedByUid:seat.vacatedByUid,vacatedByName:seat.vacatedByName,careerLabel:lab,msg:msg});
}
function autoSuccession(s,pp,seat){
 if(!autoEnabled(pp))return null;
 var cands=candidatesFor(s,pp,seat);
 var now=(s&&s.clock)||0;
 var pick=null;
 for(var i=0;i<cands.length;i++){
  var n=cands[i].node;
  if(!cands[i].employed&&n.careerRehireAt&&now<(n.careerRehireAt||0))continue;   /* 파면 후 재취업 금지 기간은 자동 제외(수동은 가능) */
  pick=cands[i];break;
 }
 if(!pick)return null;
 var r=giveSeat(s,pick.uid,seat.id,{mode:'auto'});
 if(!r||!r.ok){
  if(r&&r.msg)pushFeed(s,'👑 자동 자리 승계 보류 — '+seatLabel(seat)+' · '+r.msg,'warn');
  return r||null;
 }
 return r;
}

/* ─────────────────────────── 훅: 승진 · 파면 · 퇴사 · 라인 이탈 ─────────────────────────── */
function onPromoted(s,pp,node,prev,how){
 try{
  if(!pp||!node||!prev)return null;
  ensureSucc(pp);
  var seat=vacate(s,pp,node,prev,'promotion',{toLevel:(node.career&&node.career.level)||null,how:how||''});
  if(!seat)return null;
  var lab=careerLabelOf(node);
  pushFeed(s,'🪑 빈 자리 — '+seatLabel(seat)+' · 전임 '+node.name+' 승진('+(how||'승진')+')'+(lab?(' → '+lab):'')+' · 하위 심복에게 물려줄 수 있습니다','info');
  var fill=autoEnabled(pp)?autoSuccession(s,pp,seat):null;
  return {seat:seat,auto:fill};
 }catch(e){return null;}
}
function onFired(s,pp,node,prev){
 try{
  if(!pp||!node||!prev)return null;
  ensureSucc(pp);
  var seat=vacate(s,pp,node,prev,'fired',{});
  if(!seat)return null;
  pushFeed(s,'🪑 빈 자리 — '+seatLabel(seat)+' · 전임 '+node.name+' 파면(퇴사) · [👑 자리 물려주기]로 하위 심복에게 물려줄 수 있습니다','warn');
  return {seat:seat,auto:null};
 }catch(e){return null;}
}
/* [B277] 🚪 퇴사(사직) — 직장만 그만두고 라인 유지. 비운 자리는 빈 자리로 남아 하위 심복이 물려받을 수 있다 */
function onResigned(s,pp,node,prev){
 try{
  if(!pp||!node||!prev)return null;
  ensureSucc(pp);
  var seat=vacate(s,pp,node,prev,'resigned',{});
  if(!seat)return null;
  pushFeed(s,'🪑 빈 자리 — '+seatLabel(seat)+' · 전임 '+node.name+' 퇴사 · [👑 자리 물려주기]로 하위 심복에게 물려줄 수 있습니다','warn');
  return {seat:seat,auto:null};
 }catch(e){return null;}
}
function onRemoved(s,pp,node){
 try{
  if(!pp||!node)return null;
  var c=node.career;if(!c||!c.track||!trackOf(c.track))return null;
  ensureSucc(pp);
  var seat=vacate(s,pp,node,seatOfCareer(c)||{track:c.track,entity:c.entity||null,entityId:c.corpId||null,entityName:c.corpName||null,level:c.level},'removed',{});
  if(!seat)return null;
  pushFeed(s,'🪑 빈 자리 — '+seatLabel(seat)+' · 전임 '+node.name+' 라인 이탈 · 같은 계통 하위 심복에게 물려줄 수 있습니다','info');
  return {seat:seat,auto:null};
 }catch(e){return null;}
}

/* ─────────────────────────── 조회 ─────────────────────────── */
function openVacancies0(s){
 var pp=s&&s.proxyPol;if(!pp||!Array.isArray(pp.vacantSeats))return [];
 ensureSucc(pp);prune(s,pp);
 var out=[];for(var i=0;i<pp.vacantSeats.length;i++){var v=pp.vacantSeats[i];if(v&&v.status==='open')out.push(v);}
 out.sort(function(a,b){return (ctrlPrio(s,b)-ctrlPrio(s,a))||((b.vacatedAt||0)-(a.vacatedAt||0));}); /* [B282] 장악 기관·기업 빈 자리 우선 노출(실질 1·완전 2) */
 return out;
}
function openVacancies(s){var m=_pmGet();if(m){if(Object.prototype.hasOwnProperty.call(m,'ls.open'))return m['ls.open'];return m['ls.open']=openVacancies0(s);}return openVacancies0(s);}

/* ─────────────────────────── UI ─────────────────────────── */
function injectCss(){
 try{
  if(typeof document==='undefined'||!document.head)return;
  if(document.getElementById('ls278-css'))return;
  var st=document.createElement('style');st.id='ls278-css';
  st.textContent='.px-card .ls-sec{display:block;width:100%;max-width:100%;box-sizing:border-box;border:1px solid var(--fill,#2a2f3a);border-radius:10px;padding:5px 7px;margin:5px 0 6px;font-size:11px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}'+
   '.px-card .ls-head{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-weight:800;font-size:11.5px;min-width:0}'+
   '.px-card .ls-head .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:4px 7px;font-size:11px}'+
   '.px-card .ls-empty{color:var(--quiet,#9aa3b2);font-size:10.5px;line-height:1.35;margin-top:2px}'+
   '.px-card .ls-row{border-top:1px dashed var(--fill,#2a2f3a);padding:4px 0 2px;margin-top:3px;min-width:0}'+
   '.px-card .ls-t{font-size:11px;line-height:1.35;overflow-wrap:anywhere}'+
   '.px-card .ls-sub{font-size:10.5px;line-height:1.35;color:var(--quiet,#9aa3b2);overflow-wrap:anywhere}'+
   '.px-card .ls-opts{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px;width:100%;min-width:0}'+
   '.px-card .ls-opts .chip{max-width:100%;white-space:normal;height:auto;line-height:1.25;padding:4px 7px;font-size:11px}'+
   '.px-card .ls-pick{display:inline-block;max-width:100%;vertical-align:top}'+
   '.px-card .ls-pick>summary{list-style:none;cursor:pointer}'+
   '.px-card .ls-pick>summary::-webkit-details-marker{display:none}'+
   '.px-card .ls-pick[open]{width:100%}';
  document.head.appendChild(st);
 }catch(e){}
}
function badgeHtml(s,node){
 try{
  var c=node&&node.career;if(!c||!c.inheritedFrom)return '';
  var nm=String(c.inheritedFrom.name||'전임');if(nm.length>8)nm=nm.slice(0,7)+'…';
  return ' <span class="tag good lc-chip-badge" data-ls-badge="1">👑 승계(전임 '+esc(nm)+')</span>';
 }catch(e){return '';}
}
function panelHtml(s){
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return '';
  injectCss();
  ensureSucc(pp);prune(s,pp);
  var now=(s&&s.clock)||0;
  var open=openVacancies(s);
  var on=autoEnabled(pp);
  var h='<div class="ls-sec" data-ls-sec="1" id="ls278-sec">';
  h+='<div class="ls-head"><span>👑 빈 자리 · 자리 승계</span><span class="tag'+(open.length?' good':'')+'" data-ls-open="'+open.length+'">승계 대기 '+open.length+'</span>';
  h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lsAuto" data-ls-auto-toggle="1" aria-pressed="'+(on?'true':'false')+'" title="승진·퇴사로 빈 자리가 생기면 같은 라인 하위 심복 중 능력 최고에게 자동으로 물려줍니다">자동 자리 승계 '+(on?'ON':'OFF')+'</button></div>';
  if(!open.length){
   h+='<div class="ls-empty">승계 대기 중인 빈 자리가 없습니다 — 심복이 승진하거나 퇴사하면 그 자리가 열립니다.</div>';
  }else{
   for(var i=0;i<open.length;i++){
    var seat=open[i];
    var rawCands=candidatesFor(s,pp,seat);
    var cands=[];for(var q=0;q<rawCands.length;q++){if(!giveBlockReason(s,pp,seat,rawCands[q].node))cands.push(rawCands[q]);}
    var days=Math.max(0,Math.floor((now-(seat.vacatedAt||now))/DAY_MIN));
    h+='<div class="ls-row" data-ls-seat="'+esc(seat.id)+'">';
    var _cp=ctrlPrio(s,seat);var _cpTag=_cp>=2?' <span class="tag good" data-lc282-prio="2">👑 완전 장악 · 최우선 승계</span>':(_cp>=1?' <span class="tag" data-lc282-prio="1">🔑 실질 장악 · 우선 노출</span>':''); /* [B282] */
    h+='<div class="ls-t">🪑 <b>'+esc(seatLabel(seat))+'</b> · 전임 '+esc(seat.vacatedByName)+' ('+esc(seatReasonLabel(seat.reason))+(days>0?(' '+days+'일 전'):' 오늘')+')</div>'+_cpTag;
    if(!cands.length){
     var why=(rawCands.length&&rawCands.length>0)?giveBlockReason(s,pp,seat,rawCands[0].node):'';
     h+='<div class="ls-sub">'+(why?('승계 불가 — '+esc(why)):'승계 후보 없음 — 같은 계통 하위 심복이 취업하거나 더 낮은 직급이 되면 후보가 됩니다')+'</div>';
    }else{
     h+='<div class="ls-sub">후보 '+cands.length+'명'+(on?' · 자동 자리 승계 ON(승진 시 즉시)':' · 자동 OFF — 눌러서 물려주기')+'</div>';
     h+='<div class="ls-opts">';
     for(var j=0;j<cands.length&&j<MAX_CAND_BTN;j++){
      var cd=cands[j];
      var lbl='👑 '+cd.name+(cd.employed?(' Lv.'+cd.level):' 미취업')+' · 능력 '+cd.skill+(cd.tier===0?' · 직속':' · 같은 계통');
      h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lsGive" data-uid="'+esc(cd.uid)+'" data-sid="'+esc(seat.id)+'" title="'+esc(cd.name+' → '+seatLabel(seat)+' 승계 (전임 '+seat.vacatedByName+')')+'">'+esc(lbl)+'</button>';
     }
     if(cands.length>MAX_CAND_BTN)h+='<span class="ls-sub">외 '+(cands.length-MAX_CAND_BTN)+'명 — 각 심복 상세의 [👑 자리 물려주기]에서 선택</span>';
     h+='</div>';
    }
    h+='</div>';
   }
  }
  h+='</div>';
  return h;
 }catch(e){return '';}
}
function nodeChipsHtml(s,pp,node){
 try{
  if(!pp||!node||!pp.nodes)return '';
  ensureSucc(pp);prune(s,pp);
  var open=openVacancies(s);
  if(!open.length)return '';
  var list=[];
  for(var i=0;i<open.length;i++){var seat=open[i];if(!giveBlockReason(s,pp,seat,node))list.push(seat);}
  if(!list.length)return '';
  injectCss();
  var h='<details class="ls-pick" data-ls-pick="'+esc(node.uid)+'"><summary class="chip sm">👑 자리 물려주기 ('+list.length+')</summary><div class="ls-opts">';
  for(var j=0;j<list.length;j++){
   var st=list[j];
   h+='<button type="button" class="chip sm" data-a="pxAct" data-k="lsGive" data-uid="'+esc(node.uid)+'" data-sid="'+esc(st.id)+'" title="전임 '+esc(st.vacatedByName)+'의 '+esc(st.rankName)+' 자리 승계">👑 '+esc(seatLabel(st))+' 승계 · 전임 '+esc(st.vacatedByName)+'</button>';
  }
  h+='</div></details>';
  return h;
 }catch(e){return '';}
}

/* ─────────────────────────── 액션 · 래핑 · 일일 틱 ─────────────────────────── */
function toggleAuto(s){
 var pp=ensure(s);if(!pp)return fail('세이브 상태가 없습니다');
 ensureSucc(pp);
 var cur=autoEnabled(pp);
 if(cur)pp.autoSucc=false;else pp.autoSucc=true;
 var on=autoEnabled(pp);
 var msg='👑 자동 자리 승계 '+(on?'ON':'OFF')+(on?' — 승진으로 빈 자리가 생기면 같은 라인 하위 심복 중 능력 최고에게 즉시 물려줍니다':' — 빈 자리는 [👑 자리 물려주기]로 직접 물려주세요');
 if(!on&&pp.auto===false)msg+=' (자동 운영 OFF 상태 — 자동 운영을 켜야 동작)';
 return ok({autoSucc:on,msg:msg});
}
function actHandle(s,k,d){
 if(k==='lsGive'){
  try{return giveSeat(s,d.uid||'',d.sid||'',{mode:'manual'});}catch(e){return fail('자리 승계 처리 오류: '+((e&&e.message)||e));}
 }
 if(k==='lsAuto'){
  try{return toggleAuto(s);}catch(e){return fail('자동 자리 승계 처리 오류: '+((e&&e.message)||e));}
 }
 return null;
}
function wrapCore(){
 var CORE=root.RW_PROXY_POL;if(!CORE||CORE.__b278)return;
 try{Object.defineProperty(CORE,'__b278',{value:true,enumerable:false});}catch(e){CORE.__b278=true;}
 var origAct=CORE.act;
 if(typeof origAct==='function'){
  CORE.act=function(a,el){
   if(a==='pxAct'&&el){
    var d=(el&&el.dataset)||{};var k=d.k||'';
    if(k==='lsGive'||k==='lsAuto'){
     var s=STATE();
     if(!s||!s.player)return fail('진행 중인 생명이 없습니다');
     var r=actHandle(s,k,d);
     if(r)return r;
    }
   }
   return origAct.apply(CORE,arguments);
  };
 }
}
function dailyTick(s){
 try{
  var pp=s&&s.proxyPol;if(!pp||!pp.nodes)return null;
  ensureSucc(pp);prune(s,pp);
  var n=0;for(var i=0;i<pp.vacantSeats.length;i++)if(pp.vacantSeats[i]&&pp.vacantSeats[i].status==='open')n++;
  return {open:n};
 }catch(e){return null;}
}

/* ─────────────────────────── API ─────────────────────────── */
var API={
 v:VERSION,TTL_DAYS:TTL_DAYS,MAX_SEATS:MAX_SEATS,TOP_SEAT_LEVEL:TOP_SEAT_LEVEL,
 ensureSucc:ensureSucc,
 autoEnabled:function(s0){var s=s0||STATE();return autoEnabled(s&&s.proxyPol);},
 setAuto:toggleAuto,
 vacancies:function(s0){var s=s0||STATE();var pp=s&&s.proxyPol;if(!pp)return [];ensureSucc(pp);prune(s,pp);return pp.vacantSeats.slice();},
 open:function(s0){return openVacancies(s0||STATE());},
 candidates:function(seatId,s0){var s=s0||STATE();var pp=s&&s.proxyPol;if(!pp)return [];ensureSucc(pp);prune(s,pp);var seat=findSeat(pp,seatId);if(!seat)return [];
  return candidatesFor(s,pp,seat).map(function(c){return {uid:c.uid,name:c.name,depth:c.depth,skill:c.skill,tier:c.tier,employed:c.employed,level:c.level,blocked:giveBlockReason(s,pp,seat,c.node)};});},
 give:function(uid,seatId,opts,s0){return giveSeat(s0||STATE(),uid,seatId,opts||{});},
 giveSeat:giveSeat,autoSuccession:autoSuccession,
 onPromoted:onPromoted,onFired:onFired,onResigned:onResigned,onRemoved:onRemoved,
 panelHtml:panelHtml,nodeChipsHtml:nodeChipsHtml,badgeHtml:badgeHtml,
 seatLabel:seatLabel,seatOf:seatOfCareer,
 _t:{collectSubtree:collectSubtree,rootUidOf:rootUidOf,topSeatHolder:topSeatHolder,candidatesFor:candidatesFor,giveBlockReason:giveBlockReason,findSeat:findSeat,vacate:vacate,prune:prune,seatOfCareer:seatOfCareer,prevSeat:prevSeat}
};
root.RW_LINE_SUCCESSION=API;
try{wrapCore();}catch(eWrap){}
try{var _sim=SIM();if(_sim&&_sim.dailyBus&&_sim.dailyBus.register)_sim.dailyBus.register('lineSuccB278',65,function(s,d){try{return dailyTick(s);}catch(e){return null;}});}catch(eReg){}
if(typeof module!=='undefined'&&module.exports)module.exports={v:VERSION};
})(typeof window!=='undefined'?window:globalThis);
