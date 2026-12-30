import crypto from 'node:crypto'
import { PAYS } from './pays.js'

const C = new Map()
const add = (cat, name, help, run) => C.set(name, { cat, help, run })
const games = new Map(), publicMode = new Set(), started = Date.now()

const pick = a => a[crypto.randomInt(a.length)]
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1])
const noAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const clean = s => noAccent(s).toLowerCase().replace(/[^a-z0-9]/g, '')
const nums = s => (s.match(/-?\d+([.,]\d+)?/g) || []).map(x => Number(x.replace(',', '.')))
const fmt = n => Number.isFinite(n) ? String(Math.round(n * 10000) / 10000) : 'Résultat impossible'

async function send(s, chat, content, options) {
  const r = await s.sock.sendMessage(chat, content, options)
  if (r?.key?.id) s.sent.add(r.key.id)
  if (s.sent.size > 500) s.sent.delete(s.sent.values().next().value)
}
const say = (s, chat, text) => send(s, chat, { text: String(text).slice(0, 4000) })
async function getJson(url, opts = {}) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000), ...opts, headers: { 'User-Agent': 'MadaruchiwaBot/2.0', ...opts.headers } })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}

/* ---------- Texte ---------- */
const text = (name, help, fn) => add('Texte', name, help, c => c.arg ? c.reply(fn(c.arg.slice(0, 1500))) : c.reply(`Exemple : .${name} bonjour`))
const MORSE = Object.fromEntries('a.- b-... c-.-. d-.. e. f..-. g--. h.... i.. j.--- k-.- l.-.. m-- n-. o--- p.--. q--.- r.-. s... t- u..- v...- w.-- x-..- y-.-- z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----.'.split(' ').map(x => [x[0], x.slice(1)]))
const shift = (t, k) => t.replace(/[a-z]/gi, ch => { const b = ch <= 'Z' ? 65 : 97; return String.fromCharCode((ch.charCodeAt(0) - b + k) % 26 + b) })
const words = t => t.trim().split(/\s+/)
text('maj', 'MAJUSCULES', t => t.toUpperCase())
text('minus', 'minuscules', t => t.toLowerCase())
text('titre', 'Première Lettre Majuscule', t => t.replace(/(^|\s)\S/g, x => x.toUpperCase()))
text('inverse', 'texte à l’envers', t => [...t].reverse().join(''))
text('motsinverses', 'ordre des mots inversé', t => words(t).reverse().join(' '))
text('compter', 'mots et caractères', t => `${words(t).length} mots, ${[...t].length} caractères`)
text('voyelles', 'compte les voyelles', t => `${(noAccent(t).match(/[aeiouy]/gi) || []).length} voyelles`)
text('consonnes', 'compte les consonnes', t => `${(noAccent(t).match(/[bcdfghj-np-tvwxz]/gi) || []).length} consonnes`)
text('sansaccent', 'enlève les accents', noAccent)
text('sansespace', 'enlève les espaces', t => t.replace(/\s/g, ''))
text('espace', 'l e t t r e s', t => [...t].join(' '))
text('alterne', 'aLtErNe', t => [...t].map((x, i) => i % 2 ? x.toUpperCase() : x.toLowerCase()).join(''))
text('leet', 'style 1337', t => t.replace(/[aeiost]/gi, x => ({ a: 4, e: 3, i: 1, o: 0, s: 5, t: 7 })[x.toLowerCase()]))
text('vapor', 'lettres larges', t => [...t].map(x => x === ' ' ? '　' : /[!-~]/.test(x) ? String.fromCharCode(x.charCodeAt(0) + 65248) : x).join(''))
text('bulle', 'lettres dans des bulles', t => noAccent(t).replace(/[a-z]/gi, x => String.fromCodePoint(0x24D0 + x.toLowerCase().charCodeAt(0) - 97)))
text('gras', 'texte en gras', t => `*${t}*`)
text('italique', 'texte en italique', t => `_${t}_`)
text('barre', 'texte barré', t => `~${t}~`)
text('mono', 'texte machine', t => '```' + t + '```')
text('morse', 'texte en morse', t => [...noAccent(t).toLowerCase()].map(x => MORSE[x] || (x === ' ' ? '/' : '')).join(' '))
text('demorse', 'morse en texte', t => t.split(' ').map(x => x === '/' ? ' ' : Object.keys(MORSE).find(k => MORSE[k] === x) || '').join('') || 'Morse invalide')
text('binaire', 'texte en binaire', t => [...Buffer.from(t)].map(b => b.toString(2).padStart(8, '0')).join(' '))
text('debinaire', 'binaire en texte', t => Buffer.from(words(t).map(x => parseInt(x, 2))).toString())
text('hex', 'texte en hexadécimal', t => Buffer.from(t).toString('hex'))
text('dehex', 'hexadécimal en texte', t => Buffer.from(t.replace(/\s/g, ''), 'hex').toString() || 'Hex invalide')
text('base64', 'encoder en base64', t => Buffer.from(t).toString('base64'))
text('debase64', 'décoder le base64', t => Buffer.from(t, 'base64').toString() || 'Invalide')
text('rot13', 'code ROT13', t => shift(t, 13))
text('cesar', 'code César (+3)', t => shift(noAccent(t), 3))
text('decesar', 'décode César', t => shift(t, 23))
text('urlencode', 'encoder pour un lien', t => encodeURIComponent(t))
text('urldecode', 'décoder un lien', t => { try { return decodeURIComponent(t) } catch { return 'Invalide' } })
text('sha256', 'empreinte SHA-256', t => crypto.createHash('sha256').update(t).digest('hex'))
text('acronyme', 'initiales', t => words(t).map(w => w[0].toUpperCase()).join(''))
text('trier', 'mots par ordre alphabétique', t => words(t).sort((a, b) => a.localeCompare(b)).join(' '))
text('melanger', 'mélange les mots', t => shuffle(words(t)).join(' '))
text('palindrome', 'teste un palindrome', t => clean(t) === [...clean(t)].reverse().join('') ? 'Oui, palindrome ✅' : 'Non ❌')
text('slug', 'texte-pour-url', t => noAccent(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))

