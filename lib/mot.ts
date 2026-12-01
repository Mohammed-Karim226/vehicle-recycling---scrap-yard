import 'server-only'
import { z } from 'zod'

const MOT_REGISTRATION_URL = 'https://history.mot.api.gov.uk/v1/trade/vehicles/registration/'
const DVSA_SCOPE = 'https://tapi.dvsa.gov.uk/.default'
const AZURE_TOKEN_PATH = /^\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/oauth2\/v2\.0\/token$/i

const tokenSchema = z.object({
  access_token: z.string().trim().min(1),
  expires_in: z.number().int().positive(),
})

const vehicleSchema = z.object({
  registration: z.string().min(1),
  make: z.string().trim().nullish(),
  model: z.string().trim().nullish(),
  manufactureDate: z.iso.date().nullish(),
})

type MOTVehicleIdentity = { make?: string; model?: string; yearOfManufacture?: number }
type TokenConfig = { url: URL; clientId: string; clientSecret: string }

let cachedToken: { value: string; refreshAt: number } | undefined
let tokenRequest: Promise<string | undefined> | undefined

function normalizeRegistration(registration: string): string {
  return registration.replace(/[\s-]/g, '').toUpperCase()
}

function getTokenConfig(): TokenConfig | undefined {
  const configuredUrl = process.env.DVSA_TOKEN_URL?.trim()
  const clientId = process.env.DVSA_CLIENT_ID?.trim()
  const clientSecret = process.env.DVSA_CLIENT_SECRET?.trim()
  const scope = process.env.DVSA_SCOPE_URL?.trim() || DVSA_SCOPE

  if (!configuredUrl || !clientId || !clientSecret || scope !== DVSA_SCOPE || !URL.canParse(configuredUrl)) {
    return undefined
  }

  const url = new URL(configuredUrl)
  if (url.origin !== 'https://login.microsoftonline.com' || !AZURE_TOKEN_PATH.test(url.pathname) ||
      url.username || url.password || url.search || url.hash) return undefined

  return { url, clientId, clientSecret }
}

async function requestToken(config: TokenConfig, signal: AbortSignal): Promise<string | undefined> {
  const startedAt = Date.now()
  const response = await fetch(config.url, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      scope: DVSA_SCOPE,
    }),
    signal,
    cache: 'no-store',
    redirect: 'error',
  })

  if (!response.ok) {
    console.warn('DVSA MOT authentication failed', { statusCode: response.status })
    await response.body?.cancel()
    return undefined
  }

  const token = tokenSchema.safeParse(await response.json())
  if (!token.success) return undefined

  // Refresh before expiry while leaving short-lived tokens usable.
  const lifetime = token.data.expires_in * 1_000
  cachedToken = {
    value: token.data.access_token,
    refreshAt: startedAt + lifetime - Math.min(60_000, lifetime / 10),
  }
  return cachedToken.value
}

async function getToken(config: TokenConfig, signal: AbortSignal): Promise<string | undefined> {
  if (cachedToken && Date.now() < cachedToken.refreshAt) return cachedToken.value

  tokenRequest ??= requestToken(config, signal).finally(() => { tokenRequest = undefined })
  return tokenRequest
}

export async function lookupMOTVehicleIdentity(registration: string): Promise<MOTVehicleIdentity | undefined> {
  const cleanRegistration = normalizeRegistration(registration)
  const apiKey = process.env.MOT_API_KEY?.trim()
  const config = getTokenConfig()
  if (!/^[A-Z0-9]{2,12}$/.test(cleanRegistration) || !apiKey || !config) return undefined

  try {
    const signal = AbortSignal.timeout(5_000)
    const token = await getToken(config, signal)
    if (!token) return undefined

    const response = await fetch(`${MOT_REGISTRATION_URL}${cleanRegistration}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, 'x-api-key': apiKey, Accept: 'application/json' },
      signal,
      cache: 'no-store',
      redirect: 'error',
    })

    if (!response.ok) {
      if (response.status === 401 && cachedToken?.value === token) cachedToken = undefined
      if (response.status !== 404) console.warn('DVSA MOT vehicle lookup failed', { statusCode: response.status })
      await response.body?.cancel()
      return undefined
    }

    const vehicle = vehicleSchema.safeParse(await response.json())
    if (!vehicle.success || normalizeRegistration(vehicle.data.registration) !== cleanRegistration) return undefined

    const { make, model, manufactureDate } = vehicle.data
    const yearOfManufacture = manufactureDate ? Number(manufactureDate.slice(0, 4)) : undefined
    if (!make && !model && !yearOfManufacture) return undefined

    return { make: make || undefined, model: model || undefined, yearOfManufacture }
  } catch {
    return undefined
  }
}
