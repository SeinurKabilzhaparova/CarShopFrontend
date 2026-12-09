'use client'

import { API_URL } from '@/lib/api-url'
import { authHref } from '@/lib/auth-navigation'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from './ui/button'

interface MessageSellerButtonProps {
	listingId: string
	sellerId: string
	listingTitle: string
	listingImage?: string
	autoOpen?: boolean
	onNavigate?: () => void
}

export default function MessageSellerButton({
	listingId, sellerId, listingTitle, listingImage, autoOpen = false, onNavigate
}: MessageSellerButtonProps) {
	const router = useRouter()
	const userId = useAuthStore(x => x.user?.id)
	const addConversations = useChatStore(x => x.addConversations)
	const [pending, setPending] = useState(false)
	const [error, setError] = useState('')
	const requestedListing = useRef<string | null>(null)

	const open = useCallback(async () => {
		const path = `/inventory/${encodeURIComponent(listingId)}?contact=seller`
		if (!userId) {
			onNavigate?.()
			router.push(authHref('/login', path))
			return
		}
		setPending(true)
		setError('')
		try {
			const response = await fetch(`${API_URL}/seller/${encodeURIComponent(sellerId)}`, { cache: 'no-store' })
			if (!response.ok) throw new Error('Could not open this conversation. Please try again.')
			const seller = await response.json() as { userId: string }
			if (!seller.userId) throw new Error('This seller is not available.')
			if (seller.userId === userId) throw new Error('This is your own listing.')
			if (useAuthStore.getState().user?.id !== userId) return
			addConversations({ listingId, otherUserId: seller.userId, listingTitle, listingImage: listingImage ?? '' }, userId)
			onNavigate?.()
			const params = new URLSearchParams({ listing: listingId, user: seller.userId })
			if (autoOpen) router.replace(`/chats?${params}`)
			else router.push(`/chats?${params}`)
		} catch (error) {
			setError(error instanceof Error ? error.message : 'Could not open this conversation.')
		} finally {
			setPending(false)
		}
	}, [addConversations, autoOpen, listingId, listingImage, listingTitle, onNavigate, router, sellerId, userId])

	useEffect(() => {
		if (!autoOpen || !userId || requestedListing.current === listingId) return
		requestedListing.current = listingId
		const task = setTimeout(() => { void open() }, 0)
		return () => {
			clearTimeout(task)
			requestedListing.current = null
		}
	}, [autoOpen, listingId, open, userId])

	return (
		<div className='w-full'>
			<Button type='button' className='h-14 w-full' disabled={pending} onClick={() => { void open() }}>
				{pending ? 'Opening chat…' : 'Message seller'}
			</Button>
			{error && <p role='alert' className='mt-2 text-sm text-destructive'>{error}</p>}
		</div>
	)
}
