import http from 'node:http'
import fs from 'node:fs'
import pino from 'pino'
import makeWASocket, { DisconnectReason, Browsers } from 'baileys'
import { authState, listSessions, deleteSession } from './store.js'
import { handleMessage } from './commandes.js'

const PORT = process.env.PORT || 3000
const MAX = Number(process.env.MAX_SESSIONS || 5)
// lié à WhatsApp : "registered" ou le compte reçu à l'appairage
const paired = creds => Boolean(creds?.registered || creds?.account)
process.on('unhandledRejection', e => console.error('Erreur :', e?.message))
const sessions = new Map()
const hits = new Map()
const page = fs.readFileSync(new URL('./index.html', import.meta.url))

async function remove(n) {
  const s = sessions.get(n)
  sessions.delete(n)
  try { s?.sock?.end() } catch {}
  await deleteSession(n).catch(e => console.error(e.message))
}

async function start(n) {
  const session = { sock: null, sent: new Set() }
  sessions.set(n, session) // réserve la place tout de suite
  const { state, saveCreds } = await authState(n)
  const sock = makeWASocket({
    auth: state, logger: pino({ level: 'silent' }), browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false, syncFullHistory: false
  })
  session.sock = sock
  sock.ev.on('creds.update', () => {
    if (sessions.get(n) === session) saveCreds()?.catch?.(e => console.error(e.message))
  })
  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (sessions.get(n) !== session || connection !== 'close') return
    const code = lastDisconnect?.error?.output?.statusCode
    if (code === DisconnectReason.loggedOut) return remove(n)
    console.log('Déconnexion, code', code)
    if (!paired(state.creds) && code !== DisconnectReason.restartRequired) return remove(n)
    const retry = () => {
      if (sessions.get(n) !== session) return
      start(n).catch(e => { // base indisponible : on réessaie
        console.error(e.message)
        const current = sessions.get(n)
        setTimeout(() => { if (sessions.get(n) === current) start(n).catch(console.error) }, 30000)
      })
    }
    setTimeout(retry, code === DisconnectReason.connectionReplaced ? 60000 : 3000)
  })
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const m of messages) {
      try { await handleMessage(session, m) } catch (e) { console.error(e.message) }
    }
  })
  return session
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(data))
}

async function pair(req, res, body) {
  let n = ''
  try { n = String(JSON.parse(body).number).replace(/\D/g, '') } catch {}
  if (!/^[1-9]\d{7,14}$/.test(n)) return json(res, 400, { error: 'Numéro invalide' })
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim()
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter(t => now - t < 600000)
  if (recent.length >= 3) return json(res, 429, { error: 'Attends 10 minutes' })
  hits.set(ip, [...recent, now])
  if (sessions.has(n)) return json(res, 409, { error: 'Numéro déjà connecté ou en attente' })
  if (sessions.size >= MAX) return json(res, 503, { error: 'Serveur plein' })
  try {
    const s = await start(n)
    await new Promise(r => setTimeout(r, 3000))
    const code = await s.sock.requestPairingCode(n, 'PADELA24') // 8 caractères obligatoires
    setTimeout(() => {
      if (sessions.get(n) === s && !paired(s.sock.authState.creds)) remove(n)
    }, 180000)
    json(res, 200, { code })
  } catch (e) {
    console.error(e.message)
    await remove(n)
    json(res, 500, { error: 'Erreur, réessaie' })
  }
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/pair') {
    let body = ''
    req.on('data', d => { body += d; if (body.length > 1000) req.destroy() })
    req.on('end', () => pair(req, res, body))
  } else if (req.url === '/ping') {
    res.end('ok')
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(page)
  }
}).listen(PORT, () => console.log('Madaruchiwa sur le port', PORT))

listSessions()
  .then(list => list.slice(0, MAX).forEach(n => start(n).catch(console.error)))
  .catch(e => console.error(e.message))
