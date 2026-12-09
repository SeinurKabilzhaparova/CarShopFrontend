import Footer from '@/components/footer'
import { Header } from '@/components/header'
import type { ReactNode } from 'react'

export default function SellerLayout({ children }: { children: ReactNode }) {
	return <><Header /><main className='pt-16 md:pt-20'>{children}</main><Footer /></>
}
