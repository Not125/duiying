"""对影 · 模型调用层（ai_service.py）

从 main.py 里原样搬出来的三个函数：config() / call() / parse()。
行为、报错文案、超时都和 5.2 一致，只是换了个文件，方便以后单独测试或换服务商。

main.py 用 `from ai_service import config, call, parse` 导入，
所以原有测试里 patch.object(main, "call") 仍然有效。
"""

import json
import re
import urllib.error
import urllib.request
from pathlib import Path

from fastapi import HTTPException

ROOT = Path(__file__).resolve().parent
DEFAULT_BASE_URL = "https://api.siliconflow.cn/v1"
DEFAULT_MODEL = "deepseek-ai/DeepSeek-V3"


def config():
    """读取 backend/.env，每次调用都重新读，改完 Key 不用重启。"""
    d = {}
    f = ROOT / ".env"
    if f.exists():
        for line in f.read_text(encoding="utf-8-sig").splitlines():
            if "=" in line and not line.startswith("#"):
                k, v = line.split("=", 1)
                d[k.strip()] = v.strip()
    return d


def call(messages, temperature=0.5):
    """调用 OpenAI 兼容的 /chat/completions，返回 (原始文本, 模型名)。"""
    c = config()
    key = c.get("AI_API_KEY")
    model = c.get("AI_MODEL", DEFAULT_MODEL)
    if not key:
        raise HTTPException(503, "请先填写 backend/.env 中的 AI_API_KEY")
    url = c.get("AI_BASE_URL", DEFAULT_BASE_URL).rstrip("/") + "/chat/completions"
    req = urllib.request.Request(
        url,
        data=json.dumps(
            {"model": model, "messages": messages, "temperature": temperature},
            ensure_ascii=False,
        ).encode("utf-8"),
        headers={
            "Authorization": "Bearer " + key,
            "Content-Type": "application/json; charset=utf-8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = json.loads(r.read().decode("utf-8", "strict"))["choices"][0]["message"]["content"]
        if not raw.strip() or re.search("�|锟斤拷", raw):
            raise ValueError("encoding")
        return raw, model
    except urllib.error.HTTPError as e:
        raise HTTPException(502, f"模型接口错误 HTTP {e.code}，检查密钥、余额及模型名称")
    except Exception:
        raise HTTPException(502, "模型连接或编码异常，请检查网络后重试")


def parse(raw):
    """剥掉 ```json 围栏后解析；格式不对直接 502，让前端重试。"""
    try:
        return json.loads(re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip(), flags=re.I))
    except ValueError:
        raise HTTPException(502, "模型JSON格式异常，请重试")
