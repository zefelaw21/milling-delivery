import { createContext, useContext, useEffect, useState } from 'react';

const OrderBuilderContext = createContext(null);

export function OrderBuilderProvider({ children }) {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedItems, setSelectedItems] = useState([]); // [{ ingredient, mapping, quantityKg }]
  const [grindingServiceId, setGrindingServiceId] = useState('');
  const [preparationCodes, setPreparationCodes] = useState([]);
  const [customerNotes, setCustomerNotes] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState({
    latitude: Number(import.meta.env.VITE_MILL_LATITUDE) || 9.0054,
    longitude: Number(import.meta.env.VITE_MILL_LONGITUDE) || 38.7636,
    addressText:
      localStorage.getItem('mill_lang') === 'am' ? 'ቦሌ፣ አዲስ አበባ' : 'Bole, Addis Ababa',
    additionalDetails: '',
    contactPhone: '',
  });

  const chooseProduct = (product, defaultMappings = [], defaultGrindingId = '') => {
    setSelectedProduct(product);
    const defaults = defaultMappings
      .filter((m) => m.isDefault && m.ingredient?.availableKg > 0)
      .map((m) => ({
        ingredient: m.ingredient,
        mapping: m,
        quantityKg: Math.max(m.minQuantityKg || 1, 1),
      }));
    setSelectedItems(defaults);
    setGrindingServiceId(defaultGrindingId);
    const reqCodes = (product?.preparationOptions || [])
      .filter((opt) => opt.isRequired)
      .map((opt) => opt.code);
    setPreparationCodes(reqCodes);
  };

  const addOrUpdateIngredient = (mappingEntry, quantityKg) => {
    const ingId = mappingEntry.ingredient._id;
    setSelectedItems((prev) => {
      const exists = prev.find((it) => it.ingredient._id === ingId);
      if (exists) {
        return prev.map((it) =>
          it.ingredient._id === ingId ? { ...it, quantityKg } : it
        );
      }
      return [
        ...prev,
        {
          ingredient: mappingEntry.ingredient,
          mapping: mappingEntry,
          quantityKg,
        },
      ];
    });
  };

  const removeIngredient = (ingredientId) => {
    setSelectedItems((prev) => prev.filter((it) => it.ingredient._id !== ingredientId));
  };

  const togglePreparationCode = (code, isRequired) => {
    if (isRequired) return;
    setPreparationCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const resetBuilder = () => {
    setSelectedProduct(null);
    setSelectedItems([]);
    setGrindingServiceId('');
    setPreparationCodes([]);
    setCustomerNotes('');
  };

  useEffect(() => {
    const onLoggedOut = () => {
      setSelectedProduct(null);
      setSelectedItems([]);
      setGrindingServiceId('');
      setPreparationCodes([]);
      setCustomerNotes('');
      setDeliveryLocation((prev) => ({
        ...prev,
        additionalDetails: '',
        contactPhone: '',
      }));
    };
    window.addEventListener('mill:logged_out', onLoggedOut);
    return () => window.removeEventListener('mill:logged_out', onLoggedOut);
  }, []);

  const totalQuantityKg = Number(
    selectedItems.reduce((sum, it) => sum + Number(it.quantityKg || 0), 0).toFixed(2)
  );

  const ingredientCost = Number(
    selectedItems
      .reduce((sum, it) => sum + Number(it.quantityKg || 0) * Number(it.ingredient.pricePerKg || 0), 0)
      .toFixed(2)
  );

  return (
    <OrderBuilderContext.Provider
      value={{
        selectedProduct,
        selectedItems,
        grindingServiceId,
        setGrindingServiceId,
        preparationCodes,
        togglePreparationCode,
        customerNotes,
        setCustomerNotes,
        deliveryLocation,
        setDeliveryLocation,
        chooseProduct,
        addOrUpdateIngredient,
        removeIngredient,
        resetBuilder,
        totalQuantityKg,
        ingredientCost,
      }}
    >
      {children}
    </OrderBuilderContext.Provider>
  );
}

export const useOrderBuilder = () => useContext(OrderBuilderContext);
