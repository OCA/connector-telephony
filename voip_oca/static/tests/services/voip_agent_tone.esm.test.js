/*
    Copyright 2026 Jenrax
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {animationFrame, click} from "@odoo/hoot-dom";
import {expect, test} from "@odoo/hoot";
import {getService, patchWithCleanup} from "@web/../tests/web_test_helpers";
import {defineVoipModels} from "../voip_test_helpers.esm";
import {session} from "@web/session";
import {start} from "@mail/../tests/mail_test_helpers";

defineVoipModels();

test("Tone blocked by the browser plays once the user interacts with the page", async () => {
    patchWithCleanup(session, {
        ...session,
        voip: {pbx_id: 1, tones: {calltone: "/calltone.mp3"}},
    });
    await start();
    const voipAgent = getService("voip_agent_oca");
    let userInteracted = false;
    voipAgent.toneAudio = {
        play() {
            if (!userInteracted) {
                expect.step("play blocked");
                const error = new Error("The request is not allowed by the user agent");
                error.name = "NotAllowedError";
                return Promise.reject(error);
            }
            expect.step("play");
            return Promise.resolve();
        },
        pause() {
            expect.step("pause");
        },
    };
    // An incoming call rings on a page the user has not touched yet
    voipAgent.playTone("calltone");
    await animationFrame();
    expect.verifySteps(["play blocked"]);
    userInteracted = true;
    await click(document.body);
    await animationFrame();
    expect.verifySteps(["play"]);
    // The tone is not started again by the next interactions
    await click(document.body);
    await animationFrame();
    expect.verifySteps([]);
    // A call that ended before the user interacted does not ring afterwards
    userInteracted = false;
    voipAgent.playTone("calltone");
    await animationFrame();
    voipAgent.stopTone();
    userInteracted = true;
    await click(document.body);
    await animationFrame();
    expect.verifySteps(["play blocked", "pause"]);
});

test("Tone is made ready at the first interaction with the page", async () => {
    patchWithCleanup(session, {
        ...session,
        voip: {pbx_id: 1, tones: {calltone: "/calltone.mp3"}},
    });
    await start();
    const voipAgent = getService("voip_agent_oca");
    voipAgent.toneAudio = {
        paused: true,
        muted: false,
        play() {
            expect.step(this.muted ? "play muted" : "play");
            this.paused = false;
            return Promise.resolve();
        },
        pause() {
            expect.step("pause");
            this.paused = true;
        },
    };
    await click(document.body);
    await animationFrame();
    expect.verifySteps(["play muted", "pause"]);
    expect(voipAgent.toneAudio.muted).toBe(false);
    expect(voipAgent.toneAudio.src).toBe("/calltone.mp3");
    // Only the first interaction does it
    await click(document.body);
    await animationFrame();
    expect.verifySteps([]);
    // A call that comes afterwards rings with sound
    voipAgent.playTone("calltone");
    await animationFrame();
    expect.verifySteps(["play"]);
});

test("A call that rings while the tone is made ready keeps ringing", async () => {
    patchWithCleanup(session, {
        ...session,
        voip: {pbx_id: 1, tones: {calltone: "/calltone.mp3"}},
    });
    await start();
    const voipAgent = getService("voip_agent_oca");
    let endPreparation = null;
    voipAgent.toneAudio = {
        paused: true,
        muted: false,
        play() {
            expect.step(this.muted ? "play muted" : "play");
            this.paused = false;
            if (this.muted) {
                return new Promise((resolve) => {
                    endPreparation = resolve;
                });
            }
            return Promise.resolve();
        },
        pause() {
            expect.step("pause");
            this.paused = true;
        },
    };
    await click(document.body);
    await animationFrame();
    voipAgent.playTone("calltone");
    endPreparation();
    await animationFrame();
    expect.verifySteps(["play muted", "play"]);
    expect(voipAgent.toneAudio.muted).toBe(false);
    expect(voipAgent.toneAudio.paused).toBe(false);
});
