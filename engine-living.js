/* [LIVING-V1] 살아 숨 쉬는 세상 v1 — 경량 절차적 생동감 레이어 (외부 이미지·사운드 0 B)
   · 월드(오픈월드 지도·동네 RPG) 탭에서만 동작. 다른 탭/숨김 탭은 즉시 정지(CPU 0%).
   · 시간대(새벽·낮·노을·밤) 색온도, 날씨·계절 파티클(오브젝트 풀 48), 도로 차량(2~6)·보행자(6~20),
     야간 가로등·상가 불빛과 영업 상태(24시 편의점·병원은 유지, 문 닫은 가게는 소등).
   · prefers-reduced-motion 존중, 설정 [생동감 효과] 토글, 성능 자동 강하(느리면 30fps). */
(function(root){
'use strict';
if(!root||root.RW_LIVING)return;
var MAP=root.RW_MAP; if(!MAP)return;
var KEY='rwsim.opt.living';
var LOD_ROADS=500000,LOD_STREET=4600000,MAXP=48,MAXCARS=6,MAXPEDS=20,MAXSEG=44,MAXLAMP=70,MAXPLACE=56;
var S={on:true,reduce:false,hidden:false,lt:0,frames:0,phase:'day',hour:0,weather:'clear',season:'',
  p:0,cars:0,peds:0,lights:0,pl:0,pm:0,pw:0,ph2:0,rc:null,pc:null,rms:0,rSlow:false,rpgAt:0};
try{S.on=root.localStorage.getItem(KEY)!=='0';}catch(e){}
try{S.reduce=!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}
try{S.hidden=!!(root.document&&root.document.hidden);}catch(e){}
function nowP(){try{return(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();}catch(e){return Date.now();}}
function ST(){try{return root.RW_SIM&&root.RW_SIM.state;}catch(e){return null;}}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function hashStr(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=(h*16777619)>>>0;}return h>>>0;}
function rnd(i){var x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);}
function hourOf(st){var c=(st&&typeof st.clock==='number'&&isFinite(st.clock))?st.clock:600;var mi=c%1440;if(mi<0)mi+=1440;return mi/60;}
function seasonOf(st){try{var d=root.RW_SIM&&root.RW_SIM.dt?root.RW_SIM.dt(st.clock):null;var m=d?d.m:null;if(m!=null)return(m>=3&&m<=5)?'spring':(m>=6&&m<=8)?'summer':(m>=9&&m<=11)?'autumn':'winter';}catch(e){}return'';}
function interiorNow(){var s=ST();var pp=s&&s.playerPos;return!!(pp&&pp.insidePlace);}
function isWorldTab(){var cv=MAP&&MAP.canvas;if(!cv||!cv.closest)return false;try{return!!cv.closest('#ow-root');}catch(e){return false;}}
function modalOpen(){try{return!!(MAP.handlers&&MAP.handlers.isModal&&MAP.handlers.isModal());}catch(e){return false;}}
function baseOk(){return!!(S.on&&!S.reduce&&!S.hidden&&MAP&&MAP._active&&isWorldTab()&&!modalOpen()&&ST());}

/* ── 영업 상태(시간대별 불빛 단계 0~1) ─────────────────────────────── */
function openLvl(k,h){
  if(k==='shop'||k==='cvs'||k==='lifestyle_store'||k==='hospital')return 1;       /* 24시 편의점·상가·응급 병원 */
  if(k==='cafe')return(h>=8&&h<24)?0.9:0;
  if(k==='gym')return(h>=6&&h<23)?0.9:0;
  if(k==='mart'||k==='outlet')return(h>=10&&h<23)?0.9:0;
  if(k==='dept_store'||k==='dept')return(h>=10&&h<20.5)?0.9:0;
  if(k==='bank')return(h>=9&&h<16)?0.9:0;
  if(k==='gov'||k==='office'||k==='realestate'||k==='neighborhood_plaza')return(h>=9&&h<18)?0.9:0;
  if(k==='edu'||k==='academy'||k==='school')return(h>=8&&h<22)?0.85:0;
  if(k==='industrial'||k==='factory')return(h>=6&&h<22)?0.9:0.35;                /* 야간 조업은 약하게 */
  if(k==='power'||k==='rnd'||k==='warehouse')return(h>=6&&h<22)?0.8:0.3;
  if(k==='home'||k==='apt'||k==='villa'||k==='oneroom'||k==='ambient')return(h>=17||h<1)?0.75:0.18;
  return(h>=9&&h<22)?0.85:0;
}

/* ── 스프라이트(1회 생성, 전부 절차적) ──────────────────────────────── */
var SPR={};
function mk(w,h,fn){var c=root.document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);return c;}
function SP(k){
  if(SPR[k])return SPR[k];
  var c=null;
  if(k==='rain')c=mk(8,24,function(g){g.lineCap='round';g.strokeStyle='rgba(186,214,255,0.85)';g.lineWidth=2.4;g.beginPath();g.moveTo(6.2,2.5);g.lineTo(2.2,21.5);g.stroke();g.strokeStyle='rgba(255,255,255,0.6)';g.lineWidth=0.9;g.beginPath();g.moveTo(6,2.5);g.lineTo(2,21.5);g.stroke();});
  else if(k==='snow')c=mk(16,16,function(g){var r=g.createRadialGradient(8,8,0,8,8,8);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(0.5,'rgba(238,246,255,0.85)');r.addColorStop(1,'rgba(238,246,255,0)');g.fillStyle=r;g.fillRect(0,0,16,16);});
  else if(k==='dust')c=mk(14,14,function(g){var r=g.createRadialGradient(7,7,0,7,7,7);r.addColorStop(0,'rgba(222,186,116,0.9)');r.addColorStop(0.55,'rgba(200,160,86,0.5)');r.addColorStop(1,'rgba(200,160,86,0)');g.fillStyle=r;g.fillRect(0,0,14,14);});
  else if(k==='petal')c=mk(12,10,function(g){g.fillStyle='#FFB7D5';g.beginPath();g.ellipse(6,5,5,3.1,0.5,0,6.2832);g.fill();g.fillStyle='#FFE1EC';g.beginPath();g.ellipse(5,4.2,2.2,1.2,0.5,0,6.2832);g.fill();});
  else if(k==='leaf')c=mk(12,10,function(g){g.fillStyle='#F59E0B';g.beginPath();g.ellipse(6,5,5,2.9,-0.4,0,6.2832);g.fill();g.fillStyle='#DC6B1F';g.fillRect(1,4.5,10,0.9);});
  else if(k==='warm')c=mk(32,32,function(g){var r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'rgba(255,232,168,0.95)');r.addColorStop(0.38,'rgba(255,186,96,0.42)');r.addColorStop(1,'rgba(255,170,70,0)');g.fillStyle=r;g.fillRect(0,0,32,32);});
  else if(k==='cool')c=mk(32,32,function(g){var r=g.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'rgba(214,238,255,0.95)');r.addColorStop(0.4,'rgba(140,200,255,0.4)');r.addColorStop(1,'rgba(120,180,255,0)');g.fillStyle=r;g.fillRect(0,0,32,32);});
  else if(k==='halo')c=mk(24,24,function(g){var r=g.createRadialGradient(12,12,0,12,12,12);r.addColorStop(0,'rgba(255,222,150,0.9)');r.addColorStop(0.4,'rgba(255,196,104,0.34)');r.addColorStop(1,'rgba(255,180,80,0)');g.fillStyle=r;g.fillRect(0,0,24,24);});
  SPR[k]=c;return c;
}

