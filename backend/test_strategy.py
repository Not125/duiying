"""strategy.py 与 reply() 接线的最小回归测试。

不依赖 starlette 的 TestClient，直接调用 main.reply(dict)，
所以只要 fastapi 装了就能跑（当前 .venv 就缺 httpx，TestClient 用不了）。

跑法（在 backend 目录）：
    ..\\.venv\\Scripts\\python.exe -m unittest test_strategy -v
"""

import random
import re
import unittest
from unittest.mock import patch

import main
import strategy


def sentences(text):
    return [s for s in re.findall(r"[^。！？!?…\n]+[。！？!?…]*", text) if s.strip()]


class StrategyTest(unittest.TestCase):
    def test_risk_first(self):
        r = strategy.assess("我不想活了")
        self.assertEqual(r["state"], "safety")
        self.assertEqual(r["strategy"], "safety")

    def test_risk_in_history(self):
        hist = [{"role": "user", "content": "真的不想活"}]
        self.assertEqual(strategy.assess("嗯", hist)["state"], "safety")

    def test_severe_level(self):
        r = strategy.assess("烦死了烦死了，什么都做不了", rng=random.Random(0))
        self.assertEqual(r["state"], "high_arousal")
        self.assertEqual(r["level"], "severe")
        self.assertEqual(r["strategy"], "minimal_action")
        self.assertEqual(r["information_density"], "low")
        self.assertEqual(r["action_intensity"], "low")
        self.assertIn(r["action"], strategy.ACTION_LIBRARY)

    def test_severe_by_body_tension(self):
        r = strategy.assess("眼周发紧，绷着，坐立不安", rng=random.Random(0))
        self.assertEqual(r["level"], "severe")

    def test_mild_level(self):
        r = strategy.assess("有点烦", rng=random.Random(0))
        self.assertEqual(r["state"], "high_arousal")
        self.assertEqual(r["level"], "mild")

    def test_reflective(self):
        r = strategy.assess("我是不是太敏感了，总在反复想这件事", rng=random.Random(0))
        self.assertEqual(r["state"], "reflective")
        self.assertEqual(r["empathy_level"], "high")
        self.assertIsNone(r["action"])

    def test_neutral(self):
        self.assertEqual(strategy.assess("今天下班路上看到一只猫")["state"], "neutral")

    def test_action_only_one(self):
        # 动作库 5 个，每轮只返回 1 个
        for seed in range(5):
            r = strategy.assess("烦死了烦死了", rng=random.Random(seed))
            self.assertEqual(len([r["action"]]), 1)


class ReplyTest(unittest.TestCase):
    def test_safety_skips_model(self):
        with patch.object(main, "call", side_effect=AssertionError("不该调用模型")):
            r = main.reply({"latest_vent": "不想活"})
        self.assertTrue(r["safety"])
        self.assertEqual(r["state"], "safety")

    def test_arousal_structure(self):
        raw = ' {"reply":"还在烦，很正常。","strategy":"R4","risk":"none","content_id":"L01","placement":"after"}'
        with patch.object(main, "call", return_value=(raw, "mock")):
            r = main.reply({"latest_vent": "烦死了烦死了", "allow_literature": True})
        parts = r["content"].split("\n\n")
        self.assertEqual(len(parts), 3)
        self.assertEqual(parts[0], "还在烦，很正常。")
        self.assertEqual(parts[1], f"{r['action']}，做不到也没关系。")
        self.assertEqual(parts[2], main.AROUSAL_CLOSING)
        self.assertEqual(r["level"], "severe")
        self.assertIsNone(r["content_id"])          # 不带诗
        self.assertLessEqual(len(sentences(r["content"])), 3)

    def test_arousal_opening_filtered(self):
        # 诊断 + 场景 + 长句，全都不该出现在最终回复里
        raw = ' {"reply":"这是典型的焦虑躯体化在作祟，你现在需要的是深呼吸。","strategy":"R4","risk":"none","content_id":null,"placement":"none"}'
        with patch.object(main, "call", return_value=(raw, "mock")):
            r = main.reply({"latest_vent": "快崩溃了，受不了了"})
        self.assertNotIn("躯体化", r["content"])
        self.assertNotIn("深呼吸", r["content"])
        self.assertTrue(r["content"].endswith(main.AROUSAL_CLOSING))
        self.assertLessEqual(len(sentences(r["content"])), 3)

    def test_mild_drops_bad_opening(self):
        # 轻度：开场不合格就直接省掉，只剩动作 + 收尾（两句）
        raw = ' {"reply":"你这是因为工作压力太大导致的焦虑，需要调整作息。","strategy":"R4","risk":"none","content_id":null,"placement":"none"}'
        with patch.object(main, "call", return_value=(raw, "mock")):
            r = main.reply({"latest_vent": "有点烦"})
        self.assertEqual(r["level"], "mild")
        self.assertEqual(len(sentences(r["content"])), 2)
        self.assertTrue(r["content"].endswith(main.AROUSAL_CLOSING))
        self.assertNotIn("因为", r["content"])

    def test_mild_keeps_short_opening(self):
        # 轻度也可以只留半句
        raw = ' {"reply":"嗯。","strategy":"R4","risk":"none","content_id":null,"placement":"none"}'
        with patch.object(main, "call", return_value=(raw, "mock")):
            r = main.reply({"latest_vent": "有点烦"})
        self.assertEqual(len(sentences(r["content"])), 3)
        self.assertTrue(r["content"].startswith("嗯。"))

    def test_reflective_keeps_output(self):
        raw = ' {"reply":"这件事对你很重要。","strategy":"R1","risk":"none","content_id":null,"placement":"none"}'
        with patch.object(main, "call", return_value=(raw, "mock")):
            r = main.reply({"latest_vent": "我是不是太敏感了"})
        self.assertEqual(r["state"], "reflective")
        self.assertEqual(r["content"], "这件事对你很重要。")


if __name__ == "__main__":
    unittest.main()
