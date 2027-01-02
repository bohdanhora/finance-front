import { CURRENCY, EssentialsType, TransactionEnum } from "../constants/index";

export enum SavingsStorage {
    CASH = "cash",
    CARD = "card",
}

export enum SavingsOperationType {
    DEPOSIT = "deposit",
    WITHDRAWAL = "withdrawal",
    TRANSFER = "transfer",
}

export type SavingsGoal = {
    id: string;
    name: string;
    targetAmount: number;
    currency: CURRENCY;
    monthlyContribution: number;
    targetDate?: string;
    url?: string;
    links?: string[];
    image?: string;
    note?: string;
    createdAt: string;
};

export type SavingsGoalPriceResponse = {
    url: string;
    price: number | null;
    currency?: string;
    title?: string;
    image?: string;
    blocked?: boolean;
    checkedAt: string;
};

export type SavingsOperation = {
    id: string;
    goalId?: string;
    type: SavingsOperationType;
    storage: SavingsStorage;
    destinationStorage?: SavingsStorage;
    amount: number;
    currency: CURRENCY;
    date: string;
    note?: string;
    linkedTransactionId?: string;
    balanceAmount?: number;
};

export type SavingsGoalPayload = {
    item: SavingsGoal;
};

export type PurchasePaymentSource = SavingsStorage | "credit" | "other";

export type ClosedGoalPayment = {
    source: PurchasePaymentSource;
    currency: CURRENCY;
    amount: number;
};

export type ClosedGoal = {
    id: string;
    status: "bought" | "deleted";
    goal: SavingsGoal;
    date: string;
    finalPrice?: number;
    finalCurrency?: CURRENCY;
    payments: ClosedGoalPayment[];
};

export type ClosedGoalsResponse = {
    message: string;
    updatedClosedGoals: ClosedGoal[];
    updatedGoals?: SavingsGoal[];
};

export type DeleteSavingsGoalPayload = {
    purchasedWithSavings: boolean;
    deductions?: Array<{
        storage: PurchasePaymentSource;
        currency: CURRENCY;
        amount: number;
    }>;
    finalPrice?: number;
    finalCurrency?: CURRENCY;
    date?: string;
};

export type DeleteSavingsGoalRequest = {
    id: string;
    data: DeleteSavingsGoalPayload;
};

export enum CardSkin {
    DEFAULT = "default",
    MONOBANK = "monobank",
    PUMB = "pumb",
    ROZETKA = "rozetka",
}

export type Card = {
    id: string;
    name: string;
    skin: CardSkin;
    balance: number;
    creditLimit?: number;
    transferLimit?: number;
    cover?: string;
    personal?: boolean;
    createdAt: string;
};

export type CardsMutationResponse = {
    message: string;
    updatedCards: Card[];
    updatedTransactions: TransactionType[];
    totalAmount: number;
    updatedTotals?: { totalSpend: number; totalIncome: number };
};

export type CreateCardPayload = {
    name: string;
    skin: CardSkin;
    balance?: number;
    creditLimit?: number;
    transferLimit?: number;
    cover?: string;
    personal?: boolean;
};

export type UpdateCardPayload = {
    id: string;
    name?: string;
    skin?: CardSkin;
    creditLimit?: number;
    transferLimit?: number;
    cover?: string | null;
    personal?: boolean;
};

export type CardTransferPayload = {
    id: string;
    fromCardId: string;
    toCardId: string;
    amount: number;
    date?: string;
    description?: string;
};

export type SavingsOperationPayload = {
    item: SavingsOperation;
    affectsMainBalance?: boolean;
    balanceAmount?: number;
    cardId?: string;
};

export type SavingsMutationResponse = {
    message: string;
    updatedGoals: SavingsGoal[];
    updatedOperations: SavingsOperation[];
    updatedClosedGoals?: ClosedGoal[];
    updatedTransactions?: TransactionType[];
    updatedTotals?: TransactionTotals;
    updatedCards?: Card[];
};

export type TransactionTotals = {
    totalAmount: number;
    totalIncome: number;
    totalSpend: number;
};

export type BankDetails = {
    description?: string;
    comment?: string;
    counterName?: string;
    receiptId?: string;
    mcc?: number;
    operationAmount?: number;
    operationCurrency?: number;
    cashback?: number;
    commission?: number;
};

