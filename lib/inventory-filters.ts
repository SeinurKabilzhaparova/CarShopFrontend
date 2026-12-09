const FILTER_KEYS = [
	'brand', 'model', 'city', 'year', 'fuelType', 'transmission', 'sort',
	'priceFrom', 'priceTo', 'mileageFrom', 'mileageTo'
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
		params.set(key, value)
	}
	return params.toString()
}
