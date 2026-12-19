import { Link, useCanGoBack, useRouter } from '@tanstack/react-router'
import type { ReactNode } from 'react'

const CLASS_NAME = 'text-callout text-accent-text hover:underline'

export interface BackLinkProps {
  children: ReactNode
  /** Where to go when there is no history to return to (page opened directly or in a new tab). */
  fallbackTo: '/patients'
}

/**
 * Returns to the previous page, so the list the user came from keeps its
 * filters and page (they live in the URL). Linking to a fixed list route
 * would drop them and ignore where the user actually came from.
 */
export function BackLink({ children, fallbackTo }: BackLinkProps) {
  const router = useRouter()
  const canGoBack = useCanGoBack()

  if (!canGoBack) {
    return (
      <Link className={CLASS_NAME} to={fallbackTo}>
        {children}
      </Link>
    )
  }

  return (
    <button className={CLASS_NAME} onClick={() => router.history.back()} type="button">
      {children}
    </button>
  )
}
