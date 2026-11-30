import { Car } from '@/lib/cars'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type CartItem = Car

interface CartContextType {
	items: CartItem[]
	addToCart: (item: CartItem) => void
	removeFromCart: (id: string) => void
	clearCart: () => void
	isInCart: (id: number) => boolean
}
export const useCartStore = create<CartContextType>()(
	persist(
		(set, get) => ({
			items: [],
			addToCart(item) {
				const allreadyInCart = get().items.some(x => x.id === item.id)
				if (allreadyInCart) return
				set(prevItems => ({ items: [...prevItems.items, item] }))
			},
			removeFromCart(id) {
				set(state => ({ items: state.items.filter(x => x.id !== id) }))
			},
			clearCart() {
				set({ items: [] })
			},
			isInCart(id) {
				return get().items.some(x => x.id === id.toString())
			}
		}),
		{ name: 'cart', partialize: state => ({ items: state.items }) }
	)
)

export function getCartTotals(items: readonly CartItem[]): Map<string, number> {
	const totals = new Map<string, number>()
	for (const { currency = 'USD', price } of items) {
		totals.set(currency, (totals.get(currency) ?? 0) + price)
	}
	return totals
}
