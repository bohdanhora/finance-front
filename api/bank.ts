import { useQuery, UseQueryResult } from "@tanstack/react-query";
import axios from "axios";
import { MonobankCurrency } from "types/auth";

const url = process.env.NEXT_PUBLIC_MONO_API_URL || "";
const STORAGE_KEY = "monobankRates";
const STALE_TIME = 5 * 60 * 1000;

type SavedRates = { data: MonobankCurrency[]; savedAt: number };

const readSavedRates = (): SavedRates | undefined => {
    if (typeof window === "undefined") return undefined;
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as SavedRates | null;
        return Array.isArray(saved?.data) && typeof saved.savedAt === "number" ? saved : undefined;
    } catch {
        return undefined;
    }
};

const getCurrency = async (): Promise<MonobankCurrency[]> => {
    try {
        const res = await axios.get<MonobankCurrency[]>(url);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ data: res.data, savedAt: Date.now() }));
        } catch {}
        return res.data;
    } catch (error) {
        const saved = readSavedRates();
        if (saved) return saved.data;
        throw error;
    }
};

export const useGetCurrencyQuery = (): UseQueryResult<MonobankCurrency[], Error> => {
    return useQuery<MonobankCurrency[], Error>({
        queryKey: ["currency"],
        queryFn: getCurrency,
        initialData: () => readSavedRates()?.data,
        initialDataUpdatedAt: () => readSavedRates()?.savedAt,
        staleTime: STALE_TIME,
        gcTime: 30 * 60 * 1000,
        refetchOnWindowFocus: false,
        refetchOnMount: false,
        retry: (failureCount, error) =>
            failureCount < 1 && !(axios.isAxiosError(error) && error.response?.status === 429),
    });
};
