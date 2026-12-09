'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Fragment } from 'react'

import ProfileDropdown from '@/components/shadcn-studio/blocks/dropdown-profile'
import { ThemeToggle } from '@/components/theme-toggle'
import { DataSourceBadge } from '@/components/app/data-source-badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'

import { ALL_NAV } from './nav'

function useCrumbs() {
  const pathname = usePathname()
  const section = ALL_NAV.find(item => !item.external && (pathname === item.href || pathname.startsWith(`${item.href}/`)))
  const crumbs: { label: string; href?: string }[] = []

  if (section) {
    const isDetail = pathname !== section.href

    crumbs.push({ label: section.title, href: isDetail ? section.href : undefined })
    if (isDetail) crumbs.push({ label: decodeURIComponent(pathname.split('/').pop() ?? '') })
  }

  return crumbs
}

/** Header from the shadcn studio `dashboard-shell-01` block. */
export function AppHeader() {
  const crumbs = useCrumbs()

  return (
    <header className='bg-card sticky top-0 z-50 border-b'>
      <div className='mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-2 sm:px-6'>
        <div className='flex items-center gap-4'>
          <SidebarTrigger className='[&_svg]:size-5!' />
          <Separator orientation='vertical' className='hidden h-4! data-vertical:self-center sm:block' />
          <Breadcrumb className='hidden sm:block'>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href='/'>Home</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              {crumbs.map(crumb => (
                <Fragment key={crumb.label}>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {crumb.href ? (
                      <BreadcrumbLink asChild>
                        <Link href={crumb.href}>{crumb.label}</Link>
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className='flex items-center gap-1.5'>
          <DataSourceBadge />
          <ThemeToggle />
          <ProfileDropdown
            trigger={
              <Button variant='ghost' size='icon-lg'>
                <Avatar className='size-[inherit] rounded-[inherit] after:rounded-[inherit]'>
                  <AvatarImage src='https://cdn.shadcnstudio.com/ss-assets/avatar/avatar-1.png' className='rounded-[inherit]' />
                  <AvatarFallback className='rounded-[inherit]'>MU</AvatarFallback>
                </Avatar>
              </Button>
            }
          />
        </div>
      </div>
    </header>
  )
}
