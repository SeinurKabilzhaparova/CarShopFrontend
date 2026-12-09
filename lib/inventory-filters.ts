const FILTER_KEYS = [
	'brand', 'model', 'city', 'year', 'fuelType', 'transmission', 'sort',
	'priceFrom', 'priceTo', 'mileageFrom', 'mileageTo', 'currency', 'excludeId'
] as const
const SORTS = new Set(['price-asc', 'price-desc', 'year-asc', 'year-desc', 'mileage-asc', 'mileage-desc'])

export function inventoryApiSearch(query: { get(key: string): string | null }) {
	const params = new URLSearchParams()
	for (const key of FILTER_KEYS) {
		const value = query.get(key)?.trim()
		if (!value || value === 'All' || value === 'default') continue
		if (key === 'sort' && !SORTS.has(value)) continue
		if (['year', 'mileageFrom', 'mileageTo'].includes(key) && !/^\d+$/.test(value)) continue
		if (['priceFrom', 'priceTo'].includes(key) && !/^\d+(\.\d+)?$/.test(value)) continue
		if (key === 'currency' && !/^[a-z]{3}$/i.test(value)) continue
		if (key === 'excludeId' && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) continue
		params.set(key, key === 'currency' ? value.toUpperCase() : value)
	}
	return params.toString()
}

export function inventoryHref(filters: Record<string, unknown> = {}) {
	const query = inventoryApiSearch({
		get(key) {
			const value = filters[key]
			return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) ? String(value) : null
		}
	})
	return query ? `/inventory?${query}` : '/inventory'
}
