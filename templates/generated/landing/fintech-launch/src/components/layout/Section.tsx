'use client'

import { cn } from '@/lib/utils'
import { type SectionProps } from '@/lib/types'

export function Section({ id, className, children, animate = true, ...props }: SectionProps) {
  return (
    <section
      id={id}
      className={cn(
        'relative w-full py-20 lg:py-28 xl:py-32',
        animate && 'animate-fade-in',
        className
      )}
      {...props}
    >
      <div className="container">{children}</div>
    </section>
  )
}

export function Container({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('container', className)} {...props}>
      {children}
    </div>
  )
}