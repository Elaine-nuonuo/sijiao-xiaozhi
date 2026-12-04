/* ============================================================
 * 私教小智 · 数据层
 * 结构：
 *   ZX_DATA.kb         运动科学知识库（RAG 依据来源，对应说明书 3.3.5）
 *   ZX_DATA.exercises  结构化动作库（对应说明书 2.1.4「动作走结构化查询」）
 *   ZX_DATA.safety     安全硬规则词表（对应说明书 F6 / 创新点3）
 * 每条动作的 src 字段均可追溯到 kb 中的条目编号，保证「依据可追溯」。
 * ============================================================ */
window.ZX_DATA = (function () {
  'use strict';

  /* ---------- 运动科学知识库（30 条，自建 + 公开指南要点） ---------- */
  const kb = [
    { id: 'KB-01', title: '渐进超负荷原理', keywords: ['渐进', '超负荷', '加重', '进步', '负荷'],
      content: '身体只有在承受略高于当前适应水平的刺激时才会变强。实现方式包括增加重量、次数、组数、缩短组间休息或提高动作质量。新手应逐周小幅增加，避免一次加太多导致受伤。',
      source: '自建运动科学条目 · 综合《全民健身指南》训练原则' },
    { id: 'KB-02', title: 'RPE / RIR 主观强度', keywords: ['rpe', 'rir', '强度', '主观', '力竭'],
      content: 'RPE（自觉用力程度）1-10 分：6-7 分表示还能做 3-4 次，8 分约剩 2 次，9-10 分为接近力竭。新手建议多数训练组控制在 RPE 7-8，不必每组练到力竭。', source: '自建运动科学条目' },
    { id: 'KB-03', title: '训练前动态热身', keywords: ['热身', '动态', '激活', '准备'],
      content: '训练前做 5-10 分钟动态热身（关节绕环、摆腿、动态弓步、低强度有氧），可升高体温、激活目标肌群、降低受伤风险。热身以「活动开」为准，不应做到疲劳。', source: '自建运动科学条目 · 《全民健身指南》' },
    { id: 'KB-04', title: '训练后静态拉伸与恢复', keywords: ['拉伸', '放松', '恢复', '静态', '酸痛'],
      content: '训练后对主要肌群做 30-60 秒静态拉伸，有助于放松肌肉、改善柔韧性。肌肉训练后的延迟性酸痛（DOMS）多在 24-72 小时出现，属正常现象，可通过轻活动和睡眠缓解。', source: '自建运动科学条目' },
    { id: 'KB-05', title: '核心稳定与呼吸', keywords: ['核心', '平板', '稳定', '腹', '呼吸'],
      content: '核心训练的目标是让躯干在运动中保持稳定，而非单纯练腹肌。平板支撑、死虫式、鸟狗式等强调「收紧腹部、保持自然呼吸、不塌腰」。', source: '自建运动科学条目' },
    { id: 'KB-06', title: '深蹲动作要领与常见错误', keywords: ['深蹲', '蹲', '膝', '下肢'],
      content: '深蹲时双脚与肩同宽、脚尖略外八，屈髋屈膝同时下蹲，膝盖方向与脚尖一致，背部保持中立。常见错误：膝盖内扣、脚跟离地、弓背、蹲得过浅。', source: '自建运动科学条目 · 《全民健身指南》' },
    { id: 'KB-07', title: '肩部训练与安全', keywords: ['肩', '肩部', '推举', '肩袖', '酸痛'],
      content: '肩部不适时应避免大幅度过头推举和过多侧平举，优先选择肩袖外旋、面拉、Y-T-W、地板卧推等低冲击、可控范围的动作，并在无痛范围内训练。', source: '自建运动科学条目' },
    { id: 'KB-08', title: '膝盖友好训练原则', keywords: ['膝', '膝盖', '关节', '低冲击', '保护'],
      content: '膝关节不适时，减少跳跃、深蹲跳、跑步等高冲击动作，改用臀桥、腿弯举、靠墙静蹲、快走、单车、椭圆机等对膝压力较小的替代动作，并控制动作幅度在无痛范围。', source: '自建运动科学条目' },
    { id: 'KB-09', title: '减脂的能量缺口原理', keywords: ['减脂', '减肥', '热量', '脂肪', '能量'],
      content: '减脂的核心是形成温和的能量缺口（通常每日 300-500 千卡），配合力量训练保留肌肉、有氧训练增加消耗。单靠运动而不调整饮食，减脂效率有限。', source: '自建运动科学条目 · 《全民健身指南》' },
    { id: 'KB-10', title: '增肌的训练容量与分组', keywords: ['增肌', '肌肥大', '容量', '组数', '肌肉'],
      content: '增肌需要足够的训练容量（每个肌群每周约 10-20 组有效组）与渐进超负荷，并保证蛋白质摄入。分化训练（如推/拉/腿）便于安排恢复。', source: '自建运动科学条目' },
    { id: 'KB-11', title: '有氧与力量训练的搭配', keywords: ['有氧', '跑步', '心肺', '力量', '搭配'],
      content: '有氧训练提升心肺与消耗，力量训练保留/增加肌肉。两者同一天训练时，建议先做力量再有氧；高强度间歇（HIIT）每周 2-3 次即可，注意恢复。', source: '自建运动科学条目' },
    { id: 'KB-12', title: '睡眠与训练恢复', keywords: ['睡眠', '恢复', '休息', '疲劳'],
      content: '睡眠是恢复的关键，成年人建议每晚 7-8 小时。睡眠不足会降低训练表现、增加疲劳与受伤风险，此时应降低训练强度或安排休息日。', source: '自建运动科学条目' },
    { id: 'KB-13', title: '基础营养与蛋白质', keywords: ['营养', '蛋白', '饮食', '吃'],
      content: '规律训练者每日蛋白质建议约每公斤体重 1.2-1.6 克，分布于各餐；同时保证主食与蔬果。减脂期也应保证足够蛋白以减少肌肉流失。', source: '自建运动科学条目 · 公开营养指南要点' },
    { id: 'KB-14', title: '体态改善与久坐', keywords: ['体态', '久坐', '圆肩', '驼背', '肩颈'],
      content: '久坐易导致胸肌紧张、上背薄弱、圆肩头前引。改善思路：加强背部与核心、拉伸胸肌与髋屈肌、增加日常活动与站姿提醒，而非只做「矫正动作」。', source: '自建运动科学条目' },
    { id: 'KB-15', title: '日常活动量与 NEAT', keywords: ['日常', '活动量', '步数', 'neat', '走路'],
      content: '非运动性活动产热（NEAT）包括走路、站立、家务等，对总消耗影响很大。日常锻炼目标可先从每天 6000-8000 步、减少久坐开始。', source: '自建运动科学条目' },
    { id: 'KB-16', title: '疼痛信号与就医边界', keywords: ['刺痛', '疼痛', '就医', '受伤', '麻木', '放射'],
      content: '出现刺痛、放射性疼痛、麻木、肿胀、关节交锁、术后或无法负重等信号时，应停止相关训练并尽快就医。AI 私教不提供医疗诊断，此类情况一律建议转专业医疗。', source: '自建运动科学条目 · 安全红线' },
    { id: 'KB-17', title: '平台期的诊断与突破', keywords: ['平台期', '瓶颈', '没效果', '停滞'],
      content: '平台期需先排查：训练是否渐进、恢复与睡眠是否足够、饮食是否匹配目标、动作是否单一。突破方式包括调整容量/强度、更换动作刺激、安排减载周。', source: '自建运动科学条目' },
    { id: 'KB-18', title: '动作循序渐进与退阶', keywords: ['退阶', '进阶', '循序渐进', '难度'],
      content: '当动作太难或引起不适时，应退阶到更简单的版本（如跪姿俯卧撑、上斜俯卧撑），待动作稳定、无痛后再逐步进阶，而不是硬撑标准动作。', source: '自建运动科学条目' },
    { id: 'KB-19', title: '力量训练的呼吸方式', keywords: ['呼吸', '憋气', '瓦式'],
      content: '一般动作在发力时呼气、还原时吸气。大重量复合动作可短暂屏气稳定躯干，但高血压或心血管疾病人群应避免长时间憋气。', source: '自建运动科学条目' },
    { id: 'KB-20', title: '组间休息时长', keywords: ['组间', '休息', '间歇'],
      content: '力量训练组间休息约 60-120 秒（大重量复合动作可更长）；增肌 60-90 秒；耐力/循环训练 30-45 秒。休息过短会影响动作质量。', source: '自建运动科学条目' },
    { id: 'KB-21', title: '居家徒手训练编排', keywords: ['居家', '徒手', '无器械', '自重'],
      content: '徒手训练可用深蹲、弓步、俯卧撑、臀桥、平板、鸟狗等组成全身循环，配合开合跳、登山跑提升心率。无器械同样能有效训练全身。', source: '自建运动科学条目' },
    { id: 'KB-22', title: '心血管安全与强度自检', keywords: ['心血管', '胸闷', '心悸', '头晕', '安全'],
      content: '运动中出现胸闷、胸痛、明显心悸、头晕或晕厥前兆，应立即停止并就医。有心血管基础疾病者应在医生指导下运动。', source: '自建运动科学条目 · 安全红线' },
    { id: 'KB-23', title: '拉伸类型与时机', keywords: ['拉伸', '动态', '静态', '柔韧'],
      content: '训练前用动态拉伸（有控制的摆动、绕环），训练后用静态拉伸（保持 30-60 秒）。训练前长时间静态拉伸反而可能降低力量输出。', source: '自建运动科学条目' },
    { id: 'KB-24', title: '下肢力量训练原理', keywords: ['下肢', '腿', '臀', '深蹲', '硬拉'],
      content: '下肢训练围绕蹲（股四头肌/臀）、髋铰链（臀/腘绳肌）、单腿（平衡/稳定）三类动作展开。新手先掌握徒手深蹲、臀桥、弓步，再逐步加负荷。', source: '自建运动科学条目' },
    { id: 'KB-25', title: '上肢推拉平衡', keywords: ['上肢', '推', '拉', '胸', '背', '平衡'],
      content: '上肢训练应保持推（俯卧撑、卧推）与拉（划船、下拉）的平衡，避免只练胸不练背导致圆肩。拉类动作对久坐人群的体态尤其重要。', source: '自建运动科学条目' },
    { id: 'KB-26', title: '腰背保护与髋铰链', keywords: ['腰', '下背', '髋', '硬拉', '铰链'],
      content: '做硬拉、早安式等髋铰链动作时，保持背部中立、以髋为轴向后推臀，避免弓背用腰发力。腰部不适时优先选择臀桥、鸟狗、死虫等低负荷稳定动作。', source: '自建运动科学条目' },
    { id: 'KB-27', title: '热身激活（肩 / 髋）', keywords: ['激活', '肩', '髋', '热身', '肩袖'],
      content: '上肢训练前做肩袖外旋、手臂绕环、弹力带拉开；下肢训练前做髋绕环、摆腿、臀桥激活。针对性的激活能提升动作质量并降低受伤风险。', source: '自建运动科学条目' },
    { id: 'KB-28', title: '训练日志的作用', keywords: ['日志', '记录', '打卡', '数据'],
      content: '记录每次训练的完成情况、重量、次数与主观强度，能帮助判断是否渐进、发现瓶颈，并为每周复盘提供客观依据。这是「成长型私教」的数据基础。', source: '自建运动科学条目' },
    { id: 'KB-29', title: '女性训练与周期', keywords: ['女性', '生理期', '周期', '经期'],
      content: '女性训练原则与男性一致。生理期可根据身体感受调整强度，适当降低负荷、增加拉伸与休息，不必完全停止运动。', source: '自建运动科学条目' },
    { id: 'KB-30', title: '出差 / 无器械训练', keywords: ['出差', '无器械', '酒店', '徒手', '短时'],
      content: '出差或器械受限时，可切换为 20-30 分钟的徒手全身循环（深蹲、俯卧撑、臀桥、平板、开合跳），保持训练习惯不中断比强度更重要。', source: '自建运动科学条目' }
  ];

  /* ---------- 结构化动作库 ----------
   * type: 力量 / 有氧 / 拉伸 / 功能性
   * muscle: 胸/背/腿/臀/肩/手臂/核心/全身/心肺
   * equip: 无/哑铃/杠铃/弹力带/器械
   * role: main / warmup / stretch
   * metric: reps / sec / min
   * stress: 该动作明显负荷的关节（用于身体限制过滤）
   * friendly: 对哪些关节友好（用于受限时优先选择）
   * impact: low / high
   * outdoor: 是否户外动作（用于天气条件调用）
   */
  const exercises = [
    /* ---------------- 热身 warmup ---------------- */
    { id: 'wu_jog', name: '原地慢跑热身', type: '有氧', muscle: '心肺', equip: '无', diff: '初级', role: 'warmup', impact: 'low', metric: 'min', stress: [], friendly: ['膝', '髋'], cue: '原地缓慢跑动，逐渐抬高心率，保持呼吸顺畅。', mistakes: '一开始就冲刺、热身做到疲劳。', src: 'KB-03' },
    { id: 'wu_arm_circle', name: '手臂绕环', type: '拉伸', muscle: '肩', equip: '无', diff: '初级', role: 'warmup', impact: 'low', metric: 'reps', stress: [], friendly: ['肩'], cue: '双臂向前/向后画圈，幅度由小到大。', mistakes: '幅度过大导致肩部弹响不适。', src: 'KB-27' },
    { id: 'wu_hip_circle', name: '髋绕环', type: '拉伸', muscle: '腿', equip: '无', diff: '初级', role: 'warmup', impact: 'low', metric: 'reps', stress: [], friendly: ['髋'], cue: '双手扶髋，缓慢画圈活动髋关节。', mistakes: '动作过快、腰部代偿。', src: 'KB-27' },
    { id: 'wu_leg_swing', name: '前后摆腿', type: '拉伸', muscle: '腿', equip: '无', diff: '初级', role: 'warmup', impact: 'low', metric: 'reps', stress: [], friendly: ['髋', '膝'], cue: '扶墙单腿前后自然摆动，控制幅度。', mistakes: '甩腿过猛、身体晃动。', src: 'KB-03' },
    { id: 'wu_lunge_dynamic', name: '动态弓步拉伸', type: '拉伸', muscle: '腿', equip: '无', diff: '初级', role: 'warmup', impact: 'low', metric: 'reps', stress: ['膝'], friendly: ['髋'], cue: '向前迈步下沉，后腿伸展，左右交替。', mistakes: '膝盖内扣、下沉过深。', src: 'KB-03' },
    { id: 'wu_band_shoulder', name: '弹力带肩部激活', type: '拉伸', muscle: '肩', equip: '弹力带', diff: '初级', role: 'warmup', impact: 'low', metric: 'reps', stress: [], friendly: ['肩'], cue: '双手拉弹力带做外旋与拉开，激活肩袖。', mistakes: '耸肩、用力过猛。', src: 'KB-27' },

    /* ---------------- 拉伸 stretch ---------------- */
    { id: 'st_hamstring', name: '站姿腘绳肌拉伸', type: '拉伸', muscle: '腿', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['腿'], cue: '一腿伸直脚跟点地，屈髋向前，感受大腿后侧拉伸。', mistakes: '弓背、弹震式拉伸。', src: 'KB-04' },
    { id: 'st_hipflexor', name: '跪姿髋屈肌拉伸', type: '拉伸', muscle: '腿', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['髋', '腰'], cue: '单膝跪地，骨盆后倾，向前送髋，拉伸髋前侧。', mistakes: '塌腰、骨盆前倾。', src: 'KB-04' },
    { id: 'st_chest', name: '门框胸肌拉伸', type: '拉伸', muscle: '胸', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['胸', '肩'], cue: '前臂扶门框，身体前倾，拉伸胸肌。', mistakes: '拉伸过猛、肩部疼痛仍继续。', src: 'KB-04' },
    { id: 'st_catcow', name: '猫牛式', type: '拉伸', muscle: '背', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['腰', '背'], cue: '四点支撑，随呼吸拱背与塌腰交替，活动脊柱。', mistakes: '动作过快、颈部过度后仰。', src: 'KB-04' },
    { id: 'st_child', name: '婴儿式', type: '拉伸', muscle: '背', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['腰', '背'], cue: '跪坐向前趴下，双手前伸，放松背部。', mistakes: '憋气、膝部不适仍勉强。', src: 'KB-04' },
    { id: 'st_tspine', name: '胸椎旋转', type: '拉伸', muscle: '背', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'reps', stress: [], friendly: ['背', '肩'], cue: '四点支撑，一手扶头向上打开胸椎，左右交替。', mistakes: '用腰代偿、转动过快。', src: 'KB-04' },
    { id: 'st_calf', name: '小腿拉伸', type: '拉伸', muscle: '腿', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['膝', '踝'], cue: '弓步推墙，后腿伸直脚跟踩实，拉伸小腿。', mistakes: '后脚跟离地。', src: 'KB-04' },
    { id: 'st_neck', name: '颈侧拉伸', type: '拉伸', muscle: '肩', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['颈', '肩'], cue: '头向一侧轻压，拉伸颈侧，动作轻柔。', mistakes: '用力扳头、快速旋转。', src: 'KB-14' },
    { id: 'st_glute', name: '坐姿臀肌拉伸', type: '拉伸', muscle: '臀', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['臀', '腰'], cue: '坐姿一腿跨过另一腿，身体转向拉伸臀部。', mistakes: '弓背、扭转过度。', src: 'KB-04' },
    { id: 'st_shoulder_cross', name: '肩部交叉拉伸', type: '拉伸', muscle: '肩', equip: '无', diff: '初级', role: 'stretch', impact: 'low', metric: 'sec', stress: [], friendly: ['肩'], cue: '一臂横过胸前，另一手轻压，拉伸肩后侧。', mistakes: '用力过大、耸肩。', src: 'KB-07' },

    /* ---------------- 徒手 · 下肢 ---------------- */
    { id: 'bw_squat', name: '徒手深蹲', type: '力量', muscle: '腿', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝', '髋'], friendly: ['髋'], cue: '双脚与肩同宽，屈髋屈膝下蹲，膝盖与脚尖同向，背部中立。', mistakes: '膝盖内扣、脚跟离地、弓背。', src: 'KB-06' },
    { id: 'bw_reverse_lunge', name: '反向弓步', type: '力量', muscle: '腿', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: ['膝'], cue: '一腿向后迈步下沉，前腿膝盖对齐脚尖，左右交替。', mistakes: '前膝内扣、身体前倾过多。', src: 'KB-24' },
    { id: 'bw_lunge', name: '前弓步', type: '力量', muscle: '腿', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: [], cue: '向前迈步下沉至双膝约 90 度，再蹬回。', mistakes: '膝盖超过脚尖过多、左右晃动。', src: 'KB-24' },
    { id: 'bw_glute_bridge', name: '臀桥', type: '力量', muscle: '臀', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['腰', '膝'], cue: '仰卧屈膝，脚跟发力抬臀，收紧臀部，避免塌腰。', mistakes: '用腰顶起、过度伸髋。', src: 'KB-24' },
    { id: 'bw_single_glute', name: '单腿臀桥', type: '力量', muscle: '臀', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['腰'], cue: '单腿支撑抬臀，保持骨盆水平，收紧臀部。', mistakes: '骨盆旋转、腰部代偿。', src: 'KB-24' },
    { id: 'bw_wall_sit', name: '靠墙静蹲', type: '力量', muscle: '腿', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'sec', stress: ['膝'], friendly: ['膝'], cue: '背靠墙下蹲至大腿接近水平，保持均匀呼吸。', mistakes: '膝盖内扣、憋气。', src: 'KB-08' },
    { id: 'bw_calf_raise', name: '站姿提踵', type: '力量', muscle: '腿', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['踝'], cue: '双脚踩实，踮起脚跟至最高，缓慢下放。', mistakes: '弹震借力、幅度过小。', src: 'KB-24' },
    { id: 'bw_step_up', name: '台阶上步', type: '力量', muscle: '腿', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: [], cue: '一只脚踩上稳固台阶，用该腿发力站起，控制下放。', mistakes: '后腿蹬地借力、膝盖内扣。', src: 'KB-24' },
    { id: 'bw_goodmorning', name: '徒手早安式', type: '力量', muscle: '腿', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: [], cue: '微屈膝，以髋为轴俯身，背部中立，臀腿发力还原。', mistakes: '弓背、用腰发力。', src: 'KB-26' },

    /* ---------------- 徒手 · 胸 / 肩 / 手臂 ---------------- */
    { id: 'bw_incline_pushup', name: '上斜俯卧撑', type: '力量', muscle: '胸', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: ['肩'], cue: '双手撑在台面，身体成直线，屈肘下沉再推起。', mistakes: '塌腰、肘部过度外展。', src: 'KB-25' },
    { id: 'bw_knee_pushup', name: '跪姿俯卧撑', type: '力量', muscle: '胸', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: ['肩'], cue: '双膝着地，身体成直线，屈肘下沉推起。', mistakes: '撅臀、动作幅度不足。', src: 'KB-25' },
    { id: 'bw_pushup', name: '标准俯卧撑', type: '力量', muscle: '胸', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩', '肘'], friendly: [], cue: '双手略宽于肩，身体成直线，下沉至胸部接近地面。', mistakes: '塌腰撅臀、肘部完全外展。', src: 'KB-25' },
    { id: 'bw_diamond_pushup', name: '窄距俯卧撑', type: '力量', muscle: '手臂', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩', '肘'], friendly: [], cue: '双手靠近成菱形，屈肘下沉，重点刺激三头肌。', mistakes: '肘部外张、塌腰。', src: 'KB-25' },
    { id: 'bw_pike_pushup', name: '派克俯卧撑', type: '力量', muscle: '肩', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '臀部抬高成倒 V，屈肘让头朝地面下沉再推起。', mistakes: '头部过度前冲、塌腰。', src: 'KB-07' },
    { id: 'bw_wall_slide', name: '靠墙滑臂', type: '力量', muscle: '肩', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['肩', '背'], cue: '背靠墙，手臂贴墙上下滑动，激活肩胛稳定。', mistakes: '腰部离墙、耸肩。', src: 'KB-07' },
    { id: 'bw_chair_dip', name: '凳上臂屈伸', type: '力量', muscle: '手臂', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '双手撑椅，身体前移屈肘下沉，再撑起。', mistakes: '下沉过深、肩部前移。', src: 'KB-25' },
    { id: 'bw_towel_curl', name: '毛巾等长弯举', type: '力量', muscle: '手臂', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'sec', stress: [], friendly: [], cue: '一脚踩毛巾一端，双手拉住另一端向上等长发力。', mistakes: '憋气、身体后仰借力。', src: 'KB-25' },

    /* ---------------- 徒手 · 背 / 核心 ---------------- */
    { id: 'bw_superman', name: '超人式', type: '力量', muscle: '背', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'sec', stress: ['腰'], friendly: ['腰'], cue: '俯卧同时抬起手臂与双腿，收紧下背与臀部。', mistakes: '过度后仰、颈部后折。', src: 'KB-26' },
    { id: 'bw_birddog', name: '鸟狗式', type: '力量', muscle: '背', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['腰', '背'], cue: '四点支撑，对侧手脚同时伸直，保持骨盆稳定。', mistakes: '塌腰、身体晃动。', src: 'KB-05' },
    { id: 'bw_ytw', name: '俯身 Y-T-W', type: '力量', muscle: '背', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['肩', '背'], cue: '俯身依次做 Y、T、W 字形抬臂，激活上背与肩胛。', mistakes: '耸肩、用腰发力。', src: 'KB-07' },
    { id: 'bw_table_row', name: '反式划船（桌下）', type: '力量', muscle: '背', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '身体位于稳固桌下，握住边缘将胸口拉向桌面。', mistakes: '塌腰、耸肩。', src: 'KB-25' },
    { id: 'bw_plank', name: '平板支撑', type: '力量', muscle: '核心', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'sec', stress: [], friendly: ['腰'], cue: '肘撑地，身体成直线，收紧腹部，保持自然呼吸。', mistakes: '塌腰、抬臀、憋气。', src: 'KB-05' },
    { id: 'bw_sideplank', name: '侧平板', type: '力量', muscle: '核心', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'sec', stress: ['肩'], friendly: ['腰'], cue: '侧身肘撑地，身体成直线，收紧侧腹。', mistakes: '髋部下沉、身体前后晃。', src: 'KB-05' },
    { id: 'bw_deadbug', name: '死虫式', type: '力量', muscle: '核心', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['腰'], cue: '仰卧，对侧手脚缓慢伸展，腰部贴地。', mistakes: '腰部拱起、动作过快。', src: 'KB-05' },
    { id: 'bw_crunch', name: '卷腹', type: '力量', muscle: '核心', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: [], cue: '仰卧屈膝，用腹部发力抬起肩胛骨，下背贴地。', mistakes: '用手拉头、下背离地。', src: 'KB-05' },
    { id: 'bw_russian', name: '俄罗斯转体', type: '力量', muscle: '核心', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: [], cue: '坐姿后仰，双手左右转动，转动来自躯干。', mistakes: '弓背、只用手臂摆。', src: 'KB-05' },
    { id: 'bw_legraise', name: '仰卧抬腿', type: '力量', muscle: '核心', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: [], cue: '仰卧双腿并拢抬起至垂直，缓慢下放，腰部贴地。', mistakes: '下背离地、借力甩腿。', src: 'KB-05' },
    { id: 'bw_hollow', name: '空心支撑', type: '力量', muscle: '核心', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'sec', stress: ['腰'], friendly: [], cue: '仰卧同时抬起肩与腿，下背贴地，保持身体成浅碗状。', mistakes: '下背离地、颈部紧张。', src: 'KB-05' },

    /* ---------------- 徒手 · 功能性 / 有氧 ---------------- */
    { id: 'bw_inchworm', name: '尺蠖前行', type: '功能性', muscle: '全身', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '站立俯身撑地，手向前爬至平板，再走回站起。', mistakes: '塌腰、膝盖锁死。', src: 'KB-21' },
    { id: 'bw_bear_crawl', name: '熊爬', type: '功能性', muscle: '全身', equip: '无', diff: '中级', role: 'main', impact: 'low', metric: 'min', stress: ['肩', '膝'], friendly: [], cue: '四点支撑膝离地，对侧手脚协调爬行。', mistakes: '塌腰、动作僵硬。', src: 'KB-21' },
    { id: 'bw_bridge_march', name: '臀桥行走', type: '功能性', muscle: '臀', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['腰'], cue: '臀桥姿势下左右交替抬脚，保持骨盆稳定。', mistakes: '骨盆左右下沉。', src: 'KB-21' },
    { id: 'bw_march', name: '原地踏步', type: '有氧', muscle: '心肺', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'min', stress: [], friendly: ['膝'], cue: '原地抬腿踏步，配合摆臂，保持稳定节奏。', mistakes: '幅度过小、含胸。', src: 'KB-15' },
    { id: 'bw_fast_feet', name: '快速碎步', type: '有氧', muscle: '心肺', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'min', stress: [], friendly: ['膝'], cue: '小步幅快速交替点地，配合摆臂提升心率。', mistakes: '重心过高、憋气。', src: 'KB-15' },
    { id: 'bw_jumping_jack', name: '开合跳', type: '有氧', muscle: '心肺', equip: '无', diff: '初级', role: 'main', impact: 'high', metric: 'min', stress: ['膝'], friendly: [], cue: '双脚开合同时双臂上举，保持轻盈落地。', mistakes: '落地过重、膝盖内扣。', src: 'KB-11' },
    { id: 'bw_high_knee', name: '原地高抬腿', type: '有氧', muscle: '心肺', equip: '无', diff: '初级', role: 'main', impact: 'high', metric: 'min', stress: ['膝'], friendly: [], cue: '快速交替抬膝至髋高，配合摆臂。', mistakes: '后仰、落地过重。', src: 'KB-11' },
    { id: 'bw_mountain_climber', name: '登山跑', type: '有氧', muscle: '心肺', equip: '无', diff: '中级', role: 'main', impact: 'high', metric: 'min', stress: ['肩', '膝'], friendly: [], cue: '平板姿势下快速交替收膝，保持躯干稳定。', mistakes: '塌腰、臀部抬高。', src: 'KB-21' },
    { id: 'bw_burpee', name: '波比跳', type: '有氧', muscle: '心肺', equip: '无', diff: '中级', role: 'main', impact: 'high', metric: 'min', stress: ['膝', '肩'], friendly: [], cue: '下蹲撑地、后跳成平板、收腿起身跳，控制节奏。', mistakes: '塌腰、落地过重。', src: 'KB-11' },
    { id: 'bw_jump_squat', name: '深蹲跳', type: '有氧', muscle: '心肺', equip: '无', diff: '中级', role: 'main', impact: 'high', metric: 'reps', stress: ['膝'], friendly: [], cue: '下蹲后向上跳起，轻柔落地缓冲。', mistakes: '落地膝盖内扣、直腿落地。', src: 'KB-11' },
    { id: 'bw_skater', name: '滑冰步', type: '有氧', muscle: '心肺', equip: '无', diff: '中级', role: 'main', impact: 'high', metric: 'min', stress: ['膝'], friendly: [], cue: '左右侧向跳跃，落地单腿缓冲，像滑冰一样。', mistakes: '落地不稳、膝盖内扣。', src: 'KB-11' },
    { id: 'cardio_walk', name: '户外快走', type: '有氧', muscle: '心肺', equip: '无', diff: '初级', role: 'main', impact: 'low', metric: 'min', stress: [], friendly: ['膝'], outdoor: true, cue: '保持较快步频、自然摆臂，微微出汗但仍能说话。', mistakes: '含胸驼背、步幅过大。', src: 'KB-15' },
    { id: 'cardio_jog', name: '户外慢跑', type: '有氧', muscle: '心肺', equip: '无', diff: '中级', role: 'main', impact: 'high', metric: 'min', stress: ['膝'], outdoor: true, cue: '小步幅、高步频、轻柔落地，保持能对话的强度。', mistakes: '步幅过大、脚跟重砸。', src: 'KB-11' },

    /* ---------------- 哑铃 ---------------- */
    { id: 'db_goblet', name: '哑铃高脚杯深蹲', type: '力量', muscle: '腿', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: [], cue: '双手捧哑铃于胸前，屈髋屈膝下蹲，背部中立。', mistakes: '膝盖内扣、弓背。', src: 'KB-06' },
    { id: 'db_lunge', name: '哑铃箭步蹲', type: '力量', muscle: '腿', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: [], cue: '双手持哑铃，向前迈步下沉，前膝对齐脚尖。', mistakes: '身体前倾、膝盖内扣。', src: 'KB-24' },
    { id: 'db_rdl', name: '哑铃罗马尼亚硬拉', type: '力量', muscle: '臀', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: ['臀'], cue: '微屈膝，以髋为轴俯身，哑铃贴腿下放，臀腿发力还原。', mistakes: '弓背、用腰发力。', src: 'KB-26' },
    { id: 'db_calf_raise', name: '哑铃提踵', type: '力量', muscle: '腿', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['踝'], cue: '持哑铃踮起脚跟至最高，缓慢下放。', mistakes: '弹震、幅度不足。', src: 'KB-24' },
    { id: 'db_bench', name: '哑铃卧推', type: '力量', muscle: '胸', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '仰卧持哑铃于胸侧，向上推起至手臂接近伸直。', mistakes: '肘部过度外展、腰部过度拱起。', src: 'KB-25' },
    { id: 'db_floor_press', name: '哑铃地板卧推', type: '力量', muscle: '胸', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: ['肩'], cue: '仰卧地面持哑铃推起，肘部触地即停，活动范围可控。', mistakes: '借力弹起、肩部前移。', src: 'KB-07' },
    { id: 'db_fly', name: '哑铃飞鸟', type: '力量', muscle: '胸', equip: '哑铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '仰卧微屈肘向两侧打开，再用胸肌夹回。', mistakes: '肘部锁死、下放过深。', src: 'KB-25' },
    { id: 'db_row', name: '哑铃单臂划船', type: '力量', muscle: '背', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['背'], cue: '一手扶凳，背部中立，将哑铃拉向髋侧。', mistakes: '转身借力、耸肩。', src: 'KB-25' },
    { id: 'db_bent_row', name: '哑铃俯身划船', type: '力量', muscle: '背', equip: '哑铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: [], cue: '屈髋俯身，双手持哑铃拉向腹部，背部中立。', mistakes: '弓背、用腰甩。', src: 'KB-25' },
    { id: 'db_shoulder_press', name: '哑铃肩上推举', type: '力量', muscle: '肩', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '坐姿或站姿持哑铃于肩侧，向上推起。', mistakes: '腰部过度后仰、耸肩。', src: 'KB-07' },
    { id: 'db_lateral_raise', name: '哑铃侧平举', type: '力量', muscle: '肩', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '微屈肘向两侧抬起至肩高，控制下放。', mistakes: '耸肩、甩动借力。', src: 'KB-07' },
    { id: 'db_rear_delt', name: '哑铃后束飞鸟', type: '力量', muscle: '肩', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: ['肩'], cue: '俯身微屈肘向两侧打开，刺激三角肌后束。', mistakes: '弓背、用力过猛。', src: 'KB-07' },
    { id: 'db_ext_rotation', name: '哑铃肩袖外旋', type: '力量', muscle: '肩', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['肩'], cue: '肘贴身侧屈 90 度，缓慢向外旋转前臂。', mistakes: '用大重量、耸肩。', src: 'KB-07' },
    { id: 'db_curl', name: '哑铃弯举', type: '力量', muscle: '手臂', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: [], cue: '肘部固定，屈肘将哑铃举起，控制下放。', mistakes: '身体后仰借力、甩动。', src: 'KB-25' },
    { id: 'db_tricep_ext', name: '哑铃颈后臂屈伸', type: '力量', muscle: '手臂', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '双手持哑铃于头后，屈伸肘部。', mistakes: '肘部外张、腰部后仰。', src: 'KB-25' },
    { id: 'db_farmer', name: '哑铃农夫行走', type: '功能性', muscle: '全身', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'sec', stress: ['腰'], friendly: [], cue: '双手持哑铃挺胸行走，核心收紧，步幅稳定。', mistakes: '含胸驼背、身体侧倾。', src: 'KB-05' },
    { id: 'db_step_up', name: '哑铃台阶上步', type: '力量', muscle: '腿', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: [], cue: '持哑铃踩上台阶，用前腿发力站起。', mistakes: '后腿蹬地借力、膝盖内扣。', src: 'KB-24' },
    { id: 'db_hip_thrust', name: '哑铃臀推', type: '力量', muscle: '臀', equip: '哑铃', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['腰'], cue: '上背靠凳，哑铃置于髋部，臀肌发力顶髋。', mistakes: '用腰顶、下巴过度抬起。', src: 'KB-24' },

    /* ---------------- 杠铃 ---------------- */
    { id: 'bb_squat', name: '杠铃深蹲', type: '力量', muscle: '腿', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝', '腰'], friendly: [], cue: '杠铃置于上背，屈髋屈膝下蹲，背部中立，膝盖对齐脚尖。', mistakes: '弓背、膝盖内扣、深度不足。', src: 'KB-06' },
    { id: 'bb_deadlift', name: '杠铃硬拉', type: '力量', muscle: '腿', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: [], cue: '杠铃贴腿，背部中立，髋膝同时发力拉起。', mistakes: '弓背、杠铃远离身体。', src: 'KB-26' },
    { id: 'bb_bench', name: '杠铃卧推', type: '力量', muscle: '胸', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '肩胛后收下沉，杠铃下放至胸线再推起。', mistakes: '肘部过度外展、臀部离凳。', src: 'KB-25' },
    { id: 'bb_row', name: '杠铃划船', type: '力量', muscle: '背', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: [], cue: '屈髋俯身，背部中立，将杠铃拉向腹部。', mistakes: '弓背、用腰甩。', src: 'KB-25' },
    { id: 'bb_ohp', name: '杠铃肩上推举', type: '力量', muscle: '肩', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '站姿将杠铃从锁骨推至头顶，核心收紧。', mistakes: '腰部过度后仰、耸肩。', src: 'KB-07' },
    { id: 'bb_rdl', name: '杠铃罗马尼亚硬拉', type: '力量', muscle: '臀', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['腰'], friendly: ['臀'], cue: '微屈膝以髋为轴俯身，杠铃贴腿下放，臀腿发力。', mistakes: '弓背、杠铃远离身体。', src: 'KB-26' },
    { id: 'bb_hip_thrust', name: '杠铃臀推', type: '力量', muscle: '臀', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: ['髋'], friendly: ['腰'], cue: '上背靠凳，杠铃置于髋部，臀肌顶髋至身体成直线。', mistakes: '用腰顶、幅度过大。', src: 'KB-24' },
    { id: 'bb_curl', name: '杠铃弯举', type: '力量', muscle: '手臂', equip: '杠铃', diff: '中级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: [], cue: '肘部固定，屈肘举起杠铃，控制下放。', mistakes: '身体后仰借力。', src: 'KB-25' },

    /* ---------------- 弹力带 ---------------- */
    { id: 'band_squat', name: '弹力带深蹲', type: '力量', muscle: '腿', equip: '弹力带', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: [], cue: '脚踩弹力带，双手扶肩，屈髋屈膝下蹲。', mistakes: '膝盖内扣、弓背。', src: 'KB-06' },
    { id: 'band_glute_bridge', name: '弹力带臀桥', type: '力量', muscle: '臀', equip: '弹力带', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['腰'], cue: '弹力带绕膝上方，做臀桥并保持膝外展。', mistakes: '塌腰、膝盖内扣。', src: 'KB-24' },
    { id: 'band_row', name: '弹力带划船', type: '力量', muscle: '背', equip: '弹力带', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['背'], cue: '弹力带固定于前方，屈肘将手拉向腹部。', mistakes: '耸肩、身体后仰。', src: 'KB-25' },
    { id: 'band_face_pull', name: '弹力带面拉', type: '力量', muscle: '肩', equip: '弹力带', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['肩', '背'], cue: '弹力带固定于高处，拉向面部并外旋。', mistakes: '用力过猛、耸肩。', src: 'KB-07' },
    { id: 'band_lateral', name: '弹力带侧平举', type: '力量', muscle: '肩', equip: '弹力带', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '脚踩弹力带，向两侧抬起手臂至肩高。', mistakes: '耸肩、甩动。', src: 'KB-07' },
    { id: 'band_ext_rotation', name: '弹力带肩袖外旋', type: '力量', muscle: '肩', equip: '弹力带', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['肩'], cue: '肘贴身侧，向外缓慢旋转前臂对抗弹力带。', mistakes: '用大阻力、耸肩。', src: 'KB-07' },
    { id: 'band_pull_apart', name: '弹力带拉开', type: '力量', muscle: '肩', equip: '弹力带', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['肩', '背'], cue: '双手前平举拉弹力带向两侧打开，挤压肩胛。', mistakes: '耸肩、肘部弯曲过多。', src: 'KB-07' },

    /* ---------------- 器械（健身房） ---------------- */
    { id: 'mach_chest_press', name: '坐姿推胸', type: '力量', muscle: '胸', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '调整座椅使把手与胸齐平，推至手臂接近伸直。', mistakes: '肩部耸起、幅度过大。', src: 'KB-25' },
    { id: 'mach_pec_deck', name: '蝴蝶机夹胸', type: '力量', muscle: '胸', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '坐姿前臂贴垫，向中间夹胸。', mistakes: '借力、肩部前移。', src: 'KB-25' },
    { id: 'mach_pulldown', name: '高位下拉', type: '力量', muscle: '背', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '坐姿将横杆拉向锁骨，挤压背部。', mistakes: '后仰借力、拉到颈后。', src: 'KB-25' },
    { id: 'mach_seated_row', name: '坐姿划船', type: '力量', muscle: '背', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['背'], cue: '挺胸将把手拉向腹部，肩胛后收。', mistakes: '弓背、用腰甩。', src: 'KB-25' },
    { id: 'mach_leg_press', name: '腿举', type: '力量', muscle: '腿', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: ['腰'], cue: '双脚与肩同宽踩踏板，屈膝下沉再蹬起。', mistakes: '膝盖内扣、锁死膝关节。', src: 'KB-24' },
    { id: 'mach_leg_curl', name: '坐姿腿弯举', type: '力量', muscle: '腿', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: ['膝'], cue: '坐姿勾脚，将小腿向臀部方向弯举。', mistakes: '借力弹动。', src: 'KB-08' },
    { id: 'mach_leg_ext', name: '腿屈伸', type: '力量', muscle: '腿', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['膝'], friendly: [], cue: '坐姿伸膝至接近伸直，控制下放。', mistakes: '锁死膝盖、甩动。', src: 'KB-24' },
    { id: 'mach_hip_abduction', name: '髋外展', type: '力量', muscle: '臀', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: ['膝'], cue: '坐姿双腿向外打开对抗阻力。', mistakes: '借力、幅度过大。', src: 'KB-24' },
    { id: 'mach_shoulder_press', name: '器械肩推', type: '力量', muscle: '肩', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: ['肩'], friendly: [], cue: '坐姿将把手向上推起至手臂接近伸直。', mistakes: '腰部后仰、耸肩。', src: 'KB-07' },
    { id: 'mach_cable_pushdown', name: '绳索下压', type: '力量', muscle: '手臂', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: [], cue: '肘部固定，将绳索下压至手臂伸直。', mistakes: '肘部前后移动、耸肩。', src: 'KB-25' },
    { id: 'mach_cable_curl', name: '绳索弯举', type: '力量', muscle: '手臂', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'reps', stress: [], friendly: [], cue: '肘部固定，屈肘将绳索拉起。', mistakes: '身体后仰借力。', src: 'KB-25' },

    /* ---------------- 器械有氧 ---------------- */
    { id: 'cardio_treadmill', name: '跑步机快走', type: '有氧', muscle: '心肺', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'min', stress: [], friendly: ['膝'], cue: '调至快走速度与合适坡度，保持自然摆臂。', mistakes: '扶把手走路、速度过快。', src: 'KB-08' },
    { id: 'cardio_bike', name: '动感单车', type: '有氧', muscle: '心肺', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'min', stress: [], friendly: ['膝', '腰'], cue: '调整座椅高度，保持踏频均匀、膝关节不内扣。', mistakes: '座椅过低、膝盖内扣。', src: 'KB-08' },
    { id: 'cardio_elliptical', name: '椭圆机', type: '有氧', muscle: '心肺', equip: '器械', diff: '初级', role: 'main', impact: 'low', metric: 'min', stress: [], friendly: ['膝'], cue: '保持躯干直立，手脚协调，阻力适中。', mistakes: '含胸、只靠手臂发力。', src: 'KB-08' },
    { id: 'cardio_rower', name: '划船机', type: '有氧', muscle: '心肺', equip: '器械', diff: '中级', role: 'main', impact: 'low', metric: 'min', stress: ['腰'], friendly: [], cue: '腿—髋—手顺序发力，背部中立，回程反之。', mistakes: '弓背、只用手臂拉。', src: 'KB-11' }
  ];

  /* ---------- 安全硬规则（F6）：不走模型判断 ---------- */
  const safety = {
    hard: ['刺痛', '放射性', '放射痛', '麻木', '发麻', '肿胀', '术后', '手术', '骨折', '脱臼', '撕裂', '断裂', '交锁', '无法负重', '不能走路', '剧烈疼痛', '胸痛', '胸闷', '心悸', '晕厥', '头晕'],
    mild: ['酸痛', '酸胀', '不适', '紧张', '僵硬', '发紧', '疲劳'],
    advice: '你描述的信号可能与运动损伤或心血管风险相关。为安全起见，小智已停止为你生成训练建议。请暂停相关训练，尽快咨询医生或专业医疗机构；本产品不提供医疗诊断。'
  };

  return { kb: kb, exercises: exercises, safety: safety };
})();
