'use client'

import { API_URL } from '@/lib/api-url'
import type { apiListing } from '@/lib/api'
import { Car, formatPrice } from '@/lib/cars'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from './ui/button'

function formatDistance(value: string | number | null | undefined) {
	if (value === null || value === undefined || value === '') return '—'
	const n = Number(value)
	return Number.isFinite(n) ? `${new Intl.NumberFormat().format(n)} km` : String(value)
}

export default function SimilarListings({ car }: { car: Car }) {
	const [open, setOpen] = useState(false)
	const results = useQuery({
		queryKey: ['same-model', car.brand, car.name],
		enabled: open,
		staleTime: 30_000,
		queryFn: async ({ signal }) => {
			const params = new URLSearchParams({ brand: car.brand, model: car.name, limit: '20' })
			const response = await fetch(`${API_URL}/api/listing?${params}`, { signal })
			if (!response.ok) throw new Error('Could not load comparison')
			return await response.json() as apiListing[]
		}
	})

	const otherListings = (results.data ?? []).filter(x => x.id !== car.id &&
		x.car?.brand.trim().toLowerCase() === car.brand.trim().toLowerCase() &&
		x.car?.model.trim().toLowerCase() === car.name.trim().toLowerCase())
		.sort((a, b) => Number(a.sellerId === car.sellerId) - Number(b.sellerId === car.sellerId)).slice(0, 5)

	return (
		<section className='mt-10 space-y-4 border-t border-border py-8' aria-labelledby='compare-heading'>
			<h2 id='compare-heading' className='text-xl font-bold'>Compare this make and model</h2>
			<p className='text-sm text-muted-foreground'>See other {car.brand} {car.name} listings and compare price, year and mileage.</p>
			<Button type='button' variant='outline' aria-expanded={open} aria-controls='same-model-listings' onClick={() => setOpen(v => !v)}>
				{open ? 'Hide comparison' : 'Compare similar listings'}
			</Button>
			<div id='same-model-listings' hidden={!open}>
				{open && results.isPending && <p role='status'>Looking for similar cars…</p>}
				{open && results.isError && <p role='alert'>Could not load matching listings. <button className='underline' onClick={() => void results.refetch()}>Try again</button></p>}
				{open && results.isSuccess && (!otherListings.length ? <p>No other published listings of this make and model yet.</p> :
					<div className='overflow-x-auto'>
						<table className='w-full text-left text-sm'>
							<thead><tr>{['Listing', 'Price', 'Year', 'Mileage'].map(label => <th className='p-3' key={label} scope='col'>{label}</th>)}</tr></thead>
							<tbody>
								<tr className='border-t border-border bg-muted'>
									<th scope='row' className='p-3'>This listing</th><td className='p-3'>{formatPrice(car.price, car.currency)}</td><td className='p-3'>{car.year}</td><td className='p-3'>{formatDistance(car.mileage)}</td>
								</tr>
								{otherListings.map(x => <tr key={x.id} className='border-t border-border'>
									<th scope='row' className='p-3'><Link className='underline' href={`/inventory/${encodeURIComponent(x.id)}`}>{x.car.brand} {x.car.model} · {x.city}</Link></th>
									<td className='p-3'>{formatPrice(x.car.price.amount, x.car.price.currency)}</td><td className='p-3'>{x.car.year}</td><td className='p-3'>{formatDistance(x.car.mileage)}</td>
								</tr>)}
							</tbody>
						</table>
					</div>
				)}
			</div>
		</section>
	)
}
