'use client';

/**
 * Product Create/Edit Modal
 *
 * Form modal for creating new products or editing existing ones.
 * Uses controlled inputs with validation.
 */

import { useState, FormEvent } from 'react';
import { productApi } from '@/services/api';
import { IProduct, ProductUom } from '@/types';
import { showToast } from './Toast';

interface ProductModalProps {
  product: IProduct | null; // null = create mode
  onSave: () => void;
  onClose: () => void;
}

export function ProductModal({ product, onSave, onClose }: ProductModalProps) {
  const isEdit = product !== null;

  const [formData, setFormData] = useState({
    partNumber: product?.partNumber || '',
    productName: product?.productName || '',
    brand: product?.brand || '',
    salesPrice: product?.salesPrice?.toString() || '0',
    costPrice: product?.costPrice?.toString() || '0',
    uom: product?.uom || ProductUom.PCS,
    description: product?.description || '',
  });

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.partNumber.trim()) {
      newErrors.partNumber = 'Part number is required';
    }
    if (!formData.productName.trim()) {
      newErrors.productName = 'Product name is required';
    }
    if (parseFloat(formData.salesPrice) < 0) {
      newErrors.salesPrice = 'Sales price cannot be negative';
    }
    if (parseFloat(formData.costPrice) < 0) {
      newErrors.costPrice = 'Cost price cannot be negative';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSaving(true);

      if (isEdit && product) {
        await productApi.updateProduct(product.id, {
          productName: formData.productName.trim(),
          brand: formData.brand.trim() || undefined,
          salesPrice: parseFloat(formData.salesPrice),
          costPrice: parseFloat(formData.costPrice),
          uom: formData.uom,
          description: formData.description.trim() || undefined,
        });
        showToast('Product updated successfully', 'success');
      } else {
        await productApi.createProduct({
          partNumber: formData.partNumber.trim(),
          productName: formData.productName.trim(),
          brand: formData.brand.trim() || undefined,
          salesPrice: parseFloat(formData.salesPrice),
          costPrice: parseFloat(formData.costPrice),
          uom: formData.uom,
          description: formData.description.trim() || undefined,
        });
        showToast('Product created successfully', 'success');
      }

      onSave();
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to save product',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {isEdit ? '✏️ Edit Product' : '➕ New Product'}
          </h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="input-part-number">
              Part Number *
            </label>
            <input
              id="input-part-number"
              className="form-input"
              type="text"
              placeholder="e.g. PN-001"
              value={formData.partNumber}
              onChange={(e) => updateField('partNumber', e.target.value)}
              disabled={isEdit}
              style={isEdit ? { opacity: 0.6, cursor: 'not-allowed' } : {}}
            />
            {errors.partNumber && (
              <div className="form-error">{errors.partNumber}</div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="input-product-name">
              Product Name *
            </label>
            <input
              id="input-product-name"
              className="form-input"
              type="text"
              placeholder="e.g. Widget Pro X"
              value={formData.productName}
              onChange={(e) => updateField('productName', e.target.value)}
            />
            {errors.productName && (
              <div className="form-error">{errors.productName}</div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="input-brand">
                Brand
              </label>
              <input
                id="input-brand"
                className="form-input"
                type="text"
                placeholder="e.g. BrandCo"
                value={formData.brand}
                onChange={(e) => updateField('brand', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="input-uom">
                Unit of Measurement
              </label>
              <select
                id="input-uom"
                className="form-select"
                value={formData.uom}
                onChange={(e) => updateField('uom', e.target.value)}
              >
                <option value="pcs">PCS (Pieces)</option>
                <option value="box">BOX</option>
                <option value="dozen">DOZEN</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="input-sales-price">
                Sales Price (Rp)
              </label>
              <input
                id="input-sales-price"
                className="form-input"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={formData.salesPrice}
                onChange={(e) => updateField('salesPrice', e.target.value)}
              />
              {errors.salesPrice && (
                <div className="form-error">{errors.salesPrice}</div>
              )}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="input-cost-price">
                Cost Price (Rp)
              </label>
              <input
                id="input-cost-price"
                className="form-input"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={formData.costPrice}
                onChange={(e) => updateField('costPrice', e.target.value)}
              />
              {errors.costPrice && (
                <div className="form-error">{errors.costPrice}</div>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="input-description">
              Description
            </label>
            <textarea
              id="input-description"
              className="form-textarea"
              placeholder="Product description (optional)"
              value={formData.description}
              onChange={(e) => updateField('description', e.target.value)}
            />
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
              id="btn-save-product"
            >
              {saving ? 'Saving...' : isEdit ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