/* ---------- Conversions ---------- */
const conv = (a, b, ua, ub, f, g) => {
  for (const [name, from, to, fn] of [[`${a}2${b}`, ua, ub, f], [`${b}2${a}`, ub, ua, g]])
    add('Conversions', name, `${from} → ${to}`, c => { const [n] = nums(c.arg); c.reply(n === undefined ? `Exemple : .${name} 10` : `${n} ${from} = ${fmt(fn(n))} ${to}`) })
}
const ratio = (a, b, ua, ub, r) => conv(a, b, ua, ub, n => n * r, n => n / r)
ratio('km', 'miles', 'km', 'miles', 0.621371)
ratio('m', 'pieds', 'm', 'pieds', 3.28084)
ratio('cm', 'pouces', 'cm', 'pouces', 0.393701)
ratio('m', 'yards', 'm', 'yards', 1.09361)
ratio('kg', 'livres', 'kg', 'livres', 2.20462)
ratio('g', 'onces', 'g', 'onces', 0.035274)
ratio('t', 'kg', 't', 'kg', 1000)
ratio('l', 'gallons', 'L', 'gallons US', 0.264172)
ratio('l', 'ml', 'L', 'mL', 1000)
ratio('h', 'min', 'h', 'min', 60)
ratio('min', 's', 'min', 's', 60)
ratio('j', 'h', 'jours', 'h', 24)
ratio('go', 'mo', 'Go', 'Mo', 1024)
ratio('to', 'go', 'To', 'Go', 1024)
ratio('ha', 'm2', 'ha', 'm²', 10000)
ratio('kmh', 'ms', 'km/h', 'm/s', 1 / 3.6)
ratio('euro', 'fcfa', 'EUR', 'FCFA', 655.957)
conv('c', 'f', '°C', '°F', n => n * 9 / 5 + 32, n => (n - 32) * 5 / 9)
conv('c', 'k', '°C', 'K', n => n + 273.15, n => n - 273.15)

