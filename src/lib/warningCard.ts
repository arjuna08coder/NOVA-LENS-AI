import type { AnalyzeResult } from './api'
import type { Translations } from '../i18n'

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const words = text.split(/\s+/)
  let line = ''
  let currY = y
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY)
      line = word
      currY += lineHeight
    } else {
      line = test
    }
  }
  if (line) {
    ctx.fillText(line, x, currY)
    currY += lineHeight
  }
  return currY
}

export function generateWarningCardPng(result: AnalyzeResult, t: Translations): string {
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 600
  const ctx = canvas.getContext('2d')!

  const palette = {
    REAL: { bg: '#ECFDF5', bar: '#166534', title: '#14532D' },
    CAUTION: { bg: '#FFF7ED', bar: '#9A3412', title: '#7C2D12' },
    LIKELY_AI: { bg: '#FEF2F2', bar: '#991B1B', title: '#7F1D1D' },
  }[result.verdict]

  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, 960, 600)

  ctx.fillStyle = palette.bar
  ctx.fillRect(0, 0, 960, 92)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif'
  ctx.fillText('Nova AI Lens', 44, 58)

  ctx.fillStyle = palette.title
  ctx.font = 'bold 46px system-ui, -apple-system, sans-serif'
  ctx.fillText(t.verdict[result.verdict], 44, 172)

  ctx.fillStyle = '#0F172A'
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif'
  const riskLabel = { low: t.verdict.riskLow, medium: t.verdict.riskMedium, high: t.verdict.riskHigh }[result.scam_risk]
  ctx.fillText(`${t.verdict.scamRisk}: ${riskLabel}`, 44, 218)

  ctx.font = '24px system-ui, -apple-system, sans-serif'
  let y = 278
  for (const clue of result.clues) {
    y = wrapText(ctx, `• ${clue}`, 44, y, 872, 34) + 12
  }

  ctx.fillStyle = '#0F4C81'
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif'
  wrapText(ctx, t.verdict.alwaysRule, 44, Math.max(y + 20, 460), 872, 34)

  ctx.fillStyle = '#475569'
  ctx.font = '20px system-ui, -apple-system, sans-serif'
  ctx.fillText('Helpline: 1930  •  cybercrime.gov.in', 44, 556)

  return canvas.toDataURL('image/png')
}
