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
  Trash2,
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
 * Light-Surround Integrated PDF.js Reader (/reader/:bookId):
 * Bright Warm Ivory / Light Sky reading surround, crisp flat rendered PDF canvas.
 */
export function ReaderPage() {
  const { bookId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const reducedMotion = usePrefersReducedMotion();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState<number>(
    Math.max(1, Number(searchParams.get('page') || '1')),
  );
  const [scale, setScale] = useState(1.25);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [pageTurnAnim, setPageTurnAnim] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [bookmarkLabel, setBookmarkLabel] = useState('');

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
      pdfDocRef.current?.cleanup().catch(() => {});
      pdfDocRef.current = null;
    };
  }, [bookId]);

  const renderPage = useCallback(async (pageNum: number, zoom: number) => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;
    const page = await doc.getPage(pageNum);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale: zoom });
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  }, []);

  useEffect(() => {
    if (!pdfLoading && numPages > 0) {
      renderPage(currentPage, scale).catch(() => {});
    }
  }, [pdfLoading, numPages, currentPage, scale, renderPage]);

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

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      await stageRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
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
      // Direct assignment works reliably on desktop, Android, and iOS without popup-blocker issues
      // because the signed Supabase URL responds with Content-Disposition: attachment.
      window.location.assign(access.url);
      toast({ title: 'Starting private PDF download', variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Download failed', description: err?.message, variant: 'error' });
    }
  };

  if (accessError) {
    const isEntitlementError = /entitlement|purchase|verify payment/i.test(accessError);
    return (
      <div className="page-shell py-20 text-center">
        <div className="surface-card mx-auto max-w-xl rounded-3xl p-8">
          <Lock className="mx-auto h-10 w-10 text-[#3457C9]" />
          <h1 className="mt-4 font-serif text-2xl font-bold text-[#1F2A44]">
            {isEntitlementError ? 'Library Entitlement Required' : 'Unable to Load PDF'}
          </h1>
          <p className="mt-2 text-sm text-[#5B6578]">{accessError}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button asChild>
              <Link to="/dashboard/library">Go to My Library</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to="/books">Explore Storefront</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={stageRef} className="flex min-h-[calc(100vh-4.5rem)] w-full flex-col bg-[#EEF4FF]/65">
      {/* Bright White Reader Toolbar */}
      <div className="sticky top-0 z-30 border-b border-[#E6E8EF] bg-white/95 py-2.5 shadow-sm backdrop-blur-md">
        <div className="page-shell flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <Button asChild variant="secondary" size="sm">
              <Link to="/dashboard/library">
                <ArrowLeft className="h-4 w-4 text-[#3457C9]" />
                Library
              </Link>
            </Button>
            <h1 className="truncate font-serif text-sm font-bold text-[#1F2A44] sm:text-base">
              {bookMeta?.title || '9X Shelf Reader'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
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
            <span className="min-w-[78px] text-center text-xs font-bold text-[#1F2A44]">
              {numPages > 0 ? `${currentPage} / ${numPages}` : 'Loading...'}
            </span>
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

            <div className="mx-1 hidden h-5 w-px bg-[#E6E8EF] sm:block" />

            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setScale((s) => Math.max(0.7, Number((s - 0.15).toFixed(2))))}
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4 text-[#1F2A44]" />
            </Button>
            <span className="text-xs font-medium text-[#5B6578]">{Math.round(scale * 100)}%</span>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setScale((s) => Math.min(2.4, Number((s + 0.15).toFixed(2))))}
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4 text-[#1F2A44]" />
            </Button>

            <Button
              type="button"
              size="sm"
              variant={showBookmarks ? 'default' : 'secondary'}
              onClick={() => setShowBookmarks((v) => !v)}
            >
              <Bookmark className="h-4 w-4" />
              <span className="hidden sm:inline">Bookmarks</span>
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

            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={handleDownload}
              aria-label="Download PDF"
            >
              <Download className="h-4 w-4 text-[#3457C9]" />
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen"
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
      <div className="relative flex flex-1 overflow-auto">
        {showBookmarks && (
          <aside className="w-72 shrink-0 border-r border-[#E6E8EF] bg-white p-4">
            <h2 className="font-serif text-base font-bold text-[#1F2A44]">Bookmarks</h2>
            <div className="mt-3 flex gap-1.5">
              <input
                value={bookmarkLabel}
                onChange={(e) => setBookmarkLabel(e.target.value)}
                placeholder={`Label page ${currentPage}...`}
                className="flex-1 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-2 text-xs text-[#1F2A44]"
              />
              <Button type="button" size="sm" onClick={handleAddBookmark}>
                <BookmarkPlus className="h-4 w-4" />
              </Button>
            </div>
            <ul className="mt-4 space-y-2 text-xs">
              {(bookmarksQuery.data ?? []).map((bm) => (
                <li
                  key={bm.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => setCurrentPage(bm.page_number)}
                    className="truncate text-left font-medium text-[#1F2A44] hover:text-[#3457C9]"
                  >
                    <strong>p.{bm.page_number}</strong> · {bm.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBookmark(bm.id)}
                    className="text-[#5B6578] hover:text-[#DC2626]"
                    aria-label="Remove bookmark"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
              {(bookmarksQuery.data?.length ?? 0) === 0 && (
                <li className="text-[#5B6578]">No bookmarks yet for this book.</li>
              )}
            </ul>
          </aside>
        )}

        <div className="flex flex-1 flex-col items-center justify-start px-4 py-8">
          {pdfLoading ? (
            <Skeleton className="h-[680px] w-full max-w-2xl rounded-2xl" />
          ) : (
            <motion.div
              key={pageTurnAnim && !reducedMotion ? currentPage : 'static'}
              initial={pageTurnAnim && !reducedMotion ? { opacity: 0.75, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="overflow-auto rounded-2xl border border-[#E6E8EF] bg-white shadow-card"
            >
              <canvas ref={canvasRef} className="block max-w-full" />
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
