/* [B294→B298] 🎓 커리어·학업·전문의 한눈에 요약 스트립 + 1탭 바로가기 UX — RW_CAREER_UX294 b294-1.0.0
 *  [B298] (1) 터치 타깃 통일: .cu294-go min-height 30→32px · padding 0 10px (B295 디렉터리 32px 기준).
 *         (2) P3 문구: 무직 + 정년(sim.ageOf(s) >= 60)은 '🔎 취준 · 첫 직장 도전' 대신
 *             `🌿 은퇴 · 자유 시간` 배지 + '경력·자산 관리' 안내로 분기(18~59세 무직은 기존 취준 문구 유지). VERSION 문자열은 유지.
 *  - B291 대출 스트립 · B293 부동산 스트립과 통일된 디자인의 독립 경량 모듈.
 *  - 기존 app.js · engine-sim.js · engine-line-headcount.js 를 **한 줄도 고치지 않고**
 *    런타임 DOM 관찰(MutationObserver) + DOM 주입만으로 붙는다.
 *  - 1) 커리어 탭 최상단(#screen 첫 자식 앞)에 미니 스트립(#career-ux294-strip)을 주입한다:
 *         신분 배지 5종(🎓 학생 · 🔎 취준 · 💼 직장인 · 🩺 전문의·수련 · 🪖 군 복무 중)
 *         · 현재 직급/학년(학과·학년 / 직업·직급 / 인턴·수련병원 / 군종·계급)
 *         · 다음 마일스톤 1줄(예: `인턴 10/12개월 → 레지던트 지원`, `대학 3학년 · 전공 GPA 3.42/4.5`,
 *           `군 복무 중 · 수련 일시정지 (인턴 10/12개월)`, `취득 자격 2종`)
 *         · 보조 칩(소속 회사 · 수련 진행률 · 복무율) · [→] 1탭 버튼.
 *  - 2) [→] 탭: 상태별 대상 서브섹션으로 1탭 이동 + 접힌 섹션 자동 펼침 + 부드러운 스크롤 + 1.8초 플래시
 *         · 학생        → 커리어 › 학업·자격(edu) › 전공 과목 숙련도(#edu-mastery-card) / 학적(#edu-status-card)
 *         · 취준        → 커리어 › 직업 선택 / 채용(직업 디렉터리)
 *         · 직장인      → 커리어 › 내 현재 직업(#my-job-card)
 *         · 공공기관 재직 → 커리어 › 공공기관 디렉터리(puborgs)
 *         · 전문의·수련 → 커리어 › 학업·자격(edu) › 🩺 의사·치과의사·한의사 전문의 커리어(#med-spec-card / #dh-spec-card)
 *         · 군 복무 중  → 육군(#army-status) / 공군(#airforce-status) / 해군·해병대(#naval-status) / 그 외는 병역·군 복무 카드
 *  - 성능: 요약은 순회 1회 + SIM 읽기 전용 함수(statusOf·rankInfo·summary) · DOM 주입은 멱등(시그니처 동일 시 변경 0) · setTimeout(0) 디바운스.
 *  - 돈 복사 0 · 세이브 필드 0 · p.cash 변동 0 (읽기 전용 UI). 상태 변경은 UI 표시(탭·펼침·스크롤·플래시)뿐.
 *  - 로드 순서: index.html engine-loan-ux291.js 다음 · app.js 앞(스크립트 1줄).
 */
