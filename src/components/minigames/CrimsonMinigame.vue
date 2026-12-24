<script setup lang="ts">
import type { CrimsonImages, CrimsonUi } from "@/minigames/crimson/crimsonAssets";
import type { MinigamePortrait, MinigameAudio } from "@/minigames/types";

import { createCrimsonMinigame } from "@/minigames/crimson/createCrimsonMinigame";
import { createCrimsonUiPainter } from "@/minigames/crimson/drawCrimsonUi";
import { onMounted, onUnmounted, shallowRef, watch } from "vue";

const props = defineProps<{
    active: boolean;
    ui: CrimsonUi;
    images: CrimsonImages;
    audio: MinigameAudio;
    playAction: MinigamePortrait["playAction"];
    isIdle: MinigamePortrait["isIdle"];
    resetByIndex: MinigamePortrait["resetByIndex"];
    closeSpineUI: MinigamePortrait["closeSpineUI"];
}>();

const canvas = shallowRef<HTMLCanvasElement>();
const controller = createCrimsonMinigame({
    playAction: (index, complete) => props.playAction(index, complete),
    isIdle: () => props.isIdle(),
    resetByIndex: (indexes) => props.resetByIndex(indexes),
    closeSpineUI: () => props.closeSpineUI()
});

const view = shallowRef(controller.snapshot());

let painter: ReturnType<typeof createCrimsonUiPainter> | undefined;
let observer: ResizeObserver | undefined;
let frame = 0;
let lastFrame = 0;

watch(() => props.active, (active) => {
    if (active)
        start();
    else
        stop();
}, { flush: "sync" });

function syncView() {
    view.value = controller.snapshot();
    painter?.draw(view.value);
}

function stop() {
    cancelAnimationFrame(frame);
    frame = 0;

    controller.stop();
    syncView();
}

function update(now: number) {
    frame = 0;

    if (!props.active)
        return;

    controller.advance((now - lastFrame) / 1000);

    lastFrame = now;
    syncView();

    if (controller.isRunning())
        frame = requestAnimationFrame(update);
}

function start() {
    stop();
    controller.start();
    syncView();

    lastFrame = performance.now();
    frame = requestAnimationFrame(update);
}

function roll() {
    controller.roll();
    syncView();
}

function exit() {
    props.audio.playButton("btnBack");
    controller.exit();
    syncView();
}

onMounted(() => {
    painter = createCrimsonUiPainter(canvas.value!, props.ui, props.images);
    observer = new ResizeObserver(() => painter?.draw(view.value));
    observer.observe(canvas.value!);

    if (props.active)
        start();
});

onUnmounted(() => {
    observer?.disconnect();
    stop();

    painter?.destroy();
    painter = undefined;
});
</script>

<template>
    <div
        v-show="active"
        class="absolute inset-0 z-10 touch-none select-none"
        @wheel.stop.prevent
        @click.stop.prevent
    >
        <canvas
            ref="canvas"
            class="absolute inset-0 h-full w-full"
            aria-hidden="true"
        />

        <svg
            class="absolute inset-0 h-full w-full"
            viewBox="-960 -540 1920 1080"
            preserveAspectRatio="xMidYMid meet"
            aria-label="Crimson Eyes dice game"
        >
            <rect
                x="-960" y="-540"
                width="1920" height="1080"
                fill="transparent"
            />

            <g
                v-if="view.canStart"
                role="button"
                tabindex="0"
                aria-label="Start game"
                class="cursor-pointer"
                @click.stop="roll"
                @keydown.enter.stop.prevent="roll"
                @keydown.space.stop.prevent="roll"
            >
                <rect
                    x="-280" y="293"
                    width="560" height="132"
                    fill="transparent"
                />
            </g>

            <g
                v-if="view.backVisible"
                role="button"
                tabindex="0"
                aria-label="Exit minigame"
                class="cursor-pointer"
                @click.stop="exit"
                @keydown.enter.stop.prevent="exit"
                @keydown.space.stop.prevent="exit"
            >
                <rect
                    x="-913.7" y="-518.4"
                    width="216" height="100"
                    fill="transparent"
                />
            </g>
        </svg>
    </div>
</template>
