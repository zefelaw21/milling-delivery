import { useEffect, useState } from 'react';
import { Link2, Plus, Trash2, Edit3, Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import api from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { getIngredientImageSrc, getProductImageSrc } from '../../utils/productArt';
import CompactSelect from '../../components/CompactSelect';

const EMPTY_FORM = {
  name: '',
  nameAm: '',
  category: 'shiro',
  description: '',
  descriptionAm: '',
  minTotalKg: 1,
  maxTotalKg: 200,
  isAvailable: true,
};

export default function AdminProductsPage() {
  const { t, tGroup, localizedText } = useLanguage();
  const [products, setProducts] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [mappings, setMappings] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [linkForm, setLinkForm] = useState({
    ingredientId: '',
    minQuantityKg: 0.5,
    maxQuantityKg: 100,
    recommendedRatioPercent: 30,
    isMixable: true,
    isDefault: false,
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [pRes, iRes] = await Promise.all([
      api.get('/products?includeInactive=true'),
      api.get('/ingredients'),
    ]);
    setProducts(pRes.data.data || []);
    setIngredients(iRes.data.data || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const loadMappings = async (product) => {
    setSelectedProduct(product);
    const res = await api.get(`/product-ingredients/product/${product._id}`);
    setMappings(res.data.data || []);
  };

  const toggleProductDropdown = async (product) => {
    if (selectedProduct?._id === product._id) {
      setSelectedProduct(null);
      setMappings([]);
      return;
    }
    await loadMappings(product);
  };

  const openAddModal = () => {
    setEditingId(null);
    setImageFile(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (p) => {
    setEditingId(p._id);
    setImageFile(null);
    setForm({
      name: p.name,
      nameAm: p.nameAm || '',
      category: p.category,
      description: p.description || '',
      descriptionAm: p.descriptionAm || '',
      minTotalKg: p.minTotalKg,
      maxTotalKg: p.maxTotalKg,
      isAvailable: p.isAvailable,
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setImageFile(null);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);

      if (editingId) {
        await api.put(`/products/${editingId}`, fd);
        setMessage(t('productUpdatedMsg'));
      } else {
        await api.post('/products', fd);
        setMessage(t('productCreatedMsg'));
      }
      closeModal();
      setForm(EMPTY_FORM);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAssignIngredient = async (e) => {
    e.preventDefault();
    if (!selectedProduct || !linkForm.ingredientId) return;
    setError('');
    try {
      await api.post('/product-ingredients', {
        productId: selectedProduct._id,
        ...linkForm,
        minQuantityKg: Number(linkForm.minQuantityKg),
        maxQuantityKg: Number(linkForm.maxQuantityKg),
        recommendedRatioPercent: Number(linkForm.recommendedRatioPercent),
      });
      setMessage(t('ingredientLinkedMsg'));
      loadMappings(selectedProduct);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveMapping = async (mappingId) => {
    await api.delete(`/product-ingredients/${mappingId}`);
    loadMappings(selectedProduct);
    loadAll();
  };

  const handleDeleteProduct = async (id) => {
    await api.delete(`/products/${id}`);
    if (selectedProduct?._id === id) {
      setSelectedProduct(null);
      setMappings([]);
    }
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-espresso">{t('productsConfigTitle')}</h1>
          <p className="text-xs text-stone-500">{t('productsConfigSubtitle')}</p>
        </div>
        <button type="button" onClick={openAddModal} className="btn-primary text-xs">
          <Plus className="h-3.5 w-3.5" /> {t('addNewProductHeading')}
        </button>
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}

      {/* Product List + Inline Dropdown Ingredient Mapping */}
      <div className="surface-card divide-y divide-stone-100 overflow-hidden">
        {products.map((p) => {
          const isOpen = selectedProduct?._id === p._id;
          const displayName = localizedText(p.name, p.nameAm);
          return (
            <div key={p._id}>
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={getProductImageSrc(p)}
                    alt={displayName}
                    className="h-12 w-12 shrink-0 rounded-xl border border-stone-200 object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-espresso">
                      {displayName}{' '}
                      {p.nameAm && p.name !== p.nameAm && displayName !== p.nameAm
                        ? `(${p.nameAm})`
                        : ''}
                    </p>
                    <p className="text-xs text-stone-500">
                      {tGroup('productCategories', p.category)} •{' '}
                      {t('ingredientsLinkedCount', { count: p.compatibleIngredientCount || 0 })} •{' '}
                      {p.isAvailable ? t('availableLabel') : t('unavailableLabel')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleProductDropdown(p)}
                    className={`btn-secondary px-3 py-1.5 text-xs ${
                      isOpen ? 'border-wheat-600 bg-wheat-50 text-wheat-900' : ''
                    }`}
                  >
                    <Link2 className="h-3.5 w-3.5" /> {t('ingredientsBtn')}
                    {isOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="rounded-full p-2 hover:bg-stone-100"
                    title={t('editProductHeading')}
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p._id)}
                    className="rounded-full p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Inline Dropdown of Compatible Ingredients for this Product */}
              {isOpen && (
                <div className="space-y-4 border-t border-stone-200/80 bg-stone-50/80 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-espresso">
                      {t('compatibleIngredientsFor', { name: displayName })}
                    </h3>
                    <button
                      type="button"
                      onClick={() => toggleProductDropdown(p)}
                      className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-100"
                    >
                      {t('close')} <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <form onSubmit={handleAssignIngredient} className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                    <CompactSelect
                      value={linkForm.ingredientId}
                      onChange={(val) => setLinkForm({ ...linkForm, ingredientId: val })}
                      className="sm:col-span-2"
                      options={[
                        { value: '', label: t('selectIngredientPlaceholder') },
                        ...ingredients.map((i) => ({
                          value: i._id,
                          label: `${localizedText(i.name, i.nameAm)} (${i.pricePerKg} ${t('etb')}/${t('kg')})`,
                        })),
                      ]}
                    />
                    <input
                      type="number"
                      step="0.5"
                      placeholder={t('minKgPlaceholder')}
                      value={linkForm.minQuantityKg}
                      onChange={(e) => setLinkForm({ ...linkForm, minQuantityKg: e.target.value })}
                      className="input-field"
                    />
                    <input
                      type="number"
                      step="1"
                      placeholder={t('maxKgPlaceholder')}
                      value={linkForm.maxQuantityKg}
                      onChange={(e) => setLinkForm({ ...linkForm, maxQuantityKg: e.target.value })}
                      className="input-field"
                    />
                    <button type="submit" className="btn-amber justify-center text-xs">
                      <Check className="h-3.5 w-3.5" /> {t('assignBtn')}
                    </button>
                  </form>

                  {mappings.length === 0 ? (
                    <p className="rounded-xl bg-white p-3 text-center text-xs text-stone-500">
                      {t('noIngredientsLinkedYet', { name: displayName })}
                    </p>
                  ) : (
                    <div className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
                      {mappings.map((m) => (
                        <div
                          key={m._id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <img
                              src={getIngredientImageSrc(m.ingredient)}
                              alt={m.ingredient?.name}
                              className="h-8 w-8 shrink-0 rounded-lg border border-stone-200 object-cover"
                            />
                            <div>
                              <span className="font-bold text-espresso">
                                {localizedText(m.ingredient?.name, m.ingredient?.nameAm)}
                              </span>{' '}
                              <span className="text-stone-400 tabular-nums">
                                ({m.minQuantityKg}–{m.maxQuantityKg} {t('kg')})
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveMapping(m._id)}
                            className="font-semibold text-red-600 hover:underline"
                          >
                            {t('removeIngredient')}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add / Edit Product Popup Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg space-y-3.5 overflow-y-auto rounded-3xl bg-white p-5 shadow-elevated sm:p-6"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-base font-extrabold text-espresso">
                {editingId ? t('editProductHeading') : t('addNewProductHeading')}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 hover:text-espresso"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder={t('nameEnPlaceholder')}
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

            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder={t('categoryPlaceholder')}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              />
              <input
                type="number"
                step="0.5"
                placeholder={t('minKgPlaceholder')}
                value={form.minTotalKg}
                onChange={(e) => setForm({ ...form, minTotalKg: e.target.value })}
                className="input-field"
              />
              <input
                type="number"
                step="1"
                placeholder={t('maxKgPlaceholder')}
                value={form.maxTotalKg}
                onChange={(e) => setForm({ ...form, maxTotalKg: e.target.value })}
                className="input-field"
              />
            </div>

            <textarea
              rows={2}
              placeholder={t('descriptionEnPlaceholder')}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
            />
            <textarea
              rows={2}
              placeholder={t('descriptionAmPlaceholder')}
              value={form.descriptionAm}
              onChange={(e) => setForm({ ...form, descriptionAm: e.target.value })}
              className="input-field"
            />

            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="text-xs text-stone-500"
            />

            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.isAvailable}
                onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
              />
              {t('availableForCustomerOrders')}
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeModal} className="btn-secondary text-xs">
                {t('cancelBtn')}
              </button>
              <button type="submit" className="btn-primary text-xs">
                <Plus className="h-3.5 w-3.5" /> {editingId ? t('saveChanges') : t('createProductBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