(function (root) {
  'use strict';
  var VERSION = 'b294-1.0.0';
  if (root.RW_CAREER_UX294 && root.RW_CAREER_UX294.v === 294) return;
  var sim = root.RW_SIM || null;
  var life = root.RW_LIFE || null;
  var DOC = (typeof document !== 'undefined') ? document : null;

  var STRIP_ID = 'career-ux294-strip';
  var CSS_ID = 'ux294-css';

  /* 신분 배지 — 표시 순서 고정(학생 → 취준 → 직장인 → 전문의·수련 → 군 복무 중) */
  var KIND_ORDER = ['student', 'jobseeker', 'worker', 'med', 'military'];
  var KIND_LABEL = {
    student: '🎓 학생',
    jobseeker: '🔎 취준',
    worker: '💼 직장인',
    med: '🩺 전문의·수련',
    military: '🪖 군 복무 중',
    retired: '🌿 은퇴 · 자유 시간'
  };
  /* [B298] 정년 기준 — engine-sim retireAge 60 과 동일. 무직 + 이 나이 이상이면 취준 대신 은퇴 상태 */
  var RETIRE_AGE = 60;
  var MIL_BRANCH_KO = {
    army: '육군', navy: '해군', air: '공군', marine: '해병대',
    mo: '군의관', ph: '공보의', public: '공익요원', ind: '산업기능요원'
  };

  /* ─────────────────────────── 포맷 헬퍼 ─────────────────────────── */
  function safeNum(v, fb) { v = +v; return isFinite(v) ? v : (fb || 0); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtNum(v) {
    var n = Math.round(safeNum(v, 0) * 10) / 10;
    return (n % 1 === 0) ? String(n) : n.toFixed(1);
  }

  /* ─────────────────────────── 상태 판별(읽기 전용) ─────────────────────────── */
  function isMilServing(s, p) {
    var m = (p && p.military) || null;
    if (!m || m.status !== 'serving') return false;
    var end = safeNum(m.endClock, 0);
    if (end > 0 && safeNum(s && s.clock, 0) >= end) return false;
    return true;
  }
  function deptNameOf(mod, id) {
    try { var d = (mod && mod.deptOf) ? mod.deptOf(id) : null; return (d && d.name) ? String(d.name) : ''; } catch (e) { return ''; }
  }
  function hospNameOf(mod, id) {
    try { var h = (mod && mod.hospitalOf) ? mod.hospitalOf(id) : null; return (h && h.name) ? String(h.name) : ''; } catch (e) { return ''; }
  }

  /* 전문의·수련 상태(의사 → 치과의사·한의사 순) — 상태를 만들지 않고 읽기만 한다 */
  function medBlock(s, p) {
    var M = root.RW_MED_SPEC;
    var hasDoc = false;
    try { hasDoc = !!(sim && sim.hasCert && sim.hasCert(p, 'doctor_lic')); } catch (e0) { }
    if (M && typeof M.statusOf === 'function' && hasDoc && (p.med || (p.job && p.job.id === 'doctor'))) {
      var st = null; try { st = M.statusOf(s, p); } catch (e1) { st = null; }
      if (st) return medParts(M, st, '#med-spec-card', 'med-spec', '의사');
    }
    var D = root.RW_DENTAL_HANUI_SPEC;
    if (D && typeof D.statusOf === 'function' && p.dh) {
      var track = null; try { track = D.trackOf ? D.trackOf(p) : null; } catch (e2) { track = null; }
      if (track && D.hasLic && D.hasLic(p, track) && p.dh[track]) {
        var st2 = null; try { st2 = D.statusOf(s, p, track); } catch (e3) { st2 = null; }
        if (st2) return medParts(D, st2, '#dh-spec-card', 'dh-spec', track === 'dental' ? '치과의사' : '한의사');
      }
    }
    return null;
  }

  function medParts(mod, st, sel, secKey, who) {
    var code = String((st && st.code) || 'gp');
    var dept = deptNameOf(mod, st.deptId);
    var hosp = hospNameOf(mod, st.hospitalId);
    var internM = safeNum(mod.INTERN_MONTHS, 12) || 12;
    var months = Math.max(0, Math.floor(safeNum(st.months, 0)));
    var need = Math.max(0, Math.floor(safeNum(st.need, 0)));
    var title = '', grade = '', milestone = '', short = '', training = false, progress = 0;
    if (code === 'gp') {
      grade = '일반의(GP)';
      title = (who === '의사') ? '일반의(GP)' : (grade + ' · ' + who);
      milestone = '일반의(GP) → 인턴 지원 (' + internM + '개월)';
    } else if (code === 'intern') {
      grade = '인턴'; training = true; progress = safeNum(st.progress, 0);
      title = '인턴' + (hosp ? ' · ' + hosp : '');
      short = '인턴 ' + months + '/' + need + '개월';
      milestone = short + ' → 레지던트 지원';
    } else if (code === 'internDone') {
      grade = '인턴 수료';
      title = '인턴 수료' + (hosp ? ' · ' + hosp : '');
      milestone = '인턴 수료 → 레지던트 지원 가능';
    } else if (code === 'resident') {
      grade = (dept ? dept + ' ' : '') + '레지던트'; training = true; progress = safeNum(st.progress, 0);
      title = grade + (hosp ? ' · ' + hosp : '');
      short = '레지던트 ' + (dept || '') + ' ' + months + '/' + need + '개월';
      milestone = short + ' → 전문의 시험';
    } else if (code === 'resDone') {
      grade = (dept ? dept + ' ' : '') + '레지던트 수료';
      title = grade;
      milestone = '레지던트 수료 → 전문의 자격시험 응시';
    } else if (code === 'fellow') {
      grade = (dept ? dept + ' ' : '') + '전임의'; training = true; progress = safeNum(st.progress, 0);
      title = grade + (hosp ? ' · ' + hosp : '');
      short = '전임의 ' + (dept || '') + ' ' + months + '/' + need + '개월';
      milestone = short + ' → 교수 임용';
    } else if (code === 'fellowDone') {
      grade = (dept ? dept + ' ' : '') + '전임의 수료';
      title = grade;
      milestone = '전임의 수료 → 교수 임용 지원';
    } else if (code === 'specialist') {
      grade = dept ? dept + ' 전문의' : '전문의';
      title = grade + ' (페이닥터)';
      milestone = grade + ' · 펠로우(전임의) 지원 가능';
    } else if (code === 'staff') {
      grade = dept ? dept + ' 봉직의·과장' : '봉직의·과장';
      title = grade;
      milestone = grade + ' · 병원 진료';
    } else if (code === 'owner') {
      grade = dept ? dept + ' 개원의' : '개원의';
      title = grade + ' (원장)';
      milestone = grade + ' · 사업체(의원) 운영';
    } else if (code === 'faculty') {
      var ranks = (mod && mod.FACULTY_RANKS) || [];
      var fr = ranks[safeNum(st.rankIdx, 0)] || null;
      var nf = ranks[safeNum(st.rankIdx, 0) + 1] || null;
      grade = (fr && fr.name) ? String(fr.name) : '교수';
      title = grade + (dept ? ' · ' + dept : '');
      if (nf) {
        milestone = '다음 승진 ' + nf.name + ' · 재직 ' + months + '/' + safeNum(nf.monthsNeed, 0) + '개월 · 연구 ' + safeNum(st.research, 0) + '/' + safeNum(nf.researchNeed, 0);
      } else {
        milestone = '병원장 — 최고 보직';
      }
      progress = safeNum(st.progress, 100);
    } else {
      grade = String(st.label || who || '전문직');
      title = grade;
      milestone = grade;
    }
    return { code: code, title: title, grade: grade, milestone: milestone, short: short, training: training, progress: Math.round(progress), sel: sel, secKey: secKey, who: who };
  }

  /* ─────────────────────────── 1탭 목적지 ─────────────────────────── */
  function targetEdu(stage) {
    if (stage === 'univ' || stage === 'grad_m' || stage === 'grad_p') {
      return { subtab: 'edu', sel: '#edu-mastery-card', secKey: 'career:edu|전공과목숙련도', kw: '전공 과목 숙련도', label: '학업·자격 →', reason: 'edu' };
    }
    return { subtab: 'edu', sel: '#edu-status-card', secKey: 'career:edu|edustatus', kw: '학적', label: '학업·자격 →', reason: 'edu' };
  }
  function targetOf(sm) {
    if (sm && sm.target && sm.target.reason) return sm.target;
    return { subtab: 'edu', sel: '#edu-status-card', secKey: 'career:edu|edustatus', kw: '학적', label: '학업·자격 →', reason: 'edu' };
  }

  /* ─────────────────────────── 요약 계산(읽기 전용) ─────────────────────────── */
  function summarize(s) {
    var out = {
      kind: 'jobseeker', badgeKey: 'jobseeker', badge: KIND_LABEL.jobseeker,
      title: '', grade: '', milestone: '', chips: [], target: null, extra: {}, sig: ''
    };
    if (!s || !s.player) return finishOut(out);
    var p = s.player;
    var cur = null; try { cur = (sim && sim.curStage) ? sim.curStage(s) : null; } catch (e0) { cur = null; }
    var stage = cur ? String(cur.stage || '') : '';

    /* 1) 군 복무 중 — 최우선 */
    if (isMilServing(s, p)) {
      var m = p.military || {};
      var branch = String(m.branch || 'army');
      var brKo = MIL_BRANCH_KO[branch] || '군';
      var rankName = '';
      try {
        if (branch !== 'public' && branch !== 'ind' && sim && typeof sim.militaryConscriptRank === 'function') {
          var ridx = sim.militaryConscriptRank(s);
          var rks = life && life.PUBLIC_LADDERS && life.PUBLIC_LADDERS.military && life.PUBLIC_LADDERS.military.ranks;
          if (rks && rks[ridx]) rankName = String(rks[ridx].name || '');
        }
      } catch (e2) { rankName = ''; }
      var end = safeNum(m.endClock, 0);
      var daysLeft = end > 0 ? Math.max(0, Math.ceil((end - safeNum(s.clock, 0)) / 1440)) : 0;
      var monthsLeft = daysLeft > 0 ? Math.max(1, Math.ceil(daysLeft / 30.44)) : 0;
      var ms = daysLeft > 0 ? ('전역까지 ' + daysLeft + '일 · 약 ' + monthsLeft + '개월') : '복무 중';
      var mb = medBlock(s, p);
      if (mb && mb.training) ms = '군 복무 중 · 수련 일시정지 (' + mb.short + ')';
      var tg;
      if (branch === 'army') {
        tg = { subtab: 'army', sel: '#army-status', secKey: 'career:army|내육군신분', kw: '내 육군 신분', label: '군 복무 →', reason: 'mil-army' };
      } else if (branch === 'air') {
        tg = { subtab: 'airForce', sel: '#airforce-status', secKey: 'career:airForce|내공군신분', kw: '내 공군 신분', label: '군 복무 →', reason: 'mil-air' };
      } else if (branch === 'navy' || branch === 'marine') {
        var navyOk = true;
        try { if (root.RW_APP && typeof root.RW_APP.canAccessNavyScreen === 'function') navyOk = !!root.RW_APP.canAccessNavyScreen(s); } catch (e3) { navyOk = true; }
        tg = navyOk
          ? { subtab: 'naval', sel: '#naval-status', secKey: 'career:naval|내해군신분', kw: '내 해군 신분', label: '군 복무 →', reason: 'mil-navy' }
          : { subtab: 'public', secKey: 'career:public|병역군복무', kw: '병역 · 군 복무', label: '군 복무 →', reason: 'mil-job' };
      } else {
        tg = { subtab: 'public', secKey: 'career:public|병역군복무', kw: '병역 · 군 복무', label: '군 복무 →', reason: 'mil-job' };
      }
      var chips = [];
      if (end > 0 && safeNum(m.startClock, 0) > 0 && end > safeNum(m.startClock, 0)) {
        var pc = Math.max(0, Math.min(100, Math.round((safeNum(s.clock, 0) - safeNum(m.startClock, 0)) / (end - safeNum(m.startClock, 0)) * 100)));
        chips.push({ k: 'service', label: '복무 ' + pc + '%' });
      }
      out.kind = 'military';
      out.title = brKo + (rankName ? ' · ' + rankName : '');
      out.grade = rankName || brKo;
      out.milestone = ms;
      out.chips = chips;
      out.target = tg;
      out.extra = { branch: branch, branchKo: brKo, rankName: rankName, daysLeft: daysLeft, monthsLeft: monthsLeft, paused: !!(mb && mb.training) };
      return finishOut(out);
    }

    /* 2) 전문의·수련 (닥터 커리어) */
    var mb2 = medBlock(s, p);
    if (mb2) {
      var chips2 = [];
      if (mb2.training && mb2.progress > 0) chips2.push({ k: 'progress', label: '수련 ' + mb2.progress + '%' });
      out.kind = 'med';
      out.title = mb2.title;
      out.grade = mb2.grade;
      out.milestone = mb2.milestone;
      out.chips = chips2;
      out.target = { subtab: 'edu', sel: mb2.sel, secKey: mb2.secKey, kw: '전문의 커리어', label: '전문의 →', reason: 'med' };
      out.extra = { code: mb2.code, who: mb2.who, training: mb2.training };
      return finishOut(out);
    }

    /* 3) 학생 */
    var isStu = false;
    try { isStu = !!(sim && sim.isStudent && sim.isStudent(s)); } catch (e4) { isStu = false; }
    if (isStu && cur) {
      var grade = Math.max(1, Math.floor(safeNum(cur.grade, 1)));
      var label = ''; try { label = sim.stageLabel ? String(sim.stageLabel(s) || '') : ''; } catch (e5) { label = ''; }
      var titleS = label || (stage + ' ' + grade + '학년');
      var gradeTxt = '', msS = '';
      if (stage === 'univ' || stage === 'grad_m' || stage === 'grad_p') {
        var mc = null;
        try { mc = (root.RW_MAJOR_COURSES && typeof root.RW_MAJOR_COURSES.summary === 'function') ? root.RW_MAJOR_COURSES.summary(p) : null; } catch (e6) { mc = null; }
        var gTxt = (mc ? safeNum(mc.gpa, 0) : 0).toFixed(2) + '/4.5';
        var crTxt = mc ? (' · 핵심 ' + safeNum(mc.creditsEarned, 0) + '/' + safeNum(mc.creditsTotal, 0) + '학점') : '';
        if (stage === 'univ') {
          gradeTxt = grade + '학년';
          msS = '대학 ' + grade + '학년 · 전공 GPA ' + gTxt + crTxt;
          if (cur.leave) msS = '휴학 중 · 복학 후 ' + grade + '학년 (전공 GPA ' + gTxt + ')';
        } else {
          var gname = stage === 'grad_m' ? '석사' : '박사';
          gradeTxt = gname + ' ' + grade + '년차';
          msS = gname + ' ' + grade + '년차 · 전공 GPA ' + gTxt + crTxt;
        }
      } else if (stage === 'high') {
        gradeTxt = '고등학교 ' + grade + '학년';
        msS = '내신 ' + fmtNum(p.edu && p.edu.gpa) + '점 · ' + (grade >= 3 ? '수능 준비' : '학업 유지');
      } else if (stage === 'mid') {
        gradeTxt = '중학교 ' + grade + '학년';
        msS = '내신 ' + fmtNum(p.edu && p.edu.gpa) + '점 · 고교 진학 준비';
      } else if (stage === 'elem') {
        gradeTxt = '초등학교 ' + grade + '학년';
        msS = '등교 ' + Math.floor(safeNum(p.edu && p.edu.schoolDays, 0)) + '일 · ' + gradeTxt;
      } else {
        gradeTxt = titleS;
        msS = '미취학 · ' + titleS;
      }
      out.kind = 'student';
      out.title = titleS;
      out.grade = gradeTxt;
      out.milestone = msS;
      out.target = targetEdu(stage);
      out.extra = { stage: stage, grade: grade };
      return finishOut(out);
    }

    /* 4) 직장인 — rankInfo 는 여기서만 호출(의사 직업의 rankInfo 는 p.med 를 보정하므로 전문의 분기 뒤에 둔다) */
    var ri = null; try { ri = (p.job && sim && sim.rankInfo) ? sim.rankInfo(s) : null; } catch (e1) { ri = null; }
    if (p.job && ri && ri.job) {
      var job = ri.job;
      var coEmp = null;
      try { if (p.job.companyId && sim && typeof sim.companyOf === 'function') coEmp = sim.companyOf(s, p.job.companyId); } catch (e7) { coEmp = null; }
      var mon = Math.max(0, Math.floor(safeNum(p.job.months, 0)));
      var perf = Math.floor(safeNum(p.job.perf, 0));
      var msW = '';
      var prob = p.job.probation || null;
      if (prob) {
        var pNeed = Math.max(1, Math.floor(safeNum(prob.needMonths, 6) || 6));
        var pDone = Math.min(mon, pNeed);
        var pLbl = (p.job.entryGrade === '5') ? '수습사무관' : ((p.job.entryGrade || p.job.grade || '') + '급 시보');
        msW = '🎓 ' + pLbl + ' ' + pDone + '/' + pNeed + '개월 → 정규 임용';
      } else {
        var nextRk = null;
        try {
          if (coEmp && coEmp.ranks) nextRk = coEmp.ranks[safeNum(p.job.rankIdx, 0) + 1] || null;
          else if (ri.ladder && ri.ladder.ranks) nextRk = ri.ladder.ranks[safeNum(ri.idx, 0) + 1] || null;
          else if (job.ranks) nextRk = job.ranks[safeNum(p.job.rankIdx, 0) + 1] || null;
        } catch (e8) { nextRk = null; }
        var gate = null;
        try {
          if (ri.ladder && sim.b155 && typeof sim.b155.hasSplit === 'function' && sim.b155.hasSplit(ri.ladder) && typeof sim.b155.gate === 'function') gate = sim.b155.gate(s);
        } catch (e9) { gate = null; }
        if (gate && !gate.allowed) {
          msW = (gate.targetIdx >= 0 && gate.targetName) ? ('다음 ' + gate.targetName + (gate.mode === 'elect' ? ' · 선거 전용' : ' · 임명·인준 전용')) : '최고 직급';
        } else if (nextRk) {
          var needM = (ri.monthsNeed == null) ? null : safeNum(ri.monthsNeed, 0);
          if (needM != null && mon >= needM && perf >= 60) {
            msW = (job.publicExam ? '승진 시험 응시 가능' : '승진 심사 가능') + ' → ' + nextRk.name;
          } else if (needM != null) {
            msW = nextRk.name + ' 승진까지 근속 ' + mon + '/' + needM + '개월';
          } else {
            msW = '다음 진급 ' + nextRk.name;
          }
        } else {
          msW = '최고 직급 · ' + job.name;
        }
      }
      var cat = ''; try { cat = (sim && sim.jobDirCatOf) ? String(sim.jobDirCatOf(job) || '') : ''; } catch (e10) { cat = ''; }
      var tgW;
      if (cat === 'agency') {
        tgW = { subtab: 'puborgs', secKey: 'career:puborgs|pbodir', kw: '공공기관 디렉터리', label: '공공기관 →', reason: 'puborg' };
      } else {
        tgW = { subtab: 'job', sel: '#my-job-card', kw: '내 현재 직업', label: '직장 →', reason: 'worker' };
      }
      var chipsW = [];
      if (coEmp && coEmp.name) chipsW.push({ k: 'company', label: '🏢 ' + coEmp.name });
      out.kind = 'worker';
      out.title = job.name + (ri.name ? ' · ' + ri.name : '');
      out.grade = ri.name || '';
      out.milestone = msW;
      out.chips = chipsW;
      out.target = tgW;
      out.extra = { jobId: job.id, cat: cat, months: mon, perf: perf, company: coEmp ? String(coEmp.name || '') : '' };
      return finishOut(out);
    }

    /* 5) 무직 — 정년(만 60세 이상)은 은퇴, 그 외는 취준 (B298 P3) */
    var certN = 0;
    try { certN = Object.keys(p.certs || {}).filter(function (id) { return !!p.certs[id]; }).length; } catch (e11) { certN = 0; }
    var eduTxt = ''; try { eduTxt = (sim && sim.stageLabel) ? String(sim.stageLabel(s) || '') : ''; } catch (e12) { eduTxt = ''; }
    var ageNow = 0; try { ageNow = (sim && typeof sim.ageOf === 'function') ? safeNum(sim.ageOf(s), 0) : 0; } catch (e13) { ageNow = 0; }
    if (ageNow >= RETIRE_AGE) {
      var ageInt = Math.floor(ageNow);
      out.kind = 'retired';
      out.title = '만 ' + ageInt + '세' + (eduTxt ? ' · ' + eduTxt : '');
      out.grade = '';
      out.milestone = '경력·자산 관리로 노후 준비 · 자격 ' + certN + '종';
      out.target = { subtab: 'job', secKey: 'career:jobdir|jobdirectory', kw: '직업 선택', label: '일자리·경력 →', reason: 'retired' };
      out.extra = { certN: certN, age: ageInt, retired: true };
      return finishOut(out);
    }
    var msJ = '취득 자격 ' + certN + '종' + (certN > 0 ? ' · 자격증 활용 지원' : ' · 첫 직장 도전');
    out.kind = 'jobseeker';
    out.title = '구직 중 · ' + (eduTxt || '학교 밖');
    out.grade = '';
    out.milestone = msJ;
    out.target = { subtab: 'job', secKey: 'career:jobdir|jobdirectory', kw: '직업 선택', label: '직업 찾기 →', reason: 'jobseek' };
    out.extra = { certN: certN };
    return finishOut(out);
  }

  function finishOut(out) {
    out.badgeKey = out.kind;
    out.badge = KIND_LABEL[out.kind] || KIND_LABEL.jobseeker;
    var tg = out.target || {};
    out.sig = [out.kind, out.title, out.grade, out.milestone, tg.reason || '', tg.subtab || '', tg.sel || '', tg.secKey || ''].join('|');
    return out;
  }

  /* ─────────────────────────── HTML 생성 ─────────────────────────── */
  function goBtnHtml(tg) {
    var lbl = (tg && tg.label) || '바로가기 →';
    var reason = (tg && tg.reason) || '';
    return '<button type="button" class="cu294-go" data-ux294-go="1" data-ux294-reason="' + esc(reason) + '" aria-label="커리어 관련 섹션으로 이동">' + esc(lbl) + '</button>';
  }
  function stripHtml(sm) {
    if (!sm) return '';
    var kind = sm.kind || 'jobseeker';
    var badge = sm.badge || KIND_LABEL[kind] || KIND_LABEL.jobseeker;
    var tg = sm.target || {};
    var chips = '';
    if (sm.chips && sm.chips.length) {
      chips = '<div class="cu294-chips">' + sm.chips.map(function (c) {
        return '<span class="cu294-chip" data-ux294-chip="' + esc(c.k) + '">' + esc(c.label) + '</span>';
      }).join('') + '</div>';
    }
    return '<div class="career-ux294-strip" data-ux294-strip="1" data-ux294-kind="' + esc(kind) + '" data-ux294-reason="' + esc(tg.reason || '') + '" data-ux294-sig="' + esc(sm.sig || '') + '" role="region" aria-label="커리어 한눈에">'
      + '<div class="cu294-head">'
      + '<span class="cu294-badge" data-ux294-badge="' + esc(kind) + '">' + esc(badge) + '</span>'
      + '<span class="cu294-title" data-ux294-title="' + esc(sm.title || '') + '" data-ux294-grade="' + esc(sm.grade || '') + '">' + esc(sm.title || '') + '</span>'
      + goBtnHtml(tg)
      + '</div>'
      + '<div class="cu294-line">'
      + '<span class="cu294-nextlbl">다음 목표</span>'
      + '<span class="cu294-ms" data-ux294-milestone="' + esc(sm.milestone || '') + '">' + esc(sm.milestone || '') + '</span>'
      + '</div>'
      + chips
      + '</div>';
  }

  /* ─────────────────────────── CSS ─────────────────────────── */
  function injectCss() {
    try {
      if (!DOC || !DOC.head) return false;
      if (DOC.getElementById(CSS_ID)) return true;
      var st = DOC.createElement('style');
      st.id = CSS_ID;
      st.textContent =
        '.career-ux294-strip{margin:6px 0 4px;padding:9px 10px;border-radius:14px;background:var(--fill,rgba(255,255,255,.08));border:1px solid rgba(130,168,255,.24);font-size:12px;line-height:1.4;min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;word-break:keep-all}' +
        '.cu294-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-width:0}' +
        '.cu294-badge{display:inline-flex;align-items:center;flex:0 0 auto;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:800;line-height:1.35;white-space:nowrap;border:1px solid transparent;box-sizing:border-box}' +
        '.cu294-badge[data-ux294-badge="student"]{background:rgba(125,211,252,.16);border-color:rgba(125,211,252,.40);color:#BAE6FD}' +
        '.cu294-badge[data-ux294-badge="jobseeker"]{background:rgba(184,200,218,.14);border-color:rgba(184,200,218,.34);color:#D7E3F0}' +
        '.cu294-badge[data-ux294-badge="worker"]{background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.40);color:#BBF7D0}' +
        '.cu294-badge[data-ux294-badge="med"]{background:rgba(96,165,250,.18);border-color:rgba(96,165,250,.42);color:#BFDBFE}' +
        '.cu294-badge[data-ux294-badge="military"]{background:rgba(163,230,53,.16);border-color:rgba(163,230,53,.40);color:#D9F99D}' +
        '.cu294-badge[data-ux294-badge="retired"]{background:rgba(45,212,191,.16);border-color:rgba(45,212,191,.40);color:#99F6E4}' +
        '.cu294-title{font-weight:800;color:var(--text,#F2F6FB);font-size:12.5px;min-width:0;flex:1 1 110px;overflow-wrap:anywhere}' +
        '.cu294-go{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;margin-left:auto;min-height:32px;padding:0 10px;border-radius:9px;border:1px solid rgba(130,168,255,.55);background:rgba(130,168,255,.16);color:#DCE7FF;font-size:11px;font-weight:800;line-height:1.2;white-space:nowrap;cursor:pointer;touch-action:manipulation}' +
        '.cu294-go:active{transform:scale(.97)}' +
        '.cu294-line{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 6px;margin-top:6px;min-width:0;font-size:11.5px;line-height:1.4;color:var(--quiet,#B8C8DA)}' +
        '.cu294-nextlbl{flex:0 0 auto;padding:1px 6px;border-radius:99px;background:rgba(130,168,255,.14);border:1px solid rgba(130,168,255,.30);color:#DCE7FF;font-size:10px;font-weight:800;white-space:nowrap}' +
        '.cu294-ms{min-width:0;color:var(--text,#F2F6FB);font-weight:700;overflow-wrap:anywhere;word-break:keep-all}' +
        '.cu294-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px;min-width:0}' +
        '.cu294-chip{display:inline-flex;align-items:center;max-width:100%;padding:1px 7px;border-radius:99px;font-size:10.5px;line-height:1.35;box-sizing:border-box;background:rgba(184,200,218,.12);border:1px solid rgba(184,200,218,.28);color:var(--quiet,#B8C8DA);overflow-wrap:anywhere}' +
        '.cu294-flash{animation:cu294flash 1.8s ease-out 1}' +
        '@keyframes cu294flash{0%{background-color:rgba(130,168,255,.36)}100%{background-color:transparent}}';
      DOC.head.appendChild(st);
      return true;
    } catch (e) { return false; }
  }

  /* ─────────────────────────── DOM 주입 ─────────────────────────── */
  function makeStripEl(sm) {
    var wrap = DOC.createElement('div');
    wrap.innerHTML = stripHtml(sm);
    return wrap.firstElementChild;
  }
  function isCareerTab() {
    try { var A = root.RW_APP; return !!(A && A.UI && A.UI.tab === 'career'); } catch (e) { return false; }
  }
  function childStrips(container) {
    var out = [];
    if (!container) return out;
    var kids = container.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].getAttribute && kids[i].getAttribute('data-ux294-strip') === '1') out.push(kids[i]);
    }
    return out;
  }
  /* 커리어 탭 최상단(#screen 첫 자식 앞)에 스트립 1개만 유지(멱등) */
  function ensureCareerStrip(sm) {
    if (!DOC) return false;
    var scr = DOC.getElementById('screen');
    if (!scr) return false;
    var changed = false;
    var existing = childStrips(scr);
    var first = scr.firstElementChild;
    if (existing.length) {
      var keep = (first && first.getAttribute && first.getAttribute('data-ux294-strip') === '1') ? first : existing[0];
      for (var i = 0; i < existing.length; i++) {
        if (existing[i] !== keep) { try { scr.removeChild(existing[i]); changed = true; } catch (e0) { } }
      }
      if (keep !== first) { try { scr.insertBefore(keep, first); changed = true; } catch (e1) { } }
      if (keep.getAttribute('data-ux294-sig') !== sm.sig) {
        var el2 = makeStripEl(sm);
        if (el2 && keep.parentNode) { keep.parentNode.replaceChild(el2, keep); changed = true; }
      }
      return changed;
    }
    var el = makeStripEl(sm);
    if (!el) return false;
    try {
      if (first) scr.insertBefore(el, first); else scr.appendChild(el);
      return true;
    } catch (e2) { return false; }
  }
  function syncStripIds() {
    if (!DOC) return;
    var strips = DOC.querySelectorAll('[data-ux294-strip="1"]');
    if (!strips.length) return;
    var primary = null;
    var scr = DOC.getElementById('screen');
    if (scr) primary = scr.querySelector('[data-ux294-strip="1"]');
    if (!primary) primary = strips[0];
    for (var i = 0; i < strips.length; i++) {
      var el = strips[i];
      if (el === primary) {
        if (el.id !== STRIP_ID) { try { el.id = STRIP_ID; } catch (e0) { el.setAttribute('id', STRIP_ID); } }
      } else if (el.id === STRIP_ID) {
        try { el.removeAttribute('id'); } catch (e1) { }
      }
    }
  }
  function apply() {
    if (!DOC) return 0;
    var changed = 0;
    try {
      if (!isCareerTab()) { syncStripIds(); return 0; }
      var A = root.RW_APP;
      var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
      if (!s || !s.player) return 0;
      var sm = summarize(s);
      if (ensureCareerStrip(sm)) changed++;
      syncStripIds();
    } catch (e) { }
    return changed;
  }

  /* ─────────────────────────── 스케줄러 · 관찰자 ─────────────────────────── */
  var _applyTimer = null, _bound = false, _obs = null;
  function scheduleApply() {
    try {
      if (!DOC || !DOC.getElementById) return;
      if (_applyTimer != null) return;
      /* [B312] setTimeout(0) → 마이크로태스크 — DOM 변이와 같은 태스크(같은 페인트 프레임) 안에서 주입해 1프레임 늦은 2차 페인트(깜빡임) 제거 */
      var run = function () { _applyTimer = null; try { apply(); } catch (e) { } };
      if (typeof queueMicrotask === 'function') { _applyTimer = 1; queueMicrotask(run); }
      else if (typeof Promise === 'function') { _applyTimer = 1; Promise.resolve().then(run); }
      else { _applyTimer = setTimeout(run, 0); }
    } catch (e) { }
  }
  function bind() {
    if (_bound || !DOC || !DOC.addEventListener) return false;
    _bound = true;
    DOC.addEventListener('click', onClick, false);
    try {
      if (typeof root.MutationObserver === 'function' || typeof MutationObserver === 'function') {
        var MO = root.MutationObserver || MutationObserver;
        _obs = new MO(function () { if (root.__RW_UX_SYNC_B312) return; scheduleApply(); });
        var scr = DOC.getElementById('screen'); if (scr) { try { _obs.observe(scr, { childList: true, subtree: true }); } catch (e0) { } }
        var ov = DOC.getElementById('overlay'); if (ov) { try { _obs.observe(ov, { childList: true, subtree: true }); } catch (e1) { } }
      }
    } catch (e2) { }
    try { DOC.addEventListener('DOMContentLoaded', function () { try { injectCss(); scheduleApply(); } catch (e3) { } }, { once: true }); } catch (e4) { }
    try { root.addEventListener('load', function () { try { scheduleApply(); } catch (e5) { } }); } catch (e6) { }
    scheduleApply();
    return true;
  }

  /* ─────────────────────────── 1탭 이동 + 자동 펼침 + 부드러운 스크롤 ─────────────────────────── */
  var _followToken = 0;
  function findAnchor(tg) {
    if (!DOC || !tg) return null;
    var scr = DOC.getElementById('screen');
    if (!scr) return null;
    var i, el;
    if (tg.sel) {
      try { el = scr.querySelector(tg.sel); if (el) return el; } catch (e0) { }
    }
    var secs = scr.querySelectorAll('section.sec, section.career-sec');
    if (tg.secKey) {
      for (i = 0; i < secs.length; i++) {
        var ds = secs[i].getAttribute('data-sec') || '';
        if (ds === tg.secKey) return secs[i];
      }
      for (i = 0; i < secs.length; i++) {
        var ds2 = secs[i].getAttribute('data-sec') || '';
        if (ds2.indexOf(tg.secKey) >= 0) return secs[i];
      }
    }
    if (tg.kw) {
      var ss = scr.querySelectorAll('section.sec');
      for (i = 0; i < ss.length; i++) {
        var t = ss[i].querySelector('.sec-t');
        var tx = t ? (t.textContent || '') : '';
        if (tx.indexOf(tg.kw) >= 0) return ss[i];
      }
    }
    return null;
  }
  function openSection(sec) {
    if (!sec) return false;
    if (sec.classList.contains('open')) return true;
    var head = sec.querySelector('.sec-h');
    if (head) { try { head.click(); } catch (e0) { } }
    if (!sec.classList.contains('open')) {
      sec.classList.add('open');
      if (head) head.setAttribute('aria-expanded', 'true');
      try {
        var A = root.RW_APP, UI = A && A.UI;
        var key = sec.getAttribute('data-sec') || '';
        if (UI && UI.openSections && typeof UI.openSections.set === 'function' && key) UI.openSections.set(key, true);
      } catch (e1) { }
    } else {
      var h2 = sec.querySelector('.sec-h');
      if (h2) h2.setAttribute('aria-expanded', 'true');
    }
    return sec.classList.contains('open');
  }
  function openAncestorDetails(el) {
    var opened = 0, guard = 0;
    while (el && el !== DOC.body && guard++ < 40) {
      if (el.tagName === 'DETAILS' && !el.open) { try { el.open = true; opened++; } catch (e0) { } }
      el = el.parentElement;
    }
    return opened;
  }
  function sectionOf(el) {
    try {
      if (!el) return null;
      if (el.tagName === 'SECTION' && el.classList && el.classList.contains('sec')) return el;
      return el.closest ? el.closest('section.sec') : null;
    } catch (e) { return null; }
  }
  function followOpenAndScroll(tg) {
    if (!DOC) return null;
    tg = tg || {};
    var scr = DOC.getElementById('screen');
    var anchor = findAnchor(tg);
    var sec = sectionOf(anchor);
    var opened = sec ? openSection(sec) : false;
    if (!sec && anchor && anchor.tagName === 'SECTION') sec = anchor;
    var detailsOpened = 0;
    try { detailsOpened = openAncestorDetails(anchor); } catch (eD) { }
    var res = {
      reason: tg.reason || '', subtab: tg.subtab || '', sel: tg.sel || '', secKey: tg.secKey || '',
      matched: !!anchor, matchedSec: sec ? (sec.getAttribute('data-sec') || sec.id || '') : (anchor ? (anchor.id || '') : null),
      opened: !!opened, detailsOpened: detailsOpened, scrolled: false, top: null, flashed: false
    };
    if (!scr || !anchor) { API._lastFollow = res; return res; }
    var target = sec || anchor;
    try {
      var r = target.getBoundingClientRect(), sr = scr.getBoundingClientRect();
      var top = Math.max(0, Math.round(scr.scrollTop + (r.top - sr.top) - 10));
      res.top = top;
      if (typeof scr.scrollTo === 'function') scr.scrollTo({ top: top, behavior: 'smooth' });
      else scr.scrollTop = top;
      res.scrolled = true;
    } catch (e0) {
      try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); res.scrolled = true; } catch (e1) { }
    }
    try {
      var flashEl = sec ? (sec.querySelector('.sec-h') || sec) : anchor;
      flashEl.classList.add('cu294-flash');
      res.flashed = true;
      setTimeout(function () { try { flashEl.classList.remove('cu294-flash'); } catch (e2) { } }, 1900);
    } catch (e3) { }
    try {
      res.scrollHeight = scr.scrollHeight; res.clientHeight = scr.clientHeight;
      var tr = target.getBoundingClientRect(), sr2 = scr.getBoundingClientRect();
      res.visTop = Math.round(tr.top - sr2.top);
    } catch (e4) { }
    API._lastFollow = res;
    return res;
  }
  function scheduleFollow(tg) {
    var token = ++_followToken;
    var run = function () { if (token === _followToken) { try { followOpenAndScroll(tg); } catch (e) { } } };
    if (typeof root.requestAnimationFrame === 'function') {
      root.requestAnimationFrame(function () { setTimeout(run, 70); });
    } else {
      setTimeout(run, 70);
    }
  }
  function closeModalIfAny() {
    var A = root.RW_APP, UI = A && A.UI;
    if (!UI) return;
    if (UI.modal) {
      try { if (typeof A.closeModal === 'function') A.closeModal(); } catch (e0) { }
      if (UI.modal) {
        UI.modal = null; UI._modalScroll = 0;
        try { if (typeof A.renderOverlay === 'function') A.renderOverlay(); } catch (e1) { }
      }
    }
  }
  /* 대상 서브탭으로 이동 — 재직 중이면 직업권 집중 모드 유지(대상 탭이 직업권 전용 탭이 아니면 탐색 모드로 전환) */
  function manualNavigate(tg) {
    var A = root.RW_APP;
    if (!A || !A.UI) return false;
    var UI = A.UI;
    var s = (typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    var p = s && s.player;
    UI.tab = 'career';
    UI.sub = UI.sub || {};
    var employed = !!(p && p.job);
    var subtab = tg && tg.subtab ? tg.subtab : 'edu';
    if (employed) {
      /* 재직 중: 기본은 직업권 집중 모드. 직업권 전용 탭에 없는 서브탭이면 탐색 모드로 전환한다. */
      var focusSubs = focusSubsOf(s, p);
      if (focusSubs && focusSubs.indexOf(subtab) >= 0) { UI.careerExploreB156 = false; }
      else { UI.careerExploreB156 = true; }
    }
    UI.sub.career = subtab;
    UI.modal = null; UI._modalScroll = 0;
    try { if (typeof A.renderOverlay === 'function') A.renderOverlay(); } catch (e0) { }
    try {
      UI.dirty = true;
      if (typeof A.renderScreen === 'function') A.renderScreen();
      if (typeof A.updateHUD === 'function') A.updateHUD();
    } catch (e1) { return false; }
    return true;
  }
  /* careerFocusSubsB156(s,p) 미러 — 재직자의 직업권 전용 탭 목록(읽기 전용) */
  var FOCUS_MAP_B294 = {
    corp: ['job', 'edu', 'cert'], finance: ['job', 'edu', 'cert'], pro: ['pro', 'firms4', 'job', 'edu', 'cert'],
    public: ['public', 'branch', 'elect', 'edu', 'cert'], agency: ['job', 'puborgs', 'edu', 'cert'],
    medical: ['pro', 'job', 'edu', 'cert'], transport: ['job', 'x3jobs', 'edu', 'cert'],
    edu_media: ['sport', 'job', 'edu', 'cert'], service: ['job', 'edu', 'cert'], night: ['job', 'edu', 'cert']
  };
  var PRO_PANEL_B294 = ['hanui', 'customs_agent', 'admin_agent', 'architect', 'actuary', 'tech_expert', 'airline_pilot', 'sea_pilot', 'mgmt_doctor', 'patent_atty', 'teacher', 'orphan_care', 'corp_audit', 'edu_audit', 'audit', 'univ_prof'];
  var BRANCH_B294 = ['assembly', 'executive', 'prosecution', 'cio', 'court', 'constitutional', 'procurement'];
  var SPORT_B294 = ['coach', 'manager', 'analyst', 'trainer', 'agent', 'referee'];
  function focusSubsOf(s, p) {
    if (!p || !p.job) return ['job', 'edu', 'cert'];
    var job = null; try { job = life && life.JOB_MAP ? life.JOB_MAP[p.job.id] : null; } catch (e0) { job = null; }
    if (!job) return null;
    var cat = 'corp'; try { cat = (sim && sim.jobDirCatOf) ? String(sim.jobDirCatOf(job) || 'corp') : 'corp'; } catch (e1) { cat = 'corp'; }
    var out = [];
    function add(id) { if (id && out.indexOf(id) < 0) out.push(id); }
    var base = (FOCUS_MAP_B294[cat] || FOCUS_MAP_B294.corp).slice();
    if (cat === 'public' && BRANCH_B294.indexOf(p.job.id) >= 0) base = ['branch', 'elect', 'public', 'edu', 'cert'];
    if (cat === 'edu_media' && SPORT_B294.indexOf(p.job.id) < 0) base = ['job', 'sport', 'edu', 'cert'];
    base.forEach(add);
    if (PRO_PANEL_B294.indexOf(p.job.id) >= 0) add('pro');
    if (s && s.x4 && cat === 'pro') add('firms4');
    if (p.job.id === 'soldier') {
      var br = p.job.branch || (p.military && p.military.branch) || 'army';
      add(br === 'navy' || br === 'marine' ? 'naval' : (br === 'air' ? 'airForce' : 'army'));
    }
    return out;
  }
  /* [→] 1탭: 커리어 탭 이동 → 대상 서브탭 렌더 → 섹션 자동 펼침 + 스크롤 + 플래시 */
  function goNext() {
    var A = root.RW_APP;
    var s = (A && typeof A.S === 'function') ? A.S() : (sim ? sim.state : null);
    if (!A || !s || !s.player || !A.UI) return false;
    var sm = summarize(s);
    var tg = sm.target || targetOf(sm);
    closeModalIfAny();
    var nav = manualNavigate(tg);
    if (!nav) return false;
    scheduleFollow(tg);
    return true;
  }
  function onClick(ev) {
    try {
      var t = ev && ev.target;
      if (!t || !t.closest) return;
      var btn = t.closest('[data-ux294-go]');
      if (!btn) return;
      if (ev.preventDefault) ev.preventDefault();
      if (ev.stopPropagation) ev.stopPropagation();
      goNext();
    } catch (e) { }
  }

  /* ─────────────────────────── 초기화 · API 노출 ─────────────────────────── */
  try { injectCss(); } catch (eI0) { }
  try { bind(); } catch (eI1) { }
  if (DOC && DOC.readyState === 'loading') {
    try { DOC.addEventListener('DOMContentLoaded', function () { try { bind(); scheduleApply(); } catch (eD0) { } }, { once: true }); } catch (eD1) { }
  } else if (DOC) {
    try { bind(); scheduleApply(); } catch (eD2) { }
  }

  var API = {
    v: 294, VERSION: VERSION, STRIP_ID: STRIP_ID, CSS_ID: CSS_ID,
    KIND_ORDER: KIND_ORDER, KIND_LABEL: KIND_LABEL, MIL_BRANCH_KO: MIL_BRANCH_KO,
    esc: esc, fmtNum: fmtNum, safeNum: safeNum,
    isMilServing: isMilServing, medBlock: medBlock, targetOf: targetOf, targetEdu: targetEdu,
    summarize: summarize, stripHtml: stripHtml, goBtnHtml: goBtnHtml,
    injectCss: injectCss, apply: apply, scheduleApply: scheduleApply, bind: bind,
    isCareerTab: isCareerTab, childStrips: childStrips, ensureCareerStrip: ensureCareerStrip, syncStripIds: syncStripIds,
    findAnchor: findAnchor, sectionOf: sectionOf, openSection: openSection, openAncestorDetails: openAncestorDetails,
    followOpenAndScroll: followOpenAndScroll, scheduleFollow: scheduleFollow,
    closeModalIfAny: closeModalIfAny, manualNavigate: manualNavigate, focusSubsOf: focusSubsOf,
    goNext: goNext, onClick: onClick
  };
  root.RW_CAREER_UX294 = API;
  if (sim) { try { sim.careerUx294 = API; } catch (eS) { } }
  if (typeof module !== 'undefined' && module.exports) module.exports = { v: VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
