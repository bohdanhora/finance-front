import { useEffect, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { transactionsAxios } from "config/axios.instances";
import { showAxiosError } from "lib/utils";
import {
    AllTransactionsInfoResponse,
    CheckedEssentialPayload,
    CheckedEssentialResponseType,
    ClearEssentialsPayload,
    ClearEssentialsResponseType,
    ClearDataPayload,
    ClearDataResponseType,
    DeleteTransactionPayload,
    DeleteTransactionResponseType,
    RestoreTransactionResponseType,
    EssentialPaymentsPayload,
    EssentialPaymentsResponseType,
    NewEssentialPayload,
    NewEssentialResponseType,
    NewTransactionPaymentsPayload,
    NewTransactionResponseType,
    NextMonthTotalAmountPayload,
    NextMonthTotalAmountResponseType,
    RemoveEssentialPayload,
    RemoveEssentialResponseType,
    SavePercentPayload,
    SavePercentResponseType,
    TotalAmountPayload,
    TotalAmountResponseType,
    UpdateEssentialPayload,
    UpdateEssentialResponseType,
    UpdateTransactionPayload,
    UpdateTransactionResponseType,
    SavingsGoalPayload,
    SavingsOperationPayload,
    SavingsMutationResponse,
    ChangeCurrencyPayload,
    ChangeCurrencyResponse,
    DeleteSavingsGoalRequest,
    StreakVisitPayload,
    StreakVisitResponse,
    SavingsGoalPriceResponse,
    ClosedGoalsResponse,
    ExpectedIncomePayload,
    ExpectedIncomeListResponse,
    ExpectedIncomeReceivedPayload,
    ExpectedIncomeReceivedResponse,
} from "types/transactions";

export const getCurrentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

export const allTransactionInfo = async (currentMonth: string): Promise<AllTransactionsInfoResponse> => {
    const res = await transactionsAxios.get("all-info", {
        params: { currentMonth },
    });
    return res.data;
};

export const useAllTransactionInfo = () => {
    const [currentMonth, setCurrentMonth] = useState(getCurrentMonth);

    useEffect(() => {
        const interval = window.setInterval(() => {
            setCurrentMonth(getCurrentMonth());
        }, 60_000);

        return () => window.clearInterval(interval);
    }, []);

    return useQuery({
        queryKey: ["all-info", currentMonth],
        queryFn: () => allTransactionInfo(currentMonth),
    });
};

const changeCurrency = async (payload: ChangeCurrencyPayload): Promise<ChangeCurrencyResponse> => {
    const res = await transactionsAxios.put("currency", payload);
    return res.data;
};

export const useChangeCurrency = () =>
    useMutation({
        mutationKey: ["change-currency"],
        mutationFn: changeCurrency,
        onError: showAxiosError,
    });

const setTotalAmount = async (payload: TotalAmountPayload): Promise<TotalAmountResponseType> => {
    const res = await transactionsAxios.post("set-total", payload);
    return res.data;
};

export const useSetTotalAmount = () => {
    return useMutation({
        mutationKey: ["total-amount"],
        mutationFn: setTotalAmount,
        onError: showAxiosError,
    });
};

const setNextMonthTotalAmount = async (
    payload: NextMonthTotalAmountPayload,
): Promise<NextMonthTotalAmountResponseType> => {
    const res = await transactionsAxios.post("set-next-month-total", payload);
    return res.data;
};

export const useSetNextMonthTotalAmount = () => {
    return useMutation({
        mutationKey: ["next-month-total-amount"],
        mutationFn: setNextMonthTotalAmount,
        onError: showAxiosError,
    });
};

const setEssentialPayments = async (payload: EssentialPaymentsPayload): Promise<EssentialPaymentsResponseType> => {
    const res = await transactionsAxios.put("set-essential-payments", payload);
    return res.data;
};

export const useSetEssentialPayments = () => {
    return useMutation({
        mutationKey: ["essential-payments"],
        mutationFn: setEssentialPayments,
        onError: showAxiosError,
    });
};

export const setNewTransaction = async (payload: NewTransactionPaymentsPayload): Promise<NewTransactionResponseType> => {
    const res = await transactionsAxios.post("new-transaction", payload);
    return res.data;
};

export const useSetNewTransaction = () => {
    return useMutation({
        mutationKey: ["new-transaction"],
        mutationFn: setNewTransaction,
        onError: showAxiosError,
    });
};

const setCheckedEssential = async (payload: CheckedEssentialPayload): Promise<CheckedEssentialResponseType> => {
    const res = await transactionsAxios.put("set-checked-essential-payments", payload);
    return res.data;
};

export const useSetCheckedEssential = () => {
    return useMutation({
        mutationKey: ["checked-essential"],
        mutationFn: setCheckedEssential,
        onError: showAxiosError,
    });
};

const removeEssential = async (payload: RemoveEssentialPayload): Promise<RemoveEssentialResponseType> => {
    const res = await transactionsAxios.put("remove-essential", payload);
    return res.data;
};

export const useRemoveEssential = () => {
    return useMutation({
        mutationKey: ["remove-essential"],
        mutationFn: removeEssential,
        onError: showAxiosError,
    });
};

const clearEssentials = async (payload: ClearEssentialsPayload): Promise<ClearEssentialsResponseType> => {
    const res = await transactionsAxios.put("clear-essentials", payload);
    return res.data;
};

export const useClearEssentials = () => {
    return useMutation({
        mutationKey: ["clear-essentials"],
        mutationFn: clearEssentials,
        onError: showAxiosError,
    });
};

const newEssential = async (payload: NewEssentialPayload): Promise<NewEssentialResponseType> => {
    const res = await transactionsAxios.post("new-essential", payload);
    return res.data;
};

export const useNewEssential = () => {
    return useMutation({
        mutationKey: ["new-essential"],
        mutationFn: newEssential,
        onError: showAxiosError,
    });
};

const updateEssential = async (payload: UpdateEssentialPayload): Promise<UpdateEssentialResponseType> => {
    const res = await transactionsAxios.put("update-essential", payload);
    return res.data;
};

export const useUpdateEssential = () => {
    return useMutation({
        mutationKey: ["update-essential"],
        mutationFn: updateEssential,
        onError: showAxiosError,
    });
};

const addExpectedIncome = async (payload: ExpectedIncomePayload): Promise<ExpectedIncomeListResponse> => {
    const res = await transactionsAxios.post("expected-incomes", payload);
    return res.data;
};

export const useAddExpectedIncome = () =>
    useMutation({
        mutationKey: ["expected-income", "add"],
        mutationFn: addExpectedIncome,
        onError: showAxiosError,
    });

const updateExpectedIncome = async (payload: ExpectedIncomePayload): Promise<ExpectedIncomeListResponse> => {
    const res = await transactionsAxios.put("expected-incomes", payload);
    return res.data;
};

export const useUpdateExpectedIncome = () =>
    useMutation({
        mutationKey: ["expected-income", "update"],
        mutationFn: updateExpectedIncome,
        onError: showAxiosError,
    });

const removeExpectedIncome = async (id: string): Promise<ExpectedIncomeListResponse> => {
    const res = await transactionsAxios.delete(`expected-incomes/${encodeURIComponent(id)}`);
    return res.data;
};

export const useRemoveExpectedIncome = () =>
    useMutation({
        mutationKey: ["expected-income", "remove"],
        mutationFn: removeExpectedIncome,
        onError: showAxiosError,
    });

const clearExpectedIncomes = async (): Promise<ExpectedIncomeListResponse> => {
    const res = await transactionsAxios.delete("expected-incomes");
    return res.data;
};

export const useClearExpectedIncomes = () =>
    useMutation({
        mutationKey: ["expected-income", "clear"],
        mutationFn: clearExpectedIncomes,
        onError: showAxiosError,
    });

const setExpectedIncomeReceived = async (
    payload: ExpectedIncomeReceivedPayload,
): Promise<ExpectedIncomeReceivedResponse> => {
    const res = await transactionsAxios.put("expected-incomes/received", payload);
    return res.data;
};

export const useSetExpectedIncomeReceived = () =>
    useMutation({
        mutationKey: ["expected-income", "received"],
        mutationFn: setExpectedIncomeReceived,
        onError: showAxiosError,
    });

const clearData = async (payload: ClearDataPayload): Promise<ClearDataResponseType> => {
    const res = await transactionsAxios.post("clear-all", payload);
    return res.data;
};

export const useClearData = () => {
    return useMutation({
        mutationKey: ["clear-data"],
        mutationFn: clearData,
        onError: showAxiosError,
    });
};

const recordStreakVisit = async (payload: StreakVisitPayload): Promise<StreakVisitResponse> => {
    const res = await transactionsAxios.post("streak/visit", payload);
    return res.data;
};

export const useRecordStreakVisit = () =>
    useMutation({
        mutationKey: ["streak-visit"],
        mutationFn: recordStreakVisit,
    });

const savePercent = async (payload: SavePercentPayload): Promise<SavePercentResponseType> => {
    const res = await transactionsAxios.post("percent", payload);
    return res.data;
};

export const useSavePercent = () => {
    return useMutation({
        mutationKey: ["save-percent"],
        mutationFn: savePercent,
        onError: showAxiosError,
    });
};

const deleteTransaction = async (payload: DeleteTransactionPayload): Promise<DeleteTransactionResponseType> => {
    const res = await transactionsAxios.post("delete-transaction", payload);
    return res.data;
};

export const useDeleteTransaction = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationKey: ["delete-transaction"],
        mutationFn: deleteTransaction,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["monobank-links"] }),
        onError: showAxiosError,
    });
};

