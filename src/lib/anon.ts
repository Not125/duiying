export async function initAnonymousAuth(){return "local-user";}
export function getAnonymousUserId(){return "local-user";}
export function newSessionId(): string {
  return (
    (crypto as any)?.randomUUID?.() ??
    `s-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export const CATEGORY_LABEL: Record<string, { emoji: string; name: string }> = {
  anxious: { emoji: "🔥", name: "烦躁" },
  lonely: { emoji: "🌙", name: "孤独" },
  angry: { emoji: "⚡️", name: "生气/伤心" },
  doubt: { emoji: "🌀", name: "自我怀疑" },
  numb: { emoji: "🪨", name: "麻木" },
};
