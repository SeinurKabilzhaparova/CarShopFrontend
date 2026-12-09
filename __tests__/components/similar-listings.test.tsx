import SimilarListings from '@/components/similar-listings'
import type { apiListing } from '@/lib/api'
import type { Car } from '@/lib/cars'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'

const original: Car = {
	id: 'original', sellerId: 'original-seller', brand: 'BMW', name: 'X5', currency: 'CZK',
	price: 600_000, year: 2020, mileage: 60_000
}

function listing(id: string, city: string, price: number, currency = 'CZK', year = 2021, mileage?: number): apiListing {
	return {
		id, sellerId: 'another-seller', status: 1, carId: id, view: 0, city, description: '',
		carImages: [], listingStatus: 2, createdAt: '', updatedAt: null,
		car: { id, brand: 'BMW', model: 'X5', year, mileage, vin: { value: '' }, price: { amount: price, currency }, status: 1 }
	}
}

function view(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
	return render(<QueryClientProvider client={client}><SimilarListings car={original} /></QueryClientProvider>)
}

beforeEach(() => {
	window.sessionStorage.clear()
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('Similar listing preview', () => {
	it('draws at most three active exact matches and explains real differences', async () => {
		const unrelated = listing('wrong', 'Wrong city', 100)
		unrelated.car.model = 'X3'
		const sold = { ...listing('sold', 'Sold city', 250_000), listingStatus: 3 }
		const current = listing('original', 'Current city', original.price)
		const less = listing('less', 'Prague', 580_000, 'CZK', 2021, 50_000)
		const mixed = listing('mixed', 'Brno', 30_000, 'EUR', 2019)
		const more = listing('more', 'Ostrava', 640_000, 'CZK', 2020, 60_000)
		const fourth = listing('fourth', 'Fourth city', 650_000)
		const api = vi.fn().mockResolvedValue(new Response(JSON.stringify([current, sold, unrelated, less, mixed, more, fourth])))
		vi.stubGlobal('fetch', api)
		view()
		expect(api).not.toHaveBeenCalled()
		fireEvent.click(screen.getByRole('button', { name: 'Compare similar listings' }))

		const links = await screen.findAllByRole('link', { name: 'View listing' })
		expect(links.map(link => link.getAttribute('href'))).toEqual(['/inventory/less', '/inventory/mixed', '/inventory/more'])
		const cards = screen.getAllByRole('article')
		expect(within(cards[0]).getByText(/20,000.*less/)).toBeInTheDocument()
		expect(within(cards[0]).getByText('1 year newer')).toBeInTheDocument()
		expect(within(cards[0]).getByText('10,000 km less')).toBeInTheDocument()
		expect(within(cards[1]).getByText('Different currency')).toBeInTheDocument()
		expect(within(cards[1]).getByText('Not comparable')).toBeInTheDocument()
		expect(within(cards[2]).getByText('Same mileage')).toBeInTheDocument()
		const showAll = screen.getByRole('link', { name: 'Show all matching listings' }).getAttribute('href')
		expect(showAll).toBe('/inventory?brand=BMW&model=X5&excludeId=original&sort=price-asc')
		expect(new URL(String(api.mock.calls[0][0])).searchParams.get('excludeId')).toBe('original')
	})

	it('remembers the opened panel in the same tab and does not reload fresh comparisons', async () => {
		const api = vi.fn().mockResolvedValue(new Response(JSON.stringify([listing('next', 'Brno', 650_000)])))
		vi.stubGlobal('fetch', api)
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
		const openPage = view(client)
		fireEvent.click(screen.getByRole('button', { name: 'Compare similar listings' }))
		await screen.findByText('Brno')
		openPage.unmount()

		const returnedPage = view(client)
		expect(screen.getByText('Brno')).toBeVisible()
		expect(api).toHaveBeenCalledTimes(1)
		fireEvent.click(screen.getByRole('button', { name: 'Close comparison' }))
		ExpectPanelClosed()
		returnedPage.unmount()
		view(client)
		ExpectPanelClosed()
		expect(api).toHaveBeenCalledTimes(1)
		function ExpectPanelClosed() {
			expect(screen.getByRole('button', { name: 'Compare similar listings' })).toHaveAttribute('aria-expanded', 'false')
			expect(screen.queryByText('Brno')).not.toBeInTheDocument()
		}
	})
})