/* ---------- Maths ---------- */
const math = (name, help, ex, need, fn) => add('Maths', name, help, c => { const n = nums(c.arg); c.reply(n.length < need ? `Exemple : .${name} ${ex}` : fn(n)) })
const int = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a)
const sum = n => n.reduce((a, b) => a + b, 0)
function calc(src) { // calculatrice sans eval
  const t = src.replace(/,/g, '.').replace(/[x×]/g, '*').replace(/÷/g, '/').match(/\d+(\.\d+)?|[-+*/()^]|\S/g) || []
  let i = 0, depth = 0
  const atom = () => {
    if (++depth > 100) throw 0
    const x = t[i++]; let v
    if (x === '-') v = -atom()
    else if (x === '(') { v = expr(); if (t[i++] !== ')') throw 0 }
    else { v = Number(x); if (Number.isNaN(v)) throw 0 }
    depth--; return v
  }
  const pow = () => { const v = atom(); if (t[i] === '^') { i++; return v ** pow() } return v }
  const term = () => { let v = pow(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * pow() : v / pow(); return v }
  const expr = () => { let v = term(); while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + term() : v - term(); return v }
  const v = expr(); if (i < t.length) throw 0; return v
}
add('Maths', 'calc', 'calculatrice', c => { try { c.reply(fmt(calc(c.arg.slice(0, 200)))) } catch { c.reply('Exemple : .calc (5+3)*2') } })
math('carre', 'carré', '5', 1, ([a]) => fmt(a * a))
math('cube', 'cube', '3', 1, ([a]) => fmt(a ** 3))
math('racine', 'racine carrée', '81', 1, ([a]) => fmt(Math.sqrt(a)))
math('puissance', 'a puissance b', '2 10', 2, ([a, b]) => fmt(a ** b))
math('factorielle', 'n!', '5', 1, ([a]) => int(a, 170) ? String([...Array(a)].reduce((p, _, i) => p * (i + 1), 1)) : 'Entier de 0 à 170')
math('premier', 'nombre premier ?', '17', 1, ([a]) => { if (!int(a, 1e12)) return 'Entier positif'; if (a < 2) return 'Non'; for (let i = 2; i * i <= a; i++) if (a % i === 0) return 'Non'; return 'Oui ✅' })
math('diviseurs', 'liste des diviseurs', '24', 1, ([a]) => int(a, 1e6) && a ? [...Array(a)].map((_, i) => i + 1).filter(i => a % i === 0).join(', ') : 'Entier de 1 à 1000000')
math('pgcd', 'PGCD', '12 18', 2, ([a, b]) => int(a, 1e12) && int(b, 1e12) ? String(gcd(a, b)) : 'Entiers positifs')
math('ppcm', 'PPCM', '4 6', 2, ([a, b]) => int(a, 1e9) && int(b, 1e9) && a && b ? String(a * b / gcd(a, b)) : 'Entiers positifs')
math('somme', 'addition', '1 2 3', 1, n => fmt(sum(n)))
math('moyenne', 'moyenne', '12 15 9', 1, n => fmt(sum(n) / n.length))
math('mediane', 'médiane', '3 9 4', 1, n => { const s = [...n].sort((a, b) => a - b), m = s.length >> 1; return fmt(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) })
math('maximum', 'plus grand', '3 9 4', 1, n => fmt(n.reduce((a, b) => Math.max(a, b))))
math('minimum', 'plus petit', '3 9 4', 1, n => fmt(n.reduce((a, b) => Math.min(a, b))))
math('pourcent', 'x % de y', '20 5000', 2, ([p, v]) => fmt(v * p / 100))
math('remise', 'prix après remise', '5000 10', 2, ([v, p]) => fmt(v * (1 - p / 100)))
math('augmente', 'prix après hausse', '5000 10', 2, ([v, p]) => fmt(v * (1 + p / 100)))
math('partage', 'partager une somme', '10000 4', 2, ([v, p]) => `${fmt(v / p)} chacun`)
math('table', 'table de multiplication', '7', 1, ([a]) => [...Array(12)].map((_, i) => `${a} x ${i + 1} = ${fmt(a * (i + 1))}`).join('\n'))
math('fibonacci', 'suite de Fibonacci', '10', 1, ([a]) => { if (!int(a, 70)) return 'De 0 à 70'; const f = [0, 1]; while (f.length < a) f.push(f.at(-1) + f.at(-2)); return f.slice(0, a).join(', ') })
math('romain', 'en chiffres romains', '2026', 1, ([a]) => { if (!int(a, 3999) || !a) return 'De 1 à 3999'; let r = ''; for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (a >= v) { r += s; a -= v } return r })
math('age', 'âge selon l’année', '2000', 1, ([a]) => `Environ ${new Date().getFullYear() - a} ans`)
math('alea', 'nombre au hasard', '1 100', 2, ([a, b]) => int(a, 1e9) && int(b, 1e9) && a <= b ? String(crypto.randomInt(a, b + 1)) : 'Exemple : .alea 1 100')

/* ---------- Fun ---------- */
const fun = (name, help, list) => add('Fun', name, help, c => c.reply(pick(list)))
fun('blague', 'une blague', ['Pourquoi les plongeurs plongent en arrière ? Sinon ils tombent dans le bateau.', 'Que dit un zéro à un huit ? Jolie ceinture !', 'Le comble pour un électricien ? Ne pas être au courant.', 'Pourquoi le livre de maths est triste ? Il a trop de problèmes.'])
fun('citation', 'une citation', ['Petit à petit, l’oiseau fait son nid.', 'Qui ne tente rien n’a rien.', 'C’est en forgeant qu’on devient forgeron.'])
fun('proverbe', 'proverbe africain', ['Seul on va plus vite, ensemble on va plus loin.', 'Il faut tout un village pour élever un enfant.', 'La patience peut cuire une pierre.'])
fun('conseil', 'un conseil', ['Bois de l’eau.', 'Sauvegarde ton travail.', 'Apprends une chose nouvelle aujourd’hui.', 'Dors assez.'])
fun('motivation', 'motivation', ['Ton premier projet est le plus important : continue !', 'Chaque erreur t’apprend quelque chose.', 'Avance même d’un petit pas.'])
fun('fait', 'le savais-tu', ['Une pieuvre a trois cœurs.', 'Le fleuve Congo est l’un des plus profonds du monde.', 'La lumière du Soleil met environ 8 minutes à nous arriver.'])
fun('devinette', 'une devinette', ['Plus j’ai de gardiens, moins je suis gardé. Qui suis-je ? (un secret)', 'J’ai des dents mais je ne mords pas. (un peigne)', 'Plus on m’enlève, plus je grandis. (un trou)'])
fun('defi', 'un défi', ['Envoie un message gentil à un proche.', 'Parle sans dire « oui » pendant 5 minutes.', 'Cite 5 capitales en 20 secondes.'])
fun('verite', 'question vérité', ['Quel est ton plus grand rêve ?', 'Quelle est ta plus grande peur ?', 'Quel plat ne refuses-tu jamais ?'])
fun('action', 'gage', ['Envoie un vocal en chantant.', 'Imite un animal en vocal.', 'Écris une phrase avec les yeux fermés.'])
fun('compliment', 'compliment', ['Tu as de bonnes idées !', 'Ton énergie fait du bien.', 'Tu apprends vite.'])
fun('bonjour', 'salut du matin', ['Bonjour ! Belle journée à toi ☀️', 'Coucou, bien dormi ? 🌅'])
fun('bonnenuit', 'bonne nuit', ['Bonne nuit, fais de beaux rêves 🌙', 'Repose-toi bien 😴'])
fun('anniversaire', 'vœux d’anniversaire', ['Joyeux anniversaire ! 🎂 Santé et bonheur.', 'Que cette nouvelle année te réussisse 🎉'])
fun('encourage', 'courage', ['Courage, tu peux le faire 💪', 'Un pas après l’autre.'])
fun('felicite', 'félicitations', ['Félicitations ! 🎉', 'Bravo, tu l’as mérité 👏'])
fun('merci', 'remercier', ['Merci beaucoup 🙏', 'Un grand merci à toi !'])
fun('emoji', 'emoji au hasard', ['😀', '🔥', '🚀', '🦁', '🌍', '⚽', '🎮', '🍍'])
fun('couleur', 'couleur au hasard', ['Rouge', 'Bleu', 'Vert', 'Noir', 'Jaune', 'Violet'])
fun('animal', 'animal au hasard', ['Lion', 'Gorille', 'Éléphant', 'Perroquet', 'Léopard'])
fun('sport', 'idée de sport', ['Football', 'Basket', 'Course', 'Natation', 'Vélo'])
fun('plat', 'idée de repas', ['Saka-saka', 'Poulet moambé', 'Poisson braisé', 'Riz au gras', 'Haricots'])
fun('piece', 'pile ou face', ['Pile', 'Face'])
fun('de', 'lancer un dé', ['🎲 1', '🎲 2', '🎲 3', '🎲 4', '🎲 5', '🎲 6'])
fun('boule8', 'boule magique', ['Oui', 'Non', 'Peut-être', 'Sûrement', 'Redemande plus tard'])
add('Fun', 'choix', 'choisir : .choix a, b, c', c => c.reply(c.arg.includes(',') ? pick(c.arg.split(',')).trim() : 'Exemple : .choix riz, foufou'))
add('Fun', 'note', 'note sur 10', c => c.reply(c.arg ? `${c.arg} : ${crypto.randomInt(11)}/10` : 'Exemple : .note mon idée'))
add('Fun', 'mdp', 'mot de passe (envoie-le à toi-même)', c => c.reply(crypto.randomBytes(12).toString('base64url')))
add('Fun', 'uuid', 'identifiant unique', c => c.reply(crypto.randomUUID()))

/* ---------- Jeux ---------- */
function ask(c, g) {
  const [a, b] = g.list[g.i]
  const q = g.type === 'q' ? a : g.type === 'capitale' ? `Capitale de *${a}* ?` : g.type === 'pays' ? `*${b}* est la capitale de quel pays ?` : `Remets en ordre : *${g.mixed = shuffle([...clean(a)]).join('').toUpperCase()}*`
  return c.reply(`${g.i + 1}/${g.list.length} : ${q}\n(.skip pour passer)`)
}
const answer = g => g.type === 'capitale' || g.type === 'q' ? g.list[g.i][1] : g.list[g.i][0]
async function next(c, g, prefix) {
  g.i++
  if (g.i >= g.list.length) { games.delete(c.key); return c.reply(`${prefix}\nFini ! Score : ${g.score}/${g.list.length}`) }
  await c.reply(prefix); return ask(c, g)
}
const quiz = (name, help, type, count) => add('Jeux', name, help, c => {
  const g = { type, list: shuffle(PAYS).slice(0, count), i: 0, score: 0 }
  games.set(c.key, g); return ask(c, g)
})
quiz('quiz', 'capitales, 50 questions', 'capitale', 50)
quiz('quiz10', 'capitales, 10 questions', 'capitale', 10)
quiz('quizpays', 'trouver le pays, 20 questions', 'pays', 20)
quiz('anagramme', 'pays mélangés', 'anagramme', 10)
const calcul = (name, help, max) => add('Jeux', name, help, c => {
  const a = crypto.randomInt(2, max), b = crypto.randomInt(2, max), op = pick(['+', '-', '*'])
  games.set(c.key, { type: 'maths', r: calc(`${a}${op}${b}`) }); return c.reply(`${a} ${op} ${b} = ?`)
})
calcul('maths', 'calcul facile', 13); calcul('mathsdur', 'calcul difficile', 100)
const guess = (name, max) => add('Jeux', name, `devine entre 1 et ${max}`, c => { games.set(c.key, { type: 'nombre', r: crypto.randomInt(1, max + 1), tries: 0 }); return c.reply(`Devine mon nombre entre 1 et ${max}`) })
guess('nombre', 100); guess('nombredur', 1000)
const hang = g => `${[...g.mot].map(l => g.found.has(l) ? l : '_').join(' ')}\nVies : ${g.lives}`
add('Jeux', 'pendu', 'le pendu', c => { const g = { type: 'pendu', mot: pick(['ELEPHANT', 'ORDINATEUR', 'TELEPHONE', 'BANANE', 'RIVIERE', 'MUSIQUE', 'VOITURE', 'ECOLE', 'SOLEIL', 'GORILLE']), found: new Set(), lives: 7 }; games.set(c.key, g); return c.reply(`Envoie une lettre\n${hang(g)}`) })
for (const [name, mine] of [['pierre', 0], ['feuille', 1], ['ciseaux', 2]]) add('Jeux', name, `jouer ${name}`, c => { const bot = crypto.randomInt(3); c.reply(`Moi : ${['pierre', 'feuille', 'ciseaux'][bot]}\n${['Égalité', 'Tu gagnes 🎉', 'Je gagne 😎'][(mine - bot + 3) % 3]}`) })
add('Jeux', 'skip', 'passer la question', c => { const g = games.get(c.key); if (g?.list) return next(c, g, `Réponse : ${answer(g)}`) })
add('Jeux', 'indice', 'un indice', c => { const g = games.get(c.key); if (g?.list) return c.reply(`Commence par : ${answer(g)[0]}`) })
add('Jeux', 'score', 'score du quiz', c => { const g = games.get(c.key); c.reply(g?.list ? `Score : ${g.score}/${g.i}` : 'Pas de quiz en cours') })
add('Jeux', 'stop', 'arrêter la partie', c => { games.delete(c.key); return c.reply('Partie arrêtée') })

async function play(c, body) {
  const g = games.get(c.key); if (!g) return
  if (g.list) { if (clean(body) === clean(answer(g))) { g.score++; return next(c, g, '✅ Bravo !') } return }
  if (g.type === 'pendu') {
    const l = noAccent(body).toUpperCase()
    if (!/^[A-Z]$/.test(l) || g.found.has(l)) return
    g.found.add(l); if (!g.mot.includes(l)) g.lives--
    if ([...g.mot].every(x => g.found.has(x))) { games.delete(c.key); return c.reply(`Gagné ! ${g.mot} 🎉`) }
    if (!g.lives) { games.delete(c.key); return c.reply(`Perdu ! C’était ${g.mot}`) }
    return c.reply(hang(g))
  }
  if (g.type === 'ttt') return morpion(c, g, body)
  if (g.type === 'duel') return duel(c, g, body)
  if (!/^-?\d+$/.test(body)) return
  const n = Number(body)
  if (n === g.r) { games.delete(c.key); return c.reply('✅ Bravo !') }
  if (g.type === 'nombre') return c.reply(n < g.r ? 'Plus grand ⬆️' : 'Plus petit ⬇️')
}

/* ---------- Médias et recherche ---------- */
const web = (name, help, ex, fn) => add('Médias', name, help, async c => {
  if (!c.arg) return c.reply(`Exemple : .${name} ${ex}`)
  try { await fn(c) } catch (e) { console.error(name, e.message); await c.reply('Service indisponible, réessaie.') }
})
web('img', 'jusqu’à 3 images', 'lion', async c => {
  const get = url => fetch(url, { headers: { 'User-Agent': 'MadaruchiwaBot/2.0' }, signal: AbortSignal.timeout(20000) })
  let list = []
  if (process.env.SERPER_API_KEY) try {
    const d = await getJson('https://google.serper.dev/images', {
      method: 'POST', headers: { 'X-API-KEY': process.env.SERPER_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: c.arg, num: 10, safe: 'active' })
    })
    list = (d.images || []).map(x => ({ url: x.imageUrl, source: x.link }))
  } catch (e) { console.error('serper', e.message) }
  if (list.length < 3) try {
    const d = await getJson(`https://api.openverse.org/v1/images/?page_size=8&q=${encodeURIComponent(c.arg)}`)
    list.push(...(d.results || []).map(x => ({ url: x.thumbnail || x.url, source: x.foreign_landing_url })))
  } catch (e) { console.error('openverse', e.message) }
  if (list.length < 3) {
    const q = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: `filetype:bitmap ${c.arg}`, gsrnamespace: '6', gsrlimit: '3', prop: 'imageinfo', iiprop: 'url', iiurlwidth: '800' })
    const d = await getJson(`https://commons.wikimedia.org/w/api.php?${q}`)
    list.push(...Object.values(d.query?.pages || {}).map(p => ({ url: p.imageinfo[0].thumburl, source: p.imageinfo[0].descriptionurl })))
  }
  let sent = 0
  for (const x of list) {
    if (sent === 3) break
    try {
      const r = await get(x.url)
      if (!r.ok || !r.headers.get('content-type')?.startsWith('image/')) continue
      await c.send({ image: Buffer.from(await r.arrayBuffer()), caption: x.source })
      sent++
    } catch (e) { console.error('img', e.message) }
  }
  if (!sent) await c.reply('Aucune image trouvée. Essaie un autre mot.')
})
const card = (title, artist, seconds, extra) => `*🎧 MADARUCHIWA MUSIC*\n╭───────────⬣\n┆ ◉ *Titre* : ${title}\n┆ ◉ *Artiste* : ${artist}\n┆ ◉ *Durée* : ${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}\n${extra}\n╰───────────⬣`
web('play', 'pochette et extrait 30 s', 'Fally Ipupa', async c => {
  const t = (await getJson(`https://itunes.apple.com/search?media=music&limit=1&term=${encodeURIComponent(c.arg)}`)).results?.[0]
  if (!t?.previewUrl) return c.reply('Musique introuvable.')
  const caption = card(t.trackName, t.artistName, t.trackTimeMillis / 1000, `┆ ◉ *Extrait* : 30 s\n┆ ◉ ${t.trackViewUrl}`)
  if (t.artworkUrl100) await c.send({ image: { url: t.artworkUrl100.replace('100x100', '600x600') }, caption })
  else await c.reply(caption)
  await c.send({ audio: { url: t.previewUrl }, mimetype: 'audio/mp4' })
})
web('musique', 'chanson entière (musique libre)', 'afrobeat', async c => {
  const d = await getJson(`https://api.openverse.org/v1/audio/?category=music&page_size=10&q=${encodeURIComponent(c.arg)}`)
  const t = d.results?.find(x => x.url && x.duration > 60000 && x.duration < 480000)
  if (!t) return c.reply('Aucune chanson libre trouvée. Essaie un style : afrobeat, piano, rap…')
  const caption = card(t.title, t.creator, t.duration / 1000, `┆ ◉ *Licence* : CC ${t.license}\n┆ ◉ ${t.foreign_landing_url}`)
  if (t.thumbnail) await c.send({ image: { url: t.thumbnail }, caption }).catch(() => c.reply(caption))
  else await c.reply(caption)
  await c.send({ audio: { url: t.url }, mimetype: 'audio/mpeg' })
})
web('wiki', 'résumé Wikipédia', 'Brazzaville', async c => {
  const d = await getJson(`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(c.arg.replace(/ /g, '_'))}`)
  await c.reply(d.extract || 'Rien trouvé.')
})
web('meteo', 'météo d’une ville', 'Brazzaville', async c => {
  const p = (await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=${encodeURIComponent(c.arg)}`)).results?.[0]
  if (!p) return c.reply('Ville introuvable.')
  const w = (await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m`)).current
  await c.reply(`${p.name} : ${w.temperature_2m} °C, humidité ${w.relative_humidity_2m} %, vent ${w.wind_speed_10m} km/h`)
})
web('devise', 'taux de change', '100 USD XAF', async c => {
  const [amount] = nums(c.arg), [from, to] = c.arg.toUpperCase().match(/[A-Z]{3}/g) || []
  if (!amount || !to) return c.reply('Exemple : .devise 100 USD XAF')
  const rate = (await getJson(`https://open.er-api.com/v6/latest/${from}`)).rates?.[to]
  await c.reply(rate ? `${amount} ${from} = ${fmt(amount * rate)} ${to}` : 'Devise inconnue.')
})
web('qr', 'créer un QR code', 'Bonjour', c => c.send({ image: { url: `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(c.arg.slice(0, 500))}` } }))
web('github', 'profil GitHub', 'torvalds', async c => {
  const u = await getJson(`https://api.github.com/users/${encodeURIComponent(c.arg)}`)
  await c.reply(`${u.login}\nDépôts : ${u.public_repos}\nAbonnés : ${u.followers}\n${u.html_url}`)
})

