import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Layers,
  ListOrdered,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { marketplaceApi } from '@/services/marketplaceService';
import { resolveMediaUrl } from '@/services/apiClient';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/utils';

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

interface ChapterDraft {
  chapter_number: number;
  title: string;
  summary: string;
  start_page: string;
}

interface ConceptDraft {
  order_index: number;
  title: string;
  chapter_label: string;
  summary: string;
}

interface PreviewPageDraft {
  page_number: number;
  chapter_title: string;
  heading: string;
  excerpt: string;
}

interface AdminBookEditorProps {
  /** Existing book to edit, or null when creating a brand-new book. */
  book: any | null;
  categories: any[];
  authors: any[];
  onClose: () => void;
  onSaved: () => void;
  onBookUpdated: (updated: any) => void;
}

type EditorSubTab = 'details' | 'files' | 'index' | 'concepts' | 'samples';

export function AdminBookEditor({
  book,
  categories,
  authors,
  onClose,
  onSaved,
  onBookUpdated,
}: AdminBookEditorProps) {
  const { toast } = useToast();
  const isEditing = Boolean(book);

  const [subTab, setSubTab] = useState<EditorSubTab>('details');
  const [busy, setBusy] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(isEditing);

  // Quick-add inline category / author states (super helpful when catalog is fresh)
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [showQuickAuthor, setShowQuickAuthor] = useState(false);
  const [quickAuthorName, setQuickAuthorName] = useState('');

  // Files selected before first creation (auto-uploaded immediately after Create Book)
  const [pendingCover, setPendingCover] = useState<File | null>(null);
  const [pendingCoverPreview, setPendingCoverPreview] = useState<string | null>(null);
  const [pendingPreviewPdf, setPendingPreviewPdf] = useState<File | null>(null);
  const [pendingOriginalPdf, setPendingOriginalPdf] = useState<File | null>(null);

  // Book Details form
  const [form, setForm] = useState({
    title: book?.title || '',
    slug: book?.slug || '',
    subtitle: book?.subtitle || '',
    category_id: book?.category?.id || categories[0]?.id || '',
    author_ids: (book?.authors || []).map((a: any) => a.id) as string[],
    price_inr: book?.price_inr ? String(Number(book.price_inr)) : '149',
    discount_price_inr: book?.discount_price_inr ? String(Number(book.discount_price_inr)) : '',
    language: book?.language || 'English',
    page_count: book?.page_count ? String(book.page_count) : '',
    isbn: book?.isbn || '',
    edition_label: book?.edition_label || '',
    short_summary: book?.short_summary || '',
    description: book?.description || '',
    rights_confirmed: book ? Boolean(book.rights_confirmed) : true,
    is_published: book ? Boolean(book.is_published) : true,
    is_featured: book ? Boolean(book.is_featured) : true,
    is_archived: Boolean(book?.is_archived),
  });

  // Chapters (Book Index / Table of Contents)
  const [chapters, setChapters] = useState<ChapterDraft[]>(
    (book?.chapters || []).map((ch: any, idx: number) => ({
      chapter_number: ch.number ?? idx + 1,
      title: ch.title || '',
      summary: ch.summary || '',
      start_page: ch.start_page ? String(ch.start_page) : '',
    })),
  );
  const [bulkIndexText, setBulkIndexText] = useState('');
  const [showBulkIndex, setShowBulkIndex] = useState(false);

  // Concepts ("What You'll Learn")
  const [concepts, setConcepts] = useState<ConceptDraft[]>(
    (book?.concepts || []).map((c: any, idx: number) => ({
      order_index: c.order ?? idx + 1,
      title: c.title || '',
      chapter_label: c.chapter_label || `Chapter ${idx + 1}`,
      summary: c.summary || '',
    })),
  );

  // Sample Preview Pages (text excerpts shown in Look Inside / Concept Preview)
  const [samplePages, setSamplePages] = useState<PreviewPageDraft[]>(
    (book?.preview_pages || []).map((p: any, idx: number) => ({
      page_number: p.page_number ?? p.pageNumber ?? idx + 1,
      chapter_title: p.chapter_title ?? p.chapterTitle ?? '',
      heading: p.heading || '',
      excerpt:
        p.excerpt ||
        (Array.isArray(p.paragraphs) ? p.paragraphs.join('\n\n') : ''),
    })),
  );

  useEffect(() => {
    if (!form.category_id && categories.length > 0) {
      setForm((prev) => ({ ...prev, category_id: categories[0].id }));
    }
  }, [categories, form.category_id]);

  useEffect(() => {
    return () => {
      if (pendingCoverPreview) URL.revokeObjectURL(pendingCoverPreview);
    };
  }, [pendingCoverPreview]);

  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: !slugTouched ? slugifyText(val) : prev.slug,
    }));
  };

  const handleQuickCreateCategory = async () => {
    const name = quickCatName.trim();
    if (name.length < 2) {
      toast({ title: 'Enter a category name (at least 2 chars)', variant: 'error' });
      return;
    }
    try {
      const created = await marketplaceApi.adminCreateCategory({
        name,
        slug: slugifyText(name) || `cat-${Date.now()}`,
      });
      setForm((prev) => ({ ...prev, category_id: created.id }));
      setQuickCatName('');
      setShowQuickCat(false);
      onSaved();
      toast({ title: `Category "${created.name}" created & selected`, variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not create category', description: err?.message, variant: 'error' });
    }
  };

  const handleQuickCreateAuthor = async () => {
    const name = quickAuthorName.trim();
    if (name.length < 2) {
      toast({ title: 'Enter an author name (at least 2 chars)', variant: 'error' });
      return;
    }
    try {
      const created = await marketplaceApi.adminCreateAuthor({
        name,
        slug: slugifyText(name) || `author-${Date.now()}`,
      });
      setForm((prev) => ({
        ...prev,
        author_ids: prev.author_ids.includes(created.id)
          ? prev.author_ids
          : [...prev.author_ids, created.id],
      }));
      setQuickAuthorName('');
      setShowQuickAuthor(false);
      onSaved();
      toast({ title: `Author "${created.name}" created & selected`, variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not create author', description: err?.message, variant: 'error' });
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.category_id) {
      toast({
        title: 'Category is required',
        description: 'Click "+ Quick Add Category" to create one right here.',
        variant: 'error',
      });
      return;
    }
    const cleanSlug = slugifyText(form.slug || form.title);
    if (cleanSlug.length < 2) {
      toast({ title: 'Enter a valid URL slug (letters, numbers, hyphens)', variant: 'error' });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: cleanSlug,
        subtitle: form.subtitle.trim() || null,
        category_id: form.category_id,
        author_ids: form.author_ids,
        price_inr: Number(form.price_inr),
        discount_price_inr: form.discount_price_inr ? Number(form.discount_price_inr) : null,
        language: form.language.trim() || 'English',
        page_count: form.page_count ? Number(form.page_count) : null,
        isbn: form.isbn.trim() || null,
        edition_label: form.edition_label.trim() || null,
        short_summary: form.short_summary.trim(),
        description: form.description.trim(),
        rights_confirmed: form.rights_confirmed,
        is_published: form.is_published,
        is_featured: form.is_featured,
        is_archived: form.is_archived,
      };

      if (isEditing && book) {
        const updated = await marketplaceApi.adminUpdateBook(book.id, payload);
        onBookUpdated(updated);
        onSaved();
        toast({ title: 'Book details saved', variant: 'success' });
      } else {
        let created = await marketplaceApi.adminCreateBook(payload);
        // Upload any files picked during initial book creation (report exact file errors if any)
        const uploadErrors: string[] = [];
        if (pendingCover) {
          try {
            created = await marketplaceApi.adminUploadBookFile(created.id, 'upload-cover', pendingCover);
          } catch (uErr: any) {
            uploadErrors.push(`Cover: ${uErr?.message || 'failed'}`);
          }
        }
        if (pendingPreviewPdf) {
          try {
            created = await marketplaceApi.adminUploadBookFile(
              created.id,
              'upload-preview-pdf',
              pendingPreviewPdf,
            );
          } catch (uErr: any) {
            uploadErrors.push(`Preview PDF: ${uErr?.message || 'failed'}`);
          }
        }
        if (pendingOriginalPdf) {
          try {
            created = await marketplaceApi.adminUploadBookFile(
              created.id,
              'upload-pdf',
              pendingOriginalPdf,
            );
          } catch (uErr: any) {
            uploadErrors.push(`Full Book PDF: ${uErr?.message || 'failed'}`);
          }
        }
        onBookUpdated(created);
        onSaved();
        if (uploadErrors.length > 0) {
          toast({
            title: 'Book created, but a file upload failed',
            description: uploadErrors.join(' · '),
            variant: 'error',
          });
          setSubTab('files');
        } else {
          toast({
            title: created.is_purchasable
              ? 'Book created & LIVE on 9X Shelf!'
              : 'Book created — upload Full PDF to enable Buy Now',
            description: 'Add chapters in Book Index or concepts below anytime.',
            variant: 'success',
          });
          setSubTab(created.has_original_pdf ? 'index' : 'files');
        }
      }
    } catch (err: any) {
      toast({ title: 'Could not save book', description: err?.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleUploadExisting = async (
    kind: 'upload-cover' | 'upload-pdf' | 'upload-preview-pdf',
    file?: File,
  ) => {
    if (!file || !book) return;
    setUploadingKind(kind);
    try {
      const updated = await marketplaceApi.adminUploadBookFile(book.id, kind, file);
      onBookUpdated(updated);
      onSaved();
      toast({
        title:
          kind === 'upload-cover'
            ? 'Cover page uploaded!'
            : kind === 'upload-preview-pdf'
              ? 'Sample Preview PDF uploaded!'
              : 'Private Full PDF uploaded!',
        variant: 'success',
      });
    } catch (err: any) {
      toast({ title: 'Upload failed', description: err?.message, variant: 'error' });
    } finally {
      setUploadingKind(null);
    }
  };

  const handleSaveChapters = async () => {
    if (!book) return;
    const valid = chapters
      .map((c, idx) => ({
        chapter_number: idx + 1,
        title: c.title.trim(),
        summary: c.summary.trim(),
        start_page: c.start_page ? Number(c.start_page) : null,
      }))
      .filter((c) => c.title.length >= 2);

    setBusy(true);
    try {
      const updated = await marketplaceApi.adminReplaceChapters(book.id, valid);
      onBookUpdated(updated);
      onSaved();
      setChapters(
        (updated.chapters || []).map((ch: any, idx: number) => ({
          chapter_number: ch.number ?? idx + 1,
          title: ch.title || '',
          summary: ch.summary || '',
          start_page: ch.start_page ? String(ch.start_page) : '',
        })),
      );
      toast({ title: `Saved ${valid.length} index chapter(s)`, variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not save Book Index', description: err?.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleImportBulkIndex = () => {
    const lines = bulkIndexText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return;
    const parsed: ChapterDraft[] = lines.map((line, i) => {
      // Supports formats like "1. Intro to Python | p.12 | Learn basics" or "Chapter 1: Intro"
      const parts = line.split('|').map((p) => p.trim());
      const cleanTitle = parts[0].replace(/^(chapter\s*)?\d+[\.\:\-\)]\s*/i, '').trim() || parts[0];
      const pageMatch = parts[1]?.match(/\d+/);
      const startPage = pageMatch ? pageMatch[0] : '';
      const summary = parts[2] || (!pageMatch && parts[1] ? parts[1] : '');
      return {
        chapter_number: chapters.length + i + 1,
        title: cleanTitle,
        start_page: startPage,
        summary,
      };
    });
    setChapters((prev) => [...prev, ...parsed]);
    setBulkIndexText('');
    setShowBulkIndex(false);
    toast({ title: `Added ${parsed.length} chapters — click "Save Book Index" to publish`, variant: 'success' });
  };

  const handleSaveConcepts = async () => {
    if (!book) return;
    const valid = concepts
      .map((c, idx) => ({
        order_index: idx + 1,
        title: c.title.trim(),
        chapter_label: c.chapter_label.trim() || `Chapter ${idx + 1}`,
        summary: c.summary.trim(),
      }))
      .filter((c) => c.title.length >= 2 && c.summary.length >= 4);

    setBusy(true);
    try {
      const updated = await marketplaceApi.adminReplaceConcepts(book.id, valid);
      onBookUpdated(updated);
      onSaved();
      toast({ title: `Saved ${valid.length} concept card(s)`, variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not save Concepts', description: err?.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSamplePages = async () => {
    if (!book) return;
    const valid = samplePages
      .map((p, idx) => {
        const pageNumber = Number(p.page_number) || idx + 1;
        const chapterTitle = p.chapter_title.trim();
        const heading = p.heading.trim();
        const excerpt = p.excerpt.trim();
        const paragraphs = excerpt
          .split(/\r?\n\s*\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean);
        return {
          pageNumber,
          chapterTitle,
          page_number: pageNumber,
          chapter_title: chapterTitle,
          heading,
          paragraphs,
          excerpt,
        };
      })
      .filter((p) => p.heading && p.excerpt);

    setBusy(true);
    try {
      const updated = await marketplaceApi.adminUpdateBook(book.id, { preview_pages: valid });
      onBookUpdated(updated);
      onSaved();
      toast({ title: `Saved ${valid.length} sample preview page(s)`, variant: 'success' });
    } catch (err: any) {
      toast({ title: 'Could not save sample pages', description: err?.message, variant: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const moveItem = <T,>(list: T[], idx: number, dir: -1 | 1): T[] => {
    const next = idx + dir;
    if (next < 0 || next >= list.length) return list;
    const copy = [...list];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    return copy;
  };

  const coverUrl = book?.cover_image_url
    ? resolveMediaUrl(book.cover_image_url) || book.cover_image_url
    : pendingCoverPreview;

  return (
    <div className="surface-card rounded-3xl border-[#3457C9]/30 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E8EF] pb-4">
        <div>
          <Badge variant="gold">{isEditing ? 'Editing Book' : 'Create New Book'}</Badge>
          <h3 className="mt-1 font-serif text-xl font-bold text-[#1F2A44]">
            {isEditing ? book.title : 'Add Book, Cover Page & Index'}
          </h3>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          <X className="h-4 w-4" />
          Close Editor
        </Button>
      </div>

      {/* Sub-navigation tabs */}
      <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {[
          { id: 'details' as const, label: '1. Details & Pricing', icon: BookOpen, locked: false },
          { id: 'files' as const, label: '2. Cover Page & PDFs', icon: ImageIcon, locked: !isEditing },
          {
            id: 'index' as const,
            label: `3. Book Index (${chapters.length})`,
            icon: ListOrdered,
            locked: !isEditing,
          },
          {
            id: 'concepts' as const,
            label: `4. What You'll Learn (${concepts.length})`,
            icon: Sparkles,
            locked: !isEditing,
          },
          {
            id: 'samples' as const,
            label: `5. Sample Pages (${samplePages.length})`,
            icon: FileText,
            locked: !isEditing,
          },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              disabled={t.locked}
              onClick={() => setSubTab(t.id)}
              className={cn(
                'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors',
                subTab === t.id
                  ? 'bg-[#1F2A44] text-white'
                  : t.locked
                    ? 'cursor-not-allowed border border-[#E6E8EF] bg-[#FFFDF8] text-[#9AA4B2]'
                    : 'border border-[#E6E8EF] bg-white text-[#1F2A44] hover:border-[#3457C9]',
              )}
              title={t.locked ? 'Create the book first to unlock this tab' : undefined}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BOOK DETAILS & PRICING */}
      {subTab === 'details' && (
        <form onSubmit={handleSaveDetails} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Book Title *
              </label>
              <Input
                placeholder="e.g., Python with Full Stack Development"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                URL Slug * <span className="font-normal text-[#5B6578]">(/books/slug)</span>
              </label>
              <Input
                placeholder="python-with-full-stack"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm({ ...form, slug: e.target.value });
                }}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Subtitle (Optional)
              </label>
              <Input
                placeholder="e.g., Build Production Web Apps from Scratch"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              />
            </div>

            {/* Category with inline quick-add */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-[#1F2A44]">Category *</label>
                <button
                  type="button"
                  onClick={() => setShowQuickCat((v) => !v)}
                  className="text-[11px] font-semibold text-[#3457C9] hover:underline"
                >
                  {showQuickCat ? 'Cancel' : '+ Quick Add Category'}
                </button>
              </div>
              {showQuickCat ? (
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g., Python & Full Stack"
                    value={quickCatName}
                    onChange={(e) => setQuickCatName(e.target.value)}
                  />
                  <Button type="button" size="sm" onClick={handleQuickCreateCategory}>
                    Add
                  </Button>
                </div>
              ) : categories.length === 0 ? (
                <div className="flex items-center justify-between rounded-xl border border-dashed border-[#3457C9] bg-[#EEF4FF] px-3 py-2 text-xs text-[#1F2A44]">
                  <span>No categories yet</span>
                  <button
                    type="button"
                    onClick={() => setShowQuickCat(true)}
                    className="font-bold text-[#3457C9] underline"
                  >
                    Create first category
                  </button>
                </div>
              ) : (
                <select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="h-11 w-full rounded-xl border border-[#E6E8EF] bg-white px-3 text-sm text-[#1F2A44]"
                  required
                >
                  <option value="" disabled>
                    Select a category...
                  </option>
                  {categories.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Author selector with inline quick-add */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-[#1F2A44]">Author (Optional)</label>
                <button
                  type="button"
                  onClick={() => setShowQuickAuthor((v) => !v)}
                  className="text-[11px] font-semibold text-[#3457C9] hover:underline"
                >
                  {showQuickAuthor ? 'Cancel' : '+ Quick Add Author'}
                </button>
              </div>
              {showQuickAuthor ? (
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g., Quantum9X Editorial"
                    value={quickAuthorName}
                    onChange={(e) => setQuickAuthorName(e.target.value)}
                  />
                  <Button type="button" size="sm" onClick={handleQuickCreateAuthor}>
                    Add
                  </Button>
                </div>
              ) : (
                <select
                  value={form.author_ids[0] || ''}
                  onChange={(e) =>
                    setForm({ ...form, author_ids: e.target.value ? [e.target.value] : [] })
                  }
                  className="h-11 w-full rounded-xl border border-[#E6E8EF] bg-white px-3 text-sm text-[#1F2A44]"
                >
                  <option value="">No author selected</option>
                  {authors.map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Price & Discount */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                  Price (INR) *
                </label>
                <Input
                  type="number"
                  min="1"
                  placeholder="149"
                  value={form.price_inr}
                  onChange={(e) => setForm({ ...form, price_inr: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                  Discount Price (INR)
                </label>
                <Input
                  type="number"
                  min="0"
                  placeholder="Optional"
                  value={form.discount_price_inr}
                  onChange={(e) => setForm({ ...form, discount_price_inr: e.target.value })}
                />
              </div>
            </div>

            {/* Language & Page Count */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">Language</label>
                <Input
                  placeholder="English"
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                  Page Count
                </label>
                <Input
                  type="number"
                  min="1"
                  placeholder="e.g., 220"
                  value={form.page_count}
                  onChange={(e) => setForm({ ...form, page_count: e.target.value })}
                />
              </div>
            </div>

            {/* ISBN & Edition */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                ISBN (Optional)
              </label>
              <Input
                placeholder="Only if available"
                value={form.isbn}
                onChange={(e) => setForm({ ...form, isbn: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Edition Label (Optional)
              </label>
              <Input
                placeholder="e.g., 2026 Edition"
                value={form.edition_label}
                onChange={(e) => setForm({ ...form, edition_label: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Short Summary
              </label>
              <Input
                placeholder="One-line highlight shown on book cards and previews"
                value={form.short_summary}
                onChange={(e) => setForm({ ...form, short_summary: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#1F2A44]">
                Full Description
              </label>
              <textarea
                rows={4}
                placeholder="Detailed description of who this book is for and what projects or skills it covers..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-[#E6E8EF] bg-white px-3.5 py-2.5 text-sm text-[#1F2A44]"
              />
            </div>
          </div>

          {/* Optional direct Cover & PDF attachment right during Create Book */}
          {!isEditing && (
            <div className="rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4">
              <p className="text-xs font-bold text-[#1F2A44]">
                Attach Cover Page &amp; PDFs Right Now (Optional — or upload after creating)
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#3457C9]/50 bg-white p-3 text-center text-xs hover:bg-[#EEF4FF]">
                  {pendingCoverPreview ? (
                    <img
                      src={pendingCoverPreview}
                      alt="Cover preview"
                      className="mb-2 h-20 w-16 rounded object-cover shadow-sm"
                    />
                  ) : (
                    <ImageIcon className="mb-1.5 h-5 w-5 text-[#3457C9]" />
                  )}
                  <span className="font-semibold text-[#1F2A44]">
                    {pendingCover ? pendingCover.name : 'Choose Cover Page'}
                  </span>
                  <span className="text-[11px] text-[#5B6578]">PNG / JPG / WebP</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setPendingCover(f);
                      if (pendingCoverPreview) URL.revokeObjectURL(pendingCoverPreview);
                      setPendingCoverPreview(f ? URL.createObjectURL(f) : null);
                    }}
                  />
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#E6E8EF] bg-white p-3 text-center text-xs hover:border-[#3457C9]">
                  <FileText className="mb-1.5 h-5 w-5 text-[#3457C9]" />
                  <span className="font-semibold text-[#1F2A44]">
                    {pendingPreviewPdf ? pendingPreviewPdf.name : 'Choose Preview PDF'}
                  </span>
                  <span className="text-[11px] text-[#5B6578]">Public 3–5 sample pages</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={(e) => setPendingPreviewPdf(e.target.files?.[0] || null)}
                  />
                </label>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#E6E8EF] bg-white p-3 text-center text-xs hover:border-[#3457C9]">
                  <Upload className="mb-1.5 h-5 w-5 text-[#3457C9]" />
                  <span className="font-semibold text-[#1F2A44]">
                    {pendingOriginalPdf ? pendingOriginalPdf.name : 'Choose Full Book PDF'}
                  </span>
                  <span className="text-[11px] text-[#5B6578]">Private bucket (paid only)</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={(e) => setPendingOriginalPdf(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-[#1F2A44]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.rights_confirmed}
                onChange={(e) => setForm({ ...form, rights_confirmed: e.target.checked })}
              />
              Content &amp; Rights Confirmed
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
              />
              Published on Storefront
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
              />
              Featured on Homepage
            </label>
            {isEditing && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#DC2626]">
                <input
                  type="checkbox"
                  checked={form.is_archived}
                  onChange={(e) => setForm({ ...form, is_archived: e.target.checked })}
                />
                Archived
              </label>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy}>
              <Save className="h-4 w-4" />
              {busy ? 'Saving...' : isEditing ? 'Save Book Details' : 'Create Book & Continue to Index'}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: COVER PAGE & PDF FILES */}
      {subTab === 'files' && book && (
        <div className="mt-5 grid gap-5 md:grid-cols-[220px_1fr]">
          <div className="flex flex-col items-center rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4">
            <div className="flex h-60 w-44 items-center justify-center overflow-hidden rounded-xl border border-[#E6E8EF] bg-white shadow-sm">
              {coverUrl ? (
                <img src={coverUrl} alt={book.title} className="h-full w-full object-cover" />
              ) : (
                <div className="px-4 text-center text-xs text-[#5B6578]">
                  <ImageIcon className="mx-auto mb-2 h-8 w-8 text-[#9AA4B2]" />
                  No Cover Page Uploaded Yet
                </div>
              )}
            </div>
            <label className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F2B84B] px-3 py-2 text-xs font-bold text-[#1F2A44] hover:bg-[#e8ab3b]">
              <Upload className="h-3.5 w-3.5" />
              {uploadingKind === 'upload-cover' ? 'Uploading...' : 'Upload Cover Page'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  handleUploadExisting('upload-cover', e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#1F2A44]">
                      Full Book PDF (Private Storage)
                    </span>
                    <Badge variant={book.has_original_pdf ? 'mint' : 'dev'}>
                      {book.has_original_pdf ? 'Uploaded' : 'Required to Sell'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#5B6578]">
                    Stored in the private bucket. Only buyers with an approved UPI order can read or
                    download via short-lived signed links.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3457C9] bg-white px-3.5 py-2 text-xs font-semibold text-[#3457C9] hover:bg-[#EEF4FF]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingKind === 'upload-pdf' ? 'Uploading...' : 'Upload Original PDF'}
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={(e) => {
                      handleUploadExisting('upload-pdf', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#1F2A44]">
                      Sample Preview PDF (Public Bucket)
                    </span>
                    <Badge variant={book.preview_pdf_url ? 'mint' : 'muted'}>
                      {book.preview_pdf_url ? 'Uploaded' : 'Optional'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#5B6578]">
                    Separate 3–5 page sample PDF shown publicly in Concept Preview. Never upload the
                    full paid book here.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E6E8EF] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2A44] hover:border-[#3457C9]">
                  <Upload className="h-3.5 w-3.5 text-[#3457C9]" />
                  {uploadingKind === 'upload-preview-pdf' ? 'Uploading...' : 'Upload Preview PDF'}
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={(e) => {
                      handleUploadExisting('upload-preview-pdf', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-[#DCE5FA] bg-[#EEF4FF] p-4 text-xs text-[#1F2A44]">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 text-[#3457C9]" />
                Publishing Checklist
              </div>
              <p className="mt-1 text-[#5B6578]">
                A book becomes purchasable automatically once <strong>Original PDF</strong> is
                uploaded, <strong>Content &amp; Rights Confirmed</strong> is checked,{' '}
                <strong>Price &gt; ₹0</strong>, and <strong>Published</strong> is enabled.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BOOK INDEX (TABLE OF CONTENTS / CHAPTERS) */}
      {subTab === 'index' && book && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#1F2A44]">
                Book Index / Table of Contents (Chapters)
              </h4>
              <p className="text-xs text-[#5B6578]">
                Appears on the book page and inside the 3D Concept Preview so students can inspect
                the syllabus before buying.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowBulkIndex((v) => !v)}
              >
                <Layers className="h-3.5 w-3.5 text-[#3457C9]" />
                {showBulkIndex ? 'Hide Bulk Paste' : 'Bulk Paste Index'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setChapters((prev) => [
                    ...prev,
                    {
                      chapter_number: prev.length + 1,
                      title: '',
                      summary: '',
                      start_page: '',
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Chapter
              </Button>
            </div>
          </div>

          {showBulkIndex && (
            <div className="rounded-2xl border border-[#DCE5FA] bg-[#EEF4FF] p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#1F2A44]">
                Paste one chapter per line (optional format: <code>Title | p.15 | Short summary</code>):
              </p>
              <textarea
                rows={5}
                value={bulkIndexText}
                onChange={(e) => setBulkIndexText(e.target.value)}
                placeholder={
                  '1. Python Foundations | p.1 | Variables, types, loops, and functions\n2. FastAPI & REST APIs | p.42 | Routing, validation, and async endpoints\n3. React + PostgreSQL Full Stack Project | p.98 | Deploy end-to-end'
                }
                className="w-full rounded-xl border border-[#E6E8EF] bg-white p-3 text-xs text-[#1F2A44]"
              />
              <Button type="button" size="sm" onClick={handleImportBulkIndex}>
                Add Lines to Index
              </Button>
            </div>
          )}

          {chapters.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6E8EF] bg-[#FFFDF8] p-6 text-center text-xs text-[#5B6578]">
              No chapters in the Book Index yet. Click <strong>Add Chapter</strong> or{' '}
              <strong>Bulk Paste Index</strong> above.
            </div>
          ) : (
            <div className="space-y-3">
              {chapters.map((ch, idx) => (
                <div
                  key={idx}
                  className="grid gap-3 rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-3.5 sm:grid-cols-[56px_1fr_100px_auto]"
                >
                  <div className="flex items-center justify-center rounded-xl bg-[#EEF4FF] text-xs font-bold text-[#3457C9]">
                    Ch {idx + 1}
                  </div>
                  <div className="space-y-2">
                    <Input
                      placeholder="Chapter Title *"
                      value={ch.title}
                      onChange={(e) => {
                        const copy = [...chapters];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setChapters(copy);
                      }}
                    />
                    <Input
                      placeholder="Brief chapter summary (optional)"
                      value={ch.summary}
                      onChange={(e) => {
                        const copy = [...chapters];
                        copy[idx] = { ...copy[idx], summary: e.target.value };
                        setChapters(copy);
                      }}
                    />
                  </div>
                  <div>
                    <Input
                      type="number"
                      min="1"
                      placeholder="Page #"
                      value={ch.start_page}
                      onChange={(e) => {
                        const copy = [...chapters];
                        copy[idx] = { ...copy[idx], start_page: e.target.value };
                        setChapters(copy);
                      }}
                    />
                  </div>
                  <div className="flex items-start gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => setChapters((prev) => moveItem(prev, idx, -1))}
                      aria-label="Move chapter up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === chapters.length - 1}
                      onClick={() => setChapters((prev) => moveItem(prev, idx, 1))}
                      aria-label="Move chapter down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => setChapters((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove chapter"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Button type="button" disabled={busy} onClick={handleSaveChapters}>
            <Save className="h-4 w-4" />
            {busy ? 'Saving...' : 'Save Book Index'}
          </Button>
        </div>
      )}

      {/* TAB 4: CONCEPTS ("WHAT YOU'LL LEARN") */}
      {subTab === 'concepts' && book && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#1F2A44]">
                Concept Cards (&ldquo;What You Will Learn&rdquo;)
              </h4>
              <p className="text-xs text-[#5B6578]">
                Add 6–12 real concept takeaways to display inside the 3D Concept Preview and
                homepage &ldquo;Look Inside the Book&rdquo;.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                setConcepts((prev) => [
                  ...prev,
                  {
                    order_index: prev.length + 1,
                    title: '',
                    chapter_label: `Chapter ${prev.length + 1}`,
                    summary: '',
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Concept
            </Button>
          </div>

          {concepts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6E8EF] bg-[#FFFDF8] p-6 text-center text-xs text-[#5B6578]">
              No concept cards yet. Add real takeaways from the book so visitors can preview what
              they will learn.
            </div>
          ) : (
            <div className="space-y-3">
              {concepts.map((c, idx) => (
                <div
                  key={idx}
                  className="grid gap-3 rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-3.5 sm:grid-cols-[1fr_160px_auto]"
                >
                  <div className="space-y-2">
                    <Input
                      placeholder="Concept Title * (e.g., Building Async FastAPI Endpoints)"
                      value={c.title}
                      onChange={(e) => {
                        const copy = [...concepts];
                        copy[idx] = { ...copy[idx], title: e.target.value };
                        setConcepts(copy);
                      }}
                    />
                    <Input
                      placeholder="Two-line explanation * (min 4 characters)"
                      value={c.summary}
                      onChange={(e) => {
                        const copy = [...concepts];
                        copy[idx] = { ...copy[idx], summary: e.target.value };
                        setConcepts(copy);
                      }}
                    />
                  </div>
                  <Input
                    placeholder="Chapter label (e.g., Ch 3)"
                    value={c.chapter_label}
                    onChange={(e) => {
                      const copy = [...concepts];
                      copy[idx] = { ...copy[idx], chapter_label: e.target.value };
                      setConcepts(copy);
                    }}
                  />
                  <div className="flex items-start gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => setConcepts((prev) => moveItem(prev, idx, -1))}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === concepts.length - 1}
                      onClick={() => setConcepts((prev) => moveItem(prev, idx, 1))}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => setConcepts((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Button type="button" disabled={busy} onClick={handleSaveConcepts}>
            <Save className="h-4 w-4" />
            {busy ? 'Saving...' : 'Save Concepts'}
          </Button>
        </div>
      )}

      {/* TAB 5: SAMPLE PREVIEW PAGES */}
      {subTab === 'samples' && book && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-[#1F2A44]">
                Sample Preview Pages (HTML Excerpts)
              </h4>
              <p className="text-xs text-[#5B6578]">
                Add 3–5 real excerpts shown in the interactive page-turn preview without exposing
                the full PDF.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                setSamplePages((prev) => [
                  ...prev,
                  {
                    page_number: prev.length + 1,
                    chapter_title: '',
                    heading: '',
                    excerpt: '',
                  },
                ])
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Sample Page
            </Button>
          </div>

          {samplePages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E6E8EF] bg-[#FFFDF8] p-6 text-center text-xs text-[#5B6578]">
              No sample text excerpts added yet. Click <strong>Add Sample Page</strong> above.
            </div>
          ) : (
            <div className="space-y-3">
              {samplePages.map((p, idx) => (
                <div
                  key={idx}
                  className="space-y-2.5 rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4"
                >
                  <div className="grid gap-2 sm:grid-cols-[90px_1fr_1fr_auto]">
                    <Input
                      type="number"
                      min="1"
                      placeholder="Page #"
                      value={p.page_number}
                      onChange={(e) => {
                        const copy = [...samplePages];
                        copy[idx] = { ...copy[idx], page_number: Number(e.target.value) || 1 };
                        setSamplePages(copy);
                      }}
                    />
                    <Input
                      placeholder="Chapter Label (e.g., Chapter 1)"
                      value={p.chapter_title}
                      onChange={(e) => {
                        const copy = [...samplePages];
                        copy[idx] = { ...copy[idx], chapter_title: e.target.value };
                        setSamplePages(copy);
                      }}
                    />
                    <Input
                      placeholder="Page Heading *"
                      value={p.heading}
                      onChange={(e) => {
                        const copy = [...samplePages];
                        copy[idx] = { ...copy[idx], heading: e.target.value };
                        setSamplePages(copy);
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => setSamplePages((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
                    </Button>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Real excerpt text from this sample page..."
                    value={p.excerpt}
                    onChange={(e) => {
                      const copy = [...samplePages];
                      copy[idx] = { ...copy[idx], excerpt: e.target.value };
                      setSamplePages(copy);
                    }}
                    className="w-full rounded-xl border border-[#E6E8EF] bg-white p-3 text-xs text-[#1F2A44]"
                  />
                </div>
              ))}
            </div>
          )}

          <Button type="button" disabled={busy} onClick={handleSaveSamplePages}>
            <Save className="h-4 w-4" />
            {busy ? 'Saving...' : 'Save Sample Pages'}
          </Button>
        </div>
      )}
    </div>
  );
}
