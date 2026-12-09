'use client'

import { API_URL, getListingPhotoUrl } from '@/lib/api-url'
import type { apiListing } from '@/lib/api'
import { formatMileage, formatPrice, type Car } from '@/lib/cars'
import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, CarFront, GitCompare, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import { Button } from './ui/button'

const stateChangeEvent = 'carshop:comparison-state'
const fallbackTabState = new Set<string>()

function subscribeToOpen(callback: () => void) {
	window.addEventListener(stateChangeEvent, callback)
	return () => window.removeEventListener(stateChangeEvent, callback)
}

function isOpenInTab(id: string) {
	try {
		return window.sessionStorage.getItem(`carshop:comparison:${id}`) === 'open'
	} catch {
		return fallbackTabState.has(id)
	}
}

function setOpenInTab(id: string, open: boolean) {
	try {
		if (open) window.sessionStorage.setItem(`carshop:comparison:${id}`, 'open')
		else window.sessionStorage.removeItem(`carshop:comparison:${id}`)
	} catch {
		if (open) fallbackTabState.add(id)
		else fallbackTabState.delete(id)
	}
	window.dispatchEvent(new Event(stateChangeEvent))
}

const closedOnServer = () => false
const normalizeVehicleName = (value: string) => value.trim().toLowerCase()

function numericMileage(value: string | number | null | undefined) {
	if (value == null || (typeof value === 'string' && !/^\d+$/.test(value.trim()))) return undefined
	const number = Number(value)
	return Number.isFinite(number) && number >= 0 ? number : undefined
}

function formatDistance(value: string | number | null | undefined) {
	const number = numericMileage(value)
	return number === undefined ? 'Not listed' : formatMileage(number)
}

function Photo({ file, name }: { file?: string; name: string }) {
	const [broken, setBroken] = useState(false)
	return (
		<div className='relative grid aspect-[16/9] place-items-center overflow-hidden bg-violet-100/70 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300'>
			{file && !broken
				? <Image fill unoptimized src={getListingPhotoUrl(file)} alt={`Photo of ${name}`} className='object-cover' onError={() => setBroken(true)} />
				: <div className='grid justify-items-center gap-1 text-xs'><CarFront aria-hidden='true' className='size-6' />No photo</div>}
		</div>
	)
}

function ComparisonCard({ listing, original }: { listing: apiListing; original: Car }) {
	const { car } = listing
	const currentMileage = numericMileage(car.mileage)
	const originalMileage = numericMileage(original.mileage)
	const currency = car.price.currency.toUpperCase()
	const originalCurrency = original.currency?.toUpperCase()
	const priceDiff = car.price.amount - original.price
	const yearDiff = car.year - original.year
	const mileDiff = currentMileage === undefined || originalMileage === undefined ? undefined : currentMileage - originalMileage
	const priceDifference = currency !== originalCurrency
		? 'Different currency'
		: priceDiff === 0 ? 'Same price' : `${formatPrice(Math.abs(priceDiff), currency)} ${priceDiff < 0 ? 'less' : 'more'}`
	const yearDifference = yearDiff === 0 ? 'Same model year' : `${Math.abs(yearDiff)} ${Math.abs(yearDiff) === 1 ? 'year' : 'years'} ${yearDiff > 0 ? 'newer' : 'older'}`
	const mileageDifference = mileDiff === undefined
		? 'Not comparable'
		: mileDiff === 0 ? 'Same mileage' : `${formatMileage(Math.abs(mileDiff))} ${mileDiff < 0 ? 'less' : 'more'}`
	const facts = [
		['Price', formatPrice(car.price.amount, currency), priceDifference],
		['Year', car.year, yearDifference],
		['Mileage', formatDistance(car.mileage), mileageDifference]
	]
	const name = `${car.brand} ${car.model}`
	return (
		<article className='flex h-full flex-col overflow-hidden rounded-xl border border-violet-200 bg-white dark:border-violet-800 dark:bg-neutral-950'>
			<Photo key={listing.carImages?.[0]} file={listing.carImages?.[0]} name={name} />
			<div className='flex flex-1 flex-col p-4 lg:p-5'>
				<h3 className='text-lg font-semibold leading-tight'>{name}</h3>
				<p className='mb-3 mt-1 text-sm text-muted-foreground'>{listing.city}</p>
				<dl className='divide-y divide-violet-100 border-y border-violet-100 text-sm dark:divide-violet-900 dark:border-violet-900'>
					{facts.map(([label, value, delta]) => (
						<div key={label} className='flex items-baseline justify-between gap-2 py-2'>
							<dt>{label}</dt>
							<dd className='text-right'><strong>{value}</strong><span className='block text-xs text-violet-800 dark:text-violet-200'>{delta}</span></dd>
						</div>
					))}
				</dl>
				<Button asChild variant='outline' className='mt-4 justify-between border-violet-200 dark:border-violet-700'>
					<Link href={`/inventory/${encodeURIComponent(listing.id)}`}>View listing <ArrowUpRight aria-hidden='true' /></Link>
				</Button>
			</div>
		</article>
	)
}

