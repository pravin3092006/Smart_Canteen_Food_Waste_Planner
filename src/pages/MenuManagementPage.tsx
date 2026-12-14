import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye, X } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type { MenuItem, PerishabilityLevel } from '../../shared/types';

export const MenuManagementPage: React.FC = () => {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [error, setError] = useState('');

  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [detailItem, setDetailItem] = useState<MenuItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);

  const loadItems = async () => {
    setLoading(true);
    try {
      const data = await apiGet<MenuItem[]>('/api/menu');
      setItems(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const categories = ['ALL', ...Array.from(new Set(items.map((i) => i.category)))];
  const filtered = items.filter((i) => {
    if (categoryFilter !== 'ALL' && i.category !== categoryFilter) return false;
    if (
      search &&
      !i.item_name.toLowerCase().includes(search.toLowerCase()) &&
      !i.item_id.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const openAdd = () => {
    setIsNew(true);
    setEditingItem({
      item_id: `ITM-${String(items.length + 1).padStart(2, '0')}`,
      item_name: '',
      category: 'South Indian',
      unit_cost: 20,
      selling_price: 45,
      shelf_life_hours: 4,
      perishability_level: 'HIGH',
      shortage_penalty: 15,
      preparation_unit: 'plates',
      is_active: 1,
      is_illustrative: 0,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setError('');
    try {
      if (isNew) {
        await apiSend('/api/menu', 'POST', editingItem);
      } else {
        await apiSend(`/api/menu/${editingItem.item_id}`, 'PUT', editingItem);
      }
      setEditingItem(null);
      await loadItems();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiSend(`/api/menu/${deleteTarget.item_id}`, 'DELETE');
      setDeleteTarget(null);
      await loadItems();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Menu Item &amp; Cost Matrix</h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage unit costs, selling prices, shelf-life limits, perishability, and shortage
            penalties. Sample seed items are marked Illustrative.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg w-48 focus:outline-none focus:border-sky-500"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </select>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Menu Item</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Item ID</th>
                <th className="py-3 px-4">Item Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Unit Cost</th>
                <th className="py-3 px-4 text-right">Selling Price</th>
                <th className="py-3 px-4 text-right">Shortage Penalty</th>
                <th className="py-3 px-4 text-right">Shelf Life</th>
                <th className="py-3 px-4">Perishability</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 text-xs">
                    Loading menu items...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500 text-xs">
                    No matching menu items found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.item_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">
                      {item.item_id}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{item.item_name}</div>
                      <div className="text-xs text-slate-500">
                        Unit: {item.preparation_unit}
                        {item.is_illustrative ? ' · Illustrative Sample' : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{item.category}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular">₹{item.unit_cost}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular">₹{item.selling_price}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-amber-700">
                      ₹{item.shortage_penalty}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      {item.shelf_life_hours}h
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          item.perishability_level === 'HIGH'
                            ? 'text-red-700 font-medium'
                            : item.perishability_level === 'MEDIUM'
                            ? 'text-amber-700 font-medium'
                            : 'text-emerald-700 font-medium'
                        }
                      >
                        {item.perishability_level}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={item.is_active ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                        {item.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setDetailItem(item)}
                          className="p-1.5 text-slate-500 hover:text-sky-700 rounded hover:bg-slate-100"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setIsNew(false);
                            setEditingItem(item);
                          }}
                          className="p-1.5 text-slate-500 hover:text-sky-700 rounded hover:bg-slate-100"
                          title="Edit Item"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item)}
                          className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50"
                          title="Delete Item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {isNew ? 'Add Menu Item' : `Edit ${editingItem.item_name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="block">
                <span className="font-medium text-slate-700">Item ID</span>
                <input
                  required
                  disabled={!isNew}
                  value={editingItem.item_id || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, item_id: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg disabled:bg-slate-50"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Item Name</span>
                <input
                  required
                  value={editingItem.item_name || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, item_name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Category</span>
                <input
                  required
                  value={editingItem.category || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Preparation Unit</span>
                <input
                  required
                  value={editingItem.preparation_unit || 'plates'}
                  onChange={(e) => setEditingItem({ ...editingItem, preparation_unit: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Unit Cost (₹)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={editingItem.unit_cost ?? 0}
                  onChange={(e) => setEditingItem({ ...editingItem, unit_cost: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Selling Price (₹)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={editingItem.selling_price ?? 0}
                  onChange={(e) => setEditingItem({ ...editingItem, selling_price: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Shortage Penalty (₹)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={editingItem.shortage_penalty ?? 0}
                  onChange={(e) => setEditingItem({ ...editingItem, shortage_penalty: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Shelf-Life (Hours)</span>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={editingItem.shelf_life_hours ?? 4}
                  onChange={(e) => setEditingItem({ ...editingItem, shelf_life_hours: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Perishability</span>
                <select
                  value={editingItem.perishability_level || 'HIGH'}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      perishability_level: e.target.value as PerishabilityLevel,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Status</span>
                <select
                  value={editingItem.is_active ?? 1}
                  onChange={(e) => setEditingItem({ ...editingItem, is_active: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value={1}>Active</option>
                  <option value={0}>Inactive</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
              >
                Save Menu Item
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">{detailItem.item_name}</h3>
              <button onClick={() => setDetailItem(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-slate-700">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Item Code</span>
                <span className="font-mono-tabular">{detailItem.item_id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Category</span>
                <span>{detailItem.category}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Gross Margin per Unit</span>
                <span className="font-mono-tabular text-emerald-700">
                  ₹{(detailItem.selling_price - detailItem.unit_cost).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Underage Cost (Cu)</span>
                <span className="font-mono-tabular">
                  ₹{(detailItem.selling_price - detailItem.unit_cost + detailItem.shortage_penalty).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Food Safety Shelf-Life</span>
                <span className="font-mono-tabular">
                  {detailItem.shelf_life_hours} hours ({detailItem.perishability_level})
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Data Provenance</span>
                <span>{detailItem.is_illustrative ? 'Illustrative Sample' : 'Manager Added'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-sm p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">Confirm Deletion</h3>
            <p className="text-xs text-slate-600">
              Delete <strong>{deleteTarget.item_name}</strong> ({deleteTarget.item_id})? Associated
              daily records for this item will also be removed.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                Delete Item
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
