"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";
import { Button } from "./Button";

/**
 * Day/night toggle: a quiet icon button. Sun by day, moon by night.
 *
 * `aria-label` names the action: "Switch to night" by day, "Switch to day" by
 * night. Before mount it renders an empty box of the same size, so the server
 * and first client render match and the layout does not shift.
 *
 * @example
 * <ThemeToggle />
 */
export function ThemeToggle() {
  const { theme, isOverride, isMounted, toggleTheme } = useTheme();

  if (!isMounted) {
    return <div className="h-10 w-10" aria-hidden="true" />;
  }

  const night = theme === "dark";

  return (
    <Button
      variant="quiet"
      className="w-10 px-0"
      onClick={toggleTheme}
      aria-label={night ? "Switch to day" : "Switch to night"}
      title={isOverride ? "Manual theme (click to reset to system)" : "Following system theme"}
    >
      {night ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
    </Button>
  );
}
