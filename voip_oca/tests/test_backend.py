# Copyright 2025 Dixmit
# License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).

from unittest import skipIf

from odoo.tests.common import TransactionCase

try:
    import phonenumbers
except ImportError:  # pragma: no cover
    phonenumbers = None


class TestVoipOca(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.pbx = cls.env["voip.pbx"].create(
            {
                "name": "Test PBX",
                "mode": "prod",
                "domain": "odoo-community.com",
                "ws_server": "wss://odoo-community.com",
            }
        )
        cls.partner_01 = cls.env["res.partner"].create(
            {
                "name": "Test Partner 01",
                "phone": "1234567890",
            }
        )
        cls.partner_02 = cls.env["res.partner"].create(
            {
                "name": "Test Partner 01",
                "phone": "0987654321",
            }
        )
        cls.activity_type = cls.env["mail.activity.type"].create(
            {
                "name": "Call",
                "category": "phonecall",
            }
        )
        cls.activity_01 = cls.env["mail.activity"].create(
            {
                "summary": "Activity 01",
                "activity_type_id": cls.activity_type.id,
                "res_id": cls.partner_01.id,
                "res_model_id": cls.env.ref("base.model_res_partner").id,
                "date_deadline": "2020-01-01",
                "user_id": cls.env.uid,
            }
        )
        cls.activity_02 = cls.env["mail.activity"].create(
            {
                "summary": "Activity 02",
                "activity_type_id": cls.activity_type.id,
                "res_id": cls.partner_02.id,
                "res_model_id": cls.env.ref("base.model_res_partner").id,
                "date_deadline": "2020-01-01",
                "user_id": cls.env.uid,
            }
        )
        cls.call_01 = cls.env["voip.call"].create(
            {
                "phone_number": "Call 01",
                "partner_id": cls.partner_01.id,
                "type_call": "incoming",
                "state": "ongoing",
                "pbx_id": cls.pbx.id,
                "start_date": "2020-01-01 00:00:00",
            }
        )
        cls.call_02 = cls.env["voip.call"].create(
            {
                "phone_number": "Call 02",
                "type_call": "outgoing",
                "state": "terminated",
                "pbx_id": cls.pbx.id,
                "start_date": "2020-01-01 00:00:00",
                "end_date": "2020-01-01 00:01:20",
            }
        )

    def test_partner_search(self):
        results = self.env["res.partner"].voip_get_contacts("1234567890", 0, 1000)
        self.assertIn(
            self.partner_01.id, [result["id"] for result in results["res.partner"]]
        )
        self.assertNotIn(
            self.partner_02.id, [result["id"] for result in results["res.partner"]]
        )
        results = self.env["res.partner"].voip_get_contacts("0987654321", 0, 1000)
        self.assertNotIn(
            self.partner_01.id, [result["id"] for result in results["res.partner"]]
        )
        self.assertIn(
            self.partner_02.id, [result["id"] for result in results["res.partner"]]
        )

    def test_activity_partner(self):
        self.assertEqual(self.activity_01.main_partner_id, self.partner_01)
        self.assertEqual(self.activity_01.main_partner, self.partner_01.name)
        self.assertEqual(self.activity_02.main_partner_id, self.partner_02)
        self.assertEqual(self.activity_02.main_partner, self.partner_02.name)

    def test_activity_search(self):
        results = self.env["mail.activity"].get_call_activities("Activity 01", 0, 1000)[
            "mail.activity"
        ]
        self.assertIn(self.activity_01.id, [result["id"] for result in results])
        self.assertNotIn(self.activity_02.id, [result["id"] for result in results])
        results = self.env["mail.activity"].get_call_activities("Activity 02", 0, 1000)[
            "mail.activity"
        ]
        self.assertNotIn(self.activity_01.id, [result["id"] for result in results])
        self.assertIn(self.activity_02.id, [result["id"] for result in results])

    def test_call_search(self):
        results = self.env["voip.call"].get_recent_calls("Call 01", 0, 1000)
        self.assertIn(self.call_01.id, [result["id"] for result in results])
        self.assertNotIn(self.call_02.id, [result["id"] for result in results])
        results = self.env["voip.call"].get_recent_calls("Call 02", 0, 1000)
        self.assertNotIn(self.call_01.id, [result["id"] for result in results])
        self.assertIn(self.call_02.id, [result["id"] for result in results])

    def test_call_process_ok(self):
        call_data = self.env["voip.call"].create_call(
            {
                "phone_number": "1234567890",
                "type_call": "incoming",
                "pbx_id": self.pbx.id,
            }
        )
        call = self.env["voip.call"].browse(call_data["id"])
        self.assertEqual(call.partner_id, self.partner_01)
        self.assertEqual(call.state, "calling")
        self.assertFalse(call.start_date)
        self.assertFalse(call.end_date)
        call.accept_call()
        self.assertEqual(call.state, "ongoing")
        self.assertTrue(call.start_date)
        self.assertFalse(call.end_date)
        call.terminate_call()
        self.assertEqual(call.state, "terminated")
        self.assertTrue(call.end_date)

    def test_call_process_rejected(self):
        call_data = self.env["voip.call"].create_call(
            {
                "phone_number": "1234567890",
                "type_call": "incoming",
                "pbx_id": self.pbx.id,
            }
        )
        call = self.env["voip.call"].browse(call_data["id"])
        self.assertEqual(call.partner_id, self.partner_01)
        self.assertEqual(call.state, "calling")
        self.assertFalse(call.start_date)
        self.assertFalse(call.end_date)
        call.reject_call()
        self.assertEqual(call.state, "rejected")
        self.assertTrue(call.end_date)
        self.assertFalse(call.start_date)

    def _create_incoming_call(self, number):
        # The phone search of Odoo reads the database directly
        self.env.flush_all()
        return self.env["voip.call"].create_call(
            {
                "phone_number": number,
                "type_call": "incoming",
                "pbx_id": self.pbx.id,
            }
        )

    def test_call_partner_international_format(self):
        """The PBX sends E.164, the contact is typed with spaces and dashes."""
        partner = self.env["res.partner"].create(
            {"name": "International format", "phone": "+32 485-11.22.33"}
        )
        call = self._create_incoming_call("+32485112233")
        self.assertEqual(call["partner"]["id"], partner.id)

    @skipIf(phonenumbers is None, "phonenumbers is not installed")
    def test_call_partner_national_format(self):
        """The PBX sends E.164, the contact is typed without country prefix."""
        partner = self.env["res.partner"].create(
            {
                "name": "National format",
                "phone": "0485 11 22 44",
                "country_id": self.env.ref("base.be").id,
            }
        )
        call = self._create_incoming_call("+32485112244")
        self.assertEqual(call["partner"]["id"], partner.id)

    @skipIf(phonenumbers is None, "phonenumbers is not installed")
    def test_call_partner_national_number(self):
        """The PBX sends a national number, the contact has the prefix."""
        self.env.company.country_id = self.env.ref("base.be")
        partner = self.env["res.partner"].create(
            {"name": "National number", "phone": "+32 485 11 22 55"}
        )
        call = self._create_incoming_call("0485112255")
        self.assertEqual(call["partner"]["id"], partner.id)

    def test_call_partner_not_found(self):
        """Unknown, short and non numeric callers create a call without contact."""
        for number in ("+32485119999", "10", "anonymous"):
            call = self._create_incoming_call(number)
            self.assertFalse(call["partner"], number)
        self.assertFalse(self.env["voip.call"]._get_partner_from_number(False))
