import { useEffect } from 'react';
import { AmbientHeader3D } from '@/components/three/AmbientHeader3D';

export interface LegalDocument {
  eyebrow: string;
  title: string;
  description: string;
  lastUpdated: string;
  sections: {
    heading: string;
    paragraphs: string[];
  }[];
}

export const LEGAL_DOCUMENTS: Record<
  'privacy' | 'terms' | 'refund' | 'digital-content' | 'copyright',
  LegalDocument
> = {
  privacy: {
    eyebrow: 'Legal · Privacy',
    title: 'Privacy Policy',
    description:
      'How 9X Shelf by Quantum9X collects, protects, and uses your account, reading progress, and UPI verification details.',
    lastUpdated: 'December 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        paragraphs: [
          'When you create an account on 9X Shelf using Google Sign-In or email/password via Firebase Authentication, we store your full name, email address, and unique authentication identifier. We never store your raw password in our database.',
          'When you purchase a digital book using Direct UPI, we collect your submitted UTR/transaction reference and any optional payment screenshot you upload solely to verify your transfer and grant library access.',
        ],
      },
      {
        heading: '2. How We Protect Files & Payment Proofs',
        paragraphs: [
          'Original e-book files and uploaded payment screenshots are stored inside private access-controlled storage buckets. Access to purchased PDFs is granted only to authenticated owners through short-lived signed URLs.',
          'We do not sell or rent customer personal data to third-party advertisers.',
        ],
      },
      {
        heading: '3. Account & Data Requests',
        paragraphs: [
          'You may update your profile details or request account assistance by contacting Quantum9X support through our Contact page. Transactional audit records may be retained as required for accounting and dispute resolution.',
        ],
      },
    ],
  },
  terms: {
    eyebrow: 'Legal · Terms',
    title: 'Terms of Service',
    description:
      'Clear terms governing browsing, accounts, direct UPI orders, and personal digital book licenses on 9X Shelf.',
    lastUpdated: 'December 2026',
    sections: [
      {
        heading: '1. Marketplace Scope',
        paragraphs: [
          '9X Shelf by Quantum9X provides digital e-books for personal, non-commercial educational use. Browsing the catalog and viewing public Concept Previews does not require an account.',
        ],
      },
      {
        heading: '2. Direct UPI Orders & Manual Verification',
        paragraphs: [
          'All orders are priced in Indian Rupees (INR) and confirmed against server-side catalogue pricing at order creation. Payments are completed via Direct UPI and verified manually by our team against actual bank/UPI credits.',
          'Submitting a screenshot or UTR does not automatically unlock a book. Library entitlement is granted only after verification is approved.',
        ],
      },
      {
        heading: '3. Personal License',
        paragraphs: [
          'Purchased e-books are licensed to the individual account holder for personal study. Public redistribution, resale, or unauthorized sharing of original PDFs is prohibited.',
        ],
      },
    ],
  },
  refund: {
    eyebrow: 'Legal · Refunds',
    title: 'Refund Policy',
    description:
      'Transparent refund and duplicate-payment handling for digital editions purchased via Direct UPI.',
    lastUpdated: 'December 2026',
    sections: [
      {
        heading: '1. Digital Editions & Pre-Purchase Transparency',
        paragraphs: [
          'Every edition on 9X Shelf offers a free Concept Preview with concepts, table of contents, and genuine sample pages so you can evaluate the material before paying.',
          'Because digital books are immediately accessible and downloadable upon approval, approved digital purchases are generally non-refundable once accessed.',
        ],
      },
      {
        heading: '2. Duplicate or Failed Verifications',
        paragraphs: [
          'If you accidentally paid twice for the same edition, transferred an incorrect amount, or paid against an expired order that cannot be fulfilled, contact support with your Order ID and UTR reference.',
          'Approved refunds are processed externally to the original UPI/bank source and recorded manually against your order status.',
        ],
      },
    ],
  },
  'digital-content': {
    eyebrow: 'Legal · Digital Content',
    title: 'Digital Content Policy',
    description:
      'How digital previews, original PDFs, web reading, and private downloads work on 9X Shelf.',
    lastUpdated: 'December 2026',
    sections: [
      {
        heading: '1. Separate Public Previews & Private Originals',
        paragraphs: [
          'Public Concept Previews use dedicated preview excerpts uploaded by our editorial team. Full original PDF files are kept strictly private and are never sent to unauthenticated browsers.',
        ],
      },
      {
        heading: '2. Access & Downloads',
        paragraphs: [
          'Once an order is verified and approved, the edition appears in your 9X Shelf Library with integrated browser reading (including bookmarks and saved progress) as well as private download access via short-lived signed links.',
        ],
      },
    ],
  },
  copyright: {
    eyebrow: 'Legal · Intellectual Property',
    title: 'Copyright Policy',
    description:
      'Intellectual property ownership, original content commitments, and takedown notice procedures.',
    lastUpdated: 'December 2026',
    sections: [
      {
        heading: '1. Original & Licensed Works',
        paragraphs: [
          'All books, concept cards, illustrations, branding, and site design published on 9X Shelf are original works of Quantum9X or published with explicit author licensing.',
        ],
      },
      {
        heading: '2. Reporting Copyright Concerns',
        paragraphs: [
          'If you believe any content on 9X Shelf infringes your copyright, please contact us through the Contact page with clear identification of the work, proof of ownership, and contact details so we can investigate promptly.',
        ],
      },
    ],
  },
};

export function LegalPage({ docKey }: { docKey: keyof typeof LEGAL_DOCUMENTS }) {
  const doc = LEGAL_DOCUMENTS[docKey];

  useEffect(() => {
    document.title = `${doc.title} — 9X Shelf by Quantum9X`;
  }, [doc.title]);

  return (
    <div className="w-full pb-24 md:pb-20">
      <AmbientHeader3D eyebrow={doc.eyebrow} title={doc.title} description={doc.description} />

      <article className="page-shell mt-12">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
          Last updated: {doc.lastUpdated}
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {doc.sections.map((section) => (
            <section key={section.heading} className="surface-card rounded-3xl p-6 sm:p-8">
              <h2 className="font-serif text-xl font-bold text-[#1F2A44] sm:text-2xl">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-[#5B6578] sm:text-base">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