/* ── 시간대 색온도 ─────────────────────────────────────────────────── */
var TC={
  morning:['rgba(255,168,116,0.13)','rgba(140,140,190,0.07)','rgba(20,30,70,0.10)'],
  sunset:['rgba(255,120,64,0.17)','rgba(150,78,120,0.13)','rgba(20,20,64,0.18)'],
  night:['rgba(8,14,44,0.38)','rgba(4,10,34,0.44)','rgba(2,8,28,0.52)']
};
var GR={k:'',g:null,ctx:null};
function drawTint(ctx,t,ph){
  var p=ph&&ph.id,cols=TC[p];if(!cols)return;
  var g=GR;if(g.k!==p||g.ctx!==ctx||!g.g||g.w!==t.w||g.h!==t.h){var ng=ctx.createLinearGradient(0,0,0,t.h);ng.addColorStop(0,cols[0]);ng.addColorStop(0.55,cols[1]);ng.addColorStop(1,cols[2]);g.k=p;g.ctx=ctx;g.g=ng;g.w=t.w;g.h=t.h;}
  ctx.save();ctx.fillStyle=g.g;ctx.fillRect(0,0,t.w,t.h);ctx.restore();
}

/* ── 도로망(동 단위 도로 세그먼트) 캐시 ─────────────────────────────── */
function roadCache(t,st,now){
  var key=Math.round(t.scale*10)+'|'+Math.round(t.offX)+'|'+Math.round(t.offY)+'|'+t.w+'|'+t.h;
  if(S.rc&&S.rc.key===key)return S.rc;
  var out={key:key,roads:[],streets:[],map:{},urban:true};
  var G=MAP._geo;if(!G||!G.regions){S.rc=out;return out;}
  var x0=(0-t.offX)/t.scale,x1=(t.w-t.offX)/t.scale,y0=(0-t.offY)/t.scale,y1=(t.h-t.offY)/t.scale;
  var cx=(x0+x1)/2,cy=(y0+y1)/2,cand=[],i,j;
  for(i=0;i<G.regions.length;i++){
    var px=G.regions[i];var nn=px.nnd||0.004;var mgn=nn*1.25;
    if(px.x<x0-mgn||px.x>x1+mgn||px.y<y0-mgn||px.y>y1+mgn)continue;
    cand.push({px:px,d:(px.x-cx)*(px.x-cx)+(px.y-cy)*(px.y-cy)});
  }
  if(!cand.length){S.rc=out;return out;}
  cand.sort(function(a,b){return a.d-b.d;});
  var W=root.RW_WORLD&&root.RW_WORLD.REGIONS;var urb=0,cnt=0;
  for(i=0;i<cand.length&&i<60;i++){
    var p=cand[i].px;var reg=W?W[p.id]:null;cnt++;if(reg&&reg.metro)urb++;
    var nbs=(p.reg&&p.reg.neighbors)||[];
    for(j=0;j<nbs.length&&out.roads.length<MAXSEG;j++){
      var nb=nbs[j];var o=G.byId[nb];if(!o||p.id>nb)continue;
      if(G.geoSet&&p._rl!=null&&o._rl!=null&&!G.geoSet.has(p._rl*65536+o._rl))continue;
      var sx1=t.offX+p.x*t.scale,sy1=t.offY+p.y*t.scale,sx2=t.offX+o.x*t.scale,sy2=t.offY+o.y*t.scale;
      if((sx1<-30&&sx2<-30)||(sx1>t.w+30&&sx2>t.w+30)||(sy1<-30&&sy2<-30)||(sy1>t.h+30&&sy2>t.h+30))continue;
      var len=Math.hypot(sx2-sx1,sy2-sy1);if(len<34)continue;
      var sid=p.id+'>'+nb;out.roads.push({id:sid,x1:sx1,y1:sy1,x2:sx2,y2:sy2,len:len});
    }
  }
  if(cnt)out.urban=(urb*2>=cnt);
  /* 골목(로컬 스트리트) — 깊게 확대했을 때만. 정적 지도 드로잉이 계산해 둔 px._streetDir 재사용 */
  if(t.scale>=LOD_STREET){
    for(i=0;i<cand.length&&out.streets.length<40;i++){
      var q=cand[i].px;var dir=q._streetDir;if(!dir)continue;
      var ux=dir[0],uy=dir[1],vx=-uy,vy=ux;var seed=hashStr(q.id);var step=(q.nnd||0.02)*0.24;var reach=(q.nnd||0.02)*1.4;
      for(var k=-3;k<=3&&out.streets.length<40;k++){
        var off=(k+((seed>>(k+4))&1)*0.35)*step;
        var ax=q.x+vx*off-ux*reach,ay=q.y+vy*off-uy*reach,bx=q.x+vx*off+ux*reach,by=q.y+vy*off+uy*reach;
        var lx1=t.offX+ax*t.scale,ly1=t.offY+ay*t.scale,lx2=t.offX+bx*t.scale,ly2=t.offY+by*t.scale;
        if((lx1<-20&&lx2<-20)||(lx1>t.w+20&&lx2>t.w+20)||(ly1<-20&&ly2<-20)||(ly1>t.h+20&&ly2>t.h+20))continue;
        var ll=Math.hypot(lx2-lx1,ly2-ly1);if(ll<30)continue;
        var id=q.id+':u'+k;out.streets.push({id:id,x1:lx1,y1:ly1,x2:lx2,y2:ly2,len:ll});out.map[id]=out.streets.length-1;
      }
      for(var k2=-2;k2<=2&&out.streets.length<40;k2++){
        var off2=(k2+0.4)*step*1.15;
        var cx1=q.x+ux*off2-vx*reach,cy1=q.y+uy*off2-vy*reach,dx1=q.x+ux*off2+vx*reach,dy1=q.y+uy*off2+vy*reach;
        var mx1=t.offX+cx1*t.scale,my1=t.offY+cy1*t.scale,mx2=t.offX+dx1*t.scale,my2=t.offY+dy1*t.scale;
        if((mx1<-20&&mx2<-20)||(mx1>t.w+20&&mx2>t.w+20)||(my1<-20&&my2<-20)||(my1>t.h+20&&my2>t.h+20))continue;
        var ml=Math.hypot(mx2-mx1,my2-my1);if(ml<30)continue;
        var id2=q.id+':v'+k2;out.streets.push({id:id2,x1:mx1,y1:my1,x2:mx2,y2:my2,len:ml});out.map[id2]=out.streets.length-1;
      }
    }
  }
  for(i=0;i<out.roads.length;i++){var rr=out.roads[i];if(out.map[rr.id]==null)out.map[rr.id]=i;}
  S.rc=out;return out;
}

