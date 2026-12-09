import AddToCartButton from '@/components/addToCartButton'
import type { Car } from '@/lib/cars'
import { useCartStore } from '@/store/cartStore'
import { act, render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'

const vehicle: Car = {
	id: 'f9080bc9-68c7-4375-8caf-91db22a0308e',
	name: 'X5',
	brand: 'BMW',
	year: 2019,
	price: 150000,
	sellerId: '5'
}

beforeEach(() => {
	act(() => useCartStore.setState({ items: [] }))
})

describe('Saved car button', () => {
	it('reactively toggles a vehicle with its original string id', async () => {
		const user = userEvent.setup()
		render(<AddToCartButton car={vehicle} />)
		await user.click(screen.getByRole('button', { name: 'Save car' }))
		expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute('aria-pressed', 'true')
		expect(useCartStore.getState().items).toEqual([vehicle])
		await user.click(screen.getByRole('button', { name: 'Saved' }))
		expect(screen.getByRole('button', { name: 'Save car' })).toHaveAttribute('aria-pressed', 'false')
		expect(useCartStore.getState().items).toEqual([])
	})
})
