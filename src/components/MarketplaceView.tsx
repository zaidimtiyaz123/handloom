import React, { useState } from 'react';
import {
  ShoppingBag, QrCode, Sparkles, X, Search, Palette,
  ArrowRight, ShoppingCart, CheckCircle2, Info
} from 'lucide-react';
import { SAMPLE_PRODUCTS, SAMPLE_ORDERS } from '../data/products';
import { MarketplaceProduct, Order, User } from '../types';
import { StorageRepo } from '../services/storage';
import { SareeImage } from './SareeImage';

interface MarketplaceViewProps {
  currentUser: User | null;
  onOpenVerification: (code: string) => void;
  onCustomizeInStudio?: (product: MarketplaceProduct) => void;
  onOpenClientDesignerHub?: () => void;
}

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  currentUser,
  onOpenVerification,
  onCustomizeInStudio,
  onOpenClientDesignerHub,
}) => {
  const [orders, setOrders] = useState<Order[]>(SAMPLE_ORDERS);
  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');
  const [selectedProductForOrder, setSelectedProductForOrder] = useState<MarketplaceProduct | null>(null);
  const [customNotes, setCustomNotes] = useState('');
  const [orderSuccessMsg, setOrderSuccessMsg] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [priceFilter, setPriceFilter] = useState<'all' | 'under25k' | '25k-40k' | 'above40k'>('all');

  const [cartItems, setCartItems] = useState<{ product: MarketplaceProduct; qty: number }[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const handleAddToCart = (product: MarketplaceProduct) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) => (item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...prev, { product, qty: 1 }];
    });
    setIsCartOpen(true);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForOrder) return;

    const newOrder: Order = {
      id: 'ORD-' + Date.now().toString().slice(-6),
      productId: selectedProductForOrder.id,
      productName: selectedProductForOrder.name,
      artisanName: selectedProductForOrder.artisanName,
      customerName: currentUser?.name || 'Local Visitor',
      customerEmail: currentUser?.email || 'not-signed-in',
      priceInr: selectedProductForOrder.priceInr,
      status: 'Placed',
      orderDate: new Date().toISOString().slice(0, 10),
      estimatedDelivery: 'To be confirmed',
      colorChosen: selectedProductForOrder.colorName || 'Catalog Colourway',
      customNotes: customNotes.trim() || 'Local preview order request',
    };

    setOrders((prev) => [newOrder, ...prev]);
    await StorageRepo.saveOrder(newOrder);

    setSelectedProductForOrder(null);
    setCustomNotes('');
    setActiveTab('orders');
    setOrderSuccessMsg(`Preview order ${newOrder.id} saved locally in your browser.`);
    setTimeout(() => setOrderSuccessMsg(''), 6000);
  };

  const handleCheckoutCart = async () => {
    if (cartItems.length === 0) return;
    const newOrders: Order[] = cartItems.map((item, idx) => ({
      id: `ORD-${Date.now().toString().slice(-5)}-${idx + 1}`,
      productId: item.product.id,
      productName: item.product.name,
      artisanName: item.product.artisanName,
      customerName: currentUser?.name || 'Local Visitor',
      customerEmail: currentUser?.email || 'not-signed-in',
      priceInr: item.product.priceInr * item.qty,
      status: 'Placed',
      orderDate: new Date().toISOString().slice(0, 10),
      estimatedDelivery: 'To be confirmed',
      colorChosen: item.product.colorName || 'Catalog Colourway',
      customNotes: `Local preview cart request (${item.qty} pcs). No real payment processed.`,
    }));

    setOrders((prev) => [...newOrders, ...prev]);
    for (const ord of newOrders) {
      await StorageRepo.saveOrder(ord);
    }
    setCartItems([]);
    setIsCartOpen(false);
    setActiveTab('orders');
    setOrderSuccessMsg(`${newOrders.length} preview order(s) saved locally. No payment was charged.`);
    setTimeout(() => setOrderSuccessMsg(''), 6000);
  };

  const filteredProducts = SAMPLE_PRODUCTS.filter((prod) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      prod.name.toLowerCase().includes(q) ||
      prod.fabric.toLowerCase().includes(q) ||
      prod.region.toLowerCase().includes(q) ||
      prod.artisanName.toLowerCase().includes(q);
    const matchesRegion = selectedRegion === 'All' || prod.region.includes(selectedRegion);
    const matchesPrice =
      priceFilter === 'all' ||
      (priceFilter === 'under25k' && prod.priceInr < 25000) ||
      (priceFilter === '25k-40k' && prod.priceInr >= 25000 && prod.priceInr <= 40000) ||
      (priceFilter === 'above40k' && prod.priceInr > 40000);
    return matchesSearch && matchesRegion && matchesPrice;
  });

  const cartTotal = cartItems.reduce((acc, item) => acc + item.product.priceInr * item.qty, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-[#E4D3B0]">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#4A1020] flex items-center gap-3">
            <ShoppingBag className="w-7 h-7 text-[#C9A24B] shrink-0" />
            <span>Sample Handloom Catalog</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6656] mt-1 max-w-2xl">
            Browse regional weave examples, inspect sample registry codes, or load any drape into Colour Studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1 bg-[#F5EBDD] p-1 rounded-xl border border-[#E4D3B0]">
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'products' ? 'bg-[#4A1020] text-[#E3C77E]' : 'text-[#7A6656]'
              }`}
            >
              Catalog ({filteredProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                activeTab === 'orders' ? 'bg-[#4A1020] text-[#E3C77E]' : 'text-[#7A6656]'
              }`}
            >
              Orders ({orders.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4 text-[#C9A24B]" />
            <span>Bag ({cartItems.reduce((acc, item) => acc + item.qty, 0)})</span>
          </button>
        </div>
      </div>

      {/* Honest Scope Banner */}
      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span>
          <strong>Sample Catalog Notice:</strong> Listings and prices below are illustrative entries for browsing and design customization. No live payment gateway, official Silk Mark certification, or real weaver payout is processed.
        </span>
      </div>

      {orderSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{orderSuccessMsg}</span>
          </div>
          <button type="button" onClick={() => setOrderSuccessMsg('')} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {activeTab === 'products' && (
        <div className="space-y-6">
          {onOpenClientDesignerHub && (
            <div className="bg-gradient-to-r from-[#4A1020] via-[#380C16] to-[#25070B] text-[#FAF5EE] p-5 rounded-2xl border border-[#C9A24B]/40 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[#E3C77E] text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-[#C9A24B]" />
                  <span>Custom Design Briefs</span>
                </div>
                <h2 className="font-serif text-lg sm:text-xl font-bold text-[#FAF5EE]">
                  Submit a custom saree design specification
                </h2>
                <p className="text-xs text-[#E4D3B0]/85 max-w-xl">
                  Use the Client & Designer Hub to draft a custom weave brief with an illustrative commission breakdown.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenClientDesignerHub}
                className="whitespace-nowrap px-4 py-2.5 rounded-xl bg-[#E3C77E] text-[#380C16] font-bold text-xs flex items-center gap-2 cursor-pointer shrink-0"
              >
                <span>Open Hub</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Filters */}
          <div className="bg-[#FAF5EE] p-4 rounded-2xl border border-[#E4D3B0] flex flex-col md:flex-row gap-3 text-xs">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#C9A24B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by weave, fabric, region, or weaver..."
                className="w-full bg-white border border-[#E4D3B0] rounded-xl pl-9 pr-3 py-2 text-xs text-[#2B1A14]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="bg-white border border-[#E4D3B0] rounded-xl px-3 py-2 text-xs font-semibold text-[#4A1020]"
              >
                <option value="All">All Clusters</option>
                <option value="Karnataka">Karnataka</option>
                <option value="Tamil Nadu">Tamil Nadu</option>
                <option value="Telangana">Telangana</option>
                <option value="Uttar Pradesh">Uttar Pradesh</option>
                <option value="Maharashtra">Maharashtra</option>
              </select>

              <select
                value={priceFilter}
                onChange={(e) => setPriceFilter(e.target.value as typeof priceFilter)}
                className="bg-white border border-[#E4D3B0] rounded-xl px-3 py-2 text-xs font-semibold text-[#4A1020]"
              >
                <option value="all">All Prices</option>
                <option value="under25k">Under ₹25,000</option>
                <option value="25k-40k">₹25,000 – ₹40,000</option>
                <option value="above40k">Above ₹40,000</option>
              </select>
            </div>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((prod) => (
              <div
                key={prod.id}
                className="bg-[#FAF5EE] rounded-2xl overflow-hidden border border-[#E4D3B0] shadow-sm flex flex-col hover:border-[#C9A24B] transition-all"
              >
                <div className="relative aspect-[3/4] w-full bg-[#EFE6D8] overflow-hidden">
                  <SareeImage
                    src={prod.imageUrl}
                    alt={prod.name}
                    designName={prod.name}
                    colorHex={prod.colorHex}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 bg-[#4A1020]/90 text-[#E3C77E] px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border border-[#C9A24B]/40">
                    {prod.code}
                  </div>
                  <div className="absolute top-3 right-3 bg-white/95 text-[#4A1020] px-2 py-0.5 rounded-md text-[10px] font-bold border border-[#E4D3B0]">
                    Sample Listing
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenVerification(prod.code)}
                    className="absolute bottom-3 right-3 bg-white/95 hover:bg-white text-[#4A1020] px-2.5 py-1.5 rounded-xl border border-[#C9A24B] shadow text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#C9A24B]" />
                    <span>Check Code</span>
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-base font-bold text-[#4A1020] leading-tight">
                        {prod.name}
                      </h3>
                      <span className="font-bold text-sm text-[#4A1020] whitespace-nowrap">
                        ₹{prod.priceInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-[#7A6656] mt-1">{prod.fabric}</p>
                    <p className="text-[11px] text-[#9A7422] font-semibold mt-0.5">
                      {prod.region} &bull; {prod.artisanName}
                    </p>
                    <p className="text-[11px] text-[#4A3B31] mt-2 leading-relaxed">
                      {prod.description}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[#E4D3B0]">
                    <div className="grid grid-cols-2 gap-2">
                      {prod.customizable && onCustomizeInStudio && (
                        <button
                          type="button"
                          onClick={() => onCustomizeInStudio(prod)}
                          className="py-2 px-2.5 rounded-xl bg-white text-[#4A1020] border border-[#C9A24B] hover:bg-[#F5EBDD] font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Palette className="w-3.5 h-3.5 text-[#C9A24B]" />
                          <span>Recolour</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleAddToCart(prod)}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer bg-[#4A1020] text-[#E3C77E] hover:bg-[#5A1428] ${
                          prod.customizable && onCustomizeInStudio ? '' : 'col-span-2'
                        }`}
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Add to Bag</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProductForOrder(prod)}
                      className="w-full py-1 text-center text-[11px] font-semibold text-[#7A6656] hover:text-[#4A1020] hover:underline cursor-pointer"
                    >
                      Save preview enquiry &rarr;
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-[#FAF5EE] rounded-2xl border border-[#E4D3B0] p-10 text-center space-y-2">
              <p className="font-serif text-lg font-bold text-[#4A1020]">No local preview orders yet</p>
              <p className="text-xs text-[#7A6656]">Orders placed in this browser session appear here.</p>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-[#FAF5EE] p-5 rounded-2xl border border-[#E4D3B0] space-y-2 text-xs">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#E3C77E] bg-[#380C16] px-2 py-0.5 rounded">{ord.id}</span>
                    <h3 className="font-serif text-base font-bold text-[#4A1020] mt-1">{ord.productName}</h3>
                    <p className="text-[#7A6656]">Listed source: {ord.artisanName}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#4A1020]">₹{ord.priceInr.toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-[#7A6656]">{ord.status} (Local preview)</p>
                  </div>
                </div>
                <p className="text-[#4A3B31]">{ord.customNotes}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
          <div className="bg-[#FAF5EE] w-full max-w-md h-full flex flex-col border-l border-[#C9A24B] shadow-2xl p-6 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E4D3B0] pb-4">
              <h2 className="font-serif text-lg font-bold text-[#4A1020]">
                Your Bag ({cartItems.reduce((acc, item) => acc + item.qty, 0)})
              </h2>
              <button type="button" onClick={() => setIsCartOpen(false)} className="text-[#7A6656] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {cartItems.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2">
                <ShoppingBag className="w-10 h-10 text-[#C9A24B] opacity-50" />
                <p className="font-serif font-bold text-base text-[#4A1020]">Your bag is empty</p>
              </div>
            ) : (
              <div className="flex-1 space-y-4 py-4">
                {cartItems.map((item) => (
                  <div key={item.product.id} className="bg-white p-3 rounded-xl border border-[#E4D3B0] flex gap-3">
                    <img src={item.product.imageUrl} alt={item.product.name} className="w-16 h-20 rounded-lg object-cover border shrink-0" />
                    <div className="flex-1 min-w-0 text-xs">
                      <p className="font-serif font-bold text-[#4A1020] truncate">{item.product.name}</p>
                      <p className="text-[#7A6656]">₹{item.product.priceInr.toLocaleString('en-IN')} × {item.qty}</p>
                      <button
                        type="button"
                        onClick={() => setCartItems((prev) => prev.filter((i) => i.product.id !== item.product.id))}
                        className="text-[11px] text-red-600 hover:underline mt-2 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}

                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                  Illustrative checkout only: saves a local preview order in your browser. No real charge or payout occurs.
                </div>

                <div className="flex justify-between text-sm font-bold text-[#4A1020] pt-3 border-t border-[#E4D3B0]">
                  <span>Estimated Total:</span>
                  <span>₹{cartTotal.toLocaleString('en-IN')}</span>
                </div>

                <button
                  type="button"
                  onClick={handleCheckoutCart}
                  className="w-full py-3 rounded-xl bg-[#4A1020] text-[#E3C77E] font-bold text-xs cursor-pointer"
                >
                  Save Preview Order
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Enquiry Modal */}
      {selectedProductForOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF5EE] rounded-2xl max-w-lg w-full p-6 border border-[#C9A24B] shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4D3B0] pb-3">
              <h2 className="font-serif text-lg font-bold text-[#4A1020]">Save Preview Enquiry</h2>
              <button type="button" onClick={() => setSelectedProductForOrder(null)} className="text-[#7A6656] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePlaceOrder} className="space-y-3 text-xs">
              <p className="text-[#4A3B31]">
                Item: <strong>{selectedProductForOrder.name}</strong> ({selectedProductForOrder.code})
              </p>
              <textarea
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                rows={3}
                placeholder="Add border, zari, or colour notes..."
                className="w-full bg-white border border-[#E4D3B0] rounded-xl p-2.5 text-xs text-[#2B1A14]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedProductForOrder(null)}
                  className="px-4 py-2 rounded-xl border border-[#E4D3B0] text-[#7A6656] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] font-bold cursor-pointer"
                >
                  Save Locally
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
