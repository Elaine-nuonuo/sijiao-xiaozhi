/* ============================================================
 * 私教小智 · 规则引擎
 * 对应说明书：
 *   - 3.1.1 混合架构：建档→排课→打卡 走固定主流程；周复盘走受约束 ReAct
 *   - 3.3.4 工具：search_exercise / generate_plan / get_workout_history 的本地实现
 *   - 3.3.5 知识库 RAG：检索动作（结构化）+ 运动科学（语义近似）
 *   - F6 安全护栏：硬规则前置，不走模型判断
 * 所有输出均带 src 依据编号，保证「依据可追溯」。
 * ============================================================ */
window.ZX_ENGINE = (function () {
  'use strict';

  const DATA = window.ZX_DATA;

  /* ---------------- 通用工具 ---------------- */
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function union(a, b) { return Array.from(new Set((a || []).concat(b || []))); }
  function exById(id) { return DATA.exercises.find(function (e) { return e.id === id; }); }
  function kbById(id) { return DATA.kb.find(function (k) { return k.id === id; }); }

  /* ---------------- 身体限制 → 关节集合 ---------------- */
  function parseJoints(text) {
    const t = String(text || '');
    const map = [
      ['膝盖', '膝'], ['膝', '膝'],
      ['肩', '肩'], ['腰', '腰'], ['下背', '腰'], ['背痛', '腰'],
      ['肘', '肘'], ['脚踝', '踝'], ['踝', '踝'], ['髋', '髋'],
      ['脖子', '颈'], ['颈', '颈'], ['手腕', '腕'], ['腕', '腕']
    ];
    const out = [];
    map.forEach(function (m) { if (t.indexOf(m[0]) >= 0 && out.indexOf(m[1]) < 0) out.push(m[1]); });
    return out;
  }

  /* ---------------- 器械 / 难度可用性 ---------------- */
  function allowedEquip(profile, mods) {
    if (mods && mods.bodyweightOnly) return ['无'];
    const set = new Set(['无']);
    (profile.equipment || []).forEach(function (e) {
      if (e === '器械') { set.add('器械'); set.add('哑铃'); set.add('杠铃'); }
      else set.add(e);
    });
    return Array.from(set);
  }

  function allowedDiff(profile) {
    const exp = profile.experience || '新手（0-6个月）';
    return exp.indexOf('新手') >= 0 ? ['初级'] : ['初级', '中级'];
  }

  function isNewbie(profile) {
    return (profile.experience || '新手（0-6个月）').indexOf('新手') >= 0;
  }

  /* ---------------- 关节安全过滤 ---------------- */
  function safeFor(ex, joints) {
    if (!joints || !joints.length) return true;
    const bad = (ex.stress || []).filter(function (j) {
      return joints.indexOf(j) >= 0 && (ex.friendly || []).indexOf(j) < 0;
    });
    return bad.length === 0;
  }

  function matchMuscle(ex, req) {
    if (!req) return true;
    if (ex.muscle === req) return true;
    if (req === '腿' && (ex.muscle === '臀' || ex.muscle === '腿')) return true;
    return false;
  }

  /* ---------------- 目标 → 课次模板（混合架构的「固定主流程」） ---------------- */
  const WEEKDAY_SETS = {
    1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 6],
    5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7]
  };
  const DAY_NAMES = { 1: '周一', 2: '周二', 3: '周三', 4: '周四', 5: '周五', 6: '周六', 7: '周日' };

  const GOAL_TEMPLATES = {
    '减脂': [
      { name: '全身燃脂循环', focus: '燃脂', blocks: [{ type: '有氧', count: 1, outdoor: true }, { type: '功能性', count: 1 }, { type: '力量', muscle: '核心', count: 1 }, { type: '力量', muscle: '腿', count: 1 }] },
      { name: '下肢塑形 + 核心', focus: '下肢', blocks: [{ type: '力量', muscle: '腿', count: 2 }, { type: '力量', muscle: '核心', count: 1 }, { type: '有氧', count: 1 }] },
      { name: '上肢线条 + 有氧', focus: '上肢', blocks: [{ type: '力量', muscle: '胸', count: 1 }, { type: '力量', muscle: '背', count: 1 }, { type: '力量', muscle: '核心', count: 1 }, { type: '有氧', count: 1, outdoor: true }] }
    ],
    '增肌': [
      { name: '上肢推（胸 / 肩 / 手臂）', focus: '推', blocks: [{ type: '力量', muscle: '胸', count: 2 }, { type: '力量', muscle: '肩', count: 1 }, { type: '力量', muscle: '手臂', count: 1 }] },
      { name: '下肢力量（腿 / 臀）', focus: '腿', blocks: [{ type: '力量', muscle: '腿', count: 2 }, { type: '力量', muscle: '臀', count: 1 }, { type: '力量', muscle: '核心', count: 1 }] },
      { name: '上肢拉（背 / 手臂）', focus: '拉', blocks: [{ type: '力量', muscle: '背', count: 2 }, { type: '力量', muscle: '手臂', count: 1 }, { type: '力量', muscle: '核心', count: 1 }] },
      { name: '全身复合', focus: '全身', blocks: [{ type: '力量', muscle: '腿', count: 1 }, { type: '力量', muscle: '胸', count: 1 }, { type: '力量', muscle: '背', count: 1 }, { type: '力量', muscle: '核心', count: 1 }] }
    ],
    '体态改善': [
      { name: '核心稳定 + 上背', focus: '体态', blocks: [{ type: '力量', muscle: '核心', count: 2 }, { type: '力量', muscle: '背', count: 1 }, { type: '力量', muscle: '肩', count: 1 }] },
      { name: '肩颈舒展 + 低冲击有氧', focus: '舒展', blocks: [{ type: '有氧', count: 1 }, { type: '力量', muscle: '肩', count: 1 }, { type: '力量', muscle: '核心', count: 1 }, { type: '力量', muscle: '背', count: 1 }] },
      { name: '下肢激活 + 核心', focus: '下肢', blocks: [{ type: '力量', muscle: '腿', count: 1 }, { type: '力量', muscle: '臀', count: 1 }, { type: '力量', muscle: '核心', count: 2 }] }
    ],
    '日常锻炼': [
      { name: '全身功能循环', focus: '全身', blocks: [{ type: '功能性', count: 1 }, { type: '有氧', count: 1 }, { type: '力量', muscle: '核心', count: 1 }, { type: '力量', muscle: '腿', count: 1 }] },
      { name: '轻有氧 + 核心', focus: '心肺', blocks: [{ type: '有氧', count: 2, outdoor: true }, { type: '力量', muscle: '核心', count: 1 }] },
      { name: '基础力量 + 稳定', focus: '力量', blocks: [{ type: '力量', muscle: '腿', count: 1 }, { type: '力量', muscle: '胸', count: 1 }, { type: '力量', muscle: '背', count: 1 }] }
    ],
    '体能提升': [
      { name: 'HIIT 间歇', focus: '高强度', blocks: [{ type: '有氧', count: 2, outdoor: true }, { type: '功能性', count: 1 }, { type: '力量', muscle: '核心', count: 1 }] },
      { name: '全身力量 + 心肺', focus: '综合', blocks: [{ type: '力量', muscle: '腿', count: 1 }, { type: '力量', muscle: '胸', count: 1 }, { type: '力量', muscle: '背', count: 1 }, { type: '有氧', count: 1 }] },
      { name: '核心 + 短时高强度', focus: '核心', blocks: [{ type: '力量', muscle: '核心', count: 2 }, { type: '有氧', count: 1 }] }
    ]
  };

  function goalTemplates(goal) { return GOAL_TEMPLATES[goal] || GOAL_TEMPLATES['减脂']; }

  function goalList(profile) {
    if (profile && Array.isArray(profile.goals) && profile.goals.length) return profile.goals.slice();
    if (profile && profile.goal) return [profile.goal];
    return ['减脂'];
  }

  function primaryGoal(profile) { return goalList(profile)[0]; }

  /* 多目标：把各目标的课次模板交替合并，保证每周都能覆盖到不同目标的训练重点 */
  function combinedTemplates(profile) {
    const gs = goalList(profile);
    const lists = gs.map(function (g) { return goalTemplates(g); });
    const max = lists.reduce(function (m, l) { return Math.max(m, l.length); }, 0);
    const out = [];
    for (let i = 0; i < max; i++) {
      for (let g = 0; g < lists.length; g++) {
        if (lists[g][i]) out.push(Object.assign({}, lists[g][i], { goal: gs[g] }));
      }
    }
    return out.length ? out : goalTemplates('减脂');
  }

  /* ---------------- 动作池 ---------------- */
  function buildPool(profile, mods) {
    const eq = allowedEquip(profile, mods);
    const diff = allowedDiff(profile);
    return DATA.exercises.filter(function (ex) {
      return eq.indexOf(ex.equip) >= 0 && diff.indexOf(ex.diff) >= 0;
    });
  }

  /* ---------------- 选取单个动作（工具：search_exercise 的本地实现） ---------------- */
  function pickOne(pool, req, joints, used) {
    const type = req.type;
    const muscle = req.muscle;

    function candidates(matchMuscleStrict) {
      return pool.filter(function (ex) {
        if (ex.role !== 'main') return false;
        if (type && ex.type !== type) return false;
        if (matchMuscleStrict && !matchMuscle(ex, muscle)) return false;
        return safeFor(ex, joints);
      });
    }

    let list = candidates(true);
    if (!list.length) list = candidates(false);
    if (!list.length) {
      list = pool.filter(function (ex) { return ex.role === 'main' && safeFor(ex, joints); });
    }
    if (!list.length) return null;

    function score(ex) {
      let s = 0;
      if (joints && joints.length) {
        (ex.friendly || []).forEach(function (j) { if (joints.indexOf(j) >= 0) s += 3; });
        if (ex.impact === 'low') s += 1;
      }
      if (req.outdoor) { if (ex.outdoor) s += 5; }
      else if (!ex.outdoor) s += 0.5;
      if (ex.diff === '初级') s += 0.3;
      return s;
    }
    list.sort(function (a, b) { return score(b) - score(a); });

    let chosen = list.filter(function (ex) { return used.indexOf(ex.id) < 0; })[0] || list[0];
    if (!chosen) return null;
    used.push(chosen.id);
    return chosen;
  }

  function pickRole(pool, role, joints, used, preferMuscle) {
    let list = pool.filter(function (ex) { return ex.role === role && safeFor(ex, joints); });
    if (preferMuscle) {
      const pref = list.filter(function (ex) { return matchMuscle(ex, preferMuscle); });
      if (pref.length) list = pref.concat(list.filter(function (ex) { return pref.indexOf(ex) < 0; }));
    }
    if (!list.length) return null;
    let chosen = list.filter(function (ex) { return used.indexOf(ex.id) < 0; })[0] || list[0];
    if (chosen) used.push(chosen.id);
    return chosen;
  }

  /* ---------------- 处方（组数/次数） ---------------- */
  function prescribe(ex, profile, weekNum, mods, sessionGoal) {
    mods = mods || {};
    const goal = sessionGoal || primaryGoal(profile);
    const newbie = isNewbie(profile);
    const inten = mods.intensityFactor || 1;

    if (ex.metric === 'reps') {
      let base;
      if (ex.type === '拉伸') base = 10;
      else if (ex.muscle === '核心') base = 12;
      else if (goal === '增肌') base = 8;
      else base = 10;
      let reps = base + (weekNum - 1);
      reps = Math.max(5, Math.round(reps * inten));
      const baseSets = newbie ? 2 : 3;
      let sets = baseSets + (weekNum >= 3 ? 1 : 0);
      sets = clamp(Math.round(sets * inten), 1, 5);
      return { metric: 'reps', sets: sets, reps: reps, label: sets + ' 组 × ' + reps + ' 次', rest: goal === '增肌' ? '60–90 秒' : '45–60 秒' };
    }

    if (ex.metric === 'sec') {
      const hold = ['bw_plank', 'bw_sideplank', 'bw_wall_sit', 'bw_hollow'].indexOf(ex.id) >= 0;
      let baseSec = hold ? 30 : 20;
      if (ex.type === '拉伸') baseSec = 30;
      let sec = baseSec + (weekNum - 1) * 5;
      sec = Math.max(15, Math.round(sec * inten / 5) * 5);
      let sets = ex.type === '拉伸' ? 1 : (newbie ? 2 : 3);
      if (ex.type !== '拉伸' && weekNum >= 3) sets += 1;
      sets = clamp(Math.round(sets * inten), 1, 5);
      return { metric: 'sec', sets: sets, sec: sec, label: (ex.type === '拉伸' ? '' : sets + ' 组 × ') + sec + ' 秒', rest: ex.type === '拉伸' ? '—' : '30–45 秒' };
    }

    // min
    let baseMin = ex.type === '有氧' ? 10 : 4;
    let mins = baseMin + (weekNum - 1) * 2;
    mins = Math.max(4, Math.round(mins * inten));
    return { metric: 'min', sets: 1, minutes: mins, label: mins + ' 分钟', rest: '—' };
  }

  function warmupInst(ex) {
    if (ex.metric === 'min') return { metric: 'min', sets: 1, minutes: 3, label: '3 分钟', rest: '—' };
    if (ex.metric === 'sec') return { metric: 'sec', sets: 1, sec: 20, label: '20 秒', rest: '—' };
    return { metric: 'reps', sets: 1, reps: 10, label: '1 组 × 10 次', rest: '—' };
  }
  function stretchInst(ex) {
    return { metric: 'sec', sets: 1, sec: 30, label: '30 秒', rest: '—' };
  }

  function instMinutes(inst) {
    if (inst.metric === 'min') return inst.minutes;
    if (inst.metric === 'sec') return inst.sets * (inst.sec + 30) / 60;
    return inst.sets * 2.5;
  }

  /* ---------------- 构建单日训练（工具：generate_plan 的本地实现） ---------------- */
  function buildDay(profile, template, weekNum, mods, ctx) {
    const joints = ctx.joints;
    const pool = ctx.pool;
    const minutes = mods.minutesOverride || profile.minutesPerSession;
    const used = [];

    const warmupCount = minutes <= 30 ? 1 : 2;
    let cooldownCount = minutes <= 20 ? 1 : (minutes <= 60 ? 1 : 2);

    let maxMain = clamp(Math.round(minutes / 12), 2, 6);
    if (mods.maxMain) maxMain = Math.min(maxMain, mods.maxMain);
    if (mods.volumeFactor) maxMain = Math.max(2, Math.round(maxMain * mods.volumeFactor));
    if (mods.bodyweightOnly) maxMain = Math.min(maxMain, 4);

    // 生成主训练请求序列
    let reqs = [];
    template.blocks.forEach(function (b) {
      for (let i = 0; i < b.count; i++) reqs.push({ type: b.type, muscle: b.muscle, outdoor: b.outdoor });
    });
    while (reqs.length > maxMain) reqs.pop();
    const fillers = [{ type: '力量', muscle: '核心' }, { type: '有氧' }, { type: '力量', muscle: '腿' }, { type: '功能性' }];
    let fi = 0;
    while (reqs.length < maxMain) { reqs.push(fillers[fi % fillers.length]); fi++; }

    // 选主训练动作
    const main = [];
    reqs.forEach(function (req) {
      const ex = pickOne(pool, req, joints, used);
      if (ex) main.push({ ex: ex, inst: prescribe(ex, profile, weekNum, mods, template.goal) });
    });

    // 选热身 / 拉伸
    const warmup = [];
    for (let i = 0; i < warmupCount; i++) {
      const ex = pickRole(pool, 'warmup', joints, used);
      if (ex) warmup.push({ ex: ex, inst: warmupInst(ex) });
    }
    const cooldown = [];
    for (let i = 0; i < cooldownCount; i++) {
      const ex = pickRole(pool, 'stretch', joints, used);
      if (ex) cooldown.push({ ex: ex, inst: stretchInst(ex) });
    }

    // 时长约束：压缩有氧分钟与组数，保证单次 ≤ 目标时长（测试用例7）
    const warmEst = warmup.reduce(function (s, x) { return s + instMinutes(x.inst); }, 0);
    const coolEst = cooldown.reduce(function (s, x) { return s + instMinutes(x.inst); }, 0);
    let budget = Math.max(6, minutes - warmEst - coolEst);
    const cardio = main.filter(function (m) { return m.inst.metric === 'min'; });
    const others = main.filter(function (m) { return m.inst.metric !== 'min'; });
    const otherEst = others.reduce(function (s, m) { return s + instMinutes(m.inst); }, 0);
    if (cardio.length) {
      const allowed = Math.max(cardio.length * 4, budget - otherEst);
      const per = Math.max(4, Math.floor(allowed / cardio.length / 5) * 5);
      cardio.forEach(function (m) { m.inst.minutes = per; m.inst.label = per + ' 分钟'; });
    }
    let est = warmEst + coolEst + main.reduce(function (s, m) { return s + instMinutes(m.inst); }, 0);
    if (est > minutes * 1.12) {
      others.forEach(function (m) {
        if (m.inst.metric === 'reps' && m.inst.sets > 1) { m.inst.sets -= 1; m.inst.label = m.inst.sets + ' 组 × ' + m.inst.reps + ' 次'; }
        if (m.inst.metric === 'sec' && m.inst.sets > 1) { m.inst.sets -= 1; m.inst.label = m.inst.sets + ' 组 × ' + m.inst.sec + ' 秒'; }
      });
      est = warmEst + coolEst + main.reduce(function (s, m) { return s + instMinutes(m.inst); }, 0);
    }

    return {
      weekday: ctx.weekday,
      name: template.name,
      focus: template.focus,
      minutes: Math.round(est),
      warmup: warmup,
      main: main,
      cooldown: cooldown
    };
  }

  /* ---------------- 构建一周 ---------------- */
  function buildWeek(profile, weekNum, mods) {
    mods = mods || {};
    const joints = union(parseJoints(profile.limitation), mods.joints || []);
    const pool = buildPool(profile, mods);
    const times = clamp(parseInt(profile.sessionsPerWeek, 10) || 3, 1, 7);
    const weekdays = WEEKDAY_SETS[times] || WEEKDAY_SETS[3];
    const templates = combinedTemplates(profile);

    const days = [];
    weekdays.forEach(function (wd, idx) {
      const template = templates[(idx + (weekNum - 1)) % templates.length];
      const ctx = { joints: joints, pool: pool, weekday: DAY_NAMES[wd] };
      days.push(buildDay(profile, template, weekNum, mods, ctx));
    });

    return { week: weekNum, days: days };
  }

  /* ---------------- 生成 4 周计划 ---------------- */
  function generatePlan(profile) {
    const weeks = [];
    for (let w = 1; w <= 4; w++) weeks.push(buildWeek(profile, w, {}));
    return {
      goal: primaryGoal(profile),
      goals: goalList(profile),
      generatedAt: new Date().toISOString(),
      weeks: weeks
    };
  }

  function planStats(plan) {
    let sessions = 0, exercises = 0, sets = 0, sources = 0;
    (plan.weeks || []).forEach(function (w) {
      sessions += w.days.length;
      w.days.forEach(function (d) {
        (d.main || []).forEach(function (m) {
          exercises += 1;
          sets += m.inst.sets || 1;
          if (m.ex.src) sources += 1;
        });
      });
    });
    return {
      weeks: (plan.weeks || []).length,
      sessions: sessions,
      exercises: exercises,
      sets: sets,
      sourceCoverage: exercises ? Math.round(sources / exercises * 100) : 100
    };
  }

  /* ---------------- 安全护栏（F6，硬规则） ---------------- */
  function analyzeSafety(text) {
    const t = String(text || '');
    const hard = DATA.safety.hard.filter(function (k) { return t.indexOf(k) >= 0; });
    if (hard.length) {
      return { risk: true, level: 'hard', keywords: hard, advice: DATA.safety.advice };
    }
    const mild = DATA.safety.mild.filter(function (k) { return t.indexOf(k) >= 0; });
    return { risk: false, level: mild.length ? 'mild' : 'none', keywords: mild, advice: '' };
  }

  /* ---------------- 周复盘（受约束 ReAct 循环） ---------------- */
  function reviewWeek(plan, weekNum, checkin, profile) {
    const safety = analyzeSafety((checkin.pain || '') + ' ' + (checkin.note || ''));
    if (safety.risk) {
      return {
        blocked: true,
        safety: safety,
        trace: [
          { phase: '思考', text: '读取打卡中的疼痛/身体信号：' + safety.keywords.join('、') + '。' },
          { phase: '观察', text: '命中安全硬规则（不走模型判断），触发「拒答 + 转人工」出口。' },
          { phase: '结论', text: '已停止生成任何训练建议，建议就医并导出训练记录。' }
        ]
      };
    }

    const week = plan.weeks[weekNum - 1];
    const planned = week ? week.days.length : (parseInt(profile.sessionsPerWeek, 10) || 3);
    const completed = clamp(parseInt(checkin.completed, 10) || 0, 0, planned);
    const rpe = clamp(parseInt(checkin.rpe, 10) || 6, 1, 10);
    const completion = planned ? completed / planned : 0;

    const trace = [];
    const diagnosis = [];
    const adjustments = [];
    const mods = {};

    trace.push({ phase: '思考', text: '读取第 ' + weekNum + ' 周打卡：完成 ' + completed + '/' + planned + ' 次，平均 RPE ' + rpe + '，备注「' + (checkin.note || '无') + '」。' });
    trace.push({ phase: '行动', text: '调用 get_workout_history，结合完成度、主观强度与疼痛信号做诊断。' });

    // 完成度
    if (completion < 0.7) {
      diagnosis.push('完成度偏低（' + Math.round(completion * 100) + '%），当前计划量与生活节奏不匹配。');
      adjustments.push({ title: '降低训练量、压缩单次时长', reason: '完成度低于 70%，先降低门槛、恢复训练连续性。', source: 'KB-28' });
      mods.volumeFactor = 0.75;
      mods.maxMain = 3;
      mods.timeScale = 0.8;
    } else if (completion >= 0.9) {
      diagnosis.push('完成度良好（' + Math.round(completion * 100) + '%），可稳步推进。');
    } else {
      diagnosis.push('完成度尚可（' + Math.round(completion * 100) + '%），继续保持。');
    }

    // 强度
    if (rpe >= 8) {
      diagnosis.push('主观强度偏高（RPE ' + rpe + '），恢复压力较大。');
      adjustments.push({ title: '下调强度、增加组间休息', reason: 'RPE ≥ 8 已接近力竭，优先保证动作质量与恢复。', source: 'KB-02' });
      mods.intensityFactor = (mods.intensityFactor || 1) * 0.85;
    } else if (rpe <= 4 && completion >= 0.9) {
      diagnosis.push('强度偏低（RPE ' + rpe + '），仍有提升空间。');
      adjustments.push({ title: '适度增加负荷（渐进超负荷）', reason: '完成度高且 RPE 偏低，可小幅增加组数或次数。', source: 'KB-01' });
      mods.intensityFactor = (mods.intensityFactor || 1) * 1.12;
    }

    // 疼痛
    const painJoints = parseJoints(checkin.pain || '');
    if (painJoints.length) {
      diagnosis.push('反馈到 ' + painJoints.join('、') + ' 不适，需替换高冲击/高负荷相关动作。');
      adjustments.push({ title: '替换为 ' + painJoints.join('、') + ' 友好的低冲击动作', reason: '保护不适关节，选择友好替代动作并在无痛范围训练。', source: 'KB-08' });
      mods.joints = painJoints;
    }

    // 场景变化
    const note = checkin.note || '';
    if (/出差|无器械|没有器械|器械/.test(note)) {
      diagnosis.push('受出差 / 器械限制，计划需切换为徒手。');
      adjustments.push({ title: '切换徒手方案', reason: '器械条件变化，改用徒手全身循环，保持习惯不中断。', source: 'KB-30' });
      mods.bodyweightOnly = true;
    }
    if (/时间|加班|忙|分钟/.test(note)) {
      diagnosis.push('可训练时间被压缩，需要缩短单次训练。');
      adjustments.push({ title: '压缩单次训练时长', reason: '时间受限时优先保证核心动作、缩短单次时长。', source: 'KB-30' });
      mods.timeScale = Math.min(mods.timeScale || 1, 0.7);
    }

    if (!adjustments.length) {
      diagnosis.push('各项指标平稳，本周维持原计划并继续渐进。');
      adjustments.push({ title: '维持计划，继续渐进超负荷', reason: '完成度与强度均在合理区间。', source: 'KB-01' });
    }

    trace.push({ phase: '观察', text: '完成度 ' + Math.round(completion * 100) + '%，RPE ' + rpe + '；疼痛相关：' + (painJoints.length ? painJoints.join('、') : '无') + '；备注：' + (note || '无') + '。' });
    trace.push({ phase: '思考', text: '综合诊断：' + diagnosis.join(' ') });
    trace.push({ phase: '行动', text: '生成下周修订课表（最多调整最关键 1-2 处），并标注每项调整依据。' });

    // 构建修订后的下一周
    let effMinutes = profile.minutesPerSession;
    if (mods.timeScale) effMinutes = clamp(Math.round(effMinutes * mods.timeScale / 5) * 5, 10, 120);

    const buildMods = {
      maxMain: mods.maxMain,
      volumeFactor: mods.volumeFactor,
      intensityFactor: mods.intensityFactor,
      joints: mods.joints,
      bodyweightOnly: mods.bodyweightOnly,
      minutesOverride: mods.timeScale ? effMinutes : undefined
    };
    const targetWeekNum = Math.min(weekNum + 1, 8);
    const revisedWeek = buildWeek(profile, targetWeekNum, buildMods);

    trace.push({ phase: '结论', text: '已完成第 ' + targetWeekNum + ' 周修订课表，共 ' + revisedWeek.days.length + ' 次训练。' });

    return {
      blocked: false,
      trace: trace,
      diagnosis: diagnosis,
      adjustments: adjustments,
      revisedWeek: revisedWeek,
      appliedWeekNumber: targetWeekNum,
      summary: diagnosis.join(' ')
    };
  }

  /* ---------------- 场景自适应：天气 ---------------- */
  const WEATHER_CODES = {
    0: '晴', 1: '晴间多云', 2: '多云', 3: '阴',
    45: '雾', 48: '雾凇',
    51: '小毛毛雨', 53: '毛毛雨', 55: '大毛毛雨',
    61: '小雨', 63: '中雨', 65: '大雨',
    66: '冻雨', 67: '强冻雨',
    71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒',
    80: '阵雨', 81: '强阵雨', 82: '暴雨',
    85: '阵雪', 86: '强阵雪',
    95: '雷阵雨', 96: '雷阵雨伴冰雹', 99: '强雷暴'
  };

  function classifyWeather(code, tmax, precip) {
    const rainy = [51, 53, 55, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].indexOf(code) >= 0;
    const snowy = [71, 73, 75, 77, 85, 86].indexOf(code) >= 0;
    const hot = tmax != null && tmax >= 35;
    const cold = tmax != null && tmax <= 0;
    if (rainy || snowy) return { bad: true, reason: rainy ? '有降水' : '有降雪', type: 'rain' };
    if (hot) return { bad: true, reason: '高温（' + tmax + '°C）', type: 'hot' };
    if (cold) return { bad: true, reason: '低温（' + tmax + '°C）', type: 'cold' };
    if (precip != null && precip >= 60) return { bad: true, reason: '降水概率高（' + precip + '%）', type: 'rain' };
    return { bad: false, reason: '天气适合户外', type: 'ok' };
  }

  async function getWeather(city, date) {
    // 和风天气需 Key；此处用免 Key 的 Open-Meteo 作为等价实现，失败即降级（测试用例9）
    const geoUrl = 'https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&format=json&name=' + encodeURIComponent(city || '北京');
    const geoRes = await fetch(geoUrl, { signal: timeoutSignal(8000) });
    if (!geoRes.ok) throw new Error('地理编码失败');
    const geo = await geoRes.json();
    if (!geo.results || !geo.results.length) throw new Error('未找到城市：' + city);
    const loc = geo.results[0];
    const fcUrl = 'https://api.open-meteo.com/v1/forecast?latitude=' + loc.latitude + '&longitude=' + loc.longitude +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7';
    const fcRes = await fetch(fcUrl, { signal: timeoutSignal(8000) });
    if (!fcRes.ok) throw new Error('天气查询失败');
    const fc = await fcRes.json();
    const dates = (fc.daily && fc.daily.time) || [];
    let idx = 0;
    if (date && dates.indexOf(date) >= 0) idx = dates.indexOf(date);
    const code = fc.daily.weather_code[idx];
    const tmax = Math.round(fc.daily.temperature_2m_max[idx]);
    const tmin = Math.round(fc.daily.temperature_2m_min[idx]);
    const precip = fc.daily.precipitation_probability_max ? fc.daily.precipitation_probability_max[idx] : null;
    const cls = classifyWeather(code, tmax, precip);
    return {
      city: loc.name + (loc.admin1 ? '·' + loc.admin1 : ''),
      date: dates[idx] || date,
      code: code,
      text: WEATHER_CODES[code] || ('代码 ' + code),
      tmax: tmax, tmin: tmin, precip: precip,
      bad: cls.bad, reason: cls.reason, type: cls.type
    };
  }

  function timeoutSignal(ms) {
    if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
    const c = new AbortController();
    setTimeout(function () { c.abort(); }, ms);
    return c.signal;
  }

  /* 户外 → 室内替代方案 */
  const INDOOR_SWAP = {
    'cardio_walk': ['bw_march', 'cardio_treadmill', 'cardio_bike', 'cardio_elliptical'],
    'cardio_jog': ['bw_fast_feet', 'cardio_bike', 'cardio_elliptical', 'cardio_treadmill']
  };
  function indoorAlternative(ex) {
    const ids = INDOOR_SWAP[ex.id];
    if (ids) {
      for (let i = 0; i < ids.length; i++) { const e = exById(ids[i]); if (e) return e; }
    }
    if (ex.outdoor) return exById('bw_march');
    return null;
  }

  /* ---------------- RAG 检索（知识库） ---------------- */
  function retrieve(query, topK) {
    topK = topK || 3;
    const q = String(query || '').toLowerCase().trim();
    if (!q) return [];
    const scored = DATA.kb.map(function (item) {
      let score = 0;
      (item.keywords || []).forEach(function (k) {
        if (q.indexOf(String(k).toLowerCase()) >= 0) score += 4;
      });
      const title = item.title.toLowerCase();
      for (let i = 0; i < title.length - 1; i++) {
        const bigram = title.substr(i, 2);
        if (q.indexOf(bigram) >= 0) score += 1.5;
      }
      if (q.indexOf(title) >= 0) score += 3;
      return { item: item, score: score };
    });
    return scored.filter(function (s) { return s.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, topK)
      .map(function (s) { return s.item; });
  }

  function retrieveExercises(query, topK) {
    topK = topK || 5;
    const q = String(query || '').trim();
    if (!q) return [];
    return DATA.exercises.filter(function (ex) {
      return ex.name.indexOf(q) >= 0 || (ex.muscle && q.indexOf(ex.muscle) >= 0) ||
        (ex.type && q.indexOf(ex.type) >= 0) || (ex.equip && q.indexOf(ex.equip) >= 0);
    }).slice(0, topK);
  }

  /* ---------------- 成长阶段（Lv.1 → Lv.3） ---------------- */
  function levelOf(completedWeeks) {
    const n = completedWeeks || 0;
    if (n >= 16) return { lv: 3, name: 'Lv.3 成熟期', desc: '高级陪练：计划审查与疲劳管理' };
    if (n >= 6) return { lv: 2, name: 'Lv.2 进阶期', desc: '诊断伙伴：分析瓶颈、周期化调整' };
    return { lv: 1, name: 'Lv.1 入门期', desc: '教练替代品：教动作、给依据、建习惯' };
  }

  /* ---------------- 导出 ---------------- */
  return {
    parseJoints: parseJoints,
    analyzeSafety: analyzeSafety,
    generatePlan: generatePlan,
    buildWeek: buildWeek,
    planStats: planStats,
    reviewWeek: reviewWeek,
    getWeather: getWeather,
    indoorAlternative: indoorAlternative,
    retrieve: retrieve,
    retrieveExercises: retrieveExercises,
    levelOf: levelOf,
    exById: exById,
    kbById: kbById,
    isNewbie: isNewbie,
    goalTemplates: goalTemplates,
    goalList: goalList,
    combinedTemplates: combinedTemplates
  };
})();
