import type { PetEquipped, PetMood, PetSpecies } from "types/pet";
import assets from "./pet-assets.json";

type WornRender = {
    src: string;
    slot: string;
    face: number[];
    mask?: number[];
    sides?: (number | null)[];
    band?: number[];
    fit?: number[];
};
const wardrobe: Record<PetSpecies, Record<string, WornRender>> = assets.wardrobe;
const noseToChin: Record<PetSpecies, number> = { bulldog: 29, monkey: 24, sphynx: 15.5 };
const tail: Partial<Record<PetSpecies, [number, number]>> = { monkey: [54, 112], sphynx: [68, 98] };
const expressionSpan: Record<PetSpecies, [number, number]> = {
    bulldog: [69, 131],
    monkey: [68, 132],
    sphynx: [70, 130],
};
const expressionBase: Record<PetSpecies, string> = {
    bulldog: "L134 107Q128 121 100 123Q73 121 66 107Z",
    monkey: "L133 103Q125 117 100 118Q75 117 67 103Z",
    sphynx: "L134 97Q123 111 100 111Q77 111 66 97Z",
};
const expressionBaseByMood: Partial<Record<`${PetSpecies}-${PetMood}`, string>> = {
    "monkey-sleepy": "L133 101Q124 111 100 112Q76 111 67 101Z",
};
const lensHoles: Record<PetSpecies, Record<string, number[][]>> = {
    bulldog: {
        round: [
            [79, 86, 9.2, 9.2],
            [117.5, 86, 8, 8],
        ],
        monocle: [
            [79.5, 85, 12.5, 11],
            [117.5, 86, 8, 8],
        ],
    },
    monkey: {
        round: [
            [79.5, 86.5, 12, 12],
            [119, 86, 12, 12],
        ],
        monocle: [
            [80, 85.5, 15, 13.5],
            [117.8, 86, 12, 12],
        ],
    },
    sphynx: {
        round: [
            [81, 87, 10.6, 10.6],
            [114.7, 87, 10.6, 10.6],
        ],
        monocle: [
            [80, 85.5, 15, 12.5],
            [115.5, 86.5, 11.3, 11.3],
        ],
    },
};
const mouthBase: Record<PetSpecies, string> = {
    bulldog: "L121 106Q114 119 100 119Q86 119 79 106Z",
    monkey: "L121 106Q114 117 100 117Q86 117 79 106Z",
    sphynx: "L117 101Q110 109 100 109Q90 109 83 101Z",
};
const mouthBaseByMood: Partial<Record<`${PetSpecies}-${PetMood}`, string>> = {
    "monkey-sleepy": "L121 104Q113 112 100 112Q87 112 79 104Z",
};
const expressionNose: Record<PetSpecies, Record<PetMood, [number, number]>> = {
    bulldog: { calm: [110, 84], happy: [101.4, 83.6], sad: [110, 85.5], sleepy: [101.4, 85.2] },
    monkey: { calm: [114, 90], happy: [97.4, 90], sad: [113.8, 83.2], sleepy: [98.3, 88] },
    sphynx: { calm: [117, 88], happy: [101.6, 88.2], sad: [117, 83.2], sleepy: [102.2, 84.4] },
};

