'use client'

import AddToCartButton from '@/components/addToCartButton'
import SimilarListings from '@/components/similar-listings'
import FadeIn from '@/components/animations/FadeIn'
import MessageSellerButton from '@/components/messageSellerButton'
import { fetchListingById } from '@/lib/api'
import { formatMileage, formatPrice } from '@/lib/cars'
import { API_URL } from '@/lib/api-url'
import { useQuery } from '@tanstack/react-query'
import {
	ArrowLeft,
	ArrowUp10,
	Calendar,
	Fuel,
	Gauge
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'




export default  function CarDetail() {
	const param = useParams()
	const  id  =  param.id as string
	const contactSeller = useSearchParams().get('contact') === 'seller'
	const {
		data: car,
		isPending: isCarPending,
		isLoading: isCarLoading
	} = useQuery({
		queryKey: ['car', id],
		queryFn: () => fetchListingById(id)
	})

	if (isCarPending || isCarLoading) return (<p className='px-6 py-20'>Loading...</p>)
	if (!car) return (<p className='px-6 py-20'>Car not found</p>)

	const values = {
		year: String(car.year),
		mileage: typeof car.mileage === 'number' ? formatMileage(car.mileage) : car.mileage,
		transmission: car.transmission,
		fuelType: car.fuelType
	}
	const specs = [
		{
			icon: Calendar,
			label: 'Year',
			key: 'year' as const
		},
		{
			icon: Gauge,
			label: 'Mileage',
			key: 'mileage' as const
		},
		{
			icon: ArrowUp10,
			label: 'Transmission',
			key: 'transmission' as const
		},
		{
			icon: Fuel,
			label: 'Fuel Type',
			key: 'fuelType' as const
		}
	]
	
	return (
		<section className='min-h-screen bg-background text-foreground'>
			<div className='border-b border-border px-6 pt-20 pb-4 md:px-12 md:pt-24'>
				<div className='mx-auto max-w-7xl'>
					<FadeIn trigger='mount'>
						<Link href='/inventory' className='inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors'>
							<ArrowLeft className='h-4 w-4' />
							All Vehicles
						</Link>
					</FadeIn>
				</div>
			</div>

			<section className='px-6 py-12 md:px-12 md:py-20'>
				<div className='mx-auto max-w-7xl'>
					<div className='grid grid-cols-1 gap-12 lg:grid-cols-5 lg:gap-16'>
						<div className='lg:col-span-3'>
							<FadeIn>
								<div className='relative aspect-[4/3] overflow-hidden bg-muted'>
									{car.image ? (
									<Image
										src={car.image}
						unoptimized={car.image.startsWith(`${API_URL}/uploads/`)}
										alt={`${car.brand} ${car.name}`}
										fill
										className='object-cover'
									/>
								) : (
									<div className='flex h-full w-full items-center justify-center bg-secondary text-muted-foreground'>
										No image
									</div>
								)}
									{car.featured && (
										<div className='absolute left-3 top-3 bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-black md:left-4 md:top-4 md:px-3 md:py-1.5'>
											Featured
										</div>
									)}
								</div>
							</FadeIn>
						</div>

						<div className='lg:col-span-2 lg:sticky lg:top-24 lg:self-start'>
							<FadeIn delay={0.2}>
								<p className='text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground'>
									{car.brand}
								</p>
								<h1 className='mt-2 text-3xl font-bold uppercase tracking-tight md:text-4xl'>{car.name}</h1>
								<p className='mt-2 text-sm text-muted-foreground'>{car.year}</p>
								<div className='mt-6 border-t border-border pt-6'>
									<p className='text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground'>
										Asking Price
									</p>
									<p className='mt-2 text-3xl font-bold tracking-tight md:text-4xl'>
										{formatPrice(car.price, car.currency)}
									</p>
									<div className='grid grid-cols-2 mt-6 gap-px bg-border border border-border'>
										{specs.map(({ icon: Icon, label, key }) => (
											<div className='bg-secondary px-5 py-5' key={label}>
												<div className='flex items-center gap-2 text-muted-foreground'>
													<Icon className='h-4 w-4' />
													<p className='text-[10px] font-bold uppercase tracking-wider'>
														{label}
													</p>
												</div>
												<p className='mt-2 text-sm font-semibold'>{values[key] || 'Not specified'}</p>
											</div>
										))}
									</div>
									<div className='flex flex-col gap-3 mt-6'>
										{car.listingStatus === 3 ? <p className='bg-secondary p-4 text-center font-semibold'>Sold</p> : <MessageSellerButton
											listingId={car.id}
											sellerId={car.sellerId}
											listingTitle={`${car.brand} ${car.name}`}
											listingImage={car.image}
											autoOpen={contactSeller}
										/>}
										{car.listingStatus !== 3 && <AddToCartButton car={car} />}
									</div>
									{car.listingStatus !== 3 && <p className='mt-4 text-center text-xs text-muted-foreground'>Arrange a viewing or test drive directly with the seller.</p>}
								</div>
							</FadeIn>
						</div>
						<div className='col-span-1 lg:col-span-5'><SimilarListings key={car.id} car={car} /></div>
					</div>
				</div>
			</section>
		</section>
	)
}
