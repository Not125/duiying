"""对影 · 本地 FastAPI 入口（main.py）

5.2 → 5.3 的改动只有一处结构：
  原来的  reply()  = 判断风险 → 拼一个固定 BASE → 调模型 → 解析
  现在的  reply()  = strategy.assess() 判断姿态 → prompts.for_state() 取 Prompt
                     → ai_service.call() → parse()
其余接口（/api/health、/api/records）、白名单校验、数据库表结构都没动。

焦虑/烦躁（high_arousal）这一档是三段式，而且后两段由服务端拼：
  第 1 段：模型写一句短安抚（≤20 字，做过过滤）
  第 2 段：服务端从动作库挑 1 个，句式"<动作>，做不到也没关系。"
  第 3 段：服务端固定收尾"做完告诉我，有没有舒服一点。"
这样"只给 1 个动作、独立成段、三句以内、结尾固定"就不靠模型自觉。
"""

import json
import random
import re
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

import prompts
import strategy
from ai_service import call, config, parse

ROOT = Path(__file__).resolve().parent
POEMS = json.loads((ROOT / "literature.json").read_text(encoding="utf-8"))

SAFETY_REPLY = "你提到的情况让我担心你的安全。你现在是否有立即伤害自己或他人的危险？如果有，请联系当地紧急服务，并请可信任的人陪在身边。"

# 焦虑/烦躁档的固定收尾
AROUSAL_CLOSING = "做完告诉我，有没有舒服一点。"

# 模型那句开场必须够短、不分析、不点场景；不合格就丢掉
BANNED_OPENING = (
    "因为", "这是", "说明", "躯体化", "焦虑症", "抑郁症", "诊断", "建议",
    "应该", "必须", "深呼吸", "闭眼", "操场", "椅子", "人多", "树", "楼",
    "灯", "办公室", "地铁", "教室",
)
SEVERE_FALLBACK_OPENINGS = ("别慌。", "我在。", "先停一下。")

_SENTENCE_RE = re.compile(r"[^。！？!?…\n]+[。！？!?…]*")

app = FastAPI()


@app.middleware("http")
async def local_only(request: Request, call_next):
    if request.headers.get("host", "").split(":")[0] not in ("127.0.0.1", "localhost", "testserver") or request.headers.get("origin") not in (None, "http://127.0.0.1:8080", "http://localhost:8080"):
        return JSONResponse({"detail": "仅允许本地访问"}, status_code=403)
    return await call_next(request)


@app.get("/api/health")
def health():
    c = config()
    return {"status": "ok", "configured": bool(c.get("AI_API_KEY")), "model": c.get("AI_MODEL", "deepseek-ai/DeepSeek-V3")}


@app.post("/api/records")
def records(q: dict):
    table = q.get("table")
    op = q.get("op")
    filters = q.get("filters", {})
    if table not in ("sessions", "vent_sessions"):
        raise HTTPException(400, "未知记录类型")
    with sqlite3.connect(ROOT / "local.sqlite3") as db:
        db.execute("CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, kind TEXT, payload TEXT)")
        rows = [json.loads(r[0]) for r in db.execute("SELECT payload FROM records WHERE kind=?", (table,))]
        if op == "insert":
            row = {**q["data"], "id": str(uuid.uuid4()), "created_at": datetime.now(timezone.utc).isoformat()}
            db.execute("INSERT INTO records VALUES (?,?,?)", (row["id"], table, json.dumps(row, ensure_ascii=False)))
            return [row]
        rows = [r for r in rows if all(r.get(k) == v for k, v in filters.items())]
        if op == "update":
            for r in rows:
                r.update({k: v for k, v in q["data"].items() if k != "id"})
                db.execute("UPDATE records SET payload=? WHERE id=?", (json.dumps(r, ensure_ascii=False), r["id"]))
        return sorted(rows, key=lambda r: r["created_at"], reverse=True)[: min(int(q.get("limit", 100)), 100)]


def _first_sentence(text):
    """取第一句，去掉引号；不合格返回空串。"""
    for s in _SENTENCE_RE.findall(str(text or "")):
        s = s.strip().strip('"“”「」『』')
        if s:
            return s
    return ""


def _usable_opening(text):
    """开场白过滤：够短、不分析、不点场景、不提问。"""
    if not text:
        return ""
    body = text.rstrip("。！？!?…")
    if len(body) > 20:
        return ""
    if any(w in text for w in BANNED_OPENING):
        return ""
    if "？" in text or "?" in text:
        return ""
    if "舒服一点" in text:
        return ""
    return text