export default function SimilarListings({ car }: { car: Car }) {
	const open = useSyncExternalStore(subscribeToOpen, () => isOpenInTab(car.id), closedOnServer)
	const { brand, name: model } = car
	const params = new URLSearchParams({ brand, model, excludeId: car.id, sort: 'price-asc' })
	const results = useQuery({
		queryKey: ['same-model', brand, model, car.id],
		enabled: open,
		staleTime: 30_000,
		gcTime: 5 * 60_000,
		queryFn: async ({ signal }) => {
			const lookup = new URLSearchParams(params)
			lookup.set('limit', '20')
			const response = await fetch(`${API_URL}/api/listing?${lookup}`, { signal })
			if (!response.ok) throw new Error('Could not load comparison')
			return await response.json() as apiListing[]
		}
	})

	const otherListings = (results.data ?? []).filter(x =>
		x.id !== car.id &&
		x.listingStatus === 2 &&
		x.car && normalizeVehicleName(x.car.brand) === normalizeVehicleName(brand) &&
		normalizeVehicleName(x.car.model) === normalizeVehicleName(model)
	).slice(0, 3)

	return (
		<section className='rounded-2xl border border-violet-200 bg-violet-50 p-5 text-neutral-950 sm:p-8 dark:border-violet-900 dark:bg-violet-950/35 dark:text-neutral-100' aria-labelledby='compare-heading'>
			<div className='flex flex-wrap items-start justify-between gap-4'>
				<div className='max-w-2xl'>
					<p className='mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-violet-800 dark:text-violet-200'>
						<GitCompare className='size-4' aria-hidden='true' /> Compare listings
					</p>
					<h2 id='compare-heading' className='text-2xl font-bold'>More {brand} {model} listings</h2>
					<p className='mt-2 text-sm text-neutral-700 dark:text-neutral-300'>See the same make and model and compare asking price, model year and mileage to this car.</p>
				</div>
				<Button
					type='button'
					variant={open ? 'outline' : 'default'}
					aria-expanded={open}
					aria-controls='same-model-listings'
					className={open ? 'border-violet-200 dark:border-violet-700' : 'bg-violet-700 text-white hover:bg-violet-800'}
					onClick={() => setOpenInTab(car.id, !open)}
				>
					{open ? <><X aria-hidden='true' /> Close comparison</> : 'Compare similar listings'}
				</Button>
			</div>
			<div id='same-model-listings' hidden={!open}>
				{open && <div className='mt-6 space-y-4'>
					<p className='rounded-lg border border-violet-200 bg-white/80 px-4 py-3 text-sm dark:border-violet-800 dark:bg-neutral-950/70'>
						<strong>This listing:</strong> {formatPrice(car.price, car.currency)} · {car.year} · {formatDistance(car.mileage)}
					</p>
					{results.isPending && <p role='status'>Looking for matching vehicles…</p>}
					{results.isError && <p role='alert'>Could not load matching listings. <button className='underline' onClick={() => void results.refetch()}>Try again</button></p>}
					{results.isSuccess && (!otherListings.length
						? <p>No other active listings for this make and model yet.</p>
						: <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
							{otherListings.map(listing => <ComparisonCard key={listing.id} listing={listing} original={car} />)}
						</div>)}
					<Button asChild variant='outline' className='border-violet-200 dark:border-violet-700'>
						<Link href={`/inventory?${params}`}>Show all matching listings <ArrowUpRight aria-hidden='true' /></Link>
					</Button>
				</div>}
			</div>
		</section>
	)
}
