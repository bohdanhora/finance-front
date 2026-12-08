"use client";

import * as React from "react";
import Cookies from "js-cookie";

import { Button } from "components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { useRouter } from "next/navigation";
import { LANG_COOKIES_NAME, normalizeLocale } from "constants/index";
import { useLocale, useTranslations } from "next-intl";
import { LanguagesIcon } from "lucide-react";

const COOKIE_OPTIONS = { path: "/", expires: 365, sameSite: "lax" } as const;

export const LangugaeDropdown = () => {
    const language = useLocale();
    const router = useRouter();
    const t = useTranslations("navbar");

    React.useEffect(() => {
        const cookieLocale = Cookies.get(LANG_COOKIES_NAME);

        if (cookieLocale && normalizeLocale(cookieLocale) === cookieLocale) return;

        const locale = normalizeLocale(cookieLocale || navigator.language);
        Cookies.set(LANG_COOKIES_NAME, locale, COOKIE_OPTIONS);
        router.refresh();
    }, [router]);

    const changeLanguage = (newLanguage: string) => {
        Cookies.set(LANG_COOKIES_NAME, newLanguage, COOKIE_OPTIONS);
        router.refresh();
    };

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("lang")}>
                    <LanguagesIcon />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-fit">
                <DropdownMenuRadioGroup value={language} onValueChange={changeLanguage}>
                    <DropdownMenuRadioItem value="ru">{t("ru")}</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="en">{t("en")}</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="ua">{t("ua")}</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
