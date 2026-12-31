"""Branded Resend transactional emails for 9X Shelf by Quantum9X."""

import logging
from decimal import Decimal
from typing import Optional

from app.core.config import settings

logger = logging.getLogger("9xshelf.email")


def _wrap_brand_template(title: str, preheader: str, body_html: str) -> str:
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>{title}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFDF8;font-family:Inter,Arial,sans-serif;color:#1F2A44;">
  <span style="display:none;max-height:0;overflow:hidden;">{preheader}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFFDF8;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E6E8EF;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 32px;background-color:#EEF4FF;border-bottom:1px solid #E6E8EF;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:12px;">
                    <img src="{settings.FRONTEND_URL}/logo-mark.png" alt="9X Shelf" width="44" height="44" style="display:block;border-radius:10px;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-family:Inter,Arial,sans-serif;font-size:22px;font-weight:800;line-height:1.1;color:#1F2A44;">
                      9X <span style="color:#2F54C7;">Shelf</span>
                    </div>
                    <div style="font-size:10px;font-weight:600;color:#5B6578;letter-spacing:2px;text-transform:uppercase;margin-top:3px;">by Quantum9X · Discover. Read. Grow.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 32px;font-size:15px;line-height:1.65;color:#1F2A44;">
              {body_html}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background-color:#FFFDF8;border-top:1px solid #E6E8EF;font-size:12px;color:#5B6578;">
              9X Shelf by Quantum9X · Digital E-Book Marketplace · India<br/>
              Need help? Visit <a href="{settings.FRONTEND_URL}/contact" style="color:#3457C9;text-decoration:none;font-weight:600;">9X Shelf Support</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def send_email(to_email: str, subject: str, html: str) -> bool:
    """Send an email via Resend when RESEND_API_KEY is configured; safely log otherwise."""
    if not settings.RESEND_API_KEY:
        logger.info("[Email skipped - RESEND_API_KEY unset] to=%s subject=%s", to_email, subject)
        return False
    try:
        import resend

        resend.api_key = settings.RESEND_API_KEY
        resend.Emails.send(
            {
                "from": settings.EMAIL_FROM,
                "to": [to_email],
                "subject": subject,
                "html": html,
            }
        )
        return True
    except Exception as exc:
        logger.warning("Failed to send Resend email to %s: %s", to_email, exc)
        return False


def send_welcome_email(to_email: str, full_name: str) -> bool:
    html = _wrap_brand_template(
        "Welcome to 9X Shelf",
        "Your 9X Shelf digital library account is ready.",
        f"""
        <h2 style="font-family:Georgia,serif;color:#1F2A44;margin-top:0;">Welcome to 9X Shelf, {full_name or 'Reader'}.</h2>
        <p style="color:#5B6578;">Your account is active. You can now explore digital editions, save books to your wishlist, purchase via Direct UPI, and track your reading progress inside your personal 3D library.</p>
        <p style="margin-top:24px;">
          <a href="{settings.FRONTEND_URL}/books" style="display:inline-block;background-color:#F2B84B;color:#1F2A44;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;">Explore 9X Shelf</a>
        </p>
        """,
    )
    return send_email(to_email, "Welcome to 9X Shelf by Quantum9X", html)


def send_order_created_email(
    to_email: str, full_name: str, order_number: str, book_title: str, total_amount: Decimal
) -> bool:
    html = _wrap_brand_template(
        f"Order {order_number} Created",
        f"Complete your UPI payment of INR {total_amount} for {book_title}.",
        f"""
        <h2 style="font-family:Georgia,serif;color:#1F2A44;margin-top:0;">Order Created — Awaiting UPI Payment</h2>
        <p style="color:#5B6578;">Hi {full_name or 'Reader'}, your order <strong style="color:#3457C9;">{order_number}</strong> for <strong style="color:#1F2A44;">{book_title}</strong> has been created.</p>
        <div style="background:#EEF4FF;border:1px solid #DCE5FA;border-radius:12px;padding:16px;margin:18px 0;">
          <div style="font-size:12px;color:#5B6578;text-transform:uppercase;font-weight:600;">Exact Amount Due</div>
          <div style="font-family:Georgia,serif;font-size:26px;font-weight:700;color:#1F2A44;margin-top:4px;">₹{total_amount}</div>
        </div>
        <p style="color:#5B6578;">Pay the exact amount via UPI and submit your UTR reference on your order page so our team can verify and unlock your book.</p>
        <p style="margin-top:20px;">
          <a href="{settings.FRONTEND_URL}/dashboard/orders" style="display:inline-block;background-color:#F2B84B;color:#1F2A44;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;">View Order &amp; Submit UTR</a>
        </p>
        """,
    )
    return send_email(to_email, f"9X Shelf Order {order_number} — Awaiting UPI Payment", html)


