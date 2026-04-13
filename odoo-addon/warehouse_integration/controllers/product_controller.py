"""
REST API Controller for Warehouse Integration.

Provides HTTP endpoints for the in-house Warehouse System to interact
with Odoo product data. All endpoints require authentication.

Endpoints:
    GET  /api/warehouse/products       - List products with pagination
    GET  /api/warehouse/products/<id>  - Get single product by Odoo ID
    POST /api/warehouse/products       - Create a new product
    PUT  /api/warehouse/products/<id>  - Update an existing product
    POST /api/warehouse/products/bulk  - Bulk update products
"""

import json
import logging

from odoo import http
from odoo.http import request, Response

_logger = logging.getLogger(__name__)


class WarehouseProductController(http.Controller):
    """
    HTTP Controller for Warehouse Product API.
    
    Handles REST API requests from the in-house NestJS backend.
    All routes are protected with user authentication (auth='user').
    
    Design Decisions:
    - Uses JSON-RPC style responses with consistent structure
    - Pagination uses pageSize (not limit) per project requirements
    - Error responses include structured error codes for client handling
    """

    # --- Helper Methods ---
    @staticmethod
    def _json_response(data, status=200):
        """
        Create a standardized JSON response.
        
        Args:
            data (dict): Response payload.
            status (int): HTTP status code.
            
        Returns:
            Response: Odoo HTTP Response with JSON content.
        """
        return Response(
            json.dumps(data, default=str),
            content_type="application/json",
            status=status,
        )

    @staticmethod
    def _error_response(message, status=400, error_code=None):
        """
        Create a standardized error response.
        
        Args:
            message (str): Human-readable error message.
            status (int): HTTP status code.
            error_code (str, optional): Machine-readable error code.
            
        Returns:
            Response: Error response with consistent structure.
        """
        payload = {
            "success": False,
            "error": {
                "message": message,
                "code": error_code or f"ERR_{status}",
            },
        }
        return Response(
            json.dumps(payload),
            content_type="application/json",
            status=status,
        )

    @staticmethod
    def _parse_json_body():
        """
        Parse JSON body from the current HTTP request.
        
        Returns:
            dict: Parsed JSON data.
            
        Raises:
            ValueError: If request body is not valid JSON.
        """
        try:
            return json.loads(request.httprequest.data.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError) as e:
            raise ValueError(f"Invalid JSON body: {str(e)}")

    # --- API Endpoints ---

    @http.route(
        "/api/warehouse/products",
        type="http",
        auth="user",
        methods=["GET"],
        csrf=False,
    )
    def list_products(self, **kwargs):
        """
        List products with pagination and optional search.
        
        Query Parameters:
            page (int): Page number, default 1.
            pageSize (int): Items per page, default 20.
            search (str): Optional search term for name/part_number.
            
        Returns:
            JSON response with paginated product data.
        """
        try:
            page = int(kwargs.get("page", 1))
            page_size = int(kwargs.get("pageSize", 20))
            search_term = kwargs.get("search", None)

            # Validate pagination parameters
            page = max(1, page)
            page_size = max(1, min(100, page_size))

            product_model = request.env["product.template"].sudo()
            result = product_model.get_products_paginated(
                page=page,
                page_size=page_size,
                search_term=search_term,
            )

            return self._json_response({
                "success": True,
                **result,
            })
        except Exception as e:
            _logger.exception("Error listing products: %s", str(e))
            return self._error_response(
                f"Failed to retrieve products: {str(e)}",
                status=500,
                error_code="ERR_LIST_PRODUCTS",
            )

    @http.route(
        "/api/warehouse/products/<int:product_id>",
        type="http",
        auth="user",
        methods=["GET"],
        csrf=False,
    )
    def get_product(self, product_id, **kwargs):
        """
        Get a single product by its Odoo ID.
        
        Args:
            product_id (int): The Odoo product template ID.
            
        Returns:
            JSON response with product data or 404 error.
        """
        try:
            product = request.env["product.template"].sudo().browse(product_id)
            if not product.exists():
                return self._error_response(
                    f"Product with ID {product_id} not found.",
                    status=404,
                    error_code="ERR_NOT_FOUND",
                )

            return self._json_response({
                "success": True,
                "data": product.to_warehouse_dict(),
            })
        except Exception as e:
            _logger.exception("Error getting product %d: %s", product_id, str(e))
            return self._error_response(
                f"Failed to retrieve product: {str(e)}",
                status=500,
                error_code="ERR_GET_PRODUCT",
            )

    @http.route(
        "/api/warehouse/products",
        type="http",
        auth="user",
        methods=["POST"],
        csrf=False,
    )
    def create_product(self, **kwargs):
        """
        Create a new product in Odoo.
        
        Request Body (JSON):
            part_number (str): Required. Unique part number.
            product_name (str): Required. Product display name.
            brand (str): Optional. Brand name.
            sales_price (float): Optional. Sales price in Rupiah.
            cost_price (float): Optional. Cost price.
            uom (str): Optional. One of 'pcs', 'box', 'dozen'.
            description (str): Optional. Product description.
            
        Returns:
            JSON response with created product data.
        """
        try:
            body = self._parse_json_body()

            # Validate required fields
            if not body.get("part_number"):
                return self._error_response(
                    "part_number is required.",
                    status=400,
                    error_code="ERR_VALIDATION",
                )
            if not body.get("product_name"):
                return self._error_response(
                    "product_name is required.",
                    status=400,
                    error_code="ERR_VALIDATION",
                )

            # Resolve UOM
            uom_id = self._resolve_uom(body.get("uom", "pcs"))

            product_vals = {
                "part_number": body["part_number"].strip(),
                "name": body["product_name"].strip(),
                "brand": body.get("brand", ""),
                "list_price": float(body.get("sales_price", 0)),
                "cost_price_warehouse": float(body.get("cost_price", 0)),
                "uom_id": uom_id,
                "description": body.get("description", ""),
                "type": "product",
            }

            product = request.env["product.template"].sudo().create(product_vals)

            _logger.info(
                "Product created via API: %s (ID: %d)",
                product.part_number,
                product.id,
            )

            return self._json_response(
                {
                    "success": True,
                    "data": product.to_warehouse_dict(),
                    "message": "Product created successfully.",
                },
                status=201,
            )
        except ValueError as e:
            return self._error_response(str(e), status=400, error_code="ERR_VALIDATION")
        except Exception as e:
            _logger.exception("Error creating product: %s", str(e))
            return self._error_response(
                f"Failed to create product: {str(e)}",
                status=500,
                error_code="ERR_CREATE_PRODUCT",
            )

    @http.route(
        "/api/warehouse/products/<int:product_id>",
        type="http",
        auth="user",
        methods=["PUT"],
        csrf=False,
    )
    def update_product(self, product_id, **kwargs):
        """
        Update an existing product by Odoo ID.
        
        Args:
            product_id (int): The Odoo product template ID.
            
        Request Body (JSON):
            Any product field that needs updating.
            
        Returns:
            JSON response with updated product data.
        """
        try:
            body = self._parse_json_body()
            product = request.env["product.template"].sudo().browse(product_id)

            if not product.exists():
                return self._error_response(
                    f"Product with ID {product_id} not found.",
                    status=404,
                    error_code="ERR_NOT_FOUND",
                )

            update_vals = self._build_update_vals(body)
            if update_vals:
                product.write(update_vals)

            _logger.info(
                "Product updated via API: %s (ID: %d)",
                product.part_number,
                product.id,
            )

            return self._json_response({
                "success": True,
                "data": product.to_warehouse_dict(),
                "message": "Product updated successfully.",
            })
        except ValueError as e:
            return self._error_response(str(e), status=400, error_code="ERR_VALIDATION")
        except Exception as e:
            _logger.exception("Error updating product %d: %s", product_id, str(e))
            return self._error_response(
                f"Failed to update product: {str(e)}",
                status=500,
                error_code="ERR_UPDATE_PRODUCT",
            )

    @http.route(
        "/api/warehouse/products/bulk",
        type="http",
        auth="user",
        methods=["POST"],
        csrf=False,
    )
    def bulk_update_products(self, **kwargs):
        """
        Bulk update multiple products.
        
        Request Body (JSON):
            products (list): Array of product objects to update.
                Each object must contain 'part_number' as identifier.
                If the product exists (by part_number), it will be updated.
                
        Returns:
            JSON response with update results summary.
        """
        try:
            body = self._parse_json_body()
            products_data = body.get("products", [])

            if not products_data:
                return self._error_response(
                    "No products provided for bulk update.",
                    status=400,
                    error_code="ERR_VALIDATION",
                )

            results = {
                "updated": [],
                "errors": [],
                "total_processed": 0,
            }

            product_model = request.env["product.template"].sudo()

            for idx, product_data in enumerate(products_data):
                results["total_processed"] += 1
                part_number = product_data.get("part_number", "").strip()

                if not part_number:
                    results["errors"].append({
                        "index": idx,
                        "error": "part_number is required.",
                    })
                    continue

                try:
                    existing = product_model.search_by_part_number(part_number)
                    if existing:
                        update_vals = self._build_update_vals(product_data)
                        if update_vals:
                            existing.write(update_vals)
                        results["updated"].append({
                            "part_number": part_number,
                            "odoo_id": existing.id,
                            "status": "updated",
                        })
                    else:
                        results["errors"].append({
                            "index": idx,
                            "part_number": part_number,
                            "error": f"Product with part_number '{part_number}' not found.",
                        })
                except Exception as e:
                    results["errors"].append({
                        "index": idx,
                        "part_number": part_number,
                        "error": str(e),
                    })

            _logger.info(
                "Bulk update completed: %d updated, %d errors",
                len(results["updated"]),
                len(results["errors"]),
            )

            return self._json_response({
                "success": True,
                "data": results,
                "message": (
                    f"Bulk update completed: "
                    f"{len(results['updated'])} updated, "
                    f"{len(results['errors'])} errors."
                ),
            })
        except ValueError as e:
            return self._error_response(str(e), status=400, error_code="ERR_VALIDATION")
        except Exception as e:
            _logger.exception("Error in bulk update: %s", str(e))
            return self._error_response(
                f"Bulk update failed: {str(e)}",
                status=500,
                error_code="ERR_BULK_UPDATE",
            )

    # --- Private Helper Methods ---

    def _build_update_vals(self, data):
        """
        Build update values dict from incoming data.
        
        Only includes fields that are present in the data to avoid
        overwriting with empty values.
        
        Args:
            data (dict): Incoming product data.
            
        Returns:
            dict: Odoo-compatible values for write().
        """
        vals = {}

        if "product_name" in data:
            vals["name"] = data["product_name"].strip()
        if "brand" in data:
            vals["brand"] = data["brand"]
        if "sales_price" in data:
            vals["list_price"] = float(data["sales_price"])
        if "cost_price" in data:
            vals["cost_price_warehouse"] = float(data["cost_price"])
        if "uom" in data:
            vals["uom_id"] = self._resolve_uom(data["uom"])
        if "description" in data:
            vals["description"] = data["description"]

        return vals

    @staticmethod
    def _resolve_uom(uom_code):
        """
        Resolve a warehouse UOM code to an Odoo UOM ID.
        
        Args:
            uom_code (str): One of 'pcs', 'box', 'dozen'.
            
        Returns:
            int: Odoo UOM record ID.
        """
        uom_mapping = {
            "pcs": "uom.product_uom_unit",
            "box": "uom.product_uom_unit",
            "dozen": "uom.product_uom_dozen",
        }

        xml_id = uom_mapping.get(uom_code, "uom.product_uom_unit")
        try:
            uom = request.env.ref(xml_id)
            return uom.id
        except Exception:
            # Fallback to Units
            uom = request.env["uom.uom"].sudo().search(
                [("name", "=", "Units")], limit=1
            )
            return uom.id if uom else 1
