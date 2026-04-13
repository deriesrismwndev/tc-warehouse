import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Warehouse System Dashboard | TC Warehouse',
  description:
    'Warehouse Management System Dashboard - Integrated with Odoo Inventory for product master data management and bulk operations.',
  keywords: ['warehouse', 'inventory', 'odoo', 'management', 'dashboard'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
