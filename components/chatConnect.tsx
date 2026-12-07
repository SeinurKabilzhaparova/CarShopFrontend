'use client'

import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import { useEffect } from 'react'

export default function ChatConnect() {
	const token = useAuthStore(x => x.token)
	const userId = useAuthStore(x => x.user?.id)
	const connect = useChatStore(x => x.connect)
	const disconnect = useChatStore(x => x.disconnect)
	const loadConversations = useChatStore(x => x.loadConversations)

	useEffect(() => {
		if (!token || !userId) return
		loadConversations(userId)
		void connect(token, userId)
		return () => { void disconnect() }
	}, [token, userId, connect, disconnect, loadConversations])
	return null
}
