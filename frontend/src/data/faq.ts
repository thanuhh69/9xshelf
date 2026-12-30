export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

/**
 * Homepage FAQ items.
 * Kept empty until exact store answers (verification time, rejected payment steps,
 * refund policy summary, and support contact details) are confirmed by the owner.
 */
export const HOME_FAQ_ITEMS: FaqItem[] = [];