/* ---------- IA ---------- */
const ia = (name, help, instruction) => add('IA', name, help, async c => {
  const key = process.env.GEMINI_API_KEY
  if (!key) return c.reply('IA non configurée (GEMINI_API_KEY).')
  if (!c.arg) return c.reply(`Exemple : .${name} ton texte`)
  try {
    const d = await getJson(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-flash-latest'}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: `${instruction}\n\n${c.arg.slice(0, 3000)}` }] }] })
    })
    await c.reply(d.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || 'Pas de réponse.')
  } catch (e) { console.error(e.message); await c.reply('IA indisponible, réessaie plus tard.') }
})
ia('ia', 'poser une question', 'Réponds clairement en français.')
ia('anglais', 'traduire en anglais', 'Traduis en anglais.')
ia('francais', 'traduire en français', 'Traduis en français.')
ia('lingala', 'traduire en lingala', 'Traduis en lingala.')
ia('corrige', 'corriger les fautes', 'Corrige les fautes, donne seulement le texte corrigé.')
ia('resume', 'résumer', 'Résume brièvement.')
ia('explique', 'expliquer simplement', 'Explique simplement.')
ia('poeme', 'écrire un poème', 'Écris un court poème original sur :')
ia('histoire', 'inventer une histoire', 'Invente une courte histoire sur :')
ia('recette', 'recette de cuisine', 'Donne une recette simple pour :')
ia('idees', 'trouver des idées', 'Propose 5 idées sur :')
ia('code', 'aide en programmation', 'Aide à programmer :')