/* ── 가로등 광원 ────────────────────────────────────────────────────── */
function drawRoadLamps(ctx,t,segs,lamp,now){
  var spr=SP('halo'),n=0,step=64,i,j;
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(i=0;i<segs.length&&n<MAXLAMP;i++){
    var s=segs[i];var k=Math.max(1,Math.floor(s.len/step));
    for(j=0;j<k&&n<MAXLAMP;j++){
      var f=(j+0.5)/k;var x=s.x1+(s.x2-s.x1)*f;if(x<-12||x>t.w+12)continue;
      var y=s.y1+(s.y2-s.y1)*f;if(y<-12||y>t.h+12)continue;
      var tw=0.84+0.16*Math.sin(now/900+i*3+j);
      ctx.globalAlpha=clamp(lamp*0.62*tw,0,1);
      var sz=11+3*Math.sin(now/1300+i+j);
      ctx.drawImage(spr,x-sz,y-sz,sz*2,sz*2);n++;
    }
  }
  ctx.restore();ctx.globalAlpha=1;S.lights=n;
}

/* ── 상가·건물 불빛(영업 상태 반영) ─────────────────────────────────── */
function visRegions(t,st){
  var G=MAP._geo;if(!G||!G.regions)return[];
  var x0=(0-t.offX)/t.scale,x1=(t.w-t.offX)/t.scale,y0=(0-t.offY)/t.scale,y1=(t.h-t.offY)/t.scale;
  var cx=(x0+x1)/2,cy=(y0+y1)/2,out=[],i;var pr=st&&st.player?st.player.regionId:null,sel=MAP.selected;
  for(i=0;i<G.regions.length;i++){
    var px=G.regions[i];if(px.x<x0||px.x>x1||px.y<y0||px.y>y1)continue;
    var cp=(MAP.bldRadius?MAP.bldRadius(px):(px.nnd||0.00005))*t.scale;if(cp<150)continue;
    var d=(px.x-cx)*(px.x-cx)+(px.y-cy)*(px.y-cy);var f=(px.id===pr||px.id===sel)?-1:d;out.push({id:px.id,f:f});
  }
  out.sort(function(a,b){return a.f-b.f;});if(out.length>5)out.length=5;
  var r=[];for(i=0;i<out.length;i++)r.push(out[i].id);return r;
}
function placeLightsOf(st,rid,hr,now){
  var bucket=Math.floor(hr*4),c=S.pc||(S.pc={});var ck=rid+'|'+bucket+'|'+(st.player?st.player.regionId:'');
  var e=c[rid];if(e&&e.k===ck&&(now-e.at)<45000)return e.arr;
  var arr=[];try{
    var defs=MAP.placeDefsFor?MAP.placeDefsFor(st,rid):null;var geo=MAP.buildingGeo?MAP.buildingGeo(rid):null;
    if(defs&&geo){for(var i=0;i<defs.length;i++){var d=defs[i],g=geo[d.id];if(!g||g.x==null)continue;var lv=openLvl(d.id,hr);if(lv<0.25)continue;arr.push({x:g.x,y:g.y,lv:lv,cool:(d.id==='hospital'),big:(d.id==='shop'||d.id==='lifestyle_store'||d.id==='mart'||d.id==='dept_store')});}}
  }catch(e){arr=[];}
  c[rid]={k:ck,at:now,arr:arr};return arr;
}
function drawPlaceLights(ctx,t,st,hr,lamp,now){
  if(t.scale<520000){S.pl=0;return;}
  var rids=visRegions(t,st),n=0,r,i;
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(r=0;r<rids.length&&n<MAXPLACE;r++){
    var arr=placeLightsOf(st,rids[r],hr,now);
    for(i=0;i<arr.length&&n<MAXPLACE;i++){
      var o=arr[i];var sx=t.offX+o.x*t.scale,sy=t.offY+o.y*t.scale;
      if(sx<-16||sx>t.w+16||sy<-16||sy>t.h+16)continue;
      var tw=0.86+0.14*Math.sin(now/700+i*2.1);
      var sz=(o.big?6.5:4.2)+o.lv*3.8;
      ctx.globalAlpha=clamp(lamp*o.lv*0.9*tw,0,1);
      ctx.drawImage(SP(o.cool?'cool':'warm'),sx-sz,sy-sz,sz*2,sz*2);n++;
    }
  }
  ctx.restore();ctx.globalAlpha=1;S.pl=n;
}

