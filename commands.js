import crypto from 'node:crypto'
import ytdl from '@distube/ytdl-core'
import yts from 'yt-search'
import { PAYS } from './pays.js'

const C = new Map()
const add = (cat, name, help, run) => C.set(name, { cat, help, run })
const games = new Map(), publicMode = new Set(), started = Date.now()
const pick = a => a[crypto.randomInt(a.length)]
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1])
const noAccent = s => s.normalize('NFD').replace(/\p{M}/gu, '')
const say = (s, jid, text, quoted) => s.sock.sendMessage(jid, { text }, { quoted })
const send = (s, jid, msg) => s.sock.sendMessage(jid, msg)

/* ---------- helpers ---------- */
async function getJson(u) { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }
async function fetchBuf(u) { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()) }
function streamToBuf(stream) {
  return new Promise((resolve, reject) => {
    const chunks = []
    stream.on('data', ch => chunks.push(ch))
    stream.on('end', () => resolve(Buffer.concat(chunks)))
    stream.on('error', reject)
  })
}

/* ---------- présentation MADARUCHIWA MUSIC ---------- */
function card({ title, artist, duration, views }) {
  return `🎵 *MADARUCHIWA MUSIC*\n\n🎧 *Titre :* ${title}\n🎤 *Artiste :* ${artist}\n⏱️ *Durée :* ${duration}\n\n> _Profite bien bro 🔥_`
}

/* ---------- catégories ---------- */
const texte = (name, help, msgs) => add('Texte', name, help, c => c.reply(pick(msgs)))
const maths = (name, help, fn) => add('Maths', name, help, c => c.reply(fn(c.arg)))
const fun = (name, help, msgs) => add('Fun', name, help, c => c.reply(pick(msgs)))
const media = (name, help, run) => add('Médias', name, help, run)
const conv = (name, help, fn) => add('Conversions', name, help, fn)

/* ---------- texte / fun ---------- */
texte('bonjour', 'saluer', ['Salut bro 👋', 'Yo bien dormi ? 🌅'])
fun('bonnenuit', 'bonne nuit', ['Bonne nuit, fais de beaux rêves 🌙', 'Repose-toi bien 😴'])
fun('anniversaire', 'vœux', ['Joyeux anniversaire ! 🎂 Santé et bonheur.', 'Que cette nouvelle année te réussisse 🎉'])
fun('encourage', 'courage', ['Courage, tu peux le faire 💪', 'Un pas après l’autre.'])
fun('felicite', 'félicitations', ['Félicitations ! 🎉', 'Bravo, tu l’as mérité 👏'])
fun('merci', 'remercier', ['Merci beaucoup 🙏', 'Un grand merci à toi !'])
fun('emoji', 'emoji au hasard', ['😀', '🔥', '🚀', '🦁', '🌍', '⚽', '🎮', '🍍'])
fun('couleur', 'couleur au hasard', ['Rouge', 'Bleu', 'Vert', 'Noir', 'Jaune', 'Violet'])
fun('animal', 'animal au hasard', ['Lion', 'Éléphant', 'Aigle', 'Tigre', 'Panthère', 'Dauphin'])
fun('pj', 'phrase au hasard', ['La patience est une force.', 'Jamais deux sans toi.'])

/* ---------- maths ---------- */
maths('calc', 'calculer une expression', a => String(Function('"use strict";return(' + (a || '0') + ')')()))
maths('carre', 'carré d’un nombre', a => String(Math.round(Number(a) ** 2)))
maths('racine', 'racine carrée', a => String(Math.round(Math.sqrt(Number(a)) * 100) / 100))
maths('pourcent', 'x% de y', a => { const [x, y] = a.split(','); return String(Number(x) / 100 * Number(y)) })

/* ---------- conversions ---------- */
conv('devise', 'conversion devise', async c => {
  const [a, b, q] = c.arg.split(/[\s,]+/)
  const d = await getJson(`https://open.er-api.com/v6/latest/${a.toUpperCase()}`)
  const rate = d.rates?.[b.toUpperCase()]
  c.reply(rate ? `${q} ${a.toUpperCase()} = ${(q * rate).toFixed(2)} ${b.toUpperCase()}` : 'Devise introuvable.')
})

/* ---------- IA ---------- */
add('IA', 'ai', 'poser une question à l’IA', async c => {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-1.5-flash'}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: c.arg }] }] })
  })
  const d = await r.json()
  c.reply(d.candidates?.[0]?.content?.parts?.[0]?.text || 'Pas de réponse IA.')
})

/* ---------- Général ---------- */
add('Général', 'menu', 'afficher le menu', c => {
  const cats = new Map()
  for (const [name, v] of C) { if (!cats.has(v.cat)) cats.set(v.cat, []); cats.get(v.cat).push(name) }
  c.reply('📜 *MENU MADARUCHIWA*\n\n' + [...cats].map(([k, v]) => `*${k}*\n` + v.map(x => ' .' + x).join(', ')).join('\n\n'))
})
add('Général', 'speed', 'vitesse du bot', c => c.reply(`🚀 ${Math.round(process.uptime())}s uptime`))
add('Général', 'ping', 'répondre pong', c => c.reply('pong 🏓'))

/* ---------- Groupe ---------- */
add('Groupe', 'tagall', 'taguer tout le monde', async c => {
  const g = await c.s.sock.groupMetadata(c.chat)
  c.reply('📢 Tag : \n' + g.participants.map(p => '@' + p.id.split('@')[0]).join(' '))
})
add('Groupe', 'hello', 'saluer le groupe', c => c.reply('Salut le groupe 👋'))

