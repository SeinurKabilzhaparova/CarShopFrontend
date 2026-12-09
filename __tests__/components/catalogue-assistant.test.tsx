import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CarShopAssistant from '@/components/carshop-assistant'
import SimilarListings from '@/components/similar-listings'
import { useAuthStore } from '@/store/authStore'
import { Car } from '@/lib/cars'

const car: Car = { id: 'one', brand: 'BMW', name: 'X5', year: 2020, price: 250000, currency: 'CZK', sellerId: 'private' }
const list = (id: string, model = 'X5', sellerId = 'dealer') => ({
	id, sellerId, city: 'Prague', car: { brand: 'BMW', model, year: 2021, mileage: 45000, price: { amount: 270000, currency: 'CZK' } }
})

afterEach(() => {
	vi.unstubAllGlobals()
	useAuthStore.setState({ token: null, user: null })
})

describe('car assistant and comparison', () => {
	it('provides guest catalogue links without opting into Gemini', async () => {
		const fetch = vi.fn().mockResolvedValue({
			ok: true,
			json: async () => ({ answer: 'Current offers', mode: 'catalogue', listings: [
				{ id: 'two', brand: 'BMW', model: 'X5', year: 2021, price: 270000, currency: 'CZK' }
			] })
		})
		vi.stubGlobal('fetch', fetch)
		render(<CarShopAssistant />)
		const input = screen.getByLabelText('Ask the car assistant')
		const dialog = input.closest('dialog')!
		dialog.setAttribute('open', '')
		fireEvent.change(input, { target: { value: 'BMW X5' } })
		fireEvent.click(screen.getByRole('button', { name: 'Ask', exact: true }))
		expect(await screen.findByText('Current offers')).toBeInTheDocument()
		expect(await screen.findByRole('link', { name: /2021 BMW X5/ })).toHaveAttribute('href', '/inventory/two')
		expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ message: 'BMW X5', useGemini: false })
	})

	it('only requests Gemini after a signed-in visitor explicitly opts in', async () => {
		useAuthStore.setState({ token: 'test-token', user: { id: 'person', email: 'person@example.test', role: 'customer' } })
		const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answer: 'Comparison', mode: 'gemini', listings: [] }) })
		vi.stubGlobal('fetch', fetch)
		render(<CarShopAssistant />)
		const input = screen.getByLabelText('Ask the car assistant')
		input.closest('dialog')!.setAttribute('open', '')
		const checkbox = screen.getByRole('checkbox')
		expect(checkbox).not.toBeChecked()
		fireEvent.click(checkbox)
		fireEvent.change(input, { target: { value: 'Compare BMW X5' } })
		fireEvent.click(screen.getByRole('button', { name: 'Ask', exact: true }))
		expect(await screen.findByText('Gemini explanation')).toBeInTheDocument()
		expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ message: 'Compare BMW X5', useGemini: true })
	})

	it('compares exact same-model offers, excludes source and prefers a different seller', async () => {
		const fetch = vi.fn().mockResolvedValue({ok: true, json: async () => [list('one'), list('same-seller', 'X5', 'private'), list('two'), list('other-model', 'X3')]})
		vi.stubGlobal('fetch', fetch)
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
		render(<QueryClientProvider client={client}><SimilarListings car={car} /></QueryClientProvider>)
		expect(fetch).not.toHaveBeenCalled()
		fireEvent.click(screen.getByRole('button', { name: 'Compare similar listings' }))
		const table = await screen.findByRole('table')
		expect(within(table).getAllByRole('link').map(x => x.getAttribute('href'))).toEqual(['/inventory/two', '/inventory/same-seller'])
		expect(fetch.mock.calls[0][0]).toContain('brand=BMW&model=X5')
	})
})