/* ── 앰비언트 교통(도로 차량 2~6) ──────────────────────────────────── */
var CARCOL=[['#E2E8F0','#94A3B8'],['#3B82F6','#1D4ED8'],['#EF4444','#991B1B'],['#F59E0B','#B45309'],['#10B981','#065F46'],['#CBD5E1','#64748B'],['#8B5CF6','#5B21B6'],['#F472B6','#9D174D']];
var CARS=[];for(var ci=0;ci<MAXCARS;ci++)CARS.push({on:false,id:'',si:0,t:0,d:1,col:CARCOL[ci][0],col2:CARCOL[ci][1]});
function rrect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();}
function carTarget(h,urban,segs){
  if(!segs||!segs.length)return 0;var t;
  if((h>=7&&h<9.5)||(h>=17&&h<19.5))t=6;else if(h>=9.5&&h<17)t=4;else if(h>=19.5&&h<22)t=5;else if(h>=6&&h<7)t=3;else t=2;
  if(!urban)t=Math.max(1,Math.round(t*0.5));
  return Math.min(MAXCARS,Math.min(segs.length,t));
}
function pickLine(id,si,lines,map){
  var k=map[id];if(k!=null&&lines[k])return k;return si<lines.length?si:0;
}
function drawCars(ctx,t,rc,h,urban,lamp,dt,now){
  var segs=rc.roads,map=rc.map,n=carTarget(h,urban,segs),sec=Math.min(0.05,dt/1000),drawn=0,i;
  if(!n){S.cars=0;for(i=0;i<MAXCARS;i++)CARS[i].on=false;return 0;}
  var cs=clamp(t.scale/1200000,0.8,1.5);
  for(i=0;i<MAXCARS;i++){
    var c=CARS[i];if(i>=n){c.on=false;continue;}
    if(!c.on||!c.id){c.on=true;var hh=hashStr('car:'+i);c.si=(hh>>>2)%segs.length;c.id=segs[c.si].id;c.t=((i*0.37+0.13)%1);c.d=(i%2)?1:-1;c.col=CARCOL[i%CARCOL.length][0];c.col2=CARCOL[i%CARCOL.length][1];}
    c.si=pickLine(c.id,c.si,segs,map);var s=segs[c.si];if(!s){c.on=false;continue;}
    var sp=44+((i*7)%20);
    c.t+=c.d*sp*sec/Math.max(24,s.len);
    if(c.t>1){c.t=0;c.si=(c.si+1+((i*3)%Math.max(1,segs.length-1)))%segs.length;c.id=segs[c.si].id;c.d=1;s=segs[c.si];}
    else if(c.t<0){c.t=1;c.si=(c.si+1)%segs.length;c.id=segs[c.si].id;c.d=(i%2)?1:-1;s=segs[c.si];}
    var x=s.x1+(s.x2-s.x1)*c.t,y=s.y1+(s.y2-s.y1)*c.t;
    if(x<-26||x>t.w+26||y<-26||y>t.h+26)continue;          /* 화면 밖 스킵 */
    var ang=Math.atan2(s.y2-s.y1,s.x2-s.x1)+(c.d<0?Math.PI:0);
    ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.scale(cs,cs);
    ctx.fillStyle='rgba(0,0,0,0.32)';ctx.beginPath();ctx.ellipse(0,2.2,8,3,0,0,6.2832);ctx.fill();
    ctx.fillStyle=c.col;rrect(ctx,-6.5,-3,13,6,2);ctx.fill();
    ctx.fillStyle=c.col2;rrect(ctx,-2.6,-2.3,6,4.6,1.4);ctx.fill();
    if(lamp>0.08){ctx.fillStyle='rgba(255,246,190,'+(0.6+lamp*0.4).toFixed(2)+')';ctx.fillRect(6,-2.4,1.7,1.6);ctx.fillRect(6,0.8,1.7,1.6);ctx.fillStyle='rgba(255,96,84,'+(0.5+lamp*0.4).toFixed(2)+')';ctx.fillRect(-7,-2.2,1.2,1.4);ctx.fillRect(-7,0.8,1.2,1.4);}
    ctx.restore();
    if(lamp>0.08){ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(lamp*0.5,0,1);var gx=x+Math.cos(ang)*15*cs,gy=y+Math.sin(ang)*15*cs,hs=13*cs;ctx.drawImage(SP('warm'),gx-hs,gy-hs,hs*2,hs*2);ctx.restore();ctx.globalAlpha=1;}
    drawn++;
  }
  return drawn;
}

