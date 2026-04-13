'use client';

/**
 * Dashboard Page (Home)
 *
 * Main entry point for the Warehouse System Dashboard.
 * Renders the header, stat cards, and tabbed content area
 * (Products table + Sync logs).
 */

import { useState, useEffect, useCallback } from 'react';
import { productApi, syncApi } from '@/services/api';
import {
  IProduct,
  IPaginatedResponse,
  ISyncLog,
  ISyncResult,
} from '@/types';
import { ProductTable } from '@/components/ProductTable';
import { ProductModal } from '@/components/ProductModal';
import { BulkUpdateModal } from '@/components/BulkUpdateModal';
import { SyncLogsTable } from '@/components/SyncLogsTable';
import { ToastContainer, showToast } from '@/components/Toast';

export default function DashboardPage() {
  // --- State ---
  const [activeTab, setActiveTab] = useState<'products' | 'sync'>('products');
  const [products, setProducts] = useState<IPaginatedResponse<IProduct> | null>(null);
  const [syncLogs, setSyncLogs] = useState<IPaginatedResponse<ISyncLog> | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(15);

  // Modal states
  const [showProductModal, setShowProductModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<IProduct | null>(null);

  // Stats
  const [stats, setStats] = useState({
    totalProducts: 0,
    syncedProducts: 0,
    lastSync: '',
    pendingSync: 0,
  });

  // --- Data Fetching ---
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      const response = await productApi.getProducts(
        currentPage,
        pageSize,
        searchTerm || undefined,
      );
      if (response.success && response.data) {
        setProducts(response.data);
        setStats((prev) => ({
          ...prev,
          totalProducts: response.data!.pagination.totalItems,
          syncedProducts: response.data!.data.filter((p) => p.odooId !== null).length,
        }));
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to fetch products',
        'error',
      );
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, searchTerm]);

  const fetchSyncLogs = useCallback(async () => {
    try {
      const response = await syncApi.getSyncLogs(1, 10);
      if (response.success && response.data) {
        setSyncLogs(response.data);
        if (response.data.data.length > 0) {
          const latest = response.data.data[0];
          setStats((prev) => ({
            ...prev,
            lastSync: latest.completedAt || latest.createdAt,
          }));
        }
      }
    } catch {
      // Sync logs may not be available on first run
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchSyncLogs();
  }, [fetchProducts, fetchSyncLogs]);

  // --- Handlers ---
  const handleSyncFromOdoo = async () => {
    try {
      setSyncing(true);
      showToast('Syncing products from Odoo...', 'info');
      const response = await syncApi.pullFromOdoo(1, 100);
      if (response.success && response.data) {
        const result: ISyncResult = response.data;
        showToast(
          `Sync completed: ${result.successCount} products synced, ${result.errorCount} errors`,
          result.errorCount === 0 ? 'success' : 'warning',
        );
        await fetchProducts();
        await fetchSyncLogs();
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Sync failed',
        'error',
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateProduct = () => {
    setEditingProduct(null);
    setShowProductModal(true);
  };

  const handleEditProduct = (product: IProduct) => {
    setEditingProduct(product);
    setShowProductModal(true);
  };

  const handleDeleteProduct = async (product: IProduct) => {
    if (!confirm(`Delete product "${product.productName}"?`)) return;
    try {
      await productApi.deleteProduct(product.id);
      showToast('Product deleted successfully', 'success');
      await fetchProducts();
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to delete',
        'error',
      );
    }
  };

  const handleProductSaved = async () => {
    setShowProductModal(false);
    setEditingProduct(null);
    await fetchProducts();
  };

  const handleBulkUpdateComplete = async () => {
    setShowBulkModal(false);
    await fetchProducts();
    await fetchSyncLogs();
  };

  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  // --- Format helpers ---
  const formatLastSync = (dateStr: string): string => {
    if (!dateStr) return 'Never';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <>
      <ToastContainer />

      {/* Header */}
      <header className="app-header">
        <div className="header-content">
          <div className="header-logo">
            <div className="header-logo-icon">📦</div>
            <div>
              <div className="header-title">Warehouse System</div>
              <div className="header-subtitle">Integrated with Odoo Inventory</div>
            </div>
          </div>
          <div className="header-actions">
            <div className="header-status">
              <span className="status-dot" />
              System Online
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="app-container">
        <div className="page-content">
          {/* Stats Grid */}
          <div className="stats-grid">
            <div className="card stat-card primary">
              <div className="stat-icon">📊</div>
              <div className="stat-value">{stats.totalProducts}</div>
              <div className="stat-label">Total Products</div>
            </div>
            <div className="card stat-card secondary">
              <div className="stat-icon">🔗</div>
              <div className="stat-value">{stats.syncedProducts}</div>
              <div className="stat-label">Synced with Odoo</div>
            </div>
            <div className="card stat-card success">
              <div className="stat-icon">🔄</div>
              <div className="stat-value" style={{ fontSize: '1.2rem' }}>
                {formatLastSync(stats.lastSync)}
              </div>
              <div className="stat-label">Last Sync</div>
            </div>
            <div className="card stat-card warning">
              <div className="stat-icon">⏳</div>
              <div className="stat-value">
                {Math.max(0, stats.totalProducts - stats.syncedProducts)}
              </div>
              <div className="stat-label">Pending Sync</div>
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs">
            <button
              className={`tab ${activeTab === 'products' ? 'active' : ''}`}
              onClick={() => setActiveTab('products')}
            >
              📦 Products
            </button>
            <button
              className={`tab ${activeTab === 'sync' ? 'active' : ''}`}
              onClick={() => setActiveTab('sync')}
            >
              🔄 Sync Logs
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'products' && (
            <div className="card">
              <ProductTable
                products={products}
                loading={loading}
                searchTerm={searchTerm}
                syncing={syncing}
                onSearch={handleSearch}
                onPageChange={handlePageChange}
                onCreateProduct={handleCreateProduct}
                onEditProduct={handleEditProduct}
                onDeleteProduct={handleDeleteProduct}
                onSyncFromOdoo={handleSyncFromOdoo}
                onOpenBulkUpdate={() => setShowBulkModal(true)}
              />
            </div>
          )}

          {activeTab === 'sync' && (
            <div className="card">
              <SyncLogsTable logs={syncLogs} />
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showProductModal && (
        <ProductModal
          product={editingProduct}
          onSave={handleProductSaved}
          onClose={() => {
            setShowProductModal(false);
            setEditingProduct(null);
          }}
        />
      )}

      {showBulkModal && (
        <BulkUpdateModal
          onComplete={handleBulkUpdateComplete}
          onClose={() => setShowBulkModal(false)}
        />
      )}
    </>
  );
}
