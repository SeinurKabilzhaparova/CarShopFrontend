'use client'

import { ConversationRef, convKey, useChatStore } from '@/store/chatStore'
import { useAuthStore } from '@/store/authStore'
import { ArrowLeft, CarFront } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'

function ListingThumbnail({ src, className }: { src: string; className: string }) {
	const [failed, setFailed] = useState(false)
	return (
		<div aria-hidden='true' className={`grid shrink-0 place-items-center overflow-hidden border border-border bg-muted ${className}`}>
			{src && !failed ? (
				// Listing images can come from the API uploads host, outside the Next image allowlist.
				// eslint-disable-next-line @next/next/no-img-element
				<img src={src} alt='' className='size-full min-h-0 object-contain' onError={() => setFailed(true)} />
			) : (
				<CarFront data-testid='car-photo-placeholder' className='size-5 text-muted-foreground' />
			)}
		</div>
	)
}

export default function Messenger({ initialConversation }: {
	initialConversation?: ConversationRef
}) {
	const user = useAuthStore(x => x.user)
	const token = useAuthStore(x=>x.token)
	const {
		conversations,
		messages,
		unread,
		markRead,
		setActiveConversation,
		loadHistory,
		sendMessage,
		joinConversation,
		leaveConversation,
		connected
	} = useChatStore()

	const [selection, setSelected] = useState<ConversationRef | null>(initialConversation ?? null)
	const [text, setText] = useState('')
	const [sending, setSending] = useState(false)
	const [sendError, setSendError] = useState('')
	const messageHistory = useRef<HTMLDivElement>(null)
	const followLatest = useRef(true)
	const previousKey = useRef<string | null>(null)
	const selected = conversations.find(c =>
		c.listingId === selection?.listingId && c.otherUserId === selection?.otherUserId)
	const listingId = selected?.listingId
	const otherUserId = selected?.otherUserId
	useEffect(() => {
		if (!listingId || !otherUserId || !token) return
		let cancelled = false
		async function openConversation(listing: string, otherUser: string, accessToken: string) {
			if (connected) await joinConversation(listing, otherUser).catch(() => {})
			if (!cancelled) await loadHistory(listing, otherUser, accessToken)
		}
		void openConversation(listingId, otherUserId, token)

		return () => {
			cancelled = true
			if (connected) void leaveConversation(listingId, otherUserId)
		}
	}, [listingId, otherUserId, token, connected, joinConversation, leaveConversation, loadHistory])

	const key = selected
		? convKey(selected.listingId, selected.otherUserId)
		: null
	const currentMessages = key ? (messages[key] ?? []) : []
	const newestMessage = currentMessages.at(-1)?.id
	const latestUnread = currentMessages.findLast(message => !message.isRead && message.receiverID === user?.id)

	useEffect(() => {
		if (!key || !setActiveConversation) return
		setActiveConversation(key)
		return () => setActiveConversation(null)
	}, [key, setActiveConversation])

	useEffect(() => {
		if (!token || !latestUnread || !markRead) return
		function readVisibleThread() {
			if (token && latestUnread && document.visibilityState !== 'hidden') void markRead(latestUnread, token)
		}
		readVisibleThread()
		document.addEventListener('visibilitychange', readVisibleThread)
		window.addEventListener('focus', readVisibleThread)
		return () => {
			document.removeEventListener('visibilitychange', readVisibleThread)
			window.removeEventListener('focus', readVisibleThread)
		}
	}, [token, latestUnread, markRead, connected])

	useEffect(() => {
		const history = messageHistory.current
		if (!history) {
			previousKey.current = null
			return
		}
		if (previousKey.current !== key || followLatest.current) {
			history.scrollTop = history.scrollHeight
			followLatest.current = true
		}
		previousKey.current = key
	}, [key, newestMessage])

	async function handleSend(e: React.FormEvent) {
		e.preventDefault()

		if (!selected || !text.trim() || !connected || sending) return
		setSending(true)
		setSendError('')
		try {
			followLatest.current = true
			await sendMessage(selected.otherUserId, selected.listingId, text.trim())
			setText('')
		} catch {
			setSendError('Could not send this message. Your draft is still here.')
		} finally {
			setSending(false)
		}
	}
	if (conversations.length === 0) {
		return (
			<section className='flex min-h-[50svh] items-center justify-center px-6 pt-24 pb-10'>
				<div className='text-center'>
					<p>Messages</p>
					<h1 className='mt-3 text-4xl font-bold'>No conversation yet</h1>
					<p>Start a conversation from a car listing page</p>
					<Button
									className='px-8 mt-4 text-sm font-semibold uppercase hover:bg-white/10'
									asChild
								>
						<Link href='/inventory'>Visit Our Store </Link>
					</Button>
				</div>
			</section>
		)
	}

	return (
		<section className='px-4 pt-20 pb-8 sm:px-8 sm:pt-24 sm:pb-12'>
			<div className='mx-auto grid h-[max(21rem,calc(100dvh-7rem))] max-w-6xl grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden border border-border bg-background shadow-sm md:h-[max(24rem,calc(100dvh-8rem))] md:grid-cols-[minmax(16rem,30%)_minmax(0,1fr)]'>
				<aside
					className={`${selected ? 'hidden md:flex' : 'flex'} min-h-0 min-w-0 flex-col md:border-r md:border-border`}
				>
					<header className='shrink-0 border-b border-border px-4 py-3 sm:px-5'>
						<p className='text-xs font-semibold uppercase tracking-widest text-muted-foreground'>
							Messages
						</p>
						<h1 className='mt-1 text-xl font-bold'>Chats</h1>
							<div className='mt-3 flex items-center gap-2'>
							<span
								aria-hidden='true'
								className={`h-2 w-2 ${connected ? 'bg-green-600' : 'bg-red-500'}`}
							/>
							<p className=' text-sm text-muted-foreground'>
								{connected ? 'Connected' : 'Disconnected'}
							</p>
						</div>
					</header>
					<div role='region' aria-label='Conversation list' className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
						{conversations.map(conv => {
							const convId = convKey(conv.listingId, conv.otherUserId)
							const isActive = key === convId
							const unreadCount = unread?.[convId] ?? 0

							return (
								<Button
									key={convId}
									type='button'
									variant='ghost'
									aria-current={isActive ? 'true' : undefined}
									onClick={() => setSelected(conv)}
									className={`flex h-auto min-h-20 w-full items-center justify-start gap-3 whitespace-normal border-b border-border px-4 py-2 text-left normal-case tracking-normal focus-visible:ring-inset ${isActive ? 'bg-secondary' : ''}`}
								>
									<ListingThumbnail key={conv.listingImage} src={conv.listingImage} className='h-14 w-21' />
									<span className='line-clamp-2 min-w-0 text-sm leading-snug [overflow-wrap:anywhere]' title={conv.listingTitle}>
										{conv.listingTitle}
									</span>
									{unreadCount > 0 && (
										<span aria-label={`${unreadCount} unread`} className='ml-auto shrink-0 bg-primary px-1.5 py-0.5 text-xs text-primary-foreground'>
											{unreadCount > 99 ? '99+' : unreadCount}
										</span>
									)}
								</Button>
							)
						})}
					</div>
				</aside>

				<div
					className={`${!selected ? 'hidden md:flex' : 'flex'} min-h-0 min-w-0 flex-col`}
				>
					{!selected ? (
						<div className='flex flex-1 items-center justify-center p-6'>
							<p className='text-muted-foreground'>Select a conversation</p>
						</div>
					) : (
						<>
							<header className='shrink-0 border-b border-border px-3 py-2 sm:px-5 sm:py-3'>
								<Button
									type='button'
									variant='ghost'
									size='sm'
									onClick={() => setSelected(null)}
									className='-ml-2 mb-1 md:hidden'
								>
									<ArrowLeft aria-hidden='true' />
									Chats
								</Button>
								<div className='flex items-center gap-3'>
									<ListingThumbnail key={selected.listingImage} src={selected.listingImage} className='h-14 w-21 sm:h-16 sm:w-24' />
									<div className='min-w-0'>
										<p className='text-xs font-semibold uppercase tracking-widest text-muted-foreground'>
											Conversation
										</p>
										<h2 className='line-clamp-2 text-base font-bold leading-tight [overflow-wrap:anywhere] sm:text-lg' title={selected.listingTitle}>
											{selected.listingTitle}
										</h2>
										<Link
											href={`/inventory/${encodeURIComponent(selected.listingId)}`}
											className='mt-1 inline-block text-xs underline underline-offset-2'
										>
											View listing
										</Link>
									</div>
								</div>
							</header>
							<div
								ref={messageHistory}
								role='region'
								aria-label='Message history'
								onScroll={e => {
									const history = e.currentTarget
									followLatest.current = history.scrollHeight - history.clientHeight - history.scrollTop < 48
								}}
								className='min-h-0 flex-1 overflow-y-auto overscroll-contain bg-muted/20 p-3 sm:p-6'
							>
								{currentMessages.length === 0 ? (
									<div className='flex h-full items-center justify-center'>
										<p className='text-muted-foreground'>No messages yet</p>
									</div>
								) : (
									currentMessages.map(msg => {
										const isMine = msg.senderID === user?.id

										return (
											<div
												key={msg.id}
												className={`mb-4 flex ${isMine ? 'justify-end' : 'justify-start'}`}
											>
												<div
													className={`max-w-[85%] rounded-none text-sm shadow-sm sm:max-w-[70%] px-4 py-3 ${isMine ? 'bg-primary text-primary-foreground' : 'border border-border bg-background'}`}
												>
													<p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{msg.message}</p>
													<div className='mt-2 flex items-center gap-2 text-xs opacity-70'>
														<span>
															{new Date(msg.createdAt).toLocaleTimeString([], {
																hour: '2-digit',
																minute: '2-digit'
															})}
														</span>
														{isMine && (
															<span>{msg.isRead ? 'Read' : 'Sent'}</span>
														)}
													</div>
												</div>
											</div>
										)
									})
								)}
							</div>

							{sendError && <p role='alert' className='shrink-0 px-3 py-2 text-sm text-destructive sm:px-5'>{sendError}</p>}
							<form
								onSubmit={handleSend}
								className='flex shrink-0 gap-2 border-t border-border p-3 sm:gap-3 sm:px-5'
							>
								<Input
									value={text}
									onChange={e => setText(e.target.value)}
									disabled={sending}
									aria-label='Message'
									placeholder='Type a message...'
									className='h-12 flex-1 rounded-none'
								/>
								<Button
									type='submit'
									disabled={!text.trim() || !connected || sending}
									className='h-12 rounded-none px-5'
								>
									Send
								</Button>
							</form>
						</>
					)}
				</div>
			</div>
		</section>
	)
}
