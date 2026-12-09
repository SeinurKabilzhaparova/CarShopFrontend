import SignupForm from '@/components/signup-form'
import { authDestination } from '@/lib/auth-navigation'

export default async function SignupPage({
	searchParams
}: { searchParams: Promise<{ next?: string | string[] }> }) {
	return <SignupForm nextPath={authDestination((await searchParams).next)} />
}