export type TransactionType = {
    transactionType: TransactionEnum;
    description: string;
    value: number;
    date: string;
    categorie: string;
    id: string;
    savingsStorage?: SavingsStorage;
    savingsCurrency?: CURRENCY;
    savingsAmount?: number;
    savingsOperationId?: string;
    essential?: boolean;
    essentialLinked?: boolean;
    cardId?: string;
    toCardId?: string;
    countsTransferLimit?: boolean;
    source?: "monobank";
    bankDetails?: BankDetails | null;
    bankId?: string;
    bankPairId?: string;
};

export type EssentialType = {
    id: string;
    amount: number;
    title: string;
    checked: boolean;
    category?: string;
    currency?: CURRENCY;
    currencyAmount?: number;
    paidAmount?: number;
    paidAt?: string;
    paymentTransactionId?: string;
    carriedFrom?: string;
    day?: number;
    fundedBy?: string;
};

export type ExpectedIncome = {
    id: string;
    title: string;
    amount: number;
    day: number;
    recurring: boolean;
    currency?: CURRENCY;
    currencyAmount?: number;
    received: boolean;
    receivedAmount?: number;
    receivedAt?: string;
    transactionId?: string;
    cardId?: string;
};

export type MonthSnapshot = {
    month: string;
    essentials: Array<Pick<EssentialType, "id" | "title" | "amount" | "checked" | "paidAmount">>;
    expectedIncomes: Array<Pick<ExpectedIncome, "id" | "title" | "amount" | "day" | "received" | "receivedAmount">>;
};

export type ExpectedIncomePayload = {
    item: Pick<
        ExpectedIncome,
        "id" | "title" | "amount" | "day" | "recurring" | "currency" | "currencyAmount" | "cardId"
    >;
};

export type ExpectedIncomeListResponse = {
    message: string;
    updatedItems: ExpectedIncome[];
};

export type ExpectedIncomeReceivedPayload = {
    id: string;
    received: boolean;
    actualAmount?: number;
    addToBalance?: boolean;
    cardId?: string;
};

export type ExpectedIncomeReceivedResponse = {
    message: string;
    updatedItems: ExpectedIncome[];
    updatedTotals: TransactionTotals;
    updatedTransactions: TransactionType[];
    updatedCards?: Card[];
};

export type TotalAmountPayload = {
    totalAmount: number;
    cardId?: string;
};

export type TotalAmountResponseType = {
    message: string;
    totalAmount: number;
    updatedCards?: Card[];
};

export type NextMonthTotalAmountPayload = {
    nextMonthTotalAmount: number;
};

export type NextMonthTotalAmountResponseType = {
    message: string;
    nextMonthTotalAmount: number;
};

export type EssentialPaymentsPayload = {
    type: EssentialsType;
    items: EssentialType[] | [];
};

export type EssentialPaymentsResponseType = {
    message: string;
    updatedItems: EssentialType[] | [];
};

export type NewTransactionPaymentsPayload = {
    transactionType: TransactionEnum;
    id: string;
    value: number;
    date: Date;
    categorie: string;
    description: string;
    savingsStorage?: SavingsStorage;
    savingsCurrency?: CURRENCY;
    savingsAmount?: number;
    cardId?: string;
    countsTransferLimit?: boolean;
    essentialId?: string;
};

export type NewTransactionResponseType = {
    message: string;
    updatedTotals: {
        totalAmount: number;
        totalIncome: number;
        totalSpend: number;
    };
    updatedItems: TransactionType[] | [];
    updatedEssentials?: EssentialType[];
    updatedSavingsOperations: SavingsOperation[];
    updatedCards?: Card[];
};

export type CheckedEssentialItemType = {
    id: string;
    checked: boolean;
    actualAmount?: number;
    cardId?: string;
};

export type CheckedEssentialPayload = {
    type: EssentialsType;
    item: CheckedEssentialItemType;
};

export type CheckedEssentialResponseType = {
    message: string;
    updatedItems: EssentialType[] | [];
    updatedTotals: {
        totalAmount: number;
        totalIncome: number;
        totalSpend: number;
    };
    updatedTransactions: TransactionType[] | [];
    updatedCards?: Card[];
};

export type RemoveEssentialPayload = {
    type: EssentialsType;
    id: string;
};

export type ClearEssentialsPayload = {
    type: EssentialsType;
};

export type ClearEssentialsResponseType = {
    message: string;
    removedCount: number;
    updatedItems: EssentialType[] | [];
};

export type RemoveEssentialResponseType = {
    message: string;
    removedId: string;
    updatedItems: EssentialType[] | [];
};

export type NewEssentialPayload = {
    type: EssentialsType;
    item: EssentialType;
};

