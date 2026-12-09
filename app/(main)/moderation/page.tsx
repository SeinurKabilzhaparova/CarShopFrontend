'use client'

import { Button } from '@/components/ui/button'
import type { apiListing } from '@/lib/api'
import { API_URL, getListingPhotoUrl } from '@/lib/api-url'
import { authHref } from '@/lib/auth-navigation'
import { formatPrice } from '@/lib/cars'
import { useAuthStore } from '@/store/authStore'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Image from 'next/image'
import Link from 'next/link'

export default function ModerationPage() {
	const token = useAuthStore(state => state.token)
	if (!token) return <section className='mx-auto max-w-3xl px-6 pb-12 pt-28'><h1 className='text-2xl font-bold'>Listing moderation</h1><Button asChild className='mt-4'><Link href={authHref('/login', '/moderation')}>Sign in</Link></Button></section>
	return <Queue key={token} token={token} />
}

function Queue({ token }: { token: string }) {
	const queryClient = useQueryClient()
	const queryKey = ['moderation-queue', token]
	const authorization = { Authorization: `Bearer ${token}` }
	const queue = useQuery({
		queryKey,
		queryFn: async () => {
			const res = await fetch(`${API_URL}/api/listing/moderation/queue`, { headers: authorization, cache: 'no-store' })
			if (res.status === 401 || res.status === 403) return null
			if (!res.ok) throw new Error('Could not load the review queue.')
			return await res.json() as apiListing[]
		}
	})
	const decision = useMutation({
		mutationFn: async ({ id, next }: { id: string; next: 'approve' | 'reject' }) => {
			const res = await fetch(`${API_URL}/api/listing/${encodeURIComponent(id)}/${next}`, { method: 'PUT', headers: authorization })
			if (res.status === 409) throw new Error('Another reviewer changed this listing. The queue is being refreshed.')
			if (!res.ok) throw new Error('Could not update this listing.')
			return { id, next }
		},
		onSettled: async () => {
			await Promise.all([
				queryClient.invalidateQueries({ queryKey }),
				queryClient.invalidateQueries({ queryKey: ['listings'] }),
				queryClient.invalidateQueries({ queryKey: ['same-model'] }),
				queryClient.invalidateQueries({ queryKey: ['cars'] })
			])
		}
	})
	return (
		<section className='mx-auto min-h-[50svh] max-w-5xl space-y-5 px-6 pb-16 pt-28'>
			<h1 className='text-3xl font-bold'>Listing moderation</h1>
			{queue.isPending && <p role='status'>Loading pending listings…</p>}
			{queue.isError && <p role='alert'>{queue.error.message} <Button variant='link' onClick={() => { void queue.refetch() }}>Try again</Button></p>}
			{queue.data === null && <p>You do not have moderator access.</p>}
			{queue.data?.length === 0 && <p role='status'>No listings waiting for review.</p>}
			{decision.isError && <p role='alert' className='text-destructive'>{decision.error.message}</p>}
			{decision.isSuccess && <p role='status'>Listing {decision.data.next === 'approve' ? 'approved and published' : 'rejected'}.</p>}
			{queue.data?.map(item => (
				<article key={item.id} className='space-y-3 border border-border p-5'>
					<h2 className='text-xl font-semibold'>{item.car.year} {item.car.brand} {item.car.model}</h2>
					<p className='text-sm text-muted-foreground'>{item.city} · {formatPrice(item.car.price.amount, item.car.price.currency)}</p>
					<p className='whitespace-pre-wrap break-words'>{item.description}</p>
					<div className='flex flex-wrap gap-3'>
						{item.carImages?.map((photo, index) => {
							const url = getListingPhotoUrl(photo)
							return <Image key={`${photo}-${index}`} src={url} alt={`Vehicle photo ${index + 1}`} width={160} height={100} unoptimized={url.startsWith(`${API_URL}/uploads/`)} className='h-24 w-36 object-contain' />
						})}
					</div>
					<div className='flex flex-wrap gap-3'>
						<Button onClick={() => decision.mutate({ id: item.id, next: 'approve' })} disabled={decision.isPending}>Approve and publish</Button>
						<Button variant='outline' onClick={() => decision.mutate({ id: item.id, next: 'reject' })} disabled={decision.isPending}>Reject</Button>
					</div>
				</article>
			))}
		</section>
	)
}
