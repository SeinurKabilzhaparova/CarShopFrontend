import { convKey, useChatStore } from '@/store/chatStore'
import { fetchListingById } from '@/lib/api'
import { act } from '@testing-library/react'
import { beforeEach, vi } from 'vitest'

vi.mock('@/lib/api', () => ({ fetchListingById: vi.fn().mockResolvedValue(null) }))

const hub = vi.hoisted(() => ({
	on: vi.fn(),
	onreconnecting: vi.fn(),
	onreconnected: vi.fn(),
	onclose: vi.fn(),
	start: vi.fn().mockResolvedValue(undefined),
	stop: vi.fn().mockResolvedValue(undefined),
	invoke: vi.fn().mockResolvedValue(undefined),
	state: 'Connected'
}))

vi.mock('@microsoft/signalr', () => ({
	HubConnectionBuilder: class {
		withUrl() { return this }
		withAutomaticReconnect() { return this }
		build() { return hub }
	},
	HubConnectionState: { Connected: 'Connected' }
}))

beforeEach(() => {
	vi.clearAllMocks()
	localStorage.clear()
	vi.stubGlobal('fetch', vi.fn())

	useChatStore.setState({
		conversations: [],
		messages: {},
		connected: false,
		_hub: null,
		_userId: undefined
	})
})
afterEach(() => {
	vi.unstubAllGlobals()
})

describe('chat connection and inbox', () => {
	it('loads existing server conversations for a seller with an empty browser', async () => {
		const ref = { listingId: 'listing1', otherUserId: 'buyer1' }
		vi.mocked(fetch).mockResolvedValueOnce(Response.json([ref]))
		vi.mocked(fetchListingById).mockResolvedValueOnce({
			id: 'listing1', year: 2020, brand: 'Skoda', name: 'Fabia', price: 180000, sellerId: 'seller1'
		})
		await useChatStore.getState().connect('seller-token', 'seller1')
		expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/chat/conversations'), {
			headers: { Authorization: 'Bearer seller-token' }
		})
		expect(useChatStore.getState().conversations).toEqual([
			{ ...ref, listingTitle: '2020 Skoda Fabia', listingImage: '' }
		])
	})

	it('discovers a new buyer conversation without first joining its room', async () => {
		vi.mocked(fetch).mockResolvedValueOnce(Response.json([]))
		await useChatStore.getState().connect('seller-token', 'seller1')
		const callback = hub.on.mock.calls.find(([event]) => event === 'ConversationAvailable')?.[1]
		expect(typeof callback).toBe('function')
		callback({ listingId: 'listing1', otherUserId: 'buyer1' })
		callback({ listingId: 'listing1', otherUserId: 'buyer1' })
		expect(useChatStore.getState().conversations).toMatchObject([
			{ listingId: 'listing1', otherUserId: 'buyer1' }
		])
		expect(hub.invoke).not.toHaveBeenCalled()
	})

	it('refreshes missed conversation references after reconnect', async () => {
		vi.mocked(fetch).mockResolvedValueOnce(Response.json([]))
		await useChatStore.getState().connect('seller-token', 'seller1')
		hub.onreconnecting.mock.calls[0][0]()
		expect(useChatStore.getState().connected).toBe(false)
		vi.mocked(fetch).mockResolvedValueOnce(Response.json([{ listingId: 'l2', otherUserId: 'b2' }]))
		hub.onreconnected.mock.calls[0][0]()
		await vi.waitFor(() => expect(useChatStore.getState().conversations).toHaveLength(1))
		expect(useChatStore.getState().connected).toBe(true)
	})

	it('does not apply an old account inbox response after logout', async () => {
		let resolve!: (response: Response) => void
		vi.mocked(fetch).mockImplementationOnce(() => new Promise(r => { resolve = r }))
		const state = useChatStore.getState()
		state.loadConversations('seller1')
		const request = state.syncConversations('seller-token', 'seller1')
		await state.disconnect()
		state.loadConversations('buyer1')
		resolve(Response.json([{ listingId: 'old-listing', otherUserId: 'old-user' }]))
		await request
		expect(useChatStore.getState().conversations).toEqual([])
		expect(useChatStore.getState().messages).toEqual({})
	})

	it('propagates a failed send instead of reporting success', async () => {
		vi.mocked(fetch).mockResolvedValueOnce(Response.json([]))
		await useChatStore.getState().connect('seller-token', 'seller1')
		hub.invoke.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline'))
		await expect(useChatStore.getState().sendMessage('buyer1', 'l1', 'Hello'))
			.rejects.toThrow('offline')
		expect(hub.invoke.mock.calls).toEqual([
			['JoinConversation', 'l1', 'buyer1'], ['SendMessage', 'buyer1', 'l1', 'Hello']
		])
	})
})

