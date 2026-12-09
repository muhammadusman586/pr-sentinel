import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

type FAQs = {
  question: string
  answer: string
}[]

const FAQ = ({
  faqItems,
  id,
  title = 'Need Help? We\'ve Got Answers',
  description = 'Explore our most commonly asked questions.'
}: {
  faqItems: FAQs
  id?: string
  title?: string
  description?: string
}) => {
  return (
    <section id={id} className='scroll-mt-16 py-8 sm:py-16 lg:py-24'>
      <div className='mx-auto max-w-4xl px-4 sm:px-6 lg:px-8'>
        {/* FAQ Header */}
        <div className='mb-12 space-y-4 text-center sm:mb-16 lg:mb-24'>
          <h2 className='text-2xl font-semibold md:text-3xl lg:text-4xl'>{title}</h2>
          <p className='text-muted-foreground text-xl'>{description}</p>
        </div>

        <Accordion type='single' collapsible className='w-full' defaultValue='item-1'>
          {faqItems.map((item, index) => (
            <AccordionItem key={index} value={`item-${index + 1}`}>
              <AccordionTrigger className='text-lg'>{item.question}</AccordionTrigger>
              <AccordionContent className='text-muted-foreground text-base'>{item.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}

export default FAQ
