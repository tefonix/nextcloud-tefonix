/* Tefonix Phone – Telefon-Symbol in der Nextcloud-Kopfzeile (auf allen Seiten)
 *
 * Zeigt den Zustand des Telefon-Fensters, meldet eingehende Anrufe und
 * leitet Klicks auf tel:-Links und „Anrufen“ an das Telefon weiter.
 */
import { CHANNEL, label, formatDuration, normalizeNumber, openPhoneWindow } from './common.js'

const bc = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null
let last = null
let lastAt = 0
const alive = () => !!last && Date.now() - lastAt < 6000

function el(tag, cls, text) {
	const e = document.createElement(tag)
	if (cls) e.className = cls
	if (text !== undefined) e.textContent = text
	return e
}

function button(text, cls, onClick) {
	const b = el('button', 'tefonix-hdr-action ' + (cls || ''), text)
	b.type = 'button'
	b.addEventListener('click', (e) => {
		e.stopPropagation()
		onClick()
	})
	return b
}

const send = (action, id, arg) => bc?.postMessage({ type: 'cmd', action, id, arg })

function dial(number, autoCall) {
	const n = normalizeNumber(number)
	if (!n) return
	if (alive() && bc) {
		bc.postMessage({ type: 'dial', number: n, call: autoCall })
	} else {
		openPhoneWindow({ number: n, call: autoCall })
	}
}

/* ---------- Elemente ---------- */

const root = el('div', 'tefonix-hdr')
const btn = el('button', 'tefonix-hdr-btn')
btn.type = 'button'
btn.setAttribute('aria-label', 'Telefon')
btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z"/></svg><span class="tefonix-hdr-dot off"></span>'
const panel = el('div', 'tefonix-hdr-panel')
panel.hidden = true
root.append(btn, panel)

const toast = el('div', 'tefonix-toast')
toast.hidden = true

/* ---------- Darstellung ---------- */

function renderPanel() {
	panel.replaceChildren()
	if (!alive()) {
		panel.append(el('div', 'tefonix-hdr-status', 'Das Telefon ist nicht geöffnet.'))
		panel.append(button('Telefon öffnen', 'primary', () => { openPhoneWindow(); panel.hidden = true }))
		return
	}
	panel.append(el('div', 'tefonix-hdr-status ' + (last.statusKind || ''), last.status))

	last.calls.forEach((c) => {
		const row = el('div', 'tefonix-hdr-call')
		const info = el('div', 'tefonix-hdr-callinfo')
		info.append(el('strong', '', c.name || c.number))
		let sub = c.name ? c.number : ''
		if (c.ringing) sub += (sub ? ' · ' : '') + 'Eingehender Anruf'
		else if (!c.answeredAt) sub += (sub ? ' · ' : '') + 'Wählt …'
		else sub += (sub ? ' · ' : '') + (c.held ? 'Gehalten · ' : '') + formatDuration(Math.floor((Date.now() - c.answeredAt) / 1000))
		info.append(el('span', 'tefonix-hdr-sub', sub))
		row.append(info)
		const btns = el('div', 'tefonix-hdr-btns')
		if (c.ringing) {
			btns.append(button('Annehmen', 'call', () => send('answer', c.id)), button('Ablehnen', 'hangup', () => send('decline', c.id)))
		} else {
			if (c.answeredAt) btns.append(button(c.held ? 'Fortsetzen' : 'Halten', '', () => send('hold', c.id)))
			btns.append(button('Auflegen', 'hangup', () => send('hangup', c.id)))
		}
		row.append(btns)
		panel.append(row)
	})

	const form = el('form', 'tefonix-hdr-dial')
	const input = el('input')
	input.type = 'text'
	input.placeholder = 'Nummer wählen'
	input.inputMode = 'tel'
	const go = el('button', 'tefonix-hdr-action call', 'Anrufen')
	go.type = 'submit'
	form.append(input, go)
	form.addEventListener('submit', (e) => {
		e.preventDefault()
		dial(input.value, true)
		input.value = ''
	})
	form.addEventListener('click', (e) => e.stopPropagation())
	panel.append(form)
	panel.append(button('Telefon-Fenster anzeigen', '', () => { openPhoneWindow(); panel.hidden = true }))
}

function renderToast(ringing) {
	if (!ringing) {
		toast.hidden = true
		return
	}
	toast.replaceChildren()
	toast.append(el('div', 'tefonix-toast-title', 'Eingehender Anruf'))
	toast.append(el('div', 'tefonix-toast-who', label(ringing)))
	const btns = el('div', 'tefonix-hdr-btns')
	btns.append(
		button('Annehmen', 'call', () => send('answer', ringing.id)),
		button('Ablehnen', 'hangup', () => send('decline', ringing.id)),
	)
	toast.append(btns)
	toast.hidden = false
}

let panelSignature = ''

function update() {
	const dot = btn.querySelector('.tefonix-hdr-dot')
	const ringing = alive() ? last.calls.find((c) => c.ringing) : null
	let cls = 'off'
	let title = 'Telefon öffnen'
	if (alive()) {
		if (ringing) { cls = 'ringing'; title = 'Eingehender Anruf: ' + label(ringing) }
		else if (last.calls.some((c) => c.answeredAt)) { cls = 'busy'; title = 'Im Gespräch' }
		else if (last.registered) { cls = 'ok'; title = 'Telefon bereit' }
		else { cls = 'error'; title = last.status }
	}
	dot.className = 'tefonix-hdr-dot ' + cls
	btn.title = title
	// Panel nur neu aufbauen, wenn sich etwas geändert hat (Eingabefeld behalten)
	const sig = JSON.stringify([alive(), last?.status, last?.calls?.map((c) => [c.id, c.ringing, c.held, !!c.answeredAt, c.name])])
	if (!panel.hidden && sig !== panelSignature) {
		renderPanel()
		panelSignature = sig
	}
	renderToast(ringing)
}

/* ---------- Ereignisse ---------- */

btn.addEventListener('click', (e) => {
	e.stopPropagation()
	if (!alive()) {
		openPhoneWindow()
		return
	}
	panel.hidden = !panel.hidden
	if (!panel.hidden) {
		renderPanel()
		panelSignature = ''
	}
})
panel.addEventListener('click', (e) => e.stopPropagation())
document.addEventListener('click', () => { panel.hidden = true })

// tel:-Links und „Anrufen“ aus dem Kontaktmenü an das Telefon weiterleiten
document.addEventListener('click', (e) => {
	const a = e.target.closest?.('a[href]')
	if (!a) return
	const href = a.getAttribute('href') || ''
	let number = null
	let autoCall = true
	if (/^tel:/i.test(href)) {
		number = href.slice(4)
	} else if (href.includes('/apps/tefonix/') && /[?&]number=/.test(href)) {
		const u = new URL(a.href, window.location.href)
		number = u.searchParams.get('number')
		autoCall = u.searchParams.get('call') === '1'
	} else {
		return
	}
	e.preventDefault()
	e.stopPropagation()
	dial(number, autoCall)
}, true)

bc?.addEventListener('message', (e) => {
	if (e.data?.type === 'state') {
		last = e.data
		lastAt = Date.now()
		update()
	}
})

function mount() {
	const host = document.querySelector('#header .header-end, #header .header-right, .header-end, .header-right')
	if (!host) return false
	host.prepend(root)
	document.body.append(toast)
	return true
}

function init() {
	if (!mount()) {
		let tries = 0
		const t = setInterval(() => {
			if (mount() || ++tries > 20) clearInterval(t)
		}, 500)
	}
	bc?.postMessage({ type: 'hello' })
	setInterval(update, 1000)
	update()
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
else init()
