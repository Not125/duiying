import { AlertTriangle, Phone, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

const CRISIS_RESOURCES = [
  {
    name: "National Crisis Hotline",
    number: "988",
    description: "24/7 Suicide & Crisis Lifeline",
  },
  {
    name: "Crisis Text Line",
    number: "Text HOME to 741741",
    description: "Free 24/7 support via text",
  },
];

const CrisisAlert = () => {
  return (
    <div className="rounded-2xl border-2 border-warning/50 bg-warning/10 p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-warning/20 flex-shrink-0">
          <AlertTriangle className="h-5 w-5 text-warning" />
        </div>
        <div className="flex-1">
          <h3 className="font-medium text-foreground mb-1">
            We noticed you might be going through a difficult time
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
            Your feelings are valid. If you're in crisis or need immediate support, 
            please reach out to these resources:
          </p>

          <div className="space-y-3">
            {CRISIS_RESOURCES.map((resource) => (
              <div
                key={resource.name}
                className="rounded-xl bg-background/80 p-3 border border-border/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-sm text-foreground">
                      {resource.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {resource.description}
                    </p>
                  </div>
                  <a
                    href={`tel:${resource.number.replace(/\D/g, "")}`}
                    className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                  >
                    <Phone className="h-3 w-3" />
                    {resource.number}
                  </a>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 text-xs text-muted-foreground">
            Remember: reaching out for help is a sign of strength, not weakness.
          </p>
        </div>
      </div>
    </div>
  );
};

export default CrisisAlert;
