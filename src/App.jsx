import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient.js'

const telegramUrl = 'https://t.me/Lazarusorangi'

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
    whatsNew: row.whats_new, premium: row.premium, appType: row.app_type || 'apk',
    dataShared: row.data_shared || '',
    dataCollected: row.data_collected || '',
    dataEncrypted: row.data_encrypted,
    dataDeletion: row.data_deletion || ''
  }
}

function mapNews(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category || 'News',
    excerpt: row.excerpt,
    body: row.body,
    imageUrl: row.image_url || '',
    views: Number(row.views || 0),
    publishedAt: row.published_at
  }
}

function mapComment(row) {
  return {
    id: row.id,
    appId: row.app_id,
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at
  }
}

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function readMinutes(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

function isIconImage(url) {
  if (!url) return false
  return url.includes('app-icons') || (url.includes('/icons/') && !url.includes('hero'))
}

function isBundleFile(app) {
  const url = String(app?.downloadUrl || '').toLowerCase()
  return url.includes('.xapk') || url.includes('.apks')
}

function getDeviceKey() {
  try {
    let key = localStorage.getItem('xyzapk-device-key')
    if (!key) {
      key = window.crypto?.randomUUID ? window.crypto.randomUUID() : 'device-' + Date.now() + '-' + Math.random().toString(16).slice(2)
      localStorage.setItem('xyzapk-device-key', key)
    }
    return key
  } catch {
    return 'device-' + Date.now() + '-' + Math.random().toString(16).slice(2)
  }
}

function getFaqItems(app, storeName) {
  if (app.appType === 'web') {
    return [
      {
        q: 'How do I install ' + app.name + ' from Chrome?',
        a: 'Tap Install from Chrome on this page. The install guide will open first. Tap Continue and ' + app.name + ' will open in Chrome.\n\nTap the Chrome menu, the three dots at the top right. Choose Install app if you see it. If you do not see Install app, choose Add to Home screen. Confirm, then open the new icon from your home screen or app drawer.'
      },
      {
        q: 'What if I do not see Install app in the Chrome menu?',
        a: 'Use Add to Home screen instead. It still creates an icon that opens the web app.\n\nIf neither option appears, refresh the app page in Chrome, make sure you are not in Incognito mode, and check that Chrome is updated. Some web apps only show Install app after the page has fully loaded.'
      },
      {
        q: 'The open or install link is broken. What should I do?',
        a: 'Check your internet connection and try again. If the page still does not open, tap Request help on this page or use Report in the footer.\n\nInclude the app name, version v' + app.version + ', your phone model, and what error you saw. That helps the owner fix the correct link faster.'
      },
      {
        q: 'Why is ' + app.name + ' not opening or working properly?',
        a: 'First check your internet connection, then close the web app and open it again from the home screen icon.\n\nIf it still fails, open it from ' + storeName + ' again to confirm you have the latest link. Clearing Chrome site data can fix loading problems, but it may remove local settings or saved data inside the web app, so use it only if you understand that risk.'
      },
      {
        q: 'How do I update ' + app.name + ' without losing data?',
        a: 'Web apps usually load the newest version when you open them with internet. Do not clear site data unless you are trying to fix a problem.\n\nCome back to ' + storeName + ' and check My Library and the bell. If a newer version is listed, open the app from the latest ' + storeName + ' page.'
      },
      {
        q: 'Do I need a ' + storeName + ' account?',
        a: 'No. ' + storeName + ' does not require sign in to search, install, rate, comment, request an update, or contact the owner.\n\nThe app itself may have its own account system. That is separate from ' + storeName + '.'
      }
    ]
  }

  return [
    {
      q: 'What is an APK? How do I install ' + app.name + '?',
      a: 'An APK is the 【entity-Android¦canonical_name=Android】 installation file for an app. Tap Install on this page and the install guide will open first.\n\nTap Continue to download, wait for the download to finish, then tap the downloaded APK file. 【entity-Android¦canonical_name=Android】 Package Installer will ask you to confirm Install or Update. Review the app name and version, then confirm only if they match this listing.'
    },
    {
      q: 'What is XAPK or APKS? Can Package Installer open it?',
      a: 'XAPK and APKS are bundle formats. They can contain the main APK plus split APK files or extra OBB data.\n\nAndroid Package Installer alone usually cannot install a bundle correctly. Do not rename a .xapk or .apks file to .apk. If this listing downloads a bundle, follow the install guide on this page. If the guide and the file do not match, stop and report it so the owner can fix the listing.'
    },
    {
      q: 'What is APK Installer or Package Installer?',
      a: 'Package Installer is the built in 【entity-Android¦canonical_name=Android】 screen that confirms app installation and updates. It shows the app name and asks for your permission before installing.\n\nAn APK installer app is a separate tool that can help install APK or bundle files. Only use one from a source you trust, and read every warning before continuing.'
    },
    {
      q: 'The download link is broken. What should I do?',
      a: 'Check your internet connection and free storage, then try the download again. If it still fails, tap Request help on this page or use Report in the footer.\n\nInclude the app name, version v' + app.version + ', file size ' + app.sizeMB + ' MB, your phone model, and the exact error message.'
    },
    {
      q: 'How do I fix the App not installed error?',
      a: 'Common causes are a corrupted download, not enough storage, an 【entity-Android¦canonical_name=Android】 version or phone architecture that the app does not support, trying to install an older version over a newer version, or an existing app signed with a different signature.\n\nFree up storage and download the file again first. Check that your Android version is supported. If the error is a signature conflict, uninstalling the old app may allow installation, but it can delete app data, so back up important data first and only do it if you understand the risk.'
    },
    {
      q: 'Why are premium features not working properly?',
      a: 'Confirm you installed version v' + app.version + ' from this page, restart the app, and check your internet connection if the feature needs online access.\n\nClearing cache can help with loading problems. Clearing app storage is stronger and may remove settings or local data. If the app itself requires an account or subscription check, complete that inside the app. If premium still fails, report it with a screenshot link and your phone model.'
    },
    {
      q: 'How do I update ' + app.name + ' without losing data?',
      a: 'Install the update over the existing app. Do not uninstall first unless the owner or developer specifically tells you to.\n\nThe update must use the same package name and signature as the installed app. Back up important data inside the app before updating when possible. After updating, open the app and confirm your data is still there.'
    },
    {
      q: 'Do I need a ' + storeName + ' account?',
      a: 'No. ' + storeName + ' does not require sign in to search, install, rate, comment, request an update, or contact the owner.\n\nThe app itself may have its own account system. That is separate from ' + storeName + '.'
    }
  ]
}

function getInstallSteps(app) {
  if (app.appType === 'web') {
    return [
      { title: 'Continue to the app', text: 'Tap Continue below. ' + app.name + ' will open in Chrome in a new tab.' },
      { title: 'Open the Chrome menu', text: 'Tap the three dots at the top right of Chrome.' },
      { title: 'Install or add to home screen', text: 'Choose Install app if you see it. If not, choose Add to Home screen.' },
      { title: 'Confirm', text: 'Check the name and icon, then tap Install or Add.' },
      { title: 'Open from your phone', text: 'Find the new icon on your home screen or in your app drawer and open it.' },
      { title: 'Check updates later', text: 'Come back to xyzapk My Library and the bell to see if a newer version is waiting.' }
    ]
  }

  if (isBundleFile(app)) {
    return [
      { title: 'Continue to download', text: 'Tap Continue below and wait for the bundle file to finish downloading.' },
      { title: 'Do not rename the file', text: 'This is an XAPK or APKS bundle, not a normal APK. Renaming it will break installation.' },
      { title: 'Use a trusted bundle installer', text: 'Open the downloaded bundle with a trusted XAPK or APKS installer so the main APK, split files, and OBB data install together.' },
      { title: 'Review warnings', text: 'Read Android and Play Protect warnings carefully. Continue only if the app name, version, and source match this listing.' },
      { title: 'Open and set up', text: 'Open ' + app.name + ' and grant only the permissions it truly needs.' },
      { title: 'Check updates later', text: 'Come back to xyzapk My Library and the bell before updating, and install updates over the existing app to protect your data.' }
    ]
  }

  return [
    { title: 'Continue to download', text: 'Tap Continue below. The APK is ' + app.sizeMB + ' MB, so wait until the download fully finishes.' },
    { title: 'Tap the downloaded APK', text: 'Tap the download notification. If you miss it, open Downloads and tap the ' + app.name + ' APK file.' },
    { title: 'Allow install if Android asks', text: 'If Android asks to allow installs from your browser or file manager, allow it only if you trust this download. You can turn it off again after installing.' },
    { title: 'Confirm in Package Installer', text: 'Check the app name and version v' + app.version + ', then tap Install or Update.' },
    { title: 'Read safety warnings', text: 'If Play Protect or Android shows a warning, read it carefully. Stop and report it if anything does not match this listing.' },
    { title: 'Open and set up', text: 'Open ' + app.name + ' and grant only the permissions it truly needs.' },
    { title: 'Check updates later', text: 'Come back to xyzapk My Library and the bell. Install updates over the existing app to protect your data.' }
  ]
}

export default function App() {
  const [storeName, setStoreName] = useState('xyzapk')
  const [apps, setApps] = useState(supabase ? [] : seedApps)
  const [newsPosts, setNewsPosts] = useState([])
  const [liveNews, setLiveNews] = useState([])
  const [liveLoading, setLiveLoading] = useState(true)
  const [liveError, setLiveError] = useState(false)
  const [library, setLibrary] = useState(() => {
    try { return JSON.parse(localStorage.getItem('xyzapk-library')) || {} } catch { return {} }
  })
  const [view, setView] = useState('discover')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('featured')
  const [selectedId, setSelectedId] = useState(null)
  const [selectedArticle, setSelectedArticle] = useState(null)
  const [installAppId, setInstallAppId] = useState(null)
  const [installReturnView, setInstallReturnView] = useState('discover')
  const [installStarted, setInstallStarted] = useState(false)
  const [openFaq, setOpenFaq] = useState(0)
  const [comments, setComments] = useState([])
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsError, setCommentsError] = useState('')
  const [commentForm, setCommentForm] = useState(() => {
    try { return { name: localStorage.getItem('xyzapk-comment-name') || '', body: '' } } catch { return { name: '', body: '' } }
  })
  const [sendingComment, setSendingComment] = useState(false)
  const [ratingSummary, setRatingSummary] = useState({ average: 0, count: 0 })
  const [ratingLoading, setRatingLoading] = useState(false)
  const [submittingRating, setSubmittingRating] = useState(false)
  const [myRatings, setMyRatings] = useState(() => {
    try { return JSON.parse(localStorage.getItem('xyzapk-my-ratings')) || {} } catch { return {} }
  })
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
  const [sendingForm, setSendingForm] = useState('')
  const [contactForm, setContactForm] = useState({ name: '', contact: '', subject: '', message: '' })
  const [advertiserForm, setAdvertiserForm] = useState({ name: '', company: '', contact: '', budgetRange: '', advertiseLink: '', message: '' })
  const [reportForm, setReportForm] = useState({ appOrPage: '', reason: '', details: '', referenceLink: '', contact: '' })

  useEffect(() => { localStorage.setItem('xyzapk-library', JSON.stringify(library)) }, [library])
  useEffect(() => { try { localStorage.setItem('xyzapk-my-ratings', JSON.stringify(myRatings)) } catch {} }, [myRatings])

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
      const [appsRes, settingsRes, newsRes] = await Promise.all([
        supabase.from('apps').select('*').order('created_at', { ascending: false }),
        supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('news_posts').select('*').eq('published', true).order('published_at', { ascending: false })
      ])
      const failed = [appsRes, settingsRes].find(r => r.error)
      if (failed) { setToast('Supabase error: ' + failed.error.message); setLoading(false); return }
      setApps(appsRes.data.map(mapApp))
      setStoreName(settingsRes.data?.store_name || 'xyzapk')
      if (!newsRes.error) setNewsPosts(newsRes.data.map(mapNews))
      setLoading(false)
    }
    loadStore()
    const channel = supabase.channel('xyzapk-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'apps' }, loadStore)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, loadStore)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'news_posts' }, loadStore)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadLiveNews() {
      try {
        const response = await fetch('https://dev.to/api/articles?top=3&per_page=9')
        if (!response.ok) throw new Error('Live news failed')
        const data = await response.json()
        const mapped = data
          .filter(item => item.title && item.url)
          .map(item => ({
            id: item.id,
            title: item.title,
            description: item.description || '',
            url: item.url,
            image: item.cover_image || item.social_image || '',
            publishedAt: item.published_at,
            readMinutes: item.reading_time_minutes || 1,
            reactions: item.positive_reactions_count || 0,
            category: (item.tag_list && item.tag_list[0]) || 'Tech',
            author: item.user?.name || 'DEV Community'
          }))
          .slice(0, 6)
        if (!cancelled) {
          setLiveNews(mapped)
          setLiveError(false)
        }
      } catch {
        if (!cancelled) setLiveError(true)
      } finally {
        if (!cancelled) setLiveLoading(false)
      }
    }
    loadLiveNews()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    setOpenFaq(0)
    setComments([])
    setCommentsError('')
    setRatingSummary({ average: 0, count: 0 })
    if (!selectedId || !supabase) return

    let cancelled = false
    async function loadAppSocial() {
      setCommentsLoading(true)
      setRatingLoading(true)
      const [commentsRes, ratingRes] = await Promise.all([
        supabase
          .from('app_comments')
          .select('id, app_id, author_name, body, created_at')
          .eq('app_id', String(selectedId))
          .order('created_at', { ascending: false })
          .limit(100),
        supabase.rpc('get_app_rating', { target_app_id: String(selectedId) })
      ])
      if (cancelled) return
      if (commentsRes.error) {
        setCommentsError(commentsRes.error.message)
      } else {
        setComments(commentsRes.data.map(mapComment))
      }
      if (!ratingRes.error && ratingRes.data && ratingRes.data[0]) {
        setRatingSummary({
          average: Number(ratingRes.data[0].average_rating || 0),
          count: Number(ratingRes.data[0].rating_count || 0)
        })
      }
      setCommentsLoading(false)
      setRatingLoading(false)
    }
    loadAppSocial()
    return () => { cancelled = true }
  }, [selectedId])

  useEffect(() => {
    if (!selectedId || !supabase) return
    const channel = supabase
      .channel('xyzapk-comments-' + String(selectedId))
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'app_comments', filter: 'app_id=eq.' + String(selectedId) },
        payload => {
          if (String(payload.new.app_id) !== String(selectedId)) return
          const nextComment = mapComment(payload.new)
          setComments(current => current.some(item => item.id === nextComment.id) ? current : [nextComment, ...current])
        }
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [selectedId])

  const categories = ['All', ...new Set(apps.map(a => a.category))]
  const selected = apps.find(a => a.id === selectedId)
  const installApp = apps.find(a => a.id === installAppId)
  const updates = apps.filter(a => library[a.id] && a.versionCode > library[a.id])
  const featuredApps = apps.slice(0, 6)
  const gameApps = apps.filter(a => a.category === 'Games')
  const latestNews = newsPosts.slice(0, 3)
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

  function openInstallGuide(app) {
    setInstallReturnView(view === 'install' ? 'discover' : view)
    setInstallAppId(app.id)
    setSelectedId(app.id)
    setSelectedArticle(null)
    setInstallStarted(false)
    setView('install')
    setShowBell(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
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

  async function submitSiteForm(e, table, payload, resetForm, successMessage) {
    e.preventDefault()
    const missing = Object.values(payload).some(value => typeof value === 'string' && value.trim() === '')
    if (missing) { setToast('Please fill in all required fields.'); return }
    if (!supabase) { setToast('Connect Supabase first, or use the Telegram button to contact the owner.'); return }
    setSendingForm(table)
    try {
      const { error } = await supabase.from(table).insert(payload)
      if (error) throw error
      resetForm()
      setToast(successMessage)
    } catch (error) {
      setToast(error.message || 'Could not send. Check your connection and try again.')
    } finally {
      setSendingForm('')
    }
  }

  function submitContact(e) {
    submitSiteForm(
      e,
      'contact_messages',
      {
        name: contactForm.name.trim(),
        contact: contactForm.contact.trim(),
        subject: contactForm.subject.trim(),
        message: contactForm.message.trim()
      },
      () => setContactForm({ name: '', contact: '', subject: '', message: '' }),
      'Message sent to the owner. For a faster reply, also tap Open Telegram.'
    )
  }

  function submitAdvertiser(e) {
    submitSiteForm(
      e,
      'advertiser_requests',
      {
        name: advertiserForm.name.trim(),
        company: advertiserForm.company.trim(),
        contact: advertiserForm.contact.trim(),
        budget_range: advertiserForm.budgetRange.trim(),
        advertise_link: advertiserForm.advertiseLink.trim(),
        message: advertiserForm.message.trim()
      },
      () => setAdvertiserForm({ name: '', company: '', contact: '', budgetRange: '', advertiseLink: '', message: '' }),
      'Advertiser request sent. The owner will reply using the contact you gave.'
    )
  }

  function submitReport(e) {
    submitSiteForm(
      e,
      'report_requests',
      {
        app_or_page: reportForm.appOrPage.trim(),
        reason: reportForm.reason.trim(),
        details: reportForm.details.trim(),
        reference_link: reportForm.referenceLink.trim() || null,
        contact: reportForm.contact.trim() || null
      },
      () => setReportForm({ appOrPage: '', reason: '', details: '', referenceLink: '', contact: '' }),
      'Report sent to the owner for review. Thank you.'
    )
  }

  async function submitRating(chosenRating) {
    if (!selected) return
    if (!supabase) { setToast('Connect Supabase first so ratings can be saved for everyone.'); return }
    setSubmittingRating(true)
    try {
      const { data, error } = await supabase.rpc('submit_app_rating', {
        target_app_id: String(selected.id),
        chosen_rating: chosenRating,
        device_key: getDeviceKey()
      })
      if (error) throw error
      if (data && data[0]) {
        setRatingSummary({
          average: Number(data[0].average_rating || 0),
          count: Number(data[0].rating_count || 0)
        })
      }
      setMyRatings(current => ({ ...current, [selected.id]: chosenRating }))
      setToast('Thanks. You rated ' + selected.name + ' ' + chosenRating + ' star' + (chosenRating > 1 ? 's' : '') + '.')
    } catch (error) {
      setToast(error.message || 'Could not save your rating. Try again.')
    } finally {
      setSubmittingRating(false)
    }
  }

  async function submitComment(e) {
    e.preventDefault()
    if (!selected) return
    const authorName = commentForm.name.trim()
    const body = commentForm.body.trim()
    if (authorName.length < 2 || body.length < 2) {
      setToast('Please add your name and a comment.')
      return
    }
    if (!supabase) { setToast('Connect Supabase first so comments can be saved for everyone.'); return }
    setSendingComment(true)
    try {
      const { data, error } = await supabase
        .from('app_comments')
        .insert({ app_id: String(selected.id), author_name: authorName, body })
        .select('id, app_id, author_name, body, created_at')
        .single()
      if (error) throw error
      const nextComment = mapComment(data)
      setComments(current => current.some(item => item.id === nextComment.id) ? current : [nextComment, ...current])
      try { localStorage.setItem('xyzapk-comment-name', authorName) } catch {}
      setCommentForm({ name: authorName, body: '' })
      setToast('Comment posted.')
    } catch (error) {
      setToast(error.message || 'Could not post your comment. Try again.')
    } finally {
      setSendingComment(false)
    }
  }

  function scrollToId(id) {
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }

  function goPage(nextView) {
    setView(nextView)
    setSelectedId(null)
    setSelectedArticle(null)
    setInstallAppId(null)
    setShowBell(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function goHome() {
    setView('discover')
    setSelectedId(null)
    setSelectedArticle(null)
    setInstallAppId(null)
    setCategory('All')
    setQuery('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function goApps() {
    setView('discover')
    setSelectedId(null)
    setSelectedArticle(null)
    setInstallAppId(null)
    setCategory('All')
    setQuery('')
    scrollToId('latest-apps')
  }

  function goGames() {
    setView('discover')
    setSelectedId(null)
    setSelectedArticle(null)
    setInstallAppId(null)
    setCategory('Games')
    setQuery('')
    scrollToId('latest-apps')
  }

  function goBrowse() {
    setView('discover')
    setSelectedId(null)
    setSelectedArticle(null)
    setInstallAppId(null)
    setCategory('All')
    scrollToId('browse')
  }

  function openArticle(post) {
    const nextPost = { ...post, views: (post.views || 0) + 1 }
    setSelectedArticle(nextPost)
    setSelectedId(null)
    setInstallAppId(null)
    setView('news')
    setNewsPosts(current => current.map(item => item.id === post.id ? nextPost : item))
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (supabase) {
      supabase.rpc('increment_news_views', { post_id: post.id }).then(() => {})
    }
  }

  function requestHelpForApp(app) {
    setContactForm(current => ({
      ...current,
      subject: 'Help with ' + app.name,
      message: 'Hello, I need help with ' + app.name + ' v' + app.version + '. '
    }))
    goPage('contact')
  }

  function requestDataDeletion(app) {
    setContactForm(current => ({
      ...current,
      subject: 'Data deletion request for ' + app.name,
      message: 'Hello, I want to request deletion of my data for ' + app.name + '. '
    }))
    goPage('contact')
  }

  function reportAppProblem(app, reason, details) {
    setReportForm(current => ({
      ...current,
      appOrPage: app.name + ' v' + app.version,
      reason,
      details
    }))
    goPage('report')
  }

  function reportComment(comment) {
    if (!selected) return
    setReportForm(current => ({
      ...current,
      appOrPage: selected.name + ' comment #' + comment.id,
      reason: 'Other',
      details: 'Please review this comment by ' + comment.authorName + ': "' + comment.body + '"'
    }))
    goPage('report')
  }

  function renderStars(value) {
    return (
      <span className="starsDisplay" aria-label={value + ' out of 5 stars'}>
        {[1, 2, 3, 4, 5].map(star => (
          <span key={star} className={star <= Math.round(value) ? 'starFilled' : 'starEmpty'}>★</span>
        ))}
      </span>
    )
  }

  function renderOwnerNewsCard(post) {
    return (
      <button key={post.id} className="newsCard" onClick={() => openArticle(post)}>
        <span className={'newsImageWrap' + (isIconImage(post.imageUrl) ? ' newsIconImage' : '')}>
          {post.imageUrl ? <img src={post.imageUrl} alt="" /> : <span className="newsImageFallback">X</span>}
          <span className="newsPill">{post.category}</span>
        </span>
        <span className="newsCardContent">
          <small className="newsDate">{formatDate(post.publishedAt)}</small>
          <b>{post.title}</b>
          <span className="newsExcerpt">{post.excerpt}</span>
          <small className="newsMeta">{readMinutes(post.body)} min read · {post.views} views</small>
        </span>
      </button>
    )
  }

  function renderLiveNewsCard(item) {
    return (
      <a key={item.id} className="newsCard" href={item.url} target="_blank" rel="noopener noreferrer">
        <span className="newsImageWrap">
          {item.image ? <img src={item.image} alt="" /> : <span className="newsImageFallback">Live</span>}
          <span className="newsPill">Live · {item.category}</span>
        </span>
        <span className="newsCardContent">
          <small className="newsDate">{formatDate(item.publishedAt)} · {item.author}</small>
          <b>{item.title}</b>
          <span className="newsExcerpt">{item.description}</span>
          <small className="newsMeta">{item.readMinutes} min read · {item.reactions} reactions · Open original</small>
        </span>
      </a>
    )
  }

  return (
    <div className="app" data-theme={theme}>
      <header>
        <button className="logo" onClick={goHome}><span>X</span>{storeName}</button>
        <div className="search">
          <input
            value={query}
            onChange={e => { setQuery(e.target.value); setView('discover'); setSelectedId(null); setSelectedArticle(null); setInstallAppId(null) }}
            placeholder="Search apps and games"
          />
        </div>
        <nav>
          <button className={view === 'discover' && category === 'All' && !selected && !selectedArticle ? 'active' : ''} onClick={goHome}>Home</button>
          <button onClick={goApps}>Apps</button>
          <button className={view === 'discover' && category === 'Games' && !selected && !selectedArticle ? 'active' : ''} onClick={goGames}>Games</button>
          <button className={view === 'news' || selectedArticle ? 'active' : ''} onClick={() => goPage('news')}>News</button>
          <button onClick={goBrowse}>Browse</button>
          <button className={view === 'library' ? 'active' : ''} onClick={() => goPage('library')}>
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
              <button key={a.id} onClick={() => { setSelectedId(a.id); setSelectedArticle(null); setInstallAppId(null); setShowBell(false) }}>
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

      {view === 'install' && installApp ? (
        <main>
          <button className="ghost" onClick={() => { setView(installReturnView); setSelectedId(installApp.id); setInstallAppId(null) }}>← Back to app</button>
          <section className="installGuideHero">
            <img src={installApp.icon} alt="" />
            <div>
              <p className="premium">{installApp.appType === 'web' ? 'WEB APP INSTALL GUIDE' : isBundleFile(installApp) ? 'BUNDLE INSTALL GUIDE' : 'APK INSTALL GUIDE'}</p>
              <h1>Install {installApp.name}</h1>
              <p className="muted">{installApp.developer} · {installApp.category} · v{installApp.version}</p>
              <div className="stats">
                <span>{installApp.downloads} downloads</span>
                {installApp.appType === 'web' ? <span>Web app</span> : <span>{installApp.sizeMB} MB</span>}
                {installApp.premium && <span className="premium">PREMIUM · ALL FEATURES</span>}
              </div>
              <p>{installApp.tagline}</p>
            </div>
          </section>

          <section className="panel">
            <h2>Follow this path</h2>
            <p className="muted">Keep this page open while you install. The Continue button opens the real download or web app in a new tab.</p>
            <ol className="installSteps">
              {getInstallSteps(installApp).map((step, index) => (
                <li key={step.title}>
                  <span className="stepNumber">{index + 1}</span>
                  <div>
                    <b>{step.title}</b>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            {!installApp.downloadUrl && (
              <p className="formNote">The owner has not added an install link for {installApp.name} yet. Use Request help or Report so the owner can fix it.</p>
            )}

            <div className="buttonRow">
              <button
                className="primary big"
                disabled={!installApp.downloadUrl}
                onClick={() => { install(installApp); setInstallStarted(true) }}
              >
                {installApp.appType === 'web'
                  ? installStarted ? 'Open app again' : 'Continue to open app'
                  : installStarted ? 'Download again' : 'Continue to download'}
              </button>
              <button className="ghost" onClick={() => requestHelpForApp(installApp)}>Request help</button>
              <button
                className="ghost"
                onClick={() => reportAppProblem(installApp, 'Broken download or install link', 'The install link for ' + installApp.name + ' v' + installApp.version + ' is not working. ')}
              >
                Report broken link
              </button>
            </div>
            {installStarted && <p className="formNote">Started. If the new tab did not open, check your browser popup blocker, then tap the Continue button again.</p>}
          </section>

          <section className="panel">
            <h2>Before you confirm</h2>
            <p className="muted">Check that the app name, version, and file size match this listing. Grant only permissions the app truly needs. If a warning or screen does not match these steps, stop and report it.</p>
          </section>
        </main>
      ) : selected ? (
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
                <span>{ratingSummary.count > 0 ? '★ ' + ratingSummary.average.toFixed(1) + ' (' + ratingSummary.count + ' rating' + (ratingSummary.count > 1 ? 's' : '') + ')' : '★ No ratings yet'}</span>
                {selected.premium && <span className="premium">PREMIUM · ALL FEATURES</span>}
              </div>
              <button className="primary big" onClick={() => openInstallGuide(selected)}>{installLabel(selected)}</button>
              <p className="muted small">
                {selected.appType === 'web'
                  ? 'Tap to see the install steps first, then continue to Chrome.'
                  : 'Tap to see the APK install steps first, then continue to download.'}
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
            <div className="sectionHead">
              <div>
                <h2>❓ Help & FAQ</h2>
                <p>Correct answers for this {selected.appType === 'web' ? 'web app' : 'APK app'}.</p>
              </div>
              <button className="moreBtn" onClick={() => requestHelpForApp(selected)}>Request help</button>
            </div>
            <div className="faqList">
              {getFaqItems(selected, storeName).map((item, index) => (
                <div key={item.q} className={'faqItem' + (openFaq === index ? ' open' : '')}>
                  <button className="faqQuestion" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? -1 : index)}>
                    <span>{item.q}</span>
                    <span className="faqChevron">⌄</span>
                  </button>
                  {openFaq === index && (
                    <div className="faqAnswer">
                      {item.a.split('\n\n').map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <h2>Data safety</h2>
            <p className="muted">Safety starts with understanding how developers collect and share your data.</p>
            <div className="dataSafetyList">
              <div className="dataSafetyRow">
                <span className="dataSafetyIcon">↗</span>
                <p>{selected.dataShared || 'Data sharing not declared yet. Ask the owner or check the developer privacy policy before installing.'}</p>
              </div>
              <div className="dataSafetyRow">
                <span className="dataSafetyIcon">▣</span>
                <p>{selected.dataCollected || 'Data collection not declared yet. Ask the owner or check the developer privacy policy before installing.'}</p>
              </div>
              <div className="dataSafetyRow">
                <span className="dataSafetyIcon">🔒</span>
                <p>
                  {selected.dataEncrypted === true
                    ? 'Data is encrypted in transit'
                    : selected.dataEncrypted === false
                      ? 'Data is not encrypted in transit'
                      : 'Encryption in transit not declared yet'}
                </p>
              </div>
              <div className="dataSafetyRow">
                <span className="dataSafetyIcon">🗑</span>
                <div>
                  <p>{selected.dataDeletion || 'You can request that data be deleted by contacting the owner or developer.'}</p>
                  <button className="ghost" onClick={() => requestDataDeletion(selected)}>Request data deletion</button>
                </div>
              </div>
            </div>
          </section>

          <section className="panel">
            <h2>Rating</h2>
            {ratingLoading ? (
              <p className="muted">Loading rating...</p>
            ) : ratingSummary.count > 0 ? (
              <div className="ratingSummary">
                <b>{ratingSummary.average.toFixed(1)}</b>
                <div>
                  {renderStars(ratingSummary.average)}
                  <p className="muted">{ratingSummary.count} rating{ratingSummary.count > 1 ? 's' : ''} from {storeName} users</p>
                </div>
              </div>
            ) : (
              <p className="muted">No ratings yet. Be the first to rate {selected.name}.</p>
            )}
            <p className="muted">{myRatings[selected.id] ? 'Your rating: ' + myRatings[selected.id] + ' star' + (myRatings[selected.id] > 1 ? 's' : '') + '. Tap another star to change it.' : 'Tap a star to rate this app.'}</p>
            <div className="starButtons">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  className={'starBtn' + (star <= (myRatings[selected.id] || 0) ? ' active' : '')}
                  disabled={submittingRating}
                  onClick={() => submitRating(star)}
                  aria-label={'Rate ' + star + ' stars'}
                >
                  ★
                </button>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="sectionHead">
              <div>
                <h2>Comments</h2>
                <p>{comments.length} shown. Old comments are stored and new comments appear in real time.</p>
              </div>
            </div>

            <form onSubmit={submitComment} className="formGrid commentForm">
              <label>Your name<input required minLength="2" maxLength="40" placeholder="Your name" value={commentForm.name} onChange={e => setCommentForm({ ...commentForm, name: e.target.value })} /></label>
              <label>Your comment<textarea required minLength="2" maxLength="500" placeholder={'What do you think about ' + selected.name + '?'} value={commentForm.body} onChange={e => setCommentForm({ ...commentForm, body: e.target.value })} /></label>
              <div className="commentFormFoot">
                <small className="formNote">{commentForm.body.length}/500 characters. Be helpful and respectful.</small>
                <button className="primary big" disabled={sendingComment}>{sendingComment ? 'Posting...' : 'Post comment'}</button>
              </div>
            </form>

            {commentsLoading && <p className="muted">Loading comments...</p>}
            {commentsError && (
              <div className="commentEmpty">
                <p>Comments could not load: {commentsError}</p>
                <button className="ghost" onClick={() => window.location.reload()}>Refresh page</button>
              </div>
            )}
            {!commentsLoading && !commentsError && comments.length === 0 && (
              <p className="muted">No comments yet. Start the conversation for {selected.name}.</p>
            )}
            <div className="commentList">
              {comments.map(comment => (
                <article key={comment.id} className="commentItem">
                  <span className="commentAvatar">{comment.authorName.trim().charAt(0).toUpperCase() || 'U'}</span>
                  <div className="commentBody">
                    <div className="commentHead">
                      <b>{comment.authorName}</b>
                      <small>{formatDateTime(comment.createdAt)}</small>
                    </div>
                    <p>{comment.body}</p>
                    <button className="commentReportBtn" onClick={() => reportComment(comment)}>Report comment</button>
                  </div>
                </article>
              ))}
            </div>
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
      ) : selectedArticle ? (
        <main>
          <button className="ghost" onClick={() => { setSelectedArticle(null); setView('news') }}>← Back to News</button>
          <article className="articlePage">
            <div className={'articleImageWrap' + (isIconImage(selectedArticle.imageUrl) ? ' newsIconImage' : '')}>
              {selectedArticle.imageUrl ? <img src={selectedArticle.imageUrl} alt="" /> : <span className="newsImageFallback">X</span>}
              <span className="newsPill">{selectedArticle.category}</span>
            </div>
            <p className="newsDate">{formatDate(selectedArticle.publishedAt)} · {readMinutes(selectedArticle.body)} min read · {selectedArticle.views} views</p>
            <h1>{selectedArticle.title}</h1>
            <p className="articleLead">{selectedArticle.excerpt}</p>
            <div className="articleBody">
              {selectedArticle.body.split('\n\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
            <section className="panel">
              <h2>Next step</h2>
              <p className="muted">Browse the latest premium apps, or contact the owner if you need help.</p>
              <div className="buttonRow">
                <button className="primary big" onClick={goApps}>Browse apps</button>
                <button className="ghost" onClick={() => goPage('contact')}>Contact owner</button>
              </div>
            </section>
          </article>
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
                onInstall={() => openInstallGuide(a)}
                extra={a.appType === 'web' ? 'Web app · v' + a.version : (a.versionCode > library[a.id] ? 'Update available: v' + a.version : 'Up to date: v' + a.version)}
              />
            ))}
          </div>
        </main>
      ) : view === 'news' ? (
        <main>
          <section className="pageHero">
            <p className="premium">XYZAPK NEWS</p>
            <h1>News and live tech headlines</h1>
            <p>Announcements, tutorials, and updates from {storeName}, plus live tech headlines that open the original publisher.</p>
          </section>

          <section className="appGridSection">
            <div className="sectionHead">
              <div>
                <h2>{storeName} announcements</h2>
                <p>Posted by the owner and updated live.</p>
              </div>
            </div>
            {!loading && newsPosts.length === 0 && <section className="panel">No {storeName} news yet. The owner can add a row in the news_posts table and it will appear here live.</section>}
            <div className="newsGrid">{newsPosts.map(renderOwnerNewsCard)}</div>
          </section>

          <section className="appGridSection">
            <div className="sectionHead">
              <div>
                <h2>Live tech headlines</h2>
                <p>Updated automatically. Tap a headline to read it on the original site.</p>
              </div>
            </div>
            {liveLoading && <section className="panel">Loading live headlines...</section>}
            {liveError && (
              <section className="panel">
                <p>Live headlines could not load right now. {storeName} news above still works.</p>
                <button className="ghost" onClick={() => window.location.reload()}>Refresh page</button>
              </section>
            )}
            <div className="newsGrid">{liveNews.map(renderLiveNewsCard)}</div>
          </section>
        </main>
      ) : view === 'about' ? (
        <main>
          <section className="pageHero">
            <p className="premium">ABOUT US</p>
            <h1>About {storeName}</h1>
            <p>{storeName} is a premium no-sign-in app store for APK apps and Chrome web apps, built so you can find an app, understand it, and install it without creating an account.</p>
            <div className="buttonRow">
              <button className="primary big" onClick={goApps}>Browse apps</button>
              <button className="ghost" onClick={() => goPage('news')}>Read news</button>
              <button className="ghost" onClick={() => goPage('contact')}>Contact owner</button>
            </div>
          </section>

          <div className="infoGrid">
            <section className="infoCard">
              <h2>How installs work</h2>
              <p>APK apps download to your phone, then Android Package Installer asks you to confirm Install or Update. Web apps open in Chrome, where you choose Install app or Add to Home screen.</p>
            </section>
            <section className="infoCard">
              <h2>Premium listings</h2>
              <p>Premium listings show the developer, category, version, size or web app label, downloads, features, and what is new, so you know what you are installing before you tap.</p>
            </section>
            <section className="infoCard">
              <h2>Updates without sign in</h2>
              <p>My Library remembers apps you installed on this device. When a newer version is published, the bell shows the update. You can also request an update from any app page with a reference link.</p>
            </section>
            <section className="infoCard">
              <h2>Safety and reports</h2>
              <p>If a link is broken, a version is wrong, or content should be reviewed, use the Report page. Reports go to the owner with the details you provide.</p>
              <button className="ghost" onClick={() => goPage('report')}>Report a problem</button>
            </section>
          </div>
        </main>
      ) : view === 'advertiser' ? (
        <main>
          <section className="pageHero">
            <p className="premium">ADVERTISER</p>
            <h1>Advertise on {storeName}</h1>
            <p>Promote an app, game, web app, or service to people who came here to install apps. Send the details below and the owner will reply with placement and price. No fake payment button, no sign in.</p>
          </section>

          <section className="panel">
            <h2>Advertiser request</h2>
            <p className="muted">All fields are required so the owner can reply with a real offer.</p>
            <form onSubmit={submitAdvertiser} className="formGrid">
              <label>Your name<input required minLength="2" placeholder="Your full name" value={advertiserForm.name} onChange={e => setAdvertiserForm({ ...advertiserForm, name: e.target.value })} /></label>
              <label>Company or app name<input required minLength="2" placeholder="Company, app, game, or service name" value={advertiserForm.company} onChange={e => setAdvertiserForm({ ...advertiserForm, company: e.target.value })} /></label>
              <label>Telegram or email<input required minLength="3" placeholder="@username or email address" value={advertiserForm.contact} onChange={e => setAdvertiserForm({ ...advertiserForm, contact: e.target.value })} /></label>
              <label>Budget range
                <select required value={advertiserForm.budgetRange} onChange={e => setAdvertiserForm({ ...advertiserForm, budgetRange: e.target.value })}>
                  <option value="">Choose budget range</option>
                  <option value="Under KSh 1,000">Under KSh 1,000</option>
                  <option value="KSh 1,000 to KSh 5,000">KSh 1,000 to KSh 5,000</option>
                  <option value="KSh 5,000 to KSh 20,000">KSh 5,000 to KSh 20,000</option>
                  <option value="Above KSh 20,000">Above KSh 20,000</option>
                  <option value="Not sure yet">Not sure yet</option>
                </select>
              </label>
              <label>Link to advertise<input required type="url" placeholder="https://your-app-or-page-link" value={advertiserForm.advertiseLink} onChange={e => setAdvertiserForm({ ...advertiserForm, advertiseLink: e.target.value })} /></label>
              <label>Message<textarea required minLength="10" placeholder="What do you want to promote, for how long, and who should see it?" value={advertiserForm.message} onChange={e => setAdvertiserForm({ ...advertiserForm, message: e.target.value })} /></label>
              <button className="primary big" disabled={sendingForm === 'advertiser_requests'}>{sendingForm === 'advertiser_requests' ? 'Sending...' : 'Send advertiser request'}</button>
              <a className="ghost buttonLink" href={telegramUrl} target="_blank" rel="noopener noreferrer">Continue on Telegram</a>
            </form>
          </section>
        </main>
      ) : view === 'contact' ? (
        <main>
          <section className="pageHero">
            <p className="premium">CONTACT</p>
            <h1>Contact the owner</h1>
            <p>Fastest reply is on Telegram at @Lazarusorangi. You can also send the form below and it will be saved for the owner to read.</p>
            <div className="buttonRow">
              <a className="primary big buttonLink" href={telegramUrl} target="_blank" rel="noopener noreferrer">Open Telegram</a>
              <button className="ghost" onClick={() => goPage('report')}>Report a problem instead</button>
            </div>
          </section>

          <section className="panel">
            <h2>Send a message</h2>
            <p className="muted">All fields are required. Use a Telegram username or email the owner can reply to.</p>
            <form onSubmit={submitContact} className="formGrid">
              <label>Your name<input required minLength="2" placeholder="Your name" value={contactForm.name} onChange={e => setContactForm({ ...contactForm, name: e.target.value })} /></label>
              <label>Your Telegram or email<input required minLength="3" placeholder="@username or email address" value={contactForm.contact} onChange={e => setContactForm({ ...contactForm, contact: e.target.value })} /></label>
              <label>Subject<input required minLength="3" placeholder="What is this about?" value={contactForm.subject} onChange={e => setContactForm({ ...contactForm, subject: e.target.value })} /></label>
              <label>Message<textarea required minLength="10" placeholder="Write your message clearly" value={contactForm.message} onChange={e => setContactForm({ ...contactForm, message: e.target.value })} /></label>
              <button className="primary big" disabled={sendingForm === 'contact_messages'}>{sendingForm === 'contact_messages' ? 'Sending...' : 'Send message'}</button>
            </form>
          </section>
        </main>
      ) : view === 'report' ? (
        <main>
          <section className="pageHero">
            <p className="premium">REPORT</p>
            <h1>Report a problem</h1>
            <p>Report a broken link, wrong version, copyright concern, safety concern, or wrong information. The owner reviews reports from the details you send.</p>
          </section>

          <section className="panel">
            <h2>Send a report</h2>
            <p className="muted">App or page, reason, and details are required. Reference link and contact help the owner verify and reply.</p>
            <form onSubmit={submitReport} className="formGrid">
              <label>App name or page link<input required minLength="3" placeholder="Example: Calculator Pro, or paste the page link" value={reportForm.appOrPage} onChange={e => setReportForm({ ...reportForm, appOrPage: e.target.value })} /></label>
              <label>Reason
                <select required value={reportForm.reason} onChange={e => setReportForm({ ...reportForm, reason: e.target.value })}>
                  <option value="">Choose a reason</option>
                  <option value="Broken download or install link">Broken download or install link</option>
                  <option value="Wrong version or wrong information">Wrong version or wrong information</option>
                  <option value="Copyright concern">Copyright concern</option>
                  <option value="Safety or malware concern">Safety or malware concern</option>
                  <option value="App not working">App not working</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label>Details<textarea required minLength="10" placeholder="Explain exactly what is wrong and what you expected" value={reportForm.details} onChange={e => setReportForm({ ...reportForm, details: e.target.value })} /></label>
              <label>Reference link, optional<input type="url" placeholder="https://proof-or-screenshot-link" value={reportForm.referenceLink} onChange={e => setReportForm({ ...reportForm, referenceLink: e.target.value })} /></label>
              <label>Your Telegram or email, optional<input placeholder="@username or email address" value={reportForm.contact} onChange={e => setReportForm({ ...reportForm, contact: e.target.value })} /></label>
              <button className="primary big" disabled={sendingForm === 'report_requests'}>{sendingForm === 'report_requests' ? 'Sending...' : 'Send report'}</button>
              <a className="ghost buttonLink" href={telegramUrl} target="_blank" rel="noopener noreferrer">Urgent? Open Telegram</a>
            </form>
          </section>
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
                  onInstall={() => openInstallGuide(a)}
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
                    onInstall={() => openInstallGuide(a)}
                  />
                ))}
              </div>
            </section>
          )}

          {!isFiltering && (
            <section className="newsSection" id="news">
              <div className="sectionHead">
                <div>
                  <h2>News</h2>
                  <p>Announcements and tutorials from {storeName}, plus live tech headlines.</p>
                </div>
                <button className="moreBtn" onClick={() => goPage('news')}>More</button>
              </div>

              {latestNews.length > 0 ? (
                <div className="newsGrid">{latestNews.map(renderOwnerNewsCard)}</div>
              ) : (
                <section className="panel">No {storeName} news yet. Run the news SQL, then refresh this page.</section>
              )}

              <div className="liveList">
                <div className="liveListHead">
                  <b>Live tech headlines</b>
                  <button className="moreBtn" onClick={() => goPage('news')}>View all</button>
                </div>
                {liveLoading && <p className="formNote">Loading live headlines...</p>}
                {liveError && <p className="formNote">Live headlines could not load right now. {storeName} news above still works.</p>}
                {liveNews.slice(0, 3).map(item => (
                  <a key={item.id} className="liveRow" href={item.url} target="_blank" rel="noopener noreferrer">
                    <span>
                      <b>{item.title}</b>
                      <small>{formatDate(item.publishedAt)} · {item.author} · {item.readMinutes} min read</small>
                    </span>
                    <span className="newsPill staticPill">Live</span>
                  </a>
                ))}
              </div>
            </section>
          )}
        </main>
      )}

      <footer>
        <div className="siteFooter">
          <div className="footerGrid">
            <div className="footerCol footerBrand">
              <h2>{storeName}</h2>
              <p>Premium APK and Chrome web apps, clear versions, update requests, news, and support without sign in.</p>
              <a href={telegramUrl} target="_blank" rel="noopener noreferrer">Telegram: @Lazarusorangi</a>
            </div>
            <div className="footerCol">
              <h3>Useful Sections</h3>
              <button className="footerLink" onClick={goHome}>Home</button>
              <button className="footerLink" onClick={goApps}>Apps</button>
              <button className="footerLink" onClick={goGames}>Games</button>
              <button className="footerLink" onClick={goBrowse}>Browse</button>
              <button className="footerLink" onClick={() => goPage('news')}>News</button>
              <button className="footerLink" onClick={() => goPage('library')}>My Library</button>
            </div>
            <div className="footerCol">
              <h3>Company</h3>
              <button className="footerLink" onClick={() => goPage('about')}>About Us</button>
              <button className="footerLink" onClick={() => goPage('advertiser')}>Advertiser</button>
              <button className="footerLink" onClick={() => goPage('contact')}>Contact</button>
              <button className="footerLink" onClick={() => goPage('report')}>Report</button>
            </div>
          </div>
          <div className="footerBottom">
            © {new Date().getFullYear()} {storeName}. Premium apps, APK and Chrome web app installs, update requests with reference links.
          </div>
        </div>
      </footer>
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