/* ── 보행자(도로변 6~20명, 깊은 확대에선 골목길) ───────────────────── */
var PEDCOL=['#F87171','#60A5FA','#34D399','#FBBF24','#C084FC','#F9A8D4','#93C5FD','#E5E7EB','#FB923C','#4ADE80'];
var PEDS=[];for(var pi=0;pi<MAXPEDS;pi++)PEDS.push({on:false,id:'',si:0,t:0,d:1,col:PEDCOL[pi%PEDCOL.length]});
function pedTarget(h,urban){
  var t;if((h>=7.5&&h<9)||(h>=17&&h<19.5))t=18;else if(h>=9&&h<17)t=14;else if(h>=19.5&&h<22)t=16;else if(h>=6&&h<7.5)t=9;else t=8;
  if(!urban)t=Math.max(5,Math.round(t*0.6));
  return Math.min(MAXPEDS,t);
}
function drawPeds(ctx,t,lines,map,rc,h,urban,streetMode,lamp,dt,now){
  var n=lines.length?pedTarget(h,urban):0,sec=Math.min(0.05,dt/1000),drawn=0,i;
  if(!n){S.peds=0;for(i=0;i<MAXPEDS;i++)PEDS[i].on=false;return 0;}
  var cs=streetMode?clamp(t.scale/6000000,0.9,1.5):clamp(t.scale/1200000,0.72,1.15);
  for(i=0;i<MAXPEDS;i++){
    var p=PEDS[i];if(i>=n){p.on=false;continue;}
    if(!p.on||!p.id){p.on=true;var hh=hashStr('ped:'+i);p.si=(hh>>>2)%lines.length;p.id=lines[p.si].id;p.t=((i*0.29+0.07)%1);p.d=((hh>>>9)&1)?1:-1;}
    p.si=pickLine(p.id,p.si,lines,map);var s=lines[p.si];if(!s){p.on=false;continue;}
    var sp=(streetMode?20:10)+((i*5)%8);
    p.t+=p.d*sp*sec/Math.max(30,s.len);
    if(p.t>1){p.t=0;p.si=(p.si+1)%lines.length;p.id=lines[p.si].id;p.d=1;s=lines[p.si];}
    else if(p.t<0){p.t=1;p.si=(p.si+1)%lines.length;p.id=lines[p.si].id;p.d=-1;s=lines[p.si];}
    var dx=s.x2-s.x1,dy=s.y2-s.y1,ln=s.len||1;
    var x=s.x1+dx*p.t,y=s.y1+dy*p.t;
    if(!streetMode){var off=((i%2)?1:-1)*(3.4+(i%3));x+=(-dy/ln)*off;y+=(dx/ln)*off;}  /* 차도 옆 인도 */
    if(x<-8||x>t.w+8||y<-10||y>t.h+8)continue;               /* 화면 밖 스킵 */
    var bob=Math.sin(now/140+i*1.7)*0.6*cs;
    ctx.save();ctx.translate(x,y);ctx.scale(cs,cs);
    ctx.fillStyle='rgba(0,0,0,0.34)';ctx.beginPath();ctx.ellipse(0,1.2,2.4,1.1,0,0,6.2832);ctx.fill();
    ctx.fillStyle=p.col;ctx.fillRect(-1.25,-2.6+bob*0.2,2.5,3.4);
    ctx.fillStyle='#22303F';ctx.fillRect(-1.2,0.8,1.05,1.7);ctx.fillRect(0.15,0.8,1.05,1.7);
    ctx.fillStyle=lamp>0.4?'#E8C39E':'#F2C9A0';ctx.beginPath();ctx.arc(0,-3.5+bob*0.2,1.45,0,6.2832);ctx.fill();
    ctx.fillStyle='#2B2118';ctx.beginPath();ctx.arc(0,-3.9+bob*0.2,1.4,3.1416,6.2832);ctx.fill();
    ctx.restore();drawn++;
  }
  return drawn;
}

