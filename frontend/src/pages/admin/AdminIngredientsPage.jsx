import { useEffect, useState, useCallback } from 'react';
import { PackagePlus, Plus, Trash2, Edit3, AlertTriangle, X } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useRealtimeRefresh, useAutoReadNotifications } from '../../context/SocketContext';
import { getIngredientImageSrc } from '../../utils/productArt';
import CompactSelect from '../../components/CompactSelect';

const INVENTORY_REALTIME_EVENTS = [
  'inventory:updated',
  'order:created',
  'order:updated',
  'payment:updated',
  'admin:alert',
];

const EMPTY_FORM = {
  name: '',
  nameAm: '',
  sku: '',
  category: 'grain',
  origin: '',
  pricePerKg: 100,
  grindingPricePerKg: 10,
  stockKg: 100,
  minStockLevelKg: 25,
  isAvailable: true,
};

export default function AdminIngredientsPage() {
  const { t, tGroup, localizedText } = useLanguage();
  const [ingredients, setIngredients] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [activeTab, setActiveTab] = useState('ingredients');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState(50);
  const [restockReason, setRestockReason] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    const [ingRes, txRes] = await Promise.all([
      api.get('/ingredients?includeInactive=true'),
      api.get('/ingredients/transactions?limit=15'),
    ]);
    setIngredients(ingRes.data.data || []);
    setTransactions(txRes.data.data || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeRefresh(INVENTORY_REALTIME_EVENTS, loadData);
  useAutoReadNotifications({ types: ['low_stock_alert'] });

  const openAddModal = () => {
    setEditingId(null);
    setImageFile(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (ing) => {
    setEditingId(ing._id);
    setImageFile(null);
    setForm({
      name: ing.name,
      nameAm: ing.nameAm || '',
      sku: ing.sku || '',
      category: ing.category,
      origin: ing.origin || '',
      pricePerKg: ing.pricePerKg,
      grindingPricePerKg: ing.grindingPricePerKg ?? 10,
      stockKg: ing.stockKg,
      minStockLevelKg: ing.minStockLevelKg,
      isAvailable: ing.isAvailable,
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setImageFile(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);

      if (editingId) {
        await api.put(`/ingredients/${editingId}`, fd);
        setMessage(t('ingredientUpdatedMsg'));
      } else {
        await api.post('/ingredients', fd);
        setMessage(t('ingredientCreatedMsg'));
      }
      closeModal();
      setForm(EMPTY_FORM);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const openRestockModal = (ing) => {
    setRestockTarget(ing);
    setRestockReason(t('defaultRestockReason'));
  };

  const handleRestock = async (e) => {
    e.preventDefault();
    if (!restockTarget) return;
    setError('');
    try {
      await api.post(`/ingredients/${restockTarget._id}/stock`, {
        type: 'restock',
        quantityKg: Number(restockQty),
        reason: restockReason || t('defaultRestockReason'),
      });
      setMessage(
        t('restockedMsg', {
          name: localizedText(restockTarget.name, restockTarget.nameAm),
          qty: restockQty,
        })
      );
      setRestockTarget(null);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('grainsInventoryTitle')}</h1>
          <p className="text-xs text-stone-500">{t('grainsInventorySubtitle')}</p>
        </div>
        <button type="button" onClick={openAddModal} className="btn-primary text-xs">
          <Plus className="h-3.5 w-3.5" /> {t('addGrainSpiceHeading')}
        </button>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}

      <div className="space-y-4">
        {/* Tab Switcher: Ingredients vs Inventory Movements */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-card">
          <button
            type="button"
            onClick={() => setActiveTab('ingredients')}
            className={`flex-1 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:flex-initial ${
              activeTab === 'ingredients'
                ? 'bg-espresso text-white shadow-sm'
                : 'text-stone-600 hover:bg-stone-50 hover:text-espresso'
            }`}
          >
            {t('ingredientsTab', { count: ingredients.length })}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('movements')}
            className={`flex-1 rounded-xl px-4 py-2 text-xs font-extrabold transition sm:flex-initial ${
              activeTab === 'movements'
                ? 'bg-espresso text-white shadow-sm'
                : 'text-stone-600 hover:bg-stone-50 hover:text-espresso'
            }`}
          >
            {t('movementsTab', { count: transactions.length })}
          </button>
        </div>

        {activeTab === 'ingredients' ? (
          <>
            {/* Mobile Ingredients Cards */}
            <div className="space-y-3 md:hidden">
              {ingredients.map((ing) => {
                const displayName = localizedText(ing.name, ing.nameAm);
                return (
                  <div key={ing._id} className="surface-card space-y-3 p-4 text-xs">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={getIngredientImageSrc(ing)}
                          alt={displayName}
                          className="h-12 w-12 shrink-0 rounded-xl border border-stone-200 object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-espresso">
                            {displayName}{' '}
                            {ing.nameAm && ing.name !== ing.nameAm && displayName !== ing.nameAm
                              ? `(${ing.nameAm})`
                              : ''}
                          </p>
                          <p className="text-[11px] text-stone-400">
                            {tGroup('ingredientCategories', ing.category)} •{' '}
                            {ing.origin || t('footerLocation')}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <p className="font-extrabold text-espresso">
                          {ing.pricePerKg} {t('etb')}/{t('kg')}
                        </p>
                        <p className="text-[11px] text-wheat-700">
                          {t('grindLabel')}: {ing.grindingPricePerKg ?? 10} {t('etb')}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5">
                      <span
                        className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                          ing.isLowStock ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {ing.isLowStock && <AlertTriangle className="h-3.5 w-3.5" />}
                        {ing.availableKg} {t('kg')} {t('availShort')} ({t('minShort')}{' '}
                        {ing.minStockLevelKg} {t('kg')})
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openRestockModal(ing)}
                          className="btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          <PackagePlus className="h-3 w-3 text-wheat-700" /> {t('restockBtn')}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(ing)}
                          className="rounded-full p-1.5 hover:bg-stone-100"
                          title={t('editIngredientHeading')}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete(`/ingredients/${ing._id}`);
                            loadData();
                          }}
                          className="rounded-full p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Ingredients Table */}
            <div className="surface-card hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-100 bg-stone-50 text-stone-500">
                  <tr>
                    <th className="px-4 py-3">{t('colIngredient')}</th>
                    <th className="px-4 py-3">{t('colPricePerKg')}</th>
                    <th className="px-4 py-3">{t('colStockAvailRes')}</th>
                    <th className="px-4 py-3">{t('colMinAlert')}</th>
                    <th className="px-4 py-3 text-right">{t('colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {ingredients.map((ing) => {
                    const displayName = localizedText(ing.name, ing.nameAm);
                    return (
                      <tr key={ing._id} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={getIngredientImageSrc(ing)}
                              alt={displayName}
                              className="h-10 w-10 shrink-0 rounded-lg border border-stone-200 object-cover"
                            />
                            <div>
                              <p className="font-bold text-espresso">
                                {displayName}{' '}
                                {ing.nameAm && ing.name !== ing.nameAm && displayName !== ing.nameAm
                                  ? `(${ing.nameAm})`
                                  : ''}
                              </p>
                              <p className="text-[11px] text-stone-400">
                                {tGroup('ingredientCategories', ing.category)} •{' '}
                                {ing.origin || t('footerLocation')}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <p className="font-bold">
                            {ing.pricePerKg} {t('etb')}
                          </p>
                          <p className="text-[11px] text-wheat-700">
                            {t('grindLabel')}: {ing.grindingPricePerKg ?? 10} {t('etb')}/{t('kg')}
                          </p>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              ing.isLowStock ? 'text-red-600' : 'text-emerald-700'
                            }`}
                          >
                            {ing.isLowStock && <AlertTriangle className="h-3.5 w-3.5" />}
                            {ing.availableKg} {t('kg')}
                          </span>{' '}
                          <span className="text-[11px] text-stone-400">
                            ({t('resShort')}: {ing.reservedKg} {t('kg')})
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {ing.minStockLevelKg} {t('kg')}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openRestockModal(ing)}
                              className="btn-secondary px-2.5 py-1 text-[11px]"
                            >
                              <PackagePlus className="h-3 w-3 text-wheat-700" /> {t('restockBtn')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(ing)}
                              className="rounded-full p-1.5 hover:bg-stone-100"
                              title={t('editIngredientHeading')}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await api.delete(`/ingredients/${ing._id}`);
                                loadData();
                              }}
                              className="rounded-full p-1.5 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          /* Inventory Transaction Ledger */
          <div className="surface-card p-5">
            <h3 className="mb-3 text-sm font-extrabold text-espresso">
              {t('recentInventoryMovements')}
            </h3>
            {transactions.length === 0 ? (
              <p className="rounded-xl bg-stone-50 p-6 text-center text-xs text-stone-500">
                {t('noMovementsYet')}
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {transactions.map((tx) => (
                  <div
                    key={tx._id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-stone-50 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <span className="font-bold uppercase text-wheat-800">
                        {tGroup('txTypeLabels', tx.type)}
                      </span>{' '}
                      •{' '}
                      <span className="font-semibold text-espresso">
                        {localizedText(tx.ingredient?.name, tx.ingredient?.nameAm)}
                      </span>
                      {tx.order?.orderNumber && (
                        <span className="text-stone-400"> ({tx.order.orderNumber})</span>
                      )}
                      <p className="text-[11px] text-stone-500">{tx.reason}</p>
                    </div>
                    <span className="shrink-0 font-extrabold tabular-nums">
                      {tx.quantityKg > 0 ? `+${tx.quantityKg}` : tx.quantityKg} {t('kg')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Grain / Spice Popup Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg space-y-3.5 overflow-y-auto rounded-3xl bg-white p-5 shadow-elevated sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-espresso">
                {editingId ? t('editIngredientHeading') : t('addGrainSpiceHeading')}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-espresso"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder={t('ingredientNameEnPlaceholder')}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
              />
              <input
                type="text"
                placeholder={t('nameAmPlaceholder')}
                value={form.nameAm}
                onChange={(e) => setForm({ ...form, nameAm: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <CompactSelect
                value={form.category}
                onChange={(val) => setForm({ ...form, category: val })}
                options={[
                  { value: 'legume', label: tGroup('ingredientCategories', 'legume') },
                  { value: 'grain', label: tGroup('ingredientCategories', 'grain') },
                  { value: 'spice', label: tGroup('ingredientCategories', 'spice') },
                  { value: 'seed', label: tGroup('ingredientCategories', 'seed') },
                  { value: 'other', label: tGroup('ingredientCategories', 'other') },
                ]}
              />
              <input
                type="text"
                placeholder={t('originPlaceholder')}
                value={form.origin}
                onChange={(e) => setForm({ ...form, origin: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('grainEtbPerKgLabel')}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={form.pricePerKg}
                  onChange={(e) => setForm({ ...form, pricePerKg: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('grindingEtbPerKgLabel')}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={form.grindingPricePerKg}
                  onChange={(e) => setForm({ ...form, grindingPricePerKg: e.target.value })}
                  className="input-field"
                />
              </div>
              {!editingId && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-600">
                    {t('initialKgLabel')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.stockKg}
                    onChange={(e) => setForm({ ...form, stockKg: e.target.value })}
                    className="input-field"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600">
                  {t('lowAlertKgLabel')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.minStockLevelKg}
                  onChange={(e) => setForm({ ...form, minStockLevelKg: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="text-xs text-stone-500"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeModal} className="btn-secondary text-xs">
                {t('cancelBtn')}
              </button>
              <button type="submit" className="btn-primary text-xs">
                <Plus className="h-3.5 w-3.5" /> {editingId ? t('saveChanges') : t('addIngredientBtn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleRestock} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-elevated space-y-4">
            <h3 className="text-base font-extrabold text-espresso">
              {t('restockModalTitle', {
                name: localizedText(restockTarget.name, restockTarget.nameAm),
              })}
            </h3>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('addQuantityKgLabel')}
              </label>
              <input
                type="number"
                required
                min={0.5}
                step="0.5"
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600">
                {t('reasonBatchNoteLabel')}
              </label>
              <input
                type="text"
                value={restockReason}
                onChange={(e) => setRestockReason(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRestockTarget(null)} className="btn-secondary text-xs">
                {t('cancelBtn')}
              </button>
              <button type="submit" className="btn-amber text-xs">
                {t('confirmRestockBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