export type NewEssentialResponseType = {
    message: string;
    addedItem: EssentialType;
    updatedItems: EssentialType[] | [];
};

export type UpdateEssentialPayload = {
    type: EssentialsType;
    item: EssentialType;
};

export type UpdateEssentialResponseType = {
    message: string;
    updatedItem: EssentialType;
    updatedItems: EssentialType[] | [];
    updatedTransactions?: TransactionType[];
};

export type RequestEmailCodePayload = {
    email: string;
};

export type RequestEmailCodeResponseType = {
    message: string;
};

export type AllTransactionsInfoResponse = {
    userId: string;
    currency?: CURRENCY;
    totalAmount: number;
    totalIncome: number;
    totalSpend: number;
    nextMonthTotalAmount: number;
    savePercent: number;
    lastProcessedMonth: string;

    defaultEssentialsArray: EssentialType[] | [];
    essentialsArray: EssentialType[] | [];
    nextMonthEssentialsArray: EssentialType[] | [];
    expectedIncomes?: ExpectedIncome[];
    monthHistory?: MonthSnapshot[];
    transactions: TransactionType[] | [];
    savingsGoals: SavingsGoal[] | [];
    savingsOperations: SavingsOperation[] | [];
    closedGoals?: ClosedGoal[];
    streak?: StreakRecord;
    cards?: Card[];
};

export type AssistantPreferences = {
    provider: string;
    models: Record<string, string>;
    baseUrl: string;
};

export type StatisticsPreferences = {
    hiddenCategories: string[];
    hiddenTransactions: string[];
    categoryLimits: Record<string, number>;
    dailyLimits: Record<string, number>;
};

export type MonobankExtraToken = { id: string; name: string; token: string };

export type ConnectionsResponse = {
    assistant: AssistantPreferences | null;
    monobankToken: string | null;
    monobankExtras?: MonobankExtraToken[];
    statistics?: StatisticsPreferences | null;
};

export type StreakRecord = {
    lastVisit: string;
    current: number;
    best: number;
    history: string[];
    celebrated: number[];
    freeFreezeAt?: string;
};

export type StreakVisitPayload = {
    day: string;
};

export type StreakVisitResponse = {
    message: string;
    streak: StreakRecord;
    reached: number | null;
    frozen?: number;
};

export type ChangeCurrencyPayload = {
    fromCurrency?: CURRENCY;
    toCurrency: CURRENCY;
    conversionRate?: number;
};

export type ChangeCurrencyResponse = {
    message: string;
    updatedInfo: AllTransactionsInfoResponse;
};

export type ClearDataPayload = {
    clearTotals: boolean;
};

export type ClearDataResponseType = {
    message: string;
    clearedTransactions: boolean;
    clearedTotals: boolean;
    essentialsArray?: EssentialType[];
    nextMonthEssentialsArray?: EssentialType[];
    expectedIncomes?: ExpectedIncome[];
    updatedSavingsOperations?: SavingsOperation[];
    updatedCards?: Card[];
};

export type SavePercentPayload = {
    percent: number;
};

export type SavePercentResponseType = {
    message: string;
    percent: number;
};

export type DeleteTransactionPayload = {
    transactionId: string;
};

export type RestoreTransactionResponseType = Omit<DeleteTransactionResponseType, "deletedTransactionId"> & {
    restoredTransaction: TransactionType;
};

export type DeleteTransactionResponseType = {
    message: string;
    deletedTransactionId: string;
    updatedTotals: {
        totalAmount: number;
        totalIncome: number;
        totalSpend: number;
    };
    updatedItems: TransactionType[];
    updatedSavingsOperations: SavingsOperation[];
    updatedCards?: Card[];
};

export type UpdateTransactionPayload = {
    transactionId: string;
    value: number;
    transactionType?: TransactionEnum;
    categorie?: string;
    date?: string;
    description?: string;
    savingsStorage?: SavingsStorage;
    savingsCurrency?: CURRENCY;
    savingsAmount?: number;
    cardId?: string;
    countsTransferLimit?: boolean;
    essentialId?: string;
};

export type UpdateTransactionResponseType = {
    message: string;
    updatedTransaction: TransactionType;
    updatedTotals: {
        totalAmount: number;
        totalIncome: number;
        totalSpend: number;
    };
    updatedItems: TransactionType[];
    updatedEssentials?: EssentialType[];
    updatedSavingsOperations: SavingsOperation[];
    updatedCards?: Card[];
};