const restoreTransaction = async (payload: DeleteTransactionPayload): Promise<RestoreTransactionResponseType> => {
    const res = await transactionsAxios.post("restore-transaction", payload);
    return res.data;
};

export const useRestoreTransaction = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationKey: ["restore-transaction"],
        mutationFn: restoreTransaction,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["monobank-links"] }),
        onError: showAxiosError,
    });
};

const updateTransaction = async (payload: UpdateTransactionPayload): Promise<UpdateTransactionResponseType> => {
    const res = await transactionsAxios.put("update-transaction", payload);
    return res.data;
};

export const useUpdateTransaction = () => {
    return useMutation({
        mutationKey: ["update-transaction"],
        mutationFn: updateTransaction,
        onError: showAxiosError,
    });
};

const addSavingsGoal = async (payload: SavingsGoalPayload): Promise<SavingsMutationResponse> => {
    const res = await transactionsAxios.post("savings/goals", payload);
    return res.data;
};

export const useAddSavingsGoal = () =>
    useMutation({
        mutationKey: ["savings-goal", "add"],
        mutationFn: addSavingsGoal,
        onError: showAxiosError,
    });

const updateSavingsGoal = async (payload: SavingsGoalPayload): Promise<SavingsMutationResponse> => {
    const res = await transactionsAxios.put("savings/goals", payload);
    return res.data;
};

