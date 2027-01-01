import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowLeft,
  Bookmark,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  Maximize2,
  Minimize2,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { marketplaceApi } from '@/services/marketplaceService';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/context/ToastContext';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

/**
 * Fully Responsive Integrated PDF.js Reader (/reader/:bookId):
 * - Auto-fits PDF page width cleanly to any viewport (320px phones -> 1920px desktops)
 *   preserving exact aspect ratio with zero cropping or distortion.
 * - Mobile-first bottom navigation & zoom bar, touch swipe page turns, and slide-over bookmarks.
 */
export function ReaderPage() {
  const { bookId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const reducedMotion = usePrefersReducedMotion();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportWrapRef = useRef<HTMLDivElement>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState<number>(
    Math.max(1, Number(searchParams.get('page') || '1')),
  );
  // Relative zoom factor (1.0 = exact Fit-to-Width; up to 2.5x zoom)
  const [zoomFactor, setZoomFactor] = useState(1.0);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 800,
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [pageTurnAnim, setPageTurnAnim] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [pageInput, setPageInput] = useState('');

  const libraryBookQuery = useQuery({
    queryKey: ['library', bookId],
    queryFn: () => marketplaceApi.getLibraryBook(bookId),
    enabled: Boolean(bookId),
    retry: false,
  });

  const bookmarksQuery = useQuery({
    queryKey: ['bookmarks', bookId],
    queryFn: () => marketplaceApi.listBookmarks(bookId),
    enabled: Boolean(bookId && libraryBookQuery.data),
  });

  const bookMeta = libraryBookQuery.data;

  useEffect(() => {
    if (bookMeta) {
      document.title = `Reading ${bookMeta.title} — 9X Shelf`;
      if (!searchParams.get('page') && bookMeta.current_page > 1) {
        setCurrentPage(bookMeta.current_page);
      }
    }
  }, [bookMeta, searchParams]);

  // Observe available reading stage width for true responsive Fit-to-Width scaling
  useEffect(() => {
    const el = viewportWrapRef.current;
    if (!el) return;
    const updateWidth = () => {
      const nextW = Math.floor(el.clientWidth);
      if (nextW > 0) setContainerWidth(nextW);
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [showBookmarks, pdfLoading]);

  useEffect(() => {
    if (!bookId) return;
    let cancelled = false;
    setPdfLoading(true);
    setAccessError(null);

    marketplaceApi
      .requestReaderAccess(bookId)
      .then(async (access) => {
        const res = await fetch(access.url);
        if (!res.ok) {
          throw new Error(`Could not fetch PDF stream (${res.status})`);
        }
        const buffer = await res.arrayBuffer();
        if (cancelled) return;
        const task = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const doc = await task.promise;
        if (cancelled) {
          await doc.cleanup();
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setCurrentPage((prev) => Math.min(Math.max(1, prev), doc.numPages));
        setPdfLoading(false);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setAccessError(
            err?.message || 'Unable to load this PDF. Verify your library entitlement.',
          );
          setPdfLoading(false);
        }
      });

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      pdfDocRef.current?.cleanup().catch(() => {});
      pdfDocRef.current = null;
    };
  }, [bookId]);

  const renderPage = useCallback(
    async (pageNum: number, zoom: number, availWidth: number) => {
      const doc = pdfDocRef.current;
      const canvas = canvasRef.current;
      if (!doc || !canvas) return;

      // Cancel any previous in-flight render before drawing
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }

      const page = await doc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });

      // Calculate exact fit-to-width scale (on desktop cap base page width around 860px for comfortable reading)
      const horizontalPadding = availWidth < 640 ? 16 : 48;
      const targetBaseWidth = Math.min(Math.max(availWidth - horizontalPadding, 260), 860);
      const fitScale = targetBaseWidth / baseViewport.width;
      const effectiveScale = Math.max(0.35, Math.min(fitScale * zoom, 3.5));

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: effectiveScale });

      const cssWidth = Math.floor(viewport.width);
      const cssHeight = Math.floor(viewport.height);

      canvas.width = Math.floor(cssWidth * dpr);
      canvas.height = Math.floor(cssHeight * dpr);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const renderTask = page.render({ canvas, canvasContext: ctx, viewport });
      renderTaskRef.current = renderTask;
      try {
        await renderTask.promise;
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error('[ReaderPage] render error:', err);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!pdfLoading && numPages > 0) {
      renderPage(currentPage, zoomFactor, containerWidth).catch(() => {});
    }
  }, [pdfLoading, numPages, currentPage, zoomFactor, containerWidth, renderPage]);

  useEffect(() => {
    if (!bookId || numPages <= 0) return;
    const timer = window.setTimeout(() => {
      marketplaceApi.saveReadingProgress(bookId, currentPage, numPages).catch(() => {});
    }, 650);
    return () => window.clearTimeout(timer);
  }, [bookId, currentPage, numPages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setCurrentPage((p) => Math.min(numPages || p, p + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setCurrentPage((p) => Math.max(1, p - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [numPages]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await stageRef.current.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Fullscreen API unavailable on some iOS Safari views
    }
  };

  const handleAddBookmark = async () => {
    try {
      await marketplaceApi.saveBookmark(
        bookId,
        currentPage,
        bookmarkLabel.trim() || `Page ${currentPage}`,
      );
      setBookmarkLabel('');
      queryClient.invalidateQueries({ queryKey: ['bookmarks', bookId] });
      toast({ title: `Bookmarked page ${currentPage}`, variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not save bookmark', description: err?.message, variant: 'error' });
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    await marketplaceApi.deleteBookmark(id);
    queryClient.invalidateQueries({ queryKey: ['bookmarks', bookId] });
  };

  const handleDownload = async () => {
    try {
      const access = await marketplaceApi.requestDownloadAccess(bookId);
      window.location.assign(access.url);
      toast({ title: 'Starting private PDF download', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Download failed', description: err?.message, variant: 'error' });
    }
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(pageInput);
    if (Number.isFinite(target) && target >= 1 && target <= numPages) {
      setCurrentPage(Math.floor(target));
      setPageInput('');
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || zoomFactor > 1.05) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1 || zoomFactor > 1.05) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && currentPage < numPages) {
        setCurrentPage((p) => Math.min(numPages, p + 1));
      } else if (dx > 0 && currentPage > 1) {
        setCurrentPage((p) => Math.max(1, p - 1));
      }
    }
  };

  const progressPct = numPages > 0 ? Math.round((currentPage / numPages) * 100) : 0;

  if (accessError) {
    const isEntitlementError = /entitlement|purchase|verify payment/i.test(accessError);
    return (
      <div className="page-shell py-16 text-center sm:py-20">
        <div className="surface-card mx-auto max-w-xl rounded-3xl p-6 sm:p-8">
          <Lock className="mx-auto h-10 w-10 text-[#3457C9]" />
          <h1 className="mt-4 font-serif text-2xl font-bold text-[#1F2A44]">
            {isEntitlementError ? 'Library Entitlement Required' : 'Unable to Load PDF'}
          </h1>
          <p className="mt-2 text-sm text-[#5B6578]">{accessError}</p>
          <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row sm:gap-3">
            <Button asChild className="w-full sm:w-auto">
              <Link to="/dashboard/library">Go to My Library</Link>
            </Button>
            <Button asChild variant="secondary" className="w-full sm:w-auto">
              <Link to="/books">Explore Storefront</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const bookmarksPanel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-[#E6E8EF] pb-3">
        <h2 className="font-serif text-base font-bold text-[#1F2A44]">Bookmarks</h2>
        <button
          type="button"
          onClick={() => setShowBookmarks(false)}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E8EF] text-[#5B6578] hover:text-[#1F2A44] lg:hidden"
          aria-label="Close bookmarks"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex gap-1.5">
        <input
          value={bookmarkLabel}
          onChange={(e) => setBookmarkLabel(e.target.value)}
          placeholder={`Label page ${currentPage}...`}
          className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-2 text-base sm:text-xs text-[#1F2A44]"
        />
        <Button type="button" size="sm" onClick={handleAddBookmark} className="shrink-0">
          <BookmarkPlus className="h-4 w-4" />
        </Button>
      </div>

      <ul className="mt-4 flex-1 space-y-2 overflow-y-auto text-xs">
        {(bookmarksQuery.data ?? []).map((bm) => (
          <li
            key={bm.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-2.5"
          >
            <button
              type="button"
              onClick={() => {
                setCurrentPage(bm.page_number);
                if (window.innerWidth < 1024) setShowBookmarks(false);
              }}
              className="min-w-0 flex-1 truncate text-left font-medium text-[#1F2A44] hover:text-[#3457C9]"
            >
              <strong>p.{bm.page_number}</strong> · {bm.label}
            </button>
            <button
              type="button"
              onClick={() => handleDeleteBookmark(bm.id)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5B6578] hover:text-[#DC2626]"
              aria-label="Remove bookmark"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
        {(bookmarksQuery.data?.length ?? 0) === 0 && (
          <li className="py-4 text-center text-[#5B6578]">No bookmarks yet for this book.</li>
        )}
      </ul>
    </div>
  );

  return (
    <div
      ref={stageRef}
      className="flex min-h-[calc(100dvh-60px)] w-full flex-col bg-[#EEF4FF]/65 md:min-h-[calc(100dvh-72px)]"
    >
      {/* Top Reader Toolbar (Clean single row on mobile, full controls on desktop) */}
      <div className="sticky top-[60px] z-30 border-b border-[#E6E8EF] bg-white py-2 shadow-sm md:top-[72px] md:py-2.5">
        <div className="page-shell flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <Button asChild variant="secondary" size="sm" className="shrink-0 px-2.5 sm:px-3.5">
              <Link to="/dashboard/library">
                <ArrowLeft className="h-4 w-4 text-[#3457C9]" />
                <span className="hidden min-[380px]:inline">Library</span>
              </Link>
            </Button>
            <h1 className="min-w-0 truncate font-serif text-sm font-bold text-[#1F2A44] sm:text-base">
              {bookMeta?.title || '9X Shelf Reader'}
            </h1>
          </div>

          {/* Desktop inline page & zoom controls */}
          <div className="hidden items-center gap-1.5 lg:flex">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <form onSubmit={handlePageJump} className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={numPages || 1}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                placeholder={String(currentPage)}
                aria-label="Jump to page number"
                className="h-9 w-12 rounded-lg border border-[#E6E8EF] bg-[#FFFDF8] text-center text-xs font-bold text-[#1F2A44]"
              />
              <span className="text-xs font-semibold text-[#5B6578]">/ {numPages || '…'}</span>
            </form>

            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={numPages === 0 || currentPage >= numPages}
              onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            <div className="mx-1 h-5 w-px bg-[#E6E8EF]" />

            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setZoomFactor((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4 text-[#1F2A44]" />
            </Button>
            <button
              type="button"
              onClick={() => setZoomFactor(1.0)}
              title="Reset to Fit Width"
              className="min-w-[54px] rounded-lg px-2 py-1 text-xs font-semibold text-[#5B6578] hover:bg-[#EEF4FF] hover:text-[#1F2A44]"
            >
              {Math.round(zoomFactor * 100)}%
            </button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setZoomFactor((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4 text-[#1F2A44]" />
            </Button>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setPageTurnAnim((v) => !v)}
              title="Toggle subtle page transition"
            >
              <span className="text-xs font-medium">{pageTurnAnim ? 'Turn: On' : 'Turn: Flat'}</span>
            </Button>
          </div>

          {/* Right Action Icons (Always visible on mobile & desktop) */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={showBookmarks ? 'default' : 'secondary'}
              onClick={() => setShowBookmarks((v) => !v)}
              aria-label="Toggle bookmarks"
              className="px-2.5 sm:px-3"
            >
              <Bookmark className="h-4 w-4" />
              <span className="hidden sm:inline">Bookmarks</span>
            </Button>

            <Button
              type="button"
              size="icon"
              variant="secondary"
              onClick={handleDownload}
              aria-label="Download PDF"
              title="Download PDF"
            >
              <Download className="h-4 w-4 text-[#3457C9]" />
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen"
              className="hidden sm:inline-flex"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4 text-[#1F2A44]" />
              ) : (
                <Maximize2 className="h-4 w-4 text-[#1F2A44]" />
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Light Reading Stage */}
      <div className="relative flex flex-1">
        {/* Desktop Docked Bookmarks Sidebar */}
        {showBookmarks && (
          <aside className="hidden w-72 shrink-0 border-r border-[#E6E8EF] bg-white p-4 lg:block">
            {bookmarksPanel}
          </aside>
        )}

        {/* Mobile/Tablet Slide-Over Bookmarks Drawer */}
        {showBookmarks && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-[#1F2A44]/35 lg:hidden"
            onClick={() => setShowBookmarks(false)}
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="pb-safe h-full w-[min(86vw,320px)] bg-white p-4 shadow-sheet"
            >
              {bookmarksPanel}
            </aside>
          </div>
        )}

        {/* Scrollable PDF Canvas Container */}
        <div
          ref={viewportWrapRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="flex min-w-0 flex-1 flex-col items-center justify-start overflow-x-auto px-2 py-4 pb-28 sm:px-6 sm:py-8 lg:pb-10"
        >
          {pdfLoading ? (
            <Skeleton className="h-[65dvh] w-full max-w-2xl rounded-2xl" />
          ) : (
            <motion.div
              key={pageTurnAnim && !reducedMotion ? currentPage : 'static'}
              initial={pageTurnAnim && !reducedMotion ? { opacity: 0.78, y: 4 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className="inline-block rounded-xl border border-[#E6E8EF] bg-white shadow-card sm:rounded-2xl"
            >
              <canvas ref={canvasRef} className="block rounded-xl sm:rounded-2xl" />
            </motion.div>
          )}

          {!pdfLoading && numPages > 0 && (
            <p className="mt-3 text-center text-[11px] font-medium text-[#5B6578] lg:hidden">
              {zoomFactor <= 1.05
                ? 'Swipe left or right to turn pages · Use + / − below to zoom'
                : 'Drag to pan zoomed page · Tap Fit to reset width'}
            </p>
          )}
        </div>
      </div>

      {/* Dedicated Mobile & Tablet Bottom Control Dock (< lg) */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E6E8EF] bg-white shadow-[0_-4px_16px_rgba(31,42,68,0.08)] lg:hidden">
        {/* Reading Progress Indicator */}
        <div className="h-1 w-full bg-[#EEF4FF]">
          <div
            className="h-full bg-[#F2B84B] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="page-shell flex items-center justify-between gap-1.5 py-2">
          {/* Page Navigation */}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="secondary"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="h-10 w-10"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>

            <span className="min-w-[64px] text-center text-xs font-bold text-[#1F2A44]">
              {numPages > 0 ? `${currentPage} / ${numPages}` : '…'}
            </span>

            <Button
              type="button"
              size="icon"
              variant="secondary"
              disabled={numPages === 0 || currentPage >= numPages}
              onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
              aria-label="Next page"
              className="h-10 w-10"
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>

          {/* Mobile Zoom & Fit Controls */}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={zoomFactor <= 0.75}
              onClick={() => setZoomFactor((z) => Math.max(0.75, Number((z - 0.2).toFixed(2))))}
              aria-label="Zoom out"
              className="h-10 w-10"
            >
              <ZoomOut className="h-4 w-4 text-[#1F2A44]" />
            </Button>

            <button
              type="button"
              onClick={() => setZoomFactor(1.0)}
              className="inline-flex h-10 min-w-[46px] items-center justify-center gap-1 rounded-lg border border-[#E6E8EF] bg-[#FFFDF8] px-2 text-[11px] font-bold text-[#1F2A44]"
              aria-label="Fit PDF page to screen width"
            >
              {zoomFactor === 1.0 ? (
                'Fit'
              ) : (
                <>
                  <RotateCcw className="h-3 w-3 text-[#3457C9]" />
                  {Math.round(zoomFactor * 100)}%
                </>
              )}
            </button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              disabled={zoomFactor >= 2.5}
              onClick={() => setZoomFactor((z) => Math.min(2.5, Number((z + 0.2).toFixed(2))))}
              aria-label="Zoom in"
              className="h-10 w-10"
            >
              <ZoomIn className="h-4 w-4 text-[#1F2A44]" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
