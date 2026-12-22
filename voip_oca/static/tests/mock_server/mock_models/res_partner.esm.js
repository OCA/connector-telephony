/*
    Copyright 2025 Dixmit
    License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).
*/
import {mailModels} from "@mail/../tests/mail_test_helpers";

export class ResPartner extends mailModels.ResPartner {
    format_partner(ids) {
        // Called over RPC the ids come as argument, otherwise on a recordset
        const [partner] = ids ? this.browse(ids) : this;
        return {
            id: partner.id,
            type: "partner",
            display_name: partner.display_name,
            email: partner.email,
            phone: partner.phone,
            name: partner.name,
        };
    }
    voip_get_contacts() {
        var result = [];
        for (const contact of this.search([["phone", "!=", false]])) {
            result.push(this.browse(contact).format_partner());
        }
        return {"res.partner": result};
    }
}
