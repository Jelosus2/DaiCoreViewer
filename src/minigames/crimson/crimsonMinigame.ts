import type { MinigameDefinition } from "../types";

import CrimsonMinigame from "@/components/minigames/CrimsonMinigame.vue";

import { loadCrimsonAssets } from "./crimsonAssets";

export const crimsonMinigame: MinigameDefinition = {
    modelId: 7803003,
    l2dName: "78030_skin_CrimsonEyes03a_spine",
    async create(context) {
        const { ui, images } = await loadCrimsonAssets();

        if (context.signal.aborted)
        {
            images.clear();
            return;
        }

        return {
            overlay: {
                component: CrimsonMinigame,
                props: {
                    ui,
                    images,
                    audio: context.audio,
                    playAction: context.playAction,
                    isIdle: context.isIdle,
                    resetByIndex: context.resetByIndex,
                    closeSpineUI: context.closeSpineUI
                }
            },
            destroy() {
                images.clear();
            }
        };
    }
};
