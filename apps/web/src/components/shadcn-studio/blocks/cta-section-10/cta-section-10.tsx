import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowRightIcon } from "lucide-react"
import { GITHUB_APP_INSTALL_URL } from '@/lib/config'

const CTASection = () => {
  return (
    <section id='install' className='bg-primary scroll-mt-16 py-8 sm:py-16 lg:py-24'>
      <div className='mx-auto max-w-5xl px-4 sm:px-6 lg:px-8'>
        <Card className='bg-primary rounded-none border-0 shadow-none'>
          <CardContent className='flex justify-between gap-6 max-lg:flex-col md:px-8 lg:items-center'>
            <div className='space-y-4'>
              <h2 className='text-primary-foreground text-2xl font-semibold md:text-3xl lg:text-4xl'>
                Let your next pull request be the first one it reviews
              </h2>
              <p className='text-primary-foreground/80 text-lg md:text-xl'>
                Install the GitHub App on one repo. Reviews start on the next PR, and you can turn it off any time.
              </p>
            </div>
            <div>
              <Button size='lg' variant='secondary' className='gap-2' asChild>
                <a href={GITHUB_APP_INSTALL_URL}>
                  Install on GitHub
                  <ArrowRightIcon className='size-5' />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

export default CTASection
