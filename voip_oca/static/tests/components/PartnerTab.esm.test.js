/*
    Copyright 2025 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {click, start, startServer} from "@mail/../tests/mail_test_helpers";
import {expect, test} from "@odoo/hoot";
import {onRpc, patchWithCleanup} from "@web/../tests/web_test_helpers";
import {animationFrame} from "@odoo/hoot-dom";
import {defineVoipModels} from "../voip_test_helpers.esm";
import {session} from "@web/session";

// As we use mail as a dependancy, we need to declare models.
defineVoipModels();

test("Check Partner Tab", async () => {
    const pyEnv = await startServer();
    pyEnv["res.partner"].create({
        name: "Test Partner",
        display_name: "Test Partner",
        phone: "123456789",
    });
    pyEnv["res.partner"].create({
        name: "Test Partner 2",
        display_name: "Test Partner",
        phone: "123456789",
    });
    patchWithCleanup(session, {
        ...session,
        voip: {pbx_id: 1},
    });
    await start();
    expect(".o_menu_systray .o_nav_entry[title='Softphone']").toHaveCount(1);
    click(".o_menu_systray .o_nav_entry[title='Softphone']");
    await animationFrame();
    expect(".o_voip_softphone").toHaveCount(1);
    click(".o_voip_softphone li a[name='partner_list']");
    await animationFrame();
    expect(".o_voip_softphone .o_voip_partner_item").toHaveCount(2);
    click(".o_voip_softphone .o_voip_partner_item", {text: "Test Partner"});
    await animationFrame();
    expect(".o_voip_softphone .o_voip_partner_header").toHaveCount(1);
    expect(".o_voip_softphone .o_voip_partner_actions").toHaveCount(1);
    expect(".o_voip_softphone .o_voip_partner_activity").toHaveCount(0);
});

test("Call the selected partner from the softphone call button", async () => {
    const pyEnv = await startServer();
    const partnerId = pyEnv["res.partner"].create({
        name: "Test Partner",
        phone: "123456789",
    });
    patchWithCleanup(session, {
        ...session,
        voip: {pbx_id: 1, tones: {}},
    });
    patchWithCleanup(window.HTMLMediaElement.prototype, {
        play() {
            return Promise.resolve();
        },
        pause() {
            // Nothing to stop: play is mocked
        },
    });
    onRpc("voip.call", "create_call", ({args}) => {
        expect.step(`${args[0].phone_number} ${args[0].partner_id}`);
    });
    await start();
    click(".o_menu_systray .o_nav_entry[title='Softphone']");
    await animationFrame();
    click(".o_voip_softphone li a[name='partner_list']");
    await animationFrame();
    click(".o_voip_softphone .o_voip_partner_item", {text: "Test Partner"});
    await animationFrame();
    expect(".o_voip_softphone .o_voip_partner_header").toHaveCount(1);
    click(".o_voip_softphone .o_voip_softphone_footer button[title='Call']");
    await expect.waitForSteps([`123456789 ${partnerId}`]);
});
