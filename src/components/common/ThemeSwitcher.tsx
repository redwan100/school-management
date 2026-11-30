"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Sun, Moon, Laptop } from "lucide-react";

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-9 w-24 rounded-lg bg-muted/60 animate-pulse border border-border" />
    );
  }

  return (
    <div className="inline-flex items-center p-1 rounded-lg bg-muted/70 border border-border gap-0.5 select-none shadow-xs">
      <button
        type="button"
        onClick={() => setTheme("light")}
        title="Switch to Light Theme"
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-150 cursor-pointer ${
          theme === "light"
            ? "bg-card text-foreground shadow-xs font-semibold"
            : "text-muted-foreground hover:text-foreground hover:bg-card/50"
        }`}
      >
        <Sun className={`h-3.5 w-3.5 ${theme === "light" ? "text-amber-500" : ""}`} />
        <span className="hidden sm:inline">Light</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme("dark")}
        title="Switch to Dark Theme"
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-150 cursor-pointer ${
          theme === "dark"
            ? "bg-card text-foreground shadow-xs font-semibold"
            : "text-muted-foreground hover:text-foreground hover:bg-card/50"
        }`}
      >
        <Moon className={`h-3.5 w-3.5 ${theme === "dark" ? "text-primary" : ""}`} />
        <span className="hidden sm:inline">Dark</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme("system")}
        title="Follow System Theme"
        className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-all duration-150 cursor-pointer ${
          theme === "system"
            ? "bg-card text-foreground shadow-xs font-semibold"
            : "text-muted-foreground hover:text-foreground hover:bg-card/50"
        }`}
      >
        <Laptop className="h-3.5 w-3.5" />
        <span className="hidden md:inline">Auto</span>
      </button>
    </div>
  );
}
