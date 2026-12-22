# Copyright 2025 Dixmit
# License AGPL-3.0 or later (https://www.gnu.org/licenses/agpl).

{
    "name": "Voip OCA",
    "summary": "Provides the use of Voip",
    "version": "19.0.1.0.2",
    "author": "Dixmit, Odoo Community Association (OCA)",
    "website": "https://github.com/OCA/connector-telephony",
    "license": "AGPL-3",
    "category": "Productivity/VOIP",
    "excludes": ["voip"],
    "depends": ["mail", "phone_validation"],
    "maintainers": ["etobella"],
    "data": [
        "security/ir.model.access.csv",
        "views/res_users.xml",
        "views/voip_call.xml",
        "views/voip_pbx.xml",
        "views/menus.xml",
    ],
    "demo": ["demo/demo_data.xml"],
    "assets": {
        "web.assets_backend": [
            "voip_oca/static/src/**/*",
        ],
        "voip_oca.agent_assets": [
            "voip_oca/static/lib/*.js",
        ],
        "web.assets_unit_tests": [
            "voip_oca/static/tests/**/*",
        ],
    },
}
