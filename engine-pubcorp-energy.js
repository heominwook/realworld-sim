                                                                                           
                                                                                                                    
                                                                                     
                                                                                         
                                                                                                                                 
   
(function(root){
'use strict';
var VERSION='B215-1.0.0';
function SIM(){return root.RW_SIM||null;}
function INT(){var s=SIM();return (s&&s._int)||{};}
function CL(v,a,b){return Math.max(a,Math.min(b,v));}
function R1(v){return Math.round(v*10)/10;}
function R2(v){return Math.round(v*100)/100;}
function NUM(v,d){return (typeof v==='number'&&isFinite(v))?v:d;}
function DAY(){var i=INT();return i.DAY_MIN||1440;}
function fmtW(v){var i=INT();return i.fmtWonX?i.fmtWonX(v):(Math.round(v/10000)+'만원');}
function feed(s,t,k){var i=INT();if(i.pushFeed){try{i.pushFeed(s,t,k);return;}catch(e){}}}
function ledger(s,k,t,a){var i=INT();if(i.ledgerAdd){try{i.ledgerAdd(s,k,t,a,false,[{k:k,t:t,a:a}]);}catch(e){}}}
function pi(s){try{var sim=SIM();if(sim&&sim.priceIndexOf)return sim.priceIndexOf(s);}catch(e){}var e=s&&s.econ;return (e&&typeof e.priceIndex==='number'&&isFinite(e.priceIndex)&&e.priceIndex>0)?e.priceIndex:1;}
function priceOf(s,v){var i=INT();try{if(i.priceOf)return i.priceOf(s,v);}catch(e){}return Math.round(v*pi(s));}
function dtOf(clock){var sim=SIM();try{return sim&&sim.dt?sim.dt(clock):null;}catch(e){return null;}}
function esc(t){return String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

                                                                    
var ORG_ORDER=['kepco','kwater','kogas','knoc'];
var ORGS={
 kepco:{id:'kepco',name:'한국전력공사',short:'한전',icon:'⚡',en:'KEPCO'},
 kwater:{id:'kwater',name:'한국수자원공사',short:'수자원공사',icon:'💧',en:'K-water'},
 kogas:{id:'kogas',name:'한국가스공사',short:'가스공사',icon:'🔥',en:'KOGAS'},
 knoc:{id:'knoc',name:'한국석유공사',short:'석유공사',icon:'🛢️',en:'KNOC'}
};
function isOrgJob(id){return ORG_ORDER.indexOf(String(id||''))>=0;}
function catOverride(jobId){return isOrgJob(jobId)?'agency':null;}

                                         
var GRADES=[
 {id:'S',min:88,rate:0.15,label:'탁월'},
 {id:'A',min:76,rate:0.10,label:'우수'},
 {id:'B',min:62,rate:0.06,label:'양호'},
 {id:'C',min:48,rate:0.03,label:'보통'},
 {id:'D',min:34,rate:0.01,label:'미흡'},
 {id:'E',min:0,rate:0.00,label:'아주 미흡'}
];
function gradeOf(score){
 var sc=CL(Math.floor(NUM(score,50)),0,100);
 var g=GRADES[GRADES.length-1];
 for(var i=0;i<GRADES.length;i++){if(sc>=GRADES[i].min){g=GRADES[i];break;}}
 return {id:g.id,label:g.label,rate:g.rate,min:g.min,score:sc};
}

                                                                          
var JOB_DEFS=[
{id:'kepco',name:'한국전력공사 (KEPCO · 송배전·전력수급)',cat:'공공기관',publicExam:true,kcalPerHour:22,
 req:{minAge:19,edu:'high',stats:{knowledge:52}},
 majors:['ee','mech','nuclear','business','economics','industrial','environment','college_electric'],
 events:[],
 ranks:[
  {name:'신입사원 (NCS 공채 · 송배전 현장)',salary:3700000,months:24},
  {name:'대리 (지사 설비·전력수급)',salary:4550000,months:36},
  {name:'과장 (요금·계통운영)',salary:5750000,months:42,perk:'전기요금 조정·계통연계·수급 경보 대응'},
  {name:'처장 (본부장 — 송배전·경영기획)',salary:7600000,months:48,perk:'송배전망 투자·한전채/적자 관리·경영평가 총괄'},
  {name:'상임이사 (배전·영업 총괄)',salary:9800000,months:48,perk:'전사 요금·투자 의사결정'},
  {name:'사장 (기관장)',salary:13500000,months:null,perk:'공기업 경영 총괄 — 전력요금·투자·에너지 정책 결정'}
 ],
 desc:'신입사원→대리→과장→처장→상임이사→사장 · NCS 공채 · 송배전망 증설·산업용/주택용 전기요금 조정·전력수급 경보 대응·원자력/재생에너지 계통연계·누적적자/한전채 관리'},
{id:'kwater',name:'한국수자원공사 (K-water · 댐·광역상수도)',cat:'공공기관',publicExam:true,kcalPerHour:22,
 req:{minAge:19,edu:'high',stats:{knowledge:50}},
 majors:['civil','environment','earth','urban','arch_eng','business','economics','public_admin','agri'],
 events:[],
 ranks:[
  {name:'신입사원 (NCS 공채 · 댐·정수장)',salary:3650000,months:24},
  {name:'대리 (지사 수자원관리)',salary:4500000,months:36},
  {name:'과장 (댐운영·수도사업)',salary:5700000,months:42,perk:'댐 건설·방류·광역상수도 요금·가뭄/홍수 대응'},
  {name:'처장 (지역본부장)',salary:7550000,months:48,perk:'친수구역(수변도시) 개발·수력발전 사업 총괄'},
  {name:'상임이사 (수자원·환경 총괄)',salary:9750000,months:48,perk:'전사 수자원·방재 투자 의사결정'},
  {name:'사장 (기관장)',salary:13400000,months:null,perk:'공기업 경영 총괄 — 댐·수도·친수구역 정책 결정'}
 ],
 desc:'신입사원→대리→과장→처장→상임이사→사장 · NCS 공채 · 다목적댐 건설/방류·광역상수도 요금·친수구역(수변도시) 개발·가뭄/홍수 방재·수력발전'},
{id:'kogas',name:'한국가스공사 (KOGAS · LNG 도입·주배관망)',cat:'공공기관',publicExam:true,kcalPerHour:23,
 req:{minAge:19,edu:'high',stats:{knowledge:52}},
 majors:['chemical_eng','ee','mech','industrial','economics','business','intl_trade','environment'],
 events:[],
 ranks:[
  {name:'신입사원 (NCS 공채 · LNG기지·배관)',salary:3750000,months:24},
  {name:'대리 (LNG 도입·수급)',salary:4600000,months:36},
  {name:'과장 (도입계약·도매요금)',salary:5800000,months:42,perk:'해외 LNG 장기 도입계약·도매요금 조정'},
  {name:'처장 (본부장 — 배관망·비축기지)',salary:7650000,months:48,perk:'주배관망 확장·LNG 비축기지·해외 자원개발 지분 총괄'},
  {name:'상임이사 (가스사업 총괄)',salary:9850000,months:48,perk:'전사 가스 도입·요금 의사결정'},
  {name:'사장 (기관장)',salary:13500000,months:null,perk:'공기업 경영 총괄 — LNG 도입·가스요금 정책 결정'}
 ],
 desc:'신입사원→대리→과장→처장→상임이사→사장 · NCS 공채 · 해외 LNG 장기 도입계약·주배관망 확장·LNG 비축기지·도매요금 조정·해외 자원개발 지분'},
{id:'knoc',name:'한국석유공사 (KNOC · 비축유·유전)',cat:'공공기관',publicExam:true,kcalPerHour:23,
 req:{minAge:19,edu:'high',stats:{knowledge:50}},
 majors:['earth','chemical_eng','ee','mech','industrial','economics','business','intl_trade','materials'],
 events:[],
 ranks:[
  {name:'신입사원 (NCS 공채 · 비축기지·유전)',salary:3750000,months:24},
  {name:'대리 (비축·수급관리)',salary:4600000,months:36},
  {name:'과장 (비축유·시추사업)',salary:5800000,months:42,perk:'전략비축유 비축/방출·유가 급등락 대응'},
  {name:'처장 (본부장 — 해외사업·유통)',salary:7650000,months:48,perk:'동해/해외 유전 시추·석유제품 유통 안정 총괄'},
  {name:'상임이사 (석유사업 총괄)',salary:9850000,months:48,perk:'전사 비축·시추·지분 투자 의사결정'},
  {name:'사장 (기관장)',salary:13500000,months:null,perk:'공기업 경영 총괄 — 비축유·유가 안정·에너지 안보 정책 결정'}
 ],
 desc:'신입사원→대리→과장→처장→상임이사→사장 · NCS 공채 · 전략비축유 비축/방출·동해/해외 유전 시추·석유제품 유통 안정·유가 급등락 대응'}
];

                                 
function A(id,label,perf,o){o=o||{};return {id:id,label:label,perf:perf,hours:o.hours||2,pay:o.pay||0,know:o.know||0,stress:o.stress==null?3:o.stress,fatigue:o.fatigue==null?5:o.fatigue,stat:o.stat||null,risk:o.risk||0,incident:o.incident||''};}
var ACTS={
 kepco:[A('grid','⚡ 송배전 설비 점검',9,{stress:4,know:0.3,risk:0.03,incident:'정전 복구 현장 — 안전 점검'}),A('substation','🔌 변전소·배전선로 순시',8,{stress:5,fatigue:6}),A('night','🌙 야간 전력수급 당직',11,{hours:3,pay:1.5,stress:8}),A('study','📚 전력계통·전기안전 교육',4,{know:0.8,stress:1})],
 kwater:[A('dam','💧 댐·정수장 안전점검',9,{stress:4,know:0.3,risk:0.03,incident:'수문·사면 이상 — 긴급 점검'}),A('survey','📐 하천·수변구역 측량',8,{stress:5}),A('night','🌙 홍수기 비상근무',11,{hours:3,pay:1.5,stress:8,risk:0.04,incident:'집중호우 — 비상 방류 판단'}),A('study','📚 수자원·수질 관리 교육',4,{know:0.8,stress:1})],
 kogas:[A('pipe','🔥 주배관망 안전점검',9,{stress:4,know:0.3,risk:0.04,incident:'가스 누출 점검 — 긴급 감압'}),A('lngbase','❄️ LNG 생산기지 운영',8,{stress:5}),A('night','🌙 가스 수급 당직',11,{hours:3,pay:1.5,stress:8}),A('study','📚 가스설비·안전 교육',4,{know:0.8,stress:1})],
 knoc:[A('site','🛢️ 비축기지·유전 현장점검',9,{stress:4,know:0.3,risk:0.03,incident:'저유소 유증기 — 화재예방 조치'}),A('oilinfo','📊 유가·수급 분석',8,{know:0.4,stress:3}),A('night','🌙 유가 급등락 대응 당직',11,{hours:3,pay:1.5,stress:8}),A('study','📚 석유개발·비축 교육',4,{know:0.8,stress:1})]
};
function actsFor(jobId){var a=ACTS[jobId];if(!a)return null;return a.slice();}

                                                                                    
function PW(o){
 return Object.assign({jobs:[o.job],cat:'agency',__adltOff:false,legal:true,once:false,risk:{corruption:0,expose:0},effects:[],handler:'pce215',hargs:[{k:'pce',op:o.op||o.id}],target:'none'},o);
}
var POWERS=[
                   
 PW({id:'kepco.field',job:'kepco',minRank:0,directRank:0,name:'송배전 설비 현장점검',icon:'⚡',desc:'안전지수 +3 · 경영평가 점수 +0.8 · 실적 +6 · 스트레스 +3',cdDays:14,effects:[{k:'perf',v:6},{k:'stress',v:3}],op:'kepco_field'}),
 PW({id:'kepco.grid',job:'kepco',minRank:1,directRank:3,approvalLabel:'처장',name:'송배전망 증설·계통 보강',icon:'🔌',desc:'전력 예비율 +1.5%p · 경영평가 +3.2 · 부채 +0.25조원 · 반도체 업종 +0.3% (60일) · 실적 +10',cdDays:120,effects:[{k:'perf',v:10}],op:'kepco_grid'}),
 PW({id:'kepco.renew',job:'kepco',minRank:1,directRank:2,approvalLabel:'과장',name:'재생에너지 계통연계 확대',icon:'🌞',desc:'재생 비중 +2.5 · 예비율 +0.6%p · 경영평가 +2.2 · 내 구역 지지율 +1 · 실적 +8',cdDays:90,effects:[{k:'perf',v:8}],op:'kepco_renew'}),
 PW({id:'kepco.alert',job:'kepco',minRank:1,directRank:1,name:'전력수급 경보 대응(수요관리)',icon:'🚨',desc:'예비율 +2.2%p · 경영평가 +(예비율 8% 미만 시 +2.0 / 평시 +0.6) · 실적 +8 · 스트레스 +5',cdDays:30,effects:[{k:'perf',v:8},{k:'stress',v:5}],op:'kepco_alert'}),
 PW({id:'kepco.tariff_up',job:'kepco',minRank:2,directRank:4,approvalLabel:'상임이사',name:'산업용 전기요금 인상',icon:'💡',desc:'산업용 전기요금 지수 +0.04(상한 1.35) · 부채 −0.3조원 · 반도체·화학 업종 −0.6% (45일) · 내 구역 지지율 −1.2 · 실적 +8',cdDays:150,effects:[{k:'perf',v:8}],op:'kepco_tariff_up'}),
 PW({id:'kepco.tariff_cut',job:'kepco',minRank:2,directRank:4,approvalLabel:'상임이사',name:'전기요금 인하·동결',icon:'💡',desc:'산업용 전기요금 지수 −0.04(하한 0.85) · 내 구역 지지율 +1.2 · 부채 +0.35조원 · 반도체·화학 업종 +0.5% (45일) · 실적 +8',cdDays:150,effects:[{k:'perf',v:8}],op:'kepco_tariff_cut'}),
 PW({id:'kepco.debt',job:'kepco',minRank:3,directRank:3,name:'누적적자·한전채 관리(자구계획)',icon:'📉',desc:'부채 −0.8조원 · 경영평가 +2.6 · 실적 +10 · 스트레스 +5',cdDays:180,effects:[{k:'perf',v:10},{k:'stress',v:5}],op:'kepco_debt'}),
 PW({id:'kepco.president',job:'kepco',minRank:5,directRank:5,name:'전력 정책 총괄(사장)',icon:'🏛️',desc:'예비율 +2%p · 재생 +3 · 부채 −0.5조원 · 경영평가 +4.5 · 내 구역 지지율 +1 · 반도체 +0.4% (60일) · 물가 −0.05% · 실적 +15',cdDays:240,effects:[{k:'perf',v:15}],op:'kepco_president'}),
                    
 PW({id:'kwater.field',job:'kwater',minRank:0,directRank:0,name:'댐·정수장 안전점검',icon:'💧',desc:'안전지수 +3 · 경영평가 +0.8 · 실적 +6 · 스트레스 +3',cdDays:14,effects:[{k:'perf',v:6},{k:'stress',v:3}],op:'kwater_field'}),
 PW({id:'kwater.dam',job:'kwater',minRank:1,directRank:3,approvalLabel:'처장',name:'다목적댐 건설·증고',icon:'🏗️',desc:'댐 저수지수 +4%p · 홍수위험 −5 · 경영평가 +3.2 · 부채 +0.3조원 · 실적 +10',cdDays:150,effects:[{k:'perf',v:10}],op:'kwater_dam'}),
 PW({id:'kwater.release',job:'kwater',minRank:1,directRank:1,name:'댐 방류·홍수 조절',icon:'🌊',desc:'홍수위험 −14 · 저수지수 −3%p · 내 구역 지지율 +1.2 · 경영평가 +1.5(홍수위험 60↑ 시 +2.5) · 실적 +8',cdDays:30,effects:[{k:'perf',v:8}],op:'kwater_release'}),
 PW({id:'kwater.drought',job:'kwater',minRank:1,directRank:1,name:'가뭄 대응(비상급수·저수지 준설)',icon:'🏜️',desc:'저수지수 +2.5%p · 가뭄지수 −8 · 경영평가 +1.2(저수지수 45 미만 시 +1.8) · 실적 +8 · 스트레스 +4',cdDays:45,effects:[{k:'perf',v:8},{k:'stress',v:4}],op:'kwater_drought'}),
 PW({id:'kwater.tariff_up',job:'kwater',minRank:2,directRank:4,approvalLabel:'상임이사',name:'광역상수도 요금 인상',icon:'🚰',desc:'광역상수도 요금 지수 +0.04(상한 1.35) · 부채 −0.15조원 · 내 구역 지지율 −1 · 농업·식품·건설 원가↑ · 실적 +8',cdDays:150,effects:[{k:'perf',v:8}],op:'kwater_tariff_up'}),
 PW({id:'kwater.tariff_cut',job:'kwater',minRank:2,directRank:4,approvalLabel:'상임이사',name:'광역상수도 요금 인하',icon:'🚰',desc:'광역상수도 요금 지수 −0.04(하한 0.80) · 내 구역 지지율 +1.2 · 부채 +0.2조원 · 농업·식품·건설 원가↓ · 실적 +8',cdDays:150,effects:[{k:'perf',v:8}],op:'kwater_tariff_cut'}),
 PW({id:'kwater.hydro',job:'kwater',minRank:2,directRank:2,name:'수력발전 증설',icon:'⚡',desc:'수력 비중 +2 · 전력 예비율 +0.8%p · 경영평가 +2.2 · 실적 +8',cdDays:120,effects:[{k:'perf',v:8}],op:'kwater_hydro'}),
 PW({id:'kwater.citydev',job:'kwater',minRank:3,directRank:3,name:'친수구역(수변도시) 개발',icon:'🏙️',desc:'대상 구역 개발 +1 · 지지율 +3 · 지가 ×1.04 · 세수 ×1.03 · 경영평가 +3 · 부채 +0.4조원 · 실적 +10',cdDays:180,target:'region',effects:[{k:'perf',v:10}],op:'kwater_citydev'}),
 PW({id:'kwater.president',job:'kwater',minRank:5,directRank:5,name:'수자원 정책 총괄(사장)',icon:'🏛️',desc:'저수지수 +5%p · 홍수위험 −8 · 가뭄 −15 · 경영평가 +4.5 · 내 구역 지지율 +1 · 부채 −0.3조원 · 실적 +15',cdDays:240,effects:[{k:'perf',v:15}],op:'kwater_president'}),
                   
 PW({id:'kogas.field',job:'kogas',minRank:0,directRank:0,name:'주배관망·LNG기지 점검',icon:'🔥',desc:'안전지수 +3 · 경영평가 +0.8 · 실적 +6 · 스트레스 +3',cdDays:14,effects:[{k:'perf',v:6},{k:'stress',v:3}],op:'kogas_field'}),
 PW({id:'kogas.lng_deal',job:'kogas',minRank:1,directRank:3,approvalLabel:'처장',name:'해외 LNG 장기 도입계약',icon:'🚢',desc:'계약 이행률 +8 · LNG 비축일수 +2일 · 도매요금 −0.02 · 경영평가 +3.0 · 부채 +0.2조원 · 실적 +10',cdDays:150,effects:[{k:'perf',v:10}],op:'kogas_lng_deal'}),
 PW({id:'kogas.pipeline',job:'kogas',minRank:1,directRank:2,approvalLabel:'과장',name:'주배관망 확장',icon:'🛢️',desc:'배관망 지수 +6 · 안전 +1.5 · 경영평가 +2.2 · 부채 +0.3조원 · 실적 +8',cdDays:120,effects:[{k:'perf',v:8}],op:'kogas_pipeline'}),
 PW({id:'kogas.stock',job:'kogas',minRank:1,directRank:1,name:'LNG 비축기지 추가 비축',icon:'❄️',desc:'LNG 비축일수 +3일(상한 40일) · 경영평가 +1.2(LNG 10일 미만 시 +1.6) · 실적 +8',cdDays:60,effects:[{k:'perf',v:8}],op:'kogas_stock'}),
 PW({id:'kogas.wholesale_up',job:'kogas',minRank:2,directRank:4,approvalLabel:'상임이사',name:'도매 가스요금 인상',icon:'💨',desc:'도매요금 지수 +0.04(상한 1.35) · 부채 −0.15조원 · 내 구역 지지율 −1 · 도시가스·화학 원가↑ · 실적 +8',cdDays:150,effects:[{k:'perf',v:8}],op:'kogas_wholesale_up'}),
 PW({id:'kogas.wholesale_cut',job:'kogas',minRank:2,directRank:4,approvalLabel:'상임이사',name:'도매 가스요금 인하·동결',icon:'💨',desc:'도매요금 지수 −0.04(하한 0.80) · 내 구역 지지율 +1.2 · 부채 +0.25조원 · 도시가스·화학 원가↓ · 실적 +8',cdDays:150,effects:[{k:'perf',v:8}],op:'kogas_wholesale_cut'}),
 PW({id:'kogas.overseas',job:'kogas',minRank:3,directRank:3,name:'해외 자원개발 지분 투자',icon:'🌍',desc:'해외 지분 +5 · 계약 이행률 +2 · 경영평가 +2.4 · 부채 +0.3조원 · 비리 +3 · 적발 5% · 실적 +10',cdDays:180,risk:{corruption:3,expose:0.05},effects:[{k:'perf',v:10}],op:'kogas_overseas'}),
 PW({id:'kogas.president',job:'kogas',minRank:5,directRank:5,name:'가스 정책 총괄(사장)',icon:'🏛️',desc:'계약 이행률 +10 · LNG 비축 +2일 · 도매요금 −0.02 · 경영평가 +4.5 · 부채 −0.2조원 · 내 구역 지지율 +1 · 실적 +15',cdDays:240,effects:[{k:'perf',v:15}],op:'kogas_president'}),
                   
 PW({id:'knoc.field',job:'knoc',minRank:0,directRank:0,name:'비축기지·유전 현장점검',icon:'🛢️',desc:'안전지수 +3 · 경영평가 +0.8 · 실적 +6 · 스트레스 +3',cdDays:14,effects:[{k:'perf',v:6},{k:'stress',v:3}],op:'knoc_field'}),
 PW({id:'knoc.explore',job:'knoc',minRank:1,directRank:3,approvalLabel:'처장',name:'해외·동해 유전 시추',icon:'⛏️',desc:'시추 지수 +8 · 공급능력 +15 · 경영평가 +2.6 · 부채 +0.3조원 · 적발 4% · 실적 +10',cdDays:150,risk:{corruption:0,expose:0.04},effects:[{k:'perf',v:10}],op:'knoc_explore'}),
 PW({id:'knoc.spr_fill',job:'knoc',minRank:1,directRank:1,name:'전략비축유 비축',icon:'📦',desc:'비축일수 +4일(상한 130일) · 경영평가 +1.2(비축 60일 미만 시 +1.6) · 실적 +8',cdDays:60,effects:[{k:'perf',v:8}],op:'knoc_spr_fill'}),
 PW({id:'knoc.spr_release',job:'knoc',minRank:1,directRank:3,approvalLabel:'처장',name:'전략비축유 방출(유가 안정)',icon:'🚨',desc:'비축일수 −8일 · 원유 선물 −2.5% (30일 하락압력) · 물가 −0.15% · 화학·철강 +0.5% · 내 구역 지지율 +1.2 · 경영평가 +2.6 · 비리 +2 · 적발 3% · 실적 +10',cdDays:120,risk:{corruption:2,expose:0.03},effects:[{k:'perf',v:10}],op:'knoc_spr_release'}),
 PW({id:'knoc.refine',job:'knoc',minRank:2,directRank:2,name:'석유제품 유통 안정(공급 확대)',icon:'🏭',desc:'공급능력 +10 · 유가안정 대응 +6 · 경영평가 +1.8 · 2차전지·에너지 +0.3% (30일) · 실적 +8',cdDays:60,effects:[{k:'perf',v:8}],op:'knoc_refine'}),
 PW({id:'knoc.price_guard',job:'knoc',minRank:2,directRank:2,name:'유가 급등락 대응(비축 조절)',icon:'📊',desc:'유가안정 대응 +8 · 원유 선물을 균형가($72) 쪽으로 2% 수렴 · 경영평가 +1.5 · 실적 +8',cdDays:90,effects:[{k:'perf',v:8}],op:'knoc_price_guard'}),
 PW({id:'knoc.overseas',job:'knoc',minRank:3,directRank:3,name:'해외 유전 지분 인수',icon:'🌍',desc:'해외 지분 +5 · 시추 +5 · 공급능력 +20 · 경영평가 +2.4 · 부채 +0.4조원 · 비리 +4 · 적발 6% · 실적 +10',cdDays:180,risk:{corruption:4,expose:0.06},effects:[{k:'perf',v:10}],op:'knoc_overseas'}),
 PW({id:'knoc.president',job:'knoc',minRank:5,directRank:5,name:'석유 정책 총괄(사장)',icon:'🏛️',desc:'비축 +6일 · 공급 +15 · 원유 선물 −1.0% · 유가안정 +10 · 경영평가 +4.5 · 내 구역 지지율 +1 · 실적 +15',cdDays:240,effects:[{k:'perf',v:15}],op:'knoc_president'})
];

                                                                           
function defaults(){
 return {
  v:215,build:VERSION,lastDay:'',monthKey:'',yearKey:'',lastPayKey:'',auditEventAt:0,alertLow:false,
  kepco:{score:66,safety:72,labor:70,audit:4,debt:8.4,tariff:1.00,reserve:13.0,renew:18,hydro:0},
  kwater:{score:67,safety:74,labor:72,audit:3,debt:1.2,water:72,drought:12,flood:18,tariff:1.00,hydro:8,dev:0},
  kogas:{score:65,safety:73,labor:68,audit:4,debt:2.6,lngDays:18,wholesale:1.00,pipe:100,stakes:22,contract:60},
  knoc:{score:63,safety:70,labor:70,audit:3,debt:3.1,sprDays:92,prod:100,guard:50,stakes:15,explore:30,releaseUntil:0},
  eval:{kepco:null,kwater:null,kogas:null,knoc:null},
  lastFeed:{}
 };
}
var LIMITS={
 kepco:{safety:[0,100],labor:[0,100],audit:[0,100],debt:[0,30],tariff:[0.85,1.35],reserve:[1,35],renew:[0,60]},
 kwater:{safety:[0,100],labor:[0,100],audit:[0,100],debt:[0,30],water:[0,100],drought:[0,100],flood:[0,100],tariff:[0.80,1.35],hydro:[0,40],dev:[0,99]},
 kogas:{safety:[0,100],labor:[0,100],audit:[0,100],debt:[0,30],lngDays:[0,40],wholesale:[0.80,1.35],pipe:[50,200],stakes:[0,100],contract:[0,100]},
 knoc:{safety:[0,100],labor:[0,100],audit:[0,100],debt:[0,30],sprDays:[30,130],prod:[0,200],guard:[0,100],stakes:[0,100],explore:[0,100]}
};
function clampOrg(id,o){
 var lim=LIMITS[id];if(!lim||!o)return o;
 Object.keys(lim).forEach(function(k){var v=NUM(o[k],lim[k][0]);o[k]=CL(v,lim[k][0],lim[k][1]);});
 o.score=CL(NUM(o.score,60),0,100);
 return o;
}
function ensure(s){
 if(!s||typeof s!=='object')return null;
 var d=defaults();
 if(!s.pce215||typeof s.pce215!=='object'||s.pce215.v!==215){s.pce215=d;}
 var st=s.pce215;
 ORG_ORDER.forEach(function(id){
  if(!st[id]||typeof st[id]!=='object')st[id]=d[id];
  Object.keys(d[id]).forEach(function(k){if(typeof st[id][k]!=='number'||!isFinite(st[id][k]))st[id][k]=d[id][k];});
  clampOrg(id,st[id]);
 });
 if(!st.eval||typeof st.eval!=='object')st.eval=d.eval;
 if(!st.lastFeed||typeof st.lastFeed!=='object')st.lastFeed={};
 ['lastDay','monthKey','yearKey','lastPayKey'].forEach(function(k){if(typeof st[k]!=='string')st[k]='';});
 if(typeof st.auditEventAt!=='number')st.auditEventAt=0;
 return st;
}

                                  
function targetScore(st,id){
 var t;
 if(id==='kepco'){var k=st.kepco;
  t=58+(k.safety-70)*0.18+(k.renew-18)*0.25+(k.reserve>=10?5:(k.reserve<5?-14:0))+(k.tariff>=0.95&&k.tariff<=1.12?4:0)-(k.debt>10?(k.debt-10)*1.5:0)-(k.audit*0.25)-(k.labor<60?(60-k.labor)*0.15:0);
 }else if(id==='kwater'){var w=st.kwater;
  t=58+(w.safety-70)*0.18+(w.water>=55?4:(w.water<45?-10:0))+(w.flood<60?3:-6)+(w.drought<30?2:0)+(w.hydro-8)*0.2+(w.tariff>=0.95&&w.tariff<=1.12?2:0)-w.debt*0.5-(w.audit*0.25)-(w.labor<60?(60-w.labor)*0.15:0);
 }else if(id==='kogas'){var g=st.kogas;
  t=58+(g.safety-70)*0.18+(g.lngDays>=15?5:(g.lngDays<8?-12:0))+(g.wholesale>=0.95&&g.wholesale<=1.10?4:0)+(g.pipe-100)*0.05+(g.contract-60)*0.1+(g.stakes-22)*0.08-g.debt*0.5-(g.audit*0.25)-(g.labor<60?(60-g.labor)*0.15:0);
 }else{var n=st.knoc;
  t=60+(n.safety-70)*0.18+(n.sprDays>=90?5:(n.sprDays<60?-12:0))+(n.prod-100)*0.05+(n.guard-50)*0.06+(n.stakes-15)*0.08+(n.explore-30)*0.05-n.debt*0.4-(n.audit*0.25)-(n.labor<60?(60-n.labor)*0.15:0);
 }
 return CL(t,5,97);
}

                   
var SEASON={
 kepcoReserve:[12,10,14,15,15,12,10,10,13,15,15,12],                       
 waterTarget:[62,60,64,66,68,80,92,90,78,70,64,60],
 lngDrain:[0.14,0.14,0.03,0.02,0.02,0.02,0.02,0.02,0.03,0.05,0.10,0.16],               
 floodTarget:[10,10,14,18,22,52,68,66,34,18,12,10]
};

                                                                       
                                    
var ELEC_SHARE={fac_semi:0.09,data_center:0.14,refinery:0.06,fac_chem:0.08,steel:0.08,fac_auto:0.04,battery:0.06,shipbuilding:0.03,automaker:0.05,fac_food:0.02,fac_logi:0.02,pharma:0.03,power_plant:0.03,grid_equipment:0.02,fac_logi:0.02,semiconductor:0.08};
                           
var WATER_SHARE={agri:0.10,smart_farm:0.10,ranch:0.06,healthfood:0.05,fac_food:0.05,restaurant:0.02,hansik:0.015,bunsik:0.012,chicken:0.012,food_nutrition:0,construction:0.025};
var FLOOD_TYPES={construction:1,interior_shop:1,architecture:0};
                               
var GAS_SHARE={city_gas:0.35,lng_terminal:0.10,power_plant:0.08,fac_chem:0.06,steel:0.04,fac_food:0.03,restaurant:0.02,fac_auto:0.015,battery:0.02};

function addCost(s,b,bt,rev){
 try{
  if(!s||!b||!bt||!(rev>0))return 0;
  var st=s.pce215;if(!st||st.v!==215)return 0;
  var t=String(bt.id||b.typeId||'');if(!t)return 0;
  var out=0;
  var eSh=ELEC_SHARE[t]||0;
  if(eSh>0){
   var k=st.kepco;var delta=CL(NUM(k.tariff,1)-1,-0.2,0.4);
   if(NUM(k.reserve,13)<5)delta+=0.06;                                               
   if(delta)out+=Math.round(rev*eSh*delta);
  }
  var wSh=WATER_SHARE[t]||0;
  if(wSh>0){
   var kw=st.kwater;
   var wd=CL(NUM(kw.water,72),0,100);
   if(wd<55)out+=Math.round(rev*wSh*((55-wd)/100)*0.8);                           
   out+=Math.round(rev*wSh*CL(NUM(kw.tariff,1)-1,-0.2,0.4)*0.5);                
   if(FLOOD_TYPES[t]&&NUM(kw.flood,18)>70)out+=Math.round(rev*0.02*((NUM(kw.flood,18)-70)/30));                    
  }
  var gSh=GAS_SHARE[t]||0;
  if(gSh>0){
   var g=st.kogas;
   out+=Math.round(rev*gSh*CL(NUM(g.wholesale,1)-1,-0.2,0.4));
   if(NUM(g.lngDays,18)<6)out+=Math.round(rev*gSh*0.08);                         
  }
  return out;
 }catch(e){return 0;}
}

                                                            
function oilDrift(s){
 try{
  var st=s&&s.pce215;if(!st||st.v!==215)return 0;
  var n=st.knoc,k=st.kogas;var d=0;
  if(s.clock<NUM(n.releaseUntil,0))d-=0.0022;                                       
  if(NUM(n.sprDays,92)>105)d-=0.0003;else if(NUM(n.sprDays,92)<55)d+=0.0006;
  if(k&&NUM(k.lngDays,18)<7)d+=0.0002;
  return CL(d,-0.004,0.004);
 }catch(e){return 0;}
}
function futMove(s,id,pct){
 try{
  var f=s.futures&&s.futures[id];if(!f||!(f.price>0))return 0;
  var old=f.price;
  f.price=Math.max(1,Math.round(old*(1+CL(pct,-0.15,0.15))*100)/100);
  if(!s._candleVolMult)s._candleVolMult={};s._candleVolMult['fu:'+id]=2.5;
  return R2(f.price-old);
 }catch(e){return 0;}
}
var _sectorCache=null,_sectorCacheLen=-1,_sectorCacheRef=null;
function sectorIds(s,sector){
 try{
  var sim=SIM();if(!sim||!sim.stockByIdIn||!s.stocks)return [];
  var keys=Object.keys(s.stocks);
  if(_sectorCacheRef===s.stocks&&_sectorCacheLen===keys.length&&_sectorCache)return _sectorCache[sector]||[];
  var map={};var lim=0;
  for(var i=0;i<keys.length&&lim<120;i++){
   var id=keys[i],m=s.stocks[id];if(!m||m.delisted||m.halted||!(m.price>0))continue;
   var d=null;try{d=sim.stockByIdIn(s,id);}catch(e){}
   if(!d||d.market!=='KR')continue;
   var sec=d.sector||'';if(!map[sec])map[sec]=[];
   if(map[sec].length<120)map[sec].push(id);
  }
  _sectorCache=map;_sectorCacheLen=keys.length;_sectorCacheRef=s.stocks;lim=1;
  return map[sector]||[];
 }catch(e){return[];}
}
function marketSector(s,sector,pct,days,label){
 try{
  var ids=sectorIds(s,sector);if(!ids.length)return 0;
  var cp=CL(pct,-0.05,0.05),now=s.clock||0,until=now+(days||30)*DAY(),n=0;
  if(!Array.isArray(s.stockHints))s.stockHints=[];
  for(var i=0;i<ids.length;i++){
   var id=ids[i],m=s.stocks[id];if(!m||!(m.price>0))continue;
   m.price=Math.max(1,Math.round(m.price*(1+cp)*100)/100);
   if(s.stockHints.length<80)s.stockHints.push({id:id,name:id,boost:cp,until:until,from:now,label:'B215 '+(label||'')});
   n++;
  }
  return n;
 }catch(e){return 0;}
}
function nudgePi(s,pct){
 try{var e=s.econ;if(!e||typeof e.priceIndex!=='number')return;var base=(e.currencyReform&&e.currencyReform.basePriceIndex)||1;e.priceIndex=CL(e.priceIndex*(1+pct),0.5*base,10*base);}catch(e){}
}
function addSupportOwned(s,v){
 try{
  var sim=SIM();var regs=null;
  if(sim&&typeof sim.ownedRegions==='function')regs=sim.ownedRegions(s);
  if(!regs||!regs.length){
   regs=[];var R=(root.RW_WORLD&&root.RW_WORLD.REGION_LIST)||[];
   for(var i=0;i<R.length;i++){var rs=s.regions&&s.regions[R[i].id];if(rs&&rs.owner==='me')regs.push(R[i]);}
  }
  if(!regs||!regs.length){var pr=s.player&&s.player.regionId;if(pr&&s.regions&&s.regions[pr])s.regions[pr].support=CL(NUM(s.regions[pr].support,50)+v,0,100);return 1;}
  for(var j=0;j<regs.length;j++){var rr=regs[j];var id=rr&&rr.id;var rg=s.regions&&s.regions[id];if(rg)rg.support=CL(NUM(rg.support,50)+v,0,100);}
  return regs.length;
 }catch(e){return 0;}
}

                                                                            
var OPS={
                  
 kepco_field:function(s,st){var k=st.kepco;k.safety=CL(k.safety+3,0,100);k.score=CL(k.score+0.8,0,100);return '안전지수 +3 · 경영평가 +0.8';},
 kepco_grid:function(s,st){var k=st.kepco;k.reserve=CL(k.reserve+1.5,1,35);k.debt=CL(k.debt+0.25,0,30);k.score=CL(k.score+3.2,0,100);k.safety=CL(k.safety+2,0,100);var n=marketSector(s,'반도체',0.003,60,'송배전망 증설');return '예비율 +1.5%p · 경영평가 +3.2 · 부채 +0.25조원'+(n?' · 반도체 '+n+'종 +0.3%':'');},
 kepco_renew:function(s,st){var k=st.kepco;k.renew=CL(k.renew+2.5,0,60);k.reserve=CL(k.reserve+0.6,1,35);k.score=CL(k.score+2.2,0,100);var n=addSupportOwned(s,1);return '재생 계통연계 +2.5 · 예비율 +0.6%p · 경영평가 +2.2 · 지지율 +1('+n+'개 구역)';},
 kepco_alert:function(s,st){var k=st.kepco;var low=k.reserve<8;var before=k.reserve;k.reserve=CL(k.reserve+2.2,1,35);var sc=low?2.0:0.6;k.score=CL(k.score+sc,0,100);return '예비율 '+R1(before)+'%→'+R1(k.reserve)+'% · 경영평가 +'+sc;},
 kepco_tariff_up:function(s,st){var k=st.kepco;var b=k.tariff;k.tariff=CL(k.tariff+0.04,0.85,1.35);var d=k.tariff-b;if(d<0.001)return '전기요금 지수 상한(1.35) 도달 — 인상 없음';k.debt=CL(k.debt-0.3,0,30);k.score=CL(k.score+1.5,0,100);addSupportOwned(s,-1.2);marketSector(s,'반도체',-0.006,45,'산업용 전기요금 인상');marketSector(s,'화학·철강·소재',-0.006,45,'산업용 전기요금 인상');return '산업용 전기요금 지수 '+R2(b)+'→'+R2(k.tariff)+' · 부채 −0.3조원 · 지지율 −1.2 · 반도체·화학 −0.6%';},
 kepco_tariff_cut:function(s,st){var k=st.kepco;var b=k.tariff;k.tariff=CL(k.tariff-0.04,0.85,1.35);var d=b-k.tariff;if(d<0.001)return '전기요금 지수 하한(0.85) 도달 — 인하 없음';k.debt=CL(k.debt+0.35,0,30);k.score=CL(k.score+0.5,0,100);addSupportOwned(s,1.2);marketSector(s,'반도체',0.005,45,'전기요금 인하');marketSector(s,'화학·철강·소재',0.005,45,'전기요금 인하');return '산업용 전기요금 지수 '+R2(b)+'→'+R2(k.tariff)+' · 지지율 +1.2 · 부채 +0.35조원 · 반도체·화학 +0.5%';},
 kepco_debt:function(s,st){var k=st.kepco;k.debt=CL(k.debt-0.8,0,30);k.score=CL(k.score+2.6,0,100);return '부채 −0.8조원 · 경영평가 +2.6';},
 kepco_president:function(s,st){var k=st.kepco;k.reserve=CL(k.reserve+2,1,35);k.renew=CL(k.renew+3,0,60);k.debt=CL(k.debt-0.5,0,30);k.score=CL(k.score+4.5,0,100);addSupportOwned(s,1);marketSector(s,'반도체',0.004,60,'전력 정책 총괄');nudgePi(s,-0.0005);return '예비율 +2%p · 재생 +3 · 부채 −0.5조원 · 경영평가 +4.5 · 물가 −0.05%';},
                   
 kwater_field:function(s,st){var w=st.kwater;w.safety=CL(w.safety+3,0,100);w.score=CL(w.score+0.8,0,100);return '안전지수 +3 · 경영평가 +0.8';},
 kwater_dam:function(s,st){var w=st.kwater;w.water=CL(w.water+4,0,100);w.flood=CL(w.flood-5,0,100);w.debt=CL(w.debt+0.3,0,30);w.score=CL(w.score+3.2,0,100);return '저수지수 +4%p · 홍수위험 −5 · 경영평가 +3.2 · 부채 +0.3조원';},
 kwater_release:function(s,st){var w=st.kwater;var hi=w.flood>=60;w.flood=CL(w.flood-14,0,100);w.water=CL(w.water-3,0,100);var sc=hi?2.5:1.5;w.score=CL(w.score+sc,0,100);var n=addSupportOwned(s,1.2);return '홍수위험 −14 · 저수지수 −3%p · 경영평가 +'+sc+' · 지지율 +1.2('+n+'개 구역)';},
 kwater_drought:function(s,st){var w=st.kwater;var bad=w.water<45;w.water=CL(w.water+2.5,0,100);w.drought=CL(w.drought-8,0,100);var sc=bad?1.8:1.2;w.score=CL(w.score+sc,0,100);return '저수지수 +2.5%p · 가뭄 −8 · 경영평가 +'+sc;},
 kwater_tariff_up:function(s,st){var w=st.kwater;var b=w.tariff;w.tariff=CL(w.tariff+0.04,0.80,1.35);if(b-w.tariff>=0)return '광역상수도 요금 상한(1.35) 도달 — 인상 없음';w.debt=CL(w.debt-0.15,0,30);w.score=CL(w.score+1.2,0,100);addSupportOwned(s,-1);return '광역상수도 요금 '+R2(b)+'→'+R2(w.tariff)+' · 부채 −0.15조원 · 지지율 −1';},
 kwater_tariff_cut:function(s,st){var w=st.kwater;var b=w.tariff;w.tariff=CL(w.tariff-0.04,0.80,1.35);if(w.tariff-b>=0)return '광역상수도 요금 하한(0.80) 도달 — 인하 없음';w.debt=CL(w.debt+0.2,0,30);w.score=CL(w.score+0.5,0,100);addSupportOwned(s,1.2);return '광역상수도 요금 '+R2(b)+'→'+R2(w.tariff)+' · 지지율 +1.2 · 부채 +0.2조원';},
 kwater_hydro:function(s,st){var w=st.kwater,k=st.kepco;w.hydro=CL(w.hydro+2,0,40);k.reserve=CL(k.reserve+0.8,1,35);w.score=CL(w.score+2.2,0,100);return '수력 비중 +2 · 전력 예비율 +0.8%p · 경영평가 +2.2';},
 kwater_citydev:function(s,st,pw,target){var w=st.kwater;var rg=target&&s.regions&&s.regions[target];if(!rg)return '대상 구역이 없습니다';rg.dev=CL(NUM(rg.dev,0)+1,0,99);rg.support=CL(NUM(rg.support,50)+3,0,100);rg.priceMult=CL(NUM(rg.priceMult,1)*1.04,0.2,5);rg.incomeMult=CL(NUM(rg.incomeMult,1)*1.03,0.2,5);w.dev=CL(w.dev+1,0,99);w.water=CL(w.water+1,0,100);w.debt=CL(w.debt+0.4,0,30);w.score=CL(w.score+3,0,100);return '친수구역 개발 — 개발 +1 · 지지율 +3 · 지가 ×1.04 · 세수 ×1.03 · 경영평가 +3 · 부채 +0.4조원';},
 kwater_president:function(s,st){var w=st.kwater;w.water=CL(w.water+5,0,100);w.flood=CL(w.flood-8,0,100);w.drought=CL(w.drought-15,0,100);w.debt=CL(w.debt-0.3,0,30);w.score=CL(w.score+4.5,0,100);addSupportOwned(s,1);return '저수지수 +5%p · 홍수위험 −8 · 가뭄 −15 · 경영평가 +4.5 · 지지율 +1';},
                  
 kogas_field:function(s,st){var g=st.kogas;g.safety=CL(g.safety+3,0,100);g.score=CL(g.score+0.8,0,100);return '안전지수 +3 · 경영평가 +0.8';},
 kogas_lng_deal:function(s,st){var g=st.kogas;g.contract=CL(g.contract+8,0,100);g.lngDays=CL(g.lngDays+2,0,40);var b=g.wholesale;g.wholesale=CL(g.wholesale-0.02,0.80,1.35);g.debt=CL(g.debt+0.2,0,30);g.score=CL(g.score+3.0,0,100);return '계약 이행률 +8 · LNG 비축 +2일 · 도매요금 '+R2(b)+'→'+R2(g.wholesale)+' · 경영평가 +3.0';},
 kogas_pipeline:function(s,st){var g=st.kogas;g.pipe=CL(g.pipe+6,50,200);g.safety=CL(g.safety+1.5,0,100);g.debt=CL(g.debt+0.3,0,30);g.score=CL(g.score+2.2,0,100);return '주배관망 지수 +6 · 안전 +1.5 · 경영평가 +2.2 · 부채 +0.3조원';},
 kogas_stock:function(s,st){var g=st.kogas;var low=g.lngDays<10;g.lngDays=CL(g.lngDays+3,0,40);var sc=low?1.6:1.2;g.score=CL(g.score+sc,0,100);return 'LNG 비축일수 '+R1(g.lngDays)+'일 · 경영평가 +'+sc;},
 kogas_wholesale_up:function(s,st){var g=st.kogas;var b=g.wholesale;g.wholesale=CL(g.wholesale+0.04,0.80,1.35);if(b-g.wholesale>=0)return '도매요금 상한(1.35) 도달 — 인상 없음';g.debt=CL(g.debt-0.15,0,30);g.score=CL(g.score+1.2,0,100);addSupportOwned(s,-1);return '도매 가스요금 '+R2(b)+'→'+R2(g.wholesale)+' · 부채 −0.15조원 · 지지율 −1';},
 kogas_wholesale_cut:function(s,st){var g=st.kogas;var b=g.wholesale;g.wholesale=CL(g.wholesale-0.04,0.80,1.35);if(g.wholesale-b>=0)return '도매요금 하한(0.80) 도달 — 인하 없음';g.debt=CL(g.debt+0.25,0,30);g.score=CL(g.score+0.5,0,100);addSupportOwned(s,1.2);return '도매 가스요금 '+R2(b)+'→'+R2(g.wholesale)+' · 지지율 +1.2 · 부채 +0.25조원';},
 kogas_overseas:function(s,st){var g=st.kogas;g.stakes=CL(g.stakes+5,0,100);g.contract=CL(g.contract+2,0,100);g.debt=CL(g.debt+0.3,0,30);g.score=CL(g.score+2.4,0,100);g.audit=CL(g.audit+3,0,100);return '해외 자원개발 지분 +5 · 경영평가 +2.4 · 부채 +0.3조원 · 감사 리스크 +3';},
 kogas_president:function(s,st){var g=st.kogas;g.contract=CL(g.contract+10,0,100);g.lngDays=CL(g.lngDays+2,0,40);g.wholesale=CL(g.wholesale-0.02,0.80,1.35);g.debt=CL(g.debt-0.2,0,30);g.score=CL(g.score+4.5,0,100);addSupportOwned(s,1);return '계약 이행률 +10 · LNG +2일 · 도매요금 −0.02 · 경영평가 +4.5 · 지지율 +1';},
                 
 knoc_field:function(s,st){var n=st.knoc;n.safety=CL(n.safety+3,0,100);n.score=CL(n.score+0.8,0,100);return '안전지수 +3 · 경영평가 +0.8';},
 knoc_explore:function(s,st){var n=st.knoc;n.explore=CL(n.explore+8,0,100);n.prod=CL(n.prod+15,0,200);n.debt=CL(n.debt+0.3,0,30);n.score=CL(n.score+2.6,0,100);n.audit=CL(n.audit+1,0,100);return '시추 지수 +8 · 공급능력 +15 · 경영평가 +2.6 · 부채 +0.3조원';},
 knoc_spr_fill:function(s,st){var n=st.knoc;var low=n.sprDays<60;n.sprDays=CL(n.sprDays+4,30,130);var sc=low?1.6:1.2;n.score=CL(n.score+sc,0,100);return '전략비축유 '+R1(n.sprDays)+'일분 · 경영평가 +'+sc;},
 knoc_spr_release:function(s,st){var n=st.knoc;n.sprDays=CL(n.sprDays-8,30,130);n.releaseUntil=(s.clock||0)+30*DAY();var d=futMove(s,'oil',-0.025);nudgePi(s,-0.0015);addSupportOwned(s,1.2);var oilP=(s.futures&&s.futures.oil&&s.futures.oil.price)||72;var hi=oilP>90;var sc=hi?4.1:2.6;n.score=CL(n.score+sc,0,100);n.guard=CL(n.guard+4,0,100);marketSector(s,'화학·철강·소재',0.005,30,'전략비축유 방출');marketSector(s,'2차전지·에너지',0.003,30,'전략비축유 방출');n.audit=CL(n.audit+2,0,100);return '비축유 '+R1(n.sprDays)+'일분 · 원유선물 '+R2(d)+' (30일 하락압력) · 물가 −0.15% · 경영평가 +'+sc;},
 knoc_refine:function(s,st){var n=st.knoc;n.prod=CL(n.prod+10,0,200);n.guard=CL(n.guard+6,0,100);n.score=CL(n.score+1.8,0,100);marketSector(s,'2차전지·에너지',0.003,30,'석유제품 유통 안정');return '공급능력 +10 · 유가안정 대응 +6 · 경영평가 +1.8 · 2차전지·에너지 +0.3%';},
 knoc_price_guard:function(s,st){var n=st.knoc;n.guard=CL(n.guard+8,0,100);n.score=CL(n.score+1.5,0,100);var f=s.futures&&s.futures.oil;var d=0;if(f&&f.price>0){d=futMove(s,'oil',(72-f.price)*0.02/f.price);}return '유가안정 대응 +8 · 원유선물 '+R2(d)+' (균형가 수렴) · 경영평가 +1.5';},
 knoc_overseas:function(s,st){var n=st.knoc;n.stakes=CL(n.stakes+5,0,100);n.explore=CL(n.explore+5,0,100);n.prod=CL(n.prod+20,0,200);n.debt=CL(n.debt+0.4,0,30);n.score=CL(n.score+2.4,0,100);n.audit=CL(n.audit+4,0,100);return '해외 유전 지분 +5 · 공급능력 +20 · 경영평가 +2.4 · 부채 +0.4조원 · 감사 리스크 +4';},
 knoc_president:function(s,st){var n=st.knoc;n.sprDays=CL(n.sprDays+6,30,130);n.prod=CL(n.prod+15,0,200);n.guard=CL(n.guard+10,0,100);n.score=CL(n.score+4.5,0,100);addSupportOwned(s,1);futMove(s,'oil',-0.01);return '비축 +6일 · 공급 +15 · 원유선물 −1.0% · 경영평가 +4.5 · 지지율 +1';}
};
function handler(s,pw,target,hargs,run){
 try{
  var st=ensure(s);if(!st)return {label:''};
  var op=(hargs&&hargs[0]&&hargs[0].op)||(pw&&pw.id);
  var fn=OPS[op];if(!fn)return {label:''};
  var label=fn(s,st,pw,target,run);
  return {label:label||''};
 }catch(e){return {label:'',err:String(e&&e.message||e)};}
}

                                                                               
function registerEvent(){
 var E=INT().EVENTS;if(!E||E.pce215_audit)return;
 E.pce215_audit={
  title:'국정감사·감사원 감사 — 에너지·자원 공기업',
  text:function(params){
   var id=params&&params.org;var nm=(ORGS[id]&&ORGS[id].name)||'공기업';
   var st=SIM()&&SIM().state&&SIM().state.pce215;var a=(st&&id&&st[id])?R1(st[id].audit):0;
   return nm+'의 요금·계약·지분 투자 특혜 의혹이 국회 국정감사와 감사원 감사에 올랐습니다. 자료 제출과 로비, 문책 중 대응을 정해야 합니다. (감사 리스크 '+a+'%)';
  },
  choices:[
   {label:'자료 제출·해명 (감사 리스크 절반)',
    run:function(params){var s=SIM()&&SIM().state;var st=s&&s.pce215;var id=params&&params.org;if(!st||!id||!st[id])return;var o=st[id];o.audit=CL(o.audit*0.5,0,100);o.score=CL(o.score-2,0,100);feed(s,(ORGS[id].name)+' 국정감사·감사원 자료 제출 — 감사 리스크 절반으로 감소 · 경영평가 −2','info');}},
   {label:'로비·무마 (비용 발생 · 성공 55% · 실패 시 감사 확정)',
    run:function(params){var s=SIM()&&SIM().state;var st=s&&s.pce215;var id=params&&params.org;var p=s&&s.player;if(!st||!id||!st[id]||!p)return;var o=st[id];var cost=priceOf(s,150000000);if(p.cash<cost){o.audit=CL(o.audit+5,0,100);feed(s,'로비 자금 부족 — 국정감사 증인 채택 (감사 리스크 +5)','bad');return;}
     p.cash-=cost;if(p.lifetime)p.lifetime.spent=(p.lifetime.spent||0)+cost;
     var ok=Math.random()<0.55;
     if(ok){o.audit=0;o.score=CL(o.score+1,0,100);p.corruptionRisk=CL(NUM(p.corruptionRisk,0)+4,0,100);feed(s,'국정감사·감사원 무마 성공 — 비용 '+fmtW(cost)+' · 감사 리스크 0 (비리 리스크 +4)','warn');}
     else{o.audit=CL(o.audit+15,0,100);o.score=CL(o.score-6,0,100);p.integrity=CL(NUM(p.integrity,100)-5,0,100);p.corruptionRisk=CL(NUM(p.corruptionRisk,0)+12,0,100);feed(s,'로비 적발 — 감사 확정! 감사 리스크 +15 · 경영평가 −6 · 비리 리스크 +12','bad');}}},
   {label:'책임자 문책·제도 개선 (경영평가 −4 · 감사 리스크 해소)',
    run:function(params){var s=SIM()&&SIM().state;var st=s&&s.pce215;var id=params&&params.org;var p=s&&s.player;if(!st||!id||!st[id])return;var o=st[id];o.audit=CL(o.audit-18,0,100);o.score=CL(o.score-4,0,100);if(p)p.integrity=CL(NUM(p.integrity,100)+2,0,100);feed(s,(ORGS[id].name)+' 책임자 문책·제도 개선 — 감사 리스크 −18 · 경영평가 −4 · 청렴도 +2','info');}}
  ]
 };
}

                                                                      
function laborBase(id){return id==='kepco'?70:(id==='kwater'?72:(id==='kogas'?68:70));}
function debtWarn(id){return id==='kepco'?11:(id==='kwater'?2.5:(id==='kogas'?5:6));}
function laborTarget(st,id){var o=st[id];return CL(laborBase(id)-(o.debt>debtWarn(id)?10:0)-(o.audit>35?8:0),10,95);}
function monthlyTick(s,st,d){
 var mk=d.y+'-'+d.m;
 st.monthKey=mk;
 ORG_ORDER.forEach(function(id){
  var g=gradeOf(st[id].score);
  st.eval[id]={grade:g.id,label:g.label,rate:g.rate,score:R1(st[id].score),y:d.y,m:d.m};
 });
                                            
 var p=s.player,j=p&&p.job;
 if(j&&isOrgJob(j.id)&&st.lastPayKey!==mk){
  st.lastPayKey=mk;
  var ev=st.eval[j.id]||{grade:'E',rate:0};var ri=null;try{ri=SIM().rankInfo(s);}catch(e){}
  var base=ri&&NUM(ri.baseSalary,0)||0;var amt=Math.round(base*ev.rate*pi(s));
  if(amt>0){
   p.cash=(p.cash||0)+amt;if(p.lifetime)p.lifetime.earned=(p.lifetime.earned||0)+amt;
   ledger(s,'급여',ORGS[j.id].short+' 경영평가 '+ev.grade+'등급 성과급',amt);
   feed(s,'🎖️ '+ORGS[j.id].name+' 경영평가 '+ev.grade+'등급('+ev.label+') — 성과급 '+fmtW(amt)+' 지급 (기본급의 '+Math.round(ev.rate*100)+'% · π연동)','money');
  }else{
   feed(s,'🎖️ '+ORGS[j.id].name+' 경영평가 '+ev.grade+'등급 — 성과급 없음','warn');
  }
 }
                                                   
 ORG_ORDER.forEach(function(id){
  var o=st[id];
  if(o.safety<55&&Math.random()<(55-o.safety)/250){o.safety=CL(o.safety+5,0,100);o.score=CL(o.score-3.5,0,100);o.audit=CL(o.audit+4,0,100);feed(s,'⚠️ '+ORGS[id].short+' 안전점검 지적·중대재해 예방조치 — 경영평가 −3.5 · 감사 리스크 +4','warn');}
  if(o.labor<58&&Math.random()<(58-o.labor)/250){o.score=CL(o.score-2.5,0,100);o.labor=CL(o.labor+4,0,100);feed(s,'⚠️ '+ORGS[id].short+' 노조 임금협상 결렬·부분 파업 — 경영평가 −2.5','warn');}
 });
                     
 ORG_ORDER.forEach(function(id){
  var o=st[id];if(o.audit<25)return;
  if((s.clock||0)-(st.auditEventAt||0)<60*DAY())return;
  if(s.pending&&s.pending.length)return;
  if(Math.random()<(o.audit-20)/600){
   st.auditEventAt=s.clock||0;o.audit=CL(o.audit*0.6,0,100);
   var i=INT();if(i.pushPending)i.pushPending('pce215_audit',{org:id});
  }
 });
                            
 try{
  var oilP=(s.futures&&s.futures.oil&&s.futures.oil.price)||72;
  if(oilP>95)nudgePi(s,0.0012);else if(oilP<55)nudgePi(s,-0.0008);
  if(st.kepco.tariff>1.2)nudgePi(s,0.0004);
 }catch(ePi){}
                     
 if(d.m===1&&st.yearKey!==String(d.y)){
  st.yearKey=String(d.y);
  var msg='📊 '+(d.y-1)+'회계연도 공기업 경영평가 공시 — '+ORG_ORDER.map(function(id){return ORGS[id].short+' '+st.eval[id].grade+'등급';}).join(' · ');
  feed(s,msg,'info');
 }
 return true;
}
function dailyTick(s,d){
 if(!s||!s.player)return false;
 var st=ensure(s);if(!st)return false;
 var dk=(d&&d.dayKey)?String(d.dayKey):'';if(!dk)return false;
 if(st.lastDay===dk)return false;
 st.lastDay=dk;
 var m=(d&&d.m)||dtOf(s.clock).m||1;if(m<1||m>12)m=1;
                                    
 var k=st.kepco;
 var rt=SEASON.kepcoReserve[m-1];
 k.reserve=CL(k.reserve+(rt-k.reserve)*0.04+(k.reserve>20?-0.05:0),1,35);
 k.safety=CL(k.safety+(72-k.safety)*0.004,0,100);
 k.labor=CL(k.labor+(laborTarget(st,'kepco')-k.labor)*0.006,0,100);
 k.audit=CL(k.audit-0.03,0,100);
 if(k.tariff<1.0)k.debt=CL(k.debt+0.004,0,30);else if(k.tariff>1.1)k.debt=CL(k.debt-0.002,0,30);
 if(k.reserve<5&&!st.alertLow){st.alertLow=true;feed(s,'🚨 전력수급 경보 — 예비율 '+R1(k.reserve)+'% (5% 미만) · 제조·반도체·데이터센터 원가 상승 압력','warn');}
 else if(k.reserve>=7&&st.alertLow){st.alertLow=false;feed(s,'⚡ 전력 예비율 정상화 — '+R1(k.reserve)+'%','info');}
                            
 var w=st.kwater;
 var wt=SEASON.waterTarget[m-1];
 w.water=CL(w.water+(wt-w.water)*0.02,0,100);
 w.drought=CL(w.drought+(w.water<50?0.3:-0.2),0,100);
 var ft=SEASON.floodTarget[m-1];
 w.flood=CL(w.flood+(ft-w.flood)*0.03,0,100);
 w.safety=CL(w.safety+(74-w.safety)*0.004,0,100);
 w.labor=CL(w.labor+(laborTarget(st,'kwater')-w.labor)*0.006,0,100);
 w.audit=CL(w.audit-0.03,0,100);
                               
 var g=st.kogas;
 g.lngDays=CL(g.lngDays-SEASON.lngDrain[m-1]+(g.lngDays<18?0.05:0),0,40);
 g.safety=CL(g.safety+(73-g.safety)*0.004,0,100);
 g.labor=CL(g.labor+(laborTarget(st,'kogas')-g.labor)*0.006,0,100);
 g.audit=CL(g.audit-0.03,0,100);
                           
 var n=st.knoc;
 n.sprDays=CL(n.sprDays+(92-n.sprDays)*0.01,30,130);
 n.safety=CL(n.safety+(70-n.safety)*0.004,0,100);
 n.labor=CL(n.labor+(laborTarget(st,'knoc')-n.labor)*0.006,0,100);
 n.audit=CL(n.audit-0.03,0,100);
                                  
 ORG_ORDER.forEach(function(id){
  var o=st[id];var tg=targetScore(st,id);
  o.score=CL(o.score+(tg-o.score)*0.03,0,100);
  clampOrg(id,o);
 });
                   
 if(d&&d.d===1){try{monthlyTick(s,st,d);}catch(eM){}}
 return true;
}

                                                                                     
function info(s){
 var st=ensure(s);if(!st)return null;
 var out={v:215,orgs:{},eval:{}};
 ORG_ORDER.forEach(function(id){
  var o=st[id];var g=gradeOf(o.score);
  out.orgs[id]={score:R1(o.score),grade:g.id,gradeLabel:g.label,rate:g.rate,target:R1(targetScore(st,id)),metrics:{}};
  Object.keys(o).forEach(function(k){if(typeof o[k]==='number')out.orgs[id].metrics[k]=R2(o[k]);});
  out.eval[id]=st.eval[id];
 });
 out.oil=futuresOil(s);
 out.pi=R2(pi(s));
 return out;
}
function futuresOil(s){try{return s.futures&&s.futures.oil?R2(s.futures.oil.price):0;}catch(e){return 0;}}

                                                                            
var CSS_ID='pce215-css';
function ensureCss(){
 try{
  if(typeof document==='undefined'||!document)return;
  if(document.getElementById(CSS_ID))return;
  var stEl=document.createElement('style');stEl.id=CSS_ID;
  stEl.textContent='.pce-card{background:rgba(30,41,59,.55);border:1px solid rgba(148,163,184,.28);border-radius:14px;padding:11px 11px 10px;margin:10px 0;max-width:100%;box-sizing:border-box;min-width:0}'+
   '.pce-head{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0}'+
   '.pce-ttl{display:flex;align-items:center;gap:6px;min-width:0;font-weight:800;font-size:13.5px;line-height:1.25}'+
   '.pce-nm{min-width:0;overflow-wrap:anywhere}'+
   '.pce-grade{flex:none;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#334155;color:#fff;white-space:nowrap}'+
   '.pce-grade.g-S{background:#b45309}.pce-grade.g-A{background:#047857}.pce-grade.g-B{background:#1d4ed8}.pce-grade.g-C{background:#475569}.pce-grade.g-D,.pce-grade.g-E{background:#991b1b}'+
   '.pce-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:8px}'+
   '.pce-tile{background:rgba(148,163,184,.12);border-radius:10px;padding:6px 8px;min-width:0;box-sizing:border-box}'+
   '.pce-k{display:block;font-size:10.5px;opacity:.74;line-height:1.25;overflow-wrap:anywhere}'+
   '.pce-v{display:block;font-size:12.5px;font-weight:800;line-height:1.3;overflow-wrap:anywhere;word-break:break-word}'+
   '.pce-v small{font-weight:600;font-size:10px;opacity:.72}'+
   '.pce-foot{margin-top:7px;font-size:11px;opacity:.84;line-height:1.4;overflow-wrap:anywhere}';
  (document.head||document.documentElement).appendChild(stEl);
 }catch(e){}
}
function tile(k,v){return '<div class="pce-tile"><span class="pce-k">'+esc(k)+'</span><span class="pce-v">'+v+'</span></div>';}
function tone(v,good,mid){return v>=good?'#34d399':(v>=mid?'#fbbf24':'#f87171');}
function cardHtml(s,p,ri){
 try{
  if(!p||!p.job||!isOrgJob(p.job.id))return '';
  var st=ensure(s);if(!st)return '';
  var id=p.job.id,o=st[id],meta=ORGS[id],g=gradeOf(o.score);
  ensureCss();
  var tiles=[],foot='';
  var rate=Math.round(g.rate*100),base=(ri&&NUM(ri.baseSalary,0))||0;
  var payEst=Math.round(base*g.rate*pi(s));
  if(id==='kepco'){
   tiles.push(tile('산업용 전기요금','×'+R2(o.tariff).toFixed(2)+' <small>기준 1.00</small>'));
   tiles.push(tile('전력 예비율','<span style="color:'+tone(o.reserve,10,5)+'">'+R1(o.reserve)+'%</span> <small>'+(o.reserve<5?'경보':(o.reserve<10?'주의':'정상'))+'</small>'));
   tiles.push(tile('재생에너지 계통연계',R1(o.renew)+'% <small>수력 '+R1(st.kwater.hydro)+'%</small>'));
   tiles.push(tile('누적적자·한전채',R1(o.debt)+'조원'));
   tiles.push(tile('안전지수','<span style="color:'+tone(o.safety,70,55)+'">'+R1(o.safety)+'</span>'));
   tiles.push(tile('감사 리스크','<span style="color:'+tone(100-o.audit,85,70)+'">'+R1(o.audit)+'%</span>'));
  }else if(id==='kwater'){
   tiles.push(tile('전국 댐 저수지수','<span style="color:'+tone(o.water,55,45)+'">'+R1(o.water)+'%</span>'));
   tiles.push(tile('가뭄 / 홍수 위험','<span style="color:'+tone(100-o.drought,80,60)+'">'+R1(o.drought)+'</span> / <span style="color:'+tone(100-o.flood,80,60)+'">'+R1(o.flood)+'</span>'));
   tiles.push(tile('광역상수도 요금','×'+R2(o.tariff).toFixed(2)+' <small>기준 1.00</small>'));
   tiles.push(tile('수력발전 비중',R1(o.hydro)+'%'));
   tiles.push(tile('친수구역(수변도시)','개발 '+Math.round(o.dev)+'건'));
   tiles.push(tile('감사 리스크','<span style="color:'+tone(100-o.audit,85,70)+'">'+R1(o.audit)+'%</span>'));
  }else if(id==='kogas'){
   tiles.push(tile('LNG 비축일수','<span style="color:'+tone(o.lngDays,15,8)+'">'+R1(o.lngDays)+'일</span>'));
   tiles.push(tile('도매 가스요금','×'+R2(o.wholesale).toFixed(2)+' <small>기준 1.00</small>'));
   tiles.push(tile('장기 도입계약 이행률',R1(o.contract)+'%'));
   tiles.push(tile('주배관망 지수',R1(o.pipe)));
   tiles.push(tile('해외 자원개발 지분',R1(o.stakes)));
   tiles.push(tile('감사 리스크','<span style="color:'+tone(100-o.audit,85,70)+'">'+R1(o.audit)+'%</span>'));
  }else{
   tiles.push(tile('전략비축유','<span style="color:'+tone(o.sprDays,60,40)+'">'+R1(o.sprDays)+'일분</span>'));
   tiles.push(tile('원유 선물 (WTI)','$'+R2(futuresOil(s)).toFixed(2)));
   tiles.push(tile('국내 공급능력',R1(o.prod)));
   tiles.push(tile('유가 안정 대응',R1(o.guard)));
   tiles.push(tile('해외 유전 지분 / 시추',R1(o.stakes)+' / '+R1(o.explore)));
   tiles.push(tile('감사 리스크','<span style="color:'+tone(100-o.audit,85,70)+'">'+R1(o.audit)+'%</span>'));
  }
  foot='경영평가 <b>'+esc(g.id)+'등급('+esc(g.label)+')</b> · 월 성과급 기본급의 '+rate+'%'+(payEst>0?' (약 '+fmtW(payEst)+')':'')+' · 지표가 바뀌면 등급이 따라 움직입니다.';
  return '<div class="pce-card" id="pce215-card" data-org="'+esc(id)+'" data-grade="'+esc(g.id)+'">'+
   '<div class="pce-head"><div class="pce-ttl"><span>'+meta.icon+'</span><span class="pce-nm">'+esc(meta.name)+' 경영현황</span></div><span class="pce-grade g-'+esc(g.id)+'">경영평가 '+esc(g.id)+'</span></div>'+
   '<div class="pce-grid">'+tiles.join('')+'</div>'+
   '<div class="pce-foot">'+foot+'</div></div>';
 }catch(e){return '';}
}

                                                                          
function registerJobs(L){
 if(!L||!Array.isArray(L.JOBS)||!L.JOB_MAP)return 0;
 var n=0;
 JOB_DEFS.forEach(function(j){if(!L.JOB_MAP[j.id]){L.JOBS.push(j);L.JOB_MAP[j.id]=j;n++;}});
 return n;
}
function registerPowers(L){
 if(!L||!Array.isArray(L.JOB_POWERS)||!L.JOB_POWER_MAP)return 0;
 var n=0;
 POWERS.forEach(function(pw){if(!L.JOB_POWER_MAP[pw.id]){L.JOB_POWERS.push(pw);L.JOB_POWER_MAP[pw.id]=pw;if(L.JOB_POWER_BY_JOB){var j=pw.jobs[0];(L.JOB_POWER_BY_JOB[j]||(L.JOB_POWER_BY_JOB[j]=[])).push(pw.id);}n++;}});
 return n;
}
function wrapJobDirectory(sim){
 if(sim.__pce215DirWrap)return;
 var prevDir=sim.jobDirectory,prevCat=sim.jobDirCatOf,prevCatName=sim.jobDirCatNameOf;
 sim.jobDirectory=function(){
  var d=prevDir?prevDir.apply(sim,arguments):null;
  try{if(d&&Array.isArray(d.jobs)){d.jobs.forEach(function(j){if(j&&isOrgJob(j.id)){j.cat='agency';j.rawCat='공공기관';}});}}catch(e){}
  return d;
 };
 sim.jobDirCatOf=function(job){try{var c=prevCat?prevCat.call(sim,job):null;if(job&&c==='corp'&&isOrgJob(job.id))return'agency';return c;}catch(e){return prevCat?prevCat.call(sim,job):'corp';}};
 sim.jobDirCatNameOf=function(job){try{if(job&&isOrgJob(job.id))return'공공기관·공기업';var c=prevCatName?prevCatName.call(sim,job):null;return c;}catch(e){return prevCatName?prevCatName.call(sim,job):'';}};
 sim.__pce215DirWrap=true;
}
function wrapDrift(sim){
 if(sim.__pce215DriftWrap)return;
 var prev=sim.cmdtyB126Drift;
 sim.cmdtyB126Drift=function(s,futId){
  var b=0;try{b=prev?NUM(prev(s,futId),0):0;}catch(e){}
  try{if(futId==='oil')b+=oilDrift(s);}catch(e2){}
  return b;
 };
 sim.__pce215DriftWrap=true;
}
function attach(){
 var sim=SIM();if(!sim)return false;
 var L=INT().L||root.RW_LIFE||null;
 registerJobs(L);
 registerPowers(L);
 wrapJobDirectory(sim);
 wrapDrift(sim);
 registerEvent();
 try{if(sim.dailyBus&&sim.dailyBus.register)sim.dailyBus.register('pubcorpEnergyB215',63,function(s,d){try{return dailyTick(s,d);}catch(e){return null;}});}catch(e){}
 root.RW_PCE215=API;
 sim.pceB215=API;
 sim.pce215=API;
 return true;
}

var API={version:VERSION,ensure:ensure,handler:handler,addCost:addCost,actsFor:actsFor,catOverride:catOverride,cardHtml:cardHtml,gradeOf:gradeOf,info:info,dailyTick:dailyTick,monthlyTick:monthlyTick,targetScore:targetScore,ORG_ORDER:ORG_ORDER,ORGS:ORGS,POWERS:POWERS,JOB_DEFS:JOB_DEFS,GRADES:GRADES,attach:attach,_internals:{oilDrift:oilDrift,futMove:futMove,marketSector:marketSector,nudgePi:nudgePi,addSupportOwned:addSupportOwned,defaults:defaults,SEASON:SEASON,ELEC_SHARE:ELEC_SHARE,WATER_SHARE:WATER_SHARE,GAS_SHARE:GAS_SHARE}};
if(!attach()&&root.addEventListener)root.addEventListener('load',attach);
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
