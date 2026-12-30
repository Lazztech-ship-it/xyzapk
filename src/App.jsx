import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient.js'

const seedApps = [
  { id: 'local-1', name: 'SyncGallery', developer: 'SyncGallery', category: 'Tools', tagline: 'Your photos, on every screen', about: 'Take a photo on your phone and it shows up on your laptop straight away, and anything you add on the laptop lands back on your phone.', features: ['Instant phone-to-laptop sync', 'Works both ways automatically', 'Original quality, no compression'], sizeMB: 31, downloads: '100K+', icon: '/icons/sync.webp', downloadUrl: '', version: '1.0.0', versionCode: 1, whatsNew: 'First premium release.', premium: true },
  { id: 'local-2', name: 'BeatLab', developer: 'BeatLab Studio', category: 'Music', tagline: 'A recording studio in your pocket', about: 'Record vocals, layer beats, mix tracks and master your finished song without leaving your phone.', features: ['Multi-track recording and mixing', 'Built-in beats and effects', 'Master and export in one tap'], sizeMB: 48, downloads: '1M+', icon: '/icons/beatlab.webp', downloadUrl: '', version: '1.0.0', versionCode: 1, whatsNew: 'First premium release.', premium: true },
  { id: 'local-3', name: 'ClipForge', developer: 'ClipForge Labs', category: 'Video', tagline: 'Edit video like a pro, fast', about: 'Trim clips, drop in captions, stack effects and export a polished video in minutes.', features: ['Precise trimming and splitting', 'Auto captions in seconds', 'Effects, filters and fast export'], sizeMB: 86, downloads: '500K+', icon: '/icons/clipforge.webp', downloadUrl: '', version: '1.0.0', versionCode: 1, whatsNew: 'First premium release.', premium: true },
  { id: 'local-4', name: 'Duke Trader', developer: 'Duke Labs', category: 'Finance', tagline: 'Crypto trading, kept simple', about: 'Manual crypto trading tools with live price alerts and a clean buy and sell panel.', features: ['Live candlestick charts', 'Fast price alerts', 'Clean buy and sell panel'], sizeMB: 19, downloads: '50K+', icon: '/icons/duke.webp', downloadUrl: '', version: '1.0.0', versionCode: 1, whatsNew: 'First premium release.', premium: true }
]

function mapApp(row) {
  return {
    id: row.id, name: row.name, developer: row.developer, category: row.category,
    tagline: row.tagline, about: row.about, features: row.features || [],
    sizeMB: Number(row.size_mb), downloads: row.downloads_label, icon: row.icon_url,
    downloadUrl: row.download_url, version: row.version, versionCode: row.version_code,
    whatsNew: row.whats_new, premium: row.premium, appType: row.app_type || 'apk'
  }
}

