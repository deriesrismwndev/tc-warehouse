"""
Product Template Model Extension for Warehouse Integration.

This module extends the standard Odoo product.template model
to add custom fields required by the Warehouse Management System.
Uses OOP inheritance to extend the base model without modifying core code.
"""

from odoo import api, fields, models
from odoo.exceptions import ValidationError


class ProductTemplate(models.Model):
    """
    Extended Product Template with Warehouse-specific fields.
    
    Inherits from product.template to add:
    - part_number: Unique identifier for warehouse tracking
    - brand: Product brand information
    - cost_price_warehouse: Explicit cost price field for warehouse operations
    
    The UOM field leverages Odoo's built-in uom_id from product.template.
    """

    _inherit = "product.template"
    _description = "Product Template - Warehouse Extension"

    # --- Custom Fields ---
    part_number = fields.Char(
        string="Part Number",
        required=True,
        index=True,
        copy=False,
        help="Unique part number for warehouse identification. "
             "This field is used as the primary identifier for external integrations.",
    )
    brand = fields.Char(
        string="Brand",
        help="Product brand or manufacturer name.",
    )
    cost_price_warehouse = fields.Float(
        string="Cost Price (Warehouse)",
        digits=(15, 2),
        default=0.00,
        help="Cost price used for warehouse operations, stored with 2 decimal precision.",
    )

    # --- SQL Constraints ---
    _sql_constraints = [
        (
            "unique_part_number",
            "UNIQUE(part_number)",
            "Part Number must be unique. A product with this Part Number already exists.",
        ),
    ]

    # --- Validation ---
    @api.constrains("part_number")
    def _check_part_number(self):
        """Validate that part_number is not empty or whitespace-only."""
        for record in self:
            if record.part_number and not record.part_number.strip():
                raise ValidationError(
                    "Part Number cannot be empty or contain only whitespace."
                )

    @api.constrains("list_price")
    def _check_sales_price(self):
        """Validate that sales price is non-negative."""
        for record in self:
            if record.list_price < 0:
                raise ValidationError(
                    "Sales Price cannot be negative."
                )

    @api.constrains("cost_price_warehouse")
    def _check_cost_price(self):
        """Validate that cost price is non-negative."""
        for record in self:
            if record.cost_price_warehouse < 0:
                raise ValidationError(
                    "Cost Price cannot be negative."
                )

    def to_warehouse_dict(self):
        """
        Serialize the product record to a dictionary format
        compatible with the Warehouse System API.
        
        Returns:
            dict: Product data in warehouse-compatible format.
        """
        self.ensure_one()
        return {
            "odoo_id": self.id,
            "part_number": self.part_number or "",
            "product_name": self.name or "",
            "brand": self.brand or "",
            "sales_price": round(self.list_price, 2),
            "cost_price": round(self.cost_price_warehouse, 2),
            "uom": self._get_uom_code(),
            "description": self.description or "",
        }

    def _get_uom_code(self):
        """
        Map Odoo UOM to warehouse system UOM codes.
        
        Returns:
            str: One of 'pcs', 'box', 'dozen', or the Odoo UOM name lowercased.
        """
        self.ensure_one()
        if not self.uom_id:
            return "pcs"

        uom_name = self.uom_id.name.lower().strip()
        uom_mapping = {
            "units": "pcs",
            "unit": "pcs",
            "pcs": "pcs",
            "piece": "pcs",
            "pieces": "pcs",
            "box": "box",
            "boxes": "box",
            "dozen": "dozen",
            "dozens": "dozen",
        }
        return uom_mapping.get(uom_name, uom_name)

    @api.model
    def search_by_part_number(self, part_number):
        """
        Search for a product by its part number.
        
        Args:
            part_number (str): The part number to search for.
            
        Returns:
            recordset: Matching product records.
        """
        return self.search([("part_number", "=", part_number)], limit=1)

    @api.model
    def get_products_paginated(self, page=1, page_size=20, search_term=None):
        """
        Retrieve products with pagination support.
        
        Args:
            page (int): Page number (1-indexed).
            page_size (int): Number of records per page.
            search_term (str, optional): Search filter for name or part_number.
            
        Returns:
            dict: Paginated product data with metadata.
        """
        domain = []
        if search_term:
            domain = [
                "|",
                ("name", "ilike", search_term),
                ("part_number", "ilike", search_term),
            ]

        total_count = self.search_count(domain)
        offset = (page - 1) * page_size

        products = self.search(
            domain,
            offset=offset,
            limit=page_size,
            order="part_number ASC",
        )

        return {
            "data": [product.to_warehouse_dict() for product in products],
            "pagination": {
                "page": page,
                "pageSize": page_size,
                "totalItems": total_count,
                "totalPages": (total_count + page_size - 1) // page_size,
            },
        }
