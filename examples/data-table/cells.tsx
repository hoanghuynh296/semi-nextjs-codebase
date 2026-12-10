"use client";

import { Badge, CellStack, DataTable, type DataTableColumn } from "@semi/ui";

type Product = { sku: string; name: string; stock: number };
const PRODUCTS: Product[] = [
  { sku: "SKU-0142", name: "Cuộn nhựa PLA trắng", stock: 24 },
  { sku: "SKU-0187", name: "Đầu in 0,4 mm", stock: 0 },
  { sku: "SKU-0203", name: "Tấm bàn in PEI", stock: 6 },
];

// One cell, two lines: the value people scan, and a quieter detail under it.
const COLUMNS: DataTableColumn<Product>[] = [
  { key: "name", header: "Sản phẩm", sortable: true, cell: (p) => <CellStack title={p.name} secondary={p.sku} /> },
  { key: "state", header: "Tình trạng", value: (p) => (p.stock ? "Còn hàng" : "Hết hàng"), cell: (p) => <Badge tone={p.stock ? "emerald" : "rose"}>{p.stock ? "Còn hàng" : "Hết hàng"}</Badge> },
  { key: "stock", header: "Tồn kho", sortable: true, numeric: true },
];

export default function DataTableCells() {
  return <DataTable label="Sản phẩm" rows={PRODUCTS} columns={COLUMNS} getRowId={(p) => p.sku} />;
}
