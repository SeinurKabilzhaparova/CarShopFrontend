'use client'

import { API_URL } from '@/lib/api-url'
import { formatPrice } from '@/lib/cars'
import { useAuthStore } from '@/store/authStore'
import { Sparkles, X } from 'lucide-react'
import Link from 'next/link'
import { FormEvent, useRef, useState } from 'react'
import { Button } from './ui/button'
import { Input } from './ui/input'

interface AssistantReply {
	answer: string
	mode: 'catalogue' | 'gemini'
	listings: Array<{ id: string; brand: string; model: string; year: number; price: number; currency: string; mileage?: number }>
}

export default function CarShopAssistant() {
	const token = useAuthStore(s => s.token)
	return <AssistantPanel key={token ?? 'guest'} token={token} />
}

function AssistantPanel({ token }: { token: string | null }) {
	const dialog = useRef<HTMLDialogElement>(null)
	const [question, setQuestion] = useState('')
	const [messages, setMessages] = useState<Array<{ question: string; reply: AssistantReply }>>([])
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState('')
	const [useGemini, setUseGemini] = useState(false)

	async function ask(e: FormEvent) {
		e.preventDefault()
		const message = question.trim()
		if (!message || busy) return
		setBusy(true)
		setError('')
		try {
			const res = await fetch(`${API_URL}/api/assistant`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
				body: JSON.stringify({ message, useGemini: !!token && useGemini })
			})
			if (res.status === 429) throw new Error('Too many requests. Try again in a minute.')
			if (!res.ok) throw new Error('The assistant is unavailable. Try again in a moment.')
			const reply: AssistantReply = await res.json()
			setMessages(previous => [...previous.slice(-7), { question: message, reply }])
			setQuestion('')
		} catch (err) {
			setError(err instanceof Error && !/fetch/i.test(err.message) ? err.message : 'The assistant is unavailable. Try again in a moment.')
		} finally {
			setBusy(false)
		}
	}

	return (
		<>
			<Button
				type='button'
				className='fixed bottom-4 right-4 z-40 gap-2 shadow-lg sm:bottom-6 sm:right-6'
				onClick={() => dialog.current?.showModal()}
				aria-haspopup='dialog'
			>
				<Sparkles aria-hidden='true' /> Car assistant
			</Button>
			<dialog ref={dialog} aria-labelledby='car-assistant-heading' className='fixed inset-auto right-3 bottom-3 m-0 max-h-[85dvh] w-[calc(100%-1.5rem)] max-w-md overflow-hidden border border-border bg-background text-foreground shadow-xl backdrop:bg-black/40 sm:right-6 sm:bottom-6'>
				<div className='flex max-h-[85dvh] flex-col'>
					<header className='flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3'>
						<h2 id='car-assistant-heading' className='font-semibold'>CarShop assistant</h2>
						<Button variant='ghost' size='icon-sm' type='button' aria-label='Close assistant' onClick={() => dialog.current?.close()}><X /></Button>
					</header>
					<div role='log' aria-label='Assistant conversation' className='min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-sm'>
						{messages.length === 0 && <p>Tell me what you are looking for, for example: “Škoda Octavia under 300000 CZK”.</p>}
						{messages.map(({ question, reply }, index) => (
							<div key={index} className='space-y-2'>
								<p className='bg-secondary p-2 font-semibold [overflow-wrap:anywhere]'>{question}</p>
								<p className='whitespace-pre-wrap [overflow-wrap:anywhere]'>{reply.answer}</p>
								<p className='text-xs text-muted-foreground'>{reply.mode === 'gemini' ? 'Gemini explanation' : 'Catalogue results · no AI used'}</p>
								<ul className='space-y-1.5'>
									{reply.listings.map(car => <li key={car.id}>
										<Link onClick={() => dialog.current?.close()} className='underline underline-offset-2' href={`/inventory/${encodeURIComponent(car.id)}`}>
											{car.year} {car.brand} {car.model} · {formatPrice(car.price, car.currency)}
										</Link>
									</li>)}
								</ul>
							</div>
						))}
					</div>
					<form onSubmit={ask} className='shrink-0 space-y-2 border-t border-border p-3'>
						{error && <p role='alert' className='text-xs text-destructive'>{error}</p>}
						<div className='flex gap-2'>
							<Input aria-label='Ask the car assistant' maxLength={500} value={question} onChange={e => setQuestion(e.target.value)} />
							<Button type='submit' disabled={!question.trim() || busy}>{busy ? 'Wait…' : 'Ask'}</Button>
						</div>
						{token && <label className='flex items-start gap-2 text-xs text-muted-foreground'>
							<input type='checkbox' checked={useGemini} onChange={e => setUseGemini(e.target.checked)} />
							<span>Use Gemini if available. Your question and matching vehicle facts are sent to Google. Don’t include personal details.</span>
						</label>}
					</form>
				</div>
			</dialog>
		</>
	)
}
