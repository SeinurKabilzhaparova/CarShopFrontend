'use client'

import { useAuthStore } from '@/store/authStore'
import { convKey, useChatStore } from '@/store/chatStore'
import { MessageCircle, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'

export default function ChatNotifications() {
	const userId = useAuthStore(x => x.user?.id)
	const storeUserId = useChatStore(x => x._userId)
	const notice = useChatStore(x => x.notice)
	const unread = useChatStore(x => x.unread)
	const conversations = useChatStore(x => x.conversations)
	const dismiss = useChatStore(x => x.dismissNotice)
	const noticeId = notice?.messageId

	useEffect(() => {
		if (!noticeId) return
		const timer = window.setTimeout(() => dismiss(noticeId), 9000)
		return () => window.clearTimeout(timer)
	}, [dismiss, noticeId])

	if (!userId || userId !== storeUserId) return null
	const total = Object.values(unread).reduce((sum, count) => sum + count, 0)
	const ref = notice && convKey(notice.listingId, notice.otherUserId)
	const title = notice && conversations.find(x => convKey(x.listingId, x.otherUserId) === ref)?.listingTitle
	const toChat = notice && `/chats?${new URLSearchParams({ listing: notice.listingId, user: notice.otherUserId })}`

	return (
		<div className='pointer-events-none fixed bottom-4 left-4 z-40 flex max-w-[calc(100%-5rem)] flex-col items-start gap-2 sm:bottom-6 sm:left-6'>
			<div role='status' aria-atomic='true'>
				{notice && toChat && (
					<div className='pointer-events-auto flex max-w-full items-start gap-2 border border-border bg-background p-3 text-foreground shadow-lg'>
						<div className='min-w-0'>
							<p className='text-sm font-bold'>New message</p>
							{title && <p className='truncate text-xs text-muted-foreground'>{title}</p>}
							<Link className='inline-block py-1 text-xs underline underline-offset-2' href={toChat}
								onClick={() => dismiss(notice.messageId)}>Open conversation</Link>
						</div>
						<button className='shrink-0 p-1 text-muted-foreground hover:text-foreground' type='button'
							aria-label='Dismiss message notification' onClick={() => dismiss(notice.messageId)}>
							<X aria-hidden='true' className='size-4' />
						</button>
					</div>
				)}
			</div>
			{total > 0 && (
				<Link aria-label={`${total} unread ${total === 1 ? 'message' : 'messages'}. Open chats`}
					href='/chats'
					className='pointer-events-auto inline-flex items-center gap-2 border border-border bg-primary px-3 py-2 text-sm text-primary-foreground shadow-lg'>
					<MessageCircle aria-hidden='true' className='size-4' />
					<span>{total > 99 ? '99+' : total} unread</span>
				</Link>
			)}
		</div>
	)
}
