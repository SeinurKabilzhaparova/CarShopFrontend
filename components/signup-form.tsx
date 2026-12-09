'use client'

import { Button } from '@/components/ui/button'
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { SignUpFormSchema } from '@/lib/schemas'
import { cn } from '@/lib/utils'
import { authDestination, authHref } from '@/lib/auth-navigation'
import { useAuthStore } from '@/store/authStore'
import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import z from 'zod'

type SignUpData = z.infer<typeof SignUpFormSchema>

export default function SignupForm({
	className,
	nextPath = '/inventory',
	...props
}: React.ComponentProps<'div'> & { nextPath?: string }) {
	const {
		register,
		handleSubmit,
		setError,
		formState: { errors, isSubmitting }
	} = useForm<SignUpData>({ resolver: zodResolver(SignUpFormSchema) })

	const Register = useAuthStore(x => x.Register)
	const router = useRouter()
	async function onSubmit(data: SignUpData) {
		try {
			await Register(data.email, data.password)
			router.push(authDestination(nextPath))
		} catch {
			setError('root', { message: 'Could not create your account. Please try again.' })
		}
	}
	return (
		<div className={cn('flex flex-col gap-8', className)} {...props}>
			<form onSubmit={handleSubmit(onSubmit)}>
				<FieldGroup>
					<div className='flex flex-col items-center gap-3 text-center'>
						<Link href='/' className='text-xl font-bold uppercase tracking-[0.18em]'>
							CarHub
						</Link>
						<h1 className='text-2xl font-bold'>Create account</h1>
						{nextPath === '/seller/dashboard' && <FieldDescription>After signing up, create your seller profile. The same account can browse and message other sellers.</FieldDescription>}
						<FieldDescription>
							Already have an account? <Link href={authHref('/login', nextPath)} className='font-semibold text-foreground hover:underline'>Sign in</Link>
						</FieldDescription>
					</div>
					<Field>
						<FieldLabel htmlFor='email'>Email</FieldLabel>
						<Input
							id='email'
							type='email'
							placeholder='m@example.com'
							{...register('email')}
						/>
						{errors.email && <p className='text-sm text-destructive mt-1'>{errors.email.message}</p>}
					</Field>
					<Field>
						<FieldLabel htmlFor='password'>Password</FieldLabel>
						<Input
							id='password'
							type='password'
							placeholder='••••••••'
							{...register('password')}
						/>
						{errors.password && <p className='text-sm text-destructive mt-1'>{errors.password.message}</p>}
					</Field>
					<Field>
						{errors.root && <p role='alert' className='text-sm text-destructive'>{errors.root.message}</p>}
						<Button type='submit' disabled={isSubmitting} size='lg' className='w-full'>
							{isSubmitting ? 'Creating...' : 'Create Account'}
						</Button>
					</Field>
				</FieldGroup>
			</form>
			{nextPath === '/inventory' && (
				<Link href={authHref('/signup', '/seller/dashboard')} className='text-center text-sm underline'>Create an account to sell a car</Link>
			)}
		</div>
	)
}
