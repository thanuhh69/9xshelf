import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ShieldCheck, Sparkles, Target } from 'lucide-react';
import { AmbientHeader3D } from '@/components/three/AmbientHeader3D';
import { Button } from '@/components/ui/button';

export function AboutPage() {
  useEffect(() => {
    document.title = 'About — 9X Shelf by Quantum9X';
  }, []);

  return (
    <div className="w-full pb-24 md:pb-20">
      <AmbientHeader3D
        eyebrow="About Quantum9X"
        title="A Focused Digital Bookstore Built for Builders."
        description="9X Shelf by Quantum9X exists to give engineering students, college learners, graduates, freshers, and self-learners across India high-clarity digital books they can inspect deeply before buying."
      />

      <div className="page-shell mt-12 space-y-10">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Target,
              tint: 'bg-[#FFEFE5]',
              title: 'Clarity Over Volume',
              body: 'Every title on 9X Shelf is crafted around real-world projects, clean mental models, and practical skills rather than recycled theory.',
            },
            {
              icon: BookOpen,
              tint: 'bg-[#E8F7F0]',
              title: 'Honest Concept Previews',
              body: 'Visitors can inspect core concepts, chapter breakdowns, and genuine sample pages with zero login friction before purchasing.',
            },
            {
              icon: ShieldCheck,
              tint: 'bg-[#F1EDFF]',
              title: 'Transparent Ownership',
              body: 'Simple student-friendly pricing via Direct UPI, manual payment verification, and private access in your 9X Shelf library.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="surface-card rounded-3xl p-6 sm:p-7">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${item.tint}`}>
                  <Icon className="h-5 w-5 text-[#3457C9]" />
                </div>
                <h2 className="mt-5 font-serif text-xl font-bold text-[#1F2A44]">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5B6578]">{item.body}</p>
              </div>
            );
          })}
        </div>

        <section className="rounded-3xl border border-[#DCE5FA] bg-[#EEF4FF] p-7 sm:p-10">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#3457C9]">
            <Sparkles className="h-3.5 w-3.5" />
            Our Launch Philosophy
          </div>
          <h2 className="mt-3 font-serif text-2xl font-bold text-[#1F2A44] sm:text-3xl">
            Starting With One Craft-First Title
          </h2>
          <p className="mt-3 max-w-4xl text-sm leading-7 text-[#5B6578] sm:text-base">
            Rather than filling shelves with thin or auto-generated PDFs, 9X Shelf launches with a
            single flagship edition —{' '}
            <strong className="text-[#1F2A44]">Python Programming: Zero to Project Builder</strong>.
            Upcoming tracks spanning DSA, AI Tools, Agentic AI, SQL, Git, Web Development, and
            Fresher Placement Preparation will join the catalog only when each book’s content,
            preview pages, and rights are complete.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/books">
                Explore the Shelf
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to="/contact">Contact Quantum9X</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
