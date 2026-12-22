# Copyright 2025 Dixmit
# License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).

from odoo import api, fields, models

from odoo.addons.mail.tools.discuss import Store


class VoipOcaActivity(models.Model):
    _inherit = "mail.activity"

    main_partner_id = fields.Many2one(
        "res.partner", string="Main Contact", compute="_compute_main_partner_id"
    )
    main_partner = fields.Char(compute="_compute_main_partner_id")
    main_phone = fields.Char(compute="_compute_main_partner_id")

    @api.depends("res_id")
    def _compute_main_partner_id(self):
        for activity in self:
            record = self.env[activity.res_model].browse(activity.res_id)
            partner = record.activity_main_partner_id
            activity.main_partner_id = partner
            activity.main_partner = partner.name
            # The contact comes first; the phone of the document fills the gap
            activity.main_phone = partner.phone or record.get_activity_main_phone()

    @api.model
    def get_call_activities(self, _search, offset, limit):
        activity_type_id = self.env["mail.activity.type"].search(
            [("category", "=", "phonecall")]
        )
        domain = [
            ("user_id", "=", self.env.uid),
            ("activity_type_id", "in", activity_type_id.ids),
            ("date_deadline", "<=", fields.Datetime.now()),
        ]
        if _search:
            search_fields = ["res_name", "summary", "date_deadline"]
            search_domain = fields.Domain.OR(
                [[(field, "ilike", _search)] for field in search_fields]
            )
            domain = fields.Domain.AND([domain, search_domain])
        all_activities = self.search(domain, offset=offset, limit=limit)
        # Filter activities to avoid accessing records that the user cannot read
        # due to multi-company restrictions or other access rules in the res_model.
        allowed_activity_ids = []
        for activity in all_activities:
            res_record = self.env[activity.res_model].browse(activity.res_id)
            if res_record._filtered_access("read"):
                allowed_activity_ids.append(activity.id)
        return self.browse(allowed_activity_ids).activity_format()

    def _to_store_defaults(self, target):
        return super()._to_store_defaults(target) + [
            Store.One("main_partner_id", []),
            "main_partner",
            "main_phone",
            "res_name",
        ]
