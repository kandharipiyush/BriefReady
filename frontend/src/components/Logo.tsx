import { cn } from "@/lib/utils";

export function Logo({ className, showTagline = false, collapsed = false }: { className?: string; showTagline?: boolean; collapsed?: boolean }) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B162C] text-white shadow-sm ring-1 ring-white/10 dark:bg-blue-600">
        {/* Custom BriefReady emblem: structured document + verified evidence check + spark */}
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
          <rect x="6" y="4" width="17" height="22" rx="3" stroke="currentColor" strokeWidth="2.2" />
          <path d="M10 10.5H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <path d="M10 15H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <circle cx="21.5" cy="21.5" r="6.5" fill="#2563EB" className="dark:fill-[#0B162C]" />
          <path d="M18.6 21.6L20.7 23.7L24.6 19.6" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="text-[16px] font-bold tracking-tight text-foreground">
            Brief<span className="text-primary">Ready</span>
          </span>
          {showTagline && (
            <span className="mt-0.5 text-[10px] font-medium text-muted-foreground">
              Evidence-Driven Scope
            </span>
          )}
        </div>
      )}
    </div>
  );
}
