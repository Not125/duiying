// 5.0 - 被动陪伴模式
// 用户什么都不用做：背景缓慢循环、小狐狸自己往前走、轻触屏幕出现一句温暖的话。
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { local as supabase } from "@/lib/local";
import { getAnonymousUserId } from "@/lib/anon";

const WARM_LINES = [
  "我在这。",
  "不用说话也行。",
  "你不需要做任何事。",
  "今晚的风很轻。",
  "走累了就停下。",
  "我陪你看一会儿。",
  "夜也会过去。",
  "你已经走了很远了。",
  "听见你了。",
  "不动也很好。",
];

type Scene = "night" | "forest" | "sea";
const SCENES: Record<Scene, { bg: string; mountain1: string; mountain2: string; ground: string; showStars: boolean }> = {
  night: {
    bg: "linear-gradient(180deg, #1b1437 0%, #2a1f4a 50%, #3a2855 100%)",
    mountain1: "#0d0820", mountain2: "#080418", ground: "#0a0518", showStars: true,
  },
  forest: {
    bg: "linear-gradient(180deg, #1a2f2a 0%, #26443a 50%, #3a5a48 100%)",
    mountain1: "#0e1f18", mountain2: "#081410", ground: "#0a1c14", showStars: false,
  },
  sea: {
    bg: "linear-gradient(180deg, #1a2a4a 0%, #2a4a6a 50%, #4a7095 100%)",
    mountain1: "#0e1e35", mountain2: "#0a1628", ground: "#0f2438", showStars: true,
  },
};
const SCENE_ORDER: Scene[] = ["night", "forest", "sea"];

