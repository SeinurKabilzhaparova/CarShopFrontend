'use client'

import { API_URL, getListingPhotoUrl } from '@/lib/api-url'
import { formatMileage, formatPrice } from '@/lib/cars'
import { inventoryHref } from '@/lib/inventory-filters'
import { useAuthStore } from '@/store/authStore'
import { ArrowRight, CarFront, Plus, Send, Sparkles, X } from 'lucide-react'
import Link from 'next/link'
import { FormEvent, useEffect, useRef, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'

interface AssistantListing {
	id: string
	brand: string
	model: string
	year: number
	price: number
	currency: string
	mileage?: number | null
	image?: string | null
	city?: string
}

interface AssistantReply {
	answer: string
	mode: 'catalogue' | 'gemini' | 'information' | 'clarification'
	listings: AssistantListing[]
	filters?: Record<string, unknown> | null
	context?: unknown
}

function OfferPhoto({ image }: { image?: string | null }) {
	const [broken, setBroken] = useState(false)
	return <div className='grid size-16 shrink-0 place-items-center overflow-hidden bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-200'>
		{image && !broken
			// Photos may come from the API host or an approved listing URL.
			// eslint-disable-next-line @next/next/no-img-element
			? <img src={getListingPhotoUrl(image)} alt='' className='size-full object-cover' onError={() => setBroken(true)} loading='lazy' />
			: <CarFront aria-hidden='true' className='size-6' />}
	</div>
}

function AssistantOffer({ car, onNavigate }: { car: AssistantListing; onNavigate: () => void }) {
	const title = `${car.year} ${car.brand} ${car.model}`
	return (
		<Link href={`/inventory/${encodeURIComponent(car.id)}`} onClick={onNavigate}
			className='flex items-center gap-3 border border-violet-200 bg-background p-2 text-foreground hover:border-violet-500 dark:border-violet-800'>
			<OfferPhoto key={car.image ?? ''} image={car.image} />
			<div className='min-w-0 flex-1'>
				<p className='font-semibold [overflow-wrap:anywhere]'>{title}</p>
				<p className='text-sm'>{formatPrice(car.price, car.currency)}</p>
				<p className='text-xs text-muted-foreground'>{[car.mileage != null ? formatMileage(car.mileage) : null, car.city].filter(Boolean).join(' · ')}</p>
			</div>
			<ArrowRight aria-hidden='true' className='mr-1 size-4 shrink-0' />
		</Link>
	)
}

function ReplySource({ mode }: { mode: AssistantReply['mode'] }) {
	if (mode === 'gemini') return <p className='text-xs font-medium text-violet-700 dark:text-violet-300'>Gemini explanation</p>
	if (mode === 'catalogue') return <p className='text-xs text-muted-foreground'>Catalogue results · no AI used</p>
	return null
}

export default function CarShopAssistant() {
	const token = useAuthStore(s => s.token)
	return <AssistantPanel key={token ?? 'guest'} token={token} />
}

function AssistantPanel({ token }: { token: string | null }) {
	const dialog = useRef<HTMLDialogElement>(null)
	const thread = useRef<HTMLDivElement>(null)
	const request = useRef<AbortController | null>(null)
	const [question, setQuestion] = useState('')
	const [messages, setMessages] = useState<Array<{ question: string; reply: AssistantReply }>>([])
	const [context, setContext] = useState<unknown>(null)
	const [pendingQuestion, setPendingQuestion] = useState('')
	const [error, setError] = useState('')
	const [useGemini, setUseGemini] = useState(false)
	const busy = !!pendingQuestion

	useEffect(() => () => request.current?.abort(), [])
	useEffect(() => {
		const history = thread.current
		if (history) history.scrollTop = history.scrollHeight
	}, [messages, pendingQuestion, error])

	function close() { dialog.current?.close() }

	function reset() {
		request.current?.abort()
		request.current = null
		setMessages([])
		setContext(null)
		setQuestion('')
		setPendingQuestion('')
		setError('')
	}

	async function ask(e: FormEvent) {
		e.preventDefault()
		const message = question.trim()
		if (!message || request.current) return
		const active = new AbortController()
		request.current = active
		setPendingQuestion(message)
		setError('')
		try {
			const res = await fetch(`${API_URL}/api/assistant`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
				body: JSON.stringify({ message, useGemini: !!token && useGemini, ...(context == null ? {} : { context }) }),
				signal: active.signal
			})
			if (res.status === 429) throw new Error('Too many requests. Try again in a minute.')
			if (!res.ok) throw new Error('The assistant is unavailable. Try again in a moment.')
			const reply: AssistantReply = await res.json()
			if (request.current !== active || active.signal.aborted) return
			setMessages(previous => [...previous.slice(-19), { question: message, reply }])
			if (reply.context !== undefined) setContext(reply.context)
			setQuestion('')
		} catch (err) {
			if (request.current === active && !active.signal.aborted) {
				setError(err instanceof Error && !/fetch/i.test(err.message) ? err.message : 'The assistant is unavailable. Try again in a moment.')
			}
		} finally {
			if (request.current === active) {
				request.current = null
				setPendingQuestion('')
			}
		}
	}

	return (
		<>
			<Button type='button' className='fixed bottom-4 right-4 z-40 gap-2 rounded-full bg-violet-700 text-white shadow-lg hover:bg-violet-800 sm:bottom-6 sm:right-6'
				onClick={() => dialog.current?.showModal()} aria-haspopup='dialog'>
				<Sparkles aria-hidden='true' /> Car assistant
			</Button>
			<dialog ref={dialog} aria-labelledby='car-assistant-heading'
				className='fixed inset-auto right-3 bottom-3 m-0 max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-xl border border-violet-200 bg-background text-foreground shadow-2xl backdrop:bg-black/40 sm:right-6 sm:bottom-6 dark:border-violet-800'>
				<div className='flex h-[min(42rem,88dvh)] flex-col'>
					<header className='flex shrink-0 items-center justify-between gap-2 border-b border-violet-200 bg-violet-50 px-3 py-2 dark:border-violet-800 dark:bg-violet-950 sm:px-4'>
						<div className='flex min-w-0 items-center gap-2'>
							<Sparkles aria-hidden='true' className='size-5 shrink-0 text-violet-700 dark:text-violet-300' />
							<h2 id='car-assistant-heading' className='font-semibold'>CarShop assistant</h2>
						</div>
						<div className='flex shrink-0 gap-1'>
							<Button variant='ghost' size='icon-sm' type='button' title='New conversation' aria-label='New conversation' onClick={reset}><Plus /></Button>
							<Button variant='ghost' size='icon-sm' type='button' aria-label='Close assistant' onClick={close}><X /></Button>
						</div>
					</header>
					<div ref={thread} role='log' aria-label='Assistant conversation' className='min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3 text-sm sm:p-4'>
						{messages.length === 0 && <div className='max-w-[94%] space-y-3 rounded-xl rounded-tl-none bg-violet-50 p-3 dark:bg-violet-950/60'>
							<p>I’m your CarShop assistant. Ask about a car term or tell me what you’re looking for.</p>
							<div className='flex flex-wrap gap-2'>
								{['What is a VIN?', 'Škoda Octavia under 400000 CZK'].map(example =>
									<button key={example} type='button' onClick={() => setQuestion(example)} disabled={busy}
										className='rounded-full border border-violet-300 px-2.5 py-1 text-left text-xs hover:bg-violet-100 disabled:opacity-50 dark:border-violet-700 dark:hover:bg-violet-900'>{example}</button>)}
							</div>
						</div>}
						{messages.map(({ question, reply }, index) => (
							<div key={index} className='flex flex-col gap-2'>
								<p className='max-w-[90%] self-end rounded-xl rounded-tr-none bg-violet-700 p-3 text-white [overflow-wrap:anywhere]'>{question}</p>
								<div className='w-fit max-w-[96%] space-y-2 rounded-xl rounded-tl-none bg-violet-50 p-3 dark:bg-violet-950/60'>
									<p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{reply.answer}</p>
									<ReplySource mode={reply.mode} />
									{reply.listings?.length > 0 && <ul aria-label='Suggested vehicles' className='space-y-2'>
										{reply.listings.slice(0, 3).map(car => <li key={car.id}><AssistantOffer car={car} onNavigate={close} /></li>)}
									</ul>}
									{reply.filters && <Link onClick={close} href={inventoryHref(reply.filters)} className='inline-flex min-h-9 items-center gap-1 font-semibold text-violet-800 underline underline-offset-2 dark:text-violet-200'>
										See all results <ArrowRight aria-hidden='true' className='size-4' />
									</Link>}
								</div>
							</div>
						))}
						{busy && <div className='flex flex-col gap-2'><p className='max-w-[90%] self-end rounded-xl bg-violet-700 p-3 text-white [overflow-wrap:anywhere]'>{pendingQuestion}</p><p role='status' className='text-muted-foreground'>Finding an answer…</p></div>}
					</div>
					<form onSubmit={ask} className='shrink-0 space-y-2 border-t border-violet-200 bg-background p-3 dark:border-violet-800'>
						{error && <p role='alert' className='text-xs text-destructive'>{error}</p>}
						<div className='flex gap-2'>
							<Input aria-label='Ask the car assistant' placeholder='Ask about cars…' maxLength={500} value={question} onChange={e => setQuestion(e.target.value)} disabled={busy} />
							<Button className='bg-violet-700 px-3 text-white hover:bg-violet-800 sm:px-4' type='submit' disabled={!question.trim() || busy}><Send aria-hidden='true' /> <span>Ask</span></Button>
						</div>
						{token && <label className='flex items-start gap-2 text-xs text-muted-foreground'>
							<input type='checkbox' checked={useGemini} onChange={e => setUseGemini(e.target.checked)} />
							<span>Use Gemini if available. CarShop shares only selected vehicle facts or a predefined topic with Google, not your message or chat history.</span>
						</label>}
					</form>
				</div>
			</dialog>
		</>
	)
}