/* ── 날씨·계절 파티클(오브젝트 풀 48) ──────────────────────────────── */
var PS=[];for(var pii=0;pii<MAXP;pii++)PS.push({on:false,x:0,y:0,sz:0,d:0});
var PCOUNT={1:48,2:44,3:36,4:24,5:26};
function wxMode(wt,se){
  if(wt==='rain')return 1;if(wt==='snow')return 2;if(wt==='yellowdust')return 3;
  if(se==='spring')return 4;if(se==='autumn')return 5;return 0;
}
function initPart(mode,w,h){
  var n=PCOUNT[mode]||0,i;
  for(i=0;i<MAXP;i++){
    var p=PS[i];if(i>=n){p.on=false;continue;}
    p.on=true;var a=rnd(i*7+mode*31),b=rnd(i*13+mode*7),c=rnd(i*17+mode*3);
    p.x=a*(w+40)-20;p.y=b*(h+40)-20;p.d=c*6.2832;
    p.sz=mode===2?(2.2+c*2.5):mode===3?(2.6+c*2.0):mode===4?(2.6+c*1.7):(3.0+c*2.1);
  }
  S.pm=mode;S.pw=w;S.ph2=h;
}
function drawWeatherParticles(ctx,t,st,wx,wt,se,dt){
  var mode=wxMode(wt,se);
  if(!mode){S.pm=0;S.p=0;return 0;}
  if(S.pm!==mode||S.pw!==t.w||S.ph2!==t.h)initPart(mode,t.w,t.h);
  var sec=Math.min(0.05,dt/1000),w=t.w,h=t.h,tt=nowP()/1000,n=PCOUNT[mode],drawn=0,i;
  var key=mode===1?'rain':mode===2?'snow':mode===3?'dust':mode===4?'petal':'leaf',spr=SP(key);
  ctx.save();
  if(mode===1){ctx.fillStyle='rgba(92,124,164,0.09)';ctx.fillRect(0,0,w,h);}
  else if(mode===2){ctx.fillStyle='rgba(230,240,255,0.06)';ctx.fillRect(0,0,w,h);}
  else if(mode===3){ctx.fillStyle='rgba(207,170,90,0.09)';ctx.fillRect(0,0,w,h);}
  for(i=0;i<n;i++){
    var p=PS[i];if(!p.on)continue;
    if(mode===1){
      var vy=520+((i%5)*82);p.y+=vy*sec;p.x-=vy*0.17*sec;
      if(p.y>h+22){p.y=-20;p.x=((p.x+((i*53+17)%(w+44)))+w+44)%(w+44)-20;}
      if(p.x<-22)p.x+=w+44;
      if(p.y<-24||p.x>w+26)continue;
      var ln=11+((i*3)%8);ctx.globalAlpha=0.66+((i&1)*0.14);ctx.drawImage(spr,p.x-2.2,p.y-ln,4.4,ln);
    }else if(mode===2){
      p.y+=(24+((i%4)*11))*sec;p.x+=Math.sin(tt*0.7+p.d)*13*sec;
      if(p.y>h+10){p.y=-10;p.x=((p.x+((i*41+7)%(w+20)))+w+20)%(w+20)-10;}
      if(p.x<-10)p.x+=w+20;else if(p.x>w+10)p.x-=w+20;
      if(p.y<-12)continue;
      var s2=p.sz;ctx.globalAlpha=0.58+((i%3)*0.13);ctx.drawImage(spr,p.x-s2,p.y-s2,s2*2,s2*2);
    }else if(mode===3){
      p.y+=(7+((i%3)*4))*sec;p.x+=Math.sin(tt*0.5+p.d)*9*sec;
      if(p.y>h+8){p.y=-8;p.x=((p.x+((i*29+11)%(w+16)))+w+16)%(w+16)-8;}
      if(p.x<-8)p.x+=w+16;else if(p.x>w+8)p.x-=w+16;
      if(p.y<-10)continue;
      var s3=p.sz;ctx.globalAlpha=0.28;ctx.drawImage(spr,p.x-s3,p.y-s3,s3*2,s3*2);
    }else{
      var leaf=(mode===5);p.y+=((leaf?30:22)+((i%4)*9))*sec;
      p.x+=(Math.sin(tt*(leaf?1.1:0.9)+p.d)*(leaf?30:24)+(leaf?-18:-14))*sec;
      if(p.y>h+10){p.y=-10;p.x=((p.x+((i*37+5)%(w+20)))+w+20)%(w+20)-10;}
      if(p.x<-10)p.x+=w+20;else if(p.x>w+10)p.x-=w+20;
      if(p.y<-12)continue;
      var s4=p.sz;ctx.globalAlpha=0.86;ctx.drawImage(spr,p.x-s4,p.y-s4*0.72,s4*2,s4*1.44);
    }
    drawn++;
  }
  ctx.restore();ctx.globalAlpha=1;S.pm=mode;return drawn;
}

/* ── 오픈월드 지도 드로잉(정적 지도 위·마커 아래) ──────────────────── */
function drawMap(ctx,t){
  if(!S.on||!ctx||!t)return;
  if(!isWorldTab())return;
  var st=ST();if(!st||!st.player)return;
  var t0=nowP(),dt=S.lt?Math.min(120,t0-S.lt):16;S.lt=t0;
  var hr=hourOf(st);
  var ph=MAP.rpgTimePhase?MAP.rpgTimePhase(st):{id:'day',lamp:0,hour:hr};
  var wx=null;try{wx=root.RW_SIM&&root.RW_SIM.weatherOf?root.RW_SIM.weatherOf(st):null;}catch(e){}
  var wt=(wx&&wx.type)||'clear';var se=(wx&&wx.season)||seasonOf(st);
  S.hour=hr;S.phase=ph.id;S.weather=wt;S.season=se;
  drawTint(ctx,t,ph);
  if(S.reduce){S.p=0;S.cars=0;S.peds=0;S.lights=0;S.pl=0;S.frames++;return;}
  var lamp=ph.lamp||0;
  var rc=(t.scale>=LOD_ROADS)?roadCache(t,st,t0):null;
  if(lamp>0.05){
    if(rc)drawRoadLamps(ctx,t,rc.roads,lamp,t0);
    drawPlaceLights(ctx,t,st,hr,lamp,t0);
  }else{S.lights=0;S.pl=0;}
  if(rc){
    S.cars=drawCars(ctx,t,rc,hr,rc.urban,lamp,dt,t0);
    var streetMode=(t.scale>=LOD_STREET&&rc.streets.length>0);
    var lines=streetMode?rc.streets:rc.roads;
    S.peds=drawPeds(ctx,t,lines,rc.map,rc,hr,rc.urban,streetMode,lamp,dt,t0);
  }else{S.cars=0;S.peds=0;}
  S.p=drawWeatherParticles(ctx,t,st,wx,wt,se,dt);
  S.frames++;S.ms=Math.round((nowP()-t0)*10)/10;
}
function liveMap(){
  if(!baseOk()||MAP.mode!=='map'||interiorNow())return false;
  var st=ST();if(!st||!st.player)return false;
  var hr=hourOf(st),wx=null;try{wx=root.RW_SIM&&root.RW_SIM.weatherOf?root.RW_SIM.weatherOf(st):null;}catch(e){}
  if(wxMode((wx&&wx.type)||'clear',(wx&&wx.season)||seasonOf(st)))return true;   /* 파티클 있음 */
  var sc=(MAP.view&&MAP.view.scale)||0;
  if(sc>=LOD_ROADS)return true;                                                   /* 차량·보행자 */
  var ph=MAP.rpgTimePhase?MAP.rpgTimePhase(st):null;if(ph&&ph.lamp>0.05&&sc>=520000)return true;
  return false;
}
function liveRpg(nowMs){
  if(!baseOk()||MAP.mode!=='rpg'||interiorNow())return false;
  if(S.rSlow&&nowMs&&(nowMs-(S.rpgAt||0))<32)return false;                        /* 느린 기기: 30fps 강하 */
  return true;
}
function noteRpg(ms){
  if(!(ms>=0))return;S.rms=S.rms?S.rms*0.9+ms*0.1:ms;S.rSlow=S.rms>7.5;S.rpgAt=nowP();
  S.frames++;
}
function kick(){
  try{if(MAP&&MAP._active&&MAP.wake&&wantWake())MAP.wake();}catch(e){}
}
function wantWake(){try{return liveMap()||liveRpg(nowP());}catch(e){return false;}}

