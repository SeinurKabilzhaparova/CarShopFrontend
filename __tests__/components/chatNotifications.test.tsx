import ChatNotifications from '@/components/chatNotifications'
import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

afterEach(() => {
	cleanup()
	useAuthStore.getState().Logout()
	void useChatStore.getState().disconnect()
})

it.each(['customer', 'seller'])('shows %s a site-wide unread badge and a link into the particular listing chat', role => {
	useAuthStore.setState({ user: { id: 'user1', role, email: 'user@example.test' } })
	useChatStore.setState({
		_userId: 'user1',
		unread: { car1_user2: 2 },
		notice: { listingId: 'car1', otherUserId: 'user2', messageId: 'msg1' },
		conversations: [{ listingId: 'car1', otherUserId: 'user2', listingTitle: 'Skoda Fabia', listingImage: '' }]
	})
	render(<ChatNotifications />)
	expect(screen.getByRole('status')).toHaveTextContent('New message')
	expect(screen.getByRole('link', { name: /2 unread messages/i })).toHaveAttribute('href', '/chats')
	expect(screen.getByRole('link', { name: 'Open conversation' })).toHaveAttribute('href', '/chats?listing=car1&user=user2')
	fireEvent.click(screen.getByRole('button', { name: 'Dismiss message notification' }))
	expect(screen.queryByText('New message')).not.toBeInTheDocument()
	expect(screen.getByRole('link', { name: /2 unread messages/i })).toBeVisible()
})

it('does not show notification data from an already signed-out account', () => {
	useAuthStore.setState({ user: { id: 'user2', role: 'customer', email: 'other@example.test' } })
	useChatStore.setState({ _userId: 'user1', unread: { car1_user2: 2 } })
	render(<ChatNotifications />)
	expect(screen.queryByRole('link')).not.toBeInTheDocument()
})
