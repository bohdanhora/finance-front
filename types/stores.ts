import { CURRENCY } from "constants/index";
import { MonobankCurrency } from "./auth";
import {
    Card,
    ClosedGoal,
    EssentialType,
    ExpectedIncome,
    MonthSnapshot,
    SavingsGoal,
    SavingsOperation,
    StreakRecord,
    TransactionType,
} from "types/transactions";

export type StoreType = {
    totalAmount: number;
    totalIncome: number;
    totalSpend: number;
    nextMonthTotalAmount: number;
    percentage: number;
    userCurrency: CURRENCY;
    currencyInitialized: boolean;
    loadedInfo: unknown;

    defaultEssentialsArray: EssentialType[] | [];
    essentialsArray: EssentialType[] | [];
    nextMonthEssentialsArray: EssentialType[] | [];
    expectedIncomes: ExpectedIncome[];
    monthHistory: MonthSnapshot[];
    transactions: TransactionType[] | [];
    savingsGoals: SavingsGoal[] | [];
    savingsOperations: SavingsOperation[] | [];
    closedGoals: ClosedGoal[];
    streak: StreakRecord | null;
    cards: Card[];
    selectedCardId: string;

    setTotalAmount: (totalAmount: number) => void;
    setTotalIncome: (totalIncome: number) => void;
    setTotalSpend: (totalSpend: number) => void;
    setNextMonthTotalAmount: (nextMonthTotalAmount: number) => void;
    setPercentage: (percentage: number) => void;
    setUserCurrency: (userCurrency: CURRENCY) => void;
    setCurrencyInitialized: (currencyInitialized: boolean) => void;

    setDefaultEssentialsArray: (defaultEssentialsArray: EssentialType[] | []) => void;
    setEssentialsArray: (essentialsArray: EssentialType[] | []) => void;
    setNextMonthEssentialsArray: (nextMonthEssentialsArray: EssentialType[] | []) => void;
    setExpectedIncomes: (expectedIncomes: ExpectedIncome[]) => void;
    setTransactions: (transactions: TransactionType[] | []) => void;
    setSavingsGoals: (savingsGoals: SavingsGoal[] | []) => void;
    setSavingsOperations: (savingsOperations: SavingsOperation[] | []) => void;
    setClosedGoals: (closedGoals: ClosedGoal[]) => void;
    setStreak: (streak: StreakRecord | null) => void;
    setCards: (cards: Card[]) => void;
    setSelectedCardId: (selectedCardId: string) => void;
    applyServerUpdate: (update: ServerUpdate) => void;
    setAllToDefaults: () => void;
};

export type ServerUpdate = {
    updatedTotals?: { totalAmount?: number; totalIncome: number; totalSpend: number };
    updatedCards?: Card[];
    totalAmount?: number;
};

export type BankStoreType = {
    usd: MonobankCurrency | null;
    eur: MonobankCurrency | null;
    currency: string;

    setUsd: (obj: MonobankCurrency | null) => void;
    setEur: (obj: MonobankCurrency | null) => void;
    setCurrency: (newCurrency: string) => void;
};
export type OtherStoreType = {
    email: string;

    setEmail: (email: string) => void;
};
