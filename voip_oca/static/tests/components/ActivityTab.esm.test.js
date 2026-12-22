/*
    Copyright 2025 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {click, start, startServer} from "@mail/../tests/mail_test_helpers";
import {expect, test} from "@odoo/hoot";
import {animationFrame} from "@odoo/hoot-dom";
import {defineVoipModels} from "../voip_test_helpers.esm";
import {onRpc, patchWithCleanup} from "@web/../tests/web_test_helpers";
import {session} from "@web/session";

// As we use mail as a dependancy, we need to declare models.
defineVoipModels();

test("Check Activity Tab", async () => {
    const pyEnv = await startServer();
    const partnerId = pyEnv["res.partner"].create({
        name: "Test Partner",
        display_name: "Test Partner",
        phone: "123456789",
    });
    const activityTypeId = pyEnv["mail.activity.type"].create({
        name: "Call",
        category: "phonecall",
    });
    pyEnv["mail.activity"].create({
        res_id: partnerId,
        res_model: "res.partner",
        user_id: pyEnv.user.id,
        main_partner_id: partnerId,
        main_partner: "Test Partner",
        activity_category: "phonecall",
        activity_type_id: activityTypeId.id,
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
    click(".o_voip_softphone li a[name='activity_list']");
    await animationFrame();
    expect(".o_voip_softphone .o_voip_activity_item").toHaveCount(1);
    click(".o_voip_softphone .o_voip_activity_item", {text: "Test Partner"});
    await animationFrame();
    expect(".o_voip_softphone .o_voip_partner_header").toHaveCount(1);
    expect(".o_voip_softphone .o_voip_partner_actions").toHaveCount(1);
    expect(".o_voip_softphone .o_voip_partner_activity").toHaveCount(1);
});

test("Activity of a document without contact", async () => {
    const pyEnv = await startServer();
    const documentId = pyEnv["res.partner"].create({
        name: "Document without contact",
        display_name: "Document without contact",
    });
    const activityTypeId = pyEnv["mail.activity.type"].create({
        name: "Call",
        category: "phonecall",
    });
    pyEnv["mail.activity"].create({
        res_id: documentId,
        res_model: "res.partner",
        res_name: "Document without contact",
        user_id: pyEnv.user.id,
        activity_category: "phonecall",
        activity_type_id: activityTypeId.id,
    });
    patchWithCleanup(session, {
        ...session,
        voip: {pbx_id: 1},
    });
    await start();
    click(".o_menu_systray .o_nav_entry[title='Softphone']");
    await animationFrame();
    click(".o_voip_softphone li a[name='activity_list']");
    await animationFrame();
    expect(".o_voip_softphone .o_voip_activity_item").toHaveCount(1);
    // Only the name of the document, not "false" as the contact
    expect(".o_voip_softphone .o_voip_activity_item").toHaveText(
        "Document without contact"
    );
});

test("Call the document of an activity without contact", async () => {
    const pyEnv = await startServer();
    const documentId = pyEnv["res.partner"].create({
        name: "Document without contact",
        display_name: "Document without contact",
    });
    const activityTypeId = pyEnv["mail.activity.type"].create({
        name: "Call",
        category: "phonecall",
    });
    pyEnv["mail.activity"].create({
        res_id: documentId,
        res_model: "res.partner",
        res_name: "Document without contact",
        main_phone: "8095550143",
        user_id: pyEnv.user.id,
        activity_category: "phonecall",
        activity_type_id: activityTypeId.id,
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
    // The document has no contact
    onRpc("res.partner", "format_partner", () => ({id: false, phone: false}));
    onRpc("voip.call", "create_call", ({args}) => {
        expect.step(`call ${args[0].phone_number}`);
        return {
            id: 1,
            typeCall: "outgoing",
            state: "calling",
            phoneNumber: args[0].phone_number,
            partner: false,
        };
    });
    await start();
    click(".o_menu_systray .o_nav_entry[title='Softphone']");
    await animationFrame();
    click(".o_voip_softphone li a[name='activity_list']");
    await animationFrame();
    click(".o_voip_softphone .o_voip_activity_item");
    await animationFrame();
    // The document and its own phone stand in for the missing contact
    expect(".o_voip_softphone .o_voip_partner_header").toHaveText(
        /Document without contact\s+8095550143/
    );
    click(".o_voip_softphone .o_voip_softphone_footer button[title='Call']");
    await expect.waitForSteps(["call 8095550143"]);
});
