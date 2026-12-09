import type { ReactNode } from 'react'
import { cookies } from 'next/headers'

import { AppHeader } from '@/components/app/app-header'
import { AppSidebar } from '@/components/app/app-sidebar'
import { SidebarProvider } from '@/components/ui/sidebar'
import { REPO_URL } from '@/lib/config'

/** Layout from the shadcn studio `dashboard-shell-01` block. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies()
  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false'

  return (
    <div className='flex min-h-dvh w-full'>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AppSidebar />
        <div className='flex min-w-0 flex-1 flex-col'>
          <AppHeader />
          <main id='main' className='mx-auto size-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6'>
            {children}
          </main>
          <footer>
            <div className='text-muted-foreground mx-auto flex size-full max-w-7xl items-center justify-between gap-3 px-4 py-3 max-sm:flex-col sm:gap-6 sm:px-6'>
              <p className='text-sm text-balance max-sm:text-center'>
                {`©${new Date().getFullYear()}`}{' '}
                <a href={REPO_URL} className='text-primary'>
                  PR Sentinel
                </a>
                , AI code review, measured
              </p>
              <div className='text-muted-foreground *:hover:text-primary flex items-center gap-5 text-sm'>
                <a href='/benchmark'>Benchmark</a>
                <a href={REPO_URL}>GitHub</a>
              </div>
            </div>
          </footer>
        </div>
      </SidebarProvider>
    </div>
  )
}
