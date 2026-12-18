import dayjs from "dayjs";

export type ExportOperation = {
    date: string | Date;
    transactionType: string;
    value: number;
    categorie?: string;
    description?: string;
    cardId?: string;
    toCardId?: string;
};

export type ExportLabels = {
    headers: string[];
    type: (type: string) => string;
    category: (category: string) => string;
    card: (cardId?: string) => string;
    currency: string;
};

const SEPARATOR = ";";

const cell = (value: string | number) => {
    const text =
        typeof value === "number" ? String(value).replace(".", ",") : /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (rows: (string | number)[][]) =>
    `\uFEFF${rows.map((row) => row.map(cell).join(SEPARATOR)).join("\r\n")}\r\n`;

export const operationsCsv = (operations: ExportOperation[], labels: ExportLabels) => {
    const sorted = [...operations].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return toCsv([
        labels.headers,
        ...sorted.map((item) => {
            const date = dayjs(item.date);
            const signed = item.transactionType === "expense" ? -item.value : item.value;
            return [
                date.format("YYYY-MM-DD"),
                date.format("HH:mm"),
                labels.type(item.transactionType),
                Math.round(signed * 100) / 100,
                labels.currency,
                item.transactionType === "transfer" ? "" : labels.category(item.categorie ?? ""),
                item.description ?? "",
                item.transactionType === "transfer"
                    ? `${labels.card(item.cardId)} → ${labels.card(item.toCardId)}`
                    : labels.card(item.cardId),
            ];
        }),
    ]);
};

export const exportFileName = (kind: string, extension: string, now = new Date()) =>
    `finance-${kind}-${dayjs(now).format("YYYY-MM-DD")}.${extension}`;

export const downloadFile = (content: string, name: string, type: string) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