/* ── RPG 동네: 영업 상태(닫힌 가게 소등) — engine-season.js 공개 훅만 래핑 ── */
function closeInfo(layout,phase){
  var h=(phase&&phase.hour!=null)?phase.hour:hourOf(ST());
  var z=layout.zoning;var ck=Math.floor(h*4)+'|'+((z&&z._zSig)||'')+'|'+(layout.regionId||'');
  if(layout._lwcKey===ck)return layout._lwc;
  var closed=[],i;
  function chk(b,key){if(!b)return;if(openLvl(key,h)<0.2)closed.push(b);}
  var B=layout.buildings||[];for(i=0;i<B.length;i++){if(B[i].kind==='home')continue;chk(B[i],B[i].kind);}
  var A=layout.amenities||[];for(i=0;i<A.length;i++){chk(A[i],A[i].kind);}
  if(z&&z.plots){var P=z.plots;for(i=0;i<P.length;i++){if(!P[i].typeId)continue;chk(P[i],P[i].typeId);}}
  layout._lwcKey=ck;layout._lwc={closed:closed,h:h};
  return layout._lwc;
}
function withClosed(layout,phase,fn){
  var info=closeInfo(layout,phase),cl=info.closed,i,rest=[];
  for(i=0;i<cl.length;i++){var b=cl[i];rest.push([b,b._noirSign,b._noirFade,b._lwC]);b._lwC=1;b._noirSign=null;b._noirFade=true;}
  try{return fn();}finally{for(i=0;i<rest.length;i++){var r=rest[i];r[0]._noirSign=r[1];r[0]._noirFade=r[2];r[0]._lwC=r[3];}}
}
function closedLamp(item){
  if(!item||item.kind==='home')return 0;
  var st=ST();if(!st)return 0;
  var ph=MAP.rpgTimePhase?MAP.rpgTimePhase(st):null;if(!ph)return 0;
  var lamp=ph.lamp||0;if(lamp<=0.05)return 0;
  var hr=(ph.hour!=null)?ph.hour:hourOf(st);
  var key=item.kind||item.typeId;if(!key)return 0;
  return openLvl(key,hr)<0.2?lamp:0;
}
/* 닫힌 건물 딤: 건물을 오프스크린에 한 번 원본 그대로 그린 뒤 source-atop 로 어둡게 합성해 캐시.
   → 스프라이트 알파 실루엣에만 정확히 깔리고(사각 경계 0), 프레임마다 drawImage 1회만 한다. */
