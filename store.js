// Sessions : base Upstash (conservées) ou fichiers locaux (perdues au redémarrage sur Render gratuit)
import fs from 'node:fs'
import { useMultiFileAuthState, initAuthCreds, BufferJSON, proto } from 'baileys'

const URL_ = process.env.UPSTASH_REDIS_REST_URL
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN
const DIR = './sessions'

async function redis(commands) {
  const res = await fetch(`${URL_}/pipeline`, {
    method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(commands)
  })
  if (!res.ok) throw new Error('Upstash ' + res.status)
  const out = await res.json()
  const bad = out.find(o => o.error)
  if (bad) throw new Error('Upstash ' + bad.error)
  return out.map(o => o.result)
}
const enc = v => JSON.stringify(v, BufferJSON.replacer)
const dec = v => (v ? JSON.parse(v, BufferJSON.reviver) : null)

export async function authState(n) {
  if (!URL_) return useMultiFileAuthState(`${DIR}/${n}`)
  const k = id => `wa:${n}:${id}`
  const put = (id, v) => v
    ? [['SET', k(id), enc(v)], ['SADD', k('index'), k(id)]]
    : [['DEL', k(id)], ['SREM', k('index'), k(id)]]
  const [saved] = await redis([['GET', k('creds')]])
  const creds = dec(saved) || initAuthCreds()
  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          if (!ids.length) return {}
          const values = await redis(ids.map(id => ['GET', k(`${type}-${id}`)]))
          return Object.fromEntries(ids.map((id, i) => {
            let v = dec(values[i])
            if (v && type === 'app-state-sync-key') v = proto.Message.AppStateSyncKeyData.fromObject(v)
            return [id, v]
          }))
        },
        set: async data => {
          const cmds = []
          for (const type in data) for (const id in data[type]) cmds.push(...put(`${type}-${id}`, data[type][id]))
          for (let i = 0; i < cmds.length; i += 100) await redis(cmds.slice(i, i + 100))
        }
      }
    },
    saveCreds: () => redis([...put('creds', creds), ['SADD', 'wa:numbers', n]])
  }
}

export async function listSessions() {
  if (URL_) return (await redis([['SMEMBERS', 'wa:numbers']]))[0]
  fs.mkdirSync(DIR, { recursive: true })
  return fs.readdirSync(DIR)
}

export async function deleteSession(n) {
  if (!URL_) return fs.rmSync(`${DIR}/${n}`, { recursive: true, force: true })
  const [keys] = await redis([['SMEMBERS', `wa:${n}:index`]])
  await redis([...keys.map(x => ['DEL', x]), ['DEL', `wa:${n}:index`], ['SREM', 'wa:numbers', n]])
}
