"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Routes } from "constants/routes";
import Cookies from "js-cookie";
import { useHydrated } from "hooks/use-hydrated";

export const PrivateProvider = ({ children }: { children: ReactNode }) => {
    const hydrated = useHydrated();
    const router = useRouter();
    const isAuthenticated = hydrated && Boolean(Cookies.get("accessToken"));

    useEffect(() => {
        if (hydrated && !isAuthenticated) router.push(Routes.LOGIN);
    }, [hydrated, isAuthenticated, router]);

    if (!isAuthenticated) {
        return null;
    }

    return <>{children}</>;
};

export const PublicProvider = ({ children }: { children: ReactNode }) => {
    const hydrated = useHydrated();
    const router = useRouter();
    const signedIn = hydrated && Boolean(Cookies.get("accessToken"));

    useEffect(() => {
        if (signedIn) router.replace(Routes.HOME);
    }, [signedIn, router]);

    if (!hydrated || signedIn) return null;

    return <>{children}</>;
};
