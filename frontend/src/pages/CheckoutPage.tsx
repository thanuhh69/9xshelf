import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react';
import { marketplaceApi } from '@/services/marketplaceService';
import { resolveMediaUrl } from '@/services/apiClient';
import { CompactBookStage3D } from '@/components/three/CompactBookStage3D';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/utils';
import { useToast } from '@/context/ToastContext';

const STATUS_STAGES = [
  { key: 'AWAITING_PAYMENT', label: 'Order Created' },
  { key: 'PENDING_VERIFICATION', label: 'UTR Submitted & Verifying' },
  { key: 'PAID', label: 'Approved & Unlocked' },
];

export function CheckoutPage() {
  const { orderId = '' } = useParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrView, setQrView] = useState<'exact' | 'scanner'>('exact');
  const [copied, setCopied] = useState(false);
  const [copiedMobile, setCopiedMobile] = useState(false);
  const [utr, setUtr] = useState('');
  const [payerUpi, setPayerUpi] = useState('');
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const orderQuery = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => marketplaceApi.getOrder(orderId),
    enabled: Boolean(orderId),
    refetchInterval: (q) =>
      q.state.data?.status === 'PENDING_VERIFICATION' ? 15_000 : false,
  });

  const upiQuery = useQuery({
    queryKey: ['settings', 'upi'],
    queryFn: marketplaceApi.getPublicUpiSettings,
  });

  const order = orderQuery.data;
  const upi = upiQuery.data;

  const exactAmountNum = order ? Number(order.total_amount) : 0;
  const exactAmountStr = order ? exactAmountNum.toFixed(2) : '';
  const upiQueryParams =
    order && upi
      ? `pa=${encodeURIComponent(upi.upi_id)}&pn=${encodeURIComponent(
          upi.receiver_name,
        )}&am=${encodeURIComponent(exactAmountStr)}&cu=INR&tn=${encodeURIComponent(
          `9X Shelf ${order.order_number}`,
        )}`
      : '';

  const upiDeepLink = upiQueryParams ? `upi://pay?${upiQueryParams}` : '';
  const paytmDeepLink = upiQueryParams ? `paytmmp://pay?${upiQueryParams}` : '';
  const phonePeDeepLink = upiQueryParams ? `phonepe://pay?${upiQueryParams}` : '';
  const gpayDeepLink = upiQueryParams ? `tez://upi/pay?${upiQueryParams}` : '';

  useEffect(() => {
    document.title = order
      ? `Checkout ${order.order_number} — 9X Shelf by Quantum9X`
      : 'UPI Checkout — 9X Shelf by Quantum9X';
  }, [order]);

  useEffect(() => {
    if (!upiDeepLink) return;
    QRCode.toDataURL(upiDeepLink, {
      width: 260,
      margin: 2,
      color: { dark: '#000000', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [upiDeepLink]);

  const handleCopyUpi = async () => {
    if (!upi?.upi_id) return;
    try {
      await navigator.clipboard.writeText(upi.upi_id);
      setCopied(true);
      toast({ title: 'UPI ID copied', description: upi.upi_id, variant: 'success' });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: 'Copy manually', description: upi.upi_id });
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    const cleaned = utr.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{8,35}$/.test(cleaned)) {
      toast({
        title: 'Invalid UTR Reference',
        description: 'Enter 8 to 35 alphanumeric characters from your UPI transaction receipt.',
        variant: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('order_id', order.id);
      fd.append('utr_reference', cleaned);
      if (payerUpi.trim()) fd.append('payer_upi_id', payerUpi.trim());
      if (screenshot) fd.append('screenshot', screenshot);

      await marketplaceApi.submitPayment(fd);
      setUtr('');
      setScreenshot(null);
      await queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['payments'] });
      toast({
        title: 'Payment details submitted',
        description: 'Our team will verify your UPI transaction and unlock your book shortly.',
        variant: 'success',
      });
    } catch (err: any) {
      toast({
        title: 'Could not submit UTR',
        description: err?.message || 'Please check your UTR and try again.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (orderQuery.isLoading || upiQuery.isLoading) {
    return (
      <div className="page-shell py-12 space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full rounded-3xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="page-shell py-20 text-center">
        <h1 className="font-serif text-3xl font-bold text-[#1F2A44]">Order Not Found</h1>
        <Button asChild className="mt-5">
          <Link to="/dashboard/orders">View My Orders</Link>
        </Button>
      </div>
    );
  }

  const item = order.items[0];
  const latestPayment = order.payments[0];
  const canSubmit = order.status === 'AWAITING_PAYMENT' || order.status === 'REJECTED';
  const stageIndex =
    order.status === 'PAID'
      ? 2
      : order.status === 'PENDING_VERIFICATION'
        ? 1
        : 0;

  return (
    <div className="page-shell py-8 pb-24 md:pb-20">
      <Link
        to="/dashboard/orders"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#3457C9] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Orders
      </Link>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <Badge variant="gold">Direct UPI Checkout · Zero Gateway Fee</Badge>
          <h1 className="mt-2 break-words font-serif text-2xl font-bold text-[#1F2A44] sm:text-4xl">
            Order {order.order_number}
          </h1>
        </div>
        <Badge
          variant={order.status === 'PAID' ? 'mint' : order.status === 'REJECTED' ? 'dev' : 'navy'}
          className="px-4 py-1.5 text-xs uppercase tracking-wider"
        >
          {order.status.replace(/_/g, ' ')}
        </Badge>
      </div>

      {/* Animated Status Stepper */}
      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        {STATUS_STAGES.map((st, idx) => {
          const active = idx <= stageIndex && order.status !== 'REJECTED';
          const isCurrent = idx === stageIndex && order.status !== 'REJECTED';
          return (
            <motion.div
              key={st.key}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              className={`rounded-2xl border px-4 py-3.5 ${
                active
                  ? 'border-[#F2B84B] bg-[#FEF5E3] text-[#1F2A44]'
                  : 'border-[#E6E8EF] bg-white text-[#5B6578]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                    active ? 'bg-[#F2B84B] text-[#1F2A44]' : 'bg-[#EEF4FF] text-[#5B6578]'
                  }`}
                >
                  {idx < stageIndex && order.status !== 'REJECTED' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <span className="text-sm font-semibold">{st.label}</span>
                {isCurrent && order.status === 'PENDING_VERIFICATION' && (
                  <Clock className="ml-auto h-4 w-4 animate-pulse text-[#3457C9]" />
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* PAID Banner */}
      {order.status === 'PAID' && item && (
        <div className="mt-6 rounded-2xl border border-[#C6EAD9] bg-[#E8F7F0] p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#15803D]" />
              <div>
                <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
                  Payment Verified — Book Added to Your Library
                </h2>
                <p className="mt-1 text-sm text-[#1F2A44]/85">
                  {item.book_title_snapshot} is now unlocked for browser reading and private download.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button asChild>
                <Link to={`/reader/${item.book_id}`}>
                  <BookOpen className="h-4 w-4" />
                  Read Now
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/dashboard/library">Open My Library</Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* PENDING VERIFICATION Banner */}
      {order.status === 'PENDING_VERIFICATION' && (
        <div className="mt-6 rounded-2xl border border-[#DCE5FA] bg-[#EEF4FF] p-6">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#3457C9]" />
            <div>
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
                Verification In Progress
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#1F2A44]/90">
                Your payment details have been submitted. Our team will verify the transaction. Your
                book will be added to your library after successful verification.
              </p>
              {latestPayment && (
                <p className="mt-2 text-xs font-semibold text-[#3457C9]">
                  Submitted UTR: <strong>{latestPayment.utr_reference}</strong> · Attempt #
                  {latestPayment.attempt_number}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REJECTED Banner */}
      {order.status === 'REJECTED' && (
        <div className="mt-6 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
            <div>
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
                Payment Verification Rejected — Resubmit Corrected UTR
              </h2>
              {latestPayment?.rejection_reason && (
                <p className="mt-1.5 text-sm text-[#991B1B]">
                  <strong>Reason:</strong> {latestPayment.rejection_reason}
                </p>
              )}
              <p className="mt-1 text-xs text-[#5B6578]">
                Double-check your UPI app transaction history and submit the corrected UTR below.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* EXPIRED Banner */}
      {order.status === 'EXPIRED' && (
        <div className="mt-6 rounded-2xl border border-[#F5D7C4] bg-[#FFEFE5] p-6">
          <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Order Expired</h2>
          <p className="mt-1.5 text-sm text-[#5B6578]">
            This unpaid order passed its expiry window. If you already paid late via UPI, contact{' '}
            <Link to="/contact" className="font-semibold text-[#3457C9] underline">
              Quantum9X support
            </Link>{' '}
            with your Order ID ({order.order_number}) and UTR so an administrator can reopen it.
          </p>
        </div>
      )}

      {/* Full-Width Two-Column Checkout Grid */}
      <div className="mt-8 grid gap-6 sm:gap-8 lg:grid-cols-[0.88fr_1.12fr] xl:gap-12">
        {/* Left: Daylight 3D Book + Order Summary */}
        <div className="min-w-0 space-y-6">
          <div className="surface-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
            <h2 className="font-serif text-xl font-bold text-[#1F2A44]">Order Summary</h2>
            {item && (
              <div className="mt-4 space-y-4">
                <CompactBookStage3D
                  title={item.book_title_snapshot}
                  coverImageUrl={item.cover_image_url}
                  category="Digital Edition"
                  heightClass="h-[220px] sm:h-[250px]"
                />
                <div>
                  <p className="font-serif text-xl font-bold text-[#1F2A44]">
                    {item.book_title_snapshot}
                  </p>
                  <p className="mt-1 text-xs text-[#5B6578]">
                    Digital Edition · Lifetime Private Library Access
                  </p>
                </div>
              </div>
            )}

            <dl className="mt-5 space-y-2 border-t border-[#E6E8EF] pt-4 text-sm">
              <div className="flex justify-between text-[#5B6578]">
                <dt>Subtotal</dt>
                <dd>{formatINR(Number(order.subtotal_amount))}</dd>
              </div>
              {Number(order.discount_amount) > 0 && (
                <div className="flex justify-between font-medium text-[#15803D]">
                  <dt>Discount</dt>
                  <dd>-{formatINR(Number(order.discount_amount))}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E6E8EF] pt-3 text-base font-bold text-[#1F2A44]">
                <dt>Exact Amount to Pay</dt>
                <dd className="text-[#3457C9]">{formatINR(Number(order.total_amount))}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-[#DCE5FA] bg-[#EEF4FF] p-5 text-xs leading-relaxed text-[#5B6578]">
            <div className="flex items-center gap-2 font-bold text-[#1F2A44]">
              <ShieldCheck className="h-4 w-4 text-[#3457C9]" />
              Manual Bank Verification
            </div>
            <p className="mt-2">
              Payments are verified manually by our team by matching both your UTR reference and the
              exact INR amount against our bank/UPI credit. Screenshots alone never auto-unlock books.
            </p>
          </div>
        </div>

        {/* Right: STRICTLY FLAT High-Contrast UPI QR + Instructions + UTR Form */}
        <div className="min-w-0 space-y-6">
          {upi && canSubmit && (
            <div className="surface-card rounded-2xl p-4 sm:rounded-3xl sm:p-6">
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
                Step 1 · Pay Exactly {formatINR(Number(order.total_amount))} via UPI
              </h2>

              <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                {/* STRICTLY FLAT, STILL, HIGH-CONTRAST QR CODE (EXACT AMOUNT + OFFICIAL SCANNER TOGGLE) */}
                <div className="w-full max-w-[248px] shrink-0">
                  {upi.qr_image_url && (
                    <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] p-1 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setQrView('exact')}
                        className={`rounded-lg px-2 py-1.5 transition-colors ${
                          qrView === 'exact'
                            ? 'bg-[#1F2A44] text-white'
                            : 'text-[#5B6578] hover:text-[#1F2A44]'
                        }`}
                      >
                        Exact {formatINR(exactAmountNum)} QR
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrView('scanner')}
                        className={`rounded-lg px-2 py-1.5 transition-colors ${
                          qrView === 'scanner'
                            ? 'bg-[#1F2A44] text-white'
                            : 'text-[#5B6578] hover:text-[#1F2A44]'
                        }`}
                      >
                        Paytm Scanner
                      </button>
                    </div>
                  )}

                  <div className="rounded-2xl border-2 border-[#1F2A44] bg-white p-3">
                    {qrView === 'scanner' && upi.qr_image_url ? (
                      <img
                        src={resolveMediaUrl(upi.qr_image_url) || upi.qr_image_url}
                        alt={`Official UPI scanner for ${upi.receiver_name}`}
                        className="mx-auto h-56 w-52 object-contain"
                      />
                    ) : qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`Exact ${formatINR(exactAmountNum)} UPI QR code for ${upi.upi_id}`}
                        className="mx-auto h-52 w-52"
                      />
                    ) : (
                      <div className="flex h-52 w-52 items-center justify-center text-xs text-[#1F2A44]">
                        Generating QR...
                      </div>
                    )}
                    <p className="mt-2 text-center text-[11px] font-bold text-[#1F2A44]">
                      {qrView === 'scanner'
                        ? `Scan & pay exactly ${formatINR(exactAmountNum)}`
                        : `Auto-fills ${formatINR(exactAmountNum)} in any UPI App`}
                    </p>
                  </div>
                </div>

                <div className="w-full flex-1 space-y-3 text-sm">
                  <div className="rounded-2xl border border-[#F2B84B] bg-[#FEF5E3] px-4 py-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B6578]">
                      Exact Amount to Pay
                    </span>
                    <p className="font-serif text-3xl font-bold text-[#1F2A44]">
                      {formatINR(exactAmountNum)}
                    </p>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B6578]">
                      Receiver Name
                    </span>
                    <p className="font-semibold text-[#1F2A44]">{upi.receiver_name}</p>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B6578]">
                      UPI ID
                    </span>
                    <div className="mt-1 flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-2.5 text-xs font-bold text-[#3457C9]">
                        {upi.upi_id}
                      </code>
                      <Button type="button" size="sm" variant="secondary" onClick={handleCopyUpi} className="shrink-0">
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                  </div>

                  {upi.mobile_upi_number && (
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#5B6578]">
                        Mobile-linked UPI Number
                      </span>
                      <div className="mt-1 flex items-center gap-2">
                        <code className="min-w-0 flex-1 break-all rounded-xl border border-[#E6E8EF] bg-[#FFFDF8] px-3 py-2 text-xs font-bold text-[#1F2A44]">
                          {upi.mobile_upi_number}
                        </code>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="shrink-0"
                          onClick={async () => {
                            await navigator.clipboard.writeText(upi.mobile_upi_number);
                            setCopiedMobile(true);
                            toast({ title: 'UPI mobile number copied', variant: 'success' });
                            setTimeout(() => setCopiedMobile(false), 2000);
                          }}
                        >
                          {copiedMobile ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedMobile ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                    </div>
                  )}

                  {upi.active_methods.includes('upi_intent') && (
                    <div className="space-y-2 pt-1">
                      <Button asChild size="lg" className="w-full">
                        <a href={upiDeepLink}>
                          <Smartphone className="h-4 w-4" />
                          Pay {formatINR(exactAmountNum)} via UPI App
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </Button>
                      <div className="grid grid-cols-3 gap-2">
                        <a
                          href={paytmDeepLink}
                          className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#E6E8EF] bg-white px-2 py-2 text-xs font-bold text-[#1F2A44] transition hover:border-[#3457C9] hover:bg-[#EEF4FF]"
                        >
                          Paytm
                        </a>
                        <a
                          href={phonePeDeepLink}
                          className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#E6E8EF] bg-white px-2 py-2 text-xs font-bold text-[#1F2A44] transition hover:border-[#3457C9] hover:bg-[#EEF4FF]"
                        >
                          PhonePe
                        </a>
                        <a
                          href={gpayDeepLink}
                          className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#E6E8EF] bg-white px-2 py-2 text-xs font-bold text-[#1F2A44] transition hover:border-[#3457C9] hover:bg-[#EEF4FF]"
                        >
                          GPay
                        </a>
                      </div>
                      <p className="text-[11px] text-[#5B6578]">
                        Redirects directly to UPI with exact{' '}
                        <strong className="text-[#1F2A44]">{formatINR(exactAmountNum)}</strong>{' '}
                        prefilled. If your app restricts personal UPI links, switch to{' '}
                        <strong>Paytm Scanner</strong> or copy the UPI ID above.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {upi.instructions && (
                <div className="mt-5 whitespace-pre-line rounded-2xl border border-[#E6E8EF] bg-[#FFFDF8] p-4 text-xs leading-relaxed text-[#5B6578]">
                  {upi.instructions}
                </div>
              )}
            </div>
          )}

          {canSubmit && (
            <form onSubmit={handleSubmitUtr} className="surface-card space-y-4 rounded-2xl p-4 sm:rounded-3xl sm:p-6">
              <h2 className="font-serif text-xl font-bold text-[#1F2A44]">
                Step 2 · Submit Your UTR / Transaction Reference
              </h2>

              <div>
                <label htmlFor="utr-input" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                  UTR / UPI Reference Number *
                </label>
                <Input
                  id="utr-input"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g., 436219847512"
                  required
                />
                <p className="mt-1 text-[11px] text-[#5B6578]">
                  Found on your GPay / PhonePe / Paytm / BHIM receipt (8–35 alphanumeric characters).
                </p>
              </div>

              <div>
                <label htmlFor="payer-upi" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                  Your UPI ID (Optional)
                </label>
                <Input
                  id="payer-upi"
                  value={payerUpi}
                  onChange={(e) => setPayerUpi(e.target.value)}
                  placeholder="yourname@okaxis"
                />
              </div>

              <div>
                <label htmlFor="receipt-upload" className="mb-1.5 block text-xs font-semibold text-[#1F2A44]">
                  Payment Screenshot (Optional · Stored Privately)
                </label>
                <label
                  htmlFor="receipt-upload"
                  className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-[#3457C9]/45 bg-[#EEF4FF]/50 px-4 py-3 text-xs text-[#5B6578] hover:border-[#3457C9] hover:text-[#1F2A44]"
                >
                  <span className="inline-flex items-center gap-2 truncate">
                    <Upload className="h-4 w-4 shrink-0 text-[#3457C9]" />
                    {screenshot ? screenshot.name : 'Upload PNG, JPG, or WebP receipt (max 5 MB)'}
                  </span>
                  <span className="font-semibold text-[#3457C9]">Browse</span>
                </label>
                <input
                  id="receipt-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </div>

              <Button type="submit" size="lg" disabled={submitting} className="w-full">
                {submitting ? 'Submitting Reference...' : 'Submit Payment for Verification'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
