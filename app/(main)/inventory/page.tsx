'use client'

import InventoryFilters from '@/components/inventory-filters'
import InventoryHeader from '@/components/inventoryHeader'
import InventorySection from '@/components/sections/inventorySection'
import { Button } from '@/components/ui/button'
import { fetchInventory } from '@/lib/api'
import { inventoryApiSearch } from '@/lib/inventory-filters'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

function InventoryContent() {
	const params = useSearchParams()
	const search = inventoryApiSearch(params)
	const { data, isPending, isError, refetch } = useQuery({
		queryKey: ['listings', search],
		queryFn: ({ signal }) => fetchInventory(search, signal),
		staleTime: 30_000
	})
	const { data: catalogue } = useQuery({
		queryKey: ['listings', ''],
		queryFn: ({ signal }) => fetchInventory('', signal),
		staleTime: 30_000
	})
	const brands = [...new Set((catalogue ?? []).map(car => car.brand))].sort((a, b) => a.localeCompare(b))
	const brand = params.get('brand')
	const models = [...new Set((catalogue ?? [])
		.filter(car => !brand || brand === 'All' || car.brand === brand)
		.map(car => car.name))].sort((a, b) => a.localeCompare(b))

	return (
		<>
			<InventoryFilters brands={brands} models={models} />
			{isPending && <p role='status' className='px-6 py-10 text-center text-muted-foreground'>Loading vehicles…</p>}
			{isError && <p role='alert' className='px-6 py-10 text-center'>Could not load vehicle listings. <Button type='button' variant='link' onClick={() => { void refetch() }}>Try again</Button></p>}
			{!isPending && !isError && (data?.length
				? <InventorySection key={search} Cars={data} />
				: <p role='status' className='px-6 py-12 text-center'>No vehicles match these filters.</p>)}
		</>
	)
}

export default function InventoryPage() {
	return (
		<>
			<InventoryHeader
				text1='Our Collection'
				text2='Vehicle Inventory'
				text3='Browse available cars from private sellers and dealerships.'
			/>
			<Suspense fallback={<p className='px-6 py-4 text-center text-muted-foreground'>Loading…</p>}>
				<InventoryContent />
			</Suspense>
		</>
	)
}
