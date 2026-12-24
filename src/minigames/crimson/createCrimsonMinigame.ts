import type { MinigamePortrait } from "../types";
import type { CrimsonOutcome } from "./crimsonAssets";

type Phase = "stopped" | "opening" | "ready" | "rolling" | "result" | "reaction" | "over" | "closing";

export interface CrimsonMinigameView {
    phase: Phase;
    nodeAge: number;
    resultAge: number;
    playerHp: number;
    cardHp: number;
    cardFace: number;
    playerFace: number;
    outcome: CrimsonOutcome;
    nodeVisible: boolean;
    backVisible: boolean;
    rewardsVisible: boolean;
    canStart: boolean;
}

type Options = Pick<MinigamePortrait, "playAction" | "isIdle" | "resetByIndex" | "closeSpineUI">;

const UNDRESS_STAGES = 17;
const FINAL_UNDRESS = 18;
const GLOAT = 14;

export function createCrimsonMinigame(options: Options) {
    let phase: Phase = "stopped";
    let wait = Infinity;
    let nodeAge = 0;
    let resultAge = 0;
    let playerHp = 3;
    let cardHp = 3;
    let cardFace = 1;
    let playerFace = 1;
    let outcome: CrimsonOutcome = "draw";
    let nodeVisible = false;
    let backVisible = false;
    let rewardsVisible = false;

    function enter(next: Phase, seconds = Infinity) {
        phase = next;
        wait = seconds;
    }

    function showPanel() {
        nodeVisible = true;
        nodeAge = 0;
    }

    function ready() {
        rewardsVisible = false;
        backVisible = true;

        showPanel();
        enter("ready");
    }

    function finish() {
        rewardsVisible = false;
        backVisible = false;

        if (cardHp > 0)
            options.resetByIndex([UNDRESS_STAGES]);

        enter("over");
    }

    function react() {
        rewardsVisible = false;

        if (outcome === "win")
        {
            cardHp--;

            if (cardHp >= 1)
            {
                options.playAction(cardHp === 2 ? 15 : 16);
                options.playAction(UNDRESS_STAGES);
                enter("reaction", 5.1);
            }
            else
            {
                options.playAction(FINAL_UNDRESS);
                enter("reaction", 13);
            }
        }
        else if (outcome === "lose")
        {
            playerHp--;

            options.playAction(GLOAT);
            enter("reaction", 4);
        }
        else
        {
            ready();
        }
    }

    return {
        start() {
            playerHp = cardHp = 3;
            cardFace = playerFace = 1;
            outcome = "draw";
            nodeVisible = backVisible = rewardsVisible = false;
            nodeAge = resultAge = 0;

            enter("opening", 0.5);
        },
        stop() {
            nodeVisible = backVisible = rewardsVisible = false;
            enter("stopped");
        },
        roll(): boolean {
            if (phase !== "ready")
                return false;

            playerFace = Math.floor(Math.random() * 3) + 1;

            const roll = Math.floor(Math.random() * 10) + 1;
            outcome = roll <= 6 ? "win" : roll <= 9 ? "lose" : "draw";
            cardFace = outcome === "win"
                ? playerFace % 3 + 1
                : outcome === "lose" ? (playerFace + 1) % 3 + 1 : playerFace;

            backVisible = false;

            showPanel();
            enter("rolling", 2);

            return true;
        },
        exit() {
            if (phase !== "ready")
                return;

            playerHp = 0;
            finish();
        },
        advance(seconds: number) {
            if (phase === "stopped" || phase === "closing" || !Number.isFinite(seconds) || seconds < 0)
                return;

            nodeAge += seconds;
            resultAge += seconds;

            if (phase === "over")
            {
                if (options.isIdle())
                {
                    enter("closing");
                    options.closeSpineUI();
                }

                return;
            }

            wait -= seconds;
            if (wait > 0)
                return;

            if (phase === "opening")
            {
                ready();
            }
            else if (phase === "rolling")
            {
                nodeVisible = false;
                rewardsVisible = true;
                resultAge = 0;

                enter("result", 2);
            }
            else if (phase === "result")
            {
                react();
            }
            else if (phase === "reaction")
            {
                if (cardHp <= 0 || playerHp <= 0)
                    finish();
                else
                    ready();
            }
        },
        snapshot(): CrimsonMinigameView {
            return {
                phase,
                nodeAge,
                resultAge,
                playerHp,
                cardHp,
                cardFace,
                playerFace,
                outcome,
                nodeVisible,
                backVisible,
                rewardsVisible,
                canStart: phase === "ready"
            };
        },
        isRunning(): boolean {
            return phase !== "stopped" && phase !== "closing";
        }
    };
}
