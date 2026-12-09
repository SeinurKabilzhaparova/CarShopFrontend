const DEFAULT_AUTH_DESTINATION = '/inventory'

export function authDestination(next: string | string[] | undefined): string {
	if (typeof next !== 'string' || next.length > 300 || !next.startsWith('/')) return DEFAULT_AUTH_DESTINATION
	if (/[\\\u0000-\u0020\u007f]/.test(next)) return DEFAULT_AUTH_DESTINATION

	const [path, query] = next.split('?')
	if (path === '/seller/dashboard' || path === '/seller/listings/new' || path === '/inventory' || path === '/moderation') return path
	if (!/^\/inventory\/[a-z\d_-]+$/i.test(path)) return DEFAULT_AUTH_DESTINATION
	return query === 'contact=seller' ? `${path}?contact=seller` : path
}

export function authHref(route: '/login' | '/signup', next: string): string {
	const destination = authDestination(next)
	return destination === DEFAULT_AUTH_DESTINATION ? route : `${route}?${new URLSearchParams({ next: destination })}`
}
