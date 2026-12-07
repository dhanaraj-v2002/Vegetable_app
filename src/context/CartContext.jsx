import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { calculateTotals } from '../lib/formatters';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'vvm_cart_v1';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = useCallback((veg) => {
    if (!veg || veg.stock_qty <= 0) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.id === veg.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + 1, veg.stock_qty);
        return prev.map((i) =>
          i.id === veg.id
            ? {
                ...i,
                price: Number(veg.price),
                stock_qty: veg.stock_qty,
                quantity: nextQty,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          id: veg.id,
          name_en: veg.name_en,
          name_ta: veg.name_ta,
          price: Number(veg.price),
          unit: veg.unit,
          image_url: veg.image_url,
          stock_qty: veg.stock_qty,
          quantity: 1,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((vegId, delta) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.id !== vegId) return item;
          const nextQty = Math.min(item.quantity + delta, item.stock_qty);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((vegId) => {
    setItems((prev) => prev.filter((item) => item.id !== vegId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const syncWithCatalog = useCallback((vegetables) => {
    if (!Array.isArray(vegetables) || vegetables.length === 0) return;
    const vegMap = new Map(vegetables.map((v) => [v.id, v]));
    setItems((prev) =>
      prev
        .map((item) => {
          const live = vegMap.get(item.id);
          if (!live || !live.is_active || live.stock_qty <= 0) return null;
          return {
            ...item,
            name_en: live.name_en,
            name_ta: live.name_ta,
            price: Number(live.price),
            unit: live.unit,
            image_url: live.image_url,
            stock_qty: live.stock_qty,
            quantity: Math.min(item.quantity, live.stock_qty),
          };
        })
        .filter(Boolean)
    );
  }, []);

  const totals = useMemo(() => calculateTotals(items), [items]);
  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        setIsOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        syncWithCatalog,
        itemCount,
        ...totals,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