/* ---------- Groupe et général ---------- */
const group = (name, help, fn) => add('Groupe', name, help, async c => {
  if (!c.chat.endsWith('@g.us')) return c.reply('Seulement dans un groupe.')
  try { await fn(c, await c.s.sock.groupMetadata(c.chat)) } catch { await c.reply('Impossible (droits admin ?).') }
})
group('infogroupe', 'infos du groupe', (c, g) => c.reply(`${g.subject}\n${g.participants.length} membres`))
group('membres', 'nombre de membres', (c, g) => c.reply(`${g.participants.length} membres`))
group('nbadmins', 'nombre d’admins', (c, g) => c.reply(`${g.participants.filter(p => p.admin).length} admins`))
group('description', 'description du groupe', (c, g) => c.reply(g.desc || 'Aucune description'))
group('lien', 'lien d’invitation (propriétaire)', async c => c.owner && c.reply(`https://chat.whatsapp.com/${await c.s.sock.groupInviteCode(c.chat)}`))

const ORDER = ['Général', 'IA', 'Médias', 'Groupe', 'Fun', 'Jeux', 'Texte', 'Maths', 'Conversions']
const SMALL = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((l, i) => [l, [...'ᴀʙᴄᴅᴇғɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ'][i]]))
const small = t => [...noAccent(t).toLowerCase()].map(x => SMALL[x] || x).join('')
const categories = () => ORDER.filter(cat => [...C.values()].some(x => x.cat === cat))
function header(c) {
  const t = Math.floor((Date.now() - started) / 1000)
  return `*╭┈───〔 MADARUCHIWA-MD 〕┈───⊷*
*├✦ Owner:* ${c.s.sock.user.name || c.me}
*├✦ Commands:* ${C.size}
*├✦ Runtime:* ${Math.floor(t / 3600)}h ${Math.floor(t / 60) % 60}m ${t % 60}s
*├✦ Prefix:* .
*├✦ Mode:* ${publicMode.has(c.me) ? 'public' : 'privé'}
*╰───────────────────⊷*`
}
const block = cat => `\`『 ${cat.toUpperCase()} 』\`\n╭───────────────────⊷\n${[...C].filter(([, v]) => v.cat === cat).map(([k]) => `*┋ ⬡ ${small(k)}*`).join('\n')}\n╰───────────────────⊷`
add('Général', 'menu', 'toutes les commandes', c => {
  const asked = clean(c.arg) === 'group' ? 'groupe' : clean(c.arg)
  const wanted = categories().find(x => clean(x) === asked)
  if (wanted) return c.reply(`${block(wanted)}\n\n${[...C].filter(([, v]) => v.cat === wanted).map(([k, v]) => `.${k} : ${v.help}`).join('\n')}`)
  return c.send({ text: `${header(c)}\n\n${categories().map(block).join('\n')}\n\n> *© Madaruchiwa*` })
})
add('Général', 'allmenu', 'tout le menu', c => C.get('menu').run({ ...c, arg: '' }))
add('Général', 'games-menus', 'menu des jeux', c => C.get('menu').run({ ...c, arg: 'jeux' }))
add('Général', 'ping', 'tester le bot', c => c.reply('pong ✅'))
add('Général', 'uptime', 'temps en ligne', c => c.reply(`${Math.floor((Date.now() - started) / 60000)} minutes`))
add('Général', 'heure', 'heure de Brazzaville', c => c.reply(new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Brazzaville' })))
add('Général', 'public', '.public on / off', c => {
  if (!c.owner) return
  c.arg === 'on' ? publicMode.add(c.me) : publicMode.delete(c.me)
  return c.reply(`Mode public : ${publicMode.has(c.me) ? 'activé' : 'désactivé'}`)
})

/* ---------- Gestion de groupe (propriétaire) ---------- */
const antilink = new Set()
const admin = (name, help, fn) => group(name, help, async (c, g) => { if (c.owner) await fn(c, g) })
const tagged = c => {
  const info = c.m.message?.extendedTextMessage?.contextInfo
  return info?.mentionedJid?.length ? info.mentionedJid : info?.participant ? [info.participant] : []
}
for (const [name, action, help] of [['promote', 'promote', 'nommer admin'], ['demote', 'demote', 'retirer le rôle admin']])
  admin(name, help, async c => {
    const list = tagged(c)
    if (!list.length) return c.reply(`Tague un membre avec .${name}`)
    const r = await c.s.sock.groupParticipantsUpdate(c.chat, list, action)
    await c.reply(r?.every(x => x.status === '200') ? 'Fait ✅' : 'Échec : es-tu admin ?')
  })
admin('mute', 'seuls les admins écrivent', async c => { await c.s.sock.groupSettingUpdate(c.chat, 'announcement'); await c.reply('Groupe fermé 🔒') })
admin('unmute', 'tout le monde écrit', async c => { await c.s.sock.groupSettingUpdate(c.chat, 'not_announcement'); await c.reply('Groupe ouvert 🔓') })
admin('setnom', 'changer le nom', async c => { if (!c.arg) return c.reply('.setnom Nouveau nom'); await c.s.sock.groupUpdateSubject(c.chat, c.arg.slice(0, 100)); await c.reply('Nom changé ✅') })
admin('setdesc', 'changer la description', async c => { if (!c.arg) return c.reply('.setdesc Texte'); await c.s.sock.groupUpdateDescription(c.chat, c.arg.slice(0, 500)); await c.reply('Description changée ✅') })
admin('revoke', 'nouveau lien d’invitation', async c => { await c.s.sock.groupRevokeInvite(c.chat); await c.reply('Ancien lien annulé ✅') })
admin('delete', 'supprimer le message cité', async c => {
  const info = c.m.message?.extendedTextMessage?.contextInfo
  if (!info?.stanzaId) return c.reply('Réponds au message avec .delete')
  await c.send({ delete: { remoteJid: c.chat, id: info.stanzaId, participant: info.participant, fromMe: false } })
})
admin('antilink', 'supprimer les liens de groupes : on / off', c => {
  c.arg === 'on' ? antilink.add(c.key) : antilink.delete(c.key)
  return c.reply(`Antilink : ${antilink.has(c.key) ? 'activé (tu dois être admin)' : 'désactivé'}`)
})
add('Groupe', 'sondage', 'créer : .sondage Question | A | B', c => {
  const [name, ...values] = c.arg.split('|').map(x => x.trim()).filter(Boolean)
  if (!c.owner) return
  if (values.length < 2 || values.length > 12) return c.reply('.sondage On joue ? | Oui | Non')
  return c.send({ poll: { name, values: [...new Set(values)], selectableCount: 1 } })
})

const userId = jid => String(jid || '').split('@')[0].split(':')[0]
admin('kick', 'retirer : .kick @membre', async c => {
  const mine = [c.s.sock.user.id, c.s.sock.user.lid].filter(Boolean).map(userId)
  const list = tagged(c).filter(t => !mine.includes(userId(t)))
  if (!list.length) return c.reply('Tague un membre ou réponds à son message avec .kick')
  const r = await c.s.sock.groupParticipantsUpdate(c.chat, list, 'remove')
  await c.reply(r?.every(x => x.status === '200') ? 'Membre retiré ✅' : 'Échec : es-tu admin du groupe ?')
})
group('tagall', 'mentionner tous les membres', async (c, g) => {
  if (!c.owner) return
  const ids = g.participants.map(p => p.id)
  await c.send({ text: `📢 ${c.arg || 'Appel à tous'}\n\n${ids.map(i => '@' + userId(i)).join('\n')}`, mentions: ids })
})
add('Général', 'menu-group', 'menu du groupe', c => C.get('menu').run({ ...c, arg: 'groupe' }))

/* ---------- Bonus ---------- */
const percent = (name, help, label) => add('Fun', name, help, c => c.reply(`${label}${c.arg ? ' de ' + c.arg : ''} : ${crypto.randomInt(101)} %`))
percent('aura', 'niveau d’aura', '✨ Aura'); percent('chance', 'chance du jour', '🍀 Chance'); percent('love', 'test d’amour : .love A et B', '❤️ Amour')
fun('tupreferes', 'tu préfères…', ['Voler ou être invisible ?', 'Être riche ou être célèbre ?', 'La mer ou la montagne ?', 'Ne plus avoir de musique ou de films ?'])
fun('drague', 'phrase de drague', ['Tu as un chargeur ? Parce que ton sourire me recharge.', 'Ton prénom c’est Google ? Tu as tout ce que je cherche.'])
const FONTS = { font1: [0x1D5D4, 0x1D5EE], font2: [0x1D608, 0x1D622], font3: [0x1D670, 0x1D68A], font4: [0x1D4D0, 0x1D4EA], font5: [0x1D56C, 0x1D586] }
for (const [name, [up, low]] of Object.entries(FONTS))
  text(name, 'écriture stylée', t => noAccent(t).replace(/[a-z]/gi, x => String.fromCodePoint((x <= 'Z' ? up - 65 : low - 97) + x.charCodeAt(0))))
add('Général', 'alive', 'le bot est-il là ?', c => c.reply('*MADARUCHIWA-MD* est en ligne ✅'))
add('Général', 'id', 'identifiant de la discussion', c => c.reply(c.chat))
web('define', 'définition', 'ordinateur', async c => {
  const d = await getJson(`https://fr.wiktionary.org/w/api.php?action=query&format=json&prop=extracts&explaintext=1&titles=${encodeURIComponent(c.arg.toLowerCase())}`)
  const t = Object.values(d.query?.pages || {})[0]?.extract
  await c.reply(t ? t.slice(0, 1500) : 'Mot introuvable.')
})
web('seisme', 'derniers séismes (tape .seisme monde)', 'monde', async c => {
  const d = await getJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson')
  await c.reply('🌍 Derniers séismes\n\n' + d.features.slice(0, 5).map(f => `M${f.properties.mag} : ${f.properties.place}`).join('\n'))
})

/* ---------- Pack 250 ---------- */
const pack = (name, help, lines) => fun(name, help, lines.split('|'))
pack('compliment', 'un beau compliment', 'Ton sourire rend la journée plus belle ✨|Tu as une élégance qui ne s’achète pas 👑|Ta façon de penser est aussi belle que toi 🌸|Avec toi, même le silence est agréable 🤍|Tu brilles sans même essayer ⭐')
pack('complimentfille', 'compliment pour elle', 'Tu as la grâce d’une reine et le cœur qui va avec 👑|Ton sourire a plus de lumière qu’un matin à Brazzaville 🌅|Ta beauté se voit, ton intelligence impressionne 🌸|Tu n’as pas besoin de filtre, tu es déjà l’original ✨')
pack('complimentgars', 'compliment pour lui', 'Ton calme en dit long sur ta force 🦁|Tu as le style et le respect, combo rare 🔥|On peut compter sur toi, et ça vaut de l’or 🤝')
pack('drague', 'phrase avec de l’aura', 'Je ne cherche pas à te suivre, je préfère marcher à côté de toi 🌹|Beaucoup sont jolies, toi tu es inoubliable ✨|Je parle peu, mais pour toi je ferais un discours 😌|Ton sourire n’a rien demandé, et pourtant il a tout gagné 👑|Je ne promets pas la lune, je promets de te respecter 🌙')
pack('aurafarm', 'phrase d’aura', 'Je ne fais pas de bruit, mes résultats s’en chargent 🗿|Calme dehors, détermination dedans 🔥|Ils doutaient, j’ai travaillé 👑')
pack('punchline', 'punchline positive', 'Hier débutant, aujourd’hui développeur 💻|Mon seul concurrent, c’est moi d’hier ⚡|Petit budget, grande vision 🚀')
pack('statut', 'idée de statut', 'En mode construction 🚧|Moins de paroles, plus de projets 💡|La paix avant tout 🕊️')
pack('bio', 'idée de bio', 'Rêveur qui code 💻|Simple, calme, ambitieux ✨|Fier d’être du 242 🇨🇬')
pack('pseudo', 'idée de pseudo', 'ShadowDev|NightCoder|AuraKing|MoonByte|RedFlame')
pack('amitie', 'message d’amitié', 'Un vrai ami, ça vaut plus qu’un trésor 🤝|Merci d’être là, même quand je ne dis rien 🤍')
pack('excuse', 'message d’excuse', 'Je suis désolé, je tiens à notre relation 🙏|J’ai eu tort, pardonne-moi.')
pack('manque', 'tu me manques', 'Ça fait longtemps, tu me manques 🤍|Les discussions sont moins drôles sans toi.')
pack('bonneannee', 'vœux de nouvel an', 'Bonne année 🎆 Santé, paix et réussite !|Que la nouvelle année t’apporte tout le meilleur ✨')
pack('noel', 'vœux de Noël', 'Joyeux Noël 🎄 à toi et ta famille !')
pack('bonneecole', 'courage pour l’école', 'Bon courage en classe 📚 Tu vas assurer !')
pack('examen', 'courage pour un examen', 'Respire, lis bien les questions, tu es prêt 💪')
pack('gueris', 'bon rétablissement', 'Bon rétablissement, prends soin de toi 🤍')
pack('bonappetit', 'bon appétit', 'Bon appétit 🍽️')
pack('bonvoyage', 'bon voyage', 'Bon voyage, arrive bien ✈️')
pack('weekend', 'bon week-end', 'Bon week-end, profite bien 😎')
pack('matin', 'phrase du matin', 'Nouvelle journée, nouvelle chance ☀️|Debout, tes rêves t’attendent 💪')
pack('soir', 'phrase du soir', 'Tu as fait de ton mieux, repose-toi 🌙')
pack('astucecode', 'astuce de dev', 'Lis toujours le message d’erreur en entier.|Ne mets jamais de clé secrète sur GitHub.|Change une seule chose à la fois, puis teste.')
pack('astucetel', 'astuce téléphone', 'Active la vérification en deux étapes sur WhatsApp 🔐|Ne partage jamais un code reçu par SMS.')
pack('securite', 'conseil sécurité', 'Ne tape jamais un code de liaison envoyé par quelqu’un d’autre ⚠️|Un mot de passe différent par site.')
pack('sante', 'conseil bien-être', 'Pense à boire de l’eau 💧|Lâche un peu l’écran avant de dormir 😴')
pack('etude', 'conseil pour étudier', 'Étudie 25 minutes puis fais 5 minutes de pause.|Explique la leçon à quelqu’un pour la retenir.')
pack('anglaismot', 'un mot d’anglais', 'Dream = rêve|Improve = améliorer|Brave = courageux|Knowledge = savoir')
pack('lingalamot', 'un mot de lingala', 'Mbote = bonjour|Matondo = merci|Ndeko = frère ou sœur|Bolingo = amour')
pack('capitale-fait', 'savoir géo', 'Brazzaville et Kinshasa se font face sur le fleuve Congo.|Le Caire est au bord du Nil.')
pack('espace-fait', 'savoir espace', 'Un jour sur Vénus est plus long que son année.|Jupiter est la plus grande planète.')
pack('animal-fait', 'savoir animaux', 'Les dauphins dorment avec une moitié du cerveau.|La girafe a sept vertèbres cervicales.')
pack('film', 'genre de film', 'Aventure|Comédie|Science-fiction|Animation')
pack('boisson', 'idée de boisson', 'Jus de gingembre|Bissap|Eau bien fraîche|Jus de maracuja')
pack('activite', 'que faire ?', 'Apprends à dessiner|Appelle un proche|Code une nouvelle commande|Range ta chambre 😄')
pack('gage', 'petit gage', 'Fais un compliment à la dernière personne qui a écrit.|Raconte ta blague préférée.')
pack('quiprefere', 'débat du groupe', 'Foot ou basket ?|Riz ou foufou ?|Jour ou nuit ?|Appel ou message ?')
for (const [name, label] of [['beaute', '💅 Beauté'], ['intelligence', '🧠 Intelligence'], ['style', '🕶️ Style'], ['humour', '😂 Humour'], ['gentillesse', '🤍 Gentillesse'], ['courage', '🦁 Courage']]) percent(name, 'note pour rire', label)

const QUIZ = {
  quizscience: 'Quelle planète est la plus proche du Soleil ?=Mercure|Quel gaz les plantes absorbent-elles (en toutes lettres) ?=dioxyde de carbone|Combien de côtés a un hexagone (chiffre) ?=6|Quel organe pompe le sang ?=coeur|Symbole chimique de l’or ?=Au',
  quizinfo: 'Langage qui structure une page web ?=HTML|Site où tu as mis ton code ?=GitHub|Combien de bits dans un octet (chiffre) ?=8|Langage de ton bot ?=JavaScript',
  quizanimaux: 'Le plus grand animal du monde ?=baleine bleue|Animal surnommé le roi de la savane ?=lion|Petit de la vache ?=veau|Combien de pattes a une araignée (chiffre) ?=8',
  quizcongo: 'Capitale du Congo ?=Brazzaville|Ville portuaire du Congo ?=Pointe-Noire|Grand fleuve qui longe le pays ?=Congo|Indicatif téléphonique du Congo (chiffres) ?=242',
  quizfrancais: 'Pluriel de cheval ?=chevaux|Contraire de rapide ?=lent|Féminin de acteur ?=actrice|Pluriel de journal ?=journaux'
}
for (const [name, data] of Object.entries(QUIZ)) add('Jeux', name, 'quiz à thème', c => {
  const g = { type: 'q', list: shuffle(data.split('|').map(x => x.split('='))), i: 0, score: 0 }
  games.set(c.key, g); return ask(c, g)
})
pack('projet', 'idée de projet', 'Une page portfolio|Une calculatrice web|Un quiz sur ton pays')
pack('gratitude', 'gratitude', 'Cite trois choses pour lesquelles tu es reconnaissant aujourd’hui 🙏')
pack('paix', 'mot de paix', 'Avant de répondre fâché, attends une minute 🕊️')

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const board = b => [0, 3, 6].map(i => b.slice(i, i + 3).map((x, j) => x || `${i + j + 1}️⃣`).join('')).join('\n')
const won = (b, p) => LINES.some(l => l.every(i => b[i] === p))
function morpion(c, g, body) {
  const i = Number(body) - 1
  if (!/^[1-9]$/.test(body) || g.board[i]) return
  const b = g.board
  const end = text => { games.delete(c.key); return c.reply(`${board(b)}\n\n${text}`) }
  b[i] = '❌'
  if (won(b, '❌')) return end('Tu as gagné 🎉')
  const free = [...b.keys()].filter(k => !b[k])
  if (!free.length) return end('Match nul 🤝')
  // le bot gagne s'il peut, sinon bloque, sinon centre ou au hasard
  const finds = p => free.find(k => won(b.map((x, n) => n === k ? p : x), p))
  const move = finds('⭕') ?? finds('❌') ?? (free.includes(4) && crypto.randomInt(2) ? 4 : pick(free))
  b[move] = '⭕'
  if (won(b, '⭕')) return end('J’ai gagné 😎')
  if (b.every(Boolean)) return end('Match nul 🤝')
  return c.reply(board(b))
}
add('Jeux', 'tictactoe', 'morpion contre le bot', c => {
  const g = { type: 'ttt', board: Array(9).fill('') }
  games.set(c.key, g)
  return c.reply(`*TIC TAC TOE*\nTu es ❌. Envoie un chiffre.\n\n${board(g.board)}`)
})
add('Fun', 'love2', 'message spécial', c => c.reply('❤️ Armand aime Padela ❤️'))

// à deux : toi = ❌, ton ami = ⭕
function duel(c, g, body) {
  const i = Number(body) - 1
  if (!/^[1-9]$/.test(body) || g.board[i] || c.owner !== (g.turn === '❌')) return
  if (!c.owner) { // le premier ami qui joue prend les ⭕
    const who = c.m.key.participant || c.chat
    g.friend ||= who
    if (g.friend !== who) return
  }
  const b = g.board
  b[i] = g.turn
  const end = text => { games.delete(c.key); return c.reply(`${board(b)}\n\n${text}`) }
  if (won(b, g.turn)) return end(`${g.turn} a gagné 🎉`)
  if (b.every(Boolean)) return end('Match nul 🤝')
  g.turn = g.turn === '❌' ? '⭕' : '❌'
  return c.reply(`${board(b)}\n\nAu tour de ${g.turn}`)
}
add('Jeux', 'duel', 'morpion avec un ami', c => {
  const g = { type: 'duel', board: Array(9).fill(''), turn: '❌' }
  games.set(c.key, g)
  return c.reply(`*TIC TAC TOE À 2*\n❌ : moi · ⭕ : mon ami\nEnvoyez un chiffre chacun son tour.\n\n${board(g.board)}`)
})

export const commands = C
export async function handleMessage(s, m) {
  const chat = m.key.remoteJid
  if (!chat || chat === 'status@broadcast' || chat.endsWith('@newsletter') || s.sent.has(m.key.id)) return
  const original = m
  if (m.message?.ephemeralMessage) m = { key: m.key, message: m.message.ephemeralMessage.message }
  const body = (m.message?.conversation || m.message?.extendedTextMessage?.text || '').trim()
  if (!body) return
  const me = s.sock.user.id.split(':')[0], owner = !!m.key.fromMe, key = `${me}|${chat}`
  const [first, ...rest] = body.split(/\s+/)
  const c = { s, m, chat, key, me, owner, arg: body.slice(first.length).trim(), reply: t => c.send({ text: String(t).slice(0, 4000) }),
    send: x => send(s, chat, x, x.delete ? undefined : { quoted: original }) } // répond au message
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
  const command = C.get(name)
  if (!command) return
  await send(s, chat, { react: { text: '⚡', key: m.key } }).catch(() => {})
  return command.run(c)
}
