/*
    Copyright 2025 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).

    Route phone calls of the web client (phone fields, activities) to the
    softphone when a SIP agent is connected; otherwise keep the tel: link.
*/
import {phoneCallHandlerRegistry} from "@web/core/phone/phone_call";

phoneCallHandlerRegistry.add("voip_oca", {
    isApplicable(env) {
        return Boolean(env.services.voip_agent_oca?.agent);
    },
    async execute(env, params) {
        await env.services.voip_agent_oca.call({number: params.phoneNumber});
        return true;
    },
});