const Walk = () => {
  const navigate = useNavigate();
  const [foxX, setFoxX] = useState(15);
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [sceneIdx, setSceneIdx] = useState(0);
  const [tapLine, setTapLine] = useState<{ text: string; x: number; y: number; id: number } | null>(null);
  const startTime = useRef(Date.now());
  const tapId = useRef(0);
  const scene = SCENES[SCENE_ORDER[sceneIdx]];

  // 小狐狸自动走：来回踱步
  useEffect(() => {
    const id = setInterval(() => {
      setFoxX((x) => {
        const dir = facing === "right" ? 1 : -1;
        let next = x + dir * 0.6;
        if (next > 88) { setFacing("left"); next = 88; }
        else if (next < 12) { setFacing("right"); next = 12; }
        return next;
      });
    }, 80);
    return () => clearInterval(id);
  }, [facing]);

  // 场景每 25 秒切换：星空 -> 森林 -> 海边 -> 星空
  useEffect(() => {
    const id = setInterval(() => setSceneIdx((s) => (s + 1) % SCENE_ORDER.length), 25_000);
    return () => clearInterval(id);
  }, []);

  // 轻触出温暖话语
  const handleTap = (e: React.PointerEvent) => {
    const text = WARM_LINES[Math.floor(Math.random() * WARM_LINES.length)];
    const id = ++tapId.current;
    setTapLine({ text, x: e.clientX, y: e.clientY, id });
    window.setTimeout(() => {
      setTapLine((cur) => (cur && cur.id === id ? null : cur));
    }, 2600);
  };

  const finish = async () => {
    const dur = Math.round((Date.now() - startTime.current) / 1000);
    try {
      await supabase.from("sessions").insert({
        anonymous_user_id: getAnonymousUserId(),
        emotion_category: "quiet",
        ended_at_stage: "walk",
        action_text: `陪了 ${dur} 秒`,
      });
    } catch (e) {
      console.warn(e);
    }
    navigate("/", { replace: true });
  };

  return (
    <div
      className="min-h-screen text-white relative overflow-hidden select-none"
      style={{
        background: scene.bg,
        transition: "background 3s ease-in-out",
      }}
      onPointerDown={handleTap}
    >
      {/* 星光（夜/海边） */}
      {scene.showStars && (
        <div className="absolute inset-0 pointer-events-none animate-fade-in">
          {[...Array(60)].map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full bg-white/60"
              style={{
                top: `${Math.random() * 60}%`,
                left: `${Math.random() * 100}%`,
                width: `${Math.random() * 2 + 1}px`,
                height: `${Math.random() * 2 + 1}px`,
                opacity: 0.3 + Math.random() * 0.5,
                animation: `twk ${2 + Math.random() * 4}s ease-in-out ${Math.random() * 4}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* 森林树影 */}
      {SCENE_ORDER[sceneIdx] === "forest" && (
        <div className="absolute inset-0 pointer-events-none animate-fade-in">
          {[...Array(14)].map((_, i) => (
            <div key={i} className="absolute bottom-[26%]"
              style={{ left: `${(i * 7.3) % 100}%`, opacity: 0.35 + (i % 3) * 0.15 }}>
              <svg width="40" height="90" viewBox="0 0 40 90">
                <rect x="18" y="55" width="4" height="35" fill="#050a06" />
                <polygon points="20,5 5,55 35,55" fill="#0a1810" />
                <polygon points="20,20 8,60 32,60" fill="#0d2015" />
              </svg>
            </div>
          ))}
        </div>
      )}

      {/* 海浪 */}
      {SCENE_ORDER[sceneIdx] === "sea" && (
        <svg viewBox="0 0 400 60" preserveAspectRatio="none"
          className="absolute bottom-[24%] left-0 w-full h-[60px] pointer-events-none animate-fade-in">
          <path d="M0 30 Q50 10 100 30 T200 30 T300 30 T400 30 L400 60 L0 60 Z" fill="#4a7095" opacity="0.6" />
          <path d="M0 40 Q50 25 100 40 T200 40 T300 40 T400 40 L400 60 L0 60 Z" fill="#2a4a6a" opacity="0.7" />
        </svg>
      )}

      {/* 远山 */}
      <svg viewBox="0 0 400 100" preserveAspectRatio="none"
        className="absolute bottom-[22%] left-0 w-full h-[120px] opacity-50 pointer-events-none">
        <path d="M0 100 L0 60 Q60 30 120 50 T240 40 T360 55 T400 50 L400 100 Z" fill={scene.mountain1}
          style={{ transition: "fill 3s ease-in-out" }} />
      </svg>
      <svg viewBox="0 0 400 100" preserveAspectRatio="none"
        className="absolute bottom-[18%] left-0 w-full h-[90px] opacity-80 pointer-events-none">
        <path d="M0 100 L0 70 Q80 45 160 65 T320 55 T400 65 L400 100 Z" fill={scene.mountain2}
          style={{ transition: "fill 3s ease-in-out" }} />
      </svg>

      <header className="relative z-10 px-5 pt-6 flex items-center justify-between">
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate("/");
          }}
          className="flex items-center gap-1.5 text-sm text-white/60 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> 返回
        </button>
        <div className="text-xs text-white/40">陪着 · 不解决</div>
      </header>

      {/* 地平线 */}
      <div className="absolute bottom-[140px] left-0 right-0 h-px bg-white/15 pointer-events-none" />

      {/* 小狐狸（自动走） */}
      <div
        className="absolute bottom-[120px] pointer-events-none"
        style={{
          left: `${foxX}%`,
          transform: `translateX(-50%) scaleX(${facing === "right" ? 1 : -1})`,
        }}
      >
        <svg width="76" height="76" viewBox="0 0 100 100" className="fox-walking">
          <path d="M22 62 Q5 50 10 35 Q15 28 22 32 Q24 45 30 58 Z" fill="#e87a3b" stroke="#3a1a0a" strokeWidth="1.5" />
          <path d="M10 35 Q14 30 18 33" fill="#fff" opacity="0.85" />
          <ellipse cx="52" cy="60" rx="26" ry="18" fill="#f2954d" stroke="#3a1a0a" strokeWidth="1.5" />
          <ellipse cx="52" cy="64" rx="20" ry="10" fill="#fff3e3" />
          <rect x="38" y="72" width="6" height="14" rx="2" fill="#c95a25" />
          <rect x="60" y="72" width="6" height="14" rx="2" fill="#c95a25" />
          <circle cx="76" cy="44" r="16" fill="#f2954d" stroke="#3a1a0a" strokeWidth="1.5" />
          <path d="M66 32 L62 20 L74 30 Z" fill="#e87a3b" stroke="#3a1a0a" strokeWidth="1.5" />
          <path d="M86 32 L92 22 L82 30 Z" fill="#e87a3b" stroke="#3a1a0a" strokeWidth="1.5" />
          <path d="M67 30 L66 24 L72 30 Z" fill="#fff" />
          <path d="M85 30 L88 25 L82 30 Z" fill="#fff" />
          <path d="M70 48 Q76 56 84 48 Q82 54 76 55 Q70 54 70 48 Z" fill="#fff3e3" />
          <circle cx="71" cy="42" r="2" fill="#1a0a05" />
          <circle cx="83" cy="42" r="2" fill="#1a0a05" />
          <circle cx="71.5" cy="41.5" r="0.6" fill="#fff" />
          <circle cx="83.5" cy="41.5" r="0.6" fill="#fff" />
          <ellipse cx="77" cy="50" rx="1.6" ry="1.2" fill="#1a0a05" />
        </svg>
      </div>

      {/* 轻触出现的话 */}
      {tapLine && (
        <div
          key={tapLine.id}
          className="fixed pointer-events-none animate-fade-in z-20"
          style={{
            left: tapLine.x,
            top: tapLine.y,
            transform: "translate(-50%, -120%)",
          }}
        >
          <span
            className="text-white/85 text-[15px] whitespace-nowrap"
            style={{
              fontFamily: 'Georgia, "Songti SC", serif',
              textShadow: "0 1px 8px rgba(0,0,0,0.4)",
            }}
          >
            {tapLine.text}
          </span>
        </div>
      )}

      <button
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 px-8 h-11 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white/90 text-sm hover:bg-white/15 transition-all"
      >
        我先走了
      </button>

      <style>{`
        @keyframes twk { 0%,100%{opacity:.25} 50%{opacity:.85} }
        @keyframes fox-step { 0%,100%{transform:translateY(0)} 25%{transform:translateY(-3px)} 75%{transform:translateY(-1px)} }
        .fox-walking { animation: fox-step .35s ease-in-out infinite; }
      `}</style>
    </div>
  );
};

export default Walk;
