'use client'

import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

interface QRCodeDisplayProps {
  url: string
  playerName: string
}

export function QRCodeDisplay({ url, playerName }: QRCodeDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (canvasRef.current && url) {
      QRCode.toCanvas(canvasRef.current, url, {
        width: 96,
        margin: 1,
        color: { dark: '#ffffff', light: '#00000000' },
      })
    }
  }, [url])

  return (
    <div className="text-center">
      <canvas ref={canvasRef} className="rounded-lg" />
      <p className="text-xs text-muted-foreground mt-1">Scan voor {playerName}</p>
    </div>
  )
}