describe('chatStore initial state', () => {
	it('null', () => {
		expect(useChatStore.getState().conversations).toHaveLength(0)
		expect(useChatStore.getState().messages).toEqual({})
		expect(useChatStore.getState().connected).toBe(false)
		expect(useChatStore.getState()._hub).toBe(null)
		expect(useChatStore.getState()._userId).toBe(undefined)
	})
})
describe('convKey', () => {
	it('creates key from listingId and otherUserId', () => {
		expect(convKey('car1', 'user2')).toBe('car1_user2')
	})
})
describe('addConversations', () => {
	it('adds conversation', () => {
		const conversation = {
			listingId: '1',
			otherUserId: '2',
			listingTitle: 'BMW X5',
			listingImage: 'bmw.jpg'
		}

		act(() => {
			useChatStore.getState().addConversations(conversation, 'user1')
		})

		expect(useChatStore.getState().conversations).toHaveLength(1)
		expect(useChatStore.getState().conversations[0]).toEqual(conversation)
	})
	it('without duplicate', () => {
		const conversation = {
			listingId: '1',
			otherUserId: '2',
			listingTitle: 'BMW X5',
			listingImage: 'bmw.jpg'
		}

		act(() => {
			useChatStore.getState().addConversations(conversation, 'user1')
			useChatStore.getState().addConversations(conversation, 'user1')
		})

		expect(useChatStore.getState().conversations).toHaveLength(1)
	})
	it('new in the front', () => {
		const conversation1 = {
			listingId: '1',
			otherUserId: '2',
			listingTitle: 'BMW X5',
			listingImage: 'bmw.jpg'
		}
		const conversation2 = {
			listingId: '3',
			otherUserId: '5',
			listingTitle: 'Tesla X5',
			listingImage: 'tesla.jpg'
		}
		useChatStore.getState().addConversations(conversation1, 'user1')
		useChatStore.getState().addConversations(conversation2, 'user1')
		expect(useChatStore.getState().conversations[0]).toEqual(conversation2)
		expect(useChatStore.getState().conversations[1]).toEqual(conversation1)
	})
	it('localStorage not null', () => {
		const conversation2 = {
			listingId: '3',
			otherUserId: '5',
			listingTitle: 'Tesla X5',
			listingImage: 'tesla.jpg'
		}
		useChatStore.getState().addConversations(conversation2, 'user1')
		const result = localStorage.getItem('chat_convs_user1')
		expect(result).not.toBeNull()

		const data = JSON.parse(result!)
		expect(data).toHaveLength(1)
		expect(data[0].listingId).toBe('3')
	})
})
describe('loadConv', () => {
	it('load', () => {
		const t = [
			{
				listingId: '1',
				otherUserId: '2',
				listingTitle: 'Tesla',
				listingImage: ''
			}
		]
		localStorage.setItem('chat_convs_user1', JSON.stringify(t))
		useChatStore.getState().loadConversations('user1')
		const result = localStorage.getItem('chat_convs_user1')
		expect(result).not.toBeNull()
	})
	it('without key', () => {
		expect(() =>
			useChatStore.getState().loadConversations('user7')
		).not.toThrow()
	})
	it('not json', () => {
		localStorage.setItem('chat_convs_user1', 'text{{{')
		expect(() =>
			useChatStore.getState().loadConversations('user1')
		).not.toThrow()
	})
})
describe('disconnect', () => {
	it('test', () => {
		useChatStore.setState({ connected: true })
		useChatStore.getState().disconnect()
		expect(useChatStore.getState().connected).toBe(false)
		expect(useChatStore.getState()._hub).toBeNull()
		expect(useChatStore.getState()._userId).toBeUndefined()
	})
})
describe('loadHistory', () => {
	const mockMessages = [
		{
			id: 'msg-1',
			senderID: 'u-1',
			receiverID: 'u-2',
			listingID: 'l-1',
			message: 'Hello',
			isRead: false,
			createdAt: '2024-01-01T10:00:00Z'
		},
		{
			id: 'msg-2',
			senderID: 'u-2',
			receiverID: 'u-1',
			listingID: 'l-1',
			message: 'Hi there',
			isRead: true,
			createdAt: '2024-01-01T10:01:00Z'
		}
	]
	it('test1', async () => {
		vi.mocked(fetch).mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce(mockMessages)
		} as unknown as Response)
		await useChatStore.getState().loadHistory('l-1', 'u-2', 'token')
		const key = convKey('l-1','u-2')
		const state = useChatStore.getState()
		

		expect(fetch).toHaveBeenCalledWith(
			expect.stringContaining('l-1/u-2'),
			expect.objectContaining({
				headers: expect.objectContaining({ Authorization: 'Bearer token' })
			})
		)
		expect(state.messages[key]).toHaveLength(2)
		
		
	})
})
