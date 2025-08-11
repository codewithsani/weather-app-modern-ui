import { Droplets, Moon, Search, Sun, Thermometer, Wind } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type GeoResult = { name: string; country: string; latitude: number; longitude: number }
type Forecast = {
  timezone: string
  current: { temperature_2m: number; weather_code: number; wind_speed_10m: number; relative_humidity_2m: number; time: string }
  hourly: { time: string[]; temperature_2m: number[] }
  daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; weather_code: number[] }
}

const cToF = (c: number) => Math.round(c * 1.8 + 32)
const fmtHour = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit' })
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString([], { weekday: 'short' })

const WMO: Record<number, { label: string; emoji: string }> = {
  0: { label: 'Clear sky', emoji: '☀️' },
  1: { label: 'Mainly clear', emoji: '🌤️' },
  2: { label: 'Partly cloudy', emoji: '⛅️' },
  3: { label: 'Overcast', emoji: '☁️' },
  45: { label: 'Fog', emoji: '🌫️' },
  48: { label: 'Rime fog', emoji: '🌫️' },
  51: { label: 'Light drizzle', emoji: '🌦️' },
  53: { label: 'Drizzle', emoji: '🌦️' },
  55: { label: 'Heavy drizzle', emoji: '🌧️' },
  61: { label: 'Light rain', emoji: '🌧️' },
  63: { label: 'Rain', emoji: '🌧️' },
  65: { label: 'Heavy rain', emoji: '🌧️' },
  71: { label: 'Light snow', emoji: '❄️' },
  73: { label: 'Snow', emoji: '❄️' },
  75: { label: 'Heavy snow', emoji: '❄️' },
  95: { label: 'Thunderstorm', emoji: '⛈️' },
  96: { label: 'Thunder w/ hail', emoji: '⛈️' },
  99: { label: 'Severe thunder', emoji: '⛈️' },
}

