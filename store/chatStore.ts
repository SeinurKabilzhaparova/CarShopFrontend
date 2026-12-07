import { API_URL } from '@/lib/api-url'
import { fetchListingById } from '@/lib/api'
import * as signalR from '@microsoft/signalr'
import { create } from 'zustand'

export interface ChatMsg {
	id: string
	senderID: string
	receiverID: string
	listingID: string
	message: string
	isRead: boolean
	createdAt: string
}

export interface ConversationRef {
	listingId: string
	otherUserId: string
}

export interface Conversation extends ConversationRef {
	listingTitle: string
	listingImage: string
}

function fallbackTitle(listingId: string) {
	return `Listing ${listingId.slice(0, 8)}`
}

export function convKey(listingId: string, otherUserId: string) {
	return `${listingId}_${otherUserId}`
}

interface ChatState {
	conversations: Conversation[]
	messages: Record<string, ChatMsg[]>
	connected: boolean
	_hub: signalR.HubConnection | null
	_userId: string | undefined
	loadHistory: (listingId: string, otherUserId: string, token: string) => Promise<void>
	sendMessage: (receiverId: string, listingId: string, text: string) => Promise<void>
	joinConversation: (listingId: string, otherUserId: string) => Promise<void>
	leaveConversation: (listingId: string, otherUserId: string) => Promise<void>
	loadConversations: (userId: string) => void
	syncConversations: (token: string, userId: string) => Promise<void>
	addConversations: (conv: Conversation, userId: string) => void
	connect: (token: string, userId: string) => Promise<void>
	disconnect: () => Promise<void>
}

function saveConversations(userId: string, conversations: Conversation[]) {
	try {
		localStorage.setItem(`chat_convs_${userId}`, JSON.stringify(conversations))
	} catch { /* The inbox still works when storage is unavailable. */ }
}

