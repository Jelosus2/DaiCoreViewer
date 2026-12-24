import type { CrimsonFrames, CrimsonImage, CrimsonImages, CrimsonUi } from "./crimsonAssets";
import type { CrimsonMinigameView } from "./createCrimsonMinigame";

import { createMelodyLossEffects } from "../melody/drawMelodyUi";

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function createCrimsonUiPainter(canvas: HTMLCanvasElement, ui: CrimsonUi, images: CrimsonImages) {
    const context = canvas.getContext("2d")!;
    if (!context)
        throw new Error("Crimson Eyes UI requires Canvas 2D");

    const lossEffects = createMelodyLossEffects(ui, images);
    const tinted = new Map<string, HTMLCanvasElement>();
    let previousLossAge = -1;

    function source(name: string, tint?: [number, number, number]): CanvasImageSource {
        const image = images.get(name);
        if (!image)
            throw new Error(`Crimson Eyes image ${name} was not prepared`);

        if (!tint)
            return image;

        const key = `${name}|${tint.join(",")}`;
        let copy = tinted.get(key);

        if (!copy)
        {
            copy = document.createElement("canvas");
            copy.width = image.naturalWidth;
            copy.height = image.naturalHeight;

            const paint = copy.getContext("2d")!;
            paint.drawImage(image, 0, 0);
            paint.globalCompositeOperation = "multiply";
            paint.fillStyle = `rgb(${tint.map((value) => Math.round(value * 255)).join(", ")})`;
            paint.fillRect(0, 0, copy.width, copy.height);
            paint.globalCompositeOperation = "destination-in";
            paint.drawImage(image, 0, 0);

            tinted.set(key, copy);
        }

        return copy;
    }

    function sprite(name: string, x: number, y: number, width: number, height: number, opacity = 1) {
        context.save();
        context.globalAlpha *= clamp(opacity);
        context.drawImage(source(name), x, y, width, height);
        context.restore();
    }

    function item(image: CrimsonImage, name = image.sprite) {
        context.save();

        const [a, b, c, d, e, f] = image.matrix;
        context.transform(a, b, c, d, e, f);
        context.globalAlpha *= clamp(image.opacity);

        if (image.additive)
            context.globalCompositeOperation = "screen";

        context.drawImage(source(name, image.tint), image.x, image.y, image.width, image.height);
        context.restore();
    }

    function frameAt(frames: CrimsonFrames, seconds: number): CrimsonImage[] {
        return frames[Math.min(Math.floor(seconds * ui.fps), frames.length - 1)] ?? [];
    }

    return {
        draw(view: CrimsonMinigameView) {
            const width = canvas.clientWidth;
            const height = canvas.clientHeight;
            const ratio = Math.min(2, window.devicePixelRatio || 1);
            const pixelWidth = Math.max(1, Math.round(width * ratio));
            const pixelHeight = Math.max(1, Math.round(height * ratio));

            if (canvas.width !== pixelWidth || canvas.height !== pixelHeight)
            {
                canvas.width = pixelWidth;
                canvas.height = pixelHeight;
            }

            context.setTransform(1, 0, 0, 1, 0, 0);
            context.clearRect(0, 0, canvas.width, canvas.height);

            const losing = view.rewardsVisible && view.outcome === "lose";
            if (!losing)
                previousLossAge = -1;

            if (width <= 0 || height <= 0 || view.phase === "stopped")
            {
                lossEffects.clear();
                return;
            }

            const scale = Math.min(width / 1920, height / 1080);
            context.setTransform(ratio * scale, 0, 0, ratio * scale, pixelWidth / 2, pixelHeight / 2);

            const left = -width / scale / 2;
            const top = -height / scale / 2;
            const fullWidth = width / scale;
            const fullHeight = height / scale;

            if (view.nodeVisible)
            {
                for (let index = 1; index <= view.cardHp; index++)
                    sprite("img_04_01", 807.9 - (view.cardHp - index) * 88.67, -504, 100, 84);

                for (let index = 1; index <= view.playerHp; index++)
                    sprite("img_04_02", 807.9 - (view.playerHp - index) * 88.67, -408.7, 100, 84);

                for (const side of ["L", "R"] as const)
                {
                    const face = side === "L" ? `dice_P1_${view.cardFace}` : `dice_W1_${view.playerFace}`;

                    for (const image of frameAt(ui.dice[side], view.nodeAge))
                        item(image, image.id.endsWith("/dice_End") ? face : image.sprite);
                }

                for (const image of frameAt(ui.button, view.nodeAge))
                    item(image);

                context.save();
                context.fillStyle = "white";
                context.textAlign = "center";
                context.textBaseline = "middle";
                context.font = "52px system-ui";
                context.fillText("Start Game", 0, 359);
                context.restore();
            }

            if (view.backVisible)
                sprite("img_exit", -913.7, -508.4, 216, 80);

            if (view.rewardsVisible)
            {
                for (const image of ui.rewards)
                    sprite(image.sprite, left, top, fullWidth, fullHeight, image.opacity);

                const lossFrame = ui.loss[Math.min(ui.loss.length - 1, Math.floor(view.resultAge * ui.fps))];

                if (losing)
                {
                    if (previousLossAge < 0 || view.resultAge < previousLossAge)
                        lossEffects.reset();

                    previousLossAge = view.resultAge;

                    lossEffects.drawBackdrop(context, left, top, fullWidth, fullHeight, lossFrame.backgroundAlpha);
                    lossEffects.drawParticles(context, view.resultAge, false);
                }

                for (const image of frameAt(ui.results[view.outcome], view.resultAge))
                    item(image);

                if (losing)
                    lossEffects.drawParticles(context, view.resultAge, true, lossFrame.textAlpha);
            }
        },
        destroy() {
            tinted.clear();
            lossEffects.destroy();
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.clearRect(0, 0, canvas.width, canvas.height);
        }
    };
}
