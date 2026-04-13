'use client';

/**
 * Bulk Update Modal
 *
 * Allows users to paste JSON or CSV data for bulk product updates.
 * Validates the data format before submission.
 *
 * Supported formats:
 * 1. JSON array of objects with partNumber + update fields
 * 2. CSV with headers: partNumber, productName, brand, salesPrice, costPrice, uom, description
 */

import { useState, FormEvent } from 'react';
import { productApi } from '@/services/api';
import { IBulkUpdateItem, IBulkUpdateResult } from '@/types';
import { showToast } from './Toast';

interface BulkUpdateModalProps {
  onComplete: () => void;
  onClose: () => void;
}

const SAMPLE_JSON = `[
  {
    "partNumber": "PN-001",
    "productName": "Updated Widget",
    "salesPrice": 200000,
    "costPrice": 150000
  },
  {
    "partNumber": "PN-002",
    "brand": "NewBrand",
    "uom": "box"
  }
]`;

export function BulkUpdateModal({ onComplete, onClose }: BulkUpdateModalProps) {
  const [rawInput, setRawInput] = useState('');
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<IBulkUpdateResult[] | null>(null);
  const [parseError, setParseError] = useState('');

  const parseInput = (): IBulkUpdateItem[] => {
    setParseError('');

    if (format === 'json') {
      try {
        const parsed = JSON.parse(rawInput);
        if (!Array.isArray(parsed)) {
          throw new Error('Input must be a JSON array');
        }
        return parsed.map((item: Record<string, unknown>, idx: number) => {
          if (!item.partNumber || typeof item.partNumber !== 'string') {
            throw new Error(`Item at index ${idx} is missing 'partNumber'`);
          }
          return item as unknown as IBulkUpdateItem;
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Invalid JSON';
        setParseError(msg);
        return [];
      }
    }

    // CSV parsing
    try {
      const lines = rawInput.trim().split('\n');
      if (lines.length < 2) {
        throw new Error('CSV must have a header row and at least one data row');
      }

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const partNumberIdx = headers.indexOf('partnumber');
      if (partNumberIdx === -1) {
        throw new Error('CSV must have a "partNumber" column');
      }

      const items: IBulkUpdateItem[] = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map((v) => v.trim());
        if (values.length < headers.length) continue;

        const item: Record<string, string | number | undefined> = {};
        headers.forEach((header, idx) => {
          const val = values[idx];
          if (!val) return;

          switch (header) {
            case 'partnumber':
              item.partNumber = val;
              break;
            case 'productname':
              item.productName = val;
              break;
            case 'brand':
              item.brand = val;
              break;
            case 'salesprice':
              item.salesPrice = parseFloat(val);
              break;
            case 'costprice':
              item.costPrice = parseFloat(val);
              break;
            case 'uom':
              item.uom = val;
              break;
            case 'description':
              item.description = val;
              break;
          }
        });

        if (item.partNumber) {
          items.push(item as unknown as IBulkUpdateItem);
        }
      }

      if (items.length === 0) {
        throw new Error('No valid items found in CSV');
      }

      return items;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Invalid CSV';
      setParseError(msg);
      return [];
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const items = parseInput();
    if (items.length === 0) return;

    try {
      setProcessing(true);
      showToast(`Processing ${items.length} products...`, 'info');

      const response = await productApi.bulkUpdateProducts(items);
      if (response.success && response.data) {
        setResults(response.data.results);
        const successCount = response.data.results.filter(
          (r) => r.status === 'updated',
        ).length;
        const errorCount = response.data.results.filter(
          (r) => r.status === 'error',
        ).length;

        showToast(
          `Bulk update: ${successCount} updated, ${errorCount} errors`,
          errorCount === 0 ? 'success' : 'warning',
        );
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Bulk update failed',
        'error',
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleDone = () => {
    onComplete();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">📋 Bulk Update Products</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>
            ✕
          </button>
        </div>

        {results ? (
          /* Results View */
          <div>
            <div
              className="sync-banner success"
              style={{ marginBottom: 16 }}
            >
              ✓ Bulk update completed —{' '}
              {results.filter((r) => r.status === 'updated').length} updated,{' '}
              {results.filter((r) => r.status === 'error').length} errors
            </div>

            <div className="table-container" style={{ maxHeight: 300 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Part Number</th>
                    <th>Status</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((result, idx) => (
                    <tr key={idx}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                        {result.partNumber}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            result.status === 'updated'
                              ? 'badge-success'
                              : 'badge-danger'
                          }`}
                        >
                          {result.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.8rem' }}>{result.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="modal-footer">
              <button className="btn btn-primary" onClick={handleDone}>
                Done
              </button>
            </div>
          </div>
        ) : (
          /* Input View */
          <form onSubmit={handleSubmit}>
            <p
              style={{
                color: 'var(--color-text-secondary)',
                fontSize: '0.875rem',
                marginBottom: 20,
                lineHeight: 1.6,
              }}
            >
              Paste your product data below. Products are matched by{' '}
              <strong>Part Number</strong>. If a product exists, it will be
              updated with the provided fields. Changes will also be pushed to
              Odoo.
            </p>

            <div className="form-group">
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    format === 'json' ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => setFormat('json')}
                >
                  JSON
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    format === 'csv' ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => setFormat('csv')}
                >
                  CSV
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setRawInput(SAMPLE_JSON)}
                  style={{ marginLeft: 'auto' }}
                >
                  Load Sample
                </button>
              </div>
              <textarea
                className="form-textarea"
                style={{ minHeight: 200, fontFamily: 'monospace', fontSize: '0.8rem' }}
                placeholder={
                  format === 'json'
                    ? 'Paste JSON array here...'
                    : 'partNumber,productName,brand,salesPrice,costPrice,uom,description\nPN-001,Widget,Brand,150000,100000,pcs,Description'
                }
                value={rawInput}
                onChange={(e) => {
                  setRawInput(e.target.value);
                  setParseError('');
                }}
                id="bulk-update-input"
              />
              {parseError && <div className="form-error">{parseError}</div>}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={processing}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={processing || !rawInput.trim()}
                id="btn-submit-bulk"
              >
                {processing ? 'Processing...' : '🚀 Execute Bulk Update'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
