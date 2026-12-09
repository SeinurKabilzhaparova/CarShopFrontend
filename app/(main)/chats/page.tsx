import Messenger from '@/components/messenger'

export default async function ChatsPage({
	searchParams
}: {
	searchParams: Promise<{ listing?: string | string[]; user?: string | string[] }>
}) {
	const { listing, user } = await searchParams
	const initialConversation = typeof listing === 'string' && typeof user === 'string'
		? { listingId: listing, otherUserId: user }
		: undefined
	return <Messenger
		key={initialConversation ? JSON.stringify(initialConversation) : 'inbox'}
		initialConversation={initialConversation}
	/>
}
