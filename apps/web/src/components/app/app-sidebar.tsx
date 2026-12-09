'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem
} from '@/components/ui/sidebar'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Logo from '@/components/brand/logo'
import { useReviews } from '@/lib/queries'

import { NAV_OVERVIEW, NAV_PAGES, NAV_SUPPORT, type NavItem } from './nav'

/** Sidebar from the shadcn studio `dashboard-shell-01` block, wired to PR Sentinel routes. */
function NavGroup({ items, label, badges }: { items: NavItem[]; label?: string; badges?: Record<string, number> }) {
  const pathname = usePathname()

  return (
    <SidebarGroup>
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map(item => {
            const active = !item.external && (pathname === item.href || pathname.startsWith(`${item.href}/`))
            const badge = badges?.[item.href]

            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild isActive={active}>
                  {item.external ? (
                    <a href={item.href} target='_blank' rel='noreferrer'>
                      <item.icon />
                      <span>{item.title}</span>
                    </a>
                  ) : (
                    <Link href={item.href}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  )}
                </SidebarMenuButton>
                {badge ? (
                  <SidebarMenuBadge className='bg-primary/10 top-1/2! right-2 -translate-y-1/2! rounded-full'>
                    {badge}
                  </SidebarMenuBadge>
                ) : null}
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

export function AppSidebar() {
  const running = useReviews({ status: 'running', page: 1, pageSize: 1 })
  const queued = useReviews({ status: 'queued', page: 1, pageSize: 1 })
  const inFlight = (running.data?.total ?? 0) + (queued.data?.total ?? 0)

  return (
    <Sidebar>
      <SidebarHeader className='px-4 pt-4 pb-2'>
        <Link href='/' aria-label='PR Sentinel home'>
          <Logo />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <NavGroup items={NAV_OVERVIEW} badges={{ '/dashboard': inFlight }} />
        <NavGroup items={NAV_PAGES} label='Pages' />
        <NavGroup items={NAV_SUPPORT} label='Supporting Features' />
      </SidebarContent>
      <SidebarFooter className='p-4'>
        <Card className='bg-primary/5 ring-primary/15 gap-3 py-4 shadow-none ring-1'>
          <CardContent className='space-y-3 px-4'>
            <div className='space-y-1'>
              <p className='text-sm font-semibold'>Benchmark v1 is live</p>
              <p className='text-muted-foreground text-xs'>See which of 100 real bugs the reviewer caught and missed.</p>
            </div>
            <Button size='sm' className='w-full' asChild>
              <Link href='/benchmark'>View results</Link>
            </Button>
          </CardContent>
        </Card>
      </SidebarFooter>
    </Sidebar>
  )
}
