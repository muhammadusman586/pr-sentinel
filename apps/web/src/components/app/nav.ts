import {
  BookOpenIcon,
  ChartNoAxesCombinedIcon,
  FlaskConicalIcon,
  FolderGit2Icon,
  GitPullRequestIcon,
  PlugZapIcon,
  SettingsIcon,
  type LucideIcon
} from 'lucide-react'

export type NavItem = { title: string; href: string; icon: LucideIcon; external?: boolean }

export const NAV_OVERVIEW: NavItem[] = [{ title: 'Dashboard', href: '/dashboard', icon: ChartNoAxesCombinedIcon }]

export const NAV_PAGES: NavItem[] = [
  { title: 'Reviews', href: '/reviews', icon: GitPullRequestIcon },
  { title: 'Repositories', href: '/repos', icon: FolderGit2Icon },
  { title: 'Benchmark', href: '/benchmark', icon: FlaskConicalIcon }
]

export const NAV_SUPPORT: NavItem[] = [
  { title: 'Settings', href: '/settings', icon: SettingsIcon },
  { title: 'Install GitHub App', href: '/settings#github', icon: PlugZapIcon },
  { title: 'Docs', href: 'https://github.com/muhammadusman586/pr-sentinel#readme', icon: BookOpenIcon, external: true }
]

export const ALL_NAV = [...NAV_OVERVIEW, ...NAV_PAGES, ...NAV_SUPPORT]
