import type { Debtor, Invoice } from "@/lib/types";

/**
 * DataProvider abstracts where debtor and invoice data comes from.
 *
 * The demo ships with `SeededDataProvider`, which returns static,
 * realistic-looking Australian small-business data. In a production
 * deployment this interface could instead be implemented by a
 * `XeroApiProvider` that calls the Xero Accounting API (Contacts and
 * Invoices endpoints) to fetch live debtors and overdue invoices for a
 * connected Xero organisation, without any other part of the app
 * (agent API, approval UI, audit log) needing to change.
 */
export interface DataProvider {
  getDebtors(): Promise<Debtor[]>;
  getOverdueInvoices(): Promise<Invoice[]>;
}
