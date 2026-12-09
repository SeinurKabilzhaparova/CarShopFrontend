import { Car, formatMileage, formatPrice } from '@/lib/cars'
import { API_URL } from '@/lib/api-url'
import Image from 'next/image'
import Link from 'next/link'
import AddToCartButton from './addToCartButton'
import { Button } from './ui/button'

export default function CarCard({ car }: { car: Car }) {
	const href = `/inventory/${encodeURIComponent(car.id)}`
	const specs = [
		typeof car.mileage === 'number' ? formatMileage(car.mileage) : car.mileage,
		car.transmission,
		car.fuelType
	].filter(Boolean).join(' · ')
	return (
		<article className='flex h-full flex-col'>
			<Link href={href} aria-label={`View ${car.brand} ${car.name}, ${car.year}`} className='group relative block aspect-[4/3] overflow-hidden bg-muted'>
				{car.image ? (
					<Image
						src={car.image}
						unoptimized={car.image.startsWith(`${API_URL}/uploads/`)}
						alt={`${car.brand} ${car.name}`}
						fill
						sizes='(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
						className='object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105'
					/>
				) : <div className='flex h-full items-center justify-center bg-secondary text-muted-foreground'>No image</div>}
				<div className='absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent' />
				{car.featured && <div className='absolute left-3 top-3 bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-black'>Featured</div>}
				<div className='absolute bottom-4 right-4 text-xs font-semibold tracking-wider text-white'>{car.year}</div>
			</Link>
			<div className='flex flex-1 flex-col border border-t-0 border-border p-5 md:p-6'>
				<p className='text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground'>{car.brand}</p>
				<h3 className='mt-2 text-lg font-bold leading-tight md:text-xl'><Link href={href} className='hover:underline'>{car.name}</Link></h3>
				{specs && <p className='mt-2 text-sm text-muted-foreground'>{specs}</p>}
				<div className='mt-auto pt-5'>
					<p className='border-t border-border pt-4 text-xl font-bold tracking-tight'>{formatPrice(car.price, car.currency)}</p>
					<div className='mt-3 flex flex-wrap items-center gap-2'>
						<Button variant='outline' size='sm' asChild><Link href={href}>View listing</Link></Button>
						<AddToCartButton variant='icon' car={car} />
					</div>
				</div>
			</div>
		</article>
	)
}
