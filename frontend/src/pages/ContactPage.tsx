import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Clock, Mail, MessageCircle } from 'lucide-react';
import { AmbientHeader3D } from '@/components/three/AmbientHeader3D';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/context/ToastContext';

const contactSchema = z.object({
  name: z.string().min(2, 'Please enter your name'),
  email: z.string().email('Please enter a valid email address'),
  subject: z.string().min(3, 'Please add a short subject'),
  message: z.string().min(12, 'Please describe how we can help (at least 12 characters)'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const { toast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    document.title = 'Contact & Support — 9X Shelf by Quantum9X';
  }, []);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitted(true);
    reset();
    toast({
      title: 'Message received',
      description: `Thank you, ${values.name}. Quantum9X support will reply to ${values.email}.`,
      variant: 'success',
    });
  };

  return (
    <div className="w-full pb-24 md:pb-20">
      <AmbientHeader3D
        eyebrow="Support & Enquiries"
        title="Contact 9X Shelf"
        description="Have a question about an edition, a late UPI payment reference, or student access? Reach out to the Quantum9X team directly."
      />

      <div className="page-shell mt-12">
        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] xl:gap-12">
          <div className="space-y-4">
            <div className="rounded-3xl border border-[#F5D7C4] bg-[#FFEFE5]/75 p-6">
              <Mail className="h-5 w-5 text-[#3457C9]" />
              <h2 className="mt-3 font-serif text-lg font-bold text-[#1F2A44]">Email Support</h2>
              <p className="mt-1.5 text-sm text-[#5B6578]">
                For order inquiries, UPI UTR verifications, or account assistance:
              </p>
              <p className="mt-2 text-sm font-bold text-[#3457C9]">support@quantum9x.com</p>
            </div>

            <div className="rounded-3xl border border-[#C6EAD9] bg-[#E8F7F0]/75 p-6">
              <Clock className="h-5 w-5 text-[#3457C9]" />
              <h2 className="mt-3 font-serif text-lg font-bold text-[#1F2A44]">Response Window</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5B6578]">
                UPI payment verification and support queries are reviewed daily between 9:00 AM and
                9:00 PM IST. Always include your Order ID and UTR number for fastest help.
              </p>
            </div>

            <div className="rounded-3xl border border-[#D9D0FA] bg-[#F1EDFF]/75 p-6">
              <MessageCircle className="h-5 w-5 text-[#3457C9]" />
              <h2 className="mt-3 font-serif text-lg font-bold text-[#1F2A44]">
                Late Payment Reopen
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5B6578]">
                If an unpaid order expired after you already sent a UPI transfer, message us with
                your Order ID and UTR so our team can reopen and verify it manually.
              </p>
            </div>
          </div>

          <div className="surface-card rounded-3xl p-6 sm:p-8">
            <h2 className="font-serif text-2xl font-bold text-[#1F2A44]">Send a Message</h2>
            <p className="mt-1.5 text-sm text-[#5B6578]">
              All fields are required so our team can respond accurately.
            </p>

            {submitted ? (
              <div className="mt-6 rounded-2xl border border-[#C6EAD9] bg-[#E8F7F0] p-6 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#15803D]" />
                <h3 className="mt-3 font-serif text-xl font-bold text-[#1F2A44]">
                  Thank you for writing to us
                </h3>
                <p className="mt-2 text-sm text-[#5B6578]">
                  Your support message has been logged. Our team will respond via email shortly.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="mt-5"
                  onClick={() => setSubmitted(false)}
                >
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
                <div>
                  <label htmlFor="contact-name" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                    Full Name
                  </label>
                  <Input id="contact-name" placeholder="Your full name" {...register('name')} />
                  {errors.name && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.name.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-email" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                    Email Address
                  </label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="you@example.com"
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-subject" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                    Subject
                  </label>
                  <Input
                    id="contact-subject"
                    placeholder="e.g., UPI Order Verification or Book Enquiry"
                    {...register('subject')}
                  />
                  {errors.subject && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.subject.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-message" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    placeholder="Share your question, Order ID, or feedback..."
                    {...register('message')}
                    className="w-full rounded-xl border border-[#E6E8EF] bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#1F2A44] placeholder:text-[#5B6578]/75 focus-visible:border-[#3457C9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3457C9]/20"
                  />
                  {errors.message && (
                    <p className="mt-1 text-xs text-[#DC2626]">{errors.message.message}</p>
                  )}
                </div>

                <Button type="submit" disabled={isSubmitting} className="w-full">
                  Send Message
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