def send_payment_submitted_email(
    to_email: str, full_name: str, order_number: str, utr: str, amount: Decimal
) -> bool:
    html = _wrap_brand_template(
        f"Payment Submitted for {order_number}",
        "Our team is verifying your UPI transaction.",
        f"""
        <h2 style="font-family:Georgia,serif;color:#1F2A44;margin-top:0;">Payment Reference Received</h2>
        <p style="color:#5B6578;">Hi {full_name or 'Reader'}, your payment details for order <strong style="color:#3457C9;">{order_number}</strong> (UTR: <strong style="color:#1F2A44;">{utr}</strong>, Amount: ₹{amount}) have been submitted.</p>
        <p style="color:#5B6578;">Our team will verify the transaction against our bank/UPI credit. Your book will be added to your library automatically after successful verification.</p>
        <p style="margin-top:20px;">
          <a href="{settings.FRONTEND_URL}/dashboard/payments" style="display:inline-block;background-color:#F2B84B;color:#1F2A44;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;">Track Payment Status</a>
        </p>
        """,
    )
    return send_email(to_email, f"Payment Submitted — Order {order_number} Pending Verification", html)


def send_payment_approved_email(
    to_email: str, full_name: str, order_number: str, book_title: str, book_id: str
) -> bool:
    """Strictly invoked ONLY AFTER the atomic approval DB transaction has committed."""
    html = _wrap_brand_template(
        f"Approved! {book_title} is in Your Library",
        f"Your payment for {order_number} has been verified.",
        f"""
        <h2 style="font-family:Georgia,serif;color:#1F2A44;margin-top:0;">Payment Verified &amp; Book Unlocked</h2>
        <p style="color:#5B6578;">Hi {full_name or 'Reader'}, your UPI payment for order <strong style="color:#3457C9;">{order_number}</strong> has been verified and approved.</p>
        <p style="color:#1F2A44;"><strong>{book_title}</strong> is now permanently available in your 9X Shelf Library with browser reading, progress sync, bookmarks, and private PDF download enabled.</p>
        <p style="margin-top:24px;">
          <a href="{settings.FRONTEND_URL}/reader/{book_id}" style="display:inline-block;background-color:#F2B84B;color:#1F2A44;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;">Start Reading Now</a>
          <a href="{settings.FRONTEND_URL}/dashboard/library" style="display:inline-block;margin-left:10px;border:1px solid #E6E8EF;background-color:#FFFFFF;color:#1F2A44;font-weight:600;padding:12px 20px;border-radius:10px;text-decoration:none;">Open My Library</a>
        </p>
        """,
    )
    return send_email(to_email, f"Unlocked: {book_title} is Ready in Your 9X Shelf Library", html)


def send_payment_rejected_email(
    to_email: str, full_name: str, order_number: str, reason: str, order_id: str
) -> bool:
    html = _wrap_brand_template(
        f"Action Needed for Order {order_number}",
        "Your UPI payment reference could not be verified.",
        f"""
        <h2 style="font-family:Georgia,serif;color:#1F2A44;margin-top:0;">Payment Verification Issue</h2>
        <p style="color:#5B6578;">Hi {full_name or 'Reader'}, we could not verify the payment submitted for order <strong style="color:#3457C9;">{order_number}</strong>.</p>
        <div style="background:#FEF2F2;border-left:4px solid #EF4444;border-radius:8px;padding:14px 16px;margin:16px 0;color:#1F2A44;">
          <strong>Reason:</strong> {reason}
        </div>
        <p style="color:#5B6578;">You can double-check your UPI app and resubmit a corrected UTR reference directly on your checkout page.</p>
        <p style="margin-top:20px;">
          <a href="{settings.FRONTEND_URL}/checkout/{order_id}" style="display:inline-block;background-color:#F2B84B;color:#1F2A44;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;">Resubmit UTR Reference</a>
        </p>
        """,
    )
    return send_email(to_email, f"Payment Verification Update — Order {order_number}", html)
