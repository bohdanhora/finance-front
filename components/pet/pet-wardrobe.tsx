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
const chin: Record<PetSpecies, number> = { bulldog: 124.7, monkey: 119.1, sphynx: 110.3 };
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
    const upper = head || eyes || neck;
    if (!upper) return null;
    const seam = chin[species] - 1;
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
                </mask>
                <filter id={`${maskId}-feather`}>
                    <feGaussianBlur stdDeviation="0.65" />
                </filter>
                {head && eyes && (
                    <mask id={`${maskId}-face`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
                        <path d={glassesBand(head, eyes)} fill="white" filter={`url(#${maskId}-feather)`} />
                    </mask>
                )}
            </defs>
            {neck && upper !== neck ? (
                <>
                    {sprite(neck, undefined, equipped.neck)}
                    {sprite(upper, `${maskId}-top`, head ? equipped.head : equipped.eyes)}
                </>
            ) : (
                sprite(upper, undefined, head ? equipped.head : eyes ? equipped.eyes : equipped.neck)
            )}
            {head && eyes && (
                <g mask={`url(#${maskId}-face)`}>
                    <g transform={alignTo(head, eyes)}>{sprite(eyes, undefined, equipped.eyes)}</g>
                </g>
            )}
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
                                <g
                                    fill="white"
                                    filter={`url(#${maskId}-expression-edge)`}
                                    transform={head ? alignTo(head, eyes) : undefined}
                                >
                                    {lensHoles[species][equipped.eyes ?? ""].map(([cx, cy, rx, ry]) => (
                                        <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} />
                                    ))}
                                </g>
                            )}
                            {eyes ? (
                                <path
                                    d={outline(
                                        [80, 120],
                                        (eyes.mask ?? []).map((y) => alignY(upper, eyes, y)),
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

function alignY(target: WornRender, source: WornRender, y: number) {
    const [targetScale, , targetY] = target.fit ?? [1, 0, 0];
    const [sourceScale, , sourceY] = source.fit ?? [1, 0, 0];
    return 190 + targetY + ((y - 190 - sourceY) * targetScale) / sourceScale;
}

function alignTo(target: WornRender, source: WornRender) {
    const [targetScale, targetX, targetY] = target.fit ?? [1, 0, 0];
    const [sourceScale, sourceX, sourceY] = source.fit ?? [1, 0, 0];
    const ratio = targetScale / sourceScale;
    const x = 100 + targetX - (100 + sourceX) * ratio;
    const y = 190 + targetY - (190 + sourceY) * ratio;
    return `translate(${x} ${y}) scale(${ratio})`;
}

function glassesBand(head: WornRender, eyes: WornRender) {
    const brim = head.mask ?? [];
    const under = (eyes.mask ?? []).map((y) => alignY(head, eyes, y)).reverse();
    const [left, right] = head.band ?? [head.sides?.[0] == null ? 38 : 58, head.sides?.[1] == null ? 162 : 142];
    const top = brim.map((y, index) => `${68 + (64 * index) / (brim.length - 1)} ${y + 1.5}`);
    const bottom = under.map((y, index) => `${120 - (40 * index) / (under.length - 1)} ${y + 1}`);
    return `M${left} ${brim[0] + 4}L${top.join("L")}L${right} ${brim[brim.length - 1] + 4}L${right} 106L${bottom.join("L")}L${left} 106Z`;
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
