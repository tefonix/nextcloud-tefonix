/* Gemeinsame Hilfsfunktionen für Telefon-Fenster und Kopfzeilen-Symbol */

export const CHANNEL = 'tefonix'
export const LOCK = 'tefonix-phone'
export const WINDOW_NAME = 'tefonix-phone'

export const apiUrl = (path) => OC.generateUrl('/apps/tefonix/api' + path)

/** Rufnummer bereinigen: nur +, Ziffern, * und # behalten. */
export function normalizeNumber(raw) {
	let n = String(raw || '').trim()
	if (n.toLowerCase().startsWith('tel:')) n = n.slice(4)
	try { n = decodeURIComponent(n) } catch (e) { /* bleibt */ }
	n = n.replace(/[^0-9+*#]/g, '')
	if (n.startsWith('00')) n = '+' + n.slice(2)
	return n
}

export function formatDuration(sec) {
	const m = Math.floor(sec / 60)
	const s = sec % 60
	return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0')
}

export function label(c) {
	return c.name ? `${c.name} (${c.number})` : c.number
}

export function phoneUrl(opts = {}) {
	let url = OC.generateUrl('/apps/tefonix/') + '?popup=1'
	if (opts.number) url += '&number=' + encodeURIComponent(opts.number)
	if (opts.call) url += '&call=1'
	return url
}

/**
 * Öffnet (oder fokussiert) das Telefon-Fenster. Ein bereits offenes Fenster
 * wird nicht neu geladen. Bei blockiertem Pop-up wird die Telefon-Seite im Tab geöffnet.
 */
export function openPhoneWindow(opts = {}) {
	const url = phoneUrl(opts)
	const w = window.open('', WINDOW_NAME, 'popup=yes,width=420,height=800')
	if (!w) {
		window.location.href = url.replace('popup=1&', '').replace('?popup=1', '?')
		return null
	}
	let blank = false
	try { blank = w.location.href === 'about:blank' } catch (e) { blank = false }
	if (blank) w.location.href = url
	try { w.focus() } catch (e) { /* ignorieren */ }
	return w
}
