'use client'

import { ConversationRef, convKey, useChatStore } from '@/store/chatStore'
import { useAuthStore } from '@/store/authStore'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'

export default function Messenger({ initialConversation }: {
	initialConversation?: ConversationRef
}) {
	const user = useAuthStore(x => x.user)
	const token = useAuthStore(x=>x.token)
	const {
		conversations,
		messages,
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

	async function handleSend(e: React.FormEvent) {
		e.preventDefault()

		if (!selected || !text.trim() || !connected || sending) return
		setSending(true)
		setSendError('')
		try {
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
			<section className='flex items-center justify-center px-8 py-20'>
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
			<div className='mx-auto grid h-[75vh] max-w-6xl grid-cols-1 overflow-hidden rounded-md border border-border bg-background shadow-sm md:grid-cols-[320px_1fr]'>
				<aside
					className={`${selected ? 'hidden md:block' : 'block'} border-b border-border md:border-b-0 md:border-r`}
				>
					<header className='border-border border-b py-3.5 px-5'>
						<p className='text-xs font-semibold uppercase tracking-widest text-muted-foreground'>
							Messages
						</p>
						<h1 className='mt-1 text-xl font-bold'>Chats</h1>
										<div className='mt-3 flex items-center gap-2'>
							<span
													className={`h-2 w-2 rounded-none ${connected ? ' bg-green-600' : 'bg-red-500'}`}
							/>
							<p className=' text-sm text-muted-foreground'>
								{connected ? 'Connected' : 'Disconnected'}
							</p>
						</div>
					</header>
					<div className='max-h-65 overflow-y-auto md:max-h-none'>
						{conversations.map(conv => {
							const isActive =
								selected?.listingId === conv.listingId &&
								selected?.otherUserId === conv.otherUserId

							return (
								<Button
									key={`${conv.listingId}_${conv.otherUserId}`}
									onClick={() => setSelected(conv)}
									className={`flex h-20 w-full shrink-0 items-center justify-start gap-4 border-b border-border p-4 text-left normal-case transition ${
										isActive ? 'bg-secondary' : 'hover:bg-secondary/90'
									}`}
								>
									{conv.listingImage && <img
										src={conv.listingImage}
										alt=''
										className='h-16 w-24 shrink-0 rounded-none object-cover'
									/>}
									<div className='min-w-0 '>
										<p className='truncate font-semibold mt-1 text-muted-foreground'>
											{conv.listingTitle}
										</p>
										<p className='mb-1 text-xs text-muted-foreground'>
											Open Conversation
										</p>
									</div>
								</Button>
							)
						})}
					</div>
				</aside>

				<div
					className={`${!selected ? 'hidden md:flex' : 'flex'} min-w-0 flex-col md:flex`}
				>
					{!selected ? (
						<div className='flex flex-1 items-center justify-center p-6'>
							<p className='text-muted-foreground'>Select a conversation</p>
						</div>
					) : (
						<>
							<header className='flex items-center gap-4 border-b border-border p-5'>
								<Button
									type='button'
										variant='outline'
										onClick={() => setSelected(null)}
										className='md:hidden'
									>
										<ArrowLeft />
										Chats
									</Button>
										{selected.listingImage && <img
											src={selected.listingImage}
											alt=''
											className='h-14 w-20 shrink-0 rounded-none object-cover'
										/>}
								<div className='min-w-0'>
									<p className='text-xs font-semibold uppercase tracking-widest text-muted-foreground'>
										Conversation
									</p>
									<h2 className='truncate text-xl font-bold'>
										{selected.listingTitle}
									</h2>
								</div>
							</header>
							<div className='flex-1 overflow-y-auto bg-muted/20 p-6'>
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
													<p>{msg.message}</p>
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

							{sendError && <p role='alert' className='px-5 py-2 text-sm text-destructive'>{sendError}</p>}
							<form
								onSubmit={handleSend}
								className='flex gap-3 border-t border-border p-5'
							>
								<Input
									value={text}
									onChange={e => setText(e.target.value)}
									disabled={sending}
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