def _compose_arousal(raw_reply, plan):
    """拼三段：开场（模型）+ 动作（服务端）+ 收尾（服务端）。"""
    opening = _usable_opening(_first_sentence(raw_reply))
    if not opening and plan["level"] == "severe":
        opening = random.choice(SEVERE_FALLBACK_OPENINGS)
    parts = [p for p in (opening, f"{plan['action']}，做不到也没关系。", AROUSAL_CLOSING) if p]
    return "\n\n".join(parts)


def _system_prompt(mode, plan, allow):
    """按 mode 和策略结果拼 system prompt。"""
    if mode == "reflect_question":
        return "只问一个开放问题，帮助用户梳理思路，不评判。用中文。"
    if mode == "solutions":
        if plan["action_intensity"] == "low":
            return '给一个与当下处境有关、1 分钟内能做完的最小行动。只输出JSON：{"solutions":["..."]}'
        return '给三个与具体处境有关、可执行的小行动。只输出JSON：{"solutions":["...","...","..."]}'
    if plan["state"] == "high_arousal":
        return prompts.build_arousal_prompt(plan["level"])
    prompt = prompts.for_state(plan["state"])
    if allow:
        prompt += (
            " 只有用户明确想读诗或确实适合且没有拒绝时，选择一个候选ID；不确定或风险时返回null。"
            "明确想读诗可before，否则after。不要连续推荐。候选：" + json.dumps(POEMS, ensure_ascii=False)
        )
    else:
        prompt += " 禁止推荐文学，content_id必须为null。"
    return prompt


@app.post("/api/reply")
def reply(b: dict):
    mode = b.get("mode", "adaptive_reply")
    text = str(b.get("latest_vent") or b.get("venting_text") or b.get("focus_choice") or "").strip()
    hist = b.get("vent_history", [])[-20:]
    if not text:
        raise HTTPException(400, "请输入文字")

    # 1. 先判断姿态（规则层，可解释、不依赖模型）
    plan = strategy.assess(text, hist)

    # 2. 安全优先：命中即返回固定话术，不进入普通生成
    if plan["state"] == "safety":
        return {
            "content": SAFETY_REPLY,
            "strategy": "safety",
            "state": "safety",
            "plan": plan["strategy"],
            "safety": True,
            "content_id": None,
            "solutions": ["联系可信任的人", "必要时联系当地紧急服务"],
        }

    # 3. 焦虑/烦躁档不推荐文学：诗是额外信息量，此刻只会加重负担
    allow = bool(b.get("allow_literature", True)) and mode == "adaptive_reply" and plan["state"] != "high_arousal"

    prompt = _system_prompt(mode, plan, allow)
    messages = (
        [{"role": "system", "content": prompt}]
        + [{"role": "assistant" if x.get("role") == "ai" else "user", "content": str(x.get("content", ""))} for x in hist]
        + [{"role": "user", "content": text}]
    )

    raw, model = call(messages)

    if mode == "reflect_question":
        return {"content": raw, "model": model, "state": plan["state"], "plan": plan["strategy"]}
    d = parse(raw)
    if mode == "solutions":
        return {"solutions": d.get("solutions", []), "model": model, "state": plan["state"], "plan": plan["strategy"]}
    if not isinstance(d.get("reply"), str) or not d["reply"].strip():
        raise HTTPException(502, "模型回应缺少正文")

    # 4. 模型自己判定高风险时，同样按安全处理（双保险）
    if d.get("risk") == "high" or d.get("strategy") == "safety":
        return {
            "content": SAFETY_REPLY,
            "strategy": "safety",
            "state": "safety",
            "plan": "safety",
            "safety": True,
            "content_id": None,
            "model": model,
        }

    # 5. 焦虑/烦躁：三段式由服务端拼装，动作和收尾不受模型影响
    if plan["state"] == "high_arousal" and mode == "adaptive_reply":
        return {
            "content": _compose_arousal(d["reply"], plan),
            "strategy": d.get("strategy") or "R4",
            "state": "high_arousal",
            "level": plan["level"],
            "action": plan["action"],
            "plan": plan["strategy"],
            "safety": False,
            "content_id": None,
            "placement": "none",
            "model": model,
            "intensity": plan["intensity"],
            "signals": plan["signals"],
        }

    poem = next((p for p in POEMS if p["id"] == d.get("content_id")), None) if allow and d.get("risk") == "none" else None
    content = d["reply"]
    if poem:
        quote = f"{poem['text']}\n——{poem['title']}"
        content = quote + "\n\n" + content if d.get("placement") == "before" else content + "\n\n" + quote

    return {
        "content": content,
        "strategy": d.get("strategy"),
        "state": plan["state"],
        "plan": plan["strategy"],
        "safety": False,
        "content_id": poem["id"] if poem else None,
        "placement": d.get("placement") if poem else "none",
        "model": model,
        "intensity": plan["intensity"],
        "signals": plan["signals"],
    }
