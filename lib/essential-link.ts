import { TransactionEnum } from "../constants/index";
import { EssentialType, TransactionType } from "../types/transactions";

const LINK_WINDOW_MS = 31 * 24 * 60 * 60 * 1000;

export const canPayBill = (
    transaction: Pick<TransactionType, "transactionType" | "essential" | "date">,
    now = Date.now(),
) =>
    transaction.transactionType === TransactionEnum.EXPENSE &&
    !transaction.essential &&
    now - new Date(transaction.date).getTime() <= LINK_WINDOW_MS;

export const billsClosestTo = (
    bills: EssentialType[],
    amount: number,
    plannedOf: (bill: EssentialType) => number = (bill) => bill.amount,
) =>
    bills
        .filter((bill) => !bill.checked)
        .sort((a, b) => Math.abs(plannedOf(a) - amount) - Math.abs(plannedOf(b) - amount));

export const keepsOperationOnUndo = (
    bill: Pick<EssentialType, "paymentTransactionId">,
    transactions: TransactionType[],
) => {
    const payment = transactions.find((item) => item.id === bill.paymentTransactionId);
    return Boolean(payment && (payment.source || payment.bankId || payment.essentialLinked));
};