async function geocodeOnce(query: string): Promise<GeoResult | null> {
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`)
  const data = await res.json()
  if (!data?.results?.length) return null
  const g = data.results[0]
  return { name: g.name, country: g.country, latitude: g.latitude, longitude: g.longitude }
}

async function fetchForecast(lat: number, lon: number): Promise<Forecast> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.searchParams.set('latitude', String(lat))
  url.searchParams.set('longitude', String(lon))
  url.searchParams.set('timezone', 'auto')
  url.searchParams.set('current', ['temperature_2m','weather_code','wind_speed_10m','relative_humidity_2m'].join(','))
  url.searchParams.set('hourly', ['temperature_2m'].join(','))
  url.searchParams.set('daily', ['temperature_2m_max','temperature_2m_min','weather_code'].join(','))
  url.searchParams.set('forecast_days', '7')
  const r = await fetch(url.toString())
  if (!r.ok) throw new Error('Failed to fetch forecast')
  return r.json()
}

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')
  useEffect(() => {
    const root = document.documentElement
    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    root.classList.toggle('dark', isDark)
  }, [theme])
  return { theme, setTheme }
}

function useUnits() {
  const [celsius, setCelsius] = useState(true)
  return {
    celsius,
    toggle: () => setCelsius(v => !v),
    toUnit: (c: number) => (celsius ? Math.round(c) : cToF(c)),
    label: celsius ? '°C' : '°F',
  }
}

export default function App() {
  const { theme, setTheme } = useTheme()
  const { toggle, toUnit, label } = useUnits()

  const [query, setQuery] = useState('')
  const [place, setPlace] = useState<GeoResult | null>(null)
  const [fc, setFc] = useState<Forecast | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!query.trim()) return
    setLoading(true); setError(null)
    try {
      const g = await geocodeOnce(query.trim())
      if (!g) { setError('Place not found'); setFc(null); setPlace(null) }
      else { setPlace(g); setFc(await fetchForecast(g.latitude, g.longitude)) }
    } catch {
      setError('Something went wrong.')
    } finally { setLoading(false) }
  }

  const useMyLocation = () => {
    setLoading(true); setError(null)
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const g = { name: 'Your location', country: '', latitude: pos.coords.latitude, longitude: pos.coords.longitude }
        setPlace(g); setFc(await fetchForecast(g.latitude, g.longitude))
      } catch { setError('Failed to get weather.') }
      finally { setLoading(false) }
    }, () => { setError('Geolocation blocked'); setLoading(false) }, { enableHighAccuracy: true })
  }

  const hourlyData = useMemo(() => {
    if (!fc) return []
    return fc.hourly.time.slice(0, 24).map((t, i) => ({ name: fmtHour(t), temp: toUnit(fc.hourly.temperature_2m[i]) }))
  }, [fc, toUnit])

  return (
    <div className="min-h-full px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="max-w-5xl mx-auto flex items-center justify-between">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-sky-500 to-fuchsia-500">
          Weather
        </h1>
        <div className="flex items-center gap-2">
          <button className="btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <button className="btn" onClick={toggle} title="Toggle °C/°F">
            {label}
          </button>
          <a className="btn btn-primary" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open‑Meteo</a>
        </div>
      </header>

      {/* Search card */}
      <section className="max-w-5xl mx-auto mt-6 glass p-5">
        <form onSubmit={search} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 opacity-70 pointer-events-none" />
            <input
              className="input pl-9"
              placeholder="Search a city (e.g., Berlin)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button className="btn" type="submit">Search</button>
            <button className="btn" type="button" onClick={useMyLocation}>
              <Sun className="h-4 w-4" /> Use my location
            </button>
          </div>
        </form>
        {error && <div className="mt-3 pill text-red-700 dark:text-red-300">{error}</div>}
      </section>

      {/* Current card */}
      {fc && place && (
        <section className="max-w-5xl mx-auto mt-6 grid md:grid-cols-3 gap-4">
          <div className="glass p-6 col-span-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xl font-semibold">{place.name}{place.country ? `, ${place.country}` : ''}</div>
                <div className="text-xs opacity-70">{new Date(fc.current.time).toLocaleString()}</div>
              </div>
              <div className="text-5xl">{WMO[fc.current.weather_code]?.emoji || '🌤️'}</div>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-4">
              <div className="flex items-center gap-3">
                <div className="pill"><Thermometer className="h-4 w-4 inline" /></div>
                <div className="text-3xl font-bold">{toUnit(fc.current.temperature_2m)}{label}</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="pill"><Wind className="h-4 w-4 inline" /></div>
                <div><div className="text-sm opacity-70">Wind</div><div className="font-semibold">{Math.round(fc.current.wind_speed_10m)} km/h</div></div>
              </div>
              <div className="flex items-center gap-3">
                <div className="pill"><Droplets className="h-4 w-4 inline" /></div>
                <div><div className="text-sm opacity-70">Humidity</div><div className="font-semibold">{Math.round(fc.current.relative_humidity_2m)}%</div></div>
              </div>
            </div>
          </div>

          <div className="glass p-6">
            <div className="text-sm opacity-70">Conditions</div>
            <div className="mt-2 text-lg font-semibold">{WMO[fc.current.weather_code]?.label || 'Weather'}</div>
            <div className="mt-4 text-sm opacity-70">{fc.timezone}</div>
          </div>
        </section>
      )}

      {/* Hourly */}
      {fc && (
        <section className="max-w-5xl mx-auto mt-4 glass p-6">
          <div className="text-lg font-semibold mb-3">Next 24 hours</div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ (fc.hourly.time.slice(0,24)).map((t, i) => ({ name: fmtHour(t), temp: toUnit(fc.hourly.temperature_2m[i]) })) }>
                <defs>
                  <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="currentColor" stopOpacity="0.35"/>
                    <stop offset="95%" stopColor="currentColor" stopOpacity="0"/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" tickMargin={8} />
                <YAxis hide domain={[
                  (dataMin: number) => dataMin - 3,
                  (dataMax: number) => dataMax + 3,
                ]} />
                <Tooltip formatter={(v: number) => [`${Math.round(v)}${label}`, 'Temp']} />
                <Area type="monotone" dataKey="temp" strokeWidth={2} fillOpacity={1} fill="url(#tempFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Daily */}
      {fc && (
        <section className="max-w-5xl mx-auto mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          {fc.daily.time.map((d, i) => (
            <div key={d} className="glass p-4 text-center">
              <div className="text-xs opacity-70">{fmtDay(d)}</div>
              <div className="text-2xl my-2">{WMO[fc.daily.weather_code[i]]?.emoji || '🌤️'}</div>
              <div className="text-sm">
                <span className="font-semibold">{toUnit(fc.daily.temperature_2m_max[i])}{label}</span>
                <span className="opacity-70"> / {toUnit(fc.daily.temperature_2m_min[i])}{label}</span>
              </div>
            </div>
          ))}
        </section>
      )}

      {!fc && (
        <section className="max-w-5xl mx-auto mt-6 glass p-8 text-center">
          <div className="text-xl font-semibold">Search a city to get the weather</div>
          <div className="mt-1 text-sm opacity-70">Modern UI • Glassmorphism • Gradient accents</div>
        </section>
      )}

      <footer className="max-w-5xl mx-auto py-8 text-center text-xs opacity-70">
        Built with Vite, React, Tailwind, Recharts, and Open‑Meteo.
      </footer>
    </div>
  )
}
