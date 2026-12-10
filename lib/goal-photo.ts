import { CardCoverError, loadImage } from "./card-cover";

const PHOTO_SIZE = 720;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
export const MAX_GOAL_PHOTO_LENGTH = 190_000;

const encode = (canvas: HTMLCanvasElement) => {
    for (const quality of [0.82, 0.7, 0.58, 0.45, 0.35]) {
        const webp = canvas.toDataURL("image/webp", quality);
        const data = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
        if (data.length <= MAX_GOAL_PHOTO_LENGTH) return data;
    }
    return null;
};

export const readGoalPhoto = async (file: File): Promise<string> => {
    if (!file.type.startsWith("image/")) throw new Error("notImage" satisfies CardCoverError);
    if (file.size > MAX_FILE_SIZE) throw new Error("tooBig" satisfies CardCoverError);

    const image = await loadImage(file).catch(() => {
        throw new Error("unreadable" satisfies CardCoverError);
    });

    const scale = Math.min(1, PHOTO_SIZE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("unreadable" satisfies CardCoverError);

    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const data = encode(canvas);
    if (!data) throw new Error("tooBig" satisfies CardCoverError);
    return data;
};

export const isGoalPhoto = (image?: string) => Boolean(image?.startsWith("data:image/"));
