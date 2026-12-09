'use client'

import FadeIn from '@/components/animations/FadeIn'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Button } from './ui/button'

const FUEL_TYPES = ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'LPG', 'CNG', 'Hydrogen']
const TRANSMISSIONS = ['Automatic', 'Manual']
const SORT_OPTIONS: [string, string][] = [
	['default', 'Default order'],
	['price-asc', 'Price: Low to High'],
	['price-desc', 'Price: High to Low'],
	['year-asc', 'Year: Old to New'],
	['year-desc', 'Year: New to Old'],
	['mileage-asc', 'Mileage: Low to High'],
	['mileage-desc', 'Mileage: High to Low']
]

function FilterSelect({ label, all, value, options, onChange }: {
	label: string; all?: string; value: string; options: [string, string][]; onChange: (value: string) => void
}) {
	return (
		<Select value={value} onValueChange={onChange}>
			<SelectTrigger aria-label={label} className='h-12 min-w-[140px] border-border bg-background text-xs font-semibold'>
				<SelectValue placeholder={label} />
			</SelectTrigger>
			<SelectContent>
				{all && <SelectItem value='All'>{all}</SelectItem>}
				{options.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
			</SelectContent>
		</Select>
	)
}

export default function InventoryFilters({ brands, models }: { brands: string[]; models: string[] }) {
	const router = useRouter()
	const pathname = usePathname()
	const search = useSearchParams()
	const options = (values: string[], selected: string): [string, string][] =>
		[...new Set([...values, ...(selected !== 'All' ? [selected] : [])])].map(value => [value, value])
	const brand = search.get('brand') || 'All'
	const model = search.get('model') || 'All'
	const fuel = search.get('fuelType') || 'All'
	const transmission = search.get('transmission') || 'All'
	const sort = search.get('sort') || 'default'
	const currency = search.get('currency')
	const localeNumber = (value: string) => /^\d+(\.\d+)?$/.test(value) ? Number(value).toLocaleString('en-US') : value
	const additionalFilters = [
		['city', 'City'], ['year', 'Year'], ['priceFrom', 'Minimum price'],
		['priceTo', 'Maximum price'], ['mileageFrom', 'Minimum mileage'], ['mileageTo', 'Maximum mileage']
	].flatMap(([key, label]) => {
		const value = search.get(key)
		if (!value) return []
		const display = key.startsWith('price') ? [localeNumber(value), currency].filter(Boolean).join(' ')
			: key.startsWith('mileage') ? `${localeNumber(value)} km` : value
		return [{ key, label, display }]
	})
	const updateParam = (key: string, value: string) => {
		const params = new URLSearchParams(search.toString())
		if (key === 'brand') params.delete('model')
		if (key === 'priceTo' || key === 'priceFrom') {
			const other = key === 'priceTo' ? 'priceFrom' : 'priceTo'
			if (value === 'All' && !params.has(other)) params.delete('currency')
		}
		if (value === 'All' || value === 'default') params.delete(key)
		else params.set(key, value)
		router.push(params.size ? `${pathname}?${params}` : pathname, { scroll: false })
	}

	return (
		<FadeIn delay={0.1}>
			<div className='flex flex-wrap items-center gap-3 bg-secondary px-6 py-5 md:px-12' role='group' aria-label='Vehicle filters'>
				<FilterSelect label='Brand' all='All brands' value={brand} options={options(brands, brand)} onChange={v => updateParam('brand', v)} />
				<FilterSelect label='Model' all='All models' value={model} options={options(models, model)} onChange={v => updateParam('model', v)} />
				<FilterSelect label='Fuel type' all='All fuel types' value={fuel} options={options(FUEL_TYPES, fuel)} onChange={v => updateParam('fuelType', v)} />
				<FilterSelect label='Transmission' all='All transmissions' value={transmission} options={options(TRANSMISSIONS, transmission)} onChange={v => updateParam('transmission', v)} />
				<FilterSelect label='Sort by' value={sort} options={SORT_OPTIONS} onChange={v => updateParam('sort', v)} />
				{additionalFilters.map(filter => <button key={filter.key} type='button' onClick={() => updateParam(filter.key, 'All')}
					aria-label={`Remove filter: ${filter.label}`} className='max-w-full border border-violet-300 bg-background px-3 py-1.5 text-left text-xs [overflow-wrap:anywhere] dark:border-violet-800'>
					{filter.label}: {filter.display} <span aria-hidden='true'>×</span>
				</button>)}
				{search.size > 0 && <Button type='button' variant='link' onClick={() => router.push(pathname, { scroll: false })}>Clear filters</Button>}
			</div>
		</FadeIn>
	)
}
