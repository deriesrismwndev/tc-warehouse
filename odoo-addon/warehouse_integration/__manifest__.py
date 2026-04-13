{
    "name": "Warehouse Integration",
    "version": "17.0.1.0.0",
    "category": "Inventory",
    "summary": "Custom integration module for Warehouse System with Odoo Inventory",
    "description": """
        Warehouse Integration Module
        ============================
        This module extends the Odoo Inventory module to provide:
        - Extended product fields (part_number, brand)
        - REST API controllers for external system integration
        - Secure API authentication with session caching
        
        Designed for integration with the in-house Warehouse Management System
        built with NestJS and Next.js.
    """,
    "author": "TC Warehouse Team",
    "website": "https://github.com/tc-warehouse",
    "license": "LGPL-3",
    "depends": [
        "base",
        "product",
        "stock",
    ],
    "data": [
        "security/ir.model.access.csv",
        "views/product_template_views.xml",
    ],
    "installable": True,
    "application": False,
    "auto_install": False,
}
