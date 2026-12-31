import React, { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'

let deferredInstallPrompt = null
let appInstalled = false
const installStateListeners = new Set()

const notifyInstallState = () => {
  installStateListeners.forEach(listener => listener(deferredInstallPrompt, appInstalled))
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    deferredInstallPrompt = event
    notifyInstallState()
  })
  window.addEventListener('appinstalled', () => {
    appInstalled = true
    deferredInstallPrompt = null
    notifyInstallState()
  })
}

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

export function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] = useState(deferredInstallPrompt)
  const [installed, setInstalled] = useState(isInstalled)
  const [showInstructions, setShowInstructions] = useState(false)

  useEffect(() => {
    const handleInstallState = (prompt, alreadyInstalled) => {
      setInstallPrompt(prompt)
      if (alreadyInstalled) setInstalled(true)
    }
    installStateListeners.add(handleInstallState)
    handleInstallState(deferredInstallPrompt, appInstalled || isInstalled())
    return () => {
      installStateListeners.delete(handleInstallState)
    }
  }, [])

  if (installed) return null

  const install = async () => {
    if (!installPrompt) {
      setShowInstructions(true)
      return
    }
    const prompt = installPrompt
    deferredInstallPrompt = null
    setInstallPrompt(null)
    notifyInstallState()
    try {
      await prompt.prompt()
      const choice = await prompt.userChoice
      if (choice?.outcome === 'accepted') setInstalled(true)
    } catch {
      setShowInstructions(true)
    }
  }

  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  return (
    <>
      <button type="button" className="pwa-install secondary-button" onClick={install}>
        <Download size={16} />
        Install Christian Assemblies
      </button>
      {showInstructions && (
        <div className="pwa-install-hint" role="dialog" aria-label="Install Christian Assemblies">
          <button type="button" className="icon-button" aria-label="Close install instructions"
            onClick={() => setShowInstructions(false)}><X size={16} /></button>
          {isAppleMobile
            ? 'In Safari, tap Share, then choose Add to Home Screen.'
            : 'Open your browser menu and choose Install app or Add to Home Screen.'}
        </div>
      )}
    </>
  )
}
