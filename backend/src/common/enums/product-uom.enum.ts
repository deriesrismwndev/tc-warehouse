/**
 * Unit of Measurement Enum
 *
 * Defines the allowed UOM values for products.
 * Maps to the PostgreSQL enum type 'product_uom_enum'.
 */

export enum ProductUom {
  PCS = 'pcs',
  BOX = 'box',
  DOZEN = 'dozen',
}