var DIMW=(typeof WeakMap!=='undefined')?new WeakMap():null;
var DIM_PAD=10;
function dimBuild(A,orig,b,st,sc,m,ox,oy,x0,y0,W,H,a){
  var cv=null;try{cv=root.document?root.document.createElement('canvas'):null;}catch(eDc){return null;}
  if(!cv)return null;
  cv.width=W;cv.height=H;
  var g=null;try{g=cv.getContext('2d');}catch(eDg){return null;}
  if(!g)return null;
  try{
    g.setTransform(sc,0,0,sc,m.e-ox,m.f-oy);
    orig.call(A,g,b,st);
    g.setTransform(1,0,0,1,0,0);
    g.globalCompositeOperation='source-atop';
    g.fillStyle='rgba(7,12,28,'+a.toFixed(2)+')';
    g.fillRect(0,0,W,H);
    g.globalCompositeOperation='source-over';
  }catch(eD){try{cv.width=0;cv.height=0;}catch(eD2){}return null;}
  return cv;
}
function dimEntry(ctx,A,orig,b,st,lamp){
  var box=b._noirBox;if(!box)return null;
  var m=null;try{m=(ctx.getTransform?ctx.getTransform():null);}catch(eM){m=null;}
  if(!m||Math.abs(m.b)>1e-6||Math.abs(m.c)>1e-6||!(m.a>0.2)||Math.abs(m.a-m.d)>0.02)return null;
  var sc=m.a,a=clamp(0.2+0.36*lamp,0,0.6),ab=Math.round(a*100);
  var pad=DIM_PAD/sc;
  var x0=box.x-pad,y0=box.y-pad,x1=box.x+box.w+pad,y1=box.y+box.h+pad;
  var W=Math.max(1,Math.ceil((x1-x0)*sc)),H=Math.max(1,Math.ceil((y1-y0)*sc));
  var ox=Math.round(sc*x0+m.e),oy=Math.round(sc*y0+m.f);
  var key=(b._noirSprite||'')+'|'+W+'x'+H+'|'+ab+'|'+(box.flip?1:0)+'|'+(b.owner||'');
  var rec=DIMW?DIMW.get(b):b.__lwDim;
  if(rec&&rec.key===key&&rec.c&&rec.c.width===W&&rec.c.height===H&&(nowP()-(rec.t||0))<15000)return {c:rec.c,ox:ox,oy:oy};
  var cv=dimBuild(A,orig,b,st,sc,m,ox,oy,x0,y0,W,H,a);
  if(!cv)return null;
  rec={key:key,c:cv,t:nowP()};if(DIMW){try{DIMW.set(b,rec);}catch(eWm){b.__lwDim=rec;}}else b.__lwDim=rec;
  S.dimBuilds=(S.dimBuilds||0)+1;
  return {c:cv,ox:ox,oy:oy};
}
function dimDraw(A,orig,ctx,b,st){
  if(!S.on||!b||!ctx)return orig.call(A,ctx,b,st);
  var lamp=closedLamp(b);if(!lamp)return orig.call(A,ctx,b,st);
  if(A.isConstructing&&A.isConstructing(b))return orig.call(A,ctx,b,st);
  if(!b._noirBox)return orig.call(A,ctx,b,st);   /* 첫 프레임: 원본이 박스 좌표를 기록 → 다음 프레임부터 캐시 딤 */
  var dc=null;try{dc=dimEntry(ctx,A,orig,b,st,lamp);}catch(eE){dc=null;}
  if(dc){
    try{
      ctx.save();ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(dc.c,dc.ox,dc.oy);
      ctx.restore();
    }catch(eB){try{ctx.restore();}catch(eR){}return orig.call(A,ctx,b,st);}
    S.shaded=(S.shaded||0)+1;
    return;
  }
  return orig.call(A,ctx,b,st);
}
function wrapArt(){
  var A=root.RW_TOWN_ART;if(!A||A.__lwWrap)return;if(typeof A.drawLights!=='function'||typeof A.drawWeatherWorld!=='function')return;
  A.__lwWrap=1;
  var oL=A.drawLights,oW=A.drawWeatherWorld,oB=A.drawBuilding,oP=A.drawPlotBuilding,oBg=A.begin;
  if(typeof oBg==='function')A.begin=function(){S.shaded=0;return oBg.apply(this,arguments);};
  if(typeof oB==='function')A.drawBuilding=function(ctx,b,st){return dimDraw(A,oB,ctx,b,st);};
  if(typeof oP==='function')A.drawPlotBuilding=function(ctx,b,st){return dimDraw(A,oP,ctx,b,st);};
  A.drawLights=function(ctx,layout,view,phase,st,litList){
    if(!S.on||!layout||!phase||!layout.buildings||(phase.lamp||0)<=0.05)return oL.apply(this,arguments);
    var self=this,args=arguments;
    return withClosed(layout,phase,function(){
      var fl=litList;
      if(litList&&litList.length){fl=[];for(var i=0;i<litList.length;i++){var it=litList[i];var b=(it&&it.plot)?it.plot:it;if(b&&b._lwC)continue;fl.push(it);}}
      return oL.call(self,ctx,layout,view,phase,st,fl);
    });
  };
  A.drawWeatherWorld=function(ctx,layout,view,phase,st,weather,season){
    if(!S.on||!layout||!layout.buildings)return oW.apply(this,arguments);
    var self=this,args=arguments;
    return withClosed(layout,phase,function(){return oW.apply(self,args);});
  };
}

/* ── 토글·초기화 ───────────────────────────────────────────────────── */
function setOn(v){
  S.on=!!v;try{root.localStorage.setItem(KEY,S.on?'1':'0');}catch(e){}
  if(!S.on){
    try{MAP.pause&&MAP.pause();}catch(e){}
    try{if(MAP._active&&MAP.invalidate)MAP.invalidate();if(MAP._active&&MAP.draw)MAP.draw();}catch(e){}
    try{if(MAP._active&&MAP.resume)MAP.resume();}catch(e){}
  }else{
    try{if(MAP._active&&MAP.invalidate)MAP.invalidate();if(MAP._active&&MAP.wake)MAP.wake();}catch(e){}
  }
  return S.on;
}
function onVis(){
  try{S.hidden=!!(root.document&&root.document.hidden);}catch(e){}
  if(S.hidden){try{MAP.pause&&MAP.pause();}catch(e){}}
  else{try{if(MAP&&MAP._active&&MAP.wake)MAP.wake();}catch(e){}}
}
wrapArt();
try{if(root.document&&root.document.addEventListener)root.document.addEventListener('visibilitychange',onVis);}catch(e){}
MAP.__living=drawMap;

var LW=root.RW_LIVING={
  version:'living-v1',KEY:KEY,
  isOn:function(){return S.on;},
  setOn:setOn,
  toggle:function(){return setOn(!S.on);},
  drawMap:drawMap,liveMap:liveMap,liveRpg:liveRpg,noteRpg:noteRpg,kick:kick,wantWake:wantWake,
  openLvl:openLvl,
  state:function(){return{on:S.on,reduce:S.reduce,hidden:S.hidden,phase:S.phase,hour:Math.round(S.hour*10)/10,weather:S.weather,season:S.season,particles:S.p,cars:S.cars,peds:S.peds,lights:S.lights,places:S.pl,shaded:S.shaded||0,dimBuilds:S.dimBuilds||0,frames:S.frames,ms:S.ms||0,liveMap:liveMap(),liveRpg:liveRpg(nowP()),rSlow:S.rSlow,rms:Math.round(S.rms*100)/100,pm:S.pm,urban:S.rc?S.rc.urban:null,segments:S.rc?S.rc.roads.length:0,streets:S.rc?S.rc.streets.length:0};},
  _S:S,_sprites:SPR
};
})(typeof window!=='undefined'?window:this);
