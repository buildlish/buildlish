import React, { useState, useEffect, useRef } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  CreditCard,
  Banknote,
  QrCode,
  Receipt,
  X,
  User,
  Percent,
  Tag,
} from 'lucide-react'
import { cn, modelToEndpoint } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { toast } from 'sonner'

interface POSProduct {
  id: string
  name: string
  price: number
  image?: string
  code?: string
  category?: string
  stock?: number
  tax?: number
}

interface CartItem {
  product: POSProduct
  quantity: number
  discount: number
  total: number
}

interface POSInterfaceProps {
  token: string
  /** Model to fetch products from (default: 'products') */
  productModel?: string
  /** Price field name (default: 'price') */
  priceField?: string
  /** Name field name (default: 'name') */
  nameField?: string
  /** Category field name */
  categoryField?: string
  /** Image field name */
  imageField?: string
  /** Currency symbol */
  currency?: string
  /** Tax rate (0-1, e.g. 0.15 for 15%) */
  taxRate?: number
  /** Callback when order is completed */
  onOrderComplete?: (order: any) => void
}

export const POSInterface: React.FC<POSInterfaceProps> = ({
  token,
  productModel = 'products',
  priceField = 'price',
  nameField = 'name',
  categoryField = 'category',
  imageField = 'image',
  currency = '$',
  taxRate = 0,
  onOrderComplete,
}) => {
  const { t } = useTranslation()
  const [products, setProducts] = useState<POSProduct[]>([])
  const [filteredProducts, setFilteredProducts] = useState<POSProduct[]>([])
  const [cart, setCart] = useState<CartItem[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [showPayment, setShowPayment] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'qr'>('cash')
  const [cashReceived, setCashReceived] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [globalDiscount, setGlobalDiscount] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)

  // Fetch products
  useEffect(() => {
    fetchProducts()
  }, [])

  // Filter products
  useEffect(() => {
    let filtered = products
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.code?.toLowerCase().includes(q)
      )
    }
    if (selectedCategory) {
      filtered = filtered.filter((p) => p.category === selectedCategory)
    }
    setFilteredProducts(filtered)
  }, [searchQuery, selectedCategory, products])

  const fetchProducts = async () => {
    try {
      setLoading(true)
      const endpoint = modelToEndpoint(productModel)
      const res = await fetch(`/api/data/${endpoint}?limit=500`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const result = await res.json()
        const items: POSProduct[] = (result.data || []).map((item: any) => ({
          id: item.id,
          name: item[nameField] || item.name || 'Unknown',
          price: Number(item[priceField] || item.price || 0),
          image: item[imageField] || item.image,
          code: item.code || item.sku || item.barcode,
          category: item[categoryField] || item.category,
          stock: item.stock ?? item.quantity,
          tax: item.taxRate ?? item.tax,
        }))
        setProducts(items)
        setFilteredProducts(items)

        // Extract unique categories
        const cats = [...new Set(items.map((p) => p.category).filter(Boolean))] as string[]
        setCategories(cats)
      }
    } catch (err) {
      console.error('Failed to fetch products:', err)
    } finally {
      setLoading(false)
    }
  }

  const addToCart = (product: POSProduct) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id)
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? {
                ...item,
                quantity: item.quantity + 1,
                total: (item.quantity + 1) * item.product.price * (1 - item.discount / 100),
              }
            : item
        )
      }
      return [
        ...prev,
        {
          product,
          quantity: 1,
          discount: 0,
          total: product.price,
        },
      ]
    })
  }

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item
          const newQty = item.quantity + delta
          if (newQty <= 0) return null as any
          return {
            ...item,
            quantity: newQty,
            total: newQty * item.product.price * (1 - item.discount / 100),
          }
        })
        .filter(Boolean)
    )
  }

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId))
  }

  const clearCart = () => {
    setCart([])
    setGlobalDiscount(0)
    setCustomerName('')
  }

  // Totals
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0)
  const discountAmount = subtotal * (globalDiscount / 100)
  const afterDiscount = subtotal - discountAmount
  const taxAmount = afterDiscount * taxRate
  const grandTotal = afterDiscount + taxAmount
  const cashChange = cashReceived ? Number(cashReceived) - grandTotal : 0

  const handleCompleteOrder = () => {
    if (cart.length === 0) return

    const order = {
      items: cart.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        quantity: item.quantity,
        unitPrice: item.product.price,
        discount: item.discount,
        total: item.total,
      })),
      subtotal,
      discount: discountAmount,
      tax: taxAmount,
      total: grandTotal,
      paymentMethod,
      cashReceived: paymentMethod === 'cash' ? Number(cashReceived) : undefined,
      change: paymentMethod === 'cash' ? Math.max(cashChange, 0) : undefined,
      customer: customerName || undefined,
    }

    onOrderComplete?.(order)
    toast.success(t('base.pos.order_complete') || 'Order completed!')
    clearCart()
    setShowPayment(false)
    setCashReceived('')
  }

  const formatPrice = (amount: number) => `${currency}${amount.toFixed(2)}`

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* Left: Product Grid */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Search + Categories */}
        <div className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('base.pos.search_products') || 'Search products...'}
              className="ps-8"
            />
          </div>
        </div>

        {/* Category pills */}
        {categories.length > 0 && (
          <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1">
            <Button
              variant={selectedCategory === null ? 'default' : 'outline'}
              size="sm"
              className="h-7 text-xs shrink-0"
              onClick={() => setSelectedCategory(null)}
            >
              {t('base.pos.all') || 'All'}
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat}
                variant={selectedCategory === cat ? 'default' : 'outline'}
                size="sm"
                className="h-7 text-xs shrink-0"
                onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
              >
                {cat}
              </Button>
            ))}
          </div>
        )}

        {/* Product Grid */}
        <ScrollArea className="flex-1">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="h-32 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <ShoppingCart className="h-12 w-12 mb-3 opacity-30" />
              <p className="text-sm">{t('base.pos.no_products') || 'No products found'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
              {filteredProducts.map((product) => (
                <button
                  key={product.id}
                  className={cn(
                    'rounded-lg border bg-card p-3 text-start transition-all hover:border-primary/50 hover:shadow-sm active:scale-[0.98]',
                    cart.some((item) => item.product.id === product.id) && 'border-primary ring-1 ring-primary/20'
                  )}
                  onClick={() => addToCart(product)}
                >
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="w-full h-16 object-cover rounded mb-2"
                    />
                  ) : (
                    <div className="w-full h-16 bg-muted rounded mb-2 flex items-center justify-center">
                      <Tag className="h-6 w-6 text-muted-foreground/40" />
                    </div>
                  )}
                  <p className="text-xs font-medium truncate">{product.name}</p>
                  {product.code && (
                    <p className="text-[10px] text-muted-foreground truncate">{product.code}</p>
                  )}
                  <p className="text-sm font-bold mt-1 text-primary">
                    {formatPrice(product.price)}
                  </p>
                  {product.stock !== undefined && product.stock <= 5 && (
                    <Badge variant="destructive" className="text-[10px] mt-1 px-1 py-0">
                      {product.stock === 0 ? 'Out of stock' : `${product.stock} left`}
                    </Badge>
                  )}
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Right: Cart */}
      <Card className="w-[340px] shrink-0 flex flex-col">
        <div className="p-3 border-b">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              {t('base.pos.cart') || 'Cart'}
              {cart.length > 0 && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {cart.reduce((s, i) => s + i.quantity, 0)}
                </Badge>
              )}
            </h3>
            {cart.length > 0 && (
              <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive" onClick={clearCart}>
                <X className="h-3 w-3" />
                {t('base.action.clear') || 'Clear'}
              </Button>
            )}
          </div>
          {/* Customer */}
          <div className="mt-2 relative">
            <User className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={t('base.pos.customer') || 'Customer name (optional)'}
              className="h-8 text-xs ps-7"
            />
          </div>
        </div>

        {/* Cart items */}
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-2">
            {cart.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-xs">{t('base.pos.empty_cart') || 'Cart is empty'}</p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.product.id}
                  className="rounded-md border p-2 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{item.product.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatPrice(item.product.price)} each
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive shrink-0"
                      onClick={() => removeFromCart(item.product.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => updateQuantity(item.product.id, -1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="text-sm font-medium w-8 text-center">{item.quantity}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={() => updateQuantity(item.product.id, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <span className="text-sm font-bold">{formatPrice(item.total)}</span>
                  </div>
                  {item.discount > 0 && (
                    <div className="flex items-center gap-1 text-[10px] text-green-600">
                      <Percent className="h-3 w-3" />
                      {item.discount}% off
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        {/* Totals + Pay */}
        <div className="border-t p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">{t('base.pos.subtotal') || 'Subtotal'}</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          {globalDiscount > 0 && (
            <div className="flex items-center justify-between text-xs text-green-600">
              <span>{t('base.pos.discount') || 'Discount'} ({globalDiscount}%)</span>
              <span>-{formatPrice(discountAmount)}</span>
            </div>
          )}
          {taxRate > 0 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{t('base.pos.tax') || 'Tax'} ({(taxRate * 100).toFixed(0)}%)</span>
              <span>{formatPrice(taxAmount)}</span>
            </div>
          )}
          <Separator />
          <div className="flex items-center justify-between font-bold">
            <span>{t('base.pos.total') || 'Total'}</span>
            <span className="text-lg">{formatPrice(grandTotal)}</span>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-9 text-xs gap-1"
              onClick={() => {
                const d = prompt(t('base.pos.enter_discount') || 'Enter discount %', String(globalDiscount))
                if (d !== null) setGlobalDiscount(Math.min(Math.max(Number(d) || 0, 0), 100))
              }}
            >
              <Percent className="h-3.5 w-3.5" />
              {t('base.pos.discount') || 'Discount'}
            </Button>
            <Button
              className="flex-1 h-9 text-sm gap-1.5"
              disabled={cart.length === 0}
              onClick={() => setShowPayment(true)}
            >
              <CreditCard className="h-4 w-4" />
              {t('base.pos.pay') || 'Pay'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={showPayment} onOpenChange={setShowPayment}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              {t('base.pos.payment') || 'Payment'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Total */}
            <div className="text-center py-4 bg-muted rounded-lg">
              <p className="text-xs text-muted-foreground mb-1">{t('base.pos.amount_due') || 'Amount Due'}</p>
              <p className="text-3xl font-bold">{formatPrice(grandTotal)}</p>
            </div>

            {/* Payment method */}
            <div className="grid grid-cols-3 gap-2">
              {([
                { key: 'cash', icon: Banknote, label: t('base.pos.cash') || 'Cash' },
                { key: 'card', icon: CreditCard, label: t('base.pos.card') || 'Card' },
                { key: 'qr', icon: QrCode, label: t('base.pos.qr') || 'QR Pay' },
              ] as const).map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-lg border p-3 transition-all',
                    paymentMethod === key
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                      : 'hover:border-muted-foreground/30'
                  )}
                  onClick={() => setPaymentMethod(key)}
                >
                  <Icon className={cn('h-6 w-6', paymentMethod === key ? 'text-primary' : 'text-muted-foreground')} />
                  <span className="text-xs font-medium">{label}</span>
                </button>
              ))}
            </div>

            {/* Cash received */}
            {paymentMethod === 'cash' && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('base.pos.cash_received') || 'Cash Received'}
                </label>
                <Input
                  type="number"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder="0.00"
                  className="text-xl font-mono text-center h-12"
                  autoFocus
                />
                {Number(cashReceived) > 0 && (
                  <div className="flex items-center justify-between px-2">
                    <span className="text-xs text-muted-foreground">{t('base.pos.change') || 'Change'}</span>
                    <span className={cn('text-sm font-bold', cashChange >= 0 ? 'text-green-600' : 'text-destructive')}>
                      {formatPrice(Math.max(cashChange, 0))}
                    </span>
                  </div>
                )}
                {/* Quick cash buttons */}
                <div className="grid grid-cols-4 gap-1.5">
                  {[10, 20, 50, 100].map((amount) => (
                    <Button
                      key={amount}
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => setCashReceived(String(amount))}
                    >
                      {formatPrice(amount)}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPayment(false)}>
              {t('base.action.cancel') || 'Cancel'}
            </Button>
            <Button
              onClick={handleCompleteOrder}
              disabled={paymentMethod === 'cash' && Number(cashReceived) < grandTotal}
            >
              <Receipt className="h-4 w-4" />
              {t('base.pos.complete') || 'Complete Order'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
