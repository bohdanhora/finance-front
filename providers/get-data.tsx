"use client";

import { ReactNode, useEffect } from "react";
import { useAllTransactionInfo } from "api/main";
import useStore from "store/general";
import { LoadError } from "components/load-error";
import { Loader } from "components/loader";
import { useRouter } from "next/navigation";
import { Routes } from "constants/routes";
import { clearCookies } from "lib/logout";
import { AxiosError } from "axios";
import { useConnectionsSync } from "hooks/use-connections-sync";

export const GetDataProvider = ({ children }: { children: ReactNode }) => {
    const router = useRouter();
    const loadedInfo = useStore((state) => state.loadedInfo);

    const { data: allTransactionsData, isPending, isFetching, error, refetch } = useAllTransactionInfo();
    useConnectionsSync();

    useEffect(() => {
        if (error && typeof error === "object" && "response" in error) {
            const axiosError = error as AxiosError;
            const status = axiosError.response?.status;

            if (status === 401) {
                clearCookies();
                router.replace(Routes.LOGIN);
            }
        }
    }, [error, router]);

    useEffect(() => {
        if (!allTransactionsData) return;

        useStore.setState({
            totalAmount: allTransactionsData.totalAmount || 0,
            totalIncome: allTransactionsData.totalIncome || 0,
            totalSpend: allTransactionsData.totalSpend || 0,
            nextMonthTotalAmount: allTransactionsData.nextMonthTotalAmount || 0,
            percentage: allTransactionsData.savePercent || 0,
            defaultEssentialsArray: allTransactionsData.defaultEssentialsArray || [],
            essentialsArray: allTransactionsData.essentialsArray || [],
            nextMonthEssentialsArray: allTransactionsData.nextMonthEssentialsArray || [],
            expectedIncomes: allTransactionsData.expectedIncomes || [],
            monthHistory: allTransactionsData.monthHistory || [],
            transactions: allTransactionsData.transactions || [],
            savingsGoals: allTransactionsData.savingsGoals || [],
            savingsOperations: allTransactionsData.savingsOperations || [],
            closedGoals: allTransactionsData.closedGoals || [],
            streak: allTransactionsData.streak || null,
            cards: allTransactionsData.cards || [],
            ...(allTransactionsData.currency ? { userCurrency: allTransactionsData.currency } : {}),
            currencyInitialized: Boolean(allTransactionsData.currency),
            loadedInfo: allTransactionsData,
        });
    }, [allTransactionsData]);

    const dataHydrated = Boolean(allTransactionsData) && loadedInfo === allTransactionsData;

    if (isPending || (allTransactionsData && !dataHydrated)) {
        return <Loader />;
    }

    if (!allTransactionsData) {
        if ((error as AxiosError | null)?.response?.status === 401) return <Loader />;
        return <LoadError retrying={isFetching} onRetry={() => void refetch()} />;
    }

    return <>{children}</>;
};
