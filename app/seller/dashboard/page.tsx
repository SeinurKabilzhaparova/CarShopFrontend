'use client'

import CreateSellerForm from '@/components/createSellerForm'
import SellerInfoHeader from '@/components/sellerInfoHeader'
import SellerListings from '@/components/sellerListings'
import { Button } from '@/components/ui/button'
import { API_URL } from '@/lib/api-url'
import { authHref } from '@/lib/auth-navigation'
import { useAuthStore } from '@/store/authStore'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { Seller } from '@/components/sellerInfoHeader'

export default function SellerDashboard() {
	const token = useAuthStore(state => state.token)

	if (!token) {
		return (
			<section className='mx-auto max-w-xl px-6 py-24'>
				<h1 className='mb-4 text-2xl font-bold'>Sell a car</h1>
				<p className='mb-6'>Sign in or create an account to list a vehicle.</p>
				<div className='flex flex-wrap gap-3'><Button asChild><Link href={authHref('/login', '/seller/dashboard')}>Sign in</Link></Button><Button asChild variant='outline'><Link href={authHref('/signup', '/seller/dashboard')}>Create an account</Link></Button></div>
			</section>
		)
	}

	return <SellerDashboardContent key={token} token={token} />
}

function SellerDashboardContent({ token }: { token: string }) {
	const router = useRouter()
	const [profile, setProfile] = useState<Seller | null>()
	const [error, setError] = useState(false)
	const [attempt, setAttempt] = useState(0)

	function reload() {
		setProfile(undefined)
		setError(false)
		setAttempt(value => value + 1)
	}

	useEffect(() => {
		const controller = new AbortController()
		async function loadProfile() {
			try {
				const response = await fetch(`${API_URL}/seller/me`, {
					headers: { Authorization: `Bearer ${token}` },
					signal: controller.signal
				})
				if (response.status === 404) {
					if (!controller.signal.aborted) setProfile(null)
					return
				}
				if (!response.ok) throw new Error('Could not load seller profile')
				const seller: Seller = await response.json()
				if (!controller.signal.aborted) setProfile(seller)
			} catch {
				if (!controller.signal.aborted) setError(true)
			}
		}
		void loadProfile()
		return () => controller.abort()
	}, [token, attempt])

	if (error) return <div className='px-6 py-20'><p role='alert'>Could not load your seller profile.</p><Button onClick={reload}>Try again</Button></div>
	if (profile === undefined) return <p className='px-6 py-20' role='status'>Loading seller profile…</p>
	if (!profile) return <><ModeratorNavigation token={token} /><CreateSellerForm token={token} onCreated={() => router.push('/seller/listings/new')} /></>

	return <><SellerInfoHeader seller={profile} /><ModeratorNavigation token={token} /><SellerListings token={token} /></>
}


function ModeratorNavigation({ token }: { token: string }) {
	const { data } = useQuery({
		queryKey: ['moderation-access', token],
		queryFn: async () => {
			const res = await fetch(`${API_URL}/api/listing/moderation/queue`, { headers: { Authorization: `Bearer ${token}` } })
			return res.ok
		},
		retry: false,
		staleTime: 60_000
	})
	return data ? <div className='mx-auto mt-5 max-w-7xl px-6 md:px-12'><Button asChild variant='outline'><Link href='/moderation'>Review pending listings</Link></Button></div> : null
}