export default function App() {
  const [storeName, setStoreName] = useState('xyzapk')
  const [apps, setApps] = useState(supabase ? [] : seedApps)
  const [library, setLibrary] = useState(() => {
    try { return JSON.parse(localStorage.getItem('xyzapk-library')) || {} } catch { return {} }
  })
  const [view, setView] = useState('discover')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('featured')
  const [selectedId, setSelectedId] = useState(null)
  const [themeMode, setThemeMode] = useState(() => {
    try { return localStorage.getItem('xyzapk-theme') || 'system' } catch { return 'system' }
  })
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const theme = themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode
  const [showBell, setShowBell] = useState(false)
  const [toast, setToast] = useState('')
  const [loading, setLoading] = useState(Boolean(supabase))
  const [request, setRequest] = useState({ name: '', referenceLink: '', message: '' })
  const [sending, setSending] = useState(false)

  useEffect(() => { localStorage.setItem('xyzapk-library', JSON.stringify(library)) }, [library])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    try { localStorage.setItem('xyzapk-theme', themeMode) } catch {}
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = e => setSystemDark(e.matches)
    setSystemDark(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [themeMode])

  useEffect(() => {
    if (!supabase) return
    async function loadStore() {
      const [appsRes, settingsRes] = await Promise.all([
        supabase.from('apps').select('*').order('created_at', { ascending: false }),
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle()
      ])
      const failed = [appsRes, settingsRes].find(r => r.error)
      if (failed) { setToast('Supabase error: ' + failed.error.message); setLoading(false); return }
      setApps(appsRes.data.map(mapApp))
      setStoreName(settingsRes.data?.store_name || 'xyzapk')
      setLoading(false)
    }
    loadStore()
    const channel = supabase.channel('xyzapk-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'apps' }, loadStore)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, loadStore)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [])

  const categories = ['All', ...new Set(apps.map(a => a.category))]
  const selected = apps.find(a => a.id === selectedId)
  const updates = apps.filter(a => library[a.id] && a.versionCode > library[a.id])
  const featuredApps = apps.slice(0, 6)
  const gameApps = apps.filter(a => a.category === 'Games')
  const isFiltering = query.trim() !== '' || category !== 'All'

  const visibleApps = useMemo(() => {
    const list = apps.filter(a => {
      const text = `${a.name} ${a.developer} ${a.category} ${a.tagline}`.toLowerCase()
      return text.includes(query.toLowerCase()) && (category === 'All' || a.category === category)
    })
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'size') list.sort((a, b) => a.sizeMB - b.sizeMB)
    return list
  }, [apps, query, category, sort])

  function install(app) {
    if (!app.downloadUrl) { setToast('The owner has not added a link for ' + app.name + ' yet.'); return }
    window.open(app.downloadUrl, '_blank', 'noopener,noreferrer')
    setLibrary(current => ({ ...current, [app.id]: app.versionCode }))
    if (app.appType === 'web') {
      setToast('Opening ' + app.name + '. In Chrome, tap the menu and choose Install app or Add to Home screen.')
    } else {
      setToast('Downloading ' + app.name + ' v' + app.version + '. Tap the downloaded APK and confirm Install or Update in Package Installer.')
    }
  }

  function installLabel(app) {
    if (app.appType === 'web') return 'Install from Chrome'
    const installedCode = library[app.id]
    if (!installedCode) return 'Install'
    return app.versionCode > installedCode ? 'Update' : 'Download again'
  }

  async function submitUpdateRequest(e) {
    e.preventDefault()
    if (!selected) return
    setSending(true)
    try {
      if (supabase) {
        const { error } = await supabase.from('update_requests').insert({
          app_id: selected.id,
          requester_name: request.name.trim(),
          reference_link: request.referenceLink.trim(),
          message: request.message.trim()
        })
        if (error) throw error
      } else {
        const saved = JSON.parse(localStorage.getItem('xyzapk-update-requests') || '[]')
        saved.unshift({ ...request, appName: selected.name, createdAt: new Date().toISOString() })
        localStorage.setItem('xyzapk-update-requests', JSON.stringify(saved))
      }
      setRequest({ name: '', referenceLink: '', message: '' })
      setToast('Update request sent to the owner. Thank you.')
    } catch (error) {
      setToast(error.message || 'Could not send the request. Try again.')
    } finally {
      setSending(false)
    }
  }

  function scrollToId(id) {
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }

  function goHome() {
    setView('discover')
    setSelectedId(null)
    setCategory('All')
    setQuery('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function goApps() {
    setView('discover')
    setSelectedId(null)
    setCategory('All')
    setQuery('')
    scrollToId('latest-apps')
  }

  function goGames() {
    setView('discover')
    setSelectedId(null)
    setCategory('Games')
    setQuery('')
    scrollToId('latest-apps')
  }

  function goBrowse() {
    setView('discover')
    setSelectedId(null)
    setCategory('All')
    scrollToId('browse')
  }

  return (
    <div className="app" data-theme={theme}>
      <header>
        <button className="logo" onClick={goHome}><span>X</span>{storeName}</button>
        <div className="search">
          <input
            value={query}
            onChange={e => { setQuery(e.target.value); setView('discover'); setSelectedId(null) }}
            placeholder="Search apps and games"
          />
        </div>
        <nav>
          <button className={view === 'discover' && category === 'All' && !selected ? 'active' : ''} onClick={goHome}>Home</button>
          <button onClick={goApps}>Apps</button>
          <button className={view === 'discover' && category === 'Games' && !selected ? 'active' : ''} onClick={goGames}>Games</button>
          <button onClick={goBrowse}>Browse</button>
          <button className={view === 'library' ? 'active' : ''} onClick={() => { setView('library'); setSelectedId(null) }}>
            My Library {updates.length > 0 && <b className="badge">{updates.length}</b>}
          </button>
          <button className="iconBtn" onClick={() => setShowBell(!showBell)} aria-label="Notifications">
            🔔{updates.length > 0 && <b className="badge">{updates.length}</b>}
          </button>
          <select className="themeSelect" value={themeMode} onChange={e => setThemeMode(e.target.value)} aria-label="Theme">
            <option value="system">System</option>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </nav>
        {showBell && (
          <div className="bellPanel">
            <h3>Notifications</h3>
            {updates.length === 0 ? (
              <p>No updates waiting. When an app in your library gets a newer version, it appears here.</p>
            ) : updates.map(a => (
              <button key={a.id} onClick={() => { setSelectedId(a.id); setShowBell(false) }}>
                <b>{a.name} update available</b>
                <span>Version {a.version} is ready. {a.whatsNew}</span>
              </button>
            ))}
          </div>
        )}
      </header>

      {toast && <div className="toast">{toast}</div>}
      {!supabase && <div className="wrapBanner">Local preview mode: connect Supabase in .env.local to show the owner-uploaded apps to everyone.</div>}
      {loading && <div className="wrapBanner">Loading apps...</div>}

      {selected ? (
        <main>
          <button className="ghost" onClick={() => setSelectedId(null)}>← Back</button>
          <section className="detailHero">
            <img src={selected.icon} alt="" />
            <div>
              <h1>{selected.name}</h1>
              <p className="muted">{selected.developer} · {selected.category}</p>
              <p>{selected.tagline}</p>
              <div className="stats">
                <span>{selected.downloads} downloads</span>
                {selected.appType === 'web' ? <span>Web app</span> : <span>{selected.sizeMB} MB</span>}
                <span>v{selected.version}</span>
                {selected.premium && <span className="premium">PREMIUM · ALL FEATURES</span>}
              </div>
              <button className="primary big" onClick={() => install(selected)}>{installLabel(selected)}</button>
              <p className="muted small">
                {selected.appType === 'web'
                  ? 'This app opens in Chrome. Tap the Chrome menu, then Install app or Add to Home screen.'
                  : 'After download, tap the APK file and confirm in Android Package Installer.'}
              </p>
            </div>
          </section>

          <section className="panel">
            <h2>About this app</h2>
            <p>{selected.about}</p>
            <ul>{selected.features.map(f => <li key={f}>{f}</li>)}</ul>
            <h3>What's new in v{selected.version}</h3>
            <p>{selected.whatsNew || 'Bug fixes and improvements.'}</p>
          </section>

          <section className="panel">
            <h2>Request an update</h2>
            <p className="muted">Tell the owner what update you want and paste your reference link. No sign in needed.</p>
            <form onSubmit={submitUpdateRequest} className="formGrid">
              <input placeholder="Your name (optional)" value={request.name} onChange={e => setRequest({ ...request, name: e.target.value })} />
              <input required placeholder="Paste reference link" value={request.referenceLink} onChange={e => setRequest({ ...request, referenceLink: e.target.value })} />
              <textarea required placeholder="What update do you want?" value={request.message} onChange={e => setRequest({ ...request, message: e.target.value })} />
              <button className="primary big" disabled={sending}>{sending ? 'Sending...' : 'Send request to owner'}</button>
            </form>
          </section>
        </main>
      ) : view === 'library' ? (
        <main>
          <h1>My Library</h1>
          <p className="muted">Apps you downloaded through {storeName} on this device, with the version you got.</p>
          {apps.filter(a => library[a.id]).length === 0 && <section className="panel">Nothing here yet. Install an app and it will appear here.</section>}
          <div className="grid">
            {apps.filter(a => library[a.id]).map(a => (
              <AppCard
                key={a.id}
                app={a}
                label={installLabel(a)}
                onOpen={() => setSelectedId(a.id)}
                onInstall={() => install(a)}
                extra={a.appType === 'web' ? 'Web app · v' + a.version : (a.versionCode > library[a.id] ? 'Update available: v' + a.version : 'Up to date: v' + a.version)}
              />
            ))}
          </div>
        </main>
      ) : (
        <main>
          {updates.length > 0 && (
            <section className="updateBanner">
              🔔 {updates.length} update{updates.length > 1 ? 's' : ''} available in your library: {updates.map(a => a.name + ' v' + a.version).join(', ')}
            </section>
          )}

          {!isFiltering && featuredApps.length > 0 && (
            <section className="featuredSection">
              <div className="sectionHead">
                <div>
                  <h2>Indispensable on your phone</h2>
                  <p>Premium picks from {storeName}, ready to install.</p>
                </div>
                <button className="moreBtn" onClick={goBrowse}>More</button>
              </div>
              <div className="featuredRow">
                {featuredApps.map(a => (
                  <button key={a.id} className="featuredCard" onClick={() => setSelectedId(a.id)}>
                    <img src={a.icon} alt="" />
                    {a.premium && <span className="premium">PREMIUM</span>}
                    <b>{a.name}</b>
                    <span>{a.category} · {a.tagline}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {!isFiltering && featuredApps.length === 0 && !loading && (
            <section className="hero">
              <img src="/icons/hero.webp" alt="" />
              <div>
                <p className="premium">PREMIUM · ALL FEATURES UNLOCKED</p>
                <h1>Apps worth installing.</h1>
                <p>Search, install APKs through Package Installer, or install web apps directly from Chrome.</p>
              </div>
            </section>
          )}

          <div className="toolbar" id="browse">
            <div className="chips">
              {categories.map(c => (
                <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>
              ))}
            </div>
            <select value={sort} onChange={e => setSort(e.target.value)}>
              <option value="featured">Featured</option>
              <option value="name">Name A-Z</option>
              <option value="size">Smallest size</option>
            </select>
          </div>

          <section className="appGridSection" id="latest-apps">
            <div className="sectionHead">
              <div>
                <h2>
                  {query
                    ? 'Results for "' + query + '"'
                    : category === 'Games'
                      ? 'Latest Games'
                      : category !== 'All'
                        ? category + ' apps'
                        : 'Latest Apps'}
                </h2>
                <p>
                  {category === 'Games'
                    ? 'Games available on ' + storeName + '.'
                    : 'Newest premium apps and Chrome web apps.'}
                </p>
              </div>
              {category !== 'All' && <button className="moreBtn" onClick={goHome}>View all</button>}
            </div>

            {!loading && visibleApps.length === 0 && (
              <section className="panel">
                {category === 'Games'
                  ? 'No games here yet. The owner will upload games soon.'
                  : 'No apps here yet. The owner will upload apps soon.'}
              </section>
            )}

            <div className="grid">
              {visibleApps.map((a, i) => (
                <AppCard
                  key={a.id}
                  app={a}
                  rank={i + 1}
                  label={installLabel(a)}
                  onOpen={() => setSelectedId(a.id)}
                  onInstall={() => install(a)}
                />
              ))}
            </div>
          </section>

          {!isFiltering && gameApps.length > 0 && (
            <section className="appGridSection">
              <div className="sectionHead">
                <div>
                  <h2>Latest Games</h2>
                  <p>Play premium games from {storeName}.</p>
                </div>
                <button className="moreBtn" onClick={goGames}>More</button>
              </div>
              <div className="grid">
                {gameApps.map(a => (
                  <AppCard
                    key={a.id}
                    app={a}
                    label={installLabel(a)}
                    onOpen={() => setSelectedId(a.id)}
                    onInstall={() => install(a)}
                  />
                ))}
              </div>
            </section>
          )}
        </main>
      )}

      <footer>{storeName} · Premium apps, APK and Chrome web app installs, update requests with reference links.</footer>
    </div>
  )
}

function AppCard({ app, rank, label, onOpen, onInstall, extra }) {
  return (
    <article className="card">
      {rank && <span className="rank">{rank}</span>}
      <button className="cardMain" onClick={onOpen}>
        <img src={app.icon} alt="" />
        <span>
          <b>{app.name}</b>
          <small>{app.developer}</small>
          <small>{app.category} · v{app.version}</small>
          <small className="ratingLine">{app.premium ? '★ Premium' : '★ xyzapk pick'}</small>
          <small>{app.appType === 'web' ? 'Web app' : app.sizeMB + ' MB'} · {app.downloads} downloads</small>
          {extra && <small>{extra}</small>}
        </span>
      </button>
      <button className="primary" onClick={onInstall}>{label}</button>
    </article>
  )
}