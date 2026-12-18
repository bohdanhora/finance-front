import { loadImage } from "./card-cover";

const LONG_EDGE = 2000;
const MAX_FILE_SIZE = 25 * 1024 * 1024;

export type ScreenshotImage = { name: string; preview: string; data: string };

export const readScreenshot = async (file: File): Promise<ScreenshotImage> => {
    if (!file.type.startsWith("image/") || file.size > MAX_FILE_SIZE) throw new Error("notImage");
    const image = await loadImage(file);
    const scale = Math.min(1, LONG_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("notImage");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const preview = canvas.toDataURL("image/jpeg", 0.85);
    return { name: file.name, preview, data: preview.slice(preview.indexOf(",") + 1) };
};
