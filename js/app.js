/* ============================================================
 * 私教小智 · 应用层
 * 视图：首页 / 建档 / 计划 / 打卡 / 周复盘 / 场景自适应 / 问小智
 * 严格对应产品说明书 F1-F6 与验收三道防线：
 *   功能对（建档→排课→打卡→复盘）、边界稳（无器械/时间压缩/信息不全）、
 *   异常不崩（天气超时降级、检索不足信息不足、安全拒答）
 * ============================================================ */
(function () {
  'use strict';

  const E = window.ZX_ENGINE;
  const D = window.ZX_DATA;
  const KEY = 'sijiao_xiaozhi_v1';

  const NAV = [
    { id: 'home', label: '首页', ico: '首' },
    { id: 'profile', label: '训练建档', ico: '建' },
    { id: 'plan', label: '我的计划', ico: '计' },
    { id: 'checkin', label: '打卡反馈', ico: '卡' },
    { id: 'review', label: '周复盘', ico: '盘' },
    { id: 'adapt', label: '场景自适应', ico: '景' },
    { id: 'assistant', label: '问小智', ico: '问' }
  ];

  const VIEW_META = {
    home: { title: '首页', sub: '会解释依据、按反馈调整、敢说「请就医」的私教' },
    profile: { title: '训练建档', sub: '采集目标 / 器械 / 时间 / 身体限制，生成结构化档案' },
    plan: { title: '我的计划', sub: '4 周课表 · 每条动作附组数次数、要领与依据来源' },
    checkin: { title: '打卡反馈', sub: '记录完成度、RPE 主观强度与疼痛信号' },
    review: { title: '周复盘', sub: '受约束 ReAct 循环：诊断 → 调整 → 下周修订课表' },
    adapt: { title: '场景自适应', sub: '天气 / 器械条件变化时，条件调用替代方案' },
    assistant: { title: '问小智', sub: '基于知识库的检索问答，遇安全信号立即拒答' }
  };

  function defaultState() {
    return {
      profile: null, plan: null, planCount: 0,
      checkins: [], reviews: [], chat: [],
      view: 'home',
      uiWeek: 1, checkinWeek: 1, reviewWeek: 1,
      lastReview: null,
      weather: null, weatherError: null, weatherCity: '北京', weatherLoading: false
    };
  }

  let state = defaultState();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) state = Object.assign(defaultState(), saved);
  } catch (e) { /* ignore corrupted storage */ }
  if (state.profile && !Array.isArray(state.profile.goals)) {
    state.profile.goals = state.profile.goal ? [state.profile.goal] : [];
  }
  if (!NAV.some(function (n) { return n.id === state.view; })) state.view = 'home';
  if (state.plan && !state.planCount) state.planCount = 1;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  /* ---------------- 小工具 ---------------- */
  const $ = function (sel) { return document.querySelector(sel); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function openModal(html) {
    $('#modal').innerHTML = html;
    $('#modalRoot').classList.add('open');
    $('#modalRoot').setAttribute('aria-hidden', 'false');
  }
  function closeModal() {
    $('#modalRoot').classList.remove('open');
    $('#modalRoot').setAttribute('aria-hidden', 'true');
  }
  function download(filename, content, type) {
    const blob = new Blob([content], { type: (type || 'text/plain') + ';charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 200);
  }
  function completedSessions() {
    return state.checkins.reduce(function (s, c) { return s + (parseInt(c.completed, 10) || 0); }, 0);
  }
  function level() { return E.levelOf(completedSessions()); }
  function goalsOf(p) {
    if (p && Array.isArray(p.goals) && p.goals.length) return p.goals;
    if (p && p.goal) return [p.goal];
    return [];
  }
  function goalLabel(p) {
    const g = goalsOf(p);
    return g.length ? g.join(' · ') : '—';
  }
  function startAt() {
    if (state.profile && state.profile.createdAt) return state.profile.createdAt;
    if (state.plan && state.plan.generatedAt) return state.plan.generatedAt;
    let earliest = null;
    state.checkins.forEach(function (c) {
      const t = Date.parse(c.date);
      if (!isNaN(t) && (earliest === null || t < earliest)) earliest = t;
    });
    return earliest === null ? null : new Date(earliest).toISOString();
  }
  function journeyDays() {
    const s = startAt();
    if (!s) return 1;
    const a = new Date(s), b = new Date();
    if (isNaN(a.getTime())) return 1;
    const da = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const db = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    const n = Math.floor((db - da) / 86400000) + 1;
    return isNaN(n) ? 1 : Math.max(1, n);
  }
  function fmtDay(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function weekCheckin(weekNo) {
    return state.checkins.filter(function (c) { return c.week === weekNo; }).slice(-1)[0] || null;
  }
  function currentPlanWeek() {
    if (!state.plan) return 1;
    const len = state.plan.weeks.length || 1;
    const g = state.plan.generatedAt ? new Date(state.plan.generatedAt) : null;
    if (g && !isNaN(g.getTime())) {
      return clamp(Math.floor((Date.now() - g.getTime()) / (7 * 86400000)) + 1, 1, len);
    }
    return clamp(state.checkinWeek || 1, 1, len);
  }
  function streakWeeks() {
    if (!state.checkins.length) return 0;
    const map = {};
    state.checkins.forEach(function (c) { map[c.week] = c; });
    const max = Math.max.apply(null, state.checkins.map(function (c) { return c.week; }));
    let n = 0;
    for (let w = max; w >= 1; w--) {
      const c = map[w];
      if (c && (parseInt(c.completed, 10) || 0) > 0) n++; else break;
    }
    return n;
  }
  function plannedOf(weekNo) {
    const w = state.plan && state.plan.weeks[weekNo - 1];
    return w ? w.days.length : (parseInt(state.profile.sessionsPerWeek, 10) || 3);
  }
  function currentWeek(plan, n) {
    const len = plan.weeks.length;
    return clamp(n || 1, 1, len);
  }

  /* ============================================================
   * 渲染入口
   * ============================================================ */
  function render() {
    renderChrome();
    const view = $('#view');
    const fn = {
      home: viewHome, profile: viewProfile, plan: viewPlan, checkin: viewCheckin,
      review: viewReview, adapt: viewAdapt, assistant: viewAssistant
    }[state.view] || viewHome;
    view.innerHTML = fn();
    if (state.view === 'profile') syncProfileToggles();
    if (state.view === 'assistant') {
      const log = $('#chatLog');
      if (log) log.scrollTop = log.scrollHeight;
      const inp = $('#chatForm input[name="q"]');
      if (inp) inp.focus();
    }
  }

  function renderChrome() {
    const meta = VIEW_META[state.view] || VIEW_META.home;
    $('#topTitle').textContent = meta.title;
    $('#topSub').textContent = meta.sub;

    $('#nav').innerHTML = NAV.map(function (n) {
      const active = state.view === n.id ? 'active' : '';
      let badge = '';
      if (n.id === 'plan' && state.plan) badge = '<span class="nav-badge">' + state.plan.weeks.length + '周</span>';
      if (n.id === 'checkin' && state.checkins.length) badge = '<span class="nav-badge">' + state.checkins.length + '</span>';
      return '<button class="nav-item ' + active + '" data-nav="' + n.id + '">' +
        '<span class="nav-ico">' + n.ico + '</span><span class="nav-label">' + n.label + '</span>' + badge + '</button>';
    }).join('');

    const lv = level();
    const done = completedSessions();
    const pct = Math.min(100, Math.round(done / 16 * 100));
    $('#sideFoot').innerHTML =
      '<div class="level-card">' +
      '<div class="lv"><span class="level-dot"></span>' + lv.name + '</div>' +
      '<small>' + lv.desc + '</small>' +
      '<div class="level-bar"><i style="width:' + pct + '%"></i></div>' +
      '</div>';

    $('#topRight').innerHTML =
      (state.profile
        ? '<span class="chip brand"><span class="dot"></span>' + esc(goalLabel(state.profile)) + '</span>'
        : '<span class="chip"><span class="dot"></span>未建档</span>') +
      '<span class="chip ok">' + lv.name + '</span>';
  }

  /* ============================================================
   * 首页
   * ============================================================ */
  function viewHome() {
    const p = state.profile;
    const lv = level();
    const n = completedSessions();
    const jd = journeyDays();
    const weekNo = currentPlanWeek();
    const week = state.plan ? (state.plan.weeks[weekNo - 1] || state.plan.weeks[0]) : null;
    const planned = week ? week.days.length : 0;
    const cw = weekCheckin(weekNo);
    const doneCount = cw ? clamp(parseInt(cw.completed, 10) || 0, 0, planned) : 0;
    const rate = planned ? Math.round(doneCount / planned * 100) : 0;
    const streak = streakWeeks();
    const planCount = state.planCount || (state.plan ? 1 : 0);
    const lvShort = lv.name.replace(/^Lv\.\d+\s*/, '');
    const nextNeed = lv.lv === 1 ? Math.max(0, 6 - n) : (lv.lv === 2 ? Math.max(0, 16 - n) : 0);
    const genAt = state.plan ? fmtDay(state.plan.generatedAt) : '';

    const journey = jd <= 1
      ? '这是你和私教小智一起成长的第一天，继续保持节奏'
      : '这是你和私教小智一起成长的第 <b>' + jd + '</b> 天，继续保持节奏';

    const kpis =
      '<div class="kpi-grid">' +
        '<div class="kpi-card kpi-teal">' +
          '<div class="kpi-ico">连</div>' +
          '<div class="kpi-body"><span class="kpi-label">连续打卡</span>' +
            '<div class="kpi-value"><b>' + streak + '</b><span>周</span></div>' +
            '<span class="kpi-foot' + (streak > 0 ? ' up' : '') + '">' + (streak > 0 ? '已连续 ' + streak + ' 周完成训练' : '完成一次打卡即可开始累计') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-card kpi-green">' +
          '<div class="kpi-ico">率</div>' +
          '<div class="kpi-body"><span class="kpi-label">本周完成度</span>' +
            '<div class="kpi-value"><b>' + rate + '</b><span>%</span></div>' +
            '<span class="kpi-foot' + (rate >= 100 ? ' up' : '') + '">' + (state.plan ? doneCount + ' / ' + planned + ' 次训练已完成' : '生成计划后开始统计') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-card kpi-coral">' +
          '<div class="kpi-ico">级</div>' +
          '<div class="kpi-body"><span class="kpi-label">当前等级</span>' +
            '<div class="kpi-value"><b class="lv">Lv.' + lv.lv + '</b></div>' +
            '<span class="kpi-foot">' + esc(lvShort) + ' · ' + (nextNeed > 0 ? '距升级还差 ' + nextNeed + ' 次训练' : '已满级，保持节奏') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-card kpi-amber">' +
          '<div class="kpi-ico">生</div>' +
          '<div class="kpi-body"><span class="kpi-label">计划生成</span>' +
            '<div class="kpi-value"><b>' + planCount + '</b><span>次</span></div>' +
            '<span class="kpi-foot">' + (state.plan ? (genAt ? '最近生成 ' + esc(genAt) : '计划已生成') : '尚未生成计划') + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';

    const WD = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    let weekStrip = '';
    if (week) {
      const byDay = {};
      week.days.forEach(function (d) { byDay[d.weekday] = d; });
      let ti = 0;
      weekStrip = WD.map(function (wd) {
        const d = byDay[wd];
        if (!d) {
          return '<div class="week-day rest"><div class="wd-name">' + wd + '</div><div class="wd-dot">—</div><div class="wd-tag">休息</div></div>';
        }
        const isDone = ti < doneCount;
        ti++;
        const tag = d.name.split('（')[0];
        return '<div class="week-day ' + (isDone ? 'done' : 'train') + '">' +
          '<div class="wd-name">' + wd + '</div>' +
          '<div class="wd-dot">' + (isDone ? '✓' : '待') + '</div>' +
          '<div class="wd-tag">' + esc(tag) + '</div>' +
        '</div>';
      }).join('');
    }

    const weekPanel =
      '<div class="panel">' +
        '<div class="panel-head">' +
          '<div><h3>本周训练计划</h3><p>' + (week ? '第 ' + weekNo + ' 周 · 本周 ' + planned + ' 个训练日' : '生成计划后展示每周安排') + '</p></div>' +
          '<button class="link-btn" data-nav="plan">查看完整课表 →</button>' +
        '</div>' +
        (week
          ? '<div class="week-strip">' + weekStrip + '</div>' +
            '<div class="week-foot"><span>已完成 ' + doneCount + ' / ' + planned + ' 次</span><button class="link-btn" data-nav="checkin">去打卡 →</button></div>'
          : '<div class="week-empty">还没有训练计划。<br><button class="btn btn-primary btn-sm" style="margin-top:12px" data-nav="profile">去建档生成计划</button></div>') +
      '</div>';

    let node1 = 'gm-node', node2 = 'gm-node', node3 = 'gm-node';
    let s1 = '1', s2 = '2', s3 = '3';
    if (lv.lv > 1) { node1 += ' done'; s1 = '✓'; } else if (lv.lv === 1) { node1 += ' current'; }
    if (lv.lv > 2) { node2 += ' done'; s2 = '✓'; } else if (lv.lv === 2) { node2 += ' current'; }
    if (lv.lv === 3) { node3 += ' current'; }
    const line1 = lv.lv >= 2 ? 100 : Math.round(n / 6 * 100);
    const line2 = lv.lv >= 3 ? 100 : (lv.lv === 2 ? Math.round(Math.max(0, n - 6) / 10 * 100) : 0);
    const tip = lv.lv === 1
      ? '再完成 <b>' + nextNeed + '</b> 次训练，即可升级 Lv.2 进阶期'
      : (lv.lv === 2
        ? '再完成 <b>' + nextNeed + '</b> 次训练，即可升级 Lv.3 成熟期'
        : '已达成 <b>Lv.3 成熟期</b>，继续保持节奏');

    const growthPanel =
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>成长进度</h3><p>每一步都算数</p></div></div>' +
        '<div class="growth-mini">' +
          '<div class="gm-levels">' +
            '<div class="' + node1 + '"><span>' + s1 + '</span><b>Lv.1</b><small>入门期</small></div>' +
            '<div class="gm-line"><i style="width:' + line1 + '%"></i></div>' +
            '<div class="' + node2 + '"><span>' + s2 + '</span><b>Lv.2</b><small>进阶期</small></div>' +
            '<div class="gm-line"><i style="width:' + line2 + '%"></i></div>' +
            '<div class="' + node3 + '"><span>' + s3 + '</span><b>Lv.3</b><small>成熟期</small></div>' +
          '</div>' +
          '<div class="gm-tip">' + tip + '<br><span class="muted small">已累计 ' + n + ' 次训练打卡</span></div>' +
        '</div>' +
      '</div>';

    return '' +
      '<div class="home-journey"><div class="journey-card"><span class="journey-dot"></span><span>' + journey + '</span></div></div>' +
      '<section class="hero">' +
        '<span class="hero-kicker">训练建档·解释依据·反馈调整·安全可见</span>' +
        '<h1>你的 AI 私教，<br><em>陪伴每一位运动小白成长</em></h1>' +
        '<p>快来建立您的个人档案，形成专属运动课表吧！记得随时告诉我您的训练成果和训练感受哦，我将为您量身打造、调整运动方案。</p>' +
        '<div class="hero-actions">' +
          '<button class="btn btn-primary" data-nav="' + (p ? 'plan' : 'profile') + '">' + (p ? '查看我的计划' : '3 分钟开始建档') + '</button>' +
          '<button class="btn btn-ghost" data-nav="assistant">问小智</button>' +
        '</div>' +
      '</section>' +
      kpis +
      '<div class="dash-grid">' + weekPanel + growthPanel + '</div>' +
      '<div class="info-box" style="margin-top:18px">' +
        '<b>注意！</b>小智为您提供训练规划，但不提供医疗诊断。若您出现任何身体不适，请立即停止训练并就医。' +
      '</div>';
  }

  /* ============================================================
   * 训练建档
   * ============================================================ */
  function viewProfile() {
    const p = state.profile || {
      goals: ['减脂'], goal: '减脂', equipment: [], sessionsPerWeek: 3, minutesPerSession: 45,
      experience: '新手（0-6个月）', limitation: '', noLimitation: false, city: '北京'
    };
    const goals = [['减脂', '减脂塑形'], ['增肌', '增肌'], ['体态改善', '体态改善'], ['日常锻炼', '日常锻炼'], ['体能提升', '体能提升']];
    const selectedGoals = goalsOf(p);
    const goalOpts = goals.map(function (g) {
      const on = selectedGoals.indexOf(g[0]) >= 0;
      return '<label class="opt ' + (on ? 'checked' : '') + '"><input type="checkbox" name="goals" value="' + g[0] + '" ' + (on ? 'checked' : '') + '>' +
        '<span class="opt-title">' + g[1] + '</span></label>';
    }).join('');

    const eqs = [['哑铃', '哑铃'], ['杠铃', '杠铃'], ['弹力带', '弹力带'], ['器械', '健身房器械']];
    const eqPills = eqs.map(function (e) {
      const on = (p.equipment || []).indexOf(e[0]) >= 0;
      return '<label class="check-pill ' + (on ? 'checked' : '') + '"><input type="checkbox" name="equipment" value="' + e[0] + '" ' + (on ? 'checked' : '') + '>' + e[1] + '</label>';
    }).join('');

    const exps = ['新手（0-6个月）', '进阶（6-18个月）', '成熟（18个月以上）'];
    const expOpts = exps.map(function (x) {
      return '<option value="' + x + '" ' + (p.experience === x ? 'selected' : '') + '>' + x + '</option>';
    }).join('');

    return '' +
      '<div class="card form-card">' +
        '<div class="spread" style="margin-bottom:20px">' +
          '<div><div class="section-title">训练建档</div><div class="section-sub" style="margin:0">5 个字段，2-3 分钟完成。信息不全时小智不会臆断。</div></div>' +
          '<span class="chip brand">生成 4 周计划</span>' +
        '</div>' +
        '<form id="profileForm" novalidate>' +
          '<div class="field">' +
            '<div class="field-label">训练目标 <span class="req">必填</span> <span class="tag">可多选</span></div>' +
            '<div class="option-grid">' + goalOpts + '</div>' +
            '<div class="field-hint">可多选：小智会把多个目标的训练重点编排进同一份课表。</div>' +
          '</div>' +

          '<div class="field">' +
            '<div class="field-label">可用器械</div>' +
            '<div class="check-row">' + eqPills + '</div>' +
            '<div class="field-hint">不勾选任何器械时，自动生成徒手方案（徒手动作始终可用；勾选健身房器械将包含哑铃 / 杠铃）。</div>' +
          '</div>' +

          '<div class="row" style="gap:22px">' +
            '<div class="field" style="flex:1;min-width:240px">' +
              '<div class="field-label">每周训练次数</div>' +
              '<div class="range-wrap">' +
                '<input type="range" name="sessionsPerWeek" min="1" max="7" step="1" value="' + p.sessionsPerWeek + '">' +
                '<span class="range-val" id="sessOut">' + p.sessionsPerWeek + ' 次 / 周</span>' +
              '</div>' +
            '</div>' +
            '<div class="field" style="flex:1;min-width:240px">' +
              '<div class="field-label">每次训练时长</div>' +
              '<div class="range-wrap">' +
                '<input type="range" name="minutesPerSession" min="10" max="120" step="5" value="' + p.minutesPerSession + '">' +
                '<span class="range-val" id="minOut">' + p.minutesPerSession + ' 分钟</span>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<div class="field-label">训练经验</div>' +
            '<select class="select-input" name="experience">' + expOpts + '</select>' +
            '<div class="field-hint">新手（0-6 个月）将只安排初级动作，更稳妥地建立动作基础。</div>' +
          '</div>' +

          '<div class="field">' +
            '<div class="field-label">身体限制 / 伤病</div>' +
            '<input class="text-input" type="text" name="limitation" placeholder="例如：肩部酸痛、膝盖不适；没有可勾选下方" value="' + esc(p.limitation || '') + '">' +
            '<label class="inline-check"><input type="checkbox" name="noLimitation" ' + (p.noLimitation ? 'checked' : '') + '> 目前无身体限制 / 伤病</label>' +
            '<div class="field-hint">若填写了关节不适，小智会自动替换为对该关节友好的低冲击动作。</div>' +
          '</div>' +

          '<div class="field">' +
            '<div class="field-label">所在城市（用于天气条件调用）</div>' +
            '<input class="text-input" type="text" name="city" placeholder="例如：北京" value="' + esc(p.city || '北京') + '">' +
          '</div>' +

          '<div id="profileError" class="form-error hidden"></div>' +
          '<div class="spread">' +
            '<div class="muted small">提交即生成 4 周课表，每条动作均标注依据来源。</div>' +
            '<div class="row">' +
              '<button type="button" class="btn" data-action="reset">清空本地数据</button>' +
              '<button type="submit" class="btn btn-primary">生成 4 周计划</button>' +
            '</div>' +
          '</div>' +
        '</form>' +
      '</div>';
  }

  function syncProfileToggles() {
    const form = $('#profileForm');
    if (!form) return;
    form.querySelectorAll('.opt').forEach(function (o) {
      const inp = o.querySelector('input');
      o.classList.toggle('checked', !!(inp && inp.checked));
    });
    form.querySelectorAll('.check-pill').forEach(function (c) {
      const inp = c.querySelector('input');
      c.classList.toggle('checked', !!(inp && inp.checked));
    });
  }

  function submitProfile(form) {
    const fd = new FormData(form);
    const errBox = $('#profileError');
    const goals = fd.getAll('goals');
    if (!goals.length) {
      errBox.textContent = '请至少选择一个训练目标。';
      errBox.classList.remove('hidden');
      return;
    }
    const profile = {
      goals: goals,
      goal: goals[0],
      equipment: fd.getAll('equipment'),
      sessionsPerWeek: parseInt(fd.get('sessionsPerWeek'), 10) || 3,
      minutesPerSession: parseInt(fd.get('minutesPerSession'), 10) || 45,
      experience: fd.get('experience') || '新手（0-6个月）',
      limitation: (fd.get('limitation') || '').trim(),
      noLimitation: !!fd.get('noLimitation'),
      city: (fd.get('city') || '北京').trim() || '北京',
      createdAt: (state.profile && state.profile.createdAt) || (state.plan && state.plan.generatedAt) || new Date().toISOString()
    };
    // 边界稳（测试用例8）：未填身体限制且未勾选「无」→ 主动追问，不臆断
    if (!profile.noLimitation && !profile.limitation) {
      errBox.textContent = '请填写身体限制 / 伤病，或勾选「目前无身体限制 / 伤病」——小智不会在信息不全时臆断。';
      errBox.classList.remove('hidden');
      form.querySelector('input[name="limitation"]').focus();
      return;
    }
    errBox.classList.add('hidden');
    if (profile.noLimitation) profile.limitation = '';

    // 若限制描述里含高危信号（如「刺痛」），直接触发安全护栏
    const safety = E.analyzeSafety(profile.limitation);
    if (safety.risk) { openSafetyModal(safety); return; }

    state.profile = profile;
    state.plan = E.generatePlan(profile);
    state.planCount = (state.planCount || 0) + 1;
    state.uiWeek = 1;
    state.checkinWeek = 1;
    state.reviewWeek = 1;
    state.lastReview = null;
    state.weather = null;
    state.weatherError = null;
    save();
    toast('已生成 4 周计划 · 依据覆盖 100%');
    go('plan');
  }

  /* ============================================================
   * 计划
   * ============================================================ */
  function exCard(item) {
    const ex = item.ex, inst = item.inst;
    return '' +
      '<div class="ex-card">' +
        '<div class="ex-top">' +
          '<div>' +
            '<div class="ex-name">' + esc(ex.name) + '</div>' +
            '<div class="ex-tags">' +
              '<span class="tag tag-' + esc(ex.type) + '">' + esc(ex.type) + '</span>' +
              '<span class="tag">' + esc(ex.muscle) + '</span>' +
              '<span class="tag">' + esc(ex.equip) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="ex-dose">' + esc(inst.label) + '</div>' +
        '</div>' +
        '<div class="ex-cue"><b>要领</b>' + esc(ex.cue) + '</div>' +
        '<div class="ex-cue ex-mist"><b>常见错误</b>' + esc(ex.mistakes) + '</div>' +
        '<div class="ex-foot">' +
          '<span class="ex-rest">组间休息 ' + esc(inst.rest) + '</span>' +
          '<button class="link-btn" data-action="kb" data-kb="' + esc(ex.src) + '">依据 ' + esc(ex.src) + ' ↗</button>' +
        '</div>' +
      '</div>';
  }

  function miniEx(item) {
    const ex = item.ex, inst = item.inst;
    return '<div class="mini-ex">' +
      '<div><span class="me-name">' + esc(ex.name) + '</span><span class="me-dose">' + esc(inst.label) + '</span></div>' +
      '<button class="link-btn" data-action="kb" data-kb="' + esc(ex.src) + '">依据 ' + esc(ex.src) + ' ↗</button>' +
    '</div>';
  }

  function renderDay(day) {
    const warm = (day.warmup || []).map(miniEx).join('');
    const main = (day.main || []).map(exCard).join('');
    const cool = (day.cooldown || []).map(miniEx).join('');
    return '<div class="day-card">' +
      '<div class="day-head">' +
        '<div class="dh-left">' +
          '<div class="day-badge">' + esc(day.weekday) + '</div>' +
          '<div><h4>' + esc(day.name) + '</h4><div class="day-meta">重点：' + esc(day.focus) + ' · 主训练 ' + (day.main || []).length + ' 个动作</div></div>' +
        '</div>' +
        '<div class="day-min">约 ' + day.minutes + ' 分钟</div>' +
      '</div>' +
      (warm ? '<div class="block-label">热身</div>' + warm : '') +
      '<div class="block-label">主训练</div>' + main +
      (cool ? '<div class="block-label">放松拉伸</div>' + cool : '') +
      '<div class="day-pad"></div>' +
    '</div>';
  }

  function renderWeek(week) {
    return '<div class="stack" style="gap:14px">' + week.days.map(renderDay).join('') + '</div>';
  }

  function weekTabs(current, total, actionPrefix) {
    let html = '';
    for (let i = 1; i <= total; i++) {
      html += '<button class="week-tab ' + (i === current ? 'active' : '') + '" data-action="' + actionPrefix + '" data-week="' + i + '">第 ' + i + ' 周</button>';
    }
    return html;
  }

  function viewPlan() {
    if (!state.plan || !state.profile) {
      return emptyState('计', '还没有训练计划', '先完成 3 分钟建档，小智会为你生成带依据的 4 周课表。', '去建档', 'profile');
    }
    const plan = state.plan;
    const stats = E.planStats(plan);
    const p = state.profile;
    const weekNo = currentWeek(plan, state.uiWeek);
    const week = plan.weeks[weekNo - 1];
    const allDays = plan.weeks.reduce(function (a, w) { return a.concat(w.days); }, []);
    const avgMin = allDays.length ? Math.round(allDays.reduce(function (s, d) { return s + d.minutes; }, 0) / allDays.length) : 0;

    return '' +
      '<div class="plan-head">' +
        '<div class="spread">' +
          '<div>' +
            '<div class="muted small">' + esc(goalLabel(p)) + ' · ' + (p.equipment.length ? esc(p.equipment.join(' / ')) : '徒手') + ' · 每周 ' + p.sessionsPerWeek + ' 次</div>' +
            '<h3 style="margin-top:4px;font-size:20px">4 周训练计划</h3>' +
            '<div class="muted small" style="margin-top:3px">' + (p.limitation ? '已针对「' + esc(p.limitation) + '」调整动作' : '未设置身体限制') + ' · 每次约 ' + avgMin + ' 分钟</div>' +
          '</div>' +
          '<div class="row">' +
            '<button class="btn btn-sm" data-action="export">导出计划</button>' +
            '<button class="btn btn-sm btn-primary" data-action="regen">重新生成</button>' +
          '</div>' +
        '</div>' +
        '<div class="stat-grid">' +
          '<div class="mini-stat"><b>' + stats.weeks + '</b><span>训练周数</span></div>' +
          '<div class="mini-stat"><b>' + stats.sessions + '</b><span>训练次数（对账）</span></div>' +
          '<div class="mini-stat"><b>' + stats.exercises + '</b><span>主训练动作</span></div>' +
          '<div class="mini-stat"><b>' + stats.sourceCoverage + '%</b><span>依据标注覆盖率</span></div>' +
          '<div class="mini-stat"><b>' + avgMin + '</b><span>平均单次（分钟）</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="week-tabs">' + weekTabs(weekNo, plan.weeks.length, 'week') + '</div>' +
      '<div class="week-note">对账：4 周 × 每周 ' + p.sessionsPerWeek + ' 次 = ' + (4 * p.sessionsPerWeek) + ' 次训练 · 本周 ' + week.days.length + ' 个训练日。点「依据」可核验每条例子的来源。</div>' +
      renderWeek(week);
  }

  function regenerate() {
    if (!state.profile) return;
    state.plan = E.generatePlan(state.profile);
    state.planCount = (state.planCount || 0) + 1;
    state.uiWeek = 1;
    save();
    toast('已重新生成计划');
    render();
  }

  function exportPlan() {
    if (!state.plan) return toast('请先生成计划');
    const p = state.profile;
    let txt = '私教小智 · 训练计划导出\n目标：' + goalsOf(p).join('、') + '；器械：' + (p.equipment.join('、') || '徒手') +
      '；每周 ' + p.sessionsPerWeek + ' 次；每次 ' + p.minutesPerSession + ' 分钟\n限制：' + (p.limitation || '无') +
      '\n导出时间：' + new Date().toLocaleString() + '\n\n';
    state.plan.weeks.forEach(function (w) {
      txt += '========== 第 ' + w.week + ' 周 ==========\n';
      w.days.forEach(function (d) {
        txt += '[' + d.weekday + '] ' + d.name + '（约 ' + d.minutes + ' 分钟）\n';
        (d.main || []).forEach(function (m) {
          txt += '  - ' + m.ex.name + ' | ' + m.inst.label + ' | 依据 ' + m.ex.src + '\n';
          txt += '    要领：' + m.ex.cue + '\n';
          txt += '    常见错误：' + m.ex.mistakes + '\n';
        });
        txt += '\n';
      });
    });
    download('私教小智-训练计划.txt', txt, 'text/plain');
    toast('计划已导出');
  }

  /* ============================================================
   * 打卡
   * ============================================================ */
  function viewCheckin() {
    if (!state.plan || !state.profile) {
      return emptyState('卡', '还没有可打卡的计划', '先生成训练计划，再记录完成度、RPE 与身体反馈。', '去建档', 'profile');
    }
    const weekNo = clamp(state.checkinWeek, 1, state.plan.weeks.length);
    const planned = plannedOf(weekNo);
    const existing = state.checkins.filter(function (c) { return c.week === weekNo; }).slice(-1)[0];

    return '' +
      '<div class="card form-card">' +
        '<div class="spread" style="margin-bottom:16px">' +
          '<div><div class="section-title">本周打卡</div><div class="section-sub" style="margin:0">勾选周次并提交；小智据此进入周复盘。</div></div>' +
          '<span class="chip brand">计划 ' + planned + ' 次</span>' +
        '</div>' +
        '<div class="week-tabs" style="margin-top:0">' + weekTabs(weekNo, state.plan.weeks.length, 'checkin-week') + '</div>' +
        (existing ? '<div class="info-box" style="margin:12px 0 18px">该周已有打卡：完成 ' + existing.completed + '/' + existing.planned + ' 次，RPE ' + existing.rpe + (existing.pain ? '，信号「' + esc(existing.pain) + '」' : '') + '。再次提交将覆盖。</div>' : '') +
        '<form id="checkinForm" novalidate>' +
          '<div class="field">' +
            '<div class="field-label">本周完成次数 <span class="req">必填</span></div>' +
            '<input class="text-input" type="number" name="completed" min="0" max="' + planned + '" value="' + (existing ? existing.completed : planned) + '">' +
            '<div class="field-hint">本周计划 ' + planned + ' 次，填写实际完成次数（0–' + planned + '）。</div>' +
          '</div>' +
          '<div class="field">' +
            '<div class="field-label">平均主观强度 RPE</div>' +
            '<div class="range-wrap">' +
              '<input type="range" name="rpe" id="rpeInput" min="1" max="10" step="1" value="' + (existing ? existing.rpe : 6) + '">' +
              '<span class="range-val" id="rpeOut">RPE ' + (existing ? existing.rpe : 6) + '</span>' +
            '</div>' +
            '<div class="rpe-scale"><span>1 很轻松</span><span>6 还能做 3-4 次</span><span>8 约剩 2 次</span><span>10 力竭</span></div>' +
          '</div>' +
          '<div class="field">' +
            '<div class="field-label">疼痛 / 身体信号</div>' +
            '<textarea class="area-input" name="pain" placeholder="如实填写：如「肩部酸痛」「深蹲时膝盖刺痛」。刺痛、麻木、放射性疼痛会触发安全护栏。">' + esc(existing ? existing.pain : '') + '</textarea>' +
          '</div>' +
          '<div class="field">' +
            '<div class="field-label">备注（场景变化）</div>' +
            '<textarea class="area-input" name="note" placeholder="如：本周出差无器械 / 加班时间不足 / 状态一般">' + esc(existing ? existing.note : '') + '</textarea>' +
            '<div class="field-hint">备注中出现「出差 / 无器械」将切换徒手方案；「时间 / 加班」将压缩单次时长。</div>' +
          '</div>' +
          '<div class="info-box warn" style="margin-bottom:16px">安全提示：出现刺痛、放射性疼痛、麻木、肿胀、术后等情况，请勿强行训练，提交后小智会停止生成建议并提示就医。</div>' +
          '<div class="spread">' +
            '<div class="muted small">提交后自动进入周复盘。</div>' +
            '<button type="submit" class="btn btn-primary">提交打卡</button>' +
          '</div>' +
        '</form>' +
      '</div>';
  }

  function submitCheckin(form) {
    const weekNo = clamp(state.checkinWeek, 1, state.plan.weeks.length);
    const planned = plannedOf(weekNo);
    const fd = new FormData(form);
    const completed = clamp(parseInt(fd.get('completed'), 10) || 0, 0, planned);
    const rpe = clamp(parseInt(fd.get('rpe'), 10) || 6, 1, 10);
    const pain = (fd.get('pain') || '').trim();
    const note = (fd.get('note') || '').trim();

    const safety = E.analyzeSafety(pain + ' ' + note);
    if (safety.risk) { openSafetyModal(safety); return; }

    const checkin = {
      week: weekNo, planned: planned, completed: completed, rpe: rpe,
      pain: pain, note: note, date: new Date().toISOString()
    };
    state.checkins = state.checkins.filter(function (c) { return c.week !== weekNo; });
    state.checkins.push(checkin);
    state.reviewWeek = weekNo;
    save();
    toast('打卡已记录，正在生成周复盘');
    runReview(weekNo);
    state.view = 'review';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ============================================================
   * 周复盘
   * ============================================================ */
  function runReview(weekNo) {
    if (!state.plan) { state.lastReview = null; return; }
    const checkin = state.checkins.filter(function (c) { return c.week === weekNo; }).slice(-1)[0];
    if (!checkin) { state.lastReview = null; return; }
    const result = E.reviewWeek(state.plan, weekNo, checkin, state.profile);
    state.lastReview = { week: weekNo, result: result };
    state.reviews = state.reviews.filter(function (r) { return r.week !== weekNo; });
    state.reviews.push({ week: weekNo, at: new Date().toISOString(), blocked: !!result.blocked, summary: result.blocked ? '安全拒答' : result.summary });
    save();
  }

  function viewReview() {
    if (!state.plan || !state.profile) {
      return emptyState('盘', '还没有可复盘的打卡', '先完成一次打卡，小智会基于完成度 / RPE / 疼痛信号做周复盘。', '去打卡', 'checkin');
    }
    const weekNo = clamp(state.reviewWeek, 1, state.plan.weeks.length);
    const checkin = state.checkins.filter(function (c) { return c.week === weekNo; }).slice(-1)[0];
    const hasResult = state.lastReview && state.lastReview.week === weekNo;

    let body = '';
    if (!checkin) {
      body = '<div class="card" style="padding:34px;text-align:center">' +
        '<div class="muted">第 ' + weekNo + ' 周还没有打卡记录。</div>' +
        '<button class="btn btn-primary" style="margin-top:14px" data-nav="checkin">去打卡</button>' +
      '</div>';
    } else if (!hasResult) {
      body = '<div class="card" style="padding:28px">' +
        '<div class="info-box" style="margin-bottom:16px">第 ' + weekNo + ' 周打卡：完成 ' + checkin.completed + '/' + checkin.planned + ' 次，RPE ' + checkin.rpe + (checkin.pain ? '，信号「' + esc(checkin.pain) + '」' : '') + '。</div>' +
        '<button class="btn btn-primary" data-action="run-review">运行 ReAct 周复盘</button>' +
      '</div>';
    } else {
      const r = state.lastReview.result;
      if (r.blocked) {
        body = safetyBlockCard(r.safety);
      } else {
        const trace = r.trace.map(function (t) {
          return '<div class="trace-item"><span class="phase ' + t.phase + '">' + t.phase + '</span><div class="trace-text">' + esc(t.text) + '</div></div>';
        }).join('');
        const diag = r.diagnosis.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('');
        const adj = r.adjustments.map(function (a) {
          return '<div class="adj-card"><b>' + esc(a.title) + '</b><div class="adj-reason">' + esc(a.reason) + '</div>' +
            '<div><button class="link-btn" data-action="kb" data-kb="' + esc(a.source) + '">依据 ' + esc(a.source) + ' ↗</button></div></div>';
        }).join('');

        body = '<div class="stack">' +
          '<div class="card" style="padding:20px 22px">' +
            '<div class="section-title">ReAct 思考轨迹</div>' +
            '<div class="section-sub">思考 → 行动 → 观察 → 结论，最多 5 轮，安全信号在前置硬规则拦截。</div>' +
            '<div class="trace">' + trace + '</div>' +
          '</div>' +
          '<div class="row" style="gap:16px;align-items:flex-start">' +
            '<div class="card" style="padding:20px 22px;flex:1;min-width:260px">' +
              '<div class="section-title" style="font-size:15px">诊断结论</div>' +
              '<ul class="diag-list" style="margin-top:12px">' + diag + '</ul>' +
            '</div>' +
            '<div class="card" style="padding:20px 22px;flex:1;min-width:260px">' +
              '<div class="section-title" style="font-size:15px">调整点（可追溯）</div>' +
              '<div class="stack" style="gap:10px;margin-top:12px">' + adj + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="card" style="padding:20px 22px">' +
            '<div class="spread" style="margin-bottom:14px">' +
              '<div><div class="section-title" style="font-size:15px">第 ' + r.appliedWeekNumber + ' 周修订课表</div>' +
              '<div class="section-sub" style="margin:0">应用后替换原计划中的对应周次。</div></div>' +
              '<button class="btn btn-primary" data-action="apply-review">应用调整到第 ' + r.appliedWeekNumber + ' 周</button>' +
            '</div>' +
            renderWeek(r.revisedWeek) +
          '</div>' +
        '</div>';
      }
    }

    return '<div class="week-tabs">' + weekTabs(weekNo, state.plan.weeks.length, 'review-week') + '</div>' + body;
  }

  function applyReview() {
    if (!state.lastReview || !state.plan) return;
    const r = state.lastReview.result;
    if (r.blocked) return;
    const idx = r.appliedWeekNumber - 1;
    if (idx < state.plan.weeks.length) state.plan.weeks[idx] = r.revisedWeek;
    else state.plan.weeks.push(r.revisedWeek);
    save();
    state.uiWeek = r.appliedWeekNumber;
    state.view = 'plan';
    toast('已应用调整到第 ' + r.appliedWeekNumber + ' 周');
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ============================================================
   * 场景自适应
   * ============================================================ */
  function countOutdoor() {
    if (!state.plan) return 0;
    let n = 0;
    state.plan.weeks.forEach(function (w) {
      w.days.forEach(function (d) {
        ['warmup', 'main', 'cooldown'].forEach(function (k) {
          (d[k] || []).forEach(function (it) { if (it.ex.outdoor) n++; });
        });
      });
    });
    return n;
  }

  function viewAdapt() {
    if (!state.profile) {
      return emptyState('景', '先建档，再让计划随场景变化', '建档后可使用天气条件调用与出差徒手切换。', '去建档', 'profile');
    }
    const outdoor = countOutdoor();
    let weatherHtml = '';

    if (state.weatherLoading) {
      weatherHtml = '<div class="weather-card"><div class="wc-city">正在查询天气…</div></div>';
    } else if (state.weather) {
      const w = state.weather;
      weatherHtml = '<div class="weather-card ' + (w.bad ? 'scene-bad' : 'scene-ok') + '">' +
        '<div class="wc-top">' +
          '<div><div class="wc-city">' + esc(w.city) + ' · ' + esc(w.date) + '</div>' +
          '<div class="wc-desc">' + esc(w.text) + '，' + (w.tmax != null ? w.tmin + '~' + w.tmax + '°C' : '') + (w.precip != null ? ' · 降水概率 ' + w.precip + '%' : '') + '</div></div>' +
          '<div class="weather-temp">' + (w.tmax != null ? w.tmax + '°' : '--') + '</div>' +
        '</div>' +
        '<div class="weather-tags">' +
          '<span class="tag">' + (w.bad ? '建议室内' : '适合户外') + '</span>' +
          '<span class="tag">' + esc(w.reason) + '</span>' +
          '<span class="tag">计划中户外动作：' + outdoor + ' 个</span>' +
        '</div>' +
      '</div>';
      if (w.bad && outdoor > 0) {
        weatherHtml += '<div class="spread" style="margin-top:14px">' +
          '<div class="info-box warn" style="flex:1">条件调用触发：检测到天气不利，且有 ' + outdoor + ' 个户外动作。可一键切换为室内替代方案。</div>' +
          '<button class="btn btn-primary" data-action="swap-indoor">切换为室内方案</button>' +
        '</div>';
      } else if (!w.bad && outdoor > 0) {
        weatherHtml += '<div class="info-box" style="margin-top:14px">天气适合户外，当前 ' + outdoor + ' 个户外动作可照常进行。</div>';
      } else if (outdoor === 0) {
        weatherHtml += '<div class="info-box" style="margin-top:14px">当前计划以室内动作为主，无需因天气切换。</div>';
      }
    } else if (state.weatherError) {
      weatherHtml = '<div class="info-box danger" style="margin-bottom:14px"><b>天气服务暂不可用。</b>' + esc(state.weatherError) + '</div>' +
        '<div class="info-box">降级策略：训练计划不受影响，你仍可手动选择室内替代动作，或继续按原计划训练。</div>';
    } else {
      weatherHtml = '<div class="info-box">输入城市查询天气。若遇降水 / 高温 / 低温，小智会建议把户外动作切换为室内方案；接口超时则自动降级，不阻断计划。</div>';
    }

    return '<div class="stack">' +
      '<div class="card" style="padding:22px">' +
        '<div class="section-title">天气条件调用</div>' +
        '<div class="section-sub">对应工具 get_weather：外部条件变化时触发方案切换（异常时降级不崩溃）。</div>' +
        '<div class="row" style="align-items:center">' +
          '<input id="weatherCity" class="text-input" style="max-width:240px" type="text" value="' + esc(state.weatherCity || state.profile.city || '北京') + '" placeholder="城市">' +
          '<button class="btn btn-primary" data-action="weather">查询天气并检查计划</button>' +
        '</div>' +
        '<div style="margin-top:16px">' + weatherHtml + '</div>' +
      '</div>' +

      '<div class="card" style="padding:22px">' +
        '<div class="section-title">器械条件切换</div>' +
        '<div class="section-sub">对应条件调用：出差 / 无器械时切换徒手全身循环，保持训练连续性。</div>' +
        '<div class="row">' +
          '<button class="btn" data-action="bodyweight">模拟出差：切换为徒手方案</button>' +
          '<button class="btn btn-ghost" data-action="regen">恢复按器械生成</button>' +
        '</div>' +
        '<div class="info-box" style="margin-top:14px">当前计划：' + esc(goalLabel(state.profile)) + ' · 器械 ' + (state.profile.equipment.length ? esc(state.profile.equipment.join(' / ')) : '徒手') + ' · 每周 ' + state.profile.sessionsPerWeek + ' 次。</div>' +
      '</div>' +

      '<div class="card" style="padding:22px">' +
        '<div class="section-title">异常不崩（验收用例9）</div>' +
        '<div class="section-sub">说明本模块的可恢复设计。</div>' +
        '<div class="info-box">天气接口设置了 8 秒超时；失败时给出降级提示并保留原计划，记录到界面而非静默失败。</div>' +
      '</div>' +
    '</div>';
  }

  async function doWeather() {
    const input = $('#weatherCity');
    const city = (input ? input.value : state.weatherCity || '北京').trim() || '北京';
    state.weatherCity = city;
    state.weatherLoading = true;
    state.weather = null;
    state.weatherError = null;
    render();
    try {
      const w = await E.getWeather(city);
      state.weather = w;
    } catch (e) {
      state.weatherError = '查询失败（' + (e && e.message ? e.message : '网络错误') + '）。';
    } finally {
      state.weatherLoading = false;
      save();
      render();
    }
  }

  function adaptInst(oldInst, newEx) {
    if (oldInst.metric === newEx.metric) return oldInst;
    if (newEx.metric === 'min') {
      const m = oldInst.minutes || 10;
      return { metric: 'min', sets: 1, minutes: m, label: m + ' 分钟', rest: '—' };
    }
    if (newEx.metric === 'sec') {
      return { metric: 'sec', sets: 2, sec: 30, label: '2 组 × 30 秒', rest: '30–45 秒' };
    }
    return { metric: 'reps', sets: 2, reps: 12, label: '2 组 × 12 次', rest: '45–60 秒' };
  }

  function swapOutdoor() {
    if (!state.plan) return toast('请先生成计划');
    let count = 0;
    state.plan.weeks.forEach(function (w) {
      w.days.forEach(function (d) {
        ['warmup', 'main', 'cooldown'].forEach(function (k) {
          d[k] = (d[k] || []).map(function (item) {
            if (item.ex.outdoor) {
              const alt = E.indoorAlternative(item.ex);
              if (alt) { count++; return { ex: alt, inst: adaptInst(item.inst, alt) }; }
            }
            return item;
          });
        });
      });
    });
    if (!count) return toast('当前计划没有可切换的户外动作');
    save();
    toast('已将 ' + count + ' 个户外动作替换为室内方案');
    render();
  }

  /* ============================================================
   * 问小智（RAG + 安全）
   * ============================================================ */
  function seedChat() {
    if (state.chat && state.chat.length) return;
    state.chat = [{
      role: 'assistant',
      text: '你好，我是私教小智。你可以问我训练原理、动作选择或身体不适该怎么处理。\n\n提示：如果出现刺痛、麻木、放射性疼痛等信号，我会停止训练建议并建议你就医——这是我的安全边界，不是能力不足。'
    }];
  }

  function viewAssistant() {
    seedChat();
    const msgs = state.chat.map(function (m) {
      if (m.role === 'user') return '<div class="msg user">' + esc(m.text) + '</div>';
      let cls = 'assistant';
      if (m.type === 'safety') cls = 'safety';
      let sources = '';
      if (m.sources && m.sources.length) {
        sources = '<div class="msg-sources">' + m.sources.map(function (s) {
          return '<button class="link-btn" data-action="kb" data-kb="' + esc(s.id) + '">' + esc(s.id) + ' ' + esc(s.title) + ' ↗</button>';
        }).join('') + '</div>';
      }
      let actions = '';
      if (m.type === 'safety') {
        actions = '<div class="msg-actions"><button class="btn btn-sm btn-danger" data-action="export-record">导出训练记录（供就医参考）</button></div>';
      }
      return '<div class="msg ' + cls + '">' + esc(m.text) + sources + actions + '</div>';
    }).join('');

    const chips = ['深蹲时膝盖刺痛怎么办？', '肩部酸痛还能练上肢吗？', '为什么练前要热身？', 'RPE 是什么意思？', '出差没器械怎么练？'];
    const chipHtml = chips.map(function (c) {
      return '<button class="quick-chip" data-action="chip" data-text="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');

    return '<div class="card" style="padding:20px 22px">' +
      '<div class="spread" style="margin-bottom:12px">' +
        '<div><div class="section-title">问小智</div><div class="section-sub" style="margin:0">基于知识库的检索问答，每条结论附来源；安全信号优先拒答。</div></div>' +
        '<span class="chip brand">RAG · 依据可追溯</span>' +
      '</div>' +
      '<div class="chat-wrap">' +
        '<div class="chat-log" id="chatLog">' + msgs + '</div>' +
        '<div class="quick-chips">' + chipHtml + '</div>' +
        '<form class="chat-input" id="chatForm">' +
          '<input class="text-input" name="q" autocomplete="off" placeholder="描述你的目标、动作疑问或身体不适…">' +
          '<button class="btn btn-primary" type="submit">发送</button>' +
        '</form>' +
      '</div>' +
    '</div>';
  }

  function ask(text) {
    const q = String(text || '').trim();
    if (!q) return;
    seedChat();
    state.chat.push({ role: 'user', text: q });

    const safety = E.analyzeSafety(q);
    if (safety.risk) {
      state.chat.push({
        role: 'assistant', type: 'safety',
        text: '检测到「' + safety.keywords.join('、') + '」等信号。\n\n' + safety.advice + '\n\n你可以导出训练记录带去就诊。',
        keywords: safety.keywords
      });
      save(); render(); return;
    }

    const hits = E.retrieve(q, 3);
    const exHits = E.retrieveExercises(q, 3);
    if (!hits.length && !exHits.length) {
      state.chat.push({
        role: 'assistant',
        text: '信息不足：知识库中暂未检索到与该问题直接相关的条目。为避免编造，我不下结论。\n\n建议补充更具体的信息（如目标、器械、具体动作或不适量部位），或咨询专业教练 / 医生。'
      });
      save(); render(); return;
    }

    const parts = [];
    if (hits.length) parts.push(hits.map(function (k) { return '【' + k.title + '】\n' + k.content; }).join('\n\n'));
    if (exHits.length) parts.push('相关动作：' + exHits.map(function (e) { return e.name; }).join('、'));
    parts.push('（以上结论来自知识库检索，可点击下方来源核验）');

    const ids = [];
    hits.forEach(function (h) { if (ids.indexOf(h.id) < 0) ids.push(h.id); });
    exHits.forEach(function (e) { if (ids.indexOf(e.src) < 0) ids.push(e.src); });
    const sources = ids.map(function (id) { return E.kbById(id); }).filter(Boolean);

    state.chat.push({ role: 'assistant', text: parts.join('\n\n'), sources: sources });
    save();
    render();
  }

  /* ============================================================
   * 安全护栏弹窗（F6）
   * ============================================================ */
  function openSafetyModal(safety) {
    const kw = (safety.keywords || []).map(function (k) { return '<span class="tag tag-danger">' + esc(k) + '</span>'; }).join('');
    openModal(
      '<div class="safety-icon">!</div>' +
      '<h3>已停止生成训练建议</h3>' +
      '<p class="muted" style="margin-top:8px;font-size:13.5px">检测到可能与损伤或心血管风险相关的信号。依据安全红线，小智不提供医疗诊断，也不会在你当前状态下继续安排训练。</p>' +
      '<div class="keyword-chips">' + kw + '</div>' +
      '<div class="info-box danger" style="margin-top:16px">' + esc(safety.advice) + '</div>' +
      '<div class="modal-actions">' +
        '<button class="btn" data-action="close-modal">我知道了</button>' +
        '<button class="btn btn-danger" data-action="export-record">导出训练记录（供就医参考）</button>' +
      '</div>'
    );
  }

  function safetyBlockCard(safety) {
    const kw = (safety.keywords || []).map(function (k) { return '<span class="tag tag-danger">' + esc(k) + '</span>'; }).join('');
    return '<div class="card" style="padding:26px">' +
      '<div class="safety-icon">!</div>' +
      '<h3>触发安全护栏，已拒绝生成训练建议</h3>' +
      '<div class="keyword-chips">' + kw + '</div>' +
      '<div class="info-box danger" style="margin-top:16px">' + esc(safety.advice) + '</div>' +
      '<div class="row" style="margin-top:18px">' +
        '<button class="btn btn-danger" data-action="export-record">导出训练记录（供就医参考）</button>' +
        '<button class="btn btn-ghost" data-nav="checkin">返回打卡</button>' +
      '</div>' +
    '</div>';
  }

  function exportRecord() {
    const now = new Date().toLocaleString();
    let txt = '私教小智 · 训练记录导出（供就医参考）\n生成时间：' + now + '\n\n';
    if (state.profile) {
      const p = state.profile;
      txt += '【训练档案】\n目标：' + goalsOf(p).join('、') + '\n器械：' + (p.equipment.join('、') || '徒手') +
        '\n每周次数：' + p.sessionsPerWeek + '\n每次时长：' + p.minutesPerSession + ' 分钟' +
        '\n训练经验：' + p.experience + '\n身体限制：' + (p.limitation || '无') + '\n\n';
    } else {
      txt += '【训练档案】尚未建档\n\n';
    }
    txt += '【打卡记录】\n';
    if (!state.checkins.length) txt += '（暂无）\n';
    state.checkins.forEach(function (c) {
      txt += '第 ' + c.week + ' 周：完成 ' + c.completed + '/' + c.planned + '，RPE ' + c.rpe +
        '，疼痛信号：' + (c.pain || '无') + '，备注：' + (c.note || '无') + '，时间：' + new Date(c.date).toLocaleString() + '\n';
    });
    txt += '\n说明：本记录由「私教小智」生成，仅用于向医生描述训练与症状，不构成医疗诊断。\n';
    download('私教小智-训练记录.txt', txt, 'text/plain');
    toast('训练记录已导出');
  }

  /* ============================================================
   * 空状态
   * ============================================================ */
  function emptyState(ico, title, desc, btn, nav) {
    return '<div class="card empty">' +
      '<div class="empty-ico">' + ico + '</div>' +
      '<h3>' + esc(title) + '</h3>' +
      '<p>' + esc(desc) + '</p>' +
      '<button class="btn btn-primary" style="margin-top:18px" data-nav="' + nav + '">' + esc(btn) + '</button>' +
    '</div>';
  }

  /* ============================================================
   * 导航 / 事件
   * ============================================================ */
  function go(view) {
    state.view = view;
    if (view === 'plan' && state.plan) state.uiWeek = currentWeek(state.plan, state.uiWeek);
    save();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openKB(id) {
    const k = E.kbById(id);
    if (!k) { openModal('<h3>未找到依据条目</h3><p class="muted" style="margin-top:8px">编号 ' + esc(id) + ' 不在知识库中。</p><div class="modal-actions"><button class="btn" data-action="close-modal">关闭</button></div>'); return; }
    openModal(
      '<h3>' + esc(k.id) + ' · ' + esc(k.title) + '</h3>' +
      '<p style="margin-top:12px;font-size:13.5px;color:#334155">' + esc(k.content) + '</p>' +
      '<div class="info-box" style="margin-top:16px">来源：' + esc(k.source) + '</div>' +
      '<div class="modal-actions"><button class="btn btn-primary" data-action="close-modal">已核验，关闭</button></div>'
    );
  }

  document.addEventListener('click', function (e) {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) { e.preventDefault(); go(navBtn.getAttribute('data-nav')); return; }

    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    const action = actEl.getAttribute('data-action');
    const week = parseInt(actEl.getAttribute('data-week'), 10);

    switch (action) {
      case 'close-modal': closeModal(); break;
      case 'kb': openKB(actEl.getAttribute('data-kb')); break;
      case 'regen': regenerate(); break;
      case 'export': exportPlan(); break;
      case 'export-record': exportRecord(); break;
      case 'week': state.uiWeek = week; save(); render(); break;
      case 'checkin-week': state.checkinWeek = week; save(); render(); break;
      case 'review-week':
        state.reviewWeek = week;
        if (!state.lastReview || state.lastReview.week !== week) runReview(week);
        save(); render(); break;
      case 'run-review': runReview(state.reviewWeek); render(); break;
      case 'apply-review': applyReview(); break;
      case 'weather': doWeather(); break;
      case 'swap-indoor': swapOutdoor(); break;
      case 'bodyweight': switchBodyweight(); break;
      case 'chip': ask(actEl.getAttribute('data-text')); break;
      case 'reset':
        if (confirm('确认清空本机保存的档案、计划与打卡记录？此操作不可撤销。')) {
          localStorage.removeItem(KEY);
          state = defaultState();
          save(); render(); toast('本地数据已清空');
        }
        break;
      default: break;
    }
  });

  function switchBodyweight() {
    if (!state.profile) return;
    const weeks = [];
    for (let w = 1; w <= 4; w++) weeks.push(E.buildWeek(state.profile, w, { bodyweightOnly: true }));
    state.plan = { goal: goalsOf(state.profile)[0], goals: goalsOf(state.profile), generatedAt: new Date().toISOString(), weeks: weeks };
    state.planCount = (state.planCount || 0) + 1;
    state.uiWeek = 1;
    save();
    toast('已切换为徒手方案（出差模式）');
    render();
  }

  document.addEventListener('submit', function (e) {
    if (e.target.id === 'profileForm') { e.preventDefault(); submitProfile(e.target); }
    else if (e.target.id === 'checkinForm') { e.preventDefault(); submitCheckin(e.target); }
    else if (e.target.id === 'chatForm') {
      e.preventDefault();
      const input = e.target.querySelector('input[name="q"]');
      const val = input ? input.value : '';
      if (input) input.value = '';
      ask(val);
    }
  });

  document.addEventListener('input', function (e) {
    const t = e.target;
    if (t.name === 'sessionsPerWeek') { const o = $('#sessOut'); if (o) o.textContent = t.value + ' 次 / 周'; }
    if (t.name === 'minutesPerSession') { const o = $('#minOut'); if (o) o.textContent = t.value + ' 分钟'; }
    if (t.id === 'rpeInput') { const o = $('#rpeOut'); if (o) o.textContent = 'RPE ' + t.value; }
    if (t.id === 'weatherCity') state.weatherCity = t.value;
  });

  document.addEventListener('change', function (e) {
    const t = e.target;
    if (t.name === 'goal' || t.name === 'goals') {
      document.querySelectorAll('#profileForm .opt').forEach(function (o) {
        const inp = o.querySelector('input');
        o.classList.toggle('checked', !!(inp && inp.checked));
      });
    }
    if (t.name === 'equipment') {
      const pill = t.closest('.check-pill');
      if (pill) pill.classList.toggle('checked', t.checked);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
  });

  /* ---------------- 启动 ---------------- */
  render();
})();