export function WardrobeCharacter({
    species,
    equipped,
    maskId,
    mood,
}: {
    species: PetSpecies;
    equipped: Partial<PetEquipped>;
    maskId: string;
    mood: PetMood;
}) {
    const renders = wardrobe[species];
    const head = equipped.head && renders[equipped.head]?.slot === "head" ? renders[equipped.head] : null;
    const eyes = equipped.eyes && renders[equipped.eyes]?.slot === "eyes" ? renders[equipped.eyes] : null;
    const neck = equipped.neck && renders[equipped.neck]?.slot === "neck" ? renders[equipped.neck] : null;
    const upper = eyes || head || neck;
    if (!upper) return null;
    const chinAt = (render: WornRender) => 96.67 + render.face[2] + noseToChin[species] * render.face[0];
    const seam = chinAt(upper);
    const bodySeam = neck ? chinAt(neck) : seam;
    const tailStart = tail[species];
    const tailRegion = (top: number, side: number) =>
        tailStart
            ? `M-20 ${tailStart[1] + top}H${tailStart[0] + side}L${tailStart[0] + side + 16} ${tailStart[1] + 16}V220H-20Z`
            : undefined;
    const upperTail = tailRegion(-2, 4);
    const neckTail = tailRegion(2, 0);
    const [noseX, noseY] = expressionNose[species][mood];
    const [faceScale, faceX, faceY] = upper.face;
    const faceSize = 172 * faceScale;
    const sprite = (render: WornRender, mask?: string, item?: string | null) => (
        <image href={render.src} width="200" height="200" mask={mask ? `url(#${mask})` : undefined} data-worn={item} />
    );
    return (
        <g data-wardrobe="rendered">
            <defs>
                <linearGradient
                    id={`${maskId}-top-fade`}
                    x1="0"
                    y1={seam - 1}
                    x2="0"
                    y2={seam + 1}
                    gradientUnits="userSpaceOnUse"
                >
                    <stop stopColor="white" />
                    <stop offset="1" stopColor="black" />
                </linearGradient>
                <mask id={`${maskId}-top`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
                    <rect width="200" height="200" fill={`url(#${maskId}-top-fade)`} />
                    {upperTail && <path d={upperTail} fill="black" filter={`url(#${maskId}-feather)`} />}
                </mask>
                <mask id={`${maskId}-body`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
                    <rect y={bodySeam - 1} width="200" height={201 - bodySeam} fill="white" />
                    {neckTail && <path d={neckTail} fill="white" filter={`url(#${maskId}-feather)`} />}
                </mask>
                <filter id={`${maskId}-feather`}>
                    <feGaussianBlur stdDeviation="0.65" />
                </filter>
                {head && eyes && (
                    <mask id={`${maskId}-hat`} maskUnits="userSpaceOnUse" x="-20" y="-20" width="240" height="240">
                        <path d={hatRegion(head, 1)} fill="white" filter={`url(#${maskId}-feather)`} />
                    </mask>
                )}
                {head && eyes && (
                    <mask
                        id={`${maskId}-under-hat`}
                        maskUnits="userSpaceOnUse"
                        x="-20"
                        y="-20"
                        width="240"
                        height="240"
                    >
                        <rect x="-20" y="-20" width="240" height="240" fill="white" />
                        <path d={hatRegion(head, -1.5)} transform={alignTo(eyes, head)} fill="black" />
                    </mask>
                )}
            </defs>
            {neck && upper !== neck && (
                <g transform={alignBody(upper, neck, seam, bodySeam)}>
                    {sprite(neck, `${maskId}-body`, equipped.neck)}
                </g>
            )}
            <g mask={head && eyes ? `url(#${maskId}-under-hat)` : undefined}>
                {sprite(
                    upper,
                    neck && upper !== neck ? `${maskId}-top` : undefined,
                    eyes ? equipped.eyes : head ? equipped.head : equipped.neck,
                )}
            </g>
            {head && eyes && <g transform={alignTo(eyes, head)}>{sprite(head, `${maskId}-hat`, equipped.head)}</g>}
            {mood !== "calm" && (
                <>
                    <defs>
                        <filter id={`${maskId}-expression-feather`}>
                            <feGaussianBlur stdDeviation="1.1" />
                        </filter>
                        <filter id={`${maskId}-expression-edge`}>
                            <feGaussianBlur stdDeviation="0.7" />
                        </filter>
                        <mask
                            id={`${maskId}-expression`}
                            maskUnits="userSpaceOnUse"
                            x="0"
                            y="0"
                            width="200"
                            height="200"
                        >
                            {eyes && lensHoles[species][equipped.eyes ?? ""] && (
                                <g fill="white" filter={`url(#${maskId}-expression-edge)`}>
                                    {lensHoles[species][equipped.eyes ?? ""].map(([cx, cy, rx, ry]) => (
                                        <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} />
                                    ))}
                                </g>
                            )}
                            {eyes ? (
                                <path
                                    d={outline(
                                        [80, 120],
                                        eyes.mask ?? [],
                                        mouthBaseByMood[`${species}-${mood}`] ?? mouthBase[species],
                                    )}
                                    fill="white"
                                    filter={`url(#${maskId}-expression-edge)`}
                                />
                            ) : (
                                <path
                                    d={outline(
                                        expressionSpan[species],
                                        upper.mask ?? [],
                                        expressionBaseByMood[`${species}-${mood}`] ?? expressionBase[species],
                                        upper.sides,
                                    )}
                                    fill="white"
                                    filter={`url(#${maskId}-expression-feather)`}
                                />
                            )}
                        </mask>
                    </defs>
                    <image
                        href={assets.characters[species][mood]}
                        x={100 + faceX - noseX * 0.86 * faceScale}
                        y={96.67 + faceY - noseY * 0.86 * faceScale}
                        width={faceSize}
                        height={faceSize}
                        mask={`url(#${maskId}-expression)`}
                        data-expression={mood}
                    />
                </>
            )}
        </g>
    );
}

function alignTo(target: WornRender, source: WornRender) {
    const [targetScale, targetX, targetY] = target.face;
    const [sourceScale, sourceX, sourceY] = source.face;
    const ratio = targetScale / sourceScale;
    const x = 100 + targetX - (100 + sourceX) * ratio;
    const y = 96.67 + targetY - (96.67 + sourceY) * ratio;
    return `translate(${x} ${y}) scale(${ratio})`;
}

function alignBody(target: WornRender, source: WornRender, targetChin: number, sourceChin: number) {
    const scaleX = target.face[0] / source.face[0];
    const x = 100 + target.face[1] - (100 + source.face[1]) * scaleX;
    const scaleY = (190 - targetChin) / (190 - sourceChin);
    return `translate(${x} ${190 * (1 - scaleY)}) scale(${scaleX} ${scaleY})`;
}

function hatRegion(head: WornRender, offset: number) {
    const brim = head.mask ?? [];
    const first = brim[0] + offset;
    const last = brim[brim.length - 1] + offset;
    const edge = brim.map(
        (_, index) => `${132 - (64 * index) / (brim.length - 1)} ${brim[brim.length - 1 - index] + offset}`,
    );
    if (head.band) {
        const [left, right, bottom] = head.band;
        return `M-20 -20H220V${bottom + offset}H${right}V${last}L${edge.join("L")}L${left} ${first}V${bottom + offset}H-20Z`;
    }
    const leftSide = head.sides?.[0] == null ? first : head.sides[0] + offset;
    const rightSide = head.sides?.[1] == null ? last : head.sides[1] + offset;
    return `M-20 -20H220V${rightSide}L${edge.join("L")}L-20 ${leftSide}Z`;
}

function outline([left, right]: [number, number], tops: number[], base: string, sides?: (number | null)[]) {
    const edge = tops.map((y, index) => `${left + ((right - left) * index) / (tops.length - 1)} ${y}`).join("L");
    const rightSide = sides?.[1] == null ? "" : `L${right + 4} ${sides[1]}`;
    const leftSide = sides?.[0] == null ? "" : `L${left - 4} ${sides[0]}`;
    return `M${edge}${rightSide}${base.replace(/Z$/, `${leftSide}Z`)}`;
}

export function hasWardrobe(species: PetSpecies, equipped: Partial<PetEquipped>) {
    return (["head", "eyes", "neck"] as const).some((slot) => {
        const id = equipped[slot];
        return id && wardrobe[species][id]?.slot === slot;
    });
}