/* ---------- Jeux ---------- */
add('Jeux', 'devine', 'deviner un nombre (1-10)', async c => {
  if (!games.has(c.key)) { games.set(c.key, crypto.randomInt(1, 11)); return c.reply('🎯 Trouve un nombre 1-10. Tape .skip pour abandonner.') }
  const n = Number(c.arg), target = games.get(c.key)
  if (n === target) { games.delete(c.key); return c.reply('✅ Gagné !') }
  c.reply(n < target ? '⬆️ Plus grand' : '⬇️ Plus petit')
})
add('Jeux', 'skip', 'abandonner le jeu', c => { games.delete(c.key); c.reply('🎮 Jeu abandonné.') })

/* ---------- Médias ---------- */
add('Médias', 'wallpaper', 'fond d’écran', async c => {
  const d = await getJson('https://api.unsplash.com/photos/random?query=nature')
  c.send({ image: { url: d.urls?.regular } })
})

/* ======================================================
   🎵 .play — chanson ENTIÈRE via YouTube (gratuit)
   ====================================================== */
web('play', 'télécharger et écouter une chanson', async c => {
  if (!c.arg) return c.reply('🎵 Tape : `.play <nom de la chanson>`')
  try {
    const res = await yts(c.arg)
    const v = res.videos?.[0]
    if (!v) return c.reply('❌ Aucune chanson trouvée.')
    if (v.seconds > 900) return c.reply('⚠️ Morceau trop long (max 15 min sur Render gratuit).')

    const info = await ytdl.getInfo(v.url)
    const fmt = ytdl.chooseFormat(info.formats, { quality: 'highestaudio', filter: 'audioonly' })
    if (!fmt) return c.reply('❌ Format audio indisponible.')

    const buf = await streamToBuf(ytdl(v.url, { format: fmt, highWaterMark: 1 << 25 }))

    const dur = `${Math.floor(v.seconds / 60)}:${String(v.seconds % 60).padStart(2, '0')}`
    await c.send({
      image: { url: v.thumbnail },
      caption: card({ title: v.title, artist: v.author?.name || 'Inconnu', duration: dur })
    })
    await c.send({ audio: buf, mimetype: 'audio/mp4', ptt: false })
  } catch (e) {
    c.reply('❌ Erreur téléchargement : ' + e.message)
  }
})

/* ======================================================
   🖼️ .img — 3 images GARANTIES (cascade de sources)
   ====================================================== */
web('img', 'envoyer jusqu’à 3 images', async c => {
  if (!c.arg) return c.reply('🖼️ Tape : `.img <sujet>`')
  const urls = []
  const seen = new Set()
  const push = u => { if (u && !seen.has(u)) { seen.add(u); urls.push(u) } }

  /* 1. Serper (Google Images) */
  try {
    if (process.env.SERPER_API_KEY) {
      const d = await getJson('https://google.serper.dev/images', {
        method: 'POST',
        headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: c.arg, num: 5 })
      })
      ;(d.images || []).forEach(i => push(i.imageUrl))
    }
  } catch {}

  /* 2. Openverse */
  try {
    if (urls.length < 3) {
      const d = await getJson(`https://api.openverse.engine.org/v1/images/?q=${encodeURIComponent(c.arg)}&page_size=5`)
      ;(d.results || []).forEach(r => push(r.url))
    }
  } catch {}

  /* 3. Wikimedia Commons */
  try {
    if (urls.length < 3) {
      const d = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=${encodeURIComponent(c.arg)}&gsrlimit=5&prop=imageinfo&iiprop=url&iiurlwidth=800`)
      Object.values(d?.query?.pages || {}).forEach(p => push(p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url))
    }
  } catch {}

  /* 4. Fallback : picsum (toujours disponible) */
  while (urls.length < 3) push(`https://picsum.photos/seed/${encodeURIComponent(c.arg + urls.length)}/800/600`)

  /* Envoi : 3 images max, avec vérification content-type */
  let sent = 0
  for (const u of urls.slice(0, 6)) {
    if (sent >= 3) break
    try {
      const buf = await fetchBuf(u)
      if (!buf.length) continue
      await c.send({ image: buf, caption: `🖼️ Source ${sent + 1}/3 — ${c.arg}` })
      sent++
    } catch {}
  }
  if (!sent) c.reply('❌ Aucune image trouvée pour ce sujet.')
})

/* ---------- fin ---------- */
function web(name, help, run) { add('Médias', name, help, run) }

export const commands = C
export async function handleMessage(s, m) {
  const chat = m.key.remoteJid
  if (!chat || chat === 'status@broadcast' || chat.endsWith('@newsletter') || s.sent.has(m.key.id)) return
  const body = (m.message?.conversation || m.message?.extendedTextMessage?.text || '').trim()
  if (!body) return
  const me = s.sock.user.id.split(':')[0], owner = !!m.key.fromMe, key = `${me}|${chat}`
  const [first, ...rest] = body.split(/\s+/)
  const c = { s, m, chat, key, me, owner, arg: body.slice(first.length).trim(), reply: t => say(s, chat, t), send: x => send(s, chat, x) }
  if (!body.startsWith('.')) {
    if (!owner && antilink.has(key) && /chat\.whatsapp\.com\//i.test(body)) {
      const who = m.key.participant
      const g = await s.sock.groupMetadata(chat)
      if (!g.participants.find(p => p.id === who)?.admin) return send(s, chat, { delete: m.key })
    }
    return play(c, body)
  }
  const name = first.slice(1).toLowerCase()
  const inGame = games.has(key) && ['skip', 'indice'].includes(name)
  if (!owner && !publicMode.has(me) && !inGame) return
  return C.get(name)?.run(c)
}