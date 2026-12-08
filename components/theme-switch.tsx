"use client";

import { FiSun, FiMoon } from "react-icons/fi";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Button } from "ui/button";
import { useHydrated } from "hooks/use-hydrated";

export const ThemeSwitch = () => {
    const mounted = useHydrated();
    const { setTheme, resolvedTheme } = useTheme();
    const t = useTranslations("navbar");

    if (!mounted) {
        return <span className="size-9 shrink-0" aria-hidden="true" />;
    }

    return (
        <Button
            variant="ghost"
            size="icon"
            aria-label={t("theme")}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
            {resolvedTheme === "dark" ? <FiSun className="size-4" /> : <FiMoon className="size-4" />}
        </Button>
    );
};
