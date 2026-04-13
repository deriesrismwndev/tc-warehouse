'use client';

/**
 * Product Table Component
 *
 * Displays the product list in a data table format with:
 * - Search bar
 * - Action toolbar (Add, Bulk Update, Sync)
 * - Sortable columns
 * - Pagination
 * - Row actions (Edit, Delete)
 */

import { IProduct, IPaginatedResponse } from '@/types';

interface ProductTableProps {
  products: IPaginatedResponse<IProduct> | null;
  loading: boolean;
  searchTerm: string;
  syncing: boolean;
  onSearch: (value: string) => void;
  onPageChange: (page: number) => void;
  onCreateProduct: () => void;
  onEditProduct: (product: IProduct) => void;
  onDeleteProduct: (product: IProduct) => void;
  onSyncFromOdoo: () => void;
  onOpenBulkUpdate: () => void;
}

export function ProductTable({
  products,
  loading,
  searchTerm,
  syncing,
  onSearch,
  onPageChange,
  onCreateProduct,
  onEditProduct,
  onDeleteProduct,
  onSyncFromOdoo,
  onOpenBulkUpdate,
}: ProductTableProps) {
  const formatPrice = (price: number): string => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 2,
    }).format(price);
  };

  const formatDate = (dateStr: string | null): string => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <>
      {/* Toolbar */}
      <div className="toolbar">
        <div className="toolbar-left">
          <div className="search-bar" style={{ flex: 1 }}>
            <span className="search-icon">🔍</span>
            <input
              type="text"
              className="form-input"
              placeholder="Search by name, part number, or brand..."
              value={searchTerm}
              onChange={(e) => onSearch(e.target.value)}
              id="product-search"
            />
          </div>
        </div>
        <div className="toolbar-right">
          <button
            className="btn btn-success btn-sm"
            onClick={onSyncFromOdoo}
            disabled={syncing}
            id="btn-sync-odoo"
          >
            {syncing ? (
              <>
                <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
                Syncing...
              </>
            ) : (
              <>🔄 Sync from Odoo</>
            )}
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onOpenBulkUpdate}
            id="btn-bulk-update"
          >
            📋 Bulk Update
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={onCreateProduct}
            id="btn-add-product"
          >
            + Add Product
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="loading-container">
          <div className="spinner" />
          <span style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
            Loading products...
          </span>
        </div>
      ) : !products || products.data.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📦</div>
          <div className="empty-state-title">No products found</div>
          <div className="empty-state-text">
            {searchTerm
              ? 'Try adjusting your search terms'
              : 'Start by adding products or syncing from Odoo'}
          </div>
        </div>
      ) : (
        <>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Part Number</th>
                  <th>Product Name</th>
                  <th>Brand</th>
                  <th>Sales Price</th>
                  <th>Cost Price</th>
                  <th>UOM</th>
                  <th>Odoo Status</th>
                  <th>Last Synced</th>
                  <th style={{ width: 100 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.data.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <span
                        style={{
                          fontWeight: 600,
                          color: 'var(--color-primary-hover)',
                          fontFamily: 'monospace',
                        }}
                      >
                        {product.partNumber}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500 }}>{product.productName}</td>
                    <td>
                      {product.brand ? (
                        <span className="badge badge-secondary">
                          {product.brand}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                      )}
                    </td>
                    <td>
                      <span className="price-value">
                        {formatPrice(product.salesPrice)}
                      </span>
                    </td>
                    <td>
                      <span className="price-value">
                        {formatPrice(product.costPrice)}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-primary">
                        {product.uom.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      {product.odooId ? (
                        <span className="badge badge-success">
                          ✓ Synced #{product.odooId}
                        </span>
                      ) : (
                        <span className="badge badge-warning">Local Only</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                      {formatDate(product.lastSyncedAt)}
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="btn btn-ghost btn-sm btn-icon"
                          onClick={() => onEditProduct(product)}
                          title="Edit product"
                          id={`btn-edit-${product.id}`}
                        >
                          ✏️
                        </button>
                        <button
                          className="btn btn-ghost btn-sm btn-icon"
                          onClick={() => onDeleteProduct(product)}
                          title="Delete product"
                          id={`btn-delete-${product.id}`}
                          style={{ color: 'var(--color-danger)' }}
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {products.pagination.totalPages > 1 && (
            <div className="pagination">
              <div className="pagination-info">
                Showing{' '}
                {(products.pagination.page - 1) * products.pagination.pageSize + 1}–
                {Math.min(
                  products.pagination.page * products.pagination.pageSize,
                  products.pagination.totalItems,
                )}{' '}
                of {products.pagination.totalItems} products
              </div>
              <div className="pagination-controls">
                <button
                  className="pagination-btn"
                  disabled={products.pagination.page === 1}
                  onClick={() => onPageChange(products.pagination.page - 1)}
                >
                  ← Prev
                </button>
                {Array.from(
                  { length: Math.min(5, products.pagination.totalPages) },
                  (_, i) => {
                    let pageNum: number;
                    const totalPages = products.pagination.totalPages;
                    const current = products.pagination.page;

                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (current <= 3) {
                      pageNum = i + 1;
                    } else if (current >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = current - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        className={`pagination-btn ${
                          pageNum === current ? 'active' : ''
                        }`}
                        onClick={() => onPageChange(pageNum)}
                      >
                        {pageNum}
                      </button>
                    );
                  },
                )}
                <button
                  className="pagination-btn"
                  disabled={
                    products.pagination.page === products.pagination.totalPages
                  }
                  onClick={() => onPageChange(products.pagination.page + 1)}
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
