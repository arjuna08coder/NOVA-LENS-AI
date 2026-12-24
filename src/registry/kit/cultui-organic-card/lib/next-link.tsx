import type { AnchorHTMLAttributes } from 'react'

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string | { pathname?: string }; prefetch?: boolean }

export default function Link({ href, prefetch, ...rest }: Props) {
  void prefetch
  return <a href={typeof href === 'string' ? href : href?.pathname || '#'} {...rest} />
}
