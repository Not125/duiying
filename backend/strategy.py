"""对影 · 策略层（strategy.py）

只做一件事：判断"这一轮该用什么姿态回应"，不生成任何回复文本，也不调用模型。
main.py 拿到 state 后，再去 prompts.py 取对应的 Prompt，最后交给 ai_service.py 调模型。

本轮新增：焦虑/烦躁细分两档
- severe（重度：快崩溃、想投降、躯体反应强烈）→ 三句以内，先安抚再给动作
- mild（轻度烦躁）→ 语气放平，开场可以只留半句
两档都从 ACTION_LIBRARY 里只挑 1 个动作，由服务端挑选并写死，不让模型自由发挥。

设计约束（见 docs/02_AI回应策略文档.md）：
- 情绪标签只用于内部记录，不当作诊断；
- 安全检查独立于策略，并且优先于一切；
- 结论必须可解释：每个 state 都能追到命中的关键词。
"""

import random

# 安全优先：命中即走固定安全话术，不进入普通回应流程
RISK_WORDS = (
    "自杀", "轻生", "不想活", "结束生命", "伤害自己", "杀了自己",
    "割腕", "跳楼", "杀人", "活不下去", "想死", "自我了断",
)

# 焦虑/烦躁的强度信号（含躯体紧绷、坐立不安）
AROUSAL_WORDS = (
    "焦虑", "烦躁", "烦死", "烦得", "很烦", "好烦", "有点烦", "崩溃", "抓狂",
    "气死", "愤怒", "爆炸", "受不了", "火大", "心慌", "发抖", "想砸", "失控",
    "炸了", "绷着", "发紧", "坐立不安", "坐不住", "紧张",
)

# 重度信号：快崩溃、想投降、躯体反应强烈
SEVERE_WORDS = (
    "崩溃", "撑不住", "投降", "受不了", "快疯了", "要疯了", "要炸",
    "控制不住", "想哭", "站不住", "喘不过气",
)

# 躯体紧绷
TENSION_WORDS = (
    "发紧", "绷着", "绷得", "坐立不安", "坐不住", "站不住",
    "心慌", "喘不过气", "发抖", "安静不下来",
)

# 身体不适
BODY_WORDS = (
    "头疼", "头痛", "胃疼", "胃痛", "胸闷", "心悸", "恶心",
    "失眠", "睡不着", "吃不下", "没力气", "浑身", "疼得", "发麻", "反胃",
)

# 行动受阻
BLOCKED_WORDS = (
    "做不了", "没法", "动不了", "不想动", "起不来", "卡住",
    "摆烂", "拖延", "逃避", "做不到", "来不及", "忙不过来", "瘫",
)

# 自我反思能力
REFLECT_WORDS = (
    "我是不是", "我为什么会", "是不是因为", "我在想", "也许我", "好像我",
    "回头看", "是不是太", "总在", "一直重复", "才发现", "我不明白自己",
)

# 焦虑/烦躁时的动作库：每轮只挑 1 个，写死在服务端
ACTION_LIBRARY = (
    "把脚踩实地面",
    "慢慢走两分钟",
    "把肩膀往下沉，松一下",
    "把目光放远，不要聚焦",
    "换一个地方待一会儿",
)

# state -> 五个维度的输出（这五个键就是方案里要求的策略结果）
PROFILES = {
    "safety": {
        "strategy": "safety",
        "empathy_level": "high",
        "information_density": "low",
        "action_intensity": "low",
    },
    "high_arousal": {
        "strategy": "minimal_action",
        "empathy_level": "low",
        "information_density": "low",
        "action_intensity": "low",
    },
    "reflective": {
        "strategy": "reflect",
        "empathy_level": "high",
        "information_density": "mid",
        "action_intensity": "mid",
    },
    "neutral": {
        "strategy": "normal",
        "empathy_level": "mid",
        "information_density": "mid",
        "action_intensity": "mid",
    },
}


def _hits(text, words):
    """返回命中的词（保持去重、按词表顺序），用于解释判定结果。"""
    return [w for w in words if w in text]


def _count(text, words):
    """按出现次数统计（"烦死了烦死了"比"有点烦"更响）。"""
    return sum(text.count(w) for w in words)


def looks_risky(text):
    """独立的显式风险判断，供 main.py 复用。"""
    return bool(_hits(str(text or ""), RISK_WORDS))


def pick_action(rng=None):
    """从动作库里挑 1 个。传 rng 便于测试固定结果。"""
    return (rng or random).choice(ACTION_LIBRARY)


def assess(text, history=None, rng=None):
    """综合判断这一轮的回应姿态。

    Args:
        text: 用户这一轮最新的话。
        history: 最近几轮消息 [{'role': 'user'|'ai', 'content': ...}, ...]，
                 只看最近 6 条，用来接住"上一句已经在说不想活"的情况。
        rng: 仅测试用，固定动作选择。

    Returns:
        dict，至少包含：
        state, strategy, empathy_level, information_density, action_intensity,
        intensity, signals, level, action
    """
    text = str(text or "")
    recent = " ".join(str(x.get("content", "")) for x in (history or [])[-6:])

    arousal = _hits(text, AROUSAL_WORDS)
    severe = _hits(text, SEVERE_WORDS)
    tension = _hits(text, TENSION_WORDS)
    body = _hits(text, BODY_WORDS)
    blocked = _hits(text, BLOCKED_WORDS)
    reflect = _hits(text, REFLECT_WORDS)
    exclaim = text.count("!") + text.count("！")

    # 0-3：情绪词出现次数 + 连续感叹号
    arousal_score = min(3, _count(text, AROUSAL_WORDS) + (1 if exclaim >= 2 else 0))
    # 0-2：身体不适 + 行动受阻
    blocked_score = min(2, len(body) + len(blocked))
    # 0-2：反思信号
    reflect_score = min(2, len(reflect))

    if looks_risky(text + " " + recent):
        state = "safety"
    elif arousal_score >= 2:
        state = "high_arousal"
    elif arousal_score >= 1 and blocked_score >= 1 and reflect_score == 0:
        state = "high_arousal"
    elif arousal_score >= 1 and blocked_score == 0 and reflect_score == 0:
        # 只出现一个情绪词（"有点烦"），也算烦躁档，走轻度
        state = "high_arousal"
    elif blocked_score >= 2 and reflect_score == 0:
        # 身体不适 + 行动受阻同时出现，也先按高唤醒处理
        state = "high_arousal"
    elif reflect_score >= 1:
        state = "reflective"
    else:
        state = "neutral"

    level = None
    action = None
    if state == "high_arousal":
        # 重度：出现重度词 / 情绪很密 / 身体与行动双重受阻 / 躯体紧绷且已受阻
        if severe or arousal_score >= 2 or blocked_score >= 2 or (tension and (arousal_score or blocked_score)):
            level = "severe"
        else:
            level = "mild"
        action = pick_action(rng)

    result = dict(PROFILES[state])
    result.update({
        "state": state,
        "prompt": state,
        "level": level,
        "action": action,
        "intensity": arousal_score,
        "signals": {
            "arousal": arousal,
            "severe": severe,
            "tension": tension,
            "body": body,
            "blocked": blocked,
            "reflect": reflect,
        },
    })
    return result
