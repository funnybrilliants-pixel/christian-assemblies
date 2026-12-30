import React, { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

export function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] = useState(null)
  const [installed, setInstalled] = useState(isInstalled)
  const [showInstructions, setShowInstructions] = useState(false)

  useEffect(() => {
    const handleInstallPrompt = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  if (installed) return null

  const install = async () => {
    if (!installPrompt) {
      setShowInstructions(true)
      return
    }
    const prompt = installPrompt
    setInstallPrompt(null)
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
