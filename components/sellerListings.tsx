'use client'

import { API_URL } from '@/lib/api-url'
import type { apiListing } from '@/lib/api'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { formatPrice } from '@/lib/cars'
import { Button } from './ui/button'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from './ui/table'
import Link from 'next/link'

export default function SellerListings({ token }: { token: string }) {
	const [listings, setListing] = useState<apiListing[]>([])
	const [loading, setLoading] = useState(true)

	const [error, setError] = useState('')
	const [pending, setPending] = useState(false)
	const [confirm, setConfirm] = useState<{ id: string; action: 'sold' | 'delete' } | null>(null)
	const queries = useQueryClient()

	useEffect(() => {
		const controller = new AbortController()
		async function getSellerListings() {
			try {
				const response = await fetch(`${API_URL}/api/listing/me`, {
					headers: { Authorization: `Bearer ${token}` },
					signal: controller.signal
				})
				if (!response.ok) throw new Error('Failed to load listings')
				const data: apiListing[] = await response.json()
				if (!controller.signal.aborted) setListing(data)
			} catch {
				if (!controller.signal.aborted) setError('Could not load your listings.')
			} finally {
				if (!controller.signal.aborted) setLoading(false)
			}
		}
		void getSellerListings()
		return () => controller.abort()
	}, [token])

	async function updateListing() {
		if (!confirm) return
		const { id, action } = confirm
		setError('')
		setPending(true)
		try {
			const response = await fetch(`${API_URL}/api/listing/${encodeURIComponent(id)}${action === 'sold' ? '/sold' : ''}`, {
				method: action === 'sold' ? 'PUT' : 'DELETE',
				headers: { Authorization: `Bearer ${token}` }
			})
			if (!response.ok) throw new Error(action === 'sold' ? 'Could not mark this listing as sold.' : 'Could not delete this draft.')
			setListing(prev => action === 'sold'
				? prev.map(item => item.id === id ? { ...item, listingStatus: 3 } : item)
				: prev.filter(listing => listing.id !== id))
			setConfirm(null)
			await Promise.all([
				queries.invalidateQueries({ queryKey: ['listings'] }),
				queries.invalidateQueries({ queryKey: ['same-model'] }),
				queries.invalidateQueries({ queryKey: ['cars'] }),
				queries.invalidateQueries({ queryKey: ['car', id] })
			])
		} catch (error) {
			setError(error instanceof Error ? error.message : 'Could not update your listing.')
		} finally {
			setPending(false)
		}
	}

	if (loading) {
		return <p className='px-6 py-12'>Loading listings...</p>
	}

	return (
		<section className='px-6 py-12 md:px-12 md:py-16'>
			<div className='mx-auto max-w-7xl'>
				{error && <p role='alert' className='mb-4 text-destructive'>{error}</p>}
				{!error && listings.length === 0 && <p className='mb-4'>You haven’t listed any vehicles yet.</p>}
				{confirm && (
					<div role='group' aria-label='Confirm listing status' className='mb-4 space-y-3 border border-border p-4'>
						<p>{confirm.action === 'sold' ? 'Mark this car as sold? It will disappear from the catalogue; other cars and existing conversations stay.' : 'Permanently delete this draft?'}</p>
						<div className='flex gap-2'>
							<Button type='button' disabled={pending} onClick={() => { void updateListing() }}>{pending ? 'Saving…' : 'Confirm'}</Button>
							<Button type='button' variant='outline' disabled={pending} onClick={() => setConfirm(null)}>Cancel</Button>
						</div>
					</div>
				)}
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Car</TableHead>
							<TableHead>City</TableHead>
							<TableHead>Price</TableHead>
							<TableHead>Listing Status</TableHead>
							<TableHead>Moderation Status</TableHead>
							<TableHead className='text-right'>Actions</TableHead>
						</TableRow>
					</TableHeader>

					<TableBody>
						{listings.map(listing => (
							<TableRow key={listing.id}>
								<TableCell className='font-medium'>
									{listing.car.brand} {listing.car.model} {listing.car.year}
								</TableCell>
								<TableCell>{listing.city}</TableCell>
								<TableCell>{formatPrice(listing.car.price.amount, listing.car.price.currency)}</TableCell>
								<TableCell>{listing.listingStatus === 3 ? 'Sold' : listing.listingStatus === 2 ? 'Published' : 'Draft'}</TableCell>
								<TableCell>{listing.status === 1 ? 'Approved' : listing.status === 2 ? 'Rejected' : 'Pending review'}</TableCell>
								<TableCell className='flex justify-end gap-2'>
									{listing.listingStatus !== 3 && <Button size='sm' asChild>
										<Link href={`/seller/listings/${listing.id}/edit`}>Edit</Link>
									</Button>}
									{listing.listingStatus === 2 && <Button size='sm' variant='outline' type='button' onClick={() => setConfirm({ id: listing.id, action: 'sold' })}>Mark as sold</Button>}
									{listing.listingStatus === 1 && <Button size='sm' variant='destructive' type='button' onClick={() => setConfirm({ id: listing.id, action: 'delete' })}>Delete draft</Button>}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</section>
	)
}
