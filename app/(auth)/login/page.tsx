import { LoginForm } from '@/components/login-form'
import { authDestination } from '@/lib/auth-navigation'

export default async function LoginPage({
	searchParams
}: { searchParams: Promise<{ next?: string | string[] }> }) {
	return <LoginForm nextPath={authDestination((await searchParams).next)} />
}
