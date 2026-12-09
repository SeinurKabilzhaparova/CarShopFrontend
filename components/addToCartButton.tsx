'use client'

import { Car } from '@/lib/cars'
import { useCartStore } from '@/store/cartStore'
import { Check, Bookmark } from 'lucide-react'
import { Button } from './ui/button'

interface AddToCartButtonProps {
	variant?: 'full' | 'icon'
	car: Car
	className?: string
}

export default function AddToCartButton({
	variant = 'full',
	car,
	className
}: AddToCartButtonProps) {
	const addToCart = useCartStore(x => x.addToCart)
	const removeFromCart = useCartStore(x => x.removeFromCart)
	const saved = useCartStore(x => x.items.some(item => item.id === car.id))

	function handleClick(e: React.MouseEvent) {
		e.preventDefault()
		if (saved) {
			removeFromCart(car.id)
		} else {
			addToCart(car)
		}
	}

	if (variant === 'icon') {
		return (
			<Button
				size='icon'
				variant='outline'
				className={className}
				type='button'
				aria-pressed={saved}
				aria-label={saved ? 'Remove saved car' : 'Save car'}
				onClick={handleClick}
			>
				{saved ? <Check /> : <Bookmark />}
			</Button>
		)
	}

	return (
		<Button
			size='lg'
			variant='outline'
			className={`h-14 w-full ${className ?? ''}`}
			type='button'
			aria-pressed={saved}
			onClick={handleClick}
		>
			{saved ? (
				<>
					<Check />
					<span>Saved</span>
				</>
			) : (
				<>
					<Bookmark />
					<span>Save car</span>
				</>
			)}
		</Button>
	)
}
