/*
    Copyright 2026 Jenrax
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {expect, test} from "@odoo/hoot";
import {getService, patchWithCleanup} from "@web/../tests/web_test_helpers";
import {advanceTime} from "@odoo/hoot-mock";
import {defineVoipModels} from "../voip_test_helpers.esm";
import {session} from "@web/session";
import {start} from "@mail/../tests/mail_test_helpers";

// As we use mail as a dependancy, we need to declare models.
defineVoipModels();

test("Register again when a REGISTER was still pending on reconnection", async () => {
    class RequestPendingError extends Error {}
    // The SIP.js library is only loaded when the agent connects to a real PBX
    patchWithCleanup(window, {SIP: {RequestPendingError}});
    patchWithCleanup(session, {
        ...session,
        voip: {pbx_id: 1},
    });
    await start();
    const voipAgent = getService("voip_agent_oca");
    let registerPending = true;
    voipAgent.agent = {
        reconnect() {
            expect.step("reconnect");
            return Promise.resolve();
        },
    };
    voipAgent.registerer = {
        register() {
            if (registerPending) {
                expect.step("register refused");
                return Promise.reject(new RequestPendingError());
            }
            expect.step("register");
            return Promise.resolve();
        },
    };
    await voipAgent.reconnectAgent();
    expect.verifySteps(["reconnect", "register refused"]);
    expect(voipAgent.voip.status).not.toBe("connected");
    // The pending REGISTER was answered or timed out
    registerPending = false;
    await advanceTime(4000);
    expect.verifySteps(["reconnect", "register"]);
    expect(voipAgent.voip.status).toBe("connected");
});