export const useUpdateSavingsGoal = () =>
    useMutation({
        mutationKey: ["savings-goal", "update"],
        mutationFn: updateSavingsGoal,
        onError: showAxiosError,
    });

const reorderSavingsGoals = async (ids: string[]): Promise<SavingsMutationResponse> => {
    const res = await transactionsAxios.put("savings/goals/order", { ids });
    return res.data;
};

export const useReorderSavingsGoals = () =>
    useMutation({
        mutationKey: ["savings-goal", "reorder"],
        mutationFn: reorderSavingsGoals,
        onError: showAxiosError,
    });

const deleteSavingsGoal = async ({ id, data }: DeleteSavingsGoalRequest): Promise<SavingsMutationResponse> => {
    const res = await transactionsAxios.delete(`savings/goals/${encodeURIComponent(id)}`, { data });
    return res.data;
};

export const useDeleteSavingsGoal = () =>
    useMutation({
        mutationKey: ["savings-goal", "delete"],
        mutationFn: deleteSavingsGoal,
        onError: showAxiosError,
    });

const deleteClosedGoal = async (id: string): Promise<ClosedGoalsResponse> => {
    const res = await transactionsAxios.delete(`savings/closed-goals/${encodeURIComponent(id)}`);
    return res.data;
};

export const useDeleteClosedGoal = () =>
    useMutation({
        mutationKey: ["closed-goal", "delete"],
        mutationFn: deleteClosedGoal,
        onError: showAxiosError,
    });

const restoreClosedGoal = async (id: string): Promise<ClosedGoalsResponse> => {
    const res = await transactionsAxios.post(`savings/closed-goals/${encodeURIComponent(id)}/restore`);
    return res.data;
};

export const useRestoreClosedGoal = () =>
    useMutation({
        mutationKey: ["closed-goal", "restore"],
        mutationFn: restoreClosedGoal,
        onError: showAxiosError,
    });

const getSavingsGoalPrice = async (url: string): Promise<SavingsGoalPriceResponse> => {
    const res = await transactionsAxios.get("savings/price", { params: { url } });
    return res.data;
};

const savingsGoalPriceQuery = (url?: string) => ({
    queryKey: ["savings-goal-price", url],
    queryFn: () => getSavingsGoalPrice(url as string),
    enabled: Boolean(url),
    staleTime: 15 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
});

export const useSavingsGoalPrice = (url?: string) => useQuery(savingsGoalPriceQuery(url));

export const useSavingsGoalPrices = (urls: string[]) =>
    useQueries({ queries: urls.map((url) => savingsGoalPriceQuery(url)) });

const addSavingsOperation = async (payload: SavingsOperationPayload): Promise<SavingsMutationResponse> => {
    const res = await transactionsAxios.post("savings/operations", payload);
    return res.data;
};

export const useAddSavingsOperation = () =>
    useMutation({
        mutationKey: ["savings-operation", "add"],
        mutationFn: addSavingsOperation,
        onError: showAxiosError,
    });

const deleteSavingsOperation = async (id: string): Promise<SavingsMutationResponse> => {
    const res = await transactionsAxios.delete(`savings/operations/${encodeURIComponent(id)}`);
    return res.data;
};

export const useDeleteSavingsOperation = () =>
    useMutation({
        mutationKey: ["savings-operation", "delete"],
        mutationFn: deleteSavingsOperation,
        onError: showAxiosError,
    });
