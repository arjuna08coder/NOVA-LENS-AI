import type { ImgHTMLAttributes } from 'react'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  fill?: boolean; priority?: boolean; quality?: number; placeholder?: string
  blurDataURL?: string; unoptimized?: boolean; src: string | { src: string }
}

export default function Image({ fill, priority, quality, placeholder, blurDataURL,
  unoptimized, src, style, ...rest }: Props) {
  void priority; void quality; void placeholder; void blurDataURL; void unoptimized
  const url = typeof src === 'string' ? src : src?.src
  const fillStyle = fill ? { position: 'absolute' as const, inset: 0, width: '100%', height: '100%' } : {}
  return <img src={url} style={{ ...fillStyle, ...style }} {...rest} />
}
