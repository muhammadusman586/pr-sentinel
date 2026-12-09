import Link from 'next/link'
import { Separator } from '@/components/ui/separator'

import Logo from '@/components/brand/logo'
import { GithubIcon } from '@/components/icons/github-icon'
import LinkedinIcon from '@/assets/svg/linkedin-icon'
import TwitterIcon from '@/assets/svg/twitter-icon'
import { REPO_URL } from '@/lib/config'

const Footer = () => {
  return (
    <footer>
      <div className='mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 max-md:flex-col sm:px-6 sm:py-6 md:gap-6 md:py-8'>
        <Link href='/'>
          <div className='flex items-center gap-3'>
            <Logo className='gap-3' />
          </div>
        </Link>

        <div className='flex items-center gap-5 whitespace-nowrap'>
          <Link href='/benchmark' className='opacity-80 transition-opacity duration-300 hover:opacity-100'>
            Benchmark
          </Link>
          <Link href='/#features' className='opacity-80 transition-opacity duration-300 hover:opacity-100'>
            Features
          </Link>
          <Link href='/dashboard' className='opacity-80 transition-opacity duration-300 hover:opacity-100'>
            Live demo
          </Link>
          <Link href='/#faq' className='opacity-80 transition-opacity duration-300 hover:opacity-100'>
            FAQ
          </Link>
        </div>

        <div className='flex items-center gap-4'>
          <a href={REPO_URL} aria-label='GitHub'>
            <GithubIcon className='size-5' />
          </a>
          <a href='https://www.linkedin.com' aria-label='LinkedIn'>
            <LinkedinIcon className='size-5' />
          </a>
          <a href='https://x.com' aria-label='X'>
            <TwitterIcon className='size-5' />
          </a>
        </div>
      </div>

      <Separator />

      <div className='mx-auto flex max-w-7xl justify-center px-4 py-8 sm:px-6'>
        <p className='text-center font-medium text-balance'>
          {`©${new Date().getFullYear()}`}{' '}
          <a href={REPO_URL} className='hover:underline'>
            PR Sentinel
          </a>
          , AI code review, measured.
        </p>
      </div>
    </footer>
  )
}

export default Footer
