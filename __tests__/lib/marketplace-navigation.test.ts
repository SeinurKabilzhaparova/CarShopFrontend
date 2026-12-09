import { authDestination, authHref } from '@/lib/auth-navigation'
import { inventoryApiSearch } from '@/lib/inventory-filters'

describe('marketplace login destinations', () => {
	it('preserves seller onboarding and contact actions', () => {
		expect(authHref('/signup', '/seller/dashboard')).toBe('/signup?next=%2Fseller%2Fdashboard')
		const path = '/inventory/15127435-9991-4ce5-82d0-76e7736ac625?contact=seller'
		expect(authDestination(path)).toBe(path)
		expect(new URL(authHref('/login', path), 'https://example.test').searchParams.get('next')).toBe(path)
	})
	it.each(['//example.test', '/\\example.test', '/inventory/../../admin', 'javascript:alert(1)', '/inventory/%2e%2e', '/login'])('rejects unapproved return destinations %s', invalid => {
		expect(authDestination(invalid)).toBe('/inventory')
	})
})

describe('inventory filters', () => {
	it('passes all active catalogue filters and the mileage sort to the API', () => {
		expect(inventoryApiSearch(new URLSearchParams('brand=BMW&model=X5&fuelType=Diesel&transmission=Automatic&sort=mileage-asc')))
			.toBe('brand=BMW&model=X5&fuelType=Diesel&transmission=Automatic&sort=mileage-asc')
	})
	it('drops default and invalid numeric options', () => {
		expect(inventoryApiSearch(new URLSearchParams('year=not-a-number&brand=All&unrelated=1&priceTo=150000&sort=unknown')))
			.toBe('priceTo=150000')
	})
})

describe('assistant catalogue links', () => {
	it('carries all supported criteria, canonical currency and source exclusion', async () => {
		const { inventoryHref } = await import('@/lib/inventory-filters')
		const query = inventoryHref({
			brand: 'Škoda', model: 'Octavia', transmission: 'Automatic', priceTo: 400000, currency: 'czk',
			excludeId: '01234567-89ab-cdef-0123-456789abcdef', sort: 'price-asc', ignored: '/unsafe'
		})
		const url = new URL(query, 'https://carshop.example')
		expect(Object.fromEntries(url.searchParams)).toEqual({
			brand: 'Škoda', model: 'Octavia', transmission: 'Automatic', priceTo: '400000', currency: 'CZK',
			excludeId: '01234567-89ab-cdef-0123-456789abcdef', sort: 'price-asc'
		})
		expect(inventoryHref({ excludeId: 'not-an-id', currency: 'fake' })).toBe('/inventory')
	})
})