export const useChatStore = create<ChatState>()((set, get) => {
	const addRefs = async (refs: ConversationRef[], userId: string, hub: signalR.HubConnection | null) => {
		const isCurrent = () => get()._userId === userId && get()._hub === hub
		if (!isCurrent()) return
		const seen = new Set(get().conversations.map(c => convKey(c.listingId, c.otherUserId)))
		const missing = refs.filter(ref => {
			const key = convKey(ref.listingId, ref.otherUserId)
			if (seen.has(key)) return false
			seen.add(key)
			return true
		})
		if (missing.length) {
			set(state => {
				const conversations = [
					...missing.map(ref => ({
						...ref, listingTitle: fallbackTitle(ref.listingId), listingImage: ''
					})),
					...state.conversations
				]
				saveConversations(userId, conversations)
				return { conversations }
			})
		}
		const ids = [...new Set(refs.map(ref => ref.listingId))]
			.filter(id => get().conversations.some(c => c.listingId === id && c.listingTitle === fallbackTitle(id)))
		for (let i = 0; i < ids.length && isCurrent(); i += 8) {
			await Promise.all(ids.slice(i, i + 8).map(async id => {
				const car = await fetchListingById(id)
				if (!car || !isCurrent()) return
				set(state => {
					const conversations = state.conversations.map(c =>
						c.listingId === id && c.listingTitle === fallbackTitle(id)
							? { ...c, listingTitle: `${car.year} ${car.brand} ${car.name}`, listingImage: car.image ?? '' }
							: c
					)
					saveConversations(userId, conversations)
					return { conversations }
				})
			}))
		}
	}
	return {
		conversations: [],
		messages: {},
		connected: false,
		_hub: null,
		_userId: undefined,
		async connect(token, userId) {
			if (get()._hub) return
			if (get()._userId !== userId) get().loadConversations(userId)
			const hub = new signalR.HubConnectionBuilder()
				.withUrl(`${API_URL}/hub/chat`, { accessTokenFactory: () => token })
				.withAutomaticReconnect()
				.build()
			set({ _hub: hub, _userId: userId })
			const isCurrent = () => get()._hub === hub

			hub.on('ReceiveMessage', (msg: ChatMsg) => {
				if (!isCurrent()) return
				const otherId = msg.senderID === userId ? msg.receiverID : msg.senderID
				const key = convKey(msg.listingID, otherId)
				set(prev => {
					const existing = prev.messages[key] ?? []
					if (existing.some(m => m.id === msg.id)) return prev
					return { messages: { ...prev.messages, [key]: [...existing, msg] } }
				})
			})
			hub.on('ConversationAvailable', (ref: ConversationRef) => {
				if (isCurrent()) void addRefs([ref], userId, hub)
			})
			hub.on('ReceiveMarkAsRead', (senderId: string) => {
				if (!isCurrent()) return
				set(prev => ({
					messages: Object.fromEntries(Object.entries(prev.messages).map(([key, msgs]) => [
						key, msgs.map(m => m.senderID === senderId ? { ...m, isRead: true } : m)
					]))
				}))
			})
			hub.onreconnecting(() => {
				if (isCurrent()) set({ connected: false })
			})
			hub.onreconnected(() => {
				if (!isCurrent()) return
				set({ connected: true })
				void get().syncConversations(token, userId)
			})
			hub.onclose(() => {
				if (isCurrent()) set({ _hub: null, connected: false })
			})

			try {
				await hub.start()
				if (isCurrent()) set({ connected: true })
			} catch {
				if (isCurrent()) set({ _hub: null, connected: false })
			}
			if (get()._userId === userId) await get().syncConversations(token, userId)
		},
		async disconnect() {
			const hub = get()._hub
			set({ _hub: null, connected: false, _userId: undefined, conversations: [], messages: {} })
			if (hub) await hub.stop().catch(() => {})
		},
		async loadHistory(listingId, otherUserId, token) {
			const userId = get()._userId
			try {
				const res = await fetch(`${API_URL}/api/chat/history/${encodeURIComponent(listingId)}/${encodeURIComponent(otherUserId)}`, {
					headers: { Authorization: `Bearer ${token}` }
				})
				if (!res.ok) return
				const history: ChatMsg[] = await res.json()
				if (get()._userId !== userId) return
				const key = convKey(listingId, otherUserId)
				set(prev => {
					const merged = new Map((prev.messages[key] ?? []).map(msg => [msg.id, msg]))
					for (const msg of history) {
						const existing = merged.get(msg.id)
						merged.set(msg.id, existing?.isRead ? { ...msg, isRead: true } : msg)
					}
					const sorted = [...merged.values()].sort((a, b) =>
						new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
					return { messages: { ...prev.messages, [key]: sorted } }
				})
			} catch { /* A later selection or reconnect can reload history. */ }
		},
		async sendMessage(receiverId, listingId, text) {
			const hub = get()._hub
			if (!hub || hub.state !== signalR.HubConnectionState.Connected)
				throw new Error('Chat is not connected')
			await hub.invoke('JoinConversation', listingId, receiverId)
			await hub.invoke('SendMessage', receiverId, listingId, text)
		},
		async joinConversation(listingId, otherUserId) {
			const hub = get()._hub
			if (!hub || hub.state !== signalR.HubConnectionState.Connected) return
			await hub.invoke('JoinConversation', listingId, otherUserId)
		},
		async leaveConversation(listingId, otherUserId) {
			const hub = get()._hub
			if (!hub || hub.state !== signalR.HubConnectionState.Connected) return
			await hub.invoke('LeaveConversation', listingId, otherUserId).catch(() => {})
		},
		loadConversations(userId) {
			let conversations: Conversation[] = []
			try {
				localStorage.removeItem('chat') // Previous versions persisted every account's messages together.
				const stored = JSON.parse(localStorage.getItem(`chat_convs_${userId}`) ?? '[]')
				if (Array.isArray(stored)) conversations = stored
			} catch { /* Ignore stale or unavailable storage. */ }
			set({ conversations, messages: {}, _userId: userId })
		},
		async syncConversations(token, userId) {
			const hub = get()._hub
			try {
				const res = await fetch(`${API_URL}/api/chat/conversations`, {
					headers: { Authorization: `Bearer ${token}` }
				})
				if (!res.ok) return
				const refs: ConversationRef[] = await res.json()
				if (Array.isArray(refs)) await addRefs(refs, userId, hub)
			} catch { /* Keep locally started conversations when the API is unavailable. */ }
		},
		addConversations(conv, userId) {
			set(prev => {
				if (prev._userId && prev._userId !== userId) return prev
				const key = convKey(conv.listingId, conv.otherUserId)
				const existing = prev.conversations.find(c => convKey(c.listingId, c.otherUserId) === key)
				if (existing && existing.listingTitle !== fallbackTitle(conv.listingId)) return prev
				const conversations = [conv, ...prev.conversations.filter(c => c !== existing)]
				saveConversations(userId, conversations)
				return { conversations, _userId: userId }
			})
		}
	}
})
