interface EmotionBadgeProps {
  name: string;
  score: number;
}

const EmotionBadge = ({ name, score }: EmotionBadgeProps) => {
  const getScoreColor = (score: number) => {
    if (score >= 0.7) return "bg-primary/20 text-primary border-primary/30";
    if (score >= 0.4) return "bg-accent/50 text-accent-foreground border-accent";
    return "bg-secondary text-secondary-foreground border-secondary";
  };

  const percentage = Math.round(score * 100);

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${getScoreColor(
        score
      )}`}
    >
      <span className="font-medium capitalize">{name}</span>
      <span className="text-xs opacity-70">{percentage}%</span>
    </div>
  );
};

export default EmotionBadge;
