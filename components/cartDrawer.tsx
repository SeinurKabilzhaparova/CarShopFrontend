'use client'

import { Button } from '@/components/ui/button'
import { formatPrice } from '@/lib/cars'
import { fetchListingById } from '@/lib/api'
import { API_URL } from '@/lib/api-url'
import { useCartStore } from '@/store/cartStore'
import { useQuery } from '@tanstack/react-query'
import { Dialog } from 'radix-ui'
import { useCallback, useState } from 'react'
import { Bookmark, Trash2, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import type { Car } from '@/lib/cars'
import MessageSellerButton from './messageSellerButton'

function SavedVehicle({ snapshot, onClose }: { snapshot: Car; onClose: () => void }) {
	const remove = useCartStore(x => x.removeFromCart)
	const { data, isPending } = useQuery({ queryKey: ['car', snapshot.id], queryFn: () => fetchListingById(snapshot.id) })
	const car = data ?? snapshot
	const available = data != null && car.listingStatus !== 3
	return (
		<li className='flex flex-col gap-3 border-b border-border pb-6'>
			<div className='flex items-start gap-4'>
				{car.image ? (
					<Image
						src={car.image}
						unoptimized={car.image.startsWith(`${API_URL}/uploads/`)}
						alt={`${car.brand} ${car.name}`}
						width={160}
						height={100}
						className='h-20 w-28 bg-muted object-cover'
					/>
				) : <div className='flex h-20 w-28 items-center justify-center bg-secondary text-xs text-muted-foreground'>No image</div>}
				<div className='min-w-0 flex-1'>
					<h3 className='text-base font-bold'>{car.brand} {car.name}</h3>
					<p className='text-sm text-muted-foreground'>{car.year}</p>
					<p className='mt-1 font-bold'>{formatPrice(car.price, car.currency)}</p>
					{!isPending && !available && <p className='mt-1 text-sm text-muted-foreground'>{data?.listingStatus === 3 ? 'Sold' : 'Listing unavailable'}</p>}
				</div>
			</div>
			{data && <Button asChild variant='outline' onClick={onClose}><Link href={`/inventory/${encodeURIComponent(car.id)}`}>View listing</Link></Button>}
			{available && <MessageSellerButton listingId={car.id} sellerId={car.sellerId} listingTitle={`${car.brand} ${car.name}`} listingImage={car.image} onNavigate={onClose} />}
			<Button type='button' variant='ghost' className='self-start text-destructive' onClick={() => remove(car.id)}>
				<Trash2 /> Remove
			</Button>
		</li>
	)
}

export default function Cart({ children }: { children: React.ReactElement }) {
	const items = useCartStore(t => t.items)
	const [open, setOpen] = useState(false)
	const close = useCallback(() => setOpen(false), [])
	return (
		<Dialog.Root open={open} onOpenChange={setOpen}>
			<Dialog.Trigger asChild>{children}</Dialog.Trigger>
			<Dialog.Portal>
				<Dialog.Overlay className='fixed inset-0 z-[60] bg-black/60' />
				<Dialog.Content className='fixed inset-y-0 right-0 z-[61] w-full max-w-md overflow-y-auto bg-background shadow-2xl motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:slide-in-from-right motion-safe:duration-200'>
					<header className='flex items-center justify-between border-b border-border px-6 py-5'>
						<div className='flex items-center gap-4'>
							<Bookmark className='h-6 w-6' aria-hidden />
							<div>
								<Dialog.Title className='text-xs font-bold uppercase tracking-[0.15em]'>Saved cars</Dialog.Title>
								<Dialog.Description className='text-sm text-muted-foreground'>
									{items.length} {items.length === 1 ? 'vehicle' : 'vehicles'} saved in this browser.
								</Dialog.Description>
							</div>
						</div>
						<Dialog.Close asChild>
							<Button type='button' variant='ghost' size='icon' aria-label='Close saved cars'><X /></Button>
						</Dialog.Close>
					</header>
					{items.length > 0 ? (
						<ul className='flex flex-col gap-6 p-6'>
							{items.map(car => <SavedVehicle key={car.id} snapshot={car} onClose={close} />)}
						</ul>
					) : (
						<section className='px-8 py-20 text-center'>
							<p className='text-2xl font-bold'>No saved cars yet</p>
							<p className='mt-3 text-sm text-muted-foreground'>Browse the inventory and save any cars you like.</p>
							<Dialog.Close asChild>
								<Button asChild variant='outline' className='mt-8'><Link href='/inventory'>Browse inventory</Link></Button>
							</Dialog.Close>
						</section>
					)}
				</Dialog.Content>
			</Dialog.Portal>
		</Dialog.Root>
	)
}
