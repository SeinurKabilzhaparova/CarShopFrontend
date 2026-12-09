'use client'

import { useAuthStore } from '@/store/authStore'
import { useChatStore } from '@/store/chatStore'
import { useEffect } from 'react'
import ChatNotifications from './chatNotifications'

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
		function refresh() {
			if (!token || !userId || document.visibilityState === 'hidden') return
			const chat = useChatStore.getState()
			if (!chat._hub) void connect(token, userId)
			else void chat.syncUnread(token, userId)
		}
		const timer = window.setInterval(refresh, 30000)
		window.addEventListener('focus', refresh)
		window.addEventListener('online', refresh)
		document.addEventListener('visibilitychange', refresh)
		return () => {
			window.clearInterval(timer)
			window.removeEventListener('focus', refresh)
			window.removeEventListener('online', refresh)
			document.removeEventListener('visibilitychange', refresh)
			void disconnect()
		}
	}, [token, userId, connect, disconnect, loadConversations])
	return <ChatNotifications />
}
