import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Layers,
  ListTree,
  SkipForward,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import type { Book } from '@/types/book';

interface ConceptPreviewPanelProps {
  book: Book;
  isBookOpen: boolean;
  flatView: boolean;
  onToggleFlatView: () => void;
  onSkipAnimation: () => void;
}

type PreviewTab = 'concepts' | 'toc' | 'samples';

const CONCEPT_TINTS = ['bg-[#FFEFE5]', 'bg-[#E8F7F0]', 'bg-[#F1EDFF]', 'bg-[#EEF4FF]'];

export function ConceptPreviewPanel({
  book,
  isBookOpen,
  flatView,
  onToggleFlatView,
  onSkipAnimation,
}: ConceptPreviewPanelProps) {
  const reducedMotion = usePrefersReducedMotion();
  const hasConcepts = book.concepts.length > 0;
  const hasChapters = book.chapters.length > 0;
  const hasSamples = book.previewPages.length > 0;

  const defaultTab: PreviewTab = hasConcepts
    ? 'concepts'
    : hasChapters
      ? 'toc'
      : 'samples';

  const [activeTab, setActiveTab] = useState<PreviewTab>(defaultTab);
  const [pageIdx, setPageIdx] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);

  useEffect(() => {
    setPageIdx(0);
  }, [book.id]);

  if (!hasConcepts && !hasChapters && !hasSamples) {
    return null;
  }

  const totalPages = book.previewPages.length;
  const currentPage = book.previewPages[pageIdx];

  const goNext = () => {
    if (pageIdx < totalPages - 1) {
      setDirection(1);
      setPageIdx((p) => p + 1);
    }
  };

  const goPrev = () => {
    if (pageIdx > 0) {
      setDirection(-1);
      setPageIdx((p) => p - 1);
    }
  };

  const usePageFlip = !flatView && !reducedMotion;

  return (
    <section
      id="concept-preview"
      aria-labelledby="concept-preview-heading"
      className="relative overflow-hidden rounded-3xl border border-[#E6E8EF] bg-[#EEF4FF]/65 p-5 shadow-card sm:p-8 lg:p-10"
    >
      {/* Header Controls */}
      <div className="flex flex-col gap-4 border-b border-[#DCE5FA] pb-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="gold">
              <BookOpen className="h-3.5 w-3.5" />
              Concept Preview · Free, No Login Required
            </Badge>
            {isBookOpen && !flatView && (
              <span className="text-xs font-semibold text-[#3457C9]">3D Book Open</span>
            )}
          </div>
          <h2
            id="concept-preview-heading"
            className="mt-3 font-serif text-2xl font-bold text-[#1F2A44] sm:text-3xl"
          >
            Look Inside Before You Buy
          </h2>
          <p className="mt-1 text-sm text-[#5B6578]">
            Explore what you will master, browse every chapter, and flip through real preview pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!flatView && (
            <Button type="button" size="sm" variant="secondary" onClick={onSkipAnimation}>
              <SkipForward className="h-3.5 w-3.5 text-[#3457C9]" />
              Skip animation
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant={flatView ? 'default' : 'secondary'}
            onClick={onToggleFlatView}
            aria-pressed={flatView}
          >
            <Eye className="h-3.5 w-3.5" />
            {flatView ? 'Flat View Active' : 'Switch to Flat View'}
          </Button>
        </div>
      </div>

      {/* Section Tabs (swipeable on mobile, wrapped on tablet+) */}
      <div
        role="tablist"
        aria-label="Concept preview sections"
        className="no-scrollbar -mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {hasConcepts && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'concepts'}
            onClick={() => setActiveTab('concepts')}
            className={cn(
              'inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:px-4 sm:text-sm',
              activeTab === 'concepts'
                ? 'bg-[#F2B84B] text-[#1F2A44] shadow-sm'
                : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:border-[#3457C9]/50 hover:text-[#1F2A44]',
            )}
          >
            <Layers className="h-4 w-4" />
            What You Will Learn ({book.concepts.length})
          </button>
        )}

        {hasChapters && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'toc'}
            onClick={() => setActiveTab('toc')}
            className={cn(
              'inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:px-4 sm:text-sm',
              activeTab === 'toc'
                ? 'bg-[#F2B84B] text-[#1F2A44] shadow-sm'
                : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:border-[#3457C9]/50 hover:text-[#1F2A44]',
            )}
          >
            <ListTree className="h-4 w-4" />
            Table of Contents ({book.chapters.length})
          </button>
        )}

        {hasSamples && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'samples'}
            onClick={() => setActiveTab('samples')}
            className={cn(
              'inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all sm:px-4 sm:text-sm',
              activeTab === 'samples'
                ? 'bg-[#F2B84B] text-[#1F2A44] shadow-sm'
                : 'border border-[#E6E8EF] bg-white text-[#5B6578] hover:border-[#3457C9]/50 hover:text-[#1F2A44]',
            )}
          >
            <FileText className="h-4 w-4" />
            Sample Pages ({book.previewPages.length})
          </button>
        )}
      </div>

      {/* Tab Content Panels */}
      <div className="mt-7">
        {/* 1. WHAT YOU WILL LEARN */}
        {activeTab === 'concepts' && hasConcepts && (
          <motion.div
            initial={flatView ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            {book.concepts.map((concept, idx) => (
              <article
                key={concept.id}
                className="group rounded-2xl border border-[#E6E8EF] bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#3457C9]/40 hover:shadow-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'inline-flex h-8 w-8 items-center justify-center rounded-xl font-serif text-xs font-bold text-[#1F2A44]',
                      CONCEPT_TINTS[idx % CONCEPT_TINTS.length],
                    )}
                  >
                    {String(concept.order).padStart(2, '0')}
                  </span>
                  <span className="rounded-full border border-[#E6E8EF] bg-[#FFFDF8] px-2.5 py-0.5 text-[11px] font-semibold text-[#3457C9]">
                    {concept.chapterLabel}
                  </span>
                </div>
                <h3 className="mt-3.5 font-serif text-lg font-bold leading-snug text-[#1F2A44] group-hover:text-[#3457C9]">
                  {concept.title}
                </h3>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#5B6578]">
                  {concept.summary}
                </p>
              </article>
            ))}
          </motion.div>
        )}

        {/* 2. TABLE OF CONTENTS */}
        {activeTab === 'toc' && hasChapters && (
          <motion.ol
            initial={flatView ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="grid divide-y divide-[#E6E8EF] rounded-2xl border border-[#E6E8EF] bg-white shadow-sm lg:grid-cols-2 lg:divide-y-0"
          >
            {book.chapters.map((chapter) => (
              <li
                key={chapter.id}
                className="flex flex-col justify-between gap-2 border-b border-[#E6E8EF] px-5 py-4 last:border-b-0 sm:flex-row sm:items-center lg:odd:border-r"
              >
                <div className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EEF4FF] font-serif text-xs font-bold text-[#3457C9]">
                    {String(chapter.number).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="font-semibold text-[#1F2A44]">{chapter.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#5B6578]">
                      {chapter.summary}
                    </p>
                  </div>
                </div>
                {typeof chapter.startPage === 'number' && (
                  <span className="shrink-0 pl-10 text-xs font-semibold text-[#5B6578] sm:pl-4">
                    p. {chapter.startPage}
                  </span>
                )}
              </li>
            ))}
          </motion.ol>
        )}

        {/* 3. SAMPLE PAGES WITH PAGE-TURN EFFECT */}
        {activeTab === 'samples' && hasSamples && currentPage && (
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#5B6578]">
                Preview excerpt {pageIdx + 1} of {totalPages} · Served strictly from the public
                preview edition
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={goPrev}
                  disabled={pageIdx === 0}
                  aria-label="Previous sample page"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <span className="min-w-[72px] text-center text-xs font-semibold text-[#1F2A44]">
                  Page {pageIdx + 1} / {totalPages}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={goNext}
                  disabled={pageIdx === totalPages - 1}
                  aria-label="Next sample page"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="perspective-1200">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={currentPage.pageNumber}
                  custom={direction}
                  initial={
                    usePageFlip
                      ? {
                          opacity: 0,
                          rotateY: direction > 0 ? 16 : -16,
                          transformOrigin: direction > 0 ? 'left center' : 'right center',
                        }
                      : { opacity: 0 }
                  }
                  animate={{ opacity: 1, rotateY: 0 }}
                  exit={
                    usePageFlip
                      ? {
                          opacity: 0,
                          rotateY: direction > 0 ? -16 : 16,
                          transformOrigin: direction > 0 ? 'left center' : 'right center',
                        }
                      : { opacity: 0 }
                  }
                  transition={{ duration: usePageFlip ? 0.34 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="relative overflow-hidden rounded-2xl border border-[#E6E8EF] bg-white text-[#1F2A44] shadow-card"
                >
                  <div
                    className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-[#1F2A44]/[0.06] to-transparent"
                    aria-hidden="true"
                  />

                  <div className="min-w-0 p-4 sm:p-10">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E8EF] pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#3457C9]">
                      <span>{currentPage.chapterTitle}</span>
                      <span className="text-[#5B6578]">Sample Page {currentPage.pageNumber}</span>
                    </div>

                    <h3 className="mt-6 font-serif text-2xl font-bold text-[#1F2A44] sm:text-3xl">
                      {currentPage.heading}
                    </h3>

                    <div className="mt-4 space-y-4 text-sm leading-7 text-[#1F2A44]/90 sm:text-base">
                      {(currentPage.paragraphs ?? []).map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>

                    {currentPage.codeSnippet && (
                      <div className="mt-6 overflow-hidden rounded-xl border border-[#DCE5FA] bg-[#EEF4FF]">
                        <div className="flex items-center justify-between border-b border-[#DCE5FA] bg-white/80 px-4 py-2 text-[11px] font-semibold text-[#3457C9]">
                          <span>{currentPage.codeSnippet.caption}</span>
                          <span className="uppercase">{currentPage.codeSnippet.language}</span>
                        </div>
                        <pre className="overflow-x-auto p-4 text-xs leading-relaxed text-[#1F2A44] sm:text-sm">
                          <code>{currentPage.codeSnippet.code}</code>
                        </pre>
                      </div>
                    )}

                    {currentPage.takeaway && (
                      <div className="mt-6 rounded-xl border-l-4 border-[#F2B84B] bg-[#FEF5E3] px-4 py-3 text-sm font-medium text-[#1F2A44]">
                        {currentPage.takeaway}
                      </div>
                    )}

                    <div className="mt-8 flex items-center justify-between border-t border-[#E6E8EF] pt-3 text-[11px] text-[#5B6578]">
                      <span>9X Shelf by Quantum9X · Public Preview</span>
                      <span>{book.title}</span>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
