import type { MelodyUi } from "../melody/melodyAssets";

import { loadSpineUiIndex } from "../uiAssets";

export interface CrimsonImage {
    id: string;
    sprite: string;
    tint?: [number, number, number];
    additive?: boolean;
    matrix: [number, number, number, number, number, number];
    x: number;
    y: number;
    width: number;
    height: number;
    opacity: number;
}

export type CrimsonFrames = CrimsonImage[][];
export type CrimsonImages = Map<string, HTMLImageElement>;
export type CrimsonOutcome = "win" | "lose" | "draw";

export interface CrimsonUi {
    schemaVersion: number;
    fps: number;
    dice: Record<"L" | "R", CrimsonFrames>;
    button: CrimsonFrames;
    rewards: CrimsonImage[];
    results: Record<CrimsonOutcome, CrimsonFrames>;
    loss: MelodyUi["loss"];
}

const BUNDLE = "prefabs_uis_spine_78030_skin_crimsoneyes03b_spine";

export async function loadCrimsonAssets(): Promise<{ ui: CrimsonUi; images: CrimsonImages; }> {
    const index = await loadSpineUiIndex();
    const bundle = index.bundles[BUNDLE];
    const sprites = bundle?.sprites;

    if (!sprites)
        throw new Error("Crimson Eyes UI sprites are missing from the asset index");

    const response = await fetch(`${import.meta.env.BASE_URL}assets/spine/ui/crimson-ui.json`);
    if (!response.ok)
        throw new Error(`Crimson Eyes UI metadata request failed: ${response.status}`);

    const ui = (await response.json()) as CrimsonUi;
    if (ui.schemaVersion !== 2 || !ui.loss?.length || !ui.dice?.L?.length || !ui.dice?.R?.length || !ui.button?.length || !ui.results)
        throw new Error("Unsupported Crimson Eyes UI metadata");

    const required = new Set(["img_exit", "img_04_01", "img_04_02"]);

    for (const who of ["P", "W"])
    {
        for (const face of [1, 2, 3])
            required.add(`dice_${who}1_${face}`);
    }

    const frames = [ui.dice.L, ui.dice.R, ui.button, [ui.rewards], ...Object.values(ui.results)];

    for (const group of frames)
    {
        for (const frame of group)
        {
            for (const image of frame)
            {
                required.add(image.sprite);
            }
        }
    }

    for (const name of required)
    {
        if (!sprites[name])
            throw new Error(`Crimson Eyes UI sprite ${name} is missing`);
    }

    const urls: Record<string, string> = {};
    for (const name of required)
        urls[name] = sprites[name];

    urls.lossNoise = bundle.textures["58e74af6878211bbd235dd13b029ebc0"];
    urls.lossMask = bundle.textures.jianbian;
    urls.lossLines = bundle.textures.img_06_04;
    urls.lossDrop = bundle.textures.img_06_05;
    urls.lossDistortion = bundle.textures["2Op_Cell_01"];
    urls.lineDistortion = bundle.textures.Mask_98;

    const images: CrimsonImages = new Map();
    const decoded = await Promise.allSettled(Object.entries(urls).map(async ([name, url]) => {
        if (!url)
            throw new Error(`Crimson Eyes UI image ${name} is missing`);

        const image = new Image();
        image.src = url;

        await image.decode();

        images.set(name, image);
    }));

    const failed = decoded.find((result) => result.status === "rejected");

    if (failed?.status === "rejected")
    {
        images.clear();
        throw failed.reason;
    }

    return { ui, images };
}
