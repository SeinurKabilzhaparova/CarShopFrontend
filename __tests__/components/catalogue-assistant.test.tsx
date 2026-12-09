import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CarShopAssistant from '@/components/carshop-assistant'
import { useAuthStore } from '@/store/authStore'

afterEach(() => {
	vi.unstubAllGlobals()
	useAuthStore.setState({ token: null, user: null })
})

function setup() {
	render(<CarShopAssistant />)
	const input = screen.getByLabelText('Ask the car assistant')
	input.closest('dialog')!.setAttribute('open', '')
	return function send(question: string) {
		fireEvent.change(input, { target: { value: question } })
		fireEvent.click(screen.getByRole('button', { name: /^Ask$/ }))
	}
}
const result = (data: object) => ({ ok: true, json: async () => data })

describe('CarShop assistant', () => {
	it('provides guest catalogue cards and a shareable filtered catalogue URL', async () => {
		const fetch = vi.fn().mockResolvedValue(result({ answer: 'Current offers', mode: 'catalogue', listings: [
			{ id: 'two', brand: 'BMW', model: 'X5', year: 2021, price: 270000, currency: 'CZK', image: 'bmw.jpg' }
		], filters: { brand: 'BMW', model: 'X5', priceTo: 300000, currency: 'CZK', unrelated: 'ignored' } }))
		vi.stubGlobal('fetch', fetch)
		setup()('BMW X5')
		expect(await screen.findByText('Current offers')).toBeInTheDocument()
		const cards = screen.getByRole('list', { name: 'Suggested vehicles' })
		expect(within(cards).getByRole('link', { name: /2021 BMW X5/ })).toHaveAttribute('href', '/inventory/two')
		expect(cards.querySelector('img')?.src).toContain('/uploads/bmw.jpg')
		expect(screen.getByRole('link', { name: /see all results/i })).toHaveAttribute('href', '/inventory?brand=BMW&model=X5&priceTo=300000&currency=CZK')
		expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ message: 'BMW X5', useGemini: false })
	})

	it('answers VIN without any car cards or catalogue button', async () => {
		const fetch = vi.fn().mockResolvedValue(result({ answer: 'VIN is a unique identifier.', mode: 'information', listings: [], filters: null, context: null }))
		vi.stubGlobal('fetch', fetch)
		setup()('What is a VIN?')
		expect(await screen.findByText('VIN is a unique identifier.')).toBeInTheDocument()
		expect(screen.queryByRole('list', { name: 'Suggested vehicles' })).toBeNull()
		expect(screen.queryByRole('link', { name: /see all results/i })).toBeNull()
	})

	it('passes search context for a follow-up and discards it on a new chat', async () => {
		const context = { filters: { brand: 'BMW', model: 'X5', transmission: 'Automatic' }, referencePrice: 300000 }
		const fetch = vi.fn()
			.mockResolvedValueOnce(result({ answer: 'First set', mode: 'catalogue', listings: [], context }))
			.mockResolvedValueOnce(result({ answer: 'Cheaper set', mode: 'catalogue', listings: [], context }))
			.mockResolvedValueOnce(result({ answer: 'New answer', mode: 'information', listings: [] }))
		vi.stubGlobal('fetch', fetch)
		const send = setup()
		send('BMW X5 automatic')
		expect(await screen.findByText('First set')).toBeInTheDocument()
		send('Cheaper')
		expect(await screen.findByText('Cheaper set')).toBeInTheDocument()
		expect(JSON.parse(fetch.mock.calls[1][1].body).context).toEqual(context)
		fireEvent.click(screen.getByRole('button', { name: 'New conversation' }))
		expect(screen.queryByText('First set')).toBeNull()
		send('VIN')
		expect(await screen.findByText('New answer')).toBeInTheDocument()
		expect(JSON.parse(fetch.mock.calls[2][1].body).context).toBeUndefined()
	})

	it('only requests Gemini after a signed-in visitor explicitly opts in', async () => {
		useAuthStore.setState({ token: 'test-token', user: { id: 'person', email: 'person@example.test', role: 'customer' } })
		const fetch = vi.fn().mockResolvedValue(result({ answer: 'Comparison', mode: 'gemini', listings: [] }))
		vi.stubGlobal('fetch', fetch)
		const send = setup()
		const checkbox = screen.getByRole('checkbox')
		expect(checkbox).not.toBeChecked()
		fireEvent.click(checkbox)
		send('Compare BMW X5')
		expect(await screen.findByText('Gemini explanation')).toBeInTheDocument()
		expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ message: 'Compare BMW X5', useGemini: true })
	})
})
